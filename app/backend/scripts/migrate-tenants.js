require('dotenv').config();
const mongoose = require('mongoose');
const config = require('../config/config');
const Tenant = require('../models/Tenant');
const Usuario = require('../models/Usuario');
const Trabajador = require('../models/Trabajador');
const Lugar = require('../models/Lugar');
const Asignacion = require('../models/Asignacion');
const Nomina = require('../models/Nomina');
const Auditoria = require('../models/Auditoria');
const Reporte = require('../models/Reporte');
const PayrollSettings = require('../models/PayrollSettings');
(async () => {
  await mongoose.connect(config.mongodb.uri, config.mongodb.options);
  const slug = process.env.DEFAULT_TENANT_SLUG || 'empresa-principal';
  let tenant = await Tenant.findOne({ slug });
  if (!tenant) tenant = await Tenant.create({ nombre: process.env.DEFAULT_TENANT_NAME || 'Empresa Principal', slug, tenantId: process.env.DEFAULT_TENANT_ID || new mongoose.Types.ObjectId().toString() });
  if (!tenant.tenantId) { tenant.tenantId = process.env.DEFAULT_TENANT_ID || tenant._id.toString(); await tenant.save(); }
  const id = tenant.tenantId;
  for (const Model of [Usuario, Trabajador, Lugar, Asignacion, Nomina, Auditoria, Reporte, PayrollSettings]) {
    const result = await Model.updateMany({ tenantId: { $exists: false } }, { $set: { tenantId: id } });
    console.log(`${Model.modelName}: ${result.modifiedCount} documentos asignados a ${id}`);
  }
  await mongoose.disconnect();
  console.log(`Migracion completada. Tenant: ${id}`);
})().catch(async err => { console.error(err); try { await mongoose.disconnect(); } catch (_) {} process.exit(1); });
