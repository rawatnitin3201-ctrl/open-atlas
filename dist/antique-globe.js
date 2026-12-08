(() => {
  const photo = document.querySelector('#hero-image');
  const button = document.querySelector('#globe-motion');
  async function start() {
    await photo.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1152;
    canvas.height = 768;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    // Work in a crop around the illustrated sphere. Everything outside it stays fixed.
    const left = 294, top = 41, width = 570, height = 552;
    const source = ctx.getImageData(left, top, width, height);
    const pixels = new Uint32Array(source.data.buffer);
    const frame = ctx.createImageData(width, height);
    const output = new Uint32Array(frame.data.buffer);
    output.set(pixels);
    const depth = new Float32Array(pixels.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = (x + .5) / width * 2 - 1;
        const ny = (y + .5) / height * 2 - 1;
        const z = Math.sqrt(Math.max(0, 1 - nx*nx - ny*ny));
        depth[y*width+x] = z * Math.min(1, z*z*4);
      }
    }
    canvas.className = 'moving-globe';
    photo.after(canvas);
    photo.style.opacity = '0';
    let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let visible = false, handle = 0, previous = 0, phase = 0;
    function paint() {
      const angle = .30 * Math.sin(phase);
      const dx = Math.sin(angle) * width * .43;
      const dy = dx * .55;
      for (let i = 0; i < output.length; i++) {
        const z = depth[i];
        if (z) output[i] = pixels[i + Math.round(z*dx) + width*Math.round(z*dy)];
      }
      ctx.putImageData(frame, left, top);
    }
    function tick(time) {
      if (!previous) previous = time;
      if (time - previous >= 40) {
        phase += Math.min(time - previous, 100) / 2500;
        previous = time;
        paint();
      }
      handle = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(handle);
      previous = 0;
      if (visible && playing && !document.hidden) handle = requestAnimationFrame(tick);
      button.textContent = playing ? 'Pause rotation' : 'Resume rotation';
    }
    button.hidden = false;
    button.addEventListener('click', () => { playing = !playing; sync(); });
    let drag;
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = {x:event.clientX, phase, id:event.pointerId};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      phase = drag.phase + (event.clientX - drag.x) / 60;
      paint();
    });
    canvas.addEventListener('lostpointercapture', () => { drag = undefined; });
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
    sync();
  }
  start().catch(() => {});
})();
