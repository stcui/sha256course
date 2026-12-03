import { h, clear, slider, bitStrip } from '../ui.js';
import { hex32, K, PRIMES } from '../sha256.js';
import { t, rich } from '../i18n.js';

const NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const ORIGIN = ['T1 + T2', 'a', 'b', 'c', 'd + T1', 'e', 'f', 'g'];

export function mount(root, store) {
  let r = 1; // 0 = initial state, 1..64 = after round r
  let blockIdx = 0;
  let timer = null;

  const blockSel = h('select', { 'aria-label': t('ui.block') });
  blockSel.addEventListener('change', () => {
    blockIdx = Number(blockSel.value);
    render();
  });
  const blockLabel = h('label', { class: 'field' }, h('span', {}, t('ui.block')), blockSel);

  const range = slider({ min: 0, max: 64, value: r, label: t('cp.roundAria'), onInput: (v) => { stop(); r = v; render(); } });
  const rLabel = h('strong', { class: 'accent tlabel' });
  const play = h('button', { class: 'btn', type: 'button', onclick: toggle }, t('ui.play'));
  const prev = h('button', { class: 'btn ghost', type: 'button', 'aria-label': t('cp.prev'), onclick: () => { stop(); r = Math.max(0, r - 1); render(); } }, '◀');
  const next = h('button', { class: 'btn ghost', type: 'button', 'aria-label': t('cp.next'), onclick: () => { stop(); r = Math.min(64, r + 1); render(); } }, '▶');
  const controls = h('div', { class: 'row' }, play, prev, next, h('span', { class: 'muted' }, t('cp.round')), range, rLabel, blockLabel);

  const before = h('div', { class: 'regs' });
  const after = h('div', { class: 'regs' });
  const calc = h('div', { class: 'calcgrid' });
  const stage = h('div', { class: 'stage' }, h('div', { class: 'stagelabel before' }), before, h('div', { class: 'arrowrow' }), h('div', { class: 'stagelabel after' }), after);
  root.append(controls, stage, calc, constants());

  function toggle() {
    if (timer) return stop();
    if (r >= 64) r = 0;
    play.textContent = t('ui.pause');
    timer = setInterval(() => {
      r++;
      if (r >= 64) stop();
      render();
    }, 350);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = t('ui.play');
  }

  function regs(box, values, { origins } = {}) {
    clear(box);
    values.forEach((v, i) => {
      box.append(
        h(
          'div',
          { class: `reg ${origins && (i === 0 || i === 4) ? 'new' : ''}` },
          h('div', { class: 'rn' }, NAMES[i]),
          h('code', { class: 'rv' }, hex32(v)),
          bitStrip(v),
          origins ? h('div', { class: 'ro' }, i === 0 || i === 4 ? '= ' + origins[i] : '← ' + origins[i]) : null,
        ),
      );
    });
  }

  function render() {
    const blocks = store.trace.blocks;
    if (blockIdx >= blocks.length) blockIdx = 0;
    clear(blockSel);
    blocks.forEach((_, i) => blockSel.append(h('option', { value: i }, t('ui.blockOpt', { i: i + 1, n: blocks.length }))));
    blockSel.value = blockIdx;
    blockLabel.hidden = blocks.length < 2;

    const blk = blocks[blockIdx];
    range.value = r;
    rLabel.textContent = r === 0 ? t('cp.start') : `${r} / 64`;
    const beforeLabel = stage.querySelector('.stagelabel.before');
    const afterLabel = stage.querySelector('.stagelabel.after');
    const arrow = stage.querySelector('.arrowrow');

    clear(calc);
    if (r === 0) {
      beforeLabel.textContent = '';
      clear(before);
      arrow.textContent = '';
      afterLabel.textContent = blockIdx === 0 ? t('cp.initial0') : t('cp.initialN', { n: blockIdx });
      regs(after, blk.hIn);
      calc.append(h('p', { class: 'muted' }, t('cp.hint')));
      return;
    }
    const round = blk.rounds[r - 1];
    beforeLabel.textContent = t('cp.before', { r, t: round.t });
    afterLabel.textContent = t('cp.after', { r });
    arrow.textContent = t('cp.arrow');
    regs(before, round.before);
    regs(after, round.after, { origins: ORIGIN });

    const line = (label, value, cls = '') => h('tr', { class: cls }, h('td', {}, label), h('td', {}, h('code', {}, hex32(value))));
    const hh = round.before[7];
    calc.append(
      h(
        'div',
        { class: 'calcbox' },
        h('h4', {}, 'T1 = h + Σ1(e) + Ch(e,f,g) + K[t] + W[t]'),
        h('table', { class: 'calc' }, h('tbody', {},
          line('h', hh),
          line('Σ1(e)', round.S1),
          line('Ch(e,f,g)', round.ch),
          line(`K[${round.t}]`, round.K),
          line(`W[${round.t}]`, round.W),
          line(t('ui.sumT1'), round.T1, 'total'),
        )),
      ),
      h(
        'div',
        { class: 'calcbox' },
        h('h4', {}, 'T2 = Σ0(a) + Maj(a,b,c)'),
        h('table', { class: 'calc' }, h('tbody', {},
          line('Σ0(a)', round.S0),
          line('Maj(a,b,c)', round.maj),
          line(t('ui.sumT2'), round.T2, 'total'),
        )),
        h('h4', {}, t('cp.newvals')),
        h('table', { class: 'calc' }, h('tbody', {},
          line('a = T1 + T2', round.after[0], 'total'),
          line('e = d + T1', round.after[4], 'total'),
        )),
      ),
    );
  }

  store.subscribe(render);
}

function constants() {
  const idx = h('input', { type: 'range', min: 0, max: 63, value: 0, 'aria-label': t('cp.const.aria') });
  const out = h('div', { class: 'constout' });
  const draw = () => {
    const i = Number(idx.value);
    const p = PRIMES[i];
    const cbrt = Math.cbrt(p);
    out.replaceChildren(
      h('p', {}, rich(t('cp.const.l1'), { i, n: i + 1, p, c: cbrt.toFixed(12) })),
      h('p', {}, rich(t('cp.const.l2'), { f: '0.' + cbrt.toFixed(12).split('.')[1], k: '0x' + hex32(K[i]) })),
    );
  };
  idx.addEventListener('input', draw);
  draw();
  return h(
    'details',
    { class: 'bitsdetail' },
    h('summary', {}, t('cp.const.summary')),
    h('p', { class: 'muted small' }, t('cp.const.note')),
    idx,
    out,
  );
}
