#!/usr/bin/env python3
"""Render the prepared valid canopy heights as a transparent map overlay."""
import json,os
from pathlib import Path
import numpy as np
from PIL import Image
from rasterio.transform import Affine,from_bounds
from rasterio.warp import transform_bounds,reproject,Resampling
ROOT=Path(__file__).resolve().parents[1];raw=Path(os.environ.get('MAPS_RAW', ROOT/'data/raw/pilot'));public=Path(os.environ.get('MAPS_PUBLIC', ROOT/'public/pilot'))
m=json.loads((raw/'pilot_rasters.json').read_text());z=np.load(raw/'pilot_surfaces.npz')['canopy'];h,w=z.shape
bounds=transform_bounds('EPSG:32643','EPSG:4326',*m['bbox_utm'],densify_pts=21);target=from_bounds(*bounds,w,h);a=np.full((h,w),-99,dtype='float32')
reproject(z,a,src_transform=Affine(*m['transform']),src_crs='EPSG:32643',src_nodata=-99,dst_transform=target,dst_crs='EPSG:4326',dst_nodata=-99,resampling=Resampling.nearest)
rgba=np.zeros((h,w,4),dtype='uint8');rgba[:,:,0]=54;rgba[:,:,1]=126;rgba[:,:,2]=96;rgba[:,:,3]=np.where(a>0,120,0).astype('uint8')
Image.fromarray(rgba,'RGBA').save(public/'mangaluru-canopy.png',optimize=True)
(public/'mangaluru-canopy.json').write_text(json.dumps({'bounds':bounds,'source':'Meta/WRI Canopy Height v2','has_canopy':'height greater than 0 m','alpha':'120/255'},separators=(',',':')))
print('bounds',bounds,'canopy pixels',int((a>0).sum()))
