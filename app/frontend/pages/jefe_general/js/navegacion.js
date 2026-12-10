// ============================================
// NAVEGACION - Jefe General (Versión Mejorada)
// ============================================

var currentView = 'dashboard';
var viewsCache = {};

function initNavegacion() {
    document.querySelectorAll('.nav-link[data-page]').forEach(function(link) {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            var page = this.getAttribute('data-page');
            
            // Guardar la página actual en el historial
            history.pushState({ page: page }, '', '#' + page);
            
            // Navegar a la página seleccionada
            navegarA(page);
            
            // Actualizar clase active
            document.querySelectorAll('.nav-link').forEach(function(l) { 
                l.classList.remove('active'); 
            });
            this.classList.add('active');
        });
    });
    
    // Manejar navegación con el botón de retroceso
    window.addEventListener('popstate', function(event) {
        if (event.state && event.state.page) {
            navegarA(event.state.page);
            document.querySelectorAll('.nav-link[data-page]').forEach(function(l) {
                l.classList.toggle('active', l.getAttribute('data-page') === event.state.page);
            });
        }
    });
    
    // Cargar la página inicial desde la URL si existe
    var hash = window.location.hash.replace('#', '');
    if (hash && ['dashboard', 'trabajadores', 'asignaciones', 'reportes', 'auditoria', 'perfil'].includes(hash)) {
        setTimeout(function() {
            navegarA(hash);
            document.querySelectorAll('.nav-link[data-page]').forEach(function(l) {
                l.classList.toggle('active', l.getAttribute('data-page') === hash);
            });
        }, 100);
    }
}

function navegarA(page) {
    if (page === currentView) return;
    
    currentView = page;
    
    // Mostrar indicador de carga
    mostrarCarga(true);
    
    // Ocultar todas las secciones
    var secciones = {
        'dashboard': 'dashboardContent',
        'trabajadores': 'trabajadoresContent',
        'asignaciones': 'asignacionesContent',
        'reportes': 'reportesContent',
        'auditoria': 'auditoriaContent',
        'perfil': 'perfilContent'
    };
    
    Object.keys(secciones).forEach(function(key) {
        var el = document.getElementById(secciones[key]);
        if (el) el.style.display = 'none';
    });
    
    // Mostrar la sección seleccionada
    var idMostrar = secciones[page];
    if (idMostrar) {
        var el = document.getElementById(idMostrar);
        if (el) {
            el.style.display = 'block';
            actualizarHeader(page);
        }
    }
    
    // Cargar datos específicos de la página - USAR LAS FUNCIONES REALES
    setTimeout(function() {
        switch(page) {
            case 'dashboard':
                if (typeof cargarDatos === 'function') cargarDatos();
                break;
            case 'trabajadores':
                // PRIMERO: intentar usar la función real de trabajadores.js
                if (typeof cargarListaTrabajadores === 'function') {
                    cargarListaTrabajadores();
                } else if (typeof cargarTrabajadores === 'function') {
                    cargarTrabajadores();
                } else {
                    // SOLO si no existe, usar el básico
                    cargarTrabajadoresBasico();
                }
                break;
            case 'asignaciones':
                if (typeof cargarListaAsignaciones === 'function') {
                    cargarListaAsignaciones();
                } else if (typeof cargarAsignaciones === 'function') {
                    cargarAsignaciones();
                } else {
                    cargarAsignacionesBasico();
                }
                break;
            case 'reportes':
                if (typeof cargarReportesData === 'function') {
                    cargarReportesData();
                } else if (typeof cargarReportes === 'function') {
                    cargarReportes();
                } else {
                    cargarReportesBasico();
                }
                break;
            case 'auditoria':
                if (typeof cargarAuditoriaData === 'function') {
                    cargarAuditoriaData();
                } else if (typeof cargarAuditoria === 'function') {
                    cargarAuditoria();
                } else {
                    cargarAuditoriaBasico();
                }
                break;
            case 'perfil':
                if (typeof cargarPerfil === 'function') {
                    cargarPerfil();
                } else {
                    cargarPerfilBasico();
                }
                break;
        }
        mostrarCarga(false);
    }, 300);
}

