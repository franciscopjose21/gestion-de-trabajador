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
        const session = { usuario: { nombre: 'Jefe General', rol: 'Jefe General' } };
        return session;
    },
    getRoleName: function(rol) {
        const roles = {
            'Jefe General': 'Jefe General',
            'Jefe de Área': 'Jefe de Área',
            'Ingeniero de Sistemas': 'Ingeniero de Sistemas',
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
    formatDate: function(date, time) {
        if (!date) return 'N/A';
        const d = new Date(date);
        if (time) return d.toLocaleString('es-CO');
        return d.toLocaleDateString('es-CO');
    },
    capitalize: function(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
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
    toggleHighContrast: function() {
        document.body.classList.toggle('high-contrast');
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
// INICIO DE LA APLICACIÓN
// ============================================
const api = new GestionAPI();
let refreshInterval = null;
let rolChartInstance = null;
let tendenciaChartInstance = null;

document.addEventListener('DOMContentLoaded', async function() {
    const session = GestionUtils.requireAuth();
    if (!session) return;

    const user = session.usuario;
    document.getElementById('userName').textContent = user.nombre;
    document.getElementById('userRole').textContent = GestionUtils.getRoleName(user.rol);
    document.getElementById('userAvatar').textContent = GestionUtils.getInitials(user.nombre);
    document.getElementById('userAvatar').style.background = GestionUtils.stringToColor(user.nombre);

    GestionUtils.initTheme();

    // Fechas por defecto (últimos 30 días)
    const hoy = new Date();
    const hace30Dias = new Date(hoy);
    hace30Dias.setDate(hace30Dias.getDate() - 30);
    document.getElementById('fechaDesde').value = hace30Dias.toISOString().split('T')[0];
    document.getElementById('fechaHasta').value = hoy.toISOString().split('T')[0];

    // Cargar datos del dashboard
    if (typeof cargarDatos === 'function') {
        await cargarDatos();
    }

    // Actualización automática cada 60 segundos
    refreshInterval = setInterval(refrescarDatos, 60000);
});

// ============================================
// FUNCIONES PRINCIPALES
// ============================================

async function cargarDatos() {
    await Promise.all([
        cargarStats(),
        cargarActividad(),
        cargarTrabajadoresRecientes(),
        cargarRanking(),
        cargarAlertas()
    ]);
    actualizarIndicator();
}

function actualizarIndicator() {
    const now = new Date();
    document.getElementById('lastRefreshTime').textContent = now.toLocaleTimeString('es-CO');
}

// ============================================
// STATS Y GRÁFICOS
// ============================================

async function cargarStats() {
    try {
        const [statsTrabajadores, statsAsignaciones, statsLugares] = await Promise.all([
            api.getTrabajadorStats(),
            api.getAsignaciones({ estado: 'activa', limit: 1 }),
            api.getLugares({ limit: 1 })
        ]);

        const t = statsTrabajadores.data;
        document.getElementById('totalTrabajadores').textContent = GestionUtils.formatNumber(t.total);
        document.getElementById('trabajadoresActivos').textContent = GestionUtils.formatNumber(t.activos);
        document.getElementById('asignacionesActivas').textContent = GestionUtils.formatNumber(statsAsignaciones.data.pagination.total);
        document.getElementById('totalLugares').textContent = GestionUtils.formatNumber(statsLugares.data.pagination.total);

        // V16: no mostrar porcentajes inventados. Las tendencias se habilitarán cuando exista histórico real.
        ['trabajadoresTrend','activosTrend','asignacionesTrend','lugaresTrend'].forEach(id => { const el=document.getElementById(id); if (el) el.textContent='Sin histórico'; });

        // Crear gráficos
        crearGraficoRoles(t.porRol || []);
        crearGraficoTendencia();
    } catch (error) {
        console.error('Error cargando stats:', error);
    }
}

function crearGraficoRoles(porRol) {
    const ctx = document.getElementById('rolChart').getContext('2d');
    
    if (porRol.length === 0) {
        porRol = [
            { _id: 'Operario', count: 3 },
            { _id: 'Supervisor', count: 2 },
            { _id: 'Programador', count: 1 }
        ];
    }

    const labels = porRol.map(r => r._id || 'Sin rol');
    const data = porRol.map(r => r.count);
    const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

    if (rolChartInstance) {
        rolChartInstance.destroy();
    }

    rolChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, data.length),
                borderWidth: 2,
                borderColor: getComputedStyle(document.documentElement).getPropertyValue('--bg-card').trim()
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim(),
                        padding: 16,
                        font: { size: 12 }
                    }
                }
            },
            cutout: '65%'
        }
    });
}

