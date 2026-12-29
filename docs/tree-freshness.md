# Tree-cover freshness check

The comparison covers the central Mangaluru pilot rectangle. It was checked at **2026-12-25 06:56 UTC**. The app shows the saved result and does not query imagery live.

## Source dates

- **Canopy** — Meta/WRI CHMv2 tile `1233032122.tif`. Its [source-imagery metadata](https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/metadata/1233032122.geojson) assigns the entire pilot rectangle to imagery acquired **2020-02-11**. This is the image date, not the tile's publication date. The v2 canopy tile already used by the shade model remains unchanged. [CHMv2 dataset](https://registry.opendata.aws/dataforgood-fb-forestsv2/).
- **Recent image** — [Earth Search Sentinel-2 L2A item `S2B_43PDQ_20261221_0_L2A`](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_43PDQ_20261221_0_L2A), acquired **2026-12-21 05:35:26 UTC**. It was the newest returned item at the check time whose footprint covers the pilot. Its scene-classification layer had 10,100 pixels touching the pilot, with no pixels classified as cloud, cirrus, cloud shadow, snow, defective, no-data or unclassified. The 46 dark-area pixels were excluded from the NDVI comparison. The classification can miss clouds and is not ground truth.

## Comparison

Red B04 and near-infrared B08 are used at their native **10 m** grid. NDVI is `(NIR − red) / (NIR + red)`. The item reports `earthsearch:boa_offset_applied=true`; its COG values are scaled by 0.0001 without subtracting the advertised offset a second time. Earth Search has documented inconsistent offset metadata for some scenes in its [offset issue](https://github.com/Element84/earth-search/issues/9). The refresh script refuses a newer-baseline scene if its offset status is not verified.

CHMv2 pixels at least 2 m high are treated as tree-height canopy and aggregated to the 10 m grid. These are screening thresholds, not a validated change-detection model.

- **Tree cover may have changed** — at least 50% tree-height canopy and NDVI below 0.20. The current run flags 2,294 cells.
- **Possible new greenery** — no tree-height canopy and NDVI at least 0.50. The current run flags 303 cells. Grass, crops and other vegetation can satisfy this rule; it does not add trees.
- **Not assessed** — 184 pilot cells without usable comparison data, including dark-area pixels. They are shown separately rather than treated as unchanged.

The remaining 39,816 cells with valid inputs were assessed, including the flagged cells. SCL classes 4 and 5 were scored. Water, dark areas and other classifications were excluded. The flags are uncertain. Tree shadows, seasonal differences between February and December, urban mixed pixels, imagery misalignment and classification errors can all produce apparent changes. No shade values or route costs are modified from this comparison.

## Re-run

Install `requirements-data.txt`, then run `npm run refresh:freshness` with internet access. The script queries Earth Search in descending acquisition time, checks the SCL over the whole pilot, and writes the 10 m NDVI GeoTIFF under ignored `data/raw/pilot/`. It writes the uncertainty overlay and metadata under `public/pilot/`. It does not regenerate shade. The shade file's SHA-256 before and after this run was `1dddb5951b6ccdc4bd2d20ffd1f997b01b22ddcadb81f3ac001919ea50c5ddb9`.
