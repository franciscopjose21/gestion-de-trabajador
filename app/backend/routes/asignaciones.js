/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE ASIGNACIONES MEJORADAS
 * ============================================
 * MEJORA: CRUD bÃ¡sico + filtros avanzados
 *         + Asignaciones por perÃ­odo
 *         + EstadÃ­sticas de asignaciones
 *         + Asignaciones por lugar
 *         + Notificaciones
 *         + ExportaciÃ³n
 * ============================================
 */

const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const XLSX = require('xlsx');
const mongoose = require('mongoose');

const Asignacion = require('../models/Asignacion');
const Trabajador = require('../models/Trabajador');
const Lugar = require('../models/Lugar');
const { verificarToken, verificarRol, verificarPermisoPorMetodo } = require('../middlewares/auth');
const { registrarAuditoria } = require('../middlewares/auditoria');
const { sendEmail, sendNewSessionNotification } = require('../services/email');
const config = require('../config/config');
const { escapeRegex } = require('../utils/security');

// Todos los endpoints requieren autenticaciÃ³n
router.use(verificarToken);
router.use(verificarPermisoPorMetodo('asignaciones'));

// ============================================
// ENDPOINTS BÃSICOS CRUD (MEJORADOS)
// ============================================

/**
 * GET /api/asignaciones
 * Listar asignaciones con filtros avanzados
 */
router.get('/', [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('estado').optional().isString(),
    query('trabajador_id').optional().isString(),
    query('lugar_id').optional().isString(),
    query('turno').optional().isString(),
    query('prioridad').optional().isString(),
    query('fecha_inicio_desde').optional().isISO8601(),
    query('fecha_inicio_hasta').optional().isISO8601(),
    query('fecha_fin_desde').optional().isISO8601(),
    query('fecha_fin_hasta').optional().isISO8601(),
    query('search').optional().isString()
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
            estado,
            trabajador_id,
            lugar_id,
            turno,
            prioridad,
            fecha_inicio_desde,
            fecha_inicio_hasta,
            fecha_fin_desde,
            fecha_fin_hasta,
            search
        } = req.query;

        const filter = {};

        // Filtros bÃ¡sicos
        if (estado) filter.estado = estado;
        if (trabajador_id) filter.trabajador_id = trabajador_id;
        if (lugar_id) filter.lugar_id = lugar_id;
        if (turno) filter.turno = turno;
        if (prioridad) filter.prioridad = prioridad;

        // Filtros por fechas
        if (fecha_inicio_desde || fecha_inicio_hasta) {
            filter.fecha_inicio = {};
            if (fecha_inicio_desde) filter.fecha_inicio.$gte = new Date(fecha_inicio_desde);
            if (fecha_inicio_hasta) filter.fecha_inicio.$lte = new Date(fecha_inicio_hasta);
        }

        if (fecha_fin_desde || fecha_fin_hasta) {
            filter.fecha_fin = {};
            if (fecha_fin_desde) filter.fecha_fin.$gte = new Date(fecha_fin_desde);
            if (fecha_fin_hasta) filter.fecha_fin.$lte = new Date(fecha_fin_hasta);
        }

        // BÃºsqueda por texto
        if (search) {
            // Buscar trabajadores que coincidan con la bÃºsqueda
            const trabajadores = await Trabajador.find({
                $or: [
                    { primer_nombre: { $regex: escapeRegex(search), $options: 'i' } },
                    { primer_apellido: { $regex: escapeRegex(search), $options: 'i' } },
                    { cedula: { $regex: escapeRegex(search), $options: 'i' } }
                ]
            }).select('_id');

            const trabajadorIds = trabajadores.map(t => t._id);
            
            // Buscar lugares que coincidan
            const lugares = await Lugar.find({
                $or: [
                    { nombre: { $regex: escapeRegex(search), $options: 'i' } },
                    { direccion: { $regex: escapeRegex(search), $options: 'i' } },
                    { barrio: { $regex: escapeRegex(search), $options: 'i' } }
                ]
            }).select('_id');

            const lugarIds = lugares.map(l => l._id);

            filter.$or = [
                { trabajador_id: { $in: trabajadorIds } },
                { lugar_id: { $in: lugarIds } },
                { id_unico: { $regex: escapeRegex(search), $options: 'i' } },
                { novedad: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [asignaciones, total] = await Promise.all([
            Asignacion.find(filter)
                .populate('trabajador_id', 'primer_nombre primer_apellido cedula foto celular')
                .populate('lugar_id', 'nombre direccion barrio telefono')
                .populate('registrado_por', 'nombre username')
                .sort({ fecha_inicio: -1 })
                .skip(skip)
                .limit(parseInt(limit)),
            Asignacion.countDocuments(filter)
        ]);

        // Enriquecer datos con virtuals
        const asignacionesEnriquecidas = asignaciones.map(a => ({
            ...a.toObject(),
            duracion_dias: a.duracion_dias,
            dias_restantes: a.dias_restantes,
            estado_tiempo: a.estado_tiempo,
            vencida: a.estaVencida()
        }));

        res.json({
            success: true,
            data: {
                asignaciones: asignacionesEnriquecidas,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit))
                },
                filters: {
                    estado,
                    trabajador_id,
                    lugar_id,
                    turno,
                    prioridad,
                    fecha_inicio_desde,
                    fecha_inicio_hasta,
                    fecha_fin_desde,
                    fecha_fin_hasta,
                    search
                }
            }
        });
    } catch (error) {
        console.error('Error al listar asignaciones:', error);
        res.status(500).json({
            success: false,
            message: 'Error al listar asignaciones'
        });
    }
});

