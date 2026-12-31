// insight.js — محرك الأدلة لـ«تقرير الفترة» (2026-12-18).
//
// التقرير بيتعمل لأي فترة تختارها (من يوم لـ يوم، لحد ٩٢ يوم). الأرقام كلها بتتحسب هنا في التطبيق
// بالدوال الموجودة والمتختبرة (logic.js وdirection.js وstate.js)، وبتتكتب «أدلة» متنمرة: [E1]، [E2]…
// والذكاء الاصطناعي لازم يشاور على دليل في كل جملة، والتطبيق بيشيل أي دليل مش في اللي اتبعت.
// يعني الموديل مابيحسبش: بيقرا الأرقام ويفسّرها.
//
// القواعد:
// - اللي مش متسجل بيتكتب «مش متسجل»، عمره ما يبقى «ماعملش». «لأ» بس هو اللي إنت قلته بنفسك.
// - رقم النوم المشكوك فيه بيفضل جنبه «مش متأكد».
// - الفترة اللي قبلها = نفس الطول، قبلها على طول. و«عادتك» = الـ ٩٠ يوم اللي قبل الفترة.
// - التوقّع («لو كمّلت كده») محسوب من النهارده الحقيقي، مش من آخر الفترة.
// - لو الحجم زاد، بيتشال قسم كامل من الأقل أهمية (وبعض الأقسام بتصغر الأول)، عمره ما يتقص سطر من نصه.
// - الأرقام إنجليزي زي باقي الملخص. والـ IDs بتتدّى بعد الشيل، فبتفضل ورا بعض من غير فراغات.
//
// دوال من غير شاشة ومن غير تخزين، عشان تتختبر لوحدها (tests/insight.test.js).

import {
  normalizeSettings, activeHabits, HABIT_NO, HABIT_NUMS, habitHasDetail, habitNumKey, missingStars, wakeVerdict, wakeStats, NP_WHEN,
  sleepTotal, sleepMinutes, sleepDoubt, SLEEP_QUAL, workTotal, expTotal, expByCat, incomeTotal, timeByCat, prayerSummary,
  periodsFor, decisionText, periodGoalDigestLines, minState, itemKind, itemStatus, dayKeyAt, decisionStatus, moneySummary, taskDay, plannedDone,
  STRESS_OPTS, addDays, keyOf, has, toEn, clip, hmEn, numOf, weekday, logged,
} from './logic.js';
import { projectsPace, drivers, windowStats, rulesNow, experimentOf, daysBetween, shortName, DONE_ON_FROM } from './direction.js';
import { weekStart } from './week.js';
import { dayMoments, kindLabel, resLabel, momentDigestLines, momentPeriod, statePatterns, dayEnergy, MOMENT_KINDS } from './state.js';

/** أطول فترة ينفع تتحلل مرة واحدة. */
export const MAX_RANGE_DAYS = 92;
/** «عادتك»: كام يوم قبل الفترة بنقارن بيهم. */
export const BASELINE_DAYS = 90;
/** حجم الأدلة الافتراضي بالحروف. js/report.js بيحسب الحقيقي من حجم «ملفي» وحد Groq. */
export const DEFAULT_EVIDENCE_CHARS = 6000;
/** حروف لكل token: رقم متحفّظ للعربي، وبيتظبط من usage بعد أول تقرير حقيقي. */
export const CHARS_PER_TOKEN = 2.6;

const r1 = (x) => Math.round(x * 10) / 10;
const sum = (a) => a.reduce((x, y) => x + y, 0);
const avg = (a) => (a.length ? sum(a) / a.length : null);
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
// كلام المستخدم جوه السطر: سطر واحد، وأرقامه إنجليزي زي الباقي (عشان «٢٥ دقيقة» و«25 دقيقة» مايبانوش حاجتين)،
// ومن غير [E#] مزيّف ممكن يلخبط الأدلة
const ID_RE = /\[\s*E\s*[\d٠-٩]+\s*\]/gi;
const txt = (s, n = 200) => clip(toEn(String(s ?? '')).replace(ID_RE, ''), n);
const oneLine = (s) => String(s ?? '').replace(ID_RE, '').replace(/\s+/g, ' ').trim();

