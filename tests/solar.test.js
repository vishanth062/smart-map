import test from 'node:test';
import assert from 'node:assert/strict';
import { destination, point, booleanPointInPolygon } from '@turf/turf';
import { parseIndiaTime, sunPosition, isBlocked, sunlightDay, shadeAlongRoute, groundShadow } from '../src/solar.js';
const home = [77.5946, 12.9716];
test('India local time and solar position have the expected orientation', () => {
 const time = parseIndiaTime('2026-12-21', 12, 0);
 assert.equal(time.toISOString(), '2026-12-21T06:30:00.000Z');
 const sun = sunPosition(home,time);
 assert.ok(sun.altitude > 40 && sun.altitude < 65);
 assert.ok(sun.bearing > 140 && sun.bearing < 220);
 assert.throws(() => parseIndiaTime('2026-02-30'), /valid date/);
});
test('a taller obstacle toward the sun blocks a window, a shorter obstacle does not', () => {
 const sun = {bearing:180,altitude:45};
 const south = destination(point(home),0.01,180).geometry.coordinates;
 assert.equal(isBlocked(home,1.5,[{location:south,height:20,radius:3}],sun),true);
 assert.equal(isBlocked(home,1.5,[{location:south,height:2,radius:3}],sun),false);
 const north = destination(point(home),0.01,0).geometry.coordinates;
 assert.equal(isBlocked(home,1.5,[{location:north,height:20,radius:3}],sun),false);
});
test('sunlight samples the complete IST day and faces affect results', () => {
 const south = sunlightDay(home,1,180,[],'2026-12-21');
 const north = sunlightDay(home,1,0,[],'2026-12-21');
 assert.equal(south.samples.length,144);
 assert.ok(south.hours > north.hours);
 assert.ok(south.hours < 13);
 assert.throws(() => sunlightDay(home,0,0,[],'2026-12-21'), /floor/i);
});
test('shade requires obstacles and reports a bounded length', () => {
 const target = destination(point(home),0.1,90).geometry.coordinates;
 const time = parseIndiaTime('2026-12-21',12);
 assert.throws(() => shadeAlongRoute([home,target],[],time), /obstacle/);
 const sun = sunPosition(home,time);
 const obstacle = {location:destination(point(home),0.01,sun.bearing).geometry.coordinates,height:30,radius:20};
 const result = shadeAlongRoute([home,target],[obstacle],time);
 assert.ok(result.shadeKm > 0 && result.shadeKm <= result.km);
 assert.ok(groundShadow(obstacle,sun));
});

test('modelled ground shadows extend away from the sun', () => {
 const sun = {bearing:180, altitude:45};
 const obstacle = {location:home,height:20,radius:3};
 const shadow = groundShadow(obstacle,sun);
 const behind = destination(point(home),0.01,0);
 const inFront = destination(point(home),0.01,180);
 assert.equal(booleanPointInPolygon(behind,shadow),true);
 assert.equal(booleanPointInPolygon(inFront,shadow),false);
});
test('15 April morning shadows point west and evening shadows point east', () => {
 const location=[74.8434,12.8721], obstacle={location,height:20,radius:3};
 const morning=sunPosition(location,parseIndiaTime('2027-04-15',8));
 const evening=sunPosition(location,parseIndiaTime('2027-04-15',17));
 const west=destination(point(location),.01,270), east=destination(point(location),.01,90);
 assert.ok(morning.bearing < 180 && evening.bearing > 180);
 assert.equal(booleanPointInPolygon(west,groundShadow(obstacle,morning)),true);
 assert.equal(booleanPointInPolygon(east,groundShadow(obstacle,morning)),false);
 assert.equal(booleanPointInPolygon(east,groundShadow(obstacle,evening)),true);
 assert.equal(booleanPointInPolygon(west,groundShadow(obstacle,evening)),false);
});
