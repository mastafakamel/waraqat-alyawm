// week.js — حسابات الأيام: افتراضياً أسبوع من السبت للجمعة، وأي دالة بتاخد keys بتشتغل على أي مدة (زي «اتجاهي»).
// كل حاجة هنا بتتحسب من الأيام المتسجلة، ومفيش كتابة.
//
// البيانات الجديدة اللي الصفحة بتكتبها كلها في مستندات الأيام (اتكتبت لما المزامنة كانت بتقبل
// day/* و list/<أسامي معروفة> بس. من 2026-12-09 بتقبل أي list/<اسم>):
// - day/<السبت>.rvw = { n: { map, phone, time, plan, habits }, next: ['', '', ''] }
//     n: «كان المفروض» اللي كتبته في مراجعة الأسبوع ده. next: الـ ٣ حاجات للأسبوع اللي بعده.
// - day/<أي يوم>.rvt = { '0': 2, '2': -1 }: علامة كل حاجة من الـ ٣ في اليوم ده (2 اتعملت، -1 لأ).

import {
  normalizeSettings, allTimeCatMap, dayHoursFor, periodHoursFor, periodsFor, hourSlots, satWeekKeys, addDays,
  timeByCat, activeHabits, activeTimeCats, itemKind, itemStatus, evalGoal, goalTimeProgress, keyOf, shortDate, fmtNum, taskDay,
} from './logic.js';

export const WEEK_DAYS = ['السبت', 'الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة'];
/** أقسام «كان المفروض» بالترتيب. */
export const REVIEW_SECTIONS = ['map', 'phone', 'time', 'plan', 'habits'];
/** عدد الحاجات اللي بتتكتب للأسبوع الجاي. */
export const NEXT_RULES = 3;

// مجموعات «يومك بالنص ساعة» من لون المجال، عشان أي مجال جديد بنفس اللون يدخل لوحده:
// s نوم، p تلفون وتشتيت (لون التشتيت)، w شغل وتعلم ودين، o الباقي.
const GROUP_OF_COLOR = { sleep: 's', distract: 'p', work: 'w', learn: 'w', deen: 'w' };
export const TIME_GROUPS = ['s', 'p', 'w', 'o'];

const byKeyOf = (days) => new Map((days || []).map((x) => [x.key, x.data || {}]));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const r1 = (n) => Math.round(n * 10) / 10;
function daysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
}

/** السبت بتاع الأسبوع اللي فيه key. */
export function weekStart(key) {
  return satWeekKeys(key)[0];
}

/** «من السبت ٢٩ نوف للجمعة ٥ ديس» */
export function weekLabel(sat) {
  return `من السبت ${shortDate(sat)} للجمعة ${shortDate(addDays(sat, 6))}`;
}

/** مجموعة المجال: 's' أو 'p' أو 'w' أو 'o'، أو '' لو مفيش مجال (أو مجال مش معروف). */
export function timeGroup(cat, catMap) {
  if (!cat) return '';
  const c = catMap.get(cat);
  if (!c) return '';
  return GROUP_OF_COLOR[c.color || c.id] || 'o';
}

/** أسامي المجموعات من مجالاتك: «تلفون وتشتيت»، «شغل وتعلم ودين»… والباقي «الباقي». */
export function groupNames(settings) {
  const cfg = normalizeSettings(settings);
  const map = allTimeCatMap(cfg);
  const names = { s: [], p: [], w: [] };
  for (const c of activeTimeCats(cfg)) {
    const g = timeGroup(c.id, map);
    if (names[g]) names[g].push(c.name);
  }
  const join = (xs, def) => (xs.length ? xs.join(' و') : def);
  return { s: join(names.s, 'نوم'), p: join(names.p, 'تلفون'), w: join(names.w, 'شغل وتعلم'), o: 'الباقي' };
}

/**
 * يومك بالنص ساعة: ٧ صفوف (السبت للجمعة)، كل صف ٤٨ نص ساعة بترتيب اليوم المنطقي.
 * كل خانة { g, c, t }: المجموعة والمجال والملاحظة. full = اليوم فيه ٤ ساعات أو أكتر غير النوم
 * (نفس قاعدة «عادتك» في الوقت)، والأيام دي بس هي اللي بتدخل في متوسط «في اليوم».
 */
