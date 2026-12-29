import geopandas as g, glob, rasterio as rio,numpy as np,pandas as pd
from rasterio.mask import mask
from shapely.geometry import box
d=g.read_file('2011_Dist.shp').query("DISTRICT=='Mandya'").copy()
d.geometry=d.make_valid();d.to_file('mandya.geojson')
p=d.geometry.iloc[0]
area=lambda x:g.GeoSeries([x],crs=4326).to_crs(32643).area.iloc[0]/1e6
print(p.bounds,area(p),area(p.difference(box(76,12,78,13))))
for f in glob.glob('*0??.tif'):
 if f.startswith('clip_'): continue
 with rio.open(f) as s:
  a,t=mask(s,[p],crop=True,filled=False)
  print(f,s.shape,s.bounds,s.nodata,a.count(),a.min(),a.max(),np.isfinite(a).sum(),s.checksum(1))
  with rio.open('clip_'+f,'w',driver='GTiff',crs=s.crs,transform=t,width=a.shape[2],height=a.shape[1],count=1,dtype='float32',nodata=-9999,compress='deflate') as out:out.write(a.astype('float32').filled(-9999))
for f in glob.glob('NDEM*.parquet'):
 z=g.read_parquet(f)
 print(f,len(z))
 z=z.cx[p.bounds[0]:p.bounds[2],p.bounds[1]:p.bounds[3]].copy()
 z.geometry=z.make_valid()
 z=z.clip(p)
 z=z[z.to_crs(32643).area>0]
 print(len(z),area(z.union_all()))
 if 'from_time' in z: print(z.from_time.value_counts())
 z.to_parquet('clip_'+f)
