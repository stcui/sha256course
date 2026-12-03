import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { sha256, sha256Trace, toHex, K, H0, padMessage } from '../public/js/sha256.js';

const ref = (bytes) => createHash('sha256').update(bytes).digest('hex');

test('derived constants match FIPS 180-4', () => {
  assert.equal(H0[0], 0x6a09e667);
  assert.equal(H0[7], 0x5be0cd19);
  assert.equal(K[0], 0x428a2f98);
  assert.equal(K[1], 0x71374491);
  assert.equal(K[63], 0xc67178f2);
});

test('known vectors', () => {
  const enc = new TextEncoder();
  assert.equal(toHex(sha256(enc.encode(''))), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(toHex(sha256(enc.encode('abc'))), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('matches node:crypto for every length 0..300', () => {
  for (let n = 0; n <= 300; n++) {
    const bytes = randomBytes(n);
    assert.equal(toHex(sha256(bytes)), ref(bytes), `length ${n}`);
    assert.equal(sha256Trace(bytes).hex, ref(bytes), `trace length ${n}`);
  }
});

test('padding rules', () => {
  assert.equal(padMessage(new Uint8Array(55)).length, 64);
  assert.equal(padMessage(new Uint8Array(56)).length, 128);
  assert.equal(padMessage(new Uint8Array(64)).length, 128);
  const p = padMessage(new TextEncoder().encode('abc'));
  assert.equal(p[3], 0x80);
  assert.equal(p[63], 24); // length in bits
});
