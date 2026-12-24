// summary.js — الخلاصة اللي بتبدأ بيها «الخطة» و«اتجاهي» (2026-12-25): حصل إيه، ومحتاج أقرر إيه، في أقل من نص دقيقة.
// كل حاجة هنا حساب وكلام بس: مفيش HTML ومفيش كتابة. الأرقام جاية من direction.js وweek.js، فالصفحتين بيقولوا نفس الرقم.
//
// قواعد ثابتة:
// - اليوم اللي ماتسجلش مابيتحسبش عليك، والنهارده لسه ماخلصش فمابيدخلش في المتوسط (ماعدا النوم والصحيان).
// - «معادك» = معاد إنت حددته (to على المشروع). اللي التطبيق بيحسبه اسمه «هيخلص»، وعمره ما يتقال عليه معاد.
// - المقارنة بالمدة اللي قبلها بتتقال بس لو هي كمان ليها تاريخ (DONE_ON_FROM) وفيها أيام كفاية (MIN_DAYS).
// - مفيش «عشان كده»: الأرقام جنب بعض، والسبب إنت اللي تقوله.

import { normalizeSettings, fmtNum, shortDate, addDays, durAr, arDigits, itemKind, itemStatus, wakeStats, dayKeyAt, DAY_START, periodOf } from './logic.js';
import { rangeKeys, projectsPace, drivers, daysBetween, rulesNow, experimentOf, DONE_ON_FROM } from './direction.js';
import { weekStart } from './week.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
export const nz = (x) => (x ? fmtNum(x) : 'صفر');
export const daysW = (x) => (!x ? 'صفر' : x === 1 ? 'يوم' : x === 2 ? 'يومين' : `${fmtNum(x)} ${x <= 10 ? 'أيام' : 'يوم'}`);
export const stepsW = (x) => (!x ? 'ولا خطوة' : x === 1 ? 'خطوة' : x === 2 ? 'خطوتين' : `${fmtNum(x)} ${x <= 10 ? 'خطوات' : 'خطوة'}`);
const projW = (x) => (x === 2 ? 'مشروعين' : `${fmtNum(x)} مشاريع`);
/** «٢٠ ينا»، والسنة بتتكتب بس لو التاريخ بعيد لدرجة إن الشهر لوحده يلخبط. */
export const whenW = (k, today) => (daysBetween(today, k) > 300 ? `${shortDate(k)} ${arDigits(k.slice(0, 4))}` : shortDate(k));

// ---------- حالة المشروع: محتاج قرار ولا لأ ----------
/** كام يوم من غير ولا خطوة ولا حد أدنى عشان المشروع يتقال عليه «واقف». */
export const STILL_DAYS = 7;
/** أكتر من كده خطوات في الأسبوع (٢ كل يوم): المعاد نفسه هو اللي محتاج يتغيّر، مش السرعة. */
const HARD_WEEK = 14;
/** أقل عدد أيام متسجلة في المدة وفي اللي قبلها عشان المقارنة تتقال. */
export const MIN_DAYS = 3;

/**
 * حالة المشروع للقرار (p من projectsPace):
 * live ماشي في معاده، push هيخلص بعد معاده ويلحق لو زوّد، date معاده فات أو محتاج أكتر من خطوتين كل يوم،
 * none من غير معاد، still واقف، done خلص، empty من غير خطوات، num بيتعدّ برقم مش بخطوات.
 * - «واقف» من آخر حاجة اتعملت فيه، مش من المدة المختارة. ولو خدت فيه قرار (decOn) أو لسه بادئ، بياخد أسبوع قبل ما يتسأل عليه تاني.
 * - التوقّع بيتهز يوم ولا اتنين كل يوم، فيومين (أو عُشر الوقت اللي فاضل) بعد المعاد بيتحسبوا «في معاده».
 * - idle = من آخر خطوة، وrest = من آخر حركة (خطوة أو حد أدنى أو مهمة مربوطة).
 * - more = كام خطوة زيادة في الأسبوع عشان تلحق، late = كام يوم بعد المعاد بالسرعة دي.
 */
