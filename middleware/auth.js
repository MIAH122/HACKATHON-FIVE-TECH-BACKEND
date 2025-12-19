const jwt = require('jsonwebtoken');
const db = require('../models');

const User = db.User;
const jwtSecret = process.env.JWT_SECRET || 'educheck_super_secret_key_2024';

// Middleware d'authentification
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      success: false, 
      error: 'Accès non autorisé. Token manquant ou invalide.' 
    });
  }

  const token = authHeader.slice(7); // Enlever "Bearer "
  
  try {
    const payload = jwt.verify(token, jwtSecret);
    const user = await User.findByPk(payload.id, {
      attributes: { exclude: ['password_hash'] }
    });
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        error: 'Utilisateur non trouvé.' 
      });
    }
    
    if (!user.is_active) {
      return res.status(403).json({ 
        success: false, 
        error: 'Ce compte a été désactivé.' 
      });
    }
    
    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false, 
        error: 'Token expiré. Veuillez vous reconnecter.' 
      });
    }
    
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        success: false, 
        error: 'Token invalide.' 
      });
    }
    
    console.error('Erreur d\'authentification:', err);
    return res.status(500).json({ 
      success: false, 
      error: 'Erreur interne du serveur.' 
    });
  }
};

// Middleware d'autorisation par rôle
const authorize = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        error: 'Non authentifié.' 
      });
    }

    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        error: `Accès réservé aux rôles: ${roles.join(', ')}` 
      });
    }

    next();
  };
};

module.exports = { authenticate, authorize };