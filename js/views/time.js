// views/time.js — تاب «الوقت»: الساعة دي فوق، وملخص اليوم مقارن بعادتك، والفترات ساعة بساعة
// (اللي خلص بيتقفل، واللي محتاج منك حاجة بيفضل باين).

import {
  periodsFor, periodHoursFor, activeTimeCats, allTimeCatMap, dayHoursFor,
  fmtHour, fmtNum, fmt12, hourSpan, fmtHours, timeByCat, periodPhase, periodIndex, sleepHourList,
  lastCatBefore, periodFold, sortTimeCats, hourHalves, hourParts, hourDone, fmtHalfHour, hourPartAt,
} from '../logic.js';
import { esc, ic, ico, P } from '../ui.js';

const catCls = (cat) => `tc-${cat.color || cat.id}`;

/** صندوق المجال في كارت «الساعة دي» (بيتعرض بس لو فيه مجال). */
function tnWhat(cat, note) {
  return `<div class="tn-what filled ${catCls(cat)}"><span class="hr-ic">${ico(cat.icon)}</span><b>${esc(cat.name)}</b>${note ? `<span class="hr-txt">${esc(note)}</span>` : ''}</div>`;
}

/** كارت «الساعة دي»: إنت بتعمل إيه دلوقتي، وتسجّله بلمسة، وطاقتك في الفترة دي. لو الساعة مقسومة نصين، بيشتغل على النص اللي إنت فيه. */
function nowCard(s, hour, brush, catMap, ds, minute = 0) {
  const hrs = s.day.hrs || {};
  const entry = hrs[String(hour)];
  const halves = hourHalves(entry);
  const half = halves ? (minute >= 30 ? 1 : 0) : null;
  const part = hourPartAt(entry, half);
  const cat = part.c ? catMap.get(part.c) : null;
  const [pk, plabel] = periodsFor(ds)[periodIndex(hour, ds)];
  // «كمّل»: في النص التاني بيكمّل النص الأول، وغير كده آخر حاجة اتسجلت قبل الساعة دي
  let prevCat = null;
  if (!cat) {
    const first = half === 1 && halves[0].c && halves[0].c !== 'sleep' ? catMap.get(halves[0].c) : null;
    const prev = first ? null : lastCatBefore(s.day, hour, ds);
    prevCat = first || (prev ? catMap.get(prev.c) : null);
  }
  const brushCat = brush !== 'clear' ? catMap.get(brush) : null;
  const goCat = prevCat || brushCat;
  const hAttr = `data-h="${hour}"${half != null ? ` data-half="${half}"` : ''}`;

  // متسجلة: بنعرض المجال. فاضية: مفيش صندوق فاضي، الجملة اللي تحت العنوان بتقول "لسه".
  // والساعة المقسومة: النصين تحت بعض بوقتهم، والنص اللي إنت فيه منوّر.
  const what = halves
    ? `<div class="tn-halves">${halves.map((p, i) => {
      const c = p.c ? catMap.get(p.c) : null;
      return `<div class="tn-half${i === half ? ' cur' : ''}"><span class="tn-hm">${fmtHalfHour(hour, i)}</span>${c ? tnWhat(c, p.t.trim()) : '<span class="tn-empty">لسه</span>'}</div>`;
    }).join('')}</div>`
    : cat ? tnWhat(cat, part.t.trim()) : '';
  // زرار أساسي واحد: «كمّل/سجّل [المجال]»، ولو مفيش مجال نقترحه يبقى «اختار المجال» هو الأساسي.
  const acts = cat
    ? `<button class="tn-b txt" type="button" data-act="hedit" ${hAttr}>${ic(P.edit)}غيّر</button>`
    : goCat
      ? `<button class="tn-b pri" type="button" data-act="hnow" ${hAttr} data-c="${esc(goCat.id)}"><i class="tn-dot ${catCls(goCat)}"></i>${prevCat ? 'كمّل' : 'سجّل'} ${esc(goCat.name)}</button>
         <button class="tn-b txt" type="button" data-act="hedit" ${hAttr}>اختار مجال تاني</button>`
      : `<button class="tn-b pri" type="button" data-act="hedit" ${hAttr}>اختار المجال</button>`;
  const sub = cat ? plabel : `${plabel}، ولسه ماسجّلت${halves ? 'ش النص ده' : 'هاش'}`;

  return `<section class="panel tnow" aria-label="الساعة دي">
      <div class="tn-h"><b>الساعة ${fmtHour(hour)}</b><span class="live">دلوقتي</span></div>
      <p class="tn-sub">${sub}</p>
      ${what}
      <div class="tn-acts">${acts}</div>
      <div class="tn-en">
        <span>طاقتك</span>
        <div class="pseg amb" data-rate="${pk}e" role="group" aria-label="طاقة ${plabel}">
          ${[1, 2, 3, 4, 5].map((n) => `<button class="ps" type="button" data-v="${n}" aria-label="${n} من ٥">${fmtNum(n)}</button>`).join('')}
        </div>
      </div>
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

/** خانات الفترة: كل ساعة خانة، والساعة المقسومة خانتين (نص ساعة لكل واحدة، w = 0.5). */
function periodSlots(list, hrs) {
  return list.flatMap((h) => {
    const entry = hrs[String(h)];
    const halves = hourHalves(entry);
    if (halves) return halves.map((p, i) => ({ h, half: i, c: p.c, t: p.t.trim(), w: 0.5 }));
    return [{ h, half: null, c: entry?.c || '', t: (entry?.t || '').trim(), w: 1 }];
  });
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
  const sleepHours = sleepHourList(s.day.sleep, s.day.wake);
  const sleepBtn = sleepHours.length
    ? `<button class="tfill" type="button" data-act="fillsleep">${ic(P.moon)}املا النوم من ${fmt12(s.day.sleep)} لـ ${fmt12(s.day.wake)}</button>`
    : `<button class="tfill" type="button" data-act="sheet" data-sheet="sleep">${ic(P.moon)}سجّل وقت النوم</button>`;

  const brushBar = `<section class="panel tbrush" aria-label="اختيار مجال الوقت">
      <div class="tb-top">
        <b class="tb-l">سجّل كذا ساعة مرة واحدة</b>
        <span class="tb-hint">دوس على الساعة تلوّنها بالمجال، وعلى رقمها تكتب تفاصيلها</span>
      </div>
      <div class="tb-chips" role="group" aria-label="مجالات الوقت" data-keep-scroll="tbchips">
        ${cats.map((c) => `<button class="bchip tc-${c.color || c.id}" type="button" data-act="tbrush" data-c="${esc(c.id)}" aria-pressed="${brush === c.id}">
          <span class="bic">${ico(c.icon)}</span><span>${esc(c.name)}</span></button>`).join('')}
        <button class="bchip clear" type="button" data-act="tbrush" data-c="clear" aria-pressed="${brush === 'clear'}">${ic(P.eraser)}<span>مسح</span></button>
      </div>
      ${sleepBtn}
      <div class="tb-prog">
        ${timeStackBar(tb)}
        <span class="tb-cnt">${!tb.total ? 'لسه' : tb.total === 0.5 ? 'نص' : fmtNum(tb.total)} من ٢٤ ساعة</span>
      </div>
    </section>`;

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
          <span class="tper-st${ph === 'now' ? ' now' : ''}">${stTxt}</span>
          <span class="tper-chev">${ic(P.chev)}</span>
        </span>
        ${!open && list.some((h) => hourParts(hrs[String(h)]).some((p) => p.c)) ? periodStrip(list, hrs, catMap) : ''}
      </button>`;
    const cls = `panel tper ${fold.kind}${open ? ' open' : ''}`;
    if (!open) return `<section class="${cls}" aria-label="${label}">${head}</section>`;

    // ورقة مسطّرة: الساعة الفاضية سطر من غير كلام، والساعات المتسجلة ورا بعض بنفس المجال
    // بتبان بلوك واحد (الاسم والمدة في أوله بس). وكل ساعة لسه زرار لوحدها عشان تقدر تلوّنها.
    // الساعة المقسومة سطرين (نص ساعة لكل سطر)، والبلوك بيكمّل عادي بين الساعات والأنصاص.
    const slots = periodSlots(list, hrs);
    const catOf = (j) => (j >= 0 && j < slots.length ? slots[j].c : '');
    const nowMin = minute;
    const rows = slots.map((sl, j) => {
      const { h, half } = sl;
      const cat = sl.c ? catMap.get(sl.c) : null;
      const note = sl.t;
      const curHalf = nowMin >= 30 ? 1 : 0;
      const isNow = isToday && h === hour && (half == null || half === curHalf);
      const later = isToday && (order.indexOf(h) > order.indexOf(hour) || (h === hour && half === 1 && curHalf === 0));
      const first = cat && catOf(j - 1) !== sl.c;
      const last = cat && catOf(j + 1) !== sl.c;
      let run = 0;
      if (first) for (let k = j; catOf(k) === sl.c; k += 1) run += slots[k].w;
      let slotInner = '';
      if (cat && first) {
        slotInner = `<span class="hr-ic">${ico(cat.icon)}</span><b class="hr-cat">${esc(cat.name)}</b>${note ? `<span class="hr-txt">${esc(note)}</span>` : ''}${run !== 1 ? `<span class="hr-dur">${fmtHours(run)}</span>` : ''}`;
      } else if (cat) {
        slotInner = note ? `<span class="hr-txt">${esc(note)}</span>` : '';
      } else if (note) {
        slotInner = `<span class="hr-txt only">${esc(note)}</span><span class="hr-tag">اختار مجال</span>`;
      }
      const cls = cat
        ? `hr-slot filled tc-${cat.color || cat.id}${first ? ' first' : ''}${last ? ' last' : ''}`
        : note ? 'hr-slot untagged' : 'hr-slot';
      const labelWord = cat ? `${cat.name}${note ? `، ${note}` : ''}` : note || 'فاضية';
      const tapHint = activeCat ? `، دوس تسجّلها ${activeCat.name}` : '';
      // نص الساعة: رقمه "٧:٣٠" من غير ص/م عشان يبان علامة جوه الساعة، والكلام المقري كامل
      const at = half == null ? `الساعة ${fmtHour(h)}` : `النص اللي من ${fmtHalfHour(h, half)}`;
      const tLabel = half === 1 ? fmt12(`${h}:30`) : fmtHour(h);
      const hAttr = `data-h="${h}"${half != null ? ` data-half="${half}"` : ''}`;
      // خط «دلوقتي»: في الساعة الكاملة مكانه من ٦٠ دقيقة، وفي نص الساعة من ٣٠
      const m = half == null ? nowMin / 60 : (nowMin - half * 30) / 30;
      return `<div class="hr-row${half != null ? ` half h${half + 1}` : ''}${isNow ? ' now' : ''}${later && !cat && !note ? ' later' : ''}">
          <button class="hr-t" type="button" data-act="hedit" ${hAttr} aria-label="تفاصيل ${at}"><span>${tLabel}</span></button>
          <button class="${cls}" type="button" data-act="hset" ${hAttr} aria-label="${at}: ${esc(labelWord)}${cat ? '' : esc(tapHint)}">${slotInner}</button>
          ${isNow ? `<span class="hr-nowl" style="--m:${m.toFixed(2)}" aria-hidden="true"></span>` : ''}
        </div>`;
    }).join('');

    return `<section class="${cls}" aria-label="${label}">
        ${head}
        ${oldTxt ? `<div class="tper-oldw"><button class="tper-old" type="button" data-act="sheet" data-sheet="${k}"><span>ملخص الفترة: ${esc(oldTxt)}</span>${ic(P.chev)}</button></div>` : ''}
        <div class="hr-list">${rows}</div>
      </section>`;
  }).join('');

  return `${isToday ? nowCard(s, hour, brush, catMap, ds, minute) : ''}
    ${brushBar}${periodsHtml}
    <button class="lnk2 tmore" type="button" data-act="sheet" data-sheet="energy">طاقتك وتوترك على مدار اليوم${ic(P.chev)}</button>`;
}

