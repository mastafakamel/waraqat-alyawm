// عيوب اتمسكت في المراجعة الكاملة (2026-12-31): كل اختبار هنا كان بيفشل قبل الإصلاح.
// شغّلها لوحدها بـ: node --test tests/review-fixes.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readNumber, readMoney, parseExpense, applySpan, evalPeriodGoal, evalGoal, normalizeSettings, rcDue, parseBackup,
  todayTasks, dayVerdict, durAr, periodOverlap, guessExpCat, nextAt, acBalance, knownTransfer,
} from '../js/logic.js';
import { projectsPace, stepsNow, rulesNow } from '../js/direction.js';
import { weekPlan } from '../js/week.js';
import { statePatterns } from '../js/state.js';

const at = (s) => +new Date(s);

test('الأرقام: الفاصلة العربي كسر، والألف الغلط مابيكبّرش المبلغ، والسالب مش مصروف', () => {
  assert.equal(readNumber('٧٢،٥'), 72.5);
  assert.equal(readMoney('١٢٬٥٠'), 12.5); // كانت ١٢٥٠
  assert.equal(readMoney('١٢٬٬٥٠'), '');
  assert.equal(readMoney('١٢٬٥٠٠'), 12500);
  assert.equal(readMoney('١٬٢٥٠٬٠٠٠'), 1250000);
  assert.equal(readMoney('١٢٫٥٠'), 12.5);
  assert.equal(parseExpense('−١٠٠'), null);
  assert.deepEqual(parseExpense('٧٥ غدا'), { a: 75, w: 'غدا' });
});

test('الوقت: تعديل بيعدّي على الجزء اللي بعده مابياخدش اسمه', () => {
  const hrs = { 9: { c: 'work', t: 'أ' }, 10: { c: 'work', t: 'ب' }, 11: { c: 'work' } };
  const out = applySpan(hrs, [[9, 0], [9, 1], [10, 0]], 'work', 'ج', 4);
  assert.deepEqual(out, { 9: { c: 'work', t: 'ج' }, 10: { c: 'work', b: { c: 'work', t: 'ب' } }, 11: { c: 'work' } });
  // وتغيير اسم الجزء كله من أول سطر فيه لسه شغال
  assert.deepEqual(applySpan(hrs, [[10, 0]], 'work', 'د', 4), { ...hrs, 10: { c: 'work', t: 'د' } });
});

test('تحدّي الفترة: القروش بتتحسب، والمشروع اللي خلص بعد الفترة مابينجّحهاش، والهدف نص ساعة نص', () => {
  const days = [{ key: '2027-01-02', data: { exp: [{ id: 'a', a: 100.04 }], inc: [{ id: 'b', a: 99.96 }] } }];
  const P = (goal) => ({ id: 'p', from: '2027-01-01', to: '2027-01-07', goal: { title: 'x', ...goal } });
  assert.equal(evalPeriodGoal(P({ kind: 'target', source: 'spend', dir: 'max', target: 100 }), { days, today: '2027-01-10' }).succeeded, false);
  assert.equal(evalPeriodGoal(P({ kind: 'target', source: 'income', target: 100 }), { days, today: '2027-01-10' }).succeeded, false);

  const goals = [{ id: 'g', kind: 'project', t: 'م', st: 'active', steps: [{ id: 1, t: 'أ', done: true, doneOn: '2027-01-09' }] }];
  const tasks = [{ id: 't', goalId: 'g', t: 'ب', done: true, dAt: at('2027-01-09T12:00') }];
  const late = evalPeriodGoal(P({ kind: 'project', source: 'goal:g' }), { goals, tasks, today: '2027-01-10' });
  assert.deepEqual([late.cur, late.target, late.succeeded], [0, 2, false]);

  const half = [{ key: '2027-01-02', data: { hrs: { 9: { c: 'work', b: { c: '' } } } } }];
  const w = evalPeriodGoal(P({ kind: 'target', source: 'work', target: 0.5 }), { days: half, today: '2027-01-03' });
  assert.deepEqual([w.cur, w.target, w.pct], [0.5, 0.5, 100]);
  assert.equal(evalGoal({ id: 'g', m: 'time', src: { kind: 'work' }, target: 0.5 }, { days: half, today: '2027-01-03' }).pct, 100);
});

