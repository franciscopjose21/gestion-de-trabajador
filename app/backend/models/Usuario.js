/**
 * ============================================
 *  Sistema de Gestion - MODELO: USUARIO MEJORADO
 * ============================================
 * MEJORA: ContraseÃ±as con bcrypt, historial,
 *         bloqueo por intentos, 2FA, sesiones,
 *         refresh tokens, fingerprint
 *         + Reset de contraseÃ±a con email
 *         + Historial de sesiones con geolocalizaciÃ³n
 *         + VerificaciÃ³n de email
 *         + RBAC (Role-Based Access Control)
 *         + PolÃ­tica de contraseÃ±as configurable
 *         + 2FA con TOTP
 *         + Dispositivos confiables
 * ============================================
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const config = require('../config/config');
const tenantPlugin = require('../plugins/tenantPlugin');

const usuarioSchema = new mongoose.Schema({
    tenantId: { type: String, index: true, trim: true },
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    rol: {
        type: String,
        enum: ['jefe_general', 'admin', 'jefe_area', 'ing_sistema', 'programador'],
        required: true
    },
    area: {
        type: String,
        default: ''
    },
    telefono: {
        type: String,
        default: ''
    },
    foto: {
        type: String,
        default: ''
    },
    
    // ============================================
    // SEGURIDAD MEJORADA
    // ============================================
    
    // Estado de la cuenta
    estado: {
        type: String,
        enum: ['activo', 'inactivo', 'bloqueado', 'pendiente_verificacion'],
        default: 'pendiente_verificacion'
    },
    
    // VerificaciÃ³n de email
    emailVerificado: {
        type: Boolean,
        default: false
    },
    emailVerificationToken: String,
    emailVerificationExpires: Date,
    
    // Historial de contraseÃ±as
    passwordHistory: [{
        password: String,
        changedAt: { type: Date, default: Date.now }
    }],
    lastPasswordChange: {
        type: Date,
        default: Date.now
    },
    
    // Intentos de login
    intentosFallidos: {
        type: Number,
        default: 0
    },
    bloqueadoHasta: {
        type: Date,
        default: null
    },
    requiereCambio: {
        type: Boolean,
        default: false
    },
    
    // 2FA
    twoFactorEnabled: {
        type: Boolean,
        default: false
    },
    twoFactorSecret: {
        type: String,
        default: null
    },
    twoFactorBackupCodes: [{
        code: { type: String, required: true },
        used: { type: Boolean, default: false }
    }],
    
    // Dispositivos confiables (para 2FA)
    trustedDevices: [{
        fingerprint: { type: String, required: true },
        userAgent: { type: String, default: '' },
        ip: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
        lastUsed: { type: Date, default: Date.now }
    }],
    
    // Refresh tokens
    refreshTokens: [{
        token: { type: String, required: true }, // SHA-256 del refresh token; nunca se almacena el token en claro
        fingerprint: { type: String, default: '' },
        userAgent: { type: String, default: '' },
        ip: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, required: true },
        used: { type: Boolean, default: false },
        family: { type: String, default: '' } // Familia de refresh tokens
    }],
    
    // Token de recuperaciÃ³n de contraseÃ±a
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    
    // Historial de sesiones
    sessionHistory: [{
        token: { type: String },
        ip: { type: String },
        userAgent: { type: String },
        fingerprint: { type: String },
        geoLocation: {
            country: String,
            region: String,
            city: String,
            lat: Number,
            lon: Number,
            isp: String
        },
        loginAt: { type: Date, default: Date.now },
        logoutAt: Date,
        duration: Number // DuraciÃ³n en segundos
    }],
    
    // SesiÃ³n actual
    ultimoLogin: Date,
    ultimoIp: String,
    ultimaGeolocalizacion: {
        country: String,
        region: String,
        city: String
    },
    
    // Metadatos
    activo: {
        type: Boolean,
        default: true
    },
    deletedAt: Date // Soft delete
}, {
    timestamps: true,
    collection: 'usuarios'
});

// ============================================
// ÃNDICES
// ============================================
usuarioSchema.index({ rol: 1 });
usuarioSchema.index({ estado: 1 });
usuarioSchema.index({ emailVerificationToken: 1 });
usuarioSchema.index({ resetPasswordToken: 1 });
usuarioSchema.index({ 'refreshTokens.token': 1 });
usuarioSchema.index({ 'trustedDevices.fingerprint': 1 });

// ============================================
// HOOKS
// ============================================

/**
 * Hash de contraseÃ±a antes de guardar
 */
usuarioSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// ============================================
// MÃ‰TODOS DE AUTENTICACIÃ“N
// ============================================

/**
 * Verificar contraseÃ±a
 */
usuarioSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

/**
 * Verificar si la contraseÃ±a ya fue usada en el historial
 */
usuarioSchema.methods.isPasswordInHistory = async function (newPassword) {
    for (const entry of this.passwordHistory) {
        if (await bcrypt.compare(newPassword, entry.password)) {
            return true;
        }
    }
    return false;
};

/**
 * Agregar contraseÃ±a al historial (mantener Ãºltimas 5)
 */
usuarioSchema.methods.addToPasswordHistory = function () {
    this.passwordHistory.push({
        password: this.password,
        changedAt: new Date()
    });
    if (this.passwordHistory.length > 5) {
        this.passwordHistory.shift();
    }
};

/**
 * Verificar si la cuenta estÃ¡ bloqueada
 */
usuarioSchema.methods.isLocked = function () {
    if (this.estado === 'bloqueado' && this.bloqueadoHasta) {
        return this.bloqueadoHasta > new Date();
    }
    return false;
};

/**
 * Incrementar intentos de login
 */
usuarioSchema.methods.incrementarIntentos = function () {
    this.intentosFallidos += 1;
    const maxAttempts = config.limits.maxLoginAttempts || 5;
    if (this.intentosFallidos >= maxAttempts) {
        this.estado = 'bloqueado';
        this.bloqueadoHasta = new Date(Date.now() + config.limits.lockoutDuration);
    }
};

/**
 * Resetear intentos fallidos
 */
usuarioSchema.methods.resetIntentos = function () {
    this.intentosFallidos = 0;
    this.estado = 'activo';
    this.bloqueadoHasta = null;
};

// ============================================
// MÃ‰TODOS DE VERIFICACIÃ“N DE EMAIL
// ============================================

/**
 * Generar token de verificaciÃ³n de email
 */
usuarioSchema.methods.generateEmailVerificationToken = function () {
    const token = crypto.randomBytes(32).toString('hex');
    this.emailVerificationToken = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
    this.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 horas
    return token;
};

/**
 * Verificar email con token
 */
usuarioSchema.methods.verifyEmail = function (token) {
    const hashedToken = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
    
    if (this.emailVerificationToken !== hashedToken) {
        return false;
    }
    if (this.emailVerificationExpires < new Date()) {
        return false;
    }
    
    this.emailVerificado = true;
    this.estado = 'activo';
    this.emailVerificationToken = undefined;
    this.emailVerificationExpires = undefined;
    return true;
};

// ============================================
// MÃ‰TODOS DE RECUPERACIÃ“N DE CONTRASEÃ‘A
// ============================================

/**
 * Generar token de recuperaciÃ³n de contraseÃ±a
 */
usuarioSchema.methods.generatePasswordResetToken = function () {
    const resetToken = crypto.randomBytes(32).toString('hex');
    this.resetPasswordToken = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex');
    this.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hora
    return resetToken;
};

/**
 * Verificar si la contraseÃ±a ha expirado
 */
