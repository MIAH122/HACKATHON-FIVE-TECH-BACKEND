const jwt = require('jsonwebtoken');
const db = require('../models');

const User = db.User;
const JWT_SECRET = process.env.JWT_SECRET || 'educheck_super_secret_key_2024';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// Fonction utilitaire pour formater la réponse utilisateur
const formatUserResponse = (user) => {
  if (!user) return null;
  
  const userObj = user.toJSON ? user.toJSON() : user;
  
  // Supprimer les champs sensibles
  delete userObj.password_hash;
  
  // Ajouter le nom complet
  userObj.full_name = `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim();
  
  return userObj;
};

// Inscription d'un nouvel utilisateur
exports.register = async (req, res) => {
  try {
    const { 
      email, 
      password, 
      first_name, 
      last_name, 
      gender, 
      birth_date,
      role = 'teacher' 
    } = req.body;

    console.log('🚀 req.body:', req.body);


    // Validation basique
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email et mot de passe sont requis.'
      });
    }

    // Validation email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'Veuillez fournir une adresse email valide.'
      });
    }

    // Vérifier si l'utilisateur existe déjà
    const existingUser = await User.findOne({ 
      where: { email: email.toLowerCase().trim() } 
    });
    
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'Un compte avec cet email existe déjà.'
      });
    }

    // Validation du rôle
    const validRoles = ['teacher', 'admin', 'student'];
    const userRole = validRoles.includes(role) ? role : 'teacher';

    // Créer l'utilisateur
    const userData = {
      email: email.toLowerCase().trim(),
      password_hash: password,
      first_name: first_name?.trim() || null,
      last_name: last_name?.trim() || null,
      gender: gender?.trim() || null,
      birth_date: birth_date || null,
      role: userRole,
      is_active: true
    };

    console.log('📦 Données utilisateur:', { ...userData, password_hash: '***' });

    const user = await User.create(userData);
    console.log('✅ Utilisateur créé avec ID:', user.id);

    // Générer le token JWT
    const token = jwt.sign(
      { 
        id: user.id,
        email: user.email,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Mettre à jour la dernière connexion
    await user.update({ last_login: new Date() });

    // Formater la réponse
    const userResponse = formatUserResponse(user);

    return res.status(201).json({
      success: true,
      message: 'Inscription réussie ! Bienvenue sur EduCheck.',
      token,
      user: userResponse
    });

  } catch (error) {
    console.error('🔥 Erreur inscription:', error);
    
    // Gestion des erreurs de validation Sequelize
    if (error.name === 'SequelizeValidationError') {
      const errors = error.errors.map(err => ({
        field: err.path,
        message: err.message
      }));
      
      return res.status(400).json({
        success: false,
        error: 'Erreur de validation des données.',
        details: errors
      });
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        success: false,
        error: 'Cet email est déjà utilisé.'
      });
    }

    return res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'production' 
        ? 'Une erreur est survenue lors de l\'inscription.' 
        : error.message
    });
  }
};

// Connexion d'un utilisateur
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('🔑 Tentative de connexion pour:', email);

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email et mot de passe sont requis.'
      });
    }

    // Trouver l'utilisateur
    const user = await User.findOne({ 
      where: { 
        email: email.toLowerCase().trim()
      } 
    });

    if (!user) {
      console.log('❌ Utilisateur non trouvé:', email);
      return res.status(401).json({
        success: false,
        error: 'Email ou mot de passe incorrect.'
      });
    }

    // Vérifier si le compte est actif
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        error: 'Ce compte a été désactivé.'
      });
    }

    // Vérifier le mot de passe
    const isValidPassword = await user.validatePassword(password);
    if (!isValidPassword) {
      console.log('❌ Mot de passe incorrect pour:', email);
      return res.status(401).json({
        success: false,
        error: 'Email ou mot de passe incorrect.'
      });
    }

    // Générer le token JWT
    const token = jwt.sign(
      { 
        id: user.id,
        email: user.email,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Mettre à jour la dernière connexion
    await user.update({ last_login: new Date() });

    // Formater la réponse
    const userResponse = formatUserResponse(user);

    console.log('✅ Connexion réussie pour:', email);

    return res.json({
      success: true,
      message: 'Connexion réussie ! Bienvenue de retour.',
      token,
      user: userResponse
    });

  } catch (error) {
    console.error('🔥 Erreur connexion:', error);
    
    return res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'production' 
        ? 'Une erreur est survenue lors de la connexion.' 
        : error.message
    });
  }
};

// Vérification du token
exports.verifyToken = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Token non fourni ou format invalide.'
      });
    }

    const token = authHeader.substring(7); // Enlever "Bearer "
    
    // Vérifier le token
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: 'Token expiré.'
        });
      }
      
      if (jwtError.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          error: 'Token invalide.'
        });
      }
      
      throw jwtError;
    }

    // Trouver l'utilisateur
    const user = await User.findByPk(decoded.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Utilisateur non trouvé.'
      });
    }

    // Vérifier si le compte est actif
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        error: 'Ce compte a été désactivé.'
      });
    }

    // Formater la réponse
    const userResponse = formatUserResponse(user);

    return res.json({
      success: true,
      message: 'Token valide.',
      user: userResponse
    });

  } catch (error) {
    console.error('🔥 Erreur vérification token:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Erreur de vérification du token.'
    });
  }
};

// Récupérer le profil utilisateur
exports.getProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Non autorisé.'
      });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Utilisateur non trouvé.'
      });
    }

    // Formater la réponse
    const userResponse = formatUserResponse(user);

    return res.json({
      success: true,
      user: userResponse
    });

  } catch (error) {
    console.error('🔥 Erreur récupération profil:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Erreur lors de la récupération du profil.'
    });
  }
};

// Mettre à jour le profil utilisateur
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { first_name, last_name, gender, birth_date, bio, profile_photo } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Non autorisé.'
      });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Utilisateur non trouvé.'
      });
    }

    // Préparer les données de mise à jour
    const updateData = {};
    
    if (first_name !== undefined) updateData.first_name = first_name.trim() || null;
    if (last_name !== undefined) updateData.last_name = last_name.trim() || null;
    if (gender !== undefined) updateData.gender = gender.trim() || null;
    if (birth_date !== undefined) updateData.birth_date = birth_date || null;
    if (bio !== undefined) updateData.bio = bio.trim() || null;
    if (profile_photo !== undefined) updateData.profile_photo = profile_photo || null;

    // Mettre à jour l'utilisateur
    await user.update(updateData);

    // Formater la réponse
    const userResponse = formatUserResponse(user);

    return res.json({
      success: true,
      message: 'Profil mis à jour avec succès.',
      user: userResponse
    });

  } catch (error) {
    console.error('🔥 Erreur mise à jour profil:', error);
    
    if (error.name === 'SequelizeValidationError') {
      const errors = error.errors.map(err => ({
        field: err.path,
        message: err.message
      }));
      
      return res.status(400).json({
        success: false,
        error: 'Erreur de validation des données.',
        details: errors
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Erreur lors de la mise à jour du profil.'
    });
  }
};

// Déconnexion
exports.logout = async (req, res) => {
  try {
    // Avec JWT stateless, il n'y a pas de session à détruire côté serveur
    // Le client doit simplement supprimer le token
    
    return res.json({
      success: true,
      message: 'Déconnexion réussie.'
    });

  } catch (error) {
    console.error('🔥 Erreur déconnexion:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Erreur lors de la déconnexion.'
    });
  }
};

// Liste des utilisateurs (admin seulement)
exports.getAllUsers = async (req, res) => {
  try {
    // Vérifier que l'utilisateur est admin (middleware le fait déjà)
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Accès réservé aux administrateurs.'
      });
    }

    const users = await User.findAll({
      attributes: [
        'id', 
        'email', 
        'first_name', 
        'last_name', 
        'gender',
        'birth_date',
        'role', 
        'is_active', 
        'last_login',
        'createdAt'
      ],
      order: [['createdAt', 'DESC']]
    });

    // Formater les utilisateurs
    const formattedUsers = users.map(user => {
      const userObj = user.toJSON();
      userObj.full_name = `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim();
      return userObj;
    });

    return res.json({
      success: true,
      count: formattedUsers.length,
      users: formattedUsers
    });

  } catch (error) {
    console.error('🔥 Erreur liste utilisateurs:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Erreur lors de la récupération des utilisateurs.'
    });
  }
};