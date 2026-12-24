// game.js — نقط اليوم وطريقه في شكل «رحلة»: المحطات الخمسة، والنقط، والمستوى، والشارات، و«مشاريعك كام من ٧».
// كل حاجة هنا **بتتحسب من التاريخ المسجّل** ومابتتخزنش: مفيش بيانات جديدة تتزامن، والنقط مابتتعدّش مرتين
// لو دست كذا مرة، ولو عدّلت يوم قديم الرقم بيتصلّح لوحده.
// قرارات ٢٤ ديسمبر ٢٠٢٦ (مصطفى):
// - العبادة برا النقط خالص: الصلاة، والورد، والأذكار، وأي عادة في مجال الدين.
// - السلسلة والدروع اتشالوا. اللي بيتقاس: كام يوم من آخر ٧ اتحرّك فيه أي مشروع، واليوم اللي يفوت مابيصفّرش حاجة.
// - الخطوة أعلى من القفلة، عشان اللي يأجّل ويقفل مايكسبش أكتر من اللي يخلّص.

import {
  normalizeSettings, addDays, dayKeyAt, has, timeByCat, activeHabits, projectMinDays, DAY_START, fmtNum, weekKeys,
} from './logic.js';

// ---------- النقط (كل رقم بيتغيّر من هنا بس) ----------
export const XP = { wake: 10, next: 40, min: 20, step: 15, task: 5, hour: 1, habit: 5, habitPart: 2, close: 20 };
/** السقف: ساعات (عدد)، وعادات (نقط). من غيره التسجيل الكتير كان هيغلب الخطوة نفسها. */
export const CAP = { hour: 12, habit: 20 };
/** «الوقت» بيتعدّى عند نص اليوم متسجل. */
const HOURS_DONE = 12;

export const STATIONS = [
  { id: 'wake', name: 'الصحيان', icon: 'alarm' },
  { id: 'next', name: 'الخطوة', icon: 'flag' },
  { id: 'min', name: 'الحد الأدنى', icon: 'shield' },
  { id: 'day', name: 'الوقت', icon: 'clock' },
  { id: 'close', name: 'القفلة', icon: 'moon' },
];

const isProject = (g) => g?.kind === 'project';
const createdDay = (p, dayStart) => (p?.at ? dayKeyAt(p.at, dayStart) : '');
const taskDay = (t, dayStart) => t?.dDay || (t?.dAt ? dayKeyAt(t.dAt, dayStart) : '');
/** عادة عبادة: مجال الدين. دي بتتعلّم «تم» بس، من غير رقم. */
export const isWorship = (h) => h?.g === 'deen';

/**
 * الحاجات اللي بتتحسب مرة واحدة لكل الأيام: أيام الحد الأدنى لكل مشروع، والخطوات والمهام بيومها.
 * active: المشاريع الشغّالة دلوقتي (محطة «الحد الأدنى» بتتحسب عليها).
 */
function prep({ goals = [], tasks = [], settings, active = [] }) {
  const cfg = normalizeSettings(settings);
  const ds = cfg.dayStart ?? DAY_START;
  const projects = (goals || []).filter(isProject);
  const minDays = new Map(projects.map((p) => [String(p.id), projectMinDays(p, tasks, ds)]));
  const act = (active || []).filter(Boolean).map((p) => ({
    from: createdDay(p, ds), days: minDays.get(String(p.id)) || projectMinDays(p, tasks, ds),
  }));
  const steps = new Map(); // يوم → أرقام الخطوات اللي خلصت فيه
  for (const p of projects) {
    for (const s of p.steps || []) {
      if (!s?.done || !s.doneOn) continue;
      if (!steps.has(s.doneOn)) steps.set(s.doneOn, new Set());
      steps.get(s.doneOn).add(`${p.id}|${s.id}`);
    }
  }
  const doneTasks = new Map();
  for (const t of tasks || []) {
    const k = t?.done ? taskDay(t, ds) : '';
    if (k) doneTasks.set(k, (doneTasks.get(k) || 0) + 1);
  }
  return { cfg, projects, minDays, act, steps, doneTasks, habits: activeHabits(cfg).filter((h) => !isWorship(h)) };
}

