#!/usr/bin/env python3
"""Clip existing dated NDEM archive polygons; absence is not flood-free coverage."""
import json
from pathlib import Path
import pyarrow.parquet as pq
from shapely import from_wkb
from shapely.geometry import shape, mapping

area = shape(json.loads(Path('public/bantwal-vittal/area.geojson').read_text()))
features = []
for batch in pq.ParquetFile('data/raw/NDEM_KA_Floods_Inundation.parquet').iter_batches(columns=['geometry','from_time','to_time','bbox']):
    for row in batch.to_pylist():
        bbox = row['bbox']
        if not bbox or bbox['xmax'] < area.bounds[0] or bbox['xmin'] > area.bounds[2] or bbox['ymax'] < area.bounds[1] or bbox['ymin'] > area.bounds[3]: continue
        geom = from_wkb(row['geometry'])
        if geom.intersects(area):
            clipped = geom.intersection(area)
            features.append({'type':'Feature', 'geometry':mapping(clipped), 'properties':{'from_time':row['from_time'], 'to_time':row['to_time']}})
Path('public/bantwal-vittal/floods.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':')))
print(f'{len(features)} event polygons; dates: {sorted(set(f["properties"]["from_time"] for f in features))}')
