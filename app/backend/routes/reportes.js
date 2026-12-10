/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE REPORTES
 * ============================================
 * MEJORA: CRUD completo + generaciÃ³n de reportes
 *         + ProgramaciÃ³n automÃ¡tica
 *         + Templates
 *         + Dashboard
 *         + Historial de ejecuciones
 *         + Favoritos y etiquetas
 * ============================================
 */

const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const Reporte = require('../models/Reporte');
const { pickAllowed, randomFileName } = require('../utils/security');
const Trabajador = require('../models/Trabajador');
const Asignacion = require('../models/Asignacion');
const Lugar = require('../models/Lugar');
const Auditoria = require('../models/Auditoria');
const { verificarToken, verificarRol, verificarPermisoPorMetodo } = require('../middlewares/auth');
const { registrarAuditoria } = require('../middlewares/auditoria');
const { sendEmail, sendReport } = require('../services/email');
const config = require('../config/config');

// Todos los endpoints requieren autenticaciÃ³n
router.use(verificarToken);
router.use(verificarPermisoPorMetodo('reportes'));

// ============================================
// FUNCIONES AUXILIARES - GENERACIÃ“N DE REPORTES
// ============================================

/**
 * Generar reporte de trabajadores
 */
async function generarReporteTrabajadores(params) {
    const { filtros, formato = 'json' } = params;
    const filter = { activo: true };

    if (filtros?.rol) filter.rol = filtros.rol;
    if (filtros?.turno) filter.turno = filtros.turno;
    if (filtros?.estado) filter.activo = filtros.estado === 'activo';
    if (filtros?.search) {
        filter.$or = [
            { primer_nombre: { $regex: filtros.search, $options: 'i' } },
            { primer_apellido: { $regex: filtros.search, $options: 'i' } },
            { cedula: { $regex: filtros.search, $options: 'i' } }
        ];
    }

    const trabajadores = await Trabajador.find(filter)
        .populate('registrado_por', 'nombre')
        .sort({ primer_apellido: 1 });

    const data = trabajadores.map(t => ({
        id: t.id_unico,
        nombre: t.nombre_completo,
        cedula: t.cedula,
        rol: t.rol,
        turno: t.turno,
        celular: t.celular,
        correo: t.correo || '',
        barrio: t.barrio || '',
        disponible: t.disponible ? 'SÃ­' : 'No',
        fecha_ingreso: t.fecha_ingreso ? new Date(t.fecha_ingreso).toLocaleDateString('es-CO') : '',
        antiguedad: t.antiguedad ? `${t.antiguedad.years} aÃ±os, ${t.antiguedad.months} meses` : '',
        registrado_por: t.registrado_por?.nombre || 'Sistema'
    }));

    return {
        titulo: 'Reporte de Trabajadores',
        fecha_generacion: new Date().toISOString(),
        total: data.length,
        data,
        filtros_aplicados: filtros
    };
}

/**
 * Generar reporte de asignaciones
 */
async function generarReporteAsignaciones(params) {
    const { filtros, formato = 'json' } = params;
    const filter = {};

    if (filtros?.estado) filter.estado = filtros.estado;
    if (filtros?.turno) filter.turno = filtros.turno;
    if (filtros?.fecha_desde || filtros?.fecha_hasta) {
        filter.fecha_inicio = {};
        if (filtros.fecha_desde) filter.fecha_inicio.$gte = new Date(filtros.fecha_desde);
        if (filtros.fecha_hasta) filter.fecha_inicio.$lte = new Date(filtros.fecha_hasta);
    }

    const asignaciones = await Asignacion.find(filter)
        .populate('trabajador_id', 'primer_nombre primer_apellido cedula')
        .populate('lugar_id', 'nombre direccion')
        .populate('registrado_por', 'nombre')
        .sort({ fecha_inicio: -1 });

    const data = asignaciones.map(a => ({
        id: a.id_unico,
        trabajador: a.trabajador_id?.nombre_completo || 'No asignado',
        cedula: a.trabajador_id?.cedula || '',
        lugar: a.lugar_id?.nombre || 'No asignado',
        direccion: a.lugar_id?.direccion || '',
        fecha_inicio: new Date(a.fecha_inicio).toLocaleDateString('es-CO'),
        fecha_fin: new Date(a.fecha_fin).toLocaleDateString('es-CO'),
        turno: a.turno || '',
        prioridad: a.prioridad || 'Media',
        estado: a.estado || '',
        duracion: a.duracion_dias || 0,
        estado_tiempo: a.estado_tiempo || '',
        registrado_por: a.registrado_por?.nombre || 'Sistema'
    }));

    return {
        titulo: 'Reporte de Asignaciones',
        fecha_generacion: new Date().toISOString(),
        total: data.length,
        data,
        filtros_aplicados: filtros
    };
}

