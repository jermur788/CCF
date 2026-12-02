// Angled 2.5D Stand View adapter (Three.js WebGL2, SPEC-multi-2d-functional-25d-v1-V1).
// Implements the exact 9-method MapRenderer contract in ../contract.js, consumes frozen MapFrame,
// emits neutral MapIntent (select-tree, propose-ground-point, focus-area, camera-change), and imports
// nothing from store.js or api.js.
import { Color, DirectionalLight, HemisphereLight, Matrix4, OrthographicCamera, PCFShadowMap, Raycaster, Scene, Spherical, Vector2, Vector3, WebGLRenderer } from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DEFAULT_ELEVATION_M, MAP_CAMERA_COMMANDS, MAP_INTENT_KINDS, createMapIntent, elevationOf } from '../contract.js';
import { buildStandScene, createSharedPrimitives, mapUVFromWorld, sceneZFromWorldZ, worldZFromSceneZ } from './geometry.js';

const DEFAULT_POLAR_RAD = (40 * Math.PI) / 180; // ~40 deg off vertical (within 35-45 deg requirement)
const DEFAULT_AZIMUTH_RAD = (22 * Math.PI) / 180;
const MIN_POLAR_RAD = 0.08;
const MAX_POLAR_RAD = Math.PI * 0.44; // ~79 deg off vertical; never clips underground
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 8.0;
const DRAG_THRESHOLD_PX = 5;

// Soft late-morning sun from the west-south-west so crowns show form and shadows fall east-north-east.
// (Scene axes: +X East, -Z North, +Y Up.) Presentation only.
const SUN_DIRECTION = new Vector3(-0.62, 1.0, 0.38).normalize();
const SHADOW_MAP_SIZE = 2048;

const byId = (id) => document.getElementById(id);

let activeInstance = null;

export function isWebGL2Available() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false;
  const probe = document.createElement('canvas');
  if (!probe || typeof probe.getContext !== 'function') return false;
  const gl = probe.getContext('webgl2');
  if (!gl) return false;
  const lose = typeof gl.getExtension === 'function' ? gl.getExtension('WEBGL_lose_context') : null;
  if (lose && typeof lose.loseContext === 'function') lose.loseContext();
  return true;
}

export function getActiveView25dDiagnostics() {
  return activeInstance ? activeInstance.getDiagnostics() : null;
}

