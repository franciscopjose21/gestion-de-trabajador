/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE AUTENTICACIÃ“N MEJORADAS
 * ============================================
 * MEJORA: Login con hash, lÃ­mite de intentos, JWT,
 *         Refresh tokens rotativos, fingerprint,
 *         RecuperaciÃ³n de contraseÃ±a, control de sesiones
 *         + VerificaciÃ³n de email
 *         + Cambio de email
 *         + EliminaciÃ³n de cuenta
 *         + Sesiones por dispositivo
 *         + 2FA (configurar y verificar)
 * ============================================
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const config = require('../config/config');
const Usuario = require('../models/Usuario');
const { verificarToken, verificarTokenOpcional, rateLimitPorUsuario, verificarPermiso } = require('../middlewares/auth');
const { registrarAuditoria } = require('../middlewares/auditoria');
const { sendEmail } = require('../services/email');
const { getGeoLocation } = require('../services/geoService');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

// ============================================
// FUNCIONES AUXILIARES
// ============================================

/**
 * Generar fingerprint del dispositivo basado en headers
 */
function generateFingerprint(req) {
    const userAgent = req.headers['user-agent'] || '';
    const acceptLanguage = req.headers['accept-language'] || '';
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const raw = `${userAgent}|${acceptLanguage}|${acceptEncoding}`;
    return crypto.createHash('sha256').update(raw).digest('hex').substring(0, 32);
}

/**
 * Generar access token JWT (corta duraciÃ³n)
 */

async function isDeviceTrustedLocal(usuario, fingerprint) {
    const device = usuario.trustedDevices?.find(d => d.fingerprint === fingerprint);
    if (!device) return false;
    device.lastUsed = new Date();
    await usuario.save();
    return true;
}

function generateAccessToken(usuario, options = {}) {
    return jwt.sign(
        {
            id: usuario._id,
            username: usuario.username,
            rol: usuario.rol,
            nombre: usuario.nombre,
            email: usuario.email,
            twoFactorVerified: Boolean(options.twoFactorVerified)
        },
        config.jwt.secret,
        {
            expiresIn: config.jwt.expiresIn,
            issuer: config.jwt.issuer,
            audience: config.jwt.audience
        }
    );
}

/**
 * Generar refresh token (larga duraciÃ³n, rotativo)
 */
function generateRefreshToken() {
    return crypto.randomBytes(40).toString('hex');
}

/**
 * Construir respuesta de autenticaciÃ³n exitosa
 */
async function buildAuthResponse(usuario, req, rememberMe = false, authContext = {}) {
    const accessToken = generateAccessToken(usuario, authContext);
    const refreshToken = generateRefreshToken();
    const fingerprint = generateFingerprint(req);
    const expiresInDays = rememberMe ? 30 : 7;

    // Guardar refresh token en el usuario
    usuario.addRefreshToken(
        refreshToken,
        fingerprint,
        req.headers['user-agent'] || '',
        req.ip,
        expiresInDays
    );
    await usuario.save();

    // Registrar auditorÃ­a
    await registrarAuditoria({
        usuario,
        accion: 'login',
        entidad: 'usuario',
        entidad_id: usuario._id,
        entidad_nombre: usuario.nombre,
        descripcion: `Login exitoso desde ${req.ip}`,
        detalles: { userAgent: req.headers['user-agent'], fingerprint },
        req
    });

    // Responder sin datos sensibles
    const usuarioData = usuario.getPublicData();

    return {
        success: true,
        message: 'Login exitoso',
        data: {
            accessToken,
            refreshToken,
            expiresIn: config.jwt.expiresIn,
            tokenType: 'Bearer',
            usuario: usuarioData,
            requiereCambio: usuario.requiereCambio,
            passwordExpirada: usuario.isPasswordExpired(),
            sesionesActivas: usuario.countActiveSessions(),
            twoFactorEnabled: usuario.twoFactorEnabled,
            emailVerificado: usuario.emailVerificado
        }
    };
}

// ============================================
// ENDPOINTS DE AUTENTICACIÃ“N
// ============================================

/**
 * POST /api/auth/login
 * Inicio de sesiÃ³n con fingerprint y refresh token
 */
