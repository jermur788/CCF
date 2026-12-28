// Small synthetic survey files for the Import Local Survey / Drone-LiDAR Woodland tests. Every tree here is invented for
// testing; no value describes a real woodland. The two real plots (tests/Core/WoodlandImport/Fixtures/Qualified) are only read.
import { readFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';

export const QUALIFIED_DONADEA = readFileSync(
  new URL('../Core/WoodlandImport/Fixtures/Qualified/ie-donadea-mhf-subset.dwca.zip', import.meta.url));

// Six trees: one dead, one with no status, one with no position, one marked by the file itself as inferred.
export const TREE_LIST_CSV = Buffer.from([
  'tree_id,x_m,z_m,species,dbh_cm,height_m,crown_radius_m,status,provenance',
  'S1,2.0,3.0,Picea sitchensis,31.5,22.1,2.4,alive,observed',
  'S2,8.5,4.0,Picea sitchensis,28,20.4,,alive,observed',
  'S3,14.0,11.0,Fagus sylvatica,41.2,,,alive,observed',
  'S4,20.0,6.5,Betula pendula,12.3,9.8,,dead,observed',
  'S5,,,Picea sitchensis,18,,,,observed',
  'S6,25.0,14.0,Quercus petraea,35,19,,alive,inferred',
].join('\n') + '\n');

export const TREE_LIST_TSV = Buffer.from('tree_id\tx_m\ty_m\tspecies\nT1\t1\t2\tPicea sitchensis\nT2\t9\t7\tFagus sylvatica\n');

export const DRONE_CSV = Buffer.from([
  'tree_id,x_m,y_m,height_m,crown_area_m2,dbh_cm,detection_source',
  'D1,0,0,21.5,12.5,30.1,drone lidar',
  'D2,6,5,18.2,,,drone lidar',
  'D3,12,9,24.0,18.1,33.4,drone lidar',
].join('\n') + '\n');

const point = (id, x, y, properties) => ({
  type: 'Feature', properties: { tree_id: id, ...properties }, geometry: { type: 'Point', coordinates: [x, y] },
});
const square = (size) => ({
  type: 'Feature', properties: { feature_role: 'boundary' },
  geometry: { type: 'Polygon', coordinates: [[[0, 0], [size, 0], [size, size], [0, size], [0, 0]]] },
});
const collection = (features, extra = { coordinate_units: 'metres' }) =>
  Buffer.from(JSON.stringify({ type: 'FeatureCollection', ...extra, features }));

export const DRONE_GEOJSON = collection([
  square(50),
  point('L1', 5, 5, { height_m: 21, crown_area_m2: 14 }),
  point('L2', 20, 18, { height_m: 17.5, species: 'Picea sitchensis', dbh_cm: 25 }),
  point('L3', 41, 36, { height_m: 25 }),
]);

// Complete, field-checked and inside a boundary: the engine calls this one a candidate for simulation. It must still be read-only.
export const COMPLETE_CSV_AS_GEOJSON = collection([
  square(40),
  ...[[5, 5], [15, 12], [28, 30]].map(([x, y], i) => point('C' + (i + 1), x, y, {
    height_m: 20 + i, dbh_cm: 30 + i, species: 'Picea sitchensis', status: 'alive', dbh_provenance: 'observed', species_provenance: 'observed',
  })),
]);

export const GEOJSON_NO_UNITS = collection([point('U1', 1, 1, { height_m: 10 })], {});
export const GEOJSON_DEGREES = collection([point('G1', -6.7, 53.3, { height_m: 10 })],
  { crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } } });
export const LAS_BYTES = Buffer.concat([Buffer.from('LASF'), Buffer.alloc(300)]);

// A tree name, species and extra column that try to be HTML, a script and a spreadsheet formula.
export const HOSTILE_CSV = Buffer.from([
  'tree_id,x_m,z_m,species,<b>note</b>',
  '<img src=x onerror=window.__pwned=1>,1,1,<script>window.__pwned=1</script>,=cmd()',
  'H2,9,9,"""><svg onload=window.__pwned=1>",x',
].join('\n') + '\n');

// rows: "id,x,y" lines. Used for damaged, very wide, very small and very large positions.
export const positionsCsv = (...rows) => Buffer.from('tree_id,x_m,z_m\n' + rows.join('\n') + '\n');
export const boundaryGeoJson = (corners, ...trees) => collection([
  { type: 'Feature', properties: { feature_role: 'boundary' }, geometry: { type: 'Polygon', coordinates: [[...corners, corners[0]]] } },
  ...trees.map(([x, y], i) => point('P' + (i + 1), x, y, { height_m: 10 })),
]);

export function manyTreesCsv(count, living = 2900) {
  const rows = ['tree_id,x_m,z_m,species,dbh_cm,height_m,status'];
  const species = ['Picea sitchensis', 'Fagus sylvatica', 'Betula pendula', 'Quercus petraea'];
  for (let i = 0; i < count; i++) {
    rows.push(['M' + String(i).padStart(5, '0'), (i % 60) * 2.5, Math.floor(i / 60) * 2.5, species[i % 4], 8 + (i % 50), 6 + (i % 25),
      i >= living ? 'dead' : 'alive'].join(','));
  }
  return Buffer.from(rows.join('\n') + '\n');
}

// ---- Integrate+ / TreMs Darwin Core archive (stored by default) ------------------------------------------------

