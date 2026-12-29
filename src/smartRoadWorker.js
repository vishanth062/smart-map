import { calculateSmartRoad } from './smartRoad.js';
let dataPromise;
self.onmessage=async event=>{
  try{
    const base=event.data.base;
    dataPromise ||= Promise.all(['terrain.json','routing-grid.json','metrics-grid.json','area.geojson','waterways.geojson','floods.geojson'].map(async name=>{const r=await fetch(base+name);if(!r.ok)throw Error(`Could not load ${name}`);return r.json();})).then(([grid,cost,metrics,area,waterways,floods])=>({grid,cost,metrics,area,waterways,floods}));
    const data=await dataPromise,result=calculateSmartRoad(data,event.data.start,event.data.end);
    self.postMessage({id:event.data.id,result});
  }catch(error){self.postMessage({id:event.data.id,error:error.message});}
};