router.post('/login', [
    body('username').notEmpty().withMessage('Usuario requerido').trim().toLowerCase(),
    body('password').notEmpty().withMessage('ContraseÃ±a requerida'),
    body('rememberMe').optional().isBoolean()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        const { username, password, rememberMe } = req.body;
        const geoLocation = await getGeoLocation(req.ip);

        // Buscar usuario (incluir password para comparar)
        const usuario = await Usuario.findOne({ username });
        if (!usuario) {
            // Igualar aproximadamente el coste criptográfico del login válido.
            await bcrypt.compare(password, '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');
            return res.status(401).json({
                success: false,
                message: 'Credenciales invÃ¡lidas'
            });
        }

        // Verificar si estÃ¡ bloqueado
        if (usuario.isLocked()) {
            const tiempoRestante = Math.ceil((usuario.bloqueadoHasta - new Date()) / 1000 / 60);
            return res.status(423).json({
                success: false,
                message: `Cuenta bloqueada. Intente de nuevo en ${tiempoRestante} minutos`,
                code: 'ACCOUNT_LOCKED',
                tiempoRestante
            });
        }

        if (usuario.estado === 'inactivo') {
            return res.status(403).json({
                success: false,
                message: 'Cuenta desactivada. Contacte al administrador'
            });
        }

        // Verificar si el email estÃ¡ verificado
        if (!usuario.emailVerificado && usuario.estado === 'pendiente_verificacion') {
            return res.status(403).json({
                success: false,
                message: 'Debe verificar su email antes de iniciar sesiÃ³n',
                code: 'EMAIL_NOT_VERIFIED',
                email: usuario.email
            });
        }

        // Verificar lÃ­mite de sesiones activas
        const sesionesActivas = usuario.countActiveSessions();
        if (sesionesActivas >= config.limits.maxActiveSessions) {
            return res.status(403).json({
                success: false,
                message: `Ha alcanzado el lÃ­mite de ${config.limits.maxActiveSessions} sesiones activas. Cierre otra sesiÃ³n primero.`,
                code: 'MAX_SESSIONS',
                sesionesActivas
            });
        }

        // Verificar contraseÃ±a
        const isMatch = await usuario.comparePassword(password);
        if (!isMatch) {
            await usuario.incrementarIntentos();
            await usuario.save();

            const intentosRestantes = config.limits.maxLoginAttempts - usuario.intentosFallidos;

            await registrarAuditoria({
                usuario,
                accion: 'login',
                entidad: 'usuario',
                entidad_id: usuario._id,
                entidad_nombre: usuario.nombre,
                descripcion: `Intento de login fallido (${usuario.intentosFallidos}/${config.limits.maxLoginAttempts})`,
                exitoso: false,
                mensaje_error: 'ContraseÃ±a incorrecta',
                req
            });

            return res.status(401).json({
                success: false,
                message: intentosRestantes > 0
                    ? `ContraseÃ±a incorrecta. Intentos restantes: ${intentosRestantes}`
                    : 'Cuenta bloqueada por mÃºltiples intentos fallidos',
                intentosRestantes
            });
        }

        // Login exitoso - resetear intentos
        if (!usuario.tenantId && config.tenant?.defaultId) { usuario.tenantId = config.tenant.defaultId; }
        await usuario.resetIntentos();
        usuario.ultimoLogin = new Date();
        usuario.ultimoIp = req.ip;
        usuario.lastPasswordChange = usuario.lastPasswordChange || new Date();

        // Si 2FA esta activo y el dispositivo no es confiable, detener aqui.
        // No se entrega ningun access/refresh token hasta completar 2FA.
        let twoFactorVerified = false;
        if (usuario.twoFactorEnabled) {
            const fingerprint = generateFingerprint(req);
            const trusted = await isDeviceTrustedLocal(usuario, fingerprint);
            twoFactorVerified = trusted;
            if (!trusted) {
                const challengeToken = jwt.sign(
                    { id: usuario._id.toString(), purpose: '2fa_login', fingerprint },
                    config.jwt.secret,
                    { expiresIn: '5m', issuer: config.jwt.issuer, audience: config.jwt.audience }
                );
                return res.status(202).json({
                    success: true,
                    requires2FA: true,
                    message: 'Verificacion 2FA requerida',
                    data: { challengeToken, userId: usuario._id }
                });
            }
        }

        const response = await buildAuthResponse(usuario, req, rememberMe, { twoFactorVerified, geoLocation });
        res.json(response);

    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor'
        });
    }
});

/**
 * POST /api/auth/refresh-token
 * Renovar access token usando refresh token
 */
