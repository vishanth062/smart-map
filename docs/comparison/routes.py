import re,json,sys
import geopandas as g,numpy as np
from shapely.geometry import MultiLineString,Point
from shapely.ops import linemerge,unary_union,substring
from pyproj import Transformer
from pathlib import Path
name=sys.argv[1];out=Path('/tmp/district-comparison'); d=g.read_parquet(out/(name.replace(' ','_')+'_lines.parquet')).to_crs(32643)
water=d[d.waterway.isin(['river','stream','canal','drain'])].copy();water=water[water.geometry.notna()&~water.geometry.is_empty]
coast=d[d.other_tags.fillna('').str.contains('"natural"=>"coastline"')];print('coast records',len(coast),flush=True)
cs=unary_union(coast.geometry.to_list());tra=Transformer.from_crs(32643,4326,always_xy=True)
r=d[d.highway.notna()].copy();r['ref']=r.other_tags.fillna('').str.extract(r'"ref"=>"([^"]+)"')[0]
getrefs=lambda s: [re.sub(r'[ -]', '', x).upper() for x in re.findall(r'SH\s*-?\s*\d+[A-Za-z]?',s,flags=re.I)]
relations=json.loads((out/(name.replace(' ','_')+'_relations.json')).read_text())
refs=sorted(set(x for s in r.ref.dropna() for x in getrefs(s)) | set(z['ref'] for z in relations))
results=[]; examined=[]
for ref in refs:
 memberids={i for z in relations if z['ref']==ref for i in z['members']}
 sel=r[r.ref.fillna('').map(lambda s:ref in getrefs(s)) | r.osm_id.astype(str).isin(memberids)];segs=[]
 for q in sel.geometry:
  if q.geom_type=='LineString':segs.append(q)
  elif q.geom_type=='MultiLineString':segs.extend(q.geoms)
 if not segs: continue
 merged=linemerge(MultiLineString(segs)); parts=list(merged.geoms) if merged.geom_type=='MultiLineString' else [merged];big=[p for p in parts if p.length>=15000]
 print(ref,'ways',len(sel),'components',len(parts),'longest_km',round(max(p.length for p in parts)/1000,2),flush=True)
 for part in big:
  idx=water.sindex.query(part,predicate='intersects');cross=[]
  for _,w in water.iloc[idx].iterrows():
   z=part.intersection(w.geometry)
   if z.is_empty: continue
   if z.geom_type=='Point':pts=[z]
   elif z.geom_type=='MultiPoint':pts=list(z.geoms)
   else: continue
   for point in pts:cross.append((part.project(point),w.waterway,str(w.osm_id),point))
  cross.sort(key=lambda z:z[0]);distinct=[]
  for c in cross:
   if not distinct or c[0]-distinct[-1][0]>10:distinct.append(c)
  print('LONG',ref,'total_crossings',len(distinct),'distance_sample_km', [round(part.interpolate(t,normalized=True).distance(cs)/1000,1) for t in [0,.25,.5,.75,1]],flush=True)
  starts=sorted({0.0,part.length-15000} | {max(0.0,min(part.length-15000,c[0])) for c in distinct} | {max(0.0,min(part.length-15000,c[0]-15000)) for c in distinct})
  for start in starts:
   sub=substring(part,start,start+15000); pts=[x for x in distinct if start<=x[0]<=start+15000];distances=[sub.interpolate(t,normalized=True).distance(cs)/1000 for t in [0,.25,.5,.75,1]]
   examined.append({'ref':ref,'crossings':len(pts),'coast_min':round(min(distances),1),'coast_max':round(max(distances),1)})
   if len(pts)<10 or min(distances)<2 or max(distances)>10:continue
   a=tra.transform(*sub.coords[0]);b=tra.transform(*sub.coords[-1]);results.append({'ref':ref,'start_lonlat':a,'end_lonlat':b,'crossings':len(pts),'coast_km_range':[round(min(distances),1),round(max(distances),1)],'places':[{'distance_m':round(c[0]-start,1),'type':c[1],'waterway_id':c[2]} for c in pts],'start_m':float(start),'component_length_m':part.length,'geometry':sub})
print('WINDOWS',len(examined),'MAX',max((x['crossings'] for x in examined),default=0),'NEAR_COAST_MAX',max((x['crossings'] for x in examined if x['coast_min']>=2 and x['coast_max']<=10),default=0),flush=True)
results.sort(key=lambda x:-x['crossings']); chosen=[]
for v in results:
 if any(v['geometry'].intersection(u['geometry']).length>3000 for u in chosen):continue
 chosen.append(v)
 if len(chosen)==3:break
for v in chosen:
 print('CANDIDATE',json.dumps({k:x for k,x in v.items() if k!='geometry'}),flush=True)
if chosen:
 g.GeoDataFrame([{k:v for k,v in a.items() if k not in ('places','geometry','start_lonlat','end_lonlat','coast_km_range')}|{'geometry':a['geometry']} for a in chosen],crs=32643).to_crs(4326).to_file(out/(name.replace(' ','_')+'_routes.geojson'))
(out/(name.replace(' ','_')+'_routes.json')).write_text(json.dumps([{k:x for k,x in v.items() if k!='geometry'} for v in chosen],indent=2))
