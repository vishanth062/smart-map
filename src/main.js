import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import { calculateCorridor } from './calculations.js';
import { sunlightDay, groundShadow, sunPosition, parseIndiaTime } from './solar.js';
import { PILOT_BOUNDS, PILOT_POLYGON, inPilot, setPilotPolygon, snapToWalkingNetwork, shortestWalkingRoute } from './walking.js';
import { booleanPointInPolygon, destination, point } from '@turf/turf';
import { openWalkScene } from './walkScene.js';
import { openRoadTerrain } from './roadTerrain.js';
import { routeMarkers } from './roadMarkers.js';

const $ = id => document.getElementById(id);
const escapeMapText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
document.querySelector('#app').innerHTML = `
<header class="topbar"><a class="brand" href="/" aria-label="Smart Map Planner home"><span class="brand-mark">↗</span><span>smart<span class="brand-light">map</span><small>PLANNER</small></span></a><span class="header-label">EARLY ACCESS <i></i> MAP PLANNING</span><span class="location-label"><span class="status-dot"></span> Your map, your plan</span></header>
<main class="workspace"><aside class="sidebar"><div class="sidebar-inner">
<div class="eyebrow"><span class="eyebrow-icon">⌁</span> SMART MAP PLANNER <span class="version">EARLY ACCESS</span></div>
<h1>A clearer view<br><em>starts here.</em></h1><p class="intro">Explore a road corridor, the sun at a home, or shade along a walking route.</p>
<nav class="mode-tabs" aria-label="Choose a planner"><button type="button" class="selected" data-mode="road" aria-pressed="true">Road</button><button type="button" data-mode="home" aria-pressed="false">Home sun</button><button type="button" data-mode="shade" aria-pressed="false">Route shade</button></nav>
<section id="road-panel" class="planner-panel"><div class="notice"><span>✳</span><p><strong>Plan a concept road</strong><br><small>Dakshina Kannada · 2011 district boundary. Mapped data may be incomplete.</small></p></div><section class="steps"><div class="step active"><span class="step-number">01</span><div><h2>Draw your route</h2><p>Click the map to select A and B. Drag a point to adjust it.</p><div class="route-controls"><button id="road-undo" disabled>↶ &nbsp;Undo</button><button id="road-redo" disabled>↷ &nbsp;Redo</button><button id="road-clear" disabled>Clear</button></div><div class="distance"><span>ROUTE LENGTH</span><strong id="road-distance">0.00 <small>km</small></strong></div></div></div><div class="step"><span class="step-number">02</span><div><h2>Road details</h2><label for="purpose">Road purpose</label><select id="purpose"><option>Local road</option><option>District road</option><option>State highway</option><option>Other</option></select><div class="form-row"><div><label for="lanes">Lanes</label><select id="lanes"><option>1</option><option selected>2</option><option>4</option><option>6</option></select></div><div><label for="width">Right of way <span>(m)</span></label><input id="width" type="number" min="2" max="200" step="0.5" value="20"></div></div><label for="road-type">Project type</label><select id="road-type"><option>New road</option><option>Widening an existing road</option></select></div></div><div class="step last"><span class="step-number">03</span><div><h2>Review &amp; calculate</h2><p>Confirm the inputs before calculating.</p><button class="primary" id="review">Review your route <span>↗</span></button></div></div></section></section>
<section id="home-panel" class="planner-panel" hidden><div class="notice"><span>☀</span><p><strong>Estimate window sunlight</strong><br><small>First select the home on the map. Add nearby buildings or trees to model their shadows.</small></p></div><div class="compact-section"><h2>1. Select your home</h2><p>Click its location on the map, then set the window direction and floor.</p><div class="tool-switch"><button data-tool="home" class="selected">Select home</button><button data-tool="obstacle">Add obstacles</button></div><p id="home-location">No home selected</p><div class="form-row"><div><label for="floor">Floor number</label><input id="floor" type="number" min="1" max="100" value="1"></div><div><label for="direction">Window faces</label><select id="direction"><option value="0">North</option><option value="45">North-east</option><option value="90">East</option><option value="135">South-east</option><option value="180">South</option><option value="225">South-west</option><option value="270">West</option><option value="315">North-west</option></select></div></div><div class="form-row"><div><label for="home-date">Date</label><input id="home-date" type="date" value="${today}"></div><div><label for="home-time">Shadow time (IST)</label><input id="home-time" type="time" value="12:00"></div></div><small class="hint">Floor 1 starts at ground level. Window height is estimated at 1.5 m, plus 3 m for each additional floor.</small></div><div id="home-obstacles"></div><button class="primary" id="home-calculate">Show sunlight estimate <span>↗</span></button><p class="model-warning">The model only includes obstacles you add. Nearby buildings, trees, weather and window dimensions are otherwise unknown.</p></section>
<section id="shade-panel" class="planner-panel" hidden><div class="notice"><span>◒</span><p><strong>Central Mangaluru pilot</strong><br><small>Compare the shortest and shadiest mapped walks for 15 April 2027.</small></p></div><div class="compact-section"><h2>1. Select A and B</h2><p>Choose an endpoint, then click the map inside the pilot. Each must be within 100 m of a mapped walkable street.</p><div class="tool-switch"><button data-tool="snapA" class="selected">Select A</button><button data-tool="snapB">Select B</button></div><div class="snap-card" id="snap-A"><strong>A · Start</strong><span>Not selected</span></div><div class="snap-card" id="snap-B"><strong>B · Destination</strong><span>Not selected</span></div><p id="snap-connectivity" class="snap-connectivity" aria-live="polite"></p><div class="route-controls"><button id="snap-clear">Clear points</button></div></div><div class="compact-section"><h2>2. Choose a time</h2><label for="shade-hour">15 April 2027 · <strong id="shade-hour-label">09:00 IST</strong></label><input id="shade-hour" type="range" min="7" max="18" step="1" value="9"><div class="slider-labels"><span>07:00</span><span>18:00</span></div><label class="street-switch"><input type="checkbox" id="show-streets"> Show streets</label><label class="street-switch"><input type="checkbox" id="show-obstacles"> Show buildings and canopy</label><button class="primary" id="find-walk" disabled>Compare walking routes <span>↗</span></button></div><section class="freshness-panel" aria-labelledby="freshness-title"><h2 id="freshness-title">Tree-cover freshness</h2><p id="freshness-dates" role="status">Loading imagery dates…</p><label class="street-switch"><input type="checkbox" id="show-freshness" checked disabled> Show uncertain areas</label><div class="freshness-legend"><span><i class="freshness-loss"></i> Tree cover may have changed</span><span><i class="freshness-green"></i> Possible new greenery</span><span><i class="freshness-unknown"></i> Not assessed</span></div><p>These are uncertain 10 m comparisons. Grass can look green. Shade and routes do not change.</p></section><details class="correction-panel"><summary>Add a missing obstacle (optional)</summary><p>Place a circular building or tree to add its shadow to the model. This does not remove existing data.</p><div class="form-row"><div><label for="correction-height">Height (m)</label><input id="correction-height" type="number" min="1" max="200" value="12"></div><div><label for="correction-radius">Radius (m)</label><input id="correction-radius" type="number" min="1" max="100" value="8"></div></div><div class="route-controls"><button data-tool="shadeObstacle">Place obstacle</button><button id="clear-corrections">Clear added</button></div><small id="correction-count" class="hint">0 corrections added</small></details><p class="model-warning">Estimated shade. Paths and trees may be missing. The snap connectors are not verified walking paths. Building heights and canopy data are estimates.</p></section>
<div class="sidebar-footer"><span>✧</span> Early estimates for better questions.<br><small>Check conditions in person.</small></div></div></aside>
<section class="map-area" aria-label="Planning map"><div id="map"></div><div class="map-heading"><div><span class="map-eyebrow">YOUR WORKSPACE</span><h2 id="map-title">Plan a road <span>↗</span></h2><p id="map-instruction">Click the map to start drawing.</p></div><div class="map-badge"><span class="status-dot"></span> INTERACTIVE MAP</div></div><div class="map-help" id="map-help"><span class="help-icon">⌖</span><div><strong id="help-title">Start with a point</strong><small id="help-text">Click the map to mark the beginning of your road.</small></div><span>↗</span></div><div class="map-legend" id="map-legend"><span class="legend-line"></span> Your route</div><section id="map-result" class="map-result" aria-live="polite" hidden></section></section></main>
<div class="modal-backdrop" id="modal" hidden><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="close" id="close-modal" aria-label="Close">×</button><div id="modal-content"></div></section></div><div id="message" class="toast" role="status" hidden></div>`;

