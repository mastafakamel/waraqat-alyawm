// notify — إشعارات الخلفية لورقة اليوم (Supabase Edge Function، من غير مكتبات خارجية — Web Crypto بس).
//
// بتشتغل في حالتين:
//   ١. اختبار من التطبيق: POST { action: 'test' } بجلسة المستخدم (Authorization + apikey).
//      الدالة بتتأكد من الجلسة عند Supabase Auth وتبعت إشعار تجريبي لأجهزة المستخدم ده بس.
//   ٢. جدولة تلقائية (pg_cron كل ٥ دقايق): POST بهيدر x-cron-secret = CRON_SECRET.
//      بتشيك على المشتركين في push_subs وتبعت بس للعادات اللي جه وقتها ولسه ماتعملتش + تنبيهات السطر (٣ بالكتير في اليوم).
//
// الإعدادات (Edge Functions ← Secrets):
//   VAPID_PUBLIC_KEY   المفتاح العام (نفس اللي في js/config.js)
//   VAPID_PRIVATE_KEY  المفتاح السري (هنا بس، عمره ما يتحط في كود الموقع)
//   CRON_SECRET        كلمة سر عشوائية بين pg_cron والدالة
//   VAPID_SUBJECT      اختياري (افتراضي mailto:waraqat-alyawm@users.noreply.github.com)
//
// SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY بيبقوا موجودين تلقائي جوه Supabase Edge Functions.

const ORIGINS = ['https://mastafakamel.github.io', 'http://localhost:8765', 'http://127.0.0.1:8765'];
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const WINDOW_MIN = 15; // نافذة الإرسال بالدقايق (مع pg_cron كل ٥ دقايق)

const DEFAULT_HABITS = [
  { k: 'wird', n: 'الورد', on: true },
  { k: 'azkm', n: 'أذكار الصبح', on: true },
  { k: 'azke', n: 'أذكار المسا', on: true },
  { k: 'ex', n: 'تمارين', on: true },
  { k: 'selfcare', n: 'حفاظ على النفس', on: true },
  { k: 'eng', n: 'إنجليزي', on: true },
  { k: 'read', n: 'قراءة', on: true },
  { k: 'tech', n: 'تعلم تقني', on: true },
];

const enc = new TextEncoder();

/** نفس has في logic.js: الخانة فيها إجابة (تم أو جزئي أو «لأ»). */
function has(v: unknown): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.values(v as Record<string, unknown>).some(Boolean);
  return v !== 0;
}

function cors(req: Request): Record<string, string> {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export function b64UrlEncode(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64UrlDecode(str: string): Uint8Array {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8);
  return new Uint8Array(bits);
}

/** تشفير Web Push حسب RFC 8291 (aes128gcm). */
export async function encryptWebPush(payloadObj: unknown, p256dhB64: string, authB64: string): Promise<Uint8Array> {
  const uaPublicBytes = b64UrlDecode(p256dhB64);
  const authBytes = b64UrlDecode(authB64);
  const uaPubKey = await crypto.subtle.importKey('raw', uaPublicBytes, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const asKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey));
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPubKey }, asKeys.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const keyInfo = concatBytes(enc.encode('WebPush: info\0'), uaPublicBytes, asPublicBytes);
  const ikm = await hkdf(authBytes, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plaintext = enc.encode(JSON.stringify(payloadObj));
  const recordPlain = concatBytes(plaintext, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, recordPlain));

  const rs = new Uint8Array([0x00, 0x00, 0x10, 0x00]); // 4096
  return concatBytes(salt, rs, new Uint8Array([asPublicBytes.length]), asPublicBytes, ciphertext);
}

