import { nearestPointOnLine, point, distance, booleanPointInPolygon, polygon } from '@turf/turf';
import { isBlocked } from './solar.js';

export let PILOT_POLYGON = [[74.85683284300868,12.856443739774761],[74.85681745285349,12.883572074846985],[74.82916567091434,12.883555499170585],[74.82918403322353,12.8564272001564],[74.85683284300868,12.856443739774761]];
export let PILOT_BOUNDS = [74.82916567091434,12.8564272001564,74.85683284300868,12.883572074846985];
let pilotPolygon = polygon([PILOT_POLYGON]);
export function setPilotPolygon(coordinates) {
  pilotPolygon = polygon([coordinates]);
  PILOT_POLYGON = coordinates;
  PILOT_BOUNDS = [Math.min(...coordinates.map(p=>p[0])),Math.min(...coordinates.map(p=>p[1])),Math.max(...coordinates.map(p=>p[0])),Math.max(...coordinates.map(p=>p[1]))];
}
export const MAX_SNAP_METRES = 100;

export function inPilot([lng, lat]) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;
  if (booleanPointInPolygon(point([lng,lat]),pilotPolygon)) return true;
  return PILOT_POLYGON.slice(1).some(([x2,y2],i) => {
    const [x1,y1] = PILOT_POLYGON[i], dx=x2-x1, dy=y2-y1;
    const t=Math.max(0,Math.min(1,((lng-x1)*dx+(lat-y1)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(lng-x1-t*dx,lat-y1-t*dy) < 1e-9;
  });
}

export function snapToWalkingNetwork(coordinates, network) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2 || !inPilot(coordinates)) throw new Error('Not available here yet. Choose a point inside the pilot area.');
  if (!network || !Array.isArray(network.features) || !network.features.length) throw new Error('The walking network is unavailable.');
  let closest = null;
  for (const segment of network.features) {
    if (segment.geometry?.type !== 'LineString' || !isWalkableSegment(segment)) continue;
    const snapped = nearestPointOnLine(segment, point(coordinates), { units: 'kilometers' });
    const metres = snapped.properties.dist * 1000;
    if (Number.isFinite(metres) && (!closest || metres < closest.distanceMetres)) {
      closest = { coordinates: snapped.geometry.coordinates, distanceMetres: metres, wayId: segment.properties.way_id, segment: segment.properties.segment, component: segment.properties.component, from: segment.properties.from, to: segment.properties.to, locationKm: snapped.properties.location };
    }
  }
  if (!closest) throw new Error('No walkable street was found in the pilot area.');
  if (closest.distanceMetres > MAX_SNAP_METRES) throw new Error(`Nearest mapped walkable street is ${Math.ceil(closest.distanceMetres)} m away. Choose a point within 100 m.`);
  if (!inPilot(closest.coordinates)) throw new Error('Not available here yet. Choose a point inside the pilot area.');
  return closest;
}

const FOOT_ALLOWED = new Set(['yes', 'designated', 'permissive', 'official']);
const FOOT_DENIED = new Set(['no', 'private', 'use_sidepath', 'customers', 'delivery']);
const ACCESS_DENIED = new Set(['no', 'private', 'customers', 'delivery', 'permit', 'destination', 'agricultural', 'forestry']);
const WALKABLE = new Set(['footway', 'pedestrian', 'path', 'steps', 'living_street', 'residential', 'unclassified', 'service', 'track', 'road', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'trunk', 'trunk_link', 'bridleway', 'cycleway']);
export function isWalkableSegment(segment) {
  const tags = segment.properties || {};
  const highway = String(tags.highway || '').toLowerCase();
  const foot = String(tags.foot || '').trim().toLowerCase();
  const access = String(tags.access || '').trim().toLowerCase();
  if (!WALKABLE.has(highway) || tags['foot:conditional'] || tags['access:conditional']) return false;
  if (foot && (FOOT_DENIED.has(foot) || !FOOT_ALLOWED.has(foot))) return false;
  if (ACCESS_DENIED.has(access) && !FOOT_ALLOWED.has(foot)) return false;
  if (['cycleway','bridleway'].includes(highway) && !FOOT_ALLOWED.has(foot)) return false;
  return true;
}

