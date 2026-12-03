// Shared "walkthrough message" used by lessons 1-8.
import { sha256Trace } from './sha256.js';

const enc = new TextEncoder();
const listeners = new Set();
const persistent = new WeakSet();

export const store = {
  message: '',
  bytes: new Uint8Array(),
  trace: null,
  set(message) {
    this.message = message;
    this.bytes = enc.encode(message);
    this.trace = sha256Trace(this.bytes);
    listeners.forEach((fn) => fn(this));
  },
  /**
   * Register a render function; it is called immediately and on every change.
   * Widgets are re-mounted when the language changes, so they are dropped by
   * `clear()`; pass `{ persistent: true }` for page-level listeners.
   */
  subscribe(fn, { persistent: keep = false } = {}) {
    listeners.add(fn);
    if (keep) persistent.add(fn);
    if (this.trace) fn(this);
  },
  /** Remove every non-persistent listener (used before re-mounting widgets). */
  clear() {
    for (const fn of [...listeners]) if (!persistent.has(fn)) listeners.delete(fn);
  },
};
