// ============================================
// UTILIDAD - Esperar Gestor-de-TrabajadoresUtils
// ============================================
function esperarGestorDeTrabajadoresUtils(callback, intentos) {
    if (intentos === undefined) intentos = 0;
    if (intentos > 30) {
        console.warn('Gestor-de-TrabajadoresUtils no disponible después de 30 intentos');
        return;
    }
    if (typeof Gestor-de-TrabajadoresUtils !== "undefined" && Gestor-de-TrabajadoresUtils.api && typeof Gestor-de-TrabajadoresUtils.api.getSession === "function") {
        callback();
    } else {
        setTimeout(function() { 
            esperarGestorDeTrabajadoresUtils(callback, intentos + 1); 
        }, 150);
    }
}

// ============================================
// CAMBIO DE CONTRASEÑA
// ============================================
function mostrarCambioPassword() {
    esperarGestorDeTrabajadoresUtils(function() {
        if (typeof Swal === "undefined") {
            setTimeout(mostrarCambioPassword, 200);
            return;
        }
        if (typeof Gestor-de-TrabajadoresUtils.showChangePasswordModal === "function") {
            Gestor-de-TrabajadoresUtils.showChangePasswordModal();
        } else {
            // Fallback: modal manual
            Swal.fire({
                title: 'Cambiar Contraseña',
                html: `
                    <div style="text-align: left;">
                        <label style="display: block; font-size: 13px; color: var(--text-secondary); margin-bottom: 4px;">Contraseña Actual</label>
                        <input class="swal2-input" id="currentPassword" type="password" placeholder="Ingrese su contraseña actual">
                        <label style="display: block; font-size: 13px; color: var(--text-secondary); margin-bottom: 4px;">Nueva Contraseña</label>
                        <input class="swal2-input" id="newPassword" type="password" placeholder="Ingrese nueva contraseña">
                        <label style="display: block; font-size: 13px; color: var(--text-secondary); margin-bottom: 4px;">Confirmar Nueva Contraseña</label>
                        <input class="swal2-input" id="confirmPassword" type="password" placeholder="Confirme su nueva contraseña">
                    </div>
                `,
                confirmButtonText: 'Cambiar Contraseña',
                cancelButtonText: 'Cancelar',
                showCancelButton: true,
                preConfirm: function() {
                    var current = document.getElementById('currentPassword').value;
                    var newPass = document.getElementById('newPassword').value;
                    var confirm = document.getElementById('confirmPassword').value;
                    
                    if (!current || !newPass || !confirm) {
                        Swal.showValidationMessage('Todos los campos son obligatorios');
                        return false;
                    }
                    if (newPass.length < 8) {
                        Swal.showValidationMessage('La nueva contraseña debe tener al menos 8 caracteres');
                        return false;
                    }
                    if (newPass !== confirm) {
                        Swal.showValidationMessage('Las contraseñas no coinciden');
                        return false;
                    }
                    return { currentPassword: current, newPassword: newPass };
                }
            }).then(function(result) {
                if (result.isConfirmed && result.value) {
                    Gestor-de-TrabajadoresUtils.api.changePassword(result.value.currentPassword, result.value.newPassword)
                        .then(function() {
                            Gestor-de-TrabajadoresUtils.showToast('✅ Contraseña cambiada exitosamente', 'success');
                        })
                        .catch(function(err) {
                            Gestor-de-TrabajadoresUtils.showToast(err.message || 'Error al cambiar contraseña', 'error');
                        });
                }
            });
        }
    });
}

