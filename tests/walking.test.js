import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lineString, featureCollection, destination, point, nearestPointOnLine } from '@turf/turf';
import { inPilot, rescoreWalkingRoute, snapToWalkingNetwork, shortestWalkingRoute } from '../src/walking.js';
const street = lineString([[74.84,12.87],[74.85,12.87]], {way_id:'1',segment:0,from:'n1',to:'n2',highway:'residential'});
const network = featureCollection([street]);
test('the expanded pilot uses the projected square, including its edges', () => {
 assert.ok(inPilot([74.843,12.870]));
 assert.ok(inPilot([74.85682926206914,12.862755887153133]));
 assert.equal(inPilot([74.8568328,12.88357]),false);
 assert.equal(inPilot([74.858,12.870]),false);
});
test('snaps to an actual walkable segment and reports distance', () => {
 const result = snapToWalkingNetwork([74.845,12.8703],network);
 assert.ok(result.distanceMetres > 30 && result.distanceMetres < 36);
 assert.ok(Math.abs(result.coordinates[1] - 12.87) < 0.000001);
 assert.equal(result.wayId,'1');
});
test('refuses distant, outside and missing network selections', () => {
 assert.throws(() => snapToWalkingNetwork([74.845,12.872],network), /within 100 m/);
 assert.throws(() => snapToWalkingNetwork([75,12.87],network), /Not available here yet/);
 assert.throws(() => snapToWalkingNetwork([74.845,12.87],featureCollection([])), /unavailable/);
});
test('the bundled pilot contains no motorway or prohibited foot access', () => {
 const data = JSON.parse(readFileSync('public/pilot/mangaluru-walk.geojson','utf8'));
 assert.ok(data.features.length > 100);
 for (const f of data.features) {
  assert.ok(Number.isInteger(f.properties.component));
  assert.ok(f.properties.from && f.properties.to);
  assert.notEqual(f.properties.highway,'motorway');
  assert.notEqual(f.properties.highway,'motorway_link');
  assert.notEqual(f.properties.foot,'no');
  if (['no','private'].includes(f.properties.access)) assert.ok(['yes','designated','permissive','official'].includes(f.properties.foot));
  for (const coordinate of f.geometry.coordinates) assert.ok(inPilot(coordinate), `outside pilot: ${coordinate}`);
 }
});

test('enforces the 100 metre snap limit', () => {
 const origin = point([74.845,12.87]);
 const close = destination(origin,0.099,0,{units:'kilometers'}).geometry.coordinates;
 const far = destination(origin,0.101,0,{units:'kilometers'}).geometry.coordinates;
 assert.ok(snapToWalkingNetwork(close,network).distanceMetres < 100);
 assert.throws(() => snapToWalkingNetwork(far,network),/within 100 m/);
});

