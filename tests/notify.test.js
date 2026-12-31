// اختبار نظام التنبيهات والتفاعل: منطق الإشعارات + تشفير RFC 8291 (aes128gcm) + توقيع VAPID (ES256) + دالة notify.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeSettings, buildTasksNotification, timeWindowMatch, dueReminders, lineNudges,
} from '../js/logic.js';

// إعداد Deno مزيّف لاختبار supabase/functions/notify/index.ts جوه Node 24
const env = {
  SUPABASE_URL: 'https://fake.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'srv-secret',
  VAPID_PUBLIC_KEY: '',
  VAPID_PRIVATE_KEY: '',
  CRON_SECRET: 'cron-secret-123',
};
let handler = null;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (fn) => { handler = fn; } };

const mod = await import('../supabase/functions/notify/index.ts');
const { encryptWebPush, makeVapidAuth, localClock, b64UrlEncode, b64UrlDecode, buildDueForUser, sentFor } = mod;

// ---------- ١. منطق logic.js ----------
test('إعدادات التنبيهات: تطبيع القيم الافتراضية والسماح بإيقاف الصبح/الليل', () => {
  const def = normalizeSettings({});
  assert.equal(def.notify.tasksPin, false);
  assert.equal(def.notify.morning, '08:30');
  assert.equal(def.notify.evening, '22:00');
  assert.deepEqual([def.notify.line, def.notify.mid, def.notify.close], [true, true, true]);
  assert.ok(!('badge' in def.notify), 'رقم الأيقونة اتشال');
  assert.equal(def.notify.haptic, true);
  assert.equal(def.notify.tz, 'Africa/Cairo');

  const custom = normalizeSettings({ notify: { tasksPin: true, morning: '', evening: '23:15', badge: false, haptic: false, tz: 'Asia/Riyadh' } });
  assert.equal(custom.notify.tasksPin, true);
  assert.equal(custom.notify.morning, '');
  assert.equal(custom.notify.evening, '23:15');
  assert.deepEqual([custom.notify.line, custom.notify.mid, custom.notify.close], [false, true, true], 'اللي قافل ملخص الصبح مايتفاجئش بتنبيه جديد');
  assert.equal(custom.notify.haptic, false);
  assert.equal(custom.notify.tz, 'Asia/Riyadh');
});

test('إشعار قائمة مهام النهارده: يرتّب المهم الأول ويتجاهل المخلّص والجاي ويقفل لما يفضى', () => {
  const today = '2026-11-25';
  assert.equal(buildTasksNotification([], today), null);
  const tasks = [
    { id: '1', t: 'مهمة عادية', due: today, done: false, at: 10 },
    { id: '2', t: 'مهمة مهمة', due: today, pri: true, done: false, at: 20 },
    { id: '3', t: 'خلصت خلاص', due: today, done: true, at: 5 },
    { id: '4', t: 'لبكرة', due: '2026-11-26', done: false, at: 1 },
    { id: '5', t: 'متأخرة', due: '2026-11-24', done: false, at: 15 },
    { id: '6', t: 'رابعة', due: today, done: false, at: 30 },
    { id: '7', t: 'خامسة', due: today, done: false, at: 40 },
    { id: '8', t: 'سادسة', due: today, done: false, at: 50 },
  ];
  const n = buildTasksNotification(tasks, today);
  assert.equal(n.count, 6);
  assert.equal(n.firstId, '2');
  assert.match(n.body, /^⚑ مهمة مهمة/);
  assert.match(n.body, /\+١ مهام تانية/);
  assert.equal(n.actions[0].action, 'done-task');
});

test('نافذة الوقت timeWindowMatch بتحسب الدقايق صح حتى عند نص الليل', () => {
  assert.equal(timeWindowMatch('07:30', '07:30', 15), true);
  assert.equal(timeWindowMatch('07:30', '07:44', 15), true);
  assert.equal(timeWindowMatch('07:30', '07:45', 15), false);
  assert.equal(timeWindowMatch('07:30', '07:29', 15), false);
  assert.equal(timeWindowMatch('23:55', '00:05', 15), true);
  assert.equal(timeWindowMatch('23:55', '00:15', 15), false);
});

