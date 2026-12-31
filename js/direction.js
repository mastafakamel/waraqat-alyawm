// direction.js — حسابات «اتجاهي»: ماشي صح ولا لأ؟ كل حاجة بتتحسب من جديد كل مرة الصفحة تترسم،
// فأي يوم أو خطوة أو عادة أو مجال جديد بيظهر فيها لوحده. مفيش كتابة هنا.
//
// ٣ أسئلة بالترتيب (العرض والخلاصة في summary.js وviews/direction.js):
// ١. المشاريع الشغّالة: وصلت فين قدام المفروض، و«توقّع»: لو كمّلت بنفس السرعة هتخلص إمتى.
// ٢. اللي بيحرّكهم (النوم، والتلفون، والشغل، والتعلم، والعادات، والصلاة): آخر كام يوم قدام نفس المدة اللي قبلها.
// ٣. اعمل إيه: ٣ اقتراحات بالكتير، محسوبة من ١ و٢.
//
// والمبدأ اللي فوق الكل (2026-12-09): الحاجات الصغيرة بتتجمّع، فالصفحة بتبدأ باللي اتجمّع في المدة (كام خطوة، وفي أنهي أيام).
//
// القواعد الـ ٣ بتتحفظ زي ما كانت في «مراجعة الأسبوع» (rvw.next على السبت اللي قبل الأسبوع، وrvt على كل يوم)،
// بس بتفضل شغالة لحد ما تغيّرها: لو الأسبوع ده مالوش قواعد، بناخد آخر قواعد اتكتبت.

