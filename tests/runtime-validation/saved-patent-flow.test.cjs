const test = require('node:test');
const assert = require('node:assert/strict');
const { BASE_URL, authHeaders, login } = require('./helpers.cjs');

test('a patent can be saved, read back, and removed', async () => {
  const { token } = await login();
  const headers = authHeaders(token);
  const patentsResponse = await fetch(`${BASE_URL}/api/analysis/patents`, { headers });
  assert.equal(patentsResponse.status, 200);
  const patents = await patentsResponse.json();
  assert.ok(patents.length > 0, 'Expected seeded reference patents');

  const savedResponse = await fetch(`${BASE_URL}/api/saved-patents`, { headers });
  assert.equal(savedResponse.status, 200);
  const existingSaved = await savedResponse.json();
  const patent = patents.find(candidate => !existingSaved.some(saved => saved.id === candidate.id));
  assert.ok(patent, 'Expected at least one unsaved reference patent');

  let added = false;
  try {
    const save = await fetch(`${BASE_URL}/api/saved-patents/${patent.id}`, {
      method: 'POST',
      headers
    });
    added = save.ok;
    assert.equal(save.status, 200);

    const readBack = await fetch(`${BASE_URL}/api/saved-patents`, { headers });
    assert.ok((await readBack.json()).some(saved => saved.id === patent.id));
  } finally {
    if (added) {
      const remove = await fetch(`${BASE_URL}/api/saved-patents/${patent.id}`, {
        method: 'DELETE',
        headers
      });
      assert.equal(remove.status, 200);
    }
  }
});