export function createView25dRenderer() {
  let mounted = false;
  let containerEl = null;
  let canvasEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let primitives = null;
  let sun = null;
  let currentBuild = null;
  let deps = null;
  let lastFrame = null;
  let lastSceneKey = null;
  let legendExpanded = false;
  let baseHalfHeight = 28;
  let hasInitialCameraFit = false;
  let pendingFocusAreaId = null;
  let pointerDown = null;

  let lastRenderMs = 0;
  let renderCount = 0;
  let lastPickMs = 0;
  let pickCount = 0;
  let webglErrors = 0;
  // Incremented on every mount and destroy so a texture decode that finishes after destroy (or after a remount) can
  // never rebuild or draw into a disposed scene.
  let mountGeneration = 0;
  let mountStartedMs = 0;
  let assetsReadyAfterMs = null;
  let assetRebuilds = 0;
  let lodRebuckets = 0;
  let lodOverride = null; // test hook only (forceAssetLod)
  const viewProjection = new Matrix4();

  let onPointerDown = null;
  let onPointerUp = null;
  let onPointerCancel = null;
  let onContextLost = null;
  let onControlsChange = null;
  let honourFramedTargetY = false; // screenshot hook only: see frameWorldPoint
  let skipChangeDraw = false; // screenshot hook only: see frameWorldPoint

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const tmpOffset = new Vector3();
  const tmpSpherical = new Spherical();

  function emitIntent(intent) {
    if (deps && typeof deps.onIntent === 'function') {
      return deps.onIntent(intent);
    }
    return undefined;
  }

  function containerSize() {
    const el = containerEl || byId('map-pane');
    const w = Math.max(1, el ? el.clientWidth : 800);
    const h = Math.max(1, el ? el.clientHeight : 600);
    return { w, h };
  }

  function updateFrustum() {
    if (!camera || !renderer) return;
    const { w, h } = containerSize();
    const aspect = w / h;
    camera.left = -baseHalfHeight * aspect;
    camera.right = baseHalfHeight * aspect;
    camera.top = baseHalfHeight;
    camera.bottom = -baseHalfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function updateHudReadouts() {
    if (!camera) return;
    const { h } = containerSize();
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    const pxPerM = h / Math.max(worldHeight, 1e-4);
    const barM = [1, 2, 5, 10, 20, 50, 100].reduce((best, cand) =>
      Math.abs(cand * pxPerM - 78) < Math.abs(best * pxPerM - 78) ? cand : best, 10);
    const scaleText = byId('scale-text');
    if (scaleText) scaleText.textContent = barM + ' m';
    const scaleBar = byId('scale-bar');
    if (scaleBar) {
      const px = Math.max(24, Math.min(110, Math.round(barM * pxPerM)));
      scaleBar.setAttribute('width', String(px));
      scaleBar.setAttribute('viewBox', '0 0 ' + px + ' 9');
      const path = byId('scale-path');
      if (path) path.setAttribute('d', 'M 1 1 V 8 H ' + (px - 1) + ' V 1');
    }
    const mapStatus = byId('map-status');
    if (mapStatus && lastFrame) {
      const text = lastFrame.mapStatusText || '';
      mapStatus.hidden = !text;
      if (text) mapStatus.textContent = text;
    }
  }

  function sampleTargetGroundY(sceneX, sceneZ) {
    if (!currentBuild) return DEFAULT_ELEVATION_M;
    const zM = worldZFromSceneZ(sceneZ);
    for (const ab of currentBuild.areaBounds.values()) {
      if (sceneX >= ab.minX && sceneX <= ab.maxX && sceneZ >= ab.minZ && sceneZ <= ab.maxZ) {
        return ab.sampler.sampleY(sceneX, zM);
      }
    }
    return currentBuild.bounds.cy;
  }

  function clampControlsTarget() {
    if (!controls || !currentBuild) return;
    const b = currentBuild.bounds;
    const padX = Math.max(12, b.spanX * 0.45);
    const padZ = Math.max(12, b.spanZ * 0.45);
    const prevX = controls.target.x;
    const prevY = controls.target.y;
    const prevZ = controls.target.z;
    const nx = Math.min(b.maxX + padX, Math.max(b.minX - padX, prevX));
    const nz = Math.min(b.maxZ + padZ, Math.max(b.minZ - padZ, prevZ));
    // frameWorldPoint may aim at a point above the ground (e.g. canopy level); keep that height for its own update.
    const ny = honourFramedTargetY ? prevY : sampleTargetGroundY(nx, nz);
    const dx = nx - prevX;
    const dy = ny - prevY;
    const dz = nz - prevZ;
    if (Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5 || Math.abs(dz) > 1e-5) {
      controls.target.set(nx, ny, nz);
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
    }
  }

  // Asset LOD from projected crown size. Orthographic: pixels per metre depend on zoom and viewport height only, so orbit
  // and pan never change a tree's LOD except when it moves on/off screen. Hysteresis lives in geometry.js.
  function updateAssetLod() {
    if (!currentBuild || typeof currentBuild.updateLod !== 'function' || !camera || lodOverride !== null) return;
    const { w, h } = containerSize();
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const worldHeight = (camera.top - camera.bottom) / Math.max(camera.zoom, 1e-4);
    const changed = currentBuild.updateLod({
      viewProjection,
      pxPerM: h / Math.max(worldHeight, 1e-4),
      viewportWidthPx: w,
      viewportHeightPx: h,
    });
    if (changed) {
      lodRebuckets += 1;
      if (renderer) renderer.shadowMap.needsUpdate = true; // shadows follow the newly selected geometry
    }
  }

  function drawNow() {
    if (!mounted || !renderer || !scene || !camera) return;
    const t0 = performance.now();
    updateAssetLod();
    renderer.render(scene, camera);
    lastRenderMs = performance.now() - t0;
    renderCount += 1;
    updateHudReadouts();
  }

  function frameBounds(b, resetAngles) {
    if (!camera || !controls || !b) return;
    const { w, h } = containerSize();
    const aspect = w / h;
    const diag = Math.hypot(b.spanX, b.spanZ);
    const span = Math.max(diag, 22);
    // Keep the orthographic frustum comfortably padded (accounting for ~20 m vertical crown height projecting upward at 40 deg)
    // so back-row crowns and markers stay cleanly inside the viewport with zero top-edge clipping.
    const halfHForZ = Math.max(b.spanZ * 0.68, b.spanX / Math.max(aspect * 1.45, 0.5), 16);
    baseHalfHeight = Math.max(halfHForZ, span * 0.42) + 7.5;

    const dist = Math.max(span * 2.4, 140);
    let polar = DEFAULT_POLAR_RAD;
    let azimuth = DEFAULT_AZIMUTH_RAD;
    if (!resetAngles) {
      tmpOffset.copy(camera.position).sub(controls.target);
      if (tmpOffset.lengthSq() > 1e-4) {
        tmpSpherical.setFromVector3(tmpOffset);
        polar = Math.min(MAX_POLAR_RAD, Math.max(MIN_POLAR_RAD, tmpSpherical.phi));
        azimuth = tmpSpherical.theta;
      }
    }

    controls.target.set(b.cx, b.cy, b.cz);
    tmpSpherical.set(dist, polar, azimuth);
    tmpOffset.setFromSpherical(tmpSpherical);
    camera.position.copy(controls.target).add(tmpOffset);
    camera.zoom = 1.0;
    camera.near = -Math.max(400, dist * 2);
    camera.far = Math.max(1600, dist * 6);
    updateFrustum();
    controls.update();
  }

  function sceneCacheKey(frame) {
    if (!frame) return '';
    const sel = frame.selection || {};
    const areaIds = (frame.visibleAreas || []).map((a) => a.areaId).join(',');
    const draftKey = (frame.draftIds || []).join(',');
    const plantKey = frame.plantDraft ? frame.plantDraft.areaId + ':' + frame.plantDraft.u + ':' + frame.plantDraft.v : '';
    const spotKey = frame.spotDraft ? frame.spotDraft.areaId + ':' + frame.spotDraft.u + ':' + frame.spotDraft.v : '';
    return [
      frame.sceneRevision,
      frame.areaId || '',
      areaIds,
      sel.kind || '',
      sel.areaId || '',
      sel.id || '',
      draftKey,
      plantKey,
      spotKey,
      frame.mapMode || '',
      // Asset readiness: the first build after the embedded textures finish decoding switches procedural -> asset.
      primitives && primitives.assets && primitives.assets.ready ? 'assets' : 'procedural',
    ].join('|');
  }

  // Keep the directional shadow camera tight around the visible racks so the 2048 px shadow map stays crisp.
  function fitSunToBounds(b) {
    if (!sun || !b) return;
    const reach = Math.hypot(b.spanX, b.spanZ) * 0.5 + 18;
    const lift = Math.max(25, (b.maxTreeTopY || b.maxY) - b.minY + 10);
    sun.target.position.set(b.cx, b.cy, b.cz);
    sun.position.set(b.cx + SUN_DIRECTION.x * 200, b.cy + SUN_DIRECTION.y * 200, b.cz + SUN_DIRECTION.z * 200);
    const cam = sun.shadow.camera;
    cam.left = -reach;
    cam.right = reach;
    cam.top = reach;
    cam.bottom = -reach;
    cam.near = 200 - reach - lift;
    cam.far = 200 + reach + lift;
    cam.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  }

  function rebuildSceneIfNeeded(frame, force) {
    if (!scene || !primitives || !frame) return;
    const key = sceneCacheKey(frame);
    if (!force && key === lastSceneKey && currentBuild) return;
    lastSceneKey = key;

    if (currentBuild) {
      scene.remove(currentBuild.rootGroup);
      currentBuild.dispose();
      currentBuild = null;
    }

    currentBuild = buildStandScene(frame, primitives);
    scene.add(currentBuild.rootGroup);
    fitSunToBounds(currentBuild.bounds);
    if (renderer) renderer.shadowMap.needsUpdate = true;

    if (pendingFocusAreaId && currentBuild.areaBounds.has(pendingFocusAreaId)) {
      frameBounds(currentBuild.areaBounds.get(pendingFocusAreaId), false);
      pendingFocusAreaId = null;
      hasInitialCameraFit = true;
    } else if (!hasInitialCameraFit) {
      frameBounds(currentBuild.bounds, true);
      hasInitialCameraFit = true;
    }
  }

  function hitTestClientPoint(clientX, clientY) {
    if (!mounted || !canvasEl || !camera || !currentBuild) return null;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const rect = canvasEl.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;

    const t0 = performance.now();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    const mapMode = lastFrame ? lastFrame.mapMode : 'tree';
    let result = null;

    // In Select Tree mode, raycast crowns/trunks/snags/stumps first so angled 3D crown picks hit the frontmost tree.
    if (mapMode === 'tree' && currentBuild.pickableTreeMeshes.length > 0) {
      const hits = raycaster.intersectObjects(currentBuild.pickableTreeMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const lookup = hit.object && hit.object.userData ? hit.object.userData.lookup : null;
        const pick = lookup && hit.instanceId !== undefined ? lookup[hit.instanceId] : null;
        if (pick) {
          result = Object.freeze({
            areaId: pick.areaId,
            u: pick.u,
            v: pick.v,
            xM: pick.xM,
            zM: pick.zM,
            elevationM: elevationOf(pick),
            juvenileId: null,
            juvenileAreaId: null,
            treeId: pick.treeId,
            hitKind: 'tree',
          });
        }
      }
    }

    // Bare ground pick (or cell / plant / spot placement mode).
    if (!result && currentBuild.pickableGroundMeshes.length > 0) {
      const gHits = raycaster.intersectObjects(currentBuild.pickableGroundMeshes, false);
      if (gHits.length > 0) {
        const hit = gHits[0];
        const area = hit.object && hit.object.userData ? hit.object.userData.area : null;
        if (area) {
          const xM = hit.point.x;
          const zM = worldZFromSceneZ(hit.point.z);
          const elevationM = Number.isFinite(hit.point.y) ? hit.point.y : DEFAULT_ELEVATION_M;
          const uv = mapUVFromWorld(area, xM, zM);
          result = Object.freeze({
            areaId: area.areaId,
            u: uv.u,
            v: uv.v,
            xM,
            zM,
            elevationM,
            juvenileId: null,
            juvenileAreaId: null,
            treeId: null,
            hitKind: 'ground',
          });
        }
      }
    }

    lastPickMs = performance.now() - t0;
    pickCount += 1;
    return result;
  }

  function getCameraState() {
    const zoom = camera ? camera.zoom : 1;
    const isFit = Math.abs(zoom - 1.0) < 0.03;
    const centre = controls
      ? Object.freeze({ u: controls.target.x, v: controls.target.z })
      : null;
    return Object.freeze({
      zoom: Number(zoom.toFixed(3)),
      centre,
      isFit,
      canZoomIn: zoom < MAX_ZOOM - 0.05,
      canZoomOut: zoom > MIN_ZOOM + 0.05,
      canPanNorth: true,
      canPanSouth: true,
      canPanWest: true,
      canPanEast: true,
    });
  }

  function setCamera(command) {
    if (!mounted || !camera || !controls) return getCameraState();
    const cmd = command && typeof command === 'object' ? command : { kind: MAP_CAMERA_COMMANDS.SYNC };

    if (cmd.kind === MAP_CAMERA_COMMANDS.FIT) {
      if (currentBuild) frameBounds(currentBuild.bounds, true);
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.ZOOM) {
      const step = Number(cmd.step) || 0;
      const factor = step > 0 ? 1.25 : step < 0 ? 1 / 1.25 : 1;
      camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
      camera.updateProjectionMatrix();
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.PAN) {
      const east = Number(cmd.east) || 0;
      const south = Number(cmd.south) || 0;
      const panStepM = Math.max(3, (baseHalfHeight * 0.45) / Math.max(camera.zoom, 0.5));
      const dx = east * panStepM;
      const dz = south * panStepM; // North is -Z, South is +Z
      controls.target.x += dx;
      controls.target.z += dz;
      camera.position.x += dx;
      camera.position.z += dz;
      clampControlsTarget();
      controls.update();
      drawNow();
      return getCameraState();
    }

    if (cmd.kind === MAP_CAMERA_COMMANDS.SET) {
      if (Number.isFinite(cmd.zoom) && cmd.zoom > 0) {
        camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cmd.zoom));
        camera.updateProjectionMatrix();
      }
      if (cmd.centre === null && currentBuild) {
        frameBounds(currentBuild.bounds, true);
      }
      drawNow();
      return getCameraState();
    }

    updateFrustum();
    drawNow();
    return getCameraState();
  }

  function mount(container, mountDeps) {
    if (mountDeps && typeof mountDeps === 'object') {
      deps = mountDeps;
      if (mountDeps.initialFrame) {
        lastFrame = mountDeps.initialFrame;
        legendExpanded = Boolean(mountDeps.initialFrame.legendExpanded);
      }
    }
    if (mounted) return;
    containerEl = container || byId('view25d-host');
    if (!containerEl) throw new Error('2.5D host container missing');

    canvasEl = document.createElement('canvas');
    canvasEl.className = 'view25d-canvas';
    canvasEl.setAttribute('aria-label', 'Angled 2.5D stand view canvas');
    const gl = typeof canvasEl.getContext === 'function'
      ? canvasEl.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true })
      : null;
    if (!gl) {
      canvasEl = null;
      throw new Error('WebGL2 context unavailable');
    }

    containerEl.replaceChildren(canvasEl);

    renderer = new WebGLRenderer({
      canvas: canvasEl,
      context: gl,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(new Color(0x0b1523), 1);
    // Soft directional shadows (percentage-closer filtering with a small blur radius).
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    // The sun and the stand only change when the scene is rebuilt, so the shadow map is re-rendered then (see
    // rebuildSceneIfNeeded) instead of on every orbit / pan / zoom frame.
    renderer.shadowMap.autoUpdate = false;

    scene = new Scene();
    scene.background = new Color(0x0b1523);

    // Sky/ground ambient keeps shaded crowns readable; the warm sun casts the soft shadows.
    const hemi = new HemisphereLight(0xdfeaf2, 0x3b3424, 1.35);
    scene.add(hemi);
    sun = new DirectionalLight(0xfff0d6, 2.1);
    sun.position.copy(SUN_DIRECTION).multiplyScalar(200);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 2.5;
    scene.add(sun);
    scene.add(sun.target);
    const fill = new DirectionalLight(0x9db8d8, 0.3);
    fill.position.set(55, 40, -45);
    scene.add(fill);

    camera = new OrthographicCamera(-30, 30, 20, -20, -400, 1600);
    controls = new OrbitControls(camera, canvasEl);
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.screenSpacePanning = false;
    controls.enableDamping = false;
    controls.minPolarAngle = MIN_POLAR_RAD;
    controls.maxPolarAngle = MAX_POLAR_RAD;
    controls.minZoom = MIN_ZOOM;
    controls.maxZoom = MAX_ZOOM;

    mountGeneration += 1;
    mountStartedMs = performance.now();
    assetsReadyAfterMs = null;
    primitives = createSharedPrimitives();
    const assetGeneration = mountGeneration;
    const mountPrimitives = primitives;
    if (primitives.assets && primitives.assets.ready) {
      assetsReadyAfterMs = Number((performance.now() - mountStartedMs).toFixed(3));
    } else if (primitives.assets && primitives.assets.whenReady) {
      // Textures decode asynchronously; meanwhile the stand renders on the procedural path. When decoding finishes,
      // rebuild from the LATEST frame (lastFrame is updated by every render()), unless this mount has gone away.
      primitives.assets.whenReady.then((ok) => {
        if (!ok || assetGeneration !== mountGeneration || !mounted || primitives !== mountPrimitives || mountPrimitives.disposed) return;
        assetsReadyAfterMs = Number((performance.now() - mountStartedMs).toFixed(3));
        assetRebuilds += 1;
        if (lastFrame) {
          rebuildSceneIfNeeded(lastFrame, false);
          drawNow();
        }
      });
    }

    onControlsChange = () => {
      clampControlsTarget();
      if (!skipChangeDraw) drawNow();
    };
    controls.addEventListener('change', onControlsChange);

    onPointerDown = (event) => {
      if (event.button !== 0) return;
      pointerDown = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    };
    onPointerUp = (event) => {
      if (!pointerDown || event.button !== 0) return;
      const dx = event.clientX - pointerDown.x;
      const dy = event.clientY - pointerDown.y;
      pointerDown = null;
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) return;
      const hit = hitTestClientPoint(event.clientX, event.clientY);
      if (!hit) return;
      const mapMode = lastFrame ? lastFrame.mapMode : 'tree';
      if (hit.hitKind === 'tree' && hit.treeId && mapMode === 'tree') {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.SELECT_TREE, {
          areaId: hit.areaId,
          treeId: hit.treeId,
          u: hit.u,
          v: hit.v,
          xM: hit.xM,
          zM: hit.zM,
          elevationM: hit.elevationM,
        }));
      } else {
        emitIntent(createMapIntent(MAP_INTENT_KINDS.PROPOSE_GROUND_POINT, {
          areaId: hit.areaId,
          u: hit.u,
          v: hit.v,
          xM: hit.xM,
          zM: hit.zM,
          elevationM: hit.elevationM,
        }));
      }
    };
    onPointerCancel = () => { pointerDown = null; };
    onContextLost = (event) => {
      event.preventDefault();
      webglErrors += 1;
      if (deps && typeof deps.onContextLost === 'function') deps.onContextLost();
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointercancel', onPointerCancel);
    canvasEl.addEventListener('webglcontextlost', onContextLost, false);

    mounted = true;
    hasInitialCameraFit = false;
    activeInstance = api;

    updateFrustum();
    if (lastFrame) {
      rebuildSceneIfNeeded(lastFrame, true);
      drawNow();
    }
  }

  function render(frame) {
    if (frame) {
      lastFrame = frame;
      legendExpanded = Boolean(frame.legendExpanded);
    }
    if (!mounted || !lastFrame) return;
    updateFrustum();
    rebuildSceneIfNeeded(lastFrame, false);
    drawNow();
  }

  function setSelection(selection, options) {
    const fallbackAreaId = lastFrame ? lastFrame.areaId : null;
    const raw = selection && typeof selection === 'object' ? selection : { kind: null, areaId: fallbackAreaId, id: null };
    const normalized = Object.freeze({
      kind: raw.kind === 'tree' || raw.kind === 'juvenile' || raw.kind === 'cell' ? raw.kind : null,
      areaId: raw.areaId || fallbackAreaId,
      id: raw.id || null,
    });
    if (lastFrame) {
      lastFrame = Object.freeze({ ...lastFrame, selection: normalized });
      if (!options || options.redraw !== false) {
        rebuildSceneIfNeeded(lastFrame, false);
        drawNow();
      }
    }
  }

  function focusArea(areaId, options) {
    if (!areaId || !lastFrame) return false;
    const targetArea = (lastFrame.visibleAreas || []).find((a) => a.areaId === areaId) || null;
    const known = Boolean(targetArea || (Array.isArray(lastFrame.knownAreaIds) && lastFrame.knownAreaIds.includes(areaId)));
    if (!known) return false;
    if (targetArea) {
      lastFrame = Object.freeze({ ...lastFrame, areaId, activeArea: targetArea });
      if (mounted) {
        rebuildSceneIfNeeded(lastFrame, false);
        const ab = currentBuild ? currentBuild.areaBounds.get(areaId) : null;
        if (ab) {
          frameBounds(ab, false);
          pendingFocusAreaId = null;
        }
        if (!options || options.redraw !== false) drawNow();
      }
    } else {
      pendingFocusAreaId = areaId;
    }
    return true;
  }

  function setLegendExpanded(expanded, moveFocus) {
    legendExpanded = Boolean(expanded);
    const panel = byId('legend-panel');
    const toggle = byId('legend-toggle');
    const hideBtn = byId('legend-hide');
    if (panel) panel.hidden = !legendExpanded;
    if (toggle) toggle.setAttribute('aria-expanded', String(legendExpanded));
    if (hideBtn) hideBtn.setAttribute('aria-expanded', String(legendExpanded));
    if (moveFocus) {
      const target = legendExpanded ? hideBtn : toggle;
      if (target && !target.hidden) target.focus();
    }
    const list = byId('legend');
    return list ? list.children.length : 0;
  }

  function destroy() {
    mountGeneration += 1; // invalidates any pending asset-ready callback
    if (controls) {
      if (onControlsChange) controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      controls = null;
    }
    if (canvasEl) {
      if (onPointerDown) canvasEl.removeEventListener('pointerdown', onPointerDown);
      if (onPointerUp) canvasEl.removeEventListener('pointerup', onPointerUp);
      if (onPointerCancel) canvasEl.removeEventListener('pointercancel', onPointerCancel);
      if (onContextLost) canvasEl.removeEventListener('webglcontextlost', onContextLost);
    }
    if (currentBuild) {
      if (scene) scene.remove(currentBuild.rootGroup);
      currentBuild.dispose();
      currentBuild = null;
    }
    if (primitives) {
      primitives.dispose();
      primitives = null;
    }
    if (sun) {
      if (sun.shadow && typeof sun.shadow.dispose === 'function') sun.shadow.dispose();
      sun = null;
    }
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    if (containerEl) {
      containerEl.replaceChildren();
      containerEl = null;
    }
    canvasEl = null;
    scene = null;
    camera = null;
    deps = null;
    lastFrame = null;
    lastSceneKey = null;
    pointerDown = null;
    onPointerDown = null;
    onPointerUp = null;
    onPointerCancel = null;
    onContextLost = null;
    onControlsChange = null;
    mounted = false;
    hasInitialCameraFit = false;
    pendingFocusAreaId = null;
    lodOverride = null;
    if (activeInstance === api) activeInstance = null;
  }

  function getDiagnostics() {
    let polarAngleDeg = null;
    let azimuthAngleDeg = null;
    if (camera && controls) {
      tmpOffset.copy(camera.position).sub(controls.target);
      tmpSpherical.setFromVector3(tmpOffset);
      polarAngleDeg = Number(((tmpSpherical.phi * 180) / Math.PI).toFixed(2));
      azimuthAngleDeg = Number(((tmpSpherical.theta * 180) / Math.PI).toFixed(2));
    }
    return {
      mounted,
      lastRenderMs: Number(lastRenderMs.toFixed(3)),
      renderCount,
      lastPickMs: Number(lastPickMs.toFixed(3)),
      pickCount,
      webglErrors,
      memory: renderer ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures } : null,
      renderInfo: renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } : null,
      camera: camera && controls ? {
        type: camera.type,
        zoom: Number(camera.zoom.toFixed(3)),
        polarAngleDeg,
        azimuthAngleDeg,
        position: [Number(camera.position.x.toFixed(2)), Number(camera.position.y.toFixed(2)), Number(camera.position.z.toFixed(2))],
        target: [Number(controls.target.x.toFixed(2)), Number(controls.target.y.toFixed(2)), Number(controls.target.z.toFixed(2))],
      } : null,
      // Read-only viewport check for the full-screen layout: host CSS size, drawing-buffer size and camera aspect must
      // agree after the right-hand panel collapses or expands (no stretch, no clipping).
      viewport: renderer && camera ? (() => {
        const { w, h } = containerSize();
        const buffer = renderer.getDrawingBufferSize(new Vector2());
        return {
          containerW: w,
          containerH: h,
          pixelRatio: renderer.getPixelRatio(),
          bufferW: buffer.x,
          bufferH: buffer.y,
          cameraAspect: (camera.right - camera.left) / (camera.top - camera.bottom),
        };
      })() : null,
      counts: currentBuild ? currentBuild.counts : null,
      species: currentBuild ? currentBuild.species : null,
      meshes: currentBuild ? currentBuild.meshes : null,
      deadwood: currentBuild ? currentBuild.deadwood : null,
      // Procedural catalogs: drawn for fallback species; for asset species they are invisible pick proxies only.
      crownCatalog: primitives ? primitives.crownCatalog : null,
      trunkCatalog: primitives ? primitives.trunkCatalog : null,
      proceduralCatalogRole: 'fallback species render path + invisible raycast proxies for asset species',
      renderPath: currentBuild ? currentBuild.renderPath : null,
      assets: primitives && primitives.assets && typeof primitives.assets.diagnostics === 'function' ? {
        ...primitives.assets.diagnostics(),
        readyAfterMountMs: assetsReadyAfterMs,
        assetRebuilds,
        lodRebuckets,
        lod: currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.stats() : null,
      } : null,
      shadows: renderer && sun ? {
        enabled: renderer.shadowMap.enabled,
        mapSize: sun.shadow.mapSize.x,
        groundTexture: Boolean(primitives && primitives.groundTexture),
        groundTextureSource: primitives ? primitives.groundTextureSource : null,
      } : null,
      // Test hook: LOD of one asset tree in the current build (null for procedural / unknown trees).
      assetLodOf(treeId) {
        return currentBuild && currentBuild.assetLayer ? currentBuild.assetLayer.lodOf(treeId) : null;
      },
      // Test hook: read-only sample of asset tree records (instance translation + the authoritative dimensions used).
      assetTreeSample(limit) {
        if (!currentBuild || !currentBuild.assetLayer) return [];
        return currentBuild.assetLayer.records.slice(0, Math.max(0, limit | 0)).map((r) => ({
          treeId: r.treeId,
          areaId: r.areaId,
          speciesId: r.speciesId,
          variant: r.variant,
          trunkTranslation: [r.trunkMatrix[12], r.trunkMatrix[13], r.trunkMatrix[14]],
          dims: { ...r.dims },
        }));
      },
      // Test hook: pin every asset tree to one LOD (0/1/2) until called with null; renders once.
      forceAssetLod(lod) {
        if (!currentBuild || !currentBuild.assetLayer) return null;
        lodOverride = lod === null || lod === undefined ? null : Math.max(0, Math.min(2, lod | 0));
        if (lodOverride !== null) currentBuild.assetLayer.setUniformLod(lodOverride);
        drawNow();
        return currentBuild.assetLayer.stats().lodCounts;
      },
      // Test/screenshot hook: aim the camera at an authoritative world point (xM, elevation, zM).
      frameWorldPoint(xM, yM, zM, opts) {
        if (!camera || !controls) return null;
        const o = opts || {};
        const polar = Math.min(MAX_POLAR_RAD, Math.max(MIN_POLAR_RAD, Number.isFinite(o.polarDeg) ? (o.polarDeg * Math.PI) / 180 : DEFAULT_POLAR_RAD));
        const azimuth = Number.isFinite(o.azimuthDeg) ? (o.azimuthDeg * Math.PI) / 180 : DEFAULT_AZIMUTH_RAD;
        const dist = camera.position.distanceTo(controls.target) || 140;
        controls.target.set(xM, yM, sceneZFromWorldZ(zM));
        tmpSpherical.set(dist, polar, azimuth);
        tmpOffset.setFromSpherical(tmpSpherical);
        camera.position.copy(controls.target).add(tmpOffset);
        if (Number.isFinite(o.zoom) && o.zoom > 0) camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, o.zoom));
        camera.updateProjectionMatrix();
        // controls.update() fires 'change' -> clampControlsTarget(); honour the requested height for this update only.
        // X/Z are still clamped, and the next user orbit/pan/zoom snaps the target back to the ground as usual.
        // opts.render === false only moves the camera (for cheap candidate scoring with projections / hit tests).
        const draw = o.render !== false;
        honourFramedTargetY = true;
        skipChangeDraw = !draw;
        try {
          controls.update();
        } finally {
          honourFramedTargetY = false;
          skipChangeDraw = false;
        }
        camera.updateMatrixWorld();
        if (draw) drawNow();
        return { zoom: camera.zoom, target: controls.target.toArray() };
      },
      // Renders n frames, forcing GPU completion with a 1-pixel readback, and returns per-frame wall times (ms).
      benchmarkFrames(n) {
        if (!renderer || !scene || !camera) return null;
        const gl = renderer.getContext();
        const px = new Uint8Array(4);
        const times = [];
        for (let i = 0; i < Math.max(1, n | 0); i++) {
          const t0 = performance.now();
          renderer.render(scene, camera);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          times.push(performance.now() - t0);
        }
        return times;
      },
      projectWorldToClient(xM, yM, zM) {
        if (!camera || !canvasEl) return null;
        const rect = canvasEl.getBoundingClientRect();
        const v = new Vector3(xM, yM, sceneZFromWorldZ(zM)).project(camera);
        return {
          clientX: rect.left + (v.x + 1) * 0.5 * rect.width,
          clientY: rect.top + (1 - v.y) * 0.5 * rect.height,
          ndcX: v.x,
          ndcY: v.y,
        };
      },
      hitTestClientPoint,
      focusArea,
      setCamera,
    };
  }

  const api = Object.freeze({
    mount,
    render,
    setSelection,
    focusArea,
    destroy,
    hitTestClientPoint,
    setCamera,
    getCameraState,
    setLegendExpanded,
    getDiagnostics,
  });

  return api;
}
