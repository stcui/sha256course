// A from-scratch SHA-256 (FIPS 180-4) written for teaching.
// It exposes every intermediate value so the UI can show what really happens.

// ---------------------------------------------------------------------------
// 32-bit building blocks
// ---------------------------------------------------------------------------
export const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
export const shr = (x, n) => x >>> n;
export const ch = (x, y, z) => ((x & y) ^ (~x & z)) >>> 0;
export const maj = (x, y, z) => ((x & y) ^ (x & z) ^ (y & z)) >>> 0;
export const Sigma0 = (x) => (rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)) >>> 0;
export const Sigma1 = (x) => (rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)) >>> 0;
export const sigma0 = (x) => (rotr(x, 7) ^ rotr(x, 18) ^ shr(x, 3)) >>> 0;
export const sigma1 = (x) => (rotr(x, 17) ^ rotr(x, 19) ^ shr(x, 10)) >>> 0;
export const add32 = (...xs) => xs.reduce((a, b) => (a + b) >>> 0, 0);

export function popcount(x) {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

// ---------------------------------------------------------------------------
// Constants: "nothing up my sleeve" numbers
//   H0[i] = first 32 bits of the fractional part of sqrt(prime_i), first 8 primes
//   K[t]  = first 32 bits of the fractional part of cbrt(prime_t), first 64 primes
// We derive them with exact BigInt arithmetic instead of hard-coding them.
// ---------------------------------------------------------------------------
function firstPrimes(n) {
  const out = [];
  for (let c = 2; out.length < n; c++) if (out.every((p) => c % p !== 0)) out.push(c);
  return out;
}

function iroot(n, k) {
  // floor(n^(1/k)) for BigInt n
  let x = BigInt(Math.floor(Math.pow(Number(n), 1 / k)));
  const pow = (v) => v ** BigInt(k);
  while (pow(x) > n) x--;
  while (pow(x + 1n) <= n) x++;
  return x;
}

export const PRIMES = firstPrimes(64);
const MASK32 = 0xffffffffn;
// frac(sqrt(p)) * 2^32  ==  isqrt(p * 2^64) mod 2^32
export const H0 = PRIMES.slice(0, 8).map((p) => Number(iroot(BigInt(p) << 64n, 2) & MASK32));
// frac(cbrt(p)) * 2^32  ==  icbrt(p * 2^96) mod 2^32
export const K = PRIMES.map((p) => Number(iroot(BigInt(p) << 96n, 3) & MASK32));

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
export const hex32 = (x) => (x >>> 0).toString(16).padStart(8, '0');
export const hex8 = (x) => (x & 0xff).toString(16).padStart(2, '0');
export const toHex = (bytes) => Array.from(bytes, hex8).join('');

// ---------------------------------------------------------------------------
// Step 1: padding
// ---------------------------------------------------------------------------
export function padMessage(bytes) {
  const len = bytes.length;
  const total = Math.ceil((len + 9) / 64) * 64;
  const out = new Uint8Array(total);
  out.set(bytes);
  out[len] = 0x80;
  const view = new DataView(out.buffer);
  const bitLen = len * 8;
  view.setUint32(total - 8, Math.floor(bitLen / 2 ** 32));
  view.setUint32(total - 4, bitLen >>> 0);
  return out;
}

// ---------------------------------------------------------------------------
// Step 2: message schedule
// ---------------------------------------------------------------------------
export function blockWords(padded, offset) {
  const view = new DataView(padded.buffer, padded.byteOffset + offset, 64);
  const words = new Uint32Array(16);
  for (let i = 0; i < 16; i++) words[i] = view.getUint32(i * 4); // big-endian
  return words;
}

export function expandSchedule(words) {
  const W = new Uint32Array(64);
  W.set(words);
  for (let t = 16; t < 64; t++) {
    W[t] = (sigma1(W[t - 2]) + W[t - 7] + sigma0(W[t - 15]) + W[t - 16]) >>> 0;
  }
  return W;
}

// ---------------------------------------------------------------------------
// Step 3: compression (64 rounds) + feed-forward
// ---------------------------------------------------------------------------
export function compress(hIn, W, { trace = false } = {}) {
  let [a, b, c, d, e, f, g, h] = hIn;
  const rounds = trace ? [] : null;
  for (let t = 0; t < 64; t++) {
    const S1 = Sigma1(e);
    const C = ch(e, f, g);
    const S0 = Sigma0(a);
    const M = maj(a, b, c);
    const T1 = (h + S1 + C + K[t] + W[t]) >>> 0;
    const T2 = (S0 + M) >>> 0;
    const before = trace ? [a, b, c, d, e, f, g, h] : null;
    h = g;
    g = f;
    f = e;
    e = (d + T1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (T1 + T2) >>> 0;
    if (trace) {
      rounds.push({ t, before, after: [a, b, c, d, e, f, g, h], S1, ch: C, S0, maj: M, T1, T2, K: K[t], W: W[t] });
    }
  }
  const work = [a, b, c, d, e, f, g, h];
  const hOut = hIn.map((v, i) => (v + work[i]) >>> 0); // feed-forward
  return { rounds, work, hOut };
}

function wordsToBytes(words) {
  const out = new Uint8Array(words.length * 4);
  const view = new DataView(out.buffer);
  words.forEach((w, i) => view.setUint32(i * 4, w));
  return out;
}

// Scratch buffers so the fast path doesn't allocate per block.
const KT = Uint32Array.from(K);
const HS = new Uint32Array(8);
const WS = new Int32Array(64);

/**
 * Fast path: returns the 32-byte digest. Same algorithm as the traced version,
 * but with everything inlined (used by the proof-of-work demo, which hashes
 * hundreds of thousands of times).
 */
export function sha256(bytes) {
  const padded = padMessage(bytes);
  HS.set(H0);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      WS[i] = (padded[j] << 24) | (padded[j + 1] << 16) | (padded[j + 2] << 8) | padded[j + 3];
    }
    for (let t = 16; t < 64; t++) {
      const x = WS[t - 15];
      const y = WS[t - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      WS[t] = (s1 + WS[t - 7] + s0 + WS[t - 16]) | 0;
    }
    let a = HS[0] | 0, b = HS[1] | 0, c = HS[2] | 0, d = HS[3] | 0;
    let e = HS[4] | 0, f = HS[5] | 0, g = HS[6] | 0, h = HS[7] | 0;
    for (let t = 0; t < 64; t++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const T1 = (h + S1 + ((e & f) ^ (~e & g)) + KT[t] + WS[t]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const T2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + T1) | 0;
      d = c; c = b; b = a; a = (T1 + T2) | 0;
    }
    HS[0] += a; HS[1] += b; HS[2] += c; HS[3] += d;
    HS[4] += e; HS[5] += f; HS[6] += g; HS[7] += h;
  }
  return wordsToBytes(HS);
}

/** Teaching path: returns every intermediate value. */
export function sha256Trace(bytes) {
  const padded = padMessage(bytes);
  const blocks = [];
  let H = [...H0];
  for (let i = 0; i < padded.length; i += 64) {
    const words = blockWords(padded, i);
    const W = expandSchedule(words);
    const r = compress(H, W, { trace: true });
    blocks.push({ index: i / 64, words, W, hIn: H, rounds: r.rounds, work: r.work, hOut: r.hOut });
    H = r.hOut;
  }
  const digest = wordsToBytes(H);
  return { padded, blocks, digest, hex: toHex(digest) };
}
