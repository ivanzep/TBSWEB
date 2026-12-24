/* Small SVG chart kit: stacked columns, area line, tooltips. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const usd = n => (n < 0 ? '($' + Math.abs(Math.round(n)).toLocaleString('en-US') + ')' : '$' + Math.round(n).toLocaleString('en-US'));
  const short = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'K' : '$' + n;
  const niceStep = max => {
    const rough = max / 4, p = 10 ** Math.floor(Math.log10(rough || 1));
    return [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= rough);
  };

  let tip;
  function showTip(x, y, title, rows) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'status'); document.body.appendChild(tip); }
    tip.replaceChildren();
    const h = document.createElement('div'); h.className = 'tip-title'; h.textContent = title; tip.appendChild(h);
    rows.forEach(r => {
      const d = document.createElement('div'); d.className = 'tip-row';
      const k = document.createElement('i'); k.style.background = r.color || 'transparent';
      const b = document.createElement('b'); b.textContent = r.value;
      const l = document.createElement('span'); l.textContent = r.label;
      d.append(k, b, l); tip.appendChild(d);
    });
    tip.classList.add('on');
    const w = tip.offsetWidth, hh = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 16 + w > innerWidth ? x - w - 16 : x + 16)) + 'px';
    tip.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y - hh / 2)) + 'px';
  }
  const hideTip = () => tip && tip.classList.remove('on');

  function frame(el, o, max) {
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth), H = o.height || 300, L = 52, R = 14, T = 22, B = 30;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': o.label }, el);
    const step = niceStep(max), top = Math.ceil(max / step) * step;
    const y = v => T + (H - T - B) * (1 - v / top);
    for (let v = 0; v <= top + 1; v += step) {
      s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v ? 'grid' : 'axis' }, svg);
      s('text', { x: L - 8, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' }, svg).textContent = short(v);
    }
    const n = o.labels.length, band = (W - L - R) / n, x = i => L + band * (i + .5);
    const every = Math.ceil(46 / band);
    o.labels.forEach((t, i) => { if (i % every === 0) s('text', { x: x(i), y: H - 9, class: 'tick', 'text-anchor': 'middle' }, svg).textContent = t; });
    return { svg, W, H, L, R, T, B, y, x, band, n };
  }
  /* "Reported through" marker sits between the last actual and first projected month. */
  function marker(f, i, text) {
    if (i == null || i <= 0 || i >= f.n) return;
    const X = f.L + f.band * i;
    s('line', { x1: X, x2: X, y1: 10, y2: f.H - f.B, class: 'ref' }, f.svg);
    const right = X > f.W * .6;
    s('text', { x: X + (right ? -6 : 6), y: 15, class: 'ref-label', 'text-anchor': right ? 'end' : 'start' }, f.svg).textContent = text;
  }
  function hits(f, o, onIndex) {
    for (let i = 0; i < f.n; i++) {
      const r = s('rect', { x: f.L + f.band * i, y: f.T, width: f.band, height: f.H - f.T - f.B, class: 'hit', tabindex: 0, role: 'img' }, f.svg);
      const d = o.tip(i);
      r.setAttribute('aria-label', d.title + ': ' + d.rows.map(q => q.label + ' ' + q.value).join(', '));
      const on = e => {
        const b = r.getBoundingClientRect();
        showTip(e.clientX ?? b.left + b.width / 2, e.clientY ?? b.top + b.height / 2, d.title, d.rows); onIndex && onIndex(i);
      };
      const off = () => { hideTip(); onIndex && onIndex(-1); };
      r.addEventListener('pointermove', on); r.addEventListener('focus', () => on({}));
      r.addEventListener('pointerleave', off); r.addEventListener('blur', off);
    }
  }

  function columns(el, o) {
    const sums = o.labels.map((_, i) => o.series.reduce((a, q) => a + q.values[i], 0));
    const f = frame(el, o, Math.max(...sums, 1));
    const bw = Math.min(24, f.band * .68), cols = [];
    o.labels.forEach((_, i) => {
      const g = s('g', { class: 'col' + (o.projectedFrom != null && i >= o.projectedFrom ? ' proj' : '') }, f.svg); cols.push(g);
      let acc = 0; const live = o.series.filter(q => q.values[i] > 0);
      live.forEach((q, j) => {
        const y0 = f.y(acc), y1 = f.y(acc + q.values[i]); acc += q.values[i];
        const gap = j ? 2 : 0, h = Math.max(1, y0 - y1 - gap), X = f.x(i) - bw / 2, last = j === live.length - 1;
        const r = last ? Math.min(4, h, bw / 2) : 0;
        s('path', { d: `M${X},${y1 + h}V${y1 + r}q0,${-r} ${r},${-r}H${X + bw - r}q${r},0 ${r},${r}V${y1 + h}Z`, fill: q.color }, g);
      });
      g.style.setProperty('--i', i);
    });
    marker(f, o.projectedFrom, o.markerText);
    hits(f, o, i => cols.forEach((c, j) => c.classList.toggle('dim', i >= 0 && j !== i)));
  }

  function line(el, o) {
    const f = frame(el, o, Math.max(...o.values, 1));
    const p = (a, b) => o.values.slice(a, b).map((v, i) => `${i ? 'L' : 'M'}${f.x(a + i)},${f.y(v)}`).join('');
    const cut = o.projectedFrom == null ? f.n : Math.max(0, Math.min(f.n, o.projectedFrom));
    s('path', { d: `${p(0, f.n)}L${f.x(f.n - 1)},${f.y(0)}L${f.x(0)},${f.y(0)}Z`, fill: o.color, opacity: .1 }, f.svg);
    if (cut > 0) s('path', { d: p(0, cut), class: 'line', stroke: o.color }, f.svg);
    if (cut < f.n) s('path', { d: p(Math.max(0, cut - 1), f.n), class: 'line proj', stroke: o.color }, f.svg);
    marker(f, o.projectedFrom, o.markerText);
    const dot = i => s('circle', { cx: f.x(i), cy: f.y(o.values[i]), r: 5, class: 'dot', fill: o.color }, f.svg);
    if (cut > 0 && cut < f.n) {
      dot(cut - 1);
      s('text', { x: f.x(cut - 1) - 10, y: f.y(o.values[cut - 1]) - 10, class: 'val', 'text-anchor': 'end' }, f.svg).textContent = short(o.values[cut - 1]);
    }
    dot(f.n - 1);
    s('text', { x: f.x(f.n - 1) - 10, y: f.y(o.values[f.n - 1]) - 9, class: 'val', 'text-anchor': 'end' }, f.svg).textContent = short(o.values[f.n - 1]);
    const cross = s('line', { y1: f.T, y2: f.H - f.B, class: 'cross' }, f.svg), h = dot(0); h.style.opacity = 0;
    hits(f, o, i => {
      cross.style.opacity = h.style.opacity = i < 0 ? 0 : 1;
      if (i >= 0) { cross.setAttribute('x1', f.x(i)); cross.setAttribute('x2', f.x(i)); h.setAttribute('cx', f.x(i)); h.setAttribute('cy', f.y(o.values[i])); }
    });
  }
  window.Charts = { columns, line, showTip, hideTip, usd, short };
})();
