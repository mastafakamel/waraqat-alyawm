// views/today.js — الهيدر وتبويبة «اليوم»: غرفتين. «صلاتي وعاداتي» للتسجيل، و«آخر اليوم» للقفلة وحكم اليوم.

import {
  PRAYERS, KHUSHU_LABELS, MOOD_TAGS, activeHabitGroups, habitAreaGroups,
  prayerSummary, dateTitle, fmtNum, fmtRemTime, habitsDone, habitsNo, habitsUnlogged, todayTasks, has, habitDetailTag, habitIcon,
  habitHasDetail,
  shortDate, dayProgress, satWeekKeys, weekNumber,
  timeByCat, allTimeCatMap, dayVerdict, loggedNum, coreItemsFor,
  minState, minTarget, decisionText, bedtimeLeft, durAr,
  minWon, wakeLine, arDigits, normalizeSettings,
} from '../logic.js';
import { esc, ic, ico, P, setHtml } from '../ui.js';
import { dayMoments, kindLabel, nMoments } from '../state.js';
import { timeStackBar } from './time.js';
import { segHtml } from './direction.js';
import { stepsNow, experimentOf, experimentLine } from '../direction.js';
import { metricsSection } from './metrics.js';
import { aiSection } from './ai.js';
import { dayRoad } from './game.js';
import { closeBox } from './line.js';
import { WHEN, isNight } from '../line.js';
import { MARK, WORTH, dayMark, daysLeft, daysWord, lifeEnd, nDays, nHours } from '../worth.js';
import { askRow, judgeBox, lifeBlock, saidRow } from './worth.js';

export const HINTS = {
  sleep: 'من الساعات اللي لوّنتها نوم في «الوقت»، والمدة بتتحسب لوحدها',
  screen: 'من إعدادات الموبايل: Screen Time أو Digital Wellbeing',
  mood: 'دوسة واحدة',
  habits: 'لكل عادة: تم، ولا جزئي، ولا «لأ». و«لأ» غير إنك تسيبها فاضية. وقيّم خشوعك في كل صلاة من ١ لـ ٥',
  work: 'الساعات واشتغلت على إيه، أو علّم إجازة لو مفيش شغل',
  money: 'المبلغ، وعلى إيه لو حابب، والتصنيف بيتخمّن من الوصف',
  post: 'اكتب اللي اتأجل وليه، في ١٠ ثواني',
  top: 'جملة واحدة كفاية',
};

// ---------- الهيدر ----------
/** أسامي الأيام المختصرة، من الأحد. حرف واحد (ح، ن، ث…) كان محتاج تخمين. */
export const WD = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];

