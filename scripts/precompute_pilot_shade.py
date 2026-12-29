#!/usr/bin/env python3
"""Estimate hourly network shade from the prepared building and canopy heights."""
import json,math,os
from pathlib import Path
import numpy as np
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]; RAW=Path(os.environ.get('MAPS_RAW', ROOT/'data/raw/pilot')); PUBLIC=Path(os.environ.get('MAPS_PUBLIC', ROOT/'public/pilot'))

def shade_samples(x, y, canopy, buildings, left, top, res, bearing, altitude, limit=200):
    """Trace a ray toward the sun from each ground sample, on a projected grid."""
    if altitude <= 0:
        raise ValueError('A requested daylight time has the sun below the horizon.')
    if not np.all(np.isfinite(canopy)) or np.any(canopy < 0):
        raise ValueError('Canopy validity is incomplete. Refusing to infer shade from missing pixels.')
    if not np.all(np.isfinite(buildings)) or np.any(buildings < 0):
        raise ValueError('Building surface is incomplete. Refusing to infer shade from missing pixels.')
    h,w=canopy.shape; direction=math.radians(bearing); heights=np.maximum(canopy,buildings)
    def indices(xc,yc): return ((top-yc)/res).astype('int32'),((xc-left)/res).astype('int32')
    r,c=indices(x,y)
    if np.any((r<0)|(r>=h)|(c<0)|(c>=w)): raise ValueError('A network sample lies outside the prepared surface.')
    # A street under a canopy is shaded, including at solar noon.
    shaded=(canopy[r,c]>0)|(buildings[r,c]>0)
    max_dist=min(float(limit),float(np.max(heights))/math.tan(math.radians(altitude))+2)
    for step in np.arange(1.0,max_dist+1.0,1.0):
        active=np.flatnonzero(~shaded)
        if not len(active):break
        rr,cc=indices(x[active]+step*math.sin(direction),y[active]+step*math.cos(direction))
        inside=(rr>=0)&(rr<h)&(cc>=0)&(cc<w)
        if not np.all(inside): raise ValueError('A shadow ray left the prepared 200 m margin.')
        blocked=heights[rr,cc] > step*math.tan(math.radians(altitude))
        shaded[active[blocked]]=True
    return shaded

def main():
    meta=json.loads((RAW/'pilot_rasters.json').read_text());sun=json.loads((RAW/'sun_positions.json').read_text());surface=np.load(RAW/'pilot_surfaces.npz');canopy=surface['canopy'];buildings=surface['building_height']
    left,top=meta['transform'][2],meta['transform'][5];res=meta['resolution_m']
    network=json.loads((PUBLIC/'mangaluru-walk.geojson').read_text());project=Transformer.from_crs(4326,32643,always_xy=True).transform
    samples=[];rows=[];keys=set()
    for feature in network['features']:
        prop=feature['properties'];key=f"{prop['way_id']}:{prop['segment']}"
        if key in keys: raise RuntimeError(f'Duplicate network segment: {key}')
        keys.add(key);a,b=feature['geometry']['coordinates'];x1,y1=project(*a);x2,y2=project(*b);length=math.hypot(x2-x1,y2-y1);n=max(1,math.ceil(length/2))
        fraction=(np.arange(n)+.5)/n;xs=x1+(x2-x1)*fraction;ys=y1+(y2-y1)*fraction
        begin=len(samples);samples.extend(zip(xs,ys));rows.append((key,begin,n))
    if not samples: raise RuntimeError('Walking network has no sample points.')
    xy=np.array(samples,dtype='float64');x,y=xy[:,0],xy[:,1];masks=np.zeros(len(samples),dtype='uint16')
    for slot in sun['hours']:
        hour=slot['hour'];shaded=shade_samples(x,y,canopy,buildings,left,top,res,slot['bearing'],slot['altitude'])
        masks[shaded] |= np.uint16(1 << (hour-7))
        print(f'{hour:02d}:00 IST shaded samples {int(shaded.sum())}/{len(samples)}',flush=True)
    segments={key:masks[begin:begin+n].tolist() for key,begin,n in rows}
    shares={key:[round(sum(bool(mask & (1 << bit)) for mask in values)/len(values),6) for bit in range(12)] for key,values in segments.items()}
    output={'date':sun['date'],'timezone':'Asia/Kolkata','hours':list(range(7,19)),'step_m_max':2,'ray_step_m':1,'ray_limit_m':200,'sun':sun['hours'],'building_count':meta['footprints'],'assumed_buildings':meta['height_assumed'],'assumed_height_m':meta['assumed_height_m'],'canopy_valid_fraction':meta['canopy_valid_fraction'],'segments':segments,'shaded_share':shares}
    (PUBLIC/'mangaluru-shade.json').write_text(json.dumps(output,separators=(',',':')))
    print('Prepared',len(segments),'segments and',len(samples),'samples.')
if __name__ == '__main__': main()
