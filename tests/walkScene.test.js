import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sunDirection, walkMinutes } from '../src/walkScene.js';

test('walk time uses the disclosed five kilometres per hour', () => {
 assert.equal(walkMinutes(5000),60);
 assert.equal(walkMinutes(1000),12);
 assert.equal(sunDirection(90),'east');
 assert.equal(sunDirection(270),'west');
});

test('each scene has real, finite canopy-height samples for its area', () => {
 for (const [folder,centre] of [['pilot',[74.843,12.870]],['cities/udupi',[74.742,13.341]],['cities/mysuru',[76.655,12.305]],['cities/bengaluru',[77.606,12.975]]]) {
  const data=JSON.parse(readFileSync(`public/${folder}/canopy-scene.json`,'utf8'));
  assert.equal(data.source,'Meta/WRI CHMv2');
  assert.equal(data.cell_m,16);
  assert.ok(data.points.length>0);
  for(const [lon,lat,height] of data.points) {
   assert.ok(Number.isFinite(lon) && Number.isFinite(lat) && Number.isFinite(height) && height>0);
   assert.ok(Math.abs(lon-centre[0])<.03 && Math.abs(lat-centre[1])<.03);
  }
 }
});