function dayShort(key) {
  return new Date(`${key}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric' });
}

function weekRange(keys) {
  const a = new Date(`${keys[0]}T12:00:00`);
  const b = new Date(`${keys[6]}T12:00:00`);
  if (a.getMonth() === b.getMonth()) return `${fmtNum(a.getDate())} – ${shortDate(keys[6])}`;
  return `${shortDate(keys[0])} – ${shortDate(keys[6])}`;
}

/** الكلام اللي بيتقري لليوم، في الهيدر والتقويم. */
export function sayMark(mark, { pct = 0, hours = 0 } = {}) {
  if (mark === 'now') return hours ? `فاضل منه حوالي ${nHours(hours)}` : 'في آخره';
  return `${MARK[mark]}${(mark === 'u' || mark === 'c') && pct ? `، ${fmtNum(pct)}٪ من الأساسي` : ''}`;
}
/** فاضلك كام يوم. ولو العمر مخفي من الإعدادات: الأسبوع ومقارنته. */
function leftPill(s, closed, keys) {
  const { lifeOn, lifeTo } = normalizeSettings(s.settings);
  if (!lifeOn) {
    const w = fmtNum(weekNumber(s.cur));
    return `<button class="wk-pill" type="button" data-act="month" data-mode="week" aria-label="الأسبوع ${w}، ${weekRange(keys)}، افتح مقارنة الأسبوع">
        <b>الأسبوع ${w}</b> مقارنة
      </button>`;
  }
  const left = daysLeft(s.settings, s.today, closed);
  if (!left) return `<button class="wk-pill dl-p ask" type="button" data-act="lifesheet">${left === null ? 'فاضلك كام يوم؟' : `تمّيت ${fmtNum(lifeTo)}. اختار سن تانية`}${ic(P.chev)}</button>`;
  const n = left <= 2 ? `<b>${nDays(left)}</b>`
    : `<b class="num" data-n="${left}" data-flat>${[...arDigits(left)].map((d) => `<span class="dg"><i>${d}</i></span>`).join('')}</b> ${daysWord(left)}`;
  return `<button class="wk-pill dl-p" type="button" data-act="month" data-mode="week" data-life="1" aria-label="فاضل ${nDays(left)} لحد سن ${fmtNum(lifeTo)}. افتح الأسابيع والمقارنة">${n}<span class="dl-t">لحد سن ${fmtNum(lifeTo)}</span></button>`;
}

/** سطر المقارنة تحت الأيام، في «اليوم» بس وهو مفتوح على النهارده. undefined = الأيام لسه بتتحمّل، فمكانه محجوز والصفحة ماتتنطّش. */
function cmpLine(c) {
  if (c === null) return '';
  if (!c) return '<div class="wk-cmp" aria-hidden="true"></div>';
  return `<button class="wk-cmp" type="button" data-act="month" data-mode="week" data-key="${c.key}"><span>${c.label}:</span><b>${esc(c.text)}</b>${ic(P.chev)}</button>`;
}

/** ctx: { week: بيانات أيام الأسبوع، closed: النهارده اتقفل، hours: فاضل كام ساعة منه، cmp: سطر المقارنة (weekLine) }. */
export function renderHeader(s, ctx = {}) {
  const wKeys = satWeekKeys(s.cur);
  const end = lifeEnd(s.settings, s.today);

  const days = wKeys.map((k) => {
    const d = (k === s.cur ? s.day : ctx.week?.[k]) || {};
    const mark = dayMark(k, d, { today: s.today, end });
    const pct = k > s.today ? 0 : dayProgress(d, s.settings);
    const isToday = k === s.today;
    const cls = `wd${k === s.cur ? ' sel' : ''}${isToday ? ' is-today' : k < s.today ? ' gone' : ''}`;
    const date = new Date(`${k}T12:00:00`);
    return `<button class="${cls}" type="button" data-act="day" data-key="${k}"${k === s.cur ? ' aria-current="date"' : ''}
      aria-label="${dayShort(k)}${isToday ? '، النهارده' : ''}: ${sayMark(mark, { pct, hours: ctx.hours })}">
      <span class="l">${WD[date.getDay()]}</span>
      <span class="dn dl ${mark}"${mark === 'u' ? ` style="--p:${pct}%"` : ''}>${fmtNum(date.getDate())}</span>
    </button>`;
  }).join('');

  const away = s.cur === s.today ? '' : `<div class="away"><span><b>${s.cur < s.today ? 'بتعدّل يوم فات:' : 'يوم جاي:'}</b> ${dayShort(s.cur)}</span>
      <button class="awayb" type="button" data-act="today">ارجع للنهارده${ic(P.chev)}</button></div>`;

  // الهيدر الخفيف: التاريخ والأسهم في صف، وتحتهم سطر صغير (فاضلك كام يوم وحالة الحفظ)، وبعدهم الأيام.
  // «يوم كام من الفترة» بيته هيدر «الخطة» بس
  return `<div class="top-hero">
      <h1 class="date"><button class="dateb" type="button" data-act="month" aria-label="${dateTitle(s.cur)}، افتح تقويم الشهر والمقارنة">${dateTitle(s.cur)}</button></h1>
      <div class="wk-navs" role="group" aria-label="التنقل بين الأسابيع">
        <button class="wk-nav" type="button" data-act="wprev" aria-label="الأسبوع اللي فات">${ic(P.prev)}</button>
        <button class="wk-nav" type="button" data-act="wnext" aria-label="الأسبوع اللي بعده">${ic(P.next)}</button>
        <button class="wk-nav hdr-gear" type="button" data-act="settings" aria-label="الإعدادات">${ic(P.tune)}</button>
      </div>
    </div>
    <div class="top-meta">
      ${leftPill(s, ctx.closed, wKeys)}
      <span class="saved" data-out="saved"></span>
      <button class="hdr-map" type="button" data-act="map">${ic(P.map)}<span>خريطة الورقة</span></button>
    </div>
    <div class="wk" role="group" aria-label="أسبوع من السبت للجمعة">${days}</div>${away}${s.tab === 'day' && !away && !s.day.rescue ? cmpLine(ctx.cmp) : ''}`;
}

const SAVE = {
  loading: ['بيحمّل…', '', 'wait'], saving: ['بيحفظ…', '', 'wait'],
  failed: ['الحفظ ماكملش', 'alert', 'warn'], conflict: ['تعديل متعارض', 'alert', 'warn'],
  memory: ['مش بيتحفظ على الجهاز', 'alert', 'warn'], saved: ['على الجهاز', 'check', 'ok'],
};
const SYNC = {
  ok: ['اتزامن', 'check', 'ok'], busy: ['بيزامن…', '', 'wait'], offline: ['مستني النت', 'cloudOff', 'wait'],
  error: ['المزامنة واقفة', 'alert', 'warn'], capped: ['المزامنة واقفة', 'alert', 'warn'],
};
// الحالة بتظهر بس لما يكون فيه حاجة تتقال (2026-12-07): «مش بيتحفظ»، و«مستني النت»، و«المزامنة واقفة».
// «على الجهاز ✓» الثابتة في كل تاب العين بتتعود عليها فمابقتش بتتشاف، و«بيحفظ…» كانت بترمش مع كل كتابة.
const QUIET = new Set(['loading', 'saving', 'saved', 'ok', 'busy']);
export function updateStatus(root, s) {
  const el = root.querySelector('[data-out="saved"]');
  if (!el) return;
  const key = s.status !== 'saved' ? s.status : SYNC[s.sync] ? s.sync : 'saved';
  const [text, icon, kind] = s.status !== 'saved' ? SAVE[s.status] : SYNC[s.sync] || SAVE.saved;
  el.hidden = QUIET.has(key);
  setHtml(el, el.hidden ? '' : `${icon ? ic(P[icon]) : ''}${text}`);
  el.classList.toggle('busy', kind === 'wait');
  el.classList.toggle('warn', kind === 'warn');
}

// ---------- قطع مشتركة ----------
/** صف الصلوات الخمس بتقييم الخشوع والاستعداد (١–٥ لكل صلاة) + شريط التقييم التفاعلي تحتها. */
export function salahRow(day = {}, activePick = null) {
  const ps = prayerSummary(day);
  const picked = PRAYERS.find(([k]) => k === activePick);

  const tiles = PRAYERS.map(([k, l]) => {
    const sc = ps.scores[k];
    const on = ps.prayed[k];
    const isPick = activePick === k;
    const lvCls = sc ? ` lv-${sc}` : on ? ' lv-3' : '';
    const valTxt = sc ? `${fmtNum(sc)} من ٥` : on ? '✓' : '—';
    const pct = sc ? (sc / 5) * 100 : on ? 60 : 0;
    return `<button class="ps5${lvCls}${isPick ? ' picking' : ''}" type="button" data-act="praypick" data-p="${k}" aria-expanded="${isPick}" aria-label="${l}: ${sc ? `${sc} من ٥` : on ? 'اتصلّت' : 'مش متسجلة'}">
      <span class="ps5-n">${l}</span>
      <span class="ps5-v">${valTxt}</span>
      <span class="ps5-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </button>`;
  }).join('');

  let picker = '';
  if (picked) {
    const [pk, pl] = picked;
    const curSc = ps.scores[pk];
    const curOn = ps.prayed[pk];
    picker = `<div class="pray-pick" role="group" aria-label="تقييم خشوع واستعداد ${pl}">
        <div class="pray-ph">
          <span>خشوع واستعداد <b>${pl}</b>${curSc ? `، <em>${KHUSHU_LABELS[curSc]}</em>` : ''}</span>
          ${curOn || curSc ? `<button class="pray-clr" type="button" data-act="prayrate" data-p="${pk}" data-v="0">مسح</button>` : ''}
        </div>
        <div class="pray-nums">
          ${[1, 2, 3, 4, 5].map((n) => `<button class="pnum${curSc === n ? ` on lv-${n}` : ''}" type="button" data-act="prayrate" data-p="${pk}" data-v="${n}" aria-pressed="${curSc === n}">${fmtNum(n)}</button>`).join('')}
        </div>
        <div class="pray-ends"><span>١: سريع / مشتت</span><span>٥: خشوع واستعداد كامل</span></div>
      </div>`;
  }

  return `<div class="pray-card">
      <div class="pseg5" role="group" aria-label="الصلوات الخمس">${tiles}</div>
      ${picker}
    </div>`;
}

