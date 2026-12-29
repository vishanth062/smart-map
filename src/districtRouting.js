import { along, bbox, booleanPointInPolygon, length, lineIntersect, lineString, nearestPointOnLine, point } from '@turf/turf';
import { routeExistingRoads, toMetres, touchesMappedObstacle } from './districtNetwork.js';
import { routeNewRoad, sampleDistrict } from './districtTerrain.js';

function runs(flags,step,total){let start=null;const result=[];[...flags,false].forEach((flag,i)=>{if(flag&&start===null)start=i*step;else if(!flag&&start!==null){result.push([start,Math.min(i*step,total)]);start=null;}});return result;}
function dedupe(features,key){const seen=new Set();return features.filter(f=>{const id=key(f);if(seen.has(id))return false;seen.add(id);return true;});}
function mergeFeatures(tiles){
 const all=name=>tiles.flatMap(tile=>tile.features?.[name]||[]);
 return {roads:dedupe(all('roads'),f=>`${f.properties?.osm_id}:${f.properties?.from}:${f.properties?.to}`),buildings:dedupe(all('buildings'),f=>`${f.properties?.osm_type||'way'}:${f.properties?.osm_id}`),google_buildings:dedupe(all('google_buildings'),f=>JSON.stringify(f.geometry)),railway_yards:dedupe(all('railway_yards'),f=>`${f.properties?.osm_type||'way'}:${f.properties?.osm_id}`),waterways:all('waterways'),railways:all('railways'),floods:all('floods')};
}
function analyse(coordinates,data,tileMap){
 const route=lineString(coordinates),km=length(route),total=km*1000,step=30,n=Math.max(1,Math.ceil(total/step)),positions=Array.from({length:n+1},(_,i)=>Math.min(total,i*step));
 const coords=positions.map(d=>along(route,d/1000).geometry.coordinates);
 const samples=coords.map(coord=>sampleDistrict(tileMap,...toMetres(coord)));
 const profile=samples.map((sample,i)=>({distance_m:positions[i],height_m:sample?.height??null}));
 const steep=Array.from({length:n},(_,i)=>{const mid=(positions[i]+positions[i+1])/2,l=Math.max(0,Math.min(n-5,Math.round((mid-75)/step))),r=Math.min(n,l+5);return samples[l]&&samples[r]&&positions[r]>positions[l]&&Math.abs(samples[r].height-samples[l].height)/(positions[r]-positions[l])>.05;});
 const low=Array.from({length:n},(_,i)=>samples[i]&&samples[i].hand!==-9999&&samples[i].hand<=5),steepRuns=runs(steep,step,total),lowRuns=runs(low,step,total).filter(([a,b])=>b-a>=150);
 const floodFeatures=data.floods.filter(f=>['Polygon','MultiPolygon'].includes(f.geometry?.type)).map(f=>({feature:f,bounds:bbox(f)}));
 const floodDates=Array.from({length:n},(_,i)=>{const p=coords[i];return floodFeatures.filter(({feature,bounds:b})=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&booleanPointInPolygon(point(p),feature)).map(({feature})=>feature.properties?.from_time||null);});
 const floodRuns=runs(floodDates.map(dates=>dates.length>0),step,total),hits=[];
 for(const feature of data.waterways){if(!['LineString','MultiLineString'].includes(feature.geometry?.type))continue;for(const hit of lineIntersect(route,feature).features){const snap=nearestPointOnLine(route,hit);hits.push({distance_m:snap.properties.location*1000,properties:feature.properties});}}
 hits.sort((a,b)=>a.distance_m-b.distance_m);const groups=[];for(const hit of hits){const g=groups.at(-1);if(g&&hit.distance_m-g.at(-1).distance_m<=60)g.push(hit);else groups.push([hit]);}
 const crossings=groups.map(group=>{const d=group.reduce((a,b)=>a+b.distance_m,0)/group.length,properties=group.map(h=>h.properties),widths=properties.map(p=>Number(p.width)).filter(v=>Number.isFinite(v)&&v>0);return {distance_m:Math.round(d),coordinates:along(route,d/1000).geometry.coordinates,label:widths.length===group.length?(Math.max(...widths)<=6?'Likely culvert':'Likely bridge'):'Crossing, check on site',source:'OSM waterway',name:properties.find(p=>p.name)?.name||'Unnamed waterway',waterway:properties[0].waterway};});
 const markers=floodRuns.map(([a,b])=>({distance_m:(a+b)/2,coordinates:along(route,(a+b)/2000).geometry.coordinates,label:'Flooding recorded',dates:[...new Set(floodDates.slice(Math.floor(a/step),Math.ceil(b/step)).flat().filter(Boolean))]}));
 return {geometry:route.geometry,length_km:km,steep_km:steepRuns.reduce((v,[a,b])=>v+b-a,0)/1000,flooded_km:floodRuns.reduce((v,[a,b])=>v+b-a,0)/1000,crossings,markers,steep_runs:steepRuns,low_runs:lowRuns,flood_runs:floodRuns,profile,missing_elevation_samples:samples.filter(v=>!v).length,missing_hand_samples:samples.filter(v=>!v||v.hand===-9999).length};
}
function makeScene(route, data, tileMap){
 const coords=route.geometry.coordinates,xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]),lat=ys.reduce((a,b)=>a+b,0)/ys.length,mx=2500/(111320*Math.cos(lat*Math.PI/180)),my=2500/111320;
 const west=Math.min(...xs)-mx,east=Math.max(...xs)+mx,south=Math.min(...ys)-my,north=Math.max(...ys)+my;
 const metresX=(east-west)*111320*Math.cos(lat*Math.PI/180),metresY=(north-south)*111320,spacing=Math.max(60,Math.ceil(Math.sqrt(metresX*metresY/110000)/10)*10),cols=Math.max(2,Math.ceil(metresX/spacing)),rows=Math.max(2,Math.ceil(metresY/spacing)),dx=(east-west)/cols,dy=(south-north)/rows;
 const grid={cols,rows,transform:[dx,0,west,0,dy,north],heights:[],valid:[],land:[],spacingMetres:spacing};
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const sample=sampleDistrict(tileMap,...toMetres([west+(c+.5)*dx,north+(r+.5)*dy]));grid.heights.push(sample?.height??0);grid.valid.push(sample?1:0);grid.land.push(sample?.land??0);}
 const inside=f=>{const coords=f.geometry?.coordinates;if(!coords)return false;let b=[Infinity,Infinity,-Infinity,-Infinity];const visit=a=>{if(typeof a[0]==='number'){b[0]=Math.min(b[0],a[0]);b[1]=Math.min(b[1],a[1]);b[2]=Math.max(b[2],a[0]);b[3]=Math.max(b[3],a[1]);}else a.forEach(visit);};visit(coords);return b[2]>=west&&b[0]<=east&&b[3]>=south&&b[1]<=north;};
 const collection=name=>({type:'FeatureCollection',features:data[name].filter(inside)});
 return {grid,roads:collection('roads'),water:collection('waterways'),railways:collection('railways'),floods:collection('floods')};
}

