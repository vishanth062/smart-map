# Mandya data feasibility test

24 December 2026 · District screening only · **Stopped at route identification**

## MND 211 remains unconfirmed

The [Karnataka PWD inventory, page 47, MDR_MND211](https://kpwdpramc.in/assets/pdf-files/Reports/Non-CRN_MDR_IRI-Data_2015-16%2C16-17.pdf#page=47) lists a connector between km 7 and km 15 of Mandya–Hadagali Road. Its 2016 entry lists Mallanayakanakatte, Ganadalu, Doddachakanahalli, Kanatti and Dudda in order. The chainages refer to the parent road. Following SH 47 between them would bypass the intermediate villages.

![Candidate approaches on the Mandya road network](feasibility/map.png)

The district search found no MND 211 or MDR 211 reference in the imported OSM layers. Two **partial candidates** follow the inventory near opposite ends. Neither establishes the complete alignment.

| Map | OSM evidence | Unresolved |
|---|---|---|
| A, orange | Ways 343193621, 782602863 and 783783973 run west from SH 47 past Mallanayakana Katte and Ganadalu. | OSM labels the nearby settlement Modachakanahalli. Its equivalence to Doddachakanahalli is unverified. |
| B, teal | Way 393233071 approaches Dudda through the Kannahatti area. | Kanatti and Kannahatti may differ. The correct connection to A and both official junctions remain unverified. |

**Route identification — Fail.** Obtain a PWD alignment map or verified GPS track with the two junctions and intervening roads. No route length, bridge or culvert count, river, stream, canal, drain or railway intersections, width tags, flood overlaps or route-specific gaps were calculated. These results are unknown, not zero.

## Dataset checks

Pass means readable, clipped and spatially usable for district screening. Partial means a material coverage or interpretation gap remains. Fail means the intended check could not be established. Dates below are file metadata unless otherwise labelled.

| Dataset | Result and evidence | Date and licence |
|---|---|---|
| [DataMeet Mandya boundary](https://github.com/datameet/maps/tree/b3fbbde595310b397a55d718e0958ce249a4fa1f/Districts) | **Partial** — one Census 2011 polygon record, 4,947.92 km². Current administrative limits unverified. | Archive entry 2022-05-11, CC BY 2.5 India |
| [Geofabrik Southern Zone](https://download.geofabrik.de/asia/india/southern-zone/) | **Partial** — 562,319,715 bytes, published MD5 matched. 22,738 lines including 21,789 highway features, 7,778 points, 2,983 polygon records, 22 multilines and 14 other relations. Missing route ID. GDAL warned about malformed rings during polygon import. | Snapshot 2026-12-23, modified Dec 24. © [OpenStreetMap contributors, ODbL 1.0](https://www.openstreetmap.org/copyright) |
| [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) | **Pass** — 5,334,083 finite cells, 382.5–1,139.15 m. Surface heights may include buildings and trees. | All three files 2022-05-09, Copernicus DEM public licence |
| [ASF HAND](https://registry.opendata.aws/glo-30-hand/) | **Pass** — matching grid and finite cell count, 0–441.51 m. No local drainage validation. | All three files 2023-12-04, v1/2021, ASF CC0 1.0 |
| [Karnataka NDEM events](https://github.com/ramSeraph/india_natural_disasters/releases/tag/floods) | **Partial** — 6,970 of 249,267 records intersect Mandya, 10 distinct start timestamps in 2019–2024. Union covers 74.01 km². | Asset updated 2026-03-09, release states CC0 1.0 |
| [Karnataka NDEM annual aggregate](https://github.com/ramSeraph/india_natural_disasters/releases/tag/floods) | **Partial** — 156 of 35,542 records, 16.47 km² union. Only 2021. | Asset updated 2026-03-09, release states CC0 1.0 |

Flood data credit goes to NDEM/NRSC, DataMeet and the archive maintainer. Licence labels are the distributor’s declarations. Polygon counts are not event counts. Observation footprints are unknown, so absence of polygons cannot establish absence of flooding. Do not add the two union areas.

Both requested N12 E076 and N12 E077 pairs were clipped. About 62 km² of the district lies north of 13° N, so I added N13 E076 for both products. The three tiles contributed 4,067,579, 1,199,826 and 66,678 cells respectively per product. All six source grids were 3,600 × 3,600. Masks use pixel centres. Vector areas use UTM 43N.

## Reproduction

Run from the repository root. The [analysis scripts](feasibility/) contain the download URLs and processing commands. The original run used the latest PBF and master archive. Replay pins their resolved versions. The first attempted district GeoJSON URL returned 404, so the archive shapefile was used. GDAL imports OSM features rather than preserving every raw node and tag.

```bash
mkdir -p /tmp/mandya
cp docs/feasibility/*.{sh,py} /tmp/mandya/
cd /tmp/mandya
python3 -m pip install --target lib osmium rasterio geopandas matplotlib pyarrow
export PYTHONPATH="$PWD/lib" MPLCONFIGDIR="$PWD/mpl"
bash get.sh
bash more.sh
bash north.sh
cat sum
md5sum south.pbf
unzip -jo districts.zip 'maps-master/Districts/Census_2011/*'
ln -sf south.pbf southern.osm.pbf
python3 clip.py
python3 osm.py
python3 search.py
python3 plot.py
```

Verified PBF MD5 was `81597ca8d156ac1d259d533d838df6cb`. Raw and clipped files remain in temporary storage outside Git. The PNG and scripts are retained in the repository.
