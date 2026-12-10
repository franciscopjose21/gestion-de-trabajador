// ============================================
// TRABAJADORES - Jefe General
// ============================================
function mostrarTrabajadores() {
    currentView = 'trabajadores';
    var container = document.getElementById('dashboardContent');
    container.innerHTML = '<div class="page-header"><div><h1>Trabajadores</h1><p>Gestion de todos los trabajadores</p></div></div><div id="trabajadoresContent"><div style="text-align:center;padding:60px 20px;color:var(--text-muted)"><i class="fas fa-spinner fa-spin fa-2x"></i><p style="margin-top:16px">Cargando trabajadores...</p></div></div>';
    cargarListaTrabajadores();
}

async function cargarListaTrabajadores() {
    try {
        var result = await api.getTrabajadores({ limit: 100 });
        var trabajadores = result.data.trabajadores || [];
        var html = '<div class="content-card"><div class="card-header"><h3><i class="fas fa-users" style="color:var(--primary)"></i> Lista de Trabajadores</h3><span style="font-size:13px;color:var(--text-muted)">Total: ' + trabajadores.length + '</span></div><div class="card-body"><div class="table-container"><table class="data-table"><thead><tr><th>Nombre</th><th>Cedula</th><th>Rol</th><th>Turno</th><th>Telefono</th><th>Estado</th></tr></thead><tbody>';
        if (trabajadores.length === 0) {
            html += '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:40px">No hay trabajadores registrados</td></tr>';
        } else {
            trabajadores.forEach(function(t) {
                var estado = t.activo ? '<span class="badge badge-success">Activo</span>' : '<span class="badge badge-error">Inactivo</span>';
                html += '<tr><td>' + (t.nombre_completo || t.nombre || '') + '</td><td>' + (t.cedula || '') + '</td><td>' + (t.rol || '') + '</td><td>' + (t.turno || '') + '</td><td>' + (t.telefono || '') + '</td><td>' + estado + '</td></tr>';
            });
        }
        html += '</tbody></table></div></div></div>';
        document.getElementById('trabajadoresContent').innerHTML = html;
    } catch(e) {
        document.getElementById('trabajadoresContent').innerHTML = '<div style="text-align:center;padding:60px 20px;color:var(--error)"><i class="fas fa-exclamation-triangle fa-2x"></i><p style="margin-top:16px">Error al cargar trabajadores</p></div>';
    }
}
