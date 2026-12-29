# Central Mangaluru walking-network data

`mangaluru-walk.geojson` is derived from the Geofabrik Southern Zone OSM extract dated 23 December 2026. The pilot rectangle is 74.8342–74.8526° E and 12.8631–12.8811° N, approximately 2 km by 2 km around central Mangaluru. The graph contains 2,281 segments. It is a filtered, clipped derivative, not a complete copy of OSM.

Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The source extract is available from [Geofabrik](https://download.geofabrik.de/asia/india/southern-zone/). The source PBF used locally is ignored in `data/raw/`. Attribution must remain visible when using the network.

The generator excludes motorway and motorway-link ways, explicitly prohibited foot access, private or prohibited general access unless foot access is explicitly allowed, selected restricted-access values, and conditional access tags that need time-aware evaluation. It excludes restricted nodes and certain blocking barriers. Cycleways and bridleways require an explicit foot permission. Other permitted highway classes are included according to their mapped tags. Untagged restrictions, gates, physical access and OSM errors are not verified. The graph has 12 connected components and records node IDs to preserve mapped topology. The route search honours explicit `oneway:foot` values. Other walking restrictions and physical conditions may be missing.

To rebuild with `osmium-tool`, Python 3, pyosmium and Shapely installed:

```sh
osmium extract --strategy=complete_ways --bbox=74.8342,12.8631,74.8526,12.8811 --output=data/raw/pilot/mangaluru.osm.pbf data/raw/south.pbf
python3 scripts/build_walk_network.py data/raw/pilot/mangaluru.osm.pbf public/pilot/mangaluru-walk.geojson
npm test
```

The shade data and building overlay in this directory are described in [the shaded-route method](../../docs/shaded-routes-method.md). Google Open Buildings and Meta/WRI canopy derivatives are attributed there and displayed in the map attribution.
