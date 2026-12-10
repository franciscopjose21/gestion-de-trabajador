/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE LUGARES MEJORADAS
 * ============================================
 * MEJORA: CRUD completo + geocoding
 *         + EstadÃ­sticas
 *         + ExportaciÃ³n a Excel
 *         + BÃºsqueda por cercanÃ­a
 *         + Horarios y disponibilidad
 *         + GestiÃ³n de fotos y contactos
 *         + Historial de cambios
 * ============================================
 */

const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const XLSX = require('xlsx');
const mongoose = require('mongoose');

const Lugar = require('../models/Lugar');
const { verificarToken, verificarRol, verificarPermisoPorMetodo } = require('../middlewares/auth');
const { registrarAuditoria, auditoriaMiddleware } = require('../middlewares/auditoria');
const { pickAllowed, randomFileName, hasValidFileSignature, escapeRegex } = require('../utils/security');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ============================================
// CONFIGURACIÃ“N DE MULTER PARA FOTOS
// ============================================
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const tenantId = String(req.usuario?.tenantId || 'unassigned').replace(/[^a-zA-Z0-9_-]/g, '_');
        const uploadDir = path.join(__dirname, '..', '..', 'uploads', tenantId, 'lugares');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const safeExt = ['.jpg','.jpeg','.png','.gif','.webp'].includes(ext.toLowerCase()) ? ext.toLowerCase() : '.bin';
        cb(null, randomFileName('lugar', safeExt));
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Formato de imagen no permitido. Use JPG, PNG, GIF o WEBP'));
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});

// Todos los endpoints requieren autenticaciÃ³n
router.use(verificarToken);
router.use(verificarPermisoPorMetodo('lugares'));

// ============================================
// ENDPOINTS CRUD
// ============================================

/**
 * GET /api/lugares
 * Listar lugares con filtros
 */
router.get('/', [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('search').optional().isString().trim(),
    query('tipo').optional().isString(),
    query('ciudad').optional().isString(),
    query('barrio').optional().isString(),
    query('activo').optional().isBoolean(),
    query('disponible').optional().isBoolean(),
    query('lat').optional().isFloat({ min: -90, max: 90 }),
    query('lng').optional().isFloat({ min: -180, max: 180 }),
    query('radio').optional().isFloat({ min: 0 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'ParÃ¡metros invÃ¡lidos',
                errors: errors.array()
            });
        }

        const {
            page = 1,
            limit = 50,
            search = '',
            tipo,
            ciudad,
            barrio,
            activo,
            disponible,
            lat,
            lng,
            radio
        } = req.query;

        const filter = {};

        // BÃºsqueda por texto
        if (search) {
            filter.$or = [
                { nombre: { $regex: escapeRegex(search), $options: 'i' } },
                { barrio: { $regex: escapeRegex(search), $options: 'i' } },
                { direccion: { $regex: escapeRegex(search), $options: 'i' } },
                { ciudad: { $regex: escapeRegex(search), $options: 'i' } },
                { codigo_interno: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }

        // Filtros bÃ¡sicos
        if (tipo) filter.tipo = tipo;
        if (ciudad) filter.ciudad = { $regex: ciudad, $options: 'i' };
        if (barrio) filter.barrio = { $regex: escapeRegex(barrio), $options: 'i' };
        if (activo !== undefined) filter.activo = activo === 'true';
        if (disponible !== undefined) filter.disponible = disponible === 'true';

        // BÃºsqueda por cercanÃ­a
        if (lat && lng && radio) {
            const radius = parseFloat(radio) / 111.32; // Convertir km a grados
            filter.lat = { $gte: parseFloat(lat) - radius, $lte: parseFloat(lat) + radius };
            filter.lng = { $gte: parseFloat(lng) - radius, $lte: parseFloat(lng) + radius };
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [lugares, total] = await Promise.all([
            Lugar.find(filter)
                .sort({ nombre: 1 })
                .skip(skip)
                .limit(parseInt(limit))
                .populate('registrado_por', 'nombre username')
                .populate('fotos.subido_por', 'nombre'),
            Lugar.countDocuments(filter)
        ]);

        res.json({
            success: true,
            data: {
                lugares,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit))
                },
                filters: {
                    search,
                    tipo,
                    ciudad,
                    barrio,
                    activo,
                    disponible,
                    lat: lat || null,
                    lng: lng || null,
                    radio: radio || null
                }
            }
        });
    } catch (error) {
        console.error('Error al listar lugares:', error);
        res.status(500).json({
            success: false,
            message: 'Error al listar lugares'
        });
    }
});

