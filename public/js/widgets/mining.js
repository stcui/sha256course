import { h } from '../ui.js';
import { t, tn, fmt } from '../i18n.js';
import { sha256, toHex } from '../sha256.js';

const enc = new TextEncoder();

function leadingZeroNibbles(d) {
  let n = 0;
  for (const b of d) {
    if (b === 0) n += 2;
    else {
      if (b < 16) n += 1;
      break;
    }
  }
  return n;
}

export function mount(root) {
  // A language switch re-mounts this widget; make sure an older run stops hashing.
  const generation = (root._generation = (root._generation || 0) + 1);
  let running = false;
  let stopFlag = false;

  const prefix = h('input', { class: 'textin', type: 'text', value: 'sha256-course:', maxlength: 60, spellcheck: 'false', 'aria-label': t('mn.dataAria') });
  const diff = h('select', { 'aria-label': t('mn.diffAria') }, [1, 2, 3, 4, 5].map((d) => h('option', { value: d, selected: d === 4 }, tn('mn.opt', d, { bits: d * 4 }))));
  const go = h('button', { class: 'btn primary', type: 'button', onclick: start }, t('mn.start'));
  const expected = h('span', { class: 'muted small' });
  const stats = h('div', { class: 'miningstats' });
  const live = h('code', { class: 'hexline live' }, '—');
  const best = h('div', { class: 'minebest' });

  root.append(
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, h('span', {}, t('mn.data')), prefix), h('label', { class: 'field' }, h('span', {}, t('mn.target')), diff), go),
    expected,
    stats,
    h('div', { class: 'livewrap' }, h('span', { class: 'lbl' }, t('mn.trying')), live),
    best,
  );

  const updateExpected = () => {
    const d = Number(diff.value);
    expected.textContent = tn('mn.expected', d, { p: fmt(16 ** d) });
  };
  diff.addEventListener('change', updateExpected);
  updateExpected();

  function hexWithZeros(hex, zeros) {
    return h('code', { class: 'hexline' }, h('span', { class: 'zeros' }, hex.slice(0, zeros)), hex.slice(zeros));
  }

  function showStats(attempts, t0, nonce) {
    const secs = Math.max((performance.now() - t0) / 1000, 0.001);
    stats.replaceChildren(
      stat(t('mn.attempts'), fmt(attempts)),
      stat(t('mn.rate'), fmt(Math.round(attempts / secs))),
      stat(t('mn.elapsed'), secs.toFixed(2) + ' s'),
      stat(t('mn.nonce'), fmt(nonce)),
    );
  }
  const stat = (k, v) => h('div', { class: 'stat-card' }, h('span', {}, k), h('strong', {}, v));

  function start() {
    if (running) {
      stopFlag = true;
      return;
    }
    running = true;
    stopFlag = false;
    go.textContent = t('mn.stop');
    best.replaceChildren();
    const base = prefix.value;
    const target = Number(diff.value);
    const t0 = performance.now();
    let nonce = 0;
    let bestZeros = -1;

    const finish = (label) => {
      running = false;
      go.textContent = t('mn.start');
      if (label) best.prepend(h('p', { class: 'stat' }, label));
    };

    const chunk = () => {
      if (root._generation !== generation) return;
      if (stopFlag) return finish(t('mn.stopped'));
      const end = performance.now() + 30;
      let last;
      while (performance.now() < end) {
        for (let i = 0; i < 256; i++) {
          const d = sha256(enc.encode(base + nonce));
          last = d;
          const z = leadingZeroNibbles(d);
          if (z > bestZeros) {
            bestZeros = z;
            const hex = toHex(d);
            best.replaceChildren(
              h('p', { class: 'muted small' }, z >= target ? '' : t('mn.best')),
              h('div', { class: 'minehit' }, h('span', { class: 'lbl' }, `${base}${nonce}`), hexWithZeros(hex, z)),
            );
            if (z >= target) {
              showStats(nonce + 1, t0, nonce);
              live.textContent = hex;
              const tries = nonce + 1;
              return finish(t('mn.found', { n: fmt(tries), e: fmt(16 ** target) }));
            }
          }
          nonce++;
        }
      }
      live.textContent = toHex(last);
      showStats(nonce, t0, nonce - 1);
      setTimeout(chunk, 0);
    };
    chunk();
  }
}
