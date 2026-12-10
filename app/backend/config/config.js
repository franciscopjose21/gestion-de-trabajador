/**
 * ============================================
 *  Sistema de Gestion - CONFIGURACIÃ“N MEJORADA
 * ============================================
 *  Carga: 1) Variables de entorno del sistema
 *         2) Archivo .env (si existe)
 *         3) Valores por defecto
 *  MEJORAS: ValidaciÃ³n Joi, mÃºltiples entornos, feature flags
 * ============================================
 */

const path = require('path');
const fs = require('fs');

// ============================================
// CARGA DE ARCHIVO .env (MULTIPLE ENTORNO)
// ============================================
const NODE_ENV = process.env.NODE_ENV || 'development';

// Cargar .env especÃ­fico del entorno
const envFiles = [
    path.join(__dirname, '..', '..', `.env.${NODE_ENV}`),
    path.join(__dirname, '..', '..', '.env'),
    path.join(__dirname, '.env'),
    path.join(__dirname, '..', '.env'),
    path.join(__dirname, 'env.ejemplo'),
    path.join(__dirname, '..', '..', '.env.example')
];

let envLoaded = false;
for (const envPath of envFiles) {
    if (fs.existsSync(envPath)) {
        console.log(`ðŸ“„ Cargando configuraciÃ³n desde: ${envPath}`);
        const content = fs.readFileSync(envPath, 'utf-8');
        content.split('\n').forEach(line => {
            const trimmedLine = line.trim();
            if (trimmedLine && !trimmedLine.startsWith('#')) {
                const eqIndex = trimmedLine.indexOf('=');
                if (eqIndex > 0) {
                    const key = trimmedLine.substring(0, eqIndex).trim();
                    let value = trimmedLine.substring(eqIndex + 1).trim();
                    
                    if ((value.startsWith('"') && value.endsWith('"')) ||
                        (value.startsWith("'") && value.endsWith("'"))) {
                        value = value.slice(1, -1);
                    }
                    
                    if (!process.env[key]) {
                        process.env[key] = value;
                    }
                }
            }
        });
        envLoaded = true;
        break;
    }
}

if (!envLoaded) {
    console.warn('âš ï¸ No se encontrÃ³ archivo .env. Usando variables de entorno del sistema.');
}

// ============================================
// FUNCIONES AUXILIARES
// ============================================
function parseBool(val, defaultVal = false) {
    if (val === undefined || val === null) return defaultVal;
    if (typeof val === 'boolean') return val;
    const str = String(val).toLowerCase().trim();
    return str === 'true' || str === '1' || str === 'yes';
}

function parseEnvInt(val, defaultVal) {
    const parsed = parseInt(val, 10);
    return isNaN(parsed) ? defaultVal : parsed;
}

function parseEnvString(val, defaultVal) {
    return val && val.trim() !== '' ? val.trim() : defaultVal;
}

// ============================================
// VALIDACIÃ“N DE CONFIGURACIÃ“N CON JOI
// ============================================
const Joi = require('joi');

