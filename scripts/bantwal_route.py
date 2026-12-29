#!/usr/bin/env python3
"""Experimental 60 m least-cost route and transparent data-limited comparisons."""
import argparse
import heapq
import json
import math
from pathlib import Path
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import Affine
from pyproj import Transformer
from shapely.geometry import shape, LineString, Point, mapping
from shapely.ops import transform, unary_union
from shapely.strtree import STRtree

BASE = Path('public/bantwal-vittal')
RAW = Path('data/raw/bantwal-vittal')
START, END = (75.03, 12.89), (75.10, 12.77)
PROJECT = Transformer.from_crs(4326, 32643, always_xy=True).transform
UNPROJECT = Transformer.from_crs(32643, 4326, always_xy=True).transform

def features(name):
    return json.loads((BASE / f'{name}.geojson').read_text())['features']

def raster_layer(fs, affine, shape_, buffer_degrees=0):
    geoms = []
    for f in fs:
        g = shape(f['geometry'])
        if buffer_degrees: g = g.buffer(buffer_degrees)
        if not g.is_empty: geoms.append((g, 1))
    return rasterize(geoms, out_shape=shape_, transform=affine, fill=0, dtype='uint8', all_touched=True) if geoms else np.zeros(shape_, dtype='uint8')

def find_path(grid, weights, flood, water, roads, buildings, waterways):
    rows, cols = grid['rows'], grid['cols']
    t = Affine(*grid['transform'])
    h = np.array(grid['heights']).reshape(rows,cols)
    valid = np.array(grid['valid'],dtype=bool).reshape(rows,cols)
    land = np.array(grid['land']).reshape(rows,cols)
    def cell(p):
        col, row = (~t) * p
        return min(rows-1,max(0,int(row))),min(cols-1,max(0,int(col)))
    start, end = cell(START), cell(END)
    water_tree = STRtree([shape(f["geometry"]) for f in waterways])
    crossings_cache = {}
    if not valid[start] or not valid[end]: raise ValueError('An endpoint has no valid elevation')
    distances = np.full((rows,cols),np.inf); distances[start] = 0
    prev = {}; queue = [(0., start)]
    while queue:
        cost, (r,c) = heapq.heappop(queue)
        if cost != distances[r,c]: continue
        if (r,c) == end: break
        for dr,dc in ((-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)):
            nr,nc = r+dr,c+dc
            if not (0<=nr<rows and 0<=nc<cols and valid[nr,nc]): continue
            # No diagonal shortcuts across missing elevation cells.
            if dr and dc and (not valid[r,nc] or not valid[nr,c]): continue
            dy = abs(t.e)*111320*dr; dx = t.a*111320*math.cos(math.radians(12.83))*dc
            distance = math.hypot(dx,dy)
            slope = abs(h[nr,nc]-h[r,c])/distance
            factor = 1 + weights['slope']*slope + weights['flood']*flood[nr,nc] + weights['off_road']*(not roads[nr,nc]) + weights['building']*buildings[nr,nc] + weights['water_land']*(land[nr,nc]==80)
            edge_key = tuple(sorted(((r,c),(nr,nc))))
            crossing = crossings_cache.get(edge_key)
            if crossing is None:
                crossing = False
                if water[r,c] or water[nr,nc]:
                    edge = LineString([t*(c+.5,r+.5),t*(nc+.5,nr+.5)])
                    crossing = len(water_tree.query(edge, predicate='intersects')) > 0
                crossings_cache[edge_key] = crossing
            step = distance*factor + weights['waterway']*crossing
            candidate = cost+step
            if candidate < distances[nr,nc]:
                distances[nr,nc]=candidate;prev[(nr,nc)]=(r,c);heapq.heappush(queue,(candidate,(nr,nc)))
    if not math.isfinite(distances[end]): raise ValueError('No route through valid terrain')
    cells=[end]
    while cells[-1]!=start: cells.append(prev[cells[-1]])
    cells.reverse()
    coords=[START]+[t*(c+.5,r+.5) for r,c in cells[1:-1]]+[END]
    return LineString(coords)

def intervals(flags, step, length):
    result=[]; start=None
    for i, flag in enumerate(flags+[False]):
        if flag and start is None: start=i*step
        elif not flag and start is not None:
            end=min(i*step,length);result.append((start,end));start=None
    return result

def sample_raster(src, coordinates):
    values = list(src.sample(coordinates, masked=True))
    return [None if np.ma.is_masked(v[0]) else float(v[0]) for v in values]

