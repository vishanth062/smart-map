import { area, buffer, difference, featureCollection, length, lineString } from '@turf/turf';

export function calculateCorridor(points, width, district) {
  if (!Array.isArray(points) || points.length < 2) throw new Error('Add at least two points to your route.');
  if (!points.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) throw new Error('The route contains invalid coordinates.');
  if (!Number.isFinite(width) || width < 2 || width > 200) throw new Error('Enter a road width between 2 and 200 metres.');
  const line = lineString(points);
  const km = length(line, { units: 'kilometers' });
  if (km < 0.001) throw new Error('The route must be at least one metre long.');
  if (km > 20) throw new Error('The route must be 20 km or shorter.');
  const corridor = buffer(line, width / 2, { units: 'meters', steps: 8 });
  if (!corridor) throw new Error('Could not calculate the corridor for this route.');
  if (district) {
    const outside = difference(featureCollection([corridor, district]));
    if (outside && area(outside) > 1) throw new Error('Keep the whole corridor inside the available area.');
  }
  const hectares = area(corridor) / 10000;
  return { km, hectares, acres: hectares * 2.4710538147, corridor };
}
