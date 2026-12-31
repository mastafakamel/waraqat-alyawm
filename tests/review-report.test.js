// عيوب التقرير والتنبيهات اللي اتمسكت في المراجعة الكاملة (2026-12-31).
// شغّلها لوحدها بـ: node --test tests/review-report.test.js — والبيانات هنا متألفة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEvidence, evidenceIds } from '../js/insight.js';
import { validateRangePart, forecastIdsOf, runRangeReport, newReportData, carryEdits } from '../js/report.js';
import { addDays, hmEn, decisionStatus, dayDigest, weekDigest, timeWindowMatch, dueReminders, normalizeSettings } from '../js/logic.js';

// js/ui.js محتاج document وقت الاستيراد
globalThis.document = globalThis.window = { addEventListener() {} };
const { filterReportLines } = await import('../js/views/ai.js');

const TODAY = '2027-02-19';
const settings = { sleepTarget: 7.5, sleepMax: 9, sleepWake: '06:30', budget: 3100 };
const days = (from, n, f) => Array.from({ length: n }, (_, i) => ({ key: addDays(from, i), data: f(i) }));
const build = (o) => buildEvidence({ today: TODAY, settings, budget: 100000, ...o });

test('تقرير الفترة: «الفلوس» مقفولة = ولا مشروع ولا تحدّي فلوس بيتبعت', () => {
  const o = {
    from: '2027-02-13', to: TODAY, days: days('2027-02-13', 7, () => ({ mood: '3', exp: [{ id: 'a', a: 123 }] })),
    periods: [{ id: 'p', from: '2027-02-13', to: '2027-02-28', goal: { title: 'سقف', kind: 'target', source: 'spend', dir: 'max', target: 3000 } }],
    goals: [{ id: 'g', kind: 'project', t: 'مشروع تحويش', st: 'active', m: 'metric', src: { kind: 'income' }, target: 9000, from: '2027-02-01', to: '2027-03-01' }],
  };
  assert.match(build(o).text, /3000/);
  assert.match(build(o).text, /مشروع تحويش/);
  const off = build({ ...o, include: { money: false } }).text;
  assert.doesNotMatch(off, /3000|861|مشروع تحويش|9000/);
});

test('تقرير الفترة: الأولوية اللي اتبدّلت مابتتحسبش اتعملت، والقديمة من غير ln بتتحسب', () => {
  const mk = (ln) => [
    { key: '2027-02-18', data: { mood: '3', nextp: 'أ' } },
    { key: TODAY, data: { mood: '3', npDone: '1', ...(ln ? { ln } : {}) } },
  ];
  const text = (ln) => build({ from: TODAY, to: TODAY, days: mk(ln) }).text;
  assert.match(text({ t: 'ب' }), /بدّلها في يومها وخلّص «ب»/);
  assert.match(text({ t: 'أ' }), /اتعلّم إنها اتعملت/);
  assert.match(text(null), /اتعلّم إنها اتعملت/);
  const act = { kind: 'tomorrow', dayKey: TODAY, expectedText: 'أ' };
  assert.equal(decisionStatus(act, { days: mk({ t: 'ب' }), today: TODAY }), 'unknown');
  assert.equal(decisionStatus(act, { days: mk({ t: 'أ' }), today: TODAY }), 'done');
});

test('تقرير الفترة: تجربة قديمة في فترة طويلة مابيتقالش عليها «مفيش تجربة»', () => {
  const list = days('2026-12-26', 56, () => ({ mood: '3' }));
  const at = (k) => list.find((d) => d.key === k).data;
  at('2026-12-26').rvw = { next: ['تجربة قديمة'] };
  at('2027-01-03').rvt = { 0: 2 };
  at('2027-01-02').rvw = { next: [], stop: true };
  assert.match(build({ from: '2027-01-02', to: TODAY, days: list }).text, /تجربة قديمة/);
});

test('تقرير الفترة: مفيش «المطلوب null»، والنوم المشكوك فيه قبل الفترة مابيتقارنش، والحد مكتوب زي ما بيتحسب', () => {
  const hrs = Object.fromEntries([9, 10, 11, 12, 13].map((h) => [h, { c: 'learn' }]));
  const list = [
    { key: '2027-02-18', data: { sleep: '06:00', wake: '07:00' } },
    { key: TODAY, data: { sleep: '23:00', wake: '07:00', hrs } },
  ];
  const t = build({ from: TODAY, to: TODAY, days: list }).text;
  assert.doesNotMatch(t, /null/);
  assert.match(t, /ماينفعش تتقارن/);
  const w = build({
    from: '2027-02-10', to: TODAY,
    days: days('2027-02-10', 10, (i) => ({ sleep: '23:30', wake: i % 2 ? '06:50' : '06:00', mood: String(2 + (i % 2)) })),
  }).text;
  assert.match(w, /نام فيها 7:15 ساعة أو أكتر/);
});

