// report.js — «تقرير الفترة» (2026-12-21): النص اللي بيتبعت، والتأكد من الرد، والجزئين.
//
// الطريق: buildRangeDigest (ملفي + أدلة insight.js في حدود Groq) ← المراجعة (إنت ممكن تعدّل النص)
// ← runRangeReport: الجزء أ ← يتحفظ على طول ← يستنى حد الدقيقة يرجع ← الجزء ب بملخص «أ».
// كل رد بيعدّي من validateRangePart: أي كارت مالوش دليل موجود في النص اللي اتبعت فعلاً بيتشال.
// دوال من غير شاشة ومن غير تخزين (الحفظ والإرسال بيتبعتوا كدوال)، عشان تتختبر لوحدها (tests/range-report.test.js).

import { buildEvidence, evidenceIds, estTokens, CHARS_PER_TOKEN } from './insight.js';
import { toEn } from './logic.js';

export const PROMPT_VERSION = 'r1';

/**
 * أرقام دالة report (supabase/functions/report/index.ts). fixedA وfixedB = البرومبت الثابت والـ schema وسطر الجزء
 * بالحروف، والاختبار بيتأكد إنهم مش أقل من اللي في الدالة. out = الرد اللي بنسيبله مكان (ومعاه التفكير).
 */
export const LIMITS = { tpm: 8000, margin: 300, out: 3000, cpt: CHARS_PER_TOKEN, fixedA: 4700, fixedB: 4400, recap: 1200, maxDigest: 16000 };

/** أقصى حجم للنص اللي بيتبعت (ملفي + الأدلة)، عشان الجزئين يدخلوا في حد الدقيقة ويفضل للرد out. */
export function digestBudget(l = LIMITS) {
  const room = Math.floor((l.tpm - l.margin - l.out) * l.cpt);
  return Math.min(l.maxDigest, room - Math.max(l.fixedA, l.fixedB + l.recap));
}

/** الأقسام اللي بتختارها في المراجعة. */
export const RANGE_SECTIONS = [
  ['profile', 'ملفي'], ['days', 'اليوم بيومه'], ['money', 'الفلوس'], ['moments', 'حالتي'],
  ['journal', 'ملخصات «اللي في بالي»'], ['lastReport', 'آخر تقرير'],
];

/**
 * النص اللي هيتبعت: سطر الفترة، و«ملفي» (لو مختار ومكتوب)، والأدلة في المساحة اللي فاضلة.
 * data: نفس مدخلات buildEvidence (days وtasks وgoals…). profile: profileText من profile.js،
 * وprofileWritten: كام قسم مكتوب (profileFilled)، عشان المراجعة تقولك لو «ملفي» لسه فاضي.
 */
export function buildRangeDigest({ from, to, profile = '', profileWritten = null, include = {}, limits = LIMITS, ...data }) {
  const inc = { profile: true, days: true, money: true, moments: true, journal: true, lastReport: true, ...include };
  const head = `تقرير فترة: من ${from} لـ ${to}.\n\n`;
  const prof = inc.profile && String(profile).trim() ? `# ملفي\n${String(profile).trim()}\n\n` : '';
  const evHead = '# الأدلة\n';
  const max = digestBudget(limits);
  const { profile: _p, ...evInclude } = inc;
  const ev = buildEvidence({ ...data, from, to, include: evInclude, budget: Math.max(1500, max - head.length - prof.length - evHead.length) });
  const text = `${head}${prof}${evHead}${ev.text}`;
  return {
    text,
    evidence: ev,
    meta: {
      // profileWritten: كام قسم إنت كاتبه (السطور المحسوبة من الإعدادات مش «ملفك»)
      ...ev.meta, include: inc, profileChars: prof.length, profileEmpty: profileWritten == null ? !String(profile).trim() : !profileWritten,
      chars: text.length, tokens: estTokens(text, limits.cpt), max, over: text.length > max,
    },
  };
}

/** سطور الأدلة من النص اللي اتبعت: E3 ← نص السطر. ومنها «الدليل» تحت كل كارت، حتى لو بياناتك اتغيّرت بعدين. */
export function evidenceMap(text) {
  const m = new Map();
  for (const x of String(text ?? '').matchAll(/^\[(E\d+)\] (.*)$/gm)) m.set(x[1], x[2]);
  return m;
}

