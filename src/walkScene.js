import { rescoreWalkingRoute } from './walking.js';

const WALK_METRES_PER_MINUTE = 5000 / 60;
const directions = ['north','north-east','east','south-east','south','south-west','west','north-west'];
export function walkMinutes(metres) { return Math.round(metres / WALK_METRES_PER_MINUTE); }
export function sunDirection(bearing) { return directions[Math.round(((bearing % 360) + 360) % 360 / 45) % 8]; }

function makeProjector(route, width, height) {
  const points = route.coordinates, origin = points[0], cos = Math.cos(origin[1] * Math.PI / 180);
  const metres = ([lon,lat]) => [(lon-origin[0])*111320*cos, (lat-origin[1])*111320];
  const end = metres(points.at(-1)), magnitude = Math.hypot(...end);
  const axis = magnitude > 1 ? [end[0]/magnitude,end[1]/magnitude] : [1,0];
  const raw = ([x,y],z=0) => {
    const u=x*axis[0]+y*axis[1], v=-x*axis[1]+y*axis[0];
    return [(u-v)*.866,(u+v)*.5-z*.8];
  };
  const projected=points.map(p=>raw(metres(p))), xs=projected.map(p=>p[0]), ys=projected.map(p=>p[1]);
  const minX=Math.min(...xs)-100,maxX=Math.max(...xs)+100,minY=Math.min(...ys)-100,maxY=Math.max(...ys)+100;
  const scale=Math.min((width-70)/(maxX-minX),(height-150)/(maxY-minY));
  const xOffset=(width-(maxX-minX)*scale)/2-minX*scale;
  const yOffset=(height-70-(maxY-minY)*scale)/2-minY*scale;
  return {metres, scale, point:(p,z=0)=>{const q=raw(p,z);return [q[0]*scale+xOffset,q[1]*scale+yOffset];}};
}

function path(ctx, points, close=false) {
  if (!points.length) return;
  ctx.beginPath(); ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  if (close) ctx.closePath();
}

function distanceToRoute(p, route) {
  let best=Infinity;
  for (let i=1;i<route.length;i++) {
    const a=route[i-1],b=route[i],dx=b[0]-a[0],dy=b[1]-a[1], d=dx*dx+dy*dy;
    const t=d ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)) : 0;
    best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy));
  }
  return best;
}

function sceneObjects(buildings, canopy, route, projector, corrections) {
  const routeMetres=route.coordinates.map(projector.metres);
  const xs=routeMetres.map(p=>p[0]), ys=routeMetres.map(p=>p[1]);
  const bounds=[Math.min(...xs)-200,Math.min(...ys)-200,Math.max(...xs)+200,Math.max(...ys)+200];
  const nearby = p => p[0]>=bounds[0] && p[0]<=bounds[2] && p[1]>=bounds[1] && p[1]<=bounds[3];
  const objects=[];
  for (const feature of buildings.features) {
    const geom=feature.geometry;
    const polygons=geom?.type==='Polygon'?[geom.coordinates]:geom?.type==='MultiPolygon'?geom.coordinates:[];
    for (const polygon of polygons) {
      const ring=polygon[0]?.map(projector.metres); if (!ring?.length) continue;
      const centre=ring.reduce((a,p)=>[a[0]+p[0]/ring.length,a[1]+p[1]/ring.length],[0,0]);
      if (!nearby(centre)) continue;
      const distance=distanceToRoute(centre,routeMetres); if(distance>120) continue;
      objects.push({type:'building',ring,centre,height:Number(feature.properties.height_m)||0,assumed:feature.properties.height_status==='assumed',distance});
    }
  }
  for (const [lon,lat,height] of canopy.points) {
    const centre=projector.metres([lon,lat]); if(!nearby(centre)) continue;
    const distance=distanceToRoute(centre,routeMetres); if(distance>95) continue;
    objects.push({type:'canopy',centre,height,distance});
  }
  for (const correction of corrections) objects.push({type:'correction',centre:projector.metres(correction.location),height:correction.height,radius:correction.radius,distance:0});
  objects.sort((a,b)=>a.distance-b.distance);
  const items=[], occupied=new Set(); let buildingCount=0, canopyCount=0, truncated=false;
  for (const object of objects) {
    if (object.type==='canopy') {
      const cell=`${Math.floor(object.centre[0]/32)},${Math.floor(object.centre[1]/32)}`;
      if (occupied.has(cell) || canopyCount>=150) {truncated=true;continue;}
      occupied.add(cell); canopyCount++;
    } else if (object.type==='building') {
      if (buildingCount>=250) {truncated=true;continue;}
      buildingCount++;
    }
    items.push(object);
  }
  return {items, truncated};
}

