# Urban widening audit

28 December 2026. The test pair is **approximate**, not the exact pair in the user's screenshot: A 12.8744, 74.8400 and B 12.8594, 74.8517. A 20 m corridor and the same loaded 5 km search corridor were used throughout. A and B snap about 2 m and 30 m respectively to mapped road segments; the straight snap connectors are not verified paths. Results use the 2011 district boundary and 2026-12-23 OSM extract.

| Route | Road length | Distinct mapped/modelled footprint records intersecting strip | Footprint–road-segment overlap occurrences | Mapped water / railway intersections | Illustrative weighted cost |
|---|---:|---:|---:|---:|---:|
| Previous displayed route, with one-way rules | 4.93 km | 113 | 202 | 0 / 0 | about 25,129 m-equivalent |
| Shortest, one-way ignored, no penalties | 2.90 km | 147 | 387 | 0 / 0 | 2,889 m length only |
| Current weighted, one-way ignored | 5.55 km | 108 | 191 | 0 / 0 | 24,637 m-equivalent |

The weighted score adds road metres, 100 m-equivalent per footprint–segment overlap and 500 m-equivalent per mapped waterway/railway crossing. The same footprint can overlap several successive segments. Google and OSM can also represent the same building separately, so the footprint-record counts are not verified unique buildings, demolition counts or property ownership.

The current weighted route has one principal divergence from the shortest route, beginning approximately 25 m from its start and returning near the end. The divergence is about 5.47 km long, mainly using Kudumal Ranga Rao Road, Father Mullers Road and Lower Bendoor Road. The shorter alternative includes Nandigudda Road, Light House Hill Road and unnamed segments. The full weighted route saves 196 footprint–segment overlap occurrences (19,600 m-equivalent) at the cost of approximately 2.65 km of extra road. This is an aggregate explanation, not a claim that each individual turn was independently caused by a particular building.

Two counterfactual searches use the same graph and ignore one-way direction. Removing the building penalty returns the 2.90 km shortest route. Removing the crossing penalty leaves the 5.55 km weighted route unchanged. Neither route has a mapped water or railway intersection, so the current large divergence is attributable to the building-overlap scoring rather than crossing penalties. The earlier 4.93 km route differs because the previous graph applied one-way rules; ignoring them permits a lower weighted-score alternative that happens to be longer.

The graph joins road ways only at shared OSM node IDs. A check found three pairs where a service-road dead end within 100 m of the shortest route lies 5.1–9.5 m from a different mapped node. These are **possible** connectivity gaps, not verified breaks: they could be separate access ways, different levels, or real gaps. They were not automatically connected. The shortest, old and weighted routes have no geometric intersections with the loaded mapped railway lines. Therefore no railway bridge can be confirmed or ruled missing on these paths from this data; a missing railway or bridge mapping remains possible.

The UI exposes “Shortest” and “Fewest buildings affected (among compared routes)” because the weighted route is more than 1.5 times the shortest. The latter is the best distinct-footprint count among the shortest, weighted and per-edge footprint-priority candidates. It is **not** a proof of the global minimum number of distinct buildings: the underlying additive proxy counts each footprint per road segment and can prefer a different path. Engineering review, current source checks and field inspection are required.

## Four scenario results after these changes

Distances are kilometres; flooding is overlap with recorded polygons, not a flood-safety judgement. “Buildings” means mapped/modelled footprint records intersecting the selected corridor; OSM and Google can overlap. All scenarios use a 20 m corridor and the approximate or selected coordinates in [the district report](dakshina-kannada-routing.md).

| Scenario | Straight | Route | Building records | Water crossings | Recorded flood overlap | Steep |
|---|---:|---:|---:|---:|---:|---:|
| Urban widening: lower-impact candidate | 2.10 | 5.55 | 108 | 0 | 0.00 | 0.27 |
| Urban widening: shortest | 2.10 | 2.90 | 147 | 0 | 0.00 | 0.83 |
| Urban new road | 2.10 | No route found | — | — | — | — |
| Rural new road | 3.94 | 4.37 | 0 | 0 | 0.00 | 1.71 |
| Netravati widening | 2.55 | 5.83 | 145 | 5 | 0.00 | 1.00 |

For the urban new-road case the closest usable grid locations moved A about 15 m and B about 45 m. The search then exhausted its loaded 5 km corridor without a route; nearby mapped/modelled buildings are blockers. Those dotted moves are not verified paths, and a failed corridor search does not prove no route exists elsewhere.

The [rural 3D capture](screenshots/district-rural-3d-review.png) and [Netravati 3D capture](screenshots/district-netravati-3d-review.png) were compared side by side with the approved illustrative reference. The panel, tilted cut-sided terrain, road controls and ground profile follow the reference layout. The real land cover creates denser, more uniformly placed tree symbols, and the grid-derived road is more angular. These are visual/model limitations, not evidence of actual tree positions or a construction alignment.
