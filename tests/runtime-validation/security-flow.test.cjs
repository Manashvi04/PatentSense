const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { BASE_URL, authHeaders } = require('./helpers.cjs');
const { createTotp } = require('../../PatentSense/server/utils/totp');

test('TOTP matches the RFC 6238 SHA-1 reference vector', () => {
  assert.equal(createTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59000), '287082');
});

test('authenticator 2FA is persisted, required at login, and can be disabled', async () => {
  const email = `runtime-${randomUUID()}@example.test`;
  const password = `Runtime-${randomUUID()}-pass`;
  let token;
  let accountCreated = false;
  const jsonHeaders = { 'Content-Type': 'application/json' };

  try {
    const registered = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ email, password, fullName: 'Runtime Validation' })
    });
    assert.equal(registered.status, 201);
    const account = await registered.json();
    token = account.token;
    accountCreated = true;
    const headers = authHeaders(token);

    const setup = await fetch(`${BASE_URL}/api/auth/two-factor/setup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword: password })
    });
    assert.equal(setup.status, 200);
    const { secret, otpauthUrl } = await setup.json();
    assert.ok(secret);
    assert.match(otpauthUrl, /^otpauth:\/\/totp\//);

    let code = createTotp(secret);
    const enabled = await fetch(`${BASE_URL}/api/auth/two-factor/enable`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword: password, code })
    });
    assert.equal(enabled.status, 200);
    const { recoveryCodes } = await enabled.json();
    assert.equal(recoveryCodes.length, 8);

    let login = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ email, password })
    });
    assert.equal(login.status, 200);
    let challenge = await login.json();
    assert.equal(challenge.requiresTwoFactor, true);

    const forbiddenWithoutCode = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: authHeaders(challenge.challengeToken)
    });
    assert.equal(forbiddenWithoutCode.status, 403);

    const recoveryVerification = await fetch(`${BASE_URL}/api/auth/two-factor/verify`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ challengeToken: challenge.challengeToken, code: recoveryCodes[0] })
    });
    assert.equal(recoveryVerification.status, 200);
    token = (await recoveryVerification.json()).token;

    login = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ email, password })
    });
    challenge = await login.json();
    const reusedRecovery = await fetch(`${BASE_URL}/api/auth/two-factor/verify`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ challengeToken: challenge.challengeToken, code: recoveryCodes[0] })
    });
    assert.equal(reusedRecovery.status, 400);

    code = createTotp(secret);
    const verified = await fetch(`${BASE_URL}/api/auth/two-factor/verify`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ challengeToken: challenge.challengeToken, code })
    });
    assert.equal(verified.status, 200);
    const authenticated = await verified.json();
    assert.equal(authenticated.user.email, email);
    token = authenticated.token;

    const status = await fetch(`${BASE_URL}/api/auth/two-factor/status`, {
      headers: authHeaders(token)
    });
    assert.equal((await status.json()).enabled, true);

    code = createTotp(secret);
    const disabled = await fetch(`${BASE_URL}/api/auth/two-factor/disable`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ currentPassword: password, code })
    });
    assert.equal(disabled.status, 200);

    const deleted = await fetch(`${BASE_URL}/api/auth/account`, {
      method: 'DELETE',
      headers: authHeaders(token),
      body: JSON.stringify({ currentPassword: password })
    });
    assert.equal(deleted.status, 200);
    accountCreated = false;
  } finally {
    if (accountCreated && token) {
      await fetch(`${BASE_URL}/api/auth/account`, {
        method: 'DELETE',
        headers: authHeaders(token),
        body: JSON.stringify({ currentPassword: password })
      });
    }
  }
});
