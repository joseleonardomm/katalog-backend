const { admin } = require('../config/firebase');
const replicateService = require('../utils/replicateService');
const { generationValidators, validate } = require('../utils/validators');
const cloudinary = require('cloudinary').v2;

// Configurar Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const generationController = {
  /**
   * Generar diseños para un producto
   */
  async generateDesigns(req, res) {
    try {
      const { uid } = req.user;
      const validatedData = validate(generationValidators.generate, req.body);
      
      const { imageUrl, style, audience, numPhotos, size } = validatedData;
      const requiredStars = numPhotos * 10; // 10 estrellas por foto
      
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
      
      let useTrial = false;
      
      // Verificar si puede usar fotos de prueba
      if (trialPhotos >= numPhotos) {
        useTrial = true;
        // Actualizar fotos de prueba
        await userRef.update({
          trialPhotos: admin.firestore.FieldValue.increment(-numPhotos)
        });
      } else if (availableStars >= requiredStars) {
        // Usar estrellas
        await userRef.update({
          stars: admin.firestore.FieldValue.increment(-requiredStars),
          totalSpent: admin.firestore.FieldValue.increment(requiredStars)
        });
      } else {
        return res.status(403).json({
          error: 'Recursos insuficientes',
          message: `Necesitas ${requiredStars} estrellas o ${numPhotos} fotos de prueba. Tienes ${availableStars} estrellas y ${trialPhotos} fotos de prueba.`,
          requiredStars,
          availableStars,
          trialPhotos
        });
      }

      // Registrar la generación antes de procesar
      const generationRef = admin.firestore().collection('generations').doc();
      
      const generationData = {
        id: generationRef.id,
        userId: uid,
        imageUrl,
        style,
        audience,
        numPhotos,
        size,
        cost: useTrial ? 0 : requiredStars,
        status: 'processing',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      await generationRef.set(generationData);

      // Actualizar contador de generaciones del usuario
      await userRef.update({
        generations: admin.firestore.FieldValue.increment(numPhotos),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Generar diseños con Replicate
      const generatedImages = await replicateService.generateProductDesigns(
        imageUrl,
        { style, audience, numPhotos, size }
      );

      // Subir imágenes a Cloudinary para persistencia
      const uploadedImages = [];
      
      for (const image of generatedImages) {
        try {
          // Si ya es una URL de Cloudinary, usarla directamente
          if (image.includes('cloudinary.com')) {
            uploadedImages.push(image);
          } else {
            // Subir a Cloudinary
            const uploadResult = await cloudinary.uploader.upload(image, {
              folder: `designia/generations/${uid}`,
              public_id: `generation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
            });
            uploadedImages.push(uploadResult.secure_url);
          }
        } catch (uploadError) {
          console.error('Error subiendo imagen a Cloudinary:', uploadError);
          // Si falla Cloudinary, usar la URL original de Replicate
          uploadedImages.push(image);
        }
      }

      // Actualizar la generación con los resultados
      await generationRef.update({
        generatedImages: uploadedImages,
        status: 'completed',
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      res.json({
        message: 'Diseños generados exitosamente',
        generationId: generationRef.id,
        images: uploadedImages,
        usedTrial: useTrial,
        cost: useTrial ? 0 : requiredStars,
        remaining: {
          stars: useTrial ? availableStars : availableStars - requiredStars,
          trialPhotos: useTrial ? trialPhotos - numPhotos : trialPhotos
        }
      });

    } catch (error) {
      console.error('Error generando diseños:', error);
      
      // Revertir cambios si hay error
      if (req.user?.uid) {
        try {
          const userRef = admin.firestore().collection('users').doc(req.user.uid);
          const generationData = req.body;
          
          if (req.useTrial) {
            await userRef.update({
              trialPhotos: admin.firestore.FieldValue.increment(generationData.numPhotos || 1)
            });
          } else {
            const requiredStars = (generationData.numPhotos || 1) * 10;
            await userRef.update({
              stars: admin.firestore.FieldValue.increment(requiredStars),
              totalSpent: admin.firestore.FieldValue.increment(-requiredStars)
            });
          }
        } catch (revertError) {
          console.error('Error revirtiendo cambios:', revertError);
        }
      }

      res.status(500).json({
        error: 'Error al generar diseños',
        message: error.message,
        code: error.code || 'INTERNAL_ERROR'
      });
    }
  },

  /**
   * Obtener estado de una generación
   */
  async getGenerationStatus(req, res) {
    try {
      const { uid } = req.user;
      const { generationId } = req.params;
      
      const generationRef = admin.firestore()
        .collection('generations')
        .doc(generationId);
      
      const generationDoc = await generationRef.get();
      
      if (!generationDoc.exists) {
        return res.status(404).json({
          error: 'Generación no encontrada',
          message: 'La generación especificada no existe'
        });
      }

      const generationData = generationDoc.data();
      
      // Verificar que la generación pertenezca al usuario
      if (generationData.userId !== uid) {
        return res.status(403).json({
          error: 'Acceso denegado',
          message: 'No tienes permiso para ver esta generación'
        });
      }

      res.json({
        generation: generationData
      });
    } catch (error) {
      console.error('Error obteniendo estado:', error);
      res.status(500).json({
        error: 'Error al obtener el estado',
        message: error.message
      });
    }
  },

  /**
   * Subir imagen del producto
   */
  async uploadProductImage(req, res) {
    try {
      const { uid } = req.user;
      
      if (!req.file) {
        return res.status(400).json({
          error: 'Imagen requerida',
          message: 'Debes subir una imagen del producto'
        });
      }

      // Subir a Cloudinary
      const uploadResult = await cloudinary.uploader.upload(req.file.path, {
        folder: `designia/products/${uid}`,
        public_id: `product_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        transformation: [
          { width: 1200, height: 1200, crop: 'limit' },
          { quality: 'auto:good' }
        ]
      });

      // Guardar referencia en Firestore
      const imageRef = admin.firestore()
        .collection('productImages')
        .doc();
      
      await imageRef.set({
        id: imageRef.id,
        userId: uid,
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        format: uploadResult.format,
        size: uploadResult.bytes,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      res.json({
        message: 'Imagen subida exitosamente',
        imageUrl: uploadResult.secure_url,
        imageId: imageRef.id,
        details: {
          format: uploadResult.format,
          size: uploadResult.bytes,
          dimensions: `${uploadResult.width}x${uploadResult.height}`
        }
      });
    } catch (error) {
      console.error('Error subiendo imagen:', error);
      res.status(500).json({
        error: 'Error al subir la imagen',
        message: error.message
      });
    }
  }
};

module.exports = generationController;