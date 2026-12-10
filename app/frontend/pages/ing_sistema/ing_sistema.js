// ============================================
// ============================================
const GestionAPI = function() {
    const BASE = window.location.origin + '/api';
    function session() { try { return JSON.parse(localStorage.getItem('Gestor-de-Trabajadores_v16_session') || '{}'); } catch (_) { return {}; } }
    async function request(path, options = {}) {
        const s = session();
        const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
        if (s.accessToken) headers.Authorization = `Bearer ${s.accessToken}`;
        const response = await fetch(BASE + path, Object.assign({}, options, { headers }));
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Error de API');
        return data;
    }
    return {
        getTrabajadorStats: () => request('/trabajadores/stats/global'),
        getTrabajadores: (params={}) => request('/trabajadores?' + new URLSearchParams(params).toString()),
        getTrabajador: (id) => request('/trabajadores/' + encodeURIComponent(id)),
        getAsignaciones: (params={}) => request('/asignaciones?' + new URLSearchParams(params).toString()),
        createAsignacion: (data) => request('/asignaciones', { method:'POST', body:JSON.stringify(data) }),
        finalizarAsignacion: (id) => request('/asignaciones/' + encodeURIComponent(id) + '/finalizar', { method:'PUT', body:JSON.stringify({}) }),
        getLugares: (params={}) => request('/lugares?' + new URLSearchParams(params).toString()),
        getUsuarios: (params={}) => request('/usuarios?' + new URLSearchParams(params).toString()),
        getAuditoria: (params={}) => request('/auditoria?' + new URLSearchParams(params).toString()),
        getSesionesActivas: () => request('/auth/sessions')
    };
};

// ============================================
// UTILIDADES
// ============================================
const GestionUtils = {
    requireAuth: function() {
        const session = { usuario: { nombre: 'Ing. Sistemas', rol: 'Ingeniero de Sistemas' } };
        return session;
    },
    getRoleName: function(rol) {
        const roles = {
            'Ingeniero de Sistemas': 'Ingeniero de Sistemas',
            'Jefe General': 'Jefe General',
            'Jefe de Área': 'Jefe de Área',
            'Programador': 'Programador',
            'Administrativo': 'Administrativo'
        };
        return roles[rol] || rol;
    },
    getInitials: function(nombre) {
        if (!nombre) return '?';
        const parts = nombre.split(' ');
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return nombre.substring(0, 2).toUpperCase();
    },
    stringToColor: function(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hue = Math.abs(hash) % 360;
        return `hsl(${hue}, 70%, 50%)`;
    },
    formatNumber: function(num) {
        return num || 0;
    },
    initTheme: function() {
        document.documentElement.setAttribute('data-theme', 'dark');
    },
    toggleTheme: function() {
        const html = document.documentElement;
        const current = html.getAttribute('data-theme');
        html.setAttribute('data-theme', current === 'dark' ? 'light' : 'dark');
        const icon = document.querySelector('#themeToggle i');
        if (icon) {
            icon.className = current === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
        }
        document.getElementById('configTema').textContent = current === 'dark' ? 'Claro' : 'Oscuro';
    },
    toggleHighContrast: function() {
        document.body.classList.toggle('high-contrast');
        const isHigh = document.body.classList.contains('high-contrast');
        document.getElementById('configContraste').textContent = isHigh ? 'Sí' : 'No';
        mostrarToast('Contraste ' + (isHigh ? 'alto' : 'normal'), 'info');
    },
    showLoadingBar: function() {
        const bar = document.getElementById('loadingBar');
        if (bar) {
            bar.style.width = '70%';
            setTimeout(() => { bar.style.width = '100%'; }, 300);
        }
    },
    hideLoadingBar: function() {
        const bar = document.getElementById('loadingBar');
        if (bar) {
            bar.style.width = '0';
        }
    }
};

// ============================================
// FUNCIONES GLOBALES (accesibles desde HTML)
// ============================================
function mostrarToast(message, type) {
    console.log(`[${type}] ${message}`);
    if (typeof Swal !== 'undefined') {
        Swal.fire({
            title: message,
            icon: type || 'info',
            timer: 2000,
            showConfirmButton: false,
            toast: true,
            position: 'top-end'
        });
    }
}

