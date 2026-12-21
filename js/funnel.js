/* Hero funnel: a small particle simulation.
   Visitors drop in at the top; at each of three gates some fraction leak out.
   Plugging a leak (the three real fixes) lowers that gate's leak rate.
   The traffic is illustrative; the three fixes are real work. */
(function () {
  const canvas = document.getElementById('funnelCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  const hotspotsEl = document.getElementById('hotspots');
  const buttons = Array.from(document.querySelectorAll('.leak'));
  const rateEl = document.getElementById('rateNow');
  const msgEl = document.getElementById('rateMsg');
  const hintEl = document.getElementById('funnelHint');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLORS = { yellow: '#ffd60a', red: '#ff4b3e', white: '#ffffff', deep: '#1626c9' };
  const GATES = [0.3, 0.52, 0.74];              // y positions as a fraction of height
  const STAGES = ['Land', 'Search', 'Select', 'Book'];
  const LEAK_OPEN = [0.36, 0.40, 0.42];         // leak rate per gate when open
  const LEAK_PLUGGED = [0.20, 0.25, 0.28];      // leak rate per gate when fixed
  const patched = [false, false, false];

  let w = 0, h = 0, dpr = 1;
  let hover = -1;
  let particles = [];
  let spawnAcc = 0;
  let last = performance.now();
  let shownRate = analyticRate();
  let started = false;

  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function analyticRate() {
    return GATES.reduce((p, _, i) => p * (1 - (patched[i] ? LEAK_PLUGGED[i] : LEAK_OPEN[i])), 1);
  }

  /* ---- geometry ---- */
  function geo() {
    return { cx: w * 0.57, y0: h * 0.03, y1: h * 0.86, hw0: w * 0.40, hw1: w * 0.13 };
  }
  function halfWidth(y, g) {
    const t = Math.min(1, Math.max(0, (y - g.y0) / (g.y1 - g.y0)));
    return lerp(g.hw0, g.hw1, t);
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    w = r.width; h = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHotspots();
    if (reduced) warm();
  }

  function placeHotspots() {
    const g = geo();
    hotspotsEl.innerHTML = '';
    GATES.forEach((gy, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.style.left = (g.cx + halfWidth(h * gy, g)) + 'px';
      b.style.top = (h * gy) + 'px';
      b.addEventListener('click', () => toggle(i));
      b.addEventListener('pointerenter', () => { hover = i; });
      b.addEventListener('pointerleave', () => { hover = -1; });
      hotspotsEl.appendChild(b);
    });
  }

  /* ---- state ---- */
  function toggle(i) {
    patched[i] = !patched[i];
    buttons[i].setAttribute('aria-pressed', String(patched[i]));
    updateMessage();
    if (reduced) { warm(); }
  }

  function updateMessage() {
    const n = patched.filter(Boolean).length;
    if (hintEl) {
      hintEl.innerHTML = n === 0
        ? '<b>0 / 3</b> leaks plugged. Click a red <i aria-hidden="true">!</i> in the funnel, or a card below, to fix it.'
        : n === 3
          ? '<b>3 / 3</b> plugged. Funnel fixed. Click any fix to undo it and compare.'
          : '<b>' + n + ' / 3</b> leaks plugged. ' + (3 - n) + ' to go.';
    }
    const base = analyticRate0();
    const now = analyticRate();
    if (n === 0) msgEl.textContent = 'Illustrative simulation. The three fixes are real; the traffic is not.';
    else if (n < 3) msgEl.textContent = 'Better. Each fix is a test result from real work at TUI.';
    else msgEl.textContent = 'Roughly ' + (now / base).toFixed(1).replace('.0', '') + '× as many visitors get through. That is the job.';
  }
  function analyticRate0() { return GATES.reduce((p, _, i) => p * (1 - LEAK_OPEN[i]), 1); }

  buttons.forEach((b, i) => {
    b.addEventListener('click', () => toggle(i));
    b.addEventListener('pointerenter', () => { hover = i; });
    b.addEventListener('pointerleave', () => { hover = -1; });
    b.addEventListener('focus', () => { hover = i; });
    b.addEventListener('blur', () => { hover = -1; });
  });

  /* ---- particles ---- */
  function spawn() {
    const g = geo();
    const span = halfWidth(g.y0, g) - 10;
    particles.push({
      x: g.cx + rnd(-span, span), y: g.y0 - 4,
      vx: rnd(-8, 8), vy: rnd(52, 88),
      gate: 0, state: 'in', a: 1, r: rnd(3, 4.4)
    });
  }

  function step(dt) {
    const g = geo();
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.state === 'in') {
        p.vx += rnd(-90, 90) * dt;
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // stay inside the walls
        const hw = halfWidth(p.y, g) - p.r - 2;
        if (p.x > g.cx + hw) { p.x = g.cx + hw; p.vx = -Math.abs(p.vx); }
        if (p.x < g.cx - hw) { p.x = g.cx - hw; p.vx = Math.abs(p.vx); }
        // gates
        if (p.gate < GATES.length && p.y >= h * GATES[p.gate]) {
          const rate = patched[p.gate] ? LEAK_PLUGGED[p.gate] : LEAK_OPEN[p.gate];
          if (Math.random() < rate) {
            p.state = 'leak';
            p.side = p.x < g.cx ? -1 : 1;
            p.vx = p.side * rnd(70, 130);
            p.vy *= 0.35;
          }
          p.gate++;
        }
        if (p.y >= g.y1) { p.state = 'done'; p.vx = 0; p.vy = 120; }
      } else if (p.state === 'leak') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 60 * dt;
        p.a -= dt * 0.6;
        if (p.a <= 0) particles.splice(i, 1);
      } else if (p.state === 'done') {
        p.y += p.vy * dt;
        p.a -= dt * 2.4;
        if (p.a <= 0) particles.splice(i, 1);
      }
    }
  }

  /* ---- drawing ---- */
  function drawWalls(g) {
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.white;
    [-1, 1].forEach(side => {
      // draw each side as segments, leaving a gap at every unplugged gate
      let yStart = g.y0;
      const segs = [];
      GATES.forEach((gy, i) => {
        const y = h * gy;
        const gap = patched[i] ? 0 : 22;
        segs.push([yStart, y - gap]);
        yStart = y + gap;
      });
      segs.push([yStart, g.y1]);
      segs.forEach(([a, b]) => {
        if (b <= a) return;
        ctx.beginPath();
        ctx.moveTo(g.cx + side * halfWidth(a, g), a);
        ctx.lineTo(g.cx + side * halfWidth(b, g), b);
        ctx.stroke();
      });
    });
    // top rim
    ctx.beginPath();
    ctx.moveTo(g.cx - g.hw0, g.y0); ctx.lineTo(g.cx + g.hw0, g.y0);
    ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
  }

  function drawGates(g, t) {
    ctx.font = '800 12px Archivo, sans-serif';
    ctx.textBaseline = 'middle';
    GATES.forEach((gy, i) => {
      const y = h * gy;
      const hw = halfWidth(y, g);
      const isHover = hover === i;
      // stage labels on the left
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.textAlign = 'left';
      ctx.fillText(STAGES[i + 1].toUpperCase(), 4, y);
      if (!patched[i]) {
        // pulsing red markers at each opening
        const pulse = 0.55 + 0.45 * Math.sin(t / 260 + i);
        [-1, 1].forEach(side => {
          const x = g.cx + side * hw;
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 3;
          ctx.setLineDash([4, 5]);
          ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x, y + 22); ctx.stroke();
          ctx.setLineDash([]);
        });
        const hx = g.cx + hw;
        ctx.fillStyle = COLORS.red;
        ctx.globalAlpha = 0.25 + 0.2 * pulse + (isHover ? 0.3 : 0);
        ctx.beginPath(); ctx.arc(hx, y, 18 + 6 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = COLORS.red;
        ctx.beginPath(); ctx.arc(hx, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = '900 12px Archivo, sans-serif';
        ctx.fillText('!', hx, y + 1);
        ctx.font = '800 12px Archivo, sans-serif';
      } else {
        const hx = g.cx + hw;
        ctx.fillStyle = COLORS.yellow;
        ctx.beginPath(); ctx.arc(hx, y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0b0b14'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(hx - 4, y); ctx.lineTo(hx - 1, y + 3.5); ctx.lineTo(hx + 4.5, y - 3.5); ctx.stroke();
      }
    });
    // top + bottom labels
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.textAlign = 'left';
    ctx.fillText(STAGES[0].toUpperCase(), 4, h * 0.03 + 12);
  }

  function drawBucket(g) {
    const y = g.y1;
    const bw = g.hw1;
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(g.cx - bw, y + 6, bw * 2, 6);
    ctx.fillStyle = COLORS.yellow;
    ctx.font = '900 13px Archivo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BOOKED', g.cx, y + 28);
  }

  function drawParticles() {
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.a));
      ctx.fillStyle = p.state === 'leak' ? COLORS.red : (p.state === 'done' ? COLORS.yellow : COLORS.white);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    const g = geo();
    drawWalls(g);
    drawBucket(g);
    drawParticles();
    drawGates(g, t);
  }

  /* ---- loop ---- */
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    spawnAcc += dt * 20;
    while (spawnAcc >= 1) { spawn(); spawnAcc -= 1; }
    step(dt);
    // ease the readout towards the analytic conversion rate
    const target = analyticRate();
    shownRate += (target - shownRate) * Math.min(1, dt * 4);
    rateEl.textContent = Math.round(shownRate * 100) + '%';
    draw(now);
    requestAnimationFrame(frame);
  }

  // Reduced motion: simulate a few seconds, then render a still frame.
  function warm() {
    particles = [];
    for (let i = 0; i < 520; i++) {
      spawn();
      step(1 / 30);
      step(1 / 30);
    }
    shownRate = analyticRate();
    rateEl.textContent = Math.round(shownRate * 100) + '%';
    draw(0);
  }

  function start() {
    if (started) return;
    started = true;
    resize();
    if (reduced) { warm(); return; }
    // pre-fill so the funnel isn't empty on load
    for (let i = 0; i < 160; i++) { spawn(); step(0.04); step(0.04); }
    last = performance.now();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { if (started) resize(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (reduced && started) draw(0); });
  start();
})();
