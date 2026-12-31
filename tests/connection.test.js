// الاتصال اللي بيقطع في النص: قاعدة البيانات بتتقفل من المتصفح، والطلب اللي مابيردش.
// قبل كده الاتنين كانوا بيوقفوا الحفظ أو المزامنة لحد ما تقفل التطبيق وتفتحه.
// شغّلها لوحدها بـ: node --test tests/connection.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const disk = new Map();
const opened = [];
let failOpen = false;
globalThis.indexedDB = {
  open() {
    const request = {};
    if (failOpen) {
      request.error = new Error('open-failed');
      queueMicrotask(() => request.onerror());
      return request;
    }
    const db = {
      closed: false,
      close() { this.closed = true; },
      transaction() {
        if (this.closed) throw Object.assign(new Error('The database connection is closing.'), { name: 'InvalidStateError' });
        const t = {};
        t.objectStore = () => ({
          get(id) { const r = {}; queueMicrotask(() => r.onsuccess?.({ target: { result: structuredClone(disk.get(id)) } })); return r; },
          getAll() { const r = {}; queueMicrotask(() => r.onsuccess?.({ target: { result: [...disk.values()] } })); return r; },
          put(d) { disk.set(d.id, structuredClone(d)); },
        });
        setTimeout(() => t.oncomplete?.(), 2);
        return t;
      },
    };
    opened.push(db);
    request.result = db;
    queueMicrotask(() => request.onsuccess());
    return request;
  },
};

const { getDoc, putDoc, changeDocs, isMemoryOnly } = await import('../js/db.js');
const { configure, syncNow, callFunction, QUOTA, TIMEOUT } = await import('../js/sync.js');
const { state } = await import('../js/store.js');
const { aiError } = await import('../js/ai.js');
const doc = (id, data) => ({ id, data, updatedAt: 1, dirty: 1 });

test('لو المتصفح قفل قاعدة البيانات: الحفظ اللي بعدها بيفتحها تاني لوحده', async () => {
  assert.equal(await putDoc(doc('day/2026-12-30', { mood: 3 })), true);
  assert.equal(opened.length, 1);
  opened[0].closed = true; // اتقفلت من غير ما تقول
  assert.equal(await putDoc(doc('day/2026-12-31', { mood: 4 }), { durable: true }), true);
  assert.equal((await getDoc('day/2026-12-31')).data.mood, 4);
  assert.equal(opened.length, 2);

  opened[1].closed = true;
  opened[1].onclose(); // وقالت إنها اتقفلت
  const [row] = await changeDocs(['day/2026-12-31'], (docs) => [{ ...docs.get('day/2026-12-31'), data: { mood: 5 } }]);
  assert.equal(row.data.mood, 5);
  assert.equal(disk.get('day/2026-12-31').data.mood, 5);
  assert.equal(opened.length, 3);

  // تبويب تاني محتاج القاعدة: بنسيبها له، والحفظ الجاي بيفتحها من جديد
  opened[2].onversionchange();
  assert.equal(opened[2].closed, true);
  assert.equal((await getDoc('day/2026-12-30')).data.mood, 3);
});

test('لو القاعدة اشتغلت قبل كده وفشل فتحها مرة: مفيش تحويل للذاكرة، والمحاولة الجاية بتنفع', async () => {
  opened.at(-1).onclose();
  failOpen = true;
  assert.equal(await putDoc(doc('day/2027-01-01', { mood: 1 })), false);
  assert.equal(isMemoryOnly(), false);
  failOpen = false;
  assert.equal(await putDoc(doc('day/2027-01-01', { mood: 2 })), true);
  assert.equal(disk.get('day/2027-01-01').data.mood, 2);
});

test('طلب مابيردش: المزامنة بتقف عند المهلة وتقدر تشتغل تاني، والتقرير بيقول اتأخر', async () => {
  configure('https://fake.supabase.co', 'k');
  disk.clear();
  await putDoc({ id: 'local/session', data: { access_token: 'a', refresh_token: 'r', expires_at: Date.now() + 36e5, email: 't' }, updatedAt: 1, dirty: 0 });
  await putDoc({ id: 'local/resync-v1', data: { at: 1 }, updatedAt: 1, dirty: 0 });
  await putDoc({ id: 'local/resync-v2', data: { at: 1 }, updatedAt: 1, dirty: 0 });
  const real = { ...TIMEOUT };
  assert.ok(real.sync >= 30_000 && real.fn > 60_000); // الدالة نفسها ممكن تاخد دقيقة
  Object.assign(TIMEOUT, { sync: 40, fn: 40 });
  const alive = setInterval(() => {}, 1000);
  globalThis.fetch = (_url, { signal } = {}) => new Promise((_ok, no) => { signal?.addEventListener('abort', () => no(signal.reason)); });
  assert.equal(await Promise.race([syncNow(), new Promise((r) => setTimeout(r, 1500, 'hung'))]), 'offline');
  const e = await callFunction('report', {}).then(() => null, (x) => x);
  assert.match(aiError(e), /اتأخر/);

  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => '[]' });
  await syncNow();
  assert.equal(state.sync, 'ok');
  Object.assign(TIMEOUT, real);
  clearInterval(alive);
});

test('حد الطلبات واحد في الصفحة والخلفية، ومكفّي يوم كله تسجيل', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.equal(+/const QUOTA = (\d+);/.exec(sw)[1], QUOTA);
  assert.ok(QUOTA >= 3 * 500); // كل حفظة بتاخد حوالي ٣ طلبات
});
