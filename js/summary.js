// summary.js — الخلاصة اللي بتبدأ بيها «الخطة» و«اتجاهي» (2026-12-25): حصل إيه، ومحتاج أقرر إيه، في أقل من نص دقيقة.
// كل حاجة هنا حساب وكلام بس: مفيش HTML ومفيش كتابة. الأرقام جاية من direction.js وweek.js، فالصفحتين بيقولوا نفس الرقم.
//
// قواعد ثابتة:
// - اليوم اللي ماتسجلش مابيتحسبش عليك، والنهارده لسه ماخلصش فمابيدخلش في المتوسط (ماعدا النوم والصحيان).
// - «معادك» = معاد إنت حددته (to على المشروع). اللي التطبيق بيحسبه اسمه «هيخلص»، وعمره ما يتقال عليه معاد.
// - المقارنة بالمدة اللي قبلها بتتقال بس لو هي كمان ليها تاريخ (DONE_ON_FROM) وفيها أيام كفاية (MIN_DAYS).
// - مفيش «عشان كده»: الأرقام جنب بعض، والسبب إنت اللي تقوله.

import { normalizeSettings, fmtNum, shortDate, arDigits, itemKind, itemStatus, wakeStats, taskDay, DAY_START, periodOf } from './logic.js';
import { rangeKeys, projectsPace, drivers, daysBetween, rulesNow, experimentOf, DONE_ON_FROM } from './direction.js';
import { weekStart } from './week.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
export const nz = (x) => (x ? fmtNum(x) : 'صفر');
export const daysW = (x) => (!x ? 'صفر' : x === 1 ? 'يوم' : x === 2 ? 'يومين' : `${fmtNum(x)} ${x <= 10 ? 'أيام' : 'يوم'}`);
export const stepsW = (x) => (!x ? 'ولا خطوة' : x === 1 ? 'خطوة' : x === 2 ? 'خطوتين' : `${fmtNum(x)} ${x <= 10 ? 'خطوات' : 'خطوة'}`);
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
  else if (Math.abs(added - prev) <= 1) a = added === prev ? 'خطواتك قد اللي قبلها' : 'خطواتك قريبة من اللي قبلها';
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

