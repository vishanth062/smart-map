import { along, booleanPointInPolygon, length, lineIntersect, lineString, nearestPointOnLine, point } from '@turf/turf';

const WEIGHTS = {slope:4,flood:5,offRoad:.25,building:20,waterLand:8,waterway:2500};
class Heap {
  constructor(){this.items=[];}
  push(cost,node){const a=this.items;let i=a.length;a.push([cost,node]);while(i){const p=(i-1)>>1;if(a[p][0]<=cost)break;a[i]=a[p];i=p;}a[i]=[cost,node];}
  pop(){const a=this.items,top=a[0],last=a.pop();if(a.length){let i=0;while(true){let n=i*2+1;if(n>=a.length)break;if(n+1<a.length&&a[n+1][0]<a[n][0])n++;if(a[n][0]>=last[0])break;a[i]=a[n];i=n;}a[i]=last;}return top;}
  get length(){return this.items.length;}
}
function crossingEdge(edges,cols,r,c,nr,nc){const dr=nr-r,dc=nc-c;let row=r,col=c,bit;if(dr===0&&dc===1)bit=0;else if(dr===1&&dc===1)bit=1;else if(dr===1&&dc===0)bit=2;else if(dr===1&&dc===-1)bit=3;else return crossingEdge(edges,cols,nr,nc,r,c);return !!(edges[row*cols+col]&(1<<bit));}
function runs(flags,step,total){let start=null;const result=[];[...flags,false].forEach((flag,i)=>{if(flag&&start===null)start=i*step;else if(!flag&&start!==null){result.push([start,Math.min(i*step,total)]);start=null;}});return result;}
function sample(grid,coord,field){const [a,,x,,,y]=grid.transform;const col=Math.floor((coord[0]-x)/a),row=Math.floor((coord[1]-y)/grid.transform[4]);if(row<0||col<0||row>=grid.rows||col>=grid.cols)return null;const v=grid[field][row*grid.cols+col];return v===undefined||v===-9999?null:v;}
function analyse(coords, data){
  const route=lineString(coords),km=length(route),total=km*1000,step=25,n=Math.ceil(total/step),positions=Array.from({length:n+1},(_,i)=>Math.min(total,i*step));
  const points=positions.map(d=>along(route,d/1000).geometry.coordinates),heights=points.map(p=>sample(data.metrics,p,'heights')),hand=points.map(p=>sample(data.metrics,p,'hand'));
  const steep=Array.from({length:n},(_,i)=>{const middle=(positions[i]+positions[i+1])/2,left=Math.max(0,Math.min(n-6,Math.round((middle-75)/step))),right=Math.min(n,left+6);return heights[left]!==null&&heights[right]!==null&&positions[right]>positions[left]&&Math.abs(heights[right]-heights[left])/(positions[right]-positions[left])>.05;});
  const low=Array.from({length:n},(_,i)=>hand[i]!==null&&hand[i]<=5),steepRuns=runs(steep,step,total),lowRuns=runs(low,step,total).filter(([a,b])=>b-a>=150);
  const floodDates=Array.from({length:n},(_,i)=>{const coord=along(route,(positions[i]+positions[i+1])/2000);return data.floods.features.filter(f=>booleanPointInPolygon(coord,f)).map(f=>f.properties.from_time || null);});
  const floodFlags=floodDates.map(dates=>dates.length>0);
  const floodRuns=runs(floodFlags,step,total),hits=[];
  for(const feature of data.waterways.features){const geom=feature.geometry;if(geom.type!=='LineString'&&geom.type!=='MultiLineString')continue;for(const hit of lineIntersect(route,feature).features){const snapped=nearestPointOnLine(route,hit);hits.push({distance_m:snapped.properties.location*1000,coordinates:hit.geometry.coordinates,properties:feature.properties});}}
  hits.sort((a,b)=>a.distance_m-b.distance_m);const groups=[];for(const hit of hits){const group=groups.at(-1);if(group&&hit.distance_m-group.at(-1).distance_m<=60)group.push(hit);else groups.push([hit]);}
  const crossings=groups.map(group=>{const distance=group.reduce((a,b)=>a+b.distance_m,0)/group.length, widths=group.map(h=>Number(h.properties.width)).filter(v=>Number.isFinite(v)&&v>0),names=group.map(h=>h.properties.name).filter(Boolean);return {distance_m:Math.round(distance),coordinates:along(route,distance/1000).geometry.coordinates,label:widths.length===group.length?(Math.max(...widths)<=6?'Likely culvert':'Likely bridge'):'Crossing, check on site',source:'OSM waterway',name:names[0]||'Unnamed waterway',waterway:group[0].properties.waterway,osm_ids:[...new Set(group.map(h=>h.properties.osm_id))]};});
  const markers=floodRuns.map(([a,b])=>({distance_m:(a+b)/2,coordinates:along(route,(a+b)/2000).geometry.coordinates,label:'Flooding recorded',dates:[...new Set(floodDates.slice(Math.floor(a/step),Math.ceil(b/step)).flat().filter(Boolean))]}));
  return {geometry:route.geometry,length_km:km,steep_km:steepRuns.reduce((v,[a,b])=>v+b-a,0)/1000,flooded_km:floodRuns.reduce((v,[a,b])=>v+b-a,0)/1000,crossings,markers,steep_runs:steepRuns,low_runs:lowRuns,flood_runs:floodRuns,profile:positions.map((distance_m,i)=>({distance_m,height_m:heights[i]})),missing_elevation_samples:heights.filter(v=>v===null).length,missing_hand_samples:hand.filter(v=>v===null).length};
}
export function calculateSmartRoad(data,start,end){
  if(!booleanPointInPolygon(point(start),data.area)||!booleanPointInPolygon(point(end),data.area))throw new Error('Smart route not available here yet');
  const {grid,cost}=data,{cols,rows,transform:t}=grid,size=rows*cols;
  const cell=p=>{const c=Math.floor((p[0]-t[2])/t[0]),r=Math.floor((p[1]-t[5])/t[4]);return r>=0&&c>=0&&r<rows&&c<cols?r*cols+c:-1;};
  const first=cell(start),last=cell(end);if(first<0||last<0||!grid.valid[first]||!grid.valid[last])throw new Error('Elevation data is not available at an endpoint');
  const dist=new Float64Array(size);dist.fill(Infinity);dist[first]=0;const prev=new Int32Array(size);prev.fill(-1);const heap=new Heap();heap.push(0,first);const directions=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  while(heap.length){const [current,i]=heap.pop();if(current!==dist[i])continue;if(i===last)break;const r=Math.floor(i/cols),c=i%cols;for(const [dr,dc] of directions){const nr=r+dr,nc=c+dc,j=nr*cols+nc;if(nr<0||nc<0||nr>=rows||nc>=cols||!grid.valid[j]||(dr&&dc&&(!grid.valid[r*cols+nc]||!grid.valid[nr*cols+c])))continue;const metres=Math.hypot(t[4]*111320*dr,t[0]*111320*Math.cos(12.83*Math.PI/180)*dc),slope=Math.abs(grid.heights[j]-grid.heights[i])/metres;const factor=1+WEIGHTS.slope*slope+WEIGHTS.flood*cost.flood[j]+WEIGHTS.offRoad*!cost.roads[j]+WEIGHTS.building*cost.buildings[j]+WEIGHTS.waterLand*(grid.land[j]===80);const next=current+metres*factor+WEIGHTS.waterway*crossingEdge(cost.water_edges,cols,r,c,nr,nc);if(next<dist[j]){dist[j]=next;prev[j]=i;heap.push(next,j);}}}
  if(!Number.isFinite(dist[last]))throw new Error('No route found through the prepared elevation data');
  const path=[];for(let i=last;i!==first;i=prev[i]){if(i<0)throw new Error('Route is incomplete');path.push(i);}path.push(first);path.reverse();const coords=[start,...path.map(i=>[t[2]+(i%cols+.5)*t[0],t[5]+(Math.floor(i/cols)+.5)*t[4]]),end];
  const balanced=analyse(coords,data),straight=analyse([start,end],data);if(balanced.missing_elevation_samples||balanced.missing_hand_samples||straight.missing_elevation_samples||straight.missing_hand_samples)throw new Error('Route has missing elevation or HAND data');return {balanced,straight,weights:WEIGHTS};
}
