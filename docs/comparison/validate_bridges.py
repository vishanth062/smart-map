import geopandas as g, matplotlib.pyplot as plt
from pathlib import Path
p=Path('/tmp/district-comparison');d=g.read_parquet(p/'Mandya_lines.parquet').to_crs(32643)
r=d[d.highway.notna() & ~d.highway.isin(['footway','path','steps','cycleway','pedestrian','bridleway','construction','proposed','corridor','platform','raceway'])].copy()
b=r[r.other_tags.fillna('').str.contains(r'"bridge"=>"(?!no")[^" ]+',regex=True)].copy()
s=b.sample(n=10,random_state=47).sort_values('osm_id'); s.to_file(p/'mandya_bridge_sample.geojson',driver='GeoJSON')
fig,axs=plt.subplots(5,2,figsize=(15,20)); info=[]
for ax,(_,v) in zip(axs.flat,s.iterrows()):
 geom=v.geometry; nearby=b[b.geometry.distance(geom)<25];nw=d[d.geometry.distance(geom)<120];nw[nw.highway.notna()].plot(ax=ax,color='#bbbbbb',linewidth=1);nw[nw.waterway.notna()].plot(ax=ax,color='blue',linewidth=1);nearby.plot(ax=ax,color='orange',linewidth=3);g.GeoSeries([geom],crs=32643).plot(ax=ax,color='red',linewidth=4)
 centre=geom.centroid; ax.set_xlim(centre.x-120,centre.x+120);ax.set_ylim(centre.y-120,centre.y+120)
 ax.set_title(f'OSM way {v.osm_id} | nearby bridge ways {len(nearby)}');ax.set_aspect('equal');ax.axis('off');info.append(f'{v.osm_id}: nearby={list(nearby.osm_id)} tags={v.other_tags}')
fig.tight_layout();fig.savefig(p/'bridge_sample.png',dpi=150);(p/'bridge_sample.txt').write_text('\n'.join(info))
