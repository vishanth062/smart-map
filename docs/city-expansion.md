# Shade-routing expansion status

The current expansion targets four **3 × 3 km projected squares**, not city-wide
municipal boundaries. Their centres are Mangaluru (12.870, 74.843), Udupi
(13.341, 74.742), Mysuru (12.305, 76.655), and Bengaluru (12.975, 77.606),
in latitude, longitude order. A centre preview is in `city-centres.html`. The
exact square polygons and tile inventories are stored under the ignored
`data/raw/city-expansion/` directory. Each source inventory includes a 200 m
shadow margin. The inventories were regenerated after correcting an extra
slash in Google's manifest prefix.

The additional source files for all four squares total 4,053,217,764 bytes as
checked on 27 December 2026. The footprint shard and Mangaluru height and canopy
files are already local. This estimate includes canopy source-date metadata;
it does not include derived output files. All four 3 × 3 km pilots are enabled after shade coverage and routing tests.

The sources include the existing Geofabrik Southern Zone extract dated
23 December 2026 (© OpenStreetMap contributors, ODbL 1.0), Google Open Buildings
V3 footprints from 2023 and 2023 temporal building heights (CC BY 4.0), and
Meta/WRI CHMv2 canopy heights (CC BY 4.0, imagery © Vantor). Individual canopy
imagery dates and valid coverage must be checked against their tile metadata
before each square is enabled. These data do not establish access or ownership.
Footprint candidates are selected by centroid within a generous area around
each square before exact geometry clipping. An unusually large footprint whose
centroid lies beyond that candidate area could be missed.

For the Mangaluru square plus its 200 m margin, the CHMv2 source-date metadata
fully covers the area and indicates 11 February 2020. The prepared canopy and
height grids have no nodata pixels; 1,508 of 22,708 footprints use the 3.66 m
median assumed height. The 5,369-segment network has hourly shade samples for
07:00–18:00 IST on 15 April 2027. Freshness comparisons still cover only the
original smaller pilot; the rest is shown as not assessed.

Udupi is enabled. Its downloaded 2023 Google height tile is
`tile_pYB_Jr5LudQ.tif`; its CHMv2 tile is `1233032102.tif`. The prepared margin
has valid canopy and height raster pixels, and the accompanying CHMv2 metadata
covers that margin with imagery dates 8 December 2017 and 10 April 2018. Its 3,431 network segments have hourly shade samples for 07:00–18:00 IST on 15 April 2027. Of 14,818 footprints, 676 use the 3.86 m median assumed height. The network was built from the existing complete-ways Udupi district extract, itself made from `data/raw/south.pbf`; the full square is inside that extract’s district polygon. Freshness has not been assessed for Udupi.

The Udupi Google height tile was last modified 31 October 2024; its downloaded
MD5 `a09a3140fd4d58714ad6c3c9f9f8d58e` matches Google's published ETag. The
canopy tile was last modified 27 January 2026; its downloaded MD5 is
`b4b94a6a1ca376be8f4839679e0b3ea6`. The S3 ETag is multipart, so it was not
used as a direct MD5 comparison.

Mysuru is enabled. The 5,720-segment network was extracted from the existing
Southern Zone PBF. Its 200 m margin has valid canopy and height pixels, and
CHMv2 metadata covers the margin with imagery from 15 and 16 February 2020.
The 2023 Google height tile `tile_LHstgJQD8P8.tif` matched its published MD5
`ab1c6b53cd0b1911669e14f97b22cdfd` and was last modified 31 October 2024.
The CHMv2 tiles are `1233033201.tif` and `1233033210.tif`. Of 26,319
footprints, 605 use the 5.19 m median assumed height. Hourly shade is available
for every segment; freshness has not been assessed.

Bengaluru is enabled. The 12,170-segment network was extracted from the
existing Southern Zone PBF. Its 200 m margin has valid canopy and height pixels,
and the CHMv2 source metadata covers the margin with imagery from 28 December
2019. The 2023 Google height tile `tile_hXqKtZuLh78.tif` matched its published
MD5 `3e679d9ee375e73205bd7ef57eff56d4` and was last modified 31 October 2024.
CHMv2 tile `1233033120.tif` was last modified 13 January 2026. Of 26,769
footprints, 821 use the 5.71 m median assumed height. Hourly shade is available
for every segment; freshness has not been assessed.

Shade routing is available in the four 3 × 3 km pilots. None of the
four cities is covered city-wide. Do not reuse shade masks outside their source area.

The local Geofabrik Southern Zone extract contains the four requested cities.
`scripts/build_walk_network.py` now accepts an explicit WGS84 bounding box for
preparing larger extracts; its output can be clipped to a convex polygon or rectangle, not a
municipal boundary. The OSM extract contains an administrative relation for
Bengaluru, but the matching search did not find municipal relations for the
other three cities. Their boundaries still need to be sourced and checked.
The extracted Bengaluru relation is OSM relation `7902476`, tagged as the
Greater Bengaluru metropolitan area; its polygon is saved at
`data/raw/city-expansion/boundaries/bengaluru.geojson`.

The original Google 2.5D height raster and Meta/WRI CHMv2 canopy raster cover
the Mangaluru pilot and margin, not all four cities. The saved 2023 Google zone 43N
manifest is in ignored `data/raw/city-expansion/`; the original pilot uses
`tile_9ynd_Uh8TR4.tif` and canopy tile `1233032122.tif`. The new inventory
script takes an actual city polygon, selects intersecting height tiles and
conservatively lists CHMv2 tiles for its bounding box plus a 200 m margin:

```sh
python3 scripts/inventory_city_sources.py city-boundary.geojson \
  data/raw/city-expansion/google-3b-2023-manifest.json > tile-inventory.json
```

For that Bengaluru relation, the inventory identifies 11 Google height tiles
and four CHMv2 tiles. The inventory is saved in
`data/raw/city-expansion/bengaluru-inventory.json`; these are required inputs,
not verified full coverage.

The inventory does not download the listed files or verify valid pixels.
The four squares have prepared and checked sources, networks and shade coverage. Freshness coverage remains incomplete even for the
enabled areas. The current 2 m grid and browser routing implementation were
designed for a small pilot; tiling and performance work are needed for full
municipal areas, especially Bengaluru. Availability must only be enabled
after complete hourly shade data exists for every routable segment.

For a rectangular network extraction from an already clipped OSM PBF:

```sh
python3 scripts/build_walk_network.py input.osm.pbf output.geojson \
  --bbox WEST SOUTH EAST NORTH --name 'City walking network'
```

Keep raw source files out of Git. Record the boundary source and date, and
validate access restrictions, gaps, source masks and the 200 m margin before
publishing any expanded area.
