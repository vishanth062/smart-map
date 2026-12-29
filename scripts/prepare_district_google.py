#!/usr/bin/env python3
"""Extract existing Google Open Buildings shard candidates within district.

Centroid prefilter is buffered by 1 km; this cannot prove complete coverage by
this shard or of very large footprints. Output remains marked partial until the
shard inventory is verified.
"""
import csv
import gzip
import json
from pathlib import Path
from shapely.geometry import shape, Point, mapping
from shapely import wkt
from shapely.prepared import prep

source=Path('data/raw/pilot/3bb_buildings.csv.gz'); out=Path('data/raw/dakshina-kannada/google-buildings.ndjson'); temporary=out.with_suffix('.ndjson.part')
district=shape(json.loads(Path('data/raw/districts/dakshina-kannada-boundary.geojson').read_text())['features'][0]['geometry'])
margin=district.buffer(.01); area=prep(margin); west,south,east,north=margin.bounds
count=scanned=0
with gzip.open(source,'rt',newline='') as handle, temporary.open('w') as result:
    for row in csv.DictReader(handle):
        scanned+=1
        lon=float(row['longitude']);lat=float(row['latitude'])
        if not (west<=lon<=east and south<=lat<=north):continue
        if not area.covers(Point(lon,lat)):continue
        try:
            geom=wkt.loads(row['geometry'])
            if geom.is_valid and geom.intersects(district):
                result.write(json.dumps({'type':'Feature','geometry':mapping(geom),'properties':{'source':'Google Open Buildings','confidence':float(row['confidence'])}},separators=(',',':'))+'\n');count+=1
        except (ValueError,TypeError):pass
        if scanned%1000000==0: print(scanned,count,flush=True)
temporary.replace(out)
metadata={'source':'Google Open Buildings V3 shard 3bb','records_scanned':scanned,'footprints_retained':count,'s2_level4_cover':['3bb'],'licence':'CC BY 4.0','limitations':'Centroid prefilter includes a 1 km margin; exceptionally large intersecting footprints with centroids beyond it could be missed. Modelled footprints may be incomplete or wrong.'}
(out.parent/'google-extraction-complete.json').write_text(json.dumps(metadata))
print('scanned',scanned,'retained',count,flush=True)
