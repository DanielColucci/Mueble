/**
 * Parametric Geometry, Round Tube & TV Safety Calculation Engine
 * All internal units are centimeters (cm), except thickness/clearance inputs converted from mm.
 */

export const DEFAULT_STATE = {
  // Board / Custom Piece
  designMode: 'notches', // 'notches' | 'holes' | 'solid_stop'
  boardL: 122,           // cm (Largo total)
  boardD: 50,            // cm (Fondo / Alto en plano 2D)
  boardThicknessMm: 18,  // mm (Grosor del tablero: 18mm = 3/4")
  clearanceMm: 2,        // mm (Holgura por lado para que el tubo entre sin forzar)
  cornerRadius: 1.5,     // cm (Redondeo de esquinas exteriores)
  material: 'melamina_nogal', // 'mdf' | 'triplay' | 'melamina_blanca' | 'melamina_nogal' | 'pino' | 'cristal'

  // Metal Stand (Mueble existente)
  innerFrameL: 70,       // cm (70 adentro largo)
  innerFrameD: 40,       // cm (40 adentro alto/fondo)
  legSpanL: 72,          // cm (Pata a pata 72 largo)
  legSpanD: 42,          // cm (Pata a pata 42 alto/fondo)
  legRefMode: 'inner',   // 'inner' (interior a interior) | 'center' (centro a centro) | 'outer' (exterior a exterior)
  tubeBoxSize: 4.0,      // cm (4 cm x 4 cm envolvente de tubo redondo -> Ø = 4.0 cm)
  standHeight: 72,       // cm (Altura aproximada de la estructura de tubos)

  // Current Cardboard Box Reference
  boxL: 122,             // cm (122 caja largo)
  boxD: 74,              // cm (74 caja alto/fondo)
  boxH: 13,              // cm (Grosor visual de la caja de cartón)

  // TV Dimensions
  tvW: 110,              // cm (TV 110)
  tvH: 64,               // cm (TV 64)
  tvFeetSpan: 74,        // cm (Pata a pata TV 74)
  tvFootDepth: 24,       // cm (Largo de apoyo de cada pata de la TV, frente-fondo)
  tvFootWidth: 2.5,      // cm (Ancho de cada pata de la TV)
  tvOffsetX: 0,          // cm (Desfase horizontal para probar descentrado)
  tvOffsetZ: 0,          // cm (Desfase frente/fondo para probar descentrado)

  // Visibility Toggles
  showTV: true,
  showBoxGhost: false,
  showSpeakers: true,
  showDimensions3D: true,
  xrayBoard: false,
};

export const PRESETS = {
  optimo_muescas: {
    label: 'Óptimo Muescas',
    subtitle: '122 × 50 cm · Al ras de tubos',
    values: {
      designMode: 'notches',
      boardL: 122,
      boardD: 50,
      boardThicknessMm: 18,
      clearanceMm: 2,
      tvOffsetX: 0,
      tvOffsetZ: 0,
    },
  },
  compacto_tv: {
    label: 'Compacto TV',
    subtitle: '116 × 50 cm · +3 cm por lado',
    values: {
      designMode: 'notches',
      boardL: 116,
      boardD: 50,
      boardThicknessMm: 18,
      clearanceMm: 2,
      tvOffsetX: 0,
      tvOffsetZ: 0,
    },
  },
  caja_actual: {
    label: 'Medida Caja',
    subtitle: '122 × 74 cm · Igual a tu caja',
    values: {
      designMode: 'holes',
      boardL: 122,
      boardD: 74,
      boardThicknessMm: 18,
      clearanceMm: 2,
      tvOffsetX: 0,
      tvOffsetZ: 0,
    },
  },
  solido_tope: {
    label: 'Sólido + Tope',
    subtitle: '118 × 50 cm · Sin cortes arriba',
    values: {
      designMode: 'solid_stop',
      boardL: 118,
      boardD: 50,
      boardThicknessMm: 18,
      clearanceMm: 2,
      tvOffsetX: 0,
      tvOffsetZ: 0,
    },
  },
};

