// ================================================================
// ARCHIVO: migracion.js
// Panel Unificado:
// 1. Migración Cuatrimestral (1º a 2º Cuatrimestre)
// 2. Pase de Grado y Promoción Anual (Promoción, Repitencia y Atraso)
// ================================================================

function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function normalizarTextoPase(str) {
    return String(str || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
}

function obtenerPesoSexoPase(sexo) {
    const val = normalizarTextoPase(sexo);
    if (val === 'V' || val === 'VARON' || val === 'MASCULINO') return 1;
    if (val === 'M' || val === 'MUJER' || val === 'FEMENINO' || val === 'F') return 2;
    return 3;
}

function compararAlumnosParaNuevoOrden(a, b) {
    const pesoA = obtenerPesoSexoPase(a.sexo || a.genero);
    const pesoB = obtenerPesoSexoPase(b.sexo || b.genero);
    if (pesoA !== pesoB) return pesoA - pesoB;

    const apeA = String(a.apellido || '').trim();
    const apeB = String(b.apellido || '').trim();
    const compApe = apeA.localeCompare(apeB, 'es', { sensitivity: 'base' });
    if (compApe !== 0) return compApe;

    const nomA = String(a.nombre || '').trim();
    const nomB = String(b.nombre || '').trim();
    return nomA.localeCompare(nomB, 'es', { sensitivity: 'base' });
}

function iniciarModuloMigracion(modoInicial) {
    modoInicial = modoInicial || 'cuatrimestre';

    const modalExistente = document.getElementById('modal-migracion');
    if (modalExistente && document.getElementById('panel-modo-pase-grado') && document.getElementById('sync-alcance-select') && document.getElementById('panel-modo-ciclo-2027') && document.getElementById('sync-errores-panel') && document.getElementById('btn-c2027-corregir-grados')) {
        const inst = M.Modal.getInstance(modalExistente) || M.Modal.init(modalExistente);
        inst.open();
        if (typeof window.cambiarModoMigracionPrincipal === 'function') {
            window.cambiarModoMigracionPrincipal(modoInicial);
        }
        return;
    }

    if (modalExistente) {
        try {
            const inst = M.Modal.getInstance(modalExistente);
            if (inst) inst.destroy();
        } catch (e) {}
        modalExistente.remove();
    }

    if (!document.getElementById('modal-migracion')) {
        const modalHTML = `
        <style>
            #modal-migracion.modal {
                border-radius: 14px; max-width: 980px; width: 95%;
                max-height: 96vh !important; height: 96vh !important;
                overflow: hidden;
            }
            #modal-migracion.modal.open {
                display: flex !important; flex-direction: column;
                position: fixed !important; top: 2vh !important; left: 0 !important; right: 0 !important;
                margin: 0 auto !important; transform: none !important;
            }
            #modal-migracion .modal-content { padding: 18px 22px 10px 22px; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow-y: auto; }
            #modal-migracion .modal-footer { position: sticky; bottom: 0; background: #fff; z-index: 12; border-top: 1px solid #e0e0e0; padding: 10px 22px; flex-shrink: 0; }

            .modo-main-tab {
                border: none; background: transparent; padding: 8px 16px; border-radius: 8px; font-weight: 700; font-size: 0.85rem; color: #555; cursor: pointer; transition: all 0.2s ease; display: inline-flex; align-items: center; gap: 6px;
            }
            .modo-main-tab.active {
                background: #4a148c; color: white; box-shadow: 0 2px 6px rgba(74, 20, 140, 0.25);
            }
            .modo-main-tab.tab-pase.active {
                background: #1565c0; color: white; box-shadow: 0 2px 6px rgba(21, 101, 192, 0.25);
            }
            .modo-main-tab.tab-sync.active {
                background: #00796b; color: white; box-shadow: 0 2px 6px rgba(0, 121, 107, 0.25);
            }
            .modo-main-tab.tab-ciclo2027.active {
                background: #0d9488; color: white; box-shadow: 0 2px 6px rgba(13, 148, 136, 0.28);
            }

            .stat-chip {
                display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 14px; font-size: 0.75rem; font-weight: 700; gap: 4px;
            }
            .stat-chip.total { background: #e0f2fe; color: #0369a1; }
            .stat-chip.promovidos { background: #dcfce7; color: #15803d; }
            .stat-chip.repitentes { background: #fee2e2; color: #b91c1c; }
            .stat-chip.coloquio { background: #fef3c7; color: #b45309; }

            .tabla-pase th {
                background: #f8fafc; color: #334155; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; padding: 6px 8px; border-bottom: 2px solid #e2e8f0; position: sticky; top: 0; z-index: 6;
            }
            .tabla-pase td {
                padding: 6px 8px; font-size: 0.78rem; border-bottom: 1px solid #f1f5f9; vertical-align: middle;
            }
            .tabla-pase tr:hover { background: #f8fafc; }

            .badge-situacion {
                display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 0.68rem; font-weight: 700; text-transform: uppercase;
            }
            .badge-promovido { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
            .badge-repite { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
            .badge-coloquio { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }

            .select-accion-pase {
                display: block; width: 100%; height: 30px; font-size: 0.75rem; border-radius: 6px; border: 1px solid #cbd5e1; background: white; padding: 0 4px; font-weight: 600;
            }
            .select-seccion-pase {
                display: block; width: 65px; height: 30px; font-size: 0.75rem; border-radius: 6px; border: 1px solid #cbd5e1; background: white; padding: 0 4px; font-weight: 600; text-align: center;
            }

            .tracker-container { display: flex; justify-content: space-between; position: relative; margin: 4px 0 8px 0; padding: 0 8px; flex-shrink: 0; }
            .tracker-step { display: flex; flex-direction: column; align-items: center; z-index: 2; position: relative; width: 52px; }
            .tracker-icon { width: 22px; height: 22px; border-radius: 50%; background: #e0e0e0; color: white; display: flex; justify-content: center; align-items: center; font-size: 11px; font-weight: bold; margin-bottom: 4px; transition: background 0.3s; }
            .tracker-step.active .tracker-icon { background: #4caf50; }
            .tracker-label { font-size: 0.56rem; color: #555; text-align: center; font-weight: 600; line-height: 1.05; }
            .tracker-line { position: absolute; top: 11px; left: 30px; right: 30px; height: 2px; background: #e0e0e0; z-index: 1; }
            .tracker-progress { position: absolute; top: 11px; left: 30px; height: 2px; background: #1976d2; z-index: 1; transition: width 0.4s ease; width: 0%; }
            .progress-text { text-align: right; font-size: 0.72rem; font-weight: bold; color: #555; margin-top: -2px; margin-bottom: 2px; flex-shrink: 0; }

            .diag-card { display: flex; border-radius: 6px; margin-bottom: 8px; overflow: hidden; border: 1px solid #ddd; background: #fff; }
            .diag-side { width: 85px; padding: 8px 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; font-weight: bold; font-size: 0.75rem; line-height: 1.2; border-right: 1px solid #ddd; }
            .diag-content { flex: 1; padding: 8px 12px; font-size: 0.8rem; color: #333; display: flex; align-items: flex-start; gap: 8px; }
            .diag-icon { font-size: 18px; margin-top: 2px; }
            .diag-title { font-weight: 700; font-size: 0.75rem; margin-bottom: 2px; display: block; text-transform: uppercase; }
            .tech-detail { display: none; margin-top: 6px; font-family: monospace; font-size: 0.7rem; color: #d32f2f; background: #ffebee; padding: 3px 6px; border-radius: 4px; }
            .show-tech .tech-detail { display: block; }
            .card-success { background: #e8f5e9; border-color: #c8e6c9; }
            .card-success .diag-side { background: #dcedc8; color: #2e7d32; border-right-color: #c8e6c9; }
            .card-warning { background: #fff8e1; border-color: #ffecb3; }
            .card-warning .diag-side { background: #ffecb3; color: #f57f17; border-right-color: #ffe082; }
            .card-error { background: #ffebee; border-color: #ffcdd2; }
            .card-error .diag-side { background: #ffcdd2; color: #c62828; border-right-color: #ef9a9a; }
            .filter-btn { padding: 0 10px; height: 26px; line-height: 26px; font-size: 0.7rem; border-radius: 13px; border: 1px solid #ccc; background: white; color: #555; cursor: pointer; font-weight: 600; }
            .filter-btn.active { background: #4a148c; color: white; border-color: #4a148c; }
        </style>

        <div id="modal-migracion" class="modal">
            <div class="modal-content">
                <!-- Barra Superior de Modos -->
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 12px; flex-shrink: 0;">
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="modo-main-tab active" id="tab-btn-cuatrimestre" data-mode="cuatrimestre">
                            <i class="material-icons" style="font-size:18px;">sync_alt</i>1º a 2º Cuatrimestre
                        </button>
                        <button type="button" class="modo-main-tab tab-pase" id="tab-btn-pase-grado" data-mode="pase-grado">
                            <i class="material-icons" style="font-size:18px;">school</i>Pase de Grado Anual
                        </button>
                        <button type="button" class="modo-main-tab tab-ciclo2027" id="tab-btn-ciclo-2027" data-mode="ciclo-2027">
                            <i class="material-icons" style="font-size:18px;">how_to_reg</i>Inscriptos 2027 + Historial 2026
                        </button>
                        <button type="button" class="modo-main-tab tab-sync" id="tab-btn-sync-sheets" data-mode="sync-sheets">
                            <i class="material-icons" style="font-size:18px;">cloud_sync</i>Sincronización Sheets
                        </button>
                    </div>
                    <button type="button" class="modal-close btn-flat" style="padding:0 8px; color:#888;"><i class="material-icons">close</i></button>
                </div>

                <!-- ======================================================== -->
                <!-- SECCIÓN 1: MIGRACIÓN CUATRIMESTRAL (EXISTENTE)           -->
                <!-- ======================================================== -->
                <div id="panel-modo-cuatrimestre" style="display:block;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
                        <h6 style="color: #4a148c; font-weight: 700; margin: 0; display:flex; align-items:center; gap: 8px;">
                            <i class="material-icons">sync_alt</i>Migración Masiva Cuatrimestral
                        </h6>
                        <label style="display:flex; align-items:center; cursor:pointer; background: #f3e5f5; padding: 4px 10px; border-radius: 20px;">
                            <span style="font-size:0.8rem; color: #4a148c; font-weight: 600; margin-right: 6px;">Modo Simulación</span>
                            <input type="checkbox" id="migracion-dryrun" class="filled-in" />
                            <span></span>
                        </label>
                    </div>

                    <div id="regular-controls" class="migration-panel" style="margin-bottom: 12px; background: #fafafa; padding: 10px 8px 0 8px; border-radius: 8px; border: 1px solid #eeeeee;">
                        <div class="row" style="margin-bottom: 0;">
                            <div class="input-field col s6" style="margin-top: 0;">
                                <select id="migracion-grado">
                                    <option value="" disabled selected>Seleccione</option>
                                    <option value="1">1</option><option value="2">2</option><option value="3">3</option>
                                    <option value="4">4</option><option value="5">5</option><option value="6">6</option>
                                </select>
                                <label>Grado (Obligatorio)</label>
                            </div>
                            <div class="input-field col s6" style="margin-top: 0;">
                                <select id="migracion-seccion">
                                    <option value="" selected>Todas las secciones</option>
                                    <option value="A">A</option><option value="B">B</option><option value="C">C</option>
                                    <option value="D">D</option><option value="E">E</option><option value="F">F</option>
                                    <option value="G">G</option><option value="H">H</option><option value="I">I</option>
                                    <option value="J">J</option><option value="K">K</option><option value="L">L</option>
                                </select>
                                <label>Sección (Opcional)</label>
                            </div>
                            <div class="input-field col s12" style="margin-top: 0;">
                                <select id="migracion-materia-especial">
                                    <option value="" selected>Sin materia especial</option>
                                </select>
                                <label>Materia especial (Opcional)</label>
                            </div>
                            <div class="col s12"><p style="color: #e65100; font-size: 0.72rem; margin-top: -8px; margin-bottom: 8px;">*Copia alumnos, permisos y protecciones del 1er Cuatrimestre al 2do Cuatrimestre dentro del mismo año lectivo.</p></div>
                        </div>
                    </div>

                    <div id="tracker-container" style="display:none; flex-shrink: 0;">
                        <div style="font-weight: bold; color: #333; font-size: 0.85rem;">Status Tracker</div>
                        <div class="progress-text" id="tracker-text">0% Complete</div>
                        <div class="tracker-container">
                            <div class="tracker-line"></div>
                            <div class="tracker-progress" id="tracker-bar"></div>
                            <div class="tracker-step" id="step-0"><div class="tracker-icon">✓</div><div class="tracker-label">Conectando<br>Origen</div></div>
                            <div class="tracker-step" id="step-1"><div class="tracker-icon">✓</div><div class="tracker-label">Preparando<br>Datos</div></div>
                            <div class="tracker-step" id="step-2"><div class="tracker-icon">✓</div><div class="tracker-label">Sincronizando<br>Permisos</div></div>
                            <div class="tracker-step" id="step-3"><div class="tracker-icon">✓</div><div class="tracker-label">Clonando<br>Candados</div></div>
                            <div class="tracker-step" id="step-4"><div class="tracker-icon">✓</div><div class="tracker-label">Validando<br>Sistema</div></div>
                        </div>
                    </div>

                    <div id="resultados-container" style="display:none; display: flex; flex-direction: column; gap: 10px; margin-top: 3px;">
                        <div style="display:flex; gap:8px; border-bottom:1px solid #ddd; padding-bottom:6px; margin-bottom:0;">
                            <button type="button" class="tab-migracion active" data-tab="consola" style="padding: 8px 16px; border-radius: 8px; border: 1px solid #4a148c; background: #4a148c; color: white; font-weight: 700; font-size: 0.78rem; cursor:pointer; min-width: 120px;">Consola</button>
                            <button type="button" class="tab-migracion" data-tab="detalle" style="padding: 8px 16px; border-radius: 8px; border: 1px solid #d0d0d0; background: #fff; color: #444; font-weight: 700; font-size: 0.78rem; cursor:pointer; min-width: 120px;">Detalle</button>
                        </div>

                        <div id="tech-controls" style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding-top: 6px; padding-bottom: 6px; flex-shrink: 0;">
                            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                                <button class="filter-btn active" data-filter="all">Ver Todo</button>
                                <button class="filter-btn" data-filter="success">Solo Éxitos</button>
                                <button class="filter-btn" data-filter="warning">Solo Atención</button>
                            </div>
                            <div class="switch" style="transform: scale(0.85); transform-origin: right;">
                                <label style="font-size: 0.75rem; font-weight: 600; color: #555;">
                                    Detalles Técnicos
                                    <input type="checkbox" id="toggle-tech">
                                    <span class="lever"></span>
                                </label>
                            </div>
                        </div>

                        <div id="panel-consola" class="panel-migracion" style="display:block;">
                            <div style="display:flex; flex-direction:column;">
                                <div style="background: #263238; border-radius: 6px 6px 0 0; padding: 6px 10px; display: flex; align-items: center; gap: 6px;">
                                    <i class="material-icons" style="color:white; font-size: 16px;">terminal</i>
                                    <span style="color:white; font-size: 0.8rem; font-weight: 600;">Consola de Diagnóstico</span>
                                </div>
                                <div id="consola-logs" style="background: #f5f5f5; border: 1px solid #cfd8dc; border-top: none; border-radius: 0 0 6px 6px; overflow-y: auto; padding: 8px; max-height: 220px; min-height: 120px;"></div>
                            </div>
                        </div>

                        <div id="panel-detalle" class="panel-migracion" style="display:none;">
                            <div style="border: 1px solid #e0e0e0; border-radius: 6px; max-height: 220px; overflow-y: auto; background: #fff;">
                                <table class="striped" style="width:100%; border-collapse:collapse; font-size:0.8rem; margin:0;">
                                    <thead style="background: #f5f5f5; position: sticky; top: 0; z-index: 5;">
                                        <tr>
                                            <th style="padding: 6px 10px;">Origen</th>
                                            <th style="padding: 6px 10px;">Destino</th>
                                            <th style="text-align:right; padding: 6px 10px;">Filas</th>
                                        </tr>
                                    </thead>
                                    <tbody id="tabla-auditoria-body">
                                        <tr><td colspan="3" style="text-align:center; color:#888; padding: 15px;">Esperando ejecución...</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ======================================================== -->
                <!-- SECCIÓN 2: PASE DE GRADO Y PROMOCIÓN ANUAL               -->
                <!-- ======================================================== -->
                <div id="panel-modo-pase-grado" style="display:none;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 8px;">
                        <div>
                            <h6 style="color: #1565c0; font-weight: 700; margin: 0; display:flex; align-items:center; gap: 8px;">
                                <i class="material-icons">school</i>Promoción, Repitencia y Atraso de Alumnos
                            </h6>
                            <p style="font-size: 0.72rem; color: #64748b; margin: 2px 0 0 0;">
                                Pasa a los promovidos al grado siguiente, retiene a repitentes o atrasa de grado reordenando por Varones y Mujeres.
                            </p>
                        </div>
                    </div>

                    <!-- Filtros de Origen -->
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px 6px 14px; margin-bottom:10px;">
                        <div class="row" style="margin-bottom:0; display:flex; align-items:center; flex-wrap:wrap;">
                            <div class="input-field col s3" style="margin-top:0;">
                                <select id="pase-grado-origen">
                                    <option value="1">1° Grado</option>
                                    <option value="2" selected>2° Grado</option>
                                    <option value="3">3° Grado</option>
                                    <option value="4">4° Grado</option>
                                    <option value="5">5° Grado</option>
                                    <option value="6">6° Grado</option>
                                </select>
                                <label style="font-weight:700;">Grado Actual</label>
                            </div>
                            <div class="input-field col s3" style="margin-top:0;">
                                <select id="pase-seccion-origen">
                                    <option value="A">Sección A</option><option value="B">Sección B</option><option value="C">Sección C</option>
                                    <option value="D">Sección D</option><option value="E">Sección E</option><option value="F">Sección F</option>
                                    <option value="G" selected>Sección G</option><option value="H">Sección H</option><option value="I">Sección I</option>
                                    <option value="J">Sección J</option><option value="K">Sección K</option><option value="L">Sección L</option>
                                </select>
                                <label style="font-weight:700;">División Actual</label>
                            </div>
                            <div class="col s6" style="display:flex; gap:8px; justify-content:flex-end; margin-bottom:8px;">
                                <button id="btn-cargar-alumnos-pase" type="button" class="btn waves-effect waves-light blue darken-3" style="font-size:0.75rem; font-weight:700; height:36px; line-height:36px; border-radius:6px;">
                                    <i class="material-icons left" style="line-height:36px;">search</i>Cargar Alumnos y Notas
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Resumen KPIs y Acciones en Lote -->
                    <div id="pase-kpi-container" style="display:none; margin-bottom:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:8px 12px;">
                            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                <span class="stat-chip total">Total: <b id="stat-total">0</b></span>
                                <span class="stat-chip promovidos">Promovidos: <b id="stat-promovidos">0</b></span>
                                <span class="stat-chip repitentes">Repitentes: <b id="stat-repitentes">0</b></span>
                                <span class="stat-chip coloquio">Coloquio: <b id="stat-coloquio">0</b></span>
                            </div>
                            <div style="display:flex; gap:6px; align-items:center;">
                                <button type="button" id="btn-auto-asignar-pase" class="btn-flat waves-effect" style="background:#e0f2fe; color:#0369a1; font-weight:700; font-size:0.72rem; height:28px; line-height:28px; border-radius:4px; padding:0 10px;">
                                    <i class="material-icons left" style="font-size:16px; margin-right:4px; line-height:28px;">auto_awesome</i>Auto-Asignar por Situación
                                </button>
                                <div style="display:flex; align-items:center; gap:4px;">
                                    <span style="font-size:0.72rem; font-weight:600; color:#555;">Div. Destino Masiva:</span>
                                    <select id="select-seccion-masiva" style="display:inline-block; width:52px; height:28px; font-size:0.75rem; border:1px solid #cbd5e1; border-radius:4px; padding:0 2px;">
                                        <option value="">--</option>
                                        <option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option><option value="E">E</option><option value="F">F</option>
                                        <option value="G">G</option><option value="H">H</option><option value="I">I</option><option value="J">J</option><option value="K">K</option><option value="L">L</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Tabla de Alumnos con Destinos -->
                    <div id="pase-tabla-wrapper" style="display:none; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden; background:#fff; max-height: calc(96vh - 360px); overflow-y:auto;">
                        <table class="tabla-pase striped" style="width:100%; border-collapse:collapse;">
                            <thead>
                                <tr>
                                    <th style="width:30px; text-align:center;">
                                        <label><input type="checkbox" id="check-todos-pase" checked="checked" class="filled-in" /><span></span></label>
                                    </th>
                                    <th style="width:40px; text-align:center;">Ord.</th>
                                    <th style="width:85px;">DNI</th>
                                    <th>Alumno</th>
                                    <th style="width:50px; text-align:center;">Sexo</th>
                                    <th style="width:65px; text-align:center;">Prom.</th>
                                    <th style="width:130px; text-align:center;">Situación</th>
                                    <th style="width:180px;">Acción Destino</th>
                                    <th style="width:75px; text-align:center;">Div.</th>
                                </tr>
                            </thead>
                            <tbody id="tabla-pase-body">
                                <tr><td colspan="9" style="text-align:center; padding:20px; color:#94a3b8;">Presiona "Cargar Alumnos y Notas" para comenzar.</td></tr>
                            </tbody>
                        </table>
                    </div>

                    <!-- Consola / Vista Previa de Simulación -->
                    <div id="pase-consola-container" style="display:none; margin-top:10px;">
                        <div style="background:#1e293b; color:#f8fafc; border-radius:6px 6px 0 0; padding:6px 12px; font-size:0.75rem; font-weight:700; display:flex; justify-content:space-between; align-items:center;">
                            <span><i class="material-icons left" style="font-size:16px;">preview</i>Vista Previa de Nuevas Nóminas Reordenadas</span>
                            <span id="pase-consola-resumen" style="color:#94a3b8; font-size:0.7rem;"></span>
                        </div>
                        <div id="pase-consola-content" style="background:#0f172a; color:#e2e8f0; font-family:monospace; font-size:0.75rem; padding:10px 12px; border-radius:0 0 6px 6px; max-height:180px; overflow-y:auto; line-height:1.4;">
                        </div>
                    </div>
                </div>

                <!-- ======================================================== -->
                <!-- SECCIÓN 3: SINCRONIZACIÓN EN TIEMPO REAL Y KILL-SWITCH   -->
                <!-- ======================================================== -->
                <div id="panel-modo-sync-sheets" style="display:none;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
                        <h6 style="color: #00796b; font-weight: 700; margin: 0; display:flex; align-items:center; gap: 8px;">
                            <i class="material-icons">cloud_sync</i>Sincronización de Notas (Google Sheets ➔ Supabase)
                        </h6>
                        <span id="sync-planilla-actual-badge" style="font-size:0.75rem; font-weight:700; background:#e0f2f1; color:#00695c; padding:4px 10px; border-radius:14px; border:1px solid #b2dfdb;">
                            Planilla actual: Ninguna seleccionada
                        </span>
                    </div>

                    <div style="background:#f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 0.8rem; color: #166534; line-height: 1.4;">
                        <div style="font-weight: 700; margin-bottom: 2px; display:flex; align-items:center; gap:6px;">
                            <i class="material-icons" style="font-size:17px;">info</i>Actualización Directa de Notas y Alumnos desde Google Sheets
                        </div>
                        Selecciona qué planillas deseas sincronizar desde Google Sheets hacia la base de datos Supabase y presiona <strong>SINCRONIZAR AHORA</strong>. Al finalizar, las notas actualizadas se mostrarán de inmediato en pantalla.
                    </div>

                    <!-- Panel Selector de Alcance de Sincronización -->
                    <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px 14px; margin-bottom:12px;">
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap:10px; align-items:end;">
                            <div>
                                <label style="display:block; font-size:0.72rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:4px;">Alcance a Sincronizar</label>
                                <select id="sync-alcance-select" class="browser-default" style="height:34px; font-size:0.82rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 8px; background:#fff; width:100%;">
                                    <option value="todas" selected>🌐 Todos los grados y áreas especiales existentes (Completa)</option>
                                    <option value="todas_2do">📅 Todos los grados y áreas especiales (2° Cuatrimestre)</option>
                                    <option value="todas_1ro">📅 Todos los grados y áreas especiales (1° Cuatrimestre)</option>
                                    <option value="grado">🏫 Filtrar por Grado / División / Cuatrimestre específico</option>
                                    <option value="actual">📌 Solo la planilla abierta actualmente en pantalla</option>
                                </select>
                            </div>
                            <div id="sync-wrap-grado">
                                <label style="display:block; font-size:0.72rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:4px;">Grado</label>
                                <select id="sync-grado-select" class="browser-default" style="height:34px; font-size:0.82rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 8px; background:#fff; width:100%;">
                                    <option value="TODOS">Todos los grados (1° a 6°)</option>
                                    <option value="1">1° Grado</option>
                                    <option value="2">2° Grado</option>
                                    <option value="3">3° Grado</option>
                                    <option value="4">4° Grado</option>
                                    <option value="5">5° Grado</option>
                                    <option value="6" selected>6° Grado</option>
                                </select>
                            </div>
                            <div id="sync-wrap-seccion">
                                <label style="display:block; font-size:0.72rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:4px;">División / Sección</label>
                                <select id="sync-seccion-select" class="browser-default" style="height:34px; font-size:0.82rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 8px; background:#fff; width:100%;">
                                    <option value="TODAS" selected>Todas las divisiones (A - L)</option>
                                    <option value="A">División A</option><option value="B">División B</option><option value="C">División C</option>
                                    <option value="D">División D</option><option value="E">División E</option><option value="F">División F</option>
                                    <option value="G">División G</option><option value="H">División H</option><option value="I">División I</option>
                                    <option value="J">División J</option><option value="K">División K</option><option value="L">División L</option>
                                </select>
                            </div>
                            <div id="sync-wrap-cuatri">
                                <label style="display:block; font-size:0.72rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:4px;">Cuatrimestre</label>
                                <select id="sync-cuatri-select" class="browser-default" style="height:34px; font-size:0.82rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 8px; background:#fff; width:100%;">
                                    <option value="2" selected>2° Cuatrimestre</option>
                                    <option value="1">1° Cuatrimestre</option>
                                    <option value="AMBOS">Ambos Cuatrimestres</option>
                                </select>
                            </div>
                        </div>
                        <div style="margin-top:8px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                            <label style="display:inline-flex; align-items:center; cursor:pointer; color:#1e293b; font-size:0.78rem; font-weight:600;">
                                <input type="checkbox" id="sync-incluir-especiales" class="filled-in" checked="checked" />
                                <span>Incluir y consolidar también planillas de Áreas Especiales (Ed. Física, Música, Plástica, Inglés)</span>
                            </label>
                        </div>
                    </div>

                    <!-- Barra de Progreso en Vivo -->
                    <div id="sync-progress-wrapper" style="display:none; margin-bottom:10px; background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:8px 12px;">
                        <div style="display:flex; justify-content:space-between; font-size:0.76rem; font-weight:700; color:#0f766e; margin-bottom:4px;">
                            <span id="sync-progress-label">Sincronizando planillas...</span>
                            <span id="sync-progress-pct">0%</span>
                        </div>
                        <div style="width:100%; height:8px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
                            <div id="sync-progress-bar" style="width:0%; height:100%; background:linear-gradient(90deg, #0d9488, #10b981); transition:width 0.25s ease;"></div>
                        </div>
                    </div>

                    <!-- Tarjetas de Estado -->
                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; margin-bottom: 12px;">
                        <div style="background:#fff; border: 1px solid #e2e8f0; border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:0.68rem; font-weight:700; color:#64748b; text-transform:uppercase;">Estado Sincronizador</div>
                            <div id="sync-ui-status" style="font-size:0.86rem; font-weight:800; color:#15803d; margin-top:3px;">🟢 ACTIVO (Diario 03:00 AM + Manual)</div>
                        </div>
                        <div style="background:#fff; border: 1px solid #e2e8f0; border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:0.68rem; font-weight:700; color:#64748b; text-transform:uppercase;">Última Sincronización</div>
                            <div id="sync-ui-last-time" style="font-size:0.82rem; font-weight:700; color:#0f172a; margin-top:3px;">Consultando...</div>
                            <div id="sync-ui-result" style="font-size:0.74rem; font-weight:700; color:#64748b; margin-top:3px;">-</div>
                        </div>
                        <div style="background:#fff; border: 1px solid #e2e8f0; border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:0.68rem; font-weight:700; color:#64748b; text-transform:uppercase;">Planillas Sincronizadas</div>
                            <div id="sync-ui-count" style="font-size:1.05rem; font-weight:800; color:#0369a1; margin-top:3px;">0</div>
                        </div>
                    </div>

                    <!-- Panel Dedicado de Errores de la Última Sincronización -->
                    <div id="sync-errores-panel" style="display:none; margin-bottom:12px; border:1px solid #fecaca; border-radius:8px; background:#fff; overflow:hidden;">
                        <div style="background:#fef2f2; border-bottom:1px solid #fecaca; padding:8px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <span style="display:inline-flex; align-items:center; gap:6px; font-size:0.78rem; font-weight:800; color:#991b1b;">
                                <i class="material-icons" style="font-size:18px; color:#dc2626;">error_outline</i>
                                <span id="sync-errores-titulo">Errores de la última sincronización (0)</span>
                            </span>
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <button id="btn-sync-reintentar-errores" type="button" class="btn-small waves-effect waves-light orange darken-3" style="font-size:0.72rem; font-weight:700; height:28px; line-height:28px; padding:0 10px; border-radius:6px;">
                                    <i class="material-icons left" style="font-size:15px; line-height:28px; margin-right:4px;">replay</i>Reintentar fallidas
                                </button>
                                <button id="btn-sync-copiar-errores" type="button" class="btn-small waves-effect grey lighten-4 grey-text text-darken-3" style="font-size:0.72rem; font-weight:700; height:28px; line-height:28px; padding:0 10px; border-radius:6px; box-shadow:none; border:1px solid #cbd5e1;">
                                    <i class="material-icons left" style="font-size:15px; line-height:28px; margin-right:4px;">content_copy</i>Copiar detalle
                                </button>
                            </div>
                        </div>
                        <div id="sync-errores-lista" style="max-height:220px; overflow-y:auto; padding:0;"></div>
                    </div>

                    <!-- Consola de Ejecución en Vivo -->
                    <div style="background:#1e293b; color:#f8fafc; border-radius:6px 6px 0 0; padding:6px 12px; font-size:0.75rem; font-weight:700; display:flex; justify-content:space-between; align-items:center;">
                        <span><i class="material-icons left" style="font-size:16px;">terminal</i>Consola de Sincronización</span>
                        <span id="sync-consola-resumen" style="color:#94a3b8; font-size:0.7rem;">Listo</span>
                    </div>
                    <div id="sync-consola-content" style="background:#0f172a; color:#e2e8f0; font-family:monospace; font-size:0.75rem; padding:10px 12px; border-radius:0 0 6px 6px; max-height:165px; overflow-y:auto; line-height:1.45; white-space:pre-wrap;">> Sistema sincronizador listo. Selecciona el alcance y presiona "SINCRONIZAR AHORA".</div>
                </div>

                <!-- ======================================================== -->
                <!-- SECCIÓN 4: APERTURA CICLO 2027 (INSCRIPTOS + HISTORIAL)  -->
                <!-- ======================================================== -->
                <div id="panel-modo-ciclo-2027" style="display:none;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <div>
                            <h6 style="color:#0f766e; font-weight:800; margin:0; display:flex; align-items:center; gap:8px;">
                                <i class="material-icons">how_to_reg</i>Apertura Ciclo Lectivo 2027 — Inscriptos (1º y 2º Ciclo) e Historial 2026
                            </h6>
                            <p style="font-size:0.73rem; color:#475569; margin:2px 0 0 0; line-height:1.35;">
                                Importa inscriptos desde <b>portalmiser (1º Ciclo)</b> y <b>portalmiser2ciclo (2º Ciclo)</b> con todos los datos personales/progenitores/auxiliares, archiva las notas 2026 de 1º a 5º en el historial multi-año y depura egresados de 6º grado 2026 (incluyendo auditoría).
                            </p>
                        </div>
                        <button id="btn-cargar-comparativa-2027" type="button" class="btn waves-effect waves-light teal darken-2" style="font-size:0.75rem; font-weight:700; height:36px; line-height:36px; border-radius:8px;">
                            <i class="material-icons left" style="line-height:36px;">cloud_download</i>Consultar Portales 2027 y Padrón 2026
                        </button>
                    </div>

                    <!-- Opciones de Ejecución y Filtros -->
                    <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:10px 12px; margin-bottom:8px;">
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap:8px; align-items:end;">
                            <div>
                                <label style="display:block; font-size:0.7rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:2px;">Filtrar Vista</label>
                                <select id="c2027-filtro-estado" class="browser-default" style="height:32px; font-size:0.78rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 6px; background:#fff; width:100%;">
                                    <option value="TODOS" selected>📋 Todos (Inscriptos + No Inscriptos + 6º)</option>
                                    <option value="INSCRIPTO_PORTAL">🟢 Solo Inscriptos en Portal (1º y 2º Ciclo)</option>
                                    <option value="ERROR_GRADO_2027">⚠️ Con Error de Grado (2026 = 2027 o inconsistente)</option>
                                    <option value="CORREGIDOS_AUTO">🛠️ Grados Corregidos Automáticamente</option>
                                    <option value="NO_INSCRIPTO_2026">🟠 Solo Alumnos 2026 NO Inscriptos en Portal</option>
                                    <option value="EGRESADO_6TO">🗑️ Solo Egresados 6º Grado 2026 (A borrar)</option>
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-size:0.7rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:2px;">Grado Destino 2027</label>
                                <select id="c2027-filtro-grado" class="browser-default" style="height:32px; font-size:0.78rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 6px; background:#fff; width:100%;">
                                    <option value="TODOS" selected>Todos los grados (1° a 6°)</option>
                                    <option value="1">1° Grado 2027</option>
                                    <option value="2">2° Grado 2027</option>
                                    <option value="3">3° Grado 2027</option>
                                    <option value="4">4° Grado 2027</option>
                                    <option value="5">5° Grado 2027</option>
                                    <option value="6">6° Grado 2027</option>
                                    <option value="EGRESADO">6° Grado 2026 (Egresados)</option>
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-size:0.7rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:2px;">Sección 2027</label>
                                <select id="c2027-filtro-seccion" class="browser-default" style="height:32px; font-size:0.78rem; font-weight:600; border:1px solid #94a3b8; border-radius:6px; padding:0 6px; background:#fff; width:100%;">
                                    <option value="TODAS" selected>Todas (A - L)</option>
                                    <option value="A">A</option><option value="B">B</option><option value="C">C</option>
                                    <option value="D">D</option><option value="E">E</option><option value="F">F</option>
                                    <option value="G">G</option><option value="H">H</option><option value="I">I</option>
                                    <option value="J">J</option><option value="K">K</option><option value="L">L</option>
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-size:0.7rem; font-weight:700; color:#334155; text-transform:uppercase; margin-bottom:2px;">Buscar DNI / Apellido</label>
                                <input id="c2027-filtro-texto" type="search" class="browser-default" placeholder="Ej: 56730283 o PONCE" style="height:32px; font-size:0.78rem; border:1px solid #94a3b8; border-radius:6px; padding:0 8px; background:#fff; width:100%; box-sizing:border-box;" />
                            </div>
                        </div>

                        <!-- Checkboxes de operaciones -->
                        <div style="margin-top:8px; padding-top:8px; border-top:1px dashed #cbd5e1; display:flex; flex-wrap:wrap; gap:14px; align-items:center; justify-content:space-between;">
                            <div style="display:flex; flex-wrap:wrap; gap:14px; align-items:center;">
                                <label style="display:inline-flex; align-items:center; cursor:pointer; color:#0f172a; font-size:0.75rem; font-weight:700;">
                                    <input type="checkbox" id="c2027-chk-archivar-2026" class="filled-in" checked="checked" />
                                    <span style="padding-left:24px;">1. Guardar Historial 2026 completo (1° a 5° en JSON comprimido)</span>
                                </label>
                                <label style="display:inline-flex; align-items:center; cursor:pointer; color:#b91c1c; font-size:0.75rem; font-weight:700;">
                                    <input type="checkbox" id="c2027-chk-purgar-6to" class="filled-in" checked="checked" />
                                    <span style="padding-left:24px;">2. Borrar egresados 6° 2026 (+ liberar Auditoría)</span>
                                </label>
                                <label style="display:inline-flex; align-items:center; cursor:pointer; color:#0369a1; font-size:0.75rem; font-weight:700;">
                                    <input type="checkbox" id="c2027-chk-limpiar-notas" class="filled-in" checked="checked" />
                                    <span style="padding-left:24px;">3. Limpiar notas 2026 de planillas tras archivar</span>
                                </label>
                            </div>
                            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                <button type="button" id="btn-c2027-incluir-no-inscriptos" class="btn-flat waves-effect" style="background:#fef3c7; color:#92400e; border:1px solid #fde68a; font-size:0.7rem; font-weight:700; height:26px; line-height:24px; padding:0 8px; border-radius:6px;">
                                    Incluir No Inscriptos en 2027
                                </button>
                                <button type="button" id="btn-c2027-excluir-no-inscriptos" class="btn-flat waves-effect" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-size:0.7rem; font-weight:700; height:26px; line-height:24px; padding:0 8px; border-radius:6px;">
                                    Dejar No Inscriptos Inactivos
                                </button>
                                <button type="button" id="btn-c2027-corregir-grados" class="btn-flat waves-effect" style="background:#fff7ed; color:#c2410c; border:1px solid #fb923c; font-size:0.7rem; font-weight:700; height:26px; line-height:24px; padding:0 8px; border-radius:6px;" title="Corrige en pantalla a los alumnos de 1° a 5° (2026) que cargaron el mismo o menor grado en 2027, asignándoles su grado siguiente (grado 2026 + 1)">
                                    🛠️ Corregir Grados 2027 (<span id="c2027-btn-corregir-count">0</span>)
                                </button>
                                <button type="button" id="btn-c2027-deshacer-grados" class="btn-flat waves-effect" style="display:none; background:#f8fafc; color:#334155; border:1px solid #94a3b8; font-size:0.7rem; font-weight:700; height:26px; line-height:24px; padding:0 8px; border-radius:6px;">
                                    ↩️ Deshacer Corrección
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- KPIs Resumen Comparativa -->
                    <div id="c2027-kpi-bar" style="display:none; margin-bottom:8px;">
                        <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:space-between; background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:6px 10px;">
                            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                                <span class="stat-chip total">Inscriptos 1º Ciclo: <b id="c2027-stat-1ciclo">0</b></span>
                                <span class="stat-chip total" style="background:#ede9fe; color:#5b21b6;">Inscriptos 2º Ciclo: <b id="c2027-stat-2ciclo">0</b></span>
                                <span class="stat-chip promovidos">Nuevos / Jardín: <b id="c2027-stat-nuevos">0</b></span>
                                <span class="stat-chip coloquio">2026 No Inscriptos: <b id="c2027-stat-no-inscriptos">0</b></span>
                                <span class="stat-chip repitentes">6º Grado 2026 a Borrar: <b id="c2027-stat-egresados">0</b></span>
                                <span id="c2027-chip-errores-grado" class="stat-chip" style="background:#ffedd5; color:#c2410c; border:1px solid #fdba74; cursor:pointer;" title="Clic para filtrar alumnos con error o inconsistencia de grado en 2027">⚠️ Errores Grado 2027: <b id="c2027-stat-errores-grado">0</b></span>
                            </div>
                            <span id="c2027-stat-mostrando" style="font-size:0.73rem; font-weight:700; color:#475569;"></span>
                        </div>
                    </div>

                    <!-- Tabla Comparativa Interactiva -->
                    <div id="c2027-tabla-wrapper" style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden; background:#fff; max-height: calc(96vh - 380px); overflow-y:auto;">
                        <table class="tabla-pase striped" style="width:100%; border-collapse:collapse;">
                            <thead>
                                <tr>
                                    <th style="width:30px; text-align:center;">
                                        <label><input type="checkbox" id="c2027-check-todos" checked="checked" class="filled-in" /><span></span></label>
                                    </th>
                                    <th style="width:85px;">DNI</th>
                                    <th>Alumno (Apellido y Nombre)</th>
                                    <th style="width:45px; text-align:center;">Sexo</th>
                                    <th style="width:110px; text-align:center;">Curso 2026</th>
                                    <th style="width:145px; text-align:center;">Origen / Estado</th>
                                    <th style="width:130px; text-align:center;">Ficha Familiar</th>
                                    <th style="width:185px;">Acción Ciclo 2027</th>
                                    <th style="width:110px; text-align:center;">Curso 2027</th>
                                </tr>
                            </thead>
                            <tbody id="c2027-tabla-body">
                                <tr><td colspan="9" style="text-align:center; padding:24px; color:#64748b;">Presiona <b>"Consultar Portales 2027 y Padrón 2026"</b> para cargar la comparativa entre las bases de inscripción y el padrón actual.</td></tr>
                            </tbody>
                        </table>
                    </div>

                    <!-- Consola de Progreso y Simulación Ciclo 2027 -->
                    <div id="c2027-consola-container" style="display:none; margin-top:8px;">
                        <div style="background:#1e293b; color:#f8fafc; border-radius:6px 6px 0 0; padding:6px 12px; font-size:0.75rem; font-weight:700; display:flex; justify-content:space-between; align-items:center;">
                            <span><i class="material-icons left" style="font-size:16px;">terminal</i>Consola de Apertura de Ciclo Lectivo 2027</span>
                            <span id="c2027-consola-resumen" style="color:#94a3b8; font-size:0.7rem;"></span>
                        </div>
                        <div id="c2027-consola-content" style="background:#0f172a; color:#e2e8f0; font-family:monospace; font-size:0.74rem; padding:10px 12px; border-radius:0 0 6px 6px; max-height:175px; overflow-y:auto; line-height:1.45; white-space:pre-wrap;"></div>
                    </div>
                </div>
            </div>
            
<!-- Modal Footer con botones contextuados -->
            <div class="modal-footer" style="border-top: 1px solid #e0e0e0; padding: 10px 22px; flex-shrink: 0; background: #fff; display:flex; justify-content:space-between; align-items:center;">
                <!-- Footer para Cuatrimestre -->
                <div id="footer-cuatrimestre" style="width:100%;">
                    <button id="btn-ejecutar-migracion" class="waves-effect waves-light btn purple darken-4" style="width: 100%; font-weight: bold; letter-spacing: 0.5px; height: 38px; line-height: 38px;">
                        <i class="material-icons left">flash_on</i>EJECUTAR MIGRACIÓN CUATRIMESTRAL
                    </button>
                </div>

                <!-- Footer para Pase de Grado -->
                <div id="footer-pase-grado" style="display:none; width:100%; justify-content:flex-end; gap:10px;">
                    <button id="btn-simular-pase" type="button" class="btn waves-effect waves-light blue-grey darken-3" style="font-weight:700; font-size:0.78rem; height:38px; line-height:38px; border-radius:6px;">
                        <i class="material-icons left">science</i>Simular Pase (Dry-Run)
                    </button>
                    <button id="btn-ejecutar-pase" type="button" class="btn waves-effect waves-light green darken-3" style="font-weight:700; font-size:0.78rem; height:38px; line-height:38px; border-radius:6px;">
                        <i class="material-icons left">send</i>APLICAR PASE DE GRADO DEFINITIVO
                    </button>
                </div>

                <!-- Footer para Ciclo 2027 -->
                <div id="footer-ciclo-2027" style="display:none; width:100%; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button id="btn-simular-ciclo-2027" type="button" class="btn waves-effect waves-light blue-grey darken-3" style="font-weight:700; font-size:0.75rem; height:36px; line-height:36px; border-radius:6px;">
                            <i class="material-icons left">science</i>1. Simular Ciclo 2027 (Vista Previa)
                        </button>
                        <button id="btn-solo-archivar-2026" type="button" class="btn waves-effect waves-light deep-purple darken-2" style="font-weight:700; font-size:0.75rem; height:36px; line-height:36px; border-radius:6px;" title="Guarda o actualiza el historial 2026 de 1° a 5° sin borrar ni alterar las planillas actuales">
                            <i class="material-icons left">inventory_2</i>Solo Guardar Historial 2026 Ahora
                        </button>
                    </div>
                    <button id="btn-ejecutar-ciclo-2027" type="button" class="btn waves-effect waves-light teal darken-3" style="font-weight:800; font-size:0.76rem; height:38px; line-height:38px; border-radius:6px;">
                        <i class="material-icons left">rocket_launch</i>APLICAR APERTURA CICLO LECTIVO 2027
                    </button>
                </div>

                <!-- Footer para Sincronización -->
                <div id="footer-sync-sheets" style="display:none; width:100%; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <button id="btn-kill-switch-sync" type="button" class="btn waves-effect waves-light red darken-3" style="font-weight:700; font-size:0.75rem; height:36px; line-height:36px; border-radius:6px;">
                        <i class="material-icons left">cancel</i>🛑 PASE A PRODUCCIÓN (KILL-SWITCH)
                    </button>
                    <button id="btn-sync-ahora-manual" type="button" class="btn waves-effect waves-light teal darken-2" style="font-weight:700; font-size:0.75rem; height:36px; line-height:36px; border-radius:6px;">
                        <i class="material-icons left">sync</i>SINCRONIZAR AHORA
                    </button>
                </div>

            </div>
        </div>`;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    const modalEl = document.getElementById('modal-migracion');
    const isMobile = window.innerWidth <= 768;
    modalEl.style.height = isMobile ? '88vh' : '96vh';
    modalEl.style.maxHeight = isMobile ? '88vh' : '96vh';
    modalEl.style.width = '95%';
    const instance = M.Modal.init(modalEl);
    try { M.FormSelect.init(modalEl.querySelectorAll('select')); } catch (e) {}

    // ================================================================
    // CONTROL DE PESTAÑAS PRINCIPALES (CUATRIMESTRE VS PASE DE GRADO VS SYNC)
    // ================================================================
    function actualizarSelectoresAlcanceSync() {
        const selectAlcance = document.getElementById('sync-alcance-select');
        const wrapGrado = document.getElementById('sync-wrap-grado');
        const wrapSeccion = document.getElementById('sync-wrap-seccion');
        const wrapCuatri = document.getElementById('sync-wrap-cuatri');
        if (!selectAlcance) return;
        const val = selectAlcance.value;
        const mostrarFiltros = (val === 'grado');
        if (wrapGrado) wrapGrado.style.display = mostrarFiltros ? 'block' : 'none';
        if (wrapSeccion) wrapSeccion.style.display = mostrarFiltros ? 'block' : 'none';
        if (wrapCuatri) wrapCuatri.style.display = mostrarFiltros ? 'block' : 'none';
    }

    function sincronizarContextoPlanillaAbiertaEnUI() {
        const badgeActual = document.getElementById('sync-planilla-actual-badge');
        const selectAlcance = document.getElementById('sync-alcance-select');
        const selectGrado = document.getElementById('sync-grado-select');
        const selectSeccion = document.getElementById('sync-seccion-select');
        const selectCuatri = document.getElementById('sync-cuatri-select');

        const inputPlanilla = document.getElementById('select-planilla');
        const nombreActual = String(window.currentPlanillaNombre || (inputPlanilla && inputPlanilla.value) || '').trim();

        if (badgeActual) {
            if (nombreActual) {
                badgeActual.textContent = `Planilla abierta: ${nombreActual}`;
                badgeActual.style.background = '#dcfce7';
                badgeActual.style.color = '#166534';
                badgeActual.style.borderColor = '#bbf7d0';
            } else {
                badgeActual.textContent = 'Planilla actual: Ninguna seleccionada';
                badgeActual.style.background = '#f1f5f9';
                badgeActual.style.color = '#475569';
                badgeActual.style.borderColor = '#cbd5e1';
            }
        }

        if (nombreActual) {
            const norm = nombreActual.toUpperCase();
            const es2do = /2\s*(?:º|°|DO)?\s*CUAT|SEGUNDO\s*CUAT/i.test(norm);
            const sinCuat = norm.replace(/[12]\s*(?:RO|DO|ER|TO|º|°)?\s*CUATRIMESTRE/gi, '');
            const mGrado = sinCuat.match(/\b([1-6])\s*(?:RO|DO|TO|ER|MO|º|°)?\b/i);
            const sinEsp = sinCuat.replace(/\bESP\b/gi, '').trim();
            const mSec = sinEsp.match(/(?:^|\s)([A-L])(?:\s|$)/i);

            if (selectGrado && mGrado) selectGrado.value = mGrado[1];
            if (selectSeccion && mSec) selectSeccion.value = mSec[1].toUpperCase();
            if (selectCuatri) selectCuatri.value = es2do ? '2' : '1';
        } else if (selectAlcance && selectAlcance.value === 'actual') {
            selectAlcance.value = 'todas';
        }
        actualizarSelectoresAlcanceSync();
    }

    const selectAlcanceInit = document.getElementById('sync-alcance-select');
    if (selectAlcanceInit) {
        selectAlcanceInit.addEventListener('change', () => {
            selectAlcanceInit.dataset.userChanged = '1';
            actualizarSelectoresAlcanceSync();
        });
    }

    function cambiarModoMigracionPrincipal(modo) {
        const tabCuatri = document.getElementById('tab-btn-cuatrimestre');
        const tabPase = document.getElementById('tab-btn-pase-grado');
        const tabSync = document.getElementById('tab-btn-sync-sheets');
        const tab2027 = document.getElementById('tab-btn-ciclo-2027');
        const panelCuatri = document.getElementById('panel-modo-cuatrimestre');
        const panelPase = document.getElementById('panel-modo-pase-grado');
        const panelSync = document.getElementById('panel-modo-sync-sheets');
        const panel2027 = document.getElementById('panel-modo-ciclo-2027');
        const footerCuatri = document.getElementById('footer-cuatrimestre');
        const footerPase = document.getElementById('footer-pase-grado');
        const footerSync = document.getElementById('footer-sync-sheets');
        const footer2027 = document.getElementById('footer-ciclo-2027');

        [tabCuatri, tabPase, tabSync, tab2027].forEach(t => { if (t) t.classList.remove('active'); });
        [panelCuatri, panelPase, panelSync, panel2027, footerCuatri, footerPase, footerSync, footer2027].forEach(el => { if (el) el.style.display = 'none'; });

        if (modo === 'sync-sheets') {
            if (tabSync) tabSync.classList.add('active');
            if (panelSync) panelSync.style.display = 'block';
            if (footerSync) footerSync.style.display = 'flex';
            sincronizarContextoPlanillaAbiertaEnUI();
            actualizarEstadoSyncUI();
        } else if (modo === 'pase-grado') {
            if (tabPase) tabPase.classList.add('active');
            if (panelPase) panelPase.style.display = 'block';
            if (footerPase) footerPase.style.display = 'flex';
        } else if (modo === 'ciclo-2027') {
            if (tab2027) tab2027.classList.add('active');
            if (panel2027) panel2027.style.display = 'block';
            if (footer2027) footer2027.style.display = 'flex';
        } else {
            if (tabCuatri) tabCuatri.classList.add('active');
            if (panelCuatri) panelCuatri.style.display = 'block';
            if (footerCuatri) footerCuatri.style.display = 'block';
        }
    }
    window.cambiarModoMigracionPrincipal = cambiarModoMigracionPrincipal;

    document.getElementById('tab-btn-cuatrimestre').addEventListener('click', () => cambiarModoMigracionPrincipal('cuatrimestre'));
    document.getElementById('tab-btn-pase-grado').addEventListener('click', () => cambiarModoMigracionPrincipal('pase-grado'));
    document.getElementById('tab-btn-ciclo-2027')?.addEventListener('click', () => cambiarModoMigracionPrincipal('ciclo-2027'));

    // Activar modo inicial solicitado
    cambiarModoMigracionPrincipal(modoInicial);

    // ================================================================
    // LÓGICA DE PASE DE GRADO Y PROMOCIÓN ANUAL
    // ================================================================
    let listaAlumnosPaseActual = [];
    let gradoPaseOrigen = '';
    let seccionPaseOrigen = '';

    const btnCargarPase = document.getElementById('btn-cargar-alumnos-pase');
    const tablaPaseBody = document.getElementById('tabla-pase-body');
    const kpiContainer = document.getElementById('pase-kpi-container');
    const tablaWrapper = document.getElementById('pase-tabla-wrapper');
    const consolaPaseContainer = document.getElementById('pase-consola-container');
    const consolaPaseContent = document.getElementById('pase-consola-content');
    const btnAutoAsignar = document.getElementById('btn-auto-asignar-pase');
    const selectSeccionMasiva = document.getElementById('select-seccion-masiva');
    const checkTodosPase = document.getElementById('check-todos-pase');
    const btnSimularPase = document.getElementById('btn-simular-pase');
    const btnEjecutarPase = document.getElementById('btn-ejecutar-pase');

    async function cargarAlumnosParaPase() {
        const gradoEl = document.getElementById('pase-grado-origen');
        const seccionEl = document.getElementById('pase-seccion-origen');
        gradoPaseOrigen = String(gradoEl?.value || '2').trim();
        seccionPaseOrigen = String(seccionEl?.value || 'G').trim().toUpperCase();

        btnCargarPase.disabled = true;
        btnCargarPase.innerHTML = '<i class="material-icons left">loop</i>Cargando...';
        tablaPaseBody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:25px; color:#64748b;"><i class="material-icons" style="animation:spin 1s infinite linear; vertical-align:middle; margin-right:6px;">sync</i>Consultando base de datos y boletines de ' + gradoPaseOrigen + '° "' + seccionPaseOrigen + '"...</td></tr>';
        kpiContainer.style.display = 'none';
        tablaWrapper.style.display = 'block';
        consolaPaseContainer.style.display = 'none';

        try {
            let datos = null;
            if (typeof window.obtenerDatosCompletosBoletines === 'function') {
                try {
                    // Intenta primero 2do cuatrimestre, si no 1er cuatrimestre
                    datos = await window.obtenerDatosCompletosBoletines(gradoPaseOrigen, seccionPaseOrigen, true);
                } catch (e2) {
                    datos = await window.obtenerDatosCompletosBoletines(gradoPaseOrigen, seccionPaseOrigen, false);
                }
            }

            // Si no estuvo disponible o falló, consultar directamente por Supabase REST
            if (!datos || !datos.alumnos || datos.alumnos.length === 0) {
                datos = await cargarAlumnosDirectoDesdeSupabase(gradoPaseOrigen, seccionPaseOrigen);
            }

            listaAlumnosPaseActual = (datos && Array.isArray(datos.alumnos)) ? datos.alumnos : [];

            if (listaAlumnosPaseActual.length === 0) {
                tablaPaseBody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:25px; color:#b91c1c;">No se encontraron alumnos matriculados en ' + gradoPaseOrigen + '° "' + seccionPaseOrigen + '".</td></tr>';
                btnCargarPase.disabled = false;
                btnCargarPase.innerHTML = '<i class="material-icons left">search</i>Cargar Alumnos y Notas';
                return;
            }

            renderTablaPase();
            actualizarEstadisticasPase();
            kpiContainer.style.display = 'block';
            M.toast({ html: '✅ Se cargaron ' + listaAlumnosPaseActual.length + ' alumnos de ' + gradoPaseOrigen + '° "' + seccionPaseOrigen + '".', classes: 'green darken-2' });

        } catch (err) {
            console.error('[PaseDeGrado] Error cargando alumnos:', err);
            tablaPaseBody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:25px; color:#b91c1c;">Error: ' + escapeHtml(err.message) + '</td></tr>';
            M.toast({ html: '❌ Error al cargar: ' + err.message, classes: 'red darken-3' });
        } finally {
            btnCargarPase.disabled = false;
            btnCargarPase.innerHTML = '<i class="material-icons left">search</i>Cargar Alumnos y Notas';
        }
    }

    async function cargarAlumnosDirectoDesdeSupabase(grado, seccion) {
        const client = window.supabaseClient;
        if (!client) throw new Error('Cliente de Supabase no disponible.');

        const sufijos = { '1': '1RO', '2': '2DO', '3': '3RO', '4': '4TO', '5': '5TO', '6': '6TO' };
        const suf = sufijos[grado] || (grado + '°');
        const nombreBuscado = 'PLANILLAS ' + suf + ' ' + seccion;

        const { data: planillas, error: pErr } = await client
            .from('planillas')
            .select('id, nombre');

        if (pErr || !planillas || planillas.length === 0) {
            throw new Error('No se encontraron planillas en la base de datos: ' + (pErr?.message || 'Error'));
        }

        const resolver = (typeof window.resolverPlanillaSupabaseParaBoletin === 'function')
            ? window.resolverPlanillaSupabaseParaBoletin
            : (plList, g, s, es2) => {
                const reg = new RegExp('\\b(' + g + '(?:RO|DO|TO|ER|MO|°)?)\\s+' + s + '\\b', 'i');
                return plList.filter(p => !/ESP/i.test(p.nombre)).find(p => reg.test(p.nombre) && (es2 ? /CUAT/i.test(p.nombre) : !/CUAT/i.test(p.nombre)));
            };

        const planillaRegular = resolver(planillas, grado, seccion, true) || resolver(planillas, grado, seccion, false);

        if (!planillaRegular) {
            throw new Error('No se encontró la planilla regular para ' + grado + '° ' + seccion);
        }

        const planillaId = planillaRegular.id;
        const { data: matriculas, error: mErr } = await client
            .from('alumno_planillas')
            .select('numero_orden, activo, alumnos(dni, apellido, nombre, sexo)')
            .eq('planilla_id', planillaId)
            .eq('activo', true)
            .order('numero_orden', { ascending: true });

        if (mErr) throw mErr;

        const alumnosFormateados = (matriculas || []).map(m => {
            const al = m.alumnos || {};
            const dni = String(al.dni || '').trim();
            const apellido = String(al.apellido || '').trim();
            const nombre = String(al.nombre || '').trim();
            return {
                dni: dni,
                orden: m.numero_orden,
                apellido: apellido,
                nombre: nombre,
                nombreCompleto: (apellido && nombre) ? apellido + ', ' + nombre : (apellido || nombre || dni),
                sexo: al.sexo || '',
                proAnual: '0.00',
                situacionFinal: 'PROMOVIDO/A AL GRADO INMEDIATO SUPERIOR'
            };
        });

        return { grado, seccion, alumnos: alumnosFormateados };
    }

    function renderTablaPase() {
        tablaPaseBody.innerHTML = '';
        const gradoNum = parseInt(gradoPaseOrigen, 10);
        const gradoSig = gradoNum < 6 ? (gradoNum + 1) : 6;
        const gradoAnt = gradoNum > 1 ? (gradoNum - 1) : 1;

        listaAlumnosPaseActual.forEach((al, index) => {
            const dni = String(al.dni || '').trim();
            const orden = al.orden || (index + 1);
            const nombreCompleto = al.nombreCompleto || (al.apellido + ', ' + al.nombre);
            const sexo = String(al.sexo || '').toUpperCase();
            const pesoSexo = obtenerPesoSexoPase(sexo);
            const iconoSexo = pesoSexo === 1 ? '👦' : (pesoSexo === 2 ? '👧' : '👤');
            const colorSexo = pesoSexo === 1 ? '#0284c7' : (pesoSexo === 2 ? '#db2777' : '#64748b');

            const sit = normalizarTextoPase(al.situacionFinal || '');
            let claseBadge = 'badge-promovido';
            let textoBadge = 'PROMOVIDO';
            let accionDefault = 'PROMOVER';

            if (sit.includes('COLOQUIO') || sit.includes('COMPENSATORIA') || sit.includes('PENDIENTE')) {
                claseBadge = 'badge-coloquio';
                textoBadge = 'COLOQUIO';
                accionDefault = 'REPETIR';
            } else if (sit.includes('NO PROMOVIDO') || sit.includes('REPITE')) {
                claseBadge = 'badge-repite';
                textoBadge = 'REPETIR';
                accionDefault = 'REPETIR';
            } else {
                claseBadge = 'badge-promovido';
                textoBadge = 'PROMOVIDO';
                accionDefault = gradoNum === 6 ? 'EGRESADO' : 'PROMOVER';
            }

            const tr = document.createElement('tr');
            tr.dataset.dni = dni;
            tr.innerHTML = `
                <td style="text-align:center;">
                    <label><input type="checkbox" class="check-alumno-pase filled-in" data-dni="${dni}" checked="checked" /><span></span></label>
                </td>
                <td style="text-align:center; font-weight:700; color:#64748b;">${orden}</td>
                <td style="font-family:monospace; font-size:0.75rem; color:#334155;">${dni}</td>
                <td>
                    <div style="font-weight:600; color:#1e293b;">${escapeHtml(nombreCompleto)}</div>
                </td>
                <td style="text-align:center;">
                    <span style="font-size:0.75rem; font-weight:700; color:${colorSexo};">${iconoSexo} ${sexo || '-'}</span>
                </td>
                <td style="text-align:center; font-weight:700; color:#0f172a;">${al.proAnual || '-'}</td>
                <td style="text-align:center;">
                    <span class="badge-situacion ${claseBadge}">${textoBadge}</span>
                </td>
                <td>
                    <select class="select-accion-pase" data-dni="${dni}">
                        ${gradoNum < 6 ? `<option value="PROMOVER" ${accionDefault === 'PROMOVER' ? 'selected' : ''}>🟢 Pasar a ${gradoSig}°</option>` : ''}
                        <option value="REPETIR" ${accionDefault === 'REPETIR' ? 'selected' : ''}>🔴 Repetir en ${gradoNum}°</option>
                        ${gradoNum > 1 ? `<option value="ATRASAR" ${accionDefault === 'ATRASAR' ? 'selected' : ''}>🟠 Atrasar a ${gradoAnt}°</option>` : ''}
                        ${gradoNum === 6 ? `<option value="EGRESADO" ${accionDefault === 'EGRESADO' ? 'selected' : ''}>🎓 Egresado (Fin Primaria)</option>` : ''}
                        <option value="BAJA">⚪ Baja / Traslado</option>
                    </select>
                </td>
                <td style="text-align:center;">
                    <select class="select-seccion-pase" data-dni="${dni}">
                        ${['A','B','C','D','E','F','G','H','I','J','K','L'].map(sec => `
                            <option value="${sec}" ${sec === seccionPaseOrigen ? 'selected' : ''}>${sec}</option>
                        `).join('')}
                    </select>
                </td>
            `;
            tablaPaseBody.appendChild(tr);
        });

        // Eventos en selectores para recalcular KPIs si cambia
        document.querySelectorAll('.select-accion-pase').forEach(sel => {
            sel.addEventListener('change', actualizarEstadisticasPase);
        });
    }

    function actualizarEstadisticasPase() {
        const rows = document.querySelectorAll('#tabla-pase-body tr[data-dni]');
        let total = rows.length;
        let prom = 0;
        let rep = 0;
        let col = 0;

        rows.forEach(tr => {
            const selAccion = tr.querySelector('.select-accion-pase');
            const accion = selAccion ? selAccion.value : '';
            if (accion === 'PROMOVER' || accion === 'EGRESADO') prom++;
            else if (accion === 'REPETIR' || accion === 'ATRASAR') rep++;
            else col++;
        });

        document.getElementById('stat-total').innerText = total;
        document.getElementById('stat-promovidos').innerText = prom;
        document.getElementById('stat-repitentes').innerText = rep;
        document.getElementById('stat-coloquio').innerText = col;
    }

    // Auto-asignar masivo por situación
    btnAutoAsignar.addEventListener('click', () => {
        const gradoNum = parseInt(gradoPaseOrigen, 10);
        listaAlumnosPaseActual.forEach(al => {
            const dni = String(al.dni || '').trim();
            const tr = document.querySelector(`#tabla-pase-body tr[data-dni="${dni}"]`);
            if (!tr) return;

            const selAccion = tr.querySelector('.select-accion-pase');
            const sit = normalizarTextoPase(al.situacionFinal || '');
            if (sit.includes('NO PROMOVIDO') || sit.includes('REPITE') || sit.includes('COLOQUIO') || sit.includes('COMPENSATORIA')) {
                if (selAccion) selAccion.value = 'REPETIR';
            } else {
                if (selAccion) selAccion.value = gradoNum === 6 ? 'EGRESADO' : 'PROMOVER';
            }
        });
        actualizarEstadisticasPase();
        M.toast({ html: '⚡ Se aplicó la auto-asignación por situación académica.', classes: 'blue darken-2' });
    });

    // Cambiar división masiva
    selectSeccionMasiva.addEventListener('change', (e) => {
        const nuevaSec = e.target.value;
        if (!nuevaSec) return;
        document.querySelectorAll('#tabla-pase-body tr[data-dni]').forEach(tr => {
            const chk = tr.querySelector('.check-alumno-pase');
            if (chk && chk.checked) {
                const selSec = tr.querySelector('.select-seccion-pase');
                if (selSec) selSec.value = nuevaSec;
            }
        });
        M.toast({ html: 'División destino cambiada a "' + nuevaSec + '" para alumnos seleccionados.', classes: 'blue darken-2' });
    });

    // Checkbox maestro
    checkTodosPase.addEventListener('change', (e) => {
        const checked = e.target.checked;
        document.querySelectorAll('.check-alumno-pase').forEach(chk => { chk.checked = checked; });
    });

    btnCargarPase.addEventListener('click', cargarAlumnosParaPase);

    // ================================================================
    // OBTENCIÓN Y AGRUPACIÓN DE CANDIDATOS
    // ================================================================
    function recopilarCandidatosPase() {
        const gradoNum = parseInt(gradoPaseOrigen, 10);
        const candidatos = [];

        document.querySelectorAll('#tabla-pase-body tr[data-dni]').forEach(tr => {
            const chk = tr.querySelector('.check-alumno-pase');
            if (!chk || !chk.checked) return;

            const dni = tr.dataset.dni;
            const al = listaAlumnosPaseActual.find(a => String(a.dni || '').trim() === dni) || {};
            const accion = tr.querySelector('.select-accion-pase')?.value || 'PROMOVER';
            const seccionDestino = tr.querySelector('.select-seccion-pase')?.value || seccionPaseOrigen;

            let targetGrado = gradoNum;
            if (accion === 'PROMOVER') targetGrado = Math.min(6, gradoNum + 1);
            else if (accion === 'ATRASAR') targetGrado = Math.max(1, gradoNum - 1);
            else if (accion === 'REPETIR') targetGrado = gradoNum;

            candidatos.push({
                dni: dni,
                apellido: al.apellido || '',
                nombre: al.nombre || '',
                sexo: al.sexo || '',
                accion: accion,
                targetGrado: targetGrado,
                targetSeccion: seccionDestino,
                origenGrado: gradoNum,
                origenSeccion: seccionPaseOrigen
            });
        });

        return candidatos;
    }

    // ================================================================
    // SIMULACIÓN (DRY-RUN) DE PASE DE GRADO
    // ================================================================
    btnSimularPase.addEventListener('click', async () => {
        const candidatos = recopilarCandidatosPase();
        if (candidatos.length === 0) {
            M.toast({ html: '⚠️ No hay alumnos seleccionados para simular.', classes: 'orange darken-3' });
            return;
        }

        consolaPaseContainer.style.display = 'block';
        consolaPaseContent.innerHTML = '🧪 Iniciando simulación de ordenamiento por Varones y Mujeres...\n';

        // Agrupar por curso destino
        const gruposDestino = {};
        candidatos.forEach(c => {
            if (c.accion === 'EGRESADO' || c.accion === 'BAJA') {
                const key = c.accion;
                if (!gruposDestino[key]) gruposDestino[key] = [];
                gruposDestino[key].push(c);
            } else {
                const key = c.targetGrado + '° "' + c.targetSeccion + '"';
                if (!gruposDestino[key]) gruposDestino[key] = [];
                gruposDestino[key].push(c);
            }
        });

        let output = '';
        Object.keys(gruposDestino).sort().forEach(curso => {
            const lista = gruposDestino[curso];
            output += `\n=======================================================\n`;
            output += `📚 CURSO DESTINO: ${curso} (Total en lote: ${lista.length} alumnos)\n`;
            output += `=======================================================\n`;

            if (curso === 'EGRESADO' || curso === 'BAJA') {
                lista.forEach((al, idx) => {
                    output += `  [${al.accion}] ${al.dni} - ${al.apellido}, ${al.nombre}\n`;
                });
            } else {
                // Reordenar conforme a reglamento institucional
                lista.sort(compararAlumnosParaNuevoOrden);
                lista.forEach((al, idx) => {
                    const peso = obtenerPesoSexoPase(al.sexo);
                    const tagSexo = peso === 1 ? '[V]' : (peso === 2 ? '[M]' : '[?]');
                    output += `  ${idx + 1}. ${tagSexo} ${al.apellido}, ${al.nombre} (DNI: ${al.dni}) <- [${al.accion} desde ${al.origenGrado}° "${al.origenSeccion}"]\n`;
                });
            }
        });

        output += `\n✔ Simulación completada sin errores. Ningún dato fue modificado en la base de datos.\n`;
        consolaPaseContent.innerText = output;
        document.getElementById('pase-consola-resumen').innerText = candidatos.length + ' alumnos analizados en ' + Object.keys(gruposDestino).length + ' destino(s)';
        M.toast({ html: '🧪 Simulación completada. Revisa la vista previa de nóminas.', classes: 'blue-grey darken-3' });
    });

    // ================================================================
    // EJECUCIÓN DEFINITIVA DE PASE DE GRADO EN SUPABASE
    // ================================================================
    btnEjecutarPase.addEventListener('click', async () => {
        const candidatos = recopilarCandidatosPase();
        if (candidatos.length === 0) {
            M.toast({ html: '⚠️ No hay alumnos seleccionados.', classes: 'orange darken-3' });
            return;
        }

        const promCount = candidatos.filter(c => c.accion === 'PROMOVER').length;
        const repCount = candidatos.filter(c => c.accion === 'REPETIR').length;
        const atraCount = candidatos.filter(c => c.accion === 'ATRASAR').length;
        const egreCount = candidatos.filter(c => c.accion === 'EGRESADO').length;
        const bajaCount = candidatos.filter(c => c.accion === 'BAJA').length;

        const confirmMsg = `¿Confirmas el pase de grado definitivo para ${candidatos.length} alumno(s)?\n\n` +
            `• Promovidos a grado superior: ${promCount}\n` +
            `• Repitentes en el mismo grado: ${repCount}\n` +
            `• Atrasados a grado menor: ${atraCount}\n` +
            `• Egresados: ${egreCount}\n` +
            `• Bajas: ${bajaCount}\n\n` +
            `El sistema actualizará las matrículas en Supabase y reordenará las listas definitivas (Varones primero, Mujeres después).`;

        if (!window.confirm(confirmMsg)) return;

        btnEjecutarPase.disabled = true;
        btnSimularPase.disabled = true;
        btnEjecutarPase.innerHTML = '<i class="material-icons left">loop</i>APLICANDO PASE...';
        consolaPaseContainer.style.display = 'block';
        consolaPaseContent.innerHTML = '🚀 Iniciando actualización masiva de matrículas en Supabase...\n';

        try {
            const client = window.supabaseClient;
            if (!client) throw new Error('Cliente de Supabase no disponible.');

            // 1. Obtener todas las planillas de Supabase
            const { data: todasPlanillas, error: errPlan } = await client
                .from('planillas')
                .select('id, nombre');

            if (errPlan || !todasPlanillas) throw new Error('Error consultando planillas: ' + errPlan?.message);

            const resolverPlanillasCurso = (grado, seccion) => {
                const sufijos = { '1': '1RO', '2': '2DO', '3': '3RO', '4': '4TO', '5': '5TO', '6': '6TO' };
                const suf = sufijos[String(grado)] || (grado + '°');
                const reg = new RegExp('\\b(' + grado + '(?:RO|DO|TO|ER|MO|°)?|' + suf + ')\\s+' + seccion + '\\b', 'i');
                return todasPlanillas.filter(p => reg.test(p.nombre));
            };

            // Planillas del curso origen
            const planillasOrigen = resolverPlanillasCurso(gradoPaseOrigen, seccionPaseOrigen);
            const idsPlanillasOrigen = planillasOrigen.map(p => p.id);

            consolaPaseContent.innerHTML += `✔ Planillas de origen identificadas: ${planillasOrigen.length} hojas.\n`;

            // 2. Procesar cada alumno
            const cursosDestinoAfectados = new Set();

            for (const cand of candidatos) {
                // A. Desactivar en origen
                if (idsPlanillasOrigen.length > 0) {
                    await client
                        .from('alumno_planillas')
                        .update({ activo: false })
                        .in('planilla_id', idsPlanillasOrigen)
                        .eq('alumno_dni', cand.dni);
                }

                // B. Si es egresado o baja, desactivar en alumnos también
                if (cand.accion === 'EGRESADO' || cand.accion === 'BAJA') {
                    await client
                        .from('alumnos')
                        .update({ activo: false })
                        .eq('dni', cand.dni);
                    consolaPaseContent.innerHTML += `✔ Alumno ${cand.dni} (${cand.apellido}) registrado como ${cand.accion}.\n`;
                    continue;
                }

                // C. Si es PROMOVER, REPETIR o ATRASAR:
                const planillasDestino = resolverPlanillasCurso(cand.targetGrado, cand.targetSeccion);
                if (planillasDestino.length === 0) {
                    consolaPaseContent.innerHTML += `⚠️ Aviso: No se hallaron planillas para destino ${cand.targetGrado}° "${cand.targetSeccion}".\n`;
                    continue;
                }

                // Matricular en todas las planillas del curso destino (regular y materias especiales)
                for (const pDest of planillasDestino) {
                    await client
                        .from('alumno_planillas')
                        .upsert({
                            planilla_id: pDest.id,
                            alumno_dni: cand.dni,
                            activo: true,
                            oculto: false
                        }, { onConflict: 'planilla_id,alumno_dni' });
                }

                // Asegurar que el alumno esté activo
                await client
                    .from('alumnos')
                    .update({ activo: true, oculto: false })
                    .eq('dni', cand.dni);

                cursosDestinoAfectados.add(cand.targetGrado + '|' + cand.targetSeccion);
                consolaPaseContent.innerHTML += `✔ ${cand.dni} (${cand.apellido}) -> ${cand.accion} a ${cand.targetGrado}° "${cand.targetSeccion}" (${planillasDestino.length} planillas).\n`;
            }

            // 3. Reordenar y reasignar numero_orden reglamentario en todos los cursos destino afectados
            consolaPaseContent.innerHTML += `\n=======================================================\n`;
            consolaPaseContent.innerHTML += `⚖️ Reordenando nóminas destino (Varones A-Z primero, Mujeres A-Z después)...\n`;
            consolaPaseContent.innerHTML += `=======================================================\n`;

            for (const cursoKey of cursosDestinoAfectados) {
                const [cGrado, cSeccion] = cursoKey.split('|');
                const planillasCurso = resolverPlanillasCurso(cGrado, cSeccion);
                const regCurso = planillasCurso.find(p => !p.nombre.includes('ESP') && !p.nombre.includes('2 CUATRIMESTRE')) || planillasCurso[0];

                if (!regCurso) continue;

                // Obtener todos los alumnos activos del curso destino
                const { data: matriculasDest, error: errDestMat } = await client
                    .from('alumno_planillas')
                    .select('alumno_dni, alumnos(dni, apellido, nombre, sexo)')
                    .eq('planilla_id', regCurso.id)
                    .eq('activo', true);

                if (errDestMat || !matriculasDest) continue;

                const listaAlumnosDestino = matriculasDest.map(m => ({
                    dni: m.alumno_dni,
                    apellido: m.alumnos?.apellido || '',
                    nombre: m.alumnos?.nombre || '',
                    sexo: m.alumnos?.sexo || ''
                }));

                // Ordenamiento institucional
                listaAlumnosDestino.sort(compararAlumnosParaNuevoOrden);

                // Asignar y persistir nuevos números de orden secuenciales
                const idsTodasPlanillasCurso = planillasCurso.map(p => p.id);
                for (let i = 0; i < listaAlumnosDestino.length; i++) {
                    const nuevoOrden = i + 1;
                    const alDest = listaAlumnosDestino[i];

                    await client
                        .from('alumno_planillas')
                        .update({ numero_orden: nuevoOrden })
                        .in('planilla_id', idsTodasPlanillasCurso)
                        .eq('alumno_dni', alDest.dni);
                }

                consolaPaseContent.innerHTML += `✔ Curso ${cGrado}° "${cSeccion}": ${listaAlumnosDestino.length} alumnos ordenados reglamentariamente del 1 al ${listaAlumnosDestino.length}.\n`;
            }

            consolaPaseContent.innerHTML += `\n🎉 ¡Pase de grado completado con éxito total!\n`;
            M.toast({ html: '🎉 Pase de grado completado exitosamente.', classes: 'green darken-2' });

            // Recargar vista para reflejar cambios
            await cargarAlumnosParaPase();

        } catch (execErr) {
            console.error('[PaseDeGrado] Error crítico durante la ejecución:', execErr);
            consolaPaseContent.innerHTML += `\n❌ Error crítico: ${execErr.message}\n`;
            M.toast({ html: '❌ Error: ' + execErr.message, classes: 'red darken-3' });
        } finally {
            btnEjecutarPase.disabled = false;
            btnSimularPase.disabled = false;
            btnEjecutarPase.innerHTML = '<i class="material-icons left">send</i>APLICAR PASE DE GRADO DEFINITIVO';
        }
    });

    // ================================================================
    // LOGICA EXISTENTE DE MIGRACIÓN CUATRIMESTRAL (PRESERVADA 100%)
    // ================================================================
    const btnEjecutar = document.getElementById('btn-ejecutar-migracion');
    const consolaLogs = document.getElementById('consola-logs');
    const tablaBody = document.getElementById('tabla-auditoria-body');
    const selectMateriaEspecial = document.getElementById('migracion-materia-especial');
    let migracionEnCurso = false;
    let masterLogs = []; 
    let masterDetails = [];

    function poblarMateriasEspeciales(gradoSeleccionado) {
        const materias = typeof window.getSpecialSubjectsList === 'function' ? window.getSpecialSubjectsList() : [];
        const grado = Number(gradoSeleccionado);
        const getGrades = typeof window.getGradesForSubject === 'function' ? window.getGradesForSubject : null;
        const materiasDisponibles = Number.isInteger(grado) && grado > 0 && getGrades
            ? materias.filter(materia => getGrades(materia.id).includes(grado))
            : materias;

        if (!selectMateriaEspecial) return;
        selectMateriaEspecial.innerHTML = '<option value="">Sin materia especial</option>';
        materiasDisponibles.forEach(materia => {
            const option = document.createElement('option');
            option.value = materia.id;
            option.textContent = (materia.icon || '📚') + ' ' + materia.name;
            selectMateriaEspecial.appendChild(option);
        });

        if (typeof M !== 'undefined' && M.FormSelect) {
            const formSelectInstance = M.FormSelect.getInstance(selectMateriaEspecial);
            if (formSelectInstance) formSelectInstance.destroy();
            M.FormSelect.init(selectMateriaEspecial);
        }
    }

    const gradoSelect = document.getElementById('migracion-grado');
    poblarMateriasEspeciales(gradoSelect ? gradoSelect.value : '');
    if (gradoSelect) {
        gradoSelect.addEventListener('change', () => poblarMateriasEspeciales(gradoSelect.value));
    }

    function updateTracker(stepIndex, percent) {
        const dryRunMode = !!(document.getElementById('migracion-dryrun')?.checked);
        const step2 = document.getElementById('step-2');
        const step3 = document.getElementById('step-3');
        const trackerBar = document.getElementById('tracker-bar');
        const trackerText = document.getElementById('tracker-text');
        const safePercent = Math.min(100, Math.max(0, Number(percent) || 0));

        if (step2) step2.style.display = dryRunMode ? 'none' : '';
        if (step3) step3.style.display = dryRunMode ? 'none' : '';

        document.getElementById('tracker-container').style.display = 'block';
        document.getElementById('resultados-container').style.display = 'flex';
        trackerBar.dataset.percent = String(safePercent);
        trackerBar.style.width = safePercent + '%';
        trackerText.innerText = safePercent + '% Complete';
        for(let i=0; i<=4; i++) {
            const stepEl = document.getElementById('step-'+i);
            if (!stepEl) continue;
            if (dryRunMode && (i === 2 || i === 3)) continue;
            if(i <= stepIndex) stepEl.classList.add('active');
            else stepEl.classList.remove('active');
        }
    }

    function addLog(type, section, labelStr, title, message, techDetail) {
        if(type === 'success') {
            masterLogs = masterLogs.filter(l => !(l.sec === section && l.type !== 'success'));
        }
        masterLogs.push({ type, sec: section, label: labelStr, title, msg: message, detail: techDetail });
        renderLogs();
    }

    function renderLogs() {
        const activeFilter = document.querySelector('.filter-btn.active')?.getAttribute('data-filter') || 'all';
        consolaLogs.innerHTML = '';
        masterLogs.forEach(log => {
            if(activeFilter === 'success' && log.type !== 'success') return;
            if(activeFilter === 'warning' && (log.type === 'success')) return;

            let icon = 'info';
            if(log.type === 'success') icon = 'check_circle';
            if(log.type === 'warning') icon = 'warning';
            if(log.type === 'error') icon = 'cancel';

            const card = document.createElement('div');
            card.className = 'diag-card card-' + log.type;
            card.innerHTML = `
                <div class="diag-side">"${log.sec}"<br><span style="font-size:0.65rem; font-weight:800;">${log.label}</span></div>
                <div class="diag-content">
                    <i class="material-icons diag-icon">${icon}</i>
                    <div style="flex: 1;">
                        <span class="diag-title">${log.title}</span>
                        <span>${escapeHtml(log.msg)}</span>
                        ${log.detail ? `<div class="tech-detail">Motivo: ${escapeHtml(log.detail)}</div>` : ''}
                    </div>
                </div>
            `;
            consolaLogs.appendChild(card);
        });
        consolaLogs.scrollTop = consolaLogs.scrollHeight;
    }

    function renderTablaAuditoria() {
        tablaBody.innerHTML = '';
        if(masterDetails.length === 0) {
            tablaBody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:#888; padding: 15px;">No se registraron planillas procesadas.</td></tr>';
            return;
        }

        const vistas = new Set();
        masterDetails.forEach(d => {
            const key = d.origen + '|' + d.destinoId;
            if (vistas.has(key)) return;
            vistas.add(key);
            
            const link = d.destinoId ? `<a href="https://docs.google.com/spreadsheets/d/${d.destinoId}/edit" target="_blank" style="margin-left:6px; color: #1976d2; font-weight: 600; display:inline-flex; align-items:center;"><i class="material-icons" style="font-size:14px; vertical-align:middle; margin-right:2px;">open_in_new</i>Abrir</a>` : '';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="padding: 6px 10px; border-bottom: 1px solid #f0f0f0;">${escapeHtml(d.origen)}</td>
                <td style="padding: 6px 10px; border-bottom: 1px solid #f0f0f0;">${escapeHtml(d.destinoName || d.destinoId)}${link}</td>
                <td style="text-align:right; padding: 6px 10px; border-bottom: 1px solid #f0f0f0; font-weight: 600;">${d.filas}</td>
            `;
            tablaBody.appendChild(tr);
        });
    }

    function cambiarPestaniaMigracion(tabName) {
        document.querySelectorAll('.tab-migracion').forEach(tab => {
            const isActive = tab.getAttribute('data-tab') === tabName;
            tab.classList.toggle('active', isActive);
            tab.style.background = isActive ? '#4a148c' : '#fff';
            tab.style.color = isActive ? 'white' : '#444';
            tab.style.borderColor = isActive ? '#4a148c' : '#d0d0d0';
        });

        const panelConsola = document.getElementById('panel-consola');
        const panelDetalle = document.getElementById('panel-detalle');
        if (panelConsola) panelConsola.style.display = tabName === 'consola' ? 'block' : 'none';
        if (panelDetalle) panelDetalle.style.display = tabName === 'detalle' ? 'block' : 'none';
    }

    document.querySelectorAll('.tab-migracion').forEach(btn => {
        btn.addEventListener('click', () => cambiarPestaniaMigracion(btn.getAttribute('data-tab')));
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderLogs();
        });
    });

    document.getElementById('toggle-tech')?.addEventListener('change', (e) => {
        consolaLogs.classList.toggle('show-tech', e.target.checked);
    });

    btnEjecutar.addEventListener('click', async () => {
        if (migracionEnCurso) return;
        const gradoEl = document.getElementById('migracion-grado');
        const seccionEl = document.getElementById('migracion-seccion');
        const grado = gradoEl?.value;
        if (!grado) {
            M.toast({ html: '⚠️ El campo Grado es obligatorio.', classes: 'orange darken-3' });
            return;
        }

        const seccion = seccionEl?.value ? seccionEl.value.trim().toUpperCase() : '';
        const dryRun = !!(document.getElementById('migracion-dryrun')?.checked);
        const confirmTxt = dryRun
            ? `¿SIMULAR migración de ${grado}° ${seccion ? '"' + seccion + '"' : 'todas las secciones'} al 2do Cuatrimestre?`
            : `¿Migrar ${grado}° ${seccion ? '"' + seccion + '"' : 'todas las secciones'} al 2do Cuatrimestre?`;

        if (!window.confirm(confirmTxt)) return;

        migracionEnCurso = true;
        btnEjecutar.disabled = true;
        btnEjecutar.innerHTML = '<i class="material-icons left">loop</i>PROCESANDO...';
        masterLogs = [];
        masterDetails = [];
        renderLogs();
        renderTablaAuditoria();
        updateTracker(0, 10);

        try {
            const emailActual = sessionStorage.getItem('misericordia_sesion') || '';
            const items = seccion ? [{ grado, seccion }] : ['A','B','C','D','E','F','G','H','I','J','K','L'].map(s => ({ grado, seccion: s }));
            const APPS_SCRIPT_URL = (window.APPS_SCRIPT_API_URLS && window.APPS_SCRIPT_API_URLS[0]) || 'https://script.google.com/macros/s/AKfycbyAjxyFWJZTIqvYo2bfq1vNDlEaIMHrqo9Zqb96SnRHy4WWJrIa7XeUsIlDwo0N-JuZYA/exec';
            const API_URL = window.API_URL || window.APP_API_URL || APPS_SCRIPT_URL;

            let completadas = 0;
            for (const it of items) {
                const label = it.grado + '° ' + it.seccion;
                addLog('info', label, 'PROCESANDO', 'MIGRACIÓN CUATRIMESTRAL', 'Copiando datos, permisos y candados...', '');

                const payload = {
                    action: "migrarDatosCuatrimestreREST",
                    payload: {
                        migrationType: 'regular',
                        grado: it.grado,
                        seccion: it.seccion,
                        userEmail: emailActual,
                        options: { dryRun: dryRun, paso: 'completo' }
                    }
                };

                const resp = await fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload)
                });
                const resData = await resp.json();
                const res = resData.data || resData;

                if (res && res.success !== false) {
                    addLog('success', label, 'ÉXITO', 'MIGRACIÓN COMPLETADA', res.message || 'Copiado exitosamente.', '');
                    if (res.details) masterDetails.push(...res.details);
                } else {
                    addLog('warning', label, 'ATENCIÓN', 'FALLO O SIN REGISTROS', res?.message || 'Sin datos para migrar.', '');
                }
                completadas++;
                updateTracker(4, Math.round((completadas / items.length) * 100));
            }

            renderTablaAuditoria();
            M.toast({ html: '✅ Proceso cuatrimestral finalizado.', classes: 'green darken-2' });

        } catch (err) {
            M.toast({ html: '❌ Error: ' + err.message, classes: 'red darken-3' });
        } finally {
            migracionEnCurso = false;
            btnEjecutar.disabled = false;
            btnEjecutar.innerHTML = '<i class="material-icons left">flash_on</i>EJECUTAR MIGRACIÓN';
        }
    });

    
    const AUDIT_SYNC_URL = 'https://iqnmysppdoytbxipvfhr.supabase.co';
    const AUDIT_SYNC_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlxbm15c3BwZG95dGJ4aXB2ZmhyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNDcxODYsImV4cCI6MjEwNzcyMzE4Nn0.FUjjn_GfhIBbH-Et_CGyxrip5jqxTvj5yRWwKmerpec';

    async function obtenerUltimoEstadoSyncDesdeSupabaseUI() {
        try {
            const resp = await fetch(
                `${AUDIT_SYNC_URL}/rest/v1/auditoria?planilla_id=eq.SYNC_SHEETS_GLOBAL&order=created_at.desc&limit=1`,
                {
                    headers: {
                        apikey: AUDIT_SYNC_KEY,
                        Authorization: `Bearer ${AUDIT_SYNC_KEY}`
                    }
                }
            );
            if (!resp.ok) return null;
            const rows = await resp.json();
            if (!Array.isArray(rows) || rows.length === 0) return null;
            const row = rows[0];
            let info = {};
            try { info = JSON.parse(row.cambios || '{}'); } catch (_) {}
            return {
                fechaIso: info.fechaIso || row.created_at || null,
                exitosa: info.exitosa !== undefined ? Boolean(info.exitosa) : row.dni_alumno === 'EXITOSA',
                exitosas: Number(info.exitosas || 0),
                fallidas: Number(info.fallidas || 0),
                totalDetectadas: Number(info.totalDetectadas || 0),
                origen: info.origen || row.hoja || 'MANUAL (Web)',
                detalle: info.detalle || '',
                errores: Array.isArray(info.errores) ? info.errores : [],
                estadoTag: row.dni_alumno || (info.exitosa ? 'EXITOSA' : 'FALLIDA')
            };
        } catch (_) {
            return null;
        }
    }

    async function registrarEstadoSyncEnSupabaseUI({ fechaIso, exitosa, exitosas, fallidas, totalDetectadas, origen, detalle, errores }) {
        try {
            const erroresLimpios = Array.isArray(errores)
                ? errores.slice(0, 100).map(e => ({
                    planillaId: e.planillaId ?? null,
                    spreadsheetId: String(e.spreadsheetId || ''),
                    nombre: String(e.nombre || 'Sin nombre').slice(0, 140),
                    etapa: String(e.etapa || 'Sincronización').slice(0, 80),
                    motivo: String(e.motivo || '').slice(0, 220),
                    detalleTecnico: String(e.detalleTecnico || '').slice(0, 300),
                    hora: String(e.hora || '')
                }))
                : [];

            await fetch(`${AUDIT_SYNC_URL}/rest/v1/auditoria`, {
                method: 'POST',
                headers: {
                    apikey: AUDIT_SYNC_KEY,
                    Authorization: `Bearer ${AUDIT_SYNC_KEY}`,
                    'Content-Type': 'application/json',
                    Prefer: 'return=minimal'
                },
                body: JSON.stringify({
                    usuario: 'sistema-sync-sheets',
                    planilla_id: 'SYNC_SHEETS_GLOBAL',
                    nombre_planilla: 'Sincronización Google Sheets ➔ Supabase',
                    hoja: origen || 'MANUAL (Web)',
                    dni_alumno: exitosa ? 'EXITOSA' : (exitosas > 0 ? 'PARCIAL' : 'FALLIDA'),
                    cambios: JSON.stringify({
                        fechaIso: fechaIso || new Date().toISOString(),
                        exitosa: Boolean(exitosa),
                        exitosas: Number(exitosas || 0),
                        fallidas: Number(fallidas || 0),
                        totalDetectadas: Number(totalDetectadas || 0),
                        origen: origen || 'MANUAL (Web)',
                        detalle: detalle || '',
                        errores: erroresLimpios
                    })
                })
            });
        } catch (_) {}
    }
    window.registrarEstadoSyncEnSupabaseUI = registrarEstadoSyncEnSupabaseUI;

    function renderizarPanelErroresSyncUI(errores, fallidasReportadas = 0, metaInfo = null) {
        const panel = document.getElementById('sync-errores-panel');
        const titulo = document.getElementById('sync-errores-titulo');
        const lista = document.getElementById('sync-errores-lista');
        const btnRetry = document.getElementById('btn-sync-reintentar-errores');
        const btnCopiar = document.getElementById('btn-sync-copiar-errores');

        const listaErr = Array.isArray(errores) ? errores : [];
        window._ultimosErroresSyncSheets = listaErr;

        if (!panel || !lista) return;

        const cantTotal = listaErr.length || Number(fallidasReportadas || 0);
        if (cantTotal === 0) {
            panel.style.display = 'none';
            lista.innerHTML = '';
            return;
        }

        panel.style.display = 'block';
        if (titulo) {
            titulo.textContent = `Errores de la última sincronización (${cantTotal})`;
        }

        if (listaErr.length === 0 && fallidasReportadas > 0) {
            if (btnRetry) btnRetry.style.display = 'none';
            if (btnCopiar) btnCopiar.style.display = 'none';
            lista.innerHTML = `
                <div style="padding:12px 14px; background:#fffbeb; color:#92400e; font-size:0.78rem; line-height:1.45;">
                    <strong>Sin detalle guardado para esa ejecución:</strong> La sincronización anterior registró <strong>${Number(fallidasReportadas)} error(es)</strong> antes de habilitar el registro detallado${metaInfo && metaInfo.origen ? ` (${escapeHtml(metaInfo.origen)})` : ''}.
                    A partir de la próxima sincronización, aquí aparecerá cada planilla fallida con su etapa y motivo exacto.
                </div>`;
            return;
        }

        if (btnCopiar) btnCopiar.style.display = 'inline-flex';
        const tieneReintentables = listaErr.some(e => e && (e.planillaId || e.spreadsheetId || (e.nombre && e.nombre !== 'Error general')));
        if (btnRetry) btnRetry.style.display = tieneReintentables ? 'inline-flex' : 'none';

        const filasHtml = listaErr.map((e, idx) => {
            const nombreTxt = escapeHtml(e.nombre || 'Sin nombre');
            const etapaTxt = escapeHtml(e.etapa || 'Sincronización');
            const motivoTxt = escapeHtml(e.motivo || 'Error desconocido');
            const detalleTecRaw = String(e.detalleTecnico || '').trim();
            const mostrarDetalleTec = detalleTecRaw && detalleTecRaw !== String(e.motivo || '').trim();
            const horaTxt = e.hora ? `<span style="color:#94a3b8; font-size:0.68rem; margin-left:6px;">(${escapeHtml(e.hora)})</span>` : '';
            const linkSheet = e.spreadsheetId
                ? `<div style="margin-top:2px;"><a href="https://docs.google.com/spreadsheets/d/${encodeURIComponent(e.spreadsheetId)}/edit" target="_blank" rel="noopener noreferrer" style="font-size:0.7rem; color:#0369a1; font-weight:600; display:inline-flex; align-items:center; gap:2px;"><i class="material-icons" style="font-size:13px;">open_in_new</i>Abrir Sheet</a></div>`
                : '';
            const detalleHtml = mostrarDetalleTec
                ? `<div style="margin-top:3px; font-family:monospace; font-size:0.69rem; color:#64748b; word-break:break-word;">${escapeHtml(detalleTecRaw)}</div>`
                : '';

            return `
                <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:7px 8px; font-size:0.74rem; color:#64748b; vertical-align:top; text-align:center; width:34px;">${idx + 1}</td>
                    <td style="padding:7px 8px; font-size:0.76rem; color:#0f172a; vertical-align:top; min-width:170px;">
                        <div style="font-weight:700;">${nombreTxt}</div>
                        ${linkSheet}
                    </td>
                    <td style="padding:7px 8px; vertical-align:top; white-space:nowrap;">
                        <span style="display:inline-block; background:#fee2e2; color:#991b1b; border:1px solid #fecaca; border-radius:4px; padding:2px 6px; font-size:0.68rem; font-weight:700;">${etapaTxt}</span>
                    </td>
                    <td style="padding:7px 8px; font-size:0.76rem; vertical-align:top;">
                        <div style="font-weight:700; color:#991b1b;">${motivoTxt}${horaTxt}</div>
                        ${detalleHtml}
                    </td>
                </tr>`;
        }).join('');

        lista.innerHTML = `
            <table style="width:100%; border-collapse:collapse;">
                <thead>
                    <tr style="background:#f8fafc; border-bottom:1px solid #e2e8f0;">
                        <th style="padding:6px 8px; font-size:0.68rem; color:#475569; text-transform:uppercase; text-align:center;">#</th>
                        <th style="padding:6px 8px; font-size:0.68rem; color:#475569; text-transform:uppercase;">Planilla</th>
                        <th style="padding:6px 8px; font-size:0.68rem; color:#475569; text-transform:uppercase;">Etapa</th>
                        <th style="padding:6px 8px; font-size:0.68rem; color:#475569; text-transform:uppercase;">Motivo y detalle</th>
                    </tr>
                </thead>
                <tbody>${filasHtml}</tbody>
            </table>`;
    }
    window.renderizarPanelErroresSyncUI = renderizarPanelErroresSyncUI;

    async function actualizarEstadoSyncUI() {
        const statusEl = document.getElementById('sync-ui-status');
        const timeEl = document.getElementById('sync-ui-last-time');
        const resultEl = document.getElementById('sync-ui-result');
        const countEl = document.getElementById('sync-ui-count');

        if (statusEl) {
            statusEl.innerText = '🟢 ACTIVO (Diario 03:00 AM + Manual)';
            statusEl.style.color = '#15803d';
        }

        const remoto = await obtenerUltimoEstadoSyncDesdeSupabaseUI();
        if (remoto && remoto.fechaIso) {
            const dt = new Date(remoto.fechaIso);
            const fechaStr = dt.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
            const horaStr = dt.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
            if (timeEl) {
                timeEl.innerText = `${fechaStr} · ${horaStr}`;
            }
            if (resultEl) {
                const esAuto = /autom[aá]tica/i.test(remoto.origen || '');
                const tipoTxt = esAuto ? 'Automática' : 'Manual';
                if (remoto.exitosa && remoto.fallidas === 0) {
                    resultEl.innerText = `✅ Exitosa (${tipoTxt})`;
                    resultEl.style.color = '#15803d';
                } else {
                    const msgBase = remoto.exitosas > 0
                        ? `⚠️ Con ${remoto.fallidas} error(es) (${tipoTxt})`
                        : `❌ Fallida (${tipoTxt})`;
                    resultEl.style.color = remoto.exitosas > 0 ? '#b45309' : '#b91c1c';
                    resultEl.innerHTML = `${escapeHtml(msgBase)} <a href="javascript:void(0)" id="link-ver-errores-sync" style="margin-left:6px; text-decoration:underline; color:#b91c1c; font-weight:800;">Ver detalle</a>`;
                    const linkErr = document.getElementById('link-ver-errores-sync');
                    if (linkErr) {
                        linkErr.addEventListener('click', () => {
                            const panelErr = document.getElementById('sync-errores-panel');
                            if (panelErr) {
                                panelErr.style.display = 'block';
                                panelErr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }
                        });
                    }
                }
            }
            if (countEl) {
                countEl.innerText = String(remoto.exitosas || 0);
            }
            renderizarPanelErroresSyncUI(remoto.errores || [], remoto.fallidas || 0, remoto);
            return;
        }

        if (timeEl) timeEl.innerText = 'Aún no ejecutado';
        if (resultEl) {
            resultEl.innerText = 'Sin registros aún';
            resultEl.style.color = '#64748b';
        }
        renderizarPanelErroresSyncUI([], 0);
    }
    window.actualizarEstadoSyncUI = actualizarEstadoSyncUI;

    const btnTabSync = document.getElementById('tab-btn-sync-sheets');
    if (btnTabSync) {
        btnTabSync.addEventListener('click', () => cambiarModoMigracionPrincipal('sync-sheets'));
    }

    const btnKillSwitch = document.getElementById('btn-kill-switch-sync');
    if (btnKillSwitch) {
        btnKillSwitch.addEventListener('click', async () => {
            const statusEl = document.getElementById('sync-ui-status');
            const estaActivo = statusEl && statusEl.innerText.includes('ACTIVO');

            const msg = estaActivo
                ? '¿Confirmas el PASE A PRODUCCIÓN DEFINITIVO?\n\nAl activar el Kill-Switch, la sincronización automática desde Google Sheets se detendrá para siempre. Ninguna edición en Google Sheets impactará Supabase, protegiendo las notas cargadas en la web.'
                : '¿Deseas reactivar el sincronizador automático desde Google Sheets hacia Supabase?';

            if (!window.confirm(msg)) return;

            btnKillSwitch.disabled = true;
            try {
                const res = await fetch('/api/sync-sheets/toggle', { method: 'POST' });
                const data = await res.json();
                M.toast({ html: data.mensaje || 'Estado actualizado.', classes: data.enabled ? 'green darken-2' : 'orange darken-3' });
                await actualizarEstadoSyncUI();
                const consolaContent = document.getElementById('sync-consola-content');
                if (consolaContent) {
                    consolaContent.innerHTML += `\n> [${new Date().toLocaleTimeString('es-AR')}] ${data.mensaje}`;
                    consolaContent.scrollTop = consolaContent.scrollHeight;
                }
            } catch (err) {
                M.toast({ html: 'Error al cambiar estado: ' + err.message, classes: 'red darken-3' });
            } finally {
                btnKillSwitch.disabled = false;
            }
        });
    }

    const btnSyncManual = document.getElementById('btn-sync-ahora-manual');
    if (btnSyncManual) {
        btnSyncManual.addEventListener('click', async () => {
            await ejecutarSincronizacionManualSheetsUI();
        });
    }

    const btnCopiarErroresSync = document.getElementById('btn-sync-copiar-errores');
    if (btnCopiarErroresSync) {
        btnCopiarErroresSync.addEventListener('click', async () => {
            const errs = Array.isArray(window._ultimosErroresSyncSheets) ? window._ultimosErroresSyncSheets : [];
            if (errs.length === 0) {
                M.toast({ html: 'No hay errores detallados para copiar.', classes: 'orange darken-3' });
                return;
            }
            const texto = errs.map((e, i) =>
                `${i + 1}. ${e.nombre || 'Sin nombre'} | Etapa: ${e.etapa || 'Sincronización'} | Motivo: ${e.motivo || ''}${e.detalleTecnico && e.detalleTecnico !== e.motivo ? ` | Detalle: ${e.detalleTecnico}` : ''}`
            ).join('\n');
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(texto);
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = texto;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                }
                M.toast({ html: `📋 Se copiaron ${errs.length} error(es) al portapapeles.`, classes: 'teal darken-2' });
            } catch (eCopy) {
                M.toast({ html: 'No se pudo copiar al portapapeles: ' + eCopy.message, classes: 'red darken-3' });
            }
        });
    }

    const btnReintentarErroresSync = document.getElementById('btn-sync-reintentar-errores');
    if (btnReintentarErroresSync) {
        btnReintentarErroresSync.addEventListener('click', async () => {
            if (typeof window.reintentarPlanillasFallidasSyncUI === 'function') {
                await window.reintentarPlanillasFallidasSyncUI();
            }
        });
    }

    // ================================================================
    // LÓGICA DE APERTURA CICLO LECTIVO 2027 (INSCRIPTOS + HISTORIAL 2026)
    // ================================================================
    let listaCandidatos2027 = [];
    let ciclo2027EnCurso = false;

    const btnCargarComp2027 = document.getElementById('btn-cargar-comparativa-2027');
    const tabla2027Body = document.getElementById('c2027-tabla-body');
    const kpiBar2027 = document.getElementById('c2027-kpi-bar');
    const consola2027Container = document.getElementById('c2027-consola-container');
    const consola2027Content = document.getElementById('c2027-consola-content');
    const consola2027Resumen = document.getElementById('c2027-consola-resumen');
    const filtroEstado2027 = document.getElementById('c2027-filtro-estado');
    const filtroGrado2027 = document.getElementById('c2027-filtro-grado');
    const filtroSeccion2027 = document.getElementById('c2027-filtro-seccion');
    const filtroTexto2027 = document.getElementById('c2027-filtro-texto');
    const checkTodos2027 = document.getElementById('c2027-check-todos');

    function logConsola2027(msg) {
        if (!consola2027Content) return;
        consola2027Container.style.display = 'block';
        consola2027Content.textContent += `[${new Date().toLocaleTimeString('es-AR')}] ${msg}\n`;
        consola2027Content.scrollTop = consola2027Content.scrollHeight;
    }

    function evaluarConsistenciaGrado2027(c) {
        if (!c || c.categoria !== 'INSCRIPTO_PORTAL' || c.accion2027 !== 'CARGAR_2027' || c.grado2026 == null) {
            return { tipo: 'OK', corregible: false, gradoEsperado: null, label: '' };
        }
        const g26 = Number(c.grado2026);
        const g27 = Number(c.targetGrado);
        if (g26 >= 1 && g26 <= 5) {
            if (g27 === g26) {
                return {
                    tipo: 'MISMO_GRADO',
                    corregible: true,
                    gradoEsperado: g26 + 1,
                    label: `Repitió el mismo grado que en 2026 (${g26}°). Corresponde ${g26 + 1}°`
                };
            }
            if (g27 < g26) {
                return {
                    tipo: 'GRADO_INFERIOR',
                    corregible: true,
                    gradoEsperado: g26 + 1,
                    label: `Grado 2027 (${g27}°) inferior al cursado en 2026 (${g26}°). Corresponde ${g26 + 1}°`
                };
            }
            if (g27 > g26 + 1) {
                return {
                    tipo: 'GRADO_SALTADO',
                    corregible: false,
                    gradoEsperado: g26 + 1,
                    label: `Saltó grado: cursó ${g26}° en 2026 y figura en ${g27}° (esperado ${g26 + 1}°)`
                };
            }
            return { tipo: 'OK', corregible: false, gradoEsperado: g26 + 1, label: '' };
        }
        if (g26 === 6) {
            return {
                tipo: 'EGRESADO_REINSCRIPTO',
                corregible: false,
                gradoEsperado: null,
                label: 'Cursó 6° en 2026 y volvió a inscribirse en el portal (verificar si egresó o repite 6°)'
            };
        }
        return { tipo: 'OK', corregible: false, gradoEsperado: null, label: '' };
    }

    function ordenarCandidatos2027(lista) {
        const pesoCat = { 'INSCRIPTO_PORTAL': 1, 'NO_INSCRIPTO_2026': 2, 'EGRESADO_6TO': 3 };
        return lista.sort((a, b) => {
            if (pesoCat[a.categoria] !== pesoCat[b.categoria]) return pesoCat[a.categoria] - pesoCat[b.categoria];
            if (a.targetGrado !== b.targetGrado) return (a.targetGrado || 9) - (b.targetGrado || 9);
            if (a.targetSeccion !== b.targetSeccion) return String(a.targetSeccion || '').localeCompare(String(b.targetSeccion || ''));
            return compararAlumnosParaNuevoOrden(a, b);
        });
    }

    function mapearFichaInscriptoADatosHoja(studentData, dni, apellido, nombre, sexo, fechaNac, targetGrado, targetSeccion) {
        const sd = (studentData && typeof studentData === 'object') ? studentData : {};
        const datos = {
            'DNI': String(dni || '').trim(),
            'APELLIDO': String(apellido || sd['apellido completo'] || sd.apellido || '').trim(),
            'NOMBRE': String(nombre || sd['nombre completo'] || sd.nombre || '').trim(),
            'GRADO': targetGrado ? `${targetGrado}°` : '',
            'SECCION': String(targetSeccion || '').trim().toUpperCase(),
            'SEXO': String(sexo || sd.sexo || '').trim().toUpperCase(),
            'LUGAR DE NAC.': String(sd['lugar de nacimiento'] || '').trim(),
            'FECHA DE NAC': String(fechaNac || sd['fecha de nacimiento'] || '').trim(),
            'DIRECCIÓN': String(sd.domicilio || sd.direccion || '').trim(),
            'LUGAR DE BAUTISMO': String(sd['lugar de bautismo'] || '').trim(),
            'FECHA DE BAUTISMO': String(sd['fecha de bautismo'] || '').trim(),
            'APELLIDO Y NOMBRE PROGENITOR A': String(sd['apellido y nombre progenitor a'] || '').trim(),
            'DNI PROG A': String(sd['dni progenitor a'] || '').trim(),
            'TELF. CELULAR PROG A': String(sd['telefono celular progenitor a'] || '').trim(),
            'TELF. FIJO PROG A': String(sd['telefono fijo progenitor a'] || '').trim(),
            'PROFESIÓN PROG A': String(sd['profesion progenitor a'] || '').trim(),
            'LUGAR DE TRABAJO PROG A': String(sd['lugar de trabajo progenitor a'] || '').trim(),
            'HORARIO PROG A': String(sd['horario de trabajo'] || '').trim(),
            'APELLIDO Y NOMBRE PROGENITOR B': String(sd['apellido y nombre progenitor b'] || '').trim(),
            'DNI PROG B': String(sd['dni progenitor b'] || '').trim(),
            'TELF. CELULAR PROG B': String(sd['telefono celular progenitor b'] || '').trim(),
            'TELF. FIJO PROG B': String(sd['telefono fijo progenitor b'] || '').trim(),
            'PROFESIÓN PROG B': String(sd['profesion progenitor b'] || '').trim(),
            'LUGAR DE TRABAJO PROG B': String(sd['lugar de trabajo progenitor b'] || '').trim(),
            'HORARIO PROG B': String(sd['horario de trabajo progenitor b'] || '').trim(),
            'APELLIDO Y NOMBRE AUXILIAR': String(sd['apellido y nombre auxiliar'] || '').trim(),
            'DNI AUXILIAR': String(sd['dni auxiliar'] || '').trim(),
            'TELF. CELULAR AUXILIAR': String(sd['telefono celular auxiliar'] || '').trim(),
            'TELF. FIJO AUXILIAR': String(sd['telefono fijo auxiliar'] || '').trim(),
            'ACTIVOS': 'TRUE',
            'ESTADO': 'TRUE',
            'OCULTO': 'NO'
        };

        // Si el formulario incluye Auxiliar 2, guardarlo también y agregar nota en OBSERVACIONES
        const aux2Nom = String(sd['apellido y nombre auxiliar 2'] || '').trim();
        const aux2Dni = String(sd['dni auxiliar 2'] || '').trim();
        const aux2Cel = String(sd['telefono celular auxiliar 2'] || '').trim();
        const aux2Fijo = String(sd['telefono fijo auxiliar 2'] || '').trim();
        if (aux2Nom || aux2Dni || aux2Cel || aux2Fijo) {
            datos['APELLIDO Y NOMBRE AUXILIAR 2'] = aux2Nom;
            datos['DNI AUXILIAR 2'] = aux2Dni;
            datos['TELF. CELULAR AUXILIAR 2'] = aux2Cel;
            datos['TELF. FIJO AUXILIAR 2'] = aux2Fijo;
            const partesAux2 = [
                aux2Nom ? `Auxiliar 2: ${aux2Nom}` : '',
                aux2Dni ? `DNI: ${aux2Dni}` : '',
                aux2Cel ? `Cel: ${aux2Cel}` : '',
                aux2Fijo ? `Fijo: ${aux2Fijo}` : ''
            ].filter(Boolean).join(' | ');
            datos['OBSERVACIONES'] = partesAux2;
        }
        return datos;
    }

    async function obtenerPadronRegular2026Rapido(client) {
        const { data: planillas, error: errP } = await client
            .from('planillas')
            .select('id, nombre, grado, seccion, cuatrimestre, activo');
        if (errP) throw errP;

        const mapaPlanillaReg = new Map();
        (planillas || []).forEach(p => {
            if (p.activo === false) return;
            const inf = parsePlanillaInfoSync(p.nombre);
            if (inf.esEspecial) return;
            const grado = Number(p.grado || inf.grado || 0);
            const seccion = String(p.seccion || inf.seccion || '').trim().toUpperCase();
            const cuatri = Number(p.cuatrimestre || inf.esSegundo || 1);
            if (grado >= 1 && grado <= 6 && /^[A-L]$/.test(seccion)) {
                mapaPlanillaReg.set(Number(p.id), { id: Number(p.id), nombre: p.nombre, grado, seccion, cuatri });
            }
        });

        const idsReg = Array.from(mapaPlanillaReg.keys());
        const matriculas = [];
        for (let from = 0; ; from += 1000) {
            const { data, error } = await client
                .from('alumno_planillas')
                .select('planilla_id, alumno_dni, numero_orden, activo, oculto')
                .in('planilla_id', idsReg)
                .order('id', { ascending: false })
                .range(from, from + 999);
            if (error) throw error;
            if (data && data.length > 0) matriculas.push(...data);
            if (!data || data.length < 1000) break;
        }

        const alumnos = [];
        for (let from = 0; ; from += 1000) {
            const { data, error } = await client
                .from('alumnos')
                .select('dni, apellido, nombre, sexo, fecha_nacimiento, activo, oculto')
                .order('dni', { ascending: true })
                .range(from, from + 999);
            if (error) throw error;
            if (data && data.length > 0) alumnos.push(...data);
            if (!data || data.length < 1000) break;
        }

        const mapaAl = new Map();
        alumnos.forEach(a => {
            const d = String(a.dni || '').trim();
            if (d) mapaAl.set(d, a);
        });

        // Elegir la matrícula regular más relevante para cada alumno (priorizando activa, no oculta, y 2do cuatrimestre)
        const mejorPorDni = new Map();
        matriculas.forEach(m => {
            const dni = String(m.alumno_dni || '').trim();
            const pInfo = mapaPlanillaReg.get(Number(m.planilla_id));
            if (!dni || !pInfo) return;
            const al = mapaAl.get(dni) || {};
            const activoReal = (m.activo !== false) && (al.activo !== false) && !m.oculto && !al.oculto;
            const score = (activoReal ? 100 : 0) + (pInfo.cuatri === 2 ? 10 : 0);

            const prev = mejorPorDni.get(dni);
            if (!prev || score > prev._score) {
                mejorPorDni.set(dni, {
                    dni,
                    apellido: String(al.apellido || '').trim(),
                    nombre: String(al.nombre || '').trim(),
                    sexo: String(al.sexo || '').trim().toUpperCase(),
                    fecha_nacimiento: String(al.fecha_nacimiento || '').trim(),
                    grado: pInfo.grado,
                    seccion: pInfo.seccion,
                    activo: activoReal,
                    oculto: Boolean(m.oculto || al.oculto),
                    promedio_anual: null,
                    promovido: true,
                    grado_inscripcion: Math.min(6, pInfo.grado + 1),
                    areas_pendientes: [],
                    _score: score
                });
            }
        });

        return {
            rows2026: Array.from(mejorPorDni.values()),
            rowsAlumnos: alumnos
        };
    }

    async function cargarComparativaCiclo2027() {
        if (!btnCargarComp2027) return;
        btnCargarComp2027.disabled = true;
        btnCargarComp2027.innerHTML = '<i class="material-icons left">loop</i>Consultando bases...';
        tabla2027Body.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:26px; color:#0f766e;"><i class="material-icons" style="vertical-align:middle; margin-right:6px;">cloud_sync</i>Consultando inscriptos en <b>portalmiser (1º Ciclo)</b>, <b>portalmiser2ciclo (2º Ciclo)</b> y padrón 2026...</td></tr>';

        try {
            const client = window.supabaseClient;
            if (!client) throw new Error('Cliente Supabase no disponible.');

            // 1. Consultar Edge Function de inscriptos (1º y 2º ciclo) y padrón 2026 directo de tablas indexadas en paralelo
            const edgeUrl = `${supabaseUrl}/functions/v1/fetch-student-registrations`;

            const [respEdge, padronData] = await Promise.all([
                fetch(edgeUrl, {
                    method: 'GET',
                    headers: {
                        apikey: supabaseKey,
                        Authorization: `Bearer ${supabaseKey}`
                    }
                }).then(r => r.json()),
                obtenerPadronRegular2026Rapido(client)
            ]);

            const rows2026 = padronData.rows2026;
            const rowsAlumnos = padronData.rowsAlumnos;

            if (!respEdge || !respEdge.ok) {
                throw new Error((respEdge && respEdge.error) || 'No se pudieron obtener los inscriptos de los portales.');
            }

            const inscriptosPortal = Array.isArray(respEdge.inscriptos) ? respEdge.inscriptos : [];
            const mapaInscriptos = new Map();
            inscriptosPortal.forEach(ins => {
                const d = String(ins.dni || '').trim();
                if (d) mapaInscriptos.set(d, ins);
            });

            const mapaAlumnosBase = new Map();
            (rowsAlumnos || []).forEach(a => {
                const d = String(a.dni || '').trim();
                if (d) mapaAlumnosBase.set(d, a);
            });

            const mapa2026 = new Map();
            (rows2026 || []).forEach(r => {
                const d = String(r.dni || '').trim();
                if (d) mapa2026.set(d, r);
            });

            const candidatos = [];
            const dnisProcesados = new Set();

            // A. Procesar todos los alumnos inscriptos en los portales (1º Ciclo, Jardín y 2º Ciclo)
            for (const ins of inscriptosPortal) {
                const dni = String(ins.dni || '').trim();
                if (!dni) continue;
                dnisProcesados.add(dni);

                const info2026 = mapa2026.get(dni) || null;
                const alBase = mapaAlumnosBase.get(dni) || null;

                // Preservar Sexo 'V' o 'M' de la base 2026 si ya es un alumno de la escuela, para no confundir 'M' (Masculino vs Mujer)
                const sexoExistente = alBase && alBase.sexo ? String(alBase.sexo).trim().toUpperCase() : '';
                const sexoFinal = (sexoExistente === 'V' || sexoExistente === 'M')
                    ? sexoExistente
                    : (ins.sexo === 'V' || ins.sexo === 'M' ? ins.sexo : 'V');

                const grado2027 = Number(ins.grade) >= 1 && Number(ins.grade) <= 6
                    ? Number(ins.grade)
                    : (info2026 ? Math.min(6, Number(info2026.grado_inscripcion || (info2026.grado + 1))) : 1);
                const seccion2027 = /^[A-L]$/.test(String(ins.section || ''))
                    ? String(ins.section).toUpperCase()
                    : (info2026 && info2026.seccion ? String(info2026.seccion).toUpperCase() : 'A');

                const sd = ins.student_data || {};
                const progA = String(sd['apellido y nombre progenitor a'] || '').trim();
                const progB = String(sd['apellido y nombre progenitor b'] || '').trim();
                const aux1 = String(sd['apellido y nombre auxiliar'] || '').trim();

                candidatos.push({
                    dni,
                    apellido: ins.apellido || (alBase ? alBase.apellido : '') || (info2026 ? info2026.apellido : ''),
                    nombre: ins.nombre || (alBase ? alBase.nombre : '') || (info2026 ? info2026.nombre : ''),
                    sexo: sexoFinal,
                    fechaNacimiento: ins.fecha_nacimiento || (alBase ? alBase.fecha_nacimiento : ''),
                    grado2026: info2026 ? Number(info2026.grado) : null,
                    seccion2026: info2026 ? String(info2026.seccion || '').toUpperCase() : null,
                    promedio2026: info2026 && info2026.promedio_anual != null ? Number(info2026.promedio_anual).toFixed(2) : null,
                    promovido2026: info2026 ? Boolean(info2026.promovido) : true,
                    areasPendientes2026: (info2026 && Array.isArray(info2026.areas_pendientes)) ? info2026.areas_pendientes : [],
                    categoria: 'INSCRIPTO_PORTAL',
                    origenPortal: ins.origen, // '1_ciclo_primaria', '1_ciclo_jardin', '2_ciclo_primaria'
                    esNuevoIngreso: !info2026,
                    tieneFichaPortal: true,
                    studentData: sd,
                    resumenFamilia: [progA ? 'Prog.A' : '', progB ? 'Prog.B' : '', aux1 ? 'Aux.' : ''].filter(Boolean).join(' + ') || 'Completa',
                    accion2027: 'CARGAR_2027',
                    targetGrado: grado2027,
                    gradoPortalOriginal: grado2027,
                    gradoCorregidoAuto: false,
                    targetSeccion: seccion2027,
                    seleccionado: true
                });
            }

            // B. Procesar alumnos del ciclo 2026 que NO están inscriptos en los portales
            for (const r26 of (rows2026 || [])) {
                const dni = String(r26.dni || '').trim();
                if (!dni || dnisProcesados.has(dni)) continue;
                // Ignorar bajas u ocultos de 2026
                if (r26.activo === false || r26.oculto === true) continue;
                dnisProcesados.add(dni);

                const alBase = mapaAlumnosBase.get(dni) || {};
                const grado26 = Number(r26.grado);
                const seccion26 = String(r26.seccion || 'A').trim().toUpperCase();
                const sexo26 = String(alBase.sexo || '').trim().toUpperCase();

                if (grado26 === 6) {
                    // Alumnos de 6º grado 2026 -> Egresan y se descartan/borran para ahorrar almacenamiento
                    candidatos.push({
                        dni,
                        apellido: r26.apellido || alBase.apellido || '',
                        nombre: r26.nombre || alBase.nombre || '',
                        sexo: sexo26,
                        fechaNacimiento: alBase.fecha_nacimiento || '',
                        grado2026: 6,
                        seccion2026: seccion26,
                        promedio2026: r26.promedio_anual != null ? Number(r26.promedio_anual).toFixed(2) : null,
                        promovido2026: Boolean(r26.promovido),
                        areasPendientes2026: Array.isArray(r26.areas_pendientes) ? r26.areas_pendientes : [],
                        categoria: 'EGRESADO_6TO',
                        origenPortal: 'padron_2026_6to',
                        esNuevoIngreso: false,
                        tieneFichaPortal: false,
                        studentData: null,
                        resumenFamilia: 'Egresa de 6°',
                        accion2027: 'BORRAR_EGRESADO_6TO',
                        targetGrado: 6,
                        gradoPortalOriginal: null,
                        gradoCorregidoAuto: false,
                        targetSeccion: seccion26,
                        seleccionado: true
                    });
                } else {
                    // Alumnos de 1º a 5º grado 2026 que aún no llenaron el formulario en portalmiser
                    const gradoSugerido = r26.promovido ? Math.min(6, grado26 + 1) : grado26;
                    candidatos.push({
                        dni,
                        apellido: r26.apellido || alBase.apellido || '',
                        nombre: r26.nombre || alBase.nombre || '',
                        sexo: sexo26,
                        fechaNacimiento: alBase.fecha_nacimiento || '',
                        grado2026: grado26,
                        seccion2026: seccion26,
                        promedio2026: r26.promedio_anual != null ? Number(r26.promedio_anual).toFixed(2) : null,
                        promovido2026: Boolean(r26.promovido),
                        areasPendientes2026: Array.isArray(r26.areas_pendientes) ? r26.areas_pendientes : [],
                        categoria: 'NO_INSCRIPTO_2026',
                        origenPortal: 'padron_2026_no_inscripto',
                        esNuevoIngreso: false,
                        tieneFichaPortal: false,
                        studentData: null,
                        resumenFamilia: 'Sin ficha portal 2027',
                        accion2027: 'INACTIVO_2027', // Por defecto inactivo, el admin puede elegir incluirlo con 1 clic
                        targetGrado: gradoSugerido,
                        gradoPortalOriginal: null,
                        gradoCorregidoAuto: false,
                        targetSeccion: seccion26,
                        seleccionado: true
                    });
                }
            }

            // Ordenar: Primero Inscriptos en Portal (por grado y sección 2027), luego No Inscriptos 2026, luego Egresados 6º
            ordenarCandidatos2027(candidatos);

            listaCandidatos2027 = candidatos;
            actualizarKPIsCiclo2027(respEdge.fuentes);
            renderTablaComparativa2027();
            if (kpiBar2027) kpiBar2027.style.display = 'block';

            M.toast({
                html: `✅ Comparativa cargada: ${inscriptosPortal.length} inscripto(s) en portales y ${rows2026.length} alumno(s) del ciclo 2026.`,
                classes: 'teal darken-2',
                displayLength: 4500
            });
        } catch (err) {
            console.error('[Ciclo2027] Error cargando comparativa:', err);
            tabla2027Body.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:24px; color:#b91c1c;">❌ Error al consultar bases: ${escapeHtml(err.message)}</td></tr>`;
            M.toast({ html: '❌ Error: ' + err.message, classes: 'red darken-3' });
        } finally {
            btnCargarComp2027.disabled = false;
            btnCargarComp2027.innerHTML = '<i class="material-icons left" style="line-height:36px;">cloud_download</i>Consultar Portales 2027 y Padrón 2026';
        }
    }

    function actualizarKPIsCiclo2027(fuentes) {
        const cant1Ciclo = listaCandidatos2027.filter(c => c.origenPortal === '1_ciclo_primaria' || c.origenPortal === '1_ciclo_jardin').length;
        const cant2Ciclo = listaCandidatos2027.filter(c => c.origenPortal === '2_ciclo_primaria').length;
        const cantNuevos = listaCandidatos2027.filter(c => c.categoria === 'INSCRIPTO_PORTAL' && c.esNuevoIngreso).length;
        const cantNoInsc = listaCandidatos2027.filter(c => c.categoria === 'NO_INSCRIPTO_2026').length;
        const cantEgresados = listaCandidatos2027.filter(c => c.accion2027 === 'BORRAR_EGRESADO_6TO').length;

        let cantErroresCorregibles = 0;
        let cantErroresTotales = 0;
        let cantCorregidosAuto = 0;
        listaCandidatos2027.forEach(c => {
            const ev = evaluarConsistenciaGrado2027(c);
            if (ev.corregible) cantErroresCorregibles++;
            if (ev.tipo !== 'OK') cantErroresTotales++;
            if (c.gradoCorregidoAuto) cantCorregidosAuto++;
        });

        const el1 = document.getElementById('c2027-stat-1ciclo');
        const el2 = document.getElementById('c2027-stat-2ciclo');
        const elN = document.getElementById('c2027-stat-nuevos');
        const elNI = document.getElementById('c2027-stat-no-inscriptos');
        const elEg = document.getElementById('c2027-stat-egresados');
        const elErr = document.getElementById('c2027-stat-errores-grado');
        const chipErr = document.getElementById('c2027-chip-errores-grado');
        const elBtnCount = document.getElementById('c2027-btn-corregir-count');
        const btnDeshacer = document.getElementById('btn-c2027-deshacer-grados');

        if (el1) el1.textContent = String(cant1Ciclo);
        if (el2) el2.textContent = String(cant2Ciclo);
        if (elN) elN.textContent = String(cantNuevos);
        if (elNI) elNI.textContent = String(cantNoInsc);
        if (elEg) elEg.textContent = String(cantEgresados);
        if (elErr) elErr.textContent = String(cantErroresTotales);
        if (chipErr) {
            if (cantErroresTotales === 0) {
                chipErr.style.background = '#dcfce7';
                chipErr.style.color = '#15803d';
                chipErr.style.borderColor = '#bbf7d0';
            } else {
                chipErr.style.background = '#ffedd5';
                chipErr.style.color = '#c2410c';
                chipErr.style.borderColor = '#fdba74';
            }
        }
        if (elBtnCount) elBtnCount.textContent = String(cantErroresCorregibles);
        if (btnDeshacer) btnDeshacer.style.display = cantCorregidosAuto > 0 ? 'inline-flex' : 'none';
    }

    function obtenerCandidatosFiltrados2027() {
        const est = filtroEstado2027 ? filtroEstado2027.value : 'TODOS';
        const gra = filtroGrado2027 ? filtroGrado2027.value : 'TODOS';
        const sec = filtroSeccion2027 ? filtroSeccion2027.value : 'TODAS';
        const txt = normalizarTextoPase(filtroTexto2027 ? filtroTexto2027.value : '');

        return listaCandidatos2027.filter(c => {
            if (est === 'ERROR_GRADO_2027') {
                if (evaluarConsistenciaGrado2027(c).tipo === 'OK') return false;
            } else if (est === 'CORREGIDOS_AUTO') {
                if (!c.gradoCorregidoAuto) return false;
            } else if (est !== 'TODOS' && c.categoria !== est) {
                return false;
            }
            if (gra === 'EGRESADO') {
                if (c.categoria !== 'EGRESADO_6TO') return false;
            } else if (gra !== 'TODOS') {
                if (String(c.targetGrado) !== String(gra)) return false;
            }
            if (sec !== 'TODAS' && String(c.targetSeccion) !== String(sec)) return false;
            if (txt) {
                const blob = normalizarTextoPase(`${c.dni} ${c.apellido} ${c.nombre}`);
                if (!blob.includes(txt)) return false;
            }
            return true;
        });
    }

    window.verFichaInscriptoPortal2027 = function(dni) {
        const cand = listaCandidatos2027.find(c => c.dni === String(dni));
        if (!cand || !cand.studentData) {
            M.toast({ html: 'Este alumno no tiene ficha cargada en los portales de inscripción 2027.', classes: 'orange darken-3' });
            return;
        }
        const sd = cand.studentData;
        const notaCorreccion = (cand.gradoCorregidoAuto && cand.gradoPortalOriginal != null)
            ? ` (corregido desde ${cand.gradoPortalOriginal}° en portal)`
            : '';
        const lineas = [
            `ALUMNO: ${cand.apellido}, ${cand.nombre} (DNI: ${cand.dni})`,
            `Curso Inscripto 2027: ${cand.targetGrado}° "${cand.targetSeccion}"${notaCorreccion} | Sexo: ${cand.sexo}`,
            `Fecha Nac.: ${sd['fecha de nacimiento'] || '-'} | Lugar Nac.: ${sd['lugar de nacimiento'] || '-'}`,
            `Domicilio: ${sd.domicilio || '-'}`,
            `Bautismo: ${sd['lugar de bautismo'] || '-'} (${sd['fecha de bautismo'] || '-'})`,
            `----------------------------------------`,
            `PROGENITOR A: ${sd['apellido y nombre progenitor a'] || '-'} (DNI: ${sd['dni progenitor a'] || '-'})`,
            `  Celular: ${sd['telefono celular progenitor a'] || '-'} | Fijo: ${sd['telefono fijo progenitor a'] || '-'}`,
            `  Profesión: ${sd['profesion progenitor a'] || '-'} | Trabajo: ${sd['lugar de trabajo progenitor a'] || '-'} (${sd['horario de trabajo'] || '-'})`,
            `PROGENITOR B: ${sd['apellido y nombre progenitor b'] || '-'} (DNI: ${sd['dni progenitor b'] || '-'})`,
            `  Celular: ${sd['telefono celular progenitor b'] || '-'} | Fijo: ${sd['telefono fijo progenitor b'] || '-'}`,
            `  Profesión: ${sd['profesion progenitor b'] || '-'} | Trabajo: ${sd['lugar de trabajo progenitor b'] || '-'} (${sd['horario de trabajo progenitor b'] || '-'})`,
            `AUXILIAR 1: ${sd['apellido y nombre auxiliar'] || '-'} (DNI: ${sd['dni auxiliar'] || '-'} | Cel: ${sd['telefono celular auxiliar'] || '-'})`,
            sd['apellido y nombre auxiliar 2'] ? `AUXILIAR 2: ${sd['apellido y nombre auxiliar 2']} (DNI: ${sd['dni auxiliar 2'] || '-'} | Cel: ${sd['telefono celular auxiliar 2'] || '-'})` : ''
        ].filter(Boolean).join('\n');
        window.alert(lineas);
    };

    function renderTablaComparativa2027() {
        if (!tabla2027Body) return;
        const filtrados = obtenerCandidatosFiltrados2027();
        const mostrandoEl = document.getElementById('c2027-stat-mostrando');
        if (mostrandoEl) {
            mostrandoEl.textContent = `Mostrando ${filtrados.length} de ${listaCandidatos2027.length} alumnos`;
        }

        if (filtrados.length === 0) {
            tabla2027Body.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:22px; color:#64748b;">No hay alumnos que coincidan con el filtro seleccionado.</td></tr>';
            return;
        }

        // Limitar renderizado DOM a 350 filas por vista para máxima fluidez (todos se procesan al ejecutar)
        const limiteVista = 350;
        const loteVista = filtrados.slice(0, limiteVista);

        tabla2027Body.innerHTML = loteVista.map(c => {
            const pesoSexo = obtenerPesoSexoPase(c.sexo);
            const iconoSexo = pesoSexo === 1 ? '👦 V' : (pesoSexo === 2 ? '👧 M' : '👤 -');
            const colorSexo = pesoSexo === 1 ? '#0284c7' : (pesoSexo === 2 ? '#db2777' : '#64748b');

            const curso2026Txt = c.grado2026
                ? `${c.grado2026}° "${c.seccion2026 || '-'}"${c.promedio2026 ? ` (${c.promedio2026})` : ''}`
                : '<span style="color:#15803d; font-weight:700;">Nuevo Ingreso</span>';

            let badgeOrigen = '';
            if (c.categoria === 'INSCRIPTO_PORTAL') {
                const portalNom = c.origenPortal === '2_ciclo_primaria'
                    ? '2º Ciclo (portalmiser2ciclo)'
                    : (c.origenPortal === '1_ciclo_jardin' ? 'Jardín ➔ 1º (portalmiser)' : '1º Ciclo (portalmiser)');
                badgeOrigen = `<span class="badge-situacion badge-promovido" title="Inscripto en ${portalNom}">🟢 ${portalNom}</span>`;
            } else if (c.categoria === 'NO_INSCRIPTO_2026') {
                badgeOrigen = `<span class="badge-situacion badge-coloquio" title="Cursó en 2026 pero no figura en las bases de inscripción">🟠 2026 No Inscripto</span>`;
            } else {
                badgeOrigen = `<span class="badge-situacion badge-repite" title="Alumno de 6° grado 2026: se descarta/borra para ahorrar espacio">🗑️ 6° 2026 (Egresado)</span>`;
            }

            const btnFicha = c.tieneFichaPortal
                ? `<button type="button" class="btn-flat waves-effect" onclick="window.verFichaInscriptoPortal2027('${escapeHtml(c.dni)}')" style="font-size:0.7rem; font-weight:700; color:#0369a1; background:#e0f2fe; padding:0 8px; height:24px; line-height:24px; border-radius:4px;">Ver Ficha (${escapeHtml(c.resumenFamilia)})</button>`
                : `<span style="font-size:0.7rem; color:#94a3b8;">${escapeHtml(c.resumenFamilia)}</span>`;

            const evalGrado = evaluarConsistenciaGrado2027(c);
            let rowBgStyle = '';
            let selectGradoStyle = 'width:48px;';
            let badgeGradoHtml = '';

            if (evalGrado.corregible) {
                rowBgStyle = 'background:#fff7ed;';
                selectGradoStyle = 'width:48px; border-color:#f97316; background:#ffedd5; color:#9a3412;';
                const tagCorto = evalGrado.tipo === 'MISMO_GRADO'
                    ? `⚠️ = 2026 (corresp. ${evalGrado.gradoEsperado}°)`
                    : `⚠️ &lt; 2026 (corresp. ${evalGrado.gradoEsperado}°)`;
                badgeGradoHtml = `<div title="${escapeHtml(evalGrado.label)}" style="margin-top:2px; font-size:0.65rem; font-weight:800; color:#c2410c; line-height:1.15;">${tagCorto}</div>`;
            } else if (evalGrado.tipo === 'EGRESADO_REINSCRIPTO') {
                rowBgStyle = 'background:#fef2f2;';
                selectGradoStyle = 'width:48px; border-color:#ef4444; background:#fee2e2; color:#991b1b;';
                badgeGradoHtml = `<div title="${escapeHtml(evalGrado.label)}" style="margin-top:2px; font-size:0.65rem; font-weight:800; color:#b91c1c; line-height:1.15;">⚠️ Cursó 6° en 2026</div>`;
            } else if (evalGrado.tipo === 'GRADO_SALTADO') {
                rowBgStyle = 'background:#fefce8;';
                selectGradoStyle = 'width:48px; border-color:#eab308; background:#fef9c3; color:#854d0e;';
                badgeGradoHtml = `<div title="${escapeHtml(evalGrado.label)}" style="margin-top:2px; font-size:0.65rem; font-weight:800; color:#a16207; line-height:1.15;">⚠️ Saltó (esp. ${evalGrado.gradoEsperado}°)</div>`;
            } else if (c.gradoCorregidoAuto) {
                rowBgStyle = 'background:#f0fdfa;';
                selectGradoStyle = 'width:48px; border-color:#0d9488; background:#ccfbf1; color:#115e59;';
                const origTxt = c.gradoPortalOriginal != null ? `${c.gradoPortalOriginal}°` : '?';
                badgeGradoHtml = `<div title="Grado corregido en pantalla desde ${origTxt} (portal) a ${c.targetGrado}°" style="margin-top:2px; font-size:0.65rem; font-weight:800; color:#0f766e; line-height:1.15;">✔ Corregido (portal: ${origTxt})</div>`;
            }

            return `
                <tr data-dni="${escapeHtml(c.dni)}" style="${rowBgStyle}">
                    <td style="text-align:center;">
                        <label><input type="checkbox" class="c2027-chk-row filled-in" data-dni="${escapeHtml(c.dni)}" ${c.seleccionado ? 'checked="checked"' : ''} /><span></span></label>
                    </td>
                    <td style="font-family:monospace; font-size:0.75rem; font-weight:700; color:#1e293b;">${escapeHtml(c.dni)}</td>
                    <td>
                        <div style="font-weight:700; color:#0f172a;">${escapeHtml(c.apellido)}, ${escapeHtml(c.nombre)}</div>
                    </td>
                    <td style="text-align:center; font-weight:700; color:${colorSexo}; font-size:0.74rem;">${iconoSexo}</td>
                    <td style="text-align:center; font-size:0.74rem; color:#334155;">${curso2026Txt}</td>
                    <td style="text-align:center;">${badgeOrigen}</td>
                    <td style="text-align:center;">${btnFicha}</td>
                    <td>
                        <select class="select-accion-pase c2027-sel-accion" data-dni="${escapeHtml(c.dni)}">
                            <option value="CARGAR_2027" ${c.accion2027 === 'CARGAR_2027' ? 'selected' : ''}>🟢 Cargar en Grado 2027</option>
                            <option value="INACTIVO_2027" ${c.accion2027 === 'INACTIVO_2027' ? 'selected' : ''}>⚪ Dejar Inactivo en 2027</option>
                            <option value="BORRAR_EGRESADO_6TO" ${c.accion2027 === 'BORRAR_EGRESADO_6TO' ? 'selected' : ''}>🗑️ Borrar (Egresado 6° / Baja)</option>
                        </select>
                    </td>
                    <td style="text-align:center;">
                        <div style="display:flex; gap:3px; justify-content:center;">
                            <select class="select-seccion-pase c2027-sel-grado" data-dni="${escapeHtml(c.dni)}" style="${selectGradoStyle}">
                                ${[1,2,3,4,5,6].map(g => `<option value="${g}" ${Number(c.targetGrado) === g ? 'selected' : ''}>${g}°</option>`).join('')}
                            </select>
                            <select class="select-seccion-pase c2027-sel-seccion" data-dni="${escapeHtml(c.dni)}" style="width:48px;">
                                ${['A','B','C','D','E','F','G','H','I','J','K','L'].map(s => `<option value="${s}" ${c.targetSeccion === s ? 'selected' : ''}>${s}</option>`).join('')}
                            </select>
                        </div>
                        ${badgeGradoHtml}
                    </td>
                </tr>
            `;
        }).join('') + (filtrados.length > limiteVista
            ? `<tr><td colspan="9" style="text-align:center; padding:10px; background:#f8fafc; color:#475569; font-weight:600; font-size:0.75rem;">Mostrando los primeros ${limiteVista} de ${filtrados.length} alumnos (usa los filtros de Grado o Sección para ver un curso específico; todos los seleccionados serán procesados).</td></tr>`
            : '');

        // Bind events on rendered rows
        tabla2027Body.querySelectorAll('.c2027-chk-row').forEach(chk => {
            chk.addEventListener('change', (e) => {
                const cand = listaCandidatos2027.find(x => x.dni === e.target.dataset.dni);
                if (cand) cand.seleccionado = e.target.checked;
            });
        });
        tabla2027Body.querySelectorAll('.c2027-sel-accion').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const cand = listaCandidatos2027.find(x => x.dni === e.target.dataset.dni);
                if (cand) {
                    cand.accion2027 = e.target.value;
                    actualizarKPIsCiclo2027();
                    renderTablaComparativa2027();
                }
            });
        });
        tabla2027Body.querySelectorAll('.c2027-sel-grado').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const cand = listaCandidatos2027.find(x => x.dni === e.target.dataset.dni);
                if (cand) {
                    cand.targetGrado = Number(e.target.value);
                    cand.gradoCorregidoAuto = false;
                    actualizarKPIsCiclo2027();
                    renderTablaComparativa2027();
                }
            });
        });
        tabla2027Body.querySelectorAll('.c2027-sel-seccion').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const cand = listaCandidatos2027.find(x => x.dni === e.target.dataset.dni);
                if (cand) cand.targetSeccion = String(e.target.value).toUpperCase();
            });
        });
    }

    if (btnCargarComp2027) btnCargarComp2027.addEventListener('click', cargarComparativaCiclo2027);
    [filtroEstado2027, filtroGrado2027, filtroSeccion2027].forEach(el => {
        if (el) el.addEventListener('change', renderTablaComparativa2027);
    });
    if (filtroTexto2027) filtroTexto2027.addEventListener('input', renderTablaComparativa2027);

    if (checkTodos2027) {
        checkTodos2027.addEventListener('change', (e) => {
            const checked = e.target.checked;
            const filtrados = obtenerCandidatosFiltrados2027();
            filtrados.forEach(c => { c.seleccionado = checked; });
            renderTablaComparativa2027();
        });
    }

    document.getElementById('btn-c2027-incluir-no-inscriptos')?.addEventListener('click', () => {
        let mod = 0;
        listaCandidatos2027.forEach(c => {
            if (c.categoria === 'NO_INSCRIPTO_2026') {
                c.accion2027 = 'CARGAR_2027';
                c.seleccionado = true;
                mod++;
            }
        });
        renderTablaComparativa2027();
        actualizarKPIsCiclo2027();
        M.toast({ html: `🟢 Se marcaron ${mod} alumnos no inscriptos de 2026 para ser incluidos en su grado 2027.`, classes: 'teal darken-2' });
    });

    document.getElementById('btn-c2027-excluir-no-inscriptos')?.addEventListener('click', () => {
        let mod = 0;
        listaCandidatos2027.forEach(c => {
            if (c.categoria === 'NO_INSCRIPTO_2026') {
                c.accion2027 = 'INACTIVO_2027';
                mod++;
            }
        });
        renderTablaComparativa2027();
        actualizarKPIsCiclo2027();
        M.toast({ html: `⚪ Se marcaron ${mod} alumnos no inscriptos para quedar inactivos en 2027 (solo se cargarán los inscriptos en portal).`, classes: 'blue-grey darken-2' });
    });

    document.getElementById('c2027-chip-errores-grado')?.addEventListener('click', () => {
        if (filtroEstado2027) filtroEstado2027.value = 'ERROR_GRADO_2027';
        if (filtroGrado2027) filtroGrado2027.value = 'TODOS';
        if (filtroSeccion2027) filtroSeccion2027.value = 'TODAS';
        renderTablaComparativa2027();
    });

    document.getElementById('btn-c2027-corregir-grados')?.addEventListener('click', () => {
        if (listaCandidatos2027.length === 0) {
            M.toast({ html: 'Primero presiona "Consultar Portales 2027 y Padrón 2026".', classes: 'orange darken-3' });
            return;
        }

        const corregidos = [];
        const egresados6toReinscriptos = [];
        const saltados = [];
        const desglosePorTransicion = new Map();
        let cantMismoGrado = 0;
        let cantGradoInferior = 0;

        listaCandidatos2027.forEach(c => {
            const ev = evaluarConsistenciaGrado2027(c);
            if (ev.corregible && ev.gradoEsperado != null) {
                const gradoAnterior = Number(c.targetGrado);
                if (ev.tipo === 'MISMO_GRADO') cantMismoGrado++;
                else if (ev.tipo === 'GRADO_INFERIOR') cantGradoInferior++;
                if (c.gradoPortalOriginal == null) c.gradoPortalOriginal = gradoAnterior;
                c.targetGrado = ev.gradoEsperado;
                c.gradoCorregidoAuto = true;
                corregidos.push(c);
                const clave = `${gradoAnterior}° ➔ ${ev.gradoEsperado}°`;
                desglosePorTransicion.set(clave, (desglosePorTransicion.get(clave) || 0) + 1);
            } else if (ev.tipo === 'EGRESADO_REINSCRIPTO') {
                egresados6toReinscriptos.push(c);
            } else if (ev.tipo === 'GRADO_SALTADO') {
                saltados.push(c);
            }
        });

        if (corregidos.length === 0) {
            const extraAviso = [];
            if (egresados6toReinscriptos.length > 0) extraAviso.push(`${egresados6toReinscriptos.length} de 6° 2026 reinscriptos`);
            if (saltados.length > 0) extraAviso.push(`${saltados.length} con grado saltado`);
            const msgExtra = extraAviso.length > 0 ? ` Quedan ${extraAviso.join(' y ')} para revisión manual.` : '';
            M.toast({ html: `✔ No hay errores de grado corregibles (1° a 5° 2026).${msgExtra}`, classes: 'teal darken-2', displayLength: 4500 });
            return;
        }

        ordenarCandidatos2027(listaCandidatos2027);
        actualizarKPIsCiclo2027();
        renderTablaComparativa2027();

        if (consola2027Content) {
            logConsola2027(`🛠️ CORRECCIÓN EN PANTALLA: Se corrigió el grado 2027 de ${corregidos.length} alumno(s) (sin guardar aún en BD hasta aplicar apertura).`);
            logConsola2027(`   • Mismo grado que en 2026: ${cantMismoGrado} | Grado inferior al de 2026: ${cantGradoInferior}`);
            const resumenTrans = Array.from(desglosePorTransicion.entries())
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map(([k, v]) => `${k} (${v})`)
                .join(' | ');
            if (resumenTrans) logConsola2027(`   • Detalle: ${resumenTrans}`);
            if (egresados6toReinscriptos.length > 0) {
                logConsola2027(`   ⚠️ ATENCIÓN MANUAL: ${egresados6toReinscriptos.length} alumno(s) que cursaron 6° en 2026 volvieron a inscribirse en el portal. Revisa si egresaron ("Borrar Egresado 6°") o repiten 6°.`);
            }
            if (saltados.length > 0) {
                logConsola2027(`   ⚠️ ATENCIÓN MANUAL: ${saltados.length} alumno(s) saltaron más de un grado respecto a 2026 (verificar manualmente).`);
            }
            logConsola2027(`   ℹ️ Si alguno de los alumnos corregidos realmente repite su grado 2026, puedes ajustarlo manualmente en su fila antes de aplicar.`);
        }

        M.toast({
            html: `🛠️ Se corrigieron ${corregidos.length} grado(s) en pantalla al curso siguiente 2027.`,
            classes: 'orange darken-3',
            displayLength: 5000
        });
    });

    document.getElementById('btn-c2027-deshacer-grados')?.addEventListener('click', () => {
        let restaurados = 0;
        listaCandidatos2027.forEach(c => {
            if (c.gradoCorregidoAuto && c.gradoPortalOriginal != null) {
                c.targetGrado = Number(c.gradoPortalOriginal);
                c.gradoCorregidoAuto = false;
                restaurados++;
            }
        });
        if (restaurados === 0) return;
        ordenarCandidatos2027(listaCandidatos2027);
        actualizarKPIsCiclo2027();
        renderTablaComparativa2027();
        M.toast({ html: `↩️ Se restauró el grado original del portal en ${restaurados} alumno(s).`, classes: 'blue-grey darken-2' });
    });

    // Función que empaqueta y guarda el Historial 2026 completo (1° a 5° grado) en public.historial_ciclos_lectivos
    async function archivarHistorialCiclo2026EnSupabase(client, logFn) {
        logFn('📦 Recopilando todas las hojas y notas del Ciclo Lectivo 2026 para alumnos de 1° a 5° grado...');

        const { data: todasPlanillas, error: errP } = await client
            .from('planillas')
            .select('id, nombre, grado, seccion, cuatrimestre');
        if (errP) throw new Error('Error leyendo planillas para historial: ' + errP.message);

        const mapaPlanilla = new Map();
        (todasPlanillas || []).forEach(p => {
            const inf = parsePlanillaInfoSync(p.nombre);
            const grado = p.grado || (inf.grado ? Number(inf.grado) : null);
            const seccion = p.seccion || inf.seccion || null;
            const cuatri = p.cuatrimestre || inf.esSegundo || 1;
            if (grado && grado >= 1 && grado <= 5 && seccion) {
                mapaPlanilla.set(Number(p.id), {
                    id: Number(p.id),
                    nombre: p.nombre,
                    grado: Number(grado),
                    seccion: String(seccion).toUpperCase(),
                    cuatrimestre: Number(cuatri),
                    esEspecial: inf.esEspecial
                });
            }
        });

        // Obtener padrón 2026 de 1° a 5° grado directamente desde las tablas indexadas (evita statement timeout en la vista alumnos_2do_cuatrimestre)
        const padronRapido = await obtenerPadronRegular2026Rapido(client);
        const alumnos1a5 = (padronRapido.rows2026 || []).filter(a => a.grado >= 1 && a.grado <= 5);

        const idsPlanillas1a5 = Array.from(mapaPlanilla.keys());
        logFn(`📚 Leyendo calificaciones detalladas de ${alumnos1a5.length} alumnos en ${idsPlanillas1a5.length} planillas de 1° a 5°...`);

        // Leer todas las calificaciones de las planillas de 1° a 5° en bloques pequeños para evitar statement timeout
        const califsPorDni = new Map();
        const CHUNK_PL = 20;
        for (let i = 0; i < idsPlanillas1a5.length; i += CHUNK_PL) {
            const sliceIds = idsPlanillas1a5.slice(i, i + CHUNK_PL);
            for (let from = 0; ; from += 1000) {
                const { data: rowsCal, error: errC } = await client
                    .from('calificaciones')
                    .select('planilla_id, alumno_dni, nombre_hoja, valores')
                    .in('planilla_id', sliceIds)
                    .range(from, from + 999);
                if (errC) throw errC;
                for (const r of (rowsCal || [])) {
                    const d = String(r.alumno_dni || '').trim();
                    if (!d) continue;
                    const pInfo = mapaPlanilla.get(Number(r.planilla_id));
                    if (!pInfo) continue;
                    if (!califsPorDni.has(d)) {
                        califsPorDni.set(d, { c1: {}, c2: {}, datos: {} });
                    }
                    const entry = califsPorDni.get(d);
                    const vals = (r.valores && typeof r.valores === 'object') ? r.valores : {};
                    if (String(r.nombre_hoja).toUpperCase() === 'DATOS') {
                        entry.datos = Object.assign({}, entry.datos, vals);
                    } else if (!pInfo.esEspecial) {
                        const targetObj = pInfo.cuatrimestre === 2 ? entry.c2 : entry.c1;
                        targetObj[r.nombre_hoja] = vals;
                    } else {
                        const targetObj = pInfo.cuatrimestre === 2 ? entry.c2 : entry.c1;
                        targetObj[`${r.nombre_hoja} (${pInfo.nombre})`] = vals;
                    }
                }
                if (!rowsCal || rowsCal.length < 1000) break;
            }
        }

        // Función ligera en memoria para calcular promedio anual y áreas pendientes desde las hojas ya descargadas
        const calcularResumenPromocionEnMemoria = (paquete) => {
            const extraerNotaDeHoja = (hojaObj, clavesPrioridad) => {
                if (!hojaObj || typeof hojaObj !== 'object') return null;
                for (const k of clavesPrioridad) {
                    if (hojaObj[k] !== undefined && hojaObj[k] !== null && String(hojaObj[k]).trim() !== '') {
                        const n = Number(String(hojaObj[k]).replace(/,/g, '.'));
                        if (!isNaN(n) && n >= 1 && n <= 10) return n;
                    }
                }
                // Si no tiene columna Promedio explícita, promediar las notas numéricas de la hoja
                let suma = 0, cant = 0;
                for (const [k, v] of Object.entries(hojaObj)) {
                    const kUp = String(k).toUpperCase();
                    if (['NRO', 'NRO.', 'DNI', 'ESTADO', 'ACTIVOS', 'OCULTO', '_ROWINDEX'].includes(kUp)) continue;
                    const n = Number(String(v ?? '').trim().replace(/,/g, '.'));
                    if (!isNaN(n) && n >= 1 && n <= 10) {
                        suma += Math.round(n * 100);
                        cant++;
                    }
                }
                return cant > 0 ? Math.trunc(suma / cant + 1e-9) / 100 : null;
            };

            const bol1 = paquete.c1['BOLETINES_CALIFICACIONES'] || {};
            const bol2 = paquete.c2['BOLETINES_CALIFICACIONES_2DO'] || paquete.c2['BOLETINES_CALIFICACIONES'] || {};
            const esp1 = paquete.c1['NOTAS_ÁREAS_ESPECIALES'] || {};
            const esp2 = paquete.c2['NOTAS_ÁREAS_ESPECIALES'] || {};

            const areasDef = [
                { nombre: 'LENGUA', c1: extraerNotaDeHoja(paquete.c1['NOTAS_ÁREA_LENG'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol1, ['LENGUA']), c2: extraerNotaDeHoja(paquete.c2['NOTAS_ÁREA_LENG'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol2, ['LENGUA']) },
                { nombre: 'MATEMÁTICA', c1: extraerNotaDeHoja(paquete.c1['NOTAS_ÁREA_MAT'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol1, ['MATEMÁTICA', 'MATEMATICA']), c2: extraerNotaDeHoja(paquete.c2['NOTAS_ÁREA_MAT'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol2, ['MATEMÁTICA', 'MATEMATICA']) },
                { nombre: 'CS. SOCIALES', c1: extraerNotaDeHoja(paquete.c1['NOTAS_ÁREA_CS.SOCIALES'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol1, ['CS.SOCIALES']), c2: extraerNotaDeHoja(paquete.c2['NOTAS_ÁREA_CS.SOCIALES'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol2, ['CS.SOCIALES']) },
                { nombre: 'CS. NATURALES', c1: extraerNotaDeHoja(paquete.c1['NOTAS_ÁREA_CS.NATURALES'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol1, ['CS.NATURALES Y TEGNOLOGIA', 'CS.NATURALES']), c2: extraerNotaDeHoja(paquete.c2['NOTAS_ÁREA_CS.NATURALES'], ['Promedio.', 'Promedio', 'PROMEDIO']) ?? extraerNotaDeHoja(bol2, ['CS.NATURALES Y TEGNOLOGIA', 'CS.NATURALES']) },
                { nombre: 'ED. FÍSICA', c1: extraerNotaDeHoja(esp1, ['Ed. Física', 'Ed. Fisica', 'Ed Física']) ?? extraerNotaDeHoja(bol1, ['EDUCACION FÍSICA', 'EDUCACION FISICA']), c2: extraerNotaDeHoja(esp2, ['Ed. Física', 'Ed. Fisica', 'Ed Física']) ?? extraerNotaDeHoja(bol2, ['EDUCACION FÍSICA', 'EDUCACION FISICA']) },
                { nombre: 'ED. ARTÍSTICA', c1: extraerNotaDeHoja(esp1, ['Ed.Artistica', 'Ed.Musica', 'EdMusica']) ?? extraerNotaDeHoja(bol1, ['EDUCACIÓN ARTISTICA', 'EDUCACION ARTISTICA']), c2: extraerNotaDeHoja(esp2, ['Ed.Artistica', 'Ed.Musica', 'EdMusica']) ?? extraerNotaDeHoja(bol2, ['EDUCACIÓN ARTISTICA', 'EDUCACION ARTISTICA']) },
                { nombre: 'INGLÉS', c1: extraerNotaDeHoja(esp1, ['Ingles', 'Inglés']) ?? extraerNotaDeHoja(bol1, ['LENG. EXTRANJERA']), c2: extraerNotaDeHoja(esp2, ['Ingles', 'Inglés']) ?? extraerNotaDeHoja(bol2, ['LENG. EXTRANJERA']) }
            ];

            const pendientes = [];
            let sumaPromAreas = 0;
            for (const ar of areasDef) {
                if (ar.c1 == null || ar.c2 == null || ar.c1 < 6.0 || ar.c2 < 6.0) {
                    pendientes.push(ar.nombre);
                } else {
                    const promArea = Math.trunc(((ar.c1 + ar.c2) / 2.0) * 100.0 + 1e-9) / 100.0;
                    sumaPromAreas += promArea;
                }
            }

            if (pendientes.length === 0) {
                const promAnual = Math.trunc((sumaPromAreas / 7.0) * 1000.0 + 1e-9) / 1000.0;
                return { promedio_anual: promAnual, promovido: promAnual >= 6.0, areas_pendientes: [] };
            }
            return { promedio_anual: null, promovido: false, areas_pendientes: pendientes };
        };

        const ahoraIso = new Date().toISOString();
        const registrosHistorial = alumnos1a5
            .filter(a => a.activo !== false && a.oculto !== true)
            .map(a => {
                const dni = String(a.dni || '').trim();
                const paquete = califsPorDni.get(dni) || { c1: {}, c2: {}, datos: {} };
                const calc = calcularResumenPromocionEnMemoria(paquete);
                const sitFinal = calc.promovido
                    ? `PROMOVIDO A ${Number(a.grado) + 1}° GRADO`
                    : `PENDIENTE / ADEUDA: ${(calc.areas_pendientes || []).join(', ') || 'ÁREAS'}`;
                return {
                    alumno_dni: dni,
                    ciclo_lectivo: 2026,
                    apellido: String(a.apellido || '').trim(),
                    nombre: String(a.nombre || '').trim(),
                    sexo: String(a.sexo || paquete.datos['SEXO'] || '').trim(),
                    grado: Number(a.grado),
                    seccion: String(a.seccion || 'A').trim().toUpperCase(),
                    promedio_anual: calc.promedio_anual,
                    promovido: Boolean(calc.promovido),
                    situacion_final: sitFinal,
                    areas_pendientes: calc.areas_pendientes,
                    hojas_1er_cuatrimestre: paquete.c1,
                    hojas_2do_cuatrimestre: paquete.c2,
                    datos_personales: paquete.datos,
                    updated_at: ahoraIso
                };
            });

        let guardados = 0;
        for (let i = 0; i < registrosHistorial.length; i += 200) {
            const lote = registrosHistorial.slice(i, i + 200);
            const { error: errUpsertH } = await client
                .from('historial_ciclos_lectivos')
                .upsert(lote, { onConflict: 'alumno_dni,ciclo_lectivo' });
            if (errUpsertH) throw new Error('Error guardando historial_ciclos_lectivos: ' + errUpsertH.message);
            guardados += lote.length;
        }

        logFn(`✔ Historial Académico 2026 guardado exitosamente para ${guardados} alumnos de 1° a 5° grado (1º y 2º Cuatrimestre completos).`);
        return guardados;
    }

    // Botón: Solo Guardar Historial 2026 Ahora
    document.getElementById('btn-solo-archivar-2026')?.addEventListener('click', async () => {
        if (ciclo2027EnCurso) return;
        if (!window.confirm('¿Deseas guardar/actualizar ahora mismo el Historial Académico 2026 de todos los alumnos de 1° a 5° grado?\n\nEsta acción es 100% segura y NO borra ni modifica las planillas actuales.')) return;

        const btn = document.getElementById('btn-solo-archivar-2026');
        ciclo2027EnCurso = true;
        if (btn) btn.disabled = true;
        if (consola2027Content) consola2027Content.textContent = '';

        try {
            const total = await archivarHistorialCiclo2026EnSupabase(window.supabaseClient, logConsola2027);
            M.toast({ html: `✅ Historial 2026 archivado para ${total} alumnos.`, classes: 'green darken-2' });
        } catch (err) {
            logConsola2027(`❌ Error: ${err.message}`);
            M.toast({ html: '❌ Error archivando historial: ' + err.message, classes: 'red darken-3' });
        } finally {
            ciclo2027EnCurso = false;
            if (btn) btn.disabled = false;
        }
    });

    // Botón: Simular Ciclo 2027 (Dry-Run)
    document.getElementById('btn-simular-ciclo-2027')?.addEventListener('click', async () => {
        if (listaCandidatos2027.length === 0) {
            await cargarComparativaCiclo2027();
        }
        const seleccionados = listaCandidatos2027.filter(c => c.seleccionado);
        if (seleccionados.length === 0) {
            M.toast({ html: '⚠️ No hay alumnos seleccionados en la tabla.', classes: 'orange darken-3' });
            return;
        }

        if (consola2027Content) consola2027Content.textContent = '';
        logConsola2027('🧪 INICIANDO SIMULACIÓN DE APERTURA DEL CICLO LECTIVO 2027 (MODO VISTA PREVIA - SIN CAMBIOS EN BD)');

        const aCargar = seleccionados.filter(c => c.accion2027 === 'CARGAR_2027');
        const aInactivar = seleccionados.filter(c => c.accion2027 === 'INACTIVO_2027');
        const aBorrar6to = seleccionados.filter(c => c.accion2027 === 'BORRAR_EGRESADO_6TO');
        const cantAutoCorregidos = aCargar.filter(c => c.gradoCorregidoAuto).length;
        const cantPendientesCorregibles = aCargar.filter(c => evaluarConsistenciaGrado2027(c).corregible).length;
        const cant6toReinscriptos = aCargar.filter(c => evaluarConsistenciaGrado2027(c).tipo === 'EGRESADO_REINSCRIPTO').length;

        logConsola2027(`• Alumnos que se cargarán activos en su Grado 2027: ${aCargar.length}`);
        logConsola2027(`• Alumnos 2026 no inscriptos que quedarán inactivos: ${aInactivar.length}`);
        logConsola2027(`• Alumnos egresados de 6° Grado 2026 que se borrarán (incluyendo sus notas y auditoría): ${aBorrar6to.length}`);
        if (cantAutoCorregidos > 0) {
            logConsola2027(`• 🛠️ Grados corregidos automáticamente en pantalla: ${cantAutoCorregidos} alumno(s)`);
        }
        if (cantPendientesCorregibles > 0) {
            logConsola2027(`• ⚠️ AVISO: Todavía hay ${cantPendientesCorregibles} alumno(s) de 1° a 5° (2026) con el mismo o menor grado en 2027.`);
        }
        if (cant6toReinscriptos > 0) {
            logConsola2027(`• ⚠️ AVISO: Hay ${cant6toReinscriptos} alumno(s) de 6° grado 2026 reinscriptos en el portal (revisar manualmente).`);
        }

        const porCurso = {};
        aCargar.forEach(c => {
            const key = `${c.targetGrado}° "${c.targetSeccion}"`;
            if (!porCurso[key]) porCurso[key] = [];
            porCurso[key].push(c);
        });

        Object.keys(porCurso).sort().forEach(curso => {
            const nomina = porCurso[curso].slice().sort(compararAlumnosParaNuevoOrden);
            logConsola2027(`\n📚 NÓMINA 2027 -> ${curso} (${nomina.length} alumnos - Varones A-Z primero, Mujeres A-Z después):`);
            nomina.forEach((al, idx) => {
                const tagSexo = obtenerPesoSexoPase(al.sexo) === 1 ? '[V]' : '[M]';
                const tagOrigen = al.tieneFichaPortal ? '✔ Ficha Portal 2027' : '⚠ Sin ficha portal (Padrón 2026)';
                logConsola2027(`   ${idx + 1}. ${tagSexo} ${al.apellido}, ${al.nombre} (DNI: ${al.dni}) — ${tagOrigen}`);
            });
        });

        logConsola2027('\n✔ Simulación finalizada. Ningún dato fue modificado en Supabase.');
        if (consola2027Resumen) consola2027Resumen.textContent = `${aCargar.length} a matricular | ${aBorrar6to.length} egresados a borrar`;
        M.toast({ html: '🧪 Simulación 2027 generada en la consola inferior.', classes: 'blue-grey darken-3' });
    });

    // Botón: Aplicar Apertura Ciclo Lectivo 2027 Definitiva
    document.getElementById('btn-ejecutar-ciclo-2027')?.addEventListener('click', async () => {
        if (ciclo2027EnCurso) return;
        if (listaCandidatos2027.length === 0) {
            M.toast({ html: 'Primero presiona "Consultar Portales 2027 y Padrón 2026".', classes: 'orange darken-3' });
            return;
        }

        const seleccionados = listaCandidatos2027.filter(c => c.seleccionado);
        const aCargar = seleccionados.filter(c => c.accion2027 === 'CARGAR_2027');
        const aInactivar = seleccionados.filter(c => c.accion2027 === 'INACTIVO_2027');
        const aBorrar6to = seleccionados.filter(c => c.accion2027 === 'BORRAR_EGRESADO_6TO');

        const chkArchivar = document.getElementById('c2027-chk-archivar-2026')?.checked !== false;
        const chkPurgar6to = document.getElementById('c2027-chk-purgar-6to')?.checked !== false;
        const chkLimpiarNotas = document.getElementById('c2027-chk-limpiar-notas')?.checked !== false;

        const cantErrPend = aCargar.filter(c => evaluarConsistenciaGrado2027(c).corregible).length;
        const cant6toPend = aCargar.filter(c => evaluarConsistenciaGrado2027(c).tipo === 'EGRESADO_REINSCRIPTO').length;
        const lineasAdvertencia = [];
        if (cantErrPend > 0) lineasAdvertencia.push(`⚠️ ATENCIÓN: Hay ${cantErrPend} alumno(s) con grado 2027 igual o inferior al de 2026 sin corregir.`);
        if (cant6toPend > 0) lineasAdvertencia.push(`⚠️ ATENCIÓN: Hay ${cant6toPend} alumno(s) de 6° grado 2026 reinscriptos para cargar en 2027.`);
        const bloqueAdvertencia = lineasAdvertencia.length > 0 ? `\n\n${lineasAdvertencia.join('\n')}` : '';

        const msgConfirm = `¿CONFIRMAS LA APERTURA DEL CICLO LECTIVO 2027 EN SUPABASE?\n\n` +
            `1. Archivar Historial 2026 (1° a 5° completo en JSON): ${chkArchivar ? 'SÍ' : 'NO'}\n` +
            `2. Borrar Egresados de 6° Grado 2026 y su Auditoría (${aBorrar6to.length} alumnos): ${chkPurgar6to ? 'SÍ' : 'NO'}\n` +
            `3. Limpiar notas 2026 de las planillas para iniciar 2027 en blanco: ${chkLimpiarNotas ? 'SÍ' : 'NO'}\n` +
            `4. Cargar y ordenar inscriptos 2027 con ficha completa de DATOS (Progenitores y Auxiliares): ${aCargar.length} alumnos\n` +
            `5. Marcar inactivos a no inscriptos: ${aInactivar.length} alumnos${bloqueAdvertencia}\n\n` +
            `Nota: Las planillas de Google Sheets no se tocarán (operación 100% en Supabase).`;

        if (!window.confirm(msgConfirm)) return;

        ciclo2027EnCurso = true;
        const btnEjec = document.getElementById('btn-ejecutar-ciclo-2027');
        const btnSim = document.getElementById('btn-simular-ciclo-2027');
        if (btnEjec) {
            btnEjec.disabled = true;
            btnEjec.innerHTML = '<i class="material-icons left">loop</i>PROCESANDO CICLO 2027...';
        }
        if (btnSim) btnSim.disabled = true;
        if (consola2027Content) consola2027Content.textContent = '';

        try {
            const client = window.supabaseClient;
            if (!client) throw new Error('Cliente Supabase no disponible.');

            // PASO 1: Archivar Historial 2026 de 1° a 5° grado
            if (chkArchivar) {
                await archivarHistorialCiclo2026EnSupabase(client, logConsola2027);
            }

            // PASO 2: Borrar egresados de 6° grado 2026 (en base principal y en base de auditoría) + purgar cualquier historial de quienes terminaron 6°
            if (chkPurgar6to && aBorrar6to.length > 0) {
                const dnisBorrar = aBorrar6to.map(c => c.dni).filter(Boolean);
                logConsola2027(`🗑️ Eliminando ${dnisBorrar.length} alumnos egresados de 6° Grado 2026 para liberar almacenamiento...`);

                for (let i = 0; i < dnisBorrar.length; i += 100) {
                    const chunkDnis = dnisBorrar.slice(i, i + 100);
                    // Borrar en historial_ciclos_lectivos si existiera algún registro viejo de esos DNI
                    await client.from('historial_ciclos_lectivos').delete().in('alumno_dni', chunkDnis);
                    // Borrar en alumnos (ON DELETE CASCADE borra automáticamente sus filas en alumno_planillas y calificaciones)
                    const { error: errDelAl } = await client.from('alumnos').delete().in('dni', chunkDnis);
                    if (errDelAl) console.warn('[Ciclo2027] Aviso borrando alumnos 6to:', errDelAl.message);

                    // Borrar en la base dedicada de Auditoría (iqnmysppdoytbxipvfhr)
                    try {
                        const auditClient = typeof getAuditSupabaseClient === 'function' ? getAuditSupabaseClient() : null;
                        if (auditClient) {
                            await auditClient.from('auditoria').delete().in('dni_alumno', chunkDnis);
                        }
                    } catch (eAudDel) {
                        console.warn('[Ciclo2027] Aviso borrando auditoría de 6to:', eAudDel);
                    }
                }
                logConsola2027(`✔ ${dnisBorrar.length} egresados de 6° Grado 2026 eliminados de alumnos, planillas, calificaciones y auditoría.`);
            }

            // PASO 3: Limpiar calificaciones de materias 2026 (conservando solo la hoja DATOS que se actualizará a continuación)
            if (chkLimpiarNotas) {
                logConsola2027('🧹 Limpiando calificaciones de materias del ciclo 2026 para iniciar las planillas 2027 en blanco...');
                const { error: errCleanCal } = await client
                    .from('calificaciones')
                    .delete()
                    .neq('nombre_hoja', 'DATOS');
                if (errCleanCal) throw new Error('Error limpiando calificaciones 2026: ' + errCleanCal.message);
                logConsola2027('✔ Hojas de calificaciones y boletines 2026 limpiadas.');
            }

            // PASO 4: Obtener catálogo de todas las planillas en Supabase
            const { data: todasPlanillas, error: errPl } = await client
                .from('planillas')
                .select('id, nombre, grado, seccion, cuatrimestre');
            if (errPl || !todasPlanillas) throw new Error('Error leyendo planillas: ' + errPl?.message);

            const resolverPlanillasCurso2027 = (grado, seccion) => {
                const sufijos = { '1': '1RO', '2': '2DO', '3': '3RO', '4': '4TO', '5': '5TO', '6': '6TO' };
                const suf = sufijos[String(grado)] || (grado + '°');
                const reg = new RegExp('\\b(' + grado + '(?:RO|DO|TO|ER|MO|°)?|' + suf + ')\\s+' + seccion + '\\b', 'i');
                return todasPlanillas.filter(p => {
                    if (Number(p.grado) === Number(grado) && String(p.seccion || '').toUpperCase() === String(seccion).toUpperCase()) {
                        return true;
                    }
                    return reg.test(p.nombre);
                });
            };

            // PASO 5: Desactivar matrículas previas en alumno_planillas de los alumnos que van a cambiar de grado o quedar inactivos
            const dnisReasignar = [...aCargar.map(c => c.dni), ...aInactivar.map(c => c.dni)].filter(Boolean);
            for (let i = 0; i < dnisReasignar.length; i += 150) {
                const chunk = dnisReasignar.slice(i, i + 150);
                await client.from('alumno_planillas').update({ activo: false }).in('alumno_dni', chunk);
            }

            if (aInactivar.length > 0) {
                const dnisInact = aInactivar.map(c => c.dni);
                for (let i = 0; i < dnisInact.length; i += 150) {
                    const chunk = dnisInact.slice(i, i + 150);
                    await client.from('alumnos').update({ activo: false }).in('dni', chunk);
                }
                logConsola2027(`⚪ ${aInactivar.length} alumnos no inscriptos marcados como inactivos.`);
            }

            // PASO 6: Upsert de alumnos inscriptos 2027, asignación a su Grado/Sección 2027, carga de ficha DATOS y ordenamiento reglamentario
            const ahoraIso = new Date().toISOString();
            const lotesAlumnosUpsert = aCargar.map(c => ({
                dni: c.dni,
                apellido: String(c.apellido || '').trim(),
                nombre: String(c.nombre || '').trim(),
                sexo: String(c.sexo || '').trim().toUpperCase() || null,
                fecha_nacimiento: String(c.fechaNacimiento || '').trim() || null,
                activo: true,
                oculto: false,
                updated_at: ahoraIso
            }));

            for (let i = 0; i < lotesAlumnosUpsert.length; i += 200) {
                const chunk = lotesAlumnosUpsert.slice(i, i + 200);
                const { error: errUpAl } = await client.from('alumnos').upsert(chunk, { onConflict: 'dni' });
                if (errUpAl) throw new Error('Error actualizando tabla alumnos: ' + errUpAl.message);
            }

            // Agrupar aCargar por curso destino (grado|seccion) para ordenar Varones A-Z y Mujeres A-Z
            const porCursoDestino = new Map();
            aCargar.forEach(c => {
                const key = `${c.targetGrado}|${c.targetSeccion}`;
                if (!porCursoDestino.has(key)) porCursoDestino.set(key, []);
                porCursoDestino.get(key).push(c);
            });

            const matriculasUpsert = [];
            const datosCalifUpsert = [];

            for (const [cursoKey, listaCurso] of porCursoDestino.entries()) {
                const [gStr, secStr] = cursoKey.split('|');
                const gNum = Number(gStr);
                listaCurso.sort(compararAlumnosParaNuevoOrden);

                const planillasCurso = resolverPlanillasCurso2027(gNum, secStr);
                const planillasRegularesCurso = planillasCurso.filter(p => !/\bESP\b|ESPECIAL/i.test(p.nombre));

                listaCurso.forEach((cand, idx) => {
                    const ordenReglamentario = idx + 1;
                    // Matricular en todas las planillas del grado y sección (1º y 2º cuatrimestre y especiales)
                    planillasCurso.forEach(pl => {
                        matriculasUpsert.push({
                            planilla_id: pl.id,
                            alumno_dni: cand.dni,
                            numero_orden: ordenReglamentario,
                            activo: true,
                            oculto: false
                        });
                    });

                    // Si tiene ficha de inscripción del portal (studentData), guardar todos los datos personales, progenitores y auxiliares en la hoja DATOS
                    if (cand.studentData) {
                        const valoresDatos = mapearFichaInscriptoADatosHoja(
                            cand.studentData,
                            cand.dni,
                            cand.apellido,
                            cand.nombre,
                            cand.sexo,
                            cand.fechaNacimiento,
                            gNum,
                            secStr
                        );
                        valoresDatos['Nro.'] = String(ordenReglamentario);
                        valoresDatos['NRO.'] = String(ordenReglamentario);

                        planillasRegularesCurso.forEach(plReg => {
                            datosCalifUpsert.push({
                                planilla_id: plReg.id,
                                alumno_dni: cand.dni,
                                nombre_hoja: 'DATOS',
                                valores: valoresDatos,
                                updated_by: 'inscripcion_portal_2027',
                                updated_at: ahoraIso
                            });
                        });
                    }
                });

                logConsola2027(`✔ Curso 2027 ${gNum}° "${secStr}": ${listaCurso.length} alumnos matriculados y ordenados (#1 a #${listaCurso.length}).`);
            }

            for (let i = 0; i < matriculasUpsert.length; i += 250) {
                const chunk = matriculasUpsert.slice(i, i + 250);
                const { error: errMat } = await client
                    .from('alumno_planillas')
                    .upsert(chunk, { onConflict: 'planilla_id,alumno_dni' });
                if (errMat) throw new Error('Error guardando matrículas 2027: ' + errMat.message);
            }

            for (let i = 0; i < datosCalifUpsert.length; i += 200) {
                const chunk = datosCalifUpsert.slice(i, i + 200);
                const { error: errDat } = await client
                    .from('calificaciones')
                    .upsert(chunk, { onConflict: 'planilla_id,alumno_dni,nombre_hoja' });
                if (errDat) throw new Error('Error guardando fichas DATOS 2027: ' + errDat.message);
            }

            // Limpiar cachés locales
            try {
                window._padronAlumnosAdminCache = null;
                todasPlanillas.forEach(limpiarCacheLocalPlanilla);
            } catch (_) {}

            logConsola2027(`\n🎉 ¡APERTURA DEL CICLO LECTIVO 2027 COMPLETADA CON ÉXITO!`);
            if (consola2027Resumen) consola2027Resumen.textContent = `Completado: ${aCargar.length} alumnos activos en 2027`;
            M.toast({
                html: `🎉 Ciclo Lectivo 2027 aplicado: ${aCargar.length} alumnos cargados con sus fichas completas.`,
                classes: 'green darken-2',
                displayLength: 6000
            });

            await recargarPlanillaAbiertaEnPantallaSiCorresponde();
        } catch (err) {
            console.error('[Ciclo2027] Error aplicando ciclo 2027:', err);
            logConsola2027(`❌ Error crítico: ${err.message}`);
            M.toast({ html: '❌ Error: ' + err.message, classes: 'red darken-3' });
        } finally {
            ciclo2027EnCurso = false;
            if (btnEjec) {
                btnEjec.disabled = false;
                btnEjec.innerHTML = '<i class="material-icons left">rocket_launch</i>APLICAR APERTURA CICLO LECTIVO 2027';
            }
            if (btnSim) btnSim.disabled = false;
        }
    });

    instance.open();
}

// ============================================================================
// MOTOR REAL DE SINCRONIZACIÓN GOOGLE SHEETS ➔ SUPABASE (EJECUCIÓN EN NAVEGADOR)
// ============================================================================
const APPS_SCRIPT_URLS_SYNC = [
    "https://script.google.com/macros/s/AKfycby_SOVso62pE-AggkjhoaSRA1iQ6Gndr27YchudExl3pbFHvpxh4yGmd3FDfVGHBjrR/exec",
    "https://script.google.com/macros/s/AKfycbyAjxyFWJZTIqvYo2bfq1vNDlEaIMHrqo9Zqb96SnRHy4WWJrIa7XeUsIlDwo0N-JuZYA/exec",
    "https://script.google.com/macros/s/AKfycbzlzK4XbDRVcuvGF5f1pjaeSOrkhPLbfnTrc7morbQd8aQxmkiWLRRrXSZ1FbVuL9_2KQ/exec"
];
let _rrIndexSync = 0;

function crearErrorSyncEtapa(stage, message) {
    const err = new Error(message);
    err.syncStage = stage;
    return err;
}

function clasificarErrorSyncSheets(err, etapaPorDefecto = 'Sincronización') {
    const etapa = (err && err.syncStage) || etapaPorDefecto;
    const rawMsg = String((err && err.message) || err || 'Error desconocido').trim();
    const detalleTecnico = rawMsg.length > 300 ? `${rawMsg.slice(0, 300)}…` : rawMsg;

    let motivo = detalleTecnico || 'Error inesperado durante la sincronización';
    if ((err && err.name === 'AbortError') || /abort|timeout|tiempo de espera/i.test(rawMsg)) {
        motivo = 'Tiempo de espera agotado (>90s) esperando respuesta de Google Apps Script';
    } else if (/HTTP 429|Too Many Requests|quota|cuota|Service invoked too many times|Rate Limit/i.test(rawMsg)) {
        motivo = 'Límite de cuota o saturación temporal de Google Apps Script';
    } else if (/HTTP 401|HTTP 403|Access denied|permission|permiso|unauthorized/i.test(rawMsg)) {
        motivo = 'Sin permisos para acceder a la planilla en Google Drive';
    } else if (/HTTP 404|not found|no encontrad|Document is missing|eliminad|trashed/i.test(rawMsg)) {
        motivo = 'Planilla no encontrada o eliminada en Google Drive';
    } else if (/HTTP 5\d\d|Service Unavailable|Bad Gateway|Internal Server Error/i.test(rawMsg)) {
        motivo = 'Error temporal en los servidores de Google Apps Script (HTTP 5xx)';
    } else if (/Respuesta no JSON|<!DOCTYPE|<html/i.test(rawMsg)) {
        motivo = 'Google Apps Script devolvió una página HTML en lugar de datos (posible saturación, cuota excedida o error temporal)';
    } else if (/Failed to fetch|NetworkError|Load failed|ERR_NETWORK|fetch failed/i.test(rawMsg)) {
        motivo = 'Error de conexión de red al comunicarse con el servidor';
    } else if (/no tiene spreadsheet_id/i.test(rawMsg)) {
        motivo = 'La planilla no tiene spreadsheet_id configurado en Supabase';
    } else if (/No se recibieron datos/i.test(rawMsg)) {
        motivo = 'Google Sheets no devolvió datos para esta planilla';
    } else if (/planilla_hojas/i.test(rawMsg)) {
        motivo = 'Error al actualizar estructura de hojas en Supabase';
    } else if (/Error actualizando alumnos/i.test(rawMsg)) {
        motivo = 'Error al guardar alumnos en Supabase';
    } else if (/Error actualizando matrículas/i.test(rawMsg)) {
        motivo = 'Error al guardar matrículas en Supabase';
    } else if (/Error guardando calificaciones/i.test(rawMsg)) {
        motivo = 'Error al guardar calificaciones en Supabase';
    } else if (/propagando notas especiales|Propagación|consolidando notas/i.test(rawMsg)) {
        motivo = 'Error al consolidar notas de área especial en la planilla regular';
    }

    return { etapa, motivo, detalleTecnico };
}
window.clasificarErrorSyncSheets = clasificarErrorSyncSheets;

async function fetchAppsScriptSyncConReintento(action, payload, intentos = 3) {
    let ultimoError = null;
    for (let i = 0; i < intentos; i++) {
        const url = APPS_SCRIPT_URLS_SYNC[(_rrIndexSync++) % APPS_SCRIPT_URLS_SYNC.length];
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 90000);
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action, payload }),
                signal: controller.signal
            });
            clearTimeout(timer);
            const text = await res.text();
            if (!res.ok) {
                const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 160);
                throw crearErrorSyncEtapa('Lectura Google Sheets', `HTTP ${res.status} en Google Apps Script${snippet ? ': ' + snippet : ''}`);
            }
            let json;
            try {
                json = JSON.parse(text);
            } catch (e) {
                throw crearErrorSyncEtapa('Lectura Google Sheets', `Respuesta no JSON de Apps Script (HTTP ${res.status}): ${text.replace(/\s+/g, ' ').substring(0, 160)}`);
            }
            if (json && json.status === 'error') {
                throw crearErrorSyncEtapa('Lectura Google Sheets', json.message || 'Error devuelto por Google Apps Script');
            }
            return json.data !== undefined ? json.data : json;
        } catch (err) {
            clearTimeout(timer);
            if (err && err.name === 'AbortError') {
                ultimoError = crearErrorSyncEtapa('Lectura Google Sheets', `Tiempo de espera agotado (>90s) en intento ${i + 1}/${intentos}`);
            } else {
                if (err && !err.syncStage) err.syncStage = 'Lectura Google Sheets';
                ultimoError = err;
            }
            await new Promise(r => setTimeout(r, 1500 * (i + 1)));
        }
    }
    if (ultimoError && !ultimoError.syncStage) ultimoError.syncStage = 'Lectura Google Sheets';
    throw ultimoError;
}

