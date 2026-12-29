import test from 'node:test';
import assert from 'node:assert/strict';
import { polygon } from '@turf/turf';
import { calculateCorridor } from '../src/calculations.js';
const district = polygon([[[76,12],[77,12],[77,13],[76,13],[76,12]]]);
const points = [[76.5,12.5],[76.51,12.5]];
test('calculates corridor using drawn geometry', () => {
 const result = calculateCorridor(points,20,district);
 assert.ok(result.km > 1 && result.km < 1.2);
 assert.ok(result.hectares > 2 && result.hectares < 2.3);
 assert.ok(Math.abs(result.acres - result.hectares * 2.4710538147) < 0.00001);
});
test('rejects invalid inputs and out of coverage corridors', () => {
 assert.throws(() => calculateCorridor([points[0]],20,district), /two points/);
 assert.throws(() => calculateCorridor(points,0,district), /between 2 and 200/);
 assert.throws(() => calculateCorridor([[76.5,12.5],[76.9,12.5]],20,district), /20 km/);
 assert.throws(() => calculateCorridor([[76.99999,12.5],[76.99999,12.51]],20,district), /whole corridor/);
 assert.throws(() => calculateCorridor([points[0],points[0]],20,district), /one metre/);
});

test('corridor calculations are available beyond the original pilot district', () => {
 const result = calculateCorridor([[77.59,12.97],[77.60,12.97]],20);
 assert.ok(result.hectares > 0);
});