/**
 * GET /api/lugares/:id([0-9a-fA-F]{24})
 * Obtener lugar por ID
 */
router.get('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const lugar = await Lugar.findById(req.params.id)
            .populate('registrado_por', 'nombre username')
            .populate('fotos.subido_por', 'nombre')
            .populate('historial_cambios.usuario_id', 'nombre username');

        if (!lugar) {
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        res.json({
            success: true,
            data: {
                ...lugar.toObject(),
                direccion_completa: lugar.direccion_completa,
                esta_abierto: lugar.esta_abierto,
                horario_hoy: lugar.horario_hoy
            }
        });
    } catch (error) {
        console.error('Error al obtener lugar:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener lugar'
        });
    }
});

/**
 * POST /api/lugares
 * Crear lugar
 */
router.post('/', [
    body('nombre').notEmpty().withMessage('Nombre requerido').trim(),
    body('direccion').notEmpty().withMessage('DirecciÃ³n requerida').trim(),
    body('tipo').optional().isIn(['oficina', 'bodega', 'comercial', 'residencial', 'otro']),
    body('ciudad').optional().isString().trim(),
    body('lat').optional().isFloat({ min: -90, max: 90 }),
    body('lng').optional().isFloat({ min: -180, max: 180 }),
    body('email').optional().isEmail().withMessage('Email invÃ¡lido')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        // Verificar nombre duplicado
        const existente = await Lugar.findOne({ nombre: req.body.nombre });
        if (existente) {
            return res.status(400).json({
                success: false,
                message: 'Ya existe un lugar con este nombre'
            });
        }

        // Si no se proporcionan coordenadas, intentar geocoding automÃ¡tico
        if (!req.body.lat || !req.body.lng) {
            // El geocoding se ejecutarÃ¡ en el pre-save del modelo
            // Si falla, se mantienen los valores por defecto
        }

        const allowedFields = ['nombre','codigo_interno','direccion','barrio','ciudad','departamento','lat','lng','telefono','email','tipo','capacidad','horarios','disponible','activo','descripcion','contactos'];
        const safeData = pickAllowed(req.body, allowedFields);
        const lugar = new Lugar({
            ...safeData,
            id_unico: `LUG-${Date.now().toString(36).toUpperCase()}`,
            codigo_interno: safeData.codigo_interno || `LUG-${Date.now().toString(36).toUpperCase()}`,
            registrado_por: req.usuario._id,
            fecha_registro: new Date()
        });

        await lugar.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'crear',
            entidad: 'lugar',
            entidad_id: lugar._id,
            entidad_nombre: lugar.nombre,
            descripcion: `CreaciÃ³n de lugar: ${lugar.nombre}`,
            detalles: {
                direccion: lugar.direccion,
                ciudad: lugar.ciudad,
                tipo: lugar.tipo,
                lat: lugar.lat,
                lng: lugar.lng
            },
            req
        });

        res.status(201).json({
            success: true,
            message: 'Lugar creado exitosamente',
            data: lugar
        });
    } catch (error) {
        console.error('Error al crear lugar:', error);
        res.status(500).json({
            success: false,
            message: 'Error al crear lugar'
        });
    }
});

/**
 * PUT /api/lugares/:id([0-9a-fA-F]{24})
 * Actualizar lugar
 */
