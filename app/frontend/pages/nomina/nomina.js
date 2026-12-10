    // API real que usa el token del localStorage
    class GestorDeTrabajadoresRealAPI {
        constructor() {
            this.baseURL = window.location.origin;
            this.token = '';
            try {
                const sesStr = localStorage.getItem('Gestion_v14_session') || localStorage.getItem('Gestor-de-Trabajadores_v16_session');
                if (sesStr) {
                    const ses = JSON.parse(sesStr);
                    this.token = ses.token || ses.accessToken || ses.jwt || '';
                }
                if (!this.token) {
                    this.token = localStorage.getItem('Gestor-de-Trabajadores_token') || localStorage.getItem('Gestion_token') || '';
                }
            } catch(e) {
                this.token = '';
            }
        }
        getHeaders() {
            return {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + this.token
            };
        }
        async _request(method, url, body) {
            const options = { method, headers: this.getHeaders() };
            if (body) options.body = JSON.stringify(body);
            const res = await fetch(this.baseURL + url, options);
            if (res.status === 401 || res.status === 403) {
                window.location.href = '/';
                return { success: false, message: 'Sesion expirada' };
            }
            return res.json();
        }
    }
    /**
     * ============================================
     *  Sistema de Gestion - MÓDULO DE NÓMINA (Frontend)
     * ============================================
     *  Gestión completa de liquidación y pago
     * ============================================
     */

    let currentYear, currentMes, currentPage = 1, nominaActualId = null;

    document.addEventListener('DOMContentLoaded', function() {
        const hoy = new Date();
        currentYear = hoy.getFullYear();
        currentMes = hoy.getMonth() + 1;
        initPeriodos();
        cargarTrabajadores();
        cargarNominas();
        actualizarStats();
    });

    function initPeriodos() {
        const sel = document.getElementById('liqPeriodo');
        if (!sel) return;
        const hoy = new Date();
        for (let i = 0; i < 12; i++) {
            const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
            const val = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
            const label = getMesNombre(d.getMonth()+1) + ' ' + d.getFullYear();
            const opt = document.createElement('option');
            opt.value = val; opt.textContent = label;
            if (i === 0) opt.selected = true;
            sel.appendChild(opt);
        }
        actualizarPeriodoLabel();
    }

    function actualizarPeriodoLabel() {
        const el = document.getElementById('periodoActual');
        if (el) el.textContent = getMesNombre(currentMes) + ' ' + currentYear;
    }

    function getMesNombre(m) {
        const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        return meses[m-1] || '';
    }

    function cambiarMes(delta) {
        currentMes += delta;
        if (currentMes < 1) { currentMes = 12; currentYear--; }
        if (currentMes > 12) { currentMes = 1; currentYear++; }
        actualizarPeriodoLabel();
        cargarNominas();
        actualizarStats();
    }

    function formatMoney(n) {
        return '$' + (n || 0).toLocaleString('es-CO', {minimumFractionDigits:0, maximumFractionDigits:0});
    }

    async function cargarNominas() {
        const tbody = document.getElementById('nominasTableBody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="10" class="text-center"><i class="fas fa-spinner fa-spin"></i> Cargando...</td></tr>';

        try {
            const estado = document.getElementById('filtroEstado')?.value || '';
            const search = document.getElementById('filtroBusqueda')?.value || '';
            let url = `/api/nomina?year=${currentYear}&mes=${currentMes}&page=${currentPage}&limit=20`;
            if (estado) url += '&estado='+estado;
            if (search) url += '&search='+encodeURIComponent(search);

            const api = new GestorDeTrabajadoresRealAPI();
            const res = await api._request('GET', url);
            if (!res.success) throw new Error(res.message);

            const { nominas, pagination } = res.data;
            if (!nominas?.length) {
                tbody.innerHTML = '<tr><td colspan="10" class="text-center">No hay n\u00f3minas para este per\u00edodo</td></tr>';
                document.getElementById('pagination').innerHTML = '';
                return;
            }

            tbody.innerHTML = nominas.map(n => {
                const trab = n.trabajador_id || {};
                const estadoClass = getEstadoClass(n.estado);
                return `<tr>
                    <td><span class="id-badge">${n.id_unico || n._id?.slice(-6) || ''}</span></td>
                    <td><strong>${trab.primer_nombre||''} ${trab.primer_apellido||''}</strong><br><small>${trab.cedula||''}</small></td>
                    <td>${n.periodo_nombre || ''}</td>
                    <td>${formatMoney(n.devengado?.salario_base)}</td>
                    <td>${formatMoney(n.devengado?.total_devengado)}</td>
                    <td>${formatMoney(n.deducciones?.total_deducciones)}</td>
                    <td><strong>${formatMoney(n.neto_pagar)}</strong></td>
                    <td>${formatMoney(n.total_empleador)}</td>
                    <td><span class="estado-badge ${estadoClass}">${n.estado}</span></td>
                    <td class="acciones-cell">
                        <button class="btn btn-sm btn-icon" title="Ver detalle" onclick="verDetalle('${n._id}')"><i class="fas fa-eye"></i></button>
                        <button class="btn btn-sm btn-icon" title="PDF" onclick="descargarPDF('${n._id}')"><i class="fas fa-file-pdf"></i></button>
                        ${n.estado === 'borrador' ? `<button class="btn btn-sm btn-icon" title="Editar" onclick="editarNomina('${n._id}')"><i class="fas fa-edit"></i></button>` : ''}
                        ${n.estado === 'borrador' ? `<button class="btn btn-sm btn-icon btn-danger" title="Eliminar" onclick="eliminarNomina('${n._id}')"><i class="fas fa-trash"></i></button>` : ''}
                        ${n.estado === 'pendiente_aprobar' ? `<button class="btn btn-sm btn-icon btn-success" title="Aprobar" onclick="cambiarEstadoNomina('${n._id}','aprobada')"><i class="fas fa-check"></i></button>` : ''}
                        ${n.estado === 'aprobada' ? `<button class="btn btn-sm btn-icon btn-success" title="Pagar" onclick="cambiarEstadoNomina('${n._id}','pagada')"><i class="fas fa-money-bill-wave"></i></button>` : ''}
                    </td>
                </tr>`;
            }).join('');

            // Paginación
            const pag = document.getElementById('pagination');
            if (pagination && pagination.pages > 1) {
                let html = '<div class="pagination-controls">';
                for (let i = 1; i <= pagination.pages; i++) {
                    html += `<button class="btn btn-sm ${i === currentPage ? 'btn-primary' : 'btn-secondary'}" onclick="irPagina(${i})">${i}</button>`;
                }
                html += '</div>';
                pag.innerHTML = html;
            } else {
                pag.innerHTML = '';
            }
        } catch (e) {
            console.error('Error cargando nominas:', e);
            tbody.innerHTML = '<tr><td colspan="10" class="text-center text-danger">Error al cargar n\u00f3minas</td></tr>';
        }
    }

    function getEstadoClass(estado) {
        const map = {
            borrador: 'estado-borrador',
            pendiente_aprobar: 'estado-pendiente',
            aprobada: 'estado-aprobada',
            rechazada: 'estado-rechazada',
            pagada: 'estado-pagada',
            anulada: 'estado-anulada'
        };
        return map[estado] || '';
    }

    function irPagina(p) {
        currentPage = p;
        cargarNominas();
    }

    let busquedaTimeout;

    function debounceBuscar() {
        clearTimeout(busquedaTimeout);
        busquedaTimeout = setTimeout(cargarNominas, 400);
    }

    async function actualizarStats() {
        try {
            const api = new GestorDeTrabajadoresRealAPI();
            const res = await api._request('GET', `/api/nomina/stats?year=${currentYear}&mes=${currentMes}`);
            if (!res.success) return;
            const s = res.data;
            document.getElementById('totalNominas').textContent = s.total_nominas || 0;
            document.getElementById('totalDevengado').textContent = formatMoney(s.total_devengado);
            document.getElementById('totalDeducciones').textContent = formatMoney(s.total_deducciones);
            document.getElementById('totalNeto').textContent = formatMoney(s.total_neto);
            document.getElementById('totalEmpleador').textContent = formatMoney(s.total_empleador);
            document.getElementById('totalPrestaciones').textContent = formatMoney(s.total_prestaciones);
        } catch (e) {
            console.error('Error stats:', e);
        }
    }

    async function cargarTrabajadores() {
        const sel = document.getElementById('liqTrabajador');
        if (!sel) return;
        try {
            const api = new GestorDeTrabajadoresRealAPI();
            const res = await api._request('GET', '/api/trabajadores?limit=200');
            const trabajadores = res.data?.trabajadores || res.data || [];
            sel.innerHTML = '<option value="">Seleccione un trabajador...</option>';
            trabajadores.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t._id;
                opt.textContent = `${t.primer_nombre||''} ${t.primer_apellido||''} - ${t.cedula||''} (${t.cargo||''})`;
                sel.appendChild(opt);
            });
        } catch (e) {
            console.error('Error cargando trabajadores:', e);
        }
    }

    async function previsualizarLiquidacion() {
        const preview = document.getElementById('vistaPrevia');
        const id = document.getElementById('liqTrabajador')?.value;
        if (!id) { preview.style.display = 'none'; return; }

        const year = parseInt(document.getElementById('liqPeriodo')?.value?.split('-')[0]) || currentYear;
        const mes = parseInt(document.getElementById('liqPeriodo')?.value?.split('-')[1]) || currentMes;
        const dias = document.getElementById('liqDias')?.value || 30;
        const riesgo = document.getElementById('liqRiesgo')?.value || 3;
        const hd = document.getElementById('liqHD')?.value || 0;
        const hn = document.getElementById('liqHN')?.value || 0;
        const hf = document.getElementById('liqHF')?.value || 0;
        const hr = document.getElementById('liqHR')?.value || 0;
        const bonos = document.getElementById('liqBonos')?.value || 0;
        const comisiones = document.getElementById('liqComisiones')?.value || 0;
        const viaticos = document.getElementById('liqViaticos')?.value || 0;
        const prestamos = document.getElementById('liqPrestamos')?.value || 0;
        const libranzas = document.getElementById('liqLibranzas')?.value || 0;

        try {
    class Gestor-de-TrabajadoresRealAPI {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const url = `/api/nomina/liquidar/${id}?dias=${dias}&riesgo=${riesgo}&hd=${hd}&hn=${hn}&hf=${hf}&hr=${hr}&bonos=${encodeURIComponent(JSON.stringify(bonos > 0 ? [{concepto:'Bonificaci\u00f3n', valor: parseInt(bonos)}] : []))}&comisiones=${comisiones}&viaticos=${viaticos}&prestamos=${prestamos}&libranzas=${libranzas}`;
            const res = await api._request('GET', url);
            if (!res.success) return;

            const d = res.data;
            preview.style.display = 'block';
            document.getElementById('previewContent').innerHTML = `
                <div class="preview-item"><span class="label">Salario Base:</span><span class="value">${formatMoney(d.devengado?.salario_base)}</span></div>
                <div class="preview-item"><span class="label">Auxilio Transporte:</span><span class="value">${formatMoney(d.devengado?.auxilio_transporte)}</span></div>
                <div class="preview-item"><span class="label">Horas Extras:</span><span class="value">${formatMoney(d.devengado?.horas_extras?.total)}</span></div>
                <div class="preview-item"><span class="label">Total Devengado:</span><span class="value highlight">${formatMoney(d.devengado?.total_devengado)}</span></div>
                <div class="preview-item"><span class="label">Salud EPS (4%):</span><span class="value text-danger">-${formatMoney(d.deducciones?.salud_eps)}</span></div>
                <div class="preview-item"><span class="label">Pensión AFP (4%):</span><span class="value text-danger">-${formatMoney(d.deducciones?.pension_afp)}</span></div>
                <div class="preview-item"><span class="label">Retención Fuente:</span><span class="value text-danger">-${formatMoney(d.deducciones?.retencion_fuente)}</span></div>
                <div class="preview-item"><span class="label">Total Deducciones:</span><span class="value text-danger">-${formatMoney(d.deducciones?.total_deducciones)}</span></div>
                <div class="preview-item total"><span class="label">NETO A PAGAR:</span><span class="value">${formatMoney(d.neto_pagar)}</span></div>
                <div class="preview-item"><span class="label">Prestaciones:</span><span class="value">${formatMoney(d.prestaciones?.total_prestaciones)}</span></div>
                <div class="preview-item"><span class="label">Costo Empleador:</span><span class="value">${formatMoney(d.total_empleador)}</span></div>
            `;
        } catch (e) {
            console.error('Error previsualizando:', e);
            document.getElementById('previewContent').innerHTML = '<div class="text-danger">Error al calcular liquidaci\u00f3n</div>';
        }
    }

    async function guardarLiquidacion() {
        const id = document.getElementById('liqTrabajador')?.value;
        if (!id) { alerta('Seleccione un trabajador', 'warning'); return; }

        const periodoVal = document.getElementById('liqPeriodo')?.value;
        const year = parseInt(periodoVal?.split('-')[0]);
        const mes = parseInt(periodoVal?.split('-')[1]);

        const body = {
            trabajador_id: id,
            periodo: { year, mes, dias_laborados: parseInt(document.getElementById('liqDias')?.value) || 30 },
            opciones: {
                riesgo_arl: parseInt(document.getElementById('liqRiesgo')?.value) || 3,
                horas_extras: {
                    diurnas: parseInt(document.getElementById('liqHD')?.value) || 0,
                    nocturnas: parseInt(document.getElementById('liqHN')?.value) || 0,
                    festivas: parseInt(document.getElementById('liqHF')?.value) || 0,
                    recargo_nocturno: parseInt(document.getElementById('liqHR')?.value) || 0
                },
                bonificaciones: [],
                comisiones: parseFloat(document.getElementById('liqComisiones')?.value) || 0,
                viaticos: parseFloat(document.getElementById('liqViaticos')?.value) || 0,
                prestamos: parseFloat(document.getElementById('liqPrestamos')?.value) || 0,
                libranzas: parseFloat(document.getElementById('liqLibranzas')?.value) || 0,
                notas: document.getElementById('liqNotas')?.value || '',
                metodo_pago: document.getElementById('liqMetodoPago')?.value || 'transferencia'
            }
        };

        const bonos = parseInt(document.getElementById('liqBonos')?.value) || 0;
        if (bonos > 0) body.opciones.bonificaciones.push({ concepto: 'Bonificaci\u00f3n', valor: bonos });

        document.getElementById('btnGuardarLiquidacion').disabled = true;
        document.getElementById('btnGuardarLiquidacion').innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';

        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await api._request('POST', '/api/nomina/crear', body);
            if (!res.success) throw new Error(res.message);

            alerta(res.message || 'N\u00f3mina creada exitosamente', 'success');
            cerrarModal('modalLiquidar');
            cargarNominas();
            actualizarStats();
        } catch (e) {
            alerta('Error: ' + (e.message || 'Error al crear n\u00f3mina'), 'error');
        } finally {
            document.getElementById('btnGuardarLiquidacion').disabled = false;
            document.getElementById('btnGuardarLiquidacion').innerHTML = '<i class="fas fa-save"></i> Guardar Liquidaci\u00f3n';
        }
    }

    async function verDetalle(id) {
        nominaActualId = id;
        const content = document.getElementById('detalleContent');
        content.innerHTML = '<div class="text-center"><i class="fas fa-spinner fa-spin"></i> Cargando...</div>';
        abrirModal('modalDetalle');

        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await api._reqGestor-de-Trabajadoresuest('GET', `/api/nomina/${id}`);
            if (!res.success) throw new Error(res.message);

            const n = res.data;
            const trab = n.trabajador_id || {};
            content.innerHTML = `
                <div class="detalle-grid">
                    <div class="detalle-section">
                        <h4><i class="fas fa-user"></i> Trabajador</h4>
                        <p><strong>Nombre:</strong> ${trab.primer_nombre||''} ${trab.primer_apellido||''}</p>
                        <p><strong>Cédula:</strong> ${trab.cedula||''}</p>
                        <p><strong>Cargo:</strong> ${trab.cargo||''}</p>
                        <p><strong>Salario Base:</strong> ${formatMoney(n.devengado?.salario_base)}</p>
                    </div>
                    <div class="detalle-section">
                        <h4><i class="fas fa-calendar"></i> Período</h4>
                        <p><strong>Período:</strong> ${n.periodo_nombre||''}</p>
                        <p><strong>Días:</strong> ${n.periodo?.dias_laborados||30}</p>
                        <p><strong>Estado:</strong> <span class="estado-badge ${getEstadoClass(n.estado)}">${n.estado}</span></p>
                        <p><strong>Método Pago:</strong> ${n.metodo_pago||'transferencia'}</p>
                    </div>
                </div>
                <div class="detalle-grid dos-columnas">
                    <div class="detalle-section">
                        <h4><i class="fas fa-arrow-up text-success"></i> DEVENGADO</h4>
                        <table class="detalle-table">
                            <tr><td>Salario Base</td><td class="text-right">${formatMoney(n.devengado?.salario_base)}</td></tr>
                            <tr><td>Auxilio Transporte</td><td class="text-right">${formatMoney(n.devengado?.auxilio_transporte)}</td></tr>
                            <tr><td>Horas Extras</td><td class="text-right">${formatMoney(n.devengado?.horas_extras?.total)}</td></tr>
                            <tr><td>Bonificaciones</td><td class="text-right">${formatMoney(n.devengado?.bonificaciones?.reduce((s,b)=>s+(b.valor||0),0))}</td></tr>
                            <tr><td>Comisiones</td><td class="text-right">${formatMoney(n.devengado?.comisiones)}</td></tr>
                            <tr><td>Viáticos</td><td class="text-right">${formatMoney(n.devengado?.viaticos)}</td></tr>
                            <tr class="total-row"><td>TOTAL DEVENGADO</td><td class="text-right text-success">${formatMoney(n.devengado?.total_devengado)}</td></tr>
                        </table>
                    </div>
                    <div class="detalle-section">
                        <h4><i class="fas fa-arrow-down text-danger"></i> DEDUCCIONES</h4>
                        <table class="detalle-table">
                            <tr><td>Salud EPS (4%)</td><td class="text-right">-${formatMoney(n.deducciones?.salud_eps)}</td></tr>
                            <tr><td>Pensión AFP (4%)</td><td class="text-right">-${formatMoney(n.deducciones?.pension_afp)}</td></tr>
                            <tr><td>Fondo Solidaridad</td><td class="text-right">-${formatMoney(n.deducciones?.fondo_solidaridad)}</td></tr>
                            <tr><td>Retención Fuente</td><td class="text-right">-${formatMoney(n.deducciones?.retencion_fuente)}</td></tr>
                            <tr><td>Préstamos</td><td class="text-right">-${formatMoney(n.deducciones?.prestamos)}</td></tr>
                            <tr><td>Libranzas</td><td class="text-right">-${formatMoney(n.deducciones?.libranzas)}</td></tr>
                            <tr class="total-row"><td>TOTAL DEDUCCIONES</td><td class="text-right text-danger">-${formatMoney(n.deducciones?.total_deducciones)}</td></tr>
                        </table>
                    </div>
                </div>
                <div class="detalle-section total-neto text-center">
                    <h2>NETO A PAGAR: ${formatMoney(n.neto_pagar)}</h2>
                </div>
                <div class="detalle-grid tres-columnas">
                    <div class="detalle-section">
                        <h4><i class="fas fa-gift"></i> Prestaciones</h4>
                        <p>Prima: ${formatMoney(n.prestaciones?.prima_servicios)}</p>
                        <p>Cesantías: ${formatMoney(n.prestaciones?.cesantias)}</p>
                        <p>Int. Cesantías: ${formatMoney(n.prestaciones?.intereses_cesantias)}</p>
                        <p>Vacaciones: ${formatMoney(n.prestaciones?.vacaciones)}</p>
                        <p><strong>Total: ${formatMoney(n.prestaciones?.total_prestaciones)}</strong></p>
                    </div>
                    <div class="detalle-section">
                        <h4><i class="fas fa-building"></i> Parafiscales</h4>
                        <p>Salud Emp.: ${formatMoney(n.deducciones?.salud_empleador)}</p>
                        <p>Pensión Emp.: ${formatMoney(n.deducciones?.pension_empleador)}</p>
                        <p>ARL: ${formatMoney(n.deducciones?.arl)}</p>
                        <p>C.Comp.: ${formatMoney(n.deducciones?.caja_compensacion)}</p>
                        <p><strong>Total: ${formatMoney(n.deducciones?.total_parafiscales)}</strong></p>
                    </div>
                    <div class="detalle-section">
                        <h4><i class="fas fa-history"></i> Historial</h4>
                        <div class="historial-list">
                            ${(n.historial_estados||[]).map(h => `
                                <div class="historial-item">
                                    <span class="estado-badge ${getEstadoClass(h.estado)}">${h.estado}</span>
                                    <small>${new Date(h.fecha).toLocaleDateString('es-CO')}</small>
                                    <small>${h.usuario_nombre||''}</small>
                                </div>
                            `).join('') || 'Sin historial'}
                        </div>
                    </div>
                </div>
            `;
        } catch (e) {
            content.innerHTML = '<div class="text-danger">Error al cargar detalle</div>';
        }
    }

    async function cambiarEstadoNomina(id, estado) {
        const nominaId = id || nominaActualId;
        if (!nominaId) return;

        const confirmText = estado === 'aprobada' ? 'aprobar' : estado === 'pagada' ? 'marcar como pagada' : 'actualizar';
        if (!confirm('¿Est\u00e1 seguro de ' + confirmText + ' esta n\u00f3mina?')) return;

        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await api._request('PUT', `/api/nomina/${nominaId}/estado`, { estado, motivo: 'Actualizaci\u00f3n manual' });
            if (!res.success) throw new Error(res.message);

            alerta('N\u00f3mina ' + confirmText + ' exitosamente', 'success');
            cerrarModal('modalDetalle');
            cargarNominas();
            actualizarStats();
        } catch (e) {
            alerta('Error: ' + (e.message || 'Error'), 'error');
        }
    }

    async function eliminarNomina(id) {
        if (!confirm('¿Est\u00e1 seguro de eliminar esta n\u00f3mina?')) return;
        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await api._request('DELETE', `/api/nomina/${id}`);
            if (!res.success) throw new Error(res.message);
            alerta('N\u00f3mina eliminada', 'success');
            cargarNominas();
            actualizarStats();
        } catch (e) {
            alerta('Error: ' + (e.message || 'Error'), 'error');
        }
    }

    async function descargarPDF(id) {
        const nominaId = id || nominaActualId;
        if (!nominaId) return;

        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await fetch(`${api.baseURL}/api/nomina/${nominaId}/pdf`, {
                headers: api.getHeaders()
            });
            if (!res.ok) throw new Error('Error al generar PDF');
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        } catch (e) {
            alerta('Error al descargar PDF', 'error');
        }
    }

    async function exportarExcel() {
        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const estado = document.getElementById('filtroEstado')?.value || '';
            let url = `/api/nomina/export/all?year=${currentYear}&mes=${currentMes}`;
            if (estado) url += '&estado='+estado;

            const res = await fetch(api.baseURL + url, { headers: api.getHeaders() });
            if (!res.ok) throw new Error('Error');
            const blob = await res.blob();
            const urlBlob = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = urlBlob; a.download = `nominas_${currentYear}_${currentMes}.xlsx`;
            a.click();
            URL.revokeObjectURL(urlBlob);
            alerta('Exportaci\u00f3n completada', 'success');
        } catch (e) {
            alerta('Error al exportar', 'error');
        }
    }

    async function abrirLiquidacionMultiple() {
        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await api._request('GET', '/api/trabajadores?limit=200');
            const trabajadores = res.data?.trabajadores || res.data || [];
            const container = document.getElementById('trabajadoresChecklist');
            container.innerHTML = trabajadores.map(t => `
                <label class="checklist-item">
                    <input type="checkbox" value="${t._id}">
                    <span>${t.primer_nombre||''} ${t.primer_apellido||''} - ${t.cedula||''}</span>
                </label>
            `).join('') || '<p>No hay trabajadores disponibles</p>';
            abrirModal('modalLiquidacionMultiple');
        } catch (e) {
            alerta('Error cargando trabajadores', 'error');
        }
    }

    async function ejecutarLiquidacionMultiple() {
        const checkboxes = document.querySelectorAll('#trabajadoresChecklist input:checked');
        const ids = Array.from(checkboxes).map(c => c.value);
        if (!ids.length) { alerta('Seleccione al menos un trabajador', 'warning'); return; }

        try {
            const api = new Gestor-de-TrabajadoresRealAPI();
            const res = await api._request('POST', '/api/nomina/liquidar-multiple', {
                trabajadores_ids: ids,
                periodo: { year: currentYear, mes: currentMes, dias_laborados: 30 }
            });
            if (!res.success) throw new Error(res.message);

            alerta(res.message, 'success');
            cerrarModal('modalLiquidacionMultiple');
            cargarNominas();
            actualizarStats();
        } catch (e) {
            alerta('Error: ' + (e.message || 'Error'), 'error');
        }
    }

    function abrirModal(id) {
        document.getElementById(id).style.display = 'flex';
    }

    function cerrarModal(id) {
        document.getElementById(id).style.display = 'none';
    }

    function abrirModalLiquidar() {
        document.getElementById('vistaPrevia').style.display = 'none';
        document.getElementById('formLiquidar').reset();
        document.getElementById('liqDias').value = 30;
        abrirModal('modalLiquidar');
    }

    function editarNomina(id) {
        alerta('Funci\u00f3n de edici\u00f3n pr\u00f3ximamente', 'info');
    }

    function alerta(msg, tipo) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({ title: msg, icon: tipo || 'info', toast: true, position: 'top-end', showConfirmButton: false, timer: 3000 });
        } else {
            alert(msg);
        }
    }