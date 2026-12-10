/**
 * ============================================
 *  Sistema de Gestion - MODELO: TRABAJADOR MEJORADO
 * ============================================
 * MEJORA: Historial de cambios, documentos,
 *         contactos de emergencia, experiencia laboral,
 *         habilidades, certificaciones, evaluaciones
 * ============================================
 */

const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const trabajadorSchema = new mongoose.Schema({
    // ============================================
    // IDs Y DATOS BÃƒÆ’Ã†â€™Ãƒâ€šÃ‚ÂSICOS
    // ============================================
    id_unico: {
        type: String,
        required: true
    },
    codigo_interno: {
        type: String,
        sparse: true
    },

    // ============================================
    // DATOS PERSONALES
    // ============================================
    primer_nombre: { type: String, required: true, trim: true },
    segundo_nombre: { type: String, trim: true, default: '' },
    primer_apellido: { type: String, required: true, trim: true },
    segundo_apellido: { type: String, trim: true, default: '' },
    cedula: {
        type: String,
        required: true,
        trim: true
    },
    fecha_nacimiento: { type: String },
    sexo: {
        type: String,
        enum: ['Hombre', 'Mujer', 'Otro'],
        default: 'Hombre'
    },
    edad: { type: Number },
    foto: { type: String, default: '' },
    estado_civil: {
        type: String,
        enum: ['Soltero/a', 'Casado/a', 'Divorciado/a', 'Viudo/a', 'UniÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n libre'],
        default: 'Soltero/a'
    },
    nacionalidad: { type: String, default: 'Colombiana' },
    lugar_nacimiento: { type: String, default: '' },

    // ============================================
    // CONTACTO
    // ============================================
    celular: { type: String, required: true, trim: true },
    telefono_fijo: { type: String, default: '' },
    correo: { type: String, trim: true, lowercase: true },
    correo_alternativo: { type: String, trim: true, lowercase: true },
    direccion: { type: String, trim: true },
    barrio: { type: String, trim: true },
    ciudad: { type: String, default: 'Cartagena' },
    departamento: { type: String, default: 'BolÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­var' },

    // ============================================
    // CONTACTOS DE EMERGENCIA (NUEVO)
    // ============================================
    contactos_emergencia: [{
        nombre: { type: String, required: true },
        parentesco: { type: String, required: true },
        telefono: { type: String, required: true },
        telefono_alternativo: { type: String, default: '' },
        direccion: { type: String, default: '' }
    }],

    // ============================================
    // DATOS LABORALES
    // ============================================
    rol: {
        type: String,
        enum: ['Operario', 'Supervisor', 'Programador', 'Jefe de Area', 'Lider de Jefe', 'Administrativo'],
        default: 'Operario'
    },
    turno: {
        type: String,
        enum: ['MaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±ana', 'Tarde', 'Noche', 'Rotativo'],
        default: 'MaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â±ana'
    },
    lugar: { type: String, default: '' },
    disponible: { type: Boolean, default: true },
    fecha_ingreso: { type: Date, default: Date.now },
    fecha_retiro: { type: Date, default: null },
    tipo_contrato: {
        type: String,
        enum: ['Indefinido', 'Fijo', 'Obra', 'Temporal', 'Aprendizaje'],
        default: 'Indefinido'
    },
    salario_base: { type: Number, default: 0 },
    salario_diario: { type: Number, default: 0 },
    cargo: { type: String, default: '' },
    area: { type: String, default: '' },
    departamento_laboral: { type: String, default: '' },

    // ============================================
    // EXPERIENCIA LABORAL (NUEVO)
    // ============================================
    experiencia_laboral: [{
        empresa: { type: String, required: true },
        cargo: { type: String, required: true },
        fecha_inicio: { type: Date, required: true },
        fecha_fin: { type: Date, default: null },
        salario: { type: Number, default: 0 },
        descripcion: { type: String, default: '' },
        contacto_referencia: { type: String, default: '' },
        telefono_referencia: { type: String, default: '' }
    }],

    // ============================================
    // HABILIDADES Y CERTIFICACIONES (NUEVO)
    // ============================================
    habilidades: [{
        nombre: { type: String, required: true },
        nivel: {
            type: String,
            enum: ['BÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡sico', 'Intermedio', 'Avanzado', 'Experto'],
            default: 'Intermedio'
        },
        anios_experiencia: { type: Number, default: 0 },
    }],
    certificaciones: [{
        nombre: { type: String, required: true },
        entidad: { type: String, required: true },
        fecha_obtencion: { type: Date, required: true },
        fecha_expiracion: { type: Date, default: null },
        numero_identificacion: { type: String, default: '' },
        url_documento: { type: String, default: '' }
    }],
    idiomas: [{
        idioma: { type: String, required: true },
        nivel: {
            type: String,
            enum: ['BÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡sico', 'Intermedio', 'Avanzado', 'Nativo'],
            default: 'BÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡sico'
        }
    }],

    // ============================================
    // SALUD Y SEGURIDAD
    // ============================================
    arl: { type: String, default: '' },
    eps: { type: String, default: '' },
    tipo_sangre: { type: String, default: '' },
    alergias: { type: String, default: '' },
    enfermedades_preexistentes: { type: String, default: '' },
    medicamentos: { type: String, default: '' },
    peso: { type: Number, default: 0 },
    altura: { type: Number, default: 0 },
    talla_ropa: { type: String, default: '' },
    talla_calzado: { type: String, default: '' },

    // ============================================
    // DOCUMENTOS AVANZADOS (NUEVO)
    // ============================================
    documentos: [{
        nombre: { type: String, required: true },
        tipo: {
            type: String,
            enum: ['CÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â©dula', 'Libreta Militar', 'RUT', 'Certificado Laboral', 'Contrato',
                   'Diploma', 'CertificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n', 'Tarjeta Profesional', 'Otro'],
            default: 'Otro'
        },
        url: { type: String, required: true },
        fecha_subida: { type: Date, default: Date.now },
        fecha_expiracion: { type: Date, default: null },
        numero_identificacion: { type: String, default: '' },
        entidad_expide: { type: String, default: '' },
        notas: { type: String, default: '' }
    }],

    // ============================================
    // EVALUACIONES DE DESEMPEÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“O (NUEVO)
    // ============================================
    evaluaciones: [{
        fecha: { type: Date, default: Date.now },
        tipo: {
            type: String,
            enum: ['Inicial', 'Anual', 'Semestral', 'Trimestral', 'Extraordinaria'],
            default: 'Anual'
        },
        evaluador: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
        puntuacion: { type: Number, min: 0, max: 100, default: 0 },
        comentarios: { type: String, default: '' },
        areas_mejora: { type: String, default: '' },
        logros: { type: String, default: '' },
        recomendaciones: { type: String, default: '' },
        calificacion: {
            type: String,
            enum: ['Excelente', 'Bueno', 'Regular', 'Necesita Mejorar', 'Insatisfactorio'],
            default: 'Regular'
        }
    }],

    // ============================================
    // HISTORIAL DE CAMBIOS (NUEVO)
    // ============================================
    historial_cambios: [{
        campo: { type: String, required: true },
        valor_anterior: { type: mongoose.Schema.Types.Mixed },
        valor_nuevo: { type: mongoose.Schema.Types.Mixed },
        fecha: { type: Date, default: Date.now },
        usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
        usuario_nombre: { type: String, default: '' },
        motivo: { type: String, default: '' }
    }],

    // ============================================
    // ASIGNACIONES (Referencia)
    // ============================================
    asignaciones: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Asignacion'
    }],
    asignacion_actual: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Asignacion',
        default: null
    },

    // ============================================
    // METADATOS
    // ============================================
    activo: { type: Boolean, default: true },
    fecha_registro: { type: Date, default: Date.now },
    ultima_actualizacion: { type: Date, default: Date.now },
    registrado_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    notas_internas: { type: String, default: '' },
    deletedAt: { type: Date, default: null } // Soft delete
}, {
    timestamps: true,
    collection: 'trabajadores'
});