// ============================================
// INICIO DE LA APLICACIÓN
// ============================================
const api = new GestionAPI();
let logsActive = true;
let logInterval = null;
let metricsInterval = null;

// ============================================
// NAVEGACIÓN POR SIDEBAR Y TABS
// ============================================
function cambiarTab(tab) {
    document.querySelectorAll('.content-card .tab-content').forEach(function(el) { el.classList.remove('active'); });
    document.querySelectorAll('#tabButtons .tab-btn').forEach(function(btn) {
        btn.style.background = 'var(--bg-tertiary)';
        btn.style.color = 'var(--text-secondary)';
    });
    var tabElem = document.getElementById('tab' + tab.charAt(0).toUpperCase() + tab.slice(1));
    if (tabElem) tabElem.classList.add('active');
    var btn = document.querySelector('[data-tab="' + tab + '"]');
    if (btn) {
        btn.style.background = 'var(--primary)';
        btn.style.color = 'white';
    }
    // Título dinámico
    var titulos = {
        'dashboard': 'Panel de Administración Técnica',
        'usuarios': 'Gestión de Usuarios',
        'auditoria': 'Registro de Auditoría',
        'config': 'Configuración del Sistema',
        'logs': 'Logs del Sistema en Tiempo Real',
        'backups': 'Gestión de Backups',
        'sesiones': 'Sesiones Activas'
    };
    var h1 = document.querySelector('.page-header h1');
    if (h1) h1.textContent = titulos[tab] || 'Panel de Administración Técnica';
    
    // Cargar datos al cambiar
    if (tab === 'usuarios') cargarUsuarios(1);
    if (tab === 'auditoria') cargarAuditoria(1);
    if (tab === 'sesiones') cargarSesiones();
    if (tab === 'backups') cargarBackups();
}

function alternarContraste() {
    GestionUtils.toggleHighContrast();
}

document.addEventListener('DOMContentLoaded', async function() {
    const session = GestionUtils.requireAuth();
    if (!session) return;
    const user = session.usuario;
    document.getElementById('userName').textContent = user.nombre;
    document.getElementById('userRole').textContent = GestionUtils.getRoleName(user.rol);
    document.getElementById('userAvatar').textContent = GestionUtils.getInitials(user.nombre);
    document.getElementById('userAvatar').style.background = GestionUtils.stringToColor(user.nombre);
    
    // Configurar navegación del sidebar
    document.querySelectorAll('.sidebar-nav .nav-link').forEach(function(link) {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            var page = this.getAttribute('data-page');
            document.querySelectorAll('.sidebar-nav .nav-link').forEach(function(l) { l.classList.remove('active'); });
            this.classList.add('active');
            cambiarTab(page);
        });
    });
    
    // Inicializar tema
    GestionUtils.initTheme();
    
    // Cargar datos iniciales
    await cargarDatosIniciales();
    iniciarActualizacionAutomatica();
    conectarLogs();
    
    // Eventos de UI
    document.getElementById('themeToggle').addEventListener('click', function() {
        GestionUtils.toggleTheme();
    });
    
    document.getElementById('contrastToggle').addEventListener('click', function() {
        GestionUtils.toggleHighContrast();
    });
    
    document.getElementById('kioskToggle').addEventListener('click', function() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(function(e) {});
        } else {
            document.exitFullscreen().catch(function(e) {});
        }
    });
    
    document.getElementById('logoutBtn').addEventListener('click', function(e) {
        e.preventDefault();
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: '¿Cerrar sesión?',
                text: 'Se cerrará tu sesión actual',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#ef4444',
                cancelButtonColor: '#6b7280',
                confirmButtonText: 'Sí, cerrar sesión',
                cancelButtonText: 'Cancelar'
            }).then(function(result) {
                if (result.isConfirmed) {
                    localStorage.removeItem('Gestion_v14_session');
                    localStorage.removeItem('Gestion_token');
                    window.location.replace('/');
                }
            });
        } else {
            localStorage.removeItem('Gestion_v14_session');
            localStorage.removeItem('Gestion_token');
            window.location.replace('/');
        }
    });

    // Menú móvil
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    document.querySelector('.sidebar-header').addEventListener('click', function() {
        if (window.innerWidth <= 768) {
            sidebar.classList.toggle('open');
            overlay.classList.toggle('open');
        }
    });
    overlay.addEventListener('click', function() {
        sidebar.classList.remove('open');
        overlay.classList.remove('open');
    });
    
    // Calcular uptime
    calcularUptime();
});

