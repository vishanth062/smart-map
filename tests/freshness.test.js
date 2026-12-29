import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILOT_BOUNDS } from '../src/walking.js';
test('freshness overlay labels and source dates are consistent', () => {
 const meta=JSON.parse(readFileSync('public/pilot/mangaluru-freshness.json','utf8'));
 const data=JSON.parse(readFileSync('public/pilot/mangaluru-freshness.geojson','utf8'));
 assert.equal(meta.canopy_source,'Meta/WRI CHMv2');
 assert.ok(meta.canopy_source_dates.length > 0);
 for (const date of [...meta.canopy_source_dates,meta.sentinel_date]) assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
 assert.equal(meta.scl_coverage.pilot_scl_invalid_pixels,0);
 assert.equal(meta.resolution_m,10);
 const labels={1:'tree cover may have changed',2:'possible new greenery',3:'not assessed'};
 for (const f of data.features) {
  assert.equal(f.properties.label,labels[f.properties.type]);
  assert.equal(f.geometry.type,'Polygon');
  for (const ring of f.geometry.coordinates) for (const [lng,lat] of ring) {
   assert.ok(lng>=PILOT_BOUNDS[0]-1e-7 && lng<=PILOT_BOUNDS[2]+1e-7);
   assert.ok(lat>=PILOT_BOUNDS[1]-1e-7 && lat<=PILOT_BOUNDS[3]+1e-7);
  }
 }
});