function actualizarHeader(page) {
    var header = document.querySelector('.page-header');
    if (!header) return;
    
    var titulos = {
        'dashboard': { titulo: 'Dashboard Ejecutivo', descripcion: 'Vista general del estado de la empresa', icono: 'fa-chart-pie' },
        'trabajadores': { titulo: 'Gestión de Trabajadores', descripcion: 'Administra todos los trabajadores de la empresa', icono: 'fa-users' },
        'asignaciones': { titulo: 'Gestión de Asignaciones', descripcion: 'Administra las asignaciones de trabajadores a lugares', icono: 'fa-tasks' },
        'reportes': { titulo: 'Reportes del Sistema', descripcion: 'Visualiza y genera reportes personalizados', icono: 'fa-file-alt' },
        'auditoria': { titulo: 'Auditoría del Sistema', descripcion: 'Registro detallado de todas las acciones', icono: 'fa-history' },
        'perfil': { titulo: 'Mi Perfil', descripcion: 'Administra tu información personal', icono: 'fa-user-circle' }
    };
    
    var info = titulos[page] || titulos.dashboard;
    var h1 = header.querySelector('h1');
    var p = header.querySelector('p');
    
    if (h1) {
        h1.innerHTML = '<i class="fas ' + info.icono + '" style="color: var(--primary);"></i> ' + info.titulo;
    }
    if (p) {
        p.textContent = info.descripcion;
    }
}

function mostrarCarga(mostrar) {
    var bar = document.getElementById('loadingBar');
    if (bar) {
        if (mostrar) {
            bar.style.width = '70%';
            setTimeout(function() { bar.style.width = '100%'; }, 300);
        } else {
            bar.style.width = '0';
        }
    }
}

// ============================================
// FUNCIONES PARA CADA SECCIÓN
// ============================================

function mostrarDashboard() {
    navegarA('dashboard');
}

function mostrarTrabajadores() {
    navegarA('trabajadores');
}

function mostrarAsignaciones() {
    navegarA('asignaciones');
}

function mostrarReportes() {
    navegarA('reportes');
}

function mostrarAuditoria() {
    navegarA('auditoria');
}

function mostrarPerfil() {
    navegarA('perfil');
}

// ============================================
// PERFIL - CONTENIDO COMPLETO
// ============================================

function cargarPerfilBasico() {
    var container = document.getElementById('perfilContent');
    if (!container) return;
    if (container.querySelector('.content-card')) return;
    
    var userData = { nombre: 'Jefe General', rol: 'Jefe General', email: 'jefe.general@empresa.com' };
    try {
        var sessionData = JSON.parse(localStorage.getItem('Gestion_v14_session'));
        if (sessionData && sessionData.usuario) {
            userData = sessionData.usuario;
        }
    } catch(e) {}
    
    var initials = (userData.nombre || userData.username || 'U').charAt(0).toUpperCase();
    
    container.innerHTML = `
        <div style="display: grid; grid-template-columns: 300px 1fr; gap: 24px;">
            <div class="content-card" style="text-align: center;">
                <div class="card-body">
                    <div style="width: 120px; height: 120px; border-radius: 50%; background: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 48px; font-weight: 700; color: white; margin: 0 auto 16px;" id="profileAvatar">${initials}</div>
                    <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 4px;" id="profileName">${userData.nombre || userData.username || 'Usuario'}</h2>
                    <p style="color: var(--text-muted); font-size: 14px;" id="profileRole">${userData.rol || '---'}</p>
                    <hr style="border-color: var(--border-light); margin: 16px 0;">
                    <p style="font-size: 12px; color: var(--text-muted);">
                        <i class="fas fa-calendar-alt"></i> Miembro desde: <span id="profileMemberSince">${userData.createdAt ? new Date(userData.createdAt).toLocaleDateString('es-CO') : 'Hoy'}</span>
                    </p>
                </div>
            </div>
            <div>
                <div class="content-card" style="margin-bottom: 16px;">
                    <div class="card-header">
                        <h3><i class="fas fa-id-card"></i> Información de la cuenta</h3>
                        <button class="btn btn-sm btn-secondary" onclick="mostrarCambioPassword()">
                            <i class="fas fa-key"></i> Cambiar Contraseña
                        </button>
                    </div>
                    <div class="card-body">
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                            <div>
                                <label style="font-size: 12px; color: var(--text-muted); display: block; margin-bottom: 4px;">Nombre completo</label>
                                <div style="font-weight: 500;" id="infoNombre">${userData.nombre || '---'}</div>
                            </div>
                            <div>
                                <label style="font-size: 12px; color: var(--text-muted); display: block; margin-bottom: 4px;">Nombre de usuario</label>
                                <div style="font-weight: 500;" id="infoUsername">${userData.username || '---'}</div>
                            </div>
                            <div>
                                <label style="font-size: 12px; color: var(--text-muted); display: block; margin-bottom: 4px;">Rol</label>
                                <div><span class="badge badge-info" id="infoRol">${userData.rol || '---'}</span></div>
                            </div>
                            <div>
                                <label style="font-size: 12px; color: var(--text-muted); display: block; margin-bottom: 4px;">Estado</label>
                                <div><span class="badge badge-success" id="infoEstado">Activo</span></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="content-card">
                    <div class="card-header">
                        <h3><i class="fas fa-globe"></i> Dispositivos conectados</h3>
                        <button class="btn btn-sm btn-secondary" onclick="cargarSesionesPerfil()">
                            <i class="fas fa-sync-alt"></i> Actualizar
                        </button>
                    </div>
                    <div class="card-body" id="sessionsContainer">
                        <p style="color: var(--text-muted); font-size: 13px; text-align:center;padding:10px">
                            <i class="fas fa-spinner fa-spin"></i> Cargando sesiones...
                        </p>
                    </div>
                </div>
            </div>
        </div>
    `;
    cargarSesionesPerfil();
}

