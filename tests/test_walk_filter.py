import sys
import json
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from build_walk_network import permits_foot, walkable, build

class AccessTests(unittest.TestCase):
    def test_private_and_foot_access(self):
        self.assertFalse(walkable({'highway':'residential','access':'private'}))
        self.assertFalse(walkable({'highway':'path','foot':'no'}))
        self.assertFalse(walkable({'highway':'path','access':'no'}))
        self.assertFalse(walkable({'highway':'service','access':'customers'}))
        self.assertTrue(walkable({'highway':'path','access':'private','foot':'yes'}))
        self.assertTrue(walkable({'highway':'residential','access':'no','foot':'designated'}))
        self.assertFalse(walkable({'highway':'motorway','foot':'yes'}))
        self.assertFalse(walkable({'highway':'cycleway'}))
        self.assertFalse(permits_foot({'foot':'no','access':'yes'}))
        self.assertFalse(walkable({'highway':'path','access:conditional':'no @ (night)'}))
        self.assertFalse(permits_foot({'barrier':'wall'}))

    def test_network_clips_crossing_streets_to_polygon(self):
        try:
            import osmium  # noqa: F401
            import shapely  # noqa: F401
        except ImportError:
            self.skipTest('GIS dependencies are not installed')
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'source.osm').write_text('''<osm version="0.6"><node id="1" lat="0.5" lon="-1"/><node id="2" lat="0.5" lon="2"/><way id="3"><nd ref="1"/><nd ref="2"/><tag k="highway" v="residential"/></way></osm>''')
            (root / 'box.json').write_text(json.dumps({'type':'Feature','geometry':{'type':'Polygon','coordinates':[[[0,0],[1,0],[1,1],[0,1],[0,0]]]}}))
            build(root / 'source.osm', root / 'network.json', boundary=root / 'box.json')
            features = json.loads((root / 'network.json').read_text())['features']
            self.assertEqual(features[0]['geometry']['coordinates'], [[0,0.5],[1,0.5]])
            self.assertTrue(features[0]['properties']['from'].startswith('boundary:'))
            self.assertTrue(features[0]['properties']['to'].startswith('boundary:'))

if __name__ == '__main__':
    unittest.main()
