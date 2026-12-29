#!/usr/bin/env python3
"""Export sampled CHMv2 canopy heights for the walking-scene illustration."""
import argparse
import json
from pathlib import Path

import numpy as np
from pyproj import Transformer


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('raw', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    meta = json.loads((args.raw / 'pilot_rasters.json').read_text())
    canopy = np.load(args.raw / 'pilot_surfaces.npz')['canopy']
    if not np.isfinite(canopy).all() or (canopy < 0).any():
        raise ValueError('Canopy coverage is incomplete.')
    # Each symbol represents an occupied 16 m cell, not an individual tree.
    step = 8
    h, w = canopy.shape
    rows, cols = np.indices((h // step, w // step))
    cells = canopy[:h // step * step, :w // step * step].reshape(h // step, step, w // step, step).max(axis=(1, 3))
    selected = cells > 0
    x = meta['transform'][2] + (cols[selected] * step + step / 2) * meta['resolution_m']
    y = meta['transform'][5] - (rows[selected] * step + step / 2) * meta['resolution_m']
    lon, lat = Transformer.from_crs(meta['crs'], 4326, always_xy=True).transform(x, y)
    points = [[round(float(a), 6), round(float(b), 6), round(float(c), 1)] for a, b, c in zip(lon, lat, cells[selected])]
    args.output.write_text(json.dumps({'cell_m':step * meta['resolution_m'], 'source':'Meta/WRI CHMv2', 'points':points}, separators=(',', ':')))
    print(f'Wrote {len(points)} canopy cells to {args.output}')


if __name__ == '__main__':
    main()
