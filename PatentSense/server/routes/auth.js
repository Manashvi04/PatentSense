const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { run, get, exec } = require('../db/database');
const { logActivity } = require('../utils/logger');
const { hasSmtpConfiguration, sendPasswordResetEmail } = require('../utils/mailer');
const {
  createSecret,
  createOtpAuthUrl,
  verifyTotp,
  encryptSecret,
  decryptSecret
} = require('../utils/totp');

const JWT_SECRET = process.env.JWT_SECRET || 'patentsense-secret-key-12345';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be configured before starting PatentSense in production.');
}
if (process.env.NODE_ENV !== 'production' && !process.env.JWT_SECRET) {
  console.warn('JWT_SECRET is unset; using the development-only fallback secret.');
}
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

function buildUserPayload(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    organization: user.organization || '',
    researchInterests: user.research_interests ? JSON.parse(user.research_interests) : [],
    preferences: {
      theme: user.theme || 'dark',
      notifications: !!user.notifications,
      language: user.language || 'en'
    }
  };
}

function issueAccessToken(user) {
  return jwt.sign(buildUserPayload(user), JWT_SECRET, { expiresIn: '24h' });
}

function createRecoveryCodes() {
  return Array.from({ length: 8 }, () =>
    crypto.randomBytes(6).toString('hex').toUpperCase().match(/.{4}/g).join('-')
  );
}

async function verifySecondFactor(user, code) {
  if (user.two_factor_secret && verifyTotp(decryptSecret(user.two_factor_secret), code)) return true;
  const normalizedCode = String(code || '').replace(/-/g, '').toUpperCase();
  if (!/^[A-F0-9]{12}$/.test(normalizedCode)) return false;
  const codeHash = crypto.createHash('sha256').update(normalizedCode).digest('hex');
  const result = await run(
    'DELETE FROM two_factor_recovery_codes WHERE user_id = ? AND code_hash = ?',
    [user.id, codeHash]
  );
  return result.changes === 1;
}

// Middleware to authenticate JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'Access token required.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
    if (user.type === '2fa-challenge') {
      return res.status(403).json({ error: 'Complete two-factor verification first.' });
    }
    req.user = user;
    next();
  });
};

