const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');
const helmet = require('helmet');
const hpp = require('hpp');
const mongoSanitize = require('express-mongo-sanitize');
const path = require('path');
const crypto = require('crypto');
const { verificarToken } = require('./middlewares/auth');

const config = require('./config/config');

const logger = {
    info: (msg) => { console.log(`[INFO] ${msg}`); },
    warn: (msg) => { console.warn(`[WARN] ${msg}`); },
    error: (msg, err) => { console.error(`[ERROR] ${msg}`, err || ''); }
};

const app = express();
app.set('trust proxy', config.server?.trustProxy || 1);
app.use((req, res, next) => { req.id = req.headers['x-request-id'] || crypto.randomUUID(); res.setHeader('X-Request-ID', req.id); next(); });
const server = require('http').createServer(app);

// Conectar a MongoDB
const mongoConnectionPromise = mongoose.connect(config.mongodb.uri, config.mongodb.options)
    .then(() => logger.info('Conectado a MongoDB'))
    .catch(err => {
        logger.error('Error conectando a MongoDB:', err.message);
        if (config.isProduction) {
            process.exitCode = 1;
            throw err;
        }
        return null;
    });

// Middlewares
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(function(req, res, next) { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
const allowedOrigins = config.cors.origins || [];
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error('Origen no permitido por CORS'));
    },
    credentials: true
}));
app.use(express.json({ limit: config.limits.requestBodyLimit || '1mb' }));
app.use(express.urlencoded({ extended: true, limit: config.limits.requestBodyLimit || '1mb' }));
app.use(hpp());
app.use(mongoSanitize());
app.use(morgan('dev'));

// Rate limiting
const loginLimiter = rateLimit({
    windowMs: config.limits.rateLimitWindow,
    max: Math.min(config.limits.maxLoginAttempts || 10, config.limits.rateLimitMax || 10),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${String(req.body?.username || '').toLowerCase()}`,
    message: { success: false, message: 'Demasiados intentos. Espere 15 minutos.' }
});

const refreshLimiter = rateLimit({
    windowMs: config.limits.auth?.refreshToken?.windowMs || 15 * 60 * 1000,
    max: config.limits.auth?.refreshToken?.max || 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    message: { success: false, message: 'Demasiadas renovaciones de sesión. Espere antes de intentar nuevamente.' }
});
const forgotPasswordLimiter = rateLimit({
    windowMs: config.limits.auth?.forgotPassword?.windowMs || 60 * 60 * 1000,
    max: config.limits.auth?.forgotPassword?.max || 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    message: { success: false, message: 'Demasiadas solicitudes de recuperación. Intente más tarde.' }
});

// Rutas API
const authRoutes = require('./routes/auth');
const trabajadoresRoutes = require('./routes/trabajadores');
const lugaresRoutes = require('./routes/lugares');
const asignacionesRoutes = require('./routes/asignaciones');
const usuariosRoutes = require('./routes/usuarios');
const auditoriaRoutes = require('./routes/auditoria');
const nominaRoutes = require('./routes/nomina');
const reportesRoutes = require('./routes/reportes');
const filesRoutes = require('./routes/files');

app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/refresh-token', refreshLimiter);
app.use('/api/auth/forgot-password', forgotPasswordLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/trabajadores', trabajadoresRoutes);
app.use('/api/lugares', lugaresRoutes);
app.use('/api/asignaciones', asignacionesRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/auditoria', auditoriaRoutes);
app.use('/api/nomina', nominaRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/files', filesRoutes);

// Health/readiness
app.get('/api/health/live', (req, res) => res.json({ success: true, status: 'alive', requestId: req.id, uptime: process.uptime() }));
app.get('/api/health/ready', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    return res.status(ready ? 200 : 503).json({ success: ready, status: ready ? 'ready' : 'not_ready', mongodb: ready ? 'connected' : 'disconnected', requestId: req.id });
});
app.get('/api/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({
        success: ready,
        status: ready ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        mongodb: ready ? 'connected' : 'disconnected',
        requestId: req.id
    });
});

// Los archivos empresariales solo se entregan mediante /api/files con autorización y aislamiento por tenant.
app.use('/uploads', (req, res) => res.status(404).json({ success: false, message: 'Recurso no encontrado' }));

// Servir archivos estáticos
const rootPath = path.join(__dirname, '..');
const frontendPath = path.join(__dirname, '..', 'frontend');

app.use(express.static(rootPath, { maxAge: "1h", etag: true }));
app.use(express.static(frontendPath, { maxAge: "1h", etag: true }));

// Fallback: si no encuentra el archivo, sirve el index.html (SPA)
app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, message: 'Endpoint no encontrado' });
    }
    res.sendFile(path.join(frontendPath, 'index.html'));
});

// Manejo de errores
app.use((err, req, res, next) => {
    logger.error('Error:', err.message);
    if (err && err.code === 11000) {
        return res.status(409).json({ success: false, message: 'El registro ya existe.', code: 'DUPLICATE_KEY' });
    }
    if (err && err.name === 'CastError') {
        return res.status(400).json({ success: false, message: 'Identificador o dato con formato inválido.', code: 'INVALID_IDENTIFIER' });
    }
    const status = Number.isInteger(err?.status) ? err.status : 500;
    return res.status(status).json({
        success: false,
        message: config.isProduction ? 'Error interno' : err.message
    });
});

const PORT = config.port;
async function startServer() {
    await mongoConnectionPromise;
    server.listen(PORT, '0.0.0.0', () => {
        console.log('============================================');
        console.log('  Sistema de Gestion - Sistema de Gestion');
        console.log('============================================');
        console.log(`  Servidor: http://localhost:${PORT}`);
        console.log(`  Entorno:  ${config.isProduction ? 'Produccion' : 'Desarrollo'}`);
        console.log('============================================');
    });
}
startServer().catch(err => {
    logger.error('No se pudo iniciar el servidor porque MongoDB no esta disponible', err.message);
    process.exit(1);
});


let shuttingDown = false;
async function gracefulShutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Recibido ${signal}. Cerrando servidor...`);
    server.close(async () => {
        try { await mongoose.connection.close(false); logger.info('MongoDB cerrado correctamente'); }
        catch (err) { logger.error('Error cerrando MongoDB', err); }
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

module.exports = { app, server, logger };




