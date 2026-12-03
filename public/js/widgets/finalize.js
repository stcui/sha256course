import { h, clear, bitStrip } from '../ui.js';
import { hex32 } from '../sha256.js';
import { t } from '../i18n.js';

const NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function mount(root, store) {
  let sel = null;
  const chain = h('div', { class: 'chain' });
  const table = h('div', { class: 'ffwrap' });
  root.append(
    h('p', { class: 'hint' }, t('fi.hint')),
    chain,
    table,
  );

  const node = (title, sub, final) =>
    h('div', { class: `cnode ${final ? 'final' : ''}` }, h('strong', {}, title), h('code', {}, sub || ''));

  function render(s) {
    const blocks = s.trace.blocks;
    if (sel === null || sel >= blocks.length) sel = blocks.length - 1;

    clear(chain);
    chain.append(node('IV', 'H0…H7'));
    blocks.forEach((b, i) => {
      const last = i === blocks.length - 1;
      chain.append(
        h('span', { class: 'carrow' }, '→'),
        h(
          'button',
          { class: `cblock ${i === sel ? 'sel' : ''}`, type: 'button', onclick: () => { sel = i; render(store); } },
          h('strong', {}, t('fi.blockN', { i: i + 1 })),
          h('span', {}, t('fi.rounds')),
        ),
        h('span', { class: 'carrow' }, '→'),
        node(last ? t('fi.digest') : t('fi.state', { i: i + 1 }), hex32(b.hOut[0]) + '…', last),
      );
    });
    renderTable(blocks[sel]);
  }

  function renderTable(b) {
    clear(table);
    const rows = b.hIn.map((v, i) =>
      h(
        'tr',
        {},
        h('td', {}, `H${i}`),
        h('td', {}, h('code', {}, hex32(v))),
        h('td', {}, `+ ${NAMES[i]} =`),
        h('td', {}, h('code', {}, hex32(b.work[i]))),
        h('td', { class: 'sum' }, h('code', {}, hex32(b.hOut[i])), bitStrip(b.hOut[i])),
      ),
    );
    table.append(
      h('h4', {}, t('fi.title', { i: b.index + 1 })),
      h(
        'table',
        { class: 'calc ff' },
        h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, t('fi.th.in')), h('th', {}, ''), h('th', {}, t('fi.th.work')), h('th', {}, t('fi.th.out')))),
        h('tbody', {}, rows),
      ),
      h('p', { class: 'muted small' }, t('fi.note')),
    );
  }

  store.subscribe(render);
}
