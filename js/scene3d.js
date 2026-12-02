/**
 * Interactive Three.js 3D Viewer
 * Renders the chrome tubular stand (from Photo 1), speakers, custom cut board
 * (U-notches from Photo 2, holes, or solid + stop), Samsung-style TV with feet,
 * optional cardboard box ghost overlay, and 3D dimension callouts.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class FurnitureScene3D {
  constructor(containerEl) {
    this.container = containerEl;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0b1120');

    const w = Math.max(containerEl.clientWidth, 300);
    const h = Math.max(containerEl.clientHeight, 300);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 1, 1200);
    this.camera.position.set(115, 118, 155);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    containerEl.innerHTML = '';
    containerEl.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    this.controls.minDistance = 45;
    this.controls.maxDistance = 380;
    this.controls.target.set(0, 74, 0);

    this._setupLightsAndFloor();

    // Dynamic groups
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(containerEl);

    this._animId = null;
    this._startLoop();
  }

  _setupLightsAndFloor() {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(95, 190, 125);
    key.castShadow = true;
    key.shadow.mapSize.width = 1024;
    key.shadow.mapSize.height = 1024;
    key.shadow.camera.near = 20;
    key.shadow.camera.far = 450;
    const d = 140;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.55);
    fill.position.set(-120, 90, -80);
    this.scene.add(fill);

    // Subtle studio floor + metric grid (each minor division = 10 cm)
    const floorGeo = new THREE.PlaneGeometry(520, 520);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.92,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(300, 30, 0x334155, 0x1e293b);
    grid.position.y = 0.08;
    this.scene.add(grid);
  }

  _startLoop() {
    const tick = () => {
      this._animId = requestAnimationFrame(tick);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  resize() {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setCameraPreset(preset, standHeight = 72) {
    const yTarget = standHeight + 4;
    this.controls.target.set(0, yTarget, 0);
    if (preset === 'perspective') {
      this.camera.position.set(115, standHeight + 52, 150);
    } else if (preset === 'front') {
      this.camera.position.set(0, standHeight + 28, 195);
    } else if (preset === 'top') {
      this.camera.position.set(0, standHeight + 175, 12);
    } else if (preset === 'under') {
      this.camera.position.set(78, standHeight - 36, 95);
      this.controls.target.set(0, standHeight - 2, 0);
    }
    this.controls.update();
  }

  _disposeGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  /**
   * Build the 3D extruded board shape matching blueprint2d.js 1:1.
   * Note: Shape (x, y) maps to World (x, z = -y) after rotateX(-PI/2).
   */
  _buildBoardGeometry(state, model) {
    const { hw, hd, notchRadius: nr } = model.board;
    const { cx, cz } = model.frame;
    const thickness = model.thickness;
    const cr = Math.min(state.cornerRadius, hw * 0.2, hd * 0.2, 4);

    const shape = new THREE.Shape();
    const canNotchX = hw > cx + nr + cr + 0.5;
    const canNotchZ = hd > cz - nr + 0.1;

    if (state.designMode === 'notches' && canNotchX && canNotchZ) {
      const fullSemi = hd >= cz;
      const dx = fullSemi ? nr : Math.sqrt(Math.max(0.01, nr * nr - (cz - hd) * (cz - hd)));

      // Trace counter-clockwise in Shape XY plane (Y=+hd corresponds to back Z=-hd)
      // Start at bottom-left (-hw + cr, -hd)
      shape.moveTo(-hw + cr, -hd);

      // Bottom edge (y = -hd) going right: notches at (-cx, -cz) and (+cx, -cz)
      shape.lineTo(-cx - dx, -hd);
      if (fullSemi) {
        if (hd > cz + 0.001) shape.lineTo(-cx - nr, -cz);
        shape.absarc(-cx, -cz, nr, Math.PI, 0, true); // curve upward (+y toward center)
        if (hd > cz + 0.001) shape.lineTo(-cx + nr, -hd);
      } else {
        const aStart = Math.atan2(-hd - (-cz), -dx);
        const aEnd = Math.atan2(-hd - (-cz), dx);
        shape.absarc(-cx, -cz, nr, aStart, aEnd, true);
      }

      shape.lineTo(cx - dx, -hd);
      if (fullSemi) {
        if (hd > cz + 0.001) shape.lineTo(cx - nr, -cz);
        shape.absarc(cx, -cz, nr, Math.PI, 0, true);
        if (hd > cz + 0.001) shape.lineTo(cx + nr, -hd);
      } else {
        const aStart = Math.atan2(-hd - (-cz), -dx);
        const aEnd = Math.atan2(-hd - (-cz), dx);
        shape.absarc(cx, -cz, nr, aStart, aEnd, true);
      }

      shape.lineTo(hw - cr, -hd);
      shape.absarc(hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);

      // Right edge
      shape.lineTo(hw, hd - cr);
      shape.absarc(hw - cr, hd - cr, cr, 0, Math.PI / 2, false);

      // Top edge (y = +hd) going left: notches at (+cx, +cz) and (-cx, +cz)
      shape.lineTo(cx + dx, hd);
      if (fullSemi) {
        if (hd > cz + 0.001) shape.lineTo(cx + nr, cz);
        shape.absarc(cx, cz, nr, 0, Math.PI, true); // curve downward (-y toward center)
        if (hd > cz + 0.001) shape.lineTo(cx - nr, hd);
      } else {
        const aStart = Math.atan2(hd - cz, dx);
        const aEnd = Math.atan2(hd - cz, -dx);
        shape.absarc(cx, cz, nr, aStart, aEnd, true);
      }

      shape.lineTo(-cx + dx, hd);
      if (fullSemi) {
        if (hd > cz + 0.001) shape.lineTo(-cx + nr, cz);
        shape.absarc(-cx, cz, nr, 0, Math.PI, true);
        if (hd > cz + 0.001) shape.lineTo(-cx - nr, hd);
      } else {
        const aStart = Math.atan2(hd - cz, dx);
        const aEnd = Math.atan2(hd - cz, -dx);
        shape.absarc(-cx, cz, nr, aStart, aEnd, true);
      }

      shape.lineTo(-hw + cr, hd);
      shape.absarc(-hw + cr, hd - cr, cr, Math.PI / 2, Math.PI, false);

      // Left edge
      shape.lineTo(-hw, -hd + cr);
      shape.absarc(-hw + cr, -hd + cr, cr, Math.PI, Math.PI * 1.5, false);
    } else {
      // Rounded rectangle base
      shape.moveTo(-hw + cr, -hd);
      shape.lineTo(hw - cr, -hd);
      shape.absarc(hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);
      shape.lineTo(hw, hd - cr);
      shape.absarc(hw - cr, hd - cr, cr, 0, Math.PI / 2, false);
      shape.lineTo(-hw + cr, hd);
      shape.absarc(-hw + cr, hd - cr, cr, Math.PI / 2, Math.PI, false);
      shape.lineTo(-hw, -hd + cr);
      shape.absarc(-hw + cr, -hd + cr, cr, Math.PI, Math.PI * 1.5, false);

      // Punch 4 round holes if in 'holes' mode and holes fit cleanly inside
      if (state.designMode === 'holes' && boardHolesFit(hw, hd, cx, cz, nr)) {
        for (const t of model.frame.tubes) {
          const hole = new THREE.Path();
          hole.absarc(t.x, -t.z, nr, 0, Math.PI * 2, false);
          shape.holes.push(hole);
        }
      }
    }

    const extrudeSettings = {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: Math.min(0.15, thickness * 0.12),
      bevelSize: 0.12,
      bevelSegments: 2,
      curveSegments: 28,
    };

    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  /**
   * Build the chrome tubular stand matching Photo 1.
   */
  _buildMetalStand(state, model) {
    const group = new THREE.Group();
    const { frame, tube } = model;
    const H = state.standHeight;

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.22,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.7,
    });

    // If mode is notches or holes, the 4 tubes rise slightly above the shelf frame so the board locks around them
    // If solid_stop, the board sits on top of the tubes/caps
    const tubeTopExtra = state.designMode === 'solid_stop' ? 0 : model.thickness + 1.2;
    const totalTubeH = H + tubeTopExtra;

    // 4 Vertical round legs
    const legGeo = new THREE.CylinderGeometry(tube.radius, tube.radius, totalTubeH, 28);
    const capGeo = new THREE.CylinderGeometry(tube.radius * 0.98, tube.radius * 0.98, 0.8, 24);

    for (const t of frame.tubes) {
      const leg = new THREE.Mesh(legGeo, chromeMat);
      leg.position.set(t.x, totalTubeH / 2, t.z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);

      // Top plastic plug cap
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(t.x, totalTubeH + 0.4, t.z);
      group.add(cap);
    }

    // Horizontal inner frame rings (top support at y=H-0.9, middle rail at y=H*0.56, bottom shelf at y=16)
    const addRectRail = (yPos, innerW, innerD, railR = 0.9) => {
      const halfW = innerW / 2 + railR;
      const halfD = innerD / 2 + railR;

      const frontBackGeo = new THREE.CylinderGeometry(railR, railR, halfW * 2, 16);
      frontBackGeo.rotateZ(Math.PI / 2);
      const frontBar = new THREE.Mesh(frontBackGeo, chromeMat);
      frontBar.position.set(0, yPos, halfD);
      frontBar.castShadow = true;
      group.add(frontBar);

      const backBar = new THREE.Mesh(frontBackGeo, chromeMat);
      backBar.position.set(0, yPos, -halfD);
      backBar.castShadow = true;
      group.add(backBar);

      const sideGeo = new THREE.CylinderGeometry(railR, railR, halfD * 2, 16);
      sideGeo.rotateX(Math.PI / 2);
      const leftBar = new THREE.Mesh(sideGeo, chromeMat);
      leftBar.position.set(-halfW, yPos, 0);
      leftBar.castShadow = true;
      group.add(leftBar);

      const rightBar = new THREE.Mesh(sideGeo, chromeMat);
      rightBar.position.set(halfW, yPos, 0);
      rightBar.castShadow = true;
      group.add(rightBar);
    };

    // Upper support frame (70 x 40 cm inner opening)
    addRectRail(H - 0.9, frame.innerFrameL, frame.innerFrameD, 0.9);
    // Middle support frame (matching photo 1)
    addRectRail(H * 0.54, frame.innerFrameL, frame.innerFrameD, 0.85);
    // Bottom frame near floor
    addRectRail(15, frame.innerFrameL, frame.innerFrameD, 0.85);

    // Side wing shelves for the stereo speakers (like Photo 1)
    const wingW = 24;
    const wingY = 24;
    const outerSideX = frame.cx + tube.radius;

    for (const dir of [-1, 1]) {
      const wingCenterX = dir * (outerSideX + wingW / 2);

      // Outer vertical short post for wing
      const shortPostH = wingY + 2;
      const postGeo = new THREE.CylinderGeometry(1.4, 1.4, shortPostH, 16);
      for (const zSign of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, chromeMat);
        post.position.set(dir * (outerSideX + wingW), shortPostH / 2, zSign * (frame.cz - 3));
        post.castShadow = true;
        group.add(post);
      }

      // Wing glass shelf
      const shelfGeo = new THREE.BoxGeometry(wingW, 0.8, frame.innerFrameD);
      const shelfMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.25,
        metalness: 0.3,
        transparent: true,
        opacity: 0.55,
      });
      const shelf = new THREE.Mesh(shelfGeo, shelfMat);
      shelf.position.set(wingCenterX, wingY, 0);
      group.add(shelf);

      // Optional Stereo Speakers (gives instant visual scale matching Photo 1!)
      if (state.showSpeakers) {
        const spkGroup = this._buildSpeaker(22, 34, 24);
        spkGroup.position.set(wingCenterX, wingY + 0.4, 2);
        group.add(spkGroup);
      }
    }

    return group;
  }

  _buildSpeaker(w, h, d) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x171c26, roughness: 0.7 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x9c8b68, roughness: 0.65 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Two woofers like the Panasonic/Sony stereo speakers in Photo 1
    for (const cy of [h * 0.32, h * 0.68]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.6, 12, 24), rimMat);
      rim.position.set(0, cy, d / 2 + 0.1);
      g.add(rim);

      const cone = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 2.2, 1.5, 24), coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, cy, d / 2 - 0.3);
      g.add(cone);
    }

    return g;
  }

  /**
   * Build the 3D TV (110 x 64 cm screen, feet at 74 cm span) with live safety status rings!
   */
  _buildTV(state, model, boardTopY) {
    const group = new THREE.Group();
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.3 });
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.12, metalness: 0.55 });
    const footMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 });

    const legHeight = 6.2;
    const tvThick = 3.2;

    // Main screen panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(state.tvW, state.tvH, tvThick), bezelMat);
    panel.position.set(state.tvOffsetX, boardTopY + legHeight + state.tvH / 2, state.tvOffsetZ);
    panel.castShadow = true;
    group.add(panel);

    // Glossy front face
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(state.tvW - 1.6, state.tvH - 1.8), screenMat);
    screen.position.set(state.tvOffsetX, boardTopY + legHeight + state.tvH / 2 + 0.2, state.tvOffsetZ + tvThick / 2 + 0.08);
    group.add(screen);

    // 2 TV Feet + Safety footprint pad underneath each foot
    for (const f of model.tv.feet) {
      // Horizontal foot runner resting on board
      const footRunner = new THREE.Mesh(
        new THREE.BoxGeometry(state.tvFootWidth, 1.1, state.tvFootDepth),
        footMat
      );
      footRunner.position.set(f.cx, boardTopY + 0.55, f.cz);
      footRunner.castShadow = true;
      group.add(footRunner);

      // Vertical neck connecting foot to TV bottom
      const neck = new THREE.Mesh(
        new THREE.BoxGeometry(state.tvFootWidth * 0.9, legHeight, 3.2),
        footMat
      );
      neck.position.set(f.cx, boardTopY + legHeight / 2 + 0.5, f.cz);
      neck.castShadow = true;
      group.add(neck);

      // Highlight pad on board surface showing OK / WARNING / DANGER
      const padColor = f.status === 'danger' ? 0xef4444 : f.status === 'warning' ? 0xf59e0b : 0x10b981;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(state.tvFootWidth + 1.8, 0.2, state.tvFootDepth + 1.8),
        new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: 0.65 })
      );
      pad.position.set(f.cx, boardTopY + 0.12, f.cz);
      group.add(pad);
    }

    return group;
  }

  /**
   * Build 3D dimension lines with canvas-rendered floating text sprites.
   */
  _buildDimensions3D(state, model, boardTopY) {
    const group = new THREE.Group();
    const { board, frame } = model;

    const addDimLine = (p1, p2, label, colorHex = '#38bdf8') => {
      const mat = new THREE.LineBasicMaterial({ color: colorHex });
      const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
      group.add(new THREE.Line(geo, mat));

      // End ticks
      const tickGeo = new THREE.SphereGeometry(0.65, 8, 8);
      const tickMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const t1 = new THREE.Mesh(tickGeo, tickMat);
      t1.position.copy(p1);
      const t2 = new THREE.Mesh(tickGeo, tickMat);
      t2.position.copy(p2);
      group.add(t1, t2);

      // Floating text sprite
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mid.y += 2.6;
      const sprite = this._makeTextSprite(label, colorHex);
      sprite.position.copy(mid);
      group.add(sprite);
    };

    const yDim = boardTopY + 1.5;

    // Board Total Length (front)
    addDimLine(
      new THREE.Vector3(-board.hw, yDim, board.hd + 9),
      new THREE.Vector3(board.hw, yDim, board.hd + 9),
      `Tablero: ${board.L} cm`,
      '#38bdf8'
    );

    // Board Total Depth (right side)
    addDimLine(
      new THREE.Vector3(board.hw + 9, yDim, -board.hd),
      new THREE.Vector3(board.hw + 9, yDim, board.hd),
      `Fondo: ${board.D} cm`,
      '#38bdf8'
    );

    // Center leg span (front lower)
    addDimLine(
      new THREE.Vector3(-frame.cx, state.standHeight * 0.35, frame.cz + 7),
      new THREE.Vector3(frame.cx, state.standHeight * 0.35, frame.cz + 7),
      `Tubos centro: ${frame.centerLegL} cm (Ø ${model.tube.diameter} cm)`,
      '#f59e0b'
    );

    // TV width (top of TV)
    if (state.showTV) {
      const tvTopY = boardTopY + 6.2 + state.tvH + 5;
      addDimLine(
        new THREE.Vector3(state.tvOffsetX - state.tvW / 2, tvTopY, state.tvOffsetZ),
        new THREE.Vector3(state.tvOffsetX + state.tvW / 2, tvTopY, state.tvOffsetZ),
        `TV ${state.tvW} × ${state.tvH} cm (Patas ${state.tvFeetSpan} cm)`,
        '#34d399'
      );
    }

    return group;
  }

  _makeTextSprite(text, colorHex) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const fontSize = 28;
    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const metrics = ctx.measureText(text);
    const padX = 20;
    const w = Math.ceil(metrics.width + padX * 2);
    const h = 48;
    canvas.width = w;
    canvas.height = h;

    ctx.fillStyle = 'rgba(11, 17, 32, 0.88)';
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = colorHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    const scaleFactor = 0.145;
    sprite.scale.set(w * scaleFactor, h * scaleFactor, 1);
    return sprite;
  }

  /**
   * Rebuilds the 3D scene whenever any parameter changes.
   */
  update(state, model) {
    this._disposeGroup(this.rootGroup);

    // 1. Metal stand & optional speakers
    const stand = this._buildMetalStand(state, model);
    this.rootGroup.add(stand);

    // 2. Custom cut board
    const boardBottomY = state.designMode === 'solid_stop' ? state.standHeight + 0.8 : state.standHeight;
    const boardTopY = boardBottomY + model.thickness;

    const matInfo = model.board.materialInfo;
    const isTranslucent = state.xrayBoard || state.material === 'cristal';
    const boardMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(matInfo.color),
      roughness: matInfo.roughness,
      metalness: matInfo.metalness,
      transparent: isTranslucent,
      opacity: state.xrayBoard ? 0.35 : matInfo.opacity,
    });

    const boardGeo = this._buildBoardGeometry(state, model);
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.y = boardBottomY;
    boardMesh.castShadow = !isTranslucent;
    boardMesh.receiveShadow = true;
    this.rootGroup.add(boardMesh);

    // Crisp wireframe edge outline on board for CAD clarity
    const edgesGeo = new THREE.EdgesGeometry(boardGeo, 25);
    const edgesMat = new THREE.LineBasicMaterial({
      color: state.xrayBoard ? 0x38bdf8 : 0xf8fafc,
      transparent: true,
      opacity: state.xrayBoard ? 0.75 : 0.25,
    });
    const edgeLines = new THREE.LineSegments(edgesGeo, edgesMat);
    edgeLines.position.y = boardBottomY;
    this.rootGroup.add(edgeLines);

    // Underside anti-slip frame when in 'solid_stop' mode
    if (state.designMode === 'solid_stop') {
      const stopH = 2.4;
      const stopW = model.board.stopFrameL;
      const stopD = model.board.stopFrameD;
      const barThick = 2.2;
      const stopMat = new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        roughness: 0.6,
        transparent: isTranslucent,
        opacity: isTranslucent ? 0.55 : 0.9,
      });

      const fbGeo = new THREE.BoxGeometry(stopW, stopH, barThick);
      const lrGeo = new THREE.BoxGeometry(barThick, stopH, stopD - barThick * 2);

      const frontStop = new THREE.Mesh(fbGeo, stopMat);
      frontStop.position.set(0, boardBottomY - stopH / 2, stopD / 2 - barThick / 2);
      const backStop = new THREE.Mesh(fbGeo, stopMat);
      backStop.position.set(0, boardBottomY - stopH / 2, -stopD / 2 + barThick / 2);
      const leftStop = new THREE.Mesh(lrGeo, stopMat);
      leftStop.position.set(-stopW / 2 + barThick / 2, boardBottomY - stopH / 2, 0);
      const rightStop = new THREE.Mesh(lrGeo, stopMat);
      rightStop.position.set(stopW / 2 - barThick / 2, boardBottomY - stopH / 2, 0);

      this.rootGroup.add(frontStop, backStop, leftStop, rightStop);
    }

    // 3. Optional Current Cardboard Box Ghost (122 x 74 x 13 cm)
    if (state.showBoxGhost) {
      const boxGeo = new THREE.BoxGeometry(state.boxL, state.boxH, state.boxD);
      const boxMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        transparent: true,
        opacity: 0.22,
        roughness: 0.9,
        depthWrite: false,
      });
      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      boxMesh.position.y = boardBottomY + state.boxH / 2;
      this.rootGroup.add(boxMesh);

      const boxEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(boxGeo),
        new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.7 })
      );
      boxEdges.position.y = boardBottomY + state.boxH / 2;
      this.rootGroup.add(boxEdges);
    }

    // 4. Optional TV
    if (state.showTV) {
      const tv = this._buildTV(state, model, boardTopY);
      this.rootGroup.add(tv);
    }

    // 5. Optional 3D Dimensions
    if (state.showDimensions3D) {
      const dims3D = this._buildDimensions3D(state, model, boardTopY);
      this.rootGroup.add(dims3D);
    }
  }

  destroy() {
    if (this._animId) cancelAnimationFrame(this._animId);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this._disposeGroup(this.rootGroup);
    this.renderer.dispose();
  }
}

function boardHolesFit(hw, hd, cx, cz, nr) {
  return hw > cx + nr + 0.3 && hd > cz + nr + 0.3;
}
