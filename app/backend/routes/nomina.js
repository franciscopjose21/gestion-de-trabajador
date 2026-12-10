const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const PDFDocument = require('pdfkit');
const XLSX = require('xlsx');
const mongoose = require('mongoose');
const Nomina = require('../models/Nomina');
const Trabajador = require('../models/Trabajador');
const NominaCalculator = require('../services/nomina/nomina-calculator');
const PayrollSettings = require('../models/PayrollSettings');
const { generatePaySlipPdf } = require('../services/pdfService');
const { prepareDianEnvelope, sendDianEnvelope, getDianStatus } = require('../services/dianService');
const { verificarToken, verificarRol, verificarPermisoPorMetodo } = require('../middlewares/auth');
const { registrarAuditoria } = require('../middlewares/auditoria');

router.use(verificarToken);
router.use(verificarPermisoPorMetodo('nomina'));

async function generarPDF(nominaCompleta) {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ margin: 50, size: 'A4' });
            const chunks = [];
            doc.on('data', c => chunks.push(c));
            doc.on('end', () => resolve(Buffer.concat(chunks)));

            const n = nominaCompleta;
            const trab = n.trabajador || {};
            const dev = n.devengado || {};
            const ded = n.deducciones || {};
            const prest = n.prestaciones || {};

            doc.fontSize(18).font('Helvetica-Bold').text('Sistema de Gestion', { align: 'center' });
            doc.fontSize(12).font('Helvetica').text('LIQUIDACI\u00d3N DE N\u00d3MINA', { align: 'center' });
            doc.moveDown(0.5);
            doc.fontSize(9).text(`Per\u00edodo: ${n.periodo_nombre || ''}`, { align: 'center' });
            doc.text(`Generado: ${new Date().toLocaleString('es-CO')}`, { align: 'center' });
            doc.moveDown();

            doc.font('Helvetica-Bold').fontSize(10).text('DATOS DEL TRABAJADOR');
            doc.font('Helvetica').fontSize(9);
            doc.text(`Nombre: ${trab.nombre_completo || ((trab.primer_nombre||'') + ' ' + (trab.primer_apellido||''))}`);
            doc.text(`C\u00e9dula: ${trab.cedula || ''}`);
            doc.text(`Cargo: ${trab.cargo || trab.rol || ''}`);
            doc.text(`Salario Base: $${(dev.salario_base||0).toLocaleString('es-CO')}`);
            doc.moveDown();

            doc.font('Helvetica-Bold').fontSize(10).text('DEVENGADO');
            doc.font('Helvetica').fontSize(9);
            const itemsDev = [['Salario Base', dev.salario_base||0], ['Auxilio Transporte', dev.auxilio_transporte||0]];
            if (dev.horas_extras && dev.horas_extras.total > 0) itemsDev.push(['Horas Extras', dev.horas_extras.total]);
            if (dev.comisiones) itemsDev.push(['Comisiones', dev.comisiones]);
            if (dev.viaticos) itemsDev.push(['Vi\u00e1ticos', dev.viaticos]);
            (dev.bonificaciones||[]).forEach(b => itemsDev.push(['Bonif: '+b.concepto, b.valor]));
            (dev.otros_pagos||[]).forEach(o => itemsDev.push(['Otro: '+o.concepto, o.valor]));

            itemsDev.forEach((item, i) => {
                doc.text(item[0], 50, doc.y);
                doc.text('$'+ (item[1]||0).toLocaleString('es-CO'), 350, doc.y-15, { width: 100, align: 'right' });
                if (i < itemsDev.length-1) doc.moveDown(0.5);
            });
            doc.moveDown();
            doc.font('Helvetica-Bold');
            doc.text('Total Devengado:', 50, doc.y);
            doc.text('$'+ (dev.total_devengado||0).toLocaleString('es-CO'), 350, doc.y-15, { width: 100, align: 'right' });
            doc.moveDown();

            doc.font('Helvetica-Bold').fontSize(10).text('DEDUCCIONES');
            doc.font('Helvetica').fontSize(9);
            const itemsDed = [['Salud EPS (4%)', ded.salud_eps||0], ['Pensi\u00f3n AFP (4%)', ded.pension_afp||0]];
            if (ded.fondo_solidaridad > 0) itemsDed.push(['Fdo Solidaridad', ded.fondo_solidaridad]);
            if (ded.retencion_fuente > 0) itemsDed.push(['Retenci\u00f3n Fuente', ded.retencion_fuente]);
            if (ded.embargos > 0) itemsDed.push(['Embargos', ded.embargos]);
            if (ded.prestamos > 0) itemsDed.push(['Pr\u00e9stamos', ded.prestamos]);
            if (ded.libranzas > 0) itemsDed.push(['Libranzas', ded.libranzas]);
            (ded.otras_deducciones||[]).forEach(o => itemsDed.push(['Ded: '+o.concepto, o.valor]));

            itemsDed.forEach((item, i) => {
                doc.text(item[0], 50, doc.y);
                doc.text('$'+ (item[1]||0).toLocaleString('es-CO'), 350, doc.y-15, { width: 100, align: 'right' });
                if (i < itemsDed.length-1) doc.moveDown(0.5);
            });
            doc.moveDown();
            doc.font('Helvetica-Bold');
            doc.text('Total Deducciones:', 50, doc.y);
            doc.text('$'+ (ded.total_deducciones||0).toLocaleString('es-CO'), 350, doc.y-15, { width: 100, align: 'right' });
            doc.moveDown();

            doc.moveDown();
            doc.fontSize(14).font('Helvetica-Bold').text('NETO A PAGAR: $'+ (n.neto_pagar||0).toLocaleString('es-CO'), { align: 'center' });
            doc.moveDown();

            doc.fontSize(10).font('Helvetica-Bold').text('PRESTACIONES SOCIALES (Provisi\u00f3n)');
            doc.font('Helvetica').fontSize(9);
            doc.text('Prima de Servicios: $'+ (prest.prima_servicios||0).toLocaleString('es-CO'));
            doc.text('Cesant\u00edas: $'+ (prest.cesantias||0).toLocaleString('es-CO'));
            doc.text('Intereses Cesant\u00edas: $'+ (prest.intereses_cesantias||0).toLocaleString('es-CO'));
            doc.text('Vacaciones: $'+ (prest.vacaciones||0).toLocaleString('es-CO'));
            doc.font('Helvetica-Bold');
            doc.text('Total Prestaciones: $'+ (prest.total_prestaciones||0).toLocaleString('es-CO'));
            doc.moveDown();

            doc.fontSize(9).font('Helvetica-Bold').text('COSTO TOTAL EMPLEADOR: $ '+ (n.total_empleador||0).toLocaleString('es-CO'), { align: 'center' });
            doc.moveDown();
            doc.fontSize(8).font('Helvetica').text('Estado: '+ (n.estado||'Borrador') + ' | ID: '+ (n.id_unico||n._id), { align: 'center' });
            doc.fontSize(7).text('Este documento es una representaci\u00f3n de la liquidaci\u00f3n de n\u00f3mina.', { align: 'center' });

            doc.end();
        } catch (err) { reject(err); }
    });
}

