# SH 47 data feasibility

24 December 2026. The pilot is SH 47, [OSM relation 3789360](https://www.openstreetmap.org/relation/3789360), within the 2011 Mandya district boundary. The earlier [MND 211 assessment](mnd211-rejected.md) is retained as a rejected option.

## Continuity check — stopped

The downloaded Southern Zone extract contains the relation and all 63 member ways. Twenty-one intersect the district boundary. Their geometric union yields three disconnected line components, approximately 29.88 km, 16.16 km and 13.67 km long. Relation members are not ordered along the road, so consecutive relation-list positions cannot be treated as consecutive road segments.

One break occurs between way 1462743818 at 76.6816739 E, 12.6545311 N and way 782013394 at 76.6818299 E, 12.6546927 N, approximately 22.75 m apart in UTM zone 43N. The next component ends near 76.616367 E, 12.761826 N, while the northern component begins near 76.5960583 E, 12.7632416 N. These breaks have not been explained or verified as roads outside the relation. The district clipping and OSM source geometry should be checked before interpreting them as actual physical gaps.

The requested 15 km stretch, start and end coordinates, map, crossing inventory, elevation comparison, and flood overlaps remain pending the continuity investigation. No route predictions were produced. The old [MND 211 map](feasibility/map.png) belongs to the rejected option and does not show SH 47 continuity.

## Data and reproducibility

The raw downloads now reside in `data/raw/`, which is ignored by `.gitignore`. The data sources, dates, licences and initial district clips are documented in the [rejected-option report](mnd211-rejected.md). The continuity check used the downloaded PBF and the existing district boundary. Its script is [sh47-gap-check.py](feasibility/sh47-gap-check.py), originally run with the temporary GIS environment under `/tmp/mandya/lib`. The geometry component lengths were calculated from district-clipped OSM lines using GeoPandas, Shapely `unary_union` and `linemerge` in EPSG:32643.
