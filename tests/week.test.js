// اختبارات week.js (صفحة «مراجعة الأسبوع») — شغّلها بـ: node --test --test-name-pattern "الأسبوع"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  weekStart, weekLabel, timeGroup, groupNames, weekMap, phoneWeek, weekTime, weekPlan, weekHabits,
  weekNotes, patchReview, weekRules, cycleRule, patchRuleTick,
} from '../js/week.js';
import { normalizeSettings, allTimeCatMap } from '../js/logic.js';

// مجال «تشتيت» زيادة بنفس لون التلفون، زي إعدادات مصطفى
const cats = [...normalizeSettings().timeCats.map((c) => (c.id === 'distract' ? { ...c, name: 'تلفون' } : c)),
  { id: 'tc1', name: 'تشتيت', icon: 'distract', color: 'distract', on: true, custom: true }];
const cfg = normalizeSettings({ timeCats: cats, workTarget: 2, screenLimit: 1 });

// السبت ٢٨ نوفمبر: نوم ٤ الفجر، شغل ٥ ونصها التاني تلفون، شغل ٩ و١٠، تعلم ١١، تشتيت ١٠ بالليل
const sat = '2026-11-28';
const day28 = {
  hrs: {
    4: { c: 'sleep' },
    5: { c: 'work', t: 'إيميلات', b: { c: 'distract' } },
    9: { c: 'work' }, 10: { c: 'work' }, 11: { c: 'learn' },
    22: { c: 'tc1', t: 'ريلز' },
  },
  wird: 2, azkm: 1, azke: -1,
  rvt: { 1: 2, 2: -1 },
};
const days = [
  { key: '2026-11-21', data: { rvw: { next: ['', 'مشي ربع ساعة', 'نوم ١٢'] } } },
  { key: sat, data: day28 },
  { key: '2026-11-29', data: { wird: 2, rvt: { 1: 2 } } },
];

test('الأسبوع: من السبت للجمعة، والعنوان بالتاريخ', () => {
  assert.equal(weekStart('2026-12-03'), sat); // الخميس ٣ ديسمبر
  assert.equal(weekStart(sat), sat);
  assert.equal(weekStart('2026-12-04'), sat); // الجمعة آخر الأسبوع
  assert.equal(weekLabel(sat), 'من السبت ٢٨ نوف للجمعة ٤ ديس');
});

test('الأسبوع: المجموعات من لون المجال، فالتشتيت الزيادة بيتعد تلفون', () => {
  const map = allTimeCatMap(cfg);
  assert.equal(timeGroup('sleep', map), 's');
  assert.equal(timeGroup('distract', map), 'p');
  assert.equal(timeGroup('tc1', map), 'p');
  assert.equal(timeGroup('learn', map), 'w');
  assert.equal(timeGroup('move', map), 'o');
  assert.equal(timeGroup('', map), '');
  assert.equal(timeGroup('مش موجود', map), '');
  assert.equal(groupNames(cfg).p, 'تلفون وتشتيت');
  assert.equal(groupNames(cfg).w, 'شغل وتعلم ودين');
});

test('الأسبوع: يومك بالنص ساعة ٧ صفوف في ٤٨ خانة، وخط نص الليل في مكانه', () => {
  const wm = weekMap(days, sat, cfg);
  assert.equal(wm.rows.length, 7);
  assert.equal(wm.rows[0].key, sat);
  assert.ok(wm.rows.every((r) => r.slots.length === 48));
  const s = wm.rows[0].slots;
  assert.deepEqual([s[0].g, s[1].g, s[2].g, s[3].g], ['s', 's', 'w', 'p']); // ٤ نوم، ٥ شغل ونصها التاني تلفون
  assert.equal(s[2].t, 'إيميلات');
  assert.equal(wm.midnight, 40); // اليوم بيبدأ ٤ الفجر، فـ ١٢ بالليل بعد ٢٠ ساعة
  assert.deepEqual(wm.rows[0].by, { s: 1, p: 1.5, w: 3.5, o: 0 });
  assert.equal(wm.rows[0].full, true); // ٥ ساعات غير النوم
  assert.equal(wm.rows[1].full, false); // الأحد مفيهوش وقت
});

test('الأسبوع: التلفون في كل ساعة، وكام في المية منه بعد ٥ العصر', () => {
  const ph = phoneWeek(days, sat, cfg);
  assert.equal(ph.total, 1.5);
  assert.equal(ph.byHour[ph.hours.indexOf(22)], 1);
  assert.equal(ph.byHour[ph.hours.indexOf(5)], 0.5);
  assert.equal(ph.peak, 22);
  assert.equal(ph.latePct, 67); // ساعة من ساعة ونص بعد ٩ بالليل
  assert.equal(ph.perDay, 1.5); // يوم كامل واحد
  assert.deepEqual(ph.periods.map((p) => p.hours), [0.5, 0, 0, 1]);
  assert.equal(phoneWeek([], sat, cfg).perDay, null);
});

test('الأسبوع: متوسط اليوم قدام المطلوب، والتلفون والتشتيت صف واحد قدام الحد', () => {
  const t = weekTime(days, sat, cfg);
  assert.equal(t.n, 1);
  const row = (id) => t.rows.find((r) => r.id === id);
  assert.deepEqual([row('work').hours, row('work').state], [2.5, 'ok']); // الهدف ٢
  assert.deepEqual([row('learn').hours, row('learn').state], [1, 'attn']); // التركيز ٣
  assert.deepEqual([row('phone').hours, row('phone').state, row('phone').name], [1.5, 'over', 'تلفون وتشتيت']); // الحد ١
  assert.deepEqual([row('sleep').hours, row('sleep').state], [1, 'attn']);
  assert.equal(t.rows[0].id, 'work'); // الأكبر الأول
  assert.deepEqual([t.met, t.withTarget], [1, 4]);
  assert.deepEqual(weekTime([], sat, cfg), { n: 0, rows: [], met: 0, withTarget: 0 });
});

