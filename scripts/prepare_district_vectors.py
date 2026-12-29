#!/usr/bin/env python3
"""Prepare district OSM road segments and mapped constraints for tiled routing.

Only mapped data are represented; missing OSM buildings, yards and road access
remain unknown. The output is intermediate data, not a public route design.
"""
import json
from pathlib import Path
import osmium
from shapely.geometry import shape, Point, LineString, Polygon, mapping
from shapely import wkb
from shapely.prepared import prep

ROOT=Path('data/raw/dakshina-kannada'); ROOT.mkdir(parents=True,exist_ok=True)
district=shape(json.loads(Path('data/raw/districts/dakshina-kannada-boundary.geojson').read_text())['features'][0]['geometry'])
prepared=prep(district)
records={k:[] for k in ('roads','waterways','railways','buildings','railway_yards')}
road_types={'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','service','road','track'}
denied={'private','no','customers','delivery','permit','agricultural','forestry'}
class Extract(osmium.SimpleHandler):
    def node(self,node):
        tags=dict(node.tags)
        if not (tags.get('building') not in (None,'no') or tags.get('railway')=='yard'):return
        try:
            location=Point(node.location.lon,node.location.lat)
            if not prepared.covers(location):return
            props={'osm_id':str(node.id),'osm_type':'node'}
            for key in ('name','building','railway'):
                if key in tags:props[key]=tags[key]
            if tags.get('building') not in (None,'no'):records['buildings'].append({'type':'Feature','geometry':mapping(location),'properties':props})
            if tags.get('railway')=='yard':records['railway_yards'].append({'type':'Feature','geometry':mapping(location),'properties':props})
        except (RuntimeError,ValueError):return
    def way(self,way):
        tags=dict(way.tags); nodes=list(way.nodes)
        try:
            coords=[(n.lon,n.lat) for n in nodes]
            if len(coords)<2:return
            line=LineString(coords)
            if not district.intersects(line): return
            props={k:tags[k] for k in ('name','ref','highway','waterway','railway','bridge','tunnel','layer','oneway','access','vehicle','motor_vehicle','width','building','landuse','service','junction','access:conditional','vehicle:conditional','motor_vehicle:conditional','oneway:conditional') if k in tags}
            props['osm_id']=str(way.id)
            is_road=tags.get('highway') in road_types and tags.get('area')!='yes' and tags.get('access') not in denied and tags.get('vehicle') not in denied and tags.get('motor_vehicle') not in denied and not any(k in tags for k in ('access:conditional','vehicle:conditional','motor_vehicle:conditional'))
            if is_road:
                for i in range(len(nodes)-1):
                    segment=LineString(coords[i:i+2])
                    if not segment.length or not prepared.covers(segment):continue
                    records['roads'].append({'type':'Feature','geometry':mapping(segment),'properties':{**props,'from':str(nodes[i].ref),'to':str(nodes[i+1].ref)}})
            if tags.get('waterway') in {'river','stream','canal','drain','ditch'}: records['waterways'].append({'type':'Feature','geometry':mapping(line),'properties':props})
            if tags.get('railway') in {'rail','light_rail','narrow_gauge','tram'}:records['railways'].append({'type':'Feature','geometry':mapping(line),'properties':props})
            if len(coords)>=4 and coords[0]==coords[-1]:
                poly=Polygon(coords)
                if not poly.is_valid or poly.is_empty:return
                if tags.get('building') not in (None,'no'):records['buildings'].append({'type':'Feature','geometry':mapping(poly),'properties':props})
                if tags.get('landuse')=='railway' or tags.get('railway')=='yard':records['railway_yards'].append({'type':'Feature','geometry':mapping(poly),'properties':props})
        except (RuntimeError, ValueError):return
    def area(self,area):
        # Multipolygon relations are not represented by closed-way processing.
        if not area.from_way():
            tags=dict(area.tags)
            if not (tags.get('building') not in (None,'no') or tags.get('landuse')=='railway' or tags.get('railway')=='yard'):return
            try:
                geom=wkb.loads(osmium.geom.WKBFactory().create_multipolygon(area),hex=True)
                if not geom.is_valid or not geom.intersects(district):return
                props={'osm_id':str(area.orig_id()),'osm_type':'relation'}
                target='buildings' if tags.get('building') not in (None,'no') else 'railway_yards'
                records[target].append({'type':'Feature','geometry':mapping(geom),'properties':props})
            except (RuntimeError,ValueError):return
Extract().apply_file('data/raw/districts/dakshina-kannada.osm.pbf',locations=True,idx='flex_mem')
for name,features in records.items():
    (ROOT/f'{name}.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':')))
    print(name,len(features),flush=True)