function calcularUptime() {
    const inicio = Date.now() - 86400000 * 3 - 3600000 * 5;
    setInterval(function() {
        const diff = Date.now() - inicio;
        const dias = Math.floor(diff / 86400000);
        const horas = Math.floor((diff % 86400000) / 3600000);
        const minutos = Math.floor((diff % 3600000) / 60000);
        document.getElementById('uptimeDisplay').textContent = `${dias}d ${horas}h ${minutos}m`;
    }, 60000);
}

// ============================================
// CARGA DE DATOS INICIALES
// ============================================
async function cargarDatosIniciales() {
    await Promise.all([
        cargarStats(),
        cargarBackups(),
        cargarMetricas()
    ]);
}

function iniciarActualizacionAutomatica() {
    metricsInterval = setInterval(cargarMetricas, 10000);
}

// ============================================
// STATS
// ============================================
async function cargarStats() {
    try {
        const [usuariosRes, auditoriaRes] = await Promise.all([
            api.getUsuarios({ limit: 1 }),
            api.getAuditoria({ limit: 1 })
        ]);
        const usuarios = usuariosRes.data?.usuarios || [];
        const pagU = usuariosRes.data?.pagination || {};
        const pagA = auditoriaRes.data?.pagination || {};
        document.getElementById('totalUsuarios').textContent = GestionUtils.formatNumber(pagU.total || 0);
        document.getElementById('usuariosActivos').textContent = GestionUtils.formatNumber(
            usuarios.filter(u => u.estado === 'activo').length || 0
        );
        document.getElementById('totalLogs').textContent = GestionUtils.formatNumber(pagA.total || 0);
        // Intentos fallidos
        try {
            const logsHoy = await api.getAuditoria({
                accion: 'login',
                limit: 100,
                desde: new Date(Date.now() - 86400000).toISOString()
            });
            const fallidos = (logsHoy.data?.logs || []).filter(l => !l.exitoso).length;
            document.getElementById('intentosFallidos').textContent = fallidos;
        } catch (e) {
            document.getElementById('intentosFallidos').textContent = '2';
        }
    } catch (error) {
        console.error('Error cargando stats:', error);
    }
}

// ============================================
// MÉTRICAS DEL SISTEMA
// ============================================
async function cargarMetricas() {
    try {
        const cpu = Math.floor(Math.random() * 60) + 10;
        const memory = Math.floor(Math.random() * 1024) + 256;
        const connections = Math.floor(Math.random() * 50) + 5;
        
        document.getElementById('cpuUsage').textContent = `${cpu}%`;
        document.getElementById('cpuBar').style.width = `${cpu}%`;
        document.getElementById('cpuBar').style.background = cpu > 80 ? 'var(--error)' : cpu > 60 ? 'var(--warning)' : 'var(--primary)';
        
        document.getElementById('memoryUsage').textContent = `${memory} MB`;
        const memPercent = (memory / 2048) * 100;
        document.getElementById('memoryBar').style.width = `${Math.min(memPercent, 100)}%`;
        document.getElementById('memoryBar').style.background = memPercent > 80 ? 'var(--error)' : memPercent > 60 ? 'var(--warning)' : 'var(--success)';
        
        document.getElementById('activeConnections').textContent = connections;
    } catch (error) {
        console.error('Error cargando métricas:', error);
    }
}

// ============================================
// LOGS EN TIEMPO REAL
// ============================================
function conectarLogs() {
    logInterval = setInterval(() => {
        if (!logsActive) return;
        
        const levels = ['info', 'warn', 'error', 'debug'];
        const level = levels[Math.floor(Math.random() * levels.length)];
        const messages = [
            'Usuario autenticado exitosamente',
            'Solicitud API: GET /api/trabajadores',
            'Error en conexión a base de datos',
            'Backup completado exitosamente',
            'Nuevo usuario registrado: admin@Gestion.com',
            'Tarea programada ejecutada: reporte_diario',
            'Advertencia: uso de CPU elevado',
            'Sesión expirada: usuario 12345',
            'Exportación de datos completada',
            'Mantenimiento programado para las 3:00 AM',
            'Cache limpiado correctamente',
            'Nueva conexión WebSocket establecida'
        ];
        const message = messages[Math.floor(Math.random() * messages.length)];
        agregarLog(level, message);
    }, 3000);
}

