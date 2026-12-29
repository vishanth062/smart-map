import { DistrictTileStore } from './districtTiles.js';
import { calculateDistrictRoad } from './districtRouting.js';
let store,boundaryPromise;
self.onmessage=async event=>{
 const {id,base,start,end,width,projectType}=event.data;
 try {
  if(!store)store=new DistrictTileStore(base);
  boundaryPromise ||= fetch(`${base}boundary.geojson`).then(r=>{if(!r.ok)throw new Error('District boundary is unavailable');return r.json();});
  const [session,boundary]=await Promise.all([store.load(start,end,5000,progress=>self.postMessage({id,progress})),boundaryPromise]);
  self.postMessage({id,progress:{stage:'searching'}});
  const result=calculateDistrictRoad(session,start,end,width,projectType,boundary,stage=>self.postMessage({id,progress:{stage}}));
  self.postMessage({id,result});
 } catch(error){self.postMessage({id,error:error.message,adjustments:error.adjustments || null});}
};
