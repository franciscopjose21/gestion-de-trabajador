/**
 * ============================================
 *  Sistema de Gestion - MODELO: LUGAR (Centro de Trabajo)
 * ============================================
 */

const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const lugarSchema = new mongoose.Schema({
    id_unico: {
        type: String,
        required: true
    },
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    direccion: {
        type: String,
        required: true,
        trim: true
    },
    barrio: {
        type: String,
        trim: true
    },
    ciudad: {
        type: String,
        default: 'Cartagena'
    },
    // Coordenadas geogrÃ¡ficas
    lat: {
        type: Number,
        required: true
    },
    lng: {
        type: Number,
        required: true
    },
    // InformaciÃ³n adicional
    telefono: {
        type: String,
        default: ''
    },
    horario: { type: String, default: '' },
    descripcion: { type: String, default: '', trim: true },
    capacidad: { type: Number, min: 0, default: 0 },
    disponible: { type: Boolean, default: true },
    fotos: [{
        url: { type: String, required: true },
        descripcion: { type: String, default: '' },
        principal: { type: Boolean, default: false },
        subido_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
        fecha: { type: Date, default: Date.now }
    }],
    contactos: [{
        nombre: { type: String, required: true }, telefono: String, cargo: String, email: String, notas: String, fecha: { type: Date, default: Date.now }
    }],
    historial_cambios: [{
        campo: String, anterior: mongoose.Schema.Types.Mixed, nuevo: mongoose.Schema.Types.Mixed, usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }, motivo: String, fecha: { type: Date, default: Date.now }
    }],
    ultima_actualizacion: Date,
    deletedAt: Date,
    tipo: {
        type: String,
        enum: ['oficina', 'bodega', 'comercial', 'residencial', 'otro'],
        default: 'otro'
    },
    activo: {
        type: Boolean,
        default: true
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
    collection: 'lugares'
});


lugarSchema.virtual('direccion_completa').get(function () {
    return [this.direccion, this.barrio, this.ciudad].filter(Boolean).join(', ');
});
lugarSchema.virtual('horario_hoy').get(function () { return this.horario || ''; });
lugarSchema.virtual('esta_abierto').get(function () { return Boolean(this.activo && this.disponible); });

lugarSchema.methods.registrarCambio = function (campo, anterior, nuevo, usuario, motivo = 'Actualizacion') {
    if (!this.historial_cambios) this.historial_cambios = [];
    this.historial_cambios.push({ campo, anterior, nuevo, usuario_id: usuario?._id || usuario, motivo, fecha: new Date() });
};

lugarSchema.methods.agregarFoto = function (url, descripcion = '', principal = false, usuario) {
    if (!this.fotos) this.fotos = [];
    if (principal) this.fotos.forEach(f => { f.principal = false; });
    this.fotos.push({ url, descripcion, principal: principal || this.fotos.length === 0, subido_por: usuario?._id || usuario });
};

lugarSchema.methods.agregarContacto = function (nombre, telefono = '', cargo = '', email = '', notas = '') {
    if (!this.contactos) this.contactos = [];
    this.contactos.push({ nombre, telefono, cargo, email, notas });
};

lugarSchema.set('toJSON', { virtuals: true });
lugarSchema.set('toObject', { virtuals: true });

// Ãndices
lugarSchema.index({ tenantId: 1, id_unico: 1 }, { unique: true });
lugarSchema.index({ nombre: 1 });
lugarSchema.index({ barrio: 1 });
lugarSchema.index({ activo: 1 });


// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
lugarSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Lugar', lugarSchema);

