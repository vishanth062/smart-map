import proj4 from 'proj4';

const UTM = '+proj=utm +zone=43 +datum=WGS84 +units=m +no_defs';
export const toMetres = coordinate => proj4('EPSG:4326', UTM, coordinate);
export const toGeographic = coordinate => proj4(UTM, 'EPSG:4326', coordinate);

class Heap {
  constructor(){this.items=[];}
  push(priority,value){const a=this.items;let i=a.length;a.push([priority,value]);while(i){const p=(i-1)>>1;if(a[p][0]<=priority)break;a[i]=a[p];i=p;}a[i]=[priority,value];}
  pop(){const a=this.items,top=a[0],last=a.pop();if(a.length){let i=0;for(;;){let n=i*2+1;if(n>=a.length)break;if(n+1<a.length&&a[n+1][0]<a[n][0])n++;if(a[n][0]>=last[0])break;a[i]=a[n];i=n;}a[i]=last;}return top;}
  get length(){return this.items.length;}
}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function nearestOnSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;const q=[a[0]+t*dx,a[1]+t*dy];return {point:q,t,distance:distance(p,q)};}
function intersects(a,b,c,d){const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);const on=(p,q,r)=>Math.min(p[0],q[0])-1e-7<=r[0]&&r[0]<=Math.max(p[0],q[0])+1e-7&&Math.min(p[1],q[1])-1e-7<=r[1]&&r[1]<=Math.max(p[1],q[1])+1e-7;return (x*y<0&&z*w<0)||(!x&&on(a,b,c))||(!y&&on(a,b,d))||(!z&&on(c,d,a))||(!w&&on(c,d,b));}
function ringContains(p,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function pointInPolygon(p,rings){return ringContains(p,rings[0])&&!rings.slice(1).some(r=>ringContains(p,r));}
function lineHitsPolygon(a,b,rings,radius){
  if(pointInPolygon(a,rings)||pointInPolygon(b,rings))return true;
  for(const ring of rings)for(let i=1;i<ring.length;i++){const c=ring[i-1],d=ring[i];if(intersects(a,b,c,d)||nearestOnSegment(c,a,b).distance<=radius||nearestOnSegment(a,c,d).distance<=radius||nearestOnSegment(b,c,d).distance<=radius)return true;}
  return false;
}
function bounds(points){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];}
class SpatialBins {
  constructor(size=200){this.size=size;this.bins=new Map();}
  add(item,b){const [x0,y0,x1,y1]=b.map(v=>Math.floor(v/this.size));for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=`${x},${y}`;if(!this.bins.has(k))this.bins.set(k,[]);this.bins.get(k).push(item);}}
  query(b){const result=new Set(),[x0,y0,x1,y1]=b.map(v=>Math.floor(v/this.size));for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(const item of this.bins.get(`${x},${y}`)||[])result.add(item);return result;}
}
function projectedPolygons(geom,project){if(geom.type==='Polygon')return [geom.coordinates.map(r=>r.map(project))];if(geom.type==='MultiPolygon')return geom.coordinates.map(p=>p.map(r=>r.map(project)));return [];}
function projectedLines(geom,project){if(geom.type==='LineString')return [geom.coordinates.map(project)];if(geom.type==='MultiLineString')return geom.coordinates.map(l=>l.map(project));return [];}
function stableFeatureKey(feature){const p=feature.properties||{};if(p.osm_id)return `${p.osm_type||'way'}:${p.osm_id}`;return `${p.source||'feature'}:${JSON.stringify(feature.geometry)}`;}
function buildIndexes(data,project,includeYards=false){
  const buildingBins=new SpatialBins(),lineBins=new SpatialBins(),seen=new Set();
  for(const feature of [...(data.buildings||[]),...(data.google_buildings||[]),...(includeYards ? data.railway_yards||[] : [])]){const key=stableFeatureKey(feature);if(seen.has(key))continue;seen.add(key);if(feature.geometry?.type==='Point'){const location=project(feature.geometry.coordinates);buildingBins.add({key,point:location},bounds([location]));}else for(const rings of projectedPolygons(feature.geometry,project)){const item={key,rings};buildingBins.add(item,bounds(rings[0]));}}
  for(const [kind,features] of [['water',data.waterways||[]],['railway',data.railways||[]]])for(const feature of features){const key=`${kind}:${feature.properties?.osm_id||''}`;for(const line of projectedLines(feature.geometry,project))for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],item={kind,key,a,b,props:feature.properties||{}};lineBins.add(item,bounds([a,b]));}}
  return {buildingBins,lineBins};
}

