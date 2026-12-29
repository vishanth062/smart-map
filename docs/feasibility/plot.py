import geopandas as g,matplotlib.pyplot as plt
from matplotlib.lines import Line2D
d=g.read_parquet('lines.parquet').cx[76.77:76.87,12.54:12.63]
p=g.read_parquet('points.parquet')
fig,ax=plt.subplots(figsize=(11,9));ax.set_facecolor('#f7f6ef')
d[d.highway.notna()].plot(ax=ax,color='#cdd1cc',linewidth=.85)
t=d[d.highway=='tertiary']
t.plot(ax=ax,color='#819399',linewidth=1.6)
d[d.other_tags.str.contains('SH47',na=False)].plot(ax=ax,color='#163951',linewidth=3)
for ids,col in [(['343193621','782602863','783783973'],'#be4a19'),(['393233071'],'#00796e')]:
 d[d.osm_id.isin(ids)].plot(ax=ax,color=col,linewidth=3)
for r in p[p.name.isin(['Mallanayakana Katte','Ganadalu','Modachakanahalli','Kannahatti','Dudda','Shivalli','Holalu','Malligere','Hullenahalli'])].itertuples():
 x,y=r.geometry.coords[0]
 if not (76.77<x<76.87 and 12.54<y<12.63):continue
 ax.scatter(x,y,c='#132635',s=32,zorder=5)
 ax.annotate(r.name+(' ?' if r.name in ['Kannahatti','Modachakanahalli'] else ''),(x,y),xytext=(-4,8 if r.name!='Modachakanahalli' else -16),textcoords='offset points',ha='right' if r.name in ['Ganadalu','Dudda','Malligere','Kannahatti'] else 'left',bbox=dict(fc='white',ec='none',alpha=.85))
ax.set(xlim=(76.765,76.868),ylim=(12.54,12.623),xlabel='Longitude E',ylabel='Latitude N')
ax.ticklabel_format(useOffset=False)
ax.set_title('MND 211   /   Unconfirmed road segments near Mandya',loc='left',fontsize=17,pad=18)
ax.legend([Line2D([],[],color=c,lw=3) for c in ['#163951','#be4a19','#00796e','#819399']],['SH 47','A   Ganadalu approach','B   Dudda approach','Other tertiary roads'],loc='upper right')
fig.text(.09,.048,'?  Village match uncertain. Coloured approaches are separate leads. No through route verified.',fontsize=10)
fig.text(.09,.022,'© OpenStreetMap contributors  •  ODbL 1.0  •  openstreetmap.org/copyright  •  Geofabrik 23 Dec 2026',fontsize=9)
fig.subplots_adjust(bottom=.14,top=.91)
plt.savefig('map.png',dpi=170)
