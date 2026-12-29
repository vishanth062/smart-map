import { districtCell, TILE_METRES, FINE } from './districtTiles.js';
import { indexCrossingLines, toMetres, toGeographic, touchesMappedObstacle } from './districtNetwork.js';

class Heap {
  constructor(){this.items=[];}
  push(priority,node,cost){const a=this.items;let i=a.length;a.push([priority,node,cost]);while(i){const p=(i-1)>>1;if(a[p][0]<=priority)break;a[i]=a[p];i=p;}a[i]=[priority,node,cost];}
  pop(){const a=this.items,top=a[0],last=a.pop();if(a.length){let i=0;for(;;){let n=i*2+1;if(n>=a.length)break;if(n+1<a.length&&a[n+1][0]<a[n][0])n++;if(a[n][0]>=last[0])break;a[i]=a[n];i=n;}a[i]=last;}return top;}
  get length(){return this.items.length;}
}
const nodeKey=(x,y)=>x+y*100000;
const decode=key=>[key%100000,Math.floor(key/100000)];
function indexTiles(tiles){return new Map(tiles.map(tile=>[tile.id,tile]));}
export function sampleDistrict(tiles,easting,northing){
  const cell=districtCell(tiles,easting,northing,30);if(!cell||!cell.tile.valid[cell.index])return null;
  const {tile,index}=cell;return {height:tile.heights[index],hand:tile.hand[index],land:tile.land[index],flood:tile.flood[index],road:tile.roads[index]};
}
function fineBlocked(tiles,x,y){
  const cell=districtCell(tiles,(x+.5)*10,(y+.5)*10,10);if(!cell)return true;
  const row30=Math.floor(cell.row/3),col30=Math.floor(cell.col/3);
  return !cell.tile.valid[row30*128+col30]||!!cell.tile.blocked[cell.index];
}

