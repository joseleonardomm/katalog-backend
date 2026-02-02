const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('🎬 Configuración inicial del backend de DiseñIA\n');

// Preguntas para configurar el .env
const questions = [
  {
    name: 'PORT',
    question: 'Puerto del servidor (default 3000): ',
    default: '3000'
  },
  {
    name: 'REPLICATE_API_TOKEN',
    question: 'Token de Replicate API (r8_...): ',
    default: 'r8_9bzqeIY0vSNoFvP7rDrRFuvhWhssVFf1nqmze'
  },
  {
    name: 'CORS_ORIGIN',
    question: 'URL del frontend (ej: http://localhost:5500): ',
    default: 'http://localhost:5500'
  },
  {
    name: 'FIREBASE_PROJECT_ID',
    question: 'Firebase Project ID: ',
    default: 'katalog-e11bc'
  }
];

const envConfig = {};

function askQuestion(index) {
  if (index >= questions.length) {
    // Crear contenido del .env
    let envContent = '# Configuración del backend DiseñIA\n\n';
    
    envContent += '# Puerto del servidor\n';
    envContent += `PORT=${envConfig.PORT || 3000}\n\n`;
    
    envContent += '# Entorno\n';
    envContent += 'NODE_ENV=development\n\n';
    
    envContent += '# Firebase\n';
    envContent += `FIREBASE_PROJECT_ID=${envConfig.FIREBASE_PROJECT_ID || 'katalog-e11bc'}\n`;
    envContent += `FIREBASE_STORAGE_BUCKET=${envConfig.FIREBASE_PROJECT_ID || 'katalog-e11bc'}.firebasestorage.app\n\n`;
    
    envContent += '# Replicate API\n';
    envContent += `REPLICATE_API_TOKEN=${envConfig.REPLICATE_API_TOKEN}\n\n`;
    
    envContent += '# CORS\n';
    envContent += `CORS_ORIGIN=${envConfig.CORS_ORIGIN || 'http://localhost:5500'}\n\n`;
    
    envContent += '# Rate limiting\n';
    envContent += 'RATE_LIMIT_WINDOW_MS=900000\n';
    envContent += 'RATE_LIMIT_MAX=100\n\n';
    
    envContent += '# Frontend URL\n';
    envContent += `FRONTEND_URL=${envConfig.CORS_ORIGIN || 'http://localhost:5500'}\n`;
    
    // Escribir archivo .env
    fs.writeFileSync('.env', envContent);
    
    console.log('\n✅ Archivo .env creado exitosamente!');
    console.log('📁 Puedes revisar el archivo .env en la raíz del proyecto');
    console.log('\n🎉 Configuración completada!');
    console.log('\nPara iniciar el servidor:');
    console.log('1. npm install');
    console.log('2. npm run dev');
    console.log('\nEl servidor estará disponible en: http://localhost:' + (envConfig.PORT || 3000));
    
    rl.close();
    return;
  }
  
  const q = questions[index];
  
  rl.question(q.question, (answer) => {
    envConfig[q.name] = answer || q.default;
    askQuestion(index + 1);
  });
}

// Verificar si ya existe un .env
if (fs.existsSync('.env')) {
  rl.question('⚠️  Ya existe un archivo .env. ¿Deseas sobrescribirlo? (s/n): ', (answer) => {
    if (answer.toLowerCase() === 's' || answer.toLowerCase() === 'si') {
      askQuestion(0);
    } else {
      console.log('✅ Manteniendo archivo .env existente');
      rl.close();
    }
  });
} else {
  askQuestion(0);
}