function normalizarFormatoCursoSync(data) {
    if (data && data.courseFormat === 'compact-v1') {
        const compactSheets = Array.isArray(data.sheets) ? data.sheets : [];
        const sheetConfigs = {};
        compactSheets.forEach(sheet => {
            if (sheet && sheet.name) {
                sheetConfigs[sheet.name] = {
                    allHeaders: sheet.allHeaders || [],
                    editableFields: sheet.editableFields || []
                };
            }
        });

        const students = (data.students || []).map(student => {
            const datosHojas = {};
            (student.sheets || []).forEach((compactRow, sheetIndex) => {
                const sheet = compactSheets[sheetIndex];
                if (!compactRow || !sheet || !sheet.name) return;
                const values = compactRow[1] || [];
                const row = {};
                (sheet.allHeaders || []).forEach((header, colIndex) => {
                    if (!header) return;
                    const val = values[colIndex] == null ? '' : String(values[colIndex]);
                    if (row[header] === undefined || row[header] === '' || val !== '') {
                        row[header] = val;
                    }
                });
                row._rowIndex = compactRow[0];
                datosHojas[sheet.name] = row;
            });
            return {
                dni: String(student.dni || '').trim(),
                nombreCompleto: String(student.nombreCompleto || '').trim(),
                datosHojas
            };
        });

        return {
            sheetOrder: compactSheets.map(s => s.name).filter(Boolean),
            sheets: sheetConfigs,
            students
        };
    }
    return data;
}

