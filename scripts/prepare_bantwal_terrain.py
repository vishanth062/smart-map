#!/usr/bin/env python3
"""Prepare a ~60 m display grid from clipped DEM and WorldCover, preserving gaps."""
import json
from pathlib import Path
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import reproject

root = Path('data/raw/bantwal-vittal')
out = Path('public/bantwal-vittal')
with rasterio.open(root / 'dem-clip.tif') as dem, rasterio.open(root / 'worldcover-clip.tif') as land:
    rows, cols = (dem.height + 1)//2, (dem.width + 1)//2
    transform = dem.transform * dem.transform.scale(dem.width / cols, dem.height / rows)
    heights = dem.read(1, out_shape=(rows, cols), resampling=Resampling.average, masked=True)
    classes = np.zeros((rows, cols), dtype='uint8')
    reproject(rasterio.band(land, 1), classes, src_transform=land.transform, src_crs=land.crs, src_nodata=land.nodata, dst_transform=transform, dst_crs=dem.crs, dst_nodata=0, resampling=Resampling.nearest)
    valid = ~np.ma.getmaskarray(heights)
    vals = np.where(valid, heights.data, 0)
    payload = {'cols':cols,'rows':rows,'transform':[transform.a,transform.b,transform.c,transform.d,transform.e,transform.f], 'heights':np.round(vals,1).ravel().tolist(), 'valid':valid.astype('uint8').ravel().tolist(), 'land':classes.ravel().tolist()}
    (out / 'terrain.json').write_text(json.dumps(payload,separators=(',',':')))
    print(f'{cols} × {rows}, {valid.sum()} valid samples')