/** شاشة تفاصيل ساعة واحدة: اختيار المجال + ملاحظة + المدة (أول نص، تاني نص، أو يمتد ١، ٢، ٣، ٤، ٦ ساعات). */
export function hourSheet(h, hf, s, usage = {}) {
  const span = hf.span || 1;
  const whole = hf.half == null;
  const cats = sortTimeCats(activeTimeCats(s.settings), usage); // نفس ترتيب الصف اللي فوق
  return {
    label: `الساعة ${fmtHour(h)}`,
    head: `<h2>الساعة ${fmtHour(h)}</h2>`,
    body: `<div>
        <span class="lbl">المجال</span>
        <div class="tb-chips" role="group" aria-label="اختيار المجال">
          ${cats.map((c) => `<button class="bchip tc-${c.color || c.id}" type="button" data-act="hcat" data-c="${esc(c.id)}" data-keep aria-pressed="${hf.c === c.id}">
            <span class="bic">${ico(c.icon)}</span><span>${esc(c.name)}</span></button>`).join('')}
        </div>
      </div>
      <form class="addform" data-act="hsave">
        <label class="f"><span class="lbl" data-out="hnotelbl">${whole ? 'عملت إيه في الساعة دي؟' : 'عملت إيه في النص ساعة دي؟'} (اختياري)</span>
          <input class="fld" data-role="hnote" data-focus autocomplete="off" enterkeyhint="done" placeholder="مثلاً: شغل على ورقة اليوم، طريق الشغل…" value="${esc(hf.t || '')}">
        </label>
      </form>
      <div>
        <span class="lbl">المدة (نص ساعة، ولا يمتد كام ساعة؟)</span>
        <div class="chs" role="group" aria-label="المدة">
          ${[0, 1].map((n) => `<button class="ch" type="button" data-act="hhalf" data-n="${n}" data-keep aria-pressed="${hf.half === n}">${n ? 'تاني نص' : 'أول نص'}</button>`).join('')}
          ${[1, 2, 3, 4, 6].map((n) => `<button class="ch" type="button" data-act="hspan" data-n="${n}" data-keep aria-pressed="${whole && span === n}">${n === 1 ? 'ساعة' : fmtNum(n)}</button>`).join('')}
        </div>
        <p class="note" data-out="hspaninfo" style="margin-top:8px"></p>
      </div>`,
    foot: `<div class="foot2">
        <button class="b-sec" type="button" data-act="hclear">امسح</button>
        <button class="b-pri" type="button" data-act="hsave">احفظ</button>
      </div>`,
  };
}

