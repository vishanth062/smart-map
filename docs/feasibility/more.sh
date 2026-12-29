source <(head -1 get.sh)
for x in 076 077; do fetch hand$x.tif https://glo-30-hand.s3.amazonaws.com/v1/2021/Copernicus_DSM_COG_10_N12_00_E${x}_00_HAND.tif & done
for x in NDEM_KA_Floods_Inundation NDEM_KA_Yearly_Aggregate_Flood_Innundation_2021; do fetch $x.parquet https://github.com/ramSeraph/india_natural_disasters/releases/download/floods/$x.parquet & done
fetch districts.zip https://codeload.github.com/datameet/maps/zip/b3fbbde595310b397a55d718e0958ce249a4fa1f &
wait
