// views/time.js — تاب «الوقت»: الساعة دي فوق، وبعدها الفترات ساعة بساعة
// (اللي خلص بيتقفل، واللي محتاج منك حاجة بيفضل باين)، والطاقة في الآخر.
// النوم بيتسجّل هنا زي أي مجال، و«النوم» في «اليوم» بيتحسب من ساعاته (2026-12-08: اتشال «املا النوم»).

import {
  periodsFor, periodHoursFor, activeTimeCats, allTimeCatMap, dayHoursFor,
  fmtHour, fmtNum, fmt12, fmtHours, timeByCat, periodPhase, periodIndex,
  lastCatBefore, periodFold, sortTimeCats, hourHalves, hourParts, hourDone, fmtHalfHour, loggedNum,
  hourSlots, halfSpan, daySlots, slotBlocks, partKey, decisionPhase, laterCut,
  fmtRemTime, nextDoneLabel, wakeLine, inWhere,
} from '../logic.js';
import { delLink, esc, ic, ico, P } from '../ui.js';
import { RES_OPTS, kindLabel, pendingFollowUp, momentAgo } from '../state.js';

const catCls = (cat) => `tc-${cat.color || cat.id}`;

/** صندوق المجال في كارت «الساعة دي» (بيتعرض بس لو فيه مجال). */
function tnWhat(cat, note) {
  return `<div class="tn-what filled ${catCls(cat)}"><span class="hr-ic">${ico(cat.icon)}</span><b>${esc(cat.name)}</b>${note ? `<span class="hr-txt">${esc(note)}</span>` : ''}</div>`;
}

/**
 * كارت «دلوقتي»: النص ساعة اللي إنت فيه، وتسجّله بلمسة. partName: اسم الجزء اللي النص ساعة دي فيه.
 * الطاقة مش هنا (2026-12-08): مكانها الوحيد «طاقتك على مدار اليوم» في آخر التاب.
 * na: الحاجة الجاية (nextAction، 2026-12-15): بتفضل ظاهرة لحد ما تخلص، حتى لو ميعادها فات، وتحتها [ابدأ] و[١٠ دقايق بس].
 * ده التاب اللي التطبيق بيفتح عليه، فده أقوى مكان للتذكير. وتسجيل النص ساعة اللي إنت فيها بيفضل زي ما هو تحتها.
 * fu: لحظة من «حالتي» عدّى عليها ساعة ولسه ماقلتش بعدها بقيت إزاي (pendingFollowUp)؛ السؤال بيبان تحت الكارت.
 */
function followUp(fu, now) {
  if (!fu) return '';
  return `<div class="tn-fu" role="group" aria-label="بقيت عامل إزاي بعد «${kindLabel(fu.k)}»؟">
      <p><b>بقيت عامل إزاي؟</b><span>بعد «${kindLabel(fu.k)}» ${momentAgo(fu, now)}${fu.do ? `، وقلت هتعمل «${esc(fu.do)}»` : ''}</span></p>
      <div class="chs">${RES_OPTS.map(([r, l]) => `<button class="ch" type="button" data-act="mores" data-id="${esc(fu.id)}" data-v="${r}" aria-pressed="false">${l}</button>`).join('')}</div>
    </div>`;
}

/** كلمة نوع الحاجة الجاية فوق اسمها. */
export function nextKindLabel(na) {
  if (!na) return '';
  if (na.kind === 'np') return 'أولوية النهارده';
  if (na.kind === 'task') return 'مهمة مستعجلة';
  return `${na.flag ? '⚑ ' : ''}الجاية في ${na.pname || 'مشروعك'}`;
}

/**
 * صندوق الحاجة الجاية فوق كارت «دلوقتي»: اسمها، وأد إيه، وميعادها لو ليها، و[ابدأ] و[١٠ دقايق بس] و«خلصت».
 * «ابدأ» بتفتح النص ساعة اللي إنت فيها باسمها (اسم المشروع للخطوات، عشان الجزء يتجمع صح في الوقت).
 */
