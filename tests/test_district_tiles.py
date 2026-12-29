import gzip
import importlib.util
import json
import math
from pathlib import Path
import unittest

HAS_GIS = all(importlib.util.find_spec(name) for name in ('numpy','pyproj'))
if HAS_GIS:
    import numpy as np
    from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'dakshina-kannada'

@unittest.skipUnless(HAS_GIS, 'GIS dependencies unavailable')
class DistrictTileTests(unittest.TestCase):
    def test_all_tiles_have_complete_dem_hand_and_land_values(self):
        manifest = json.loads((ROOT / 'manifest.json').read_text())
        self.assertEqual(manifest['resolution_m'], 30)
        self.assertEqual(manifest['obstacle_resolution_m'], 10)
        self.assertEqual(manifest['encoding'], 'gzip')
        self.assertIn('Google Open Buildings 3bb', manifest['building_sources'])
        cells = 128 * 128
        valid_total = 0
        for tile in manifest['tiles']:
            with self.subTest(tile=tile['id']):
                payload = gzip.decompress((ROOT / f"{tile['id']}.bin.gz").read_bytes())
                self.assertEqual(payload[:4], b'DKT1')
                self.assertEqual(len(payload), 4 + 12*cells + 384*384)
                dem = np.frombuffer(payload, dtype='<f4', offset=4, count=cells)
                hand = np.frombuffer(payload, dtype='<f4', offset=4+4*cells, count=cells)
                land = np.frombuffer(payload, dtype='u1', offset=4+8*cells, count=cells)
                valid = np.frombuffer(payload, dtype='u1', offset=4+11*cells, count=cells).astype(bool)
                self.assertEqual(int(valid.sum()), tile['valid_cells'])
                self.assertTrue(np.isfinite(dem[valid]).all())
                self.assertTrue(np.isfinite(hand[valid]).all())
                self.assertFalse((hand[valid] == -9999).any())
                self.assertFalse((land[valid] == 0).any())
                self.assertTrue((ROOT / f"{tile['id']}.json.gz").is_file())
                valid_total += int(valid.sum())
        self.assertGreater(valid_total, 5_000_000)

    def test_mapped_yard_node_is_blocked_without_claiming_its_extent(self):
        lon, lat = 74.8078986, 12.945576
        x, y = Transformer.from_crs(4326, 32643, always_xy=True).transform(lon, lat)
        ix, iy = math.floor(x/3840), math.floor(y/3840)
        col, row = math.floor((x-ix*3840)/10), math.floor(((iy+1)*3840-y)/10)
        tile_id = f'{ix}_{iy}'
        payload = gzip.decompress((ROOT / f'{tile_id}.bin.gz').read_bytes())
        self.assertEqual(payload[4+12*128*128+row*384+col], 1)
        features = json.loads(gzip.decompress((ROOT / f'{tile_id}.json.gz').read_bytes()))
        self.assertTrue(any(f['properties'].get('osm_type') == 'node' and f['properties'].get('osm_id') == '3358123683' for f in features['railway_yards']))

if __name__ == '__main__':
    unittest.main()
