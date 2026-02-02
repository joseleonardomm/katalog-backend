const { admin } = require('../config/firebase');
const { authValidators, validate } = require('../utils/validators');

const authController = {
  /**
   * Registro de usuario
   */
  async register(req, res) {
    try {
      const validatedData = validate(authValidators.register, req.body);
      
      // Crear usuario en Firebase Auth
      const userRecord = await admin.auth().createUser({
        email: validatedData.email,
        password: validatedData.password,
        displayName: validatedData.name
      });

      // Crear documento en Firestore
      const userRef = admin.firestore().collection('users').doc(userRecord.uid);
      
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

      // Generar token personalizado
      const token = await admin.auth().createCustomToken(userRecord.uid);

      res.status(201).json({
        message: 'Usuario registrado exitosamente',
        user: {
          uid: userRecord.uid,
          email: validatedData.email,
          name: validatedData.name,
          stars: 0,
          trialPhotos: 5
        },
        token
      });
    } catch (error) {
      console.error('Error en registro:', error);
      
      if (error.code === 'auth/email-already-exists') {
        return res.status(409).json({
          error: 'Email ya registrado',
          message: 'Este correo electrónico ya está en uso'
        });
      }

      res.status(500).json({
        error: 'Error en el registro',
        message: error.message
      });
    }
  },

  /**
   * Inicio de sesión
   */
  async login(req, res) {
    try {
      const validatedData = validate(authValidators.login, req.body);
      
      // Obtener usuario por email
      const { email, password } = validatedData;
      
      // En una implementación real, Firebase Auth maneja esto
      // Para simplicidad, usaremos signInWithEmailAndPassword en el frontend
      // Aquí solo verificamos que el usuario exista
      
      const userRecord = await admin.auth().getUserByEmail(email);
      const userRef = admin.firestore().collection('users').doc(userRecord.uid);
      const userDoc = await userRef.get();
      
      if (!userDoc.exists) {
        return res.status(404).json({
          error: 'Usuario no encontrado',
          message: 'No existe un usuario con este email'
        });
      }

      // Generar token personalizado
      const token = await admin.auth().createCustomToken(userRecord.uid);

      res.json({
        message: 'Inicio de sesión exitoso',
        user: {
          uid: userRecord.uid,
          email: userRecord.email,
          name: userRecord.displayName,
          ...userDoc.data()
        },
        token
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
  },

  /**
   * Verificar token
   */
  async verifyToken(req, res) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ valid: false });
      }

      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      // Obtener datos del usuario
      const userRef = admin.firestore().collection('users').doc(decodedToken.uid);
      const userDoc = await userRef.get();
      
      if (!userDoc.exists) {
        return res.status(404).json({ valid: false });
      }

      res.json({
        valid: true,
        user: {
          uid: decodedToken.uid,
          email: decodedToken.email,
          name: decodedToken.name || decodedToken.displayName,
          ...userDoc.data()
        }
      });
    } catch (error) {
      res.status(401).json({ valid: false });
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
  }
};

module.exports = authController;