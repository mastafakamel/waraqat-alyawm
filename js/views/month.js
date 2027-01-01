import { arDigits, fmtNum, keyOf, addDays, satWeekKeys, dayProgress, normalizeSettings } from '../logic.js';
import { esc, ic, P, setHtml } from '../ui.js';
import { compare, headline } from '../compare.js';
import { MIN_DAYS } from '../summary.js';
import { WORTH, dayMark, daysBetween, lifeEnd, nDays, nHours, spanLeft } from '../worth.js';
import { sayMark, WD } from './today.js';

const date = k => new Date(k + 'T12:00:00');
const short = k => date(k).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
const monthName = k => date(k).toLocaleDateString('ar-EG', { month: 'long' });
/** «٧ – ١٣ نوفمبر»، واسم الشهر مرتين بس لو اتغيّر في النص. */
const range = keys => keys.length === 1 ? short(keys[0])
  : `${keys[0].slice(0, 7) === keys.at(-1).slice(0, 7) ? fmtNum(+keys[0].slice(-2)) : short(keys[0])} – ${short(keys.at(-1))}`;

export function shiftMonth(ym, n) {
  const first = date(ym + '-01');
  first.setMonth(first.getMonth() + n);
  return keyOf(first).slice(0, 7);
}

function monthKeys(ym) {
  const end = addDays(shiftMonth(ym, 1) + '-01', -1);
  return Array.from({ length: +end.slice(-2) }, (_, i) => addDays(ym + '-01', i));
}

// نفس عدد الأيام من بداية الفترتين، حتى لو فبراير أقصر أو النهارده وسط الأسبوع.
export function periods(anchor, today, weekly) {
  const ym = anchor.slice(0, 7);
  const keys = weekly ? satWeekKeys(anchor) : monthKeys(ym);
  const before = weekly ? satWeekKeys(addDays(anchor, -7)) : monthKeys(shiftMonth(ym, -1));
  const n = Math.min(before.length, keys.filter(k => k <= today).length);
  return { keys, current: keys.slice(0, n), previous: before.slice(0, n) };
}

// ---------- فاضلك قد إيه، واللي راح ساب إيه ----------
const monthsApart = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
/** أكتر من كده (٢٤٠ أسبوع أو ٩ سنين شهور) الخريطة بتاكل الشاشة، فكل مربع بيبقى سنة. */
const MAX_CELLS = { week: 240, month: 108 };
/**
 * خريطة العدّ من أول يوم حكمت عليه (start) لحد آخر يوم قبل السن (end بره العدّ). كل مربع أسبوع أو شهر أو سنة:
 * p راح (p٪ منه كان يستحق)، وt اللي إحنا فيه (p٪ منه لسه في إيدك)، وe الأخير وهو ناقص، و'' لسه كامل. on = المعروض.
 */