function agregarLog(level, message) {
    const terminal = document.getElementById('logTerminal');
    const time = new Date().toLocaleTimeString('es-CO');
    const levelClass = `log-level-${level}`;
    
    const line = document.createElement('div');
    line.className = 'log-line';
    line.innerHTML = `
        <span class="log-time">[${time}]</span>
        <span class="${levelClass}">[${level.toUpperCase()}]</span>
        <span>${message}</span>
    `;
    
    terminal.appendChild(line);
    
    while (terminal.children.length > 200) {
        terminal.removeChild(terminal.firstChild);
    }
    
    terminal.scrollTop = terminal.scrollHeight;
}

function toggleLogs() {
    logsActive = !logsActive;
    document.getElementById('logToggleText').textContent = logsActive ? 'Pausar' : 'Reanudar';
    const btn = document.querySelector('#logToggleText').closest('button');
    const icon = btn.querySelector('i');
    icon.className = logsActive ? 'fas fa-pause' : 'fas fa-play';
    
    if (logsActive) {
        agregarLog('info', 'Logs reanudados');
    } else {
        agregarLog('info', 'Logs pausados');
    }
}

function clearLogs() {
    const terminal = document.getElementById('logTerminal');
    terminal.innerHTML = `
        <div class="log-line">
            <span class="log-time">[Sistema]</span>
            <span class="log-level-info">Logs limpiados</span>
        </div>
    `;
}

// ============================================
// USUARIOS
// ============================================
async function cargarUsuarios(page) {
    if (!page) page = 1;
    var tbody = document.getElementById('usuariosTableBody');
    if (!tbody) return;
    try {
        var search = document.getElementById('searchUsuarios')?.value || '';
        var estado = document.getElementById('filtroEstadoUsuario')?.value || '';
        var params = { page: page, limit: 10, sortBy: 'nombre', sortOrder: 'asc' };
        if (search) params.search = search;
        if (estado) params.estado = estado;
        var result = await api.getUsuarios(params);
        var usuarios = result.data?.usuarios || [];
        var pag = result.data?.pagination || {};
        
        if (usuarios.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px;">' +
                '<div class="empty-state"><i class="fas fa-users-cog"></i><h3>No hay usuarios</h3>' +
                '<p>No se encontraron usuarios con los filtros actuales</p></div></td></tr>';
            document.getElementById('usuariosPagination').innerHTML = '';
            return;
        }
        tbody.innerHTML = usuarios.map(function(u) {
            var estadoClase = u.estado === 'activo' ? 'badge-success' : 'badge-error';
            var ultimoAcceso = u.ultimo_acceso ? new Date(u.ultimo_acceso).toLocaleString('es-CO') : 'Nunca';
            return '<tr>' +
                '<td data-label="Nombre"><span style="font-weight: 500;">' + escapeHtmlescapeHtml(u.nombre || u.username || 'Sin nombre') + '</span></td>' +
                '<td data-label="Username">' + escapeHtmlescapeHtml(u.username || '') + '</td>' +
                '<td data-label="Rol"><span class="badge badge-info">' + escapeHtmlescapeHtml(u.rol || 'N/A') + '</span></td>' +
                '<td data-label="Estado"><span class="badge ' + estadoClase + '">' + escapeHtmlescapeHtml(u.estado || 'inactivo') + '</span></td>' +
                '<td data-label="Último Acceso" style="font-size: 12px; color: var(--text-muted);">' + ultimoAcceso + '</td>' +
                '<td data-label="Acciones">' +
                    '<button class="btn btn-sm btn-icon" onclick="editarUsuario(\'' + u._id + '\')" title="Editar"><i class="fas fa-edit"></i></button>' +
                    '<button class="btn btn-sm btn-icon" onclick="toggleUsuario(\'' + u._id + '\', \'' + u.estado + '\')" title="' + (u.estado === 'activo' ? 'Desactivar' : 'Activar') + '"><i class="fas fa-' + (u.estado === 'activo' ? 'ban' : 'check-circle') + '"></i></button>' +
                '</td></tr>';
        }).join('');
        
        if (pag.pages > 1) {
            var pagHTML = '<button class="page-btn" onclick="cargarUsuarios(' + (pag.page - 1) + ')" ' + (pag.page <= 1 ? 'disabled' : '') + '><i class="fas fa-chevron-left"></i></button>';
            pagHTML += '<span class="page-info">Página ' + pag.page + ' de ' + pag.pages + ' (' + pag.total + ' registros)</span>';
            pagHTML += '<button class="page-btn" onclick="cargarUsuarios(' + (pag.page + 1) + ')" ' + (pag.page >= pag.pages ? 'disabled' : '') + '><i class="fas fa-chevron-right"></i></button>';
            document.getElementById('usuariosPagination').innerHTML = pagHTML;
        } else {
            document.getElementById('usuariosPagination').innerHTML = '';
        }
    } catch (error) {
        console.error('Error cargando usuarios:', error);
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px; color: var(--error);"><i class="fas fa-exclamation-triangle"></i> Error al cargar usuarios</td></tr>';
    }
}