function nextBox(na, hAttr, hour, minute, ds) {
  if (!na) return '';
  const note = na.kind === 'step' || na.kind === 'min' ? na.pname || na.what : na.what;
  const ph = na.kind === 'np' ? decisionPhase(na.at, hour, minute, ds) : 'none';
  const at = fmtRemTime(na.at);
  const when = ph === 'now' ? 'ميعادها دلوقتي' : ph === 'before' ? `الساعة ${at}` : ph === 'after' ? `كانت ${at}، ولسه ماخلصتش` : '';
  const meta = [na.amt, when, inWhere(na.where)].filter(Boolean).join('، ');
  const ids = `data-k="${na.kind}" data-id="${esc(na.id || '')}" data-gid="${esc(na.gid || '')}"`;
  return `<div class="tn-next" role="group" aria-label="الحاجة الجاية">
      <small class="tn-nk">${esc(nextKindLabel(na))}</small>
      <p class="tn-nw"><bdi>${esc(na.what)}</bdi></p>
      ${meta ? `<span class="tn-nm">${esc(meta)}</span>` : ''}
      <div class="tn-nacts">
        <button class="tn-b pri" type="button" data-act="nastart" ${hAttr} data-v="${esc(note)}">ابدأ</button>
        <button class="tn-b sec" type="button" data-act="na10" ${hAttr} data-v="${esc(note)}" data-gid="${esc(na.kind === 'step' || na.kind === 'min' ? na.gid || '' : '')}">١٠ دقايق بس</button>
        <button class="tn-b txt" type="button" data-act="nadone" ${ids}>${ic(P.check)}${esc(nextDoneLabel(na))}</button>
      </div>
    </div>`;
}

function nowCard(s, hour, brush, catMap, ds, minute = 0, partName = '', na = null, fu = null, now = Date.now(), wake = null) {
  const entry = (s.day.hrs || {})[String(hour)];
  const half = minute >= 30 ? 1 : 0;
  const slots = hourSlots(entry);
  const part = slots[half];
  const cat = part.c ? catMap.get(part.c) : null;
  // الساعة الكاملة ملاحظتها في النص الأول، بس هي ملاحظة الساعة كلها فبتبان في النصين هنا.
  // ولو النص ساعة دي من غير ملاحظة بس بتكمّل جزء (زي «eCIR» من ساعة فاتت)، بيبان اسمه
  const note = (hourHalves(entry) ? part.t : entry?.t || '').trim() || (cat ? partName : '');
  const [, plabel] = periodsFor(ds)[periodIndex(hour, ds)];
  // «كمّل»: آخر حاجة اتسجلت قبل النص ده (في النص التاني بيبص على النص الأول قبل اللي قبله)
  let prevCat = null;
  if (!cat) {
    const first = half === 1 && slots[0].c && slots[0].c !== 'sleep' ? catMap.get(slots[0].c) : null;
    const prev = first ? null : lastCatBefore(s.day, hour, ds);
    prevCat = first || (prev ? catMap.get(prev.c) : null);
  }
  const brushCat = brush !== 'clear' ? catMap.get(brush) : null;
  const goCat = prevCat || brushCat;
  const hAttr = `data-h="${hour}" data-half="${half}"`;

  // متسجلة: بنعرض المجال. فاضية: مفيش صندوق فاضي، الجملة اللي تحت العنوان بتقول "لسه".
  const what = cat ? tnWhat(cat, note) : '';
  // زرار أساسي واحد: «كمّل/سجّل [المجال]»، ولو مفيش مجال نقترحه يبقى «اختار المجال» هو الأساسي.
  // ولو ميعاد أولوية النهارده جه: «ابدأ [الأولوية]» هو الأساسي، والباقي نص صغير تحته.
  let acts;
  if (cat) {
    acts = `<button class="tn-b txt" type="button" data-act="hedit" ${hAttr}>${ic(P.edit)}غيّر</button>`;
  } else if (goCat) {
    acts = `<button class="tn-b pri" type="button" data-act="hnow" ${hAttr} data-c="${esc(goCat.id)}"><i class="tn-dot ${catCls(goCat)}"></i>${prevCat ? 'كمّل' : 'سجّل'} ${esc(goCat.name)}</button>
         <button class="tn-b txt" type="button" data-act="hedit" ${hAttr}>اختار مجال تاني</button>`;
  } else acts = `<button class="tn-b pri" type="button" data-act="hedit" ${hAttr}>اختار المجال</button>`;
  const sub = cat ? plabel : `${plabel}، ولسه ماسجّلتهاش`;

  return `<section class="panel tnow${na ? ' np' : ''}" aria-label="دلوقتي">
      ${wake ? `<p class="tn-wake ${wake.state}">${esc(wake.text)}</p>` : ''}
      ${nextBox(na, hAttr, hour, minute, ds)}
      <div class="tn-h"><b>الساعة ${fmtHalfHour(hour, half)}</b><span class="live">دلوقتي</span></div>
      <p class="tn-sub">${sub}</p>
      ${what}
      <div class="tn-acts">${acts}</div>
      ${followUp(fu, now)}
    </section>`;
}

