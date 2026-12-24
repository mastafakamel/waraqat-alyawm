// اختبارات summary.js (الخلاصة في «الخطة» و«اتجاهي»، وشاشة «قرّر») — شغّلها بـ: node --test tests/summary.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  verdictOf, toDecide, decideWhy, decideLabel, plansOf, gather, colsOf, dirSummary, moveLine, lifeLine, finishedIn, momentsIn,
  experimentNow, planHead, axisOf, endLine, periodAhead, nextWhy, capacityOf, dueChoices, needFor, whenW, FAR,
} from '../js/summary.js';
import { rulesNow } from '../js/direction.js';
import { addDays } from '../js/logic.js';

const today = '2026-12-24';
const D = (i) => addDays(today, -i);
/** مشروع بخطوات: ago = من كام يوم خلصت كل خطوة، وopen = كام خطوة لسه. */
const proj = (id, ago, open, extra = {}) => ({
  id, kind: 'project', t: `مشروع ${id}`, st: 'active', m: 'steps', from: '2026-12-03',
  steps: [...ago.map((d, i) => ({ id: `${id}${i}`, t: `${id} خلصت ${i + 1}`, done: true, doneOn: D(d) })),
    ...Array.from({ length: open }, (_, i) => ({ id: `${id}o${i}`, t: `${id} جاية ${i + 1}`, done: false }))],
  ...extra,
});
const st = (goals, extra = {}) => ({ today, goals, tasks: [], periods: [], metrics: [], settings: {}, ...extra });
const one = (goal, days = []) => plansOf(st([goal]), days)[0];
const every = Array.from({ length: 14 }, (_, i) => 13 - i); // خطوة كل يوم في آخر ١٤ يوم

test('حالة المشروع: ماشي، ومحتاج يزوّد، ومعاده ماينفعش، ومن غير معاد، وواقف، وخلص، ومن غير خطوات', () => {
  const live = one(proj('a', every, 7, { to: '2027-01-10' }));
  assert.deepEqual([live.st, live.decide, live.own], ['live', false, true]);
  // ٣ خطوات في ١٤ يوم وفاضل ١٠ خطوات في ٣٠ يوم: لازم يزوّد، بس لسه ينفع
  const push = one(proj('b', [12, 6, 1], 10, { to: D(-30) }));
  assert.equal(push.st, 'push');
  assert.equal(push.decide, false, 'اللي ينفع يتلحق مش «محتاج قرار»');
  assert.equal(push.more, Math.max(1, Math.ceil((10 / 30) * 7 - push.rate)));
  assert.ok(push.late > 0);
  // ٣٠ خطوة في ٥ أيام: المعاد نفسه هو المشكلة
  const date = one(proj('c', [12, 6, 1], 30, { to: D(-5) }));
  assert.deepEqual([date.st, date.decide, date.passed], ['date', true, undefined]);
  const passed = one(proj('d', [6, 1], 5, { to: D(2) }));
  assert.deepEqual([passed.st, passed.passed], ['date', true]);
  assert.equal(decideWhy(passed, today), 'معاده ٢٢ ديس عدّى');
  const none = one(proj('e', [6, 1], 5));
  assert.deepEqual([none.st, none.decide, none.own], ['none', true, false]);
  assert.equal(decideWhy(none, today), 'ماشي من غير معاد');
  const still = one(proj('f', [12, 9], 5, { to: D(-60) }));
  assert.deepEqual([still.st, still.idle, still.decide], ['still', 9, true]);
  assert.equal(decideWhy(still, today), 'واقف من ٩ أيام');
  assert.equal(one(proj('g', [3, 2], 0)).st, 'done');
  const empty = one(proj('h', [], 0));
  assert.deepEqual([empty.st, empty.decide], ['empty', false], 'من غير خطوات: محتاج أول خطوة، مش قرار');
});

test('التوقّع بيتهز يوم ولا اتنين: لسه «في معاده»', () => {
  const p = { id: 'x', kind: 'steps', total: 30, cur: 20, rate: 5, dueWhy: 'to', due: D(-12), eta: D(-14), start: '2026-12-03', lastStep: D(1) };
  assert.equal(verdictOf(p, today).st, 'live');
  assert.equal(verdictOf({ ...p, eta: D(-16) }, today).st, 'push');
});

