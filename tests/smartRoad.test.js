import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateSmartRoad } from '../src/smartRoad.js';
const read=name=>JSON.parse(readFileSync(new URL(`../public/bantwal-vittal/${name}`, import.meta.url)));
const data={grid:read('terrain.json'),cost:read('routing-grid.json'),metrics:read('metrics-grid.json'),area:read('area.geojson'),waterways:read('waterways.geojson'),floods:read('floods.geojson')};
test('recalculates the example from source grids and charges repeated water crossings',()=>{
 const result=calculateSmartRoad(data,[75.03,12.89],[75.10,12.77]);
 assert.deepEqual(result.balanced.crossings.map(c=>c.name),['Netravati','Uppala']);
 assert.equal(result.straight.crossings.length,4);assert.equal(result.balanced.missing_elevation_samples,0);assert.equal(result.balanced.missing_hand_samples,0);
 assert.deepEqual(result.balanced.geometry.coordinates[0],[75.03,12.89]);assert.deepEqual(result.balanced.geometry.coordinates.at(-1),[75.10,12.77]);
});
test('does not route points outside the prepared area',()=>{
 assert.throws(()=>calculateSmartRoad(data,[74,12],[75.1,12.77]),/Smart route not available here yet/);
});

test('calculates a new route for different endpoints',()=>{
 const start=[75.03,12.89],end=[75.06,12.82],result=calculateSmartRoad(data,start,end);
 assert.deepEqual(result.balanced.geometry.coordinates[0],start);
 assert.deepEqual(result.balanced.geometry.coordinates.at(-1),end);
 assert.ok(result.balanced.length_km<15);
});