/**
 * Generar reporte de lugares
 */
async function generarReporteLugares(params) {
    const { filtros, formato = 'json' } = params;
    const filter = { activo: true };

    if (filtros?.tipo) filter.tipo = filtros.tipo;
    if (filtros?.ciudad) filter.ciudad = { $regex: filtros.ciudad, $options: 'i' };

    const lugares = await Lugar.find(filter)
        .sort({ nombre: 1 });

    const data = lugares.map(l => ({
        id: l.id_unico,
        nombre: l.nombre,
        direccion: l.direccion,
        barrio: l.barrio || '',
        ciudad: l.ciudad || 'Cartagena',
        tipo: l.tipo || 'otro',
        telefono: l.telefono || '',
        email: l.email || '',
        capacidad: l.capacidad || 0,
        disponible: l.disponible ? 'SÃ­' : 'No',
        contactos: l.contactos?.length || 0,
        fotos: l.fotos?.length || 0
    }));

    return {
        titulo: 'Reporte de Lugares',
        fecha_generacion: new Date().toISOString(),
        total: data.length,
        data,
        filtros_aplicados: filtros
    };
}

/**
 * Generar reporte de auditorÃ­a
 */
async function generarReporteAuditoria(params) {
    const { filtros, formato = 'json' } = params;
    const filter = {};

    if (filtros?.usuario_id) filter.usuario_id = filtros.usuario_id;
    if (filtros?.accion) filter.accion = filtros.accion;
    if (filtros?.entidad) filter.entidad = filtros.entidad;
    if (filtros?.severidad) filter.severidad = filtros.severidad;
    if (filtros?.fecha_desde || filtros?.fecha_hasta) {
        filter.createdAt = {};
        if (filtros.fecha_desde) filter.createdAt.$gte = new Date(filtros.fecha_desde);
        if (filtros.fecha_hasta) filter.createdAt.$lte = new Date(filtros.fecha_hasta);
    }

    const logs = await Auditoria.find(filter)
        .populate('usuario_id', 'nombre username')
        .sort({ createdAt: -1 })
        .limit(1000);

    const data = logs.map(l => ({
        fecha: new Date(l.createdAt).toLocaleString('es-CO'),
        usuario: l.usuario_nombre || 'Sistema',
        accion: l.accion || '',
        categoria: l.categoria || '',
        entidad: l.entidad || '',
        entidad_nombre: l.entidad_nombre || '',
        severidad: l.severidad || 'info',
        exitoso: l.exitoso ? 'SÃ­' : 'No',
        ip: l.ip || '',
        descripcion: l.descripcion || ''
    }));

    return {
        titulo: 'Reporte de AuditorÃ­a',
        fecha_generacion: new Date().toISOString(),
        total: data.length,
        data,
        filtros_aplicados: filtros
    };
}

/**
 * Generar reporte segÃºn tipo
 */
async function generarReporte(tipo, params) {
    switch (tipo) {
        case 'personal':
        case 'trabajadores':
            return generarReporteTrabajadores(params);
        case 'asignaciones':
            return generarReporteAsignaciones(params);
        case 'lugares':
            return generarReporteLugares(params);
        case 'auditoria':
            return generarReporteAuditoria(params);
        default:
            throw new Error(`Tipo de reporte no soportado: ${tipo}`);
    }
}

/**
 * Convertir reporte a formato solicitado
 */
