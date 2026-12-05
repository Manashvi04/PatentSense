const express = require('express');
const router = express.Router();
const { get, all, run } = require('../db/database');
const { authenticateToken } = require('./auth');
const { logActivity } = require('../utils/logger');

// Middleware to verify Administrator privileges
const verifyAdmin = async (req, res, next) => {
  try {
    const user = await get("SELECT role FROM users WHERE id = ?", [req.user.id]);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Administrative access required.' });
    }
    next();
  } catch (err) {
    res.status(500).json({ error: 'Admin authorization check failed.' });
  }
};

// Admin metrics & analytics
router.get('/stats', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const usersCount = await get("SELECT COUNT(*) as count FROM users");
    const scansCount = await get("SELECT COUNT(*) as count FROM analysis_history");
    const patentsCount = await get("SELECT COUNT(*) as count FROM patents");
    const avgNovelty = await get("SELECT AVG(novelty_score) as avg FROM analysis_history");

    // Real user growth: registrations per day for the last 7 days
    const userGrowthRows = await all(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM users
      WHERE created_at >= DATE('now', '-6 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    // Real search activity: scans per day for the last 7 days
    const searchTrendRows = await all(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM analysis_history
      WHERE created_at >= DATE('now', '-6 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    // Build a 7-day map (fill missing days with 0)
    const buildDayMap = (rows) => {
      const map = {};
      rows.forEach(r => { map[r.date] = r.count; });
      const result = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en-US', { weekday: 'short' });
        result.push({ date: label, count: map[key] || 0 });
      }
      return result;
    };

    res.json({
      totalUsers: usersCount.count,
      totalSearches: scansCount.count,
      totalPatents: patentsCount.count,
      avgNovelty: avgNovelty.avg ? Math.round(avgNovelty.avg) : 0,
      userGrowth: buildDayMap(userGrowthRows),
      searchTrends: buildDayMap(searchTrendRows)
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Manage users list
router.get('/users', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const users = await all("SELECT id, email, full_name, role, created_at FROM users ORDER BY created_at DESC");
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users list.' });
  }
});

// Update user role
router.put('/users/:id/role', authenticateToken, verifyAdmin, async (req, res) => {
  const { role } = req.body;
  if (!['user', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role specified.' });
  }
  const targetId = Number(req.params.id);
  if (!Number.isSafeInteger(targetId) || targetId < 1) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'You cannot change your own role.' });
  }
  try {
    const result = await run("UPDATE users SET role = ? WHERE id = ?", [role, targetId]);
    if (!result.changes) return res.status(404).json({ error: 'User not found.' });
    await logActivity('INFO', `User ID ${targetId} role updated to '${role}' by admin ID ${req.user.id}.`, req.user.id);
    res.json({ success: true, message: `User role successfully updated to ${role}.` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user role.' });
  }
});

// Delete a user
router.delete('/users/:id', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    if (parseInt(req.params.id) === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account from admin panel.' });
    }
    await run("DELETE FROM analysis_history WHERE user_id = ?", [req.params.id]);
    await run("DELETE FROM saved_patents WHERE user_id = ?", [req.params.id]);
    await run("DELETE FROM users WHERE id = ?", [req.params.id]);
    await logActivity('WARNING', `User ID ${req.params.id} deleted by admin ID ${req.user.id}.`, req.user.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// Real activity logs from DB (last 50 entries)
router.get('/logs', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const logs = await all(
      `SELECT activity_logs.level, activity_logs.message,
              strftime('%Y-%m-%dT%H:%M:%fZ', activity_logs.created_at) as timestamp_utc,
              activity_logs.created_at as timestamp, activity_logs.user_id,
              users.email as actor_email
       FROM activity_logs
       LEFT JOIN users ON users.id = activity_logs.user_id
       ORDER BY activity_logs.created_at DESC, activity_logs.id DESC LIMIT 100`
    );
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch activity logs.' });
  }
});

// Admin notifications are actionable system alerts and user feedback. Read state
// is stored per administrator so one admin cannot clear another admin's inbox.
router.get('/notifications', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const unreadOnly = req.query.unreadOnly === 'true';
    const notifications = await all(
      `SELECT activity_logs.id, activity_logs.level, activity_logs.message,
              strftime('%Y-%m-%dT%H:%M:%fZ', activity_logs.created_at) as created_at_utc,
              users.email as actor_email,
              CASE WHEN reads.activity_log_id IS NULL THEN 0 ELSE 1 END as is_read,
              strftime('%Y-%m-%dT%H:%M:%fZ', reads.read_at) as read_at_utc
       FROM activity_logs
       LEFT JOIN users ON users.id = activity_logs.user_id
       LEFT JOIN admin_notification_reads reads
         ON reads.activity_log_id = activity_logs.id AND reads.admin_user_id = ?
       WHERE activity_logs.level IN ('WARNING', 'ERROR', 'FEEDBACK')
         AND (? = 0 OR reads.activity_log_id IS NULL)
       ORDER BY activity_logs.created_at DESC, activity_logs.id DESC
       LIMIT 100`,
      [req.user.id, unreadOnly ? 1 : 0]
    );
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch admin notifications.' });
  }
});

router.patch('/notifications/:id', authenticateToken, verifyAdmin, async (req, res) => {
  const notificationId = Number(req.params.id);
  const { is_read: isRead } = req.body;
  if (!Number.isSafeInteger(notificationId) || notificationId < 1 || typeof isRead !== 'boolean') {
    return res.status(400).json({ error: 'A valid notification ID and boolean is_read value are required.' });
  }

  try {
    const notification = await get(
      "SELECT id FROM activity_logs WHERE id = ? AND level IN ('WARNING', 'ERROR', 'FEEDBACK')",
      [notificationId]
    );
    if (!notification) return res.status(404).json({ error: 'Notification not found.' });

    if (isRead) {
      await run(
        'INSERT OR IGNORE INTO admin_notification_reads (activity_log_id, admin_user_id) VALUES (?, ?)',
        [notificationId, req.user.id]
      );
    } else {
      await run(
        'DELETE FROM admin_notification_reads WHERE activity_log_id = ? AND admin_user_id = ?',
        [notificationId, req.user.id]
      );
    }
    res.json({ success: true, id: notificationId, is_read: isRead });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

router.post('/notifications/read-all', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const result = await run(
      `INSERT OR IGNORE INTO admin_notification_reads (activity_log_id, admin_user_id)
       SELECT id, ? FROM activity_logs WHERE level IN ('WARNING', 'ERROR', 'FEEDBACK')`,
      [req.user.id]
    );
    res.json({ success: true, updated: result.changes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notifications as read.' });
  }
});

// Feedback: stored in activity_logs with level='FEEDBACK' (real persistence)
router.get('/feedback', authenticateToken, verifyAdmin, async (req, res) => {
  try {
    const feedbackRows = await all(
      "SELECT id, message, strftime('%Y-%m-%dT%H:%M:%fZ', created_at) as created_at_utc FROM activity_logs WHERE level = 'FEEDBACK' ORDER BY created_at DESC LIMIT 20"
    );
    res.json(feedbackRows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch feedback.' });
  }
});

// Submit feedback (any authenticated user)
router.post('/feedback', authenticateToken, async (req, res) => {
  const { message } = req.body;
  if (!message || message.trim().length < 5) {
    return res.status(400).json({ error: 'Feedback message is required (min 5 chars).' });
  }
  try {
    await run(
      "INSERT INTO activity_logs (level, message, user_id) VALUES ('FEEDBACK', ?, ?)",
      [message.trim(), req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
});

module.exports = { router };
