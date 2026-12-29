#!/usr/bin/env python3
"""Create 3.84 km Dakshina Kannada tiles from verified local source data.

30 m terrain/HAND/land/flood/road rasters and conservative 10 m building/yard
masks are stored as little-endian binary. Vectors remain GeoJSON per tile.
"""
import json
import gzip
import math
import os
import sys
import struct
from pathlib import Path
import numpy as np
import pyarrow.parquet as pq
import rasterio
from rasterio.features import geometry_mask, rasterize
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from pyproj import Transformer
from shapely.geometry import shape, box, mapping
from shapely.ops import transform
from shapely.strtree import STRtree
from shapely import from_wkb

RAW=Path('data/raw/dakshina-kannada'); OUT=Path(os.environ.get('DK_TILES_OUT','public/dakshina-kannada'));OUT.mkdir(parents=True,exist_ok=True)
SRC=Path('data/raw/bantwal-vittal');TILE=3840;N=128
forward=Transformer.from_crs(4326,32643,always_xy=True).transform
back=Transformer.from_crs(32643,4326,always_xy=True).transform
boundary_feature=json.loads(Path('data/raw/districts/dakshina-kannada-boundary.geojson').read_text())['features'][0]
district=transform(forward,shape(boundary_feature['geometry']))
(OUT/'boundary.geojson').write_text(json.dumps(boundary_feature,separators=(',',':')))

def load_features(name):
    feats=json.loads((RAW/f'{name}.geojson').read_text())['features']
    return feats,[transform(forward,shape(f['geometry'])) for f in feats]

indexes={}
for name in ('roads','waterways','railways','buildings','railway_yards'):
    feats,geoms=load_features(name);indexes[name]=(feats,geoms,STRtree(geoms));print('loaded',name,len(feats),flush=True)

floods=[];floodgeoms=[];geo_district=shape(boundary_feature['geometry']);w,s,e,n=geo_district.bounds
for batch in pq.ParquetFile('data/raw/NDEM_KA_Floods_Inundation.parquet').iter_batches(columns=['geometry','from_time','to_time','bbox']):
    for row in batch.to_pylist():
        b=row['bbox']
        if not b or b['xmax']<w or b['xmin']>e or b['ymax']<s or b['ymin']>n:continue
        geom=from_wkb(row['geometry'])
        if not geom.is_valid: geom=geom.buffer(0)
        if geom.is_empty or not geom.intersects(geo_district):continue
        floods.append({'type':'Feature','geometry':mapping(geom),'properties':{'from_time':row['from_time'],'to_time':row['to_time']}})
        floodgeoms.append(transform(forward,geom))
indexes['floods']=(floods,floodgeoms,STRtree(floodgeoms));print('loaded floods',len(floods),flush=True)

# Google extraction may be absent or incomplete; publication metadata must say so.
google=RAW/'google-buildings.ndjson'
if google.exists() and (RAW/'google-extraction-complete.json').exists():
    feats=[];geoms=[]
    with google.open() as handle:
        for line in handle:
            f=json.loads(line);g=shape(f['geometry']);feats.append(f);geoms.append(transform(forward,g))
    indexes['google_buildings']=(feats,geoms,STRtree(geoms));print('loaded Google buildings',len(feats),flush=True)

sources={
 'dem':[SRC/'dem-E074.tif',SRC/'dem-E075.tif',RAW/'dem-N13-E074.tif',RAW/'dem-N13-E075.tif'],
 'hand':[SRC/'hand-E074.tif',SRC/'hand-E075.tif',RAW/'hand-N13-E074.tif',RAW/'hand-N13-E075.tif'],
 'land':[SRC/'worldcover-E072.tif',SRC/'worldcover-E075.tif']}
opened={key:[rasterio.open(path) for path in paths] for key,paths in sources.items()}

def reproject_sources(datasets,dest,affine,nodata,resampling):
    dest.fill(nodata)
    for src in datasets:
        reproject(rasterio.band(src,1),dest,src_transform=src.transform,src_crs=src.crs,src_nodata=src.nodata,dst_transform=affine,dst_crs='EPSG:32643',dst_nodata=nodata,resampling=resampling,init_dest_nodata=False,num_threads=1)

