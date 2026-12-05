const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { BASE_URL, authHeaders } = require('./helpers.cjs');

test('claims persist and the report compares against the explicitly selected reference', async () => {
  const email = `comparison-${randomUUID()}@example.test`;
  const password = `Compare-${randomUUID()}!`;
  let token;

  try {
    const registration = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName: 'Comparison Flow Test' })
    });
    assert.equal(registration.status, 201);
    token = (await registration.json()).token;
    assert.ok(token);

    const unauthorized = await fetch(`${BASE_URL}/api/analysis/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Unauthenticated comparison' })
    });
    assert.equal(unauthorized.status, 401);

    const patentsResponse = await fetch(
      `${BASE_URL}/api/analysis/patents?category=${encodeURIComponent('Biotechnology & Healthcare')}`,
      { headers: authHeaders(token) }
    );
    assert.equal(patentsResponse.status, 200);
    const patents = await patentsResponse.json();
    const selectedPatent = patents[0];
    assert.ok(selectedPatent);

    const claims = 'A predictive crop irrigation controller schedules moisture zones using solar energy and a battery reserve.';
    const submission = await fetch(`${BASE_URL}/api/analysis/submit`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({
        title: 'High-efficiency perovskite-silicon tandem solar cell with micro-textured interface',
        abstract: 'A tandem solar cell device combining a silicon bottom sub-cell and a perovskite top sub-cell. An intermediate recombination layer with a micro-textured interface connects the sub-cells. This micro-texture reduces light reflection and enhances optical trapping across both sub-cells.',
        claims,
        description: 'A tandem solar cell uses a perovskite top sub-cell and silicon bottom sub-cell. The controller also schedules crop irrigation zones.',
        technologyDomain: 'Green Energy & CleanTech',
        keywords: ['solar cell', 'crop irrigation'],
        referencePatentId: selectedPatent.id
      })
    });
    assert.equal(submission.status, 201);
    const created = await submission.json();

    const readback = await fetch(`${BASE_URL}/api/analysis/history/${created.id}`, {
      headers: authHeaders(token)
    });
    assert.equal(readback.status, 200);
    const report = await readback.json();
    assert.equal(report.claims, claims);
    assert.equal(report.yourClaim, claims);
    assert.equal(report.closestPatent.id, selectedPatent.id);
    assert.equal(report.closestPatent.title, selectedPatent.title);
    assert.equal(report.closestPatent.category, selectedPatent.category);
    assert.ok(report.priorArtDisclosure);
    assert.equal(report.priorArtDisclosure, selectedPatent.abstract);
    assert.ok(report.matchingConcepts.length > 0);
    assert.ok(report.uniqueConcepts.length > 0);
    assert.ok(report.closestPatent.differences.length > 0);
    assert.match(report.aiAssessment, /not a legal opinion/i);

    const patentDocument = fs.readFileSync(
      path.join(__dirname, '..', 'fixtures', 'sample-patent-disclosure.txt')
    );
    const upload = new FormData();
    upload.append('document', new Blob([patentDocument], { type: 'text/plain' }), 'sample-patent.txt');
    upload.append('technologyDomain', 'Green Energy & CleanTech');
    upload.append('keywords', JSON.stringify(['solar irrigation']));
    const uploaded = await fetch(`${BASE_URL}/api/analysis/upload`, {
      method: 'POST',
      headers: { Authorization: authHeaders(token).Authorization },
      body: upload
    });
    assert.equal(uploaded.status, 201);
    const uploadedReport = await uploaded.json();
    const uploadedReadback = await fetch(`${BASE_URL}/api/analysis/history/${uploadedReport.id}`, {
      headers: authHeaders(token)
    });
    assert.equal(uploadedReadback.status, 200);
    const uploadedDetails = await uploadedReadback.json();
    assert.match(uploadedDetails.claims, /plurality of soil-moisture sensors/i);
    assert.ok(uploadedDetails.matchingConcepts.length > 0);
    assert.equal(uploadedDetails.technologyDomain, 'Green Energy & CleanTech');
    assert.notEqual(uploadedDetails.technologyDomain, 'Uploaded Document Analysis');

    const history = await fetch(`${BASE_URL}/api/analysis/history`, {
      headers: authHeaders(token)
    });
    assert.equal(history.status, 200);
    const historyRecords = await history.json();
    assert.equal(
      historyRecords.find(record => record.id === uploadedReport.id).technology_domain,
      'Green Energy & CleanTech'
    );

    const targetedUpload = new FormData();
    targetedUpload.append('document', new Blob([patentDocument], { type: 'text/plain' }), 'targeted-patent.txt');
    targetedUpload.append('keywords', JSON.stringify(['solar irrigation']));
    targetedUpload.append('referencePatentId', String(selectedPatent.id));
    const targetedUploadResponse = await fetch(`${BASE_URL}/api/analysis/upload`, {
      method: 'POST',
      headers: { Authorization: authHeaders(token).Authorization },
      body: targetedUpload
    });
    assert.equal(targetedUploadResponse.status, 201);
    const targetedUploadResult = await targetedUploadResponse.json();
    const targetedUploadDetailsResponse = await fetch(
      `${BASE_URL}/api/analysis/history/${targetedUploadResult.id}`,
      { headers: authHeaders(token) }
    );
    assert.equal(targetedUploadDetailsResponse.status, 200);
    const targetedUploadDetails = await targetedUploadDetailsResponse.json();
    assert.equal(targetedUploadDetails.closestPatent.id, selectedPatent.id);
    assert.equal(targetedUploadDetails.priorArtDisclosure, selectedPatent.abstract);
  } finally {
    if (token) {
      const deletion = await fetch(`${BASE_URL}/api/auth/account`, {
        method: 'DELETE',
        headers: authHeaders(token),
        body: JSON.stringify({ currentPassword: password })
      });
      assert.equal(deletion.status, 200);
    }
  }
});
