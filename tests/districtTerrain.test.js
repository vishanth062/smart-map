import test from 'node:test';
import assert from 'node:assert/strict';
import { routeNewRoad } from '../src/districtTerrain.js';
import { GRID, FINE } from '../src/districtTiles.js';
const identity=x=>x;
function makeTile(){const n=GRID*GRID;return {id:'0_0',valid:new Uint8Array(n).fill(1),heights:new Float32Array(n),hand:new Float32Array(n),land:new Uint8Array(n),flood:new Uint8Array(n),roads:new Uint8Array(n),blocked:new Uint8Array(FINE*FINE),features:{buildings:[]}};}
function block(tile,x,y){tile.blocked[(FINE-1-y)*FINE+x]=1;}
test('routes around mapped obstacle cells on a 10 m grid',()=>{
 const tile=makeTile();for(let y=185;y<=195;y++)block(tile,190,y);
 const result=routeNewRoad([tile],[1855,1905],[1955,1905],2,{resolution:10,project:identity,unproject:identity,maxVisited:10000});
 assert.equal(result.resolutionMetres,10);assert.ok(result.coordinates.some(([,y])=>Math.abs(y-1905)>60));
});
test('moves a blocked endpoint to the nearest clear grid cell within 150 m',()=>{
 const tile=makeTile();block(tile,190,190);
 const result=routeNewRoad([tile],[1905,1905],[1955,1905],20,{resolution:10,project:identity,unproject:identity});
 assert.ok(result.adjustments[0].distanceMetres>0 && result.adjustments[0].distanceMetres<=150);
 assert.deepEqual(result.coordinates[0],result.adjustments[0].coordinates);
});
test('reports when no clear grid cell exists within 150 m',()=>{
 const tile=makeTile();for(let x=170;x<=210;x++)for(let y=170;y<=210;y++)block(tile,x,y);
 assert.throws(()=>routeNewRoad([tile],[1905,1905],[2205,2205],20,{resolution:10,project:identity,unproject:identity}),/within 150 m of A/);
});
test('tries nearby alternatives when an initially clear endpoint is isolated',()=>{
 const tile=makeTile();
 // A is clear, but a ring of blocked cells isolates its grid location.
 for(let x=187;x<=193;x++)for(let y=187;y<=193;y++)if(Math.abs(x-190)===3||Math.abs(y-190)===3)block(tile,x,y);
 const result=routeNewRoad([tile],[1905,1905],[2055,1905],2,{resolution:10,project:identity,unproject:identity,maxVisited:100000});
 assert.ok(result.adjustments.some(move=>move.distanceMetres>0 && move.distanceMetres<=150));
});
