// اختبار المزامنة ضد سيرفر Supabase مزيّف جوه الاختبار.
// إدراج بدون استبدال، وتحديث مشروط بنسخة الخادم زي طلبات PostgREST.
// IndexedDB مش موجود في Node، فـ db.js بيشتغل من الذاكرة لوحده.
import { test } from 'node:test';
import assert from 'node:assert/strict';

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const { configure, signUp, signIn, syncNow, signOut, info, resolveConflict, QUOTA } = await import('../js/sync.js');
const { state, setK, flush, loadDay, hooks } = await import('../js/store.js');
const { allDocs, getDoc, putDoc } = await import('../js/db.js');

// ---------- السيرفر المزيّف ----------
const server = { docs: new Map(), seq: 0, users: new Map(), signupsOpen: true, confirmEmail: false, calls: [], pulls: 0, failPullAt: 0 };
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
  if (u.pathname === '/rest/v1/docs') {
    if (method === 'POST') {
      assert.match(headers.Prefer, /ignore-duplicates/);
      const added = [];
      for (const doc of b) {
        if (server.docs.has(doc.id)) continue;
        const row = { ...doc, synced_at: stamp() };
        server.docs.set(doc.id, row);
        added.push(row);
      }
      return json(added, 201);
    }
    if (method === 'PATCH') {
      const id = u.searchParams.get('id').slice(3);
      server.beforePatch?.(id);
      const current = server.docs.get(id);
      if (!current || u.searchParams.get('synced_at') !== 'eq.' + current.synced_at) return json([]);
      assert.equal(b.synced_at, 'now');
      const row = { ...b, id, synced_at: stamp() };
      server.docs.set(id, row);
      return json([row]);
    }
    const ids = u.searchParams.get('id')?.match(/^in\.\((.*)\)$/);
    if (ids) {
      const wanted = new Set(ids[1].split(','));
      return json([...server.docs.values()].filter(d => wanted.has(d.id)));
    }
    server.pulls++;
    if (server.pulls === server.failPullAt) return json({ msg: 'temporarily unavailable' }, 503);
    const since = u.searchParams.get('synced_at')?.replace(/^gt\./, '');
    const after = u.searchParams.get('or')?.match(/^\(synced_at\.gt\.([^,]+),and\(synced_at\.eq\.([^,]+),id\.gt\.(.+)\)\)$/);
    assert.ok(since || after);
    const rows = [...server.docs.values()]
      .filter((d) => since ? d.synced_at > since : d.synced_at > after[1] || (d.synced_at === after[2] && d.id > after[3]))
      .sort((a, c) => a.synced_at.localeCompare(c.synced_at) || a.id.localeCompare(c.id))
      .slice(0, Number(u.searchParams.get('limit') || 1000));
    return json(rows);
  }
  return json({ msg: 'not found' }, 404);
};

configure('https://fake.supabase.co', 'anon-test');

