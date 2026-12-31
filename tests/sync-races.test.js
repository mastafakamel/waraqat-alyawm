// المزامنة وإنت بتعدّل في نفس اللحظة: سيرفر مزيّف بيرتّب مفاتيح الـ JSON زي Postgres (jsonb)،
// وبيسمح لنا نعدّل «في النص» بين ما السيرفر حفظ وبين ما الرد وصل.
// شغّلها لوحدها بـ: node --test tests/sync-races.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const { configure, syncNow, callFunction, info } = await import('../js/sync.js');
const S = await import('../js/store.js');
const { getDoc, putDoc } = await import('../js/db.js');
const { state } = S;

const jsonb = (v) => Array.isArray(v) ? v.map(jsonb) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map((k) => [k, jsonb(v[k])])) : v;
const rows = new Map();
let seq = 0;
let afterWrite = null; // بيشتغل بعد ما السيرفر حفظ، وقبل ما الرد يوصل
let refresh = null;
const stamp = () => new Date(Date.UTC(2027, 0, 1) + (seq += 1) * 1000).toISOString();
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const u = new URL(url), b = body ? JSON.parse(body) : {};
  if (u.pathname === '/auth/v1/token') return refresh();
  if (u.pathname !== '/rest/v1/docs') return reply({ ok: true });
  if (method === 'POST') {
    const out = b.map((d) => ({ ...d, data: jsonb(d.data), synced_at: stamp() }));
    for (const r of out) rows.set(r.id, r);
    const hook = afterWrite; afterWrite = null; await hook?.();
    return reply(out, 201);
  }
  if (method === 'PATCH') {
    const id = u.searchParams.get('id').slice(3);
    const r = { id, data: jsonb(b.data), updated_at: b.updated_at, synced_at: stamp() };
    rows.set(id, r);
    const hook = afterWrite; afterWrite = null; await hook?.();
    return reply([r]);
  }
  const ids = u.searchParams.get('id')?.match(/^in\.\((.*)\)$/);
  if (ids) return reply([...rows.values()].filter((d) => ids[1].split(',').includes(d.id)));
  const since = u.searchParams.get('synced_at')?.replace(/^gt\./, '') || '9';
  return reply([...rows.values()].filter((d) => d.synced_at > since).sort((a, c) => a.synced_at.localeCompare(c.synced_at)));
};
const session = (over = {}) => putDoc({ id: 'local/session', data: { access_token: 'a1', refresh_token: 'r1', expires_at: Date.now() + 36e5, email: 'me', ...over }, updatedAt: 1, dirty: 0 });
/** جهاز تاني كتب المستند ده على السيرفر. */
const elsewhere = (id, data) => rows.set(id, { id, data: jsonb(data), updated_at: Date.now() + 5000, synced_at: stamp() });

configure('https://fake.supabase.co', 'k');
await session();
await S.loadLists();
await S.loadDay('2027-01-04');

test('المزامنة: مهمة اتزامنت وبعدين اتمسحت أو اتعدّلت: مفيش تعارض كداب بسبب ترتيب مفاتيح السيرفر', async () => {
  const id = S.addTask('أكلّم الدكتور', { due: '2027-01-04', pri: true });
  await syncNow();
  assert.equal(state.sync, 'ok');
  S.removeItem('tasks', id);
  assert.equal(await S.flush(), true);
  assert.notEqual(state.status, 'conflict');
  await syncNow();
  assert.deepEqual(rows.get('list/tasks').data.items, []);
});

