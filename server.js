const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

// Import des routes
const authRoutes = require('./routes/auth');
const analyzeRoutes = require('./routes/analyze');
const profileRoutes = require('./routes/profile');
const imageAnalyzeRoutes = require('./routes/imageAnalyze');
const urlAnalyzerRoutes = require('./routes/urlAnalyzer');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(morgan('dev'));

// Route de test
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'EduCheck API'
  });
});

// Route racine
app.get('/', (req, res) => {
  res.json({
    message: 'API EduCheck',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      analyze: '/api/analyze',
      imageAnalyze: '/api/analyze-image',
      profile: '/api/profile',
      urlAnalyzer: '/api/analyze-url'
    }
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/analyze', analyzeRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/analyze-image', imageAnalyzeRoutes);
app.use('/api', urlAnalyzerRoutes);

// Servir les fichiers uploadés
app.use('/uploads', express.static('uploads'));

// 404 Handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route non trouvée.'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Erreur serveur:', err.message);
  
  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Une erreur est survenue.'
      : err.message
  });
});

// Démarrer le serveur
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur le port ${PORT}`);
  console.log(`📚 API disponible sur http://localhost:${PORT}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
});