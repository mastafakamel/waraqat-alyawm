// views/game.js — خريطة اليوم فوق «اليوم» (2026-12-22): المستوى والنقط والسلسلة في سطر، وتحته المحطات الخمسة.
// كل محطة بتنوّر لما الحاجة بتاعتها تتعمل فعلاً، ودوستها بتوديك لمكانها. والخريطة كاملة (الشارات والقواعد) في sheet.
// الألوان بمعانيها: الأخضر = اتعدّت، والأصفر = دلوقتي، والباقي هادي. ومفيش إيموجي: الأيقونات SVG.

import { fmtNum } from '../logic.js';
import { XP, SHIELD_EVERY, SHIELD_MAX } from '../game.js';
import { esc, ic, ico, P } from '../ui.js';

const ST_WORD = { done: 'اتعدّت', now: 'دلوقتي', later: 'لسه', none: 'مفيش مشروع شغّال' };
// «+٣٠» قطعة واحدة من الشمال لليمين (LRI…PDI)، عشان الـ + مايلفّش لآخر الرقم جوه الكلام العربي
const plus = (n) => `\u2066+${fmtNum(n)}\u2069`;
// الصفر بالكلام (DESIGN.md: «٠» شكله نقطة)
const num = (n) => (n ? fmtNum(n) : 'صفر');
const daysWord = (n) => (!n ? 'صفر' : n === 1 ? 'يوم' : n === 2 ? 'يومين' : `${fmtNum(n)} ${n <= 10 ? 'أيام' : 'يوم'}`);

/** المحطة بتوديك فين. في «وقتك ضيق؟» الصلاة والنوم في نفس الشاشة. */
function go(s, rescue) {
  if (s.id === 'wake') return 'data-act="sheet" data-sheet="sleep"';
  if (s.id === 'next') return 'data-act="scroll" data-to="now-sec"';
  if (s.id === 'min') return 'data-act="scroll" data-to="min-sec" data-alt="now-sec"';
  if (s.id === 'day') return rescue ? 'data-act="scroll" data-to="prayers-sec"' : 'data-act="tab" data-tab="time"';
  return rescue ? 'data-act="scroll" data-to="rescue-sleep"' : 'data-act="room" data-v="close"';
}

/** إزاي تعدّي المحطة، وبكام نقطة (من XP، فالأرقام مابتختلفش عن الحساب). */
function howOf(s, rescue) {
  if (s.id === 'wake') return `لوّن ساعات النوم في «الوقت». ${plus(XP.wake)}، و${plus(XP.wakeOn)} لو صحيت في معادك`;
  if (s.id === 'next') return `دوس «خلصت» على أولوية النهارده. ${plus(XP.next)}`;
  if (s.id === 'min') return `أقل حاجة في كل مشروع شغّال. ${plus(XP.min)} لكل مشروع، و${plus(XP.won)} لما «يومك كسبان»`;
  if (s.id === 'day') return rescue ? 'الصلوات الخمسة. والصلاة مالهاش نقط'
    : `١٢ ساعة متسجلة في «الوقت». ${plus(XP.hour)} لكل ساعة، و${plus(XP.habit)} لكل عادة تمام`;
  return rescue ? `نام في ميعادك، واقفل اليوم. ${plus(XP.close)}` : `«خلاص، كده اليوم اتقفل». ${plus(XP.close)}`;
}

/**
 * الشريط فوق «اليوم». fx = لحظة اللعبة لو حاجة اتغيّرت دلوقتي: المحطة اللي نوّرت بتنط، والنقط بتطير،
 * والمستوى الجديد أو الشارة في سطر تحت.
 */
export function mapStrip(g, { fx = null, isToday = true } = {}) {
  if (!g) return '';
  const lv = g.level;
  const st = g.streak;
  const pct = Math.max(0, Math.min(100, Math.round((lv.into / lv.need) * 100)));
  const dayXp = g.day?.total || 0;
  const label = `المستوى ${fmtNum(lv.level)}، ${num(lv.into)} من ${fmtNum(lv.need)} نقطة للي بعده، والسلسلة ${daysWord(st.cur)}${st.todayWon ? '' : '، والنهارده لسه'}. افتح الخريطة`;
  const hud = `<button type="button" class="gm-hud" data-act="map" aria-label="${esc(label)}">
      <span class="gm-lv${fx?.up ? ' up' : ''}" aria-hidden="true"><b>${fmtNum(lv.level)}</b></span>
      <span class="gm-xp" aria-hidden="true">
        <span class="gm-xp-t"><b>${isToday ? 'النهارده' : 'اليوم ده'} ${dayXp ? plus(dayXp) : 'صفر'}</b><small>${num(lv.into)} من ${fmtNum(lv.need)}</small></span>
        <span class="gm-bar"><i style="width:${pct}%"></i></span>
      </span>
      <span class="gm-fire${st.todayWon ? ' on' : ''}" aria-hidden="true">${ic(P.flame)}<b>${num(st.cur)}</b></span>
      ${fx?.gain ? `<span class="gm-gain" aria-hidden="true">${plus(fx.gain)}</span>` : ''}
    </button>`;
  const just = new Set(fx?.done || []);
  const nodes = g.stations.map((s) => `<li class="gm-st ${s.state}${just.has(s.id) ? ' just' : ''}">
      <button type="button" ${go(s, g.rescue)} aria-label="${esc(`المحطة ${s.n}: ${s.name}، ${ST_WORD[s.state]}`)}">
        <span class="gm-ic" aria-hidden="true">${s.state === 'done' ? ic(P.check) : ico(s.icon)}</span><span class="gm-n">${esc(s.name)}</span>
      </button></li>`).join('');
  const msg = fx?.up ? `مستوى جديد: ${fmtNum(lv.level)}` : fx?.badges?.length ? `شارة جديدة: ${fx.badges[0]}` : '';
  return `<section class="gm" aria-label="خريطة اليوم">
    ${hud}
    <ol class="gm-path">${nodes}</ol>
    ${msg ? `<p class="gm-msg" role="status">${ico('trophy')}<span>${esc(msg)}</span></p>` : ''}
  </section>`;
}

