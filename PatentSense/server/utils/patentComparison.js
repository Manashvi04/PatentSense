const STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'also', 'among', 'and', 'are', 'based',
  'being', 'between', 'both', 'can', 'comprising', 'configured', 'each', 'from',
  'have', 'into', 'may', 'more', 'most', 'other', 'over', 'such', 'than', 'that',
  'the', 'their', 'there', 'these', 'they', 'this', 'through', 'using', 'various',
  'was', 'were', 'which', 'while', 'with', 'within', 'wherein', 'would', 'include',
  'includes', 'including', 'invention', 'inventions', 'system', 'systems', 'method',
  'methods', 'device', 'devices', 'apparatus', 'application', 'patent', 'present',
  'provided', 'provides', 'provide', 'used', 'use', 'user', 'one', 'two', 'first',
  'second', 'plurality', 'respective', 'said', 'claim', 'claims'
]);

const SECTION_ENDINGS = 'ABSTRACT|TECHNICAL FIELD|BACKGROUND|SUMMARY|DETAILED DESCRIPTION|EXAMPLE CLAIMS|CLAIMS|DRAWINGS|BRIEF DESCRIPTION OF THE DRAWINGS';

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .match(/[a-z][a-z0-9-]{2,}/g) || [];
}

function conceptSet(text) {
  const words = tokenize(text).filter(word => !STOP_WORDS.has(word));
  const concepts = new Set(words);
  for (let index = 0; index < words.length - 1; index += 1) {
    concepts.add(`${words[index]} ${words[index + 1]}`);
  }
  return concepts;
}

function rankedConcepts(text, excluded, limit = 6) {
  const words = tokenize(text).filter(word => !STOP_WORDS.has(word));
  const frequencies = new Map();
  const add = (concept, weight) => {
    if (!excluded.has(concept)) {
      frequencies.set(concept, (frequencies.get(concept) || 0) + weight);
    }
  };
  words.forEach(word => add(word, 1));
  for (let index = 0; index < words.length - 1; index += 1) {
    add(`${words[index]} ${words[index + 1]}`, 3);
  }
  return [...frequencies.entries()]
    .sort((left, right) => right[1] - left[1] || right[0].length - left[0].length)
    .slice(0, limit)
    .map(([concept]) => concept);
}

function comparePatentDisclosure({ claims, abstract, description }, priorPatent) {
  const submittedClaims = String(claims || '').trim();
  const queryText = [submittedClaims, abstract, description].filter(Boolean).join(' ');
  const priorText = [priorPatent?.title, priorPatent?.abstract, priorPatent?.description]
    .filter(Boolean)
    .join(' ');
  const queryConcepts = conceptSet(queryText);
  const priorConcepts = conceptSet(priorText);
  const matchingConcepts = [...queryConcepts]
    .filter(concept => priorConcepts.has(concept))
    .sort((left, right) => right.length - left.length || left.localeCompare(right))
    .slice(0, 6);
  const uniqueConcepts = rankedConcepts(queryText, priorConcepts);
  const differences = uniqueConcepts.slice(0, 4);

  return {
    matchingConcepts,
    uniqueConcepts,
    differences,
    priorArtDisclosure: priorPatent?.abstract || priorPatent?.description || ''
  };
}

function extractSection(text, headingPattern, endingPattern = SECTION_ENDINGS) {
  const heading = new RegExp(`^\\s*(?:${headingPattern})\\s*:?\\s*$`, 'im');
  const match = heading.exec(text);
  if (!match) return '';
  const start = match.index + match[0].length;
  const rest = text.slice(start);
  const ending = new RegExp(`^\\s*(?:${endingPattern})\\s*:?\\s*$`, 'im');
  const endMatch = ending.exec(rest);
  return rest.slice(0, endMatch ? endMatch.index : rest.length).trim();
}

function extractPatentDocument(text, fallbackTitle) {
  const title = extractSection(text, 'TITLE') || fallbackTitle;
  const abstract = extractSection(text, 'ABSTRACT') || String(text).trim().slice(0, 2000);
  const claims = extractSection(text, '(?:EXAMPLE\\s+)?CLAIMS?|WHAT IS CLAIMED IS');
  return {
    title,
    abstract,
    claims,
    description: String(text || '').trim()
  };
}

module.exports = { comparePatentDisclosure, extractPatentDocument };