router.put('/:id([0-9a-fA-F]{24})', [
    body('nombre').optional().isString().trim(),
    body('direccion').optional().isString().trim(),
    body('tipo').optional().isIn(['oficina', 'bodega', 'comercial', 'residencial', 'otro']),
    body('lat').optional().isFloat({ min: -90, max: 90 }),
    body('lng').optional().isFloat({ min: -180, max: 180 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        const lugarAnterior = await Lugar.findById(req.params.id);
        if (!lugarAnterior) {
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        // Verificar nombre duplicado (si cambia)
        if (req.body.nombre && req.body.nombre !== lugarAnterior.nombre) {
            const existente = await Lugar.findOne({ nombre: req.body.nombre });
            if (existente) {
                return res.status(400).json({
                    success: false,
                    message: 'Ya existe un lugar con este nombre'
                });
            }
        }

        const allowedUpdateFields = ['nombre','codigo_interno','direccion','barrio','ciudad','departamento','lat','lng','telefono','email','tipo','capacidad','horarios','disponible','activo','descripcion','contactos'];
        const safeUpdate = pickAllowed(req.body, allowedUpdateFields);
        const motivoCambio = typeof req.body.motivo_cambio === 'string' ? req.body.motivo_cambio.slice(0, 500) : 'Actualización desde API';
        const camposModificados = Object.keys(safeUpdate);
        for (const campo of camposModificados) {
            if (JSON.stringify(lugarAnterior[campo]) !== JSON.stringify(safeUpdate[campo])) {
                lugarAnterior.registrarCambio(campo, lugarAnterior[campo], safeUpdate[campo], req.usuario, motivoCambio);
            }
        }

        const lugar = await Lugar.findByIdAndUpdate(
            req.params.id,
            { ...safeUpdate, ultima_actualizacion: new Date(), historial_cambios: lugarAnterior.historial_cambios },
            { new: true, runValidators: true }
        );

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'lugar',
            entidad_id: lugar._id,
            entidad_nombre: lugar.nombre,
            descripcion: `ActualizaciÃ³n de lugar: ${lugar.nombre}`,
            detalles: {
                cambios: lugarAnterior.historial_cambios.slice(-camposModificados.length)
            },
            req
        });

        res.json({
            success: true,
            message: 'Lugar actualizado exitosamente',
            data: lugar
        });
    } catch (error) {
        console.error('Error al actualizar lugar:', error);
        res.status(500).json({
            success: false,
            message: 'Error al actualizar lugar'
        });
    }
});

/**
 * DELETE /api/lugares/:id([0-9a-fA-F]{24})
 * Eliminar lugar (soft delete)
 */
