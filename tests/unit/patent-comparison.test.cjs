const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { comparePatentDisclosure, extractPatentDocument } = require('../../PatentSense/server/utils/patentComparison');

test('uploaded patent sections include claims and disclosure text', () => {
  const fixture = fs.readFileSync(
    path.join(__dirname, '..', 'fixtures', 'sample-patent-disclosure.txt'),
    'utf8'
  );
  const extracted = extractPatentDocument(fixture, 'fallback title');

  assert.match(extracted.title, /Adaptive Solar-Powered Irrigation Controller/);
  assert.match(extracted.abstract, /solar-powered field unit/i);
  assert.match(extracted.claims, /plurality of soil-moisture sensors/i);
  assert.match(extracted.description, /EXAMPLE CLAIMS/);
});

test('comparison uses the submitted claim and reference patent text to find overlaps and differences', () => {
  const result = comparePatentDisclosure({
    claims: 'A solar-powered irrigation controller uses soil moisture sensors and reserves battery energy.',
    abstract: '',
    description: ''
  }, {
    title: 'Solar-powered irrigation controller',
    abstract: 'The controller receives soil moisture sensor readings for irrigation zones.',
    description: 'A controller schedules valves from soil moisture readings.'
  });

  assert.ok(result.matchingConcepts.includes('soil moisture'));
  assert.ok(result.matchingConcepts.includes('irrigation controller'));
  assert.ok(result.uniqueConcepts.includes('battery energy'));
  assert.ok(result.differences.length > 0);
  assert.match(result.priorArtDisclosure, /soil moisture sensor readings/);
});
