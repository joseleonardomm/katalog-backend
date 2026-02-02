const { admin } = require('../config/firebase');
const { authValidators, validate } = require('../utils/validators');

const authController = {
  /**
   * Verificar token de Firebase
   */
  async verifyToken(req, res) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ 
          valid: false,
          error: 'Token no proporcionado' 
        });
      }

      const token = authHeader.split('Bearer ')[1];
      
      // Verificar token con Firebase
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      // Obtener datos del usuario de Firestore
      const userRef = admin.firestore().collection('users').doc(decodedToken.uid);
      const userDoc = await userRef.get();
      
      if (!userDoc.exists) {
        // Si no existe en Firestore, crear documento básico
        await userRef.set({
          uid: decodedToken.uid,
          email: decodedToken.email,
          name: decodedToken.name || decodedToken.email.split('@')[0],
          stars: 0,
          trialPhotos: 5,
          generations: 0,
          totalSpent: 0,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        
        const newUserDoc = await userRef.get();
        
        return res.json({
          valid: true,
          user: {
            uid: decodedToken.uid,
            email: decodedToken.email,
            name: decodedToken.name || decodedToken.email.split('@')[0],
            ...newUserDoc.data()
          }
        });
      }

      res.json({
        valid: true,
        user: {
          uid: decodedToken.uid,
          email: decodedToken.email,
          name: decodedToken.name || decodedToken.email.split('@')[0],
          ...userDoc.data()
        }
      });
    } catch (error) {
      console.error('Error verificando token:', error);
      
      if (error.code === 'auth/id-token-expired') {
        return res.status(401).json({ 
          valid: false,
          error: 'Token expirado' 
        });
      }

      res.status(401).json({ 
        valid: false,
        error: 'Token inválido' 
      });
    }
  },

  /**
   * Cerrar sesión (manejado en frontend)
   */
  async logout(req, res) {
    res.json({
      message: 'Sesión cerrada exitosamente',
      logout: true
    });
  },

  /**
   * Registro (manejado en frontend con Firebase Auth)
   */
  async register(req, res) {
    try {
      // Esta función ya no crea usuarios, solo sincroniza con Firestore
      const validatedData = validate(authValidators.register, req.body);
      
      // Verificar si el usuario ya existe en Firebase Auth
      try {
        const userRecord = await admin.auth().getUserByEmail(validatedData.email);
        
        // Si existe, crear/actualizar en Firestore
        const userRef = admin.firestore().collection('users').doc(userRecord.uid);
        const userDoc = await userRef.get();
        
        if (!userDoc.exists) {
          await userRef.set({
            uid: userRecord.uid,
            email: validatedData.email,
            name: validatedData.name,
            stars: 0,
            trialPhotos: 5,
            generations: 0,
            totalSpent: 0,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        }
        
        res.status(200).json({
          message: 'Usuario sincronizado exitosamente',
          user: {
            uid: userRecord.uid,
            email: validatedData.email,
            name: validatedData.name
          }
        });
      } catch (error) {
        if (error.code === 'auth/user-not-found') {
          return res.status(404).json({
            error: 'Usuario no encontrado en Firebase Auth',
            message: 'Por favor, registra primero en la aplicación'
          });
        }
        throw error;
      }
    } catch (error) {
      console.error('Error en registro/sincronización:', error);
      res.status(500).json({
        error: 'Error en el registro',
        message: error.message
      });
    }
  },

  /**
   * Login (manejado en frontend con Firebase Auth)
   */
  async login(req, res) {
    try {
      const validatedData = validate(authValidators.login, req.body);
      
      // Verificar que el usuario existe en Firebase Auth
      const userRecord = await admin.auth().getUserByEmail(validatedData.email);
      
      // Verificar en Firestore
      const userRef = admin.firestore().collection('users').doc(userRecord.uid);
      const userDoc = await userRef.get();
      
      if (!userDoc.exists) {
        // Crear documento en Firestore si no existe
        await userRef.set({
          uid: userRecord.uid,
          email: userRecord.email,
          name: userRecord.displayName || userRecord.email.split('@')[0],
          stars: 0,
          trialPhotos: 5,
          generations: 0,
          totalSpent: 0,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        
        const newUserDoc = await userRef.get();
        
        return res.json({
          message: 'Inicio de sesión exitoso',
          user: {
            uid: userRecord.uid,
            email: userRecord.email,
            ...newUserDoc.data()
          }
        });
      }

      res.json({
        message: 'Inicio de sesión exitoso',
        user: {
          uid: userRecord.uid,
          email: userRecord.email,
          ...userDoc.data()
        }
      });
    } catch (error) {
      console.error('Error en login:', error);
      
      if (error.code === 'auth/user-not-found') {
        return res.status(404).json({
          error: 'Usuario no encontrado',
          message: 'No existe un usuario con este email'
        });
      }

      res.status(500).json({
        error: 'Error en el inicio de sesión',
        message: error.message
      });
    }
  }
};

module.exports = authController;