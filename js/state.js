// state.js — «حالتي» (2026-12-08): لحظات بتتسجل وقت ما بتحصل (طاقتي واطية / مشتت / حاجة ضايقتني)،
// وأنماط بتتحسب منها ومن اللي متسجل أصلاً (طاقة الفترات، وساعات «تشتيت» و«نوم» في «الوقت»، وأسباب التأجيل).
// دوال من غير شاشة ومن غير تخزين، عشان تتختبر لوحدها (tests/state.test.js).
//
// القاعدة: ماتسألش عن حاجة التطبيق يقدر يحسبها، واسأل وقت ما الحاجة بتحصل مش آخر اليوم،
// وكل نمط يوصّلك لحاجة تعملها («خطتك»)، والتطبيق بيعدّ إيه اللي فرق معاك فعلاً.
//
// اللحظة جوه اليوم نفسه (زي المصاريف): day.moments = [{ id, ts, k, why, at?, p?, do?, step?, res? }]
// - ts: وقت التسجيل بالـ ms، عشان سؤال «بقيت عامل إزاي؟» بعد ساعة.
// - at: الساعة 'HH:MM' لو معروفة. p: الفترة ('p1'…'p4') لو اللحظة جاية من تقييم طاقة فترة.
// - k: 'low' | 'dist' | 'upset'. why: أسبابها. do: هتعمل إيه. step: مهمة اتعملت منها.
// - res: بعدها بقيت إزاي: 'better' | 'same' | 'worse' (ولو مش موجودة يبقى لسه ماجاوبتش).

import {
  periodsFor, periodIndex, mins, sleepTotal, daySlots, weekKeys, dayHoursFor, fmtNum, fmtHour, fmtHours, fmtHM, fmt12, uid,
} from './logic.js';

export const MOMENT_KINDS = [
  ['low', 'طاقتي واطية'],
  ['dist', 'مشتت'],
  ['upset', 'حاجة ضايقتني'],
];
const KINDS = MOMENT_KINDS.map(([k]) => k);
export const kindLabel = (k) => MOMENT_KINDS.find(([x]) => x === k)?.[1] || '';
/** الحالة في نص جملة: «لما طاقتك بتوطى»… */
const KIND_WHEN = { low: 'طاقتك بتوطى', dist: 'بتتشتت', upset: 'حاجة بتضايقك' };

export const RES_OPTS = [['better', 'أحسن'], ['same', 'زي ما أنا'], ['worse', 'أسوأ']];
export const resLabel = (r) => RES_OPTS.find(([x]) => x === r)?.[1] || '';

/** الأسباب الجاهزة. «مشتت» بنفس كلام أسباب التأجيل (POST_REASONS) قد ما ينفع، عشان الاتنين يتعدّوا مع بعض. */
export const DEFAULT_WHY = {
  low: ['نوم قليل', 'جسمي تعبان', 'أكل', 'شغل كتير', 'زهق', 'حاجة ضايقتني'],
  dist: ['الموبايل', 'مش واضح أبدأ منين', 'مماطلة', 'تعب', 'زهق', 'حد قاطعني'],
  upset: ['ناس', 'شغل', 'فلوس', 'صحة', 'أخبار', 'غلطة مني'],
};

/**
 * «خطتك» الجاهزة: نقط بداية، وإنت بتعدّلها. «أكتب اللي حصل في سطر» لأن تسمية الإحساس بتقلّل حدّته،
 * و«أصغر خطوة» لأن التشتيت غالباً هروب من حاجة مش واضحة أو تقيلة.
 */
export const DEFAULT_PLAYS = {
  low: ['أمشي ١٠ دقايق', 'أشرب مية وآكل حاجة خفيفة', 'أنام ٢٠ دقيقة', 'أبدّل لمهمة سهلة'],
  dist: ['الموبايل في أوضة تانية', '٢٥ دقيقة على أصغر خطوة', 'أكتب أنا بهرب من إيه'],
  upset: ['أكتب اللي حصل في سطر', 'أمشي أو أتوضى', 'أقرر: ليها خطوة ولا أسيبها', 'أكلّم حد'],
};