function cargarSesionesPerfil() {
    var container = document.getElementById('sessionsContainer');
    if (!container) return;
    
    var sesiones = [
        { dispositivo: 'Chrome en Windows', ip: '192.168.1.1', fecha: new Date().toLocaleString('es-CO'), actual: true },
        { dispositivo: 'Safari en iPhone', ip: '192.168.1.2', fecha: new Date(Date.now() - 3600000 * 2).toLocaleString('es-CO'), actual: false },
        { dispositivo: 'Firefox en Mac', ip: '192.168.1.3', fecha: new Date(Date.now() - 3600000 * 24).toLocaleString('es-CO'), actual: false }
    ];
    
    container.innerHTML = sesiones.map(function(s) {
        return `
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--border-light);">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <i class="fas ${s.actual ? 'fa-laptop' : 'fa-mobile-alt'}" style="color: ${s.actual ? 'var(--success)' : 'var(--text-muted)'};"></i>
                    <div>
                        <div style="font-weight: 500; font-size: 14px;">${s.dispositivo}</div>
                        <div style="font-size: 12px; color: var(--text-muted);">IP: ${s.ip} • ${s.fecha}</div>
                    </div>
                </div>
                ${s.actual ? '<span class="badge badge-success">Sesión actual</span>' : '<button class="btn btn-sm btn-danger" onclick="cerrarSesionRemota(\'' + s.ip + '\')"><i class="fas fa-times"></i> Cerrar</button>'}
            </div>
        `;
    }).join('');
}

function cerrarSesionRemota(ip) {
    if (confirm('¿Cerrar sesión desde la IP ' + ip + '?')) {
        if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
            GestionUtils.showToast('✅ Sesión cerrada correctamente', 'success');
        } else {
            alert('✅ Sesión cerrada correctamente');
        }
        cargarSesionesPerfil();
    }
}

function mostrarCambioPassword() {
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('🔑 Abriendo cambio de contraseña...', 'info');
    } else {
        alert('🔑 Abriendo cambio de contraseña...');
    }
}

// ============================================
// CONTENIDO BÁSICO DE RESPALDO (SOLO si no existen los archivos JS)
// ============================================

