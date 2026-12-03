import { h, clear } from '../ui.js';
import { hex8 } from '../sha256.js';
import { t, tn, rich } from '../i18n.js';

const FOX = 'The quick brown fox jumps over the lazy dog. '.repeat(3).slice(0, 130);

export function mount(root, store) {
  const presets = [
    { label: t('pad.preset.empty'), msg: '' },
    { label: '"abc"', msg: 'abc' },
    { label: '"hello world"', msg: 'hello world' },
    { label: t('pad.preset.n', { n: 55 }), msg: 'a'.repeat(55) },
    { label: t('pad.preset.n', { n: 56 }), msg: 'a'.repeat(56) },
    { label: t('pad.preset.n', { n: 64 }), msg: 'a'.repeat(64) },
    { label: t('pad.preset.n', { n: 130 }), msg: FOX },
  ];
  const chips = h(
    'div',
    { class: 'row chips' },
    h('span', { class: 'muted small' }, t('pad.try')),
    presets.map((p) => h('button', { class: 'chip', type: 'button', onclick: () => store.set(p.msg) }, p.label)),
  );
  const legend = h(
    'div',
    { class: 'legend' },
    h('span', {}, h('i', { class: 'sw msg' }), t('pad.legend.msg')),
    h('span', {}, h('i', { class: 'sw one' }), t('pad.legend.one')),
    h('span', {}, h('i', { class: 'sw zero' }), t('pad.legend.zero')),
    h('span', {}, h('i', { class: 'sw len' }), t('pad.legend.len')),
  );
  const info = h('p', { class: 'stat' });
  const blocks = h('div', { class: 'blocks' });
  const callout = h('div', { class: 'callout' });
  root.append(chips, info, legend, blocks, callout);

  store.subscribe((s) => {
    const len = s.bytes.length;
    const padded = s.trace.padded;
    const nBlocks = padded.length / 64;
    const zeros = padded.length - 8 - len - 1;
    info.replaceChildren(
      ...rich(t('pad.info'), {
        len: tn('unit.byte', len),
        bits: tn('unit.bit', len * 8),
        zeros: tn('unit.zerobyte', zeros),
        blocks: tn('unit.block', nBlocks),
        total: tn('unit.byte', padded.length),
      }),
    );

    clear(blocks);
    for (let b = 0; b < nBlocks; b++) {
      const grid = h('div', { class: 'bytes64' });
      for (let i = 0; i < 64; i++) {
        const idx = b * 64 + i;
        let kind = 'zero';
        let tip = t('pad.tip.zero');
        if (idx < len) {
          kind = 'msg';
          tip = t('pad.tip.msg', { i: idx });
        } else if (idx === len) {
          kind = 'one';
          tip = t('pad.tip.one');
        } else if (idx >= padded.length - 8) {
          kind = 'len';
          tip = t('pad.tip.len');
        }
        grid.append(h('span', { class: `bcell ${kind}${i % 4 === 3 ? ' wend' : ''}`, title: tip }, hex8(padded[idx])));
      }
      blocks.append(
        h(
          'div',
          { class: 'block' },
          h('div', { class: 'blocktitle' }, t('pad.blockTitle', { i: b + 1, n: nBlocks }), h('span', { class: 'muted' }, t('pad.blockSub'))),
          grid,
        ),
      );
    }

    const spill = len % 64 >= 56 || (len > 0 && len % 64 === 0);
    callout.replaceChildren(
      ...rich(t('pad.rule')),
      len === 0
        ? t('pad.rule.empty')
        : spill
          ? t('pad.rule.spill')
          : t('pad.rule.fit', { free: tn('unit.byte', nBlocks * 64 - 9 - len) }),
    );
  });
}