const clean = (s, n = 40) => String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (x) => fmtNum(Math.round(x * 10) / 10);
// «٣ مرات» لحد ١٠، وبعدها «١١ مرة» (العدد من ١١ وطالع بييجي بعده مفرد)
const times = (n) => (n === 1 ? 'مرة' : n === 2 ? 'مرتين' : n <= 10 ? `${fmtNum(n)} مرات` : `${fmtNum(n)} مرة`);
/** «لحظة»، «لحظتين»، «٣ لحظات»، «١١ لحظة». */
export const nMoments = (n) => (n === 1 ? 'لحظة' : n === 2 ? 'لحظتين' : n <= 10 ? `${fmtNum(n)} لحظات` : `${fmtNum(n)} لحظة`);
const energyOf = (data, k) => {
  const v = +data?.[`${k}e`];
  return v >= 1 && v <= 5 ? v : null;
};

export function dayEnergy(data, periods) {
  return avg(periods.map(([k]) => energyOf(data, k)).filter(v => v != null));
}

// ---------- اللحظة ----------

/** لحظات اليوم كقايمة نضيفة (أي حاجة مش لحظة بتتشال). */
export function dayMoments(day = {}) {
  const raw = Array.isArray(day?.moments) ? day.moments : [];
  return raw.filter((m) => m && typeof m === 'object' && KINDS.includes(m.k));
}

/**
 * لحظة جديدة من اللي اخترته. other = «سبب تاني» اللي كتبته، وبيبقى سبب زي الباقيين
 * (وبيطلع زرار المرة الجاية في whyChips). null لو الحالة مش معروفة.
 */
export function newMoment({ k, why = [], other = '', doing = '', step = '', at = '', p = '' } = {}, now = Date.now()) {
  if (!KINDS.includes(k)) return null;
  const reasons = [...new Set([...(why || []), other].map((x) => clean(x)).filter(Boolean))];
  const m = { id: uid(), ts: now, k, why: reasons };
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(at || '')) m.at = at;
  if (/^p[1-4]$/.test(p || '')) m.p = p;
  if (clean(doing, 80)) m.do = clean(doing, 80);
  if (clean(step, 120)) m.step = clean(step, 120);
  return m;
}

/** «بقيت عامل إزاي؟»: نفس الإجابة تاني بتشيلها (زي باقي الاختيارات في التطبيق). */
export function setMomentRes(list, id, res) {
  return dayMoments({ moments: list }).map((m) => {
    if (m.id !== id) return m;
    const { res: old, ...rest } = m;
    return old === res || !RES_OPTS.some(([x]) => x === res) ? rest : { ...rest, res };
  });
}
export const removeMoment = (list, id) => dayMoments({ moments: list }).filter((m) => m.id !== id);

/** رقم الفترة (٠–٣) اللي اللحظة فيها: من p لو موجودة، أو من الساعة. -1 لو مش معروفة. */
export function momentPeriod(m, dayStart = 4) {
  if (/^p[1-4]$/.test(m?.p || '')) return +m.p[1] - 1;
  const t = mins(m?.at);
  return t == null ? -1 : periodIndex(Math.floor(t / 60), dayStart);
}

/** وقت اللحظة للعرض: «٢:٣٠ م»، أو اسم الفترة لو جاية من تقييم فترة. */
export function momentWhen(m, dayStart = 4) {
  if (m?.at) return `${fmt12(m.at)} ${mins(m.at) < 720 ? 'ص' : 'م'}`;
  const i = momentPeriod(m, dayStart);
  return i >= 0 ? periodsFor(dayStart)[i][1] : '';
}

export const FOLLOW_MIN = 60 * 60 * 1000;
export const FOLLOW_MAX = 8 * 60 * 60 * 1000;
/** أقدم لحظة لسه ماقلتش بعدها بقيت إزاي، وعدّى عليها ساعة ولسه مافاتش ٨ ساعات. null لو مفيش. */
export function pendingFollowUp(day, now = Date.now()) {
  const due = dayMoments(day).filter((m) => {
    const age = now - (+m.ts || 0);
    return !m.res && age >= FOLLOW_MIN && age <= FOLLOW_MAX;
  });
  return due.sort((a, b) => a.ts - b.ts)[0] || null;
}

