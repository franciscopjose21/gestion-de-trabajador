// ============================================
// REPORTES - Jefe General
// ============================================
function mostrarReportes() {
    currentView = 'reportes';
    var container = document.getElementById('dashboardContent');
    container.innerHTML = '<div class="page-header"><div><h1>Reportes</h1><p>Reportes y estadisticas del sistema</p></div><button class="btn btn-secondary" onclick="exportarReportePDF()"><i class="fas fa-file-pdf"></i> Exportar PDF</button></div><div id="reportesContent"><div style="text-align:center;padding:60px 20px;color:var(--text-muted)"><i class="fas fa-spinner fa-spin fa-2x"></i><p style="margin-top:16px">Cargando reportes...</p></div></div>';
    cargarReportes();
}

function cargarReportes() {
    var html = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">';
    html += '<div class="content-card"><div class="card-header"><h3><i class="fas fa-file-alt" style="color:var(--primary)"></i> Reporte de Trabajadores</h3></div><div class="card-body" style="text-align:center;padding:40px"><i class="fas fa-file-pdf" style="font-size:48px;color:var(--text-muted);margin-bottom:16px"></i><p style="color:var(--text-secondary);margin-bottom:16px">Genera un CSV con la lista completa de trabajadores</p><button class="btn btn-primary" onclick="exportarPDFTrabajadores()"><i class="fas fa-download"></i> Generar Reporte</button></div></div>';
    html += '<div class="content-card"><div class="card-header"><h3><i class="fas fa-file-alt" style="color:var(--accent)"></i> Reporte de Asignaciones</h3></div><div class="card-body" style="text-align:center;padding:40px"><i class="fas fa-file-pdf" style="font-size:48px;color:var(--text-muted);margin-bottom:16px"></i><p style="color:var(--text-secondary);margin-bottom:16px">Genera un CSV con las asignaciones activas</p><button class="btn btn-primary" onclick="exportarPDFAsignaciones()"><i class="fas fa-download"></i> Generar Reporte</button></div></div>';
    html += '<div class="content-card"><div class="card-header"><h3><i class="fas fa-chart-bar" style="color:var(--warning)"></i> Estadisticas Generales</h3></div><div class="card-body" style="text-align:center;padding:40px"><i class="fas fa-chart-pie" style="font-size:48px;color:var(--text-muted);margin-bottom:16px"></i><p style="color:var(--text-secondary);margin-bottom:16px">Visualiza las estadisticas completas del sistema</p><button class="btn btn-primary" onclick="mostrarDashboard()"><i class="fas fa-chart-pie"></i> Ver Dashboard</button></div></div>';
    html += '<div class="content-card"><div class="card-header"><h3><i class="fas fa-file-excel" style="color:var(--success)"></i> Exportar Datos</h3></div><div class="card-body" style="text-align:center;padding:40px"><i class="fas fa-file-csv" style="font-size:48px;color:var(--text-muted);margin-bottom:16px"></i><p style="color:var(--text-secondary);margin-bottom:16px">Exporta los datos a formato CSV</p><button class="btn btn-primary" onclick="exportarPDFTrabajadores()"><i class="fas fa-download"></i> Exportar CSV</button></div></div>';
    html += '</div>';
    document.getElementById('reportesContent').innerHTML = html;
}

async function exportarPDFTrabajadores() {
    try {
        Gestor-de-TrabajadoresUtils.showToast('Generando reporte...', 'info');
        var result = await api.getTrabajadores({ limit: 1000 });
        var data = result.data.trabajadores || [];
        if (data.length === 0) { Gestor-de-TrabajadoresUtils.showToast('No se encontraron datos para exportar. No hay informaci\u00f3n disponible.', 'warning'); return; }
        var csv = '\u00ef\u00bb\u00bfNombre,Cedula,Rol,Turno,Estado\n';
        data.forEach(function(t) { csv += (t.nombre_completo || '') + ',' + (t.cedula || '') + ',' + (t.rol || '') + ',' + (t.turno || '') + ',' + (t.activo ? 'Activo' : 'Inactivo') + '\n'; });
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'Trabajadores_' + new Date().toISOString().split('T')[0] + '.csv';
        link.click();
        Gestor-de-TrabajadoresUtils.showToast('Reporte descargado correctamente', 'success');
    } catch(e) { Gestor-de-TrabajadoresUtils.showToast('Error al generar reporte', 'error'); }
}

async function exportarPDFAsignaciones() {
    try {
        Gestor-de-TrabajadoresUtils.showToast('Generando reporte...', 'info');
        var result = await api.getAsignaciones({ limit: 1000 });
        var data = result.data.asignaciones || [];
        if (data.length === 0) { Gestor-de-TrabajadoresUtils.showToast('No se encontraron datos para exportar. No hay informaci\u00f3n disponible.', 'warning'); return; }
        var csv = '\u00ef\u00bb\u00bfTrabajador,Lugar,Fecha Inicio,Fecha Fin,Estado\n';
        data.forEach(function(a) { csv += (a.trabajador_nombre || '') + ',' + (a.lugar_nombre || '') + ',' + (a.fecha_inicio ? new Date(a.fecha_inicio).toLocaleDateString() : '') + ',' + (a.fecha_fin ? new Date(a.fecha_fin).toLocaleDateString() : '') + ',' + (a.estado || '') + '\n'; });
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'Asignaciones_' + new Date().toISOString().split('T')[0] + '.csv';
        link.click();
        Gestor-de-TrabajadoresUtils.showToast('Reporte descargado correctamente', 'success');
    } catch(e) { Gestor-de-TrabajadoresUtils.showToast('Error al generar reporte', 'error'); }
}

async function exportarReportePDF() {
    await exportarPDFTrabajadores();
}
