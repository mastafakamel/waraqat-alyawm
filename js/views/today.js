// views/today.js — الهيدر وتبويبة «اليوم»: حكم اليوم فوق (أنا فين؟ وصح ولا لأ؟)، والتسجيل تحته.

import {
  PRAYERS, KHUSHU_LABELS, STRESS_OPTS, MOOD_TAGS, activeHabitGroups,
  prayerSummary, dateTitle, fmtNum, fmtRemTime, habitsDone, habitsNo, habitsUnlogged, todayTasks, has, habitDetailTag, habitIcon,
  habitHasDetail, habitDetailFilled,
  shortDate, dayStatus, dayProgress, satWeekKeys, weekNumber,
  timeByCat, dayVerdict, loggedNum,
  minState, minTarget, decisionText, decisionPhase, bedtimeLeft, durAr,
} from '../logic.js';
import { esc, ic, ico, P, setHtml } from '../ui.js';
import { timeStackBar } from './time.js';
import { metricsSection } from './metrics.js';
import { aiSection } from './ai.js';

export const HINTS = {
  sleep: 'وقت ما نمت ووقت ما صحيت، والمدة بتتحسب لوحدها',
  screen: 'من إعدادات الموبايل: Screen Time أو Digital Wellbeing',
  mood: 'دوسة واحدة',
  habits: 'لكل عادة: تم، ولا جزئي، ولا «لأ». و«لأ» غير إنك تسيبها فاضية. وقيّم خشوعك في كل صلاة من ١ لـ ٥',
  work: 'الساعات واشتغلت على إيه، أو علّم إجازة لو مفيش شغل',
  money: 'المبلغ والوصف في سطر واحد، زي "٧٥ غدا"',
  post: 'اكتب اللي اتأجل وليه، في ١٠ ثواني',
  top: 'جملة واحدة كفاية، وممكن تكتب أولوية بكرة تحتها',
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
      <h1 class="date"><button class="dateb" type="button" data-act="month" aria-label="${dateTitle(s.cur)}، اختار يوم تاني">${dateTitle(s.cur)}</button></h1>
      <div class="wk-navs" role="group" aria-label="التنقل بين الأسابيع">
        <button class="wk-nav" type="button" data-act="wprev" aria-label="الأسبوع اللي فات">${ic(P.prev)}</button>
        <button class="wk-nav" type="button" data-act="wnext" aria-label="الأسبوع اللي بعده">${ic(P.next)}</button>
        <button class="wk-nav hdr-gear" type="button" data-act="settings" aria-label="الإعدادات">${ic(P.tune)}</button>
      </div>
    </div>
    <div class="top-meta">
      <button class="wk-pill" type="button" data-act="month" aria-label="الأسبوع ${fmtNum(wNum)}، ${weekRange(wKeys)}، اختار يوم من الشهر">
        <b>الأسبوع ${fmtNum(wNum)}</b>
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
export function updateStatus(root, s) {
  const el = root.querySelector('[data-out="saved"]');
  if (!el) return;
  const [text, icon, kind] = s.status !== 'saved' ? SAVE[s.status] : SYNC[s.sync] || SAVE.saved;
  setHtml(el, `${icon ? ic(P[icon]) : ''}${text}`);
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
    const valTxt = sc ? `${fmtNum(sc)}/٥` : on ? '✓' : '—';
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

function vSection(title, sub, rows, ready, foot = '') {
  return `<div class="sec"><b>${title}</b><span class="mut">${sub}</span></div>
    <section class="v-list" aria-label="${title}">${rows.map((r) => vRow(r, ready)).join('')}${foot}</section>`;
}

/**
 * حكم اليوم: الجملة الكبيرة، وتحتها العدّادات اللي مش صفر بس (الصفر العربي «٠» شكله نقطة).
 * ولو النهارده لسه فاضي، مكان العدّادات زرار يوديك تسجّل الساعة اللي إنت فيها.
 */
function verdictHero(v, ready, isToday) {
  const cnt = (k, word) => (v.counts[k] ? `<span class="v-cnt ${k}"><i aria-hidden="true"></i><b>${fmtNum(v.counts[k])}</b>${word}</span>` : '');
  const lbl = !ready ? '<small class="v-lbl">&nbsp;</small>'
    : v.bigLabel ? `<small class="v-lbl${v.warnBig ? ' warn' : ''}">${v.bigLabel}</small>` : '';
  let foot = '';
  if (ready && v.empty) {
    foot = isToday
      ? `<button class="v-cta" type="button" data-act="tab" data-tab="time">سجّل الساعة اللي إنت فيها${ic(P.chev)}</button>`
      : '';
  } else {
    foot = `<div class="v-counts">
        ${cnt('ok', 'في السليم')}
        ${cnt('warn', 'محتاجين انتباه')}
        ${cnt('wait', 'لسه')}
        ${cnt('none', 'مش متسجلين')}
      </div>`;
  }
  return `<section class="panel v-hero" aria-label="حكم اليوم">
      <p class="v-big">${lbl}${ready ? esc(v.big) : '&nbsp;'}</p>
      ${foot}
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

/** المشاريع الشغّالة (لحد ٣) ومعاها حالة الحد الأدنى في اليوم المفتوح. */
function minList(s, ctx) {
  const sys = ctx.sys || {};
  return [sys.activeChain, ...(sys.extraActiveProjects || [])].filter(Boolean).map((ch) => ({
    ch,
    st: minState(ch.project, { tasks: s.tasks, day: s.cur, dayStart: s.settings.dayStart }),
    tg: minTarget(ch.project, ch.openTasks),
  }));
}

/** صف مشروع: اسمه وزرار «خلصت» فوق، وتحت الحد الأدنى أو الخطوة الجاية، و«امبارح فات» أو أيام الأسبوع. */
function minRow({ ch, st, tg }) {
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
  return `<div class="v-row v-min">
      <button class="v-n v-mn" type="button" data-act="gopen" data-id="${esc(p.id)}">${esc(p.t)}</button>
      ${act}
      <span class="v-ref">${st.done ? week : what}</span>
      ${tag}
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
    <section class="v-list" aria-label="الحد الأدنى">${items.map(minRow).join('')}${foot}</section>`;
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
 * خطتك: سطر مهام النهارده، وقرار امبارح لبكرة (إيه، وأد إيه، وإمتى، وفين).
 * تحدّي الفترة بيته «الخطة»، وهنا بيظهر بس في آخر يوم (reviewMini فوق).
 */
function planSection(v, s, ctx, ready) {
  const isToday = s.cur === s.today;
  const dec = ctx.prevDec || {};
  const decTxt = isToday ? decisionText({ ...dec, npAt: '' }) : '';
  let nextp = '';
  if (decTxt) {
    const ph = decisionPhase(dec.npAt, ctx.hour ?? new Date().getHours(), ctx.minute ?? 0, s.settings.dayStart);
    const at = fmtRemTime(dec.npAt);
    const [cls, word] = ph === 'now' ? ['warn', 'ميعادها دلوقتي'] : ph === 'before' ? ['wait', `الساعة ${at}`] : ph === 'after' ? ['wait', `كانت ${at}`] : ['wait', 'من امبارح'];
    const taskT = `${String(dec.nextp).trim()}${String(dec.npAmt ?? '').trim() ? ` (${String(dec.npAmt).trim()})` : ''}`;
    nextp = `<div class="v-row v-np">
        <span class="v-n">أولوية النهارده</span>
        <button class="v-add" type="button" data-act="nextptask" data-v="${esc(taskT)}">${ic(P.plus)}لمهامي</button>
        <span class="v-ref">${esc(decTxt)}</span>
        <span class="v-tag ${cls}">${word}</span>
      </div>`;
  }
  if (!v.tasks && !nextp) return '';
  return `<div class="sec"><b>خطتك</b><span class="mut">من الخطة</span></div>
    <section class="v-list" aria-label="خطتك">${v.tasks ? vRow(v.tasks, ready) : ''}${nextp}</section>`;
}

/** زيادة: الفلوس. بتتعرض بس، ومابتدخلش في حكم اليوم. (الشاشة بقت من «تشتيت» في تاب الوقت، فهي جوه «وقتك».) */
// ---------- قسم الصلوات المستقل (تقييم الخشوع والاستعداد ١–٥) ----------
function prayersSection(s, activePick) {
  const ps = prayerSummary(s.day);
  const stat = ps.count
    ? `${fmtNum(ps.count)}/٥${ps.avg != null ? `، خشوع ${fmtNum(ps.avg)}` : ''}`
    : 'اضغط على أي صلاة لتقييم خشوعك';
  return `<div class="sec" id="prayers-sec"><b>الصلوات والخشوع</b><span class="${ps.count ? '' : 'mut'}">${stat}</span></div>
    <section class="panel pblock" aria-label="الصلوات والخشوع">
      ${salahRow(s.day, activePick)}
    </section>`;
}

// ---------- العادات اليومية: حلقة فيها اللي اتعمل، وتحتها بلاطات ٣ في الصف (أيقونة واسم ورقمها) ----------
/**
 * بلاطة عادة واحدة: دوسة بتلفّ تم ← جزئي ← لأ. ودي الشكل الوحيد لتسجيل عادة، في «اليوم» وفي «عادات لسه فاضية».
 * تحت الاسم: اللي اتسجل من تفاصيلها (٤٥د، ١٠ص)، ولو لسه مفيش، ميعاد التذكير.
 */
export function habitTile(h, g, day, linked = false) {
  const tag = habitDetailTag(day, h) || (h.rem ? fmtRemTime(h.rem) : '');
  return `<button class="ht" type="button" data-tri="${esc(h.k)}" data-label="${esc(h.n)}">
      <span class="ht-ic">${ico(habitIcon(h, g))}</span>
      <span class="ht-n">${esc(h.n)}</span>
      ${tag ? `<small class="ht-tag">${esc(tag)}</small>` : ''}
      <i class="ht-st" aria-hidden="true"></i>${linked ? '<span class="hp-gdot" aria-hidden="true"></span>' : ''}
    </button>`;
}

function habitsSection(s, linkedHabits) {
  const cfg = s.settings;
  const groups = activeHabitGroups(cfg).filter((g) => g.items.length);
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

  const tiles = items.map(({ h, g }) => habitTile(h, g, s.day, !!linkedHabits?.has(h.k))).join('');

  // التفاصيل (نوع التمرين، والصفحات…): شاشة كل عادة هي مكانها الوحيد، والسطر ده بابها بعد ما العادة تتسجل.
  // أول «تم» بيفتح الشاشة لوحده، فالسطر ده للتعديل بعدها
  const det = items.filter(({ h }) => habitHasDetail(h) && (+s.day[h.k] > 0 || habitDetailFilled(s.day, h)));
  const detRow = det.length ? `<div class="hdet-row">
      <span class="hdet-l">التفاصيل</span>
      <div class="chs">${det.map(({ h }) => {
        const bits = [h.workout && has(s.day.ext) ? s.day.ext : '', habitDetailTag(s.day, h)].filter(Boolean);
        return `<button class="ch" type="button" data-act="sheet" data-sheet="hd:${esc(h.k)}">${esc(h.n)}: ${bits.length ? esc(bits.join('، ')) : 'لسه'}</button>`;
      }).join('')}</div>
    </div>` : '';

  return `<div class="sec" id="habits-sec"><b>العادات اليومية</b><span class="mut">دوس: تم ← جزئي ← لأ</span></div>
    <section class="panel hunified" aria-label="العادات اليومية">
      <div class="h-sum"${pct ? ` role="img" aria-label="${esc(`${big}، ${sub}`)}"` : ''}>${ring}<span class="h-sum-t"><b>${big}</b><span>${sub}</span></span></div>
      <div class="htiles">${tiles}</div>
      ${detRow}
    </section>`;
}

// ---------- المزاج وقفلة اليوم (مضغوطة واختيارية بدون ضغط) ----------
function row({ sheet, t, sub, subCls = '', st }) {
  return `<button class="lr c" type="button" data-act="sheet" data-sheet="${sheet}" aria-label="${t}">
    <i class="dot ${st}" aria-hidden="true"></i><span class="m"><span class="t">${t}</span><span class="s ${subCls}">${sub}</span></span>
    <span class="chev">${ic(P.chev)}</span></button>`;
}

function endOfDay(s, closeOpen) {
  const d = s.day;
  const sub = (k, empty) => (has(d[k]) ? [esc(d[k]), 'txt', 'done'] : [empty, '', 'later']);
  const [ps, pc, pst] = sub('post', 'اختياري — دوس واكتب');
  const [ts, tc, tst] = sub('top', 'جملة واحدة قبل النوم');

  // «التوتر والأسباب»: التوتر والإرهاق واللي رفع ووطّى طاقتك والقهوة. الطاقة نفسها بتتسجل في «الوقت» بس
  const enBits = [];
  const stLbl = STRESS_OPTS.find(([k]) => k === d.stress)?.[1];
  if (stLbl) enBits.push(d.stress === 'none' ? 'من غير توتر' : `توتر ${stLbl}`);
  if (has(d.tired)) enBits.push('إرهاق');
  if (has(d.up)) enBits.push(`رفع: ${d.up}`);
  if (has(d.down)) enBits.push(`وطّى: ${d.down}`);
  if (+d.caf) enBits.push(`${fmtNum(+d.caf)} قهوة`);
  const enHas = enBits.length > 0;
  const enSub = enHas ? esc(enBits.join('، ')) : 'التوتر، والإرهاق، واللي رفع ووطّى طاقتك';

  const loggedWrap = [enHas, has(d.post), has(d.top)].filter(Boolean).length;
  // العادات اللي ماتسجلتش: تم ولا «لأ»؟ عشان الفاضي مايبقاش «يمكن نسيت»
  const hLeft = habitsUnlogged(d, s.settings).length;
  const moodVal = +d.mood || 0;

  const drawer = closeOpen ? `<div class="eod-drawer">
      ${hLeft ? row({ sheet: 'hleft', t: 'عادات لسه فاضية', sub: `${fmtNum(hLeft)} من غير إجابة: عملتها ولا «لأ»؟`, st: 'later' }) : ''}
      ${row({ sheet: 'energy', t: 'التوتر والأسباب', sub: enSub, subCls: enHas ? 'txt' : '', st: enHas ? 'done' : 'later' })}
      ${row({ sheet: 'post', t: 'قرار وتأجيل', sub: ps, subCls: pc, st: pst })}
      ${row({ sheet: 'top', t: 'أهم حاجة حصلت', sub: ts, subCls: tc, st: tst })}
      <button class="eod-guide" type="button" data-act="guide">قفلة سريعة سؤال بسؤال${ic(P.chev)}</button>
    </div>` : '';

  return `<div class="sec" id="eod-sec"><b>المزاج وآخر اليوم</b><span class="mut">${moodVal ? `${fmtNum(moodVal)} / ٥` : 'اختياري'}</span></div>
    <section class="panel eod-card">
      <div class="eod-mood">
        <span class="eod-ml">مزاج اليوم</span>
        <div class="pseg amb eod-pseg" data-rate="mood" role="group" aria-label="المزاج من ٥">
          ${[1, 2, 3, 4, 5].map((i) => `<button class="ps" type="button" data-v="${i}" aria-label="${i} من ٥">${fmtNum(i)}</button>`).join('')}
        </div>
      </div>
      <div class="chs eod-tags" role="group" aria-label="حالتك النهارده">
        ${MOOD_TAGS.map((t) => `<button class="ch" type="button" data-set="moodTag" data-v="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}
      </div>
      <div class="eod-acts">
        <button class="eod-btn${closeOpen ? ' on' : ''}" type="button" data-act="eodtoggle" aria-expanded="${!!closeOpen}">
          قفلة اليوم${loggedWrap ? ` (${fmtNum(loggedWrap)})` : ''}
        </button>
        <button class="eod-btn ai" type="button" data-act="ai" data-kind="day">تقرير اليوم (AI)</button>
      </div>
      ${drawer}
    </section>`;
}

/**
 * تبويبة «اليوم» بتجاوب "أنا فين؟" الأول (قراية)، وبعدها "سجّل اللي فاضل" (كتابة)
 * بترتيب استخدامه في اليوم: الصلوات، والعادات، والمزاج والقفلة، والزيادة، ومقاييسي.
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
  const hoursFoot = `<div class="v-foot">
      ${timeStackBar(tb)}
      <span>${tb.total ? `${loggedNum(tb.total)} من ٢٤ ساعة متسجلة` : 'لسه مفيش ساعات متسجلة'}</span>
      <button class="v-go" type="button" data-act="tab" data-tab="time">الوقت${ic(P.chev)}</button>
    </div>`;
  return `${verdictHero(v, ready, isToday)}
    ${isToday ? reviewMini(ctx.review) : ''}
    ${minSection(s, minItems)}
    ${vSection('الأساسي', 'الـ ٥ اللي بيخلّوا اليوم "مسجّل"', v.core, ready)}
    ${vSection('وقتك', 'من تاب الوقت', v.time, ready, hoursFoot)}
    ${planSection(v, s, ctx, ready)}
    <hr class="v-hr">
    ${prayersSection(s, ctx.prayPick)}
    ${habitsSection(s, ctx.gsum?.linkedHabits)}
    ${endOfDay(s, ctx.closeOpen)}
    ${ctx.closeOpen ? aiSection(s) : ''}
    ${metricsSection(s)}`;
}

export function renderTabs(s) {
  const open = todayTasks(s.tasks, s.today, s.settings?.dayStart).filter((t) => !t.done).length;
  // كل تاب ليه مدة زمنية واحدة: الساعة، والنهارده، وآخر كام يوم (اتجاهي)، والمشاريع. و«الأفكار» جوه «الخطة».
  const tabs = [
    ['time', 'الوقت', 'clock', 0],
    ['day', 'اليوم', 'sun', 0],
    ['dir', 'اتجاهي', 'compass', 0],
    ['tasks', 'الخطة', 'target', open],
    ['money', 'فلوس', 'wallet', 0],
  ];
  const cur = s.tab === 'ideas' ? 'tasks' : s.tab;
  return tabs.map(([k, l, icon, n]) => `<button class="tab" type="button" data-act="tab" data-tab="${k}"${cur === k ? ' aria-current="page"' : ''}>
    <span class="tab-ic">${ico(icon)}${n ? `<span class="bd">${fmtNum(n)}</span>` : ''}</span>
    <span class="tab-l">${l}</span></button>`).join('');
}
