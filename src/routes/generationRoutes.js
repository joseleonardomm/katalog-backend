const express = require('express');
const router = express.Router();
const multer = require('multer');
const generationController = require('../controllers/generationController');
const { verifyFirebaseToken, checkStarsBalance } = require('../middlewares/authMiddleware');

// Configurar multer para subida de imágenes
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${file.originalname}`);
    }
  }),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de archivo no permitido. Solo JPG y PNG.'));
    }
  }
});

// Middleware de autenticación para todas las rutas
router.use(verifyFirebaseToken);

// Ruta para subir imagen del producto
router.post('/upload', upload.single('image'), generationController.uploadProductImage);

// Ruta para generar diseños (con verificación de estrellas dinámica)
router.post('/', (req, res, next) => {
  const numPhotos = req.body.numPhotos || 1;
  const requiredStars = numPhotos * 10;
  
  // Usar el middleware checkStarsBalance con el valor dinámico
  checkStarsBalance(requiredStars)(req, res, next);
}, generationController.generateDesigns);

// Ruta para obtener estado de generación
router.get('/status/:generationId', generationController.getGenerationStatus);

module.exports = router;