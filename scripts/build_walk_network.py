#!/usr/bin/env python3
"""Build the central Mangaluru walking graph from an OSM PBF extract."""
import argparse
import json
from pathlib import Path

BBOX = (74.8342, 12.8631, 74.8526, 12.8811)
FOOT_ALLOWED = {'yes', 'designated', 'permissive', 'official'}
FOOT_DENIED = {'no', 'private', 'use_sidepath', 'customers', 'delivery'}
ACCESS_DENIED = {'no', 'private', 'customers', 'delivery', 'permit', 'destination', 'agricultural', 'forestry'}
WALKABLE_HIGHWAYS = {'footway', 'pedestrian', 'path', 'steps', 'living_street', 'residential', 'unclassified', 'service', 'track', 'road', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'trunk', 'trunk_link', 'bridleway', 'cycleway'}

def permits_foot(tags):
    foot = tags.get('foot', '').lower().strip()
    access = tags.get('access', '').lower().strip()
    # Conditional restrictions require time-aware evaluation, which this pilot does not have.
    if 'foot:conditional' in tags or 'access:conditional' in tags:
        return False
    if tags.get('barrier') in {'wall', 'fence', 'retaining_wall', 'city_wall', 'hedge'} and foot not in FOOT_ALLOWED:
        return False
    if foot in FOOT_DENIED or (foot and foot not in FOOT_ALLOWED):
        return False
    if access in ACCESS_DENIED and foot not in FOOT_ALLOWED:
        return False
    return True

def walkable(tags):
    highway = tags.get('highway', '')
    if highway not in WALKABLE_HIGHWAYS or tags.get('area') == 'yes':
        return False
    if highway in {'cycleway', 'bridleway'} and tags.get('foot', '').lower() not in FOOT_ALLOWED:
        return False
    return permits_foot(tags)

def build(source, output, bbox=BBOX, name='Central Mangaluru walking network', boundary=None):
    import osmium
    from shapely.geometry import LineString, box, mapping, shape
    if len(bbox) != 4 or bbox[0] >= bbox[2] or bbox[1] >= bbox[3]:
        raise ValueError('Expected a bounding box in west, south, east, north order.')
    clip = box(*bbox) if boundary is None else shape(json.loads(Path(boundary).read_text())['geometry'])
    if clip.is_empty or not clip.is_valid or clip.geom_type != 'Polygon':
        raise ValueError('Boundary must be a valid GeoJSON Polygon feature.')
    if not clip.equals(clip.convex_hull):
        raise ValueError('Only convex boundaries are supported for network extraction.')
    bbox = clip.bounds
    blocked_nodes = set()
    features = []
    class Handler(osmium.SimpleHandler):
        def node(self, node):
            tags = dict(node.tags)
            if not permits_foot(tags):
                blocked_nodes.add(node.id)
        def way(self, way):
            tags = dict(way.tags)
            if not walkable(tags):
                return
            nodes = list(way.nodes)
            for i in range(len(nodes) - 1):
                a, b = nodes[i], nodes[i + 1]
                if a.ref in blocked_nodes or b.ref in blocked_nodes or not a.location.valid() or not b.location.valid():
                    continue
                if (max(a.lon, b.lon) < bbox[0] or min(a.lon, b.lon) > bbox[2]
                        or max(a.lat, b.lat) < bbox[1] or min(a.lat, b.lat) > bbox[3]):
                    continue
                original = LineString([(a.lon, a.lat), (b.lon, b.lat)])
                segment = original.intersection(clip)
                if segment.is_empty or segment.geom_type != 'LineString' or segment.length == 0:
                    continue
                coordinates = list(segment.coords)
                def key(c, node):
                    return f'n{node.ref}' if abs(c[0] - node.lon) < 1e-9 and abs(c[1] - node.lat) < 1e-9 else f'boundary:{way.id}:{i}:{c[0]:.8f},{c[1]:.8f}'
                props = {'way_id':str(way.id), 'segment':i, 'from':key(coordinates[0],a), 'to':key(coordinates[-1],b), 'highway':tags['highway']}
                for field in ('name','ref','foot','access','oneway:foot','foot:conditional','access:conditional'):
                    if field in tags: props[field] = tags[field]
                features.append({'type':'Feature','geometry':mapping(segment),'properties':props})
    Handler().apply_file(str(source), locations=True, idx='flex_mem')
    # Component IDs expose disconnected networks before routing is implemented.
    parent = {}
    def root(key):
        parent.setdefault(key, key)
        while parent[key] != key:
            parent[key] = parent[parent[key]]
            key = parent[key]
        return key
    for feature in features:
        a, b = feature['properties']['from'], feature['properties']['to']
        parent[root(a)] = root(b)
    roots = sorted({root(k) for k in parent})
    component_ids = {value: index for index, value in enumerate(roots)}
    for feature in features:
        feature['properties']['component'] = component_ids[root(feature['properties']['from'])]
    collection = {'type':'FeatureCollection', 'name':name, 'bbox':list(bbox), 'attribution':'© OpenStreetMap contributors, ODbL 1.0; Geofabrik Southern Zone 2026-12-23', 'features':features}
    Path(output).write_text(json.dumps(collection,separators=(',',':')))
    print(f'Wrote {len(features)} segments to {output}; {len(blocked_nodes)} restricted nodes were excluded.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source'); parser.add_argument('output')
    parser.add_argument('--bbox', type=float, nargs=4, metavar=('WEST', 'SOUTH', 'EAST', 'NORTH'), default=BBOX, help='Explicit extraction bounds in longitude/latitude; defaults to the existing pilot.')
    parser.add_argument('--name', default='Central Mangaluru walking network')
    parser.add_argument('--boundary', help='Clip to a GeoJSON Polygon feature instead of the bounding box.')
    args = parser.parse_args(); build(args.source,args.output,args.bbox,args.name,args.boundary)