/**
 * GET /api/asignaciones/:id([0-9a-fA-F]{24})
 * Obtener asignaciÃ³n por ID
 */
router.get('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const asignacion = await Asignacion.findById(req.params.id)
            .populate('trabajador_id', 'primer_nombre primer_apellido cedula foto celular correo')
            .populate('lugar_id', 'nombre direccion barrio telefono ciudad')
            .populate('registrado_por', 'nombre username')
            .populate('historial_estados.usuario_id', 'nombre')
            .populate('comentarios.usuario_id', 'nombre')
            .populate('archivos_adjuntos.subido_por', 'nombre');

        if (!asignacion) {
            return res.status(404).json({
                success: false,
                message: 'AsignaciÃ³n no encontrada'
            });
        }

        // Registrar visualizaciÃ³n en auditorÃ­a
        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'ver_detalle',
            entidad: 'asignacion',
            entidad_id: asignacion._id,
            entidad_nombre: asignacion.id_unico,
            descripcion: `VisualizaciÃ³n de asignaciÃ³n: ${asignacion.id_unico}`,
            req
        });

        res.json({
            success: true,
            data: {
                ...asignacion.toObject(),
                duracion_dias: asignacion.duracion_dias,
                dias_restantes: asignacion.dias_restantes,
                estado_tiempo: asignacion.estado_tiempo,
                vencida: asignacion.estaVencida()
            }
        });
    } catch (error) {
        console.error('Error al obtener asignaciÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener asignaciÃ³n'
        });
    }
});

/**
 * POST /api/asignaciones
 * Crear asignaciÃ³n
 */
