// Ranked competitor badges for the Angled 2.5D Stand View (task view25d-playtest-fixes-20261205).
//
// PRESENTATION ONLY (D-020). When a tree is selected and the engine's competition report targets it, a crisp numbered badge
// 1-5 floats above each competing neighbour's crown, above the canopy, so no crown can hide the number. The numbers are the
// engine's: badge number = index in frame.competition.topFive + 1, in exactly the order the engine sent (never sorted,
// ranked or recomputed here; an entry with no drawable tree is skipped without renumbering the others). The badge state
// mirrors what the rest of the page already shows for that tree: 'draft' when it is ticked in the right-hand Competitors
// panel (frame.draftIds), 'pending' / 'approved' from the authoritative Fell status, otherwise 'competitor'.
//
// The badges are screen-facing, constant-pixel quads drawn on top (depthTest off), never picked (raycast is a no-op and they
// are in no pick list). Each layer owns one small canvas atlas texture and one geometry, released exactly once by dispose();
// the stand build disposes the layer whenever the selection, the ticks or the view change. The material is the mount's shared
// one when options.material is given (Wave 2 Repair 2, F-08: disposing it on every rebuild released its WebGL program, so the
// next draw recompiled and relinked the shader); the layer then only points its atlas uniform at its own texture and lets go
// of it on dispose. Without options.material the layer owns a material of its own and disposes it.
//
// This module imports only the vendored Three.js.
import { CanvasTexture, ClampToEdgeWrapping, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, NoColorSpace, PlaneGeometry, ShaderMaterial, Vector2 } from './vendor/three.module.min.js';

export const COMPETITOR_BADGE = Object.freeze({
  // On-screen size (CSS px) and the atlas tile size (canvas px, drawn larger than shown so the number stays crisp on HiDPI).
  sizePx: 28,
  tilePx: 96,
  // Height of the badge anchor above the tree's drawn top (metres): above the overhead marks and connector arcs.
  liftM: 1.6,
  // Fill / rim / number colours per state (high contrast on canopy and on pale ground alike).
  states: Object.freeze({
    competitor: Object.freeze({ fill: '#10171a', rim: '#f4f1e8', text: '#ffffff' }),
    draft: Object.freeze({ fill: '#e8742a', rim: '#ffffff', text: '#ffffff' }),
    pending: Object.freeze({ fill: '#10171a', rim: '#f2b134', text: '#ffd36b' }),
    approved: Object.freeze({ fill: '#10171a', rim: '#9cc7ec', text: '#d9ecff' }),
  }),
  font: '700 {px}px system-ui, "Segoe UI", Roboto, Arial, sans-serif',
  renderOrder: 45,
});

// Plain records, one per engine-listed competitor that has an anchor, in topFive order. anchors: Map treeId ->
// { x, topY, z, state } (scene coordinates; topY = the tree's drawn top). Never sorts or recomputes the list.
export function competitorBadgeRecords(competition, anchors) {
  const out = [];
  if (!competition || !Array.isArray(competition.topFive) || !anchors) return out;
  competition.topFive.forEach((entry, index) => {
    const a = entry && anchors.get(entry.treeId);
    if (!a) return;
    const state = COMPETITOR_BADGE.states[a.state] ? a.state : 'competitor';
    out.push(Object.freeze({ rank: index + 1, treeId: entry.treeId, targetTreeId: competition.targetTreeId, state,
      blockedReason: entry.blockedReason || null, x: a.x, y: a.topY + COMPETITOR_BADGE.liftM, z: a.z, topY: a.topY }));
  });
  return out;
}

// Click routing in the 2.5D view: a primary click on a competitor that shows a badge (so its ring is drawn too) while its
// competition reference is the selected tree TOGGLES that competitor's checked (draft) state, exactly like the Competitors
// panel tick, instead of changing the reference. Returns the payload of the shared 'rank-toggle' map
// intent ({ areaId, treeId, rank, pressed, disabled }), or null when the click should keep its normal meaning (select the
// tree / propose a point): no reference, not Select Tree mode, another rack, the reference itself, or a tree without a
// badge. `badges` are the drawn badge records ({ rank, treeId }); `pressed` comes from the frame's draft ids and `disabled`
// from the engine entry's blockedReason (plan locked, crop gate, already pending ...), so the page applies its own rules.
export function competitorToggleFor(frame, badges, hit) {
  if (!frame || frame.mapMode !== 'tree' || !hit || hit.hitKind !== 'tree' || !hit.treeId) return null;
  const sel = frame.selection, comp = frame.competition;
  if (!sel || sel.kind !== 'tree' || !comp || comp.targetTreeId !== sel.id || hit.areaId !== sel.areaId || hit.treeId === sel.id) return null;
  const badge = (badges || []).find((b) => b.treeId === hit.treeId);
  if (!badge) return null;
  const entry = (comp.topFive || [])[badge.rank - 1];
  if (!entry || entry.treeId !== hit.treeId) return null;
  return { areaId: hit.areaId, treeId: hit.treeId, rank: badge.rank, pressed: (frame.draftIds || []).includes(hit.treeId), disabled: Boolean(entry.blockedReason) };
}

function defaultCanvas(width, height) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

