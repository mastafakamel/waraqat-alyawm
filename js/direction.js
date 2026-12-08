// direction.js — حسابات «اتجاهي»: ماشي صح ولا لأ؟ كل حاجة بتتحسب من جديد كل مرة الصفحة تترسم،
// فأي يوم أو خطوة أو عادة أو مجال جديد بيظهر فيها لوحده. مفيش كتابة هنا.
//
// ٣ أسئلة بالترتيب:
// ١. المشاريع الشغّالة: وصلت فين قدام المفروض، و«توقّع»: لو كمّلت بنفس السرعة هتخلص إمتى.
// ٢. اللي بيحرّكهم (النوم، والتلفون، والشغل، والتعلم، والعادات، والصلاة): آخر كام يوم قدام نفس المدة اللي قبلها.
// ٣. اعمل إيه: ٣ اقتراحات بالكتير، محسوبة من ١ و٢.
//
// القواعد الـ ٣ بتتحفظ زي ما كانت في «مراجعة الأسبوع» (rvw.next على السبت اللي قبل الأسبوع، وrvt على كل يوم)،
// بس بتفضل شغالة لحد ما تغيّرها: لو الأسبوع ده مالوش قواعد، بناخد آخر قواعد اتكتبت.

import {
  normalizeSettings, allTimeCatMap, timeByCat, activeHabits, sleepTotal, prayerSummary, has,
  itemKind, itemStatus, evalGoal, goalTimeProgress, keyOf, addDays, shortDate, fmtNum, fmtHour, periodOf, arDigits, durAr,
} from './logic.js';
import { weekStart, weekNotes, timeGroup, groupNames, NEXT_RULES } from './week.js';

/** المدد اللي الصفحة بتتفتح عليها. 'p' = من أول الفترة. */
export const RANGES = [['7', 'آخر ٧ أيام'], ['14', 'آخر ١٤ يوم'], ['p', 'من أول الفترة']];
/** من اليوم ده الخطوات بقت بتسجل doneOn، فالسرعة «الأخيرة» مابتتحسبش قبله. */
export const DONE_ON_FROM = '2026-12-03';
/** أقل عدد أيام فيهم doneOn عشان نثق في سرعة آخر الأيام بدل السرعة من أول المشروع. */
const RECENT_MIN = 7;
const RECENT_DAYS = 14;

const sum = (a) => a.reduce((x, y) => x + y, 0);
const r1 = (n) => Math.round(n * 10) / 10;
// ساعات للكلام: أقل من ساعة بالدقايق («٠٫٥» شكلها نقطة)
const hTxt = (v) => (!v ? 'صفر' : v < 1 ? durAr(Math.round(v * 60)) : `${fmtNum(v)} س`);
const nTxt = (v) => (!v ? 'صفر' : v < 1 ? 'أقل من ١' : fmtNum(v));
const avg = (a) => (a.length ? sum(a) / a.length : null);
const byKeyOf = (days) => new Map((days || []).map((x) => [x.key, x.data || {}]));
export function daysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
}

/** «١٥ يناير»، ومعاه السنة لو مش السنة دي. */
export function dueDate(key, today) {
  return key.slice(0, 4) === today.slice(0, 4) ? shortDate(key) : `${shortDate(key)} ${arDigits(key.slice(0, 4))}`;
}