router.delete('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const lugar = await Lugar.findByIdAndUpdate(
            req.params.id,
            { 
                activo: false, 
                disponible: false,
                deletedAt: new Date()
            },
            { new: true }
        );

        if (!lugar) {
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'eliminar',
            entidad: 'lugar',
            entidad_id: lugar._id,
            entidad_nombre: lugar.nombre,
            descripcion: `EliminaciÃ³n de lugar: ${lugar.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'Lugar eliminado exitosamente'
        });
    } catch (error) {
        console.error('Error al eliminar lugar:', error);
        res.status(500).json({
            success: false,
            message: 'Error al eliminar lugar'
        });
    }
});

// ============================================
// ENDPOINTS ADICIONALES
// ============================================

/**
 * GET /api/lugares/stats
 * EstadÃ­sticas de lugares
 */
router.get('/stats/global', async (req, res) => {
    try {
        const stats = await Lugar.getStats();

        // EstadÃ­sticas adicionales
        const adicionales = {
            porDisponibilidad: await Lugar.aggregate([
                { $match: { activo: true } },
                { $group: { _id: '$disponible', count: { $sum: 1 } } }
            ]),
            conHorarioEspecial: await Lugar.countDocuments({
                activo: true,
                $or: [
                    { 'horarios.lunes.cerrado': true },
                    { 'horarios.sabado.cerrado': false },
                    { 'horarios.domingo.cerrado': false }
                ]
            }),
            conContactos: await Lugar.countDocuments({
                activo: true,
                'contactos.0': { $exists: true }
            })
        };

        res.json({
            success: true,
            data: {
                ...stats,
                ...adicionales
            }
        });
    } catch (error) {
        console.error('Error al obtener estadÃ­sticas:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener estadÃ­sticas'
        });
    }
});

/**
 * GET /api/lugares/export
 * Exportar lugares a Excel/CSV
 */
router.get('/export', verificarRol('admin', 'jefe_general', 'ing_sistema'), async (req, res) => {
    try {
        const {
            search = '',
            tipo,
            ciudad,
            format = 'excel'
        } = req.query;

        const filter = { activo: true };
        if (search) {
            filter.$or = [
                { nombre: { $regex: escapeRegex(search), $options: 'i' } },
                { barrio: { $regex: escapeRegex(search), $options: 'i' } },
                { direccion: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }
        if (tipo) filter.tipo = tipo;
        if (ciudad) filter.ciudad = { $regex: ciudad, $options: 'i' };

        const lugares = await Lugar.find(filter)
            .sort({ nombre: 1 });

        // Preparar datos para Excel
        const data = lugares.map(l => ({
            'ID': l.id_unico,
            'CÃ³digo Interno': l.codigo_interno || '',
            'Nombre': l.nombre,
            'DirecciÃ³n': l.direccion,
            'Barrio': l.barrio || '',
            'Ciudad': l.ciudad || 'Cartagena',
            'Departamento': l.departamento || 'BolÃ­var',
            'Tipo': l.tipo || 'otro',
            'TelÃ©fono': l.telefono || '',
            'Email': l.email || '',
            'Latitud': l.lat || 0,
            'Longitud': l.lng || 0,
            'Capacidad': l.capacidad || 0,
            'Disponible': l.disponible ? 'SÃ­' : 'No',
            'Contactos': l.contactos?.length || 0,
            'Fotos': l.fotos?.length || 0,
            'Fecha Registro': new Date(l.fecha_registro).toLocaleString('es-CO')
        }));

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, 'Lugares');

        ws['!cols'] = [
            { wch: 15 }, // ID
            { wch: 15 }, // CÃ³digo Interno
            { wch: 30 }, // Nombre
            { wch: 35 }, // DirecciÃ³n
            { wch: 20 }, // Barrio
            { wch: 15 }, // Ciudad
            { wch: 15 }, // Departamento
            { wch: 15 }, // Tipo
            { wch: 15 }, // TelÃ©fono
            { wch: 25 }, // Email
            { wch: 12 }, // Latitud
            { wch: 12 }, // Longitud
            { wch: 10 }, // Capacidad
            { wch: 12 }, // Disponible
            { wch: 10 }, // Contactos
            { wch: 8 },  // Fotos
            { wch: 25 }  // Fecha Registro
        ];

        const fileName = `lugares_${new Date().toISOString().split('T')[0]}`;

        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=${fileName}.csv`);
            const csv = XLSX.utils.sheet_to_csv(ws);
            return res.send(csv);
        }

        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=${fileName}.xlsx`);
        res.send(buffer);

    } catch (error) {
        console.error('Error al exportar lugares:', error);
        res.status(500).json({
            success: false,
            message: 'Error al exportar lugares'
        });
    }
});

/**
 * POST /api/lugares/:id([0-9a-fA-F]{24})/foto
 * Subir foto de lugar
 */
router.post('/:id([0-9a-fA-F]{24})/foto', verificarRol('admin', 'jefe_general', 'ing_sistema'), upload.single('foto'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No se ha subido ninguna imagen'
            });
        }

        if (!hasValidFileSignature(req.file.path, 'image')) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ success: false, message: 'El contenido de la imagen no coincide con un formato permitido' });
        }

        const lugar = await Lugar.findById(req.params.id);
        if (!lugar) {
            fs.unlinkSync(req.file.path);
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        const { principal = false, descripcion = '' } = req.body;
        const url = `/api/files/lugares/${encodeURIComponent(req.file.filename)}`;

        lugar.agregarFoto(url, descripcion, principal === 'true', req.usuario);
        await lugar.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'lugar',
            entidad_id: lugar._id,
            entidad_nombre: lugar.nombre,
            descripcion: `Foto agregada a lugar: ${lugar.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'Foto subida exitosamente',
            data: {
                url,
                principal: principal === 'true',
                descripcion
            }
        });
    } catch (error) {
        console.error('Error subiendo foto:', error);
        if (req.file && req.file.path) {
            try { fs.unlinkSync(req.file.path); } catch (e) {}
        }
        res.status(500).json({
            success: false,
            message: 'Error al subir foto'
        });
    }
});

