// compare.js — الأسبوع أو الشهر قدام اللي قبله (2027-01-01): حاجات حياتك نفسها، مش «سجّلت قد إيه». حساب وكلام بس، من غير رسم.
//
// - المتوسط من الأيام المتسجلة بس. اليوم الفاضي مابيتحسبش بصفر: «مش متسجل» مش «ماعملتش».
// - أقل من MIN_DAYS أيام في أي ناحية: «لسه بدري نقارن».
// - النهارده لسه ماخلصش، فمابيدخلش غير في النوم والصحيان (نفس قاعدة «اتجاهي»، ونفس دوالها).

import { drivers } from './direction.js';
import { addDays, fmtNum, logged, normalizeSettings, satWeekKeys, wakeStats } from './logic.js';
import { MIN_DAYS, hmW, theW } from './summary.js';

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const r1 = (v) => Math.round(v * 10) / 10;
const ORDER = ['sleep', 'work', 'learn', 'phone', 'prayers', 'habits', 'wake', 'mood'];
/** الجملة على حسب اللي حصل: زاد (up) ولا قل (dn). */
const SAY = {
  sleep: { up: 'نومك زاد', dn: 'نومك أقل', good: 'نومك أحسن' },
  work: { up: 'شغلك أكتر', dn: 'شغلك أقل' },
  learn: { up: 'تعلّمك أكتر', dn: 'تعلّمك أقل' },
  prayers: { up: 'صلاتك أكتر', dn: 'صلاتك أقل' },
  habits: { up: 'عاداتك أكتر', dn: 'عاداتك أقل' },
  wake: { up: 'صحيانك أظبط', dn: 'صحيانك اتلخبط' },
  mood: { up: 'مزاجك أحسن', dn: 'مزاجك أقل' },
};
/** أقل فرق يتقال عليه تغيير في الصفوف اللي مش في drivers. */
const STEP = { wake: 0.1, mood: 0.3 };
const round5 = (v) => Math.round(v * 12) / 12;
const daysOf = (n) => (n === 0 ? 'ولا يوم' : n === 1 ? 'يوم' : n === 2 ? 'يومين' : `${fmtNum(n)} ${n <= 10 ? 'أيام' : 'يوم'}`);

/**
 * keys/prev: أيام الفترة لحد النهارده، ونفس العدد من اللي قبلها. read(k) بترجّع بيانات اليوم.
 * rows: اللي ينفع يتقارن { id, name, v, prev, max, now, was, diff, trend }. max = طول الخط كله.
 * few: أسامي اللي لسه ماتسجلش كفاية، وlog: كام يوم متسجل في كل ناحية.
 */
