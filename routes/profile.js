const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate } = require('../middleware/auth');
const db = require('../models');

const User = db.User;
const router = express.Router();

// Configuration du stockage pour les photos de profil
const uploadsDir = path.join(__dirname, '..', 'uploads', 'profiles');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const userId = req.user.id;
    const timestamp = Date.now();
    const extension = path.extname(file.originalname) || '.jpg';
    const filename = `profile-${userId}-${timestamp}${extension}`;
    cb(null, filename);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const mimetype = allowedTypes.test(file.mimetype);
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Seules les images (JPEG, PNG, GIF) sont autorisées.'));
  }
});

// GET /api/profile - Récupérer le profil de l'utilisateur connecté
router.get('/', authenticate, async (req, res) => {
  try {
    const user = req.user;
    
    return res.json({
      success: true,
      user: user.toJSON()
    });
  } catch (err) {
    console.error('❌ Erreur de récupération du profil:', err);
    return res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la récupération du profil.'
    });
  }
});

// PUT /api/profile - Mettre à jour le profil
router.put('/', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const { first_name, last_name, gender, birth_date, bio } = req.body;
    
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Utilisateur non trouvé.'
      });
    }
    
    // Mettre à jour les champs
    if (first_name !== undefined) user.first_name = first_name.trim();
    if (last_name !== undefined) user.last_name = last_name.trim();
    if (gender !== undefined) user.gender = gender;
    if (birth_date !== undefined) user.birth_date = birth_date;
    if (bio !== undefined) user.bio = bio?.trim() || null;
    
    await user.save();
    
    return res.json({
      success: true,
      message: 'Profil mis à jour avec succès.',
      user: user.toJSON()
    });
  } catch (err) {
    console.error('❌ Erreur de mise à jour du profil:', err);
    return res.status(500).json({
      success: false,
      error: 'Erreur lors de la mise à jour du profil.'
    });
  }
});

// POST /api/profile/photo - Télécharger une photo de profil
router.post('/photo', authenticate, upload.single('profile_photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Aucun fichier téléchargé.'
      });
    }

    const userId = req.user.id;
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Utilisateur non trouvé.'
      });
    }

    // Construire l'URL de la photo
    const profilePhoto = `profiles/${req.file.filename}`;
    const profilePhotoUrl = `${process.env.APP_URL || 'http://localhost:3001'}/uploads/profiles/${req.file.filename}`;

    // Mettre à jour l'utilisateur
    user.profile_photo = profilePhotoUrl;
    await user.save();

    return res.json({
      success: true,
      message: 'Photo de profil mise à jour avec succès.',
      data: {
        profile_photo: user.profile_photo,
        profile_photo_url: profilePhotoUrl
      }
    });
  } catch (err) {
    console.error('❌ Erreur d\'upload de photo:', err);
    
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          error: 'Le fichier est trop volumineux (maximum 5MB).'
        });
      }
    }
    
    return res.status(500).json({
      success: false,
      error: 'Erreur interne lors de l\'upload de la photo.'
    });
  }
});

// DELETE /api/profile/photo - Supprimer la photo de profil
router.delete('/photo', authenticate, async (req, res) => {
  try {
    const user = req.user;
    
    if (!user.profile_photo) {
      return res.status(400).json({
        success: false,
        error: 'Vous n\'avez pas de photo de profil.'
      });
    }
    
    // Extraire le nom du fichier de l'URL
    const filename = path.basename(user.profile_photo);
    const photoPath = path.join(uploadsDir, filename);
    
    // Supprimer le fichier physique
    if (fs.existsSync(photoPath)) {
      fs.unlinkSync(photoPath);
    }
    
    // Mettre à jour la base de données
    user.profile_photo = null;
    await user.save();
    
    return res.json({
      success: true,
      message: 'Photo de profil supprimée avec succès.'
    });
  } catch (err) {
    console.error('❌ Erreur de suppression de photo:', err);
    return res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la suppression de la photo.'
    });
  }
});

module.exports = router;