test('dueReminders: يبعت بس للعادات اللي لسه ماتسجلتش، وماتتكررش، و«لأ» إجابة', () => {
  const settings = normalizeSettings({
    habits: [
      { k: 'azkm', n: 'أذكار الصبح', g: 'deen', on: true, rem: '07:30' },
      { k: 'wird', n: 'الورد', g: 'deen', on: true, rem: '07:35' },
      { k: 'ex', n: 'تمارين', g: 'health', on: true, rem: '18:00' },
    ],
  });
  const at = (day, sent = new Set()) => dueReminders({ settings, day, today: '2026-11-25', nowHHMM: '07:40', sent });
  const r1 = at({ azkm: 2 });
  assert.deepEqual(r1.map((x) => x.key), ['habit:wird']);
  assert.equal(r1[0].payload.actions[0].action, 'done-habit');
  assert.equal(at({ azkm: 2 }, new Set(['habit:wird'])).length, 0);
  assert.equal(at({ azkm: 2, wird: -1 }).length, 0);
});

// ---------- تنبيهات السطر ----------
const D = '2026-12-25';
const goals = [{ id: 'p1', t: 'الكورس', steps: [{ id: 'a9', t: 'فيديو ٩', done: true }, { id: 'a10', t: 'فيديو ١٠' }, { id: 'a11', t: 'فيديو ١١' }] }];
const prev = { nextp: 'فيديو ١٠', npGid: 'p1', npSid: 'a10', npWhen: 'wake' };
const HOUR = 36e5;
const T0 = Date.parse('2026-12-25T00:00:00Z');
/** لحظة في اليوم: hhmm، وآخر كتابة من quiet دقيقة. */
const nudge = (hhmm, day, more = {}) => {
  const [h, m] = hhmm.split(':').map(Number);
  const nowMs = T0 + (h < 4 ? 24 + h : h) * HOUR + m * 6e4;
  const { quiet = 600, ...rest } = more;
  return lineNudges({ day, prev, goals, today: D, hhmm, nowMs, touched: nowMs - quiet * 6e4, ...rest })[0] || null;
};
/** بيمشي على اليوم كله كل ٥ دقايق زي pg_cron، وبيرجّع اللي اتبعت. */
const wholeDay = (day, more = {}) => {
  const sent = new Set();
  const out = [];
  for (let m = 4 * 60; m < 28 * 60; m += 5) {
    const hhmm = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const n = nudge(hhmm, day, { ...more, sent });
    if (n) { sent.add(n.key); out.push(`${n.key} ${hhmm}`); }
  }
  return out;
};

test('السطر: بعد الصحيان بـ ٤٠ دقيقة، ومش وإنت بتستخدم الورقة، ولا بعد ما بدأت أو خلصت', () => {
  const day = { wake: '08:00' };
  assert.equal(nudge('08:35', day), null);
  const n = nudge('08:40', day);
  assert.equal(n.key, 'line');
  assert.equal(n.payload.title, 'فيديو ١٠');
  assert.match(n.payload.body, /اخترته امبارح/);
  assert.equal(nudge('08:40', day, { quiet: 5 }), null, 'لسه كاتب في الورقة من ٥ دقايق');
  assert.equal(nudge('09:20', day, { quiet: 41 }).key, 'line', 'سجّل النوم متأخر: ٤٠ دقيقة من آخر كتابة');
  assert.equal(nudge('08:45', { ...day, npDone: '1' }), null);
  assert.equal(nudge('08:45', { ...day, run: { at: 1, end: 2, t: 'x' } }), null, 'بدأ وقال مالحقتش: مفيش زن');
  assert.equal(nudge('08:45', { ...day, ln: { t: 'فيديو ١٠', part: 1 } }), null);
  assert.equal(nudge('08:45', day, { sent: new Set(['line']) }), null);
  assert.equal(nudge('08:45', day, { notify: { line: false } }), null);
});

test('السطر: من غير اختيار امبارح، أو خطوته خلصت خلاص، مابيخمّنش اسم', () => {
  assert.equal(nudge('08:45', { wake: '08:00' }, { prev: {} }).payload.title, 'سطر النهارده');
  assert.equal(nudge('08:45', { wake: '08:00' }, { prev: { ...prev, nextp: 'فيديو ٩', npSid: 'a9' } }).payload.title, 'سطر النهارده');
  assert.equal(nudge('08:45', { wake: '08:00', ln: { t: 'فيديو ١١', g: 'p1', s: 'a11', sw: 1 } }).payload.title, 'فيديو ١١', 'بدّلته النهارده');
});

test('السطر: مفيش صحيان لحد ٢:٣٠ الضهر = سؤال واحد عن النوم', () => {
  assert.equal(nudge('14:25', {}), null);
  assert.equal(nudge('14:30', {}).payload.title, 'نسجّل النوم؟');
  assert.equal(nudge('15:35', {}), null);
  assert.deepEqual(wholeDay({}), ['line 14:30'], 'يوم فاضي خالص: تنبيه واحد، ومن غير قفلة');
});

