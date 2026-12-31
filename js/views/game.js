// views/game.js — طريق اليوم في شكل «رحلة»: الخمس محطات فوق «اليوم»، وشاشة «نقطك».
// الدايرة مكان، والمعيّن نقطة (نفس رسمة الصفر في «+١٠»: نقطة قلم البوص). والأخضر = اتعمل، والعنبري = دلوقتي.
// الوصلة بين محطتين بتخضرّ لما الاتنين يخلصوا. ومفيش سلسلة ولا دروع: اليوم اللي يفوت مابيصفّرش حاجة.

import { fmtNum, longDate } from '../logic.js';
import { XP } from '../game.js';
import { esc, ic, ico, P } from '../ui.js';
import { DAY_TOPO } from './mapart.js';

// ---------- النقطة والرقم ----------
export const NQ = 'M0 45L45 0L100 55L55 100Z';
export const nq = (size, cls = '') => `<svg class="nqs${cls ? ` ${cls}` : ''}" viewBox="-5 -5 110 110" width="${size}" height="${size}" aria-hidden="true"><path d="${NQ}"/></svg>`;
export const PLUS = '<svg class="pl-s" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 .8v8.4M.8 5h8.4"/></svg>';
/** «٣ نقط» و«٤٠ نقطة»: من ٣ لـ ١٠ جمع، والباقي مفرد. */
export const ptsUnit = (n) => (n % 100 >= 3 && n % 100 <= 10 ? 'نقط' : 'نقطة');
/** «+٤٠»: الزائد مرسوم وأخف من الرقم، ومن الشمال لليمين كقطعة واحدة. */
export const plus = (n, cls = '') => `<span class="pts${cls ? ` ${cls}` : ''}" dir="ltr" role="img" aria-label="${fmtNum(n)} ${ptsUnit(n)}">${PLUS}<b>${fmtNum(n)}</b></span>`;
/** رقم كل خانة فيه لوحدها، عشان الخانة اللي اتغيّرت بس هي اللي تلف (fx.js: count). */
export const digits = (n) => fmtNum(n).split('').map((d) => `<span class="dg"><i>${d}</i></span>`).join('');
const num = (n, cls = '') => `<b class="num${cls ? ` ${cls}` : ''}" data-n="${n}" dir="ltr">${digits(n)}</b>`;
const zero = (n) => (n ? fmtNum(n) : 'صفر');

// ---------- الطريق ----------
const bez = (p, t) => [0, 1].map((a) => (1 - t) ** 3 * p[0][a] + 3 * (1 - t) ** 2 * t * p[1][a] + 3 * (1 - t) * t * t * p[2][a] + t ** 3 * p[3][a]);
/** حالة كل وصلة: خضرا لما طرفيها خلصوا، وعنبري للوصلة اللي بتودّي للمحطة اللي عليها الدور، ولما اليوم يتقفل اللي ما اتمشتش بترفع. */
export function segStates(states, shut = false) {
  const last = states.length - 2;
  return states.slice(1).map((s, i) => {
    const on = states[i] === 'done' && (s === 'done' || (shut && i === last));
    return on ? 'on' : shut ? 'by' : s === 'now' ? 'nx' : '';
  });
}
function road(states, shut) {
  const k = states.length;
  const pt = states.map((_, i) => [1000 * (1 - (i + 0.5) / k), i % 2 ? 32 : 20]);
  const curve = (i) => [pt[i], [pt[i][0] - 520 / k, pt[i][1]], [pt[i + 1][0] + 520 / k, pt[i + 1][1]], pt[i + 1]];
  const d = (i) => { const c = curve(i).map((q) => q.map(Math.round).join(' ')); return `M${c[0]}C${c.slice(1).join(' ')}`; };
  const S = segStates(states, shut);
  const at = k > 2 ? [0.39, 0.5, 0.61] : Array.from({ length: 13 }, (_, i) => 0.17 + 0.055 * i);
  const dots = S.map((st, i) => at.map((f) => {
    const x = pt[i][0] + (pt[i + 1][0] - pt[i][0]) * f;
    let lo = 0;
    let hi = 1;
    for (let n = 0; n < 20; n += 1) { const m = (lo + hi) / 2; if (bez(curve(i), m)[0] > x) lo = m; else hi = m; }
    return `<i class="${st}" data-s="${i}" style="left:${(x / 10).toFixed(1)}%;top:${bez(curve(i), lo)[1].toFixed(1)}px"></i>`;
  }).join('')).join('');
  const path = (cls) => S.map((st, i) => `<path class="${cls(st)}" d="${d(i)}"/>`).join('');
  return `<svg class="gm-road" viewBox="0 0 1000 52" preserveAspectRatio="none" aria-hidden="true">${path((s) => `road${s === 'by' ? ' by' : ''}`)}${path((s) => `went ${s}`)}</svg><span class="gm-dots" aria-hidden="true">${dots}</span>`;
}
const topo = `<svg class="gm-topo" viewBox="0 0 375 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="topo" d="${DAY_TOPO}"/></svg>`;

