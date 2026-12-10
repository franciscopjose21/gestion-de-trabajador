const mongoose = require('mongoose');
const tenantSchema = new mongoose.Schema({
    tenantId: { type: String, required: true, unique: true, index: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    estado: { type: String, enum: ['activo','suspendido'], default: 'activo' },
    creado_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }
}, { timestamps: true, collection: 'tenants' });
tenantSchema.index({ slug: 1 }, { unique: true });
module.exports = mongoose.model('Tenant', tenantSchema);