async function convertirFormato(reporteData, formato) {
    const { titulo, data, fecha_generacion, total, filtros_aplicados } = reporteData;

    switch (formato) {
        case 'json':
            return {
                data: reporteData,
                extension: 'json',
                contentType: 'application/json'
            };

        case 'csv':
            // Convertir a CSV
            const headers = Object.keys(data[0] || {});
            let csv = headers.join(',') + '\n';
            data.forEach(row => {
                csv += headers.map(h => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',') + '\n';
            });
            return {
                data: csv,
                extension: 'csv',
                contentType: 'text/csv'
            };

        case 'excel':
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(data);
            XLSX.utils.book_append_sheet(wb, ws, titulo.substring(0, 31));
            const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
            return {
                data: buffer,
                extension: 'xlsx',
                contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            };

        case 'pdf':
            // Generar PDF con pdfkit
            const doc = new PDFDocument({ margin: 50, size: 'A4' });
            const chunks = [];
            doc.on('data', chunk => chunks.push(chunk));
            doc.on('end', () => {});

            // TÃ­tulo
            doc.fontSize(18).font('Helvetica-Bold').text(titulo, { align: 'center' });
            doc.moveDown();

            // Fecha y total
            doc.fontSize(10).font('Helvetica');
            doc.text(`Generado: ${new Date(fecha_generacion).toLocaleString('es-CO')}`);
            doc.text(`Total registros: ${total}`);
            doc.moveDown();

            // Tabla
            if (data.length > 0) {
                const headers = Object.keys(data[0]);
                const colWidth = Math.min(500 / headers.length, 120);
                
                // Encabezados
                let y = doc.y;
                doc.font('Helvetica-Bold').fontSize(8);
                headers.forEach((h, i) => {
                    doc.text(h, 50 + (i * colWidth), y, { width: colWidth - 5, align: 'left' });
                });
                doc.moveDown();
                doc.font('Helvetica').fontSize(7);

                // Filas (mÃ¡ximo 30 por pÃ¡gina)
                const maxRows = 30;
                for (let i = 0; i < Math.min(data.length, maxRows); i++) {
                    const row = data[i];
                    y = doc.y;
                    headers.forEach((h, idx) => {
                        const value = String(row[h] || '').substring(0, 30);
                        doc.text(value, 50 + (idx * colWidth), y, { width: colWidth - 5, align: 'left' });
                    });
                    doc.moveDown(0.5);
                }

                if (data.length > maxRows) {
                    doc.text(`... y ${data.length - maxRows} registros mÃ¡s`, { align: 'center' });
                }
            } else {
                doc.text('No hay datos para mostrar');
            }

            doc.end();

            return new Promise((resolve) => {
                doc.on('end', () => {
                    const buffer = Buffer.concat(chunks);
                    resolve({
                        data: buffer,
                        extension: 'pdf',
                        contentType: 'application/pdf'
                    });
                });
            });

        default:
            throw new Error(`Formato no soportado: ${formato}`);
    }
}

// ============================================
// ENDPOINTS CRUD
// ============================================

/**
 * GET /api/reportes
 * Listar reportes
 */
