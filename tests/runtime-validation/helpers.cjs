const BASE_URL = process.env.PATENTSENSE_BASE_URL || 'http://127.0.0.1:5000';

async function login(email = process.env.PATENTSENSE_TEST_EMAIL, password = process.env.PATENTSENSE_TEST_PASSWORD) {
  if (!email || !password) {
    throw new Error('Set PATENTSENSE_TEST_EMAIL and PATENTSENSE_TEST_PASSWORD before running runtime tests.');
  }

  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const body = await response.json();

  if (!response.ok || !body.token) {
    throw new Error(`Test login failed with HTTP ${response.status}: ${body.error || 'token missing'}`);
  }

  return { token: body.token, user: body.user };
}

function authHeaders(token) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

module.exports = { BASE_URL, authHeaders, login };
