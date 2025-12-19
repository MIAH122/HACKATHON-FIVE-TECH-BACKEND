const express = require('express');
const URLAnalyzer = require('../services/URLAnalyzer');

const router = express.Router();
const analyzer = new URLAnalyzer();

/**
 * @route POST /api/analyze-url
 * @desc Analyser une URL et extraire son contenu
 * @access Public
 */
router.post('/analyze-url', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: "URL est requise"
      });
    }
    
    // Nettoyer et valider l'URL
    let cleanUrl = url.trim();
    if (!cleanUrl) {
      return res.status(400).json({
        success: false,
        error: "URL vide"
      });
    }
    
    console.log(`🔍 Analyse de l'URL: ${cleanUrl}`);
    
    const result = await analyzer.extractContent(cleanUrl);
    
    if (!result.success) {
      console.log(`❌ Échec de l'analyse: ${result.error}`);
      return res.status(400).json(result);
    }
    
    console.log(`✅ Analyse réussie pour: ${result.url || cleanUrl}`);
    
    return res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('❌ Erreur lors de l\'analyse de l\'URL:', error);
    console.error('Stack:', error.stack);
    return res.status(500).json({
      success: false,
      error: `Erreur interne du serveur: ${error.message || 'Erreur inconnue'}`
    });
  }
});

/**
 * @route GET /api/analyze-url
 * @desc Analyser une URL via query parameter (pour les tests)
 * @access Public
 */
router.get('/analyze-url', async (req, res) => {
  try {
    const { url } = req.query;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: "Paramètre 'url' est requis"
      });
    }
    
    const result = await analyzer.extractContent(url);
    
    if (!result.success) {
      return res.status(400).json(result);
    }
    
    return res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Erreur lors de l\'analyse de l\'URL:', error);
    return res.status(500).json({
      success: false,
      error: "Erreur interne du serveur"
    });
  }
});

/**
 * @route POST /api/analyze-batch
 * @desc Analyser plusieurs URLs en batch
 * @access Public
 */
router.post('/analyze-batch', async (req, res) => {
  try {
    const { urls } = req.body;
    
    if (!Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Liste d'URLs est requise"
      });
    }
    
    // Limiter à 10 URLs par batch
    const limitedUrls = urls.slice(0, 10);
    
    const results = await Promise.all(
      limitedUrls.map(async (url) => {
        const result = await analyzer.extractContent(url);
        return {
          url,
          ...result
        };
      })
    );
    
    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);
    
    return res.json({
      success: true,
      data: {
        total: results.length,
        successful: successful.length,
        failed: failed.length,
        results,
        summary: {
          successful: successful.map(r => ({
            url: r.url,
            type: r.type,
            title: r.title,
            content_length: r.content ? r.content.length : 0
          })),
          failed: failed.map(r => ({
            url: r.url,
            error: r.error
          }))
        }
      }
    });
  } catch (error) {
    console.error('Erreur lors de l\'analyse batch:', error);
    return res.status(500).json({
      success: false,
      error: "Erreur interne du serveur"
    });
  }
});

/**
 * @route GET /api/analyze/health
 * @desc Vérifier l'état du service d'analyse
 * @access Public
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: "Service d'analyse d'URL opérationnel",
    timestamp: new Date().toISOString(),
    service: "URLAnalyzer",
    version: "1.0.0"
  });
});

/**
 * @route GET /api/analyze/info
 * @desc Obtenir des informations sur le service
 * @access Public
 */
router.get('/info', (req, res) => {
  res.json({
    success: true,
    data: {
      service: "URLAnalyzer",
      version: "1.0.0",
      features: [
        "Extraction de contenu web",
        "Analyse de vidéos YouTube",
        "Détection de type de contenu",
        "Protection SSRF",
        "Limite de taille de téléchargement: 2MB",
        "Timeout: 15 secondes"
      ],
      supported_urls: [
        "Pages web (HTML)",
        "YouTube (watch, embed, shorts, youtu.be)",
        "HTTPS recommandé"
      ],
      limitations: [
        "Pas de support pour les fichiers PDF/Word",
        "Pas de JavaScript côté client",
        "Pas de vidéos autres que YouTube"
      ]
    }
  });
});

module.exports = router;