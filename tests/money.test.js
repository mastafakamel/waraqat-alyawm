// اختبارات «فلوس»: ترتيب التصنيفات بعدد المرات، والمتوسط من الأيام اللي قبل النهارده،
// و«اللي عليّا واللي ليّا» (الديون والدفعات).
// شغّلها لوحدها بـ: node --test tests/money.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  expCatsByUse, dailySpendAvg, debtLeft, debtPaid, debtsView, addDebtPay, debtLastDate,
  addMonths, rcDueDate, rcState, rcDue, rcMonthly, moneySummary, expVarTotal,
  svSaved, svPlan, addSvMove, svView, monthName,
  acDefault, acFlows, acBalance, acNew, acReconcile,
} from '../js/logic.js';
import { fmtMoney, parseExpense, validSvMoves, canDeleteAccount, readMoney, validFinancialData } from '../js/logic.js';

const day = (key, exp = [], extra = {}) => ({ key, data: { exp: exp.map(([a, c]) => ({ a, w: '', c })), ...extra } });

test('المبلغ يحافظ على القروش ويرفض السالب أو المدخل الملتبس', () => {
  assert.equal(fmtMoney(12.25), '١٢٫٢٥');
  assert.equal(fmtMoney(1.04), '١٫٠٤');
  assert.deepEqual(parseExpense('1,250,000 غدا'), { a: 1250000, w: 'غدا' });
  assert.equal(parseExpense('-٥٠ غدا'), null);
  assert.equal(parseExpense('٥٠ و ٢٠ غدا'), null);
  assert.equal(parseExpense('١٫٢٥ غدا')?.a, 1.25);
});

test('سداد آخر قرش يغلق الدين والحساب يجمع القروش بدقة', () => {
  const d = { a: 0.8, pays: [{ a: 0.1 }, { a: 0.7 }] };
  assert.equal(debtLeft(d), 0);
  assert.equal(debtsView([d]).open.length, 0);
  const acc = { id: 'cash', since: '2026-12-01', adj: [{ d: '2026-12-01', a: 0.8, first: true }] };
  const ctx = { accounts: [acc], days: [day('2026-12-02', [[0.1, 'أكل'], [0.7, 'أكل']])] };
  assert.equal(acBalance(acc, ctx), 0);
});

test('رفض حذف إيداع لو سيجعل سحبًا لاحقًا أكبر من الرصيد', () => {
  const moves = [{ a: 100 }, { a: -80 }, { a: 50 }];
  assert.equal(validSvMoves(moves), true);
  assert.equal(validSvMoves(moves.slice(1)), false);
});

test('المستحق القادم يتخطى نهاية الشهر وقبض الجمعية المتأخر لا يختفي', () => {
  const bill = { id: 'b', k: 'bill', n: 'إيجار', a: 100, day: 1, ym: '2026-12' };
  const gam = { id: 'g', k: 'gam', n: 'جمعية', a: 10, day: 1, cnt: 2, turn: 1, ym: '2026-11' };
  const due = rcDue([bill, gam], [], '2026-12-30');
  assert.ok(due.soon.some(x => x.it.id === 'b' && x.due === '2027-01-01'));
  assert.ok(due.now.some(x => x.it.id === 'g' && x.getting));
});

test('حركة حساب محذوف تنتقل للأساسي حتى يوم فتحه', () => {
  const cash = { id: 'cash', since: '2026-12-01', def: true, adj: [{ d: '2026-12-01', a: 100, first: true }] };
  const expenses = [day('2026-12-01', [], { exp: [{ a: 20, ac: 'deleted' }] })];
  assert.equal(acBalance(cash, { accounts: [cash], days: expenses }), 80);
});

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

// ---------- الثابت كل شهر ----------
const D = (key, data) => ({ key, data });

test('فلوس: الشهور وميعاد البند (يوم ٣١ في فبراير = آخر فبراير)', () => {
  assert.equal(addMonths('2026-12', 2), '2027-02');
  assert.equal(addMonths('2027-01', -1), '2026-12');
  assert.equal(rcDueDate({ day: 31 }, '2027-02'), '2027-02-28');
  assert.equal(rcDueDate({ day: 5 }, '2026-12'), '2026-12-05');
});