const ST_WORD = { done: 'اتعملت', now: 'دلوقتي', later: 'لسه', none: 'مفيش مشروع شغّال' };
/** المحطة بتوديك فين. */
const GO = {
  wake: 'data-act="sheet" data-sheet="sleep"',
  next: 'data-act="tab" data-tab="time"',
  min: 'data-act="scroll" data-to="min-sec"',
  day: 'data-act="tab" data-tab="time"',
  close: 'data-act="room" data-v="close"',
};

/** الطريق فوق «اليوم». بعد غياب يومين بيبقى محطتين بس: إنت هنا، و١٠ دقايق. */
export function dayRoad(g, { isToday = true, back = false, rescue = false } = {}) {
  if (!g) return '';
  if (back) {
    return `<section class="gm gm-back" aria-label="الرجوع">${topo}<div class="gm-tr">${road(['here', 'now'], false)}
      <ol class="gm-path" style="--n:2"><li class="gm-st here"><span class="gm-ic">${ico('sun')}</span><span class="gm-n">إنت هنا</span></li>
      <li class="gm-st now dn"><button type="button" ${GO.next}><span class="gm-ic">${ic(P.flag)}</span><span class="gm-n">١٠ دقايق</span></button></li></ol></div></section>`;
  }
  // من غير مشروع مفيش «الحد الأدنى» ينزله: «الخطة». و«وقتك ضيق؟» مالهاش غرفة قفلة: النوم
  const go = (s) => (s.id === 'min' && s.state === 'none' ? 'data-act="tab" data-tab="tasks"'
    : s.id === 'close' && rescue ? 'data-act="scroll" data-to="rescue-sleep"' : GO[s.id]);
  const mark = (s) => (s.id === 'close' ? ico('moon') : ic(P[s.icon]));
  const li = g.stations.map((s, i) => `<li class="gm-st ${s.state}${i % 2 ? ' dn' : ''}" data-st="${s.id}">
      <button type="button" ${go(s)} aria-label="${esc(`${s.name}: ${ST_WORD[s.state]}`)}">
        <span class="gm-ic" aria-hidden="true">${mark(s)}<span class="gm-ink">${s.id === 'close' ? ico('moon') : ic(P.check)}</span></span><span class="gm-n" aria-hidden="true">${esc(s.name)}</span>
      </button></li>`).join('');
  const n = g.day?.total || 0;
  return `<section class="gm${g.shut ? ' shut' : ''}" aria-label="طريق اليوم">${topo}
    <div class="gm-tr">${road(g.stations.map((s) => s.state), g.shut)}<ol class="gm-path" style="--n:${g.stations.length}">${li}</ol></div>
    <button type="button" class="gm-foot" data-act="points">
      <span class="gm-tot">${nq(12)}<span>${isToday ? 'النهارده' : 'اليوم ده'} ${n ? `${num(n)} ${ptsUnit(n)}` : 'لسه بيبدأ'}</span></span>
      <span class="gm-wn"><span>مشاريعك: ${g.week.n ? `${num(g.week.n, 'wn')} من آخر ٧ أيام` : 'آخر ٧ أيام'}</span>${ic(P.chev)}</span>
    </button>
  </section>`;
}

// ---------- «نقطك» ----------
const WD = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
// الخاتم: مربعين فوق بعض (نجمة تمانية)
const SEAL = `M${Array.from({ length: 8 }, (_, k) => [[48, (k * Math.PI) / 4], [36.7, ((k + 0.5) * Math.PI) / 4]]
  .map(([r, a]) => `${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}`).join('L')).join('L')}Z`;