// ============================================
// LISTAR NÓMINAS
// ============================================
router.get('/', async (req, res) => {
    try {
        const { page=1, limit=50, year, mes, estado, trabajador_id, search } = req.query;
        const safePage = Math.max(parseInt(page, 10) || 1, 1);
        const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
        const filter = { activo: true };
        if (year) filter['periodo.year'] = parseInt(year);
        if (mes) filter['periodo.mes'] = parseInt(mes);
        if (estado) filter.estado = estado;
        if (trabajador_id) filter.trabajador_id = trabajador_id;

        const skip = (safePage - 1) * safeLimit;

        if (search) {
            const trabajadores = await Trabajador.find({
                '$or': [
                    { primer_nombre: { '$regex': search, '$options': 'i' } },
                    { primer_apellido: { '$regex': search, '$options': 'i' } },
                    { cedula: { '$regex': search, '$options': 'i' } }
                ]
            }).select('_id');
            filter.trabajador_id = { '$in': trabajadores.map(t=>t._id) };
        }

        const [nominas, total] = await Promise.all([
            Nomina.find(filter)
                .sort({ 'periodo.year': -1, 'periodo.mes': -1 })
                .skip(skip).limit(safeLimit)
                .populate('trabajador_id', 'primer_nombre primer_apellido cedula cargo salario_base'),
            Nomina.countDocuments(filter)
        ]);

        res.json({
            success: true,
            data: { nominas, pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total/safeLimit) } }
        });
    } catch (error) {
        console.error('Error listando nominas:', error);
        res.status(500).json({ success: false, message: 'Error al listar n\u00f3minas' });
    }
});

