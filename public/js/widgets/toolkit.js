import { h, clear, bitRow, slider } from '../ui.js';
import { hex32 } from '../sha256.js';
import { FUNCTIONS, describe } from '../bitfuncs.js';
import { t } from '../i18n.js';

export function mount(root) {
  const state = { fn: 'Sigma0', x: 0x6a09e667, y: 0x510e527f, z: 0x9b05688c, n: 7 };

  const select = h(
    'select',
    { 'aria-label': t('tk.fn') },
    Object.keys(FUNCTIONS).map((k) => h('option', { value: k }, t(`tk.fn.${k}`))),
  );
  select.value = state.fn;

  const hexInputs = {};
  const inputWrap = h('div', { class: 'row inputs' });
  for (const name of ['x', 'y', 'z']) {
    const input = h('input', { class: 'hexin', type: 'text', maxlength: 8, spellcheck: 'false', 'aria-label': t('tk.hexin', { name }) });
    input.addEventListener('input', () => {
      const v = input.value.replace(/[^0-9a-f]/gi, '').slice(0, 8);
      state[name] = parseInt(v || '0', 16) >>> 0;
      renderRows();
    });
    hexInputs[name] = input;
    inputWrap.append(h('label', { class: 'field', 'data-for': name }, h('span', {}, name + ' = 0x'), input));
  }
  const random = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
    for (const k of ['x', 'y', 'z']) state[k] = (Math.random() * 2 ** 32) >>> 0;
    renderRows();
  } }, t('tk.random'));

  const paramWrap = h('div', { class: 'row param' });
  const formula = h('p', { class: 'formula' });
  const rowsBox = h('div', { class: 'bitrows' });
  const note = h('p', { class: 'muted small' });

  select.addEventListener('change', () => {
    state.fn = select.value;
    const p = FUNCTIONS[state.fn].param;
    if (p) state.n = p.value;
    renderParam();
    renderRows();
  });

  root.append(h('div', { class: 'row' }, select, random), paramWrap, inputWrap, formula, rowsBox, note);

  function renderParam() {
    clear(paramWrap);
    const p = FUNCTIONS[state.fn].param;
    if (!p) return;
    const out = h('strong', { class: 'accent' }, String(state.n));
    paramWrap.append(
      h('span', { class: 'muted' }, 'n ='),
      slider({ min: p.min, max: p.max, value: state.n, label: 'n', onInput: (v) => { state.n = v; out.textContent = v; renderRows(); } }),
      out,
    );
  }

  function flip(name, i) {
    state[name] = (state[name] ^ (1 << (31 - i))) >>> 0;
    renderRows();
  }

  function renderRows() {
    const spec = FUNCTIONS[state.fn];
    for (const name of ['x', 'y', 'z']) {
      hexInputs[name].value = hex32(state[name]);
      inputWrap.querySelector(`[data-for="${name}"]`).hidden = !spec.uses.includes(name);
    }
    const d = describe(state.fn, state);
    formula.textContent = d.formula;
    note.textContent = d.note;
    clear(rowsBox);
    for (const r of d.rows) {
      rowsBox.append(
        h(
          'div',
          { class: `brow ${r.kind || ''}` },
          h('span', { class: 'rl' }, r.label),
          bitRow(r.value, { mark: r.mark, onFlip: r.input ? (i) => flip(r.input, i) : null }),
          h('code', { class: 'rh' }, '0x' + hex32(r.value)),
        ),
      );
    }
  }

  renderParam();
  renderRows();
}