usuarioSchema.methods.isPasswordExpired = function () {
    const daysSinceChange = Math.floor(
        (Date.now() - this.lastPasswordChange) / (1000 * 60 * 60 * 24)
    );
    const expiryDays = config.limits.passwordExpiryDays || 90;
    return daysSinceChange >= expiryDays;
};

// ============================================
// MÃ‰TODOS DE 2FA
// ============================================

/**
 * Generar secreto para 2FA
 */
usuarioSchema.methods.generate2FASecret = function () {
    const secret = speakeasy.generateSecret({
        name: `Sistema de Gestion (${this.email})`,
        length: 20
    });
    this.twoFactorSecret = secret.base32;
    return secret;
};

/**
 * Generar QR Code para 2FA
 */
usuarioSchema.methods.generate2FAQR = async function () {
    if (!this.twoFactorSecret) {
        this.generate2FASecret();
    }
    const otpauth = speakeasy.otpauthURL({
        secret: this.twoFactorSecret,
        label: this.email,
        issuer: 'Sistema de Gestion'
    });
    return await QRCode.toDataURL(otpauth);
};

/**
 * Verificar cÃ³digo TOTP
 */
usuarioSchema.methods.verifyTOTP = function (token) {
    if (!this.twoFactorSecret) return false;
    return speakeasy.totp.verify({
        secret: this.twoFactorSecret,
        encoding: 'base32',
        token: token,
        window: 1 // Permitir 1 paso de tiempo de desfase
    });
};

/**
 * Generar cÃ³digos de respaldo para 2FA
 */
usuarioSchema.methods.generateBackupCodes = function (count = 10) {
    const plainCodes = [];
    const storedCodes = [];
    for (let i = 0; i < count; i++) {
        const code = crypto.randomBytes(5).toString('hex').toUpperCase();
        plainCodes.push(code);
        storedCodes.push({
            code: crypto.createHash('sha256').update(code).digest('hex'),
            used: false
        });
    }
    this.twoFactorBackupCodes = storedCodes;
    return plainCodes;
};

/**
 * Verificar cÃ³digo de respaldo
 */
usuarioSchema.methods.verifyBackupCode = function (code) {
    const hash = crypto.createHash('sha256').update(String(code)).digest('hex');
    const backupCode = this.twoFactorBackupCodes.find(c => 
        c.code === hash && !c.used
    );
    if (backupCode) {
        backupCode.used = true;
        return true;
    }
    return false;
};

// ============================================
// MÃ‰TODOS DE DISPOSITIVOS CONFIABLES
// ============================================

/**
 * Agregar dispositivo confiable
 */
usuarioSchema.methods.addTrustedDevice = function (fingerprint, userAgent, ip) {
    if (!this.trustedDevices) {
        this.trustedDevices = [];
    }
    
    // Verificar si ya existe
    const existing = this.trustedDevices.find(d => d.fingerprint === fingerprint);
    if (existing) {
        existing.lastUsed = new Date();
        existing.ip = ip;
        existing.userAgent = userAgent;
        return;
    }
    
    this.trustedDevices.push({
        fingerprint,
        userAgent,
        ip,
        lastUsed: new Date()
    });
    
    // Limitar a 10 dispositivos
    if (this.trustedDevices.length > 10) {
        this.trustedDevices = this.trustedDevices.slice(-10);
    }
};

/**
 * Verificar si dispositivo es confiable
 */
usuarioSchema.methods.isDeviceTrusted = function (fingerprint) {
    if (!this.trustedDevices) return false;
    return this.trustedDevices.some(d => d.fingerprint === fingerprint);
};

/**
 * Remover dispositivo confiable
 */
usuarioSchema.methods.removeTrustedDevice = function (fingerprint) {
    this.trustedDevices = this.trustedDevices.filter(d => d.fingerprint !== fingerprint);
};

// ============================================
// MÃ‰TODOS DE REFRESH TOKENS
// ============================================

/**
 * Agregar refresh token
 */
