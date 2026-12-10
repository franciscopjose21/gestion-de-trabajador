// ============================================================
// admin.js - SISTEMA COMPLETO DE GESTIÓN DE TRABAJADORES
// (Sin login - solo funcionalidades)
// ============================================================

// ==================== DATOS DEL SISTEMA Y MAPAS ====================
const lugaresConCoords = [
    { nombre: "AGENCIA DE EMPLEO BOSQUE", lat: 10.3800, lng: -75.5000 },
    { nombre: "AGENCIA KLM AEROPUERTO", lat: 10.4422, lng: -75.5130 },
    { nombre: "ARCLAD", lat: 10.3200, lng: -75.5000 },
    { nombre: "CAMARA COMERCIO CARMEN DE BOLIVAR", lat: 9.7167, lng: -75.1167 },
    { nombre: "CAMARA COMERCIO CENTRO", lat: 10.4236, lng: -75.5494 },
    { nombre: "CAMARA COMERCIO CENTRO DE INNC", lat: 10.4250, lng: -75.5450 },
    { nombre: "CAMARA COMERCIO RONDA REAL", lat: 10.3950, lng: -75.4850 },
    { nombre: "CAMARA COMERCIO TURBACO", lat: 10.3283, lng: -75.4117 },
    { nombre: "CASA BETANIA", lat: 10.3300, lng: -75.4200 },
    { nombre: "CASA DEL VIRRERY", lat: 10.4230, lng: -75.5500 },
    { nombre: "CEDESARROLLO", lat: 10.3958, lng: -75.4900 },
    { nombre: "CIS BOCAGRANDE", lat: 10.4000, lng: -75.5550 },
    { nombre: "CIS EJECUTIVO", lat: 10.3920, lng: -75.4880 },
    { nombre: "CIS MAGANGUE", lat: 9.2417, lng: -74.7533 },
    { nombre: "CIS MOMPOX", lat: 9.2417, lng: -74.4250 },
    { nombre: "CLUB CARTAGENA", lat: 10.3980, lng: -75.5600 },
    { nombre: "COLEGIO SALESIANA", lat: 10.4100, lng: -75.5200 },
    { nombre: "COLEGIO Y ADMINISTRACION", lat: 10.4150, lng: -75.5300 },
    { nombre: "COM-CARMEN BOLIVAR", lat: 9.7167, lng: -75.1167 },
    { nombre: "CONJUNTO RESIDENCIAL SAN FELIPE", lat: 10.4220, lng: -75.5390 },
    { nombre: "CONTECAR GRUAS", lat: 10.3600, lng: -75.5100 },
    { nombre: "DECATHLON", lat: 10.4200, lng: -75.5350 },
    { nombre: "DESARROLLADORA ZONA FRANCA SA", lat: 10.3000, lng: -75.5050 },
    { nombre: "DESHABILIDOS", lat: 10.4180, lng: -75.5250 },
    { nombre: "EDIFICIO HENRY II", lat: 10.3950, lng: -75.5580 },
    { nombre: "EDIFICIO TAURUS", lat: 10.4050, lng: -75.5300 },
    { nombre: "EVENTUALES", lat: 10.3900, lng: -75.4800 },
    { nombre: "EVENTUALES CTG LHOIS COLOMBIA", lat: 10.3150, lng: -75.5020 },
    { nombre: "FUNDACION CEFAS", lat: 10.4000, lng: -75.5100 },
    { nombre: "FUNDACION UNIVERSITARIA TECNOLOGICO", lat: 10.3958, lng: -75.4900 },
    { nombre: "HOTEL CAPILLA DEL MAR", lat: 10.4020, lng: -75.5550 },
    { nombre: "HOTEL INTERCONTINENTAL", lat: 10.3970, lng: -75.5580 },
    { nombre: "HOTEL LOS CORALES JARDINES", lat: 10.4350, lng: -75.5250 },
    { nombre: "JARDIN BOTANICO", lat: 10.3200, lng: -75.4200 },
    { nombre: "LA SERREZUELA JARDINERIA", lat: 10.4280, lng: -75.5450 },
    { nombre: "MONDI CARTAGENA SAS", lat: 10.3300, lng: -75.5000 },
    { nombre: "OINAC ADICIONALES", lat: 10.4000, lng: -75.5450 },
    { nombre: "PARQUIAMERICA", lat: 10.3100, lng: -75.4600 },
    { nombre: "POLYBOL S.A", lat: 10.3400, lng: -75.5050 },
    { nombre: "PUERTO BAHIA ADICIONALES", lat: 10.2800, lng: -75.5300 },
    { nombre: "RAFAEL ESPINOSA Y CIA SAS", lat: 10.3700, lng: -75.5050 },
    { nombre: "SANTA ROSA DEL SUR", lat: 7.9667, lng: -74.0500 },
    { nombre: "SOCIEDAD PORTUARIA", lat: 10.4050, lng: -75.5200 },
    { nombre: "SOFITEL BARU", lat: 10.2200, lng: -75.6000 },
    { nombre: "SOLUCION SUCCION Y CARGA", lat: 10.3500, lng: -75.5000 },
    { nombre: "TAGHLEEF ADC ASEO", lat: 10.3100, lng: -75.5050 },
    { nombre: "TAKURIKA", lat: 10.3300, lng: -75.3800 },
    { nombre: "TECNICAS REUNIDAS DE COLOMBIA", lat: 10.3350, lng: -75.5050 },
    { nombre: "TRANSAMBIENTAL", lat: 10.3900, lng: -75.4300 },
    { nombre: "UNIVERSIDAD JORGE TADEO", lat: 10.4600, lng: -75.5000 }
];
lugaresConCoords.sort((a, b) => a.nombre.localeCompare(b.nombre));

const ROLES_TRABAJADORES = ["Operario", "Jefe de Area", "Programador", "Lider de Jefe"];
const MOTIVOS_CAMBIO = ["INCAPACIDAD GENERAL", "ACCIDENTE DE TRABAJO", "AUSENCIA SIN PERMISO", "CALAMIDAD", "COMPENSATORIO", "DESCANSO", "DÍA DE LA FAMILIA", "LICENCIA DE LUTO", "LICENCIA DE MATERNIDAD", "LICENCIA DE PATERNIDAD", "OTRO CONTRATO", "PERMISO NO REMUNERADO", "RENUNCIA VOLUNTARIA", "SUSPENSIÓN", "TERMINACIÓN DE CONTRATO", "VACACIONES"];

// Variables de la App
let appData = {
    trabajadores: [], lugares: [], asignaciones: [],
    historial: [], historialLugares: [], currentTheme: "light"
};
let currentPage = "personal";
let currentStatusFilter = "all";
let currentGenderFilter = "all";
let selectedWorkers = new Set();
let currentAssignWorkerId = null;

// Estado UI Cambiar Lugar
let cl_selectedWorker = null;
let cl_selectedPlace = null;
let cl_selectedMotive = null;
let cl_workerSearch = "";
let cl_placeSearch = "";

// Variables de búsqueda
let searchPersonal = "";
let searchLugares = "";
let searchAsignaciones = "";
let searchHistorial = "";
let searchPerfil = "";
let searchEdit = "";

// Variables de mapas
let mapaActual = null;
let rutaActual = null;
let mapaAsignacion = null;
let rutaAsignacion = null;

// Variables temporales para agregar personal
let tempFoto = null;
let tempDocumentos = [];

let searchTimeout = null;

// ============================================
// FUNCIONES AUXILIARES
// ============================================

function getCoordenadasCasa(workerId) {
    const baseLat = 10.3910;
    const baseLng = -75.4794;
    const offset = (workerId % 20) * 0.003;
    const sign = (workerId % 2 === 0) ? 1 : -1;
    return [baseLat + (offset * sign), baseLng - (offset * sign)];
}

function getNombreCompleto(t) {
    let nombreCompleto = t.primer_nombre || t.nombre || "";
    if (t.segundo_nombre) nombreCompleto += " " + t.segundo_nombre;
    if (t.primer_apellido || t.apellido) nombreCompleto += " " + (t.primer_apellido || t.apellido || "");
    if (t.segundo_apellido) nombreCompleto += " " + t.segundo_apellido;
    return nombreCompleto.trim();
}

function getNombreCompletoOrdenable(trabajador) {
    const apellido1 = trabajador.primer_apellido || trabajador.apellido || "";
    const apellido2 = trabajador.segundo_apellido || "";
    const nombre1 = trabajador.primer_nombre || trabajador.nombre || "";
    const nombre2 = trabajador.segundo_nombre || "";
    return `${apellido1} ${apellido2} ${nombre1} ${nombre2}`.toLowerCase().trim();
}

function sortTrabajadores(trabajadores) {
    return [...trabajadores].sort((a, b) => {
        const ordenA = getNombreCompletoOrdenable(a);
        const ordenB = getNombreCompletoOrdenable(b);
        return ordenA.localeCompare(ordenB, 'es');
    });
}

function tieneAsignacionActiva(id) {
    return appData.asignaciones.some(a => a.trabajador_id === id);
}

function showToast(msg, type = "success") {
    Swal.fire({ toast: true, position: "top-end", icon: type, title: msg, showConfirmButton: false, timer: 3000 });
}

function applyTheme() {
    document.body.className = appData.currentTheme;
}

function toggleTheme() {
    appData.currentTheme = appData.currentTheme === "light" ? "dark" : "light";
    applyTheme();
    saveData();
    renderCurrentPage();
}

function saveData() {
    console.warn("Almacenamiento local de datos empresariales deshabilitado en V16; usar la API.");
}

// ============================================
// LOGOUT - Cerrar Sesión
// ============================================
function logout() {
    Swal.fire({
        title: "¿Cerrar sesión?",
        text: "Se cerrará tu sesión actual",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        cancelButtonColor: "#6b7280",
        confirmButtonText: "Sí, cerrar sesión",
        cancelButtonText: "Cancelar"
    }).then(function(result) {
        if (result.isConfirmed) {
            localStorage.removeItem('Gestor-de-Trabajadores_v16_session');
            localStorage.removeItem('Gestion_v14_session');
            localStorage.removeItem('Gestion_token');
            localStorage.removeItem('Gestion_theme');
            localStorage.removeItem('Gestion_contrast');
            sessionStorage.clear();
            window.location.href = '/pages/login/login.html?logout=true';
        }
    });
}

// ============================================
// FUNCIONES DE BÚSQUEDA
// ============================================
function setupSearchHandlers() {
    const searchPersonalInput = document.getElementById("searchPersonalInput");
    if (searchPersonalInput) {
        searchPersonalInput.addEventListener("input", function() {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchPersonal = this.value;
                renderCurrentPage();
            }, 1000);
        });
    }
    
    const searchPerfilInput = document.getElementById("searchPerfil");
    if (searchPerfilInput) {
        searchPerfilInput.addEventListener("input", function() {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchPerfil = this.value;
                const perfilTable = document.getElementById("perfilTable");
                if (perfilTable) perfilTable.innerHTML = renderPerfilTable(searchPerfil);
            }, 1000);
        });
    }
    
    const searchEditInput = document.getElementById("searchEdit");
    if (searchEditInput) {
        searchEditInput.addEventListener("input", function() {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchEdit = this.value;
                const editTable = document.getElementById("editTable");
                if (editTable) editTable.innerHTML = renderEditTable(searchEdit);
            }, 1000);
        });
    }
    
    const searchAsignacionesInput = document.getElementById("searchAsignacionesInput");
    if (searchAsignacionesInput) {
        searchAsignacionesInput.addEventListener("input", function() {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchAsignaciones = this.value;
                renderCurrentPage();
            }, 1000);
        });
    }
    
    const searchHistorialInput = document.getElementById("searchHistorialInput");
    if (searchHistorialInput) {
        searchHistorialInput.addEventListener("input", function() {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchHistorial = this.value;
                renderCurrentPage();
            }, 1000);
        });
    }
    
    const searchLugaresInput = document.getElementById("searchLugaresInput");
    if (searchLugaresInput) {
        searchLugaresInput.addEventListener("input", function() {
            if (searchTimeout) clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchLugares = this.value;
                renderCurrentPage();
            }, 1000);
        });
    }
}

