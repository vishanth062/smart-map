#!/usr/bin/env python3
"""Clip source rasters to the documented example area without filling nodata."""
import json
from pathlib import Path
import rasterio
from rasterio.merge import merge
from rasterio.mask import mask
from rasterio.io import MemoryFile

root = Path('data/raw/bantwal-vittal')
area = json.loads(Path('public/bantwal-vittal/area.geojson').read_text())
for name, tiles in [('dem', ['dem-E074.tif', 'dem-E075.tif']), ('hand', ['hand-E074.tif', 'hand-E075.tif']), ('worldcover', ['worldcover-E072.tif', 'worldcover-E075.tif'])]:
    paths = [root / tile for tile in tiles]
    if not all(path.exists() for path in paths):
        print(f'{name}: missing source tile')
        continue
    try:
        with rasterio.open(paths[0]) as first:
            bounds = rasterio.features.bounds(area)
            sources = [rasterio.open(p) for p in paths]
            try:
                data, affine = merge(sources, bounds=bounds, nodata=first.nodata)
                profile = first.profile.copy()
                profile.update(height=data.shape[1], width=data.shape[2], transform=affine)
                with MemoryFile() as memory:
                    with memory.open(**profile) as dataset:
                        dataset.write(data)
                        clipped, clipped_transform = mask(dataset, [area], crop=True, filled=False)
                    profile.update(height=clipped.shape[1], width=clipped.shape[2], transform=clipped_transform, compress='deflate')
                    with rasterio.open(root / f'{name}-clip.tif', 'w', **profile) as output:
                        output.write(clipped.filled(first.nodata if first.nodata is not None else 0))
                        output.write_mask((~clipped.mask[0]).astype('uint8') * 255)
                print(f'{name}: {clipped.shape[2]} × {clipped.shape[1]} pixels; {int((~clipped.mask[0]).sum())} valid')
            finally:
                for src in sources: src.close()
    except Exception as exc:
        print(f'{name}: failed: {exc}')