/** توقيع هيدر VAPID (ES256 JWT) حسب RFC 8292. */
export async function makeVapidAuth(endpoint: string, pubB64: string, privB64: string, subject: string): Promise<string> {
  const pubBytes = b64UrlDecode(pubB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) throw new Error('VAPID_PUBLIC_KEY غير صالح');
  const x = b64UrlEncode(pubBytes.slice(1, 33));
  const y = b64UrlEncode(pubBytes.slice(33, 65));
  const privKey = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x, y, d: privB64 },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const header = b64UrlEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64UrlEncode(enc.encode(JSON.stringify({ aud, exp, sub: subject })));
  const unsigned = `${header}.${body}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privKey, enc.encode(unsigned)));
  return `vapid t=${unsigned}.${b64UrlEncode(sig)}, k=${pubB64}`;
}

/** الوقت واليوم المنطقي في المنطقة الزمنية للمستخدم (مع احترام ساعة بداية اليوم زي ٤ الفجر). */
export function localClock(now: Date, tz = 'Africa/Cairo', dayStart = 4): { today: string; hhmm: string } {
  const safeTz = (() => {
    try { new Intl.DateTimeFormat('en-CA', { timeZone: tz }); return tz; } catch { return 'Africa/Cairo'; }
  })();
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  const h = Number(parts.hour);
  const hhmm = `${parts.hour}:${parts.minute}`;
  let ymd = `${parts.year}-${parts.month}-${parts.day}`;
  if (h < dayStart) {
    const d = new Date(`${ymd}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    ymd = d.toISOString().slice(0, 10);
  }
  return { today: ymd, hhmm };
}

/** اليوم اللي قبله: «سطر بكرة» مكتوب في صفحته. */
function dayBefore(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** نفس timeWindowMatch في js/logic.js: الدقايق من أول اليوم المنطقي، عشان ميعاد آخر اليوم مايتبعتش مرتين. */
function timeWindowMatch(target: string, nowHHMM: string, windowMin = WINDOW_MIN, dayStart = 4): boolean {
  if (!HHMM_RE.test(target || '') || !HHMM_RE.test(nowHHMM || '')) return false;
  const pos = (s: string) => (Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)) - dayStart * 60 + 1440) % 1440;
  const diff = pos(nowHHMM) - Math.min(pos(target), 1435);
  return diff >= 0 && diff < windowMin;
}

interface HabitItem { k: string; n: string; on?: boolean; rem?: string }

// <line-nudges> النص من هنا لـ </line-nudges> واحد بالحرف في js/logic.js وsupabase/functions/notify/index.ts (الاختبار بيقارنهم)
/**
 * تنبيهات «السطر»، ٣ بالكتير في اليوم، ومربوطة بصحيانك مش بساعة ثابتة:
 *   line   سطر النهارده بعد الصحيان بـ ٤٠ دقيقة. ومن غير صحيان لحد ٢:٣٠ الضهر: «نسجّل النوم؟»
 *   mid    بدأت وعدّى وقت السطر بنص ساعة، أو ٥ ساعات من غير أي تسجيل
 *   close  القفلة: ١٤ ساعة بعد الصحيان، بين ٩ بالليل و٢
 * touched آخر كتابة في صفحة النهارده: طول ما إنت بتستخدم الورقة مفيش تنبيه. والتكرار بيمنعه push_log.
 */