function cargarTrabajadoresBasico() {
    var container = document.getElementById('trabajadoresContent');
    if (!container) return;
    if (container.querySelector('.content-card')) return;
    
    container.innerHTML = `
        <div class="page-header">
            <div>
                <h1><i class="fas fa-users" style="color: var(--primary);"></i> Gestión de Trabajadores</h1>
                <p>Administra todos los trabajadores de la empresa</p>
            </div>
            <div class="header-actions">
                <button class="btn btn-primary" onclick="agregarTrabajador()">
                    <i class="fas fa-plus"></i> Nuevo Trabajador
                </button>
            </div>
        </div>
        <div class="content-card">
            <div class="card-header">
                <h3><i class="fas fa-list"></i> Lista de Trabajadores</h3>
                <div class="search-box">
                    <i class="fas fa-search"></i>
                    <input type="text" placeholder="Buscar trabajador..." id="searchTrabajador" onkeyup="buscarTrabajador()">
                </div>
            </div>
            <div class="card-body">
                <div style="overflow-x: auto;">
                    <table class="data-table" id="tablaTrabajadores">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Nombre</th>
                                <th>Cédula</th>
                                <th>Rol</th>
                                <th>Turno</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyTrabajadores">
                            <tr><td colspan="7" style="text-align: center; padding: 40px;">
                                <i class="fas fa-spinner fa-spin"></i> Cargando trabajadores...
                            </td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    if (typeof api !== 'undefined') {
        api.getTrabajadores({ limit: 50 }).then(function(result) {
            var tbody = document.getElementById('tbodyTrabajadores');
            if (!tbody) return;
            if (!result.data.trabajadores.length) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">No hay trabajadores registrados</td></tr>';
                return;
            }
            tbody.innerHTML = result.data.trabajadores.map(function(t, i) {
                return '<tr>' +
                    '<td>' + (i + 1) + '</td>' +
                    '<td><div style="display: flex; align-items: center; gap: 10px;">' +
                        '<div style="width: 32px; height: 32px; border-radius: 50%; background: ' + getColor(t.nombre_completo) + '; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: white; flex-shrink: 0;">' +
                            getInitials(t.nombre_completo) +
                        '</div>' +
                        escapeHtml(t.nombre_completo) +
                    '</div></td>' +
                    '<td>' + escapeHtml(t.cedula) + '</td>' +
                    '<td><span class="badge badge-info">' + escapeHtml(t.rol) + '</span></td>' +
                    '<td>' + escapeHtml(t.turno) + '</td>' +
                    '<td><span class="badge ' + (t.activo ? 'badge-success' : 'badge-error') + '">' + (t.activo ? 'Activo' : 'Inactivo') + '</span></td>' +
                    '<td>' +
                        '<button class="btn btn-sm btn-secondary" onclick="editarTrabajador(\'' + t._id + '\')"><i class="fas fa-edit"></i></button> ' +
                        '<button class="btn btn-sm btn-danger" onclick="eliminarTrabajador(\'' + t._id + '\')"><i class="fas fa-trash"></i></button>' +
                    '</td>' +
                '</tr>';
            }).join('');
        }).catch(function(error) {
            console.error('Error cargando trabajadores:', error);
        });
    }
}

function cargarAsignacionesBasico() {
    var container = document.getElementById('asignacionesContent');
    if (!container) return;
    if (container.querySelector('.content-card')) return;
    
    container.innerHTML = `
        <div class="page-header">
            <div>
                <h1><i class="fas fa-tasks" style="color: var(--primary);"></i> Gestión de Asignaciones</h1>
                <p>Administra las asignaciones de trabajadores a lugares</p>
            </div>
            <div class="header-actions">
                <button class="btn btn-primary" onclick="agregarAsignacion()">
                    <i class="fas fa-plus"></i> Nueva Asignación
                </button>
            </div>
        </div>
        <div class="content-card">
            <div class="card-header">
                <h3><i class="fas fa-link"></i> Asignaciones Activas</h3>
            </div>
            <div class="card-body">
                <div style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Trabajador</th>
                                <th>Lugar</th>
                                <th>Fecha Inicio</th>
                                <th>Fecha Fin</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyAsignaciones">
                            <tr><td colspan="6" style="text-align: center; padding: 40px;">
                                <i class="fas fa-spinner fa-spin"></i> Cargando asignaciones...
                            </td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    if (typeof api !== 'undefined') {
        api.getAsignaciones({}).then(function(result) {
            var tbody = document.getElementById('tbodyAsignaciones');
            if (!tbody) return;
            if (!result.data.asignaciones.length) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: var(--text-muted);">No hay asignaciones registradas</td></tr>';
                return;
            }
            api.getTrabajadores({ limit: 50 }).then(function(trabajadores) {
                var map = {};
                trabajadores.data.trabajadores.forEach(function(t) {
                    map[t._id] = t.nombre_completo;
                });
                tbody.innerHTML = result.data.asignaciones.map(function(a) {
                    return '<tr>' +
                        '<td>' + (map[a.trabajador_id] || 'Desconocido') + '</td>' +
                        '<td>' + a.lugar_nombre + '</td>' +
                        '<td>' + new Date(a.fecha_inicio).toLocaleDateString('es-CO') + '</td>' +
                        '<td>' + (a.fecha_fin ? new Date(a.fecha_fin).toLocaleDateString('es-CO') : 'Sin fecha') + '</td>' +
                        '<td><span class="badge ' + (a.estado === 'activa' ? 'badge-success' : 'badge-warning') + '">' + a.estado + '</span></td>' +
                        '<td>' +
                            '<button class="btn btn-sm btn-secondary" onclick="editarAsignacion(\'' + a._id + '\')"><i class="fas fa-edit"></i></button> ' +
                            '<button class="btn btn-sm btn-danger" onclick="eliminarAsignacion(\'' + a._id + '\')"><i class="fas fa-trash"></i></button>' +
                        '</td>' +
                    '</tr>';
                }).join('');
            });
        }).catch(function(error) {
            console.error('Error cargando asignaciones:', error);
        });
    }
}

