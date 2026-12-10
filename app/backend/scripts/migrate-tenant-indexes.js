require('dotenv').config();
const mongoose = require('mongoose');
const config = require('../config/config');
const models = {
  Trabajador: require('../models/Trabajador'),
  Lugar: require('../models/Lugar'),
  Asignacion: require('../models/Asignacion'),
  Nomina: require('../models/Nomina')
};

const oldIndexes = {
  Trabajador: ['id_unico_1', 'codigo_interno_1', 'cedula_1'],
  Lugar: ['id_unico_1'],
  Asignacion: ['id_unico_1'],
  Nomina: ['id_unico_1', 'trabajador_id_1_periodo.year_1_periodo.mes_1']
};

(async () => {
  await mongoose.connect(config.mongodb.uri, config.mongodb.options);
  for (const [name, Model] of Object.entries(models)) {
    const collection = Model.collection;
    const indexes = await collection.indexes();
    for (const indexName of oldIndexes[name]) {
      if (indexes.some(i => i.name === indexName)) {
        try { await collection.dropIndex(indexName); console.log(`${name}: eliminado ${indexName}`); }
        catch (err) { if (err.codeName !== 'IndexNotFound') throw err; }
      }
    }
    await Model.syncIndexes();
    console.log(`${name}: índices tenant sincronizados`);
  }
  await mongoose.disconnect();
  console.log('Migración de índices multiempresa completada.');
})().catch(async err => {
  console.error('Error migrando índices multiempresa:', err);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