router.post('/refresh-token', [
    body('refreshToken').notEmpty().withMessage('Refresh token requerido')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        const { refreshToken } = req.body;
        const fingerprint = generateFingerprint(req);

        const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

        // Buscar el token aunque ya este marcado como usado para poder detectar reutilizacion.
        const usuario = await Usuario.findOne({
            'refreshTokens.token': tokenHash,
            'refreshTokens.expiresAt': { $gt: new Date() },
            estado: 'activo'
        });

        if (!usuario) {
            return res.status(401).json({
                success: false,
                message: 'Refresh token invalido o expirado. Inicie sesion nuevamente.',
                code: 'INVALID_REFRESH_TOKEN'
            });
        }

        const tokenData = usuario.refreshTokens.find(t => t.token === tokenHash);
        if (!tokenData) {
            return res.status(401).json({ success: false, message: 'Refresh token invalido', code: 'INVALID_REFRESH_TOKEN' });
        }

        if (tokenData.fingerprint && tokenData.fingerprint !== fingerprint) {
            await registrarAuditoria({
                usuario, accion: 'login', entidad: 'usuario', entidad_id: usuario._id,
                entidad_nombre: usuario.nombre, descripcion: 'Posible robo de refresh token: fingerprint no coincide',
                exitoso: false, mensaje_error: 'Fingerprint mismatch en refresh token', req
            });
            usuario.refreshTokens = usuario.refreshTokens.filter(t => t.family !== tokenData.family);
            await usuario.save();
            return res.status(401).json({ success: false, message: 'Refresh token invalido. Inicie sesion nuevamente.', code: 'INVALID_REFRESH_TOKEN' });
        }

        if (tokenData.used) {
            // Reutilizacion de un token rotado: invalidar toda la familia.
            usuario.refreshTokens = usuario.refreshTokens.filter(t => t.family !== tokenData.family);
            await usuario.save();
            return res.status(401).json({
                success: false,
                message: 'Refresh token reutilizado. Por seguridad, la sesion ha sido invalidada.',
                code: 'TOKEN_REUSED'
            });
        }

        tokenData.used = true;
        const newAccessToken = generateAccessToken(usuario, { twoFactorVerified: Boolean(usuario.twoFactorEnabled) });
        const newRefreshToken = generateRefreshToken();
        usuario.addRefreshToken(newRefreshToken, fingerprint, req.headers['user-agent'] || '', req.ip, 7, tokenData.family);
        await usuario.save();

        // Registrar auditorÃ­a
        await registrarAuditoria({
            usuario,
            accion: 'login',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: 'Refresh token rotado exitosamente',
            req
        });

        res.json({
            success: true,
            message: 'Token renovado exitosamente',
            data: {
                accessToken: newAccessToken,
                refreshToken: newRefreshToken,
                expiresIn: config.jwt.expiresIn,
                tokenType: 'Bearer'
            }
        });

    } catch (error) {
        console.error('Error en refresh token:', error);
        res.status(500).json({
            success: false,
            message: 'Error al renovar token'
        });
    }
});

/**
 * GET /api/auth/me
 * Obtener usuario actual
 */
router.get('/me', verificarToken, async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.usuario._id)
            .select('-password -passwordHistory -twoFactorSecret -refreshTokens -resetPasswordToken -resetPasswordExpires');

        res.json({
            success: true,
            data: {
                ...usuario.toObject(),
                sesionesActivas: req.usuario.countActiveSessions(),
                passwordExpirada: req.usuario.isPasswordExpired(),
                emailVerificado: req.usuario.emailVerificado,
                twoFactorEnabled: req.usuario.twoFactorEnabled
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error al obtener usuario'
        });
    }
});

/**
 * POST /api/auth/change-password
 * Cambiar contraseÃ±a con validaciones mejoradas
 */
router.post('/change-password', verificarToken, [
    body('passwordActual').notEmpty().withMessage('ContraseÃ±a actual requerida'),
    body('nuevaPassword')
        .isLength({ min: 8 }).withMessage('MÃ­nimo 8 caracteres')
        .matches(/[A-Z]/).withMessage('Debe contener una mayÃºscula')
        .matches(/[a-z]/).withMessage('Debe contener una minÃºscula')
        .matches(/[0-9]/).withMessage('Debe contener un nÃºmero')
        .matches(/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\]/).withMessage('Debe contener un carÃ¡cter especial')
        .custom((value, { req }) => {
            if (value === req.body.passwordActual) {
                throw new Error('La nueva contraseÃ±a debe ser diferente a la actual');
            }
            return true;
        })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'La contraseÃ±a no cumple los requisitos',
                errors: errors.array()
            });
        }

        const { passwordActual, nuevaPassword } = req.body;
        const usuario = await Usuario.findById(req.usuario._id);

        // Verificar contraseÃ±a actual
        const isMatch = await usuario.comparePassword(passwordActual);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: 'ContraseÃ±a actual incorrecta'
            });
        }

        // Verificar historial (no repetir Ãºltimas 5)
        const isInHistory = await usuario.isPasswordInHistory(nuevaPassword);
        if (isInHistory) {
            return res.status(400).json({
                success: false,
                message: 'Esta contraseÃ±a ya fue utilizada anteriormente. Elija una diferente.'
            });
        }

        // Guardar contraseÃ±a anterior en historial
        await usuario.addToPasswordHistory();

        // Actualizar contraseÃ±a
        usuario.password = nuevaPassword;
        usuario.requiereCambio = false;
        usuario.lastPasswordChange = new Date();
        // Un cambio de contraseña invalida sesiones y dispositivos confiables.
        usuario.removeAllRefreshTokens();
        usuario.trustedDevices = [];
        await usuario.save();

        // Cerrar otras sesiones (mantener solo la actual)
        await registrarAuditoria({
            usuario,
            accion: 'cambiar_password',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: 'Cambio de contraseÃ±a exitoso - otras sesiones cerradas',
            req
        });

        res.json({
            success: true,
            message: 'ContraseÃ±a actualizada exitosamente. Las demÃ¡s sesiones han sido cerradas por seguridad.'
        });

    } catch (error) {
        console.error('Error al cambiar contraseÃ±a:', error);
        res.status(500).json({
            success: false,
            message: 'Error al cambiar contraseÃ±a'
        });
    }
});