router.post('/', [
    body('trabajador_id').notEmpty().withMessage('Trabajador requerido'),
    body('lugar_id').notEmpty().withMessage('Lugar requerido'),
    body('fecha_inicio').isISO8601().withMessage('Fecha de inicio invÃ¡lida'),
    body('fecha_fin').isISO8601().withMessage('Fecha de fin invÃ¡lida')
        .custom((value, { req }) => {
            if (new Date(value) <= new Date(req.body.fecha_inicio)) {
                throw new Error('La fecha de fin debe ser posterior a la fecha de inicio');
            }
            return true;
        }),
    body('turno').optional().isIn(['MaÃ±ana', 'Tarde', 'Noche', 'Rotativo']),
    body('prioridad').optional().isIn(['Baja', 'Media', 'Alta', 'Urgente'])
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

        const { 
            trabajador_id, 
            lugar_id, 
            fecha_inicio, 
            fecha_fin, 
            turno, 
            novedad,
            prioridad = 'Media'
        } = req.body;

        // Verificar que el trabajador existe
        const trabajador = await Trabajador.findById(trabajador_id);
        if (!trabajador) {
            return res.status(404).json({
                success: false,
                message: 'Trabajador no encontrado'
            });
        }

        // Verificar que el lugar existe
        const lugar = await Lugar.findById(lugar_id);
        if (!lugar) {
            return res.status(404).json({
                success: false,
                message: 'Lugar no encontrado'
            });
        }

        // Verificar que el trabajador no tenga asignaciÃ³n activa
        const asignacionActiva = await Asignacion.findOne({
            trabajador_id,
            estado: { $in: ['activa', 'pendiente', 'en_curso'] },
            fecha_fin: { $gte: new Date() }
        });

        if (asignacionActiva) {
            return res.status(400).json({
                success: false,
                message: 'El trabajador ya tiene una asignaciÃ³n activa en este perÃ­odo'
            });
        }

        // Verificar disponibilidad del trabajador
        if (!trabajador.disponible) {
            return res.status(400).json({
                success: false,
                message: 'El trabajador no estÃ¡ disponible para asignaciÃ³n'
            });
        }

        const asignacion = new Asignacion({
            id_unico: `ASIG-${Date.now().toString(36).toUpperCase()}`,
            trabajador_id,
            lugar_id,
            fecha_inicio: new Date(fecha_inicio),
            fecha_fin: new Date(fecha_fin),
            turno: turno || trabajador.turno || 'MaÃ±ana',
            novedad: novedad || 'AsignaciÃ³n normal',
            prioridad,
            estado: 'activa',
            registrado_por: req.usuario._id,
            fecha_registro: new Date()
        });

        // Registrar estado inicial
        asignacion.historial_estados.push({
            estado: 'activa',
            fecha: new Date(),
            motivo: 'CreaciÃ³n de asignaciÃ³n',
            usuario_id: req.usuario._id,
            usuario_nombre: req.usuario.nombre
        });

        await asignacion.save();

        // Actualizar disponibilidad del trabajador
        await Trabajador.findByIdAndUpdate(trabajador_id, { 
            disponible: false,
            asignacion_actual: asignacion._id
        });

        // Registrar auditorÃ­a
        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'asignar',
            entidad: 'asignacion',
            entidad_id: asignacion._id,
            entidad_nombre: asignacion.id_unico,
            descripcion: `AsignaciÃ³n creada para ${trabajador.nombre_completo} en ${lugar.nombre}`,
            detalles: {
                trabajador: trabajador.nombre_completo,
                lugar: lugar.nombre,
                fecha_inicio,
                fecha_fin,
                turno,
                prioridad
            },
            req
        });

        // Enviar notificaciÃ³n (email)
        try {
            if (trabajador.correo) {
                await sendEmail({
                    to: trabajador.correo,
                    subject: 'Nueva AsignaciÃ³n - Sistema de Gestion',
                    html: `
                        <h1>Nueva AsignaciÃ³n</h1>
                        <p>Hola <strong>${trabajador.nombre_completo}</strong>,</p>
                        <p>Has sido asignado a un nuevo lugar de trabajo:</p>
                        <ul>
                            <li><strong>Lugar:</strong> ${lugar.nombre}</li>
                            <li><strong>DirecciÃ³n:</strong> ${lugar.direccion || 'No especificada'}</li>
                            <li><strong>Fecha Inicio:</strong> ${new Date(fecha_inicio).toLocaleDateString('es-CO')}</li>
                            <li><strong>Fecha Fin:</strong> ${new Date(fecha_fin).toLocaleDateString('es-CO')}</li>
                            <li><strong>Turno:</strong> ${turno || trabajador.turno || 'MaÃ±ana'}</li>
                            <li><strong>Prioridad:</strong> ${prioridad}</li>
                        </ul>
                        <p>Por favor, confirma tu disponibilidad a la mayor brevedad.</p>
                        <p>Saludos,<br>Equipo Sistema de Gestion</p>
                    `
                });
                asignacion.notificacion_email = true;
                await asignacion.save();
            }
        } catch (emailError) {
            console.warn('âš ï¸ Error enviando email:', emailError.message);
        }

        // Enviar notificaciÃ³n por WhatsApp (si estÃ¡ configurado)
        if (config.features.enableWhatsApp && config.whatsapp.token) {
            // Implementar envÃ­o de WhatsApp
            asignacion.notificacion_whatsapp = true;
            await asignacion.save();
        }

        res.status(201).json({
            success: true,
            message: 'AsignaciÃ³n creada exitosamente',
            data: asignacion
        });
    } catch (error) {
        console.error('Error al crear asignaciÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al crear asignaciÃ³n'
        });
    }
});

