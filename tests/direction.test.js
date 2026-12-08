// اختبارات direction.js («اتجاهي») — شغّلها بـ: node --test tests/direction.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rangeKeys, projectsPace, drivers, directionVerdict, suggestions, rulesNow, shortName, dueDate,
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
