import test from 'node:test';
import assert from 'node:assert/strict';
import { routeExistingRoads } from '../src/districtNetwork.js';
const line=(from,to,a,b,more={})=>({type:'Feature',geometry:{type:'LineString',coordinates:[a,b]},properties:{osm_id:`${from}-${to}`,from,to,...more}});
const identity=x=>x;
test('widening stays on connected roads and returns separate snap connectors',()=>{
 const roads=[line('1','2',[0,0],[100,0]),line('2','3',[100,0],[100,100]),line('1','4',[0,0],[0,100]),line('4','3',[0,100],[100,100])];
 const data={roads,buildings:[],waterways:[],railways:[]};const result=routeExistingRoads(data,[5,4],[96,95],20,{project:identity,unproject:identity});
 assert.ok(result.coordinates.every(([x,y])=>x===0||y===0||x===100||y===100));
 assert.ok(result.snaps.every(s=>s.distanceMetres<=5));assert.equal(result.method,'existing-road-network');
});
test('widening costs buildings inside the strip and ignores one-way direction for construction',()=>{
 const roads=[line('1','2',[0,0],[100,0]),line('2','3',[100,0],[100,100]),line('1','4',[0,0],[0,100]),line('4','3',[0,100],[100,100])];
 const buildings=[{type:'Feature',properties:{osm_id:'house'},geometry:{type:'Polygon',coordinates:[[[40,-2],[50,-2],[50,2],[40,2],[40,-2]]]}}];
 const result=routeExistingRoads({roads,buildings},[0,0],[100,100],20,{project:identity,unproject:identity});
 assert.ok(result.coordinates.some(([x,y])=>x===0&&y===100));
 const oneWay=[line('1','2',[0,0],[100,0],{oneway:'yes'})];
 assert.doesNotThrow(()=>routeExistingRoads({roads:oneWay},[90,0],[10,0],20,{project:identity,unproject:identity}));
});
test('obstacle validation detects a strip touching a mapped footprint',async()=>{
 const {touchesMappedObstacle}=await import('../src/districtNetwork.js');
 const buildings=[{type:'Feature',properties:{osm_id:'house'},geometry:{type:'Polygon',coordinates:[[[40,5],[60,5],[60,15],[40,15],[40,5]]]}}];
 assert.equal(touchesMappedObstacle([[0,0],[100,0]],{buildings},12,identity),true);
 assert.equal(touchesMappedObstacle([[0,0],[100,0]],{buildings},8,identity),false);
});
test('treats mapped building and railway-yard points as obstacles without inventing footprints',async()=>{
 const {touchesMappedObstacle}=await import('../src/districtNetwork.js');
 const data={railway_yards:[{type:'Feature',properties:{osm_type:'node',osm_id:'yard'},geometry:{type:'Point',coordinates:[50,4]}}]};
 assert.equal(touchesMappedObstacle([[0,0],[100,0]],data,10,identity),true);
 assert.equal(touchesMappedObstacle([[0,0],[100,0]],data,6,identity),false);
});