test('المشاريع: المهمة المربوطة بتتحسب في السرعة، وبيومها هي، والبداية باليوم المنطقي', () => {
  const g = { id: 'g', kind: 'project', st: 'active', t: 'م', from: '2027-01-02', steps: [{ id: 1, t: 'أ', done: true, doneOn: '2027-01-02' }, { id: 2, t: 'ب' }] };
  const linked = [{ id: 't', goalId: 'g', t: 'ج', done: true, dAt: at('2027-01-20T12:00') }];
  const [p] = projectsPace([g], linked, '2027-01-20', [], { keys: [] });
  assert.equal(p.rate, 0.5);
  assert.notEqual(p.state, 'stopped');

  // اتعملت ٣:٥٠ وخلصت ٤:٠٥: تبع يوم ٩، زي ما السطر سجّلها
  const t2 = [{ id: 't', goalId: 'g', t: 'ج', done: true, dAt: at('2027-01-10T04:05'), dDay: '2027-01-09' }];
  assert.equal(stepsNow(g, t2, '2027-01-09').cur, 2);
  assert.equal(todayTasks(t2, '2027-01-09').length, 1);
  assert.equal(todayTasks(t2, '2027-01-10').length, 0);

  const night = { ...g, from: undefined, at: at('2027-01-01T01:30'), steps: [{ id: 1, t: 'أ', done: true, doneOn: '2026-12-31' }, { id: 2, t: 'ب' }] };
  assert.equal(projectsPace([night], [], '2027-01-02', [], {})[0].start, '2026-12-31');
});

test('الجمعية: القبض بيبان قبلها بأيام وبمبلغ القبض، حتى جوه نفس الشهر', () => {
  const gam = (turn, day) => ({ id: 'g', k: 'gam', n: 'جمعية', a: 1000, cnt: 5, pre: 0, turn, day, ym: '2027-01' });
  const same = rcDue([gam(1, 31)], [], '2027-01-29');
  assert.deepEqual(same.soon.filter((x) => x.getting).map((x) => [x.due, x.getA]), [['2027-01-31', 5000]]);
  const next = rcDue([gam(2, 1)], [], '2027-01-30');
  assert.deepEqual(next.soon.filter((x) => x.getting).map((x) => [x.due, x.getA]), [['2027-02-01', 5000]]);
});

test('الإعدادات والنسخة الاحتياطية: لون أو نص غلط مابيوصلش للصفحة ولا بيوقّعها', () => {
  const s = normalizeSettings({ timeCats: [{ id: 'xy', name: 'أ', icon: 'moon', color: 'work" data-x="1' }, { id: 'ok1', name: 'ب', icon: 'moon', color: 'learn' }] });
  for (const c of s.timeCats) assert.match(`${c.id}${c.color}`, /^[\w-]+$/);
  assert.equal(s.timeCats.at(-1).color, 'learn');
  const file = (id, data) => JSON.stringify({ app: 'waraqat-alyawm', v: 1, docs: [{ id, data, updatedAt: 1 }] });
  for (const data of [{ p1t: 7 }, { rvw: { next: 'x' } }, { top: {} }]) assert.throws(() => parseBackup(file('day/2027-01-02', data)));
  assert.equal(parseBackup(file('day/2027-01-02', { p1t: 'كلام', rvw: { next: ['أ', ''] } })).length, 1);
  assert.doesNotThrow(() => rulesNow([{ key: '2027-01-02', data: { rvw: { next: 'x' } } }], '2027-01-09'));
});

