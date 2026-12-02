/**
 * Main UI Controller — ties together parametric geometry, Three.js 3D viewer,
 * 2D SVG blueprint, mobile bottom sheet, presets, and exports.
 */

import { DEFAULT_STATE, PRESETS, MATERIALS, computeModel, round2 } from './geometry.js';
import { generateBlueprintSvg } from './blueprint2d.js';
import { FurnitureScene3D } from './scene3d.js';

const STORAGE_KEY = 'tv_stand_3d_config_v1';

// Load persisted state or default
let state = loadState();
let scene3d = null;
let currentView = '3d';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_STATE, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_STATE };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

// Slider Definitions
const BOARD_SLIDERS = [
  { key: 'boardL', label: 'Largo total de la pieza', min: 76, max: 150, step: 0.5, unit: 'cm' },
  { key: 'boardD', label: 'Fondo / Alto de la pieza', min: 42, max: 80, step: 0.5, unit: 'cm' },
  { key: 'boardThicknessMm', label: 'Grosor del tablero', min: 10, max: 32, step: 1, unit: 'mm' },
  { key: 'clearanceMm', label: 'Holgura de corte por lado', min: 0, max: 6, step: 0.5, unit: 'mm' },
  { key: 'cornerRadius', label: 'Redondeo de esquinas', min: 0, max: 5, step: 0.5, unit: 'cm' },
];

const STAND_SLIDERS = [
  { key: 'legSpanL', label: 'Pata a pata largo', min: 50, max: 110, step: 0.5, unit: 'cm' },
  { key: 'legSpanD', label: 'Pata a pata alto/fondo', min: 30, max: 65, step: 0.5, unit: 'cm' },
  { key: 'innerFrameL', label: 'Adentro largo (hueco)', min: 45, max: 105, step: 0.5, unit: 'cm' },
  { key: 'innerFrameD', label: 'Adentro alto (hueco)', min: 25, max: 60, step: 0.5, unit: 'cm' },
  { key: 'tubeBoxSize', label: 'Tubo redondo (medida 4×4)', min: 2, max: 7, step: 0.2, unit: 'cm' },
];

const TV_SLIDERS = [
  { key: 'tvW', label: 'Ancho total TV', min: 70, max: 145, step: 1, unit: 'cm' },
  { key: 'tvH', label: 'Alto pantalla TV', min: 45, max: 90, step: 1, unit: 'cm' },
  { key: 'tvFeetSpan', label: 'Pata a pata TV', min: 40, max: 120, step: 0.5, unit: 'cm' },
  { key: 'tvFootDepth', label: 'Fondo de patas TV', min: 14, max: 36, step: 0.5, unit: 'cm' },
  { key: 'tvOffsetX', label: 'Desfase Izq/Der TV', min: -25, max: 25, step: 0.5, unit: 'cm' },
  { key: 'tvOffsetZ', label: 'Desfase Frente/Fondo TV', min: -18, max: 18, step: 0.5, unit: 'cm' },
];

const sliderInputs = new Map();

function buildSliders(containerEl, specs) {
  containerEl.innerHTML = '';
  for (const s of specs) {
    const wrap = document.createElement('div');
    wrap.className = 'slider-control';
    wrap.innerHTML = `
      <div class="slider-head">
        <label for="rng-${s.key}">${s.label}</label>
        <div class="stepper-wrap">
          <button type="button" class="step-btn" data-dir="-1" aria-label="Disminuir ${s.label}">−</button>
          <input type="number" class="num-input" id="num-${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${state[s.key]}" />
          <button type="button" class="step-btn" data-dir="1" aria-label="Aumentar ${s.label}">+</button>
          <span class="unit-tag">${s.unit}</span>
        </div>
      </div>
      <input type="range" id="rng-${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${state[s.key]}" />
    `;

    const rng = wrap.querySelector(`#rng-${s.key}`);
    const num = wrap.querySelector(`#num-${s.key}`);
    const [btnMinus, btnPlus] = wrap.querySelectorAll('.step-btn');

    const applyVal = (raw) => {
      const val = Math.min(s.max, Math.max(s.min, round2(Number(raw))));
      if (Number.isNaN(val)) return;
      state[s.key] = val;
      rng.value = val;
      num.value = val;
      saveState();
      renderAll();
    };

    rng.addEventListener('input', (e) => applyVal(e.target.value));
    num.addEventListener('change', (e) => applyVal(e.target.value));
    btnMinus.addEventListener('click', () => applyVal(state[s.key] - s.step));
    btnPlus.addEventListener('click', () => applyVal(state[s.key] + s.step));

    sliderInputs.set(s.key, { rng, num });
    containerEl.appendChild(wrap);
  }
}