/** اسم قصير للمشروع: «خطة الإنجليزي — 35 يوم» ← «خطة الإنجليزي». */
export function shortName(t) {
  const s = String(t || '').split(/\s[—–-]\s|[:(،]/)[0].trim();
  return s || String(t || '').trim();
}

/**
 * الأيام اللي الصفحة بتبص عليها لحد النهارده، والمدة اللي قبلها بنفس الطول (للمقارنة).
 * 'p' من أول الفترة اللي فيها النهارده، ولو مفيش فترة بترجع لـ ٧.
 */
export function rangeKeys(today, range = '7', periods = []) {
  let n = range === '14' ? 14 : 7;
  let label = range === '14' ? 'آخر ١٤ يوم' : 'آخر ٧ أيام';
  if (range === 'p') {
    const p = periodOf(periods, today);
    if (p) {
      n = daysBetween(p.from, today) + 1;
      label = `من أول الفترة (${fmtNum(n)} ${n <= 10 ? 'أيام' : 'يوم'})`;
    }
  }
  const keys = Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
  const prev = Array.from({ length: n }, (_, i) => addDays(today, i - 2 * n + 1));
  return { keys, prev, n, label };
}

// ---------- ١. المشاريع ----------
const projOrder = (a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.f ? 1 : 0) - (a.f ? 1 : 0) || (b.at || 0) - (a.at || 0);

/**
 * كل مشروع شغّال: وصلت فين (cur من total)، والمفروض النهارده (expected)، والفرق (gap)،
 * والسرعة (خطوة في اليوم) والتوقّع (eta: اليوم اللي هتخلص فيه بالسرعة دي) قدام المعاد (due).
 * - المفروض: لو للمشروع ميعاد نهاية (to) بالتناسب، وإلا خطوة كل يوم من أوله (نفس قاعدة مراجعة الأسبوع).
 * - السرعة: آخر ١٤ يوم لو الخطوات فيها تاريخ (doneOn) في ٧ أيام على الأقل، وإلا من أول المشروع.
 * - state: ok ماشي، late متأخر، stopped واقف (مفيش ولا خطوة بالسرعة دي)، done خلص، '' مش معروف.
 */
export function projectsPace(goals, tasks, today, periods = [], opts = {}) {
  const all = goals || [];
  const per = periodOf(periods, today);
  return all
    .filter((p) => itemKind(p) === 'project' && itemStatus(p) === 'active')
    .sort(projOrder)
    .map((p) => {
      const parent = all.find((g) => String(g.id) === String(p.parentId || ''));
      const start = p.from || (p.at ? keyOf(new Date(p.at)) : today);
      const base = { id: p.id, t: p.t, short: shortName(p.t), goal: parent?.t || '', start };
      if (p.m && p.m !== 'steps') {
        const ev = evalGoal(p, { days: opts.days || [], tasks, metrics: opts.metrics || [], today, settings: opts.settings });
        const cur = ev.cur ?? 0;
        const total = ev.target || 0;
        const expected = p.from && p.to ? r1((total * ev.timePct) / 100) : null;
        const gap = expected == null ? null : r1(expected - cur);
        const state = total && cur >= total ? 'done' : gap == null ? '' : gap <= 0.5 ? 'ok' : 'late';
        return { ...base, kind: 'num', cur, total, unit: ev.unit || '', expected, gap, state, due: p.to || null, eta: null, rate: null, next: '' };
      }
      const steps = Array.isArray(p.steps) ? p.steps : [];
      const linked = (tasks || []).filter((t) => String(t.goalId || '') === String(p.id));
      const total = steps.length + linked.length;
      const cur = steps.filter((s) => s.done).length + linked.filter((t) => t.done).length;
      const next = steps.find((s) => !s.done)?.t || linked.find((t) => !t.done)?.t || '';
      const elapsed = Math.max(1, daysBetween(start, today) + 1);
      let expected = null;
      let due = null;
      let dueWhy = '';
      if (total && p.to) {
        expected = Math.round((total * goalTimeProgress({ from: start, to: p.to }, today).timePct) / 100);
        due = p.to;
        dueWhy = 'to';
      } else if (total) {
        expected = Math.min(total, elapsed);
        due = addDays(start, total - 1);
        dueWhy = 'daily';
      }
      // السرعة: آخر ١٤ يوم لو فيه تواريخ كفاية، وإلا من الأول
      const winFrom = [addDays(today, 1 - RECENT_DAYS), start, DONE_ON_FROM].sort().pop();
      const winDays = daysBetween(winFrom, today) + 1;
      const dated = steps.some((s) => s.doneOn);
      let rate;
      let rateWhy;
      if (dated && winDays >= RECENT_MIN) {
        rate = steps.filter((s) => s.done && s.doneOn && s.doneOn >= winFrom && s.doneOn <= today).length / winDays;
        rateWhy = 'recent';
      } else {
        rate = cur / elapsed;
        rateWhy = 'all';
      }
      const left = total - cur;
      let eta = null;
      if (total && left <= 0) eta = today;
      else if (rate > 0) eta = addDays(today, Math.ceil(left / rate));
      const gap = expected == null ? null : expected - cur;
      let state = '';
      if (total && left <= 0) state = 'done';
      else if (total && rate === 0) state = 'stopped';
      else if (gap != null) state = gap <= 0 ? 'ok' : 'late';
      const lateDays = eta && due ? daysBetween(due, eta) : null;
      const afterPeriod = !!(eta && per?.to && eta > per.to);
      return {
        ...base, kind: 'steps', cur, total, unit: 'خطوة', expected, gap, state, next,
        rate: r1(rate * 7), rateWhy, winDays, eta, due, dueWhy, lateDays, periodEnd: per?.to || null, afterPeriod,
      };
    });
}

// ---------- ٢. اللي بيحرّكهم ----------
/** يوم «كامل» في الوقت: ٤ ساعات أو أكتر متسجلة غير النوم (نفس قاعدة «عادتك» ومراجعة الأسبوع). */
const isFull = (tb) => tb.total - (tb.by.sleep || 0) >= 4;

/** أرقام مدة واحدة: متوسط كل حاجة في الأيام اللي اتسجلت فيها، وعدد الأيام اللي دخلت في كل متوسط. */
export function windowStats(days, keys, settings) {
  const cfg = normalizeSettings(settings);
  const map = allTimeCatMap(cfg);
  const byKey = byKeyOf(days);
  const hs = activeHabits(cfg);
  const sleep = [];
  const phone = [];
  const work = [];
  const learn = [];
  const habits = [];
  const prayers = [];
  for (const k of keys) {
    const d = byKey.get(k);
    if (!d) continue;
    const sl = sleepTotal(d);
    if (sl != null) sleep.push(sl / 60);
    const tb = timeByCat(d, cfg);
    if (isFull(tb)) {
      phone.push(sum(Object.entries(tb.by).filter(([c]) => timeGroup(c, map) === 'p').map(([, h]) => h)));
      work.push(tb.by.work || 0);
      learn.push(tb.by.learn || 0);
    }
    if (hs.some((h) => has(d[h.k]))) habits.push(hs.filter((h) => d[h.k] === 2).length);
    if (has(d.prayers) || has(d.salah)) prayers.push(prayerSummary(d).count);
  }
  const pack = (a) => ({ v: a.length ? r1(avg(a)) : null, n: a.length });
  return {
    sleep: pack(sleep), phone: pack(phone), work: pack(work), learn: pack(learn),
    habits: pack(habits), prayers: pack(prayers), habitsTotal: hs.length,
  };
}

// كل حاجة: أحسن لو أعلى ولا أقل، وأقل فرق يتحسب تغيير
const DRIVER = {
  sleep: { step: 0.25 },
  phone: { step: 0.25, lower: true },
  work: { step: 0.25 },
  learn: { step: 0.25 },
  habits: { step: 0.5 },
  prayers: { step: 0.3 },
};

/** النوم أحسن لما يقرّب من المدى المطلوب (من المطلوب للحد)، مش لما يزيد. */
function sleepDist(v, cfg) {
  if (v == null) return null;
  if (v < cfg.sleepTarget) return cfg.sleepTarget - v;
  if (v > cfg.sleepMax) return v - cfg.sleepMax;
  return 0;
}

/**
 * صف لكل حاجة: القيمة دلوقتي، وقبلها، والاتجاه (better أحسن، worse أسوأ، same زي ما هو، '' مفيش مقارنة)،
 * والحالة قدام المطلوب (ok تمام، attn أقل، over عدّى الحد، '' مالهاش مطلوب).
 */
export function drivers(days, keys, prevKeys, settings) {
  const cfg = normalizeSettings(settings);
  const names = groupNames(cfg);
  const now = windowStats(days, keys, cfg);
  const before = windowStats(days, prevKeys, cfg);
  const rows = [
    { id: 'sleep', name: 'النوم', unit: 'h', target: cfg.sleepTarget, max: cfg.sleepMax, tlabel: `المطلوب ${fmtNum(cfg.sleepTarget)} لـ ${fmtNum(cfg.sleepMax)}` },
    { id: 'phone', name: names.p, unit: 'h', target: cfg.screenLimit, tlabel: `الحد ${fmtNum(cfg.screenLimit)}` },
    { id: 'work', name: 'الشغل', unit: 'h', target: cfg.workTarget, tlabel: `المطلوب ${fmtNum(cfg.workTarget)}` },
    { id: 'learn', name: 'التعلم', unit: 'h', target: cfg.deepTarget, tlabel: `التركيز ${fmtNum(cfg.deepTarget)}` },
    { id: 'habits', name: 'العادات', unit: 'n', target: null, tlabel: `من ${fmtNum(now.habitsTotal)}` },
    { id: 'prayers', name: 'الصلاة', unit: 'n', target: 5, tlabel: 'من ٥' },
  ];
  for (const r of rows) {
    const a = now[r.id];
    const b = before[r.id];
    r.v = a.v;
    r.days = a.n;
    r.prev = b.v;
    // الحالة قدام المطلوب
    if (r.v == null) r.state = '';
    else if (r.id === 'sleep') r.state = r.v > cfg.sleepMax ? 'over' : r.v >= cfg.sleepTarget - 0.25 ? 'ok' : 'attn';
    else if (r.id === 'phone') r.state = r.v > r.target ? 'over' : 'ok';
    else if (r.id === 'habits') r.state = '';
    else if (r.id === 'prayers') r.state = r.v >= 4.5 ? 'ok' : 'attn';
    else r.state = r.v >= r.target - 0.25 ? 'ok' : 'attn';
    // الاتجاه قدام المدة اللي قبلها
    r.trend = '';
    if (r.v != null && r.prev != null) {
      const { step, lower } = DRIVER[r.id];
      let delta;
      if (r.id === 'sleep') delta = sleepDist(r.prev, cfg) - sleepDist(r.v, cfg);
      else delta = lower ? r.prev - r.v : r.v - r.prev;
      r.trend = Math.abs(delta) < step - 1e-9 ? 'same' : delta > 0 ? 'better' : 'worse';
    }
  }
  return rows;
}

// ---------- الحكم ----------
const STEP_WORD = (n) => (n === 1 ? 'خطوة' : n === 2 ? 'خطوتين' : `${fmtNum(n)} ${n <= 10 ? 'خطوات' : 'خطوة'}`);

/** الجملة اللي في الصندوق: ماشي صح في كام مشروع، وإيه أكتر حاجة بتشدّك لورا. */
export function directionVerdict(projects, rows) {
  const known = projects.filter((p) => p.state);
  const ok = known.filter((p) => p.state === 'ok' || p.state === 'done');
  const n = known.length;
  let head;
  if (!projects.length) head = 'مفيش مشروع شغّال';
  else if (!n) head = 'لسه مفيش خطوات تتقاس';
  else if (ok.length === n) head = n === 1 ? 'ماشي صح' : `ماشي صح في الـ ${fmtNum(n)}`;
  else if (!ok.length) head = n === 1 ? 'مش ماشي في معادك' : `ولا واحد من الـ ${fmtNum(n)} في معاده`;
  else head = `ماشي صح في ${fmtNum(ok.length)} من ${fmtNum(n)}`;
  const bits = [];
  const late = known.filter((p) => p.state === 'late' || p.state === 'stopped').sort((a, b) => (b.gap || 0) - (a.gap || 0));
  if (late.length) {
    const word = (p) => (p.state === 'stopped' ? `${p.short} واقف` : p.kind === 'steps' ? `${p.short} ورا ${STEP_WORD(p.gap)}` : `${p.short} ورا`);
    bits.push(late.slice(0, 2).map(word).join('، و'));
  }
  const drag = pickDrag(rows);
  if (drag) bits.push(`${drag.name} ${drag.state === 'over' ? 'فوق الحد' : 'أقل من المطلوب'}${drag.trend === 'worse' ? (drag.id === 'phone' ? ' وبيزيد' : ' وبيبعد') : ''}`);
  return { head, sub: bits.join('، و'), ok: ok.length, n, drag: drag?.id || '', good: pickGood(projects, rows, n > 0 && ok.length === n) };
}

// الفعل على حسب الحاجة: التلفون أحسن لما يقل، والعادات والصلاة مؤنث
const GOOD_ORDER = ['sleep', 'phone', 'work', 'learn', 'prayers', 'habits'];
const BETTER_WORD = { sleep: 'بيتحسن', phone: 'بيقل', work: 'بيزيد', learn: 'بيزيد', prayers: 'بتتحسن', habits: 'بتزيد' };
const goodRank = (r) => (GOOD_ORDER.includes(r.id) ? GOOD_ORDER.indexOf(r.id) : 99);

/**
 * «أحسن حاجة: …»: أول سطر في الحكم، علشان الصفحة تبدأ باللي ماشي مش باللي فاشل.
 * الأول اللي بيتحسن (واللي في المطلوب كمان قبل غيره)، وبعدين مشروع في معاده (لو مش كلهم)،
 * وبعدين حاجة في المطلوب. ولو مفيش ولا حاجة، '' ومفيش سطر خالص (مانخترعش حاجة كويسة).
 */
function pickGood(projects, rows, allOk) {
  const better = rows.filter((r) => r.v != null && r.trend === 'better')
    .sort((a, b) => (b.state === 'ok') - (a.state === 'ok') || goodRank(a) - goodRank(b));
  if (better[0]) return `أحسن حاجة: ${better[0].name} ${BETTER_WORD[better[0].id] || 'بيتحسن'}`;
  const okP = projects.find((p) => p.state === 'ok' || p.state === 'done');
  if (okP && !allOk && okP.short) return `أحسن حاجة: ${okP.short} ${okP.state === 'done' ? 'خلص' : 'في معاده'}`;
  const inRange = rows.filter((r) => r.v != null && r.state === 'ok').sort((a, b) => goodRank(a) - goodRank(b))[0];
  // التلفون والتشتيت ليهم حد مش مطلوب: «تشتيت في المطلوب» كانت بتقول إن التشتيت حاجة مطلوبة
  if (inRange) return `أحسن حاجة: ${inRange.name} ${inRange.id === 'phone' ? 'تحت الحد' : 'في المطلوب'}`;
  return '';
}

/** «اللي بيحرّكهم» بالترتيب: اللي بيتحسن الأول، وبعدين زي ما هو، وبعدين اللي بيبعد، والمش متسجل في الآخر. */
const TREND_RANK = { better: 0, same: 1, worse: 2 };
export function driverOrder(rows) {
  const rank = (r) => (r.v == null ? 4 : TREND_RANK[r.trend] ?? 3);
  return rows.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([r]) => r);
}

