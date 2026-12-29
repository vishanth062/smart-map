import { toMetres } from './districtNetwork.js';

export const TILE_METRES = 3840, GRID = 128, FINE = 384;
const CELLS = GRID * GRID, FINE_CELLS = FINE * FINE, BYTE_LENGTH = 4 + 12 * CELLS + FINE_CELLS;
export function parseDistrictTile(buffer) {
  if (buffer.byteLength !== BYTE_LENGTH || String.fromCharCode(...new Uint8Array(buffer,0,4)) !== 'DKT1') throw new Error('Invalid district tile');
  let at=4;
  const heights=new Float32Array(buffer,at,CELLS);at+=4*CELLS;
  const hand=new Float32Array(buffer,at,CELLS);at+=4*CELLS;
  const take=()=>{const result=new Uint8Array(buffer,at,CELLS);at+=CELLS;return result;};
  const land=take(),flood=take(),roads=take(),valid=take(),blocked=new Uint8Array(buffer,at,FINE_CELLS);
  return {heights,hand,land,flood,roads,valid,blocked};
}
function pointSegmentDistance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
export function selectDistrictTiles(manifest,start,end,margin=5000){
  const a=toMetres(start),b=toMetres(end),half=Math.SQRT2*manifest.tile_size_m/2;
  return manifest.tiles.filter(tile=>{const [x,y]=tile.bounds_m;return pointSegmentDistance([x+manifest.tile_size_m/2,y+manifest.tile_size_m/2],a,b)<=margin+half;});
}
export class DistrictTileStore {
  constructor(base){this.base=base;this.cache=new Map();this.manifestPromise=null;}
  async manifest(){if(!this.manifestPromise)this.manifestPromise=fetch(`${this.base}manifest.json`).then(r=>{if(!r.ok)throw new Error('District routing tiles are not available');return r.json();});return this.manifestPromise;}
  async load(start,end,margin=5000,onProgress=()=>{}){
    const manifest=await this.manifest(),selected=selectDistrictTiles(manifest,start,end,margin);
    if(!selected.length)throw new Error('No district tiles cover these points');
    const compressed=manifest.encoding==='gzip';
    async function readTile(url, binary) {
      const response=await fetch(url);if(!response.ok)throw new Error(`Missing district tile ${url}`);
      if(!compressed || /gzip/i.test(response.headers.get('content-encoding') || ''))return binary ? response.arrayBuffer() : response.json();
      if(typeof DecompressionStream==='undefined'||!response.body)throw new Error('This browser cannot read compressed district tiles.');
      const decoded=new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
      return binary ? decoded.arrayBuffer() : decoded.json();
    }
    let completed=0; onProgress({stage:'loading',completed,total:selected.length});
    const tiles=await Promise.all(selected.map(async meta=>{
      if(!this.cache.has(meta.id))this.cache.set(meta.id,Promise.all([readTile(`${this.base}${meta.id}.bin${compressed?'.gz':''}`,true),readTile(`${this.base}${meta.id}.json${compressed?'.gz':''}`,false)]).then(([buffer,features])=>({...parseDistrictTile(buffer),...meta,features})).catch(error=>{this.cache.delete(meta.id);throw error;}));
      const tile=await this.cache.get(meta.id); onProgress({stage:'loading',completed:++completed,total:selected.length}); return tile;
    }));
    const keep=new Set(selected.map(tile=>tile.id));
    for(const key of this.cache.keys())if(this.cache.size>100&&!keep.has(key))this.cache.delete(key);
    return {manifest,tiles,margin};
  }
}

export function districtCell(tiles,easting,northing,resolution=30){
  const x=Math.floor(easting/TILE_METRES),y=Math.floor(northing/TILE_METRES),tile=tiles.get(`${x}_${y}`);if(!tile)return null;
  const col=Math.floor((easting-x*TILE_METRES)/resolution),row=Math.floor(((y+1)*TILE_METRES-northing)/resolution),size=resolution===10?FINE:GRID;
  if(row<0||col<0||row>=size||col>=size)return null;
  return {tile,index:row*size+col,row,col};
}