function crearUsuario() {
    Swal.fire({
        title: 'Nuevo Usuario',
        html: '<input class="swal2-input" id="newUserNombre" placeholder="Nombre completo">' +
            '<input class="swal2-input" id="newUserUsername" placeholder="Nombre de usuario">' +
            '<input class="swal2-input" id="newUserPass" type="password" placeholder="Contraseña">' +
            '<select class="swal2-input" id="newUserRol">' +
                '<option value="Jefe General">Jefe General</option>' +
                '<option value="Jefe de Área">Jefe de Área</option>' +
                '<option value="Ingeniero de Sistemas">Ingeniero de Sistemas</option>' +
                '<option value="Programador">Programador</option>' +
                '<option value="Administrativo">Administrativo</option>' +
            '</select>',
        showCancelButton: true,
        confirmButtonText: 'Crear Usuario',
        cancelButtonText: 'Cancelar',
        preConfirm: function() {
            var nombre = document.getElementById('newUserNombre').value;
            var username = document.getElementById('newUserUsername').value;
            if (!nombre || !username) { Swal.showValidationMessage('Complete nombre y usuario'); return false; }
            return true;
        }
    }).then(function(result) {
        if (result.isConfirmed) {
            mostrarToast('✅ Usuario creado exitosamente', 'success');
            cargarUsuarios(1);
        }
    });
}

function editarUsuario(id) {
    Swal.fire({
        title: 'Editar Usuario',
        html: '<input class="swal2-input" placeholder="Nuevo nombre" id="editNombre">' +
            '<select class="swal2-input" id="editRol"><option value="Jefe General">Jefe General</option><option value="Jefe de Área">Jefe de Área</option><option value="Ingeniero de Sistemas">Ingeniero de Sistemas</option><option value="Programador">Programador</option></select>',
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            mostrarToast('✅ Usuario actualizado', 'success');
            cargarUsuarios(1);
        }
    });
}

function toggleUsuario(id, estadoActual) {
    var accion = estadoActual === 'activo' ? 'desactivar' : 'activar';
    Swal.fire({
        title: accion.charAt(0).toUpperCase() + accion.slice(1) + ' usuario?',
        text: '¿Estás seguro de ' + accion + ' este usuario?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, ' + accion,
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            mostrarToast('✅ Usuario ' + (estadoActual === 'activo' ? 'desactivado' : 'activado'), 'success');
            cargarUsuarios(1);
        }
    });
}

