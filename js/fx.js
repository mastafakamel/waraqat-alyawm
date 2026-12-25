// fx.js — حركة الإنجاز. القاعدة: البيانات بتتحفظ مع الدوسة نفسها، والحركة بتحكي اللي حصل بعدها.
// - الرقم («+٤٠») بيطلع من مكان الدوسة، ونقطته بتطير لمكانها. في «رحلة» بس، و«حجري» بيحبّر السطر من غير أرقام.
// - الصندوق بيستنى ثانية واحدة بالكتير قبل ما يتبدّل (held)، وأي دوسة تانية بتخلّص الحركة فوراً (flush).
// - «تقليل الحركة»: الرقم بيظهر ثابت، والتبديل مباشر.

import { arDigits, fmtNum } from './logic.js';
import { ic, P } from './ui.js';
import { digits, nq, plus, ptsUnit } from './views/game.js';

const OUT = 'cubic-bezier(.16,1,.3,1)'; // بيدخل بسرعة ويهدى
const IO = 'cubic-bezier(.45,0,.2,1)';
const HIT = 'cubic-bezier(.5,0,.75,.4)'; // نزلة الختم
const BACK = 'cubic-bezier(.34,1.4,.64,1)';

const live = new Set(); // حركات شغّالة
const timers = new Set();
const loose = new Set(); // أرقام ونقط طايرة فوق الصفحة
let release = null; // التبديل اللي مستني الحركة

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** true = الرسمة مستنية حركة الإنجاز تخلص. */
export const held = () => !!release;

function run(el, frames, delay, duration, easing = OUT, gone = null) {
  if (!el?.animate) return;
  const a = el.animate(frames, { delay, duration, easing, fill: 'both' });
  live.add(a);
  // gone: حاجة مؤقتة بتتشال مع آخر لقطة. وغير كده الحركة بتتلغي عشان الـ CSS يرجع يحكم
  a.finished.then(() => { live.delete(a); if (gone) { gone.remove(); loose.delete(gone); } else a.cancel(); }).catch(() => {});
}
function at(ms, fn) {
  const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
  timers.add(t);
}
/** بيخلّص كل حاجة في لحظتها: الأرقام بتختفي، والصندوق بيتبدّل. */
export function flush() {
  timers.forEach(clearTimeout);
  timers.clear();
  live.forEach((a) => a.cancel());
  live.clear();
  loose.forEach((x) => x.remove());
  loose.clear();
  letGo();
}
function letGo() {
  const fn = release;
  release = null;
  fn?.();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

/** نص العنصر بالنسبة للصفحة: لو الصفحة اتحركت، الرقم بيتحرك معاها. */
export function spot(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY, w: r.width, h: r.height };
}
function put(html, { x, y }) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const n = t.content.firstElementChild;
  n.style.left = `${x}px`;
  n.style.top = `${y}px`;
  document.body.append(n);
  loose.add(n);
  return n;
}
const gain = (v, cls, p) => put(`<span class="gain" dir="ltr" aria-hidden="true">${plus(v, cls)}</span>`, p);
function still(v, cls, p) {
  const n = gain(v, cls, p);
  at(1200, () => { n.remove(); loose.delete(n); });
}
/** قارئ الشاشة: الرقم اللي طلع بيتقال مرة واحدة. */
function say(text) {
  let l = document.getElementById('fx-say');
  if (!l) {
    l = document.createElement('p');
    l.id = 'fx-say';
    l.className = 'sr';
    l.setAttribute('role', 'status');
    document.body.append(l);
  }
  l.textContent = text;
}

/** النقطة بتطير في قوس: العرض والطول كل واحد بمنحنى لوحده. */
function fly(a, b, { delay, dur, size = 16, from = 0.45 }) {
  const o = put(`<span class="flyer" aria-hidden="true"><span>${nq(size)}</span></span>`, a);
  run(o, [{ transform: 'none' }, { transform: `translateX(${b.x - a.x}px)` }], delay, dur, 'cubic-bezier(.6,0,.2,.9)');
  run(o.firstChild, [{ transform: 'none' }, { transform: `translateY(${b.y - a.y}px)` }], delay, dur, 'cubic-bezier(.3,.45,.45,1)');
  run(o.firstChild.firstChild, [
    { transform: `scale(${from})`, opacity: 0 }, { transform: `scale(${from})`, opacity: 1, offset: 0.03 },
    { transform: 'scale(1) rotate(-14deg)', opacity: 1, offset: 0.3 }, { transform: 'scale(.7)', opacity: 1, offset: 0.94 },
    { transform: 'scale(.4)', opacity: 0 },
  ], delay, dur + 40, 'linear', o);
}