export function lifeField({ weekly, anchor, today, start, end, markOf }) {
  const last = addDays(end, -1);
  const open = k => k <= last && ['next', 'now'].includes(markOf(k));
  const share = (keys, ok) => (keys.length ? Math.round(keys.filter(ok).length / keys.length * 100) : 0);
  const units = weekly ? daysBetween(satWeekKeys(start)[0], satWeekKeys(last)[0]) / 7 + 1 : monthsApart(start, last) + 1;
  if (units > MAX_CELLS[weekly ? 'week' : 'month']) {
    const now = +today.slice(0, 4);
    const cells = Array.from({ length: +last.slice(0, 4) - +start.slice(0, 4) + 1 }, (_, i) => {
      const y = +start.slice(0, 4) + i;
      return y < now ? { k: 'p', p: 0 } : y > now ? { k: '', p: 0 }
        : { k: 't', p: Math.max(12, Math.round(daysBetween(today, `${y + 1}-01-01`) / 3.66)) };
    });
    return { unit: 'year', groups: [{ y: '', cells }] };
  }
  const cell = keys => {
    const on = keys.includes(anchor) && !keys.includes(today);
    if (keys.at(-1) < today || (keys.at(-1) === today && !open(today))) {
      const p = share(keys.filter(k => k >= start && 'ybnc'.includes(markOf(k))), k => markOf(k) === 'y');
      return { k: 'p', p: weekly ? Math.round(p / 50) * 50 : p, on }; // مربع الأسبوع صغير: فاضي أو نصه أو مليان
    }
    if (keys[0] <= today) return { k: 't', p: Math.max(12, share(keys, open)), on };
    return keys.at(-1) > last ? { k: 'e', p: share(keys, open), on } : { k: '', p: 0, on };
  };
  if (weekly) {
    const first = satWeekKeys(start)[0];
    return { unit: 'week', groups: [{ y: '', cells: Array.from({ length: units }, (_, i) => cell(satWeekKeys(addDays(first, 7 * i)))) }] };
  }
  const years = new Map();
  for (let i = 0; i < units; i++) {
    const ym = shiftMonth(start.slice(0, 7), i);
    const y = ym.slice(0, 4);
    if (!years.has(y)) years.set(y, []);
    years.get(y).push(cell(monthKeys(ym)));
  }
  return { unit: 'month', groups: [...years].map(([y, cells]) => ({ y, cells })) };
}
const UNIT = { week: 'أسبوع', month: 'شهر', year: 'سنة' };
function fieldHtml({ unit, groups }, age) {
  const one = ({ k, p, on }) => `<i class="${k}${on ? ' v' : ''}"${k ? ` style="--p:${p}%"` : ''}></i>`;
  const label = `role="img" aria-label="كل مربع ${UNIT[unit]}"`;
  if (unit !== 'month') return `<div class="lw-f w${unit === 'year' ? ' yr' : ''}" ${label}>${groups[0].cells.map(one).join('')}</div>`;
  return `<div class="lw-f" ${label}>${groups.map(({ y, cells }, i) => {
    const end = i === groups.length - 1;
    return `<div class="lw-y" style="--c:${Math.min(6, cells.length)}">${cells.map(one).join('')}${cells.length > 3 || end ? `<small>${arDigits(y)}${end ? `، سن ${fmtNum(age)}` : ''}</small>` : ''}</div>`;
  }).join('')}</div>`;
}

/** جملة الفترة المعروضة: فاضل منها إيه، أو سابت إيه. */
export function periodLine({ keys, weekly, today, end, age, hours, markOf }) {
  const closed = markOf(today) !== 'now';
  const name = weekly ? 'الأسبوع ده' : monthName(keys[0]);
  if (keys[0] >= end) return `${name} بعد ما تتم ${fmtNum(age)}.`;
  if (keys.at(-1) < today || (closed && keys.at(-1) === today)) {
    const good = keys.filter(k => markOf(k) === 'y').length;
    return `${name} راح ومش راجع.${good ? ` ${good === 1 ? 'يوم واحد منه كان يستحق' : `${nDays(good)} منه كانوا يستحقوا`}.` : ''}`;
  }
  const rest = keys.filter(k => k < end && ['next', 'now'].includes(markOf(k))).length;
  if (keys[0] <= today) {
    if (closed) return `${name} مش راجع.${rest ? ` فاضل منه ${nDays(rest)}.` : ''}`;
    const after = rest - 1; // غير النهارده
    if (hours < 2) return after ? `${name} مش راجع. فاضل منه ${nDays(after)} بعد النهارده.` : `${name} مش راجع، والنهارده آخر يوم فيه.`;
    return `${name} مش راجع. فاضل منه ${after ? `${nDays(after)} و${nHours(hours)}` : `${nHours(hours)} بس`}.`;
  }
  if (keys.at(-1) >= end) return `${name} فيه ${nDays(rest)} بس قبل ما تتم ${fmtNum(age)}.`;
  if (weekly) return `${keys[0] === addDays(satWeekKeys(today)[0], 7) ? 'الأسبوع الجاي' : name} لسه كامل في إيدك.`;
  return `${name} لسه كامل في إيدك: ${nDays(keys.length)}.`;
}