function drawScene(canvas, route, objects, sun) {
  const width=canvas.clientWidth,height=canvas.clientHeight,dpr=window.devicePixelRatio||1;
  if (!width || !height) return;
  canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#e8eee4';ctx.fillRect(0,0,width,height);
  const projection=makeProjector(route,width,height), project=projection.point;
  const shift=heightMetres=>{
    const length=Math.min(200,heightMetres/Math.tan(sun.altitude*Math.PI/180));
    return [-Math.sin(sun.bearing*Math.PI/180)*length,-Math.cos(sun.bearing*Math.PI/180)*length];
  };
  // Shadows are a schematic projection of the displayed source heights.
  ctx.fillStyle='rgba(100,126,137,.38)';
  for (const o of objects) {
    const [dx,dy]=shift(o.height);
    if(o.type==='building') {
      const ground=o.ring.map(p=>project(p)), displaced=o.ring.map(p=>project([p[0]+dx,p[1]+dy]));
      path(ctx,ground,true);ctx.fill();path(ctx,displaced,true);ctx.fill();
      for(let i=1;i<ground.length;i++){path(ctx,[ground[i-1],ground[i],displaced[i],displaced[i-1]],true);ctx.fill();}
    } else {
      const a=project(o.centre),b=project([o.centre[0]+dx,o.centre[1]+dy]);
      ctx.strokeStyle='rgba(100,126,137,.35)';ctx.lineWidth=Math.max(3,(o.radius||8)*projection.scale*1.4);ctx.lineCap='round';path(ctx,[a,b]);ctx.stroke();
    }
  }
  const coords=route.coordinates.map(p=>project(projection.metres(p)));
  ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(8,Math.min(21,12*projection.scale));ctx.lineJoin='round';ctx.lineCap='round';path(ctx,coords);ctx.stroke();
  const sorted=[...objects].sort((a,b)=>project(a.centre)[1]-project(b.centre)[1]);
  for (const o of sorted) {
    if(o.type==='building') {
      const ground=o.ring.map(p=>project(p)),top=o.ring.map(p=>project(p,o.height));
      ctx.lineWidth=1;ctx.strokeStyle=o.assumed?'#9a9582':'#688194';ctx.setLineDash(o.assumed?[4,3]:[]);
      for(let i=1;i<ground.length;i++){path(ctx,[ground[i-1],ground[i],top[i],top[i-1]],true);ctx.fillStyle=o.assumed?'#e9e5d9':(i%2?'#b4c4ca':'#dce5e7');ctx.fill();ctx.stroke();}
      path(ctx,top,true);ctx.fillStyle=o.assumed?'#faf8ef':'#f4f7f7';ctx.fill();ctx.stroke();ctx.setLineDash([]);
    } else {
      const base=project(o.centre),top=project(o.centre,o.height);
      const radius=Math.max(2.5,Math.min(12,(o.radius||8)*projection.scale));
      ctx.strokeStyle='#7b6751';ctx.lineWidth=Math.max(1,2*projection.scale);path(ctx,[base,top]);ctx.stroke();
      ctx.fillStyle=o.type==='correction'?'#b87f4d':'#5d9472';ctx.beginPath();ctx.arc(top[0],top[1],radius,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=o.type==='correction'?'#d7a16d':'#8fbd99';ctx.beginPath();ctx.arc(top[0]-radius*.22,top[1]-radius*.2,radius*.64,0,Math.PI*2);ctx.fill();
    }
  }
  // Shade colours come directly from the route's per-sample masks.
  for (const edge of route.edges) for (const part of edge.parts) {
    const line=part.coordinates.map(p=>project(projection.metres(p)));
    ctx.lineWidth=7;ctx.strokeStyle='#12354e';path(ctx,line);ctx.stroke();
    if(!part.shaded){ctx.lineWidth=4;ctx.strokeStyle='#ffefae';path(ctx,line);ctx.stroke();}
  }
  for (const [index,label] of [[0,'A'],[coords.length-1,'B']]) {
    const [x,y]=coords[index];ctx.strokeStyle='#12354e';ctx.lineWidth=2;path(ctx,[[x,y],[x,y-19]]);ctx.stroke();
    ctx.fillStyle='#12354e';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y-28,13,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y-28);
  }
}

