// Builds assets/world.json: pre-projected country outlines for the map.
//
// The site has no runtime dependencies, so the projection happens here, once.
// Re-run with `npm run build:map` only if the base map needs to change.
//
// Output:
//   { width, height,
//     shapes: [[m49, svgPath], ...],         // 1:110m outlines, Antarctica dropped
//     points: { m49: [x, y, area] } }        // centroid of the largest landmass
//                                            // (from 1:50m, so small states exist)
//                                            // and drawn area in px² (0 = no outline)
//
// Country ids are ISO 3166-1 numeric codes, which are the UN M49 codes WHO uses.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { feature } from 'topojson-client';
import { geoEqualEarth, geoPath, geoArea } from 'd3-geo';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (name) =>
  JSON.parse(readFileSync(join(root, 'node_modules/world-atlas', name), 'utf8'));

const WIDTH = 960;
const ANTARCTICA = '010';

const countries = (topology) =>
  feature(topology, topology.objects.countries).features.filter((f) => f.id !== ANTARCTICA);

const coarse = countries(load('countries-110m.json'));
const fine = countries(load('countries-50m.json'));

const projection = geoEqualEarth().fitWidth(WIDTH, { type: 'FeatureCollection', features: coarse });
const path = geoPath(projection).digits(1);

const [[, top], [, bottom]] = path.bounds({ type: 'FeatureCollection', features: coarse });
const height = Math.ceil(bottom - top) + 8;
projection.translate([projection.translate()[0], projection.translate()[1] - top + 4]);

const round = (n) => Math.round(n * 10) / 10;

const shapes = coarse
  .map((f) => [f.id ?? '', path(f)])
  .filter(([, d]) => d)
  .sort((a, b) => a[0].localeCompare(b[0]));

const areaById = new Map(coarse.filter((f) => f.id).map((f) => [f.id, path.area(f)]));

function largestPolygon(geometry) {
  if (geometry.type !== 'MultiPolygon') return geometry;
  let best = null;
  let bestArea = -1;
  for (const coordinates of geometry.coordinates) {
    const polygon = { type: 'Polygon', coordinates };
    const area = geoArea(polygon);
    if (area > bestArea) {
      best = polygon;
      bestArea = area;
    }
  }
  return best;
}

const points = {};
for (const f of fine) {
  if (!f.id) continue;
  const [x, y] = path.centroid(largestPolygon(f.geometry));
  if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
  points[f.id] = [round(x), round(y), Math.round(areaById.get(f.id) ?? 0)];
}

const out = {
  width: WIDTH,
  height,
  shapes,
  points: Object.fromEntries(Object.entries(points).sort(([a], [b]) => a.localeCompare(b))),
};

mkdirSync(join(root, 'assets'), { recursive: true });
const file = join(root, 'assets/world.json');
writeFileSync(file, JSON.stringify(out));
console.log(
  `Wrote ${file}: ${shapes.length} outlines, ${Object.keys(points).length} centroids, ` +
    `${WIDTH}×${height}, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`,
);
