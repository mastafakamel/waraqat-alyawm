// اختبارات summary.js (الخلاصة في «الخطة» و«اتجاهي»، وشاشة «قرّر») — شغّلها بـ: node --test tests/summary.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  verdictOf, toDecide, plansOf, gather, colsOf, dirSummary, finishedIn, momentsIn, experimentNow, capacityOf, dueChoices, needFor, whenW, FAR,
  loadOf, loadLine, farW, dueLine, hm, hmW, dayItems, dayLine, dirHead,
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
  assert.equal(dueLine(passed, today).t, 'معادك ٢٢ ديس عدّى، محتاج معاد جديد');
  const none = one(proj('e', [6, 1], 5));
  assert.deepEqual([none.st, none.decide, none.own], ['none', true, false]);
  assert.match(dueLine(none, today).t, /^من غير معاد، وعلى سرعتك /);
  const still = one(proj('f', [12, 9], 5, { to: D(-60) }));
  assert.deepEqual([still.st, still.idle, still.decide], ['still', 9, true]);
  assert.match(dueLine(still, today).t, /^واقف من ٩ أيام/);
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
  assert.match(dueLine(min, today).t, /^واقف من ٨ أيام/, 'من آخر حركة، مش من آخر خطوة');
  const fresh = one(proj('n', [], 10, { from: D(2) }));
  assert.equal(fresh.st, 'none');
  assert.equal(dueLine(fresh, today).t, 'من غير معاد');
});

test('محتاج قرار: الواقف الأول، وبعده اللي معاده ماينفعش، وبعده اللي من غير معاد', () => {
  const ps = [{ id: 1, st: 'none', decide: true }, { id: 2, st: 'live' }, { id: 3, st: 'date', decide: true }, { id: 4, st: 'still', decide: true }];
  assert.deepEqual(toDecide(ps).map((p) => p.id), [4, 3, 1]);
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
});