/**
 * «طاقتك على مدار اليوم»: عمود لكل فترة طوله على قد طاقتك فيها (١–٥)، والفترة اللي إنت فيها متعلّمة.
 * دوس على عمود تقيّمه في مكانه. ودي المكان الوحيد للطاقة.
 * ليه وطيت، والتشتيت، واللي بيضايقك في «حالتي».
 * nowIdx: رقم الفترة اللي إنت فيها (النهارده بس)، و-١ لأي يوم تاني.
 */
function energyCard(s, ui, pers, nowIdx) {
  const d = s.day;
  const pick = pers.find(([k]) => k === ui.enPick);
  const cols = pers.map(([k, l], i) => {
    const v = +d[`${k}e`] || 0;
    const isPick = pick?.[0] === k;
    return `<button class="en-col${i === nowIdx ? ' now' : ''}${isPick ? ' picking' : ''}${v ? '' : ' none'}" type="button" data-act="enpick" data-p="${k}" aria-expanded="${isPick}" aria-label="طاقة ${l}: ${v ? `${fmtNum(v)} من ٥` : 'مش متسجلة'}${i === nowIdx ? '، دلوقتي' : ''}">
        <span class="en-v">${v ? fmtNum(v) : '—'}</span>
        <span class="en-bar" aria-hidden="true"><i style="height:${v * 20}%"></i></span>
        <span class="en-l">${l}</span>
      </button>`;
  }).join('');
  const picker = pick ? `<div class="en-pick">
      <span class="en-pl">طاقة <b>${pick[1]}</b></span>
      <div class="pseg amb" data-rate="${pick[0]}e" role="group" aria-label="طاقة ${pick[1]}">
        ${[1, 2, 3, 4, 5].map((n) => `<button class="ps" type="button" data-v="${n}" aria-label="${n} من ٥">${fmtNum(n)}</button>`).join('')}
      </div>
      <div class="ends"><span>واطية</span><span>عالية</span></div>
    </div>` : '';
  return `<section class="panel en-day" aria-label="طاقتك على مدار اليوم">
      <div class="en-h"><b>طاقتك على مدار اليوم</b>
        <button class="v-go" type="button" data-act="sheet" data-sheet="energy">حالتي${ic(P.chev)}</button>
      </div>
      <div class="en-cols" role="group" aria-label="طاقة الفترات الأربعة">${cols}</div>
      ${picker}
    </section>`;
}

/** شريط ساعات الفترة وهي مقفولة: خانة لكل ساعة بلون مجالها، والساعة المقسومة خانتين صغيرين. */
function periodStrip(list, hrs, catMap) {
  const cls = (c) => {
    const cat = c ? catMap.get(c) : null;
    return cat ? ` class="${catCls(cat)}"` : '';
  };
  return `<span class="tper-strip" aria-hidden="true">${list.map((h) => {
    const halves = hourHalves(hrs[String(h)]);
    if (halves) return `<i class="sp">${halves.map((p) => `<b${cls(p.c)}></b>`).join('')}</i>`;
    return `<i${cls(hrs[String(h)]?.c)}></i>`;
  }).join('')}</span>`;
}