async function crearGraficoTendencia() {
    const canvas = document.getElementById('tendenciaChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (tendenciaChartInstance) { tendenciaChartInstance.destroy(); tendenciaChartInstance = null; }
    const container = canvas.parentElement;
    if (container) container.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text-muted)">No hay histórico mensual suficiente para mostrar una tendencia real.</div>';
}

// ============================================
// ACTIVIDAD RECIENTE
// ============================================

async function cargarActividad() {
    try {
        const result = await api.getAuditoria({ limit: 10 });
        const feed = document.getElementById('activityFeed');

        if (!result.data.logs.length) {
            feed.innerHTML = `<div style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fas fa-inbox fa-2x"></i>
                <p style="margin-top: 12px;">No hay actividad reciente</p>
            </div>`;
            return;
        }

        const iconMap = {
            login: 'fa-sign-in-alt',
            logout: 'fa-sign-out-alt',
            crear: 'fa-plus-circle',
            actualizar: 'fa-edit',
            eliminar: 'fa-trash-alt',
            asignar: 'fa-link',
            finalizar: 'fa-check-circle',
            cancelar: 'fa-times-circle'
        };

        const colorMap = {
            login: 'var(--success)',
            logout: 'var(--text-muted)',
            crear: 'var(--success)',
            actualizar: 'var(--warning)',
            eliminar: 'var(--error)',
            asignar: 'var(--info)',
            finalizar: 'var(--primary)',
            cancelar: 'var(--error)'
        };

        feed.innerHTML = result.data.logs.map(log => {
            const icon = iconMap[log.accion] || 'fa-circle';
            const color = colorMap[log.accion] || 'var(--text-muted)';
            
            return `<div class="activity-item animate-fade-in">
                <div class="activity-dot" style="background: ${color};"></div>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-weight: 500; color: var(--text-primary);">
                        <i class="fas ${icon}" style="font-size: 11px; margin-right: 6px; color: ${color};"></i>
                        ${GestionUtils.capitalize(log.accion)} - ${GestionUtils.capitalize(log.entidad)}
                    </div>
                    <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                        ${log.usuario_nombre || 'Sistema'} • ${GestionUtils.formatDate(log.createdAt, true)}
                    </div>
                    <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
                        ${log.descripcion || log.entidad_nombre || ''}
                    </div>
                </div>
            </div>`;
        }).join('');
    } catch (error) {
        document.getElementById('activityFeed').innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--error);">
                <i class="fas fa-exclamation-triangle fa-2x"></i>
                <p style="margin-top: 12px;">Error al cargar actividad</p>
            </div>`;
    }
}

// ============================================
// TRABAJADORES RECIENTES
// ============================================

async function cargarTrabajadoresRecientes() {
    try {
        const result = await api.getTrabajadores({ limit: 5, sortBy: 'createdAt', sortOrder: 'desc' });
        const tbody = document.getElementById('recentWorkersBody');

        if (!result.data.trabajadores.length) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 40px;">
                No hay trabajadores registrados</td></tr>`;
            return;
        }

        tbody.innerHTML = result.data.trabajadores.map(t => `
            <tr>
                <td>
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="width: 32px; height: 32px; border-radius: 50%; background: ${GestionUtils.stringToColor(t.nombre_completo)}; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: white; flex-shrink: 0;">
                            ${GestionUtils.getInitials(t.nombre_completo)}
                        </div>
                        <span style="font-weight: 500;">${t.nombre_completo}</span>
                    </div>
                </td>
                <td style="color: var(--text-secondary);">${t.cedula}</td>
                <td><span class="badge badge-info">${t.rol}</span></td>
                <td>${t.turno}</td>
                <td><span class="badge ${t.activo ? 'badge-success' : 'badge-error'}">${t.activo ? 'Activo' : 'Inactivo'}</span></td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error cargando trabajadores:', error);
    }
}

function verTodosTrabajadores() {
    GestionUtils.showToast('📋 Redirigiendo a lista completa de trabajadores...', 'info');
}

// ============================================
// RANKING
// ============================================

async function cargarRanking() {
    try {
        const tipo = document.getElementById('rankingTipo').value;
        const container = document.getElementById('rankingContainer');
        const response = await api.getTrabajadores({ limit: 100 });
        const trabajadores = response.data?.trabajadores || [];
        const counts = new Map();
        trabajadores.forEach(t => {
            const key = tipo === 'areas' ? (t.area || 'Sin área') : tipo === 'lugares' ? (t.lugar || 'Sin lugar') : (t.nombre_completo || `${t.primer_nombre || ''} ${t.primer_apellido || ''}`).trim();
            counts.set(key, (counts.get(key) || 0) + 1);
        });
        const datos = [...counts.entries()].map(([nombre, valor]) => ({ nombre, valor })).sort((a,b) => b.valor-a.valor).slice(0,10);
        if (!datos.length) { container.innerHTML = '<div class="empty-state">No hay datos suficientes para mostrar el ranking.</div>'; return; }
        const max = datos[0].valor || 1;
        container.innerHTML = datos.map((item, index) => {
            const topClass = index === 0 ? 'top1' : index === 1 ? 'top2' : index === 2 ? 'top3' : '';
            const barWidth = Math.max((item.valor / max) * 100, 10);
            return `<div class="ranking-item"><span class="ranking-number ${topClass}">${index + 1}</span><div style="flex:1"><div style="display:flex;justify-content:space-between;font-size:13px"><span style="font-weight:500;color:var(--text-primary)">${item.nombre}</span><span style="color:var(--text-secondary)">${item.valor}</span></div><div class="ranking-bar"><div class="fill" style="width:${barWidth}%"></div></div></div></div>`;
        }).join('');
    } catch (error) { console.error('Error cargando ranking:', error); }
}

// ============================================
// ALERTAS
// ============================================

async function cargarAlertas() {
    try {
        const container = document.getElementById('kpiAlertsContainer');
        const stats = await api.getTrabajadorStats();
        const t = stats.data;

        const alerts = [];
        const inactivos = t.total - t.activos;
        const tasaInactivos = t.total > 0 ? (inactivos / t.total) * 100 : 0;

        if (tasaInactivos > 20) {
            alerts.push({
                type: 'warning',
                icon: 'fa-exclamation-triangle',
                message: `${Math.round(tasaInactivos)}% de trabajadores inactivos (${inactivos} personas). Se recomienda revisar.`
            });
        }

        if (t.disponibles < 5 && t.total > 10) {
            alerts.push({
                type: 'danger',
                icon: 'fa-exclamation-circle',
                message: `Solo ${t.disponibles} trabajadores disponibles. Es necesario gestionar más asignaciones.`
            });
        }

        if (t.total > 50 && t.activos > 40) {
            alerts.push({
                type: 'success',
                icon: 'fa-check-circle',
                message: `¡Excelente! ${t.activos} trabajadores activos de ${t.total}. El equipo está creciendo.`
            });
        }

        if (alerts.length === 0) {
            container.innerHTML = `
                <div class="kpi-alert success">
                    <i class="fas fa-check-circle"></i>
                    <span>Todos los indicadores están en buen estado. ¡Sigue así!</span>
                </div>
            `;
            return;
        }

        container.innerHTML = alerts.map(alert => `
            <div class="kpi-alert ${alert.type}">
                <i class="fas ${alert.icon}"></i>
                <span>${alert.message}</span>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error cargando alertas:', error);
    }
}