/** الحد الأدنى اتعمل في كل المشاريع الشغّالة اللي كانت موجودة يومها. */
function allMin(k, P) {
  const req = P.act.filter((a) => !a.from || a.from <= k);
  return req.length > 0 && req.every((a) => a.days.has(k));
}
/** أي مشروع اتحرّك في اليوم ده: خطوة، أو مهمة مربوطة، أو حد أدنى. حتى لو المشروع خلص أو اتجمّد بعدها. */
const movedOn = (k, P) => [...P.minDays.values()].some((set) => set.has(k));

/**
 * حالة كل محطة في يوم k. «دلوقتي» للصحيان وللخطوة بس، والاتنين قبل ما الخطوة تخلص:
 * بعد ما تخلّص خطوتك (أو تقفل) مفيش محطة بتنوّر وتطلب منك شغل، والباقي زيادة لو حابب.
 */
export function stationsOn(k, d = {}, P, { today = k } = {}) {
  const done = {
    wake: has(d?.wake),
    next: has(d?.npDone) || !!P.steps.get(k)?.size,
    min: allMin(k, P),
    day: timeByCat(d || {}, P.cfg).total >= HOURS_DONE,
    close: has(d?.closed),
  };
  const nowId = k !== today || done.next || done.close ? '' : done.wake ? 'next' : 'wake';
  return STATIONS.map((s, i) => ({
    id: s.id, n: i + 1, name: s.name, icon: s.icon,
    state: done[s.id] ? 'done' : s.id === 'min' && !P.act.length ? 'none' : s.id === nowId ? 'now' : 'later',
  }));
}

const stepsWord = (n) => (n === 1 ? 'خطوة زيادة' : n === 2 ? 'خطوتين زيادة' : `${fmtNum(n)} ${n <= 10 ? 'خطوات' : 'خطوة'} زيادة`);

/** نقط يوم واحد ومنين جت (لقايمة «نقطك»)، الأكبر الأول. */
function dayXp(k, d = {}, P) {
  const parts = [];
  const add = (id, label, xp) => { if (xp > 0) parts.push({ id, label, xp }); };
  // السطر المربوط بخطوة بيتحسب مرة واحدة: مش خطوة + حد أدنى + أولوية من نفس الدوسة
  const line = has(d?.npDone) ? d?.ln || null : null;
  if (has(d?.npDone)) add('next', 'سطر النهارده', XP.next);
  if (has(d?.closed)) add('close', 'القفلة', XP.close);
  const mins = [...P.minDays].filter(([id, set]) => set.has(k) && !(line?.g && String(line.g) === id)).length;
  add('min', mins === 1 ? 'الحد الأدنى في مشروع' : `الحد الأدنى في ${mins === 2 ? 'مشروعين' : `${fmtNum(mins)} مشاريع`}`, mins * XP.min);
  const set = P.steps.get(k);
  const steps = (set?.size || 0) - (line?.s && set?.has(`${line.g}|${line.s}`) ? 1 : 0);
  add('step', stepsWord(steps), steps * XP.step);
  if (has(d?.wake)) add('wake', 'الصحيان اتسجّل', XP.wake);
  const hrs = Math.min(CAP.hour, Math.floor(timeByCat(d || {}, P.cfg).total));
  add('hour', hrs === 1 ? 'ساعة متسجلة' : hrs === 2 ? 'ساعتين متسجلين' : `${fmtNum(hrs)} ${hrs <= 10 ? 'ساعات' : 'ساعة'} متسجلة`, hrs * XP.hour);
  const full = P.habits.filter((h) => d?.[h.k] === 2);
  const part = P.habits.filter((h) => d?.[h.k] === 1).length;
  const word = full.length === 1 ? full[0].n : full.length === 2 ? 'عادتين تمام' : full.length ? `${fmtNum(full.length)} عادات تمام` : '';
  add('habit', [word, part ? `${fmtNum(part)} جزئي` : ''].filter(Boolean).join('، و'), Math.min(CAP.habit, full.length * XP.habit + part * XP.habitPart));
  const tasks = P.doneTasks.get(k) || 0;
  add('task', tasks === 1 ? 'مهمة خلصت' : tasks === 2 ? 'مهمتين خلصوا' : `${fmtNum(tasks)} مهام خلصت`, tasks * XP.task);
  parts.sort((a, b) => b.xp - a.xp);
  return { total: parts.reduce((a, p) => a + p.xp, 0), parts };
}

