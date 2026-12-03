import { h, clear, slider, bitRow } from '../ui.js';
import { hex32, sigma0, sigma1 } from '../sha256.js';
import { describe } from '../bitfuncs.js';
import { t, rich } from '../i18n.js';

export function mount(root, store) {
  let ti = 16; // word index being explained
  let blockIdx = 0;
  let timer = null;

  const blockSel = h('select', { 'aria-label': t('ui.block') });
  blockSel.addEventListener('change', () => {
    blockIdx = Number(blockSel.value);
    render();
  });
  const blockLabel = h('label', { class: 'field' }, h('span', {}, t('ui.block')), blockSel);

  const range = slider({ min: 0, max: 63, value: ti, label: t('sc.t'), onInput: (v) => { ti = v; render(); } });
  const tLabel = h('strong', { class: 'accent tlabel' });
  const play = h('button', { class: 'btn', type: 'button', onclick: toggle }, t('ui.play'));
  const controls = h('div', { class: 'row' }, play, h('span', { class: 'muted' }, 't ='), range, tLabel, blockLabel);

  const grid = h('div', { class: 'wgrid' });
  const detail = h('div', { class: 'wdetail' });
  const bits = h('details', { class: 'bitsdetail' });
  root.append(controls, grid, detail, bits);

  function toggle() {
    if (timer) return stop();
    if (ti >= 63) ti = 15;
    play.textContent = t('ui.pause');
    timer = setInterval(() => {
      ti++;
      if (ti >= 63) stop();
      render();
    }, 450);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = t('ui.play');
  }

  function render() {
    const blocks = store.trace.blocks;
    if (blockIdx >= blocks.length) blockIdx = 0;
    clear(blockSel);
    blocks.forEach((_, i) => blockSel.append(h('option', { value: i }, t('ui.blockOpt', { i: i + 1, n: blocks.length }))));
    blockSel.value = blockIdx;
    blockLabel.hidden = blocks.length < 2;

    const W = blocks[blockIdx].W;
    range.value = ti;
    tLabel.textContent = `W[${ti}]`;

    const roles = { [ti - 2]: 'ra', [ti - 7]: 'rb', [ti - 15]: 'rc', [ti - 16]: 'rd' };
    clear(grid);
    for (let i = 0; i < 64; i++) {
      const role = ti >= 16 ? roles[i] : '';
      grid.append(
        h(
          'button',
          { class: `wcell ${i < 16 ? 'msg' : 'comp'} ${i === ti ? 'sel' : ''} ${role || ''}`, type: 'button', onclick: () => { stop(); ti = i; render(); } },
          h('span', { class: 'wi' }, `W${i}`),
          h('span', { class: 'wv' }, hex32(W[i])),
        ),
      );
    }

    clear(detail);
    clear(bits);
    if (ti < 16) {
      detail.append(h('p', {}, rich(t('sc.msgword'), { t: ti, v: hex32(W[ti]), a: ti * 4, b: ti * 4 + 3, blk: blockIdx + 1 })));
      return;
    }
    const a = W[ti - 2], b = W[ti - 7], c = W[ti - 15], d = W[ti - 16];
    const term = (cls, label, src, val) =>
      h('tr', { class: cls }, h('td', {}, label), h('td', {}, h('code', {}, `W[${src}] = ${hex32(val[0])}`)), h('td', {}, h('code', {}, hex32(val[1]))));
    detail.append(
      h('p', { class: 'formula' }, `W[${ti}] = σ1(W[${ti - 2}]) + W[${ti - 7}] + σ0(W[${ti - 15}]) + W[${ti - 16}]   (mod 2³²)`),
      h(
        'table',
        { class: 'calc' },
        h('thead', {}, h('tr', {}, h('th', {}, t('sc.th.term')), h('th', {}, t('sc.th.input')), h('th', {}, t('sc.th.value')))),
        h(
          'tbody',
          {},
          term('ra', 'σ1(W[t−2])', ti - 2, [a, sigma1(a)]),
          term('rb', 'W[t−7]', ti - 7, [b, b]),
          term('rc', 'σ0(W[t−15])', ti - 15, [c, sigma0(c)]),
          term('rd', 'W[t−16]', ti - 16, [d, d]),
          h('tr', { class: 'total' }, h('td', {}, t('ui.sum')), h('td', {}), h('td', {}, h('code', {}, hex32(W[ti])))),
        ),
      ),
    );
    bits.append(h('summary', {}, t('sc.showBits')));
    for (const [fn, x, lbl] of [
      ['sigma1', a, t('sc.applied', { fn: 'σ1', i: ti - 2 })],
      ['sigma0', c, t('sc.applied', { fn: 'σ0', i: ti - 15 })],
    ]) {
      const d2 = describe(fn, { x });
      bits.append(
        h('p', { class: 'formula small' }, lbl + ' — ' + d2.formula),
        h(
          'div',
          { class: 'bitrows' },
          d2.rows.map((r) =>
            h('div', { class: `brow ${r.kind || ''}` }, h('span', { class: 'rl' }, r.label), bitRow(r.value, { mark: r.mark }), h('code', { class: 'rh' }, '0x' + hex32(r.value))),
          ),
        ),
      );
    }
  }

  store.subscribe(render);
}