test('الأسبوع: المشاريع قدام المفروض (خطوة كل يوم من أولها)', () => {
  const steps = (n, done) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, t: `خطوة ${i + 1}`, ...done(i) }));
  const goals = [
    // بدأ السبت، وخلص ٢ (واحدة منهم الأسبوع ده): المفروض ٤ لحد الثلاث ١ ديسمبر ← متأخر ٢
    { id: 'a', kind: 'project', st: 'active', m: 'steps', from: sat, t: 'حفظ',
      steps: steps(10, (i) => (i === 0 ? { done: true } : i === 1 ? { done: true, doneOn: '2026-11-29' } : { done: false })) },
    // آخر خطوة اتعملت الأسبوع اللي فات ← واقف
    { id: 'b', kind: 'project', st: 'active', m: 'steps', from: '2026-11-20', t: 'إنجليزي',
      steps: steps(35, (i) => (i < 3 ? { done: true, doneOn: '2026-11-20' } : { done: false })) },
    // اتعمل الاتنين ٣٠ نوفمبر من غير from: المفروض ٢، وخلص ٣ ← ماشي
    { id: 'c', kind: 'project', st: 'active', m: 'steps', at: new Date('2026-11-30T10:00:00').getTime(), t: 'كورس', pri: true,
      steps: steps(48, (i) => ({ done: i < 3 })) },
    { id: 'd', kind: 'project', st: 'frozen', m: 'steps', from: sat, t: 'مجمّد', steps: steps(3, () => ({ done: false })) },
  ];
  const pl = weekPlan(goals, [], days, sat, cfg, [], '2026-12-01');
  assert.deepEqual(pl.map((p) => p.id), ['c', 'a', 'b']); // المجمّد مش هنا، والمهم الأول
  const [c, a, b] = pl;
  assert.deepEqual([a.cur, a.total, a.expected, a.gap, a.week, a.state, a.pace], [2, 10, 4, 2, 1, 'late', 'خطوة كل يوم']);
  assert.deepEqual([b.cur, b.expected, b.week, b.state], [3, 12, 0, 'stopped']);
  assert.deepEqual([c.cur, c.expected, c.week, c.state], [3, 2, null, 'ok']);
  // أسبوع فات: الخطوة اللي اتعملت بعده (٢٩ نوفمبر) مابتتحسبش فيه
  const old = weekPlan(goals, [], days, '2026-11-21', cfg, [], '2026-12-01');
  assert.equal(old.find((p) => p.id === 'a').cur, 1);
});

test('الأسبوع: جدول العادات (تم، جزئي، لأ، فاضي، لسه ماجاش)', () => {
  const h = weekHabits(days, sat, cfg, '2026-11-30');
  const row = (k) => h.rows.find((r) => r.k === k);
  assert.deepEqual(row('wird').cells, ['done', 'done', '', 'future', 'future', 'future', 'future']);
  assert.equal(row('wird').done, 2);
  assert.equal(row('azkm').cells[0], 'part');
  assert.equal(row('azke').cells[0], 'no');
  assert.equal(h.passed, 3);
  assert.equal(h.avg, 0.7); // ٢ تم في ٣ أيام
  assert.deepEqual(h.perDay, [1, 1, 0, null, null, null, null]);
  assert.equal(h.best.k, 'wird');
  assert.equal(h.total, 8);
});

test('الأسبوع: «كان المفروض» والـ ٣ حاجات بيتحفظوا في السبت، والفاضي بيتشال', () => {
  let r = patchReview(undefined, { sec: 'map', value: 'نام قبل ١٢' });
  assert.deepEqual(r, { n: { map: 'نام قبل ١٢' } });
  r = patchReview(r, { rule: 1, value: 'مشي' });
  assert.deepEqual(r, { n: { map: 'نام قبل ١٢' }, next: ['', 'مشي', ''] });
  r = patchReview(r, { sec: 'map', value: '  ' });
  assert.deepEqual(r, { next: ['', 'مشي', ''] });
  assert.deepEqual(patchReview(r, { rule: 1, value: '' }), { stop: true });
  assert.deepEqual(weekNotes(days, '2026-11-21').next, ['', 'مشي ربع ساعة', 'نوم ١٢']);
  assert.deepEqual(weekNotes(days, sat), { n: {}, next: ['', '', ''] });
});

test('الأسبوع: الـ ٣ حاجات بتاعة الأسبوع ده جاية من مراجعة اللي قبله، وعلامة كل يوم', () => {
  const w = weekRules(days, sat, '2026-11-30');
  assert.deepEqual(w.rules.map((r) => [r.i, r.t]), [[1, 'مشي ربع ساعة'], [2, 'نوم ١٢']]);
  assert.deepEqual(w.rules[0].cells.slice(0, 4), ['done', 'done', '', 'future']);
  assert.deepEqual(w.rules[1].cells.slice(0, 2), ['no', '']);
  assert.deepEqual([w.done, w.possible], [2, 6]);
  assert.deepEqual(weekRules(days, '2026-12-05').rules, []); // الأسبوع اللي بعده: لسه مفيش
  assert.deepEqual([cycleRule(undefined), cycleRule(2), cycleRule(-1)], [2, -1, '']);
  assert.deepEqual(patchRuleTick(undefined, 0, 2), { 0: 2 });
  assert.equal(patchRuleTick({ 1: 2 }, 1, ''), '');
});
