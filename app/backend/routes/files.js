const express = require('express');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const { verificarToken } = require('../middlewares/auth');

const ALLOWED_KINDS = new Set(['lugares', 'reportes', 'temp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.csv', '.xlsx', '.json']);

router.use(verificarToken);

router.get('/:kind/:filename', async (req, res) => {
    try {
        const { kind, filename } = req.params;
        if (!ALLOWED_KINDS.has(kind)) return res.status(404).json({ success: false, message: 'Archivo no encontrado' });
        if (filename !== path.basename(filename)) return res.status(400).json({ success: false, message: 'Nombre de archivo inválido' });
        const ext = path.extname(filename).toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext)) return res.status(403).json({ success: false, message: 'Tipo de archivo no permitido' });

        const tenantId = String(req.usuario.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
        if (!tenantId) return res.status(403).json({ success: false, message: 'Empresa no asignada' });
        const base = path.resolve(__dirname, '..', '..', 'uploads');
        const candidate = path.resolve(base, tenantId, kind, filename);
        if (!candidate.startsWith(path.resolve(base, tenantId, kind) + path.sep)) {
            return res.status(400).json({ success: false, message: 'Ruta de archivo inválida' });
        }
        if (!fs.existsSync(candidate)) return res.status(404).json({ success: false, message: 'Archivo no encontrado' });
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (!['.jpg','.jpeg','.png','.gif','.webp'].includes(ext)) { const safeName = path.basename(filename).replace(/[\"\r\n]/g, ''); res.setHeader('Content-Disposition', `attachment; filename=\"${safeName}\"`); }
        return res.sendFile(candidate, { dotfiles: 'deny', maxAge: '1h' });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'No se pudo entregar el archivo' });
    }
});

module.exports = router;