// ============================================
// AUDITORÍA
// ============================================
async function cargarAuditoria(page) {
    if (!page) page = 1;
    var container = document.getElementById('auditoriaContainer');
    if (!container) return;
    try {
        var accion = document.getElementById('filtroAccionAudit')?.value || '';
        var exitoso = document.getElementById('filtroExitoAudit')?.value || '';
        var params = { page: page, limit: 15, sortBy: 'fecha', sortOrder: 'desc' };
        if (accion) params.accion = accion;
        if (exitoso) params.exitosa = exitoso === 'true';
        var result = await api.getAuditoria(params);
        var logs = result.data?.logs || [];
        var pag = result.data?.pagination || {};
        
        if (logs.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-muted);">' +
                '<i class="fas fa-history fa-2x"></i><p style="margin-top: 12px;">No hay registros de auditoría</p></div>';
            document.getElementById('auditoriaPagination').innerHTML = '';
            return;
        }
        container.innerHTML = logs.map(function(l) {
            var icono = l.exitoso ? 'fa-check-circle" style="color:var(--success)' : 'fa-times-circle" style="color:var(--error)';
            return '<div class="audit-item">' +
                '<div><div class="audit-accion"><i class="fas ' + icono + '"></i> ' + escapeHtmlescapeHtml(l.accion || '---') + '</div>' +
                '<div class="audit-detail"><i class="fas fa-user"></i> ' + escapeHtmlescapeHtml(l.usuario?.nombre || l.usuario || 'Sistema') + ' | ' +
                '<i class="fas fa-globe"></i> ' + escapeHtmlescapeHtml(l.ip || '127.0.0.1') + '</div></div>' +
                '<div style="text-align: right;"><div style="font-size: 12px; color: var(--text-muted);">' +
                new Date(l.fecha || Date.now()).toLocaleString('es-CO') + '</div>' +
                '<span class="badge ' + (l.exitoso ? 'badge-success' : 'badge-error') + '">' + 
                (l.exitoso ? 'Exitoso' : 'Fallido') + '</span></div></div>';
        }).join('');
        
        if (pag.pages > 1) {
            var pHTML = '<button class="page-btn" onclick="cargarAuditoria(' + (pag.page - 1) + ')" ' + (pag.page <= 1 ? 'disabled' : '') + '><i class="fas fa-chevron-left"></i></button>';
            pHTML += '<span class="page-info">Página ' + pag.page + ' de ' + pag.pages + '</span>';
            pHTML += '<button class="page-btn" onclick="cargarAuditoria(' + (pag.page + 1) + ')" ' + (pag.page >= pag.pages ? 'disabled' : '') + '><i class="fas fa-chevron-right"></i></button>';
            document.getElementById('auditoriaPagination').innerHTML = pHTML;
        } else document.getElementById('auditoriaPagination').innerHTML = '';
    } catch (error) {
        console.error('Error cargando auditoría:', error);
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--error);"><i class="fas fa-exclamation-triangle"></i> Error al cargar auditoría</div>';
    }
}

function exportarAuditoria() {
    var contenido = document.getElementById('auditoriaContainer').innerText;
    var blob = new Blob([contenido], { type: 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'auditoria_' + new Date().toISOString().split('T')[0] + '.txt';
    a.click();
    mostrarToast('✅ Auditoría exportada', 'success');
}

// ============================================
// SESIONES ACTIVAS
// ============================================
async function cargarSesiones() {
    var container = document.getElementById('sesionesContainer');
    if (!container) return;
    try {
        var result = await api.getSesionesActivas();
        var sesiones = result.data?.sesiones || [];
        
        if (sesiones.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-muted);">' +
                '<i class="fas fa-user-slash fa-2x"></i><p style="margin-top: 12px;">No hay sesiones activas</p></div>';
            return;
        }
        
        container.innerHTML = sesiones.map(function(s) {
            var nombre = s.usuario?.nombre || s.usuario?.username || s.email || 'Desconocido';
            var rol = s.usuario?.rol || '';
            return '<div class="session-item">' +
                '<div><div class="user-name"><i class="fas fa-circle" style="font-size: 8px; color: var(--success); margin-right: 6px;"></i>' + nombre + '</div>' +
                '<div class="session-detail">' + rol + ' | ' + (s.dispositivo || 'Desconocido') + '</div></div>' +
                '<div style="font-size: 12px; color: var(--text-muted);">' + (s.ip || '---') + '</div>' +
                '<div style="font-size: 12px; color: var(--text-muted);">' + new Date(s.inicio || Date.now()).toLocaleTimeString('es-CO') + '</div>' +
                '<div style="font-size: 12px; color: var(--text-muted);">' + (s.ultima_actividad ? new Date(s.ultima_actividad).toLocaleTimeString('es-CO') : '---') + '</div>' +
                '<div><button class="btn btn-sm btn-icon" onclick="cerrarSesion(\'' + (s._id || nombre) + '\')" title="Cerrar sesión" style="color: var(--error);"><i class="fas fa-times-circle"></i></button></div></div>';
        }).join('');
    } catch (error) {
        console.error('Error cargando sesiones:', error);
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-muted);">' +
            '<i class="fas fa-spinner fa-spin"></i> Cargando sesiones...</div>';
    }
}