/** مجموع نقط يوم واحد بس: الرقم اللي بيطير وقت الإنجاز هو الفرق بين مجموعين. */
export function dayTotal(k, o) {
  return dayXp(k, (o.days || []).find((x) => x?.key === k)?.data || {}, prep(o)).total;
}

// ---------- المستوى ----------
/** المستوى L محتاج ١٠٠ × L نقطة عشان يطلع للي بعده. فالوصول للمستوى L = ٥٠ × L × (L − ١). */
export function levelOf(xp = 0) {
  let level = 1;
  while (xp >= 50 * level * (level + 1)) level += 1;
  const base = 50 * level * (level - 1);
  return { level, into: xp - base, need: 100 * level };
}

// ---------- الشارات ----------
const BADGES = [
  { id: 'step1', name: 'أول خطوة', icon: 'flag', how: 'خلّص خطوة في أي مشروع', v: (x) => x.steps, of: 1 },
  { id: 'close10', name: '١٠ قفلات', icon: 'moon', how: 'اقفل اليوم ١٠ مرات', v: (x) => x.closes, of: 10 },
  { id: 'steps25', name: '٢٥ خطوة', icon: 'stairs', how: 'خلّص ٢٥ خطوة في مشاريعك', v: (x) => x.steps, of: 25 },
  { id: 'half', name: 'نص الطريق', icon: 'target', how: 'نص خطوات مشروع واحد', v: (x) => x.halfPct, of: 50, pct: true },
  { id: 'project', name: 'خلّصت مشروع', icon: 'trophy', how: 'كل خطوات مشروع واحد', v: (x) => x.fullPct, of: 100, pct: true },
  { id: 'day24', name: 'يوم متسجل كله', icon: 'clock', how: '٢٤ ساعة متسجلة في يوم واحد', v: (x) => x.maxHrs, of: 24 },
];

export function badgesOf(x) {
  return BADGES.map((b) => {
    const cur = Math.min(b.of, Math.max(0, Math.floor(b.v(x) || 0)));
    // pct: التقدّم نسبة من المشروع، فمابيتكتبش «٢١ من ٥٠» (يتقري خطوات) ولا بالـ ٪
    return { id: b.id, name: b.name, icon: b.icon, how: b.how, got: cur >= b.of, cur, of: b.of, pct: !!b.pct };
  });
}

/** آخر ٧ أيام، الأقدم الأول: اليوم اللي أي مشروع اتحرّك فيه بيتعلّم. */
function weekOf(today, P) {
  const days = weekKeys(today).map((key) => ({ key, on: movedOn(key, P) }));
  return { n: days.filter((d) => d.on).length, days };
}
/** نفس الرقم من غير حساب النقط: «حجري» مالوش نقط، بس مشاريعك بتبان في الشكلين. */
export function movedWeek({ goals, tasks, settings, today }) {
  return weekOf(today, prep({ goals, tasks, settings }));
}

// ---------- كله مع بعض ----------
/**
 * days: [{ key, data }] كل الأيام (ومنهم اليوم المفتوح بآخر نسخة). cur: اليوم المفتوح في «اليوم».
 * بيرجّع: نقط كل الأيام، والمستوى، ونقط اليوم المفتوح ومحطاته، ومشاريعك في آخر ٧ أيام، والشارات.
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
    xp += dayXp(k, d, P).total;
    if (has(d.closed)) closes += 1;
    maxHrs = Math.max(maxHrs, timeByCat(d, P.cfg).total);
  }
  const d = byKey.get(cur) || {};
  const pcts = P.projects.filter((p) => (p.steps || []).length >= 3)
    .map((p) => Math.floor((100 * p.steps.filter((s) => s.done).length) / p.steps.length));
  const steps = P.projects.reduce((a, p) => a + (p.steps || []).filter((s) => s.done).length, 0);
  return {
    xp, level: levelOf(xp),
    badges: badgesOf({ closes, steps, maxHrs, halfPct: Math.max(0, ...pcts.map((x) => Math.min(x, 50))), fullPct: Math.max(0, ...pcts) }),
    day: cur <= today ? dayXp(cur, d, P) : { total: 0, parts: [] },
    stations: cur <= today ? stationsOn(cur, d, P, { today }) : [],
    week: weekOf(today, P), shut: has(d.closed), hasProjects: P.act.length > 0,
  };
}
