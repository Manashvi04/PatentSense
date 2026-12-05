const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { BASE_URL, authHeaders, login } = require('./helpers.cjs');

async function register(label) {
  const email = `${label}-${randomUUID()}@example.test`;
  const password = `Runtime-${randomUUID()}!`;
  const response = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, fullName: `Runtime ${label}` })
  });
  const result = await response.json();
  assert.equal(response.status, 201, JSON.stringify(result));
  return { email, password, ...result };
}

test('admin sees real user activity and ordinary accounts cannot access admin APIs', async () => {
  let admin;
  let member;
  try {
    admin = await login();
    member = await register('audit-member');

    assert.equal(admin.user.role, 'admin', 'the configured test account must have admin privileges');
    assert.equal(member.user.role, 'user');

    const forbidden = await fetch(`${BASE_URL}/api/admin/users`, {
      headers: authHeaders(member.token)
    });
    assert.equal(forbidden.status, 403);

    const roleChange = await fetch(`${BASE_URL}/api/admin/users/${member.user.id}/role`, {
      method: 'PUT',
      headers: authHeaders(admin.token),
      body: JSON.stringify({ role: 'admin' })
    });
    assert.equal(roleChange.status, 200);

    const selfRoleChange = await fetch(`${BASE_URL}/api/admin/users/${admin.user.id}/role`, {
      method: 'PUT',
      headers: authHeaders(admin.token),
      body: JSON.stringify({ role: 'user' })
    });
    assert.equal(selfRoleChange.status, 400);

    const pageVisit = await fetch(`${BASE_URL}/api/activity/page-view`, {
      method: 'POST',
      headers: authHeaders(member.token),
      body: JSON.stringify({ page: '/runtime-validation' })
    });
    assert.equal(pageVisit.status, 204);

    const logout = await fetch(`${BASE_URL}/api/activity/logout`, {
      method: 'POST',
      headers: authHeaders(member.token)
    });
    assert.equal(logout.status, 204);

    const logsResponse = await fetch(`${BASE_URL}/api/admin/logs`, {
      headers: authHeaders(admin.token)
    });
    assert.equal(logsResponse.status, 200);
    const logs = await logsResponse.json();
    assert.ok(logs.some(log =>
      log.user_id === member.user.id &&
      log.actor_email === member.email &&
      log.message === 'Page viewed: /runtime-validation'
    ));
    assert.ok(logs.some(log => log.user_id === member.user.id && log.message === 'User logged out.'));
    assert.ok(logs.some(log =>
      log.user_id === admin.user.id &&
      log.message.includes(`role updated to 'admin' by admin ID ${admin.user.id}`)
    ));
  } finally {
    for (const account of [member]) {
      if (!account?.token) continue;
      await fetch(`${BASE_URL}/api/auth/account`, {
        method: 'DELETE',
        headers: authHeaders(account.token),
        body: JSON.stringify({ currentPassword: account.password })
      });
    }
  }
});
