// Sends an empty web push at each person's chosen time. The phone writes the message itself, so
// nothing about anyone's journal passes through here. No dependencies.
// STILL_PAGE_PUSH holds one reminder code per line, copied from the app.
import { createPrivateKey, sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const WINDOW = 120; // minutes ahead that a run is willing to wait
const b64 = (x) => Buffer.from(x).toString('base64url');

export function parseCode(line) {
  const c = JSON.parse(Buffer.from(line.trim(), 'base64url').toString());
  if (c.v !== 1 || new URL(c.endpoint).protocol !== 'https:' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time) || !c.jwk?.d || !c.key) throw new Error('bad code');
  localTime(new Date(), c.tz); // throws on an unknown time zone
  return c;
}
export const localTime = (date, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);

// Minutes until the next reminder. The current minute counts as gone: an earlier run handled it.
export function minutesUntil(c, now) {
  const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return (m(c.time) - m(localTime(now, c.tz)) + 1440) % 1440 || 1440;
}

export function request(c, now = Date.now()) {
  const head = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64(JSON.stringify({ aud: new URL(c.endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://mattdanese.github.io/MattDanese/still-page/' }));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: createPrivateKey({ key: c.jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return {
    method: 'POST',
    // Kept for three hours if the phone is off, then dropped.
    headers: { Authorization: `vapid t=${head}.${body}.${b64(sig)}, k=${c.key}`, TTL: '10800', Urgency: 'high', 'Content-Length': '0' },
  };
}

async function send(c, i) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(c.endpoint, request(c));
      if (res.ok) return void console.log(`Reminder ${i + 1}: sent.`);
      const why = (await res.text()).slice(0, 200);
      if (res.status < 500 || attempt === 3) {
        process.exitCode = 1;
        return void console.error(`Reminder ${i + 1}: refused (${res.status}). ${[404, 410].includes(res.status) ? 'This phone is no longer registered. Copy a new code from the app.' : why}`);
      }
    } catch (e) {
      if (attempt === 3) { process.exitCode = 1; return void console.error(`Reminder ${i + 1}: ${e.cause?.code || e.message}`); }
    }
    await new Promise((ok) => setTimeout(ok, 5000));
  }
}

async function main() {
  const lines = (process.env.STILL_PAGE_PUSH || '').split(/\s+/).filter(Boolean);
  if (!lines.length) return console.log('STILL_PAGE_PUSH is not set, so there is nobody to remind yet.');
  const people = lines.flatMap((l, i) => {
    try { return [{ ...parseCode(l), i }]; } catch { process.exitCode = 1; console.error(`Reminder ${i + 1}: this code is incomplete. Copy it from the app again.`); return []; }
  });
  if (process.env.SEND_NOW) return void (await Promise.all(people.map((c) => send(c, c.i))));

  let due = people.filter((c) => minutesUntil(c, new Date()) <= WINDOW);
  if (!due.length) return console.log('No reminder in the next two hours.');
  console.log(`Waiting to send ${due.length}.`);
  while (due.length) {
    await new Promise((ok) => setTimeout(ok, 10000));
    const ready = due.filter((c) => localTime(new Date(), c.tz) === c.time);
    due = due.filter((c) => !ready.includes(c));
    await Promise.all(ready.map((c) => send(c, c.i)));
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
