const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Cargar variables de entorno
dotenv.config();

// Importar servicios
const replicateService = require('./src/utils/replicateService');
const { initializeFirebase } = require('./src/config/firebase');

// Inicializar Firebase
initializeFirebase();

// Importar rutas
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const generationRoutes = require('./src/routes/generationRoutes');

// Inicializar Express
const app = express();

// Configurar rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  message: {
    error: 'Demasiadas solicitudes desde esta IP, por favor intente más tarde.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Configurar CORS dinámicamente
const allowedOrigins = [
  'https://katalog-design.netlify.app',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'https://localhost:5500',
  process.env.FRONTEND_URL,
  process.env.CORS_ORIGIN
].filter(Boolean);

console.log('🌐 Orígenes permitidos CORS:', allowedOrigins);

const corsOptions = {
  origin: function (origin, callback) {
    // Permitir solicitudes sin origin (como mobile apps o curl)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.log('❌ Origen bloqueado por CORS:', origin);
      callback(new Error('No permitido por CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

// Middlewares
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:", "http:", "blob:"],
      connectSrc: ["'self'", "https://api.replicate.com", "https://katalog-backend-0yn2.onrender.com"]
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // Habilitar preflight para todas las rutas

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '50mb' })); // Aumentar límite para imágenes base64
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/api', limiter);

// Crear carpeta uploads si no existe
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Servir archivos estáticos desde uploads
app.use('/uploads', express.static(uploadsDir));

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/generate', generationRoutes);

// Ruta de verificación de salud mejorada
app.get('/health', async (req, res) => {
  try {
    const healthCheck = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      environment: process.env.NODE_ENV || 'development',
      version: '1.0.0',
      services: {},
      urls: {
        frontend: process.env.FRONTEND_URL,
        backend: `https://${req.get('host')}`
      }
    };

    // Verificar Replicate
    try {
      const replicateStatus = await replicateService.verifyApiKey();
      healthCheck.services.replicate = replicateStatus ? 'connected' : 'disconnected';
    } catch (error) {
      healthCheck.services.replicate = 'error: ' + error.message;
    }

    // Verificar Firebase
    try {
      const { admin } = require('./src/config/firebase');
      await admin.firestore().collection('health').doc('check').get();
      healthCheck.services.firebase = 'connected';
    } catch (error) {
      healthCheck.services.firebase = 'error: ' + error.message;
    }

    res.json(healthCheck);
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Ruta keep-alive para evitar que se duerma
app.get('/keep-alive', (req, res) => {
  res.json({ 
    alive: true, 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    message: 'Backend activo y funcionando'
  });
});

// Ruta de información
app.get('/', (req, res) => {
  res.json({
    message: '🚀 API de DiseñIA funcionando',
    version: '1.0.0',
    model: 'pipeline-examples/ads-for-products',
    frontend: 'https://katalog-design.netlify.app',
    endpoints: {
      health: '/health',
      keep_alive: '/keep-alive',
      auth: '/api/auth',
      users: '/api/users',
      generate: '/api/generate'
    },
    status: 'operational'
  });
});

// Manejador de errores 404
app.use((req, res, next) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    path: req.url,
    method: req.method,
    timestamp: new Date().toISOString(),
    suggestion: 'Verifica la URL o consulta la documentación en /'
  });
});

// Manejador global de errores
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  console.error('Stack:', err.stack);
  
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Error interno del servidor';
  
  const errorResponse = {
    error: message,
    path: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  };
  
  // Solo incluir stack trace en desarrollo
  if (process.env.NODE_ENV !== 'production') {
    errorResponse.stack = err.stack;
  }
  
  // Manejo especial para errores de CORS
  if (err.message.includes('CORS')) {
    errorResponse.solution = 'Verifica que el origen esté en la lista de orígenes permitidos';
    errorResponse.allowed_origins = allowedOrigins;
  }
  
  res.status(statusCode).json(errorResponse);
});

// Configurar puerto
const PORT = process.env.PORT || 3000;

// Iniciar servidor
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('\n' + '='.repeat(50));
  console.log('🚀 Servidor DiseñIA iniciado');
  console.log('='.repeat(50));
  console.log(`📡 Puerto: ${PORT}`);
  console.log(`🌐 Entorno: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Frontend: ${process.env.FRONTEND_URL || 'No configurado'}`);
  console.log(`🔗 Backend URL: https://katalog-backend-0yn2.onrender.com`);
  console.log(`🔑 Modelo IA: pipeline-examples/ads-for-products`);
  console.log(`📊 Health check: https://katalog-backend-0yn2.onrender.com/health`);
  console.log(`💤 Keep alive: https://katalog-backend-0yn2.onrender.com/keep-alive`);
  console.log('='.repeat(50) + '\n');
});

// Manejar cierre graceful
process.on('SIGTERM', () => {
  console.log('SIGTERM recibido. Cerrando servidor...');
  server.close(() => {
    console.log('Servidor cerrado');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT recibido. Cerrando servidor...');
  server.close(() => {
    console.log('Servidor cerrado');
    process.exit(0);
  });
});

module.exports = app;