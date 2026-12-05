const test = require('node:test');
const assert = require('node:assert/strict');
const { BASE_URL, authHeaders, login } = require('./helpers.cjs');

test('analysis submission persists, can be read back, and can be deleted', async () => {
  const { token } = await login();
  const headers = authHeaders(token);
  const title = `Runtime validation ${Date.now()}`;
  let recordId;

  try {
    const submitted = await fetch(`${BASE_URL}/api/analysis/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title,
        abstract: 'Temporary runtime validation disclosure for persistence checks.',
        claims: 'A controller stores a unique runtime validation event identifier.',
        description: 'Temporary runtime validation details. This record is deleted by the test.',
        technologyDomain: 'Artificial Intelligence',
        keywords: ['runtime-validation']
      })
    });
    assert.equal(submitted.status, 201);
    const result = await submitted.json();
    recordId = result.id;
    assert.ok(recordId);

    const history = await fetch(`${BASE_URL}/api/analysis/history`, { headers });
    assert.equal(history.status, 200);
    assert.ok((await history.json()).some(record => record.id === recordId && record.title === title));

    const details = await fetch(`${BASE_URL}/api/analysis/history/${recordId}`, { headers });
    assert.equal(details.status, 200);
    const report = await details.json();
    assert.equal(report.title, title);
    assert.equal(report.claims, 'A controller stores a unique runtime validation event identifier.');
    assert.equal(report.yourClaim, report.claims);
    assert.ok(report.priorArtDisclosure);
    assert.match(report.aiAssessment, /not a legal opinion/i);
    assert.ok(Array.isArray(report.topMatches));
    assert.ok(report.topMatches.every(match =>
      typeof match.title === 'string' &&
      typeof match.patent_number === 'string' &&
      Number.isFinite(match.similarity) &&
      typeof match.relevance === 'string'
    ));
    assert.ok(Array.isArray(report.closestPatent.matching_concepts));
    assert.ok(Array.isArray(report.closestPatent.differences));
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
