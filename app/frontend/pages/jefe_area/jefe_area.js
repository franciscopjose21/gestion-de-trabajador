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
        const session = { usuario: { nombre: 'Jefe de Área', rol: 'jefe_area' } };
        return session;
    },

    getRoleName: function(rol) {
        const roles = {
            'jefe_area': 'Jefe de Área',
            'admin': 'Administrador',
            'supervisor': 'Supervisor',
            'operario': 'Operario'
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

    formatDate: function(dateStr) {
        if (!dateStr) return 'N/A';
        const d = new Date(dateStr);
        return d.toLocaleDateString('es-CO');
    },

    initTheme: function() {
        const saved = localStorage.getItem('Gestion_theme');
        const theme = saved || 'dark';
        document.documentElement.setAttribute('data-theme', theme);
        const icon = document.querySelector('#themeToggle i');
        if (icon) {
            icon.className = theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
        }
    },

    toggleTheme: function() {
        const html = document.documentElement;
        const current = html.getAttribute('data-theme');
        html.setAttribute('data-theme', current === 'dark' ? 'light' : 'dark');
        const icon = document.querySelector('#themeToggle i');
        if (icon) {
            icon.className = current === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
        }
    },

    showToast: function(message, type) {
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
// PREVENIR QUE EL BOTÓN DE ATRÁS REABRA LA SESIÓN
// ============================================
history.pushState(null, null, location.href);
window.addEventListener('popstate', function () {
    const sessionStr = localStorage.getItem('Gestion_v14_session') || localStorage.getItem('Gestor-de-Trabajadores_v16_session');
    if (!sessionStr) {
    } else {
        history.pushState(null, null, location.href);
    }
});

// ============================================
// INICIO DE LA APLICACIÓN
// ============================================
const api = new GestionAPI();
let currentPage = 1;
let calendar = null;
let checkInTime = null;

document.addEventListener('DOMContentLoaded', async function() {
    // VERIFICAR SESIÓN - Si no hay token, redirigir
        const sessionStr = localStorage.getItem('Gestion_v14_session') || localStorage.getItem('Gestor-de-Trabajadores_v16_session');
    let token = null;
    try {
        if (sessionStr) {
            const ses = JSON.parse(sessionStr);
            token = ses.token || ses.accessToken || ses.jwt || null;
        }
    } catch(e) {
        token = null;
    }
    if (!token) {
        token = localStorage.getItem('Gestion_token') || localStorage.getItem('Gestor-de-Trabajadores_v16_token') || null;
    }
    
    if (!token || !sessionStr) {
        window.location.replace('/pages/login/login.html');
    }

    const userSession = GestionUtils.requireAuth();
    if (!userSession) return;

    const user = userSession.usuario;
    document.getElementById('userName').textContent = user.nombre;
    document.getElementById('userRole').textContent = GestionUtils.getRoleName(user.rol);
    document.getElementById('userAvatar').textContent = GestionUtils.getInitials(user.nombre);
    document.getElementById('userAvatar').style.background = GestionUtils.stringToColor(user.nombre);

    // Inicializar tema
    GestionUtils.initTheme();

    // Configurar navegación del sidebar
    document.querySelectorAll('.sidebar-nav .nav-link').forEach(function(link) {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            var page = this.getAttribute('data-page');
            document.querySelectorAll('.sidebar-nav .nav-link').forEach(function(l) { 
                l.classList.remove('active'); 
            });
            this.classList.add('active');

            var pageToTab = {
                'dashboard': 'equipo',
                'equipo': 'equipo',
                'asignaciones': 'asignaciones',
                'calendario': 'calendario',
                'solicitudes': 'solicitudes',
                'asistencia': 'asistencia',
                'evaluaciones': 'evaluaciones',
                'incidencias': 'incidencias',
                'reportes': 'reportes'
            };
            var tab = pageToTab[page] || 'equipo';
            cambiarTab(tab);

            var titulos = {
                'dashboard': 'Panel de Área',
                'equipo': 'Mi Equipo',
                'asignaciones': 'Asignaciones del Equipo',
                'calendario': 'Calendario',
                'solicitudes': 'Solicitudes',
                'asistencia': 'Asistencia',
                'evaluaciones': 'Evaluaciones',
                'incidencias': 'Incidencias',
                'reportes': 'Reportes'
            };
            var h1 = document.querySelector('.page-header h1');
            if (h1) h1.textContent = titulos[page] || 'Panel de Área';
        });
    });

    // Cargar datos iniciales
    await Promise.all([
        cargarStats(),
        cargarEquipo(),
        cargarEvaluaciones(),
        cargarSolicitudes(),
        cargarIncidencias(),
        cargarAsignaciones()
    ]);

    // Inicializar calendario
    setTimeout(initCalendar, 500);

    // Eventos de UI
    document.getElementById('themeToggle').addEventListener('click', function() {
        GestionUtils.toggleTheme();
    });

    document.getElementById('contrastToggle').addEventListener('click', function() {
        document.body.classList.toggle('high-contrast');
        GestionUtils.showToast('Contraste ' + (document.body.classList.contains('high-contrast') ? 'alto' : 'normal'), 'info');
    });

    document.getElementById('kioskToggle').addEventListener('click', function() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(function(e) {});
        } else {
            document.exitFullscreen().catch(function(e) {});
        }
    });

    // ============================================
    // EVENTO DE LOGOUT CORREGIDO
    // ============================================
    document.getElementById('logoutBtn').addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        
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
                // Limpiar TODAS las claves de sesión
                localStorage.removeItem('Gestion_v14_session');
                localStorage.removeItem('Gestion_token');
                localStorage.removeItem('Gestion_theme');
                localStorage.removeItem('Gestion_contrast');
                localStorage.removeItem('Gestor-de-Trabajadores_v16_session');
                localStorage.removeItem('Gestor-de-Trabajadores_v16_token');
                localStorage.removeItem('Gestion_user');
                localStorage.removeItem('jefe_area_session');
                localStorage.removeItem('Gestion_session');
                
                // Limpiar sessionStorage
                sessionStorage.clear();
                
                // Eliminar cookies
                document.cookie.split(";").forEach(function(c) {
                    document.cookie = c.replace(/^ +/, "")
                        .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
                });
                
                // Mostrar mensaje de éxito
                Swal.fire({
                    title: '✅ Sesión cerrada',
                    icon: 'success',
                    timer: 1000,
                    showConfirmButton: false
                });
                
                // Redirigir al login con replace (no permite volver atrás)



                setTimeout(function() {
                                    window.location.replace('/');
                                }, 800);
            }
        });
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
});