/** Re-evaluate the same walk at another precomputed hour, without rerouting. */
export function rescoreWalkingRoute(route, network, shadeData, hour, corrections = []) {
  const slot = shadeData?.hours?.indexOf(hour) ?? -1;
  const sun = shadeData?.sun?.find(item => item.hour === hour);
  if (slot < 0 || !sun) throw new Error('Shade data is unavailable for that hour.');
  const features = new Map(network.features.map(feature => [`${feature.properties.way_id}:${feature.properties.segment}`, feature]));
  const edges = route.edges.map(edge => {
    const feature = features.get(edge.segmentId), masks = shadeData.segments[edge.segmentId];
    if (!feature || !masks?.length) throw new Error('Shade data is missing for the selected walk.');
    const length = distance(point(feature.geometry.coordinates[0]), point(feature.geometry.coordinates[1]), {units:'kilometers'});
    const parts = edge.parts.map(part => {
      const mid = [(part.coordinates[0][0]+part.coordinates[1][0])/2,(part.coordinates[0][1]+part.coordinates[1][1])/2];
      const location = nearestPointOnLine(feature, point(mid), {units:'kilometers'}).properties.location;
      const index = Math.max(0, Math.min(masks.length-1, Math.floor(location / length * masks.length)));
      const [start,end] = feature.geometry.coordinates, fraction = (index+.5)/masks.length;
      const sample = [start[0]+(end[0]-start[0])*fraction,start[1]+(end[1]-start[1])*fraction];
      const shaded = Boolean(masks[index] & (1 << slot)) || (corrections.length > 0 && isBlocked(sample,0,corrections,sun));
      return {...part, shaded};
    });
    const sunnyMetres = parts.reduce((sum,part)=>sum+(part.shaded?0:part.metres),0);
    return {...edge, parts, sunnyMetres, cost:edge.metres+sunnyMetres};
  });
  return {...route, edges, sunnyMetres:edges.reduce((sum,edge)=>sum+edge.sunnyMetres,0), cost:edges.reduce((sum,edge)=>sum+edge.cost,0)};
}

class MinHeap {
  constructor() { this.items = []; }
  push(item) { const a = this.items; a.push(item); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].distance <= item.distance) break; a[i] = a[p]; i = p; } a[i] = item; }
  pop() { const a = this.items, root = a[0], last = a.pop(); if (a.length) { let i = 0; while (true) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].distance < a[c].distance) c++; if (a[c].distance >= last.distance) break; a[i] = a[c]; i = c; } a[i] = last; } return root; }
  get length() { return this.items.length; }
}