// ============================================
// ESTADÍSTICAS
// ============================================
router.get('/stats', async (req, res) => {
    try {
        const { year, mes } = req.query;
        const stats = await Nomina.getStats(year && parseInt(year), mes && parseInt(mes));
        const hoy = new Date();
        const statsMes = await Nomina.getStats(hoy.getFullYear(), hoy.getMonth()+1);
        const statsMesAnterior = hoy.getMonth() === 0
            ? await Nomina.getStats(hoy.getFullYear()-1, 12)
            : await Nomina.getStats(hoy.getFullYear(), hoy.getMonth());

        res.json({
            success: true,
            data: {
                ...stats,
                mes_actual: statsMes,
                mes_anterior: statsMesAnterior,
                variacion: statsMesAnterior.total_neto > 0
                    ? ((statsMes.total_neto - statsMesAnterior.total_neto) / statsMesAnterior.total_neto * 100).toFixed(2)
                    : 0
            }
        });
    } catch (error) {
        console.error('Error stats nomina:', error);
        res.status(500).json({ success: false, message: 'Error al obtener estad\u00edsticas' });
    }
});

// ============================================
// LIQUIDAR PREVISUALIZACIÓN (GET)
// ============================================
router.get('/liquidar/:trabajadorId', async (req, res) => {
    try {
        const trabajador = await Trabajador.findById(req.params.trabajadorId);
        if (!trabajador) return res.status(404).json({ success: false, message: 'Trabajador no encontrado' });

        const options = req.query;
        const resultado = await NominaCalculator.liquidarMensualAsync(trabajador, {
            horas_extras: { diurnas: parseInt(options.hd)||0, nocturnas: parseInt(options.hn)||0, festivas: parseInt(options.hf)||0, recargo_nocturno: parseInt(options.hr)||0 },
            dias_laborados: parseInt(options.dias) || 30,
            riesgo_arl: parseInt(options.riesgo) || 3,
            bonificaciones: options.bonos ? JSON.parse(options.bonos) : [],
            comisiones: parseFloat(options.comisiones) || 0,
            viaticos: parseFloat(options.viaticos) || 0,
            prestamos: parseFloat(options.prestamos) || 0,
            libranzas: parseFloat(options.libranzas) || 0
        });

        res.json({ success: true, data: resultado });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al liquidar' });
    }
});

