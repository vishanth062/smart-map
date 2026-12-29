#!/usr/bin/env python3
"""Find the newest locally clear Earth Search scene and flag canopy/NDVI differences."""
import json, math
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
import numpy as np
import rasterio
from rasterio.features import geometry_mask, shapes
from rasterio.windows import Window, from_bounds
from rasterio.warp import transform_geom, transform_bounds, reproject, Resampling
from shapely.geometry import box, shape, mapping

ROOT=Path(__file__).resolve().parents[1];RAW=ROOT/'data/raw/pilot';PUBLIC=ROOT/'public/pilot'
BBOX=(74.8342,12.8631,74.8526,12.8811)
CANOPY=RAW/'meta-v2-1233032122.tif'
META='https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/metadata/1233032122.geojson'
STAC='https://earth-search.aws.element84.com/v1/search'
BAD_SCL=(0,1,3,7,8,9,10,11) # nodata, defective, cloud shadow, unclassified, cloud, cirrus, snow
TREE_HEIGHT_METRES=2.0; MOSTLY_TREES=.5; LOW_NDVI=.2; HIGH_NDVI=.5

def get_json(url):
    with urlopen(url,timeout=40) as response:return json.load(response)

def covering_window(source,bounds):
    w=from_bounds(*bounds,transform=source.transform)
    col=math.floor(w.col_off);row=math.floor(w.row_off)
    return Window(col,row,math.ceil(w.col_off+w.width)-col,math.ceil(w.row_off+w.height)-row).intersection(Window(0,0,source.width,source.height))

def pilot_mask(source,window):
    geom=transform_geom('EPSG:4326',source.crs,mapping(box(*BBOX)))
    return geometry_mask([geom],out_shape=(int(window.height),int(window.width)),transform=source.window_transform(window),invert=True,all_touched=True)

def read_window(href,bounds_4326=BBOX):
    with rasterio.open(href) as src:
        bounds=transform_bounds('EPSG:4326',src.crs,*bounds_4326,densify_pts=21)
        win=covering_window(src,bounds)
        data=src.read(1,window=win,masked=True)
        return data,src.window_transform(win),src.crs,pilot_mask(src,win)

def reflectance(data,asset,properties):
    band=asset['raster:bands'][0]
    scale=float(band.get('scale',.0001))
    flag=properties.get('earthsearch:boa_offset_applied')
    baseline_raw=properties.get('s2:processing_baseline')
    try: baseline=float(baseline_raw) if baseline_raw is not None else None
    except (ValueError,TypeError): baseline=None
    if flag is not True and (baseline is None or baseline >= 4):
        raise RuntimeError('Sentinel-2 BOA offset is not verified for this scene; refusing to calculate NDVI.')
    # Earth Search COGs with the flag set have already had the baseline offset applied.
    return data.data.astype('float32')*scale

def classify(ndvi,tree_fraction,valid):
    result=np.zeros(ndvi.shape,dtype='uint8')
    result[valid & (tree_fraction>=MOSTLY_TREES) & (ndvi<LOW_NDVI)]=1
    result[valid & (tree_fraction==0) & (ndvi>=HIGH_NDVI)]=2
    return result

def get_scene():
    now=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    q={'collections':'sentinel-2-l2a','bbox':','.join(map(str,BBOX)),'datetime':f'2020-01-01T00:00:00Z/{now}','sortby':'-properties.datetime','limit':'50'}
    url=STAC+'?'+urlencode(q);checked=[];pilot=box(*BBOX)
    while url:
        page=get_json(url)
        for scene in page.get('features',[]):
            if not shape(scene['geometry']).covers(pilot):
                checked.append({'id':scene['id'],'reason':'scene footprint does not cover pilot'});continue
            if 'scl' not in scene['assets'] or 'red' not in scene['assets'] or 'nir' not in scene['assets']:
                checked.append({'id':scene['id'],'reason':'required band missing'});continue
            try:
                scl,transform,crs,inside=read_window(scene['assets']['scl']['href'])
            except Exception as e:
                raise RuntimeError(f"Cannot check the newest scene {scene['id']}: {e}") from e
            values=scl.data[inside];invalid=np.ma.getmaskarray(scl)[inside] | np.isin(values,BAD_SCL)
            checked.append({'id':scene['id'],'datetime':scene['properties']['datetime'],'pilot_scl_invalid_pixels':int(invalid.sum()),'pilot_scl_pixels':int(inside.sum()),'scl_classes':{str(int(v)):int((values==v).sum()) for v in np.unique(values)}})
            if inside.any() and not invalid.any(): return scene,checked,now
        url=next((link['href'] for link in page.get('links',[]) if link.get('rel')=='next' and link.get('method','GET')=='GET'),None)
    raise RuntimeError('No fully clear scene found in the Earth Search results.')

