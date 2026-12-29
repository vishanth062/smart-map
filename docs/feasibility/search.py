import geopandas as g
for layer in ['lines','multilinestrings','points','other_relations','multipolygons']:
 d=g.read_parquet(layer+'.parquet');a=d.drop(columns='geometry').astype(str).fillna('').agg(' '.join,axis=1)
 b=a[a.str.contains(r'(?i)mnd[ -]*211|hadaga|hadga|ಹಡಗ|ಹಡಗಲಿ|MDR[ -]*211|=>"211"')]
 print(layer,len(d),len(b));print(*b.str[:190].unique()[:10],sep='\n')
 if layer=='lines':
  h=d[d.highway.notna()];print(len(h),h.other_tags.str.extract(r'"ref"=>"([^"]+)"')[0].value_counts().head(25))