def analyze(line, waterways, flood_union):
    projected=transform(PROJECT,line); length=projected.length
    step=25.; count=math.ceil(length/step)
    chainages=[min(i*step,length) for i in range(count+1)]
    coords=[transform(UNPROJECT,projected.interpolate(d)).coords[0] for d in chainages]
    with rasterio.open(RAW/'dem-clip.tif') as src: heights=sample_raster(src,coords)
    with rasterio.open(RAW/'hand-clip.tif') as src: hands=sample_raster(src,coords)
    steep=[]
    for i in range(count):
        middle=(chainages[i]+chainages[i+1])/2
        left=max(0,min(count-6,round((middle-75)/step))); right=min(count,left+6)
        steep.append(heights[left] is not None and heights[right] is not None and chainages[right]>chainages[left] and abs(heights[right]-heights[left])/(chainages[right]-chainages[left])>.05)
    low=[hands[i] is not None and hands[i]<=5 for i in range(count)]
    low_runs=[run for run in intervals(low,step,length) if run[1]-run[0]>=150]
    steep_runs=intervals(steep,step,length)
    hits=[]
    for f in waterways:
        intersection=projected.intersection(transform(PROJECT,shape(f['geometry'])))
        if intersection.is_empty: continue
        points=[intersection] if intersection.geom_type=='Point' else [g for g in getattr(intersection,'geoms',[]) if g.geom_type=='Point']
        for p in points:
            width=f['properties'].get('width');hits.append((projected.project(p),p,width,f['properties']))
    hits.sort(key=lambda v:v[0]); groups=[]
    for hit in hits:
        if groups and hit[0]-groups[-1][-1][0]<=60:groups[-1].append(hit)
        else:groups.append([hit])
    crosses=[]
    for group in groups:
        d=sum(item[0] for item in group)/len(group);p=projected.interpolate(d)
        widths=[]
        for _,_,v,_ in group:
            try: widths.append(float(v))
            except (ValueError,TypeError): pass
        label=('Likely culvert' if max(widths)<=6 else 'Likely bridge') if widths and len(widths)==len(group) else 'Crossing, check on site'
        crosses.append({'distance_m':round(d), 'coordinates':list(transform(UNPROJECT,p).coords[0]), 'label':label, 'source':'OSM waterway', 'name': next((item[3].get('name') for item in group if item[3].get('name')), 'Unnamed waterway'), 'waterway': group[0][3].get('waterway', 'waterway'), 'osm_ids': sorted(set(item[3].get('osm_id') for item in group))})
    flood_projected=transform(PROJECT,flood_union)
    intersection=projected.intersection(flood_projected)
    def marker_at(d,label):return {'distance_m':round(d),'coordinates':list(transform(UNPROJECT,projected.interpolate(d)).coords[0]),'label':label}
    flags=[marker_at((a+b)/2,'Steep (>5% over 150 m)') for a,b in steep_runs]
    flags += [marker_at((a+b)/2,'Low-lying (HAND ≤ 5 m)') for a,b in low_runs]
    for segment in ([intersection] if intersection.geom_type=='LineString' else getattr(intersection,'geoms',[])):
        if segment.geom_type=='LineString' and segment.length>0:
            flags.append(marker_at(projected.project(segment.interpolate(.5,normalized=True)),'Flooding recorded'))
    flags += crosses
    flags.sort(key=lambda f:f['distance_m'])
    return {'length_km':round(length/1000,3),'flooded_km':round(intersection.length/1000,3),'steep_km':round(sum(b-a for a,b in steep_runs)/1000,3),'crossings':crosses,'markers':flags, 'missing_elevation_samples':sum(v is None for v in heights),'missing_hand_samples':sum(v is None for v in hands), 'profile': [{'distance_m':round(d), 'height_m':h} for d,h in zip(chainages,heights)], 'steep_runs':steep_runs, 'low_runs':low_runs}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--slope',type=float,default=4);parser.add_argument('--flood',type=float,default=5);parser.add_argument('--off-road',type=float,default=.25);parser.add_argument('--building',type=float,default=20);parser.add_argument('--water-land',type=float,default=8);parser.add_argument('--waterway',type=float,default=2500)
    weights=vars(parser.parse_args());weights={k.replace('-','_'):v for k,v in weights.items()}
    if any(not math.isfinite(v) or v<0 for v in weights.values()): raise ValueError('Weights must be finite and non-negative')
    grid=json.loads((BASE/'terrain.json').read_text());t=Affine(*grid['transform']);dims=(grid['rows'],grid['cols'])
    floods=features('floods');waterways=features('waterways');roads=features('roads');buildings=features('buildings')
    route=find_path(grid,weights,raster_layer(floods,t,dims),raster_layer(waterways,t,dims,0.00012),raster_layer(roads,t,dims,0.00012),raster_layer(buildings,t,dims),waterways)
    flood_union=unary_union([shape(f['geometry']) for f in floods]); straight=LineString([START,END])
    output={'weights':weights,'balanced':{'geometry':mapping(route),**analyze(route,waterways,flood_union)},'straight':{'geometry':mapping(straight),**analyze(straight,waterways,flood_union)}}
    (BASE/'balanced-route.json').write_text(json.dumps(output,separators=(',',':')))
    print(json.dumps({k:{key:value for key,value in output[k].items() if key not in ('geometry','markers','crossings')} for k in ('balanced','straight')},indent=2))
    print('OSM water crossings:',len(output['balanced']['crossings']),len(output['straight']['crossings']))
if __name__=='__main__': main()
