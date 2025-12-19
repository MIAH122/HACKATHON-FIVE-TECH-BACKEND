const express = require('express');
const router = express.Router();
const TextAnalyzer = require('../services/textAnalyzer');

const analyzer = new TextAnalyzer(); // Plus besoin de clé API !

router.post('/', async (req, res) => {
  try {
    console.log('📥 Requête reçue');
    console.log('Body:', req.body);
    
    const { text } = req.body;

    if (!text) {
      console.log('❌ Texte manquant');
      return res.status(400).json({
        success: false,
        error: 'Le texte est requis'
      });
    }

    if (text.length > 10000) {
      console.log('❌ Texte trop long');
      return res.status(400).json({
        success: false,
        error: 'Le texte est trop long (maximum 10000 caractères)'
      });
    }

    console.log('🔄 Analyse en cours...');
    const result = await analyzer.analyze(text);
    console.log('✅ Analyse réussie');
    res.json(result);

  } catch (error) {
    console.error('❌ ERREUR DÉTAILLÉE:');
    console.error('Message:', error.message);
    console.error('Stack:', error.stack);
    console.error('Response data:', error.response?.data);
    
    res.status(500).json({
      success: false,
      error: error.message || 'Erreur lors de l\'analyse',
      details: error.response?.data || null
    });
  }
});

module.exports = router;
 