const { admin } = require('../config/firebase');

/**
 * Middleware para verificar token de Firebase
 */
const verifyFirebaseToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Token no proporcionado',
        message: 'Se requiere token de autenticación'
      });
    }

    const token = authHeader.split('Bearer ')[1];
    
    // Verificar token con Firebase
    const decodedToken = await admin.auth().verifyIdToken(token);
    
    // Agregar información del usuario al request
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name
    };

    next();
  } catch (error) {
    console.error('Error verificando token:', error);
    
    if (error.code === 'auth/id-token-expired') {
      return res.status(401).json({
        error: 'Token expirado',
        message: 'El token ha expirado, por favor inicia sesión nuevamente'
      });
    }

    return res.status(401).json({
      error: 'Token inválido',
      message: 'Token de autenticación inválido o corrupto'
    });
  }
};

/**
 * Middleware para verificar si el usuario tiene suficientes estrellas
 */
const checkStarsBalance = (requiredStars) => {
  return async (req, res, next) => {
    try {
      const { uid } = req.user;
      const userRef = admin.firestore().collection('users').doc(uid);
      const userDoc = await userRef.get();
      
      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'Usuario no encontrado',
          message: 'El usuario no existe en la base de datos'
        });
      }

      const userData = userDoc.data();
      const availableStars = userData.stars || 0;
      const trialPhotos = userData.trialPhotos || 0;

      // Verificar si puede usar fotos de prueba
      if (trialPhotos >= requiredStars / 10) {
        req.useTrial = true;
        return next();
      }

      // Verificar si tiene estrellas suficientes
      if (availableStars < requiredStars) {
        return res.status(403).json({
          error: 'Estrellas insuficientes',
          message: `Necesitas ${requiredStars} estrellas para esta acción. Tienes ${availableStars}.`,
          required: requiredStars,
          available: availableStars
        });
      }

      req.useTrial = false;
      next();
    } catch (error) {
      console.error('Error verificando balance:', error);
      return res.status(500).json({
        error: 'Error interno',
        message: 'Error al verificar el balance de estrellas'
      });
    }
  };
};

module.exports = {
  verifyFirebaseToken,
  checkStarsBalance
};