/**
 * ============================================
 *  Sistema de Gestion - MODELOS (Ãndice Mejorado)
 * ============================================
 * MEJORA: ExportaciÃ³n centralizada de modelos
 *         + Registro automÃ¡tico
 *         + ConexiÃ³n integrada
 *         + MÃ©todos de utilidad
 *         + GestiÃ³n de Ã­ndices
 *         + FunciÃ³n para limpiar colecciones
 * ============================================
 */

const mongoose = require('mongoose');

// ============================================
// IMPORTAR MODELOS
// ============================================
const Trabajador = require('./Trabajador');
const Usuario = require('./Usuario');
const Lugar = require('./Lugar');
const Asignacion = require('./Asignacion');
const Auditoria = require('./Auditoria');
const Reporte = require('./Reporte');
const Tenant = require('./Tenant');

// ============================================
// EXPORTAR MODELOS
// ============================================
const models = {
    Trabajador,
    Usuario,
    Lugar,
    Asignacion,
    Auditoria,
    Reporte,
    Tenant
};

// ============================================
// FUNCIÃ“N: Obtener todos los nombres de modelos
// ============================================
models.getModelNames = function() {
    return Object.keys(this).filter(key => 
        typeof this[key] === 'function' && 
        this[key].prototype instanceof mongoose.Model
    );
};

// ============================================
// FUNCIÃ“N: Obtener modelo por nombre
// ============================================
models.getModel = function(name) {
    const model = this[name];
    if (!model || !(model.prototype instanceof mongoose.Model)) {
        throw new Error(`Modelo "${name}" no encontrado`);
    }
    return model;
};

// ============================================
// FUNCIÃ“N: Conectar a MongoDB
// ============================================
models.connect = async function(uri, options = {}) {
    try {
        const defaultOptions = {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            serverSelectionTimeoutMS: 5000,
            heartbeatFrequencyMS: 10000
        };

        await mongoose.connect(uri, { ...defaultOptions, ...options });
        console.log('âœ… Modelos conectados a MongoDB');
        return mongoose.connection;
    } catch (error) {
        console.error('âŒ Error conectando modelos a MongoDB:', error.message);
        throw error;
    }
};

// ============================================
// FUNCIÃ“N: Desconectar de MongoDB
// ============================================
models.disconnect = async function() {
    try {
        await mongoose.disconnect();
        console.log('âœ… Modelos desconectados de MongoDB');
    } catch (error) {
        console.error('âŒ Error desconectando modelos:', error.message);
        throw error;
    }
};

// ============================================
// FUNCIÃ“N: Crear Ã­ndices en todas las colecciones
// ============================================
models.createIndexes = async function() {
    const results = {};
    const modelNames = this.getModelNames();

    for (const name of modelNames) {
        try {
            const model = this[name];
            const indexes = await model.createIndexes();
            results[name] = { success: true, count: indexes?.length || 0 };
            console.log(`âœ… Ãndices creados para ${name}: ${indexes?.length || 0}`);
        } catch (error) {
            results[name] = { success: false, error: error.message };
            console.error(`âŒ Error creando Ã­ndices para ${name}:`, error.message);
        }
    }

    return results;
};

// ============================================
// FUNCIÃ“N: Limpiar todas las colecciones
// ============================================
models.clearAll = async function(options = {}) {
    const { confirm = false, collections = null, confirmationToken = '' } = options;
    if (process.env.NODE_ENV === 'production') {
        throw new Error('clearAll está deshabilitado en producción');
    }
    if (!confirm || confirmationToken !== 'Gestor-de-Trabajadores_CLEARALL_V16') {
        throw new Error('Debe confirmar la acción con confirm: true y confirmationToken válido');
    }

    const collectionsToClear = collections || this.getModelNames();
    const results = {};

    for (const name of collectionsToClear) {
        try {
            const model = this[name];
            if (!model) continue;
            const deleted = await model.deleteMany({});
            results[name] = { success: true, deleted: deleted.deletedCount };
            console.log(`âœ… ${name}: ${deleted.deletedCount} documentos eliminados`);
        } catch (error) {
            results[name] = { success: false, error: error.message };
            console.error(`âŒ Error limpiando ${name}:`, error.message);
        }
    }

    return results;
};