// ============================================
// NUEVOS ENDPOINTS MEJORADOS
// ============================================

/**
 * POST /api/auth/register
 * Registro de nuevo usuario con verificaciÃ³n de email
 */
router.post('/register', verificarToken, verificarPermiso('usuarios', 'create'), [
    body('nombre').notEmpty().withMessage('Nombre requerido').trim(),
    body('username').notEmpty().withMessage('Usuario requerido').trim().toLowerCase(),
    body('email').isEmail().withMessage('Email vÃ¡lido requerido').normalizeEmail(),
    body('password')
        .isLength({ min: 8 }).withMessage('MÃ­nimo 8 caracteres')
        .matches(/[A-Z]/).withMessage('Debe contener una mayÃºscula')
        .matches(/[a-z]/).withMessage('Debe contener una minÃºscula')
        .matches(/[0-9]/).withMessage('Debe contener un nÃºmero')
        .matches(/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\]/).withMessage('Debe contener un carÃ¡cter especial'),
    body('rol').isIn(['admin', 'jefe_area', 'ing_sistema', 'programador']).withMessage('Rol invalido para creacion de usuario')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        const { nombre, username, email, password, rol } = req.body;
        if (rol === 'jefe_general' && req.usuario.rol !== 'jefe_general') {
            return res.status(403).json({ success: false, message: 'Solo jefe_general puede crear otro jefe_general' });
        }

        // Verificar si el usuario ya existe
        const existingUser = await Usuario.findOne({
            $or: [{ username }, { email }]
        });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'El usuario o email ya estÃ¡ registrado'
            });
        }

        // Crear nuevo usuario
        const usuario = new Usuario({
            nombre,
            username,
            email,
            password,
            rol,
            estado: 'pendiente_verificacion'
        });

        await usuario.save();

        // Generar token de verificaciÃ³n
        const verificationToken = usuario.generateEmailVerificationToken();
        await usuario.save();

        // Enviar email de verificaciÃ³n
        const verificationUrl = `${config.baseUrl}/verify-email?token=${verificationToken}`;
        await sendEmail({
            to: usuario.email,
            subject: 'Verifica tu correo electrÃ³nico - Sistema de Gestion',
            html: `
                <h1>Bienvenido a Sistema de Gestion</h1>
                <p>Hola ${usuario.nombre},</p>
                <p>Por favor verifica tu correo electrÃ³nico haciendo clic en el siguiente enlace:</p>
                <p><a href="${verificationUrl}">${verificationUrl}</a></p>
                <p>Este enlace expirarÃ¡ en 24 horas.</p>
                <p>Si no solicitaste esta cuenta, ignora este mensaje.</p>
            `
        });

        await registrarAuditoria({
            usuario,
            accion: 'crear',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: `Registro de nuevo usuario: ${usuario.nombre}`,
            req
        });

        res.status(201).json({
            success: true,
            message: 'Usuario registrado exitosamente. Revise su email para verificar la cuenta.',
            data: {
                email: usuario.email,
                username: usuario.username
            }
        });

    } catch (error) {
        console.error('Error en registro:', error);
        res.status(500).json({
            success: false,
            message: 'Error al registrar usuario'
        });
    }
});

/**
 * GET /api/auth/verify-email
 * Verificar email con token
 */
router.get('/verify-email', [
    body('token').notEmpty().withMessage('Token requerido')
], async (req, res) => {
    try {
        const { token } = req.query;

        // Buscar usuario por token de verificaciÃ³n
        const hashedToken = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const usuario = await Usuario.findOne({
            emailVerificationToken: hashedToken,
            emailVerificationExpires: { $gt: new Date() },
            emailVerificado: false
        });

        if (!usuario) {
            return res.status(400).json({
                success: false,
                message: 'Token invÃ¡lido o expirado. Solicite un nuevo enlace de verificaciÃ³n.'
            });
        }

        // Verificar email
        usuario.emailVerificado = true;
        usuario.estado = 'activo';
        usuario.emailVerificationToken = undefined;
        usuario.emailVerificationExpires = undefined;
        await usuario.save();

        await registrarAuditoria({
            usuario,
            accion: 'login',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: 'Email verificado exitosamente',
            req
        });

        res.json({
            success: true,
            message: 'Email verificado exitosamente. Ya puedes iniciar sesiÃ³n.'
        });

    } catch (error) {
        console.error('Error verificando email:', error);
        res.status(500).json({
            success: false,
            message: 'Error al verificar email'
        });
    }
});

/**
 * POST /api/auth/resend-verification
 * Reenviar enlace de verificaciÃ³n de email
 */