// ============================================
// CREAR NÓMINA
// ============================================
router.post('/crear', [
    body('trabajador_id').notEmpty(),
    body('periodo.year').isInt(),
    body('periodo.mes').isInt({min:1,max:12})
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ success: false, message: 'Datos inv\u00e1lidos', errors: errors.array() });

        const { trabajador_id, periodo, opciones } = req.body;
        const trabajador = await Trabajador.findById(trabajador_id);
        if (!trabajador) return res.status(404).json({ success: false, message: 'Trabajador no encontrado' });

        const existente = await Nomina.findOne({ trabajador_id, 'periodo.year': periodo.year, 'periodo.mes': periodo.mes, activo: true });
        if (existente) return res.status(400).json({ success: false, message: 'Ya existe n\u00f3mina para este trabajador en el per\u00edodo' });

        const liquidacion = await NominaCalculator.liquidarMensualAsync(trabajador, {
            horas_extras: opciones?.horas_extras || {}, dias_laborados: periodo.dias_laborados || 30,
            riesgo_arl: opciones?.riesgo_arl || 3, bonificaciones: opciones?.bonificaciones || [],
            comisiones: opciones?.comisiones || 0, viaticos: opciones?.viaticos || 0,
            otros_pagos: opciones?.otros_pagos || [], embargos: opciones?.embargos || 0,
            prestamos: opciones?.prestamos || 0, libranzas: opciones?.libranzas || 0,
            otras_deducciones: opciones?.otras_deducciones || []
        });

        const nomina = new Nomina({
            id_unico: 'NOM-'+Date.now().toString(36).toUpperCase(),
            trabajador_id, periodo: { ...liquidacion.periodo, year: periodo.year, mes: periodo.mes,
                fecha_inicio: new Date(periodo.year, periodo.mes-1, 1),
                fecha_fin: new Date(periodo.year, periodo.mes, 0) },
            devengado: liquidacion.devengado, deducciones: liquidacion.deducciones,
            prestaciones: liquidacion.prestaciones, total_empleado: liquidacion.total_empleado,
            total_empleador: liquidacion.total_empleador, neto_pagar: liquidacion.neto_pagar,
            estado: 'borrador', notas: opciones?.notas || '', creado_por: req.usuario._id,
            metodo_pago: opciones?.metodo_pago || 'transferencia',
            payrollSettingsId: liquidacion._payrollSettings?.id,
            payrollSettingsVersion: liquidacion._payrollSettings?.version || '',
            payrollSettingsEffectiveFrom: liquidacion._payrollSettings?.effectiveFrom
        });
        nomina.historial_estados.push({ estado: 'borrador', fecha: new Date(), usuario_id: req.usuario._id, usuario_nombre: req.usuario.nombre, motivo: 'Creaci\u00f3n de n\u00f3mina' });
        await nomina.save();

        await registrarAuditoria({
            usuario: req.usuario, accion: 'crear', entidad: 'nomina',
            entidad_id: nomina._id, entidad_nombre: nomina.periodo_nombre,
            descripcion: 'N\u00f3mina creada para '+trabajador.nombre_completo+' - '+nomina.periodo_nombre, req
        });

        res.status(201).json({ success: true, message: 'N\u00f3mina creada exitosamente', data: nomina });
    } catch (error) {
        console.error('Error creando nomina:', error);
        res.status(500).json({ success: false, message: 'Error al crear n\u00f3mina' });
    }
});

// ============================================
// OBTENER NÓMINA POR ID
// ============================================
router.get('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const nomina = await Nomina.findById(req.params.id)
            .populate('trabajador_id')
            .populate('historial_estados.usuario_id', 'nombre')
            .populate('creado_por', 'nombre');
        if (!nomina) return res.status(404).json({ success: false, message: 'N\u00f3mina no encontrada' });
        res.json({ success: true, data: nomina });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al obtener n\u00f3mina' });
    }
});

// ============================================
// ACTUALIZAR NÓMINA
// ============================================
router.put('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const nomina = await Nomina.findById(req.params.id);
        if (!nomina) return res.status(404).json({ success: false, message: 'N\u00f3mina no encontrada' });
        if (nomina.estado !== 'borrador') return res.status(400).json({ success: false, message: 'Solo se puede editar n\u00f3minas en borrador' });

        if (req.body.devengado) Object.assign(nomina.devengado, req.body.devengado);
        if (req.body.deducciones) Object.assign(nomina.deducciones, req.body.deducciones);
        if (req.body.notas !== undefined) nomina.notas = req.body.notas;
        if (req.body.metodo_pago) nomina.metodo_pago = req.body.metodo_pago;
        await nomina.save();

        res.json({ success: true, message: 'N\u00f3mina actualizada', data: nomina });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar n\u00f3mina' });
    }
});

// ============================================
// CAMBIAR ESTADO
// ============================================
router.put('/:id([0-9a-fA-F]{24})/estado', [
    body('estado').isIn(['pendiente_aprobar','aprobada','rechazada','pagada','anulada']),
    body('motivo').optional().isString()
], async (req, res) => {
    try {
        const nomina = await Nomina.findById(req.params.id);
        if (!nomina) return res.status(404).json({ success: false, message: 'N\u00f3mina no encontrada' });

        nomina.cambiarEstado(req.body.estado, req.usuario, req.body.motivo);
        await nomina.save();

        await registrarAuditoria({
            usuario: req.usuario, accion: 'actualizar', entidad: 'nomina',
            entidad_id: nomina._id, entidad_nombre: nomina.periodo_nombre,
            descripcion: 'Estado cambiado a: '+req.body.estado, req
        });

        res.json({ success: true, message: 'Estado actualizado exitosamente', data: nomina });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al cambiar estado' });
    }
});

