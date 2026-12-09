(async () => {
  const photo = document.querySelector('#hero-image');
  const button = document.querySelector('#globe-motion');
  const response = await fetch('/countries.json');
  if (!response.ok) return;
  const countries = await response.json();
  await photo.decode();
  for (const land of countries) {
    if (d3.geoArea(land) <= 2*Math.PI) continue;
    const polygons = land.geometry.type === 'Polygon' ? [land.geometry.coordinates] : land.geometry.coordinates;
    for (const polygon of polygons) for (const ring of polygon) ring.reverse();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1024;
  canvas.className = 'moving-globe';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(2,2);
  ctx.drawImage(photo,0,0,768,512);
  const projection = d3.geoOrthographic().translate([0,0]).scale(1).precision(.0018);
  const path = d3.geoPath(projection,ctx);
  const world = {type:'FeatureCollection',features:countries};
  const grid = d3.geoGraticule().step([15,15])();
  const sphere = {type:'Sphere'};
  ctx.translate(386,211);
  ctx.scale(190,184);
  // Rotate the map's polar axis into the illustrated brass pivots.
  ctx.rotate(Math.PI/6);
  const shade = ctx.createRadialGradient(-.36,-.36,.05,0,0,1.04);
  shade.addColorStop(0,'rgba(255,239,179,.13)');
  shade.addColorStop(.66,'rgba(38,27,12,.04)');
  shade.addColorStop(.87,'rgba(26,26,20,.19)');
  shade.addColorStop(1,'rgba(18,22,18,.68)');
  const labels = [['AFRICA',21,6],['ASIA',85,42],['EUROPE',21,53],['AUSTRALIA',134,-25],['S. AMERICA',-59,-14],['N. AMERICA',-103,44]];
  let longitude=48;
  let engraved;
  function paint() {
    if (engraved) {
      ctx.drawImage(engraved(longitude),-1,-1,2,2);
      return;
    }
    projection.rotate([-longitude,-12]);
    ctx.beginPath(); path(sphere); ctx.fillStyle='#295857'; ctx.fill();
    ctx.beginPath(); path(world); ctx.fillStyle='#dec797'; ctx.fill();
    ctx.lineWidth=.002; ctx.strokeStyle='#806844'; ctx.stroke();
    ctx.beginPath(); path(grid); ctx.strokeStyle='rgba(205,175,110,.58)'; ctx.lineWidth=.0025; ctx.stroke();
    ctx.fillStyle='#433b2a'; ctx.font='italic .044px Georgia'; ctx.textAlign='center';
    for (const [name,lon,lat] of labels) {
      if (d3.geoDistance([lon,lat],[longitude,12])>1.16) continue;
      const [x,y]=projection([lon,lat]);
      ctx.save(); ctx.translate(x,y);ctx.rotate(-.35);ctx.fillText(name,0,0);ctx.restore();
    }
    ctx.beginPath(); path(sphere); ctx.fillStyle=shade; ctx.fill();
  }
  paint();
  photo.after(canvas);
  photo.style.opacity='0';
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible=false, handle=0, previous=0, drag=null;
  function tick(now) {
    longitude=(longitude+Math.min(now-(previous || now),80)*.004)%360;
    previous=now;
    paint();
    handle=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(handle);
    previous=0;
    if (visible && playing && !drag && !document.hidden) handle=requestAnimationFrame(tick);
    button.textContent=playing?'Pause rotation':'Resume rotation';
  }
  button.hidden=false;
  button.addEventListener('click',()=>{playing=!playing;sync();});
  canvas.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    drag={id:e.pointerId,x:e.clientX,longitude};
    canvas.setPointerCapture(e.pointerId);
    sync();
  });
  canvas.addEventListener('pointermove',e=>{
    if (drag?.id!==e.pointerId) return;
    longitude=drag.longitude-(e.clientX-drag.x)*290/canvas.getBoundingClientRect().width;
    paint();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;sync();});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  sync();
  createEngravedMap(countries).then(renderer => { engraved=renderer; paint(); }).catch(() => {});
})().catch(()=>{ /* The original artwork is the static fallback. */ });