// ============================================
// RENDER APP
// ============================================
function renderApp() {
    document.getElementById("app").innerHTML = `
        <div class="app">
            <div class="sidebar" id="sidebar">
                <div class="sidebar-header">
                    <h2><i class="fas fa-hard-hat"></i> Gestor-de-Trabajadores</h2>
                    <p>Sistema de Gestión de Trabajadores</p>
                </div>
                <div class="nav-menu">
                    <div class="nav-item ${currentPage === 'personal' ? 'active' : ''}" onclick="changePage('personal')"><i class="fas fa-users"></i> Personal Disponible</div>
                    <div class="nav-item ${currentPage === 'perfil' ? 'active' : ''}" onclick="changePage('perfil')"><i class="fas fa-user-circle"></i> Perfil del Trabajador</div>
                    <div class="nav-item ${currentPage === 'addLugar' ? 'active' : ''}" onclick="changePage('addLugar')"><i class="fas fa-map-marker-alt"></i> Añadir Lugar Nuevo</div>
                    <div class="nav-item ${currentPage === 'cambiarLugar' ? 'active' : ''}" onclick="changePage('cambiarLugar')"><i class="fas fa-exchange-alt"></i> Cambiar Lugar de Trabajo</div>
                    <div class="nav-item ${currentPage === 'addPersonal' ? 'active' : ''}" onclick="changePage('addPersonal')"><i class="fas fa-user-plus"></i> Añadir Personal Nuevo</div>
                    <div class="nav-item ${currentPage === 'editPersonal' ? 'active' : ''}" onclick="changePage('editPersonal')"><i class="fas fa-edit"></i> Editar/Eliminar Personal</div>
                    <div class="nav-item ${currentPage === 'asignaciones' ? 'active' : ''}" onclick="changePage('asignaciones')"><i class="fas fa-tasks"></i> Ver Asignaciones</div>
                    <div class="nav-item ${currentPage === 'importar' ? 'active' : ''}" onclick="changePage('importar')"><i class="fas fa-file-import"></i> Importar desde Excel</div>
                    <div class="nav-item ${currentPage === 'exportar' ? 'active' : ''}" onclick="changePage('exportar')"><i class="fas fa-file-excel"></i> Exportar a Excel</div>
                    <div class="nav-item ${currentPage === 'historial' ? 'active' : ''}" onclick="changePage('historial')"><i class="fas fa-history"></i> Historial de Cambios</div>
                </div>
            </div>
            <div class="main-content">
                <div class="top-bar">
                    <h1 class="page-title" id="pageTitle">${getPageTitle()}</h1>
                    <div class="user-info">
                        <button class="theme-toggle" onclick="toggleTheme()"><i class="fas ${appData.currentTheme === 'light' ? 'fa-moon' : 'fa-sun'}"></i></button>
                        <div class="user-badge"><i class="fas fa-user-circle"></i><span>Administrador</span></div>
                        <button class="logout-btn" onclick="logout()"><i class="fas fa-sign-out-alt"></i></button>
                    </div>
                </div>
                <div class="content-area" id="contentArea">${getPageContent()}</div>
            </div>
        </div>
    `;
    
    setTimeout(() => {
        setupSearchHandlers();
    }, 100);
}

function getPageTitle() {
    const titles = {
        personal: "Personal Eventual / Disponibles",
        perfil: "Perfil de Trabajadores",
        addLugar: "Añadir Lugar de Trabajo",
        cambiarLugar: "Cambiar Lugar de Trabajo",
        addPersonal: "Añadir Personal Nuevo",
        editPersonal: "Editar / Eliminar Personal",
        asignaciones: "Ver Asignaciones",
        importar: "Importar desde Excel",
        exportar: "Exportar a Excel",
        historial: "Historial de Cambios"
    };
    return titles[currentPage] || "Sistema";
}

function getPageContent() {
    switch(currentPage) {
        case "personal": return renderPersonalPage();
        case "perfil": return renderPerfilPage();
        case "addLugar": return renderAddLugarPage();
        case "cambiarLugar": return renderCambiarLugarPage();
        case "addPersonal": return renderAddPersonalPage();
        case "editPersonal": return renderEditPersonalPage();
        case "asignaciones": return renderAsignacionesPage();
        case "importar": return renderImportarPage();
        case "exportar": return renderExportarPage();
        case "historial": return renderHistorialPage();
        default: return "";
    }
}

function changePage(page) {
    currentPage = page;
    selectedWorkers.clear();
    renderApp();
}

function renderCurrentPage() {
    const contentArea = document.getElementById("contentArea");
    if (contentArea) {
        contentArea.innerHTML = getPageContent();
    }
    const pageTitle = document.getElementById("pageTitle");
    if (pageTitle) {
        pageTitle.innerText = getPageTitle();
    }
    setTimeout(() => {
        setupSearchHandlers();
    }, 100);
}

// ============================================
// PÁGINA PERSONAL
// ============================================
function getFilteredTrabajadores() {
    let filtered = [...appData.trabajadores];
    if (currentStatusFilter === "available") {
        filtered = filtered.filter(t => !tieneAsignacionActiva(t.id) && t.disponible !== false);
    } else if (currentStatusFilter === "occupied") {
        filtered = filtered.filter(t => tieneAsignacionActiva(t.id) || t.disponible === false);
    }
    if (currentGenderFilter === "male") {
        filtered = filtered.filter(t => t.sexo === "Hombre");
    } else if (currentGenderFilter === "female") {
        filtered = filtered.filter(t => t.sexo === "Mujer");
    }
    if (searchPersonal) {
        filtered = filtered.filter(t => getNombreCompleto(t).toLowerCase().includes(searchPersonal.toLowerCase()) ||
            t.cedula?.includes(searchPersonal) || t.rol?.toLowerCase().includes(searchPersonal.toLowerCase()));
    }
    return sortTrabajadores(filtered);
}

function toggleWorkerSelection(workerId) {
    if (selectedWorkers.has(workerId)) {
        selectedWorkers.delete(workerId);
    } else {
        selectedWorkers.add(workerId);
    }
    renderCurrentPage();
}

function selectAllVisible() {
    const checkbox = document.getElementById("selectAllCheckbox");
    const availableWorkers = getFilteredTrabajadores().filter(t => !tieneAsignacionActiva(t.id) && t.disponible !== false);
    if (checkbox && checkbox.checked) {
        availableWorkers.forEach(w => selectedWorkers.add(w.id));
    } else {
        availableWorkers.forEach(w => selectedWorkers.delete(w.id));
    }
    renderCurrentPage();
}

function clearSelection() {
    selectedWorkers.clear();
    renderCurrentPage();
}