test('المزامنة: الدخول والرفع والسحب وتحديث مبني على نفس النسخة', async () => {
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
  server.docs.set('day/2026-11-20', { id: 'day/2026-11-20', data: { mood: 2, top: 'من اللابتوب' }, updated_at: mine - 5000, synced_at: stamp() });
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

test('حد الاستخدام بيوقف المزامنة وبيستأنف بعد منتصف الليل من غير تفاعل', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: new Date(2026, 11, 18, 23, 59, 59).getTime() });
  // الجلسة لازم تفضل صالحة بعد ما الساعة المزيّفة تتشال: الاختبارات اللي بعده بتشتغل بالوقت الحقيقي،
  // ولو انتهاؤها اتحسب من ١٨ ديسمبر المزيّف، كانت بتبقى منتهية من أول ١٩ ديسمبر الحقيقي.
  await putDoc({ id: 'local/session', data: { access_token: 'acc', refresh_token: 'ref', expires_at: Date.UTC(2100, 0, 1), email: 'me@example.com' }, updatedAt: 1, dirty: 0 });
  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  await putDoc({ id: 'local/quota', data: { day: key, n: QUOTA }, updatedAt: 1, dirty: 0 });
  const pending = 'day/2026-12-16';
  await putDoc({ id: pending, data: { top: 'بانتظار الرفع' }, dirty: 1, updatedAt: 5 });
  const before = server.calls.length;
  await syncNow();
  assert.equal(state.sync, 'capped');
  assert.equal(info.remaining, 1);
  assert.equal(server.calls.length, before); // ولا طلب راح للسيرفر
  t.mock.timers.tick(1000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(state.sync, 'ok');
  assert.ok(server.calls.length > before);
  assert.equal((await getDoc('local/quota')).data.day, '2026-12-19');
  assert.equal(info.remaining, 0);
  assert.equal((await getDoc(pending)).dirty, 0);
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
  const puts = () => server.calls.filter(c => /^(POST|PATCH) \/rest\/v1\/docs$/.test(c)).length;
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

test('السحب يكمل ١٠٠١ ثم ٢٥٠٠ مستند بنفس وقت الخادم، ويعيد الصفحة بعد فشلها', async () => {
  await putDoc({ id: 'local/quota', data: { day: '', n: 0 }, updatedAt: 1, dirty: 0 });
  const session = { access_token: 'acc', refresh_token: 'ref', expires_at: Date.now() + 3_600_000, email: 'me@example.com' };
  await putDoc({ id: 'local/session', data: session, updatedAt: 1, dirty: 0 });
  const base = Date.UTC(2020, 0, 1);
  const idAt = i => `day/${new Date(base + i * 86_400_000).toISOString().slice(0, 10)}`;
  for (const count of [1001, 2500]) {
    const at = stamp();
    for (let i = 0; i < count; i++) {
      const id = idAt(i);
      server.docs.set(id, { id, data: { mood: 3, batch: count }, updated_at: Date.now() + count, synced_at: at });
    }
    const before = server.pulls;
    if (count === 2500) server.failPullAt = before + 2;
    await syncNow();
    if (count === 2500) {
      assert.equal(state.sync, 'error');
      assert.equal((await getDoc('local/cursor')).data.at < at, true);
      assert.equal((await getDoc(idAt(0))).data.batch, 1001);
      server.failPullAt = 0;
      await syncNow();
    }
    assert.equal(state.sync, 'ok');
    assert.equal((await getDoc('local/cursor')).data.at, at);
    const pulled = (await allDocs('day/')).filter(d => d.data?.batch === count);
    assert.equal(pulled.length, count);
    assert.ok(server.pulls - before >= Math.ceil(count / 1000));
  }
});

test('نجاح الدخول مع فشل السحب يرجع حالة المزامنة الفعلية', async () => {
  await putDoc({ id: 'local/quota', data: { day: '', n: 0 }, updatedAt: 1, dirty: 0 });
  server.failPullAt = server.pulls + 1;
  const result = await signIn('me@example.com', 'pass-12345');
  assert.equal(result, 'error');
  assert.equal(state.sync, 'error');
  server.failPullAt = 0;
  await signOut();
});

test('جهازين بعد انقطاع الاتصال بترتيبين وساعات مختلفة، المصروف والمزاج يتجمعوا', async () => {
  const expense = { id: 'e1', a: 75 };
  for (const first of ['expense', 'mood']) {
    const day = first === 'expense' ? '2031-01-01' : '2031-01-02';
    const id = 'day/' + day;
    const base = { top: 'خطة' };
    const initial = { id, data: base, updated_at: 100, synced_at: stamp() };
    server.docs.set(id, initial);
    await putDoc({ id: 'local/session', data: { access_token: 'acc', expires_at: Date.now() + 3600000 }, dirty: 0 });
    await putDoc({ id, data: base, updatedAt: 100, syncedAt: initial.synced_at, dirty: 0 });
    await loadDay(day);
    setK(first === 'expense' ? 'mood' : 'exp', first === 'expense' ? 4 : [expense]);
    await flush();
    const clock = first === 'expense' ? Date.now() + 3600000 : 101;
    const theirs = first === 'expense' ? { exp: [expense] } : { mood: 4 };
    server.docs.set(id, { id, data: { ...base, ...theirs }, updated_at: clock, synced_at: stamp() });
    assert.equal(await syncNow(), 'ok');
    const expected = { top: 'خطة', mood: 4, exp: [expense] };
    assert.deepEqual(server.docs.get(id).data, expected);
    assert.deepEqual(state.day, expected);
    assert.equal((await getDoc(id)).dirty, 0);
  }
});

test('تعديل نص في اللحظة بين القراءة والرفع يوقف الطلب ويحتفظ بالنسختين للمراجعة', async () => {
  const id = 'day/2031-01-03';
  const original = { id, data: { top: 'قبل' }, updated_at: 90, synced_at: stamp() };
  server.docs.set(id, original);
  await putDoc({ id, data: original.data, updatedAt: 90, syncedAt: original.synced_at, dirty: 0 });
  await loadDay(id.slice(4));
  setK('top', 'من الموبايل');
  await flush();
  server.beforePatch = key => {
    server.beforePatch = null;
    server.docs.set(key, { id, data: { top: 'من الكمبيوتر' }, updated_at: 91, synced_at: stamp() });
  };
  assert.equal(await syncNow(), 'error');
  assert.equal((await getDoc(id)).dirty, 1);
  assert.equal(await syncNow(), 'error');
  assert.equal(info.conflict.local.data.top, 'من الموبايل');
  assert.equal(info.conflict.remote.data.top, 'من الكمبيوتر');
  assert.equal(server.docs.get(id).data.top, 'من الكمبيوتر');
  const stale = info.conflict;
  server.docs.set(id, { ...server.docs.get(id), synced_at: stamp(), data: { top: 'تعديل جديد' } });
  await assert.rejects(resolveConflict(stale, false), /اتغيّرت/);
  assert.equal(await syncNow(), 'error');
  assert.equal(await resolveConflict(info.conflict, false), 'ok');
  assert.equal(server.docs.get(id).data.top, 'من الموبايل');
});

test('استعادة رفع القوائم المالية التي تخطاها الخادم القديم بدون رفع مستندات الجهاز الخاصة', async () => {
  await putDoc({ id: 'local/resync-v2', data: null, dirty: 0 });
  const ids = ['list/accounts', 'list/savings', 'list/debts', 'list/recurring'];
  for (const id of ids) await putDoc({ id, data: { items: [{ id: 'a' }] }, updatedAt: 1, dirty: 0 });
  assert.equal(await syncNow(), 'ok');
  for (const id of ids) assert.equal(server.docs.get(id).data.items[0].id, 'a');
  assert.ok(![...server.docs.keys()].some(id => id.startsWith('local/')));
});

test('تعديل محفوظ أثناء السحب أو اختلاف بنفس التوقيت لا يضيع ولا يحرّك المؤشر', async t => {
  const id = 'day/2017-01-01';
  const before = (await getDoc('local/cursor')).data;
  const local = { exp: [{ id: 'coffee', a: 20 }] };
  const remote = { id, data: { mood: 4 }, updated_at: 200, synced_at: '2099-01-01T00:00:00.000Z' };
  await putDoc({ id: 'local/session', data: { access_token: 'acc', expires_at: Date.now() + 3600000 }, dirty: 0 });
  const fetchServer = globalThis.fetch;
  let writeDuringPull = true;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!url.includes('order=synced_at')) return fetchServer(url, init);
    if (writeDuringPull) await putDoc({ id, data: local, updatedAt: 100, dirty: 1 });
    return json([remote]);
  });
  for (const dirty of [1, 0]) {
    if (!dirty) {
      writeDuringPull = false;
      await putDoc({ id, data: local, updatedAt: 200, dirty: 0 });
    }
    assert.equal(await syncNow(), 'error');
    assert.deepEqual((await getDoc(id)).data, local);
    assert.equal((await getDoc(id)).dirty, dirty);
    assert.deepEqual((await getDoc('local/cursor')).data, before);
  }
});