// الكلام بالعدد (والأرقام إنجليزي): «يوم واحد»، «يومين»، «3 أيام»، «11 يوم»، «0 يوم»
const counted = (one, two, few, many) => (n) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`);
const nDays = counted('يوم واحد', 'يومين', 'أيام', 'يوم');
const nSteps = counted('خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة');
const nTimes = counted('مرة', 'مرتين', 'مرات', 'مرة');
const nMoments = counted('لحظة واحدة', 'لحظتين', 'لحظات', 'لحظة');
const md = (k) => k.slice(5); // 2026-12-15 ← 12-15
const monthDays = (k) => new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate();

// ---------- الفترة ----------

/** تاريخ سليم بشكل YYYY-MM-DD (ومش ٣١ فبراير مثلاً). */
export function isDayKey(k) {
  if (!KEY_RE.test(String(k || ''))) return false;
  return keyOf(new Date(`${k}T12:00:00`)) === k;
}

/** أيام الفترة كلها بالترتيب، من from لحد to. */
export function keysBetween(from, to) {
  const n = daysBetween(from, to) + 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) => addDays(from, i));
}

/** الفترة اللي قبلها: نفس الطول، وبتخلص اليوم اللي قبل from على طول. */
export function prevRange(from, to) {
  const n = daysBetween(from, to) + 1;
  return { from: addDays(from, -n), to: addDays(from, -1), n };
}

/** الاختصارات اللي بتظهر فوق خانتين «من» و«لـ». كلها بتخلص النهارده إلا «امبارح» و«الشهر اللي فات». */
export function rangePresets(today) {
  const monthStart = `${today.slice(0, 8)}01`;
  const lastEnd = addDays(monthStart, -1);
  const last = (n) => ({ from: addDays(today, 1 - n), to: today });
  return [
    { id: 'today', label: 'النهارده', from: today, to: today },
    { id: 'yesterday', label: 'امبارح', from: addDays(today, -1), to: addDays(today, -1) },
    { id: 'last3', label: 'آخر ٣ أيام', ...last(3) },
    { id: 'last7', label: 'آخر ٧ أيام', ...last(7) },
    { id: 'last14', label: 'آخر ١٤ يوم', ...last(14) },
    { id: 'month', label: 'الشهر ده', from: monthStart, to: today },
    { id: 'lastMonth', label: 'الشهر اللي فات', from: `${lastEnd.slice(0, 8)}01`, to: lastEnd },
  ].map((p) => ({ ...p, n: daysBetween(p.from, p.to) + 1 }));
}

/** أول يوم فيه أي تسجيل، أو '' لو مفيش. */
export function firstLogged(days) {
  return (days || []).filter((d) => logged(d.data)).map((d) => d.key).sort()[0] || '';
}

/** كام يوم في الفترة فيه أي تسجيل. */
export function countLogged(days, from, to) {
  return (days || []).filter((d) => d.key >= from && d.key <= to && logged(d.data)).length;
}

/**
 * الفترة تنفع تتحلل؟ { ok: true, from, to, n, clamped } أو { ok: false, error }.
 * لو البداية قبل أول يوم متسجل بتتقدّم لحد أوله (clamped)، عشان «الشهر ده» يشتغل حتى لو بدأت التسجيل في نصه.
 * error: 'format' تاريخ مش مفهوم، 'order' البداية بعد النهاية، 'future' بعد النهارده،
 * 'before' الفترة كلها قبل أول يوم متسجل، 'long' أطول من max يوم.
 */
export function validRange(from, to, { today = '', firstDay = '', max = MAX_RANGE_DAYS } = {}) {
  if (!isDayKey(from) || !isDayKey(to)) return { ok: false, error: 'format' };
  if (from > to) return { ok: false, error: 'order' };
  if (today && to > today) return { ok: false, error: 'future' };
  if (firstDay && to < firstDay) return { ok: false, error: 'before' };
  const f = firstDay && from < firstDay ? firstDay : from;
  const n = daysBetween(f, to) + 1;
  if (n > max) return { ok: false, error: 'long', n };
  return { ok: true, from: f, to, n, clamped: f !== from };
}

/** تقدير الـ tokens من عدد الحروف. */
export function estTokens(text, cpt = CHARS_PER_TOKEN) {
  return Math.ceil(String(text ?? '').length / (cpt > 0 ? cpt : CHARS_PER_TOKEN));
}

// ---------- الأقسام ----------
// كل قسم: { id, title, lines, drop, alt }. السطر نص (ليه [E#])، أو { head, day } عنوان صغير من غير رقم.
// drop: ترتيب الشيل لو الحجم زاد (الأكبر بيتشال الأول)، وnull = عمره ما يتشال.
// alt: نسخة أصغر بتتجرّب قبل ما القسم يتشال كله ({ title, lines }).

// الفترة القصيرة (لحد ٣ أيام): اليوم بيومه بالتفصيل هو الأساس، فبيتشال آخر حاجة.
// squeeze: إمتى القسم يصغر لنسخته المختصرة (alt). في الفترة القصيرة بيصغر بدري، قبل ما اللي بعده يتشال خالص
const DROP_MULTI = { money: 16, journal: 15, days: 14, notes: 13, links: 12, baseline: 11, moments: 10, experiment: 9, last: 8, tomorrow: 7, habits: 6, wake: 5, drivers: 4 };
const DROP_SHORT = { money: 16, journal: 15, baseline: 13, moments: 12, experiment: 11, last: 10, tomorrow: 8, wake: 7, drivers: 6, days: 5 };
const SQUEEZE_MULTI = { days: 14 };
const SQUEEZE_SHORT = { days: 10.5 };

const prayCount = (d) => (has(d.prayers) ? prayerSummary(d).count : +d.salah || 0);
const wakeWord = (v) => (v.state === 'on' ? 'في معاده' : `${v.state === 'late' ? 'بعد معاده' : 'قبل معاده'} بـ ${Math.abs(v.diff)} دقيقة`);
const prioOf = (c, k) => plannedDone(c.get(addDays(k, -1)), c.get(k));
const doneMark = (c, k) => ({ done: 'اتعلّم إنها اتعملت', other: `بدّلها في يومها وخلّص «${txt(c.get(k).ln?.t, 80)}»` }[prioOf(c, k)]
  || (k === c.today ? 'لسه (النهارده)' : 'ماتعلّمش إنها اتعملت'));
/** محدد: مربوط بخطوة في مشروع، أو معروف هيبدأ إمتى، أو الخانات القديمة (قد إيه وإمتى وفين) كلها مكتوبة. */
const specific = (d) => has(d.npSid) || !!NP_WHEN[d.npWhen] || (has(d.npAmt) && has(d.npAt) && has(d.npWhere));
const topN = (list, n) => {
  const m = new Map();
  for (const x of list) m.set(x, (m.get(x) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
};

function rangeSec(c) {
  const { from, to, n, keys } = c;
  const L = [`الفترة: من ${from} (${weekday(from)}) لـ ${to} (${weekday(to)})، ${nDays(n)}. النهارده ${c.today}.`];
  const done = keys.filter((k) => logged(c.get(k)));
  const empty = keys.filter((k) => !logged(c.get(k)));
  L.push(`اتسجل فيها ${done.length} من ${nDays(n)}${empty.length ? `، ومفيش أي تسجيل في ${empty.length <= 7 ? empty.map(md).join('، ') : nDays(empty.length)}` : ''}.`);
  L.push(`الفترة اللي قبلها (للمقارنة، نفس الطول): من ${c.prevFrom} لـ ${c.prevTo}، اتسجل فيها ${c.prevLogged} من ${nDays(n)}.`);
  const miss = topN(done.flatMap((k) => missingStars(c.get(k), c.cfg).map((s) => s.t)), 6);
  if (miss.length) L.push(`أكتر حاجات ماتسجلتش في الأيام اللي فيها تسجيل: ${miss.map(([t, k]) => `${t} (${k} من ${done.length})`).join('، ')}.`);
  if (to === c.today) L.push('آخر يوم في الفترة هو النهارده ولسه ماخلصش، فالناقص فيه ممكن يكون لسه جاي.');
  if (from < DONE_ON_FROM) L.push(`خطوات المشاريع ليها تاريخ من ${DONE_ON_FROM} بس، فاللي قبله مش معروف اتعمل إمتى.`);
  return { id: 'range', title: 'الفترة والتسجيل', lines: L };
}

function targetsSec(c) {
  const g = c.cfg;
  const L = [`النوم: ${g.sleepTarget} لـ ${g.sleepMax} ساعة في اليوم كله (الليل والنوم التاني)${g.sleepBed ? `، ميعاد النوم ${g.sleepBed}` : ''}${g.sleepWake ? `، والصحيان ${g.sleepWake} (نص ساعة قبله أو بعده = في المعاد)` : ''}.`];
  L.push(`الشغل ${g.workTarget} ساعة، منها تركيز عميق ${g.deepTarget} ساعة، و${c.phoneName} بحد أقصى ${g.screenLimit} ساعة.`);
  if (c.hs.length) L.push(`العادات المفعّلة (${c.hs.length}): ${c.hs.map((h) => txt(h.n, 30)).join('، ')}.`);
  return { id: 'targets', title: 'المطلوب منك كل يوم', lines: L };
}

function stateTxt(p) {
  if (p.state === 'ok') return 'الحالة: في معاده.';
  if (p.state === 'done') return 'الحالة: خلص.';
  if (p.state === 'stopped') return 'الحالة: واقف (ولا خطوة بالسرعة الأخيرة).';
  if (p.state === 'late') return p.kind === 'steps' ? `الحالة: متأخر ${nSteps(p.gap)} عن المفروض النهارده (${p.expected}).` : `الحالة: ورا المفروض النهارده (${p.expected}).`;
  return 'الحالة: مش معروفة.';
}

/** «لو كمّلت كده»: ٣ سرعات، وكل التواريخ من النهارده الحقيقي. */
function forecastLine(p, c) {
  const left = p.total - p.cur;
  const name = txt(p.short, 40);
  if (left <= 0) return `توقّع «${name}»: خلص.`;
  const vsDue = (eta) => (p.due && eta ? (eta > p.due ? ` (بعد المعاد بـ ${nDays(daysBetween(p.due, eta))})` : ' (في المعاد أو قبله)') : '');
  const parts = [];
  if (!c.dated) parts.push('بسرعة الفترة دي: مش معروف (الفترة قبل ما الخطوات يبقى ليها تاريخ)');
  else if (!p.added) parts.push('بسرعة الفترة دي (ولا خطوة): مش هيخلص');
  else {
    const eta = addDays(c.today, Math.ceil(left / (p.added / c.dated)));
    parts.push(`بسرعة الفترة دي (${nSteps(p.added)} في ${nDays(c.dated)}) يخلص ${eta}${vsDue(eta)}`);
  }
  const why = p.rateWhy === 'recent' ? `آخر ${p.winDays} يوم` : 'من أول المشروع';
  parts.push(p.eta ? `بسرعة ${why} (${p.rate} في الأسبوع) يخلص ${p.eta}${vsDue(p.eta)}` : `بسرعة ${why}: واقف`);
  if (p.oneEta) parts.push(`بخطوة كل يوم من النهارده يخلص ${p.oneEta}${vsDue(p.oneEta)}`);
  const due = p.due ? `المعاد ${p.due}${p.dueWhy === 'daily' ? ' (لو خطوة كل يوم من أوله)' : ''}` : 'مالوش معاد';
  const per = p.afterPeriod && p.periodEnd ? `، والتوقّع بالسرعة الأخيرة بعد آخر الفترة الحالية (${p.periodEnd})` : '';
  return `توقّع «${name}» (فاضل ${nSteps(left)}، محسوب من النهارده): ${parts.join('؛ ')}. ${due}${per}.`;
}

const moneyGoal = (g) => g?.m === 'metric' && ['income', 'exp_cap'].includes(g.src?.kind);

function projectsSec(c) {
  const L = [];
  const cmp = c.prevKeys[0] >= DONE_ON_FROM;
  // «الفلوس» مقفولة: مشاريع وتحدّيات الفلوس كمان مابتتبعتش
  const ps = c.inc.money ? c.ps : c.ps.filter((p) => !moneyGoal(c.goals.find((g) => String(g.id) === String(p.id))));
  const periods = c.inc.money ? c.periods : c.periods.filter((p) => !['spend', 'income'].includes(p.goal?.source));
  if (!ps.length) L.push('مفيش مشروع شغّال دلوقتي.');
  for (const p of ps) {
    const head = `${txt(p.t, 80)}${p.goal ? ` (هدفه: ${txt(p.goal, 60)})` : ''}`;
    if (p.kind === 'num') {
      L.push(`${head}: وصل ${p.cur} من ${p.total}${p.unit ? ` ${txt(p.unit, 20)}` : ''} لحد النهارده. ${stateTxt(p)}`);
      continue;
    }
    if (!p.total) {
      L.push(`${head}: مالوش خطوات لسه.`);
      continue;
    }
    const on = c.keys.filter((k, i) => k >= DONE_ON_FROM && (p.perDay?.[i] || p.minOn?.[i])).length;
    const parts = [
      `وصل ${p.cur} من ${p.total} خطوة (لحد النهارده)`,
      c.dated ? `في الفترة ضاف ${nSteps(p.added)}${cmp ? ` (والفترة اللي قبلها ${p.addedPrev})` : ''}، واتعمل فيه حاجة (خطوة أو الحد الأدنى) في ${on} من ${nDays(c.dated)}` : '',
      !p.added && p.lastStep ? `آخر خطوة ${p.lastStep}` : '',
      p.next ? `الخطوة الجاية: «${txt(p.next, 80)}»` : '',
    ].filter(Boolean);
    L.push(`${head}: ${parts.join('، ')}. ${stateTxt(p)}`);
    L.push(forecastLine(p, c));
  }
  const per = periodGoalDigestLines(periods, { days: c.days, metrics: c.metrics, goals: c.goals, tasks: c.tasks, today: c.today, settings: c.cfg });
  L.push(...per.map((l) => txt(toEn(l), 300)));
  return { id: 'projects', title: 'المشاريع الشغّالة', lines: L };
}

const STATE_WORD = { ok: 'في المطلوب', attn: 'أقل من المطلوب', over: 'فوق الحد' };
function driversSec(c) {
  const L = [];
  const none = [];
  const doubt = c.keys.filter((k) => sleepDoubt(c.get(k)));
  const prevDoubt = c.prevKeys.filter((k) => sleepDoubt(c.get(k)));
  for (const r of c.rows) {
    if (r.v == null) {
      none.push(r.name);
      continue;
    }
    const val = r.unit === 'h' ? `${r.v} ساعة في اليوم` : `${r.v} من ${r.id === 'habits' ? r.of : 5} في اليوم`;
    const tgt = { sleep: `المطلوب ${r.target} لـ ${r.max}`, phone: `الحد ${r.target}`, work: `المطلوب ${r.target}`, learn: r.target != null ? `المطلوب ${r.target}` : '' }[r.id];
    let st = r.id === 'phone' && r.state === 'ok' ? 'تحت الحد' : STATE_WORD[r.state] || '';
    if (r.id === 'sleep' && r.state === 'over') st = 'أكتر من الحد';
    const tr = { better: 'أحسن من', worse: 'أسوأ من', same: 'زي' }[r.trend];
    const trend = !tr ? 'مفيش أرقام للفترة اللي قبلها'
      : r.id === 'sleep' && prevDoubt.length ? `الفترة اللي قبلها ${r.prev}، بس فيها ${nDays(prevDoubt.length)} رقم النوم فيهم مش متأكد، فماينفعش تتقارن`
        : `${tr} الفترة اللي قبلها (${r.prev})`;
    const dbt = r.id === 'sleep' && doubt.length ? `. فيه ${nDays(doubt.length)} رقم النوم فيهم مش متأكد (${doubt.map((k) => `${md(k)}: ${toEn(sleepDoubt(c.get(k)))}`).join('، ')})، فالمتوسط ده مش متأكد` : '';
    L.push(`${r.name}: ${val}${tgt ? ` (${tgt})` : ''}، متوسط ${nDays(r.days)} متسجل — ${[st, trend].filter(Boolean).join('، ')}${dbt}.`);
  }
  if (none.length) L.push(`مش متسجل في الفترة: ${none.join('، ')}.`);
  L.push(`${c.phoneName} والشغل والتعلم محسوبين من الأيام اللي فيها 4 ساعات أو أكتر متسجلة في «الوقت» غير النوم بس، عشان اليوم الناقص مايتحسبش صفر.`);
  return { id: 'drivers', title: 'اللي بيحرّك يومك (متوسط الفترة قدام المطلوب وقدام اللي قبلها)', lines: L };
}

function wakeSec(c) {
  const t = c.cfg.sleepWake;
  if (!t) return null;
  const st = wakeStats(c.days, c.keys, t);
  const pv = wakeStats(c.days, c.prevKeys, t);
  const vs = c.keys.map((k) => [k, wakeVerdict(c.get(k).wake, t)]).filter(([, v]) => v);
  const L = [`صحي في معاده (${t}، نص ساعة قبله أو بعده) ${st.on} من ${nDays(st.of)} متسجل${st.none ? `، والصحيان مش متسجل في ${st.none} من ${nDays(c.n)}` : ''}.`];
  if (vs.length >= 2) {
    const a = Math.round(avg(vs.map(([, v]) => v.diff)));
    L.push(a === 0 ? 'في المتوسط صحي في معاده بالظبط.' : `في المتوسط صحي ${a > 0 ? 'بعد' : 'قبل'} معاده بـ ${Math.abs(a)} دقيقة.`);
  }
  if (!c.short && c.n <= 14 && vs.length) L.push(`يوم بيوم: ${vs.map(([k, v]) => `${md(k)} ${wakeWord(v)}`).join('، ')}.`);
  L.push(pv.of ? `الفترة اللي قبلها: صحي في معاده ${pv.on} من ${nDays(pv.of)} متسجل.` : 'الفترة اللي قبلها: الصحيان مش متسجل.');
  return { id: 'wake', title: 'الصحيان', lines: L };
}

function metricVal(m, v) {
  if (m.t === 'tri') return ['لسه', 'جزئي', 'تم'][+v || 0] || '';
  if (m.t === 'count' || m.t === 'num') return `${toEn(v)}${m.u ? ` ${txt(m.u, 15)}` : ''}`;
  return txt(toEn(v), 60);
}

function metricsLine(c) {
  const out = [];
  for (const m of c.metrics || []) {
    const vs = c.keys.map((k) => c.get(k).m?.[m.id]).filter((v) => has(v));
    if (!vs.length) continue;
    const name = txt(m.n, 30);
    if (m.t === 'tri') out.push(`${name}: تم ${vs.filter((v) => +v === 2).length}، جزئي ${vs.filter((v) => +v === 1).length}`);
    else if (m.t === 'count' || m.t === 'num') {
      const ns = vs.map(numOf).filter((x) => x != null);
      if (ns.length) out.push(`${name}: مجموع ${r1(sum(ns))}، متوسط ${r1(avg(ns))}${m.u ? ` ${txt(m.u, 15)}` : ''} في ${nDays(ns.length)}`);
    } else out.push(`${name}: اتسجل ${nDays(vs.length)}`);
  }
  return out.length ? `مقاييسي: ${out.join('؛ ')}.` : '';
}

function habitsSec(c) {
  // في الفترة القصيرة العادات جوه اليوم بيومه، فقسمها لوحده تكرار
  if (c.short || !c.hs.length) return null;
  const L = [];
  const never = [];
  for (const h of c.hs) {
    const vals = c.keys.map((k) => +c.get(k)[h.k] || 0);
    const done = vals.filter((v) => v === 2).length;
    const part = vals.filter((v) => v === 1).length;
    const no = vals.filter((v) => v === HABIT_NO).length;
    const un = c.n - done - part - no;
    if (un === c.n) never.push(txt(h.n, 30));
    else L.push(`${txt(h.n, 40)}: تم ${done}، جزئي ${part}، قال «لأ» ${no}، مش متسجل ${un} (من ${nDays(c.n)}).`);
  }
  if (never.length) L.push(`ماتسجلتش ولا مرة في الفترة: ${never.join('، ')}.`);
  const nums = c.hs.filter(habitHasDetail).map((h) => {
    const key = habitNumKey(h);
    const vs = c.keys.map((k) => numOf(c.get(k)[key])).filter((v) => v != null);
    if (!vs.length) return '';
    const unit = h.workout ? 'دقيقة' : h.numU || HABIT_NUMS.find(([k]) => k === key)?.[2] || '';
    return `${txt(h.n, 30)} ${r1(sum(vs))}${unit ? ` ${txt(unit, 15)}` : ''} في ${nDays(vs.length)}`;
  }).filter(Boolean);
  if (nums.length) L.push(`أرقام العادات (مجموع الفترة): ${nums.join('، ')}.`);
  const ms = metricsLine(c);
  if (ms) L.push(ms);
  return { id: 'habits', title: 'العادات (لكل عادة)', lines: L };
}

function tomorrowSec(c) {
  const L = [];
  const list = [];
  let set = 0;
  let spec = 0;
  let done = 0;
  for (const k of c.keys) {
    const src = c.get(addDays(k, -1));
    if (!has(src.nextp)) continue;
    set += 1;
    if (specific(src)) spec += 1;
    if (prioOf(c, k) === 'done') done += 1;
    list.push(`${md(k)}: «${txt(toEn(decisionText(src)), 120)}» ← ${doneMark(c, k)}`);
  }
  L.push(set
    ? `أولوية اليوم (بتتكتب في اليوم اللي قبله): اتكتبت لـ ${set} من ${nDays(c.n)}، منهم ${spec} محددين (خطوة في مشروع، أو معروف هتبدأ إمتى)، واتعلّم إنها اتعملت في ${done} من ${set}.`
    : 'أولوية اليوم: ماتكتبتش لأي يوم في الفترة.');
  if (!c.short && c.n <= 14) L.push(...list);
  const rescue = c.keys.filter((k) => c.get(k).rescue);
  if (rescue.length) L.push(`داس «اليوم باظ؟» (اليوم اتقفل على الحد الأدنى والصلاة وميعاد النوم) في ${nDays(rescue.length)}: ${rescue.map(md).join('، ')}.`);
  const ds = c.cfg.dayStart;
  const doneT = c.tasks.filter((t) => t.done && c.inRange(taskDay(t, ds)));
  const dueOpen = c.tasks.filter((t) => !t.done && t.due && c.inRange(t.due));
  const lateNow = c.tasks.filter((t) => !t.done && t.due && t.due < c.today);
  if (doneT.length || dueOpen.length || lateNow.length) {
    const names = doneT.slice(-5).map((t) => txt(t.t, 50)).join('، ');
    L.push(`المهام: خلّص ${doneT.length} في الفترة${names ? ` (${names})` : ''}، ولسه مفتوح ${dueOpen.length} كان معادهم في الفترة، و${lateNow.length} متأخرين دلوقتي.`);
  }
  return { id: 'tomorrow', title: 'أولوية اليوم والمهام', lines: L };
}

function experimentSec(c) {
  const L = [];
  const weeks = [...new Set(c.keys.map(weekStart))];
  const by = [];
  for (const ws of weeks) {
    const end = addDays(ws, 6);
    const rn = rulesNow(c.days, end < c.today ? end : c.today);
    const ex = experimentOf(rn);
    if (!ex) continue;
    const cnt = (r) => {
      const cells = r.cells.map((x, i) => [rn.keys[i], x]).filter(([k, x]) => c.inRange(k) && x !== 'future');
      return [cells.filter(([, x]) => x === 'done').length, cells.filter(([, x]) => x === 'no').length, cells.filter(([, x]) => !x).length];
    };
    const [a, b, n] = cnt(ex);
    const W = [];
    by.push(W);
    W.push(`أسبوع ${ws}: التجربة «${txt(ex.t, 100)}»${rn.inherited ? ' (مكمّلة من أسبوع قبله)' : ''} — نجحت ${a}، ما نفعتش ${b}، من غير تسجيل ${n} (في أيام الفترة)${ex.change ? '. وما نفعتش 3 مرات في الأسبوع من غير ولا نجاح' : ''}.`);
    for (const r of ex.extra || []) {
      const [x, y, z] = cnt(r);
      W.push(`أسبوع ${ws}: قاعدة تانية «${txt(r.t, 80)}» — نجحت ${x}، ما نفعتش ${y}، من غير تسجيل ${z}.`);
    }
  }
  if (by.length > 6) L.push(`فيه تجربة أو قواعد في ${by.length} أسابيع من الفترة، ودي آخر 6 منهم:`);
  L.push(...by.slice(-6).flat());
  if (!L.length) L.push('مفيش تجربة أسبوع ولا قواعد في الفترة.');
  return { id: 'experiment', title: 'تجربة الأسبوع', lines: L };
}

function momentsSec(c) {
  if (!c.inc.moments) return null;
  const L = [];
  if (!c.short) {
    const all = c.keys.flatMap((k) => dayMoments(c.get(k)).map((m) => ({ ...m, key: k })));
    if (!all.length) L.push('مفيش لحظات «حالتي» متسجلة في الفترة.');
    else {
      const by = (k) => all.filter((m) => m.k === k);
      L.push(`اتسجل ${nMoments(all.length)} في ${nDays(new Set(all.map((m) => m.key)).size)}: ${MOMENT_KINDS.map(([k, l]) => `${l} ${by(k).length}`).join('، ')}.`);
      for (const [k, l] of MOMENT_KINDS) {
        const ms = by(k);
        if (!ms.length) continue;
        const why = topN(ms.flatMap((m) => m.why || []).map((w) => txt(w, 30)), 4);
        const when = topN(ms.map((m) => momentPeriod(m, c.cfg.dayStart)).filter((i) => i >= 0).map((i) => c.pers[i][1]), 2);
        L.push(`«${l}»: ${why.length ? `أسبابها ${why.map(([w, n]) => `${w} ${n}`).join('، ')}` : 'من غير أسباب'}${when.length ? `، وأكتر وقت ${when.map(([p, n]) => `${p} ${n}`).join('، ')}` : ''}.`);
      }
      const res = (r) => all.filter((m) => m.res === r).length;
      L.push(`بعد اللحظة: ${resLabel('better')} ${res('better')}، ${resLabel('same')} ${res('same')}، ${resLabel('worse')} ${res('worse')}، من غير رد ${all.filter((m) => !m.res).length}.`);
      const dos = new Map();
      for (const m of all.filter((x) => has(x.do))) {
        const d = txt(m.do, 40);
        const s = dos.get(d) || { n: 0, better: 0 };
        s.n += 1;
        if (m.res === 'better') s.better += 1;
        dos.set(d, s);
      }
      const top = [...dos].sort((a, b) => b[1].n - a[1].n).slice(0, 3);
      if (top.length) L.push(`اللي قال هيعمله وقتها: ${top.map(([d, s]) => `«${d}» بقى أحسن ${s.better} من ${nTimes(s.n)}`).join('، ')}.`);
    }
  }
  const pat = statePatterns(c.days, { today: c.to, settings: c.cfg }).lines;
  if (pat.length) {
    L.push({ head: `أنماط محسوبة من آخر 4 أسابيع لحد ${c.to}` });
    for (const p of pat) L.push(`${txt(toEn(p.lead), 120)}: ${txt(toEn(p.text), 200)}.`);
  }
  return L.some((l) => typeof l === 'string') ? { id: 'moments', title: 'حالتي (اللحظات وأسبابها)', lines: L } : null;
}

function baselineSec(c) {
  const bTo = addDays(c.from, -1);
  const bFrom = addDays(c.from, -BASELINE_DAYS);
  const bKeys = keysBetween(bFrom, bTo);
  const k = bKeys.filter((x) => logged(c.get(x))).length;
  const title = `عادتك (الـ ${BASELINE_DAYS} يوم اللي قبل الفترة)`;
  if (k < 7) return { id: 'baseline', title, lines: [`مفيش بيانات كفاية لعادتك: اتسجل ${nDays(k)} بس في الـ ${BASELINE_DAYS} يوم اللي قبل الفترة.`] };
  const ws = windowStats(c.days, bKeys, c.cfg);
  const parts = [['sleep', 'نوم', ' ساعة'], ['phone', c.phoneName, ' ساعة'], ['work', 'شغل', ' ساعة'], ['learn', 'تعلم', ' ساعة'],
    ['habits', 'عادات', ` من ${ws.habitsTotal}`], ['prayers', 'صلوات', ' من 5']];
  const known = parts.filter(([id]) => ws[id].v != null).map(([id, name, unit]) => `${name} ${ws[id].v}${unit} (${nDays(ws[id].n)})`);
  const miss = parts.filter(([id]) => ws[id].v == null).map(([, name]) => name);
  const L = [`من ${bFrom} لـ ${bTo} (اتسجل منهم ${k}): ${known.length ? `${known.join('، ')} في اليوم` : 'مفيش أرقام'}${miss.length ? `، ومش متسجل: ${miss.join('، ')}` : ''}.`];
  if (c.cfg.sleepWake) {
    const w = wakeStats(c.days, bKeys, c.cfg.sleepWake);
    if (w.of) L.push(`صحي في معاده في نفس المدة ${w.on} من ${nDays(w.of)} متسجل.`);
  }
  const datedB = bKeys.filter((x) => x >= DONE_ON_FROM).length;
  if (datedB >= 7) {
    const bp = projectsPace(c.goals, c.tasks, c.today, c.periods, { keys: bKeys, days: c.days, metrics: c.metrics, settings: c.cfg })
      .filter((p) => p.kind === 'steps' && p.total);
    if (bp.length) L.push(`خطوات المشاريع في آخر ${nDays(datedB)} منها (اللي ليهم تاريخ): ${bp.map((p) => `${txt(p.short, 40)} ${p.added} (${r1((p.added / datedB) * 7)} في الأسبوع)`).join('، ')}.`);
  }
  return { id: 'baseline', title, lines: L };
}

const WHERE = { tomorrow: 'سطر بكرة', task: 'مهمة', step: 'خطوة في مشروع', experiment: 'تجربة أسبوع' };
const STATUS = { done: 'اتسجّل إنها اتعملت', open: 'لسه مفتوحة', failed: 'اتسجّل إنها ما نفعتش 3 مرات أو أكتر', unknown: 'مش معروف حصل فيها إيه' };
/**
 * آخر تقرير: lastReport = { from, to, at, headline, said: [نص]، actions: [{ text, action }] }
 * وaction بنفس شكل decisionStatus في logic.js، فالحالة بتتقري من الحاجة نفسها (مهمة، خطوة، أولوية، تجربة).
 */
function lastSec(c) {
  const r = c.lastReport;
  if (!c.inc.lastReport || !r) return null;
  const at = r.at ? dayKeyAt(r.at, c.cfg.dayStart) : '';
  const L = [`آخر تقرير${at ? ` (اتعمل ${at})` : ''}${r.from && r.to ? ` كان عن ${r.from} لـ ${r.to}` : ''}${r.headline ? `: «${txt(r.headline, 160)}»` : ''}.`];
  for (const s of (r.said || []).slice(0, 5)) L.push(`اقترح: «${txt(s, 160)}».`);
  for (const a of (r.actions || []).slice(0, 5)) {
    const st = a?.action ? decisionStatus(a.action, { days: c.days, tasks: c.tasks, goals: c.goals, today: c.today }) : null;
    const where = WHERE[a?.action?.kind];
    L.push(`اخترت منه «${txt(a?.text, 120)}»${where ? ` (${where})` : ''} ← ${STATUS[st] || STATUS.unknown}.`);
  }
  return { id: 'last', title: 'آخر تقرير وحصل فيه إيه', lines: L };
}

function linksSec(c) {
  if (c.short || c.n < 6) return null;
  const g = c.cfg;
  const S = Object.fromEntries(c.rows.map((r) => [r.id, r.series]));
  const idx = c.keys.map((_, i) => i);
  const day = (i) => c.get(c.keys[i]);
  const metric = {
    work: ['شغل', S.work, ' ساعة'],
    learn: ['تعلم', S.learn, ' ساعة'],
    energy: ['طاقة', idx.map((i) => dayEnergy(day(i), c.pers)), ' من 5'],
    mood: ['مزاج', idx.map((i) => { const v = numOf(day(i).mood); return v >= 1 && v <= 5 ? v : null; }), ' من 5'],
    steps: ['خطوات', c.stepsOn, ''],
  };
  const L = [];
  const line = (la, A, lb, B, ms) => {
    if (A.length < 3 || B.length < 3) return;
    const parts = ms.map((m) => {
      const [name, s, u] = metric[m];
      const a = A.map((i) => s[i]).filter((v) => v != null);
      const b = B.map((i) => s[i]).filter((v) => v != null);
      return a.length >= 3 && b.length >= 3 ? `${name} ${r1(avg(a))}${u} قدام ${r1(avg(b))}${u}` : '';
    }).filter(Boolean);
    if (parts.length) L.push(`${la} (${nDays(A.length)}) قدام ${lb} (${nDays(B.length)}): ${parts.join('، ')}. ارتباط مش سبب.`);
  };
  const sl = idx.filter((i) => S.sleep[i] != null && !sleepDoubt(day(i)));
  // ربع ساعة سماح، ومكتوبة: «٧:١٥ أو أكتر»، مش «٧:٣٠»
  line(`الأيام اللي نام فيها ${hmEn((g.sleepTarget - 0.25) * 60)} ساعة أو أكتر`, sl.filter((i) => S.sleep[i] >= g.sleepTarget - 0.25),
    'الأيام اللي نام فيها أقل', sl.filter((i) => S.sleep[i] < g.sleepTarget - 0.25), ['work', 'energy', 'mood']);
  if (g.sleepWake) {
    const wv = idx.map((i) => wakeVerdict(day(i).wake, g.sleepWake));
    line('أيام الصحيان في المعاد أو قبله', idx.filter((i) => wv[i] && wv[i].state !== 'late'),
      'أيام الصحيان متأخر', idx.filter((i) => wv[i]?.state === 'late'), ['steps', 'work']);
  }
  const ph = idx.filter((i) => S.phone[i] != null);
  line(`أيام ${c.phoneName} تحت الحد (${g.screenLimit} ساعة)`, ph.filter((i) => S.phone[i] <= g.screenLimit),
    `أيام ${c.phoneName} فوق الحد`, ph.filter((i) => S.phone[i] > g.screenLimit), ['work', 'learn']);
  if (c.inc.moments) {
    const lg = idx.filter((i) => logged(day(i)));
    const dist = lg.filter((i) => dayMoments(day(i)).some((m) => m.k === 'dist'));
    line('أيام فيها لحظة «مشتت»', dist, 'أيام متسجلة من غيرها', lg.filter((i) => !dist.includes(i)), ['work', 'steps']);
  }
  if (!L.length) L.push('مفيش أيام كفاية لمقارنات (محتاج 3 أيام على الأقل في كل ناحية).');
  return { id: 'links', title: 'ملاحظات من الأرقام (ارتباط مش سبب)', lines: L };
}

function notesSec(c) {
  if (c.short) return null;
  const posts = c.keys.filter((k) => has(c.get(k).post)).map((k) => {
    const d = c.get(k);
    return `${md(k)}: أجّل «${txt(d.post, 80)}»${has(d.postw) ? `، وليه: «${txt(d.postw, 80)}»` : ''}.`;
  });
  const decs = c.keys.filter((k) => has(c.get(k).dec)).map((k) => `${md(k)}: قرار «${txt(c.get(k).dec, 80)}»${decHow(c.get(k))}.`);
  const L = [];
  if (posts.length > 10) L.push(`أجّل حاجة في ${nDays(posts.length)}، ودي آخر 10:`);
  L.push(...posts.slice(-10));
  if (decs.length > 6) L.push(`أخد قرار في ${nDays(decs.length)}، ودي آخر 6:`);
  L.push(...decs.slice(-6));
  return L.length ? { id: 'notes', title: 'التأجيل والقرارات', lines: L } : null;
}

function decHow(d) {
  const how = [{ fast: 'بسرعة', slow: 'بعد تفكير' }[d.decs], { full: 'بمعلومات كاملة', part: 'بمعلومات ناقصة' }[d.deci]].filter(Boolean);
  return how.length ? ` (${how.join('، ')})` : '';
}

/** سطر مختصر لليوم (لفترة من ٤ لـ ٣١ يوم، وبديل التفصيل لو الحجم زاد). */
function dayRow(c, k, i) {
  const d = c.get(k);
  if (!logged(d)) return `${k} (${weekday(k)}): مفيش تسجيل.`;
  const p = [];
  const sm = sleepTotal(d);
  if (sm != null) p.push(`نوم ${hmEn(sm)}${sleepDoubt(d) ? ' (مش متأكد)' : ''}`);
  const wv = c.cfg.sleepWake ? wakeVerdict(d.wake, c.cfg.sleepWake) : null;
  if (wv) p.push(`صحي ${toEn(d.wake)} (${wakeWord(wv)})`);
  if (has(d.mood)) p.push(`مزاج ${toEn(d.mood)}/5`);
  const e = dayEnergy(d, c.pers);
  if (e != null) p.push(`طاقة ${r1(e)}/5`);
  if (c.hs.some((h) => has(d[h.k]))) {
    const no = c.hs.filter((h) => +d[h.k] === HABIT_NO).length;
    p.push(`عادات ${c.hs.filter((h) => +d[h.k] === 2).length}/${c.hs.length}${no ? ` و«لأ» ${no}` : ''}`);
  }
  if (has(d.prayers) || has(d.salah)) p.push(`صلوات ${prayCount(d)}/5`);
  const S = c.series;
  if (S.work[i] != null) p.push(`شغل ${r1(S.work[i])} وتعلم ${r1(S.learn[i])} و${c.phoneName} ${r1(S.phone[i])} ساعة`);
  else {
    const w = workTotal(d);
    if (w) p.push(`شغل ${r1(w)} ساعة`);
    else if (d.workOff) p.push('إجازة من الشغل');
    const tb = timeByCat(d, c.cfg);
    if (tb.total) p.push(`الوقت ناقص (${tb.total} ساعة متسجلة)`);
  }
  if (c.stepsOn[i] != null) p.push(`خطوات ${c.stepsOn[i]}`);
  if (has(c.get(addDays(k, -1)).nextp)) p.push(`الأولوية ${{ done: 'اتعملت', other: 'اتبدّلت بغيرها واتعمل' }[prioOf(c, k)] || (k === c.today ? 'لسه' : 'ماتعلّمش عليها')}`);
  if (d.rescue) p.push('داس «اليوم باظ؟»');
  if (c.inc.moments) {
    const ms = topN(dayMoments(d).map((m) => kindLabel(m.k)), 3);
    if (ms.length) p.push(`لحظات: ${ms.map(([l, n]) => `${l} ${n}`).join('، ')}`);
  }
  if (c.inc.money) {
    const x = expTotal(d);
    if (x) p.push(`صرف ${r1(x)} ج`);
    else if (d.noSpend) p.push('صرف 0');
  }
  if (has(d.top)) p.push(`أهم حاجة: ${txt(d.top, 80)}`);
  return `${k} (${weekday(k)}): ${p.length ? p.join('، ') : 'تسجيل من غير أرقام'}.`;
}

/** تفاصيل يوم واحد (لفترة لحد ٣ أيام): كل حاجة في سطر ليه رقمه. */
function dayDetail(c, k, i) {
  const d = c.get(k);
  if (!logged(d)) return ['مفيش أي تسجيل في اليوم ده.'];
  const g = c.cfg;
  const L = [];
  const sl = [];
  if (has(d.sleep)) sl.push(`نام ${toEn(d.sleep)}`);
  if (has(d.wake)) {
    const wv = g.sleepWake ? wakeVerdict(d.wake, g.sleepWake) : null;
    sl.push(`صحي ${toEn(d.wake)}${wv ? ` (${wakeWord(wv)})` : ''}`);
  }
  const sm = sleepMinutes(d.sleep, d.wake);
  if (sm != null) sl.push(`المدة ${hmEn(sm)}${sleepDoubt(d) ? ` (مش متأكد: ${toEn(sleepDoubt(d))})` : ''}`);
  const sq = SLEEP_QUAL.find(([x]) => x === d.sleepq)?.[1];
  if (sq) sl.push(`الجودة ${sq}`);
  if (has(d.nap) && +toEn(d.nap) > 0) sl.push(`نوم تاني ${toEn(d.nap)} دقيقة${sm != null ? `، المجموع ${hmEn(sleepTotal(d))}` : ''}`);
  L.push(sl.length ? `النوم: ${sl.join('، ')}.` : 'النوم: مش متسجل.');

  const me = [];
  if (has(d.mood)) me.push(`المزاج ${toEn(d.mood)} من 5${has(d.moodTag) ? ` (${txt(d.moodTag, 40)})` : ''}`);
  const en = c.pers.filter(([pk]) => has(d[`${pk}e`])).map(([pk, pl]) => `${pl} ${toEn(d[`${pk}e`])}`);
  if (en.length) me.push(`الطاقة من 5: ${en.join('، ')}`);
  const stress = STRESS_OPTS.find(([x]) => x === d.stress)?.[1];
  if (stress || has(d.tens)) me.push(`توتر: ${[stress, has(d.tens) ? txt(d.tens, 80) : ''].filter(Boolean).join(' — ')}`);
  if (has(d.tired)) me.push(`إرهاق غير معتاد: ${['', 'جزئي', 'آه'][+d.tired || 0] || toEn(d.tired)}`);
  L.push(me.length ? `${me.join('؛ ')}.` : 'المزاج والطاقة: مش متسجلين.');
  const ud = [has(d.up) ? `رفع طاقته: ${txt(d.up, 100)}` : '', has(d.down) ? `وطّاها: ${txt(d.down, 100)}` : ''].filter(Boolean);
  if (ud.length) L.push(`${ud.join('؛ ')}.`);

  const tb = timeByCat(d, g);
  if (tb.total) {
    const auto = Object.values(d.hrs || {}).some((x) => x?.c === 'sleep' && x.auto);
    L.push(`الوقت (${tb.total} ساعة متسجلة): ${tb.rows.map((r) => `${txt(r.name, 20)} ${r.hours}`).join('، ')}${auto ? ' (ساعات النوم اتملت لوحدها من وقت النوم)' : ''}.`);
  } else L.push('الوقت: مش متسجل.');

  const work = [1, 2, 3, 4]
    .map((n) => ({ p: txt(d[`w${n}p`], 60), h: numOf(d[`w${n}h`]) || 0, o: txt(d[`w${n}o`], 100) }))
    .filter((w) => w.p || w.h || w.o);
  const deep = has(d.deep) ? `، وتركيز عميق متواصل ${toEn(d.deep)} ساعة` : '';
  if (work.length) L.push(`الشغل ${r1(sum(work.map((w) => w.h)))} ساعة: ${work.map((w) => `${w.p || 'من غير اسم'} ${w.h} ساعة${w.o ? ` (الناتج: ${w.o})` : ''}`).join('؛ ')}${deep}.`);
  else if (d.workOff) L.push(`الشغل: إجازة${deep}.`);
  else if (deep) L.push(`تركيز عميق متواصل ${toEn(d.deep)} ساعة.`);
  if (has(d.learnt)) L.push(`اتعلم: ${txt(d.learnt, 160)}.`);

  if (c.hs.some((h) => has(d[h.k]))) {
    const pick = (v) => c.hs.filter((h) => (+d[h.k] || 0) === v).map((h) => txt(h.n, 30));
    const groups = [['تم', pick(2)], ['جزئي', pick(1)], ['قال «لأ»', pick(HABIT_NO)], ['مش متسجل', pick(0)]].filter(([, xs]) => xs.length);
    L.push(`العادات: ${groups.map(([l, xs]) => `${l}: ${xs.join('، ')}`).join('؛ ')}.`);
  } else L.push('العادات: مش متسجلة.');
  if (has(d.salah) || has(d.prayers)) {
    const ps = prayerSummary(d);
    L.push(`الصلوات: ${prayCount(d)} من 5${ps.avg != null ? `، متوسط الخشوع ${toEn(ps.avg)} من 5` : ''}.`);
  }
  const ms = (c.metrics || []).filter((m) => d.m && has(d.m[m.id])).map((m) => `${txt(m.n, 30)}: ${metricVal(m, d.m[m.id])}`);
  if (ms.length) L.push(`مقاييسي: ${ms.join('، ')}.`);

  const steps = c.stepPs.filter((p) => p.perDay?.[i]).map((p) => `${txt(p.short, 30)} ${p.perDay[i]}`);
  const act = c.goals.filter((p) => itemKind(p) === 'project' && itemStatus(p) === 'active');
  const mins = act.map((p) => `${txt(shortName(p.t), 40)} ${minState(p, { tasks: c.tasks, day: k, dayStart: g.dayStart }).done ? 'اتعمل' : 'ماتعملش'}`);
  if (act.length) {
    const st = k < DONE_ON_FROM ? 'الخطوات مالهاش تاريخ قبل ده' : steps.length ? `خطوات: ${steps.join('، ')}` : 'ولا خطوة';
    L.push(`المشاريع: ${st}. الحد الأدنى: ${mins.join('، ')}.`);
  }
  const doneT = c.tasks.filter((t) => t.done && taskDay(t, g.dayStart) === k);
  if (doneT.length) L.push(`خلّص ${doneT.length} مهمة: ${doneT.slice(0, 5).map((t) => txt(t.t, 50)).join('، ')}.`);

  const src = c.get(addDays(k, -1));
  if (has(src.nextp)) L.push(`أولوية اليوم ده (اتكتبت اليوم اللي قبله): «${txt(toEn(decisionText(src)), 160)}» ← ${doneMark(c, k)}.`);
  if (has(d.nextp)) L.push(`كتب أولوية لليوم اللي بعده: «${txt(toEn(decisionText(d)), 160)}»${specific(d) ? '' : ' (من غير ما يحدد هيبدأ إمتى)'}.`);
  if (d.rescue) L.push('داس «اليوم باظ؟»: اليوم اتقفل على الحد الأدنى والصلاة وميعاد النوم بس.');
  if (c.inc.moments) for (const m of momentDigestLines(d, g.dayStart)) L.push(`لحظة: ${txt(toEn(m), 240)}.`);
  if (has(d.post)) L.push(`أجّل: «${txt(d.post, 120)}»${has(d.postw) ? `، وليه: «${txt(d.postw, 120)}»` : ''}.`);
  if (has(d.dec)) L.push(`قرار: «${txt(d.dec, 120)}»${decHow(d)}.`);
  if (has(d.top)) L.push(`أهم حاجة حصلت: «${txt(d.top, 240)}».`);
  if (c.inc.money) {
    const x = expTotal(d);
    if (x) L.push(`الفلوس: صرف ${r1(x)} جنيه (${expByCat(d).map(([cat, v]) => `${txt(cat, 20)} ${r1(v)}`).join('، ')}).`);
    else if (d.noSpend) L.push('الفلوس: ماصرفش.');
    const inc = incomeTotal(d);
    if (inc > 0) L.push(`دخل ${r1(inc)} جنيه.`);
  }
  const miss = missingStars(d, g).map((s) => s.t);
  if (miss.length) L.push(`مش متسجل: ${miss.join('، ')}${k === c.today ? ' (النهارده لسه ماخلصش)' : ''}.`);
  return L;
}

/** أسبوع في سطر (من السبت): للفترة الطويلة، وبديل الأيام لو الحجم زاد. */
function weekRows(c) {
  const groups = new Map();
  c.keys.forEach((k, i) => {
    const w = weekStart(k);
    if (!groups.has(w)) groups.set(w, []);
    groups.get(w).push([k, i]);
  });
  return [...groups.values()].map((ks) => {
    const keys = ks.map(([k]) => k);
    const st = windowStats(c.days, keys, c.cfg);
    const p = [];
    const v = (id, label, unit) => { if (st[id].v != null) p.push(`${label} ${st[id].v}${unit}`); };
    v('sleep', 'نوم', ' ساعة');
    if (c.cfg.sleepWake) {
      const wk = wakeStats(c.days, keys, c.cfg.sleepWake);
      if (wk.of) p.push(`صحي في معاده ${wk.on}/${wk.of}`);
    }
    v('work', 'شغل', ' ساعة');
    v('learn', 'تعلم', ' ساعة');
    v('phone', c.phoneName, ' ساعة');
    v('habits', 'عادات', `/${st.habitsTotal}`);
    v('prayers', 'صلوات', '/5');
    // المتوسط (في اليوم المتسجل) غير المجموع (في الأسبوع كله): كل واحد ليه كلمته عشان مايتقراش غلط
    const tot = [];
    const steps = ks.map(([, i]) => c.stepsOn[i]).filter((x) => x != null);
    if (steps.length) tot.push(`خطوات ${sum(steps)}`);
    if (c.inc.moments) {
      const m = sum(keys.map((k) => dayMoments(c.get(k)).length));
      if (m) tot.push(`لحظات ${m}`);
    }
    if (c.inc.money) {
      const x = sum(keys.map((k) => expTotal(c.get(k))));
      if (x) tot.push(`صرف ${r1(x)} ج`);
    }
    const lg = keys.filter((k) => logged(c.get(k))).length;
    const body = [p.length ? `متوسط اليوم: ${p.join('، ')}` : '', tot.length ? `مجموع الأسبوع: ${tot.join('، ')}` : ''].filter(Boolean);
    return `من ${keys[0]} لـ ${keys[keys.length - 1]} (اتسجل ${lg} من ${nDays(keys.length)}): ${body.length ? body.join('؛ ') : 'مفيش أرقام'}.`;
  });
}

function daysSec(c) {
  if (!c.inc.days) return null;
  const rows = () => c.keys.map((k, i) => dayRow(c, k, i));
  if (c.short) {
    const lines = c.keys.flatMap((k, i) => [{ head: `${k} (${weekday(k)})`, day: k }, ...dayDetail(c, k, i)]);
    return { id: 'days', title: 'اليوم بيومه', lines, alt: { title: 'اليوم بيومه (مختصر)', lines: rows() } };
  }
  if (c.n <= 31) return { id: 'days', title: 'اليوم بيومه', lines: rows(), alt: { title: 'أسبوع بأسبوع', lines: weekRows(c) } };
  return { id: 'days', title: 'أسبوع بأسبوع', lines: weekRows(c) };
}

function journalSec(c) {
  if (!c.inc.journal) return null;
  const list = (c.journal?.summaries || [])
    .map((a) => ({ key: a.day || (a.createdAt ? dayKeyAt(a.createdAt, c.cfg.dayStart) : ''), text: a.summary }))
    .filter((a) => c.inRange(a.key) && has(a.text))
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-3);
  return list.length ? { id: 'journal', title: 'ملخصات «اللي في بالي» اللي وافقت عليها', lines: list.map((a) => `${a.key}: ${txt(a.text, 300)}`) } : null;
}

function moneySec(c) {
  if (!c.inc.money) return null;
  const ms = moneySummary(c.days, c.from, c.to, c.cfg.budget);
  const mdays = c.keys.filter((k) => c.get(k).exp?.length || c.get(k).noSpend);
  const title = 'الفلوس';
  if (!mdays.length && !ms.income) return { id: 'money', title, lines: ['مفيش تسجيل صرف في الفترة.'] };
  const variable = r1(ms.spent - ms.fixed);
  const L = [`صرف ${r1(ms.spent)} جنيه في الفترة${ms.fixed ? ` (منهم ${r1(ms.fixed)} ثابت زي الإيجار والنت)` : ''}، ودخل ${r1(ms.income)}، والصافي ${r1(ms.net)}. الصرف متسجل في ${mdays.length} من ${nDays(c.n)}.`];
  if (ms.cats.length) L.push(`أكتر بنود الصرف: ${ms.cats.slice(0, 5).map(([cat, a]) => `${txt(cat, 20)} ${r1(a)}`).join('، ')}.`);
  if (c.cfg.budget > 0) {
    // السقف للشهر، فنصيب الفترة = السقف ÷ أيام كل شهر، يوم يوم
    const allowed = Math.round(sum(c.keys.map((k) => c.cfg.budget / monthDays(k))));
    L.push(`سقف الصرف المتغير ${c.cfg.budget} جنيه في الشهر، يعني حوالي ${allowed} للفترة دي. الصرف المتغير فيها ${variable}${variable > allowed ? ` (فوق السقف بـ ${r1(variable - allowed)})` : ' (تحت السقف)'}.`);
  }
  if (mdays.length) L.push(`متوسط الصرف المتغير في اليوم المتسجل ${Math.round(variable / mdays.length)} جنيه.`);
  return { id: 'money', title, lines: L };
}

// ---------- الترتيب والحجم ----------

const isLine = (l) => typeof l === 'string';

/** النص اللي هيتبعت: عنوان لكل قسم، وكل سطر برقمه [E#] بالترتيب. */
function render(sections) {
  const out = [];
  const lines = [];
  let n = 0;
  for (const s of sections) {
    out.push(`## ${oneLine(s.title)}`);
    let day = '';
    for (const l of s.lines) {
      if (!isLine(l)) {
        out.push(`### ${oneLine(l.head)}`);
        day = l.day || '';
        continue;
      }
      const text = oneLine(l);
      if (!text) continue;
      n += 1;
      const id = `E${n}`;
      out.push(`[${id}] ${text}`);
      lines.push(day ? { id, sec: s.id, day, text } : { id, sec: s.id, text });
    }
  }
  return { text: out.join('\n'), lines };
}