test('السطر: مربوط بالشغل أو بأول مشوار بيستنى تسجيله، ولو ماتسجلش مفيش تنبيه', () => {
  const work = { ...prev, npWhen: 'work' };
  const out = { ...prev, npWhen: 'out' };
  assert.equal(nudge('08:45', { wake: '08:00' }, { prev: work }), null);
  assert.equal(nudge('10:45', { wake: '08:00', hrs: { 10: { c: 'work' } } }, { prev: work, quiet: 40 }).payload.title, 'فيديو ١٠');
  assert.equal(nudge('10:45', { wake: '08:00', hrs: { 10: { c: 'work' } } }, { prev: out, quiet: 40 }), null);
  assert.equal(nudge('10:45', { wake: '08:00', hrs: { 9: { c: 'rest', b: { c: 'move' } } } }, { prev: out, quiet: 40 }).key, 'line');
});

test('النص: بدأت وعدّى الوقت بنص ساعة ← «خلصته» و«عملت حتة»', () => {
  const at = T0 + 13 * HOUR + 40 * 6e4;
  const day = { wake: '08:00', run: { at, t: 'فيديو ١٠', g: 'p1', s: 'a10' } };
  assert.equal(nudge('14:50', day, { quiet: 70 }), null);
  const n = nudge('14:55', day, { quiet: 75 });
  assert.equal(n.payload.title, 'بدأت فيديو ١٠ الساعة ١:٤٠ م');
  assert.deepEqual(n.payload.actions.map((a) => a.title), ['خلصته', 'عملت حتة']);
  assert.equal(n.payload.at, at);
  assert.equal(nudge('20:00', day), null, 'بعد ٦ ساعات خلاص');
});

test('النص: ٥ ساعات من غير تسجيل، بين الصحيان والقفلة بس', () => {
  const day = { wake: '08:00', npDone: '1', hrs: { 4: { c: 'sleep' }, 9: { c: 'work' }, 10: { c: 'work' } } };
  assert.equal(nudge('15:55', day, { quiet: 299 }), null);
  assert.equal(nudge('16:00', day, { quiet: 300 }).payload.title, 'كنت بتعمل إيه من ١١ ص؟');
  assert.equal(nudge('15:00', day), null, 'لسه ٤ ساعات');
  assert.equal(nudge('22:00', day, { quiet: 300 }).key, 'close');
});

test('القفلة: ١٤ ساعة بعد الصحيان بين ٩ و٢، وبالسطر الصح لبكرة', () => {
  const day = { wake: '08:00', npDone: '1', ln: { t: 'فيديو ١٠', g: 'p1', s: 'a10' } };
  const after = [{ ...goals[0], steps: goals[0].steps.map((s) => (s.id === 'a10' ? { ...s, done: true } : s)) }];
  assert.equal(nudge('21:55', day, { goals: after, sent: new Set(['mid']) }), null);
  const n = nudge('22:00', day, { goals: after });
  assert.equal(n.payload.title, 'بكرة: فيديو ١١');
  assert.equal(n.payload.actions[0].title, 'تمام، اقفل يومي');
  assert.equal(nudge('22:00', { wake: '08:00' }).payload.title, 'بكرة: فيديو ١٠', 'ماخلصش: هو نفسه لبكرة');
  assert.equal(nudge('22:00', { ...day, nextp: 'أكلم الدكتور' }).payload.title, 'بكرة: أكلم الدكتور');
  assert.equal(nudge('22:00', { ...day, closed: '1' }), null);
  assert.equal(nudge('22:05', day, { quiet: 3 }), null, 'بيستخدم الورقة دلوقتي');
  assert.equal(nudge('01:30', { wake: '11:30', mood: 3 }).key, 'close', 'صحي ١١:٣٠: القفلة ١:٣٠ بعد نص الليل');
  assert.equal(nudge('20:59', { wake: '06:00', mood: 3 }, { sent: new Set(['mid']) }), null);
  assert.equal(nudge('21:00', { wake: '06:00', mood: 3 }).key, 'close');
});

test('السطر: ٣ تنبيهات بالكتير في اليوم كله', () => {
  assert.deepEqual(wholeDay({ wake: '08:00' }), ['line 08:40', 'mid 13:00', 'close 22:00']);
  assert.deepEqual(wholeDay({ wake: '08:00', closed: '1' }), []);
  assert.deepEqual(wholeDay({ wake: '08:00' }, { notify: { line: false, mid: false, close: false } }), []);
});

