import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILOT_POLYGON, inPilot, isWalkableSegment, setPilotPolygon, snapToWalkingNetwork, shortestWalkingRoute } from '../src/walking.js';

const boundary = [[74.75586499421091,13.327450116059232],[74.75583775513071,13.354577299170439],[74.72813346046826,13.354549083155918],[74.72816379019012,13.327421959402814],[74.75586499421091,13.327450116059232]];
const network = JSON.parse(readFileSync('public/cities/udupi/mangaluru-walk.geojson','utf8'));
const shade = JSON.parse(readFileSync('public/cities/udupi/mangaluru-shade.json','utf8'));
const mangaluruBoundary = PILOT_POLYGON;

test('Udupi network and hourly shade cover the same permitted segments inside the box', () => {
 setPilotPolygon(boundary);
 assert.ok(inPilot([74.742,13.341]));
 assert.equal(inPilot([74.8,13.341]),false);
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
 setPilotPolygon(mangaluruBoundary);
 assert.ok(inPilot([74.843,12.870]));
 assert.equal(inPilot([74.742,13.341]),false);
});
