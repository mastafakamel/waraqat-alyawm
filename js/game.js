// game.js — اللعبة (2026-12-22): خريطة اليوم بمحطاتها، والنقط، والمستوى، والسلسلة، والدروع، والشارات.
// قرار مصطفى يوم ٢٢ ديسمبر: «لعبة كاملة»، وده بيغيّر سطر «مفيش نقط ولا سلسلة» اللي اتقرر ١٥ ديسمبر.
// كل حاجة هنا **بتتحسب من التاريخ المسجّل** ومابتتخزنش: مفيش بيانات جديدة تتزامن، والنقط مابتتعدّش مرتين
// لو دست كذا مرة، ولو عدّلت يوم قديم الرقم بيتصلّح لوحده.
// والصلاة مالهاش نقط: بتظهر في الخريطة كمعلومة بس (اختيار هادي، ويتغيّر من NO_XP لو حبيت).

import {
  normalizeSettings, addDays, dayKeyAt, has, timeByCat, activeHabits, prayerSummary, wakeVerdict,
  projectMinDays, DAY_START, fmtNum,
} from './logic.js';

// ---------- النقط ----------
export const XP = {
  wake: 10, wakeOn: 10, next: 30, min: 20, step: 15, task: 5, hour: 1, habit: 5, habitPart: 2, close: 30, won: 20, clear: 30,
};

/** المحطات الخمسة بالترتيب، ونسخة «وقتك ضيق؟» للمحطتين ٤ و٥. */
export const STATIONS = [
  { id: 'wake', name: 'الصحيان', icon: 'alarm' },
  { id: 'next', name: 'الحاجة الجاية', icon: 'flag' },
  { id: 'min', name: 'الحد الأدنى', icon: 'shield' },
  { id: 'day', name: 'على مدار اليوم', icon: 'clock', rescue: { name: 'الصلاة', icon: 'quran' } },
  { id: 'close', name: 'القفلة', icon: 'moon', rescue: { name: 'النوم', icon: 'moon' } },
];

const isProject = (g) => g?.kind === 'project';
const createdDay = (p, dayStart) => (p?.at ? dayKeyAt(p.at, dayStart) : '');
const taskDay = (t, dayStart) => t?.dDay || (t?.dAt ? dayKeyAt(t.dAt, dayStart) : '');

/**
 * الحاجات اللي بتتحسب مرة واحدة لكل الأيام: أيام الحد الأدنى لكل مشروع، والخطوات والمهام بيومها.
 * active: المشاريع الشغّالة دلوقتي (اللي «يومك كسبان» بيتحسب عليها).
 */
function prep({ goals = [], tasks = [], settings, active = [] }) {
  const cfg = normalizeSettings(settings);
  const ds = cfg.dayStart ?? DAY_START;
  const projects = (goals || []).filter(isProject);
  const minDays = new Map(projects.map((p) => [String(p.id), projectMinDays(p, tasks, ds)]));
  const act = (active || []).filter(Boolean).map((p) => ({
    from: createdDay(p, ds), days: minDays.get(String(p.id)) || projectMinDays(p, tasks, ds),
  }));
  const steps = new Map();
  for (const p of projects) for (const s of p.steps || []) if (s?.done && s.doneOn) steps.set(s.doneOn, (steps.get(s.doneOn) || 0) + 1);
  const doneTasks = new Map();
  for (const t of tasks || []) {
    const k = t?.done ? taskDay(t, ds) : '';
    if (k) doneTasks.set(k, (doneTasks.get(k) || 0) + 1);
  }
  return { cfg, projects, minDays, act, steps, doneTasks };
}

/** «يومك كسبان» في يوم k: المشاريع الشغّالة اللي كانت موجودة يومها، والحد الأدنى اتعمل فيهم كلهم. */
function wonOn(k, P) {
  const req = P.act.filter((a) => !a.from || a.from <= k);
  return req.length > 0 && req.every((a) => a.days.has(k));
}

const anyMin = (k, P) => [...P.minDays.values()].some((set) => set.has(k));

/** حالة كل محطة في يوم k. prev = اليوم اللي قبله (عشان نعرف كان فيه أولوية للنهارده ولا لأ). */
export function stationsOn(k, d = {}, prev = {}, P, { today = k } = {}) {
  const rescue = !!d?.rescue;
  const tb = timeByCat(d || {}, P.cfg);
  const hasDec = has(String(prev?.nextp ?? '').trim());
  const done = {
    wake: has(d?.wake),
    next: has(d?.npDone) || (!hasDec && anyMin(k, P)),
    min: wonOn(k, P),
    day: rescue ? prayerSummary(d || {}).count >= 5 : tb.total >= 12,
    close: has(d?.closed),
  };
  const noProjects = !P.act.length;
  let nowSet = false;
  return STATIONS.map((s, i) => {
    const alt = rescue && s.rescue ? s.rescue : null;
    const none = s.id === 'min' && noProjects;
    let state = done[s.id] ? 'done' : none ? 'none' : 'later';
    if (state === 'later' && k === today && !nowSet) { state = 'now'; nowSet = true; }
    return { id: s.id, n: i + 1, name: alt?.name || s.name, icon: alt?.icon || s.icon, state };
  });
}

