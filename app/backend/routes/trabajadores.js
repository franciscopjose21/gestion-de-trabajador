/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE TRABAJADORES MEJORADAS
 * ============================================
 * CRUD completo + bÃºsqueda + filtros + import/export
 * + Importar desde Excel
 * + Exportar a Excel/CSV
 * + BÃºsqueda avanzada
 * + EstadÃ­sticas detalladas
 * + Historial de cambios
 * ============================================
 */

const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const Trabajador = require('../models/Trabajador');
const { verificarToken, verificarRol, verificarPermisoPorMetodo } = require('../middlewares/auth');
const { registrarAuditoria } = require('../middlewares/auditoria');
const { pickAllowed, projectWorkerForUser, projectWorkersForUser, normalizeEmailField, hasValidFileSignature, escapeRegex } = require('../utils/security');

// ============================================
// CONFIGURACIÃ“N DE MULTER PARA EXCEL
// ============================================
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'temp');
            if (!fs.existsSync(uploadDir)) {
                fs.mkdirSync(uploadDir, { recursive: true });
            }
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => {
            const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const ext = path.extname(file.originalname).toLowerCase();
            cb(null, `import-${unique}${ext}`);
        }
    }),
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'text/csv'
        ];
        if (allowedTypes.includes(file.mimetype) || 
            file.originalname.endsWith('.xlsx') || 
            file.originalname.endsWith('.xls') || 
            file.originalname.endsWith('.csv')) {
            cb(null, true);
        } else {
            cb(new Error('Formato de archivo no permitido. Use .xlsx, .xls o .csv'));
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});

// Todos los endpoints requieren autenticaciÃ³n
router.use(verificarToken);
router.use(verificarPermisoPorMetodo('trabajadores'));

// ============================================
// ENDPOINTS CRUD (MANTENIDOS)
// ============================================

/**
 * GET /api/trabajadores
 * Listar trabajadores con filtros avanzados
 */
