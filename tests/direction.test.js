// اختبارات direction.js («اتجاهي») — شغّلها بـ: node --test tests/direction.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rangeKeys, projectsPace, drivers, directionVerdict, suggestions, rulesNow, shortName, dueDate,
  accumLine, chainOf, stepsNow, driverDays, sparkCols, stateOf, stepsDigestLines,
} from '../js/direction.js';
import { normalizeSettings } from '../js/logic.js';

const cfg = normalizeSettings({ sleepTarget: 7.5, sleepMax: 9, screenLimit: 2, workTarget: 3, deepTarget: 3 });
const steps = (n, done = 0, doneOn = null) => Array.from({ length: n }, (_, i) => ({ t: `خطوة ${i + 1}`, done: i < done, ...(i < done && doneOn ? { doneOn: doneOn(i) } : {}) }));

test('اتجاهي: المدة لحد النهارده، والمدة اللي قبلها بنفس الطول', () => {
  const r = rangeKeys('2026-12-04', '7');
  assert.equal(r.keys.length, 7);
  assert.equal(r.keys[0], '2026-11-28');
  assert.equal(r.keys[6], '2026-12-04');
  assert.equal(r.prev[6], '2026-11-27');
  const p = rangeKeys('2026-12-04', 'p', [{ from: '2026-11-28', to: '2026-12-31' }]);
  assert.equal(p.n, 7);
  assert.equal(p.keys[0], '2026-11-28');
  // من غير فترة بترجع لـ ٧
  assert.equal(rangeKeys('2026-12-04', 'p', []).n, 7);
});

test('اتجاهي: الاسم القصير والتاريخ بالسنة لو مش السنة دي', () => {
  assert.equal(shortName('خطة الإنجليزي — 35 يوم'), 'خطة الإنجليزي');
  assert.equal(shortName('كورس eCIR: فيديو كل يوم'), 'كورس eCIR');
  assert.equal(shortName('حفظ جزء كامل (صفحة كل يوم)'), 'حفظ جزء كامل');
  assert.equal(dueDate('2026-12-20', '2026-12-04'), '٢٠ ديس');
  assert.match(dueDate('2027-01-02', '2026-12-04'), /٢٠٢٧$/);
});

test('اتجاهي: مشروع خطوة كل يوم، ماشي ومتأخر وواقف، والتوقّع بالسرعة من الأول', () => {
  const today = '2026-12-04';
  const goals = [
    { id: 'g', kind: 'goal', t: 'شغل في الأمن السيبراني' },
    { id: 'a', kind: 'project', parentId: 'g', t: 'كورس: فيديو كل يوم', from: '2026-11-25', steps: steps(20, 10) },
    { id: 'b', kind: 'project', t: 'إنجليزي — 35 يوم', from: '2026-11-25', steps: steps(35, 2) },
    { id: 'c', kind: 'project', t: 'حفظ', from: '2026-11-25', steps: steps(10) },
    { id: 'd', kind: 'project', t: 'مجمّد', st: 'frozen', steps: steps(5) },
  ];
  const ps = projectsPace(goals, [], today);
  assert.equal(ps.length, 3, 'المجمّد مابيدخلش');
  const [a, b, c] = ps;
  assert.equal(a.goal, 'شغل في الأمن السيبراني');
  assert.equal(a.expected, 10); // ١٠ أيام من ٢٥ نوفمبر لـ ٤ ديسمبر
  assert.equal(a.state, 'ok');
  assert.equal(a.due, '2026-12-14');
  assert.equal(a.eta, '2026-12-14'); // خطوة في اليوم، فاضل ١٠
  assert.equal(b.state, 'late');
  assert.equal(b.gap, 8);
  assert.equal(b.eta, '2027-05-18'); // ٢ في ١٠ أيام = خطوة كل ٥ أيام، فاضل ٣٣ = ١٦٥ يوم
  assert.ok(b.lateDays > 100);
  assert.equal(c.state, 'stopped');
  assert.equal(c.eta, null);
});

