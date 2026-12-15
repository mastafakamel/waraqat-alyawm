// اختبار المزامنة ضد سيرفر Supabase مزيّف جوه الاختبار.
// السيرفر بيفهم نفس الطلبات (حساب جديد، والدخول بالباسورد، وput_docs، والسحب)، وبيكتب المستند بس لو updated_at أحدث، زي الـ SQL بالظبط.
// IndexedDB مش موجود في Node، فـ db.js بيشتغل من الذاكرة لوحده.
import { test } from 'node:test';
import assert from 'node:assert/strict';

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const { configure, signUp, signIn, syncNow, signOut, info } = await import('../js/sync.js');
const { state, setK, flush, loadDay, hooks } = await import('../js/store.js');
const { getDoc, putDoc } = await import('../js/db.js');

// ---------- السيرفر المزيّف ----------
const server = { docs: new Map(), seq: 0, users: new Map(), signupsOpen: true, confirmEmail: false, calls: [] };
const stamp = () => new Date(Date.UTC(2026, 10, 20) + (server.seq += 1) * 1000).toISOString();
const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });

globalThis.fetch = async (url, { method = 'GET', headers = {}, body } = {}) => {
  const u = new URL(url);
  const b = body ? JSON.parse(body) : {};
  server.calls.push(`${method} ${u.pathname}`);
  assert.equal(headers.apikey, 'anon-test');
  const session = (email) => json({ access_token: 'acc', refresh_token: 'ref', expires_in: 3600, user: { email } });
  if (u.pathname === '/auth/v1/signup') {
    if (!server.signupsOpen) return json({ code: 422, error_code: 'signup_disabled', msg: 'Signups not allowed for this instance' }, 422);
    if (server.users.has(b.email)) return json({ code: 422, error_code: 'user_already_exists', msg: 'User already registered' }, 422);
    server.users.set(b.email, b.password);
    return server.confirmEmail ? json({ id: 'u1', email: b.email }) : session(b.email); // لو التأكيد شغال: مفيش جلسة
  }
  if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
    if (server.users.get(b.email) !== b.password) return json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    return session(b.email);
  }
  assert.equal(headers.Authorization, 'Bearer acc'); // باقي الطلبات لازم بالجلسة
  if (u.pathname === '/rest/v1/rpc/put_docs') {
    for (const d of b.p_docs) {
      if (!/^(day\/\d{4}-\d{2}-\d{2}|list\/[a-z]{1,24})$/.test(d.id)) continue;
      const cur = server.docs.get(d.id);
      if (!cur || cur.updated_at < d.updated_at) server.docs.set(d.id, { ...d, synced_at: stamp() });
    }
    return { ok: true, status: 204, json: async () => null, text: async () => '' };
  }
  if (u.pathname === '/rest/v1/docs') {
    const since = u.searchParams.get('synced_at').replace(/^gt\./, '');
    const rows = [...server.docs.values()].filter((d) => d.synced_at > since).sort((a, c) => (a.synced_at < c.synced_at ? -1 : 1));
    return json(rows);
  }
  return json({ msg: 'not found' }, 404);
};

configure('https://fake.supabase.co', 'anon-test');