usuarioSchema.methods.addRefreshToken = function (token, fingerprint, userAgent, ip, expiresInDays = 7, family = null) {
    // Limpiar tokens expirados y sesiones ya consumidas para evitar crecimiento innecesario.
    this.refreshTokens = this.refreshTokens.filter(t => t.expiresAt > new Date() && !t.used);
    const trustedMaxAge = 90 * 24 * 60 * 60 * 1000;
    this.trustedDevices = (this.trustedDevices || []).filter(d => (new Date(d.lastUsed || d.createdAt).getTime() + trustedMaxAge) > Date.now());

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);
    
    // Generar familia de tokens
    const tokenFamily = family || crypto.randomBytes(16).toString('hex');

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    this.refreshTokens.push({
        token: tokenHash,
        fingerprint: fingerprint || '',
        userAgent: userAgent || '',
        ip: ip || '',
        expiresAt,
        used: false,
        family: tokenFamily
    });

    // Limitar a N tokens mÃ¡ximos (rotaciÃ³n)
    const maxTokens = 10;
    if (this.refreshTokens.length > maxTokens) {
        this.refreshTokens = this.refreshTokens.slice(-maxTokens);
    }
};

/**
 * Verificar si un refresh token es vÃ¡lido
 */
usuarioSchema.methods.isRefreshTokenValid = function (token, fingerprint) {
    const storedToken = this.refreshTokens.find(
        t => t.token === crypto.createHash('sha256').update(token).digest('hex') && t.expiresAt > new Date() && !t.used
    );
    if (!storedToken) return false;
    // Si hay fingerprint, verificar coincidencia
    if (fingerprint && storedToken.fingerprint && storedToken.fingerprint !== fingerprint) {
        return false;
    }
    return true;
};

/**
 * Remover un refresh token (logout)
 */
usuarioSchema.methods.removeRefreshToken = function (token) {
    const value = String(token || '');
    const tokenHash = /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : crypto.createHash('sha256').update(value).digest('hex');
    this.refreshTokens = this.refreshTokens.filter(t => t.token !== tokenHash);
};

/**
 * Remover todos los refresh tokens (logout all sessions)
 */
usuarioSchema.methods.removeAllRefreshTokens = function () {
    this.refreshTokens = [];
};

/**
 * Contar sesiones activas
 */
usuarioSchema.methods.countActiveSessions = function () {
    return this.refreshTokens.filter(t => t.expiresAt > new Date() && !t.used).length;
};

/**
 * Obtener sesiones activas
 */
usuarioSchema.methods.getActiveSessions = function () {
    return this.refreshTokens
        .filter(t => t.expiresAt > new Date() && !t.used)
        .map(t => ({
            id: t._id,
            userAgent: t.userAgent,
            ip: t.ip,
            fingerprint: t.fingerprint,
            createdAt: t.createdAt,
            expiresAt: t.expiresAt,
            family: t.family,
            isCurrent: false
        }));
};

// ============================================
// MÃ‰TODOS DE HISTORIAL DE SESIONES
// ============================================

/**
 * Registrar inicio de sesiÃ³n en historial
 */
usuarioSchema.methods.recordLogin = function (token, ip, userAgent, fingerprint, geoLocation) {
    this.sessionHistory.push({
        token,
        ip,
        userAgent,
        fingerprint,
        geoLocation,
        loginAt: new Date()
    });
    
    // Limitar historial a 100 entradas
    if (this.sessionHistory.length > 100) {
        this.sessionHistory = this.sessionHistory.slice(-100);
    }
    
    this.ultimoLogin = new Date();
    this.ultimoIp = ip;
    if (geoLocation) {
        this.ultimaGeolocalizacion = {
            country: geoLocation.country,
            region: geoLocation.region,
            city: geoLocation.city
        };
    }
};

/**
 * Registrar cierre de sesiÃ³n en historial
 */