export function lineNudges({ notify = {}, day = {}, prev = {}, goals = [], today, hhmm, dayStart = 4, nowMs = 0, touched = 0, sent = new Set() }) {
  const full = (v) => (v && typeof v === 'object' ? Object.values(v).some(Boolean) : String(v ?? '').trim() !== '' && v !== 0);
  const txt = (v) => String(v ?? '').trim();
  const mins = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(txt(v)); return m ? +m[1] * 60 + +m[2] : null; };
  const ar = (n) => String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]);
  const clock = (m) => {
    const t = ((m % 1440) + 1440) % 1440;
    const h = Math.floor(t / 60);
    return `${ar(h % 12 || 12)}${t % 60 ? `:${ar(String(t % 60).padStart(2, '0'))}` : ''} ${h < 12 ? 'ص' : 'م'}`;
  };
  const clockNow = mins(hhmm);
  if (clockNow == null || full(day.closed)) return [];
  const now = clockNow < dayStart * 60 ? clockNow + 1440 : clockNow; // بعد نص الليل لسه نفس اليوم
  const quiet = touched > 0 ? (nowMs - touched) / 60000 : 1440;
  const wake = mins(day.wake);
  const night = wake == null ? 1260 : Math.min(Math.max(wake + 840, 1260), 1560);
  const run = day.run && day.run.at > 0 && !day.run.end ? day.run : null;
  const on = (k) => notify[k] !== false && !sent.has(k);
  const base = { today, url: './?open=quick' };
  const openBtn = { action: 'open-app', title: 'افتح الورقة' };

  const stepOf = (g, s) => (goals.find((x) => String(x.id) === String(g || ''))?.steps || []).find((x) => String(x.id) === String(s || ''));
  // سطر النهارده: اللي بدّلته، وإلا اللي اخترته امبارح ولسه مفتوح. ومن غير اختيار مابنخمّنش اسمه
  const pick = [
    day.ln && { t: day.ln.t, g: day.ln.g, s: day.ln.s },
    { t: prev.nextp, g: prev.npGid, s: prev.npSid, when: prev.npWhen },
  ].find((x) => x && txt(x.t) && !stepOf(x.g, x.s)?.done);
  const line = txt(pick?.t);

  const hrs = day.hrs && typeof day.hrs === 'object' ? day.hrs : {};
  const slots = [];
  for (const [h, e] of Object.entries(hrs)) {
    const at = (+h < dayStart ? +h + 24 : +h) * 60;
    if (e?.c) slots.push({ at, to: at + (e.b ? 30 : 60), c: e.c });
    if (e?.b?.c) slots.push({ at: at + 30, to: at + 60, c: e.b.c });
  }

  if (now >= night) {
    // يوم فاضي خالص مالوش قفلة، واللي شغّال دلوقتي مايتقاطعش
    if (!on('close') || run || quiet < 10 || now >= Math.min(night + 120, 1590) || !Object.values(day).some(full)) return [];
    const from = goals.find((x) => String(x.id) === String(day.ln?.g || pick?.g || ''));
    const next = txt(day.nextp) || (full(day.npDone) ? '' : line) || txt((from?.steps || []).find((x) => !x.done)?.t);
    return [{
      key: 'close',
      payload: {
        ...base, kind: 'close', t: next, tag: 'line-close',
        title: next ? `بكرة: ${next}` : 'نقفل اليوم؟',
        body: next ? 'تمام كده؟ دوسة واحدة وتنام.' : 'دوسة واحدة، وسطر بكرة معاها.',
        actions: [...(next ? [{ action: 'line-close', title: 'تمام، اقفل يومي' }] : []), openBtn],
      },
    }];
  }

  if (run) {
    const mm = (nowMs - run.at) / 60000;
    if (!on('mid') || mm < 75 || mm > 360 || quiet < 30) return [];
    return [{
      key: 'mid',
      payload: {
        ...base, kind: 'run', at: run.at, tag: 'line-mid',
        title: `بدأت ${txt(run.t)} الساعة ${clock(Math.round(now - mm))}`,
        body: 'عملت إيه فيه؟',
        actions: [{ action: 'line-done', title: 'خلصته' }, { action: 'line-part', title: 'عملت حتة' }],
      },
    }];
  }

  if (wake == null) {
    if (!on('line') || now < 870 || now >= 930) return [];
    return [{
      key: 'line',
      payload: {
        ...base, kind: 'line', tag: 'line-start', title: 'نسجّل النوم؟',
        body: line ? `دوسة واحدة، وبعدها ${line}.` : 'دوسة واحدة، وبعدها سطر النهارده.',
        actions: [openBtn],
      },
    }];
  }

  // مربوط بالشغل أو بأول مشوار: بيستنى تسجيله، ولو ماتسجلش مفيش تنبيه
  const tie = { work: 'work', out: 'move' }[pick?.when];
  const free = !full(day.npDone) && !day.ln?.part && !day.run;
  const due = tie ? slots.some((x) => x.c === tie && x.at <= now) : now >= wake + 40 && now < wake + 300;
  if (on('line') && free && due && quiet >= 40) {
    return [{
      key: 'line',
      payload: {
        ...base, kind: 'line', tag: 'line-start',
        title: line || 'سطر النهارده',
        body: line ? 'اخترته امبارح. ولو يومك زحمة، ١٠ دقايق كفاية.' : 'ابدأ بحاجة واحدة، و١٠ دقايق كفاية.',
        actions: [openBtn],
      },
    }];
  }

  const last = Math.max(wake, ...slots.filter((x) => x.at < now).map((x) => x.to));
  if (on('mid') && now - last >= 300 && quiet >= 300) {
    return [{
      key: 'mid',
      payload: {
        ...base, kind: 'gap', tag: 'line-mid',
        title: `كنت بتعمل إيه من ${clock(last)}؟`,
        body: 'سجّله بدوسة، وكمّل يومك.',
        actions: [openBtn],
      },
    }];
  }
  return [];
}
// </line-nudges>

