/**
 * ============================================
 *  Sistema de Gestion - MODELO: ASIGNACIÃ“N
 * ============================================
 */

const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const asignacionSchema = new mongoose.Schema({
    id_unico: {
        type: String,
        required: true
    },
    // Trabajador asignado
    trabajador_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Trabajador',
        required: true
    },
    // Lugar de asignaciÃ³n
    lugar_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Lugar',
        required: true
    },
    // Fechas
    fecha_inicio: {
        type: Date,
        required: true
    },
    fecha_fin: {
        type: Date,
        required: true
    },
    // Detalles
    turno: {
        type: String,
        enum: ['MaÃ±ana', 'Tarde', 'Noche', 'Rotativo'],
        default: 'MaÃ±ana'
    },
    novedad: {
        type: String,
        default: 'AsignaciÃ³n normal'
    },
    motivo_cambio: { type: String, default: '' },
    prioridad: { type: String, enum: ['Baja', 'Media', 'Alta', 'Urgente'], default: 'Media' },
    fecha_real_fin: Date,
    historial_estados: [{
        estado: { type: String, required: true },
        fecha: { type: Date, default: Date.now },
        motivo: String,
        usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
        usuario_nombre: String
    }],
    comentarios: [{
        texto: { type: String, required: true, trim: true, maxlength: 2000 },
        tipo: { type: String, enum: ['general', 'observacion', 'alerta'], default: 'general' },
        usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
        fecha: { type: Date, default: Date.now }
    }],
    archivos_adjuntos: [{
        nombre: String, url: String, subido_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }, fecha: { type: Date, default: Date.now }
    }],
    notificacion_email: { type: Boolean, default: false },
    // Estado
    estado: {
        type: String,
        enum: ['activa', 'en_curso', 'completada', 'cancelada', 'pendiente'],
        default: 'activa'
    },
    // Notificaciones
    notificacion_enviada: {
        type: Boolean,
        default: false
    },
    notificacion_whatsapp: {
        type: Boolean,
        default: false
    },
    // Metadatos
    fecha_registro: {
        type: Date,
        default: Date.now
    },
    registrado_por: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario'
    }
}, {
    timestamps: true,
    collection: 'asignaciones'
});


// Metodos y virtuales usados por las rutas
asignacionSchema.virtual('duracion_dias').get(function () {
    if (!this.fecha_inicio || !this.fecha_fin) return 0;
    return Math.max(0, Math.ceil((new Date(this.fecha_fin) - new Date(this.fecha_inicio)) / 86400000));
});

asignacionSchema.virtual('dias_restantes').get(function () {
    if (!this.fecha_fin || ['completada', 'cancelada'].includes(this.estado)) return 0;
    return Math.max(0, Math.ceil((new Date(this.fecha_fin) - new Date()) / 86400000));
});

asignacionSchema.virtual('estado_tiempo').get(function () {
    if (this.estado === 'cancelada') return 'cancelada';
    if (this.estado === 'completada') return 'completada';
    if (this.estaVencida()) return 'vencida';
    return this.dias_restantes <= 3 ? 'por_vencer' : 'vigente';
});

asignacionSchema.methods.estaVencida = function () {
    return new Date(this.fecha_fin) < new Date() && !['completada', 'cancelada'].includes(this.estado);
};

asignacionSchema.methods.cambiarEstado = function (nuevoEstado, usuario, motivo = '') {
    const anterior = this.estado;
    this.estado = nuevoEstado;
    this.historial_estados.push({
        estado: nuevoEstado,
        fecha: new Date(),
        motivo,
        usuario_id: usuario?._id || usuario,
        usuario_nombre: usuario?.nombre || ''
    });
    return { anterior, nuevo: nuevoEstado };
};

asignacionSchema.methods.agregarComentario = function (texto, usuario, tipo = 'general') {
    this.comentarios.push({ texto, tipo, usuario_id: usuario?._id || usuario, fecha: new Date() });
};

asignacionSchema.set('toJSON', { virtuals: true });
asignacionSchema.set('toObject', { virtuals: true });

// Ãndices
asignacionSchema.index({ tenantId: 1, id_unico: 1 }, { unique: true });
asignacionSchema.index({ trabajador_id: 1, estado: 1 });
asignacionSchema.index({ lugar_id: 1 });
asignacionSchema.index({ fecha_inicio: 1, fecha_fin: 1 });
asignacionSchema.index({ estado: 1 });


// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
asignacionSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Asignacion', asignacionSchema);