// Draws one round badge (filled disc, rim, centred bold number) into the atlas tile at column `col`.
function drawBadge(ctx, col, rank, style) {
  const S = COMPETITOR_BADGE.tilePx;
  const cx = col * S + S / 2, cy = S / 2, r = S / 2 - 4;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = style.fill;
  ctx.fill();
  ctx.lineWidth = S * 0.085;
  ctx.strokeStyle = style.rim;
  ctx.stroke();
  ctx.fillStyle = style.text;
  ctx.font = COMPETITOR_BADGE.font.replace('{px}', String(Math.round(S * 0.56)));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(rank), cx, cy + S * 0.03);
  ctx.restore();
}

const VERTEX = `
attribute vec4 aTile;
uniform vec2 uViewportPx;
uniform float uSizePx;
varying vec2 vUv;
void main() {
  vec4 clip = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  clip.xy += position.xy * uSizePx * 2.0 / uViewportPx * clip.w;
  gl_Position = clip;
  vUv = vec2(mix(aTile.x, aTile.z, uv.x), mix(aTile.y, aTile.w, uv.y));
}`;
const FRAGMENT = `
uniform sampler2D uMap;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.04) discard;
  gl_FragColor = c;
}`;

// The badge shader material, without an atlas (a layer sets uniforms.uMap to its own texture). One per mount is enough.
export function createCompetitorBadgeMaterial() {
  const material = new ShaderMaterial({
    uniforms: { uMap: { value: null }, uViewportPx: { value: new Vector2(1280, 720) }, uSizePx: { value: COMPETITOR_BADGE.sizePx } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  material.name = 'competitor-badges';
  return material;
}

// One layer for the current build. options.createCanvas(width, height) may supply a canvas (tests); without one (no DOM)
// the layer keeps its records but draws nothing. options.material is an optional shared badge material (see above).
// Returns { records, mesh, texture, material, place(view), stats(), dispose() }.
export function createCompetitorBadgeLayer(records, options = {}) {
  const recs = Array.isArray(records) ? records.slice() : [];
  const S = COMPETITOR_BADGE.tilePx;
  const makeCanvas = options.createCanvas || defaultCanvas;
  const canvas = recs.length ? makeCanvas(S * recs.length, S) : null;
  const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  let disposed = false;
  const sharedMaterial = options.material || null;
  let texture = null, geometry = null, material = null, mesh = null;
  if (ctx) {
    recs.forEach((r, i) => drawBadge(ctx, i, r.rank, COMPETITOR_BADGE.states[r.state]));
    texture = new CanvasTexture(canvas);
    texture.colorSpace = NoColorSpace; // sRGB canvas values written straight out (same convention as the MG badge atlas)
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    texture.wrapS = ClampToEdgeWrapping;
    texture.wrapT = ClampToEdgeWrapping;
    texture.name = 'competitor-badges';
    geometry = new PlaneGeometry(1, 1);
    geometry.name = 'competitor-badges';
    const tile = new InstancedBufferAttribute(new Float32Array(recs.length * 4), 4);
    // CanvasTexture uploads with flipY: canvas column i maps to u in [i / n, (i + 1) / n], rows to v in [0, 1].
    recs.forEach((r, i) => tile.array.set([i / recs.length, 0, (i + 1) / recs.length, 1], i * 4));
    geometry.setAttribute('aTile', tile);
    material = sharedMaterial || createCompetitorBadgeMaterial();
    material.uniforms.uMap.value = texture;
    mesh = new InstancedMesh(geometry, material, recs.length);
    const m = new Matrix4();
    recs.forEach((r, i) => mesh.setMatrixAt(i, m.makeTranslation(r.x, r.y, r.z)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = COMPETITOR_BADGE.renderOrder;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = 'competitor-badges';
    mesh.userData = { role: 'competitor-badges', displayOnly: true, pickable: false, ranks: recs.map((r) => r.rank), treeIds: recs.map((r) => r.treeId) };
    mesh.raycast = () => {}; // never intercepts picking
  }
  let viewport = null;
  return {
    records: recs,
    mesh,
    texture,
    material,
    get disposed() { return disposed; },
    // Keeps the badge size constant in CSS pixels for the current viewport (called with the overlay placement pass).
    place(view) {
      if (!material || disposed || !view) return;
      viewport = [Math.max(1, view.viewportWidthPx), Math.max(1, view.viewportHeightPx)];
      material.uniforms.uViewportPx.value.set(viewport[0], viewport[1]);
    },
    stats() {
      return { count: recs.length, drawn: Boolean(mesh) && !disposed, disposed, sizePx: COMPETITOR_BADGE.sizePx, viewportPx: viewport,
        badges: recs.map((r) => ({ rank: r.rank, treeId: r.treeId, state: r.state, y: Number(r.y.toFixed(3)), topY: Number(r.topY.toFixed(3)) })) };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (mesh) {
        if (mesh.parent) mesh.parent.remove(mesh);
        mesh.dispose();
      }
      if (geometry) geometry.dispose();
      if (material && material === sharedMaterial) {
        // The mount keeps the shared material (and its compiled program); only this layer's atlas is let go.
        if (material.uniforms.uMap.value === texture) material.uniforms.uMap.value = null;
      } else if (material) material.dispose();
      if (texture) texture.dispose();
    },
  };
}