router.get('/', [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('tipo').optional().isString(),
    query('es_template').optional().isBoolean(),
    query('favorito').optional().isBoolean(),
    query('programado').optional().isBoolean(),
    query('search').optional().isString(),
    query('tags').optional().isString()
], async (req, res) => {
    try {
        const {
            page = 1,
            limit = 50,
            tipo,
            es_template,
            favorito,
            programado,
            search,
            tags
        } = req.query;

        const filter = { 
            activo: true,
            generado_por: req.usuario._id
        };

        if (tipo) filter.tipo = tipo;
        if (es_template !== undefined) filter.es_template = es_template === 'true';
        if (favorito !== undefined) filter.favorito = favorito === 'true';
        if (programado !== undefined) filter['programacion.activa'] = programado === 'true';
        if (tags) {
            const tagsArray = tags.split(',').map(t => t.trim());
            filter.etiquetas = { $in: tagsArray };
        }
        if (search) {
            filter.$or = [
                { nombre: { $regex: escapeRegex(search), $options: 'i' } },
                { descripcion: { $regex: escapeRegex(search), $options: 'i' } },
                { template_nombre: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [reportes, total] = await Promise.all([
            Reporte.find(filter)
                .sort({ favorito: -1, fecha_generacion: -1 })
                .skip(skip)
                .limit(parseInt(limit)),
            Reporte.countDocuments(filter)
        ]);

        res.json({
            success: true,
            data: {
                reportes,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Error al listar reportes:', error);
        res.status(500).json({
            success: false,
            message: 'Error al listar reportes'
        });
    }
});

/**
 * GET /api/reportes/templates
 * Obtener templates disponibles
 */
router.get('/templates', async (req, res) => {
    try {
        const { tipo } = req.query;
        const templates = await Reporte.getTemplates(tipo);

        res.json({
            success: true,
            data: templates
        });
    } catch (error) {
        console.error('Error al obtener templates:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener templates'
        });
    }
});

/**
 * GET /api/reportes/:id([0-9a-fA-F]{24})
 * Obtener reporte por ID
 */
router.get('/stats/global', async (req, res) => {
    try {
        const stats = await Reporte.getStats(req.usuario._id);

        // Obtener reportes mÃ¡s usados
        const masUsados = await Reporte.find({
            generado_por: req.usuario._id,
            activo: true
        })
        .sort({ veces_generado: -1 })
        .limit(10)
        .select('nombre tipo veces_generado fecha_generacion');

        res.json({
            success: true,
            data: {
                ...stats,
                masUsados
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
 * POST /api/reportes/:id([0-9a-fA-F]{24})/duplicate
 * Duplicar reporte (como template)
 */

router.get('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const reporte = await Reporte.findOne({
            _id: req.params.id,
            generado_por: req.usuario._id,
            activo: true
        });

        if (!reporte) {
            return res.status(404).json({
                success: false,
                message: 'Reporte no encontrado'
            });
        }

        // Actualizar Ãºltimo acceso
        reporte.ultimo_acceso = new Date();
        await reporte.save();

        res.json({
            success: true,
            data: {
                ...reporte.toObject(),
                estadisticas: reporte.getEstadisticas()
            }
        });
    } catch (error) {
        console.error('Error al obtener reporte:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener reporte'
        });
    }
});

/**
 * POST /api/reportes
 * Crear reporte
 */
router.post('/', [
    body('tipo').notEmpty().withMessage('Tipo requerido'),
    body('nombre').notEmpty().withMessage('Nombre requerido').trim(),
    body('formato').optional().isIn(['pdf', 'excel', 'csv', 'json', 'html']),
    body('es_template').optional().isBoolean(),
    body('programacion.activa').optional().isBoolean()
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

        const allowedFields = ['nombre','descripcion','tipo','formato','parametros','es_template','favorito','etiquetas','programacion'];
        const safeData = pickAllowed(req.body, allowedFields);
        const reporte = new Reporte({
            ...safeData,
            generado_por: req.usuario._id,
            fecha_generacion: new Date(),
            es_template: Boolean(safeData.es_template)
        });

        await reporte.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'crear',
            entidad: 'reporte',
            entidad_id: reporte._id,
            entidad_nombre: reporte.nombre,
            descripcion: `CreaciÃ³n de reporte: ${reporte.nombre}`,
            req
        });

        res.status(201).json({
            success: true,
            message: 'Reporte creado exitosamente',
            data: reporte
        });
    } catch (error) {
        console.error('Error al crear reporte:', error);
        res.status(500).json({
            success: false,
            message: 'Error al crear reporte'
        });
    }
});

/**
 * POST /api/reportes/:id([0-9a-fA-F]{24})/generate
 * Generar reporte
 */
router.post('/:id([0-9a-fA-F]{24})/generate', [
    body('formato').optional().isIn(['pdf', 'excel', 'csv', 'json', 'html']),
    body('filtros').optional().isObject(),
    body('enviar_email').optional().isBoolean(),
    body('destinatarios').optional().isArray()
], async (req, res) => {
    try {
        const reporte = await Reporte.findOne({
            _id: req.params.id,
            generado_por: req.usuario._id,
            activo: true
        });

        if (!reporte) {
            return res.status(404).json({
                success: false,
                message: 'Reporte no encontrado'
            });
        }

        const formato = req.body.formato || reporte.formato || 'json';
        const filtros = req.body.filtros || reporte.parametros || {};

        // Generar datos del reporte
        const inicio = Date.now();
        let reporteData;
        try {
            reporteData = await generarReporte(reporte.tipo, {
                filtros,
                formato
            });
        } catch (error) {
            throw new Error(`Error generando datos: ${error.message}`);
        }

        // Convertir al formato solicitado
        const resultado = await convertirFormato(reporteData, formato);

        // Persistir el archivo generado en el tenant actual.
        const tenantId = String(req.usuario.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
        if (!tenantId) throw new Error('Empresa no asignada');
        const reportDir = path.join(__dirname, '..', '..', 'uploads', tenantId, 'reportes');
        fs.mkdirSync(reportDir, { recursive: true });
        const fileName = randomFileName(`reporte-${reporte._id}`, `.${resultado.extension}`);
        const filePath = path.join(reportDir, fileName);
        const content = Buffer.isBuffer(resultado.data) ? resultado.data : Buffer.from(typeof resultado.data === 'string' ? resultado.data : JSON.stringify(resultado.data, null, 2), 'utf8');
        fs.writeFileSync(filePath, content, { flag: 'wx' });

        // Actualizar reporte
        reporte.resultado = reporteData;
        reporte.url_archivo = `/api/files/reportes/${encodeURIComponent(fileName)}`;
        reporte.tamanio_archivo = content.length;
        reporte.veces_generado += 1;
        reporte.fecha_generacion = new Date();

        // Registrar ejecuciÃ³n
        reporte.registrarEjecucion(
            true,
            `Reporte generado exitosamente en formato ${formato}`,
            reporteData.total || 0,
            reporte.url_archivo,
            reporte.tamanio_archivo,
            req.body.destinatarios || []
        );

        await reporte.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'generar_reporte',
            entidad: 'reporte',
            entidad_id: reporte._id,
            entidad_nombre: reporte.nombre,
            descripcion: `Reporte generado: ${reporte.nombre} (${formato})`,
            detalles: {
                formato,
                registros: reporteData.total,
                filtros_aplicados: filtros
            },
            req
        });

        // Enviar por email si se solicita
        if (req.body.enviar_email && req.body.destinatarios?.length > 0) {
            try {
                const attachments = [{
                    filename: `${reporte.nombre}.${resultado.extension}`,
                    content: resultado.data,
                    contentType: resultado.contentType
                }];

                await sendReport(
                    req.body.destinatarios.join(','),
                    `Reporte: ${reporte.nombre}`,
                    `<h1>${reporteData.titulo}</h1>
                     <p>Se adjunta el reporte generado.</p>
                     <ul>
                         <li><strong>Total registros:</strong> ${reporteData.total}</li>
                         <li><strong>Formato:</strong> ${formato}</li>
                         <li><strong>Generado:</strong> ${new Date().toLocaleString('es-CO')}</li>
                     </ul>`,
                    attachments
                );
            } catch (emailError) {
                console.warn('âš ï¸ Error enviando email:', emailError.message);
            }
        }

        // Responder con el archivo
        if (formato === 'json') {
            res.json({
                success: true,
                message: 'Reporte generado exitosamente',
                data: {
                    reporte: reporte._id,
                    nombre: reporte.nombre,
                    formato,
                    registros: reporteData.total,
                    url: reporte.url_archivo,
                    contenido: reporteData
                }
            });
        } else {
            res.setHeader('Content-Type', resultado.contentType);
            res.setHeader('Content-Disposition', `attachment; filename="${reporte.nombre}.${resultado.extension}"`);
            res.send(resultado.data);
        }

    } catch (error) {
        console.error('Error al generar reporte:', error);
        
        // Registrar error en historial si el reporte existe
        try {
            const reporte = await Reporte.findById(req.params.id);
            if (reporte) {
                reporte.registrarEjecucion(
                    false,
                    `Error: ${error.message}`,
                    0,
                    '',
                    0,
                    []
                );
                await reporte.save();
            }
        } catch (e) {}

        res.status(500).json({
            success: false,
            message: error.message || 'Error al generar reporte'
        });
    }
});

/**
 * PUT /api/reportes/:id([0-9a-fA-F]{24})
 * Actualizar reporte
 */
router.put('/:id([0-9a-fA-F]{24})', [
    body('nombre').optional().isString().trim(),
    body('descripcion').optional().isString(),
    body('formato').optional().isIn(['pdf', 'excel', 'csv', 'json', 'html']),
    body('es_template').optional().isBoolean(),
    body('favorito').optional().isBoolean(),
    body('etiquetas').optional().isArray(),
    body('programacion.activa').optional().isBoolean()
], async (req, res) => {
    try {
        const reporte = await Reporte.findOne({
            _id: req.params.id,
            generado_por: req.usuario._id,
            activo: true
        });

        if (!reporte) {
            return res.status(404).json({
                success: false,
                message: 'Reporte no encontrado'
            });
        }

        const camposPermitidos = ['nombre', 'descripcion', 'formato', 'es_template', 'favorito', 'etiquetas', 'programacion', 'parametros'];
        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                reporte[campo] = req.body[campo];
            }
        }

        await reporte.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'reporte',
            entidad_id: reporte._id,
            entidad_nombre: reporte.nombre,
            descripcion: `ActualizaciÃ³n de reporte: ${reporte.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'Reporte actualizado exitosamente',
            data: reporte
        });
    } catch (error) {
        console.error('Error al actualizar reporte:', error);
        res.status(500).json({
            success: false,
            message: 'Error al actualizar reporte'
        });
    }
});

/**
 * DELETE /api/reportes/:id([0-9a-fA-F]{24})
 * Eliminar reporte
 */
router.delete('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const reporte = await Reporte.findOne({
            _id: req.params.id,
            generado_por: req.usuario._id
        });

        if (!reporte) {
            return res.status(404).json({
                success: false,
                message: 'Reporte no encontrado'
            });
        }

        reporte.activo = false;
        reporte.deletedAt = new Date();
        await reporte.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'eliminar',
            entidad: 'reporte',
            entidad_id: reporte._id,
            entidad_nombre: reporte.nombre,
            descripcion: `EliminaciÃ³n de reporte: ${reporte.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'Reporte eliminado exitosamente'
        });
    } catch (error) {
        console.error('Error al eliminar reporte:', error);
        res.status(500).json({
            success: false,
            message: 'Error al eliminar reporte'
        });
    }
});

