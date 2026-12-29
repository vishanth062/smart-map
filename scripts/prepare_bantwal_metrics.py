#!/usr/bin/env python3
"""Export original clipped DEM and aligned HAND samples for browser checks."""
import json
from pathlib import Path
import numpy as np
import rasterio
from rasterio.warp import reproject
from rasterio.enums import Resampling
root=Path('data/raw/bantwal-vittal');out=Path('public/bantwal-vittal')
with rasterio.open(root/'dem-clip.tif') as src, rasterio.open(root/'hand-clip.tif') as hand:
    h=src.read(1,masked=True);dst=np.full(h.shape,-9999,dtype='float32')
    reproject(rasterio.band(hand,1),dst,src_transform=hand.transform,src_crs=hand.crs,src_nodata=hand.nodata,dst_transform=src.transform,dst_crs=src.crs,dst_nodata=-9999,resampling=Resampling.nearest)
    t=src.transform
    result={'rows':src.height,'cols':src.width,'transform':[t.a,t.b,t.c,t.d,t.e,t.f],'heights':np.round(np.ma.filled(h,-9999),1).ravel().tolist(),'hand':np.round(dst,1).ravel().tolist()}
    (out/'metrics-grid.json').write_text(json.dumps(result,separators=(',',':')))