export function verdictOf(p, today) {
  const left = Math.max(0, p.total - p.cur);
  const idle = p.lastStep ? daysBetween(p.lastStep, today) : null;
  const act = [p.lastStep, p.lastMin].filter((k) => k && k <= today).sort().pop();
  const rest = act ? daysBetween(act, today) : null;
  const moved = [act, p.decOn, p.start].filter((k) => k && k <= today).sort().pop();
  const quiet = moved ? daysBetween(moved, today) : 0;
  const own = p.dueWhy === 'to' || (p.kind === 'num' && !!p.due);
  const out = { ...p, left, idle, rest, quiet, own, need: null, more: null, late: null, decide: false };
  if (p.kind === 'num') return { ...out, st: p.total && !left ? 'done' : 'num' };
  if (!p.total) return { ...out, st: 'empty' };
  if (!left) return { ...out, st: 'done' };
  if (quiet >= STILL_DAYS) return { ...out, st: 'still', decide: true };
  if (!own) return { ...out, st: 'none', decide: true };
  const daysLeft = daysBetween(today, p.due);
  out.need = (left / Math.max(1, daysLeft)) * 7;
  out.late = p.eta ? daysBetween(p.due, p.eta) : null;
  if (daysLeft < 0) return { ...out, passed: true, st: 'date', decide: true };
  if (out.late != null && out.late <= Math.max(2, Math.round(daysLeft * 0.1))) return { ...out, st: 'live' };
  if (out.need > HARD_WEEK) return { ...out, st: 'date', decide: true };
  return { ...out, st: 'push', more: Math.max(1, Math.ceil(out.need - (p.rate || 0))) };
}

const DEC_RANK = { still: 0, date: 1, none: 2 };
/** المشاريع اللي محتاجة قرار: الواقف الأول، وبعده اللي معاده ماينفعش، وبعده اللي من غير معاد. */
export const toDecide = (ps) => ps.filter((p) => p.decide).sort((a, b) => DEC_RANK[a.st] - DEC_RANK[b.st]);

/** سبب القرار في كلمتين. */
export function decideWhy(p, today) {
  if (p.st === 'still') return p.rest == null ? 'لسه مابدأش' : `واقف من ${daysW(p.rest)}`;
  if (p.st === 'date') return `معاده ${whenW(p.due, today)} ${p.passed ? 'عدّى' : 'مابقاش ينفع'}`;
  return 'ماشي من غير معاد';
}

const countW = (n, all) => (n === 1 ? 'واحد محتاج قرار' : n === 2 ? 'اتنين محتاجين قرار' : `${all ? 'الـ ' : ''}${fmtNum(n)} محتاجين قرار`);

// ---------- الأيام ----------
/** المشاريع الشغّالة بحالتها. نفس الأرقام في «الخطة» و«اتجاهي» لأنها من نفس الدالة. */
export function plansOf(s, days, rk = rangeKeys(s.today, '7')) {
  return projectsPace(s.goals, s.tasks, s.today, s.periods, {
    days, metrics: s.metrics || [], settings: normalizeSettings(s.settings), keys: rk.keys, prev: rk.prev,
  }).map((p) => verdictOf(p, s.today));
}

/** مشاريع مش شغّالة دلوقتي (خلصت أو اتجمّدت) بس اتعمل فيها خطوات في المدة: من غيرها الشغل اللي خلص كان هيختفي من العدد. */
function closedOf(s, days, rk) {
  const was = (s.goals || []).filter((g) => itemKind(g) === 'project' && itemStatus(g) !== 'active' && (!g.m || g.m === 'steps'));
  if (!was.length) return [];
  const ids = new Map(was.map((g) => [String(g.id), itemStatus(g)]));
  const goals = (s.goals || []).map((g) => (ids.has(String(g.id)) ? { ...g, done: false, st: 'active' } : g));
  return plansOf({ ...s, goals }, days, rk).filter((p) => ids.has(String(p.id)) && (p.added || p.addedPrev))
    .map((p) => ({ ...p, st: 'closed', was: ids.get(String(p.id)), decide: false }));
}

