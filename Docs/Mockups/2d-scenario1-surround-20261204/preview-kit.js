// Scenario 1 surround preview — shared building blocks (preview only, not production code).
// Presentation only: no forestry, ecology or money maths here. Everything is fixed scenery built from seeded noise,
// so each option looks the same every time it is opened.
//
// Scene axes match the live 2.5D view (map/view25d): +X = East, -Z = North, +Y = Up, 1 unit = 1 metre.
// The only difference is the origin: here (0, 0) is the centre of the 40 m x 40 m plot.
(function () {
  'use strict';

  const HALF = 440;               // the backdrop terrain reaches 440 m from the plot centre in every direction
  const SHADOW_DX = 0.62;         // painted shadows fall east-north-east, matching the live sun direction
  const SHADOW_DZ = -0.38;

  // ---- Seeded random numbers and smooth noise -------------------------------------------------------------------
  function mulberry32(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(ix, iz, seed) {
    let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Value noise in 0..1.
  function vnoise(x, z, seed) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // Several layers of noise added together ("fractal" noise), still 0..1.
  function fbm(x, z, seed, octaves) {
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < (octaves || 3); i++) {
      sum += amp * vnoise(x * freq, z * freq, seed + i * 17);
      norm += amp; amp *= 0.5; freq *= 2.03;
    }
    return sum / norm;
  }
  const clamp01 = (t) => Math.min(1, Math.max(0, t));
  const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- Colours: [r, g, b] in 0..255 (ordinary screen colours) ---------------------------------------------------
  const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const css = (c, alpha) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (alpha === undefined ? 1 : alpha) + ')';
  // Vertex colours must be "linear" numbers for Three.js lighting; this converts one 0..255 channel.
  const toLinear = (v) => { const c = Math.max(0, Math.min(255, v)) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  // Shared visual rule 2: countryside colours are a little greyer and nudged towards the mist colour, so the stand
  // floor and crowns stay the strongest thing on screen.
  function softener(mistHex, towardsMist, desaturate) {
    const mist = rgb(mistHex);
    return function (hex) {
      let c = typeof hex === 'number' ? rgb(hex) : hex;
      const grey = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
      c = mix3(c, [grey, grey, grey], desaturate);
      return mix3(c, mist, towardsMist);
    };
  }

  function create(T) {
    // ---- Mist: fades everything towards one colour by distance from the plot --------------------------------------
    // The live camera is orthographic (no perspective), so normal Three.js fog cannot make a horizon: straight
    // overhead every point is the same distance from the camera. This fade uses map distance from the plot instead,
    // and the page background is the same colour, so the world dissolves instead of ending at a hard edge.
    const mist = {
      color: { value: new T.Vector3(0.8, 0.83, 0.82) },
      range: { value: new T.Vector4(0.34, 45, 170, 400) }, // near-haze share, haze start, haze end, full mist
      detail: { value: null },
    };
    function withMist(material, useDetail) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uMistColor = mist.color;
        shader.uniforms.uMistRange = mist.range;
        if (useDetail) shader.uniforms.uDetail = mist.detail;
        shader.vertexShader = 'varying vec3 vMistWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', [
          '#include <project_vertex>',
          'vec4 mistWorld = vec4(transformed, 1.0);',
          '#ifdef USE_INSTANCING',
          '  mistWorld = instanceMatrix * mistWorld;',
          '#endif',
          'vMistWorld = (modelMatrix * mistWorld).xyz;',
        ].join('\n'));
        let fragment = 'varying vec3 vMistWorld;\nuniform vec3 uMistColor;\nuniform vec4 uMistRange;\n' +
          (useDetail ? 'uniform sampler2D uDetail;\n' : '') + shader.fragmentShader;
        if (useDetail) {
          // Two sizes of a small grey grain texture multiply the big painted map, so the ground still has texture
          // when the camera is zoomed right in.
          fragment = fragment.replace('#include <map_fragment>', [
            '#include <map_fragment>',
            'float grainA = texture2D(uDetail, vMistWorld.xz / 6.5).r;',
            'float grainB = texture2D(uDetail, vMistWorld.zx / 29.0 + 0.37).r;',
            'diffuseColor.rgb *= 0.55 + 0.55 * grainA + 0.35 * grainB;',
          ].join('\n'));
        }
        shader.fragmentShader = fragment.replace('#include <fog_fragment>', [
          '#include <fog_fragment>',
          'float mistDist = length(vMistWorld.xz);',
          'float mistAmount = uMistRange.x * smoothstep(uMistRange.y, uMistRange.z, mistDist)',
          '  + (1.0 - uMistRange.x) * smoothstep(uMistRange.z * 0.9, uMistRange.w, mistDist);',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistColor, mistAmount);',
        ].join('\n'));
      };
      material.customProgramCacheKey = () => (useDetail ? 'ccf-mist-detail' : 'ccf-mist');
      return material;
    }
    function setMist(hex) {
      const c = rgb(hex);
      mist.color.value.set(c[0] / 255, c[1] / 255, c[2] / 255);
    }
    const matte = (extra) => withMist(new T.MeshLambertMaterial(Object.assign({ vertexColors: true }, extra || {})));

    // ---- Small textures drawn on a canvas at start-up (no image files) ----------------------------------------------
    function canvasOf(size) {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      return c;
    }
    // Tileable grey grain, centred on mid-grey. Strokes near an edge are repeated on the opposite edge.
    function makeGrainTexture() {
      const size = 256, c = canvasOf(size), g = c.getContext('2d'), rnd = mulberry32(77);
      g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, size, size);
      g.lineCap = 'round';
      for (let i = 0; i < 2600; i++) {
        const x = rnd() * size, y = rnd() * size, len = 2 + rnd() * 7, ang = -1.1 + (rnd() - 0.5) * 1.6;
        const v = Math.round(128 + (rnd() - 0.5) * 120);
        g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.5)';
        g.lineWidth = 0.8 + rnd() * 1.8;
        for (let ox = -size; ox <= size; ox += size) for (let oy = -size; oy <= size; oy += size) {
          g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len); g.stroke();
        }
      }
      const tex = new T.CanvasTexture(c);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.colorSpace = T.NoColorSpace;
      tex.anisotropy = 4;
      return tex;
    }
    function makeSpeckleTexture(seed, base, dabs, count) {
      const size = 256, c = canvasOf(size), g = c.getContext('2d'), rnd = mulberry32(seed);
      g.fillStyle = css(base); g.fillRect(0, 0, size, size);
      for (let i = 0; i < count; i++) {
        const dab = dabs[Math.floor(rnd() * dabs.length)];
        const x = rnd() * size, y = rnd() * size, rx = dab.min + rnd() * (dab.max - dab.min), ry = rx * (0.35 + rnd() * 0.5), ang = rnd() * Math.PI;
        g.fillStyle = css(dab.color, dab.alpha);
        for (let ox = -size; ox <= size; ox += size) for (let oy = -size; oy <= size; oy += size) {
          g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, ang, 0, Math.PI * 2); g.fill();
        }
      }
      const tex = new T.CanvasTexture(c);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }

    // ---- Geometry helpers ------------------------------------------------------------------------------------------
    // Give a geometry one colour per corner. colourAt(x, y, z) returns [r, g, b] in 0..255.
    function colourGeometry(geometry, colourAt) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      const pos = g.attributes.position, out = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const c = colourAt(pos.getX(i), pos.getY(i), pos.getZ(i));
        out[i * 3] = toLinear(c[0]); out[i * 3 + 1] = toLinear(c[1]); out[i * 3 + 2] = toLinear(c[2]);
      }
      g.setAttribute('color', new T.BufferAttribute(out, 3));
      g.deleteAttribute('uv');
      return g;
    }
    // Join several coloured geometries into one, so a whole object is drawn in a single call.
    function mergeGeometries(list) {
      let count = 0;
      for (const g of list) count += g.attributes.position.count;
      const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
      let offset = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, offset);
        normal.set(g.attributes.normal.array, offset);
        color.set(g.attributes.color.array, offset);
        offset += g.attributes.position.count * 3;
      }
      const merged = new T.BufferGeometry();
      merged.setAttribute('position', new T.BufferAttribute(position, 3));
      merged.setAttribute('normal', new T.BufferAttribute(normal, 3));
      merged.setAttribute('color', new T.BufferAttribute(color, 3));
      return merged;
    }
    function boxGeometry(w, h, d, colour, x, y, z, rotZ) {
      const g = new T.BoxGeometry(w, h, d);
      if (rotZ) g.rotateZ(rotZ);
      g.translate(x || 0, y || 0, z || 0);
      return colourGeometry(g, () => colour);
    }
    // A lumpy ball that sits on the ground (its base dips just under y = 0). Used for shrubs, crowns, rocks and animals.
    function blobGeometry(seed, detail, lumpiness, bottom, top, flecks) {
      const g = new T.IcosahedronGeometry(1, detail);
      const pos = g.attributes.position, nor = g.attributes.normal, v = new T.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).normalize();
        nor.setXYZ(i, v.x, v.y, v.z); // ball-like shading keeps the shape soft instead of faceted
        const bump = 1 + (hash2(Math.round(v.x * 97 + v.y * 311), Math.round(v.z * 157 - v.y * 71), seed) - 0.5) * 2 * lumpiness;
        pos.setXYZ(i, v.x * bump, v.y * bump + 0.72, v.z * bump);
      }
      const rnd = mulberry32(seed * 31 + 5);
      let faceFleck = false;
      let corner = 0;
      return colourGeometry(g, (x, y) => {
        if (corner % 3 === 0) faceFleck = Boolean(flecks) && y > 0.75 && rnd() < flecks.chance;
        corner += 1;
        const c = mix3(bottom, top, clamp01(y / 1.7));
        return faceFleck ? mix3(c, flecks.color, 0.7) : c;
      });
    }
    // A simple conifer: stacked cones (plus an optional trunk), 1 unit tall and 1 unit crown radius, base at y = 0.
    function coniferGeometry(tiers, segments, trunkColour, under, mid, tip) {
      const parts = [];
      if (trunkColour) {
        const trunk = new T.CylinderGeometry(0.04, 0.075, 0.5, 6, 1, true);
        trunk.translate(0, 0.25, 0);
        parts.push(colourGeometry(trunk, () => trunkColour));
      }
      for (const tier of tiers) {
        const cone = new T.ConeGeometry(tier.r, tier.y1 - tier.y0, segments, 1, true);
        cone.translate(0, (tier.y0 + tier.y1) / 2, 0);
        parts.push(colourGeometry(cone, (x, y) => {
          const t = clamp01((y - tier.y0) / (tier.y1 - tier.y0));
          return t < 0.5 ? mix3(under, mid, t * 2) : mix3(mid, tip, (t - 0.5) * 2);
        }));
      }
      return mergeGeometries(parts);
    }
    // A round broadleaf tree: short trunk and three overlapping lumpy balls, 1 unit tall, about 0.9 units wide.
    function broadleafGeometry(seed, trunkColour, bottom, top) {
      const trunk = new T.CylinderGeometry(0.035, 0.055, 0.42, 5, 1, true);
      trunk.translate(0, 0.21, 0);
      const parts = [colourGeometry(trunk, () => trunkColour)];
      const balls = [[0, 0.36, 0, 0.33], [0.2, 0.32, 0.1, 0.25], [-0.19, 0.33, -0.08, 0.26]];
      balls.forEach((b, i) => {
        const ball = blobGeometry(seed + i, 1, 0.16, bottom, top);
        ball.scale(b[3], b[3] * 0.92, b[3]);
        ball.translate(b[0], b[1], b[2]);
        parts.push(ball);
      });
      return mergeGeometries(parts);
    }
    // Triangles given as plain corner lists, with flat shading. Used for roofs.
    function triangleGeometry(triangles) {
      const position = [], color = [];
      for (const tri of triangles) {
        for (let k = 0; k < 3; k++) {
          position.push(tri.p[k][0], tri.p[k][1], tri.p[k][2]);
          color.push(toLinear(tri.c[0]), toLinear(tri.c[1]), toLinear(tri.c[2]));
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
      g.computeVertexNormals();
      return g;
    }
    // A plain building: box walls and a pitched roof with its ridge along X. Sits on y = 0, centred on (0, 0).
    function buildingGeometry(w, d, wallH, roofH, wall, roof) {
      const hw = w / 2 + 0.25, hd = d / 2 + 0.25, top = wallH + roofH;
      const dark = scale3(roof, 0.86);
      return mergeGeometries([
        boxGeometry(w, wallH, d, wall, 0, wallH / 2, 0),
        triangleGeometry([
          { p: [[-hw, wallH, hd], [hw, wallH, hd], [hw, top, 0]], c: roof }, { p: [[-hw, wallH, hd], [hw, top, 0], [-hw, top, 0]], c: roof },
          { p: [[hw, wallH, -hd], [-hw, wallH, -hd], [-hw, top, 0]], c: dark }, { p: [[hw, wallH, -hd], [-hw, top, 0], [hw, top, 0]], c: dark },
          { p: [[hw, wallH, hd], [hw, wallH, -hd], [hw, top, 0]], c: wall }, { p: [[-hw, wallH, -hd], [-hw, wallH, hd], [-hw, top, 0]], c: wall },
        ]),
      ]);
    }

    // Many copies of one shape in a single draw call. items: { x, y, z, sx, sy, sz, yaw, lean, tint }.
    function instances(geometry, material, items) {
      if (!items.length) return null;
      const mesh = new T.InstancedMesh(geometry, material, items.length);
      const dummy = new T.Object3D(), colour = new T.Color();
      dummy.rotation.order = 'YXZ';
      items.forEach((it, i) => {
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(0, it.yaw || 0, it.lean || 0);
        dummy.scale.set(it.sx, it.sy, it.sz === undefined ? it.sx : it.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        const t = it.tint === undefined ? 1 : it.tint;
        mesh.setColorAt(i, colour.setRGB(t, t, t));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      return mesh;
    }

    // ---- Paths ------------------------------------------------------------------------------------------------------
    // Re-space a list of [x, z] points so that neighbours are about `step` metres apart.
    function resample(points, step, closed) {
      const src = closed ? points.concat([points[0]]) : points;
      const out = [src[0].slice()];
      let carry = 0;
      for (let i = 1; i < src.length; i++) {
        const ax = src[i - 1][0], az = src[i - 1][1], bx = src[i][0], bz = src[i][1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 1e-6) continue;
        let t = step - carry;
        while (t <= len) { out.push([ax + (bx - ax) * t / len, az + (bz - az) * t / len]); t += step; }
        carry = len - (t - step);
      }
      if (closed) {
        const first = out[0], last = out[out.length - 1];
        if (Math.hypot(first[0] - last[0], first[1] - last[1]) < step * 0.5) out.pop();
      } else {
        const end = src[src.length - 1], last = out[out.length - 1];
        if (Math.hypot(end[0] - last[0], end[1] - last[1]) > step * 0.3) out.push(end.slice());
      }
      return out;
    }
    // A square ring with rounded corners, `half` metres from the centre. With a gap, the path starts and ends either
    // side of the rack mouth in the middle of the south edge.
    function ringPath(half, cornerRadius, gap) {
      const s = half, r = cornerRadius, k = s - r, pts = [];
      const arc = (cx, cz, a0, a1) => {
        for (let i = 0; i <= 6; i++) {
          const a = (a0 + (a1 - a0) * i / 6) * Math.PI / 180;
          pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
        }
      };
      pts.push([gap / 2, s]);
      arc(k, k, 90, 0); arc(k, -k, 0, -90); arc(-k, -k, -90, -180); arc(-k, k, 180, 90);
      if (gap > 0) pts.push([-gap / 2, s]);
      return pts;
    }
    // Sweep a cross-section along a path, following the ground. profile: [{ o: sideways offset, h: height, c: colour }].
    // Used for banks, walls, tracks and lanes.
    function extrudeAlong(points, profile, ground, options) {
      const opt = options || {};
      const path = resample(points, opt.step || 1.5, opt.closed);
      const count = path.length, width = profile.length;
      const position = new Float32Array(count * width * 3), color = new Float32Array(count * width * 3), index = [];
      for (let s = 0; s < count; s++) {
        const prev = path[opt.closed ? (s - 1 + count) % count : Math.max(0, s - 1)];
        const next = path[opt.closed ? (s + 1) % count : Math.min(count - 1, s + 1)];
        let tx = next[0] - prev[0], tz = next[1] - prev[1];
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        for (let k = 0; k < width; k++) {
          const x = path[s][0] - tz * profile[k].o, z = path[s][1] + tx * profile[k].o;
          const shade = opt.mottle ? 1 + (fbm(x / 2.3, z / 2.3, 909, 2) - 0.5) * opt.mottle : 1;
          const i = (s * width + k) * 3;
          position[i] = x; position[i + 1] = ground(x, z) + profile[k].h; position[i + 2] = z;
          color[i] = toLinear(profile[k].c[0] * shade); color[i + 1] = toLinear(profile[k].c[1] * shade); color[i + 2] = toLinear(profile[k].c[2] * shade);
        }
      }
      const spans = opt.closed ? count : count - 1;
      for (let s = 0; s < spans; s++) {
        const s2 = (s + 1) % count;
        for (let k = 0; k < width - 1; k++) {
          const a = s * width + k, b = a + 1, c = s2 * width + k + 1, d = s2 * width + k;
          index.push(a, b, c, a, c, d);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(position, 3));
      g.setAttribute('color', new T.BufferAttribute(color, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    }
    // Post-and-wire fence along a path: one instanced mesh of posts and one set of thin wire lines.
    function fence(points, ground, colours, spacing) {
      const path = resample(points, spacing || 2.8, false);
      const posts = path.map((p, i) => ({
        x: p[0], y: ground(p[0], p[1]) - 0.05, z: p[1], sx: 1, sy: 1 + (hash2(i, 3, 41) - 0.5) * 0.12, yaw: hash2(i, 7, 41) * 0.5,
        tint: 0.85 + hash2(i, 9, 41) * 0.3,
      }));
      const group = new T.Group();
      group.add(instances(boxGeometry(0.11, 1.2, 0.11, colours.post, 0, 0.6, 0), matte(), posts));
      const wire = [];
      for (let i = 0; i < path.length - 1; i++) {
        for (const h of [0.38, 0.72, 1.06]) {
          wire.push(path[i][0], ground(path[i][0], path[i][1]) + h, path[i][1], path[i + 1][0], ground(path[i + 1][0], path[i + 1][1]) + h, path[i + 1][1]);
        }
      }
      const wg = new T.BufferGeometry();
      wg.setAttribute('position', new T.Float32BufferAttribute(wire, 3));
      const wireColour = new T.Color().setRGB(colours.wire[0] / 255, colours.wire[1] / 255, colours.wire[2] / 255, T.SRGBColorSpace);
      group.add(new T.LineSegments(wg, withMist(new T.LineBasicMaterial({ color: wireColour }))));
      return group;
    }
    // A five-bar field gate, `width` metres wide, centred on x = 0 and facing along Z.
    function gateGeometry(width, bar, post) {
      const parts = [
        boxGeometry(0.2, 1.45, 0.2, post, -width / 2, 0.72, 0), boxGeometry(0.2, 1.45, 0.2, post, width / 2, 0.72, 0),
        boxGeometry(0.07, 1.05, 0.07, bar, 0, 0.7, 0),
        boxGeometry(Math.hypot(width / 2, 0.95), 0.06, 0.05, bar, -width / 4, 0.7, 0, Math.atan2(0.95, width / 2)),
        boxGeometry(Math.hypot(width / 2, 0.95), 0.06, 0.05, bar, width / 4, 0.7, 0, -Math.atan2(0.95, width / 2)),
      ];
      for (let i = 0; i < 5; i++) parts.push(boxGeometry(width - 0.2, 0.07, 0.05, bar, 0, 0.22 + i * 0.24, 0));
      return mergeGeometries(parts);
    }

    // ---- The land: one draped grid with one big painted colour map ----------------------------------------------------
    // The grid is fine near the plot (about 2 m) and coarse far away (about 14 m), where the mist hides detail.
    function makeLand(heightAt) {
      const n = 141, coords = new Float32Array(n), heights = new Float32Array(n * n);
      for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1; coords[i] = HALF * (0.35 * t + 0.65 * t * t * t); }
      const position = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), index = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = coords[i], z = coords[j], h = heightAt(x, z), v = j * n + i;
        heights[v] = h;
        position[v * 3] = x; position[v * 3 + 1] = h; position[v * 3 + 2] = z;
        uv[v * 2] = (x + HALF) / (2 * HALF); uv[v * 2 + 1] = 1 - (z + HALF) / (2 * HALF);
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1; // a = north-west, b = north-east, c = south-west, d = south-east
        index.push(a, c, d, a, d, b);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.BufferAttribute(position, 3));
      geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
      geometry.setIndex(index);
      geometry.computeVertexNormals();

      const cellOf = (value) => {
        let lo = 0, hi = n - 2;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (coords[mid] <= value) lo = mid; else hi = mid - 1; }
        return lo;
      };
      // Height of the drawn surface (not the smooth formula), so objects sit exactly on the triangles.
      function ground(x, z) {
        const cx = Math.max(-HALF, Math.min(HALF, x)), cz = Math.max(-HALF, Math.min(HALF, z));
        const i = cellOf(cx), j = cellOf(cz);
        const fx = (cx - coords[i]) / (coords[i + 1] - coords[i]), fz = (cz - coords[j]) / (coords[j + 1] - coords[j]);
        const h00 = heights[j * n + i], h10 = heights[j * n + i + 1], h01 = heights[(j + 1) * n + i], h11 = heights[(j + 1) * n + i + 1];
        return fx >= fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fx * (h11 - h01) + fz * (h01 - h00);
      }

      const size = 2048, canvas = canvasOf(size), g = canvas.getContext('2d');
      const px = (metres) => (metres + HALF) / (2 * HALF) * size; // map metres -> canvas pixels (north is up)
      const pxLen = (metres) => metres / (2 * HALF) * size;
      const painter = {
        g, px, pxLen,
        // Fill the whole map from a colour formula, worked out on a smaller grid and smoothly enlarged.
        base(colourAt, resolution) {
          const small = canvasOf(resolution), sg = small.getContext('2d'), img = sg.createImageData(resolution, resolution);
          for (let y = 0; y < resolution; y++) for (let x = 0; x < resolution; x++) {
            const c = colourAt(((x + 0.5) / resolution * 2 - 1) * HALF, ((y + 0.5) / resolution * 2 - 1) * HALF);
            const o = (y * resolution + x) * 4;
            img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
          }
          sg.putImageData(img, 0, 0);
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(small, 0, 0, size, size);
        },
        // Thousands of short brush strokes, denser near the plot, each a slightly shifted copy of the ground colour.
        strokes(count, colourAt, seed, angle, lengthM) {
          const rnd = mulberry32(seed);
          g.lineCap = 'round';
          for (let i = 0; i < count; i++) {
            const radius = HALF * 1.25 * Math.pow(rnd(), 1.7), turn = rnd() * Math.PI * 2;
            const x = Math.cos(turn) * radius, z = Math.sin(turn) * radius;
            if (Math.abs(x) > HALF || Math.abs(z) > HALF) continue;
            const shift = 0.84 + rnd() * 0.32, a = angle + (rnd() - 0.5) * 1.3, len = lengthM * (0.5 + rnd());
            g.strokeStyle = css(scale3(colourAt(x, z), shift), 0.4);
            g.lineWidth = Math.max(1, pxLen(0.5 + rnd() * 0.8));
            g.beginPath(); g.moveTo(px(x), px(z)); g.lineTo(px(x + Math.cos(a) * len), px(z + Math.sin(a) * len)); g.stroke();
          }
        },
        dab(x, z, rx, rz, colour, alpha, angle) {
          g.fillStyle = css(colour, alpha);
          g.beginPath(); g.ellipse(px(x), px(z), Math.max(0.6, pxLen(rx)), Math.max(0.6, pxLen(rz)), angle || 0, 0, Math.PI * 2); g.fill();
        },
        // Soft painted shadow for a backdrop object of the given height (backdrop objects cast no real-time shadows).
        shadow(x, z, radius, height, strength) {
          const reach = height * 0.55;
          g.fillStyle = 'rgba(24,32,26,' + (strength || 0.2) + ')';
          g.beginPath();
          g.ellipse(px(x + SHADOW_DX * reach), px(z + SHADOW_DZ * reach), pxLen(radius + reach * 0.62), pxLen(radius * 0.95), Math.atan2(SHADOW_DZ, SHADOW_DX), 0, Math.PI * 2);
          g.fill();
        },
        line(points, widthM, colour, alpha) {
          g.strokeStyle = css(colour, alpha); g.lineWidth = Math.max(1, pxLen(widthM)); g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath();
          points.forEach((p, i) => (i ? g.lineTo(px(p[0]), px(p[1])) : g.moveTo(px(p[0]), px(p[1]))));
          g.stroke();
        },
      };
      function finish(maxAnisotropy) {
        const map = new T.CanvasTexture(canvas);
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = Math.min(8, maxAnisotropy || 1);
        const material = withMist(new T.MeshLambertMaterial({ map }), true);
        const mesh = new T.Mesh(geometry, material);
        mesh.receiveShadow = true; // only the stand's own tree shadows reach it; see README
        return mesh;
      }
      return { ground, painter, finish };
    }

    return {
      HALF, SHADOW_DX, SHADOW_DZ, mist, withMist, setMist, matte, canvasOf, makeGrainTexture, makeSpeckleTexture,
      colourGeometry, mergeGeometries, boxGeometry, blobGeometry, coniferGeometry, broadleafGeometry, buildingGeometry,
      instances, resample, ringPath, extrudeAlong, fence, gateGeometry, makeLand,
    };
  }

  window.CCFPreviewKit = { create, mulberry32, hash2, vnoise, fbm, clamp01, sstep, lerp, rgb, mix3, scale3, css, toLinear, softener, HALF };
})();
