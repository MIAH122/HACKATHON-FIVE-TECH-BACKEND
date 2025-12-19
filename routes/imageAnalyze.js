const express = require('express');
const multer = require('multer');
const ImageAnalyzer = require('../services/imageAnalyzer');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 Mo
  },
});

const analyzer = new ImageAnalyzer();

router.post(
  '/',
  upload.single('image'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'Aucune image reçue. Utilisez le champ "image" dans le formulaire.',
        });
      }

      const result = await analyzer.analyze(req.file.buffer);
      return res.json(result);
    } catch (error) {
      console.error('Erreur analyse image :', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Erreur lors de l’analyse de l’image',
      });
    }
  }
);

module.exports = router;







