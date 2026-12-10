/**
 * ============================================
 *  Sistema de Gestion - MIDDLEWARE DE AUDITORÃA
 * ============================================
 * MEJORA: Registra cada acciÃ³n en la base de datos
 * ============================================
 */

const Auditoria = require('../models/Auditoria');
const { getTenantId } = require('../services/tenantContext');

function sanitizeAuditValue(value, depth = 0) {
    if (depth > 5 || value == null) return value;
    if (Array.isArray(value)) return value.slice(0, 100).map(v => sanitizeAuditValue(v, depth + 1));
    if (typeof value !== 'object') return value;
    const out = {};
    for (const [key, val] of Object.entries(value)) {
        if (/password|token|secret|authorization|cookie|backupcode|refresh/i.test(key)) out[key] = '[REDACTED]';
        else out[key] = sanitizeAuditValue(val, depth + 1);
    }
    return out;
}

/**
 * Registrar acciÃ³n en auditorÃ­a
 */
const registrarAuditoria = async ({
    usuario,
    accion,
    entidad,
    entidad_id = null,
    entidad_nombre = null,
    descripcion = '',
    detalles = {},
    exitoso = true,
    mensaje_error = null,
    req = null
}) => {
    try {
        const auditoria = new Auditoria({
            tenantId: getTenantId() || usuario?.tenantId,
            usuario_id: usuario?._id,
            usuario_nombre: usuario?.nombre || 'Sistema',
            usuario_rol: usuario?.rol || 'sistema',
            accion,
            entidad,
            entidad_id: entidad_id?.toString(),
            entidad_nombre,
            descripcion,
            detalles: {
                antes: sanitizeAuditValue(detalles?.antes),
                despues: sanitizeAuditValue(detalles?.despues)
            },
            ip: req?.ip || req?.headers?.['x-forwarded-for'] || '0.0.0.0',
            user_agent: req?.headers?.['user-agent'] || '',
            exitoso,
            mensaje_error
        });

        await auditoria.save();
        return auditoria;
    } catch (error) {
        console.error('Error al registrar auditorÃ­a:', error);
    }
};

/**
 * Middleware para auditorÃ­a automÃ¡tica en rutas CRUD
 */
const auditoriaMiddleware = (accion, entidad) => {
    return async (req, res, next) => {
        const originalJson = res.json.bind(res);

        res.json = async function (body) {
            const exitoso = body?.success !== false && res.statusCode < 400;
            await registrarAuditoria({
                usuario: req.usuario,
                accion,
                entidad,
                entidad_id: req.params?.id || body?.data?._id,
                entidad_nombre: body?.data?.nombre || body?.data?.nombre_completo,
                descripcion: `${accion} en ${entidad}`,
                detalles: { antes: req.datosAnteriores || null, despues: body?.data || null },
                exitoso,
                mensaje_error: exitoso ? null : (body?.message || `HTTP ${res.statusCode}`),
                req
            });
            return originalJson(body);
        };

        next();
    };
};

module.exports = {
    registrarAuditoria,
    auditoriaMiddleware
};