/** أكتر حاجة بتشدّك لورا: بره المطلوب وبتبعد، وبعدها بره المطلوب. */
function pickDrag(rows) {
  const off = rows.filter((r) => r.state === 'attn' || r.state === 'over');
  const score = (r) => (r.trend === 'worse' ? 2 : 0) + (r.id === 'sleep' || r.id === 'phone' ? 1 : 0);
  return off.sort((a, b) => score(b) - score(a))[0] || null;
}

/** «٣٫٩ س في اليوم (الحد ٢)» أو «٥ من ١٢». */
export function valTxt(r) {
  if (r.v == null) return '—';
  if (r.unit === 'n') return `${r.v < 1 ? 'أقل من ١' : fmtNum(r.v)} ${r.tlabel}`;
  const h = r.v < 1 && r.v > 0 ? `${fmtNum(Math.round(r.v * 60))} دقيقة` : `${fmtNum(r.v)} س`;
  return `${h} في اليوم (${r.tlabel})`;
}

// ---------- ٣. اعمل إيه ----------
/**
 * ٣ اقتراحات بالكتير، الأهم الأول: المشروع اللي ورا أكتر، وبعدين النوم والتلفون لو بره المطلوب، وبعدين الشغل والتعلم والعادات.
 * كل اقتراح { id, why, act } — why السبب بالأرقام، act تعمل إيه (جملة قصيرة تنفع قاعدة).
 * peak = أعلى فترة طاقة من «حالتي» (energyPeak) أو null: لو موجودة، خطوة المشروع والتعلم بيتحطوا فيها
 * بدل «قبل الضهر» و«الصبح» الثابتين، ورقم الطاقة بيتقال مرة واحدة في أول اقتراح بيستخدمها.
 */
