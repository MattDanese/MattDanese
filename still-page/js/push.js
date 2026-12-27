// Push notifications for the daily reminder. The signing key is made on this phone.
import * as store from './store.js';

const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const supported = () => 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// 'off', 'on', or 'stale' when the time, time zone or phone registration no longer match the copied code.
export async function status(time) {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const p = await store.getKV('push');
  const sub = p && (await (await navigator.serviceWorker.ready).pushManager.getSubscription());
  if (!sub || Notification.permission !== 'granted') return 'off';
  return p.copied === stamp(sub, time) ? 'on' : 'stale';
}
const stamp = (sub, time) => [sub.endpoint, time, zone()].join('|');

// Call straight from a tap: iPhones only show the permission question then.
export async function turnOn() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are not allowed. You can change that in iPhone Settings → Notifications → Still Page.');
  const reg = await navigator.serviceWorker.ready;
  let p = await store.getKV('push');
  if (!p) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
    p = { key: b64url(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: { kty, crv, x, y, d }, copied: '' };
    await store.putKV('push', p);
  }
  if (!(await reg.pushManager.getSubscription())) await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(p.key) });
}
export async function code(time) {
  const p = await store.getKV('push'), sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  return b64url(new TextEncoder().encode(JSON.stringify({ v: 1, endpoint: sub.endpoint, key: p.key, jwk: p.jwk, time, tz: zone() })));
}
export async function markCopied(time) {
  const p = await store.getKV('push'), sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  await store.putKV('push', { ...p, copied: stamp(sub, time) });
}
export async function turnOff() {
  await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe();
  await store.putKV('push', null);
}
// Shows the reminder now, from the phone itself.
export const preview = async () => (await navigator.serviceWorker.ready).active.postMessage('preview');
