import L from 'leaflet';
import { openRoadTerrain } from './roadTerrain.js';
import { routeMarkers } from './roadMarkers.js';

const escapeMapText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const sourceAttribution = 'Copernicus DEM · ASF HAND CC0 · ESA WorldCover 2021 CC BY 4.0';

export function addBantwalLayers(map, {onShow = () => {}, onClear = () => {}} = {}) {
  const panel = document.createElement('section');
  panel.className = 'compact-section';
  panel.innerHTML = `<h2>Bantwal–Vittal example</h2><p>This is a separate example, not a route for the points you draw. Smart routing and 3D for your own points are available only inside the prepared area.</p><button type="button" class="primary" data-load>Show example route in 2D ↗</button><button type="button" class="primary" data-3d>See example route in 3D ↗</button><div data-status aria-live="polite"></div>`;
  document.querySelector('#road-panel').append(panel);
  const button = panel.querySelector('[data-load]');
  const openButton = panel.querySelector('[data-3d]');
  const status = panel.querySelector('[data-status]');
  let dataPromise, activeLayers = [], layerControl, routeLayer, badge, generation = 0;

  async function getData() {
    if (!dataPromise) {
      const base = `${import.meta.env.BASE_URL}bantwal-vittal/`;
      const names = ['area', 'waterways', 'roads', 'railways', 'bridges', 'buildings', 'protected', 'floods', 'rasters', 'balanced-route'];
      dataPromise = Promise.all(names.map(async name => {
        const response = await fetch(`${base}${name}${name === 'rasters' || name === 'balanced-route' ? '.json' : '.geojson'}`);
        if (!response.ok) throw new Error(name);
        return response.json();
      })).then(values => Object.fromEntries(names.map((name, index) => [name, values[index]])));
      dataPromise.catch(() => { dataPromise = null; });
    }
    return dataPromise;
  }

  function clear() {
    generation++;
    const wasActive = !!routeLayer;
    for (const layer of activeLayers) map.removeLayer(layer);
    activeLayers = [];
    if (layerControl) map.removeControl(layerControl);
    layerControl = null;
    routeLayer = null;
    badge?.remove();
    badge = null;
    map.attributionControl.removeAttribution(sourceAttribution);
    status.replaceChildren();
    if (wasActive) onClear();
  }

  async function showExample() {
    const ticket = generation;
    const data = await getData();
    if (ticket !== generation) throw new DOMException('Example preview cancelled', 'AbortError');
    onShow();
    if (!routeLayer) {
      const base = `${import.meta.env.BASE_URL}bantwal-vittal/`;
      const boundary = L.geoJSON(data.area, {style:{color:'#12354e',weight:2,dashArray:'6 6',fillOpacity:0}});
      const overlays = {'Example boundary (5 km)':boundary};
      const styles = {waterways:'#228aa3', roads:'#6c7580', railways:'#542e70', bridges:'#d08212', buildings:'#924f43', protected:'#39834c'};
      for (const name of Object.keys(styles)) overlays[`OSM ${name} (ways only)`] = L.geoJSON(data[name], {style:{color:styles[name],weight:name === 'roads' ? 1 : 3,fillOpacity:.3}});
      const plan = data['balanced-route'];
      routeLayer = L.geoJSON(plan.balanced.geometry, {style:{color:'#12354e',weight:6}}).bindTooltip('Bantwal–Vittal example · balanced route');
      const straight = L.geoJSON(plan.straight.geometry, {style:{color:'#c08b00',weight:3,dashArray:'7 6'}}).bindTooltip('Bantwal–Vittal example · straight line');
      const markers = L.layerGroup(routeMarkers(plan.balanced).filter(marker => marker.mapVisible).map(marker => L.circleMarker([marker.coordinates[1],marker.coordinates[0]],{radius:7,color:'#fff',weight:2,fillColor:'#12354e',fillOpacity:1}).bindTooltip(String(marker.number),{permanent:true,direction:'center',className:'terrain-map-number'}).bindPopup(`${marker.number}. ${escapeMapText(marker.text)}<br>km ${(marker.distance_m/1000).toFixed(2)}`)));
      overlays['Example balanced route'] = routeLayer;
      overlays['Example straight line'] = straight;
      overlays['Example route markers'] = markers;
      overlays['NDEM flood records'] = L.geoJSON(data.floods, {style:{color:'#cf6515',weight:1,fillOpacity:.35},onEachFeature:(feature,layer)=>layer.bindPopup(`Recorded flood: ${escapeMapText(feature.properties.from_time || 'date unknown')} to ${escapeMapText(feature.properties.to_time || 'date unknown')}`)});
      overlays['Elevation (relative colours)'] = L.imageOverlay(`${base}dem.png`,data.rasters.dem.bounds);
      overlays['HAND ≤ 5 m (low-lying)'] = L.imageOverlay(`${base}hand.png`,data.rasters.hand.bounds);
      overlays['WorldCover 2021'] = L.imageOverlay(`${base}worldcover.png`,data.rasters.worldcover.bounds);
      const ends = L.layerGroup([
        L.circleMarker([12.89,75.03],{radius:8,color:'#12354e',fillColor:'#ffdf75',fillOpacity:1}).bindPopup('Example A · near Bantwal<br>12.89, 75.03'),
        L.circleMarker([12.77,75.10],{radius:8,color:'#12354e',fillColor:'#ffdf75',fillOpacity:1}).bindPopup('Example B · near Vittal<br>12.77, 75.10')
      ]);
      activeLayers = [...Object.values(overlays), ends];
      [boundary, overlays['OSM waterways (ways only)'], straight, routeLayer, markers, ends].forEach(layer => layer.addTo(map));
      layerControl = L.control.layers(null, overlays, {collapsed:false}).addTo(map);
      map.attributionControl.addAttribution(sourceAttribution);
      badge = document.createElement('div');
      badge.className = 'example-map-badge';
      badge.setAttribute('role','status');
      badge.textContent = 'Bantwal–Vittal example · solid: balanced route · dashed: straight line. Your drawn points are unchanged.';
      document.querySelector('.map-area').append(badge);
      status.innerHTML = `<p><strong>Example balanced route:</strong> ${plan.balanced.length_km.toFixed(2)} km · ${plan.balanced.crossings.length} mapped water crossings · ${plan.balanced.steep_km.toFixed(2)} km steep.</p><p>Your drawn points are unchanged. This example is the same route shown in the example 3D view.</p><p>Flooding recorded in 2019, 2020 and 2024. Other areas may also flood. Mapped data are incomplete; review on site.</p>`;
    }
    if (!map.hasLayer(routeLayer)) map.addLayer(routeLayer);
    map.fitBounds(routeLayer.getBounds(), {padding:[65,65]});
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await showExample(); }
    catch (error) { if (error.name !== 'AbortError') status.textContent = 'The example layers could not be loaded. Your map is still available.'; }
    finally { button.disabled = false; }
  });
  openButton.addEventListener('click', async () => {
    openButton.disabled = true;
    try { await showExample(); await openRoadTerrain(); }
    catch (error) { if (error.name !== 'AbortError') status.textContent = 'The example 3D view could not be opened. Use the 2D example map.'; }
    finally { openButton.disabled = false; }
  });
  return {clear};
}