export const MATERIALS = {
  melamina_nogal: {
    name: 'Melamina Nogal',
    color: '#6b472d',
    edgeColor: '#563721',
    roughness: 0.45,
    metalness: 0.05,
    opacity: 1,
    minThicknessMm: 18,
    densityKgM3: 720,
    note: 'Excelente estética y rigidez; sella cantos con cubrecanto PVC.',
  },
  melamina_blanca: {
    name: 'Melamina Blanca',
    color: '#e8eaed',
    edgeColor: '#cfd4dc',
    roughness: 0.35,
    metalness: 0.04,
    opacity: 1,
    minThicknessMm: 18,
    densityKgM3: 720,
    note: 'Limpia y económica; ideal en 18 mm o 19 mm.',
  },
  mdf: {
    name: 'MDF Natural',
    color: '#b88c5a',
    edgeColor: '#9c7244',
    roughness: 0.72,
    metalness: 0.02,
    opacity: 1,
    minThicknessMm: 18,
    densityKgM3: 750,
    note: 'Muy fácil de cortar con caladora y broca sierra; requiere sellador/pintura.',
  },
  triplay: {
    name: 'Triplay / Contrachapado',
    color: '#cfa877',
    edgeColor: '#b08652',
    roughness: 0.62,
    metalness: 0.02,
    opacity: 1,
    minThicknessMm: 18,
    densityKgM3: 600,
    note: 'La opción más resistente a la flexión y al peso de la TV en 18 mm.',
  },
  pino: {
    name: 'Madera de Pino',
    color: '#d8b47c',
    edgeColor: '#ba9258',
    roughness: 0.58,
    metalness: 0.02,
    opacity: 1,
    minThicknessMm: 20,
    densityKgM3: 520,
    note: 'Ligera y muy firme; usar tabla seca y barnizada para evitar pandeo.',
  },
  cristal: {
    name: 'Cristal Templado',
    color: '#88d4e8',
    edgeColor: '#56b8d2',
    roughness: 0.08,
    metalness: 0.15,
    opacity: 0.42,
    minThicknessMm: 10,
    densityKgM3: 2500,
    note: 'Solo en 10–12 mm templado. Los cortes deben hacerse ANTES de templar.',
  },
};

export function round2(v) {
  return Math.round(v * 100) / 100;
}

export function fmtCm(v, decimals = 1) {
  return `${Number(v).toFixed(decimals)} cm`;
}

/**
 * Compute all exact geometric, tube, notch, and safety metrics from state.
 */
