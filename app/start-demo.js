#!/usr/bin/env node

/**
 * ============================================
 *  Sistema de Gestion - SCRIPT DE INICIO (MODO DEMO)
 * ============================================
 * 
 * Este script inicia el servidor en modo demo
 * sin necesidad de MongoDB instalado.
 * 
 * Los datos se almacenan en memoria (temporal).
 */

const path = require('path');
const fs = require('fs');

console.log(`
â•”â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—
â•‘                                                                â•‘
â•‘            ðŸš€ Sistema de Gestion - INICIANDO EN MODO DEMO ðŸš€          â•‘
â•‘                                                                â•‘
â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
`);

// Verificar Node.js version
const nodeVersion = process.version;
const majorVersion = parseInt(nodeVersion.split('.')[0].substring(1));
if (majorVersion < 18) {
    console.error('âŒ Error: Node.js 18+ requerido');
    process.exit(1);
}
console.log(`âœ… Node.js ${nodeVersion} detectado`);

// Configurar variables de entorno para DEMO MODE
process.env.NODE_ENV = 'development';
process.env.DEMO_MODE = 'true';
process.env.USE_MEMORY_DB = 'true';
process.env.PORT = process.env.PORT || '3000';

// Crear/Verificar directorio de logs
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
    console.log('ðŸ“ Directorio logs/ creado');
}

// Crear/Verificar directorio de uploads
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('ðŸ“ Directorio uploads/ creado');
}

console.log(`\nâš™ï¸  CONFIGURACIÃ“N ACTUAL:`);
console.log(`   â€¢ NODE_ENV: ${process.env.NODE_ENV}`);
console.log(`   â€¢ DEMO_MODE: ${process.env.DEMO_MODE}`);
console.log(`   â€¢ USE_MEMORY_DB: ${process.env.USE_MEMORY_DB}`);
console.log(`   â€¢ PORT: ${process.env.PORT}`);

console.log(`\nðŸ“ Cargando servidor...`);

try {
    // Iniciar servidor
    const server = require('./backend/app.js');
    
    console.log(`\nâœ… SERVIDOR INICIADO EXITOSAMENTE`);
    console.log(`\n${'â•'.repeat(65)}`);
    console.log(`ðŸŒ Accede a la aplicaciÃ³n en:`);
    console.log(`   ðŸ‘‰ http://localhost:${process.env.PORT}`);
    console.log(`${'â•'.repeat(65)}`);
    console.log(`\nðŸ“Œ INFORMACIÃ“N DE DEMO:`);
    console.log(`   â€¢ Modo: DEMO (sin MongoDB)`);
    console.log(`   â€¢ Datos: Almacenados en memoria (se pierden al reiniciar)`);
    console.log(`   â€¢ Usuarios demo: Precargados`);
    console.log(`\nðŸ’¡ Para usar MongoDB:`);
    console.log(`   1. Instalar MongoDB localmente o usar Atlas`);
    console.log(`   2. Actualizar MONGODB_URI en .env`);
    console.log(`   3. Ejecutar: npm start`);
    console.log(`\nâš ï¸  Presiona Ctrl+C para detener el servidor\n`);

} catch (err) {
    console.error('\nâŒ Error al iniciar el servidor:');
    console.error(err.message);
    process.exit(1);
}

// Manejo de seÃ±ales
process.on('SIGINT', () => {
    console.log('\n\nðŸ‘‹ Deteniendo servidor...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n\nðŸ‘‹ Deteniendo servidor...');
    process.exit(0);
});


