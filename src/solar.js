import SunCalc from 'suncalc';
import { bearing, circle, convex, destination, distance, featureCollection, point, lineString, along, length } from '@turf/turf';

const RAD = Math.PI / 180;
export function parseIndiaTime(date, hours = 0, minutes = 0) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Choose a valid date.');
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  if (day.getUTCFullYear() !== y || day.getUTCMonth() !== m - 1 || day.getUTCDate() !== d || !Number.isInteger(hours) || hours < 0 || hours > 23 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) throw new Error('Choose a valid date and time.');
  return new Date(Date.UTC(y, m - 1, d, hours, minutes) - 330 * 60000);
}
export function sunPosition(location, time) {
  const { altitude, azimuth } = SunCalc.getPosition(time, location[1], location[0]);
  return { altitude: altitude / RAD, bearing: ((azimuth / RAD + 180) % 360 + 360) % 360 };
}
export function isBlocked(location, height, obstacles, sun) {
  if (sun.altitude <= 0) return false;
  return obstacles.some(o => {
    if (o.height <= height) return false;
    const observer = point(location), target = point(o.location);
    const meters = distance(observer, target, { units: 'kilometers' }) * 1000;
    const angle = (bearing(observer, target) - sun.bearing) * RAD;
    const alongRay = meters * Math.cos(angle), lateral = Math.abs(meters * Math.sin(angle));
    if (lateral > o.radius) return false;
    const halfChord = Math.sqrt(Math.max(0, o.radius ** 2 - lateral ** 2));
    if (alongRay + halfChord < 0) return false;
    const near = Math.max(0, alongRay - halfChord);
    return near * Math.tan(sun.altitude * RAD) < o.height - height;
  });
}
export function sunlightDay(location, floor, direction, obstacles, date) {
  if (!Number.isInteger(floor) || floor < 1 || floor > 100) throw new Error('Choose a floor from 1 to 100.');
  if (!Number.isFinite(direction)) throw new Error('Choose a window direction.');
  const height = (floor - 1) * 3 + 1.5;
  const start = parseIndiaTime(date); const samples = [];
  for (let i = 0; i < 144; i++) {
    const sun = sunPosition(location, new Date(start.getTime() + (i * 10 + 5) * 60000));
    const delta = Math.abs(((sun.bearing - direction + 540) % 360) - 180);
    let status = 'night';
    if (sun.altitude > 0) status = delta >= 90 ? 'away' : isBlocked(location, height, obstacles, sun) ? 'blocked' : 'direct';
    samples.push(status);
  }
  return { samples, hours: samples.filter(x => x === 'direct').length / 6, height };
}
export function groundShadow(obstacle, sun) {
  if (sun.altitude <= 1 || sun.altitude >= 90) return null;
  const shadowLength = (obstacle.height / Math.tan(sun.altitude * RAD)) / 1000;
  if (!Number.isFinite(shadowLength) || shadowLength > 3) return null;
  const base = circle(obstacle.location, obstacle.radius / 1000, { units: 'kilometers', steps: 24 });
  const moved = base.geometry.coordinates[0].map(coord => destination(point(coord), shadowLength, sun.bearing + 180, { units: 'kilometers' }));
  const points = base.geometry.coordinates[0].map(coord => point(coord));
  return convex(featureCollection([...points, ...moved]));
}
export function shadeAlongRoute(coordinates, obstacles, time) {
  if (coordinates.length < 2) throw new Error('Add at least two route points.');
  if (!obstacles.length) throw new Error('Add at least one nearby obstacle to model shade.');
  const line = lineString(coordinates); const km = length(line, { units: 'kilometers' });
  if (km <= 0.001 || km > 20) throw new Error('Choose a walking route between 1 metre and 20 km.');
  const sun = sunPosition(coordinates[0], time);
  if (sun.altitude <= 1) throw new Error('Choose a time when the sun is more than 1° above the horizon.');
  const steps = Math.ceil(km / 0.02), segments = []; let shaded = 0;
  for (let i = 0; i < steps; i++) {
    const a = km * i / steps, b = km * (i + 1) / steps;
    const mid = along(line, (a + b) / 2, { units: 'kilometers' }).geometry.coordinates;
    const blocked = isBlocked(mid, 0, obstacles, sunPosition(mid, time));
    if (blocked) shaded++;
    segments.push({ coordinates: [along(line, a, { units: 'kilometers' }).geometry.coordinates, along(line, b, { units: 'kilometers' }).geometry.coordinates], blocked });
  }
  return { km, shadeKm: km * shaded / steps, segments, sun };
}
