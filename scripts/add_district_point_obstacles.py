#!/usr/bin/env python3
"""Add OSM building and railway-yard nodes to existing compressed tiles.

A node marks a location, not a footprint. Its 10 m cell is conservatively
blocked; the true building or yard extent remains unknown.
"""
import gzip
import json
import math
from pathlib import Path
import osmium
from pyproj import Transformer
from shapely.geometry import Point, mapping, shape
from shapely.prepared import prep

raw=Path('data/raw/dakshina-kannada');out=Path('public/dakshina-kannada')
district=prep(shape(json.loads((out/'boundary.geojson').read_text())['geometry']))
project=Transformer.from_crs(4326,32643,always_xy=True).transform
features={'buildings':[],'railway_yards':[]}
class Nodes(osmium.SimpleHandler):
    def node(self,node):
        tags=dict(node.tags)
        if not (tags.get('building') not in (None,'no') or tags.get('railway')=='yard'):return
        try:
            location=Point(node.location.lon,node.location.lat)
            if not district.covers(location):return
            props={'osm_id':str(node.id),'osm_type':'node'}
            for key in ('name','building','railway'):
                if key in tags:props[key]=tags[key]
            feature={'type':'Feature','geometry':mapping(location),'properties':props}
            if tags.get('building') not in (None,'no'):features['buildings'].append(feature)
            if tags.get('railway')=='yard':features['railway_yards'].append(feature)
        except (RuntimeError,ValueError):return
Nodes().apply_file('data/raw/districts/dakshina-kannada.osm.pbf',locations=True)
updates={}
for name,records in features.items():
    source=raw/f'{name}.geojson';collection=json.loads(source.read_text());existing={(f['properties'].get('osm_type'),f['properties'].get('osm_id')) for f in collection['features']};collection['features'].extend(f for f in records if ('node',f['properties']['osm_id']) not in existing);source.write_text(json.dumps(collection,separators=(',',':')))
    for feature in records:
        x,y=project(*feature['geometry']['coordinates']);ix=math.floor(x/3840);iy=math.floor(y/3840);col=math.floor((x-ix*3840)/10);row=math.floor(((iy+1)*3840-y)/10)
        updates.setdefault(f'{ix}_{iy}',[]).append((name,feature,row,col))
for tileid,items in updates.items():
    binary=out/f'{tileid}.bin.gz';vector=out/f'{tileid}.json.gz'
    if not binary.exists() or not vector.exists():raise RuntimeError(f'Missing tile {tileid}')
    data=bytearray(gzip.decompress(binary.read_bytes()));vectors=json.loads(gzip.decompress(vector.read_bytes()))
    for name,feature,row,col in items:
        if not (0<=row<384 and 0<=col<384):raise RuntimeError(f'Invalid tile cell {tileid}')
        data[4+12*128*128+row*384+col]=1
        key=('node',feature['properties']['osm_id'])
        if not any((f['properties'].get('osm_type'),f['properties'].get('osm_id'))==key for f in vectors[name]):vectors[name].append(feature)
    for path,content in ((binary,bytes(data)),(vector,json.dumps(vectors,separators=(',',':')).encode())):
        temp=path.with_suffix(path.suffix+'.part')
        with temp.open('wb') as target:
            with gzip.GzipFile(filename='',mode='wb',fileobj=target,mtime=0) as compressed:compressed.write(content)
        temp.replace(path)
print('Added point obstacles:',{name:len(records) for name,records in features.items()},'tiles:',len(updates))
