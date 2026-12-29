# Smart Map Planner

Smart Map Planner is an early decision-support prototype for exploring road concepts, potential sunlight at a home window, and shaded walking routes. It helps residents and planners compare preliminary options on a map before undertaking field checks or commissioning professional analysis. Its estimates are not construction designs, land-ownership claims, or guarantees of access or shade.

The road planner currently covers Dakshina Kannada, Karnataka; the walking comparison covers four selected city pilots. Home sunlight uses the location and obstacles entered by the user. The app runs calculations in the browser using bundled geographic datasets and displays an OpenStreetMap base map.

## Run locally

Use Node.js 20.19 or later and Python 3 (for the access-filter test):

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Keep the terminal running while using the app. The OpenStreetMap base map needs internet access; drawing and calculations still work over a blank map if tiles cannot load.

## Plan a road

Select **Road**, choose two points inside the displayed Dakshina Kannada district boundary, and adjust the road purpose, lanes, right-of-way width and project type. Choose a new road or widening of an existing road, then review the route and calculate. The interface offers a Bantwal–Vittal example, route options when available, and a 3D terrain view for supported results.

The planner uses prepared district terrain, road-network and other geographic layers to explore possible routes; coverage and mapped features can be incomplete. The corridor overlay and area describe the whole right of way, including existing roads and rounded ends, not additional land to acquire. Route options and mapped constraints are preliminary estimates and need field verification, land records and engineering review.
## Check home sunlight

Select **Home sun**, click the map to place your home and choose the floor, window direction and date. For surrounding obstacles, enter an estimated height and footprint radius, select **Add obstacles**, zoom in and click each nearby building or tree. Select **Show sunlight estimate** to see the 10-minute timeline and March, June and December estimates. Choose a shadow time to see approximate ground shadows on the map.

The result is potential direct sun based on solar position, window direction and the obstacles you add. A circular footprint is assumed for each obstacle. Window height is assumed to be 1.5 m on floor 1, plus 3 m per additional floor. Unadded buildings and trees, window dimensions, terrain and weather are unknown. Without obstacles, the result is an open-sky upper estimate. Ground shadows on the map differ from window-height shadows. Dates and times use India Standard Time (IST).

## Shaded walking routes

Select **Route shade** and choose the 3 × 3 km Mangaluru, Udupi, Mysuru or Bengaluru pilot. Choose **Select A** and click inside the outlined area, then select B. Each point snaps to the nearest included street within 100 m. Areas outside the pilot show “Not available here yet”.

Choose an hour from 07:00 to 18:00 IST and select **Compare walking routes**. The comparison is precomputed for **15 April 2027**. The shortest walk is dashed grey. The shade-weighted route is dark blue with a white outline, and its sunny sections are pale yellow edged in blue. Select **Show streets** to view the network or **Show buildings and canopy** to view source features. Buildings with assumed heights have a different outline and report the assumption on hover. The optional obstacle control adds a missing building or tree to the shade calculation.

After comparing routes, select **Shadiest in 3D** or **Shortest in 3D** to view that walk and move through the available hours. The path colours, shade bar and estimated sunny minutes use the same hourly route samples; the selected walk stays fixed while the time changes. Minutes assume a walking speed of 5 km/h and exclude the unverified snap connectors. The isometric buildings use source footprints and modelled or assumed heights. Tree symbols represent sampled 16 m CHMv2 canopy cells rather than individual trees; projected shadows are illustrative and some surroundings are omitted for clarity.

The **Tree-cover freshness** layer covers the original smaller Mangaluru pilot only; Udupi, Mysuru and Bengaluru are not assessed, and the rest of the 3 × 3 km area is marked not assessed. It compares the pilot's Meta/WRI CHMv2 source imagery from 2020-02-11 with the newest Sentinel-2 L2A scene found to be clear over the pilot, dated 2026-12-21. Orange marks “tree cover may have changed”, purple marks “possible new greenery”, and grey marks cells not assessed. These are uncertain 10 m comparisons. Grass, seasonal changes, shadows and image alignment can produce flags. The layer does not change shade or routes.

To rerun the check with current imagery, install the Python packages in `requirements-data.txt` and run `npm run refresh:freshness`. It requires internet access and updates the saved overlay and dates. The app displays the last check; it is not a live feed. See [freshness method and limitations](docs/tree-freshness.md).

The routes follow OSM network segments and use `shaded metres + 2 × sunny metres` for the shade-weighted cost. The dashed connectors between your original clicks and the network are straight-line snap distances, not verified paths. The date was selected as the next 15 April after December 2026.

Shade is an estimate from Google Open Buildings footprints and 2023 modelled heights, plus Meta/WRI v2 canopy heights. Mangaluru has 22,708 footprints in its margin, of which 1,508 use the 3.66 m median assumed height; Udupi has 14,818, of which 676 use a 3.86 m median; Mysuru has 26,319, of which 605 use a 5.19 m median; Bengaluru has 26,769, of which 821 use a 5.71 m median. These heights are marked **assumed**. Shadows are calculated using a 2 m grid and a 200 m data margin. Weather, terrain, new construction, objects outside the margin and missing paths or trees are not accounted for. OSM access tags can be incomplete. Check conditions and access in person. See [the method and data sources](docs/shaded-routes-method.md).

## Current limits

The app does not establish new land requirements or ownership, home wind conditions, or provide construction-ready designs or PDF reports. Geographic layers and route estimates are incomplete and do not replace flood, slope, bridge or culvert engineering assessments. It also does not validate locations against India's official border. Road figures are early concepts and require a qualified engineer, site survey and land records before design, bidding or acquisition. Sunlight and shade estimates do not account for every obstruction or weather condition.

## Verify

```sh
npm test
npm run build
npm run typecheck
npm run lint
```

`npm ci` also installs the versioned pre-commit hook when Git metadata is available. Run `npm run setup:hooks` after cloning if necessary. Each commit runs the type check and lint check. The current TypeScript check covers `src/calculations.js` with JavaScript inference; ESLint checks JavaScript source, scripts and tests using a small set of correctness rules. Expand those checks as the codebase gains type annotations and stricter lint coverage.

The interface follows the blue and yellow palette in section 18 of `prd.md`. Map tiles are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Solar positions use SunCalc 1.9.0. The road corridor uses Turf and a buffered line with rounded ends.

## Project layout and data

- `src/` contains the interface, calculation, routing, solar and 3D modules.
- `public/` holds the prepared geographic data served to the browser.
- `scripts/` contains data preparation and refresh tools; some require the optional Python packages in `requirements-data.txt` and source data under the ignored `data/raw/` directory.
- `tests/` contains JavaScript and Python checks. `docs/data-sources.md`, `docs/shaded-routes-method.md` and `docs/city-expansion.md` describe sources, methods and coverage. `prd.md` records requirements and `DESGIN.md` is a separate design reference.

The prepared datasets are snapshots, not live maps. Respect the attribution and licensing described in the app and data documentation when redistributing or updating them.
