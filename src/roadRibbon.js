// The route data is never modified. This display-only curve removes small
// digitisation zigzags before the 3D road surface is drawn.
export function smoothRoadForDisplay(input, spacing = .08, passes = 2) {
  const points=input.filter((p,i)=>!i || Math.hypot(p.x-input[i-1].x,p.z-input[i-1].z)>1e-8);
  if(points.length<2)return points.map(p=>({...p}));
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
  const total=lengths.at(-1), count=Math.max(1,Math.ceil(total/spacing)), sampled=[];
  let segment=1;
  for(let i=0;i<=count;i++){
    const distance=total*i/count;
    while(segment<lengths.length-1 && lengths[segment]<distance)segment++;
    const a=points[segment-1],b=points[segment],f=(distance-lengths[segment-1])/(lengths[segment]-lengths[segment-1]);
    sampled.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f});
  }
  sampled[0]={...points[0]};sampled[sampled.length-1]={...points.at(-1)};
  let curve=sampled;
  for(let pass=0;pass<passes;pass++){
    const next=[curve[0]];
    for(let i=1;i<curve.length;i++){
      const a=curve[i-1],b=curve[i];
      next.push({x:.75*a.x+.25*b.x,y:.75*a.y+.25*b.y,z:.75*a.z+.25*b.z});
      next.push({x:.25*a.x+.75*b.x,y:.25*a.y+.75*b.y,z:.25*a.z+.75*b.z});
    }
    next.push(curve.at(-1));curve=next;
  }
  return curve;
}

export function makeRoadRibbon(points, width) {
  const positions=[],uv=[],indices=[];let distance=0;
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1,sideX=-dz/length*width/2,sideZ=dx/length*width/2;
    if(i)distance+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z);
    positions.push(p.x+sideX,p.y,p.z+sideZ,p.x-sideX,p.y,p.z-sideZ);
    uv.push(0,distance/.12,1,distance/.12);
    if(i){const n=i*2;indices.push(n-2,n,n-1,n-1,n,n+1);}
  }
  return {positions,uv,indices};
}