function enviarMensajeWhatsApp(numero, mensaje) {
    const numeroLimpio = numero.replace(/[^0-9]/g, '');
    const url = `https://wa.me/${numeroLimpio}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
}

function finalizarAsignacion(asignacionId, trabajadorId) {
    Swal.fire({
        title: "¿Finalizar asignación?",
        text: "El trabajador quedará disponible nuevamente",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        confirmButtonText: "Finalizar",
        cancelButtonText: "Cancelar"
    }).then((result) => {
        if (result.isConfirmed) {
            appData.asignaciones = appData.asignaciones.filter(a => a.id !== asignacionId);
            saveData();
            showToast("Asignación finalizada, trabajador disponible");
            renderCurrentPage();
        }
    });
}

function setStatusFilter(filter) {
    currentStatusFilter = filter;
    selectedWorkers.clear();
    renderCurrentPage();
}

function setGenderFilter(filter) {
    currentGenderFilter = filter;
    selectedWorkers.clear();
    renderCurrentPage();
}

function renderPersonalPage() {
    const filtered = getFilteredTrabajadores();
    const disponiblesCount = appData.trabajadores.filter(t => !tieneAsignacionActiva(t.id) && t.disponible !== false).length;
    const ocupadosCount = appData.trabajadores.filter(t => tieneAsignacionActiva(t.id) || t.disponible === false).length;
    const selectedCount = selectedWorkers.size;

    return `
        <div class="stats-grid">
            <div class="stat-card"><div class="stat-title">Total Trabajadores</div><div class="stat-value">${appData.trabajadores.length}</div></div>
            <div class="stat-card"><div class="stat-title">Disponibles</div><div class="stat-value">${disponiblesCount}</div></div>
            <div class="stat-card"><div class="stat-title">Ocupados</div><div class="stat-value">${ocupadosCount}</div></div>
        </div>
        <div class="filter-bar">
            <div class="filter-group">
                <div class="filter-buttons">
                    <button class="filter-btn ${currentStatusFilter === 'all' ? 'active' : ''}" onclick="setStatusFilter('all')"><i class="fas fa-list"></i> Todos</button>
                    <button class="filter-btn ${currentStatusFilter === 'available' ? 'active' : ''}" onclick="setStatusFilter('available')"><i class="fas fa-check-circle"></i> Disponibles</button>
                    <button class="filter-btn ${currentStatusFilter === 'occupied' ? 'active' : ''}" onclick="setStatusFilter('occupied')"><i class="fas fa-clock"></i> No Disponibles</button>
                </div>
                <div class="filter-buttons">
                    <button class="filter-btn ${currentGenderFilter === 'all' ? 'active' : ''}" onclick="setGenderFilter('all')"><i class="fas fa-venus-mars"></i> Todos</button>
                    <button class="filter-btn ${currentGenderFilter === 'male' ? 'active' : ''}" onclick="setGenderFilter('male')"><i class="fas fa-mars"></i> Hombres</button>
                    <button class="filter-btn ${currentGenderFilter === 'female' ? 'active' : ''}" onclick="setGenderFilter('female')"><i class="fas fa-venus"></i> Mujeres</button>
                </div>
            </div>
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="searchPersonalInput" placeholder="Buscar por nombre, cédula o rol..." value="${searchPersonal}">
            </div>
        </div>
        ${selectedCount > 0 ? `
        <div class="selection-toolbar">
            <div class="selection-info"><i class="fas fa-check-square"></i> ${selectedCount} trabajador(es) seleccionado(s)</div>
            <div class="selection-actions">
                <button class="btn btn-primary" onclick="asignarMultiplesTrabajadores()"><i class="fas fa-tasks"></i> Asignar a Centro</button>
                <button class="btn btn-secondary" onclick="clearSelection()"><i class="fas fa-times"></i> Limpiar Selección</button>
            </div>
        </div>` : ''}
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th class="checkbox-col"><input type="checkbox" onclick="selectAllVisible()" id="selectAllCheckbox"></th>
                        <th style="text-align: left;">ID</th><th style="text-align: left;">Nombre Completo</th><th style="text-align: left;">Rol</th><th style="text-align: left;">Sexo</th><th style="text-align: left;">Cédula</th><th style="text-align: left;">Turno</th><th style="text-align: left;">Lugar</th><th style="text-align: left;">Estado</th><th style="text-align: left;">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map(t => {
                        const ocupado = tieneAsignacionActiva(t.id) || t.disponible === false;
                        const isSelected = selectedWorkers.has(t.id);
                        return `
                            <tr class="${isSelected ? 'selected' : ''}">
                                <td class="checkbox-col"><input type="checkbox" ${isSelected ? 'checked' : ''} ${ocupado ? 'disabled' : ''} onclick="toggleWorkerSelection(${t.id})"></td>
                                <td style="text-align: left;">${t.id}</td>
                                <td style="text-align: left;">${getNombreCompleto(t)}</td>
                                <td style="text-align: left;">${t.rol}</td>
                                <td style="text-align: left;">${t.sexo === 'Hombre' ? '♂ Hombre' : t.sexo === 'Mujer' ? '♀ Mujer' : '○'}</td>
                                <td style="text-align: left;">${t.cedula}</td>
                                <td style="text-align: left;">${t.turno}</td>
                                <td style="text-align: left;">${t.lugar || '--'}</td>
                                <td style="text-align: left;"><span class="status-badge ${ocupado ? 'status-occupied' : 'status-available'}">${ocupado ? 'Ocupado' : 'Disponible'}</span></td>
                                <td class="action-buttons">
                                    <button class="btn-icon btn-view" onclick="verTrabajador(${t.id})"><i class="fas fa-eye"></i></button>
                                    ${!ocupado ? `<button class="btn-icon btn-assign" onclick="openAsignarModal(${t.id})"><i class="fas fa-tasks"></i></button>` : ''}
                                </td>
                            </tr>
                        `;
                    }).join('')}
                    ${filtered.length === 0 ? '<tr><td colspan="10" style="text-align: center;">No se encontraron trabajadores</td>' : ''}
                </tbody>
            </table>
        </div>`;
}

function verTrabajador(id) {
    const t = appData.trabajadores.find(w => w.id === id);
    Swal.fire({
        title: `<i class="fas fa-id-card"></i> Perfil - ${getNombreCompleto(t)}`,
        html: `<div style="text-align: left;">
            <p><strong>ID:</strong> ${t.id}</p>
            <p><strong>Rol:</strong> ${t.rol}</p>
            <p><strong>Cédula:</strong> ${t.cedula}</p>
            <p><strong>Teléfono:</strong> ${t.celular}</p>
            <p><strong>Dirección:</strong> ${t.direccion}</p>
            <p><strong>Turno:</strong> ${t.turno}</p>
            <p><strong>Lugar Actual:</strong> ${t.lugar || 'No asignado'}</p>
        </div>`,
        confirmButtonColor: "#3b82f6"
    });
}

// ============================================
// ASIGNAR MODAL
// ============================================
function openAsignarModal(workerId, preselectedCentro = "") {
    currentAssignWorkerId = workerId;
    const worker = appData.trabajadores.find(t => t.id === workerId);

    Swal.fire({
        title: `<i class="fas fa-plus"></i> Asignar nuevo servicio`,
        html: `
            <div style="text-align: left;">
                <p style="font-size: 11px; color: var(--text-secondary); margin-bottom: 15px;">${getNombreCompleto(worker)} · ID ${worker.id}</p>
                <div style="background: var(--bg-secondary); padding: 15px; border-radius: 8px; margin-bottom: 15px;">
                    <label style="font-weight: bold; color: var(--accent);"><i class="fas fa-map-marker-alt"></i> Centro de trabajo</label>
                    <input type="text" id="assignCentro" list="lista-centros-trabajo" value="${preselectedCentro}" class="swal2-input" placeholder="Escriba para buscar el lugar..." style="width: 100%; margin-top: 10px; background: var(--bg-primary); color: var(--text-primary);">
                    <div id="contenedor-mapa-asig" style="display: ${preselectedCentro ? 'block' : 'none'}; border-radius: 8px; margin-top: 15px; overflow: hidden; border: 2px solid var(--border);">
                        <div style="background: var(--bg-secondary); padding: 10px; display: flex; justify-content: space-between; font-size: 12px; font-weight: bold;">
                            <span>Distancia: <span id="asig-km" style="color: var(--accent);">0.0</span> km</span>
                            <span>Tiempo: <span id="asig-tiempo" style="color: var(--accent);">0 min</span></span>
                            <span id="asig-badge" style="padding: 2px 8px; border-radius: 12px; background: var(--border);">ESTADO</span>
                        </div>
                        <div id="mapa-asignacion-inline" style="height: 180px; width: 100%;"></div>
                    </div>
                </div>
                <div style="background: var(--bg-secondary); padding: 15px; border-radius: 8px;">
                    <label><i class="fas fa-clipboard-list"></i> Datos del servicio</label>
                    <div class="form-group" style="margin-top: 10px;">
                        <label>Dirección de destino</label>
                        <input id="assignDireccion" class="swal2-input" style="width: 100%; background: var(--bg-primary); color: var(--text-primary);" placeholder="Ej: Pasillo 4...">
                    </div>
                    <div style="display: flex; gap: 10px;">
                        <div class="form-group" style="flex: 1;">
                            <label>Turno</label>
                            <select id="assignTurno" class="swal2-select" style="width: 100%; background: var(--bg-primary); color: var(--text-primary);">
                                <option value="Mañana">Mañana (08:00 - 17:00)</option>
                                <option value="Tarde">Tarde (14:00 - 22:00)</option>
                                <option value="Noche">Noche (22:00 - 06:00)</option>
                            </select>
                        </div>
                        <div class="form-group" style="flex: 1;">
                            <label>Días a cubrir</label>
                            <input id="assignDias" class="swal2-input" value="1" type="number" min="1" style="width: 100%; background: var(--bg-primary); color: var(--text-primary);">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Novedad a cubrir</label>
                        <select id="assignNovedad" class="swal2-select" style="width: 100%; background: var(--bg-primary); color: var(--text-primary);">
                            <option value="INCAPACIDAD GENERAL">INCAPACIDAD GENERAL</option>
                            <option value="VACACIONES">VACACIONES</option>
                            <option value="ACCIDENTE DE TRABAJO">ACCIDENTE DE TRABAJO</option>
                            <option value="LICENCIA DE MATERNIDAD">LICENCIA DE MATERNIDAD</option>
                            <option value="PERMISO NO REMUNERADO">PERMISO NO REMUNERADO</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Número de WhatsApp (opcional)</label>
                        <input id="assignWhatsapp" class="swal2-input" placeholder="Ej: 3001234567" value="${worker.celular || ''}" style="width: 100%; background: var(--bg-primary); color: var(--text-primary);">
                    </div>
                    <div class="form-group">
                        <label>Observaciones</label>
                        <textarea id="assignObs" class="swal2-textarea" rows="2" placeholder="Escribe alguna observación aquí..." style="background: var(--bg-primary); color: var(--text-primary);"></textarea>
                    </div>
                </div>
            </div>
        `,
        width: "600px",
        showCancelButton: true,
        confirmButtonColor: "#10b981",
        cancelButtonColor: "#64748b",
        confirmButtonText: "<i class='fas fa-check'></i> ASIGNAR SERVICIO",
        cancelButtonText: "<i class='fas fa-times'></i> Cancelar",
        didOpen: () => {
            if (preselectedCentro) setTimeout(() => actualizarMapaAsignacion(workerId), 200);
            const inputCentro = document.getElementById("assignCentro");
            if (inputCentro) {
                inputCentro.addEventListener("input", () => actualizarMapaAsignacion(workerId));
            }
        },
        preConfirm: () => {
            const centro = document.getElementById("assignCentro").value;
            const direccion = document.getElementById("assignDireccion").value;
            if (!centro || !direccion) {
                Swal.showValidationMessage("Complete el Centro y la Dirección");
                return false;
            }
            return {
                centro: centro,
                direccion: direccion,
                turno: document.getElementById("assignTurno").value,
                novedad: document.getElementById("assignNovedad").value,
                dias: parseInt(document.getElementById("assignDias").value),
                observaciones: document.getElementById("assignObs").value,
                whatsapp: document.getElementById("assignWhatsapp").value
            };
        }
    }).then((result) => {
        if (result.isConfirmed) {
            const { centro, direccion, turno, novedad, dias, observaciones, whatsapp } = result.value;
            const horarioMap = { "Mañana": "08:00 - 17:00", "Tarde": "14:00 - 22:00", "Noche": "22:00 - 06:00" };
            
            const nuevaAsignacion = {
                id: Date.now(),
                trabajador_id: worker.id,
                trabajador_nombre: getNombreCompleto(worker),
                centro: centro,
                direccion: direccion,
                horario: `${turno} (${horarioMap[turno]})`,
                novedad: novedad,
                dias: dias,
                observaciones: observaciones,
                fecha: new Date().toLocaleString(),
                whatsapp: whatsapp || worker.celular
            };
            
            appData.asignaciones.push(nuevaAsignacion);
            saveData();
            
            const numeroWhatsApp = whatsapp || worker.celular;
            if (numeroWhatsApp) {
                const mensaje = `📋 *NUEVA ASIGNACIÓN DE SERVICIO*\n\n` +
                    `👤 *Trabajador:* ${getNombreCompleto(worker)}\n` +
                    `🏢 *Centro de Trabajo:* ${centro}\n` +
                    `📍 *Dirección:* ${direccion}\n` +
                    `⏰ *Horario:* ${turno} (${horarioMap[turno]})\n` +
                    `📝 *Novedad:* ${novedad}\n` +
                    `📅 *Días:* ${dias} día(s)\n` +
                    `💬 *Observaciones:* ${observaciones || "Sin observaciones"}\n\n` +
                    `_Por favor responda este mensaje para CONFIRMAR o RECHAZAR esta asignación._`;
                
                enviarMensajeWhatsApp(numeroWhatsApp, mensaje);
            }
            
            showToast("Servicio asignado correctamente");
            renderCurrentPage();
        }
    });
}

function actualizarMapaAsignacion(workerId) {
    const val = document.getElementById('assignCentro').value;
    const contenedor = document.getElementById('contenedor-mapa-asig');
    const destino = lugaresConCoords.find(l => l.nombre === val);

    if (!destino) {
        if (contenedor) contenedor.style.display = 'none';
        return;
    }
    if (contenedor) contenedor.style.display = 'block';

    const worker = appData.trabajadores.find(w => w.id === workerId);
    const [latCasa, lngCasa] = getCoordenadasCasa(worker.id);

    if (!mapaAsignacion) {
        mapaAsignacion = L.map('mapa-asignacion-inline').setView([latCasa, lngCasa], 11);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(mapaAsignacion);
    }

    mapaAsignacion.eachLayer((layer) => {
        if (!!layer.toGeoJSON) mapaAsignacion.removeLayer(layer);
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(mapaAsignacion);

    const casaIcon = L.divIcon({ html: '🏠', iconSize: [20, 20], iconAnchor: [10, 10] });
    L.marker([latCasa, lngCasa], { icon: casaIcon }).addTo(mapaAsignacion);
    L.circleMarker([destino.lat, destino.lng], { radius: 5, color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.8 }).addTo(mapaAsignacion);

    const puntoA = L.latLng(latCasa, lngCasa);
    const puntoB = L.latLng(destino.lat, destino.lng);

    if (rutaAsignacion) mapaAsignacion.removeLayer(rutaAsignacion);
    rutaAsignacion = L.polyline([puntoA, puntoB], { color: '#1e293b', weight: 3, dashArray: '6, 6' }).addTo(mapaAsignacion);
    mapaAsignacion.fitBounds(rutaAsignacion.getBounds(), { padding: [20, 20] });
    setTimeout(() => { mapaAsignacion.invalidateSize(); }, 100);

    const km = (puntoA.distanceTo(puntoB) / 1000).toFixed(1);
    document.getElementById('asig-km').innerText = km;
    let velocidadPromedio = km > 30 ? 60 : 25;
    const minutos = Math.round((km / velocidadPromedio) * 60);
    document.getElementById('asig-tiempo').innerText = minutos >= 60 ? `${Math.floor(minutos/60)}h ${minutos%60}m` : `${minutos} min`;

    const badge = document.getElementById('asig-badge');
    if (km <= 10) {
        badge.innerText = "ÓPTIMA";
        badge.style.color = "#15803d";
    } else if (km <= 18) {
        badge.innerText = "ACEPTABLE";
        badge.style.color = "#b45309";
    } else {
        badge.innerText = "MUY LEJOS";
        badge.style.color = "#b91c1c";
    }
}

// ============================================
// PERFIL DE TRABAJADORES
// ============================================
function renderPerfilPage() {
    return `
        <div class="filter-bar">
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="searchPerfil" placeholder="Buscar trabajador por nombre o cédula..." value="${searchPerfil}">
            </div>
        </div>
        <div class="table-container" id="perfilTable">${renderPerfilTable(searchPerfil)}</div>
    `;
}

function renderPerfilTable(filter = "") {
    let filtered = appData.trabajadores.filter(t =>
        getNombreCompleto(t).toLowerCase().includes(filter.toLowerCase()) ||
        t.cedula?.includes(filter)
    );
    filtered = sortTrabajadores(filtered);
    return `
        <table>
            <thead>
                <tr><th style="text-align: left;">ID</th><th style="text-align: left;">Nombre Completo</th><th style="text-align: left;">Rol</th><th style="text-align: left;">Sexo</th><th style="text-align: left;">Cédula</th><th style="text-align: left;">Teléfono</th><th style="text-align: left;">Turno</th><th style="text-align: left;">Lugar</th><th style="text-align: left;">Acciones</th></tr>
            </thead>
            <tbody>
                ${filtered.map(t => `
                    <tr>
                        <td style="text-align: left;">${t.id}</td>
                        <td style="text-align: left;">${getNombreCompleto(t)}</td>
                        <td style="text-align: left;">${t.rol}</td>
                        <td style="text-align: left;">${t.sexo === 'Hombre' ? '♂' : t.sexo === 'Mujer' ? '♀' : '○'}</td>
                        <td style="text-align: left;">${t.cedula}</td>
                        <td style="text-align: left;">${t.celular}</td>
                        <td style="text-align: left;">${t.turno}</td>
                        <td style="text-align: left;">${t.lugar || '--'}</td>
                        <td class="action-buttons">
                            <button class="btn-icon btn-fullprofile" onclick="verPerfilCompleto(${t.id})"><i class="fas fa-map-marked-alt"></i> Ver Mapa y Perfil</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function verPerfilCompleto(id) {
    const t = appData.trabajadores.find(w => w.id === id);
    const asignacionesTrabajador = appData.asignaciones.filter(a => a.trabajador_id === id);
    const cambiosLugar = appData.historialLugares.filter(h => h.trabajador_id === id);
    const fotoHtml = t.foto ? `<img src="${t.foto}" class="profile-img" alt="Foto">` : `<div class="profile-img-placeholder"><i class="fas fa-user-circle"></i></div>`;
    const fechaNacimiento = t.fecha_nacimiento || "No registrada";

    Swal.fire({
        title: `<i class="fas fa-user-circle"></i> Perfil Inteligente - ${getNombreCompleto(t)}`,
        html: `
            <div style="text-align: center; max-height: 650px; overflow-y: auto;">
                <div class="profile-img-container">${fotoHtml}</div>
                <div style="background: var(--accent); color: white; padding: 10px; border-radius: 8px; margin-bottom: 15px;">
                    <strong>ID:</strong> ${t.id} | <strong>Rol:</strong> ${t.rol}
                </div>
                <div class="info-grid" style="text-align: left; display: grid; grid-template-columns: repeat(2,1fr); gap: 12px;">
                    <div class="info-item"><div class="info-label">NOMBRE COMPLETO</div><div class="info-value" style="color: var(--text-primary);">${getNombreCompleto(t)}</div></div>
                    <div class="info-item"><div class="info-label">FECHA NACIMIENTO</div><div class="info-value" style="color: var(--text-primary);">${fechaNacimiento}</div></div>
                    <div class="info-item"><div class="info-label">CÉDULA</div><div class="info-value" style="color: var(--text-primary);">${t.cedula}</div></div>
                    <div class="info-item"><div class="info-label">TELÉFONO</div><div class="info-value" style="color: var(--text-primary);">${t.celular}</div></div>
                    <div class="info-item"><div class="info-label">CORREO</div><div class="info-value" style="color: var(--text-primary);">${t.correo || "No registrado"}</div></div>
                    <div class="info-item"><div class="info-label">SEXO</div><div class="info-value" style="color: var(--text-primary);">${t.sexo}</div></div>
                    <div class="info-item" style="grid-column: span 2;"><div class="info-label">CASA (RESIDENCIA)</div><div class="info-value" style="color: var(--text-primary);">${t.direccion}</div></div>
                    <div class="info-item"><div class="info-label">TURNO HABITUAL</div><div class="info-value" style="color: var(--text-primary);">${t.turno}</div></div>
                    <div class="info-item"><div class="info-label">LUGAR ACTUAL</div><div class="info-value" style="color: var(--text-primary);">${t.lugar || "No asignado"}</div></div>
                </div>
                <hr style="margin: 15px 0;">
                <h4 style="text-align: left; margin: 15px 0; color: var(--text-primary);"><i class="fas fa-satellite-dish"></i> Radar Logístico</h4>
                <div style="margin-bottom: 15px; text-align: left;">
                    <label style="font-size: 11px; font-weight: bold; color: var(--text-primary);">SIMULAR RUTA A:</label>
                    <input type="text" id="mapSelectLugar" list="lista-centros-trabajo" placeholder="Escribe para buscar centro de trabajo..."
                        onchange="seleccionarLugarPerfil(${id})" style="width: 100%; padding: 10px; border-radius: 8px; border: 2px solid var(--border); background: var(--bg-primary); color: var(--text-primary);">
                </div>
                <div style="display: flex; justify-content: space-between; background: var(--bg-secondary); padding: 15px; border-radius: 12px; margin-bottom: 15px;">
                    <div><p style="font-size: 10px; font-weight: bold; color: var(--text-primary);">DISTANCIA / TIEMPO</p><p style="font-size: 20px; font-weight: 900; color: var(--text-primary);"><span id="txt-km">0.0</span> km <span style="font-size:14px;" id="txt-tiempo">(0 min)</span></p></div>
                    <div><div id="badge-estado" style="padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: bold; background: var(--border); color: var(--text-primary);">ESPERANDO</div></div>
                </div>
                <button id="btnAsignarPerfil" class="btn btn-primary" style="width:100%; margin-bottom:15px; display:none;" onclick="abrirAsignacionDesdePerfil(${id})">
                    <i class="fas fa-bolt"></i> Asignar a este Centro
                </button>
                <div style="border-radius: 12px; overflow: hidden; border: 3px solid var(--border);">
                    <div id="mapa-perfil-dinamico" style="height: 300px; width: 100%;"></div>
                </div>
                <hr style="margin-top: 20px;">
                <h4 style="text-align: left; margin: 15px 0; color: var(--text-primary);"><i class="fas fa-tasks"></i> Historial de Asignaciones</h4>
                ${asignacionesTrabajador.length > 0 ? `<div class="timeline">${asignacionesTrabajador.map(a => `<div class="timeline-item" style="color: var(--text-primary);"><div class="timeline-date" style="color: var(--text-secondary);">${a.fecha}</div><div class="timeline-title" style="color: var(--text-primary);">${a.centro}</div><div class="timeline-desc" style="color: var(--text-secondary);">${a.horario} | ${a.novedad} | ${a.dias} días</div><button class="btn-icon btn-delete" style="margin-top: 5px;" onclick="finalizarAsignacion(${a.id}, ${id})"><i class="fas fa-check-circle"></i> Finalizar</button></div>`).join('')}</div>` : '<p style="text-align: center; color: var(--text-secondary);">Sin asignaciones registradas</p>'}
                <hr>
                <h4 style="text-align: left; margin: 15px 0; color: var(--text-primary);"><i class="fas fa-map-marker-alt"></i> Historial de Lugares</h4>
                ${cambiosLugar.length > 0 ? `<div class="timeline">${cambiosLugar.map(c => `<div class="timeline-item" style="color: var(--text-primary);"><div class="timeline-date" style="color: var(--text-secondary);">${c.fecha}</div><div class="timeline-title" style="color: var(--text-primary);">${c.de} → ${c.a}</div><div class="timeline-desc" style="color: var(--text-secondary);">Motivo: ${c.motivo}</div></div>`).join('')}</div>` : '<p style="text-align: center; color: var(--text-secondary);">Sin cambios de lugar registrados</p>'}
                <div class="form-group" style="margin-top: 20px; text-align: left;">
                    <label style="color: var(--text-primary);"><i class="fas fa-camera"></i> Cambiar Foto</label>
                    <input type="file" id="fotoUpload" accept="image/*" onchange="cambiarFoto(${t.id})" style="background: var(--bg-primary); color: var(--text-primary);">
                </div>
            </div>
        `,
        width: "800px",
        confirmButtonColor: "#3b82f6",
        confirmButtonText: "Cerrar Panel",
        didOpen: () => { setTimeout(() => initMapForProfile(id), 100); }
    });
}

function cambiarFoto(id) {
    const file = document.getElementById("fotoUpload")?.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const trabajador = appData.trabajadores.find(t => t.id === id);
            if (trabajador) {
                trabajador.foto = e.target.result;
                saveData();
                showToast("Foto actualizada");
                verPerfilCompleto(id);
            }
        };
        reader.readAsDataURL(file);
    }
}

function initMapForProfile(workerId) {
    const worker = appData.trabajadores.find(w => w.id === workerId);
    const [latCasa, lngCasa] = getCoordenadasCasa(worker.id);
    if (mapaActual) mapaActual.remove();
    mapaActual = L.map('mapa-perfil-dinamico').setView([latCasa, lngCasa], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(mapaActual);
    const casaIcon = L.divIcon({ html: '🏠', iconSize: [30, 30], iconAnchor: [15, 15] });
    L.marker([latCasa, lngCasa], { icon: casaIcon }).addTo(mapaActual).bindPopup(`<b>Residencia:</b><br>${worker.direccion}`);
    L.circle([latCasa, lngCasa], { color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.1, radius: 10000 }).addTo(mapaActual);
}

function seleccionarLugarPerfil(workerId) {
    const val = document.getElementById('mapSelectLugar').value;
    const lugarDestino = lugaresConCoords.find(l => l.nombre === val);
    if (!lugarDestino) {
        document.getElementById('btnAsignarPerfil').style.display = 'none';
        return;
    }

    const worker = appData.trabajadores.find(w => w.id === workerId);
    const [latCasa, lngCasa] = getCoordenadasCasa(worker.id);
    const puntoA = L.latLng(latCasa, lngCasa);
    const puntoB = L.latLng(lugarDestino.lat, lugarDestino.lng);

    const km = (puntoA.distanceTo(puntoB) / 1000).toFixed(1);
    if (rutaActual) mapaActual.removeLayer(rutaActual);
    rutaActual = L.polyline([puntoA, puntoB], { color: '#1e293b', weight: 4, dashArray: '8, 8' }).addTo(mapaActual);
    mapaActual.fitBounds(rutaActual.getBounds(), { padding: [40, 40] });

    L.circleMarker([lugarDestino.lat, lugarDestino.lng], { radius: 6, color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.8 }).addTo(mapaActual).bindPopup(`<b>🏢 ${lugarDestino.nombre}</b>`).openPopup();

    document.getElementById('txt-km').innerText = km;
    let velocidadPromedio = km > 30 ? 60 : 25;
    const minutos = Math.round((km / velocidadPromedio) * 60);
    document.getElementById('txt-tiempo').innerText = minutos >= 60 ? `(${Math.floor(minutos/60)}h ${minutos%60}m)` : `(${minutos} min)`;

    const badge = document.getElementById('badge-estado');
    if (km <= 10) {
        badge.innerText = "ÓPTIMA";
        badge.style.background = "#d1fae5";
        badge.style.color = "#15803d";
    } else if (km <= 18) {
        badge.innerText = "ACEPTABLE";
        badge.style.background = "#fef3c7";
        badge.style.color = "#b45309";
    } else {
        badge.innerText = "MUY LEJOS";
        badge.style.background = "#fee2e2";
        badge.style.color = "#b91c1c";
    }

    document.getElementById('btnAsignarPerfil').style.display = 'block';
}

function abrirAsignacionDesdePerfil(workerId) {
    const centro = document.getElementById('mapSelectLugar').value;
    Swal.close();
    setTimeout(() => { openAsignarModal(workerId, centro); }, 300);
}

// ============================================
// AÑADIR LUGAR
// ============================================
function renderAddLugarPage() {
    let filteredLugares = appData.lugares;
    if (searchLugares) {
        filteredLugares = filteredLugares.filter(l => l.toLowerCase().includes(searchLugares.toLowerCase()));
    }
    return `
        <div class="stat-card">
            <h3 style="margin-bottom: 20px; text-align: left;"><i class="fas fa-map-marker-alt"></i> Agregar Nuevo Lugar</h3>
            <div class="form-group" style="text-align: left;">
                <label style="text-align: left; display: block;">Nombre del Lugar</label>
                <input type="text" id="nuevoLugar" placeholder="Ej: Oficina Central" style="text-align: left;">
            </div>
            <button class="btn btn-primary" onclick="agregarLugar()"><i class="fas fa-save"></i> Guardar Lugar</button>
            <h3 style="margin-top: 30px; margin-bottom: 15px; text-align: left;">Lugares Registrados</h3>
            <div class="search-box" style="margin-bottom: 15px;">
                <i class="fas fa-search"></i>
                <input type="text" id="searchLugaresInput" placeholder="Buscar lugar..." value="${searchLugares}" style="text-align: left;">
            </div>
            <div id="listaLugares" style="text-align: left;">
                ${filteredLugares.map(l => `
                    <div style="padding: 10px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; text-align: left;">
                        <span style="text-align: left;"><i class="fas fa-location-dot"></i> ${l}</span>
                        <button class="btn-icon btn-delete" onclick="eliminarLugar('${l.replace(/'/g, "\\'")}')"><i class="fas fa-trash"></i></button>
                    </div>
                `).join('')}
                ${filteredLugares.length === 0 ? '<p style="text-align: center; padding: 20px;">No se encontraron lugares</p>' : ''}
            </div>
        </div>
    `;
}

function agregarLugar() {
    const lugar = document.getElementById("nuevoLugar").value.trim();
    if (!lugar) {
        Swal.fire("Error", "Ingrese el nombre del lugar", "error");
        return;
    }
    if (appData.lugares.includes(lugar)) {
        Swal.fire("Error", "El lugar ya existe", "error");
        return;
    }
    appData.lugares.push(lugar);
    saveData();
    showToast("Lugar agregado");
    document.getElementById("nuevoLugar").value = "";
    renderCurrentPage();
}

function eliminarLugar(lugar) {
    Swal.fire({
        title: "¿Eliminar lugar?",
        text: `¿Eliminar "${lugar}"?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        confirmButtonText: "Eliminar"
    }).then((result) => {
        if (result.isConfirmed) {
            appData.lugares = appData.lugares.filter(l => l !== lugar);
            saveData();
            showToast("Lugar eliminado");
            renderCurrentPage();
        }
    });
}

