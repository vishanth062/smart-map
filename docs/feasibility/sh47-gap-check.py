import osmium, geopandas as g
from shapely.geometry import LineString
from shapely.ops import unary_union
ids=[]
class R(osmium.SimpleHandler):
 def relation(self,r):
  if r.id==3789360: ids.extend(m.ref for m in r.members if m.type=='w')
class W(osmium.SimpleHandler):
 def __init__(self): super().__init__();self.w={}
 def way(self,w):
  if w.id in ids:
   try:self.w[w.id]=LineString([(n.lon,n.lat) for n in w.nodes])
   except Exception as e: print('missing nodes',w.id,e)
f='/home/vishanth/work/Maps/data/raw/south.pbf';R().apply_file(f);h=W();h.apply_file(f,locations=True,idx='flex_mem')
p=g.read_file('/tmp/mandya/mandya.geojson').geometry.iloc[0]; parts=[]
for i in ids:
 if i in h.w:
  v=h.w[i].intersection(p)
  if not v.is_empty:parts.append((i,v))
print('missing ways',set(ids)-set(h.w));print('inside ways',len(parts))
for (a,x),(b,y) in zip(parts,parts[1:]):
 dist=g.GeoSeries([x,y],crs=4326).to_crs(32643);gap=dist.iloc[0].distance(dist.iloc[1]);
 if gap>0.05: print('GAP',a,b,round(gap,2),x.boundary,y.boundary)
u=unary_union([v for _,v in parts]);print('components',len(u.geoms) if hasattr(u,'geoms') else 1)
