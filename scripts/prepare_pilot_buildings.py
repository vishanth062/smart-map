#!/usr/bin/env python3
"""Associate Google footprint geometries with the Google temporal height raster."""
import csv,json,os
from pathlib import Path
import numpy as np
from affine import Affine
from pyproj import Transformer
from shapely import wkt
from shapely.geometry import box, mapping
from shapely.ops import transform
from rasterio.features import rasterize

ROOT=Path(__file__).resolve().parents[1]; RAW=Path(os.environ.get('MAPS_RAW', ROOT/'data/raw/pilot')); OUT=Path(os.environ.get('MAPS_PUBLIC', ROOT/'public/pilot'))
meta=json.loads((RAW/'pilot_rasters.json').read_text()); grid=np.load(RAW/'pilot_rasters.npz'); heights=grid['building_height']
aff=Affine(*meta['transform']);bounds=box(*meta['bbox_utm']);project=Transformer.from_crs(4326,32643,always_xy=True).transform;unproject=Transformer.from_crs(32643,4326,always_xy=True).transform
geometries=[]; properties=[]
with (RAW/'footprint-candidates.csv').open(newline='') as handle:
 for row in csv.DictReader(handle):
  try:
   geometry=transform(project,wkt.loads(row['geometry']))
   if geometry.is_empty or not geometry.intersects(bounds): continue
   geometry=geometry.intersection(bounds)
   if geometry.is_empty or geometry.area < 1: continue
   geometries.append(geometry)
   properties.append({'source':'Google Open Buildings V3','id':row['full_plus_code'],'confidence':float(row['confidence'])})
  except (ValueError,KeyError):
   continue
if not geometries: raise RuntimeError('No Open Buildings footprints in the pilot data; refusing to invent buildings.')
labels=rasterize(((g,i+1) for i,g in enumerate(geometries)),out_shape=heights.shape,transform=aff,fill=0,dtype='int32')
valid=(labels>0)&(heights>0)&np.isfinite(heights)
sums=np.bincount(labels[valid],weights=heights[valid],minlength=len(geometries)+1)
counts=np.bincount(labels[valid],minlength=len(geometries)+1)
observed=np.divide(sums[1:],counts[1:],out=np.full(len(geometries),np.nan),where=counts[1:]>0)
if not np.isfinite(observed).any(): raise RuntimeError('No valid Google building-height estimates in the footprints.')
assumed=float(np.median(observed[np.isfinite(observed)])); assigned=np.where(np.isfinite(observed),observed,assumed)
height_grid=np.zeros_like(heights,dtype='float32'); mask=labels>0;height_grid[mask]=assigned[labels[mask]-1]
np.savez_compressed(RAW/'pilot_surfaces.npz',canopy=grid['canopy'],building_height=height_grid)
features=[]
for geometry,prop,h,original in zip(geometries,properties,assigned,observed):
 prop.update({'height_m':round(float(h),2),'height_status':'modelled' if np.isfinite(original) else 'assumed'})
 features.append({'type':'Feature','geometry':mapping(transform(unproject,geometry.simplify(.25,preserve_topology=True))),'properties':prop})
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'mangaluru-buildings.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':')))
meta.update({'footprints':len(features),'height_assumed':int(np.isnan(observed).sum()),'height_modelled':int(np.isfinite(observed).sum()),'assumed_height_m':round(assumed,2),'height_assumption':'Median of available 2023 modelled building heights in the pilot area; missing values are labelled assumed.'})
(RAW/'pilot_rasters.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta,indent=2))