function segment(a,b,id,from,to,tags={}) {
 return lineString([a,b],{way_id:id,segment:0,from,to,highway:'residential',...tags});
}
test('Dijkstra follows the shortest connected network route and excludes private paths', () => {
 const a=[74.840,12.870], b=[74.842,12.870], c=[74.842,12.872], d=[74.840,12.872];
 const segments=featureCollection([
  segment(a,b,'ab','a','b'),segment(b,c,'bc','b','c'),segment(a,d,'ad','a','d'),segment(d,c,'dc','d','c'),
  segment(a,c,'private','a','c',{access:'private'}),segment(a,c,'motorway','a','c',{highway:'motorway'})
 ]);
 const first=snapToWalkingNetwork(a,segments), last=snapToWalkingNetwork(c,segments);
 const route=shortestWalkingRoute(segments,first,last);
 assert.ok(route && route.metres>400);
 assert.ok(route.edges.every(edge => !edge.segmentId.startsWith('private:') && !edge.segmentId.startsWith('motorway:')));
 for (const edge of route.edges) {
  const source=segments.features.find(f=>`${f.properties.way_id}:${f.properties.segment}`===edge.segmentId);
  assert.ok(source);
  for (const coordinate of edge.coordinates) assert.ok(nearestPointOnLine(source,point(coordinate)).properties.dist < 1e-6);
 }
});
test('snaps on the same segment route directly along the segment', () => {
 const a=snapToWalkingNetwork([74.842,12.87],network), b=snapToWalkingNetwork([74.848,12.87],network);
 const route=shortestWalkingRoute(network,a,b);
 assert.ok(route.metres > 600 && route.metres < 700);
 assert.ok(route.edges.every(e=>e.segmentId==='1:0'));
});
test('one-way foot restrictions and disconnected components do not produce a straight-line fallback', () => {
 const one=segment([74.84,12.87],[74.85,12.87],'one','a','b',{'oneway:foot':'yes'});
 const solo=featureCollection([one]);
 const west=snapToWalkingNetwork([74.841,12.87],solo), east=snapToWalkingNetwork([74.849,12.87],solo);
 assert.ok(shortestWalkingRoute(solo,west,east));
 assert.equal(shortestWalkingRoute(solo,east,west),null);
 const separate=featureCollection([one,segment([74.84,12.872],[74.85,12.872],'two','c','d')]);
 const north=snapToWalkingNetwork([74.841,12.872],separate);
 assert.equal(shortestWalkingRoute(separate,west,north),null);
});

