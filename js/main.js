/* Page behaviour: nav theme, A/B "pick the winner" tests, timeline filter, pixel canvas. */
(function () {
  'use strict';

  /* ---------- nav colour follows the section underneath ---------- */
  const nav = document.getElementById('nav');
  const sections = Array.from(document.querySelectorAll('[data-nav]'));
  function setNav() {
    const probe = nav.offsetHeight; // theme follows the section at the nav's bottom edge
    let theme = 'blue';
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { theme = s.dataset.nav; break; }
    }
    ['light', 'yellow', 'blue', 'ink'].forEach(t => nav.classList.toggle('is-' + t, theme === t));
  }
  window.addEventListener('scroll', setNav, { passive: true });
  window.addEventListener('resize', setNav);
  setNav();

  /* ---------- email (assembled here so it isn't sitting in the page source) ---------- */
  (function () {
    const addr = ['andrewmapley', 'hotmail.com'].join('@');
    document.querySelectorAll('[data-mail]').forEach(a => { a.href = 'mailto:' + addr; });
    document.querySelectorAll('[data-mail-text]').forEach(t => { t.textContent = addr; });
  })();

  /* ---------- A/B tests ---------- */
  const tests = Array.from(document.querySelectorAll('.test'));
  const scoreEl = document.getElementById('testsScore');
  const answers = new Map(); // test element -> boolean (correct?)

  function updateScore() {
    if (answers.size < tests.length) { scoreEl.hidden = true; return; }
    const right = Array.from(answers.values()).filter(Boolean).length;
    const lines = [
      'Zero for two. Good thing I test things.',
      'One for two. Tests exist because instincts are not enough.',
      'Two for two. You can come to my next planning meeting.'
    ];
    scoreEl.textContent = right + ' / ' + tests.length + '. ' + lines[right];
    scoreEl.hidden = false;
  }

  tests.forEach(test => {
    const winner = test.dataset.winner;
    const reveal = test.querySelector('.reveal');
    const verdict = test.querySelector('.reveal__verdict');
    const variants = Array.from(test.querySelectorAll('.variant'));

    test.querySelectorAll('[data-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pick = btn.dataset.pick;
        test.classList.add('is-answered');
        variants.forEach(v => {
          v.classList.toggle('is-winner', v.dataset.v === winner);
          v.classList.toggle('is-picked', v.dataset.v === pick);
        });
        const ok = pick === winner;
        verdict.textContent = ok
          ? 'You picked ' + pick.toUpperCase() + '. That one won.'
          : 'You picked ' + pick.toUpperCase() + '. Variant ' + winner.toUpperCase() + ' won.';
        reveal.hidden = false;
        answers.set(test, ok);
        updateScore();
      });
    });

    test.querySelector('.reset').addEventListener('click', () => {
      test.classList.remove('is-answered');
      variants.forEach(v => v.classList.remove('is-winner', 'is-picked'));
      reveal.hidden = true;
      answers.delete(test);
      updateScore();
      const first = test.querySelector('.pick');
      if (first) first.focus();
    });
  });

  /* ---------- case studies: one story open at a time (all open without JS) ---------- */
  const cases = Array.from(document.querySelectorAll('.case')).map(card => {
    const btn = card.querySelector('.case__btn');
    return { card, btn, story: document.getElementById(btn.getAttribute('aria-controls')) };
  });
  function openCase(target) {
    cases.forEach(c => {
      const open = c === target;
      c.card.classList.toggle('is-open', open);
      c.story.hidden = !open;
      c.btn.setAttribute('aria-expanded', String(open));
      c.btn.textContent = open ? 'Close the story' : 'Read the full story';
    });
  }
  cases.forEach(c => {
    c.btn.hidden = false;
    c.btn.addEventListener('click', () => {
      const before = c.card.getBoundingClientRect().top;
      openCase(c.card.classList.contains('is-open') ? null : c);
      // Closing a story above this card must not move the card the reader just tapped.
      window.scrollBy({ top: c.card.getBoundingClientRect().top - before, behavior: 'instant' });
    });
  });
  openCase(null);

  /* ---------- timeline filter + ledger ---------- */
  const tabs = Array.from(document.querySelectorAll('.tl'));
  const rows = Array.from(document.querySelectorAll('#ledger .row'));
  const skillBtns = Array.from(document.querySelectorAll('.sk'));
  const rowSkills = new Map(rows.map(r => [r, Array.from(r.querySelectorAll('[data-skill]'), t => t.dataset.skill)]));
  const roleTitle = document.getElementById('roleTitle');
  const roleText = document.getElementById('roleText');
  const moreBtn = document.getElementById('ledgerMore');
  let expanded = false;
  let current = 'all';
  let skill = 'all';

  const roles = {
    all: [
      'Product management, 2020 to now',
      'Highlights from three product roles. Estimates are marked as estimates; test results are measured lifts from A/B tests.'
    ],
    tui: [
      'Digital Product Manager, Acquisition & AEO · TUI · April 2024 to now',
      'Own acquisition performance for the destination and holiday pages that customers land on from search, paid and direct. Led 24 initiatives across page migrations, tests and answer engine optimisation in the UK, Ireland, Netherlands, Nordics and DACH, plus Marella Cruise and river cruise pages.'
    ],
    hb: [
      'Product Manager, Customer and Loyalty · Holland & Barrett · Aug 2022 to Feb 2024',
      'Led the squad for customer account, loyalty and subscriptions, and owned the loyalty roadmap: prioritised by commercial impact, customer outcomes and feasibility, with performance presented to senior leadership.'
    ],
    ms: [
      'Product Manager, Loyalty · Marks & Spencer · Dec 2020 to Aug 2022',
      'Product Manager for M&S Sparks, including a new paid membership proposition, and before that for the Payments and Subscriptions squads. Lead product representative for loyalty marketing.'
    ],
  };

  const inRole = r => current === 'all' || r.dataset.co === current;
  const inSkill = (r, s) => s === 'all' || rowSkills.get(r).includes(s);

  function render() {
    // Highlights first, but only while nothing is filtered; the rest sit behind the button.
    const unfiltered = current === 'all' && skill === 'all';
    rows.forEach(r => {
      r.hidden = !inRole(r) || !inSkill(r, skill) || (unfiltered && !expanded && !r.hasAttribute('data-lead'));
    });
    skillBtns.forEach(b => {
      const s = b.dataset.skill;
      b.setAttribute('aria-pressed', String(s === skill));
      if (s === 'all') return;
      const n = rows.filter(r => inRole(r) && inSkill(r, s)).length;
      b.querySelector('.sk__n').textContent = n;
      b.disabled = n === 0;
    });
    moreBtn.hidden = !unfiltered;
    moreBtn.textContent = expanded ? 'Show highlights only' : 'Show all ' + rows.length + ' results';
    const [t, p] = roles[current];
    roleTitle.textContent = t;
    roleText.textContent = p;
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      current = tab.dataset.co;
      // Keep the chosen skill unless this role has no results for it.
      if (!rows.some(r => inRole(r) && inSkill(r, skill))) skill = 'all';
      tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      render();
    });
  });
  skillBtns.forEach(b => b.addEventListener('click', () => {
    skill = b.dataset.skill === skill ? 'all' : b.dataset.skill;
    render();
  }));
  document.getElementById('skills').hidden = false;
  moreBtn.addEventListener('click', () => { expanded = !expanded; render(); });
  render();

  document.querySelectorAll('[data-jump]').forEach(a => {
    a.addEventListener('click', () => {
      const tab = tabs.find(t => t.dataset.co === a.dataset.jump);
      skill = 'all';
      if (tab) tab.click();
    });
  });

  /* ---------- pixel canvas ---------- */
  const pc = document.getElementById('pixCanvas');
  if (pc) {
    const ctx = pc.getContext('2d');
    const swatches = Array.from(document.querySelectorAll('.sw'));
    const COLS = 50;
    let rowsN = 10;
    let grid = [];
    let colour = '#ffd60a';
    let drawing = false;
    let cell = 10;

    function size() {
      const r = pc.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cell = r.width / COLS;
      rowsN = Math.max(1, Math.round(r.height / cell));
      pc.width = Math.round(r.width * dpr);
      pc.height = Math.round(rowsN * cell * dpr);
      pc.style.height = (rowsN * cell) + 'px';
      pc.style.aspectRatio = 'auto';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const old = grid;
      grid = Array.from({ length: rowsN }, (_, y) => Array.from({ length: COLS }, (_, x) => (old[y] && old[y][x]) || ''));
      paint();
    }
    function paint() {
      ctx.clearRect(0, 0, pc.width, pc.height);
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, rowsN * cell); ctx.stroke(); }
      for (let y = 0; y <= rowsN; y++) { ctx.beginPath(); ctx.moveTo(0, y * cell); ctx.lineTo(COLS * cell, y * cell); ctx.stroke(); }
      for (let y = 0; y < rowsN; y++) for (let x = 0; x < COLS; x++) {
        if (grid[y][x]) { ctx.fillStyle = grid[y][x]; ctx.fillRect(x * cell + .5, y * cell + .5, cell - 1, cell - 1); }
      }
    }
    let lastCell = null;
    function cellAt(e) {
      const r = pc.getBoundingClientRect();
      return [Math.floor((e.clientX - r.left) / cell), Math.floor((e.clientY - r.top) / cell)];
    }
    function plot(x, y) {
      if (x < 0 || y < 0 || x >= COLS || y >= rowsN) return false;
      if (grid[y][x] === colour) return false;
      grid[y][x] = colour;
      return true;
    }
    // Bresenham line so fast strokes don't leave gaps
    function line(x0, y0, x1, y1) {
      let changed = false;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        if (plot(x0, y0)) changed = true;
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return changed;
    }
    function put(e) {
      const [x, y] = cellAt(e);
      const from = lastCell || [x, y];
      if (line(from[0], from[1], x, y)) paint();
      lastCell = [x, y];
    }
    pc.addEventListener('pointerdown', e => { drawing = true; lastCell = null; pc.setPointerCapture(e.pointerId); put(e); });
    pc.addEventListener('pointermove', e => { if (drawing) put(e); });
    pc.addEventListener('pointerup', () => { drawing = false; lastCell = null; });
    pc.addEventListener('pointercancel', () => { drawing = false; lastCell = null; });
    swatches.forEach(s => s.addEventListener('click', () => {
      colour = s.dataset.c;
      swatches.forEach(o => o.setAttribute('aria-pressed', String(o === s)));
    }));
    document.getElementById('pixClear').addEventListener('click', () => {
      grid = grid.map(row => row.map(() => ''));
      paint();
    });
    window.addEventListener('resize', size);
    size();
  }
})();
