// Tiny DOM helpers shared by all widgets.

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}

export const clear = (el) => {
  el.replaceChildren();
  return el;
};

/** A row of 32 bit cells (MSB first). `mark(i, bit)` may return extra CSS classes. */
export function bitRow(value, { mark, onFlip, cls = '' } = {}) {
  const row = h('div', { class: `bitrow ${cls}` });
  for (let i = 0; i < 32; i++) {
    const bit = (value >>> (31 - i)) & 1;
    const extra = (mark && mark(i, bit)) || '';
    const cell = h(
      onFlip ? 'button' : 'span',
      {
        class: `bit b${bit} ${extra}${i % 8 === 7 && i < 31 ? ' gap' : ''}`,
        title: `bit ${31 - i}`,
        type: onFlip ? 'button' : null,
      },
      String(bit),
    );
    if (onFlip) cell.addEventListener('click', () => onFlip(i));
    row.append(cell);
  }
  return row;
}

/** Thin 32-pixel strip (no digits) for compact displays. */
export function bitStrip(value, cls = '') {
  const el = h('div', { class: `bitstrip ${cls}` });
  for (let i = 0; i < 32; i++) {
    el.append(h('i', { class: ((value >>> (31 - i)) & 1) ? 'on' : '' }));
  }
  return el;
}

/** 16x16 grid of the 256 digest bits. `diff` (Uint8Array) highlights bits. */
export function digestGrid(bytes, { diff } = {}) {
  const grid = h('div', { class: 'dgrid' });
  for (let i = 0; i < 256; i++) {
    const byte = bytes[i >> 3];
    const bit = (byte >> (7 - (i & 7))) & 1;
    const changed = diff ? (diff[i >> 3] >> (7 - (i & 7))) & 1 : 0;
    grid.append(h('i', { class: `${bit ? 'on' : ''} ${changed ? 'chg' : ''}` }));
  }
  return grid;
}

export function slider({ min, max, value, step = 1, onInput, label }) {
  const input = h('input', { type: 'range', min, max, value, step, 'aria-label': label });
  input.addEventListener('input', () => onInput(Number(input.value)));
  return input;
}