export function openWalkScene({route, network, shadeData, hour, corrections, buildings, canopy, onHour, onClose}) {
  const root=document.createElement('section'); root.className='walk-scene';root.setAttribute('aria-label','3D walking shade view');
  root.innerHTML=`<aside class="walk-scene-side"><div class="walk-scene-brand">Smart Map</div><h1>See where your<br>shade comes from</h1><div class="walk-scene-stats"><div><strong data-total></strong><span>total walk</span></div><div><strong data-sunny></strong><span>in the sun</span></div></div><div class="walk-scene-bar" aria-label="Shade along the walk"></div><div class="walk-scene-ends"><span>A, start</span><span>B, end</span></div><p data-sun-description></p><div class="walk-scene-legend"><span><i class="sunny"></i> Sunny path</span><span><i class="shaded"></i> Shaded path</span><span><i class="assumed"></i> Building height is assumed</span></div><div class="walk-scene-bottom"><button type="button" data-close>Back to simple map</button><p>Estimated shade · 15 April 2027. Minutes assume 5 km/h; snap connectors are excluded.</p><p>Canopy symbols represent 16 m source cells, not individual trees. Shadows are illustrative. Paths, trees and buildings may be missing.</p><p data-limit hidden>Some surrounding buildings and canopy cells are omitted for clarity.</p></div></aside><div class="walk-scene-map"><canvas aria-label="Isometric view of the selected walking route"></canvas><div class="walk-scene-sun"><span>☀</span><strong data-sun-marker></strong></div><div class="walk-scene-control"><div><strong>Move the time</strong><strong data-hour></strong></div><input type="range" min="7" max="18" step="1" aria-label="Time in India Standard Time"><div><span>7 am</span><span>6 pm</span></div></div><p class="walk-scene-credit">© OpenStreetMap contributors · Google Open Buildings · Meta/WRI CHMv2 (imagery © Vantor) · CC BY 4.0</p></div>`;
  root.tabIndex=-1; document.body.append(root);
  const $=selector=>root.querySelector(selector), canvas=$('canvas'), slider=$('input');
  const projection=makeProjector(route,1000,700), scene=sceneObjects(buildings,canopy,route,projection,corrections);
  $('[data-limit]').hidden=!scene.truncated;
  let current=route;
  function update(value) {
    const h=Number(value),sun=shadeData.sun.find(item=>item.hour===h);
    current=rescoreWalkingRoute(route,network,shadeData,h,corrections);
    slider.value=String(h); $('[data-hour]').textContent=`${String(h).padStart(2,'0')}:00 IST`;
    $('[data-total]').textContent=`${walkMinutes(current.metres)} min`;
    $('[data-sunny]').textContent=`${walkMinutes(current.sunnyMetres)} min`;
    const direction=sunDirection(sun.bearing);$('[data-sun-marker]').textContent=`Sun from the ${direction}`;
    const angle=sun.bearing*Math.PI/180, origin=projection.point([0,0]);
    const sunSide=projection.point([Math.sin(angle),Math.cos(angle)])[0]>=origin[0];
    $('.walk-scene-sun').style.left=sunSide?'auto':'30px';$('.walk-scene-sun').style.right=sunSide?'30px':'auto';
    $('[data-sun-description]').textContent=`The sun is in the ${direction}. The path colours show estimated shade along this selected walk.`;
    const bar=$('.walk-scene-bar');bar.replaceChildren();
    for(const edge of current.edges) for(const part of edge.parts){const piece=document.createElement('span');piece.className=part.shaded?'shaded':'sunny';piece.style.flexGrow=String(part.metres);bar.append(piece);}
    bar.setAttribute('aria-label',`${walkMinutes(current.sunnyMetres)} minutes in sun out of ${walkMinutes(current.metres)} minutes at 5 kilometres per hour`);
    drawScene(canvas,current,scene.items,sun); onHour(h);
  }
  slider.addEventListener('input',()=>update(slider.value));
  const resize=()=>drawScene(canvas,current,scene.items,shadeData.sun.find(item=>item.hour===Number(slider.value)));
  window.addEventListener('resize',resize);
  $('[data-close]').addEventListener('click',()=>{window.removeEventListener('resize',resize);root.remove();onClose();});
  update(hour); root.focus({preventScroll:true});
}