// ---------- حكم اليوم: أنا فين؟ وصح ولا لأ؟ (الحسبة كلها في dayVerdict جوه logic.js) ----------
// كل سطر بيفتح مكان تسجيله
const V_ACT = {
  sleep: 'data-act="sheet" data-sheet="sleep"',
  work: 'data-act="timecat" data-c="work"',
  habits: 'data-act="scroll" data-to="habits-sec"',
  mood: 'data-act="scroll" data-to="mood-sec"',
  top: 'data-act="sheet" data-sheet="top"',
  first: 'data-act="timecat" data-c="work"',
  distract: 'data-act="timecat" data-c="distract"',
  tasks: 'data-act="gtasks"',
};

function vValue(r) {
  if (r.show === '—' || !r.unit) return esc(r.show);
  return `${esc(r.show)} <small>${esc(r.unit)}</small>`;
}

/**
 * سطر واحد: الاسم والقيمة فوق، والمرجع (المطلوب أو عادتك) والحكم تحت. قبل ما الأيام اللي فاتت تتحمّل، الحكم بيفضل فاضي.
 * ولو لسه مااتسجلش، السطر بيبقى صف واحد: الاسم والحكم بس، من غير «—» كبيرة.
 */
function vRow(r, ready) {
  const tag = ready ? `<span class="v-tag ${r.state}">${esc(r.tag)}</span>` : '<span class="v-tag pend" aria-hidden="true">&nbsp;</span>';
  if (r.show === '—') {
    return `<button class="v-row empty" type="button" ${V_ACT[r.id] || ''} aria-label="${esc(r.name)}: لسه مااتسجلش${ready ? `، ${esc(r.tag)}` : ''}">
      <span class="v-n">${esc(r.name)}</span>
      ${tag}
    </button>`;
  }
  return `<button class="v-row" type="button" ${V_ACT[r.id] || ''} aria-label="${esc(r.name)}: ${esc(r.show)}${r.unit ? ` ${esc(r.unit)}` : ''}${ready ? `، ${esc(r.tag)}` : ''}">
      <span class="v-n">${esc(r.name)}</span>
      <span class="v-v${r.text ? ' txt' : ''}">${vValue(r)}</span>
      <span class="v-ref">${esc(r.ref)}</span>
      ${tag}
    </button>`;
}

// ---------- «يومك»: الحكم والأساسي في سطر (في «آخر اليوم» بس، من 2026-12-24) ----------
const CORE_SHORT = { sleep: 'النوم', work: 'الشغل', habits: 'العادات', mood: 'المزاج', top: 'أهم حاجة' };

/**
 * الأساسي في سطر: علامة صغيرة لكل بند بحالته (ماشي، محتاج انتباه، لسه)، وكل علامة بتفتح مكان تسجيلها.
 * وتحتها شريط ألوان الساعات، لأن تاب الوقت هو اللي بيجاوب عليه.
 */
function coreLine(v, ready, tb, settings) {
  const on = new Set(coreItemsFor(settings));
  const cells = v.core.filter((r) => on.has(r.id)).map((r) => {
    const empty = r.show === '—';
    // العادات من غير «فاضل ٨»: اللي ماتسجلش مش ديون
    const val = empty ? (!ready ? '' : r.id === 'habits' ? 'لسه' : r.tag) : r.text ? 'اتكتبت' : `${r.show}${r.unit ? ` ${r.unit}` : ''}`;
    return `<button class="cm ${ready ? r.state : 'pend'}" type="button" ${V_ACT[r.id] || ''} aria-label="${esc(r.name)}: ${esc(empty ? 'لسه مااتسجلش' : val)}${ready && !empty ? `، ${esc(r.tag)}` : ''}">
        <i aria-hidden="true"></i><span class="cm-n">${CORE_SHORT[r.id] || esc(r.name)}</span><span class="cm-v">${esc(val) || '&nbsp;'}</span>
      </button>`;
  }).join('');
  const hrs = tb.total ? `${loggedNum(tb.total)} من ٢٤ ساعة متسجلة` : 'لسه مفيش ساعات متسجلة';
  return `<div class="cm-row" role="group" aria-label="الأساسي">${cells}</div>
    <button class="cm-time" type="button" data-act="tab" data-tab="time" aria-label="${hrs}، افتح الوقت">
      ${timeStackBar(tb)}<span>${tb.total ? `${loggedNum(tb.total)} من ٢٤ س` : 'الساعات لسه فاضية'}</span>${ic(P.chev)}
    </button>`;
}

/** جملة الحكم: اللي ماشي الأول (علشان اليوم مايتقريش فشل)، وبعده أكبر فرق واحد بس، وميعاد صحيانك. */
function dayFacts(s, ctx, { ready, isToday }) {
  const v = ctx.verdict;
  const good = has(s.day.npDone) ? 'خلّصت سطر اليوم.' : v.good;
  const wake = s.settings.sleepWake ? wakeLine(s.day.wake, s.settings.sleepWake)?.text : '';
  const big = !ready ? '<p class="v-big v-small"><small class="v-lbl">&nbsp;</small>&nbsp;</p>'
    : `${good ? `<p class="v-good">${ic(P.check)}<span>${esc(good)}</span></p>` : ''}
    <p class="v-big v-small">${v.bigLabel ? `<small class="v-lbl${v.warnBig ? ' warn' : ''}">${v.bigLabel}</small>` : ''}${esc(v.big)}</p>`;
  return `<div class="sec" id="facts-sec"><b>${!isToday ? 'اليوم ده' : has(s.day.closed) ? 'يومك' : 'يومك لحد دلوقتي'}</b></div>
    <section class="v-list day-facts" aria-label="يومك">
      <div class="nb-verdict">${big}${wake ? `<p class="v-wake">${esc(wake)}</p>` : ''}</div>
      ${coreLine(v, ready, timeByCat(s.day, s.settings), s.settings)}
    </section>`;
}