test('اتجاهي: السرعة من آخر ١٤ يوم لما الخطوات يبقى فيها تاريخ كفاية', () => {
  const today = '2026-12-20';
  // ١٠ خطوات قديمة من غير تاريخ، وبعدهم ٤ في آخر ١٤ يوم (من ٧ ديسمبر)
  const st = steps(30, 14, (i) => (i < 10 ? null : `2026-12-1${i - 10}`)).map((s) => (s.doneOn === null ? { t: s.t, done: s.done } : s));
  const [p] = projectsPace([{ id: 'x', kind: 'project', t: 'x', from: '2026-11-25', steps: st }], [], today);
  assert.equal(p.rateWhy, 'recent');
  assert.equal(p.winDays, 14);
  assert.equal(p.rate, 2); // ٤ في ١٤ يوم = ٢ في الأسبوع
});

test('اتجاهي: النوم والتلفون قدام المطلوب وقدام الأسبوع اللي فات', () => {
  const day = (sleep, wake, phoneH) => {
    const hrs = { 9: { c: 'work' }, 10: { c: 'work' }, 11: { c: 'work' }, 12: { c: 'learn' } };
    for (let i = 0; i < phoneH; i += 1) hrs[20 + i] = { c: 'distract' };
    return { sleep, wake, hrs, prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, salah: 5 };
  };
  const days = [];
  for (let i = 1; i <= 7; i += 1) days.push({ key: `2026-11-${String(20 + i).padStart(2, '0')}`, data: day('01:00', '07:00', 1) });
  for (let i = 0; i < 7; i += 1) days.push({ key: `2026-12-0${i + 1}`.replace('2026-12-08', '2026-12-08'), data: day('23:30', '07:00', 3) });
  const r = rangeKeys('2026-12-07', '7');
  const rows = drivers(days, r.keys, r.prev, cfg);
  const get = (id) => rows.find((x) => x.id === id);
  assert.equal(get('sleep').v, 7.5);
  assert.equal(get('sleep').state, 'ok');
  assert.equal(get('sleep').trend, 'better'); // من ٦ لـ ٧٫٥
  assert.equal(get('phone').v, 3);
  assert.equal(get('phone').state, 'over');
  assert.equal(get('phone').trend, 'worse');
  assert.equal(get('work').v, 3);
  assert.equal(get('work').trend, 'same');
  assert.equal(get('prayers').v, 5);
  const v = directionVerdict(projectsPace([], [], '2026-12-07'), rows);
  assert.equal(v.head, 'مفيش مشروع شغّال');
  assert.equal(v.drag, 'phone');
});

test('اتجاهي: الجملة بتعدّ المشاريع اللي في معادها', () => {
  const p = (state, gap = 0) => ({ state, gap, short: 'x', kind: 'steps' });
  assert.equal(directionVerdict([p('ok'), p('ok')], []).head, 'ماشي صح في الـ ٢');
  assert.equal(directionVerdict([p('ok'), p('late', 3), p('late', 1)], []).head, 'ماشي صح في ١ من ٣');
  assert.equal(directionVerdict([p('late', 2)], []).head, 'مش ماشي في معادك');
  assert.match(directionVerdict([p('ok'), p('late', 2)], []).sub, /خطوتين/);
});

test('اتجاهي: ٣ اقتراحات بالكتير، والمشروع المتأخر الأول', () => {
  const ps = [{ id: 'b', state: 'late', gap: 4, short: 'الإنجليزي', next: 'اليوم ٢', kind: 'steps' }];
  const rows = [
    { id: 'sleep', state: 'attn', v: 6 }, { id: 'phone', state: 'over', v: 4, name: 'تلفون' },
    { id: 'work', state: 'attn', v: 1 }, { id: 'learn', state: 'attn', v: 1 },
  ];
  const s = suggestions(ps, rows, { total: 20, latePct: 80, peak: 23 }, cfg);
  assert.equal(s.length, 3);
  assert.equal(s[0].id, 'p:b');
  assert.match(s[0].act, /اليوم ٢/);
  assert.equal(s[1].id, 'sleep');
  assert.equal(s[2].id, 'phone');
  assert.match(s[2].act, /١٠ م/); // ساعة قبل أكتر ساعة (١١ م)
  assert.deepEqual(suggestions([], [{ id: 'sleep', state: 'ok', v: 8 }], null, cfg), []);
});