// السيرفر عنده نسخة من الحساب (بتتلزق في Supabase لوحدها)، فلازم الاتنين يفضلوا حاجة واحدة
test('دالة notify على السيرفر: نفس نص تنبيهات السطر، ونفس نتيجة dueReminders', () => {
  const block = (p) => /\/\/ <line-nudges>[\s\S]*?\/\/ <\/line-nudges>/.exec(readFileSync(new URL(p, import.meta.url), 'utf8').replaceAll('\r', ''))[0];
  assert.equal(block('../supabase/functions/notify/index.ts'), block('../js/logic.js'));
  const habits = [
    { k: 'wird', n: 'الورد', g: 'deen', on: true, rem: '08:45' },
    { k: 'eng', n: 'إنجليزي', g: 'growth', on: false, rem: '08:45' },
    { k: 'ex', n: 'تمارين', g: 'health', on: true, rem: '22:00' },
  ];
  for (const notify of [{}, { morning: '', evening: '' }, { mid: false }]) {
    const settings = normalizeSettings({ habits, notify });
    for (const raw of [settings, { habits, notify }]) {
      for (const day of [{}, { wake: '08:00' }, { wake: '08:00', wird: -1, ex: 2 }]) {
        for (const hhmm of ['08:45', '14:35', '16:00', '22:05', '01:00']) {
          for (const sent of [new Set(), new Set(['habit:wird', 'line'])]) {
            const x = { day, prev, goals, today: D, nowMs: T0 + 9e7, touched: 0, sent };
            assert.deepEqual(buildDueForUser({ ...x, settings: raw, hhmm }), dueReminders({ ...x, settings, nowHHMM: hhmm }), `${hhmm} ${JSON.stringify([day, notify])}`);
          }
        }
      }
    }
  }
});

// ---------- ٢. تشفير RFC 8291 وتوقيع VAPID ----------
test('دالة notify على السيرفر: ميعاد آخر اليوم المنطقي زي التطبيق، وكل جهاز بحسابه', () => {
  const settings = normalizeSettings({ dayStart: 4, habits: [{ k: 'wird', n: 'الورد', on: true, rem: '03:55' }], notify: { line: false, mid: false, close: false } });
  const n = (hhmm) => buildDueForUser({ settings, day: {}, today: D, hhmm, sent: new Set() }).length;
  assert.deepEqual([n('03:55'), n('04:00')], [1, 0]);
  // سطر اليوم وصل للجهاز أ بس، وعند ب اترفض
  const kinds = new Set(['line:AAA', 'line:BBB', 'line:BBB:rejected', 'habit:wird:AAA:2']);
  assert.ok(sentFor(kinds, 'AAA').has('line') && sentFor(kinds, 'AAA').has('habit:wird'));
  assert.ok(!sentFor(kinds, 'BBB').has('line'));
  // مربوط بالشغل، والشغل اتسجل، والسطر وصله: «نص اليوم» ياخد دوره بدل ما السطر يتختار على الفاضي
  const day = { wake: '08:00', hrs: { 9: { c: 'work' } } };
  const at = (sent) => buildDueForUser({ settings: { notify: {} }, day, prev: { nextp: 'س', npWhen: 'work' }, today: D, hhmm: '15:30', nowMs: T0 + 9e7, sent }).map((x) => x.key);
  assert.deepEqual(at(new Set(['line:AAA'])), ['line']);
  assert.deepEqual(at(sentFor(new Set(['line:AAA']), 'AAA')), ['mid']);
});

test('تشفير Web Push (RFC 8291 aes128gcm) بيتفك صح بالمفتاح الخاص للموبايل', async () => {
  const uaKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', uaKeys.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  const orig = { title: 'وقت الورد', body: 'لسه ماتسجلش النهارده', k: 'wird' };

  const encrypted = await encryptWebPush(orig, b64UrlEncode(uaPubRaw), b64UrlEncode(authSecret));

  // فك التشفير حسب RFC 8291 / RFC 8188 من ناحية المتصفح
  const salt = encrypted.slice(0, 16);
  const idlen = encrypted[20];
  assert.equal(idlen, 65);
  const asPubRaw = encrypted.slice(21, 21 + idlen);
  const ciphertext = encrypted.slice(21 + idlen);

  const asPubKey = await crypto.subtle.importKey('raw', asPubRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asPubKey }, uaKeys.privateKey, 256));

  const te = new TextEncoder();
  const hkdf = async (s, ikm, info, len) => {
    const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, k, len * 8));
  };
  const keyInfo = new Uint8Array(14 + 65 + 65);
  keyInfo.set(te.encode('WebPush: info\0'), 0);
  keyInfo.set(uaPubRaw, 14);
  keyInfo.set(asPubRaw, 79);

  const ikm = await hkdf(authSecret, shared, keyInfo, 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, ciphertext));
  assert.equal(plain.at(-1), 0x02);
  const parsed = JSON.parse(new TextDecoder().decode(plain.slice(0, -1)));
  assert.deepEqual(parsed, orig);
});