/** الرقم الكبير وجملته وخريطته. مابيبانش لو العمر مخفي، أو تاريخ الميلاد لسه ماتكتبش، أو العدّ خلص. */
function lifeBlock({ keys, weekly, anchor, s, end, hours, days, markOf }) {
  const closed = markOf(s.today) !== 'now';
  const from = closed ? addDays(s.today, 1) : s.today;
  if (!end || from >= end) return '';
  const age = normalizeSettings(s.settings).lifeTo;
  const judged = days.filter(x => x.key <= s.today && WORTH[markOf(x.key)]).map(x => x.key).sort();
  const good = judged.filter(k => markOf(k) === 'y').length;
  const field = lifeField({ weekly, anchor, today: s.today, start: judged[0] || s.today, end, markOf });
  const note = [
    field.unit === 'year' ? 'كل مربع سنة.' : '',
    good ? `${good === 1 ? 'يوم واحد كان يستحق' : `${nDays(good)} كانوا يستحقوا`} من اللي راح` : '',
  ].filter(Boolean).join(' ');
  return `<section class="lw" aria-label="فاضلك قد إيه"><div class="lw-n">${spanLeft(from, end, weekly).replace(/[٠-٩]+/g, '<b>$&</b>')} لحد سن ${fmtNum(age)}</div>
    <p>${periodLine({ keys, weekly, today: s.today, end, age, hours, markOf })}</p>
    ${fieldHtml(field, age)}${note ? `<div class="lw-k${good ? '' : ' q'}">${note}</div>` : ''}</section>`;
}

/** lifeFirst: فتحتها من «فاضلك كام يوم»، فالعدّ أول حاجة. وغير كده التقويم والمقارنة الأول. */
export function monthSheet(lifeFirst = false) {
  const life = '<div data-out="mlife" class="lw-box"></div>';
  return {
    label: 'التقويم والمقارنة',
    head: '<h2 data-out="mtitle"></h2>',
    body: `<div class="mnav">
      <button class="navb" type="button" data-act="mprev" aria-label="الفترة اللي فاتت">${ic(P.prev)}</button>
      <div class="cal-mode"><button type="button" data-act="period-mode" data-mode="month">شهر</button>
      <button type="button" data-act="period-mode" data-mode="week">أسبوع</button></div>
      <button class="navb" type="button" data-act="mnext" aria-label="الفترة اللي بعدها">${ic(P.next)}</button></div>
      ${lifeFirst ? life : ''}
      <div class="mgrid-cal" data-out="mgrid"></div>
      <div class="dl-k" data-out="mkey"></div>
      <div data-out="comparison" aria-live="polite"></div>
      ${lifeFirst ? '' : life}`,
    foot: '<div data-out="mfoot"></div>',
  };
}
/** بره فترة النهارده: ارجع لها. وفيها: ابدأ سطرك، لو لسه فيه سطر يتبدأ. */
const footHtml = (here, start) => {
  const go = !here ? '<button class="b-pri" type="button" data-act="mnow">ارجع للنهارده</button>'
    : start ? '<button class="b-pri" type="button" data-act="calstart" data-do="start">ابدأ سطر النهارده</button>' : '';
  return go ? `<div class="foot2"><button class="b-sec" type="button" data-close>تمام</button>${go}</div>` : '<button class="b-pri" type="button" data-close>تمام</button>';
};
/** دليل العلامات: كلماتك التلاتة دايماً، والباقي لو موجود في الفترة. */
const keyHtml = (marks, pct) => [
  ...Object.entries(WORTH), ...(marks.has('c') ? [['c', 'اتقفل من غير حكم']] : []), ...(marks.has('u') ? [['u', 'من غير حكم']] : []),
].map(([k, t]) => `<span><i class="${k}"></i>${t}</span>`).join('') + (pct ? '<span>٪ التسجيل</span>' : '');