/** كل اللي «اتجاهي» محتاجاه في رسمة واحدة. */
export function gather(s, days, range = '7') {
  const { today } = s;
  const cfg = normalizeSettings(s.settings);
  const rk = rangeKeys(today, range, s.periods);
  const past = days.filter((d) => d.key !== today);
  const all = drivers(days, rk.keys, rk.prev, cfg);
  const fair = drivers(past, rk.keys, rk.prev, cfg);
  const rows = all.map((r) => {
    const f = r.id === 'sleep' ? r : { ...fair.find((x) => x.id === r.id), series: r.series };
    // من غير أيام كفاية في الناحيتين مفيش مقارنة: يوم واحد مش «كان»
    return f.days >= MIN_DAYS && f.prevDays >= MIN_DAYS ? f : { ...f, prev: null, trend: '' };
  });
  return {
    today, cfg, rk, rows, days, ps: plansOf(s, days, rk), closed: closedOf(s, days, rk),
    wake: wakeStats(days, rk.keys, cfg.sleepWake), rn: rulesNow(days, today), period: periodOf(s.periods, today),
  };
}

/**
 * أعمدة الأيام: لحد ١٤ يوم عمود لكل يوم، وأكتر من كده عمود لكل ٧ أيام معدودين من النهارده لورا
 * (فآخر عمود دايماً أسبوع كامل، وأول واحد هو اللي ممكن يبقى ناقص). ix = مكان الأيام في keys.
 */
export function colsOf(keys) {
  const last = keys.length - 1;
  if (keys.length <= 14) return keys.map((k, i) => ({ ix: [i], k, now: i === last, weekly: false }));
  const out = [];
  for (let e = keys.length; e > 0; e -= 7) {
    const from = Math.max(0, e - 7);
    out.unshift({ ix: Array.from({ length: e - from }, (_, i) => from + i), k: keys[from], to: keys[e - 1], now: false, weekly: true });
  }
  return out;
}

// ---------- «اتجاهي»: الجملة والأرقام ----------
/**
 * الخلاصة في جملة من نصّين: خطواتك قدام المدة اللي قبلها، ويومك (أغلب الحاجات اللي اتقارنت راحت فين).
 * المقارنة بالخطوات بتتقال بس لو المدة اللي قبلها كلها ليها تاريخ، وفرق خطوة واحدة = زي بعض.
 */
export function dirSummary(d) {
  const { rk, today, ps, closed = [] } = d;
  const every = [...ps, ...closed];
  const added = sum(every.map((p) => p.added || 0));
  const prev = rk.prev.length && rk.prev[0] >= DONE_ON_FROM ? sum(every.map((p) => p.addedPrev || 0)) : null;
  const act = (i) => every.some((p) => p.minOn?.[i] || p.perDay?.[i]);
  const known = rk.keys.map((k, i) => [k, i]).filter(([k]) => k !== today && k >= DONE_ON_FROM);
  const on = known.filter(([, i]) => act(i)).length;
  const todayOn = act(rk.keys.length - 1);
  const cmp = d.rows.filter((r) => r.trend);
  const up = cmp.filter((r) => r.trend === 'better').length;
  const dn = cmp.filter((r) => r.trend === 'worse').length;

  const steps = every.some((p) => p.kind === 'steps' && p.total);
  const idle = ps.map((p) => p.idle).filter((x) => x != null);
  let a = '';
  let sign = 0;
  if (!steps) a = ps.length ? '' : 'مفيش مشروع شغّال';
  else if (!added) { a = idle.length ? `مفيش خطوات من ${daysW(Math.min(...idle))}` : 'لسه مفيش خطوات'; sign = -1; }
  else if (prev == null) { a = `عملت ${stepsW(added)}`; sign = 1; }
  else if (Math.abs(added - prev) <= 1) a = 'خطواتك قد اللي قبلها';
  else { sign = Math.sign(added - prev); a = sign > 0 ? 'خطواتك أكتر من اللي قبلها' : 'خطواتك أقل من اللي قبلها'; }
  let b = '';
  let day = 0;
  if (cmp.length >= 2) {
    day = Math.sign(up - dn);
    b = day > 0 ? 'يومك أحسن' : day < 0 ? 'يومك أقل' : up ? 'يومك فيه أحسن وفيه أقل' : 'يومك زي ما هو';
  }
  const title = [a, b].filter(Boolean).join(sign * day < 0 ? '، بس ' : '، و') || 'لسه بدري على الخلاصة';
  return {
    title, added, prev, since: rk.keys[0] < DONE_ON_FROM ? DONE_ON_FROM : '', on, of: known.length, todayOn, up, cmp: cmp.length,
    decide: toDecide(ps),
  };
}