test('اتجاهي: القواعد بتفضل شغالة لحد ما تتغيّر', () => {
  const days = [
    { key: '2026-11-14', data: { rvw: { next: ['نوم ١٢', '', 'مشي'] } } },
    { key: '2026-11-30', data: { rvt: { 0: 2, 2: -1 } } },
  ];
  const r = rulesNow(days, '2026-12-01'); // الأسبوع من ٢٨ نوفمبر، قواعده على ٢١، وهو فاضي
  assert.equal(r.src, '2026-11-21');
  assert.equal(r.from, '2026-11-14');
  assert.equal(r.inherited, true);
  assert.deepEqual(r.rules.map((x) => x.t), ['نوم ١٢', 'مشي']);
  assert.equal(r.rules[0].cells[2], 'done'); // الاتنين ٣٠
  assert.equal(r.rules[1].cells[2], 'no');
  assert.equal(r.rules[0].cells[4], 'future');
  assert.equal(r.free, 1);
  // لو اتكتبت قواعد للأسبوع ده، القديمة بتتساب
  days.push({ key: '2026-11-21', data: { rvw: { next: ['', 'قراية', ''] } } });
  const r2 = rulesNow(days, '2026-12-01');
  assert.equal(r2.inherited, false);
  assert.deepEqual(r2.rules.map((x) => x.t), ['قراية']);
});

test('اتجاهي: «اعمل إيه» بيحط خطوة المشروع والتعلم في أعلى فترة طاقة، ورقمها بيتقال مرة واحدة', () => {
  const ps = [{ id: 'b', state: 'late', gap: 4, short: 'الإنجليزي', next: 'اليوم ٢', kind: 'steps' }];
  const rows = [{ id: 'learn', state: 'attn', v: 1 }];
  const s = suggestions(ps, rows, null, cfg, null, { k: 'p1', label: 'بعد الفجر', a: 3.6 });
  assert.equal(s[0].act, 'الحد الأدنى كل يوم بعد الفجر: «اليوم ٢»');
  assert.equal(s[0].rule, 'خطوة الإنجليزي بعد الفجر');
  assert.match(s[0].why, /وطاقتك أعلى بعد الفجر \(٣٫٦ من ٥\)/);
  assert.equal(s[1].act, 'ساعة تعلم ثابتة بعد الفجر');
  assert.doesNotMatch(s[1].why, /طاقتك/);
  // من غير فترة طاقة: زي الأول
  const s0 = suggestions(ps, rows, null, cfg);
  assert.equal(s0[0].rule, 'خطوة الإنجليزي قبل الضهر');
  assert.equal(s0[1].act, 'ساعة تعلم ثابتة الصبح وإنت فايق');
});

test('اتجاهي: «أحسن حاجة» للتلفون والتشتيت «تحت الحد» مش «في المطلوب»', () => {
  const late = { state: 'late', gap: 2, short: 'eCIR', kind: 'steps' };
  const row = (id, name) => ({ id, name, trend: 'same', state: 'ok', v: 1, prev: 1 });
  assert.equal(directionVerdict([late], [row('phone', 'تشتيت')]).good, 'أحسن حاجة: تشتيت تحت الحد');
  assert.equal(directionVerdict([late], [row('sleep', 'النوم')]).good, 'أحسن حاجة: النوم في المطلوب');
});

// ---------- التراكم (2026-12-09) ----------
const doneOn = (list) => list.map((d, i) => ({ t: `خلصت ${i + 1}`, done: true, doneOn: d }));

