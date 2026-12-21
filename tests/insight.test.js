// اختبارات insight.js (محرك أدلة «تقرير الفترة») — شغّلها بـ: node --test tests/insight.test.js
// أو اختبارات الجزء ده بس من كل الملفات: node --test --test-name-pattern "تقرير الفترة"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_RANGE_DAYS, isDayKey, keysBetween, prevRange, rangePresets, firstLogged, countLogged, validRange,
  estTokens, buildEvidence, evidenceIds,
} from '../js/insight.js';
import { addDays } from '../js/logic.js';

const TODAY = '2026-12-18';
const settings = { sleepTarget: 7.5, sleepMax: 9, sleepWake: '06:30', screenLimit: 2, workTarget: 3, deepTarget: 2, budget: 3100 };
const day = (o = {}) => ({ sleep: '23:30', wake: '06:40', mood: '3', ...o });
/** n يوم بيخلصوا في to، وf(i, key) بيرجّع بيانات اليوم (أو null = من غير تسجيل). */
const daysFrom = (to, n, f = () => day()) => Array.from({ length: n }, (_, i) => {
  const key = addDays(to, i - n + 1);
  const data = f(i, key);
  return data ? { key, data } : null;
}).filter(Boolean);
const build = (o) => buildEvidence({ today: TODAY, settings, budget: 100000, ...o });
const secLines = (r, id) => r.lines.filter((l) => l.sec === id).map((l) => l.text);
const secIds = (r) => r.meta.sections.map((s) => s.id);

// ---------- الفترة ----------

test('تقرير الفترة: الاختصارات بتطلع الفترات الصح', () => {
  const p = Object.fromEntries(rangePresets(TODAY).map((x) => [x.id, x]));
  assert.deepEqual([p.today.from, p.today.to, p.today.n], [TODAY, TODAY, 1]);
  assert.deepEqual([p.yesterday.from, p.yesterday.to, p.yesterday.n], ['2026-12-17', '2026-12-17', 1]);
  assert.deepEqual([p.last3.from, p.last3.to, p.last3.n], ['2026-12-16', TODAY, 3]);
  assert.deepEqual([p.last7.from, p.last7.n], ['2026-12-12', 7]);
  assert.deepEqual([p.last14.from, p.last14.n], ['2026-12-05', 14]);
  assert.deepEqual([p.month.from, p.month.to, p.month.n], ['2026-12-01', TODAY, 18]);
  assert.deepEqual([p.lastMonth.from, p.lastMonth.to, p.lastMonth.n], ['2026-11-01', '2026-11-30', 30]);
  const jan = Object.fromEntries(rangePresets('2027-01-02').map((x) => [x.id, x]));
  assert.deepEqual([jan.lastMonth.from, jan.lastMonth.to], ['2026-12-01', '2026-12-31']);
  // الأسماء بتظهر للمستخدم، فأرقامها عربي زي باقي الواجهة
  assert.equal(p.last3.label, 'آخر ٣ أيام');
  assert.ok(rangePresets(TODAY).every((x) => x.label && !/\d/.test(x.label)));
});

test('تقرير الفترة: validRange بيرفض الغلط وبيقدّم البداية لأول يوم متسجل', () => {
  const o = { today: TODAY, firstDay: '2026-12-05' };
  assert.equal(validRange('2026-12-1', TODAY, o).error, 'format');
  assert.equal(validRange('2026-02-30', '2026-03-02', { today: TODAY }).error, 'format');
  assert.equal(validRange(TODAY, '2026-12-10', o).error, 'order');
  assert.equal(validRange('2026-12-10', '2026-12-19', o).error, 'future');
  assert.equal(validRange('2026-11-01', '2026-11-30', o).error, 'before');
  const long = validRange('2026-08-01', TODAY, { today: TODAY });
  assert.equal(long.error, 'long');
  assert.ok(long.n > MAX_RANGE_DAYS);
  assert.deepEqual(validRange('2026-12-01', TODAY, o), { ok: true, from: '2026-12-05', to: TODAY, n: 14, clamped: true });
  assert.deepEqual(validRange('2026-12-10', TODAY, o), { ok: true, from: '2026-12-10', to: TODAY, n: 9, clamped: false });
  const max = validRange('2026-09-18', TODAY, { today: TODAY });
  assert.equal(max.ok, true);
  assert.equal(max.n, 92);
  assert.equal(validRange('2026-09-17', TODAY, { today: TODAY }).error, 'long');
});

