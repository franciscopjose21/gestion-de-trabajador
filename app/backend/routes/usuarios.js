/**
 * ============================================
 *  Sistema de Gestion - RUTAS DE USUARIOS (Admin)
 * ============================================
 * Solo accesible para Ing. Sistemas y Admin
 * ============================================
 */

const express = require('express');
const router = express.Router();
const Usuario = require('../models/Usuario');
const { verificarToken, verificarRol, verificarPermisoPorMetodo } = require('../middlewares/auth');
const { registrarAuditoria } = require('../middlewares/auditoria');
const { escapeRegex } = require('../utils/security');

router.use(verificarToken);
router.use(verificarRol('ing_sistema', 'admin'));
router.use(verificarPermisoPorMetodo('usuarios'));

// Listar usuarios
router.get('/', async (req, res) => {
    try {
        const { search = '', rol, estado } = req.query;
        const filter = {};
        if (search) {
            filter.$or = [
                { nombre: { $regex: escapeRegex(search), $options: 'i' } },
                { username: { $regex: escapeRegex(search), $options: 'i' } },
                { email: { $regex: escapeRegex(search), $options: 'i' } }
            ];
        }
        if (rol) filter.rol = rol;
        if (estado) filter.estado = estado;

        const usuarios = await Usuario.find(filter)
            .select('-password -passwordHistory -twoFactorSecret')
            .sort({ nombre: 1 });

        res.json({ success: true, data: usuarios });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al listar usuarios' });
    }
});

// Crear usuario
router.post('/', async (req, res) => {
    try {
        const { nombre, username, email, password, rol, area, telefono } = req.body;

        const existente = await Usuario.findOne({
            $or: [{ username }, { email }]
        });

        if (existente) {
            return res.status(400).json({
                success: false,
                message: 'El username o email ya estÃ¡ registrado'
            });
        }

        const usuario = new Usuario({
            nombre, username, email, password, rol, area, telefono
        });

        await usuario.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'crear',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: `CreaciÃ³n de usuario: ${usuario.nombre} (${usuario.rol})`,
            req
        });

        const usuarioData = usuario.toObject();
        delete usuarioData.password;
        delete usuarioData.passwordHistory;

        res.status(201).json({
            success: true,
            message: 'Usuario creado exitosamente',
            data: usuarioData
        });
    } catch (error) {
        console.error('Error al crear usuario:', error);
        res.status(500).json({ success: false, message: 'Error al crear usuario' });
    }
});

// Actualizar usuario
router.put('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const updates = {};
        const allowedFields = ['nombre', 'email', 'rol', 'area', 'telefono', 'estado'];
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) updates[field] = req.body[field];
        });

        const usuario = await Usuario.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        ).select('-password -passwordHistory -twoFactorSecret');

        if (!usuario) {
            return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
        }

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: `ActualizaciÃ³n de usuario: ${usuario.nombre}`,
            req
        });

        res.json({ success: true, message: 'Usuario actualizado', data: usuario });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar usuario' });
    }
});

// Resetear contraseÃ±a
router.post('/:id([0-9a-fA-F]{24})/reset-password', async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) {
            return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
        }

        const nuevaPassword = require('crypto').randomBytes(18).toString('base64url') + 'A1!';
        usuario.password = nuevaPassword;
        usuario.requiereCambio = true;
        usuario.intentosFallidos = 0;
        usuario.estado = 'activo';
        usuario.bloqueadoHasta = null;
        usuario.removeAllRefreshTokens();
        usuario.trustedDevices = [];
        usuario.lastPasswordChange = new Date();
        await usuario.save();

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'actualizar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: `Reset de contraseÃ±a para: ${usuario.nombre}`,
            req
        });

        res.json({
            success: true,
            message: 'ContraseÃ±a reseteada exitosamente',
            data: { nuevaPassword }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al resetear contraseÃ±a' });
    }
});

// Eliminar usuario
router.delete('/:id([0-9a-fA-F]{24})', async (req, res) => {
    try {
        const usuario = await Usuario.findByIdAndUpdate(
            req.params.id,
            { activo: false, estado: 'inactivo' },
            { new: true }
        );
        if (!usuario) return res.status(404).json({ success: false, message: 'Usuario no encontrado' });

        await registrarAuditoria({
            usuario: req.usuario,
            accion: 'eliminar',
            entidad: 'usuario',
            entidad_id: usuario._id,
            entidad_nombre: usuario.nombre,
            descripcion: `DesactivaciÃ³n de usuario: ${usuario.nombre}`,
            req
        });

        res.json({ success: true, message: 'Usuario desactivado' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al eliminar usuario' });
    }
});

module.exports = router;