test('فلوس: المصروف الثابت مستحق لحد ما يتسجل في اليوم، ومسحه بيرجّعه مستحق', () => {
  const rent = { id: 'r1', k: 'bill', n: 'إيجار', a: 3000, day: 5, c: 'بيت', ym: '2026-12' };
  const empty = [D('2026-12-01', {})];
  let st = rcState(rent, empty, '2026-12-09');
  assert.equal(st.need, true);
  assert.equal(st.late, true);
  const paid = [D('2026-12-06', { exp: [{ a: 3000, w: 'إيجار', c: 'بيت', rc: 'r1' }] })];
  st = rcState(rent, paid, '2026-12-09');
  assert.equal(st.paid, true);
  assert.equal(st.need, false);
  // الشهر الجاي: مستحق تاني من أوله لحد ميعاده
  assert.equal(rcState(rent, paid, '2027-01-03').need, true);
  assert.deepEqual(rcDue([rent], paid, '2027-01-03').soon.map((x) => x.it.n), ['إيجار']);
  assert.deepEqual(rcDue([rent], paid, '2027-01-05').now.map((x) => x.it.n), ['إيجار']);
});

test('فلوس: الدخل الثابت بيقترح آخر مبلغ نزل', () => {
  const sal = { id: 's1', k: 'inc', n: 'المرتب', a: 9000, day: 1, ym: '2026-11' };
  const days = [D('2026-11-01', { inc: [{ a: 9500, w: 'المرتب', c: 'راتب', rc: 's1' }] })];
  const st = rcState(sal, days, '2026-12-02');
  assert.equal(st.a, 9500);
  assert.equal(st.need, true);
});

test('فلوس: القسط بيعدّ الشهور اللي اتدفعت، وبيخلص', () => {
  const ph = { id: 'i1', k: 'inst', n: 'الموبايل', a: 1000, day: 10, cnt: 3, pre: 1, ym: '2026-12' };
  let st = rcState(ph, [], '2026-12-10');
  assert.equal(st.left, 2);
  assert.equal(st.leftA, 2000);
  assert.equal(st.need, true);
  const days = [
    D('2026-12-10', { mv: [{ rc: 'i1', a: 1000 }] }),
    D('2027-01-10', { mv: [{ rc: 'i1', a: 1000 }] }),
  ];
  st = rcState(ph, days, '2027-02-10');
  assert.equal(st.done, true);
  assert.equal(st.need, false);
  // القسط مش صرف: مابيدخلش في مصاريف اليوم
  assert.equal(moneySummary(days, '2026-12-01', '2027-02-28').spent, 0);
});

test('فلوس: الجمعية، رقم الشهر وشهر القبض', () => {
  const g = { id: 'g1', k: 'gam', n: 'جمعية الشغل', a: 2000, day: 1, cnt: 5, pre: 1, turn: 3, ym: '2026-12' };
  let st = rcState(g, [], '2026-12-02');
  assert.equal(st.idx, 2);
  assert.equal(st.getYm, '2027-01');
  assert.equal(st.getA, 10000);
  assert.equal(st.get, false);
  st = rcState(g, [], '2027-01-01');
  assert.equal(st.get, true);
  assert.deepEqual(rcDue([g], [], '2027-01-01').now.map((x) => !!x.getting), [false, true]);
  // بعد ما قبضت: مفيش «قبضت» تاني
  const got = [D('2027-01-01', { mv: [{ rc: 'g1', a: 10000, got: true }] })];
  assert.equal(rcState(g, got, '2027-01-02').get, false);
  // بعد آخر شهر: خلصت
  assert.equal(rcState(g, [], '2027-04-01').done, true);
});