test('اتجاهي: اللي اتجمّع في المدة: كام خطوة وفي أنهي يوم، وقبل ٣ ديسمبر مابيتعدّش', () => {
  const today = '2026-12-09';
  const rk = rangeKeys(today, '7'); // من ٣ لـ ٩ ديسمبر
  const goals = [
    { id: 'a', kind: 'project', t: 'eCIR', from: '2026-11-21', to: '2026-12-31', steps: [...doneOn(['2026-11-30', '2026-12-03', '2026-12-04', '2026-12-04']), ...steps(10)] },
    { id: 'b', kind: 'project', t: 'حفظ', from: '2026-11-21', to: '2026-12-31', min: 'نص صفحة', minDays: ['2026-12-06'], steps: [...doneOn(['2026-11-24']), ...steps(9)] },
  ];
  const [a, b] = projectsPace(goals, [], today, [], { keys: rk.keys, prev: rk.prev });
  assert.equal(a.added, 3, '٣ و٤ و٤ ديسمبر، و٣٠ نوفمبر قبل ما الخطوات يبقى ليها يوم');
  assert.deepEqual(a.perDay, [1, 2, 0, 0, 0, 0, 0]);
  assert.equal(a.addedPrev, 0);
  assert.equal(a.lastStep, '2026-12-04');
  assert.equal(b.added, 0);
  assert.equal(b.lastStep, '2026-11-24', 'آخر خطوة بتتقال حتى لو قبل ٣ ديسمبر');
  assert.equal(b.minOn[3], true, '٦ ديسمبر: الحد الأدنى «نص صفحة» اتعمل');
  // السلسلة: خانة لكل يوم، والنهارده لسه مش «فوّت»
  assert.deepEqual(chainOf(b, rk.keys, today).cells.map((c) => c.st), ['', '', '', 'on', '', '', 'today']);
  assert.deepEqual(chainOf(a, rk.keys, today).cells.map((c) => c.n), [1, 2, 0, 0, 0, 0, 0]);
  // ١٤ يوم: الأيام اللي قبل ٣ ديسمبر «مالهاش سجل»، مش فاضية
  const r14 = rangeKeys(today, '14');
  const [a14] = projectsPace(goals, [], today, [], { keys: r14.keys, prev: r14.prev });
  assert.deepEqual(chainOf(a14, r14.keys, today).cells.slice(0, 8).map((c) => c.st), ['nodata', 'nodata', 'nodata', 'nodata', 'nodata', 'nodata', 'nodata', 'on']);
});

test('اتجاهي: الجملة الكبيرة بتعدّ الخطوات، وبتقول «من ٣ ديس» لو المدة أقدم، وبتقارن لما يبقى فيه تاريخ', () => {
  const ps = (a, b = 0) => [{ kind: 'steps', total: 10, added: a, addedPrev: b }, { kind: 'num', total: 5, added: 9 }];
  assert.equal(accumLine(ps(8), rangeKeys('2026-12-09', '7')).head, 'ضفت ٨ خطوات في آخر ٧ أيام');
  assert.equal(accumLine(ps(1), rangeKeys('2026-12-09', '7')).head, 'ضفت خطوة في آخر ٧ أيام');
  assert.equal(accumLine(ps(0), rangeKeys('2026-12-09', '7')).head, 'ولا خطوة في آخر ٧ أيام');
  const old = accumLine(ps(8), rangeKeys('2026-12-09', '14'));
  assert.equal(old.head, 'ضفت ٨ خطوات من ٣ ديس');
  assert.equal(old.cmp, null, 'اللي قبلها مالهاش تاريخ، فمفيش مقارنة');
  const per = accumLine(ps(12), rangeKeys('2026-12-20', 'p', [{ from: '2026-12-05', to: '2026-12-31' }]));
  assert.equal(per.head, 'ضفت ١٢ خطوة من أول الفترة');
  const later = rangeKeys('2026-12-20', '7');
  assert.deepEqual(accumLine(ps(8, 5), later).cmp, { cls: 'ok', t: 'أكتر من اللي قبلها (٥)' });
  assert.deepEqual(accumLine(ps(2, 5), later).cmp, { cls: 'attn', t: 'أقل من اللي قبلها (٥)' });
  assert.equal(accumLine(ps(3, 0), later).cmp.t, 'أكتر من اللي قبلها (صفر)');
  assert.equal(accumLine([{ kind: 'num', total: 5 }], later), null, 'مفيش مشروع بخطوات');
});