test('تقرير الفترة: الفترة اللي قبلها نفس الطول وبتخلص قبل البداية على طول', () => {
  assert.deepEqual(prevRange(TODAY, TODAY), { from: '2026-12-17', to: '2026-12-17', n: 1 });
  assert.deepEqual(prevRange('2026-12-16', TODAY), { from: '2026-12-13', to: '2026-12-15', n: 3 });
  assert.deepEqual(prevRange('2026-12-12', TODAY), { from: '2026-12-05', to: '2026-12-11', n: 7 });
  assert.deepEqual(prevRange('2026-11-19', TODAY), { from: '2026-10-20', to: '2026-11-18', n: 30 });
  assert.deepEqual(keysBetween('2027-02-27', '2027-03-02'), ['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02']);
  assert.equal(isDayKey('2028-02-29'), true);
  assert.equal(isDayKey('2027-02-29'), false);
  const r = build({ from: '2026-12-12', to: TODAY, days: daysFrom(TODAY, 20) });
  assert.equal(r.meta.prevFrom, '2026-12-05');
  assert.equal(r.meta.prevTo, '2026-12-11');
  assert.equal(r.meta.prevLogged, 7);
  assert.equal(r.meta.logged, 7);
});

test('تقرير الفترة: أول يوم متسجل وعدد الأيام مابيحسبوش يوم فيه تقرير بس', () => {
  const days = [
    { key: '2026-12-01', data: { ai: 'تقرير' } },
    { key: '2026-12-03', data: day() },
    { key: '2026-12-02', data: { mood: '4' } },
    { key: '2026-12-04', data: { rvw: { next: ['x'] } } },
  ];
  assert.equal(firstLogged(days), '2026-12-02');
  assert.equal(countLogged(days, '2026-12-01', '2026-12-04'), 2);
  assert.equal(firstLogged([]), '');
});

test('تقرير الفترة: تقدير الـ tokens', () => {
  assert.equal(estTokens('x'.repeat(26)), 10);
  assert.equal(estTokens('x'.repeat(27)), 11);
  assert.equal(estTokens('x'.repeat(30), 3), 10);
  assert.equal(estTokens(''), 0);
});

// ---------- شكل الأدلة على حسب الطول ----------

test('تقرير الفترة: يوم واحد بالتفصيل وكل سطر عارف يومه', () => {
  const r = build({ from: TODAY, to: TODAY, days: daysFrom(TODAY, 5) });
  assert.match(r.text, new RegExp(`^### ${TODAY}`, 'm'));
  const dl = r.lines.filter((l) => l.sec === 'days');
  assert.ok(dl.length >= 3);
  assert.ok(dl.every((l) => l.day === TODAY));
  assert.ok(!secIds(r).includes('habits'), 'العادات جوه اليوم في الفترة القصيرة');
  assert.deepEqual(r.meta.omitted, []);
});