test('the pilot route remains on eligible network edges', () => {
 const data = JSON.parse(readFileSync('public/pilot/mangaluru-walk.geojson','utf8'));
 const a=snapToWalkingNetwork([74.8435,12.8721],data), b=snapToWalkingNetwork([74.846,12.875],data);
 const result=shortestWalkingRoute(data,a,b);
 assert.ok(result && result.edges.length>1);
 const byId=new Map(data.features.map(f=>[`${f.properties.way_id}:${f.properties.segment}`, f]));
 for(const edge of result.edges){
  const source=byId.get(edge.segmentId); assert.ok(source);
  assert.ok(!['private','no'].includes(source.properties.access) || ['yes','designated','permissive','official'].includes(source.properties.foot));
  assert.notEqual(source.properties.foot,'no');
  for(const coordinate of edge.coordinates) assert.ok(nearestPointOnLine(source,point(coordinate)).properties.dist < 1e-6);
 }
});
test('shade-weighted routing picks the lower shaded-plus-double-sunny cost', () => {
 const a=[74.84,12.87], b=[74.841,12.87], c=[74.842,12.87], d=[74.841,12.8705];
 const n=featureCollection([segment(a,b,'ab','a','b'),segment(b,c,'bc','b','c'),segment(a,d,'ad','a','d'),segment(d,c,'dc','d','c')]);
 const start=snapToWalkingNetwork(a,n), end=snapToWalkingNetwork(c,n);
 const shade={hours:[9],sun:[{hour:9,bearing:90,altitude:40}],segments:{'ab:0':[0], 'bc:0':[0], 'ad:0':[1], 'dc:0':[1]}};
 const shortest=shortestWalkingRoute(n,start,end,{shadeData:shade,hour:9});
 const shadiest=shortestWalkingRoute(n,start,end,{shadeData:shade,hour:9,mode:'shadiest'});
 assert.ok(shadiest.metres > shortest.metres);
 assert.ok(shadiest.sunnyMetres < 0.01);
 assert.ok(shortest.sunnyMetres > 200);
 assert.ok(shadiest.cost < shortest.metres + shortest.sunnyMetres);
 for(const edge of shadiest.edges) assert.ok(edge.parts.every(part=>part.shaded));
 assert.throws(()=>shortestWalkingRoute(n,start,end,{shadeData:{...shade,segments:{}},hour:9}),/Shade data is missing/);
});
test('hourly shade is saved for every network segment and only uses twelve bits', () => {
 const data=JSON.parse(readFileSync('public/pilot/mangaluru-walk.geojson','utf8'));
 const shade=JSON.parse(readFileSync('public/pilot/mangaluru-shade.json','utf8'));
 assert.deepEqual(shade.hours,[7,8,9,10,11,12,13,14,15,16,17,18]);
 for (const f of data.features) {
  const key=`${f.properties.way_id}:${f.properties.segment}`;
  assert.ok(shade.segments[key]?.length > 0, key);
  for(const mask of shade.segments[key]) assert.ok(Number.isInteger(mask) && mask>=0 && mask<4096);
  assert.equal(shade.shaded_share[key].length,12);
  shade.shaded_share[key].forEach((share,bit) => {
   const expected=shade.segments[key].filter(mask => mask & (1 << bit)).length / shade.segments[key].length;
   assert.ok(Math.abs(share-expected)<1e-6);
  });
 }
});
test('the same selected walk is rescored consistently at each hour', () => {
 const data=JSON.parse(readFileSync('public/pilot/mangaluru-walk.geojson','utf8'));
 const shade=JSON.parse(readFileSync('public/pilot/mangaluru-shade.json','utf8'));
 const a=snapToWalkingNetwork([74.8435,12.8721],data), b=snapToWalkingNetwork([74.846,12.875],data);
 const initial=shortestWalkingRoute(data,a,b,{shadeData:shade,hour:9});
 for(const hour of [7,9,13,16,18]) {
  const updated=rescoreWalkingRoute(initial,data,shade,hour);
  const expected=shortestWalkingRoute(data,a,b,{shadeData:shade,hour});
  assert.deepEqual(updated.coordinates,initial.coordinates);
  assert.ok(Math.abs(updated.sunnyMetres-expected.sunnyMetres)<1e-5);
 }
});
test('optional obstacle corrections only add modelled shade', () => {
 const a=[74.84,12.87],b=[74.842,12.87];
 const n=featureCollection([segment(a,b,'single','a','b')]);
 const start=snapToWalkingNetwork(a,n),end=snapToWalkingNetwork(b,n);
 const shade={hours:[9],sun:[{hour:9,bearing:90,altitude:45}],segments:{'single:0':[0,0,0,0]}};
 const before=shortestWalkingRoute(n,start,end,{shadeData:shade,hour:9});
 const after=shortestWalkingRoute(n,start,end,{shadeData:shade,hour:9,corrections:[{location:[74.8405,12.87],height:30,radius:20}]});
 assert.ok(after.sunnyMetres < before.sunnyMetres);
 assert.ok(after.sunnyMetres >= 0);
});
test('hourly shadiest routes stay on the permitted pilot network and use the stated cost', () => {
 const networkData=JSON.parse(readFileSync('public/pilot/mangaluru-walk.geojson','utf8'));
 const shade=JSON.parse(readFileSync('public/pilot/mangaluru-shade.json','utf8'));
 const a=snapToWalkingNetwork([74.8435,12.8721],networkData),b=snapToWalkingNetwork([74.846,12.875],networkData);
 const byId=new Map(networkData.features.map(f=>[`${f.properties.way_id}:${f.properties.segment}`,f]));
 for(const hour of [9,13,16]) {
  const route=shortestWalkingRoute(networkData,a,b,{shadeData:shade,hour,mode:'shadiest'});
  assert.ok(route && route.edges.length);
  assert.ok(Math.abs(route.cost-(route.metres+route.sunnyMetres))<1e-6);
  assert.ok(route.sunnyMetres>=0 && route.sunnyMetres<=route.metres+1e-6);
  for(const edge of route.edges) {
   const f=byId.get(edge.segmentId); assert.ok(f);
   assert.notEqual(f.properties.foot,'no');
   if(['private','no'].includes(f.properties.access)) assert.ok(['yes','designated','permissive','official'].includes(f.properties.foot));
   for(const part of edge.parts) for(const coord of part.coordinates) assert.ok(nearestPointOnLine(f,point(coord)).properties.dist<1e-6);
  }
 }
});