test('«واقف» بياخد أسبوع بعد أي قرار أو حد أدنى أو بداية، قبل ما الصفحة تسأل عليه', () => {
  const old = proj('a', [15, 12], 6);
  assert.equal(one(old).st, 'still');
  assert.equal(one({ ...old, decOn: D(3), to: '2027-01-20' }).st, 'push', 'لسه مقرر من ٣ أيام');
  assert.equal(one({ ...old, decOn: D(7), to: '2027-01-20' }).st, 'still', 'عدّى أسبوع ومفيش خطوة: يتسأل تاني');
  assert.equal(one({ ...old, min: 'نص صفحة', minDays: [D(2)] }).st, 'none', 'الحد الأدنى بيتحسب حركة');
  const min = one({ ...old, min: 'نص صفحة', minDays: [D(8)] });
  assert.deepEqual([min.st, min.idle, min.rest], ['still', 12, 8]);
  assert.equal(decideWhy(min, today), 'واقف من ٨ أيام', 'من آخر حركة، مش من آخر خطوة');
  const fresh = one(proj('n', [], 10, { from: D(2) }));
  assert.equal(fresh.st, 'none');
  assert.equal(endLine(fresh, today), 'لسه مابدأش');
});

test('محتاج قرار: الواقف الأول، وبعده اللي معاده ماينفعش، وبعده اللي من غير معاد', () => {
  const ps = [{ id: 1, st: 'none', decide: true }, { id: 2, st: 'live' }, { id: 3, st: 'date', decide: true }, { id: 4, st: 'still', decide: true }];
  assert.deepEqual(toDecide(ps).map((p) => p.id), [4, 3, 1]);
  assert.equal(decideLabel(1), 'محتاج قرار');
  assert.equal(decideLabel(2), 'اتنين محتاجين قرار، ابدأ بـ');
  assert.equal(decideLabel(3), '٣ محتاجين قرار، ابدأ بـ');
});

const day = (i, { sleep = '23:00', wake = '07:00', phone = 1, work = 3, prayers = 5 } = {}) => {
  const hrs = {};
  for (let h = 0; h < 7; h += 1) hrs[h] = { c: 'sleep' };
  let h = 8;
  for (let k = 0; k < work; k += 1) hrs[h++] = { c: 'work' };
  for (let k = 0; k < phone; k += 1) hrs[h++] = { c: 'distract' };
  hrs[h++] = { c: 'learn' };
  const p = Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].slice(0, prayers).map((k) => [k, 1]));
  return { key: D(i), data: { hrs, sleep, wake, prayers: p } };
};

test('الخلاصة: خطواتك قدام اللي قبلها، ويومك، والأيام النشطة من غير النهارده', () => {
  const days = [...Array.from({ length: 6 }, (_, i) => day(i + 1, { phone: 1, work: 4 })), ...Array.from({ length: 7 }, (_, i) => day(i + 7, { phone: 4, work: 2 }))];
  const goals = [proj('a', [12, 6, 5, 4, 3, 2, 1, 0], 9, { to: '2027-01-05' })];
  const d = gather(st(goals), days, '7');
  const x = dirSummary(d);
  assert.equal(x.added, 7);
  assert.equal(x.prev, 1);
  assert.equal(x.title, 'خطواتك أكتر من اللي قبلها، ويومك أحسن');
  assert.deepEqual([x.on, x.of, x.todayOn], [6, 6, true]);
  assert.equal(x.since, '');
  assert.ok(x.up >= 2 && x.up <= x.cmp);
  assert.deepEqual(x.decide, []);
  assert.deepEqual(moveLine(d), { text: 'ضفت ٧ خطوات', name: '' });
});