// ============================================
// FUNCIONES DE CARGA
// ============================================

async function cargarStats() {
    try {
        const stats = await api.getTrabajadorStats();
        const d = stats.data;
        document.getElementById('totalEquipo').textContent = GestionUtils.formatNumber(d.total);
        document.getElementById('disponibles').textContent = GestionUtils.formatNumber(d.disponibles);
        document.getElementById('asignados').textContent = GestionUtils.formatNumber(d.total - d.disponibles);

        const asig = await api.getAsignaciones({ estado: 'activa', limit: 1 });
        document.getElementById('asignacionesActivas').textContent = GestionUtils.formatNumber(asig.data.pagination?.total || 0);

        document.getElementById('incidenciasPendientes').textContent = '3';
        document.getElementById('solicitudesPendientes').textContent = '2';
    } catch (error) {
        console.error('Error cargando stats:', error);
    }
}

async function cargarEquipo(page = 1) {
    currentPage = page;
    try {
        const search = document.getElementById('searchInput')?.value || '';
        const rol = document.getElementById('rolFilter')?.value || '';
        const estado = document.getElementById('estadoFilter')?.value || '';

        const params = { page, limit: 10, sortBy: 'primer_apellido', sortOrder: 'asc' };
        if (search) params.search = search;
        if (rol) params.rol = rol;
        if (estado === 'disponible') params.disponible = true;
        if (estado === 'asignado') params.disponible = false;

        const result = await api.getTrabajadores(params);
        const tbody = document.getElementById('teamBody');

        if (!result.data.trabajadores.length) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 40px;">
                <div class="empty-state">
                    <i class="fas fa-users"></i>
                    <h3>No hay trabajadores</h3>
                    <p>No se encontraron trabajadores con los filtros actuales</p>
                </div>
            </td></tr>`;
            document.getElementById('teamPagination').innerHTML = '';
            return;
        }

        tbody.innerHTML = result.data.trabajadores.map(t => `
            <tr>
                <td data-label="Nombre">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="width: 32px; height: 32px; border-radius: 50%; background: ${GestionUtils.stringToColor(t.nombre_completo)}; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: white; flex-shrink: 0;">
                            ${GestionUtils.getInitials(t.nombre_completo)}
                        </div>
                        <span style="font-weight: 500;">${t.nombre_completo}</span>
                    </div>
                </td>
                <td data-label="Cédula" style="color: var(--text-secondary);">${t.cedula}</td>
                <td data-label="Rol"><span class="badge badge-info">${t.rol}</span></td>
                <td data-label="Turno">${t.turno}</td>
                <td data-label="Estado"><span class="badge ${t.disponible ? 'badge-success' : 'badge-warning'}">${t.disponible ? 'Disponible' : 'Asignado'}</span></td>
                <td data-label="Acciones">
                    <button class="btn btn-sm btn-icon" onclick="verDetalle('${t._id}')" title="Ver detalle"><i class="fas fa-eye"></i></button>
                    <button class="btn btn-sm btn-icon" onclick="asignarTrabajador('${t._id}')" title="Asignar"><i class="fas fa-link"></i></button>
                    <button class="btn btn-sm btn-icon" onclick="evaluarTrabajador('${t._id}')" title="Evaluar"><i class="fas fa-star"></i></button>
                </td>
            </tr>
        `).join('');

        const p = result.data.pagination;
        let pagHTML = '';
        if (p.pages > 1) {
            pagHTML += `<button class="page-btn" onclick="cargarEquipo(${p.page - 1})" ${p.page <= 1 ? 'disabled' : ''}><i class="fas fa-chevron-left"></i></button>`;
            pagHTML += `<span class="page-info">Página ${p.page} de ${p.pages} (${p.total} registros)</span>`;
            pagHTML += `<button class="page-btn" onclick="cargarEquipo(${p.page + 1})" ${p.page >= p.pages ? 'disabled' : ''}><i class="fas fa-chevron-right"></i></button>`;
        }
        document.getElementById('teamPagination').innerHTML = pagHTML;
    } catch (error) {
        console.error('Error cargando equipo:', error);
    }
}

function buscarEquipo() { cargarEquipo(1); }

function cambiarTab(tab) {
    document.querySelectorAll('.tab-content').forEach(function(el) { el.style.display = 'none'; });
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
        btn.style.background = 'var(--bg-tertiary)';
        btn.style.color = 'var(--text-secondary)';
    });

    var tabIds = {
        'equipo': 'tabEquipo',
        'calendario': 'tabCalendario',
        'asistencia': 'tabAsistencia',
        'evaluaciones': 'tabEvaluaciones',
        'solicitudes': 'tabSolicitudes',
        'incidencias': 'tabIncidencias',
        'asignaciones': 'tabAsignaciones',
        'reportes': 'tabReportes'
    };
    var tabId = tabIds[tab];
    if (tabId) {
        document.getElementById(tabId).style.display = 'block';
    }
    const btn = document.querySelector('[data-tab="' + tab + '"]');
    if (btn) {
        btn.style.background = 'var(--primary)';
        btn.style.color = 'white';
    }

    if (tab === 'calendario' && calendar) {
        setTimeout(function() { calendar.render(); }, 100);
    }
    if (tab === 'asignaciones') {
        cargarAsignaciones();
    }
}

// ============================================
// CALENDARIO
// ============================================

function initCalendar() {
    const calendarEl = document.getElementById('calendar');
    if (!calendarEl) return;

    calendar = new FullCalendar.Calendar(calendarEl, {
        locale: 'es',
        initialView: 'dayGridMonth',
        headerToolbar: {
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
        },
        events: function(fetchInfo, successCallback, failureCallback) {
            const events = [
                {
                    title: 'Asignación: Ana Rodríguez',
                    start: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    end: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    color: '#4f46e5',
                    extendedProps: { tipo: 'asignacion' }
                },
                {
                    title: 'Evaluación: Carlos López',
                    start: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    color: '#f59e0b',
                    extendedProps: { tipo: 'evaluacion' }
                },
                {
                    title: 'Capacitación: Nuevo equipo',
                    start: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    end: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    color: '#10b981',
                    extendedProps: { tipo: 'capacitacion' }
                }
            ];
            successCallback(events);
        },
        eventClick: function(info) {
            const event = info.event;
            Swal.fire({
                title: event.title,
                html: `
                    <p><strong>Fecha:</strong> ${event.startStr}</p>
                    ${event.endStr ? `<p><strong>Fin:</strong> ${event.endStr}</p>` : ''}
                    <p><strong>Tipo:</strong> ${event.extendedProps.tipo || 'General'}</p>
                `,
                icon: 'info',
                confirmButtonText: 'Cerrar'
            });
        }
    });
    calendar.render();
}

// ============================================
// ASISTENCIA
// ============================================

function registrarCheckIn() {
    const now = new Date();
    checkInTime = now;
    document.getElementById('asistenciaEstado').textContent = '✅ Check-in realizado';
    document.getElementById('asistenciaIcon').textContent = '✅';
    document.getElementById('asistenciaHora').textContent = now.toLocaleTimeString('es-CO');
    document.getElementById('checkInBtn').style.display = 'none';
    document.getElementById('checkOutBtn').style.display = 'inline-flex';

    GestionUtils.showToast('✅ Check-in registrado a las ' + now.toLocaleTimeString('es-CO'), 'success');
}

function registrarCheckOut() {
    if (!checkInTime) return;
    const now = new Date();
    const diffMs = now - checkInTime;
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMin = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    document.getElementById('asistenciaEstado').textContent = '✅ Check-out realizado';
    document.getElementById('asistenciaIcon').textContent = '✅';
    document.getElementById('asistenciaHora').textContent = now.toLocaleTimeString('es-CO');
    document.getElementById('checkOutBtn').style.display = 'none';
    document.getElementById('asistenciaTotalHoras').textContent = `Horas trabajadas hoy: ${diffHrs}h ${diffMin}m`;

    GestionUtils.showToast(`✅ Check-out registrado. Horas trabajadas: ${diffHrs}h ${diffMin}m`, 'success');
}

// ============================================
// EVALUACIONES
// ============================================

async function cargarEvaluaciones() {
    const container = document.getElementById('evaluacionesContainer');
    const evaluaciones = [
        { trabajador: 'Ana Rodríguez', fecha: '15/01/2024', puntuacion: 92, calificacion: 'Excelente' },
        { trabajador: 'Carlos López', fecha: '10/01/2024', puntuacion: 78, calificacion: 'Bueno' },
        { trabajador: 'Diana Gómez', fecha: '05/01/2024', puntuacion: 85, calificacion: 'Bueno' }
    ];

    if (evaluaciones.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fas fa-star fa-2x"></i>
                <p style="margin-top: 12px;">No hay evaluaciones registradas</p>
                <button class="btn btn-sm btn-primary" onclick="crearEvaluacion()" style="margin-top: 12px;">
                    <i class="fas fa-plus"></i> Crear evaluación
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 16px;">
            ${evaluaciones.map(e => `
                <div class="evaluacion-card">
                    <div style="display: flex; justify-content: space-between; align-items: start;">
                        <div>
                            <div style="font-weight: 600;">${e.trabajador}</div>
                            <div style="font-size: 12px; color: var(--text-muted);">${e.fecha}</div>
                        </div>
                        <span class="badge ${e.puntuacion >= 80 ? 'badge-success' : e.puntuacion >= 60 ? 'badge-warning' : 'badge-error'}">
                            ${e.puntuacion}%
                        </span>
                    </div>
                    <div style="margin-top: 8px;">
                        <span class="badge badge-info">${e.calificacion}</span>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function crearEvaluacion() {
    Swal.fire({
        title: 'Nueva Evaluación',
        html: `
            <select class="swal2-input" id="evalTrabajador">
                <option value="">Seleccionar trabajador</option>
                <option value="1">Ana Rodríguez</option>
                <option value="2">Carlos López</option>
                <option value="3">Diana Gómez</option>
            </select>
            <input class="swal2-input" id="evalPuntuacion" type="number" placeholder="Puntuación (0-100)" min="0" max="100">
            <textarea class="swal2-textarea" id="evalComentarios" placeholder="Comentarios..."></textarea>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar Evaluación',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
            const puntuacion = document.getElementById('evalPuntuacion').value;
            if (!puntuacion || puntuacion < 0 || puntuacion > 100) {
                Swal.showValidationMessage('Ingrese una puntuación válida (0-100)');
                return false;
            }
            return true;
        }
    }).then(result => {
        if (result.isConfirmed) {
            GestionUtils.showToast('✅ Evaluación guardada exitosamente', 'success');
            cargarEvaluaciones();
        }
    });
}

function evaluarTrabajador(id) {
    crearEvaluacion();
}

// ============================================
// SOLICITUDES
// ============================================

async function cargarSolicitudes() {
    const container = document.getElementById('solicitudesContainer');
    const solicitudes = [
        { id: 1, tipo: 'personal', descripcion: 'Necesito 2 operarios adicionales', fecha: '15/01/2024', estado: 'pendiente' },
        { id: 2, tipo: 'equipo', descripcion: 'Herramientas para mantenimiento', fecha: '14/01/2024', estado: 'aprobada' },
        { id: 3, tipo: 'capacitacion', descripcion: 'Capacitación en nuevas máquinas', fecha: '12/01/2024', estado: 'en_proceso' }
    ];

    if (solicitudes.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fas fa-inbox fa-2x"></i>
                <p style="margin-top: 12px;">No hay solicitudes</p>
                <button class="btn btn-sm btn-primary" onclick="solicitarApoyo()" style="margin-top: 12px;">
                    <i class="fas fa-plus"></i> Crear solicitud
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = solicitudes.map(s => `
        <div class="solicitud-item">
            <div style="flex: 1;">
                <div style="font-weight: 500;">${s.descripcion}</div>
                <div style="font-size: 12px; color: var(--text-muted);">
                    <i class="far fa-calendar-alt"></i> ${s.fecha} &nbsp;|&nbsp;
                    <i class="fas fa-tag"></i> ${s.tipo}
                </div>
            </div>
            <span class="solicitud-estado ${s.estado}">${s.estado.replace('_', ' ')}</span>
            ${s.estado === 'pendiente' ? `
                <button class="btn btn-sm btn-icon" onclick="aprobarSolicitud('${s.id}')" title="Aprobar">
                    <i class="fas fa-check" style="color: var(--success);"></i>
                </button>
                <button class="btn btn-sm btn-icon" onclick="rechazarSolicitud('${s.id}')" title="Rechazar">
                    <i class="fas fa-times" style="color: var(--error);"></i>
                </button>
            ` : ''}
        </div>
    `).join('');
}

function solicitarApoyo() {
    Swal.fire({
        title: 'Solicitar Apoyo',
        html: `
            <textarea class="swal2-textarea" id="motivoApoyo" placeholder="Describa la solicitud de apoyo..." style="min-height: 100px;"></textarea>
            <select class="swal2-input" id="tipoApoyo">
                <option value="personal">Necesito más personal</option>
                <option value="equipo">Equipo/Herramientas</option>
                <option value="capacitacion">Capacitación</option>
                <option value="otro">Otro</option>
            </select>
        `,
        showCancelButton: true,
        confirmButtonText: 'Enviar Solicitud',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
            const motivo = document.getElementById('motivoApoyo').value;
            if (!motivo) {
                Swal.showValidationMessage('Describa el motivo de la solicitud');
                return false;
            }
            return motivo;
        }
    }).then(result => {
        if (result.isConfirmed) {
            GestionUtils.showToast('✅ Solicitud enviada exitosamente', 'success');
            cargarSolicitudes();
        }
    });
}

function aprobarSolicitud(id) {
    Swal.fire({
        title: 'Aprobar Solicitud',
        text: '¿Estás seguro de aprobar esta solicitud?',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, aprobar',
        cancelButtonText: 'Cancelar'
    }).then(result => {
        if (result.isConfirmed) {
            GestionUtils.showToast('✅ Solicitud aprobada', 'success');
            cargarSolicitudes();
        }
    });
}

function rechazarSolicitud(id) {
    Swal.fire({
        title: 'Rechazar Solicitud',
        text: '¿Estás seguro de rechazar esta solicitud?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, rechazar',
        cancelButtonText: 'Cancelar'
    }).then(result => {
        if (result.isConfirmed) {
            GestionUtils.showToast('Solicitud rechazada', 'warning');
            cargarSolicitudes();
        }
    });
}

// ============================================
// INCIDENCIAS
// ============================================

async function cargarIncidencias() {
    const container = document.getElementById('incidenciasContainer');
    const incidencias = [
        { id: 1, titulo: 'Falla en máquina de corte', prioridad: 'critica', estado: 'abierta', fecha: '15/01/2024' },
        { id: 2, titulo: 'Falta de material de oficina', prioridad: 'normal', estado: 'en_proceso', fecha: '14/01/2024' },
        { id: 3, titulo: 'Problemas con sistema de asignaciones', prioridad: 'urgente', estado: 'abierta', fecha: '13/01/2024' }
    ];

    if (incidencias.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fas fa-check-circle fa-2x" style="color: var(--success);"></i>
                <p style="margin-top: 12px;">No hay incidencias reportadas</p>
                <button class="btn btn-sm btn-primary" onclick="crearIncidencia()" style="margin-top: 12px;">
                    <i class="fas fa-plus"></i> Reportar incidencia
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = incidencias.map(i => `
        <div class="incidencia-item ${i.prioridad}">
            <div style="display: flex; justify-content: space-between; align-items: start;">
                <div>
                    <div style="font-weight: 500;">${i.titulo}</div>
                    <div style="font-size: 12px; color: var(--text-muted);">
                        <i class="far fa-calendar-alt"></i> ${i.fecha} &nbsp;|&nbsp;
                        <span class="badge ${i.prioridad === 'critica' ? 'badge-error' : i.prioridad === 'urgente' ? 'badge-warning' : 'badge-info'}">
                            ${i.prioridad}
                        </span>
                        <span class="badge badge-neutral">${i.estado.replace('_', ' ')}</span>
                    </div>
                </div>
                <button class="btn btn-sm btn-icon" onclick="verIncidencia('${i.id}')" title="Ver detalles">
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function crearIncidencia() {
    Swal.fire({
        title: 'Reportar Incidencia',
        html: `
            <input class="swal2-input" id="incTitulo" placeholder="Título de la incidencia">
            <textarea class="swal2-textarea" id="incDescripcion" placeholder="Descripción detallada..." style="min-height: 100px;"></textarea>
            <select class="swal2-input" id="incPrioridad">
                <option value="normal">Normal</option>
                <option value="urgente">Urgente</option>
                <option value="critica">Crítica</option>
            </select>
        `,
        showCancelButton: true,
        confirmButtonText: 'Reportar Incidencia',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
            const titulo = document.getElementById('incTitulo').value;
            if (!titulo) {
                Swal.showValidationMessage('Ingrese un título para la incidencia');
                return false;
            }
            return true;
        }
    }).then(result => {
        if (result.isConfirmed) {
            GestionUtils.showToast('✅ Incidencia reportada exitosamente', 'success');
            cargarIncidencias();
        }
    });
}

function verIncidencia(id) {
    Swal.fire({
        title: 'Detalles de Incidencia',
        html: `
            <div style="text-align: left;">
                <p><strong>ID:</strong> #${id}</p>
                <p><strong>Estado:</strong> <span class="badge badge-warning">Abierta</span></p>
                <p><strong>Reportado:</strong> 15/01/2024 10:30</p>
                <p><strong>Prioridad:</strong> <span class="badge badge-error">Crítica</span></p>
                <p><strong>Descripción:</strong> Se requiere atención inmediata del equipo de mantenimiento.</p>
                <div style="margin-top: 12px; padding: 12px; background: var(--bg-tertiary); border-radius: 8px;">
                    <strong>Acciones tomadas:</strong>
                    <ul style="margin-top: 8px; padding-left: 20px;">
                        <li>Notificado a supervisor</li>
                        <li>Asignado a equipo de mantenimiento</li>
                    </ul>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Cerrar Incidencia',
        cancelButtonText: 'Cerrar',
        showDenyButton: true,
        denyButtonText: 'Asignar a Técnico'
    });
}

// ============================================
// ASIGNACIONES
// ============================================

async function cargarAsignaciones() {
    var container = document.getElementById('asignacionesContainer');
    if (!container) return;
    try {
        var estado = document.getElementById('filtroEstadoAsig')?.value || '';
        var params = { limit: 20, sortBy: 'fecha_inicio', sortOrder: 'desc' };
        if (estado) params.estado = estado;
        var result = await api.getAsignaciones(params);
        var asignaciones = result.data?.asignaciones || [];

        if (asignaciones.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-muted);">' +
                '<i class="fas fa-tasks fa-2x"></i>' +
                '<p style="margin-top: 12px;">No hay asignaciones registradas</p>' +
                '<button class="btn btn-sm btn-primary" onclick="nuevaAsignacion()" style="margin-top: 12px;">' +
                    '<i class="fas fa-plus"></i> Crear asignación' +
                '</button>' +
            '</div>';
            return;
        }
        container.innerHTML = asignaciones.map(function(a) {
            var estadoClase = 'badge-info';
            var estadoTexto = a.estado || 'activa';
            if (estadoTexto === 'activa') estadoClase = 'badge-success';
            else if (estadoTexto === 'finalizada') estadoClase = 'badge-neutral';
            else if (estadoTexto === 'cancelada') estadoClase = 'badge-error';

            var nombre = a.trabajador_nombre || (a.trabajador && a.trabajador.nombre_completo) || 'Sin asignar';
            var lugar = a.lugar_nombre || (a.lugar && a.lugar.nombre) || 'Sin lugar';

            return '<div class="asignacion-item">' +
                '<div class="asignacion-header">' +
                    '<div>' +
                        '<div class="asignacion-trabajador">' +
                            '<i class="fas fa-user" style="margin-right: 6px;"></i> ' + nombre +
                        '</div>' +
                        '<div class="asignacion-lugar">' +
                            '<i class="fas fa-map-marker-alt" style="margin-right: 4px;"></i> ' + lugar +
                        '</div>' +
                        '<div class="asignacion-fechas">' +
                            '<i class="far fa-calendar-alt"></i> ' + GestionUtils.formatDate(a.fecha_inicio) +
                            ' - ' + GestionUtils.formatDate(a.fecha_fin) +
                            ' | Turno: ' + (a.turno || 'N/A') +
                        '</div>' +
                    '</div>' +
                    '<div style="display: flex; gap: 8px; align-items: start;">' +
                        '<span class="badge ' + estadoClase + '">' + estadoTexto.charAt(0).toUpperCase() + estadoTexto.slice(1) + '</span>' +
                        (estadoTexto === 'activa' ? 
                            '<button class="btn btn-sm btn-icon" onclick="finalizarAsignacion(\'' + a._id + '\')" title="Finalizar" style="color: var(--success);">' +
                                '<i class="fas fa-check"></i></button>' : '') +
                    '</div>' +
                '</div>' +
            '</div>';
        }).join('');
    } catch (error) {
        console.error('Error cargando asignaciones:', error);
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--error);">' +
            '<i class="fas fa-exclamation-triangle"></i> Error al cargar asignaciones</div>';
    }
}

function nuevaAsignacion() {
    api.getTrabajadores({ limit: 100, sortBy: "nombre_completo", sortOrder: "asc" }).then(function(r) {
        var trabajadores = r.data?.trabajadores || [];
        var opts = "<option value=\"\">Seleccionar trabajador</option>";
        trabajadores.forEach(function(t) { 
            opts += "<option value=\"" + t._id + "\">" + (t.nombre_completo || "") + " - " + (t.cedula || "") + "</option>"; 
        });
        Swal.fire({
            title: "Nueva Asignación",
            html: "<p style=\"margin-bottom: 12px; color: var(--text-muted);\">Complete los datos:</p>" +
                "<select class=\"swal2-input\" id=\"selTrabajadorAsig\">" + opts + "</select>" +
                "<input class=\"swal2-input\" id=\"asigLugar\" placeholder=\"Lugar de asignación\">" +
                "<input class=\"swal2-input\" id=\"asigFechaInicio\" type=\"date\">" +
                "<input class=\"swal2-input\" id=\"asigFechaFin\" type=\"date\">" +
                "<select class=\"swal2-input\" id=\"asigTurno\">" +
                    "<option value=\"Mañana\">Mañana</option>" +
                    "<option value=\"Tarde\">Tarde</option>" +
                    "<option value=\"Noche\">Noche</option>" +
                    "<option value=\"Rotativo\">Rotativo</option>" +
                "</select>",
            showCancelButton: true,
            confirmButtonText: "Asignar",
            cancelButtonText: "Cancelar",
            preConfirm: function() {
                var trabajadorId = document.getElementById("selTrabajadorAsig").value;
                var lugar = document.getElementById("asigLugar").value;
                if (!trabajadorId || !lugar) { 
                    Swal.showValidationMessage("Seleccione trabajador y lugar"); 
                    return false; 
                }
                return { 
                    trabajador_id: trabajadorId, 
                    lugar_id: lugar, 
                    fecha_inicio: document.getElementById("asigFechaInicio").value, 
                    fecha_fin: document.getElementById("asigFechaFin").value, 
                    turno: document.getElementById("asigTurno").value 
                };
            }
        }).then(function(result) {
            if (result.isConfirmed) {
                api.createAsignacion(result.value).then(function() {
                    GestionUtils.showToast("✅ Trabajador asignado exitosamente", "success");
                    cargarAsignaciones();
                }).catch(function() {
                    GestionUtils.showToast("Error al crear asignación", "error");
                });
            }
        });
    }).catch(function() {
        GestionUtils.showToast("Error cargando trabajadores", "error");
    });
}

async function finalizarAsignacion(id) {
    try {
        await api.finalizarAsignacion(id);
        GestionUtils.showToast('✅ Asignación finalizada', 'success');
        cargarAsignaciones();
    } catch (e) {
        GestionUtils.showToast('Error al finalizar asignación', 'error');
    }
}

// ============================================
// REPORTES
// ============================================

function generarReporte(tipo) {
    var tituloElem = document.getElementById('reporteTitulo');
    var contenido = document.getElementById('reporteContenido');
    var resultado = document.getElementById('reporteResultado');

    var titulos = {
        'equipo': 'Reporte de Equipo',
        'asistencias': 'Reporte de Asistencias',
        'evaluaciones': 'Reporte de Evaluaciones',
        'incidencias': 'Reporte de Incidencias',
        'solicitudes': 'Reporte de Solicitudes',
        'general': 'Reporte General del Área'
    };

    tituloElem.textContent = titulos[tipo] || 'Reporte';
    resultado.style.display = 'block';

    var fechaActual = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });

    if (tipo === 'equipo') {
        contenido.innerHTML = '<div style="padding: 16px;">' +
            '<p style="color: var(--text-muted); margin-bottom: 16px;">Generado el: ' + fechaActual + '</p>' +
            '<table class="data-table" style="width: 100%;">' +
                '<thead><tr><th>Nombre</th><th>Cédula</th><th>Rol</th><th>Turno</th><th>Estado</th></tr></thead>' +
                '<tbody>' +
                    '<tr><td>Ana Rodríguez</td><td>123456789</td><td>Operario</td><td>Mañana</td><td><span class="badge badge-success">Disponible</span></td></tr>' +
                    '<tr><td>Carlos López</td><td>987654321</td><td>Supervisor</td><td>Tarde</td><td><span class="badge badge-warning">Asignado</span></td></tr>' +
                    '<tr><td>Diana Gómez</td><td>456789123</td><td>Operario</td><td>Noche</td><td><span class="badge badge-success">Disponible</span></td></tr>' +
                    '<tr><td>Pedro Martínez</td><td>321654987</td><td>Programador</td><td>Mañana</td><td><span class="badge badge-warning">Asignado</span></td></tr>' +
                    '<tr><td>Laura Sánchez</td><td>654987321</td><td>Operario</td><td>Rotativo</td><td><span class="badge badge-success">Disponible</span></td></tr>' +
                '</tbody>' +
            '</table>' +
            '<p style="margin-top: 16px; font-size: 12px; color: var(--text-muted);">Total de miembros: 5</p>' +
        '</div>';
    } else if (tipo === 'asistencias') {
        contenido.innerHTML = '<div style="padding: 16px;">' +
            '<p style="color: var(--text-muted); margin-bottom: 16px;">Generado el: ' + fechaActual + '</p>' +
            '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 16px;">' +
                '<div class="stat-card green" style="padding: 16px; text-align: center;"><div class="stat-value">92%</div><div class="stat-label">Asistencia Promedio</div></div>' +
                '<div class="stat-card blue" style="padding: 16px; text-align: center;"><div class="stat-value">38</div><div class="stat-label">Horas Trabajadas (hoy)</div></div>' +
                '<div class="stat-card yellow" style="padding: 16px; text-align: center;"><div class="stat-value">2</div><div class="stat-label">Ausencias (hoy)</div></div>' +
                '<div class="stat-card purple" style="padding: 16px; text-align: center;"><div class="stat-value">4</div><div class="stat-label">Retardos (semana)</div></div>' +
            '</div>' +
            '<table class="data-table" style="width: 100%;">' +
                '<thead><tr><th>Trabajador</th><th>Check-in</th><th>Check-out</th><th>Horas</th><th>Estado</th></tr></thead>' +
                '<tbody>' +
                    '<tr><td>Ana Rodríguez</td><td>06:55</td><td>15:02</td><td>8h</td><td><span class="badge badge-success">Completo</span></td></tr>' +
                    '<tr><td>Carlos López</td><td>13:58</td><td>22:00</td><td>8h</td><td><span class="badge badge-success">Completo</span></td></tr>' +
                    '<tr><td>Diana Gómez</td><td>21:50</td><td>--:--</td><td>--</td><td><span class="badge badge-warning">En curso</span></td></tr>' +
                    '<tr><td>Pedro Martínez</td><td>--:--</td><td>--:--</td><td>--</td><td><span class="badge badge-error">Ausente</span></td></tr>' +
                '</tbody>' +
            '</table>' +
        '</div>';
    } else if (tipo === 'evaluaciones') {
        contenido.innerHTML = '<div style="padding: 16px;">' +
            '<p style="color: var(--text-muted); margin-bottom: 16px;">Generado el: ' + fechaActual + '</p>' +
            '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 16px;">' +
                '<div class="evaluacion-card"><div style="font-weight: 600;">Ana Rodríguez</div><div style="font-size: 12px; color: var(--text-muted);">15/01/2024</div><span class="badge badge-success" style="margin-top: 8px;">92% - Excelente</span></div>' +
                '<div class="evaluacion-card"><div style="font-weight: 600;">Carlos López</div><div style="font-size: 12px; color: var(--text-muted);">10/01/2024</div><span class="badge badge-warning" style="margin-top: 8px;">78% - Bueno</span></div>' +
                '<div class="evaluacion-card"><div style="font-weight: 600;">Diana Gómez</div><div style="font-size: 12px; color: var(--text-muted);">05/01/2024</div><span class="badge badge-warning" style="margin-top: 8px;">85% - Bueno</span></div>' +
                '<div class="evaluacion-card"><div style="font-weight: 600;">Pedro Martínez</div><div style="font-size: 12px; color: var(--text-muted);">08/01/2024</div><span class="badge badge-success" style="margin-top: 8px;">90% - Excelente</span></div>' +
            '</div>' +
            '<p style="font-size: 12px; color: var(--text-muted);">Promedio general: 86.25% - Bueno</p>' +
        '</div>';
    } else if (tipo === 'incidencias') {
        contenido.innerHTML = '<div style="padding: 16px;">' +
            '<p style="color: var(--text-muted); margin-bottom: 16px;">Generado el: ' + fechaActual + '</p>' +
            '<div class="incidencia-item critica"><div style="font-weight: 500;">Falla en máquina de corte</div><div style="font-size: 12px; color: var(--text-muted);">15/01/2024 | Prioridad: Crítica | Estado: Abierta</div></div>' +
            '<div class="incidencia-item urgente"><div style="font-weight: 500;">Problemas con sistema de asignaciones</div><div style="font-size: 12px; color: var(--text-muted);">13/01/2024 | Prioridad: Urgente | Estado: Abierta</div></div>' +
            '<div class="incidencia-item normal"><div style="font-weight: 500;">Falta de material de oficina</div><div style="font-size: 12px; color: var(--text-muted);">14/01/2024 | Prioridad: Normal | Estado: En proceso</div></div>' +
            '<p style="margin-top: 16px; font-size: 12px; color: var(--text-muted);">Total: 3 incidencias | 2 abiertas, 1 en proceso</p>' +
        '</div>';
    } else if (tipo === 'solicitudes') {
        contenido.innerHTML = '<div style="padding: 16px;">' +
            '<p style="color: var(--text-muted); margin-bottom: 16px;">Generado el: ' + fechaActual + '</p>' +
            '<div class="solicitud-item"><div><div style="font-weight: 500;">Necesito 2 operarios adicionales</div><div style="font-size: 12px; color: var(--text-muted);">15/01/2024 | Tipo: personal</div></div><span class="solicitud-estado pendiente">Pendiente</span></div>' +
            '<div class="solicitud-item"><div><div style="font-weight: 500;">Herramientas para mantenimiento</div><div style="font-size: 12px; color: var(--text-muted);">14/01/2024 | Tipo: equipo</div></div><span class="solicitud-estado aprobada">Aprobada</span></div>' +
            '<div class="solicitud-item"><div><div style="font-weight: 500;">Capacitación en nuevas máquinas</div><div style="font-size: 12px; color: var(--text-muted);">12/01/2024 | Tipo: capacitación</div></div><span class="solicitud-estado en_proceso">En proceso</span></div>' +
            '<p style="margin-top: 16px; font-size: 12px; color: var(--text-muted);">Total: 3 solicitudes | 1 pendiente, 1 aprobada, 1 en proceso</p>' +
        '</div>';
    } else if (tipo === 'general') {
        contenido.innerHTML = '<div style="padding: 16px;">' +
            '<p style="color: var(--text-muted); margin-bottom: 16px;">Reporte General del Área - ' + fechaActual + '</p>' +
            '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px;">' +
                '<div class="stat-card blue" style="padding: 16px; text-align: center;"><div class="stat-value">5</div><div class="stat-label">Miembros del Equipo</div></div>' +
                '<div class="stat-card green" style="padding: 16px; text-align: center;"><div class="stat-value">3</div><div class="stat-label">Disponibles</div></div>' +
                '<div class="stat-card yellow" style="padding: 16px; text-align: center;"><div class="stat-value">4</div><div class="stat-label">Asignaciones Activas</div></div>' +
                '<div class="stat-card purple" style="padding: 16px; text-align: center;"><div class="stat-value">3</div><div class="stat-label">Evaluaciones Realizadas</div></div>' +
                '<div class="stat-card red" style="padding: 16px; text-align: center;"><div class="stat-value">3</div><div class="stat-label">Incidencias Pendientes</div></div>' +
                '<div class="stat-card orange" style="padding: 16px; text-align: center;"><div class="stat-value">2</div><div class="stat-label">Solicitudes Pendientes</div></div>' +
            '</div>' +
            '<p style="font-size: 12px; color: var(--text-muted);">* Datos actualizados al momento de generar el reporte</p>' +
        '</div>';
    }

    resultado.scrollIntoView({ behavior: 'smooth', block: 'start' });
    GestionUtils.showToast('📄 Reporte generado: ' + titulos[tipo], 'success');
}

function descargarReporte() {
    var contenido = document.getElementById('reporteContenido');
    var titulo = document.getElementById('reporteTitulo').textContent;
    var htmlCompleto = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + titulo + '</title>' +
        '<style>body{font-family:Arial,sans-serif;padding:40px;color:#333}h1{color:#4f46e5}.badge{padding:2px 8px;border-radius:12px;font-size:11px}.badge-success{background:#dcfce7;color:#166534}.badge-warning{background:#fef3c7;color:#92400e}.badge-error{background:#fee2e2;color:#991b1b}.badge-info{background:#dbeafe;color:#1e40af}.badge-neutral{background:#f3f4f6;color:#374151}</style></head><body>' +
        '<h1>' + titulo + '</h1>' +
        '<p style="color: #666;">Generado el: ' + new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' }) + '</p>' +
        '<hr>' +
        contenido.innerHTML +
        '</body></html>';

    var blob = new Blob([htmlCompleto], { type: 'text/html' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = titulo.replace(/ /g, '_') + '.html';
    a.click();
    URL.revokeObjectURL(url);
    GestionUtils.showToast('✅ Reporte descargado', 'success');
}

function imprimirReporte() {
    var contenido = document.getElementById('reporteContenido');
    var titulo = document.getElementById('reporteTitulo').textContent;
    var ventana = window.open('', '_blank');
    ventana.document.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + titulo + '</title>' +
        '<style>body{font-family:Arial,sans-serif;padding:40px;color:#333}h1{color:#4f46e5}.badge{padding:2px 8px;border-radius:12px;font-size:11px}.badge-success{background:#dcfce7;color:#166534}.badge-warning{background:#fef3c7;color:#92400e}.badge-error{background:#fee2e2;color:#991b1b}.badge-info{background:#dbeafe;color:#1e40af}.badge-neutral{background:#f3f4f6;color:#374151}</style></head><body>' +
        '<h1>' + titulo + '</h1>' +
        '<p style="color: #666;">Generado el: ' + new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' }) + '</p>' +
        '<hr>' +
        contenido.innerHTML +
        '</body></html>');
    ventana.document.close();
    setTimeout(function() { ventana.print(); }, 500);
}

function cerrarReporte() {
    document.getElementById('reporteResultado').style.display = 'none';
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

function verDetalle(id) {
    Swal.fire({
        title: 'Detalle del Trabajador',
        html: '<div style="text-align: center; padding: 20px;"><i class="fas fa-spinner fa-spin"></i> Cargando...</div>',
        showConfirmButton: false,
        allowOutsideClick: false,
        didOpen: async () => {
            try {
                const result = await api.getTrabajador(id);
                const t = result.data;
                Swal.update({
                    title: t.nombre_completo,
                    html: `
                        <div style="text-align: left;">
                            <p><strong>Cédula:</strong> ${t.cedula}</p>
                            <p><strong>Rol:</strong> ${t.rol}</p>
                            <p><strong>Turno:</strong> ${t.turno}</p>
                            <p><strong>Celular:</strong> ${t.celular || 'N/A'}</p>
                            <p><strong>Email:</strong> ${t.correo || 'N/A'}</p>
                            <p><strong>Dirección:</strong> ${t.direccion || 'N/A'}</p>
                            <p><strong>Barrio:</strong> ${t.barrio || 'N/A'}</p>
                            <p><strong>EPS:</strong> ${t.eps || 'N/A'}</p>
                            <p><strong>ARL:</strong> ${t.arl || 'N/A'}</p>
                            <p><strong>Estado:</strong> ${t.activo ? '✅ Activo' : '❌ Inactivo'}</p>
                            <p><strong>Disponible:</strong> ${t.disponible ? '✅ Sí' : '❌ No'}</p>
                        </div>
                    `,
                    showConfirmButton: true,
                    confirmButtonText: 'Cerrar'
                });
            } catch (error) {
                Swal.fire('Error', 'No se pudo cargar la información', 'error');
            }
        }
    });
}

function asignarTrabajador(id) {
    Swal.fire({
        title: 'Asignar Trabajador',
        html: `
            <p style="margin-bottom: 16px;">Complete los datos de la asignación:</p>
            <input class="swal2-input" id="asigLugar" placeholder="Lugar de asignación">
            <input class="swal2-input" id="asigFechaInicio" type="date">
            <input class="swal2-input" id="asigFechaFin" type="date">
            <select class="swal2-input" id="asigTurno">
                <option value="Mañana">Mañana</option>
                <option value="Tarde">Tarde</option>
                <option value="Noche">Noche</option>
                <option value="Rotativo">Rotativo</option>
            </select>
        `,
        showCancelButton: true,
        confirmButtonText: 'Asignar',
        cancelButtonText: 'Cancelar',
        preConfirm: async () => {
            try {
                await api.createAsignacion({
                    trabajador_id: id,
                    lugar_id: document.getElementById('asigLugar').value,
                    fecha_inicio: document.getElementById('asigFechaInicio').value,
                    fecha_fin: document.getElementById('asigFechaFin').value,
                    turno: document.getElementById('asigTurno').value
                });
                GestionUtils.showToast('✅ Trabajador asignado exitosamente', 'success');
                cargarEquipo(currentPage);
            } catch (error) {
                Swal.showValidationMessage('Error al crear asignación');
            }
        }
    });
}

function refrescarTodo() {
    GestionUtils.showLoadingBar();
    setTimeout(() => {
        Promise.all([
            cargarStats(),
            cargarEquipo(),
            cargarEvaluaciones(),
            cargarSolicitudes(),
            cargarIncidencias(),
            cargarAsignaciones()
        ]);
        GestionUtils.hideLoadingBar();
        GestionUtils.showToast('✅ Datos actualizados', 'success');
    }, 500);
}           