// Register Route
router.post('/register', async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const { password, fullName } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  try {
    const existing = await get("SELECT * FROM users WHERE email = ?", [email]);
    if (existing) {
      return res.status(400).json({ error: 'Email already registered.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Initial check: if this is the first user, assign them as 'admin' role
    const usersCount = await get("SELECT COUNT(*) as count FROM users");
    const role = usersCount.count === 0 ? 'admin' : 'user';

    const result = await run(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, ?)",
      [email, passwordHash, fullName, role]
    );

    const userPayload = { 
      id: result.id, 
      email, 
      fullName, 
      role,
      organization: '',
      researchInterests: [],
      preferences: { theme: 'dark', notifications: true, language: 'en' }
    };

    await logActivity('INFO', `New user registered: ${email} (role: ${role})`, result.id);

    const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: '24h' });

    res.status(201).json({
      token,
      user: userPayload
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Login Route
router.post('/login', async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const { password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const user = await get("SELECT * FROM users WHERE email = ?", [email]);
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    if (user.two_factor_enabled) {
      return res.json({
        requiresTwoFactor: true,
        challengeToken: jwt.sign(
          { id: user.id, type: '2fa-challenge' },
          JWT_SECRET,
          { expiresIn: '5m' }
        )
      });
    }

    const userPayload = buildUserPayload(user);

    await logActivity('INFO', `User authenticated: ${user.email}`, user.id);

    const token = issueAccessToken(user);

    res.json({
      token,
      user: userPayload
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.post('/two-factor/verify', async (req, res) => {
  const { challengeToken, code } = req.body;
  if (!challengeToken || !code) {
    return res.status(400).json({ error: 'Two-factor challenge and verification code are required.' });
  }
  try {
    const challenge = jwt.verify(challengeToken, JWT_SECRET);
    if (challenge.type !== '2fa-challenge') {
      return res.status(400).json({ error: 'Invalid two-factor challenge.' });
    }
    const user = await get('SELECT * FROM users WHERE id = ? AND two_factor_enabled = 1', [challenge.id]);
    if (!user || !await verifySecondFactor(user, code)) {
      return res.status(400).json({ error: 'Invalid or expired verification code.' });
    }
    const token = issueAccessToken(user);
    await logActivity('INFO', `User authenticated with two-factor verification: ${user.email}`, user.id);
    res.json({ token, user: buildUserPayload(user) });
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Two-factor challenge is invalid or expired. Sign in again.' });
    }
    console.error('Two-factor verification error:', err);
    res.status(500).json({ error: 'Failed to verify two-factor code.' });
  }
});

router.post('/two-factor/setup', authenticateToken, async (req, res) => {
  const { currentPassword } = req.body;
  if (!currentPassword) return res.status(400).json({ error: 'Current password is required.' });
  try {
    const user = await get('SELECT id, email, password_hash, two_factor_enabled FROM users WHERE id = ?', [req.user.id]);
    if (!user || !await bcrypt.compare(currentPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Incorrect current password.' });
    }
    if (user.two_factor_enabled) return res.status(409).json({ error: 'Two-factor authentication is already enabled.' });

    const secret = createSecret();
    await run('UPDATE users SET two_factor_setup_secret = ? WHERE id = ?', [encryptSecret(secret), user.id]);
    res.json({
      secret,
      otpauthUrl: createOtpAuthUrl(secret, user.email)
    });
  } catch (err) {
    console.error('Two-factor setup error:', err);
    res.status(500).json({ error: 'Failed to start two-factor setup.' });
  }
});

router.post('/two-factor/enable', authenticateToken, async (req, res) => {
  const { currentPassword, code } = req.body;
  if (!currentPassword || !code) {
    return res.status(400).json({ error: 'Current password and authenticator code are required.' });
  }
  try {
    const user = await get('SELECT password_hash, two_factor_setup_secret FROM users WHERE id = ?', [req.user.id]);
    if (!user || !await bcrypt.compare(currentPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Incorrect current password.' });
    }
    if (!user.two_factor_setup_secret ||
        !verifyTotp(decryptSecret(user.two_factor_setup_secret), code)) {
      return res.status(400).json({ error: 'Invalid authenticator code. Check the code and try again.' });
    }
    const recoveryCodes = createRecoveryCodes();
    await run('DELETE FROM two_factor_recovery_codes WHERE user_id = ?', [req.user.id]);
    for (const recoveryCode of recoveryCodes) {
      const normalizedCode = recoveryCode.replace(/-/g, '');
      const codeHash = crypto.createHash('sha256').update(normalizedCode).digest('hex');
      await run(
        'INSERT INTO two_factor_recovery_codes (user_id, code_hash) VALUES (?, ?)',
        [req.user.id, codeHash]
      );
    }
    await run(
      'UPDATE users SET two_factor_enabled = 1, two_factor_secret = two_factor_setup_secret, two_factor_setup_secret = NULL WHERE id = ?',
      [req.user.id]
    );
    res.json({ success: true, enabled: true, recoveryCodes });
  } catch (err) {
    console.error('Two-factor activation error:', err);
    res.status(500).json({ error: 'Failed to enable two-factor authentication.' });
  }
});

router.post('/two-factor/disable', authenticateToken, async (req, res) => {
  const { currentPassword, code } = req.body;
  if (!currentPassword || !code) {
    return res.status(400).json({ error: 'Current password and authenticator code are required.' });
  }
  try {
    const user = await get('SELECT password_hash, two_factor_enabled, two_factor_secret FROM users WHERE id = ?', [req.user.id]);
    if (!user || !await bcrypt.compare(currentPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Incorrect current password.' });
    }
    if (!user.two_factor_enabled || !await verifySecondFactor({ ...user, id: req.user.id }, code)) {
      return res.status(400).json({ error: 'Invalid authenticator code.' });
    }
    await run(
      'UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL, two_factor_setup_secret = NULL WHERE id = ?',
      [req.user.id]
    );
    await run('DELETE FROM two_factor_recovery_codes WHERE user_id = ?', [req.user.id]);
    res.json({ success: true, enabled: false });
  } catch (err) {
    console.error('Two-factor disable error:', err);
    res.status(500).json({ error: 'Failed to disable two-factor authentication.' });
  }
});

router.get('/two-factor/status', authenticateToken, async (req, res) => {
  try {
    const user = await get('SELECT two_factor_enabled FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ enabled: !!user.two_factor_enabled });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load two-factor status.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) return res.status(400).json({ error: 'Email address is required.' });
  if (process.env.NODE_ENV === 'production' && !hasSmtpConfiguration()) {
    return res.status(503).json({ error: 'Password recovery email is not configured. Contact the administrator.' });
  }
  try {
    const user = await get('SELECT id, email FROM users WHERE email = ?', [email]);
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const resetUrl = `${FRONTEND_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
      await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [user.id]);
      await run(
        "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, datetime('now', '+1 hour'))",
        [user.id, tokenHash]
      );
      try {
        await sendPasswordResetEmail(user.email, resetUrl);
      } catch (mailError) {
        await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [user.id]);
        console.error('Password reset email delivery failed:', mailError.message);
        return res.status(503).json({ error: 'Password recovery email is unavailable. Contact the administrator.' });
      }
    }
    const message = process.env.NODE_ENV === 'production'
      ? 'If the account exists, password reset instructions have been sent.'
      : 'If the account exists, reset instructions have been sent. Without local SMTP, check the server terminal for the reset link.';
    res.json({ success: true, message });
  } catch (err) {
    console.error('Password reset request error:', err);
    res.status(500).json({ error: 'Unable to process the password reset request.' });
  }
});

router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) return res.status(400).json({ error: 'Reset token and new password are required.' });
  if (newPassword.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const reset = await get(
      "SELECT id, user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > datetime('now')",
      [tokenHash]
    );
    if (!reset) return res.status(400).json({ error: 'This reset link is invalid or has expired. Request a new one.' });
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await run('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, reset.user_id]);
    await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [reset.user_id]);
    res.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (err) {
    console.error('Password reset completion error:', err);
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// Get current user details
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await get("SELECT * FROM users WHERE id = ?", [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    
    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        organization: user.organization || '',
        researchInterests: user.research_interests ? JSON.parse(user.research_interests) : [],
        preferences: {
          theme: user.theme || 'dark',
          notifications: !!user.notifications,
          language: user.language || 'en'
        }
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Update Profile
router.put('/profile', authenticateToken, async (req, res) => {
  const { fullName, organization, researchInterests } = req.body;
  if (!fullName) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  try {
    const interestsStr = researchInterests ? JSON.stringify(researchInterests) : '[]';
    await run(
      "UPDATE users SET full_name = ?, organization = ?, research_interests = ? WHERE id = ?",
      [fullName, organization || '', interestsStr, req.user.id]
    );

    const user = await get("SELECT * FROM users WHERE id = ?", [req.user.id]);
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        organization: user.organization || '',
        researchInterests: user.research_interests ? JSON.parse(user.research_interests) : [],
        preferences: {
          theme: user.theme || 'dark',
          notifications: !!user.notifications,
          language: user.language || 'en'
        }
      }
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile settings.' });
  }
});

// Update Preferences
router.put('/preferences', authenticateToken, async (req, res) => {
  const { theme, notifications, language } = req.body;
  try {
    const notifVal = notifications ? 1 : 0;
    await run(
      "UPDATE users SET theme = ?, notifications = ?, language = ? WHERE id = ?",
      [theme || 'dark', notifVal, language || 'en', req.user.id]
    );

    const user = await get("SELECT * FROM users WHERE id = ?", [req.user.id]);
    res.json({
      success: true,
      preferences: {
        theme: user.theme,
        notifications: !!user.notifications,
        language: user.language
      }
    });
  } catch (err) {
    console.error('Update preferences error:', err);
    res.status(500).json({ error: 'Failed to save preferences.' });
  }
});

// Change Password
router.put('/change-password', authenticateToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new passwords are required.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  try {
    const user = await get("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Incorrect current password.' });
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);
    await run("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, req.user.id]);

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

router.delete('/account', authenticateToken, async (req, res) => {
  const { currentPassword } = req.body;
  if (!currentPassword) return res.status(400).json({ error: 'Current password is required to delete your account.' });
  try {
    const user = await get('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!user || !await bcrypt.compare(currentPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Incorrect current password.' });
    }
    const userId = Number(req.user.id);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return res.status(400).json({ error: 'Invalid account identity.' });
    }
    await exec(`
      BEGIN IMMEDIATE;
      DELETE FROM analysis_history WHERE user_id = ${userId};
      DELETE FROM saved_patents WHERE user_id = ${userId};
      DELETE FROM activity_logs WHERE user_id = ${userId};
      DELETE FROM password_reset_tokens WHERE user_id = ${userId};
      DELETE FROM two_factor_recovery_codes WHERE user_id = ${userId};
      DELETE FROM users WHERE id = ${userId};
      COMMIT;
    `);
    res.json({ success: true, message: 'Account and associated data deleted.' });
  } catch (err) {
    console.error('Account deletion error:', err);
    res.status(500).json({ error: 'Failed to delete account. Please try again.' });
  }
});

module.exports = {
  router,
  authenticateToken
};
