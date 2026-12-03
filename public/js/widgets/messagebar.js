import { store } from '../store.js';
import { toHex } from '../sha256.js';
import { t, tn } from '../i18n.js';

export function mount(root) {
  const input = root.querySelector('#msg');
  const digest = root.querySelector('#digest');
  const badge = root.querySelector('#verify');
  const count = root.querySelector('#bytecount');
  let token = 0;

  input.addEventListener('input', () => store.set(input.value));

  // Page-level listener: survives language changes (widgets are re-mounted, this is not).
  store.subscribe(
    (s) => {
      if (input.value !== s.message) input.value = s.message;
      digest.textContent = s.trace.hex;
      count.textContent = tn('unit.byte', s.bytes.length);
      verify(s);
    },
    { persistent: true },
  );

  // Cross-check our teaching implementation against the browser's native SHA-256.
  async function verify(s) {
    const mine = ++token;
    if (!globalThis.crypto?.subtle) {
      badge.hidden = true;
      return;
    }
    const native = toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', s.bytes)));
    if (mine !== token) return;
    const ok = native === s.trace.hex;
    badge.hidden = false;
    badge.className = `badge ${ok ? 'ok' : 'bad'}`;
    badge.textContent = t(ok ? 'badge.ok' : 'badge.bad');
    badge.title = t(ok ? 'badge.okTitle' : 'badge.badTitle');
  }

  store.set(input.value || 'hello world');
}