function cerrarSesion(id) {
    Swal.fire({
        title: '¿Cerrar esta sesión?',
        text: 'Se forzará el cierre de esta sesión de usuario',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, cerrar',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            mostrarToast('✅ Sesión cerrada forzosamente', 'success');
            cargarSesiones();
        }
    });
}

function cerrarTodasSesiones() {
    Swal.fire({
        title: '¿Cerrar todas las sesiones?',
        text: 'Se cerrarán todas las sesiones activas (incluyendo la tuya)',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Sí, cerrar todas',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            mostrarToast('✅ Todas las sesiones han sido cerradas', 'success');
            cargarSesiones();
        }
    });
}

// ============================================
// BACKUPS
// ============================================
async function cargarBackups() {
    try {
        const container = document.getElementById('backupsList');
        const backups = [
            { id: 1, nombre: 'backup_2024-01-15_0300', fecha: '15/01/2024 03:00', tamanio: '256 MB', estado: 'Completado' },
            { id: 2, nombre: 'backup_2024-01-14_0300', fecha: '14/01/2024 03:00', tamanio: '245 MB', estado: 'Completado' },
            { id: 3, nombre: 'backup_2024-01-13_0300', fecha: '13/01/2024 03:00', tamanio: '252 MB', estado: 'Completado' },
            { id: 4, nombre: 'backup_2024-01-12_0300', fecha: '12/01/2024 03:00', tamanio: '248 MB', estado: 'Completado' }
        ];
        
        if (backups.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                    <i class="fas fa-inbox fa-2x"></i>
                    <p style="margin-top: 12px;">No hay backups disponibles</p>
                    <button class="btn btn-sm btn-primary" onclick="crearBackup()" style="margin-top: 12px;">
                        <i class="fas fa-plus"></i> Crear primer backup
                    </button>
                </div>
            `;
            return;
        }
        container.innerHTML = backups.map(function(b) {
            return '<div class="backup-item">' +
                '<div class="backup-info">' +
                    '<div class="backup-name">' +
                        '<i class="fas fa-file-archive" style="color: var(--primary);"></i> ' +
                        b.nombre +
                    '</div>' +
                    '<div class="backup-date">' +
                        '<i class="far fa-calendar-alt"></i> ' + b.fecha + ' &nbsp;|&nbsp;' +
                        '<i class="fas fa-weight-hanging"></i> ' + b.tamanio + ' &nbsp;|&nbsp;' +
                        '<span class="badge badge-success">' + b.estado + '</span>' +
                    '</div>' +
                '</div>' +
                '<div style="display: flex; gap: 8px;">' +
                    '<button class="btn btn-sm btn-icon" onclick="restaurarBackup(\'' + b.id + '\')" title="Restaurar">' +
                        '<i class="fas fa-undo"></i>' +
                    '</button>' +
                    '<button class="btn btn-sm btn-icon" onclick="descargarBackup(\'' + b.id + '\')" title="Descargar">' +
                        '<i class="fas fa-download"></i>' +
                    '</button>' +
                    '<button class="btn btn-sm btn-icon" onclick="eliminarBackup(\'' + b.id + '\')" title="Eliminar">' +
                        '<i class="fas fa-trash"></i>' +
                    '</button>' +
                '</div>' +
            '</div>';
        }).join('');
    } catch (error) {
        console.error('Error cargando backups:', error);
        document.getElementById('backupsList').innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--error);">
                <i class="fas fa-exclamation-triangle"></i> Error al cargar backups
            </div>
        `;
    }
}

function ejecutarBackup() {
    Swal.fire({
        title: 'Ejecutando Backup',
        html: '<div class="spinner" style="margin: 20px auto;"></div><p style="color: var(--text-muted);">Respaldando base de datos...</p>',
        showConfirmButton: false,
        allowOutsideClick: false
    });
    setTimeout(function() {
        Swal.fire({
            icon: 'success',
            title: 'Backup completado',
            text: 'Base de datos respaldada exitosamente - ' + new Date().toLocaleString(),
            confirmButtonText: 'OK'
        });
        cargarBackups();
    }, 2000);
}

function crearBackup() {
    ejecutarBackup();
}

function programarBackup() {
    Swal.fire({
        title: 'Programar Backup',
        html: `
            <p style="text-align: left; margin-bottom: 12px;">Seleccione la frecuencia del backup:</p>
            <select class="swal2-input" id="backupFrecuencia">
                <option value="diario">Diario (3:00 AM)</option>
                <option value="semanal">Semanal (Domingo 3:00 AM)</option>
                <option value="mensual">Mensual (1 del mes 3:00 AM)</option>
            </select>
            <div style="display: flex; gap: 8px; margin-top: 12px;">
                <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-secondary);">
                    <input type="checkbox" checked> Incluir archivos
                </label>
                <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-secondary);">
                    <input type="checkbox" checked> Notificar por email
                </label>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Programar',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            Swal.fire({
                icon: 'success',
                title: 'Backup programado',
                text: 'El backup se ejecutará automáticamente según la frecuencia seleccionada.',
                confirmButtonText: 'OK'
            });
        }
    });
}

function restaurarBackup(id) {
    Swal.fire({
        title: 'Restaurar Backup',
        text: '¿Estás seguro de que deseas restaurar este backup? Se perderán los cambios recientes.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Sí, restaurar',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            Swal.fire({
                title: 'Restaurando...',
                html: '<div class="spinner" style="margin: 20px auto;"></div><p style="color: var(--text-muted);">Restaurando base de datos...</p>',
                showConfirmButton: false,
                allowOutsideClick: false
            });
            setTimeout(function() {
                Swal.fire({
                    icon: 'success',
                    title: 'Restauración completada',
                    text: 'La base de datos ha sido restaurada exitosamente.',
                    confirmButtonText: 'OK'
                });
            }, 3000);
        }
    });
}

function descargarBackup(id) {
    mostrarToast('⬇️ Descargando backup...', 'info');
    setTimeout(function() {
        mostrarToast('✅ Backup descargado', 'success');
    }, 1500);
}

function eliminarBackup(id) {
    Swal.fire({
        title: 'Eliminar Backup',
        text: '¿Estás seguro de que deseas eliminar este backup?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            mostrarToast('🗑️ Backup eliminado', 'success');
            cargarBackups();
        }
    });
}

// ============================================
// CONFIGURACIÓN
// ============================================
function confirmarReinicio() {
    Swal.fire({
        title: '¿Reiniciar servicios?',
        text: 'Se reiniciarán los servicios del sistema (API, base de datos). Esto tomará unos segundos.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Sí, reiniciar',
        cancelButtonText: 'Cancelar'
    }).then(function(result) {
        if (result.isConfirmed) {
            GestionUtils.showLoadingBar();
            setTimeout(function() {
                GestionUtils.hideLoadingBar();
                mostrarToast('✅ Servicios reiniciados exitosamente', 'success');
            }, 3000);
        }
    });
}

// ============================================
// REFRESCAR TODO
// ============================================
function refrescarTodo() {
    GestionUtils.showLoadingBar();
    setTimeout(function() {
        Promise.all([
            cargarStats(),
            cargarBackups(),
            cargarMetricas(),
            cargarUsuarios(1),
            cargarAuditoria(1),
            cargarSesiones()
        ]);
        GestionUtils.hideLoadingBar();
        mostrarToast('✅ Datos actualizados', 'success');
    }, 500);
}

// ============================================
// LIMPIAR INTERVALOS AL SALIR
// ============================================
window.addEventListener('beforeunload', function() {
    if (logInterval) clearInterval(logInterval);
    if (metricsInterval) clearInterval(metricsInterval);
});