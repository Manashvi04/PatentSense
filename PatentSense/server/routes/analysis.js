const express = require('express');
const router = express.Router();
const { run, get, all } = require('../db/database');
const { authenticateToken } = require('./auth');
const axios = require('axios');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const path = require('path');
const FLASK_URL = process.env.FLASK_URL || 'http://localhost:5001';
const { logActivity } = require('../utils/logger');
const { comparePatentDisclosure, extractPatentDocument } = require('../utils/patentComparison');

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!['.pdf', '.docx', '.txt'].includes(extension)) {
      return callback(new Error('Supported file formats are PDF, DOCX, and TXT.'));
    }
    callback(null, true);
  }
}).single('document');

async function createAnalysis(req, res, {
  title,
  abstract,
  claims,
  description,
  technologyDomain,
  keywords,
  referencePatentId
}) {
  if (!title || !abstract || !description) {
    return res.status(400).json({ error: 'Title, abstract, and description are required.' });
  }
  try {
    const candidates = await all('SELECT id, title, abstract, description, category FROM patents');
    const response = await axios.post(`${FLASK_URL}/api/similarity`, {
      query: { title, abstract, description: [description, claims].filter(Boolean).join('\n') },
      candidates,
      includeAll: referencePatentId !== undefined && referencePatentId !== ''
    }, { timeout: 60000 });
    const { results } = response.data;
    if (!results || results.length === 0) {
      throw new Error('No similarity results returned from AI service');
    }
    const parsedReferenceId = referencePatentId === undefined || referencePatentId === ''
      ? null
      : Number(referencePatentId);
    if (parsedReferenceId !== null && (!Number.isSafeInteger(parsedReferenceId) || parsedReferenceId < 1)) {
      return res.status(400).json({ error: 'Selected comparison patent is invalid.' });
    }
    const selectedReference = parsedReferenceId === null
      ? null
      : candidates.find(patent => patent.id === parsedReferenceId);
    if (parsedReferenceId !== null && !selectedReference) {
      return res.status(404).json({ error: 'Selected comparison patent was not found in the patent library.' });
    }
    const bestMatch = selectedReference
      ? results.find(result => result.id === parsedReferenceId)
      : results.reduce((prev, cur) =>
      cur.similarities.overall > prev.similarities.overall ? cur : prev,
      results[0]
    );
    if (!bestMatch) {
      throw new Error('Similarity service did not return a score for the selected comparison patent.');
    }
    const closestPatent = selectedReference || candidates.find(patent => patent.id === bestMatch.id);
    const resolvedTechnologyDomain = technologyDomain && technologyDomain !== 'Uploaded Document Analysis'
      ? technologyDomain
      : closestPatent?.category || 'Unclassified';
    const noveltyScore = Math.max(0, Math.min(100, 100 - bestMatch.similarities.overall));
    const similarityPercentage = bestMatch.similarities.overall;
    // Placeholder AI summary – you can replace with richer generation later
    const aiSummary = `Similarity analysis performed via Sentence‑BERT. Highest match: ${bestMatch.id} – ${bestMatch.similarities.overall}% similarity.`;
    const analysisResults = {
      noveltyScore,
      similarityPercentage,
      aiSummary,
      closestPatent: { id: bestMatch.id },
      topMatches: results.slice(0, 4).map((r) => ({
        id: r.id,
        similarity: r.similarities.overall,
        similarities: r.similarities
      }))
    };

    const keywordsStr = Array.isArray(keywords) ? JSON.stringify(keywords) : '[]';

    const query = `
      INSERT INTO analysis_history (
        user_id, title, abstract, claims, description, technology_domain, keywords, novelty_score,
        similarity_percentage, ai_summary, closest_patent_id, raw_results_json, is_favorite
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `;

    const result = await run(query, [
      req.user.id,
      title,
      abstract,
      String(claims || ''),
      description,
      resolvedTechnologyDomain,
      keywordsStr,
      analysisResults.noveltyScore,
      analysisResults.similarityPercentage,
      analysisResults.aiSummary,
      analysisResults.closestPatent.id,
      JSON.stringify(analysisResults.topMatches)
    ]);

    await logActivity('INFO', `Patent analysis submitted: "${title}" — Novelty Score: ${analysisResults.noveltyScore}%`, req.user.id);

    res.status(201).json({
      id: result.id,
      ...analysisResults,
      technologyDomain: resolvedTechnologyDomain,
      keywords: Array.isArray(keywords) ? keywords : []
    });
  } catch (error) {
    console.error('Error analyzing patent:', error);
    await logActivity('ERROR', `Analysis submission failed for user ${req.user.id}: ${error.message}`, req.user.id);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

// Submit typed patent information for analysis.
router.post('/submit', authenticateToken, async (req, res) => createAnalysis(req, res, req.body));

router.post('/upload', authenticateToken, (req, res, next) => {
  uploadDocument(req, res, (err) => {
    if (!err) return next();
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({
      error: status === 413 ? 'Document exceeds the 25 MB upload limit.' : err.message
    });
  });
}, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a PDF, DOCX, or TXT patent document.' });
  try {
    const extension = path.extname(req.file.originalname).toLowerCase();
    let extractedText;
    if (extension === '.txt') {
      extractedText = req.file.buffer.toString('utf8');
    } else if (extension === '.docx') {
      const result = await mammoth.extractRawText({ buffer: req.file.buffer });
      extractedText = result.value;
    } else {
      const result = await pdfParse(req.file.buffer);
      extractedText = result.text;
    }
    extractedText = extractedText.trim();
    if (!extractedText) {
      return res.status(400).json({ error: 'No readable text was found in this document.' });
    }
    if (extractedText.length > 300000) {
      return res.status(413).json({ error: 'Extracted document text exceeds the 300,000 character analysis limit.' });
    }
    const title = path.basename(req.file.originalname, extension).replace(/[_-]+/g, ' ').trim();
    const keywords = typeof req.body.keywords === 'string'
      ? JSON.parse(req.body.keywords)
      : [];
    return createAnalysis(req, res, {
      title: title || 'Uploaded Patent Document',
      ...extractPatentDocument(extractedText, title || 'Uploaded Patent Document'),
      technologyDomain: req.body.technologyDomain,
      keywords,
      referencePatentId: req.body.referencePatentId
    });
  } catch (error) {
    console.error('Document extraction error:', error);
    return res.status(400).json({ error: 'The document could not be read. Verify the file is a valid PDF, DOCX, or UTF-8 TXT.' });
  }
});

// 2. Toggle Favorite status
router.put('/history/:id/favorite', authenticateToken, async (req, res) => {
  const { isFavorite } = req.body;
  try {
    const favoriteInt = isFavorite ? 1 : 0;
    const result = await run(
      "UPDATE analysis_history SET is_favorite = ? WHERE id = ? AND user_id = ?",
      [favoriteInt, req.params.id, req.user.id]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Record not found or unauthorized' });
    }
    res.json({ success: true, isFavorite });
  } catch (err) {
    console.error('Error toggling favorite:', err);
    res.status(500).json({ error: 'Failed to update favorite status.' });
  }
});

// 3. Get search history list for active user
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT h.id, h.title, h.novelty_score, h.similarity_percentage, h.technology_domain, h.keywords, h.is_favorite, h.created_at, p.title as closest_patent_title, p.patent_number as closest_patent_number, p.category as closest_patent_category
      FROM analysis_history h
      LEFT JOIN patents p ON h.closest_patent_id = p.id
      WHERE h.user_id = ?
      ORDER BY h.created_at DESC
    `;
    const history = await all(query, [req.user.id]);
    
    // Parse keywords for each history record
    const parsedHistory = history.map(item => ({
      ...item,
      technology_domain: item.technology_domain === 'Uploaded Document Analysis'
        ? item.closest_patent_category || 'Unclassified'
        : item.technology_domain || item.closest_patent_category || 'Unclassified',
      keywords: item.keywords ? JSON.parse(item.keywords) : [],
      is_favorite: !!item.is_favorite
    }));

    res.json(parsedHistory);
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Delete report
router.delete('/history/:id', authenticateToken, async (req, res) => {
  try {
    const result = await run(
      "DELETE FROM analysis_history WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Record not found or unauthorized' });
    }
    await logActivity('INFO', `Analysis record ID ${req.params.id} deleted by user ${req.user.id}.`, req.user.id);
    res.json({ success: true, message: 'Report deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete report.' });
  }
});

// 5. Get single history record details
router.get('/history/:id', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT h.*,
        p.title as closest_patent_title,
        p.patent_number as closest_patent_number,
        p.category as closest_patent_category,
        p.assignee as closest_patent_assignee,
        p.filing_date as closest_patent_filing_date,
        p.abstract as closest_patent_abstract,
        p.description as closest_patent_description
      FROM analysis_history h
      LEFT JOIN patents p ON h.closest_patent_id = p.id
      WHERE h.id = ? AND h.user_id = ?
    `;
    const record = await get(query, [req.params.id, req.user.id]);
    if (!record) {
      return res.status(404).json({ error: 'Analysis record not found' });
    }

    const storedMatches = JSON.parse(record.raw_results_json);
    const matchIds = [...new Set(storedMatches.map(match => match.id).filter(Number.isInteger))];
    const matchDetails = matchIds.length
      ? await all(
          `SELECT id, title, patent_number, assignee, filing_date, category FROM patents WHERE id IN (${matchIds.map(() => '?').join(', ')})`,
          matchIds
        )
      : [];
    const patentsById = new Map(matchDetails.map(patent => [patent.id, patent]));
    const topMatches = storedMatches.map(match => {
      const patent = patentsById.get(match.id);
      const similarity = Number(match.similarity ?? match.similarities?.overall ?? 0);
      return {
        ...match,
        title: patent?.title || match.title || `Patent ${match.id}`,
        patent_number: patent?.patent_number || match.patent_number || 'Not available',
        applicant: patent?.assignee || match.applicant || 'Not available',
        publication_date: patent?.filing_date || match.publication_date || 'Not available',
        technology: patent?.category || match.technology || record.technology_domain || 'Not specified',
        similarity,
        relevance: match.relevance || (similarity >= 50 ? 'High' : similarity >= 30 ? 'Medium' : 'Low')
      };
    });
    const comparison = record.closest_patent_id
      ? comparePatentDisclosure(
          { claims: record.claims, abstract: record.abstract, description: record.description },
          {
            title: record.closest_patent_title,
            abstract: record.closest_patent_abstract,
            description: record.closest_patent_description
          }
        )
      : { matchingConcepts: [], uniqueConcepts: [], differences: [], priorArtDisclosure: '' };
    const comparisonNote = record.claims
      ? `Text comparison found ${comparison.matchingConcepts.length} shared technical concept${comparison.matchingConcepts.length === 1 ? '' : 's'} and identified ${comparison.uniqueConcepts.length} terms present in your disclosure but not in the reference text.`
      : 'No claims were recorded for this report. The comparison uses the submitted abstract and description only; submit claims in a new analysis for claim-specific results.';

    res.json({
      id: record.id,
      title: record.title,
      abstract: record.abstract,
      claims: record.claims || '',
      description: record.description,
      technologyDomain: record.technology_domain === 'Uploaded Document Analysis'
        ? record.closest_patent_category || 'Unclassified'
        : record.technology_domain || record.closest_patent_category || 'Unclassified',
      keywords: record.keywords ? JSON.parse(record.keywords) : [],
      noveltyScore: record.novelty_score,
      similarityPercentage: record.similarity_percentage,
      aiSummary: record.ai_summary,
      yourClaim: record.claims || '',
      priorArtDisclosure: comparison.priorArtDisclosure,
      uniqueConcepts: comparison.uniqueConcepts,
      matchingConcepts: comparison.matchingConcepts,
      aiAssessment: `${comparisonNote} Reference claims are not available in the local patent dataset; the reference text shown is its abstract. This comparison is informational and is not a legal opinion.`,
      isFavorite: !!record.is_favorite,
      created_at: record.created_at,
      closestPatent: {
        id: record.closest_patent_id,
        title: record.closest_patent_title,
        patent_number: record.closest_patent_number,
        category: record.closest_patent_category,
        applicant: record.closest_patent_assignee || 'Not available',
        filing_date: record.closest_patent_filing_date || 'Not available',
        publication_date: record.closest_patent_filing_date || 'Not available',
        abstract: record.closest_patent_abstract || '',
        matching_concepts: comparison.matchingConcepts,
        differences: comparison.differences
      },
      topMatches
    });
  } catch (error) {
    console.error('Error fetching history details:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 6. Get aggregate statistics for the dashboard
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const countRow = await get("SELECT COUNT(*) as totalScans FROM analysis_history WHERE user_id = ?", [userId]);
    const avgRow = await get("SELECT AVG(novelty_score) as avgNovelty FROM analysis_history WHERE user_id = ?", [userId]);
    const favRow = await get("SELECT COUNT(*) as count FROM analysis_history WHERE user_id = ? AND is_favorite = 1", [userId]);
    
    // Distribution metrics
    const distRows = await all(`
      SELECT 
        SUM(CASE WHEN novelty_score >= 75 THEN 1 ELSE 0 END) as highCount,
        SUM(CASE WHEN novelty_score >= 45 AND novelty_score < 75 THEN 1 ELSE 0 END) as mediumCount,
        SUM(CASE WHEN novelty_score < 45 THEN 1 ELSE 0 END) as lowCount
      FROM analysis_history 
      WHERE user_id = ?
    `, [userId]);

    // Categories analyzed
    const categoryRows = await all(`
      SELECT p.category, COUNT(h.id) as count
      FROM analysis_history h
      JOIN patents p ON h.closest_patent_id = p.id
      WHERE h.user_id = ?
      GROUP BY p.category
      ORDER BY count DESC
    `, [userId]);

    // Recent scans
    const recentScans = await all(`
      SELECT id, title, novelty_score, similarity_percentage, created_at
      FROM analysis_history
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 5
    `, [userId]);

    // Monthly trend (scans per day for last 30 days)
    const monthlyTrend = await all(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM analysis_history
      WHERE user_id = ? AND created_at >= DATE('now', '-29 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [userId]);

    // Weekly trend (scans per day for last 7 days)
    const weeklyTrend = await all(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM analysis_history
      WHERE user_id = ? AND created_at >= DATE('now', '-6 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [userId]);

    // Build day map helper
    const buildDayMap = (rows, days, labelFormat) => {
      const map = {};
      rows.forEach(r => { map[r.date] = r.count; });
      const result = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().split('T')[0];
        const label = labelFormat === 'week'
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        result.push({ label, value: map[key] || 0 });
      }
      return result;
    };

    res.json({
      totalScans: countRow.totalScans || 0,
      avgNovelty: avgRow.avgNovelty ? Math.round(avgRow.avgNovelty) : 0,
      totalFavorites: favRow.count || 0,
      distribution: {
        high: distRows[0].highCount || 0,
        medium: distRows[0].mediumCount || 0,
        low: distRows[0].lowCount || 0
      },
      categories: categoryRows,
      recentScans,
      weeklyTrend: buildDayMap(weeklyTrend, 7, 'week'),
      monthlyTrend: buildDayMap(monthlyTrend, 30, 'month')
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 7. Search reference patents
router.get('/patents', authenticateToken, async (req, res) => {
  const { search, category } = req.query;
  try {
    let sql = "SELECT * FROM patents WHERE 1=1";
    const params = [];

    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }

    if (search) {
      sql += " AND (title LIKE ? OR abstract LIKE ? OR patent_number LIKE ?)";
      const searchParam = `%${search}%`;
      params.push(searchParam, searchParam, searchParam);
    }

    sql += " ORDER BY title ASC";
    const patents = await all(sql, params);
    res.json(patents);
  } catch (error) {
    console.error('Error searching patents:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 8. Similarity search endpoint (used by SimilaritySearch workspace)
router.post('/similarity', authenticateToken, async (req, res) => {
  const { query } = req.body;
  if (!query) {
    return res.status(400).json({ error: 'Query text is required.' });
  }
  try {
    // Fetch reference patents with needed fields
    const candidates = await all(`
      SELECT id, patent_number, title, abstract, description, technology, publication_date
      FROM patents
    `);
    // Call Flask service with query (as title) and candidates
    const response = await axios.post(`${FLASK_URL}/api/similarity`, {
      query: { title: query, abstract: '', description: '' },
      candidates
    });
    const { results } = response.data;
    // Map results to include extra fields from candidates
    const enriched = results.map(r => {
      const cand = candidates.find(c => c.id === r.id) || {};
      return {
        id: r.id,
        patent_number: cand.patent_number,
        title: cand.title,
        technology: cand.technology,
        publication_date: cand.publication_date,
        similarity: r.similarities.overall,
        matching_concepts: [] // placeholder
      };
    });
    res.json({ results: enriched });
  } catch (err) {
    console.error('Similarity search error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

module.exports = router;