import {
  normalizeSettings, allTimeCatMap, timeByCat, activeHabits, sleepTotal, prayerSummary, has,
  itemKind, itemStatus, evalGoal, goalTimeProgress, addDays, fmtNum, fmtHour, periodOf, durAr,
  dayKeyAt, DAY_START, projectMinDays, taskDay,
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
 * - oneEta: هتخلص إمتى لو عملت خطوة كل يوم من النهارده، للمشروع اللي ماشي أبطأ من كده بس (oneLate قدام المعاد).
 * - opts.keys / opts.prev: أيام المدة واللي قبلها، وبيرجع معاهم اللي اتجمّع فيهم (moves).
 */
export function projectsPace(goals, tasks, today, periods = [], opts = {}) {
  const all = goals || [];
  const per = periodOf(periods, today);
  return all
    .filter((p) => itemKind(p) === 'project' && itemStatus(p) === 'active')
    .sort(projOrder)
    .map((p) => {
      const parent = all.find((g) => String(g.id) === String(p.parentId || ''));
      const start = p.from || (p.at ? dayKeyAt(p.at, opts.settings?.dayStart ?? DAY_START) : today);
      const base = { id: p.id, t: p.t, short: shortName(p.t), goal: parent?.t || '', start, pri: !!p.pri, decOn: p.decOn || '' };
      if (p.m && p.m !== 'steps') {
        const ev = evalGoal(p, { days: opts.days || [], tasks, metrics: opts.metrics || [], today, settings: opts.settings });
        const cur = ev.cur ?? 0;
        const total = ev.target || 0;
        const expected = p.from && p.to ? r1((total * ev.timePct) / 100) : null;
        const gap = expected == null ? null : r1(expected - cur);
        const state = total && cur >= total ? 'done' : gap == null ? '' : gap <= 0.5 ? 'ok' : 'late';
        return {
          ...base, kind: 'num', cur, total, unit: ev.unit || '', expected, gap, state, due: p.to || null, eta: null, rate: null, next: '',
          oneEta: null, oneLate: null, ...moves(p, [], [], tasks, today, opts),
        };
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
      const ds = opts.settings?.dayStart ?? DAY_START;
      const doneDays = [...steps.filter((s) => s.done && s.doneOn).map((s) => s.doneOn), ...linked.filter((t) => t.done).map((t) => taskDay(t, ds)).filter(Boolean)];
      const dated = doneDays.length > 0;
      let rate;
      let rateWhy;
      if (dated && winDays >= RECENT_MIN) {
        rate = doneDays.filter((k) => k >= winFrom && k <= today).length / winDays;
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
      // بخطوة كل يوم: بتتقال بس لو إنت ماشي أبطأ من كده، وإلا هي نفس «بالسرعة دي»
      const oneEta = total && left > 0 && rate * 7 < 6.5 ? addDays(today, left) : null;
      const oneLate = oneEta && due ? daysBetween(due, oneEta) : null;
      return {
        ...base, kind: 'steps', cur, total, unit: 'خطوة', expected, gap, state, next,
        rate: r1(rate * 7), rateWhy, winDays, eta, due, dueWhy, lateDays, periodEnd: per?.to || null, afterPeriod,
        oneEta, oneLate, ...moves(p, steps, linked, tasks, today, opts),
      };
    });
}

/**
 * اللي اتجمّع في المشروع: كام خطوة في المدة (added) وفي اللي قبلها (addedPrev)، وكام في كل يوم (perDay)،
 * والأيام اللي اتعمل فيها أي حاجة فيه (minOn: خطوة، أو حد أدنى، أو مهمة مربوطة)، وآخر يوم خطوة (lastStep) وآخر يوم أي حاجة (lastMin).
 * الخطوات بقى ليها يوم من DONE_ON_FROM بس، فاللي قبله مابيتعدّش في المدة.
 */
function moves(p, steps, linked, tasks, today, opts) {
  const keys = opts.keys || [];
  const dayStart = opts.settings?.dayStart ?? DAY_START;
  const on = [
    ...steps.filter((s) => s.done && s.doneOn).map((s) => s.doneOn),
    ...linked.filter((t) => t.done).map((t) => taskDay(t, dayStart)).filter(Boolean),
  ].filter((k) => k <= today);
  const counted = on.filter((k) => k >= DONE_ON_FROM);
  const inKeys = (ks) => {
    const set = new Set(ks);
    return counted.filter((k) => set.has(k)).length;
  };
  const md = projectMinDays(p, tasks, dayStart);
  return {
    added: inKeys(keys),
    addedPrev: inKeys(opts.prev || []),
    perDay: keys.map((k) => counted.filter((x) => x === k).length),
    minOn: keys.map((k) => md.has(k)),
    lastStep: [...on].sort().pop() || '',
    lastMin: [...md].filter((k) => k <= today).sort().pop() || '',
  };
}

/**
 * «متقطعش السلسلة»: خانة لكل يوم في المدة. st = on (اتعمل فيه حاجة)، today (النهارده ولسه)،
 * nodata (قبل DONE_ON_FROM، مالوش سجل)، '' (ماتعملش). n = كام خطوة.
 * لو المدة أطول من ١٤ يوم، الخانة بتبقى أسبوع (من السبت)، وk أول يوم منه جوه المدة.
 */
export function chainOf(p, keys, today) {
  const cells = keys.map((k, i) => {
    if (k < DONE_ON_FROM) return { k, n: 0, st: 'nodata' };
    const n = p.perDay?.[i] || 0;
    return { k, n, st: n || p.minOn?.[i] ? 'on' : k === today ? 'today' : '' };
  });
  if (keys.length <= 14) return { weekly: false, cells };
  const weeks = new Map();
  for (const c of cells) {
    const w = weekStart(c.k);
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(c);
  }
  return {
    weekly: true,
    cells: [...weeks.values()].map((cs) => {
      const known = cs.filter((c) => c.st !== 'nodata');
      const on = known.filter((c) => c.st === 'on').length;
      let st = '';
      if (!known.length) st = 'nodata';
      else if (on) st = 'on';
      else if (cs.some((c) => c.k === today)) st = 'today';
      return { k: cs[0].k, n: sum(known.map((c) => c.n)), on, of: known.length, st };
    }),
  };
}

/**
 * شريط المشروع في «اليوم» لحد اليوم المفتوح day: كام خطوة (cur من total)، وكام منهم الأسبوع ده (week، من السبت).
 * الخطوة اللي مالهاش يوم بتتحسب قديمة. null لو المشروع مالوش خطوات.
 */
export function stepsNow(p, tasks = [], day, dayStart = DAY_START) {
  if (!p || (p.m && p.m !== 'steps')) return null;
  const steps = Array.isArray(p.steps) ? p.steps : [];
  const linked = (tasks || []).filter((t) => String(t.goalId || '') === String(p.id));
  const total = steps.length + linked.length;
  if (!total) return null;
  const done = [
    ...steps.filter((s) => s.done).map((s) => s.doneOn || ''),
    ...linked.filter((t) => t.done).map((t) => taskDay(t, dayStart)),
  ].filter((k) => !k || k <= day);
  const from = weekStart(day);
  return { total, cur: done.length, week: done.filter((k) => k && k >= from).length };
}

// ---------- ٢. اللي بيحرّكهم ----------
/** يوم «كامل» في الوقت: ٤ ساعات أو أكتر متسجلة غير النوم (نفس قاعدة «عادتك» ومراجعة الأسبوع). */
const isFull = (tb) => tb.total - (tb.by.sleep || 0) >= 4;

const DRV_IDS = ['sleep', 'phone', 'work', 'learn', 'habits', 'prayers'];

/**
 * رقم كل يوم في المدة لكل حاجة، وnull لو اليوم ده مادخلش: النوم من «نمت/صحيت»، والتلفون والشغل والتعلم
 * من الأيام الكاملة بس، والعادات لو اتسجلت فيه عادة، والصلاة لو اتسجلت.
 */
export function driverDays(days, keys, settings) {
  const cfg = normalizeSettings(settings);
  const map = allTimeCatMap(cfg);
  const byKey = byKeyOf(days);
  const hs = activeHabits(cfg);
  const out = { sleep: [], phone: [], work: [], learn: [], habits: [], prayers: [], habitsTotal: hs.length };
  for (const k of keys) {
    const d = byKey.get(k);
    if (!d) {
      for (const id of DRV_IDS) out[id].push(null);
      continue;
    }
    const sl = sleepTotal(d);
    out.sleep.push(sl != null ? sl / 60 : null);
    const tb = timeByCat(d, cfg);
    const full = isFull(tb);
    out.phone.push(full ? sum(Object.entries(tb.by).filter(([c]) => timeGroup(c, map) === 'p').map(([, h]) => h)) : null);
    out.work.push(full ? tb.by.work || 0 : null);
    out.learn.push(full ? tb.by.learn || 0 : null);
    out.habits.push(hs.some((h) => has(d[h.k])) ? hs.filter((h) => d[h.k] === 2).length : null);
    out.prayers.push(has(d.prayers) || has(d.salah) ? prayerSummary(d).count : null);
  }
  return out;
}

/** المتوسط من أرقام الأيام (اللي مش null بس)، وعدد الأيام اللي دخلت فيه. */
function statsOf(pd) {
  const pack = (a) => {
    const v = a.filter((x) => x != null);
    return { v: v.length ? r1(avg(v)) : null, n: v.length };
  };
  const out = { habitsTotal: pd.habitsTotal };
  for (const id of DRV_IDS) out[id] = pack(pd[id]);
  return out;
}

/** أرقام مدة واحدة: متوسط كل حاجة في الأيام اللي اتسجلت فيها، وعدد الأيام اللي دخلت في كل متوسط. */
export function windowStats(days, keys, settings) {
  return statsOf(driverDays(days, keys, settings));
}

/**
 * حالة رقم واحد قدام المطلوب (للمتوسط ولعمود اليوم): ok تمام، attn أقل، over عدّى الحد، '' مالوش مطلوب (العادات والتعلم).
 */
export function stateOf(id, v, settings) {
  if (v == null) return '';
  const cfg = normalizeSettings(settings);
  if (id === 'sleep') return v > cfg.sleepMax ? 'over' : v >= cfg.sleepTarget - 0.25 ? 'ok' : 'attn';
  if (id === 'phone') return v > cfg.screenLimit ? 'over' : 'ok';
  // التعلم مالوش مطلوب: «التركيز العميق» جزء من الشغل، ومقارنة التعلم بيه كانت بتقول إنك ناقص وإنت مش ناقص (2026-12-25)
  if (id === 'habits' || id === 'learn') return '';
  if (id === 'prayers') return v >= 4.5 ? 'ok' : 'attn';
  return v >= cfg.workTarget - 0.25 ? 'ok' : 'attn';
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
  const pd = driverDays(days, keys, cfg);
  const now = statsOf(pd);
  const before = windowStats(days, prevKeys, cfg);
  const rows = [
    { id: 'sleep', name: 'النوم', unit: 'h', target: cfg.sleepTarget, max: cfg.sleepMax, tlabel: `المطلوب ${fmtNum(cfg.sleepTarget)} لـ ${fmtNum(cfg.sleepMax)}` },
    { id: 'phone', name: names.p, unit: 'h', target: cfg.screenLimit, tlabel: `الحد ${fmtNum(cfg.screenLimit)}` },
    { id: 'work', name: 'الشغل', unit: 'h', target: cfg.workTarget, tlabel: `المطلوب ${fmtNum(cfg.workTarget)}` },
    { id: 'learn', name: 'التعلم', unit: 'h', target: null, tlabel: 'ساعات' },
    { id: 'habits', name: 'العادات', unit: 'n', target: null, tlabel: `من ${fmtNum(now.habitsTotal)}` },
    { id: 'prayers', name: 'الصلاة', unit: 'n', target: 5, tlabel: 'من ٥' },
  ];
  for (const r of rows) {
    const a = now[r.id];
    const b = before[r.id];
    r.v = a.v;
    r.days = a.n;
    r.prev = b.v;
    r.prevDays = b.n;
    r.series = pd[r.id];
    if (r.id === 'habits') r.of = now.habitsTotal;
    // الحالة قدام المطلوب
    r.state = stateOf(r.id, r.v, cfg);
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

// ---------- ٣. اعمل إيه ----------
/**
 * ٣ اقتراحات بالكتير، الأهم الأول: المشروع الواقف، وبعدين النوم والتلفون لو بره المطلوب، وبعدين الشغل والتعلم والعادات.
 * بتظهر في «تجربة الأسبوع» لما تدوس «غيّرها» أو لما مايبقاش عندك تجربة (2026-12-25).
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
  const p = projects.find((x) => x.state === 'stopped');
  if (p) {
    const when = peak ? ` ${peak.label}` : '';
    out.push({
      id: `p:${p.id}`,
      why: `${p.short} مافيهوش ولا خطوة من فترة${peakWhy()}`,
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
      const from = lateFrom(phone, cfg.dayStart);
      out.push({ id: 'phone', why: `${ph.name} ${hTxt(ph.v)} في اليوم، و${fmtNum(phone.latePct)}٪ منه بعد ٥ العصر`, act: `الموبايل بره الأوضة من ${fmtHour(from)}`, rule: `الموبايل بره الأوضة من ${fmtHour(from)}` });
    } else {
      out.push({ id: 'phone', why: `${ph.name} ${hTxt(ph.v)} في اليوم، والحد ${fmtNum(cfg.screenLimit)}`, act: 'ساعة من غير موبايل كل يوم في نفس الميعاد', rule: 'ساعة من غير موبايل' });
    }
  }
  const wk = get('work');
  if (wk?.state === 'attn') out.push({ id: 'work', why: `الشغل ${hTxt(wk.v)} في اليوم، والمطلوب ${fmtNum(cfg.workTarget)}`, act: 'ابدأ بساعة شغل قبل الضهر', rule: 'ساعة شغل قبل الضهر' });
  const ln = get('learn');
  if (ln?.trend === 'worse') {
    const why = `التعلم ${hTxt(ln.v)} في اليوم، وكان ${hTxt(ln.prev)}`;
    out.push(peak
      ? { id: 'learn', why: `${why}${peakWhy()}`, act: `ساعة تعلم ثابتة ${peak.label}`, rule: `ساعة تعلم ${peak.label}` }
      : { id: 'learn', why, act: 'ساعة تعلم ثابتة الصبح وإنت فايق', rule: 'ساعة تعلم الصبح' });
  }
  const hb = get('habits');
  if (habits && hb?.v != null && habits.total && hb.v < habits.total * 0.4) {
    const top = [...habits.rows].sort((a, b) => b.done - a.done).slice(0, 3).map((r) => r.n);
    out.push({ id: 'habits', why: `${nTxt(hb.v)} عادة في اليوم من ${fmtNum(habits.total)}`, act: `ركّز على ٣ بس لحد ما يثبتوا: ${top.join('، ')}`, rule: '' });
  }
  return out.slice(0, 3);
}

/**
 * «الموبايل بره الأوضة من …»: ساعة قبل أكتر ساعة تلفون **بعد ٥ العصر** (والسبب جنبه «X٪ منه بعد ٥ العصر»).
 * كانت أكتر ساعة في اليوم كله، فطلعت «من ٢ م» لما الذروة كانت ٣ العصر. ومش قبل ٥ أبداً.
 */
function lateFrom(phone, dayStart = DAY_START) {
  const isLate = (h) => h >= 17 || h < dayStart;
  let pk = phone.peak;
  if (Array.isArray(phone.hours) && Array.isArray(phone.byHour)) {
    let best = 0;
    phone.hours.forEach((h, i) => {
      if (isLate(h) && phone.byHour[i] > best) {
        best = phone.byHour[i];
        pk = h;
      }
    });
  }
  if (!isLate(pk)) return 17;
  return pk >= 17 ? Math.max(17, pk - 1) : (pk + 23) % 24;
}

// ---------- القواعد ----------
/**
 * قواعد الأسبوع ده (اتكتبت على السبت اللي قبله). لو مفيش، آخر قواعد اتكتبت (لحد ٨ أسابيع لورا)، وتفضل شغالة.
 * src = السبت اللي التعديل بيتكتب فيه، inherited = القواعد جاية من أسبوع أقدم.
 */
export function rulesNow(days, today) {
  const sat = weekStart(today);
  const src = addDays(sat, -7);
  // اختار أحدث تغيير صريح، حتى لو كان من شهور. الإيقاف الصريح يمنع رجوع تجربة أقدم.
  const latest = (days || []).filter(d => d.key <= src &&
    (d.data?.rvw?.stop || (Array.isArray(d.data?.rvw?.next) && d.data.rvw.next.some(x => String(x || '').trim()))))
    .sort((a, b) => b.key.localeCompare(a.key))[0];
  const from = latest?.key || src;
  const next = latest?.data.rvw.stop ? Array.from({ length: NEXT_RULES }, () => '')
    : weekNotes(days, from).next;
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

/**
 * تجربة الأسبوع (2026-12-15): تجربة واحدة كأساس، وهي أول قاعدة في قواعد الأسبوع (rulesNow).
 * بتتعد بصراحة على الأيام اللي فاتت من الأسبوع: نجحت، وما نفعتش، ومن غير تسجيل (عمره ما يتحسب «ما نفعتش»).
 * change: بعد ٣ «ما نفعتش» ومفيش ولا نجاح، التطبيق بيسألك تغيّرها. ومفيش حاجة بتتغيّر لوحدها.
 * extra: القواعد التانية من أيام الـ ٣ قواعد، بتفضل تتقري وتتعلّم، بس مش هي التجربة.
 */
export function experimentOf(rn) {
  const r = rn?.rules?.[0];
  if (!r) return null;
  const passed = r.cells.filter((c) => c !== 'future');
  const done = passed.filter((c) => c === 'done').length;
  const no = passed.filter((c) => c === 'no').length;
  return { i: r.i, t: r.t, cells: r.cells, done, no, none: passed.length - done - no, change: no >= 3 && done === 0, extra: rn.rules.slice(1) };
}

/** «نجحت ٢، ما نفعتش ٣، من غير تسجيل ١». الصفر بالكلام (الصفر العربي شكله نقطة). */
export function experimentLine(ex) {
  if (!ex) return '';
  const n = (x) => (x ? fmtNum(x) : 'صفر');
  return `نجحت ${n(ex.done)}، ما نفعتش ${n(ex.no)}، من غير تسجيل ${n(ex.none)}`;
}

// ---------- لتقرير الذكاء الاصطناعي: اللي اتجمّع في كل مشروع ----------
const cut = (s, m) => (s.length > m ? `${s.slice(0, m - 1)}…` : s);
const stepsEn = (n) => (n === 1 ? 'خطوة واحدة' : n === 2 ? 'خطوتين' : `${n} ${n <= 10 ? 'خطوات' : 'خطوة'}`);

/**
 * سطور بتتضاف للملخص اللي بيتبعت لتقرير الذكاء الاصطناعي (js/ai.js). لكل مشروع شغّال بخطوات:
 * كام خطوة في المدة (يوم واحد لليومي، و٧ للأسبوعي) وقدام نفس المدة اللي قبلها، وفي كام يوم
 * اتعمل فيه حاجة (خطوة أو حد أدنى)، ووصل فين، والخطوة الجاية. بنفس حسابات الصفحة (projectsPace
 * وchainOf)، فالتقرير والصفحة بيقولوا نفس الأرقام. الأرقام إنجليزي زي باقي الملخص.
 * null لو مفيش مشروع بخطوات.
 */
export function stepsDigestLines(goals, tasks, endKey, n, opts = {}) {
  const keys = Array.from({ length: n }, (_, i) => addDays(endKey, i - n + 1));
  const prev = Array.from({ length: n }, (_, i) => addDays(endKey, i - 2 * n + 1));
  const ps = projectsPace(goals, tasks, endKey, opts.periods || [], { ...opts, keys, prev })
    .filter((p) => p.kind === 'steps' && p.total);
  if (!ps.length) return null;
  const dated = keys.filter((k) => k >= DONE_ON_FROM).length;
  const cmp = prev[0] >= DONE_ON_FROM; // المدة اللي قبلها كلها ليها تاريخ
  const lines = ps.map((p) => {
    const parts = [];
    if (n === 1) {
      parts.push(p.added ? `خلّص ${stepsEn(p.added)} في اليوم ده` : 'ولا خطوة في اليوم ده');
    } else {
      parts.push(`${p.added ? `ضاف ${stepsEn(p.added)}` : 'ولا خطوة'} في آخر ${n} أيام${cmp ? ` (والـ ${n} اللي قبلها ${p.addedPrev})` : ''}`);
      if (dated) parts.push(`اتعمل فيه حاجة في ${chainOf(p, keys, endKey).cells.filter((c) => c.st === 'on').length} يوم من ${dated}`);
    }
    if (!p.added && p.lastStep) parts.push(`آخر خطوة يوم ${p.lastStep}`);
    parts.push(`وصل ${p.cur} من ${p.total}`);
    if (p.next) parts.push(`الجاية: «${cut(p.next, 80)}»`);
    return `- ${cut(p.t, 80)}: ${parts.join('، ')}`;
  });
  const note = keys[0] < DONE_ON_FROM ? ` (الخطوات ليها تاريخ من ${DONE_ON_FROM} بس)` : '';
  return { head: `اللي اتجمّع في المشاريع الشغّالة، خطوة خطوة${note}:`, lines };
}