export function zipOf(entries) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, content, compress, declaredSize] of entries) {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(content);
    const data = compress ? deflateRawSync(raw) : raw;
    const size = declaredSize ?? raw.length;
    const crc = crc32(raw);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x5c21, 12);
    head.writeUInt16LE(compress ? 8 : 0, 8); head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(size, 22); head.writeUInt16LE(nameBytes.length, 26);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x5c21, 14);
    dir.writeUInt16LE(compress ? 8 : 0, 10); dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(size, 24); dir.writeUInt16LE(nameBytes.length, 28);
    dir.writeUInt32LE(offset, 42);
    locals.push(head, nameBytes, data);
    central.push(dir, nameBytes);
    offset += head.length + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const DWC = 'http://rs.tdwg.org/dwc/terms/';
const table = (tag, rowType, file, key, fields) => `<${tag} encoding="UTF-8" fieldsTerminatedBy="\\t" linesTerminatedBy="\\n" fieldsEnclosedBy="" ignoreHeaderLines="1" rowType="${DWC}${rowType}"><files><location>${file}</location></files><${key} index="0" />${fields.map((f, i) => `<field index="${i + (key === 'id' ? 0 : 1)}" term="${DWC}${f}" />`).join('')}</${tag}>`;
const META = '<?xml version="1.0" encoding="UTF-8"?><archive xmlns="http://rs.tdwg.org/dwc/text/">' +
  table('core', 'Occurrence', 'occurrence.txt', 'id', ['occurrenceID', 'scientificName', 'verbatimCoordinates', 'countryCode']) +
  table('extension', 'MeasurementOrFact', 'measurementorfact.txt', 'coreid',
    ['measurementType', 'measurementRemarks', 'measurementValue', 'measurementUnit', 'measurementMethod']) + '</archive>';

// Pad the last table the reader actually inflates. Short blank lines add bytes without adding records.
// For the false-size case both ZIP headers say the total is exactly 64 MiB. The CRC covers the real data.
export function sizeLimitArchive(over = false, understate = false) {
  const core = 'occurrenceID\tscientificName\tverbatimCoordinates\tcountryCode\n101_IPlus_Wood\tAlnus glutinosa\t1, 1\tIE\n';
  const remaining = 64 * 1024 * 1024 - Buffer.byteLength(META) - Buffer.byteLength(core);
  const facts = Buffer.alloc(remaining + Number(over), ' '.repeat(4095) + '\n');
  facts.write('occurrenceID\tmeasurementType\tmeasurementRemarks\tmeasurementValue\tmeasurementUnit\tmeasurementMethod\n');
  return zipOf([['meta.xml', META], ['occurrence.txt', core], ['measurementorfact.txt', facts, true, understate ? remaining : undefined]]);
}

/** trees: [occurrenceId, species, "x, y", dbhCm|null, heightM|null, status ("1" living, "0" dead)|null] */
export function surveyArchive(trees) {
  const core = ['occurrenceID\tscientificName\tverbatimCoordinates\tcountryCode'];
  const facts = ['occurrenceID\tmeasurementType\tmeasurementRemarks\tmeasurementValue\tmeasurementUnit\tmeasurementMethod'];
  for (const [id, species, at, dbh, height, status] of trees) {
    core.push([id, species, at, 'IE'].join('\t'));
    if (dbh !== null) facts.push([id, 'Tree diameter', 'diameter', dbh, 'cm', 'tape'].join('\t'));
    if (height !== null) facts.push([id, 'tree height', 'height', height, 'm', 'clinometer'].join('\t'));
    if (status !== null) facts.push([id, 'Tree status (dead or living)', 'status', status, '', 'seen'].join('\t'));
  }
  return zipOf([['meta.xml', META], ['occurrence.txt', core.join('\n') + '\n'], ['measurementorfact.txt', facts.join('\n') + '\n']]);
}

export const TWO_PLOT_ZIP = surveyArchive([
  ['101_IPlus_Alderwood', 'Alnus glutinosa', '1, 1', 22, 14, '1'],
  ['102_IPlus_Alderwood', 'Alnus glutinosa', '9, 6', 25, null, '1'],
  ['103_IPlus_Alderwood', 'Betula pubescens', '15, 12', 14, 9, '0'],
  ['201_IPlus_Birchfield', 'Betula pubescens', '3, 4', 16, 11, '1'],
  ['202_IPlus_Birchfield', 'Picea sitchensis', '12, 10', 33, 24, '1'],
]);

export const ONE_DAMAGED_PLOT_ZIP = surveyArchive([
  ['101_IPlus_Alderwood', 'Alnus glutinosa', '1, 1', 22, 14, '1'],
  ['102_IPlus_Alderwood', 'Alnus glutinosa', '9, 6', 25, null, '1'],
  ['201_IPlus_Birchfield', 'Betula pubescens', '3, 4', 16, 11, '1'],
  ['202_IPlus_Birchfield', 'Picea sitchensis', '12000000000, 10', 33, 24, '1'],
]);

export const manyPlotsArchive = (plots, treesPerPlot) => surveyArchive(Array.from({ length: plots * treesPerPlot }, (_, i) => {
  const plot = Math.floor(i / treesPerPlot), n = i % treesPerPlot;
  return [`${i + 1}_Plot_${String(plot).padStart(3, '0')}x`, 'Picea sitchensis', `${n % 20}, ${Math.floor(n / 20)}`, 20, 15, '1'];
}));
