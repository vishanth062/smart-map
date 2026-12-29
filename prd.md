# PRD: Smart Map Planner for Roads and Homes (working title)

**One line:** Mark what you want to build or buy on a map, answer a few guided questions, and get a map-based answer: a possible road from A to B, or the sunlight and wind a flat is likely to get.

| | |
|---|---|
| Status | Draft v3, 23 December 2026 |
| Owner | Solo builder |
| Context | Build with Codex, 1-Month Build Challenge |
| Deadline | One month from workshop date: **[fill in]** |
| Road test area | SH 47, OSM relation 3789360, within Mandya district. A 15 km stretch remains to be confirmed after the continuity check. |
| Home test area | One neighbourhood in the same city or district: **[fill in]** |

Items marked **[fill in]** or **(assumption)** must be settled in week 1.

## 1. Problem

**Road contractors (B2B).** Before a detailed survey, it is hard to judge which route is practical, how many bridges it may need and how much land must be acquired. Mistakes here can add cost and delay.

**Home buyers (D2C).** A buyer often cannot tell how much sun or wind a specific flat will get, especially in another season or when nearby buildings block it.

Both questions depend on location, height and surroundings. The data exists but takes specialist skills to combine.

**Assumptions to test in week 1**

1. Contractors compare routes before a detailed survey and would use an early estimate.
2. Bridge count and land area are among the first things they need.
3. Buyers care enough about sunlight and wind to check before paying.

Talk to 2-3 contractors or civil engineers and 2-3 recent or current home buyers.

## 2. Users

| User | Request in their words |
|---|---|
| **B2B, primary: road contractor or bid engineer** | "I want to build a road from point A to point B." |
| **D2C, secondary: home buyer or tenant** | "I am buying a flat in this building, on this floor. How much sun and wind will I get?" |

## 3. Goals and non-goals

**Goals**

- Let users get an answer through simple guided questions instead of GIS tools.
- Give contractors up to three concept routes with bridges, land needed and risks.
- Give buyers sunlight hours and a wind-exposure rating for one flat.
- Show the source, assumptions and limits behind every result.

**Non-goals for v1**

- Construction-ready road or bridge design
- Exact earthwork, bridge or land cost
- Land ownership, survey numbers or legal acquisition advice
- Exact airflow or wind speed inside a flat
- AI inside the app (see section 19)
- Use outside India
- Road or home results for all of India; v1 calculates only in the prepared test areas
- Live flood warnings, accounts or payments

## 4. Guided questions

v1 has no AI inside the app. Fixed questions collect the inputs, and tested calculations produce every result.

- Show one question at a time beside the map.
- Update the map after each answer where possible.
- Skip questions that do not apply.
- Let the user go back and change any answer.
- Show a summary of all inputs, and calculate only after the user confirms it.
- Explain results with ready-made sentences filled with calculated values, for example: "This route has 2 likely bridges and needs about 20 hectares of new land."

### Map coverage

- The map opens on India, and users cannot pan or zoom out beyond it.
- Areas outside India are greyed out and cannot be selected.
- Areas with prepared data are outlined and labelled "Available now".
- Elsewhere in India, users can view the map but cannot run a check. The app says: "Results are not available here yet."
- Building search, route points and uploads outside India are rejected with a clear message.

## 5. B2B flow: road from A to B

1. The contractor chooses **Plan a road** and marks points A and B on the map.
2. The app asks for:
   - Road purpose and number of lanes
   - Total land width needed for the road (right of way)
   - New road, or widening an existing one?
   - Places the road must pass through or avoid
   - Priority: shortest, fewest bridges, least new land or lowest flood exposure
3. The contractor confirms the summary.
4. The app shows up to three concept routes.
5. For each route, the app shows length, likely bridges and culverts, estimated new land, steep stretches and past flooding.
6. The contractor edits a route live on the map and checks it again.
7. The contractor downloads a PDF report.

He can also skip route suggestions and sketch his own route from scratch.

## 6. D2C flow: sunlight and wind for a flat

1. The buyer chooses **Check a home**, picks the building on the map and enters the floor.
2. The app asks for:
   - Which side of the building is the flat on?
   - Which directions do the main windows or balcony face?
   - How many floors do this building and the closest buildings have, if the map does not know?
3. The buyer confirms the location, floor and directions on a 3D map.
4. The app shows direct-sun hours for summer, winter and the equinox, plus a wind-exposure rating.
5. The app explains the main reason, for example: "The tower to the west blocks the late-afternoon sun."

## 7. Features

