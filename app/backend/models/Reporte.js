const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenantPlugin');

const reporteSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  descripcion: { type: String, default: '' },
  tipo: { type: String, required: true, trim: true },
  formato: { type: String, enum: ['pdf','excel','csv','json','html'], default: 'json' },
  parametros: { type: mongoose.Schema.Types.Mixed, default: {} },
  resultado: { type: mongoose.Schema.Types.Mixed, default: null },
  generado_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  fecha_generacion: { type: Date, default: Date.now },
  url_archivo: { type: String, default: '' },
  tamanio_archivo: { type: Number, default: 0 },
  veces_generado: { type: Number, default: 0 },
  es_template: { type: Boolean, default: false },
  favorito: { type: Boolean, default: false },
  etiquetas: [{ type: String, trim: true }],
  activo: { type: Boolean, default: true },
  deletedAt: Date,
  ultimo_acceso: Date,
  programacion: {
    activa: { type: Boolean, default: false },
    frecuencia: { type: String, default: '' },
    proxima_ejecucion: Date,
    email_destinatarios: [{ type: String, trim: true }]
  },
  historial_ejecuciones: [{
    exitosa: Boolean, mensaje: String, registros: Number, url_archivo: String, tamanio: Number, destinatarios: [String], fecha: { type: Date, default: Date.now }
  }]
}, { timestamps: true, collection: 'reportes' });

reporteSchema.index({ generado_por: 1, activo: 1, fecha_generacion: -1 });
reporteSchema.index({ 'programacion.activa': 1, 'programacion.proxima_ejecucion': 1 });

reporteSchema.methods.registrarEjecucion = function (exitosa, mensaje, registros = 0, url_archivo = '', tamanio = 0, destinatarios = []) {
  this.historial_ejecuciones.push({ exitosa, mensaje, registros, url_archivo, tamanio, destinatarios, fecha: new Date() });
  if (this.historial_ejecuciones.length > 100) this.historial_ejecuciones = this.historial_ejecuciones.slice(-100);
};

reporteSchema.methods.toggleFavorito = function () { this.favorito = !this.favorito; return this.favorito; };
reporteSchema.methods.getEstadisticas = function () {
  const ejecuciones = this.historial_ejecuciones || [];
  return { totalEjecuciones: ejecuciones.length, exitosas: ejecuciones.filter(e => e.exitosa).length, fallidas: ejecuciones.filter(e => !e.exitosa).length, ultimaEjecucion: ejecuciones.length ? ejecuciones[ejecuciones.length - 1].fecha : null };
};

reporteSchema.statics.getTemplates = function (tipo) {
  const filter = { activo: true, es_template: true };
  if (tipo) filter.tipo = tipo;
  return this.find(filter).sort({ nombre: 1 }).limit(100);
};
reporteSchema.statics.getStats = async function (usuarioId) {
  const [total, favoritos, programados, generados] = await Promise.all([
    this.countDocuments({ generado_por: usuarioId, activo: true }),
    this.countDocuments({ generado_por: usuarioId, activo: true, favorito: true }),
    this.countDocuments({ generado_por: usuarioId, activo: true, 'programacion.activa': true }),
    this.aggregate([{ $match: { generado_por: new mongoose.Types.ObjectId(usuarioId), activo: true } }, { $group: { _id: null, totalEjecuciones: { $sum: '$veces_generado' } } }])
  ]);
  return { total, favoritos, programados, totalEjecuciones: generados[0]?.totalEjecuciones || 0 };
};
reporteSchema.statics.getPendientesEjecucion = function () {
  return this.find({ activo: true, 'programacion.activa': true, $or: [{ 'programacion.proxima_ejecucion': { $lte: new Date() } }, { 'programacion.proxima_ejecucion': { $exists: false } }] }).limit(100);
};


// Aislamiento multiempresa: todas las consultas quedan limitadas al tenant de la sesion.
reporteSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Reporte', reporteSchema);