const configSchema = Joi.object({
    // Informaciï¿½n del proyecto (no validada estrictamente)
    name: Joi.any().default("Sistema de Gestion"),
    version: Joi.any().default("16.0.0"),
    // Servidor
    port: Joi.number().port().default(3000),
    baseUrl: Joi.string().uri().default('http://localhost:3000'),
    isProduction: Joi.boolean().default(false),
    isDevelopment: Joi.boolean().default(true),
    
    // MongoDB
    mongodb: Joi.object({
        uri: Joi.string().required().default('mongodb://localhost:27017/Gestor-de-Trabajadores_v16'),
        options: Joi.object({
            useNewUrlParser: Joi.boolean().default(true),
            useUnifiedTopology: Joi.boolean().default(true),
            serverSelectionTimeoutMS: Joi.number().default(5000),
            heartbeatFrequencyMS: Joi.number().default(10000)
        })
    }),
    
    // JWT
    jwt: Joi.object({
        secret: Joi.string().min(32).required(),
        expiresIn: Joi.string().default('15m'),
        refreshExpiresIn: Joi.string().default('7d'),
        issuer: Joi.string().default('Gestor-de-Trabajadores-v16'),
        audience: Joi.string().default('Gestor-de-Trabajadores-api')
    }),
    
    // CORS
    cors: Joi.object({
        origins: Joi.array().items(Joi.string()).default(['http://localhost:3000'])
    }),
    
    // LÃ­mites
    limits: Joi.object({
        maxLoginAttempts: Joi.number().default(10),
        lockoutDuration: Joi.number().default(15 * 60 * 1000),
        maxUploadSize: Joi.number().default(5 * 1024 * 1024),
        rateLimitWindow: Joi.number().default(15 * 60 * 1000),
        rateLimitMax: Joi.number().default(200),
        requestBodyLimit: Joi.string().default('1mb'),
        auth: Joi.object({
            login: Joi.object({
                windowMs: Joi.number().default(15 * 60 * 1000),
                max: Joi.number().default(50)
            }),
            refreshToken: Joi.object({
                windowMs: Joi.number().default(15 * 60 * 1000),
                max: Joi.number().default(30)
            }),
            forgotPassword: Joi.object({
                windowMs: Joi.number().default(60 * 60 * 1000),
                max: Joi.number().default(10)
            })
        }),
        maxActiveSessions: Joi.number().default(50),
        sessionMaxInactivity: Joi.number().default(8 * 60 * 60 * 1000),
        passwordExpiryDays: Joi.number().default(90)
    }),
    
    // Rutas
    paths: Joi.object({
        uploads: Joi.string().required(),
        logs: Joi.string().required(),
        reports: Joi.string().required(),
        frontend: Joi.string().required()
    }),
    
    // Email
    email: Joi.object({
        host: Joi.string().default('smtp.hostinger.com'),
        port: Joi.number().default(587),
        secure: Joi.boolean().default(false),
        user: Joi.string().allow('').default(''),
        pass: Joi.string().allow('').default(''),
        from: Joi.string().email().default('Gestor-de-Trabajadores@tudominio.com')
    }),
    
    // WhatsApp
    whatsapp: Joi.object({
        token: Joi.string().allow('').default(''),
        phoneId: Joi.string().allow('').default('')
    }),
    
    // Demo
    demo: Joi.object({
        enabled: Joi.boolean().default(true),
        usuarios: Joi.array().items(Joi.object({
            username: Joi.string().required(),
            password: Joi.string().required(),
            nombre: Joi.string().required(),
            rol: Joi.string().valid('jefe_general', 'admin', 'jefe_area', 'ing_sistema', 'programador').required()
        }))
    }),
    
    // FEATURE FLAGS
    features: Joi.object({
        enable2FA: Joi.boolean().default(false),
        enableWhatsApp: Joi.boolean().default(false),
        enableAuditLogs: Joi.boolean().default(true),
        enableMaintenanceMode: Joi.boolean().default(false),
        enableExport: Joi.boolean().default(true),
        enableImport: Joi.boolean().default(true),
        enableNotifications: Joi.boolean().default(true),
        enableOfflineMode: Joi.boolean().default(false)
    }),
    
    // Logging
    logging: Joi.object({
        level: Joi.string().valid('debug', 'info', 'warn', 'error').default('info'),
        file: Joi.string().default('logs/app.log'),
        console: Joi.boolean().default(true),
        maxSize: Joi.number().default(10 * 1024 * 1024),
        maxFiles: Joi.number().default(5)
    }),
    
    // Cache (Redis)
    cache: Joi.object({
        enabled: Joi.boolean().default(false),
        redis: Joi.object({
            host: Joi.string().default('localhost'),
            port: Joi.number().default(6379),
            password: Joi.string().allow('').default(''),
            db: Joi.number().default(0),
            ttl: Joi.number().default(3600)
        })
    })
});

