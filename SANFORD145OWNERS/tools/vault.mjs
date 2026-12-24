#!/usr/bin/env node
// Encrypts / decrypts the report data so it can live in a public repo.
//   PORTAL_PASSCODE='...' node tools/vault.mjs unpack   -> js/vault.js  to  report.json (gitignored)
//   PORTAL_PASSCODE='...' node tools/vault.mjs pack     -> report.json  to  js/vault.js
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as c } from 'node:crypto';
const root = new URL('..', import.meta.url);
const vaultPath = new URL('js/vault.js', root), jsonPath = new URL('report.json', root);
const pass = process.env.PORTAL_PASSCODE, mode = process.argv[2];
if (!pass || !['pack', 'unpack'].includes(mode)) {
  console.error("Usage: PORTAL_PASSCODE='...' node tools/vault.mjs pack|unpack"); process.exit(1);
}
const b64 = b => Buffer.from(b).toString('base64'), raw = s => Buffer.from(s, 'base64');
async function key(salt, iterations) {
  const base = await c.subtle.importKey('raw', new TextEncoder().encode(pass.trim()), 'PBKDF2', false, ['deriveKey']);
  return c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
if (mode === 'pack') {
  if (pass.trim().length < 16) { console.error('Use a passcode of at least 16 characters: the encrypted file is public.'); process.exit(1); }
  const text = JSON.stringify(JSON.parse(readFileSync(jsonPath, 'utf8')));
  const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12)), iterations = 600000;
  const data = await c.subtle.encrypt({ name: 'AES-GCM', iv }, await key(salt, iterations), new TextEncoder().encode(text));
  writeFileSync(vaultPath, `window.VAULT=${JSON.stringify({ v: 1, iterations, salt: b64(salt), iv: b64(iv), data: b64(data) })};\n`);
  console.log('Wrote js/vault.js');
} else {
  const v = JSON.parse(readFileSync(vaultPath, 'utf8').replace(/^window\.VAULT=/, '').replace(/;\s*$/, ''));
  try {
    const out = await c.subtle.decrypt({ name: 'AES-GCM', iv: raw(v.iv) }, await key(raw(v.salt), v.iterations), raw(v.data));
    writeFileSync(jsonPath, JSON.stringify(JSON.parse(Buffer.from(out).toString('utf8')), null, 1) + '\n');
    console.log('Wrote report.json (gitignored: do not commit it)');
  } catch { console.error('Wrong passcode, or the vault file is damaged.'); process.exit(1); }
}
