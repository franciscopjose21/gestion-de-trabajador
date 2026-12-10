/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE AUDITORÍA
 * ============================================
 */

const express = require('express');
const router = express.Router();
const Auditoria = require('../models/Auditoria');
const { verificarToken, verificarRol, verificarPermiso } = require('../middlewares/auth');

router.use(verificarToken);
router.use(verificarPermiso('auditoria', 'read'));
router.use(verificarRol('ing_sistema', 'admin', 'jefe_general'));

router.get('/', async (req, res) => {
    try {
        const { page = 1, limit = 50, accion, entidad, usuario_id, desde, hasta } = req.query;
        const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
        const filter = {};
        if (accion) filter.accion = accion;
        if (entidad) filter.entidad = entidad;
        if (usuario_id) filter.usuario_id = usuario_id;
        if (desde || hasta) {
            filter.createdAt = {};
            if (desde) { const d = new Date(desde); if (Number.isNaN(d.getTime())) return res.status(400).json({ success:false, message:'Fecha desde inválida' }); filter.createdAt.$gte = d; }
            if (hasta) { const d = new Date(hasta); if (Number.isNaN(d.getTime())) return res.status(400).json({ success:false, message:'Fecha hasta inválida' }); d.setHours(23,59,59,999); filter.createdAt.$lte = d; }
            if (filter.createdAt.$gte && filter.createdAt.$lte && filter.createdAt.$gte > filter.createdAt.$lte) return res.status(400).json({ success:false, message:'Rango de fechas inválido' });
        }

        const safePage = Math.max(parseInt(page, 10) || 1, 1);
        const skip = (safePage - 1) * safeLimit;
        const [logs, total] = await Promise.all([
            Auditoria.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(safeLimit),
            Auditoria.countDocuments(filter)
        ]);

        res.json({
            success: true,
            data: { logs, pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) } }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al obtener auditoría' });
    }
});

module.exports = router;