test('فلوس: جمعية على مرتين، كل قبضة في شهرها والتانية كل اللي فاضل', () => {
  const g = { id: 'g2', k: 'gam', n: 'جمعية', a: 20000, day: 1, cnt: 10, pre: 0, turn: 3, turn2: 6, ym: '2026-12' };
  const got = (key, a) => D(key, { mv: [{ rc: 'g2', a, got: true }] });
  const at = (days, today) => { const { getYm, getN, getA, get, got: all } = rcState(g, days, today); return { getYm, getN, getA, get, all }; };
  const getting = (days, today) => rcDue([g], days, today).now.filter((x) => x.getting).map((x) => x.getA);
  assert.deepEqual(at([], '2027-01-05'), { getYm: '2027-02', getN: 1, getA: 100000, get: false, all: false });
  assert.deepEqual(getting([], '2027-02-01'), [100000]);
  // بعد الأولى: هدوء لحد شهر التانية، وبعدها الباقي
  const one = [got('2027-02-01', 100000)];
  assert.deepEqual(getting(one, '2027-02-02'), []);
  assert.deepEqual(at(one, '2027-05-01'), { getYm: '2027-05', getN: 2, getA: 100000, get: true, all: false });
  // الأولى جت أقل: الفرق مع التانية
  assert.equal(at([got('2027-02-01', 90000)], '2027-05-01').getA, 110000);
  // المبلغ كله مرة واحدة، أو القبضتين: خلاص
  assert.deepEqual(getting([got('2027-02-01', 200000)], '2027-05-01'), []);
  assert.deepEqual(getting([...one, got('2027-05-01', 95000)], '2027-06-01'), []);
  // اتأخرت الأولى لحد شهر التانية: بييجوا ورا بعض، مش بيضيع منهم حاجة
  assert.deepEqual(getting([], '2027-05-02'), [100000]);
  assert.deepEqual(getting([got('2027-05-02', 100000)], '2027-05-02'), [100000]);
  // قبل التانية بـ ٣ أيام: «جاي» بمبلغها
  assert.deepEqual(rcDue([g], one, '2027-04-29').soon.filter((x) => x.getting).map((x) => [x.due, x.getA]), [['2027-05-01', 100000]]);
});

test('فلوس: جمعية على مرتين اتضافت بعد الأولى بتطلب التانية بس، والقروش مابتضيعش', () => {
  const g = { id: 'g3', k: 'gam', n: 'جمعية', a: 0.01, day: 1, cnt: 3, pre: 1, turn: 1, turn2: 3, ym: '2026-12' };
  const st = rcState(g, [], '2027-01-01');
  assert.deepEqual([st.before, st.getN, st.getYm, st.getA, st.get], [1, 2, '2027-01', 0.01, true]);
  assert.equal(rcState({ ...g, pre: 0 }, [], '2026-12-01').getA, 0.02);
});

test('فلوس: شهر القبضة التانية لازم يبقى بعد الأول وجوه الجمعية', () => {
  const ok = (x) => validFinancialData('list/recurring', { items: [{ id: 'g', k: 'gam', n: 'ج', a: 10, day: 1, cnt: 5, pre: 0, turn: 2, ym: '2026-12', ...x }] });
  assert.equal(ok({}), true);
  assert.equal(ok({ turn2: 5 }), true);
  for (const turn2 of [1, 2, 6, 2.5, '4']) assert.equal(ok({ turn2 }), false, String(turn2));
});

test('فلوس: الثابت جوه «صرفت» بس برّه السقف والمتوسط', () => {
  const days = [
    D('2026-12-01', { exp: [{ a: 3000, c: 'بيت', rc: 'r1' }, { a: 100, c: 'أكل' }] }),
    D('2026-12-02', { exp: [{ a: 200, c: 'أكل' }] }),
    D('2026-12-03', { exp: [{ a: 300, c: 'أكل' }] }),
  ];
  assert.equal(expVarTotal(days[0].data), 100);
  const sum = moneySummary(days, '2026-12-01', '2026-12-03', 1000);
  assert.equal(sum.spent, 3600);
  assert.equal(sum.fixed, 3000);
  assert.equal(sum.remaining, 400);
  assert.equal(sum.avgPerDay, 200);
  assert.deepEqual(dailySpendAvg(days, '2026-12-04'), { avg: 200, days: 3 });
  assert.deepEqual(expCatsByUse(days, '2026-12-01', '2026-12-03'), ['أكل']);
  const m = rcMonthly([
    { id: 'r1', k: 'bill', a: 3000, day: 1, ym: '2026-12' },
    { id: 's1', k: 'inc', a: 9000, day: 1, ym: '2026-12' },
    { id: 'i1', k: 'inst', a: 1000, day: 1, cnt: 2, pre: 2, ym: '2026-12' },
  ], days, '2026-12-03');
  assert.deepEqual(m, { inc: 9000, bill: 3000, inst: 0, gam: 0, out: 3000 });
});

