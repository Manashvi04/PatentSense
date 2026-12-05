const test = require('node:test');
const assert = require('node:assert/strict');
const { BASE_URL, authHeaders, login } = require('./helpers.cjs');

test('login, profile read, and protected-route rejection work', async () => {
  const { token, user } = await login();
  assert.ok(user.id);

  const profile = await fetch(`${BASE_URL}/api/auth/me`, { headers: authHeaders(token) });
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).user.email, user.email);

  const unauthenticated = await fetch(`${BASE_URL}/api/analysis/history`);
  assert.equal(unauthenticated.status, 401);

  const invalidLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email, password: 'invalid-runtime-test-password' })
  });
  assert.equal(invalidLogin.status, 400);
});
