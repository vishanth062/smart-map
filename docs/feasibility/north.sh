source <(head -1 get.sh)
t=Copernicus_DSM_COG_10_N13_00_E076_00
fetch north076.tif https://copernicus-dem-30m.s3.amazonaws.com/${t}_DEM/${t}_DEM.tif &
fetch northhand076.tif https://glo-30-hand.s3.amazonaws.com/v1/2021/${t}_HAND.tif &
fetch sum https://download.geofabrik.de/asia/india/southern-zone/southern-zone-261223.osm.pbf.md5 &
wait