// ============================================
// CONFIGURACIÃ“N PRINCIPAL
// ============================================
const config = {
    // InformaciÃ³n del proyecto
    name: 'Sistema de Gestion',
    version: '16.0.0',

    // Puerto del servidor
    port: parseEnvInt(process.env.PORT, 3000),
    server: { trustProxy: parseEnvInt(process.env.TRUST_PROXY, 1) },
    tenant: { defaultId: parseEnvString(process.env.DEFAULT_TENANT_ID, '') },
    dian: {
        providerUrl: parseEnvString(process.env.DIAN_PROVIDER_URL, ''),
        apiKey: parseEnvString(process.env.DIAN_PROVIDER_API_KEY, ''),
        enabled: parseBool(process.env.DIAN_PROVIDER_ENABLED, false)
    },

    // URL base del servidor
    baseUrl: parseEnvString(process.env.BASE_URL || process.env.APP_URL, 'http://localhost:3000'),

    // Entorno
    isProduction: process.env.NODE_ENV === 'production',
    isDevelopment: process.env.NODE_ENV !== 'production',

    // ============================================
    // MONGODB
    // ============================================
    mongodb: {
        uri: parseEnvString(process.env.MONGODB_URI, 'mongodb://localhost:27017/Gestor-de-Trabajadores_v16'),
        options: {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            serverSelectionTimeoutMS: 5000,
            heartbeatFrequencyMS: 10000
        }
    },

    // ============================================
    // JWT - AutenticaciÃ³n
    // ============================================
    jwt: {
        secret: parseEnvString(process.env.JWT_SECRET, 'Gestor-de-Trabajadores_secret_key_change_in_production_2024'),
        expiresIn: parseEnvString(process.env.JWT_EXPIRES_IN, '15m'),
        refreshExpiresIn: parseEnvString(process.env.JWT_REFRESH_EXPIRES_IN, '7d'),
        issuer: 'Gestor-de-Trabajadores-v16',
        audience: 'Gestor-de-Trabajadores-api'
    },

    // ============================================
    // CORS
    // ============================================
    cors: {
        origins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
            .split(',')
            .map(s => s.trim())
            .filter(s => s.length > 0)
    },

    // ============================================
    // LÃMITES DE SEGURIDAD
    // ============================================
    limits: {
        maxLoginAttempts: parseEnvInt(process.env.MAX_LOGIN_ATTEMPTS, 10),
        lockoutDuration: parseEnvInt(process.env.LOCKOUT_DURATION, 15 * 60 * 1000),
        maxUploadSize: parseEnvInt(process.env.MAX_UPLOAD_SIZE, 5 * 1024 * 1024),
        rateLimitWindow: parseEnvInt(process.env.RATE_LIMIT_WINDOW, 15 * 60 * 1000),
        rateLimitMax: parseEnvInt(process.env.RATE_LIMIT_MAX, 200),
        requestBodyLimit: parseEnvString(process.env.REQUEST_BODY_LIMIT, '1mb'),
        auth: {
            login: {
                windowMs: parseEnvInt(process.env.AUTH_LOGIN_WINDOW, 15 * 60 * 1000),
                max: parseEnvInt(process.env.AUTH_LOGIN_MAX, 50)
            },
            refreshToken: {
                windowMs: parseEnvInt(process.env.AUTH_REFRESH_WINDOW, 15 * 60 * 1000),
                max: parseEnvInt(process.env.AUTH_REFRESH_MAX, 30)
            },
            forgotPassword: {
                windowMs: parseEnvInt(process.env.AUTH_FORGOT_WINDOW, 60 * 60 * 1000),
                max: parseEnvInt(process.env.AUTH_FORGOT_MAX, 10)
            }
        },
        maxActiveSessions: parseEnvInt(process.env.MAX_ACTIVE_SESSIONS, 50),
        sessionMaxInactivity: parseEnvInt(process.env.SESSION_MAX_INACTIVITY, 8 * 60 * 60 * 1000),
        passwordExpiryDays: parseEnvInt(process.env.PASSWORD_EXPIRY_DAYS, 90)
    },

    // ============================================
    // RUTAS DE ARCHIVOS
    // ============================================
    paths: {
        uploads: parseEnvString(process.env.UPLOADS_PATH, path.join(__dirname, '..', '..', 'uploads')),
        logs: parseEnvString(process.env.LOGS_PATH, path.join(__dirname, '..', 'logs')),
        reports: parseEnvString(process.env.REPORTS_PATH, path.join(__dirname, '..', 'reports')),
        frontend: parseEnvString(process.env.FRONTEND_PATH, path.join(__dirname, '..', '..', 'frontend'))
    },

    // ============================================
    // EMAIL
    // ============================================
    email: {
        host: parseEnvString(process.env.EMAIL_HOST, 'smtp.hostinger.com'),
        port: parseEnvInt(process.env.EMAIL_PORT, 587),
        secure: parseBool(process.env.EMAIL_SECURE, false),
        user: parseEnvString(process.env.EMAIL_USER, ''),
        pass: parseEnvString(process.env.EMAIL_PASS, ''),
        from: parseEnvString(process.env.EMAIL_FROM, 'Gestor-de-Trabajadores@tudominio.com')
    },

    // ============================================
    // WHATSAPP (Opcional)
    // ============================================
    whatsapp: {
        token: parseEnvString(process.env.WHATSAPP_TOKEN, ''),
        phoneId: parseEnvString(process.env.WHATSAPP_PHONE_ID, '')
    },

    // ============================================
    // MODO DEMO
    // ============================================
    demo: {
        enabled: parseBool(process.env.DEMO_MODE, NODE_ENV !== 'production'),
        // Las credenciales demo se proporcionan únicamente mediante variables de entorno/seed seguro.
        usuarios: []
    },

    // ============================================
    // FEATURE FLAGS (NUEVO)
    // ============================================
    features: {
        enable2FA: parseBool(process.env.ENABLE_2FA, false),
        enableWhatsApp: parseBool(process.env.ENABLE_WHATSAPP, false),
        enableAuditLogs: parseBool(process.env.ENABLE_AUDIT_LOGS, true),
        enableMaintenanceMode: parseBool(process.env.ENABLE_MAINTENANCE_MODE, false),
        enableExport: parseBool(process.env.ENABLE_EXPORT, true),
        enableImport: parseBool(process.env.ENABLE_IMPORT, true),
        enableNotifications: parseBool(process.env.ENABLE_NOTIFICATIONS, true),
        enableOfflineMode: parseBool(process.env.ENABLE_OFFLINE_MODE, false)
    },

    // ============================================
    // LOGGING (NUEVO)
    // ============================================
    logging: {
        level: parseEnvString(process.env.LOG_LEVEL, 'info'),
        file: parseEnvString(process.env.LOG_FILE, 'logs/app.log'),
        console: parseBool(process.env.LOG_CONSOLE, true),
        maxSize: parseEnvInt(process.env.LOG_MAX_SIZE, 10 * 1024 * 1024),
        maxFiles: parseEnvInt(process.env.LOG_MAX_FILES, 5)
    },

    // ============================================
    // CACHE (NUEVO)
    // ============================================
    cache: {
        enabled: parseBool(process.env.CACHE_ENABLED, false),
        redis: {
            host: parseEnvString(process.env.REDIS_HOST, 'localhost'),
            port: parseEnvInt(process.env.REDIS_PORT, 6379),
            password: parseEnvString(process.env.REDIS_PASSWORD, ''),
            db: parseEnvInt(process.env.REDIS_DB, 0),
            ttl: parseEnvInt(process.env.CACHE_TTL, 3600)
        }
    }
};

