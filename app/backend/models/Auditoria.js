/**
 * ============================================
 *  Sistema de Gestion - MODELO: AUDITORÃA
 * ============================================
 * MEJORA: Registro completo de todas las acciones
 * ============================================
 */

const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const auditoriaSchema = new mongoose.Schema({
    // Usuario que realizÃ³ la acciÃ³n
    usuario_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario'
    },
    usuario_nombre: String,
    usuario_rol: String,

    // AcciÃ³n realizada
    accion: {
        type: String,
        required: true,
        enum: [
            'login', 'logout', 'crear', 'actualizar', 'eliminar',
            'asignar', 'desasignar', 'cambiar_password', 'exportar',
            'importar', 'ver_detalle', 'bloquear', 'desbloquear',
            'refresh_token', 'reset_password', 'recuperacion_password', 'finalizar_asignacion', 'cancelar_asignacion', 'generar_reporte', 'cambiar_configuracion', 'preparar_dian', 'enviar_dian', 'login_fallido', 'seguridad'
        ]
    },

    // Entidad afectada
    entidad: {
        type: String,
        required: true,
        enum: ['trabajador', 'usuario', 'lugar', 'asignacion', 'nomina', 'payroll_settings', 'reporte', 'dian_envelope', 'configuracion', 'sistema']
    },
    entidad_id: String,
    entidad_nombre: String,

    // Detalles del cambio
    descripcion: String,
    detalles: {
        antes: mongoose.Schema.Types.Mixed,
        despues: mongoose.Schema.Types.Mixed
    },

    // IP y agente
    ip: String,
    user_agent: String,

    // Resultado
    exitoso: {
        type: Boolean,
        default: true
    },
    mensaje_error: String
}, {
    timestamps: true,
    collection: 'auditoria'
});

// Ãndices
auditoriaSchema.index({ usuario_id: 1, createdAt: -1 });
auditoriaSchema.index({ accion: 1 });
auditoriaSchema.index({ entidad: 1, entidad_id: 1 });
auditoriaSchema.index({ createdAt: -1 });


// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
auditoriaSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Auditoria', auditoriaSchema);