/** مراجعة نهاية الفترة في «اليوم»: سطر واحد وزرار، بدل الكارت الكبير اللي في «الخطة». */
function reviewMini(rev) {
  if (!rev?.due) return '';
  const pName = rev.period?.name ? ` «${rev.period.name}»` : '';
  const head = rev.reason === 'last_day' ? `آخر يوم في الفترة${pName}` : `انتهت الفترة${pName}`;
  const n = rev.count;
  const sub = n === 1 ? 'حاجة مجمّدة مستنية قرارك' : n === 2 ? 'حاجتين مجمّدين مستنيين قرارك' : `${fmtNum(n)} ${n <= 10 ? 'حاجات مجمّدة' : 'حاجة مجمّدة'} مستنية قرارك`;
  return `<section class="rev-mini" aria-label="مراجعة نهاية الفترة">
      <span class="rev-mini-t"><b>${esc(head)}</b><span>${sub}</span></span>
      <button class="g-act sm attn" type="button" data-act="grevstart">راجع${ic(P.chev)}</button>
      <button class="rev-skip" type="button" data-act="grevdone" data-pid="${esc(rev.period?.id || '')}">بعدين</button>
    </section>`;
}

// ---------- ضد «كله أو مفيش»: الحد الأدنى لكل مشروع شغّال، و«اليوم باظ؟» ----------

/** المشاريع الشغّالة (لحد ٣) ومعاها حالة الحد الأدنى في اليوم المفتوح، وخطواتها لحد اليوم ده (للشريط). */
function minList(s, ctx) {
  const sys = ctx.sys || {};
  return [sys.activeChain, ...(sys.extraActiveProjects || [])].filter(Boolean).map((ch) => ({
    ch,
    st: minState(ch.project, { tasks: s.tasks, day: s.cur, dayStart: s.settings.dayStart }),
    tg: minTarget(ch.project, ch.openTasks),
    sn: stepsNow(ch.project, s.tasks, s.cur, s.settings.dayStart),
  }));
}

/**
 * شريط المشروع تحت الصف (2026-12-09): كل حتة خطوة، واللي اتعمل الأسبوع ده أفتح، وجنبه «٢٠ من ٤٩».
 * عشان التراكم يفضل قدام عينك كل يوم، مش بس لما تفتح «اتجاهي».
 */
function minSeg(sn) {
  if (!sn) return '';
  const bar = segHtml({ total: sn.total, cur: sn.cur, added: sn.week }, {
    rows: 1, label: `${sn.cur ? fmtNum(sn.cur) : 'صفر'} من ${fmtNum(sn.total)}${sn.week ? `، منهم ${fmtNum(sn.week)} الأسبوع ده` : ''}`,
  });
  return bar ? `<span class="v-segw">${bar}<span class="v-segn">${sn.cur ? fmtNum(sn.cur) : 'صفر'} من ${fmtNum(sn.total)}</span></span>` : '';
}

function minRow({ ch, st, tg, sn }, isToday) {
  const step = !tg.custom && (tg.step || tg.task);
  const label = step ? 'خلّصت الخطوة' : 'عملت الحد الأدنى';
  const p = ch.project;
  // الخطوات ممكن تبقى إنجليزي، فـ bdi بيمنعها تلخبط ترتيب السطر العربي
  const what = tg.custom ? `الحد الأدنى: <bdi>${esc(tg.custom)}</bdi>`
    : tg.step || tg.task ? `الجاية: <bdi>${esc((tg.step || tg.task).t)}</bdi>`
      : 'مفيش خطوة جاية، حدّدها من الخطة';
  // الأسبوع: الجملة الطويلة تحت الصف اللي اتعمل، والقصيرة في التاج عشان الموبايل
  const week = `الأسبوع ده: ${st.week ? fmtNum(st.week) : 'لسه'} من ${fmtNum(st.weekOf)} ${st.weekOf === 1 ? 'يوم' : 'أيام'}`;
  const weekTag = st.week ? `الأسبوع: ${fmtNum(st.week)} من ${fmtNum(st.weekOf)}` : 'لسه الأسبوع ده';
  const act = st.done
    ? '<span class="v-tag ok">اتعمل</span>'
    : `<button class="g-act sm" type="button" data-act="mindo" data-gid="${esc(p.id)}" aria-label="${label} في ${esc(p.t)}">${label}</button>`;
  const tag = st.done ? '' : st.missed === 1 ? '<span class="v-tag warn">امبارح فات</span>' : `<span class="v-tag wait">${weekTag}</span>`;
  return `<div class="v-row v-min">
      <button class="v-n v-mn" type="button" data-act="gopen" data-id="${esc(p.id)}"><bdi class="cl2">${esc(p.t)}</bdi></button>
      ${st.done ? act : tag}
      <span class="v-ref">${st.done ? week : what}</span>
      ${minSeg(sn)}
      ${st.done ? '' : `<div class="min-actions">${act}${step && isToday ? `<button type="button" class="lnk" data-act="line" data-do="start" data-gid="${esc(p.id)}" aria-label="ابدأ في ${esc(p.t)}">ابدأ</button>` : ''}</div>`}
    </div>`;
}

/** «الحد الأدنى»: أقل حاجة لكل مشروع شغّال. ولو واحد منهم فات امبارح، النهارده أهم يوم. وغير كده مفيش عدّاد غياب. */
function minSection(s, items) {
  if (!items.length || s.cur > s.today) return '';
  const isToday = s.cur === s.today;
  const doneN = items.filter((x) => x.st.done).length;
  const urgent = isToday && items.some((x) => !x.st.done && x.st.missed === 1);
  const sub = urgent
    ? '<span class="ask">النهارده أهم يوم: متفوّتش مرتين</span>'
    : `<span class="${doneN ? '' : 'mut'}">${doneN ? `${fmtNum(doneN)} من ${fmtNum(items.length)} اتعمل` : 'أقل حاجة لكل مشروع، حتى في يوم وحش'}</span>`;
  const won = minWon(items) ? `<div class="v-won" role="status"><b>يومك كسبان</b>
      <span>الحد الأدنى اتعمل في كل مشروع. أي حاجة زيادة النهارده مكسب.</span></div>` : '';
  const rows = [...items].sort((a, b) => Number(a.st.done) - Number(b.st.done));
  return `<div class="sec" id="min-sec"><b>الحد الأدنى</b>${sub}</div>
    <section class="v-list" aria-label="الحد الأدنى">${won}${rows.map((x) => minRow(x, isToday)).join('')}</section>`;
}

