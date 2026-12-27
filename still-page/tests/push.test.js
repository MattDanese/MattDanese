import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { minutesUntil, parseCode, request } from '../push/send.js';

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const c = { v: 1, endpoint: 'https://web.push.apple.com/abc', key: 'pub', jwk: privateKey.export({ format: 'jwk' }), time: '07:00', tz: 'America/New_York' };
const enc = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');

test('reads a code and refuses broken ones', () => {
  assert.equal(parseCode(enc(c)).time, '07:00');
  for (const bad of [{ time: '7am' }, { tz: 'Mars/Base' }, { endpoint: 'http://x.com' }, { jwk: {} }, { v: 2 }]) assert.throws(() => parseCode(enc({ ...c, ...bad })));
});
test('counts minutes in the person\'s own time zone, in winter and summer', () => {
  assert.equal(minutesUntil(c, new Date('2026-12-28T11:17:00Z')), 43);
  assert.equal(minutesUntil(c, new Date('2026-07-01T10:17:00Z')), 43);
  assert.equal(minutesUntil(c, new Date('2026-12-28T12:00:20Z')), 1440); // just sent
  assert.equal(minutesUntil({ ...c, time: '00:10' }, new Date('2026-12-28T04:50:00Z')), 20);
});
test('signs a request the push service can verify', () => {
  const r = request(c, 1e12), [, h, b, s] = r.headers.Authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=pub$/);
  assert.ok(verify('sha256', Buffer.from(`${h}.${b}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  const claims = JSON.parse(Buffer.from(b, 'base64url'));
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.ok(claims.exp - 1e9 <= 86400);
});