// ============================================
// CARGAR SESIONES
// ============================================
function cargarSesiones() {
    esperarGestorDeTrabajadoresUtils(function() {
        var container = document.getElementById("sessionsContainer");
        if (!container) {
            console.warn('Elemento sessionsContainer no encontrado');
            return;
        }
        
        container.innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--text-muted);">
                <i class="fas fa-spinner fa-spin"></i>
                <p style="margin-top: 8px; font-size: 13px;">Cargando sesiones...</p>
            </div>
        `;
        
        Gestor-de-TrabajadoresUtils.api.getSessions().then(function(result) {
            // Verificar estructura de respuesta
            if (!result || !result.success || !result.data || !result.data.sessions) {
                container.innerHTML = `
                    <div style="text-align: center; padding: 20px; color: var(--text-muted);">
                        <i class="fas fa-inbox"></i>
                        <p style="margin-top: 8px; font-size: 13px;">No hay sesiones activas</p>
                    </div>
                `;
                return;
            }
            
            var sessions = result.data.sessions;
            if (sessions.length === 0) {
                container.innerHTML = `
                    <div style="text-align: center; padding: 20px; color: var(--text-muted);">
                        <i class="fas fa-user-slash"></i>
                        <p style="margin-top: 8px; font-size: 13px;">No hay sesiones activas</p>
                    </div>
                `;
                return;
            }
            
            var html = sessions.map(function(s) {
                var icon = s.userAgent && s.userAgent.indexOf("Mobile") !== -1 ? "fa-mobile-alt" : "fa-laptop";
                var deviceName = s.userAgent ? s.userAgent.substring(0, 40) + (s.userAgent.length > 40 ? "..." : "") : "Dispositivo desconocido";
                var currentLabel = s.isCurrent ? 
                    '<span style="font-size: 11px; font-weight: 600; color: var(--success); background: rgba(16, 185, 129, 0.15); padding: 2px 12px; border-radius: 999px; margin-left: 8px;">Actual</span>' : 
                    '';
                var closeBtn = s.isCurrent ? 
                    '' : 
                    '<button class="btn btn-sm btn-danger" onclick="cerrarSesion(\'' + s.id + '\')" style="padding: 4px 12px; font-size: 12px; background: var(--error); color: white; border: none; border-radius: 6px; cursor: pointer;">' +
                        '<i class="fas fa-times"></i> Cerrar' +
                    '</button>';
                
                return '<div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--border-light); gap: 12px;">' +
                    '<div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">' +
                        '<i class="fas ' + icon + '" style="width: 36px; height: 36px; border-radius: 8px; background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center; color: var(--text-secondary); font-size: 16px; flex-shrink: 0;"></i>' +
                        '<div style="min-width: 0;">' +
                            '<div style="font-weight: 500; color: var(--text-primary); font-size: 13px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">' + 
                                deviceName + 
                                currentLabel + 
                            '</div>' +
                            '<div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">' + 
                                (s.ip || 'IP desconocida') + 
                                ' &middot; ' + 
                                (s.createdAt ? new Date(s.createdAt).toLocaleString('es-CO') : 'Fecha desconocida') + 
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    closeBtn +
                '</div>';
            }).join('');
            
            container.innerHTML = html;
        }).catch(function(err) {
            console.error('Error cargando sesiones:', err);
            container.innerHTML = `
                <div style="text-align: center; padding: 20px; color: var(--error);">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p style="margin-top: 8px; font-size: 13px;">Error al cargar sesiones</p>
                    <button class="btn btn-sm btn-secondary" onclick="cargarSesiones()" style="margin-top: 8px;">
                        <i class="fas fa-sync-alt"></i> Reintentar
                    </button>
                </div>
            `;
        });
    });
}

// ============================================
// CERRAR SESIÓN ESPECÍFICA
// ============================================
function cerrarSesion(sessionId) {
    if (!sessionId) {
        Gestor-de-TrabajadoresUtils.showToast('ID de sesión inválido', 'error');
        return;
    }
    
    esperarGestorDeTrabajadoresUtils(function() {
        if (typeof Swal === "undefined") {
            setTimeout(function() { cerrarSesion(sessionId); }, 200);
            return;
        }
        
        Swal.fire({
            title: '¿Cerrar esta sesión?',
            text: 'Se cerrará la sesión en ese dispositivo',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Sí, cerrar',
            cancelButtonText: 'Cancelar'
        }).then(function(result) {
            if (result.isConfirmed) {
                Gestor-de-TrabajadoresUtils.api.deleteSession(sessionId).then(function() {
                    Gestor-de-TrabajadoresUtils.showToast('✅ Sesión cerrada exitosamente', 'success');
                    cargarSesiones();
                }).catch(function(err) {
                    Gestor-de-TrabajadoresUtils.showToast(err.message || 'Error al cerrar sesión', 'error');
                });
            }
        });
    });
}

// ============================================
// CERRAR TODAS LAS SESIONES (excepto la actual)
// ============================================
function cerrarTodasSesiones() {
    esperarGestor-de-TrabajadoresUtils(function() {
        if (typeof Swal === "undefined") {
            setTimeout(cerrarTodasSesiones, 200);
            return;
        }
        
        Swal.fire({
            title: '¿Cerrar todas las sesiones?',
            text: 'Se cerrarán todas las sesiones activas en otros dispositivos',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Sí, cerrar todas',
            cancelButtonText: 'Cancelar'
        }).then(function(result) {
            if (result.isConfirmed) {
                Gestor-de-TrabajadoresUtils.api.deleteAllSessions().then(function() {
                    Gestor-de-TrabajadoresUtils.showToast('✅ Todas las sesiones cerradas exitosamente', 'success');
                    cargarSesiones();
                }).catch(function(err) {
                    Gestor-de-TrabajadoresUtils.showToast(err.message || 'Error al cerrar sesiones', 'error');
                });
            }
        });
    });
}

// ============================================
// INICIALIZACIÓN - Cargar sesiones al cargar el DOM
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    // Esperar a que Gestor-de-TrabajadoresUtils esté disponible y cargar sesiones
    esperarGestor-de-TrabajadoresUtils(function() {
        cargarSesiones();
    });
});

// Exponer funciones globalmente para uso en HTML
window.mostrarCambioPassword = mostrarCambioPassword;
window.cargarSesiones = cargarSesiones;
window.cerrarSesion = cerrarSesion;
window.cerrarTodasSesiones = cerrarTodasSesiones;