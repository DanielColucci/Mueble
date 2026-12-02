/**
 * Interactive 2D CAD Blueprint SVG Renderer (matches User's Image 2 layout)
 * Renders exact top-down cutting geometry with live labeled dimension arrows,
 * round tubes, inner metal frame, TV feet footprints, and exportable SVG.
 */

import { round2 } from './geometry.js';

/**
 * Build the SVG path data string for the custom board top-down silhouette.
 * Coordinate system: centered at (0,0), units in cm (+X right, +Y front/down).
 */
export function buildBoardSvgPath(state, model) {
  const { hw, hd, notchRadius: nr } = model.board;
  const { cx, cz } = model.frame;
  const cr = Math.min(state.cornerRadius, hw * 0.2, hd * 0.2, 4);

  const canNotchX = hw > cx + nr + cr + 0.5;
  const canNotchZ = hd > cz - nr + 0.1;

  if (state.designMode !== 'notches' || !canNotchX || !canNotchZ) {
    // Clean rounded rectangle
    return [
      `M ${-hw + cr} ${-hd}`,
      `L ${hw - cr} ${-hd}`,
      `A ${cr} ${cr} 0 0 1 ${hw} ${-hd + cr}`,
      `L ${hw} ${hd - cr}`,
      `A ${cr} ${cr} 0 0 1 ${hw - cr} ${hd}`,
      `L ${-hw + cr} ${hd}`,
      `A ${cr} ${cr} 0 0 1 ${-hw} ${hd - cr}`,
      `L ${-hw} ${-hd + cr}`,
      `A ${cr} ${cr} 0 0 1 ${-hw + cr} ${-hd}`,
      'Z',
    ].join(' ');
  }

  // U-Notches along back (-hd) and front (+hd) edges
  const fullSemi = hd >= cz;
  const dx = fullSemi ? nr : Math.sqrt(Math.max(0.01, nr * nr - (cz - hd) * (cz - hd)));

  const cmds = [];
  cmds.push(`M ${-hw + cr} ${-hd}`);

  // Back-left notch (center at -cx, -cz)
  cmds.push(`L ${-cx - dx} ${-hd}`);
  if (fullSemi) {
    if (hd > cz + 0.001) cmds.push(`L ${-cx - nr} ${-cz}`);
    cmds.push(`A ${nr} ${nr} 0 0 0 ${-cx + nr} ${-cz}`);
    if (hd > cz + 0.001) cmds.push(`L ${-cx + nr} ${-hd}`);
  } else {
    cmds.push(`A ${nr} ${nr} 0 0 0 ${-cx + dx} ${-hd}`);
  }

  // Back-right notch (center at +cx, -cz)
  cmds.push(`L ${cx - dx} ${-hd}`);
  if (fullSemi) {
    if (hd > cz + 0.001) cmds.push(`L ${cx - nr} ${-cz}`);
    cmds.push(`A ${nr} ${nr} 0 0 0 ${cx + nr} ${-cz}`);
    if (hd > cz + 0.001) cmds.push(`L ${cx + nr} ${-hd}`);
  } else {
    cmds.push(`A ${nr} ${nr} 0 0 0 ${cx + dx} ${-hd}`);
  }

  // Top-right corner & right edge
  cmds.push(`L ${hw - cr} ${-hd}`);
  cmds.push(`A ${cr} ${cr} 0 0 1 ${hw} ${-hd + cr}`);
  cmds.push(`L ${hw} ${hd - cr}`);
  cmds.push(`A ${cr} ${cr} 0 0 1 ${hw - cr} ${hd}`);

  // Front-right notch (center at +cx, +cz)
  cmds.push(`L ${cx + dx} ${hd}`);
  if (fullSemi) {
    if (hd > cz + 0.001) cmds.push(`L ${cx + nr} ${cz}`);
    cmds.push(`A ${nr} ${nr} 0 0 0 ${cx - nr} ${cz}`);
    if (hd > cz + 0.001) cmds.push(`L ${cx - nr} ${hd}`);
  } else {
    cmds.push(`A ${nr} ${nr} 0 0 0 ${cx - dx} ${hd}`);
  }

  // Front-left notch (center at -cx, +cz)
  cmds.push(`L ${-cx + dx} ${hd}`);
  if (fullSemi) {
    if (hd > cz + 0.001) cmds.push(`L ${-cx + nr} ${cz}`);
    cmds.push(`A ${nr} ${nr} 0 0 0 ${-cx - nr} ${cz}`);
    if (hd > cz + 0.001) cmds.push(`L ${-cx - nr} ${hd}`);
  } else {
    cmds.push(`A ${nr} ${nr} 0 0 0 ${-cx - dx} ${hd}`);
  }

  // Bottom-left corner & left edge
  cmds.push(`L ${-hw + cr} ${hd}`);
  cmds.push(`A ${cr} ${cr} 0 0 1 ${-hw} ${hd - cr}`);
  cmds.push(`L ${-hw} ${-hd + cr}`);
  cmds.push(`A ${cr} ${cr} 0 0 1 ${-hw + cr} ${-hd}`);
  cmds.push('Z');

  return cmds.join(' ');
}