usuarioSchema.methods.recordLogout = function (token) {
    const session = this.sessionHistory.find(s => s.token === token && !s.logoutAt);
    if (session) {
        session.logoutAt = new Date();
        session.duration = Math.floor((session.logoutAt - session.loginAt) / 1000);
    }
};

// ============================================
// MÃ‰TODOS RBAC (Role-Based Access Control)
// ============================================

/**
 * Verificar si el usuario tiene un rol especÃ­fico
 */
usuarioSchema.methods.hasRole = function (rol) {
    return this.rol === rol;
};

/**
 * Verificar si el usuario tiene alguno de los roles permitidos
 */
usuarioSchema.methods.hasAnyRole = function (roles) {
    return roles.includes(this.rol);
};

/**
 * Verificar si el usuario tiene permisos para una acciÃ³n
 */
usuarioSchema.methods.hasPermission = function (action, resource) {
    const permissions = {
        // Permisos por rol
        'jefe_general': {
            '*': ['*'] // Todos los permisos
        },
        'admin': {
            'usuarios': ['create', 'read', 'update', 'delete'],
            'auditoria': ['read'],
            'trabajadores': ['create', 'read', 'update', 'delete', 'read_sensitive'],
            'lugares': ['create', 'read', 'update', 'delete'],
            'asignaciones': ['create', 'read', 'update', 'delete'],
            'nomina': ['create', 'read', 'update', 'delete'],
            'reportes': ['create', 'read', 'update', 'delete']
        },
        'ing_sistema': {
            'usuarios': ['create', 'read', 'update', 'delete'],
            'auditoria': ['read'],
            'trabajadores': ['create', 'read', 'update', 'delete', 'read_sensitive'],
            'lugares': ['create', 'read', 'update', 'delete'],
            'asignaciones': ['create', 'read', 'update', 'delete'],
            'nomina': ['create', 'read', 'update', 'delete'],
            'reportes': ['create', 'read', 'update', 'delete'],
            'configuracion': ['read', 'update'],
            'backups': ['create', 'read']
        },
        'jefe_area': {
            'trabajadores': ['read'],
            'asignaciones': ['create', 'read', 'update'],
            'lugares': ['read'],
            'nomina': ['read'],
            'reportes': ['read', 'create']
        },
        'programador': {
            'trabajadores': ['create', 'read', 'update'],
            'lugares': ['create', 'read', 'update'],
            'asignaciones': ['create', 'read', 'update'],
            'reportes': ['read', 'create']
        }
    };

    const rolePermissions = permissions[this.rol] || {};
    
    // Verificar si tiene permiso en el recurso
    if (rolePermissions[resource]) {
        return rolePermissions[resource].includes(action) || rolePermissions[resource].includes('*');
    }
    
    // Verificar permisos globales
    if (rolePermissions['*']) {
        return rolePermissions['*'].includes(action) || rolePermissions['*'].includes('*');
    }
    
    return false;
};

// ============================================
// MÃ‰TODOS DE UTILIDAD
// ============================================

/**
 * Obtener datos pÃºblicos del usuario (sin datos sensibles)
 */
usuarioSchema.methods.getPublicData = function () {
    const data = this.toObject();
    delete data.password;
    delete data.passwordHistory;
    delete data.refreshTokens;
    delete data.twoFactorSecret;
    delete data.twoFactorBackupCodes;
    delete data.resetPasswordToken;
    delete data.resetPasswordExpires;
    delete data.emailVerificationToken;
    delete data.emailVerificationExpires;
    delete data.sessionHistory;
    return data;
};

/**
 * Obtener datos para el perfil
 */
usuarioSchema.methods.getProfileData = function () {
    const data = this.getPublicData();
    data.sesionesActivas = this.countActiveSessions();
    data.passwordExpirada = this.isPasswordExpired();
    data.dispositivosConfiables = this.trustedDevices?.length || 0;
    return data;
};

// ============================================
// EXPORTAR
// ============================================

// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
usuarioSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Usuario', usuarioSchema);