/** شريط توزيع الـ ٢٤ ساعة (مشترك بين تاب اليوم وتاب الوقت). */
export function timeStackBar(tb) {
  if (!tb.total) return '<div class="tstack" aria-hidden="true"></div>';
  return `<div class="tstack" aria-hidden="true">${tb.rows
    .map((r) => `<i class="tc-${r.color || r.id}" style="width:${(r.hours / 24) * 100}%"></i>`).join('')}</div>`;
}

export function renderTime(s, ui, ctx = {}) {
  const cfg = s.settings;
  const ds = cfg.dayStart || 4;
  const pers = periodsFor(ds);
  const perHours = periodHoursFor(ds);
  const cats = sortTimeCats(activeTimeCats(cfg), ctx.tusage || {}); // الأكتر استخدام الأول
  const catMap = allTimeCatMap(cfg);

  const isToday = s.cur === s.today;
  const hour = ctx.hour ?? new Date().getHours();
  const minute = ctx.minute ?? new Date().getMinutes();
  const order = dayHoursFor(ds);
  const hrs = s.day.hrs || {};
  const tb = timeByCat(s.day, cfg);
  const brush = (ui.tbrush === 'clear' || catMap.has(ui.tbrush)) ? ui.tbrush : (cats[0]?.id || 'work');
  const activeCat = catMap.get(brush);

  const brushBar = `<section class="panel tbrush" aria-label="اختيار مجال الوقت">
      <div class="tb-top">
        <b class="tb-l">سجّل كذا ساعة مرة واحدة</b>
        <span class="tb-hint">كل سطر نص ساعة: دوس عليه تلوّنه بالمجال، وعلى رقمه تكتب تفاصيله</span>
      </div>
      <div class="tb-chips" role="group" aria-label="مجالات الوقت" data-keep-scroll="tbchips">
        ${cats.map((c) => `<button class="bchip tc-${c.color || c.id}" type="button" data-act="tbrush" data-c="${esc(c.id)}" aria-pressed="${brush === c.id}">
          <span class="bic">${ico(c.icon)}</span><span>${esc(c.name)}</span></button>`).join('')}
        <button class="bchip clear" type="button" data-act="tbrush" data-c="clear" aria-pressed="${brush === 'clear'}">${ic(P.eraser)}<span>مسح</span></button>
      </div>
      <div class="tb-prog">
        ${timeStackBar(tb)}
        <span class="tb-cnt">${loggedNum(tb.total)} من ٢٤ ساعة</span>
      </div>
    </section>`;

  // البلوكات على اليوم كله مرة واحدة، عشان الجزء اللي بيكمّل من فترة للي بعدها يفضل باسمه
  const allSlots = daySlots(s.day, ds);
  const blocks = slotBlocks(allSlots);
  const curHalf = minute >= 30 ? 1 : 0;
  const nowIdx = allSlots.findIndex((x) => x.h === hour && x.half === curHalf);
  const nowPart = nowIdx >= 0 ? blocks[nowIdx].name : '';

  const opened = ui.topen?.[s.cur] || {};
  const periodsHtml = pers.map(([k, label, range], i) => {
    const ph = periodPhase(i, s.cur, s.today, hour, ds);
    const list = perHours[i];
    const doneCount = list.filter((h) => hourDone(hrs[String(h)])).length;
    const fold = periodFold(ph, doneCount, list.length);
    const open = opened[k] ?? fold.open;
    const oldTxt = (s.day[`${k}t`] || '').trim();
    const shortRange = range.replace(/^من /, '');
    const n = list.length;
    // حالة الفترة («متسجلة كلها»، «٣ فاضية من ٧»…) مابقتش بتتكتب على الشاشة (2026-12-08، طلب مصطفى):
    // شريط الألوان تحت العنوان بيقولها من غير كلام. فضلت لقارئ الشاشة بس (class="sr").
    // الفاصل "،" مش "·": الصفر العربي "٠" شكله نقطة، فالنقطة جنب رقم بتتقري صفر
    // "لسه" بدل "٠": الصفر العربي شكله نقطة
    const statusTxt = {
      now: doneCount ? `${fmtNum(doneCount)} من ${fmtNum(n)}` : `لسه من ${fmtNum(n)}`,
      full: 'متسجلة كلها',
      gaps: `${fmtNum(n - doneCount)} فاضية من ${fmtNum(n)}`,
      empty: 'فاضية خالص',
      future: 'لسه',
    }[fold.kind];
    const en = +s.day[`${k}e`] || 0;
    const stTxt = ph === 'now' ? `دلوقتي، ${statusTxt}` : en ? `${statusTxt}، طاقة ${fmtNum(en)}` : statusTxt;

    const head = `<button class="tper-h" type="button" data-act="tptog" data-p="${k}" aria-expanded="${open}">
        <span class="tper-r1">
          <b>${label}</b>
          <small>${shortRange}</small>
          <span class="sr">، ${stTxt}</span>
          <span class="tper-chev">${ic(P.chev)}</span>
        </span>
        ${!open && list.some((h) => hourParts(hrs[String(h)]).some((p) => p.c)) ? periodStrip(list, hrs, catMap) : ''}
      </button>`;
    const cls = `panel tper ${fold.kind}${open ? ' open' : ''}`;
    if (!open) return `<section class="${cls}" aria-label="${label}">${head}</section>`;

    // ورقة مسطّرة: كل نص ساعة سطر، والفاضي سطر من غير كلام. السطور المتسجلة ورا بعض بنفس المجال
    // بتبان بلوك واحد (المجال واسمه ومدته في أوله بس)، والملاحظة الجديدة بتبدأ بلوك جديد:
    // شغل «ورقة اليوم» وبعده شغل «eCIR» بلوكين. وكل سطر لسه زرار لوحده عشان تقدر تلوّنه بلمسة.
    const off = perHours.slice(0, i).reduce((a, l) => a + l.length * 2, 0);
    const slots = allSlots.slice(off, off + list.length * 2);
    const blk = (j) => (j >= 0 && j < slots.length ? blocks[off + j].id : -1);
    const rows = slots.map((sl, j) => {
      const { h, half } = sl;
      const cat = sl.c ? catMap.get(sl.c) : null;
      const note = sl.t;
      // اسم الجزء: ملاحظة أول سطر في البلوك، حتى لو البلوك بدأ في الفترة اللي قبلها
      const name = cat ? blocks[off + j].name : '';
      const isNow = isToday && h === hour && half === curHalf;
      const later = isToday && (order.indexOf(h) > order.indexOf(hour) || (h === hour && half > curHalf));
      const first = cat && blk(j - 1) !== blk(j);
      const last = cat && blk(j + 1) !== blk(j);
      let run = 0;
      if (first) for (let k = j; blk(k) === blk(j); k += 1) run += 0.5;
      let slotInner = '';
      if (cat && first) {
        slotInner = `<span class="hr-ic">${ico(cat.icon)}</span><b class="hr-cat">${esc(cat.name)}</b>${name ? `<span class="hr-txt">${esc(name)}</span>` : ''}${run !== 1 ? `<span class="hr-dur">${fmtHours(run)}</span>` : ''}`;
      } else if (cat) {
        // الملاحظة هنا يا فاضية يا نفس اسم البلوك (ملاحظة تانية كانت هتبدأ بلوك جديد)، فمش بنكررها
        slotInner = note && partKey(note) !== partKey(name) ? `<span class="hr-txt">${esc(note)}</span>` : '';
      } else if (note) {
        slotInner = `<span class="hr-txt only">${esc(note)}</span><span class="hr-tag">اختار مجال</span>`;
      }
      const cls = cat
        ? `hr-slot filled tc-${cat.color || cat.id}${first ? ' first' : ''}${last ? ' last' : ''}`
        : note ? 'hr-slot untagged' : 'hr-slot';
      const labelWord = cat ? `${cat.name}${name ? `، ${name}` : ''}` : note || 'فاضية';
      const tapHint = activeCat ? `، دوس تسجّلها ${activeCat.name}` : '';
      // السطر التاني: رقمه "٧:٣٠" من غير ص/م عشان يبان علامة جوه الساعة، والكلام المقري كامل
      const at = `من ${fmtHalfHour(h, half)}`;
      const tLabel = half ? fmt12(`${h}:30`) : fmtHour(h);
      const hAttr = `data-h="${h}" data-half="${half}"`;
      // خط «دلوقتي»: مكانه جوه النص ساعة (من ٣٠ دقيقة)
      const m = (minute - half * 30) / 30;
      return `<div class="hr-row h${half + 1}${isNow ? ' now' : ''}${later && !cat && !note ? ' later' : ''}">
          <button class="hr-t" type="button" data-act="hedit" ${hAttr} aria-label="تفاصيل ${at}"><span>${tLabel}</span></button>
          <button class="${cls}" type="button" data-act="hset" ${hAttr} aria-label="${at}: ${esc(labelWord)}${cat ? '' : esc(tapHint)}">${slotInner}</button>
          ${isNow ? `<span class="hr-nowl" style="--m:${m.toFixed(2)}" aria-hidden="true"></span>` : ''}
        </div>`;
    });

    // الفترة اللي إنت فيها بتبان لحد الساعة الجاية بس، والباقي سطر «الساعات الجاية» (المشتت بيشوف اللي جاي بس)
    const cut = isToday && ph === 'now' ? laterCut(slots, hour, order) : -1;
    let rowsHtml = rows.join('');
    if (cut >= 0) {
      const openL = !!ui.tlater?.[s.cur];
      const rest = slots.slice(cut);
      const nFilled = rest.filter((x) => x.c || x.t).length;
      const lastH = rest[rest.length - 1];
      const endAt = lastH.half ? fmtHour((lastH.h + 1) % 24) : fmtHalfHour(lastH.h, 1);
      const span = `من ${fmtHalfHour(rest[0].h, rest[0].half)} لـ ${endAt}`;
      const btn = `<button class="eod-more hr-later" type="button" data-act="tlater" aria-expanded="${openL}">
          <span>${openL ? 'اقفل الساعات الجاية' : 'الساعات الجاية'}<small>${span}${nFilled ? `، فيها ${fmtNum(nFilled)} متسجلة` : ''}</small></span>${ic(P.chev)}
        </button>`;
      rowsHtml = openL ? `${rowsHtml}${btn}` : `${rows.slice(0, cut).join('')}${btn}`;
    }

    return `<section class="${cls}" aria-label="${label}">
        ${head}
        ${oldTxt ? `<div class="tper-oldw"><button class="tper-old" type="button" data-act="sheet" data-sheet="${k}"><span>ملخص الفترة: ${esc(oldTxt)}</span>${ic(P.chev)}</button></div>` : ''}
        <div class="hr-list">${rowsHtml}</div>
      </section>`;
  }).join('');

  // الحاجة الجاية (nextAction في main.js): نفس اللي في «اليوم» و«حياتي»، وبتفضل لحد ما تخلص
  const na = isToday ? ctx.na || null : null;
  // الصحيان: في أول نص اليوم بس (الفترتين الأولانيين)، ولو مش متسجل مفيش حكم
  const wake = isToday && periodIndex(hour, ds) <= 1 ? wakeLine(s.day.wake, cfg.sleepWake) : null;
  const now = ctx.now ?? Date.now();
  const fu = isToday ? pendingFollowUp(s.day, now) : null;
  return `${isToday ? nowCard(s, hour, brush, catMap, ds, minute, nowPart, na, fu, now, wake) : ''}
    ${brushBar}${periodsHtml}
    ${energyCard(s, ui, pers, isToday ? periodIndex(hour, ds) : -1)}`;
}