/**
 * POST /api/reportes/:id([0-9a-fA-F]{24})/toggle-favorito
 * Marcar/Desmarcar como favorito
 */
router.post('/:id([0-9a-fA-F]{24})/toggle-favorito', async (req, res) => {
    try {
        const reporte = await Reporte.findOne({
            _id: req.params.id,
            generado_por: req.usuario._id,
            activo: true
        });

        if (!reporte) {
            return res.status(404).json({
                success: false,
                message: 'Reporte no encontrado'
            });
        }

        const nuevoEstado = reporte.toggleFavorito();
        await reporte.save();

        res.json({
            success: true,
            message: `Reporte ${nuevoEstado ? 'marcado' : 'desmarcado'} como favorito`,
            data: { favorito: nuevoEstado }
        });
    } catch (error) {
        console.error('Error al cambiar favorito:', error);
        res.status(500).json({
            success: false,
            message: 'Error al cambiar favorito'
        });
    }
});

/**
 * GET /api/reportes/stats
 * EstadÃ­sticas de reportes
 */
router.post('/:id([0-9a-fA-F]{24})/duplicate', async (req, res) => {
    try {
        const reporteOriginal = await Reporte.findOne({
            _id: req.params.id,
            generado_por: req.usuario._id,
            activo: true
        });

        if (!reporteOriginal) {
            return res.status(404).json({
                success: false,
                message: 'Reporte no encontrado'
            });
        }

        const nuevoReporte = new Reporte({
            ...reporteOriginal.toObject(),
            _id: undefined,
            nombre: `${reporteOriginal.nombre} (copia)`,
            es_template: req.body.es_template || false,
            generado_por: req.usuario._id,
            fecha_generacion: new Date(),
            veces_generado: 0,
            historial_ejecuciones: [],
            favorito: false
        });

        await nuevoReporte.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'crear',
            entidad: 'reporte',
            entidad_id: nuevoReporte._id,
            entidad_nombre: nuevoReporte.nombre,
            descripcion: `Reporte duplicado de: ${reporteOriginal.nombre}`,
            req
        });

        res.status(201).json({
            success: true,
            message: 'Reporte duplicado exitosamente',
            data: nuevoReporte
        });
    } catch (error) {
        console.error('Error al duplicar reporte:', error);
        res.status(500).json({
            success: false,
            message: 'Error al duplicar reporte'
        });
    }
});