/** المدة لأقرب ٥ دقايق: { h, m }. «٦٫٣» كانت بتتقري غلط (٦ وتلت ولا ٦ و٣ دقايق؟). */
export const hm = (v) => { const t = Math.round((v * 60) / 5) * 5; return { h: Math.floor(t / 60), m: t % 60 }; };
export function hmW(v) {
  if (!v) return 'صفر';
  const { h, m } = hm(v);
  const a = !h ? '' : h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${fmtNum(h)} ${h <= 10 ? 'ساعات' : 'ساعة'}`;
  const b = !m ? '' : m === 30 && h ? 'نص' : `${fmtNum(m)} ${m <= 10 ? 'دقايق' : 'دقيقة'}`;
  return [a, b].filter(Boolean).join(' و') || 'أقل من ٥ دقايق';
}
/**
 * «يومك» حاجة حاجة، والأبعد عن المطلوب الأول. gap = الفرق بالكلام، far = نسبة البُعد (للترتيب بس).
 * اللي مالوش مطلوب (التعلم والعادات) في الآخر، وبيتقارن باللي قبله بس. الصلاة والعادات مجموع الأيام اللي خلصت، مش متوسط.
 */
export function dayItems(d) {
  const { keys } = d.rk;
  const was = { better: 'أحسن من اللي قبلها', worse: 'أقل من اللي قبلها', same: 'زي اللي قبلها' };
  const items = d.rows.map((r) => {
    const it = { ...r, kind: r.unit === 'h' ? 'h' : 'n', gap: '', far: -1, ok: false, sumOf: null };
    if (r.v == null) return { ...it, far: -2, gap: 'مش متسجل' };
    if (it.kind === 'n') {
      const seen = keys.map((k, i) => [k, r.series[i]]).filter(([k, v]) => k !== d.today && v != null).map(([, v]) => v);
      const per = r.id === 'prayers' ? 5 : r.of || 0;
      it.sumOf = seen.length && per ? { n: Math.round(sum(seen)), of: seen.length * per } : null;
      if (r.id === 'prayers' && it.sumOf) {
        const miss = it.sumOf.of - it.sumOf.n;
        return { ...it, far: miss / it.sumOf.of, ok: !miss, gap: miss ? `ناقص ${miss === 1 ? 'فرض' : miss === 2 ? 'فرضين' : `${fmtNum(miss)} ${miss <= 10 ? 'فروض' : 'فرض'}`}` : 'كاملة' };
      }
      return { ...it, gap: was[r.trend] || '' };
    }
    if (!r.target) return { ...it, gap: r.prev == null ? '' : `كان ${hmW(r.prev)}` };
    const top = r.id === 'phone' ? r.target : r.max;
    if (top && r.v > top) return { ...it, far: (r.v - top) / top, over: true, gap: `زيادة ${hmW(r.v - top)}` };
    if (r.id === 'phone') return { ...it, far: 0, ok: true, gap: 'تحت الحد' };
    const less = r.target - r.v;
    return less > 0.25 ? { ...it, far: less / r.target, gap: `ناقص ${hmW(less)}` } : { ...it, far: 0, ok: true, gap: 'في المطلوب' };
  });
  const { on, of } = d.wake;
  const pw = wakeStats(d.days, d.rk.prev, d.cfg.sleepWake);
  items.push({ id: 'wake', name: 'الصحيان', kind: 'w', sumOf: of ? { n: on, of } : null, wasOf: pw.of >= MIN_DAYS ? { n: pw.on, of: pw.of } : null, far: of ? 1 - on / of : -2, ok: of > 0 && on === of, gap: of ? 'في معادك' : 'مش متسجل', trend: '' });
  // «الأبعد» من أي نوع: ساعات أو صحيان أو صلاة. ولو كله في المطلوب مفيش أبعد
  const first = items.filter((x) => !x.ok && x.far > 0.1).sort((a, b) => b.far - a.far)[0] || null;
  return { first, items: [...(first ? [first] : []), ...items.filter((x) => x !== first).sort((a, b) => b.far - a.far)] };
}
/** «تشتيت» جوه جملة بتبقى «التشتيت»، والاسم اللي إنت كاتبه بكلمتين بيفضل زي ما هو. */
export const theW = (t) => (/^ال/.test(t) || /\s/.test(t) ? t : `ال${t}`);
export function dayLine({ first, items }) {
  if (first?.kind === 'w') return `صحيت في معادك ${first.sumOf.n === 1 ? 'يوم' : first.sumOf.n === 2 ? 'يومين' : first.sumOf.n ? daysW(first.sumOf.n) : 'ولا يوم'} من ${fmtNum(first.sumOf.of)}`;
  if (first) return first.trend === 'better' ? `${theW(first.name)} اتحسن، ولسه ${first.gap}${first.id === 'phone' ? ' عن الحد' : ''}` : `${theW(first.name)} ${first.gap}${first.id === 'phone' ? ' عن الحد' : ''}`;
  const [sleep, work] = ['sleep', 'work'].map((id) => items.find((x) => x.id === id));
  if (!sleep || !work || sleep.far <= -2 || work.far <= -2) return ''; // مش متسجلين: مفيش «في المطلوب»
  return sleep.ok && work.ok ? 'نومك وشغلك ووقتك في المطلوب' : 'نومك وشغلك قريبين من المطلوب';
}
/** جملة الصندوق: قدام اللي قبلها، وبعدها اللي لسه محتاج يتظبط (المواعيد، وأبعد حاجة في يومك). */
export function dirHead(d, x, load, first) {
  const best = x.up * 2 > x.cmp;
  const more = x.prev != null && x.added - x.prev > 1;
  const less = x.prev != null && x.prev - x.added > 1;
  const span = d.rk.keys.length === 7 ? 'اللي قبله' : 'اللي قبلها';
  const a = more && best ? `أحسن من ${span}` : less && x.cmp && !best ? `أقل من ${span}` : x.title;
  const fix = [load.heavy || load.pick ? 'المواعيد' : '', first ? theW(first.name) : ''].filter(Boolean);
  return fix.length ? `${a}، وفاضل تظبط ${fix.join(' و')}` : a;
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
    const k = t.done ? taskDay(t, ds) : '';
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

// ---------- الحمل: كل المعادين مع بعض (2026-12-25) ----------
/**
 * «زوّد ٧» و«زوّد ٤» و«زوّد ٦» كل واحدة لوحدها معقولة، ومع بعض ١٧ خطوة زيادة لواحد بيعمل ٣.
 * فلو المطلوب كله أكتر من مرة ونص سرعتك، والفرق ٣ خطوات أو أكتر: القرار في المعاد نفسه، مش «زوّد وتلحق».
 * need/pace = خطوات في الأسبوع لكل المشاريع اللي ليها معاد، pick = أول واحد يتقرر فيه:
 * الواقف أو اللي معاده مابقاش ينفع الأول، وإلا الأبعد عن معاده بالنسبة لسرعته، ومش بتاع الأولوية.
 */
const HEAVY = 1.5;
const HEAVY_GAP = 3;
export function loadOf(ps, today) {
  const open = ps.filter((p) => p.kind === 'steps' && p.left > 0);
  const own = open.filter((p) => p.own && p.need != null && !p.passed); // اللي معاده عدّى محتاج معاد جديد، مش سرعة
  const late = own.filter((p) => p.st === 'push' || p.st === 'date');
  const need = Math.round(sum(own.map((p) => p.need)));
  const pace = Math.round(sum(open.map((p) => p.rate || 0)));
  const heavy = late.length > 0 && need > pace * HEAVY && need - pace >= HEAVY_GAP;
  const rest = late.filter((p) => !p.decOn || daysBetween(p.decOn, today) >= STILL_DAYS);
  const far = [...rest].sort((a, b) => (a.pri ? 1 : 0) - (b.pri ? 1 : 0) || (a.rate || 0) / a.need - (b.rate || 0) / b.need);
  const pick = toDecide(ps)[0] || (heavy ? far[0] : null) || null;
  return { n: own.length, late, need, pace, heavy, pick };
}
/** نفس الجملة في «الخطة» و«اتجاهي». السرعة دايماً من آخر ١٤ يوم، لأن التوقّع محسوب منها. */
export const loadLine = (l) => `${l.n === 1 ? 'محتاج' : 'محتاجة'} ${stepsW(l.need)} في الأسبوع، ومتوسطك ${l.pace ? fmtNum(l.pace) : 'أقل من واحدة'} في آخر ١٤ يوم`;
/** أبعد من كده بيتكتب بالشهر والسنة: «بعد أكتر من ٣ شهور» كانت مخبّية إن واحد في سبتمبر وواحد في فبراير اللي بعده. */
export const FAR = 92;
const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const farW = (k, today) => (daysBetween(today, k) > FAR
  ? `${MON[+k.slice(5, 7) - 1]}${k.slice(0, 4) === today.slice(0, 4) ? '' : ` ${arDigits(k.slice(0, 4))}`}` : shortDate(k));

/** سطر المعاد تحت كل مشروع: معادك إنت، وهتوصل إمتى على سرعتك. w = محتاج انتباهك. */
export function dueLine(p, today, heavy = false, thinSay = false) {
  const own = p.own ? `معادك ${farW(p.due, today)}` : '';
  const thin = thinSay && p.rateWhy === 'recent' && p.rate > 0 && p.rate * 2 < 1.5 ? ' (محسوبة من خطوة واحدة)' : '';
  const end = p.eta && p.rate ? `على سرعتك ${farW(p.eta, today)}${thin}` : '';
  if (p.st === 'still') return { t: `${p.rest == null ? 'لسه مابدأش' : `واقف من ${daysW(p.rest)}`}${own ? `، و${own}` : ''}`, w: true };
  if (p.passed) return { t: `${own} عدّى، محتاج معاد جديد`, w: true };
  if (p.st === 'none') return { t: `من غير معاد${end ? `، و${end}` : ''}`, w: false };
  if (p.st === 'live') return { t: `${own}، وإنت ماشي فيه`, w: false };
  if (p.st === 'push' && !heavy && p.eta) return { t: `${own}: زوّد ${stepsW(p.more)} في الأسبوع وتلحق`, w: false };
  return { t: [own, end].filter(Boolean).join('، و') || 'لسه مفيش سرعة تتحسب', w: false };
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
