// views/today.js — الهيدر وتبويبة «اليوم»: حكم اليوم فوق (أنا فين؟ وصح ولا لأ؟)، والتسجيل تحته.

import {
  PRAYERS, KHUSHU_LABELS, STRESS_OPTS, MOOD_TAGS, activeHabitGroups, habitAreaGroups,
  prayerSummary, dateTitle, fmtNum, fmtRemTime, habitsDone, habitsNo, habitsUnlogged, todayTasks, has, habitDetailTag, habitIcon,
  habitHasDetail,
  shortDate, dayStatus, dayProgress, satWeekKeys, weekNumber,
  timeByCat, dayVerdict, loggedNum, coreItemsFor, coreMissing,
  minState, minTarget, decisionText, decisionPhase, bedtimeLeft, durAr,
  todayFocus, minWon, closeFirst, closeSteps,
} from '../logic.js';
import { esc, ic, ico, P, setHtml } from '../ui.js';
import { dayMoments, kindLabel, nMoments } from '../state.js';
import { timeStackBar } from './time.js';
import { segHtml } from './direction.js';
import { stepsNow } from '../direction.js';
import { metricsSection } from './metrics.js';
import { aiSection } from './ai.js';

export const HINTS = {
  sleep: 'من الساعات اللي لوّنتها نوم في «الوقت»، والمدة بتتحسب لوحدها',
  screen: 'من إعدادات الموبايل: Screen Time أو Digital Wellbeing',
  mood: 'دوسة واحدة',
  habits: 'لكل عادة: تم، ولا جزئي، ولا «لأ». و«لأ» غير إنك تسيبها فاضية. وقيّم خشوعك في كل صلاة من ١ لـ ٥',
  work: 'الساعات واشتغلت على إيه، أو علّم إجازة لو مفيش شغل',
  money: 'المبلغ، وعلى إيه لو حابب، والتصنيف بيتخمّن من الوصف',
  post: 'اكتب اللي اتأجل وليه، في ١٠ ثواني',
  top: 'جملة واحدة كفاية',
  nextp: 'حاجة واحدة صغيرة تتعمل حتى في يوم وحش: إيه، وأد إيه، وإمتى، وفين',
};

// ---------- الهيدر ----------
const WD = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
// الحالة من الـ ٥ الأساسيين بس (dayStatus). والنهارده مايتقالش عليه "ناقص" لحد ما يخلص: بيبقى "لسه"
const DAY_WORD = { full: 'مسجّل', part: 'ناقص', none: 'فاضي', future: 'يوم جاي' };