export function suggestions(projects, rows, phone, settings, habits = null, peak = null) {
  const cfg = normalizeSettings(settings);
  const out = [];
  const get = (id) => rows.find((r) => r.id === id);
  let peakSaid = false;
  const peakWhy = () => {
    if (!peak || peakSaid) return '';
    peakSaid = true;
    return `. وطاقتك أعلى ${peak.label} (${fmtNum(peak.a)} من ٥)`;
  };
  const late = projects.filter((p) => p.state === 'late' || p.state === 'stopped').sort((a, b) => (b.gap || 0) - (a.gap || 0));
  if (late[0]) {
    const p = late[0];
    const when = peak ? ` ${peak.label}` : '';
    out.push({
      id: `p:${p.id}`,
      why: `${p.state === 'stopped' ? `${p.short} مافيهوش ولا خطوة من فترة` : `${p.short} ورا ${STEP_WORD(p.gap)}`}${peakWhy()}`,
      act: p.next ? `الحد الأدنى كل يوم${when}: «${p.next.length > 40 ? `${p.next.slice(0, 40)}…` : p.next}»` : `خطوة واحدة في ${p.short} كل يوم${when}`,
      rule: `خطوة ${p.short} ${peak ? peak.label : 'قبل الضهر'}`,
    });
  }
  const sl = get('sleep');
  if (sl?.state === 'attn') {
    out.push({ id: 'sleep', why: `نومك ${hTxt(sl.v)} في المتوسط، والمطلوب ${fmtNum(cfg.sleepTarget)}`, act: `نام الساعة ${fmtHour(+String(cfg.sleepBed).split(':')[0])} وصحيان ثابت`, rule: `نوم ${fmtHour(+String(cfg.sleepBed).split(':')[0])}` });
  } else if (sl?.state === 'over') {
    out.push({ id: 'sleep', why: `نومك ${hTxt(sl.v)} في المتوسط، أكتر من الحد ${fmtNum(cfg.sleepMax)}`, act: `منبّه ثابت ${fmtHour(+String(cfg.sleepWake || '7').split(':')[0])} ومن غير نوم بعد الفجر`, rule: 'مفيش نوم بعد الفجر' });
  }
  const ph = get('phone');
  if (ph?.state === 'over') {
    if (phone?.total && phone.latePct >= 50 && phone.peak != null) {
      const from = (phone.peak + 23) % 24;
      out.push({ id: 'phone', why: `${ph.name} ${hTxt(ph.v)} في اليوم، و${fmtNum(phone.latePct)}٪ منه بعد ٥ العصر`, act: `الموبايل بره الأوضة من ${fmtHour(from)}`, rule: `الموبايل بره الأوضة من ${fmtHour(from)}` });
    } else {
      out.push({ id: 'phone', why: `${ph.name} ${hTxt(ph.v)} في اليوم، والحد ${fmtNum(cfg.screenLimit)}`, act: 'ساعة من غير موبايل كل يوم في نفس الميعاد', rule: 'ساعة من غير موبايل' });
    }
  }
  const wk = get('work');
  if (wk?.state === 'attn') out.push({ id: 'work', why: `الشغل ${hTxt(wk.v)} في اليوم، والمطلوب ${fmtNum(cfg.workTarget)}`, act: 'ابدأ بساعة شغل قبل الضهر', rule: 'ساعة شغل قبل الضهر' });
  const ln = get('learn');
  if (ln?.state === 'attn') {
    out.push(peak
      ? { id: 'learn', why: `التعلم ${hTxt(ln.v)} في اليوم، والتركيز ${fmtNum(cfg.deepTarget)}${peakWhy()}`, act: `ساعة تعلم ثابتة ${peak.label}`, rule: `ساعة تعلم ${peak.label}` }
      : { id: 'learn', why: `التعلم ${hTxt(ln.v)} في اليوم، والتركيز ${fmtNum(cfg.deepTarget)}`, act: 'ساعة تعلم ثابتة الصبح وإنت فايق', rule: 'ساعة تعلم الصبح' });
  }
  const hb = get('habits');
  if (habits && hb?.v != null && habits.total && hb.v < habits.total * 0.4) {
    const top = [...habits.rows].sort((a, b) => b.done - a.done).slice(0, 3).map((r) => r.n);
    out.push({ id: 'habits', why: `${nTxt(hb.v)} عادة في اليوم من ${fmtNum(habits.total)}`, act: `ركّز على ٣ بس لحد ما يثبتوا: ${top.join('، ')}`, rule: '' });
  }
  return out.slice(0, 3);
}