function dimArrowH(x1, x2, y, label, color = '#38bdf8', labelOffset = -2.2, fontSize = 3.2) {
  const mid = (x1 + x2) / 2;
  const len = Math.abs(x2 - x1);
  if (len < 0.5) return '';
  return `
    <g class="bp-dim" stroke="${color}" fill="${color}">
      <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke-width="0.45" marker-start="url(#arrowStart-${color.replace('#', '')})" marker-end="url(#arrowEnd-${color.replace('#', '')})" />
      <rect x="${mid - (label.length * fontSize * 0.34)}" y="${y + labelOffset - fontSize * 0.85}" width="${label.length * fontSize * 0.68}" height="${fontSize * 1.15}" rx="1" fill="#0c1322" fill-opacity="0.88" stroke="none" />
      <text x="${mid}" y="${y + labelOffset}" text-anchor="middle" font-size="${fontSize}" font-weight="600" stroke="none" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${label}</text>
    </g>
  `;
}

function dimArrowV(x, y1, y2, label, color = '#38bdf8', labelOffset = 3.6, fontSize = 3.2) {
  const mid = (y1 + y2) / 2;
  const len = Math.abs(y2 - y1);
  if (len < 0.5) return '';
  const tx = x + labelOffset;
  return `
    <g class="bp-dim" stroke="${color}" fill="${color}">
      <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke-width="0.45" marker-start="url(#arrowStart-${color.replace('#', '')})" marker-end="url(#arrowEnd-${color.replace('#', '')})" />
      <g transform="translate(${tx}, ${mid}) rotate(-90)">
        <rect x="${-(label.length * fontSize * 0.34)}" y="${-fontSize * 0.85}" width="${label.length * fontSize * 0.68}" height="${fontSize * 1.15}" rx="1" fill="#0c1322" fill-opacity="0.88" stroke="none" />
        <text x="0" y="0" text-anchor="middle" font-size="${fontSize}" font-weight="600" stroke="none" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${label}</text>
      </g>
    </g>
  `;
}

function createMarkerDefs(colors) {
  return colors
    .map((c) => {
      const id = c.replace('#', '');
      return `
        <marker id="arrowEnd-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 1 2 L 9 5 L 1 8 z" fill="${c}" />
        </marker>
        <marker id="arrowStart-${id}" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 9 2 L 1 5 L 9 8 z" fill="${c}" />
        </marker>
      `;
    })
    .join('');
}

/**
 * Generate full SVG markup string (used both for live DOM rendering and SVG file download).
 */