def raster(geoms,transform_,size):
    return rasterize(((g,1) for g in geoms),out_shape=(size,size),transform=transform_,fill=0,dtype='uint8',all_touched=True) if geoms else np.zeros((size,size),dtype='uint8')

minx,miny,maxx,maxy=district.bounds
manifest={'version':1,'crs':'EPSG:32643','tile_size_m':TILE,'resolution_m':30,'tile_cells':N,'obstacle_resolution_m':10,'boundary':'boundary.geojson','building_sources':['OpenStreetMap']+(['Google Open Buildings 3bb'] if 'google_buildings' in indexes else []),'building_coverage':'Mapped and modelled buildings may be missing.','encoding':'gzip','tiles':[]}
for ix in range(math.floor(minx/TILE),math.floor(maxx/TILE)+1):
 for iy in range(math.floor(miny/TILE),math.floor(maxy/TILE)+1):
    x=ix*TILE;y=iy*TILE;extent=box(x,y,x+TILE,y+TILE)
    if not district.intersects(extent):continue
    affine=from_origin(x,y+TILE,30,30);fine=from_origin(x,y+TILE,10,10)
    selected={name:[int(i) for i in tree.query(extent,predicate='intersects')] for name,(features,geoms,tree) in indexes.items()}
    dem=np.empty((N,N),dtype='<f4');hand=np.empty((N,N),dtype='<f4');cover=np.empty((N,N),dtype='uint8')
    reproject_sources(opened['dem'],dem,affine,-9999,Resampling.bilinear)
    reproject_sources(opened['hand'],hand,affine,-9999,Resampling.nearest)
    reproject_sources(opened['land'],cover,affine,0,Resampling.nearest)
    inside=geometry_mask([mapping(district)],out_shape=(N,N),transform=affine,invert=True,all_touched=False)
    valid=(inside & (dem!=-9999)).astype('uint8')
    floodmask=raster([indexes['floods'][1][i] for i in selected['floods']],affine,N)
    roadmask=raster([indexes['roads'][1][i] for i in selected['roads']],affine,N)
    building_shapes=[]
    for name in ('buildings','railway_yards','google_buildings'):
        if name in indexes:building_shapes.extend(indexes[name][1][i] for i in selected[name])
    blocked=raster(building_shapes,fine,3*N)
    tileid=f'{ix}_{iy}';path=OUT/f'{tileid}.bin.gz'
    with gzip.open(path,'wb',compresslevel=6) as f:
        f.write(b'DKT1');f.write(dem.tobytes());f.write(hand.tobytes());f.write(cover.tobytes());f.write(floodmask.tobytes());f.write(roadmask.tobytes());f.write(valid.tobytes());f.write(blocked.tobytes())
    vector={}
    for name,ids in selected.items():
        if name in ('roads','buildings','railway_yards','google_buildings'):
            vector[name]=[indexes[name][0][i] for i in ids]
        else:
            vector[name]=[]
            for i in ids:
                original=indexes[name][0][i]; clipped=indexes[name][1][i].intersection(extent.buffer(30))
                if not clipped.is_empty:vector[name].append({'type':'Feature','geometry':mapping(transform(back,clipped)),'properties':original['properties']})
    with gzip.open(OUT/f'{tileid}.json.gz','wt',encoding='utf-8',compresslevel=6) as f: json.dump(vector,f,separators=(',',':'))
    manifest['tiles'].append({'id':tileid,'x':ix,'y':iy,'bounds_m':[x,y,x+TILE,y+TILE],'valid_cells':int(valid.sum())})
    if len(manifest['tiles'])%20==0: print('tiles',len(manifest['tiles']),flush=True)
    if os.environ.get('DK_TILE_LIMIT') and len(manifest['tiles'])>=int(os.environ['DK_TILE_LIMIT']): break
 if os.environ.get('DK_TILE_LIMIT') and len(manifest['tiles'])>=int(os.environ['DK_TILE_LIMIT']): break
for datasets in opened.values():
    for src in datasets:src.close()
(OUT/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')))
print('complete',len(manifest['tiles']),'tiles',flush=True)