test('الخلاصة: لما النصّين عكس بعض بتقول «بس»، وفرق خطوة واحدة = زي بعض', () => {
  const base = { today, rk: { keys: [D(1), D(0)], prev: [D(3), D(2)] }, closed: [] };
  const p = (added, addedPrev) => ({ kind: 'steps', total: 9, cur: 3, added, addedPrev, idle: 1, perDay: [], minOn: [] });
  const r = (...t) => t.map((trend, i) => ({ id: i, trend }));
  assert.equal(dirSummary({ ...base, ps: [p(5, 2)], rows: r('worse', 'worse', 'better') }).title, 'خطواتك أكتر من اللي قبلها، بس يومك أقل');
  assert.equal(dirSummary({ ...base, ps: [p(2, 5)], rows: r('worse', 'worse') }).title, 'خطواتك أقل من اللي قبلها، ويومك أقل');
  assert.equal(dirSummary({ ...base, ps: [p(4, 5)], rows: r('better', 'worse') }).title, 'خطواتك قد اللي قبلها، ويومك فيه أحسن وفيه أقل');
  assert.equal(dirSummary({ ...base, ps: [{ ...p(0, 5), idle: 4 }], rows: [] }).title, 'مفيش خطوات من ٤ أيام');
  assert.equal(dirSummary({ ...base, ps: [], rows: [] }).title, 'مفيش مشروع شغّال');
});

test('الخلاصة: قبل ٣ ديسمبر مفيش مقارنة بالخطوات، والأيام دي مابتتحسبش «مش نشطة»', () => {
  const x = dirSummary(gather(st([proj('a', [20, 5, 1], 9)]), [], '14'));
  // ١٤ يوم من ١١ ديسمبر: اللي قبلها بيبدأ ٢٧ نوفمبر
  assert.equal(x.prev, null);
  assert.equal(x.title, 'عملت خطوتين');
  const p = dirSummary(gather(st([proj('a', [20, 5, 1], 9)], { periods: [{ id: 'q', from: '2026-11-28', to: '2026-12-31' }] }), [], 'p'));
  assert.equal(p.since, '2026-12-03');
  assert.equal(p.of, 21, 'من ٣ لـ ٢٣ ديسمبر');
});

test('مشروع خلص في المدة: خطواته بتفضل محسوبة، ومالوش قرار', () => {
  const goals = [proj('a', [5, 1], 9, { to: '2027-02-20' }), proj('z', [4, 3, 2], 0, { st: 'done', done: true })];
  const d = gather(st(goals), [], '7');
  assert.deepEqual(d.ps.map((p) => p.id), ['a']);
  assert.deepEqual(d.closed.map((p) => [p.id, p.added, p.was, p.decide]), [['z', 3, 'done', false]]);
  assert.equal(dirSummary(d).added, 5);
  assert.deepEqual(moveLine(d), { text: 'أكتر حركة في {n}', name: 'مشروع z' });
  assert.equal(finishedIn(st(goals), d.rk.keys).length, 5, 'نفس العدد اللي في الصندوق');
});

test('يومك: من غير أيام كفاية في الناحيتين مفيش «كان»، والنهارده مابيدخلش في المتوسط', () => {
  const days = [day(0, { phone: 9 }), day(1), day(2), day(3), day(8), day(9)];
  const d = gather(st([]), days, '7');
  const row = (id) => d.rows.find((r) => r.id === id);
  assert.equal(row('phone').v, 1, 'النهارده لسه ماخلصش');
  assert.deepEqual([row('phone').prev, row('phone').trend], [null, '']);
  assert.equal(row('phone').series.at(-1), 9, 'بس عموده بيتعرض');
  const e = gather(st([]), [...days, day(10)], '7');
  assert.equal(e.rows.find((r) => r.id === 'phone').prev, 1);
});

test('عنوان يومك: كام حاجة اتحسنت وأبعد حاجة عن المطلوب، والتعلم عمره ما يتقال عليه ناقص', () => {
  const r = (id, name, v, target, trend = '', extra = {}) => ({ id, name, unit: 'h', v, target, trend, ...extra });
  assert.equal(lifeLine([r('sleep', 'النوم', 6, 7.5), r('phone', 'التلفون', 5, 2, 'better')]), 'حاجة اتحسنت، ولسه التلفون زيادة ٣ ساعات');
  assert.equal(lifeLine([r('sleep', 'النوم', 7.5, 7.5), r('work', 'الشغل', 6, 6)]), 'النوم والشغل في المطلوب');
  assert.equal(lifeLine([r('sleep', 'النوم', 10, 7.5, '', { max: 9 })]), 'النوم زيادة ساعة');
  assert.equal(lifeLine([r('learn', 'التعلم', 0.5, null)]), 'زي اللي قبلها');
  assert.equal(lifeLine([r('phone', 'التلفون', 1, 2, 'better')]), 'حاجة اتحسنت، والتلفون تحت الحد');
  assert.equal(lifeLine([r('sleep', 'النوم', null, 7.5)]), '');
});

