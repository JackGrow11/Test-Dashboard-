// Flat SVG charts, drawn at the size of their box. Text is always set as text, never markup.
function Charts(host) {
  const NS = 'http://www.w3.org/2000/svg';
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
  let redraw = null;
  const el = (p, n, a = {}, text) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; p.append(e); return e; };
  const start = () => { const w = host.clientWidth, h = host.clientHeight, svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', w); svg.setAttribute('height', h); host.replaceChildren(svg, tip); tip.hidden = true; return { svg, w, h }; };
  const show = (lines, x, y) => { tip.replaceChildren(...lines.map((s, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = s; return e; })); tip.hidden = false; const W = tip.offsetWidth, H = tip.offsetHeight; tip.style.transform = `translate(${Math.max(0, Math.min(host.clientWidth - W, x - W / 2))}px,${Math.max(0, y - H - 10)}px)`; };
  const hide = () => tip.hidden = true;
  const nice = m => { const p = 10 ** Math.floor(Math.log10(m)), s = [1, 2, 2.5, 5, 10].find(k => k * p * 4 >= m) * p; return s; };
  const grid = (svg, x0, x1, y, max, fmt) => { if (max <= 100) return; const s = nice(max); for (let v = s; v <= max * 1.001; v += s) { el(svg, 'line', { x1: x0, x2: x1, y1: y(v), y2: y(v), class: 'grid' }); el(svg, 'text', { x: x0 - 8, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, fmt(v)); } };
  // A column with a rounded top, standing on its base.
  const column = (svg, x, y, w, h, c) => { const r = Math.min(4, h, w / 2); return el(svg, 'path', { class: c, d: `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z` }); };

  // bars: {v, lim?, label?, base?, strong?, tip:[…], pick?}
  function columns({ bars, fmt, wide = 26 }) {
    redraw = () => {
      const { svg, w, h } = start(), x0 = 58, x1 = w - 4, top = 34, bot = h - 34, max = Math.max(1, ...bars.map(b => Math.max(b.v, b.lim || 0)));
      const y = v => bot - Math.max(0, v) / max * (bot - top), step = (x1 - x0) / bars.length, bw = Math.min(wide, step * .68);
      grid(svg, x0, x1, y, max, fmt);
      const ends = [];
      const fits = (cx, text, size, row) => { const half = text.length * size * .3, r = [cx - half - 4, cx + half + 4, row]; if (ends.some(e => Math.abs(e[2] - row) < 18 && r[0] < e[1] && r[1] > e[0])) return false; ends.push(r); return true; };
      const order = [...bars.keys()].sort((a, b) => (bars[b].strong ? 1 : 0) - (bars[a].strong ? 1 : 0));
      bars.forEach((b, i) => {
        const cx = x0 + step * (i + .5), x = cx - bw / 2, g = el(svg, 'g', { class: b.pick ? 'pick' : '' });
        const cut = b.lim ? Math.min(b.v, b.lim) : b.v, more = b.lim && b.v > b.lim;
        if (b.v > 0) { if (more) { el(g, 'rect', { x, width: bw, y: y(cut) + 1, height: Math.max(0, bot - y(cut) - 1), class: 'fill' }); column(g, x, y(b.v), bw, Math.max(1, y(cut) - y(b.v) - 1), 'over'); } else column(g, x, y(b.v), bw, Math.max(1, bot - y(b.v)), 'fill'); }
        if (b.lim) el(g, 'line', { x1: x - 7, x2: x + bw + 7, y1: y(b.lim), y2: y(b.lim), class: 'limit' });
        const r = el(g, 'rect', { x: x0 + step * i, y: top - 20, width: step, height: bot - top + 40, class: 'hit' }), on = () => show(b.tip, cx, Math.min(y(b.v), y(b.lim || 0)));
        r.onpointerenter = on; r.onpointerleave = e => e.pointerType === 'mouse' && hide(); r.onclick = () => { on(); b.pick?.(); };
      });
      el(svg, 'line', { x1: x0, x2: x1, y1: bot, y2: bot, class: 'base' });
      for (const i of order) { const b = bars[i], cx = x0 + step * (i + .5); if (b.base && fits(cx, b.base, 13, h)) el(svg, 'text', { x: cx, y: bot + 21, 'text-anchor': 'middle', class: b.strong ? 'name' : 'axis' }, b.base); }
      for (const b of bars.filter(b => b.label).sort((p, q) => q.v - p.v)) { const cx = x0 + step * (bars.indexOf(b) + .5), own = y(b.v) - 8, ty = b.lim > b.v && own - y(b.lim) < 18 ? y(b.lim) - 8 : own; if (fits(cx, b.label, 14, ty)) el(svg, 'text', { x: Math.min(cx, w - b.label.length * 4.2), y: ty, 'text-anchor': 'middle', class: 'name' }, b.label); }
    };
    redraw();
  }

  // Two balances over time: a = your plan, b = the comparison. at(i) gives the tooltip for month i.
  function paths({ a, b, n, max, fmt, name, at, end }) {
    redraw = () => {
      const { svg, w, h } = start(), x0 = 62, x1 = w - 14, top = 30, bot = h - 34, x = i => x0 + i / n * (x1 - x0), y = v => bot - Math.min(v, max) / max * (bot - top);
      grid(svg, x0, x1, y, max, fmt);
      const pts = s => s.slice(0, n + 1).map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`), A = pts(a), B = pts(b);
      el(svg, 'path', { d: `M${x0} ${bot}L${A.join('L')}L${x(A.length - 1)} ${bot}Z`, class: 'area' });
      el(svg, 'path', { d: 'M' + B.join('L'), class: 'ghost' });
      el(svg, 'path', { d: 'M' + A.join('L'), class: 'line' });
      el(svg, 'line', { x1: x0, x2: x1, y1: bot, y2: bot, class: 'base' });
      const k = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((x1 - x0) / 105))));
      for (let i = 0; i <= n; i += k) if (x(i) < w - 34) el(svg, 'text', { x: x(i), y: bot + 21, 'text-anchor': 'middle', class: 'axis' }, name(i));
      if (end != null) { el(svg, 'circle', { cx: x(end), cy: bot, r: 6, class: 'dot' }); const t = 'Debt-free', tx = Math.max(x0 + 40, Math.min(x(end), w - 40)); el(svg, 'text', { x: tx, y: bot - 14, 'text-anchor': 'middle', class: 'name halo' }, t); }
      const v = el(svg, 'line', { y1: top, y2: bot, class: 'cross', visibility: 'hidden' }), d = el(svg, 'circle', { r: 5, class: 'dot', visibility: 'hidden' });
      const hit = el(svg, 'rect', { x: x0, y: 0, width: x1 - x0, height: h, class: 'hit' });
      hit.onpointermove = hit.onpointerdown = e => { const i = Math.max(0, Math.min(n, Math.round((e.clientX - svg.getBoundingClientRect().left - x0) / (x1 - x0) * n))), Y = y(a[i] || 0); v.setAttribute('x1', x(i)); v.setAttribute('x2', x(i)); d.setAttribute('cx', x(i)); d.setAttribute('cy', Y); for (const o of [v, d]) o.setAttribute('visibility', 'visible'); show(at(i), x(i), Y); };
      hit.onpointerleave = () => { hide(); for (const o of [v, d]) o.setAttribute('visibility', 'hidden'); };
    };
    redraw();
  }
  const ro = new ResizeObserver(() => host.clientWidth && redraw?.());
  ro.observe(host);
  return { columns, paths, clear() { redraw = null; host.replaceChildren(tip); hide(); } };
}