// ============================================
// GENERAR PDF (original v14)
// ============================================
router.get('/:id([0-9a-fA-F]{24})/pdf', async (req, res) => {
    try {
        const nomina = await Nomina.findById(req.params.id).populate('trabajador_id');
        if (!nomina) return res.status(404).json({ success: false, message: 'N\u00f3mina no encontrada' });

        const pdf = await generarPDF(nomina);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="nomina-'+nomina.id_unico+'.pdf"');
        res.send(pdf);
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al generar PDF' });
    }
});

// ============================================
// GENERAR PDF MEJORADO (desde pdfService.js - v10 mejorado)
// ============================================
router.get('/:id([0-9a-fA-F]{24})/pdf-mejorado', async (req, res) => {
    try {
        const nomina = await Nomina.findById(req.params.id).populate('trabajador_id');
        if (!nomina) return res.status(404).json({ success: false, message: 'N\u00f3mina no encontrada' });

        const pdf = await generatePaySlipPdf(nomina, nomina.trabajador_id);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="colilla-'+nomina.id_unico+'.pdf"');
        res.send(pdf);
    } catch (error) {
        console.error('Error al generar PDF mejorado:', error);
        res.status(500).json({ success: false, message: 'Error al generar PDF mejorado' });
    }
});

// ============================================
// EXPORTAR TODAS A EXCEL
// ============================================
router.get('/export/all', async (req, res) => {
    try {
        const { year, mes, estado } = req.query;
        const filter = { activo: true };
        if (year) filter['periodo.year'] = parseInt(year);
        if (mes) filter['periodo.mes'] = parseInt(mes);
        if (estado) filter.estado = estado;

        const nominas = await Nomina.find(filter)
            .populate('trabajador_id', 'primer_nombre primer_apellido cedula cargo salario_base')
            .sort({ 'periodo.year': -1, 'periodo.mes': -1 });

        const data = nominas.map(n => ({
            'ID': n.id_unico,
            'Trabajador': n.trabajador_id?.nombre_completo || '',
            'C\u00e9dula': n.trabajador_id?.cedula || '',
            'Cargo': n.trabajador_id?.cargo || '',
            'Per\u00edodo': n.periodo_nombre,
            'Salario Base': n.devengado?.salario_base || 0,
            'Auxilio Transporte': n.devengado?.auxilio_transporte || 0,
            'Total Devengado': n.devengado?.total_devengado || 0,
            'Salud EPS': n.deducciones?.salud_eps || 0,
            'Pensi\u00f3n AFP': n.deducciones?.pension_afp || 0,
            'Retenci\u00f3n Fuente': n.deducciones?.retencion_fuente || 0,
            'Total Deducciones': n.deducciones?.total_deducciones || 0,
            'Neto a Pagar': n.neto_pagar || 0,
            'Prima Servicios': n.prestaciones?.prima_servicios || 0,
            'Cesant\u00edas': n.prestaciones?.cesantias || 0,
            'Vacaciones': n.prestaciones?.vacaciones || 0,
            'Costo Empleador': n.total_empleador || 0,
            'Estado': n.estado,
            'M\u00e9todo Pago': n.metodo_pago
        }));

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, 'N\u00f3minas');

        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="nominas.xlsx"');
        res.send(buffer);
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al exportar n\u00f3minas' });
    }
});

