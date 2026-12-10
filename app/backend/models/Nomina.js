const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const nominaSchema = new mongoose.Schema({
    id_unico: { type: String, index: true },
    trabajador_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Trabajador', required: true },
    periodo: {
        year: { type: Number, required: true },
        mes: { type: Number, required: true, min: 1, max: 12 },
        fecha_inicio: { type: Date },
        fecha_fin: { type: Date },
        dias_laborados: { type: Number, default: 30, min: 1, max: 31 },
        fecha_pago: { type: Date }
    },
    devengado: {
        salario_base: { type: Number, default: 0 },
        auxilio_transporte: { type: Number, default: 0 },
        horas_extras: {
            diurnas: { type: Number, default: 0 },
            nocturnas: { type: Number, default: 0 },
            festivas: { type: Number, default: 0 },
            recargo_nocturno: { type: Number, default: 0 },
            valor_diurnas: { type: Number, default: 0 },
            valor_nocturnas: { type: Number, default: 0 },
            valor_festivas: { type: Number, default: 0 },
            valor_recargo_nocturno: { type: Number, default: 0 },
            total: { type: Number, default: 0 }
        },
        bonificaciones: [{
            concepto: { type: String },
            valor: { type: Number }
        }],
        comisiones: { type: Number, default: 0 },
        viaticos: { type: Number, default: 0 },
        otros_pagos: [{
            concepto: { type: String },
            valor: { type: Number }
        }],
        total_devengado: { type: Number, default: 0 }
    },
    deducciones: {
        salud_eps: { type: Number, default: 0 },
        pension_afp: { type: Number, default: 0 },
        fondo_solidaridad: { type: Number, default: 0 },
        retencion_fuente: { type: Number, default: 0 },
        embargos: { type: Number, default: 0 },
        prestamos: { type: Number, default: 0 },
        libranzas: { type: Number, default: 0 },
        salud_empleador: { type: Number, default: 0 },
        pension_empleador: { type: Number, default: 0 },
        arl: { type: Number, default: 0 },
        caja_compensacion: { type: Number, default: 0 },
        icbf: { type: Number, default: 0 },
        sena: { type: Number, default: 0 },
        total_parafiscales: { type: Number, default: 0 },
        otras_deducciones: [{
            concepto: { type: String },
            valor: { type: Number }
        }],
        total_deducciones: { type: Number, default: 0 }
    },
    prestaciones: {
        prima_servicios: { type: Number, default: 0 },
        cesantias: { type: Number, default: 0 },
        intereses_cesantias: { type: Number, default: 0 },
        vacaciones: { type: Number, default: 0 },
        total_prestaciones: { type: Number, default: 0 }
    },
    total_empleado: { type: Number, default: 0 },
    total_empleador: { type: Number, default: 0 },
    neto_pagar: { type: Number, default: 0 },
    estado: {
        type: String,
        enum: ['borrador', 'pendiente_aprobar', 'aprobada', 'rechazada', 'pagada', 'anulada'],
        default: 'borrador'
    },
    notas: { type: String },
    metodo_pago: {
        type: String,
        enum: ['transferencia', 'efectivo', 'cheque', 'nomina_electronica'],
        default: 'transferencia'
    },
    historial_estados: [{
        estado: { type: String },
        fecha: { type: Date, default: Date.now },
        usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
        usuario_nombre: { type: String },
        motivo: { type: String }
    }],
    creado_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    payrollSettingsId: { type: mongoose.Schema.Types.ObjectId, ref: 'PayrollSettings' },
    payrollSettingsVersion: { type: String, default: '' },
    payrollSettingsEffectiveFrom: { type: Date },
    activo: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

nominaSchema.virtual('periodo_nombre').get(function() {
    const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const mes = this.periodo?.mes;
    const year = this.periodo?.year;
    if (mes && year) return meses[mes-1] + ' de ' + year;
    return '';
});

nominaSchema.methods.cambiarEstado = function(nuevoEstado, usuario, motivo) {
    const transiciones = {
        'borrador': ['pendiente_aprobar'],
        'pendiente_aprobar': ['aprobada', 'rechazada'],
        'aprobada': ['pagada', 'anulada'],
        'rechazada': ['borrador'],
        'pagada': ['anulada'],
        'anulada': ['borrador']
    };

    if (!transiciones[this.estado]?.includes(nuevoEstado)) {
        throw new Error('No se puede cambiar de ' + this.estado + ' a ' + nuevoEstado);
    }

    this.estado = nuevoEstado;
    this.historial_estados.push({
        estado: nuevoEstado,
        fecha: new Date(),
        usuario_id: usuario?._id,
        usuario_nombre: usuario?.nombre || usuario?.email || 'Sistema',
        motivo: motivo || ''
    });
};

nominaSchema.statics.getStats = async function(year, mes) {
    const match = { activo: true };
    if (year) match['periodo.year'] = year;
    if (mes) match['periodo.mes'] = mes;

    const stats = await this.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                total_nominas: { $sum: 1 },
                total_devengado: { $sum: '$devengado.total_devengado' },
                total_deducciones: { $sum: '$deducciones.total_deducciones' },
                total_neto: { $sum: '$neto_pagar' },
                total_empleador: { $sum: '$total_empleador' },
                total_prestaciones: { $sum: '$prestaciones.total_prestaciones' },
                salario_promedio: { $avg: '$devengado.salario_base' },
                neto_promedio: { $avg: '$neto_pagar' }
            }
        }
    ]);

    if (stats.length > 0) return stats[0];
    return {
        total_nominas: 0,
        total_devengado: 0,
        total_deducciones: 0,
        total_neto: 0,
        total_empleador: 0,
        total_prestaciones: 0,
        salario_promedio: 0,
        neto_promedio: 0
    };
};

nominaSchema.statics.getStatsByMonth = async function(year) {
    const match = { activo: true };
    if (year) match['periodo.year'] = year;

    return this.aggregate([
        { $match: match },
        {
            $group: {
                _id: { mes: '$periodo.mes' },
                total: { $sum: '$neto_pagar' },
                cantidad: { $sum: 1 }
            }
        },
        { $sort: { '_id.mes': 1 } }
    ]);
};

nominaSchema.statics.getStatsByWorker = async function(year, mes, limit = 10) {
    const match = { activo: true };
    if (year) match['periodo.year'] = year;
    if (mes) match['periodo.mes'] = mes;

    return this.aggregate([
        { $match: match },
        {
            $group: {
                _id: '$trabajador_id',
                total_devengado: { $sum: '$devengado.total_devengado' },
                total_deducciones: { $sum: '$deducciones.total_deducciones' },
                neto_pagar: { $sum: '$neto_pagar' },
                total_empleador: { $sum: '$total_empleador' },
                cantidad: { $sum: 1 }
            }
        },
        { $sort: { neto_pagar: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: 'trabajadores',
                localField: '_id',
                foreignField: '_id',
                as: 'trabajador'
            }
        },
        { $unwind: { path: '$trabajador', preserveNullAndEmptyArrays: true } }
    ]);
};

nominaSchema.index({ tenantId: 1, id_unico: 1 }, { unique: true });
nominaSchema.index({ tenantId: 1, 'trabajador_id': 1, 'periodo.year': 1, 'periodo.mes': 1 }, { unique: true });
nominaSchema.index({ 'estado': 1, 'activo': 1 });
nominaSchema.index({ 'periodo.year': -1, 'periodo.mes': -1 });


// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
nominaSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Nomina', nominaSchema);