// ============================================
// VIRTUALES
// ============================================

/**
 * Nombre completo
 */
trabajadorSchema.virtual('nombre_completo').get(function () {
    let nombre = this.primer_nombre;
    if (this.segundo_nombre) nombre += ' ' + this.segundo_nombre;
    nombre += ' ' + this.primer_apellido;
    if (this.segundo_apellido) nombre += ' ' + this.segundo_apellido;
    return nombre.trim();
});

/**
 * Calcular edad automÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡tica
 */
trabajadorSchema.virtual('calcular_edad').get(function () {
    if (!this.fecha_nacimiento) return null;
    const partes = this.fecha_nacimiento.split('/');
    if (partes.length !== 3) return null;
    const hoy = new Date();
    const fechaNac = new Date(partes[2], partes[1] - 1, partes[0]);
    let edad = hoy.getFullYear() - fechaNac.getFullYear();
    const m = hoy.getMonth() - fechaNac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < fechaNac.getDate())) edad--;
    return edad;
});

/**
 * AntigÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¼edad en la empresa
 */
trabajadorSchema.virtual('antiguedad').get(function () {
    if (!this.fecha_ingreso) return null;
    const hoy = new Date();
    const ingreso = new Date(this.fecha_ingreso);
    const diff = hoy - ingreso;
    const years = Math.floor(diff / (1000 * 60 * 60 * 24 * 365));
    const months = Math.floor((diff % (1000 * 60 * 60 * 24 * 365)) / (1000 * 60 * 60 * 24 * 30));
    return { years, months };
});