test('الأعمدة: يوم بيوم لحد ١٤، وبعد كده أسابيع معدودة من النهارده لورا', () => {
  const keys = (n) => Array.from({ length: n }, (_, i) => D(n - 1 - i));
  assert.equal(colsOf(keys(14)).length, 14);
  assert.equal(colsOf(keys(14)).at(-1).now, true);
  const w = colsOf(keys(24));
  assert.deepEqual(w.map((c) => c.ix.length), [3, 7, 7, 7]);
  assert.deepEqual([w[0].k, w.at(-1).to, w.at(-1).weekly], [D(23), today, true]);
});

test('أهم حاجة حصلت: الأحدث الأول، والفاضي مابيتعدّش', () => {
  const days = [{ key: D(3), data: { top: 'قديمة' } }, { key: D(1), data: { top: ' جديدة ' } }, { key: D(2), data: { top: '  ' } }, { key: D(30), data: { top: 'بره المدة' } }];
  assert.deepEqual(momentsIn(days, [D(3), D(2), D(1), D(0)]), [{ k: D(1), t: 'جديدة' }, { k: D(3), t: 'قديمة' }]);
});

test('تجربة الأسبوع: الحكم بعد ٣ علامات، والأسبوع الجاي بيتقري من سبت الأسبوع ده', () => {
  // ٢٤ ديسمبر خميس، فالأسبوع من السبت ١٩، والتجربة متكتبة على سبت ١٢
  const rule = { key: '2026-12-12', data: { rvw: { next: ['الموبايل بره الأوضة', '', ''] } } };
  const marks = (...v) => v.map((x, i) => ({ key: addDays('2026-12-19', i), data: { rvt: { 0: x } } }));
  const now = (days) => experimentNow(rulesNow(days, today), days, today);
  assert.equal(now([rule]).line, 'علّم عليها كل يوم، والحكم بعد ٣ أيام');
  assert.equal(now([rule, ...marks(2)]).line, 'نجحت ١ من ١ لحد دلوقتي');
  const good = now([rule, ...marks(2, 2, -1, 2)]);
  assert.deepEqual([good.line, good.ask, good.next], ['نجحت ٣ من ٤، تستاهل تكمّل', true, '']);
  assert.equal(now([rule, ...marks(2, -1, -1)]).line, 'نجحت ١ من ٣، صغّرها أو غيّرها');
  assert.match(now([rule, ...marks(-1, -1, -1)]).line, /ما نفعتش ٣ مرات/);
  const kept = [rule, { key: '2026-12-19', data: { rvt: { 0: 2 }, rvw: { next: ['صفحة بعد الفجر', '', ''] } } }];
  assert.equal(now(kept).next, 'صفحة بعد الفجر');
  assert.equal(now(kept).ex.t, 'الموبايل بره الأوضة', 'تجربة الأسبوع ده مابتتغيّرش لحد الجمعة');
  assert.equal(now([]).ex, null);
});

test('الخطة: الجملة الكبيرة بتقول المتأخر وكام واحد محتاج قرار', () => {
  const p = (s, extra = {}) => ({ st: s, short: 'الكورس', decide: ['none', 'still', 'date'].includes(s), ...extra });
  assert.deepEqual(planHead([p('push', { late: 5 }), p('none'), p('still')]), { text: '{n} هيخلص بعد معاده بـ ٥ أيام، واتنين محتاجين قرار', name: 'الكورس' });
  assert.equal(planHead([p('live'), p('live'), p('live')]).text, 'الـ ٣ ماشيين في معادهم');
  assert.equal(planHead([p('live')]).text, '{n} ماشي في معاده');
  assert.equal(planHead([p('none'), p('none'), p('still')]).text, 'الـ ٣ محتاجين قرار');
  assert.equal(planHead([p('still')]).text, 'واحد محتاج قرار');
  assert.match(planHead([p('done')]).text, /^خلصت كل الخطوات/);
  assert.match(planHead([p('empty')]).text, /^حدّد أول خطوة/);
});

