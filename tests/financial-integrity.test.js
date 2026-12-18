import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_APP, parseBackup, mergeDoc, moneySummary, expTotal, incomeTotal, rcState,
  canDeleteAccount, acNew, acBalance } from '../js/logic.js';
import { uploadDocs } from '../js/sync-docs.js';
import { getDoc, putDoc } from '../js/db.js';

import * as logic from '../js/logic.js';
const { currentExpenseIndex, canTransfer } = logic;
const date = '2026-12-18', yesterday = '2026-12-17';
const day = 'day/' + date;
const parse = docs => parseBackup(JSON.stringify({ app: BACKUP_APP, v: 1, docs }));
const list = (name, item) => ({ id: 'list/' + name, data: { items: [{ id: 'one', ...item }] } });
const move = (id, a) => ({ id, a, d: date });
const row = (id, data) => ({ id, data, updated_at: 5, synced_at: '2026-12-18T10:00:00Z' });

test('تعديل المصروف يتبع هويته ويرفض تغيير اليوم والحذف والتعديل المتزامن', () => {
  const item = { id: 'a', a: 10 }, other = { id: 'b', a: 20 };
  const draft = { key: date, item, i: 0 };
  assert.equal(currentExpenseIndex(draft, date, [other, item]), 1);
  assert.equal(currentExpenseIndex(draft, date, [other]), -1);
  assert.equal(currentExpenseIndex(draft, date, [{ ...item, a: 12 }]), -1);
  assert.equal(currentExpenseIndex(draft, yesterday, [item]), -1);
  assert.equal(currentExpenseIndex({ ...draft, item: { a: 10 } }, date, [{ a: 10 }]), 0);
});

test('التحويل يبدأ بعد فتح الحسابين والحساب الصفري يتحذف فقط من غير روابط', () => {
  const a = acNew({ id: 'a' }, 100, {}, yesterday), b = acNew({ id: 'b' }, 0, {}, date);
  const accounts = [a, b], tr = [{ f: 'a', t: 'b', a: 15 }];
  assert.equal(canTransfer(accounts, 'a', 'b', yesterday), false);
  assert.equal(canTransfer(accounts, 'b', 'a', yesterday), false);
  assert.equal(canTransfer(accounts, 'a', 'missing', date), false);
  assert.equal(canTransfer(accounts, 'a', 'a', date), false);
  assert.equal(canTransfer(accounts, 'a', 'b', date), true);
  assert.equal(canDeleteAccount(b, { accounts }), true);
  for (const key of [date, yesterday]) {
    const ctx = { accounts, days: [{ key, data: { tr } }] };
    assert.equal(canDeleteAccount(b, ctx), false);
    assert.equal(accounts.reduce((sum, x) => sum + acBalance(x, ctx), 0), 100);
  }
});

test('الأرقام العشرية تتجمع بالقروش والقسط الجزئي يخصم قيمته فقط', () => {
  const data = { exp: [{ a: 0.1 }, { a: 0.2 }], inc: [{ a: 0.1 }, { a: 0.2 }] };
  assert.equal(expTotal(data), 0.3);
  assert.equal(incomeTotal(data), 0.3);
  const summary = moneySummary([{key:date, data}], date, date, 0.3);
  assert.deepEqual([summary.remaining, summary.net, summary.cats[0][1]], [0, 0, 0.3]);
  const inst = { id: 'i', k: 'inst', cnt: 2, day: 10, a: 1000, ym: '2026-12' };
  const state = (...amounts) => rcState(inst, [{ key: date, data: { mv: amounts.map(a => ({ rc: 'i', a })) } }], date);
  assert.deepEqual([state(1).need, state(1).leftA, state(1).a], [true, 1999, 999]);
  assert.deepEqual([state(1,999).paidN, state(1,999).leftA, state(1,999).need], [1, 1000, false]);
});

test('نسخة قديمة لا تستعيد مصروف يوم محدد بدون مصاريف ولا تلغي التعديلات الأخرى', () => {
  const merged = mergeDoc(day, { updatedAt: 10, data: { noSpend: true } },
    { updatedAt: 5, data: { exp: [{ id: 'deleted', a: 12 }], mood: 3 } });
  assert.deepEqual(merged.data, { noSpend: true, mood: 3 });
});

test('النسخة ترفض الحركات المعيبة وتقبل صيغ أقدم بلا معرّفات للحركات', () => {
  for (const doc of [
    ...['oops', 0, -1, 0.009, true, 1e19].map(a => ({ id: day, data: { exp: [{ a }] } })),
    { id: day, data: { tr: [{ a: 1, f: 'a', t: 'a' }] } },
    { id: day, data: { inc: [{ a: -2 }] } },
    list('accounts', { adj: [{ a: 20 }] }),
    list('accounts', { adj: [{ a: 20, d: '2026-02-30' }] }),
    list('debts', { a: 100, pays: [move('p', 101)] }),
    list('savings', { target: 5, moves: [move('x', -1), move('y', 2)] }),
    list('recurring', { k: 'inst', a: 250, day: 34, cnt: 5 }),
  ]) assert.throws(() => parse([doc]), /مش سليمة/, JSON.stringify(doc));
  const legacy = [{ id: day, data: { exp: [{ a: 12.75 }], income: '100' } },
    list('accounts', { adj: [{ d: date, first: true, a: -20 }] }),
    list('debts', { a: 1, pays: [{ d: date, a: 0.3 }] })];
  assert.deepEqual(parse(legacy), legacy);
});

