// اختبارات report.js («تقرير الفترة»: النص اللي بيتبعت، والتأكد من الرد، والجزئين) — شغّلها بـ:
// node --test tests/range-report.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LIMITS, digestBudget, buildRangeDigest, evidenceMap, parseJson, validateRangePart, recapOf, newReportData,
  reportStage, waitMs, runRangeReport, reportUsage, lastReportOf,
} from '../js/report.js';
import { buildEvidence, evidenceIds } from '../js/insight.js';
import { addDays } from '../js/logic.js';

const TODAY = '2026-12-18';
const settings = { sleepTarget: 7.5, sleepMax: 9, sleepWake: '06:30', budget: 3100 };
const days = Array.from({ length: 60 }, (_, i) => ({
  key: addDays(TODAY, i - 59),
  data: { sleep: '23:30', wake: i % 3 ? '06:40' : '08:00', mood: String(2 + (i % 3)), wird: i % 2 ? 2 : -1, top: `حاجة ${i}`, exp: [{ a: 100, c: 'أكل' }] },
}));
const base = { from: '2026-12-12', to: TODAY, today: TODAY, days, settings };

// ---------- الحجم قدام دالة report ----------

/** البرومبت والـ schema زي ما هم في الدالة (من غير أنواع TypeScript). */
function serverSizes() {
  const src = readFileSync(new URL('../supabase/functions/report/index.ts', import.meta.url), 'utf8');
  const prompt = /const RANGE_PROMPT = `([\s\S]*?)`;/.exec(src)[1];
  const parts = { a: /a: '([^']+)'/.exec(src)[1], b: /b: '([^']+)'/.exec(src)[1] };
  const recapHead = /const RANGE_RECAP = '([^']+)'/.exec(src)[1];
  const block = src.slice(src.indexOf('const STR = '), src.indexOf('/** رقم أو null'))
    .replace(/\(properties: Record<string, unknown>, type: string \| string\[\] = 'object'\)/, "(properties, type = 'object')")
    .replace(/\(properties: Record<string, unknown>\)/, '(properties)')
    .replace(/const RANGE_SCHEMAS: [^=]+=/, 'const RANGE_SCHEMAS =');
  const schemas = new Function(`${block}; return RANGE_SCHEMAS;`)();
  const max = Number(/const MAX_RANGE_DIGEST = (\d+)/.exec(src)[1]);
  return { prompt, parts, recapHead, schemas, max };
}

test('تقرير الفترة: أرقام الحجم في التطبيق مش أقل من اللي في دالة report', () => {
  const s = serverSizes();
  const fixedA = s.prompt.length + s.parts.a.length + JSON.stringify(s.schemas.a.schema).length;
  const fixedB = s.prompt.length + s.parts.b.length + JSON.stringify(s.schemas.b.schema).length + `\n${s.recapHead}\n`.length;
  assert.ok(LIMITS.fixedA >= fixedA, `fixedA ${LIMITS.fixedA} < ${fixedA}`);
  assert.ok(LIMITS.fixedB >= fixedB, `fixedB ${LIMITS.fixedB} < ${fixedB}`);
  assert.ok(LIMITS.maxDigest <= s.max);
  // أسوأ حالة: أكبر نص وأطول ملخص «أ»، والرد لسه فاضله LIMITS.out (نفس حسبة الدالة)
  for (const chars of [fixedA + digestBudget(), fixedB + digestBudget() + LIMITS.recap]) {
    const estimate = Math.ceil(chars / 2.6);
    const maxOut = Math.min(3500, 8000 - estimate - 300);
    assert.ok(maxOut >= LIMITS.out, `الرد ${maxOut}`);
  }
});