// ============================================
// CAMBIAR LUGAR
// ============================================
function renderCambiarLugarPage() {
    cl_selectedWorker = null;
    cl_selectedPlace = null;
    cl_selectedMotive = null;
    cl_workerSearch = "";
    cl_placeSearch = "";
    return `<div id="cambiarLugarContent">${buildCambiarLugarHTML()}</div>`;
}

function buildCambiarLugarHTML() {
    let workers = appData.trabajadores.filter(t => getNombreCompleto(t).toLowerCase().includes(cl_workerSearch.toLowerCase()));
    let places = appData.lugares.filter(l => l.toLowerCase().includes(cl_placeSearch.toLowerCase()));
    workers = sortTrabajadores(workers);
    places.sort((a, b) => a.localeCompare(b, 'es'));

    return `
        <div class="cl-container">
            <div style="background: var(--accent); padding: 15px; border-radius: 8px; color: white;">
                <h3><i class="fas fa-exchange-alt"></i> Cambiar lugar de trabajo</h3>
                <p style="font-size: 12px; margin-top: 5px; opacity: 0.9;">Selecciona al trabajador, el nuevo lugar y el motivo del cambio.</p>
            </div>
            <div class="cl-row" style="display: flex; gap: 20px; flex-wrap: wrap;">
                <div class="cl-col" style="flex: 1; min-width: 300px; background: var(--card-bg); border: 1px solid var(--border); border-radius: 8px; padding: 15px; display: flex; flex-direction: column; max-height: 400px;">
                    <h4 style="margin-bottom: 10px; font-size: 14px; color: var(--text-primary); text-align: left;">Trabajador</h4>
                    <input type="text" class="cl-search" style="width: 100%; padding: 10px; margin-bottom: 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-primary); color: var(--text-primary); text-align: left;" placeholder="Buscar trabajador..." value="${cl_workerSearch}" onkeyup="cl_updateWorkerSearch(this.value)">
                    <div class="cl-list" style="overflow-y: auto; flex: 1;">
                        ${workers.map(t => `
                            <div class="cl-item ${cl_selectedWorker === t.id ? 'active' : ''}" style="padding: 12px; border-radius: 6px; border: 1px solid var(--border); cursor: pointer; background: ${cl_selectedWorker === t.id ? 'var(--accent)' : 'var(--bg-primary)'}; color: ${cl_selectedWorker === t.id ? 'white' : 'var(--text-primary)'}; text-align: left;" onclick="cl_selectWorker(${t.id})">
                                <strong>${t.id}. ${getNombreCompleto(t)}</strong>
                                <div style="font-size: 11px; margin-top: 4px; color: ${cl_selectedWorker === t.id ? 'rgba(255,255,255,0.8)' : 'var(--text-secondary)'};">📍 Actual: ${t.lugar || 'SIN ESTABLECER'}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                <div class="cl-col" style="flex: 1; min-width: 300px; background: var(--card-bg); border: 1px solid var(--border); border-radius: 8px; padding: 15px; display: flex; flex-direction: column; max-height: 400px;">
                    <h4 style="margin-bottom: 10px; font-size: 14px; color: var(--text-primary); text-align: left;">Nuevo lugar</h4>
                    <input type="text" class="cl-search" style="width: 100%; padding: 10px; margin-bottom: 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-primary); color: var(--text-primary); text-align: left;" placeholder="Buscar lugar..." value="${cl_placeSearch}" onkeyup="cl_updatePlaceSearch(this.value)">
                    <div class="cl-list" style="overflow-y: auto; flex: 1;">
                        ${places.map(l => `
                            <div class="cl-item ${cl_selectedPlace === l ? 'active' : ''}" style="padding: 12px; border-radius: 6px; border: 1px solid var(--border); cursor: pointer; background: ${cl_selectedPlace === l ? 'var(--accent)' : 'var(--bg-primary)'}; color: ${cl_selectedPlace === l ? 'white' : 'var(--text-primary)'}; text-align: left;" onclick="cl_selectPlace('${l.replace(/'/g, "\\'")}')">
                                🏢 ${l}
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
            <div>
                <h4 style="margin-bottom: 10px; font-size: 14px; color: var(--text-primary); text-align: left;">Motivo del cambio</h4>
                <div class="cl-motives" style="display: flex; flex-wrap: wrap; gap: 10px; background: var(--card-bg); border: 1px solid var(--border); border-radius: 8px; padding: 15px;">
                    ${MOTIVOS_CAMBIO.map(m => `
                        <div class="cl-motive-btn ${cl_selectedMotive === m ? 'active' : ''}" style="padding: 10px 15px; border-radius: 6px; border: 1px solid var(--border); background: ${cl_selectedMotive === m ? 'var(--accent)' : 'var(--bg-primary)'}; color: ${cl_selectedMotive === m ? 'white' : 'var(--text-secondary)'}; cursor: pointer; font-size: 12px; font-weight: 600; text-align: center;" onclick="cl_selectMotive('${m}')">${m}</div>
                    `).join('')}
                </div>
            </div>
            <button class="btn btn-primary" style="width: 200px; padding: 12px; margin-top: 20px;" onclick="cl_confirmarCambio()"><i class="fas fa-check"></i> Confirmar cambio</button>
        </div>
    `;
}

function cl_updateWorkerSearch(val) {
    cl_workerSearch = val;
    const container = document.getElementById("cambiarLugarContent");
    if (container) container.innerHTML = buildCambiarLugarHTML();
}

function cl_updatePlaceSearch(val) {
    cl_placeSearch = val;
    const container = document.getElementById("cambiarLugarContent");
    if (container) container.innerHTML = buildCambiarLugarHTML();
}

function cl_selectWorker(id) {
    cl_selectedWorker = id;
    const container = document.getElementById("cambiarLugarContent");
    if (container) container.innerHTML = buildCambiarLugarHTML();
}

function cl_selectPlace(place) {
    cl_selectedPlace = place;
    const container = document.getElementById("cambiarLugarContent");
    if (container) container.innerHTML = buildCambiarLugarHTML();
}

function cl_selectMotive(m) {
    cl_selectedMotive = m;
    const container = document.getElementById("cambiarLugarContent");
    if (container) container.innerHTML = buildCambiarLugarHTML();
}

function cl_confirmarCambio() {
    if (!cl_selectedWorker || !cl_selectedPlace || !cl_selectedMotive) {
        Swal.fire("Error", "Seleccione trabajador, nuevo lugar y motivo", "error");
        return;
    }
    const trabajador = appData.trabajadores.find(t => t.id === cl_selectedWorker);
    const lugarAnterior = trabajador.lugar || "SIN ESTABLECER";

    if (lugarAnterior === cl_selectedPlace) {
        Swal.fire("Aviso", "El trabajador ya está en ese lugar", "info");
        return;
    }

    trabajador.lugar = cl_selectedPlace;
    appData.historial.unshift({
        fecha: new Date().toLocaleString(),
        trabajador: getNombreCompleto(trabajador),
        de: lugarAnterior,
        a: cl_selectedPlace,
        motivo: cl_selectedMotive
    });
    appData.historialLugares.unshift({
        fecha: new Date().toLocaleString(),
        trabajador_id: trabajador.id,
        trabajador: getNombreCompleto(trabajador),
        de: lugarAnterior,
        a: cl_selectedPlace,
        motivo: cl_selectedMotive
    });
    saveData();
    showToast("Lugar cambiado correctamente");

    cl_selectedWorker = null;
    cl_selectedPlace = null;
    cl_selectedMotive = null;
    const container = document.getElementById("cambiarLugarContent");
    if (container) container.innerHTML = buildCambiarLugarHTML();
}

// ============================================
// AÑADIR PERSONAL
// ============================================
function renderAddPersonalPage() {
    return `
        <div class="stat-card">
            <h3 style="margin-bottom: 20px; text-align: left;"><i class="fas fa-user-plus"></i> Agregar Personal Nuevo</h3>
            <form id="formPersonal">
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Primer Nombre *</label>
                    <input type="text" id="primer_nombre" required style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Segundo Nombre</label>
                    <input type="text" id="segundo_nombre" style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Primer Apellido *</label>
                    <input type="text" id="primer_apellido" required style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Segundo Apellido</label>
                    <input type="text" id="segundo_apellido" style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Número de Cédula *</label>
                    <input type="text" id="cedula" required style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Celular *</label>
                    <input type="text" id="celular" required style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Correo Electrónico</label>
                    <input type="email" id="correo" style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Sexo</label>
                    <select id="sexo" style="text-align: left;">
                        <option value="Hombre">Hombre</option>
                        <option value="Mujer">Mujer</option>
                        <option value="No especificado">No especificado</option>
                    </select>
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Dirección de Residencia *</label>
                    <input type="text" id="direccion" required style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Rol</label>
                    <select id="rol" style="text-align: left;">
                        <option value="Operario">Operario</option>
                        <option value="Jefe de Area">Jefe de Área</option>
                        <option value="Programador">Programador</option>
                        <option value="Lider de Jefe">Líder de Jefe</option>
                    </select>
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Turno</label>
                    <select id="turno" style="text-align: left;">
                        <option value="Mañana">Mañana</option>
                        <option value="Tarde">Tarde</option>
                        <option value="Noche">Noche</option>
                    </select>
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Lugar de Trabajo</label>
                    <input type="text" id="lugar" list="lista-centros-trabajo" placeholder="Escriba para buscar el lugar..." style="text-align: left;">
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Foto de Perfil</label>
                    <div class="file-upload-area" style="border: 2px dashed var(--border); border-radius: 8px; padding: 15px; text-align: center; cursor: pointer;" onclick="document.getElementById('fotoInput').click()">
                        <i class="fas fa-cloud-upload-alt" style="font-size: 24px;"></i>
                        <p>Haz clic para subir una foto</p>
                        <input type="file" id="fotoInput" accept="image/*" style="display: none;" onchange="previsualizarFoto(this)">
                    </div>
                    <div id="fotoPreview" style="text-align: center; margin-top: 10px;"></div>
                </div>
                <div class="form-group" style="text-align: left;">
                    <label style="text-align: left; display: block;">Documentos (CV, Certificados, etc.)</label>
                    <div class="file-upload-area" style="border: 2px dashed var(--border); border-radius: 8px; padding: 15px; text-align: center; cursor: pointer;" onclick="document.getElementById('documentosInput').click()">
                        <i class="fas fa-cloud-upload-alt" style="font-size: 24px;"></i>
                        <p>Haz clic para subir documentos</p>
                        <input type="file" id="documentosInput" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" style="display: none;" onchange="agregarDocumentos(this)">
                    </div>
                    <div id="documentosList" class="document-list" style="margin-top: 10px; max-height: 150px; overflow-y: auto; text-align: left;"></div>
                </div>
            </form>
            <button class="btn btn-primary" onclick="agregarPersonalCompleto()"><i class="fas fa-save"></i> Guardar Trabajador</button>
        </div>
    `;
}

function previsualizarFoto(input) {
    const preview = document.getElementById('fotoPreview');
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            tempFoto = e.target.result;
            preview.innerHTML = `<img src="${tempFoto}" style="max-width: 100px; max-height: 100px; border-radius: 8px;"><br><small style="color: var(--success);">✓ Foto seleccionada</small>`;
        };
        reader.readAsDataURL(input.files[0]);
    }
}