test('تقرير الفترة: ٣ أيام = ٣ أيام بالتفصيل', () => {
  const r = build({ from: '2026-12-16', to: TODAY, days: daysFrom(TODAY, 10) });
  assert.equal(secLines(r, 'days').filter((t) => t.startsWith('النوم:')).length, 3);
  assert.equal((r.text.match(/^### /gm) || []).length, 3);
  assert.ok(!secIds(r).includes('habits'));
  assert.ok(!secIds(r).includes('links'), 'مفيش مقارنات في ٣ أيام');
  assert.deepEqual(r.meta.omitted, []);
});

test('تقرير الفترة: ٧ و٣٠ يوم سطر لكل يوم، و٩٠ يوم أسبوع بأسبوع', () => {
  const days = daysFrom(TODAY, 200);
  const r7 = build({ from: '2026-12-12', to: TODAY, days });
  assert.equal(secLines(r7, 'days').length, 7);
  assert.ok(secIds(r7).includes('habits'));
  const r30 = build({ from: '2026-11-19', to: TODAY, days });
  assert.equal(secLines(r30, 'days').length, 30);
  assert.ok(secLines(r30, 'days').every((t) => /^\d{4}-\d{2}-\d{2} \(/.test(t)));
  const r90 = build({ from: addDays(TODAY, -89), to: TODAY, days });
  const w = secLines(r90, 'days');
  assert.ok(w.length >= 13 && w.length <= 14, `${w.length} أسبوع`);
  assert.ok(w.every((t) => t.startsWith('من ') && t.includes('متوسط اليوم')));
  for (const r of [r7, r30, r90]) assert.deepEqual(r.meta.omitted, []);
});

// ---------- «مش متسجل» غير «لأ» ----------

test('تقرير الفترة: «مش متسجل» غير «لأ» وعمرها ما تبقى فشل', () => {
  const days = daysFrom(TODAY, 7, (i) => (i === 0 ? day({ wird: 2 }) : i === 1 ? day({ wird: -1 }) : i === 2 ? null : day()));
  const r = build({ from: '2026-12-12', to: TODAY, days });
  const h = secLines(r, 'habits').find((t) => t.startsWith('الورد:'));
  assert.equal(h, 'الورد: تم 1، جزئي 0، قال «لأ» 1، مش متسجل 5 (من 7 أيام).');
  assert.ok(secLines(r, 'days').some((t) => t.startsWith('2026-12-14') && t.includes('مفيش تسجيل')));
  assert.match(secLines(r, 'range')[1], /اتسجل فيها 6 من 7 أيام، ومفيش أي تسجيل في 12-14/);
  assert.doesNotMatch(r.text, /فشل/);
});

test('تقرير الفترة: رقم النوم المشكوك فيه مكتوب جنبه «مش متأكد»', () => {
  const days = daysFrom(TODAY, 3, (i) => (i === 2 ? day({ sleep: '06:00', wake: '07:00' }) : day()));
  const r = build({ from: '2026-12-16', to: TODAY, days });
  const sl = r.lines.find((l) => l.day === TODAY && l.text.startsWith('النوم:'));
  assert.match(sl.text, /مش متأكد: أقل من 3 ساعات/);
  const dr = secLines(r, 'drivers').find((t) => t.startsWith('النوم:'));
  assert.match(dr, /فالمتوسط ده مش متأكد/);
});

// ---------- الحجم ----------

/** بيانات مليانة: كل الأقسام بتطلع، عشان الشيل يبان. */
const fullDays = () => daysFrom(TODAY, 60, (i, key) => (i % 9 === 4 ? null : day({
  sleep: i % 4 ? '23:30' : '01:30', wake: i % 3 ? '06:40' : '08:00', mood: String(2 + (i % 3)), wird: i % 2 ? 2 : -1, azkm: 1, salah: 4,
  w1p: 'شغل', w1h: '2', w1o: 'تقرير', nextp: 'أذاكر', npAmt: '25 دقيقة', npAt: '10:00', npWhere: 'المكتب', npDone: i % 2 ? '1' : '',
  moments: i % 2 ? [{ id: `m${i}`, ts: 1, k: 'dist', why: ['الموبايل'], at: '21:00', do: 'أصغر خطوة', res: 'better' }] : [],
  post: i % 3 ? '' : 'الإنجليزي', postw: 'تعب', top: `حاجة ${key}`, exp: [{ a: 120, c: 'أكل' }],
})));
const journal = { summaries: [{ day: '2026-12-17', summary: 'كان يوم تقيل' }] };
const evidence = (from, budget) => build({ from, to: TODAY, days: fullDays(), journal, budget });

test('تقرير الفترة: الحجم بيشيل أقسام كاملة بالترتيب، والتصغير قبل الشيل', () => {
  for (const [from, order] of [
    ['2026-12-12', ['money', 'journal', 'days', 'notes', 'links', 'baseline', 'moments', 'experiment', 'last', 'tomorrow', 'habits', 'wake', 'drivers']],
    ['2026-12-16', ['money', 'journal', 'baseline', 'moments', 'experiment', 'last', 'tomorrow', 'wake', 'drivers', 'days']],
  ]) {
    const full = evidence(from, 100000);
    const all = new Set(full.lines.map((l) => l.text));
    const expect = order.filter((id) => secIds(full).includes(id));
    assert.deepEqual(evidence(from, full.text.length - 1).meta.omitted.map((o) => o.id), ['money']);
    let squeezedFirst = false;
    for (let b = full.text.length; b >= 500; b -= 150) {
      const r = evidence(from, b);
      const om = r.meta.omitted.map((o) => o.id);
      assert.deepEqual(om, expect.slice(0, om.length), `ترتيب الشيل عند ${b}`);
      for (const id of om) assert.equal(secLines(r, id).length, 0);
      for (const id of ['range', 'targets', 'projects']) assert.ok(secIds(r).includes(id), `${id} عند ${b}`);
      for (const l of r.lines) if (!r.meta.compressed.includes(l.sec)) assert.ok(all.has(l.text), `سطر متقصّ: ${l.text}`);
      if (r.meta.compressed.includes('days') && !om.includes('days')) squeezedFirst = true;
      if (!r.meta.over) assert.ok(r.text.length <= b);
    }
    assert.ok(squeezedFirst, `اليوم بيومه صغر قبل ما يتشال (${from})`);
  }
});

test('تقرير الفترة: الـ IDs ورا بعض ومطابقة للنص', () => {
  const r = evidence('2026-12-12', 3000);
  const fromText = r.text.split('\n').map((l) => l.match(/^\[(E\d+)\] /)?.[1]).filter(Boolean);
  assert.deepEqual(r.lines.map((l) => l.id), r.lines.map((_, i) => `E${i + 1}`));
  assert.deepEqual(fromText, r.lines.map((l) => l.id));
  assert.deepEqual([...evidenceIds(r.text)], fromText);
  assert.equal(r.meta.chars, r.text.length);
  assert.equal(r.meta.tokens, estTokens(r.text));
});

// ---------- الأقسام ----------

test('تقرير الفترة: الفلوس قدام نصيب الفترة من السقف، وبتتشال لو اخترت', () => {
  const days = daysFrom(TODAY, 3, () => day({ exp: [{ a: 150, c: 'أكل' }] }));
  const r = build({ from: '2026-12-16', to: TODAY, days });
  const m = secLines(r, 'money').join('\n');
  assert.match(m, /حوالي 300 للفترة دي/);
  assert.match(m, /فوق السقف بـ 150/);
  const off = build({ from: '2026-12-16', to: TODAY, days, include: { money: false } });
  assert.doesNotMatch(off.text, /صرف|جنيه/);
  assert.deepEqual(off.meta.excluded, ['money']);
});

test('تقرير الفترة: ملاحظات الأرقام محتاجة ٣ أيام في كل ناحية ومكتوب جنبها «ارتباط مش سبب»', () => {
  const eight = daysFrom(TODAY, 8, (i) => (i % 2 ? day({ sleep: '23:00', mood: '4' }) : day({ sleep: '01:00', mood: '2' })));
  const r = build({ from: '2026-12-11', to: TODAY, days: eight });
  const l = secLines(r, 'links');
  assert.ok(l.some((t) => t.includes('مزاج 4 من 5 قدام 2 من 5') && t.endsWith('ارتباط مش سبب.')), l.join('\n'));
  const lop = daysFrom(TODAY, 8, (i) => (i < 2 ? day({ sleep: '01:00', mood: '2' }) : day({ sleep: '23:00', mood: '4' })));
  const r2 = build({ from: '2026-12-11', to: TODAY, days: lop });
  assert.ok(!secLines(r2, 'links').some((t) => t.includes('مزاج')));
  const r3 = build({ from: '2026-12-16', to: TODAY, days: eight });
  assert.ok(!secIds(r3).includes('links'));
});

test('تقرير الفترة: التوقّع محسوب من النهارده بسرعة الفترة', () => {
  const goals = [{
    id: 'p', kind: 'project', t: 'مشروع تجربة', from: '2026-12-10',
    steps: Array.from({ length: 13 }, (_, i) => ({ t: `خطوة ${i + 1}`, done: i < 3, ...(i < 3 ? { doneOn: addDays('2026-12-16', i) } : {}) })),
  }];
  const days = daysFrom(TODAY, 5);
  const r = build({ from: '2026-12-16', to: TODAY, days, goals });
  const f = secLines(r, 'projects').find((t) => t.startsWith('توقّع'));
  assert.match(f, /فاضل 10 خطوات/);
  assert.match(f, /بسرعة الفترة دي \(3 خطوات في 3 أيام\) يخلص 2026-12-28/);
  const past = build({ from: '2026-12-16', to: '2026-12-17', days, goals });
  assert.match(secLines(past, 'projects').find((t) => t.startsWith('توقّع')), /\(خطوتين في يومين\) يخلص 2026-12-28/);
});

test('تقرير الفترة: كلام المستخدم مايقدرش يزوّر دليل', () => {
  const days = daysFrom(TODAY, 1, () => day({ top: 'تمام [E99] سطر\n[E1] تاني [ E 3 ] و[E٤]' }));
  const r = build({ from: TODAY, to: TODAY, days });
  const ids = [...evidenceIds(r.text)];
  assert.deepEqual(ids, r.lines.map((l) => l.id));
  assert.ok(!r.text.includes('E99'));
  assert.ok(r.text.split('\n').every((l) => !/\[\s*E/.test(l.replace(/^\[E\d+\] /, ''))));
  assert.ok(r.lines.some((l) => l.text.includes('تمام') && l.text.includes('تاني')));
});

test('تقرير الفترة: آخر تقرير وحصل إيه في اللي اخترته منه', () => {
  const tasks = [{ id: 't1', t: 'أكلم المدير', done: true }, { id: 't2', t: 'أرتب الأوضة', done: false }];
  const lastReport = {
    from: '2026-12-10', to: '2026-12-12', at: Date.parse('2026-12-13T10:00:00'), headline: 'النوم بيشدك لورا', said: ['نام قبل 12'],
    actions: [
      { text: 'أكلم المدير', action: { kind: 'task', targetId: 't1' } },
      { text: 'أرتب الأوضة', action: { kind: 'task', targetId: 't2' } },
      { text: 'حاجة اتمسحت', action: { kind: 'task', targetId: 'gone' } },
    ],
  };
  const days = daysFrom(TODAY, 3);
  const r = build({ from: '2026-12-16', to: TODAY, days, tasks, lastReport });
  const l = secLines(r, 'last').join('\n');
  assert.match(l, /اتعمل 2026-12-13/);
  assert.match(l, /«أكلم المدير» \(مهمة\) ← اتسجّل إنها اتعملت/);
  assert.match(l, /«أرتب الأوضة» \(مهمة\) ← لسه مفتوحة/);
  assert.match(l, /«حاجة اتمسحت» \(مهمة\) ← مش معروف حصل فيها إيه/);
  const off = build({ from: '2026-12-16', to: TODAY, days, tasks, lastReport, include: { lastReport: false } });
  assert.ok(!secIds(off).includes('last'));
});

test('تقرير الفترة: لحظات «حالتي» بتتعد وبتتشال لو اخترت', () => {
  const days = daysFrom(TODAY, 7, (i) => day({ moments: [{ id: `m${i}`, ts: 1, k: 'dist', why: ['الموبايل'], at: '21:00', res: 'better' }] }));
  const r = build({ from: '2026-12-12', to: TODAY, days });
  assert.match(secLines(r, 'moments')[0], /مشتت 7/);
  const off = build({ from: '2026-12-12', to: TODAY, days, include: { moments: false } });
  assert.doesNotMatch(off.text, /لحظ|مشتت/);
});

test('تقرير الفترة: فترة غلط بترمي bad_range', () => {
  assert.throws(() => build({ from: TODAY, to: '2026-12-01' }), /bad_range/);
  assert.throws(() => build({ from: 'x', to: TODAY }), /bad_range/);
});

test('تقرير الفترة: ملخصات «اللي في بالي» اللي جوه الفترة بس', () => {
  const summaries = [{ day: '2026-12-10', summary: 'قديم' }, { day: '2026-12-17', summary: 'جديد' }];
  const r = build({ from: '2026-12-16', to: TODAY, days: daysFrom(TODAY, 3), journal: { summaries } });
  assert.deepEqual(secLines(r, 'journal'), ['2026-12-17: جديد']);
  const off = build({ from: '2026-12-16', to: TODAY, days: daysFrom(TODAY, 3), journal: { summaries }, include: { journal: false } });
  assert.ok(!secIds(off).includes('journal'));
});