/** المجموع: الخانة اللي اتغيّرت بس هي اللي بتلف. الرقم الجديد مرسوم خلاص، وfrom هو القديم. data-flat: مكتوب من غير فاصلة الألوف. */
export function count(b, from, delay = 0) {
  const to = +(b?.dataset.n || 0);
  if (!b || from === to || calm()) return;
  const now = [...b.children];
  const old = from ? ('flat' in b.dataset ? arDigits(from) : fmtNum(from)).split('') : [];
  while (old.length < now.length) old.unshift('');
  const s = to > from ? 1 : -1;
  now.forEach((g, i) => {
    const n = g.lastElementChild;
    if (old[i] === n.textContent) return;
    const wait = delay + (now.length - 1 - i) * 50;
    run(n, [{ transform: `translateY(${s * 45}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], wait, 320);
    if (!old[i]) return;
    const o = document.createElement('i');
    o.className = 'old';
    o.setAttribute('aria-hidden', 'true');
    o.textContent = old[i];
    g.prepend(o);
    loose.add(o);
    run(o, [{ transform: 'none', opacity: 1 }, { transform: `translateY(${-s * 45}%)`, opacity: 0 }], wait, 320, OUT, o);
  });
}

const rise = (els, delay, step, y = 6) => els.forEach((e, i) => run(e, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], delay + i * step, 260));
const press = (el, delay) => run(el, [{ transform: 'none' }, { transform: 'translateY(3px)', offset: 0.35 }, { transform: 'none' }], delay, 300, IO);
const ink = (el, delay) => run(el, [{ clipPath: 'circle(0% at 50% 45%)' }, { clipPath: 'circle(75% at 50% 45%)' }], delay, 260);

// ---------- السطر ----------
/** «ابدأ»: السطر الرصاص بيتحوّل لكهرماني، من أوله لآخره. */
export function lineStarted() {
  if (calm()) return;
  const y = document.querySelector('.yd-box .yl.run');
  if (!y) return;
  y.querySelectorAll('.yl-p i').forEach((e, i) => run(e, [{ opacity: 0.2, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], i * 22, 180));
  run(y.querySelector('u'), [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0)' }], 0, 320, IO);
}

/**
 * «خلصته»: الرقم مكان الزرار، ونقطته بتطير للعلم، والسطر بيتحبّر، وبعدها الصندوق بيقول «كده ١٠ من ٢٥».
 * save بيحفظ على طول (والرسمة مستنية)، وبيرجّع الرقم اللي زاد. show بيرسم.
 */
export function lineDone(btn, save, show) {
  flush();
  const box = btn?.closest('.yd-box');
  const y = box?.querySelector('.yl');
  const p = btn && spot(btn);
  if (!box || calm()) {
    const n = save();
    if (n > 0) { say(`${fmtNum(n)} ${ptsUnit(n)}`); if (p) still(n, 'lg', p); }
    return;
  }
  release = () => {
    const h = box.offsetHeight;
    box.inert = false;
    show();
    settle(h);
  };
  let n = 0;
  try { n = save(); } catch (e) { letGo(); throw e; } // لو الحفظ وقع، الشاشة ماتفضلش واقفة مستنية
  box.inert = true; // الدوسة التانية على نفس الزرار مابتعملش حاجة، وأي مكان تاني شغّال
  const flag = y?.querySelector('.yl-b'); // سؤال «خد منك قد إيه» مالوش سطر مرسوم: الرقم بس
  box.querySelectorAll('button').forEach((x) => { if (x !== btn) x.classList.add('fx-off'); });
  if (n > 0) {
    say(`${fmtNum(n)} ${ptsUnit(n)}`);
    btn.style.visibility = 'hidden';
    const g = gain(n, 'lg', p);
    run(g, [{ opacity: 0, transform: 'translateY(8px) scale(.8)' }, { opacity: 1, transform: 'none' }], 20, 240);
    run(g.firstChild, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], 780, 180, 'ease-in', g);
    const num = spot(g.querySelector('b'));
    if (flag) fly({ x: num.x + num.w / 2 - 6, y: p.y }, spot(flag), { delay: 200, dur: 420 });
  } else {
    btn.classList.add('fin');
    btn.innerHTML = `${ic(P.check)}تمّت`;
  }
  if (y) at(n > 0 ? 600 : 80, () => {
    y.className = 'yl ink inking'; // المسار القديم بيفضل تحت الحبر لحد ما يتغطّى
    ink(y.querySelector('.gm-ink'), 0);
    press(flag, 0);
    run(y.querySelector('u'), [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0)' }], 120, 280, IO);
    y.querySelectorAll('.yl-p i').forEach((e, i) => run(e, [{ opacity: 0 }, { opacity: 0.6 }], 120 + i * 20, 120));
  });
  at(n > 0 ? 1080 : 620, letGo);
}
/** بعد التبديل: الصندوق بيوصل لطوله الجديد، وخانة الخطوة بتطلع، وسطر بكرة بيتكتب. */
function settle(h0) {
  const box = document.querySelector('.yd-box');
  if (!box) return;
  const h1 = box.offsetHeight;
  if (h0 !== h1) run(box, [{ height: `${h0}px`, overflow: 'clip' }, { height: `${h1}px`, overflow: 'clip' }], 0, 280);
  rise([...box.children].filter((e) => !e.matches('.yl')), 0, 30);
  run(box.querySelector('.yb-seg .n'), [{ transform: 'scaleY(.2)' }, { transform: 'none' }], 160, 280, BACK);
  run(box.querySelector('.tom b'), [{ clipPath: 'inset(-4px 0 -4px 100%)' }, { clipPath: 'inset(-4px 0)' }], 420, 460, IO);
}

// ---------- الحاجات الصغيرة ----------
/** «+٥» جنب الحاجة اللي اتعلّمت. الدوسات السريعة ورا بعض بيطلع منها رقم واحد. */
let small = 0;
export function earned(p, n) {
  clearTimeout(small);
  if (!p || n <= 0) return;
  small = setTimeout(() => {
    say(`${fmtNum(n)} ${ptsUnit(n)}`);
    if (calm()) return still(n, 'sm', p);
    const g = gain(n, 'sm', p);
    run(g, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 0, 200);
    return run(g.firstChild, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], 660, 180, 'ease-in', g);
  }, 140);
}
/** ركن البلاطة: الرقم مابيغطيش اسم العادة. */
export const corner = (el) => { const p = spot(el); return { x: p.x + p.w / 2 - 24, y: p.y - p.h / 2 + 17 }; };

let base = null; // المجموع قبل أول دوسة في السلسلة
let baseT = 0;
/** بلاطة العادة بعد ما اتعلّمت: العلامة بتتختم، والمجموع بيزيد مرة واحدة. */
export function habitMarked(tile, full, was) {
  if (calm()) return;
  if (full && tile) {
    run(tile, [{ transform: 'translateY(2px)' }, { transform: 'none' }], 0, 220);
    run(tile.querySelector('.ht-st'), [{ transform: 'scale(.4)' }, { transform: 'none' }], 0, 260, BACK);
    run(tile.querySelector('.ht-ic'), [{ transform: 'scale(.92)' }, { transform: 'none' }], 0, 260, BACK);
  }
  if (was == null) return;
  base ??= was;
  count(document.querySelector('.gm-tot .num'), base, 160);
  clearTimeout(baseT);
  baseT = setTimeout(() => { base = null; }, 160);
}
/** الصلاة: علامة هادية، ومن غير أي رقم. */
export function prayed(el) {
  if (!calm()) run(el, [{ transform: 'translateY(2px)' }, { transform: 'none' }], 0, 240);
}

// ---------- الهيدر ----------
/** أول فتحة في اليوم: خط النهارده بيبدأ مليان وينزل لحد دلوقتي. */
export function dayOpens() {
  const i = document.querySelector('.wd.is-today .ds.now i');
  if (i && !calm()) run(i, [{ width: '100%' }, { width: getComputedStyle(i).width }], 200, 600, 'cubic-bezier(.3,0,.2,1)');
}
/** القفلة: اللي فاضل من اليوم بيخلص، وحكمك بيملا مكانه، والرقم ينقص يوم مع رقم الكارت. pct: كان فاضل قد إيه، وfrom: الرقم قبلها. */
export function dayEnds(pct, from) {
  const cell = document.querySelector('.wd.is-today');
  const bar = cell?.querySelector('.ds');
  if (!bar || calm()) return;
  const wait = document.querySelector('.done-card .om .num') ? 520 : 0;
  const ghost = document.createElement('span');
  ghost.className = 'ds now ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.innerHTML = '<i></i>';
  cell.append(ghost);
  loose.add(ghost);
  run(ghost.firstChild, [{ width: `${pct}%` }, { width: '0%' }], wait, 240, 'ease-in');
  run(ghost, [{ opacity: 1 }, { opacity: 0 }], wait + 240, 120, 'linear', ghost);
  const drawn = bar.classList.contains('y') || bar.classList.contains('b');
  run(bar, drawn ? [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0)' }] : [{ opacity: 0 }, { opacity: 1 }], wait + 240, 320);
  count(document.querySelector('.dl-p .num'), from, wait + 560);
}

// ---------- القفلة ----------
/**
 * «يوم من عمرك»: ساعات اليوم (bar) بتتلم في آخر خانة من الـ ٣٠، والرقم بينقص واحد.
 * بيرجّع كام مللي ثانية قبل ما اللي بعدها يبدأ، عشان الحكاية تتقال قبل النقط.
 */
function dayFolds(card, bar) {
  const cell = card.querySelector('.om-30 .t');
  if (!cell) return 0;
  const grid = cell.parentElement;
  const g = grid.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  run(grid, [{ opacity: 0 }, { opacity: 1 }], 720, 240);
  run(card.querySelector('.om-c'), [{ opacity: 0 }, { opacity: 1 }], 760, 240);
  run(cell, [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'none' }], 980, 240, BACK);
  const f = put(bar, { x: g.left + scrollX, y: g.top + scrollY - 8 });
  if (f.childElementCount) {
    f.style.width = `${g.width}px`;
    const h = f.offsetHeight;
    run(f, [
      { opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: 0.3 }, { opacity: 1, transform: 'none', offset: 0.5, easing: 'cubic-bezier(.6,0,.2,1)' },
      { opacity: 1, transform: `translate(${c.left - g.left}px, ${c.top - g.top + 8}px) scale(${c.width / g.width}, ${c.height / h})` },
    ], 200, 820, 'ease-out', f);
  } else { f.remove(); loose.delete(f); }
  const num = card.querySelector('.om .num');
  count(num, +num.dataset.n + 1, 1080);
  rise([card.querySelector('.om-end')].filter(Boolean), 1240, 0);
  return 1000;
}
/** الهلال بيتختم، واللي عملته بيطلع سطر سطر. وفي «رحلة» ختم «+٢٠» بيطير لمحطة القفلة، والمجموع بيزيد. */
export function dayClosed(n, was, bar = '') {
  const card = document.querySelector('.done-card');
  if (n > 0) say(`${fmtNum(n)} ${ptsUnit(n)}`);
  if (!card) return;
  const moon = card.querySelector('.dn-moon');
  const p = { x: spot(card).x - spot(card).w / 2 + 58, y: spot(moon).y };
  if (calm()) { if (n > 0) still(n, 'lg', p); return; }
  run(moon, [{ opacity: 0, transform: 'scale(1.5) rotate(-10deg)' }, { opacity: 1, transform: 'scale(.95)', offset: 0.75 }, { opacity: 1, transform: 'none' }], 60, 320, HIT);
  run(card, [{ transform: 'none' }, { transform: 'translateY(2px)', offset: 0.4 }, { transform: 'none' }], 280, 200, 'ease-out');
  rise([card.querySelector('.dn-top p')], 340, 0);
  rise([...card.querySelectorAll('.dn-did small, .dn-did li')], 440, 70);
  const w = bar ? dayFolds(card, bar) : 0;
  const st = document.querySelector('.gm-st[data-st="close"]');
  if (!(n > 0) || !st) return;
  const s = put(`<span class="gain seal" dir="ltr" aria-hidden="true"><span class="seal-in">${nq(72)}${plus(n)}</span></span>`, p);
  run(s, [{ opacity: 0, transform: 'scale(1.2) rotate(-8deg)' }, { opacity: 1, transform: 'scale(.96)', offset: 0.75 }, { opacity: 1, transform: 'none' }], 420 + w, 300, HIT);
  run(s.querySelector('.pts'), [{ opacity: 1 }, { opacity: 0 }], 1320 + w, 120, 'linear', null);
  run(s.firstChild, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.22)', opacity: 1, offset: 0.98 }, { transform: 'scale(.22)', opacity: 0 }], 1340 + w, 220, IO, s);
  fly(p, spot(st.querySelector('.gm-ic')), { delay: 1540 + w, dur: 420, from: 1 });
  ink(st.querySelector('.gm-ink'), 1940 + w);
  press(st.querySelector('.gm-ic'), 1940 + w);
  const road = [...document.querySelectorAll('.gm-road .went')].at(-1);
  if (road?.classList.contains('on')) run(road, [{ clipPath: 'inset(-20px 0 -20px 100%)' }, { clipPath: 'inset(-20px 0 -20px 0)' }], 2000 + w, 260, IO);
  count(document.querySelector('.gm-tot .num'), was, 2020 + w);
}