router.post('/resend-verification', [
    body('email').isEmail().withMessage('Email vÃ¡lido requerido')
], async (req, res) => {
    try {
        const { email } = req.body;

        const usuario = await Usuario.findOne({ email, emailVerificado: false });

        if (!usuario) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado o ya verificado'
            });
        }

        // Generar nuevo token
        const verificationToken = usuario.generateEmailVerificationToken();
        await usuario.save();

        // Enviar email
        const verificationUrl = `${config.baseUrl}/verify-email?token=${verificationToken}`;
        await sendEmail({
            to: usuario.email,
            subject: 'Verifica tu correo electrÃ³nico - Sistema de Gestion',
            html: `
                <h1>Reenviando verificaciÃ³n</h1>
                <p>Hola ${usuario.nombre},</p>
                <p>Por favor verifica tu correo electrÃ³nico haciendo clic en el siguiente enlace:</p>
                <p><a href="${verificationUrl}">${verificationUrl}</a></p>
                <p>Este enlace expirarÃ¡ en 24 horas.</p>
            `
        });

        res.json({
            success: true,
            message: 'Enlace de verificaciÃ³n reenviado exitosamente'
        });

    } catch (error) {
        console.error('Error reenviando verificaciÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al reenviar verificaciÃ³n'
        });
    }
});

/**
 * POST /api/auth/forgot-password
 * Solicitar recuperaciÃ³n de contraseÃ±a (genera token por email)
 */
router.post('/forgot-password', [
    body('email').isEmail().withMessage('Email vÃ¡lido requerido').normalizeEmail()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Email invÃ¡lido',
                errors: errors.array()
            });
        }

        const { email } = req.body;

        // Siempre responder igual para no revelar si el email existe
        const mensajeGenerico = 'Si el email estÃ¡ registrado, recibirÃ¡ instrucciones para recuperar su contraseÃ±a.';

        const usuario = await Usuario.findOne({ email, activo: true });
        if (!usuario) {
            return res.json({
                success: true,
                message: mensajeGenerico
            });
        }

        // Generar token de recuperaciÃ³n
        const resetToken = usuario.generatePasswordResetToken();
        await usuario.save();

        // Enviar email con el token
        const resetUrl = `${config.baseUrl}/reset-password?token=${resetToken}`;
        await sendEmail({
            to: usuario.email,
            subject: 'RecuperaciÃ³n de contraseÃ±a - Sistema de Gestion',
            html: `
                <h1>RecuperaciÃ³n de contraseÃ±a</h1>
                <p>Hola ${usuario.nombre},</p>
                <p>Hemos recibido una solicitud para restablecer tu contraseÃ±a.</p>
                <p>Haz clic en el siguiente enlace para crear una nueva contraseÃ±a:</p>
                <p><a href="${resetUrl}">${resetUrl}</a></p>
                <p>Este enlace expirarÃ¡ en 1 hora.</p>
                <p>Si no solicitaste este cambio, ignora este mensaje.</p>
            `
        });

        await registrarAuditoria({
            usuario,
            accion: 'cambiar_password',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: 'Solicitud de recuperaciÃ³n de contraseÃ±a',
            req
        });

        res.json({
            success: true,
            message: mensajeGenerico
        });

    } catch (error) {
        console.error('Error en forgot-password:', error);
        res.status(500).json({
            success: false,
            message: 'Error al procesar la solicitud'
        });
    }
});

/**
 * POST /api/auth/reset-password
 * Resetear contraseÃ±a con token
 */
router.post('/reset-password', [
    body('token').notEmpty().withMessage('Token requerido'),
    body('password')
        .isLength({ min: 8 }).withMessage('MÃ­nimo 8 caracteres')
        .matches(/[A-Z]/).withMessage('Debe contener una mayÃºscula')
        .matches(/[a-z]/).withMessage('Debe contener una minÃºscula')
        .matches(/[0-9]/).withMessage('Debe contener un nÃºmero')
        .matches(/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\]/).withMessage('Debe contener un carÃ¡cter especial')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        const { token, password } = req.body;

        // Hash del token para comparar con el almacenado
        const hashedToken = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const usuario = await Usuario.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() },
            activo: true
        });

        if (!usuario) {
            return res.status(400).json({
                success: false,
                message: 'Token invÃ¡lido o expirado. Solicite una nueva recuperaciÃ³n.'
            });
        }

        // Verificar historial de contraseÃ±as
        const isInHistory = await usuario.isPasswordInHistory(password);
        if (isInHistory) {
            return res.status(400).json({
                success: false,
                message: 'Esta contraseÃ±a ya fue utilizada anteriormente.'
            });
        }

        // Guardar contraseÃ±a anterior en historial
        await usuario.addToPasswordHistory();

        // Actualizar contraseÃ±a
        usuario.password = password;
        usuario.resetPasswordToken = undefined;
        usuario.resetPasswordExpires = undefined;
        usuario.requiereCambio = false;
        usuario.lastPasswordChange = new Date();
        usuario.intentosFallidos = 0;
        usuario.estado = 'activo';
        usuario.bloqueadoHasta = null;

        // Cerrar todas las sesiones activas
        usuario.removeAllRefreshTokens();
        usuario.trustedDevices = [];

        await usuario.save();

        await registrarAuditoria({
            usuario,
            accion: 'cambiar_password',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: 'ContraseÃ±a restablecida exitosamente mediante token',
            req
        });

        res.json({
            success: true,
            message: 'ContraseÃ±a restablecida exitosamente. Todas las sesiones fueron cerradas. Inicie sesiÃ³n con su nueva contraseÃ±a.'
        });

    } catch (error) {
        console.error('Error en reset-password:', error);
        res.status(500).json({
            success: false,
            message: 'Error al restablecer la contraseÃ±a'
        });
    }
});