export function measureBuildingRecords(coordinates, data, width, project=toMetres) {
  const {buildingBins}=buildIndexes({...data,waterways:[],railways:[]},project),radius=width/2,unique=new Set();let occurrences=0;
  for(let i=1;i<coordinates.length;i++){
    const a=project(coordinates[i-1]),b=project(coordinates[i]),box=[Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius],hits=new Set();
    for(const item of buildingBins.query(box))if(item.point ? nearestOnSegment(item.point,a,b).distance<=radius : lineHitsPolygon(a,b,item.rings,radius))hits.add(item.key);
    occurrences+=hits.size;for(const key of hits)unique.add(key);
  }
  return {buildingRecords:unique.size,buildingOccurrences:occurrences};
}

export function touchesMappedObstacle(coordinates, data, width, project=toMetres) {
  const {buildingBins}=buildIndexes({...data,waterways:[],railways:[]},project,true),radius=width/2;
  for(let i=1;i<coordinates.length;i++){
    const a=project(coordinates[i-1]),b=project(coordinates[i]),box=[Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius];
    for(const item of buildingBins.query(box))if(item.point ? nearestOnSegment(item.point,a,b).distance<=radius : lineHitsPolygon(a,b,item.rings,radius))return true;
  }
  return false;
}

export function indexCrossingLines(data, project=toMetres) {
  const bins=new SpatialBins();
  for(const [kind,features] of [['water',data.waterways || []],['railway',data.railways || []]])for(const feature of features){
    const key=`${kind}:${feature.properties?.osm_id || JSON.stringify(feature.geometry)}`;
    for(const line of projectedLines(feature.geometry,project))for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],item={kind,key,a,b};bins.add(item,bounds([a,b]));
    }
  }
  return {count(a,b){const found=new Map();for(const item of bins.query(bounds([a,b])))if(intersects(a,b,item.a,item.b))found.set(item.key,item.kind);return [...found.values()].reduce((result,kind)=>{result[kind]++;return result;},{water:0,railway:0});}};
}

