// worth.js — «يوم من عمرك»: اليوم اللي بيخلص مش راجع، فقبل القفلة بنسأل: كان يستحق؟ حسابات بس، من غير رسم ولا حفظ.
//
// اللي بيتحفظ في اليوم: worth = y (كان يستحق) أو b (كان فيه أحسن) أو n (ضيّعته). دي كلمتك إنت، وهي اللي بتتعدّ.
// رأي الورقة (judgeDay) بيتحسب من المسجّل كل مرة ومابيتحفظش: لو صلّحت تسجيل، رأيها بيتصلّح معاه.
// والعمر في الإعدادات: born (تاريخ ميلادك)، وlifeTo (بتحسب لحد سن كام)، وlifeOn (يبان ولا لأ).

import { addDays, allTimeCatMap, arDigits, daySlots, fmtNum, has, mins, normalizeSettings } from './logic.js';
import { nightAt, spanText } from './line.js';

export const WORTH = { y: 'كان يستحق', b: 'كان فيه أحسن', n: 'ضيّعته' };
const text = (v) => String(v ?? '').trim();
/** اسم بالإنجليزي جوه جملة عربي بيتقري في مكانه (FSI…PDI). */
const iso = (t) => `\u2068${text(t)}\u2069`;

// ---------- العمر ----------
const utc = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 864e5);
/** اليوم اللي بتتم فيه السن دي. مواليد ٢٩ فبراير: أول مارس في السنة العادية. */
export function birthdayAt(born, age) {
  const [y, m, d] = born.split('-').map(Number);
  return new Date(Date.UTC(y + age, m - 1, d)).toISOString().slice(0, 10);
}
/** كام يوم فاضل، والنهارده (key) محسوب منهم. null = تاريخ الميلاد لسه ماتكتبش، وصفر = العدّ خلص. */
export function lifeLeft(settings, key) {
  const { born, lifeTo } = normalizeSettings(settings);
  return born && born <= key ? Math.max(0, daysBetween(key, birthdayAt(born, lifeTo))) : null;
}
/** نفس الرقم زي ما بيبان دلوقتي: لو النهارده اتقفل، يبقى راح ومابقاش محسوب. أي مكان بيعرض العدّ ياخده من هنا. */
export function daysLeft(settings, key, closed) {
  const left = lifeLeft(settings, key);
  return left && closed ? left - 1 : left;
}
/** أول يوم بره العدّ. null = العمر مخفي من الإعدادات، أو تاريخ الميلاد لسه ماتكتبش. */
export function lifeEnd(settings, key) {
  const { born, lifeTo, lifeOn } = normalizeSettings(settings);
  return lifeOn && born && born <= key ? birthdayAt(born, lifeTo) : null;
}
/** كام شهر كامل عدّى من يوم ما اتولدت. */
export function monthsLived(born, key) {
  const [y, m, d] = born.split('-').map(Number);
  const [ky, km, kd] = key.split('-').map(Number);
  return Math.max(0, (ky - y) * 12 + km - m - (kd < d ? 1 : 0));
}
/** سنك دلوقتي بالسنين. */
export const ageAt = (born, key) => Math.floor(monthsLived(born, key) / 12);
/** «+» و«−» بتوعت السن: خمس سنين كل مرة، ومابتنزلش عن سن عدّى. null = مفيش بعدها. */
export function lifeStep(settings, key, dir) {
  const { born, lifeTo } = normalizeSettings(settings);
  const next = dir > 0 ? (Math.floor(lifeTo / 5) + 1) * 5 : (Math.ceil(lifeTo / 5) - 1) * 5;
  return next > 100 || next < 10 || (born && birthdayAt(born, next) <= key) ? null : next;
}
export const yearsWord = (n) => (n <= 10 ? 'سنين' : 'سنة');
export const daysWord = (n) => (n % 100 >= 3 && n % 100 <= 10 ? 'أيام' : 'يوم');
/** «يوم واحد»، و«يومين»، و«٣ أيام»، و«١١ يوم». */
const counted = (one, two, few, many) => (n) => (n === 1 ? one : n === 2 ? two : `${arDigits(n)} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
export const nDays = counted('يوم واحد', 'يومين', 'أيام', 'يوم');
export const nHours = counted('ساعة', 'ساعتين', 'ساعات', 'ساعة');
const nWeeks = counted('أسبوع واحد', 'أسبوعين', 'أسابيع', 'أسبوع');
const nMonths = counted('شهر واحد', 'شهرين', 'شهور', 'شهر');
/** نفس اليوم بعد n شهر، ولو الشهر أقصر: آخر يوم فيه. */
function plusMonths(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
/** فاضل كام ٪ من شهر العمر اللي إنت فيه (من يوم ميلادك لنفس اليوم في الشهر اللي بعده). */
export function monthLeft(born, key) {
  const n = monthsLived(born, key);
  const end = plusMonths(born, n + 1);
  return Math.max(12, Math.min(100, Math.round(daysBetween(key, end) / daysBetween(plusMonths(born, n), end) * 100)));
}
/** المدة الحقيقية من from (محسوب) لحد end: شهور كاملة وأيام، أو أسابيع كاملة وأيام. */
export function spanLeft(from, end, weekly = false) {
  const all = daysBetween(from, end);
  const n = weekly ? Math.floor(all / 7) : monthsLived(from, end);
  const d = weekly ? all % 7 : daysBetween(plusMonths(from, n), end);
  return [n ? (weekly ? nWeeks : nMonths)(n) : '', d || !n ? nDays(d) : ''].filter(Boolean).join(' و');
}

/** كلمتك على آخر n يوم، من الأقدم للنهارده. '' = ماقلتش. */
export const lastWorth = (dataOf, key, n = 30) => Array.from({ length: n }, (_, i) => {
  const v = dataOf(addDays(key, i - n + 1))?.worth;
  return WORTH[v] ? v : '';
});

// ---------- اليوم ----------
/**
 * علامة اليوم في الهيدر والتقويم. مليان قبل ما ييجي، وبيفضى وهو ماشي، وبعد القفلة بيبان فضل منه إيه.
 * next لسه جاي، aft بعد السن اللي بتعدّ لها، now النهارده، y/b/n كلمتك، c اتقفل من غير حكم، u من غير حكم.
 */
export function dayMark(key, d, { today, end = null }) {
  if (key > today) return end && key >= end ? 'aft' : 'next';
  if (key === today && !has(d?.closed)) return 'now';
  return WORTH[d?.worth] ? d.worth : has(d?.closed) ? 'c' : 'u';
}
export const MARK = { ...WORTH, c: 'اتقفل من غير حكم', u: 'من غير حكم', next: 'لسه جاي', aft: 'بعد السن اللي بتعدّ لها' };
/** فاضل قد إيه من النهارده: pct للرسمة، وhours للكلام. اليوم ١٧ ساعة من صحيانك، وآخره بين نص الليل وبداية اليوم الجديد. */
export function dayLeft(day, now, settings) {
  const { dayStart, sleepWake } = normalizeSettings(settings);
  const from = mins(has(day?.wake) ? day.wake : sleepWake);
  const to = Math.min(Math.max(from + 1020, 1440), 1440 + dayStart * 60);
  const left = Math.max(0, to - now);
  return { pct: Math.min(100, Math.max(4, Math.round((left / (to - from)) * 100))), hours: Math.floor(left / 60) };
}

/**
 * أنصاص الساعات من ساعة ما صحيت لحد دلوقتي (now بالدقايق من نص الليل)، أو لحد ما نمت في يوم فات (now = null).
 * من غير صحيان متسجل: من أول حاجة متسجلة. واليوم اللي فات من غير نوم في آخره: لحد وقت القفلة على الأقل.
 */
export function dayStrip(day, { dayStart, now = null }) {
  const slots = daySlots(day, dayStart);
  const at = (m) => Math.min(Math.max(Math.floor((m - dayStart * 60) / 30), 0), slots.length);
  const real = (x) => x.c && x.c !== 'sleep';
  let to;
  if (now != null) {
    to = at(now);
    if (slots[to]?.c) to += 1;
  } else {
    let e = slots.length;
    while (e > 0 && !slots[e - 1].c) e -= 1;
    if (slots[e - 1]?.c === 'sleep') { while (e > 0 && slots[e - 1].c === 'sleep') e -= 1; to = e; } else to = Math.max(e, at(nightAt(day?.wake)));
  }
  const woke = has(day?.wake) ? mins(day.wake) : null;
  const first = slots.findIndex(real);
  const from = woke != null ? Math.ceil(Math.max(0, woke - dayStart * 60) / 30) : first < 0 ? to : first;
  const list = slots.slice(from, Math.max(from, to));
  return { list: list.some(real) ? list : [], from: woke ?? dayStart * 60 + from * 30, woke: woke != null, to: dayStart * 60 + to * 30 };
}

/** سطر يوم فات: اللي خلص أو اتعمل منه حتة، وإلا اللي اخترته قبلها بيوم. */
export function pastLine(day, prev) {
  const t = text(day?.ln?.t) || text(prev?.nextp);
  return t ? { t, done: has(day?.npDone), part: !!day?.ln?.part } : null;
}

/**
 * رأي الورقة، من ٣ حاجات بس: سطرك اتحرّك؟ والتشتيت عدّى سقفك؟ والمتسجّل يكفي نحكم؟
 * k: زي worth، و'' = الورقة مش بتحكم. early: اليوم لسه ماخلصش.
 */
export function judgeDay({ day = {}, line = null, settings = {}, now = null, early = false }) {
  const cfg = normalizeSettings(settings);
  const cats = allTimeCatMap(cfg);
  const strip = dayStrip(day, { dayStart: cfg.dayStart, now });
  const by = new Map();
  let lost = 0;
  let blank = 0;
  let awake = 0;
  for (const { c } of strip.list) {
    if (c === 'sleep') continue;
    awake += 1;
    if (!c) blank += 1;
    else if (c === 'distract') lost += 1;
    else by.set(c, (by.get(c) || 0) + 1);
  }
  const used = [...by].map(([id, n]) => ({ id, n, name: cats.get(id)?.name || '' })).filter((x) => x.name).sort((a, b) => b.n - a.n);
  const rest = used.reduce((sum, x) => sum + x.n, 0);
  // الراحة والمواصلات مش ضياع، بس مابتتقالش كحاجة «فضلت» غير لو مفيش غيرها
  const quiet = ['rest', 'move'];
  const kept = used.filter((x) => !quiet.includes(x.id));
  const out = (k, h, s) => ({ k, h, s, strip, lost, blank, kept: kept.length ? kept : used.filter((x) => x.id === 'rest') });

  const over = lost > cfg.screenLimit * 2;
  const did = !line ? '' : line.done ? `خلّصت ${iso(line.t)}` : line.part ? `عملت حتة من ${iso(line.t)}` : '';
  if (early) return out('', 'اليوم لسه ماخلصش', 'لسه في إيدك. والحكم بيبقى أدق آخر اليوم.');
  if (did && over) return out('y', 'يستحق، وكان ممكن أحسن', `${did}. بس التشتيت خد ${spanText(lost)}.`);
  if (over && lost > rest) return out('n', 'اليوم ده ضاع منك', `التشتيت خد ${spanText(lost)}${rest ? `، وكل الباقي ${spanText(rest)}` : ''}.`);
  if (over) return out('b', 'كان فيه أحسن من كده', `${line ? `٤٥ دقيقة كانت هتحرّك ${iso(line.t)}. و` : ''}التشتيت خد ${spanText(lost)}، وسقفك ${spanText(cfg.screenLimit * 2)}.`);
  if (!awake || blank > awake / 2) {
    const why = blank ? `${spanText(blank)} ${unlogged(blank)}` : 'مفيش وقت متسجل';
    return out('', 'مش هقدر أحكم', did ? `${did}. و${why}.` : `${why}. إنت عارف يومك راح فين.`);
  }
  if (did) return out('y', 'يوم يستحق', `${did}، ${lost ? `والتشتيت ${spanText(lost)} بس` : 'ومفيش تشتيت متسجل'}.`);
  const top = used[0];
  return out('', 'إنت اللي تحكم', [top && `أكتر وقتك كان ${iso(top.name)}، ${spanText(top.n)}.`, line && `وماقرّبتش من ${iso(line.t)}. كان لازم؟`].filter(Boolean).join(' '));
}
export const unlogged = (n) => (n === 4 || n === 5 ? 'مش متسجلين' : 'مش متسجلة');
export const spanOf = (n, name) => `${spanText(n)} ${name}`;
/** «١٥ يستحق»: اللي يستحق بس هو اللي بيتعدّ، ومفيش عدّاد للي ضاع. */
export const worthCount = (days) => { const n = days.filter((v) => v === 'y').length; return n ? `${fmtNum(n)} يستحق` : ''; };