export function updateHourSheet(sh, hf, s) {
  if (!sh || !hf) return;
  for (const b of sh.querySelectorAll('[data-act="hcat"]')) {
    b.setAttribute('aria-pressed', b.dataset.c === hf.c);
  }
  const whole = hf.half == null;
  for (const b of sh.querySelectorAll('[data-act="hspan"]')) {
    const on = whole && +b.dataset.n === hf.span;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  for (const b of sh.querySelectorAll('[data-act="hhalf"]')) {
    const on = hf.half === +b.dataset.n;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  const lbl = sh.querySelector('[data-out="hnotelbl"]');
  if (lbl) lbl.textContent = `${whole ? 'عملت إيه في الساعة دي؟' : 'عملت إيه في النص ساعة دي؟'} (اختياري)`;
  const info = sh.querySelector('[data-out="hspaninfo"]');
  if (info) {
    if (!whole) {
      const end = hf.half ? fmtHour((hf.h + 1) % 24) : fmtHalfHour(hf.h, 1);
      info.innerHTML = `هيتسجّل من <b>${fmtHalfHour(hf.h, hf.half)}</b> لـ <b>${end}</b> (نص ساعة)، والنص ${hf.half ? 'الأول' : 'التاني'} يفضل زي ما هو.`;
      return;
    }
    const list = hourSpan(hf.h, hf.span, s?.settings?.dayStart);
    const endH = (list[list.length - 1] + 1) % 24;
    const wasSplit = !!hourHalves(s?.day?.hrs?.[String(hf.h)]);
    info.innerHTML = list.length > 1
      ? `هيتسجّل من <b>${fmtHour(list[0])}</b> لـ <b>${fmtHour(endH)}</b> (${fmtHours(list.length)}).`
      : `الساعة <b>${fmtHour(hf.h)}</b> بس${wasSplit ? '، وهترجع ساعة واحدة بدل النصين' : ''}.`;
  }
}
