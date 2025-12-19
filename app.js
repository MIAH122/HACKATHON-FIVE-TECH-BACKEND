require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const analyzeRouter = require('./routes/analyze');
const imageAnalyzeRouter = require('./routes/imageAnalyze');
const authRouter = require('./routes/auth');
const profileRouter = require('./routes/profile');
const urlAnalyzerRouter = require('./routes/urlAnalyzer');

const app = express();

// Configuration CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route de test
app.get('/', (req, res) => {
  res.json({ 
    success: true, 
    message: 'API EduCheck est fonctionnelle',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      analyze: '/api/analyze',
      'analyze-image': '/api/analyze-image',
      profile: '/api/profile',
      'analyze-url': '/api/analyze-url'
    }
  });
});

// Route pour vérifier la santé de l'API
app.get('/health', (req, res) => {
  res.json({ 
    success: true, 
    status: 'OK',
    timestamp: new Date().toISOString()
  });
});

// Routes API
app.use('/api/analyze', analyzeRouter);
app.use('/api/analyze-image', imageAnalyzeRouter);
app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api', urlAnalyzerRouter);

// Servir les fichiers uploadés statiquement
const uploadsDir = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsDir));

// Créer les dossiers nécessaires s'ils n'existent pas
const fs = require('fs');
[uploadsDir, path.join(uploadsDir, 'profiles')].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`📁 Dossier créé: ${dir}`);
  }
});

// Gestion des erreurs 404
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: 'Route non trouvée',
    path: req.path,
    method: req.method
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('❌ Erreur non gérée:', err.stack || err);
  
  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production' 
    ? 'Erreur interne du serveur' 
    : err.message;
  
  res.status(statusCode).json({ 
    success: false, 
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

module.exports = app;