// ============================================
// LIQUIDACIÓN MÚLTIPLE
// ============================================
router.post('/liquidar-multiple', verificarRol('admin','jefe_general','ing_sistema'), async (req, res) => {
    try {
        const { trabajadores_ids, periodo, opciones } = req.body;
        if (!trabajadores_ids?.length) return res.status(400).json({ success: false, message: 'Lista de trabajadores requerida' });

        const year = periodo?.year || new Date().getFullYear();
        const mes = periodo?.mes || (new Date().getMonth()+1);
        const resultados = [];

        for (const id of trabajadores_ids) {
            const trabajador = await Trabajador.findById(id);
            if (!trabajador) { resultados.push({ id, error: 'No encontrado' }); continue; }

            const existente = await Nomina.findOne({ trabajador_id: id, 'periodo.year': year, 'periodo.mes': mes, activo: true });
            if (existente) { resultados.push({ id, error: 'Ya existe n\u00f3mina para este per\u00edodo' }); continue; }

            const liquidacion = await NominaCalculator.liquidarMensualAsync(trabajador, {
                dias_laborados: periodo?.dias_laborados || 30, riesgo_arl: opciones?.riesgo_arl || 3
            });

            const nomina = new Nomina({
                id_unico: 'NOM-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).substr(2,4).toUpperCase(),
                trabajador_id: id,
                periodo: { year, mes, fecha_inicio: new Date(year, mes-1, 1), fecha_fin: new Date(year, mes, 0), dias_laborados: periodo?.dias_laborados || 30 },
                devengado: liquidacion.devengado, deducciones: liquidacion.deducciones, prestaciones: liquidacion.prestaciones,
                total_empleado: liquidacion.total_empleado, total_empleador: liquidacion.total_empleador, neto_pagar: liquidacion.neto_pagar,
                estado: 'borrador', creado_por: req.usuario._id,
                payrollSettingsId: liquidacion._payrollSettings?.id,
                payrollSettingsVersion: liquidacion._payrollSettings?.version || '',
                payrollSettingsEffectiveFrom: liquidacion._payrollSettings?.effectiveFrom
            });
            nomina.historial_estados.push({ estado: 'borrador', fecha: new Date(), usuario_id: req.usuario._id, usuario_nombre: req.usuario.nombre, motivo: 'Liquidaci\u00f3n m\u00faltiple' });
            await nomina.save();
            resultados.push({ id, success: true, neto_pagar: nomina.neto_pagar, nomina_id: nomina._id });
        }

        res.status(201).json({
            success: true,
            message: 'Liquidaci\u00f3n completada: '+resultados.filter(r=>r.success).length+' exitosos, '+resultados.filter(r=>!r.success).length+' errores',
            data: resultados
        });
    } catch (error) {
        console.error('Error liquidaci\u00f3n m\u00faltiple:', error);
        res.status(500).json({ success: false, message: 'Error en liquidaci\u00f3n m\u00faltiple' });
    }
});

// ============================================
// [NUEVO] PREPARAR SOBRE DIAN
// ============================================
router.post('/:id([0-9a-fA-F]{24})/dian', verificarRol('admin','jefe_general','ing_sistema'), async (req, res) => {
    try {
        const envelope = await prepareDianEnvelope(req.params.id);
        res.status(201).json({
            success: true,
            message: 'Sobre DIAN preparado exitosamente',
            data: envelope
        });
    } catch (error) {
        console.error('Error al preparar sobre DIAN:', error);
        res.status(500).json({ success: false, message: 'Error al preparar sobre DIAN: ' + error.message });
    }
});

// ============================================
// [NUEVO] ENVIAR SOBRE DIAN
// ============================================
router.post('/dian/enviar/:envelopeId', verificarRol('admin','jefe_general','ing_sistema'), async (req, res) => {
    try {
        const envelope = await sendDianEnvelope(req.params.envelopeId);
        res.json({
            success: true,
            message: 'Sobre DIAN enviado. Estado: ' + envelope.status,
            data: envelope
        });
    } catch (error) {
        console.error('Error al enviar sobre DIAN:', error);
        res.status(500).json({ success: false, message: 'Error al enviar sobre DIAN' });
    }
});

// ============================================
// [NUEVO] OBTENER ESTADO DIAN
// ============================================
router.get('/dian/status/:payrollId?', async (req, res) => {
    try {
        const envelopes = await getDianStatus(req.params.payrollId);
        res.json({
            success: true,
            data: {
                envelopes,
                total: envelopes.length
            }
        });
    } catch (error) {
        console.error('Error al obtener estado DIAN:', error);
        res.status(500).json({ success: false, message: 'Error al obtener estado DIAN' });
    }
});

