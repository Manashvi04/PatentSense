const test = require('node:test');
const assert = require('node:assert/strict');
const { BASE_URL, authHeaders, login } = require('./helpers.cjs');

test('uploaded TXT content is extracted, analyzed, persisted, and removed', async () => {
  const { token } = await login();
  const headers = authHeaders(token);
  const content = `Temporary upload validation ${Date.now()}. The disclosure describes a sensor array.`;
  const body = new FormData();
  body.append('document', new Blob([content], { type: 'text/plain' }), 'runtime-upload.txt');
  body.append('technologyDomain', 'Runtime Validation');
  body.append('keywords', JSON.stringify(['upload-test']));
  let recordId;

  try {
    const response = await fetch(`${BASE_URL}/api/analysis/upload`, {
      method: 'POST',
      headers: { Authorization: headers.Authorization },
      body
    });
    if (response.status !== 201) assert.fail(`Upload returned ${response.status}: ${await response.text()}`);
    const result = await response.json();
    recordId = result.id;
    assert.ok(recordId);

    const detailResponse = await fetch(`${BASE_URL}/api/analysis/history/${recordId}`, { headers });
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json();
    assert.match(detail.description, /Temporary upload validation/);
    assert.deepEqual(detail.keywords, ['upload-test']);
  } finally {
    if (recordId) {
      const deleted = await fetch(`${BASE_URL}/api/analysis/history/${recordId}`, {
        method: 'DELETE',
        headers
      });
      assert.equal(deleted.status, 200);
    }
  }
});
