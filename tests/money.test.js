// اختبارات «فلوس»: ترتيب التصنيفات بعدد المرات، والمتوسط من الأيام اللي قبل النهارده،
// و«اللي عليّا واللي ليّا» (الديون والدفعات).
// شغّلها لوحدها بـ: node --test tests/money.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  expCatsByUse, dailySpendAvg, debtLeft, debtPaid, debtsView, addDebtPay, debtLastDate,
} from '../js/logic.js';

const day = (key, exp = [], extra = {}) => ({ key, data: { exp: exp.map(([a, c]) => ({ a, w: '', c })), ...extra } });

test('فلوس: التصنيفات بعدد المرات، مش بالمبلغ', () => {
  const days = [
    day('2026-12-01', [[400, 'تعلم'], [30, 'مواصلات']]),
    day('2026-12-02', [[30, 'مواصلات'], [80, 'أكل']]),
    day('2026-12-03', [[30, 'مواصلات'], [90, 'أكل']]),
  ];
  // مواصلات ٣ مرات، وأكل مرتين، وتعلم مرة واحدة مع إنه الأكبر في المبلغ
  assert.deepEqual(expCatsByUse(days, '2026-12-01', '2026-12-03'), ['مواصلات', 'أكل', 'تعلم']);
  // نفس عدد المرات: الأكبر في المبلغ الأول، واللي برّه المدة مابيتحسبش
  assert.deepEqual(expCatsByUse(days, '2026-12-02', '2026-12-02'), ['أكل', 'مواصلات']);
});

test('فلوس: المتوسط من الأيام المتسجلة قبل النهارده بس', () => {
  const days = [
    day('2026-12-01', [[100, 'أكل']]),
    day('2026-12-02', [], { noSpend: true }), // «من غير مصاريف» = صفر معروف
    day('2026-12-03', [[200, 'أكل']]),
    day('2026-12-04', []), // ماتسجلش حاجة: مش معروف، مابيدخلش
    day('2026-12-05', [[900, 'بيت']]), // النهارده: لسه ماخلصش
  ];
  assert.deepEqual(dailySpendAvg(days, '2026-12-05'), { avg: 100, days: 3 });
  // أقل من ٣ أيام متسجلة: مفيش متوسط يتقارن بيه
  assert.equal(dailySpendAvg(days.slice(0, 2), '2026-12-05'), null);
});

test('فلوس: الدين، اللي فاضل والدفعات', () => {
  const d = { id: 1, who: 'أحمد', dir: 'owe', a: 1000, d: '2026-12-01', pays: [] };
  assert.equal(debtLeft(d), 1000);
  const d1 = addDebtPay(d, 300, '2026-12-05');
  assert.equal(debtPaid(d1), 300);
  assert.equal(debtLeft(d1), 700);
  assert.equal(debtLastDate(d1), '2026-12-05');
  // دفعة أكبر من اللي فاضل بتقف عنده، والدين اللي خلص مابياخدش دفعات
  const d2 = addDebtPay(d1, 5000, '2026-12-06');
  assert.equal(d2.pays.at(-1).a, 700);
  assert.equal(debtLeft(d2), 0);
  assert.equal(addDebtPay(d2, 10, '2026-12-07'), null);
  assert.equal(addDebtPay(d1, 0, '2026-12-07'), null);
  // الدين الأصلي ماتغيّرش (كل دفعة بترجّع نسخة جديدة)
  assert.equal(d.pays.length, 0);
});

test('فلوس: عليّا وليّا، والمفتوح الأكبر الأول، واللي خلص الأحدث الأول', () => {
  const debts = [
    { id: 1, who: 'أحمد', dir: 'owe', a: 500, d: '2026-11-01', pays: [] },
    { id: 2, who: 'سارة', dir: 'owed', a: 300, d: '2026-11-10', pays: [{ d: '2026-11-20', a: 100 }] },
    { id: 3, who: 'محمد', dir: 'owe', a: 2000, d: '2026-11-05', pays: [{ d: '2026-12-01', a: 500 }] },
    { id: 4, who: 'خالد', dir: 'owe', a: 200, d: '2026-10-01', pays: [{ d: '2026-10-20', a: 200 }] },
    { id: 5, who: 'منى', dir: 'owed', a: 50, d: '2026-11-01', pays: [{ d: '2026-12-03', a: 50 }] },
  ];
  const v = debtsView(debts);
  assert.equal(v.owe, 500 + 1500);
  assert.equal(v.owed, 200);
  assert.deepEqual(v.open.map((d) => d.who), ['محمد', 'أحمد', 'سارة']);
  assert.deepEqual(v.done.map((d) => d.who), ['منى', 'خالد']);
  assert.deepEqual(debtsView([]), { owe: 0, owed: 0, open: [], done: [] });
});