/** Route only along mapped road segments. Endpoint snap connectors are separate. */
export function routeExistingRoads(data,start,end,width,{project=toMetres,unproject=toGeographic,maxSnapMetres=100,compare=false}={}){
  if(!Number.isFinite(width)||width<2||width>200)throw new Error('Enter a road width between 2 and 200 metres.');
  const startXY=project(start),endXY=project(end),roads=[],seen=new Set();
  for(const feature of data.roads||[]){const p=feature.properties||{},coords=feature.geometry?.coordinates;if(feature.geometry?.type!=='LineString'||!p.from||!p.to||!coords||coords.length!==2)continue;const key=`${p.osm_id}:${p.from}:${p.to}`;if(seen.has(key))continue;seen.add(key);roads.push({a:project(coords[0]),b:project(coords[1]),from:p.from,to:p.to,props:p});}
  if(!roads.length)throw new Error('No mapped roads are available in this search area.');
  const snaps=[startXY,endXY].map(p=>{let best=null;for(let i=0;i<roads.length;i++){const hit=nearestOnSegment(p,roads[i].a,roads[i].b);if(!best||hit.distance<best.distance)best={...hit,index:i};}return best;});
  if(snaps.some(s=>!s||s.distance>maxSnapMetres))throw new Error(`Choose each endpoint within ${maxSnapMetres} m of a mapped road.`);
  const nodes=new Map(),adj=new Map(),addNode=(id,p)=>{if(!nodes.has(id))nodes.set(id,p);if(!adj.has(id))adj.set(id,[]);};
  for(let i=0;i<roads.length;i++){
    const road=roads[i];addNode(road.from,road.a);addNode(road.to,road.b);const split=[{t:0,id:road.from,point:road.a},{t:1,id:road.to,point:road.b}];
    for(let j=0;j<2;j++)if(snaps[j].index===i){const id=j?'@B':'@A';addNode(id,snaps[j].point);split.push({t:snaps[j].t,id,point:snaps[j].point});}
    split.sort((a,b)=>a.t-b.t);
    for(let k=1;k<split.length;k++){const a=split[k-1],b=split[k],segment={a:a.point,b:b.point,length:distance(a.point,b.point),props:road.props};adj.get(a.id).push({to:b.id,segment});adj.get(b.id).push({to:a.id,segment});}
  }
  const indexes=buildIndexes(data,project),costCache=new Map();
  function measure(segment){
    if(costCache.has(segment))return costCache.get(segment);
    const {a,b}=segment,radius=width/2,box=[Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius],buildings=new Set(),water=new Set(),railway=new Set(),railBridges=new Set();
    for(const item of indexes.buildingBins.query(box))if(item.point ? nearestOnSegment(item.point,a,b).distance<=radius : lineHitsPolygon(a,b,item.rings,radius))buildings.add(item.key);
    for(const item of indexes.lineBins.query(box))if(intersects(a,b,item.a,item.b)){
      if(item.kind==='water')water.add(item.key);
      else if((segment.props.bridge && segment.props.bridge!=='no')||(segment.props.tunnel && segment.props.tunnel!=='no')||(item.props.bridge && item.props.bridge!=='no')||(item.props.tunnel && item.props.tunnel!=='no'))railBridges.add(item.key);
      else railway.add(item.key);
    }
    const value={buildings,water,railway,railBridges};costCache.set(segment,value);return value;
  }
  function search(objective){
    const heap=new Heap(),dist=new Map([['@A',0]]),prev=new Map();heap.push(0,'@A');
    while(heap.length){const [d,id]=heap.pop();if(d!==dist.get(id))continue;if(id==='@B')break;for(const edge of adj.get(id)||[]){const m=objective==='shortest'?null:measure(edge.segment),crossings=m?m.water.size+m.railway.size:0,weight=objective==='shortest'?edge.segment.length:objective==='fewest'?edge.segment.length+m.buildings.size*1e9+crossings*500:edge.segment.length+(objective==='no-buildings'?0:m.buildings.size*100)+(objective==='no-crossings'?0:crossings*500),next=d+weight;if(next<(dist.get(edge.to)??Infinity)){dist.set(edge.to,next);prev.set(edge.to,{id,segment:edge.segment});heap.push(next,edge.to);}}}
    if(!dist.has('@B'))throw new Error('No connected mapped-road route was found within the search area.');
    const path=[],segments=[];for(let id='@B';id!==undefined;){path.push(nodes.get(id));if(id==='@A')break;const previous=prev.get(id);segments.push(previous.segment);id=previous.id;}path.reverse();segments.reverse();
    const buildings=new Set(),water=new Set(),railway=new Set(),railBridges=new Set();let buildingOccurrences=0,crossingOccurrences=0,lengthMetres=0;
    for(const segment of segments){const m=measure(segment);lengthMetres+=segment.length;buildingOccurrences+=m.buildings.size;crossingOccurrences+=m.water.size+m.railway.size;for(const [source,target] of [[m.buildings,buildings],[m.water,water],[m.railway,railway],[m.railBridges,railBridges]])for(const key of source)target.add(key);}
    return {coordinates:path.map(unproject),lengthMetres,buildingRecords:buildings.size,buildingOccurrences,waterRecords:water.size,railwayRecords:railway.size,railBridgeRecords:railBridges.size,buildingPenalty:buildingOccurrences*100,crossingPenalty:crossingOccurrences*500,cost:dist.get('@B'),segments:segments.map(s=>({osm_id:s.props.osm_id,from:s.props.from,to:s.props.to,length:s.length,name:s.props.name||null,ref:s.props.ref||null,oneway:s.props.oneway||null,coordinates:[unproject(s.a),unproject(s.b)],buildingOccurrences:measure(s).buildings.size,waterOccurrences:measure(s).water.size,railwayOccurrences:measure(s).railway.size,bridge:s.props.bridge||null}))};
  }
  const weighted=search('weighted'),shortest=compare?search('shortest'):null;
  const fewest=shortest&&weighted.lengthMetres>1.5*shortest.lengthMetres?search('fewest'):null;
  return {...weighted,snaps:snaps.map(s=>({coordinates:unproject(s.point),distanceMetres:s.distance})),weights:{building:100,waterOrRailway:500},method:'existing-road-network',shortest,fewest,...(compare==='audit'?{noBuildings:search('no-buildings'),noCrossings:search('no-crossings')}:{})};
}