export function generateBlueprintSvg(state, model, options = { forExport: false }) {
  const { board, frame, tube, tv } = model;
  const hw = Math.max(board.hw, state.showBoxGhost ? state.boxL / 2 : 0, frame.cx + tube.radius + 4);
  const hd = Math.max(board.hd, state.showBoxGhost ? state.boxD / 2 : 0, frame.cz + tube.radius + 4);

  const padX = 28;
  const padTop = 24;
  const padBottom = 30;
  const vbX = -hw - padX;
  const vbY = -hd - padTop;
  const vbW = hw * 2 + padX * 2;
  const vbH = hd * 2 + padTop + padBottom;

  const boardPath = buildBoardSvgPath(state, model);
  const colors = ['#38bdf8', '#f59e0b', '#34d399', '#f472b6', '#a78bfa', '#94a3b8'];

  // Holes markup for 'holes' mode
  let holesSvg = '';
  if (state.designMode === 'holes') {
    holesSvg = frame.tubes
      .map(
        (t) => `
          <circle cx="${t.x}" cy="${t.z}" r="${board.notchRadius}" fill="#0b1220" stroke="#f59e0b" stroke-width="0.6" stroke-dasharray="1.5 1" />
        `
      )
      .join('');
  }

  // Stop collar markup for 'solid_stop' mode
  let stopCollarSvg = '';
  if (state.designMode === 'solid_stop') {
    const sl = board.stopFrameL;
    const sd = board.stopFrameD;
    stopCollarSvg = `
      <rect x="${-sl / 2}" y="${-sd / 2}" width="${sl}" height="${sd}" rx="2" fill="none" stroke="#a78bfa" stroke-width="0.7" stroke-dasharray="2.5 1.5" />
      <text x="0" y="${-sd / 2 + 4}" text-anchor="middle" fill="#a78bfa" font-size="2.8" font-family="ui-monospace, monospace">
        Marco tope inferior: ${sl.toFixed(1)} × ${sd.toFixed(1)} cm
      </text>
    `;
  }

  // Ghost cardboard box
  const boxGhostSvg = state.showBoxGhost
    ? `<rect x="${-state.boxL / 2}" y="${-state.boxD / 2}" width="${state.boxL}" height="${state.boxD}" fill="none" stroke="#d97706" stroke-width="0.55" stroke-dasharray="3 2" opacity="0.75" />
       <text x="${-state.boxL / 2 + 2}" y="${-state.boxD / 2 + 3.5}" fill="#d97706" font-size="2.6" font-family="ui-monospace, monospace">Caja actual (${state.boxL}×${state.boxD} cm)</text>`
    : '';

  // Inner metal frame (70 x 40)
  const innerFrameSvg = `
    <rect x="${-frame.innerFrameL / 2}" y="${-frame.innerFrameD / 2}" width="${frame.innerFrameL}" height="${frame.innerFrameD}" rx="3" fill="none" stroke="#64748b" stroke-width="0.45" stroke-dasharray="2 1.8" opacity="0.8" />
    <text x="0" y="${frame.innerFrameD / 2 - 2}" text-anchor="middle" fill="#64748b" font-size="2.4" font-family="ui-monospace, monospace">Hueco interior mueble (${frame.innerFrameL}×${frame.innerFrameD} cm)</text>
  `;

  // 4 Round Metal Tubes
  const tubesSvg = frame.tubes
    .map(
      (t) => `
      <g>
        <circle cx="${t.x}" cy="${t.z}" r="${tube.radius}" fill="#94a3b8" fill-opacity="0.35" stroke="#e2e8f0" stroke-width="0.55" />
        <line x1="${t.x - 1.2}" y1="${t.z}" x2="${t.x + 1.2}" y2="${t.z}" stroke="#e2e8f0" stroke-width="0.25" />
        <line x1="${t.x}" y1="${t.z - 1.2}" x2="${t.x}" y2="${t.z + 1.2}" stroke="#e2e8f0" stroke-width="0.25" />
      </g>
    `
    )
    .join('');

  // TV Screen & Feet overlay
  let tvSvg = '';
  if (state.showTV) {
    const feetMarkup = tv.feet
      .map((f) => {
        const stroke = f.status === 'danger' ? '#ef4444' : f.status === 'warning' ? '#f59e0b' : '#34d399';
        const fill = f.status === 'danger' ? 'rgba(239,68,68,0.35)' : f.status === 'warning' ? 'rgba(245,158,11,0.3)' : 'rgba(52,211,153,0.28)';
        return `
          <rect x="${f.minX}" y="${f.minZ}" width="${f.maxX - f.minX}" height="${f.maxZ - f.minZ}" rx="0.6" fill="${fill}" stroke="${stroke}" stroke-width="0.6" />
        `;
      })
      .join('');

    tvSvg = `
      <g opacity="0.95">
        <!-- TV Body Projection -->
        <rect x="${state.tvOffsetX - state.tvW / 2}" y="${state.tvOffsetZ - 2.2}" width="${state.tvW}" height="4.4" rx="0.8" fill="#1e293b" stroke="#34d399" stroke-width="0.5" />
        <text x="${state.tvOffsetX}" y="${state.tvOffsetZ + 0.9}" text-anchor="middle" fill="#a7f3d0" font-size="2.3" font-weight="600" font-family="ui-monospace, monospace">TV ${state.tvW} cm (patas: ${state.tvFeetSpan} cm)</text>
        ${feetMarkup}
      </g>
    `;
  }

  // Dimension arrows mirroring the 5 arrows from User's Image 2
  const bHW = board.hw;
  const bHD = board.hd;
  const nr = board.notchRadius;
  const cx = frame.cx;
  const cz = frame.cz;

  const dims = [];

  // Top overall length
  dims.push(`
    <line x1="${-bHW}" y1="${-bHD}" x2="${-bHW}" y2="${-bHD - 13}" stroke="#38bdf8" stroke-width="0.25" stroke-dasharray="1 1" />
    <line x1="${bHW}" y1="${-bHD}" x2="${bHW}" y2="${-bHD - 13}" stroke="#38bdf8" stroke-width="0.25" stroke-dasharray="1 1" />
    ${dimArrowH(-bHW, bHW, -bHD - 10, `Largo total: ${board.L.toFixed(1)} cm`, '#38bdf8', -2.2, 3.4)}
  `);

  // Right overall depth (Image 2 right vertical arrow!)
  dims.push(`
    <line x1="${bHW}" y1="${-bHD}" x2="${bHW + 14}" y2="${-bHD}" stroke="#38bdf8" stroke-width="0.25" stroke-dasharray="1 1" />
    <line x1="${bHW}" y1="${bHD}" x2="${bHW + 14}" y2="${bHD}" stroke="#38bdf8" stroke-width="0.25" stroke-dasharray="1 1" />
    ${dimArrowV(bHW + 10, -bHD, bHD, `Fondo total: ${board.D.toFixed(1)} cm`, '#38bdf8', 4.4, 3.4)}
  `);

  // Left solid center depth between front & back notches
  if (state.designMode === 'notches' && board.notchDepth > 0.2) {
    dims.push(`
      <line x1="${-bHW}" y1="${-board.notchInnerZ}" x2="${-bHW - 12}" y2="${-board.notchInnerZ}" stroke="#a78bfa" stroke-width="0.25" stroke-dasharray="1 1" />
      <line x1="${-bHW}" y1="${board.notchInnerZ}" x2="${-bHW - 12}" y2="${board.notchInnerZ}" stroke="#a78bfa" stroke-width="0.25" stroke-dasharray="1 1" />
      ${dimArrowV(-bHW - 9, -board.notchInnerZ, board.notchInnerZ, `Zona sólida: ${board.centerSolidD.toFixed(1)} cm`, '#a78bfa', -3.6, 3.0)}
    `);
  }

  // Bottom arrows (matching Image 2: Center section, Wing width, Notch width, Notch depth!)
  if (state.designMode === 'notches' && board.wingWidthL > 0.5 && board.notchDepth > 0.1) {
    // Bottom-center arrow: Entre muescas
    dims.push(`
      <line x1="${-cx + nr}" y1="${bHD}" x2="${-cx + nr}" y2="${bHD + 12}" stroke="#34d399" stroke-width="0.25" stroke-dasharray="1 1" />
      <line x1="${cx - nr}" y1="${bHD}" x2="${cx - nr}" y2="${bHD + 12}" stroke="#34d399" stroke-width="0.25" stroke-dasharray="1 1" />
      ${dimArrowH(-cx + nr, cx - nr, bHD + 9, `Centro: ${board.centerSectionL.toFixed(1)} cm`, '#34d399', 4.2, 3.2)}
    `);

    // Bottom-right arrow: Ala lateral
    dims.push(`
      <line x1="${cx + nr}" y1="${bHD}" x2="${cx + nr}" y2="${bHD + 12}" stroke="#f59e0b" stroke-width="0.25" stroke-dasharray="1 1" />
      <line x1="${bHW}" y1="${bHD}" x2="${bHW}" y2="${bHD + 12}" stroke="#f59e0b" stroke-width="0.25" stroke-dasharray="1 1" />
      ${dimArrowH(cx + nr, bHW, bHD + 9, `Ala: ${board.wingWidthL.toFixed(1)} cm`, '#f59e0b', 4.2, 3.1)}
    `);

    // Left symmetric wing callout
    dims.push(`
      ${dimArrowH(-bHW, -cx - nr, bHD + 9, `Ala: ${board.wingWidthL.toFixed(1)} cm`, '#f59e0b', 4.2, 3.1)}
    `);

    // Notch width callout (Image 2 horizontal arrow right above bottom-right notch)
    dims.push(`
      ${dimArrowH(cx - nr, cx + nr, board.notchInnerZ - 3.6, `${board.notchWidth.toFixed(1)} cm`, '#f472b6', -1.8, 2.7)}
    `);

    // Notch depth callout (Image 2 vertical arrow inside bottom-right notch)
    if (board.notchDepth >= 2) {
      dims.push(`
        <line x1="${cx}" y1="${bHD}" x2="${cx}" y2="${board.notchInnerZ}" stroke="#f472b6" stroke-width="0.5" marker-end="url(#arrowEnd-f472b6)" />
        <rect x="${cx - 6.8}" y="${bHD + 15.5}" width="13.6" height="4.2" rx="1" fill="#0c1322" fill-opacity="0.92" />
        <text x="${cx}" y="${bHD + 18.6}" text-anchor="middle" fill="#f472b6" font-size="2.7" font-weight="600" font-family="ui-monospace, monospace">Prof: ${board.notchDepth.toFixed(1)} cm</text>
      `);
    }
  } else if (state.designMode === 'holes') {
    // Center-to-center hole distance
    dims.push(`
      ${dimArrowH(-cx, cx, bHD + 9, `Centros de orificios: ${frame.centerLegL.toFixed(1)} cm (Ø ${board.notchWidth.toFixed(1)} cm)`, '#f59e0b', 4.2, 3.0)}
      ${dimArrowV(-bHW - 9, -cz, cz, `Centros fondo: ${frame.centerLegD.toFixed(1)} cm`, '#f59e0b', -3.6, 3.0)}
    `);
  } else {
    // Solid + stop mode
    dims.push(`
      ${dimArrowH(-board.stopFrameL / 2, board.stopFrameL / 2, bHD + 9, `Tope inferior: ${board.stopFrameL.toFixed(1)} × ${board.stopFrameD.toFixed(1)} cm`, '#a78bfa', 4.2, 3.0)}
    `);
  }

  // Export header title if downloading SVG
  const titleBlock = options.forExport
    ? `<text x="${vbX + 4}" y="${vbY + 6}" fill="#e2e8f0" font-size="3.8" font-weight="700" font-family="system-ui, sans-serif">
         PLANO DE CORTE (VISTA SUPERIOR) — ${board.L} × ${board.D} cm · Grosor ${board.thicknessMm} mm · Tubo Ø ${tube.diameter} cm (+${state.clearanceMm}mm holgura)
       </text>`
    : '';

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
  <defs>
    ${createMarkerDefs(colors)}
    <pattern id="bpGrid" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#1e293b" stroke-width="0.35" />
    </pattern>
    <pattern id="bpGridSub" width="2" height="2" patternUnits="userSpaceOnUse">
      <path d="M 2 0 L 0 0 0 2" fill="none" stroke="#131c2e" stroke-width="0.2" />
    </pattern>
  </defs>

  <!-- Background CAD Grid -->
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="#0a101d" />
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="url(#bpGridSub)" />
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="url(#bpGrid)" />

  <!-- Center Axes -->
  <line x1="${vbX}" y1="0" x2="${vbX + vbW}" y2="0" stroke="#334155" stroke-width="0.25" stroke-dasharray="3 2" />
  <line x1="0" y1="${vbY}" x2="0" y2="${vbY + vbH}" stroke="#334155" stroke-width="0.25" stroke-dasharray="3 2" />

  ${titleBlock}
  ${boxGhostSvg}

  <!-- Custom Board Silhouette -->
  <path d="${boardPath}" fill="${board.materialInfo.color}" fill-opacity="${state.material === 'cristal' ? 0.3 : 0.42}" stroke="#f8fafc" stroke-width="0.7" />

  ${holesSvg}
  ${stopCollarSvg}
  ${innerFrameSvg}
  ${tubesSvg}
  ${tvSvg}
  ${dims.join('\n')}

  <!-- Orientation Label -->
  <text x="0" y="${vbY + vbH - 3}" text-anchor="middle" fill="#64748b" font-size="2.6" font-family="system-ui, sans-serif">
    FRENTE (Lado del espectador) · Cuadrícula: 10 × 10 cm · Tubo Ø ${round2(tube.diameter)} cm (r = ${round2(tube.radius)} cm)
  </text>
</svg>`.trim();
}