export function weekMap(days, sat, settings, keys = satWeekKeys(sat)) {
  const cfg = normalizeSettings(settings);
  const map = allTimeCatMap(cfg);
  const hours = dayHoursFor(cfg.dayStart);
  const byKey = byKeyOf(days);
  const rows = keys.map((key) => {
    const d = byKey.get(key) || {};
    const hrs = d.hrs && typeof d.hrs === 'object' ? d.hrs : {};
    const slots = hours.flatMap((h) => {
      const e = hrs[String(h)];
      if (!e || typeof e !== 'object') return [{ g: '', c: '', t: '' }, { g: '', c: '', t: '' }];
      return hourSlots(e).map(({ c, t }) => {
        const g = timeGroup(c, map);
        return { g, c: g ? c : '', t: t || '' };
      });
    });
    const by = { s: 0, p: 0, w: 0, o: 0 };
    for (const x of slots) if (x.g) by[x.g] += 0.5;
    const logged = by.s + by.p + by.w + by.o;
    const tb = timeByCat(d, cfg);
    return { key, slots, by, logged, full: tb.total - (tb.by.sleep || 0) >= 4 };
  });
  return { rows, hours, midnight: hours.indexOf(0) * 2 };
}

/** التلفون: ساعاته في كل ساعة من اليوم (مجموع الأسبوع)، وفي كل فترة، وكام في المية منه بعد ٥ العصر. */
export function phoneWeek(days, sat, settings, wm = weekMap(days, sat, settings)) {
  const cfg = normalizeSettings(settings);
  const { rows, hours } = wm;
  const byHour = hours.map((h, i) => sum(rows.map((r) => (r.slots[i * 2].g === 'p' ? 0.5 : 0) + (r.slots[i * 2 + 1].g === 'p' ? 0.5 : 0))));
  const total = sum(byHour);
  const at = (h) => byHour[hours.indexOf(h)] || 0;
  const pNames = periodsFor(cfg.dayStart);
  const periods = periodHoursFor(cfg.dayStart).map((hs, i) => {
    const v = sum(hs.map(at));
    return { id: pNames[i][0], name: pNames[i][1], hint: pNames[i][2], hours: v, pct: total ? Math.round((v / total) * 100) : 0 };
  });
  const late = periods[2].hours + periods[3].hours;
  const full = rows.filter((r) => r.full);
  const peak = total ? hours[byHour.indexOf(Math.max(...byHour))] : null;
  return {
    hours, byHour, total, peak,
    perDay: full.length ? r1(sum(full.map((r) => r.by.p)) / full.length) : null,
    fullDays: full.length,
    periods,
    latePct: total ? Math.round((late / total) * 100) : 0,
  };
}

/**
 * متوسط اليوم في كل مجال (من الأيام الكاملة بس) قدام المطلوب منك:
 * النوم قدام المطلوب والحد، والشغل قدام هدف الشغل، والتعلم قدام هدف التركيز، والتلفون والتشتيت مع بعض قدام حد الموبايل.
 */