// ============================================
// [NUEVO] PAYROLL SETTINGS - OBTENER CONFIGURACIÓN
// ============================================
router.get('/settings/active', async (req, res) => {
    try {
        let settings = await PayrollSettings.getActive(new Date());
        if (!settings) {
            settings = await PayrollSettings.create({});
        }
        res.json({
            success: true,
            data: settings
        });
    } catch (error) {
        console.error('Error al obtener configuracion:', error);
        res.status(500).json({ success: false, message: 'Error al obtener configuraci\u00f3n' });
    }
});

// ============================================
// [NUEVO] PAYROLL SETTINGS - ACTUALIZAR CONFIGURACIÓN
// ============================================
router.put('/settings', verificarRol('admin','jefe_general','ing_sistema'), async (req, res) => {
    try {
        let settings = await PayrollSettings.findOne({ activo: true }).sort({ createdAt: -1 });

        const effectiveFrom = req.body.effectiveFrom ? new Date(req.body.effectiveFrom) : new Date();
        if (settings) {
            // Cerrar la vigencia anterior para poder reconstruir cualquier nómina histórica.
            settings.activo = false;
            if (!settings.effectiveTo || settings.effectiveTo > effectiveFrom) settings.effectiveTo = effectiveFrom;
            await settings.save();
        }

        const allowed = ['minimumWage','transportAllowance','uvt','retentionTable','wageTable','socialRates','overtimeMultipliers','complianceThreshold','nombre','effectiveFrom','effectiveTo','version','source','regulatoryReference'];
        const data = Object.fromEntries(allowed.filter(k => Object.prototype.hasOwnProperty.call(req.body, k)).map(k => [k, req.body[k]]));
        const newSettings = new PayrollSettings({
            ...data,
            effectiveFrom,
            activo: true,
            creado_por: req.usuario._id
        });
        await newSettings.save();

        await registrarAuditoria({
            usuario: req.usuario, accion: 'actualizar', entidad: 'payroll_settings',
            descripcion: 'Configuraci\u00f3n de n\u00f3mina actualizada: SMMLV='+newSettings.minimumWage+', AuxTransporte='+newSettings.transportAllowance, req
        });

        res.json({
            success: true,
            message: 'Configuraci\u00f3n actualizada exitosamente',
            data: newSettings
        });
    } catch (error) {
        console.error('Error al actualizar configuracion:', error);
        res.status(500).json({ success: false, message: 'Error al actualizar configuraci\u00f3n' });
    }
});

// ============================================
// [NUEVO] PAYROLL SETTINGS - HISTORIAL
// ============================================
router.get('/settings/history', async (req, res) => {
    try {
        const settingsHistory = await PayrollSettings.find({})
            .sort({ createdAt: -1 })
            .limit(20);
        res.json({
            success: true,
            data: settingsHistory
        });
    } catch (error) {
        console.error('Error al obtener historial:', error);
        res.status(500).json({ success: false, message: 'Error al obtener historial de configuraciones' });
    }
});

// ============================================
// ELIMINAR NÓMINA (soft delete)
// ============================================
router.delete('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const nomina = await Nomina.findById(req.params.id);
        if (!nomina) return res.status(404).json({ success: false, message: 'N\u00f3mina no encontrada' });
        if (nomina.estado === 'pagada' || nomina.estado === 'aprobada')
            return res.status(400).json({ success: false, message: 'No se puede eliminar una n\u00f3mina pagada o aprobada' });

        nomina.activo = false;
        nomina.deletedAt = new Date();
        await nomina.save();

        await registrarAuditoria({
            usuario: req.usuario, accion: 'eliminar', entidad: 'nomina',
            entidad_id: nomina._id, entidad_nombre: nomina.periodo_nombre,
            descripcion: 'N\u00f3mina eliminada', req
        });

        res.json({ success: true, message: 'N\u00f3mina eliminada exitosamente' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al eliminar n\u00f3mina' });
    }
});

module.exports = router;