router.get('/', [
    query('page').optional().isInt({ min: 1 }).withMessage('PÃ¡gina debe ser un nÃºmero positivo'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('LÃ­mite debe ser entre 1 y 100'),
    query('search').optional().isString().trim(),
    query('estado').optional().isIn(['activo', 'inactivo']),
    query('rol').optional().isString(),
    query('turno').optional().isString(),
    query('barrio').optional().isString(),
    query('disponible').optional().isBoolean(),
    query('sortBy').optional().isString(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
    query('fechaInicio').optional().isISO8601(),
    query('fechaFin').optional().isISO8601(),
    query('minEdad').optional().isInt({ min: 0 }),
    query('maxEdad').optional().isInt({ min: 0 })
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
            estado,
            rol,
            turno,
            barrio,
            disponible,
            sortBy = 'primer_apellido',
            sortOrder = 'asc',
            fechaInicio,
            fechaFin,
            minEdad,
            maxEdad
        } = req.query;

        // Construir filtro
        const filter = {};

        // BÃºsqueda
        if (search) {
            filter.$or = [
                { primer_nombre: { $regex: escapeRegex(search), $options: 'i' } },
                { primer_apellido: { $regex: escapeRegex(search), $options: 'i' } },
                { cedula: { $regex: escapeRegex(search), $options: 'i' } },
                { celular: { $regex: escapeRegex(search), $options: 'i' } },
                { correo: { $regex: escapeRegex(search), $options: 'i' } },
                { barrio: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }

        // Filtros bÃ¡sicos
        if (estado) filter.activo = estado === 'activo';
        if (rol) filter.rol = rol;
        if (turno) filter.turno = turno;
        if (barrio) filter.barrio = { $regex: barrio, $options: 'i' };
        if (disponible !== undefined) filter.disponible = disponible === 'true';

        // Filtro por fecha de ingreso
        if (fechaInicio || fechaFin) {
            filter.fecha_ingreso = {};
            if (fechaInicio) filter.fecha_ingreso.$gte = new Date(fechaInicio);
            if (fechaFin) filter.fecha_ingreso.$lte = new Date(fechaFin);
        }

        // Filtro por edad (calculada)
        if (minEdad || maxEdad) {
            // Calcular fechas de nacimiento correspondientes
            const hoy = new Date();
            if (minEdad) {
                const fechaMin = new Date(hoy);
                fechaMin.setFullYear(fechaMin.getFullYear() - parseInt(maxEdad || 100));
                filter.fecha_nacimiento = { $lte: fechaMin.toISOString().split('T')[0] };
            }
            if (maxEdad) {
                const fechaMax = new Date(hoy);
                fechaMax.setFullYear(fechaMax.getFullYear() - parseInt(minEdad || 0));
                if (filter.fecha_nacimiento) {
                    filter.fecha_nacimiento.$gte = fechaMax.toISOString().split('T')[0];
                } else {
                    filter.fecha_nacimiento = { $gte: fechaMax.toISOString().split('T')[0] };
                }
            }
        }

        // PaginaciÃ³n
        const safePage = Math.max(parseInt(page, 10) || 1, 1);
        const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
        const allowedSortFields = new Set(['primer_nombre','primer_apellido','cedula','fecha_ingreso','createdAt','rol','barrio']);
        const safeSortBy = allowedSortFields.has(sortBy) ? sortBy : 'primer_apellido';
        const skip = (safePage - 1) * safeLimit;
        const sortObj = { [safeSortBy]: sortOrder === 'asc' ? 1 : -1 };

        const [trabajadores, total] = await Promise.all([
            Trabajador.find(filter)
                .sort(sortObj)
                .skip(skip)
                .limit(safeLimit)
                .populate('registrado_por', 'nombre username')
                .populate('evaluaciones.evaluador', 'nombre'),
            Trabajador.countDocuments(filter)
        ]);

        res.json({
            success: true,
            data: {
                trabajadores: projectWorkersForUser(trabajadores, req.usuario),
                pagination: {
                    page: safePage,
                    limit: safeLimit,
                    total,
                    pages: Math.ceil(total / safeLimit)
                },
                filters: {
                    search,
                    estado,
                    rol,
                    turno,
                    barrio,
                    disponible,
                    fechaInicio,
                    fechaFin,
                    minEdad,
                    maxEdad
                }
            }
        });
    } catch (error) {
        console.error('Error al listar trabajadores:', error);
        res.status(500).json({
            success: false,
            message: 'Error al listar trabajadores'
        });
    }
});

/**
 * GET /api/trabajadores/:id([0-9a-fA-F]{24})
 * Obtener trabajador por ID con historial
 */
router.get('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const trabajador = await Trabajador.findById(req.params.id)
            .populate('registrado_por', 'nombre username')
            .populate('evaluaciones.evaluador', 'nombre username')
            .populate('asignaciones', 'id_unico nombre lugar_id fecha_inicio fecha_fin estado');

        if (!trabajador) {
            return res.status(404).json({
                success: false,
                message: 'Trabajador no encontrado'
            });
        }

        // Obtener asignaciones actuales
        const asignacionActual = trabajador.asignacion_actual 
            ? await Trabajador.populate(trabajador, { 
                path: 'asignacion_actual',
                populate: { path: 'lugar_id', select: 'nombre direccion' }
              })
            : null;

        res.json({
            success: true,
            data: {
                ...projectWorkerForUser(trabajador, req.usuario),
                asignacion_actual_detalle: asignacionActual?.asignacion_actual || null
            }
        });
    } catch (error) {
        console.error('Error al obtener trabajador:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener trabajador'
        });
    }
});

/**
 * POST /api/trabajadores
 * Crear trabajador
 */
