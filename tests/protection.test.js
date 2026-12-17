import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_APP, parseBackup, mergeDoc } from '../js/logic.js';

const file = docs => JSON.stringify({ app: BACKUP_APP, v: 1, docs });
const day = 'day/2026-12-17';

test('استرجاع كل القوايم المالية من نسخة قديمة بنفس معرّفات الحركات', () => {
  const docs = ['accounts', 'debts', 'savings', 'recurring'].map(name =>
    ({ id: 'list/' + name, data: { items: [{ id: 'x', n: 'تجربة' }] }, updatedAt: 3 }));
  assert.deepEqual(parseBackup(file(docs)), docs);
});

test('الاستيراد يرفض ملف تالف قبل كتابة أول مستند', async () => {
  const { importFile } = await import('../js/backup.js');
  const { getDoc } = await import('../js/db.js');
  const text = file([{ id: day, data: { mood: 5 } }, { id: 'list/tasks', data: { items: 'bad' } }]);
  await assert.rejects(importFile({ text: async () => text }), /list\/tasks/);
  assert.equal(await getDoc(day), null);
  assert.throws(() => parseBackup(file([{ id: day, data: { exp: [null] } }])));
  assert.throws(() => parseBackup(JSON.stringify({ app: BACKUP_APP, v: 9, docs: [] })));
});

test('دمج حركات نفس اليوم مرة واحدة مع الحفاظ على التكرارات القديمة والتعديل بالمعرّف', () => {
  const local = { updatedAt: 2, data: { exp: [{ a: 100 }, { a: 100 }, { id: 'x', a: 40 }], tr: [{ a: 5 }] } };
  const inc = { updatedAt: 3, data: { exp: [{ a: 20 }, { a: 100 }, { id: 'x', a: 45 }], tr: [{ a: 9 }] } };
  const r = mergeDoc(day, local, inc);
  assert.deepEqual(r.data.exp.map(x => x.a), [100, 100, 45, 20]);
  assert.deepEqual(r.data.tr.map(x => x.a), [5, 9]);
  assert.equal(mergeDoc(day, { ...r, updatedAt: 4 }, inc).changed, false);
  assert.equal(mergeDoc(day, { data: { noSpend: true } }, inc).data.noSpend, undefined);
});

test('التحديثات المتزامنة في يوم تاني بتحتفظ بكل الخانات', async () => {
  const { setKOn, getDayData } = await import('../js/store.js');
  const before = { nextp: 'جلسة', npAt: '08:00', npWhere: 'هنا', npAmt: 'نص ساعة' };
  const key = '2026-03-15';
  await Promise.all(Object.entries(before).map(([k, v]) => setKOn(key, k, v)));
  assert.deepEqual(await getDayData(key), before);
});

test('التبويب التاني مايمسحش مهمة من الأول، والتعديل المتعارض يظهر بوضوح', async () => {
  const a = await import('../js/store.js?tabA');
  const b = await import('../js/store.js?tabB');
  await Promise.all([a.loadLists(), b.loadLists()]);
  const id = a.addTask('أ');
  await a.flush();
  b.addTask('ب');
  await b.flush();
  await a.loadLists();
  assert.deepEqual(a.state.tasks.map(t => t.t), ['أ', 'ب']);
  assert.deepEqual(b.state.tasks.map(t => t.t), ['أ', 'ب']);
  a.patchItem('tasks', id, { t: 'أول تعديل' });
  await a.flush();
  b.patchItem('tasks', id, { t: 'تعديل مختلف' });
  assert.equal(await b.flush(), false);
  assert.equal(b.state.status, 'conflict');
  await a.loadLists();
  assert.equal(a.state.tasks[0].t, 'أول تعديل');
});

test('رجّع الوقت بيحافظ على النصف التاني وأي ساعة اتضافت بعده', async () => {
  const { undoHours, applySpan } = await import('../js/logic.js');
  const after = applySpan({}, [[9, 0]], 'work', null);
  const later = applySpan(after, [[9, 1], [10, 0]], 'learn', null);
  assert.deepEqual(undoHours({}, after, later), applySpan({}, [[9, 1], [10, 0]], 'learn', null));
  const overwritten = applySpan(after, [[9, 0]], 'rest', null);
  assert.equal(undoHours({}, after, overwritten), null);
});

test('استيراد الإعدادات الحالية ورفض التفاصيل التالفة داخل المستندات', async () => {
  const { normalizeSettings } = await import('../js/logic.js');
  const settings = { id: 'list/settings', data: normalizeSettings() };
  assert.deepEqual(parseBackup(file([settings])), [settings]);
  for (const [id, data] of [
    [day, { hrs: { 9: { t: {} } } }],
    [day, { exp: [{ id: 'a', a: 10 }, { id: 'a', a: 12 }] }],
    ['list/tasks', { items: [{ id: 'a', t: [] }] }],
    ['list/settings', { habits: [{ k: 'work', chips: {} }] }],
    ['list/periods', { items: [{ id: 'p', goal: { steps: 'oops' } }] }],
  ]) assert.throws(() => parseBackup(file([{ id, data }])), /مش سليمة/);
});

test('دمج الحساب يحتفظ بفرق المطابقة من النسختين وبرصيد افتتاحي واحد', () => {
  const account = (updatedAt, opening, diff) => ({ updatedAt, data: { items: [
    { id: 'a', adj: [{ first: true, a: opening }, { a: diff }] },
  ] } });
  const r = mergeDoc('list/accounts', account(1, 100, 12), account(2, 150, 14));
  assert.deepEqual(r.data.items[0].adj.map(x => x.a), [150, 12, 14]);
});

test('تراجع مبني على قراءة قديمة ليوم مقفول ما يمسحش تعديل أحدث', async () => {
  const tab = await import('../js/store.js?staleUndo');
  const key = '2026-02-01';
  const first = { 9: { c: 'work' } };
  const later = { ...first, 10: { c: 'learn' } };
  await tab.setKOn(key, 'hrs', later);
  assert.equal(await tab.setManyOn(key, { hrs: '' }, { hrs: first }), false);
  assert.equal(tab.state.status, 'conflict');
  const { getDoc } = await import('../js/db.js');
  assert.deepEqual((await getDoc('day/' + key)).data.hrs, later);
});