/** Conservative obstacle avoidance, using mapped building and rail-yard cells. */
export function routeNewRoad(tileList,start,end,width,{resolution,project=toMetres,unproject=toGeographic,maxVisited=3000000,searchMarginMetres=5000}={}){
  if(!Number.isFinite(width)||width<2||width>200)throw new Error('Enter a road width between 2 and 200 metres.');
  const tiles=indexTiles(tileList),crossingIndex=indexCrossingLines({waterways:tileList.flatMap(t=>t.features?.waterways || []),railways:tileList.flatMap(t=>t.features?.railways || [])},project),crossingCache=new Map(),dense=tileList.some(tile=>(tile.features?.google_buildings?.length||0)+(tile.features?.buildings?.length||0)>1000);
  let step=resolution || (dense?10:30);if(step!==10&&step!==30)throw new Error('Unsupported terrain grid');
  const A=project(start),B=project(end),radius=Math.ceil(width/20),blockedCache=new Map();
  function clearFine(gx,gy){
    const key=nodeKey(gx,gy);if(blockedCache.has(key))return blockedCache.get(key);
    let clear=true;outer:for(let dx=-radius;dx<=radius;dx++)for(let dy=-radius;dy<=radius;dy++)if(fineBlocked(tiles,gx+dx,gy+dy)){clear=false;break outer;}
    blockedCache.set(key,clear);return clear;
  }
  function clearSegment(x,y,nx,ny){
    const count=step/10;
    for(let i=0;i<=count;i++){
      const t=i/count,fx=Math.floor(((x+.5)+(nx-x)*t)*step/10),fy=Math.floor(((y+.5)+(ny-y)*t)*step/10);
      if(!clearFine(fx,fy))return false;
      if(x!==nx&&y!==ny&&i<count){const next=(i+1)/count,nfx=Math.floor(((x+.5)+(nx-x)*next)*step/10),nfy=Math.floor(((y+.5)+(ny-y)*next)*step/10);if(nfx!==fx&&nfy!==fy&&(!clearFine(nfx,fy)||!clearFine(fx,nfy)))return false;}
    }
    return true;
  }
  function data(x,y){return sampleDistrict(tiles,(x+.5)*step,(y+.5)*step);}
  const initial=xy=>[Math.floor(xy[0]/step),Math.floor(xy[1]/step)];
  let first=initial(A),last=initial(B);
  if(step===30&&(!data(...first)||!data(...last)||!clearSegment(...first,...first)||!clearSegment(...last,...last))){step=10;first=initial(A);last=initial(B);}
  function candidates(position,cell,includeAlternatives=false){
    const originalClear=data(...cell)&&clearSegment(...cell,...cell);
    if(originalClear&&!includeAlternatives)return [{cell,coordinate:position,distance:0}];
    const options=originalClear?[{cell,coordinate:position,distance:0}]:[],radiusCells=Math.ceil(150/step);
    for(let dx=-radiusCells;dx<=radiusCells;dx++)for(let dy=-radiusCells;dy<=radiusCells;dy++){
      const x=cell[0]+dx,y=cell[1]+dy,coordinate=[(x+.5)*step,(y+.5)*step],distance=Math.hypot(coordinate[0]-position[0],coordinate[1]-position[1]);
      if((!originalClear||x!==cell[0]||y!==cell[1])&&distance<=150&&data(x,y)&&clearSegment(x,y,x,y))options.push({cell:[x,y],coordinate,distance});
    }
    options.sort((a,b)=>a.distance-b.distance||a.cell[0]-b.cell[0]||a.cell[1]-b.cell[1]);return options;
  }
  function nearbyBlockers(coordinate) {
    const margin=200/111320,near=feature=>{const geometry=feature.geometry;if(!geometry?.coordinates)return false;let found=false;const walk=coords=>{if(found)return;if(typeof coords[0]==='number'){if(Math.abs(coords[0]-coordinate[0])<=margin/Math.cos(coordinate[1]*Math.PI/180)&&Math.abs(coords[1]-coordinate[1])<=margin)found=true;}else for(const part of coords)walk(part);};walk(geometry.coordinates);return found;};
    const all=name=>tileList.flatMap(tile=>tile.features?.[name]||[]).filter(near),test=(data)=>touchesMappedObstacle([coordinate,coordinate],data,width+300,project),names=[];
    if(test({buildings:all('buildings'),google_buildings:all('google_buildings')}))names.push('mapped or modelled buildings');
    if(test({railway_yards:all('railway_yards')}))names.push('mapped railway yards');
    return names;
  }
  const starts=candidates(A,first),ends=candidates(B,last);
  if(!starts.length||!ends.length){const labels=[!starts.length?'A':null,!ends.length?'B':null].filter(Boolean).join(' and '),near=[...new Set([...(!starts.length?nearbyBlockers(start):[]),...(!ends.length?nearbyBlockers(end):[])])];throw new Error(`No usable 10 m grid location within 150 m of ${labels}. Nearby blockers: ${near.length?near.join(' and '):'district edge, missing terrain or the conservative obstacle mask'}. Try widening an existing road.`);}
  const moves=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  function search(origins,targets){
    const goal=new Map(targets.map(c=>[nodeKey(...c.cell),c])),dist=new Map(),previous=new Map(),originFor=new Map(),heap=new Heap();
    const centre=targets[0].cell,maxGoalDistance=targets.length===1?0:Math.max(...targets.map(c=>Math.hypot(c.cell[0]-centre[0],c.cell[1]-centre[1])*step));
    const heuristic=(x,y)=>Math.max(0,Math.hypot(x-centre[0],y-centre[1])*step-maxGoalDistance);
    for(const origin of origins){const key=nodeKey(...origin.cell);if(origin.distance<(dist.get(key)??Infinity)){dist.set(key,origin.distance);originFor.set(key,origin);heap.push(origin.distance+heuristic(...origin.cell),key,origin.distance);}}
    let visited=0,found=null;
    while(heap.length){const [,key,cost]=heap.pop();if(cost!==dist.get(key))continue;if(goal.has(key)){found=key;break;}if(++visited>maxVisited)throw new Error('The route search exceeded this device’s calculation limit. A full search was not completed; try closer points.');const [x,y]=decode(key),from=data(x,y);for(const [dx,dy] of moves){const nx=x+dx,ny=y+dy,next=data(nx,ny);if(!next||!clearSegment(x,y,nx,ny))continue;const metres=Math.hypot(dx,dy)*step,slope=Math.abs(next.height-from.height)/metres;const factor=1+4*slope+5*next.flood+.25*(!next.road)+8*(next.land===80),nextKey=nodeKey(nx,ny),edgeKey=key<nextKey?`${key}:${nextKey}`:`${nextKey}:${key}`;let crossingPenalty=crossingCache.get(edgeKey);if(crossingPenalty===undefined){const crossing=crossingIndex.count([(x+.5)*step,(y+.5)*step],[(nx+.5)*step,(ny+.5)*step]);crossingPenalty=crossing.water*2500+crossing.railway*500;crossingCache.set(edgeKey,crossingPenalty);}const candidate=cost+metres*factor+crossingPenalty;if(candidate<(dist.get(nextKey)??Infinity)){dist.set(nextKey,candidate);previous.set(nextKey,key);heap.push(candidate+heuristic(nx,ny),nextKey,candidate);}}}
    if(found===null)return null;
    const path=[];let key=found;for(;;){const [x,y]=decode(key);path.push([(x+.5)*step,(y+.5)*step]);if(!previous.has(key))break;key=previous.get(key);}path.reverse();return {path,start:originFor.get(key),end:goal.get(found)};
  }
  let result=search([starts[0]],[ends[0]]);
  if(!result){
    // A clear endpoint can still sit in an isolated pocket. Try every clear
    // location within 150 m on both ends before declaring the search exhausted.
    const expandedStarts=candidates(A,first,true),expandedEnds=candidates(B,last,true);
    if(expandedStarts.length>1||expandedEnds.length>1)result=search(expandedStarts,expandedEnds);
  }
  if(!result){const near=[...new Set([...nearbyBlockers(start),...nearbyBlockers(end)])],error=new Error(`No route was found after searching the loaded ${searchMarginMetres/1000} km corridor. The ${step} m search grid, obstacle mask and available terrain limit the search.${near.length?` Nearby mapped features include ${near.join(' and ')}; they may not be the cause.`:''} Try widening an existing road.`);error.adjustments=[{requested:start,coordinates:unproject(starts[0].coordinate),distanceMetres:starts[0].distance},{requested:end,coordinates:unproject(ends[0].coordinate),distanceMetres:ends[0].distance}];throw error;}
  const path=result.path,adjustments=[{requested:start,coordinates:unproject(result.start.coordinate),distanceMetres:result.start.distance},{requested:end,coordinates:unproject(result.end.coordinate),distanceMetres:result.end.distance}];
  const routeStart=result.start.distance?adjustments[0].coordinates:start,routeEnd=result.end.distance?adjustments[1].coordinates:end;
  return {coordinates:[routeStart,...path.map(unproject),routeEnd],adjustments,method:'new-road-terrain',resolutionMetres:step,searchMarginMetres,obstacles:'Mapped buildings and railway-yard polygons; missing features are unknown.'};
}
