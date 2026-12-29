#!/usr/bin/env python3
"""Rasterise reviewed source layers and exact waterway crossings for browser routing."""
import json
import numpy as np
import rasterio
from rasterio.transform import Affine
from rasterio.warp import reproject
from rasterio.enums import Resampling
from shapely.geometry import LineString, shape
from shapely.strtree import STRtree
from bantwal_route import BASE, RAW, features, raster_layer

grid=json.loads((BASE/'terrain.json').read_text()); rows,cols=grid['rows'],grid['cols'];t=Affine(*grid['transform']);dims=(rows,cols)
waterways=features('waterways');water=raster_layer(waterways,t,dims,.00012)
flood=raster_layer(features('floods'),t,dims);roads=raster_layer(features('roads'),t,dims,.00012);buildings=raster_layer(features('buildings'),t,dims)
hand=np.full(dims,-9999,dtype='float32')
with rasterio.open(RAW/'hand-clip.tif') as src:
    reproject(rasterio.band(src,1),hand,src_transform=src.transform,src_crs=src.crs,src_nodata=src.nodata,dst_transform=t,dst_crs=src.crs,dst_nodata=-9999,resampling=Resampling.nearest)
tree=STRtree([shape(f['geometry']) for f in waterways]); valid=np.array(grid['valid']).reshape(dims);edges=np.zeros(dims,dtype='uint8')
# Encode east, south-east, south, south-west; each edge is stored once.
for r in range(rows):
    for c in range(cols):
        if not valid[r,c]: continue
        for bit,(dr,dc) in enumerate(((0,1),(1,1),(1,0),(1,-1))):
            nr,nc=r+dr,c+dc
            if not (0<=nr<rows and 0<=nc<cols and valid[nr,nc] and (water[r,c] or water[nr,nc])): continue
            edge=LineString([t*(c+.5,r+.5),t*(nc+.5,nr+.5)])
            if len(tree.query(edge,predicate='intersects')):edges[r,c]|=1<<bit
payload={'flood':flood.ravel().tolist(),'roads':roads.ravel().tolist(),'buildings':buildings.ravel().tolist(),'water_edges':edges.ravel().tolist(),'hand':np.round(hand,1).ravel().tolist()}
(BASE/'routing-grid.json').write_text(json.dumps(payload,separators=(',',':')))
print('wrote routing-grid.json; waterway edge crossings',sum(int(v).bit_count() for v in edges.ravel()))