test('توقيع VAPID (ES256 JWT) بيتحقق منه بالمفتاح العام', async () => {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const pubB64 = b64UrlEncode(pubRaw);
  const privB64 = jwk.d;

  const header = await makeVapidAuth('https://fcm.googleapis.com/fcm/send/abc', pubB64, privB64, 'mailto:test@example.com');
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(header);
  assert.ok(m);
  assert.equal(m[2], pubB64);
  const [h64, p64, s64] = m[1].split('.');
  const payload = JSON.parse(new TextDecoder().decode(b64UrlDecode(p64)));
  assert.equal(payload.aud, 'https://fcm.googleapis.com');
  assert.equal(payload.sub, 'mailto:test@example.com');
  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    kp.publicKey,
    b64UrlDecode(s64),
    new TextEncoder().encode(`${h64}.${p64}`),
  );
  assert.equal(ok, true);
});

test('localClock: بيحترم المنطقة الزمنية وساعة بداية اليوم (٤ الفجر)', () => {
  // 2026-11-25 00:30 UTC = 02:30 بتوقيت القاهرة (قبل ٤ الفجر → لسه يوم 2026-11-24)
  const c1 = localClock(new Date('2026-11-25T00:30:00Z'), 'Africa/Cairo', 4);
  assert.equal(c1.hhmm, '02:30');
  assert.equal(c1.today, '2026-11-24');

  // 2026-11-25 05:30 UTC = 07:30 بتوقيت القاهرة
  const c2 = localClock(new Date('2026-11-25T05:30:00Z'), 'Africa/Cairo', 4);
  assert.equal(c2.hhmm, '07:30');
  assert.equal(c2.today, '2026-11-25');
});

