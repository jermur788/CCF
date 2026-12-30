// Pass sizes.json written by the browser driver to check every starting Scenario 1 tree.
// For shapes absent from that stand, replay its real sizes against the corresponding model.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3, Ray } from '../../src/Ui/multi/map/view25d/vendor/three.module.min.js';
import * as G from '../../src/Ui/multi/map/view25d/geometry.js';

const root = new URL('../../src/Ui/multi/map/view25d/', import.meta.url);
const provenance = JSON.parse(readFileSync(new URL('assets/sitka-forms-provenance.json', root)));
const input = readFileSync(new URL('geometry.js', root), 'utf8');
const meta = JSON.parse(input.match(/const SITKAFORMS_PAYLOAD_META = (.*);/)[1]);
const sizes = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) :
  [{ heightM: 17.3, dbhCm: 23, radiusM: 2.14 }];
const byForm = Object.groupBy(sizes, t => G.pickSitkaForm(t.treeId, false, false, t.sitkaVisualForm));
const kit = G.createSharedPrimitives();

// Rejoin the UV seams by position and find each tube's open base ring.
function pieces(primitive, geometry) {
  const { position, index } = primitive;
  const ids = new Map(), parent = [], points = [];
  function root(i) {
    while (i !== parent[i]) i = parent[i];
    return i;
  }
  const vertices = Array.from(index, v => {
    const p = new Vector3().fromArray(position, 3*v);
    p.delta = new Vector3().fromArray(geometry.morphAttributes.position[0].array, 3*v);
    const key = p.toArray().join(',');
    if (!ids.has(key)) {
      ids.set(key, points.length);
      parent.push(points.length);
      points.push(p);
    }
    return ids.get(key);
  });
  const faces = [];
  for (let i = 0; i < vertices.length; i += 3) {
    const [a,b,c] = vertices.slice(i, i+3);
    parent[root(b)] = parent[root(c)] = root(a);
    faces.push({ ids: [a,b,c], triangle: i/3 });
  }
  return Object.values(Object.groupBy(faces, f => root(f.ids[0]))).map(group => {
    const boundary = new Map();
    for (const { ids } of group) for (let i = 0; i < 3; i++) {
      const a = ids[i], b = ids[(i+1)%3], k = Math.min(a,b) + ':' + Math.max(a,b);
      if (!boundary.delete(k)) boundary.set(k, [a,b]);
    }
    const rim = [...new Set([...boundary.values()].flat())].map(i => points[i]);
    return { rim, first: group[0].triangle, faces: group.map(f => f.ids.map(i => points[i])) };
  });
}
const ray = new Ray(), hit = new Vector3();
function crosses(a, b) {
  for (let i = 0; i < 3; i++) {
    const p = a[i], q = a[(i+1)%3];
    ray.origin.copy(p);
    ray.direction.subVectors(q,p).normalize();
    if (ray.intersectTriangle(...b, false, hit) && p.distanceToSquared(hit) <= p.distanceToSquared(q)) return true;
  }
  return false;
}
function shape(piece, project) {
  const faces = piece.faces.map(f => f.map(project));
  const box = new Box3().setFromPoints(faces.flat());
  return { faces, box, bounds: faces.map(f => new Box3().setFromPoints(f)), rim: piece.rim.map(project) };
}
function joined(a,b) {
  return a.box.intersectsBox(b.box) && a.faces.some((f,i) => a.bounds[i].intersectsBox(b.box) &&
    b.faces.some((g,j) => a.bounds[i].intersectsBox(b.bounds[j]) && (crosses(f,g) || crosses(g,f))));
}
function diameter(ring) {
  const centre = ring.reduce((p,q) => p.add(q), new Vector3()).divideScalar(ring.length);
  return 2000 * ring.reduce((d,p) => d + p.distanceTo(centre), 0) / ring.length;
}
let failures = 0;
for (const { form, attachment } of provenance.embeddedModels) {
  const model = G.decodeSitkaFormsPayload().models['sitka-spruce:form:' + form];
  const draws = kit.assets.modelFor('sitka-spruce', 'form:' + form).primitives;
  const bark = pieces(model.primitives[0], draws[0].geometry).sort((a,b) => b.faces.length - a.faces.length);
  const bole = bark.shift();
  const dead = form === 'Wolf' ? bark.filter(t => t.faces.length < 60 && t.faces[0][0].y > .3) : pieces(model.primitives[1], draws[1].geometry);
  const fit = meta.fit[form];
  const samples = byForm[form] || sizes;
  assert.ok(samples.length > 0);
  assert.ok(form === 'Wolf' || form === 'Forked' || attachment);
  const collar = [], stub = [];
  let loose = 0, roots = 0;
  for (const t of samples) {
    const { crownScale, heightScale, influence } = G.sitkaFormFit(fit, t.heightM, t.dbhCm, t.radiusM);
    const project = p => p.clone().addScaledVector(p.delta, influence)
      .multiply(new Vector3(crownScale, heightScale, crownScale));
    const stem = shape(bole, project);
    const seated = [], left = new Set();
    roots = 0;
    for (const tube of dead) {
      const limb = shape(tube, project);
      const added = attachment && tube.first >= attachment.firstTriangle;
      if (added) {
        assert.ok(limb.box.min.y >= 2.3, form + ' paint band');
        assert.ok(limb.box.max.y + .07 < model.reference.crownBaseM*heightScale, form + ' crown clearance');
      }
      if (!joined(limb, stem)) { left.add(limb); continue; }
      seated.push(limb);
      // A three-sided side twig is two segments ending in a point (9 faces).
      // A few of these touch the bark too. Only main limbs have a collar.
      if (tube.faces.length === 9) continue;
      if (added) roots++;
      if (limb.rim.length >= 3) (added ? collar : stub).push(diameter(limb.rim));
    }
    for (const parent of seated) for (const child of left) if (joined(parent, child)) {
      left.delete(child);
      seated.push(child);
    }
    if (attachment) assert.equal(roots, attachment.limbs, form + ' main limbs touch wood');
    loose += left.size;
  }
  const range = a => a.length ? [Math.min(...a),Math.max(...a)].map(x => x.toFixed(2)).join('–') : 'none';
  console.log(form, samples.length, 'fits,', dead.length, 'pieces,', loose, 'loose,', roots, '/', attachment?.limbs ?? 0,
    'whorl roots, mm', range(collar), 'built in', range(stub));
  if (loose || (attachment && (!collar.length || Math.min(...collar)<4 || Math.max(...collar)>19))) failures++;
}
kit.dispose();
assert.equal(failures, 0);
console.log('PASS eleven fitted shapes');
