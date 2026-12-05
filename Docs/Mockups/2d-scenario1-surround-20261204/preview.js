// Scenario 1 surround preview — page shell: loads the vendored Three.js, sets up the camera the same way as the live
// 2.5D view, and switches between the baseline and the three countryside options. Preview only.
(function () {
  'use strict';

  // Camera and light numbers copied from the live view (map/view25d/adapter.js on integration/2d-sim), read-only.
  const DEFAULT_POLAR = (40 * Math.PI) / 180;   // ~40 degrees off vertical
  const DEFAULT_AZIMUTH = (22 * Math.PI) / 180;
  const OVERHEAD_POLAR = 1e-4;                  // "straight down" without the gimbal lock at exactly 0
  const MIN_POLAR = 0.08;
  const MAX_POLAR = Math.PI * 0.44;
  const MIN_ZOOM = 0.45;
  const MAX_ZOOM = 8.0;
  const SUN_DIRECTION = [-0.62, 1.0, 0.38];
  const SNAP_MS = 320;

  const OPTIONS = [
    { title: 'Flat green — current baseline', mistHex: 0x56793f,
      text: 'The stand on a plain green void, for direct comparison.' },
    { title: 'Option 1 — Irish upland pasture & hedgerow edge', mistHex: 0xc9d3d0,
      text: 'Mossy bank with a gappy hedge and post-and-wire, rough grazing with rushes and gorse, hills fading into Atlantic mist.' },
    { title: 'Option 2 — Wider working forest compartment', mistHex: 0xbcc8cf,
      text: 'Forest road along the south edge, quieter conifer blocks west and north, open heather moor to the east, ridges in cool mist.' },
    { title: 'Option 3 — Sheltered valley farmland & mixed hedgerows', mistHex: 0xd6d8cb,
      text: 'Hawthorn and hazel hedge round the wood, a farm lane past the south boundary, patchwork fields and field trees in pale mist.' },
  ];

  const byId = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);

  function showError(error) {
    const box = byId('error');
    box.hidden = false;
    box.textContent = 'The preview could not start.\n' + (error && error.stack ? error.stack : String(error));
    byId('caption-title').textContent = 'Preview failed to start';
  }

  // The vendored module files are stored as base64 text in vendor/three-vendor-payload.js. Turn them back into modules
  // with in-memory Blob URLs, fixing up the two relative imports. Nothing here touches the network.
  async function loadThree() {
    const vendor = window.CCF_PREVIEW_VENDOR;
    if (!vendor) throw new Error('vendor/three-vendor-payload.js did not load.');
    const textOf = (name) => {
      const binary = atob(vendor[name]), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new TextDecoder('utf-8').decode(bytes);
    };
    const moduleUrl = (text) => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    const coreUrl = moduleUrl(textOf('three.core.min.js'));
    const threeUrl = moduleUrl(textOf('three.module.min.js').split('"./three.core.min.js"').join(JSON.stringify(coreUrl)));
    const orbitUrl = moduleUrl(textOf('OrbitControls.js').split("'./three.module.min.js'").join(JSON.stringify(threeUrl)));
    const T = await import(threeUrl);
    const orbit = await import(orbitUrl);
    return { T, OrbitControls: orbit.OrbitControls };
  }

  async function main() {
    const { T, OrbitControls } = await loadThree();
    const kit = window.CCFPreviewKit.create(T);
    const scenes = window.CCFPreviewOptions.create(T, kit);
    const canvas = byId('view');

    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // nothing moves, so the shadow map is drawn once per option switch
    kit.mist.detail.value = kit.makeGrainTexture();

    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xdfeaf2, 0x3b3424, 1.35));
    const sun = new T.DirectionalLight(0xfff0d6, 2.1);
    const sunDir = new T.Vector3(SUN_DIRECTION[0], SUN_DIRECTION[1], SUN_DIRECTION[2]).normalize();
    sun.position.copy(sunDir).multiplyScalar(200);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 2.5;
    // Kept tight round the stand, as in the live view: only the stand's own trees cast real-time shadows.
    Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 20, far: 420 });
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun, sun.target);
    const fill = new T.DirectionalLight(0x9db8d8, 0.3);
    fill.position.set(55, 40, -45);
    scene.add(fill);

    const camera = new T.OrthographicCamera(-30, 30, 20, -20, -900, 2200);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.screenSpacePanning = false;
    controls.minPolarAngle = MIN_POLAR;
    controls.maxPolarAngle = MAX_POLAR;
    controls.minZoom = MIN_ZOOM;
    controls.maxZoom = MAX_ZOOM;

    const stand = scenes.buildStand();
    const boundaryLine = scenes.buildBoundaryLine();
    scene.add(stand, boundaryLine);

    const state = { option: -1, overhead: false, lineOn: true, snapFrame: 0, renderQueued: false };
    const built = new Map(); // option number -> Group (built the first time it is shown)
    const builders = [null, scenes.buildUpland, scenes.buildForest, scenes.buildValley];
    let baseHalfHeight = 34.7;

    function render() {
      state.renderQueued = false;
      renderer.render(scene, camera);
    }
    function requestRender() {
      if (state.renderQueued) return;
      state.renderQueued = true;
      requestAnimationFrame(render);
    }

    // Same framing rule as the live view's frameBounds() for a 40 m x 40 m stand.
    function updateFrustum() {
      const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight), aspect = w / h;
      const span = Math.hypot(40, 40);
      baseHalfHeight = Math.max(Math.max(40 * 0.68, 40 / Math.max(aspect * 1.45, 0.5), 16), span * 0.42) + 7.5;
      camera.left = -baseHalfHeight * aspect;
      camera.right = baseHalfHeight * aspect;
      camera.top = baseHalfHeight;
      camera.bottom = -baseHalfHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    const spherical = new T.Spherical(), offset = new T.Vector3();
    function readView() {
      offset.copy(camera.position).sub(controls.target);
      spherical.setFromVector3(offset);
      return { polar: spherical.phi, azimuth: spherical.theta, distance: spherical.radius, zoom: camera.zoom };
    }
    function placeCamera(polar, azimuth) {
      spherical.set(140, polar, azimuth);
      camera.position.copy(controls.target).add(offset.setFromSpherical(spherical));
      camera.lookAt(controls.target);
    }
    function setView(view) {
      const now = readView();
      if (view.target) controls.target.set(view.target[0], 0, view.target[1]);
      const polar = view.polar === undefined ? now.polar : view.polar;
      controls.minPolarAngle = Math.min(MIN_POLAR, polar);
      placeCamera(polar, view.azimuth === undefined ? now.azimuth : view.azimuth);
      if (view.zoom !== undefined) camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom));
      camera.updateProjectionMatrix();
      controls.update();
      state.overhead = polar < MIN_POLAR;
      syncButtons();
      render();
    }
    // Tilt between the angled view and straight overhead, keeping the target, compass direction and zoom.
    function setOverhead(overhead, instant) {
      cancelAnimationFrame(state.snapFrame);
      state.overhead = overhead;
      syncButtons();
      const from = readView(), to = overhead ? OVERHEAD_POLAR : DEFAULT_POLAR, started = performance.now();
      controls.minPolarAngle = OVERHEAD_POLAR;
      const step = () => {
        const t = instant ? 1 : Math.min(1, (performance.now() - started) / SNAP_MS), eased = t * t * (3 - 2 * t);
        placeCamera(from.polar + (to - from.polar) * eased, from.azimuth);
        controls.update();
        render();
        if (t < 1) state.snapFrame = requestAnimationFrame(step);
        else if (!overhead) controls.minPolarAngle = MIN_POLAR;
      };
      step();
    }
    function resetView() {
      cancelAnimationFrame(state.snapFrame);
      controls.target.set(0, 0, 0);
      setView({ polar: DEFAULT_POLAR, azimuth: DEFAULT_AZIMUTH, zoom: 1 });
      controls.minPolarAngle = MIN_POLAR;
    }

    function syncButtons() {
      document.querySelectorAll('[data-option]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.option) === state.option)));
      document.querySelector('[data-camera="angled"]').setAttribute('aria-pressed', String(!state.overhead));
      document.querySelector('[data-camera="overhead"]').setAttribute('aria-pressed', String(state.overhead));
      byId('toggle-line').setAttribute('aria-pressed', String(state.lineOn));
    }
    function updateStats(buildMs) {
      const info = renderer.info.render;
      byId('stat-scene').textContent = info.triangles.toLocaleString('en-IE') + ' triangles · ' + info.calls + ' draw calls' +
        (buildMs === undefined ? '' : ' · built in ' + Math.round(buildMs) + ' ms');
    }

    function setOption(option) {
      if (option === state.option || !OPTIONS[option]) return;
      state.option = option;
      const meta = OPTIONS[option];
      byId('caption-title').textContent = meta.title;
      byId('caption-text').textContent = meta.text;
      syncButtons();
      let buildMs;
      if (builders[option] && !built.has(option)) {
        const started = performance.now();
        const group = builders[option]({ mistHex: meta.mistHex, maxAnisotropy: renderer.capabilities.getMaxAnisotropy() });
        scene.add(group);
        built.set(option, group);
        buildMs = performance.now() - started;
      }
      built.forEach((group, key) => { group.visible = key === option; });
      boundaryLine.visible = option !== 0 && state.lineOn;
      kit.setMist(meta.mistHex);
      renderer.setClearColor(new T.Color(meta.mistHex), 1);
      document.body.style.background = '#' + meta.mistHex.toString(16).padStart(6, '0');
      renderer.shadowMap.needsUpdate = true;
      render();
      updateStats(buildMs);
    }

    // Average cost of one frame: draw 120 frames while turning the camera, forcing the graphics card to finish each
    // one (a one-pixel read-back) so the number is honest and not capped by the screen refresh rate.
    function benchmark(frames) {
      const count = frames || 120, gl = renderer.getContext(), pixel = new Uint8Array(4), saved = readView();
      const savedMin = controls.minPolarAngle;
      const started = performance.now();
      for (let i = 0; i < count; i++) {
        placeCamera(saved.polar, saved.azimuth + (i / count) * Math.PI * 0.5);
        renderer.render(scene, camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
      const msPerFrame = (performance.now() - started) / count;
      placeCamera(saved.polar, saved.azimuth);
      controls.minPolarAngle = savedMin;
      controls.update();
      render();
      const info = renderer.info.render;
      const result = { option: state.option, msPerFrame: Number(msPerFrame.toFixed(2)), framesPerSecond: Math.round(1000 / msPerFrame), triangles: info.triangles, drawCalls: info.calls,
        width: renderer.domElement.width, height: renderer.domElement.height };
      byId('stat-speed').textContent = 'Speed: ' + result.msPerFrame + ' ms per frame (about ' + result.framesPerSecond + ' fps)';
      return result;
    }

    // ---- Wiring -------------------------------------------------------------------------------------------------------
    controls.addEventListener('change', requestRender);
    window.addEventListener('resize', () => { updateFrustum(); render(); });
    byId('option-buttons').addEventListener('click', (event) => {
      const button = event.target.closest('[data-option]');
      if (button) setOption(Number(button.dataset.option));
    });
    byId('camera-buttons').addEventListener('click', (event) => {
      const button = event.target.closest('[data-camera]');
      if (!button) return;
      if (button.dataset.camera === 'reset') resetView();
      else setOverhead(button.dataset.camera === 'overhead');
    });
    byId('toggle-line').addEventListener('click', () => {
      state.lineOn = !state.lineOn;
      boundaryLine.visible = state.option !== 0 && state.lineOn;
      syncButtons();
      render();
    });
    byId('measure').addEventListener('click', () => benchmark());
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key >= '0' && event.key <= '3') setOption(Number(event.key));
      else if (event.key === 't' || event.key === 'T') setOverhead(!state.overhead);
      else if (event.key === 'r' || event.key === 'R') resetView();
    });

    updateFrustum();
    controls.target.set(0, 0, 0);
    placeCamera(DEFAULT_POLAR, DEFAULT_AZIMUTH);
    controls.update();
    // Optional address-bar settings, e.g. index.html?option=2&camera=overhead (used for the comparison screenshots).
    setOption(OPTIONS[Number(params.get('option'))] ? Number(params.get('option')) : 1);
    if (params.get('camera') === 'overhead') setOverhead(true, true);
    if (params.get('hud') === '0') document.querySelectorAll('.panel, .bar').forEach((el) => { el.hidden = true; });

    window.ccfPreview = { setOption, setOverhead, setView, resetView, benchmark, readView, options: OPTIONS.map((o) => o.title),
      info: () => ({ option: state.option, overhead: state.overhead, triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls,
        geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }) };
    document.documentElement.dataset.previewReady = 'true';
  }

  main().catch(showError);
})();