export function computeModel(state) {
  const clearance = state.clearanceMm / 10; // cm
  const thickness = state.boardThicknessMm / 10; // cm

  // 1. Round tube properties derived from 4cm x 4cm bounding measurement
  const tubeD = Math.max(1, state.tubeBoxSize); // diameter = bounding box side
  const tubeR = tubeD / 2;
  const tubeCircumference = Math.PI * tubeD;
  const tubeArea = Math.PI * tubeR * tubeR;
  const recommendedHoleSawMm = Math.ceil((tubeD * 10) + (state.clearanceMm * 2));

  // 2. Tube positions (4 vertical legs centered at origin X=0, Z=0)
  // Resolve inner-to-inner, center-to-center, and outer-to-outer based on legRefMode
  let innerLegL, centerLegL, outerLegL;
  let innerLegD, centerLegD, outerLegD;

  if (state.legRefMode === 'center') {
    centerLegL = state.legSpanL;
    innerLegL = centerLegL - tubeD;
    outerLegL = centerLegL + tubeD;

    centerLegD = state.legSpanD;
    innerLegD = centerLegD - tubeD;
    outerLegD = centerLegD + tubeD;
  } else if (state.legRefMode === 'outer') {
    outerLegL = state.legSpanL;
    centerLegL = outerLegL - tubeD;
    innerLegL = outerLegL - 2 * tubeD;

    outerLegD = state.legSpanD;
    centerLegD = outerLegD - tubeD;
    innerLegD = outerLegD - 2 * tubeD;
  } else {
    // Default 'inner': Pata a pata = clear gap between opposite vertical tubes
    innerLegL = state.legSpanL;
    centerLegL = innerLegL + tubeD;
    outerLegL = innerLegL + 2 * tubeD;

    innerLegD = state.legSpanD;
    centerLegD = innerLegD + tubeD;
    outerLegD = innerLegD + 2 * tubeD;
  }

  const cx = centerLegL / 2; // Half center-to-center X
  const cz = centerLegD / 2; // Half center-to-center Z

  // 4 tube center coordinates in XZ plane
  const tubes = [
    { id: 'FL', label: 'Frontal Izq.', x: -cx, z: cz },
    { id: 'FR', label: 'Frontal Der.', x: cx, z: cz },
    { id: 'BL', label: 'Trasero Izq.', x: -cx, z: -cz },
    { id: 'BR', label: 'Trasero Der.', x: cx, z: -cz },
  ];

  // 3. Board & Cutout Dimensions (directly matching the 5 arrows in user's Image 2)
  const hw = state.boardL / 2;
  const hd = state.boardD / 2;
  const notchRadius = tubeR + clearance;
  const notchWidth = notchRadius * 2; // Arrow 4: width of U-notch

  // Center solid section between left & right notches (Arrow 2: bottom-center)
  const centerSectionL = Math.max(0, centerLegL - notchWidth);

  // Side wings from outer edge of notch to outer board edge (Arrow 3: bottom-right)
  const wingWidthL = (state.boardL - (centerLegL + notchWidth)) / 2;

  // Inner Z edge of the notch (closest to center of board)
  const notchInnerZ = cz - notchRadius; // = innerLegD/2 - clearance

  // Depth of each U-notch from the front/back edge (Arrow 5: small vertical arrow inside notch)
  const notchDepth = Math.max(0, hd - notchInnerZ);

  // Solid front-to-back strip between front & back notches
  const centerSolidD = Math.max(0, Math.min(state.boardD, notchInnerZ * 2));

  // Front/back overhang beyond the outer faces of the tubes
  const frontBackOverhang = (state.boardD - outerLegD) / 2;

  // Side overhang beyond outer faces of tubes
  const sideOverhang = (state.boardL - outerLegL) / 2;

  // For 'holes' mode: margin from hole outer edge to board edge
  const holeMarginZ = hd - (cz + notchRadius);
  const holeMarginX = hw - (cx + notchRadius);
  const holesFitInside = holeMarginZ >= 1.5 && holeMarginX >= 1.5;

  // For 'solid_stop' mode: underside anti-slip frame matching innerFrame (70 x 40)
  const stopFrameL = Math.max(10, state.innerFrameL - clearance * 2);
  const stopFrameD = Math.max(10, state.innerFrameD - clearance * 2);

  // 4. TV Foot Positions & Collision / Support Analysis
  const tvLeftX = state.tvOffsetX - state.tvFeetSpan / 2;
  const tvRightX = state.tvOffsetX + state.tvFeetSpan / 2;
  const footHW = state.tvFootWidth / 2;
  const footHD = state.tvFootDepth / 2;

  const tvFeet = [
    {
      id: 'L',
      label: 'Pata Izq. TV',
      cx: tvLeftX,
      cz: state.tvOffsetZ,
      minX: tvLeftX - footHW,
      maxX: tvLeftX + footHW,
      minZ: state.tvOffsetZ - footHD,
      maxZ: state.tvOffsetZ + footHD,
    },
    {
      id: 'R',
      label: 'Pata Der. TV',
      cx: tvRightX,
      cz: state.tvOffsetZ,
      minX: tvRightX - footHW,
      maxX: tvRightX + footHW,
      minZ: state.tvOffsetZ - footHD,
      maxZ: state.tvOffsetZ + footHD,
    },
  ];

  // Check each TV foot against board edges AND cutouts
  const footChecks = tvFeet.map((foot) => {
    const marginLeft = foot.minX - (-hw);
    const marginRight = hw - foot.maxX;
    const marginBack = foot.minZ - (-hd);
    const marginFront = hd - foot.maxZ;
    const minEdgeMargin = Math.min(marginLeft, marginRight, marginBack, marginFront);

    let overlapsCutout = false;
    let minCutoutClearance = Infinity;

    if (state.designMode === 'notches' && notchDepth > 0) {
      for (const t of tubes) {
        const cMinX = t.x - notchRadius;
        const cMaxX = t.x + notchRadius;
        const cMinZ = t.z > 0 ? notchInnerZ : -hd;
        const cMaxZ = t.z > 0 ? hd : -notchInnerZ;

        // Distance between AABB foot and AABB notch
        const dx = Math.max(0, cMinX - foot.maxX, foot.minX - cMaxX);
        const dz = Math.max(0, cMinZ - foot.maxZ, foot.minZ - cMaxZ);
        const dist = Math.hypot(dx, dz);
        if (dist === 0) overlapsCutout = true;
        if (dist < minCutoutClearance) minCutoutClearance = dist;
      }
    } else if (state.designMode === 'holes') {
      for (const t of tubes) {
        // Distance from circle center to foot AABB
        const closestX = Math.max(foot.minX, Math.min(t.x, foot.maxX));
        const closestZ = Math.max(foot.minZ, Math.min(t.z, foot.maxZ));
        const distCenter = Math.hypot(t.x - closestX, t.z - closestZ);
        const clearanceDist = distCenter - notchRadius;
        if (clearanceDist <= 0) overlapsCutout = true;
        if (clearanceDist < minCutoutClearance) minCutoutClearance = clearanceDist;
      }
    }

    let status = 'ok';
    if (minEdgeMargin < 0 || overlapsCutout) {
      status = 'danger';
    } else if (minEdgeMargin < 2.5 || minCutoutClearance < 2.0) {
      status = 'warning';
    }

    return {
      ...foot,
      minEdgeMargin: round2(minEdgeMargin),
      overlapsCutout,
      minCutoutClearance: Number.isFinite(minCutoutClearance) ? round2(minCutoutClearance) : null,
      status,
    };
  });

  // Check TV screen overhang beyond board
  const tvScreenOverhangLeft = Math.max(0, (-hw) - (state.tvOffsetX - state.tvW / 2));
  const tvScreenOverhangRight = Math.max(0, (state.tvOffsetX + state.tvW / 2) - hw);
  const tvScreenOverhang = Math.max(tvScreenOverhangLeft, tvScreenOverhangRight);

  // Check TV feet inside tube support polygon (tip-over stability)
  const feetOutsideTubesX = Math.max(
    0,
    Math.abs(tvLeftX) - (cx + tubeR),
    Math.abs(tvRightX) - (cx + tubeR)
  );

  // Material weight estimate (kg)
  const matInfo = MATERIALS[state.material] || MATERIALS.melamina_nogal;
  const volumeM3 = (state.boardL / 100) * (state.boardD / 100) * (thickness / 100);
  const estimatedWeightKg = round2(volumeM3 * matInfo.densityKgM3);

  // Build safety diagnostics list
  const alerts = [];
  let overallStatus = 'ok'; // 'ok' | 'warning' | 'danger'

  const setStatus = (lvl) => {
    if (lvl === 'danger') overallStatus = 'danger';
    else if (lvl === 'warning' && overallStatus !== 'danger') overallStatus = 'warning';
  };

  // Check 1: Foot off board or inside notch
  for (const fc of footChecks) {
    if (fc.minEdgeMargin < 0) {
      setStatus('danger');
      alerts.push({
        level: 'danger',
        title: `${fc.label} se sale del tablero`,
        detail: `Sobresale ${Math.abs(fc.minEdgeMargin).toFixed(1)} cm fuera del borde. Aumenta el tamaño del tablero o centra la TV.`,
      });
    } else if (fc.overlapsCutout) {
      setStatus('danger');
      alerts.push({
        level: 'danger',
        title: `${fc.label} cae sobre una muesca/orificio`,
        detail: `La pata queda encima del corte del tubo. Usa "Sólido + Tope", centra la TV o reduce el fondo de las patas.`,
      });
    } else if (fc.minEdgeMargin < 2.5) {
      setStatus('warning');
      alerts.push({
        level: 'warning',
        title: `${fc.label} muy cerca del borde (${fc.minEdgeMargin} cm)`,
        detail: `Se recomiendan al menos 3 cm de margen de seguridad al borde.`,
      });
    } else if (fc.minCutoutClearance !== null && fc.minCutoutClearance < 2.0) {
      setStatus('warning');
      alerts.push({
        level: 'warning',
        title: `${fc.label} cerca del corte (${fc.minCutoutClearance} cm)`,
        detail: `Deja al menos 2 cm de material sólido entre la pata de la TV y el borde de la muesca.`,
      });
    }
  }

  // Check 2: Notch geometry sanity
  if (state.designMode === 'notches') {
    if (wingWidthL < 4 && wingWidthL > 0) {
      setStatus('warning');
      alerts.push({
        level: 'warning',
        title: `Alas laterales delgadas (${round2(wingWidthL)} cm)`,
        detail: `Con menos de 4 cm fuera del tubo, el ala puede astillarse al cortar. Recomendado ≥ 8 cm.`,
      });
    } else if (wingWidthL <= 0) {
      setStatus('warning');
      alerts.push({
        level: 'warning',
        title: `El tablero no abarca por fuera de los tubos`,
        detail: `Para tener alas laterales como tu boceto, el largo debe superar ${round2(outerLegL)} cm.`,
      });
    }

    if (notchDepth > 10) {
      setStatus('warning');
      alerts.push({
        level: 'warning',
        title: `Muescas en U muy profundas (${round2(notchDepth)} cm)`,
        detail: `Para un fondo de ${state.boardD} cm, es mucho más resistente usar "Orificios redondos" o "Sólido + Tope" (o bajar el fondo a 50–54 cm).`,
      });
    }
  }

  // Check 3: Holes mode edge distance
  if (state.designMode === 'holes' && !holesFitInside) {
    setStatus('warning');
    alerts.push({
      level: 'warning',
      title: `Orificios demasiado cerca del borde`,
      detail: `Para perforaciones cerradas sin que reviente el borde, el fondo debe ser ≥ ${round2(outerLegD + state.clearanceMm * 0.2 + 3)} cm (actual: ${state.boardD} cm). Usa "Muescas en U" para 50 cm.`,
    });
  }

  // Check 4: Thickness check
  if (state.boardThicknessMm < matInfo.minThicknessMm) {
    setStatus('warning');
    alerts.push({
      level: 'warning',
      title: `Grosor bajo para ${matInfo.name} (${state.boardThicknessMm} mm)`,
      detail: `Se recomienda mínimo ${matInfo.minThicknessMm} mm para soportar una TV de 50" sin pandeo.`,
    });
  }

  // Check 5: TV screen overhang
  if (tvScreenOverhang > 0) {
    alerts.push({
      level: 'info',
      title: `Pantalla sobresale ${round2(tvScreenOverhang)} cm por lado`,
      detail: `Aunque las patas (${state.tvFeetSpan} cm) sí apoyan, un tablero ≥ ${state.tvW + 6} cm protege mejor las esquinas de la TV contra golpes.`,
    });
  }

  // Check 6: Overhang stability
  if (sideOverhang > 28) {
    setStatus('warning');
    alerts.push({
      level: 'warning',
      title: `Voladizo lateral grande (${round2(sideOverhang)} cm)`,
      detail: `Evita poner objetos muy pesados en las puntas extremas del tablero.`,
    });
  }

  if (alerts.length === 0 || (overallStatus === 'ok' && alerts.every((a) => a.level === 'info'))) {
    alerts.unshift({
      level: 'ok',
      title: 'Diseño estable y seguro para tu TV',
      detail: `Las patas de la TV (${state.tvFeetSpan} cm) apoyan 100% en zona sólida y quedan alineadas sobre la estructura metálica (carga directa a los tubos, sin riesgo de volcadura).`,
    });
  }

  // 5. Minimum recommended board dimensions
  const minSafeLForFeet = round2(Math.max(outerLegL + 12, state.tvFeetSpan + state.tvFootWidth + 8));
  const recommendedL = round2(Math.max(state.tvW + 6, outerLegL + 20));
  const flushDepthForNotches = round2(outerLegD);

  return {
    clearance,
    thickness,
    tube: {
      boxSize: tubeD,
      diameter: round2(tubeD),
      radius: round2(tubeR),
      circumference: round2(tubeCircumference),
      area: round2(tubeArea),
      recommendedHoleSawMm,
    },
    frame: {
      innerFrameL: state.innerFrameL,
      innerFrameD: state.innerFrameD,
      innerLegL: round2(innerLegL),
      innerLegD: round2(innerLegD),
      centerLegL: round2(centerLegL),
      centerLegD: round2(centerLegD),
      outerLegL: round2(outerLegL),
      outerLegD: round2(outerLegD),
      cx: round2(cx),
      cz: round2(cz),
      tubes,
    },
    board: {
      L: round2(state.boardL),
      D: round2(state.boardD),
      hw: round2(hw),
      hd: round2(hd),
      thicknessMm: state.boardThicknessMm,
      notchRadius: round2(notchRadius),
      notchWidth: round2(notchWidth),
      notchDepth: round2(notchDepth),
      notchInnerZ: round2(notchInnerZ),
      centerSectionL: round2(centerSectionL),
      centerSolidD: round2(centerSolidD),
      wingWidthL: round2(wingWidthL),
      sideOverhang: round2(sideOverhang),
      frontBackOverhang: round2(frontBackOverhang),
      holeMarginX: round2(holeMarginX),
      holeMarginZ: round2(holeMarginZ),
      holesFitInside,
      stopFrameL: round2(stopFrameL),
      stopFrameD: round2(stopFrameD),
      estimatedWeightKg,
      materialInfo: matInfo,
    },
    tv: {
      feet: footChecks,
      screenOverhang: round2(tvScreenOverhang),
      feetOutsideTubesX: round2(feetOutsideTubesX),
    },
    recommendations: {
      minSafeLForFeet,
      recommendedL,
      flushDepthForNotches,
    },
    safety: {
      status: overallStatus,
      alerts,
    },
  };
}