$('shade-panel').insertAdjacentHTML('afterbegin', '<div class="compact-section"><label for="shade-city">Walking area</label><select id="shade-city" disabled><option value="mangaluru">Mangaluru</option><option value="udupi">Udupi</option><option value="mysuru">Mysuru</option><option value="bengaluru">Bengaluru</option></select><p id="shade-city-source" class="model-warning"></p></div>');
const cityAreas = {
 mangaluru: {name:'Mangaluru', directory:'pilot', polygon:PILOT_POLYGON, canopyDates:'2020-02-11', freshness:true},
 udupi: {name:'Udupi', directory:'cities/udupi', polygon:[[74.75586499421091,13.327450116059232],[74.75583775513071,13.354577299170439],[74.72813346046826,13.354549083155918],[74.72816379019012,13.327421959402814],[74.75586499421091,13.327450116059232]], canopyDates:'2017-12-08 and 2018-04-10', freshness:false},
 mysuru: {name:'Mysuru', directory:'cities/mysuru', polygon:[[76.6687035792428,12.291357160442963],[76.66887481012213,12.31847514690141],[76.64129500743871,12.318642320227895],[76.64112660319634,12.291523954641733],[76.6687035792428,12.291357160442963]], canopyDates:'2020-02-15 and 2020-02-16', freshness:false},
 bengaluru: {name:'Bengaluru', directory:'cities/bengaluru', polygon:[[77.61967464373492,12.961311315678476],[77.61995852986655,12.988410992348996],[77.59232386319485,12.988688235480117],[77.59204296320361,12.961587960883953],[77.61967464373492,12.961311315678476]], canopyDates:'2019-12-28', freshness:false}
};
const freshnessAttribution = 'Sentinel-2 © Copernicus via <a href="https://earth-search.aws.element84.com/">Earth Search</a>';
const obstacleControls = `<div class="compact-section obstacle-section"><h2>2. Model nearby obstacles</h2><p>Set a height and footprint radius, select <strong>Add obstacles</strong>, then click each building or tree on the map. Zoom in for precise placement. These obstacles apply to the home view.</p><div class="form-row"><div><label>Height (m)</label><input class="obstacle-height" aria-label="Obstacle height in metres" type="number" min="1" max="200" value="12"></div><div><label>Radius (m)</label><input class="obstacle-radius" aria-label="Obstacle radius in metres" type="number" min="1" max="100" value="8"></div></div><div class="route-controls"><button class="remove-obstacle">Remove last</button><button class="clear-obstacles">Clear obstacles</button></div><small class="hint obstacle-count">0 obstacles added</small></div>`;
$('home-obstacles').innerHTML = obstacleControls;
const state = { city:'mangaluru', mode: 'road', tool: 'road', road: {points: [], undo: [], redo: [], smart: null, failedAdjustments: null, smartStatus: '', smartRequest: 0}, snaps: {A: null, B: null}, walkNetwork: null, shadeData: null, buildingsData: null, canopyMeta: null, freshnessMeta: null, freshnessData: null, shadeCorrections: [], walkRoute: null, shortestRoute: null, home: null, obstacles: [], tileErrors: 0 };
const map = L.map('map', { zoomControl: false, minZoom: 2 }).setView([12.95, 75.1], 9);
let districtBoundary = null, districtLayer = null;
fetch(`${import.meta.env.BASE_URL}dakshina-kannada/boundary.geojson`).then(response => {
 if (!response.ok) throw new Error('district boundary');
 return response.json();
}).then(feature => {
 districtBoundary = feature;
 districtLayer = L.geoJSON(feature, {style:{color:'#b1831c',weight:2,dashArray:'7 6',fillOpacity:0},interactive:false});
 if (state.mode === 'road') districtLayer.addTo(map);
}).catch(() => { if (state.mode === 'road') toast('The district boundary could not be loaded. Road point selection is unavailable.'); });
function inDistrict(location) { return !!districtBoundary && booleanPointInPolygon(point(location), districtBoundary); }
function requireDistrict(location) {
 if (!districtBoundary) { toast('The district boundary is loading or unavailable.'); return false; }
 if (!inDistrict(location)) { toast('We cover Dakshina Kannada for now'); return false; }
 return true;
}
L.control.zoom({ position: 'bottomright' }).addTo(map);
$('road-panel').insertAdjacentHTML('beforeend', '<div class="compact-section"><button type="button" id="try-road-example" class="example-link">Try a Bantwal–Vittal example</button></div>');
$('try-road-example').onclick = () => { const start=[75.03,12.89],end=[75.10,12.77]; if (!requireDistrict(start) || !requireDistrict(end)) return; saveChange('road',[start,end]); map.fitBounds([[start[1],start[0]],[end[1],end[0]]],{padding:[55,55]}); };
$('road-distance').closest('.distance').insertAdjacentHTML('afterend', '<div id="road-progress" class="road-progress" role="status" aria-live="polite" hidden><strong id="road-progress-title">Finding the best route…</strong><div id="road-progress-bar" class="road-progress-bar" role="progressbar" aria-label="Loading map data"><span></span></div><small id="road-progress-detail"></small></div><p id="smart-road-status" class="model-warning" aria-live="polite"></p><button type="button" id="try-widening" class="try-widening" hidden>Try widening an existing road</button><div id="road-route-options" class="route-options"></div><button type="button" id="smart-road-3d" hidden>See this route in 3D ↗</button>');
$('try-widening').onclick = () => { $('road-type').value='Widening an existing road'; $('road-type').dispatchEvent(new Event('input')); };
$('smart-road-3d').onclick = async () => { try { await openRoadTerrain(state.road.smart); } catch { toast('The 3D view could not be opened. Use the 2D map.'); } };
let smartWorker, roadProgressTimer;
function stopRoadProgress() {
 clearInterval(roadProgressTimer); roadProgressTimer=null;
 $('road-progress').hidden=true;
}
function startRoadProgress() {
 stopRoadProgress();
 const started=Date.now(); let progress={stage:'loading',completed:0,total:0};
 const update=()=>{
  const elapsed=Math.floor((Date.now()-started)/1000),bar=$('road-progress-bar');
  const loading=progress.stage==='loading', measurable=loading&&progress.total>0;
  $('road-progress').hidden=false;
  $('road-progress-title').textContent=loading?'Loading map data…':progress.stage==='analysing'?'Checking the route…':'Finding the best route…';
  bar.classList.toggle('indeterminate',!measurable);
  if(measurable){const percent=Math.round(progress.completed/progress.total*100);bar.setAttribute('aria-valuenow',percent);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-label','Map tiles loaded');bar.firstElementChild.style.width=`${percent}%`;}
  else {bar.removeAttribute('aria-valuenow');bar.setAttribute('aria-label','Route calculation in progress');bar.firstElementChild.style.width='';}
  const count=measurable?`${progress.completed} of ${progress.total} map tiles loaded · `:'';
  $('road-progress-detail').textContent=`${count}${elapsed}s elapsed · Remaining time cannot be estimated yet`;
 };
 update();roadProgressTimer=setInterval(update,1000);
 return value=>{progress=value;update();};
}
map.createPane('source-data'); map.getPane('source-data').style.zIndex = 350;
map.createPane('freshness-data'); map.getPane('freshness-data').style.zIndex = 360;
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' }).on('tileerror', () => { if (++state.tileErrors === 4) toast('Base-map tiles could not be loaded. Drawing still works on the blank map.'); }).addTo(map);
const districtMapRenderer = L.canvas({padding:.1});
const networkLayer = L.layerGroup().addTo(map), dataLayer = L.layerGroup().addTo(map), freshnessLayer = L.layerGroup().addTo(map), resultLayer = L.layerGroup().addTo(map), routeLayer = L.layerGroup().addTo(map), obstacleLayer = L.layerGroup().addTo(map);
let timer;
function toast(message) { $('message').textContent = message; $('message').hidden = false; clearTimeout(timer); timer = setTimeout(() => $('message').hidden = true, 6000); }
function hideResult() { $('map-result').hidden = true; resultLayer.clearLayers(); routeLayer.eachLayer(l => { if (l instanceof L.Polyline) l.setStyle({opacity: .9}); }); }
function setTool(tool) { state.tool = tool; document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('selected', b.dataset.tool === tool)); updateInstructions(); }
function updateInstructions() {
 const name = state.mode === 'road' ? 'Plan a road' : state.mode === 'home' ? 'Check home sunlight' : 'Shaded walking routes';
 $('map-title').textContent = name;
 const text = state.mode === 'shade' ? (state.tool === 'shadeObstacle' ? 'Click inside the pilot to place an obstacle correction.' : state.walkRoute ? 'Use the time slider to compare shade.' : `Click inside the pilot to select ${state.tool === 'snapB' ? 'destination B' : 'start A'}.`) : state.tool === 'obstacle' ? 'Click the map to add a building or tree.' : state.mode === 'home' ? 'Click the map to select your home.' : 'Select A and B inside Dakshina Kannada.';
 $('map-instruction').textContent = text; $('help-text').textContent = text;
 $('help-title').textContent = state.mode === 'shade' ? (state.tool === 'shadeObstacle' ? 'Place an obstacle' : 'Select an endpoint') : state.tool === 'obstacle' ? 'Place an obstacle' : state.mode === 'home' ? 'Select a home' : 'Start with a point';
 $('map-help').hidden = state.mode === 'shade' ? !!state.snaps.A && !!state.snaps.B && state.tool !== 'shadeObstacle' : state.mode === 'home' ? !!state.home && state.tool !== 'obstacle' : state.road.points.length > 0;
}
function copyPoints(points) { return points.map(p => [...p]); }
function smartRoadStatus(result) {
 const name=result.label || (result.method==='existing-road-network'?'Mapped-road widening':'New road');
 const moves=result.adjustments?.filter(move=>move.distanceMetres>0) || [];
 const details=result.snaps ? `A and B are ${Math.round(result.snaps[0].distanceMetres)} m and ${Math.round(result.snaps[1].distanceMetres)} m from mapped roads; dotted connectors are not verified paths. ` : moves.length ? `Endpoint ${result.adjustments.map((move,i)=>move.distanceMetres>0?`${i?'B':'A'} moved ${Math.round(move.distanceMetres)} m`:null).filter(Boolean).join('; ')} to a usable grid location. Dotted moves are not verified paths. ` : '';
 const count=Number.isFinite(result.balanced.buildingRecords)?`${result.balanced.buildingRecords} mapped/modelled building footprint records in the corridor; overlapping sources can count a building more than once. `:'';
 return `${name} · ${result.balanced.length_km.toFixed(2)} km. ${details}${count}Mapped data may be incomplete; review on site.`;
}
function selectRoadOption(id) {
 const current=state.road.smart,option=current?.options?.find(item=>item.id===id);if(!option)return;
 state.road.smart={...current,...option,selectedOption:id};state.road.smartStatus=smartRoadStatus(state.road.smart);hideResult();renderMap();
}
function requestSmartRoad() {
 const road=state.road,id=++road.smartRequest;road.smart=null;road.failedAdjustments=null;stopRoadProgress();
 if(smartWorker){smartWorker.terminate();smartWorker=null;}
 if(road.points.length!==2){road.smartStatus='';renderMap();return;}
 const width=Number($('width').value),projectType=$('road-type').value;
 if(!Number.isFinite(width)||width<2||width>200){road.smartStatus='Enter a road width between 2 and 200 metres.';renderMap();return;}
 road.smartStatus='Finding the best route…';renderMap();
 const updateProgress=startRoadProgress();
 try {
  smartWorker=new Worker(new URL('./districtWorker.js',import.meta.url),{type:'module'});
  smartWorker.onmessage=event=>{const {id:responseId,result,error,adjustments,progress}=event.data;if(responseId!==state.road.smartRequest)return;if(progress){updateProgress(progress);return;}stopRoadProgress();state.road.smart=result||null;state.road.failedAdjustments=adjustments||null;if(result)map.attributionControl.addAttribution('Copernicus DEM · ASF HAND · ESA WorldCover CC BY 4.0 · Google Open Buildings CC BY 4.0 · NDEM/NRSC');state.road.smartStatus=error ? `${error}${adjustments?.some(move=>move.distanceMetres>0) ? ` Nearest attempted grid locations: ${adjustments.map((move,i)=>move.distanceMetres>0?`${i?'B':'A'} moved ${Math.round(move.distanceMetres)} m`:null).filter(Boolean).join('; ')}. Dotted moves are not verified paths.` : ''}` : smartRoadStatus(result);renderMap();if(result&&state.mode==='road'){const bounds=L.latLngBounds(result.balanced.geometry.coordinates.map(([lng,lat])=>[lat,lng]));road.points.forEach(([lng,lat])=>bounds.extend([lat,lng]));if(bounds.isValid())map.fitBounds(bounds,{padding:[60,60]});}};
  smartWorker.onerror=()=>{if(id!==state.road.smartRequest)return;stopRoadProgress();state.road.smart=null;state.road.smartStatus='The route could not be calculated. Please try again.';renderMap();};
  smartWorker.postMessage({id,base:`${window.location.origin}${import.meta.env.BASE_URL}dakshina-kannada/`,start:road.points[0],end:road.points[1],width,projectType});
 } catch {stopRoadProgress();road.smartStatus='The route could not be calculated. Please try again.';renderMap();}
}
function saveChange(which, next) { const r = state[which]; r.undo.push(copyPoints(r.points)); r.redo = []; r.points = copyPoints(next); hideResult(); requestSmartRoad(); }
function undo(which, source, target) { const r = state[which]; if (!r[source].length) return; r[target].push(copyPoints(r.points)); r.points = r[source].pop(); hideResult(); requestSmartRoad(); }
for (const which of ['road']) {
 $(`${which}-undo`).onclick = () => undo(which, 'undo', 'redo');
 $(`${which}-redo`).onclick = () => undo(which, 'redo', 'undo');
 $(`${which}-clear`).onclick = () => saveChange(which, []);
}
function renderMap() {
 routeLayer.clearLayers(); obstacleLayer.clearLayers();
 if (state.mode === 'road') {
  const route = state.road;
  if(route.smart?.scene) {
   const renderer=districtMapRenderer;
   L.geoJSON(route.smart.scene.roads,{renderer,interactive:false,style:{color:'#a8b7ad',weight:1,opacity:.8}}).addTo(routeLayer);
   L.geoJSON(route.smart.scene.water,{renderer,interactive:false,style:{color:'#65a9be',weight:2,opacity:.9}}).addTo(routeLayer);
   if(route.smart.scene.railways) L.geoJSON(route.smart.scene.railways,{renderer,interactive:false,style:{color:'#6b6f71',weight:2,dashArray:'5 4',opacity:.85}}).addTo(routeLayer);
   L.geoJSON(route.smart.scene.floods,{renderer,interactive:false,style:{color:'#cf8d28',weight:1,fillColor:'#f7b846',fillOpacity:.3}}).addTo(routeLayer);
  }
  if (route.points.length === 2) L.polyline(route.points.map(([lng,lat]) => [lat,lng]), {color:'#7f8d8c',weight:2,dashArray:'5 7',opacity:.85}).bindTooltip('Straight-line comparison; not a route').addTo(routeLayer);
  if(route.failedAdjustments) route.failedAdjustments.forEach(move=>{if(move.distanceMetres>0){const a=move.requested,b=move.coordinates;L.polyline([[a[1],a[0]],[b[1],b[0]]],{color:'#b68912',weight:3,dashArray:'3 6'}).bindTooltip(`Attempted move ${Math.round(move.distanceMetres)} m; not a verified path`).addTo(routeLayer);L.circleMarker([b[1],b[0]],{radius:5,color:'#b68912',fillColor:'#fff',fillOpacity:1}).addTo(routeLayer);}});
  if(route.smart) {
   if(route.smart.adjustments) route.smart.adjustments.forEach(move=>{if(move.distanceMetres>0){const a=move.requested,b=move.coordinates;L.polyline([[a[1],a[0]],[b[1],b[0]]],{color:'#b68912',weight:3,dashArray:'3 6'}).bindTooltip(`Moved ${Math.round(move.distanceMetres)} m to a usable grid location; connector is not a verified path`).addTo(routeLayer);L.circleMarker([b[1],b[0]],{radius:5,color:'#b68912',fillColor:'#fff',fillOpacity:1}).addTo(routeLayer);}});
   if(route.smart.snaps) route.smart.snaps.forEach((snap,i)=>{const a=route.points[i],b=snap.coordinates;L.polyline([[a[1],a[0]],[b[1],b[0]]],{color:'#b68912',weight:3,dashArray:'3 6'}).bindTooltip(`Straight connector to mapped road · ${Math.round(snap.distanceMetres)} m · not a verified path`).addTo(routeLayer);});
   L.polyline(route.smart.balanced.geometry.coordinates.map(([lng,lat])=>[lat,lng]),{color:'#12354e',weight:5,opacity:.95}).bindTooltip('Balanced route · concept only').addTo(routeLayer);
   for(const marker of routeMarkers(route.smart.balanced).filter(item=>item.mapVisible)) L.circleMarker([marker.coordinates[1],marker.coordinates[0]],{radius:8,color:'#fff',weight:2,fillColor:'#12354e',fillOpacity:1}).bindTooltip(String(marker.number),{permanent:true,direction:'center',className:'terrain-map-number'}).bindPopup(`${marker.number}. ${escapeMapText(marker.text)} · km ${(marker.distance_m/1000).toFixed(2)}`).addTo(routeLayer);
  }
  $('smart-road-status').textContent=route.smartStatus;$('smart-road-3d').hidden=!route.smart;$('try-widening').hidden=$('road-type').value!=='New road'||!/^No (route was found|usable 10 m grid)/.test(route.smartStatus);
  const choices=$('road-route-options');choices.replaceChildren();
  for(const option of route.smart?.options || []){const button=document.createElement('button');button.type='button';button.textContent=`${option.label} · ${option.balanced.length_km.toFixed(2)} km · ${option.balanced.buildingRecords} footprint records`;button.setAttribute('aria-pressed',String((route.smart.selectedOption || route.smart.id)===option.id));button.onclick=()=>selectRoadOption(option.id);choices.append(button);}
  if(route.smart?.options?.length){const note=document.createElement('p');note.className='model-warning';note.textContent='The fewer-building choice is best among the compared candidates, not a proof of the global minimum. Source footprints may overlap.';choices.append(note);}
  route.points.forEach(([lng,lat], i) => {
   const marker = L.marker([lat,lng], { draggable: true, keyboard: true, title: `Route point ${i + 1}`, icon: L.divIcon({ className: '', html: `<span class="route-point">${i === 0 ? 'A' : i === route.points.length - 1 ? 'B' : i + 1}</span>`, iconSize: [28,28], iconAnchor: [14,14] }) }).addTo(routeLayer);
   marker.on('click', L.DomEvent.stopPropagation);
   marker.on('dragend', () => { const p = marker.getLatLng(), next = copyPoints(route.points); if (!requireDistrict([p.lng,p.lat])) { marker.setLatLng([route.points[i][1],route.points[i][0]]); return; } next[i] = [p.lng,p.lat]; saveChange('road',next); });
  });
  $('road-distance').innerHTML = route.smart ? `${route.smart.balanced.length_km.toFixed(2)} <small>km</small>` : '— <small>km</small>';
  $('map-legend').innerHTML = route.smart ? '<span class="legend-line"></span> Calculated route <span class="legend-shortest"></span> Straight comparison' : '<span class="legend-shortest"></span> Straight comparison';
  $('road-undo').disabled = !route.undo.length; $('road-redo').disabled = !route.redo.length; $('road-clear').disabled = !route.points.length;
 } else if (state.mode === 'shade') {
  const a = state.snaps.A, b = state.snaps.B;
  $('find-walk').disabled = !a || !b;
  if (state.walkRoute && state.shortestRoute) {
   const shortest = state.shortestRoute.coordinates.map(([lng,lat]) => [lat,lng]);
   const shadiest = state.walkRoute.coordinates.map(([lng,lat]) => [lat,lng]);
   L.polyline(shortest,{color:'#fff',weight:17,opacity:1,interactive:false}).addTo(routeLayer);
   L.polyline(shortest,{color:'#7d8789',weight:14,dashArray:'9 8',opacity:1,interactive:false}).addTo(routeLayer);
   if (state.shadeData) {
   L.polyline(shadiest,{color:'#fff',weight:9,opacity:1,interactive:false}).addTo(routeLayer);
   L.polyline(shadiest,{color:'#12354e',weight:6,opacity:1,interactive:false}).addTo(routeLayer);
   const sunny = state.walkRoute.edges.flatMap(edge => edge.parts.filter(part => !part.shaded).map(part => part.coordinates.map(([lng,lat]) => [lat,lng])));
   if (sunny.length) L.polyline(sunny,{color:'#ffefae',weight:3,opacity:1,interactive:false}).addTo(routeLayer);
   }
  }
  state.shadeCorrections.forEach((o,i) => L.circle([o.location[1],o.location[0]],{radius:o.radius,color:'#ab6532',fillColor:'#ab6532',fillOpacity:.4,weight:2}).bindTooltip(`Added obstacle ${i+1}: ${o.height} m high, ${o.radius} m radius`).addTo(obstacleLayer));
  $('correction-count').textContent = `${state.shadeCorrections.length} correction${state.shadeCorrections.length === 1 ? '' : 's'} added`;
  $('snap-connectivity').textContent = a && b ? (a.component === b.component ? (state.walkRoute ? (state.shadeData ? 'Shortest and shadiest mapped walks calculated.' : 'Shortest mapped walk calculated.') : 'Both points are on the same connected part of the mapped network. A route has not been calculated.') : 'These points are on different connected parts of the mapped network. A route may not be found.') : '';
  for (const label of ['A','B']) {
   const selection = state.snaps[label];
   const card = $(`snap-${label}`);
   card.querySelector('span').textContent = selection ? `Snapped ${Math.round(selection.distanceMetres)} m to a mapped street` : 'Not selected';
   if (!selection) continue;
   const [lng,lat] = selection.coordinates, [clickLng,clickLat] = selection.requested;
   L.polyline([[clickLat,clickLng],[lat,lng]], {color:'#c28a00',weight:3,dashArray:'4 4',interactive:false}).addTo(routeLayer);
   L.circleMarker([clickLat,clickLng],{radius:5,color:'#c28a00',fillColor:'#fff',fillOpacity:1,interactive:false}).addTo(routeLayer);
   L.marker([lat,lng],{interactive:false,title:`Snapped ${label}`,icon:L.divIcon({className:'',html:`<span class="route-point">${label}</span>`,iconSize:[28,28],iconAnchor:[14,14]})}).addTo(routeLayer);
  }
 } else if (state.home) {
  const marker = L.marker([state.home[1],state.home[0]], { draggable: true, title: 'Home location', icon: L.divIcon({ className: '', html: '<span class="route-point home-point">⌂</span>', iconSize: [28,28], iconAnchor: [14,14] }) }).addTo(routeLayer);
  marker.on('click', L.DomEvent.stopPropagation); marker.on('dragend', () => { const p = marker.getLatLng(); state.home = [p.lng,p.lat]; hideResult(); renderMap(); });
 }
 if (state.mode === 'home') state.obstacles.forEach((o,i) => L.circle([o.location[1],o.location[0]], { radius:o.radius, color:'#765c48', fillColor:'#8b755c', fillOpacity:.45, weight:2 }).bindTooltip(`Obstacle ${i+1}: ${o.height} m tall, ${o.radius} m radius`).addTo(obstacleLayer));
 $('home-location').textContent = state.home ? `Selected: ${state.home[1].toFixed(5)}, ${state.home[0].toFixed(5)}` : 'No home selected';
 document.querySelectorAll('.obstacle-count').forEach(el => el.textContent = `${state.obstacles.length} obstacle${state.obstacles.length === 1 ? '' : 's'} added`);
 updateInstructions();
}
function showPilotNetwork() {
 networkLayer.clearLayers();
 L.polygon(PILOT_POLYGON.map(([lng,lat]) => [lat,lng]), {color:'#b37c00',weight:2,dashArray:'6 5',fillOpacity:0,interactive:false}).addTo(networkLayer);
 if (state.walkNetwork && $('show-streets').checked) L.geoJSON(state.walkNetwork, {style:{color:'#2c8298',weight:2,opacity:.75},interactive:false}).addTo(networkLayer);
}
async function fetchPilotJson(name) {
 const response = await fetch(`${import.meta.env.BASE_URL}${cityAreas[state.city].directory}/${name}`);
 if (!response.ok) throw new Error(name);
 return response.json();
}
async function loadPilot() {
 const city = state.city;
 $('shade-city').disabled = true;
 try {
  const network = state.walkNetwork || await fetchPilotJson('mangaluru-walk.geojson');
  if (city !== state.city) return;
  state.walkNetwork = network;
  if (state.walkNetwork.type !== 'FeatureCollection' || !state.walkNetwork.features?.length) throw new Error('walking network');
  if (state.mode === 'shade') showPilotNetwork();
 } catch { if (city !== state.city) return; $('shade-city').disabled = false; return toast('The walking network could not be loaded. Please refresh.'); }
 try {
  const shade = state.shadeData || await fetchPilotJson('mangaluru-shade.json');
  if (city !== state.city) return;
  state.shadeData = shade;
  if (!state.shadeData.hours?.length || !state.shadeData.segments || state.walkNetwork.features.some(f => !state.shadeData.segments[`${f.properties.way_id}:${f.properties.segment}`]?.length)) throw new Error('incomplete shade data');
  map.attributionControl.addAttribution('<a href="https://sites.research.google/gr/open-buildings/">Google Open Buildings</a> · <a href="https://registry.opendata.aws/dataforgood-fb-forestsv2/">Meta/WRI canopy</a> (imagery © Vantor) · CC BY 4.0');
 } catch { if (city !== state.city) return; state.shadeData = null; toast('Shade data could not be loaded. Shortest route remains available.'); }
 $('shade-city').disabled = false;
}
function showFreshness() {
 freshnessLayer.clearLayers();
 if (state.mode !== 'shade' || !$('show-freshness').checked || !state.freshnessData) return;
 const colors = {1:'#c65a20',2:'#7357ac',3:'#68767b'};
 const labels = {1:'Tree cover may have changed',2:'Possible new greenery',3:'Not assessed'};
 const [west,south,east,north] = state.freshnessMeta.pilot_bbox;
 L.polygon([PILOT_POLYGON.map(([lng,lat]) => [lat,lng]),[[south,west],[north,west],[north,east],[south,east]]],{pane:'freshness-data',stroke:false,fillColor:colors[3],fillOpacity:.55}).bindTooltip('Not assessed · freshness coverage is limited to the original pilot').addTo(freshnessLayer);
 L.geoJSON(state.freshnessData,{
  renderer:L.canvas({padding:.3,pane:'freshness-data'}),
  style:feature => ({stroke:false,fillColor:colors[feature.properties.type] || '#68767b',fillOpacity:.55}),
  onEachFeature:(feature,layer) => layer.bindTooltip(`${labels[feature.properties.type] || 'Not assessed'} · uncertain comparison`)
 }).addTo(freshnessLayer);
}
async function loadFreshness() {
 const city = state.city;
 if (!cityAreas[state.city].freshness) {
  map.attributionControl.removeAttribution(freshnessAttribution);
  state.freshnessMeta = null; state.freshnessData = null; freshnessLayer.clearLayers();
  $('freshness-dates').textContent = 'Tree-cover freshness has not been assessed for this area.';
  $('show-freshness').disabled = true;
  return;
 }
 try {
  if (!state.freshnessMeta || !state.freshnessData) {
   const [meta,features] = await Promise.all([fetchPilotJson('mangaluru-freshness.json'),fetchPilotJson('mangaluru-freshness.geojson')]);
   if (city !== state.city) return;
   if (!Array.isArray(meta.canopy_source_dates) || !meta.canopy_source_dates.length || !meta.sentinel_date || features.type !== 'FeatureCollection' || !Array.isArray(features.features)) throw new Error('invalid data');
   state.freshnessMeta = meta; state.freshnessData = features;
   map.attributionControl.addAttribution(freshnessAttribution);
  }
  $('freshness-dates').textContent = `Original central pilot only; the rest is not assessed. CHMv2 imagery: ${state.freshnessMeta.canopy_source_dates.join(', ')} · Sentinel-2: ${state.freshnessMeta.sentinel_date} (cloud-screened) · checked ${state.freshnessMeta.checked_at_utc.slice(0,10)}`;
  $('show-freshness').disabled = false;
  showFreshness();
 } catch {
  if (city !== state.city) return;
  state.freshnessMeta = null; state.freshnessData = null; freshnessLayer.clearLayers();
  $('freshness-dates').textContent = 'Freshness data unavailable. Shade calculations are unchanged.';
  $('show-freshness').disabled = true;
  toast('Tree-cover freshness data could not be loaded.');
 }
}
async function showObstacles() {
 dataLayer.clearLayers();
 if (!$('show-obstacles').checked || state.mode !== 'shade') return;
 const city = state.city;
 try {
  const [buildings,canopy] = await Promise.all([state.buildingsData || fetchPilotJson('mangaluru-buildings.geojson'),state.canopyMeta || fetchPilotJson('mangaluru-canopy.json')]);
  if (city !== state.city) return;
  state.buildingsData = buildings; state.canopyMeta = canopy;
  if (!$('show-obstacles').checked || state.mode !== 'shade') return;
  const [west,south,east,north] = state.canopyMeta.bounds;
  L.imageOverlay(`${import.meta.env.BASE_URL}${cityAreas[state.city].directory}/mangaluru-canopy.png`,[[south,west],[north,east]],{opacity:.7,interactive:false,pane:'source-data'}).addTo(dataLayer);
  L.geoJSON(state.buildingsData,{renderer:L.canvas({padding:.3,pane:'source-data'}),style:f=>({color:f.properties.height_status === 'assumed'?'#b47414':'#466776',weight:1,fillColor:f.properties.height_status === 'assumed'?'#e4a333':'#668394',fillOpacity:.35}),onEachFeature:(feature,layer)=>layer.bindTooltip(`Building height ${Number(feature.properties.height_m).toFixed(1)} m (${feature.properties.height_status === 'assumed' ? 'assumed' : 'Google 2.5D model estimate'})`)}).addTo(dataLayer);
 } catch { if (city !== state.city) return; $('show-obstacles').checked = false; dataLayer.clearLayers(); toast('Building or canopy display could not be loaded.'); }
}
function setMode(mode) {
 if (districtLayer) { if (mode === 'road' && !map.hasLayer(districtLayer)) districtLayer.addTo(map); else if (mode !== 'road' && map.hasLayer(districtLayer)) map.removeLayer(districtLayer); }
 state.mode = mode; hideResult(); networkLayer.clearLayers(); dataLayer.clearLayers(); freshnessLayer.clearLayers();
 for (const m of ['road','home','shade']) { $(`${m}-panel`).hidden = m !== mode; const button = document.querySelector(`[data-mode="${m}"]`); button.classList.toggle('selected',m === mode); button.setAttribute('aria-pressed',String(m === mode)); }
 $('map-legend').innerHTML = mode === 'road' ? '<span class="legend-line"></span> Your route' : mode === 'home' ? '<span class="legend-obstacle"></span> Added obstacle' : '<span class="legend-shortest"></span> Shortest <span class="legend-shadiest"></span> Shadiest <span class="legend-sunny"></span> Sunny';
 setTool(mode === 'home' ? 'home' : mode === 'shade' ? 'snapA' : 'road'); renderMap();
 if (mode === 'shade') { const city=cityAreas[state.city]; $('shade-city-source').textContent = `${city.name}: 3 × 3 km. Google modelled building heights: 2023; CHMv2 imagery: ${city.canopyDates}.`; $('shade-panel').querySelector('.notice strong').textContent = `${city.name} pilot`; const [west,south,east,north] = PILOT_BOUNDS; showPilotNetwork(); showObstacles(); map.fitBounds([[south,west],[north,east]], {padding:[30,30]}); loadPilot(); loadFreshness(); }
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
map.on('click', e => {
 const location = [e.latlng.lng,e.latlng.lat];
 if (state.mode === 'shade') {
  if (state.tool === 'shadeObstacle') {
   const height=Number($('correction-height').value), radius=Number($('correction-radius').value);
   if (!Number.isFinite(height) || height < 1 || height > 200 || !Number.isFinite(radius) || radius < 1 || radius > 100) return toast('Enter height 1–200 m and radius 1–100 m.');
   if (state.shadeCorrections.length >= 20) return toast('The pilot supports up to 20 corrections.');
   if (!inPilot(location)) return toast('Not available here yet. Choose a point inside the pilot area.');
   state.shadeCorrections.push({location,height,radius}); const hadRoute=!!state.walkRoute; renderMap(); if (hadRoute) compareWalks(false); return;
  }
  const label = state.tool === 'snapB' ? 'B' : 'A';
  state.snaps[label] = null; state.walkRoute = null; state.shortestRoute = null; hideResult();
  try {
   const snapped = snapToWalkingNetwork(location,state.walkNetwork);
   state.snaps[label] = {...snapped, requested:location};
   $('message').hidden = true;
   if (label === 'A') setTool('snapB');
  } catch(error) { toast(error.message); }
  renderMap(); return;
 }
 if (state.tool === 'obstacle') {
  const panel = $('home-panel'), height = Number(panel.querySelector('.obstacle-height').value), radius = Number(panel.querySelector('.obstacle-radius').value);
  if (!Number.isFinite(height) || height < 1 || height > 200 || !Number.isFinite(radius) || radius < 1 || radius > 100) return toast('Enter an obstacle height from 1–200 m and radius from 1–100 m.');
  if (state.obstacles.length >= 100) return toast('The model supports up to 100 obstacles.');
  state.obstacles.push({location,height,radius}); hideResult(); renderMap();
 } else if (state.mode === 'home') { state.home = location; hideResult(); renderMap(); }
 else if (requireDistrict(location)) saveChange('road',state.road.points.length>=2?[location]:[...state.road.points,location]);
});
$('snap-clear').onclick = () => { state.snaps = {A:null,B:null}; state.walkRoute = null; state.shortestRoute = null; hideResult(); setTool('snapA'); renderMap(); };
$('shade-city').onchange = () => {
 state.city = $('shade-city').value; setPilotPolygon(cityAreas[state.city].polygon);
 state.snaps = {A:null,B:null}; state.walkRoute = null; state.shortestRoute = null; state.shadeCorrections = [];
 state.walkNetwork = null; state.shadeData = null; state.buildingsData = null; state.canopyMeta = null; state.freshnessMeta = null; state.freshnessData = null;
 hideResult(); setMode('shade');
};
$('show-streets').onchange = showPilotNetwork;
$('show-obstacles').onchange = showObstacles;
$('show-freshness').onchange = showFreshness;
$('shade-hour').oninput = () => { $('shade-hour-label').textContent = `${String($('shade-hour').value).padStart(2,'0')}:00 IST`; if (state.walkRoute) compareWalks(false); };
$('clear-corrections').onclick = () => { state.shadeCorrections = []; const hadRoute=!!state.walkRoute; renderMap(); if (hadRoute) compareWalks(false); };
function samePath(a,b) { return a.edges.length === b.edges.length && a.edges.every((edge,i) => edge.segmentId === b.edges[i].segmentId && edge.from === b.edges[i].from && edge.to === b.edges[i].to); }
function compareWalks(fit = true) {
 try {
  if (!state.shadeData) {
   const shortest = shortestWalkingRoute(state.walkNetwork,state.snaps.A,state.snaps.B);
   if (!shortest) { state.walkRoute = null; state.shortestRoute = null; hideResult(); renderMap(); result('<div class="eyebrow">NO ROUTE FOUND</div><h3>No mapped walking route</h3><p>No walking route exists between these points on the available network. Try different endpoints.</p>'); return; }
   state.walkRoute = shortest; state.shortestRoute = shortest; hideResult(); renderMap();
   if (fit) { const bounds=L.latLngBounds(shortest.coordinates.map(([lng,lat]) => [lat,lng])); if(bounds.isValid()) map.fitBounds(bounds,{padding:[80,80],maxZoom:18}); }
   result(`<div class="eyebrow">SHORTEST WALK</div><h3>${(shortest.metres/1000).toFixed(2)} km</h3><p>Shade data is unavailable. The dashed route follows the mapped network.</p>`); return;
  }
  const options={shadeData:state.shadeData,hour:Number($('shade-hour').value),corrections:state.shadeCorrections};
  const shortest=shortestWalkingRoute(state.walkNetwork,state.snaps.A,state.snaps.B,options);
  const shadiest=shortestWalkingRoute(state.walkNetwork,state.snaps.A,state.snaps.B,{...options,mode:'shadiest'});
  if (!shortest || !shadiest) { state.walkRoute = null; state.shortestRoute = null; hideResult(); renderMap(); result('<div class="eyebrow">NO ROUTE FOUND</div><h3>No mapped walking route</h3><p>No walking route exists between these points on the available network. Try different endpoints.</p>'); return; }
  state.shortestRoute=shortest;state.walkRoute=shadiest;hideResult();renderMap();
  if (fit) { const bounds=L.latLngBounds([...shortest.coordinates,...shadiest.coordinates].map(([lng,lat]) => [lat,lng])); if (bounds.isValid()) map.fitBounds(bounds,{padding:[80,80],maxZoom:18}); }
  const lengthDiff=Math.round(shadiest.metres-shortest.metres), sunDiff=Math.round(shadiest.sunnyMetres-shortest.sunnyMetres);
  const label = samePath(shortest,shadiest) ? 'The shortest route is already the shadiest' : `${lengthDiff >= 0 ? '+' : ''}${lengthDiff} m distance · ${sunDiff >= 0 ? '+' : ''}${sunDiff} m in sun`;
  result(`<div class="eyebrow">15 APR 2027 · ${String(options.hour).padStart(2,'0')}:00 IST</div><h3>Compare your walks.</h3><div class="route-comparison"><div><strong>Shadiest</strong><span>${Math.round(shadiest.metres)} m</span><span>${Math.round(shadiest.sunnyMetres)} m sun</span></div><div><strong>Shortest</strong><span>${Math.round(shortest.metres)} m</span><span>${Math.round(shortest.sunnyMetres)} m sun</span></div></div><p class="route-difference">${label}</p><div class="walk-scene-actions"><button type="button" class="walk-scene-open" id="open-walk-scene">Shadiest in 3D ↗</button><button type="button" class="walk-scene-open" id="open-shortest-scene">Shortest in 3D ↗</button></div><p class="result-small">Estimated shade. Paths and trees may be missing. ${state.shadeData.assumed_buildings} building heights are assumed at ${state.shadeData.assumed_height_m} m, the pilot median. Weather, terrain and obstacles beyond 200 m are not modelled. Conditions and access may have changed. The dashed snap connectors are not verified walking paths.</p>`);
  $('open-walk-scene').onclick = () => showWalkScene('shadiest');
  $('open-shortest-scene').onclick = () => showWalkScene('shortest');
 } catch (error) { state.walkRoute=null;state.shortestRoute=null;hideResult();renderMap();toast(error.message); }
}
$('find-walk').onclick = () => compareWalks(true);
async function showWalkScene(kind) {
 const city=state.city, route=kind==='shortest'?state.shortestRoute:state.walkRoute, network=state.walkNetwork, shadeData=state.shadeData, corrections=[...state.shadeCorrections];
 const button=$(kind==='shortest'?'open-shortest-scene':'open-walk-scene'), originalLabel=button.textContent;
 const buttons=[$('open-walk-scene'),$('open-shortest-scene')];buttons.forEach(item=>item.disabled=true);button.textContent='Loading 3D view…';
 try {
  const [buildings,canopy]=await Promise.all([state.buildingsData || fetchPilotJson('mangaluru-buildings.geojson'),fetchPilotJson('canopy-scene.json')]);
  if (state.city!==city || (kind==='shortest'?state.shortestRoute:state.walkRoute)!==route) return;
  if (!Array.isArray(buildings.features) || !Array.isArray(canopy.points)) throw new Error('3D source data is incomplete.');
  state.buildingsData=buildings;
  openWalkScene({route,network,shadeData,hour:Number($('shade-hour').value),corrections,buildings,canopy,
   onHour:hour=>{$('shade-hour').value=String(hour);$('shade-hour-label').textContent=`${String(hour).padStart(2,'0')}:00 IST`;},
   onClose:()=>{compareWalks(false);$(kind==='shortest'?'open-shortest-scene':'open-walk-scene')?.focus({preventScroll:true});}});
 } catch { toast('The 3D source data could not be loaded.'); }
 finally { buttons.forEach(item=>{if (item.isConnected) item.disabled=false;});if (button.isConnected) button.textContent=originalLabel; }
}
document.querySelectorAll('.remove-obstacle').forEach(b => b.onclick = () => { state.obstacles.pop(); hideResult(); renderMap(); });
document.querySelectorAll('.clear-obstacles').forEach(b => b.onclick = () => { state.obstacles = []; hideResult(); renderMap(); });
['width','purpose','lanes','road-type','floor','direction','home-date','home-time'].forEach(id => $(id).addEventListener('input', hideResult));
let roadSettingsTimer;
['width','road-type'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(roadSettingsTimer); state.road.smartRequest++; stopRoadProgress(); if(smartWorker){smartWorker.terminate();smartWorker=null;} state.road.smart=null; state.road.failedAdjustments=null; state.road.smartStatus=state.road.points.length===2?'Finding the best route…':''; renderMap(); roadSettingsTimer=setTimeout(requestSmartRoad,300); }));
function result(html) { $('message').hidden = true; $('map-result').innerHTML = `<button class="result-close" aria-label="Close results">×</button>${html}`; $('map-result').hidden = false; $('map-result').querySelector('.result-close').onclick = () => { $('map-result').hidden = true; }; }
function fitLayer(layer) { const bounds = layer.getBounds(); if (bounds.isValid()) map.fitBounds(bounds, {padding: [100,100], maxZoom: 17}); }
function addShadows(sun) {
 let skipped = 0;
 for (const obstacle of state.obstacles) { const shadow = groundShadow(obstacle,sun); if (shadow) L.geoJSON(shadow, {style:{color:'#526e7c',weight:1,fillColor:'#526e7c',fillOpacity:.35},interactive:false}).addTo(resultLayer); else skipped++; }
 return skipped;
}
function closeModal() { $('modal').hidden = true; }
$('close-modal').onclick = closeModal; $('modal').onclick = e => { if (e.target === $('modal')) closeModal(); }; document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
$('review').onclick = () => {
 if (state.road.smartStatus === 'Finding the best route…') { $('road-progress').scrollIntoView({behavior:'smooth',block:'nearest'}); return; }
 if (!state.road.smart) return toast('A route has not been calculated.');
 let value; try { value = calculateCorridor(state.road.smart?.balanced.geometry.coordinates || state.road.points, Number($('width').value)); } catch(e) { return toast(e.message); }
 $('modal-content').innerHTML = `<div class="eyebrow">YOUR ROAD PLAN</div><h2 id="modal-title">Review your route.</h2><p class="modal-intro">Check the inputs before calculating.</p><dl class="summary"><div><dt>Route length</dt><dd>${value.km.toFixed(2)} km</dd></div><div><dt>Purpose</dt><dd>${$('purpose').value}</dd></div><div><dt>Lanes</dt><dd>${$('lanes').value}</dd></div><div><dt>Right of way</dt><dd>${Number($('width').value)} m</dd></div><div><dt>Project type</dt><dd>${$('road-type').value}</dd></div></dl><p class="modal-note">Area includes existing roads. New land is not calculated. Water crossings and flood exposure are incomplete and require on-site review.</p><button class="primary" id="confirm">Calculate estimate <span>↗</span></button>`;
 $('modal').hidden = false;
 $('confirm').onclick = () => { closeModal(); hideResult(); const layer = L.geoJSON(value.corridor, {style:{color:'#c28a00',weight:2,fillColor:'#ffdf75',fillOpacity:.55},interactive:false}).addTo(resultLayer); routeLayer.eachLayer(l => l.bringToFront?.()); fitLayer(layer); result(`<div class="eyebrow">ROAD CORRIDOR</div><h3>${value.km.toFixed(2)} km · ${value.hectares.toFixed(2)} ha</h3><p>≈ ${value.acres.toFixed(2)} acres of total corridor, including existing roads.</p><p class="result-small">Yellow shows the corridor. Early concept only. An engineer, survey and land records are needed before decisions.</p>`); };
};
function directionName(degrees) { return ({0:'N',45:'NE',90:'E',135:'SE',180:'S',225:'SW',270:'W',315:'NW'})[degrees]; }
$('home-calculate').onclick = () => {
 if (!state.home) return toast('Select your home on the map first.');
 let data; const floor = Number($('floor').value), direction = Number($('direction').value), date = $('home-date').value;
 try { data = sunlightDay(state.home, floor, direction, state.obstacles, date); } catch(e) { return toast(e.message); }
 const [hour, minute] = $('home-time').value.split(':').map(Number);
 let displayedSun; try { displayedSun = sunPosition(state.home, parseIndiaTime(date,hour,minute)); } catch(e) { return toast(e.message); }
 const year = date.slice(0,4);
 const seasons = [['Mar 21',`${year}-03-21`], ['Jun 21',`${year}-06-21`], ['Dec 21',`${year}-12-21`]].map(([label,day]) => [label, sunlightDay(state.home,floor,direction,state.obstacles,day).hours]);
 hideResult(); const skipped = addShadows(displayedSun);
 if (displayedSun.altitude > 0) {
  const end = destination(point(state.home), .15, displayedSun.bearing, {units:'kilometers'}).geometry.coordinates;
  L.polyline([[state.home[1],state.home[0]],[end[1],end[0]]], {color:'#d39505',weight:3,dashArray:'6 6',interactive:false}).addTo(resultLayer);
  L.marker([end[1],end[0]], {interactive:false,icon:L.divIcon({className:'sun-direction-icon',html:'☀',iconSize:[28,28],iconAnchor:[14,14]})}).addTo(resultLayer);
 }
 $('map-legend').innerHTML = '<span class="legend-sun"></span> Sun direction <span class="legend-obstacle"></span> Added obstacle';
 const labels = {direct:'Potential direct sun',blocked:'Blocked by added obstacles',away:'Window faces away',night:'Sun below horizon'};
 const timeline = data.samples.map((s,i) => `<span class="sun-${s}" title="${String(Math.floor(i/6)).padStart(2,'0')}:${String((i%6)*10).padStart(2,'0')} IST · ${labels[s]}"></span>`).join('');
 result(`<div class="eyebrow">WINDOW SUNLIGHT · ${date}</div><h3>${data.hours.toFixed(1)} hours</h3><p>Potential direct sun for a ${directionName(direction)}-facing window, sampled every 10 minutes in India Standard Time.</p><div class="sun-timeline" aria-label="Sunlight timeline for the selected day">${timeline}</div><div class="timeline-labels"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div><div class="season-chart">${seasons.map(([label,hours]) => `<div><span>${label}</span><span class="season-track"><i style="width:${Math.min(100,hours/12*100)}%"></i></span><b>${hours.toFixed(1)}h</b></div>`).join('')}</div><div class="sun-key"><span class="key-direct">Potential sun</span><span class="key-blocked">Modelled obstacle</span><span class="key-away">Facing away</span><span class="key-night">Night</span></div><p class="result-small">The yellow line points toward the sun. Blue map shadows show added obstacles at ${$('home-time').value} IST on the ground, not window-height shadows. ${skipped ? 'Some shadows are not drawn because the sun is too low. ' : ''}Obstacles not added, weather, trees and window dimensions are unknown.</p>`);
 map.setView([state.home[1],state.home[0]],Math.max(map.getZoom(),16));
};

renderMap();