function rescueView(s, ctx, items, commitments) {
  const cfg = s.settings;
  const left = bedtimeLeft(cfg.sleepBed, ctx.hour ?? new Date().getHours(), ctx.minute ?? 0, cfg.dayStart);
  const leftTxt = left == null ? '' : left > 0 ? `فاضل ${durAr(left)}` : 'عدّى ميعاده';
  const near = left != null && left <= 30;
  return `<section class="panel v-hero" aria-label="وقتك ضيق؟">
      <p class="v-big"><small class="v-lbl">وقتك ضيق؟</small>التزاماتك، والصلاة، والحد الأدنى، والنوم في ميعاده.</p>
    </section>
    ${commitments}
    ${minSection(s, items)}
    <div class="sec"><b>النوم</b><span class="mut">من الإعدادات</span></div>
    <section class="v-list" id="rescue-sleep" aria-label="ميعاد النوم">
      <div class="v-row">
        <span class="v-n">نام الساعة ${fmtRemTime(cfg.sleepBed)}</span>
        <span class="v-v">${esc(leftTxt)}</span>
        <span class="v-ref">الموبايل برا الأوضة قبلها بنص ساعة</span>
        ${near ? `<span class="v-tag warn">${left > 0 ? 'قرّب' : 'نام دلوقتي'}</span>` : ''}
      </div>
    </section>
    <button class="lnk v-back" type="button" data-act="rescue" data-v="0">رجّع اليوم كله</button>`;
}

function innerSection(day, count = 0, today = true) {
  const moments = dayMoments(day);
  const kinds = [...new Set(moments.map(m => kindLabel(m.k)))];
  const sub = moments.length ? esc(`${nMoments(moments.length)}، ${kinds.join('، ')}`) : 'طاقتي واطية، اتشتت، حاجة ضايقتني';
  const writing = count ? `كتبت ${fmtNum(count)} ${today ? 'النهارده' : 'اليوم ده'}` : 'اكتب اللي شاغلك براحتك';
  // بلاطتين جنب بعض بدل صفين (2026-12-22): نفس الدوستين، ونص الطول في غرفة «دلوقتي»
  const tile = (sheet, t, s, done) => `<button class="in-tile" type="button" data-act="sheet" data-sheet="${sheet}" aria-label="${t}">
      <span class="t"><i class="dot sm ${done ? 'done' : 'later'}" aria-hidden="true"></i>${t}</span><span class="s">${s}</span></button>`;
  return `<div class="sec" id="inner-sec"><b>جوايا إيه؟</b></div>
    <div class="in-tiles">${tile('energy', 'حالتي دلوقتي', sub, moments.length)}${tile('journal', 'اللي في بالي', writing, count)}</div>`;
}

const RULE_ST = { 2: ['done', 'اتعملت'], '-1': ['no', 'لأ'] };
function experimentSection(s, rn) {
  const ex = experimentOf(rn);
  if (!ex) return '';
  const rvt = s.day.rvt || {};
  const tick = (r) => {
    const [cls, word] = RULE_ST[rvt[r.i]] || ['none', 'ماتسجلتش'];
    return `<button type="button" class="tr-rule" data-act="rvtick" data-k="${esc(s.cur)}" data-i="${r.i}" aria-label="${esc(`${r.t}: ${word}. دوس تغيّر`)}">
        <bdi class="tr-rule-t">${esc(r.t)}</bdi>
        <span class="rv-rc ${cls}" aria-hidden="true">${cls === 'done' ? ic(P.check) : cls === 'no' ? 'لأ' : ''}</span>
      </button>`;
  };
  return `<div class="sec" id="rules-sec"><b>تجربة الأسبوع</b><span>دوس: اتعملت ← لأ</span></div>
    <section class="panel tr-rules" aria-label="تجربة الأسبوع">
      ${tick(ex)}
      <span class="hint">${experimentLine(ex)}</span>
      ${ex.change ? '<div class="exp-change">القاعدة دي محتاجة تتغيّر؟ <button type="button" class="lnk" data-act="expchange">عدّلها في اتجاهي</button></div>' : ''}
      ${ex.extra.length ? `<div class="exp-extra"><span class="hint">قواعد من الأسابيع اللي فاتت</span>${ex.extra.map(tick).join('')}</div>` : ''}
    </section>`;
}

function prayersSection(s, activePick) {
  const ps = prayerSummary(s.day);
  const stat = ps.count
    ? `${fmtNum(ps.count)} من ٥${ps.avg != null ? `، خشوع ${fmtNum(ps.avg)}` : ''}`
    : 'دوس على الصلاة تقيّم خشوعك';
  return `<div class="sec" id="prayers-sec"><b>الصلوات والخشوع</b><span class="${ps.count ? '' : 'mut'}">${stat}</span></div>
    <section class="panel pblock" aria-label="الصلوات والخشوع">
      ${salahRow(s.day, activePick)}
    </section>`;
}

// ---------- العادات اليومية: حلقة فيها اللي اتعمل، وتحتها بلاطات ٣ في الصف (أيقونة واسم ورقمها) ----------
/**
 * بلاطة عادة واحدة: دوسة بتلفّ تم ← جزئي ← لأ. ودي الشكل الوحيد لتسجيل عادة، في «اليوم» وفي «عادات لسه فاضية».
 * تحت الاسم: اللي اتسجل من تفاصيلها (مقاومة، ٤٥د / ١٠ص)، ولو لسه مفيش، ميعاد التذكير.
 * التفاصيل مكانها البلاطة بس (2026-12-08، سطر «التفاصيل» اتشال)، ودوسة طويلة بتفتح شاشتها (main.js).
 */
export function habitTile(h, g, day, linked = false) {
  const det = [h.workout && has(day.ext) ? day.ext : '', habitDetailTag(day, h)].filter(Boolean).join('، ');
  const tag = det || (h.rem ? fmtRemTime(h.rem) : '');
  return `<button class="ht" type="button" data-tri="${esc(h.k)}" data-label="${esc(h.n)}">
      <span class="ht-ic">${ico(habitIcon(h, g))}</span>
      <span class="ht-n">${esc(h.n)}</span>
      ${tag ? `<small class="ht-tag">${esc(tag)}</small>` : ''}${habitHasDetail(h) ? '<span class="sr">، دوسة طويلة للتفاصيل</span>' : ''}
      <i class="ht-st" aria-hidden="true"></i>${linked ? '<span class="hp-gdot" aria-hidden="true"></span>' : ''}
    </button>`;
}