function agregarDocumentos(input) {
    if (input.files) {
        for (let file of input.files) {
            const reader = new FileReader();
            reader.onload = function(e) {
                tempDocumentos.push({
                    nombre: file.name,
                    tipo: file.type,
                    size: (file.size / 1024).toFixed(2) + " KB",
                    data: e.target.result
                });
                actualizarListaDocumentos();
            };
            reader.readAsDataURL(file);
        }
    }
}

function actualizarListaDocumentos() {
    const container = document.getElementById('documentosList');
    if (container) {
        container.innerHTML = tempDocumentos.map((doc, idx) => `
            <div class="doc-item" style="display: flex; justify-content: space-between; align-items: center; padding: 5px; border-bottom: 1px solid var(--border); font-size: 12px; text-align: left;">
                <span style="text-align: left;"><i class="fas fa-file"></i> ${doc.nombre} (${doc.size})</span>
                <button class="btn-icon btn-delete" onclick="eliminarDocumento(${idx})" style="padding: 2px 6px;"><i class="fas fa-trash"></i></button>
            </div>
        `).join('');
        if (tempDocumentos.length === 0) container.innerHTML = '<p style="color: var(--text-muted); font-size: 12px; text-align: left;">No hay documentos subidos</p>';
    }
}

function eliminarDocumento(idx) {
    tempDocumentos.splice(idx, 1);
    actualizarListaDocumentos();
}