/**
 * التنبيهات المستحقة دلوقتي لمستخدم واحد. نسخة من dueReminders في js/logic.js، لأن الدالة دي بتتلزق
 * في محرر Supabase لوحدها ومش هتلاقي logic.js جنبها. والاختبار في tests/notify.test.js بيقارن
 * النسختين على نفس البيانات، فلو واحدة اتغيّرت من غير التانية بيقع.
 */
// deno-lint-ignore no-explicit-any
export function buildDueForUser(args: any): Array<{ key: string; payload: Record<string, unknown> }> {
  const { settings, day = {}, prev = {}, goals = [], today, hhmm, nowMs = 0, touched = 0, sent } = args;
  const habits: HabitItem[] = Array.isArray(settings.habits) && settings.habits.length ? settings.habits as HabitItem[] : DEFAULT_HABITS;
  const rn = (settings.notify && typeof settings.notify === 'object' ? settings.notify : {}) as Record<string, unknown>;
  const notify = {
    line: rn.line !== undefined ? !!rn.line : rn.morning !== '',
    mid: rn.mid !== undefined ? !!rn.mid : true,
    close: rn.close !== undefined ? !!rn.close : rn.evening !== '',
  };
  const dayStart = [3, 4, 5].includes(Number(settings.dayStart)) ? Number(settings.dayStart) : 4;
  const out: Array<{ key: string; payload: Record<string, unknown> }> = [];
  for (const h of habits.filter((x) => x.on !== false)) {
    if (!h.rem || !timeWindowMatch(h.rem, hhmm, WINDOW_MIN, dayStart)) continue;
    const key = `habit:${h.k}`;
    if (sent.has(key) || has(day[h.k])) continue; // تم أو جزئي أو «لأ»: خلاص اتجاوبت
    out.push({
      key,
      payload: {
        kind: 'habit',
        k: h.k,
        rem: h.rem,
        today,
        title: `وقت ${h.n}`,
        body: 'لسه ماتسجلتش النهارده، وتقدر تعلّمها من هنا على طول.',
        tag: `habit-${h.k}`,
        url: './?open=day',
        actions: [
          { action: 'done-habit', title: '✓ عملتها' },
          { action: 'open-app', title: 'افتح اليوم' },
        ],
      },
    });
  }
  return [...out, ...lineNudges({ notify, day, prev, goals, today, hhmm, dayStart, nowMs, touched, sent })];
}

/** اللي الجهاز ده استلمه النهارده من غير بصمته: 'line:<بصمة>' ← 'line'. اللي اترفض مابيتحسبش، والقديم من غير بصمة بيفضل زي ما هو. */
export function sentFor(kinds: Set<string>, hash: string): Set<string> {
  const out = new Set(kinds);
  for (const k of kinds) {
    const i = k.indexOf(`:${hash}`);
    if (i > 0 && !k.endsWith(':rejected') && !kinds.has(`${k}:rejected`)) out.add(k.slice(0, i));
  }
  return out;
}

interface PushSub { id?: string; user_id: string; endpoint: string; p256dh: string; auth: string }

