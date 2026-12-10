/**
 * ============================================
 *  Sistema de Gestion - BASE DE DATOS EN MEMORIA (DEMO)
 * ============================================
 * 
 * Simula MongoDB sin necesidad de instalarlo.
 * Los datos se pierden al reiniciar el servidor.
 */

class InMemoryDB {
    constructor() {
        this.databases = {};
        this.collections = {};
        this.initialized = false;
        this.initializeSampleData();
    }

    // Simular conexiÃ³n a MongoDB
    async connect() {
        console.log('âœ… Conectado a base de datos en memoria (DEMO)');
        this.initialized = true;
        return this;
    }

    // Simular desconexiÃ³n
    async disconnect() {
        console.log('ðŸ‘‹ Desconectado de base de datos');
        this.initialized = false;
    }

    // Crear colecciÃ³n
    createCollection(name) {
        if (!this.collections[name]) {
            this.collections[name] = [];
        }
        return this.collections[name];
    }

    // Obtener colecciÃ³n
    getCollection(name) {
        if (!this.collections[name]) {
            this.collections[name] = [];
        }
        return this.collections[name];
    }

    // Inicializar datos de demostraciÃ³n
    initializeSampleData() {
        // Crear colecciones vacÃ­as
        this.createCollection('usuarios');
        this.createCollection('trabajadores');
        this.createCollection('lugares');
        this.createCollection('asignaciones');
        this.createCollection('auditorias');

        // Datos de demostraciÃ³n
        const demoUser = {
            _id: '507f1f77bcf86cd799439011',
            nombre: 'Usuario Demo',
            username: 'demo',
            email: 'demo@prueba.com',
            password: '$2a$10$YourHashedPasswordHere', // bcrypt
            rol: 'jefe_general',
            area: 'AdministraciÃ³n',
            telefono: '3001234567',
            foto: '',
            estado: 'activo',
            emailVerificado: true,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const demoTrabajador = {
            _id: '507f1f77bcf86cd799439012',
            id_unico: 'T001',
            codigo_interno: 'EMP001',
            primer_nombre: 'Juan',
            segundo_nombre: 'Carlos',
            primer_apellido: 'PÃ©rez',
            segundo_apellido: 'GarcÃ­a',
            cedula: '1098765432',
            fecha_nacimiento: '1990-05-15',
            sexo: 'Hombre',
            edad: 34,
            foto: '',
            estado_civil: 'Casado/a',
            nacionalidad: 'Colombiana',
            lugar_nacimiento: 'Cartagena',
            celular: '3105555555',
            telefono_fijo: '',
            correo: 'juan.perez@prueba.com',
            correo_alternativo: '',
            direccion: 'Cra 50 # 34-20',
            barrio: 'Centro',
            ciudad: 'Cartagena',
            departamento: 'BolÃ­var',
            rol: 'Operario',
            turno: 'MaÃ±ana',
            lugar: 'Sede Principal',
            disponible: true,
            fecha_ingreso: new Date('2020-01-15'),
            fecha_retiro: null,
            tipo_contrato: 'Indefinido',
            salario_base: 1300000,
            salario_diario: 52000,
            cargo: 'Operario General',
            area: 'Operaciones',
            departamento_laboral: 'ProducciÃ³n',
            experiencia_laboral: [],
            habilidades: [],
            certificaciones: [],
            idiomas: [],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const demoLugar = {
            _id: '507f1f77bcf86cd799439013',
            id_unico: 'LOC001',
            nombre: 'Sede Principal',
            descripcion: 'Oficina principal de operaciones',
            direccion: 'Cra 50 # 34-20',
            ciudad: 'Cartagena',
            departamento: 'BolÃ­var',
            tipo_lugar: 'Oficina',
            capacidad: 50,
            contacto_nombre: 'Gerente de Sitio',
            contacto_telefono: '3105555555',
            contacto_email: 'sitio@prueba.com',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        this.collections.usuarios.push(demoUser);
        this.collections.trabajadores.push(demoTrabajador);
        this.collections.lugares.push(demoLugar);

        console.log('ðŸ“Š Datos de demostraciÃ³n cargados');
    }

    // MÃ©todo para simular Mongoose
    model(name, schema) {
        return new CollectionModel(name, this);
    }

    // Verificar estado
    isConnected() {
        return this.initialized;
    }
}

class CollectionModel {
    constructor(name, db) {
        this.name = name;
        this.db = db;
    }

    async findOne(query) {
        const collection = this.db.getCollection(this.name);
        return collection.find(doc => this.matchesQuery(doc, query)) || null;
    }

    async find(query = {}) {
        const collection = this.db.getCollection(this.name);
        if (Object.keys(query).length === 0) {
            return collection;
        }
        return collection.filter(doc => this.matchesQuery(doc, query));
    }

    async findById(id) {
        const collection = this.db.getCollection(this.name);
        return collection.find(doc => doc._id === id) || null;
    }

    async create(data) {
        const collection = this.db.getCollection(this.name);
        const doc = {
            _id: Math.random().toString(36).substr(2, 9),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        collection.push(doc);
        return doc;
    }

    async updateOne(query, update) {
        const collection = this.db.getCollection(this.name);
        const index = collection.findIndex(doc => this.matchesQuery(doc, query));
        if (index !== -1) {
            collection[index] = { ...collection[index], ...update, updatedAt: new Date() };
            return { modifiedCount: 1 };
        }
        return { modifiedCount: 0 };
    }

    async deleteOne(query) {
        const collection = this.db.getCollection(this.name);
        const index = collection.findIndex(doc => this.matchesQuery(doc, query));
        if (index !== -1) {
            collection.splice(index, 1);
            return { deletedCount: 1 };
        }
        return { deletedCount: 0 };
    }

    matchesQuery(doc, query) {
        return Object.keys(query).every(key => {
            if (typeof query[key] === 'object' && query[key] !== null) {
                return JSON.stringify(doc[key]) === JSON.stringify(query[key]);
            }
            return doc[key] === query[key];
        });
    }
}

// Singleton
const db = new InMemoryDB();

module.exports = db;