/** «محتاج قرار» أو «اتنين محتاجين قرار، ابدأ بـ». */
export const decideLabel = (n) => (n === 1 ? 'محتاج قرار' : `${countW(n)}، ابدأ بـ`);

/** عنوان «المشاريع»: أكتر واحد اتحرّك. {n} مكان اسمه (بيتلف بـ bdi في الرسم). */
export function moveLine(d) {
  const every = [...d.ps, ...(d.closed || []).filter((p) => p.added)];
  if (!every.length) return { text: 'مفيش مشروع شغّال', name: '' };
  const top = [...every].sort((a, b) => (b.added || 0) - (a.added || 0))[0];
  if (!top.added) return { text: 'مفيش خطوات في المدة دي', name: '' };
  return every.length === 1 ? { text: `ضفت ${stepsW(top.added)}`, name: '' } : { text: 'أكتر حركة في {n}', name: top.short };
}

const gapW = (h) => durAr(Math.max(5, Math.round((h * 60) / 5) * 5));
/**
 * عنوان «يومك»: كام حاجة اتحسنت، وأبعد حاجة عن المطلوب. التعلم مالوش مطلوب («التركيز العميق» جزء من الشغل)،
 * فعمره ما يتقال عليه ناقص. '' = مفيش ولا رقم متسجل.
 */
export function lifeLine(rows) {
  const seen = rows.filter((r) => r.v != null);
  if (!seen.length) return '';
  const up = rows.filter((r) => r.trend === 'better').length;
  const good = !up ? '' : up === 1 ? 'حاجة اتحسنت' : up === 2 ? 'حاجتين اتحسنوا' : `${fmtNum(up)} حاجات اتحسنت`;
  const off = seen.map((r) => {
    if (r.unit !== 'h' || !r.target) return null;
    const top = r.id === 'phone' ? r.target : r.max;
    if (top && r.v > top) return { by: (r.v - top) / top, t: `${r.name} زيادة ${gapW(r.v - top)}` };
    if (r.id === 'phone') return null;
    return r.v < r.target - 0.25 ? { by: (r.target - r.v) / r.target, t: `${r.name} ناقص ${gapW(r.target - r.v)}` } : null;
  }).filter(Boolean).sort((a, b) => b.by - a.by)[0];
  if (off) return good ? `${good}، ولسه ${off.t}` : off.t;
  // بأساميهم مش «كله»: الصلاة والعادات والتعلم مالهمش مطلوب بالساعات، فمانقولش عليهم حاجة
  const aimed = seen.filter((r) => r.unit === 'h' && r.target);
  const names = aimed.filter((r) => r.id !== 'phone').map((r) => r.name);
  const inside = names.length ? `${names.join(' و')} في المطلوب` : aimed.length ? `${aimed[0].name} تحت الحد` : '';
  return [good, inside].filter(Boolean).join('، و') || 'زي اللي قبلها';
}

/** الخطوات اللي خلصت في المدة، الأحدث الأول، من كل المشاريع. نفس العدد اللي في «خطوات» فوق. */
export function finishedIn(s, keys) {
  const ds = s.settings?.dayStart ?? DAY_START;
  const inside = new Set(keys.filter((k) => k >= DONE_ON_FROM));
  const out = [];
  const projects = (s.goals || []).filter((g) => itemKind(g) === 'project');
  const names = new Map(projects.map((g) => [String(g.id), g.t]));
  for (const g of projects) {
    (Array.isArray(g.steps) ? g.steps : []).forEach((x, i) => { if (x.done && inside.has(x.doneOn)) out.push({ k: x.doneOn, t: x.t, p: g.t, i }); });
  }
  (s.tasks || []).forEach((t, i) => {
    const p = names.get(String(t.goalId || ''));
    const k = t.done && t.dAt ? dayKeyAt(t.dAt, ds) : '';
    if (p && inside.has(k)) out.push({ k, t: t.t, p, i });
  });
  return out.sort((a, b) => b.k.localeCompare(a.k) || b.i - a.i);
}