/** نقط يوم واحد ومنين جت (للقايمة في الخريطة). */
export function dayXp(k, d = {}, prev = {}, P, opts = {}) {
  const parts = [];
  const add = (id, label, xp) => { if (xp > 0) parts.push({ id, label, xp }); };
  const st = stationsOn(k, d, prev, P, opts);
  const on = (id) => st.find((s) => s.id === id)?.state === 'done';
  if (has(d?.wake)) {
    add('wake', 'الصحيان اتسجّل', XP.wake);
    if (wakeVerdict(d.wake, P.cfg.sleepWake)?.state === 'on') add('wakeOn', 'صحيت في معادك', XP.wakeOn);
  }
  if (has(d?.npDone)) add('next', 'أولوية النهارده', XP.next);
  const mins = [...P.minDays.values()].filter((set) => set.has(k)).length;
  add('min', mins === 1 ? 'الحد الأدنى في مشروع' : `الحد الأدنى في ${fmtNum(mins)} مشاريع`, mins * XP.min);
  const steps = P.steps.get(k) || 0;
  add('step', steps === 1 ? 'خطوة خلصت' : `${fmtNum(steps)} خطوات خلصت`, steps * XP.step);
  const tasks = P.doneTasks.get(k) || 0;
  add('task', tasks === 1 ? 'مهمة خلصت' : `${fmtNum(tasks)} مهام خلصت`, tasks * XP.task);
  const hrs = Math.min(24, Math.floor(timeByCat(d || {}, P.cfg).total));
  add('hour', hrs === 1 ? 'ساعة متسجلة' : hrs === 2 ? 'ساعتين متسجلين' : `${fmtNum(hrs)} ${hrs <= 10 ? 'ساعات' : 'ساعة'} متسجلة`, hrs * XP.hour);
  const hs = activeHabits(P.cfg);
  const hDone = hs.filter((h) => d?.[h.k] === 2).length;
  const hPart = hs.filter((h) => d?.[h.k] === 1).length;
  const hWord = hDone === 1 ? 'عادة تمام' : hDone === 2 ? 'عادتين تمام' : hDone ? `${fmtNum(hDone)} عادات تمام` : '';
  add('habit', [hWord, hPart ? `${fmtNum(hPart)} جزئي` : ''].filter(Boolean).join('، و'), hDone * XP.habit + hPart * XP.habitPart);
  if (has(d?.closed)) add('close', 'القفلة', XP.close);
  if (on('min')) add('won', 'يومك كسبان', XP.won);
  if (st.every((s) => s.state === 'done' || s.state === 'none')) add('clear', 'كمّلت المرحلة', XP.clear);
  return { total: parts.reduce((a, p) => a + p.xp, 0), parts, stations: st };
}

// ---------- المستوى ----------
/** المستوى L محتاج ١٠٠ × L نقطة عشان يطلع للي بعده. فالوصول للمستوى L = ٥٠ × L × (L − ١). */
export function levelOf(xp = 0) {
  let level = 1;
  while (xp >= 50 * level * (level + 1)) level += 1;
  const base = 50 * level * (level - 1);
  return { level, into: xp - base, need: 100 * level };
}

// ---------- السلسلة والدروع ----------
export const SHIELD_EVERY = 7;
export const SHIELD_MAX = 2;

/**
 * السلسلة = أيام «كسبانة» ورا بعض. بتبدأ من أول يوم الحد الأدنى اتسجّل فيه (اللي قبله مش معروف، فمش بيتحسب فوات).
 * كل ٧ أيام في السلسلة بتكسب درع (٢ بالكتير). واليوم اللي يفوت والدرع موجود، الدرع بيتصرف والسلسلة بتفضل.
 * والنهارده لسه مااتحسمش: لو مش كسبان لسه، مابيكسرش حاجة.
 */
export function streakOf(today, P) {
  let start = '';
  for (const a of P.act) for (const k of a.days) if (k <= today && (!start || k < start)) start = k;
  const out = { cur: 0, best: 0, shields: 0, todayWon: wonOn(today, P), shielded: [], won: 0 };
  if (!start) return out;
  for (let k = start, guard = 0; k <= today && guard < 2000; k = addDays(k, 1), guard += 1) {
    if (wonOn(k, P)) {
      out.cur += 1; out.won += 1;
      out.best = Math.max(out.best, out.cur);
      if (out.cur % SHIELD_EVERY === 0) out.shields = Math.min(SHIELD_MAX, out.shields + 1);
    } else if (k === today) {
      // النهارده لسه
    } else if (out.shields > 0) {
      out.shields -= 1;
      out.shielded.push(k);
    } else {
      out.cur = 0;
    }
  }
  return out;
}

