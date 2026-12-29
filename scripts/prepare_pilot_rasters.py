#!/usr/bin/env python3
"""Crop the requested height rasters to the pilot plus a 200 m margin."""
from pathlib import Path
import json
import math
import os
import numpy as np
import rasterio
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds, reproject, Resampling
from rasterio.transform import from_origin
from pyproj import Transformer
from shapely.geometry import box, shape
from shapely.ops import transform

ROOT=Path(__file__).resolve().parents[1]
RAW=Path(os.environ.get('MAPS_RAW', ROOT/'data/raw/pilot'))
WEST,SOUTH,EAST,NORTH=74.8342,12.8631,74.8526,12.8811
project=Transformer.from_crs(4326,32643,always_xy=True).transform
boundary=os.environ.get('MAPS_BOUNDARY')
geometry=shape(json.loads(Path(boundary).read_text())['geometry']) if boundary else box(WEST,SOUTH,EAST,NORTH)
pilot=transform(project,geometry); area=pilot.buffer(200)
minx,miny,maxx,maxy=area.bounds
resolution=2.0
width=int(np.ceil((maxx-minx)/resolution-1e-9)); height=int(np.ceil((maxy-miny)/resolution-1e-9))
target_transform=from_origin(minx,maxy,resolution,resolution)

def read_to_grid(path, band, output_nodata, source_nodata=None):
    with rasterio.open(path) as src:
        bounds=transform_bounds('EPSG:32643',src.crs,minx,miny,maxx,maxy,densify_pts=21)
        window=from_bounds(*bounds,transform=src.transform)
        col_start, row_start = math.floor(window.col_off), math.floor(window.row_off)
        col_end, row_end = math.ceil(window.col_off + window.width), math.ceil(window.row_off + window.height)
        window=rasterio.windows.Window(col_start,row_start,col_end-col_start,row_end-row_start)
        window=window.intersection(rasterio.windows.Window(0,0,src.width,src.height))
        source=src.read(band,window=window,masked=True)
        source_data=source.astype('float32').filled(output_nodata)
        source_data[~np.isfinite(source_data)]=output_nodata
        result=np.full((height,width),output_nodata,dtype='float32')
        reproject(source_data,result,src_transform=src.window_transform(window),src_crs=src.crs,src_nodata=output_nodata,dst_transform=target_transform,dst_crs='EPSG:32643',dst_nodata=output_nodata,resampling=Resampling.nearest)
        return result

canopy=np.full((height,width),-99,dtype='float32')
for name in os.environ.get('MAPS_CANOPY','meta-v2-1233032122.tif').split(os.pathsep):
    try:
        tile=read_to_grid(RAW/name,1,-99)
    except rasterio.errors.WindowError:
        continue
    valid=(canopy == -99) & (tile != -99)
    canopy[valid]=tile[valid]
building_height=read_to_grid(RAW/os.environ.get('MAPS_HEIGHT','tile_9ynd_Uh8TR4.tif'),2,-99)
building_presence=read_to_grid(RAW/os.environ.get('MAPS_HEIGHT','tile_9ynd_Uh8TR4.tif'),3,-99)
np.savez_compressed(RAW/'pilot_rasters.npz',canopy=canopy,building_height=building_height,building_presence=building_presence)
metadata={'bbox_utm':list(area.bounds),'resolution_m':resolution,'width':width,'height':height,'transform':list(target_transform)[:6],'crs':'EPSG:32643','margin_m':200,'nodata':-99,'canopy_valid_fraction':float(np.mean(canopy!=-99)),'canopy_nonzero_fraction':float(np.mean(canopy>0)),'building_height_valid_fraction':float(np.mean(building_height!=-99))}
(RAW/'pilot_rasters.json').write_text(json.dumps(metadata,indent=2))
print(json.dumps(metadata,indent=2))