/** اختيارات المدة بالأنصاص: نص ساعة، ساعة، ساعة ونص، ساعتين، ٣، ٤، ٦ ساعات. */
const SPAN_HALVES = [1, 2, 3, 4, 6, 8, 12];

/** شاشة تفاصيل نص ساعة: اختيار المجال + ملاحظة + المدة من السطر ده. */
export function hourSheet(h, hf, s, usage = {}) {
  const span = hf.span || 1;
  const cats = sortTimeCats(activeTimeCats(s.settings), usage); // نفس ترتيب الصف اللي فوق
  return {
    label: `الساعة ${fmtHalfHour(h, hf.half)}`,
    head: `<h2>الساعة ${fmtHalfHour(h, hf.half)}</h2>`,
    body: `<div>
        <span class="lbl">المجال</span>
        <div class="tb-chips" role="group" aria-label="اختيار المجال">
          ${cats.map((c) => `<button class="bchip tc-${c.color || c.id}" type="button" data-act="hcat" data-c="${esc(c.id)}" data-keep aria-pressed="${hf.c === c.id}">
            <span class="bic">${ico(c.icon)}</span><span>${esc(c.name)}</span></button>`).join('')}
        </div>
      </div>
      <form class="addform" data-act="hsave">
        <label class="f"><span class="lbl">عملت إيه في الوقت ده؟<small class="lbl-h">اختياري</small></span>
          <input class="fld" data-role="hnote" data-focus autocomplete="off" enterkeyhint="done" placeholder="مثلاً: شغل على ورقة اليوم، طريق الشغل…" value="${esc(hf.t || '')}">
        </label>
        <p class="note">الاسم الجديد بيبقى جزء لوحده على المدة اللي هتختارها بس، واللي بعدها بيفضل في جزءه. ولو غيّرت اسم أول سطر في جزء، الجزء كله بياخد الاسم الجديد.</p>
      </form>
      <div class="hnames" data-out="hnames"></div>
      <div>
        <span class="lbl">المدة من ${fmtHalfHour(h, hf.half)}</span>
        <div class="chs" role="group" aria-label="المدة">
          ${SPAN_HALVES.map((n) => `<button class="ch" type="button" data-act="hspan" data-n="${n}" data-keep aria-pressed="${span === n}">${fmtHours(n / 2)}</button>`).join('')}
        </div>
        <p class="note" data-out="hspaninfo" style="margin-top:8px"></p>
      </div>
      ${delLink('hclear', 'امسح الساعة دي')}`,
    foot: '<button class="b-pri" type="button" data-act="hsave">احفظ</button>',
  };
}

