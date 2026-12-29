#!/usr/bin/env python3
"""Prepare a rectangular 60 m display grid around the real calculated route."""
import json
import math
from pathlib import Path
import numpy as np
import rasterio
from rasterio.merge import merge
from rasterio.enums import Resampling
root=Path('data/raw/bantwal-vittal')
out=Path('public/bantwal-vittal')
from shapely.geometry import shape
area=shape(json.loads((out/'area.geojson').read_text()))
west,south,east,north=area.bounds
lat=(south+north)/2
margin_x=2500/(111320*math.cos(math.radians(lat)));margin_y=2500/111320
bounds=(west-margin_x,south-margin_y,east+margin_x,north+margin_y)
res=1/1800
with rasterio.open(root/'dem-E074.tif') as a, rasterio.open(root/'dem-E075.tif') as b:
    dem,transform=merge([a,b],bounds=bounds,res=res,nodata=-9999,resampling=Resampling.average)
    heights=dem[0]; valid=heights!=-9999
with rasterio.open(root/'worldcover-E072.tif') as a,rasterio.open(root/'worldcover-E075.tif') as b:
    land,_=merge([a,b],bounds=bounds,res=res,nodata=0,resampling=Resampling.nearest)
rows,cols=heights.shape
payload={'cols':cols,'rows':rows,'transform':[transform.a,transform.b,transform.c,transform.d,transform.e,transform.f], 'heights':np.round(np.where(valid,heights,0),1).ravel().tolist(),'valid':valid.astype('uint8').ravel().tolist(),'land':land[0].ravel().tolist()}
(out/'display-terrain.json').write_text(json.dumps(payload,separators=(',',':')))
print(f'{cols} × {rows}, {int((~valid).sum())} missing cells')