// ---------- ٣. دالة Supabase Edge Function (notify) ----------
test('دالة notify: تتحقق من الجلسة في الاختبار ومن x-cron-secret في الجدولة، وتمسح الاشتراك المنتهي 410', async () => {
  const vapidKp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const vapidPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', vapidKp.publicKey));
  const vapidJwk = await crypto.subtle.exportKey('jwk', vapidKp.privateKey);
  env.VAPID_PUBLIC_KEY = b64UrlEncode(vapidPubRaw);
  env.VAPID_PRIVATE_KEY = vapidJwk.d;

  const uaKp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = b64UrlEncode(new Uint8Array(await crypto.subtle.exportKey('raw', uaKp.publicKey)));
  const auth = b64UrlEncode(crypto.getRandomValues(new Uint8Array(16)));

  const calls = [];
  let pushStatus = 201;
  let devices = ['dev1'];
  const claims = new Set();
  let logFailure = false;
  const nowClk = localClock(new Date(), 'Africa/Cairo', 4);
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    calls.push({ host: u.host, path: u.pathname, query: u.search, method: init.method || 'GET', headers: init.headers });
    if (u.host === 'fcm.googleapis.com') {
      return new Response('', { status: u.pathname.endsWith('dev2') ? 503 : pushStatus });
    }
    if (u.pathname === '/auth/v1/user') {
      return init.headers?.Authorization === 'Bearer good-jwt'
        ? new Response(JSON.stringify({ id: 'u1' }), { status: 200 })
        : new Response(JSON.stringify({ msg: 'bad' }), { status: 401 });
    }
    if (u.pathname === '/rest/v1/push_subs' && (init.method || 'GET') === 'GET') {
      return Response.json(devices.map(id => ({ user_id: 'u1', endpoint: 'https://fcm.googleapis.com/fcm/send/' + id, p256dh, auth })));
    }
    if (u.pathname === '/rest/v1/push_subs' && init.method === 'DELETE') {
      return new Response(null, { status: 204 });
    }
    if (u.pathname === '/rest/v1/docs' && u.search.includes('list/settings')) {
      return new Response(JSON.stringify([
        { id: 'list/settings', data: { dayStart: 4, habits: [{ k: 'wird', n: 'الورد', on: true, rem: nowClk.hhmm }], notify: { line: false, mid: false, close: false, tz: 'Africa/Cairo' } } },
        { id: 'list/goals', data: { items: [] } },
      ]), { status: 200 });
    }
    if (u.pathname === '/rest/v1/docs') return new Response(JSON.stringify([]), { status: 200 });
    if (u.pathname === '/rest/v1/push_log' && (init.method || 'GET') === 'GET') return Response.json([...claims].map(kind => ({ kind })));
    if (u.pathname === '/rest/v1/push_log' && init.method === 'POST') {
      const { kind } = JSON.parse(init.body);
      if (logFailure) return new Response('', { status: 503 });
      if (claims.has(kind)) return Response.json({ code: '23505' }, { status: 409 });
      claims.add(kind);
      return new Response('', { status: 201 });
    }
    return new Response('{}', { status: 404 });
  };

  // ١. CORS preflight
  const opt = await handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'OPTIONS', headers: { Origin: 'https://mastafakamel.github.io' },
  }));
  assert.equal(opt.status, 200);
  assert.equal(opt.headers.get('Access-Control-Allow-Origin'), 'https://mastafakamel.github.io');

  // ٢. اختبار بدون جلسة → 401
  const noAuth = await handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'POST', body: JSON.stringify({ action: 'test' }),
  }));
  assert.equal(noAuth.status, 401);

  // ٣. اختبار بجلسة سليمة → يبعت push مشفّر
  const okTest = await handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'POST',
    headers: { Authorization: 'Bearer good-jwt', apikey: 'pub', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'test' }),
  }));
  assert.equal(okTest.status, 200);
  assert.deepEqual(await okTest.json(), { sent: 1, total: 1 });
  const pushCall = calls.find((c) => c.host === 'fcm.googleapis.com');
  assert.equal(pushCall.headers['Content-Encoding'], 'aes128gcm');
  assert.match(pushCall.headers.Authorization, /^vapid t=/);

  // ٤. جدولة بدون x-cron-secret → 401
  const badCron = await handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'POST', headers: { 'x-cron-secret': 'wrong' }, body: '{}',
  }));
  assert.equal(badCron.status, 401);

  // ٥. جدولة بـ x-cron-secret سليم → يبعت تذكير العادة ويسجّله في push_log
  calls.length = 0;
  const goodCron = await handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'POST', headers: { 'x-cron-secret': 'cron-secret-123' }, body: '{}',
  }));
  assert.equal(goodCron.status, 200);
  assert.deepEqual(await goodCron.json(), { ok: true, users: 1, sent: 1 });
  assert.ok(calls.some((c) => c.path === '/rest/v1/push_log' && c.method === 'POST'));

  // ٦. اشتراك منتهي 410 → بيتمسح تلقائي من push_subs
  calls.length = 0;
  pushStatus = 410;
  claims.clear();
  await handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'POST', headers: { 'x-cron-secret': 'cron-secret-123' }, body: '{}',
  }));
  assert.ok(calls.some((c) => c.path === '/rest/v1/push_subs' && c.method === 'DELETE'));

  const cron = () => handler(new Request('https://fake.supabase.co/functions/v1/notify', {
    method: 'POST', headers: { 'x-cron-secret': env.CRON_SECRET }, body: '{}',
  }));
  calls.length = 0;
  claims.clear();
  pushStatus = 201;
  await Promise.all([cron(), cron()]);
  assert.equal(calls.filter(c => c.host === 'fcm.googleapis.com').length, 1);
  claims.clear();
  calls.length = 0;
  devices = ['dev1', 'dev2'];
  assert.equal((await cron()).status, 503);
  assert.equal((await cron()).status, 503);
  assert.equal(calls.filter(c => c.path.endsWith('dev1')).length, 1);
  assert.equal(calls.filter(c => c.path.endsWith('dev2')).length, 2);
  assert.equal(claims.size, 5);
  assert.equal([...claims].filter(k => k.endsWith(':rejected')).length, 2);
  assert.ok(!calls.some(c => c.path.endsWith('/push_log') && c.method === 'DELETE'));
  assert.ok(![...claims].some(k => k.includes('fcm.googleapis.com')));
  logFailure = true;
  calls.length = 0;
  assert.equal((await cron()).status, 503);
  assert.equal(calls.filter(c => c.host === 'fcm.googleapis.com').length, 0);
});
