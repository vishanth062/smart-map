# Mangaluru shaded-walk pilot

The same routing and shade method is used for the other enabled 3 × 3 km
areas. Their individual source dates, coverage and assumed-height counts are
recorded in [the expansion status](city-expansion.md).

## What the map shows

The pilot is a 3 × 3 km UTM zone 43N square centred at 12.870° N, 74.843° E. Points outside it show “Not available here yet”. A and B snap to the nearest included segment within 100 m. The dashed connectors to the snapped points are straight-line distances and are not verified walking paths.

Dijkstra searches the filtered OSM graph for the shortest path and for the lowest-cost path. Shade-route cost is `shaded metres + 2 × sunny metres`. The route lines only follow graph segments. A white-outlined dark-blue line is the shade-weighted route, yellow on blue indicates its estimated sunny parts, and the dashed grey line is the shortest route. Roads used by both routes overlap visually. Missing paths, incomplete access tags, gates and changed conditions can still make a mapped route unusable.

## Source data

- **Walking network** — OpenStreetMap, Geofabrik Southern Zone extract dated 23 December 2026. Motorways, explicitly forbidden foot access and restricted general access without explicit foot permission are excluded. Conditional access is conservatively excluded. The graph has 5,369 segments and 16 components. Foot one-way tags are respected. © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
- **Footprints** — [Google Open Buildings V3](https://sites.research.google/gr/open-buildings/), S2 shard `3bb_buildings.csv.gz`, last modified 23 June 2023. The 4,834,435,913-byte shard matched MD5 `411cbc683e7ca9e05578e32ac74068df`. Centroids within an expanded bounding box were selected before their geometries were intersected with the pilot plus a 200 m margin. The margin contains 22,708 footprint features. Google offers CC BY 4.0 or ODbL; this derivative uses CC BY 4.0.
- **Building heights** — [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/), 2023 UTM-zone-43 tile `tile_9ynd_Uh8TR4.tif`, last modified 31 October 2024. MD5 `8319a1b9c1230a8c3661823881228fbc` matched. This is a modelled raster, not a measurement for each building. The mean positive height pixels within each footprint are assigned to it. For 1,508 footprints without usable height pixels, the pilot median of the other modelled heights, **3.66 m**, is used as an assumption. These footprints have `height_status: assumed` and are highlighted when **Show buildings and canopy** is enabled. Building alignment and imagery dates can differ. Google offers CC BY 4.0 or ODbL; this derivative uses CC BY 4.0.
- **Trees** — [Meta/WRI canopy height v2](https://registry.opendata.aws/dataforgood-fb-forestsv2/), tile `1233032122.tif`, last modified 11 February 2026. The tile was readable, and its validity mask covered all pixels in the prepared pilot margin. Canopy heights are model estimates, and source imagery is © Vantor. Data is CC BY 4.0. An earlier v1 tile and its downloaded validity mask had no valid pilot pixels; v1 was not used.

The OpenStreetMap network, Google footprints and estimated heights, and Meta/WRI canopy data do not establish property boundaries or current access. Buildings, paths and trees can be missing or misclassified. **Estimated shade. Paths and trees may be missing.**

## Shade calculation

15 April **2027** was selected as the next 15 April after the project date in December 2026. Times are India Standard Time. Solar positions come from SunCalc 1.9.0 at the pilot centre. The model uses a 2 m projected grid and samples each street segment at intervals no greater than 2 m. For each hour from 07:00 through 18:00, rays are traced toward the sun at 1 m intervals through building and canopy heights. A sample under a nonzero canopy pixel is shaded even when the sun is high. Shadows from objects farther than 200 m away, terrain, cloud, tree seasonality, overhangs and changes since the imagery are not modelled. A 2 m grid can miss narrow features.

`public/pilot/mangaluru-shade.json` stores 12 hourly shaded shares for each of the 5,369 segments, plus per-sample bit masks so that route parts can be coloured and partial snapped segments scored. Missing canopy pixels cause preprocessing to fail rather than being silently counted as sunny. The actual sampled v2 margin has full mask coverage. Added circular obstacle corrections are optional and only add modelled shade; they do not remove existing source shade.

## Reproduction status

The 3 km data was generated from local, ignored intermediate files. The scripts accept MAPS_RAW and MAPS_PUBLIC to select working directories; raster preparation also accepts MAPS_BOUNDARY, MAPS_CANOPY and MAPS_HEIGHT. Supply the polygon-clipped network and a complete footprint-candidate CSV before running shade precomputation. The commands below retain the earlier pilot defaults and must not be used unmodified to regenerate the expanded data.

## Earlier pilot commands

Raw files are retained under ignored `data/raw/pilot/`. Processing requires Python 3 and the libraries in `requirements-data.txt`, plus Node.js for solar positions. Install the data tools with `python3 -m pip install -r requirements-data.txt`. `scripts/prepare_pilot_rasters.py` and `scripts/prepare_pilot_buildings.py` create the 2 m surfaces and footprint overlay. `scripts/sun_positions.mjs` creates solar positions for the chosen date. `scripts/precompute_pilot_shade.py` creates the saved hourly data, and `scripts/render_canopy.py` makes the optional map overlay. The expansion uses the locally retained candidate CSV; the original pilot candidate CSV was produced by streaming the verified Google shard and retaining centroid coordinates within 12.84–12.90° N and 74.81–74.88° E before exact geometric clipping. A footprint with a centroid outside that broad prefilter could be missed even if it intersected the margin.

```sh
node scripts/sun_positions.mjs 2027-04-15 > data/raw/pilot/sun_positions.json
python3 scripts/prepare_pilot_rasters.py
python3 scripts/prepare_pilot_buildings.py
python3 scripts/precompute_pilot_shade.py
python3 scripts/render_canopy.py
npm test
npm run build
```

`npm test` checks routing, access tags, solar directions, and network geometry. GIS preprocessing tests require NumPy and PyProj; they are skipped if unavailable. They were run with those libraries installed for this build.