/**
 * يصغّر ويشيل أقسام كاملة لحد ما النص يدخل في budget، خطوة خطوة بالترتيب: الأكبر رقم الأول،
 * ولو خطوتين بنفس الرقم، التصغير قبل الشيل. عمره ما بيقص سطر من نصه.
 */
function fit(sections, budget) {
  let ss = sections;
  const omitted = [];
  const small = new Set();
  let r = render(ss);
  const steps = [
    ...ss.filter((s) => s.squeeze != null && s.alt?.lines?.some(isLine)).map((s) => ({ s, rank: s.squeeze, alt: 1 })),
    ...ss.filter((s) => s.drop != null).map((s) => ({ s, rank: s.drop, alt: 0 })),
  ].sort((a, b) => b.rank - a.rank || b.alt - a.alt);
  for (const { s, alt } of steps) {
    if (r.text.length <= budget) break;
    const i = ss.findIndex((x) => x.id === s.id);
    if (i < 0) continue;
    if (alt) {
      ss = [...ss.slice(0, i), { ...ss[i], title: s.alt.title || s.title, lines: s.alt.lines, alt: null }, ...ss.slice(i + 1)];
      small.add(s.id);
    } else {
      ss = ss.filter((x) => x.id !== s.id);
      small.delete(s.id);
      // ملخص الفلوس بس هو اللي اتشال: صرف كل يوم لسه في سطر يومه
      omitted.push({ id: s.id, title: s.id === 'money' && ss.some((x) => x.id === 'days') ? 'ملخص الفلوس (وصرف كل يوم لسه في سطره)' : s.title });
    }
    r = render(ss);
  }
  return { ...r, sections: ss, omitted, compressed: [...small] };
}