test('المزامنة: مسح مصروف والرد لسه في السكة مابيرجّعهوش', async () => {
  S.setK('exp', [{ id: 'x1', a: 100, w: 'غدا' }]);
  await S.flush();
  afterWrite = async () => { S.setK('exp', ''); await S.flush(); };
  await syncNow();
  await syncNow();
  assert.equal(state.sync, 'ok');
  assert.equal(state.day.exp, undefined);
  assert.equal(rows.get('day/2027-01-04').data.exp, undefined);

  // وتعديل نص كلمة في نفس اللحظة مابيعملش تعارض
  S.setK('top', 'واحد');
  await S.flush();
  afterWrite = async () => { S.setK('top', 'اتنين'); await S.flush(); };
  await syncNow();
  await syncNow();
  assert.equal(state.sync, 'ok');
  assert.equal(rows.get('day/2027-01-04').data.top, 'اتنين');
});

test('المزامنة: نصّين نفس الساعة من جهازين: الاتنين بيفضلوا', async () => {
  S.setK('hrs', { 9: { c: 'work', b: { c: 'learn' } }, 10: { c: 'rest', t: 'قهوة' } });
  await syncNow();
  const day = rows.get('day/2027-01-04').data;
  elsewhere('day/2027-01-04', { ...day, hrs: { ...day.hrs, 9: { c: 'rest', b: { c: 'learn' } } } }); // اللابتوب: ٩:٠٠ راحة
  S.setK('hrs', { 9: { c: 'work' }, 10: { c: 'rest', t: 'قهوة' } }); // الموبايل: ٩:٣٠ شغل
  await syncNow();
  assert.equal(state.sync, 'ok');
  assert.deepEqual(state.day.hrs, { 9: { c: 'rest', b: { c: 'work' } }, 10: { c: 'rest', t: 'قهوة' } });
  assert.deepEqual(rows.get('day/2027-01-04').data.hrs, jsonb(state.day.hrs));
});

test('الجلسة: الخلفية جدّدت الجلسة في نفس اللحظة: الصفحة بتكمّل بالجديدة ومابتخرجكش', async () => {
  for (const refused of [false, true]) {
    await session({ access_token: 'old', expires_at: 1 });
    refresh = async () => {
      await session({ access_token: 'from-sw', refresh_token: 'r2' });
      return refused ? reply({ error_code: 'refresh_token_already_used', msg: 'used' }, 400)
        : reply({ access_token: 'mine', refresh_token: 'r3', expires_in: 3600, user: { email: 'me' } });
    };
    await syncNow();
    assert.equal(state.sync, 'ok');
    assert.equal((await getDoc('local/session')).data.access_token, 'from-sw');
  }
});

test('الجلسة: لو خلصت وإنت بتطلب تقرير، الإعدادات بتقول «ادخل» على طول', async () => {
  await session({ access_token: 'old', expires_at: 1 });
  info.email = 'me';
  refresh = async () => reply({ error_code: 'refresh_token_not_found', msg: 'gone' }, 400);
  await assert.rejects(callFunction('report', {}), (e) => e.signedOut === true);
  assert.equal(state.sync, 'signedout');
  assert.equal(info.email, '');
});

test('قاعدتين للأسبوع من تبويبين: الكاش القديم مابيمسحش اللي اتكتب من التبويب التاني', async () => {
  const id = 'day/2027-02-06';
  const was = { next: ['أ', '', ''] };
  await putDoc({ id, data: { rvw: { next: ['أ', 'من تبويب تاني', ''] }, mood: '4' }, updatedAt: 5, dirty: 1 });
  assert.equal(await S.setManyOn('2027-02-06', { rvw: { next: ['أ', '', 'قاعدة تالتة'] } }, undefined, { rvw: was }), true);
  assert.deepEqual((await getDoc(id)).data, { rvw: { next: ['أ', 'من تبويب تاني', 'قاعدة تالتة'] }, mood: '4' });
  // نفس الخانة في الاتنين: اللي كتبته دلوقتي، ومن غير ما الحفظ يقف
  assert.equal(await S.setManyOn('2027-02-06', { rvw: { next: ['ج', '', ''] } }, undefined, { rvw: was }), true);
  assert.equal((await getDoc(id)).data.rvw.next[0], 'ج');
});