### Release 1: road assistant (must have)

| ID | Feature | Done when |
|---|---|---|
| R1 | Guided road questions | Collects all required inputs one at a time and gets user confirmation before calculating. |
| R2 | Route options from A to B | Returns up to three distinct routes, or explains why no route was found. |
| R3 | Live sketching and editing | User can draw, drag, add or delete points, undo and redo. Length updates live. Old results are marked out of date after an edit. |
| R4 | Bridges and culverts | Shows numbered likely crossings on the map, with type, location, confidence and total count. |
| R5 | Land needed | Shows total road area, area on existing road and estimated new land in hectares and acres. |
| R6 | Risk by stretch | Marks low-lying, steep and previously flooded stretches, with reasons. Missing data shows as "No data". |
| R7 | PDF report | Includes map, inputs, route comparison, crossings, land estimate, sources and limits. |

### Release 2: home assistant (after the road gate in section 14)

| ID | Feature | Done when |
|---|---|---|
| H1 | Guided home questions | Collects and confirms building, floor, side and window directions. |
| H2 | Sunlight | Shows direct-sun hours per window direction for 21 March, 21 June and 21 December, plus shadows on a 3D map. |
| H3 | Wind exposure | Shows Low, Medium or High per window direction, with the main reason. |

### Should have

- **F1. Forecast alert:** daily rain check for a saved demo route
- **F2. Upload:** import a route as GeoJSON or KML

### Later

- AI assistant (section 19)
- Shaded walking paths and home flood history
- Official land-record links, where a state permits access
- Kannada, Hindi and other languages; voice input
- Several people editing one route
- More districts and cities

## 8. Calculation rules

Values are starting points **(assumption)**. A civil engineer should review the road rules.

### Route options

Find low-cost paths over the prepared terrain grid. Cost rises with steep ground, stream crossings, flood areas and new land. Buildings, large water bodies and mapped protected areas are avoided where possible, and any conflict is shown. The user's stated priority changes the weights. Weights are visible in the report.

### Bridges and culverts

A crossing is where the route meets a mapped or elevation-derived stream, a railway or a major road. Merge duplicates within 60 m.

| Estimated crossing length | Label |
|---|---|
| Up to 6 m | Likely culvert |
| Above 6 m to 60 m | Likely minor bridge |
| Above 60 m | Likely major bridge |
| Width unknown | Crossing, type to be checked on site |

- Confirm these length classes against current Indian Roads Congress guidance.
- Subtract existing mapped bridges only when the route reuses that road, and list them separately.
- Show the count as a range when some types are unknown, for example "2 bridges, plus 3 crossings to check".

### Land needed

1. Total road area = area of the route widened to the full right of way.
2. Estimated new land = total road area minus the mapped existing road corridor.

**Example:** a 10 km new road with a 20 m right of way covers 10,000 x 20 = 200,000 square metres, or 20 hectares (about 49 acres).

- Split the area by mapped land type, such as farm, built-up, forest or water, where data exists.
- Count mapped buildings inside the corridor.
- Never state who owns the land or whether it can be acquired.

### Risk flags

| Flag | Starting rule |
|---|---|
| Low-lying | 5 m or less above the nearest stream for at least 150 m |
| Steep along the road | Average gradient above 5% over 150 m |
| Steep across the road | Ground cross-slope of 25% or more |
| Past flooding | Stretch overlaps a mapped flood area |

Each 500 m stretch is **High** with past flooding plus a crossing or low-lying flag, or any three flags; **Medium** with past flooding alone or any two flags; otherwise **Low**. A crossing counts as a flag. Add **Incomplete** when a data layer is missing.

### Sunlight

Use the sun's position and 3D building shapes to test, every 10 minutes, whether direct sun reaches the chosen window direction. Assume 3 m per floor when height is unknown, and show that assumption. Results assume a clear sky.

### Wind exposure

Combine past prevailing wind direction, window direction, floor height and nearby buildings upwind. Mention possible cross-ventilation only when the user confirms openings on two sides. This is outside exposure, not indoor airflow.

## 9. Data