export function calculateDistrictRoad(session,start,end,width,projectType,boundary,onProgress=()=>{}){
 if(!booleanPointInPolygon(point(start),boundary)||!booleanPointInPolygon(point(end),boundary))throw new Error('We cover Dakshina Kannada for now');
 const data=mergeFeatures(session.tiles),tileMap=new Map(session.tiles.map(tile=>[tile.id,tile]));
 const graphData=data; // Road segments are clipped conservatively to the district during preparation.
 const route=projectType==='Widening an existing road'?routeExistingRoads(graphData,start,end,width,{compare:true}):routeNewRoad(session.tiles,start,end,width,{searchMarginMetres:session.margin});
 onProgress('analysing');
 if(route.method==='new-road-terrain'&&touchesMappedObstacle(route.coordinates,data,width))throw new Error('The candidate could not be verified clear of mapped buildings and railway yards. A complete verified search was not possible; try different points or widening an existing road.');
 const straight=analyse([start,end],data,tileMap);
 function optionFor(candidate,label,id){
  const balanced=analyse(candidate.coordinates,data,tileMap);balanced.buildingRecords=candidate.buildingRecords ?? 0;
  return {id,label,balanced,scene:makeScene(balanced,data,tileMap),costDetails:candidate.method==='new-road-terrain'?null:{buildingRecords:candidate.buildingRecords,buildingOccurrences:candidate.buildingOccurrences,waterRecords:candidate.waterRecords,railwayRecords:candidate.railwayRecords,railBridgeRecords:candidate.railBridgeRecords,buildingPenalty:candidate.buildingPenalty,crossingPenalty:candidate.crossingPenalty,lengthMetres:candidate.lengthMetres}};
 }
 const showOptions=!!route.fewest;
 const lowerImpact=showOptions ? [route,route.fewest,route.shortest].sort((a,b)=>a.buildingRecords-b.buildingRecords||a.lengthMetres-b.lengthMetres)[0] : route;
 const chosen=optionFor(showOptions?lowerImpact:route,showOptions?'Fewest buildings affected (among compared routes)':route.method==='existing-road-network'?'Weighted route':'New road',showOptions?'fewest':'weighted');
 const shortest=route.shortest?optionFor(route.shortest,'Shortest','shortest'):null;
 const options=showOptions?[shortest,chosen]:[];
 return {...chosen,straight,selections:[start,end],widthMetres:width,method:route.method,snaps:route.snaps||null,adjustments:route.adjustments||null,resolutionMetres:route.resolutionMetres||null,searchMarginMetres:session.margin,buildingCoverage:session.manifest.building_coverage,options,shortestComparison:shortest?{balanced:shortest.balanced,costDetails:shortest.costDetails}:null};
}
