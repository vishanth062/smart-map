import pyogrio as io,geopandas as g
p=g.read_file('mandya.geojson').geometry[0]
for layer in ['lines','multilinestrings','points','multipolygons','other_relations']:
 d=io.read_dataframe('southern.osm.pbf',layer=layer,bbox=p.bounds)
 print(layer,len(d),d.columns,flush=True)
 if len(d):
  d.geometry=d.make_valid();d=d.clip(p);d.to_parquet(layer+'.parquet');print(len(d),flush=True)