/**
 * البلاطات بتملا الصف من غير فراغ (2026-12-08): لحد ٣ في الصف، و٤ بيبقوا ٢×٢،
 * وآخر صف لو ناقص بلاطاته بتتمد (flex-grow). وده في «اليوم» وفي «عادات لسه فاضية».
 */
export function habitTiles(tiles) {
  const n = tiles.length;
  const cols = n <= 3 ? Math.max(n, 1) : n === 4 ? 2 : 3;
  return `<div class="htiles" style="--cols:${cols}">${tiles.join('')}</div>`;
}

/** العادات متقسمة على المجالات: عنوان صغير لكل مجال (الأيقونة والاسم واللي اتعمل)، وتحته بلاطاته. */
function habitsSection(s, linkedHabits, hOpen = {}) {
  const cfg = s.settings;
  const groups = habitAreaGroups(cfg);
  const items = groups.flatMap((g) => g.items.map((h) => ({ h, g })));
  const total = items.length;
  const n = habitsDone(s.day, cfg);
  const no = habitsNo(s.day, cfg);
  const part = items.filter(({ h }) => s.day[h.k] === 1).length;
  const pct = total ? Math.round(((n + part * 0.5) / total) * 100) : 0;

  // الحلقة: التمام ١ والجزئي نص. والصفر مابيتكتبش (الصفر العربي شكله نقطة)، فقبل أي تسجيل بتقول «لسه»
  const extra = [part ? `${fmtNum(part)} جزئي` : '', no ? `${fmtNum(no)} لأ` : ''].filter(Boolean);
  const big = n ? `${fmtNum(n)} من ${fmtNum(total)}` : 'لسه';
  const sub = n ? ['تم النهارده', ...extra].join('، ')
    : extra.length ? `من ${fmtNum(total)}: ${extra.join('، ')}` : `${fmtNum(total)} عادات النهارده`;
  const ring = `<svg class="h-ring" viewBox="0 0 46 46" aria-hidden="true"><circle class="bg" cx="23" cy="23" r="19"/>${pct
    ? `<circle class="fg" cx="23" cy="23" r="19" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - pct}" transform="rotate(-90 23 23)"/>` : ''}</svg>`;

  const areas = groups.map((g) => {
    const gDone = g.items.filter((h) => s.day[h.k] === 2).length;
    const gPart = g.items.filter((h) => s.day[h.k] === 1).length;
    const len = g.items.length;
    // قبل أي علامة بيقول عندك كام عادة، مش «صفر من ٣»
    const cnt = gDone || gPart ? [gDone ? `${fmtNum(gDone)} من ${fmtNum(len)}` : '', gPart ? `${fmtNum(gPart)} جزئي` : ''].filter(Boolean).join('، ')
      : len === 1 ? 'عادة' : len === 2 ? 'عادتين' : `${fmtNum(len)} عادات`;
    const open = hOpen[g.id] === true;
    return `<div class="harea">
        <button type="button" class="harea-h" data-act="hgrp" data-id="${esc(g.id)}" aria-expanded="${open}"><span class="harea-n">${ico(g.icon)}<bdi>${esc(g.name)}</bdi></span><span class="harea-c">${cnt}</span>${ic(P.chev)}</button>
        ${open ? habitTiles(g.items.map((h) => habitTile(h, g, s.day, !!linkedHabits?.has(h.k)))) : ''}
      </div>`;
  }).join('');

  // التفاصيل (نوع التمرين، والصفحات…) جوه البلاطة بس: أول «تم» بيفتح شاشتها لوحده، والتعديل بعدها بدوسة طويلة
  const hold = items.some(({ h }) => habitHasDetail(h)) ? '، وطويلة للتفاصيل' : '';
  return `<div class="sec" id="habits-sec"><b>العادات اليومية</b><span class="mut">${groups.some((g) => hOpen[g.id] === true) ? `دوس: تم ← جزئي ← لأ${hold}` : ''}</span></div>
    <section class="panel hunified" aria-label="العادات اليومية">
      <div class="h-sum"${pct ? ` role="img" aria-label="${esc(`${big}، ${sub}`)}"` : ''}>${ring}<span class="h-sum-t"><b>${big}</b><span>${sub}</span></span></div>
      ${areas}
    </section>`;
}

// ---------- «آخر اليوم»: دوسة واحدة بتقفل، والباقي لو حابب (2026-12-24) ----------
function row({ sheet, t, sub, subCls = '', st }) {
  return `<button class="lr c" type="button" data-act="sheet" data-sheet="${sheet}" aria-label="${t}">
    <i class="dot ${st}" aria-hidden="true"></i><span class="m"><span class="t">${t}</span><span class="s ${subCls}">${sub}</span></span>
    <span class="chev">${ic(P.chev)}</span></button>`;
}

/** اللي حصل فعلاً في اليوم، من اللي اتسجّل بس. مفيش سطر لحاجة ماحصلتش. time: false من غير ساعات الوقت. */
export function dayDid(s, { time = true } = {}) {
  const d = s.day;
  const steps = (s.goals || []).reduce((n, g) => n + (g.steps || []).filter((x) => x.done && x.doneOn === s.cur
    && !(d.ln?.s && String(x.id) === String(d.ln.s))).length, 0);
  const tasks = (s.tasks || []).filter((t) => t.done && t.dDay === s.cur && String(t.id) !== String(d.ln?.k || '')).length;
  const habits = habitsDone(d, s.settings);
  const hours = time ? timeByCat(d, s.settings).total : 0;
  const many = (n, one, two, few, lots) => (n === 1 ? one : n === 2 ? two : `${fmtNum(n)} ${n <= 10 ? few : lots}`);
  return [
    d.ln?.t && has(d.npDone) ? `${d.ln.t}، وكان سطر اليوم` : d.ln?.part ? `حتة من ${d.ln.t}` : '',
    steps ? many(steps, 'خطوة في مشاريعك', 'خطوتين في مشاريعك', 'خطوات في مشاريعك', 'خطوة في مشاريعك') : '',
    tasks ? many(tasks, 'مهمة واحدة', 'مهمتين', 'مهام', 'مهمة') : '',
    habits ? many(habits, 'عادة واحدة', 'عادتين', 'عادات', 'عادة') : '',
    hours ? `${durAr(hours * 60)} متسجلة` : '',
  ].filter(Boolean);
}