test('الخلاصة: لما النصّين عكس بعض بتقول «بس»، وفرق خطوة واحدة = «قريبة من»، و«قد» للتساوي بس', () => {
  const base = { today, rk: { keys: [D(1), D(0)], prev: [D(3), D(2)] }, closed: [] };
  const p = (added, addedPrev) => ({ kind: 'steps', total: 9, cur: 3, added, addedPrev, idle: 1, perDay: [], minOn: [] });
  const r = (...t) => t.map((trend, i) => ({ id: i, trend }));
  assert.equal(dirSummary({ ...base, ps: [p(5, 2)], rows: r('worse', 'worse', 'better') }).title, 'خطواتك أكتر من اللي قبلها، بس يومك أقل');
  assert.equal(dirSummary({ ...base, ps: [p(2, 5)], rows: r('worse', 'worse') }).title, 'خطواتك أقل من اللي قبلها، ويومك أقل');
  assert.equal(dirSummary({ ...base, ps: [p(4, 5)], rows: r('better', 'worse') }).title, 'خطواتك قريبة من اللي قبلها، ويومك فيه أحسن وفيه أقل');
  assert.equal(dirSummary({ ...base, ps: [p(5, 5)], rows: r('better', 'worse') }).title, 'خطواتك قد اللي قبلها، ويومك فيه أحسن وفيه أقل');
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

// ---------- الحمل والمواعيد (2026-12-25) ----------
const lp = (id, need, rate, x = {}) => ({ id, kind: 'steps', left: 20, own: true, need, rate, st: 'push', n: 1, ...x });

test('الحمل: ٣ مشاريع متأخرة = قرار واحد في الأبعد عن معاده، ومش بتاع الأولوية', () => {
  const l = loadOf([lp('a', 7.2, 1, { pri: true }), lp('b', 5.4, 1.5), lp('c', 6.2, 0.5)], today);
  assert.deepEqual([l.need, l.pace, l.heavy, l.pick.id, l.n], [19, 3, true, 'c', 3]);
  assert.equal(loadLine(l), 'محتاجة ١٩ خطوة في الأسبوع، ومتوسطك ٣ في آخر ١٤ يوم');
  // قرّرت فيه الأسبوع ده: مابيتسألش تاني، واللي بعده بييجي
  assert.equal(loadOf([lp('b', 5.4, 1.5), lp('c', 6.2, 0.5, { decOn: D(2) })], today).pick.id, 'b');
  assert.equal(loadOf([lp('b', 5.4, 1.5), lp('c', 6.2, 0.5, { decOn: D(9) })], today).pick.id, 'c');
  // الواقف أو اللي من غير معاد لسه الأول
  assert.equal(loadOf([lp('b', 5.4, 1), lp('s', null, 0, { own: false, st: 'still', decide: true })], today).pick.id, 's');
});

test('الحمل: فرق صغير مش «حمل»، واللي معاده عدّى مابيدخلش في المطلوب', () => {
  const near = loadOf([lp('a', 4, 2)], today);
  assert.deepEqual([near.heavy, near.pick], [false, null], 'خطوتين زيادة تتزوّد عادي');
  const one = loadOf([lp('a', 7, 0)], today);
  assert.deepEqual([one.heavy, one.pick.id], [true, 'a']);
  assert.equal(loadLine(one), 'محتاج ٧ خطوات في الأسبوع، ومتوسطك أقل من واحدة في آخر ١٤ يوم');
  assert.equal(loadOf([lp('a', 90, 1, { passed: true })], today).need, 0);
  assert.equal(loadOf([], today).heavy, false);
});

test('سطر المعاد: القريب باليوم، والبعيد بالشهر والسنة، و«معادك» للي إنت حددته بس', () => {
  assert.equal(farW(D(-20), today), '١٣ ينا');
  assert.equal(farW(D(-(FAR + 1)), today), 'مارس ٢٠٢٧');
  assert.equal(farW('2027-09-24', today), 'سبتمبر ٢٠٢٧');
  assert.equal(whenW('2027-12-24', today), '٢٤ ديس ٢٠٢٧');
  const p = { st: 'push', own: true, due: '2027-02-01', eta: '2027-09-24', rate: 1, more: 7 };
  assert.equal(dueLine(p, today, true).t, 'معادك ١ فبر، وعلى سرعتك سبتمبر ٢٠٢٧');
  assert.equal(dueLine(p, today).t, 'معادك ١ فبر: زوّد ٧ خطوات في الأسبوع وتلحق');
  assert.match(dueLine({ ...p, rate: 0.5, rateWhy: 'recent' }, today, true, true).t, /\(محسوبة من خطوة واحدة\)$/);
  assert.equal(dueLine({ ...p, st: 'live' }, today).t, 'معادك ١ فبر، وإنت ماشي فيه');
  assert.doesNotMatch(dueLine({ st: 'none', own: false, eta: D(-20), rate: 2 }, today).t, /معادك/);
  assert.deepEqual(dueLine({ st: 'still', own: false, rest: 9 }, today), { t: 'واقف من ٩ أيام', w: true });
  assert.equal(dueLine({ st: 'date', own: true, due: D(3), passed: true }, today).w, true);
});

test('الساعات: لأقرب ٥ دقايق، وبالكلام', () => {
  assert.deepEqual([hm(6.33), hm(0.99), hm(4.5)], [{ h: 6, m: 20 }, { h: 1, m: 0 }, { h: 4, m: 30 }]);
  assert.deepEqual([1.5, 2, 0.5, 6.1, 11, 0.01].map(hmW), ['ساعة ونص', 'ساعتين', '٣٠ دقيقة', '٦ ساعات و٥ دقايق', '١١ ساعة', 'أقل من ٥ دقايق']);
});

const dd = (rows, extra = {}) => ({ today, rk: { keys: [D(2), D(1), D(0)], prev: [] }, days: [], cfg: { sleepWake: '07:00' }, wake: { on: 0, of: 0 }, rows, ...extra });
const hr = (id, name, v, target, x = {}) => ({ id, name, unit: 'h', v, target, prev: null, trend: '', series: [v, v, v], ...x });

test('يومك: الأبعد عن المطلوب الأول، من أي نوع، والتعلم عمره ما يتقال عليه ناقص', () => {
  const rows = [hr('sleep', 'النوم', 6, 7.5), hr('phone', 'تشتيت', 4.5, 3, { trend: 'better' }), hr('learn', 'التعلم', 0.5, null, { prev: 1 })];
  const a = dayItems(dd(rows));
  assert.deepEqual(a.items.map((x) => [x.id, x.gap]), [['phone', 'زيادة ساعة ونص'], ['sleep', 'ناقص ساعة ونص'], ['learn', 'كان ساعة'], ['wake', 'مش متسجل']]);
  assert.equal(dayLine(a), 'التشتيت اتحسن، ولسه زيادة ساعة ونص عن الحد');
  const w = dayItems(dd(rows, { wake: { on: 2, of: 7 } }));
  assert.equal(w.first.id, 'wake');
  assert.equal(dayLine(w), 'صحيت في معادك يومين من ٧');
});

test('يومك: كله في المطلوب مابيطلّعش «أبعد حاجة»، والفاضي مابيقولش حاجة', () => {
  const good = dayItems(dd([hr('sleep', 'النوم', 7.4, 7.5), hr('work', 'الشغل', 7, 7), hr('phone', 'تشتيت', 1, 3)]));
  assert.equal(good.first, null);
  assert.equal(dayLine(good), 'نومك وشغلك ووقتك في المطلوب');
  assert.equal(dayLine(dayItems(dd([hr('sleep', 'النوم', null, 7.5)]))), '');
  // مفيش شغل متسجل: مايتقالش إن الشغل في المطلوب. وناقص نص ساعة: «قريب»، مش «في المطلوب»
  assert.equal(dayLine(dayItems(dd([hr('sleep', 'النوم', 7.4, 7.5)]))), '');
  assert.match(dayLine(dayItems(dd([hr('sleep', 'النوم', 7.4, 7.5), hr('work', 'الشغل', 6.5, 7)]))), /قريبين/);
  assert.equal(dayItems(dd([hr('sleep', 'النوم', 10, 7.5, { max: 9 })])).items[0].gap, 'زيادة ساعة');
});

test('يومك: الصلاة مجموع الأيام اللي خلصت، والنهارده مابيتحسبش ناقص', () => {
  const p = { id: 'prayers', name: 'الصلاة', unit: '', v: 4, target: null, prev: null, trend: '', series: [5, 3, 1] };
  const it = dayItems(dd([p])).items.find((x) => x.id === 'prayers');
  assert.deepEqual([it.sumOf, it.gap], [{ n: 8, of: 10 }, 'ناقص فرضين']);
});

test('جملة الصندوق: قدام اللي قبلها، وبعدها اللي فاضل يتظبط', () => {
  const x = { up: 5, cmp: 6, added: 4, prev: 2, title: 'خطواتك أكتر' };
  const seven = { rk: { keys: Array(7).fill('') } };
  const phone = { name: 'تشتيت' };
  assert.equal(dirHead(seven, x, { heavy: true, pick: {} }, phone), 'أحسن من اللي قبله، وفاضل تظبط المواعيد والتشتيت');
  assert.equal(dirHead(seven, { ...x, prev: null, title: 'عملت ٤ خطوات' }, {}, null), 'عملت ٤ خطوات');
  assert.match(dirHead(seven, { ...x, up: 1, added: 1, prev: 5 }, {}, null), /^أقل من اللي قبله$/);
});

// ---------- الصفحتين نفسهم ----------
globalThis.document = globalThis.window = { addEventListener() {} };
const { planHtml, decideSheet } = await import('../js/views/plan.js');
const { renderDirection } = await import('../js/views/direction.js');
const planPage = (goals, extra = {}) => { const s = st(goals, extra); const ps = plansOf(s, []); return planHtml(ps, s, loadOf(ps, today)); };

test('دلوقتي: الخطوة الجاية وفاضل كام واللي بعدها، وزرار بارز واحد، وقرار واحد', () => {
  const html = planPage([proj('a', [2, 5], 20, { to: D(-30), pri: true }), proj('b', [4], 20, { to: D(-30) }), proj('c', [], 0)], {
    tasks: [{ id: 't', t: 'مهمة <1>', goalId: 'a' }],
  });
  assert.match(html, /الخطوة الجاية في[\s\S]*a جاية 1[\s\S]*٢١<\/b><span>فاضلة، منهم مهمة[\s\S]*خلصت ٢ من ٢٣[\s\S]*وبعدها[\s\S]*a جاية 2[\s\S]*a جاية 3[\s\S]*كل الخطوات \(٢١\)/);
  assert.equal(html.match(/class="pd-btn pri/g).length, 1);
  assert.equal(html.match(/ابدأ بقرار واحد|محتاج قرارك/g).length, 1);
  assert.match(html, /باقي المشاريع[\s\S]*b جاية 1[\s\S]*لسه من غير خطوات/);
  assert.doesNotMatch(html, /undefined|NaN|<bdi>مهمة <1>/);
});

test('دلوقتي: ماشي في معاده = مفيش قسم مواعيد، وآخر خطوات بتتكتب صح', () => {
  const html = planPage([proj('a', every, 2, { to: D(-30) })]);
  assert.doesNotMatch(html, /المواعيد|قرّر/);
  assert.match(html, /٢<\/b><span>فاضلين<\/span>/);
  const task = (done) => planPage([proj('a', every, done)], { tasks: [{ id: 't', t: 'مهمة', goalId: 'a' }] });
  assert.match(task(0), /١<\/b><span>مهمة فاضلة/);
  assert.match(task(1), /٢<\/b><span>فاضلين، منهم مهمة/);
  assert.match(html, /وإنت ماشي فيه/);
  assert.match(planPage([proj('a', [3], 0)]), /خلصت كل الخطوات[\s\S]*خلّصت المشروع/);
  assert.match(decideSheet(one(proj('a', [3], 5)), [one(proj('a', [3], 5))], today).body, /جمّده/);
});

test('اتجاهي: صف واحد مفتوح برسمة، ودوسة بتبدّله أو بتقفله، ومن غير معاد صحيان مفيش كلام غلط', () => {
  const days = [6, 5, 4, 3, 2, 1, 0].map((i) => day(i, { phone: 4, wake: i % 3 ? '08:10' : '07:10' }));
  const page = (pick, settings = { sleepWake: '07:00', screenLimit: 2 }) => renderDirection(st([proj('a', [2], 5)], { settings }), { range: '7', today, days, loaded: true, pick });
  const html = page();
  assert.equal(html.match(/class="dy-o"/g).length, 1);
  assert.equal(html.match(/class="dy-r"/g).length, 6);
  assert.match(page('sleep'), /class="dy-o"><button[^>]*aria-expanded="true"><span><small>النوم/);
  assert.doesNotMatch(page(''), /class="dy-o"/);
  assert.match(page('wake'), /معادك<\/em>/);
  for (const h of [html, page('wake'), page('wake', {}), page('habits'), page('learn')]) assert.doesNotMatch(h, /undefined|NaN|Infinity/);
  assert.match(html, /حصل إيه[\s\S]*تجربة الأسبوع[\s\S]*التفاصيل/);
});
