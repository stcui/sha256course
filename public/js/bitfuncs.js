// Describes each SHA-256 bitwise function as a list of bit rows,
// so the same visualisation can be reused in several lessons.
import { rotr, shr, ch, maj, Sigma0, Sigma1, sigma0, sigma1 } from './sha256.js';
import { t, tn } from './i18n.js';

const bitOf = (v, i) => (v >>> (31 - i)) & 1;

// `label` is looked up at render time via t(`tk.fn.${name}`).
export const FUNCTIONS = {
  rotr: { uses: ['x'], param: { name: 'n', min: 1, max: 31, value: 7 } },
  shr: { uses: ['x'], param: { name: 'n', min: 1, max: 31, value: 3 } },
  ch: { uses: ['x', 'y', 'z'] },
  maj: { uses: ['x', 'y', 'z'] },
  Sigma0: { uses: ['x'] },
  Sigma1: { uses: ['x'] },
  sigma0: { uses: ['x'] },
  sigma1: { uses: ['x'] },
};

function rotatedRow(x, n, label) {
  return {
    label,
    value: rotr(x, n),
    mark: (i) => (i < n ? 'wrap' : ''),
  };
}

/**
 * @returns {{formula: string, note: string, rows: Array<{label, value, kind?, input?, mark?}>}}
 */
export function describe(fn, { x, y = 0, z = 0, n = 7 }) {
  const xRow = (extra = {}) => ({ label: 'x', value: x, kind: 'in', input: 'x', ...extra });
  switch (fn) {
    case 'rotr':
      return {
        formula: tn('bf.rotr', n),
        note: t('bf.rotr.note'),
        rows: [
          xRow({ mark: (i) => (i >= 32 - n ? 'wrap' : '') }),
          { ...rotatedRow(x, n, `ROTR${n}(x)`), kind: 'out' },
        ],
      };
    case 'shr':
      return {
        formula: t('bf.shr.formula', { n }),
        note: t('bf.shr.note'),
        rows: [
          xRow({ mark: (i) => (i >= 32 - n ? 'lost' : '') }),
          { label: `SHR${n}(x)`, value: shr(x, n), kind: 'out', mark: (i) => (i < n ? 'zero' : '') },
        ],
      };
    case 'ch':
      return {
        formula: t('bf.ch.formula'),
        note: t('bf.ch.note'),
        rows: [
          xRow(),
          { label: 'y', value: y, kind: 'in', input: 'y', mark: (i) => (bitOf(x, i) ? 'pick' : 'dim') },
          { label: 'z', value: z, kind: 'in', input: 'z', mark: (i) => (bitOf(x, i) ? 'dim' : 'pick') },
          { label: 'Ch', value: ch(x, y, z), kind: 'out', mark: (i) => (bitOf(x, i) ? 'src-y' : 'src-z') },
        ],
      };
    case 'maj': {
      const out = maj(x, y, z);
      const pick = (v) => (i) => (bitOf(v, i) === bitOf(out, i) ? 'pick' : 'dim');
      return {
        formula: t('bf.maj.formula'),
        note: t('bf.maj.note'),
        rows: [
          xRow({ mark: pick(x) }),
          { label: 'y', value: y, kind: 'in', input: 'y', mark: pick(y) },
          { label: 'z', value: z, kind: 'in', input: 'z', mark: pick(z) },
          { label: 'Maj', value: out, kind: 'out' },
        ],
      };
    }
    case 'Sigma0':
    case 'Sigma1':
    case 'sigma0':
    case 'sigma1': {
      const spec = {
        Sigma0: { r: [2, 13, 22], s: null, name: 'Σ0' },
        Sigma1: { r: [6, 11, 25], s: null, name: 'Σ1' },
        sigma0: { r: [7, 18], s: 3, name: 'σ0' },
        sigma1: { r: [17, 19], s: 10, name: 'σ1' },
      }[fn];
      const impl = { Sigma0, Sigma1, sigma0, sigma1 }[fn];
      const rows = [xRow()];
      const parts = [];
      for (const r of spec.r) {
        rows.push({ ...rotatedRow(x, r, `ROTR${r}`), kind: 'mid' });
        parts.push(`ROTR${r}(x)`);
      }
      if (spec.s) {
        rows.push({ label: `SHR${spec.s}`, value: shr(x, spec.s), kind: 'mid', mark: (i) => (i < spec.s ? 'zero' : '') });
        parts.push(`SHR${spec.s}(x)`);
      }
      rows.push({ label: spec.name, value: impl(x), kind: 'out' });
      return {
        formula: `${spec.name}(x) = ${parts.join(' ⊕ ')}`,
        note: t('bf.sig.note'),
        rows,
      };
    }
    default:
      throw new Error(`unknown function ${fn}`);
  }
}