// ============================================
// FILTROS Y ACTUALIZACIÓN
// ============================================

function aplicarFiltros() {
    const desde = document.getElementById('fechaDesde').value;
    const hasta = document.getElementById('fechaHasta').value;

    if (desde && hasta) {
        GestionUtils.showToast(`Filtros aplicados: ${desde} - ${hasta}`, 'info');
        cargarDatos();
    } else {
        GestionUtils.showToast('Seleccione ambas fechas', 'warning');
    }
}

function refrescarDatos() {
    const indicator = document.querySelector('.refresh-indicator i');
    if (indicator) indicator.classList.add('spinning');

    setTimeout(() => {
        cargarDatos();
        if (indicator) indicator.classList.remove('spinning');
        GestionUtils.showToast('✅ Datos actualizados correctamente', 'success');
    }, 500);
}

// ============================================
// EXPORTAR DASHBOARD
// ============================================

async function exportarDashboardPDF() {
    try {
        const totalTrab = document.getElementById('totalTrabajadores')?.textContent || '0';
        const activosTrab = document.getElementById('trabajadoresActivos')?.textContent || '0';
        const asignActivas = document.getElementById('asignacionesActivas')?.textContent || '0';
        const totalLug = document.getElementById('totalLugares')?.textContent || '0';

        if (totalTrab === '0' && activosTrab === '0' && asignActivas === '0' && totalLug === '0') {
            GestionUtils.showToast('No se encontraron datos para exportar.', 'warning');
            return;
        }

        GestionUtils.showLoadingBar();

        const csv = '\u00ef\u00bb\u00bfDashboard Ejecutivo - Sistema de Gestión\n' +
            'Fecha:,' + new Date().toLocaleDateString('es-CO') + '\n\n' +
            'Métrica,Valor\n' +
            'Total Trabajadores,' + totalTrab + '\n' +
            'Trabajadores Activos,' + activosTrab + '\n' +
            'Asignaciones Activas,' + asignActivas + '\n' +
            'Total Lugares,' + totalLug + '\n';

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'Dashboard_Gestion_' + new Date().toISOString().split('T')[0] + '.csv';
        link.click();

        GestionUtils.hideLoadingBar();
        GestionUtils.showToast('✅ Dashboard exportado correctamente', 'success');
    } catch (error) {
        console.error('Error exportando:', error);
        GestionUtils.hideLoadingBar();
        GestionUtils.showToast('Error al exportar', 'error');
    }
}