function agregarPersonalCompleto() {
    const primer_nombre = document.getElementById("primer_nombre").value;
    const primer_apellido = document.getElementById("primer_apellido").value;
    const cedula = document.getElementById("cedula").value;
    const celular = document.getElementById("celular").value;
    const direccion = document.getElementById("direccion").value;

    if (!primer_nombre || !primer_apellido || !cedula || !celular || !direccion) {
        Swal.fire("Error", "Faltan datos obligatorios (*)", "error");
        return;
    }
    if (appData.trabajadores.some(t => t.cedula === cedula)) {
        Swal.fire("Error", "Cédula ya existe", "error");
        return;
    }

    const nuevoTrabajador = {
        id: Date.now(),
        primer_nombre: primer_nombre,
        segundo_nombre: document.getElementById("segundo_nombre").value || "",
        primer_apellido: primer_apellido,
        segundo_apellido: document.getElementById("segundo_apellido").value || "",
        nombre: primer_nombre,
        apellido: primer_apellido,
        cedula: cedula,
        celular: celular,
        correo: document.getElementById("correo").value,
        sexo: document.getElementById("sexo").value,
        rol: document.getElementById("rol").value,
        direccion: direccion,
        fecha_nacimiento: "",
        turno: document.getElementById("turno").value,
        lugar: document.getElementById("lugar").value,
        disponible: true,
        foto: tempFoto || null,
        documentos: [...tempDocumentos]
    };

    appData.trabajadores.push(nuevoTrabajador);
    saveData();
    showToast("Trabajador agregado correctamente");

    tempFoto = null;
    tempDocumentos = [];
    changePage("perfil");
}

// ============================================
// EDITAR PERSONAL
// ============================================
function renderEditPersonalPage() {
    return `
        <div class="filter-bar">
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="searchEdit" placeholder="Buscar trabajador por nombre o cédula..." value="${searchEdit}">
            </div>
        </div>
        <div class="table-container" id="editTable">${renderEditTable(searchEdit)}</div>
    `;
}

function renderEditTable(filter = "") {
    let filtered = appData.trabajadores.filter(t =>
        getNombreCompleto(t).toLowerCase().includes(filter.toLowerCase()) ||
        t.cedula?.includes(filter)
    );
    filtered = sortTrabajadores(filtered);
    return `
        <table>
            <thead><tr><th style="text-align: left;">ID</th><th style="text-align: left;">Nombre Completo</th><th style="text-align: left;">Rol</th><th style="text-align: left;">Cédula</th><th style="text-align: left;">Teléfono</th><th style="text-align: left;">Turno</th><th style="text-align: left;">Lugar</th><th style="text-align: left;">Acciones</th></tr></thead>
            <tbody>
                ${filtered.map(t => `
                    <tr>
                        <td style="text-align: left;">${t.id}</td>
                        <td style="text-align: left;">${getNombreCompleto(t)}</td>
                        <td style="text-align: left;">${t.rol}</td>
                        <td style="text-align: left;">${t.cedula}</td>
                        <td style="text-align: left;">${t.celular}</td>
                        <td style="text-align: left;">${t.turno}</td>
                        <td style="text-align: left;">${t.lugar || '--'}</td>
                        <td class="action-buttons">
                            <button class="btn-icon btn-edit" onclick="editarPersonal(${t.id})"><i class="fas fa-edit"></i></button>
                            <button class="btn-icon btn-delete" onclick="eliminarPersonal(${t.id})"><i class="fas fa-trash"></i></button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function editarPersonal(id) {
    const t = appData.trabajadores.find(w => w.id === id);
    Swal.fire({
        title: "Editar Trabajador",
        html: `<div style="text-align: left;">
            <div class="form-group"><label>Primer Nombre</label><input id="editPrimerNombre" class="swal2-input" value="${t.primer_nombre || t.nombre || ''}" style="text-align: left;"></div>
            <div class="form-group"><label>Segundo Nombre</label><input id="editSegundoNombre" class="swal2-input" value="${t.segundo_nombre || ''}" style="text-align: left;"></div>
            <div class="form-group"><label>Primer Apellido</label><input id="editPrimerApellido" class="swal2-input" value="${t.primer_apellido || t.apellido || ''}" style="text-align: left;"></div>
            <div class="form-group"><label>Segundo Apellido</label><input id="editSegundoApellido" class="swal2-input" value="${t.segundo_apellido || ''}" style="text-align: left;"></div>
            <div class="form-group"><label>Cédula</label><input id="editCedula" class="swal2-input" value="${t.cedula}" style="text-align: left;"></div>
            <div class="form-group"><label>Teléfono</label><input id="editCelular" class="swal2-input" value="${t.celular}" style="text-align: left;"></div>
            <div class="form-group"><label>Rol</label><select id="editRol" class="swal2-select" style="text-align: left;">${ROLES_TRABAJADORES.map(r => `<option ${t.rol === r ? 'selected' : ''} value="${r}">${r}</option>`).join('')}</select></div>
            <div class="form-group"><label>Dirección</label><input id="editDireccion" class="swal2-input" value="${t.direccion}" style="text-align: left;"></div>
            <div class="form-group"><label>Turno</label><select id="editTurno" class="swal2-select" style="text-align: left;"><option ${t.turno === 'Mañana' ? 'selected' : ''}>Mañana</option><option ${t.turno === 'Tarde' ? 'selected' : ''}>Tarde</option><option ${t.turno === 'Noche' ? 'selected' : ''}>Noche</option></select></div>
            <div class="form-group"><label>Lugar</label><input id="editLugar" class="swal2-input" list="lista-centros-trabajo" value="${t.lugar || ''}" style="text-align: left;"></div>
        </div>`,
        showCancelButton: true,
        confirmButtonText: "Guardar",
        preConfirm: () => ({
            primer_nombre: document.getElementById("editPrimerNombre").value,
            segundo_nombre: document.getElementById("editSegundoNombre").value,
            primer_apellido: document.getElementById("editPrimerApellido").value,
            segundo_apellido: document.getElementById("editSegundoApellido").value,
            nombre: document.getElementById("editPrimerNombre").value,
            apellido: document.getElementById("editPrimerApellido").value,
            cedula: document.getElementById("editCedula").value,
            celular: document.getElementById("editCelular").value,
            rol: document.getElementById("editRol").value,
            direccion: document.getElementById("editDireccion").value,
            turno: document.getElementById("editTurno").value,
            lugar: document.getElementById("editLugar").value
        })
    }).then((result) => {
        if (result.isConfirmed) {
            Object.assign(t, result.value);
            saveData();
            showToast("Trabajador actualizado");
            renderCurrentPage();
        }
    });
}

function eliminarPersonal(id) {
    Swal.fire({
        title: "¿Eliminar trabajador?",
        text: "No se puede deshacer",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        confirmButtonText: "Eliminar"
    }).then((result) => {
        if (result.isConfirmed) {
            appData.trabajadores = appData.trabajadores.filter(t => t.id !== id);
            appData.asignaciones = appData.asignaciones.filter(a => a.trabajador_id !== id);
            selectedWorkers.delete(id);
            saveData();
            showToast("Trabajador eliminado");
            renderCurrentPage();
        }
    });
}

// ============================================
// ASIGNACIONES
// ============================================
function renderAsignacionesPage() {
    let filteredAsignaciones = [...appData.asignaciones];
    if (searchAsignaciones) {
        filteredAsignaciones = filteredAsignaciones.filter(a =>
            a.trabajador_nombre.toLowerCase().includes(searchAsignaciones.toLowerCase()) ||
            a.centro.toLowerCase().includes(searchAsignaciones.toLowerCase()) ||
            a.novedad.toLowerCase().includes(searchAsignaciones.toLowerCase())
        );
    }
    return `
        <div class="filter-bar">
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="searchAsignacionesInput" placeholder="Buscar por trabajador, centro o novedad..." value="${searchAsignaciones}">
            </div>
        </div>
        <div class="table-container">
            <table>
                <thead><tr><th style="text-align: left;">ID</th><th style="text-align: left;">Trabajador</th><th style="text-align: left;">Centro</th><th style="text-align: left;">Horario</th><th style="text-align: left;">Novedad</th><th style="text-align: left;">Días</th><th style="text-align: left;">Fecha</th><th style="text-align: left;">Acciones</th></tr></thead>
                <tbody>
                    ${filteredAsignaciones.slice().reverse().map(a => `
                        <tr>
                            <td style="text-align: left;">${a.id}</td>
                            <td style="text-align: left;">${a.trabajador_nombre}</td>
                            <td style="text-align: left;">${a.centro}</td>
                            <td style="text-align: left;">${a.horario}</td>
                            <td style="text-align: left;">${a.novedad}</td>
                            <td style="text-align: left;">${a.dias}</td>
                            <td style="text-align: left;">${a.fecha}</td>
                            <td class="action-buttons">
                                <button class="btn-icon btn-success" onclick="finalizarAsignacion(${a.id}, ${a.trabajador_id})" style="background: #10b981;"><i class="fas fa-check-circle"></i></button>
                                <button class="btn-icon btn-delete" onclick="eliminarAsignacion(${a.id})"><i class="fas fa-trash"></i></button>
                            </td>
                        </tr>
                    `).join('')}
                    ${filteredAsignaciones.length === 0 ? '<tr><td colspan="8" style="text-align: center;">No hay asignaciones</td>' : ''}
                </tbody>
            </table>
        </div>
    `;
}

function eliminarAsignacion(id) {
    Swal.fire({
        title: "¿Eliminar asignación?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        confirmButtonText: "Eliminar"
    }).then((result) => {
        if (result.isConfirmed) {
            appData.asignaciones = appData.asignaciones.filter(a => a.id !== id);
            saveData();
            showToast("Asignación eliminada");
            renderCurrentPage();
        }
    });
}

// ============================================
// IMPORTAR/EXPORTAR/HISTORIAL
// ============================================
function renderImportarPage() {
    return `
        <div class="stat-card" style="text-align: center; padding: 40px;">
            <i class="fas fa-file-import" style="font-size: 48px; color: var(--accent); margin-bottom: 20px;"></i>
            <h3 style="margin-bottom: 15px;">Importar Datos desde Excel</h3>
            <p style="margin-bottom: 25px;">Seleccione un archivo Excel con las hojas "Trabajadores" y "Lugares"</p>
            <input type="file" id="excelFile" accept=".xlsx, .xls" style="margin-bottom: 15px;"><br>
            <div style="display: flex; gap: 15px; justify-content: center;">
                <button class="btn btn-primary" onclick="importarExcel()"><i class="fas fa-upload"></i> Importar</button>
                <button class="btn btn-secondary" onclick="descargarPlantilla()"><i class="fas fa-download"></i> Descargar Plantilla</button>
            </div>
        </div>
    `;
}

function descargarPlantilla() {
    const wb = XLSX.utils.book_new();
    
    const plantillaTrabajadores = [
        {
            "Primer Nombre": "Ejemplo",
            "Segundo Nombre": "Antonio",
            "Primer Apellido": "Pérez",
            "Segundo Apellido": "González",
            "Número de Cédula": "12345678",
            "Celular": "3001234567",
            "Correo Electrónico": "ejemplo@correo.com",
            "Sexo": "Hombre",
            "Dirección de Residencia": "Calle 123 #45-67",
            "Rol": "Operario",
            "Turno": "Mañana",
        }
    ];
    
    const plantillaLugares = lugaresConCoords.map(l => ({
        "Nombre del Lugar": l.nombre,
        "Latitud": l.lat,
        "Longitud": l.lng
    }));
    
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(plantillaTrabajadores), "Trabajadores");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(plantillaLugares), "Lugares");
    
    XLSX.writeFile(wb, "plantilla_Gestor-de-Trabajadores.xlsx");
    showToast("Plantilla descargada correctamente");
}