test('فلوس: هدف ليه ميعاد، القسط الشهري ثابت جوه الشهر', () => {
  const g = { id: 's1', n: 'لابتوب', target: 12000, by: '2027-05', moves: [] };
  let p = svPlan(g, '2026-12-09');
  assert.equal(p.months, 6); // ديسمبر لحد مايو
  assert.equal(p.perMonth, 2000);
  assert.equal(p.monthLeft, 2000);
  const g2 = addSvMove(g, 500, '2026-12-09');
  p = svPlan(g2, '2026-12-09');
  assert.equal(p.saved, 500);
  assert.equal(p.perMonth, 2000); // مابيتغيّرش لما تحط جزء
  assert.equal(p.monthLeft, 1500);
  assert.equal(p.pct, 4);
  // الشهر الجاي: الباقي ١١٬٥٠٠ على ٥ شهور
  p = svPlan(g2, '2027-01-02');
  assert.equal(p.perMonth, 2300);
  assert.equal(p.monthLeft, 2300);
  // الميعاد عدّى
  assert.equal(svPlan({ ...g2, by: '2026-11' }, '2026-12-09').late, true);
});

test('فلوس: السحب مابيعدّيش المحوّش، والوصول للهدف', () => {
  const g = { id: 's1', n: 'طوارئ', target: 1000, moves: [{ d: '2026-12-01', a: 500 }] };
  const w = addSvMove(g, -800, '2026-12-02');
  assert.equal(w.moves.at(-1).a, -500);
  assert.equal(svSaved(w), 0);
  assert.equal(addSvMove(g, 0, '2026-12-02'), null);
  assert.equal(addSvMove(w, -100, '2026-12-03'), null); // مفيش حاجة تتسحب
  const full = addSvMove(g, 500, '2026-12-05');
  assert.equal(svPlan(full, '2026-12-05').done, true);
  assert.equal(svPlan(full, '2026-12-05').pct, 100);
});

test('فلوس: هدف من غير ميعاد، هتوصل إمتى بمعدّلك', () => {
  const g = { id: 's1', n: 'عربية', target: 10000, moves: [{ d: '2026-11-03', a: 1000 }, { d: '2026-12-02', a: 1000 }] };
  const p = svPlan(g, '2026-12-09');
  assert.equal(p.rate, 1000);
  assert.equal(p.eta, '2027-08');
  // شهر واحد بس: لسه بدري نتوقّع
  assert.equal(svPlan({ ...g, moves: [{ d: '2026-12-02', a: 1000 }] }, '2026-12-09').eta, undefined);
});

test('فلوس: ترتيب الأهداف والإجمالي', () => {
  const a = { id: 'a', n: 'أ', target: 1000, moves: [{ d: '2026-12-01', a: 100 }] };
  const b = { id: 'b', n: 'ب', target: 1000, by: '2027-03', moves: [] };
  const c = { id: 'c', n: 'ج', target: 500, moves: [{ d: '2026-12-01', a: 500 }] };
  const v = svView([a, b, c], '2026-12-09');
  assert.deepEqual(v.open.map((x) => x.id), ['b', 'a']);
  assert.deepEqual(v.done.map((x) => x.id), ['c']);
  assert.equal(v.total, 600);
});

test('فلوس: اسم الشهر، والسنة من غير فاصلة الآلاف', () => {
  assert.equal(monthName('2027-01', '2026-12'), 'يناير ٢٠٢٧');
  assert.equal(monthName('2026-12', '2026-01'), 'ديسمبر');
});

test('فلوس: حساب جديد، الرصيد بيتحسب لوحده من غير ما يعدّ النهارده مرتين', () => {
  const days = [D('2026-12-08', { exp: [{ a: 999 }] }), D('2026-12-09', { exp: [{ a: 50, c: 'أكل' }] })];
  const cash = acNew({ id: 'c', n: 'كاش' }, 1000, { accounts: [], days }, '2026-12-09');
  assert.equal(cash.adj[0].a, 1000); // الرصيد الأول = اللي كتبته بالظبط
  const ctx = { accounts: [cash], days };
  assert.equal(acBalance(cash, ctx), 1000); // الـ ٥٠ اتسجلت قبل ما يتضاف (من غير ac)، ويوم ٨ قبل since
  days[1].data.exp.push({ a: 100, c: 'مواصلات', ac: 'c' }); // اللي بعد الإضافة بيتختم
  assert.equal(acBalance(cash, ctx), 900);
  days.push(D('2026-12-10', { exp: [{ a: 40 }] })); // من جهاز قديم من غير ac: بيروح للأساسي
  assert.equal(acBalance(cash, ctx), 860);
});