/**
 * PUT /api/asignaciones/:id([0-9a-fA-F]{24})
 * Actualizar asignaciÃ³n
 */
router.put('/:id([0-9a-fA-F]{24})', [
    body('fecha_inicio').optional().isISO8601(),
    body('fecha_fin').optional().isISO8601(),
    body('turno').optional().isIn(['MaÃ±ana', 'Tarde', 'Noche', 'Rotativo']),
    body('prioridad').optional().isIn(['Baja', 'Media', 'Alta', 'Urgente']),
    body('novedad').optional().isString(),
    body('motivo_cambio').optional().isString()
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

        const asignacion = await Asignacion.findById(req.params.id);
        if (!asignacion) {
            return res.status(404).json({
                success: false,
                message: 'AsignaciÃ³n no encontrada'
            });
        }

        // Verificar que la asignaciÃ³n no estÃ© completada o cancelada
        if (asignacion.estado === 'completada' || asignacion.estado === 'cancelada') {
            return res.status(400).json({
                success: false,
                message: 'No se puede modificar una asignaciÃ³n completada o cancelada'
            });
        }

        const camposPermitidos = ['fecha_inicio', 'fecha_fin', 'turno', 'prioridad', 'novedad'];
        const cambios = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                const valorAnterior = asignacion[campo];
                const valorNuevo = req.body[campo];
                if (campo === 'fecha_inicio' || campo === 'fecha_fin') {
                    asignacion[campo] = new Date(valorNuevo);
                } else {
                    asignacion[campo] = valorNuevo;
                }
                cambios.push({
                    campo,
                    anterior: valorAnterior,
                    nuevo: asignacion[campo]
                });
            }
        }

        if (req.body.motivo_cambio) {
            asignacion.motivo_cambio = req.body.motivo_cambio;
        }

        await asignacion.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'asignacion',
            entidad_id: asignacion._id,
            entidad_nombre: asignacion.id_unico,
            descripcion: `AsignaciÃ³n actualizada: ${asignacion.id_unico}`,
            detalles: { cambios },
            req
        });

        res.json({
            success: true,
            message: 'AsignaciÃ³n actualizada exitosamente',
            data: asignacion
        });
    } catch (error) {
        console.error('Error al actualizar asignaciÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al actualizar asignaciÃ³n'
        });
    }
});

/**
 * PUT /api/asignaciones/:id([0-9a-fA-F]{24})/finalizar
 * Finalizar asignaciÃ³n
 */