test('اتجاهي: السلسلة بالأسبوع لما المدة أطول من ١٤ يوم', () => {
  const today = '2026-12-09';
  const rk = rangeKeys(today, 'p', [{ from: '2026-11-21', to: '2026-12-31' }]); // ١٩ يوم
  const goals = [{ id: 'a', kind: 'project', t: 'x', from: '2026-11-21', steps: [...doneOn(['2026-12-03', '2026-12-04', '2026-12-04']), ...steps(5)] }];
  const [a] = projectsPace(goals, [], today, [], { keys: rk.keys, prev: rk.prev });
  const ch = chainOf(a, rk.keys, today);
  assert.equal(ch.weekly, true);
  assert.deepEqual(ch.cells.map((c) => [c.k, c.st, c.n]), [
    ['2026-11-21', 'nodata', 0],
    ['2026-11-28', 'on', 3],
    ['2026-12-05', 'today', 0],
  ]);
});

test('اتجاهي: «بخطوة كل يوم» للمشروع اللي ماشي أبطأ من كده بس', () => {
  const today = '2026-12-09';
  const goals = [
    { id: 'slow', kind: 'project', t: 'حفظ', from: '2026-11-21', to: '2026-12-31', steps: [...doneOn(['2026-11-24']), ...steps(9)] },
    { id: 'fast', kind: 'project', t: 'eCIR', from: '2026-11-21', to: '2026-12-31', steps: [...doneOn(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']), ...steps(20)] },
  ];
  const [slow, fast] = projectsPace(goals, [], today);
  assert.equal(slow.state, 'stopped');
  assert.equal(slow.oneEta, '2026-12-18'); // فاضل ٩
  assert.equal(slow.oneLate, -13, 'قبل المعاد بـ ١٣ يوم');
  assert.equal(fast.rate, 7);
  assert.equal(fast.oneEta, null, 'ماشي خطوة كل يوم أصلاً، فالسطر هيعيد «بالسرعة دي»');
});

test('اتجاهي: شريط المشروع في «اليوم»: لحد اليوم المفتوح، واللي اتعمل الأسبوع ده', () => {
  const p = { id: 'p', steps: [{ t: 'a', done: true }, { t: 'b', done: true, doneOn: '2026-12-05' }, { t: 'c', done: true, doneOn: '2026-12-07' }, { t: 'd', done: false }] };
  const tasks = [{ goalId: 'p', done: true, dAt: new Date('2026-12-08T12:00:00').getTime() }, { goalId: 'x', done: true }];
  assert.deepEqual(stepsNow(p, tasks, '2026-12-09'), { total: 5, cur: 4, week: 3 });
  assert.deepEqual(stepsNow(p, tasks, '2026-12-06'), { total: 5, cur: 2, week: 1 }, 'يوم قديم: اللي بعده مابيتعدّش');
  assert.equal(stepsNow({ id: 'n', m: 'num', steps: [] }, [], '2026-12-09'), null);
  assert.equal(stepsNow({ id: 'e', steps: [] }, [], '2026-12-09'), null);
});

test('اتجاهي: رقم كل يوم للي بيحرّكهم، وعمود لكل أسبوع لو المدة طويلة', () => {
  const days = [{ key: '2026-12-05', data: { sleep: '23:30', wake: '07:00' } }];
  const keys = ['2026-12-04', '2026-12-05'];
  const pd = driverDays(days, keys, cfg);
  assert.deepEqual(pd.sleep, [null, 7.5]);
  assert.equal(pd.work[1], null, 'اليوم مش كامل، فالشغل مش متسجل مش صفر');
  const rows = drivers(days, keys, ['2026-12-02', '2026-12-03'], cfg);
  assert.deepEqual(rows.find((r) => r.id === 'sleep').series, [null, 7.5]);
  assert.equal(rows.find((r) => r.id === 'habits').of, pd.habitsTotal);
  const long = rangeKeys('2026-12-20', 'p', [{ from: '2026-11-28', to: '2026-12-31' }]).keys; // ٢٣ يوم من السبت
  const sp = sparkCols(long, long.map((k, i) => (i < 7 ? 6 : i < 14 ? null : 8)));
  assert.equal(sp.weekly, true);
  assert.deepEqual(sp.cols.map((c) => c.v), [6, null, 8, 8]);
  assert.equal(sparkCols(keys, [null, 7.5]).weekly, false);
  assert.equal(stateOf('sleep', 6, cfg), 'attn');
  assert.equal(stateOf('sleep', 9.5, cfg), 'over');
  assert.equal(stateOf('phone', 1, cfg), 'ok');
  assert.equal(stateOf('habits', 3, cfg), '');
});

test('اتجاهي: «الموبايل بره الأوضة من …» من الساعات اللي بعد ٥ العصر بس', () => {
  const hours = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);
  const phone = (at) => ({ total: 10, latePct: 75, peak: 15, hours, byHour: hours.map((h) => at[h] || 0) });
  const rows = [{ id: 'phone', state: 'over', v: 4, name: 'تشتيت' }];
  // الذروة في اليوم كله ٣ العصر، بس بعد ٥ أعلى ساعة ٥ م: مش «من ٢ م»
  assert.equal(suggestions([], rows, phone({ 15: 6, 17: 6, 21: 3 }), cfg)[0].act, 'الموبايل بره الأوضة من ٥ م');
  assert.equal(suggestions([], rows, phone({ 15: 6, 22: 5 }), cfg)[0].act, 'الموبايل بره الأوضة من ٩ م');
  assert.equal(suggestions([], rows, phone({ 15: 6, 1: 4 }), cfg)[0].act, 'الموبايل بره الأوضة من ١٢ ص');
});

test('اتجاهي: سطور تقرير الذكاء الاصطناعي: كام خطوة اتجمّعت في كل مشروع، وفي كام يوم، والجاية', () => {
  const goals = [
    { id: 'a', kind: 'project', t: 'كورس eCIR', from: '2026-11-21', to: '2026-12-31', steps: [...doneOn(['2026-12-05', '2026-12-12', '2026-12-14', '2026-12-14']), ...steps(6)] },
    { id: 'b', kind: 'project', t: 'حفظ صفحة', from: '2026-11-21', to: '2026-12-31', min: 'نص صفحة', minDays: ['2026-12-16'], steps: [...doneOn(['2026-12-01']), ...steps(4)] },
  ];
  // أسبوع كله بعد ٣ ديسمبر، واللي قبله كمان: فيه مقارنة
  const w = stepsDigestLines(goals, [], '2026-12-17', 7);
  assert.equal(w.head, 'اللي اتجمّع في المشاريع الشغّالة، خطوة خطوة:');
  assert.equal(w.lines[0], '- كورس eCIR: ضاف 3 خطوات في آخر 7 أيام (والـ 7 اللي قبلها 1)، اتعمل فيه حاجة في 2 يوم من 7، وصل 4 من 10، الجاية: «خطوة 1»');
  assert.equal(w.lines[1], '- حفظ صفحة: ولا خطوة في آخر 7 أيام (والـ 7 اللي قبلها 0)، اتعمل فيه حاجة في 1 يوم من 7، آخر خطوة يوم 2026-12-01، وصل 1 من 5، الجاية: «خطوة 1»');
  // أسبوع بيبدأ قبل ٣ ديسمبر: من غير مقارنة، والأيام بتتعدّ من ٣ ديسمبر بس
  const old = stepsDigestLines(goals, [], '2026-12-05', 7);
  assert.match(old.head, /ليها تاريخ من 2026-12-03 بس/);
  assert.equal(old.lines[0].startsWith('- كورس eCIR: ضاف خطوة واحدة في آخر 7 أيام، اتعمل فيه حاجة في 1 يوم من 3،'), true);
  // اليومي: اليوم ده بس
  const d = stepsDigestLines(goals, [], '2026-12-14', 1);
  assert.match(d.lines[0], /^- كورس eCIR: خلّص خطوتين في اليوم ده، وصل 4 من 10/);
  assert.match(d.lines[1], /^- حفظ صفحة: ولا خطوة في اليوم ده، آخر خطوة يوم 2026-12-01/);
  assert.equal(stepsDigestLines([], [], '2026-12-14', 7), null, 'مفيش مشاريع');
});

test('تجربة الأسبوع: الأرقام بصراحة، وبعد ٣ «ما نفعتش» من غير نجاح بتسأل تغيّرها', async () => {
  const { experimentOf, experimentLine, rulesNow } = await import('../js/direction.js');
  // أسبوع من السبت ٥ ديسمبر لحد الجمعة ١١: ٣ «لأ» و٤ من غير تسجيل، والقاعدة متكتبة على سبت الأسبوع اللي قبله
  const days = [
    { key: '2026-11-28', data: { rvw: { next: ['الموبايل بره الأوضة من ١١ م', 'خطوة إنجليزي', ''] } } },
    { key: '2026-12-05', data: { rvt: { 0: -1 } } },
    { key: '2026-12-06', data: { rvt: { 0: -1, 1: 2 } } },
    { key: '2026-12-08', data: { rvt: { 0: -1 } } },
  ];
  const ex = experimentOf(rulesNow(days, '2026-12-11'));
  assert.equal(ex.t, 'الموبايل بره الأوضة من ١١ م');
  assert.deepEqual([ex.done, ex.no, ex.none], [0, 3, 4]);
  assert.equal(ex.change, true);
  assert.equal(experimentLine(ex), 'نجحت صفر، ما نفعتش ٣، من غير تسجيل ٤');
  // القاعدة التانية القديمة لسه بتتقري
  assert.equal(ex.extra[0].t, 'خطوة إنجليزي');
  // نجاح واحد كفاية إنها ماتتسألش
  const ok = experimentOf(rulesNow([...days, { key: '2026-12-09', data: { rvt: { 0: 2 } } }], '2026-12-11'));
  assert.equal(ok.change, false);
  // 2026-12-15: تجربة سبت ١٢ بتتكتب في مراجعة سبت ٥ من غير ما نمسح علامة اليوم
  const next = days.map(d => d.key === '2026-12-05'
    ? { ...d, data: { ...d.data, rvw: { next: ['صفحة حفظ بعد الفجر', '', ''] } } } : d);
  assert.equal(experimentOf(rulesNow(next, '2026-12-11')).t, 'الموبايل بره الأوضة من ١١ م');
  assert.equal(experimentOf(rulesNow(next, '2026-12-13')).t, 'صفحة حفظ بعد الفجر');
  assert.equal(experimentOf(rulesNow([], '2026-12-11')), null);
});


test('تجربة الأسبوع تبقى بعد ١٢ أسبوعًا وتتوقف فقط عند إيقافها صراحة', async () => {
  const { rulesNow } = await import('../js/direction.js');
  const { addDays } = await import('../js/logic.js');
  const old = { key: '2026-11-28', data: { rvw: { next: ['أمشي', '', ''] } } };
  const today = addDays('2026-12-05', 12 * 7);
  assert.equal(rulesNow([old], today).rules[0].t, 'أمشي');
  const stopped = { key: addDays('2026-12-05', 4 * 7), data: { rvw: { stop: true } } };
  assert.equal(rulesNow([old, stopped], today).rules.length, 0);
});
