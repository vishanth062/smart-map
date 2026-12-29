export function groupRuns(runs, gap = 500) {
  const grouped = [];
  for (const [start, end] of [...runs].sort((a, b) => a[0] - b[0])) {
    const previous = grouped.at(-1);
    if (previous && start - previous.end < gap) {
      previous.end = end;
      previous.length += end - start;
      previous.parts++;
      previous.sections.push([start, end]);
    } else grouped.push({ start, end, length: end - start, parts: 1, sections: [[start, end]] });
  }
  return grouped;
}

export function routeMarkers(plan) {
  const coordinates = plan.geometry.coordinates;
  const lengths = [0];
  for (let i = 1; i < coordinates.length; i++) {
    const [a, b] = [coordinates[i - 1], coordinates[i]];
    lengths.push(lengths.at(-1) + Math.hypot((b[0] - a[0]) * 108500, (b[1] - a[1]) * 111320));
  }
  const factor = lengths.at(-1) / (plan.length_km * 1000);
  const pointAt = distance => {
    const target = distance * factor;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) i++;
    const f = Math.max(0, Math.min(1, (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1)));
    return coordinates[i - 1].map((v, j) => v + f * (coordinates[i][j] - v));
  };
  const mainRiver=plan.crossings.find(c=>c.name==='Netravati') || plan.crossings.find(c=>c.waterway==='river');
  const crossings = plan.crossings.map(c => ({...c, type: 'crossing', text: `${c.name} · ${c.label}`, priority: c === mainRiver ? 0 : 1}));
  const centre = run => {const [a,b]=run.sections.reduce((best,section)=>section[1]-section[0]>best[1]-best[0]?section:best);return (a+b)/2;};
  const steep = groupRuns(plan.steep_runs).map(run => ({...run, type:'steep', text:'Steep ground', distance_m:centre(run), priority:3}));
  const low = groupRuns(plan.low_runs).map(run => ({...run, type:'low', text:'Low-lying ground', distance_m:centre(run), priority:4}));
  const flood = groupRuns(plan.flood_runs || []).map(run => {
    const dates=[...new Set(plan.markers.filter(m=>m.label==='Flooding recorded'&&m.distance_m>=run.start&&m.distance_m<=run.end).flatMap(m=>m.dates || []))];
    return {...run,type:'flood',text:`Flooding recorded${dates.length ? ` · ${dates.join(', ')}` : ''}`,distance_m:centre(run),priority:2};
  });
  const sorted = [...crossings, ...flood, ...steep, ...low].sort((a,b) => a.priority-b.priority || (b.length || 0)-(a.length || 0) || a.distance_m-b.distance_m);
  return sorted.map((item, i) => ({...item, number:i+1, coordinates:item.coordinates || pointAt(item.distance_m), mapVisible:i < 8}));
}