/** من إمتى اللحظة اتسجلت، بالساعات: «من ساعة»، «من ساعتين»، «من ٣ ساعات». */
export function momentAgo(m, now = Date.now()) {
  const h = Math.max(1, Math.floor((now - (+m?.ts || now)) / FOLLOW_MIN));
  return h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : h <= 10 ? `من ${fmtNum(h)} ساعات` : `من ${fmtNum(h)} ساعة`;
}

/** الأسباب اللي تختار منها للحالة k: الجاهزة، وبعدها اللي كتبتها قبل كده (الأحدث الأول)، من غير تكرار. */
export function whyChips(k, days = [], n = 10) {
  const base = DEFAULT_WHY[k] || [];
  const extra = [];
  const sorted = [...(days || [])].sort((a, b) => String(b.key).localeCompare(String(a.key)));
  for (const { data } of sorted) {
    for (const m of [...dayMoments(data)].reverse()) {
      if (m.k !== k) continue;
      for (const w of m.why || []) if (!base.includes(w) && !extra.includes(w)) extra.push(w);
    }
  }
  return [...base, ...extra].slice(0, n);
}

// ---------- «خطتك» ----------

/** قايمة «هعمل إيه» للحالة k: اللي إنت عدّلته، أو الجاهزة لو لسه ماعدّلتش. */
export function playsFor(settings, k) {
  const p = settings?.plays?.[k];
  return Array.isArray(p) ? p : DEFAULT_PLAYS[k] || [];
}
/** patch للإعدادات بعد ما قايمة الحالة k تبقى list (الحالات التانية بتتكتب زي ما هي). */
export function playsPatch(settings, k, list) {
  const plays = {};
  for (const x of KINDS) plays[x] = playsFor(settings, x);
  plays[k] = [...new Set((list || []).map((x) => clean(x, 80)).filter(Boolean))].slice(0, 8);
  return { plays };
}

/** كل حاجة جرّبتها في الحالة k وقلت بعدها بقيت إزاي: { [do]: { better, same, worse, n } }. */
export function playStats(days, k) {
  const out = {};
  for (const { data } of days || []) {
    for (const m of dayMoments(data)) {
      if (m.k !== k || !m.do || !m.res) continue;
      const s = out[m.do] || (out[m.do] = { better: 0, same: 0, worse: 0, n: 0 });
      s[m.res] += 1;
      s.n += 1;
    }
  }
  return out;
}
/** «بيفرق معاك»: جرّبتها مرتين على الأقل، وفي نصهم أو أكتر بقيت أحسن. */
export const works = (s) => !!s && s.n >= 2 && s.better / s.n >= 0.5;

// ---------- الأنماط ----------

const WINDOW = 28; // آخر ٤ أسابيع
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function windowDays(days, today) {
  const keys = new Set(weekKeys(today, WINDOW));
  return (days || []).filter((d) => d?.data && keys.has(d.key)).sort((a, b) => a.key.localeCompare(b.key));
}

/** الدقيقة من أول اليوم المنطقي (من dayStart)، عشان ٩ بالليل تيجي قبل ١ بالليل. */
const dayMin = (h, m, ds) => ((h - ds + 24) % 24) * 60 + m;

function topCounts(list) {
  const c = new Map();
  for (const w of list) c.set(w, (c.get(w) || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]);
}
/** groups = أسباب كل لحظة لوحدها: الشرط ٣ لحظات، مش ٣ أسباب من لحظة واحدة. */
function whyLine(id, lead, groups, min = 3) {
  const list = groups.flat();
  if (groups.filter((g) => g.length).length < min) return null;
  const [[w, n], second] = topCounts(list);
  return { id, lead: `${lead}: ${w}`, text: `${times(n)}${second ? `، وبعده «${second[0]}» (${times(second[1])})` : ''}` };
}

/**
 * أعلى وأوطى فترة في الطاقة: كل فترة فيها ٣ تقييمات على الأقل، والفرق بينهم نص درجة أو أكتر، وإلا null.
 * { hi, lo } وكل واحد { k, label, a (المتوسط), low (مرات نزلت لـ ٢ أو أقل) }.
 */