test('تقرير الفترة: اللي اتشال عشان الحجم «ملخص الفلوس»، مش الفلوس كلها', () => {
  const o = { from: '2027-02-06', to: TODAY, days: days('2027-02-06', 14, (i) => ({ mood: '3', top: `حاجة ${i}`, exp: [{ id: 'a', a: 123 }] })) };
  const full = build(o).text.length;
  const r = build({ ...o, budget: full - 50 });
  assert.match(r.meta.omitted.find((x) => x.id === 'money').title, /ملخص الفلوس/);
});

test('الأدلة: [E9] جوه كلام المستخدم مش دليل', () => {
  assert.deepEqual([...evidenceIds('ملفي: كنت كاتب [E97]\n[E1] نوم 6 ساعات')], ['E1']);
});

test('الجزء ب: رد فاضي مش تقرير كامل، والتوقّع لازم دليله سطر «توقّع»', () => {
  const text = '[E1] نوم 6 ساعات\n[E2] توقّع «م»: يخلص 2027-06-01';
  const ids = evidenceIds(text);
  const fc = forecastIdsOf(text);
  assert.deepEqual([...fc], ['E2']);
  assert.equal(validateRangePart('{}', 'b', ids, fc).ok, false);
  const tr = (e) => validateRangePart(JSON.stringify({ questions: ['س'], trajectory: { if_continue: [`هتخلص في يونيو [${e}]`], if_improve: [], evidence: [e] } }), 'b', ids, fc).result.trajectory;
  assert.deepEqual(tr('E1').if_continue, []);
  assert.equal(tr('E2').if_continue.length, 1);
});

test('تقرير الفترة: مفيش إعادة محاولة لو حد النهارده خلص', async () => {
  let n = 0;
  const send = async () => { n += 1; throw Object.assign(new Error('x'), { code: 'ai_busy', detail: { left: 0, retryAfterMs: 1 } }); };
  const data = newReportData({ from: TODAY, to: TODAY, n: 1, text: '[E1] نوم' });
  await assert.rejects(runRangeReport({ data, send, save: async (d) => d, sleep: async () => {} }), { code: 'ai_busy' });
  assert.equal(n, 1);
});

test('المراجعة: تغيير مربع مابيرجّعش السطر اللي شيلته، ولا بيضيّع تعديلك', () => {
  const built = '# ملفي\nسر\n\n## أ\n[E1] سطر خاص\n[E2] سطر عادي\n## فلوس\n[E3] صرف 5';
  const edited = '# ملفي\n\n## أ\n[E2] سطر عدّلته\n## فلوس\n[E3] صرف 5';
  const next = '# ملفي\nسر\n\n## أ\n[E1] سطر خاص\n[E2] سطر عادي\n## جديد\n[E3] سطر جديد';
  assert.equal(carryEdits(built, edited, next), '# ملفي\n\n## أ\n[E2] سطر عدّلته\n## جديد\n[E3] سطر جديد');
  assert.equal(carryEdits(built, built, next), next);
});

test('الأرقام في الملخص: ٧٫٩٩ ساعة مابتتكتبش 7:60، والميزانية شهرية، وفلتر الفلوس بيشيل البنود', () => {
  assert.equal(hmEn(479.5), '8:00');
  const s = normalizeSettings(settings);
  const d = { mood: '3', exp: [{ id: 'a', a: 123, w: 'قهوة' }] };
  const day = dayDigest(TODAY, d, { settings: s });
  assert.match(day, /ميزانية الشهر كله 3100/);
  assert.doesNotMatch(filterReportLines(day, 'money'), /123|3100/);
  assert.match(weekDigest(TODAY, [{ key: TODAY, data: d }], { settings: s }), /ميزانية الشهر كله 3100/);
});

test('تذكير العادة: ميعاد آخر اليوم المنطقي بيتبعت مرة واحدة، وفي يومه', () => {
  assert.equal(timeWindowMatch('03:55', '03:55', 15, 4), true);
  assert.equal(timeWindowMatch('03:55', '04:00', 15, 4), false);
  assert.equal(timeWindowMatch('03:58', '03:55', 15, 4), true); // الجدولة الجاية ٤:٠٠ بقت يوم تاني
  assert.equal(timeWindowMatch('04:00', '04:10', 15, 4), true);
  assert.equal(timeWindowMatch('23:55', '00:05', 15, 4), true);
  const s = normalizeSettings({ dayStart: 4, habits: [{ k: 'wird', n: 'الورد', on: true, rem: '03:55' }], notify: { line: false, mid: false, close: false } });
  assert.equal(dueReminders({ settings: s, day: {}, today: TODAY, nowHHMM: '04:00', sent: new Set() }).length, 0);
});
