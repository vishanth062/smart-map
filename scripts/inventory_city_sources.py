#!/usr/bin/env python3
"""List source tiles intersecting a supplied city boundary and its shadow margin.

This only inventories coverage. It does not claim that the selected files have
valid data, download them, or generate a shade model.
"""
import argparse
import json
import math
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import box, shape
from shapely.ops import transform, unary_union

META = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3'


def read_boundary(path):
    value = json.loads(Path(path).read_text())
    if value.get('type') == 'FeatureCollection':
        geometry = unary_union([shape(f['geometry']) for f in value['features'] if f.get('geometry')])
    elif value.get('type') == 'Feature':
        geometry = shape(value['geometry'])
    else:
        geometry = shape(value)
    if geometry.is_empty or not geometry.is_valid or geometry.geom_type not in ('Polygon', 'MultiPolygon'):
        raise ValueError('Boundary must be a valid, non-empty GeoJSON polygon in WGS84.')
    return geometry


def quadkey(x, y, zoom):
    return ''.join(str(((x >> bit) & 1) + 2 * ((y >> bit) & 1)) for bit in range(zoom - 1, -1, -1))


def canopy_tiles(bounds, zoom=10):
    west, south, east, north = bounds
    if west < -180 or east > 180 or south < -85 or north > 85 or west > east or south > north:
        raise ValueError('Bounds are outside the supported Web Mercator extent.')
    n = 1 << zoom
    def x_at(lon): return min(n - 1, max(0, int((lon + 180) / 360 * n)))
    def y_at(lat):
        return min(n - 1, max(0, int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)))
    return [quadkey(x, y, zoom) for x in range(x_at(west), x_at(east) + 1)
            for y in range(y_at(north), y_at(south) + 1)]


def height_tiles(manifest, area):
    if 'EPSG_32643' not in manifest.get('name', ''):
        raise ValueError('Expected the Google 2023 UTM zone 43N manifest.')
    found = set()
    for tileset in manifest['tilesets']:
        for source in tileset['sources']:
            affine, dims = source['affineTransform'], source['dimensions']
            x, y = affine['translateX'], affine['translateY']
            if affine.get('shearX', 0) or affine.get('shearY', 0):
                raise ValueError('Rotated Google tile transforms are not supported.')
            tile = box(min(x, x + dims['width'] * affine['scaleX']), min(y, y + dims['height'] * affine['scaleY']),
                       max(x, x + dims['width'] * affine['scaleX']), max(y, y + dims['height'] * affine['scaleY']))
            if area.intersects(tile):
                found.update(source['uris'])
    return sorted(found)


def inventory(boundary, manifest, margin):
    if margin < 200:
        raise ValueError('A margin of at least 200 m is required by the shadow model.')
    west, south, east, north = boundary.bounds
    if west < 72 or east > 78 or south < 0 or north > 84:
        raise ValueError('Boundary must lie within the supported UTM 43N zone.')
    project = Transformer.from_crs(4326, 32643, always_xy=True).transform
    unproject = Transformer.from_crs(32643, 4326, always_xy=True).transform
    area = transform(project, boundary).buffer(margin)
    geographic = transform(unproject, area)
    prefix = manifest['uriPrefix'].replace('gs://', 'https://storage.googleapis.com/', 1).rstrip('/')
    google = height_tiles(manifest, area)
    canopy = canopy_tiles(geographic.bounds)
    return {'boundary_bounds': list(boundary.bounds), 'margin_m': margin,
            'height_tile_urls': [f'{prefix}{uri}' for uri in google],
            'canopy_tile_urls': [f'{META}/chm/{key}.tif' for key in canopy],
            'canopy_metadata_urls': [f'{META}/metadata/{key}.geojson' for key in canopy],
            'warning': 'Inventory only: validate source coverage, nodata and imagery dates before computing shade.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('boundary', help='City boundary GeoJSON in WGS84')
    parser.add_argument('height_manifest', help='Google 2023 zone 43N image manifest JSON')
    parser.add_argument('--margin', type=float, default=200)
    args = parser.parse_args()
    print(json.dumps(inventory(read_boundary(args.boundary), json.loads(Path(args.height_manifest).read_text()), args.margin), indent=2))


if __name__ == '__main__':
    main()