// ============================================
// FUNCIÃ“N: Obtener estadÃ­sticas de las colecciones
// ============================================
models.getStats = async function() {
    const results = {};
    const modelNames = this.getModelNames();

    for (const name of modelNames) {
        try {
            const model = this[name];
            const count = await model.countDocuments();
            const collection = mongoose.connection.collection(name.toLowerCase() + 's');
            let stats = null;
            
            try {
                stats = await collection.stats();
            } catch (e) {
                // Ignorar si no se pueden obtener estadÃ­sticas
            }

            results[name] = {
                count,
                exists: true,
                stats: stats ? {
                    size: stats.size,
                    avgObjSize: stats.avgObjSize,
                    storageSize: stats.storageSize,
                    indexes: stats.nindexes
                } : null
            };
        } catch (error) {
            results[name] = {
                count: 0,
                exists: false,
                error: error.message
            };
        }
    }

    return results;
};

// ============================================
// FUNCIÃ“N: Obtener conexiÃ³n de Mongoose
// ============================================
models.getConnection = function() {
    return mongoose.connection;
};

// ============================================
// FUNCIÃ“N: Verificar estado de la conexiÃ³n
// ============================================
models.isConnected = function() {
    return mongoose.connection.readyState === 1;
};

// ============================================
// FUNCIÃ“N: Obtener estado de la conexiÃ³n (legible)
// ============================================
models.getConnectionState = function() {
    const states = {
        0: 'disconnected',
        1: 'connected',
        2: 'connecting',
        3: 'disconnecting',
        4: 'uninitialized'
    };
    return states[mongoose.connection.readyState] || 'unknown';
};

// ============================================
// FUNCIÃ“N: Buscar en todos los modelos
// ============================================
models.searchAll = async function(query, fields = null, limit = 10) {
    const results = {};
    const modelNames = this.getModelNames();

    for (const name of modelNames) {
        try {
            const model = this[name];
            const searchFields = fields || Object.keys(model.schema.paths)
                .filter(f => !['_id', '__v', 'createdAt', 'updatedAt'].includes(f))
                .slice(0, 5);

            const searchQuery = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: query, $options: 'i' }
                }))
            };

            const data = await model.find(searchQuery).limit(limit);
            if (data.length > 0) {
                results[name] = data;
            }
        } catch (error) {
            // Ignorar errores de bÃºsqueda en modelos especÃ­ficos
        }
    }

    return results;
};

// ============================================
// FUNCIÃ“N: Obtener relaciones entre modelos
// ============================================
models.getRelations = function() {
    const relations = {};
    const modelNames = this.getModelNames();

    for (const name of modelNames) {
        const model = this[name];
        const schema = model.schema;
        const refs = [];
        const paths = schema.paths;

        for (const [path, schemaType] of Object.entries(paths)) {
            if (schemaType.options && schemaType.options.ref) {
                refs.push({
                    path,
                    ref: schemaType.options.ref,
                    type: schemaType.instance
                });
            }
        }

        relations[name] = refs;
    }

    return relations;
};

// ============================================
// FUNCIÃ“N: Obtener esquemas en formato JSON
// ============================================
models.getSchemas = function() {
    const schemas = {};
    const modelNames = this.getModelNames();

    for (const name of modelNames) {
        const model = this[name];
        const schema = model.schema;
        const paths = schema.paths;
        const schemaObj = {};

        for (const [path, schemaType] of Object.entries(paths)) {
            schemaObj[path] = {
                type: schemaType.instance,
                required: schemaType.isRequired || false,
                enum: schemaType.enumValues || null,
                default: schemaType.defaultValue || null,
                ref: schemaType.options?.ref || null
            };
        }

        schemas[name] = schemaObj;
    }

    return schemas;
};

// ============================================
// FUNCIÃ“N: Ejecutar transacciÃ³n
// ============================================
models.transaction = async function(callback) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const result = await callback(session);
        await session.commitTransaction();
        session.endSession();
        return result;
    } catch (error) {
        await session.abortTransaction();
        session.endSession();
        throw error;
    }
};

// ============================================
// FUNCIÃ“N: Obtener modelo con poblaciÃ³n automÃ¡tica
// ============================================
models.populateAll = async function(modelName, documents, maxDepth = 2) {
    const model = this[modelName];
    if (!model) throw new Error(`Modelo "${modelName}" no encontrado`);

    const schema = model.schema;
    const paths = schema.paths;
    const populatePaths = [];

    for (const [path, schemaType] of Object.entries(paths)) {
        if (schemaType.options && schemaType.options.ref) {
            populatePaths.push(path);
        }
    }

    let result = documents;
    for (const path of populatePaths) {
        result = await model.populate(result, { path });
    }

    return result;
};

// ============================================
// EXPORTAR
// ============================================
module.exports = models;