// ---------- القواعد ----------
/**
 * قواعد الأسبوع ده (اتكتبت على السبت اللي قبله). لو مفيش، آخر قواعد اتكتبت (لحد ٨ أسابيع لورا)، وتفضل شغالة.
 * src = السبت اللي التعديل بيتكتب فيه، inherited = القواعد جاية من أسبوع أقدم.
 */
export function rulesNow(days, today) {
  const sat = weekStart(today);
  const src = addDays(sat, -7);
  let next = weekNotes(days, src).next;
  let from = src;
  for (let j = 1; j <= 8 && !next.some((x) => x.trim()); j += 1) {
    from = addDays(src, -7 * j);
    next = weekNotes(days, from).next;
  }
  if (!next.some((x) => x.trim())) { next = Array.from({ length: NEXT_RULES }, () => ''); from = src; }
  const byKey = byKeyOf(days);
  const keys = Array.from({ length: 7 }, (_, i) => addDays(sat, i));
  const rules = next
    .map((t, i) => ({ i, t: t.trim() }))
    .filter((r) => r.t)
    .map((r) => {
      const cells = keys.map((k) => {
        if (k > today) return 'future';
        const v = byKey.get(k)?.rvt?.[r.i];
        return v === 2 ? 'done' : v === -1 ? 'no' : '';
      });
      return { ...r, cells, done: cells.filter((c) => c === 'done').length };
    });
  const passed = keys.filter((k) => k <= today).length;
  return {
    src, from, inherited: from !== src, next, keys, rules,
    done: sum(rules.map((r) => r.done)), possible: rules.length * passed,
    free: next.findIndex((x) => !x.trim()),
  };
}