for (const name of ['debts', 'savings']) {
  const make = id => list(name, name === 'debts'
    ? { a: 100, pays: id ? [move(id, 80)] : [] }
    : { target: 200, moves: [move('start', 100), ...(id ? [move(id, -80)] : [])] });
  test(name + ' — المزامنة تعرض التعارض ولا تكتب مجموعًا غير صالح', async () => {
    const doc = { ...make('a'), base: make().data, updatedAt: 3 };
    const remote = row(doc.id, make('b').data);
    const conflicts = [];
    await uploadDocs(async (_, opts) => { assert.equal(opts, undefined); return [remote]; },
      [doc], assert.fail, (a, b) => conflicts.push([a, b]));
    assert.deepEqual(conflicts, [[doc, remote]]);
  });
  test(name + ' — التبويب الثاني لا يكتب دمجًا يفسد الرصيد', async () => {
    const tab = await import('../js/store.js?fin-' + name);
    await putDoc(make());
    await tab.loadLists();
    await putDoc(make('b'));
    tab.patchItem(name, 'one', make('a').data.items[0]);
    assert.equal(await tab.flush(), false);
    assert.equal(tab.state.status, 'conflict');
    assert.deepEqual((await getDoc(make().id)).data, make('b').data);
  });
}

test('الدمج المحلي يزيل علامة من غير مصاريف عند إضافة مصروف', async () => {
  const tab = await import('../js/store.js?fin-day');
  await tab.loadDay(date);
  await putDoc({ id: day, data: { noSpend: true } });
  tab.setK('exp', [{ a: 20 }]);
  assert.ok(await tab.flush());
  assert.deepEqual((await getDoc(day)).data, { exp: [{ a: 20 }] });
});

test('تعارض ناتج عن جمع نسختين سليمتين يوقف الاستيراد قبل أي كتابة', async () => {
  const { importFile } = await import('../js/backup.js');
  const id = 'day/' + yesterday;
  const debts = key => list('debts', { a: 100, pays: [move(key, 80)] });
  await putDoc(debts('local'));
  const docs = [{ id, data: { mood: 4 } }, debts('file')];
  await assert.rejects(importFile({ text: async () => JSON.stringify({ app: BACKUP_APP, docs }) }), /list\/debts/);
  assert.equal(await getDoc(id), null);
  assert.deepEqual((await getDoc('list/debts')).data, debts('local').data);
});

test('فحص التحويل في النسخة يعتمد على حسابات الملف والجهاز بعد الدمج', async () => {
  const { importFile } = await import('../js/backup.js');
  const id = 'day/' + yesterday;
  const docs = [{ id, data: { tr: [{ f: 'a', t: 'b', a: 5 }] } },
    { id: 'list/accounts', data: { items: [{ id: 'a', since: yesterday }, { id: 'b', since: date }] } }];
  await assert.rejects(importFile({ text: async () => JSON.stringify({ app: BACKUP_APP, docs }) }), /تحويل/);
  assert.equal(await getDoc(id), null);
});

test('الرفع يرفض المبلغ غير الصالح قبل إنشاء مستند أو تحديث نسخة مطابقة', async () => {
  for (const syncedAt of [undefined, '2026-12-18T10:00:00Z']) {
    const data = { exp: [{ a: -15 }] };
    await assert.rejects(uploadDocs(assert.fail, [{ id: day, data, syncedAt }], assert.fail, assert.fail), /البيانات المالية/);
  }
});

test('دفعتان متزامنتان لنفس البند الثابت تحتاجان مراجعة حتى لو لكل منهما معرّف', async () => {
  const data = id => ({ mv: [{ id, rc: 'phone', a: 100 }] });
  const doc = { id: day, data: data('a'), updatedAt: 4, base: {} };
  const remote = row(day, data('b'));
  let conflict = false;
  await uploadDocs(async (_, opts) => { assert.equal(opts, undefined); return [remote]; },
    [doc], assert.fail, () => { conflict = true; });
  assert.equal(conflict, true);
});

test('معاينة الاستيراد تقارن الرصيد قبل الدمج وبعده وتقبل الإلغاء', async () => {
  const { importFile } = await import('../js/backup.js');
  const account = list('accounts', { n: 'cash', since: yesterday, adj: [{ d: yesterday, first: true, a: 100 }] });
  await putDoc(account);
  await putDoc({ id: day, data: {} });
  await putDoc({ id: 'list/debts', data: { items: [] } });
  const docs = [{ id: 'day/' + yesterday, data: { exp: [{ id: 'x', ac: 'one', a: 12.5 }] } }];
  const result = await importFile({ text: async () => JSON.stringify({ app: BACKUP_APP, docs }) }, preview => {
    assert.deepEqual(preview.balances, [{ name: 'cash', before: 100, after: 87.5 }]);
    assert.equal(preview.added, 1);
    return false;
  });
  assert.equal(result.cancelled, true);
  assert.equal(await getDoc('day/' + yesterday), null);
});
