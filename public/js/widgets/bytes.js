import { h, clear } from '../ui.js';
import { hex8 } from '../sha256.js';
import { t, tn, rich } from '../i18n.js';

const enc = new TextEncoder();
const MAX_CHARS = 16;

function describeChar(ch) {
  if (ch === ' ') return '␠';
  if (ch === '\n') return '↵';
  if (ch === '\t') return '⇥';
  return ch;
}

export function mount(root, store) {
  const cards = h('div', { class: 'charcards' });
  const summary = h('p', { class: 'stat' });
  root.append(cards, summary);

  store.subscribe((s) => {
    clear(cards);
    const chars = Array.from(s.message);
    if (!chars.length) {
      cards.append(h('p', { class: 'muted' }, t('by.empty')));
    }
    chars.slice(0, MAX_CHARS).forEach((ch) => {
      const bytes = enc.encode(ch);
      cards.append(
        h(
          'div',
          { class: `charcard${bytes.length > 1 ? ' multi' : ''}` },
          h('div', { class: 'glyph' }, describeChar(ch)),
          h('div', { class: 'cp' }, `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`),
          h(
            'div',
            { class: 'bytelist' },
            [...bytes].map((b) =>
              h('div', { class: 'bytechip' }, h('span', { class: 'hx' }, '0x' + hex8(b)), h('span', { class: 'bn' }, b.toString(2).padStart(8, '0'))),
            ),
          ),
        ),
      );
    });
    if (chars.length > MAX_CHARS) cards.append(h('div', { class: 'charcard more' }, t('by.more', { n: chars.length - MAX_CHARS })));

    const multi = chars.filter((c) => enc.encode(c).length > 1).length;
    summary.replaceChildren(
      ...rich(t('by.summary'), {
        chars: tn('unit.char', chars.length),
        bytes: tn('unit.byte', s.bytes.length),
        bits: tn('unit.bit', s.bytes.length * 8),
      }),
      multi ? tn('by.multi', multi) : t('by.try'),
    );
  });
}