/** «أهم حاجة حصلت» اللي كتبتها في أيام المدة، الأحدث الأول. */
export function momentsIn(days, keys) {
  const set = new Set(keys);
  return (days || []).filter((d) => set.has(d.key) && String(d.data?.top || '').trim())
    .map((d) => ({ k: d.key, t: String(d.data.top).trim() })).sort((a, b) => b.k.localeCompare(a.k));
}

/**
 * تجربة الأسبوع: الحكم بالأرقام، والأسبوع الجاي هيبقى فيه إيه (على السبت بتاع الأسبوع ده في rvw.next).
 * ask = فيه علامات كفاية عشان تقرر «كمّلها ولا غيّرها».
 */
export function experimentNow(rn, days, today) {
  const ex = experimentOf(rn);
  const saved = (days || []).find((d) => d.key === weekStart(today))?.data?.rvw?.next?.[0];
  const next = String(saved || '').trim();
  if (!ex) return { ex: null, line: 'لسه مفيش تجربة', next, ask: false };
  const of = ex.done + ex.no;
  let line = 'علّم عليها كل يوم، والحكم بعد ٣ أيام';
  if (ex.change) line = `ما نفعتش ${fmtNum(ex.no)} مرات، صغّرها أو غيّرها`;
  else if (of >= 3) line = `نجحت ${nz(ex.done)} من ${fmtNum(of)}، ${ex.done / of >= 0.6 ? 'تستاهل تكمّل' : 'صغّرها أو غيّرها'}`;
  else if (of) line = `نجحت ${nz(ex.done)} من ${fmtNum(of)} لحد دلوقتي`;
  return { ex, line, next, ask: of >= 3 };
}

// ---------- «الخطة»: هخلص إمتى؟ ----------
/** الجملة الكبيرة: مين هيتأخر ومين في المعاد، وكام واحد محتاج قرار. {n} مكان اسم المشروع (بيتلف بـ bdi في الرسم). */
export function planHead(ps) {
  const of = (st) => ps.filter((p) => p.st === st);
  const need = ps.filter((p) => p.decide).length;
  const push = of('push');
  const live = of('live');
  let h = '';
  let name = '';
  if (push.length === 1) {
    name = push[0].short;
    h = push[0].late ? `{n} هيخلص بعد معاده بـ ${daysW(push[0].late)}` : `{n} محتاج ${stepsW(Math.ceil(push[0].need))} في الأسبوع`;
  } else if (push.length) h = `${projW(push.length)} هيخلصوا بعد معادهم`;
  else if (live.length === 1) { name = live[0].short; h = '{n} ماشي في معاده'; }
  else if (live.length) h = `${live.length === ps.length ? `الـ ${fmtNum(live.length)}` : projW(live.length)} ماشيين في معادهم`;
  const g = need ? countW(need, need === ps.length) : '';
  const done = of('done');
  const text = [h, g].filter(Boolean).join('، و')
    || (done.length ? 'خلصت كل الخطوات، اقفل المشروع وافتح اللي بعده' : of('empty').length ? 'حدّد أول خطوة عشان التوقّع يبدأ' : 'بيتعدّوا لوحدهم من تسجيلك');
  return { text, name };
}