// ============================================
// VALIDACIÃ“N DE CONFIGURACIÃ“N
// ============================================
function validateConfig() {
    const warnings = [];

    // Validar JWT
    if (!config.jwt.secret || config.jwt.secret === 'Gestor-de-Trabajadores_secret_key_change_in_production_2024') {
        warnings.push('âš ï¸  JWT_SECRET usa el valor por defecto. CÃ¡mbialo en producciÃ³n.');
    }

    // Validar MongoDB
    if (config.mongodb.uri.includes('localhost') && config.isProduction) {
        warnings.push('âš ï¸  MongoDB apunta a localhost en modo producciÃ³n. Revisa MONGODB_URI.');
    }

    // Validar Puerto
    if (config.port === 3000 && config.isProduction) {
        warnings.push('â„¹ï¸  Usando puerto 3000. En producciÃ³n considera usar 80 o 443.');
    }

    // Validar Email
    if (!config.email.user || !config.email.pass) {
        warnings.push('âš ï¸  Email no configurado. Las notificaciones por correo no funcionarÃ¡n.');
    }

    // Validar WhatsApp
    if (!config.whatsapp.token || !config.whatsapp.phoneId) {
        if (config.features.enableWhatsApp) {
            warnings.push('âš ï¸  WhatsApp habilitado pero no configurado.');
        }
    }

    // Validar Cache
    if (config.cache.enabled) {
        warnings.push('â„¹ï¸  Cache habilitado. AsegÃºrate de que Redis estÃ© corriendo.');
    }

    // Validar Feature Flags
    if (config.features.enableMaintenanceMode) {
        warnings.push('ðŸš§  Modo mantenimiento ACTIVADO. Las rutas estarÃ¡n bloqueadas.');
    }

    return warnings;
}