export function weekTime(days, sat, settings, keys = satWeekKeys(sat)) {
  const cfg = normalizeSettings(settings);
  const map = allTimeCatMap(cfg);
  const names = groupNames(cfg);
  const byKey = byKeyOf(days);
  const full = [];
  for (const key of keys) {
    const d = byKey.get(key);
    if (!d) continue;
    const tb = timeByCat(d, cfg);
    if (tb.total - (tb.by.sleep || 0) >= 4) full.push(tb.by);
  }
  const n = full.length;
  if (!n) return { n: 0, rows: [], met: 0, withTarget: 0 };
  const tot = {};
  for (const by of full) for (const [c, h] of Object.entries(by)) tot[c] = (tot[c] || 0) + h;
  const rows = [];
  let phone = null;
  for (const [c, h] of Object.entries(tot)) {
    const cat = map.get(c);
    if (timeGroup(c, map) === 'p') {
      if (!phone) {
        phone = { id: 'phone', name: names.p, color: 'distract', hours: 0, target: cfg.screenLimit, kind: 'max', tlabel: `الحد ${fmtNum(cfg.screenLimit)}` };
        rows.push(phone);
      }
      phone.hours += h;
      continue;
    }
    const row = { id: c, name: cat?.name || c, color: cat?.color || c, hours: h };
    if (c === 'sleep') Object.assign(row, { target: cfg.sleepTarget, max: cfg.sleepMax, kind: 'range', tlabel: `المطلوب ${fmtNum(cfg.sleepTarget)}` });
    else if (c === 'work') Object.assign(row, { target: cfg.workTarget, kind: 'min', tlabel: `الهدف ${fmtNum(cfg.workTarget)}` });
    else if (c === 'learn') Object.assign(row, { target: cfg.deepTarget, kind: 'min', tlabel: `التركيز ${fmtNum(cfg.deepTarget)}` });
    rows.push(row);
  }
  for (const r of rows) {
    r.hours = r1(r.hours / n);
    if (!r.kind) r.state = '';
    else if (r.kind === 'max') r.state = r.hours > r.target ? 'over' : 'ok';
    else if (r.kind === 'range') r.state = r.hours > r.max ? 'over' : r.hours >= r.target - 0.25 ? 'ok' : 'attn';
    else r.state = r.hours >= r.target - 0.25 ? 'ok' : 'attn';
  }
  rows.sort((a, b) => b.hours - a.hours);
  const withT = rows.filter((r) => r.kind);
  return { n, rows, met: withT.filter((r) => r.state === 'ok').length, withTarget: withT.length };
}

/**
 * المشاريع الشغّالة: وصلت فين قدام المفروض لحد آخر الأسبوع (أو النهارده لو الأسبوع لسه ماخلصش).
 * مشروع الخطوات من غير ميعاد نهاية: المفروض خطوة كل يوم من أول يوم فيه (from، أو يوم ما اتعمل).
 * والخطوة اللي اتعلّم عليها بعد آخر الأسبوع مابتتحسبش فيه (doneOn بيتسجل من ٣ ديسمبر وطالع).
 */
export function weekPlan(goals, tasks, days, sat, settings, metrics = [], today = sat) {
  const fri = addDays(sat, 6);
  const end = today < fri ? today : fri;
  const projects = (goals || [])
    .filter((p) => itemKind(p) === 'project' && itemStatus(p) === 'active')
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.f ? 1 : 0) - (a.f ? 1 : 0) || (b.at || 0) - (a.at || 0));
  return projects.map((p) => {
    const start = p.from || (p.at ? keyOf(new Date(p.at)) : null);
    let cur;
    let total;
    let unit;
    let week = null;
    let expected = null;
    let pace = '';
    if (!p.m || p.m === 'steps') {
      const steps = Array.isArray(p.steps) ? p.steps : [];
      const linked = (tasks || []).filter((t) => String(t.goalId || '') === String(p.id));
      total = steps.length + linked.length;
      cur = steps.filter((s) => s.done && (!s.doneOn || s.doneOn <= end)).length + linked.filter((t) => t.done && taskDay(t, settings?.dayStart) <= end).length;
      // المهمة المربوطة خطوة زيها: من غيرها أسبوع كله مهام كان بيتقال عليه «واقف»
      const doneDays = [...steps.filter((s) => s.done).map((s) => s.doneOn), ...linked.filter((t) => t.done).map((t) => taskDay(t, settings?.dayStart))].filter(Boolean);
      if (doneDays.length) week = doneDays.filter((k) => k >= sat && k <= end).length;
      unit = 'خطوة';
      if (!total) {
        // مشروع من غير خطوات لسه: مفيش «مفروض» نقارن بيه
      } else if (start && p.to) {
        expected = Math.round((total * goalTimeProgress({ from: start, to: p.to }, end).timePct) / 100);
        pace = `لحد ${shortDate(p.to)}`;
      } else if (start) {
        expected = Math.min(total, Math.max(0, daysBetween(start, end) + 1));
        pace = 'خطوة كل يوم';
      }
    } else {
      const ev = evalGoal(p, { days: (days || []).filter((d) => d.key <= end), tasks, metrics, today: end, settings });
      cur = ev.cur ?? 0;
      total = ev.target;
      unit = ev.unit || '';
      if (p.from && p.to) {
        expected = r1((ev.target * ev.timePct) / 100);
        pace = `لحد ${shortDate(p.to)}`;
      }
    }
    const gap = expected == null ? null : r1(expected - cur);
    let state = '';
    if (gap != null) state = gap <= 0.5 ? 'ok' : week === 0 ? 'stopped' : 'late';
    return { id: p.id, t: p.t, cur, total, unit, week, expected, gap, pace, state };
  });
}