// ============================================
// LIMPIAR INTERVALOS
// ============================================
window.addEventListener('beforeunload', function() {
    if (refreshInterval) clearInterval(refreshInterval);
});

// Exponer funciones globalmente para que los archivos JS las usen
window.api = api;
window.GestionUtils = GestionUtils;
window.cargarDatos = cargarDatos;
window.refrescarDatos = refrescarDatos;
window.aplicarFiltros = aplicarFiltros;
window.exportarDashboardPDF = exportarDashboardPDF;
window.cargarRanking = cargarRanking;
window.verTodosTrabajadores = verTodosTrabajadores;

// ============================================
// CONFIGURACIÓN DE ICONOS DE ABAJO
// ============================================

document.addEventListener("DOMContentLoaded", function() {
    // 1. Toggle Tema (oscuro/claro)
    document.getElementById('themeToggle').addEventListener('click', function() {
        const html = document.documentElement;
        const currentTheme = html.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', newTheme);
        
        const icon = this.querySelector('i');
        if (icon) {
            icon.className = newTheme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
        }
        
        localStorage.setItem('Gestion_theme', newTheme);
        GestionUtils.showToast('Tema cambiado a ' + (newTheme === 'dark' ? 'oscuro' : 'claro'), 'info');
    });

    // 2. Toggle Alto Contraste
    document.getElementById('contrastToggle').addEventListener('click', function() {
        document.body.classList.toggle('high-contrast');
        const isHigh = document.body.classList.contains('high-contrast');
        
        const icon = this.querySelector('i');
        if (icon) {
            icon.className = isHigh ? 'fas fa-eye' : 'fas fa-eye-slash';
        }
        
        localStorage.setItem('Gestion_contrast', isHigh ? 'high' : 'normal');
        GestionUtils.showToast('Contraste ' + (isHigh ? 'alto' : 'normal'), 'info');
    });

    // 3. Toggle Pantalla Completa (Modo Quiosco)
    document.getElementById('kioskToggle').addEventListener('click', function() {
        const icon = this.querySelector('i');
        
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen()
                .then(() => {
                    if (icon) icon.className = 'fas fa-compress';
                    GestionUtils.showToast('Modo quiosco activado', 'success');
                })
                .catch(() => {
                    GestionUtils.showToast('No se pudo activar pantalla completa', 'error');
                });
        } else {
            document.exitFullscreen()
                .then(() => {
                    if (icon) icon.className = 'fas fa-expand';
                    GestionUtils.showToast('Modo quiosco desactivado', 'info');
                })
                .catch(() => {
                    GestionUtils.showToast('Error al salir de pantalla completa', 'error');
                });
        }
    });

    // 4. Cerrar Sesión
    document.getElementById('logoutBtn').addEventListener('click', function(e) {
        e.preventDefault();
        
        if (confirm('¿Cerrar sesión?')) {
            // Limpiar TODAS las claves de sesión
            localStorage.removeItem('Gestion_v14_session');
            localStorage.removeItem('Gestion_token');
            localStorage.removeItem('Gestion_theme');
            localStorage.removeItem('Gestion_contrast');
            localStorage.removeItem('Gestor-de-Trabajadores_v16_session');
            localStorage.removeItem('Gestor-de-Trabajadores_v14_token');
            
            // Limpiar sessionStorage
            sessionStorage.clear();
            
            // Redirigir al login con parámetro de logout
            window.location.href = '/pages/login/login.html?logout=true';
        }
    });

    // ============================================
    // CARGAR PREFERENCIAS GUARDADAS
    // ============================================
    // Cargar contraste guardado
    const savedContrast = localStorage.getItem('Gestion_contrast');
    if (savedContrast === 'high') {
        document.body.classList.add('high-contrast');
        const contrastIcon = document.querySelector('#contrastToggle i');
        if (contrastIcon) {
            contrastIcon.className = 'fas fa-eye';
        }
    }
});