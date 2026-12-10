// ============================================
// ASIGNACIONES - Jefe General
// ============================================
function mostrarAsignaciones() {
    currentView = 'asignaciones';
    var container = document.getElementById('dashboardContent');
    container.innerHTML = '<div class="page-header"><div><h1>Asignaciones</h1><p>Gestion de asignaciones de trabajadores a lugares</p></div></div><div id="asignacionesContent"><div style="text-align:center;padding:60px 20px;color:var(--text-muted)"><i class="fas fa-spinner fa-spin fa-2x"></i><p style="margin-top:16px">Cargando asignaciones...</p></div></div>';
    cargarListaAsignaciones();
}

async function cargarListaAsignaciones() {
    try {
        var result = await api.getAsignaciones({ limit: 100 });
        var asignaciones = result.data.asignaciones || [];
        var html = '<div class="content-card"><div class="card-header"><h3><i class="fas fa-tasks" style="color:var(--accent)"></i> Lista de Asignaciones</h3><span style="font-size:13px;color:var(--text-muted)">Total: ' + asignaciones.length + '</span></div><div class="card-body"><div class="table-container"><table class="data-table"><thead><tr><th>Trabajador</th><th>Lugar</th><th>Fecha Inicio</th><th>Fecha Fin</th><th>Estado</th></tr></thead><tbody>';
        if (asignaciones.length === 0) {
            html += '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:40px">No hay asignaciones registradas</td></tr>';
        } else {
            asignaciones.forEach(function(a) {
                var estado = a.estado === 'activa' ? '<span class="badge badge-success">Activa</span>' : a.estado === 'finalizada' ? '<span class="badge badge-info">Finalizada</span>' : '<span class="badge badge-error">Cancelada</span>';
                html += '<tr><td>' + (a.trabajador_nombre || a.trabajador?.nombre_completo || 'N/A') + '</td><td>' + (a.lugar_nombre || a.lugar?.nombre || 'N/A') + '</td><td>' + (a.fecha_inicio ? new Date(a.fecha_inicio).toLocaleDateString() : '') + '</td><td>' + (a.fecha_fin ? new Date(a.fecha_fin).toLocaleDateString() : '') + '</td><td>' + estado + '</td></tr>';
            });
        }
        html += '</tbody></table></div></div></div>';
        document.getElementById('asignacionesContent').innerHTML = html;
    } catch(e) {
        document.getElementById('asignacionesContent').innerHTML = '<div style="text-align:center;padding:60px 20px;color:var(--error)"><i class="fas fa-exclamation-triangle fa-2x"></i><p style="margin-top:16px">Error al cargar asignaciones</p></div>';
    }
}