const HABIT_CELL = { 2: 'done', 1: 'part', '-1': 'no' };

/**
 * العادات: صف لكل عادة شغّالة، وخانة لكل يوم: done تم، part جزئي، no «لأ»، '' ماتسجلتش، future لسه ماجاش.
 * avg = متوسط اللي اتعمل في اليوم من الأيام اللي عدّت.
 */
export function weekHabits(days, sat, settings, today = addDays(sat, 6), keys = satWeekKeys(sat)) {
  const cfg = normalizeSettings(settings);
  const hs = activeHabits(cfg);
  const byKey = byKeyOf(days);
  const passed = keys.filter((k) => k <= today);
  const rows = hs.map((h) => {
    const cells = keys.map((k) => (k > today ? 'future' : HABIT_CELL[byKey.get(k)?.[h.k]] || ''));
    return { k: h.k, n: h.n, cells, done: cells.filter((c) => c === 'done').length };
  });
  const perDay = keys.map((k, i) => (k > today ? null : rows.filter((r) => r.cells[i] === 'done').length));
  const doneAll = sum(rows.map((r) => r.done));
  const ranked = [...rows].sort((a, b) => b.done - a.done);
  return {
    keys, rows, perDay, total: hs.length, passed: passed.length,
    avg: passed.length ? r1(doneAll / passed.length) : 0,
    best: ranked.length && ranked[0].done ? ranked[0] : null,
    never: rows.filter((r) => !r.done && passed.length),
  };
}

/** «كان المفروض» اللي اتكتب في مراجعة الأسبوع ده، والـ ٣ حاجات اللي اتكتبت للأسبوع الجاي. */
export function weekNotes(days, sat) {
  const r = byKeyOf(days).get(sat)?.rvw || {};
  const next = Array.from({ length: NEXT_RULES }, (_, i) => (typeof r.next?.[i] === 'string' ? r.next[i] : ''));
  return { n: r.n && typeof r.n === 'object' ? r.n : {}, next };
}

/** يبني rvw جديد بعد تعديل ملاحظة قسم (sec) أو حاجة من الـ ٣ (rule): القيم الفاضية بتتشال. */
export function patchReview(rvw, { sec, rule, value }) {
  const cur = rvw && typeof rvw === 'object' ? rvw : {};
  const n = { ...(cur.n || {}) };
  const next = Array.from({ length: NEXT_RULES }, (_, i) => (typeof cur.next?.[i] === 'string' ? cur.next[i] : ''));
  const v = String(value ?? '');
  if (sec) {
    if (v.trim()) n[sec] = v;
    else delete n[sec];
  }
  if (rule != null) next[+rule] = v;
  const out = {};
  if (Object.keys(n).length) out.n = n;
  if (next.some((x) => x.trim())) out.next = next;
  else if (rule != null) out.stop = true;
  return Object.keys(out).length ? out : '';
}

/**
 * الـ ٣ حاجات بتاعة الأسبوع ده (اتكتبوا في مراجعة الأسبوع اللي قبله) وعلامة كل يوم:
 * done اتعملت، no لأ، '' لسه متعلّمش عليها، future لسه ماجاش.
 */
export function weekRules(days, sat, today = addDays(sat, 6)) {
  const byKey = byKeyOf(days);
  const { next } = weekNotes(days, addDays(sat, -7));
  const keys = satWeekKeys(sat);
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
  return { keys, rules, done: sum(rules.map((r) => r.done)), possible: rules.length * passed };
}

/** الدوس على علامة حاجة في يوم: فاضية ← اتعملت ← لأ ← فاضية. */
export const cycleRule = (v) => (v === 2 ? -1 : v === -1 ? '' : 2);

/** rvt جديد لليوم بعد ما علامة الحاجة رقم i اتغيّرت. */
export function patchRuleTick(rvt, i, v) {
  const out = { ...(rvt && typeof rvt === 'object' ? rvt : {}) };
  if (v === '' || v == null) delete out[i];
  else out[i] = v;
  return Object.keys(out).length ? out : '';
}