/** المقارنة: جملة بالخلاصة، وتحتها كل حاجة بقيمتها وخطين (دلوقتي وقبل) والفرق بالكلام. */
function comparison({ keys, current, previous }, read, settings, { weekly, today }) {
  if (!current.length) return '<p class="note">الفترة دي لسه مبدأتش.</p>';
  const { rows, few, log } = compare({ keys: current, prev: previous, read, settings, today });
  const open = keys.includes(today);
  if (!rows.length) {
    if (!log.now && !log.was) return '<p class="note">مفيش تسجيل في الفترتين دول، فمفيش مقارنة.</p>';
    return `<section class="cmp" aria-label="المقارنة"><strong class="cmp-h">${open ? 'لسه بدري نقارن' : 'التسجيل مش كفاية للمقارنة'}</strong>
      <p class="cmp-n">المقارنة محتاجة ${fmtNum(MIN_DAYS)} أيام متسجلين على الأقل في كل ناحية.</p>
      ${open ? `<button class="b-sec" type="button" data-act="mprev">شوف ${weekly ? 'الأسبوع اللي فات' : monthName(previous[0])}</button>` : ''}</section>`;
  }
  const bar = (r, v) => `<i style="width:${Math.min(100, Math.max(0, Math.round(v / (r.max || 1) * 100)))}%"></i>`;
  return `<section class="cmp" aria-label="المقارنة"><strong class="cmp-h">${esc(headline(rows))}</strong>
    <div class="cmp-k"><span><i></i>${range(current)}</span><span><i></i>${range(previous)}</span></div>
    <ul class="cmp-l">${rows.map((r) => `<li><div class="cmp-a"><span>${esc(r.name)}</span><b>${r.now}</b></div>
      <div class="cmp-b" aria-hidden="true">${bar(r, r.v)}${bar(r, r.prev)}</div>
      <div class="cmp-a cmp-w"><span>كان ${r.was}</span><span class="${r.trend}">${r.trend === 'better' ? ic(P.check) : ''}${r.diff}</span></div></li>`).join('')}</ul>
    <p class="cmp-n">${few.length ? `لسه مش متسجل كفاية: ${esc(few.join('، و'))}. ` : ''}المتوسط من الأيام المتسجلة بس${current.includes(today) ? '، والنهارده مابيدخلش غير في النوم والصحيان' : ''}.</p></section>`;
}

/** more: { days: كل الأيام، hours: فاضل كام ساعة من النهارده، start: فيه سطر يتبدأ }. */
export function updateMonth(root, anchor, s, read, weekly, { days = [], hours = 0, start = false } = {}) {
  const grid = root?.querySelector('[data-out="mgrid"]');
  if (!grid) return;
  const out = (k, html) => setHtml(root.querySelector(`[data-out="${k}"]`), html);
  const p = periods(anchor, s.today, weekly);
  const title = weekly ? range(p.keys) + ' ' + arDigits(p.keys.at(-1).slice(0, 4))
    : date(anchor).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
  out('mtitle', title);
  for (const b of root.querySelectorAll('.cal-mode button')) {
    b.setAttribute('aria-pressed', String((b.dataset.mode === 'week') === weekly));
  }
  const end = lifeEnd(s.settings, s.today);
  const seen = new Map();
  const markOf = k => {
    if (!seen.has(k)) seen.set(k, dayMark(k, k > s.today ? null : read(k), { today: s.today, end }));
    return seen.get(k);
  };
  out('mlife', lifeBlock({ keys: p.keys, weekly, anchor, s, end, hours, days, markOf }));
  let cells = satWeekKeys(s.today).map(k => `<span class="mh" aria-hidden="true">${WD[date(k).getDay()]}</span>`).join('');
  cells += '<span></span>'.repeat((date(p.keys[0]).getDay() + 1) % 7);
  let logged = false;
  for (const k of p.keys) {
    const mark = markOf(k);
    // الحكم أهم من نسبة التسجيل: النسبة بتبان لليوم اللي مالوش حكم بس
    const pct = mark === 'u' || mark === 'c' ? dayProgress(read(k), s.settings) : 0;
    logged ||= pct > 0;
    cells += `<button type="button" class="cal-day dl ${mark}${k === s.cur && k !== s.today ? ' sel' : ''}"
      data-act="day" data-key="${k}" ${k === s.today ? 'aria-current="date"' : ''}
      aria-label="${short(k)}${k === s.today ? '، النهارده' : ''}: ${sayMark(mark, { pct, hours })}">${fmtNum(+k.slice(-2))}${pct ? `<small>${fmtNum(pct)}٪</small>` : ''}</button>`;
  }
  out('mgrid', cells);
  out('mkey', keyHtml(new Set(p.keys.map(markOf)), logged));
  out('comparison', comparison(p, read, s.settings, { weekly, today: s.today }));
  out('mfoot', footHtml(p.keys.includes(s.today), start));
}