function importarExcel() {
    const file = document.getElementById("excelFile").files[0];
    if (!file) {
        Swal.fire("Error", "Seleccione un archivo", "error");
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        
        let importedCount = 0;
        let errores = [];
        
        if (workbook.SheetNames.includes("Trabajadores")) {
            const sheet = workbook.Sheets["Trabajadores"];
            const rows = XLSX.utils.sheet_to_json(sheet);
            
            if (rows.length === 0) {
                Swal.fire("Error", "La hoja 'Trabajadores' está vacía", "error");
                return;
            }
            
            rows.forEach((row, idx) => {
                let cedula = row["Número de Cédula"] || row["Cédula"] || row["NUMERO DE CEDULA"] || 
                             row["CEDULA"] || row["cedula"] || row["Cedula"] || "";
                cedula = cedula.toString().trim();
                
                if (!cedula) {
                    errores.push(`Fila ${idx + 2}: No se encontró número de cédula`);
                    return;
                }
                
                if (appData.trabajadores.some(t => t.cedula === cedula)) {
                    errores.push(`Fila ${idx + 2}: La cédula ${cedula} ya existe`);
                    return;
                }
                
                let primer_nombre = row["Primer Nombre"] || row["PRIMER NOMBRE"] || 
                                    row["primer_nombre"] || row["Nombre"] || "";
                let segundo_nombre = row["Segundo Nombre"] || row["SEGUNDO NOMBRE"] || 
                                     row["segundo_nombre"] || "";
                let primer_apellido = row["Primer Apellido"] || row["PRIMER APELLIDO"] || 
                                      row["primer_apellido"] || row["Apellido"] || "";
                let segundo_apellido = row["Segundo Apellido"] || row["SEGUNDO APELLIDO"] || 
                                       row["segundo_apellido"] || "";
                let celular = row["Celular"] || row["CELULAR"] || row["Telefono"] || 
                              row["Teléfono"] || row["TELEFONO"] || "";
                celular = celular.toString().trim();
                let correo = row["Correo Electrónico"] || row["Correo"] || row["CORREO"] || 
                             row["Email"] || row["EMAIL"] || "";
                let sexo = row["Sexo"] || row["SEXO"] || "No especificado";
                let direccion = row["Dirección de Residencia"] || row["Dirección"] || 
                                row["DIRECCION"] || row["Direccion"] || "";
                let rol = row["Rol"] || row["ROL"] || "Operario";
                let turno = row["Turno"] || row["TURNO"] || "Mañana";
                let lugar = row["Lugar de Trabajo"] || row["Lugar"] || row["LUGAR"] || "";
                
                if (!primer_nombre) {
                    errores.push(`Fila ${idx + 2}: Falta el Primer Nombre`);
                    return;
                }
                if (!primer_apellido) {
                    errores.push(`Fila ${idx + 2}: Falta el Primer Apellido`);
                    return;
                }
                if (!celular) {
                    errores.push(`Fila ${idx + 2}: Falta el número de Celular`);
                    return;
                }
                if (!direccion) {
                    errores.push(`Fila ${idx + 2}: Falta la Dirección de Residencia`);
                    return;
                }
                
                appData.trabajadores.push({
                    id: Date.now() + importedCount,
                    primer_nombre: primer_nombre,
                    segundo_nombre: segundo_nombre,
                    primer_apellido: primer_apellido,
                    segundo_apellido: segundo_apellido,
                    nombre: primer_nombre,
                    apellido: primer_apellido,
                    cedula: cedula,
                    celular: celular,
                    correo: correo,
                    sexo: sexo,
                    rol: rol,
                    direccion: direccion,
                    fecha_nacimiento: row["Fecha Nacimiento"] || row["FECHA NACIMIENTO"] || "",
                    turno: turno,
                    lugar: lugar,
                    disponible: true,
                    foto: null,
                    documentos: []
                });
                importedCount++;
            });
        } else {
            errores.push("No se encontró la hoja 'Trabajadores'");
        }
        
        if (workbook.SheetNames.includes("Lugares")) {
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets["Lugares"]);
            rows.forEach(row => {
                const nombreLugar = row["Nombre del Lugar"] || row["Lugar"] || row["LUGAR"] || "";
                if (nombreLugar && !appData.lugares.includes(nombreLugar)) {
                    appData.lugares.push(nombreLugar);
                }
            });
        }
        
        saveData();
        
        let mensaje = `✅ Se importaron ${importedCount} trabajadores correctamente.`;
        if (errores.length > 0) {
            mensaje += `\n\n⚠️ Errores (${errores.length}):\n${errores.slice(0, 10).join('\n')}`;
            if (errores.length > 10) mensaje += `\n... y ${errores.length - 10} más`;
            Swal.fire("Importación parcial", mensaje, "warning");
        } else if (importedCount === 0) {
            Swal.fire("Error", "No se pudo importar ningún trabajador. Verifica que las columnas tengan los nombres correctos:\n\n- Primer Nombre\n- Primer Apellido\n- Número de Cédula\n- Celular\n- Dirección de Residencia", "error");
        } else {
            Swal.fire("Éxito", mensaje, "success");
        }
        
        renderCurrentPage();
    };
    reader.readAsArrayBuffer(file);
}

function renderExportarPage() {
    return `
        <div class="stat-card" style="text-align: center; padding: 40px;">
            <i class="fas fa-file-excel" style="font-size: 48px; color: var(--success); margin-bottom: 20px;"></i>
            <h3 style="margin-bottom: 15px;">Exportar Datos a Excel</h3>
            <p style="margin-bottom: 25px;">Exporta todos los datos a un archivo Excel con todas las hojas</p>
            <button class="btn btn-primary" onclick="exportarExcelCompleto()"><i class="fas fa-download"></i> Exportar Datos Completos</button>
        </div>
    `;
}

function exportarExcelCompleto() {
    const wb = XLSX.utils.book_new();
    
    const trabajadoresData = appData.trabajadores.map(t => ({
        "ID": t.id,
        "Primer Nombre": t.primer_nombre || t.nombre || "",
        "Segundo Nombre": t.segundo_nombre || "",
        "Primer Apellido": t.primer_apellido || t.apellido || "",
        "Segundo Apellido": t.segundo_apellido || "",
        "Número de Cédula": t.cedula,
        "Celular": t.celular,
        "Correo Electrónico": t.correo || "",
        "Sexo": t.sexo,
        "Dirección de Residencia": t.direccion,
        "Rol": t.rol,
        "Turno": t.turno,
        "Lugar de Trabajo": t.lugar || "",
        "Disponible": t.disponible ? "Sí" : "No"
    }));
    
    const asignacionesData = appData.asignaciones.map(a => ({
        "ID": a.id,
        "Trabajador": a.trabajador_nombre,
        "Centro de Trabajo": a.centro,
        "Dirección": a.direccion,
        "Horario": a.horario,
        "Novedad": a.novedad,
        "Días": a.dias,
        "Observaciones": a.observaciones || "",
        "Fecha Asignación": a.fecha
    }));
    
    const lugaresData = appData.lugares.map(l => ({ "Lugar de Trabajo": l }));
    
    const historialData = appData.historial.map(h => ({
        "Fecha": h.fecha,
        "Trabajador": h.trabajador,
        "Desde": h.de,
        "Hacia": h.a,
        "Motivo": h.motivo
    }));
    
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(trabajadoresData), "Trabajadores");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(asignacionesData), "Asignaciones");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lugaresData), "Lugares");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(historialData), "Historial");
    
    XLSX.writeFile(wb, `Gestor-de-Trabajadores_datos_completos_${new Date().toISOString().slice(0,19).replace(/:/g, '-')}.xlsx`);
    showToast("Exportación completada");
}