/**
 * ÃƒÆ’Ã†â€™Ãƒâ€¦Ã‚Â¡ltima evaluaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n
 */
trabajadorSchema.virtual('ultima_evaluacion').get(function () {
    if (!this.evaluaciones || this.evaluaciones.length === 0) return null;
    return this.evaluaciones[this.evaluaciones.length - 1];
});

/**
 * Promedio de evaluaciones
 */
trabajadorSchema.virtual('promedio_evaluaciones').get(function () {
    if (!this.evaluaciones || this.evaluaciones.length === 0) return 0;
    const total = this.evaluaciones.reduce((sum, e) => sum + (e.puntuacion || 0), 0);
    return Math.round(total / this.evaluaciones.length);
});

// ============================================
// ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚ÂNDICES
// ============================================
trabajadorSchema.index({ tenantId: 1, id_unico: 1 }, { unique: true });
trabajadorSchema.index({ tenantId: 1, codigo_interno: 1 }, { unique: true, sparse: true });
trabajadorSchema.index({ tenantId: 1, cedula: 1 }, { unique: true });
trabajadorSchema.index({ activo: 1, disponible: 1 });
trabajadorSchema.index({ barrio: 1 });
trabajadorSchema.index({ rol: 1 });
trabajadorSchema.index({ 'contactos_emergencia.nombre': 1 });
trabajadorSchema.index({ habilidades: 1 });
trabajadorSchema.index({ certificaciones: 1 });
trabajadorSchema.index({ 'evaluaciones.fecha': -1 });
trabajadorSchema.index({ fecha_ingreso: -1 });

// ============================================
// HOOKS
// ============================================

/**
 * Actualizar antigÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¼edad y salario diario antes de guardar
 */
trabajadorSchema.pre('save', function (next) {
    this.ultima_actualizacion = new Date();
    if (this.fecha_nacimiento) {
        this.edad = this.calcular_edad;
    }
    if (this.salario_base && this.salario_base > 0) {
        this.salario_diario = Math.round((this.salario_base / 30) * 100) / 100;
    }
    next();
});

/**
 * Registrar cambio en historial antes de actualizar
 */
trabajadorSchema.pre('findOneAndUpdate', async function (next) {
    const update = this.getUpdate();
    const doc = await this.model.findOne(this.getQuery());
    if (doc && update) {
        // Registrar campos modificados
        const cambios = [];
        Object.keys(update).forEach(key => {
            if (key !== '$set') return;
            Object.keys(update[key]).forEach(field => {
                if (doc[field] !== update[key][field]) {
                    cambios.push({
                        campo: field,
                        valor_anterior: doc[field],
                        valor_nuevo: update[key][field],
                        fecha: new Date()
                    });
                }
            });
        });
        // El historial se agregarÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ en el controlador
        this._cambios = cambios;
    }
    next();
});

// ============================================
// MÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°TODOS
// ============================================

/**
 * Registrar cambio en historial
 */
trabajadorSchema.methods.registrarCambio = function (campo, valorAnterior, valorNuevo, usuario, motivo = '') {
    this.historial_cambios.push({
        campo,
        valor_anterior: valorAnterior,
        valor_nuevo: valorNuevo,
        fecha: new Date(),
        usuario_id: usuario?._id,
        usuario_nombre: usuario?.nombre || 'Sistema',
        motivo
    });
    this.ultima_actualizacion = new Date();
};

/**
 * Agregar documento
 */
trabajadorSchema.methods.agregarDocumento = function (nombre, tipo, url, entidadExpide = '', numero = '') {
    this.documentos.push({
        nombre,
        tipo,
        url,
        entidad_expide: entidadExpide,
        numero_identificacion: numero,
        fecha_subida: new Date()
    });
};

/**
 * Agregar evaluaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n
 */
