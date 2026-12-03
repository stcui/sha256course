import { h, clear, slider } from '../ui.js';
import { sha256Trace, popcount } from '../sha256.js';
import { t, rich } from '../i18n.js';

const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  kids.forEach((k) => el.append(k));
  return el;
};

export function mount(root, store) {
  let bit = 0;
  const range = slider({ min: 0, max: 7, value: 0, label: t('df.flip'), onInput: (v) => { bit = v; render(store); } });
  const label = h('strong', { class: 'accent' });
  const controls = h('div', { class: 'row' }, h('span', { class: 'muted' }, t('df.flip')), range, label);
  const chart = h('div', { class: 'chart' });
  const takeaway = h('p', { class: 'stat' });
  root.append(controls, chart, takeaway);

  const diffBits = (x, y) => x.reduce((acc, v, i) => acc + popcount((v ^ y[i]) >>> 0), 0);

  function render(s) {
    clear(chart);
    const nBits = Math.min(s.bytes.length, 64) * 8;
    if (!nBits) {
      range.disabled = true;
      label.textContent = '';
      chart.append(h('p', { class: 'muted' }, t('df.empty')));
      takeaway.textContent = '';
      return;
    }
    range.disabled = false;
    range.max = nBits - 1;
    if (bit >= nBits) bit = nBits - 1;
    range.value = bit;
    label.textContent = t('df.bitLabel', { i: bit, j: bit >> 3 });

    const alt = s.bytes.slice();
    alt[bit >> 3] ^= 0x80 >> (bit & 7);
    const A = s.trace.blocks[0];
    const B = sha256Trace(alt).blocks[0];

    const state = [{ x: 0, y: 0 }];
    for (let r = 0; r < 64; r++) state.push({ x: r + 1, y: diffBits(A.rounds[r].after, B.rounds[r].after) / 256 });
    const sched = [];
    for (let k = 0; k < 64; k++) sched.push({ x: k, y: popcount((A.W[k] ^ B.W[k]) >>> 0) / 32 });

    const w = 760, ht = 280, m = { l: 44, r: 12, t: 12, b: 36 };
    const X = (v) => m.l + (v / 64) * (w - m.l - m.r);
    const Y = (v) => ht - m.b - v * (ht - m.t - m.b);
    const line = (pts, color) => svg('polyline', { points: pts.map((p) => `${X(p.x)},${Y(p.y)}`).join(' '), fill: 'none', stroke: color, 'stroke-width': 2.2, 'stroke-linejoin': 'round' });

    const g = svg('svg', { viewBox: `0 0 ${w} ${ht}`, role: 'img', 'aria-label': t('df.aria') });
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      g.append(svg('line', { x1: m.l, x2: w - m.r, y1: Y(p), y2: Y(p), class: p === 0.5 ? 'gl half' : 'gl' }));
      const lab = svg('text', { x: m.l - 8, y: Y(p) + 4, class: 'ax', 'text-anchor': 'end' });
      lab.textContent = `${p * 100}%`;
      g.append(lab);
    }
    for (const v of [0, 16, 32, 48, 64]) {
      const lab = svg('text', { x: X(v), y: ht - 14, class: 'ax', 'text-anchor': 'middle' });
      lab.textContent = v;
      g.append(lab);
    }
    const xl = svg('text', { x: (w + m.l) / 2, y: ht - 0, class: 'ax', 'text-anchor': 'middle' });
    xl.textContent = t('df.xlabel');
    g.append(xl, line(sched, 'var(--purple)'), line(state, 'var(--accent)'));
    chart.append(
      g,
      h('div', { class: 'legend' },
        h('span', {}, h('i', { class: 'sw sw-state' }), t('df.legend.state')),
        h('span', {}, h('i', { class: 'sw sw-sched' }), t('df.legend.sched')),
      ),
    );

    const firstHalf = state.find((p) => p.y >= 0.45);
    const wFirst = sched.find((p) => p.x >= 16 && p.y >= 0.4);
    const middle = !firstHalf ? t('df.t.nohalf') : wFirst ? t('df.t.halfW', { r: firstHalf.x, w: wFirst.x }) : t('df.t.half', { r: firstHalf.x });
    takeaway.replaceChildren(...rich([t('df.t.intro'), middle, t('df.t.end')].join(t('df.sep'))));
  }

  store.subscribe(render);
}
