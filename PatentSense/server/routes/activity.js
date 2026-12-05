const express = require('express');
const router = express.Router();
const { authenticateToken } = require('./auth');
const { logActivity } = require('../utils/logger');

// Client-side route visits are logged separately because they do not necessarily
// trigger another application API request.
router.post('/page-view', authenticateToken, async (req, res) => {
  const page = req.body?.page;
  if (typeof page !== 'string' || !page.startsWith('/') || page.startsWith('//') || page.length > 200) {
    return res.status(400).json({ error: 'A valid application page path is required.' });
  }

  await logActivity('INFO', `Page viewed: ${page}`, req.user.id);
  res.status(204).end();
});

router.post('/logout', authenticateToken, async (req, res) => {
  await logActivity('INFO', 'User logged out.', req.user.id);
  res.status(204).end();
});

module.exports = router;
