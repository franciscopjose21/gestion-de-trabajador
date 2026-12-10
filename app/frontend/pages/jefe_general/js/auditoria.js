// ============================================
// AUDITORIA - Jefe General
// ============================================
function mostrarAuditoria() {
    currentView = 'auditoria';
    var container = document.getElementById('dashboardContent');
    container.innerHTML = '<div class="page-header"><div><h1>Auditoria</h1><p>Registro de actividad del sistema</p></div><button class="btn btn-secondary" onclick="exportarAuditoriaPDF()"><i class="fas fa-file-pdf"></i> Exportar PDF</button></div><div id="auditoriaContent"><div style="text-align:center;padding:60px 20px;color:var(--text-muted)"><i class="fas fa-spinner fa-spin fa-2x"></i><p style="margin-top:16px">Cargando auditoria...</p></div></div>';
    cargarAuditoria();
}

async function cargarAuditoria() {
    try {
        var result = await api.getAuditoria({ limit: 50 });
        var logs = result.data.logs || [];
        var html = '<div class="content-card"><div class="card-header"><h3><i class="fas fa-history" style="color:var(--info)"></i> Registro de Actividad</h3><span style="font-size:13px;color:var(--text-muted)">Total: ' + logs.length + '</span></div><div class="card-body"><div class="table-container"><table class="data-table"><thead><tr><th>Fecha</th><th>Usuario</th><th>Accion</th><th>Entidad</th><th>Descripcion</th></tr></thead><tbody>';
        if (logs.length === 0) {
            html += '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:40px">No hay registros de auditoria</td></tr>';
        } else {
            logs.forEach(function(log) {
                html += '<tr><td>' + (log.createdAt ? new Date(log.createdAt).toLocaleString() : '') + '</td><td>' + (log.usuario_nombre || 'Sistema') + '</td><td><span class="badge badge-info">' + (log.accion || '') + '</span></td><td>' + (log.entidad || '') + '</td><td>' + (log.descripcion || '') + '</td></tr>';
            });
        }
        html += '</tbody></table></div></div></div>';
        document.getElementById('auditoriaContent').innerHTML = html;
    } catch(e) {
        document.getElementById('auditoriaContent').innerHTML = '<div style="text-align:center;padding:60px 20px;color:var(--error)"><i class="fas fa-exclamation-triangle fa-2x"></i><p style="margin-top:16px">Error al cargar auditoria</p></div>';
    }
}

async function exportarAuditoriaPDF() {
    try {
        Gestor-de-TrabajadoresUtils.showToast('Generando reporte...', 'info');
        var result = await api.getAuditoria({ limit: 1000 });
        var data = result.data.logs || [];
        if (data.length === 0) { Gestor-de-TrabajadoresUtils.showToast('No hay datos para exportar', 'warning'); return; }
        var csv = '\u00ef\u00bb\u00bfFecha,Usuario,Accion,Entidad,Descripcion\n';
        data.forEach(function(l) { csv += (l.createdAt ? new Date(l.createdAt).toLocaleString() : '') + ',' + (l.usuario_nombre || '') + ',' + (l.accion || '') + ',' + (l.entidad || '') + ',' + (l.descripcion || '') + '\n'; });
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'Auditoria_' + new Date().toISOString().split('T')[0] + '.csv';
        link.click();
        Gestor-de-TrabajadoresUtils.showToast('Reporte de auditoria descargado', 'success');
    } catch(e) { Gestor-de-TrabajadoresUtils.showToast('Error al generar reporte', 'error'); }
}