function renderHistorialPage() {
    let filteredHistorial = [...appData.historial];
    if (searchHistorial) {
        filteredHistorial = filteredHistorial.filter(h =>
            h.trabajador.toLowerCase().includes(searchHistorial.toLowerCase()) ||
            h.de.toLowerCase().includes(searchHistorial.toLowerCase()) ||
            h.a.toLowerCase().includes(searchHistorial.toLowerCase()) ||
            h.motivo.toLowerCase().includes(searchHistorial.toLowerCase())
        );
    }
    return `
        <div class="filter-bar">
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="searchHistorialInput" placeholder="Buscar por trabajador, lugar o motivo..." value="${searchHistorial}">
            </div>
        </div>
        <div class="table-container">
            <table>
                <thead><tr><th style="text-align: left;">Fecha</th><th style="text-align: left;">Trabajador</th><th style="text-align: left;">Desde</th><th style="text-align: left;">Hacia</th><th style="text-align: left;">Motivo</th></tr></thead>
                <tbody>
                    ${filteredHistorial.map(h => `<tr><td style="text-align: left;">${h.fecha}</td><td style="text-align: left;">${h.trabajador}</td><td style="text-align: left;">${h.de}</td><td style="text-align: left;">${h.a}</td><td style="text-align: left;">${h.motivo}</td></tr>`).join('')}
                    ${filteredHistorial.length === 0 ? '<tr><td colspan="5" style="text-align: center;">No hay historial</td>' : ''}
                </tbody>
            </table>
        </div>
    `;
}

// ============================================
// ASIGNAR MÚLTIPLES TRABAJADORES
// ============================================
function asignarMultiplesTrabajadores() {
    if (selectedWorkers.size === 0) {
        Swal.fire("Error", "No hay trabajadores seleccionados", "error");
        return;
    }
    
    const workersList = Array.from(selectedWorkers).map(id => {
        const worker = appData.trabajadores.find(t => t.id === id);
        return getNombreCompleto(worker);
    }).join(", ");
    
    Swal.fire({
        title: "Asignar Múltiples Trabajadores",
        html: `
            <div style="text-align: left;">
                <p><strong>${selectedWorkers.size} trabajador(es) seleccionado(s):</strong></p>
                <p style="font-size: 12px; color: #64748b; margin-bottom: 15px;">${workersList.substring(0, 200)}${workersList.length > 200 ? '...' : ''}</p>
                <div class="form-group">
                    <label>Centro de Trabajo</label>
                    <input type="text" id="multiAssignCentro" list="lista-centros-trabajo" class="swal2-input" placeholder="Seleccione el centro" style="width: 100%;">
                </div>
                <div class="form-group">
                    <label>Dirección de destino</label>
                    <input id="multiAssignDireccion" class="swal2-input" placeholder="Ej: Pasillo 4..." style="width: 100%;">
                </div>
                <div class="form-group">
                    <label>Turno</label>
                    <select id="multiAssignTurno" class="swal2-select" style="width: 100%;">
                        <option value="Mañana">Mañana (08:00 - 17:00)</option>
                        <option value="Tarde">Tarde (14:00 - 22:00)</option>
                        <option value="Noche">Noche (22:00 - 06:00)</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Novedad a cubrir</label>
                    <select id="multiAssignNovedad" class="swal2-select" style="width: 100%;">
                        <option value="INCAPACIDAD GENERAL">INCAPACIDAD GENERAL</option>
                        <option value="VACACIONES">VACACIONES</option>
                        <option value="ACCIDENTE DE TRABAJO">ACCIDENTE DE TRABAJO</option>
                        <option value="LICENCIA DE MATERNIDAD">LICENCIA DE MATERNIDAD</option>
                        <option value="PERMISO NO REMUNERADO">PERMISO NO REMUNERADO</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Número de WhatsApp (opcional)</label>
                    <input id="multiAssignWhatsapp" class="swal2-input" placeholder="Ej: 3001234567" style="width: 100%;">
                </div>
                <div class="form-group">
                    <label>Observaciones</label>
                    <textarea id="multiAssignObs" class="swal2-textarea" rows="2" placeholder="Escribe alguna observación aquí..."></textarea>
                </div>
            </div>
        `,
        width: "550px",
        showCancelButton: true,
        confirmButtonColor: "#10b981",
        cancelButtonColor: "#64748b",
        confirmButtonText: "<i class='fas fa-check'></i> Asignar a todos",
        cancelButtonText: "<i class='fas fa-times'></i> Cancelar",
        preConfirm: () => {
            const centro = document.getElementById("multiAssignCentro").value;
            const direccion = document.getElementById("multiAssignDireccion").value;
            if (!centro || !direccion) {
                Swal.showValidationMessage("Complete el Centro y la Dirección");
                return false;
            }
            return {
                centro: centro,
                direccion: direccion,
                turno: document.getElementById("multiAssignTurno").value,
                novedad: document.getElementById("multiAssignNovedad").value,
                observaciones: document.getElementById("multiAssignObs").value,
                whatsapp: document.getElementById("multiAssignWhatsapp").value
            };
        }
    }).then((result) => {
        if (result.isConfirmed) {
            const { centro, direccion, turno, novedad, observaciones, whatsapp } = result.value;
            const horarioMap = { "Mañana": "08:00 - 17:00", "Tarde": "14:00 - 22:00", "Noche": "22:00 - 06:00" };
            let asignados = 0;
            let mensajeWhatsApp = `📋 *NUEVA ASIGNACIÓN DE SERVICIO*\n\n` +
                `🏢 *Centro de Trabajo:* ${centro}\n` +
                `📍 *Dirección:* ${direccion}\n` +
                `⏰ *Horario:* ${turno} (${horarioMap[turno]})\n` +
                `📝 *Novedad:* ${novedad}\n` +
                `💬 *Observaciones:* ${observaciones || "Sin observaciones"}\n\n` +
                `_Por favor confirme si acepta esta asignación._`;
            
            selectedWorkers.forEach(workerId => {
                const worker = appData.trabajadores.find(t => t.id === workerId);
                if (worker && !tieneAsignacionActiva(worker.id)) {
                    const nuevaAsignacion = {
                        id: Date.now() + asignados,
                        trabajador_id: worker.id,
                        trabajador_nombre: getNombreCompleto(worker),
                        centro: centro,
                        direccion: direccion,
                        horario: `${turno} (${horarioMap[turno]})`,
                        novedad: novedad,
                        dias: 1,
                        observaciones: observaciones,
                        fecha: new Date().toLocaleString(),
                        whatsapp: whatsapp || worker.celular
                    };
                    appData.asignaciones.push(nuevaAsignacion);
                    asignados++;
                    
                    const numeroWhatsApp = whatsapp || worker.celular;
                    if (numeroWhatsApp) {
                        setTimeout(() => {
                            enviarMensajeWhatsApp(numeroWhatsApp, mensajeWhatsApp);
                        }, 500);
                    }
                }
            });
            
            saveData();
            selectedWorkers.clear();
            showToast(`${asignados} trabajador(es) asignado(s) correctamente`);
            renderCurrentPage();
        }
    });
}

// ============================================
// INICIALIZACIÓN
// ============================================
async function initSampleData() {
    // V16: la API es la única fuente de datos empresariales. No se cargan datos ficticios ni localStorage.
    appData.trabajadores = [];
    appData.lugares = [];
    appData.asignaciones = [];
    appData.historial = [];
    appData.historialLugares = [];
    try {
        const session = JSON.parse(localStorage.getItem('Gestor-de-Trabajadores_v16_session') || '{}');
        const headers = { 'Content-Type': 'application/json', ...(session.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}) };
        const [trabajadoresRes, lugaresRes, asignacionesRes] = await Promise.all([
            fetch('/api/trabajadores?limit=100', { headers }),
            fetch('/api/lugares?limit=100', { headers }),
            fetch('/api/asignaciones?limit=100', { headers })
        ]);
        if (!trabajadoresRes.ok || !lugaresRes.ok || !asignacionesRes.ok) throw new Error('No fue posible cargar los datos del servidor');
        const trabajadoresData = await trabajadoresRes.json();
        const lugaresData = await lugaresRes.json();
        const asignacionesData = await asignacionesRes.json();
        appData.trabajadores = trabajadoresData.data?.trabajadores || trabajadoresData.data || [];
        appData.lugares = (lugaresData.data?.lugares || lugaresData.data || []).map(l => typeof l === 'string' ? l : (l.nombre || l));
        appData.asignaciones = asignacionesData.data?.asignaciones || asignacionesData.data || [];
    } catch (error) {
        console.error('Error cargando datos V16:', error);
        showToast('No se pudieron cargar los datos del servidor', 'error');
    }
    applyTheme();
}

function setupGlobalDatalist() {
    let datalist = document.getElementById('lista-centros-trabajo');
    if (!datalist) {
        datalist = document.createElement('datalist');
        datalist.id = 'lista-centros-trabajo';
        document.body.appendChild(datalist);
    }
    lugaresConCoords.forEach(l => {
        let optionExists = false;
        for (let opt of datalist.options) {
            if (opt.value === l.nombre) {
                optionExists = true;
                break;
            }
        }
        if (!optionExists) {
            const option = document.createElement('option');
            option.value = l.nombre;
            datalist.appendChild(option);
        }
    });
}

// ============================================
// INICIALIZAR APLICACIÓN
// ============================================
function initApp() {
    setupGlobalDatalist();
    initSampleData().then(() => renderApp());
}

// Ejecutar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initApp();
});

// Exponer funciones globalmente
window.changePage = changePage;
window.logout = logout;
window.toggleTheme = toggleTheme;
window.agregarLugar = agregarLugar;
window.eliminarLugar = eliminarLugar;
window.agregarPersonalCompleto = agregarPersonalCompleto;
window.editarPersonal = editarPersonal;
window.eliminarPersonal = eliminarPersonal;
window.finalizarAsignacion = finalizarAsignacion;
window.eliminarAsignacion = eliminarAsignacion;
window.exportarExcelCompleto = exportarExcelCompleto;
window.importarExcel = importarExcel;
window.descargarPlantilla = descargarPlantilla;
window.asignarMultiplesTrabajadores = asignarMultiplesTrabajadores;
window.clearSelection = clearSelection;
window.setStatusFilter = setStatusFilter;
window.setGenderFilter = setGenderFilter;
window.openAsignarModal = openAsignarModal;
window.verTrabajador = verTrabajador;
window.verPerfilCompleto = verPerfilCompleto;
window.seleccionarLugarPerfil = seleccionarLugarPerfil;
window.abrirAsignacionDesdePerfil = abrirAsignacionDesdePerfil;
window.cambiarFoto = cambiarFoto;
window.cl_selectWorker = cl_selectWorker;
window.cl_selectPlace = cl_selectPlace;
window.cl_selectMotive = cl_selectMotive;
window.cl_updateWorkerSearch = cl_updateWorkerSearch;
window.cl_updatePlaceSearch = cl_updatePlaceSearch;
window.cl_confirmarCambio = cl_confirmarCambio;
window.toggleWorkerSelection = toggleWorkerSelection;
window.selectAllVisible = selectAllVisible;
window.enviarMensajeWhatsApp = enviarMensajeWhatsApp;