/**
 * أدلة تقرير الفترة.
 * days: كل الأيام [{ key, data }] (مش أيام الفترة بس: الفترة اللي قبلها و«عادتك» والأنماط محتاجينهم).
 * today: النهارده الحقيقي، والتوقّع والمهام المتأخرة بيتحسبوا منه.
 * journal: { summaries } من approvedSummaries (journal.js). lastReport: شوف lastSec.
 * include: { days, money, moments, journal, lastReport } وكلهم true لو ماتقالش غير كده.
 * budget: أقصى عدد حروف للنص.
 * بيرجّع { text, lines: [{ id: 'E1', sec, text, day? }], meta }.
 */
export function buildEvidence({
  from, to, today = '', days = [], tasks = [], goals = [], periods = [], metrics = [], settings = null,
  journal = null, lastReport = null, include = {}, budget = DEFAULT_EVIDENCE_CHARS,
} = {}) {
  if (!isDayKey(from) || !isDayKey(to) || from > to) throw new Error('bad_range');
  const cfg = normalizeSettings(settings);
  const now = isDayKey(today) ? today : dayKeyAt(Date.now(), cfg.dayStart);
  const keys = keysBetween(from, to);
  const pr = prevRange(from, to);
  const prevKeys = keysBetween(pr.from, pr.to);
  const byKey = new Map((days || []).map((x) => [x.key, x.data || {}]));
  const inc = { days: true, money: true, moments: true, journal: true, lastReport: true, ...include };
  const ps = projectsPace(goals || [], tasks || [], now, periods || [], { keys, prev: prevKeys, days, metrics, settings: cfg });
  const stepPs = ps.filter((p) => p.kind === 'steps' && p.total);
  const rows = drivers(days, keys, prevKeys, cfg);
  const c = {
    from, to, today: now, n: keys.length, short: keys.length <= 3, keys, prevKeys, prevFrom: pr.from, prevTo: pr.to,
    prevLogged: countLogged(days, pr.from, pr.to), days: days || [], tasks: tasks || [], goals: goals || [], periods: periods || [],
    metrics: metrics || [], cfg, inc, journal, lastReport, ps, stepPs, rows,
    series: Object.fromEntries(rows.map((r) => [r.id, r.series])),
    phoneName: rows.find((r) => r.id === 'phone')?.name || 'الموبايل',
    hs: activeHabits(cfg), pers: periodsFor(cfg.dayStart),
    dated: keys.filter((k) => k >= DONE_ON_FROM).length,
    stepsOn: keys.map((k, i) => (k < DONE_ON_FROM ? null : sum(stepPs.map((p) => p.perDay?.[i] || 0)))),
    get: (k) => byKey.get(k) || {},
    inRange: (k) => !!k && k >= from && k <= to,
  };
  const drop = c.short ? DROP_SHORT : DROP_MULTI;
  const squeeze = c.short ? SQUEEZE_SHORT : SQUEEZE_MULTI;
  const built = [
    rangeSec, targetsSec, projectsSec, driversSec, wakeSec, habitsSec, tomorrowSec, experimentSec,
    momentsSec, baselineSec, lastSec, linksSec, notesSec, daysSec, journalSec, moneySec,
  ].map((f) => f(c)).filter((s) => s && s.lines.some(isLine));
  const sections = built.map((s) => ({ ...s, drop: drop[s.id] ?? null, squeeze: s.alt ? squeeze[s.id] ?? drop[s.id] ?? null : null }));
  const cap = Math.max(500, +budget || DEFAULT_EVIDENCE_CHARS);
  const r = fit(sections, cap);
  const excluded = Object.entries(inc).filter(([, v]) => v === false).map(([k]) => k);
  return {
    text: r.text,
    lines: r.lines,
    meta: {
      from, to, n: c.n, today: now, logged: countLogged(days, from, to),
      prevFrom: pr.from, prevTo: pr.to, prevLogged: c.prevLogged,
      sections: r.sections.map((s) => ({ id: s.id, title: s.title, n: s.lines.filter(isLine).length })),
      omitted: r.omitted, compressed: r.compressed, excluded,
      chars: r.text.length, tokens: estTokens(r.text), over: r.text.length > cap,
    },
  };
}

/** الـ IDs اللي في نص (بعد ما المستخدم يعدّله في المراجعة): دي بس اللي التقرير يقدر يشاور عليها. */
export function evidenceIds(text) {
  // سطر دليل بجد (الرقم في أوله، زي evidenceMap)، مش أي [E9] مكتوب جوه كلام
  return new Set([...String(text ?? '').matchAll(/^\[E(\d+)\] /gm)].map((m) => `E${m[1]}`));
}
