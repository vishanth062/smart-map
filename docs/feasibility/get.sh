fetch(){ curl -fsSL --retry 2 -D "$1.headers" "$2" -o "$1" || echo FAILED "$1"; }
fetch south.pbf https://download.geofabrik.de/asia/india/southern-zone/southern-zone-261223.osm.pbf &
for x in 076 077; do t=Copernicus_DSM_COG_10_N12_00_E${x}_00_DEM; fetch $x.tif https://copernicus-dem-30m.s3.amazonaws.com/$t/$t.tif & done
fetch hand.xml 'https://glo-30-hand.s3.amazonaws.com/?max-keys=5' &
wait