test('سحب حركة مالية تالفة يوقف الدفعة قبل الكتابة ويحافظ على المؤشر', async t => {
  const before = (await getDoc('local/cursor')).data;
  const id = 'day/2016-01-15';
  const fetchServer = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!url.includes('order=synced_at')) return fetchServer(url, init);
    return json([
      { id, data: { mood: 2 }, updated_at: 1, synced_at: '2099-01-01T00:00:00Z' },
      { id: 'list/accounts', data: { items: [{ id: 'a', adj: [{ a: 20 }] }] }, updated_at: 2, synced_at: '2099-01-02T00:00:00Z' },
    ]);
  });
  assert.equal(await syncNow(), 'error');
  assert.match(info.error, /list\/accounts/);
  assert.equal(await getDoc(id), null);
  assert.deepEqual((await getDoc('local/cursor')).data, before);
});

test('الرفع المرفوض بصمت لا يمسح علامة انتظار المزامنة', async () => {
  await putDoc({ id: 'local/quota', data: { day: '', n: 0 }, updatedAt: 1, dirty: 0 });
  await putDoc({ id: 'local/session', data: { access_token: 'acc', refresh_token: 'ref', expires_at: Date.now() + 3_600_000 }, updatedAt: 1, dirty: 0 });
  const id = 'day/2018-01-01';
  await putDoc({ id, data: { exp: [{ id: 'expense', a: 25 }] }, updatedAt: 100, dirty: 1 });
  server.docs.set(id, { id, data: { mood: 3 }, updated_at: 1000, synced_at: stamp() });
  await syncNow();
  assert.equal(state.sync, 'error');
  assert.equal((await getDoc(id)).dirty, 1);
  assert.deepEqual((await getDoc(id)).data, { exp: [{ id: 'expense', a: 25 }] });
});