/**
 * POST /api/reportes/execute-scheduled
 * Ejecutar reportes programados (endpoint para cron)
 */
router.post('/execute-scheduled', verificarRol('ing_sistema', 'admin'), async (req, res) => {
    try {
        const pendientes = await Reporte.getPendientesEjecucion();
        const resultados = [];

        for (const reporte of pendientes) {
            try {
                // Generar reporte
                const filtros = reporte.parametros || {};
                const reporteData = await generarReporte(reporte.tipo, {
                    filtros,
                    formato: reporte.formato
                });

                const resultado = await convertirFormato(reporteData, reporte.formato);

                // Actualizar reporte
                const tenantId = String(req.usuario.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
                if (!tenantId) throw new Error('Empresa no asignada');
                const reportDir = path.join(__dirname, '..', '..', 'uploads', tenantId, 'reportes');
                fs.mkdirSync(reportDir, { recursive: true });
                const fileName = randomFileName(`reporte-${reporte._id}`, `.${resultado.extension}`);
                const filePath = path.join(reportDir, fileName);
                const content = Buffer.isBuffer(resultado.data) ? resultado.data : Buffer.from(typeof resultado.data === 'string' ? resultado.data : JSON.stringify(resultado.data, null, 2), 'utf8');
                fs.writeFileSync(filePath, content, { flag: 'wx' });
                reporte.resultado = reporteData;
                reporte.url_archivo = `/api/files/reportes/${encodeURIComponent(fileName)}`;
                reporte.tamanio_archivo = content.length;
                reporte.veces_generado += 1;
                reporte.fecha_generacion = new Date();

                reporte.registrarEjecucion(
                    true,
                    'EjecuciÃ³n programada automÃ¡tica',
                    reporteData.total || 0,
                    reporte.url_archivo,
                    reporte.tamanio_archivo,
                    reporte.programacion.email_destinatarios || []
                );

                await reporte.save();

                // Enviar email si hay destinatarios
                if (reporte.programacion.email_destinatarios?.length > 0) {
                    try {
                        const attachments = [{
                            filename: `${reporte.nombre}.${resultado.extension}`,
                            content: resultado.data,
                            contentType: resultado.contentType
                        }];

                        await sendReport(
                            reporte.programacion.email_destinatarios.join(','),
                            `Reporte AutomÃ¡tico: ${reporte.nombre}`,
                            `<h1>${reporteData.titulo}</h1>
                             <p>Reporte generado automÃ¡ticamente segÃºn programaciÃ³n.</p>
                             <ul>
                                 <li><strong>Total registros:</strong> ${reporteData.total}</li>
                                 <li><strong>Formato:</strong> ${reporte.formato}</li>
                                 <li><strong>Generado:</strong> ${new Date().toLocaleString('es-CO')}</li>
                             </ul>`,
                            attachments
                        );
                    } catch (emailError) {
                        console.warn('âš ï¸ Error enviando email programado:', emailError.message);
                    }
                }

                resultados.push({
                    reporte: reporte._id,
                    nombre: reporte.nombre,
                    exitoso: true,
                    registros: reporteData.total
                });

            } catch (error) {
                console.error(`âŒ Error ejecutando reporte ${reporte._id}:`, error);
                
                reporte.registrarEjecucion(
                    false,
                    `Error: ${error.message}`,
                    0,
                    '',
                    0,
                    []
                );
                await reporte.save();

                resultados.push({
                    reporte: reporte._id,
                    nombre: reporte.nombre,
                    exitoso: false,
                    error: error.message
                });
            }
        }

        res.json({
            success: true,
            message: `${resultados.length} reportes programados ejecutados`,
            data: {
                total: resultados.length,
                exitosos: resultados.filter(r => r.exitoso).length,
                fallidos: resultados.filter(r => !r.exitoso).length,
                detalles: resultados
            }
        });
    } catch (error) {
        console.error('Error ejecutando reportes programados:', error);
        res.status(500).json({
            success: false,
            message: 'Error al ejecutar reportes programados'
        });
    }
});

module.exports = router;
