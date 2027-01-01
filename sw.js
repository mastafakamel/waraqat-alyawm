// sw.js — الـ Service Worker بتاع ورقة اليوم. بيخزّن ملفات التطبيق على الموبايل،
// فالتطبيق بيفتح ويشتغل وإنت على وضع الطيران.
//
// كل ما ملف يتغيّر: شغّل  node tools/stamp-sw.mjs  قبل الـ commit.
// السكربت بيكتب قايمة الملفات ورقم نسخة جديد تحت، والموبايل بيلاحظ إن sw.js اتغيّر فبيحمّل النسخة الجديدة.
// (و node --test بيفشل لو نسيت.)

// <stamp>
const VERSION = '9283a8f46e';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/fonts.css',
  'fonts/noto-kufi-arabic-arabic.woff2',
  'fonts/noto-kufi-arabic-latin.woff2',
  'fonts/rubik-arabic.woff2',
  'fonts/rubik-latin.woff2',
  'js/ai.js',
  'js/backup.js',
  'js/bidi.js',
  'js/compare.js',
  'js/config.js',
  'js/db.js',
  'js/direction.js',
  'js/fx.js',
  'js/game.js',
  'js/insight.js',
  'js/journal-store.js',
  'js/journal.js',
  'js/journey.js',
  'js/line.js',
  'js/linedo.js',
  'js/logic.js',
  'js/look.js',
  'js/main.js',
  'js/notify.js',
  'js/profile.js',
  'js/report.js',
  'js/state.js',
  'js/store.js',
  'js/summary.js',
  'js/sync-docs.js',
  'js/sync.js',
  'js/ui.js',
  'js/views/accounts.js',
  'js/views/ai.js',
  'js/views/debts.js',
  'js/views/direction.js',
  'js/views/game.js',
  'js/views/goals.js',
  'js/views/ideas.js',
  'js/views/journal-ai.js',
  'js/views/journal.js',
  'js/views/journey.js',
  'js/views/life.js',
  'js/views/line.js',
  'js/views/mapart.js',
  'js/views/metrics.js',
  'js/views/money.js',
  'js/views/month.js',
  'js/views/plan.js',
  'js/views/profile.js',
  'js/views/recurring.js',
  'js/views/report.js',
  'js/views/savings.js',
  'js/views/settings.js',
  'js/views/sheets.js',
  'js/views/state.js',
  'js/views/time.js',
  'js/views/today.js',
  'js/views/world.js',
  'js/views/worth.js',
  'js/week.js',
  'js/worth.js',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];
// </stamp>

const CACHE = `waraqa-${VERSION}`;
const ROOT = new URL('./', self.location).pathname; // مثلاً /waraqat-alyawm/ على GitHub Pages

// التثبيت: نحمّل كل الملفات من النت (من غير الـ cache بتاع المتصفح) ونخزّنها مرة واحدة
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

// التشغيل: نمسح النسخ القديمة، ونمسك الصفحات المفتوحة على طول
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('waraqa-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // أي حاجة برّه التطبيق (المزامنة مثلاً) بتروح للنت على طول

  // فتح التطبيق نفسه (حتى لو فيه ?theme=dark): الصفحة المتخزنة
  if (req.mode === 'navigate' && (url.pathname === ROOT || url.pathname === `${ROOT}index.html`)) {
    e.respondWith(caches.match(`${ROOT}index.html`).then((r) => r || fetch(req)));
    return;
  }
  // باقي الملفات: من المتخزن، ولو مش موجود من النت
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});

// ---------- التنبيهات التفاعلية و Web Push ----------
const DB_NAME = 'waraqa';
const STORE = 'docs';
const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
const toAr = (n) => String(n).replace(/\d/g, (d) => AR_DIG[d]);

function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet(id) {
  return openIdb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, 'readonly');
    const r = t.objectStore(STORE).get(id);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  }));
}

// التعديل من الإشعار لازم يشوف آخر كتابة للتبويبات في نفس المعاملة.
function idbUpdate(id, change) {
  return openIdb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, 'readwrite');
    const store = t.objectStore(STORE);
    const request = store.get(id);
    let next;
    request.onsuccess = () => {
      next = change(request.result);
      if (next) store.put(next);
    };
    t.oncomplete = () => resolve(next);
    t.onabort = () => reject(t.error);
  }));
}