router.put('/:id([0-9a-fA-F]{24})/finalizar', [
    body('motivo').optional().isString()
], async (req, res) => {
    try {
        const asignacion = await Asignacion.findById(req.params.id)
            .populate('trabajador_id', 'nombre_completo correo celular');

        if (!asignacion) {
            return res.status(404).json({
                success: false,
                message: 'AsignaciÃ³n no encontrada'
            });
        }

        if (asignacion.estado === 'completada') {
            return res.status(400).json({
                success: false,
                message: 'La asignaciÃ³n ya estÃ¡ completada'
            });
        }

        if (asignacion.estado === 'cancelada') {
            return res.status(400).json({
                success: false,
                message: 'No se puede finalizar una asignaciÃ³n cancelada'
            });
        }

        // Cambiar estado
        asignacion.cambiarEstado(
            'completada',
            req.usuario,
            req.body.motivo || 'FinalizaciÃ³n de asignaciÃ³n'
        );
        asignacion.fecha_real_fin = new Date();

        await asignacion.save();

        // Liberar trabajador
        const trabajador = await Trabajador.findById(asignacion.trabajador_id);
        if (trabajador) {
            trabajador.liberar();
            await trabajador.save();
        }

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'finalizar_asignacion',
            entidad: 'asignacion',
            entidad_id: asignacion._id,
            entidad_nombre: asignacion.id_unico,
            descripcion: `AsignaciÃ³n finalizada: ${asignacion.id_unico}`,
            detalles: {
                trabajador: trabajador?.nombre_completo,
                motivo: req.body.motivo || 'FinalizaciÃ³n normal'
            },
            req
        });

        // Enviar notificaciÃ³n de finalizaciÃ³n
        if (trabajador?.correo) {
            try {
                await sendEmail({
                    to: trabajador.correo,
                    subject: 'AsignaciÃ³n Finalizada - Sistema de Gestion',
                    html: `
                        <h1>AsignaciÃ³n Finalizada</h1>
                        <p>Hola <strong>${trabajador.nombre_completo}</strong>,</p>
                        <p>Tu asignaciÃ³n ha sido finalizada exitosamente.</p>
                        <ul>
                            <li><strong>AsignaciÃ³n:</strong> ${asignacion.id_unico}</li>
                            <li><strong>Fecha de finalizaciÃ³n:</strong> ${new Date().toLocaleDateString('es-CO')}</li>
                            <li><strong>Motivo:</strong> ${req.body.motivo || 'FinalizaciÃ³n normal'}</li>
                        </ul>
                        <p>Gracias por tu trabajo.</p>
                        <p>Saludos,<br>Equipo Sistema de Gestion</p>
                    `
                });
            } catch (emailError) {
                console.warn('âš ï¸ Error enviando email de finalizaciÃ³n:', emailError.message);
            }
        }

        res.json({
            success: true,
            message: 'AsignaciÃ³n finalizada exitosamente',
            data: asignacion
        });
    } catch (error) {
        console.error('Error al finalizar asignaciÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al finalizar asignaciÃ³n'
        });
    }
});

/**
 * PUT /api/asignaciones/:id([0-9a-fA-F]{24})/cancelar
 * Cancelar asignaciÃ³n
 */
router.put('/:id([0-9a-fA-F]{24})/cancelar', [
    body('motivo').notEmpty().withMessage('Motivo de cancelaciÃ³n requerido')
], async (req, res) => {
    try {
        const asignacion = await Asignacion.findById(req.params.id)
            .populate('trabajador_id', 'nombre_completo correo');

        if (!asignacion) {
            return res.status(404).json({
                success: false,
                message: 'AsignaciÃ³n no encontrada'
            });
        }

        if (asignacion.estado === 'completada' || asignacion.estado === 'cancelada') {
            return res.status(400).json({
                success: false,
                message: 'La asignaciÃ³n ya estÃ¡ finalizada o cancelada'
            });
        }

        // Cambiar estado
        asignacion.cambiarEstado(
            'cancelada',
            req.usuario,
            req.body.motivo
        );

        await asignacion.save();

        // Liberar trabajador
        const trabajador = await Trabajador.findById(asignacion.trabajador_id);
        if (trabajador) {
            trabajador.liberar();
            await trabajador.save();
        }

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'cancelar_asignacion',
            entidad: 'asignacion',
            entidad_id: asignacion._id,
            entidad_nombre: asignacion.id_unico,
            descripcion: `AsignaciÃ³n cancelada: ${asignacion.id_unico}`,
            detalles: {
                trabajador: trabajador?.nombre_completo,
                motivo: req.body.motivo
            },
            req
        });

        // Enviar notificaciÃ³n de cancelaciÃ³n
        if (trabajador?.correo) {
            try {
                await sendEmail({
                    to: trabajador.correo,
                    subject: 'AsignaciÃ³n Cancelada - Sistema de Gestion',
                    html: `
                        <h1>AsignaciÃ³n Cancelada</h1>
                        <p>Hola <strong>${trabajador.nombre_completo}</strong>,</p>
                        <p>Tu asignaciÃ³n ha sido cancelada.</p>
                        <ul>
                            <li><strong>AsignaciÃ³n:</strong> ${asignacion.id_unico}</li>
                            <li><strong>Motivo:</strong> ${req.body.motivo}</li>
                        </ul>
                        <p>Si tienes alguna duda, contacta a tu supervisor.</p>
                        <p>Saludos,<br>Equipo Sistema de Gestion</p>
                    `
                });
            } catch (emailError) {
                console.warn('âš ï¸ Error enviando email de cancelaciÃ³n:', emailError.message);
            }
        }

        res.json({
            success: true,
            message: 'AsignaciÃ³n cancelada exitosamente',
            data: asignacion
        });
    } catch (error) {
        console.error('Error al cancelar asignaciÃ³n:', error);
        res.status(500).json({
            success: false,
            message: 'Error al cancelar asignaciÃ³n'
        });
    }
});