function cargarReportesBasico() {
    var container = document.getElementById('reportesContent');
    if (!container) return;
    if (container.querySelector('.content-card')) return;
    
    container.innerHTML = `
        <div class="page-header">
            <div>
                <h1><i class="fas fa-file-alt" style="color: var(--primary);"></i> Reportes del Sistema</h1>
                <p>Visualiza y genera reportes personalizados</p>
            </div>
            <div class="header-actions">
                <button class="btn btn-secondary" onclick="exportarReporteGeneral()">
                    <i class="fas fa-file-pdf"></i> Exportar Todo
                </button>
            </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
            <div class="content-card">
                <div class="card-header">
                    <h3><i class="fas fa-users" style="color: var(--primary);"></i> Trabajadores por Rol</h3>
                </div>
                <div class="card-body">
                    <div class="chart-container" style="height: 200px;">
                        <canvas id="reporteRolChart"></canvas>
                    </div>
                </div>
            </div>
            <div class="content-card">
                <div class="card-header">
                    <h3><i class="fas fa-map-marker-alt" style="color: var(--accent);"></i> Asignaciones por Lugar</h3>
                </div>
                <div class="card-body">
                    <div class="chart-container" style="height: 200px;">
                        <canvas id="reporteLugarChart"></canvas>
                    </div>
                </div>
            </div>
        </div>
        <div class="content-card" style="margin-top: 24px;">
            <div class="card-header">
                <h3><i class="fas fa-history" style="color: var(--warning);"></i> Actividad Reciente</h3>
            </div>
            <div class="card-body">
                <div class="activity-feed" id="reporteActividad">
                    <div style="text-align: center; padding: 20px; color: var(--text-muted);">
                        <i class="fas fa-spinner fa-spin"></i> Cargando actividad...
                    </div>
                </div>
            </div>
        </div>
    `;
    
    if (typeof api !== 'undefined' && typeof Chart !== 'undefined') {
        api.getTrabajadorStats().then(function(stats) {
            var porRol = stats.data.porRol || [];
            var ctx = document.getElementById('reporteRolChart');
            if (ctx) {
                new Chart(ctx.getContext('2d'), {
                    type: 'bar',
                    data: {
                        labels: porRol.map(function(r) { return r._id; }),
                        datasets: [{
                            label: 'Trabajadores',
                            data: porRol.map(function(r) { return r.count; }),
                            backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } }
                    }
                });
            }
        });
        api.getAuditoria({ limit: 10 }).then(function(result) {
            var feed = document.getElementById('reporteActividad');
            if (!feed) return;
            if (!result.data.logs.length) {
                feed.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-muted);">No hay actividad reciente</div>';
                return;
            }
            feed.innerHTML = result.data.logs.map(function(log) {
                return '<div class="activity-item">' +
                    '<div class="activity-dot" style="background: var(--primary);"></div>' +
                    '<div style="flex: 1;">' +
                        '<div style="font-weight: 500; color: var(--text-primary);">' + log.accion + ' - ' + log.entidad + '</div>' +
                        '<div style="font-size: 12px; color: var(--text-muted);">' + (log.usuario_nombre || 'Sistema') + ' • ' + new Date(log.createdAt).toLocaleString('es-CO') + '</div>' +
                        '<div style="font-size: 12px; color: var(--text-secondary);">' + (log.descripcion || '') + '</div>' +
                    '</div>' +
                '</div>';
            }).join('');
        });
    }
}