function periodPeak(W, pers) {
  const rows = pers.map(([k, label]) => {
    const vals = W.map(({ data }) => energyOf(data, k)).filter((v) => v != null);
    return { k, label, vals, a: avg(vals), low: vals.filter((v) => v <= 2).length };
  }).filter((x) => x.vals.length >= 3);
  if (rows.length < 2) return null;
  const lo = rows.reduce((m, x) => (x.a < m.a ? x : m));
  const hi = rows.reduce((m, x) => (x.a > m.a ? x : m));
  return hi.a - lo.a >= 0.5 ? { hi, lo } : null;
}

/**
 * أعلى فترة طاقة من آخر ٤ أسابيع، لـ «اعمل إيه» في «اتجاهي» (2026-12-08): بدل «ساعة تعلم الصبح» الثابتة،
 * الاقتراح بيقول الفترة اللي طاقتك فيها أعلى فعلاً. نفس شروط سطر «طاقتك بتوطى» في «حالتي» (٥ أيام فيهم طاقة)،
 * فالاتنين مايقولوش كلام مختلف. { k, label, a } أو null لو البيانات مش كفاية أو مفيش فرق واضح.
 */
export function energyPeak(days, { today, settings } = {}) {
  const ds = [3, 4, 5].includes(+settings?.dayStart) ? +settings.dayStart : 4;
  const pers = periodsFor(ds);
  const W = windowDays(days, today);
  const rated = W.filter(({ data }) => pers.some(([k]) => energyOf(data, k) != null));
  if (rated.length < 5) return null;
  const pk = periodPeak(W, pers);
  return pk ? { k: pk.hi.k, label: pk.hi.label, a: Math.round(pk.hi.a * 10) / 10 } : null;
}

/**
 * الأنماط من آخر ٤ أسابيع لحد today. بيرجّع { lines, need }:
 * lines = [{ id, lead, text }] بترتيب أسئلتك (إمتى الطاقة بتوطى وليه، وإمتى بتتشتت وليه، وإيه اللي بيضايقك
 * وبتبقى إزاي بعده، وإيه اللي بيفرق معاك). كل سطر بيطلع بس لما الأيام كفاية والفرق واضح.
 * need = جمل «محتاج كام يوم كمان» للحاجات اللي لسه مالهاش بيانات كفاية.
 */