// ============================================
// ENDPOINTS DE ESTADÃSTICAS Y REPORTES
// ============================================

/**
 * GET /api/asignaciones/stats
 * EstadÃ­sticas de asignaciones
 */
router.get('/stats/global', async (req, res) => {
    try {
        const stats = await Asignacion.getStats();

        // EstadÃ­sticas adicionales
        const [
            porTrabajador,
            porLugar,
            vencidas,
            proximasAVencer,
            porMes
        ] = await Promise.all([
            // Top trabajadores con mÃ¡s asignaciones
            Asignacion.aggregate([
                { $group: { _id: '$trabajador_id', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 },
                { $lookup: {
                    from: 'trabajadores',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'trabajador'
                }},
                { $unwind: '$trabajador' },
                { $project: {
                    nombre: '$trabajador.nombre_completo',
                    count: 1
                }}
            ]),
            // Top lugares con mÃ¡s asignaciones
            Asignacion.aggregate([
                { $group: { _id: '$lugar_id', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 },
                { $lookup: {
                    from: 'lugares',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'lugar'
                }},
                { $unwind: '$lugar' },
                { $project: {
                    nombre: '$lugar.nombre',
                    count: 1
                }}
            ]),
            // Asignaciones vencidas
            Asignacion.getVencidas().countDocuments(),
            // Asignaciones por vencer (7 dÃ­as)
            Asignacion.getPorVencer(7).countDocuments(),
            // Asignaciones por mes
            Asignacion.aggregate([
                {
                    $group: {
                        _id: {
                            year: { $year: '$fecha_inicio' },
                            month: { $month: '$fecha_inicio' }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { '_id.year': -1, '_id.month': -1 } },
                { $limit: 12 }
            ])
        ]);

        res.json({
            success: true,
            data: {
                ...stats,
                topTrabajadores: porTrabajador,
                topLugares: porLugar,
                vencidas,
                proximasAVencer,
                porMes: porMes.map(item => ({
                    mes: `${item._id.year}-${String(item._id.month).padStart(2, '0')}`,
                    count: item.count
                }))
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
 * GET /api/asignaciones/lugar/:lugarId
 * Asignaciones de un lugar especÃ­fico
 */
router.get('/lugar/:lugarId', async (req, res) => {
    try {
        const { lugarId } = req.params;
        const { estado, page = 1, limit = 50 } = req.query;

        const filter = { lugar_id: lugarId };
        if (estado) filter.estado = estado;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [asignaciones, total] = await Promise.all([
            Asignacion.find(filter)
                .populate('trabajador_id', 'primer_nombre primer_apellido cedula foto')
                .sort({ fecha_inicio: -1 })
                .skip(skip)
                .limit(parseInt(limit)),
            Asignacion.countDocuments(filter)
        ]);

        const lugar = await Lugar.findById(lugarId).select('nombre direccion');

        res.json({
            success: true,
            data: {
                lugar,
                asignaciones,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Error al obtener asignaciones del lugar:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener asignaciones del lugar'
        });
    }
});

/**
 * GET /api/asignaciones/trabajador/:trabajadorId
 * Asignaciones de un trabajador especÃ­fico
 */
router.get('/trabajador/:trabajadorId', async (req, res) => {
    try {
        const { trabajadorId } = req.params;
        const { estado, page = 1, limit = 50 } = req.query;

        const filter = { trabajador_id: trabajadorId };
        if (estado) filter.estado = estado;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [asignaciones, total] = await Promise.all([
            Asignacion.find(filter)
                .populate('lugar_id', 'nombre direccion barrio')
                .sort({ fecha_inicio: -1 })
                .skip(skip)
                .limit(parseInt(limit)),
            Asignacion.countDocuments(filter)
        ]);

        const trabajador = await Trabajador.findById(trabajadorId)
            .select('primer_nombre primer_apellido cedula');

        res.json({
            success: true,
            data: {
                trabajador,
                asignaciones,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Error al obtener asignaciones del trabajador:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener asignaciones del trabajador'
        });
    }
});

/**
 * GET /api/asignaciones/export
 * Exportar asignaciones a Excel
 */
router.get('/export', verificarRol('admin', 'jefe_general', 'ing_sistema'), async (req, res) => {
    try {
        const {
            estado,
            fecha_inicio_desde,
            fecha_inicio_hasta,
            format = 'excel'
        } = req.query;

        const filter = {};
        if (estado) filter.estado = estado;
        if (fecha_inicio_desde || fecha_inicio_hasta) {
            filter.fecha_inicio = {};
            if (fecha_inicio_desde) filter.fecha_inicio.$gte = new Date(fecha_inicio_desde);
            if (fecha_inicio_hasta) filter.fecha_inicio.$lte = new Date(fecha_inicio_hasta);
        }

        const asignaciones = await Asignacion.find(filter)
            .populate('trabajador_id', 'primer_nombre primer_apellido cedula')
            .populate('lugar_id', 'nombre direccion barrio')
            .sort({ fecha_inicio: -1 });

        // Preparar datos para Excel
        const data = asignaciones.map(a => ({
            'ID': a.id_unico,
            'Trabajador': a.trabajador_id?.nombre_completo || 'No asignado',
            'CÃ©dula': a.trabajador_id?.cedula || '',
            'Lugar': a.lugar_id?.nombre || 'No asignado',
            'DirecciÃ³n': a.lugar_id?.direccion || '',
            'Barrio': a.lugar_id?.barrio || '',
            'Fecha Inicio': a.fecha_inicio ? new Date(a.fecha_inicio).toLocaleDateString('es-CO') : '',
            'Fecha Fin': a.fecha_fin ? new Date(a.fecha_fin).toLocaleDateString('es-CO') : '',
            'Turno': a.turno || '',
            'Prioridad': a.prioridad || 'Media',
            'Estado': a.estado || '',
            'Novedad': a.novedad || '',
            'DÃ­as': a.duracion_dias || 0,
            'DÃ­as Restantes': a.dias_restantes || 0,
            'Registrado Por': a.registrado_por?.nombre || ''
        }));

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, 'Asignaciones');

        ws['!cols'] = [
            { wch: 15 }, // ID
            { wch: 30 }, // Trabajador
            { wch: 15 }, // CÃ©dula
            { wch: 25 }, // Lugar
            { wch: 30 }, // DirecciÃ³n
            { wch: 20 }, // Barrio
            { wch: 15 }, // Fecha Inicio
            { wch: 15 }, // Fecha Fin
            { wch: 12 }, // Turno
            { wch: 12 }, // Prioridad
            { wch: 15 }, // Estado
            { wch: 25 }, // Novedad
            { wch: 8 },  // DÃ­as
            { wch: 12 }, // DÃ­as Restantes
            { wch: 20 }  // Registrado Por
        ];

        const fileName = `asignaciones_${new Date().toISOString().split('T')[0]}`;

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
        console.error('Error al exportar asignaciones:', error);
        res.status(500).json({
            success: false,
            message: 'Error al exportar asignaciones'
        });
    }
});

/**
 * POST /api/asignaciones/:id([0-9a-fA-F]{24})/comentario
 * Agregar comentario a una asignaciÃ³n
 */
router.post('/:id([0-9a-fA-F]{24})/comentario', verificarToken, [
    body('texto').notEmpty().withMessage('Comentario requerido'),
    body('tipo').optional().isIn(['general', 'observacion', 'alerta'])
], async (req, res) => {
    try {
        const asignacion = await Asignacion.findById(req.params.id);
        if (!asignacion) {
            return res.status(404).json({
                success: false,
                message: 'AsignaciÃ³n no encontrada'
            });
        }

        asignacion.agregarComentario(
            req.body.texto,
            req.usuario,
            req.body.tipo || 'general'
        );

        await asignacion.save();

        res.json({
            success: true,
            message: 'Comentario agregado exitosamente',
            data: asignacion.comentarios
        });
    } catch (error) {
        console.error('Error al agregar comentario:', error);
        res.status(500).json({
            success: false,
            message: 'Error al agregar comentario'
        });
    }
});

module.exports = router;