/**
 * غيّرت مربع في المراجعة فالنص اتبنى من جديد: اللي شيلته بإيدك بيفضل متشال، والسطر اللي عدّلته بيفضل متعدّل.
 * المقارنة بكلام السطر من غير رقمه، لأن الأرقام بتتغيّر مع الأقسام.
 */
export function carryEdits(built, edited, next) {
  const split = (l) => { const m = /^\[(E\d+)\] (.*)$/.exec(l); return m ? [m[1], m[2]] : ['', l]; };
  const was = new Map(String(built).split('\n').map(split).filter(([, t]) => t.trim()).map(([id, t]) => [t, id]));
  const now = String(edited).split('\n').map(split);
  const kept = new Set(now.map(([, t]) => t));
  const byId = new Map(now.filter(([id]) => id));
  return String(next).split('\n').flatMap((l) => {
    const [id, t] = split(l);
    if (!was.has(t) || kept.has(t)) return [l];
    const mine = byId.get(was.get(t));
    return id && mine?.trim() ? [`[${id}] ${mine}`] : [];
  }).join('\n');
}

// ---------- التأكد من الرد ----------

const REF_RE = /\[\s*E\s*([\d٠-٩]+)\s*\]/gi;
const LEVELS = ['high', 'medium', 'low'];
const VERDICTS = ['on_track', 'mixed', 'off_track', 'unknown'];

/** JSON من رد الموديل، حتى لو جه جوه ```json أو قبله كلام. */
export function parseJson(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  const tryParse = (t) => { try { return JSON.parse(t); } catch { return undefined; } };
  let r = tryParse(s);
  if (r === undefined) {
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a >= 0 && b > a) r = tryParse(s.slice(a, b + 1));
  }
  return r && typeof r === 'object' && !Array.isArray(r) ? r : null;
}

