import * as THREE_NS from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { soundService } from './soundService.js';
import { getExternalApiBase } from './backendConfig';
import {
  PIECE_VALUES as RULE_PIECE_VALUES,
  hasKingOnBoard,
  getPseudoMovesForPiece as getPseudoMovesRule,
  isKingInCheck as isKingInCheckRule,
  getFreeMovesForPiece,
  getAllFreeMoves,
  verifyBoardOutcome,
  chooseTacticalAIMove
} from './chessRules.js';

/** @type {any} */
const THREE = THREE_NS;
const SkeletonUtils = { clone: cloneSkeleton };

export function initWizardChess() {
    // =========================================================================
    // Constants & Board Coordinates
    // =========================================================================
    const PIECE_TYPES = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'];
    const PIECE_VALUES = RULE_PIECE_VALUES;
    const BOARD_SQ_SIZE = 0.34;
    const BOARD_SURFACE_Y = 0.775;

    function boardToWorld(r, c) {
      return new THREE.Vector3(
        (c - 3.5) * BOARD_SQ_SIZE,
        BOARD_SURFACE_Y,
        (r - 3.5) * BOARD_SQ_SIZE
      );
    }

    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function easeOutCubic(x) {
      return 1 - Math.pow(1 - x, 3);
    }

    // =========================================================================
    // Scene, Camera, Renderer, and Cathedral Lighting
    // =========================================================================
    const container = document.getElementById('canvas-container') || document.getElementById('viewport-container');
    if (container) container.innerHTML = '';
    const isAutomatedTest = Boolean(
      navigator.webdriver || new URLSearchParams(window.location.search).get('autotest') === '1'
    );
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isAutomatedTest
    });
    const getViewportDimensions = () => {
      const w = container && container.clientWidth > 0 ? container.clientWidth : window.innerWidth;
      const h = container && container.clientHeight > 0 ? container.clientHeight : window.innerHeight;
      return { w: Math.max(1, w), h: Math.max(1, h) };
    };
    const getOptimalPixelRatio = () => {
      const dpr = window.devicePixelRatio || 1;
      const isMobileViewport =
        window.innerWidth <= 768 ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
      return Math.min(dpr, isMobileViewport ? 1.5 : 2);
    };
    const initialViewport = getViewportDimensions();
    renderer.setPixelRatio(getOptimalPixelRatio());
    renderer.setSize(initialViewport.w, initialViewport.h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070a12);
    scene.fog = new THREE.FogExp2(0x080b14, 0.015);

    // Self-contained Cathedral PMREM Environment (inspired by three-gpu-pathtracer & realism-effects)
    function createCathedralPMREMEnvironment(glRenderer) {
      const pmremGen = new THREE.PMREMGenerator(glRenderer);
      pmremGen.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x161412);
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const addPanel = (colorHex, intensity, pos, scl) => {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex).multiplyScalar(intensity)
        });
        const m = new THREE.Mesh(boxGeo, mat);
        m.position.fromArray(pos);
        m.scale.fromArray(scl);
        envScene.add(m);
      };
      // Upper Gothic clerestory & Rose Window light panels
      addPanel(0xdce6f7, 2.4, [0, 9.5, -12.0], [10.0, 2.0, 1.5]);
      addPanel(0xffe0b5, 2.2, [0, 9.5, 12.0], [10.0, 2.0, 1.5]);
      addPanel(0xd4deee, 1.8, [-9.0, 6.5, 0.0], [1.2, 4.5, 16.0]);
      addPanel(0xd4deee, 1.8, [9.0, 6.5, 0.0], [1.2, 4.5, 16.0]);
      // Warm twin fire cauldron & limestone floor bounce panels
      addPanel(0xff9438, 3.2, [-4.5, 1.6, 0.0], [2.2, 2.2, 4.0]);
      addPanel(0xff9438, 3.2, [4.5, 1.6, 0.0], [2.2, 2.2, 4.0]);
      addPanel(0x6e5c49, 0.9, [0, -4.0, 0.0], [16.0, 1.0, 24.0]);
      const envTex = pmremGen.fromScene(envScene, 0.04).texture;
      boxGeo.dispose();
      pmremGen.dispose();
      return envTex;
    }

    scene.environment = createCathedralPMREMEnvironment(renderer);
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = 0.24;
    }

    const camera = new THREE.PerspectiveCamera(40, initialViewport.w / initialViewport.h, 0.22, 65);
    camera.position.set(0, 2.22, 2.72);

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = true;
    orbitControls.dampingFactor = 0.16;
    orbitControls.rotateSpeed = 0.78;
    orbitControls.zoomSpeed = 0.85;
    orbitControls.panSpeed = 0.75;
    orbitControls.maxPolarAngle = Math.PI * 0.88;
    orbitControls.minPolarAngle = 0.05;
    orbitControls.minDistance = 0.95;
    orbitControls.maxDistance = 36.0;
    orbitControls.target.set(0, 0.85, -0.15);
    orbitControls.update();

    // =========================================================================
    // Feature 5: Hold Shift + Mouse Drag (Left=Rotate, Right=Pan) Axis Lock (X or Y)
    // =========================================================================
    let isShiftKeyDown = false;
    const shiftDragState = {
      active: false,
      startX: 0,
      startY: 0,
      lockedAxis: null // 'x' | 'y' | null
    };

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Shift') isShiftKeyDown = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift') {
        isShiftKeyDown = false;
        shiftDragState.lockedAxis = null;
      }
    });

    // Capture pointerdown BEFORE OrbitControls so Shift+LeftClick stays ROTATE (instead of OrbitControls' default Shift->PAN swap)
    renderer.domElement.addEventListener(
      'pointerdown',
      (e) => {
        shiftDragState.active = true;
        shiftDragState.startX = e.clientX;
        shiftDragState.startY = e.clientY;
        shiftDragState.lockedAxis = null;
        if (e.shiftKey) {
          isShiftKeyDown = true;
          if (e.button === 0) {
            try {
              Object.defineProperty(e, 'shiftKey', {
                get: () => false,
                configurable: true
              });
            } catch (err) {}
          }
        }
      },
      { capture: true }
    );

    window.addEventListener('pointerup', () => {
      shiftDragState.active = false;
      shiftDragState.lockedAxis = null;
    });

    const origHandleMouseMoveRotate = orbitControls._handleMouseMoveRotate.bind(orbitControls);
    orbitControls._handleMouseMoveRotate = function (event) {
      if (event.shiftKey || isShiftKeyDown) {
        const dx = Math.abs(event.clientX - shiftDragState.startX);
        const dy = Math.abs(event.clientY - shiftDragState.startY);
        if (!shiftDragState.lockedAxis && (dx > 2 || dy > 2)) {
          shiftDragState.lockedAxis = dx >= dy ? 'x' : 'y';
        }
        if (shiftDragState.lockedAxis === 'x') {
          return origHandleMouseMoveRotate({
            clientX: event.clientX,
            clientY: this._rotateStart.y
          });
        } else if (shiftDragState.lockedAxis === 'y') {
          return origHandleMouseMoveRotate({
            clientX: this._rotateStart.x,
            clientY: event.clientY
          });
        }
      } else {
        shiftDragState.lockedAxis = null;
      }
      return origHandleMouseMoveRotate(event);
    };

    const origHandleMouseMovePan = orbitControls._handleMouseMovePan.bind(orbitControls);
    orbitControls._handleMouseMovePan = function (event) {
      if (event.shiftKey || isShiftKeyDown) {
        const dx = Math.abs(event.clientX - shiftDragState.startX);
        const dy = Math.abs(event.clientY - shiftDragState.startY);
        if (!shiftDragState.lockedAxis && (dx > 2 || dy > 2)) {
          shiftDragState.lockedAxis = dx >= dy ? 'x' : 'y';
        }
        if (shiftDragState.lockedAxis === 'x') {
          return origHandleMouseMovePan({
            clientX: event.clientX,
            clientY: this._panStart.y
          });
        } else if (shiftDragState.lockedAxis === 'y') {
          return origHandleMouseMovePan({
            clientX: this._panStart.x,
            clientY: event.clientY
          });
        }
      } else {
        shiftDragState.lockedAxis = null;
      }
      return origHandleMouseMovePan(event);
    };

    // Dramatic Chiaroscuro Cathedral & Board Lighting (restoring original-example 3D stone relief & warm firelight contrast)
    const hemiLight = new THREE.HemisphereLight(0xd8ccb8, 0x261d14, 0.62);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d6, 2.55);
    keyLight.position.set(3.8, 8.5, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 22.0;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Subtle directional rim/fill (kept low so opposing directional lights never cancel normal-map mortar shadows)
    const rimLight = new THREE.DirectionalLight(0xd8cbb8, 0.72);
    rimLight.position.set(-4.5, 6.0, -6.5);
    scene.add(rimLight);

    const southFillLight = new THREE.DirectionalLight(0xffe4c0, 0.52);
    southFillLight.position.set(4.2, 5.8, 7.5);
    scene.add(southFillLight);

    // Twin Flickering Brazier Point Lights (centered at x = +/-3.65, z = 0.00; flanking column bounce is evaluated in shader)
    const brazierCoords = [
      { pos: [-3.65, 1.08, 0.00], baseIntensity: 4.35, dist: 18.0 },
      { pos: [3.65, 1.08, 0.00], baseIntensity: 4.35, dist: 18.0 }
    ];
    const brazierLights = [];
    for (const cfg of brazierCoords) {
      const pLight = new THREE.PointLight(0xff8e32, cfg.baseIntensity, cfg.dist, 1.40);
      pLight.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      pLight.userData.baseIntensity = cfg.baseIntensity;
      scene.add(pLight);
      brazierLights.push(pLight);
    }

    // Realistic Gaseous GLSL Brazier Flames & Soft Warm Firelight Glow (zero bouncing shapes)
    const brazierFireUniforms = [];
    const brazierGlowSprites = [];

    function createSoftGlowTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
      grad.addColorStop(0.0, 'rgba(255, 226, 155, 0.88)');
      grad.addColorStop(0.18, 'rgba(255, 154, 52, 0.50)');
      grad.addColorStop(0.45, 'rgba(255, 92, 16, 0.18)');
      grad.addColorStop(0.75, 'rgba(210, 48, 4, 0.04)');
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    // Strip the 14 tiny static icosphere spark balls baked above Opt8_Brazier_Flame_Mid (y > 1.26, height < 0.10)
    // while preserving 100% of the sculpted flame tongues (which start at y = 0.59..0.61)
    function stripIcosphereSparksFromFlameGeometry(geometry) {
      if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
      const pos = geometry.attributes.position;
      if (geometry.index) {
        const idx = geometry.index.array;
        for (let i = 0; i < idx.length; i += 3) {
          const i0 = idx[i];
          const i1 = idx[i + 1];
          const i2 = idx[i + 2];
          const y0 = pos.getY(i0);
          const y1 = pos.getY(i1);
          const y2 = pos.getY(i2);
          const minY = Math.min(y0, y1, y2);
          if (minY > 1.25) {
            idx[i] = 0;
            idx[i + 1] = 0;
            idx[i + 2] = 0;
          }
        }
        geometry.index.needsUpdate = true;
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          const y0 = pos.getY(i);
          const y1 = pos.getY(i + 1);
          const y2 = pos.getY(i + 2);
          if (Math.min(y0, y1, y2) > 1.25) {
            pos.setXYZ(i, 0, 0, 0);
            pos.setXYZ(i + 1, 0, 0, 0);
            pos.setXYZ(i + 2, 0, 0, 0);
          }
        }
        pos.needsUpdate = true;
      }
    }

    // =========================================================================
    // Cathedral Room Boundary Clamping (Floor, Ceiling, Side & End Walls)
    // & Solid Cylindrical Column Collision / Circumferential Sliding Solver
    // =========================================================================
    const CATHEDRAL_BOUNDS = {
      minX: -6.65,
      maxX: 6.65,
      minY: 0.34,
      maxY: 8.85,
      minZ: -18.10,
      maxZ: 18.10
    };

    // 12 freestanding columns spread wider across the nave; the 4 columns closest to the chessboard (z = +/-2.20)
    // have been removed to create a grand 13.70m open Atrium around the altar and centered fire braziers
    const CATHEDRAL_COLUMN_ROWS = [
      { z: -16.65, xAbs: 4.25 },
      { z: -11.85, xAbs: 4.25 },
      { z: -6.85,  xAbs: 4.65 },
      { z: 6.85,   xAbs: 4.65 },
      { z: 11.85,  xAbs: 4.25 },
      { z: 16.65,  xAbs: 4.25 }
    ];
    const CATHEDRAL_SOLID_PILLARS = [
      ...CATHEDRAL_COLUMN_ROWS.flatMap(({ z, xAbs }) => [
        { x: -xAbs, z, r: 0.86, maxY: 9.65, isColumn: true },
        { x: xAbs,  z, r: 0.86, maxY: 9.65, isColumn: true }
      ]),
      { x: -3.65, z: 0.00, r: 0.68, maxY: 1.95, isColumn: false },
      { x: 3.65,  z: 0.00, r: 0.68, maxY: 1.95, isColumn: false }
    ];

    function clampPointToCathedralRoom(pt, isTarget = false) {
      const margin = isTarget ? 0.15 : 0.0;
      pt.x = Math.max(CATHEDRAL_BOUNDS.minX - margin, Math.min(CATHEDRAL_BOUNDS.maxX + margin, pt.x));
      pt.z = Math.max(CATHEDRAL_BOUNDS.minZ - margin, Math.min(CATHEDRAL_BOUNDS.maxZ + margin, pt.z));
      // Account for the sloped side-aisle ceiling vault outside x = +/-4.15
      const aisleDrop = Math.max(0, Math.abs(pt.x) - 4.15) * 0.55;
      const localMaxY = Math.min(CATHEDRAL_BOUNDS.maxY, 9.05 - aisleDrop);
      const localMinY = isTarget ? 0.20 : CATHEDRAL_BOUNDS.minY;
      pt.y = Math.max(localMinY, Math.min(localMaxY, pt.y));
    }

    function enforceCathedralBoundsAndSolidColumns(prevPos, curPos, targetPos) {
      clampPointToCathedralRoom(targetPos, true);
      clampPointToCathedralRoom(curPos, false);

      if (isAnimatingMove) {
        if (Math.abs(curPos.x) < 2.48 && Math.abs(curPos.z) < 2.38) {
          curPos.y = Math.max(curPos.y, BOARD_SURFACE_Y + 0.30);
        }
        return;
      }

      const x0 = prevPos ? prevPos.x : curPos.x;
      const z0 = prevPos ? prevPos.z : curPos.z;
      let x1 = curPos.x;
      let z1 = curPos.z;
      const moveDx = x1 - x0;
      const moveDz = z1 - z0;
      const moveLenSq = moveDx * moveDx + moveDz * moveDz;
      const moveLen = Math.sqrt(moveLenSq);
      const isContinuousStep = Boolean(prevPos) && moveLen > 1e-5 && moveLen < 8.0;

      for (const p of CATHEDRAL_SOLID_PILLARS) {
        if (curPos.y > p.maxY) continue;

        let tClosest = 1.0;
        if (isContinuousStep) {
          tClosest = ((p.x - x0) * moveDx + (p.z - z0) * moveDz) / moveLenSq;
          tClosest = Math.max(0.0, Math.min(1.0, tClosest));
        }
        const cxSeg = x0 + moveDx * tClosest;
        const czSeg = z0 + moveDz * tClosest;
        const dSeg = isContinuousStep ? Math.hypot(cxSeg - p.x, czSeg - p.z) : Infinity;
        const dEnd = Math.hypot(x1 - p.x, z1 - p.z);

        if (dSeg < p.r || dEnd < p.r) {
          if (typeof window.__wizardChessTelemetry === 'object' && window.__wizardChessTelemetry && p.isColumn) {
            window.__wizardChessTelemetry.columnDeflections = (window.__wizardChessTelemetry.columnDeflections || 0) + 1;
          }

          if (isContinuousStep) {
            // Smooth tangential circumferential slide around the column
            const startAng = Math.atan2(z0 - p.z, x0 - p.x);
            const endAng = Math.atan2(z1 - p.z, x1 - p.x);
            let deltaAng = endAng - startAng;
            while (deltaAng > Math.PI) deltaAng -= Math.PI * 2;
            while (deltaAng < -Math.PI) deltaAng += Math.PI * 2;

            // Project step onto unit tangent at startAng; if pushing dead-on into column center, bias toward center aisle
            const tanX = -Math.sin(startAng);
            const tanZ = Math.cos(startAng);
            let tangMove = moveDx * tanX + moveDz * tanZ;
            if (Math.abs(tangMove) < moveLen * 0.18) {
              const aisleSign = (p.x >= 0 ? -1 : 1) * Math.sign(moveDz || 1);
              tangMove = (tangMove >= 0 ? 1 : aisleSign || 1) * moveLen * 0.65;
            }
            const arcStep = Math.sign(deltaAng || tangMove || 1) * Math.max(Math.abs(deltaAng), Math.min(Math.PI * 0.35, Math.abs(tangMove) / p.r));
            const newAng = startAng + arcStep;
            x1 = p.x + Math.cos(newAng) * p.r;
            z1 = p.z + Math.sin(newAng) * p.r;
          } else {
            const radX = x1 - p.x;
            const radZ = z1 - p.z;
            const radLen = Math.hypot(radX, radZ);
            if (radLen > 1e-4) {
              x1 = p.x + (radX / radLen) * p.r;
              z1 = p.z + (radZ / radLen) * p.r;
            } else {
              x1 = p.x + (p.x >= 0 ? -p.r : p.r);
              z1 = p.z;
            }
          }
        }
      }

      // Solid Black Marble Altar (4.40m x 4.20m slab + pedestal) & Chessboard collision
      // Prevents the camera from passing down through either the chessboard OR the surrounding black marble altar rim
      const ALTAR_TOP_Y = 0.722;
      const ALTAR_HALF_X = 2.48; // 2.22m black marble slab half-width + 0.26m camera frustum near-clip margin
      const ALTAR_HALF_Z = 2.38; // 2.12m black marble slab half-depth + 0.26m camera frustum near-clip margin
      const BOARD_HALF_XZ = 1.66;
      if (Math.abs(targetPos.x) < 2.36 && Math.abs(targetPos.z) < 2.26) {
        const minTargetY =
          Math.abs(targetPos.x) < 1.56 && Math.abs(targetPos.z) < 1.56
            ? BOARD_SURFACE_Y + 0.05
            : ALTAR_TOP_Y + 0.05;
        if (targetPos.y < minTargetY) {
          targetPos.y = minTargetY;
        }
      }
      if (Math.abs(x1) < ALTAR_HALF_X && Math.abs(z1) < ALTAR_HALF_Z) {
        const isOverChessboard = Math.abs(x1) < BOARD_HALF_XZ && Math.abs(z1) < BOARD_HALF_XZ;
        const solidAltarTopY = isOverChessboard ? (BOARD_SURFACE_Y + 0.25) : (ALTAR_TOP_Y + 0.28); // 1.035m on board, 1.002m on black marble altar
        if (curPos.y < solidAltarTopY) {
          const wasInsideAltarFootprint =
            Boolean(prevPos) &&
            Math.abs(x0) < ALTAR_HALF_X - 0.005 &&
            Math.abs(z0) < ALTAR_HALF_Z - 0.005;
          const wasAboveAltarSlab =
            wasInsideAltarFootprint ||
            (Boolean(prevPos) && prevPos.y >= ALTAR_TOP_Y - 0.04) ||
            curPos.y >= ALTAR_TOP_Y - 0.10;
          if (wasAboveAltarSlab) {
            curPos.y = Math.max(curPos.y, solidAltarTopY);
          } else {
            const penX = ALTAR_HALF_X - Math.abs(x1);
            const penZ = ALTAR_HALF_Z - Math.abs(z1);
            if (penX < penZ) {
              x1 = (x1 >= 0 ? 1 : -1) * ALTAR_HALF_X;
            } else {
              z1 = (z1 >= 0 ? 1 : -1) * ALTAR_HALF_Z;
            }
          }
        }
      }

      // Solid Marble & Obsidian Chess Pieces collision during manual camera movement
      // (Bypassed when isAnimatingMove is true so automated duel/attack camera choreography never gets pinned between statues)
      if (
        !isAnimatingMove &&
        curPos.y < BOARD_SURFACE_Y + 0.85 &&
        typeof boardState === 'object' &&
        Array.isArray(boardState)
      ) {
        const pieceRad = 0.185;
        for (let r = 0; r < 8; r++) {
          const row = boardState[r];
          if (!row) continue;
          for (let c = 0; c < 8; c++) {
            const pc = row[c];
            if (!pc || !pc.mesh || !pc.mesh.parent) continue;
            const px = pc.mesh.position.x;
            const pz = pc.mesh.position.z;
            const pieceH = (typeof PIECE_HEIGHTS === 'object' && PIECE_HEIGHTS[pc.type]) ? PIECE_HEIGHTS[pc.type] : 0.42;
            const pieceTopY = pc.mesh.position.y + pieceH + 0.10;
            if (curPos.y >= pieceTopY) continue;

            let tPiece = 1.0;
            if (isContinuousStep) {
              tPiece = ((px - x0) * moveDx + (pz - z0) * moveDz) / moveLenSq;
              tPiece = Math.max(0.0, Math.min(1.0, tPiece));
            }
            const cxP = x0 + moveDx * tPiece;
            const czP = z0 + moveDz * tPiece;
            const dSegP = isContinuousStep ? Math.hypot(cxP - px, czP - pz) : Infinity;
            const dEndP = Math.hypot(x1 - px, z1 - pz);

            if (dSegP < pieceRad || dEndP < pieceRad) {
              if (
                prevPos &&
                prevPos.y >= pieceTopY - 0.08 &&
                Math.hypot(x0 - px, z0 - pz) < pieceRad * 0.85
              ) {
                curPos.y = Math.max(curPos.y, pieceTopY);
              } else {
                const radX = x1 - px;
                const radZ = z1 - pz;
                const radLen = Math.hypot(radX, radZ);
                if (radLen > 1e-4) {
                  x1 = px + (radX / radLen) * pieceRad;
                  z1 = pz + (radZ / radLen) * pieceRad;
                } else {
                  x1 = px + pieceRad;
                }
              }
            }
          }
        }
      }

      curPos.x = x1;
      curPos.z = z1;
      clampPointToCathedralRoom(curPos, false);

      // Update minimum column clearance telemetry across all 12 freestanding columns
      if (typeof window.__wizardChessTelemetry === 'object' && window.__wizardChessTelemetry) {
        let minClear = Infinity;
        for (const p of CATHEDRAL_SOLID_PILLARS) {
          if (!p.isColumn) continue;
          const d = Math.hypot(curPos.x - p.x, curPos.z - p.z);
          if (d < minClear) minClear = d;
        }
        window.__wizardChessTelemetry.lastColumnClearance = Number(minClear.toFixed(3));
        if (
          window.__wizardChessTelemetry.minColumnClearance === undefined ||
          minClear < window.__wizardChessTelemetry.minColumnClearance
        ) {
          window.__wizardChessTelemetry.minColumnClearance = Number(minClear.toFixed(3));
        }
      }
    }

    function createSculptedFlameTongueShader(cfg) {
      const uniforms = {
        uTime: { value: 0 },
        uZMin: { value: cfg.zMin },
        uZMax: { value: cfg.zMax },
        uLayerSeed: { value: cfg.layerSeed },
        uStrength: { value: cfg.strength },
        uOpacity: { value: cfg.opacity },
        uBaseColor: { value: new THREE.Color(...cfg.baseColor) },
        uMidColor: { value: new THREE.Color(...cfg.midColor) },
        uTipColor: { value: new THREE.Color(...cfg.tipColor) }
      };
      brazierFireUniforms.push(uniforms);

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          uniform float uTime;
          uniform float uZMin;
          uniform float uZMax;
          uniform float uLayerSeed;
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          varying vec3 vWorldNormal;
          varying float vHeightNorm;

          void main() {
            vec3 pos = position;
            float h = clamp((pos.y - uZMin) / max(0.01, uZMax - uZMin), 0.0, 1.0);
            vHeightNorm = h;

            // Each brazier is centered at X = +/- 3.65, Z = 0.65 in local mesh space (world Z = 0.00)
            vec2 bCenter = vec2(sign(pos.x) * 3.65, 0.65);
            vec2 relXZ = vec2(pos.x, pos.z) - bCenter;

            // Distinct phase per sculpted tongue & fire layer so all 27 tongues dance independently
            float tonguePhase = relXZ.x * 14.0 + relXZ.y * 12.0 + uLayerSeed * 1.9;
            float sway = pow(h, 1.05);

            // Multi-frequency upward-propagating lateral flame wave (pinned at h = 0 in the logs)
            float waveX = sin(pos.y * 4.6 - uTime * 6.4 + tonguePhase) * 0.088
                        + cos(pos.y * 8.2 - uTime * 9.8 + tonguePhase * 1.35) * 0.048;
            float waveZ = cos(pos.y * 4.3 - uTime * 5.9 + tonguePhase * 1.15) * 0.088
                        + sin(pos.y * 7.8 - uTime * 9.1 + tonguePhase * 0.85) * 0.048;

            // Swirling thermal vortex twist + radial breathing around each brazier bowl
            float twistAngle = sin(uTime * 4.2 + pos.y * 4.5 + uLayerSeed) * 0.30 * sway;
            float cA = cos(twistAngle);
            float sA = sin(twistAngle);
            vec2 twistedXZ = vec2(relXZ.x * cA - relXZ.y * sA, relXZ.x * sA + relXZ.y * cA);
            float radialPulse = 1.0 + sin(uTime * 5.2 - h * 4.0 + tonguePhase) * 0.14 * sway;

            pos.x = bCenter.x + twistedXZ.x * radialPulse + waveX * sway;
            pos.z = bCenter.y + twistedXZ.y * radialPulse + waveZ * sway;

            // Active vertical flame-tongue licking (base h = 0 stays strictly anchored at uZMin)
            float lickStretch = 1.0 + (
              sin(uTime * 5.8 + tonguePhase * 1.3) * 0.22 +
              cos(uTime * 9.2 - tonguePhase * 0.9) * 0.12
            ) * smoothstep(0.05, 0.85, h);
            pos.y = uZMin + (pos.y - uZMin) * lickStretch;

            vLocalPos = pos;
            vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
            vWorldPos = worldPosition.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uZMin;
          uniform float uZMax;
          uniform float uLayerSeed;
          uniform float uStrength;
          uniform float uOpacity;
          uniform vec3 uBaseColor;
          uniform vec3 uMidColor;
          uniform vec3 uTipColor;
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          varying vec3 vWorldNormal;
          varying float vHeightNorm;

          float hash3(vec3 p) {
            p = fract(p * vec3(443.897, 441.423, 437.195));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          float noise3(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x),
                f.y
              ),
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x),
                f.y
              ),
              f.z
            );
          }

          void main() {
            float h = clamp(vHeightNorm, 0.0, 1.0);
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 N = normalize(vWorldNormal);

            // Real-time port of Cycles LayerWeight.Facing^2.4 gaseous feathering
            float facing = clamp(abs(dot(N, V)), 0.0, 1.0);
            float powFacing = pow(facing, 2.25);

            // Fast upward-convecting 3D flame turbulence that actively carves the flame tips
            float n1 = noise3(vec3(vLocalPos.x * 5.4, vLocalPos.y * 4.8 - uTime * 6.8, vLocalPos.z * 5.4 + uLayerSeed));
            float n2 = noise3(vec3(vLocalPos.x * 10.2 + 1.9, vLocalPos.y * 8.5 - uTime * 10.5, vLocalPos.z * 10.2 - uLayerSeed));
            float shimmer = mix(n1, n2, 0.45);

            // Dynamic tip erosion so flame tongues visibly lick up and recede
            float erodedH = clamp(h + (shimmer - 0.48) * 0.42 * smoothstep(0.08, 0.85, h), 0.0, 1.0);

            // Combine eroded height and (1.0 - facing) so grazing edges shift toward fiery orange-crimson
            float heatCoord = clamp(erodedH + (1.0 - facing) * 0.36 + (shimmer - 0.5) * 0.22, 0.0, 1.0);
            vec3 col = mix(uBaseColor, uMidColor, smoothstep(0.0, 0.45, heatCoord));
            col = mix(col, uTipColor, smoothstep(0.45, 0.90, heatCoord));

            float zAlpha = mix(0.96, 0.72, smoothstep(0.0, 0.68, erodedH)) * (1.0 - smoothstep(0.64, 0.98, erodedH));
            float baseSoft = smoothstep(0.0, 0.06, h);
            float flickerPulse = 0.76 + 0.48 * shimmer;
            float alpha = clamp(zAlpha * baseSoft * powFacing * uOpacity * flickerPulse, 0.0, 1.0);
            if (alpha < 0.004) discard;

            gl_FragColor = vec4(col * uStrength, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
    }

    function createCharredEmberLogsShader() {
      const uniforms = {
        uTime: { value: 0 }
      };
      brazierFireUniforms.push(uniforms);

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 vLocalPos;
          varying vec3 vWorldNormal;
          void main() {
            vLocalPos = position;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vLocalPos;
          varying vec3 vWorldNormal;

          float hash3(vec3 p) {
            p = fract(p * vec3(443.897, 441.423, 437.195));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          float noise3(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x),
                f.y
              ),
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x),
                f.y
              ),
              f.z
            );
          }

          void main() {
            // Dark charred timber bark (#0B0807) fissured with glowing incandescent 2200K orange cracks & glowing coal bed base
            float nCrack = noise3(vLocalPos * 18.0);
            float nFine = noise3(vLocalPos * 38.0 + vec3(0.0, uTime * 0.25, 0.0));
            float pulse = 0.88 + 0.12 * sin(uTime * 2.3 + vLocalPos.x * 4.0 + vLocalPos.z * 4.0);

            // Lower coal cone (y < 0.59) vs upper charred logs (y >= 0.59)
            float isCoalBed = 1.0 - smoothstep(0.56, 0.61, vLocalPos.y);
            float crackMask = smoothstep(0.68, 0.88, nCrack * 0.7 + nFine * 0.3);
            float underGlow = clamp(-vWorldNormal.y * 0.45 + 0.35, 0.0, 1.0) * smoothstep(0.72, 0.56, vLocalPos.y);

            vec3 charBark = vec3(0.035, 0.025, 0.020);
            vec3 emberOrange = vec3(1.0, 0.36, 0.04) * 1.45 * pulse;
            vec3 hotCoal = vec3(1.0, 0.58, 0.12) * 1.65 * pulse;

            float emberWeight = clamp(isCoalBed * (0.45 + 0.55 * nFine) + crackMask * 0.85 + underGlow * 0.45, 0.0, 1.0);
            vec3 col = mix(charBark, emberOrange, emberWeight);
            col = mix(col, hotCoal, smoothstep(0.72, 0.96, emberWeight));

            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
    }

    function createBrazierWarmGlowHalos() {
      const glowTex = createSoftGlowTexture();
      const brazierCenters = [
        { x: -3.65, y: 0.56, z: 0.00, seed: 1.3 },
        { x: 3.65, y: 0.56, z: 0.00, seed: 5.8 }
      ];

      for (const b of brazierCenters) {
        // Layer 1: Inner warm hearth core glow halo centered in the flame body
        const coreGlowMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffb866,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const coreSprite = new THREE.Sprite(coreGlowMat);
        coreSprite.position.set(b.x, b.y + 0.28, b.z);
        coreSprite.scale.set(1.15, 1.25, 1.0);
        coreSprite.userData = { baseOpacity: 0.42, seed: b.seed };
        scene.add(coreSprite);
        brazierGlowSprites.push(coreSprite);

        // Layer 2: Wide, soft atmospheric warm glow halo bathing the surrounding air & ironwork
        const haloGlowMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xff8524,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const haloSprite = new THREE.Sprite(haloGlowMat);
        haloSprite.position.set(b.x, b.y + 0.38, b.z);
        haloSprite.scale.set(2.45, 2.30, 1.0);
        haloSprite.userData = { baseOpacity: 0.28, seed: b.seed + 2.1 };
        scene.add(haloSprite);
        brazierGlowSprites.push(haloSprite);
      }
    }

    createBrazierWarmGlowHalos();

    // Consolidated Window Point Lights (4 side-aisle + 2 end-wall lights instead of 22 separate PointLights;
    // fine local window & column raking relief is evaluated analytically in applyCathedralStoneRealismShader)
    for (const wz of [-8.8, 8.2]) {
      for (const sideSign of [-1, 1]) {
        const winLight = new THREE.PointLight(0x90beff, 4.2, 16.5, 1.35);
        winLight.position.set(sideSign * 5.3, 4.1, wz);
        scene.add(winLight);
      }
    }
    const northWinLight = new THREE.PointLight(0x9bc4ff, 6.4, 20.0, 1.30);
    northWinLight.position.set(0, 5.2, -18.2);
    scene.add(northWinLight);

    const southWinLight = new THREE.PointLight(0xffb85c, 6.4, 20.0, 1.30);
    southWinLight.position.set(0, 5.2, 18.2);
    scene.add(southWinLight);

    // Impact Flash Light (kept visible=true with intensity=0 when idle so Three.js never recompiles shaders mid-attack!)
    const impactFlashLight = new THREE.PointLight(0xffb74d, 0, 6.0, 1.5);
    impactFlashLight.visible = true;
    scene.add(impactFlashLight);

    // =========================================================================
    // Materials for White & Black Sculpted Stone Chess Pieces
    // =========================================================================
    const whitePieceMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd0,
      roughness: 0.34,
      metalness: 0.06
    });

    const blackPieceMat = new THREE.MeshStandardMaterial({
      color: 0x222630,
      roughness: 0.28,
      metalness: 0.24
    });

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.26,
      metalness: 0.86
    });

    const forgedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      roughness: 0.20,
      metalness: 0.88,
      emissive: 0x222832,
      emissiveIntensity: 0.25
    });

    // =========================================================================
    // Asset Loading (Cathedral GLB + 12 Rigged Piece GLBs)
    // =========================================================================
    const gltfLoader = new GLTFLoader();
    const pieceTemplates = {};
    const activeMixers = [];
    const shatterDebris = [];
    const clock = new THREE.Clock();

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);
    const squareHighlightsGroup = new THREE.Group();
    scene.add(squareHighlightsGroup);
    const boardSquareMeshes = [];
    const epicFinisherState = {
      active: false,
      phase: 'idle',
      defeatedColor: null
    };

    const BOARD_THEME_CONFIGS = {
      obsidian: {
        rarity: 'common',
        decorLevel: 0,
        lightColor: 0xdcd3c2,
        lightRoughness: 0.38,
        lightMetalness: 0.06,
        darkColor: 0x14171f,
        darkRoughness: 0.28,
        darkMetalness: 0.18,
        borderColor: 0xd4af37,
        borderEmissive: 0x000000,
        borderEmissiveIntensity: 0,
        borderRoughness: 0.26,
        borderMetalness: 0.86,
        accentColor: 0xd4af37,
        selectColor: 0xf5d76e,
        captureColor: 0xe63946,
        moveDotColor: 0x4ea8de,
        flashColor: 0xffb74d,
        sparkColor: null
      },
      emerald_sanctum: {
        rarity: 'rare',
        decorLevel: 1,
        lightColor: 0xd9e5dc,
        lightRoughness: 0.34,
        lightMetalness: 0.10,
        darkColor: 0x0d332a,
        darkRoughness: 0.24,
        darkMetalness: 0.26,
        borderColor: 0x10b981,
        borderEmissive: 0x065f46,
        borderEmissiveIntensity: 0.22,
        borderRoughness: 0.22,
        borderMetalness: 0.84,
        accentColor: 0x34d399,
        selectColor: 0x2ecc71,
        captureColor: 0xf59e0b,
        moveDotColor: 0x34d399,
        flashColor: 0x34d399,
        sparkColor: 0x2ecc71
      },
      amethyst_void: {
        rarity: 'epic',
        decorLevel: 2,
        lightColor: 0xdad2ea,
        lightRoughness: 0.32,
        lightMetalness: 0.12,
        darkColor: 0x23103d,
        darkRoughness: 0.22,
        darkMetalness: 0.30,
        borderColor: 0xa855f7,
        borderEmissive: 0x6b21a8,
        borderEmissiveIntensity: 0.30,
        borderRoughness: 0.20,
        borderMetalness: 0.88,
        accentColor: 0xc084fc,
        selectColor: 0xc084fc,
        captureColor: 0xf43f5e,
        moveDotColor: 0xa855f7,
        flashColor: 0xc084fc,
        sparkColor: 0xa855f7
      },
      desert_sandstone: {
        rarity: 'legendary',
        decorLevel: 3,
        lightColor: 0xeeddbe,
        lightRoughness: 0.36,
        lightMetalness: 0.08,
        darkColor: 0x452611,
        darkRoughness: 0.28,
        darkMetalness: 0.24,
        borderColor: 0xf59e0b,
        borderEmissive: 0xb45309,
        borderEmissiveIntensity: 0.32,
        borderRoughness: 0.18,
        borderMetalness: 0.90,
        accentColor: 0xfbbf24,
        selectColor: 0xfbbf24,
        captureColor: 0xef4444,
        moveDotColor: 0xf59e0b,
        flashColor: 0xf59e0b,
        sparkColor: 0xfbbf24
      },
      sovereign_crown: {
        rarity: 'mythic',
        decorLevel: 4,
        lightColor: 0xf2ead7,
        lightRoughness: 0.26,
        lightMetalness: 0.16,
        darkColor: 0x0b0e18,
        darkRoughness: 0.18,
        darkMetalness: 0.38,
        borderColor: 0xffd166,
        borderEmissive: 0xd97706,
        borderEmissiveIntensity: 0.38,
        borderRoughness: 0.14,
        borderMetalness: 0.94,
        accentColor: 0xffe082,
        selectColor: 0xffd166,
        captureColor: 0xff4d6d,
        moveDotColor: 0xfde047,
        flashColor: 0xffe082,
        sparkColor: 0xffd166
      }
    };
    let activeBoardThemeId = 'obsidian';
    let boardLightSqMat = null;
    let boardDarkSqMat = null;
    const boardBorderMat = goldTrimMat.clone();
    const boardDecorGroup = new THREE.Group();
    boardGroup.add(boardDecorGroup);
    const boardThemeAnimatables = [];
    const boardAmbientSparks = [];
    let boardAmbientSparkAccum = 0;

    let activeCaptureFx = 'classic_stone';
    let activeRoyalAura = 'none';
    let activePedestalStyle = 'obsidian_altar';
    let activeMoveHighlightStyle = 'classic_ring';
    let activeMoveTrail = 'classic_none';

    const CAPTURE_FX_SPARKS = {
      classic_stone: null,
      ember_vortex: 0xf97316,
      arcane_nova: 0x38bdf8,
      celestial_shatter: 0xfde047
    };

    const MOVE_TRAIL_CONFIGS = {
      classic_none: null,
      ember_sparks: { color: 0xfb923c, accent: 0xfef08a, rate: 0.030, size: 0.022, speed: 0.42 },
      frost_arcane_sparks: { color: 0x38bdf8, accent: 0xe0f2fe, rate: 0.028, size: 0.023, speed: 0.46 },
      lightning_gold_sparks: { color: 0xfde047, accent: 0xffffff, rate: 0.024, size: 0.026, speed: 0.56 },
      void_starlight_sparks: { color: 0xe879f9, accent: 0xc084fc, rate: 0.022, size: 0.028, speed: 0.62 }
    };

    const PEDESTAL_TRIM_COLORS = {
      obsidian_altar: 0xd4af37,
      gilded_marble_plinth: 0xfde047,
      celestial_bronze_base: 0xfb923c,
      imperial_ivory_altar: 0xe2e8f0
    };

    const MOVE_HIGHLIGHT_PALETTES = {
      classic_ring: null,
      prism_beacon: { selectColor: 0x22d3ee, moveDotColor: 0x34d399, captureColor: 0xf43f5e },
      crimson_tactical: { selectColor: 0xfbbf24, moveDotColor: 0xf43f5e, captureColor: 0xef4444 },
      celestial_glyph: { selectColor: 0xfef08a, moveDotColor: 0xf59e0b, captureColor: 0xff4d6d }
    };

    const ROYAL_AURA_COLORS = {
      none: null,
      golden_halo: 0xf5d76e,
      void_crown_aura: 0xc084fc,
      solar_sovereign: 0xfde047
    };

    const kingAuraGeo = new THREE.RingGeometry(0.145, 0.195, 36);
    kingAuraGeo.rotateX(-Math.PI / 2);
    const whiteKingAuraMat = new THREE.MeshBasicMaterial({
      color: 0xf5d76e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    const blackKingAuraMat = new THREE.MeshBasicMaterial({
      color: 0xf5d76e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    const whiteKingAuraMesh = new THREE.Mesh(kingAuraGeo, whiteKingAuraMat);
    const blackKingAuraMesh = new THREE.Mesh(kingAuraGeo, blackKingAuraMat);
    whiteKingAuraMesh.visible = false;
    blackKingAuraMesh.visible = false;
    scene.add(whiteKingAuraMesh);
    scene.add(blackKingAuraMesh);

    function updateKingAuraMeshes() {
      const auraCol = ROYAL_AURA_COLORS[activeRoyalAura] || null;
      if (!auraCol) {
        whiteKingAuraMesh.visible = false;
        blackKingAuraMesh.visible = false;
        return;
      }
      const isSolar = activeRoyalAura === 'solar_sovereign';
      const auraScale = isSolar ? 1.18 : 1.0;
      const auraOpacity = isSolar ? 0.9 : 0.72;
      whiteKingAuraMat.color.setHex(auraCol);
      blackKingAuraMat.color.setHex(auraCol);
      whiteKingAuraMat.opacity = auraOpacity;
      blackKingAuraMat.opacity = auraOpacity;
      whiteKingAuraMesh.scale.set(auraScale, 1, auraScale);
      blackKingAuraMesh.scale.set(auraScale, 1, auraScale);
      let foundW = false;
      let foundB = false;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p && p.type === 'king' && !gameOver) {
            const pos = boardToWorld(r, c);
            if (p.color === 'w') {
              whiteKingAuraMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.008, pos.z);
              whiteKingAuraMesh.visible = true;
              foundW = true;
            } else {
              blackKingAuraMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.008, pos.z);
              blackKingAuraMesh.visible = true;
              foundB = true;
            }
          }
        }
      }
      if (!foundW) whiteKingAuraMesh.visible = false;
      if (!foundB) blackKingAuraMesh.visible = false;
    }

    function disposeObjectTree(root) {
      if (!root) return;
      root.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m?.dispose?.());
          } else if (typeof obj.material.dispose === 'function') {
            obj.material.dispose();
          }
        }
      });
    }

    function clearBoardAmbientSparks() {
      for (let i = boardAmbientSparks.length - 1; i >= 0; i--) {
        scene.remove(boardAmbientSparks[i].mesh);
      }
      boardAmbientSparks.length = 0;
    }

    function rebuildBoardDecor(cfg) {
      while (boardDecorGroup.children.length > 0) {
        const child = boardDecorGroup.children[0];
        boardDecorGroup.remove(child);
        disposeObjectTree(child);
      }
      boardThemeAnimatables.length = 0;
      clearBoardAmbientSparks();

      // Keep default 'obsidian' 100% original and untouched
      if (!cfg || cfg.decorLevel <= 0) return;

      const halfB = 4.0 * BOARD_SQ_SIZE;
      const cornerOffset = halfB + 0.175;
      const corners = [
        [-cornerOffset, -cornerOffset],
        [cornerOffset, -cornerOffset],
        [-cornerOffset, cornerOffset],
        [cornerOffset, cornerOffset]
      ];

      const stoneMat = new THREE.MeshStandardMaterial({
        color: cfg.darkColor,
        roughness: cfg.darkRoughness,
        metalness: cfg.darkMetalness + 0.12
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: cfg.borderColor,
        emissive: cfg.borderEmissive,
        emissiveIntensity: cfg.borderEmissiveIntensity * 0.75,
        roughness: cfg.borderRoughness,
        metalness: cfg.borderMetalness
      });
      const crystalMat = new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 0.55 + cfg.decorLevel * 0.15,
        roughness: 0.15,
        metalness: 0.35
      });

      // Glowing outer rune inlay rails for Epic+ (level >= 2)
      if (cfg.decorLevel >= 2) {
        const railGeoH = new THREE.BoxGeometry(halfB * 2 + 0.14, 0.010, 0.014);
        const railGeoV = new THREE.BoxGeometry(0.014, 0.010, halfB * 2 + 0.14);
        const railMat = new THREE.MeshBasicMaterial({
          color: cfg.accentColor,
          transparent: true,
          opacity: 0.36 + cfg.decorLevel * 0.08
        });
        for (const s of [-1, 1]) {
          const rh = new THREE.Mesh(railGeoH, railMat);
          rh.position.set(0, BOARD_SURFACE_Y - 0.010, s * (halfB + 0.085));
          boardDecorGroup.add(rh);
          const rv = new THREE.Mesh(railGeoV, railMat);
          rv.position.set(s * (halfB + 0.085), BOARD_SURFACE_Y - 0.010, 0);
          boardDecorGroup.add(rv);
        }
      }

      // Outer Sculpted Corner Ornaments escalating with rarity/price
      const plinthGeo = new THREE.CylinderGeometry(0.068, 0.088, 0.055 + cfg.decorLevel * 0.025, 6);
      const collarGeo = new THREE.TorusGeometry(0.074, 0.011, 8, 20);
      collarGeo.rotateX(Math.PI / 2);
      const gemGeo = new THREE.OctahedronGeometry(0.042 + cfg.decorLevel * 0.009, 0);
      const haloGeo = cfg.decorLevel >= 3 ? new THREE.TorusGeometry(0.072, 0.007, 8, 24) : null;
      const spireGeo = cfg.decorLevel >= 3 ? new THREE.CylinderGeometry(0.018, 0.042, 0.12 + cfg.decorLevel * 0.03, 6) : null;

      corners.forEach(([cx, cz], idx) => {
        const cornerRoot = new THREE.Group();
        cornerRoot.position.set(cx, BOARD_SURFACE_Y - 0.01, cz);

        const plinth = new THREE.Mesh(plinthGeo, stoneMat);
        plinth.position.y = (0.055 + cfg.decorLevel * 0.025) * 0.5 - 0.02;
        plinth.receiveShadow = true;
        cornerRoot.add(plinth);

        const collar = new THREE.Mesh(collarGeo, trimMat);
        collar.position.y = 0.028 + cfg.decorLevel * 0.016;
        cornerRoot.add(collar);

        if (spireGeo) {
          const spire = new THREE.Mesh(spireGeo, trimMat);
          spire.position.y = 0.07 + cfg.decorLevel * 0.02;
          cornerRoot.add(spire);
        }

        const gemBaseY = cfg.decorLevel >= 3 ? 0.21 + cfg.decorLevel * 0.035 : 0.12 + cfg.decorLevel * 0.025;
        const gem = new THREE.Mesh(gemGeo, crystalMat);
        gem.position.y = gemBaseY;
        cornerRoot.add(gem);
        boardThemeAnimatables.push({
          mesh: gem,
          baseY: gemBaseY,
          bobAmp: 0.014 + cfg.decorLevel * 0.004,
          rotSpeed: 0.8 + cfg.decorLevel * 0.35,
          phase: idx * 1.57,
          spinX: false
        });

        if (haloGeo) {
          const halo = new THREE.Mesh(haloGeo, trimMat);
          halo.position.y = gemBaseY;
          halo.rotation.x = Math.PI * 0.35;
          cornerRoot.add(halo);
          boardThemeAnimatables.push({
            mesh: halo,
            baseY: gemBaseY,
            bobAmp: 0.010,
            rotSpeed: -(1.1 + cfg.decorLevel * 0.4),
            phase: idx * 1.57,
            spinX: true
          });
        }

        if (cfg.decorLevel >= 4) {
          // Mythic Sovereign Crown: secondary orbiting jewel ring
          const crownRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.098, 0.007, 8, 28),
            crystalMat
          );
          crownRing.position.y = gemBaseY + 0.02;
          crownRing.rotation.z = Math.PI * 0.25;
          cornerRoot.add(crownRing);
          boardThemeAnimatables.push({
            mesh: crownRing,
            baseY: gemBaseY + 0.02,
            bobAmp: 0.012,
            rotSpeed: 1.8,
            phase: idx * 0.85,
            spinX: true
          });
        }

        boardDecorGroup.add(cornerRoot);
      });
    }

    function applyBoardBorderAppearance() {
      const cfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
      const pedCol = PEDESTAL_TRIM_COLORS[activePedestalStyle];
      // If user equipped a non-obsidian board, prioritize its theme border; blend pedestal override cleanly
      const targetColor =
        activePedestalStyle !== 'obsidian_altar' && pedCol
          ? pedCol
          : cfg.borderColor;
      boardBorderMat.color.setHex(targetColor);
      boardBorderMat.emissive.setHex(cfg.borderEmissive || 0x000000);
      boardBorderMat.emissiveIntensity = cfg.borderEmissiveIntensity || 0;
      boardBorderMat.roughness = cfg.borderRoughness ?? 0.26;
      boardBorderMat.metalness = cfg.borderMetalness ?? 0.86;
    }

    function setCaptureFx(fxId) {
      activeCaptureFx = fxId in CAPTURE_FX_SPARKS ? fxId : 'classic_stone';
      return activeCaptureFx;
    }

    function setRoyalAura(auraId) {
      activeRoyalAura = auraId in ROYAL_AURA_COLORS ? auraId : 'none';
      updateKingAuraMeshes();
      return activeRoyalAura;
    }

    function setPedestalStyle(styleId) {
      activePedestalStyle = styleId in PEDESTAL_TRIM_COLORS ? styleId : 'obsidian_altar';
      applyBoardBorderAppearance();
      return activePedestalStyle;
    }

    function setMoveHighlightStyle(styleId) {
      activeMoveHighlightStyle =
        styleId in MOVE_HIGHLIGHT_PALETTES ? styleId : 'classic_ring';
      if (selectedSquare && Array.isArray(validMoves) && validMoves.length > 0) {
        showSquareHighlights(selectedSquare.r, selectedSquare.c, validMoves);
      }
      return activeMoveHighlightStyle;
    }

    function setMoveTrailStyle(styleId) {
      activeMoveTrail = styleId in MOVE_TRAIL_CONFIGS ? styleId : 'classic_none';
      return activeMoveTrail;
    }

    function setBoardTheme(themeId, options = {}) {
      const cfg = BOARD_THEME_CONFIGS[themeId] || BOARD_THEME_CONFIGS.obsidian;
      const prevThemeId = activeBoardThemeId;
      activeBoardThemeId = BOARD_THEME_CONFIGS[themeId] ? themeId : 'obsidian';
      if (boardLightSqMat) {
        boardLightSqMat.color.setHex(cfg.lightColor);
        boardLightSqMat.roughness = cfg.lightRoughness;
        boardLightSqMat.metalness = cfg.lightMetalness;
      }
      if (boardDarkSqMat) {
        boardDarkSqMat.color.setHex(cfg.darkColor);
        boardDarkSqMat.roughness = cfg.darkRoughness;
        boardDarkSqMat.metalness = cfg.darkMetalness;
      }
      if (impactFlashLight) {
        impactFlashLight.color.setHex(cfg.flashColor);
      }
      applyBoardBorderAppearance();
      rebuildBoardDecor(cfg);
      if (selectedSquare && Array.isArray(validMoves) && validMoves.length > 0) {
        showSquareHighlights(selectedSquare.r, selectedSquare.c, validMoves);
      }
      if (options?.playSound && activeBoardThemeId !== 'obsidian' && (prevThemeId !== activeBoardThemeId || options?.forceSound)) {
        soundService.playBoardActivate(cfg.rarity);
      }
      return activeBoardThemeId;
    }

    function buildChessBoardGrid() {
      const tileH = 0.036;
      const sqGeo = new THREE.BoxGeometry(BOARD_SQ_SIZE * 0.985, tileH, BOARD_SQ_SIZE * 0.985);
      const cfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
      boardLightSqMat = new THREE.MeshStandardMaterial({
        color: cfg.lightColor,
        roughness: cfg.lightRoughness,
        metalness: cfg.lightMetalness
      });
      boardDarkSqMat = new THREE.MeshStandardMaterial({
        color: cfg.darkColor,
        roughness: cfg.darkRoughness,
        metalness: cfg.darkMetalness
      });

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const isLight = (r + c) % 2 === 0;
          const sqMesh = new THREE.Mesh(sqGeo, isLight ? boardLightSqMat : boardDarkSqMat);
          const pos = boardToWorld(r, c);
          sqMesh.position.set(pos.x, BOARD_SURFACE_Y - tileH * 0.5, pos.z);
          sqMesh.receiveShadow = true;
          sqMesh.userData = {
            r,
            c,
            isSquare: true,
            origX: pos.x,
            origY: BOARD_SURFACE_Y - tileH * 0.5,
            origZ: pos.z
          };
          boardGroup.add(sqMesh);
          boardSquareMeshes.push(sqMesh);
        }
      }

      // Sculpted Border Frame around the 8x8 tiles on top of the Obsidian Altar (uses boardBorderMat so piece gold stays pure)
      const halfB = 4.0 * BOARD_SQ_SIZE;
      const rimW = 0.06;
      const rimH = 0.042;
      const horizGeo = new THREE.BoxGeometry(halfB * 2 + rimW * 2, rimH, rimW);
      const vertGeo = new THREE.BoxGeometry(rimW, rimH, halfB * 2);
      for (const s of [-1, 1]) {
        const hBar = new THREE.Mesh(horizGeo, boardBorderMat);
        hBar.position.set(0, BOARD_SURFACE_Y - rimH * 0.45, s * (halfB + rimW * 0.5));
        hBar.receiveShadow = true;
        boardGroup.add(hBar);

        const vBar = new THREE.Mesh(vertGeo, boardBorderMat);
        vBar.position.set(s * (halfB + rimW * 0.5), BOARD_SURFACE_Y - rimH * 0.45, 0);
        vBar.receiveShadow = true;
        boardGroup.add(vBar);
      }
      applyBoardBorderAppearance();
      rebuildBoardDecor(cfg);
    }

    buildChessBoardGrid();

    // =========================================================================
    // Native Baked Wall/Column Stone (Original Ashlar) & Floor Stone (Abbey Flagstone)
    // =========================================================================
    const WALL_STONE_LOOKS = [
      {
        name: 'Original Ashlar',
        fullName: 'Original Ashlar',
        useOriginalBaked: true,
        roughness: 0.78,
        normalScale: 1.18,
        colNormalScale: 1.06
      }
    ];

    const FLOOR_STONE_LOOKS = [
      {
        name: 'Abbey Flagstone',
        fullName: 'Abbey Flagstone',
        useOriginalBaked: true,
        roughness: 0.80,
        metalness: 0.02,
        normalScale: 1.18
      }
    ];

    let currentWallStoneLookIdx = 0;
    let currentFloorStoneLookIdx = 0;
    const cathedralWallMats = [];
    const cathedralColumnMats = [];
    const cathedralFloorMats = [];

    // Precomputed 128x128 tileable micro-chisel grain DataTexture (replaces 32 per-pixel 3D hashes every frame)
    const stoneMicroGrainTex = (() => {
      const size = 128;
      const data = new Uint8Array(size * size * 4);
      const fract = (v) => v - Math.floor(v);
      const hash2 = (x, y, s) => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453);
      const smoothNoise = (u, v, period, seed) => {
        const gx = u * period;
        const gy = v * period;
        const x0 = Math.floor(gx) % period;
        const y0 = Math.floor(gy) % period;
        const x1 = (x0 + 1) % period;
        const y1 = (y0 + 1) % period;
        const fx = gx - Math.floor(gx);
        const fy = gy - Math.floor(gy);
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const n00 = hash2(x0, y0, seed);
        const n10 = hash2(x1, y0, seed);
        const n01 = hash2(x0, y1, seed);
        const n11 = hash2(x1, y1, seed);
        return (n00 + (n10 - n00) * sx) * (1 - sy) + (n01 + (n11 - n01) * sx) * sy;
      };
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size;
          const mG1 = smoothNoise(u, v, 24, 1.7);
          const mG2 = smoothNoise(u, v, 64, 7.3);
          const idx = (y * size + x) * 4;
          data[idx] = Math.max(0, Math.min(255, Math.round(mG1 * 255)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(mG2 * 255)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round((0.5 + (mG1 - mG2) * 0.7) * 255)));
          data[idx + 3] = 255;
        }
      }
      const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    })();

    // =========================================================================
    // Realism Stone Shader Enhancement (inspired by 0beqz/realism-effects HBAO/HBIL
    // & gkjohnson/three-gpu-pathtracer Cavity Micro-Occlusion + Specular Occlusion)
    // =========================================================================
    function applyCathedralStoneRealismShader(mat, isFloor = false) {
      if (!mat || mat.userData.hasRealismStoneShader) return;
      mat.userData.hasRealismStoneShader = true;
      mat.customProgramCacheKey = () => (isFloor ? 'cathedral-floor-realism-v3' : 'cathedral-stone-realism-v3');

      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uCavityStrength = { value: isFloor ? 0.58 : 0.72 };
        shader.uniforms.uMicroDetailStrength = { value: isFloor ? 0.14 : 0.18 };
        shader.uniforms.uFireBounceStrength = { value: isFloor ? 0.16 : 0.24 };
        shader.uniforms.uMicroGrainMap = { value: stoneMicroGrainTex };

        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `#include <common>
          varying vec3 vStoneWorldPos;`
        );
        shader.vertexShader = shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vStoneWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
          varying vec3 vStoneWorldPos;
          uniform float uCavityStrength;
          uniform float uMicroDetailStrength;
          uniform float uFireBounceStrength;
          uniform sampler2D uMicroGrainMap;`
        );

        // Extract normal-map slope magnitude for Mortar/Crevice Cavity AO & Specular Micro-Occlusion,
        // plus precomputed tileable micro-chisel grain lookup (zero per-pixel 3D hash loops!).
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `float stoneCavityAO = 1.0;
          #include <normal_fragment_maps>
          #ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 rawNrmXY = texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0;
            float slopeSq = dot(rawNrmXY, rawNrmXY);
            stoneCavityAO = clamp(1.0 - slopeSq * uCavityStrength, 0.36, 1.0);
          #endif
          vec2 microUv = (vStoneWorldPos.xz + vStoneWorldPos.xy * 0.618) * 0.85;
          vec3 mgSample = texture2D(uMicroGrainMap, microUv).rgb - 0.5;
          float mG1 = mgSample.r;
          float mG2 = mgSample.g;
          vec3 microPerturb = vec3(mG1, mG2, mgSample.b) * uMicroDetailStrength;
          normal = normalize(normal + microPerturb * 0.22);
          diffuseColor.rgb *= mix(0.92, 1.07, clamp(0.5 + (mG1 * 0.65 + mG2 * 0.35), 0.0, 1.0));
          diffuseColor.rgb *= mix(1.0, stoneCavityAO, 0.68);
          roughnessFactor = clamp(roughnessFactor + (1.0 - stoneCavityAO) * 0.34 - mG1 * 0.06, 0.14, 0.99);`
        );

        // Add Horizon-Based Indirect Bounce (HBIL) from the twin fire cauldrons & upper lancet windows,
        // and apply Specular Micro-Occlusion in mortar crevices so grooves never have plastic shine.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          reflectedLight.directDiffuse *= mix(1.0, stoneCavityAO, 0.45);
          reflectedLight.indirectDiffuse *= stoneCavityAO;
          reflectedLight.directSpecular *= stoneCavityAO * stoneCavityAO;
          reflectedLight.indirectSpecular *= stoneCavityAO * stoneCavityAO;

          // Physical multi-bounce warm firelight GI from the twin atrium braziers & flanking columns
          vec3 toBrazierL = vec3(-3.65, 1.35, 0.0) - vStoneWorldPos;
          vec3 toBrazierR = vec3(3.65, 1.35, 0.0) - vStoneWorldPos;
          float distSqL = dot(toBrazierL, toBrazierL) + 2.6;
          float distSqR = dot(toBrazierR, toBrazierR) + 2.6;
          vec3 wNormal = inverseTransformDirection(normal, viewMatrix);
          float bounceL = max(0.0, dot(wNormal, normalize(toBrazierL)) * 0.65 + 0.35) / distSqL;
          float bounceR = max(0.0, dot(wNormal, normalize(toBrazierR)) * 0.65 + 0.35) / distSqR;
          vec3 fireBounceGI = vec3(1.0, 0.54, 0.20) * (bounceL + bounceR) * 5.2 * uFireBounceStrength * stoneCavityAO;

          // Analytic raking window-sill & end-wall grazing light (replaces 14 static PointLights at zero BRDF cost)
          vec3 toSideWin = vec3(sign(vStoneWorldPos.x) * 6.8, 3.8, vStoneWorldPos.z) - vStoneWorldPos;
          float sideWinDistSq = dot(toSideWin, toSideWin) + 3.2;
          float sideWinGraze = max(0.0, dot(wNormal, normalize(toSideWin)) * 0.75 + 0.25) / sideWinDistSq;
          vec3 windowGrazeGI = vec3(0.84, 0.89, 0.96) * sideWinGraze * 0.95 * stoneCavityAO;
          reflectedLight.indirectDiffuse += (fireBounceGI + windowGrazeGI) * diffuseColor.rgb;`
        );
      };
      mat.needsUpdate = true;
    }

    function setWallStoneLook() {
      currentWallStoneLookIdx = 0;
      const cfg = WALL_STONE_LOOKS[0];

      for (const mat of cathedralWallMats) {
        mat.map = mat.userData.origMap || mat.map;
        mat.normalMap = mat.userData.origNormalMap || mat.normalMap;
        mat.roughnessMap = mat.userData.origRoughnessMap || mat.roughnessMap;
        mat.emissiveMap = mat.userData.origEmissiveMap || null;
        mat.emissiveIntensity = 0.08;
        mat.roughness = cfg.roughness;
        mat.metalness = 0.02;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.45;
        if (mat.color) mat.color.setRGB(1, 1, 1);
        if (mat.normalScale) mat.normalScale.set(cfg.normalScale, cfg.normalScale);
        mat.needsUpdate = true;
      }

      for (const mat of cathedralColumnMats) {
        mat.map = mat.userData.origMap || mat.map;
        mat.normalMap = mat.userData.origNormalMap || mat.normalMap;
        mat.roughnessMap = mat.userData.origRoughnessMap || mat.roughnessMap;
        mat.emissiveMap = mat.userData.origEmissiveMap || null;
        mat.emissiveIntensity = 0.08;
        mat.roughness = cfg.roughness;
        mat.metalness = 0.02;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.48;
        if (mat.color) mat.color.setRGB(1, 1, 1);
        if (mat.normalScale) mat.normalScale.set(cfg.colNormalScale, cfg.colNormalScale);
        mat.needsUpdate = true;
      }

      return { index: 0, name: cfg.name, fullName: cfg.fullName };
    }

    function setFloorStoneLook() {
      currentFloorStoneLookIdx = 0;
      const cfg = FLOOR_STONE_LOOKS[0];

      for (const mat of cathedralFloorMats) {
        mat.map = mat.userData.origMap || mat.map;
        mat.normalMap = mat.userData.origNormalMap || mat.normalMap;
        mat.roughnessMap = mat.userData.origRoughnessMap || mat.roughnessMap;
        mat.emissiveMap = mat.userData.origEmissiveMap || null;
        mat.emissiveIntensity = 0.06;
        mat.roughness = cfg.roughness;
        mat.metalness = cfg.metalness;
        if (mat.color) mat.color.setRGB(1, 1, 1);
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.36;
        if (mat.normalScale) mat.normalScale.set(cfg.normalScale, cfg.normalScale);
        mat.needsUpdate = true;
      }

      return { index: 0, name: cfg.name, fullName: cfg.fullName };
    }

    function nextWallStoneLook() {
      return setWallStoneLook(0);
    }
    function prevWallStoneLook() {
      return setWallStoneLook(0);
    }
    function nextFloorStoneLook() {
      return setFloorStoneLook(0);
    }
    function prevFloorStoneLook() {
      return setFloorStoneLook(0);
    }

    let assetsLoaded = false;
    let pendingStartAction = null;

    async function loadAllAssets() {
      const loaderBar = document.getElementById('loader-bar');
      const loaderText = document.getElementById('loader-text');
      const totalItems = PIECE_TYPES.length + 1;
      try {

      async function loadGltfModel(baseName) {
        const rawBase = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
          ? String(import.meta.env.BASE_URL)
          : './';
        const assetPrefix = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
        let arrayBuffer = null;
        try {
          const resB64 = await fetch(`${assetPrefix}assets/glb/${baseName}.glb.gz.b64`);
          if (resB64.ok) {
            const b64Text = (await resB64.text()).trim();
            if (b64Text.length > 64) {
              const binStr = atob(b64Text);
              const gzBytes = new Uint8Array(binStr.length);
              for (let i = 0; i < binStr.length; i++) {
                gzBytes[i] = binStr.charCodeAt(i);
              }
              const ds = new DecompressionStream('gzip');
              const stream = new Blob([gzBytes]).stream().pipeThrough(ds);
              arrayBuffer = await new Response(stream).arrayBuffer();
            }
          }
        } catch (e) {}

        if (!arrayBuffer) {
          const resGlb = await fetch(`${assetPrefix}assets/glb/${baseName}.glb`);
          if (!resGlb.ok) throw new Error(`Failed to fetch ${baseName}`);
          arrayBuffer = await resGlb.arrayBuffer();
        }

        return new Promise((resolve, reject) => {
          gltfLoader.parse(arrayBuffer, `${assetPrefix}assets/glb/`, (gltf) => resolve(gltf), (err) => reject(err));
        });
      }
      let loadedCount = 0;

      function bumpProgress(label) {
        loadedCount++;
        const pct = Math.min(100, Math.round((loadedCount / totalItems) * 100));
        if (loaderBar) loaderBar.style.width = `${pct}%`;
        if (loaderText) loaderText.textContent = label;
      }

      // Instantiate custom GLSL shaders for the 3 sculpted brazier flame layers & charred ember logs
      const flameCoreShader = createSculptedFlameTongueShader({
        baseColor: [1.0, 0.96, 0.72],
        midColor: [1.0, 0.64, 0.12],
        tipColor: [1.0, 0.36, 0.03],
        strength: 1.85,
        opacity: 0.92,
        zMin: 0.60,
        zMax: 1.64,
        layerSeed: 0.0
      });
      const flameMidShader = createSculptedFlameTongueShader({
        baseColor: [1.0, 0.78, 0.25],
        midColor: [1.0, 0.40, 0.04],
        tipColor: [0.92, 0.16, 0.01],
        strength: 1.35,
        opacity: 0.82,
        zMin: 0.60,
        zMax: 1.52,
        layerSeed: 2.1
      });
      const flameOuterShader = createSculptedFlameTongueShader({
        baseColor: [1.0, 0.45, 0.06],
        midColor: [0.88, 0.18, 0.015],
        tipColor: [0.45, 0.03, 0.002],
        strength: 0.95,
        opacity: 0.68,
        zMin: 0.60,
        zMax: 1.36,
        layerSeed: 4.4
      });
      const charredEmberLogsShader = createCharredEmberLogsShader();

      // 1 & 2. Load Cathedral Environment and all 6 Chess Piece Models in parallel for fast startup on Mobile & PC
      const maxAniso = renderer.capabilities.getMaxAnisotropy() || 8;
      const cathedralPromise = loadGltfModel('option8_cathedral').then(
          (gltf) => {
            const cathedralRoot = gltf.scene;
            cathedralRoot.position.set(0, 0, -0.65);

            cathedralRoot.traverse((child) => {
              if (!child.isMesh) return;
              child.receiveShadow = true;
              const meshName = child.name || '';
              const mNameFirst = (Array.isArray(child.material) ? child.material[0]?.name : child.material?.name) || '';

              if (meshName.includes('Brazier_Flame_Core') || mNameFirst.includes('Flame_Core')) {
                child.material = flameCoreShader;
                child.castShadow = false;
                child.receiveShadow = false;
                child.renderOrder = 12;
                return;
              }
              if (meshName.includes('Brazier_Flame_Mid') || mNameFirst.includes('Flame_Mid')) {
                stripIcosphereSparksFromFlameGeometry(child.geometry);
                child.material = flameMidShader;
                child.castShadow = false;
                child.receiveShadow = false;
                child.renderOrder = 11;
                return;
              }
              if (meshName.includes('Brazier_Flame_Outer') || mNameFirst.includes('Flame_Outer')) {
                child.material = flameOuterShader;
                child.castShadow = false;
                child.receiveShadow = false;
                child.renderOrder = 10;
                return;
              }
              if (meshName.includes('Embers_Logs') || mNameFirst.includes('Ember')) {
                child.material = charredEmberLogsShader;
                child.castShadow = false;
                child.receiveShadow = false;
                return;
              }

              // Only the central Obsidian Altar casts real-time directional shadows;
              // cathedral columns/walls/ceiling and twin braziers use baked 3D Chiaroscuro & BVH ray-traced AO
              // so they never project clipped or directional shadows across the floor.
              const isShadowCasterProp =
                meshName.includes('Obsidian_Altar') ||
                meshName.includes('Altar_Golden_Runes');

              const mats = Array.isArray(child.material) ? child.material : [child.material];
              for (const mat of mats) {
                if (!mat) continue;
                const mName = mat.name || '';
                const isAmberGlass =
                  mName.includes('Amber') ||
                  mName.includes('Narthex_Amber') ||
                  meshName.includes('Narthex_Amber');
                const isGlass =
                  isAmberGlass ||
                  mName.includes('Glass') ||
                  mName.includes('Lancet') ||
                  mName.includes('Rose') ||
                  meshName.includes('Glass') ||
                  meshName.includes('Window');
                const isRay = mName.includes('GodRay') || meshName.includes('GodRay');

                for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
                  if (mat[texKey]) {
                    mat[texKey].anisotropy = maxAniso;
                    mat[texKey].needsUpdate = true;
                  }
                }

                // Preserve native 1024x1024 GLB-baked textures before any look switching
                if (!mat.userData.origCaptured) {
                  mat.userData.origCaptured = true;
                  mat.userData.origMap = mat.map || null;
                  mat.userData.origNormalMap = mat.normalMap || null;
                  mat.userData.origRoughnessMap = mat.roughnessMap || null;
                  mat.userData.origEmissiveMap = mat.emissiveMap || null;
                }

                if (mat.normalMap && mat.normalScale) {
                  const isDoorMat = mName.includes('Oak') || mName.includes('Door') || meshName.includes('Door');
                  const nScale = isDoorMat ? 1.05 : 1.15;
                  mat.normalScale.set(nScale, nScale);
                }

                if (isAmberGlass) {
                  mat.vertexColors = false;
                  mat.color = new THREE.Color(0xffe6b8);
                  mat.emissive = new THREE.Color(0xffa033);
                  mat.emissiveIntensity = 2.45;
                  mat.roughness = 0.15;
                  mat.metalness = 0.0;
                  mat.side = THREE.DoubleSide;
                  child.castShadow = false;
                } else if (isGlass) {
                  mat.vertexColors = false;
                  mat.color = new THREE.Color(0xdbeeff);
                  mat.emissive = new THREE.Color(0x68a8ff);
                  mat.emissiveIntensity = 2.65;
                  mat.roughness = 0.15;
                  mat.metalness = 0.0;
                  mat.side = THREE.DoubleSide;
                  child.castShadow = false;
                } else if (isRay) {
                  child.visible = false;
                  child.castShadow = false;
                  child.receiveShadow = false;
                } else {
                  if (mat.map) {
                    mat.vertexColors = true;
                  }
                  child.castShadow = isShadowCasterProp;

                  // Register Wall, Column/Arch/Plinth, and Floor stone materials for live 6-look switching & Realism Shader
                  if (mName.includes('Floor') || mName.includes('Flagstone') || meshName.includes('Floor')) {
                    applyCathedralStoneRealismShader(mat, true);
                    if (!cathedralFloorMats.includes(mat)) cathedralFloorMats.push(mat);
                  } else if (
                    mName.includes('Column_Stone') ||
                    mName.includes('Tracery') ||
                    meshName.includes('Plinth') ||
                    meshName.includes('Tracery')
                  ) {
                    applyCathedralStoneRealismShader(mat, false);
                    if (!cathedralColumnMats.includes(mat)) cathedralColumnMats.push(mat);
                  } else if (
                    mName.includes('Gothic_Ashlar') ||
                    mName.includes('Ashlar') ||
                    mName.includes('Vault') ||
                    meshName.includes('Cathedral_Stone')
                  ) {
                    applyCathedralStoneRealismShader(mat, false);
                    if (!cathedralWallMats.includes(mat)) cathedralWallMats.push(mat);
                  }
                }
                mat.needsUpdate = true;
              }
            });

            // Initialize default Look 1/6 (Original Ashlar & Abbey Flagstone) on Wall/Column Stone and Floor Stone
            setWallStoneLook(0);
            setFloorStoneLook(0);
            scene.add(cathedralRoot);

            bumpProgress('Cathedral Architecture Loaded...');
          },
          (err) => {
            console.warn('Cathedral GLB load warning:', err);
            bumpProgress('Cathedral Loaded');
          }
        );

      const piecePromises = PIECE_TYPES.map((type) =>
        loadGltfModel(`${type}_white`).then(
          (gltf) => {
            const toRemove = [];
            gltf.scene.traverse((child) => {
              const nm = child.name || '';
              if (nm.includes('Icosphere') || nm.includes('glTF_not_exported')) {
                child.visible = false;
                toRemove.push(child);
              }
            });
            for (const rem of toRemove) {
              if (rem.parent) rem.parent.remove(rem);
            }

            const tpl = {
              scene: gltf.scene,
              animations: gltf.animations || []
            };
            pieceTemplates[`${type}_w`] = tpl;
            pieceTemplates[`${type}_b`] = tpl;
            bumpProgress(`Summoned ${type.toUpperCase()} Statue...`);
          },
          (err) => {
            console.warn(`Piece load warning (${type}):`, err);
            bumpProgress(`Loaded ${type}`);
          }
        )
      );

      await Promise.all([cathedralPromise, ...piecePromises]);

      } finally {
        assetsLoaded = true;
        document.getElementById('loading-overlay')?.classList.add('hidden');
      }
    }

    // =========================================================================
    // Chess Game State, Complete Move Rules, and AI Engine
    // =========================================================================
    let boardState = Array.from({ length: 8 }, () => Array(8).fill(null));
    let currentTurn = 'w';
    let selectedSquare = null;
    let validMoves = [];
    let isAnimatingMove = false;
    let gameOver = false;
    let capturedByWhite = 0;
    let capturedByBlack = 0;

    // Mode & Player Configuration
    let isGameStarted = false;
    let gameMode = 'pass_play'; // 'pass_play' | 'single' | 'multi'
    let playerColor = 'w';      // 'w' | 'b' | 'spectator'
    let aiAutoPlay = true;
    let aiTimer = null;

    // Solo King Rule State (10 Moves Limit)
    let soloKingState = {
      active: false,
      color: null,           // 'w' | 'b'
      movesRemaining: 10,
      totalMovesUsed: 0
    };

    // Tactical Abilities, Capture Energy & King Clash Atmosphere State
    let equippedTacticalAbility = '';
    let liveMatchSettings = {
      captureEnergyPerKill: 34,
      kingClashEnabled: true,
      disabledAbilities: []
    };
    let captureEnergyByColor = { w: 0, b: 0 };
    let pendingAbilityTarget = null;
    let activeGuardianShields = { w: null, b: null };
    let kingClashActive = false;
    let kingClashBlend = 0;
    let lastKingClashStingerAt = 0;

    const abilityVfxGroup = new THREE.Group();
    scene.add(abilityVfxGroup);
    const guardianDomeGroup = new THREE.Group();
    scene.add(guardianDomeGroup);
    const activeAbilityPulses = [];
    const activePieceSkillAnims = [];

    // Pre-allocated shared geometries for high-FPS tactical VFX (never disposed per pulse)
    const sharedSkillTorusGeo = new THREE.TorusGeometry(0.16, 0.012, 10, 32);
    const sharedSkillOctaGeo = new THREE.OctahedronGeometry(0.055, 0);
    const sharedSkillConeGeo = new THREE.ConeGeometry(0.22, 0.36, 16, 1, true);
    const sharedSkillIcoGeo = new THREE.IcosahedronGeometry(0.22, 1);
    const sharedSkillOrbGeo = new THREE.SphereGeometry(0.045, 12, 10);
    const sharedSkillSpireGeo = new THREE.CylinderGeometry(0.012, 0.045, 0.44, 8);
    const sharedGuardianDomeGeo = new THREE.SphereGeometry(0.185, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const sharedGuardianRingGeo = new THREE.RingGeometry(0.155, 0.19, 32);
    sharedGuardianRingGeo.rotateX(-Math.PI / 2);

    const TACTICAL_ABILITY_META = {
      threat_radar: { id: 'threat_radar', color: 0x38bdf8, requiresTargeting: false },
      safe_path_pulse: { id: 'safe_path_pulse', color: 0x2ecc71, requiresTargeting: false },
      shockwave_ward: { id: 'shockwave_ward', color: 0xf97316, requiresTargeting: false },
      sentry_beacon: { id: 'sentry_beacon', color: 0xc084fc, requiresTargeting: true, targetMode: 'square' },
      champions_surge: { id: 'champions_surge', color: 0xfde047, requiresTargeting: false },
      guardian_aura: { id: 'guardian_aura', color: 0x22d3ee, requiresTargeting: true, targetMode: 'piece' }
    };

    const _baseHemiSky = new THREE.Color(0xd8ccb8);
    const _baseHemiGround = new THREE.Color(0x261d14);
    const _baseKeyCol = new THREE.Color(0xfff0d6);
    const _baseRimCol = new THREE.Color(0xd8cbb8);
    const _baseSouthCol = new THREE.Color(0xffe4c0);
    const _baseBrazierCol = new THREE.Color(0xff8e32);

    const _clashHemiSky = new THREE.Color(0xffe0c4);
    const _clashHemiGround = new THREE.Color(0x4a1d18);
    const _clashKeyCol = new THREE.Color(0xffe2b0);
    const _clashRimCol = new THREE.Color(0xff8c5a);
    const _clashSouthCol = new THREE.Color(0xffb38a);
    const _clashBrazierCol = new THREE.Color(0xff4518);

    function applyCathedralLightingBlend(blend) {
      const b = Math.max(0, Math.min(1, Number(blend) || 0));
      hemiLight.color.copy(_baseHemiSky).lerp(_clashHemiSky, b);
      hemiLight.groundColor.copy(_baseHemiGround).lerp(_clashHemiGround, b);
      hemiLight.intensity = 0.62 + b * 0.06;

      keyLight.color.copy(_baseKeyCol).lerp(_clashKeyCol, b);
      keyLight.intensity = 2.55 + b * 0.20;

      rimLight.color.copy(_baseRimCol).lerp(_clashRimCol, b);
      rimLight.intensity = 0.72 + b * 0.24;

      southFillLight.color.copy(_baseSouthCol).lerp(_clashSouthCol, b);
      southFillLight.intensity = 0.52 + b * 0.14;

      for (let i = 0; i < brazierLights.length; i++) {
        brazierLights[i].color.copy(_baseBrazierCol).lerp(_clashBrazierCol, b);
        brazierLights[i].userData.baseIntensity = 4.35 + b * 1.05;
      }
    }

    function resetBaselineLighting() {
      kingClashActive = false;
      kingClashBlend = 0;
      applyCathedralLightingBlend(0);
      soundService.setHighStakesMusic(false);
      window.dispatchEvent(new CustomEvent('wizardchess:kingclash', { detail: { active: false } }));
    }

    function dispatchEnergyUpdate() {
      window.dispatchEvent(
        new CustomEvent('wizardchess:energyupdate', {
          detail: {
            equippedAbility: equippedTacticalAbility,
            energyW: captureEnergyByColor.w,
            energyB: captureEnergyByColor.b,
            currentTurn,
            gameMode,
            playerColor,
            pendingTarget: pendingAbilityTarget ? { ...pendingAbilityTarget } : null,
            activeShields: {
              w: activeGuardianShields.w ? { ...activeGuardianShields.w } : null,
              b: activeGuardianShields.b ? { ...activeGuardianShields.b } : null
            }
          }
        })
      );
    }

    function restorePieceRestPose(anim) {
      if (!anim || !anim.piece || !anim.piece.mesh) return;
      const mesh = anim.piece.mesh;
      const worldPos = boardToWorld(anim.piece.r, anim.piece.c);
      mesh.position.set(worldPos.x, BOARD_SURFACE_Y, worldPos.z);
      mesh.rotation.set(0, anim.baseRotY, 0);
      mesh.scale.setScalar(BOARD_SQ_SIZE);
    }

    function clearPieceSkillAnims() {
      for (let i = activePieceSkillAnims.length - 1; i >= 0; i--) {
        restorePieceRestPose(activePieceSkillAnims[i]);
      }
      activePieceSkillAnims.length = 0;
    }

    function findSkillCasterPiece(actorColor, preferredSquare = null) {
      if (preferredSquare) {
        const pref = boardState[preferredSquare.r]?.[preferredSquare.c];
        if (pref && pref.color === actorColor && pref.mesh) return pref;
      }
      if (selectedSquare) {
        const sel = boardState[selectedSquare.r]?.[selectedSquare.c];
        if (sel && sel.color === actorColor && sel.mesh) return sel;
      }
      let queenFallback = null;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r]?.[c];
          if (!p || p.color !== actorColor || !p.mesh) continue;
          if (p.type === 'king') return p;
          if (p.type === 'queen' && !queenFallback) queenFallback = p;
        }
      }
      return queenFallback;
    }

    function triggerPieceSkillAnim(piece, style, duration = 0.95, targetSquare = null) {
      if (!piece || !piece.mesh) return;
      for (let i = activePieceSkillAnims.length - 1; i >= 0; i--) {
        if (activePieceSkillAnims[i].piece === piece) {
          restorePieceRestPose(activePieceSkillAnims[i]);
          activePieceSkillAnims.splice(i, 1);
        }
      }
      const basePos = boardToWorld(piece.r, piece.c);
      const baseRotY = piece.color === 'w' ? Math.PI : 0;
      let aimRotY = baseRotY;
      if (targetSquare) {
        const targetPos = boardToWorld(targetSquare.r, targetSquare.c);
        const dx = targetPos.x - basePos.x;
        const dz = targetPos.z - basePos.z;
        if (dx * dx + dz * dz > 0.001) {
          aimRotY = Math.atan2(dx, dz);
        }
      }
      activePieceSkillAnims.push({
        piece,
        r: piece.r,
        c: piece.c,
        baseX: basePos.x,
        baseZ: basePos.z,
        baseRotY,
        aimRotY,
        elapsed: 0,
        duration,
        style
      });
    }

    function disposeAbilityMeshSafe(obj) {
      if (!obj) return;
      obj.traverse((child) => {
        if (!child.userData?.sharedGeo && child.geometry && typeof child.geometry.dispose === 'function') {
          child.geometry.dispose();
        }
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (m && typeof m.dispose === 'function') m.dispose();
          }
        }
      });
    }

    function clearAbilityVfx() {
      while (abilityVfxGroup.children.length > 0) {
        const ch = abilityVfxGroup.children[0];
        abilityVfxGroup.remove(ch);
        disposeAbilityMeshSafe(ch);
      }
      activeAbilityPulses.length = 0;
      clearPieceSkillAnims();
    }

    function rebuildGuardianShieldMeshes() {
      while (guardianDomeGroup.children.length > 0) {
        const ch = guardianDomeGroup.children[0];
        guardianDomeGroup.remove(ch);
        disposeAbilityMeshSafe(ch);
      }
      for (const col of ['w', 'b']) {
        const sh = activeGuardianShields[col];
        if (!sh) continue;
        const p = boardState[sh.r]?.[sh.c];
        if (!p || p.color !== col) {
          activeGuardianShields[col] = null;
          continue;
        }
        const pos = boardToWorld(sh.r, sh.c);
        const domeRoot = new THREE.Group();
        domeRoot.position.set(pos.x, BOARD_SURFACE_Y, pos.z);
        domeRoot.userData.color = col;

        const domeMat = new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.24,
          wireframe: true,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const domeMesh = new THREE.Mesh(sharedGuardianDomeGeo, domeMat);
        domeMesh.userData.sharedGeo = true;
        domeMesh.position.y = 0.02;
        domeRoot.add(domeMesh);

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const ringMesh = new THREE.Mesh(sharedGuardianRingGeo, ringMat);
        ringMesh.userData.sharedGeo = true;
        ringMesh.position.y = 0.014;
        domeRoot.add(ringMesh);

        const orbitMat = new THREE.MeshBasicMaterial({
          color: 0xa5f3fc,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const orbitRing = new THREE.Mesh(sharedSkillTorusGeo, orbitMat);
        orbitRing.userData.sharedGeo = true;
        orbitRing.rotation.x = Math.PI * 0.34;
        orbitRing.position.y = 0.14;
        orbitRing.scale.setScalar(1.06);
        domeRoot.add(orbitRing);

        guardianDomeGroup.add(domeRoot);
      }
    }

    function spawnGuardianDeflectVfx(worldPos) {
      const pulseGeo = new THREE.RingGeometry(0.08, 0.16, 32);
      pulseGeo.rotateX(-Math.PI / 2);
      const pulseMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
      pulseMesh.position.set(worldPos.x, BOARD_SURFACE_Y + 0.03, worldPos.z);
      scene.add(pulseMesh);
      captureGeometricPulses.push({
        mesh: pulseMesh,
        life: 0.62,
        maxLife: 0.62,
        startScale: 1.0,
        endScale: 3.4,
        spinSpeed: 4.5,
        isWireShell: false
      });

      const domeShardMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.4
      });
      for (let i = 0; i < 14; i++) {
        const sz = 0.014 + Math.random() * 0.018;
        const frag = new THREE.Mesh(sharedShardGeo, domeShardMat);
        frag.scale.setScalar(sz);
        frag.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.16,
          BOARD_SURFACE_Y + 0.12 + Math.random() * 0.2,
          worldPos.z + (Math.random() - 0.5) * 0.16
        );
        scene.add(frag);
        shatterDebris.push({
          mesh: frag,
          baseScale: sz,
          vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 2.2),
          rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
          life: 0.75
        });
      }
      impactFlashLight.color.setHex(0x22d3ee);
      impactFlashLight.position.set(worldPos.x, BOARD_SURFACE_Y + 0.35, worldPos.z);
      impactFlashLight.intensity = 5.4;
    }

    function getPiecesAttackingSquare(targetR, targetC, attackerColor, board = boardState) {
      const attackers = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r]?.[c];
          if (!p || p.color !== attackerColor) continue;
          if (p.type === 'pawn') {
            const dir = attackerColor === 'w' ? -1 : 1;
            if (r + dir === targetR && (c - 1 === targetC || c + 1 === targetC)) {
              attackers.push({ r, c, piece: p });
            }
            continue;
          }
          const moves = getPseudoMovesForPiece(r, c, board);
          if (moves.some((m) => m.r === targetR && m.c === targetC)) {
            attackers.push({ r, c, piece: p });
          }
        }
      }
      return attackers;
    }

    function spawnAbilityRing(r, c, colorHex, duration = 4.5, innerR = 0.125, outerR = 0.165, pulseSpeed = 3.2) {
      const pos = boardToWorld(r, c);
      const geo = new THREE.RingGeometry(innerR, outerR, 32);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos.x, BOARD_SURFACE_Y + 0.016, pos.z);
      abilityVfxGroup.add(mesh);
      activeAbilityPulses.push({
        mesh,
        mat,
        life: duration,
        maxLife: duration,
        baseOpacity: 0.9,
        pulseSpeed,
        expand: false,
        baseScale: 1,
        scalePop: true
      });
    }

    function spawnAbilityCrystal(r, c, colorHex, duration = 4.6, yOffset = 0.42, scaleVal = 0.85) {
      const pos = boardToWorld(r, c);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const mesh = new THREE.Mesh(sharedSkillOctaGeo, mat);
      mesh.userData.sharedGeo = true;
      mesh.position.set(pos.x, BOARD_SURFACE_Y + yOffset, pos.z);
      mesh.scale.setScalar(scaleVal);
      abilityVfxGroup.add(mesh);
      activeAbilityPulses.push({
        mesh,
        mat,
        life: duration,
        maxLife: duration,
        baseOpacity: 0.92,
        pulseSpeed: 4.2,
        expand: false,
        baseY: BOARD_SURFACE_Y + yOffset,
        bobAmp: 0.035,
        bobSpeed: 3.8,
        spinY: 3.1,
        baseScale: scaleVal,
        scalePop: true
      });
    }

    function spawnAbilityHaloTorus(r, c, colorHex, duration = 4.6, yOffset = 0.22, tiltX = Math.PI * 0.5, scaleVal = 1.0, spinY = 2.6, spinX = 0) {
      const pos = boardToWorld(r, c);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const mesh = new THREE.Mesh(sharedSkillTorusGeo, mat);
      mesh.userData.sharedGeo = true;
      mesh.position.set(pos.x, BOARD_SURFACE_Y + yOffset, pos.z);
      mesh.rotation.x = tiltX;
      mesh.scale.setScalar(scaleVal);
      abilityVfxGroup.add(mesh);
      activeAbilityPulses.push({
        mesh,
        mat,
        life: duration,
        maxLife: duration,
        baseOpacity: 0.88,
        pulseSpeed: 3.6,
        expand: false,
        baseY: BOARD_SURFACE_Y + yOffset,
        bobAmp: 0.018,
        bobSpeed: 3.2,
        spinY,
        spinX,
        baseScale: scaleVal,
        scalePop: true
      });
    }

    function spawnAbilitySightline(fromR, fromC, toR, toC, colorHex, duration = 4.5) {
      const p1 = boardToWorld(fromR, fromC);
      const p2 = boardToWorld(toR, toC);
      const midX = (p1.x + p2.x) * 0.5;
      const midZ = (p1.z + p2.z) * 0.5;
      const pts = [
        new THREE.Vector3(p1.x, BOARD_SURFACE_Y + 0.24, p1.z),
        new THREE.Vector3(midX, BOARD_SURFACE_Y + 0.44, midZ),
        new THREE.Vector3(p2.x, BOARD_SURFACE_Y + 0.24, p2.z)
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      });
      const line = new THREE.Line(geo, mat);
      abilityVfxGroup.add(line);
      activeAbilityPulses.push({
        mesh: line,
        mat,
        life: duration,
        maxLife: duration,
        baseOpacity: 0.88,
        pulseSpeed: 4.0,
        expand: false
      });
    }

    function executeNonTargetedAbility(abilityId, actorColor) {
      clearAbilityVfx();
      const enemyColor = actorColor === 'w' ? 'b' : 'w';
      const meta = TACTICAL_ABILITY_META[abilityId];
      if (!meta) return;

      const caster = findSkillCasterPiece(actorColor);
      const casterPos = caster ? boardToWorld(caster.r, caster.c) : { x: 0, z: 0 };

      if (abilityId === 'threat_radar') {
        if (caster) triggerPieceSkillAnim(caster, 'radar_sweep', 0.95);
        // 3D Arcane Radar Gyroscope + Sweeping Scanner Cone above caster
        const casterR = caster ? caster.r : (actorColor === 'w' ? 7 : 0);
        const casterC = caster ? caster.c : 4;
        spawnAbilityHaloTorus(casterR, casterC, 0x38bdf8, 4.6, 0.38, Math.PI * 0.34, 1.35, 3.8, 1.1);
        spawnAbilityHaloTorus(casterR, casterC, 0x7dd3fc, 4.6, 0.38, -Math.PI * 0.28, 1.05, -4.4, 0.8);
        const coneMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        const coneMesh = new THREE.Mesh(sharedSkillConeGeo, coneMat);
        coneMesh.userData.sharedGeo = true;
        coneMesh.position.set(casterPos.x, BOARD_SURFACE_Y + 0.22, casterPos.z);
        coneMesh.rotation.x = Math.PI;
        abilityVfxGroup.add(coneMesh);
        activeAbilityPulses.push({
          mesh: coneMesh,
          mat: coneMat,
          life: 1.8,
          maxLife: 1.8,
          baseOpacity: 0.24,
          pulseSpeed: 5.5,
          expand: false,
          spinY: 6.2,
          baseScale: 1.4,
          scalePop: true
        });
        impactFlashLight.color.setHex(0x38bdf8);
        impactFlashLight.position.set(casterPos.x, BOARD_SURFACE_Y + 0.55, casterPos.z);
        impactFlashLight.intensity = 4.2;

        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p && p.color === actorColor) {
              const threats = getPiecesAttackingSquare(r, c, enemyColor, boardState);
              if (threats.length > 0) {
                spawnAbilityRing(r, c, 0xef4444, 4.8, 0.13, 0.175, 4.5);
                spawnAbilityCrystal(r, c, 0xef4444, 4.8, 0.44, 0.85);
                for (const th of threats) {
                  spawnAbilityRing(th.r, th.c, 0x38bdf8, 4.8, 0.115, 0.15, 3.0);
                  spawnAbilitySightline(th.r, th.c, r, c, 0x38bdf8, 4.8);
                }
              }
            }
          }
        }
      } else if (abilityId === 'safe_path_pulse') {
        if (caster) triggerPieceSkillAnim(caster, 'glide_hop', 0.85);
        const casterR = caster ? caster.r : (actorColor === 'w' ? 7 : 0);
        const casterC = caster ? caster.c : 4;
        spawnAbilityHaloTorus(casterR, casterC, 0x2ecc71, 2.2, 0.16, Math.PI * 0.5, 1.35, 3.4, 0);
        // Sanctuary wave emanating outward from caster
        const waveGeo = new THREE.RingGeometry(0.14, 0.22, 40);
        waveGeo.rotateX(-Math.PI / 2);
        const waveMat = new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        const waveMesh = new THREE.Mesh(waveGeo, waveMat);
        waveMesh.position.set(casterPos.x, BOARD_SURFACE_Y + 0.024, casterPos.z);
        abilityVfxGroup.add(waveMesh);
        activeAbilityPulses.push({
          mesh: waveMesh,
          mat: waveMat,
          life: 0.95,
          maxLife: 0.95,
          baseOpacity: 0.88,
          pulseSpeed: 1,
          expand: true,
          endScale: 6.5
        });
        impactFlashLight.color.setHex(0x2ecc71);
        impactFlashLight.position.set(casterPos.x, BOARD_SURFACE_Y + 0.45, casterPos.z);
        impactFlashLight.intensity = 4.0;

        const candidates = [];
        if (selectedSquare && boardState[selectedSquare.r]?.[selectedSquare.c]?.color === actorColor) {
          candidates.push(selectedSquare);
        } else {
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              if (boardState[r][c]?.color === actorColor) candidates.push({ r, c });
            }
          }
        }
        const markedSafe = new Set();
        let crystalBudget = 16;
        for (const sq of candidates) {
          const moves = getLegalMovesForPiece(sq.r, sq.c);
          for (const m of moves) {
            const k = `${m.r},${m.c}`;
            if (markedSafe.has(k)) continue;
            const attackers = getPiecesAttackingSquare(m.r, m.c, enemyColor, boardState);
            if (attackers.length === 0) {
              markedSafe.add(k);
              spawnAbilityRing(m.r, m.c, 0x2ecc71, 4.8, 0.08, 0.12, 3.6);
              if (crystalBudget > 0) {
                crystalBudget--;
                spawnAbilityCrystal(m.r, m.c, 0x34d399, 4.8, 0.14, 0.65);
              }
            } else if (selectedSquare) {
              spawnAbilityRing(m.r, m.c, 0xf59e0b, 4.8, 0.09, 0.13, 4.8);
              if (crystalBudget > 0) {
                crystalBudget--;
                spawnAbilityCrystal(m.r, m.c, 0xf59e0b, 4.8, 0.14, 0.6);
              }
            }
          }
        }
      } else if (abilityId === 'shockwave_ward') {
        if (caster) triggerPieceSkillAnim(caster, 'slam_ward', 1.0);
        // Triple staggered expanding torus shockwaves + 8 perimeter ward-spires + amber impact burst
        for (let wIdx = 0; wIdx < 3; wIdx++) {
          const swMat = new THREE.MeshBasicMaterial({
            color: wIdx === 1 ? 0xfdba74 : 0xf97316,
            transparent: true,
            opacity: 0.94 - wIdx * 0.14,
            depthWrite: false,
            blending: THREE.AdditiveBlending
          });
          const swMesh = new THREE.Mesh(sharedSkillTorusGeo, swMat);
          swMesh.userData.sharedGeo = true;
          swMesh.rotation.x = Math.PI * 0.5;
          swMesh.position.set(casterPos.x, BOARD_SURFACE_Y + 0.04 + wIdx * 0.02, casterPos.z);
          abilityVfxGroup.add(swMesh);
          activeAbilityPulses.push({
            mesh: swMesh,
            mat: swMat,
            life: 1.05 + wIdx * 0.18,
            maxLife: 1.05 + wIdx * 0.18,
            baseOpacity: 0.94 - wIdx * 0.14,
            pulseSpeed: 1,
            expand: true,
            endScale: 8.8 + wIdx * 1.6,
            delay: 0.30 + wIdx * 0.10
          });
        }
        const halfB = 4.0 * BOARD_SQ_SIZE + 0.06;
        const spireCoords = [
          [-halfB, -halfB], [0, -halfB], [halfB, -halfB],
          [-halfB, 0], [halfB, 0],
          [-halfB, halfB], [0, halfB], [halfB, halfB]
        ];
        for (const [sx, sz] of spireCoords) {
          const spMat = new THREE.MeshBasicMaterial({
            color: 0xfb923c,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
            blending: THREE.AdditiveBlending
          });
          const spMesh = new THREE.Mesh(sharedSkillSpireGeo, spMat);
          spMesh.userData.sharedGeo = true;
          spMesh.position.set(sx, BOARD_SURFACE_Y + 0.22, sz);
          abilityVfxGroup.add(spMesh);
          activeAbilityPulses.push({
            mesh: spMesh,
            mat: spMat,
            life: 1.85,
            maxLife: 1.85,
            baseOpacity: 0.78,
            pulseSpeed: 4.5,
            expand: false,
            spinY: 2.2,
            baseScale: 1,
            scalePop: true,
            delay: 0.32
          });
        }
        impactFlashLight.color.setHex(0xf97316);
        impactFlashLight.position.set(casterPos.x, BOARD_SURFACE_Y + 0.48, casterPos.z);
        impactFlashLight.intensity = 6.2;

        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const defenders = getPiecesAttackingSquare(r, c, actorColor, boardState);
            if (defenders.length > 0 && boardState[r][c]?.color === actorColor) {
              spawnAbilityRing(r, c, 0xf97316, 4.8, 0.13, 0.168, 3.2);
              spawnAbilityHaloTorus(r, c, 0xfb923c, 4.8, 0.16, Math.PI * 0.5, 0.92, 2.4, 0);
            }
          }
        }
      } else if (abilityId === 'champions_surge') {
        const ralliedPieces = [];
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (!p) continue;
            if (p.color === actorColor && (p.type === 'king' || p.type === 'queen' || p.type === 'rook')) {
              ralliedPieces.push(p);
              spawnAbilityRing(r, c, 0xfde047, 5.2, 0.13, 0.175, 4.0);
              spawnAbilityHaloTorus(r, c, 0xfef08a, 5.2, 0.36, Math.PI * 0.5, 1.08, 3.2, 0.6);
              spawnAbilityCrystal(r, c, 0xfde047, 5.2, 0.48, 0.75);
            } else if (p.color === enemyColor && (p.type === 'queen' || p.type === 'rook' || p.type === 'king')) {
              const myAttackers = getPiecesAttackingSquare(r, c, actorColor, boardState);
              if (myAttackers.length > 0) {
                spawnAbilityRing(r, c, 0xf59e0b, 5.2, 0.135, 0.175, 4.8);
                for (const att of myAttackers) {
                  spawnAbilitySightline(att.r, att.c, r, c, 0xfde047, 5.2);
                }
              }
            }
          }
        }
        for (const rp of ralliedPieces) {
          triggerPieceSkillAnim(rp, 'royal_rally', 0.95);
        }
        impactFlashLight.color.setHex(0xfde047);
        impactFlashLight.position.set(casterPos.x, BOARD_SURFACE_Y + 0.6, casterPos.z);
        impactFlashLight.intensity = 5.2;
      }
    }

    function completeTargetedAbilityAt(clickedR, clickedC) {
      if (!pendingAbilityTarget) return false;
      const { abilityId, actorColor, targetMode } = pendingAbilityTarget;
      const enemyColor = actorColor === 'w' ? 'b' : 'w';

      if (abilityId === 'guardian_aura' || targetMode === 'piece') {
        const targetPiece = boardState[clickedR]?.[clickedC];
        if (!targetPiece || targetPiece.color !== actorColor) {
          soundService.playCheck();
          return false;
        }
        activeGuardianShields[actorColor] = { r: clickedR, c: clickedC };
        rebuildGuardianShieldMeshes();
        triggerPieceSkillAnim(targetPiece, 'brace_shield', 0.95);

        // Geodesic Aegis activation burst & rising runic torus around shielded piece
        const pos = boardToWorld(clickedR, clickedC);
        const icoMat = new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.72,
          wireframe: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const icoMesh = new THREE.Mesh(sharedSkillIcoGeo, icoMat);
        icoMesh.userData.sharedGeo = true;
        icoMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.18, pos.z);
        abilityVfxGroup.add(icoMesh);
        activeAbilityPulses.push({
          mesh: icoMesh,
          mat: icoMat,
          life: 1.05,
          maxLife: 1.05,
          baseOpacity: 0.72,
          pulseSpeed: 1,
          expand: true,
          endScale: 2.2,
          spinY: 4.5
        });
        spawnAbilityHaloTorus(clickedR, clickedC, 0x22d3ee, 1.35, 0.24, Math.PI * 0.42, 1.18, 5.2, 1.4);
        impactFlashLight.color.setHex(0x22d3ee);
        impactFlashLight.position.set(pos.x, BOARD_SURFACE_Y + 0.45, pos.z);
        impactFlashLight.intensity = 4.8;

        captureEnergyByColor[actorColor] = 0;
        pendingAbilityTarget = null;
        soundService.playAbilityActivate('guardian_aura');
        window.dispatchEvent(new CustomEvent('wizardchess:abilitytarget', { detail: null }));
        window.dispatchEvent(
          new CustomEvent('wizardchess:abilityused', {
            detail: { abilityId: 'guardian_aura', actorColor, r: clickedR, c: clickedC }
          })
        );
        dispatchEnergyUpdate();
        return true;
      }

      if (abilityId === 'sentry_beacon' || targetMode === 'square') {
        clearAbilityVfx();
        const caster = findSkillCasterPiece(actorColor);
        const pos = boardToWorld(clickedR, clickedC);
        if (caster) {
          triggerPieceSkillAnim(caster, 'arcane_cast', 0.95, { r: clickedR, c: clickedC });
          const cPos = boardToWorld(caster.r, caster.c);
          const boltMat = new THREE.MeshBasicMaterial({
            color: 0xe879f9,
            transparent: true,
            opacity: 0.98,
            depthWrite: false,
            blending: THREE.AdditiveBlending
          });
          const boltMesh = new THREE.Mesh(sharedSkillOrbGeo, boltMat);
          boltMesh.userData.sharedGeo = true;
          boltMesh.position.set(cPos.x, BOARD_SURFACE_Y + 0.28, cPos.z);
          abilityVfxGroup.add(boltMesh);
          activeAbilityPulses.push({
            mesh: boltMesh,
            mat: boltMat,
            life: 0.34,
            maxLife: 0.34,
            baseOpacity: 0.98,
            pulseSpeed: 8,
            expand: false,
            arcFlight: {
              fromX: cPos.x,
              fromY: BOARD_SURFACE_Y + 0.28,
              fromZ: cPos.z,
              toX: pos.x,
              toY: BOARD_SURFACE_Y + 0.24,
              toZ: pos.z,
              apex: 0.36
            }
          });
        }

        const pillarGeo = new THREE.CylinderGeometry(0.025, 0.08, 0.72, 14, 1, true);
        const pillarMat = new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(pos.x, BOARD_SURFACE_Y + 0.36, pos.z);
        abilityVfxGroup.add(pillar);
        activeAbilityPulses.push({
          mesh: pillar,
          mat: pillarMat,
          life: 5.2,
          maxLife: 5.2,
          baseOpacity: 0.62,
          pulseSpeed: 3.4,
          expand: false,
          spinY: 1.8,
          baseScale: 1,
          scalePop: true,
          delay: caster ? 0.24 : 0
        });
        spawnAbilityCrystal(clickedR, clickedC, 0xe879f9, 5.2, 0.56, 1.05);
        spawnAbilityHaloTorus(clickedR, clickedC, 0xc084fc, 5.2, 0.32, Math.PI * 0.35, 0.95, 3.8, 0.9);
        spawnAbilityHaloTorus(clickedR, clickedC, 0xa855f7, 5.2, 0.32, -Math.PI * 0.35, 0.78, -4.2, -0.9);
        spawnAbilityRing(clickedR, clickedC, 0xc084fc, 5.2, 0.12, 0.17, 3.8);
        impactFlashLight.color.setHex(0xc084fc);
        impactFlashLight.position.set(pos.x, BOARD_SURFACE_Y + 0.5, pos.z);
        impactFlashLight.intensity = 5.0;

        const enemyAtks = getPiecesAttackingSquare(clickedR, clickedC, enemyColor, boardState);
        for (const th of enemyAtks) {
          spawnAbilitySightline(th.r, th.c, clickedR, clickedC, 0xf43f5e, 5.2);
        }
        const myDefs = getPiecesAttackingSquare(clickedR, clickedC, actorColor, boardState);
        for (const df of myDefs) {
          spawnAbilitySightline(df.r, df.c, clickedR, clickedC, 0x34d399, 5.2);
        }
        captureEnergyByColor[actorColor] = 0;
        pendingAbilityTarget = null;
        soundService.playAbilityActivate('sentry_beacon');
        window.dispatchEvent(new CustomEvent('wizardchess:abilitytarget', { detail: null }));
        window.dispatchEvent(
          new CustomEvent('wizardchess:abilityused', {
            detail: { abilityId: 'sentry_beacon', actorColor, r: clickedR, c: clickedC }
          })
        );
        dispatchEnergyUpdate();
        return true;
      }
      return false;
    }

    function cancelAbilityTargeting() {
      if (!pendingAbilityTarget) return false;
      pendingAbilityTarget = null;
      window.dispatchEvent(new CustomEvent('wizardchess:abilitytarget', { detail: null }));
      dispatchEnergyUpdate();
      return true;
    }

    function activateTacticalAbility(abilityIdInput = '') {
      if (!isGameStarted || gameOver || isAnimatingMove) {
        return { ok: false, reason: 'match_not_active' };
      }
      const actorColor = gameMode === 'pass_play' ? currentTurn : (playerColor === 'b' ? 'b' : 'w');
      const abilityId = abilityIdInput || equippedTacticalAbility;
      if (!abilityId || !TACTICAL_ABILITY_META[abilityId]) {
        return { ok: false, reason: 'no_ability_equipped' };
      }
      if (
        Array.isArray(liveMatchSettings.disabledAbilities) &&
        liveMatchSettings.disabledAbilities.includes(abilityId)
      ) {
        return { ok: false, reason: 'ability_disabled' };
      }
      if ((captureEnergyByColor[actorColor] || 0) < 100) {
        return { ok: false, reason: 'energy_not_full' };
      }
      const meta = TACTICAL_ABILITY_META[abilityId];
      if (meta.requiresTargeting) {
        pendingAbilityTarget = {
          abilityId,
          actorColor,
          targetMode: meta.targetMode
        };
        soundService.playSelect();
        window.dispatchEvent(
          new CustomEvent('wizardchess:abilitytarget', {
            detail: { ...pendingAbilityTarget }
          })
        );
        dispatchEnergyUpdate();
        return { ok: true, pendingTarget: true };
      }

      executeNonTargetedAbility(abilityId, actorColor);
      captureEnergyByColor[actorColor] = 0;
      soundService.playAbilityActivate(abilityId);
      window.dispatchEvent(
        new CustomEvent('wizardchess:abilityused', {
          detail: { abilityId, actorColor }
        })
      );
      dispatchEnergyUpdate();
      return { ok: true, pendingTarget: false };
    }

    function evaluateKingClashState(inCheckFlag = false) {
      const clashAllowed = Boolean(liveMatchSettings.kingClashEnabled) && isGameStarted && !gameOver;
      if (!clashAllowed) {
        if (kingClashActive) {
          kingClashActive = false;
          soundService.setHighStakesMusic(false);
          window.dispatchEvent(new CustomEvent('wizardchess:kingclash', { detail: { active: false } }));
        }
        return false;
      }
      let wCount = 0;
      let bCount = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p) {
            if (p.color === 'w') wCount++;
            else bCount++;
          }
        }
      }
      const lowMaterial = wCount <= 3 && bCount <= 3 && (wCount + bCount) <= 6;
      const nextActive = Boolean(soloKingState.active || inCheckFlag || lowMaterial);
      if (nextActive !== kingClashActive) {
        kingClashActive = nextActive;
        soundService.setHighStakesMusic(nextActive);
        if (nextActive && Date.now() - lastKingClashStingerAt > 3500) {
          lastKingClashStingerAt = Date.now();
          soundService.playKingClashStinger();
        }
        window.dispatchEvent(
          new CustomEvent('wizardchess:kingclash', { detail: { active: nextActive } })
        );
      }
      return nextActive;
    }

    function setTacticalAbility(abilityId) {
      equippedTacticalAbility = abilityId && TACTICAL_ABILITY_META[abilityId] ? abilityId : '';
      if (pendingAbilityTarget && pendingAbilityTarget.abilityId !== equippedTacticalAbility) {
        pendingAbilityTarget = null;
        window.dispatchEvent(new CustomEvent('wizardchess:abilitytarget', { detail: null }));
      }
      dispatchEnergyUpdate();
      return equippedTacticalAbility;
    }

    function setLiveMatchSettings(cfg = {}) {
      if (typeof cfg.captureEnergyPerKill === 'number' && Number.isFinite(cfg.captureEnergyPerKill)) {
        liveMatchSettings.captureEnergyPerKill = Math.max(10, Math.min(100, Math.floor(cfg.captureEnergyPerKill)));
      }
      if (typeof cfg.kingClashEnabled === 'boolean') {
        liveMatchSettings.kingClashEnabled = cfg.kingClashEnabled;
      }
      if (Array.isArray(cfg.disabledAbilities)) {
        liveMatchSettings.disabledAbilities = [...cfg.disabledAbilities];
      }
      evaluateKingClashState(!gameOver && isKingInCheck(currentTurn, boardState));
      return { ...liveMatchSettings };
    }

    // Multiplayer State (per-tab token so two tabs on one device never collide)
    let roomCode = null;
    let playerToken = '';
    try {
      playerToken = sessionStorage.getItem('wizard_chess_tab_token') || '';
    } catch (e) {}
    let roomEventSource = null;
    let roomPollTimer = null;
    let roomReconnectTimer = null;
    let rematchInFlight = false;
    let appliedMoveSeq = 0;
    let appliedResetCount = 0;

    // Camera Animation & Telemetry State
    const cameraTelemetry = {
      lastAttackSamples: [],
      attackCount: 0,
      maxStepDelta: 0,
      columnDeflections: 0,
      minColumnClearance: Infinity,
      lastColumnClearance: Infinity
    };
    window.__wizardChessTelemetry = cameraTelemetry;

    let activeCamTransition = null; // { startPos, endPos, startTarget, endTarget, elapsed, duration }

    function flushOrbitControlsDamping() {
      const wasDamping = orbitControls.enableDamping;
      orbitControls.enableDamping = false;
      orbitControls.update();
      enforceCathedralBoundsAndSolidColumns(null, camera.position, orbitControls.target);
      camera.lookAt(orbitControls.target);
      orbitControls.enableDamping = wasDamping;
    }

    function smoothCameraTo(targetPos, targetLookAt, duration = 0.75) {
      flushOrbitControlsDamping();
      const clampedPos = targetPos.clone();
      const clampedLook = targetLookAt.clone();
      enforceCathedralBoundsAndSolidColumns(clampedPos, clampedPos, clampedLook);
      activeCamTransition = {
        startPos: camera.position.clone(),
        endPos: clampedPos,
        startTarget: orbitControls.target.clone(),
        endTarget: clampedLook,
        elapsed: 0,
        duration: Math.max(0.05, duration)
      };
    }

    function setCameraForSide(color, immediate = false) {
      // White sits at +Z looking toward -Z (across the Obsidian Altar down the Cathedral Nave & Rose Window)
      // Black sits at -Z looking toward +Z (across the Obsidian Altar toward the South Narthex Royal Amber Triptych)
      const zSign = color === 'b' ? -1 : 1;
      const desiredPos = new THREE.Vector3(0, 2.22, zSign * 2.72);
      const desiredTarget = new THREE.Vector3(0, 0.85, zSign * -0.15);
      if (immediate) {
        activeCamTransition = null;
        camera.position.copy(desiredPos);
        orbitControls.target.copy(desiredTarget);
        flushOrbitControlsDamping();
      } else {
        smoothCameraTo(desiredPos, desiredTarget, 0.8);
      }
    }

    function instantiatePiece(type, color, r, c) {
      const tpl = pieceTemplates[`${type}_${color}`];
      let root;
      let mixer = null;
      const actions = {};

      if (tpl && tpl.scene) {
        root = SkeletonUtils.clone(tpl.scene);
        const primaryMat = color === 'w' ? whitePieceMat : blackPieceMat;
        root.traverse((child) => {
          const nm = child.name || '';
          if (nm.includes('Icosphere') || nm.includes('glTF_not_exported')) {
            child.visible = false;
            return;
          }
          if (child.isMesh) {
            const mName = child.material?.name || '';
            if (mName.includes('Gold') || mName.includes('Trim') || mName.includes('Bronze') || mName.includes('Glow')) {
              child.material = goldTrimMat;
            } else if (mName.includes('Steel')) {
              child.material = forgedSteelMat;
            } else {
              child.material = primaryMat;
            }
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        mixer = new THREE.AnimationMixer(root);
        for (const clip of tpl.animations) {
          actions[clip.name] = mixer.clipAction(clip);
        }
        activeMixers.push(mixer);
      } else {
        root = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.14, 0.42, 16),
          color === 'w' ? whitePieceMat : blackPieceMat
        );
      }

      const worldPos = boardToWorld(r, c);
      root.position.copy(worldPos);
      const scale = BOARD_SQ_SIZE;
      root.scale.set(scale, scale, scale);
      // White (at +Z, r=6,7) faces -Z (Math.PI); Black (at -Z, r=0,1) faces +Z (0)
      root.rotation.y = color === 'w' ? Math.PI : 0;
      scene.add(root);

      const pieceObj = {
        type,
        color,
        r,
        c,
        mesh: root,
        mixer,
        actions,
        currentAction: null,
        hasMoved: false
      };

      root.traverse((child) => {
        child.userData.piece = pieceObj;
      });

      playPieceClip(pieceObj, 'Idle', true, 0);
      return pieceObj;
    }

    // Exact per-piece Attack keyframe synchronization (24 fps Blender clips, zero overhead suspension freeze):
    // - All 6 pieces wind up smoothly through Frame 8..10 (0.29s..0.38s), launch their weapon strike at Frame 9..10 (0.35s..0.38s),
    //   make physical weapon contact at Frame 15 (0.58s..0.60s), and drive through the opponent at Frame 19.5..20 (0.76s..0.79s) before shatter burst!
    const ATTACK_SYNC_PROFILES = {
      pawn:   { timeScale: 1.15, swingStartClip: 0.36, contactClip: 0.60, blowClip: 0.78, maxLunge: 0.095 },
      king:   { timeScale: 1.10, swingStartClip: 0.34, contactClip: 0.56, blowClip: 0.75, maxLunge: 0.080 },
      queen:  { timeScale: 1.08, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.065 },
      rook:   { timeScale: 1.06, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.055 },
      knight: { timeScale: 1.08, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.060 },
      bishop: { timeScale: 1.08, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.065 }
    };

    function playPieceClip(piece, clipKeyword, loop = true, fadeSeconds = 0.18) {
      if (!piece || !piece.actions) return;
      const lowerKw = clipKeyword.toLowerCase();
      const key = Object.keys(piece.actions).find((k) =>
        k.toLowerCase().includes(lowerKw)
      );
      if (!key) return;
      const nextAction = piece.actions[key];
      const isIdle = lowerKw.includes('idle');
      const isAttack = lowerKw.includes('attack');
      if (piece.currentAction && piece.currentAction !== nextAction) {
        piece.currentAction.fadeOut(fadeSeconds);
      }
      nextAction.reset();
      nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      nextAction.clampWhenFinished = !loop;
      if (isAttack) {
        const prof = ATTACK_SYNC_PROFILES[piece.type] || ATTACK_SYNC_PROFILES.queen;
        nextAction.timeScale = prof.timeScale;
      } else {
        // Deliberate, weighty stone stride and idle breathing (another 10% slower than 0.90)
        nextAction.timeScale = 0.81;
      }
      if (isIdle && (!fadeSeconds || fadeSeconds <= 0.01)) {
        // Stagger initial idle phase per board square so the 32 pieces breathe organically out of lockstep
        nextAction.time = ((piece.r * 5 + piece.c * 3) % 16) * 0.11;
      }
      nextAction.fadeIn(fadeSeconds).play();
      piece.currentAction = nextAction;
      if (piece.mixer) {
        piece.mixer.update(0.016);
      }
      renderer.shadowMap.needsUpdate = true;
    }

    function clearAllPieces() {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (boardState[r][c] && boardState[r][c].mesh) {
            scene.remove(boardState[r][c].mesh);
          }
          boardState[r][c] = null;
        }
      }
      activeMixers.length = 0;
    }

    // Scripted Chess Notation & Step-Through Choreography State (Features 3a, 3b, 3c)
    let scriptedGameActive = false;
    let scriptDeviated = false;
    let scriptMoves = [];
    let scriptCursor = 0;
    let moveHistory = [];
    let preMoveHighlightTask = null;
    let activeDuelSavedCam = null;
    let gameOverDispatched = false;
    let checkmateState = {
      active: false,
      bannerVisible: false,
      defeatedColor: null,
      winnerColor: null,
      kingFallAngleDeg: 0,
      phase: 'none'
    };

    function clearCheckmateSequence() {
      checkmateState.active = false;
      checkmateState.bannerVisible = false;
      checkmateState.defeatedColor = null;
      checkmateState.winnerColor = null;
      checkmateState.kingFallAngleDeg = 0;
      checkmateState.phase = 'none';
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) {
        overlay.classList.remove('visible');
      }
    }

    function dispatchGameOverEvent(detail) {
      if (gameOverDispatched) return;
      gameOverDispatched = true;
      window.dispatchEvent(
        new CustomEvent('wizardchess:gameover', {
          detail: {
            ...detail,
            playerColor,
            gameMode,
            piecesCaptured: playerColor === 'w' ? capturedByWhite : capturedByBlack
          }
        })
      );
    }

    function captureBoardSnapshot() {
      return {
        currentTurn,
        gameOver,
        capturedByWhite,
        capturedByBlack,
        scriptCursor,
        scriptedGameActive,
        scriptDeviated,
        cells: boardState.map((row) =>
          row.map((p) => (p ? { type: p.type, color: p.color, hasMoved: Boolean(p.hasMoved) } : null))
        )
      };
    }

    function restoreBoardSnapshot(snap) {
      if (!snap) return false;
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      preMoveHighlightTask = null;
      activeMoveTweens.length = 0;
      clearCheckmateSequence();
      for (const d of shatterDebris) {
        if (d.mesh) scene.remove(d.mesh);
      }
      shatterDebris.length = 0;
      clearTransientBattleFx();
      impactFlashLight.intensity = 0;
      impactFlashLight.visible = true;
      if (activeDuelSavedCam) {
        camera.position.copy(activeDuelSavedCam.pos);
        orbitControls.target.copy(activeDuelSavedCam.target);
        activeDuelSavedCam = null;
      }
      orbitControls.enabled = true;
      orbitControls.update();

      clearAllPieces();
      clearSquareHighlights();
      selectedSquare = null;
      validMoves = [];
      isAnimatingMove = false;
      currentTurn = snap.currentTurn;
      gameOver = snap.gameOver;
      gameOverDispatched = Boolean(snap.gameOver);
      capturedByWhite = snap.capturedByWhite;
      capturedByBlack = snap.capturedByBlack;
      if (typeof snap.scriptCursor === 'number') {
        scriptCursor = snap.scriptCursor;
      }
      if (typeof snap.scriptedGameActive === 'boolean') {
        scriptedGameActive = snap.scriptedGameActive;
      }
      if (typeof snap.scriptDeviated === 'boolean') {
        scriptDeviated = snap.scriptDeviated;
      }

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = snap.cells[r][c];
          if (cell) {
            const inst = instantiatePiece(cell.type, cell.color, r, c);
            inst.hasMoved = Boolean(cell.hasMoved);
            boardState[r][c] = inst;
          }
        }
      }

      renderer.shadowMap.needsUpdate = true;
      updateTurnUI();
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();
      return true;
    }

    function resetChessBoard(orientCamera = true, preserveScript = false) {
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      preMoveHighlightTask = null;
      activeMoveTweens.length = 0;
      isReplayingMistake = false;
      lastFatalMistakeContext = null;
      clearTransientBattleFx();
      clearCheckmateSequence();
      resetBoardDeformation();
      if (activeDuelSavedCam) {
        camera.position.copy(activeDuelSavedCam.pos);
        orbitControls.target.copy(activeDuelSavedCam.target);
        activeDuelSavedCam = null;
      }
      orbitControls.enabled = true;
      clearAllPieces();
      clearSquareHighlights();
      selectedSquare = null;
      validMoves = [];
      currentTurn = 'w';
      isAnimatingMove = false;
      gameOver = false;
      gameOverDispatched = false;
      capturedByWhite = 0;
      capturedByBlack = 0;
      moveHistory = [];
      scriptDeviated = false;
      if (!preserveScript) {
        scriptCursor = 0;
      }

      soloKingState = {
        active: false,
        color: null,
        movesRemaining: 10,
        totalMovesUsed: 0
      };
      captureEnergyByColor = { w: 0, b: 0 };
      pendingAbilityTarget = null;
      activeGuardianShields = { w: null, b: null };
      clearAbilityVfx();
      rebuildGuardianShieldMeshes();
      resetBaselineLighting();
      window.dispatchEvent(new CustomEvent('wizardchess:abilitytarget', { detail: null }));
      dispatchEnergyUpdate();
      const soloKingPill = document.getElementById('solo-king-pill');
      if (soloKingPill) {
        soloKingPill.style.display = 'none';
        soloKingPill.classList.remove('urgent');
      }
      const ornamentEl = document.querySelector('.checkmate-ornament');
      if (ornamentEl) {
        ornamentEl.textContent = '✦   Sanctum Judgment   ✦';
      }
      window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: false } }));
      window.dispatchEvent(new CustomEvent('wizardchess:replaystate', { detail: { active: false } }));

      const backRow = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
      for (let c = 0; c < 8; c++) {
        boardState[7][c] = instantiatePiece(backRow[c], 'w', 7, c);
        boardState[6][c] = instantiatePiece('pawn', 'w', 6, c);
        boardState[1][c] = instantiatePiece('pawn', 'b', 1, c);
        boardState[0][c] = instantiatePiece(backRow[c], 'b', 0, c);
      }

      if (orientCamera) {
        const viewSide = playerColor === 'b' ? 'b' : 'w';
        playerCamSide = viewSide;
        setActiveCamButton('btn-cam-player');
        setCameraForSide(viewSide, false);
      }

      renderer.shadowMap.needsUpdate = true;
      updateTurnUI();
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();
      maybeScheduleAIMove();
    }

    // =========================================================================
    // Free Chess Move Generation & King Verification (Unified Across All Modes)
    // =========================================================================
    function getPseudoMovesForPiece(r, c, board = boardState) {
      return getPseudoMovesRule(r, c, board);
    }

    function isKingInCheck(color, board = boardState) {
      return isKingInCheckRule(color, board);
    }

    function getLegalMovesForPiece(r, c) {
      return getFreeMovesForPiece(r, c, boardState);
    }

    function getAllLegalMoves(color) {
      return getAllFreeMoves(color, boardState);
    }

    // =========================================================================
    // Square Highlights
    // =========================================================================
    function clearSquareHighlights() {
      while (squareHighlightsGroup.children.length > 0) {
        squareHighlightsGroup.remove(squareHighlightsGroup.children[0]);
      }
    }

    function showSquareHighlights(r, c, moves) {
      clearSquareHighlights();
      const themeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
      const customPalette = MOVE_HIGHLIGHT_PALETTES[activeMoveHighlightStyle] || null;
      const selectCol = customPalette ? customPalette.selectColor : themeCfg.selectColor;
      const captureCol = customPalette ? customPalette.captureColor : themeCfg.captureColor;
      const moveDotCol = customPalette ? customPalette.moveDotColor : themeCfg.moveDotColor;

      const selGeo = new THREE.RingGeometry(0.115, 0.155, 32);
      selGeo.rotateX(-Math.PI / 2);
      const selMat = new THREE.MeshBasicMaterial({ color: selectCol, side: THREE.DoubleSide });
      const selMesh = new THREE.Mesh(selGeo, selMat);
      const selPos = boardToWorld(r, c);
      selMesh.position.set(selPos.x, BOARD_SURFACE_Y + 0.01, selPos.z);
      squareHighlightsGroup.add(selMesh);

      for (const m of moves) {
        const pos = boardToWorld(m.r, m.c);
        if (m.capture) {
          const capGeo = new THREE.RingGeometry(0.12, 0.16, 32);
          capGeo.rotateX(-Math.PI / 2);
          const capMat = new THREE.MeshBasicMaterial({ color: captureCol, side: THREE.DoubleSide });
          const capMesh = new THREE.Mesh(capGeo, capMat);
          capMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.012, pos.z);
          squareHighlightsGroup.add(capMesh);
        } else {
          const dotGeo = new THREE.CircleGeometry(0.06, 24);
          dotGeo.rotateX(-Math.PI / 2);
          const dotMat = new THREE.MeshBasicMaterial({
            color: moveDotCol,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide
          });
          const dotMesh = new THREE.Mesh(dotGeo, dotMat);
          dotMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.01, pos.z);
          squareHighlightsGroup.add(dotMesh);
        }
      }
    }

    // =========================================================================
    // Stone Shatter, Lightning Strikes, Geometric Burst & Move Trail Sparks
    // =========================================================================
    const sharedShardGeo = new THREE.DodecahedronGeometry(1, 0);
    const sharedTrailSparkGeo = new THREE.OctahedronGeometry(1, 0);
    const sharedBoardSlabGeo = new THREE.BoxGeometry(1, 0.24, 1);
    const sharedCrystalSpikeGeo = new THREE.ConeGeometry(0.45, 1.8, 4);
    const moveTrailSparks = [];
    const trailMaterialCache = new Map();
    const captureLightningBolts = [];
    const captureGeometricPulses = [];
    const halfBoardDestructionEffects = [];
    const replayThreatLines = [];
    let isReplayingMistake = false;
    let lastFatalMistakeContext = null;

    function getTrailSparkMaterial(hexColor) {
      if (trailMaterialCache.has(hexColor)) {
        return trailMaterialCache.get(hexColor);
      }
      const mat = new THREE.MeshBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: 0.92
      });
      trailMaterialCache.set(hexColor, mat);
      return mat;
    }

    function clearTransientBattleFx() {
      for (let i = moveTrailSparks.length - 1; i >= 0; i--) {
        scene.remove(moveTrailSparks[i].mesh);
      }
      moveTrailSparks.length = 0;

      for (let i = captureLightningBolts.length - 1; i >= 0; i--) {
        const b = captureLightningBolts[i];
        scene.remove(b.line);
        b.line.geometry?.dispose?.();
        b.line.material?.dispose?.();
      }
      captureLightningBolts.length = 0;

      for (let i = captureGeometricPulses.length - 1; i >= 0; i--) {
        const p = captureGeometricPulses[i];
        scene.remove(p.mesh);
        p.mesh.geometry?.dispose?.();
        p.mesh.material?.dispose?.();
      }
      captureGeometricPulses.length = 0;

      for (let i = halfBoardDestructionEffects.length - 1; i >= 0; i--) {
        const eff = halfBoardDestructionEffects[i];
        scene.remove(eff.group);
        disposeObjectTree(eff.group);
      }
      halfBoardDestructionEffects.length = 0;

      for (let i = replayThreatLines.length - 1; i >= 0; i--) {
        const tl = replayThreatLines[i];
        scene.remove(tl);
        tl.geometry?.dispose?.();
        tl.material?.dispose?.();
      }
      replayThreatLines.length = 0;
      resetBoardDeformation();
    }

    function resetBoardDeformation() {
      boardGroup.position.set(0, 0, 0);
      boardGroup.rotation.set(0, 0, 0);
      for (let i = 0; i < boardSquareMeshes.length; i++) {
        const sq = boardSquareMeshes[i];
        if (!sq || !sq.userData) continue;
        const { origX, origY, origZ } = sq.userData;
        if (typeof origX === 'number' && typeof origY === 'number' && typeof origZ === 'number') {
          sq.position.set(origX, origY, origZ);
        }
        sq.rotation.set(0, 0, 0);
        sq.scale.set(1, 1, 1);
      }
      hemiLight.intensity = 0.62;
      keyLight.intensity = 2.55;
      rimLight.intensity = 0.72;
      southFillLight.intensity = 0.52;
      applyCathedralLightingBlend(kingClashBlend);
      epicFinisherState.active = false;
      epicFinisherState.phase = 'idle';
      epicFinisherState.defeatedColor = null;
    }

    function spawnEpicFinisherVfx(worldPos, defeatedColor, primaryHex) {
      const themeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
      const accentHex = defeatedColor === 'b' ? 0xfde047 : 0xff4d6d;
      const crimsonHex = 0xe63946;
      const electricHex = 0xe0f2fe;
      const halfSpanX = 4.0 * BOARD_SQ_SIZE;
      const halfDepthZ = 2.0 * BOARD_SQ_SIZE;
      const zSign = defeatedColor === 'b' ? -1 : defeatedColor === 'w' ? 1 : (worldPos.z < 0 ? -1 : 1);
      const halfCenterZ = zSign * halfDepthZ;

      // 1. Half-Board Shatter & Scorched Crater Overlay (strictly non-destructive to real boardSquareMeshes & scene lighting)
      const destGroup = new THREE.Group();
      const animatedFissures = [];
      const animatedSpikes = [];

      const scorchGeo = new THREE.PlaneGeometry(halfSpanX * 1.98, halfDepthZ * 1.96);
      scorchGeo.rotateX(-Math.PI / 2);
      const scorchMat = new THREE.MeshBasicMaterial({
        color: 0x0b090d,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const scorchPlate = new THREE.Mesh(scorchGeo, scorchMat);
      scorchPlate.position.set(0, BOARD_SURFACE_Y + 0.004, halfCenterZ);
      destGroup.add(scorchPlate);
      animatedFissures.push({ mat: scorchMat, baseOpacity: 0.72 });

      // Midline Plasma Rift Seam separating intact half from destroyed half (z = 0)
      const seamPts = [];
      const seamSegs = 18;
      for (let s = 0; s <= seamSegs; s++) {
        const u = s / seamSegs;
        const sx = -halfSpanX + u * (halfSpanX * 2);
        const jz = s === 0 || s === seamSegs ? 0 : (Math.random() - 0.5) * 0.14;
        seamPts.push(new THREE.Vector3(sx, BOARD_SURFACE_Y + 0.015, zSign * 0.04 + jz));
      }
      const seamGeo = new THREE.BufferGeometry().setFromPoints(seamPts);
      const seamMat = new THREE.LineBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.98
      });
      destGroup.add(new THREE.Line(seamGeo, seamMat));
      animatedFissures.push({ mat: seamMat, baseOpacity: 0.98 });

      // 12 Glowing Jagged Fissure Veins + 14 Raised 3D Fracture Crust Strips across the defeated half
      for (let f = 0; f < 12; f++) {
        const startX = Math.max(-halfSpanX * 0.9, Math.min(halfSpanX * 0.9, worldPos.x + (Math.random() - 0.5) * 0.45));
        const startZ = zSign * (0.14 + Math.random() * (halfDepthZ * 1.65));
        const ang = (Math.random() - 0.5) * Math.PI * 1.4;
        const len = 0.55 + Math.random() * 0.95;
        const fPts = [];
        const fSegs = 6;
        for (let s = 0; s <= fSegs; s++) {
          const u = s / fSegs;
          const fx = Math.max(-halfSpanX * 0.96, Math.min(halfSpanX * 0.96, startX + Math.cos(ang) * len * u + (Math.random() - 0.5) * 0.09));
          const rawZ = startZ + Math.sin(ang) * len * u * 0.65 + (Math.random() - 0.5) * 0.09;
          const fz = zSign < 0
            ? Math.max(-halfSpanX * 0.96, Math.min(-0.04, rawZ))
            : Math.min(halfSpanX * 0.96, Math.max(0.04, rawZ));
          fPts.push(new THREE.Vector3(fx, BOARD_SURFACE_Y + 0.014, fz));
        }
        const veinGeo = new THREE.BufferGeometry().setFromPoints(fPts);
        const veinMat = new THREE.LineBasicMaterial({
          color: f % 2 === 0 ? crimsonHex : accentHex,
          transparent: true,
          opacity: 0.96
        });
        destGroup.add(new THREE.Line(veinGeo, veinMat));
        animatedFissures.push({ mat: veinMat, baseOpacity: 0.96 });
      }

      for (let st = 0; st < 14; st++) {
        const rx = (Math.random() * 2 - 1) * (halfSpanX * 0.88);
        const rz = zSign * (0.12 + Math.random() * (halfDepthZ * 1.78));
        const stripGeo = new THREE.BoxGeometry(0.18 + Math.random() * 0.24, 0.016, 0.032 + Math.random() * 0.028);
        const stripMat = new THREE.MeshStandardMaterial({
          color: st % 2 === 0 ? themeCfg.darkColor : 0x1e1620,
          emissive: st % 3 === 0 ? crimsonHex : primaryHex,
          emissiveIntensity: 0.85,
          roughness: 0.4,
          metalness: 0.3,
          transparent: true,
          opacity: 0.94
        });
        const stripMesh = new THREE.Mesh(stripGeo, stripMat);
        stripMesh.position.set(rx, BOARD_SURFACE_Y + 0.011, rz);
        stripMesh.rotation.set(
          (Math.random() - 0.5) * 0.35,
          Math.random() * Math.PI,
          (Math.random() - 0.5) * 0.35
        );
        destGroup.add(stripMesh);
        animatedFissures.push({ mat: stripMat, baseOpacity: 0.94 });
      }

      // 12 Erupting Geometric Destruction Crystal Spikes bursting out of the half-board cracks
      for (let sp = 0; sp < 12; sp++) {
        const spikeX = (Math.random() * 2 - 1) * (halfSpanX * 0.86);
        const spikeZ = zSign * (0.15 + Math.random() * (halfDepthZ * 1.72));
        const sMat = new THREE.MeshStandardMaterial({
          color: sp % 2 === 0 ? crimsonHex : accentHex,
          emissive: sp % 3 === 0 ? primaryHex : crimsonHex,
          emissiveIntensity: 0.72,
          roughness: 0.22,
          metalness: 0.65,
          transparent: true,
          opacity: 0.92
        });
        const spikeMesh = new THREE.Mesh(sharedCrystalSpikeGeo, sMat);
        const sc = 0.09 + Math.random() * 0.11;
        spikeMesh.scale.set(sc, sc * (1.2 + Math.random() * 0.9), sc);
        spikeMesh.position.set(spikeX, BOARD_SURFACE_Y + sc * 0.72, spikeZ);
        spikeMesh.rotation.set(
          (Math.random() - 0.5) * 0.55,
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 0.55
        );
        destGroup.add(spikeMesh);
        animatedSpikes.push({
          mesh: spikeMesh,
          mat: sMat,
          baseScaleX: sc,
          baseScaleY: sc * (1.2 + Math.random() * 0.9),
          spinY: (Math.random() > 0.5 ? 1 : -1) * (1.8 + Math.random() * 2.4)
        });
      }

      scene.add(destGroup);
      halfBoardDestructionEffects.push({
        group: destGroup,
        fissures: animatedFissures,
        spikes: animatedSpikes,
        life: 2.35,
        maxLife: 2.35
      });

      // 2. 28 Physical Exploding Marble/Obsidian Half-Board Tile Slab Chunks blasting skyward
      const lightSlabMat = getTrailSparkMaterial(themeCfg.lightColor);
      const darkSlabMat = getTrailSparkMaterial(themeCfg.darkColor);
      const emberCoreMat = getTrailSparkMaterial(crimsonHex);
      for (let i = 0; i < 28; i++) {
        const slabSize = 0.08 + Math.random() * 0.075;
        const slabMat = i % 5 === 0 ? emberCoreMat : i % 2 === 0 ? lightSlabMat : darkSlabMat;
        const slab = new THREE.Mesh(sharedBoardSlabGeo, slabMat);
        slab.scale.set(slabSize, slabSize * (0.9 + Math.random() * 0.5), slabSize * (0.8 + Math.random() * 0.45));
        const sx = (Math.random() * 2 - 1) * (halfSpanX * 0.90);
        const sz = zSign * (0.08 + Math.random() * (halfDepthZ * 1.85));
        slab.position.set(sx, BOARD_SURFACE_Y + 0.04 + Math.random() * 0.14, sz);
        slab.castShadow = true;
        scene.add(slab);
        const outAng = Math.atan2(sz - worldPos.z, sx - worldPos.x) + (Math.random() - 0.5) * 0.7;
        const outSpd = 0.8 + Math.random() * 1.9;
        shatterDebris.push({
          mesh: slab,
          baseScale: slabSize,
          vel: new THREE.Vector3(Math.cos(outAng) * outSpd, 2.2 + Math.random() * 2.6, Math.sin(outAng) * outSpd),
          rotVel: new THREE.Vector3(Math.random() * 11, Math.random() * 11, Math.random() * 11),
          life: 2.4
        });
      }

      // 3. Multi-Strike Sky-to-Half-Board Branching Lightning Storm (16 Main Bolts + 12 Sub-Forks)
      const totalBolts = 16;
      for (let b = 0; b < totalBolts; b++) {
        const segments = 7;
        const pts = [];
        const isCenterStrike = b < 6;
        const endX = isCenterStrike
          ? worldPos.x + (Math.random() - 0.5) * 0.42
          : (Math.random() * 2 - 1) * (halfSpanX * 0.88);
        const endZ = isCenterStrike
          ? worldPos.z + (Math.random() - 0.5) * 0.42
          : zSign * (0.14 + Math.random() * (halfDepthZ * 1.75));
        const topX = endX + (Math.random() - 0.5) * 0.45;
        const topZ = endZ + (Math.random() - 0.5) * 0.45;
        const boltHeight = 1.75 + Math.random() * 0.75;

        for (let s = 0; s <= segments; s++) {
          const u = s / segments;
          const jitter = s === 0 || s === segments ? 0 : 0.14 * Math.sin(u * Math.PI);
          pts.push(
            new THREE.Vector3(
              topX + (endX - topX) * u + (Math.random() - 0.5) * jitter * 2,
              BOARD_SURFACE_Y + 0.03 + (1 - u) * boltHeight,
              topZ + (endZ - topZ) * u + (Math.random() - 0.5) * jitter * 2
            )
          );
        }
        const boltColor = b % 4 === 0 ? electricHex : b % 3 === 0 ? accentHex : b % 2 === 0 ? primaryHex : crimsonHex;
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: boltColor,
          transparent: true,
          opacity: 0.98
        });
        const line = new THREE.Line(lineGeo, lineMat);
        scene.add(line);
        captureLightningBolts.push({ line, life: 0.82, maxLife: 0.82 });

        // Branching sub-fork off mid-bolt
        if (b < 12) {
          const forkMid = pts[3];
          const forkPts = [
            forkMid.clone(),
            new THREE.Vector3(
              forkMid.x + (Math.random() - 0.5) * 0.24,
              forkMid.y - 0.34,
              forkMid.z + (Math.random() - 0.5) * 0.24
            ),
            new THREE.Vector3(
              forkMid.x + (Math.random() - 0.5) * 0.42,
              BOARD_SURFACE_Y + 0.03,
              forkMid.z + (Math.random() - 0.5) * 0.42
            )
          ];
          const forkGeo = new THREE.BufferGeometry().setFromPoints(forkPts);
          const forkMat = new THREE.LineBasicMaterial({
            color: b % 2 === 0 ? accentHex : electricHex,
            transparent: true,
            opacity: 0.92
          });
          const forkLine = new THREE.Line(forkGeo, forkMat);
          scene.add(forkLine);
          captureLightningBolts.push({ line: forkLine, life: 0.68, maxLife: 0.68 });
        }
      }

      // 4. Hexagonal Geometric Shatter Ring + Triple Concentric Shockwaves across the Half-Board
      const ringSpecs = [
        { color: electricHex, life: 0.92, start: 0.6, end: 6.4, spin: 2.8, y: BOARD_SURFACE_Y + 0.026, segs: 40 },
        { color: accentHex, life: 0.80, start: 0.45, end: 5.4, spin: -3.2, y: BOARD_SURFACE_Y + 0.023, segs: 6 },
        { color: crimsonHex, life: 0.68, start: 0.35, end: 4.5, spin: 4.0, y: BOARD_SURFACE_Y + 0.020, segs: 36 },
        { color: primaryHex, life: 0.56, start: 0.28, end: 3.4, spin: -4.8, y: BOARD_SURFACE_Y + 0.018, segs: 8 }
      ];
      for (const spec of ringSpecs) {
        const ringGeo = new THREE.RingGeometry(0.08, 0.138, spec.segs);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.set(worldPos.x, spec.y, worldPos.z);
        scene.add(ringMesh);
        captureGeometricPulses.push({
          mesh: ringMesh,
          life: spec.life,
          maxLife: spec.life,
          startScale: spec.start,
          endScale: spec.end,
          spinSpeed: spec.spin,
          isWireShell: false
        });
      }

      // 5. High-Density Golden, Crimson & Electric Battle Sparks
      const goldSparkMat = getTrailSparkMaterial(accentHex);
      const crimsonSparkMat = getTrailSparkMaterial(crimsonHex);
      const electricSparkMat = getTrailSparkMaterial(electricHex);
      for (let i = 0; i < 34; i++) {
        const sz = 0.018 + Math.random() * 0.026;
        const matChoice = i % 4 === 0 ? electricSparkMat : i % 2 === 0 ? goldSparkMat : crimsonSparkMat;
        const frag = new THREE.Mesh(sharedTrailSparkGeo, matChoice);
        frag.scale.setScalar(sz);
        frag.position.set(
          (i < 16 ? worldPos.x : 0) + (Math.random() - 0.5) * (i < 16 ? 0.30 : halfSpanX * 1.6),
          BOARD_SURFACE_Y + 0.12 + Math.random() * 0.35,
          (i < 16 ? worldPos.z : halfCenterZ) + (Math.random() - 0.5) * (i < 16 ? 0.30 : halfDepthZ * 1.5)
        );
        scene.add(frag);
        const ang = (i / 34) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 1.6 + Math.random() * 2.4;
        shatterDebris.push({
          mesh: frag,
          baseScale: sz,
          vel: new THREE.Vector3(Math.cos(ang) * spd, 1.9 + Math.random() * 2.5, Math.sin(ang) * spd),
          rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
          life: 2.25
        });
      }

      impactFlashLight.color.setHex(accentHex);
      impactFlashLight.position.set(worldPos.x, BOARD_SURFACE_Y + 0.75, worldPos.z);
      impactFlashLight.intensity = 11.5;
    }

    function updateEpicBoardFinisher(progress, impactWorldPos) {
      // Strictly preserves base Chiaroscuro lighting, boardGroup orientation, and camera aspect;
      // applies only a bounded, 100%-reversible vertical seismic tile shudder on the defeated half that settles cleanly to exact origY
      const clamped = Math.max(0, Math.min(1, progress));
      if (clamped < 0.42) {
        impactFlashLight.position.set(impactWorldPos.x, BOARD_SURFACE_Y + 0.72, impactWorldPos.z);
        impactFlashLight.intensity = Math.max(impactFlashLight.intensity, 7.2 * (1 - clamped / 0.42));
      }

      const defeatedCol = epicFinisherState.defeatedColor;
      const tremorEnvelope = clamped < 0.78 ? Math.sin((clamped / 0.78) * Math.PI) * (1 - clamped * 0.35) : 0;
      for (let i = 0; i < boardSquareMeshes.length; i++) {
        const sq = boardSquareMeshes[i];
        if (!sq || !sq.userData) continue;
        const { r, c, origX, origY, origZ } = sq.userData;
        if (typeof origX !== 'number' || typeof origY !== 'number' || typeof origZ !== 'number') continue;
        const onDefeatedHalf = defeatedCol === 'b' ? r <= 3 : defeatedCol === 'w' ? r >= 4 : true;
        if (onDefeatedHalf && tremorEnvelope > 0.001) {
          const wave = Math.sin(clamped * Math.PI * 10 + r * 0.9 + c * 0.7);
          const drop = -0.020 * tremorEnvelope * (0.5 + 0.5 * Math.abs(wave));
          sq.position.set(origX, origY + drop, origZ);
        } else {
          sq.position.set(origX, origY, origZ);
        }
        sq.rotation.set(0, 0, 0);
        sq.scale.set(1, 1, 1);
      }
    }

    function spawnMoveTrailSpark(worldPos, styleId) {
      const cfg = MOVE_TRAIL_CONFIGS[styleId];
      if (!cfg) return;
      if (moveTrailSparks.length >= 48) {
        const oldest = moveTrailSparks.shift();
        if (oldest?.mesh) scene.remove(oldest.mesh);
      }
      const useAccent = Math.random() < 0.36;
      const mat = getTrailSparkMaterial(useAccent ? cfg.accent : cfg.color);
      const mesh = new THREE.Mesh(sharedTrailSparkGeo, mat);
      const sz = cfg.size * (0.72 + Math.random() * 0.65);
      mesh.scale.setScalar(sz);
      mesh.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.09,
        worldPos.y + 0.035 + Math.random() * 0.09,
        worldPos.z + (Math.random() - 0.5) * 0.09
      );
      scene.add(mesh);
      moveTrailSparks.push({
        mesh,
        baseScale: sz,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * cfg.speed,
          0.32 + Math.random() * cfg.speed * 0.9,
          (Math.random() - 0.5) * cfg.speed
        ),
        life: 0.44 + Math.random() * 0.22,
        maxLife: 0.66
      });
    }

    function spawnCaptureLightningAndBurst(worldPos, primaryHex, accentHex, isKingKill = false) {
      const boltCount = isKingKill ? 6 : 4;
      const maxHeight = isKingKill ? 1.25 : 0.92;
      const maxRadius = isKingKill ? 0.42 : 0.28;

      // 1. 3D Jagged Electric Lightning Bolts striking the victim
      for (let b = 0; b < boltCount; b++) {
        const segments = 6;
        const pts = [];
        const ang = (b / boltCount) * Math.PI * 2 + Math.random() * 0.6;
        const startX = worldPos.x + Math.cos(ang) * (0.04 + Math.random() * 0.14);
        const startZ = worldPos.z + Math.sin(ang) * (0.04 + Math.random() * 0.14);
        const endX = worldPos.x + Math.cos(ang) * (0.06 + Math.random() * maxRadius);
        const endZ = worldPos.z + Math.sin(ang) * (0.06 + Math.random() * maxRadius);
        for (let s = 0; s <= segments; s++) {
          const u = s / segments;
          const jitter = s === 0 || s === segments ? 0 : 0.095 * Math.sin(u * Math.PI);
          pts.push(
            new THREE.Vector3(
              startX + (endX - startX) * u + (Math.random() - 0.5) * jitter * 2,
              BOARD_SURFACE_Y + 0.03 + (1 - u) * maxHeight + (Math.random() - 0.5) * 0.06,
              startZ + (endZ - startZ) * u + (Math.random() - 0.5) * jitter * 2
            )
          );
        }
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: b % 2 === 0 ? accentHex : primaryHex,
          transparent: true,
          opacity: 0.98
        });
        const line = new THREE.Line(lineGeo, lineMat);
        scene.add(line);
        captureLightningBolts.push({
          line,
          life: isKingKill ? 0.48 : 0.34,
          maxLife: isKingKill ? 0.48 : 0.34
        });
      }

      // 2. Expanding Geometric Shockwave Ring on the Board
      const ringGeo = new THREE.RingGeometry(0.06, 0.11, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(worldPos.x, BOARD_SURFACE_Y + 0.018, worldPos.z);
      scene.add(ringMesh);
      captureGeometricPulses.push({
        mesh: ringMesh,
        life: isKingKill ? 0.56 : 0.42,
        maxLife: isKingKill ? 0.56 : 0.42,
        startScale: 0.55,
        endScale: isKingKill ? 3.8 : 2.7,
        spinSpeed: 2.2,
        isWireShell: false
      });
    }

    function spawnStoneShatter(worldPos, color, isKingKill = false) {
      const mat = color === 'w' ? whitePieceMat : blackPieceMat;
      const themeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
      const fxSparkHex = CAPTURE_FX_SPARKS[activeCaptureFx] ?? themeCfg.sparkColor;
      const primaryFxHex = fxSparkHex || themeCfg.flashColor || 0xf5d76e;
      const accentFxHex =
        activeCaptureFx === 'arcane_nova'
          ? 0xe0f2fe
          : activeCaptureFx === 'ember_vortex'
          ? 0xfef08a
          : activeCaptureFx === 'celestial_shatter'
          ? 0xffffff
          : 0x93c5fd;
      const sparkMat = getTrailSparkMaterial(primaryFxHex);
      const accentSparkMat = getTrailSparkMaterial(accentFxHex);

      const totalCount = isKingKill ? 44 : 34;
      for (let i = 0; i < totalCount; i++) {
        const useSpark = i % 3 === 0;
        const sz = useSpark ? 0.017 + Math.random() * 0.022 : 0.024 + Math.random() * 0.048;
        const frag = new THREE.Mesh(
          useSpark ? sharedTrailSparkGeo : sharedShardGeo,
          useSpark ? (i % 6 === 0 ? accentSparkMat : sparkMat) : mat
        );
        frag.scale.setScalar(sz);
        frag.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.16,
          worldPos.y + 0.10 + Math.random() * 0.28,
          worldPos.z + (Math.random() - 0.5) * 0.16
        );
        frag.castShadow = !useSpark;
        scene.add(frag);
        const velBoost = isKingKill ? 1.32 : 1.0;
        shatterDebris.push({
          mesh: frag,
          baseScale: sz,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 2.4 * velBoost,
            (1.25 + Math.random() * 2.15) * velBoost,
            (Math.random() - 0.5) * 2.4 * velBoost
          ),
          rotVel: new THREE.Vector3(
            Math.random() * 9,
            Math.random() * 9,
            Math.random() * 9
          ),
          life: isKingKill ? 2.45 : 2.15
        });
      }

      spawnCaptureLightningAndBurst(worldPos, primaryFxHex, accentFxHex, isKingKill);
      soundService.playLightningImpact(isKingKill);
      impactFlashLight.color.setHex(primaryFxHex);
      impactFlashLight.position.set(worldPos.x, worldPos.y + 0.42, worldPos.z);
      impactFlashLight.intensity = isKingKill ? 10.5 : 8.2;
    }

    // =========================================================================
    // Concrete 3D Piece Dimensions & Anti-Clipping Collision Constants
    // =========================================================================
    const PIECE_HEIGHTS = {
      pawn: 0.36,
      rook: 0.46,
      knight: 0.50,
      bishop: 0.51,
      queen: 0.55,
      king: 0.59
    };
    const MIN_PIECE_SEP = 0.318; // Stone pedestal diameter is ~0.29m; 0.318m enforces a solid concrete gap
    const MELEE_STANDOFF = 0.36; // Optimal melee standoff (1.06 squares) so sword blades visibly bridge the gap and cleave into defender before burst

    // =========================================================================
    // Smooth Attack Camera & Move Execution Choreography
    // =========================================================================
    function executeChessMove(fromR, fromC, toR, toC, options = {}) {
      const piece = boardState[fromR]?.[fromC];
      if (!piece || isAnimatingMove || gameOver) return false;
      if (piece.color !== currentTurn) return false;

      const targetOnDest = boardState[toR]?.[toC];
      // Strictly forbid friendly fire (a piece can never move onto or attack a piece of the same color)
      if (targetOnDest && targetOnDest.color === piece.color) {
        return false;
      }

      if (!options.fromRemote) {
        const legalForPiece = getLegalMovesForPiece(fromR, fromC);
        if (!legalForPiece.some((m) => m.r === toR && m.c === toC)) {
          return false;
        }
      }

      if (preMoveHighlightTask) {
        preMoveHighlightTask = null;
      }

      // Save board state snapshot (including pre-move scriptCursor & scriptDeviated) so Left Arrow / [ can step backward & re-record
      moveHistory.push({
        snapshot: captureBoardSnapshot(),
        move: {
          color: piece.color,
          pieceType: piece.type,
          fromR,
          fromC,
          toR,
          toC,
          capture: Boolean(targetOnDest),
          promotion: options.promotion || 'queen'
        }
      });

      // Advance scriptCursor if executing a scripted move or a manual move matching the script;
      // otherwise mark scriptDeviated = true and exit scriptedGameActive so the user takes over cleanly
      if (options.fromScript) {
        scriptCursor = Math.min(scriptMoves.length, scriptCursor + 1);
      } else if (!scriptDeviated && scriptCursor < scriptMoves.length) {
        const expected = scriptMoves[scriptCursor];
        if (
          expected &&
          expected.fromR === fromR &&
          expected.fromC === fromC &&
          expected.toR === toR &&
          expected.toC === toC
        ) {
          scriptCursor = Math.min(scriptMoves.length, scriptCursor + 1);
        } else {
          scriptDeviated = true;
          scriptedGameActive = false;
        }
      } else if (scriptMoves.length > 0) {
        scriptDeviated = true;
        scriptedGameActive = false;
      }
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();

      const captured = targetOnDest;
      const isCapture = Boolean(captured);
      const guardianShieldDeflected = Boolean(
        isCapture &&
        captured &&
        !options.isReplay &&
        activeGuardianShields[captured.color] &&
        activeGuardianShields[captured.color].r === toR &&
        activeGuardianShields[captured.color].c === toC
      );
      let isEpicFinisher = false;
      if (isCapture && captured && !guardianShieldDeflected) {
        if (captured.type === 'king') {
          isEpicFinisher = true;
        } else {
          const simBoard = boardState.map((row) =>
            row.map((cell) =>
              cell ? { type: cell.type, color: cell.color, hasMoved: cell.hasMoved } : null
            )
          );
          simBoard[fromR][fromC] = null;
          simBoard[toR][toC] = {
            type: piece.type === 'pawn' && (toR === 0 || toR === 7) ? 'queen' : piece.type,
            color: piece.color,
            hasMoved: true
          };
          let enemyRemainingAfter = 0;
          for (let sr = 0; sr < 8; sr++) {
            for (let sc = 0; sc < 8; sc++) {
              if (simBoard[sr][sc] && simBoard[sr][sc].color === captured.color) {
                enemyRemainingAfter += 1;
              }
            }
          }
          const defenderOutcome = verifyBoardOutcome(captured.color, simBoard);
          if (
            enemyRemainingAfter === 0 ||
            defenderOutcome.status === 'king_captured' ||
            defenderOutcome.status === 'checkmate'
          ) {
            isEpicFinisher = true;
          }
        }
      }
      isAnimatingMove = true;
      activeCamTransition = null;
      clearSquareHighlights();
      selectedSquare = null;
      validMoves = [];

      // Broadcast to multiplayer room (cloud API + static BroadcastChannel/localStorage fallback)
      if (gameMode === 'multi' && roomCode && !options.fromRemote) {
        sendMultiplayerMove({
          playerToken,
          color: piece.color,
          from: { r: fromR, c: fromC },
          to: { r: toR, c: toC },
          promotion: 'queen'
        });
      }

      const startPos = boardToWorld(fromR, fromC);
      const endPos = boardToWorld(toR, toC);
      const dx = endPos.x - startPos.x;
      const dz = endPos.z - startPos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const moveHeading = Math.atan2(dx, dz);
      piece.mesh.rotation.y = moveHeading;
      playPieceClip(piece, 'Move', true, 0.10);
      soundService.playStoneSlide();

      // Detect Castling (King moves 2 files horizontally: e1->g1/c1 or e8->g8/c8) and animate the Rook simultaneously
      const isCastling = piece.type === 'king' && fromR === toR && Math.abs(toC - fromC) === 2;
      const castleRookFromC = isCastling ? (toC > fromC ? 7 : 0) : -1;
      const castleRookToC = isCastling ? (toC > fromC ? 5 : 3) : -1;
      const castleRook = isCastling ? boardState[fromR][castleRookFromC] : null;
      const castleRookStartPos = castleRook ? boardToWorld(fromR, castleRookFromC) : null;
      const castleRookEndPos = castleRook ? boardToWorld(fromR, castleRookToC) : null;
      if (castleRook && castleRook.mesh) {
        const rDx = castleRookEndPos.x - castleRookStartPos.x;
        const rDz = castleRookEndPos.z - castleRookStartPos.z;
        castleRook.mesh.rotation.y = Math.atan2(rDx, rDz);
        playPieceClip(castleRook, 'Move', true, 0.10);
      }

      // Defending enemy statue turns to face the incoming attacker shield-to-shield
      if (isCapture && captured && captured.mesh) {
        captured.mesh.rotation.y = Math.atan2(-dx, -dz);
      }

      // Full Concrete Standoff Distance for Melee Strike (0.36m for multi-square captures, scaled to 0.76*dist for 1-square captures so attacker always steps forward)
      const stopOffset = isCapture ? Math.min(MELEE_STANDOFF, dist * 0.76) : 0;
      const strikePos = new THREE.Vector3(
        endPos.x - dirX * stopOffset,
        BOARD_SURFACE_Y,
        endPos.z - dirZ * stopOffset
      );

      // Collect all bystander pieces (both friendly and enemy) on the board for concrete collision avoidance
      const bystanders = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const other = boardState[r][c];
          if (other && other !== piece && other !== captured && other.mesh) {
            bystanders.push({
              piece: other,
              homePos: boardToWorld(r, c),
              height: PIECE_HEIGHTS[other.type] || 0.45
            });
          }
        }
      }

      // Pre-analyze Knight path vs bystanders so Knights cleanly skirt single blockers or vault high over walls
      const segDx = (isCapture ? strikePos.x : endPos.x) - startPos.x;
      const segDz = (isCapture ? strikePos.z : endPos.z) - startPos.z;
      const segLen = Math.hypot(segDx, segDz) || 0.001;
      const segUx = segDx / segLen;
      const segUz = segDz / segLen;
      const segPerpX = -segUz;
      const segPerpZ = segUx;

      let knightLateralSign = 0;
      let knightVaultPeak = 0;
      if (piece.type === 'knight') {
        let blockedPosSide = false;
        let blockedNegSide = false;
        let maxBlockerHeight = 0;
        for (const b of bystanders) {
          const relX = b.homePos.x - startPos.x;
          const relZ = b.homePos.z - startPos.z;
          const proj = relX * segUx + relZ * segUz;
          if (proj > 0.04 && proj < segLen - 0.04) {
            const signedPerp = relX * segPerpX + relZ * segPerpZ;
            if (Math.abs(signedPerp) < MIN_PIECE_SEP) {
              if (signedPerp >= 0) blockedPosSide = true;
              if (signedPerp <= 0) blockedNegSide = true;
              if (b.height > maxBlockerHeight) maxBlockerHeight = b.height;
            }
          }
        }
        if (blockedPosSide && !blockedNegSide) {
          knightLateralSign = -1; // Skirt cleanly around the open -perp channel
        } else if (blockedNegSide && !blockedPosSide) {
          knightLateralSign = 1;  // Skirt cleanly around the open +perp channel
        } else if (blockedPosSide && blockedNegSide) {
          // Solid wall of pieces across both L-channels: vault high above the tallest blocker's crown/helmet
          knightVaultPeak = maxBlockerHeight + 0.09;
        }
      }

      function resetBystandersToHome() {
        for (const b of bystanders) {
          b.piece.mesh.position.copy(b.homePos);
        }
      }

      // Concrete 3D Trajectory Solver: enforces zero mesh intersection against all friendly & enemy bystanders
      const isDiagonalSlide =
        Math.abs(toR - fromR) === Math.abs(toC - fromC) &&
        Math.abs(toR - fromR) >= 1 &&
        piece.type !== 'knight';

      function applyConcreteTrajectory(u, fromVec, toVec) {
        const ease = isCapture ? (0.28 * u + 0.72 * easeInOutCubic(u)) : easeInOutCubic(u);
        let bx = fromVec.x + (toVec.x - fromVec.x) * ease;
        let bz = fromVec.z + (toVec.z - fromVec.z) * ease;
        let by = BOARD_SURFACE_Y;

        const archSin = Math.sin(u * Math.PI);

        if (piece.type === 'knight') {
          if (knightLateralSign !== 0) {
            // Curve horizontally through the open L-corridor
            bx += segPerpX * knightLateralSign * 0.165 * archSin;
            bz += segPerpZ * knightLateralSign * 0.165 * archSin;
            by = BOARD_SURFACE_Y + archSin * 0.06;
          } else if (knightVaultPeak > 0) {
            // Broad, high stone-steed vault that clears the full height of blocking pieces
            by = BOARD_SURFACE_Y + Math.pow(archSin, 0.65) * knightVaultPeak;
          } else {
            by = BOARD_SURFACE_Y + archSin * 0.06;
          }
        }

        // Check every bystander (friendly or enemy) for concrete 3D non-penetration
        const effectiveMinSep = isDiagonalSlide ? 0.262 : MIN_PIECE_SEP;
        for (const b of bystanders) {
          const hx = b.homePos.x;
          const hz = b.homePos.z;
          const dHomeX = bx - hx;
          const dHomeZ = bz - hz;
          const dHome = Math.hypot(dHomeX, dHomeZ);

          // If the moving piece is already vertically above this bystander's top + 2.5cm margin, no horizontal push needed
          if (by >= BOARD_SURFACE_Y + b.height + 0.025) {
            b.piece.mesh.position.copy(b.homePos);
            continue;
          }

          // When squeezing diagonally between adjacent pieces, bystanders subtly yield outward within their square
          if (dHome < 0.36 && dHome > 0.001 && knightVaultPeak === 0) {
            const yieldProx = Math.max(0, (0.36 - dHome) / 0.36) * archSin;
            const yieldDist = Math.min(0.068, yieldProx * 0.082);
            b.piece.mesh.position.set(
              hx - (dHomeX / dHome) * yieldDist,
              BOARD_SURFACE_Y,
              hz - (dHomeZ / dHome) * yieldDist
            );
          } else {
            b.piece.mesh.position.copy(b.homePos);
          }

          // Hard concrete cylinder separation against bystander's instantaneous position
          const curBx = b.piece.mesh.position.x;
          const curBz = b.piece.mesh.position.z;
          const sepX = bx - curBx;
          const sepZ = bz - curBz;
          const sepDist = Math.hypot(sepX, sepZ);

          if (sepDist < effectiveMinSep) {
            if (piece.type === 'knight' && knightVaultPeak > 0) {
              // Ensure Knight pedestal bottom clears the blocker's crown/helmet
              by = Math.max(by, BOARD_SURFACE_Y + b.height + 0.03);
            } else if (sepDist > 0.0001) {
              const push = effectiveMinSep - sepDist;
              bx += (sepX / sepDist) * push;
              bz += (sepZ / sepDist) * push;
            } else {
              bx += segPerpX * effectiveMinSep;
              bz += segPerpZ * effectiveMinSep;
            }
          }
        }

        piece.mesh.position.set(bx, by, bz);
      }

      // Save Player Camera State for Smooth Eased Entry & Return
      const savedCamPos = camera.position.clone();
      const savedTarget = orbitControls.target.clone();

      // Calculate Optimal Unobstructed 3/4 Duel Camera Angle
      const midPoint = new THREE.Vector3(
        (strikePos.x + endPos.x) * 0.5,
        BOARD_SURFACE_Y + 0.32,
        (strikePos.z + endPos.z) * 0.5
      );

      // Score both perpendicular sides for foreground bystander occlusion across both mid and close camera poses
      const perpA = new THREE.Vector3(-dirZ, 0, dirX);
      const perpB = new THREE.Vector3(dirZ, 0, -dirX);
      const camFromMid = new THREE.Vector3().subVectors(savedCamPos, midPoint);
      const prefPerp = camFromMid.dot(perpA) >= 0 ? perpA : perpB;
      const altPerp = prefPerp === perpA ? perpB : perpA;

      function scoreDuelPerpOcclusion(perpVec) {
        let penalty = 0;
        const probes = [
          { perpMul: 1.24, dirMul: -0.34 },
          { perpMul: 0.92, dirMul: 0.14 }
        ];
        for (const pr of probes) {
          const camX = midPoint.x + perpVec.x * pr.perpMul + dirX * pr.dirMul;
          const camZ = midPoint.z + perpVec.z * pr.perpMul + dirZ * pr.dirMul;
          const rayX = midPoint.x - camX;
          const rayZ = midPoint.z - camZ;
          const rayLenSq = Math.max(0.0001, rayX * rayX + rayZ * rayZ);
          for (const b of bystanders) {
            const bPos = b.piece && b.piece.mesh ? b.piece.mesh.position : b.homePos;
            if (!bPos) continue;
            const px = bPos.x - camX;
            const pz = bPos.z - camZ;
            const t = (px * rayX + pz * rayZ) / rayLenSq;
            if (t > 0.10 && t < 0.98) {
              const cx = camX + rayX * t;
              const cz = camZ + rayZ * t;
              const distB = Math.hypot(bPos.x - cx, bPos.z - cz);
              if (distB < 0.44) {
                penalty += (0.44 - distB) * 12.0;
              }
            }
          }
        }
        return penalty;
      }

      const chosenPerp =
        scoreDuelPerpOcclusion(prefPerp) > scoreDuelPerpOcclusion(altPerp) + 0.25 ? altPerp : prefPerp;

      // Continuous Quadratic Bezier 3/4 orbit-and-dolly arc (savedCamPos -> duelCamMid -> duelCamClose)
      // so the attack camera glides in a single unbroken C-infinity sweep across approach + strike without ever stalling at tApproach
      const duelCamMid = new THREE.Vector3(
        midPoint.x + chosenPerp.x * 1.34 - dirX * 0.44,
        BOARD_SURFACE_Y + 0.96,
        midPoint.z + chosenPerp.z * 1.34 - dirZ * 0.44
      );
      const duelCamClose = new THREE.Vector3(
        midPoint.x + chosenPerp.x * 0.92 + dirX * 0.18,
        BOARD_SURFACE_Y + 0.74,
        midPoint.z + chosenPerp.z * 0.92 + dirZ * 0.18
      );
      const duelTargetStart = new THREE.Vector3(
        strikePos.x + dirX * 0.10,
        BOARD_SURFACE_Y + 0.34,
        strikePos.z + dirZ * 0.10
      );
      const duelTargetEnd = new THREE.Vector3(
        endPos.x - dirX * 0.05,
        BOARD_SURFACE_Y + 0.30,
        endPos.z - dirZ * 0.05
      );

      function evalQuadraticBezier(outVec, p0, p1, p2, t) {
        const inv = 1 - t;
        const c0 = inv * inv;
        const c1 = 2 * inv * t;
        const c2 = t * t;
        outVec.set(
          c0 * p0.x + c1 * p1.x + c2 * p2.x,
          c0 * p0.y + c1 * p1.y + c2 * p2.y,
          c0 * p0.z + c1 * p1.z + c2 * p2.z
        );
      }

      if (isCapture) {
        activeDuelSavedCam = {
          pos: savedCamPos.clone(),
          target: savedTarget.clone()
        };
        orbitControls.enabled = false;
        cameraTelemetry.lastAttackSamples = [];
        cameraTelemetry.attackCount += 1;
        cameraTelemetry.maxStepDelta = 0;
        cameraTelemetry.minCombatSeparation = Infinity;
      } else {
        cameraTelemetry.lastSpaceMoveSamples = [];
      }

      // Distance-scaled piece movement duration (slowed by ~12-18% + scaled per square so 4-5 space Bishop/Rook/Queen glides feel weighty and unhurried):
      // - 1 square move: 0.64s
      // - 4-5 square move: 1.10s - 1.29s
      const squaresMoved = Math.max(1, Math.hypot(toR - fromR, toC - fromC));
      const stdMoveDuration = Number((0.64 + Math.max(0, squaresMoved - 1) * 0.14).toFixed(3));
      const atkProfile = ATTACK_SYNC_PROFILES[piece.type] || ATTACK_SYNC_PROFILES.queen;
      const SWING_START_CLIP_TIME = atkProfile.swingStartClip;
      const CONTACT_CLIP_TIME = atkProfile.contactClip; // Weapon physically strikes defender, triggering flash & flinch
      const BLOW_CLIP_TIME = atkProfile.blowClip;       // After visible weapon impact, defender explodes into stone shards
      const tApproach = isCapture
        ? Number((0.66 + Math.max(0, squaresMoved - 1) * 0.125).toFixed(3))
        : stdMoveDuration;
      const tContact = isCapture ? (tApproach + CONTACT_CLIP_TIME / atkProfile.timeScale) : stdMoveDuration;
      const tImpact = isCapture ? (tApproach + BLOW_CLIP_TIME / atkProfile.timeScale) : stdMoveDuration;
      const tStrikeDone = isCapture ? (tImpact + (isEpicFinisher ? 1.45 : 0.48)) : stdMoveDuration;
      // Slower, distance-aware post-attack camera return (~1.30s - 1.60s instead of 0.64s)
      const camReturnDist = savedCamPos.distanceTo(duelCamClose);
      const returnDuration = isCapture ? Number((1.18 + Math.min(0.42, camReturnDist * 0.10)).toFixed(3)) : 0;
      const totalDuration = isCapture ? (tStrikeDone + returnDuration) : stdMoveDuration;

      if (!isCapture) {
        cameraTelemetry.lastSpaceMoveDuration = stdMoveDuration;
        cameraTelemetry.lastSquaresMoved = Number(squaresMoved.toFixed(3));
      } else {
        cameraTelemetry.lastCaptureTiming = {
          pieceType: piece.type,
          squaresMoved: Number(squaresMoved.toFixed(3)),
          tApproach: Number(tApproach.toFixed(3)),
          tContact: Number(tContact.toFixed(3)),
          tImpact: Number(tImpact.toFixed(3)),
          tStrikeDone: Number(tStrikeDone.toFixed(3)),
          returnDuration: Number(returnDuration.toFixed(3)),
          totalDuration: Number(totalDuration.toFixed(3))
        };
      }

      let elapsed = 0;
      let trailSpawnAccum = 0;
      let attackAnimStarted = false;
      let defenderFlinchTriggered = false;
      let shatterTriggered = false;
      let impactActualTime = tImpact;
      const postShatterPiecePos = strikePos.clone();
      const postStrikePiecePos = strikePos.clone();
      let prevCamPos = camera.position.clone();
      let prevPiecePos = piece.mesh.position.clone();

      function finishMove() {
        resetBoardDeformation();
        resetBystandersToHome();

        if (guardianShieldDeflected && captured) {
          boardState[fromR][fromC] = piece;
          boardState[toR][toC] = captured;
          piece.r = fromR;
          piece.c = fromC;
          if (piece.mesh) {
            piece.mesh.position.copy(startPos);
            piece.mesh.rotation.y = piece.color === 'w' ? Math.PI : 0;
          }
          playPieceClip(piece, 'Idle', true, 0.18);
          if (captured.mesh) {
            captured.mesh.position.copy(endPos);
            captured.mesh.rotation.y = captured.color === 'w' ? Math.PI : 0;
          }
          playPieceClip(captured, 'Idle', true, 0.18);
          activeGuardianShields[captured.color] = null;
          rebuildGuardianShieldMeshes();
          activeDuelSavedCam = null;
          camera.position.copy(savedCamPos);
          orbitControls.target.copy(savedTarget);
          orbitControls.enabled = true;
          orbitControls.update();
          currentTurn = currentTurn === 'w' ? 'b' : 'w';
          isAnimatingMove = false;
          updateTurnUI();
          dispatchEnergyUpdate();
          maybeScheduleAIMove();
          return;
        }

        boardState[fromR][fromC] = null;
        boardState[toR][toC] = piece;
        piece.r = toR;
        piece.c = toC;
        piece.hasMoved = true;

        if (
          activeGuardianShields[piece.color] &&
          activeGuardianShields[piece.color].r === fromR &&
          activeGuardianShields[piece.color].c === fromC
        ) {
          activeGuardianShields[piece.color] = { r: toR, c: toC };
        }

        if (isCastling && castleRook) {
          boardState[fromR][castleRookFromC] = null;
          boardState[fromR][castleRookToC] = castleRook;
          castleRook.r = fromR;
          castleRook.c = castleRookToC;
          castleRook.hasMoved = true;
          if (castleRook.mesh) {
            castleRook.mesh.position.copy(castleRookEndPos);
            castleRook.mesh.rotation.y = castleRook.color === 'w' ? Math.PI : 0;
          }
          playPieceClip(castleRook, 'Idle', true, 0.18);
        }

        // Pawn Promotion to Queen
        if (piece.type === 'pawn' && (toR === 0 || toR === 7)) {
          scene.remove(piece.mesh);
          const promoted = instantiatePiece('queen', piece.color, toR, toC);
          promoted.hasMoved = true;
          boardState[toR][toC] = promoted;
        } else {
          piece.mesh.position.copy(endPos);
          piece.mesh.rotation.y = piece.color === 'w' ? Math.PI : 0;
          playPieceClip(piece, 'Idle', true, 0.18);
        }
        rebuildGuardianShieldMeshes();

        if (isCapture) {
          if (piece.color === 'w') capturedByWhite += 1;
          else capturedByBlack += 1;
          if (!options.isReplay && captured) {
            const gain = Math.max(10, Math.min(100, Number(liveMatchSettings.captureEnergyPerKill) || 34));
            const prevE = captureEnergyByColor[piece.color] || 0;
            const nextE = Math.min(100, prevE + gain);
            captureEnergyByColor[piece.color] = nextE;
            if (prevE < 100 && nextE >= 100) {
              soundService.playEnergyCharged();
            }
          }
          activeDuelSavedCam = null;
          camera.position.copy(savedCamPos);
          orbitControls.target.copy(savedTarget);
          orbitControls.enabled = true;
          orbitControls.update();
        } else {
          soundService.playMove();
        }

        // -------------------------------------------------------------
        // 1. Direct King Capture Check (Takes Priority Over All Rules)
        // -------------------------------------------------------------
        const capturedWasKing = Boolean(captured && captured.type === 'king');
        const whiteHasKing = hasKingOnBoard('w', boardState);
        const blackHasKing = hasKingOnBoard('b', boardState);
        if (capturedWasKing || !whiteHasKing || !blackHasKing) {
          const winnerCol = !blackHasKing ? 'w' : !whiteHasKing ? 'b' : piece.color;
          const defeatedCol = winnerCol === 'w' ? 'b' : 'w';
          currentTurn = defeatedCol;
          isAnimatingMove = false;
          if (!options.isReplay) {
            const preEntry = moveHistory[moveHistory.length - 1];
            const prevBlunder = moveHistory.length >= 2 ? moveHistory[moveHistory.length - 2]?.move : null;
            lastFatalMistakeContext = {
              reason: 'king_captured',
              winnerColor: winnerCol,
              defeatedColor: defeatedCol,
              preFatalSnapshot: preEntry?.snapshot || null,
              fatalMove: { fromR, fromC, toR, toC, color: piece.color },
              kingSquare: { r: toR, c: toC },
              blunderMove: prevBlunder && prevBlunder.color === defeatedCol ? { ...prevBlunder } : null
            };
          }
          triggerKingCapturedEnd(winnerCol, defeatedCol);
          updateTurnUI();
          return;
        }

        // -------------------------------------------------------------
        // 2. Solo King Rule (10 Moves Limit)
        // -------------------------------------------------------------
        let whiteCount = 0;
        let blackCount = 0;
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p) {
              if (p.color === 'w') whiteCount++;
              else if (p.color === 'b') blackCount++;
            }
          }
        }

        let soloKingEnded = false;
        if (whiteCount === 1 && blackCount === 1) {
          gameOver = true;
          triggerSoloKingEnd('both');
          soloKingEnded = true;
        } else if (whiteCount === 1 && blackCount > 1) {
          if (!soloKingState.active || soloKingState.color !== 'w') {
            soloKingState.active = true;
            soloKingState.color = 'w';
            soloKingState.movesRemaining = 10;
            soloKingState.totalMovesUsed = 0;
          } else if (piece.color === 'w') {
            soloKingState.movesRemaining = Math.max(0, soloKingState.movesRemaining - 1);
            soloKingState.totalMovesUsed += 1;
            if (soloKingState.movesRemaining <= 0) {
              triggerSoloKingEnd('w');
              soloKingEnded = true;
            }
          }
        } else if (blackCount === 1 && whiteCount > 1) {
          if (!soloKingState.active || soloKingState.color !== 'b') {
            soloKingState.active = true;
            soloKingState.color = 'b';
            soloKingState.movesRemaining = 10;
            soloKingState.totalMovesUsed = 0;
          } else if (piece.color === 'b') {
            soloKingState.movesRemaining = Math.max(0, soloKingState.movesRemaining - 1);
            soloKingState.totalMovesUsed += 1;
            if (soloKingState.movesRemaining <= 0) {
              triggerSoloKingEnd('b');
              soloKingEnded = true;
            }
          }
        } else {
          soloKingState.active = false;
          soloKingState.color = null;
          soloKingState.movesRemaining = 10;
          soloKingState.totalMovesUsed = 0;
        }

        currentTurn = currentTurn === 'w' ? 'b' : 'w';
        isAnimatingMove = false;
        updateTurnUI();
        dispatchEnergyUpdate();
        if (!soloKingEnded && !gameOver) {
          maybeScheduleAIMove();
        }
      }

      function stepMove(dt) {
        elapsed += dt;
        const trailCfg = MOVE_TRAIL_CONFIGS[activeMoveTrail];
        if (trailCfg && piece.mesh) {
          trailSpawnAccum += dt;
          if (trailSpawnAccum >= trailCfg.rate) {
            trailSpawnAccum = 0;
            spawnMoveTrailSpark(piece.mesh.position, activeMoveTrail);
          }
        }

        if (!isCapture) {
          const u = Math.min(1, elapsed / totalDuration);
          applyConcreteTrajectory(u, startPos, endPos);
          if (isCastling && castleRook && castleRook.mesh) {
            const rEase = easeInOutCubic(u);
            castleRook.mesh.position.set(
              castleRookStartPos.x + (castleRookEndPos.x - castleRookStartPos.x) * rEase,
              BOARD_SURFACE_Y + Math.sin(u * Math.PI) * 0.05,
              castleRookStartPos.z + (castleRookEndPos.z - castleRookStartPos.z) * rEase
            );
          }
          const pDelta = piece.mesh.position.distanceTo(prevPiecePos);
          prevPiecePos.copy(piece.mesh.position);
          cameraTelemetry.lastSpaceMoveSamples.push({
            t: Number(elapsed.toFixed(3)),
            u: Number(u.toFixed(3)),
            piecePos: [
              Number(piece.mesh.position.x.toFixed(3)),
              Number(piece.mesh.position.y.toFixed(3)),
              Number(piece.mesh.position.z.toFixed(3))
            ],
            pieceStep: Number(pDelta.toFixed(4))
          });
          if (u >= 1) {
            finishMove();
            return true;
          }
          return false;
        }

        // Capture Sequence with Continuous C-infinity Quadratic Bezier Camera & Zero-Freeze Piece Choreography
        let phaseName = 'approach';
        if (elapsed <= tStrikeDone) {
          // Single unbroken C-infinity camera arc across both approach and strike (never stops at tApproach!)
          const uActive = Math.min(1, elapsed / tStrikeDone);
          const sActive = 0.38 * uActive + 0.62 * easeInOutCubic(uActive);
          evalQuadraticBezier(camera.position, savedCamPos, duelCamMid, duelCamClose, sActive);
          evalQuadraticBezier(orbitControls.target, savedTarget, duelTargetStart, duelTargetEnd, sActive);

          if (elapsed <= tApproach) {
            // Phase 1: Smooth Glide-In to Concrete Standoff Position
            phaseName = 'approach';
            const u = Math.min(1, elapsed / tApproach);
            applyConcreteTrajectory(u, startPos, strikePos);
          } else {
            // Phase 2: Rigged Attack (Continuous Stalk -> Physical Weapon Impact -> Shatter Burst -> Follow-Through Advance)
            phaseName = 'strike';
            if (!attackAnimStarted) {
              attackAnimStarted = true;
              playPieceClip(piece, 'Attack', false, 0.08);
            }

            // Keep any bystanders immediately adjacent to strikePos yielded slightly outward during the weapon swing
            for (const b of bystanders) {
              const dxB = strikePos.x - b.homePos.x;
              const dzB = strikePos.z - b.homePos.z;
              const dB = Math.hypot(dxB, dzB);
              if (dB < 0.42 && dB > 0.001) {
                const yieldDist = ((0.42 - dB) / 0.42) * 0.068;
                b.piece.mesh.position.set(
                  b.homePos.x - (dxB / dB) * yieldDist,
                  BOARD_SURFACE_Y,
                  b.homePos.z - (dzB / dB) * yieldDist
                );
              } else {
                b.piece.mesh.position.copy(b.homePos);
              }
            }

            const atkClipTime = (elapsed - tApproach) * atkProfile.timeScale;

            // Keep attacker continuously moving forward during wind-up stalk, downward strike, and post-shatter follow-through
            if (!shatterTriggered && captured && captured.mesh) {
              const stalkLead = 0.028;
              let lungeOffset = 0;
              if (atkClipTime < SWING_START_CLIP_TIME) {
                const windupProgress = Math.min(1, atkClipTime / Math.max(0.05, SWING_START_CLIP_TIME));
                lungeOffset = windupProgress * stalkLead;
              } else {
                const slashPhase = Math.min(
                  1,
                  (atkClipTime - SWING_START_CLIP_TIME) / Math.max(0.05, BLOW_CLIP_TIME - SWING_START_CLIP_TIME)
                );
                lungeOffset =
                  stalkLead +
                  Math.sin(slashPhase * Math.PI * 0.85) * Math.max(0.018, atkProfile.maxLunge - stalkLead);
              }
              piece.mesh.position.set(
                strikePos.x + dirX * lungeOffset,
                BOARD_SURFACE_Y,
                strikePos.z + dirZ * lungeOffset
              );
              if (atkClipTime < CONTACT_CLIP_TIME) {
                captured.mesh.position.copy(endPos);
              } else {
                // Weapon makes physical impact on defender before defender bursts
                const shoveProgress = Math.min(
                  1,
                  (atkClipTime - CONTACT_CLIP_TIME) / Math.max(0.04, BLOW_CLIP_TIME - CONTACT_CLIP_TIME)
                );
                const shoveDist = shoveProgress * 0.045;
                captured.mesh.position.set(
                  endPos.x + dirX * shoveDist,
                  BOARD_SURFACE_Y,
                  endPos.z + dirZ * shoveDist
                );
              }

              const curSep = piece.mesh.position.distanceTo(captured.mesh.position);
              if (curSep < (cameraTelemetry.minCombatSeparation ?? Infinity)) {
                cameraTelemetry.minCombatSeparation = Number(curSep.toFixed(3));
              }
            }

            // Contact: weapon physically strikes defender
            if (
              !defenderFlinchTriggered &&
              (atkClipTime >= CONTACT_CLIP_TIME || elapsed >= tContact + 0.06)
            ) {
              defenderFlinchTriggered = true;
              if (captured) {
                playPieceClip(captured, 'Shatter', false, 0.04);
                soundService.playStoneCrack();
                impactFlashLight.position.set(
                  endPos.x - dirX * 0.08,
                  BOARD_SURFACE_Y + 0.28,
                  endPos.z - dirZ * 0.08
                );
                impactFlashLight.intensity = isEpicFinisher ? 6.8 : 4.5;
              }
            }

            // Blow Burst: after visible weapon impact & follow-through, defender explodes (or deflects if Guardian Shielded!)
            if (!shatterTriggered && (atkClipTime >= BLOW_CLIP_TIME || elapsed >= tImpact + 0.06)) {
              shatterTriggered = true;
              impactActualTime = elapsed;
              postShatterPiecePos.copy(piece.mesh.position);
              if (guardianShieldDeflected && captured && captured.mesh) {
                activeGuardianShields[captured.color] = null;
                rebuildGuardianShieldMeshes();
                spawnGuardianDeflectVfx(endPos);
                soundService.playGuardianDeflect();
                window.dispatchEvent(
                  new CustomEvent('wizardchess:guardiandeflect', {
                    detail: {
                      defenderColor: captured.color,
                      attackerColor: piece.color,
                      r: toR,
                      c: toC
                    }
                  })
                );
              } else if (captured && captured.mesh) {
                const shatterOrigin = captured.mesh.position.clone();
                scene.remove(captured.mesh);
                spawnStoneShatter(shatterOrigin, captured.color, captured.type === 'king' || isEpicFinisher);
                soundService.playCapture();
                if (isEpicFinisher) {
                  const themeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
                  const fxSparkHex = CAPTURE_FX_SPARKS[activeCaptureFx] ?? themeCfg.sparkColor;
                  const primaryFxHex = fxSparkHex || themeCfg.flashColor || 0xf5d76e;
                  epicFinisherState.active = true;
                  epicFinisherState.phase = 'finisher';
                  epicFinisherState.defeatedColor = captured.color;
                  spawnEpicFinisherVfx(shatterOrigin, captured.color, primaryFxHex);
                  soundService.playEpicFinisher();
                }
              }
            }

            // Immediately after shattering defender (or bouncing off shield), attacker glides smoothly
            if (shatterTriggered) {
              const postStrikeSpan = Math.max(0.08, tStrikeDone - impactActualTime);
              const uFollow = Math.min(1, Math.max(0, (elapsed - impactActualTime) / postStrikeSpan));
              if (guardianShieldDeflected) {
                piece.mesh.position.lerpVectors(postShatterPiecePos, startPos, uFollow * 0.42);
              } else {
                piece.mesh.position.lerpVectors(postShatterPiecePos, endPos, uFollow * 0.38);
              }
              postStrikePiecePos.copy(piece.mesh.position);
              if (isEpicFinisher && !guardianShieldDeflected) {
                updateEpicBoardFinisher(uFollow, endPos);
              }
            }

            // Subtle damped perpendicular impact vibration right when the blow shatters the defender
            if (shatterTriggered && elapsed >= impactActualTime && elapsed <= impactActualTime + (isEpicFinisher ? 0.38 : 0.26)) {
              const shakeSpan = isEpicFinisher ? 0.38 : 0.26;
              const shakeProgress = (elapsed - impactActualTime) / shakeSpan;
              const decay = (1 - shakeProgress) * (1 - shakeProgress);
              const amp = (isEpicFinisher ? 0.032 : 0.024) * decay;
              camera.position.y += Math.sin(shakeProgress * Math.PI * 9) * amp;
            }
          }
        } else {
          // Phase 3: Complete Advance onto Captured Square (or Bounce Back) & Smooth Unhurried Camera Ease-Back
          phaseName = 'return';
          if (epicFinisherState.active) {
            resetBoardDeformation();
          }
          const uReturn = Math.min(1, (elapsed - tStrikeDone) / Math.max(0.1, totalDuration - tStrikeDone));
          const easeRet = easeInOutCubic(uReturn);
          const pieceAdvanceBlend = 0.35 * uReturn + 0.65 * easeRet;

          piece.mesh.position.lerpVectors(
            postStrikePiecePos,
            guardianShieldDeflected ? startPos : endPos,
            pieceAdvanceBlend
          );
          camera.position.lerpVectors(duelCamClose, savedCamPos, easeRet);
          orbitControls.target.lerpVectors(duelTargetEnd, savedTarget, easeRet);
        }

        camera.lookAt(orbitControls.target);

        const stepDelta = camera.position.distanceTo(prevCamPos);
        const pieceStepDelta = piece.mesh.position.distanceTo(prevPiecePos);
        if (stepDelta > cameraTelemetry.maxStepDelta) {
          cameraTelemetry.maxStepDelta = stepDelta;
        }
        prevCamPos.copy(camera.position);
        prevPiecePos.copy(piece.mesh.position);

        cameraTelemetry.lastAttackSamples.push({
          t: Number(elapsed.toFixed(3)),
          phase: phaseName,
          camStep: Number(stepDelta.toFixed(4)),
          pieceStep: Number(pieceStepDelta.toFixed(4)),
          pos: [
            Number(camera.position.x.toFixed(3)),
            Number(camera.position.y.toFixed(3)),
            Number(camera.position.z.toFixed(3))
          ],
          target: [
            Number(orbitControls.target.x.toFixed(3)),
            Number(orbitControls.target.y.toFixed(3)),
            Number(orbitControls.target.z.toFixed(3))
          ],
          piecePos: [
            Number(piece.mesh.position.x.toFixed(3)),
            Number(piece.mesh.position.y.toFixed(3)),
            Number(piece.mesh.position.z.toFixed(3))
          ]
        });

        if (elapsed >= totalDuration) {
          finishMove();
          return true;
        }
        return false;
      }

      activeMoveTweens.push(stepMove);
      return true;
    }

    const activeMoveTweens = [];

    // =========================================================================
    // Single-Player Tactical AI (Auto-Plays Opponent Turn + Manual AI Button)
    // =========================================================================
    function chooseSmartAIMove(color) {
      return chooseTacticalAIMove(color, boardState);
    }

    function triggerAIMoveNow() {
      if (isAnimatingMove || gameOver) return false;
      const chosen = chooseSmartAIMove(currentTurn);
      if (!chosen) return false;
      return executeChessMove(chosen.fromR, chosen.fromC, chosen.toR, chosen.toC);
    }

    function maybeScheduleAIMove() {
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (gameOver || isAnimatingMove || preMoveHighlightTask) return;
      if (scriptedGameActive) return;
      if (gameMode !== 'single' || !aiAutoPlay) return;

      const aiColor = playerColor === 'w' ? 'b' : 'w';
      if (currentTurn === aiColor) {
        aiTimer = setTimeout(() => {
          aiTimer = null;
          if (
            !scriptedGameActive &&
            gameMode === 'single' &&
            currentTurn === aiColor &&
            !isAnimatingMove &&
            !gameOver
          ) {
            triggerAIMoveNow();
          }
        }, 540);
      }
    }

    // =========================================================================
    // Feature 3 (3a, 3b, 3c): Chess Notation Parser & Step-Through Choreography
    // =========================================================================
    function createInitialVirtualBoard() {
      const b = Array.from({ length: 8 }, () => Array(8).fill(null));
      const backRow = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
      for (let c = 0; c < 8; c++) {
        b[7][c] = { type: backRow[c], color: 'w', hasMoved: false };
        b[6][c] = { type: 'pawn', color: 'w', hasMoved: false };
        b[1][c] = { type: 'pawn', color: 'b', hasMoved: false };
        b[0][c] = { type: backRow[c], color: 'b', hasMoved: false };
      }
      return b;
    }

    function getVirtualLegalMovesForSquare(r, c, vBoard) {
      const piece = vBoard[r][c];
      if (!piece) return [];
      const pseudo = getPseudoMovesForPiece(r, c, vBoard);
      const legal = [];
      for (const m of pseudo) {
        const savedTarget = vBoard[m.r][m.c];
        vBoard[m.r][m.c] = piece;
        vBoard[r][c] = null;
        const inCheck = isKingInCheck(piece.color, vBoard);
        vBoard[r][c] = piece;
        vBoard[m.r][m.c] = savedTarget;
        if (!inCheck) legal.push(m);
      }
      return legal;
    }

    function parseNotationToMoves(notationText) {
      const cleaned = String(notationText || '')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/;[^\n]*/g, ' ')
        .replace(/\([^)]*\)/g, ' ');

      const rawTokens = cleaned
        .split(/\s+/)
        .map((t) => t.replace(/^\d+\.+/g, '').trim())
        .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*|\d+\.?)$/.test(t));

      const vBoard = createInitialVirtualBoard();
      let turn = 'w';
      const parsedMoves = [];
      const promoMap = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
      const sanPieceMap = { N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king', P: 'pawn' };

      for (const rawTok of rawTokens) {
        let tok = rawTok.replace(/[+#!?]+$/g, '');
        if (!tok) continue;

        let matched = null;

        // 1. Castling (O-O / 0-0 / O-O-O / 0-0-0)
        if (/^(O-O-O|0-0-0|O-O|0-0)$/i.test(tok)) {
          const isQueenside = tok.length >= 5;
          const kr = turn === 'w' ? 7 : 0;
          const fromC = 4;
          const toC = isQueenside ? 2 : 6;
          if (vBoard[kr][fromC] && vBoard[kr][fromC].type === 'king') {
            matched = {
              fromR: kr,
              fromC,
              toR: kr,
              toC,
              pieceType: 'king',
              capture: false,
              promotion: null,
              castling: isQueenside ? 'q' : 'k'
            };
          }
        }

        // 2. Coordinate / UCI notation (e.g. e2e4, e2-e4, e4xd5, g1f3, e7e8q)
        if (!matched) {
          const uciMatch = tok.match(/^([a-h])([1-8])[-x]?([a-h])([1-8])(?:=?([qrbnQRBN]))?$/);
          if (uciMatch) {
            const fromC = uciMatch[1].charCodeAt(0) - 97;
            const fromR = 8 - parseInt(uciMatch[2], 10);
            const toC = uciMatch[3].charCodeAt(0) - 97;
            const toR = 8 - parseInt(uciMatch[4], 10);
            const promoChar = uciMatch[5] ? uciMatch[5].toLowerCase() : null;
            const p = vBoard[fromR]?.[fromC];
            if (p && p.color === turn) {
              matched = {
                fromR,
                fromC,
                toR,
                toC,
                pieceType: p.type,
                capture: Boolean(vBoard[toR]?.[toC]),
                promotion: promoChar ? promoMap[promoChar] : null
              };
            }
          }
        }

        // 3. Standard Algebraic Notation (SAN: e4, exd5, Nf3, Nc6, Bc4, Qxd5, Nbd7, R1e2, e8=Q)
        if (!matched) {
          let promotion = null;
          const promoEq = tok.match(/=([QRBNqrbn])$/);
          if (promoEq) {
            promotion = promoMap[promoEq[1].toLowerCase()] || 'queen';
            tok = tok.slice(0, -2);
          }

          let pieceType = 'pawn';
          let rest = tok;
          if (/^[NBRQK]/.test(rest)) {
            pieceType = sanPieceMap[rest[0]];
            rest = rest.slice(1);
          } else if (/^P/.test(rest)) {
            pieceType = 'pawn';
            rest = rest.slice(1);
          }

          const destMatch = rest.match(/([a-h])([1-8])$/);
          if (destMatch) {
            const toC = destMatch[1].charCodeAt(0) - 97;
            const toR = 8 - parseInt(destMatch[2], 10);
            const prefix = rest.slice(0, rest.length - 2).replace(/x/g, '');

            let disambigC = null;
            let disambigR = null;
            for (const ch of prefix) {
              if (ch >= 'a' && ch <= 'h') disambigC = ch.charCodeAt(0) - 97;
              else if (ch >= '1' && ch <= '8') disambigR = 8 - parseInt(ch, 10);
            }

            const candidates = [];
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const p = vBoard[r][c];
                if (!p || p.color !== turn || p.type !== pieceType) continue;
                if (disambigC !== null && c !== disambigC) continue;
                if (disambigR !== null && r !== disambigR) continue;
                const legals = getVirtualLegalMovesForSquare(r, c, vBoard);
                const hit = legals.find((m) => m.r === toR && m.c === toC);
                if (hit) {
                  candidates.push({
                    fromR: r,
                    fromC: c,
                    toR,
                    toC,
                    pieceType,
                    capture: Boolean(hit.capture || vBoard[toR][toC]),
                    promotion
                  });
                }
              }
            }
            if (candidates.length > 0) {
              matched = candidates[0];
            }
          }
        }

        if (!matched) {
          console.warn('Could not parse notation token:', rawTok);
          break;
        }

        const movingPiece = vBoard[matched.fromR][matched.fromC];
        vBoard[matched.fromR][matched.fromC] = null;
        if (matched.castling) {
          const kr = matched.fromR;
          if (matched.castling === 'k') {
            vBoard[kr][5] = vBoard[kr][7];
            vBoard[kr][7] = null;
          } else {
            vBoard[kr][3] = vBoard[kr][0];
            vBoard[kr][0] = null;
          }
        }
        const finalType =
          matched.promotion ||
          (movingPiece.type === 'pawn' && (matched.toR === 0 || matched.toR === 7)
            ? 'queen'
            : movingPiece.type);
        vBoard[matched.toR][matched.toC] = {
          type: finalType,
          color: turn,
          hasMoved: true
        };

        parsedMoves.push({
          index: parsedMoves.length,
          ply: parsedMoves.length + 1,
          moveNumber: Math.floor(parsedMoves.length / 2) + 1,
          color: turn,
          san: rawTok,
          fromR: matched.fromR,
          fromC: matched.fromC,
          toR: matched.toR,
          toC: matched.toC,
          pieceType: matched.pieceType,
          capture: matched.capture,
          promotion: matched.promotion || 'queen'
        });

        turn = turn === 'w' ? 'b' : 'w';
      }

      return parsedMoves;
    }

    function updateScriptBarUI() {
      const label = document.getElementById('script-step-label');
      const statusMsg = document.getElementById('script-status-msg');
      const prevBtn = document.getElementById('btn-script-prev');
      const nextBtn = document.getElementById('btn-script-next');

      const total = scriptMoves.length;
      if (label) {
        if (total === 0) {
          label.textContent = `Move ${moveHistory.length}`;
        } else if (scriptDeviated) {
          label.textContent = `Move ${moveHistory.length} • Custom Takeover`;
        } else if (scriptCursor < total) {
          const nextSan = scriptMoves[scriptCursor].san;
          label.textContent = `Step ${scriptCursor}/${total} • Next: ${nextSan}`;
        } else {
          label.textContent = `Step ${total}/${total} (Done)`;
        }
      }
      if (prevBtn) {
        prevBtn.disabled = moveHistory.length === 0 && !preMoveHighlightTask && !isAnimatingMove;
      }
      if (nextBtn) {
        nextBtn.disabled = gameOver || (!scriptDeviated && total > 0 && scriptCursor >= total && !preMoveHighlightTask);
      }
      if (statusMsg && total > 0) {
        if (scriptDeviated) {
          statusMsg.textContent = `Custom takeover active at Move ${moveHistory.length} (Use [ to step back or ] for AI move).`;
        } else {
          statusMsg.textContent = `Loaded ${total} half-moves. Step ${scriptCursor}/${total} ready (Use [ and ] to step, Arrow keys to rotate cam).`;
        }
      }
    }

    const DEFAULT_DIRECTOR_NOTATION =
      '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qd8 4. d4 c6 5. Bc4 h6 6. Nf3 Bg4 7. Bxf7+ Kxf7 8. Ne5+ Ke8 9. Qxg4 Nf6 10. Qg6#';

    function loadNotationScript(notationStr, options = {}) {
      const parsed = parseNotationToMoves(notationStr);
      scriptMoves = parsed;
      scriptCursor = 0;
      scriptDeviated = false;
      scriptedGameActive = parsed.length > 0;
      const inputEl = document.getElementById('input-notation');
      if (inputEl && notationStr) {
        inputEl.value = notationStr;
      }
      resetChessBoard(Boolean(options.orientCamera), true);
      updateScriptBarUI();
      return {
        ok: parsed.length > 0,
        count: parsed.length,
        moves: parsed
      };
    }

    function completeCurrentMoveImmediately() {
      if (preMoveHighlightTask) {
        const mv = preMoveHighlightTask.move;
        const fromScriptFlag = Boolean(preMoveHighlightTask.fromScript);
        preMoveHighlightTask = null;
        executeChessMove(mv.fromR, mv.fromC, mv.toR, mv.toC, { fromScript: fromScriptFlag });
      }
      let safety = 0;
      while (activeMoveTweens.length > 0 && safety < 200) {
        safety++;
        for (let i = activeMoveTweens.length - 1; i >= 0; i--) {
          const done = activeMoveTweens[i](0.05);
          if (done) activeMoveTweens.splice(i, 1);
        }
      }
    }

    function isScriptMoveLegalOnCurrentBoard(mv) {
      if (!mv) return false;
      const piece = boardState[mv.fromR]?.[mv.fromC];
      if (!piece || piece.color !== currentTurn) return false;
      const destPiece = boardState[mv.toR]?.[mv.toC];
      if (destPiece && destPiece.color === piece.color) return false;
      const legals = getLegalMovesForPiece(mv.fromR, mv.fromC);
      return legals.some((m) => m.r === mv.toR && m.c === mv.toC);
    }

    function stepScriptForward() {
      if (gameOver) return false;

      // If a move animation or pre-move highlight is currently running, finish it cleanly before advancing
      if (isAnimatingMove || preMoveHighlightTask) {
        completeCurrentMoveImmediately();
        if (gameOver) return false;
        if (!scriptDeviated && scriptMoves.length > 0 && scriptCursor >= scriptMoves.length) return false;
      }

      // If no notation script has been loaded yet and no moves have been played, parse the default script in #input-notation
      if (scriptMoves.length === 0 && moveHistory.length === 0) {
        const defaultPgn =
          document.getElementById('input-notation')?.value || DEFAULT_DIRECTOR_NOTATION;
        loadNotationScript(defaultPgn, { orientCamera: false });
      }

      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }

      // Determine whether the next scripted move is still valid on the current board
      let nextMove = null;
      let isFromScript = false;
      if (!scriptDeviated && scriptCursor < scriptMoves.length) {
        const candidate = scriptMoves[scriptCursor];
        if (isScriptMoveLegalOnCurrentBoard(candidate)) {
          nextMove = candidate;
          isFromScript = true;
          scriptedGameActive = true;
        } else {
          scriptDeviated = true;
          scriptedGameActive = false;
        }
      }

      // If the user took over and deviated from the script, Next ] cleanly executes a smart legal move for currentTurn
      if (!nextMove) {
        if (!scriptDeviated && scriptMoves.length > 0 && scriptCursor >= scriptMoves.length) {
          return false;
        }
        const aiFallback = chooseSmartAIMove(currentTurn);
        if (!aiFallback) return false;
        nextMove = {
          fromR: aiFallback.fromR,
          fromC: aiFallback.fromC,
          toR: aiFallback.toR,
          toC: aiFallback.toC,
          color: currentTurn
        };
        isFromScript = false;
      }

      const chkHighlight = document.getElementById('chk-premove-highlight');
      const chkBoth = document.getElementById('chk-premove-both');
      const showPreHighlight = chkHighlight ? chkHighlight.checked : true;
      const highlightBothSides = chkBoth ? chkBoth.checked : false;

      // Feature 3c: When triggering moves for the player's side (or both sides if toggled),
      // first show selecting the piece and its legal destination squares before executing the move!
      if (showPreHighlight && (nextMove.color === playerColor || highlightBothSides)) {
        selectedSquare = { r: nextMove.fromR, c: nextMove.fromC };
        validMoves = getLegalMovesForPiece(nextMove.fromR, nextMove.fromC);
        showSquareHighlights(nextMove.fromR, nextMove.fromC, validMoves);
        preMoveHighlightTask = {
          move: nextMove,
          fromScript: isFromScript,
          elapsedSim: 0,
          startWallMs: performance.now(),
          duration: 0.62
        };
        updateScriptBarUI();
        return true;
      }

      return executeChessMove(nextMove.fromR, nextMove.fromC, nextMove.toR, nextMove.toC, {
        fromScript: isFromScript
      });
    }

    function stepScriptBackward() {
      if (preMoveHighlightTask) {
        preMoveHighlightTask = null;
        clearSquareHighlights();
        selectedSquare = null;
        validMoves = [];
        updateScriptBarUI();
        return true;
      }

      if (moveHistory.length === 0) {
        return false;
      }

      const lastEntry = moveHistory.pop();
      restoreBoardSnapshot(lastEntry.snapshot);
      return true;
    }

    // =========================================================================
    // Feature 1: Toggle All On-Screen UI Off/On for Clean Cinematic Recording
    // =========================================================================
    function toggleUI(forceHidden) {
      const shouldHide =
        typeof forceHidden === 'boolean'
          ? forceHidden
          : !document.body.classList.contains('cinematic-ui-hidden');
      document.body.classList.toggle('cinematic-ui-hidden', shouldHide);
      const btnHide = document.getElementById('btn-hide-ui');
      if (btnHide) {
        btnHide.textContent = shouldHide ? 'Show UI [H]' : 'Hide UI [H]';
      }
      return shouldHide;
    }

    // =========================================================================
    // Feature 4: Video-Game Style WASD + R/F Translation & Arrow-Key Rotation
    // with Configurable Speed (Default 10%) & Smooth Ease-In / Ease-Out
    // =========================================================================
    const heldCameraKeys = new Set();
    const CAM_MOVE_KEY_CODES = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyR',
      'KeyF',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight'
    ]);
    let cameraKeySpeedPct = 35;
    let cameraRotSpeedPct = 35;
    const keyMoveVelocity = new THREE.Vector3(0, 0, 0);
    const keyRotVelocity = { yaw: 0, pitch: 0 };

    function setCameraKeySpeedPercent(pct) {
      const clamped = Math.max(1, Math.min(200, Math.round(Number(pct) || 10)));
      cameraKeySpeedPct = clamped;
      const sliderEl = document.getElementById('input-cam-speed');
      const valEl = document.getElementById('cam-speed-val');
      if (sliderEl && Number(sliderEl.value) !== clamped) {
        sliderEl.value = String(clamped);
      }
      if (valEl) {
        valEl.textContent = `${clamped}%`;
      }
      return cameraKeySpeedPct;
    }

    function setCameraRotSpeedPercent(pct) {
      const clamped = Math.max(1, Math.min(200, Math.round(Number(pct) || 10)));
      cameraRotSpeedPct = clamped;
      const sliderEl = document.getElementById('input-rot-speed');
      const valEl = document.getElementById('rot-speed-val');
      if (sliderEl && Number(sliderEl.value) !== clamped) {
        sliderEl.value = String(clamped);
      }
      if (valEl) {
        valEl.textContent = `${clamped}%`;
      }
      return cameraRotSpeedPct;
    }

    const camSpeedSliderEl = document.getElementById('input-cam-speed');
    if (camSpeedSliderEl) {
      camSpeedSliderEl.addEventListener('input', (e) => {
        setCameraKeySpeedPercent(e.target.value);
      });
      camSpeedSliderEl.addEventListener('change', (e) => {
        setCameraKeySpeedPercent(e.target.value);
      });
    }

    const rotSpeedSliderEl = document.getElementById('input-rot-speed');
    if (rotSpeedSliderEl) {
      rotSpeedSliderEl.addEventListener('input', (e) => {
        setCameraRotSpeedPercent(e.target.value);
      });
      rotSpeedSliderEl.addEventListener('change', (e) => {
        setCameraRotSpeedPercent(e.target.value);
      });
    }

    function isTypingInInput(el) {
      if (!el) return false;
      const tag = (el.tagName || '').toUpperCase();
      if (tag === 'TEXTAREA' || el.isContentEditable) return true;
      if (tag === 'INPUT') {
        const type = (el.type || '').toLowerCase();
        return type !== 'range' && type !== 'checkbox' && type !== 'button';
      }
      return false;
    }

    window.addEventListener('keydown', (e) => {
      if (isTypingInInput(document.activeElement)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (CAM_MOVE_KEY_CODES.has(e.code)) {
        e.preventDefault();
        heldCameraKeys.add(e.code);
        return;
      }

      if (e.code === 'Escape') {
        cancelAbilityTargeting();
      }
      if (e.code === 'KeyH' || e.code === 'KeyU') {
        e.preventDefault();
        toggleUI();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (CAM_MOVE_KEY_CODES.has(e.code)) {
        heldCameraKeys.delete(e.code);
      }
    });

    window.addEventListener('blur', () => {
      heldCameraKeys.clear();
    });

    // =========================================================================
    // Feature 7: Checkmate Rigged King Fall-Over Animation & Cathedral Overlay
    // =========================================================================
    function spawnKingFallImpact(worldPos, color) {
      const mat = color === 'w' ? whitePieceMat : blackPieceMat;
      for (let i = 0; i < 18; i++) {
        const sz = 0.015 + Math.random() * 0.028;
        const geo = new THREE.DodecahedronGeometry(sz, 0);
        const frag = new THREE.Mesh(geo, mat);
        frag.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.14,
          BOARD_SURFACE_Y + 0.04 + Math.random() * 0.10,
          worldPos.z + (Math.random() - 0.5) * 0.14
        );
        frag.castShadow = true;
        scene.add(frag);
        shatterDebris.push({
          mesh: frag,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 1.45,
            0.65 + Math.random() * 1.25,
            (Math.random() - 0.5) * 1.45
          ),
          rotVel: new THREE.Vector3(
            Math.random() * 8,
            Math.random() * 8,
            Math.random() * 8
          ),
          life: 1.65
        });
      }
      impactFlashLight.position.set(worldPos.x, BOARD_SURFACE_Y + 0.35, worldPos.z);
      impactFlashLight.intensity = 6.2;
    }

    function triggerKingCapturedEnd(winnerColor, defeatedColor) {
      gameOver = true;
      isAnimatingMove = false;
      soloKingState.active = false;
      soloKingState.color = null;
      evaluateKingClashState(false);

      checkmateState.active = true;
      checkmateState.defeatedColor = defeatedColor;
      checkmateState.winnerColor = winnerColor;
      checkmateState.kingFallAngleDeg = 90;
      checkmateState.phase = 'fallen';

      const winnerName = winnerColor === 'w' ? 'White' : 'Black';
      const defeatedName = defeatedColor === 'w' ? 'White' : 'Black';

      const turnText = document.getElementById('turn-text');
      if (turnText) turnText.textContent = `King Captured — ${winnerName} Wins`;

      const soloKingPill = document.getElementById('solo-king-pill');
      if (soloKingPill) {
        soloKingPill.style.display = 'none';
        soloKingPill.classList.remove('urgent');
      }

      const overlay = document.getElementById('checkmate-overlay');
      const crownEl = document.getElementById('checkmate-crown');
      const titleEl = document.getElementById('checkmate-title');
      const subEl = document.getElementById('checkmate-subtitle');
      const ornamentEl = document.querySelector('.checkmate-ornament');

      if (ornamentEl) ornamentEl.textContent = '✦   KING CAPTURED   ✦';
      if (crownEl) crownEl.textContent = winnerColor === 'w' ? '♔' : '♚';
      if (titleEl) titleEl.textContent = `${winnerName} Wins!`;
      if (subEl) {
        subEl.textContent = `${winnerName} Triumphs • The ${defeatedName} King Was Captured`;
      }

      if (isReplayingMistake) {
        checkmateState.bannerVisible = false;
        soundService.playCheckmate(gameMode === 'pass_play' || winnerColor === playerColor);
        let finishWait = 0;
        activeMoveTweens.push((dt) => {
          finishWait += dt;
          if (finishWait < 0.72) return false;
          isReplayingMistake = false;
          clearTransientBattleFx();
          if (overlay) overlay.classList.add('visible');
          checkmateState.bannerVisible = true;
          window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: false } }));
          window.dispatchEvent(new CustomEvent('wizardchess:replaystate', { detail: { active: false } }));
          return true;
        });
        return;
      }

      checkmateState.bannerVisible = true;
      if (overlay) {
        overlay.classList.add('visible');
      }
      window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: false } }));

      soundService.playCheckmate(gameMode === 'pass_play' || winnerColor === playerColor);
      syncMultiplayerGameOver(winnerColor, defeatedColor, 'king_captured');
      dispatchGameOverEvent({
        winner: winnerColor,
        defeated: defeatedColor,
        reason: 'king_captured'
      });
    }

    function triggerStalemateDrawEnd() {
      gameOver = true;
      isAnimatingMove = false;
      evaluateKingClashState(false);
      checkmateState.active = true;
      checkmateState.defeatedColor = 'both';
      checkmateState.winnerColor = 'draw';
      checkmateState.bannerVisible = true;

      const turnText = document.getElementById('turn-text');
      if (turnText) turnText.textContent = 'Stalemate — Draw';

      const overlay = document.getElementById('checkmate-overlay');
      const crownEl = document.getElementById('checkmate-crown');
      const titleEl = document.getElementById('checkmate-title');
      const subEl = document.getElementById('checkmate-subtitle');
      const ornamentEl = document.querySelector('.checkmate-ornament');

      if (ornamentEl) ornamentEl.textContent = '✦   SANCTUM DRAW   ✦';
      if (crownEl) crownEl.textContent = '♔ ♚';
      if (titleEl) titleEl.textContent = 'Stalemate • Draw';
      if (subEl) subEl.textContent = 'No Safe Legal Moves Remain • Match Drawn';
      if (overlay) {
        overlay.classList.add('visible');
      }

      soundService.playCheckmate(false);
      syncMultiplayerGameOver('draw', 'both', 'stalemate');
      dispatchGameOverEvent({
        winner: 'draw',
        defeated: 'both',
        reason: 'stalemate'
      });
    }

    function triggerSoloKingEnd(color) {
      gameOver = true;
      isAnimatingMove = false;
      const overlay = document.getElementById('checkmate-overlay');
      const crownEl = document.getElementById('checkmate-crown');
      const titleEl = document.getElementById('checkmate-title');
      const subEl = document.getElementById('checkmate-subtitle');
      const ornamentEl = document.querySelector('.checkmate-ornament');

      if (color === 'both') {
        if (ornamentEl) ornamentEl.textContent = '✦   SANCTUM DRAW   ✦';
        if (crownEl) crownEl.textContent = '♔ ♚';
        if (titleEl) titleEl.textContent = 'Bare Kings • Draw';
        if (subEl) subEl.textContent = 'Both Kings are bare • Insufficient material for checkmate';
      } else {
        const soloName = color === 'w' ? 'White' : 'Black';
        if (ornamentEl) ornamentEl.textContent = '✦   SOLO KING RULE   ✦';
        if (crownEl) crownEl.textContent = '👑';
        if (titleEl) titleEl.textContent = '10 Moves Expired';
        if (subEl) {
          subEl.textContent = `The ${soloName} King used all 10 moves • Game Over`;
        }
      }

      const winnerCol = color === 'both' ? 'draw' : (color === 'w' ? 'b' : 'w');
      syncMultiplayerGameOver(winnerCol, color, 'soloking');
      dispatchGameOverEvent({
        winner: winnerCol,
        defeated: color,
        reason: 'soloking'
      });
      updateTurnUI();

      // Shatter the defeated Solo King & unleash the Half-Board Destruction Finisher before revealing the banner
      let defeatedKing = null;
      let kingWorld = null;
      if (color === 'w' || color === 'b') {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p && p.type === 'king' && p.color === color) {
              defeatedKing = p;
              kingWorld = boardToWorld(r, c);
              boardState[r][c] = null;
              break;
            }
          }
          if (defeatedKing) break;
        }
      }

      if (defeatedKing && defeatedKing.mesh && kingWorld && !isReplayingMistake) {
        const themeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
        const fxSparkHex = CAPTURE_FX_SPARKS[activeCaptureFx] ?? themeCfg.sparkColor;
        const primaryFxHex = fxSparkHex || themeCfg.flashColor || 0xf5d76e;
        scene.remove(defeatedKing.mesh);
        epicFinisherState.active = true;
        epicFinisherState.phase = 'finisher';
        epicFinisherState.defeatedColor = color;
        spawnStoneShatter(kingWorld, color, true);
        spawnEpicFinisherVfx(kingWorld, color, primaryFxHex);
        soundService.playEpicFinisher();

        let waitElapsed = 0;
        const waitOrigin = kingWorld.clone();
        activeMoveTweens.push((dt) => {
          waitElapsed += dt;
          const u = Math.min(1, waitElapsed / 1.25);
          updateEpicBoardFinisher(u, waitOrigin);
          if (waitElapsed < 1.25) return false;
          resetBoardDeformation();
          if (overlay) overlay.classList.add('visible');
          checkmateState.bannerVisible = true;
          soundService.playCheckmate(gameMode === 'pass_play' || winnerCol === playerColor);
          return true;
        });
      } else {
        if (overlay) {
          overlay.classList.add('visible');
        }
        checkmateState.bannerVisible = true;
      }
    }

    function showCheckmateBanner(winnerColor, defeatedColor) {
      const overlay = document.getElementById('checkmate-overlay');
      const crownEl = document.getElementById('checkmate-crown');
      const titleEl = document.getElementById('checkmate-title');
      const subEl = document.getElementById('checkmate-subtitle');
      const ornamentEl = document.querySelector('.checkmate-ornament');

      const winnerName = winnerColor === 'w' ? 'White' : 'Black';
      const defeatedName = defeatedColor === 'w' ? 'White' : 'Black';

      if (ornamentEl) ornamentEl.textContent = '✦   Sanctum Judgment   ✦';
      if (crownEl) crownEl.textContent = winnerColor === 'w' ? '♔' : '♚';
      if (titleEl) titleEl.textContent = 'Checkmate';
      if (subEl) {
        subEl.textContent = `${winnerName} Triumphs • The ${defeatedName} King Is Trapped`;
      }
      if (overlay) {
        overlay.classList.add('visible');
      }
      checkmateState.bannerVisible = true;
      window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: false } }));
      soundService.playCheckmate(gameMode === 'pass_play' || winnerColor === playerColor);
      if (!isReplayingMistake) {
        syncMultiplayerGameOver(winnerColor, defeatedColor, 'checkmate');
        dispatchGameOverEvent({
          winner: winnerColor,
          defeated: defeatedColor,
          reason: 'checkmate'
        });
      }
    }

    function triggerCheckmateSequence(defeatedColor = currentTurn, winnerColor = null) {
      const actualWinner = winnerColor || (defeatedColor === 'w' ? 'b' : 'w');
      evaluateKingClashState(false);

      // Find the defeated King on the board
      let kingPiece = null;
      let kingR = -1;
      let kingC = -1;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p && p.type === 'king' && p.color === defeatedColor) {
            kingPiece = p;
            kingR = r;
            kingC = c;
            break;
          }
        }
      }

      checkmateState.active = true;
      checkmateState.defeatedColor = defeatedColor;
      checkmateState.winnerColor = actualWinner;
      checkmateState.kingFallAngleDeg = 0;
      checkmateState.phase = 'stagger';

      if (!kingPiece || !kingPiece.mesh) {
        showCheckmateBanner(actualWinner, defeatedColor);
        return false;
      }

      // Find the checkmating attacker piece so the King falls away from the blow or into the clearest open square
      let attackerPos = null;
      if (moveHistory.length > 0) {
        const lastMv = moveHistory[moveHistory.length - 1].move;
        if (lastMv) {
          attackerPos = boardToWorld(lastMv.toR, lastMv.toC);
        }
      }
      if (!attackerPos) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p && p.color === actualWinner) {
              const moves = getPseudoMovesForPiece(r, c, boardState);
              if (moves.some((m) => m.r === kingR && m.c === kingC)) {
                attackerPos = boardToWorld(r, c);
                break;
              }
            }
          }
        }
      }

      const homePos = boardToWorld(kingR, kingC);
      const forwardDirZ = defeatedColor === 'b' ? 1 : -1;

      // Evaluate 16 candidate fall directions around the King to pick the clearest open path on the board
      let bestDirX = 0.24;
      let bestDirZ = forwardDirZ * 0.97;
      let bestScore = -Infinity;

      const awayFromAttacker = attackerPos
        ? new THREE.Vector2(homePos.x - attackerPos.x, homePos.z - attackerPos.z).normalize()
        : new THREE.Vector2(0.25, forwardDirZ).normalize();

      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);

        // Check where the King's crown (0.50m from base) lands in board coordinates
        const tipWorldX = homePos.x + dx * 0.44;
        const tipWorldZ = homePos.z + dz * 0.44;
        const tipC = Math.round(tipWorldX / BOARD_SQ_SIZE + 3.5);
        const tipR = Math.round(tipWorldZ / BOARD_SQ_SIZE + 3.5);

        let score = 0;
        // Prefer staying inside the 8x8 board surface
        if (tipR >= 0 && tipR < 8 && tipC >= 0 && tipC < 8) {
          score += 40;
          const occ = boardState[tipR]?.[tipC];
          if (!occ) {
            score += 65; // Open square for the fallen King's body & crown!
          } else if (occ !== kingPiece) {
            score -= 50;
          }
        } else {
          score -= 35;
        }

        // Prefer falling away from the attacker's blow or forward-diagonally toward the center
        score += (dx * awayFromAttacker.x + dz * awayFromAttacker.y) * 18;
        score += dz * forwardDirZ * 14;

        if (score > bestScore) {
          bestScore = score;
          bestDirX = dx;
          bestDirZ = dz;
        }
      }

      const fallLen = Math.hypot(bestDirX, bestDirZ) || 1;
      const fallDirX = bestDirX / fallLen;
      const fallDirZ = bestDirZ / fallLen;

      // Highlight the defeated King's square with a crimson-and-gold Checkmate ring
      clearSquareHighlights();
      const outerRingGeo = new THREE.RingGeometry(0.135, 0.175, 36);
      outerRingGeo.rotateX(-Math.PI / 2);
      const outerRingMat = new THREE.MeshBasicMaterial({ color: 0xe63946, side: THREE.DoubleSide });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.position.set(homePos.x, BOARD_SURFACE_Y + 0.012, homePos.z);
      squareHighlightsGroup.add(outerRing);

      const innerRingGeo = new THREE.RingGeometry(0.10, 0.125, 36);
      innerRingGeo.rotateX(-Math.PI / 2);
      const innerRingMat = new THREE.MeshBasicMaterial({ color: 0xf5d76e, side: THREE.DoubleSide });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.position.set(homePos.x, BOARD_SURFACE_Y + 0.014, homePos.z);
      squareHighlightsGroup.add(innerRing);

      // Pause the King's idle mixer so its stone statue mesh pivots cleanly as a rigid monument
      if (kingPiece.currentAction) {
        kingPiece.currentAction.paused = true;
      }

      // Face the King toward the checkmating attacker (or forward) before toppling
      const baseYaw = attackerPos
        ? Math.atan2(attackerPos.x - homePos.x, attackerPos.z - homePos.z)
        : (defeatedColor === 'w' ? Math.PI : 0);
      const qBaseFacing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), baseYaw);
      // Right-handed horizontal axis perpendicular to fallDir so +angle pitches the King's crown toward (fallDirX, 0, fallDirZ)
      const tiltAxis = new THREE.Vector3(fallDirZ, 0, -fallDirX).normalize();
      const qTilt = new THREE.Quaternion();

      // Smoothly frame the checkmate on the board if the user isn't manually flying the camera with WASD
      if (heldCameraKeys.size === 0) {
        const camSideX = homePos.x >= 0 ? -1.35 : 1.35;
        const camSideZ = homePos.z + forwardDirZ * 1.45;
        smoothCameraTo(
          new THREE.Vector3(homePos.x + camSideX, BOARD_SURFACE_Y + 1.15, camSideZ),
          new THREE.Vector3(
            homePos.x + fallDirX * 0.22,
            BOARD_SURFACE_Y + 0.18,
            homePos.z + fallDirZ * 0.22
          ),
          0.95
        );
      }

      const RIM_RADIUS = 0.135;    // Pedestal bottom rim radius so the lower edge stays grounded on the board
      const MAX_FALL_RAD = 1.50;   // 86 degrees: King lies fallen on its side across the board tiles
      const tStagger = 0.36;
      const tImpact = 1.12;
      const tTotal = 2.15;

      let elapsed = 0;
      let impactTriggered = false;
      let bannerShown = false;

      function applyKingTopplePose(thetaRad, shudderRoll = 0) {
        const clampedTheta = Math.max(-0.15, Math.min(1.55, thetaRad));
        checkmateState.kingFallAngleDeg = Number(((clampedTheta * 180) / Math.PI).toFixed(1));

        const px = homePos.x + fallDirX * RIM_RADIUS * (1 - Math.cos(clampedTheta));
        const py = BOARD_SURFACE_Y + RIM_RADIUS * Math.sin(Math.max(0, clampedTheta));
        const pz = homePos.z + fallDirZ * RIM_RADIUS * (1 - Math.cos(clampedTheta));
        kingPiece.mesh.position.set(px, py, pz);

        qTilt.setFromAxisAngle(tiltAxis, clampedTheta);
        if (Math.abs(shudderRoll) > 1e-4) {
          const qShudder = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(fallDirX, 0, fallDirZ),
            shudderRoll
          );
          qTilt.multiply(qShudder);
        }
        kingPiece.mesh.quaternion.copy(qTilt).multiply(qBaseFacing);
      }

      function stepKingFall(dt) {
        if (!checkmateState.active || !kingPiece.mesh) return true;
        elapsed += dt;

        if (!bannerShown && !isReplayingMistake && elapsed >= 1.65) {
          bannerShown = true;
          showCheckmateBanner(actualWinner, defeatedColor);
        }

        if (elapsed <= tStagger) {
          // Phase 1: Royal Stagger & Tremor as the checkmate blow echoes through the King statue
          checkmateState.phase = 'stagger';
          const u = elapsed / tStagger;
          const shudder = Math.sin(u * Math.PI * 6) * 0.065 * (1 - u * 0.3);
          const initialLean = u * u * 0.12;
          applyKingTopplePose(initialLean, shudder);
        } else if (elapsed <= tImpact) {
          // Phase 2: Accelerating Gravity Topple around the stone pedestal rim (0.12 rad -> 1.50 rad = 86 deg)
          checkmateState.phase = 'topple';
          const u = Math.min(1, (elapsed - tStagger) / (tImpact - tStagger));
          const gravCurve = Math.pow(u, 2.25);
          const theta = 0.12 + (MAX_FALL_RAD - 0.12) * gravCurve;
          applyKingTopplePose(theta, 0);
        } else {
          // Phase 3: Heavy Stone Impact, Half-Board Destruction Finisher & Damped Restitution Bounce
          checkmateState.phase = 'impact';
          const crownImpactPos = new THREE.Vector3(
            homePos.x + fallDirX * 0.45,
            BOARD_SURFACE_Y,
            homePos.z + fallDirZ * 0.45
          );
          if (!impactTriggered) {
            impactTriggered = true;
            spawnKingFallImpact(crownImpactPos, defeatedColor);
            if (!isReplayingMistake) {
              const themeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId] || BOARD_THEME_CONFIGS.obsidian;
              const fxSparkHex = CAPTURE_FX_SPARKS[activeCaptureFx] ?? themeCfg.sparkColor;
              const primaryFxHex = fxSparkHex || themeCfg.flashColor || 0xf5d76e;
              epicFinisherState.active = true;
              epicFinisherState.phase = 'finisher';
              epicFinisherState.defeatedColor = defeatedColor;
              spawnEpicFinisherVfx(crownImpactPos, defeatedColor, primaryFxHex);
              soundService.playEpicFinisher();
            }
          }

          const uBounce = Math.min(1, (elapsed - tImpact) / (tTotal - tImpact));
          if (!isReplayingMistake) {
            updateEpicBoardFinisher(uBounce, crownImpactPos);
          }
          const bounceAmp = 0.13 * Math.pow(1 - uBounce, 1.85);
          const theta = MAX_FALL_RAD - Math.abs(Math.sin(uBounce * Math.PI * 2.0)) * bounceAmp;
          applyKingTopplePose(theta, 0);

          // Subtle damped camera tremor when the heavy stone King crashes onto the altar board
          if (elapsed <= tImpact + 0.34) {
            const sProg = (elapsed - tImpact) / 0.34;
            const decay = (1 - sProg) * (1 - sProg);
            camera.position.y += Math.cos(sProg * Math.PI * 8) * 0.024 * decay;
          }
        }

        if (elapsed >= tTotal) {
          resetBoardDeformation();
          applyKingTopplePose(MAX_FALL_RAD, 0);
          checkmateState.phase = 'fallen';
          if (!bannerShown) {
            bannerShown = true;
            showCheckmateBanner(actualWinner, defeatedColor);
          }
          if (isReplayingMistake) {
            isReplayingMistake = false;
            clearTransientBattleFx();
            window.dispatchEvent(new CustomEvent('wizardchess:replaystate', { detail: { active: false } }));
          }
          return true;
        }
        return false;
      }

      activeMoveTweens.push(stepKingFall);
      return true;
    }

    function showMistakeThreatVisuals(kingSquare, attackerSquare, blunderSquare = null) {
      clearSquareHighlights();
      const kPos = boardToWorld(kingSquare.r, kingSquare.c);
      const errRingGeo = new THREE.RingGeometry(0.135, 0.185, 32);
      errRingGeo.rotateX(-Math.PI / 2);
      const errRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
      const errRing = new THREE.Mesh(errRingGeo, errRingMat);
      errRing.position.set(kPos.x, BOARD_SURFACE_Y + 0.015, kPos.z);
      squareHighlightsGroup.add(errRing);

      if (blunderSquare && (blunderSquare.r !== kingSquare.r || blunderSquare.c !== kingSquare.c)) {
        const bPos = boardToWorld(blunderSquare.r, blunderSquare.c);
        const origGeo = new THREE.RingGeometry(0.09, 0.125, 24);
        origGeo.rotateX(-Math.PI / 2);
        const origMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide });
        const origRing = new THREE.Mesh(origGeo, origMat);
        origRing.position.set(bPos.x, BOARD_SURFACE_Y + 0.013, bPos.z);
        squareHighlightsGroup.add(origRing);
      }

      if (attackerSquare) {
        const aPos = boardToWorld(attackerSquare.r, attackerSquare.c);
        const atkRingGeo = new THREE.RingGeometry(0.115, 0.155, 32);
        atkRingGeo.rotateX(-Math.PI / 2);
        const atkRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide });
        const atkRing = new THREE.Mesh(atkRingGeo, atkRingMat);
        atkRing.position.set(aPos.x, BOARD_SURFACE_Y + 0.014, aPos.z);
        squareHighlightsGroup.add(atkRing);

        const arcPts = [];
        for (let i = 0; i <= 18; i++) {
          const u = i / 18;
          arcPts.push(
            new THREE.Vector3(
              aPos.x + (kPos.x - aPos.x) * u,
              BOARD_SURFACE_Y + 0.18 + Math.sin(u * Math.PI) * 0.28,
              aPos.z + (kPos.z - aPos.z) * u
            )
          );
        }
        const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
        const arcMat = new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.96 });
        const arcLine = new THREE.Line(arcGeo, arcMat);
        scene.add(arcLine);
        replayThreatLines.push(arcLine);
      }
    }

    function replayKingFallSequence() {
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) overlay.classList.remove('visible');
      checkmateState.bannerVisible = false;
      window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: false } }));

      const ctx = lastFatalMistakeContext;
      if (ctx && ctx.preFatalSnapshot && ctx.fatalMove) {
        const savedCtx = ctx;
        restoreBoardSnapshot(savedCtx.preFatalSnapshot);
        lastFatalMistakeContext = savedCtx;
        isReplayingMistake = true;
        window.dispatchEvent(
          new CustomEvent('wizardchess:replaystate', {
            detail: { active: true, reason: savedCtx.reason }
          })
        );

        const blunderOrigin = savedCtx.blunderMove
          ? { r: savedCtx.blunderMove.fromR, c: savedCtx.blunderMove.fromC }
          : null;
        showMistakeThreatVisuals(
          savedCtx.kingSquare,
          { r: savedCtx.fatalMove.fromR, c: savedCtx.fatalMove.fromC },
          blunderOrigin
        );
        soundService.playCheck();

        if (heldCameraKeys.size === 0) {
          const kPos = boardToWorld(savedCtx.kingSquare.r, savedCtx.kingSquare.c);
          const forwardZ = savedCtx.defeatedColor === 'b' ? 1 : -1;
          smoothCameraTo(
            new THREE.Vector3(kPos.x + (kPos.x >= 0 ? -1.45 : 1.45), BOARD_SURFACE_Y + 1.35, kPos.z + forwardZ * 1.65),
            new THREE.Vector3(kPos.x, BOARD_SURFACE_Y + 0.18, kPos.z),
            0.55
          );
        }

        let delayElapsed = 0;
        activeMoveTweens.push((dt) => {
          delayElapsed += dt;
          if (delayElapsed < 0.75) return false;
          for (let i = replayThreatLines.length - 1; i >= 0; i--) {
            const tl = replayThreatLines[i];
            scene.remove(tl);
            tl.geometry?.dispose?.();
            tl.material?.dispose?.();
          }
          replayThreatLines.length = 0;
          const ok = executeChessMove(
            savedCtx.fatalMove.fromR,
            savedCtx.fatalMove.fromC,
            savedCtx.fatalMove.toR,
            savedCtx.fatalMove.toC,
            { fromRemote: true, isReplay: true }
          );
          if (!ok) {
            isReplayingMistake = false;
            window.dispatchEvent(new CustomEvent('wizardchess:replaystate', { detail: { active: false } }));
            if (overlay) overlay.classList.add('visible');
            checkmateState.bannerVisible = true;
          }
          return true;
        });
        return true;
      }

      // Fallback when checkmate occurred without prior move history (e.g., scripted/custom board)
      const defCol = checkmateState.defeatedColor || currentTurn;
      const winCol = checkmateState.winnerColor || (defCol === 'w' ? 'b' : 'w');
      let kingPiece = null;
      let kingR = -1;
      let kingC = -1;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p && p.type === 'king' && p.color === defCol) {
            kingPiece = p;
            kingR = r;
            kingC = c;
            break;
          }
        }
      }
      if (kingPiece && kingPiece.mesh) {
        const homePos = boardToWorld(kingR, kingC);
        kingPiece.mesh.position.copy(homePos);
        kingPiece.mesh.rotation.set(0, defCol === 'w' ? Math.PI : 0, 0);
        if (kingPiece.currentAction) kingPiece.currentAction.paused = false;
        isReplayingMistake = true;
        window.dispatchEvent(
          new CustomEvent('wizardchess:replaystate', {
            detail: { active: true, reason: 'checkmate' }
          })
        );
        return triggerCheckmateSequence(defCol, winCol);
      }

      // Re-open banner cleanly if King was missing and no snapshot exists
      if (overlay) overlay.classList.add('visible');
      checkmateState.bannerVisible = true;
      return false;
    }

    function reopenEndOverlay() {
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) overlay.classList.add('visible');
      checkmateState.bannerVisible = true;
      window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: false } }));
    }

    // =========================================================================
    // UI & Turn Status Updates
    // =========================================================================
    function updateTurnUI() {
      const turnDot = document.getElementById('turn-dot');
      const turnText = document.getElementById('turn-text');
      const modeBadge = document.getElementById('mode-badge');
      const btnAiMove = document.getElementById('btn-ai-move');
      const btnSideToggle = document.getElementById('btn-side-toggle');
      const roomPill = document.getElementById('room-pill');
      const capturedTray = document.getElementById('captured-tray');
      const soloKingPill = document.getElementById('solo-king-pill');
      const soloKingText = document.getElementById('solo-king-text');

      turnDot.className = 'turn-dot' + (currentTurn === 'b' ? ' black' : '');

      // Solo King HUD Pill Updates
      if (soloKingPill && soloKingText) {
        if (soloKingState.active && !gameOver) {
          soloKingPill.style.display = 'inline-flex';
          const sCol = soloKingState.color === 'w' ? 'White' : 'Black';
          soloKingText.textContent = `👑 Solo King (${sCol}): ${soloKingState.movesRemaining} / 10 moves left`;
          if (soloKingState.movesRemaining <= 3) {
            soloKingPill.classList.add('urgent');
          } else {
            soloKingPill.classList.remove('urgent');
          }
        } else {
          soloKingPill.style.display = 'none';
          soloKingPill.classList.remove('urgent');
        }
      }

      if (!gameOver) {
        const outcome = verifyBoardOutcome(currentTurn, boardState);
        if (outcome.status === 'king_captured') {
          triggerKingCapturedEnd(outcome.winner, outcome.defeated);
        } else if (outcome.status === 'checkmate') {
          gameOver = true;
          const winner = outcome.winner === 'w' ? 'White' : 'Black';
          turnText.textContent = `Checkmate — ${winner} Wins`;
          if (!isReplayingMistake && moveHistory.length > 0) {
            const lastEntry = moveHistory[moveHistory.length - 1];
            const prevEntry = moveHistory.length >= 2 ? moveHistory[moveHistory.length - 2] : null;
            let kR = -1;
            let kC = -1;
            for (let rr = 0; rr < 8; rr++) {
              for (let cc = 0; cc < 8; cc++) {
                const kp = boardState[rr][cc];
                if (kp && kp.type === 'king' && kp.color === outcome.defeated) {
                  kR = rr;
                  kC = cc;
                  break;
                }
              }
            }
            if (kR >= 0 && lastEntry?.move && lastEntry?.snapshot) {
              lastFatalMistakeContext = {
                reason: 'checkmate',
                winnerColor: outcome.winner,
                defeatedColor: outcome.defeated,
                preFatalSnapshot: lastEntry.snapshot,
                fatalMove: { ...lastEntry.move },
                kingSquare: { r: kR, c: kC },
                blunderMove:
                  prevEntry?.move && prevEntry.move.color === outcome.defeated
                    ? { ...prevEntry.move }
                    : null
              };
            }
          }
          if (!isReplayingMistake) {
            syncMultiplayerGameOver(outcome.winner, outcome.defeated, 'checkmate');
          }
          if (!checkmateState.active) {
            triggerCheckmateSequence(outcome.defeated, outcome.winner);
          }
        } else if (outcome.status === 'stalemate') {
          triggerStalemateDrawEnd();
        } else {
          const inCheck = outcome.status === 'check';
          if (inCheck) {
            soundService.playCheck();
          }
          if (gameMode === 'pass_play') {
            const pName = currentTurn === 'w' ? 'White to Move (Player 1)' : 'Black to Move (Player 2)';
            turnText.textContent = inCheck ? `${pName} (Check!)` : pName;
          } else {
            const turnLabel = currentTurn === 'w' ? 'White to Move' : 'Black to Move';
            const aiColor = playerColor === 'w' ? 'b' : 'w';
            const isAiTurn = !scriptedGameActive && gameMode === 'single' && currentTurn === aiColor;
            if (inCheck) {
              turnText.textContent = `${turnLabel} (Check!)`;
            } else if (isAiTurn) {
              turnText.textContent = `${turnLabel} (AI)...`;
            } else {
              turnText.textContent = turnLabel;
            }
          }
        }
      }

      if (modeBadge) {
        if (gameMode === 'pass_play') {
          modeBadge.textContent = 'Pass & Play (2 Players)';
        } else if (gameMode === 'multi') {
          modeBadge.textContent = `Online 1v1 (${playerColor === 'w' ? 'White' : 'Black'})`;
        } else {
          modeBadge.textContent = `Playing as ${playerColor === 'w' ? 'White' : 'Black'}`;
        }
      }
      if (btnAiMove) {
        btnAiMove.style.display = (gameMode === 'pass_play' || gameMode === 'multi') ? 'none' : 'inline-flex';
      }
      if (btnSideToggle) {
        btnSideToggle.style.display = gameMode === 'multi' ? 'none' : 'inline-flex';
        if (gameMode === 'pass_play') {
          btnSideToggle.textContent = 'Flip View ↺';
          btnSideToggle.title = 'Flip Camera View (White / Black side)';
        } else {
          btnSideToggle.textContent = playerColor === 'w' ? 'Play as Black' : 'Play as White';
          btnSideToggle.title = 'Switch between Playing as White and Playing as Black';
        }
      }
      if (roomPill) {
        roomPill.style.display = 'none';
      }

      const btnUndo = document.getElementById('btn-undo');
      if (btnUndo) {
        btnUndo.style.display = gameMode === 'pass_play' ? 'inline-flex' : 'none';
        btnUndo.disabled = isAnimatingMove || gameOver || moveHistory.length === 0;
      }

      if (capturedByWhite > 0 || capturedByBlack > 0) {
        capturedTray.textContent = `Captured — White: ${capturedByWhite} | Black: ${capturedByBlack}`;
      } else {
        capturedTray.textContent = '';
      }
      updateKingAuraMeshes();
      evaluateKingClashState(!gameOver && isKingInCheck(currentTurn, boardState));
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();
    }

    // =========================================================================
    // Raycasting & Board Interaction (Optimized for Mobile Touch & Desktop Click)
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let pointerDownTime = 0;
    const activePointers = new Set();
    let multiTouchGestureActive = false;

    renderer.domElement.addEventListener('pointerdown', (e) => {
      activePointers.add(e.pointerId);
      if (activePointers.size > 1 || e.isPrimary === false) {
        multiTouchGestureActive = true;
        return;
      }
      multiTouchGestureActive = false;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      pointerDownTime = performance.now();
    });

    renderer.domElement.addEventListener('pointercancel', (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) multiTouchGestureActive = false;
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      activePointers.delete(e.pointerId);
      if (multiTouchGestureActive || e.isPrimary === false) {
        if (activePointers.size === 0) multiTouchGestureActive = false;
        return;
      }
      const isTouch = e.pointerType === 'touch';
      const targetClientX = (typeof e.clientX === 'number' && e.clientX > 0) ? e.clientX : pointerDownPos.x;
      const targetClientY = (typeof e.clientY === 'number' && e.clientY > 0) ? e.clientY : pointerDownPos.y;
      const moveDist = Math.hypot(targetClientX - pointerDownPos.x, targetClientY - pointerDownPos.y);
      const elapsed = performance.now() - pointerDownTime;

      // On mobile touchscreens, finger pad contact shifting is ~12-20px; desktop is ~8px
      const maxAllowedDist = isTouch ? 22 : 8;
      if (moveDist > maxAllowedDist || elapsed > 850) return;
      if (isAnimatingMove || gameOver) return;
      if (!isGameStarted) return;

      // Enforce turn ownership in Multiplayer, and in Single Player only block while AI auto-move timer is actively pending
      if (gameMode === 'multi' && currentTurn !== playerColor) return;
      if (!scriptedGameActive && gameMode === 'single' && currentTurn !== playerColor && aiTimer !== null) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((targetClientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((targetClientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      const pieceMeshes = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (boardState[r][c] && boardState[r][c].mesh) {
            pieceMeshes.push(boardState[r][c].mesh);
          }
        }
      }

      const hits = raycaster.intersectObjects([...pieceMeshes, ...boardSquareMeshes], true);
      if (hits.length === 0) {
        if (pendingAbilityTarget) {
          cancelAbilityTargeting();
          return;
        }
        if (preMoveHighlightTask) preMoveHighlightTask = null;
        clearSquareHighlights();
        selectedSquare = null;
        validMoves = [];
        return;
      }

      let clickedR = -1;
      let clickedC = -1;
      let obj = hits[0].object;
      while (obj) {
        if (obj.userData && obj.userData.piece) {
          clickedR = obj.userData.piece.r;
          clickedC = obj.userData.piece.c;
          break;
        }
        if (obj.userData && obj.userData.isSquare) {
          clickedR = obj.userData.r;
          clickedC = obj.userData.c;
          break;
        }
        obj = obj.parent;
      }

      if (clickedR === -1) return;

      if (pendingAbilityTarget) {
        completeTargetedAbilityAt(clickedR, clickedC);
        return;
      }

      // Cancel any pending scripted pre-move highlight timer when the user manually interacts with the board
      if (preMoveHighlightTask) {
        preMoveHighlightTask = null;
      }

      if (selectedSquare) {
        const move = validMoves.find(
          (m) =>
            (m.r === clickedR && m.c === clickedC) ||
            (m.castle && m.r === clickedR && m.rookFromC === clickedC)
        );
        if (move) {
          executeChessMove(selectedSquare.r, selectedSquare.c, move.r, move.c);
          return;
        }
      }

      const clickedPiece = boardState[clickedR][clickedC];
      if (clickedPiece && clickedPiece.color === currentTurn) {
        selectedSquare = { r: clickedR, c: clickedC };
        validMoves = getLegalMovesForPiece(clickedR, clickedC);
        showSquareHighlights(clickedR, clickedC, validMoves);
        soundService.playSelect();
      } else {
        clearSquareHighlights();
        selectedSquare = null;
        validMoves = [];
      }
    });

    // =========================================================================
    // Multiplayer Room Synchronization (Same-Origin API + Static Site Fallback)
    // =========================================================================
    const CLOUD_MP_API_BASE = getExternalApiBase();
    const isStaticHost =
      window.location.hostname.includes('zipline') ||
      window.location.hostname.includes('github.io') ||
      window.location.protocol === 'file:';

    let staticBroadcastChannel = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        staticBroadcastChannel = new BroadcastChannel('wizard_chess_mp_channel');
        staticBroadcastChannel.onmessage = (ev) => {
          const msg = ev.data;
          if (msg && msg.type === 'room_state' && msg.room && msg.room.code === roomCode) {
            applyRemoteRoomState(msg.room);
          }
        };
      }
    } catch (e) {}

    window.addEventListener('storage', (ev) => {
      if (ev.key === `wizard_chess_room_${roomCode}` && ev.newValue) {
        try {
          applyRemoteRoomState(JSON.parse(ev.newValue));
        } catch (e) {}
      }
    });

    function getStaticRoom(code) {
      try {
        const raw = localStorage.getItem(`wizard_chess_room_${code}`);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    function saveAndBroadcastStaticRoom(room) {
      try {
        localStorage.setItem(`wizard_chess_room_${room.code}`, JSON.stringify(room));
      } catch (e) {}
      try {
        if (staticBroadcastChannel) {
          staticBroadcastChannel.postMessage({ type: 'room_state', room });
        }
      } catch (e) {}
    }

    function ensurePlayerToken() {
      if (!playerToken) {
        playerToken = 'tok_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
        try {
          sessionStorage.setItem('wizard_chess_tab_token', playerToken);
        } catch (e) {}
      }
      return playerToken;
    }

    async function mpApiRequest(apiPath, options = {}) {
      if (isStaticHost && !CLOUD_MP_API_BASE) return null;
      const base = CLOUD_MP_API_BASE || '';
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
      try {
        const res = await fetch(`${base}${apiPath}`, {
          ...options,
          ...(controller ? { signal: controller.signal } : {})
        });
        if (res.ok) {
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            return await res.json();
          }
        }
      } catch (e) {} finally {
        if (timer) clearTimeout(timer);
      }
      return null;
    }

    function syncMultiplayerGameOver(winnerColor, defeatedColor, reason) {
      if (gameMode !== 'multi' || !roomCode) return;
      const stRoom = getStaticRoom(roomCode);
      const alreadySynced =
        stRoom &&
        stRoom.gameOverState &&
        stRoom.gameOverState.reason === reason &&
        stRoom.gameOverState.winner === winnerColor;
      if (stRoom && !alreadySynced) {
        const expectedSeq = Array.isArray(stRoom.moves) ? stRoom.moves.length : appliedMoveSeq;
        stRoom.status = 'finished';
        stRoom.gameOverState = {
          winner: winnerColor,
          defeated: defeatedColor,
          reason,
          atMoveSeq: expectedSeq,
          ts: Date.now()
        };
        stRoom.updatedAt = Date.now();
        saveAndBroadcastStaticRoom(stRoom);
      }
      if (!alreadySynced) {
        void mpApiRequest(`/api/rooms/${encodeURIComponent(roomCode)}/gameover`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ winner: winnerColor, defeated: defeatedColor, reason })
        });
      }
    }

    async function sendMultiplayerMove(movePayload) {
      if (!roomCode) return;
      const token = ensurePlayerToken();
      // 1. Update static local/BroadcastChannel room store immediately
      const stRoom = getStaticRoom(roomCode);
      if (stRoom) {
        stRoom.moves = stRoom.moves || [];
        const seq = stRoom.moves.length + 1;
        stRoom.moves.push({
          seq,
          senderToken: token,
          color: movePayload.color,
          from: movePayload.from,
          to: movePayload.to,
          promotion: movePayload.promotion || 'queen',
          ts: Date.now()
        });
        stRoom.turn = movePayload.color === 'w' ? 'b' : 'w';
        stRoom.updatedAt = Date.now();
        appliedMoveSeq = Math.max(appliedMoveSeq, seq);
        saveAndBroadcastStaticRoom(stRoom);
      }
      // 2. Also broadcast to cloud/local room API if reachable
      await mpApiRequest(`/api/rooms/${roomCode}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(movePayload)
      });
    }

    function stopMultiplayerSync() {
      if (roomReconnectTimer) {
        clearTimeout(roomReconnectTimer);
        roomReconnectTimer = null;
      }
      if (roomEventSource) {
        roomEventSource.close();
        roomEventSource = null;
      }
      if (roomPollTimer) {
        clearInterval(roomPollTimer);
        roomPollTimer = null;
      }
    }

    function applyRemoteRoomState(room) {
      if (!room) return;
      if (room.boardTheme && room.boardTheme !== activeBoardThemeId) {
        setBoardTheme(room.boardTheme);
      }
      const statusEl = document.getElementById('hud-room-status');
      const bothReady = room.whiteJoined && room.blackJoined;
      if (statusEl) {
        statusEl.textContent = bothReady ? '2/2 Connected' : 'Waiting for Opponent';
      }
      const mpMsg = document.getElementById('mp-status-msg');
      if (mpMsg && roomCode) {
        mpMsg.textContent = bothReady
          ? `Both players connected to Room ${room.code}!`
          : `Room ${room.code} ready — waiting for second player to join...`;
      }

      if (room.resetCount > appliedResetCount) {
        appliedResetCount = room.resetCount;
        appliedMoveSeq = 0;
        window.dispatchEvent(
          new CustomEvent('wizardchess:rematchstate', {
            detail: { myVote: false, opponentVote: false, bothAgreed: true }
          })
        );
        resetChessBoard(false);
      }

      if (gameMode === 'multi' && room.rematchVotes) {
        const oppSide = playerColor === 'w' ? 'b' : 'w';
        window.dispatchEvent(
          new CustomEvent('wizardchess:rematchstate', {
            detail: {
              myVote: Boolean(room.rematchVotes[playerColor]),
              opponentVote: Boolean(room.rematchVotes[oppSide]),
              bothAgreed: Boolean(room.rematchVotes.w && room.rematchVotes.b)
            }
          })
        );
      }

      if (gameMode === 'multi' && room.activeAbilities?.guardianShield) {
        const gs = room.activeAbilities.guardianShield;
        activeGuardianShields.w = gs.w ? { r: gs.w.r, c: gs.w.c } : null;
        activeGuardianShields.b = gs.b ? { r: gs.b.r, c: gs.b.c } : null;
        rebuildGuardianShieldMeshes();
        dispatchEnergyUpdate();
      }

      const syncRemoteGameOverIfReady = () => {
        if (!room.gameOverState || gameOver) return;
        const movesCount = Array.isArray(room.moves) ? room.moves.length : 0;
        if (appliedMoveSeq < movesCount || isAnimatingMove) return;

        const go = room.gameOverState;
        if (go.reason === 'king_captured') {
          triggerKingCapturedEnd(go.winner, go.defeated);
          updateTurnUI();
        } else if (go.reason === 'checkmate') {
          gameOver = true;
          if (!checkmateState.active) {
            triggerCheckmateSequence(go.defeated, go.winner);
          }
          updateTurnUI();
        } else if (go.reason === 'stalemate') {
          triggerStalemateDrawEnd();
          updateTurnUI();
        } else if (go.reason === 'soloking') {
          triggerSoloKingEnd(go.defeated);
        }
      };

      if (Array.isArray(room.moves) && room.moves.length > appliedMoveSeq) {
        const tryApplyNext = () => {
          if (isAnimatingMove) {
            setTimeout(tryApplyNext, 80);
            return;
          }
          if (appliedMoveSeq >= room.moves.length) {
            syncRemoteGameOverIfReady();
            return;
          }
          const nextMove = room.moves[appliedMoveSeq];
          appliedMoveSeq = nextMove.seq || appliedMoveSeq + 1;
          const myToken = ensurePlayerToken();
          if (!nextMove.senderToken || nextMove.senderToken !== myToken) {
            const pieceAtFrom = boardState[nextMove.from.r]?.[nextMove.from.c];
            if (pieceAtFrom && pieceAtFrom.color === currentTurn) {
              executeChessMove(
                nextMove.from.r,
                nextMove.from.c,
                nextMove.to.r,
                nextMove.to.c,
                { fromRemote: true }
              );
            }
          }
          if (appliedMoveSeq < room.moves.length) {
            setTimeout(tryApplyNext, 140);
          } else {
            setTimeout(syncRemoteGameOverIfReady, 120);
          }
        };
        tryApplyNext();
      } else {
        syncRemoteGameOverIfReady();
      }
    }

    function connectRoomSse() {
      if (isStaticHost || typeof EventSource === 'undefined' || gameMode !== 'multi' || !roomCode) {
        return;
      }
      if (roomEventSource) {
        roomEventSource.close();
        roomEventSource = null;
      }
      try {
        const base = CLOUD_MP_API_BASE || '';
        const es = new EventSource(`${base}/api/events`);
        roomEventSource = es;
        es.addEventListener('room_updated', (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data.room && data.room.code === roomCode) {
              saveAndBroadcastStaticRoom(data.room);
              applyRemoteRoomState(data.room);
            }
          } catch (e) {}
        });
        es.onerror = () => {
          if (es.readyState === EventSource.CLOSED) {
            es.close();
            if (roomEventSource === es) roomEventSource = null;
            if (!roomReconnectTimer && gameMode === 'multi' && roomCode) {
              roomReconnectTimer = setTimeout(() => {
                roomReconnectTimer = null;
                connectRoomSse();
              }, 3000);
            }
          }
        };
      } catch (e) {}
    }

    function startMultiplayerSync(code) {
      stopMultiplayerSync();
      roomCode = code;
      connectRoomSse();

      let serverPollTick = 0;
      roomPollTimer = setInterval(async () => {
        if (gameMode !== 'multi' || !roomCode) return;
        const stRoom = getStaticRoom(roomCode);
        if (stRoom) {
          applyRemoteRoomState(stRoom);
        }
        serverPollTick += 1;
        if (!isStaticHost && serverPollTick % 2 === 0) {
          const data = await mpApiRequest(
            `/api/rooms/${encodeURIComponent(roomCode)}/state?playerToken=${encodeURIComponent(playerToken || '')}`
          );
          if (data && data.ok && data.room) {
            saveAndBroadcastStaticRoom(data.room);
            applyRemoteRoomState(data.room);
          }
        }
      }, 350);
    }

    async function createMultiplayerRoom(preferredColor) {
      const mpMsg = document.getElementById('mp-status-msg');
      mpMsg.textContent = 'Creating room...';
      ensurePlayerToken();

      let data = await mpApiRequest('/api/rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredColor, playerToken })
      });

      // Pure static fallback if neither local nor remote server is reachable
      if (!data || !data.ok) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let genCode = '';
        for (let i = 0; i < 4; i++) {
          genCode += chars[Math.floor(Math.random() * chars.length)];
        }
        const side = preferredColor === 'b' ? 'b' : 'w';
        const staticRoom = {
          code: genCode,
          status: 'waiting',
          whiteJoined: side === 'w',
          blackJoined: side === 'b',
          turn: 'w',
          moves: [],
          resetCount: 0,
          updatedAt: Date.now()
        };
        saveAndBroadcastStaticRoom(staticRoom);
        data = {
          ok: true,
          code: genCode,
          color: side,
          playerToken,
          room: staticRoom
        };
      } else if (data.room) {
        saveAndBroadcastStaticRoom(data.room);
      }

      playerToken = data.playerToken;
      try {
        localStorage.setItem('wizard_chess_token', playerToken);
      } catch (e) {}
      scriptedGameActive = false;
      gameMode = 'multi';
      playerColor = data.color;
      roomCode = data.code;
      appliedMoveSeq = 0;
      appliedResetCount = data.room.resetCount || 0;

      document.getElementById('modal-room-code').textContent = roomCode;
      document.getElementById('room-created-panel').style.display = 'block';

      resetChessBoard(true);
      startMultiplayerSync(roomCode);
      applyRemoteRoomState(data.room);
      window.history.replaceState({}, '', `?room=${roomCode}`);
    }

    async function joinMultiplayerRoom(codeInput) {
      const code = String(codeInput || '').trim().toUpperCase();
      const mpMsg = document.getElementById('mp-status-msg');
      if (!code) {
        mpMsg.textContent = 'Please enter a 4-character Room Code.';
        return false;
      }
      mpMsg.textContent = `Joining room ${code}...`;
      ensurePlayerToken();

      let data = await mpApiRequest('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, playerToken })
      });

      if (!data || !data.ok) {
        let stRoom = getStaticRoom(code);
        if (!stRoom) {
          stRoom = {
            code,
            status: 'playing',
            whiteJoined: true,
            blackJoined: true,
            turn: 'w',
            moves: [],
            resetCount: 0,
            updatedAt: Date.now()
          };
        } else {
          if (!stRoom.whiteJoined) stRoom.whiteJoined = true;
          else if (!stRoom.blackJoined) stRoom.blackJoined = true;
          stRoom.status = stRoom.whiteJoined && stRoom.blackJoined ? 'playing' : 'waiting';
          stRoom.updatedAt = Date.now();
        }
        const assignedColor = !stRoom.blackJoined ? 'w' : 'b';
        saveAndBroadcastStaticRoom(stRoom);
        data = {
          ok: true,
          code,
          color: assignedColor,
          playerToken,
          room: stRoom
        };
      } else if (data.room) {
        saveAndBroadcastStaticRoom(data.room);
      }

      playerToken = data.playerToken;
      try {
        localStorage.setItem('wizard_chess_token', playerToken);
      } catch (e) {}
      scriptedGameActive = false;
      gameMode = 'multi';
      playerColor = data.color;
      roomCode = data.code;
      appliedMoveSeq = 0;
      appliedResetCount = data.room.resetCount || 0;

      resetChessBoard(true);
      startMultiplayerSync(roomCode);
      applyRemoteRoomState(data.room);
      window.history.replaceState({}, '', `?room=${roomCode}`);
      closeLobbyModal();
      return true;
    }

    // =========================================================================
    // Camera Presets & HUD Controls
    // =========================================================================
    const camButtons = [
      'btn-cam-player',
      'btn-cam-top',
      'btn-cam-side',
      'btn-cam-wide'
    ];

    function setActiveCamButton(activeId) {
      for (const id of camButtons) {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', id === activeId);
      }
    }

    let playerCamSide = 'w';     // toggles 'w' (White) <-> 'b' (Black) on repeat click of Player Cam
    let overheadCamSide = 'w';   // toggles 'w' (White) <-> 'b' (Black) on repeat click of Overhead
    let sideCamSide = 'east';    // toggles 'east' (+X) <-> 'west' (-X) on repeat click of Side
    let cathedralWideSide = 'north'; // toggles 'north' (Rose Window) <-> 'south' (Narthex Triptych) on repeat click of Cathedral

    function setCameraPose(posArr, targetArr) {
      activeCamTransition = null;
      if (Array.isArray(posArr) && posArr.length === 3) {
        camera.position.set(posArr[0], posArr[1], posArr[2]);
      }
      if (Array.isArray(targetArr) && targetArr.length === 3) {
        orbitControls.target.set(targetArr[0], targetArr[1], targetArr[2]);
      }
      enforceCathedralBoundsAndSolidColumns(null, camera.position, orbitControls.target);
      flushOrbitControlsDamping();
    }

    function setCameraPreset(preset) {
      if (preset === 'player') {
        const wasPlayerActive = document.getElementById('btn-cam-player')?.classList.contains('active');
        if (wasPlayerActive) {
          playerCamSide = playerCamSide === 'w' ? 'b' : 'w';
        } else {
          playerCamSide = playerColor === 'b' ? 'b' : 'w';
        }
        setActiveCamButton('btn-cam-player');
        setCameraForSide(playerCamSide, false);
      } else if (preset === 'top') {
        const wasTopActive = document.getElementById('btn-cam-top')?.classList.contains('active');
        if (wasTopActive) {
          overheadCamSide = overheadCamSide === 'w' ? 'b' : 'w';
        } else {
          overheadCamSide = playerColor === 'b' ? 'b' : 'w';
        }
        setActiveCamButton('btn-cam-top');
        const zSign = overheadCamSide === 'b' ? -1 : 1;
        smoothCameraTo(new THREE.Vector3(0, 6.85, zSign * 3.65), new THREE.Vector3(0, 0.78, 0), 0.75);
      } else if (preset === 'side') {
        const wasSideActive = document.getElementById('btn-cam-side')?.classList.contains('active');
        if (wasSideActive) {
          sideCamSide = sideCamSide === 'east' ? 'west' : 'east';
        } else {
          sideCamSide = 'east';
        }
        setActiveCamButton('btn-cam-side');
        const xSign = sideCamSide === 'west' ? -1 : 1;
        smoothCameraTo(new THREE.Vector3(xSign * 2.85, 1.85, 0), new THREE.Vector3(0, 0.84, 0), 0.75);
      } else if (preset === 'wide') {
        const wasWideActive = document.getElementById('btn-cam-wide')?.classList.contains('active');
        if (wasWideActive) {
          cathedralWideSide = cathedralWideSide === 'north' ? 'south' : 'north';
        } else {
          cathedralWideSide = playerColor === 'b' ? 'south' : 'north';
        }
        setActiveCamButton('btn-cam-wide');
        if (cathedralWideSide === 'south') {
          // Black's wide Cathedral perspective looking South toward the Narthex Triptych (chessboard centered in frame)
          smoothCameraTo(new THREE.Vector3(0, 2.55, -6.65), new THREE.Vector3(0, 1.95, 2.50), 0.85);
        } else {
          // White's wide Cathedral perspective looking North toward the Rose Window (chessboard centered in frame)
          smoothCameraTo(new THREE.Vector3(0, 2.55, 6.65), new THREE.Vector3(0, 1.95, -2.50), 0.85);
        }
      } else if (preset === 'white_backdrop') {
        smoothCameraTo(new THREE.Vector3(0, 2.35, -3.10), new THREE.Vector3(0, 2.20, 8.50), 0.85);
      } else if (preset === 'vaults') {
        smoothCameraTo(new THREE.Vector3(-1.60, 2.65, 3.20), new THREE.Vector3(2.20, 7.60, -9.50), 0.85);
      } else if (preset === 'side_windows') {
        smoothCameraTo(new THREE.Vector3(-1.40, 2.30, 0.60), new THREE.Vector3(5.20, 4.10, -5.80), 0.85);
      } else if (preset === 'back_windows') {
        smoothCameraTo(new THREE.Vector3(0, 3.40, -7.80), new THREE.Vector3(0, 4.60, -18.10), 0.85);
      } else if (preset === 'rear_windows') {
        smoothCameraTo(new THREE.Vector3(0, 3.40, 7.80), new THREE.Vector3(0, 4.60, 18.10), 0.85);
      }
    }

    document.getElementById('btn-cam-player')?.addEventListener('click', () => setCameraPreset('player'));
    document.getElementById('btn-cam-top')?.addEventListener('click', () => setCameraPreset('top'));
    document.getElementById('btn-cam-side')?.addEventListener('click', () => setCameraPreset('side'));
    document.getElementById('btn-cam-wide')?.addEventListener('click', () => setCameraPreset('wide'));
    document.getElementById('btn-hide-ui')?.addEventListener('click', () => toggleUI());

    document.getElementById('btn-script-modal')?.addEventListener('click', () => openLobbyModal('script'));
    document.getElementById('btn-script-prev')?.addEventListener('click', () => stepScriptBackward());
    document.getElementById('btn-script-next')?.addEventListener('click', () => stepScriptForward());

    document.getElementById('btn-ai-move')?.addEventListener('click', () => {
      triggerAIMoveNow();
    });

    function undoLastMove() {
      if (gameMode !== 'pass_play' || isAnimatingMove || gameOver || moveHistory.length === 0) {
        return false;
      }
      const lastEntry = moveHistory.pop();
      restoreBoardSnapshot(lastEntry.snapshot);
      soundService.playSelect();
      return true;
    }

    document.getElementById('btn-undo')?.addEventListener('click', () => {
      undoLastMove();
    });

    document.getElementById('btn-side-toggle')?.addEventListener('click', () => {
      if (gameMode === 'pass_play') {
        playerCamSide = playerCamSide === 'w' ? 'b' : 'w';
        setActiveCamButton('btn-cam-player');
        setCameraForSide(playerCamSide, false);
        return;
      }
      if (gameMode !== 'single') return;
      playerColor = playerColor === 'w' ? 'b' : 'w';
      resetChessBoard(true, scriptedGameActive);
    });

    document.getElementById('btn-reset')?.addEventListener('click', async () => {
      if (gameMode === 'multi' && roomCode) {
        await requestOnlineRematch();
      } else {
        resetChessBoard(true, false);
      }
    });

    // =========================================================================
    // Lobby & Director Script Modal Interactions
    // =========================================================================
    const lobbyModal = document.getElementById('lobby-modal');
    let selectedSpColor = 'w';
    let selectedMpColor = 'w';

    function openLobbyModal(tab = null) {
      lobbyModal?.classList.add('open');
      if (tab === 'multi') switchLobbyTab('multi');
      else if (tab === 'script') switchLobbyTab('script');
      else if (tab === 'single') switchLobbyTab('single');
    }

    function closeLobbyModal() {
      lobbyModal?.classList.remove('open');
    }

    function switchLobbyTab(tab) {
      const isSingle = tab === 'single';
      const isMulti = tab === 'multi';
      const isScript = tab === 'script';
      document.getElementById('tab-single').classList.toggle('active', isSingle);
      document.getElementById('tab-multi').classList.toggle('active', isMulti);
      document.getElementById('tab-script').classList.toggle('active', isScript);
      document.getElementById('panel-single').style.display = isSingle ? 'block' : 'none';
      document.getElementById('panel-multi').style.display = isMulti ? 'block' : 'none';
      document.getElementById('panel-script').style.display = isScript ? 'block' : 'none';
    }

    document.getElementById('btn-lobby')?.addEventListener('click', () => openLobbyModal());
    document.getElementById('btn-close-lobby')?.addEventListener('click', closeLobbyModal);
    document.getElementById('tab-single')?.addEventListener('click', () => switchLobbyTab('single'));
    document.getElementById('tab-multi')?.addEventListener('click', () => switchLobbyTab('multi'));
    document.getElementById('tab-script')?.addEventListener('click', () => switchLobbyTab('script'));

    document.getElementById('btn-preset-scandi')?.addEventListener('click', () => {
      document.getElementById('input-notation').value = DEFAULT_DIRECTOR_NOTATION;
    });
    document.getElementById('btn-preset-italian')?.addEventListener('click', () => {
      document.getElementById('input-notation').value =
        '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+';
    });
    document.getElementById('btn-preset-scholar')?.addEventListener('click', () => {
      document.getElementById('input-notation').value =
        '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#';
    });

    document.getElementById('btn-load-notation')?.addEventListener('click', () => {
      const val = document.getElementById('input-notation').value;
      const res = loadNotationScript(val, { orientCamera: false });
      if (res.ok) {
        closeLobbyModal();
      } else {
        document.getElementById('script-status-msg').textContent =
          'Could not parse notation. Please enter valid PGN/SAN (e.g. 1. e4 e5 2. Nf3 Nc6) or UCI.';
      }
    });

    document.getElementById('pick-sp-white')?.addEventListener('click', () => {
      selectedSpColor = 'w';
      document.getElementById('pick-sp-white').classList.add('selected');
      document.getElementById('pick-sp-black').classList.remove('selected');
    });
    document.getElementById('pick-sp-black')?.addEventListener('click', () => {
      selectedSpColor = 'b';
      document.getElementById('pick-sp-black').classList.add('selected');
      document.getElementById('pick-sp-white').classList.remove('selected');
    });

    document.getElementById('btn-start-single')?.addEventListener('click', () => {
      stopMultiplayerSync();
      scriptedGameActive = false;
      gameMode = 'single';
      roomCode = null;
      playerColor = selectedSpColor;
      window.history.replaceState({}, '', window.location.pathname);
      closeLobbyModal();
      resetChessBoard(true);
    });

    document.getElementById('pick-mp-white')?.addEventListener('click', () => {
      selectedMpColor = 'w';
      document.getElementById('pick-mp-white').classList.add('selected');
      document.getElementById('pick-mp-black').classList.remove('selected');
    });
    document.getElementById('pick-mp-black')?.addEventListener('click', () => {
      selectedMpColor = 'b';
      document.getElementById('pick-mp-black').classList.add('selected');
      document.getElementById('pick-mp-white').classList.remove('selected');
    });

    document.getElementById('btn-create-room')?.addEventListener('click', () => {
      createMultiplayerRoom(selectedMpColor);
    });

    document.getElementById('btn-enter-created-room')?.addEventListener('click', () => {
      closeLobbyModal();
    });

    document.getElementById('btn-copy-code')?.addEventListener('click', () => {
      if (!roomCode) return;
      navigator.clipboard?.writeText(roomCode);
      document.getElementById('mp-status-msg').textContent = `Copied room code ${roomCode}!`;
    });

    document.getElementById('btn-copy-link')?.addEventListener('click', () => {
      if (!roomCode) return;
      const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
      navigator.clipboard?.writeText(inviteUrl);
      document.getElementById('mp-status-msg').textContent = 'Copied invite link to clipboard!';
    });

    document.getElementById('room-pill')?.addEventListener('click', () => {
      openLobbyModal('multi');
    });

    document.getElementById('btn-join-room')?.addEventListener('click', () => {
      const val = document.getElementById('input-room-code').value;
      joinMultiplayerRoom(val);
    });

    document.getElementById('input-room-code')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        joinMultiplayerRoom(e.target.value);
      }
    });

    document.getElementById('btn-checkmate-stepback')?.addEventListener('click', () => {
      stepScriptBackward();
    });
    document.getElementById('btn-checkmate-replay')?.addEventListener('click', () => {
      replayKingFallSequence();
    });
    function openHomeScreen() {
      pendingStartAction = null;
      isGameStarted = false;
      pendingAbilityTarget = null;
      activeGuardianShields = { w: null, b: null };
      clearAbilityVfx();
      rebuildGuardianShieldMeshes();
      resetBaselineLighting();
      resetBoardDeformation();
      clearTransientBattleFx();
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      try {
        localStorage.removeItem('wizard_chess_active_online_room');
      } catch (e) {}
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) overlay.classList.remove('visible');
      checkmateState.bannerVisible = false;
      clearSquareHighlights();
      selectedSquare = null;
      validMoves = [];
      const homeOverlay = document.getElementById('home-screen-overlay');
      if (homeOverlay) {
        homeOverlay.classList.remove('hidden');
        homeOverlay.classList.add('visible');
      }
      window.dispatchEvent(new CustomEvent('wizardchess:abilitytarget', { detail: null }));
      dispatchEnergyUpdate();
      window.dispatchEvent(new CustomEvent('wizardchess:openhome'));
    }

    function startGame(mode = 'pass_play', side = 'w') {
      if (!assetsLoaded) {
        pendingStartAction = { type: 'local', mode, side };
      }
      isGameStarted = true;
      gameMode = mode;
      if (mode === 'single') {
        playerColor = side === 'b' ? 'b' : 'w';
      } else {
        playerColor = 'w';
      }
      const homeOverlay = document.getElementById('home-screen-overlay');
      if (homeOverlay) {
        homeOverlay.classList.add('hidden');
        homeOverlay.classList.remove('visible');
      }
      if (assetsLoaded) {
        resetChessBoard(true, false);
      }
      window.dispatchEvent(new CustomEvent('wizardchess:gamestarted', { detail: { mode, side } }));
    }

    function startOnlineMatch(code, color = 'w', isRecovery = false, overrideBoardTheme = null) {
      if (!assetsLoaded) {
        pendingStartAction = { type: 'online', code, color, isRecovery, overrideBoardTheme };
        const homeOverlay = document.getElementById('home-screen-overlay');
        if (homeOverlay) {
          homeOverlay.classList.add('hidden');
          homeOverlay.classList.remove('visible');
        }
        return;
      }
      stopMultiplayerSync();
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (overrideBoardTheme) {
        setBoardTheme(overrideBoardTheme);
      }
      scriptedGameActive = false;
      gameMode = 'multi';
      playerColor = color === 'b' ? 'b' : 'w';
      isGameStarted = true;
      roomCode = code;
      appliedMoveSeq = 0;
      appliedResetCount = 0;

      let stRoom = getStaticRoom(code);
      if (!stRoom || (!isRecovery && stRoom.status === 'finished' && Date.now() - (stRoom.updatedAt || 0) > 60000)) {
        stRoom = {
          code,
          status: 'playing',
          whiteJoined: true,
          blackJoined: true,
          boardTheme: overrideBoardTheme || activeBoardThemeId,
          turn: 'w',
          moves: [],
          gameOverState: null,
          rematchVotes: { w: false, b: false },
          resetCount: 0,
          updatedAt: Date.now()
        };
      } else {
        stRoom.whiteJoined = true;
        stRoom.blackJoined = true;
        if (overrideBoardTheme) stRoom.boardTheme = overrideBoardTheme;
        if (!stRoom.gameOverState) stRoom.status = 'playing';
        if (!stRoom.rematchVotes) stRoom.rematchVotes = { w: false, b: false };
        stRoom.updatedAt = Date.now();
      }
      saveAndBroadcastStaticRoom(stRoom);
      try {
        localStorage.setItem(
          'wizard_chess_active_online_room',
          JSON.stringify({ code, color: playerColor, boardTheme: stRoom.boardTheme || activeBoardThemeId, ts: Date.now() })
        );
      } catch (e) {}

      resetChessBoard(true, false);
      startMultiplayerSync(code);
      applyRemoteRoomState(stRoom);

      const homeOverlay = document.getElementById('home-screen-overlay');
      if (homeOverlay) {
        homeOverlay.classList.add('hidden');
        homeOverlay.classList.remove('visible');
      }
      const checkmateOverlay = document.getElementById('checkmate-overlay');
      if (checkmateOverlay) checkmateOverlay.classList.remove('visible');
      checkmateState.bannerVisible = false;

      window.dispatchEvent(
        new CustomEvent('wizardchess:rematchstate', {
          detail: { myVote: false, opponentVote: false, bothAgreed: false }
        })
      );
      window.dispatchEvent(
        new CustomEvent('wizardchess:gamestarted', {
          detail: { mode: 'multi', side: playerColor, roomCode: code }
        })
      );
    }

    function resumeOnlineMatch() {
      try {
        const raw = localStorage.getItem('wizard_chess_active_online_room');
        if (!raw) return false;
        const saved = JSON.parse(raw);
        if (!saved || !saved.code || Date.now() - (saved.ts || 0) > 10 * 60 * 1000) {
          localStorage.removeItem('wizard_chess_active_online_room');
          return false;
        }
        const stRoom = getStaticRoom(saved.code);
        if (!stRoom || stRoom.status === 'finished') return false;
        startOnlineMatch(saved.code, saved.color || 'w', true);
        return true;
      } catch (e) {
        return false;
      }
    }

    async function requestOnlineRematch() {
      if (gameMode !== 'multi' || !roomCode || rematchInFlight) return false;
      rematchInFlight = true;
      try {
        const serverRes = await mpApiRequest(`/api/rooms/${encodeURIComponent(roomCode)}/rematch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ color: playerColor })
        });
        if (serverRes && serverRes.ok && serverRes.room) {
          saveAndBroadcastStaticRoom(serverRes.room);
          applyRemoteRoomState(serverRes.room);
          if (serverRes.room.resetCount > appliedResetCount) {
            const overlay = document.getElementById('checkmate-overlay');
            if (overlay) overlay.classList.remove('visible');
            checkmateState.bannerVisible = false;
            return true;
          }
          return false;
        }

        const stRoom = getStaticRoom(roomCode);
        if (!stRoom) return false;
        stRoom.rematchVotes = stRoom.rematchVotes || { w: false, b: false };
        stRoom.rematchVotes[playerColor] = true;
        stRoom.updatedAt = Date.now();

        const bothAgreed = Boolean(stRoom.rematchVotes.w && stRoom.rematchVotes.b);
        if (bothAgreed) {
          stRoom.moves = [];
          stRoom.turn = 'w';
          stRoom.status = 'playing';
          stRoom.gameOverState = null;
          stRoom.rematchVotes = { w: false, b: false };
          stRoom.resetCount = (stRoom.resetCount || 0) + 1;
          saveAndBroadcastStaticRoom(stRoom);
          applyRemoteRoomState(stRoom);
          const overlay = document.getElementById('checkmate-overlay');
          if (overlay) overlay.classList.remove('visible');
          checkmateState.bannerVisible = false;
          return true;
        } else {
          saveAndBroadcastStaticRoom(stRoom);
          applyRemoteRoomState(stRoom);
          return false;
        }
      } finally {
        rematchInFlight = false;
      }
    }

    document.getElementById('btn-checkmate-newgame')?.addEventListener('click', async () => {
      if (gameMode === 'multi' && roomCode) {
        await requestOnlineRematch();
      } else {
        const overlay = document.getElementById('checkmate-overlay');
        if (overlay) overlay.classList.remove('visible');
        checkmateState.bannerVisible = false;
        resetChessBoard(true, false);
      }
    });
    document.getElementById('btn-end-home')?.addEventListener('click', () => {
      openHomeScreen();
    });
    document.getElementById('btn-open-home')?.addEventListener('click', () => {
      openHomeScreen();
    });
    document.getElementById('btn-start-game')?.addEventListener('click', () => {
      startGame(gameMode, playerColor);
    });
    document.getElementById('btn-checkmate-dismiss')?.addEventListener('click', () => {
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) overlay.classList.remove('visible');
      checkmateState.bannerVisible = false;
      activeCamTransition = null;
      orbitControls.enabled = true;
      window.dispatchEvent(new CustomEvent('wizardchess:overlaydismissed', { detail: { dismissed: true } }));
    });

    // =========================================================================
    // Programmatic API for Automated Verification & Camera Inspection
    // =========================================================================
    window.wizardChess = {
      setCameraPreset,
      setCameraPose,
      setCameraLook: setCameraPose,
      setCameraKeySpeedPercent,
      setCameraRotSpeedPercent,
      setWallStoneLook,
      nextWallStoneLook,
      prevWallStoneLook,
      setFloorStoneLook,
      nextFloorStoneLook,
      prevFloorStoneLook,
      WALL_STONE_LOOKS,
      FLOOR_STONE_LOOKS,
      holdCameraKey: (code, down = true) => {
        if (down) heldCameraKeys.add(code);
        else heldCameraKeys.delete(code);
      },
      executeChessMove,
      triggerAIMoveNow,
      undoLastMove,
      setBoardTheme,
      setCaptureFx,
      setRoyalAura,
      setPedestalStyle,
      setMoveHighlightStyle,
      setMoveTrailStyle,
      setTacticalAbility,
      setLiveMatchSettings,
      activateTacticalAbility,
      cancelAbilityTargeting,
      getTacticalState: () => ({
        equippedTacticalAbility,
        captureEnergyByColor: { ...captureEnergyByColor },
        kingClashActive,
        pendingAbilityTarget: pendingAbilityTarget ? { ...pendingAbilityTarget } : null,
        activeGuardianShields: {
          w: activeGuardianShields.w ? { ...activeGuardianShields.w } : null,
          b: activeGuardianShields.b ? { ...activeGuardianShields.b } : null
        }
      }),
      replayKingFallSequence,
      reopenEndOverlay,
      requestOnlineRematch,
      resumeOnlineMatch,
      resetChessBoard,
      startGame,
      startOnlineMatch,
      openHomeScreen,
      getSoloKingState: () => ({ ...soloKingState }),
      getGameMode: () => gameMode,
      setGameMode: (m) => { gameMode = m; updateTurnUI(); },
      isGameStarted: () => isGameStarted,
      openLobbyModal,
      closeLobbyModal,
      toggleUI,
      loadNotation: (pgn, opts) => loadNotationScript(pgn, opts),
      stepScriptForward,
      stepScriptBackward,
      triggerCheckmateSequence,
      testColumnCollisionSlide: (startArr, endArr, steps = 20) => {
        activeCamTransition = null;
        camera.position.set(startArr[0], startArr[1], startArr[2]);
        const path = [];
        for (let i = 1; i <= steps; i++) {
          const u = i / steps;
          const prev = camera.position.clone();
          camera.position.set(
            startArr[0] + (endArr[0] - startArr[0]) * u,
            startArr[1] + (endArr[1] - startArr[1]) * u,
            startArr[2] + (endArr[2] - startArr[2]) * u
          );
          enforceCathedralBoundsAndSolidColumns(prev, camera.position, orbitControls.target);
          path.push(camera.position.toArray().map((v) => Number(v.toFixed(3))));
        }
        renderer.render(scene, camera);
        return path;
      },
      setSinglePlayerSide: (color) => {
        stopMultiplayerSync();
        scriptedGameActive = false;
        gameMode = 'single';
        playerColor = color === 'b' ? 'b' : 'w';
        resetChessBoard(true);
      },
      setupCustomScenario: (pieces, turn = 'w') => {
        stopMultiplayerSync();
        if (aiTimer) {
          clearTimeout(aiTimer);
          aiTimer = null;
        }
        activeMoveTweens.length = 0;
        isAnimatingMove = false;
        gameOver = false;
        gameOverDispatched = false;
        scriptedGameActive = false;
        scriptDeviated = false;
        preMoveHighlightTask = null;
        clearCheckmateSequence();
        clearSquareHighlights();
        clearAllPieces();
        for (const p of pieces) {
          const inst = instantiatePiece(p.type, p.color, p.r, p.c);
          inst.hasMoved = Boolean(p.hasMoved);
          boardState[p.r][p.c] = inst;
        }
        currentTurn = turn;
        updateTurnUI();
        renderer.render(scene, camera);
      },
      triggerDemoCapture: () => {
        // Set up an immediate pawn capture (e4 x d5) and execute it
        resetChessBoard(true);
        // Move White e2->e4 and Black d7->d5 immediately on boardState, then animate White e4xd5
        const wp = boardState[6][4];
        boardState[6][4] = null;
        boardState[4][4] = wp;
        wp.r = 4; wp.c = 4;
        wp.mesh.position.copy(boardToWorld(4, 4));

        const bp = boardState[1][3];
        boardState[1][3] = null;
        boardState[3][3] = bp;
        bp.r = 3; bp.c = 3;
        bp.mesh.position.copy(boardToWorld(3, 3));

        currentTurn = 'w';
        return executeChessMove(4, 4, 3, 3);
      },
      getState: () => ({
        gameMode,
        scriptedGameActive,
        scriptDeviated,
        scriptMovesCount: scriptMoves.length,
        scriptCursor,
        moveHistoryCount: moveHistory.length,
        preMoveHighlightActive: Boolean(preMoveHighlightTask),
        selectedSquare,
        validMovesCount: validMoves.length,
        highlightMeshCount: squareHighlightsGroup.children.length,
        uiHidden: document.body.classList.contains('cinematic-ui-hidden'),
        playerColor,
        currentTurn,
        roomCode,
        isAnimatingMove,
        gameOver,
        checkmateState: { ...checkmateState },
        capturedByWhite,
        capturedByBlack,
        activeBoardThemeId,
        activeCaptureFx,
        activeRoyalAura,
        activePedestalStyle,
        activeMoveHighlightStyle,
        activeMoveTrail,
        equippedTacticalAbility,
        captureEnergyByColor: { ...captureEnergyByColor },
        kingClashActive,
        pendingAbilityTarget: pendingAbilityTarget ? { ...pendingAbilityTarget } : null,
        activeGuardianShields: {
          w: activeGuardianShields.w ? { ...activeGuardianShields.w } : null,
          b: activeGuardianShields.b ? { ...activeGuardianShields.b } : null
        },
        boardDecorCount: boardDecorGroup.children.length,
        hasFatalMistakeContext: Boolean(lastFatalMistakeContext),
        isEpicFinisherActive: Boolean(epicFinisherState.active),
        cameraPos: camera.position.toArray(),
        cameraTarget: orbitControls.target.toArray(),
        playerCamSide,
        overheadCamSide,
        sideCamSide,
        cathedralWideSide,
        cameraKeySpeedPct,
        cameraRotSpeedPct,
        wallStoneLookIndex: currentWallStoneLookIdx,
        wallStoneLookName: WALL_STONE_LOOKS[currentWallStoneLookIdx]?.name || '',
        floorStoneLookIndex: currentFloorStoneLookIdx,
        floorStoneLookName: FLOOR_STONE_LOOKS[currentFloorStoneLookIdx]?.name || '',
        floorMaterialRoughness: cathedralFloorMats[0]?.roughness ?? null,
        floorMaterialMetalness: cathedralFloorMats[0]?.metalness ?? null,
        keyMoveVelocity: keyMoveVelocity.toArray().map((v) => Number(v.toFixed(4))),
        keyRotVelocity: {
          yaw: Number(keyRotVelocity.yaw.toFixed(4)),
          pitch: Number(keyRotVelocity.pitch.toFixed(4))
        },
        cathedralBounds: CATHEDRAL_BOUNDS,
        solidColumnsCount: CATHEDRAL_SOLID_PILLARS.filter((p) => p.isColumn).length,
        brazierPillars: CATHEDRAL_SOLID_PILLARS.filter((p) => !p.isColumn),
        telemetry: cameraTelemetry
      }),
      captureScreenshot: async (filename) => {
        renderer.render(scene, camera);
        const outCanvas = document.createElement('canvas');
        outCanvas.width = renderer.domElement.width;
        outCanvas.height = renderer.domElement.height;
        const ctx = outCanvas.getContext('2d');
        ctx.drawImage(renderer.domElement, 0, 0);

        const scale = outCanvas.width / window.innerWidth;

        // Draw Gothic Cathedral Checkmate Banner if active
        if (checkmateState.bannerVisible) {
          ctx.save();
          ctx.scale(scale, scale);
          const bw = 560;
          const bh = 168;
          const bx = (window.innerWidth - bw) / 2;
          const by = 84;

          ctx.fillStyle = 'rgba(10, 12, 20, 0.94)';
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.88)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 6);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx + 6, by + 6, bw - 12, bh - 12, 4);
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(212, 175, 55, 0.88)';
          ctx.font = '600 12px Georgia, serif';
          ctx.fillText('✦   SANCTUM JUDGMENT   ✦', window.innerWidth / 2, by + 28);

          ctx.fillStyle = '#f5d76e';
          ctx.font = '26px serif';
          const crownChar = checkmateState.winnerColor === 'b' ? '♚' : '♔';
          ctx.fillText(crownChar, window.innerWidth / 2, by + 56);

          ctx.fillStyle = '#f7e299';
          ctx.font = 'bold 40px Georgia, serif';
          ctx.fillText('C H E C K M A T E', window.innerWidth / 2, by + 102);

          ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
          ctx.beginPath();
          ctx.moveTo(bx + 90, by + 116);
          ctx.lineTo(bx + bw - 90, by + 116);
          ctx.stroke();

          const subTxt =
            document.getElementById('checkmate-subtitle')?.textContent ||
            'WHITE TRIUMPHS • THE BLACK KING HAS FALLEN';
          ctx.fillStyle = '#f0ece1';
          ctx.font = 'bold 14px Georgia, serif';
          ctx.fillText(subTxt.toUpperCase(), window.innerWidth / 2, by + 142);
          ctx.restore();
        }

        // Only draw HUD summary bar if UI is NOT hidden by cinematic mode
        if (!document.body.classList.contains('cinematic-ui-hidden')) {
          ctx.save();
          ctx.scale(scale, scale);
          ctx.fillStyle = 'rgba(12, 15, 22, 0.82)';
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(16, 16, 520, 42, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#d4af37';
          ctx.font = 'bold 13px Inter, sans-serif';
          ctx.fillText('WIZARD CHESS', 30, 42);

          const turnStr = document.getElementById('turn-text')?.textContent || '';
          const modeStr = document.getElementById('mode-badge')?.textContent || '';
          ctx.fillStyle = '#f0ece1';
          ctx.font = '600 13px Inter, sans-serif';
          ctx.fillText(`${turnStr}   |   ${modeStr}`, 155, 42);

          if (lobbyModal?.classList.contains('open')) {
            ctx.fillStyle = 'rgba(6, 8, 14, 0.72)';
            ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
            const cw = 440;
            const ch = 290;
            const cx = (window.innerWidth - cw) / 2;
            const cy = (window.innerHeight - ch) / 2;
            ctx.fillStyle = 'rgba(14, 17, 26, 0.96)';
            ctx.strokeStyle = '#d4af37';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx, cy, cw, ch, 16);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#d4af37';
            ctx.font = 'bold 18px Inter, sans-serif';
            ctx.fillText('MULTIPLAYER LOBBY • ROOM CODE', cx + 28, cy + 42);

            ctx.fillStyle = '#9aa0a6';
            ctx.font = '13px Inter, sans-serif';
            ctx.fillText('Share this 4-character Room Code with Player 2:', cx + 28, cy + 82);

            ctx.fillStyle = '#f5d76e';
            ctx.font = 'bold 38px monospace';
            ctx.fillText(roomCode || '----', cx + 150, cy + 138);

            ctx.fillStyle = '#4ea8de';
            ctx.font = '600 14px Inter, sans-serif';
            ctx.fillText('Create Room  •  Join Room by Code  •  Live Move Sync', cx + 42, cy + 195);

            ctx.fillStyle = '#f0ece1';
            ctx.font = '13px Inter, sans-serif';
            ctx.fillText(`Host Assigned: ${playerColor === 'w' ? 'White' : 'Black'}  |  Status: Waiting for Opponent`, cx + 48, cy + 240);
          }
          ctx.restore();
        }

        const dataUrl = outCanvas.toDataURL('image/png');
        const res = await fetch('/api/upload-screenshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: dataUrl, filename })
        });
        return res.json();
      }
    };

    window.wizardChess.stepBy = (seconds, steps = 24) => {
      const subDt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        stepScene(subDt, false);
      }
      renderer.render(scene, camera);
    };

    // =========================================================================
    // Main Animation Loop
    // =========================================================================
    let elapsedTotal = 0;
    function stepScene(dt, doRender = true) {
      elapsedTotal += dt;
      const prevCamPos = camera.position.clone();

      for (const mixer of activeMixers) {
        mixer.update(dt);
      }

      // Feature 3c: Advance pre-move piece selection & valid-squares highlight beat before executing scripted move
      if (preMoveHighlightTask && !isAnimatingMove) {
        preMoveHighlightTask.elapsedSim += dt;
        const wallElapsed = (performance.now() - preMoveHighlightTask.startWallMs) / 1000;
        if (
          preMoveHighlightTask.elapsedSim >= preMoveHighlightTask.duration ||
          wallElapsed >= preMoveHighlightTask.duration
        ) {
          const mv = preMoveHighlightTask.move;
          const fromScriptFlag = Boolean(preMoveHighlightTask.fromScript);
          preMoveHighlightTask = null;
          executeChessMove(mv.fromR, mv.fromC, mv.toR, mv.toC, { fromScript: fromScriptFlag });
        }
      }

      for (let i = activeMoveTweens.length - 1; i >= 0; i--) {
        const done = activeMoveTweens[i](dt);
        if (done) activeMoveTweens.splice(i, 1);
      }

      // Feature 4: Video-game style WASD + R/F camera translation AND Arrow-key camera rotation
      // with separate UI-configurable Move Speed & Rot Speed (both default 10%) and smooth ease-in / ease-out velocity damping
      if (!isAnimatingMove) {
        const moveSpeedScale = cameraKeySpeedPct / 100;
        const rotSpeedScale = cameraRotSpeedPct / 100;
        const maxMoveSpeed = 3.2 * moveSpeedScale; // 0.32 m/s at default 10%
        const maxVertSpeed = 2.6 * moveSpeedScale; // 0.26 m/s at default 10%
        const maxRotSpeed = 1.2 * rotSpeedScale;   // 0.12 rad/s at default 10%

        const forward = new THREE.Vector3().subVectors(orbitControls.target, camera.position);
        forward.y = 0;
        if (forward.lengthSq() < 1e-6) {
          camera.getWorldDirection(forward);
          forward.y = 0;
        }
        forward.normalize();
        const right = new THREE.Vector3(-forward.z, 0, forward.x).normalize();

        const horizDir = new THREE.Vector3(0, 0, 0);
        if (heldCameraKeys.has('KeyW')) horizDir.add(forward);
        if (heldCameraKeys.has('KeyS')) horizDir.sub(forward);
        if (heldCameraKeys.has('KeyD')) horizDir.add(right);
        if (heldCameraKeys.has('KeyA')) horizDir.sub(right);
        if (horizDir.lengthSq() > 1e-6) horizDir.normalize();

        const desiredMoveVel = horizDir.multiplyScalar(maxMoveSpeed);
        if (heldCameraKeys.has('KeyR')) desiredMoveVel.y += maxVertSpeed;
        if (heldCameraKeys.has('KeyF')) desiredMoveVel.y -= maxVertSpeed;

        let desiredYawVel = 0;
        let desiredPitchVel = 0;
        if (heldCameraKeys.has('ArrowLeft')) desiredYawVel += maxRotSpeed;
        if (heldCameraKeys.has('ArrowRight')) desiredYawVel -= maxRotSpeed;
        if (heldCameraKeys.has('ArrowUp')) desiredPitchVel += maxRotSpeed;
        if (heldCameraKeys.has('ArrowDown')) desiredPitchVel -= maxRotSpeed;

        // Smooth ease-in when keys are pressed and smooth ease-out when keys are released
        const easeAlpha = 1 - Math.exp(-Math.max(0.001, dt) * 7.5);
        keyMoveVelocity.lerp(desiredMoveVel, easeAlpha);
        keyRotVelocity.yaw += (desiredYawVel - keyRotVelocity.yaw) * easeAlpha;
        keyRotVelocity.pitch += (desiredPitchVel - keyRotVelocity.pitch) * easeAlpha;

        if (keyMoveVelocity.lengthSq() < 1e-8 && desiredMoveVel.lengthSq() === 0) {
          keyMoveVelocity.set(0, 0, 0);
        }
        if (Math.abs(keyRotVelocity.yaw) < 1e-5 && desiredYawVel === 0) keyRotVelocity.yaw = 0;
        if (Math.abs(keyRotVelocity.pitch) < 1e-5 && desiredPitchVel === 0) keyRotVelocity.pitch = 0;

        const hasActiveMove = keyMoveVelocity.lengthSq() > 0;
        const hasActiveRot = keyRotVelocity.yaw !== 0 || keyRotVelocity.pitch !== 0;

        if (hasActiveMove || hasActiveRot) {
          activeCamTransition = null;

          if (hasActiveMove) {
            const moveDelta = keyMoveVelocity.clone().multiplyScalar(dt);
            const beforeMovePos = camera.position.clone();
            camera.position.add(moveDelta);
            enforceCathedralBoundsAndSolidColumns(beforeMovePos, camera.position, orbitControls.target);
            const actualMoveDelta = camera.position.clone().sub(beforeMovePos);
            orbitControls.target.add(actualMoveDelta);
          }

          if (hasActiveRot) {
            const lookOffset = new THREE.Vector3().subVectors(orbitControls.target, camera.position);
            const dist = Math.max(0.5, lookOffset.length());
            const dir = lookOffset.normalize();
            let yaw = Math.atan2(dir.x, dir.z);
            let pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));

            yaw += keyRotVelocity.yaw * dt;
            pitch = Math.max(-1.35, Math.min(1.35, pitch + keyRotVelocity.pitch * dt));

            const cosP = Math.cos(pitch);
            const newOffset = new THREE.Vector3(
              Math.sin(yaw) * cosP * dist,
              Math.sin(pitch) * dist,
              Math.cos(yaw) * cosP * dist
            );
            orbitControls.target.copy(camera.position).add(newOffset);
          }

          if (heldCameraKeys.size > 0) {
            document
              .querySelectorAll('#btn-cam-player, #btn-cam-wide, #btn-cam-top, #btn-cam-side')
              .forEach((b) => b.classList.remove('active'));
          }
        }
      }

      if (activeCamTransition && !isAnimatingMove) {
        activeCamTransition.elapsed += dt;
        const u = Math.min(1, activeCamTransition.elapsed / activeCamTransition.duration);
        const ease = easeInOutCubic(u);
        camera.position.lerpVectors(activeCamTransition.startPos, activeCamTransition.endPos, ease);
        orbitControls.target.lerpVectors(activeCamTransition.startTarget, activeCamTransition.endTarget, ease);
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
        if (u >= 1) {
          activeCamTransition = null;
          flushOrbitControlsDamping();
        }
      } else if (orbitControls.enabled && !isAnimatingMove) {
        orbitControls.update();
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
      } else if (isAnimatingMove) {
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
      }

      if (impactFlashLight.intensity > 0) {
        impactFlashLight.intensity = Math.max(0, impactFlashLight.intensity - dt * 28);
      }

      for (let i = shatterDebris.length - 1; i >= 0; i--) {
        const d = shatterDebris[i];
        d.life -= dt;
        if (d.life <= 0) {
          scene.remove(d.mesh);
          shatterDebris.splice(i, 1);
          continue;
        }
        d.vel.y -= 9.8 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        if (d.mesh.position.y < BOARD_SURFACE_Y + 0.03) {
          d.mesh.position.y = BOARD_SURFACE_Y + 0.03;
          d.vel.y *= -0.35;
          d.vel.x *= 0.72;
          d.vel.z *= 0.72;
        }
        // Bounce flying stone shards off intact pieces on the board so all statues feel solid
        if (d.mesh.position.y < BOARD_SURFACE_Y + 0.48) {
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              const p = boardState[r][c];
              if (p && p.mesh) {
                const rx = d.mesh.position.x - p.mesh.position.x;
                const rz = d.mesh.position.z - p.mesh.position.z;
                const rDist = Math.hypot(rx, rz);
                if (rDist < 0.165 && rDist > 0.0001) {
                  const nx = rx / rDist;
                  const nz = rz / rDist;
                  d.mesh.position.x = p.mesh.position.x + nx * 0.165;
                  d.mesh.position.z = p.mesh.position.z + nz * 0.165;
                  const vn = d.vel.x * nx + d.vel.z * nz;
                  if (vn < 0) {
                    d.vel.x -= 1.55 * vn * nx;
                    d.vel.z -= 1.55 * vn * nz;
                  }
                }
              }
            }
          }
        }
        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;
        if (d.life < 0.5) {
          const s = Math.max(0.01, d.life * 2);
          d.mesh.scale.setScalar((d.baseScale || 0.036) * s);
        }
      }

      // Advance Move Trail Sparks
      for (let i = moveTrailSparks.length - 1; i >= 0; i--) {
        const sp = moveTrailSparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          moveTrailSparks.splice(i, 1);
          continue;
        }
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.y += dt * 5.0;
        const uLife = Math.max(0.01, sp.life / sp.maxLife);
        sp.mesh.scale.setScalar(sp.baseScale * uLife);
      }

      // Advance Capture Lightning Bolts & Geometric Starburst Shockwaves (dispose on expiry)
      for (let i = captureLightningBolts.length - 1; i >= 0; i--) {
        const b = captureLightningBolts[i];
        b.life -= dt;
        if (b.life <= 0) {
          scene.remove(b.line);
          b.line.geometry?.dispose?.();
          b.line.material?.dispose?.();
          captureLightningBolts.splice(i, 1);
          continue;
        }
        b.line.material.opacity = Math.max(0, b.life / b.maxLife);
      }
      for (let i = captureGeometricPulses.length - 1; i >= 0; i--) {
        const p = captureGeometricPulses[i];
        p.life -= dt;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          p.mesh.geometry?.dispose?.();
          p.mesh.material?.dispose?.();
          captureGeometricPulses.splice(i, 1);
          continue;
        }
        const prog = 1 - p.life / p.maxLife;
        const s = p.startScale + (p.endScale - p.startScale) * prog;
        p.mesh.scale.setScalar(s);
        p.mesh.rotation.y += p.spinSpeed * dt;
        if (p.isWireShell) p.mesh.rotation.x += p.spinSpeed * 0.6 * dt;
        p.mesh.material.opacity = Math.max(0, (1 - prog) * 0.92);
      }

      // Advance Half-Board Destruction Fissures & Erupting Geometric Spikes (dispose cleanly on expiry)
      for (let i = halfBoardDestructionEffects.length - 1; i >= 0; i--) {
        const eff = halfBoardDestructionEffects[i];
        eff.life -= dt;
        if (eff.life <= 0) {
          scene.remove(eff.group);
          disposeObjectTree(eff.group);
          halfBoardDestructionEffects.splice(i, 1);
          continue;
        }
        const prog = 1 - eff.life / eff.maxLife;
        const fadeOut = eff.life < 0.75 ? eff.life / 0.75 : 1;
        for (let f = 0; f < eff.fissures.length; f++) {
          const item = eff.fissures[f];
          item.mat.opacity = item.baseOpacity * fadeOut;
        }
        const spikeRise = prog < 0.18 ? prog / 0.18 : 1;
        for (let s = 0; s < eff.spikes.length; s++) {
          const sp = eff.spikes[s];
          sp.mesh.rotation.y += sp.spinY * dt;
          sp.mesh.scale.set(
            sp.baseScaleX * fadeOut,
            sp.baseScaleY * spikeRise * fadeOut,
            sp.baseScaleX * fadeOut
          );
          sp.mat.opacity = 0.92 * fadeOut;
        }
      }

      // Animate Purchased Board Sculptures & Perimeter Ambient Sparks
      for (let i = 0; i < boardThemeAnimatables.length; i++) {
        const anim = boardThemeAnimatables[i];
        anim.mesh.position.y = anim.baseY + Math.sin(elapsedTotal * 2.1 + anim.phase) * anim.bobAmp;
        anim.mesh.rotation.y += anim.rotSpeed * dt;
        if (anim.spinX) anim.mesh.rotation.x += anim.rotSpeed * 0.45 * dt;
      }
      const activeThemeCfg = BOARD_THEME_CONFIGS[activeBoardThemeId];
      if (activeThemeCfg && activeThemeCfg.decorLevel >= 1 && isGameStarted) {
        const spawnInterval = Math.max(0.14, 0.46 - activeThemeCfg.decorLevel * 0.08);
        boardAmbientSparkAccum += dt;
        if (boardAmbientSparkAccum >= spawnInterval && boardAmbientSparks.length < 18) {
          boardAmbientSparkAccum = 0;
          const halfRim = 4.0 * BOARD_SQ_SIZE + 0.11;
          const side = Math.floor(Math.random() * 4);
          const along = (Math.random() * 2 - 1) * halfRim;
          const sx = side < 2 ? along : (side === 2 ? -halfRim : halfRim);
          const sz = side < 2 ? (side === 0 ? -halfRim : halfRim) : along;
          const spMat = getTrailSparkMaterial(activeThemeCfg.accentColor);
          const spMesh = new THREE.Mesh(sharedTrailSparkGeo, spMat);
          const szBase = 0.013 + activeThemeCfg.decorLevel * 0.003;
          spMesh.scale.setScalar(szBase);
          spMesh.position.set(sx, BOARD_SURFACE_Y + 0.02, sz);
          scene.add(spMesh);
          boardAmbientSparks.push({
            mesh: spMesh,
            baseScale: szBase,
            life: 1.15,
            maxLife: 1.15,
            riseSpeed: 0.18 + activeThemeCfg.decorLevel * 0.04
          });
        }
      }
      for (let i = boardAmbientSparks.length - 1; i >= 0; i--) {
        const bs = boardAmbientSparks[i];
        bs.life -= dt;
        if (bs.life <= 0) {
          scene.remove(bs.mesh);
          boardAmbientSparks.splice(i, 1);
          continue;
        }
        bs.mesh.position.y += bs.riseSpeed * dt;
        bs.mesh.rotation.y += dt * 3.0;
        bs.mesh.scale.setScalar(bs.baseScale * Math.max(0.05, bs.life / bs.maxLife));
      }

      // Advance volumetric GLSL brazier flames & active warm firelight flicker
      for (let i = 0; i < brazierFireUniforms.length; i++) {
        brazierFireUniforms[i].uTime.value = elapsedTotal;
      }
      for (let i = 0; i < brazierGlowSprites.length; i++) {
        const sp = brazierGlowSprites[i];
        const baseOp = sp.userData.baseOpacity || 0.4;
        const seed = sp.userData.seed || 0;
        sp.material.opacity =
          baseOp +
          Math.sin(elapsedTotal * 5.2 + seed) * 0.045 +
          Math.cos(elapsedTotal * 8.4 + seed * 1.3) * 0.025;
      }
      for (let i = 0; i < brazierLights.length; i++) {
        const baseInt = brazierLights[i].userData.baseIntensity || 3.2;
        brazierLights[i].intensity =
          baseInt +
          Math.sin(elapsedTotal * 5.6 + i * 1.7) * 0.28 +
          Math.cos(elapsedTotal * 9.1 + i) * 0.16;
      }

      // Smoothly interpolate King Clash Cathedral Lighting & Animate Tactical Ability Pulses / Guardian Shield Domes
      const targetClashBlend = kingClashActive && isGameStarted && !gameOver ? 1 : 0;
      if (Math.abs(kingClashBlend - targetClashBlend) > 0.002) {
        kingClashBlend += (targetClashBlend - kingClashBlend) * Math.min(1, dt * 2.8);
        if (Math.abs(kingClashBlend - targetClashBlend) <= 0.002) {
          kingClashBlend = targetClashBlend;
        }
        applyCathedralLightingBlend(kingClashBlend);
      }

      // Advance Caster / Piece Tactical Skill Animations
      for (let i = activePieceSkillAnims.length - 1; i >= 0; i--) {
        const anim = activePieceSkillAnims[i];
        const piece = anim.piece;
        if (!piece || !piece.mesh || isAnimatingMove || piece.r !== anim.r || piece.c !== anim.c || boardState[anim.r]?.[anim.c] !== piece) {
          restorePieceRestPose(anim);
          activePieceSkillAnims.splice(i, 1);
          continue;
        }
        anim.elapsed += dt;
        const t = Math.min(1, anim.elapsed / anim.duration);
        const mesh = piece.mesh;
        if (t >= 1) {
          restorePieceRestPose(anim);
          activePieceSkillAnims.splice(i, 1);
          continue;
        }

        if (anim.style === 'radar_sweep') {
          const lift = Math.sin(t * Math.PI) * 0.11;
          const sweep = Math.sin(t * Math.PI * 2.0) * 0.65 * (1 - t * 0.35);
          mesh.position.set(anim.baseX, BOARD_SURFACE_Y + lift, anim.baseZ);
          mesh.rotation.set(0, anim.baseRotY + sweep, 0);
        } else if (anim.style === 'glide_hop') {
          const hop = Math.sin(t * Math.PI) * 0.13;
          const breath = 1 + Math.sin(t * Math.PI) * 0.07;
          mesh.position.set(anim.baseX, BOARD_SURFACE_Y + hop, anim.baseZ);
          mesh.rotation.set(Math.sin(t * Math.PI) * 0.12, anim.baseRotY, 0);
          mesh.scale.setScalar(BOARD_SQ_SIZE * breath);
        } else if (anim.style === 'slam_ward') {
          let yOff = 0;
          let tiltX = 0;
          let sMult = 1;
          if (t < 0.32) {
            const p = t / 0.32;
            const easeOut = 1 - (1 - p) * (1 - p);
            yOff = easeOut * 0.25;
            tiltX = -easeOut * 0.2;
          } else if (t < 0.42) {
            const p = (t - 0.32) / 0.1;
            yOff = (1 - p * p) * 0.25;
            tiltX = -(1 - p) * 0.2;
          } else {
            const p = (t - 0.42) / 0.58;
            const recoil = Math.sin(p * Math.PI) * Math.exp(-p * 3.5);
            yOff = recoil * 0.04;
            sMult = 1 + recoil * 0.08;
          }
          mesh.position.set(anim.baseX, BOARD_SURFACE_Y + yOff, anim.baseZ);
          mesh.rotation.set(tiltX, anim.baseRotY, 0);
          mesh.scale.setScalar(BOARD_SQ_SIZE * sMult);
        } else if (anim.style === 'arcane_cast') {
          const env = Math.sin(t * Math.PI);
          const turnMix = t < 0.28 ? t / 0.28 : (t > 0.72 ? (1 - t) / 0.28 : 1);
          const diff = ((anim.aimRotY - anim.baseRotY + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          mesh.position.set(anim.baseX, BOARD_SURFACE_Y + env * 0.11, anim.baseZ);
          mesh.rotation.set(env * 0.2, anim.baseRotY + diff * turnMix, 0);
        } else if (anim.style === 'royal_rally') {
          const lift = Math.sin(t * Math.PI) * 0.15;
          const breath = 1 + Math.sin(t * Math.PI) * 0.06;
          mesh.position.set(anim.baseX, BOARD_SURFACE_Y + lift, anim.baseZ);
          mesh.rotation.set(0, anim.baseRotY + Math.sin(t * Math.PI * 2) * 0.18, 0);
          mesh.scale.setScalar(BOARD_SQ_SIZE * breath);
        } else if (anim.style === 'brace_shield') {
          const lift = Math.sin(t * Math.PI) * 0.18;
          const twist = Math.sin(t * Math.PI) * 0.45;
          const sMult = 1 + Math.sin(t * Math.PI) * 0.07;
          mesh.position.set(anim.baseX, BOARD_SURFACE_Y + lift, anim.baseZ);
          mesh.rotation.set(0, anim.baseRotY + twist, 0);
          mesh.scale.setScalar(BOARD_SQ_SIZE * sMult);
        }
      }

      for (let i = activeAbilityPulses.length - 1; i >= 0; i--) {
        const ap = activeAbilityPulses[i];
        if (ap.delay && ap.delay > 0) {
          ap.delay -= dt;
          if (ap.mesh) ap.mesh.visible = false;
          continue;
        }
        if (ap.mesh && !ap.mesh.visible) ap.mesh.visible = true;
        ap.life -= dt;
        if (ap.life <= 0) {
          abilityVfxGroup.remove(ap.mesh);
          disposeAbilityMeshSafe(ap.mesh);
          activeAbilityPulses.splice(i, 1);
          continue;
        }
        const prog = 1 - ap.life / ap.maxLife;
        if (ap.arcFlight) {
          const f = ap.arcFlight;
          ap.mesh.position.set(
            f.fromX + (f.toX - f.fromX) * prog,
            f.fromY + (f.toY - f.fromY) * prog + Math.sin(prog * Math.PI) * f.apex,
            f.fromZ + (f.toZ - f.fromZ) * prog
          );
          ap.mesh.scale.setScalar(1 + Math.sin(prog * Math.PI) * 0.45);
          ap.mat.opacity = prog > 0.85 ? ((1 - prog) / 0.15) * ap.baseOpacity : ap.baseOpacity;
        } else if (ap.expand) {
          ap.mesh.scale.setScalar(1 + prog * (ap.endScale || 7.5));
          ap.mat.opacity = Math.max(0, (1 - prog) * ap.baseOpacity);
          if (ap.spinY) ap.mesh.rotation.y += dt * ap.spinY;
        } else {
          const fade = ap.life < 0.7 ? ap.life / 0.7 : 1;
          ap.mat.opacity = ap.baseOpacity * (0.72 + 0.28 * Math.sin(elapsedTotal * ap.pulseSpeed)) * fade;
          if (ap.spinY) ap.mesh.rotation.y += dt * ap.spinY;
          if (ap.spinX) ap.mesh.rotation.x += dt * ap.spinX;
          if (ap.bobAmp && typeof ap.baseY === 'number') {
            ap.mesh.position.y = ap.baseY + Math.sin(elapsedTotal * (ap.bobSpeed || 3.5)) * ap.bobAmp;
          }
          if (ap.scalePop) {
            const elapsed = ap.maxLife - ap.life;
            const pop = elapsed < 0.22 ? 0.18 + 0.82 * Math.sin((elapsed / 0.22) * (Math.PI * 0.5)) : 1;
            ap.mesh.scale.setScalar((ap.baseScale || 1) * pop);
          }
        }
      }

      for (let i = 0; i < guardianDomeGroup.children.length; i++) {
        const dome = guardianDomeGroup.children[i];
        dome.rotation.y += dt * 1.15;
        if (dome.children[2]) {
          dome.children[2].rotation.z += dt * 1.85;
        }
        const pulse = 1 + Math.sin(elapsedTotal * 3.8 + i) * 0.04;
        dome.scale.setScalar(pulse);
      }

      if (
        isAnimatingMove ||
        activeMoveTweens.length > 0 ||
        activePieceSkillAnims.length > 0 ||
        shatterDebris.length > 0 ||
        moveTrailSparks.length > 0 ||
        captureLightningBolts.length > 0 ||
        captureGeometricPulses.length > 0 ||
        activeAbilityPulses.length > 0 ||
        checkmateState.active
      ) {
        renderer.shadowMap.needsUpdate = true;
      }

      if (doRender) {
        renderer.render(scene, camera);
      }
    }

    let manualStepMode = false;
    window.wizardChess.setManualStepMode = (v) => {
      manualStepMode = Boolean(v);
    };

    function animate() {
      if (!navigator.webdriver && !manualStepMode) {
        requestAnimationFrame(animate);
      }
      if (manualStepMode) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      stepScene(dt || 0.016, true);
    }

    let lastSyncedW = initialViewport.w;
    let lastSyncedH = initialViewport.h;
    let lastSyncedDpr = getOptimalPixelRatio();

    function syncRendererViewport(force = false) {
      const { w, h } = getViewportDimensions();
      const dpr = getOptimalPixelRatio();
      if (!force && w === lastSyncedW && h === lastSyncedH && dpr === lastSyncedDpr) {
        return;
      }
      lastSyncedW = w;
      lastSyncedH = h;
      lastSyncedDpr = dpr;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      renderer.shadowMap.needsUpdate = true;
    }

    window.addEventListener('resize', () => syncRendererViewport(false));
    window.addEventListener('orientationchange', () => syncRendererViewport(true));
    if (typeof ResizeObserver !== 'undefined' && container) {
      const resizeObs = new ResizeObserver(() => syncRendererViewport(false));
      resizeObs.observe(container);
    }

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      syncRendererViewport(true);
      setBoardTheme(activeBoardThemeId);
      renderer.shadowMap.needsUpdate = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        clock.getDelta();
        syncRendererViewport(false);
        renderer.shadowMap.needsUpdate = true;
      }
    });

    // Startup sequence (Standalone Single-Player AI Studio Applet)
    (async () => {
      await loadAllAssets();
      const params = new URLSearchParams(window.location.search);
      const urlSide = params.get('side');
      if (urlSide === 'b' || urlSide === 'black') {
        playerColor = 'b';
      }
      if (isAutomatedTest) {
        isGameStarted = true;
      }
      if (pendingStartAction) {
        const queued = pendingStartAction;
        pendingStartAction = null;
        if (queued.type === 'online') {
          startOnlineMatch(queued.code, queued.color, queued.isRecovery, queued.overrideBoardTheme);
        } else {
          startGame(queued.mode, queued.side);
        }
      } else {
        resetChessBoard(true, true);
      }
      syncRendererViewport(true);
      if (navigator.webdriver) {
        window.wizardChess.stepBy(0.9, 15);
      } else {
        animate();
      }
    })();
}