function syncAllInputsFromState() {
  for (const [key, { rng, num }] of sliderInputs.entries()) {
    rng.value = state[key];
    num.value = state[key];
  }
  document.getElementById('materialSelect').value = state.material;
  document.getElementById('legRefMode').value = state.legRefMode;

  document.querySelectorAll('.mode-card').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.designMode);
  });

  document.getElementById('toggleTV').classList.toggle('active', state.showTV);
  document.getElementById('toggleBox').classList.toggle('active', state.showBoxGhost);
  document.getElementById('toggleSpeakers').classList.toggle('active', state.showSpeakers);
  document.getElementById('toggleDims').classList.toggle('active', state.showDimensions3D);
  document.getElementById('toggleXray').classList.toggle('active', state.xrayBoard);
}

function buildPresets() {
  const grid = document.getElementById('presetGrid');
  grid.innerHTML = '';
  for (const [id, preset] of Object.entries(PRESETS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-card';
    btn.dataset.preset = id;
    btn.innerHTML = `<strong>${preset.label}</strong><span>${preset.subtitle}</span>`;
    btn.addEventListener('click', () => {
      state = { ...state, ...preset.values };
      saveState();
      syncAllInputsFromState();
      renderAll();
    });
    grid.appendChild(btn);
  }
}

function buildMaterialSelect() {
  const sel = document.getElementById('materialSelect');
  sel.innerHTML = '';
  for (const [id, m] of Object.entries(MATERIALS)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = `${m.name} (mín. ${m.minThicknessMm} mm)`;
    sel.appendChild(opt);
  }
  sel.value = state.material;
  sel.addEventListener('change', (e) => {
    state.material = e.target.value;
    saveState();
    renderAll();
  });
}

function buildSummaryText(state, model) {
  const { board, frame, tube, safety } = model;
  const modeLabel =
    state.designMode === 'notches'
      ? 'Tablero con 4 muescas en U (encaje en tubos)'
      : state.designMode === 'holes'
      ? 'Tablero con 4 perforaciones circulares'
      : 'Tablero sólido superior + marco tope inferior';

  const lines = [
    `=== HOJA DE CORTE: BASE PARA TV EN MUEBLE TUBULAR ===`,
    `Diseño: ${modeLabel}`,
    `Material: ${board.materialInfo.name} · Grosor: ${board.thicknessMm} mm (Peso aprox: ${board.estimatedWeightKg} kg)`,
    ``,
    `[1] MEDIDAS TOTALES DEL TABLERO`,
    `• Largo total: ${board.L} cm`,
    `• Fondo / Alto total: ${board.D} cm`,
    `• Redondeo esquinas exteriores: R ${state.cornerRadius} cm`,
    ``,
    `[2] TUBO REDONDO (calculado de ${tube.boxSize} × ${tube.boxSize} cm)`,
    `• Diámetro exterior (Ø): ${tube.diameter} cm (${tube.diameter * 10} mm)`,
    `• Radio (r): ${tube.radius} cm`,
    `• Circunferencia (para verificar con cinta): ${tube.circumference} cm`,
    `• Holgura aplicada por lado: ${state.clearanceMm} mm`,
    `• Broca sierra recomendada: Ø ${tube.recommendedHoleSawMm} mm`,
    ``,
  ];

  if (state.designMode === 'notches') {
    lines.push(
      `[3] CORTES DE LAS 4 MUESCAS EN U (Imagen 2, todo centrado)`,
      `• Centro entre muescas (tramo medio): ${board.centerSectionL} cm`,
      `• Ala lateral izquierda y derecha (×2): ${board.wingWidthL} cm c/u`,
      `• Ancho de cada muesca (×4): ${board.notchWidth} cm (radio fondo: ${board.notchRadius} cm)`,
      `• Profundidad de cada muesca desde el borde: ${board.notchDepth} cm`,
      `• Zona sólida central frente-fondo (entre muescas): ${board.centerSolidD} cm`,
      `  ↳ Verificación largo: ${board.wingWidthL} + ${board.notchWidth} + ${board.centerSectionL} + ${board.notchWidth} + ${board.wingWidthL} = ${round2(board.wingWidthL * 2 + board.notchWidth * 2 + board.centerSectionL)} cm`,
      `  ↳ Verificación fondo: ${board.notchDepth} + ${board.centerSolidD} + ${board.notchDepth} = ${round2(board.notchDepth * 2 + board.centerSolidD)} cm`
    );
  } else if (state.designMode === 'holes') {
    lines.push(
      `[3] POSICIÓN DE LAS 4 PERFORACIONES REDONDAS`,
      `• Diámetro de cada orificio (×4): ${board.notchWidth} cm (${tube.recommendedHoleSawMm} mm)`,
      `• Distancia centro-a-centro largo: ${frame.centerLegL} cm (±${frame.cx} cm del centro)`,
      `• Distancia centro-a-centro fondo: ${frame.centerLegD} cm (±${frame.cz} cm del centro)`,
      `• Distancia del borde exterior al borde del orificio: X=${board.holeMarginX} cm, Z=${board.holeMarginZ} cm`
    );
  } else {
    lines.push(
      `[3] MARCO TOPE ANTIDESLIZANTE INFERIOR`,
      `• Tablero superior 100% liso (sin cortes en bordes)`,
      `• Cuadro de tiras pegado debajo (centrado): ${board.stopFrameL} × ${board.stopFrameD} cm`,
      `• Encaja dentro del hueco interior del mueble (${frame.innerFrameL} × ${frame.innerFrameD} cm)`
    );
  }

  lines.push(
    ``,
    `[4] VERIFICACIÓN CON TV (${state.tvW} × ${state.tvH} cm · Patas a ${state.tvFeetSpan} cm)`,
    `• Estado de seguridad: ${safety.status === 'ok' ? 'SEGURO ✓' : safety.status === 'warning' ? 'REVISAR MARGEN ⚠' : 'PELIGRO ✕'}`,
    ...safety.alerts.map((a) => `• ${a.title}: ${a.detail}`)
  );

  return lines.join('\n');
}

function renderCalculationsAndSafety(model) {
  const { board, frame, tube, tv, safety, recommendations } = model;

  // Update top safety badge
  const badge = document.getElementById('safetyBadge');
  const badgeText = document.getElementById('safetyBadgeText');
  badge.className = `safety-badge status-${safety.status}`;
  badgeText.textContent =
    safety.status === 'ok' ? 'TV Segura ✓' : safety.status === 'warning' ? 'Revisar ⚠' : 'Riesgo ✕';

  // Update bottom KPI strip
  document.getElementById('kpiBoard').textContent = `${board.L} × ${board.D} cm`;
  document.getElementById('kpiCenter').textContent =
    state.designMode === 'solid_stop' ? `${board.stopFrameL} cm` : `${board.centerSectionL} cm`;
  document.getElementById('kpiWing').textContent =
    state.designMode === 'solid_stop' ? 'Sin corte' : `${board.wingWidthL} cm`;
  document.getElementById('kpiNotch').textContent =
    state.designMode === 'notches'
      ? `${board.notchWidth} × ${board.notchDepth} cm`
      : state.designMode === 'holes'
      ? `Ø ${board.notchWidth} cm`
      : `${board.stopFrameL}×${board.stopFrameD}`;
  document.getElementById('kpiTube').textContent = `${tube.diameter} cm`;

  // Highlight matching preset card
  document.querySelectorAll('.preset-card').forEach((card) => {
    const p = PRESETS[card.dataset.preset].values;
    const match = p.designMode === state.designMode && p.boardL === state.boardL && p.boardD === state.boardD;
    card.classList.toggle('active', match);
  });

  // Tab 2: Cutout dimensions (matching all 5 arrows of User's Image 2)
  const cutoutEl = document.getElementById('cutoutTable');
  if (state.designMode === 'notches') {
    cutoutEl.innerHTML = `
      <div class="metric-row">
        <div><span class="metric-name">1. Fondo / Alto total (flecha derecha)</span><span class="metric-sub">Al ras de tubos: ${recommendations.flushDepthForNotches} cm</span></div>
        <span class="metric-val">${board.D} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">2. Tramo central entre muescas</span><span class="metric-sub">Flecha horizontal inferior central</span></div>
        <span class="metric-val ok">${board.centerSectionL} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">3. Ala lateral (izq. y der. iguales)</span><span class="metric-sub">Flecha horizontal inferior derecha</span></div>
        <span class="metric-val warn">${board.wingWidthL} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">4. Ancho de cada muesca (×4)</span><span class="metric-sub">Ø tubo (${tube.diameter}) + ${state.clearanceMm * 2} mm holgura</span></div>
        <span class="metric-val pink">${board.notchWidth} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">5. Profundidad de muesca</span><span class="metric-sub">Flecha vertical dentro de la muesca</span></div>
        <span class="metric-val pink">${board.notchDepth} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Zona sólida entre muescas frente/fondo</span><span class="metric-sub">Donde apoyan las patas de la TV (${state.tvFootDepth} cm)</span></div>
        <span class="metric-val">${board.centerSolidD} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Peso estimado de la pieza</span><span class="metric-sub">${board.materialInfo.name} · ${board.thicknessMm} mm</span></div>
        <span class="metric-val">${board.estimatedWeightKg} kg</span>
      </div>
    `;
  } else if (state.designMode === 'holes') {
    cutoutEl.innerHTML = `
      <div class="metric-row">
        <div><span class="metric-name">Tamaño total del tablero</span><span class="metric-sub">Largo × Fondo</span></div>
        <span class="metric-val">${board.L} × ${board.D} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Diámetro de los 4 orificios</span><span class="metric-sub">Broca sierra Ø ${tube.recommendedHoleSawMm} mm</span></div>
        <span class="metric-val pink">${board.notchWidth} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Centros X (izquierda ↔ derecha)</span><span class="metric-sub">±${frame.cx} cm desde el centro</span></div>
        <span class="metric-val ok">${frame.centerLegL} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Centros Z (frente ↔ fondo)</span><span class="metric-sub">±${frame.cz} cm desde el centro</span></div>
        <span class="metric-val ok">${frame.centerLegD} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Margen de material al borde</span><span class="metric-sub">Mínimo recomendado ≥ 1.5 cm</span></div>
        <span class="metric-val ${board.holesFitInside ? 'ok' : 'warn'}">X:${board.holeMarginX} / Z:${board.holeMarginZ} cm</span>
      </div>
    `;
  } else {
    cutoutEl.innerHTML = `
      <div class="metric-row">
        <div><span class="metric-name">Tablero superior sólido</span><span class="metric-sub">Apoya directo arriba de los 4 tubos</span></div>
        <span class="metric-val">${board.L} × ${board.D} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Marco tope inferior (antideslizante)</span><span class="metric-sub">Entra dentro del hueco ${frame.innerFrameL}×${frame.innerFrameD} cm</span></div>
        <span class="metric-val ok">${board.stopFrameL} × ${board.stopFrameD} cm</span>
      </div>
      <div class="metric-row">
        <div><span class="metric-name">Peso estimado de la pieza</span><span class="metric-sub">${board.materialInfo.name} · ${board.thicknessMm} mm</span></div>
        <span class="metric-val">${board.estimatedWeightKg} kg</span>
      </div>
    `;
  }

  // Round tube math table
  document.getElementById('tubeTable').innerHTML = `
    <div class="metric-row">
      <div><span class="metric-name">Diámetro real del tubo (Ø)</span><span class="metric-sub">De tu medida cuadrada ${tube.boxSize} × ${tube.boxSize} cm</span></div>
      <span class="metric-val">${tube.diameter} cm (${round2(tube.diameter * 10)} mm)</span>
    </div>
    <div class="metric-row">
      <div><span class="metric-name">Radio del tubo (r = Ø / 2)</span><span class="metric-sub">Curvatura del fondo de la muesca</span></div>
      <span class="metric-val">${tube.radius} cm</span>
    </div>
    <div class="metric-row">
      <div><span class="metric-name">Circunferencia (C = π × Ø)</span><span class="metric-sub">Compruébalo rodeando el tubo con cinta métrica</span></div>
      <span class="metric-val ok">${tube.circumference} cm</span>
    </div>
    <div class="metric-row">
      <div><span class="metric-name">Broca sierra / Cortacírculos</span><span class="metric-sub">Incluye +${state.clearanceMm} mm de holgura por lado</span></div>
      <span class="metric-val warn">Ø ${tube.recommendedHoleSawMm} mm</span>
    </div>
  `;

  // Metal frame geometry table
  document.getElementById('frameTable').innerHTML = `
    <div class="metric-row">
      <div><span class="metric-name">Hueco interior del marco</span><span class="metric-sub">Tu dato "adentro"</span></div>
      <span class="metric-val">${frame.innerFrameL} × ${frame.innerFrameD} cm</span>
    </div>
    <div class="metric-row">
      <div><span class="metric-name">Espacio interior entre tubos</span><span class="metric-sub">Cara interna a cara interna</span></div>
      <span class="metric-val">${frame.innerLegL} × ${frame.innerLegD} cm</span>
    </div>
    <div class="metric-row">
      <div><span class="metric-name">Distancia centro a centro</span><span class="metric-sub">Eje de cada tubo redondo</span></div>
      <span class="metric-val">${frame.centerLegL} × ${frame.centerLegD} cm</span>
    </div>
    <div class="metric-row">
      <div><span class="metric-name">Ancho exterior total de patas</span><span class="metric-sub">Cara externa a cara externa</span></div>
      <span class="metric-val">${frame.outerLegL} × ${frame.outerLegD} cm</span>
    </div>
  `;

  // Tab 3: Safety Alerts
  document.getElementById('safetyAlerts').innerHTML = safety.alerts
    .map(
      (a) => `
      <div class="alert-card alert-${a.level}">
        <strong>${a.title}</strong>
        <p>${a.detail}</p>
      </div>
    `
    )
    .join('');

  // TV foot breakdown
  document.getElementById('tvFootDetails').innerHTML = tv.feet
    .map((f) => {
      const cls = f.status === 'danger' ? 'danger' : f.status === 'warning' ? 'warn' : 'ok';
      const cutInfo =
        f.minCutoutClearance !== null
          ? `A ${f.minCutoutClearance} cm del corte más cercano`
          : 'Superficie 100% continua';
      return `
        <div class="metric-row">
          <div>
            <span class="metric-name">${f.label} (X = ${f.cx >= 0 ? '+' : ''}${f.cx} cm)</span>
            <span class="metric-sub">${cutInfo}</span>
          </div>
          <span class="metric-val ${cls}">Borde: ${f.minEdgeMargin} cm</span>
        </div>
      `;
    })
    .join('');

  // Carpenter tips
  document.getElementById('carpenterTips').innerHTML = `
    <strong>Consejo para ${board.materialInfo.name}:</strong> ${board.materialInfo.note}
    <ul>
      <li><strong>Verifica el diámetro:</strong> rodea un tubo con cinta flexible; si mide ~<strong>${tube.circumference} cm</strong>, el diámetro es exactamente ${tube.diameter} cm.</li>
      <li><strong>Corte limpio de muescas:</strong> primero perfora el fondo redondo con broca sierra de <strong>${tube.recommendedHoleSawMm} mm</strong> y luego corta las dos líneas rectas hasta el borde con sierra caladora.</li>
      <li><strong>Anti-deslizamiento extra:</strong> pega 4 tiras de goma/fieltro en el marco metálico superior para absorber vibración de las bocinas.</li>
    </ul>
  `;

  // Tab 4: Summary text & Print sheet
  const summaryText = buildSummaryText(state, model);
  document.getElementById('summaryPreview').textContent = summaryText;

  const printSheet = document.getElementById('printSheet');
  printSheet.innerHTML = `
    <h2>Plano de Corte — Base para TV en Mueble Tubular</h2>
    <pre>${summaryText}</pre>
    <div class="print-svg-wrap">${generateBlueprintSvg(state, model, { forExport: true })}</div>
  `;
}

function renderAll() {
  const model = computeModel(state);

  // Update 3D Scene
  if (scene3d) {
    scene3d.update(state, model);
  }

  // Update 2D Blueprint SVG
  document.getElementById('blueprintContainer').innerHTML = generateBlueprintSvg(state, model);

  // Update UI readouts
  renderCalculationsAndSafety(model);
}

function setupEventListeners() {
  // View switcher (3D / 2D / Split)
  const stage = document.getElementById('stage');
  document.querySelectorAll('.seg-btn[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentView = btn.dataset.view;
      stage.dataset.view = currentView;
      document.querySelectorAll('.seg-btn[data-view]').forEach((b) => {
        const active = b.dataset.view === currentView;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      if (scene3d && (currentView === '3d' || currentView === 'split')) {
        requestAnimationFrame(() => scene3d.resize());
      }
    });
  });

  // Camera presets
  document.querySelectorAll('.chip-btn[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (scene3d) scene3d.setCameraPreset(btn.dataset.cam, state.standHeight);
    });
  });

  // Visibility toggles
  const toggleMap = [
    ['toggleTV', 'showTV'],
    ['toggleBox', 'showBoxGhost'],
    ['toggleSpeakers', 'showSpeakers'],
    ['toggleDims', 'showDimensions3D'],
    ['toggleXray', 'xrayBoard'],
  ];
  for (const [id, key] of toggleMap) {
    document.getElementById(id).addEventListener('click', () => {
      state[key] = !state[key];
      saveState();
      syncAllInputsFromState();
      renderAll();
    });
  }

  // Design Mode cards
  document.querySelectorAll('.mode-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.designMode = btn.dataset.mode;
      // Helpful smart default when switching to holes on a 50 cm board
      if (state.designMode === 'holes' && state.boardD < 54) {
        state.boardD = 56;
      }
      saveState();
      syncAllInputsFromState();
      renderAll();
    });
  });

  // Leg reference mode
  document.getElementById('legRefMode').addEventListener('change', (e) => {
    state.legRefMode = e.target.value;
    saveState();
    renderAll();
  });

  // Center TV button
  document.getElementById('centerTVBtn').addEventListener('click', () => {
    state.tvOffsetX = 0;
    state.tvOffsetZ = 0;
    saveState();
    syncAllInputsFromState();
    renderAll();
  });

  // Sidebar Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));

      // Auto-expand mobile drawer when tapping a tab
      const panel = document.getElementById('controlPanel');
      if (window.innerWidth <= 960 && !panel.classList.contains('expanded')) {
        panel.classList.add('expanded');
        updateSheetHandleLabel(true);
      }
    });
  });

  // Mobile bottom sheet toggle
  const panel = document.getElementById('controlPanel');
  const handle = document.getElementById('sheetHandle');
  const updateSheetHandleLabel = (expanded) => {
    document.getElementById('sheetHandleLabel').textContent = expanded
      ? 'Ocultar controles ▼'
      : 'Controles y Medidas ▲';
  };
  handle.addEventListener('click', () => {
    const expanded = panel.classList.toggle('expanded');
    updateSheetHandleLabel(expanded);
  });

  // Export buttons
  document.getElementById('btnCopySummary').addEventListener('click', async () => {
    const text = document.getElementById('summaryPreview').textContent;
    const fb = document.getElementById('copyFeedback');
    try {
      await navigator.clipboard.writeText(text);
      fb.textContent = '¡Resumen copiado al portapapeles!';
    } catch {
      fb.textContent = 'No se pudo copiar automáticamente; selecciona el texto de abajo.';
    }
    setTimeout(() => {
      fb.textContent = '';
    }, 3000);
  });

  document.getElementById('btnDownloadSvg').addEventListener('click', () => {
    const model = computeModel(state);
    const svg = generateBlueprintSvg(state, model, { forExport: true });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plano-base-tv-${state.boardL}x${state.boardD}cm.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  document.getElementById('btnPrint').addEventListener('click', () => {
    window.print();
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    state = { ...DEFAULT_STATE };
    saveState();
    syncAllInputsFromState();
    renderAll();
  });
}

function init() {
  buildPresets();
  buildMaterialSelect();
  buildSliders(document.getElementById('boardControls'), BOARD_SLIDERS);
  buildSliders(document.getElementById('standControls'), STAND_SLIDERS);
  buildSliders(document.getElementById('tvControls'), TV_SLIDERS);
  setupEventListeners();
  syncAllInputsFromState();

  // Initialize Three.js Scene
  try {
    scene3d = new FurnitureScene3D(document.getElementById('canvas3d'));
  } catch (err) {
    console.error('Error iniciando visor 3D:', err);
    document.getElementById('canvas3d').innerHTML = `
      <div style="padding:24px;color:#f87171;font-family:system-ui;">
        No se pudo iniciar WebGL 3D en este navegador. Puedes usar la pestaña <strong>Plano 2D</strong> normalmente.
      </div>
    `;
  }

  renderAll();
}

init();