function badge(b) {
  const icon = b.icon === 'moon' || b.icon === 'trophy' ? ico(b.icon) : ic(P[b.icon]);
  const pct = b.got ? 0 : Math.round((100 * b.cur) / b.of);
  const sub = b.got ? 'اتكسبت' : b.pct || !b.cur ? b.how : `خلّصت ${fmtNum(b.cur)} من ${fmtNum(b.of)}`;
  return `<div class="bdg${b.got ? ' got' : ''}"><span class="bdg-s"><svg class="kh" viewBox="0 0 100 100" aria-hidden="true"><path d="${SEAL}"/></svg>${icon}</span>
    <span class="bdg-t"><b>${esc(b.name)}</b><span>${esc(sub)}</span>${pct ? `<span class="gm-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>` : ''}</span></div>`;
}

/** استمرارك الأول، وبعده النقط ومنين جت، والمستوى والشارات في الآخر. */
export function pointsSheet(g, { isToday = true } = {}) {
  const lv = g.level;
  const pct = Math.max(1, Math.min(100, Math.round((lv.into / lv.need) * 100)));
  const parts = g.day?.parts || [];
  const total = g.day?.total || 0;
  const got = g.badges.filter((b) => b.got).length;
  const week = `<div class="wk7"><p>حرّكت مشاريعك <b>${g.week.n ? `${fmtNum(g.week.n)} من آخر ٧ أيام` : 'آخر ٧ أيام'}</b></p>
      <ol>${g.week.days.map((d) => `<li class="${d.on ? 'on' : ''}"><i aria-hidden="true">${d.on ? ic(P.check) : ''}</i><span>${WD[new Date(`${d.key}T12:00:00`).getDay()]}</span><span class="sr">${esc(longDate(d.key))}: ${d.on ? 'اتحرّكت' : 'من غير حركة'}</span></li>`).join('')}</ol>
      <small>اليوم اللي يفوت مابيصفّرش حاجة.</small></div>`;
  const list = parts.length
    ? `<section class="v-list gm-parts">${parts.map((x) => `<div class="v-row"><span class="v-n">${esc(x.label)}</span>${plus(x.xp, 'li')}</div>`).join('')}</section>`
    : `<p class="hint">النقط بتظهر هنا أول ما تسجّل حاجة ${isToday ? 'النهارده' : 'في اليوم ده'}.</p>`;
  // لحد نص الطريق بيقول جمعت كام، وبعده بيقول فاضل كام
  const lvTxt = lv.into * 2 > lv.need ? `فاضل ${fmtNum(lv.need - lv.into)} ${ptsUnit(lv.need - lv.into)} للي بعده` : `جمعت ${zero(lv.into)} من ${fmtNum(lv.need)} نقطة`;
  const level = `<div class="lvb"><span class="lvn" aria-hidden="true"><svg viewBox="-6 -6 112 112"><path class="trk" d="M45 0L0 45L55 100L100 55Z"/><path class="p" pathLength="100" stroke-dasharray="${pct} 100" d="M45 0L0 45L55 100L100 55Z"/></svg><b>${fmtNum(lv.level)}</b></span>
      <span><b>المستوى ${fmtNum(lv.level)}</b><span>${lvTxt}</span></span></div>`;
  return {
    head: '<h2>نقطك</h2>',
    label: 'نقطك',
    body: `${week}
      <div class="sec"><b>نقط ${isToday ? 'النهارده' : 'اليوم ده'}</b>${total ? `<b class="sum-n">${fmtNum(total)}</b>` : ''}</div>
      ${list}
      <p class="hint">خطوة مشروعك هي أعلى حاجة: ${fmtNum(XP.next)}. والقفلة ${fmtNum(XP.close)}. والصلاة والورد والأذكار برا الحساب خالص.</p>
      ${level}
      <div class="sec"><b>الشارات</b><span>${got ? `${fmtNum(got)} من ${fmtNum(g.badges.length)}` : fmtNum(g.badges.length)}</span></div>
      <div class="bdgs">${g.badges.map(badge).join('')}</div>`,
  };
}
