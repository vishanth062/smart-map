#!/usr/bin/env python3
"""Clip the local district OSM ways to 5 km around the example endpoints."""
import json
from pathlib import Path
import osmium
from pyproj import Transformer
from shapely.geometry import LineString, Polygon, mapping
from shapely.ops import transform

source = Path('data/raw/districts/dakshina-kannada.osm.pbf')
out = Path('public/bantwal-vittal')
out.mkdir(parents=True, exist_ok=True)
forward = Transformer.from_crs(4326, 32643, always_xy=True).transform
back = Transformer.from_crs(32643, 4326, always_xy=True).transform
area = transform(forward, LineString([(75.03, 12.89), (75.10, 12.77)])).buffer(5000)
(out / 'area.geojson').write_text(json.dumps(mapping(transform(back, area))))
layers = {name: [] for name in ('waterways', 'roads', 'railways', 'bridges', 'buildings', 'protected')}

class Extract(osmium.SimpleHandler):
    def way(self, way):
        tags = dict(way.tags)
        targets = []
        if tags.get('waterway'): targets.append('waterways')
        if tags.get('highway'): targets.append('roads')
        if tags.get('railway'): targets.append('railways')
        if tags.get('bridge') not in (None, 'no'): targets.append('bridges')
        if tags.get('building') not in (None, 'no'): targets.append('buildings')
        if tags.get('boundary') == 'protected_area' or tags.get('leisure') == 'nature_reserve' or tags.get('protect_class'): targets.append('protected')
        if not targets: return
        try:
            coords = [(node.lon, node.lat) for node in way.nodes]
            if len(coords) < 2: return
            geom = LineString(coords)
            if coords[0] == coords[-1] and len(coords) >= 4 and ('building' in targets or 'protected' in targets):
                poly = Polygon(coords)
                if poly.is_valid: geom = poly
            clipped = transform(forward, geom).intersection(area)
            if clipped.is_empty: return
            feature = {'type': 'Feature', 'geometry': mapping(transform(back, clipped)), 'properties': {'osm_id': way.id, **{k: tags[k] for k in ('name', 'waterway', 'highway', 'railway', 'bridge', 'width', 'building', 'boundary', 'protect_class') if k in tags}}}
            for target in targets: layers[target].append(feature)
        except (RuntimeError, ValueError):
            return

Extract().apply_file(str(source), locations=True)
for name, features in layers.items():
    (out / f'{name}.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':')))
    print(f'{name}: {len(features)}')
