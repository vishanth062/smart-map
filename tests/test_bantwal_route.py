import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('bantwal_route', Path(__file__).resolve().parents[1] / 'scripts/bantwal_route.py')
route = importlib.util.module_from_spec(spec)
try:
    spec.loader.exec_module(route)
    gis_available = True
except ModuleNotFoundError:
    gis_available = False

@unittest.skipUnless(gis_available, 'GIS dependencies unavailable')
class BantwalRouteTests(unittest.TestCase):
    def test_intervals_preserve_end_and_empty_input(self):
        self.assertEqual(route.intervals([False, True, True, False, True], 25, 115), [(25, 75), (100, 115)])
        self.assertEqual(route.intervals([], 25, 0), [])

    def test_prepared_comparison_has_no_missing_raster_samples(self):
        data = json.loads((route.BASE / 'balanced-route.json').read_text())
        for name in ('balanced', 'straight'):
            result = data[name]
            self.assertEqual(result['missing_elevation_samples'], 0)
            self.assertEqual(result['missing_hand_samples'], 0)
            self.assertGreater(result['length_km'], 15)
            self.assertGreaterEqual(result['flooded_km'], 0)
            self.assertLessEqual(result['steep_km'], result['length_km'])
            self.assertTrue(all(c['source'] == 'OSM waterway' for c in result['crossings']))
            self.assertEqual(result['geometry']['coordinates'][0], list(route.START))
            self.assertEqual(result['geometry']['coordinates'][-1], list(route.END))

if __name__ == '__main__': unittest.main()