function dayKeyNow(dayStart = 4) {
  const d = new Date();
  if (d.getHours() < dayStart) d.setDate(d.getDate() - 1);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function openTodayTasks(items, today) {
  const byPri = (a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (a.at || 0) - (b.at || 0);
  return (items || []).filter((t) => !t.done && t.due && t.due <= today).sort(byPri);
}

/** رقم الأيقونة اتشال (2026-12-24): بيتمسح لو لسه باقي من نسخة قديمة. */
const noBadge = () => self.navigator?.clearAppBadge?.().catch(() => {});

async function notifyClients(msg) {
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const c of list) c.postMessage(msg);
}

// نفس مخزن وحجز الصفحة (QUOTA نفسها في js/sync.js). يوم الطلبات يبدأ في منتصف الليل حتى مع بداية يوم مختلفة.
const QUOTA = 2000;
async function bgFetch(url, init) {
  const id = 'local/quota';
  const reserved = await idbUpdate(id, current => {
    const day = dayKeyNow(0);
    const n = current?.data?.day === day ? current.data.n : 0;
    return n >= QUOTA ? null : { id, data: { day, n: n + 1 }, updatedAt: Date.now(), dirty: 0 };
  });
  if (!reserved) throw new Error('quota');
  return fetch(url, init);
}

function canonical(data) {
  return JSON.stringify(data, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
}

async function bgPushDocs(docs) {
  try {
    const supa = (await idbGet('local/supa'))?.data;
    let sess = (await idbGet('local/session'))?.data;
    if (!supa?.url || !supa?.key || !sess?.access_token) return;
    if (Date.now() > (sess.expires_at || 0) - 60_000 && sess.refresh_token) {
      const previous = sess.access_token;
      const r = await bgFetch(`${supa.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: supa.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: sess.refresh_token }),
      });
      if (!r.ok) return;
      const j = await r.json();
      sess = {
        access_token: j.access_token,
        refresh_token: j.refresh_token,
        expires_at: Date.now() + (j.expires_in || 3600) * 1000,
        email: j.user?.email || sess.email,
      };
      const saved = await idbUpdate('local/session', cur => cur?.data?.access_token === previous
        ? { ...cur, data: sess, updatedAt: Date.now() } : null);
      if (!saved) return;
    }
    const headers = { apikey: supa.key, Authorization: `Bearer ${sess.access_token}`, 'Content-Type': 'application/json' };
    for (const d of docs) {
      const url = `${supa.url}/rest/v1/docs?select=id,data,updated_at,synced_at`;
      const filter = '&id=eq.' + encodeURIComponent(d.id);
      const check = await bgFetch(url + filter, { headers });
      if (!check.ok) continue;
      const [remote] = await check.json();
      // لو نسخة الخادم اتغيرت، سيب الدمج للصفحة. ما نرفعش مستند كامل فوقها من الخلفية.
      if (remote && (!remote.synced_at || (remote.synced_at !== d.syncedAt &&
          (!d.base || canonical(d.base) !== canonical(remote.data))))) continue;
      const body = { data: d.data, updated_at: Math.max(d.updatedAt, +(remote?.updated_at || 0) + 1) };
      const path = remote ? filter + '&synced_at=eq.' + encodeURIComponent(remote.synced_at) : '';
      const res = await bgFetch(url + path, {
        method: remote ? 'PATCH' : 'POST',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify(remote ? { ...body, synced_at: 'now' } : { ...body, id: d.id }),
      });
      if (!res.ok) continue;
      const [row] = await res.json();
      if (!row?.synced_at || row.id !== d.id || +row.updated_at !== body.updated_at ||
          canonical(row.data) !== canonical(d.data)) continue;
      await idbUpdate(d.id, cur => cur?.updatedAt === d.updatedAt && cur.dirty && canonical(cur.data) === canonical(d.data)
        ? { id: d.id, data: d.data, updatedAt: body.updated_at, syncedAt: row.synced_at, dirty: 0 }
        // اتعدّل والرد في السكة: التعديل الجديد مبني على اللي اترفع (زي rebase في js/sync.js)
        : cur?.dirty && cur.syncedAt === d.syncedAt && canonical(cur.base) === canonical(d.base)
          ? { ...cur, base: d.data, syncedAt: row.synced_at } : null);
    }
  } catch { /* محفوظة في IndexedDB وهتترفع أول ما التطبيق يفتح */ }
}

async function showTodayTasksNotif(items, today, { silent = true } = {}) {
  const open = openTodayTasks(items, today);
  if (!open.length) return false;
  const shown = open.slice(0, 5);
  const lines = shown.map((t) => `${t.pri ? '⚑' : '•'} ${t.t}`);
  if (open.length > shown.length) lines.push(`+${toAr(open.length - shown.length)} مهام تانية`);
  await self.registration.showNotification(`مهام النهارده (${toAr(open.length)})`, {
    body: lines.join('\n'),
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: 'today-tasks',
    renotify: !silent,
    silent,
    requireInteraction: true,
    actions: [
      { action: 'done-task', title: '✓ خلّصت أول مهمة' },
      { action: 'open-tasks', title: 'افتح المهام' },
    ],
    data: { kind: 'tasks', today, firstId: open[0].id, firstDue: open[0].due, firstTitle: open[0].t, url: './?open=tasks' },
  });
  return true;
}

async function completeTaskFromNotif({ firstId, today: shownDay, firstTitle, firstDue, body }) {
  const setDoc = await idbGet('list/settings');
  const dayStart = [3, 4, 5].includes(+setDoc?.data?.dayStart) ? +setDoc.data.dayStart : 4;
  const today = dayKeyNow(dayStart);
  if (!firstId || shownDay !== today) return openApp('./?open=tasks');
  let target;
  const nextDoc = await idbUpdate('list/tasks', doc => {
    const items = doc?.data?.items || [];
    target = openTodayTasks(items, today).find(t => t.id === firstId);
    if (!target) return null;
    // الإصدارات القديمة من دالة الإرسال كانت بتبعت العنوان في أول سطر فقط.
    if (firstDue == null ? body?.split('\n')[0] !== `${target.pri ? '⚑' : '•'} ${target.t}`
      : target.due !== firstDue || target.t !== firstTitle) return null;
    if (!doc.dirty) doc.base = structuredClone(doc.data);
    target.done = true;
    target.dAt = Date.now();
    target.dDay = today; // زي ما الصفحة بتعمل: اليوم المنطقي بيتثبّت وقت الإنجاز
    return { ...doc, updatedAt: Math.max(Date.now(), (doc.updatedAt || 0) + 1), dirty: 1 };
  });
  if (!nextDoc) return;
  const { items } = nextDoc.data;
  const hasMore = await showTodayTasksNotif(items, today);
  if (!hasMore) {
    await self.registration.showNotification('عاش! خلّصت كل مهام النهارده ✓', {
      body: `اتشطبت «${target.t}» — يومك فاضي من المهام دلوقتي.`,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      dir: 'rtl',
      lang: 'ar',
      tag: 'today-tasks-done',
      silent: true,
      data: { url: './?open=tasks' },
    });
  }
  await notifyClients({ type: 'waraqa-updated', id: 'list/tasks' });
  await bgPushDocs([nextDoc]);
}

async function completeHabitFromNotif({ k, today, title, rem }) {
  if (!k) return;
  const setDoc = await idbGet('list/settings');
  const dayStart = [3, 4, 5].includes(+setDoc?.data?.dayStart) ? +setDoc.data.dayStart : 4;
  const habit = setDoc?.data?.habits?.find(h => h.k === k && h.on !== false);
  if (today !== dayKeyNow(dayStart) || !habit?.rem || title !== `وقت ${habit.n}` ||
      (rem != null && rem !== habit.rem)) return openApp('./?open=day');
  const id = `day/${today}`;
  const nextDoc = await idbUpdate(id, doc => {
    const answer = doc?.data?.[k];
    if (answer != null && answer !== 0 && answer !== '') return null;
    const base = doc?.dirty ? doc.base : (doc?.data ?? null);
    return { ...doc, id, base, data: { ...doc?.data, [k]: 2 }, updatedAt: Math.max(Date.now(), (doc?.updatedAt || 0) + 1), dirty: 1 };
  });
  if (!nextDoc) return;
  await notifyClients({ type: 'waraqa-updated', id });
  await bgPushDocs([nextDoc]);
}

/**
 * زرار في تنبيه السطر («خلصته»، و«عملت حتة»، و«تمام، اقفل يومي»): التطبيق نفسه هو اللي بينفّذ، عشان الخطوة والوقت
 * والحد الأدنى يمشوا مع بعض و«رجّع» تفضل قدامك. الطلب بيتكتب في مخزن الجهاز ومرة واحدة بس، فمفيش لينك بيعمل حاجة لوحده.
 */
async function lineFromNotif(act, d) {
  await idbUpdate('local/lineAct', () => ({
    id: 'local/lineAct', data: { act, today: d.today, at: d.at || 0, t: d.t || '', ts: Date.now() }, updatedAt: Date.now(), dirty: 0,
  }));
  return openApp('./?open=quick');
}

async function openApp(relUrl = './') {
  const full = new URL(relUrl, self.registration.scope).href;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const c of list) {
    if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
      await c.focus();
      c.postMessage({ type: 'waraqa-nav', url: full });
      return;
    }
  }
  if (self.clients.openWindow) await self.clients.openWindow(full);
}

async function allowPush() {
  return !!(await idbGet('local/session'))?.data?.access_token &&
    !(await idbGet('local/notificationPrefs'))?.data?.pushOff;
}

self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    if (!await allowPush()) return;
    let p = {};
    try { p = e.data ? e.data.json() : {}; } catch { p = { body: e.data?.text?.() || '' }; }
    noBadge();
    await self.registration.showNotification(p.title || 'ورقة اليوم', {
      body: p.body || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      dir: 'rtl',
      lang: 'ar',
      tag: p.tag || 'waraqa-push',
      renotify: p.kind !== 'tasks',
      silent: !!p.silent,
      requireInteraction: p.kind === 'tasks' || p.kind === 'habit',
      actions: Array.isArray(p.actions) ? p.actions : [],
      data: { ...p, remote: true },
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil((async () => {
    if ((await idbGet('local/notificationPrefs'))?.data?.paused || (d.remote && !await allowPush())) return;
    if (e.action === 'done-task' && d.kind === 'tasks') return completeTaskFromNotif(d);
    if (e.action === 'done-habit' && d.kind === 'habit') return completeHabitFromNotif(d);
    const act = { 'line-done': 'done', 'line-part': 'part', 'line-close': 'close' }[e.action];
    if (act && (d.kind === 'run' || d.kind === 'close')) return lineFromNotif(act, d);
    if (e.action === 'open-tasks') return openApp('./?open=tasks');
    if (e.action === 'open-newtask') return openApp('./?open=newtask');
    return openApp(d.url || './');
  })());
});
