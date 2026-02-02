const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyFirebaseToken } = require('../middlewares/authMiddleware');

// Todas las rutas requieren autenticación
router.use(verifyFirebaseToken);

// Rutas de usuario
router.get('/profile', userController.getProfile);
router.put('/profile', userController.updateProfile);
router.get('/balance', userController.getBalance);
router.post('/recharge', userController.requestRecharge);
router.get('/recharges', userController.getRechargeHistory);
router.get('/generations', userController.getGenerationHistory);

module.exports = router;