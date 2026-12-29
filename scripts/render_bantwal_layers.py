#!/usr/bin/env python3
"""Make transparent map previews from clipped, masked local rasters."""
import json
from pathlib import Path
import numpy as np
import rasterio
from PIL import Image

root = Path('data/raw/bantwal-vittal')
out = Path('public/bantwal-vittal')
metadata = {}
colors = {10:(0,100,0),20:(255,187,34),30:(255,255,76),40:(240,150,255),50:(250,0,0),60:(180,180,180),70:(240,240,240),80:(0,100,200),90:(0,150,160),95:(0,207,117),100:(250,230,160)}
for name in ('dem','hand','worldcover'):
    with rasterio.open(root / f'{name}-clip.tif') as src:
        values = src.read(1, masked=True)
        valid = ~np.ma.getmaskarray(values)
        rgba = np.zeros((*values.shape,4), dtype=np.uint8)
        if name == 'dem':
            lo, hi = np.percentile(values.compressed(), [2,98])
            level = np.clip((values.data-lo)/(hi-lo), 0, 1)
            rgba[:,:,:3] = np.stack((130+100*level,170-65*level,115-35*level),axis=-1).astype('uint8')
        elif name == 'hand':
            low = values.data <= 5
            rgba[:,:,:3] = [242,151,36]
            valid &= low
        else:
            for code, color in colors.items(): rgba[values.data == code,:3] = color
            valid &= np.isin(values.data, list(colors))
        rgba[:,:,3] = valid.astype('uint8') * (150 if name != 'worldcover' else 190)
        Image.fromarray(rgba).save(out / f'{name}.png', optimize=True)
        b = src.bounds
        metadata[name] = {'bounds': [[b.bottom,b.left],[b.top,b.right]], 'valid_cells': int(valid.sum())}
(out / 'rasters.json').write_text(json.dumps(metadata))