/** بعد كام يوم الرسمة بتقف: أبعد من كده بيتكتب «بعد أكتر من ٣ شهور». */
export const FAR = 92;
/** محور الأيام: النهارده في الأول، ومكان أي يوم عليه من ٠ لـ ١٠٠، وأول كل شهر جواه. */
export function axisOf(ps, today, periodTo = '') {
  const off = (k) => daysBetween(today, k);
  const pts = ps.flatMap((p) => [p.eta, p.oneEta, p.own ? p.due : null]).filter((k) => k && off(k) > 0).map((k) => Math.min(off(k), FAR));
  const max = Math.max(28, ...pts) * 1.04;
  const at = (k) => Math.min(100, Math.max(0, (off(k) / max) * 100));
  const months = [];
  for (let i = 1; i <= max; i += 1) {
    const k = addDays(today, i);
    if (k.endsWith('-01') && at(k) > 14 && at(k) < 94) months.push(k);
  }
  const pe = periodTo && off(periodTo) > 0 && off(periodTo) <= max ? periodTo : '';
  return { at, months, pe, far: (k) => off(k) > FAR };
}

/** السطر اللي قدام اسم المشروع: هيخلص إمتى بالسرعة دي. أقل من ٤ خطوات في ١٤ يوم = «حوالي». */
export function endLine(p, today) {
  if (p.st === 'done') return 'خلص';
  if (p.st === 'num') return `${nz(p.cur)} من ${fmtNum(p.total)}${p.unit ? ` ${p.unit}` : ''}`;
  if (p.st === 'empty') return 'من غير خطوات';
  if (p.st === 'still') return 'واقف';
  if (!p.eta) return 'لسه مابدأش';
  if (daysBetween(today, p.eta) > FAR) return 'بعد أكتر من ٣ شهور';
  return `${p.rate * 2 < 4 ? 'حوالي ' : ''}${shortDate(p.eta)}`;
}

/**
 * خلصان الفترة قدام مشروعها: «X هيوصل فيها حوالي ٢٧ من ٤٩». pid = مشروع تحدّي الفترة، وإلا أول مشروع بخطوات.
 * null لو مفيش فترة بتخلص بعد النهارده.
 */
export function periodAhead(ps, period, today, pid = '') {
  const left = period?.to ? daysBetween(today, period.to) : 0;
  if (left <= 0) return null;
  const open = ps.filter((p) => p.kind === 'steps' && p.left > 0);
  const p = open.find((x) => String(x.id) === String(pid)) || (pid ? null : open[0]) || null;
  if (!p) return { left, p: null, at: null };
  return { left, p, at: Math.min(p.total, Math.round(p.cur + ((p.rate || 0) / 7) * left)) };
}

/** «ابدأ بالأولى…»: بيقول السبب بس لو هو صح (المعاد الأقرب، أو علامة الأولوية). */
export function nextWhy(ps) {
  const [a, ...rest] = ps;
  if (!a) return '';
  if (!rest.length) return 'خطوة واحدة، والباقي بعدين';
  const dues = ps.filter((p) => p.own && p.due).map((p) => p.due).sort();
  if (a.own && a.due === dues[0]) return 'ابدأ بالأولى، معادها الأقرب';
  if (a.pri) return 'ابدأ بالأولى، دي الأولوية';
  return 'خطوة واحدة من كل مشروع';
}

// ---------- «قرّر» ----------
/** قدرتك: مجموع سرعتك في كل المشاريع المفتوحة قدام «خطوة كل يوم» في كلهم. tight = أقل من ٧٠٪ منها. */
export function capacityOf(ps) {
  const open = ps.filter((p) => p.kind === 'steps' && p.left > 0);
  const pace = Math.round(sum(open.map((p) => p.rate || 0)));
  const need = open.length * 7;
  return { n: open.length, pace, need, tight: open.length > 1 && pace < need * 0.7 };
}
/** المعادين الجاهزين: one بخطوة كل يوم (null لو ماشي كده فعلاً)، وpace على سرعتك (null لو مالوش سرعة لسه). */
export const dueChoices = (p) => ({ one: p.oneEta || null, pace: p.eta || null });
/** معاد بتختاره بنفسك: محتاج كام خطوة في الأسبوع. null لو التاريخ مش بعد النهارده. */
export function needFor(p, to, today) {
  const n = /^\d{4}-\d\d-\d\d$/.test(to || '') ? daysBetween(today, to) : 0;
  if (n <= 0) return null;
  const need = Math.max(1, Math.ceil((p.left / n) * 7));
  return { need, days: n, hard: need > HARD_WEEK };
}
