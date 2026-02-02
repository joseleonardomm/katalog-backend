const admin = require('firebase-admin');

// Inicializar Firebase Admin SDK para Render
const initializeFirebase = () => {
  try {
    // Verificar si ya está inicializado
    if (admin.apps.length === 0) {
      let firebaseConfig = {};
      
      // En Render, usamos variables de entorno
      if (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL) {
        // Configuración con variables de entorno
        firebaseConfig = {
          credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID || "katalog-e11bc",
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL
          }),
          storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "katalog-e11bc.firebasestorage.app",
          databaseURL: `https://${process.env.FIREBASE_PROJECT_ID}.firebaseio.com`
        };
      } else {
        // En desarrollo local, intentar cargar desde archivo
        try {
          const serviceAccount = require('../../firebase-admin-key.json');
          firebaseConfig = {
            credential: admin.credential.cert(serviceAccount),
            storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "katalog-e11bc.firebasestorage.app"
          };
        } catch (error) {
          console.warn('⚠️  No se encontró archivo de credenciales de Firebase');
          console.warn('⚠️  Usando credenciales de aplicación por defecto');
          
          // Usar credenciales de aplicación por defecto (para desarrollo local)
          firebaseConfig = {
            projectId: process.env.FIREBASE_PROJECT_ID || "katalog-e11bc",
            storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "katalog-e11bc.firebasestorage.app"
          };
        }
      }
      
      admin.initializeApp(firebaseConfig);
      console.log('✅ Firebase Admin SDK inicializado correctamente');
      
      // Probar conexión
      admin.firestore().collection('test').doc('test').get()
        .then(() => console.log('✅ Conexión a Firestore establecida'))
        .catch(err => console.warn('⚠️  Error conectando a Firestore:', err.message));
    }
    
    return admin;
  } catch (error) {
    console.error('❌ Error al inicializar Firebase:', error.message);
    // No lanzar error para que el servidor pueda iniciar sin Firebase
    return null;
  }
};

module.exports = {
  initializeFirebase,
  admin
};