// Scenario 1 surround preview — the placeholder stand and the three countryside options (preview only).
// Everything outside the 40 m x 40 m plot is fixed, non-interactive scenery. No forestry or money maths.
(function () {
  'use strict';
  const K = window.CCFPreviewKit;
  const { mulberry32, hash2, fbm, clamp01, sstep, lerp, mix3, scale3, softener, HALF } = K;

  const PLOT = 20;          // half of the 40 m plot side (0.16 ha)
  const RACK_WIDTH = 3.75;  // central extraction rack, inside the 3.5-4.0 m range in the task packet
  const TWO_PI = Math.PI * 2;
  const SHADE = [24, 32, 26];
  const WARM_LIGHT = [255, 244, 200];

  // Distance outside the plot edge (0 inside the plot).
  const outsidePlot = (x, z) => Math.hypot(Math.max(Math.abs(x) - PLOT, 0), Math.max(Math.abs(z) - PLOT, 0));
  // Flat under the plot, rising to full relief further out, so the stand floor never floats or sinks.
  const reliefAt = (x, z) => sstep(34, 125, Math.hypot(x, z));

  // Pick random spots that pass a test. Returns up to `count` [x, z] points between two distances from the centre.
  function scatter(count, rnd, minR, maxR, accept) {
    const out = [];
    for (let tries = 0; out.length < count && tries < count * 40; tries++) {
      const r = lerp(minR, maxR, Math.sqrt(rnd())), a = rnd() * TWO_PI;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < HALF - 5 && Math.abs(z) < HALF - 5 && accept(x, z)) out.push([x, z]);
    }
    return out;
  }
  // Shift a path sideways by `offset` metres (positive = to the right-hand side when walking along it on a north-up map).
  function offsetPath(points, offset) {
    return points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const tx = b[0] - a[0], tz = b[1] - a[1], len = Math.hypot(tx, tz) || 1;
      return [p[0] - tz / len * offset, p[1] + tx / len * offset];
    });
  }
  // Walk a path and call visit(x, z, yaw, index) every `step` metres. yaw turns a shape's long (Z) axis along the path.
  function alongPath(kit, points, step, visit) {
    const path = kit.resample(points, step, false);
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      visit(p[0], p[1], Math.atan2(b[0] - a[0], b[1] - a[1]), i);
    });
  }
  const add = (group, object) => { if (object) group.add(object); };

  function create(T, kit) {
    // ================================================================================================================
    // Placeholder stand: 288 simple Sitka shapes (2 racks x 144), needle-litter floor and the central extraction rack.
    // It stands in for the real 2.5D stand so scale and contrast can be judged; it is not the production tree art.
    // ================================================================================================================
    function buildStand() {
      const group = new T.Group();
      const litter = kit.makeSpeckleTexture(5, [86, 72, 52], [
        { color: [58, 48, 34], alpha: 0.5, min: 2, max: 7 }, { color: [112, 96, 68], alpha: 0.45, min: 1.5, max: 5 },
        { color: [70, 86, 46], alpha: 0.4, min: 4, max: 13 }, { color: [128, 112, 86], alpha: 0.5, min: 0.6, max: 1.6 },
      ], 1500);
      litter.repeat.set(5, 5);
      const floorGeometry = new T.PlaneGeometry(PLOT * 2, PLOT * 2);
      floorGeometry.rotateX(-Math.PI / 2);
      const floor = new T.Mesh(floorGeometry, new T.MeshLambertMaterial({ map: litter, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      floor.position.y = 0.03;
      floor.receiveShadow = true;
      group.add(floor);

      const brash = kit.makeSpeckleTexture(6, [104, 88, 62], [
        { color: [66, 54, 38], alpha: 0.55, min: 3, max: 12 }, { color: [136, 118, 88], alpha: 0.5, min: 2, max: 9 },
        { color: [74, 84, 50], alpha: 0.35, min: 2, max: 6 },
      ], 900);
      brash.repeat.set(1, 10);
      const rackGeometry = new T.PlaneGeometry(RACK_WIDTH, PLOT * 2);
      rackGeometry.rotateX(-Math.PI / 2);
      const rack = new T.Mesh(rackGeometry, new T.MeshLambertMaterial({ map: brash, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      rack.position.y = 0.05;
      rack.receiveShadow = true;
      group.add(rack);

      // Crown tones follow the live Sitka palette in view25d/geometry.js (under 0x142a21, mid 0x2b5a43, tip 0x4f8752).
      const sitka = kit.coniferGeometry(
        [{ r: 1.0, y0: 0.28, y1: 0.64 }, { r: 0.76, y0: 0.47, y1: 0.84 }, { r: 0.48, y0: 0.69, y1: 1.0 }],
        8, [115, 84, 70], [20, 42, 33], [43, 90, 67], [79, 135, 82]);
      const trees = [];
      for (const side of [-1, 1]) for (let col = 0; col < 8; col++) for (let row = 0; row < 18; row++) {
        const id = (side > 0 ? 1000 : 0) + col * 18 + row;
        const h = 14.2 + (hash2(id, 1, 7) - 0.5) * 3.2;
        trees.push({
          x: side * (3.05 + 2.3 * col) + (hash2(id, 2, 7) - 0.5) * 0.5, y: 0, z: -18.7 + 2.2 * row + (hash2(id, 3, 7) - 0.5) * 0.5,
          sx: 1.45 + hash2(id, 4, 7) * 0.45, sy: h, yaw: hash2(id, 5, 7) * TWO_PI, tint: 0.86 + hash2(id, 6, 7) * 0.3,
        });
      }
      const treeMesh = kit.instances(sitka, new T.MeshLambertMaterial({ vertexColors: true }), trees);
      treeMesh.castShadow = true;
      treeMesh.receiveShadow = true;
      group.add(treeMesh);
      return group;
    }

    // Shared visual rule 1: a pale survey line on the exact plot edge plus four corner pegs. Drawn in every option
    // (can be switched off in the toolbar) so the managed 0.16 ha is unmistakable even where a hedge has a gap.
    function buildBoundaryLine() {
      const group = new T.Group();
      const line = [239, 230, 194];
      const geometry = kit.extrudeAlong(kit.ringPath(PLOT, 0.3, 0), [{ o: -0.14, h: 0.07, c: line }, { o: 0.14, h: 0.07, c: line }], () => 0, { closed: true, step: 1 });
      group.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })));
      const peg = kit.mergeGeometries([kit.boxGeometry(0.14, 0.9, 0.14, [150, 132, 100], 0, 0.45, 0), kit.boxGeometry(0.15, 0.2, 0.15, line, 0, 0.95, 0)]);
      const pegs = [[-PLOT, -PLOT], [PLOT, -PLOT], [PLOT, PLOT], [-PLOT, PLOT]].map((p) => ({ x: p[0], y: 0, z: p[1], sx: 1, sy: 1 }));
      group.add(kit.instances(peg, new T.MeshLambertMaterial({ vertexColors: true }), pegs));
      return group;
    }

    // ================================================================================================================
    // Option 1 — Irish upland pasture and hedgerow edge
    // ================================================================================================================
    function buildUpland(env) {
      const group = new T.Group();
      const S = softener(env.mistHex, 0.07, 0.1);
      const P = {
        grass: S(0x8a9b5a), gold: S(0xb3a86c), deep: S(0x69824a), rush: S(0x6b6e45), rushTip: S(0x9a9460), bracken: S(0x86694a), rock: S(0x7d7e76),
        edge: S(0x56723f), earth: S(0x86745a), moss: S(0x5c7a3c), mossLight: S(0x789048), hedgeLow: S(0x32482a), hedgeTop: S(0x56733c),
        gorseLow: S(0x35492a), gorseTop: S(0x526b38), gorseFlower: S(0xc4ad3c), post: S(0x7a6a55), wire: S(0x9aa0a0), galv: S(0xa3a9a8),
        wool: S(0xdad5c5), woolShade: S(0xaaa698), face: S(0x3b3631), bark: S(0x5e5348), thornLow: S(0x364e2d), thornTop: S(0x5d7c42),
      };
      const height = (x, z) => {
        const d = Math.hypot(x, z), toHills = -z * 0.86 - x * 0.5;
        const hills = 46 * sstep(110, 430, toHills) * (0.55 + 0.9 * fbm(x / 170, z / 170, 11, 3));
        const swell = 10 * (fbm(x / 95, z / 95, 12, 3) - 0.5);
        const hummock = 1.8 * (fbm(x / 16, z / 16, 13, 2) - 0.5) * (1 - sstep(180, 360, d));
        const fall = -6 * sstep(60, 400, z * 0.8 + x * 0.6);
        return reliefAt(x, z) * (hills + swell + hummock + fall);
      };
      const land = kit.makeLand(height), ground = land.ground, paint = land.painter;
      const rushAt = (x, z) => sstep(0.5, 0.62, fbm(x / 46, z / 46, 103, 3)) * (1 - sstep(7, 22, height(x, z)));
      const colourAt = (x, z) => {
        const h = height(x, z), broad = fbm(x / 60, z / 60, 101, 3), fine = fbm(x / 14, z / 14, 102, 3);
        let c = mix3(P.deep, P.grass, sstep(0.3, 0.6, broad));
        c = mix3(c, P.gold, sstep(0.48, 0.74, fine) * 0.75);
        c = mix3(c, P.rush, rushAt(x, z) * 0.7);
        const up = sstep(10, 34, h);
        c = mix3(c, P.bracken, up * (0.45 + 0.4 * fine));
        c = mix3(c, P.rock, up * sstep(0.74, 0.86, fbm(x / 9, z / 9, 104, 2)) * 0.7);
        return mix3(c, P.edge, 1 - sstep(0.4, 3.2, outsidePlot(x, z)));
      };
      paint.base(colourAt, 512);
      paint.mottle(1700, 1002, WARM_LIGHT, SHADE);
      paint.strokes(52000, colourAt, 1001, -0.5, 3.4);

      const rnd = mulberry32(1100);
      const shadowed = []; // { x, z, r, h } for painted shadows

      // Boundary: a low mossy earth bank with scrappy hedge on top, then post-and-wire on the field side.
      const bankPath = kit.ringPath(PLOT + 3.0, 3, 5.2);
      group.add(new T.Mesh(kit.extrudeAlong(bankPath, [
        { o: -1.15, h: 0, c: P.edge }, { o: -0.5, h: 0.78, c: P.moss }, { o: 0.5, h: 0.78, c: P.mossLight }, { o: 1.15, h: 0, c: P.grass },
      ], ground, { step: 1.2, mottle: 0.35 }), kit.matte()));
      const shrub = kit.blobGeometry(21, 1, 0.16, P.hedgeLow, P.hedgeTop);
      const gorse = kit.blobGeometry(22, 1, 0.18, P.gorseLow, P.gorseTop, { chance: 0.42, color: P.gorseFlower });
      const shrubs = [], gorses = [];
      alongPath(kit, bankPath, 1.15, (x, z, yaw, i) => {
        if (fbm(i / 7, 0.5, 105, 2) < 0.34) return; // gaps: an old, gappy hedge rather than a clipped garden one
        const item = { x: x + (rnd() - 0.5) * 0.3, y: ground(x, z) + 0.5, z: z + (rnd() - 0.5) * 0.3, sx: 0.62 + rnd() * 0.3, sy: 0.55 + rnd() * 0.5, sz: 0.95 + rnd() * 0.4, yaw, tint: 0.85 + rnd() * 0.3 };
        (rnd() < 0.22 ? gorses : shrubs).push(item);
      });
      const fencePath = kit.ringPath(PLOT + 4.9, 3.5, 5.0);
      group.add(kit.fence(fencePath, ground, { post: P.post, wire: P.wire }));
      const gate = new T.Mesh(kit.gateGeometry(4.7, P.galv, P.post), kit.matte());
      gate.position.set(0, ground(0, PLOT + 4.9), PLOT + 4.9);
      group.add(gate);

      // Midground: gorse on the drier knolls, rushes in the wet hollows, wind-leaned thorns, a few sheep and rocks.
      const trackPoints = [[0, 25.5], [1, 34], [6, 48], [18, 70], [40, 100], [80, 150], [140, 230], [190, 330]];
      const track = new T.CatmullRomCurve3(trackPoints.map((p) => new T.Vector3(p[0], 0, p[1]))).getSpacedPoints(120).map((v) => [v.x, v.z]);
      const nearTrack = (x, z) => track.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4);
      const openGround = (x, z) => outsidePlot(x, z) > 8.5 && !nearTrack(x, z);
      scatter(15, rnd, 34, 230, (x, z) => openGround(x, z) && rushAt(x, z) < 0.25 && height(x, z) < 18).forEach((centre) => {
        const bushes = 5 + Math.floor(rnd() * 8);
        for (let i = 0; i < bushes; i++) {
          const a = rnd() * TWO_PI, r = Math.sqrt(rnd()) * 7, x = centre[0] + Math.cos(a) * r, z = centre[1] + Math.sin(a) * r;
          if (!openGround(x, z)) continue;
          const size = 0.9 + rnd() * 1.1;
          gorses.push({ x, y: ground(x, z) - 0.1, z, sx: size, sy: size * (0.5 + rnd() * 0.25), yaw: rnd() * TWO_PI, tint: 0.85 + rnd() * 0.3 });
          shadowed.push({ x, z, r: size, h: size * 1.1 });
        }
      });
      add(group, kit.instances(shrub, kit.matte(), shrubs));
      add(group, kit.instances(gorse, kit.matte(), gorses));

      // Rushes: painted clumps (so wet ground reads from straight overhead) plus small upright tufts near the plot.
      scatter(7000, rnd, 26, 340, (x, z) => rushAt(x, z) > 0.3 && outsidePlot(x, z) > 7).forEach((p) => {
        const dark = rnd() < 0.6;
        paint.dab(p[0], p[1], 0.5 + rnd() * 0.7, 0.35 + rnd() * 0.3, dark ? scale3(P.rush, 0.86) : P.rushTip, dark ? 0.42 : 0.32, rnd() * 3);
      });
      const tuftGeometry = new T.ConeGeometry(1, 1, 5, 1, true);
      tuftGeometry.translate(0, 0.5, 0);
      const tuft = kit.colourGeometry(tuftGeometry, (x, y) => mix3(P.rush, P.rushTip, y));
      const tufts = scatter(900, rnd, 27, 175, (x, z) => openGround(x, z) && rushAt(x, z) > 0.45).map((p) => (
        { x: p[0], y: ground(p[0], p[1]) - 0.03, z: p[1], sx: 0.3 + rnd() * 0.3, sy: 0.45 + rnd() * 0.45, yaw: rnd() * TWO_PI, tint: 0.9 + rnd() * 0.25 }));
      add(group, kit.instances(tuft, kit.matte(), tufts));

      // Hawthorns lean east-north-east, away from the prevailing south-westerly wind (a visual convention only).
      const thorn = kit.broadleafGeometry(31, P.bark, P.thornLow, P.thornTop, 1);
      const thorns = scatter(14, rnd, 36, 215, (x, z) => openGround(x, z) && rushAt(x, z) < 0.4 && height(x, z) < 26).map((p) => {
        const h = 3.6 + rnd() * 2.1;
        shadowed.push({ x: p[0], z: p[1], r: h * 0.45, h });
        return { x: p[0], y: ground(p[0], p[1]) - 0.1, z: p[1], sx: h * 1.08, sy: h, yaw: (rnd() - 0.5) * 0.7, lean: -(0.16 + rnd() * 0.14), tint: 0.88 + rnd() * 0.24 };
      });
      add(group, kit.instances(thorn, kit.matte(), thorns));

      const sheepBody = kit.blobGeometry(41, 1, 0.08, P.woolShade, P.wool);
      sheepBody.scale(0.56, 0.42, 0.34);
      sheepBody.translate(0, 0.2, 0);
      const sheepHead = kit.blobGeometry(42, 0, 0.05, P.face, P.face);
      sheepHead.scale(0.15, 0.15, 0.13);
      sheepHead.translate(0.58, 0.5, 0);
      const sheep = [];
      for (const flock of [[-41, 34, 7], [38, -7, 6], [-9, 43, 5], [86, 62, 8], [-95, -18, 7]]) {
        for (let i = 0; i < flock[2]; i++) {
          const a = rnd() * TWO_PI, r = 1.5 + Math.sqrt(rnd()) * 8, x = flock[0] + Math.cos(a) * r, z = flock[1] + Math.sin(a) * r;
          sheep.push({ x, y: ground(x, z), z, sx: 0.9 + rnd() * 0.25, sy: 0.9 + rnd() * 0.25, yaw: rnd() * TWO_PI, tint: 0.92 + rnd() * 0.12 });
          shadowed.push({ x, z, r: 0.5, h: 0.7 });
        }
      }
      add(group, kit.instances(kit.mergeGeometries([sheepBody, sheepHead]), kit.matte(), sheep));

      const rock = kit.blobGeometry(51, 1, 0.26, scale3(P.rock, 0.7), P.rock);
      const rocks = scatter(34, rnd, 40, 330, (x, z) => openGround(x, z) && (height(x, z) > 9 || rnd() < 0.08)).map((p) => {
        const size = 0.5 + rnd() * 1.1;
        shadowed.push({ x: p[0], z: p[1], r: size, h: size * 0.6 });
        return { x: p[0], y: ground(p[0], p[1]) - size * 0.3, z: p[1], sx: size, sy: size * 0.45, sz: size * (0.7 + rnd() * 0.5), yaw: rnd() * TWO_PI, tint: 0.85 + rnd() * 0.3 };
      });
      add(group, kit.instances(rock, kit.matte(), rocks));

      // Old dry-stone field walls wandering out across the hill grazing.
      const wallProfile = [{ o: -0.3, h: 0, c: scale3(P.rock, 0.7) }, { o: -0.22, h: 0.95, c: P.rock }, { o: 0.22, h: 0.95, c: scale3(P.rock, 1.08) }, { o: 0.3, h: 0, c: scale3(P.rock, 0.66) }];
      const walls = [
        [[-27, -27.5], [-60, -72], [-118, -150], [-190, -262], [-240, -400]],
        [[27.6, 7], [70, 14], [150, 2], [262, 30], [420, 20]],
        [[-27.6, 13], [-80, 30], [-170, 24], [-300, 62], [-430, 70]],
      ];
      for (const wall of walls) {
        const wobbly = kit.resample(wall, 6, false).map((p, i) => [p[0] + (fbm(i / 2.3, 1.5, 106, 2) - 0.5) * 2.4, p[1] + (fbm(i / 2.3, 7.5, 107, 2) - 0.5) * 2.4]);
        group.add(new T.Mesh(kit.extrudeAlong(wobbly, wallProfile, ground, { step: 2, mottle: 0.55 }), kit.matte()));
        paint.line(wobbly.map((p) => [p[0] + 0.5, p[1] - 0.3]), 1.1, SHADE, 0.18);
      }

      // Painted details: the bank's shadow, a faint tractor track from the gate, sheep paths and object shadows.
      paint.line(bankPath.map((p) => [p[0] + 0.5, p[1] - 0.3]), 1.9, SHADE, 0.18);
      paint.line([[0, PLOT], [0, PLOT + 5.5]], 3.6, P.earth, 0.55);
      for (const side of [-0.9, 0.9]) paint.line(offsetPath(track, side), 0.55, P.earth, 0.42);
      for (let i = 0; i < 7; i++) {
        const a = rnd() * TWO_PI, from = [Math.cos(a) * 30, Math.sin(a) * 30], to = [Math.cos(a + 0.5) * 120, Math.sin(a + 0.5) * 120];
        paint.line([from, [lerp(from[0], to[0], 0.5) + 9, lerp(from[1], to[1], 0.5) - 6], to], 0.4, P.gold, 0.3);
      }
      shadowed.forEach((s) => paint.shadow(s.x, s.z, s.r, s.h, 0.2));

      group.add(land.finish(env.maxAnisotropy));
      return group;
    }

    // ================================================================================================================
    // Option 2 — Wider working forest compartment
    // ================================================================================================================
    function buildForest(env) {
      const group = new T.Group();
      const S = softener(env.mistHex, 0.08, 0.12);
      const Sdeep = softener(env.mistHex, 0.13, 0.24); // neighbouring conifers: clearly quieter than the playable stems
      const P = {
        ride: S(0x84935a), rideRush: S(0x66704a), heather: S(0x76606a), heatherDark: S(0x54454c), heatherFlower: S(0xa27c96), molinia: S(0xb3a56e),
        flush: S(0x78904f), floor: S(0x3b4232), clearfell: S(0x7d7364), brash: S(0x5d5346), restock: S(0x6c6b4d), gravel: S(0x99907f),
        gravelMid: S(0x848866), verge: S(0x748852), post: S(0x7a6a55), wire: S(0x9aa0a0), rock: S(0x7d7e76), trunk: Sdeep(0x6a5448),
        under: Sdeep(0x183229), mid: Sdeep(0x2b5540), tip: Sdeep(0x4f8463),
      };
      const roadZ = (x) => 27 + 40 * sstep(70, 330, x);
      const blocks = [ // neighbouring compartments drawn as individual simple trees
        { x0: -150, x1: -27, z0: -150, z1: 22.5, h: 16, spacing: 2.9, crown: 1.5, tint: 0.95, racks: true },    // west: older, thinned
        { x0: -27, x1: 72, z0: -150, z1: -27, h: 10.5, spacing: 2.3, crown: 1.15, tint: 1.12, racks: false },    // north: younger pole stage
      ];
      const shells = [ // further compartments drawn as one bumpy canopy surface each (they sit in the mist)
        { x0: -345, x1: -166, z0: -345, z1: 20, h: 15 }, { x0: -150, x1: 130, z0: -345, z1: -166, h: 9 }, { x0: -425, x1: -166, z0: 36, z1: 225, h: 16 },
        { x0: 150, x1: 300, z0: -420, z1: -330, h: 13 }, { x0: -130, x1: 60, z0: 150, z1: 330, h: 12 },
      ];
      const restock = { x0: -150, x1: -14, z0: 33, z1: 125 };
      const clearfell = { x0: 150, x1: 322, z0: -318, z1: -150 };
      const inside = (r, x, z, pad) => x > r.x0 - (pad || 0) && x < r.x1 + (pad || 0) && z > r.z0 - (pad || 0) && z < r.z1 + (pad || 0);
      const height = (x, z) => {
        const d = Math.hypot(x, z), toRidges = -z * 0.75 - x * 0.66;
        const ridge = (centre, width, amount) => amount * Math.exp(-Math.pow((toRidges - centre) / width, 2));
        const ridges = (ridge(195, 55, 20) + ridge(292, 60, 34) + ridge(405, 72, 50)) * (0.7 + 0.6 * fbm(x / 140, z / 140, 21, 3));
        const rise = 14 * sstep(80, 420, toRidges);
        const swell = 8 * (fbm(x / 110, z / 110, 22, 3) - 0.5);
        const hummock = 1.4 * (fbm(x / 16, z / 16, 23, 2) - 0.5) * (1 - sstep(180, 360, d));
        return reliefAt(x, z) * (ridges + rise + swell + hummock - 9 * sstep(40, 380, x));
      };
      const land = kit.makeLand(height), ground = land.ground, paint = land.painter;
      const forested = (x, z) => blocks.some((b) => inside(b, x, z)) || shells.some((b) => inside(b, x, z));
      const onRoad = (x, z, pad) => Math.abs(z - roadZ(x)) < 3.6 + (pad || 0);
      const openMoor = (x, z) => !forested(x, z) && !inside(restock, x, z, 2) && !inside(clearfell, x, z) && !onRoad(x, z, 1.5) && outsidePlot(x, z) > 4.5 && (x > 24 || z > 31);
      const heatherAt = (x, z) => 1 - sstep(0.4, 0.56, fbm(x / 30, z / 30, 201, 3)); // 1 = heather, 0 = moor grass
      const colourAt = (x, z) => {
        if (forested(x, z)) return P.floor;
        const fine = fbm(x / 13, z / 13, 202, 3);
        if (inside(clearfell, x, z)) return mix3(P.clearfell, P.brash, sstep(0.4, 0.7, fine) * 0.6);
        if (inside(restock, x, z)) return mix3(P.restock, P.brash, sstep(0.45, 0.75, fine) * 0.5);
        let moor = mix3(P.molinia, P.heather, heatherAt(x, z));
        moor = mix3(moor, P.flush, sstep(0.6, 0.74, fbm(x / 55, z / 55, 203, 2)) * 0.8);
        moor = mix3(moor, P.heatherDark, sstep(0.55, 0.8, fine) * 0.4);
        const rideGrass = mix3(P.ride, P.rideRush, sstep(0.5, 0.75, fine) * 0.6);
        // Grass rides hug the forest; heather moor takes over on the open east and south-east.
        const open = Math.max(sstep(26, 44, x), sstep(-20, 4, x) * sstep(33, 48, z));
        return mix3(rideGrass, moor, open);
      };
      paint.base(colourAt, 512);
      paint.mottle(1500, 2002, WARM_LIGHT, SHADE, (x, z) => !forested(x, z));
      paint.strokes(44000, colourAt, 2001, -0.35, 2.8);

      const rnd = mulberry32(2100);
      const shadowed = [];

      // Neighbouring compartments: plain cones inside each block, fuller three-tier trees on the outer rows that face
      // the rides. The older block has a rack line every seventh row, as a thinned plantation would.
      const massTree = kit.coniferGeometry([{ r: 1, y0: 0.1, y1: 1 }], 7, null, P.under, P.mid, P.tip);
      const edgeTree = kit.coniferGeometry([{ r: 1.0, y0: 0.1, y1: 0.52 }, { r: 0.78, y0: 0.36, y1: 0.78 }, { r: 0.5, y0: 0.64, y1: 1.0 }], 7, P.trunk, P.under, P.mid, P.tip);
      const cones = [], edgeCones = [];
      for (const b of blocks) {
        let col = 0;
        for (let x = b.x1 - b.spacing * 0.6; x > b.x0; x -= b.spacing, col++) {
          if (b.racks && col % 7 === 4) continue;
          for (let z = b.z1 - b.spacing * 0.6; z > b.z0; z -= b.spacing) {
            const px = x + (rnd() - 0.5) * 0.7, pz = z + (rnd() - 0.5) * 0.7;
            const h = b.h * (0.86 + 0.22 * fbm(px / 40, pz / 40, 204, 2) + rnd() * 0.08);
            const onEdge = Math.min(px - b.x0, b.x1 - px, pz - b.z0, b.z1 - pz) < 5.5;
            (onEdge ? edgeCones : cones).push({ x: px, y: ground(px, pz) - 0.2, z: pz, sx: b.crown * (0.85 + rnd() * 0.3), sy: h, yaw: rnd() * TWO_PI, tint: b.tint * (0.84 + rnd() * 0.3) });
          }
        }
        // Painted shade on the ride along each block's east face (sun from the west-south-west).
        paint.g.fillStyle = 'rgba(24,32,26,0.26)';
        paint.g.fillRect(paint.px(b.x1 - 1), paint.px(b.z0 - b.h * 0.2), paint.pxLen(b.h * 0.45 + 1), paint.pxLen(b.z1 - b.z0));
      }
      // Young restocked ground south of the road: short trees with gaps, in front of the default camera so they stay low.
      for (let x = restock.x1 - 1.2; x > restock.x0; x -= 2.4) for (let z = restock.z0 + 1.2; z < restock.z1; z += 2.4) {
        if (rnd() < 0.28) continue;
        const px = x + (rnd() - 0.5) * 0.8, pz = z + (rnd() - 0.5) * 0.8, h = 1.3 + rnd() * 1.9;
        cones.push({ x: px, y: ground(px, pz) - 0.05, z: pz, sx: h * 0.3, sy: h, yaw: rnd() * TWO_PI, tint: 1.2 + rnd() * 0.3 });
      }
      // Self-seeded conifers creeping onto the moor near the forest edge.
      scatter(46, rnd, 30, 200, (x, z) => openMoor(x, z)).forEach((p) => {
        const h = 1.2 + rnd() * 3.6;
        edgeCones.push({ x: p[0], y: ground(p[0], p[1]) - 0.05, z: p[1], sx: h * 0.3, sy: h, yaw: rnd() * TWO_PI, tint: 1.05 + rnd() * 0.3 });
        shadowed.push({ x: p[0], z: p[1], r: h * 0.3, h });
      });
      add(group, kit.instances(massTree, kit.matte(), cones));
      add(group, kit.instances(edgeTree, kit.matte(), edgeCones));

      // Distant compartments: one draped, bumpy "canopy" surface each. Cheap, and they are already half lost in mist.
      const shellParts = [];
      for (const s of shells) {
        const cell = 5.5, nx = Math.ceil((s.x1 - s.x0) / cell) + 2, nz = Math.ceil((s.z1 - s.z0) / cell) + 2;
        const geometry = new T.PlaneGeometry(1, 1, nx, nz);
        geometry.rotateX(-Math.PI / 2);
        const pos = geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const u = pos.getX(i) + 0.5, v = pos.getZ(i) + 0.5;
          const x = lerp(s.x0 - cell, s.x1 + cell, u), z = lerp(s.z0 - cell, s.z1 + cell, v);
          const rim = u < 0.5 / nx || u > 1 - 0.5 / nx || v < 0.5 / nz || v > 1 - 0.5 / nz; // outer ring drops to the ground
          const bump = hash2(Math.round(x * 3), Math.round(z * 3), 61);
          pos.setXYZ(i, x, ground(x, z) + (rim ? -0.3 : s.h * (0.6 + 0.4 * bump)), z);
        }
        geometry.computeVertexNormals();
        shellParts.push(kit.colourGeometry(geometry, (x, y, z) => mix3(P.under, P.tip, clamp01((y - ground(x, z)) / s.h - 0.45) * 1.1)));
      }
      group.add(new T.Mesh(kit.mergeGeometries(shellParts), kit.matte()));

      // Forest road along the south edge, a gravel apron at the rack mouth, and post-and-wire on the open east side.
      const roadPath = [];
      for (let x = -HALF; x <= HALF; x += 4) roadPath.push([x, roadZ(x)]);
      group.add(new T.Mesh(kit.extrudeAlong(roadPath, [
        { o: -3.5, h: 0.02, c: P.verge }, { o: -2.2, h: 0.1, c: P.gravel }, { o: -1.5, h: 0.13, c: scale3(P.gravel, 0.9) }, { o: -0.6, h: 0.15, c: P.gravel },
        { o: -0.35, h: 0.17, c: P.gravelMid }, { o: 0.35, h: 0.17, c: P.gravelMid },
        { o: 0.6, h: 0.15, c: P.gravel }, { o: 1.5, h: 0.13, c: scale3(P.gravel, 0.9) }, { o: 2.2, h: 0.1, c: P.gravel }, { o: 3.5, h: 0.02, c: P.verge },
      ], ground, { step: 3, mottle: 0.22 }), kit.matte({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      group.add(new T.Mesh(kit.extrudeAlong([[0, PLOT - 0.2], [0, 25.2]], [
        { o: -4.2, h: 0.04, c: P.verge }, { o: -2.6, h: 0.09, c: P.gravel }, { o: 2.6, h: 0.09, c: P.gravel }, { o: 4.2, h: 0.04, c: P.verge },
      ], ground, { step: 1.3, mottle: 0.22 }), kit.matte({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
      group.add(kit.fence([[PLOT + 3.4, -27], [PLOT + 3.4, 22.8]], ground, { post: P.post, wire: P.wire }));

      // Open moor: low heather domes, moor-grass tussocks and a few rocks.
      const heather = kit.blobGeometry(71, 1, 0.2, P.heatherDark, P.heather, { chance: 0.4, color: P.heatherFlower });
      const heathers = scatter(760, rnd, 26, 210, (x, z) => openMoor(x, z) && heatherAt(x, z) > 0.5).map((p) => {
        const size = 0.7 + rnd() * 0.9;
        return { x: p[0], y: ground(p[0], p[1]) - size * 0.12, z: p[1], sx: size, sy: size * (0.26 + rnd() * 0.14), yaw: rnd() * TWO_PI, tint: 0.85 + rnd() * 0.3 };
      });
      add(group, kit.instances(heather, kit.matte(), heathers));
      const tussockGeometry = new T.ConeGeometry(1, 1, 5, 1, true);
      tussockGeometry.translate(0, 0.5, 0);
      const tussock = kit.colourGeometry(tussockGeometry, (x, y) => mix3(scale3(P.molinia, 0.72), P.molinia, y));
      const tussocks = scatter(620, rnd, 26, 190, (x, z) => openMoor(x, z) && heatherAt(x, z) < 0.5).map((p) => (
        { x: p[0], y: ground(p[0], p[1]) - 0.03, z: p[1], sx: 0.3 + rnd() * 0.3, sy: 0.4 + rnd() * 0.4, yaw: rnd() * TWO_PI, tint: 0.85 + rnd() * 0.3 }));
      add(group, kit.instances(tussock, kit.matte(), tussocks));
      const rock = kit.blobGeometry(51, 1, 0.26, scale3(P.rock, 0.7), P.rock);
      const rocks = scatter(14, rnd, 45, 300, openMoor).map((p) => {
        const size = 0.45 + rnd() * 0.8;
        shadowed.push({ x: p[0], z: p[1], r: size, h: size * 0.6 });
        return { x: p[0], y: ground(p[0], p[1]) - size * 0.3, z: p[1], sx: size, sy: size * 0.45, yaw: rnd() * TWO_PI, tint: 0.85 + rnd() * 0.3 };
      });
      add(group, kit.instances(rock, kit.matte(), rocks));

      // Painted details: heather stipple, brash windrows on the clearfell and restock, stumps, ride wheel-marks, shadows.
      scatter(15000, rnd, 26, 260, (x, z) => openMoor(x, z)).forEach((p) => {
        const onHeather = heatherAt(p[0], p[1]) > 0.5, pale = rnd() < 0.35;
        const colour = onHeather ? (pale ? P.heatherFlower : P.heatherDark) : (pale ? scale3(P.molinia, 1.1) : scale3(P.molinia, 0.8));
        paint.dab(p[0], p[1], 0.6 + rnd() * 1.3, 0.4 + rnd() * 0.7, colour, 0.34, rnd() * 3);
      });
      for (const area of [clearfell, restock]) {
        for (let z = area.z0 + 5; z < area.z1; z += 9) {
          const row = [];
          for (let x = area.x0 + 2; x <= area.x1 - 2; x += 6) row.push([x, z + (rnd() - 0.5) * 1.6]);
          paint.line(row, 1.7, P.brash, 0.6);
        }
        for (let i = 0; i < 900; i++) paint.dab(lerp(area.x0, area.x1, rnd()), lerp(area.z0, area.z1, rnd()), 0.28, 0.28, scale3(P.brash, 1.35), 0.55);
      }
      for (const side of [-0.95, 0.95]) {
        paint.line([[-23.5 + side, -150], [-23.5 + side, 22]], 0.5, P.rideRush, 0.4);   // west ride
        paint.line([[-150, -23.5 + side], [72, -23.5 + side]], 0.5, P.rideRush, 0.4);   // north ride
      }
      shadowed.forEach((s) => paint.shadow(s.x, s.z, s.r, s.h, 0.2));

      group.add(land.finish(env.maxAnisotropy));
      return group;
    }

    // ================================================================================================================
    // Option 3 — Sheltered valley farmland and mixed hedgerows
    // ================================================================================================================
    function buildValley(env) {
      const group = new T.Group();
      const S = softener(env.mistHex, 0.07, 0.1);
      const P = {
        pasture: [S(0x7b9a52), S(0x87a058), S(0x6f8f4c), S(0x93a65e)], hay: S(0xb4ad63), rushy: S(0x6c8049), barley: S(0xc4b26c),
        rough: S(0x8a8a5c), edge: S(0x56723f), hedgeLow: S(0x2f4628), hedgeTop: S(0x52703a), hazelTop: S(0x6f8a40),
        laneRut: S(0x93826a), laneMid: S(0x78894f), verge: S(0x67814a), water: S(0x5e7672), reed: S(0x74804f), yard: S(0x8c8474),
        bark: S(0x5e5348), leafLow: S(0x35502c), leafTop: S(0x5c7f40), willowLow: S(0x4c6238), willowTop: S(0x869a5c),
        white: S(0xe4dfd0), slate: S(0x5c6168), tin: S(0x8a4a3a), shed: S(0x8a8f8a), wood: S(0x7d684c),
        cowDark: S(0x35312e), cowBrown: S(0x7a4a32), cowPale: S(0xcfc6b0),
      };
      const laneZ = (x) => 26.2 - 62 * sstep(55, 270, x) + 40 * sstep(60, 280, -x);
      const streamZ = (x) => 84 + 14 * Math.sin(x / 70) + 6 * Math.sin(x / 23 + 1);
      const farm = { x: 150, z: laneZ(150) - 17 };
      const height = (x, z) => {
        const north = 34 * sstep(50, 420, -z) * (0.6 + 0.7 * fbm(x / 200, z / 200, 31, 3));
        const south = 26 * sstep(135, 430, z) * (0.6 + 0.7 * fbm(x / 180, z / 180, 32, 3));
        const swell = 7 * (fbm(x / 120, z / 120, 33, 3) - 0.5);
        const dip = -1.7 * Math.exp(-Math.pow((z - streamZ(x)) / 11, 2));
        return reliefAt(x, z) * (north + south + swell + dip);
      };
      const land = kit.makeLand(height), ground = land.ground, paint = land.painter;

      // Field pattern: each point belongs to its nearest "seed", which gives irregular fields with straight-ish edges.
      const GRID = 84;
      const nearestSeed = (x, z, out) => {
        const wx = x + 16 * (fbm(x / 60, z / 60, 303, 2) - 0.5), wz = z + 16 * (fbm(x / 60, z / 60, 304, 2) - 0.5);
        const cx = Math.round(wx / GRID), cz = Math.round(wz / GRID);
        let best = 1e9;
        for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
          const sx = gx * GRID + (hash2(gx, gz, 301) - 0.5) * 56, sz = gz * GRID + (hash2(gx, gz, 302) - 0.5) * 56;
          const d = (sx - wx) * (sx - wx) + (sz - wz) * (sz - wz);
          if (d < best) { best = d; out.id = gx * 1000 + gz; out.x = sx; out.z = sz; }
        }
        return out;
      };
      const scratch = { id: 0, x: 0, z: 0 };
      const fieldAt = (x, z) => nearestSeed(x, z, scratch).id;
      const fieldLook = (id) => {
        const pick = hash2(id, 1, 305), tone = 0.94 + hash2(id, 2, 305) * 0.12, angle = hash2(id, 3, 305) * Math.PI;
        if (pick < 0.16) return { c: scale3(P.hay, tone), stripes: 0.06, angle };
        if (pick < 0.3) return { c: scale3(P.rushy, tone), stripes: 0, angle, rushy: true };
        if (pick < 0.41) return { c: scale3(P.barley, tone), stripes: 0.05, angle };
        return { c: scale3(P.pasture[Math.floor(hash2(id, 4, 305) * 4)], tone), stripes: 0, angle };
      };
      const colourAt = (x, z) => {
        const look = fieldLook(fieldAt(x, z));
        let c = look.c;
        if (look.stripes) c = scale3(c, 1 + look.stripes * Math.sin((x * Math.cos(look.angle) + z * Math.sin(look.angle)) * TWO_PI / 3.4));
        c = scale3(c, 0.93 + 0.14 * fbm(x / 22, z / 22, 306, 2));
        c = mix3(c, P.rough, sstep(20, 36, height(x, z)) * 0.5);
        const wet = Math.exp(-Math.pow((z - streamZ(x)) / 9, 2));
        c = mix3(c, P.reed, wet * 0.6);
        c = mix3(c, P.verge, Math.exp(-Math.pow((z - laneZ(x)) / 4.2, 2)) * 0.8);
        return mix3(c, P.edge, 1 - sstep(0.4, 3.0, outsidePlot(x, z)));
      };
      paint.base(colourAt, 768);
      paint.mottle(1500, 3002, WARM_LIGHT, SHADE);
      paint.strokes(38000, colourAt, 3001, 0.4, 2.6);

      const rnd = mulberry32(3100);
      const shadowed = [];
      // Hedges are overlapping lumpy shapes stretched along the hedge line. Near ones are rounder; far ones use fewer triangles.
      const hedgeNear = kit.blobGeometry(81, 1, 0.16, P.hedgeLow, P.hedgeTop), hazelNear = kit.blobGeometry(82, 1, 0.18, P.hedgeLow, P.hazelTop);
      const hedgeFar = kit.blobGeometry(83, 0, 0.14, P.hedgeLow, P.hedgeTop), hazelFar = kit.blobGeometry(84, 0, 0.14, P.hedgeLow, P.hazelTop);
      const lists = { hedgeNear: [], hazelNear: [], hedgeFar: [], hazelFar: [] };
      const pushHedge = (x, z, yaw, width, tall, long) => {
        const item = { x, y: ground(x, z) - 0.3, z, sx: width, sy: tall, sz: long, yaw, tint: 0.84 + rnd() * 0.3 };
        const hazel = fbm(x / 30, z / 30, 307, 2) > 0.55, near = Math.hypot(x, z) < 95;
        lists[(hazel ? 'hazel' : 'hedge') + (near ? 'Near' : 'Far')].push(item);
        shadowed.push({ x, z, r: width * 0.9, h: tall * 1.6 });
      };
      const treeSpots = []; // hedgerow and field trees: { x, z, h }

      // Boundary: a thick hawthorn and hazel hedge right round the wood, with a wooden gate at the rack mouth.
      const woodHedge = kit.ringPath(PLOT + 2.6, 2.5, 4.8);
      alongPath(kit, woodHedge, 1.3, (x, z, yaw, i) => {
        pushHedge(x + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.4, yaw, 1.0 + rnd() * 0.3, 1.2 + rnd() * 0.45, 1.3 + rnd() * 0.4);
        const southSide = z > PLOT; // keep the camera-facing side low so the stand is never hidden at the default angle
        if (i % 12 === 6 && !southSide) treeSpots.push({ x, z, h: 6 + rnd() * 3 });
      });
      const gate = new T.Mesh(kit.gateGeometry(4.5, P.wood, P.wood), kit.matte());
      gate.position.set(0, ground(0, PLOT + 2.6), PLOT + 2.6);
      group.add(gate);

      // Farm lane (boreen) past the south boundary, hedged on both sides.
      const lanePath = [];
      for (let x = -HALF; x <= HALF; x += 3) lanePath.push([x, laneZ(x)]);
      group.add(new T.Mesh(kit.extrudeAlong(lanePath, [
        { o: -2.3, h: 0.02, c: P.verge }, { o: -1.5, h: 0.06, c: P.laneRut }, { o: -0.6, h: 0.06, c: P.laneRut }, { o: -0.4, h: 0.1, c: P.laneMid },
        { o: 0.4, h: 0.1, c: P.laneMid }, { o: 0.6, h: 0.06, c: P.laneRut }, { o: 1.5, h: 0.06, c: P.laneRut }, { o: 2.3, h: 0.02, c: P.verge },
      ], ground, { step: 2.5, mottle: 0.24 }), kit.matte({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      for (const side of [-3.5, 3.5]) {
        alongPath(kit, offsetPath(lanePath, side), 1.7, (x, z, yaw, i) => {
          if (Math.hypot(x, z) > 345) return;
          if (side < 0 && Math.abs(x) < PLOT + 4.6) return;               // the wood's own hedge already stands here
          if (Math.abs(x - farm.x) < 7 && side < 0) return;                // farm entrance
          if (hash2(Math.floor(i / 3), side > 0 ? 1 : 2, 308) < 0.03) return; // the odd field gateway
          pushHedge(x + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.4, yaw, 0.9 + rnd() * 0.3, 1.0 + rnd() * 0.45, 1.5 + rnd() * 0.5);
          if (hash2(i, 5, 308) < 0.04) treeSpots.push({ x, z, h: 6 + rnd() * 4.5 });
        });
      }

      // Field hedges: walk a 3 m lattice and put a stretch of hedge wherever the field changes between neighbours.
      const hedgeFree = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < PLOT + 6.5 || Math.abs(z - laneZ(x)) < 5.6 || Math.abs(z - streamZ(x)) < 3.6 || (Math.abs(x - farm.x) < 22 && Math.abs(z - farm.z) < 16);
      const STEP = 3, reach = 335, here = { id: 0, x: 0, z: 0 }, there = { id: 0, x: 0, z: 0 };
      for (let z = -reach; z < reach; z += STEP) for (let x = -reach; x < reach; x += STEP) {
        if (Math.hypot(x, z) > reach) continue;
        nearestSeed(x, z, here);
        for (const step of [[STEP, 0], [0, STEP]]) {
          nearestSeed(x + step[0], z + step[1], there);
          if (there.id === here.id) continue;
          const ex = x + step[0] / 2 + (rnd() - 0.5) * 0.8, ez = z + step[1] / 2 + (rnd() - 0.5) * 0.8;
          if (hedgeFree(ex, ez) || hash2(Math.round(ex / 6), Math.round(ez / 6), 309) < 0.03) continue;
          // The boundary between two fields runs at right angles to the line joining their seeds.
          const yaw = Math.atan2(-(there.z - here.z), there.x - here.x);
          pushHedge(ex, ez, yaw, 0.95 + rnd() * 0.4, 0.85 + rnd() * 0.5, 2.0 + rnd() * 0.5);
          if (rnd() < 0.03) treeSpots.push({ x: ex, z: ez, h: 6.5 + rnd() * 5 });
        }
      }
      add(group, kit.instances(hedgeNear, kit.matte(), lists.hedgeNear));
      add(group, kit.instances(hazelNear, kit.matte(), lists.hazelNear));
      add(group, kit.instances(hedgeFar, kit.matte(), lists.hedgeFar));
      add(group, kit.instances(hazelFar, kit.matte(), lists.hazelFar));

      // Solitary field trees, small copses on the valley sides and a farmstead up the lane.
      scatter(20, rnd, 45, 300, (x, z) => !hedgeFree(x, z)).forEach((p) => treeSpots.push({ x: p[0], z: p[1], h: 7 + rnd() * 5 }));
      scatter(7, rnd, 190, 380, (x, z) => height(x, z) > 14).forEach((centre) => {
        for (let i = 0; i < 16; i++) {
          const a = rnd() * TWO_PI, r = Math.sqrt(rnd()) * 20;
          treeSpots.push({ x: centre[0] + Math.cos(a) * r, z: centre[1] + Math.sin(a) * r, h: 8 + rnd() * 5 });
        }
      });
      const treeNear = [kit.broadleafGeometry(91, P.bark, P.leafLow, P.leafTop, 1), kit.broadleafGeometry(95, P.bark, scale3(P.leafLow, 0.92), mix3(P.leafTop, P.hazelTop, 0.6), 1)];
      const treeFar = kit.broadleafGeometry(93, P.bark, P.leafLow, P.leafTop, 0);
      const treeLists = [[], [], []];
      treeSpots.forEach((t) => {
        if (Math.abs(t.x) > HALF - 5 || Math.abs(t.z) > HALF - 5) return;
        shadowed.push({ x: t.x, z: t.z, r: t.h * 0.42, h: t.h });
        const list = Math.hypot(t.x, t.z) > 150 ? treeLists[2] : treeLists[rnd() < 0.5 ? 0 : 1];
        list.push({ x: t.x, y: ground(t.x, t.z) - 0.1, z: t.z, sx: t.h * (0.95 + rnd() * 0.3), sy: t.h, yaw: rnd() * TWO_PI, tint: 0.86 + rnd() * 0.26 });
      });
      add(group, kit.instances(treeNear[0], kit.matte(), treeLists[0]));
      add(group, kit.instances(treeNear[1], kit.matte(), treeLists[1]));
      add(group, kit.instances(treeFar, kit.matte(), treeLists[2]));

      // Stream along the valley floor with a line of willows and alders (painted water; visible when zoomed out).
      const streamPath = [];
      for (let x = -HALF; x <= HALF; x += 4) streamPath.push([x, streamZ(x)]);
      const willow = kit.broadleafGeometry(97, P.bark, P.willowLow, P.willowTop, 0);
      const willows = [];
      for (let x = -330; x < 330; x += 7 + rnd() * 6) {
        const z = streamZ(x) + (rnd() < 0.5 ? -2.4 : 2.4), h = 4 + rnd() * 3.5;
        willows.push({ x, y: ground(x, z) - 0.1, z, sx: h * (1.0 + rnd() * 0.3), sy: h, yaw: rnd() * TWO_PI, tint: 0.88 + rnd() * 0.24 });
        shadowed.push({ x, z, r: h * 0.42, h });
      }
      add(group, kit.instances(willow, kit.matte(), willows));

      const farmGroup = new T.Group();
      const house = new T.Mesh(kit.buildingGeometry(9, 5.5, 2.8, 1.8, P.white, P.slate), kit.matte());
      const barn = new T.Mesh(kit.buildingGeometry(14, 8, 4, 2.2, P.shed, P.tin), kit.matte());
      barn.position.set(-13, 0, -7);
      barn.rotation.y = Math.PI / 2;
      const shed = new T.Mesh(kit.buildingGeometry(7, 4.5, 2.4, 1.2, P.white, P.tin), kit.matte());
      shed.position.set(9, 0, -9);
      farmGroup.add(house, barn, shed);
      farmGroup.position.set(farm.x, ground(farm.x, farm.z), farm.z);
      farmGroup.rotation.y = -0.25;
      group.add(farmGroup);

      // A few cattle in the field east of the wood.
      const cowShape = (seed, low, top) => {
        const body = kit.blobGeometry(seed, 1, 0.07, low, top);
        body.scale(1.05, 0.6, 0.46);
        body.translate(0, 0.45, 0);
        const head = kit.blobGeometry(seed + 1, 0, 0.05, low, low);
        head.scale(0.26, 0.24, 0.2);
        head.translate(1.1, 0.75, 0);
        return kit.mergeGeometries([body, head]);
      };
      const herds = [[], [], []];
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TWO_PI, r = 2 + Math.sqrt(rnd()) * 11, x = 49 + Math.cos(a) * r, z = 3 + Math.sin(a) * r * 1.3;
        herds[i % 3].push({ x, y: ground(x, z), z, sx: 0.95 + rnd() * 0.15, sy: 0.95 + rnd() * 0.15, yaw: rnd() * TWO_PI, tint: 0.92 + rnd() * 0.14 });
        shadowed.push({ x, z, r: 1.0, h: 1.3 });
      }
      add(group, kit.instances(cowShape(101, scale3(P.cowDark, 0.8), P.cowDark), kit.matte(), herds[0]));
      add(group, kit.instances(cowShape(103, scale3(P.cowBrown, 0.8), P.cowBrown), kit.matte(), herds[1]));
      add(group, kit.instances(cowShape(105, scale3(P.cowPale, 0.8), P.cowPale), kit.matte(), herds[2]));

      // Painted details: stream, farmyard, rushes in the wet fields, gateway wear, and soft shadows under hedges and trees.
      paint.line(streamPath, 6.5, P.reed, 0.55);
      paint.line(streamPath, 2.4, P.water, 0.95);
      paint.dab(farm.x - 2, farm.z - 3, 17, 12, P.yard, 0.85, -0.25);
      paint.line([[0, PLOT], [0, laneZ(0) - 1.5]], 3.4, P.laneRut, 0.6);
      scatter(5200, rnd, 28, 340, (x, z) => Boolean(fieldLook(fieldAt(x, z)).rushy) && !hedgeFree(x, z)).forEach((p) => paint.dab(p[0], p[1], 0.5 + rnd() * 0.6, 0.35, scale3(P.rushy, 0.74 + rnd() * 0.16), 0.45, rnd() * 3));
      shadowed.forEach((s) => paint.shadow(s.x, s.z, s.r, s.h, s.h > 4 ? 0.2 : 0.14));

      group.add(land.finish(env.maxAnisotropy));
      return group;
    }

    return { buildStand, buildBoundaryLine, buildUpland, buildForest, buildValley };
  }

  window.CCFPreviewOptions = { create, PLOT, RACK_WIDTH };
})();