// ============================================
// VALIDAR CON JOI
// ============================================
function validateWithJoi() {
    const { error, value } = configSchema.validate(config, {
        abortEarly: false,
        allowUnknown: true,
        convert: true
    });
    const securityErrors = [];
    if (config.isProduction) {
        if (!config.tenant.defaultId) securityErrors.push('DEFAULT_TENANT_ID debe estar configurado en produccion');
        if (!config.jwt.secret || config.jwt.secret.includes('REPLACE_WITH') || config.jwt.secret === 'Gestor-de-Trabajadores_secret_key_change_in_production_2024') {
            securityErrors.push('JWT_SECRET debe ser un secreto real de produccion');
        }
        if (!config.mongodb.uri || config.mongodb.uri.includes('REPLACE_WITH') || /localhost|127\.0\.0\.1/.test(config.mongodb.uri)) {
            securityErrors.push('MONGODB_URI debe apuntar a una base de datos de produccion real');
        }
        if (config.demo?.enabled || (Array.isArray(config.demo?.usuarios) && config.demo.usuarios.length)) {
            securityErrors.push('El modo/demo y usuarios demo deben estar deshabilitados en produccion');
        }
        if (!Array.isArray(config.cors.origins) || config.cors.origins.length === 0 || config.cors.origins.some(o => /localhost|127\.0\.0\.1/.test(o))) {
            securityErrors.push('CORS_ORIGINS debe contener solo origenes reales en produccion');
        }
        if (!config.baseUrl.startsWith('https://')) {
            securityErrors.push('BASE_URL debe usar HTTPS en produccion');
        }
        if (!process.env.BACKUP_ENCRYPTION_KEY || process.env.BACKUP_ENCRYPTION_KEY.includes('REPLACE_WITH')) {
            securityErrors.push('BACKUP_ENCRYPTION_KEY debe estar configurado en produccion');
        }
    }
    if (error || securityErrors.length) {
        const details = [
            ...(error ? error.details.map(d => d.message) : []),
            ...securityErrors
        ].join('; ');
        if (config.isProduction) {
            throw new Error(`Configuracion invalida: ${details}`);
        }
        console.warn(`Configuracion con advertencias: ${details}`);
    }
    return value;
}
// ============================================
// MOSTRAR ADVERTENCIAS
// ============================================
const warnings = validateConfig();
const isValid = validateWithJoi();


if (warnings.length > 0 && process.env.NODE_ENV !== 'test') {
    console.log('\nðŸ“‹ Advertencias de configuraciÃ³n:');
    warnings.forEach(w => console.log(`   ${w}`));
    console.log('');
}

// ============================================
// FREEZE CONFIGURACIÃ“N (prevenir modificaciones accidentales)
// ============================================
if (process.env.NODE_ENV === 'production') {
    Object.freeze(config);
    Object.freeze(config.mongodb);
    Object.freeze(config.jwt);
    Object.freeze(config.cors);
    Object.freeze(config.limits);
    Object.freeze(config.paths);
    Object.freeze(config.email);
    Object.freeze(config.whatsapp);
    Object.freeze(config.demo);
    Object.freeze(config.features);
    Object.freeze(config.logging);
    Object.freeze(config.cache);
}

// ============================================
// EXPORTAR
// ============================================
module.exports = config;
