require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const { seedDatabase } = require('./db/seed');
const authRoutes = require('./routes/auth').router;
const analysisRoutes = require('./routes/analysis');
const { router: adminRoutes } = require('./routes/admin');
const savedPatentsRoutes = require('./routes/savedPatents');
const activityRoutes = require('./routes/activity');
const { logActivity } = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());

// Record API requests as audit events without storing request bodies, tokens, or query strings.
app.use((req, res, next) => {
  if (
    req.method === 'OPTIONS' ||
    !req.path.startsWith('/api/') ||
    req.path === '/api/health' ||
    req.path === '/api/activity/page-view' ||
    (req.method === 'GET' && req.path === '/api/admin/logs')
  ) return next();
  res.once('finish', () => {
    const level = res.statusCode >= 500 ? 'ERROR' : res.statusCode >= 400 ? 'WARNING' : 'INFO';
    const route = req.path.slice(0, 180);
    const message = `API ${req.method} ${route} completed with HTTP ${res.statusCode}.`;
    void logActivity(level, message, req.user?.id || null);
  });
  next();
});
app.use(express.json());

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/saved-patents', savedPatentsRoutes);
app.use('/api/activity', activityRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// Serve frontend built assets in production
const clientBuildPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientBuildPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(clientBuildPath, 'index.html'), (err) => {
    if (err) {
      res.status(404).send('PatentSense API server is online. Frontend assets not built yet; please start the client via npm run dev.');
    }
  });
});

// Auto-seed database and launch Express listener
async function startServer() {
  try {
    await seedDatabase();
    
    app.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(` PatentSense API Server running on port ${PORT}`);
      console.log(`===================================================`);
    });
  } catch (error) {
    console.error("Critical error during server initialization:", error);
    app.listen(PORT, () => {
      console.log(`PatentSense Server running on port ${PORT} (Database Offline)`);
    });
  }
}

startServer();