/**
 * DELETE /api/lugares/:id([0-9a-fA-F]{24})/foto/:fotoIndex
 * Eliminar foto de lugar
 */
router.delete('/:id([0-9a-fA-F]{24})/foto/:fotoIndex', verificarRol('admin', 'jefe_general', 'ing_sistema'), async (req, res) => {
    try {
        const { id, fotoIndex } = req.params;
        const lugar = await Lugar.findById(id);
        if (!lugar) {
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        const index = parseInt(fotoIndex);
        if (index < 0 || index >= lugar.fotos.length) {
            return res.status(400).json({
                success: false,
                message: 'Foto no encontrada'
            });
        }

        const foto = lugar.fotos[index];
        lugar.fotos.splice(index, 1);

        // Si era principal, asignar otra como principal
        if (foto.principal && lugar.fotos.length > 0) {
            lugar.fotos[0].principal = true;
        }

        await lugar.save();

        // Eliminar archivo fÃ­sico (opcional)
        // fs.unlinkSync(path.join(__dirname, '..', '..', foto.url));

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'lugar',
            entidad_id: lugar._id,
            entidad_nombre: lugar.nombre,
            descripcion: `Foto eliminada de lugar: ${lugar.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'Foto eliminada exitosamente'
        });
    } catch (error) {
        console.error('Error eliminando foto:', error);
        res.status(500).json({
            success: false,
            message: 'Error al eliminar foto'
        });
    }
});

/**
 * POST /api/lugares/:id([0-9a-fA-F]{24})/contacto
 * Agregar contacto a lugar
 */
router.post('/:id([0-9a-fA-F]{24})/contacto', [
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('telefono').notEmpty().withMessage('TelÃ©fono requerido'),
    body('email').optional().isEmail().withMessage('Email invÃ¡lido')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Datos invÃ¡lidos',
                errors: errors.array()
            });
        }

        const lugar = await Lugar.findById(req.params.id);
        if (!lugar) {
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        const { nombre, telefono, cargo, email, notas } = req.body;
        lugar.agregarContacto(nombre, telefono, cargo, email, notas);
        await lugar.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'lugar',
            entidad_id: lugar._id,
            entidad_nombre: lugar.nombre,
            descripcion: `Contacto agregado a lugar: ${lugar.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'Contacto agregado exitosamente',
            data: lugar.contactos[lugar.contactos.length - 1]
        });
    } catch (error) {
        console.error('Error agregando contacto:', error);
        res.status(500).json({
            success: false,
            message: 'Error al agregar contacto'
        });
    }
});

/**
 * GET /api/lugares/nearby
 * Buscar lugares cercanos
 */
router.get('/nearby', [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitud requerida'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitud requerida'),
    query('radio').optional().isFloat({ min: 0.1, max: 50 }).withMessage('Radio entre 0.1 y 50 km'),
    query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'ParÃ¡metros invÃ¡lidos',
                errors: errors.array()
            });
        }

        const { lat, lng, radio = 10, limit = 50 } = req.query;

        const lugares = await Lugar.buscarCercanos(
            parseFloat(lat),
            parseFloat(lng),
            parseFloat(radio),
            parseInt(limit)
        );

        // Calcular distancia aproximada
        const lugaresConDistancia = lugares.map(l => {
            const distance = calcularDistancia(
                parseFloat(lat),
                parseFloat(lng),
                l.lat,
                l.lng
            );
            return {
                ...l.toObject(),
                distancia_km: Math.round(distance * 100) / 100,
                esta_abierto: l.esta_abierto
            };
        });

        res.json({
            success: true,
            data: {
                lugar: { lat: parseFloat(lat), lng: parseFloat(lng) },
                radio: parseFloat(radio),
                lugares: lugaresConDistancia,
                total: lugaresConDistancia.length
            }
        });
    } catch (error) {
        console.error('Error buscando lugares cercanos:', error);
        res.status(500).json({
            success: false,
            message: 'Error al buscar lugares cercanos'
        });
    }
});

/**
 * FunciÃ³n auxiliar: calcular distancia entre dos puntos (Haversine)
 */
function calcularDistancia(lat1, lon1, lat2, lon2) {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

module.exports = router;