test('فلوس: حسابين، والتحويل، والديون، والأقساط', () => {
  const cash = { id: 'c', n: 'كاش', since: '2026-12-01', adj: [{ d: '2026-12-01', a: 1000, first: true }] };
  const bank = { id: 'b', n: 'بنك', since: '2026-12-01', adj: [{ d: '2026-12-01', a: 20000, first: true }] };
  const days = [D('2026-12-05', {
    exp: [{ a: 100 }, { a: 3000, ac: 'b', rc: 'r1' }],
    inc: [{ a: 9000, ac: 'b' }],
    mv: [{ rc: 'i1', a: 1000 }, { rc: 'g1', a: 10000, got: true, ac: 'b' }],
    tr: [{ f: 'b', t: 'c', a: 500 }],
  })];
  const debts = [{ id: 'd1', who: 'أحمد', dir: 'owe', a: 2500, pays: [{ d: '2026-12-06', a: 200 }] },
    { id: 'd2', who: 'سارة', dir: 'owed', a: 600, pays: [{ d: '2026-12-06', a: 600, ac: 'b' }] }];
  const ctx = { accounts: [cash, bank], days, debts };
  assert.equal(acDefault(ctx.accounts).id, 'c');
  assert.equal(acBalance(cash, ctx), 1000 - 100 - 1000 + 500 - 200);
  assert.equal(acBalance(bank, ctx), 20000 - 3000 + 9000 + 10000 - 500 + 600);
  assert.equal(acFlows(cash, ctx)[0].t, 'دفعت لـ أحمد'); // الأحدث الأول
  // الأساسي بالعلامة، والحساب اللي اتمسح بيروح للأساسي
  const ctx2 = { accounts: [cash, { ...bank, def: true }], days: [D('2026-12-07', { exp: [{ a: 40 }, { a: 60, ac: 'gone' }] })] };
  assert.equal(acBalance({ ...bank, def: true }, ctx2), 20000 - 100);
});

test('فلوس: «طابق» بيسجل الفرق، ومظبوط = مفيش حركة', () => {
  const cash = { id: 'c', n: 'كاش', since: '2026-12-01', adj: [{ d: '2026-12-01', a: 1000, first: true }] };
  const ctx = { accounts: [cash], days: [D('2026-12-03', { exp: [{ a: 100 }] })] };
  const r = acReconcile(cash, 850, ctx, '2026-12-09');
  assert.equal(r.diff, -50);
  assert.equal(acBalance(r.acc, { ...ctx, accounts: [r.acc] }), 850);
  assert.equal(acReconcile(r.acc, 850, { ...ctx, accounts: [r.acc] }, '2026-12-09').diff, 0);
});

test('الحساب الذي له رصيد أو حركة لا يحذف بصمت', () => {
  const cash = { id: 'cash', since: '2026-12-01', adj: [{ d: '2026-12-01', a: 100, first: true }] };
  const bank = { id: 'bank', since: '2026-12-01', adj: [] };
  const ctx = { accounts: [cash, bank], days: [] };
  assert.equal(canDeleteAccount(cash, ctx), false);
  assert.equal(canDeleteAccount(bank, ctx), true);
  assert.equal(canDeleteAccount(bank, { ...ctx, days: [day('2026-12-02', [], { tr: [{ f: 'bank', t: 'cash', a: 20 }] })] }), false);
});

test('المبالغ المالية ترفض كسر القرش وصيغة الأس وتقبل فواصل الآلاف', () => {
  assert.equal(readMoney('١٢٫٢٥'), 12.25);
  assert.equal(readMoney('1,250,000.25'), 1250000.25);
  assert.equal(readMoney('1.234'), '');
  assert.equal(readMoney('1e3'), '');
});
