# Coastal district mapping comparison

This comparison uses the Geofabrik Southern Zone extract dated 23 December 2026, the Karnataka flood-event file and DataMeet's 2011 district boundaries. These values measure mapped coverage, not correctness. Data and licences are described in [the earlier feasibility report](../mnd211-rejected.md).

| District | Road km | Road length with ref | Road length with width or lanes | River / stream / canal / drain km per 100 km² | Bridge groups per 100 road km | Culvert records per 100 road km | Building objects | With height or levels | Flood records, deduplicated |
|---|---:|---:|---:|---|---:|---:|---:|---:|---:|
| Udupi | 8,434 | 8.0% | 7.0% | 23.9 / 3.3 / 0.9 / 0.1 | 5.09 | 0.32 | 14,461 | 0.58% | 7,709 |
| Dakshina Kannada | 7,571 | 12.4% | 9.1% | 19.6 / 3.3 / 0.2 / 0.2 | 4.12 | 0.73 | 47,454 | 1.12% | 1,552 |

Bridge groups are approximate, not a verified number of structures. Road bridge ways within 20 m were grouped transitively. There are 429 groups from 454 bridge ways in Udupi and 312 groups from 371 ways in Dakshina Kannada. Grouping may merge nearby separate bridges or leave one bridge in multiple groups. The original ungrouped rates, comparable to the previous Mandya row, are 5.38 and 4.90 records per 100 road km. The culvert rates count tagged objects, including waterway culverts away from roads, with no proximity grouping. They correspond to 27 and 55 records respectively. Of these, 26 and 50 are within 5 m of a mapped road; proximity alone does not confirm a road crossing.

Road length includes mapped highway lines except footways, paths, steps, cycleways, pedestrian routes, bridleways, corridors, platforms, racetracks and planned or construction ways. Ref, width and lanes percentages are weighted by length and use tags on individual ways. Both carriageways count separately. Waterway length uses the four exact OSM `waterway` tag values. Areas and lengths use EPSG:32643, and lines are clipped to the 2011 boundaries.

Buildings count tagged polygon and point objects, excluding `building=no`; separately mapped parts, duplicate objects and missing footprints can affect the figures. Udupi has 84 objects with a height or levels tag and Dakshina Kannada has 530. The `complete_ways` district extracts can omit incomplete relation geometry. As a check, the building-polygon counts in the extracts matched full Southern Zone reads for both districts before excluding `building=no` (14,426 and 47,399). GDAL reported malformed rings while reading the full source, so a match in counts alone does not prove that all geometry is complete.

Flood counts use the event layer only. Records intersecting a district are deduplicated by normalized geometry and start and end dates. Different dates remain separate. Udupi has 7,798 input records and Dakshina Kannada 1,588. These are polygon records, not distinct flood events. No correction for permanent water or the observation footprint was attempted for this district comparison.

## Mandya bridge sample

A reproducible random sample of 10 bridge-tagged road ways used seed 47. The [sample plot](mandya-bridge-sample.png) shows the sampled way in red, other bridge-tagged ways within 25 m in orange, and mapped waterways in blue. The [way IDs and tags](mandya-bridge-sample.txt) are saved for review. This was a visual inspection of OSM geometry, without ground-truth photographs.

Two sampled ways have a parallel bridge-tagged carriageway at the same mapped road crossing. Way 1354881638 is 15.85 m from way 1354881640, and way 1354881648 is 15.83 m from way 1354881646. Counting each way separately counts each crossing twice if the pair is treated as one crossing. The data does not establish whether each pair is one shared structure or two separate decks. The other eight samples had no second bridge-tagged road way within 25 m. This small sample cannot estimate district-wide duplication. The prior Mandya figure of 809 is a way count, not a count of distinct bridges.

## Inland highway search

No qualifying 15 km stretch was found in either district, so no coordinates are proposed. The search joined exactly connected ways with a state-highway ref or membership in a Karnataka state-highway road relation. It examined the continuous, nonbranching merged components at least 15 km long. Crossing counts use geometric intersections with mapped rivers, streams, canals and drains, combining points within 10 m along the road. The maximum found in any examined 15 km window was four for each district, below the requested ten. Windows were evaluated at crossing breakpoints, rather than on a fixed sampling grid.

For an additional inland screen, five locations on each window were compared with mapped coastline and required to lie 2–10 km away. Mapped coastline can be incomplete, and five samples do not establish the minimum distance along an entire route. The highway search is also not exhaustive for paths through branching components, missing relation members, ways without a usable ref, non-point overlaps or unmapped waterways. Relation 3796375 was excluded from relation-based assignment because its ref says SH50 while its name says SH52. Results do not prove that suitable stretches do not exist.

The [Udupi search log](udupi-route-search.txt) and [Dakshina Kannada search log](dakshina-kannada-route-search.txt) list the refs and continuous component lengths examined. No qualifying candidate geometry was generated.

## Files and commands

The district extracts and their boundary GeoJSON files are retained under ignored `data/raw/districts/`. Udupi's PBF is 3.0 MB and Dakshina Kannada's is 4.4 MB. Their SHA-256 hashes are respectively `c70f4dbcbb2c1d44d90c3a58c615f3a777c76d27c32fe0d68218585dbfee18b4` and `cb67fccd198f5c4a5a7b58d21ff427201beddf58db651e6239e7e66ec7c14b03`.

The district PBFs were created with osmium-tool 1.19.0 using `osmium extract --strategy=complete_ways --polygon=BOUNDARY --output=EXTRACT data/raw/south.pbf`. The [count script](coastal_counts.py), [bridge grouping script](bridge_clusters.py), [sample script](validate_bridges.py), [relation reader](relation_refs.py), and [route search](routes.py) record the processing. The scripts used Python with GeoPandas, Pyogrio, Shapely, Rasterio and PyArrow in `/tmp/mandya/lib`, and cached district layers in `/tmp/district-comparison/`. The sample plot depends on the earlier cached Mandya layers.