trabajadorSchema.methods.agregarEvaluacion = function (evaluador, puntuacion, comentarios = '', tipo = 'Anual') {
    let calificacion = 'Regular';
    if (puntuacion >= 90) calificacion = 'Excelente';
    else if (puntuacion >= 75) calificacion = 'Bueno';
    else if (puntuacion >= 60) calificacion = 'Regular';
    else if (puntuacion >= 40) calificacion = 'Necesita Mejorar';
    else calificacion = 'Insatisfactorio';

    this.evaluaciones.push({
        fecha: new Date(),
        tipo,
        evaluador: evaluador?._id,
        puntuacion,
        comentarios,
        calificacion
    });
};

/**
 * Agregar experiencia laboral
 */
trabajadorSchema.methods.agregarExperiencia = function (empresa, cargo, fechaInicio, fechaFin = null, descripcion = '') {
    this.experiencia_laboral.push({
        empresa,
        cargo,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        descripcion
    });
};

/**
 * Agregar habilidad
 */
trabajadorSchema.methods.agregarHabilidad = function (nombre, nivel = 'Intermedio', anios = 0) {
    this.habilidades.push({
        nombre,
        nivel,
        anios_experiencia: anios
    });
};

/**
 * Agregar certificaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n
 */
trabajadorSchema.methods.agregarCertificacion = function (nombre, entidad, fechaObtencion, fechaExpiracion = null) {
    this.certificaciones.push({
        nombre,
        entidad,
        fecha_obtencion: fechaObtencion,
        fecha_expiracion: fechaExpiracion
    });
};

/**
 * Agregar contacto de emergencia
 */
trabajadorSchema.methods.agregarContactoEmergencia = function (nombre, parentesco, telefono) {
    this.contactos_emergencia.push({
        nombre,
        parentesco,
        telefono
    });
};

/**
 * Verificar si el trabajador estÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ disponible para asignaciÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³n
 */
trabajadorSchema.methods.estaDisponible = function () {
    return this.activo && this.disponible && !this.asignacion_actual;
};

/**
 * Asignar trabajador (actualizar estado)
 */
trabajadorSchema.methods.asignar = function (asignacionId) {
    this.disponible = false;
    this.asignacion_actual = asignacionId;
};

/**
 * Liberar trabajador
 */
trabajadorSchema.methods.liberar = function () {
    this.disponible = true;
    this.asignacion_actual = null;
};

// ============================================
// QUERIES ESTÃƒÆ’Ã†â€™Ãƒâ€šÃ‚ÂTICAS
// ============================================

/**
 * Obtener trabajadores disponibles
 */
trabajadorSchema.statics.getDisponibles = function () {
    return this.find({ activo: true, disponible: true });
};

/**
 * Obtener trabajadores por rol
 */
trabajadorSchema.statics.getByRol = function (rol) {
    return this.find({ activo: true, rol });
};

/**
 * Obtener estadÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­sticas de trabajadores
 */
trabajadorSchema.statics.getStats = async function () {
    const [total, activos, porRol, porTurno, porBarrio, disponibles] = await Promise.all([
        this.countDocuments(),
        this.countDocuments({ activo: true }),
        this.aggregate([
            { $match: { activo: true } },
            { $group: { _id: '$rol', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]),
        this.aggregate([
            { $match: { activo: true } },
            { $group: { _id: '$turno', count: { $sum: 1 } } }
        ]),
        this.aggregate([
            { $match: { activo: true } },
            { $group: { _id: '$barrio', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]),
        this.countDocuments({ disponible: true, activo: true })
    ]);

    // Calcular antigÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¼edad promedio
    const antiguedad = await this.aggregate([
        { $match: { activo: true } },
        { $project: { 
            antiguedad: { 
                $divide: [
                    { $subtract: [new Date(), '$fecha_ingreso'] },
                    365 * 24 * 60 * 60 * 1000
                ]
            }
        }},
        { $group: { _id: null, promedio: { $avg: '$antiguedad' } } }
    ]);

    // Promedio de evaluaciones
    const promedioEval = await this.aggregate([
        { $match: { activo: true } },
        { $unwind: '$evaluaciones' },
        { $group: { _id: null, promedio: { $avg: '$evaluaciones.puntuacion' } } }
    ]);

    return {
        total,
        activos,
        inactivos: total - activos,
        disponibles,
        asignados: activos - disponibles,
        porRol,
        porTurno,
        porBarrio,
        antiguedadPromedio: antiguedad[0]?.promedio || 0,
        promedioEvaluaciones: promedioEval[0]?.promedio || 0
    };
};

// ============================================
// CONFIGURACIÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œN DE VIRTUALES EN JSON
// ============================================
trabajadorSchema.set('toJSON', { virtuals: true });
trabajadorSchema.set('toObject', { virtuals: true });

// ============================================
// EXPORTAR
// ============================================

// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
trabajadorSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Trabajador', trabajadorSchema);