/** اليوم اتقفل: الختم، واللي حصل فعلاً، وبكرة هتبدأ بإيه. */
function doneCard(s, life) {
  const d = s.day;
  const isToday = s.cur === s.today;
  // العمر مكان «اللي عملته»: اللي فضل من اليوم اتقال في الحكم قبلها بدوسة
  const om = isToday && life?.on ? life : null;
  const did = om && WORTH[d.worth] ? [] : dayDid(s);
  const how = [d.npAmt, d.npAt && `الساعة ${fmtRemTime(d.npAt)}`, d.npWhere].filter(Boolean).join('، ') || WHEN[d.npWhen] || '';
  return `<section class="panel eod-card done-card" id="eod-sec" aria-label="القفلة">
      <div class="dn-top"><span class="dn-moon" aria-hidden="true">${ico('moon')}</span><p><b>${isToday ? 'تصبح على خير' : 'اليوم ده اتقفل'}</b>${isToday ? '<span>اليوم اتقفل</span>' : WORTH[d.worth] ? `<span>قلت: ${WORTH[d.worth]}</span>` : ''}</p></div>
      ${isToday && life && !WORTH[d.worth] && !d.rescue ? askRow() : ''}
      ${om ? `${lifeBlock(om)}${om.left ? '<p class="om-end">النهارده راح. وبكرة لسه في إيدك.</p>' : ''}` : ''}
      ${did.length ? `<div class="dn-row dn-did"><small>اللي عملته ${isToday ? 'النهارده' : 'اليوم ده'}</small><ul>${did.map((t) => `<li>${ic(P.check)}<span><bdi>${esc(t)}</bdi></span></li>`).join('')}</ul></div>` : ''}
      ${has(d.nextp) ? `<div class="dn-row"><small>${isToday ? 'بكرة هتبدأ بـ' : 'سطر اليوم اللي بعده'}</small><b><bdi>${esc(d.nextp)}</bdi></b>${how ? `<span>${esc(how)}</span>` : ''}</div>` : ''}
      <button class="lnk" type="button" data-act="eodclose" data-v="0">افتح القفلة تاني</button>
    </section>`;
}

/** القفلة: سطر بكرة وزرار واحد بيقفل. واليوم اللي فات بيتقفل من غير ما يسأل عن بكرة. */
function closeCard(s, ctx) {
  if (has(s.day.closed)) return doneCard(s, ctx.life30);
  if (s.cur > s.today) return '';
  const said = WORTH[s.day.worth] ? s.day.worth : '';
  if (ctx.judge && !said) {
    return judgeBox(ctx.judge, {
      did: dayDid(s, { time: false }), catMap: allTimeCatMap(s.settings), isToday: s.cur === s.today, next: ctx.close?.pre?.tm?.t,
    });
  }
  if (s.cur === s.today && ctx.close) {
    return `<section class="panel eod-card yd-box qk" id="eod-sec" data-b="night" aria-label="القفلة">${closeBox(ctx.close)}</section>`;
  }
  const npTxt = decisionText(s.day);
  return `<section class="panel eod-card" id="eod-sec" aria-label="القفلة">
      ${said ? `<div class="om-saidp">${saidRow(said)}</div>` : ''}
      ${row({ sheet: 'nextp', t: 'سطر اليوم اللي بعده', sub: npTxt ? esc(npTxt) : 'حاجة واحدة تبدأ بيها', subCls: npTxt ? 'txt' : '', st: npTxt ? 'done' : 'later' })}
      <button class="eod-done pri" type="button" data-act="eodclose" data-v="1">اقفل اليوم ده</button>
    </section>`;
}