export function compare({ keys, prev, read, settings, today }) {
  const cfg = normalizeSettings(settings);
  const days = [...prev, ...keys].map((key) => ({ key, data: read(key) || {} }));
  const past = days.filter((d) => d.key !== today);
  const all = drivers(days, keys, prev, cfg);
  const fair = drivers(past, keys, prev, cfg);
  const list = all.map((r) => (r.id === 'sleep' ? r : fair.find((x) => x.id === r.id)));

  const of = (ks) => wakeStats(days, ks, cfg.sleepWake);
  const [w, pw] = [of(keys), of(prev)];
  const moods = (ks) => past.filter((d) => ks.includes(d.key) && +d.data.mood > 0).map((d) => +d.data.mood);
  const [m, pm] = [moods(keys), moods(prev)];
  const trendOf = (id, a, b) => (Math.abs(a - b) < STEP[id] - 1e-9 ? 'same' : a > b ? 'better' : 'worse');
  const more = (id, name, a, n, b, pn) => ({ id, name, v: a, days: n, prev: b, prevDays: pn, trend: n && pn ? trendOf(id, a, b) : '' });
  list.push(more('wake', 'الصحيان في معادك', w.of ? w.on / w.of : null, w.of, pw.of ? pw.on / pw.of : null, pw.of));
  list.push(more('mood', 'المزاج', m.length ? r1(avg(m)) : null, m.length, pm.length ? r1(avg(pm)) : null, pm.length));
  list.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

  const word = (r, v, s) => {
    if (r.unit === 'h') return hmW(v);
    if (r.id === 'wake') return `${daysOf(s.on)} من ${fmtNum(s.of)}`;
    return `${fmtNum(v)} من ${fmtNum(r.id === 'habits' ? r.of : 5)}`;
  };
  const diff = (r) => {
    const up = r.v > r.prev;
    if (r.trend === 'same') return r.unit === 'h' && Math.abs(r.v - r.prev) >= 0.25 - 1e-9
      ? `${up ? 'أكتر' : 'أقل'} بـ ${hmW(Math.abs(round5(r.v) - round5(r.prev)))}` : 'زي اللي قبله';
    return r.unit === 'h' ? `${up ? 'أكتر' : 'أقل'} بـ ${hmW(Math.abs(round5(r.v) - round5(r.prev)))}` : up ? 'أكتر' : 'أقل';
  };
  const ok = (r) => r.v != null && r.prev != null && r.days >= MIN_DAYS && r.prevDays >= MIN_DAYS;
  const rows = list.filter(ok).map((r) => ({
    id: r.id, name: r.name, v: r.v, prev: r.prev, trend: r.trend, diff: diff(r),
    now: word(r, r.v, w), was: word(r, r.prev, pw),
    max: r.unit === 'h' ? Math.max(r.v, r.prev, r.target || 0) : r.id === 'habits' ? r.of : r.id === 'wake' ? 1 : 5,
  }));
  // العادات لو مفيش ولا عادة شغّالة مش «ناقصة تسجيل»
  const few = list.filter((r) => !ok(r) && !(r.id === 'habits' && !r.of)).map((r) => r.name);
  const count = (ks) => days.filter((d) => ks.includes(d.key) && logged(d.data)).length;
  return { rows, few, log: { now: count(keys), was: count(prev) } };
}

/** أكبر حاجتين اتغيّروا، واللي اتحسن الأول: «نومك أحسن، وشغلك أقل». '' لو مفيش حاجة تتقارن. */
export function headline(rows) {
  if (!rows.length) return '';
  const size = (r) => Math.abs(r.v - r.prev) / (r.max || 1);
  const say = (r) => {
    const up = r.v > r.prev;
    if (r.id === 'phone') return `${theW(r.name)} ${up ? 'أكتر' : 'أقل'}`;
    return (r.trend === 'better' && SAY[r.id].good) || SAY[r.id][up ? 'up' : 'dn'];
  };
  const by = (t) => rows.filter((r) => r.trend === t).sort((a, b) => size(b) - size(a));
  const [good, bad] = [by('better'), by('worse')];
  const pick = good.length && bad.length ? [good[0], bad[0]] : [...good, ...bad].slice(0, 2);
  return pick.length ? pick.map(say).join('، و') : 'زي اللي قبله تقريباً';
}

/**
 * السطر اللي تحت أيام الأسبوع في «اليوم»: الأسبوع ده لو فيه كفاية، وإلا اللي فات قدام اللي قبله
 * (من السبت للاتنين الأسبوع لسه بيبدأ). null = مفيش حاجة تتقال لسه.
 */
export function weekLine({ today, read, settings }) {
  const sat = satWeekKeys(today)[0];
  const week = (from) => satWeekKeys(from).filter((k) => k <= today);
  const now = week(sat);
  const at = (keys, key, label) => {
    const text = headline(compare({ keys, prev: keys.map((k) => addDays(k, -7)), read, settings, today }).rows);
    return text ? { key, label, text } : null;
  };
  return at(now, today, 'الأسبوع ده') || at(week(addDays(sat, -7)), addDays(sat, -7), 'الأسبوع اللي فات');
}