router.post('/', [
    body('primer_nombre').notEmpty().trim(),
    body('primer_apellido').notEmpty().trim(),
    body('cedula').notEmpty().trim(),
    body('celular').notEmpty().trim(),
    body('email').optional().isEmail().withMessage('Email invÃ¡lido'),
    body('fecha_ingreso').optional().isISO8601().withMessage('Fecha invÃ¡lida')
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

        // Verificar cÃ©dula duplicada
        const existente = await Trabajador.findOne({ cedula: req.body.cedula });
        if (existente) {
            return res.status(400).json({
                success: false,
                message: 'Ya existe un trabajador con esta cÃ©dula'
            });
        }

        const normalizedBody = normalizeEmailField(req.body);
        if (normalizedBody.correo) {
            const emailExistente = await Trabajador.findOne({ correo: normalizedBody.correo });
            if (emailExistente) {
                return res.status(400).json({ success: false, message: 'Ya existe un trabajador con este email' });
            }
        }

        const allowedFields = [
            'primer_nombre','segundo_nombre','primer_apellido','segundo_apellido','cedula','fecha_nacimiento','sexo',
            'edad','foto','estado_civil','nacionalidad','lugar_nacimiento','celular','telefono_fijo','correo',
            'correo_alternativo','direccion','barrio','ciudad','departamento','contactos_emergencia','rol','turno',
            'lugar','disponible','fecha_ingreso','fecha_retiro','tipo_contrato','salario_base','salario_diario',
            'cargo','area','departamento_laboral','experiencia_laboral','habilidades','certificaciones','idiomas',
            'arl','eps','tipo_sangre','alergias','enfermedades_preexistentes','medicamentos','peso','altura',
            'talla_ropa','talla_calzado','documentos','evaluaciones','notas_internas'
        ];
        const safeData = pickAllowed(normalizedBody, allowedFields);
        const trabajador = new Trabajador({
            ...safeData,
            id_unico: `TRAB-${Date.now().toString(36).toUpperCase()}`,
            registrado_por: req.usuario._id,
            fecha_registro: new Date(),
            fecha_ingreso: safeData.fecha_ingreso || new Date()
        });

        await trabajador.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'crear',
            entidad: 'trabajador',
            entidad_id: trabajador._id,
            entidad_nombre: trabajador.nombre_completo,
            descripcion: `CreaciÃ³n de trabajador: ${trabajador.nombre_completo}`,
            req
        });

        res.status(201).json({
            success: true,
            message: 'Trabajador creado exitosamente',
            data: projectWorkerForUser(trabajador, req.usuario)
        });
    } catch (error) {
        console.error('Error al crear trabajador:', error);
        res.status(500).json({
            success: false,
            message: 'Error al crear trabajador'
        });
    }
});

/**
 * PUT /api/trabajadores/:id([0-9a-fA-F]{24})
 * Actualizar trabajador con historial
 */
router.put('/:id([0-9a-fA-F]{24})', [
    body('email').optional().isEmail().withMessage('Email inválido'),
    body('motivo_cambio').optional().isString().isLength({ max: 500 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ success: false, message: 'Datos inválidos', errors: errors.array() });
        const trabajadorAnterior = await Trabajador.findById(req.params.id);
        if (!trabajadorAnterior) {
            return res.status(404).json({
                success: false,
                message: 'Trabajador no encontrado'
            });
        }

        // Verificar cÃ©dula duplicada (si cambia)
        if (req.body.cedula && req.body.cedula !== trabajadorAnterior.cedula) {
            const existente = await Trabajador.findOne({ cedula: req.body.cedula });
            if (existente) {
                return res.status(400).json({
                    success: false,
                    message: 'Ya existe un trabajador con esta cÃ©dula'
                });
            }
        }

        const allowedUpdateFields = [
            'primer_nombre','segundo_nombre','primer_apellido','segundo_apellido','cedula','fecha_nacimiento','sexo',
            'edad','foto','estado_civil','nacionalidad','lugar_nacimiento','celular','telefono_fijo','correo',
            'correo_alternativo','direccion','barrio','ciudad','departamento','contactos_emergencia','rol','turno',
            'lugar','disponible','fecha_ingreso','fecha_retiro','tipo_contrato','salario_base','salario_diario',
            'cargo','area','departamento_laboral','experiencia_laboral','habilidades','certificaciones','idiomas',
            'arl','eps','tipo_sangre','alergias','enfermedades_preexistentes','medicamentos','peso','altura',
            'talla_ropa','talla_calzado','documentos','evaluaciones','notas_internas','activo'
        ];
        const normalizedBody = normalizeEmailField(req.body);
        const safeUpdate = pickAllowed(normalizedBody, allowedUpdateFields);
        const motivoCambio = typeof req.body.motivo_cambio === 'string' ? req.body.motivo_cambio.slice(0, 500) : 'Actualización desde API';
        const camposModificados = Object.keys(safeUpdate);
        for (const campo of camposModificados) {
            if (JSON.stringify(trabajadorAnterior[campo]) !== JSON.stringify(safeUpdate[campo])) {
                trabajadorAnterior.registrarCambio(campo, trabajadorAnterior[campo], safeUpdate[campo], req.usuario, motivoCambio);
            }
        }

        const trabajador = await Trabajador.findByIdAndUpdate(
            req.params.id,
            { ...safeUpdate, ultima_actualizacion: new Date(), historial_cambios: trabajadorAnterior.historial_cambios },
            { new: true, runValidators: true }
        );

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'trabajador',
            entidad_id: trabajador._id,
            entidad_nombre: trabajador.nombre_completo,
            descripcion: `ActualizaciÃ³n de trabajador: ${trabajador.nombre_completo}`,
            detalles: {
                cambios: trabajadorAnterior.historial_cambios.slice(-camposModificados.length)
            },
            req
        });

        res.json({
            success: true,
            message: 'Trabajador actualizado exitosamente',
            data: projectWorkerForUser(trabajador, req.usuario)
        });
    } catch (error) {
        console.error('Error al actualizar trabajador:', error);
        res.status(500).json({
            success: false,
            message: 'Error al actualizar trabajador'
        });
    }
});

