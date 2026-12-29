import os,re,json,sys
os.environ['MPLCONFIGDIR']='/tmp/district-comparison/mpl'
import geopandas as g,pyogrio as io,pandas as pd
from shapely.geometry import box
from shapely.ops import unary_union,linemerge
from pathlib import Path
root=Path('/home/vishanth/work/Maps'); source=root/'data/raw/south.pbf'
out=Path('/tmp/district-comparison');out.mkdir(exist_ok=True)
districts=None
names=[sys.argv[1]]
flood=g.read_parquet(root/'data/raw/NDEM_KA_Floods_Inundation.parquet')
def tag(col,key):return col.fillna('').str.contains('"'+key+'"=>"[^" ]+',regex=True)
for name in names:
 source=root / ('data/raw/districts/udupi.osm.pbf' if name == 'Udupi' else 'data/raw/districts/dakshina-kannada.osm.pbf')
 p=g.read_file(root / ('data/raw/districts/udupi-boundary.geojson' if name == 'Udupi' else 'data/raw/districts/dakshina-kannada-boundary.geojson')).geometry.iloc[0].buffer(0); area=g.GeoSeries([p],crs=4326).to_crs(32643).area.iloc[0]/1e6
 layers={}
 for layer in ['lines','points','multipolygons']:
  path=out/(name.replace(' ','_')+'_'+layer+'.parquet')
  if not path.exists():
   d=io.read_dataframe(source,layer=layer,bbox=p.bounds);d=d[d.intersects(p)].copy();d.geometry=d.geometry.make_valid();d=d.clip(p);d.to_parquet(path)
  layers[layer]=g.read_parquet(path)
 l=layers['lines'];l=l.to_crs(32643);l['km']=l.length/1000
 roads=l[l.highway.notna() & ~l.highway.isin(['footway','path','steps','cycleway','pedestrian','bridleway','construction','proposed','corridor','platform','raceway'])].copy()
 water=l[l.waterway.isin(['river','stream','canal','drain'])]
 pts=layers['points'];polys=layers['multipolygons'];build=polys[polys.building.notna() & (polys.building != 'no')].copy(); bp=pts[pts.other_tags.fillna('').str.contains('"building"=>') & ~pts.other_tags.fillna('').str.contains('"building"=>"no"')]
 # osm polygon rows are deduplicated by way id or relation id
 btag=tag(build.other_tags,'height')|tag(build.other_tags,'building:levels');btp=tag(bp.other_tags,'height')|tag(bp.other_tags,'building:levels')
 br=tag(roads.other_tags,'bridge') & ~roads.other_tags.fillna('').str.contains('"bridge"=>"no"')
 cu=tag(roads.other_tags,'tunnel') & roads.other_tags.fillna('').str.contains('"tunnel"=>"culvert"')
 # include waterway culverts, deduplicated by OSM id
 bridges=roads.loc[br,'osm_id'].nunique()+pts[pts.other_tags.fillna('').str.contains('"man_made"=>"bridge"')].osm_id.nunique()
 culverts=l[cu.reindex(l.index,fill_value=False)|l.other_tags.fillna('').str.contains('"tunnel"=>"culvert"')].osm_id.nunique()+pts[pts.other_tags.fillna('').str.contains('"tunnel"=>"culvert"|"man_made"=>"culvert"')].osm_id.nunique()
 f=flood.cx[p.bounds[0]:p.bounds[2],p.bounds[1]:p.bounds[3]];f=f[f.intersects(p)].copy();f['key']=f.geometry.normalize().to_wkb().map(lambda b: b.hex())+'|'+f.from_time.fillna('').astype(str)+'|'+f.to_time.fillna('').astype(str);n=len(f.drop_duplicates('key'))
 row={'district':name,'area':area,'road_km':roads.km.sum(),'ref_pct':100*roads.loc[tag(roads.other_tags,'ref'),'km'].sum()/roads.km.sum(),'width_pct':100*roads.loc[tag(roads.other_tags,'width')|tag(roads.other_tags,'lanes'),'km'].sum()/roads.km.sum(),'water':{k:water[water.waterway==k].km.sum()/area*100 for k in ['river','stream','canal','drain']},'bridges':bridges,'culverts':culverts,'buildings':len(build)+len(bp),'building_height':int(btag.sum()+btp.sum()),'flood':n,'flood_raw':len(f)}
 (out/(name.replace(' ','_')+'.json')).write_text(json.dumps(row));print(json.dumps(row),flush=True)