/**
 * POST /api/auth/change-email
 * Cambiar email con verificaciÃ³n
 */
router.post('/change-email', verificarToken, [
    body('newEmail').isEmail().withMessage('Email vÃ¡lido requerido').normalizeEmail()
], async (req, res) => {
    try {
        const { newEmail } = req.body;
        const usuario = await Usuario.findById(req.usuario._id);

        // Verificar si el email ya estÃ¡ en uso
        const existingUser = await Usuario.findOne({ email: newEmail });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'El email ya estÃ¡ registrado por otro usuario'
            });
        }

        // Guardar email antiguo para auditorÃ­a
        const oldEmail = usuario.email;

        // Actualizar email y marcar como no verificado
        usuario.email = newEmail;
        usuario.emailVerificado = false;
        usuario.estado = 'pendiente_verificacion';

        // Generar nuevo token de verificaciÃ³n
        const verificationToken = usuario.generateEmailVerificationToken();
        await usuario.save();

        // Enviar email de verificaciÃ³n al nuevo email
        const verificationUrl = `${config.baseUrl}/verify-email?token=${verificationToken}`;
        await sendEmail({
            to: usuario.email,
            subject: 'Verifica tu nuevo correo electrÃ³nico - Sistema de Gestion',
            html: `
                <h1>Cambio de correo electrÃ³nico</h1>
                <p>Hola ${usuario.nombre},</p>
                <p>Has solicitado cambiar tu correo electrÃ³nico.</p>
                <p>Por favor verifica tu nuevo correo haciendo clic en el siguiente enlace:</p>
                <p><a href="${verificationUrl}">${verificationUrl}</a></p>
                <p>Este enlace expirarÃ¡ en 24 horas.</p>
            `
        });

        await registrarAuditoria({
            usuario,
            accion: 'actualizar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: `Cambio de email de ${oldEmail} a ${newEmail}`,
            req
        });

        res.json({
            success: true,
            message: 'Email actualizado. Por favor verifica tu nuevo correo electrÃ³nico.'
        });

    } catch (error) {
        console.error('Error cambiando email:', error);
        res.status(500).json({
            success: false,
            message: 'Error al cambiar email'
        });
    }
});

/**
 * POST /api/auth/delete-account
 * Eliminar cuenta con confirmaciÃ³n
 */
router.post('/delete-account', verificarToken, [
    body('password').notEmpty().withMessage('ContraseÃ±a requerida'),
    body('confirm').isBoolean().withMessage('ConfirmaciÃ³n requerida')
], async (req, res) => {
    try {
        const { password, confirm } = req.body;

        if (!confirm) {
            return res.status(400).json({
                success: false,
                message: 'Debe confirmar la eliminaciÃ³n de la cuenta'
            });
        }

        const usuario = await Usuario.findById(req.usuario._id);

        // Verificar contraseÃ±a
        const isMatch = await usuario.comparePassword(password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: 'ContraseÃ±a incorrecta'
            });
        }

        // Soft delete - desactivar cuenta
        usuario.activo = false;
        usuario.estado = 'inactivo';
        usuario.deletedAt = new Date();
        usuario.removeAllRefreshTokens();
        await usuario.save();

        await registrarAuditoria({
            usuario,
            accion: 'eliminar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: 'Cuenta eliminada por el usuario',
            req
        });

        res.json({
            success: true,
            message: 'Cuenta eliminada exitosamente'
        });

    } catch (error) {
        console.error('Error eliminando cuenta:', error);
        res.status(500).json({
            success: false,
            message: 'Error al eliminar cuenta'
        });
    }
});

/**
 * POST /api/auth/logout
 * Cerrar sesiÃ³n (remover refresh token especÃ­fico)
 */
