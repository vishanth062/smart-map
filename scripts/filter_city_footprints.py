#!/usr/bin/env python3
"""Extract candidates from an already downloaded Open Buildings CSV shard.

The centroid prefilter includes a generous margin, but cannot guarantee that an
exceptionally large footprint with a distant centroid is retained. Exact
geometry clipping is performed by prepare_pilot_buildings.py.
"""
import argparse
import csv
import gzip
import json
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('shard')
    parser.add_argument('boundary')
    parser.add_argument('output')
    parser.add_argument('--candidate-margin-m', type=float, default=3000)
    args = parser.parse_args()
    if args.candidate_margin_m < 200:
        parser.error('The candidate margin must be at least 200 m.')
    geometry = shape(json.loads(Path(args.boundary).read_text())['geometry'])
    forward = Transformer.from_crs(4326, 32643, always_xy=True).transform
    reverse = Transformer.from_crs(32643, 4326, always_xy=True).transform
    west, south, east, north = transform(reverse, transform(forward, geometry).buffer(args.candidate_margin_m)).bounds
    destination = Path(args.output)
    temporary = destination.with_name(destination.name + '.part')
    with gzip.open(args.shard, 'rt', newline='') as source, temporary.open('w', newline='') as output:
        reader = csv.DictReader(source)
        writer = csv.DictWriter(output, fieldnames=reader.fieldnames)
        writer.writeheader()
        count = 0
        for scanned, row in enumerate(reader, 1):
            lon, lat = float(row['longitude']), float(row['latitude'])
            if west <= lon <= east and south <= lat <= north:
                writer.writerow(row)
                count += 1
            if scanned % 5000000 == 0:
                print(f'Scanned {scanned} buildings; retained {count} candidates.', flush=True)
    temporary.replace(destination)
    print(f'Wrote {count} footprint candidates; validate the candidate margin for unusually large footprints.')


if __name__ == '__main__':
    main()