async function sendWebPush(sub: PushSub, payload: unknown, vapidPub: string, vapidPriv: string, subject: string): Promise<number> {
  const body = await encryptWebPush(payload, sub.p256dh, sub.auth);
  const authHeader = await makeVapidAuth(sub.endpoint, vapidPub, vapidPriv, subject);
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '3600',
      Urgency: 'high',
    },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  return res.status;
}

function timingSafeEq(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  const h = cors(req);
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } });
  const fail = (status: number, code: string, message: string) => reply({ code, message }, status);

  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  if (req.method !== 'POST') return fail(405, 'method', 'POST بس');

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
  const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const VAPID_PUB = Deno.env.get('VAPID_PUBLIC_KEY') || '';
  const VAPID_PRIV = Deno.env.get('VAPID_PRIVATE_KEY') || '';
  const CRON_SECRET = Deno.env.get('CRON_SECRET') || '';
  const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:waraqat-alyawm@users.noreply.github.com';

  if (!SUPABASE_URL || !SERVICE_KEY) return fail(500, 'supa_env', 'متغيرات Supabase مش جاهزة');
  if (!VAPID_PUB || !VAPID_PRIV) return fail(500, 'vapid_key', 'VAPID_PUBLIC_KEY و VAPID_PRIVATE_KEY مش موجودين في Secrets');

  const srvHeaders = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' };
  const srvGet = async (path: string) => {
    const r = await fetch(`${SUPABASE_URL}${path}`, { headers: srvHeaders });
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    return r.json();
  };
  const delGone = async (endpoint: string) => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`, {
      method: 'DELETE',
      headers: srvHeaders,
    });
    if (!res.ok) throw new Error('push_subs delete failed');
  };

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* فاضي */ }

  // الحالة ١: اختبار إشعار من التطبيق بجلسة المستخدم
  if (body.action === 'test') {
    const auth = req.headers.get('Authorization') || '';
    const apikey = req.headers.get('apikey') || '';
    if (!auth) return fail(401, 'signed_out', 'لازم تدخل بحسابك');
    const uRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
    if (!uRes.ok) return fail(401, 'signed_out', 'الجلسة غير صالحة');
    const user = await uRes.json();
    const subs: PushSub[] = await srvGet(`/rest/v1/push_subs?select=user_id,endpoint,p256dh,auth&user_id=eq.${encodeURIComponent(user.id)}`);
    let sent = 0;
    for (const sub of subs) {
      // اشتراك بايظ أو جهاز مابيردش مايوقفش الباقي
      const st = await sendWebPush(sub, {
        kind: 'test',
        title: 'ورقة اليوم · شغّال ✓',
        body: 'الإشعارات من السيرفر وصلت تمام! هتوصلك في ميعاد عاداتك حتى والتطبيق مقفول.',
        tag: 'waraqa-test',
        url: './?open=day',
        actions: [{ action: 'open-tasks', title: 'افتح المهام' }],
      }, VAPID_PUB, VAPID_PRIV, VAPID_SUBJECT).catch(() => 0);
      if (st >= 200 && st < 300) sent += 1;
      else if (st === 404 || st === 410) await delGone(sub.endpoint);
    }
    return reply({ sent, total: subs.length });
  }

  // الحالة ٢: جدولة pg_cron الدورية
  const providedSecret = req.headers.get('x-cron-secret') || '';
  if (!CRON_SECRET || !timingSafeEq(providedSecret, CRON_SECRET)) {
    return fail(401, 'unauthorized', 'محتاج x-cron-secret صح');
  }

  const allSubs: PushSub[] = await srvGet('/rest/v1/push_subs?select=user_id,endpoint,p256dh,auth');
  const byUser = new Map<string, PushSub[]>();
  for (const s of allSubs) {
    const list = byUser.get(s.user_id) || [];
    list.push(s);
    byUser.set(s.user_id, list);
  }

  const now = new Date();
  let sentCount = 0;
  let failed = 0;
  let checkedUsers = 0;

  for (const [uid, subs] of byUser) {
    checkedUsers += 1;
    const baseDocs: Array<{ id: string; data: Record<string, unknown> }> = await srvGet(
      `/rest/v1/docs?select=id,data&user_id=eq.${encodeURIComponent(uid)}&id=in.(list/settings,list/goals)`,
    );
    const settings = (baseDocs.find((d) => d.id === 'list/settings')?.data || {}) as Record<string, unknown>;
    const goalsDoc = baseDocs.find((d) => d.id === 'list/goals')?.data || {};
    const goals = Array.isArray(goalsDoc.items) ? goalsDoc.items : [];
    const dayStart = [3, 4, 5].includes(Number(settings.dayStart)) ? Number(settings.dayStart) : 4;
    const tz = String(((settings.notify as Record<string, unknown>) || {}).tz || 'Africa/Cairo');
    const { today, hhmm } = localClock(now, tz, dayStart);

    const [dayRows, logRows] = await Promise.all([
      srvGet(`/rest/v1/docs?select=id,data,updated_at&user_id=eq.${encodeURIComponent(uid)}&id=in.(day/${today},day/${dayBefore(today)})`),
      srvGet(`/rest/v1/push_log?select=kind&user_id=eq.${encodeURIComponent(uid)}&day=eq.${encodeURIComponent(today)}`),
    ]);
    const row = (key: string) => (dayRows || []).find((x: { id: string }) => x.id === `day/${key}`);
    const day = (row(today)?.data || {}) as Record<string, unknown>;
    const prev = (row(dayBefore(today))?.data || {}) as Record<string, unknown>;
    const sentSet = new Set<string>((logRows || []).map((r: { kind: string }) => r.kind));

    // سجلات الإصدار السابق (بدون بصمة) تظل سارية حتى نهاية اليوم.
    for (const sub of subs) {
      // المستحق لكل جهاز لوحده: لو سطر اليوم وصله خلاص، «نص اليوم» ياخد دوره
      const hash = b64UrlEncode(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(sub.endpoint))));
      const due = buildDueForUser({
        settings, day, prev, goals, today, hhmm, nowMs: now.getTime(), touched: Number(row(today)?.updated_at) || 0, sent: sentFor(sentSet, hash),
      });
      for (const item of due) {
        try {
          const base = `${item.key}:${hash}`;
          // السجل للإضافة فقط. لا نفتح محاولة جديدة إلا لو السابقة اتسجل رفضها صراحة.
          let kind = base;
          let attempt = 1;
          while (sentSet.has(kind + ':rejected')) kind = base + ':' + (++attempt);
          if (sentSet.has(kind)) continue;
          // المفتاح الفريد يحسم السباق بين تشغيلين قبل إرسال أي رسالة.
          const claim = await fetch(`${SUPABASE_URL}/rest/v1/push_log`, {
            method: 'POST', headers: srvHeaders,
            body: JSON.stringify({ user_id: uid, day: today, kind }),
          });
          if (claim.status === 409 && (await claim.json()).code === '23505') continue;
          if (!claim.ok) throw new Error('push_log insert failed');
          const st = await sendWebPush(sub, item.payload, VAPID_PUB, VAPID_PRIV, VAPID_SUBJECT);
          if (st >= 200 && st < 300) {
            sentCount += 1;
          } else if (st === 404 || st === 410) {
            await delGone(sub.endpoint);
          } else {
            // رفض صريح من مقدم الخدمة. نسمح بإعادة المحاولة للجهاز ده بس.
            const rejection = await fetch(`${SUPABASE_URL}/rest/v1/push_log`, {
              method: 'POST', headers: srvHeaders,
              body: JSON.stringify({ user_id: uid, day: today, kind: kind + ':rejected' }),
            });
            if (!rejection.ok) throw new Error('push_log rejection failed');
            failed += 1;
          }
        } catch {
          // انقطاع الاتصال بعد الإرسال يترك النتيجة مجهولة. نحتفظ بالحجز تجنبًا للتكرار.
          failed += 1;
        }
      }
    }
  }

  if (failed) return reply({ ok: false, users: checkedUsers, sent: sentCount, failed }, 503);
  return reply({ ok: true, users: checkedUsers, sent: sentCount });
});