function parsePlanillaInfoSync(nombre) {
    const norm = String(nombre || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toUpperCase().trim();
    const esSegundo = /(?:2\s*(?:º|°|DO)?\s*CUAT|SEGUNDO\s*CUAT)/i.test(norm);
    const sinCuatri = norm.replace(/[12]\s*(?:RO|DO|ER|TO|º|°)?\s*CUATRIMESTRE/gi, '');
    const m = sinCuatri.match(/\b([1-6])\s*(?:RO|DO|TO|ER|MO|º|°)?\b/i);
    const sinEsp = sinCuatri.replace(/\bESP\b/gi, '').trim();
    const mSec = sinEsp.match(/(?:^|\s)([A-L])(?:\s|$)/i);

    let materia = null;
    if (/INGLES/i.test(norm)) materia = 'INGLES';
    else if (/FISICA/i.test(norm)) materia = 'ED_FISICA';
    else if (/MUSICA/i.test(norm)) materia = 'MUSICA';
    else if (/PLASTICA|ARTISTICA/i.test(norm)) materia = 'PLASTICA';
    else if (/TECNOLOGIA/i.test(norm)) materia = 'TECNOLOGIA';

    return {
        esSegundo: esSegundo ? 2 : 1,
        grado: m ? String(m[1]) : null,
        seccion: mSec ? String(mSec[1]).toUpperCase() : null,
        materia,
        esEspecial: /\bESP\b|ESPECIAL/i.test(norm)
    };
}

function limpiarCacheLocalPlanilla(planilla) {
    if (!planilla) return;
    const claves = [
        'misericordia_data_' + planilla.spreadsheet_id,
        'misericordia_data_' + planilla.id,
        'misericordia_data_' + planilla.nombre
    ];
    claves.forEach(k => {
        try { sessionStorage.removeItem(k); } catch (e) {}
        try { localStorage.removeItem(k); } catch (e) {}
        if (typeof window.removeCacheKey === 'function') {
            try { window.removeCacheKey(k); } catch (e) {}
        }
    });
}

async function sincronizarCursoIndividualDesdeSheets(planilla, client) {
    client = client || window.supabaseClient;
    if (!client) throw crearErrorSyncEtapa('Conexión Supabase', 'Cliente Supabase no disponible.');
    if (!planilla || !planilla.spreadsheet_id) {
        throw crearErrorSyncEtapa('Validación de planilla', `La planilla "${planilla ? planilla.nombre : ''}" no tiene spreadsheet_id.`);
    }

    const emailAdmin = 'misericordiaplanillas@gmail.com';
    const rawCursoData = await fetchAppsScriptSyncConReintento('cargarTodoElCurso', [
        planilla.spreadsheet_id,
        emailAdmin,
        { compact: true }
    ]);

    if (!rawCursoData || rawCursoData.error) {
        throw crearErrorSyncEtapa('Lectura Google Sheets', (rawCursoData && rawCursoData.error) || 'No se recibieron datos de Google Sheets');
    }

    const cursoData = normalizarFormatoCursoSync(rawCursoData);
    const sheetOrder = cursoData.sheetOrder || Object.keys(cursoData.sheets || {});
    const sheets = cursoData.sheets || {};
    const students = cursoData.students || [];

    // 1. Batch upsert en planilla_hojas
    const hojasMap = new Map();
    for (let ord = 0; ord < sheetOrder.length; ord++) {
        const nombreHoja = sheetOrder[ord];
        if (!nombreHoja) continue;
        const configHoja = sheets[nombreHoja] || {};
        hojasMap.set(`${planilla.id}|${nombreHoja}`, {
            planilla_id: planilla.id,
            nombre_hoja: nombreHoja,
            orden: ord + 1,
            all_headers: configHoja.allHeaders || [],
            editable_fields: configHoja.editableFields || [],
            es_especial: /\bESP\b|PLASTICA|MUSICA|FISICA|INGLES/i.test(planilla.nombre)
        });
    }
    if (hojasMap.size > 0) {
        const { error: errHojas } = await client
            .from('planilla_hojas')
            .upsert(Array.from(hojasMap.values()), { onConflict: 'planilla_id,nombre_hoja' });
        if (errHojas) throw crearErrorSyncEtapa('Estructura de hojas (Supabase)', `Error actualizando planilla_hojas en ${planilla.nombre}: ${errHojas.message}`);
    }

    // 2. Preparar batch de alumnos, matrículas y calificaciones
    const alumnosMap = new Map();
    const matriculasMap = new Map();
    const calificacionesMap = new Map();
    const ahoraIso = new Date().toISOString();

    let orden = 1;
    for (const st of students) {
        const dni = String(st.dni || '').trim();
        if (!dni) continue;

        const tieneHojaDatos = Boolean(st.datosHojas && st.datosHojas['DATOS']);
        const hojaRef = (st.datosHojas && (st.datosHojas['DATOS'] || st.datosHojas['NOTAS_ÁREAS_ESPECIALES'] || Object.values(st.datosHojas)[0])) || {};
        const datosPersonales = tieneHojaDatos ? st.datosHojas['DATOS'] : hojaRef;
        let apellido = String(datosPersonales['APELLIDO'] || '').trim();
        let nombre = String(datosPersonales['NOMBRE'] || '').trim();

        if (!apellido && !nombre && st.nombreCompleto) {
            const partes = String(st.nombreCompleto).split(',');
            apellido = partes[0] ? partes[0].trim() : String(st.nombreCompleto).trim();
            nombre = partes[1] ? partes[1].trim() : '';
        }

        const sexo = String(datosPersonales['SEXO'] || '').trim();
        const fechaNac = String(datosPersonales['FECHA NACIMIENTO'] || datosPersonales['FECHA DE NACIMIENTO'] || datosPersonales['FECHA DE NAC'] || '').trim();

        const ocultoVal = String(datosPersonales['OCULTO'] ?? hojaRef['OCULTO'] ?? '').toUpperCase().trim();
        let estaOculto = (ocultoVal === 'SI' || ocultoVal === 'SÍ' || ocultoVal === 'TRUE');

        const activoVal = String(datosPersonales['ACTIVOS'] ?? datosPersonales['ESTADO'] ?? hojaRef['ACTIVOS'] ?? hojaRef['ESTADO'] ?? '').toUpperCase().trim();
        const nroEnHoja = String(hojaRef['Nro.'] ?? hojaRef['NRO.'] ?? hojaRef['NRO'] ?? '').trim();
        const inactivoPorNroVacioEspecial = !tieneHojaDatos && nroEnHoja === '' && (activoVal === '' || activoVal === 'FALSE' || activoVal === 'FALSO' || activoVal === 'NO' || activoVal === '0');
        const estaActivo = !inactivoPorNroVacioEspecial && (activoVal === '' || activoVal === 'TRUE' || activoVal === 'VERDADERO' || activoVal === 'SI' || activoVal === 'SÍ' || activoVal === '1');
        if (!estaActivo) estaOculto = true;

        const alumnoPayload = tieneHojaDatos
            ? {
                dni,
                apellido: apellido || '',
                nombre: nombre || '',
                sexo: sexo || null,
                fecha_nacimiento: fechaNac || null,
                activo: estaActivo,
                oculto: estaOculto,
                updated_at: ahoraIso
            }
            : {
                dni,
                apellido: apellido || '',
                nombre: nombre || '',
                updated_at: ahoraIso
            };
        alumnosMap.set(dni, alumnoPayload);

        matriculasMap.set(`${planilla.id}|${dni}`, {
            planilla_id: planilla.id,
            alumno_dni: dni,
            numero_orden: estaActivo ? (orden++) : 999,
            activo: estaActivo,
            oculto: estaOculto
        });

        if (st.datosHojas && typeof st.datosHojas === 'object') {
            for (const hojaNombre of sheetOrder) {
                if (!hojaNombre) continue;
                const valoresHoja = st.datosHojas[hojaNombre];
                if (valoresHoja && typeof valoresHoja === 'object') {
                    const copiaValores = { ...valoresHoja };
                    delete copiaValores._rowIndex;
                    calificacionesMap.set(`${planilla.id}|${dni}|${hojaNombre}`, {
                        planilla_id: planilla.id,
                        alumno_dni: dni,
                        nombre_hoja: hojaNombre,
                        valores: copiaValores,
                        updated_by: 'sync_sheets_manual',
                        updated_at: ahoraIso
                    });
                }
            }
        }
    }

    // -------------------------------------------------------------------------
    // DETECCIÓN Y ACTUALIZACIÓN DIRECTA DE CAMBIO DE DNI (Mismo Apellido y Nombre)
    // Con protección ante colisiones de DNI entre alumnos de distintos cursos:
    // nunca dispara ON UPDATE CASCADE si el DNI viejo pertenece a otro alumno en otra planilla.
    // -------------------------------------------------------------------------
    const normNom = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const extraerNombreDeValores = (vals) => {
        if (!vals || typeof vals !== 'object') return { apellido: '', nombre: '', clave: '' };
        let ap = String(vals['APELLIDO'] || '').trim();
        let nom = String(vals['NOMBRE'] || '').trim();
        if (!ap && !nom && (vals['APELLIDO Y NOMBRE'] || vals['ALUMNO'])) {
            const full = String(vals['APELLIDO Y NOMBRE'] || vals['ALUMNO']).trim();
            const partes = full.split(',');
            ap = partes[0] ? partes[0].trim() : full;
            nom = partes[1] ? partes[1].trim() : '';
        }
        return { apellido: ap, nombre: nom, clave: normNom(`${ap}|${nom}`) };
    };
    const obtenerCursoClave = (nombrePlanilla) => {
        const info = parsePlanillaInfoSync(nombrePlanilla);
        return (info && info.grado && info.seccion) ? `${info.grado}${info.seccion}` : '';
    };

    try {
        const { data: matActuales } = await client
            .from('alumno_planillas')
            .select('alumno_dni, alumnos(dni, apellido, nombre)')
            .eq('planilla_id', planilla.id);

        if (matActuales && matActuales.length > 0) {
            const { data: califsPlanillaActual } = await client
                .from('calificaciones')
                .select('alumno_dni, nombre_hoja, valores')
                .eq('planilla_id', planilla.id);

            const califsLocalPorDni = new Map();
            for (const c of (califsPlanillaActual || [])) {
                const d = String(c.alumno_dni || '').trim();
                if (!d) continue;
                if (!califsLocalPorDni.has(d)) califsLocalPorDni.set(d, []);
                califsLocalPorDni.get(d).push(c);
            }

            const infoLocalPorDni = new Map();
            const actualesPorNombre = new Map();
            const cursoActual = obtenerCursoClave(planilla.nombre);

            matActuales.forEach(m => {
                const dniEx = String(m.alumno_dni || (m.alumnos && m.alumnos.dni) || '').trim();
                if (!dniEx) return;
                const al = m.alumnos || {};
                const claveGlobal = normNom(`${al.apellido || ''}|${al.nombre || ''}`);

                const hojasEx = califsLocalPorDni.get(dniEx) || [];
                const hojaDatos = hojasEx.find(h => h.nombre_hoja === 'DATOS');
                const hojaEsp = hojasEx.find(h => h.nombre_hoja === 'NOTAS_ÁREAS_ESPECIALES');
                let nomLocal = extraerNombreDeValores(hojaDatos && hojaDatos.valores);
                if (!nomLocal.clave) nomLocal = extraerNombreDeValores(hojaEsp && hojaEsp.valores);
                if (!nomLocal.clave) {
                    for (const h of hojasEx) {
                        const cand = extraerNombreDeValores(h.valores);
                        if (cand.clave) { nomLocal = cand; break; }
                    }
                }
                const clavePreferida = nomLocal.clave || claveGlobal;
                infoLocalPorDni.set(dniEx, {
                    dni: dniEx,
                    claveLocal: nomLocal.clave,
                    claveGlobal,
                    clavePreferida
                });
                if (clavePreferida) {
                    const previo = actualesPorNombre.get(clavePreferida);
                    if (!previo || (alumnosMap.has(previo) && !alumnosMap.has(dniEx))) {
                        actualesPorNombre.set(clavePreferida, dniEx);
                    }
                }
            });

            const dnisMigradosEnPlanilla = new Set();

            for (const [dniHoja, alPayload] of alumnosMap.entries()) {
                const claveHoja = normNom(`${alPayload.apellido}|${alPayload.nombre}`);
                if (!claveHoja) continue;

                const dniViejo = actualesPorNombre.get(claveHoja);
                if (dniViejo && dniViejo !== dniHoja) {
                    console.log(`[SyncSheets] ${planilla.nombre}: Detectado cambio de DNI para ${alPayload.apellido}, ${alPayload.nombre}: ${dniViejo} ➔ ${dniHoja}`);

                    // Inspeccionar todas las matrículas y calificaciones de dniViejo para detectar colisiones con otro alumno
                    const { data: todasMatsViejo } = await client
                        .from('alumno_planillas')
                        .select('id, planilla_id, planillas(id, nombre)')
                        .eq('alumno_dni', dniViejo);

                    const { data: todasCalifsViejo } = await client
                        .from('calificaciones')
                        .select('id, planilla_id, nombre_hoja, valores')
                        .eq('alumno_dni', dniViejo);

                    const califsPorPid = new Map();
                    for (const cv of (todasCalifsViejo || [])) {
                        if (!califsPorPid.has(cv.planilla_id)) califsPorPid.set(cv.planilla_id, []);
                        califsPorPid.get(cv.planilla_id).push(cv);
                    }

                    const pidsSet = new Set([planilla.id]);
                    (todasMatsViejo || []).forEach(mv => pidsSet.add(mv.planilla_id));
                    (todasCalifsViejo || []).forEach(cv => pidsSet.add(cv.planilla_id));

                    const nombrePlanillaPorPid = new Map([[planilla.id, planilla.nombre]]);
                    (todasMatsViejo || []).forEach(mv => {
                        if (mv.planillas && mv.planillas.nombre) {
                            nombrePlanillaPorPid.set(mv.planilla_id, mv.planillas.nombre);
                        }
                    });

                    const planillasDeEsteAlumno = new Set([planilla.id]);
                    const planillasDeOtroAlumno = new Set();
                    let datosOtroAlumno = null;

                    for (const pid of pidsSet) {
                        if (pid === planilla.id) continue;
                        const cList = califsPorPid.get(pid) || [];
                        let tieneNombreDistinto = false;
                        let tieneMismoNombre = false;
                        for (const cv of cList) {
                            const infoNom = extraerNombreDeValores(cv.valores);
                            if (!infoNom.clave) continue;
                            if (infoNom.clave !== claveHoja) {
                                tieneNombreDistinto = true;
                                if (!datosOtroAlumno && (infoNom.apellido || infoNom.nombre)) {
                                    datosOtroAlumno = { apellido: infoNom.apellido, nombre: infoNom.nombre };
                                }
                            } else {
                                tieneMismoNombre = true;
                            }
                        }

                        if (tieneNombreDistinto) {
                            planillasDeOtroAlumno.add(pid);
                        } else if (tieneMismoNombre) {
                            planillasDeEsteAlumno.add(pid);
                        } else {
                            const cursoPid = obtenerCursoClave(nombrePlanillaPorPid.get(pid) || '');
                            if (cursoActual && cursoPid === cursoActual) {
                                planillasDeEsteAlumno.add(pid);
                            } else {
                                planillasDeOtroAlumno.add(pid);
                            }
                        }
                    }

                    if (planillasDeOtroAlumno.size > 0) {
                        console.warn(`[SyncSheets] ⚠️ Colisión de DNI detectada para ${dniViejo}: existen ${planillasDeOtroAlumno.size} planilla(s) de otro alumno. Se migra solo a ${alPayload.apellido}, ${alPayload.nombre} hacia ${dniHoja} sin cascada global.`);

                        // Asegurar existencia de dniHoja en alumnos sin tocar dniViejo
                        await client.from('alumnos').upsert([alPayload], { onConflict: 'dni' });

                        // Migrar solo alumno_planillas de las planillas pertenecientes a este alumno
                        for (const mv of (todasMatsViejo || [])) {
                            if (!planillasDeEsteAlumno.has(mv.planilla_id)) continue;
                            const { data: tieneMatNuevo } = await client
                                .from('alumno_planillas')
                                .select('id')
                                .eq('planilla_id', mv.planilla_id)
                                .eq('alumno_dni', dniHoja)
                                .maybeSingle();
                            if (!tieneMatNuevo) {
                                await client
                                    .from('alumno_planillas')
                                    .update({ alumno_dni: dniHoja })
                                    .eq('id', mv.id);
                            } else {
                                await client
                                    .from('alumno_planillas')
                                    .delete()
                                    .eq('id', mv.id);
                            }
                        }

                        // Migrar solo calificaciones de las planillas pertenecientes a este alumno
                        for (const cv of (todasCalifsViejo || [])) {
                            if (!planillasDeEsteAlumno.has(cv.planilla_id)) continue;
                            const { data: tieneCalifNuevo } = await client
                                .from('calificaciones')
                                .select('id')
                                .eq('planilla_id', cv.planilla_id)
                                .eq('alumno_dni', dniHoja)
                                .eq('nombre_hoja', cv.nombre_hoja)
                                .maybeSingle();
                            if (!tieneCalifNuevo) {
                                const valsActualizados = cv.valores && typeof cv.valores === 'object'
                                    ? { ...cv.valores, DNI: dniHoja }
                                    : cv.valores;
                                await client
                                    .from('calificaciones')
                                    .update({ alumno_dni: dniHoja, valores: valsActualizados })
                                    .eq('id', cv.id);
                            } else {
                                await client
                                    .from('calificaciones')
                                    .delete()
                                    .eq('id', cv.id);
                            }
                        }

                        // Restaurar el nombre del otro alumno en el registro global de dniViejo si fue sobrescrito
                        if (datosOtroAlumno && (datosOtroAlumno.apellido || datosOtroAlumno.nombre)) {
                            await client
                                .from('alumnos')
                                .update({
                                    apellido: datosOtroAlumno.apellido,
                                    nombre: datosOtroAlumno.nombre,
                                    updated_at: ahoraIso
                                })
                                .eq('dni', dniViejo);
                        }

                        dnisMigradosEnPlanilla.add(dniViejo);
                    } else {
                        // Comprobar si dniHoja ya existe en la tabla alumnos
                        const { data: existeNuevo } = await client
                            .from('alumnos')
                            .select('dni')
                            .eq('dni', dniHoja)
                            .maybeSingle();

                        if (!existeNuevo) {
                            // Actualizar DNI en la tabla alumnos. La restricción ON UPDATE CASCADE
                            // propaga el cambio automáticamente a alumno_planillas y calificaciones.
                            const { error: errUpdDni } = await client
                                .from('alumnos')
                                .update({
                                    dni: dniHoja,
                                    apellido: alPayload.apellido,
                                    nombre: alPayload.nombre,
                                    updated_at: ahoraIso
                                })
                                .eq('dni', dniViejo);

                            if (errUpdDni) {
                                console.warn('[SyncSheets] Aviso al actualizar DNI:', errUpdDni.message);
                            } else {
                                console.log(`[SyncSheets] DNI actualizado correctamente en base de datos: ${dniViejo} ➔ ${dniHoja}`);
                            }
                        } else {
                            // Si ya existe el registro con dniHoja: unificar calificaciones y matrículas sin dejar huérfanos
                            try {
                                for (const mv of (todasMatsViejo || [])) {
                                    const { data: tieneMatNuevo } = await client
                                        .from('alumno_planillas')
                                        .select('id')
                                        .eq('planilla_id', mv.planilla_id)
                                        .eq('alumno_dni', dniHoja)
                                        .maybeSingle();
                                    if (!tieneMatNuevo) {
                                        await client
                                            .from('alumno_planillas')
                                            .update({ alumno_dni: dniHoja })
                                            .eq('id', mv.id);
                                    }
                                }

                                for (const cv of (todasCalifsViejo || [])) {
                                    const { data: tieneCalifNuevo } = await client
                                        .from('calificaciones')
                                        .select('id')
                                        .eq('planilla_id', cv.planilla_id)
                                        .eq('alumno_dni', dniHoja)
                                        .eq('nombre_hoja', cv.nombre_hoja)
                                        .maybeSingle();
                                    if (!tieneCalifNuevo) {
                                        const valsActualizados = cv.valores && typeof cv.valores === 'object'
                                            ? { ...cv.valores, DNI: dniHoja }
                                            : cv.valores;
                                        await client
                                            .from('calificaciones')
                                            .update({ alumno_dni: dniHoja, valores: valsActualizados })
                                            .eq('id', cv.id);
                                    }
                                }

                                await client.from('calificaciones').delete().eq('alumno_dni', dniViejo);
                                await client.from('alumno_planillas').delete().eq('alumno_dni', dniViejo);
                                await client.from('alumnos').delete().eq('dni', dniViejo);
                            } catch (eMerge) {
                                console.warn('[SyncSheets] Aviso unificando DNI previo:', eMerge.message);
                            }
                        }

                        // Actualizar el campo DNI en el jsonb de calificaciones si todavía contiene el DNI viejo
                        try {
                            const { data: califsAfectadas } = await client
                                .from('calificaciones')
                                .select('id, valores')
                                .eq('alumno_dni', dniHoja);
                            for (const c of (califsAfectadas || [])) {
                                if (c.valores && typeof c.valores === 'object' && c.valores.DNI === dniViejo) {
                                    await client
                                        .from('calificaciones')
                                        .update({ valores: { ...c.valores, DNI: dniHoja } })
                                        .eq('id', c.id);
                                }
                            }
                        } catch (eJsonbDni) {
                            console.warn('[SyncSheets] Aviso actualizando DNI en JSONB de calificaciones:', eJsonbDni.message);
                        }

                        dnisMigradosEnPlanilla.add(dniViejo);
                    }
                }
            }

            // Limpieza automática de residuos de colisión en esta planilla
            const clavesHojaActivas = new Map();
            for (const [dniHoja, alPayload] of alumnosMap.entries()) {
                const cl = normNom(`${alPayload.apellido}|${alPayload.nombre}`);
                if (cl) clavesHojaActivas.set(cl, dniHoja);
            }
            for (const [dniEx, infoEx] of infoLocalPorDni.entries()) {
                if (alumnosMap.has(dniEx) || dnisMigradosEnPlanilla.has(dniEx)) continue;
                if (!infoEx.claveLocal || !infoEx.claveGlobal || infoEx.claveGlobal === infoEx.claveLocal) continue;
                const dniHojaCoincidente = clavesHojaActivas.get(infoEx.claveLocal);
                if (dniHojaCoincidente && dniHojaCoincidente !== dniEx) {
                    console.log(`[SyncSheets] 🧹 Limpiando residuo de colisión en ${planilla.nombre}: DNI ${dniEx} (nombre local coincide con ${dniHojaCoincidente}, global pertenece a otro alumno).`);
                    await client.from('calificaciones').delete().eq('planilla_id', planilla.id).eq('alumno_dni', dniEx);
                    await client.from('alumno_planillas').delete().eq('planilla_id', planilla.id).eq('alumno_dni', dniEx);
                }
            }
        }
    } catch (eDniCheck) {
        console.warn(`[SyncSheets] Aviso en verificación de cambio de DNI en ${planilla.nombre}:`, eDniCheck.message);
    }

    // Proteger estado global activo/oculto en 'alumnos' si un alumno inactivo/oculto aquí sigue activo en otra planilla
    try {
        const dnisInactivosEnHoja = Array.from(alumnosMap.values())
            .filter(a => a.activo === false || a.oculto === true)
            .map(a => a.dni)
            .filter(Boolean);
        if (dnisInactivosEnHoja.length > 0) {
            const { data: otrasActivas } = await client
                .from('alumno_planillas')
                .select('alumno_dni, planilla_id')
                .in('alumno_dni', dnisInactivosEnHoja)
                .eq('activo', true)
                .eq('oculto', false)
                .neq('planilla_id', planilla.id);
            const dnisActivosEnOtroLado = new Set((otrasActivas || []).map(r => String(r.alumno_dni || '').trim()));
            for (const dniAct of dnisActivosEnOtroLado) {
                const pAl = alumnosMap.get(dniAct);
                if (pAl) {
                    pAl.activo = true;
                    pAl.oculto = false;
                }
            }
        }
    } catch (eProtAct) {
        console.warn(`[SyncSheets] Aviso protegiendo estado global activo en ${planilla.nombre}:`, eProtAct.message);
    }

    if (alumnosMap.size > 0) {
        const { error: errAl } = await client
            .from('alumnos')
            .upsert(Array.from(alumnosMap.values()), { onConflict: 'dni' });
        if (errAl) throw crearErrorSyncEtapa('Guardado Alumnos (Supabase)', `Error actualizando alumnos en ${planilla.nombre}: ${errAl.message}`);
    }

    if (matriculasMap.size > 0) {
        const { error: errMat } = await client
            .from('alumno_planillas')
            .upsert(Array.from(matriculasMap.values()), { onConflict: 'planilla_id,alumno_dni' });
        if (errMat) throw crearErrorSyncEtapa('Guardado Matrículas (Supabase)', `Error actualizando matrículas en ${planilla.nombre}: ${errMat.message}`);
    }

    if (calificacionesMap.size > 0) {
        // Leer calificaciones previas de esta planilla para registrar en auditoría cualquier cambio real (permitiendo restaurar hacia atrás)
        const mapaPreviasSync = new Map();
        try {
            const { data: prevCalifs } = await client
                .from('calificaciones')
                .select('alumno_dni, nombre_hoja, valores')
                .eq('planilla_id', planilla.id);
            (prevCalifs || []).forEach(r => {
                mapaPreviasSync.set(`${planilla.id}|${String(r.alumno_dni).trim()}|${r.nombre_hoja}`, (r.valores && typeof r.valores === 'object') ? r.valores : {});
            });
        } catch (ePrevS) {}

        const califsArr = Array.from(calificacionesMap.values());
        // Upsert en bloques de 250 para evitar payloads excesivos
        for (let i = 0; i < califsArr.length; i += 250) {
            const chunk = califsArr.slice(i, i + 250);
            const { error: errCal } = await client
                .from('calificaciones')
                .upsert(chunk, { onConflict: 'planilla_id,alumno_dni,nombre_hoja' });
            if (errCal) throw crearErrorSyncEtapa('Guardado Calificaciones (Supabase)', `Error guardando calificaciones en ${planilla.nombre}: ${errCal.message}`);
        }

        // Registrar en auditoría si alguna calificación que ya existía en Supabase fue modificada por la sincronización
        if (mapaPreviasSync.size > 0 && typeof getAuditSupabaseClient === 'function') {
            try {
                const clavesIdIgnorar = new Set(['DNI', 'D.N.I', 'APELLIDO Y NOMBRE', 'APELLIDO', 'NOMBRE', 'NRO.', 'Nro.', 'NRO', 'N°', 'Nº', 'NUMERO', 'NUMERO DE ORDEN', 'ACTIVOS', 'ESTADO', 'OCULTO', '_rowIndex']);
                const logsSync = [];
                for (const [claveMap, itemNuevo] of calificacionesMap.entries()) {
                    if (!mapaPreviasSync.has(claveMap)) continue;
                    if (/BOLETIN/i.test(itemNuevo.nombre_hoja)) continue;
                    const antesObj = mapaPreviasSync.get(claveMap) || {};
                    const despuesObj = itemNuevo.valores || {};
                    const diffs = [];
                    const camposMod = {};
                    const todasClaves = new Set([...Object.keys(antesObj), ...Object.keys(despuesObj)]);
                    todasClaves.forEach(k => {
                        if (clavesIdIgnorar.has(k)) return;
                        const vA = String(antesObj[k] ?? '').trim();
                        const vD = String(despuesObj[k] ?? '').trim();
                        if (vA !== vD) {
                            diffs.push(`${k}: "${vA}" ➔ "${vD}"`);
                            camposMod[k] = { antes: vA, despues: vD };
                        }
                    });
                    if (diffs.length > 0) {
                        const textoLeg = `☁️ Sync Google Sheets: ${diffs.join(' | ')}`;
                        const snapTxt = typeof window.codificarCambiosConSnapshot === 'function'
                            ? window.codificarCambiosConSnapshot(textoLeg, {
                                tipo: String(itemNuevo.nombre_hoja).toUpperCase() === 'DATOS' ? 'DATOS' : 'CALIFICACIONES',
                                planilla_id: planilla.id,
                                nombre_planilla: planilla.nombre,
                                dni: itemNuevo.alumno_dni,
                                hoja: itemNuevo.nombre_hoja,
                                antes: antesObj,
                                despues: despuesObj,
                                campos: camposMod
                            })
                            : textoLeg;
                        logsSync.push({
                            usuario: 'Sincronización Google Sheets',
                            planilla_id: String(planilla.id),
                            nombre_planilla: planilla.nombre,
                            hoja: itemNuevo.nombre_hoja,
                            dni_alumno: itemNuevo.alumno_dni,
                            cambios: snapTxt
                        });
                    }
                }
                if (logsSync.length > 0) {
                    await getAuditSupabaseClient().from('auditoria').insert(logsSync.slice(0, 100));
                }
            } catch (eAudSync) {
                console.warn('[SyncSheets] Aviso guardando auditoría de cambios en sync:', eAudSync);
            }
        }
    }

    // Si es una planilla de Área Especial (ESP), consolidar automáticamente sus notas en la planilla regular del grado
    const infoPlanillaSync = parsePlanillaInfoSync(planilla.nombre);
    if (infoPlanillaSync.esEspecial && infoPlanillaSync.materia && infoPlanillaSync.grado && infoPlanillaSync.seccion) {
        try {
            await propagarNotasEspecialesEnLoteSync(planilla, infoPlanillaSync, students, client);
        } catch (errProp) {
            limpiarCacheLocalPlanilla(planilla);
            if (errProp && !errProp.syncStage) errProp.syncStage = 'Propagación Área Especial';
            throw errProp;
        }
    }

    limpiarCacheLocalPlanilla(planilla);

    return {
        planillaId: planilla.id,
        nombre: planilla.nombre,
        alumnosSincronizados: alumnosMap.size,
        hojasSincronizadas: hojasMap.size,
        registrosCalificaciones: calificacionesMap.size
    };
}
window.sincronizarCursoIndividualDesdeSheets = sincronizarCursoIndividualDesdeSheets;

function extraerNotaFinalEspecialSync(valores) {
    if (!valores) return '';
    const prom = valores['Promedio.'] || valores['Promedio'] || valores['PROMEDIO.'] || valores['PROMEDIO'] || valores['PROM'];
    if (prom !== undefined && prom !== null && String(prom).trim() !== '') {
        const n = Number(String(prom).replace(/,/g, '.'));
        return !isNaN(n) ? n.toFixed(2) : String(prom).trim();
    }
    const b1 = Number(String(valores['1 Bimestre'] || valores['1er Bimestre'] || valores['1° Bimestre'] || '').replace(/,/g, '.'));
    const b2 = Number(String(valores['2 Bimestre'] || valores['2do Bimestre'] || valores['2° Bimestre'] || '').replace(/,/g, '.'));
    const validas = [b1, b2].filter(n => !isNaN(n) && n > 0);
    if (validas.length > 0) {
        const avg = validas.reduce((a, b) => a + b, 0) / validas.length;
        return avg.toFixed(2);
    }
    return '';
}

function mapearColumnaMateriaEspecialSync(headers, materia, nombreHoja) {
    if (!Array.isArray(headers) || !materia) return null;
    const hUpper = headers.map(h => ({ original: h, upper: String(h || '').toUpperCase() }));
    const esBoletin = /BOLETIN/i.test(nombreHoja || '');

    if (materia === 'INGLES') {
        if (esBoletin) {
            const c = hUpper.find(h => h.upper.includes('EXTRANJ') || h.upper.includes('INGL'));
            return c ? c.original : null;
        }
        const c = hUpper.find(h => h.upper.includes('INGL') || h.upper.includes('EXTRANJ'));
        return c ? c.original : null;
    }
    if (materia === 'ED_FISICA') {
        const c = hUpper.find(h => h.upper.includes('FÍS') || h.upper.includes('FIS'));
        return c ? c.original : null;
    }
    if (materia === 'MUSICA') {
        if (esBoletin) {
            const c = hUpper.find(h => h.upper.includes('ARTIST') || h.upper.includes('ARTÍST'));
            if (c) return c.original;
        }
        const c = hUpper.find(h => h.upper.includes('MUSI'));
        return c ? c.original : null;
    }
    if (materia === 'PLASTICA') {
        if (esBoletin) {
            const c = hUpper.find(h => h.upper.includes('ARTIST') || h.upper.includes('ARTÍST'));
            if (c) return c.original;
        }
        const c = hUpper.find(h => h.upper.includes('PLAST') || h.upper.includes('PLÁST') || h.upper.includes('ARTIST'));
        return c ? c.original : null;
    }
    return null;
}

async function propagarNotasEspecialesEnLoteSync(planillaEspecial, infoEsp, students, client) {
    const { data: candidatasReg } = await client
        .from('planillas')
        .select('id, nombre, spreadsheet_id')
        .eq('activo', true)
        .not('nombre', 'ilike', '%ESP%')
        .ilike('nombre', `%${infoEsp.grado}%`)
        .ilike('nombre', `%${infoEsp.seccion}%`);

    const regPlanilla = (candidatasReg || []).find(p => {
        const ir = parsePlanillaInfoSync(p.nombre);
        return !ir.esEspecial && ir.grado === infoEsp.grado && ir.seccion === infoEsp.seccion && ir.esSegundo === infoEsp.esSegundo;
    });
    if (!regPlanilla) return;

    const { data: regHojas } = await client
        .from('planilla_hojas')
        .select('nombre_hoja, all_headers')
        .eq('planilla_id', regPlanilla.id);
    if (!Array.isArray(regHojas) || regHojas.length === 0) return;

    const hojasDestino = [];
    regHojas.forEach(h => {
        const col = mapearColumnaMateriaEspecialSync(h.all_headers, infoEsp.materia, h.nombre_hoja);
        if (col) hojasDestino.push({ nombreHoja: h.nombre_hoja, columna: col });
    });
    if (hojasDestino.length === 0) return;

    const nombresHojasDest = hojasDestino.map(d => d.nombreHoja);
    const { data: existentes } = await client
        .from('calificaciones')
        .select('alumno_dni, nombre_hoja, valores')
        .eq('planilla_id', regPlanilla.id)
        .in('nombre_hoja', nombresHojasDest);

    const mapaExistentes = new Map();
    (existentes || []).forEach(c => {
        mapaExistentes.set(`${String(c.alumno_dni).trim()}|${c.nombre_hoja}`, c.valores || {});
    });

    const upserts = [];
    const ahoraIso = new Date().toISOString();

    for (const st of (students || [])) {
        const dni = String(st.dni || '').trim();
        if (!dni) continue;
        const valoresEsp = (st.datosHojas && (st.datosHojas['NOTAS_ÁREAS_ESPECIALES'] || Object.values(st.datosHojas)[0])) || {};
        const notaFinal = extraerNotaFinalEspecialSync(valoresEsp);
        if (!notaFinal) continue;

        for (const dest of hojasDestino) {
            const key = `${dni}|${dest.nombreHoja}`;
            const valoresReg = { ...(mapaExistentes.get(key) || {}) };
            if (valoresReg[dest.columna] !== notaFinal) {
                valoresReg[dest.columna] = notaFinal;
                mapaExistentes.set(key, valoresReg);
                upserts.push({
                    planilla_id: regPlanilla.id,
                    alumno_dni: dni,
                    nombre_hoja: dest.nombreHoja,
                    valores: valoresReg,
                    updated_by: 'sync_sheets_propagacion_especial',
                    updated_at: ahoraIso
                });
            }
        }
    }

    if (upserts.length > 0) {
        const { error: errPropUpsert } = await client
            .from('calificaciones')
            .upsert(upserts, { onConflict: 'planilla_id,alumno_dni,nombre_hoja' });
        if (errPropUpsert) {
            throw crearErrorSyncEtapa('Propagación Área Especial', `Error consolidando notas en ${regPlanilla.nombre}: ${errPropUpsert.message}`);
        }
        limpiarCacheLocalPlanilla(regPlanilla);
    }
}

async function recargarPlanillaAbiertaEnPantallaSiCorresponde() {
    const inputPlanilla = document.getElementById('select-planilla');
    const nombreAbierto = String(window.currentPlanillaNombre || (inputPlanilla && inputPlanilla.value) || '').trim();
    if (!nombreAbierto && !window.currentSpreadsheetId) return;

    const hojaPrevia = typeof HOJA_ACTUAL_SELECCIONADA !== 'undefined' ? HOJA_ACTUAL_SELECCIONADA : '';
    const selectAl = document.getElementById('select-alumno');
    const dniPrevio = selectAl ? selectAl.value : '';

    if (typeof cargarHojasDePlanilla === 'function') {
        await cargarHojasDePlanilla(true);
        // Restaurar alumno y pestaña seleccionados previamente
        if (dniPrevio && selectAl && Array.from(selectAl.options).some(o => o.value === dniPrevio)) {
            selectAl.value = dniPrevio;
            selectAl.dispatchEvent(new Event('change'));
        }
        if (hojaPrevia) {
            const itemsSidebar = document.querySelectorAll('#sidebar-hojas .collection-item');
            itemsSidebar.forEach(item => {
                if (item.dataset && item.dataset.sheetName === hojaPrevia) {
                    item.click();
                }
            });
        }
    }
}

async function ejecutarSincronizacionManualSheetsUI(planillasForzadas = null) {
    const btnSyncManual = document.getElementById('btn-sync-ahora-manual');
    const btnReintentar = document.getElementById('btn-sync-reintentar-errores');
    const consolaContent = document.getElementById('sync-consola-content');
    const consolaResumen = document.getElementById('sync-consola-resumen');
    const progressWrapper = document.getElementById('sync-progress-wrapper');
    const progressLabel = document.getElementById('sync-progress-label');
    const progressPct = document.getElementById('sync-progress-pct');
    const progressBar = document.getElementById('sync-progress-bar');
    const countEl = document.getElementById('sync-ui-count');
    const timeEl = document.getElementById('sync-ui-last-time');

    const alcance = document.getElementById('sync-alcance-select')?.value || 'grado';
    const gradoFiltro = document.getElementById('sync-grado-select')?.value || '6';
    const seccionFiltro = document.getElementById('sync-seccion-select')?.value || 'TODAS';
    const cuatriFiltro = document.getElementById('sync-cuatri-select')?.value || '2';
    const incluirEspeciales = document.getElementById('sync-incluir-especiales') ? document.getElementById('sync-incluir-especiales').checked : true;
    const esReintento = Array.isArray(planillasForzadas) && planillasForzadas.length > 0;

    const logConsola = (msg) => {
        if (!consolaContent) return;
        consolaContent.textContent += `\n> [${new Date().toLocaleTimeString('es-AR')}] ${msg}`;
        consolaContent.scrollTop = consolaContent.scrollHeight;
    };

    if (btnSyncManual) {
        btnSyncManual.disabled = true;
        btnSyncManual.innerHTML = '<i class="material-icons left">loop</i>SINCRONIZANDO...';
    }
    if (btnReintentar) btnReintentar.disabled = true;
    if (progressWrapper) progressWrapper.style.display = 'block';
    if (progressBar) progressBar.style.width = '2%';
    if (progressPct) progressPct.textContent = '0%';
    if (typeof window.renderizarPanelErroresSyncUI === 'function') {
        window.renderizarPanelErroresSyncUI([], 0);
    }

    try {
        const client = window.supabaseClient;
        if (!client) throw crearErrorSyncEtapa('Conexión Supabase', 'No se encontró conexión con Supabase.');

        let planillasObjetivo = [];

        if (esReintento) {
            planillasObjetivo = [...planillasForzadas];
        } else {
            const { data: todasPlanillas, error: errPl } = await client
                .from('planillas')
                .select('id, nombre, spreadsheet_id, activo')
                .eq('activo', true)
                .order('nombre');

            if (errPl) throw crearErrorSyncEtapa('Catálogo de planillas (Supabase)', 'Error consultando catálogo de planillas: ' + errPl.message);

            const inputPlanilla = document.getElementById('select-planilla');
            const nombreActual = String(window.currentPlanillaNombre || (inputPlanilla && inputPlanilla.value) || '').trim();
            const idActual = String(window.currentSpreadsheetId || '').trim();

            if (alcance === 'actual') {
                if (!nombreActual && !idActual) {
                    M.toast({ html: '⚠️ No hay ninguna planilla seleccionada en pantalla. Selecciona un Grado o abre una planilla.', classes: 'orange darken-3' });
                    const selAlc = document.getElementById('sync-alcance-select');
                    if (selAlc) {
                        selAlc.value = 'grado';
                        selAlc.dispatchEvent(new Event('change'));
                    }
                    return;
                }
                const principal = (todasPlanillas || []).find(p =>
                    (idActual && (p.spreadsheet_id === idActual || String(p.id) === idActual)) ||
                    (nombreActual && p.nombre.trim().toUpperCase() === nombreActual.toUpperCase())
                );
                if (!principal) {
                    throw crearErrorSyncEtapa('Validación de planilla', `No se encontró la planilla "${nombreActual || idActual}" en la tabla planillas de Supabase.`);
                }
                planillasObjetivo.push(principal);

                // Si está marcado "incluir especiales" y la planilla actual es regular, incluir las especiales de ese mismo grado/sección/cuatrimestre
                const infoPrin = parsePlanillaInfoSync(principal.nombre);
                if (incluirEspeciales && !infoPrin.esEspecial && infoPrin.grado && infoPrin.seccion) {
                    const especialesCurso = (todasPlanillas || []).filter(p => {
                        const inf = parsePlanillaInfoSync(p.nombre);
                        return inf.esEspecial && inf.grado === infoPrin.grado && inf.seccion === infoPrin.seccion && inf.esSegundo === infoPrin.esSegundo;
                    });
                    planillasObjetivo.push(...especialesCurso);
                }
            } else if (alcance === 'grado') {
                planillasObjetivo = (todasPlanillas || []).filter(p => {
                    const inf = parsePlanillaInfoSync(p.nombre);
                    if (!incluirEspeciales && inf.esEspecial) return false;
                    if (gradoFiltro !== 'TODOS' && inf.grado !== String(gradoFiltro)) return false;
                    if (seccionFiltro !== 'TODAS' && inf.seccion !== String(seccionFiltro).toUpperCase()) return false;
                    if (cuatriFiltro !== 'AMBOS' && String(inf.esSegundo) !== String(cuatriFiltro)) return false;
                    return Boolean(inf.grado);
                });
            } else if (alcance === 'todas_2do') {
                planillasObjetivo = (todasPlanillas || []).filter(p => {
                    if (/^RESET\b/i.test(p.nombre)) return false;
                    const inf = parsePlanillaInfoSync(p.nombre);
                    if (!incluirEspeciales && inf.esEspecial) return false;
                    return inf.esSegundo === 2 && Boolean(inf.grado);
                });
            } else if (alcance === 'todas_1ro') {
                planillasObjetivo = (todasPlanillas || []).filter(p => {
                    if (/^RESET\b/i.test(p.nombre)) return false;
                    const inf = parsePlanillaInfoSync(p.nombre);
                    if (!incluirEspeciales && inf.esEspecial) return false;
                    return inf.esSegundo === 1 && Boolean(inf.grado);
                });
            } else {
                // 'todas': Todos los grados y todas las áreas especiales existentes
                planillasObjetivo = (todasPlanillas || []).filter(p => {
                    if (/^RESET\b/i.test(p.nombre)) return false;
                    const inf = parsePlanillaInfoSync(p.nombre);
                    if (!incluirEspeciales && inf.esEspecial) return false;
                    return Boolean(p.spreadsheet_id);
                });
            }
        }

        // Ordenar: primero las regulares, luego las especiales
        planillasObjetivo.sort((a, b) => {
            const ia = parsePlanillaInfoSync(a.nombre);
            const ib = parsePlanillaInfoSync(b.nombre);
            if (ia.esEspecial !== ib.esEspecial) return ia.esEspecial ? 1 : -1;
            return a.nombre.localeCompare(b.nombre, 'es');
        });

        if (planillasObjetivo.length === 0) {
            M.toast({ html: 'No se encontraron planillas para el filtro seleccionado.', classes: 'orange darken-3' });
            logConsola('⚠️ No se encontraron planillas que coincidan con el filtro seleccionado.');
            return;
        }

        if (consolaContent) {
            const prefixMsg = esReintento ? '🔁 Reintentando' : '🚀 Iniciando sincronización de';
            consolaContent.textContent = `> [${new Date().toLocaleTimeString('es-AR')}] ${prefixMsg} ${planillasObjetivo.length} planilla(s) desde Google Sheets hacia Supabase...`;
        }
        M.toast({
            html: `${esReintento ? '🔁 Reintentando' : '🔄 Sincronizando'} ${planillasObjetivo.length} planilla(s) desde Google Sheets...`,
            classes: 'teal darken-2'
        });

        let completadas = 0;
        let exitosas = 0;
        let fallidas = 0;
        let totalAlumnos = 0;
        let totalHojas = 0;
        const erroresDetalle = [];

        const CONCURRENCIA = 3;
        for (let i = 0; i < planillasObjetivo.length; i += CONCURRENCIA) {
            const lote = planillasObjetivo.slice(i, i + CONCURRENCIA);
            await Promise.all(lote.map(async (pl) => {
                try {
                    if (progressLabel) progressLabel.textContent = `Sincronizando: ${pl.nombre} (${completadas + 1}/${planillasObjetivo.length})...`;
                    const resCurso = await sincronizarCursoIndividualDesdeSheets(pl, client);
                    exitosas++;
                    totalAlumnos += resCurso.alumnosSincronizados;
                    totalHojas += resCurso.hojasSincronizadas;
                    logConsola(`✔ ${pl.nombre} ➔ ${resCurso.alumnosSincronizados} alumnos | ${resCurso.registrosCalificaciones} hojas de notas actualizadas.`);
                } catch (errCurso) {
                    fallidas++;
                    const infoErr = clasificarErrorSyncSheets(errCurso);
                    erroresDetalle.push({
                        planillaId: pl.id ?? null,
                        spreadsheetId: pl.spreadsheet_id || '',
                        nombre: pl.nombre,
                        etapa: infoErr.etapa,
                        motivo: infoErr.motivo,
                        detalleTecnico: infoErr.detalleTecnico,
                        hora: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
                    });
                    logConsola(`❌ ${pl.nombre} [${infoErr.etapa}] ➔ ${infoErr.motivo} (${infoErr.detalleTecnico})`);
                    if (typeof window.renderizarPanelErroresSyncUI === 'function') {
                        window.renderizarPanelErroresSyncUI(erroresDetalle, fallidas);
                    }
                } finally {
                    completadas++;
                    const pct = Math.round((completadas / planillasObjetivo.length) * 100);
                    if (progressBar) progressBar.style.width = `${pct}%`;
                    if (progressPct) progressPct.textContent = `${pct}%`;
                    if (consolaResumen) {
                        consolaResumen.textContent = `${completadas}/${planillasObjetivo.length} procesadas (${exitosas} OK${fallidas > 0 ? `, ${fallidas} error(es)` : ''})`;
                    }
                    if (countEl) countEl.textContent = String(exitosas);
                }
            }));
        }

        const fechaSyncIso = new Date().toISOString();
        const dtAhora = new Date(fechaSyncIso);
        const ahoraStr = `${dtAhora.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${dtAhora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}`;
        if (timeEl) timeEl.textContent = ahoraStr;
        if (progressLabel) {
            progressLabel.textContent = fallidas > 0
                ? `¡Sincronización finalizada! (${exitosas} OK, ${fallidas} error(es))`
                : `¡Sincronización finalizada! (${exitosas} planilla(s) actualizadas)`;
        }

        if (typeof window.registrarEstadoSyncEnSupabaseUI === 'function') {
            await window.registrarEstadoSyncEnSupabaseUI({
                fechaIso: fechaSyncIso,
                exitosa: fallidas === 0,
                exitosas,
                fallidas,
                totalDetectadas: planillasObjetivo.length,
                origen: esReintento ? 'MANUAL - Reintento (Web)' : 'MANUAL (Web)',
                detalle: `${esReintento ? 'Reintento manual' : 'Sincronización manual'} (${exitosas} OK, ${fallidas} errores)`,
                errores: erroresDetalle
            });
        }
        if (typeof window.actualizarEstadoSyncUI === 'function') {
            await window.actualizarEstadoSyncUI();
        }
        if (typeof window.renderizarPanelErroresSyncUI === 'function') {
            window.renderizarPanelErroresSyncUI(erroresDetalle, fallidas);
        }

        logConsola(`🏁 Proceso completado: ${exitosas} planilla(s) sincronizadas con éxito${fallidas > 0 ? `, ${fallidas} con error` : ''}.`);

        // Si hay una planilla abierta en pantalla, recargarla automáticamente para mostrar las notas recién sincronizadas
        await recargarPlanillaAbiertaEnPantallaSiCorresponde();

        if (fallidas === 0) {
            M.toast({
                html: `✅ Sincronización completada: ${exitosas} planilla(s) actualizadas desde Google Sheets.`,
                classes: 'green darken-2',
                displayLength: 5000
            });
        } else {
            M.toast({
                html: `⚠️ Sincronización finalizada con ${fallidas} error(es) (${exitosas} OK). Revisá el detalle en el panel de errores.`,
                classes: 'orange darken-4',
                displayLength: 7000
            });
        }
    } catch (err) {
        console.error('[SyncSheets] Error en sincronización manual:', err);
        const infoErrGeneral = clasificarErrorSyncSheets(err, 'Sincronización manual');
        const errGeneralObj = [{
            planillaId: null,
            spreadsheetId: '',
            nombre: 'Error general',
            etapa: infoErrGeneral.etapa,
            motivo: infoErrGeneral.motivo,
            detalleTecnico: infoErrGeneral.detalleTecnico,
            hora: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
        }];
        logConsola(`❌ Error general [${infoErrGeneral.etapa}]: ${infoErrGeneral.motivo} (${infoErrGeneral.detalleTecnico})`);
        if (typeof window.registrarEstadoSyncEnSupabaseUI === 'function') {
            await window.registrarEstadoSyncEnSupabaseUI({
                fechaIso: new Date().toISOString(),
                exitosa: false,
                exitosas: 0,
                fallidas: 1,
                totalDetectadas: 0,
                origen: esReintento ? 'MANUAL - Reintento (Web)' : 'MANUAL (Web)',
                detalle: infoErrGeneral.motivo,
                errores: errGeneralObj
            });
        }
        if (typeof window.actualizarEstadoSyncUI === 'function') {
            await window.actualizarEstadoSyncUI();
        }
        if (typeof window.renderizarPanelErroresSyncUI === 'function') {
            window.renderizarPanelErroresSyncUI(errGeneralObj, 1);
        }
        M.toast({ html: '❌ Error en sincronización: ' + infoErrGeneral.motivo, classes: 'red darken-3', displayLength: 6500 });
    } finally {
        if (btnSyncManual) {
            btnSyncManual.disabled = false;
            btnSyncManual.innerHTML = '<i class="material-icons left">sync</i>SINCRONIZAR AHORA';
        }
        if (btnReintentar) btnReintentar.disabled = false;
    }
}
window.ejecutarSincronizacionManualSheetsUI = ejecutarSincronizacionManualSheetsUI;

window.reintentarPlanillasFallidasSyncUI = async function() {
    const errs = Array.isArray(window._ultimosErroresSyncSheets) ? window._ultimosErroresSyncSheets : [];
    if (errs.length === 0) {
        M.toast({ html: 'No hay planillas fallidas para reintentar.', classes: 'orange darken-3' });
        return;
    }

    const client = window.supabaseClient;
    if (!client) {
        M.toast({ html: 'No hay conexión con Supabase para buscar las planillas.', classes: 'red darken-3' });
        return;
    }

    try {
        const { data: todasPlanillas, error: errPl } = await client
            .from('planillas')
            .select('id, nombre, spreadsheet_id, activo')
            .eq('activo', true);

        if (errPl) throw new Error(errPl.message);

        const seleccionadas = new Map();
        for (const e of errs) {
            if (!e) continue;
            const match = (todasPlanillas || []).find(p =>
                (e.planillaId != null && String(p.id) === String(e.planillaId)) ||
                (e.spreadsheetId && p.spreadsheet_id === e.spreadsheetId) ||
                (e.nombre && p.nombre && p.nombre.trim().toUpperCase() === String(e.nombre).trim().toUpperCase())
            );
            if (match) seleccionadas.set(String(match.id), match);
        }

        const lista = Array.from(seleccionadas.values());
        if (lista.length === 0) {
            M.toast({ html: '⚠️ No se encontraron planillas activas que coincidan con los errores registrados.', classes: 'orange darken-3' });
            return;
        }

        await ejecutarSincronizacionManualSheetsUI(lista);
    } catch (err) {
        M.toast({ html: '❌ Error preparando reintento: ' + err.message, classes: 'red darken-3' });
    }
};

function mostrarModalErroresSyncRapido(errores, exitosas = 0, total = 0) {
    const lista = Array.isArray(errores) ? errores : [];
    if (lista.length === 0) return;

    const existente = document.getElementById('modal-sync-rapido-errores');
    if (existente) {
        try {
            const instOld = M.Modal.getInstance(existente);
            if (instOld) instOld.destroy();
        } catch (_) {}
        existente.remove();
    }

    const filas = lista.map((e, idx) => {
        const nombreTxt = escapeHtml(e.nombre || 'Sin nombre');
        const etapaTxt = escapeHtml(e.etapa || 'Sincronización');
        const motivoTxt = escapeHtml(e.motivo || 'Error desconocido');
        const detTxt = String(e.detalleTecnico || '').trim();
        const mostrarDet = detTxt && detTxt !== String(e.motivo || '').trim();
        const linkSheet = e.spreadsheetId
            ? `<div style="margin-top:2px;"><a href="https://docs.google.com/spreadsheets/d/${encodeURIComponent(e.spreadsheetId)}/edit" target="_blank" rel="noopener noreferrer" style="font-size:0.72rem; color:#0369a1; font-weight:600; display:inline-flex; align-items:center; gap:2px;"><i class="material-icons" style="font-size:13px;">open_in_new</i>Abrir Sheet</a></div>`
            : '';

        return `
            <tr style="border-bottom:1px solid #f1f5f9;">
                <td style="padding:8px; font-size:0.76rem; color:#64748b; text-align:center; vertical-align:top;">${idx + 1}</td>
                <td style="padding:8px; font-size:0.78rem; color:#0f172a; vertical-align:top;">
                    <div style="font-weight:700;">${nombreTxt}</div>
                    ${linkSheet}
                </td>
                <td style="padding:8px; vertical-align:top; white-space:nowrap;">
                    <span style="display:inline-block; background:#fee2e2; color:#991b1b; border:1px solid #fecaca; border-radius:4px; padding:2px 6px; font-size:0.7rem; font-weight:700;">${etapaTxt}</span>
                </td>
                <td style="padding:8px; font-size:0.78rem; vertical-align:top;">
                    <div style="font-weight:700; color:#991b1b;">${motivoTxt}</div>
                    ${mostrarDet ? `<div style="margin-top:3px; font-family:monospace; font-size:0.7rem; color:#64748b; word-break:break-word;">${escapeHtml(detTxt)}</div>` : ''}
                </td>
            </tr>`;
    }).join('');

    const resumenTxt = total > 0
        ? `Se procesaron ${total} planilla(s): ${exitosas} OK y ${lista.length} con error.`
        : `Se detectaron ${lista.length} error(es) durante la sincronización.`;

    const modalHtml = `
        <div id="modal-sync-rapido-errores" class="modal" style="max-width:760px; width:94%; border-radius:12px;">
            <div class="modal-content" style="padding:18px 20px;">
                <h6 style="margin:0 0 8px 0; color:#991b1b; font-weight:800; display:flex; align-items:center; gap:8px;">
                    <i class="material-icons" style="color:#dc2626;">error_outline</i>
                    Errores al sincronizar desde Google Sheets
                </h6>
                <p style="margin:0 0 12px 0; font-size:0.82rem; color:#475569;">${escapeHtml(resumenTxt)}</p>
                <div style="max-height:52vh; overflow-y:auto; border:1px solid #fecaca; border-radius:8px;">
                    <table style="width:100%; border-collapse:collapse;">
                        <thead>
                            <tr style="background:#fef2f2; border-bottom:1px solid #fecaca;">
                                <th style="padding:7px 8px; font-size:0.7rem; color:#991b1b; text-transform:uppercase; text-align:center;">#</th>
                                <th style="padding:7px 8px; font-size:0.7rem; color:#991b1b; text-transform:uppercase;">Planilla</th>
                                <th style="padding:7px 8px; font-size:0.7rem; color:#991b1b; text-transform:uppercase;">Etapa</th>
                                <th style="padding:7px 8px; font-size:0.7rem; color:#991b1b; text-transform:uppercase;">Motivo y detalle</th>
                            </tr>
                        </thead>
                        <tbody>${filas}</tbody>
                    </table>
                </div>
            </div>
            <div class="modal-footer" style="display:flex; justify-content:space-between; align-items:center; padding:10px 20px;">
                <button id="btn-copiar-sync-rapido-errores" type="button" class="btn-flat waves-effect" style="font-weight:700; color:#334155;">
                    <i class="material-icons left" style="font-size:17px;">content_copy</i>Copiar detalle
                </button>
                <button type="button" class="modal-close btn waves-effect waves-light red darken-2" style="font-weight:700;">Cerrar</button>
            </div>
        </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modalEl = document.getElementById('modal-sync-rapido-errores');
    const btnCopiar = document.getElementById('btn-copiar-sync-rapido-errores');
    if (btnCopiar) {
        btnCopiar.addEventListener('click', async () => {
            const texto = lista.map((e, i) =>
                `${i + 1}. ${e.nombre || 'Sin nombre'} | Etapa: ${e.etapa || 'Sincronización'} | Motivo: ${e.motivo || ''}${e.detalleTecnico && e.detalleTecnico !== e.motivo ? ` | Detalle: ${e.detalleTecnico}` : ''}`
            ).join('\n');
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(texto);
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = texto;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                }
                M.toast({ html: `📋 Detalle copiado al portapapeles.`, classes: 'teal darken-2' });
            } catch (errCopy) {
                M.toast({ html: 'No se pudo copiar: ' + errCopy.message, classes: 'red darken-3' });
            }
        });
    }
    const inst = M.Modal.init(modalEl);
    inst.open();
}

// Función rápida para sincronizar con 1 clic la planilla actualmente abierta en pantalla
window.sincronizarPlanillaActualRapido = async function() {
    const inputPlanilla = document.getElementById('select-planilla');
    const nombreActual = String(window.currentPlanillaNombre || (inputPlanilla && inputPlanilla.value) || '').trim();
    const idActual = String(window.currentSpreadsheetId || '').trim();

    if (!nombreActual && !idActual) {
        M.toast({ html: 'Selecciona primero una planilla para sincronizarla.', classes: 'orange darken-3' });
        return;
    }

    const btnRapido = document.getElementById('btn-sync-planilla-actual');
    const htmlOriginal = btnRapido ? btnRapido.innerHTML : '';
    if (btnRapido) {
        btnRapido.disabled = true;
        btnRapido.innerHTML = '<i class="material-icons" style="font-size:20px;">sync</i>';
    }

    M.toast({ html: `🔄 Sincronizando notas de "${nombreActual}" desde Google Sheets...`, classes: 'teal darken-2', displayLength: 4000 });

    try {
        const client = window.supabaseClient;
        if (!client) throw crearErrorSyncEtapa('Conexión Supabase', 'Cliente Supabase no disponible.');
        const { data: todasPlanillas, error: errPl } = await client
            .from('planillas')
            .select('id, nombre, spreadsheet_id, activo')
            .eq('activo', true);

        if (errPl) throw crearErrorSyncEtapa('Catálogo de planillas (Supabase)', errPl.message);

        const principal = (todasPlanillas || []).find(p =>
            (idActual && (p.spreadsheet_id === idActual || String(p.id) === idActual)) ||
            (nombreActual && p.nombre.trim().toUpperCase() === nombreActual.toUpperCase())
        );

        if (!principal) throw crearErrorSyncEtapa('Validación de planilla', `No se halló la planilla "${nombreActual}" en Supabase.`);

        const aSincronizar = [principal];
        const infoPrin = parsePlanillaInfoSync(principal.nombre);
        if (!infoPrin.esEspecial && infoPrin.grado && infoPrin.seccion) {
            const especiales = (todasPlanillas || []).filter(p => {
                const inf = parsePlanillaInfoSync(p.nombre);
                return inf.esEspecial && inf.grado === infoPrin.grado && inf.seccion === infoPrin.seccion && inf.esSegundo === infoPrin.esSegundo;
            });
            aSincronizar.push(...especiales);
        }

        let exitosasRapido = 0;
        const erroresRapido = [];

        for (const pl of aSincronizar) {
            try {
                await sincronizarCursoIndividualDesdeSheets(pl, client);
                exitosasRapido++;
            } catch (errPlSync) {
                const infoErr = clasificarErrorSyncSheets(errPlSync);
                erroresRapido.push({
                    planillaId: pl.id ?? null,
                    spreadsheetId: pl.spreadsheet_id || '',
                    nombre: pl.nombre,
                    etapa: infoErr.etapa,
                    motivo: infoErr.motivo,
                    detalleTecnico: infoErr.detalleTecnico
                });
            }
        }

        if (exitosasRapido > 0) {
            await recargarPlanillaAbiertaEnPantallaSiCorresponde();
        }

        if (erroresRapido.length === 0) {
            M.toast({ html: `✅ Notas de "${principal.nombre}" sincronizadas desde Google Sheets.`, classes: 'green darken-2', displayLength: 4500 });
        } else {
            M.toast({
                html: `⚠️ Sincronización con ${erroresRapido.length} error(es) (${exitosasRapido}/${aSincronizar.length} OK).`,
                classes: 'orange darken-4',
                displayLength: 6000
            });
            mostrarModalErroresSyncRapido(erroresRapido, exitosasRapido, aSincronizar.length);
        }
    } catch (err) {
        console.error('[SyncRapido] Error:', err);
        const infoErr = clasificarErrorSyncSheets(err);
        M.toast({ html: '❌ Error al sincronizar planilla: ' + infoErr.motivo, classes: 'red darken-3', displayLength: 6000 });
        mostrarModalErroresSyncRapido([{
            planillaId: null,
            spreadsheetId: idActual || '',
            nombre: nombreActual || 'Planilla actual',
            etapa: infoErr.etapa,
            motivo: infoErr.motivo,
            detalleTecnico: infoErr.detalleTecnico
        }], 0, 1);
    } finally {
        if (btnRapido) {
            btnRapido.disabled = false;
            btnRapido.innerHTML = htmlOriginal;
        }
    }
};

window.iniciarModuloMigracion = iniciarModuloMigracion;
