import { arDigits, fmtNum, keyOf, addDays, satWeekKeys, dayStatus, dayProgress, habitsDone } from '../logic.js';
import { ic, P, setHtml } from '../ui.js';

const WD = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const date = k => new Date(k + 'T12:00:00');
const short = k => date(k).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
const range = keys => keys.length === 1 ? short(keys[0]) : `${short(keys[0])} – ${short(keys.at(-1))}`;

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

export function summarize(keys, read, settings) {
  let logged = 0, full = 0, progress = 0, habits = 0, mood = 0, ratings = 0;
  for (const k of keys) {
    const d = read(k) || {};
    const status = dayStatus(d, settings);
    if (status === 'none') continue;
    logged++;
    if (status === 'full') full++;
    progress += dayProgress(d, settings);
    habits += habitsDone(d, settings);
    if (+d.mood > 0) { mood += +d.mood; ratings++; }
  }
  return { logged, full, progress: logged ? Math.round(progress / keys.length) : null,
    habits, mood: ratings ? mood / ratings : null, ratings };
}

export function monthSheet() {
  return {
    label: 'التقويم والمقارنة',
    head: '<h2 data-out="mtitle"></h2>',
    body: `<div class="mnav">
      <button class="navb" type="button" data-act="mprev" aria-label="الفترة اللي فاتت">${ic(P.prev)}</button>
      <div class="cal-mode"><button type="button" data-act="period-mode" data-mode="month">شهر</button>
      <button type="button" data-act="period-mode" data-mode="week">أسبوع</button></div>
      <button class="navb" type="button" data-act="mnext" aria-label="الفترة اللي بعدها">${ic(P.next)}</button></div>
      <div class="mgrid-cal" data-out="mgrid"></div>
      <div class="legend-s">تسجيل الأساسيات <span>أقل ${[0,1,2,3,4,5].map(i => `<i class="heat-${i}"></i>`).join('')} أكتر</span></div>
      <div data-out="comparison" aria-live="polite"></div>`,
    foot: '<div class="foot2"><button class="b-sec" type="button" data-close>تمام</button><button class="b-pri" type="button" data-act="today">النهارده</button></div>',
  };
}

function comparison({ current, previous }, read, settings) {
  if (!current.length) return '<p class="note">الفترة دي لسه مبدأتش.</p>';
  const a = summarize(current, read, settings);
  const b = summarize(previous, read, settings);
  if (!a.logged && !b.logged) return '<p class="note">اختار يوم وسجّل فيه عشان تبدأ المقارنة.</p>';
  const diff = a.progress - b.progress;
  const insight = !a.logged || !b.logged ? 'مفيش تسجيل في واحدة من الفترتين'
    : !diff ? 'نفس نسبة تسجيل الأساسيات'
    : `تسجيل الأساسيات ${diff > 0 ? 'زاد' : 'قلّ'} بـ ${fmtNum(Math.abs(diff))} نقطة مئوية`;
  const val = (s, k) => s[k] == null || (!s.logged && k !== 'logged') ? '—'
    : fmtNum(s[k]) + (k === 'progress' ? '٪' : '');
  const rows = [['progress','تسجيل الأساسيات'], ['logged','أيام فيها تسجيل'], ['full','أيام مكتملة'], ['habits','مرات إتمام العادات'], ['mood','المزاج من ٥']];
  return `<section class="cal-summary"><strong>${insight}</strong>
    <table><thead><tr><th>المقارنة</th><th>المعروض<br>${range(current)}</th><th>السابق<br>${range(previous)}</th></tr></thead>
    <tbody>${rows.map(([k,label]) => `<tr><th scope="row">${label}</th><td>${val(a,k)}</td><td>${val(b,k)}</td></tr>`).join('')}</tbody></table>
    <div class="note">بنقارن أول ${fmtNum(current.length)} يوم من كل فترة. الأيام الفاضية بتتحسب بصفر في نسبة التسجيل. متوسط المزاج من التقييمات بس (${fmtNum(a.ratings)} مقابل ${fmtNum(b.ratings)}).</div></section>`;
}

export function updateMonth(root, anchor, s, read, weekly) {
  const grid = root?.querySelector('[data-out="mgrid"]');
  if (!grid) return;
  const p = periods(anchor, s.today, weekly);
  const title = weekly ? range(p.keys) + ' ' + arDigits(p.keys.at(-1).slice(0, 4))
    : date(anchor).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
  setHtml(root.querySelector('[data-out="mtitle"]'), title);
  for (const b of root.querySelectorAll('.cal-mode button')) {
    b.setAttribute('aria-pressed', String((b.dataset.mode === 'week') === weekly));
  }
  let cells = WD.map(d => `<span class="mh" aria-hidden="true">${d}</span>`).join('');
  cells += '<span></span>'.repeat((date(p.keys[0]).getDay() + 1) % 7);
  for (const k of p.keys) {
    const d = read(k);
    const future = k > s.today;
    const pct = dayProgress(d, s.settings);
    const empty = dayStatus(d, s.settings) === 'none';
    const level = empty ? 0 : pct === 100 ? 5 : 1 + Math.floor(pct / 25);
    const label = future ? 'يوم جاي' : empty ? 'فاضي' : `الأساسيات ${fmtNum(pct)}٪`;
    cells += `<button type="button" class="cal-day ${future ? 'upcoming' : 'heat-' + level}${k === s.cur ? ' sel' : ''}"
      data-act="day" data-key="${k}" ${k === s.today ? 'aria-current="date"' : ''}
      aria-label="${short(k)}، ${label}">${fmtNum(+k.slice(-2))}${!future && !empty ? `<small>${fmtNum(pct)}٪</small>` : ''}</button>`;
  }
  setHtml(grid, cells);
  setHtml(root.querySelector('[data-out="comparison"]'), comparison(p, read, s.settings));
}
