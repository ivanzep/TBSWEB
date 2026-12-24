(function () {
  const $ = (q, r = document) => r.querySelector(q);
  const IMG = 'assets/img/';
  const { usd, short } = Charts;
  const cents = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const CAT = {
    land: { name: 'Land', color: '#2E8B6B' }, hard: { name: 'Hard costs', color: '#2A5CA8' },
    soft: { name: 'Soft costs', color: '#C07A2C' }, fin: { name: 'Financing', color: '#A8382B' }
  };
  let D, charts = [];

  /* h('tag.class', {attrs}, ...children): text always goes in as text nodes. */
  function h(sel, a, ...kids) {
    const [tag, ...cls] = sel.split('.'), n = document.createElement(tag || 'div');
    if (cls.length) n.className = cls.join(' ');
    if (a && (a.nodeType || typeof a !== 'object' || Array.isArray(a))) { kids.unshift(a); a = null; }
    for (const k in a || {}) {
      if (a[k] == null || a[k] === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), a[k]);
      else if (k === 'style') n.style.cssText = a[k];
      else n.setAttribute(k, a[k] === true ? '' : a[k]);
    }
    kids.flat(9).forEach(c => c != null && c !== false && n.append(c));
    return n;
  }
  const chart = (label, draw) => { const el = h('div.chart'); charts.push(() => draw(el, label)); return el; };
  const redraw = () => charts.forEach(f => f());
  const block = (t, tag = 'h2') => h(tag + '.block', t);
  const list = items => h('ul.chev', items.map(i => h('li', i)));
  const stat = (label, value, note) => h('div.stat', h('span.stat-l', label), h('strong', value), note && h('span.stat-n', note));
  const row = l => D.rows.find(r => r.label === l);
  const catTotal = c => D.rows.find(r => r.k === 'total' && r.cat === c);

  /* chip group acting as single choice */
  function choices(label, opts, value, pick) {
    const box = h('div.chips', { role: 'group', 'aria-label': label });
    opts.forEach(([v, t]) => box.append(h('button', {
      type: 'button', 'aria-pressed': String(v === value), onclick: e => {
        box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); pick(v);
      }
    }, t)));
    return box;
  }

  /* ---------- lightbox ---------- */
  let lb;
  function lightbox(items, i) {
    if (!lb) {
      lb = h('dialog.lb', { 'aria-label': 'Image viewer' },
        h('button.lb-x', { type: 'button', 'aria-label': 'Close', onclick: () => lb.close() }, '×'),
        h('button.lb-p', { type: 'button', 'aria-label': 'Previous image', onclick: () => lb.go(-1) }, '‹'),
        h('figure', h('img', { alt: '' }), h('figcaption')),
        h('button.lb-n', { type: 'button', 'aria-label': 'Next image', onclick: () => lb.go(1) }, '›'));
      lb.addEventListener('click', e => (e.target === lb || e.target.tagName === 'FIGURE') && lb.close());
      lb.addEventListener('keydown', e => { if (e.key === 'ArrowRight') lb.go(1); if (e.key === 'ArrowLeft') lb.go(-1); });
      let sx; lb.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
      lb.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) lb.go(d < 0 ? 1 : -1); });
      document.body.append(lb);
    }
    lb.go = d => {
      i = (i + d + items.length) % items.length;
      const im = $('img', lb); im.src = IMG + items[i].src; im.alt = items[i].alt;
      $('figcaption', lb).textContent = `${items[i].alt}  ${i + 1} / ${items.length}`;
      lb.classList.toggle('single', items.length < 2);
    };
    lb.go(0); lb.showModal();
  }
  const pic = (items, i, cls = '') => h('button.pic' + cls, { type: 'button', 'aria-label': 'Enlarge: ' + items[i].alt, onclick: () => lightbox(items, i) },
    h('img', { src: IMG + items[i].src, alt: items[i].alt, loading: 'lazy' }));

  /* ---------- views ---------- */
  const lev = () => row('Levered Costs');

  function spendChart(from = 0, to = 32, height = 300) {
    return chart('Cumulative levered cost by month', (el, label) => Charts.line(el, {
      label, height, color: '#10243E', labels: D.months.slice(from, to), values: D.cumulative.slice(from, to),
      projectedFrom: D.actualMonths - from, markerText: 'Spent to ' + D.asOf,
      tip: i => ({ title: D.months[from + i] + (from + i < D.actualMonths ? '' : ' (projected)'), rows: [
        { value: usd(D.cumulative[from + i]), label: 'cumulative', color: '#10243E' }, { value: usd(lev().m[from + i]), label: 'this month' }] })
    }));
  }

  function overview() {
    const L = lev(), T = D.memberTotals, pct = L.spent / L.budget * 100;
    const done = D.milestones.filter(m => m[2] === 'done').length;
    const cards = [
      ['capital', 'Updated Cap Table'], ['cashflow', 'Projected Cash Flow'], ['permitting', 'Design and Permitting'], ['progress', 'Onsite Photo Progress'],
      ['design', 'Exterior Material Selections'], ['design', 'Interior Renderings'], ['timeline', 'Construction Timeline']];
    return [
      h('section.hero', h('img', { src: IMG + 'hero.jpg', alt: 'Rendering of the Sanford 145 townhomes from the street' }),
        h('div.hero-block', h('h1', 'Sanford 145 MF'), h('p', 'Stakeholder report - ' + D.reportDate)), h('span.hero-rule', { 'aria-hidden': 'true' })),
      h('div.wrap',
        h('div.stats',
          stat('Current budget', short(Math.round(L.budget / 1e4) * 1e4), 'Levered costs, ' + usd(L.budget)),
          stat('Spent to date', pct.toFixed(1) + '%', usd(L.spent) + ' through ' + D.asOf),
          stat('Equity contributed', T.pct, usd(T.contributed) + ' of ' + usd(T.expected)),
          stat('Milestones complete', done + ' of ' + D.milestones.length, D.milestones.find(m => m[2] === 'now')[0] + ' in progress'),
          stat('Target completion', 'Sep 2027', 'End of month')),
        h('div.split',
          h('section', block('Executive summary'), h('div.framed.serif', D.summary.map(p => h('p', p)))),
          h('section', h('div.framed', h('h2.ital', 'Included in this report'),
            h('ul.toc', cards.map(c => h('li', h('a', { href: '#' + c[0] }, c[1])))), h('p.note', D.sponsorNote)),
            h('a.now', { href: '#progress' }, h('img', { src: IMG + 'site-23.jpg', alt: 'Framing underway on site', loading: 'lazy' }), h('span', 'See framing on site')))),
        h('section.card', h('div.card-h', h('h2', 'Cost to completion'), h('a', { href: '#cashflow' }, 'Open cash flow')), spendChart()))];
  }

  function capital() {
    const T = D.memberTotals, order = [...D.members];
    const bars = h('div.fund');
    const max = Math.max(...order.map(m => m.expected));
    order.slice().sort((a, b) => b.expected - a.expected).forEach(m => {
      const tip = e => Charts.showTip(e.clientX || innerWidth / 2, e.clientY || e.currentTarget.getBoundingClientRect().top, m.name, [
        { value: cents(m.contributed), label: 'contributed to date', color: '#2A5CA8' }, { value: m.draw ? cents(m.draw) : '$0', label: 'draw commitment', color: '#C07A2C' }, { value: cents(m.expected), label: 'expected' }]);
      bars.append(h('div.fund-r', { tabindex: 0, onpointermove: tip, onfocus: tip, onpointerleave: Charts.hideTip, onblur: Charts.hideTip },
        h('span.fund-n', m.name),
        h('span.fund-b', h('i', { style: `width:${m.contributed / max * 100}%;background:#2A5CA8` }), m.draw && h('i', { style: `width:${m.draw / max * 100}%;background:#C07A2C` })),
        h('span.fund-v', (m.contributed / m.expected * 100).toFixed(0) + '%')));
    });
    const c = v => h('td.n', v);
    return page('Cap table', 'Class A members',
      h('div.stats.three', stat('Expected contributions', usd(T.expected)), stat('Contributed to date', usd(T.contributed), T.pct + ' of expected'), stat('Draw commitment', usd(T.draw), 'Remaining across ' + D.members.filter(m => m.draw).length + ' members')),
      h('section.card', h('div.card-h', h('h2', 'Funding by member'), h('div.legend', h('span', h('i', { style: 'background:#2A5CA8' }), 'Contributed'), h('span', h('i', { style: 'background:#C07A2C' }), 'Draw commitment'))),
        bars, h('p.note', 'Percentage shows each member’s contributions against their own expected total.')),
      h('div.scroll', { tabindex: 0, role: 'region', 'aria-label': 'Cap table' }, h('table.cap', h('thead', h('tr', ['Members', 'Total interest commitment', 'Total expected contributions', 'Total interest to date', '% of exp. contributions', 'Contributions to date', 'Draw commitment', 'Note'].map((t, i) => h('th' + (i && i < 7 ? '.n' : ''), { scope: 'col' }, t)))),
        h('tbody', D.members.map(m => h('tr', h('th', { scope: 'row' }, m.name), c(m.commit.toFixed(2) + '%'), c(cents(m.expected)), c(m.toDate.toFixed(2) + '%'), c(m.pct.toFixed(1) + '%'), c(cents(m.contributed)), c(m.draw ? h('b', cents(m.draw)) : ''), h('td', m.note || '')))),
        h('tfoot', h('tr', h('th', { scope: 'row' }, 'Totals'), c(T.commit), c(cents(T.expected)), c(T.toDate), c(T.pct), c(cents(T.contributed)), c(cents(T.draw)), h('td'))))),
      h('section.callout', block('Developer fee conversion'), h('p', D.sponsorNote)));
  }

  function budget() {
    const L = lev(), cats = Object.keys(CAT);
    const max = Math.max(...cats.map(c => catTotal(c).budget));
    const modes = {
      now: ['Spent and remaining', ['Current budget', 'Spent to date', 'Remaining to spend'], ['budget', 'spent', 'remain']],
      oa: ['Vs operating agreement', ['Current budget', 'Op. agreement budget', 'Change vs OA'], ['budget', 'oa', 'dOA']],
      may: ['Vs May-26 budget', ['Current budget', 'May-26 budget', 'Change vs May-26'], ['budget', 'may', 'dMay']]
    };
    const open = new Set(cats); let mode = 'now';
    const tbl = h('div'), vr = h('div.card');
    const cell = (r, k) => { const d = k[0] === 'd'; return h('td.n' + (d && r[k] < 0 ? '.neg' : ''), usd(r[k])); };
    function table() {
      const [, heads, keys] = modes[mode], body = [];
      cats.forEach(c => {
        const t = catTotal(c), isOpen = open.has(c);
        body.push(h('tr.grp', h('th', { scope: 'row' }, h('button', { type: 'button', 'data-c': c, 'aria-expanded': String(isOpen), onclick: () => { isOpen ? open.delete(c) : open.add(c); table(); $(`[data-c=${c}]`, tbl).focus(); } }, h('i', { style: 'background:' + CAT[c].color }), t.label)), h('td.n', t.qty || ''), h('td.n', ''), keys.map(k => cell(t, k))));
        if (isOpen) D.rows.filter(r => r.cat === c && r.k !== 'total').forEach((r, i) => {
          if (r.k === 'head') { if (i) body.push(h('tr.head', h('th', { colspan: 6, scope: 'colgroup' }, r.label))); return; }
          body.push(h('tr.' + r.k, h('th', { scope: 'row' }, r.label), h('td.n.dim', r.qty || ''), h('td.n.dim', r.rate || ''), keys.map(k => cell(r, k))));
        });
        if (c === 'soft') { const u = row('Unlevered Costs'); body.push(h('tr.grand', h('th', { scope: 'row' }, u.label), h('td'), h('td'), keys.map(k => cell(u, k)))); }
      });
      body.push(h('tr.grand.last', h('th', { scope: 'row' }, L.label), h('td'), h('td'), keys.map(k => cell(L, k))));
      tbl.replaceChildren(h('div.scroll', { tabindex: 0, role: 'region', 'aria-label': 'Development budget' }, h('table.bud', h('thead', h('tr', h('th', { scope: 'col' }, 'Development budget'), h('th.n', { scope: 'col' }, 'Quantity'), h('th.n', { scope: 'col' }, 'Basis'), heads.map(t => h('th.n', { scope: 'col' }, t)))), h('tbody', body))));
    }
    function movers() {
      vr.hidden = mode === 'now'; if (vr.hidden) return;
      const k = modes[mode][2][2];
      const it = D.rows.filter(r => r.k === 'item' && r[k]).sort((a, b) => Math.abs(b[k]) - Math.abs(a[k])).slice(0, 8), mx = Math.abs(it[0][k]);
      vr.replaceChildren(h('div.card-h', h('h2', 'Largest changes ' + modes[mode][0].toLowerCase()), h('div.legend', h('span', h('i', { style: 'background:#A8382B' }), 'Under'), h('span', h('i', { style: 'background:#10243E' }), 'Over'))),
        h('div.div', it.map(r => h('div.div-r', h('span', r.label), h('span.div-b', h('i.' + (r[k] < 0 ? 'l' : 'r'), { style: `width:${Math.abs(r[k]) / mx * 50}%;background:${r[k] < 0 ? '#A8382B' : '#10243E'}` })), h('span.n' + (r[k] < 0 ? '.neg' : ''), usd(r[k]))))));
    }
    table(); movers();
    return page('Budget', 'Spent through ' + D.asOf + ', ' + D.monthsLeft,
      h('div.stats.three', stat('Current budget', usd(L.budget), 'Levered costs'), stat('Spent to date', usd(L.spent), (L.spent / L.budget * 100).toFixed(1) + '% of budget'), stat('Remaining to spend', usd(L.remain), D.monthsLeft)),
      h('section.card', h('div.card-h', h('h2', 'Spent and remaining by category'), h('div.legend', h('span', h('i', { style: 'background:#10243E' }), 'Spent'), h('span', h('i', { style: 'background:#B9C5D6' }), 'Remaining'))),
        h('div.fund', cats.map(c => { const t = catTotal(c); const tip = e => Charts.showTip(e.clientX || innerWidth / 2, e.clientY || e.currentTarget.getBoundingClientRect().top, CAT[c].name, [{ value: usd(t.spent), label: 'spent', color: '#10243E' }, { value: usd(t.remain), label: 'remaining', color: '#B9C5D6' }, { value: usd(t.budget), label: 'budget' }]);
          return h('div.fund-r', { tabindex: 0, onpointermove: tip, onfocus: tip, onpointerleave: Charts.hideTip, onblur: Charts.hideTip }, h('span.fund-n', CAT[c].name), h('span.fund-b', h('i', { style: `width:${t.spent / max * 100}%;background:#10243E` }), t.remain > 0 && h('i', { style: `width:${t.remain / max * 100}%;background:#B9C5D6` })), h('span.fund-v', (t.spent / t.budget * 100).toFixed(0) + '%')); }))),
      h('div.tools', choices('Compare budget', Object.entries(modes).map(([k, v]) => [k, v[0]]), mode, v => { mode = v; table(); movers(); }),
        h('button.link', { type: 'button', onclick: e => { const all = open.size; open.clear(); if (!all) cats.forEach(c => open.add(c)); e.currentTarget.textContent = all ? 'Expand all' : 'Collapse all'; table(); } }, 'Collapse all')),
      vr, tbl);
  }

  function cashflow() {
    let from = 0, to = 32; const on = new Set(Object.keys(CAT));
    const colEl = h('div.chart'), lineEl = h('div'), tbl = h('div');
    const drawCols = () => {
      const act = Object.keys(CAT).filter(c => on.has(c));
      Charts.columns(colEl, {
        label: 'Monthly levered cost by category', height: 340, labels: D.months.slice(from, to), projectedFrom: D.actualMonths - from, markerText: 'Spent to ' + D.asOf,
        series: act.map(c => ({ color: CAT[c].color, values: catTotal(c).m.slice(from, to) })),
        tip: i => ({ title: `${D.months[from + i]}, month ${from + i + 1}` + (from + i < D.actualMonths ? '' : ' (projected)'), rows: [
          { value: usd(act.length === 4 ? lev().m[from + i] : act.reduce((a, c) => a + catTotal(c).m[from + i], 0)), label: act.length === 4 ? 'levered costs' : 'selected' }, ...act.map(c => ({ value: usd(catTotal(c).m[from + i]), label: CAT[c].name, color: CAT[c].color }))] })
      });
    };
    const cell = (v, i) => h('td.n' + (from + i >= D.actualMonths ? '.pj' : ''), v ? Math.round(v).toLocaleString('en-US') : '–');
    const update = () => {
      charts = [drawCols]; const c = spendChart(from, to, 260); lineEl.replaceChildren(c);
      tbl.replaceChildren(h('div.scroll.tall', { tabindex: 0, role: 'region', 'aria-label': 'Monthly cash flow' }, h('table.cf', h('thead', h('tr', h('th', { scope: 'col' }, 'Development budget'), h('th.n', { scope: 'col' }, 'Current budget'), D.months.slice(from, to).map((m, i) => h('th.n', { scope: 'col' }, h('small', 'Month ' + (from + i + 1)), m)))),
        h('tbody', D.rows.map(r => r.k === 'head' ? h('tr.head', h('th', { scope: 'row' }, r.label), h('td', { colspan: 1 + to - from })) : h('tr.' + r.k, h('th', { scope: 'row' }, r.label), h('td.n', h('b', usd(r.budget))), r.m.slice(from, to).map(cell))),
          h('tr.cum', h('th', { scope: 'row' }, 'Cumulative'), h('td'), D.cumulative.slice(from, to).map(cell))))));
      if (colEl.isConnected) redraw();
    };
    update();
    return page('Cash flow summary', 'Apr-25 through Nov-27, month by month',
      h('div.tools', choices('Date range', [['0-32', 'All 32 months'], ['0-12', 'Months 1-12'], ['12-24', 'Months 13-24'], ['24-32', 'Months 25-32']], '0-32', v => { [from, to] = v.split('-').map(Number); update(); }),
        h('div.chips.cats', { role: 'group', 'aria-label': 'Cost categories' }, Object.keys(CAT).map(c => h('button', { type: 'button', 'aria-pressed': 'true', onclick: e => {
          if (on.has(c) && on.size === 1) return; on.has(c) ? on.delete(c) : on.add(c); e.currentTarget.setAttribute('aria-pressed', String(on.has(c))); drawCols(); } }, h('i', { style: 'background:' + CAT[c].color }), CAT[c].name)))),
      h('section.card', h('div.card-h', h('h2', 'Monthly cost'), h('span.note', 'Turn off Land to see construction spending at full scale. Lighter columns are projected.')), colEl),
      h('section.card', h('div.card-h', h('h2', 'Cumulative levered cost')), lineEl), tbl);
  }

  function permitting() {
    const P = D.permits, refs = [1, 2, 3, 4].map(i => ({ src: `ref-${i}.jpg`, alt: 'Exterior reference image ' + i }));
    const goals = g => h('div.goals', h('h3.tag', 'Goals completed'), list(g));
    const sec = (p, ...x) => h('section.permit', h('div.permit-h', block(p.title), p.status && h('span.status', p.status)), ...x);
    return page('Design and permitting', '',
      h('div.permit-grid', h('div',
        sec(P.building, h('p', P.building.text), goals(P.building.goals)), sec(P.subc, h('p', P.subc.text)),
        sec(P.admin, goals(P.admin.goals), h('div.parts', P.admin.parts.map(([t, x]) => h('div', h('h3', t), h('p', x))))), sec(P.ahead, h('p', P.ahead.text))),
        h('aside', h('h2.thin', 'Reference images'), refs.map((_, i) => pic(refs, i)))));
  }

  function progress() {
    const all = D.photos.flatMap(([g, ids]) => ids.map((id, i) => ({ g, src: `site-${String(id).padStart(2, '0')}.jpg`, alt: `${g}, photo ${i + 1}` }))).reverse();
    const grid = h('div.masonry');
    const show = g => { const it = g ? all.filter(p => p.g === g) : all; grid.replaceChildren(...it.map((_, i) => pic(it, i))); };
    show('');
    return page('On site progress', all.length + ' photos, latest work first',
      h('div.tools', choices('Phase', [['', 'All photos'], ...D.photos.map(p => [p[0], p[0]]).reverse()], '', show)), grid);
  }

  function design() {
    const ints = [['b', 'Kitchen and dining nook'], ['d', 'Living room, stair and kitchen'], ['c', 'Living room and kitchen island'], ['a', 'Living room and kitchen with loft above']].map(([k, a]) => ({ src: `int-${k}.jpg`, alt: a }));
    const mats = D.materials.map((m, i) => ({ src: `mat-${i + 1}.jpg`, alt: m.name })), hero = [{ src: 'hero.jpg', alt: 'Exterior rendering from the street' }];
    return page('Design', 'Exterior material specifications and interior renderings',
      h('section', h('h2.big', 'Exterior material specifications'), pic(hero, 0, '.wide'),
        h('div.mats', D.materials.map((m, i) => h('article', h('div.mat-i', pic(mats, i), h('b', String(i + 1))), h('h3', m.name), h('p', h('b', 'Manuf: '), m.manuf), h('p', h('b', 'Finish: '), m.finish))))),
      h('section', h('h2.big', 'Interior renderings'), h('div.ints', ints.map((_, i) => pic(ints, i)))));
  }

  function timeline() {
    const done = D.milestones.filter(m => m[2] === 'done').length, n = D.milestones.length;
    const items = st => h('ol.tl', D.milestones.filter(m => st.includes(m[2])).map(m => h('li.' + m[2], h('span.tl-t', m[0]), h('span.tl-s', m[1]))));
    return page('Timeline', 'Construction milestones',
      h('section.card', h('div.card-h', h('h2', done + ' of ' + n + ' milestones complete'), h('span.note', 'Now: ' + D.milestones.find(m => m[2] === 'now')[0])), h('div.steps', { role: 'img', 'aria-label': `${done} complete, 1 in progress, ${n - done - 1} upcoming` }, D.milestones.map(m => h('i.' + m[2], { title: m[0] + ': ' + m[1] })))),
      h('div.split.even', h('section', block('Completed milestones'), items(['done'])), h('section', block('Current and upcoming'), items(['now', 'next']))),
      h('p.note.it', D.timelineNote),
      h('section.finish', h('img', { src: IMG + 'ref-4.jpg', alt: '', loading: 'lazy' }), h('div', h('h2', 'Projected completion'), h('strong', 'End of September 2027'), h('p', D.completion))));
  }

  const page = (title, sub, ...kids) => [h('div.page', h('header.page-h', h('h1', title), sub && h('p', sub)), h('div.page-b', kids))];
  const VIEWS = [['overview', 'Overview', overview], ['capital', 'Cap table', capital], ['budget', 'Budget', budget], ['cashflow', 'Cash flow', cashflow], ['permitting', 'Permitting', permitting], ['progress', 'Site progress', progress], ['design', 'Design', design], ['timeline', 'Timeline', timeline]];

  /* ---------- quick find ---------- */
  function finder() {
    const idx = [...VIEWS.map(v => [v[1], 'Section', v[0]]), ...D.members.map(m => [m.name, 'Cap table', 'capital']), ...D.rows.filter(r => r.k !== 'head').map(r => [r.label, 'Budget, ' + usd(r.budget), 'budget']),
      ...D.milestones.map(m => [m[0], 'Timeline, ' + m[1], 'timeline']), ...D.materials.map(m => [m.name, 'Material, ' + m.finish, 'design'])];
    const ul = h('ul'), inp = h('input', { type: 'search', placeholder: 'Find a budget line, member or milestone', 'aria-label': 'Find in report', oninput: fill });
    const dlg = h('dialog.find', { 'aria-label': 'Find in report' }, inp, ul);
    function fill() {
      const q = inp.value.trim().toLowerCase(), hit = idx.filter(x => (x[0] + ' ' + x[1]).toLowerCase().includes(q)).slice(0, 9);
      ul.replaceChildren(...(hit.length ? hit.map(x => h('li', h('a', { href: '#' + x[2], onclick: () => { dlg.close(); focusText = x[1] === 'Section' ? null : x[0]; if (location.hash === '#' + x[2]) route(); } }, h('span', x[0]), h('small', x[1])))) : [h('li.none', 'Nothing in this report matches “' + inp.value + '”.')]));
    }
    dlg.addEventListener('keydown', e => {
      const a = [inp, ...ul.querySelectorAll('a')], i = a.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); a[(i + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length].focus(); }
      if (e.key === 'Enter' && i === 0 && a[1]) { e.preventDefault(); a[1].click(); }
    });
    dlg.addEventListener('click', e => e.target === dlg && dlg.close());
    dlg.open_ = () => { inp.value = ''; fill(); dlg.showModal(); };
    return dlg;
  }
  let focusText = null;

  /* ---------- shell and routing ---------- */
  function shell() {
    const app = $('#app'), find = finder();
    const links = () => VIEWS.map(v => h('a', { href: '#' + v[0], 'data-v': v[0] }, v[1]));
    const menu = h('dialog.menu', { 'aria-label': 'Menu' }, h('button.lb-x', { type: 'button', 'aria-label': 'Close menu', onclick: () => menu.close() }, '×'), h('nav', { 'aria-label': 'Sections' }, links()));
    menu.addEventListener('click', e => e.target.closest('a') && menu.close());
    app.replaceChildren(
      h('a.skip', { href: '#main', onclick: e => { e.preventDefault(); $('#main').focus(); } }, 'Skip to content'),
      h('header.bar', h('a.brand', { href: '#overview' }, 'Sanford 145'), h('nav.top', { 'aria-label': 'Sections' }, links()),
        h('div.bar-a', h('button', { type: 'button', onclick: find.open_, title: 'Ctrl or Cmd + K' }, 'Find'), h('button', { type: 'button', onclick: lock }, 'Lock'), h('button.burger', { type: 'button', onclick: () => menu.showModal() }, 'Menu'))),
      h('main', { id: 'main', tabindex: -1 }), h('footer.foot'), find, menu);
    addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) find.open_(); } });
    addEventListener('hashchange', route);
    let w = innerWidth, t; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; clearTimeout(t); t = setTimeout(redraw, 120); } });
  }
  function route() {
    const id = location.hash.slice(1), i = Math.max(0, VIEWS.findIndex(v => v[0] === id)), v = VIEWS[i];
    const paint = () => {
      charts = []; Charts.hideTip();
      const main = $('#main'); main.className = 'v-' + v[0]; main.replaceChildren(...v[2]());
      document.querySelectorAll('[data-v]').forEach(a => a.dataset.v === v[0] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
      document.title = v[1] + ' | Sanford 145 Owners Portal';
      const p = VIEWS[i - 1], n = VIEWS[i + 1];
      $('.foot').replaceChildren(h('nav.pager', { 'aria-label': 'Previous and next section' }, p ? h('a', { href: '#' + p[0] }, h('small', 'Previous'), p[1]) : h('span'), n ? h('a.next', { href: '#' + n[0] }, h('small', 'Next'), n[1]) : h('span')),
        h('div.foot-b', h('img', { src: IMG + 'brova-wordmark.png', alt: 'the brova studio', width: 236, height: 28 }), h('span', 'Stakeholder report ' + D.reportDate + '. Confidential, for project owners.')));
      scrollTo(0, 0); redraw();
      if (focusText) {
        const el = [...main.querySelectorAll('th,h3,.tl-t')].find(x => x.textContent === focusText); focusText = null;
        if (el) { const r = el.closest('tr,li,article') || el; r.classList.add('found'); r.scrollIntoView({ block: 'center' }); }
      }
    };
    document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches ? document.startViewTransition(paint) : paint();
  }

  /* ---------- unlock ---------- */
  const KEY = 's145-pass';
  const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  async function open(pass) {
    const V = window.VAULT, base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.trim()), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(V.salt), iterations: V.iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(V.iv) }, k, bytes(V.data))));
  }
  function start(d) { D = d; $('#gate').hidden = true; $('#app').hidden = false; shell(); route(); }
  function lock() { sessionStorage.removeItem(KEY); history.replaceState(null, '', location.pathname); location.reload(); }
  async function boot() {
    const msg = $('#gate-msg'), saved = sessionStorage.getItem(KEY);
    if (saved && window.VAULT) { try { return start(await open(saved)); } catch { sessionStorage.removeItem(KEY); } }
    $('#gate').hidden = false;
    if (!window.VAULT || !window.crypto?.subtle) { msg.textContent = window.VAULT ? 'This page must be opened over https to unlock.' : 'The report file did not load. Refresh the page.'; return; }
    $('#gate-form').addEventListener('submit', async e => {
      e.preventDefault(); const b = $('#gate-form button'), v = $('#code').value;
      b.disabled = true; msg.textContent = '';
      let d; try { d = await open(v); } catch { msg.textContent = 'That passcode doesn’t match. Check for typos and try again.'; b.disabled = false; $('#code').select(); return; }
      sessionStorage.setItem(KEY, v); start(d);
    });
  }
  boot();
})();
