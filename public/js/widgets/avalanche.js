import { h, clear, digestGrid } from '../ui.js';
import { sha256, popcount, toHex, hex8 } from '../sha256.js';
import { t, tn, rich } from '../i18n.js';

const MAX_BYTES = 24;

export function mount(root, store) {
  const flips = new Set(); // key = byteIndex * 8 + bitIndex (0 = most significant bit)
  let lastMessage = null;

  const byteBox = h('div', { class: 'bytegrid' });
  const result = h('div', { class: 'av-result' });
  const actions = h(
    'div',
    { class: 'row' },
    h('button', { class: 'btn', type: 'button', onclick: randomFlip }, t('av.random')),
    h('button', { class: 'btn ghost', type: 'button', onclick: () => { flips.clear(); render(store); } }, t('av.reset')),
  );
  root.append(h('p', { class: 'hint' }, t('av.hint')), byteBox, actions, result);

  function shownBytes(s) {
    return Math.min(s.bytes.length, MAX_BYTES);
  }

  function randomFlip() {
    const n = shownBytes(store) * 8;
    if (!n) return;
    toggle(Math.floor(Math.random() * n));
  }

  function toggle(k) {
    flips.has(k) ? flips.delete(k) : flips.add(k);
    render(store);
  }

  function render(s) {
    if (s.message !== lastMessage) {
      lastMessage = s.message;
      flips.clear();
      if (s.bytes.length) flips.add(7); // flip the least-significant bit of the first byte
    }
    clear(byteBox);
    clear(result);
    if (!s.bytes.length) {
      byteBox.append(h('p', { class: 'muted' }, t('ui.typeSomething')));
      return;
    }

    const n = shownBytes(s);
    for (let i = 0; i < n; i++) {
      const cell = h('div', { class: 'bytecell' });
      const bits = h('div', { class: 'bytebits' });
      for (let b = 0; b < 8; b++) {
        const k = i * 8 + b;
        const orig = (s.bytes[i] >> (7 - b)) & 1;
        const val = flips.has(k) ? orig ^ 1 : orig;
        bits.append(
          h('button', { class: `bit b${val}${flips.has(k) ? ' flipped' : ''}`, type: 'button', title: t('av.bitTitle', { i, b: 7 - b }), onclick: () => toggle(k) }, String(val)),
        );
      }
      cell.append(bits, h('span', { class: 'bytehex' }, hex8(s.bytes[i])));
      byteBox.append(cell);
    }
    if (s.bytes.length > n) byteBox.append(h('p', { class: 'muted small' }, t('av.more', { n, total: s.bytes.length })));

    const modified = s.bytes.slice();
    flips.forEach((k) => (modified[k >> 3] ^= 0x80 >> (k & 7)));
    const a = s.trace.digest;
    const b = sha256(modified);
    const diff = a.map((v, i) => v ^ b[i]);
    const changed = diff.reduce((acc, v) => acc + popcount(v), 0);

    const hexA = s.trace.hex;
    const hexB = toHex(b);
    const hexLine = (hex, other) =>
      h('code', { class: 'hexline' }, [...hex].map((c, i) => h('span', { class: c !== other[i] ? 'diff' : '' }, c)));

    result.append(
      h(
        'div',
        { class: 'avgrids' },
        h('figure', {}, digestGrid(a), h('figcaption', {}, t('av.capOrig'))),
        h('figure', {}, digestGrid(b), h('figcaption', {}, flips.size ? t('av.capMod') : t('av.capSame'))),
        h('figure', {}, digestGrid(diff, { diff }), h('figcaption', {}, t('av.capDiff'))),
      ),
      h(
        'div',
        { class: 'digestpair' },
        h('div', {}, h('span', { class: 'lbl' }, t('av.orig')), hexLine(hexA, hexB)),
        h('div', {}, h('span', { class: 'lbl' }, t('av.mod')), hexLine(hexB, hexA)),
      ),
      h(
        'p',
        { class: 'stat' },
        flips.size
          ? rich(t('av.flipped'), { bits: tn('unit.inputbit', flips.size), c: changed, p: ((changed / 256) * 100).toFixed(1) })
          : t('av.none'),
      ),
    );
  }

  store.subscribe(render);
}