/** Compute a shortest walk on permitted OSM segments. Distances exclude the off-network snap connectors. */
export function shortestWalkingRoute(network, start, end, options = {}) {
  if (!network?.features?.length || !start || !end) throw new Error('Choose both a start and a destination.');
  const { shadeData = null, hour = null, mode = 'shortest', corrections = [] } = options;
  if (mode === 'shadiest' && !shadeData) throw new Error('Shade data is unavailable.');
  const slot = shadeData ? shadeData.hours.indexOf(hour) : -1;
  if (shadeData && slot < 0) throw new Error('Choose an available hour.');
  const sun = shadeData ? shadeData.sun.find(s => s.hour === hour) : null;
  if (shadeData && !sun) throw new Error('Solar data is unavailable for that hour.');
  const adjacency = new Map();
  const addEdge = (from, to, metres, coordinates, segmentId, parts) => {
    if (!adjacency.has(from)) adjacency.set(from, []);
    const sunnyMetres = parts.reduce((sum, part) => sum + (part.shaded ? 0 : part.metres), 0);
    adjacency.get(from).push({ to, metres, coordinates, segmentId, parts, sunnyMetres, cost: mode === 'shadiest' ? metres + sunnyMetres : metres });
  };
  let foundA = false, foundB = false;
  for (const feature of network.features) {
    if (!isWalkableSegment(feature) || feature.geometry?.type !== 'LineString' || feature.geometry.coordinates.length !== 2) continue;
    const { from, to, way_id, segment } = feature.properties;
    if (!from || !to) continue;
    const coords = feature.geometry.coordinates, total = distance(point(coords[0]), point(coords[1]), { units: 'kilometers' }) * 1000;
    if (!Number.isFinite(total) || total === 0) continue;
    const onSegment = snap => String(snap.wayId) === String(way_id) && snap.segment === segment && snap.from === from && snap.to === to;
    const splits = [{ id: from, fraction: 0, coordinates: coords[0] }, { id: to, fraction: 1, coordinates: coords[1] }];
    for (const [id, snap] of [['@A',start], ['@B',end]]) {
      if (!onSegment(snap)) continue;
      const snapped = nearestPointOnLine(feature, point(snap.coordinates), { units: 'kilometers' });
      if (snapped.properties.dist * 1000 > 0.05) continue;
      const fraction = Math.max(0, Math.min(1, snapped.properties.location * 1000 / total));
      splits.push({id, fraction, coordinates: snapped.geometry.coordinates});
      if (id === '@A') foundA = true; else foundB = true;
    }
    splits.sort((a,b) => a.fraction - b.fraction);
    const oneWay = String(feature.properties['oneway:foot'] || '').toLowerCase();
    const forward = oneWay !== '-1', reverse = !['yes','true','1'].includes(oneWay);
    for (let i = 1; i < splits.length; i++) {
      const a = splits[i-1], b = splits[i], metres = total * (b.fraction - a.fraction), segmentId = `${way_id}:${segment}`;
      const masks = shadeData?.segments?.[segmentId];
      if (shadeData && (!Array.isArray(masks) || !masks.length)) throw new Error(`Shade data is missing for segment ${segmentId}.`);
      const parts = [];
      if (!shadeData) parts.push({coordinates:[a.coordinates,b.coordinates],metres,shaded:false});
      else {
        const interpolate = f => [coords[0][0] + (coords[1][0]-coords[0][0])*f, coords[0][1] + (coords[1][1]-coords[0][1])*f];
        const first = Math.min(masks.length-1, Math.floor(a.fraction*masks.length));
        const last = Math.min(masks.length-1, Math.ceil(b.fraction*masks.length)-1);
        for (let index=first; index<=last; index++) {
          const left=Math.max(a.fraction,index/masks.length), right=Math.min(b.fraction,(index+1)/masks.length);
          if (right <= left) continue;
          let shaded = (masks[index] & (1 << slot)) !== 0;
          if (!shaded && corrections.length) {
            const mid=interpolate((index+.5)/masks.length);
            const nearby=corrections.filter(o => {
              const range=o.radius + o.height/Math.tan(sun.altitude*Math.PI/180);
              const latRange=range/110000, lonRange=range/(110000*Math.max(.05,Math.cos(mid[1]*Math.PI/180)));
              return Math.abs(o.location[0]-mid[0]) <= lonRange && Math.abs(o.location[1]-mid[1]) <= latRange;
            });
            if (nearby.length) shaded=isBlocked(mid,0,nearby,sun);
          }
          parts.push({coordinates:[interpolate(left),interpolate(right)],metres:total*(right-left),shaded});
        }
      }
      const reversed = [...parts].reverse().map(part => ({...part,coordinates:[part.coordinates[1],part.coordinates[0]]}));
      if (forward || metres < 1e-6) addEdge(a.id,b.id,metres,[a.coordinates,b.coordinates],segmentId,parts);
      if (reverse || metres < 1e-6) addEdge(b.id,a.id,metres,[b.coordinates,a.coordinates],segmentId,reversed);
    }
  }
  if (!foundA || !foundB) throw new Error('The selected streets are no longer available. Select both points again.');
  const heap = new MinHeap(), distances = new Map([['@A',0]]), previous = new Map();
  heap.push({ id:'@A', distance:0 });
  while (heap.length) {
    const current = heap.pop();
    if (current.distance !== distances.get(current.id)) continue;
    if (current.id === '@B') break;
    for (const edge of adjacency.get(current.id) || []) {
      const candidate = current.distance + edge.cost;
      if (candidate < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to,candidate); previous.set(edge.to,{from:current.id,...edge}); heap.push({id:edge.to,distance:candidate});
      }
    }
  }
  if (!distances.has('@B')) return null;
  const edges = []; let current = '@B';
  while (current !== '@A') { const edge = previous.get(current); if (!edge) return null; edges.push(edge); current = edge.from; }
  edges.reverse();
  return { cost: distances.get('@B'), metres: edges.reduce((sum,edge)=>sum+edge.metres,0), sunnyMetres: shadeData ? edges.reduce((sum,edge)=>sum+edge.sunnyMetres,0) : null, edges, coordinates: edges.length ? [edges[0].coordinates[0], ...edges.map(edge => edge.coordinates[1])] : [start.coordinates,end.coordinates] };
}