function dayShort(key) {
  return new Date(`${key}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric' });
}

function weekRange(keys) {
  const a = new Date(`${keys[0]}T12:00:00`);
  const b = new Date(`${keys[6]}T12:00:00`);
  if (a.getMonth() === b.getMonth()) return `${fmtNum(a.getDate())} – ${shortDate(keys[6])}`;
  return `${shortDate(keys[0])} – ${shortDate(keys[6])}`;
}

export function renderHeader(s, ctx = {}) {
  const wKeys = satWeekKeys(s.cur);
  const wNum = weekNumber(s.cur);

  const days = wKeys.map((k) => {
    const future = k > s.today;
    const isCur = k === s.cur;
    const st = future ? 'future' : (isCur ? dayStatus(s.day, s.settings) : ctx.status?.[k] || 'none');
    const pct = future ? 0 : (isCur ? dayProgress(s.day, s.settings) : ctx.pct?.[k] || 0);
    const d = new Date(`${k}T12:00:00`);
    const isToday = k === s.today;
    const open = isToday && st !== 'full';
    const cls = `wd${isCur ? ' sel' : ''}${isToday && !isCur ? ' is-today' : ''}${st === 'full' ? ' done-pill' : ''}${future ? ' fut' : ''}`;
    const barCls = st === 'full' ? ' full' : pct > 0 ? (open ? ' now' : ' part') : '';
    return `<button class="${cls}" type="button" data-act="day" data-key="${k}"${isCur ? ' aria-current="date"' : ''}
      aria-label="${dayShort(k)}${isToday ? '، النهارده' : ''}: ${open ? 'لسه' : DAY_WORD[st]}${!future && pct ? `، ${fmtNum(pct)}٪ من الأساسي` : ''}">
      <span class="l">${WD[d.getDay()]}</span>
      <span class="n">${fmtNum(d.getDate())}</span>
      <span class="wd-bar${barCls}" aria-hidden="true"><i style="width:${future ? 0 : pct}%"></i></span>
    </button>`;
  }).join('');

  const away = s.cur === s.today ? '' : `<div class="away"><span><b>${s.cur < s.today ? 'بتعدّل يوم فات:' : 'يوم جاي:'}</b> ${dayShort(s.cur)}</span>
      <button class="awayb" type="button" data-act="today">ارجع للنهارده${ic(P.chev)}</button></div>`;

  // الهيدر الخفيف: التاريخ والأسهم في صف، وتحتهم سطر صغير (الأسبوع وحالة الحفظ)، وبعدهم الأيام.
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
      <button class="wk-pill" type="button" data-act="month" data-mode="week" aria-label="الأسبوع ${fmtNum(wNum)}، ${weekRange(wKeys)}، افتح مقارنة الأسبوع">
        <b>الأسبوع ${fmtNum(wNum)}</b> مقارنة
      </button>
      <span class="saved" data-out="saved"></span>
    </div>
    <div class="wk" role="group" aria-label="أسبوع من السبت للجمعة">${days}</div>${away}`;
}

const SAVE = {
  loading: ['بيحمّل…', '', 'wait'], saving: ['بيحفظ…', '', 'wait'],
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
  mood: 'data-act="scroll" data-to="eod-sec"',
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

// ---------- ١. «دلوقتي»: الصندوق الوحيد فوق (حاجة واحدة تتعمل، والحكم، والأساسي في سطر) ----------
const CORE_SHORT = { sleep: 'النوم', work: 'الشغل', habits: 'العادات', mood: 'المزاج', top: 'أهم حاجة' };

/**
 * الأساسي في سطر: علامة صغيرة لكل بند بحالته (ماشي، محتاج انتباه، لسه)، وكل علامة بتفتح مكان تسجيلها.
 * وتحتها شريط ألوان الساعات بدل قسم «وقتك»، لأن تاب الوقت هو اللي بيجاوب عليه.
 */
function coreLine(v, ready, tb, settings, missing = 0) {
  const on = new Set(coreItemsFor(settings));
  const cells = v.core.filter((r) => on.has(r.id)).map((r) => {
    const empty = r.show === '—';
    const val = empty ? (ready ? r.tag : '') : r.text ? 'اتكتبت' : `${r.show}${r.unit ? ` ${r.unit}` : ''}`;
    return `<button class="cm ${ready ? r.state : 'pend'}" type="button" ${V_ACT[r.id] || ''} aria-label="${esc(r.name)}: ${esc(empty ? 'لسه مااتسجلش' : val)}${ready && !empty ? `، ${esc(r.tag)}` : ''}">
        <i aria-hidden="true"></i><span class="cm-n">${CORE_SHORT[r.id] || esc(r.name)}</span><span class="cm-v">${esc(val) || '&nbsp;'}</span>
      </button>`;
  }).join('');
  const hrs = tb.total ? `${loggedNum(tb.total)} من ٢٤ ساعة متسجلة` : 'لسه مفيش ساعات متسجلة';
  // «سجّل الناقص»: الأسئلة الناقصة سؤال بسؤال (كان زرار «+ سجّل» العايم)
  const guide = missing ? `<button class="cm-guide" type="button" data-act="coreguide" aria-label="سجّل الأساسي: فاضل ${fmtNum(missing)}">${ic(P.plus)}سجّل الناقص<b class="cm-guide-n">${fmtNum(missing)}</b></button>` : '';
  return `<div class="cm-row" role="group" aria-label="الأساسي">${cells}</div>
    ${guide}
    <button class="cm-time" type="button" data-act="tab" data-tab="time" aria-label="${hrs}، افتح الوقت">
      ${timeStackBar(tb)}<span>${tb.total ? `${loggedNum(tb.total)} من ٢٤ س` : 'الساعات لسه فاضية'}</span>${ic(P.chev)}
    </button>`;
}

/**
 * أولوية النهارده (قرار امبارح) في «دلوقتي».
 * ولو مفيش، الحاجة الواحدة هي أول مشروع حدّه الأدنى لسه ماتعملش، وده بيتعلّم في «النهارده» بـ «ابدأ بده»
 * بدل ما يتكرر هنا (2026-12-08): نفس المشروع ونفس «خلصت» كانوا بيظهروا مرتين في نفس الشاشة.
 */
function focusBlock(s, ctx, focus) {
  if (focus?.kind === 'np') {
    const dec = ctx.prevDec;
    const what = String(dec.nextp).trim();
    const amt = String(dec.npAmt ?? '').trim();
    const where = String(dec.npWhere ?? '').trim();
    const ph = decisionPhase(dec.npAt, ctx.hour ?? new Date().getHours(), ctx.minute ?? 0, s.settings.dayStart);
    const at = fmtRemTime(dec.npAt);
    const [cls, word] = ph === 'now' ? ['warn', 'ميعادها دلوقتي'] : ph === 'before' ? ['wait', `الساعة ${at}`] : ph === 'after' ? ['wait', `كانت ${at}`] : ['', ''];
    return `<div class="nb-focus">
        <div class="nb-k"><span>أولوية النهارده</span>${word ? `<span class="v-tag ${cls}">${word}</span>` : ''}</div>
        <p class="nb-what"><bdi>${esc(what)}</bdi>${amt ? ` <small>(<bdi>${esc(amt)}</bdi>)</small>` : ''}</p>
        ${where ? `<span class="nb-sub">في ${esc(where)}</span>` : ''}
        <div class="nb-acts">
          <button class="nb-done" type="button" data-act="npdone" data-v="1">${ic(P.check)}خلصت</button>
          <button class="v-add" type="button" data-act="nextptask" data-v="${esc(`${what}${amt ? ` (${amt})` : ''}`)}">${ic(P.plus)}لمهامي</button>
        </div>
      </div>`;
  }
  return '';
}

/**
 * جملة الحكم: اللي ماشي الأول (علشان اليوم مايتقريش فشل)، وبعده أكبر فرق واحد بس.
 * ولو النهارده لسه فاضي خالص، زرار يوديك تسجّل الساعة اللي إنت فيها.
 */
function verdictBlock(v, ready, isToday, npDone) {
  if (!ready) return '<p class="v-big"><small class="v-lbl">&nbsp;</small>&nbsp;</p>';
  const good = npDone ? 'عملت أولوية النهارده.' : v.good;
  if (v.empty && !good) {
    return `<p class="v-big">${esc(v.big)}</p>${isToday
      ? `<button class="v-cta" type="button" data-act="tab" data-tab="time">سجّل الساعة اللي إنت فيها${ic(P.chev)}</button>` : ''}`;
  }
  return `${good ? `<p class="v-good">${ic(P.check)}<span>${esc(good)}</span></p>` : ''}
    <p class="v-big">${v.bigLabel ? `<small class="v-lbl${v.warnBig ? ' warn' : ''}">${v.bigLabel}</small>` : ''}${esc(v.big)}</p>`;
}

function nowBox(v, s, ctx, { focus, ready, isToday, moodLow, tb }) {
  const npDone = isToday && has(s.day.npDone) && !!ctx.prevDec;
  return `<section class="panel v-hero nb" aria-label="دلوقتي">
      ${isToday ? focusBlock(s, ctx, focus) : ''}
      <div class="nb-verdict">${verdictBlock(v, ready, isToday, npDone)}</div>
      ${moodLow ? `<div class="nb-rescue"><span>يومك تقيل؟ مش لازم تسيبه كله</span>
        <button class="v-go" type="button" data-act="rescue" data-v="1">خلّيه على الحد الأدنى${ic(P.chev)}</button></div>` : ''}
      ${coreLine(v, ready, tb, s.settings, coreMissing(s.day, s.settings).length)}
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
const missedWord = (n) => (n === 1 ? 'امبارح فات' : n === 2 ? 'فات يومين' : `فات ${fmtNum(n)} ${n <= 10 ? 'أيام' : 'يوم'}`);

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
    rows: 1, label: `${fmtNum(sn.cur)} من ${fmtNum(sn.total)}${sn.week ? `، منهم ${fmtNum(sn.week)} الأسبوع ده` : ''}`,
  });
  return bar ? `<span class="v-segw">${bar}<span class="v-segn">${fmtNum(sn.cur)} من ${fmtNum(sn.total)}</span></span>` : '';
}

/**
 * صف مشروع: اسمه وزرار «خلصت» فوق، وتحت الحد الأدنى أو الخطوة الجاية، و«امبارح فات» أو أيام الأسبوع.
 * now: ده الحاجة الواحدة اللي تتعمل دلوقتي، فبياخد توهّج «الخطة» وكلمة «ابدأ بده».
 */
function minRow({ ch, st, tg, sn }, now = false) {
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
    : `<button class="g-act sm" type="button" data-act="mindo" data-gid="${esc(p.id)}" aria-label="خلصت الحد الأدنى في ${esc(p.t)}">${ic(P.check)}خلصت</button>`;
  const tag = st.done ? '' : st.missed ? `<span class="v-tag warn">${missedWord(st.missed)}</span>` : `<span class="v-tag wait">${weekTag}</span>`;
  return `<div class="v-row v-min${now ? ' is-now' : ''}">
      <button class="v-n v-mn" type="button" data-act="gopen" data-id="${esc(p.id)}">${now ? '<span class="v-nowk">ابدأ بده</span>' : ''}<span class="cl2">${esc(p.t)}</span></button>
      ${act}
      <span class="v-ref">${st.done ? week : what}</span>
      ${tag}
      ${minSeg(sn)}
    </div>`;
}

/** «الحد الأدنى»: أقل حاجة لكل مشروع شغّال. ولو واحد منهم فات امبارح، النهارده أهم يوم. */
function minSection(s, items, { rescue = false } = {}) {
  if (!items.length || s.cur > s.today) return '';
  const isToday = s.cur === s.today;
  const doneN = items.filter((x) => x.st.done).length;
  const urgent = isToday && items.some((x) => !x.st.done && x.st.missed === 1);
  const sub = urgent
    ? '<span class="ask">النهارده أهم يوم: متفوّتش مرتين</span>'
    : `<span class="${doneN ? '' : 'mut'}">${doneN ? `${fmtNum(doneN)} من ${fmtNum(items.length)} اتعمل` : 'أقل حاجة لكل مشروع، حتى في يوم وحش'}</span>`;
  const foot = isToday && !rescue
    ? `<div class="v-foot v-rescue"><span>اليوم باظ؟ مش لازم تسيبه كله</span>
        <button class="v-go" type="button" data-act="rescue" data-v="1">خلّيه على الحد الأدنى${ic(P.chev)}</button></div>`
    : '';
  return `<div class="sec" id="min-sec"><b>الحد الأدنى</b>${sub}</div>
    <section class="v-list" aria-label="الحد الأدنى">${items.map((x) => minRow(x)).join('')}${foot}</section>`;
}

/** اليوم الوحش: الحد الأدنى، والصلوات، وميعاد النوم بس. والباقي بيرجع بزرار. */
function rescueView(s, ctx, items) {
  const cfg = s.settings;
  const left = bedtimeLeft(cfg.sleepBed, ctx.hour ?? new Date().getHours(), ctx.minute ?? 0, cfg.dayStart);
  const leftTxt = left == null ? '' : left > 0 ? `فاضل ${durAr(left)}` : 'عدّى ميعاده';
  const near = left != null && left <= 30;
  return `<section class="panel v-hero" aria-label="اليوم الوحش">
      <p class="v-big"><small class="v-lbl">اليوم باظ؟ عادي، بس مش هتسيبه كله</small>النهارده الحد الأدنى، والصلاة، والنوم في ميعاده. بس كده.</p>
    </section>
    ${minSection(s, items, { rescue: true })}
    ${prayersSection(s, ctx.prayPick)}
    <div class="sec"><b>النوم</b><span class="mut">من الإعدادات</span></div>
    <section class="v-list" aria-label="ميعاد النوم">
      <div class="v-row">
        <span class="v-n">نام الساعة ${fmtRemTime(cfg.sleepBed)}</span>
        <span class="v-v">${esc(leftTxt)}</span>
        <span class="v-ref">الموبايل برا الأوضة قبلها بنص ساعة</span>
        ${near ? `<span class="v-tag warn">${left > 0 ? 'قرّب' : 'نام دلوقتي'}</span>` : ''}
      </div>
    </section>
    <button class="lnk v-back" type="button" data-act="rescue" data-v="0">رجّع اليوم كله</button>`;
}

/**
 * ٢. «النهارده»: الحد الأدنى (سطر لكل مشروع)، ومهام النهارده في سطر، و«اليوم باظ؟».
 * ولما الحد الأدنى يتعمل في كل المشاريع: «يومك كسبان»، علشان اليوم يبقى مكسب من غير ما يبقى كامل.
 * (تحدّي الفترة مكانه «الخطة» بس.)
 */
function todaySection(s, items, v, ready, { moodLow, focus }) {
  const isToday = s.cur === s.today;
  // اللي لسه فوق بنفس ترتيبه، واللي اتعمل ينزل تحت
  const rows = [...items.filter((x) => !x.st.done), ...items.filter((x) => x.st.done)];
  const nowItem = isToday && focus?.kind === 'min' ? focus.item : null;
  const showMin = items.length > 0 && s.cur <= s.today;
  if (!showMin && !v.tasks) return '';
  const won = showMin && minWon(items);
  const doneN = items.filter((x) => x.st.done).length;
  const urgent = isToday && items.some((x) => !x.st.done && x.st.missed === 1);
  let sub = '';
  if (won) sub = `<span>${fmtNum(doneN)} من ${fmtNum(items.length)} اتعمل</span>`;
  else if (urgent) sub = '<span class="ask">النهارده أهم يوم: متفوّتش مرتين</span>';
  else if (showMin) sub = doneN ? `<span>${fmtNum(doneN)} من ${fmtNum(items.length)} اتعمل</span>` : '<span class="mut">أقل حاجة لكل مشروع، حتى في يوم وحش</span>';
  const wonRow = won ? `<div class="v-won" role="status"><b>يومك كسبان</b>
      <span>الحد الأدنى اتعمل في كل مشروع. أي حاجة زيادة النهارده مكسب.</span></div>` : '';
  const foot = isToday && showMin && !won && !moodLow
    ? `<div class="v-foot v-rescue"><span>اليوم باظ؟ مش لازم تسيبه كله</span>
        <button class="v-go" type="button" data-act="rescue" data-v="1">خلّيه على الحد الأدنى${ic(P.chev)}</button></div>`
    : '';
  return `<div class="sec" id="min-sec"><b>النهارده</b>${sub}</div>
    <section class="v-list" aria-label="النهارده">${wonRow}${showMin ? rows.map((x) => minRow(x, x === nowItem)).join('') : ''}${v.tasks ? vRow(v.tasks, ready) : ''}${foot}</section>`;
}

/** زيادة: الفلوس. بتتعرض بس، ومابتدخلش في حكم اليوم. (الشاشة بقت من «تشتيت» في تاب الوقت، فهي جوه «وقتك».) */
// ---------- قسم الصلوات المستقل (تقييم الخشوع والاستعداد ١–٥) ----------
// ---------- قواعدك: الـ ٣ اللي اخترتهم في «اتجاهي»، وبتتعلّم هنا كل يوم (2026-12-08) ----------
/**
 * كانت بتتعلّم في «اتجاهي» بس، وده تاب بتفتحه تشوف الاتجاه مش تسجّل. هنا السطر كله زرار:
 * فاضية ← اتعملت ← لأ ← فاضية (cycleRule، نفس خانات الأسبوع في «اتجاهي»). القواعد نفسها بتتكتب في «اتجاهي» بس،
 * ولو مفيش قواعد القسم مابيظهرش.
 */
const RULE_ST = { 2: ['done', 'اتعملت'], '-1': ['no', 'لأ'] };
function rulesSection(s, rn) {
  if (!rn?.rules?.length) return '';
  const rvt = s.day.rvt || {};
  const rows = rn.rules.map((r) => {
    const [cls, word] = RULE_ST[rvt[r.i]] || ['none', 'ماتسجلتش'];
    return `<button type="button" class="tr-rule" data-act="rvtick" data-k="${esc(s.cur)}" data-i="${r.i}" aria-label="${esc(`${r.t}: ${word}. دوس تغيّر`)}">
        <span class="tr-rule-t">${esc(r.t)}</span>
        <span class="rv-rc ${cls}" aria-hidden="true">${cls === 'done' ? ic(P.check) : cls === 'no' ? 'لأ' : ''}</span>
      </button>`;
  }).join('');
  const n = rn.rules.filter((r) => rvt[r.i] === 2).length;
  // نفس شكل تلميح العادات («دوس: تم ← جزئي ← لأ») عشان «لأ» تبان إنها موجودة
  const stat = n ? `${fmtNum(n)} من ${fmtNum(rn.rules.length)}` : 'دوس: اتعملت ← لأ';
  return `<div class="sec" id="rules-sec"><b>قواعدك</b><span class="${n ? '' : 'mut'}">${stat}</span></div>
    <section class="panel tr-rules" aria-label="قواعدك">${rows}</section>`;
}

function prayersSection(s, activePick) {
  const ps = prayerSummary(s.day);
  const stat = ps.count
    ? `${fmtNum(ps.count)} من ٥${ps.avg != null ? `، خشوع ${fmtNum(ps.avg)}` : ''}`
    : 'اضغط على أي صلاة لتقييم خشوعك';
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
function habitsSection(s, linkedHabits) {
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
    const cnt = [gDone ? `${fmtNum(gDone)} من ${fmtNum(g.items.length)}` : 'لسه', gPart ? `${fmtNum(gPart)} جزئي` : ''].filter(Boolean).join('، ');
    return `<div class="harea" role="group" aria-label="${esc(g.name)}: ${cnt}">
        <div class="harea-h" aria-hidden="true"><span class="harea-n">${ico(g.icon)}${esc(g.name)}</span><span class="harea-c">${cnt}</span></div>
        ${habitTiles(g.items.map((h) => habitTile(h, g, s.day, !!linkedHabits?.has(h.k))))}
      </div>`;
  }).join('');

  // التفاصيل (نوع التمرين، والصفحات…) جوه البلاطة بس: أول «تم» بيفتح شاشتها لوحده، والتعديل بعدها بدوسة طويلة
  const hold = items.some(({ h }) => habitHasDetail(h)) ? '، وطويلة للتفاصيل' : '';
  return `<div class="sec" id="habits-sec"><b>العادات اليومية</b><span class="mut">دوس: تم ← جزئي ← لأ${hold}</span></div>
    <section class="panel hunified" aria-label="العادات اليومية">
      <div class="h-sum"${pct ? ` role="img" aria-label="${esc(`${big}، ${sub}`)}"` : ''}>${ring}<span class="h-sum-t"><b>${big}</b><span>${sub}</span></span></div>
      ${areas}
    </section>`;
}

// ---------- المزاج وقفلة اليوم (مضغوطة واختيارية بدون ضغط) ----------
/** رقم الخطوة جنب اسمها في القفلة (١، ٢، ٣) */
const stepN = (n) => (n ? `<span class="eod-n" aria-hidden="true">${fmtNum(n)}</span>` : '');

function row({ sheet, t, sub, subCls = '', st, n = 0 }) {
  return `<button class="lr c" type="button" data-act="sheet" data-sheet="${sheet}" aria-label="${t}">
    <i class="dot ${st}" aria-hidden="true"></i><span class="m"><span class="t">${t}${stepN(n)}</span><span class="s ${subCls}">${sub}</span></span>
    <span class="chev">${ic(P.chev)}</span></button>`;
}

const QN = (n) => (n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالين' : `${fmtNum(n)} أسئلة`);

/**
 * ٣ب. قفلة اليوم: الأسئلة الأساسية الأول، بالترتيب اللي الطاقة آخر اليوم تستحمله:
 * العادات اللي لسه فاضية، والمزاج، وأولوية بكرة. والتلاتة بنفس الشكل (دايرة الحالة، والاسم ورقمه، وسطر تحته).
 * بعدهم «زيادة لو حابب» (أهم حاجة حصلت، وأجّلت إيه، وحالتي، وتقرير اليوم)، و«خلاص» آخر حاجة، علشان القفلة ليها آخر.
 * evening: من المغرب، فبيظهر زرار «ابدأ القفلة» اللي بيسأل الأسئلة الفاضية بس سؤال بسؤال.
 */
function closeCard(s, closeOpen, evening) {
  const d = s.day;
  if (has(d.closed)) {
    return `<div class="sec" id="eod-sec"><b>قفلة اليوم</b><span>اتقفلت</span></div>
      <section class="panel eod-card eod-shut">
        <p class="eod-closed">${ic(P.check)}<span>${s.cur === s.today ? 'اليوم اتقفل. تصبح على خير.' : 'اليوم ده اتقفل.'}</span></p>
        <button class="lnk" type="button" data-act="eodclose" data-v="0">افتح القفلة تاني</button>
      </section>`;
  }
  const hasHabits = activeHabitGroups(s.settings).some((g) => g.items.length);
  const hLeft = habitsUnlogged(d, s.settings).length;
  const npTxt = decisionText(d);
  const steps = closeSteps(d, s.settings);
  const total = hasHabits ? 3 : 2;
  const doneN = total - steps.length;
  const head = !evening ? '<span class="mut">بالليل</span>'
    : `<span class="${doneN ? '' : 'mut'}">${doneN ? `${fmtNum(doneN)} من ${fmtNum(total)}` : `${QN(total)}`}</span>`;
  const start = evening && steps.length
    ? `<button class="eod-start" type="button" data-act="closeguide">ابدأ القفلة: ${QN(steps.length)}${ic(P.chev)}</button>` : '';
  // المزاج: الرقم والكلمة في السطر اللي تحت الاسم، والكلمات صفين بيملوا العرض تحت الأرقام
  const mood = +d.mood || 0;
  const tag = String(d.moodTag ?? '').trim();
  const mSub = mood ? `${fmtNum(mood)} من ٥${tag ? `، ${esc(tag)}` : ''}` : tag ? esc(tag) : 'دوسة واحدة، والكلمة لو حابب';
  const nM = hasHabits ? 2 : 1;

  return `<div class="sec" id="eod-sec"><b>قفلة اليوم</b>${head}</div>
    <section class="panel eod-card">
      ${start}
      <div class="eod-steps">
        ${hasHabits ? row({ sheet: 'hleft', t: 'العادات', sub: hLeft ? `${fmtNum(hLeft)} من غير إجابة: عملتها ولا «لأ»؟` : 'كلها متسجلة', st: hLeft ? 'later' : 'done', n: 1 }) : ''}
        <div class="eod-mood" role="group" aria-label="المزاج">
          <div class="eod-mh"><i class="dot ${mood ? 'done' : 'later'}" aria-hidden="true"></i>
            <span class="m"><span class="t">المزاج${stepN(nM)}</span><span class="s${mood || tag ? ' txt' : ''}">${mSub}</span></span></div>
          <div class="pseg amb eod-pseg" data-rate="mood" role="group" aria-label="المزاج من ٥">
            ${[1, 2, 3, 4, 5].map((i) => `<button class="ps" type="button" data-v="${i}" aria-label="${i} من ٥">${fmtNum(i)}</button>`).join('')}
          </div>
          <div class="eod-tags" role="group" aria-label="حالتك النهارده">
            ${MOOD_TAGS.map((t) => `<button class="ch" type="button" data-set="moodTag" data-v="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}
          </div>
        </div>
        ${row({ sheet: 'nextp', t: 'أولوية بكرة', sub: npTxt ? esc(npTxt) : 'إيه، وأد إيه، وإمتى، وفين', subCls: npTxt ? 'txt' : '', st: npTxt ? 'done' : 'later', n: nM + 1 })}
      </div>
      ${optionalClose(s, closeOpen)}
      <button class="eod-done${steps.length ? '' : ' pri'}" type="button" data-act="eodclose" data-v="1">خلاص، كده اليوم اتقفل</button>
    </section>`;
}

/** الجزء الاختياري من القفلة: مقفول لحد ما تفتحه، وعدد اللي اتكتب منه جنب اسمه. */
function optionalClose(s, closeOpen) {
  const d = s.day;
  const sub = (k, empty) => (has(d[k]) ? [esc(d[k]), 'txt', 'done'] : [empty, '', 'later']);
  const [ps, pc, pst] = sub('post', 'اللي اتأجل وليه');
  const [ts, tc, tst] = sub('top', 'جملة واحدة');

  // «حالتي»: اللحظات وأنواعها، والقهوة. والتوتر والإرهاق و«رفع/وطّى» لسه بيبانوا في الأيام القديمة اللي اتسجلوا فيها.
  // الطاقة نفسها بتتسجل في «الوقت» بس
  const enBits = [];
  const mo = dayMoments(d);
  if (mo.length) enBits.push(`${nMoments(mo.length)} (${[...new Set(mo.map((m) => kindLabel(m.k)))].join('، ')})`);
  const stLbl = STRESS_OPTS.find(([k]) => k === d.stress)?.[1];
  if (stLbl) enBits.push(d.stress === 'none' ? 'من غير توتر' : `توتر ${stLbl}`);
  if (has(d.tired)) enBits.push('إرهاق');
  if (has(d.up)) enBits.push(`رفع: ${d.up}`);
  if (has(d.down)) enBits.push(`وطّى: ${d.down}`);
  if (+d.caf) enBits.push(`${fmtNum(+d.caf)} قهوة`);
  const enHas = enBits.length > 0;
  const enSub = enHas ? esc(enBits.join('، ')) : 'طاقتك وتشتيتك واللي بيضايقك';

  const loggedN = [has(d.top), has(d.post), enHas].filter(Boolean).length;
  const drawer = closeOpen ? `<div class="eod-drawer">
      ${row({ sheet: 'top', t: 'أهم حاجة حصلت', sub: ts, subCls: tc, st: tst })}
      ${row({ sheet: 'post', t: 'قرار وتأجيل', sub: ps, subCls: pc, st: pst })}
      ${row({ sheet: 'energy', t: 'حالتي', sub: enSub, subCls: enHas ? 'txt' : '', st: enHas ? 'done' : 'later' })}
      <button class="eod-btn ai" type="button" data-act="ai" data-kind="day">تقرير اليوم (AI)</button>
    </div>` : '';
  return `<button class="eod-more" type="button" data-act="eodtoggle" aria-expanded="${!!closeOpen}">
      <span>زيادة لو حابب<small>أهم حاجة حصلت، وأجّلت إيه، وحالتك${loggedN ? `، اتكتب ${fmtNum(loggedN)}` : ''}</small></span>${ic(P.chev)}
    </button>
    ${drawer}`;
}

/**
 * تبويبة «اليوم» بـ ٤ مجموعات بدل ٨ أقسام:
 * ١. «دلوقتي»: حاجة واحدة تتعمل، والحكم (اللي ماشي الأول)، والأساسي في سطر.
 * ٢. «النهارده»: الحد الأدنى، ومهام النهارده، و«اليوم باظ؟»، و«يومك كسبان».
 * ٣. «سجّل» بترتيب الوقت: الصلوات والعادات وبعدهم القفلة، ومن المغرب القفلة تطلع الأول.
 * ٤. مقاييسي في الآخر، ومقفولة لو كلها فاضية.
 */
export function renderToday(s, ctx = {}) {
  const isToday = s.cur === s.today;
  const minItems = minList(s, ctx);
  if (isToday && s.day.rescue) return rescueView(s, ctx, minItems);
  const ready = ctx.vReady !== false;
  const v = dayVerdict(s.day, {
    settings: s.settings, isToday, hour: ctx.hour, base: ctx.base, tbase: ctx.tbase, hb: ctx.hb,
    tasks: isToday ? ctx.tasksNow : null,
  });
  const tb = timeByCat(s.day, s.settings);
  const focus = todayFocus({ dec: ctx.prevDec, npDone: has(s.day.npDone), items: s.cur <= s.today ? minItems : [] });
  const mood = +s.day.mood || 0;
  const moodLow = isToday && mood > 0 && mood <= 2;
  const evening = closeFirst(s.cur, s.today, ctx.hour ?? new Date().getHours(), s.settings.dayStart);
  const close = `${closeCard(s, ctx.closeOpen, evening)}${ctx.closeOpen ? aiSection(s) : ''}`;
  const log = `${rulesSection(s, ctx.rules)}${prayersSection(s, ctx.prayPick)}${habitsSection(s, ctx.gsum?.linkedHabits)}`;
  // القفلة اللي اتقفلت بتنزل تحت، حتى بالليل: خلاص مش محتاجة منك حاجة
  const closeOnTop = evening && !has(s.day.closed);
  return `${nowBox(v, s, ctx, { focus, ready, isToday, moodLow, tb })}
    ${isToday ? reviewMini(ctx.review) : ''}
    ${todaySection(s, minItems, v, ready, { moodLow, focus })}
    <hr class="v-hr">
    ${closeOnTop ? `${close}${log}` : `${log}${close}`}
    ${metricsSection(s, { open: ctx.mOpen })}`;
}

export function renderTabs(s) {
  const open = todayTasks(s.tasks, s.today, s.settings?.dayStart).filter((t) => !t.done).length;
  // كل تاب ليه مدة زمنية واحدة: الساعة، والنهارده، وآخر كام يوم (اتجاهي)، والمشاريع. و«الأفكار» جوه «الخطة».
  // على «الخطة» نقطة مش رقم (2026-12-07): الرقم حلقة مفتوحة بتشد العين في كل تاب، والعدد نفسه جوه الخطة.
  const tabs = [
    ['time', 'الوقت', 'clock', 0],
    ['day', 'اليوم', 'sun', 0],
    ['dir', 'اتجاهي', 'compass', 0],
    ['tasks', 'الخطة', 'target', open],
    ['money', 'فلوس', 'wallet', 0],
  ];
  const cur = s.tab === 'ideas' ? 'tasks' : s.tab;
  return tabs.map(([k, l, icon, n]) => `<button class="tab" type="button" data-act="tab" data-tab="${k}"${cur === k ? ' aria-current="page"' : ''}>
    <span class="tab-ic">${ico(icon)}${n ? '<span class="bd" aria-hidden="true"></span>' : ''}</span>
    <span class="tab-l">${l}</span>${n ? `<span class="sr">، فيه ${fmtNum(n)} مهام مفتوحة النهارده</span>` : ''}</button>`).join('');
}