test('الخطة: المحور من النهارده، والبعيد جداً مابيزقّش الباقي، والسطر بيقول «بعد أكتر من ٣ شهور»', () => {
  const ps = [{ eta: D(-20), oneEta: null, own: true, due: D(-40) }, { eta: D(-400), own: false, due: null }];
  const ax = axisOf(ps, today, '2026-12-31');
  assert.equal(ax.at(today), 0);
  assert.ok(ax.at(D(-20)) > 20 && ax.at(D(-40)) < 50);
  assert.equal(ax.at(D(-400)), 100);
  assert.equal(ax.pe, '2026-12-31');
  assert.equal(axisOf(ps, today, '2027-12-31').pe, '', 'آخر الفترة بره الرسمة');
  assert.ok(ax.months.every((k) => k.endsWith('-01')));
  assert.equal(endLine({ st: 'none', rate: 1, eta: D(-(FAR + 1)) }, today), 'بعد أكتر من ٣ شهور');
  assert.equal(endLine({ st: 'none', rate: 1, eta: D(-20) }, today), 'حوالي ١٣ ينا');
  assert.equal(endLine({ st: 'live', rate: 5, eta: D(-20) }, today), '١٣ ينا');
  assert.equal(whenW('2027-12-24', today), '٢٤ ديس ٢٠٢٧');
});

test('الخطة: الفترة هتوصّل مشروعها لفين، ومابتخمّنش مشروع تاني لو مشروعها مش شغّال', () => {
  const ps = [{ id: 'a', kind: 'steps', left: 27, cur: 21, total: 48, rate: 5 }, { id: 'b', kind: 'steps', left: 4, cur: 1, total: 5, rate: 14 }];
  const per = { from: '2026-12-01', to: '2026-12-31' };
  assert.deepEqual([periodAhead(ps, per, today, 'a').left, periodAhead(ps, per, today, 'a').at], [7, 26]);
  assert.equal(periodAhead(ps, per, today, 'b').at, 5, 'مش أكتر من كل الخطوات');
  assert.equal(periodAhead(ps, per, today, 'zz').p, null);
  assert.equal(periodAhead(ps, { to: today }, today), null);
});

test('الجاية: «معادها الأقرب» بتتقال بس لو صح', () => {
  assert.equal(nextWhy([{ own: true, due: D(-9) }, { own: true, due: D(-20) }]), 'ابدأ بالأولى، معادها الأقرب');
  assert.equal(nextWhy([{ own: true, due: D(-30), pri: true }, { own: true, due: D(-20) }]), 'ابدأ بالأولى، دي الأولوية');
  assert.equal(nextWhy([{ own: false }, { own: true, due: D(-20) }]), 'خطوة واحدة من كل مشروع');
  assert.equal(nextWhy([{ own: false }]), 'خطوة واحدة، والباقي بعدين');
});

test('قرّر: التحذير بقدرتك بأرقامك، والاختيارات اللي مالهاش معنى مابتتعرضش، والمعاد بيقول محتاج كام', () => {
  const p = (rate, left = 10) => ({ kind: 'steps', left, rate });
  assert.deepEqual(capacityOf([p(5), p(3), p(1)]), { n: 3, pace: 9, need: 21, tight: true });
  assert.equal(capacityOf([p(6), p(6)]).tight, false);
  assert.equal(capacityOf([p(1)]).tight, false, 'مشروع واحد: مفيش زحمة');
  assert.deepEqual(dueChoices(one(proj('a', every, 7))).one, null, 'ماشي خطوة كل يوم فعلاً');
  assert.deepEqual(dueChoices(one(proj('b', [], 7, { from: D(2) }))).pace, null, 'مالوش سرعة لسه');
  assert.deepEqual(needFor({ left: 10 }, D(-14), today), { need: 5, days: 14, hard: false });
  assert.equal(needFor({ left: 30 }, D(-7), today).hard, true);
  assert.equal(needFor({ left: 10 }, today, today), null);
  assert.equal(needFor({ left: 10 }, '', today), null);
});
