import test from 'node:test';
import assert from 'node:assert/strict';
import { groupRuns, routeMarkers } from '../src/roadMarkers.js';
test('group nearby runs without counting their gaps as steep length', () => {
  assert.deepEqual(groupRuns([[0,100],[599,700],[1200,1300]]), [{start:0,end:700,length:201,parts:2,sections:[[0,100],[599,700]]},{start:1200,end:1300,length:100,parts:1,sections:[[1200,1300]]}]);
});
test('prioritise crossings and cap map markers while retaining the rest', () => {
  const plan={geometry:{coordinates:[[75,12],[75.1,12]]},length_km:10.85,crossings:[{name:'Netravati',distance_m:100,coordinates:[75,12],label:'check'}],markers:[],steep_runs:Array.from({length:10},(_,i)=>[i*1000,i*1000+200]),low_runs:[]};
  const items=routeMarkers(plan);assert.equal(items[0].name,'Netravati');assert.equal(items.filter(m=>m.mapVisible).length,8);assert.equal(items.length,11);
});
test('groups nearby recorded flood sections and preserves dates', () => {
  const plan={geometry:{coordinates:[[75,12],[75.1,12]]},length_km:10.85,crossings:[],steep_runs:[],low_runs:[],flood_runs:[[100,200],[300,400]],markers:[{label:'Flooding recorded',distance_m:150,dates:['2019']},{label:'Flooding recorded',distance_m:350,dates:['2024']}]};
  const items=routeMarkers(plan);assert.equal(items.length,1);assert.equal(items[0].parts,2);assert.match(items[0].text,/2019, 2024/);
});