test('المزامنة: الدخول بالكود، والرفع، والسحب، وآخر تعديل يكسب', async () => {
  await loadDay('2026-11-20');

  // من غير دخول: المزامنة مابتعملش حاجة
  await syncNow();
  assert.equal(state.sync, 'signedout');

  // لو "Confirm email" لسه شغال في Supabase: الحساب بيتعمل من غير جلسة، والرسالة بتقول اقفله
  server.confirmEmail = true;
  await assert.rejects(signUp('other@example.com', 'pass-12345'), (e) => e.code === 'confirm_on');
  server.confirmEmail = false;

  // دخول قبل ما يبقى فيه حساب: غلط
  await assert.rejects(signIn('me@example.com', 'pass-12345'), (e) => e.code === 'invalid_credentials');

  // بيانات قبل الدخول، وبعدين الحساب الجديد بيرفعها كلها
  setK('mood', 4);
  await flush();
  await signUp('me@example.com', 'pass-12345');
  assert.equal(state.sync, 'ok');
  assert.equal(info.email, 'me@example.com');
  assert.deepEqual(server.docs.get('day/2026-11-20').data, { mood: 4 });
  assert.equal((await getDoc('day/2026-11-20')).dirty, 0); // اترفع خلاص

  // جهاز تاني عدّل نفس اليوم بعدين (أحدث) → السحب بياخده، والشاشة بتتحدّث
  server.docs.set('day/2026-11-20', { id: 'day/2026-11-20', data: { mood: 2, top: 'من اللابتوب' }, updated_at: Date.now() + 60_000, synced_at: stamp() });
  // ومهمة جديدة من الجهاز التاني
  server.docs.set('list/tasks', { id: 'list/tasks', data: { items: [{ id: 't1', t: 'من اللابتوب', due: '', done: false, at: 1 }] }, updated_at: Date.now() + 60_000, synced_at: stamp() });
  await syncNow();
  assert.deepEqual(state.day, { mood: 2, top: 'من اللابتوب' });
  assert.equal(state.tasks[0].t, 'من اللابتوب');

  // نسخة قديمة على السيرفر مش هتمسح تعديل أحدث على الجهاز
  setK('mood', 5);
  await flush();
  const mine = (await getDoc('day/2026-11-20')).updatedAt;
  server.docs.set('day/2026-11-20', { id: 'day/2026-11-20', data: { mood: 1 }, updated_at: mine - 5000, synced_at: stamp() });
  await syncNow();
  assert.equal(state.day.mood, 5); // المحلي أحدث: فضل
  assert.equal(server.docs.get('day/2026-11-20').data.mood, 5); // واترفع للسيرفر

  // الجلسة ماتترفعش أبداً
  assert.ok(![...server.docs.keys()].some((id) => id.startsWith('local/')));

  // الخروج: البيانات بتفضل على الجهاز
  await signOut();
  assert.equal(state.sync, 'signedout');
  assert.equal(state.day.mood, 5);
  assert.equal(await getDoc('local/session').then((d) => d?.data ?? null), null);

  // نفس الإيميل تاني كحساب جديد: موجود بالفعل. والباسورد الغلط مرفوض. والصح بيدخّل
  await assert.rejects(signUp('me@example.com', 'pass-12345'), (e) => e.code === 'user_already_exists');
  await assert.rejects(signIn('me@example.com', 'wrong-pass'), (e) => e.status === 400);
  await signIn('me@example.com', 'pass-12345');
  assert.equal(state.sync, 'ok');

  // بعد ما نقفل التسجيل في Supabase: محدش يقدر يعمل حساب
  server.signupsOpen = false;
  await assert.rejects(signUp('stranger@example.com', 'pass-12345'), (e) => e.code === 'signup_disabled');
  await signOut();
});

test('حد الاستخدام في اليوم بيوقف المزامنة', async () => {
  await putDoc({ id: 'local/session', data: { access_token: 'acc', refresh_token: 'ref', expires_at: Date.now() + 3_600_000, email: 'me@example.com' }, updatedAt: 1, dirty: 0 });
  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  await putDoc({ id: 'local/quota', data: { day: key, n: 400 }, updatedAt: 1, dirty: 0 });
  const before = server.calls.length;
  await syncNow();
  assert.equal(state.sync, 'capped');
  assert.equal(server.calls.length, before); // ولا طلب راح للسيرفر
});