router.post('/logout', verificarToken, async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (refreshToken) {
            req.usuario.removeRefreshToken(refreshToken);
        } else {
            // Si no se envÃ­a refresh token, buscar el asociado al access token
            const sessions = req.usuario.getActiveSessions();
            if (sessions.length > 0) {
                const lastSession = sessions[sessions.length - 1];
                const tokenToRemove = req.usuario.refreshTokens.find(
                    t => t._id.toString() === lastSession.id
                );
                if (tokenToRemove) {
                    req.usuario.removeRefreshToken(tokenToRemove.token);
                }
            }
        }

        await req.usuario.save();

        // Revocar inmediatamente el access token actual hasta su expiracion.
        try {
            const payload = jwt.decode(req.token);
            const remaining = payload?.exp ? Math.max(1, payload.exp - Math.floor(Date.now() / 1000)) : 900;
            addToBlacklist(req.token, remaining);
        } catch (_) {}

        // Registrar cierre de sesiÃ³n en historial
        req.usuario.recordLogout(req.token);

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'logout',
            entidad: 'usuario',
            entidad_id: req.usuario._id,
            entidad_nombre: req.usuario.nombre,
            descripcion: 'Cierre de sesiÃ³n',
            req
        });

        res.json({
            success: true,
            message: 'SesiÃ³n cerrada exitosamente'
        });
    } catch (error) {
        console.error('Error al cerrar sesiÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al cerrar sesiÃ³n'
        });
    }
});

/**
 * POST /api/auth/logout-all
 * Cerrar todas las sesiones activas
 */
router.post('/logout-all', verificarToken, async (req, res) => {
    try {
        req.usuario.removeAllRefreshTokens();
        await req.usuario.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'logout',
            entidad: 'usuario',
            entidad_id: req.usuario._id,
            entidad_nombre: req.usuario.nombre,
            descripcion: 'Cierre de TODAS las sesiones',
            req
        });

        res.json({
            success: true,
            message: 'Todas las sesiones han sido cerradas exitosamente'
        });
    } catch (error) {
        console.error('Error al cerrar sesiones:', error);
        res.status(500).json({
            success: false,
            message: 'Error al cerrar sesiones'
        });
    }
});

/**
 * GET /api/auth/sessions
 * Listar sesiones activas del usuario
 */
router.get('/sessions', verificarToken, async (req, res) => {
    try {
        const sessions = req.usuario.getActiveSessions();

        // Obtener sesiones con detalles adicionales
        const sessionsWithDetails = sessions.map(s => {
            const session = req.usuario.sessionHistory.find(
                h => h.token === s.id.toString() && !h.logoutAt
            );
            return {
                ...s,
                loginAt: session?.loginAt || s.createdAt,
                geoLocation: session?.geoLocation || null
            };
        });

        res.json({
            success: true,
            data: {
                sessions: sessionsWithDetails,
                total: sessionsWithDetails.length,
                maxSessions: config.limits.maxActiveSessions,
                currentSession: sessionsWithDetails.find(s => s.isCurrent) || null
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error al obtener sesiones'
        });
    }
});

/**
 * DELETE /api/auth/sessions/:sessionId
 * Cerrar una sesiÃ³n especÃ­fica
 */
router.delete('/sessions/:sessionId', verificarToken, async (req, res) => {
    try {
        const { sessionId } = req.params;

        const tokenToRemove = req.usuario.refreshTokens.find(
            t => t._id.toString() === sessionId
        );

        if (!tokenToRemove) {
            return res.status(404).json({
                success: false,
                message: 'SesiÃ³n no encontrada'
            });
        }

        // Registrar cierre de sesiÃ³n en historial
        req.usuario.recordLogout(tokenToRemove.token);

        req.usuario.removeRefreshToken(tokenToRemove.token);
        await req.usuario.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'logout',
            entidad: 'usuario',
            entidad_id: req.usuario._id,
            entidad_nombre: req.usuario.nombre,
            descripcion: 'Cierre de sesiÃ³n especÃ­fica',
            req
        });

        res.json({
            success: true,
            message: 'SesiÃ³n cerrada exitosamente'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error al cerrar sesiÃ³n'
        });
    }
});

// ============================================
// ENDPOINTS DE 2FA (NUEVO)
// ============================================

/**
 * POST /api/auth/2fa/setup
 * Configurar 2FA
 */
router.post('/2fa/setup', verificarToken, async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.usuario._id);

        if (usuario.twoFactorEnabled) {
            return res.status(400).json({
                success: false,
                message: '2FA ya estÃ¡ configurado'
            });
        }

        // Generar secreto
        const secret = usuario.generate2FASecret();
        await usuario.save();

        // Generar QR Code
        const qrCode = await usuario.generate2FAQR();

        // Generar cÃ³digos de respaldo
        const backupCodes = usuario.generateBackupCodes(10);
        await usuario.save();

        res.json({
            success: true,
            data: {
                secret: secret.base32,
                qrCode,
                backupCodes,
                message: 'Escanea el cÃ³digo QR con Google Authenticator o similar'
            }
        });

    } catch (error) {
        console.error('Error configurando 2FA:', error);
        res.status(500).json({
            success: false,
            message: 'Error al configurar 2FA'
        });
    }
});

/**
 * POST /api/auth/2fa/verify
 * Verificar y activar 2FA
 */
