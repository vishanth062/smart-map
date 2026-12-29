# Smart Map Planner gap analysis

Review of [draft v3](../prd.md) and [the design reference](../DESGIN.md). These recommendations are proposed changes. No field data, engineering classifications, or licence terms were verified.

## Decisions before the road build

| Priority | PRD sections | Gap and consequence | Proposed decision or acceptance check |
|---|---|---|---|
| Critical | 1, 9, 14, 17 | The deadline, pilot locations, reviewers and reference data are unresolved. The Day 7 check depends on all four. | Confirm the cutoff, select a 10–20 km road with a verified crossing inventory, book an engineer and record layer coverage, dates, permitted uses and gaps in `docs/data-sources.md`. |
| Critical | 7–8, 12 | R4 applies one length table to streams, railways and major roads. A narrow railway intersection could be labelled a culvert. A 60 m merge can collapse nearby distinct features. | Separate water and transport intersections. Merge only duplicate observations of the same crossing. Define how span and confidence are estimated. Use unclassified markers until reviewed. Test two different features 40 m apart. |
| Critical | 5, 7–8 | R5 requires a new-land figure even when existing corridor widths are missing. Total area can be mistaken for new land. | Subtract only the union of existing corridor areas intersecting the proposed corridor. Show total area and mark new land unknown where overlap cannot be estimated. Disable least-new-land ranking there. |
| Critical | 4–5, 8, 10 | Endpoint validation alone allows routes to leave the prepared area. User exclusions and routing preferences have no clear precedence. | Validate the full route and corridor on the server after generation, sketching, editing or import. Treat explicit exclusions as mandatory. Explain infeasible requests. Specify grid resolution, priority weights, tie-breaking and route similarity before promising alternatives. |
| Critical | 7–8, 11 | Missing flood history can produce both “Low” and “Incomplete.” Users could interpret missing evidence as low exposure. | Show observed flags and missing layers separately. Withhold a definitive Low rating when evidence is incomplete. Define how 150 m events crossing 500 m boundaries and the last partial stretch are scored. |

## Make the release gates measurable

- **Day 7 (§§12, 14)** Replace “most” with a documented feasibility check on the tuning half. Use the draft targets of 75% recall and 60% precision as provisional thresholds. Match predictions one-to-one within 100 m. Define which crossing types count and report raw counts. Reserve the other half for final validation.
- **Day 17 (§§7, 11–14)** R1–R6 can work while the required PDF and accuracy checks remain unfinished. Start home work only after a deployed road run passes the held-out targets, the 5% area check and the PDF review. If results miss targets, report the misses and prioritize road fixes.
- **Usability (§12)** The combined 5/6 target cannot evaluate a road-only release. Record outcomes separately for each audience. A proposed road pilot target is 3/3 completing route creation, editing, recalculation and export unaided.
- **Performance and reproducibility (§§10–11)** Define a benchmark environment, cold-start handling and a sample of 20 km cases. Record timing against both limits. Include data version, rule version, inputs and weights in the PDF. Block stale exports after any input change.

## Remaining scope decisions

- **Home (§§6–8, 12)** A floor and direction do not locate a window on a facade. Capture a window point and height, specify local time and floor numbering, and define wind history, scoring thresholds and missing-height behaviour. Ask about openings on two sides before discussing cross-ventilation. Allow validation on photo dates beyond the three display dates.
- **Privacy and automation (§§7, 11, 14)** Use a fixed demo route for scheduled checks. Specify whether logs, reports and temporary files retain coordinates and when they expire.
- **Design (§18)** The monochrome reference conflicts with the map palette. Use section 18 for map, interface and PDF colours, and retain compatible layout guidance from the reference.
- **Launch (§§9–10, 13)** Verify boundary coverage, attribution and permission for offline copies and PDF exports. Test the fallback with the base map unavailable and confirm the mask and server agree on island and border cases.

## Suggested one-month scope

Build a sketched route through analysis and PDF export first. Add one generated route next, then alternatives if time permits. A sketch-only demo would be a scope reduction and would leave R2 incomplete. Keep home analysis, uploads and forecast alerts conditional on the road results.
