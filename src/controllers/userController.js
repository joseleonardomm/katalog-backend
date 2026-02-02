const { admin } = require('../config/firebase');
const { userValidators, validate } = require('../utils/validators');

const userController = {
  /**
   * Obtener perfil del usuario
   */
  async getProfile(req, res) {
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
      
      // Omitir datos sensibles
      const { password, ...safeData } = userData;

      res.json({
        message: 'Perfil obtenido exitosamente',
        user: safeData
      });
    } catch (error) {
      console.error('Error obteniendo perfil:', error);
      res.status(500).json({
        error: 'Error al obtener el perfil',
        message: error.message
      });
    }
  },

  /**
   * Actualizar perfil del usuario
   */
  async updateProfile(req, res) {
    try {
      const { uid } = req.user;
      const validatedData = validate(userValidators.updateProfile, req.body);
      
      const userRef = admin.firestore().collection('users').doc(uid);
      
      // Actualizar en Firestore
      await userRef.update({
        ...validatedData,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Actualizar en Firebase Auth si hay email o nombre
      if (validatedData.email || validatedData.name) {
        await admin.auth().updateUser(uid, {
          ...(validatedData.email && { email: validatedData.email }),
          ...(validatedData.name && { displayName: validatedData.name })
        });
      }

      // Obtener datos actualizados
      const updatedDoc = await userRef.get();
      const userData = updatedDoc.data();

      res.json({
        message: 'Perfil actualizado exitosamente',
        user: userData
      });
    } catch (error) {
      console.error('Error actualizando perfil:', error);
      
      if (error.code === 'auth/email-already-exists') {
        return res.status(409).json({
          error: 'Email ya en uso',
          message: 'Este correo electrónico ya está registrado'
        });
      }

      res.status(500).json({
        error: 'Error al actualizar el perfil',
        message: error.message
      });
    }
  },

  /**
   * Obtener balance de estrellas
   */
  async getBalance(req, res) {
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
      
      res.json({
        stars: userData.stars || 0,
        trialPhotos: userData.trialPhotos || 0,
        totalSpent: userData.totalSpent || 0,
        generations: userData.generations || 0
      });
    } catch (error) {
      console.error('Error obteniendo balance:', error);
      res.status(500).json({
        error: 'Error al obtener el balance',
        message: error.message
      });
    }
  },

  /**
   * Solicitar recarga de estrellas
   */
  async requestRecharge(req, res) {
    try {
      const { uid } = req.user;
      const validatedData = validate(userValidators.recharge, req.body);
      
      const userRef = admin.firestore().collection('users').doc(uid);
      
      // Crear solicitud de recarga
      const rechargeRef = admin.firestore().collection('recharges').doc();
      
      await rechargeRef.set({
        userId: uid,
        stars: validatedData.stars,
        amount: validatedData.stars * 0.08, // $0.80 por 10 estrellas
        paymentMethod: validatedData.paymentMethod,
        transactionId: validatedData.transactionId || null,
        status: 'pending',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Notificar al administrador (en una implementación real, esto sería un email/notificación)
      console.log(`📢 Nueva solicitud de recarga: ${validatedData.stars} estrellas por $${validatedData.stars * 0.08}`);

      res.status(201).json({
        message: 'Solicitud de recarga enviada',
        recharge: {
          id: rechargeRef.id,
          stars: validatedData.stars,
          amount: validatedData.stars * 0.08,
          status: 'pending'
        },
        instructions: 'Un administrador revisará tu solicitud y activará las estrellas en 24 horas.'
      });
    } catch (error) {
      console.error('Error solicitando recarga:', error);
      res.status(500).json({
        error: 'Error al solicitar recarga',
        message: error.message
      });
    }
  },

  /**
   * Obtener historial de recargas (solo para el usuario)
   */
  async getRechargeHistory(req, res) {
    try {
      const { uid } = req.user;
      const { limit = 10 } = req.query;
      
      const rechargesRef = admin.firestore()
        .collection('recharges')
        .where('userId', '==', uid)
        .orderBy('createdAt', 'desc')
        .limit(parseInt(limit));
      
      const snapshot = await rechargesRef.get();
      const recharges = [];
      
      snapshot.forEach(doc => {
        recharges.push({
          id: doc.id,
          ...doc.data()
        });
      });

      res.json({
        recharges,
        count: recharges.length
      });
    } catch (error) {
      console.error('Error obteniendo historial:', error);
      res.status(500).json({
        error: 'Error al obtener historial',
        message: error.message
      });
    }
  },

  /**
   * Obtener historial de generaciones
   */
  async getGenerationHistory(req, res) {
    try {
      const { uid } = req.user;
      const { limit = 10 } = req.query;
      
      const generationsRef = admin.firestore()
        .collection('generations')
        .where('userId', '==', uid)
        .orderBy('createdAt', 'desc')
        .limit(parseInt(limit));
      
      const snapshot = await generationsRef.get();
      const generations = [];
      
      snapshot.forEach(doc => {
        const data = doc.data();
        // Omitir datos grandes como las imágenes
        generations.push({
          id: doc.id,
          style: data.style,
          audience: data.audience,
          numPhotos: data.numPhotos,
          size: data.size,
          cost: data.cost,
          createdAt: data.createdAt
        });
      });

      res.json({
        generations,
        count: generations.length
      });
    } catch (error) {
      console.error('Error obteniendo historial:', error);
      res.status(500).json({
        error: 'Error al obtener historial de generaciones',
        message: error.message
      });
    }
  }
};

module.exports = userController;