router.post('/2fa/verify', verificarToken, [
    body('token').notEmpty().withMessage('CÃ³digo de verificaciÃ³n requerido')
], async (req, res) => {
    try {
        const { token } = req.body;
        const usuario = await Usuario.findById(req.usuario._id);

        if (!usuario.twoFactorSecret) {
            return res.status(400).json({
                success: false,
                message: '2FA no estÃ¡ configurado'
            });
        }

        // Verificar cÃ³digo
        const isValid = usuario.verifyTOTP(token);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: 'CÃ³digo invÃ¡lido'
            });
        }

        // Activar 2FA
        usuario.twoFactorEnabled = true;
        await usuario.save();

        await registrarAuditoria({
            usuario,
            accion: 'actualizar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: '2FA activado exitosamente',
            req
        });

        res.json({
            success: true,
            message: '2FA activado exitosamente'
        });

    } catch (error) {
        console.error('Error verificando 2FA:', error);
        res.status(500).json({
            success: false,
            message: 'Error al verificar 2FA'
        });
    }
});

/**
 * POST /api/auth/2fa/disable
 * Desactivar 2FA
 */
router.post('/2fa/disable', verificarToken, [
    body('token').notEmpty().withMessage('CÃ³digo de verificaciÃ³n requerido')
], async (req, res) => {
    try {
        const { token } = req.body;
        const usuario = await Usuario.findById(req.usuario._id);

        if (!usuario.twoFactorEnabled) {
            return res.status(400).json({
                success: false,
                message: '2FA no estÃ¡ activo'
            });
        }

        // Verificar cÃ³digo 2FA
        const isValid = usuario.verifyTOTP(token);
        if (!isValid) {
            // Intentar con cÃ³digo de respaldo
            const isValidBackup = usuario.verifyBackupCode(token);
            if (!isValidBackup) {
                return res.status(400).json({
                    success: false,
                    message: 'CÃ³digo invÃ¡lido'
                });
            }
        }

        // Desactivar 2FA
        usuario.twoFactorEnabled = false;
        usuario.twoFactorSecret = null;
        usuario.twoFactorBackupCodes = [];
        await usuario.save();

        await registrarAuditoria({
            usuario,
            accion: 'actualizar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: '2FA desactivado',
            req
        });

        res.json({
            success: true,
            message: '2FA desactivado exitosamente'
        });

    } catch (error) {
        console.error('Error desactivando 2FA:', error);
        res.status(500).json({
            success: false,
            message: 'Error al desactivar 2FA'
        });
    }
});

/**
 * POST /api/auth/2fa/verify-login
 * Verificar 2FA durante el login
 */
router.post('/2fa/verify-login', [
    body('token').notEmpty().withMessage('Codigo de verificacion requerido'),
    body('challengeToken').notEmpty().withMessage('Desafio 2FA requerido'),
    body('trustDevice').optional().isBoolean()
], async (req, res) => {
    try {
        const { token, challengeToken, trustDevice = false } = req.body;
        let challenge;
        try {
            challenge = jwt.verify(challengeToken, config.jwt.secret, {
                issuer: config.jwt.issuer,
                audience: config.jwt.audience
            });
        } catch (error) {
            return res.status(401).json({ success: false, message: 'Desafio 2FA expirado o invalido' });
        }
        if (challenge.purpose !== '2fa_login') {
            return res.status(401).json({ success: false, message: 'Desafio 2FA invalido' });
        }

        const usuario = await Usuario.findById(challenge.id);
        if (!usuario || usuario.estado !== 'activo' || !usuario.twoFactorEnabled) {
            return res.status(401).json({ success: false, message: 'Sesion 2FA invalida' });
        }

        const fingerprint = generateFingerprint(req);
        if (challenge.fingerprint !== fingerprint) {
            return res.status(401).json({ success: false, message: 'El dispositivo no coincide con el desafio 2FA' });
        }

        let isValid = usuario.verifyTOTP(token);
        if (!isValid) isValid = usuario.verifyBackupCode(token);
        if (!isValid) {
            return res.status(403).json({ success: false, message: 'Codigo 2FA invalido' });
        }

        if (trustDevice) {
            usuario.addTrustedDevice(fingerprint, req.headers['user-agent'], req.ip);
        }
        const response = await buildAuthResponse(usuario, req, false, { twoFactorVerified: true });
        await usuario.save();
        return res.json(response);
    } catch (error) {
        console.error('Error verificando 2FA login:', error);
        return res.status(500).json({ success: false, message: 'Error al verificar 2FA' });
    }
});

/**
 * GET /api/auth/2fa/backup-codes
 * Por seguridad los codigos no se recuperan desde la API.
 */
router.get('/2fa/backup-codes', verificarToken, async (req, res) => {
    return res.status(410).json({
        success: false,
        message: 'Los codigos de respaldo no se pueden recuperar. Genere un nuevo conjunto desde la configuracion de 2FA.',
        code: 'BACKUP_CODES_NOT_RETRIEVABLE'
    });
});

module.exports = router;