test('الأهداف اللي put_docs القديم رماها بتترفع مرة واحدة بس بعد التحديث', async () => {
  await putDoc({ id: 'local/quota', data: { day: '', n: 0 }, updatedAt: 1, dirty: 0 });
  await putDoc({ id: 'local/resync-v1', data: null, updatedAt: 1, dirty: 0 }); // جهاز لسه ماعملهاش
  // الجهاز فاكر إنها اترفعت (dirty = 0)، بس السيرفر القديم ماحفظهاش
  await putDoc({ id: 'list/goals', data: { items: [{ id: 'g1', n: 'هدف الفترة' }] }, updatedAt: 5, dirty: 0 });
  server.docs.delete('list/goals');

  await syncNow();
  assert.equal(state.sync, 'ok');
  assert.deepEqual(server.docs.get('list/goals').data, { items: [{ id: 'g1', n: 'هدف الفترة' }] });
  assert.equal((await getDoc('list/goals')).dirty, 0);

  // المزامنة اللي بعدها مابترفعهاش تاني
  const puts = () => server.calls.filter((c) => c.endsWith('/put_docs')).length;
  const before = puts();
  await syncNow();
  assert.equal(puts(), before);
});

// أرقام الأهداف بتتحسب من كاش الأيام في main.js. لو المزامنة سحبت أيام من جهاز تاني ومحدش قاله،
// الأرقام بتفضل قديمة لحد ما التطبيق يتقفل ويتفتح (حصل بعد الدخول: هدف الإنجليزي فضل ٠ من ٣٠).
test('لما المزامنة تسحب أيام جديدة بتقول لـ main.js عشان أرقام الأهداف تتحدّث', async () => {
  await putDoc({ id: 'local/quota', data: { day: '', n: 0 }, updatedAt: 1, dirty: 0 });
  let calls = 0;
  hooks.daysPulled = () => { calls += 1; };

  // جه قايمة بس من غير أيام: مفيش داعي تتنادى
  server.docs.set('list/ideas', { id: 'list/ideas', data: { items: [] }, updated_at: Date.now() + 60_000, synced_at: stamp() });
  await syncNow();
  assert.equal(calls, 0);

  // يوم تاني غير المفتوح، متسجّل على جهاز تاني
  server.docs.set('day/2026-11-18', { id: 'day/2026-11-18', data: { engm: 90 }, updated_at: Date.now() + 60_000, synced_at: stamp() });
  await syncNow();
  assert.equal(calls, 1);

  hooks.daysPulled = null;
});

test('كتابة بتترفع وكتابة بتتسحب لوحدها، والمحلي مابيطلعش وعلامة المسح بتفضل', async () => {
  const { journalId, journalEntry, journalTombstone } = await import('../js/journal.js');
  const { journal, loadJournal } = await import('../js/journal-store.js');
  await putDoc({ id: 'local/session', data: { access_token: 'acc', refresh_token: 'ref', expires_at: Date.now() + 3_600_000 }, updatedAt: 1, dirty: 0 });
  await putDoc({ id: 'local/quota', data: { day: '', n: 0 }, updatedAt: 1, dirty: 0 });
  const mine = journalId(), remote = journalId(), device = journalId('entry', 'device');
  const data = journalEntry(null, { text: 'كتابة', day: '2026-12-15' }, 100);
  await putDoc({ id: mine, data, updatedAt: 100, dirty: 1 });
  await putDoc({ id: device, data, updatedAt: 100, dirty: 1 });
  server.docs.set(remote, { id: remote, data, updated_at: 100, synced_at: stamp() });
  hooks.journalChanged = loadJournal;
  try {
    await syncNow();
    assert.equal(state.sync, 'ok');
    assert.deepEqual(server.docs.get(mine).data, data);
    assert.equal((await getDoc(mine)).dirty, 0);
    assert.equal(server.docs.has(device), false);
    assert.deepEqual((await getDoc(remote)).data, data);
    assert.ok(journal.entries.some(d => d.id === remote));
    const tomb = journalTombstone(data, 200);
    server.docs.set(remote, { id: remote, data: tomb, updated_at: 200, synced_at: stamp() });
    await syncNow();
    assert.ok(!journal.entries.some(d => d.id === remote));
    server.docs.set(remote, { id: remote, data, updated_at: 150, synced_at: stamp() });
    await syncNow();
    assert.deepEqual((await getDoc(remote)).data, tomb);
  } finally {
    hooks.journalChanged = null;
  }
});
