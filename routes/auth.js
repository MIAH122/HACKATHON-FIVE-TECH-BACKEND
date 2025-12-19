const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');

// Routes publiques
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/verify', authController.verifyToken);

// Routes protégées (nécessitent un token valide)
router.get('/profile', authenticate, authController.getProfile);
router.put('/profile', authenticate, authController.updateProfile);
router.post('/logout', authenticate, authController.logout);

// Routes admin (nécessitent le rôle admin)
router.get('/users', authenticate, authorize('admin'), authController.getAllUsers);

module.exports = router;