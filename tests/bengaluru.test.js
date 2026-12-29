import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inPilot, isWalkableSegment, setPilotPolygon, snapToWalkingNetwork, shortestWalkingRoute } from '../src/walking.js';

const boundary = [[77.61967464373492,12.961311315678476],[77.61995852986655,12.988410992348996],[77.59232386319485,12.988688235480117],[77.59204296320361,12.961587960883953],[77.61967464373492,12.961311315678476]];
const network = JSON.parse(readFileSync('public/cities/bengaluru/mangaluru-walk.geojson','utf8'));
const shade = JSON.parse(readFileSync('public/cities/bengaluru/mangaluru-shade.json','utf8'));

test('Bengaluru network and hourly shade cover the same permitted segments inside the box', () => {
 setPilotPolygon(boundary);
 assert.ok(inPilot([77.606,12.975]));
 assert.equal(inPilot([77.66,12.975]),false);
 assert.deepEqual(shade.hours,[7,8,9,10,11,12,13,14,15,16,17,18]);
 assert.equal(shade.canopy_valid_fraction,1);
 const ids = new Set();
 for (const feature of network.features) {
  assert.ok(isWalkableSegment(feature));
  assert.ok(feature.geometry.coordinates.every(inPilot));
  const id = `${feature.properties.way_id}:${feature.properties.segment}`;
  assert.ok(!ids.has(id)); ids.add(id);
  assert.ok(shade.segments[id]?.length);
  assert.ok(shade.segments[id].every(mask=>Number.isInteger(mask) && mask>=0 && mask<4096));
  assert.equal(shade.shaded_share[id].length,12);
  shade.shaded_share[id].forEach((share,bit) => {
   const expected=shade.segments[id].filter(mask=>mask & (1<<bit)).length/shade.segments[id].length;
   assert.ok(Math.abs(share-expected)<1e-6);
  });
 }
 assert.equal(ids.size,Object.keys(shade.segments).length);
 const segment=network.features.find(f=>f.geometry.coordinates.length===2);
 const a=snapToWalkingNetwork(segment.geometry.coordinates[0],network);
 const b=snapToWalkingNetwork(segment.geometry.coordinates[1],network);
 for (const hour of [7,9,13,16,18]) {
  const route=shortestWalkingRoute(network,a,b,{shadeData:shade,hour,mode:'shadiest'});
  assert.ok(route);
  assert.ok(Math.abs(route.cost-route.metres-route.sunnyMetres)<1e-6);
 }
});