/** «لو حابب»: المزاج، والعادات اللي من غير إجابة، والكتابة. ولا واحدة منهم شرط للقفلة. */
function extras(s, closeOpen) {
  const d = s.day;
  const hasHabits = activeHabitGroups(s.settings).some((g) => g.items.length);
  const hLeft = habitsUnlogged(d, s.settings).length;
  const mood = +d.mood || 0;
  const tag = String(d.moodTag ?? '').trim();
  const mSub = mood ? `${fmtNum(mood)} من ٥${tag ? `، ${esc(tag)}` : ''}` : tag ? esc(tag) : 'دوسة واحدة، والكلمة لو حابب';
  return `<div class="sec" id="mood-sec"><b>لو حابب</b><span class="mut">القفلة مش مستنياهم</span></div>
    <section class="panel eod-card">
      <div class="eod-steps">
        <div class="eod-mood" role="group" aria-label="المزاج">
          <div class="eod-mh"><i class="dot ${mood ? 'done' : 'later'}" aria-hidden="true"></i>
            <span class="m"><span class="t">المزاج</span><span class="s${mood || tag ? ' txt' : ''}">${mSub}</span></span></div>
          <div class="pseg amb eod-pseg" data-rate="mood" role="group" aria-label="المزاج من ٥">
            ${[1, 2, 3, 4, 5].map((i) => `<button class="ps" type="button" data-v="${i}" aria-label="${i} من ٥">${fmtNum(i)}</button>`).join('')}
          </div>
          <div class="eod-tags" role="group" aria-label="حالتك النهارده">
            ${MOOD_TAGS.map((t) => `<button class="ch" type="button" data-set="moodTag" data-v="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}
          </div>
        </div>
        ${hasHabits ? row({ sheet: 'hleft', t: 'العادات', sub: hLeft ? 'اللي من غير إجابة، وتقدر تسيبها' : 'كلها متسجلة', st: hLeft ? 'later' : 'done' }) : ''}
      </div>
      ${optionalClose(s, closeOpen)}
    </section>`;
}

/** الجزء الاختياري من القفلة: مقفول لحد ما تفتحه، وعدد اللي اتكتب منه جنب اسمه. */
function optionalClose(s, closeOpen) {
  const d = s.day;
  const sub = (k, empty) => (has(d[k]) ? [esc(d[k]), 'txt', 'done'] : [empty, '', 'later']);
  const [ps, pc, pst] = sub('post', 'اللي اتأجل وليه');
  const [ts, tc, tst] = sub('top', 'جملة واحدة');

  const loggedN = [has(d.top), has(d.post)].filter(Boolean).length;
  const drawer = closeOpen ? `<div class="eod-drawer">
      ${row({ sheet: 'top', t: 'أهم حاجة حصلت', sub: ts, subCls: tc, st: tst })}
      ${row({ sheet: 'post', t: 'قرار وتأجيل', sub: ps, subCls: pc, st: pst })}
    </div>` : '';
  return `<button class="eod-more" type="button" data-act="eodtoggle" aria-expanded="${!!closeOpen}">
      <span>زيادة لو حابب<small>أهم حاجة حصلت، وأجّلت إيه، وتقرير اليوم${loggedN ? `، اتكتب ${fmtNum(loggedN)}` : ''}</small></span>${ic(P.chev)}
    </button>
    ${drawer}`;
}

// ---------- غرف «اليوم»: غرفتين (2026-12-24). «دلوقتي» اتشالت: كانت بتعرض نفس الأولوية اللي في صندوق «الوقت» ----------
export const ROOMS = [['habits', 'صلاتي وعاداتي'], ['close', 'آخر اليوم']];
// القسم ده في أنهي غرفة: عشان أي زرار بيودّي لقسم (زي «العادات» في الأساسي) يفتح غرفته الأول
export const ROOM_OF = {
  'habits-sec': 'habits', 'prayers-sec': 'habits', 'rules-sec': 'habits', 'min-sec': 'habits', 'inner-sec': 'habits',
  'eod-sec': 'close', 'mood-sec': 'close', 'facts-sec': 'close',
};

/**
 * الغرفة الطبيعية: «آخر اليوم» من وقت القفلة (١٤ ساعة بعد صحيانك) وفي الأيام اللي فاتت، وغير كده «صلاتي وعاداتي».
 * واختيارك (pick = { v, def }) بيفضل لحد ما الغرفة الطبيعية تتغيّر: لو اخترت العادات الضهر، بالليل بترجع
 * «آخر اليوم» لوحدها، فالقفلة مابتستخباش ورا تبديل اتعمل من ساعات.
 */
export function dayRoom(pick, night) {
  const def = night ? 'close' : 'habits';
  if (pick && pick.def === def && ROOMS.some(([k]) => k === pick.v)) return pick.v;
  return def;
}

function roomsBar(room, night, closed) {
  return `<div class="seg-top day-rooms" role="tablist" aria-label="غرف اليوم" data-def="${night ? 'close' : 'habits'}">${ROOMS.map(([k, l]) => {
    const pip = k === 'close' && night && !closed;
    return `<button type="button" role="tab" class="${room === k ? 'on' : ''}" data-act="room" data-v="${k}" aria-selected="${room === k}">${l}${pip
      ? '<i class="rm-pip" aria-hidden="true"></i><span class="sr">، وقت القفلة</span>' : ''}</button>`;
  }).join('')}</div>`;
}

export function renderToday(s, ctx = {}) {
  const isToday = s.cur === s.today;
  const minItems = minList(s, ctx);
  const ready = ctx.vReady !== false;
  const verdict = dayVerdict(s.day, {
    settings: s.settings, isToday, hour: ctx.hour, base: ctx.base, tbase: ctx.tbase, hb: ctx.hb,
    tasks: isToday ? ctx.tasksNow : null,
  });
  const tasks = verdict.tasks ? `<section class="v-list" aria-label="مهام النهارده">${vRow(verdict.tasks, ready)}</section>` : '';
  // خريطة اليوم أول حاجة في «اليوم»: فوق الغرف، وفي «وقتك ضيق؟» كمان. وبعد غياب بتبقى محطتين بس
  const map = dayRoad(ctx.game, { isToday, back: isToday && ctx.line?.src === 'back', rescue: isToday && !!s.day.rescue });
  if (isToday && s.day.rescue) return `${map}${rescueView(s, ctx, minItems, `${tasks}${prayersSection(s, ctx.prayPick)}`)}`;
  const night = isNight(s.day, s.cur, { today: s.today, now: ctx.now ?? 720 });
  const room = dayRoom(ctx.room, night);
  const bar = `${map}${roomsBar(room, night, has(s.day.closed))}`;
  if (room === 'close') {
    return `${bar}
    ${closeCard(s, ctx)}
    ${extras(s, ctx.closeOpen)}${ctx.closeOpen ? aiSection(s) : ''}
    ${dayFacts(s, { verdict }, { ready, isToday })}
    ${metricsSection(s, { open: ctx.mOpen })}`;
  }
  return `${bar}
    ${isToday ? reviewMini(ctx.review) : ''}
    ${prayersSection(s, ctx.prayPick)}
    ${habitsSection(s, ctx.gsum?.linkedHabits, ctx.hOpen)}
    ${experimentSection(s, ctx.rules)}
    ${minSection(s, minItems)}
    ${tasks}
    ${innerSection(s.day, ctx.journalCount, isToday)}
    ${isToday ? `<div class="nb-rescue"><span>وقتك ضيق؟</span>
      <button class="v-go" type="button" data-act="rescue" data-v="1">اعمل على الحد الأدنى${ic(P.chev)}</button></div>` : ''}
    <button type="button" class="life-link" data-act="life">بص على حياتك${ic(P.chev)}</button>`;
}

export function renderTabs(s) {
  const open = todayTasks(s.tasks, s.today, s.settings?.dayStart).filter((t) => !t.done).length;
  // كل تاب ليه مدة زمنية واحدة: الساعة، والنهارده، وآخر كام يوم (اتجاهي)، والمشاريع. و«الأفكار» جوه «الخطة».
  // على «الخطة» نقطة مش رقم (2026-12-07): الرقم حلقة مفتوحة بتشد العين في كل تاب، والعدد نفسه جوه الخطة.
  const tabs = [
    ['time', 'الوقت', 'clock', 0],
    ['day', 'اليوم', 'sun', 0],
    ['tasks', 'الخطة', 'target', open],
    ['dir', 'اتجاهي', 'compass', 0],
    ['money', 'فلوس', 'wallet', 0],
  ];
  const cur = s.tab === 'ideas' ? 'tasks' : s.tab;
  return tabs.map(([k, l, icon, n]) => `<button class="tab" type="button" data-act="tab" data-tab="${k}"${cur === k ? ' aria-current="page"' : ''}>
    <span class="tab-ic">${ico(icon)}${n ? '<span class="bd" aria-hidden="true"></span>' : ''}</span>
    <span class="tab-l">${l}</span>${n ? `<span class="sr">، فيه ${fmtNum(n)} مهام مفتوحة النهارده</span>` : ''}</button>`).join('');
}