| Need | Candidate source | Check before use |
|---|---|---|
| Elevation and drainage | [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) and [HAND](https://registry.opendata.aws/glo-30-hand/) | Check terrain artefacts and compare HAND with known drainage before using the low-lying rule |
| Roads, buildings, waterways, rail and bridges | [Geofabrik Southern Zone](https://download.geofabrik.de/asia/india.html) and [GeoSadak rural roads](https://geosadak-pmgsy.nic.in/opendata/) | Check alignment, coverage and attribution separately |
| Culverts and existing corridor widths | Field inventory and road records | Keep validation observations separate. Distinguish paved width from right of way |
| Flood history | [Third-party NDEM archive](https://github.com/ramSeraph/india_natural_disasters/releases/tag/floods) | Verify provenance, dates, local coverage and reuse rights |
| Land cover | [ESA WorldCover](https://registry.opendata.aws/esa-worldcover-vito/) | Tree cover does not establish legal forest status |
| Protected areas | OpenStreetMap screening | Flag incomplete coverage and require official verification |
| Wind and forecast | [Open-Meteo](https://open-meteo.com/) | Check terms for intended use |
| Base map | [OpenFreeMap](https://openfreemap.org/) | Verify attribution, offline and PDF permissions |
| Boundaries | [Survey of India](https://onlinemaps.surveyofindia.gov.in/Digital_Product_Show.aspx) | Verify official outline, access and reuse |
| Building heights | [Google Open Buildings Temporal](https://sites.research.google/gr/open-buildings/temporal) and user corrections | Check dates and validate estimates locally |

Record source versions, dates, licences and pilot checks in [the data register](docs/data-sources.md).

## 10. Technical approach (proposed)

- **Frontend:** TypeScript, React
- **Map:** MapLibre GL JS with an OpenFreeMap base map, recoloured to the theme in section 18
- **Drawing and live editing:** Terra Draw
- **3D buildings and shadows:** deck.gl or Three.js, for the home assistant only
- **Backend:** Python, FastAPI, Shapely, Rasterio
- **Storage:** prepared map files; no user database in v1
- **CI:** lint, type checks and tests on every pull request

| Backend function | Purpose |
|---|---|
| `find_routes` | Return concept routes between confirmed points |
| `check_route` | Return crossings, land area and risk for any route |
| `check_sunlight` | Return sun hours for a confirmed flat |
| `check_wind` | Return the wind-exposure rating and reasons |

The backend validates every request and applies usage limits. Keep these functions separate from the screens so an AI assistant can call them later.

**Map limits:** v1 has no satellite view. OpenFreeMap has no uptime promise, so the demo needs a saved fallback.

**India lock:** set the map's maximum bounds to about 67-98° E and 6-37.5° N, which includes the island territories. Add a mask over areas outside India, and check locations on the server too, because the rectangle also covers parts of neighbouring countries.

**India's borders:** the whole country is visible in v1, so this must be settled before the public launch. Hide the base map's own international boundary lines and use an outline that matches the official Survey of India boundary. Check the reuse terms of that outline.

**Cost target:** ₹0 for the contest, using free data, open-source tools and free hosting tiers.

## 11. Quality, privacy and safety

- Route options for A-B distances up to 20 km return in under 30 seconds.
- An edited 20 km route is checked in under 10 seconds.
- The same inputs and data version give the same numbers.
- Routes and home locations are not stored by default.
- Risk is shown with text or icons as well as colour.

**Show on every road result:**

> Early concept only. Bridge and land figures are estimates. A qualified engineer, site survey and official land records are required before design, bidding or acquisition.

**Show on every home result:**

> Estimate based on mapped buildings and the details you entered. Weather, trees, new construction and indoor layout can change the result. Visit the home before deciding.

## 12. Testing and success measures

| Area | Test | Initial target |
|---|---|---|
| Crossings | Compare with real bridges and culverts on 10-20 km of road | Find at least 75% within 100 m; at least 60% of flags are real |
| Land area | Compare with hand-checked sample corridors | Within 5% for the same route and width |
| Sunlight | Compare with photos at 10 known times and places | Correct sun or shade in at least 8 |
| Wind | Compare the rating with simple hand-made cases | All expected cases pass |
| Guided questions | 3 contractors or engineers and 3 home buyers try it unaided | At least 5 of 6 finish |
| Result sentences | Check numbers against calculated results | 100% match |

Tune crossing rules on half the test road and report results on the other half. Publish actual results, including misses.

Automated tests must also cover route editing, missing data, the India boundary (including islands and border areas), areas without prepared data, each risk rule, changed answers and base-map failure.

## 13. Risks

| Risk | Response |
|---|---|
| Two products are too much for one month | Finish the road release first and apply the gate below |
| Free base map or hosting is unavailable | Saved map copy and sample results for the demo |
| Bridge count is treated as final | Show confidence, unknown crossings and the disclaimer |
| Land is mistaken for ownership data | Say "area estimate" and never name owners |
| India's borders are shown incorrectly | Use the official outline and check the map at every zoom level before launch |
| Building heights are missing | Ask the user and show the assumption |
| Flood or land-type data is unavailable | Show "No data" or change the test district in week 1 |

## 14. Plan

| Week | Lifecycle stages | Output |
|---|---|---|
| 1 | Understand, Plan | Interviews, test areas, data check, `AGENTS.md`, crossing check on one known road |
| 2 | Build | Road assistant: R1-R6 |
| 3 | Build, Test, Review | R7, accuracy checks, fixes; then H1-H2 if the gate passes |
| 4 | Test, Document, Ship, Automate | H3 if ready, F1, README, demo, release, Evidence Pack |

Confirm the eight official stage names with the workshop material.

**Day 7 check:** if most known crossings are not found, fix the data or change the test area.

**Day 17 gate:** start the home assistant only if R1-R6 work in the deployed app. Otherwise submit the road assistant and keep the home assistant on the roadmap.

**Cut order if late:** F2, H3, H1-H2, then reduce three route options to one. Keep a simple scheduled check so Automate is covered.

## 15. Codex evidence

Update `docs/evidence/log.md` during each session:

| Date | Stage | Task | Model | Effort | Why this choice | Result | Human correction | Commit/PR |
|---|---|---|---|---|---|---|---|---|

Planned use: Plan mode for route design, review on significant pull requests, a custom skill for accuracy checks, and a scheduled forecast or data check. Record only work that happened, including failures.

## 16. Business model after the challenge

- **B2B:** pay per road report, or a monthly plan for firms that bid often
- **D2C:** one free basic check, then a small fee for a detailed home report

Test prices with real users. Payments are outside v1.

## 17. Open questions

1. What is the workshop date and exact submission cutoff?
2. Which district, test road and neighbourhood will be used?
3. Which contractors, engineers and home buyers will give feedback?
4. Does the area have usable flood, land-type and building data?
5. Who will review the road rules?

## 18. Visual theme

Colours come from [Dictionary of Color Combinations](https://www.dictionaryofcolorcombinations.com/). The main pair is combination #60.

### Main colours

| Use | Colour | Hex | Combination |
|---|---|---|---|
| Buttons, headings, text, selected route | Dark Tyrian Blue | `#12354e` | #60 |
| Highlights, selected cards, sunlight | Pale Lemon Yellow | `#ffefae` | #60 |
| Page background | White | `#ffffff` | #55 |

### Map and result colours

| Meaning | Colour | Hex | Combination | Text on it |
|---|---|---|---|---|
| High risk | Pompeian Red | `#ab2439` | #30 | White |
| Medium risk | Yellow Orange | `#f99d1b` | #2 | Dark Tyrian Blue |
| Low risk | Mineral Gray | `#a2b0ad` | #30 | Dark Tyrian Blue |
| Water | Light Glaucous Blue | `#a5c8d1` | #119 | Dark Tyrian Blue |
| Wind | Benzol Green | `#00978d` | #54 | Deep Indigo `#051230` |

### Rules

- Aim for about 70% white, 20% dark blue and 10% yellow.
- Use Pale Lemon Yellow only as a fill, never for text, icons or thin lines on white. Outline sunlight areas in dark blue.
- Give the selected route a white outline so it stands out on the map.
- Use red and orange for risk only, always with a text label or icon.
- Do not use green for low risk, because it suggests "safe".
- Keep the base map muted so the route and results stand out.
- Text contrast must be at least 4.5:1.
- Use the same colours in the PDF report. v1 has a light theme only.

## 19. Future plan: AI assistant

Not part of v1. Consider it only after the guided version works and users ask for more flexibility.

**What it could add**

- Start from a plain request, such as "I want to build a road from A to B" or "I am buying a flat on the 7th floor of this building"
- Ask only for the details that are missing
- Answer follow-up questions, such as "Why not go around the lake?"
- Explain and compare results in simple language
- Support Kannada, Hindi and other languages, and voice input

**Rules**

- AI collects inputs and explains results. Fixed calculations still produce every number.
- AI must not invent locations, floors, widths, bridge counts, land area or sunlight hours.
- The user confirms the inputs before any calculation.
- Guided questions stay available if the AI is unavailable.
- Tell users what is sent to the AI provider.

**Add it when**

1. Road results meet the accuracy targets in section 12.
2. User feedback shows that guided questions are too limiting.
3. There is a monthly budget with usage limits.

**Test before release:** at least 27 of 30 sample requests collect the right inputs, with no invented values, and every number matches the calculated result.
