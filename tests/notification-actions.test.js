import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { keyOf, HABIT_NO } from '../js/logic.js';
import { QUOTA } from '../js/sync.js';

// شغّل نفس معالجات عامل الخدمة مع تخزين وإشعارات محلية للاختبار.
function worker(respond) {
  const docs = new Map(), events = {}, shown = [], uploads = [];
  const sw = vm.createContext({
    URL, structuredClone, self: {
      location: 'https://example.test/sw.js',
      addEventListener: (name, fn) => { events[name] = fn; },
      registration: { scope: 'https://example.test/', showNotification: (...args) => shown.push(args) },
      clients: { matchAll: async () => [] },
    },
    fetch: async (url, init) => {
      uploads.push(url);
      if (respond) return respond(url, init);
      return Response.json([]);
    },
  });
  vm.runInContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), sw);
  sw.idbGet = async id => structuredClone(docs.get(id));
  sw.idbUpdate = async (id, fn) => {
    const next = fn(structuredClone(docs.get(id)));
    if (next) docs.set(id, structuredClone(next));
    return next;
  };
  const put = (id, data) => docs.set(id, { id, data, updatedAt: 1, dirty: 0 });
  const fire = (name, args) => new Promise((resolve, reject) =>
    events[name]({ ...args, waitUntil: p => p.then(resolve, reject) }));
  const click = data => fire('notificationclick', {
    action: data.kind === 'tasks' ? 'done-task' : 'done-habit', notification: { data, close() {} },
  });
  const line = (action, data) => fire('notificationclick', { action, notification: { data, close() {} } });
  const push = () => fire('push', { data: { json: () => ({ title: 'private' }) } });
  return { docs, put, click, line, push, shown, uploads, today: sw.dayKeyNow() };
}

test('إشعار مهمة قديمة أو مكررة لا ينجز مهمة تانية ولا مهمة اتأجلت', async () => {
  const { docs, put, click, today, shown } = worker();
  const data = { kind: 'tasks', firstId: 'a', today, firstDue: today, firstTitle: 'A' };
  const a = { id: 'a', t: 'A', due: today };
  const b = { id: 'b', t: 'B', due: today };
  for (const change of [{ done: true }, { due: '2099-12-01' }, { t: 'new' }, { id: 'other' }]) {
    put('list/tasks', { items: [{ ...a, ...change }, b] });
    await click(data);
    assert.equal(docs.get('list/tasks').dirty, 0);
  }
  put('list/tasks', { items: [a, b] });
  await click({ ...data, today: '2000-01-01' });
  await click({ ...data, firstId: null });
  assert.equal(docs.get('list/tasks').dirty, 0);
  await click(data);
  await click(data);
  const [first, second] = docs.get('list/tasks').data.items;
  assert.ok(first.done && !second.done);
  assert.equal(shown.length, 1);
  assert.equal(shown[0][1].data.firstId, 'b');
});

test('إشعار العادة يحترم لأ والجزئي والتجميد وتغيير اليوم والضغط مرتين', async () => {
  const { docs, put, click, today } = worker();
  const id = 'day/' + today;
  const habit = { k: 'wird', n: 'الورد', rem: '08:30' };
  const data = { kind: 'habit', today, title: 'وقت الورد', k: 'wird', rem: habit.rem };
  put('list/settings', { habits: [habit] });
  for (const wird of [HABIT_NO, 1, 2]) {
    put(id, { wird });
    await click(data);
    assert.equal(docs.get(id).dirty, 0);
    assert.equal(docs.get(id).data.wird, wird);
  }
  put(id, { mood: 5 });
  await click({ ...data, today: '2001-01-01' });
  assert.ok(!docs.has('day/2001-01-01'));
  await click({ ...data, k: 'mood' });
  put('list/settings', { habits: [{ ...habit, on: false }] });
  await click(data);
  assert.equal(docs.get(id).dirty, 0);
  put('list/settings', { habits: [habit] });
  await click(data);
  const saved = docs.get(id);
  await click(data);
  assert.equal(docs.get(id), saved);
  assert.deepEqual(saved.data, { mood: 5, wird: 2 });
});

test('لا تظهر رسائل الخلفية بعد الخروج أو إيقاف الاشتراك على الجهاز', async () => {
  const { put, push, shown } = worker();
  await push();
  put('local/session', { access_token: 'test' });
  await push();
  put('local/notificationPrefs', { pushOff: true });
  await push();
  assert.equal(shown.length, 1);
});

test('الخلفية ترفع بشرط النسخة وتتوقف لو سبقها جهاز تاني', async () => {
  for (const changed of [true, false]) {
    const token = '2026-12-18T11:25:00.123456+00:00';
    const id = 'list/tasks';
    const { put, click, today, uploads, docs } = worker((url, init) => {
      if (!init.method) return Response.json([{ id, synced_at: changed ? 'later' : token, updated_at: 8 }]);
      if (init.method !== 'PATCH' || new URL(url).searchParams.get('synced_at') !== 'eq.' + token) return Response.json([]);
      return Response.json([{ ...JSON.parse(init.body), id, synced_at: '2026-12-18T11:30:00+00:00' }]);
    });
    put('local/session', { access_token: 'test', expires_at: Date.now() + 300000 });
    put('local/supa', { url: 'https://example.test', key: 'test' });
    put(id, { items: [{ id: 'a', due: today, t: 'A' }] });
    docs.get(id).syncedAt = token;
    await click({ kind: 'tasks', firstId: 'a', today, firstDue: today, firstTitle: 'A' });
    assert.equal(uploads.length, changed ? 1 : 2);
    assert.equal(docs.get(id).dirty, Number(changed));
    if (changed) assert.ok(!docs.get(id).base.items[0].done);
  }
});

test('الخلفية تحترم الحصة المشتركة وتحتفظ بالتعديل عند فشل تأكيد الرفع', async () => {
  for (const n of [QUOTA - 2, QUOTA - 1, QUOTA]) {
    const { put, click, today, uploads, docs } = worker();
    put('local/quota', { day: keyOf(new Date()), n });
    put('local/session', { access_token: 'test', expires_at: Date.now() + 300000 });
    put('local/supa', { url: 'https://example.test', key: 'test' });
    put('list/tasks', { items: [{ id: 'a', due: today, t: 'A' }] });
    await click({ kind: 'tasks', firstId: 'a', today, firstDue: today, firstTitle: 'A' });
    assert.equal(uploads.length, QUOTA - n);
    assert.equal(docs.get('local/quota').data.n, QUOTA);
    assert.equal(docs.get('list/tasks').dirty, 1);
  }
});

test('زرار تنبيه السطر: بيسيب الطلب للتطبيق ويفتحه، ومابيلمسش اليوم بنفسه', async () => {
  const { docs, put, today, line } = worker();
  put(`day/${today}`, { run: { at: 5, t: 'فيديو ١٠' } });
  await line('line-done', { kind: 'run', today, at: 5 });
  assert.equal(docs.get(`day/${today}`).dirty, 0);
  const { act, at, today: on } = docs.get('local/lineAct').data;
  assert.deepEqual([act, at, on], ['done', 5, today]);
  docs.delete('local/lineAct');
  await line('line-close', { kind: 'habit', today });
  assert.ok(!docs.has('local/lineAct'), 'زرار مش بتاع النوع ده');
});
