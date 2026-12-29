import geopandas as g
from pathlib import Path
for name in ['Mandya','Udupi','Dakshina_Kannada']:
 d=g.read_parquet(Path('/tmp/district-comparison')/(name+'_lines.parquet')).to_crs(32643)
 b=d[d.highway.notna() & ~d.highway.isin(['footway','path','steps','cycleway','pedestrian','bridleway','construction','proposed','corridor','platform','raceway']) & d.other_tags.fillna('').str.contains(r'"bridge"=>"(?!no")[^" ]+',regex=True)].copy().reset_index(drop=True)
 pairs=b.sindex.query(b.geometry,predicate='dwithin',distance=20)
 par=list(range(len(b)))
 def find(i):
  while par[i]!=i:par[i]=par[par[i]];i=par[i]
  return i
 for a,c in pairs.T:
  x,y=find(a),find(c)
  if x!=y:par[x]=y
 print(name,'ways',len(b),'clusters',len({find(i) for i in range(len(b))}))
