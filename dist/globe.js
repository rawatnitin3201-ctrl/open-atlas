async function initializeGlobe() {
  const canvas = document.querySelector('#atlas-globe');
  const select = document.querySelector('#atlas-place');
  const facts = document.querySelector('#atlas-facts');
  const library = document.querySelector('#atlas-library');
  const response = await fetch('/countries.json');
  if (!response.ok) throw Error('Map unavailable');
  const places = (await response.json()).sort((a,b) => a.properties.name.localeCompare(b.properties.name));
  // D3's spherical paths expect clockwise exterior rings.
  for (const place of places) {
    if (d3.geoArea(place) > 2 * Math.PI) {
      const polygons = place.geometry.type === 'Polygon' ? [place.geometry.coordinates] : place.geometry.coordinates;
      for (const polygon of polygons) for (const ring of polygon) ring.reverse();
    }
  }
  const ctx = canvas.getContext('2d');
  const projection = d3.geoOrthographic().scale(304).translate([320,320]).precision(.5);
  const path = d3.geoPath(projection, ctx);
  const grid = d3.geoGraticule().step([30, 30])();
  const sphere = {type:'Sphere'};
  let selected;
  let frame;
  function draw() {
    frame = 0;
    ctx.clearRect(0,0,640,640);
    ctx.beginPath(); path(sphere); ctx.fillStyle = '#d9e9ed'; ctx.fill();
    ctx.beginPath(); path(grid); ctx.strokeStyle = '#a5c4cb'; ctx.lineWidth = 1; ctx.stroke();
    for (const place of places) {
      ctx.beginPath(); path(place);
      ctx.fillStyle = place === selected ? '#ac7334' : '#49776d'; ctx.fill();
      ctx.strokeStyle = '#eff6ef'; ctx.lineWidth = .85; ctx.stroke();
    }
    ctx.beginPath(); path(sphere); ctx.strokeStyle = '#62858a'; ctx.lineWidth = 2; ctx.stroke();
  }
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }
  function rotate(lon,lat) {
    projection.rotate([lon, Math.max(-90,Math.min(90,lat))]);
    redraw();
  }
  function choose(index) {
    selected = places[index];
    const p = selected.properties;
    select.value = String(index);
    facts.textContent = p.region + (p.population > 0 && p.year > 0
      ? ' · Population estimate (' + p.year + '): ' + Math.round(p.population).toLocaleString() : '');
    library.href = '/?' + new URLSearchParams({q:p.name});
    library.hidden = false;
    rotate(-p.lon, -p.lat);
  }
  select.replaceChildren(...places.map((f,i) => new Option(f.properties.name, String(i))));
  select.disabled = false;
  select.addEventListener('change', () => choose(Number(select.value)));
  choose(places.findIndex(f => f.properties.name === 'India'));
  let drag;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, rotation:projection.rotate(), moved:false};
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (Math.hypot(dx,dy)>4) drag.moved=true;
    if (drag.moved) {
      const speed=140/canvas.getBoundingClientRect().width;
      rotate(drag.rotation[0]+dx*speed,drag.rotation[1]-dy*speed);
    }
  });
  canvas.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) {
      const rect=canvas.getBoundingClientRect();
      const x=(e.clientX-rect.left)*640/rect.width, y=(e.clientY-rect.top)*640/rect.height;
      if (Math.hypot(x-320,y-320)<=304) {
        const point=projection.invert([x,y]);
        const index=places.findIndex(f => d3.geoContains(f,point));
        if (index>=0) choose(index);
      }
    }
    drag=null;
  });
  canvas.addEventListener('lostpointercapture', () => { drag=null; });
  canvas.addEventListener('keydown', e => {
    const directions={ArrowLeft:[-12,0], ArrowRight:[12,0], ArrowUp:[0,-10], ArrowDown:[0,10]};
    if (!Object.hasOwn(directions,e.key)) return;
    e.preventDefault();
    const [lon,lat]=projection.rotate(), [dx,dy]=directions[e.key];
    rotate(lon+dx,lat+dy);
  });
}
initializeGlobe().catch(() => {
  document.querySelector('#atlas-place').replaceChildren(new Option('Places unavailable'));
  document.querySelector('#globe-help').textContent = 'The globe could not load. Use the knowledge search to explore a place.';
});
