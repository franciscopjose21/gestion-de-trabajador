/**
 * ============================================
 *  Sistema de Gestion - MODELO: CONFIGURACIÓN DE NÓMINA
 * ============================================
 *  Configuración parametrizable de nómina colombiana.
 *  Tomado de Gestor-de-Trabajadores v10 y adaptado a v14.
 *  Permite: SMMLV, AuxTransporte, tabla retención,
 *  tasas sociales, multiplicadores HE.
 * ============================================
 */

const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const payrollSettingsSchema = new mongoose.Schema({
  minimumWage: { type: Number, default: 1300000 },
  transportAllowance: { type: Number, default: 162000 },
  uvt: { type: Number, default: 47065 },
  retentionTable: [{ min: Number, max: Number, rate: Number, subtract: { type: Number, default: 0 } }],
  wageTable: [{
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    rate: { type: Number, required: true }
  }],
  socialRates: {
    health: { type: Number, default: 0.04 },
    pension: { type: Number, default: 0.04 },
    caja: { type: Number, default: 0.04 },
    sena: { type: Number, default: 0.02 },
    icbf: { type: Number, default: 0.03 },
    arl: {
      1: { type: Number, default: 0.00522 },
      2: { type: Number, default: 0.01044 },
      3: { type: Number, default: 0.02436 },
      4: { type: Number, default: 0.04350 },
      5: { type: Number, default: 0.06960 }
    },
    salud_empleador: { type: Number, default: 0.085 },
    pension_empleador: { type: Number, default: 0.12 }
  },
  overtimeMultipliers: {
    diurnal: { type: Number, default: 1.25 },
    nocturnal: { type: Number, default: 1.75 },
    festive: { type: Number, default: 2.0 },
    recargo_nocturno: { type: Number, default: 1.35 }
  },
  complianceThreshold: { type: Number, default: 90 },
  nombre: { type: String, default: 'Configuración por defecto' },
  activo: { type: Boolean, default: true },
  creado_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  createdAt: { type: Date, default: Date.now },
  effectiveFrom: { type: Date, default: Date.now, index: true },
  effectiveTo: { type: Date, default: null },
  version: { type: String, default: '1.0' },
  source: { type: String, default: 'configuracion-interna' },
  regulatoryReference: { type: String, default: '' }
}, { timestamps: true });

// ============================================
// ÍNDICES
// ============================================
payrollSettingsSchema.index({ activo: 1, createdAt: -1 });

// ============================================
// MÉTODOS ESTÁTICOS
// ============================================

/**
 * Obtener la configuración activa más reciente
 * Si no existe, crear una por defecto
 */
payrollSettingsSchema.statics.getActive = async function(atDate = new Date()) {
  let settings = await this.findOne({ effectiveFrom: { $lte: atDate }, $or: [{ effectiveTo: null }, { effectiveTo: { $gt: atDate } }] }).sort({ effectiveFrom: -1, createdAt: -1 });
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

/**
 * Obtener el auxilio de transporte según SMMLV
 */
payrollSettingsSchema.methods.getTransportAllowance = function(salarioBase) {
  if (salarioBase <= this.minimumWage * 2) {
    return this.transportAllowance;
  }
  return 0;
};

/**
 * Obtener tarifa ARL según nivel de riesgo (1-5)
 */
payrollSettingsSchema.methods.getArlRate = function(riesgo) {
  const rates = this.socialRates.arl;
  return rates[riesgo] || rates[3] || 0.02436;
};

// ============================================
// EXPORTAR
// ============================================

// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
payrollSettingsSchema.plugin(tenantPlugin);

module.exports = mongoose.model('PayrollSettings', payrollSettingsSchema);