def main():
    RAW.mkdir(parents=True,exist_ok=True);PUBLIC.mkdir(parents=True,exist_ok=True)
    if not CANOPY.exists(): raise FileNotFoundError(f'CHMv2 tile missing: {CANOPY}')
    metadata=get_json(META);pilot=box(*BBOX);dates=[];pieces=[]
    for f in metadata.get('features',[]):
        intersection=shape(f['geometry']).intersection(pilot)
        if not intersection.is_empty and intersection.area>0:
            pieces.append(intersection);dates.append(f['properties']['acq_date'])
    from shapely.ops import unary_union
    covered=unary_union(pieces)
    if not pieces or not covered.buffer(1e-10).covers(pilot): raise RuntimeError('CHMv2 source-date metadata does not cover the whole pilot.')
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_TIMEOUT='30'):
        scene,checked,checked_at=get_scene()
        red,transform,crs,inside=read_window(scene['assets']['red']['href']);nir,nir_t,nir_crs,nir_inside=read_window(scene['assets']['nir']['href'])
        if red.shape!=nir.shape or transform!=nir_t or crs!=nir_crs or not np.array_equal(inside,nir_inside):raise RuntimeError('Red and NIR grids do not align.')
        scl,scl_t,scl_crs,_=read_window(scene['assets']['scl']['href']);scl10=np.zeros(red.shape,dtype='uint8')
        reproject(scl.filled(0),scl10,src_transform=scl_t,src_crs=scl_crs,dst_transform=transform,dst_crs=crs,resampling=Resampling.nearest,src_nodata=0,dst_nodata=0)
    red_f=reflectance(red,scene['assets']['red'],scene['properties']);nir_f=reflectance(nir,scene['assets']['nir'],scene['properties']);denominator=red_f+nir_f
    valid=inside & ~np.ma.getmaskarray(red) & ~np.ma.getmaskarray(nir) & np.isin(scl10,[4,5]) & (red_f>=0) & (nir_f>=0) & (denominator>1e-6)
    ndvi=np.full(red.shape,-9999,dtype='float32');ndvi[valid]=(nir_f[valid]-red_f[valid])/denominator[valid]
    with rasterio.open(CANOPY) as src:
        target_bounds=rasterio.windows.bounds(Window(0,0,red.shape[1],red.shape[0]),transform)
        source_bounds=transform_bounds(crs,src.crs,*target_bounds,densify_pts=21)
        w=covering_window(src,source_bounds);canopy=src.read(1,window=w,masked=True)
        binary=np.where(np.ma.getmaskarray(canopy),-1,(canopy.data>=TREE_HEIGHT_METRES).astype('float32')).astype('float32')
        tree_fraction=np.full(red.shape,-1,dtype='float32')
        reproject(binary,tree_fraction,src_transform=src.window_transform(w),src_crs=src.crs,src_nodata=-1,dst_transform=transform,dst_crs=crs,dst_nodata=-1,resampling=Resampling.average)
        coverage=np.where(np.ma.getmaskarray(canopy),0,1).astype('float32');valid_fraction=np.zeros(red.shape,dtype='float32')
        reproject(coverage,valid_fraction,src_transform=src.window_transform(w),src_crs=src.crs,dst_transform=transform,dst_crs=crs,resampling=Resampling.average)
    valid &= (valid_fraction>=.999) & (tree_fraction>=0)
    ndvi[~valid]=-9999
    classes=classify(ndvi,tree_fraction,valid)
    classes[inside & ~valid]=3
    date=scene['properties']['datetime'][:10]
    tif=RAW/f'sentinel2-{date}-ndvi-10m.tif'
    with rasterio.open(tif,'w',driver='GTiff',width=ndvi.shape[1],height=ndvi.shape[0],count=1,dtype='float32',crs=crs,transform=transform,nodata=-9999,compress='deflate') as out:
        out.write(ndvi,1);out.update_tags(scene=scene['id'],scale='STAC scale applied; BOA offset already applied in COG',date=date)
    features=[]
    for geometry,value in shapes(classes,mask=classes>0,transform=transform,connectivity=4):
        label={1:'tree cover may have changed',2:'possible new greenery',3:'not assessed'}[int(value)]
        geom=shape(transform_geom(crs,'EPSG:4326',geometry,precision=7)).intersection(box(*BBOX))
        if geom.is_empty: continue
        features.append({'type':'Feature','geometry':mapping(geom),'properties':{'type':int(value),'label':label}})
    info={'checked_at_utc':checked_at,'pilot_bbox':list(BBOX),'canopy_source':'Meta/WRI CHMv2','canopy_source_dates':sorted(set(dates)),'canopy_tile':'1233032122','sentinel_scene':scene['id'],'sentinel_datetime_utc':scene['properties']['datetime'],'sentinel_date':date,'resolution_m':10,'reflectance_method':'DN × STAC scale; no additional BOA offset because Earth Search marks it already applied','scl_clear_test_excluded_classes':list(BAD_SCL),'ndvi_scored_scl_classes':[4,5],'scl_coverage':checked[ -1 ],'ndvi_low_below':LOW_NDVI,'ndvi_high_at_least':HIGH_NDVI,'tree_height_at_least_m':TREE_HEIGHT_METRES,'mostly_tree_fraction_at_least':MOSTLY_TREES,'no_tree_fraction':0,'valid_10m_cells':int(valid.sum()),'unscored_10m_pilot_cells':int((inside & ~valid).sum()),'tree_cover_may_have_changed_cells':int((classes==1).sum()),'possible_new_greenery_cells':int((classes==2).sum()),'cloud_free_basis':'Sentinel-2 SCL has no cloud, cirrus, cloud-shadow, snow, defective, no-data, or unclassified cells intersecting the pilot. This is a classification, not ground truth.','warning':'Uncertain comparison. Grass, crops, shadows, seasonal differences, imagery alignment and classification errors can cause flags. Shade and route costs are unchanged.'}
    (RAW/'chmv2-source-metadata.geojson').write_text(json.dumps(metadata));(RAW/'sentinel2-scene.json').write_text(json.dumps(scene));(RAW/'sentinel2-scenes-checked.json').write_text(json.dumps(checked,indent=2))
    (PUBLIC/'mangaluru-freshness.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features},separators=(',',':')))
    (PUBLIC/'mangaluru-freshness.json').write_text(json.dumps(info,indent=2))
    print(json.dumps(info,indent=2))
if __name__=='__main__':main()