export function statePatterns(days, { today, settings } = {}) {
  const ds = [3, 4, 5].includes(+settings?.dayStart) ? +settings.dayStart : 4;
  const pers = periodsFor(ds);
  const W = windowDays(days, today);
  const lines = [];
  const need = [];
  const push = (x) => { if (x) lines.push(x); };
  const allM = W.flatMap(({ key, data }) => dayMoments(data).map((m) => ({ ...m, key, data })));
  const dayAvg = data => dayEnergy(data, pers);

  // ١. إمتى الطاقة بتوطى: بالفترة، وباليوم في الأسبوع
  const energyDays = W.filter(({ data }) => dayAvg(data) != null);
  if (energyDays.length >= 5) {
    const pk = periodPeak(W, pers);
    if (pk) {
      const { lo, hi } = pk;
      push({
        id: 'lowWhen',
        lead: `طاقتك بتوطى ${lo.label}`,
        text: `متوسطها ${r1(lo.a)} من ٥، وأعلاها ${hi.label} (${r1(hi.a)})${lo.low ? `. ونزلت لـ ٢ أو أقل ${times(lo.low)}` : ''}`,
      });
    }
    if (energyDays.length >= 14) {
      const byWd = new Map();
      for (const { key, data } of energyDays) {
        const wd = new Date(`${key}T12:00:00`).getDay();
        byWd.set(wd, [...(byWd.get(wd) || []), dayAvg(data)]);
      }
      const all = avg(energyDays.map(({ data }) => dayAvg(data)));
      const wds = [...byWd].filter(([, v]) => v.length >= 2).map(([wd, v]) => ({ wd, a: avg(v) }));
      const lo = wds.length >= 3 ? wds.reduce((m, x) => (x.a < m.a ? x : m)) : null;
      if (lo && all - lo.a >= 0.5) {
        push({ id: 'lowDay', lead: `أوطى يوم في الأسبوع: ${DAY_NAMES[lo.wd]}`, text: `طاقتك فيه ${r1(lo.a)}، وفي المتوسط ${r1(all)}` });
      }
    }
  } else {
    need.push(`طاقة الفترات في «الوقت»: محتاج ${fmtNum(5 - energyDays.length)} ${5 - energyDays.length === 1 ? 'يوم' : 'أيام'} كمان`);
  }

  // ٢. النوم والطاقة: نوم اليوم (الليلة اللي قبله) قصاد طاقته
  const target = (+settings?.sleepTarget || 7.5) * 60;
  const pairs = W.map(({ data }) => [sleepTotal(data), dayAvg(data)]).filter(([s, e]) => s > 0 && e != null);
  const short = pairs.filter(([s]) => s < target - 30).map(([, e]) => e);
  const enough = pairs.filter(([s]) => s >= target - 30).map(([, e]) => e);
  if (short.length >= 3 && enough.length >= 3 && avg(enough) - avg(short) >= 0.4) {
    push({ id: 'sleep', lead: `لما بتنام أقل من ${fmtHM(target - 30)}`, text: `طاقتك ${r1(avg(short))} بدل ${r1(avg(enough))}` });
  }

  // ٣. ليه الطاقة بتوطى (من لحظاتك)
  push(whyLine('lowWhy', 'أكتر سبب لطاقتك الواطية', allM.filter((m) => m.k === 'low').map((m) => m.why || [])));

  // ٤. إمتى بتتشتت: ساعات «تشتيت» في «الوقت»، أكتر ساعتين ورا بعض
  const distDays = W.map(({ data }) => daySlots(data, ds).filter((x) => x.c === 'distract')).filter((x) => x.length);
  if (distDays.length >= 3) {
    const byH = new Map();
    for (const slots of distDays) for (const x of slots) byH.set(x.h, (byH.get(x.h) || 0) + 1);
    const order = dayHoursFor(ds);
    let best = null;
    for (let i = 0; i < order.length - 1; i += 1) {
      const n = (byH.get(order[i]) || 0) + (byH.get(order[i + 1]) || 0);
      if (!best || n > best.n) best = { h: order[i], n };
    }
    const total = distDays.reduce((a, x) => a + x.length, 0) / 2;
    const pct = Math.round((best.n / 2 / total) * 100);
    push({
      id: 'distWhen',
      lead: `التشتيت أكتر من ${fmtHour(best.h)} لـ ${fmtHour((best.h + 2) % 24)}`,
      text: pct >= 95
        ? `تقريباً كل تشتيتك بيبقى في الوقت ده (${fmtHours(total)} في ${fmtNum(distDays.length)} يوم)`
        : `${fmtNum(pct)}٪ من تشتيتك (${fmtHours(best.n / 2)} من ${fmtHours(total)} في ${fmtNum(distDays.length)} يوم)`,
    });
  } else {
    need.push('إمتى بتتشتت: لوّن ساعات «تشتيت» في «الوقت» ٣ أيام على الأقل');
  }

  // ٥. ليه بتتشتت: لحظات «مشتت» + سبب التأجيل اللي بتسجّله في «قرار وتأجيل»
  const distWhy = [
    ...allM.filter((m) => m.k === 'dist').map((m) => m.why || []),
    ...W.map(({ data }) => clean(data.postw)).filter(Boolean).map((w) => [w]),
  ];
  push(whyLine('distWhy', 'أكتر سبب للتشتيت والتأجيل', distWhy));

  // ٦. إيه اللي بيضايقك، وبتبقى إزاي بعده
  const ups = allM.filter((m) => m.k === 'upset');
  push(whyLine('upsetWhy', 'أكتر حاجة بتضايقك', ups.map((m) => m.why || [])));
  const after = [];
  // طاقة الفترة اللي بعد اللحظة، قصاد متوسط نفس الفترة في الأيام كلها
  const perAvg = pers.map(([k]) => avg(W.map(({ data }) => energyOf(data, k)).filter((v) => v != null)));
  const enPairs = [];
  for (const m of ups) {
    const i = momentPeriod(m, ds);
    if (i < 0 || i > 2) continue;
    const v = energyOf(m.data, pers[i + 1][0]);
    if (v != null && perAvg[i + 1] != null) enPairs.push([v, perAvg[i + 1]]);
  }
  if (enPairs.length >= 3) {
    const a = avg(enPairs.map(([v]) => v));
    const b = avg(enPairs.map(([, x]) => x));
    after.push(Math.abs(a - b) < 0.3 ? 'طاقة الفترة اللي بعدها زي عادتها' : `طاقة الفترة اللي بعدها ${r1(a)} بدل ${r1(b)} عادةً`);
  }
  // التشتيت في الساعتين اللي بعد اللحظة، قصاد نفس الساعتين في الأيام كلها
  const distIn = (data, from) => daySlots(data, ds)
    .filter((x) => x.c === 'distract' && dayMin(x.h, x.half * 30, ds) >= from && dayMin(x.h, x.half * 30, ds) < from + 120).length / 2;
  const dPairs = [];
  for (const m of ups) {
    const t = mins(m.at);
    if (t == null) continue;
    const from = dayMin(Math.floor(t / 60), t % 60, ds);
    dPairs.push([distIn(m.data, from), avg(W.map(({ data }) => distIn(data, from)))]);
  }
  if (dPairs.length >= 3) {
    const a = avg(dPairs.map(([v]) => v));
    const b = avg(dPairs.map(([, x]) => x));
    if (a - b >= 0.25) after.push(`وبتتشتت في الساعتين اللي بعدها ${fmtHours(Math.round(a * 2) / 2)} بدل ${fmtHours(Math.round(b * 2) / 2)}`);
  }
  const said = ups.filter((m) => m.res);
  if (said.length >= 3) {
    // اللي عدده صفر مابيتكتبش: الصفر العربي «٠» شكله نقطة
    const said3 = RES_OPTS.map(([r, l]) => [l, said.filter((m) => m.res === r).length]).filter(([, n]) => n);
    after.push(`وبعد ساعة قلت ${said3.map(([l, n]) => `«${l}» ${times(n)}`).join('، و')}`);
  }
  if (after.length) push({ id: 'upsetAfter', lead: 'بعد حاجة بتضايقك', text: after.join('، ') });

  // ٧. إيه اللي بيفرق معاك، وإيه اللي مش بيفرق (من «هتعمل إيه» و«بقيت عامل إزاي؟»)
  for (const k of KINDS) {
    const st = Object.entries(playStats(W, k));
    const good = st.filter(([, s]) => works(s)).sort((a, b) => b[1].better / b[1].n - a[1].better / a[1].n || b[1].n - a[1].n)[0];
    if (good) push({ id: `works-${k}`, lead: `لما ${KIND_WHEN[k]}: «${good[0]}» بيفرق`, text: `بقيت أحسن ${fmtNum(good[1].better)} من ${times(good[1].n)}` });
    const bad = st.filter(([, s]) => s.n >= 2 && s.better === 0).sort((a, b) => b[1].n - a[1].n)[0];
    if (bad) push({ id: `nowork-${k}`, lead: `لما ${KIND_WHEN[k]}: «${bad[0]}» مابيفرقش`, text: `جرّبتها ${times(bad[1].n)} ومابقيتش أحسن ولا مرة` });
  }

  if (allM.length < 3) need.push('لحظاتك: سجّلها هنا وقت ما بتحصل، وأسبابها بتبان بعد ٣ لحظات من كل نوع');
  return { lines, need };
}

// ---------- تقرير الذكاء الاصطناعي ----------

/**
 * سطر لكل لحظة في اليوم: «21:00 مشتت (الموبايل) ← هعمل: … ← بعدها: أحسن».
 * الساعة ٢٤ ساعة بالأرقام الإنجليزي زي باقي الملخص، عشان «٩:٠٠» من غير ص/م مالهاش معنى واحد.
 */
export function momentDigestLines(day, dayStart = 4) {
  return dayMoments(day).map((m) => [
    `${m.at || momentWhen(m, dayStart)} ${kindLabel(m.k)}${m.why?.length ? ` (${m.why.join('، ')})` : ''}`,
    m.do ? `هعمل: ${m.do}` : '',
    m.step ? `خطوة اتحطت في الخطة: ${m.step}` : '',
    m.res ? `بعدها: ${resLabel(m.res)}` : '',
  ].filter(Boolean).join(' ← '));
}