function cargarAuditoriaBasico() {
    var container = document.getElementById('auditoriaContent');
    if (!container) return;
    if (container.querySelector('.content-card')) return;
    
    container.innerHTML = `
        <div class="page-header">
            <div>
                <h1><i class="fas fa-history" style="color: var(--primary);"></i> Auditoría del Sistema</h1>
                <p>Registro detallado de todas las acciones</p>
            </div>
            <div class="header-actions">
                <select class="form-control" id="filtroAuditoria" onchange="filtrarAuditoria()" style="min-width: 150px;">
                    <option value="todos">Todos</option>
                    <option value="login">Logins</option>
                    <option value="crear">Creaciones</option>
                    <option value="actualizar">Actualizaciones</option>
                    <option value="eliminar">Eliminaciones</option>
                </select>
            </div>
        </div>
        <div class="content-card">
            <div class="card-header">
                <h3><i class="fas fa-clipboard-list"></i> Registro de Auditoría</h3>
            </div>
            <div class="card-body">
                <div style="overflow-x: auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Usuario</th>
                                <th>Acción</th>
                                <th>Entidad</th>
                                <th>Descripción</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyAuditoria">
                            <tr><td colspan="5" style="text-align: center; padding: 40px;">
                                <i class="fas fa-spinner fa-spin"></i> Cargando auditoría...
                            </td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    
    if (typeof api !== 'undefined') {
        api.getAuditoria({ limit: 100 }).then(function(result) {
            var tbody = document.getElementById('tbodyAuditoria');
            if (!tbody) return;
            if (!result.data.logs.length) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px; color: var(--text-muted);">No hay registros de auditoría</td></tr>';
                return;
            }
            tbody.innerHTML = result.data.logs.map(function(log) {
                return '<tr>' +
                    '<td>' + new Date(log.createdAt).toLocaleString('es-CO') + '</td>' +
                    '<td>' + (log.usuario_nombre || 'Sistema') + '</td>' +
                    '<td><span class="badge badge-info">' + log.accion + '</span></td>' +
                    '<td>' + log.entidad + '</td>' +
                    '<td>' + (log.descripcion || log.entidad_nombre || '') + '</td>' +
                '</tr>';
            }).join('');
        }).catch(function(error) {
            console.error('Error cargando auditoría:', error);
        });
    }
}

// ============================================
// FUNCIONES AUXILIARES
// ============================================

function getInitials(nombre) {
    if (!nombre) return '?';
    var parts = nombre.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return nombre.substring(0, 2).toUpperCase();
}

function getColor(str) {
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    var hue = Math.abs(hash) % 360;
    return 'hsl(' + hue + ', 70%, 50%)';
}

// ============================================
// FUNCIONES PARA BOTONES DE ACCIÓN
// ============================================

function agregarTrabajador() {
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('📝 Abriendo formulario de nuevo trabajador...', 'info');
    } else {
        alert('📝 Abriendo formulario de nuevo trabajador...');
    }
}

function agregarAsignacion() {
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('📝 Abriendo formulario de nueva asignación...', 'info');
    } else {
        alert('📝 Abriendo formulario de nueva asignación...');
    }
}

function editarTrabajador(id) {
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('✏️ Editando trabajador ' + id + '...', 'info');
    } else {
        alert('✏️ Editando trabajador ' + id + '...');
    }
}

function eliminarTrabajador(id) {
    if (confirm('¿Estás seguro de eliminar este trabajador?')) {
        if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
            fetch('/api/trabajadores/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + (JSON.parse(localStorage.getItem('Gestor-de-Trabajadores_v16_session') || '{}').accessToken || '') } }).then(r => r.json()).then(d => GestionUtils.showToast(d.message || (d.success ? 'Trabajador eliminado' : 'No se pudo eliminar'), d.success ? 'success' : 'error')).catch(() => GestionUtils.showToast('Error de conexión', 'error'));
        } else {
            fetch('/api/trabajadores/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + (JSON.parse(localStorage.getItem('Gestor-de-Trabajadores_v16_session') || '{}').accessToken || '') } }).catch(() => alert('Error de conexión'));
        }
    }
}

function editarAsignacion(id) {
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('✏️ Editando asignación ' + id + '...', 'info');
    } else {
        alert('✏️ Editando asignación ' + id + '...');
    }
}

function eliminarAsignacion(id) {
    if (confirm('¿Estás seguro de eliminar esta asignación?')) {
        if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
            fetch('/api/asignaciones/' + encodeURIComponent(id) + '/cancelar', { method: 'PUT', headers: { 'Content-Type':'application/json', Authorization: 'Bearer ' + (JSON.parse(localStorage.getItem('Gestor-de-Trabajadores_v16_session') || '{}').accessToken || '') }, body: JSON.stringify({ motivo: 'Cancelación solicitada desde la interfaz' }) }).then(r => r.json()).then(d => GestionUtils.showToast(d.message || (d.success ? 'Asignación cancelada' : 'No se pudo cancelar'), d.success ? 'success' : 'error')).catch(() => GestionUtils.showToast('Error de conexión', 'error'));
        } else {
            fetch('/api/asignaciones/' + encodeURIComponent(id) + '/cancelar', { method: 'PUT', headers: { 'Content-Type':'application/json', Authorization: 'Bearer ' + (JSON.parse(localStorage.getItem('Gestor-de-Trabajadores_v16_session') || '{}').accessToken || '') }, body: JSON.stringify({ motivo: 'Cancelación solicitada desde la interfaz' }) }).catch(() => alert('Error de conexión'));
        }
    }
}

function buscarTrabajador() {
    var input = document.getElementById('searchTrabajador');
    if (!input) return;
    var filter = input.value.toLowerCase();
    var rows = document.querySelectorAll('#tbodyTrabajadores tr');
    rows.forEach(function(row) {
        var text = row.textContent.toLowerCase();
        row.style.display = text.includes(filter) ? '' : 'none';
    });
}

function filtrarAuditoria() {
    var filtro = document.getElementById('filtroAuditoria');
    if (!filtro) return;
    var value = filtro.value;
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('🔍 Filtro aplicado: ' + value, 'info');
    }
}

function exportarReporteGeneral() {
    if (typeof GestionUtils !== 'undefined' && GestionUtils.showToast) {
        GestionUtils.showToast('📊 Exportando reporte general...', 'info');
    } else {
        alert('📊 Exportando reporte general...');
    }
}

// ============================================
// INICIALIZAR NAVEGACIÓN
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    initNavegacion();
    
    if (!window.location.hash || window.location.hash === '#dashboard') {
        mostrarDashboard();
    }
});

// Exponer funciones globalmente
window.mostrarDashboard = mostrarDashboard;
window.mostrarTrabajadores = mostrarTrabajadores;
window.mostrarAsignaciones = mostrarAsignaciones;
window.mostrarReportes = mostrarReportes;
window.mostrarAuditoria = mostrarAuditoria;
window.mostrarPerfil = mostrarPerfil;
window.navegarA = navegarA;
window.agregarTrabajador = agregarTrabajador;
window.agregarAsignacion = agregarAsignacion;
window.editarTrabajador = editarTrabajador;
window.eliminarTrabajador = eliminarTrabajador;
window.editarAsignacion = editarAsignacion;
window.eliminarAsignacion = eliminarAsignacion;
window.buscarTrabajador = buscarTrabajador;
window.filtrarAuditoria = filtrarAuditoria;
window.exportarReporteGeneral = exportarReporteGeneral;
window.cargarSesionesPerfil = cargarSesionesPerfil;
window.cerrarSesionRemota = cerrarSesionRemota;
window.mostrarCambioPassword = mostrarCambioPassword;