/**
 * DELETE /api/trabajadores/:id([0-9a-fA-F]{24})
 * Eliminar trabajador (soft delete)
 */
router.delete('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const trabajador = await Trabajador.findByIdAndUpdate(
            req.params.id,
            { 
                activo: false,
                disponible: false,
                deletedAt: new Date()
            },
            { new: true }
        );

        if (!trabajador) {
            return res.status(404).json({
                success: false,
                message: 'Trabajador no encontrado'
            });
        }

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'eliminar',
            entidad: 'trabajador',
            entidad_id: trabajador._id,
            entidad_nombre: trabajador.nombre_completo,
            descripcion: `EliminaciÃ³n de trabajador: ${trabajador.nombre_completo}`,
            req
        });

        res.json({
            success: true,
            message: 'Trabajador eliminado exitosamente'
        });
    } catch (error) {
        console.error('Error al eliminar trabajador:', error);
        res.status(500).json({
            success: false,
            message: 'Error al eliminar trabajador'
        });
    }
});

// ============================================
// NUEVOS ENDPOINTS MEJORADOS
// ============================================

/**
 * POST /api/trabajadores/import
 * Importar trabajadores desde Excel
 */
router.post('/import', verificarRol('admin', 'jefe_general', 'ing_sistema'), upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Archivo no proporcionado'
            });
        }

        if (!hasValidFileSignature(req.file.path, 'excel')) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ success: false, message: 'El contenido del archivo no coincide con un Excel válido' });
        }

        // Leer archivo Excel
        const workbook = XLSX.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

        if (!data || data.length === 0) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({
                success: false,
                message: 'El archivo estÃ¡ vacÃ­o o no tiene datos vÃ¡lidos'
            });
        }

        // Procesar cada fila
        const resultados = {
            total: data.length,
            exitosos: 0,
            errores: 0,
            detalles: []
        };

        // Mapeo de columnas
        const mapeo = {
            'Primer Nombre': 'primer_nombre',
            'Segundo Nombre': 'segundo_nombre',
            'Primer Apellido': 'primer_apellido',
            'Segundo Apellido': 'segundo_apellido',
            'CÃ©dula': 'cedula',
            'Celular': 'celular',
            'Correo': 'correo',
            'Fecha Nacimiento': 'fecha_nacimiento',
            'Sexo': 'sexo',
            'DirecciÃ³n': 'direccion',
            'Barrio': 'barrio',
            'Ciudad': 'ciudad',
            'Rol': 'rol',
            'Turno': 'turno',
            'Fecha Ingreso': 'fecha_ingreso',
            'Tipo Contrato': 'tipo_contrato',
            'Salario Base': 'salario_base',
            'EPS': 'eps',
            'ARL': 'arl',
            'Tipo Sangre': 'tipo_sangre'
        };

        for (const row of data) {
            try {
                const trabajadorData = {};
                let tieneDatos = false;

                for (const [columna, campo] of Object.entries(mapeo)) {
                    if (row[columna] !== undefined && row[columna] !== null && row[columna] !== '') {
                        trabajadorData[campo] = String(row[columna]).trim();
                        tieneDatos = true;
                    }
                }

                if (!tieneDatos) continue;

                // Validaciones bÃ¡sicas
                if (!trabajadorData.primer_nombre || !trabajadorData.primer_apellido || !trabajadorData.cedula) {
                    resultados.errores++;
                    resultados.detalles.push({
                        fila: row,
                        error: 'Faltan campos obligatorios (Nombre, Apellido, CÃ©dula)'
                    });
                    continue;
                }

                // Verificar duplicados
                const existente = await Trabajador.findOne({ cedula: trabajadorData.cedula });
                if (existente) {
                    resultados.errores++;
                    resultados.detalles.push({
                        fila: row,
                        error: `CÃ©dula duplicada: ${trabajadorData.cedula}`
                    });
                    continue;
                }

                // Crear trabajador
                const trabajador = new Trabajador({
                    ...trabajadorData,
                    id_unico: `TRAB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
                    registrado_por: req.usuario._id,
                    fecha_registro: new Date(),
                    fecha_ingreso: trabajadorData.fecha_ingreso || new Date()
                });

                await trabajador.save();
                resultados.exitosos++;
                resultados.detalles.push({
                    fila: row,
                    success: true,
                    trabajador_id: trabajador._id,
                    nombre: trabajador.nombre_completo
                });

            } catch (error) {
                resultados.errores++;
                resultados.detalles.push({
                    fila: row,
                    error: error.message
                });
            }
        }

        // Eliminar archivo temporal
        fs.unlinkSync(req.file.path);

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'importar',
            entidad: 'trabajador',
            descripcion: `ImportaciÃ³n de ${resultados.total} trabajadores desde Excel`,
            detalles: resultados,
            req
        });

        res.json({
            success: true,
            message: `ImportaciÃ³n completada. ${resultados.exitosos} exitosos, ${resultados.errores} errores.`,
            data: resultados
        });

    } catch (error) {
        console.error('Error al importar trabajadores:', error);
        if (req.file && req.file.path) {
            try { fs.unlinkSync(req.file.path); } catch (e) {}
        }
        res.status(500).json({
            success: false,
            message: 'Error al importar trabajadores: ' + error.message
        });
    }
});

/**
 * GET /api/trabajadores/export
 * Exportar trabajadores a Excel
 */
router.get('/export', verificarRol('admin', 'jefe_general', 'ing_sistema'), async (req, res) => {
    try {
        const {
            search = '',
            estado,
            rol,
            turno,
            barrio,
            disponible,
            format = 'excel'
        } = req.query;

        const filter = {};
        if (search) {
            filter.$or = [
                { primer_nombre: { $regex: escapeRegex(search), $options: 'i' } },
                { primer_apellido: { $regex: escapeRegex(search), $options: 'i' } },
                { cedula: { $regex: escapeRegex(search), $options: 'i' } },
                { celular: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }
        if (estado) filter.activo = estado === 'activo';
        if (rol) filter.rol = rol;
        if (turno) filter.turno = turno;
        if (barrio) filter.barrio = { $regex: barrio, $options: 'i' };
        if (disponible !== undefined) filter.disponible = disponible === 'true';

        const trabajadores = await Trabajador.find(filter)
            .sort({ primer_apellido: 1 })
            .populate('registrado_por', 'nombre');

        // Preparar datos para Excel
        const data = trabajadores.map(t => ({
            'ID': t.id_unico,
            'Nombre Completo': t.nombre_completo,
            'CÃ©dula': t.cedula,
            'Celular': t.celular,
            'Correo': t.correo || '',
            'Rol': t.rol,
            'Turno': t.turno,
            'DirecciÃ³n': t.direccion || '',
            'Barrio': t.barrio || '',
            'Ciudad': t.ciudad || 'Cartagena',
            'Fecha Ingreso': t.fecha_ingreso ? new Date(t.fecha_ingreso).toLocaleDateString('es-CO') : '',
            'Disponible': t.disponible ? 'SÃ­' : 'No',
            'Activo': t.activo ? 'SÃ­' : 'No',
            'EPS': t.eps || '',
            'ARL': t.arl || '',
            'Tipo Sangre': t.tipo_sangre || '',
            'Edad': t.edad || '',
            'Registrado Por': t.registrado_por?.nombre || ''
        }));

        // Crear libro de Excel
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, 'Trabajadores');

        // Configurar anchos de columna
        ws['!cols'] = [
            { wch: 15 }, // ID
            { wch: 30 }, // Nombre
            { wch: 15 }, // CÃ©dula
            { wch: 15 }, // Celular
            { wch: 25 }, // Correo
            { wch: 15 }, // Rol
            { wch: 12 }, // Turno
            { wch: 30 }, // DirecciÃ³n
            { wch: 20 }, // Barrio
            { wch: 15 }, // Ciudad
            { wch: 15 }, // Fecha Ingreso
            { wch: 12 }, // Disponible
            { wch: 12 }, // Activo
            { wch: 20 }, // EPS
            { wch: 20 }, // ARL
            { wch: 12 }, // Tipo Sangre
            { wch: 8 },  // Edad
            { wch: 20 }  // Registrado Por
        ];

        const fileName = `trabajadores_${new Date().toISOString().split('T')[0]}`;

        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=${fileName}.csv`);
            const csv = XLSX.utils.sheet_to_csv(ws);
            return res.send(csv);
        }

        // Excel
        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=${fileName}.xlsx`);
        res.send(buffer);

    } catch (error) {
        console.error('Error al exportar trabajadores:', error);
        res.status(500).json({
            success: false,
            message: 'Error al exportar trabajadores'
        });
    }
});

/**
 * GET /api/trabajadores/:id([0-9a-fA-F]{24})/history
 * Obtener historial de cambios de un trabajador
 */
router.get('/:id([0-9a-fA-F]{24})/history', async (req, res) => {
    try {
        const trabajador = await Trabajador.findById(req.params.id)
            .select('historial_cambios nombre_completo');

        if (!trabajador) {
            return res.status(404).json({
                success: false,
                message: 'Trabajador no encontrado'
            });
        }

        res.json({
            success: true,
            data: {
                trabajador: trabajador.nombre_completo,
                historial: trabajador.historial_cambios || [],
                total: trabajador.historial_cambios?.length || 0
            }
        });
    } catch (error) {
        console.error('Error al obtener historial:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener historial'
        });
    }
});

/**
 * GET /api/trabajadores/stats/global
 * EstadÃ­sticas globales mejoradas
 */
router.get('/stats/global', async (req, res) => {
    try {
        const stats = await Trabajador.getStats();

        // Agregar estadÃ­sticas adicionales
        const adicionales = {
            porEdad: await Trabajador.aggregate([
                { $match: { activo: true } },
                { 
                    $group: {
                        _id: {
                            $switch: {
                                branches: [
                                    { case: { $lt: ['$edad', 18] }, then: 'Menor de 18' },
                                    { case: { $lt: ['$edad', 25] }, then: '18-24' },
                                    { case: { $lt: ['$edad', 35] }, then: '25-34' },
                                    { case: { $lt: ['$edad', 45] }, then: '35-44' },
                                    { case: { $lt: ['$edad', 55] }, then: '45-54' }
                                ],
                                default: '55+'
                            }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { '_id': 1 } }
            ]),
            porTipoContrato: await Trabajador.aggregate([
                { $match: { activo: true } },
                { $group: { _id: '$tipo_contrato', count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            porGenero: await Trabajador.aggregate([
                { $match: { activo: true } },
                { $group: { _id: '$sexo', count: { $sum: 1 } } }
            ]),
            antiguedadPromedio: await Trabajador.aggregate([
                { $match: { activo: true } },
                { $project: {
                    antiguedad: {
                        $divide: [
                            { $subtract: [new Date(), '$fecha_ingreso'] },
                            365 * 24 * 60 * 60 * 1000
                        ]
                    }
                }},
                { $group: { _id: null, promedio: { $avg: '$antiguedad' } } }
            ])
        };

        res.json({
            success: true,
            data: {
                ...stats,
                ...adicionales,
                porEdad: adicionales.porEdad,
                porTipoContrato: adicionales.porTipoContrato,
                porGenero: adicionales.porGenero,
                antiguedadPromedio: adicionales.antiguedadPromedio[0]?.promedio || 0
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

module.exports = router;