test('الجُمل: الصفر صفر، والمزاج لوحده تسجيل، ولحظة واحدة مش نمط', () => {
  assert.equal(durAr(0), 'صفر');
  const v = dayVerdict({ mood: 4 }, { today: '2027-01-04', key: '2027-01-04', isToday: true });
  assert.doesNotMatch(v.big, /مفيش تسجيل/);
  const one = [{ key: '2027-01-04', data: { moments: [{ id: 'm', k: 'low', why: ['أ', 'ب', 'ج'], ts: at('2027-01-04T10:00') }] } }];
  assert.equal(statePatterns(one, { today: '2027-01-04', settings: {} }).lines.find((l) => l.id === 'lowWhy'), undefined);
});

test('الفترات: فترتين على نفس الأيام مابيتقبلوش', () => {
  const ps = [{ id: 'a', from: '2027-01-20', to: '2027-01-30' }];
  assert.equal(periodOverlap(ps, { from: '2027-01-20', to: '2027-01-30' })?.id, 'a');
  assert.equal(periodOverlap(ps, { from: '2027-01-31', to: '2027-02-05' }), null);
  assert.equal(periodOverlap(ps, { id: 'a', from: '2027-01-21', to: '2027-01-30' }), null);
});

test('الأسبوع: مهمة مربوطة خلصت بعد آخر الأسبوع مابتتحسبش فيه', () => {
  const g = { id: 'g', kind: 'project', st: 'active', t: 'م', from: '2027-01-02', steps: [{ id: 1, t: 'أ', done: true, doneOn: '2027-01-03' }] };
  const tasks = [{ id: 't', goalId: 'g', t: 'ب', done: true, dAt: at('2027-01-12T12:00') }];
  assert.equal(weekPlan([g], tasks, [], '2027-01-02', {}, [], '2027-01-14')[0].cur, 1);
  assert.equal(weekPlan([g], tasks, [], '2027-01-09', {}, [], '2027-01-14')[0].cur, 2);
});

test('تصنيف المصروف: كلمة كاملة، مش حتة من كلمة', () => {
  assert.deepEqual(['ادوات', 'مكتب', 'نتفلكس', 'هدية بنتي', 'اكاديمية', 'النت', 'والغدا', 'دواء'].map((w) => guessExpCat(w)),
    ['شغل', 'شغل', 'اشتراكات', 'شخصي', null, 'بيت', 'أكل', 'صحة']);
});

test('وقت أولوية بكرة: «٩م» و«٩ص» من غير مسافة', () => {
  assert.deepEqual(['٩م', '9ص', '١٢م', '٩ م'].map(nextAt), ['21:00', '09:00', '12:00', '21:00']);
});

test('الحسابات: تحويل لحساب اتمسح من جهاز تاني لسه خارج من رصيد الباقي', () => {
  const a = { id: 'a', n: 'أ', since: '2027-01-01', adj: [{ id: 'x', d: '2027-01-01', a: 100, first: true }] };
  const days = [{ key: '2027-01-05', data: { tr: [{ id: 't', f: 'a', t: 'gone', a: 40 }] } }];
  assert.equal(acBalance(a, { accounts: [a], days }), 60);
  assert.equal(knownTransfer([a], 'x', 'y', '2027-01-05'), false);
  assert.equal(knownTransfer([a], 'a', 'gone', '2026-12-30'), false);
});

test('الفترات اللي فاتت: اللي عدّت السقف مابتتكتبش ١٠٠٪ كأنها نجحت', async () => {
  globalThis.document ??= { addEventListener() {} };
  globalThis.window ??= { addEventListener() {} };
  const { pastPeriodsSheet } = await import('../js/views/settings.js');
  const goal = { title: 'صرف أقل', kind: 'target', source: 'spend', dir: 'max', target: 5000, unit: 'ج' };
  const html = pastPeriodsSheet({
    today: '2026-12-31', metrics: [], goals: [], tasks: [], settings: {},
    periods: [{ id: 'p', from: '2026-11-01', to: '2026-11-30', goal }],
  }, [{ key: '2026-11-05', data: { exp: [{ id: 'x', a: 6500 }] } }]).body;
  assert.match(html, /عدّى السقف/);
  assert.doesNotMatch(html, /١٠٠٪/);
});
