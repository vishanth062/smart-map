import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoadRibbon, smoothRoadForDisplay } from '../src/roadRibbon.js';

test('display curve rounds turns without changing endpoints or source route',()=>{
 const route=[{x:0,y:1,z:0},{x:.1,y:2,z:0},{x:.1,y:3,z:.1}];
 const original=structuredClone(route),curve=smoothRoadForDisplay(route);
 assert.deepEqual(route,original);
 assert.deepEqual(curve[0],route[0]);assert.deepEqual(curve.at(-1),route.at(-1));
 assert.ok(curve.some(p=>p.x<.1&&p.z>0),'corner should be rounded');
 const mesh=makeRoadRibbon(curve,.04);
 assert.ok(mesh.positions.every(Number.isFinite));
 for(let i=0;i<mesh.indices.length;i+=3){
  const [a,b,c]=mesh.indices.slice(i,i+3).map(index=>[mesh.positions[index*3],mesh.positions[index*3+2]]);
  const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  assert.ok(cross<0,'road surface must not invert at this corner');
 }
});
test('display curve handles duplicate points',()=>{
 const curve=smoothRoadForDisplay([{x:0,y:0,z:0},{x:0,y:0,z:0},{x:1,y:0,z:0}]);
 assert.ok(makeRoadRibbon(curve,.04).positions.every(Number.isFinite));
});