test('تقرير الفترة: النص اللي بيتبعت فيه ملفي والأدلة وفي حدود الحجم', () => {
  const r = buildRangeDigest({ ...base, profile: '«فخاخي»\nبسهر على الموبايل' });
  assert.match(r.text, /^تقرير فترة: من 2026-12-12 لـ 2026-12-18\.\n\n# ملفي\n«فخاخي»\nبسهر على الموبايل\n\n# الأدلة\n## /);
  assert.ok(r.text.length <= digestBudget());
  assert.equal(r.meta.over, false);
  assert.equal(r.meta.profileEmpty, false);
  assert.deepEqual([...evidenceIds(r.text)], r.evidence.lines.map((l) => l.id));
  const off = buildRangeDigest({ ...base, profile: 'كلام', include: { profile: false, money: false } });
  assert.doesNotMatch(off.text, /# ملفي|كلام\n/);
  assert.doesNotMatch(off.text, /جنيه/);
  assert.deepEqual(off.meta.excluded, ['money']);
  assert.equal(buildRangeDigest({ ...base, profile: '  ' }).meta.profileEmpty, true);
  assert.equal(buildRangeDigest({ ...base, profile: 'من بياناتك في التطبيق\n- المطلوب كل يوم', profileWritten: 0 }).meta.profileEmpty, true);
  assert.equal(buildRangeDigest({ ...base, profile: 'x', profileWritten: 2 }).meta.profileEmpty, false);
});

test('تقرير الفترة: ملف كبير بياخد من مساحة الأدلة، والنص كله لسه في الحد', () => {
  const small = buildRangeDigest({ ...base, profile: 'x' });
  const big = buildRangeDigest({ ...base, profile: 'ملف '.repeat(1000) });
  assert.ok(big.evidence.text.length < small.evidence.text.length);
  assert.ok(big.text.length <= digestBudget());
  assert.ok(big.meta.omitted.length >= small.meta.omitted.length);
});

test('تقرير الفترة: الدليل بيتقري من النص اللي اتبعت', () => {
  const m = evidenceMap('# الأدلة\n## قسم\n[E1] النوم 7 ساعات\n[E2] صحي في معاده 3 من 7\nكلام [E9] جوه سطر');
  assert.deepEqual([...m], [['E1', 'النوم 7 ساعات'], ['E2', 'صحي في معاده 3 من 7']]);
});

// ---------- التأكد من الرد ----------

const ids = new Set(['E1', 'E2', 'E3', 'E4']);
const partA = {
  safety: 'ok', headline: '**الصحيان** بيشدك لورا', summary: ['نمت كويس [E1]', 'بس الصحيان اتأخر [E99]'], verdict: 'mixed',
  data_quality: { note: 'كفاية', confidence: 'medium' },
  wins: [{ title: 'النوم', detail: 'متوسط 7 ساعات', why: 'نمت بدري', evidence: ['E1'] }, { title: 'من غير دليل', detail: 'x', why: 'y', evidence: ['E99'] }],
  misses: [{ title: 'الصحيان', detail: 'متأخر [E2]', cause: 'السهر', confidence: 'high', evidence: [] }],
  patterns: [{ name: 'سهر ← صحيان متأخر', chain: 'سهر ← صحيان ← يوم ضايع', times: 3, why: 'الموبايل', trait: 'بسهر على الموبايل', confidence: 'weird', evidence: ['[E3]', 'E3'] }],
  compare: ['أحسن من اللي قبلها [E4]'], watch: 'الصحيان',
};

test('تقرير الفترة: الجزء أ بيتنضّف، والكارت اللي مالوش دليل صح بيتشال', () => {
  const v = validateRangePart('```json\n' + JSON.stringify(partA) + '\n```', 'a', ids);
  assert.equal(v.ok, true);
  const a = v.result;
  assert.equal(a.headline, 'الصحيان بيشدك لورا');
  assert.deepEqual(a.summary, [{ text: 'نمت كويس', evidence: ['E1'] }, { text: 'بس الصحيان اتأخر', evidence: [] }]);
  assert.deepEqual(a.wins.map((w) => w.title), ['النوم']);
  assert.equal(v.dropped, 1);
  assert.deepEqual(a.misses[0], { title: 'الصحيان', detail: 'متأخر', cause: 'السهر', evidence: ['E2'], confidence: 'high' });
  assert.equal(a.patterns[0].times, 3);
  assert.equal(a.patterns[0].confidence, 'low', 'اختيار غلط بيبقى low');
  assert.deepEqual(a.patterns[0].evidence, ['E3']);
  assert.equal(validateRangePart(JSON.stringify({ ...partA, verdict: 'great' }), 'a', ids).result.verdict, 'unknown');
});

test('تقرير الفترة: رد بايظ مايطلعش منه كروت، والخطر بيوقف كل حاجة', () => {
  assert.deepEqual(validateRangePart('مش JSON خالص', 'a', ids), { ok: false });
  assert.deepEqual(validateRangePart(JSON.stringify({ ...partA, headline: '' }), 'a', ids), { ok: false });
  assert.deepEqual(validateRangePart('[1,2]', 'a', ids), { ok: false });
  assert.equal(validateRangePart('قبله كلام ' + JSON.stringify(partA) + ' وبعده', 'a', ids).ok, true);
  const risk = validateRangePart(JSON.stringify({ safety: 'risk', headline: 'كلّم حد بتثق فيه', wins: partA.wins }), 'a', ids);
  assert.deepEqual(risk.result, { safety: 'risk', headline: 'كلّم حد بتثق فيه' });
  assert.equal(parseJson('null'), null);
});

test('تقرير الفترة: الجزء ب، والتوقّع من غير دليل بيفضى', () => {
  const b = {
    improvements: [
      { target: 'الصحيان', what: 'المنبه بعيد عن السرير', minimum: 'أقوم أطفيه', when: '06:30', where: 'الأوضة', if_then: 'لو سهرت هنام الضهر 20 دقيقة', fits_you: 'إنت بتبدأ أسرع بخطوة صغيرة', evidence: ['E2'] },
      { target: 'كلام', what: 'من غير دليل', evidence: [] },
    ],
    trajectory: { if_continue: ['هيخلص بعد المعاد'], if_improve: ['يخلص في المعاد'], evidence: [] },
    tomorrow: { what: 'أصحى 06:30', amt: '', at: '6:30', where: 'البيت' },
    profile_notes: [{ text: 'بتبدأ أسرع لما الخطوة مكتوبة من بالليل', evidence: ['E4'] }],
    questions: ['سجّل وقت النوم', '', 'سجّل الموبايل', 'رابع', 'خامس'],
  };
  const v = validateRangePart(JSON.stringify(b), 'b', ids);
  assert.equal(v.ok, true);
  assert.deepEqual(v.result.improvements.map((x) => x.what), ['المنبه بعيد عن السرير']);
  assert.deepEqual(v.result.trajectory, { if_continue: [], if_improve: [], evidence: [] });
  assert.equal(v.dropped, 2);
  assert.deepEqual(v.result.tomorrow, { what: 'أصحى 06:30', amt: '', at: '', where: 'البيت' });
  assert.deepEqual(v.result.questions, ['سجّل وقت النوم', 'سجّل الموبايل', 'رابع']);
  const withEv = validateRangePart(JSON.stringify({ ...b, trajectory: { ...b.trajectory, evidence: ['E3'] }, tomorrow: null }), 'b', ids).result;
  assert.deepEqual(withEv.trajectory.if_continue, ['هيخلص بعد المعاد']);
  assert.equal(withEv.tomorrow, null);
});

test('تقرير الفترة: ملخص «أ» اللي بيتبعت مع «ب» قصير وفيه الأدلة', () => {
  const a = validateRangePart(JSON.stringify(partA), 'a', ids).result;
  const r = recapOf({ result: a });
  assert.match(r, /^الخلاصة: الصحيان بيشدك لورا\nالحكم: متلخبط/);
  assert.match(r, /فشل: الصحيان، والسبب المحتمل: السهر \(E2\)/);
  assert.ok(r.length <= LIMITS.recap);
  assert.ok(recapOf({ result: { ...a, watch: 'ي'.repeat(3000) } }).length <= LIMITS.recap);
  assert.match(recapOf({ raw: 'نص\n\nخام' }), /نص خام/);
});

// ---------- الجزئين ----------

const goodA = JSON.stringify({ ...partA, summary: ['نمت كويس [E1]'] });
const goodB = JSON.stringify({ improvements: [], trajectory: { if_continue: [], if_improve: [], evidence: [] }, tomorrow: null, profile_notes: [], questions: [] });
const digestText = '# الأدلة\n## قسم\n[E1] سطر\n[E2] سطر\n[E3] سطر\n[E4] سطر';
const fresh = () => newReportData({ from: '2026-12-16', to: TODAY, n: 3, text: digestText }, 1000);

/** سيرفر مزيّف: كل نداء بياخد الرد اللي عليه الدور. */
function fake(replies) {
  const calls = [];
  const saves = [];
  const sleeps = [];
  const stages = [];
  return {
    calls, saves, sleeps, stages,
    send: async (body) => {
      calls.push(body);
      const r = replies.shift();
      if (r instanceof Error) throw r;
      return r;
    },
    save: async (data) => { saves.push(data); return data; },
    sleep: async (ms) => { sleeps.push(ms); },
    onStage: (s) => stages.push(s.stage),
    now: () => 5000,
  };
}
const apiError = (code, detail = {}) => Object.assign(new Error(code), { code, detail });

test('تقرير الفترة: الجزئين ورا بعض، والانتظار قد اللي Groq قاله', async () => {
  const f = fake([
    { text: goodA, left: 5, model: 'm', promptVersion: 'r1', usage: { prompt: 4000, completion: 2000, cached: 0 }, rate: { remainingTokens: 2000, resetMs: 45000 } },
    { text: goodB, left: 4, usage: { prompt: 4100, completion: 1500, cached: 3900 } },
  ]);
  const r = await runRangeReport({ data: fresh(), ...f });
  assert.deepEqual(f.calls.map((c) => c.part), ['a', 'b']);
  assert.equal(f.calls[0].digest, digestText);
  assert.equal(f.calls[1].digest, digestText, 'نفس البداية في الجزئين');
  assert.match(f.calls[1].recap, /^الخلاصة: /);
  assert.equal('recap' in f.calls[0], false);
  assert.deepEqual(f.sleeps, [46500]);
  assert.deepEqual(f.stages, ['a', 'wait', 'b']);
  assert.equal(f.saves.length, 2);
  assert.ok(f.saves[0].parts.a.result && !f.saves[0].parts.b, '«أ» اتحفظ قبل «ب»');
  assert.equal(reportStage(r.data), 'done');
  assert.equal(r.left, 4);
  assert.equal(r.data.model, 'm');
  assert.deepEqual(reportUsage(r.data), { prompt: 8100, completion: 3500, cached: 3900, parts: 2 });
});

test('تقرير الفترة: لو الجزء ب فشل، «أ» محفوظ و«كمّل» بيبعت «ب» بس', async () => {
  const f = fake([{ text: goodA, left: 5, rate: {} }, apiError('ai_error', { left: 4 })]);
  const err = await runRangeReport({ data: fresh(), ...f }).catch((e) => e);
  assert.equal(err.code, 'ai_error');
  assert.equal(err.left, 4);
  assert.equal(reportStage(err.report), 'needB');
  assert.deepEqual(f.sleeps, [60000], 'من غير resetMs: دقيقة');
  const g = fake([{ text: goodB, left: 3 }]);
  const r = await runRangeReport({ data: err.report, ...g });
  assert.deepEqual(g.calls.map((c) => c.part), ['b']);
  assert.deepEqual(g.sleeps, []);
  assert.equal(reportStage(r.data), 'done');
});

test('تقرير الفترة: Groq مشغول بيستنى ويجرب مرة تانية', async () => {
  const f = fake([{ text: goodA, left: 5, rate: { resetMs: 0 } }, apiError('ai_busy', { retryAfterMs: 7000 }), { text: goodB, left: 4 }]);
  const r = await runRangeReport({ data: fresh(), ...f });
  assert.deepEqual(f.sleeps, [1500, 8500]);
  assert.equal(reportStage(r.data), 'done');
  assert.equal(f.calls.length, 3);
});

test('تقرير الفترة: الخطر في «أ» مابيبعتش «ب»، والرد البايظ بيتحفظ خام', async () => {
  const f = fake([{ text: JSON.stringify({ safety: 'risk', headline: 'كلّم حد بتثق فيه' }), left: 5 }]);
  const r = await runRangeReport({ data: fresh(), ...f });
  assert.equal(f.calls.length, 1);
  assert.equal(reportStage(r.data), 'risk');
  const g = fake([apiError('ai_json', { left: 5, text: 'نص مش JSON' })]);
  const raw = await runRangeReport({ data: fresh(), ...g });
  assert.equal(raw.data.parts.a.raw, 'نص مش JSON');
  assert.equal(g.calls.length, 1);
  const h = fake([{ text: 'برضه مش JSON', left: 5, rate: { resetMs: 0 } }, { text: goodB, left: 4 }]);
  const r2 = await runRangeReport({ data: fresh(), ...h });
  assert.equal(r2.data.parts.a.raw, 'برضه مش JSON');
  assert.match(h.calls[1].recap, /برضه مش JSON/, '«ب» بيكمّل بأول الرد الخام');
  const k = fake([apiError('ai_quota')]);
  const e = await runRangeReport({ data: fresh(), ...k }).catch((x) => x);
  assert.equal(e.code, 'ai_quota');
  assert.equal(k.saves.length, 0, 'مفيش مستند فاضي');
});

test('تقرير الفترة: وقت الانتظار', () => {
  assert.equal(waitMs({ resetMs: 45000 }), 46500);
  assert.equal(waitMs({ resetMs: 0 }), 1500);
  assert.equal(waitMs({ resetMs: 999999 }), 65000);
  assert.equal(waitMs({ resetMs: null }), 60000);
  assert.equal(waitMs(undefined), 60000);
});

test('تقرير الفترة: آخر تقرير بيوصل للتقرير الجاي', () => {
  const a = validateRangePart(goodA, 'a', ids).result;
  const doc = { id: 'list/jrabcdefghijklmn', data: {
    ...fresh(), createdAt: Date.parse('2026-12-17T20:00:00'),
    parts: { a: { result: a }, b: { result: { improvements: [{ what: 'المنبه بعيد' }] } } },
    actions: [{ text: 'المنبه بعيد', action: { kind: 'task', targetId: 't1' } }],
  } };
  const last = lastReportOf(doc);
  assert.deepEqual(last.said, ['المنبه بعيد']);
  const ev = buildEvidence({ ...base, from: TODAY, budget: 100000, lastReport: last, tasks: [{ id: 't1', t: 'المنبه', done: true }] });
  assert.match(ev.text, /آخر تقرير \(اتعمل 2026-12-17\) كان عن 2026-12-16 لـ 2026-12-18: «الصحيان بيشدك لورا»/);
  assert.match(ev.text, /«المنبه بعيد» \(مهمة\) ← اتسجّل إنها اتعملت/);
  assert.equal(lastReportOf({ data: { ...fresh(), parts: { a: { result: { safety: 'risk', headline: 'x' } } } } }), null);
  assert.equal(lastReportOf(null), null);
});