/** الخريطة كاملة: المستوى، والسلسلة والدروع، ونقط اليوم ومنين جت، والمحطات، والشارات، والقواعد. */
export function mapSheet(g, { isToday = true } = {}) {
  const lv = g.level;
  const st = g.streak;
  const pct = Math.max(0, Math.min(100, Math.round((lv.into / lv.need) * 100)));
  const parts = g.day?.parts || [];
  const dayXp = g.day?.total || 0;
  const got = g.badges.filter((b) => b.got).length;
  const big = `<div class="gm-big">
      <span class="gm-lv lg" aria-hidden="true"><b>${fmtNum(lv.level)}</b></span>
      <span class="gm-big-t"><b>المستوى ${fmtNum(lv.level)}</b>
        <span>${num(lv.into)} من ${fmtNum(lv.need)} نقطة للمستوى ${fmtNum(lv.level + 1)}</span>
        <span class="gm-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
        <small>كل نقطك: ${num(g.xp)}</small></span>
    </div>
    <div class="gm-tiles">
      <div class="gm-tile${st.todayWon ? ' on' : ''}">${ic(P.flame)}<b>${daysWord(st.cur)}</b><span>السلسلة${st.best > st.cur ? `، وأحسن واحدة ${daysWord(st.best)}` : ''}</span></div>
      <div class="gm-tile">${ic(P.shield)}<b>${num(st.shields)} من ${fmtNum(SHIELD_MAX)}</b><span>دروع</span></div>
      <div class="gm-tile">${ico('trophy')}<b>${num(got)} من ${fmtNum(g.badges.length)}</b><span>شارات</span></div>
    </div>`;
  const list = parts.length
    ? `<section class="v-list gm-parts">${parts.map((x) => `<div class="v-row"><span class="v-n">${esc(x.label)}</span><span class="v-v">${plus(x.xp)}</span></div>`).join('')}</section>`
    : `<p class="hint">لسه مفيش نقط ${isToday ? 'النهارده' : 'في اليوم ده'}. ابدأ بالمحطة الأولى.</p>`;
  const stations = `<ol class="gm-steps">${g.stations.map((s) => `<li class="gm-step ${s.state}">
      <span class="gm-ic" aria-hidden="true">${s.state === 'done' ? ic(P.check) : ico(s.icon)}</span>
      <span class="m"><b>${fmtNum(s.n)}. ${esc(s.name)}</b><span>${esc(howOf(s, g.rescue))}</span></span>
      <span class="v-tag ${s.state === 'done' ? 'ok' : s.state === 'now' ? 'warn' : 'wait'}">${ST_WORD[s.state]}</span></li>`).join('')}</ol>`;
  const badges = `<div class="gm-badges">${g.badges.map((b) => `<div class="gm-badge${b.got ? ' got' : ''}">
      <span class="gm-bic" aria-hidden="true">${b.got ? ico('trophy') : ic(P.lock)}</span>
      <b>${esc(b.name)}</b><span>${b.got ? 'اتكسبت' : `${esc(b.how)}${b.of > 1 && !b.pct ? `: ${num(b.cur)} من ${fmtNum(b.of)}` : ''}`}</span></div>`).join('')}</div>`;
  const rules = `<ul class="gm-rules">
      <li>السلسلة = أيام «يومك كسبان» ورا بعض. والنهارده لسه مابيكسرهاش لحد ما يخلص.</li>
      <li>كل ${fmtNum(SHIELD_EVERY)} أيام في السلسلة بتكسب درع، و${fmtNum(SHIELD_MAX)} بالكتير. اليوم اللي يفوت والدرع موجود، الدرع بيتصرف والسلسلة بتفضل.</li>
      <li>النقط بتتحسب من اللي اتسجّل. لو عدّلت يوم قديم، نقطه بتتصلّح لوحدها.</li>
      <li>الصلاة مالهاش نقط: بتظهر في الخريطة كمعلومة بس.</li>
      <li>الجمعة: «اتجاهي» فيه مراجعة الجمعة وتقرير آخر ٧ أيام.</li>
    </ul>`;
  const body = `${big}
    <div class="sec"><b>نقط ${isToday ? 'النهارده' : 'اليوم ده'}</b><span>${dayXp ? plus(dayXp) : 'صفر'}</span></div>
    ${list}
    <div class="sec"><b>المحطات</b>${g.rescue ? '<span class="mut">وقتك ضيق؟</span>' : ''}</div>
    ${stations}
    <div class="sec"><b>الشارات</b><span>${num(got)} من ${fmtNum(g.badges.length)}</span></div>
    ${badges}
    <div class="sec"><b>القواعد</b></div>
    ${rules}`;
  return { head: 'خريطة اللعبة', label: 'خريطة اللعبة', body };
}
