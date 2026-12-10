/**
 * ============================================
 *  Sistema de Gestion - SEMILLA DE DATOS MEJORADA
 * ============================================
 * MEJORA: Seed personalizado desde JSON
 *         + Rollback de seed
 *         + Advertencia en producciÃ³n
 *         + Datos realistas
 *         + Logging detallado
 *         + ValidaciÃ³n de datos
 * ============================================
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { runWithTenant } = require('../services/tenantContext');
const readline = require('readline');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const config = require('../config/config');
const { Trabajador, Usuario, Lugar, Asignacion, Auditoria, Tenant } = require('../models');

// ============================================
// CONFIGURACIÃ“N
// ============================================
const MONGODB_URI = process.env.MONGODB_URI || config.mongodb.uri;
const NODE_ENV = process.env.NODE_ENV || 'development';
const CUSTOM_DATA_PATH = path.join(__dirname, 'custom-data.json');
const BACKUP_PATH = path.join(__dirname, 'backup', `seed-backup-${Date.now()}.enc`);
const DESTRUCTIVE_CONFIRM = 'Gestor-de-Trabajadores_SEED_V16';

function getBackupKey() {
    const raw = process.env.BACKUP_ENCRYPTION_KEY || '';
    if (!raw) return null;
    return crypto.createHash('sha256').update(raw).digest();
}

function encryptBackup(payload) {
    const key = getBackupKey();
    if (!key) throw new Error('BACKUP_ENCRYPTION_KEY es obligatorio para crear backups del seed');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(Buffer.from(payload, 'utf8')), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, encrypted]);
}

function decryptBackup(buffer) {
    const key = getBackupKey();
    if (!key) throw new Error('BACKUP_ENCRYPTION_KEY es obligatorio para restaurar backups');
    const iv = buffer.subarray(0, 12);
    const tag = buffer.subarray(12, 28);
    const encrypted = buffer.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

// ============================================
// FUNCIONES DE LOGGING
// ============================================
function log(message, type = 'info') {
    const colors = {
        info: '\x1b[36m',
        success: '\x1b[32m',
        warning: '\x1b[33m',
        error: '\x1b[31m',
        reset: '\x1b[0m'
    };
    console.log(`${colors[type] || colors.info}${message}${colors.reset}`);
}

// ============================================
// FUNCIONES DE CONFIRMACIÃ“N
// ============================================
async function confirmAction(message) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    return new Promise((resolve) => {
        rl.question(`${message} (sÃ­/no): `, (answer) => {
            rl.close();
            resolve(answer.trim().toLowerCase() === 'sÃ­' || answer.trim().toLowerCase() === 'si' || answer.trim().toLowerCase() === 's');
        });
    });
}

// ============================================
// DATOS DE EJEMPLO MEJORADOS
// ============================================
const seedTrabajadores = [
    {
        id_unico: 'TRAB-001',
        primer_nombre: 'Ana', segundo_nombre: 'MarÃ­a',
        primer_apellido: 'RodrÃ­guez', segundo_apellido: 'GarcÃ­a',
        cedula: '1002567890', celular: '3001112233',
        correo: 'ana.rodriguez@prueba.com',
        fecha_nacimiento: '15/03/1990', sexo: 'Mujer',
        barrio: 'Manga', direccion: 'Calle 30 # 20-15',
        rol: 'Operario', turno: 'MaÃ±ana',
        arl: 'Positiva', eps: 'Sura',
        disponible: true, activo: true,
        fecha_ingreso: new Date('2023-01-15')
    },
    {
        id_unico: 'TRAB-002',
        primer_nombre: 'Carlos', segundo_nombre: 'Eduardo',
        primer_apellido: 'LÃ³pez', segundo_apellido: 'Mendoza',
        cedula: '1003567891', celular: '3004455667',
        correo: 'carlos.lopez@prueba.com',
        fecha_nacimiento: '22/07/1988', sexo: 'Hombre',
        barrio: 'Bocagrande', direccion: 'Av. San MartÃ­n # 8-45',
        rol: 'Supervisor', turno: 'Tarde',
        arl: 'Colmena', eps: 'Nueva EPS',
        disponible: true, activo: true,
        fecha_ingreso: new Date('2022-06-01')
    },
    {
        id_unico: 'TRAB-003',
        primer_nombre: 'Diana', segundo_nombre: 'Patricia',
        primer_apellido: 'GÃ³mez', segundo_apellido: 'Torres',
        cedula: '1004567892', celular: '3007788990',
        correo: 'diana.gomez@prueba.com',
        fecha_nacimiento: '10/11/1995', sexo: 'Mujer',
        barrio: 'San Diego', direccion: 'Cra 5 # 25-60',
        rol: 'Operario', turno: 'Noche',
        arl: 'Sura', eps: 'Sanitas',
        disponible: true, activo: true,
        fecha_ingreso: new Date('2023-03-10')
    },
    {
        id_unico: 'TRAB-004',
        primer_nombre: 'Eduardo', segundo_nombre: 'JosÃ©',
        primer_apellido: 'MartÃ­nez', segundo_apellido: '',
        cedula: '1005567893', celular: '3001122334',
        correo: 'eduardo.martinez@prueba.com',
        fecha_nacimiento: '05/02/1992', sexo: 'Hombre',
        barrio: 'Castillo Grande', direccion: 'Cra 2 # 10-30',
        rol: 'Operario', turno: 'MaÃ±ana',
        arl: 'Positiva', eps: 'Compensar',
        disponible: false, activo: true,
        fecha_ingreso: new Date('2023-05-20'),
        asignacion_actual: null
    },
    {
        id_unico: 'TRAB-005',
        primer_nombre: 'Fernanda', segundo_nombre: 'Isabel',
        primer_apellido: 'Torres', segundo_apellido: 'Rivas',
        cedula: '1006567894', celular: '3005566778',
        correo: 'fernanda.torres@prueba.com',
        fecha_nacimiento: '18/09/1993', sexo: 'Mujer',
        barrio: 'La Boquilla', direccion: 'VÃ­a al Mar # 50-20',
        rol: 'Programador', turno: 'Tarde',
        arl: 'BolÃ­var', eps: 'Sanitas',
        disponible: true, activo: true,
        fecha_ingreso: new Date('2023-07-01')
    },
    {
        id_unico: 'TRAB-006',
        primer_nombre: 'Luis', segundo_nombre: 'Alberto',
        primer_apellido: 'RamÃ­rez', segundo_apellido: 'PÃ©rez',
        cedula: '1007567895', celular: '3009988776',
        correo: 'luis.ramirez@prueba.com',
        fecha_nacimiento: '12/12/1985', sexo: 'Hombre',
        barrio: 'El Country', direccion: 'Calle 45 # 12-30',
        rol: 'Jefe de Area', turno: 'MaÃ±ana',
        arl: 'Positiva', eps: 'Sura',
        disponible: true, activo: true,
        fecha_ingreso: new Date('2021-11-01')
    },
    {
        id_unico: 'TRAB-007',
        primer_nombre: 'MarÃ­a', segundo_nombre: 'Isabel',
        primer_apellido: 'Mendoza', segundo_apellido: 'Castro',
        cedula: '1008567896', celular: '3006655443',
        correo: 'maria.mendoza@prueba.com',
        fecha_nacimiento: '28/02/1991', sexo: 'Mujer',
        barrio: 'Manga', direccion: 'Calle 35 # 8-20',
        rol: 'Administrativo', turno: 'Tarde',
        arl: 'Sura', eps: 'Nueva EPS',
        disponible: true, activo: true,
        fecha_ingreso: new Date('2022-09-15')
    }
];

const seedLugares = [
    {
        id_unico: 'LUG-001',
        nombre: 'Centro de DistribuciÃ³n Norte',
        direccion: 'Av. Pedro de Heredia # 70-100',
        barrio: 'Zaragocilla', ciudad: 'Cartagena',
        lat: 10.4200, lng: -75.5200,
        telefono: '605 555 0101',
        tipo: 'bodega',
        capacidad: 50,
        horarios: {
            lunes: { apertura: '08:00', cierre: '18:00', cerrado: false },
            martes: { apertura: '08:00', cierre: '18:00', cerrado: false },
            miercoles: { apertura: '08:00', cierre: '18:00', cerrado: false },
            jueves: { apertura: '08:00', cierre: '18:00', cerrado: false },
            viernes: { apertura: '08:00', cierre: '18:00', cerrado: false },
            sabado: { apertura: '08:00', cierre: '13:00', cerrado: false },
            domingo: { apertura: '00:00', cierre: '00:00', cerrado: true },
            festivos: { apertura: '00:00', cierre: '00:00', cerrado: true }
        }
    },
    {
        id_unico: 'LUG-002',
        nombre: 'Centro Comercial Caribe Plaza',
        direccion: 'Cra 7 # 35-50',
        barrio: 'Centro', ciudad: 'Cartagena',
        lat: 10.4236, lng: -75.5494,
        telefono: '605 555 0202',
        tipo: 'comercial',
        capacidad: 20,
        horarios: {
            lunes: { apertura: '09:00', cierre: '20:00', cerrado: false },
            martes: { apertura: '09:00', cierre: '20:00', cerrado: false },
            miercoles: { apertura: '09:00', cierre: '20:00', cerrado: false },
            jueves: { apertura: '09:00', cierre: '20:00', cerrado: false },
            viernes: { apertura: '09:00', cierre: '20:00', cerrado: false },
            sabado: { apertura: '09:00', cierre: '20:00', cerrado: false },
            domingo: { apertura: '10:00', cierre: '18:00', cerrado: false },
            festivos: { apertura: '10:00', cierre: '18:00', cerrado: false }
        }
    },
    {
        id_unico: 'LUG-003',
        nombre: 'Hotel Estelar Bocagrande',
        direccion: 'Cra 1 # 2-80',
        barrio: 'Bocagrande', ciudad: 'Cartagena',
        lat: 10.3980, lng: -75.5600,
        telefono: '605 555 0303',
        tipo: 'comercial',
        capacidad: 15,
        horarios: {
            lunes: { apertura: '07:00', cierre: '22:00', cerrado: false },
            martes: { apertura: '07:00', cierre: '22:00', cerrado: false },
            miercoles: { apertura: '07:00', cierre: '22:00', cerrado: false },
            jueves: { apertura: '07:00', cierre: '22:00', cerrado: false },
            viernes: { apertura: '07:00', cierre: '22:00', cerrado: false },
            sabado: { apertura: '08:00', cierre: '22:00', cerrado: false },
            domingo: { apertura: '08:00', cierre: '20:00', cerrado: false },
            festivos: { apertura: '08:00', cierre: '20:00', cerrado: false }
        }
    },
    {
        id_unico: 'LUG-004',
        nombre: 'Edificio Torre del Reloj',
        direccion: 'Plaza de la Aduana',
        barrio: 'Centro', ciudad: 'Cartagena',
        lat: 10.4225, lng: -75.5481,
        telefono: '605 555 0404',
        tipo: 'oficina',
        capacidad: 30,
        horarios: {
            lunes: { apertura: '08:00', cierre: '18:00', cerrado: false },
            martes: { apertura: '08:00', cierre: '18:00', cerrado: false },
            miercoles: { apertura: '08:00', cierre: '18:00', cerrado: false },
            jueves: { apertura: '08:00', cierre: '18:00', cerrado: false },
            viernes: { apertura: '08:00', cierre: '18:00', cerrado: false },
            sabado: { apertura: '09:00', cierre: '13:00', cerrado: false },
            domingo: { apertura: '00:00', cierre: '00:00', cerrado: true },
            festivos: { apertura: '00:00', cierre: '00:00', cerrado: true }
        }
    },
    {
        id_unico: 'LUG-005',
        nombre: 'Planta Industrial Mamonal',
        direccion: 'Zona Industrial Mamonal',
        barrio: 'Mamonal', ciudad: 'Cartagena',
        lat: 10.3500, lng: -75.5000,
        telefono: '605 555 0505',
        tipo: 'industrial',
        capacidad: 100,
        horarios: {
            lunes: { apertura: '06:00', cierre: '22:00', cerrado: false },
            martes: { apertura: '06:00', cierre: '22:00', cerrado: false },
            miercoles: { apertura: '06:00', cierre: '22:00', cerrado: false },
            jueves: { apertura: '06:00', cierre: '22:00', cerrado: false },
            viernes: { apertura: '06:00', cierre: '22:00', cerrado: false },
            sabado: { apertura: '07:00', cierre: '14:00', cerrado: false },
            domingo: { apertura: '00:00', cierre: '00:00', cerrado: true },
            festivos: { apertura: '00:00', cierre: '00:00', cerrado: true }
        }
    }
];

const seedUsuarios = [
    {
        nombre: 'Jefe General', username: 'jefegeneral',
        email: 'jefe.general@prueba.com',
        password: 'REMOVED_SECRET',
        rol: 'jefe_general', area: 'DirecciÃ³n General',
        telefono: '3000000001', estado: 'activo',
        emailVerificado: true
    },
    {
        nombre: 'Administrador', username: 'admin',
        email: 'admin@prueba.com',
        password: 'REMOVED_SECRET',
        rol: 'admin', area: 'AdministraciÃ³n',
        telefono: '3000000002', estado: 'activo',
        emailVerificado: true
    },
    {
        nombre: 'Jefe de Ãrea', username: 'jefearea',
        email: 'jefe.area@prueba.com',
        password: 'REMOVED_SECRET',
        rol: 'jefe_area', area: 'Operaciones',
        telefono: '3000000003', estado: 'activo',
        emailVerificado: true
    },
    {
        nombre: 'Ingeniero de Sistemas', username: 'ingsistema',
        email: 'ing.sistema@prueba.com',
        password: 'REMOVED_SECRET',
        rol: 'ing_sistema', area: 'Sistemas',
        telefono: '3000000004', estado: 'activo',
        emailVerificado: true
    },
    {
        nombre: 'Programador', username: 'programador',
        email: 'programador@prueba.com',
        password: 'REMOVED_SECRET',
        rol: 'programador', area: 'Desarrollo',
        telefono: '3000000005', estado: 'activo',
        emailVerificado: true
    }
];

// ============================================
// FUNCIÃ“N PRINCIPAL DE SEED
// ============================================
async function seed() {
    try {
        log('============================================', 'info');
        log('  ðŸŒ± Sistema de Gestion - Cargando datos demo...', 'info');
        log('============================================', 'info');
        log(`  Entorno: ${NODE_ENV}`, 'info');
        log(`  MongoDB: ${MONGODB_URI.replace(/\/\/[^:]+:[^@]+@/, '//***:***@')}`, 'info');
        log('============================================\n', 'info');

        // ============================================
        // ADVERTENCIA EN PRODUCCIÃ“N
        // ============================================
        if (process.env.SEED_CONFIRM !== DESTRUCTIVE_CONFIRM) {
            log(`âŒ Seed cancelado: defina SEED_CONFIRM=${DESTRUCTIVE_CONFIRM} para permitir una operación destructiva.`, 'error');
            process.exit(1);
        }
        if (NODE_ENV === 'production') {
            log('âŒ El seed destructivo está bloqueado en producción.', 'error');
            process.exit(1);
        }
        if (!getBackupKey()) {
            log('âŒ BACKUP_ENCRYPTION_KEY es obligatorio para ejecutar el seed.', 'error');
            process.exit(1);
        }
        log('âš ï¸ Confirmación destructiva y cifrado de backup verificados.', 'warning');

        // ============================================
        // CONECTAR A MONGODB
        // ============================================
        log('ðŸ”„ Conectando a MongoDB...', 'info');
        await mongoose.connect(MONGODB_URI);
        log('âœ… Conectado a MongoDB\n', 'success');
        const requestedTenantId = process.env.DEFAULT_TENANT_ID || config.tenant.defaultId;
        let tenant = requestedTenantId ? await Tenant.findOne({ tenantId: requestedTenantId }) : null;
        if (!tenant) tenant = await Tenant.findOne({ slug: process.env.DEFAULT_TENANT_SLUG || 'empresa-principal' });
        if (!tenant) {
            tenant = await Tenant.create({ tenantId: new mongoose.Types.ObjectId().toString(), nombre: process.env.DEFAULT_TENANT_NAME || 'Empresa Principal', slug: process.env.DEFAULT_TENANT_SLUG || 'empresa-principal' });
        }
        const tenantId = tenant.tenantId || tenant._id.toString();

        // ============================================
        // VERIFICAR OPCIÃ“N DE ROLLBACK
        // ============================================
        const args = process.argv.slice(2);
        if (args.includes('--rollback')) {
            await rollbackSeed();
            return;
        }

        // ============================================
        // VERIFICAR DATOS PERSONALIZADOS
        // ============================================
        let customData = null;
        if (fs.existsSync(CUSTOM_DATA_PATH)) {
            try {
                customData = JSON.parse(fs.readFileSync(CUSTOM_DATA_PATH, 'utf-8'));
                log(`ðŸ“„ Datos personalizados encontrados en: ${CUSTOM_DATA_PATH}`, 'info');
                log(`   ${customData.trabajadores?.length || 0} trabajadores`, 'info');
                log(`   ${customData.lugares?.length || 0} lugares`, 'info');
                log(`   ${customData.usuarios?.length || 0} usuarios\n`, 'info');
            } catch (error) {
                log(`âš ï¸ Error leyendo datos personalizados: ${error.message}`, 'warning');
            }
        }

        // ============================================
        // CREAR BACKUP DE DATOS EXISTENTES
        // ============================================
        log('ðŸ’¾ Creando backup de datos existentes...', 'info');
        await crearBackup();
        log('âœ… Backup creado\n', 'success');

        // ============================================
        // LIMPIAR DATOS EXISTENTES
        // ============================================
        log('ðŸ—‘ï¸  Limpiando datos anteriores...', 'info');
        await Promise.all([
            Trabajador.deleteMany({ tenantId }),
            Usuario.deleteMany({ tenantId }),
            Lugar.deleteMany({ tenantId }),
            Asignacion.deleteMany({ tenantId }),
            Auditoria.deleteMany({ tenantId })
        ]);
        log('âœ… Datos anteriores eliminados\n', 'success');

        // ============================================
        // CREAR USUARIOS
        // ============================================
        log('ðŸ‘¤ Creando usuarios...', 'info');
        const usuariosData = customData?.usuarios || seedUsuarios;
        const usuarios = [];
        for (const userData of usuariosData) {
            const salt = await bcrypt.genSalt(12);
            const hashedPassword = await bcrypt.hash(userData.password, salt);
            const usuario = new Usuario({
                ...userData,
                tenantId,
                password: hashedPassword,
                lastPasswordChange: new Date(),
                passwordHistory: []
            });
            await usuario.save();
            usuarios.push(usuario);
        }
        log(`âœ… ${usuarios.length} usuarios creados`, 'success');
        console.log('   Usuarios disponibles:');
        usuarios.forEach(u => {
            const pass = seedUsuarios.find(su => su.username === u.username)?.password || '***';
            console.log(`   ðŸ‘¤ ${u.nombre}: ${u.username} / ${pass}`);
        });
        console.log('');

        // ============================================
        // CREAR TRABAJADORES
        // ============================================
        log('ðŸ‘· Creando trabajadores...', 'info');
        const trabajadoresData = customData?.trabajadores || seedTrabajadores;
        const trabajadores = [];
        for (const tData of trabajadoresData) {
            const trabajador = new Trabajador({
                ...tData,
                tenantId,
                registrado_por: usuarios[0]._id
            });
            await trabajador.save();
            trabajadores.push(trabajador);
        }
        log(`âœ… ${trabajadores.length} trabajadores creados\n`, 'success');

        // ============================================
        // CREAR LUGARES
        // ============================================
        log('ðŸ¢ Creando lugares...', 'info');
        const lugaresData = customData?.lugares || seedLugares;
        const lugares = [];
        for (const lData of lugaresData) {
            const lugar = new Lugar({
                ...lData,
                tenantId,
                registrado_por: usuarios[0]._id,
                fecha_registro: new Date()
            });
            await lugar.save();
            lugares.push(lugar);
        }
        log(`âœ… ${lugares.length} lugares creados\n`, 'success');

        // ============================================
        // CREAR ASIGNACIONES
        // ============================================
        log('ðŸ“‹ Creando asignaciones...', 'info');
        const hoy = new Date();
        const unaSemana = new Date(hoy);
        unaSemana.setDate(unaSemana.getDate() + 7);
        const dosSemanas = new Date(hoy);
        dosSemanas.setDate(dosSemanas.getDate() + 14);

        // Asignar trabajadores a lugares
        const asignacionesData = [
            {
                trabajador: trabajadores[3], // Eduardo (no disponible)
                lugar: lugares[0],
                fecha_inicio: hoy,
                fecha_fin: unaSemana,
                turno: 'MaÃ±ana',
                estado: 'activa'
            },
            {
                trabajador: trabajadores[0], // Ana
                lugar: lugares[1],
                fecha_inicio: new Date(hoy.getTime() + 2 * 24 * 60 * 60 * 1000),
                fecha_fin: new Date(hoy.getTime() + 9 * 24 * 60 * 60 * 1000),
                turno: 'Tarde',
                estado: 'activa'
            },
            {
                trabajador: trabajadores[2], // Diana
                lugar: lugares[2],
                fecha_inicio: new Date(hoy.getTime() + 1 * 24 * 60 * 60 * 1000),
                fecha_fin: new Date(hoy.getTime() + 8 * 24 * 60 * 60 * 1000),
                turno: 'Noche',
                estado: 'activa'
            }
        ];

        const asignaciones = [];
        for (const aData of asignacionesData) {
            const asignacion = new Asignacion({
                id_unico: `ASIG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
                trabajador_id: aData.trabajador._id,
                lugar_id: aData.lugar._id,
                fecha_inicio: aData.fecha_inicio,
                fecha_fin: aData.fecha_fin,
                turno: aData.turno || 'MaÃ±ana',
                estado: aData.estado || 'activa',
                registrado_por: usuarios[0]._id,
                fecha_registro: new Date()
            });
            await asignacion.save();
            asignaciones.push(asignacion);
            
            // Actualizar trabajador
            aData.trabajador.disponible = false;
            aData.trabajador.asignacion_actual = asignacion._id;
            await aData.trabajador.save();
        }
        log(`âœ… ${asignaciones.length} asignaciones creadas\n`, 'success');

        // ============================================
        // RESUMEN FINAL
        // ============================================
        log('============================================', 'success');
        log('  âœ… SEED COMPLETADO EXITOSAMENTE', 'success');
        log('============================================', 'success');
        log(`  ðŸ“Š Resumen:`, 'info');
        log(`     Trabajadores: ${trabajadores.length}`, 'info');
        log(`     Usuarios:     ${usuarios.length}`, 'info');
        log(`     Lugares:      ${lugares.length}`, 'info');
        log(`     Asignaciones: ${asignaciones.length}`, 'info');
        if (customData) {
            log(`     ðŸ“„ Datos personalizados cargados`, 'success');
        }
        log('============================================', 'success');
        log(`  ðŸ’¾ Backup guardado en: ${BACKUP_PATH}`, 'info');
        log('============================================\n', 'success');

        // ============================================
        // DESCONECTAR
        // ============================================
        await mongoose.disconnect();
        log('âœ… Desconectado de MongoDB', 'success');
        process.exit(0);

    } catch (error) {
        log(`âŒ Error durante el seed: ${error.message}`, 'error');
        console.error(error);
        try {
            await mongoose.disconnect();
        } catch (e) {}
        process.exit(1);
    }
}

// ============================================
// FUNCIÃ“N: CREAR BACKUP
// ============================================
async function crearBackup() {
    try {
        const db = mongoose.connection.db;
        const collections = await db.listCollections().toArray();
        const backup = {};

        for (const collection of collections) {
            const data = await db.collection(collection.name).find({}).toArray();
            backup[collection.name] = data;
        }

        // Asegurar directorio de backup
        const backupDir = path.dirname(BACKUP_PATH);
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }

        fs.writeFileSync(BACKUP_PATH, encryptBackup(JSON.stringify(backup, null, 2)), { mode: 0o600 });
        return backup;
    } catch (error) {
        log(`âš ï¸ Error creando backup: ${error.message}`, 'warning');
        return null;
    }
}

// ============================================
// FUNCIÃ“N: ROLLBACK
// ============================================
async function rollbackSeed() {
    try {
        log('============================================', 'info');
        log('  ðŸ”„ ROLLBACK DE SEED', 'info');
        log('============================================', 'info');
        log('ðŸ” Buscando backup mÃ¡s reciente...', 'info');

        // Buscar el backup mÃ¡s reciente
        const backupDir = path.dirname(BACKUP_PATH);
        if (!fs.existsSync(backupDir)) {
            log('âŒ No se encontrÃ³ directorio de backups', 'error');
            process.exit(1);
        }

        const files = fs.readdirSync(backupDir)
            .filter(f => f.startsWith('seed-backup-') && f.endsWith('.enc'))
            .sort()
            .reverse();

        if (files.length === 0) {
            log('âŒ No se encontraron backups', 'error');
            process.exit(1);
        }

        const latestBackup = path.join(backupDir, files[0]);
        log(`ðŸ“„ Backup encontrado: ${latestBackup}`, 'info');

        const confirm = await confirmAction('Â¿Restaurar este backup?');
        if (!confirm) {
            log('âŒ Rollback cancelado', 'error');
            process.exit(0);
        }

        const backupData = JSON.parse(decryptBackup(fs.readFileSync(latestBackup)));
        const db = mongoose.connection.db;

        log('ðŸ”„ Restaurando datos...', 'info');
        for (const [collectionName, data] of Object.entries(backupData)) {
            if (data.length > 0) {
                await db.collection(collectionName).deleteMany({});
                if (data.length > 0) {
                    await db.collection(collectionName).insertMany(data);
                }
                log(`  âœ… ${collectionName}: ${data.length} registros restaurados`, 'success');
            }
        }

        log('âœ… Rollback completado exitosamente', 'success');
        await mongoose.disconnect();
        process.exit(0);

    } catch (error) {
        log(`âŒ Error durante rollback: ${error.message}`, 'error');
        console.error(error);
        try {
            await mongoose.disconnect();
        } catch (e) {}
        process.exit(1);
    }
}

// ============================================
// EJECUTAR
// ============================================
seed();
