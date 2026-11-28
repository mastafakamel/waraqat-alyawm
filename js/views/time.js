// views/time.js — تاب «الوقت»: الساعة دي فوق، وملخص اليوم مقارن بعادتك، والفترات ساعة بساعة
// (اللي خلص بيتقفل، واللي محتاج منك حاجة بيفضل باين).

import {
  periodsFor, periodHoursFor, activeTimeCats, allTimeCatMap, dayHoursFor,
  fmtHour, fmtNum, fmt12, hourSpan, fmtHours, timeByCat, periodPhase, periodIndex, sleepHourList,
  lastCatBefore, periodFold, sortTimeCats,
} from '../logic.js';
import { esc, ic, ico, P } from '../ui.js';

const catCls = (cat) => `tc-${cat.color || cat.id}`;

/** كارت «الساعة دي»: إنت بتعمل إيه دلوقتي، وتسجّله بلمسة، وطاقتك في الفترة دي. */
function nowCard(s, hour, brush, catMap, ds) {
  const hrs = s.day.hrs || {};
  const entry = hrs[String(hour)];
  const cat = entry?.c ? catMap.get(entry.c) : null;
  const note = (entry?.t || '').trim();
  const [pk, plabel] = periodsFor(ds)[periodIndex(hour, ds)];
  const prev = cat ? null : lastCatBefore(s.day, hour, ds);
  const prevCat = prev ? catMap.get(prev.c) : null;
  const brushCat = brush !== 'clear' ? catMap.get(brush) : null;
  const goCat = prevCat || brushCat;

  // متسجلة: بنعرض المجال. فاضية: مفيش صندوق فاضي، الجملة اللي تحت العنوان بتقول "لسه".
  const what = cat
    ? `<div class="tn-what filled ${catCls(cat)}"><span class="hr-ic">${ico(cat.icon)}</span><b>${esc(cat.name)}</b>${note ? `<span class="hr-txt">${esc(note)}</span>` : ''}</div>`
    : '';
  // زرار أساسي واحد: «كمّل/سجّل [المجال]»، ولو مفيش مجال نقترحه يبقى «اختار المجال» هو الأساسي.
  const acts = cat
    ? `<button class="tn-b txt" type="button" data-act="hedit" data-h="${hour}">${ic(P.edit)}غيّر</button>`
    : goCat
      ? `<button class="tn-b pri" type="button" data-act="hnow" data-h="${hour}" data-c="${esc(goCat.id)}"><i class="tn-dot ${catCls(goCat)}"></i>${prevCat ? 'كمّل' : 'سجّل'} ${esc(goCat.name)}</button>
         <button class="tn-b txt" type="button" data-act="hedit" data-h="${hour}">اختار مجال تاني</button>`
      : `<button class="tn-b pri" type="button" data-act="hedit" data-h="${hour}">اختار المجال</button>`;

  return `<section class="panel tnow" aria-label="الساعة دي">
      <div class="tn-h"><b>الساعة ${fmtHour(hour)}</b><span class="live">دلوقتي</span></div>
      <p class="tn-sub">${cat ? plabel : `${plabel}، ولسه ماسجّلتهاش`}</p>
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

/** شريط ساعات الفترة وهي مقفولة: خانة لكل ساعة بلون مجالها. */
function periodStrip(list, hrs, catMap) {
  return `<span class="tper-strip" aria-hidden="true">${list.map((h) => {
    const c = hrs[String(h)]?.c;
    const cat = c ? catMap.get(c) : null;
    return `<i${cat ? ` class="${catCls(cat)}"` : ''}></i>`;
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
        <span class="tb-cnt">${tb.total ? fmtNum(tb.total) : 'لسه'} من ٢٤ ساعة</span>
      </div>
    </section>`;

  const opened = ui.topen?.[s.cur] || {};
  const periodsHtml = pers.map(([k, label, range], i) => {
    const ph = periodPhase(i, s.cur, s.today, hour, ds);
    const list = perHours[i];
    const doneCount = list.filter((h) => hrs[String(h)]?.c).length;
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
        ${!open && doneCount ? periodStrip(list, hrs, catMap) : ''}
      </button>`;
    const cls = `panel tper ${fold.kind}${open ? ' open' : ''}`;
    if (!open) return `<section class="${cls}" aria-label="${label}">${head}</section>`;

    // ورقة مسطّرة: الساعة الفاضية سطر من غير كلام، والساعات المتسجلة ورا بعض بنفس المجال
    // بتبان بلوك واحد (الاسم والمدة في أوله بس). وكل ساعة لسه زرار لوحدها عشان تقدر تلوّنها.
    const catOf = (j) => (j >= 0 && j < list.length ? hrs[String(list[j])]?.c || '' : '');
    const nowMin = new Date().getMinutes();
    const rows = list.map((h, j) => {
      const entry = hrs[String(h)];
      const cat = entry?.c ? catMap.get(entry.c) : null;
      const isNow = isToday && h === hour;
      const later = isToday && order.indexOf(h) > order.indexOf(hour);
      const note = (entry?.t || '').trim();
      const first = cat && catOf(j - 1) !== entry.c;
      const last = cat && catOf(j + 1) !== entry.c;
      let run = 0;
      if (first) while (catOf(j + run) === entry.c) run++;
      let slotInner = '';
      if (cat && first) {
        slotInner = `<span class="hr-ic">${ico(cat.icon)}</span><b class="hr-cat">${esc(cat.name)}</b>${note ? `<span class="hr-txt">${esc(note)}</span>` : ''}${run > 1 ? `<span class="hr-dur">${fmtHours(run)}</span>` : ''}`;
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
      return `<div class="hr-row${isNow ? ' now' : ''}${later && !cat && !note ? ' later' : ''}">
          <button class="hr-t" type="button" data-act="hedit" data-h="${h}" aria-label="تفاصيل الساعة ${fmtHour(h)}"><span>${fmtHour(h)}</span></button>
          <button class="${cls}" type="button" data-act="hset" data-h="${h}" aria-label="الساعة ${fmtHour(h)}: ${esc(labelWord)}${cat ? '' : esc(tapHint)}">${slotInner}</button>
          ${isNow ? `<span class="hr-nowl" style="--m:${(nowMin / 60).toFixed(2)}" aria-hidden="true"></span>` : ''}
        </div>`;
    }).join('');

    return `<section class="${cls}" aria-label="${label}">
        ${head}
        ${oldTxt ? `<div class="tper-oldw"><button class="tper-old" type="button" data-act="sheet" data-sheet="${k}"><span>ملخص الفترة: ${esc(oldTxt)}</span>${ic(P.chev)}</button></div>` : ''}
        <div class="hr-list">${rows}</div>
      </section>`;
  }).join('');

  return `${isToday ? nowCard(s, hour, brush, catMap, ds) : ''}
    ${brushBar}${periodsHtml}
    <button class="lnk2 tmore" type="button" data-act="sheet" data-sheet="energy">طاقتك وتوترك على مدار اليوم${ic(P.chev)}</button>`;
}

/** شاشة تفاصيل ساعة واحدة: اختيار المجال + ملاحظة + يمتد كام ساعة (١، ٢، ٣، ٤، ٦). */
export function hourSheet(h, hf, s, usage = {}) {
  const span = hf.span || 1;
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
        <label class="f"><span class="lbl">عملت إيه في الساعة دي؟ (اختياري)</span>
          <input class="fld" data-role="hnote" data-focus autocomplete="off" enterkeyhint="done" placeholder="مثلاً: شغل على ورقة اليوم، طريق الشغل…" value="${esc(hf.t || '')}">
        </label>
      </form>
      <div>
        <span class="lbl">المدة (يمتد كام ساعة؟)</span>
        <div class="chs" role="group" aria-label="المدة بالساعات">
          ${[1, 2, 3, 4, 6].map((n) => `<button class="ch" type="button" data-act="hspan" data-n="${n}" data-keep aria-pressed="${span === n}">${n === 1 ? 'ساعة' : fmtNum(n)}</button>`).join('')}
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
  for (const b of sh.querySelectorAll('[data-act="hspan"]')) {
    const on = +b.dataset.n === hf.span;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  const info = sh.querySelector('[data-out="hspaninfo"]');
  if (info) {
    const list = hourSpan(hf.h, hf.span, s?.settings?.dayStart);
    const endH = (list[list.length - 1] + 1) % 24;
    info.innerHTML = list.length > 1
      ? `هيتسجّل من <b>${fmtHour(list[0])}</b> لـ <b>${fmtHour(endH)}</b> (${fmtHours(list.length)}).`
      : `الساعة <b>${fmtHour(hf.h)}</b> بس.`;
  }
}