/** نص نضيف: من غير markdown، سطر واحد، وفي حده. بيرجّع كمان الـ IDs الصح اللي كانت جواه. */
function clean(v, max, ids) {
  if (typeof v !== 'string' && typeof v !== 'number') return { text: '', refs: [] };
  const refs = [];
  const s = String(v)
    .replace(REF_RE, (_, d) => { const id = `E${toEn(d)}`; if (ids.has(id)) refs.push(id); return ' '; })
    .replace(/!\[([^\]]*)\]\([^)]*\)|\[([^\]]+)\]\([^)]*\)/g, '$1$2')
    .replace(/^\s*(?:#+|>|[-+] |\d+[.)] )\s*/gm, '')
    .replace(/[*_`]|\x7e\x7e/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([،.,؛:)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
  return { text: s.length > max ? `${s.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…` : s, refs };
}

/** الـ IDs اللي في قايمة evidence، الصح بس ومن غير تكرار. */
function evList(v, ids) {
  const out = [];
  for (const x of Array.isArray(v) ? v : []) {
    const m = /^\s*\[?\s*E\s*([\d٠-٩]+)\s*\]?\s*$/i.exec(String(x ?? ''));
    const id = m && `E${toEn(m[1])}`;
    if (id && ids.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}
const uniq = (a) => [...new Set(a)].slice(0, 8);
const arr = (v) => (Array.isArray(v) ? v : []);

/** كارت: كل خانة نصها نضيف، والدليل = قايمة evidence + اللي جوه النص. من غير دليل صح بيرجّع null. */
function card(x, fields, ids, extra) {
  if (!x || typeof x !== 'object') return null;
  const out = {};
  const refs = evList(x.evidence, ids);
  for (const [k, max] of fields) {
    const c = clean(x[k], max, ids);
    out[k] = c.text;
    refs.push(...c.refs);
  }
  out.evidence = uniq(refs);
  return out.evidence.length ? { ...out, ...extra(x) } : null;
}

/** سطر في قايمة (summary وcompare…): الدليل اختياري، والـ IDs الغلط بتتشال من النص. */
function line(v, max, ids) {
  const c = clean(v, max, ids);
  return c.text ? { text: c.text, evidence: uniq(c.refs) } : null;
}

function cards(list, n, fields, ids, counter, extra = () => ({})) {
  const out = [];
  for (const x of arr(list).slice(0, n + 4)) {
    const c = card(x, fields, ids, extra);
    if (c) { if (out.length < n) out.push(c); } else counter.dropped += 1;
  }
  return out;
}

/** أرقام سطور «توقّع» المحسوبة: التوقّع في الرد لازم يشاور على واحد منها. */
export const forecastIdsOf = (text) => new Set([...evidenceMap(text)].filter(([, t]) => /توقّع/.test(t)).map(([id]) => id));

/**
 * رد جزء من التقرير ← { ok: true, result, dropped } أو { ok: false } (والنص الخام بيتعرض زي ما هو).
 * ids: الـ IDs اللي في النص اللي اتبعت فعلاً (evidenceIds). dropped: كام كارت اتشال عشان مالوش دليل.
 */
export function validateRangePart(raw, part, idList, forecastIds = null) {
  const r = parseJson(raw);
  if (!r) return { ok: false };
  const ids = idList instanceof Set ? idList : new Set(idList || []);
  const n = { dropped: 0 };
  const T = (v, max) => clean(v, max, ids).text;
  const lines = (v, k, max) => arr(v).map((x) => line(x, max, ids)).filter(Boolean).slice(0, k);
  if (part === 'a') {
    const headline = T(r.headline, 200);
    if (r.safety === 'risk') return { ok: true, dropped: 0, result: { safety: 'risk', headline } };
    if (!headline) return { ok: false };
    const lvl = (v) => (LEVELS.includes(v) ? v : 'low');
    const result = {
      safety: 'ok',
      headline,
      summary: lines(r.summary, 4, 300),
      verdict: VERDICTS.includes(r.verdict) ? r.verdict : 'unknown',
      data_quality: { note: T(r.data_quality?.note, 300), confidence: lvl(r.data_quality?.confidence) },
      wins: cards(r.wins, 4, [['title', 100], ['detail', 400], ['why', 300]], ids, n),
      misses: cards(r.misses, 4, [['title', 100], ['detail', 400], ['cause', 300]], ids, n, (x) => ({ confidence: lvl(x.confidence) })),
      patterns: cards(r.patterns, 3, [['name', 100], ['chain', 300], ['why', 300], ['trait', 200]], ids, n, (x) => {
        const t = Math.round(Number(x.times));
        return { times: Number.isFinite(t) && t > 0 ? Math.min(t, 999) : 1, confidence: lvl(x.confidence) };
      }),
      compare: lines(r.compare, 3, 300),
      watch: T(r.watch, 300),
    };
    return { ok: true, result, dropped: n.dropped };
  }
  if (part === 'b') {
    const tr = r.trajectory && typeof r.trajectory === 'object' ? r.trajectory : {};
    const trLines = (v) => lines(v, 3, 300);
    const ifC = trLines(tr.if_continue);
    const ifI = trLines(tr.if_improve);
    // رد فاضي (زي {}) مش جزء تاني: بيتعرض خام بدل ما التقرير يبان كامل
    if (![r.improvements, r.profile_notes, r.questions, tr.if_continue, tr.if_improve].some((x) => arr(x).length) && !T(r.tomorrow?.what, 120)) return { ok: false };
    const allEv = uniq([...evList(tr.evidence, ids), ...ifC.flatMap((x) => x.evidence), ...ifI.flatMap((x) => x.evidence)]);
    // التوقّع من سطور «توقّع» المحسوبة بس: من غير دليل، القوايم بتفضى
    const trEv = !forecastIds || allEv.some((id) => forecastIds.has(id)) ? allEv : [];
    if (!trEv.length && (ifC.length || ifI.length)) n.dropped += 1;
    const tm = r.tomorrow && typeof r.tomorrow === 'object' ? r.tomorrow : null;
    const at = tm ? T(tm.at, 10) : '';
    const tomorrow = tm && T(tm.what, 120)
      ? { what: T(tm.what, 120), amt: T(tm.amt, 40), at: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(at) ? at : '', where: T(tm.where, 60) }
      : null;
    const result = {
      improvements: cards(r.improvements, 3, [['target', 120], ['what', 200], ['minimum', 160], ['when', 80], ['where', 80], ['if_then', 240], ['fits_you', 240]], ids, n)
        .filter((c) => c.what),
      trajectory: trEv.length ? { if_continue: ifC.map((x) => x.text), if_improve: ifI.map((x) => x.text), evidence: trEv } : { if_continue: [], if_improve: [], evidence: [] },
      tomorrow,
      profile_notes: cards(r.profile_notes, 2, [['text', 200]], ids, n).filter((c) => c.text),
      questions: arr(r.questions).map((q) => T(q, 200)).filter(Boolean).slice(0, 3),
    };
    return { ok: true, result, dropped: n.dropped };
  }
  return { ok: false };
}

const VERDICT_WORD = { on_track: 'ماشي', mixed: 'متلخبط', off_track: 'بعيد', unknown: 'مش معروف' };
export const verdictWord = (v) => VERDICT_WORD[v] || VERDICT_WORD.unknown;

/** ملخص الجزء أ اللي بيتبعت مع «ب» (لحد LIMITS.recap حرف). لو «أ» رجع نص خام، أوله. */
export function recapOf(partA, max = LIMITS.recap) {
  const a = partA?.result;
  let s;
  if (!a) s = `رد الجزء أ (مش بالشكل المتوقع): ${String(partA?.raw || '').replace(/\s+/g, ' ')}`;
  else {
    const ev = (x) => (x.evidence?.length ? ` (${x.evidence.join('، ')})` : '');
    s = [
      `الخلاصة: ${a.headline}`,
      `الحكم: ${verdictWord(a.verdict)}`,
      ...(a.wins || []).map((x) => `نجح: ${x.title}${ev(x)}`),
      ...(a.misses || []).map((x) => `فشل: ${x.title}، والسبب المحتمل: ${x.cause}${ev(x)}`),
      ...(a.patterns || []).map((x) => `نمط: ${x.name}: ${x.chain} (${x.times} مرة)${ev(x)}`),
      a.watch ? `يراقب: ${a.watch}` : '',
    ].filter(Boolean).join('\n');
  }
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

// ---------- المستند والجزئين ----------

/** مستند تقرير جديد (list/jr…): النص اللي اتبعت بالظبط، والأجزاء فاضية لحد ما توصل. */
export function newReportData({ from, to, n, text, include = {}, omitted = [], compressed = [] }, now = Date.now()) {
  return {
    from, to, n, createdAt: now, promptVersion: PROMPT_VERSION, model: '',
    sent: { text, include, omitted, compressed }, parts: {}, actions: [], notes: {},
  };
}

/** حالة التقرير: 'risk'، أو 'needB' (الجزء التاني ناقص)، أو 'done'، أو 'empty'. */
export function reportStage(data) {
  const a = data?.parts?.a;
  if (!a) return 'empty';
  if (a.result?.safety === 'risk') return 'risk';
  return data.parts.b ? 'done' : 'needB';
}

/** الانتظار قبل الجزء ب: لحد ما حد الدقيقة يرجع كامل + ثانية ونص، أو دقيقة لو Groq ماقالش. */
export function waitMs(rate) {
  const r = Number(rate?.resetMs);
  return Number.isFinite(r) && rate?.resetMs != null ? Math.min(65000, Math.max(0, r) + 1500) : 60000;
}

function partOf(text, part, ids, r, now, forecastIds) {
  const v = validateRangePart(text, part, ids, forecastIds);
  return {
    ...(v.ok ? { result: v.result, dropped: v.dropped } : { raw: String(text || '').slice(0, 20000) }),
    at: now(), usage: r?.usage || null, format: r?.format || '', finish: r?.finish || '',
  };
}

const sleeper = (ms) => new Promise((res) => setTimeout(res, ms));

/**
 * بيكمّل التقرير من مكانه: «أ» لو ناقص، وبعدين «ب». كل جزء بيتحفظ أول ما يوصل (save).
 * send(body) بيكلّم دالة report، وsave(data) بيرجّع البيانات اللي اتحفظت.
 * onStage({ stage: 'a' | 'wait' | 'b', ms?, data? }) عشان الشاشة تتحدّث.
 * لو حصل غلط بيترمي ومعاه report = آخر بيانات اتحفظت (فـ«أ» مابيضيعش لو «ب» فشل).
 */
export async function runRangeReport({ data, send, save, sleep = sleeper, onStage = () => {}, now = Date.now }) {
  const digest = data.sent.text;
  const ids = evidenceIds(digest);
  const fc = forecastIdsOf(digest);
  let cur = data;
  let left = null;
  const fail = (e) => Object.assign(e instanceof Error ? e : new Error(String(e)), { report: cur, left: e?.detail?.left ?? left });
  // الرد الخام اللي الدالة رجّعته مع الغلط (JSON بايظ أو اتقص) بيتحفظ، لأنه اتخصم من الحد
  const rawPart = (e, part) => (['ai_json', 'ai_cut'].includes(e?.code) && e.detail?.text ? partOf(e.detail.text, part, ids, e.detail, now, fc) : null);
  const ask = async (body, part) => {
    try {
      return await send(body);
    } catch (e) {
      // كل محاولة بتتخصم، فمن غير باقي مفيش فايدة من الانتظار
      if (e?.code !== 'ai_busy' || e.detail?.left === 0) throw e;
      const ms = Math.min(65000, (Number(e.detail?.retryAfterMs) || 58500) + 1500);
      onStage({ stage: 'wait', ms, data: cur, part });
      await sleep(ms);
      return send(body);
    }
  };

  if (!cur.parts?.a) {
    onStage({ stage: 'a', data: cur });
    let r;
    try {
      r = await ask({ kind: 'range', part: 'a', digest }, 'a');
    } catch (e) {
      const raw = rawPart(e, 'a');
      if (!raw) throw fail(e);
      cur = await save({ ...cur, model: e.detail?.model || cur.model, parts: { ...cur.parts, a: raw } });
      left = e.detail?.left ?? null;
      return { data: cur, left };
    }
    left = r.left ?? null;
    cur = await save({ ...cur, model: r.model || cur.model, promptVersion: r.promptVersion || cur.promptVersion, parts: { ...cur.parts, a: partOf(r.text, 'a', ids, r, now, fc) } });
    if (reportStage(cur) !== 'needB') return { data: cur, left };
    const ms = waitMs(r.rate);
    onStage({ stage: 'wait', ms, data: cur, part: 'b' });
    await sleep(ms);
  }
  if (reportStage(cur) !== 'needB') return { data: cur, left };

  onStage({ stage: 'b', data: cur });
  let r;
  try {
    r = await ask({ kind: 'range', part: 'b', digest, recap: recapOf(cur.parts.a) }, 'b');
  } catch (e) {
    const raw = rawPart(e, 'b');
    if (!raw) throw fail(e);
    cur = await save({ ...cur, parts: { ...cur.parts, b: raw } });
    return { data: cur, left: e.detail?.left ?? left };
  }
  cur = await save({ ...cur, parts: { ...cur.parts, b: partOf(r.text, 'b', ids, r, now, fc) } });
  return { data: cur, left: r.left ?? left };
}

/** tokens التقرير كله (للسطر اللي تحت). */
export function reportUsage(data) {
  const u = ['a', 'b'].map((p) => data?.parts?.[p]?.usage).filter(Boolean);
  const s = (k) => u.reduce((x, y) => x + (Number(y[k]) || 0), 0);
  return u.length ? { prompt: s('prompt'), completion: s('completion'), cached: s('cached'), parts: u.length } : null;
}

/**
 * «آخر تقرير» للتقرير الجاي (lastSec في insight.js): قاله إيه، وإيه اللي اخترته منه.
 * actions: [{ text, action }] بنفس شكل decisionStatus، فالحالة بتتقري من الحاجة نفسها.
 */
export function lastReportOf(doc) {
  const d = doc?.data || doc;
  const a = d?.parts?.a?.result;
  if (!a || a.safety === 'risk') return null;
  const b = d.parts.b?.result;
  return {
    from: d.from, to: d.to, at: d.createdAt, headline: a.headline,
    said: (b?.improvements || []).map((x) => x.what).filter(Boolean).slice(0, 3),
    actions: (d.actions || []).slice(-5),
  };
}
