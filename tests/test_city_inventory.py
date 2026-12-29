"""Checks for selecting source tiles before preparing wider shade coverage."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))

try:
    from shapely.geometry import box
    from inventory_city_sources import canopy_tiles, height_tiles, inventory
except ImportError:
    box = None


@unittest.skipIf(box is None, 'GIS dependencies are not installed')
class CityInventoryTests(unittest.TestCase):
    def test_pilot_canopy_tile(self):
        self.assertEqual(canopy_tiles((74.8342, 12.8631, 74.8526, 12.8811)), ['1233032122'])

    def test_selects_intersecting_height_tiles(self):
        source = lambda x: {'uris': [f'{x}.tif'], 'affineTransform': {'translateX': x, 'translateY': 10, 'scaleX': 1, 'scaleY': -1}, 'dimensions': {'width': 10, 'height': 10}}
        manifest = {'name': 'example_EPSG_32643_2023', 'tilesets': [{'sources': [source(0), source(20)]}]}
        self.assertEqual(height_tiles(manifest, box(1, 1, 9, 9)), ['0.tif'])
        with self.assertRaises(ValueError):
            height_tiles({'name': 'wrong zone', 'tilesets': []}, box(1, 1, 9, 9))

    def test_refuses_margin_smaller_than_shadow_limit(self):
        with self.assertRaises(ValueError):
            inventory(box(74.8, 12.8, 74.9, 12.9), {}, 199)

    def test_manifest_prefix_is_concatenated_without_an_extra_slash(self):
        source = {'uris': ['a34_2023_06_30/tile.tif'], 'affineTransform': {'translateX': 400000, 'translateY': 1600000, 'scaleX': 1, 'scaleY': -1}, 'dimensions': {'width': 1000000, 'height': 1000000}}
        manifest = {'name': 'example_EPSG_32643_2023', 'uriPrefix': 'gs://example/geotiffs/3b', 'tilesets': [{'sources': [source]}]}
        result = inventory(box(74.84, 12.86, 74.85, 12.87), manifest, 200)
        self.assertEqual(result['height_tile_urls'], ['https://storage.googleapis.com/example/geotiffs/3ba34_2023_06_30/tile.tif'])


if __name__ == '__main__':
    unittest.main()