/** names: أسماء اتسجلت قبل كده في المجال المختار (الأحدث الأول)، تدوس عليها بدل ما تكتب، فالجزء يتجمع صح. */
export function updateHourSheet(sh, hf, s, names = []) {
  if (!sh || !hf) return;
  for (const b of sh.querySelectorAll('[data-act="hcat"]')) {
    b.setAttribute('aria-pressed', b.dataset.c === hf.c);
  }
  const box = sh.querySelector('[data-out="hnames"]');
  if (box) {
    const cat = allTimeCatMap(s?.settings).get(hf.c);
    const cur = partKey(sh.querySelector('[data-role="hnote"]')?.value ?? hf.t);
    box.innerHTML = names.length
      ? `<span class="lbl">سجّلت قبل كده${cat ? ` في «${esc(cat.name)}»` : ''}</span>
        <div class="chs" role="group" aria-label="أسماء سجّلتها قبل كده">${names.map((n) => {
          const on = partKey(n) === cur;
          return `<button class="ch${on ? ' on' : ''}" type="button" data-act="hname" data-v="${esc(n)}" data-keep aria-pressed="${on}">${esc(n)}</button>`;
        }).join('')}</div>`
      : '';
  }
  for (const b of sh.querySelectorAll('[data-act="hspan"]')) {
    const on = +b.dataset.n === hf.span;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  const info = sh.querySelector('[data-out="hspaninfo"]');
  if (info && !hf.c) {
    info.textContent = 'اختار المجال الأول، والمدة بتتسجّل بيه.';
  } else if (info) {
    // لو المدة عدّت آخر اليوم بتقف عنده، فالكلام بيقول المدة الحقيقية
    const list = halfSpan(hf.h, hf.half, hf.span, s?.settings?.dayStart);
    const [lh, lhalf] = list[list.length - 1] || [hf.h, hf.half];
    const end = lhalf ? fmtHour((lh + 1) % 24) : fmtHalfHour(lh, 1);
    info.innerHTML = `هيتسجّل من <b>${fmtHalfHour(hf.h, hf.half)}</b> لـ <b>${end}</b> (${fmtHours(Math.max(1, list.length) / 2)}).`;
  }
}