// ---------- الشارات ----------
const BADGES = [
  { id: 'win1', name: 'أول يوم كسبان', how: 'الحد الأدنى في كل مشاريعك في يوم واحد', v: (x) => x.won, of: 1 },
  { id: 'week', name: 'أسبوع كسبان', how: '٧ أيام كسبانة ورا بعض', v: (x) => x.best, of: 7 },
  { id: 'month', name: 'شهر كسبان', how: '٣٠ يوم كسبانين ورا بعض', v: (x) => x.best, of: 30 },
  { id: 'close10', name: '١٠ قفلات', how: 'اقفل اليوم ١٠ مرات', v: (x) => x.closes, of: 10 },
  { id: 'steps25', name: '٢٥ خطوة', how: 'خلّص ٢٥ خطوة في مشاريعك', v: (x) => x.steps, of: 25 },
  { id: 'half', name: 'نص الطريق', how: 'نص خطوات مشروع واحد', v: (x) => x.halfPct, of: 50, pct: true },
  { id: 'project', name: 'خلّصت مشروع', how: 'كل خطوات مشروع واحد', v: (x) => x.fullPct, of: 100, pct: true },
  { id: 'day24', name: 'يوم متسجل كله', how: '٢٤ ساعة متسجلة في يوم واحد', v: (x) => x.maxHrs, of: 24 },
  { id: 'lv10', name: 'المستوى ١٠', how: 'اجمع ٤٥٠٠ نقطة', v: (x) => x.level, of: 10 },
];

export function badgesOf(x) {
  return BADGES.map((b) => {
    const cur = Math.min(b.of, Math.max(0, Math.floor(b.v(x) || 0)));
    // pct: التقدّم نسبة من المشروع، فمابيتكتبش «٢١ من ٥٠» (يتقري خطوات) ولا بالـ ٪
    return { id: b.id, name: b.name, how: b.how, got: cur >= b.of, cur, of: b.of, pct: !!b.pct };
  });
}

// ---------- كله مع بعض ----------
/**
 * days: [{ key, data }] كل الأيام (ومنهم اليوم المفتوح بآخر نسخة). cur: اليوم المفتوح في «اليوم».
 * بيرجّع: نقط كل الأيام، والمستوى، ونقط اليوم المفتوح ومحطاته، والسلسلة، والشارات.
 */
export function gameState({ days = [], goals = [], tasks = [], settings, today, cur = today, active = [] }) {
  const P = prep({ goals, tasks, settings, active });
  const byKey = new Map((days || []).filter((d) => d?.key && d.key <= today).map((d) => [d.key, d.data || {}]));
  // كل يوم فيه حاجة: ورقة يوم، أو خطوة أو مهمة أو حد أدنى اتعلّموا من «الخطة» في يوم مالوش ورقة
  const keys = new Set(byKey.keys());
  for (const m of [P.steps, P.doneTasks]) for (const k of m.keys()) keys.add(k);
  for (const set of P.minDays.values()) for (const k of set) keys.add(k);
  let xp = 0;
  let closes = 0;
  let maxHrs = 0;
  for (const k of keys) {
    if (k > today) continue;
    const d = byKey.get(k) || {};
    xp += dayXp(k, d, byKey.get(addDays(k, -1)) || {}, P, { today }).total;
    if (has(d.closed)) closes += 1;
    maxHrs = Math.max(maxHrs, timeByCat(d, P.cfg).total);
  }
  const curDay = cur <= today ? dayXp(cur, byKey.get(cur) || {}, byKey.get(addDays(cur, -1)) || {}, P, { today }) : null;
  const level = levelOf(xp);
  const streak = streakOf(today, P);
  const pcts = P.projects.filter((p) => (p.steps || []).length >= 3)
    .map((p) => Math.floor((100 * p.steps.filter((s) => s.done).length) / p.steps.length));
  const steps = P.projects.reduce((a, p) => a + (p.steps || []).filter((s) => s.done).length, 0);
  const badges = badgesOf({
    won: streak.won, best: streak.best, closes, steps, level: level.level, maxHrs,
    halfPct: Math.max(0, ...pcts.map((x) => Math.min(x, 50))), fullPct: Math.max(0, ...pcts),
  });
  return {
    xp, level, streak, badges,
    day: curDay, stations: curDay?.stations || [], rescue: !!byKey.get(cur)?.rescue,
    won: wonOn(cur, P), hasProjects: P.act.length > 0,
  };
}

/**
 * اللي اتغيّر من آخر مرة (للحظة اللعبة: المحطة بتنوّر، والنقط بتطير، ومستوى جديد).
 * seen = آخر حالة اتشافت على نفس اليوم، أو null أول مرة (ساعتها مفيش احتفال).
 */
export function gameDiff(seen, g) {
  if (!seen || !g) return null;
  const done = g.stations.filter((s) => s.state === 'done' && !seen.done.includes(s.id)).map((s) => s.id);
  const badges = g.badges.filter((b) => b.got && !seen.badges.includes(b.id)).map((b) => b.name);
  const gain = g.xp - seen.xp;
  const up = g.level.level > seen.level;
  return done.length || badges.length || up || gain > 0 ? { done, badges, gain: Math.max(0, gain), up } : null;
}

export function gameSeen(g) {
  return g ? {
    xp: g.xp, level: g.level.level,
    done: g.stations.filter((s) => s.state === 'done').map((s) => s.id),
    badges: g.badges.filter((b) => b.got).map((b) => b.id),
  } : null;
}
