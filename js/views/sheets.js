// views/sheets.js — الشاشات اللي بتطلع من تحت، وأسئلة "سؤال بسؤال"، وشاشات التعديل (مصروف، مهمة، فكرة).

import {
  SLEEP_QUAL, POST_REASONS, TASK_CATS,
  STAR_ITEMS, periodsFor, activeHabitGroups, timeByCat, incomeTotal,
  fmtNum, fmtMoney, sleepMinutes, sleepTotal, fmtHM, fmt12, expTotal, fmtHours, addDays, durAr,
  suggestTimes, lastWith, readDuration, recentValues, mins, has, habitsUnlogged, allOrNothingWord, catParts,
  habitHasDetail, habitNumKey, shortDate, SPLIT_MIN, fmtRemTime, NP_WHEN,
} from '../logic.js';
import { delLink, esc, ic, P } from '../ui.js';
import { HINTS, salahRow, habitTile, habitTiles } from './today.js';
import { stateBody, playsEditor, momentFoot } from './state.js';
import { acChips } from './accounts.js';

// ---------- قطع صغيرة ----------
function input(k, { label, type = 'text', dt = 'txt', im = '', ph = '', cls = '', ekh = 'next', focus = false } = {}) {
  const field = `<input class="fld" data-k="${k}" data-type="${dt}" type="${type}"${im ? ` inputmode="${im}"` : ''}${ph ? ` placeholder="${ph}"` : ''} enterkeyhint="${ekh}"${focus ? ' data-focus' : ''} autocomplete="off"${label ? '' : ` aria-label="${ph}"`}>`;
  return label ? `<label class="f ${cls}"><span class="lbl">${label}</span>${field}</label>` : field;
}
const num = (k, label, ph = '') => input(k, { label, dt: 'num', im: 'decimal', ph });
function hours(k, label = 'ساعات', ekh = 'done') {
  return `<label class="hrs"><input class="fld" data-k="${k}" data-type="hrs" inputmode="decimal" enterkeyhint="${ekh}" autocomplete="off" aria-label="${label}"><span>ساعة</span></label>`;
}
function timeChips(k, label, ui, s, fallback) {
  const ts = suggestTimes(ui.hist, k, s.cur, fallback);
  const cur = s.day[k];
  const list = has(cur) && !ts.includes(cur) ? [...ts, cur] : ts;
  return `<div><span class="lbl">${label}</span><div class="chs">${list.map((t) => chip(k, t, fmt12(t))).join('')}</div>
    <label class="f other"><span class="lbl">وقت تاني</span><input class="fld" data-k="${k}" data-type="time" type="time" aria-label="${label}: وقت تاني"></label></div>`;
}
export function rate(k, { big = false, label = '' } = {}) {
  return `<div class="rate${big ? ' big' : ''}" data-rate="${k}" role="group"${label ? ` aria-label="${label}"` : ''}>${[1, 2, 3, 4, 5]
    .map((i) => `<button type="button" data-v="${i}" aria-label="${i} من ٥">${fmtNum(i)}</button>`).join('')}</div>`;
}
export function chip(k, v, label = v, aria = '') {
  return `<button class="ch" type="button" data-set="${k}" data-v="${esc(v)}" aria-pressed="false"${aria ? ` aria-label="${esc(aria)}"` : ''}>${label}</button>`;
}
function seg(k, opts, cols = 2) {
  return `<div class="seg${cols}" data-seg="${k}" role="group">${opts.map(([v, l]) => `<button class="so" type="button" data-v="${esc(v)}">${l}</button>`).join('')}</div>`;
}
const head = (title) => `<h2>${title}</h2>`;
const done = '<button class="b-pri" type="button" data-close>تمام</button>';

// ---------- الشاشات ----------
/**
 * النوم بيتقري من «الوقت» بس (2026-12-08): من الساعات اللي متلوّنة نوم هناك (syncSleepFromTime)،
 * فهنا ملخصه وزرار يوديك تعدّله، و«صحيت إزاي؟» هي الحاجة الوحيدة اللي بتتسجل هنا.
 * نمت/صحيت والقيلولة بالإيد اتشالوا، عشان مايبقاش فيه نسختين للنوم ممكن يختلفوا.
 */
function sleepBody(s) {
  const cfg = s.settings;
  const d = s.day;
  const m = sleepMinutes(d.sleep, d.wake);
  const goal = `المطلوب من ${fmtNum(cfg.sleepTarget)} لـ ${fmtNum(cfg.sleepMax)} س`;
  const go = (t) => `<button class="b-sec full" type="button" data-act="timecat" data-c="sleep">${t}${ic(P.chev)}</button>`;
  let sum;
  if (m == null) {
    sum = `<p class="sl-t">لسه مفيش نوم متسجل</p>
      <p class="note">لوّن ساعات النوم في «الوقت»، والمدة هتتحسب لوحدها (${goal}).</p>
      ${go('سجّله في «الوقت»')}`;
  } else {
    // المجموع (الليل + النوم التاني) هو اللي بيتقارن بالحد، زي «اليوم» بالظبط
    const all = sleepTotal(d);
    const over = all - Math.round(cfg.sleepMax * 60);
    const dur = all > m
      ? `نوم الليل <b>${fmtHM(m)}</b> + نوم تاني <b>${fmtHM(all - m)}</b> = <b>${fmtHM(all)}</b>`
      : `المدة <b>${fmtHM(m)}</b>`;
    sum = `<p class="sl-t">نمت <b>${fmtRemTime(d.sleep)}</b> وصحيت <b>${fmtRemTime(d.wake)}</b></p>
      <p class="note${over > 0 ? ' err' : ''}">${dur} (${goal})${over > 0 ? `. ده أكتر من الحد ب${durAr(over)}.` : ''}</p>
      ${go('عدّل في «الوقت»')}`;
  }
  return `<div class="sl-sum">${sum}</div>
    <div><span class="lbl">صحيت إزاي؟<small class="lbl-h">جودة النوم</small></span>${seg('sleepq', SLEEP_QUAL, 3)}</div>`;
}

/** الشاشة: زي امبارح + Screen time + آخر استخدام + وقت بدون موبايل (من الجزء ٤). */
function screenBody(s, ui) {
  const y = lastWith(ui.hist, s.cur, ['screen']);
  const v = y ? readDuration(y.screen) || y.screen : '';
  return `${v ? `<div class="chs">${chip('screen', v, `زي امبارح ${fmtHM(mins(v))}`)}</div>` : ''}
    ${input('screen', { label: 'Screen time (ساعات ودقايق)', dt: 'dur', im: 'numeric', ph: 'مثلاً ٤٢٠ = ٤ ساعات و٢٠ دقيقة', ekh: 'done' })}
    <p class="note" data-out="durnote" aria-live="polite"></p>
    ${timeChips('lastuse', 'آخر استخدام للموبايل', ui, s, '23:30')}
    <div class="per">
      <span class="lbl">وقت بدون موبايل<small class="lbl-h">دقيقة</small></span>
      <div class="chs">${['30', '60', '90', '120'].map((m) => chip('relm', m, `${fmtNum(+m)}د`)).join('')}</div>
      ${num('relm', '', 'أو اكتب عدد الدقايق')}
    </div>`;
}

/**
 * «حالتي» (بدل «التوتر والأسباب»، 2026-12-08): اللحظة وأسبابها و«اللي باين» و«خطتك» في views/state.js،
 * والقهوة هنا: عددها ووقت آخر كوباية في صف واحد (بيتقارنوا بالنوم). الطاقة نفسها (١–٥) بالدواير في «الوقت» بس.
 * الوقت بيتكتب بالإيد بس (2026-12-08): الأوقات المقترحة اتشالت لأنها كانت صف كامل لرقم واحد.
 * التوتر والإرهاق و«رفع/وطّى» اتشالوا من هنا، والقديم منهم لسه بيظهر في قفلة «اليوم» وتقرير الذكاء الاصطناعي.
 */
function energyBody(s, ui) {
  const cafVal = +s.day.caf || 0;
  return `${stateBody(s, ui)}
    <div class="per">
      <div class="g-manrow caf-row"><span class="caf-l">قهوة وشاي<small>وآخر كوباية</small></span>
        <div class="g-manbtns">
          <button type="button" class="wk-nav" data-act="cafstep" data-d="-1" aria-label="نقص كوباية">−</button>
          <b data-out="cafval">${cafVal ? fmtNum(cafVal) : '—'}</b>
          <button type="button" class="wk-nav" data-act="cafstep" data-d="1" aria-label="زوّد كوباية">${ic(P.plus)}</button>
        </div>
        <input class="fld" data-k="cafl" data-type="time" type="time" aria-label="آخر كوباية قهوة أو شاي: الساعة كام">
      </div>
    </div>
    ${playsEditor(s, ui)}`;
}

/** ملخص فترة قديم (من قبل ما «الوقت» يبقى ساعة بساعة). طاقة الفترة بقت بالدواير في «الوقت». */
function periodBody(i, s) {
  const [k, , range] = periodsFor(s.settings.dayStart)[i];
  return `<p class="note" style="margin:0">${range}</p>
    ${input(`${k}t`, { label: 'ملخص الفترة (اختياري)', ph: 'مثلاً: شغل على الموقع', focus: true, ekh: 'done' })}`;
}

/**
 * تفاصيل عادة واحدة في شاشتها: التمرين (نوعه ووقته وأرقامه)، أو رقم العادة بوحدته (صفحات، دقايق…).
 * دي المكان الوحيد لتفاصيل العادة، واسم العادة في عنوان الشاشة.
 */
function habitDetailHtml(h, s, ui) {
  if (h.workout) {
    const recWk = recentValues(ui.hist, 'ext', s.cur, 4);
    const wkPresets = [...new Set([...recWk, 'مقاومة', 'كارديو', 'مشي'])].slice(0, 5);
    return `<div class="wk-box">
        <span class="lbl">نوع التمرين</span>
        <div class="chs">${wkPresets.map((t) => chip('ext', t, esc(t))).join('')}</div>
        ${input('ext', { ph: 'مثلاً: صدر وتراي، جري، مقاومة…' })}
        <span class="lbl">الوقت<small class="lbl-h">دقيقة</small></span>
        <div class="chs">${(h.chips || [15, 30, 45, 60]).map((n) => chip('exm', String(n), `${fmtNum(n)}د`, `وقت التمرين ${fmtNum(n)} دقيقة`)).join('')}</div>
        <div class="g2">
          ${num('exm', 'دقايق التمرين', 'مثلاً ٤٥')}
          ${input('exn', { label: 'أرقام التمرين', ph: 'مثلاً ٤×١٢ أو ٦٠ كجم' })}
        </div>
      </div>`;
  }
  const nk = habitNumKey(h);
  const u = h.numU || '';
  const chs = h.chips?.length
    ? `<div class="chs">${h.chips.map((n) => chip(nk, String(n), `${fmtNum(n)}${u === 'دقيقة' ? 'د' : u === 'صفحة' ? 'ص' : ''}`, `${h.n}: ${fmtNum(n)} ${u}`)).join('')}</div>`
    : '';
  const lbl = u ? `كام ${esc(u)}؟` : 'الرقم';
  return `<div class="hnum-blk">
      <span class="lbl">${lbl}</span>
      ${chs}
      ${num(nk, '', h.chips?.length ? 'أو اكتب الرقم' : u ? `كام ${esc(u)}؟` : 'الرقم')}
    </div>`;
}

/** شاشة عادة واحدة: بتتفتح لوحدها أول ما تدوس «تم» على عادة ليها تفاصيل، عشان تسجّل تفاصيلها بالمرة. */
function habitDetSheet(k, s, ui) {
  const h = activeHabitGroups(s.settings).flatMap((g) => g.items).find((x) => x.k === k);
  if (!h || !habitHasDetail(h)) return null;
  const ok = +s.day[k] === 2; // الدوسة الطويلة بتفتح الشاشة من غير ما تعلّم
  const what = h.workout ? 'نوع التمرين ووقته' : h.numU ? `كام ${esc(h.numU)}` : 'الرقم';
  return {
    label: h.n,
    head: head(ok ? `${esc(h.n)}: اتسجلت ✓` : esc(h.n)),
    body: `<p class="note" style="margin:0">سجّل ${what}${ok ? ' بالمرة، أو اقفل لو مش عايز. والعادة متسجلة «تم» في الحالتين.' : '. ولو عملتها، علّم عليها «تم» من «اليوم».'}</p>
      ${habitDetailHtml(h, s, ui)}`,
    foot: done,
  };
}

/** الشغل: إجازة + ربط بتاب الوقت + تصنيفات الشغل + ساعات + تركيز عميق. */
function workRow(i, s, recent) {
  return `<div class="per">
      <div class="wph"><b>تصنيف ${fmtNum(i)}</b></div>
      ${recent.length ? `<div class="chs">${recent.map((p) => chip(`w${i}p`, p, esc(p))).join('')}</div>` : ''}
      ${input(`w${i}p`, { ph: recent.length ? 'أو اكتب اسم تاني' : 'شغل على إيه؟' })}
      <div><span class="lbl">كام ساعة؟</span><div class="chs">${['1', '2', '3', '4', '5', '6'].map((h) => chip(`w${i}h`, h, fmtNum(h))).join('')}</div></div>
      <div class="wrow">${input(`w${i}o`, { ph: 'الناتج الملموس (لو حابب)', ekh: 'done' })}${hours(`w${i}h`)}</div></div>`;
}
function workBody(s, ui, { guide = false } = {}) {
  const cfg = s.settings;
  const recentHist = recentValues(ui.hist, ['w1p', 'w2p', 'w3p', 'w4p'], s.cur, 4);
  const recent = [...new Set([...(cfg.projects || []), ...recentHist])].slice(0, 6);
  const used = [1, 2, 3, 4].filter((i) => has(s.day[`w${i}p`]) || has(s.day[`w${i}h`]) || has(s.day[`w${i}o`]));
  const rows = Math.min(4, Math.max(1, used.length ? Math.max(...used) : 0, ui.workRows || 1));

  const timeWorkH = timeByCat(s.day, cfg).by.work || 0;
  // أجزاء الشغل من ملاحظات تاب الوقت: لو فيه أسماء، كل جزء بيتنقل لتصنيف لوحده
  const parts = catParts(s.day, 'work', cfg.dayStart);
  const named = parts.some((x) => x.name);
  const partsTxt = named
    ? `<span class="wk-parts">${parts.map((x) => `${esc(x.name || 'من غير اسم')} ${fmtHours(x.hours)}`).join('، ')}</span>`
    : '';
  const moveTxt = named && parts.length > 1
    ? `انقلهم ${parts.length > 4 ? 'لـ ٤ تصنيفات' : parts.length === 2 ? 'لتصنيفين' : `لـ ${fmtNum(parts.length)} تصنيفات`}`
    : 'انقلها لتصنيف ١';
  const timeBanner = timeWorkH > 0 ? `<div class="wk-link">
      <span>سجّلت في تاب «الوقت»: <b>${fmtHours(timeWorkH)}</b> شغل${partsTxt}</span>
      <button type="button" class="tfill" data-act="workfromtime" data-h="${timeWorkH}">${moveTxt}</button>
    </div>` : '';

  const offBtn = `<button class="ch wide${s.day.workOff ? ' on' : ''}" type="button" data-act="workoff" aria-pressed="${!!s.day.workOff}">
      <span>إجازة / مفيش شغل النهارده</span>
      <small>${s.day.workOff ? 'متعلمة ✓' : 'دوس لو إجازة'}</small>
    </button>`;

  const deepBlock = guide ? '' : `<div class="per">
      <span class="lbl">تركيز عميق متواصل<small class="lbl-h">المطلوب ${fmtNum(cfg.deepTarget)} س</small></span>
      <div class="chs">${['1', '2', '3', '4'].map((h) => chip('deep', h, `${fmtNum(+h)} س`)).join('')}</div>
      ${hours('deep', 'تركيز عميق')}
    </div>`;

  return `${offBtn}${timeBanner}
    ${[1, 2, 3, 4].slice(0, rows).map((i) => workRow(i, s, recent)).join('')}
    ${rows < 4 ? `<button class="lnk2" type="button" data-act="workmore"${guide ? ' data-guide' : ''}>+ تصنيف تاني</button>` : ''}
    ${deepBlock}`;
}

/** قرار وتأجيل: chips أسباب التأجيل + القرار. */
function postBody(s, ui) {
  const recent = recentValues(ui.hist, 'post', s.cur, 3, ['ولا حاجة']);
  return `<div><span class="lbl">أجّلت إيه؟</span><div class="chs">${chip('post', 'ولا حاجة')}${recent.map((p) => chip('post', p, esc(p))).join('')}</div></div>
    ${input('post', { ph: 'أو اكتب حاجة تانية', label: '' })}
    <div><span class="lbl">وليه؟<small class="lbl-h">اختار سبب أو اكتب</small></span>
      <div class="chs">${POST_REASONS.map((r) => chip('postw', r, esc(r))).join('')}</div>
    </div>
    ${input('postw', { ph: 'أو اكتب سبب تاني', label: '' })}
    ${num('unpl', 'مهام طلعت من غير تخطيط النهارده (عدد)')}
    <div class="per">
      ${input('dec', { label: 'قرار خدته النهارده (اختياري)', ekh: 'done' })}
      <div><span class="lbl">أخدت القرار إزاي؟</span>
        ${seg('decs', [['fast', 'بسرعة'], ['slow', 'بعد تفكير']])}
        <div style="height:8px"></div>
        ${seg('deci', [['full', 'معلومات كاملة'], ['part', 'ناقصة']])}
      </div>
    </div>`;
}

/** أهم حاجة حصلت، واتعلمت إيه. */
function topBody() {
  return `<label class="f"><span class="lbl">أهم حاجة حصلت النهارده</span>
    <textarea class="fld" data-k="top" data-focus rows="4" enterkeyhint="next" placeholder="جملة أو اتنين…" aria-label="أهم حاجة حصلت"></textarea>
  </label>
  ${input('learnt', { label: 'اتعلمت إيه النهارده؟', ph: 'فكرة أو معلومة جديدة…' })}`;
}

/**
 * سطر بكرة بإيدك: إيه (nextp، نفس المفتاح القديم)، وقد إيه، وهتبدأه إمتى. والساعة والمكان مقفولين لحد ما تحتاجهم.
 * «كامل» أو «كله» بيطلع تحته تنبيه (مش منع)، لأنه بيخلّي بكرة يا كله يا مفيش.
 */
function nextpBody(s, ui) {
  const where = s && ui ? recentValues(ui.hist, 'npWhere', s.cur, 3) : [];
  const more = has(s?.day.npAt) || has(s?.day.npWhere);
  return `<div class="per np-dec">
    ${input('nextp', { label: 'هتبدأ بإيه؟', ph: 'مثلاً: أحفظ صفحة ٤٨٠' })}
    <p class="note warn" data-out="npwarn" aria-live="polite" hidden></p>
    ${input('npAmt', { label: 'قد إيه؟', ph: 'صفحة واحدة، أو ١٠ دقايق', ekh: 'done' })}
    <div><span class="lbl">هتبدأ إمتى؟</span>
      <div class="chs">${Object.entries(NP_WHEN).map(([k, t]) => chip('npWhen', k, t)).join('')}</div></div>
    <details class="np-more"${more ? ' open' : ''}><summary>ساعة ومكان، لو محتاجهم</summary>
      <label class="f"><span class="lbl">الساعة كام؟</span><input class="fld" data-k="npAt" data-type="time" type="time" aria-label="سطر بكرة: الساعة كام"></label>
      <div><span class="lbl">فين؟</span>
        ${where.length ? `<div class="chs">${where.map((w) => chip('npWhere', w, esc(w))).join('')}</div>` : ''}
        ${input('npWhere', { ph: 'المكتب، البيت، المسجد…', label: '', ekh: 'done' })}
      </div>
    </details>
    <p class="note" style="margin:0">هتلاقيه أول ما تفتح الورقة الصبح.</p>
  </div>`;
}

// ---------- الفلوس ----------
export function expListHtml(day, { total = true } = {}) {
  const ex = day.exp || [];
  if (!ex.length) return '<p class="note" style="margin:0">لسه مفيش مصاريف في اليوم ده.</p>';
  return `<div class="explist">${ex.map((e, i) => `<div class="ex">
    <button class="ex-b" type="button" data-act="editexp" data-row="${esc(JSON.stringify(e))}" data-i="${i}" aria-label="عدّل ${fmtMoney(e.a)} جنيه">
      <span class="a">${fmtMoney(e.a)} ج</span><span class="w">${esc(e.w) || '—'}</span><span class="c">${esc(e.c)}</span>
    </button>
    <button class="del" type="button" data-act="delexp" data-row="${esc(JSON.stringify(e))}" data-i="${i}" aria-label="امسح ${fmtMoney(e.a)} جنيه">${ic(P.close)}</button></div>`).join('')}</div>
    ${total ? `<p class="note" style="margin:0">الإجمالي: <b>${fmtMoney(expTotal(day))} ج</b></p>` : ''}`;
}
/** التصنيفات: أكتر ٣ بتصرف فيهم + المختار (لو مش منهم) + «تاني» بيفتح الباقي. */
export function expCatsHtml(s, ui) {
  const expCats = s.settings.expCats || [];
  const used = (ui.mcatOrder || []).filter((c) => expCats.includes(c));
  const order = [...used, ...expCats.filter((c) => !used.includes(c))];
  let shown = ui.mcatAll ? order : order.slice(0, 3);
  if (!shown.includes(ui.cat) && expCats.includes(ui.cat)) shown = [...shown, ui.cat];
  const more = order.length > shown.length || ui.mcatAll
    ? `<button class="cat more" type="button" data-act="mcatall" data-keep aria-expanded="${!!ui.mcatAll}">${ui.mcatAll ? 'أقل' : 'تاني'}${ic(P.chev)}</button>` : '';
  return shown.map((c) => `<button class="cat${ui.cat === c ? ' on' : ''}" type="button" data-act="cat" data-c="${esc(c)}" data-keep aria-pressed="${ui.cat === c}">${esc(c)}</button>`).join('') + more;
}

/** سؤال «صرفت إيه النهارده؟» في القفلة: نفس فورم تاب «فلوس» بالظبط (المبلغ، وعلى إيه، والتصنيفات)، عشان تسجّل بطريقة واحدة. */
function moneyBody(ui, s) {
  return `<button class="ch wide${s.day.noSpend ? ' on' : ''}" type="button" data-act="nospend" aria-pressed="${!!s.day.noSpend}">
      <span>ماصرفتش حاجة النهارده</span>
      <small>${s.day.noSpend ? 'متعلمة ✓' : 'دوس لو مصرفتش ولا جنيه'}</small>
    </button>
    <form class="addform" data-act="addmoney">
      <label class="amt"><input class="fld amt-in" data-role="mamt" inputmode="decimal" placeholder="المبلغ" aria-label="المبلغ" autocomplete="off" enterkeyhint="next" data-focus value="${esc(ui.drafts?.mamt || '')}"><span>جنيه</span></label>
      <input class="fld amt-what" data-role="mdesc" placeholder="على إيه؟ (اختياري)" aria-label="على إيه" autocomplete="off" enterkeyhint="done" value="${esc(ui.drafts?.mdesc || '')}">
      <div class="cats" data-out="mcats" role="group" aria-label="التصنيف">${expCatsHtml(s, ui)}</div>
      <button class="b-pri" type="submit">سجّل المصروف</button>
    </form>
    <div data-out="explist"></div>`;
}

// ---------- شاشات التعديل السريع (مصروف / مهمة / فكرة) ----------
export function expEditSheet(item, idx, s) {
  const cats = s.settings.expCats || [];
  return {
    label: 'تعديل المصروف',
    head: '<h2>تعديل المصروف</h2>',
    body: `<form class="addform" data-act="saveexp" data-i="${idx}">
        <div class="g2m">
          <input class="fld" data-role="eeamt" inputmode="decimal" autocomplete="off" value="${esc(item.a)}" placeholder="المبلغ" aria-label="المبلغ">
          <input class="fld" data-role="eedesc" autocomplete="off" value="${esc(item.w || '')}" placeholder="على إيه؟" aria-label="على إيه">
        </div>
        <div><span class="lbl">التصنيف</span>
          <div class="cats">${cats.map((c) => `<button class="cat${item.c === c ? ' on' : ''}" type="button" data-act="eecat" data-c="${esc(c)}" data-keep aria-pressed="${item.c === c}">${esc(c)}</button>`).join('')}</div>
        </div>
        ${acChips(s, item.ac ?? null, 'eeac', 'من')}
      </form>
      ${delLink('delexp', 'امسح المصروف', `data-i="${idx}" data-close-after`)}`,
    foot: '<button class="b-pri" type="button" data-act="saveexpbtn">احفظ</button>',
  };
}

export function taskEditSheet(t, tf, s) {
  // المشاريع اللي ممكن المهمة تتربط بيها، ومعاهم اللي هي مربوطة بيه دلوقتي (حتى لو هدف قديم) عشان الربط مايختفيش
  const activeGoals = (s.goals || []).filter((g) => (!g.done && g.kind !== 'goal') || (tf.goalId && String(g.id) === String(tf.goalId)));
  const title = tf.postpone ? 'أجّلها لإمتى؟' : 'تعديل المهمة';
  return {
    label: title,
    head: `<h2>${title}</h2>`,
    body: `<label class="f"><span class="lbl">المهمة</span>
        <input class="fld" data-role="tetxt" autocomplete="off"${tf.postpone ? '' : ' data-focus'} value="${esc(tf.t)}">
      </label>
      <div><span class="lbl">الميعاد</span>
        <div class="picks">
          ${[['today', 'النهارده'], ['tomorrow', 'بكرة'], ['date', 'تاريخ محدد'], ['later', 'بعدين']].map(([v, l]) => `<button class="pk" type="button" data-act="tewhen" data-v="${v}" data-keep aria-pressed="${tf.when === v}">${l}</button>`).join('')}
        </div>
        <input class="fld" type="date" data-role="tedate" value="${esc(tf.date || s.today)}" style="margin-top:8px"${tf.when === 'date' ? '' : ' hidden'}>
      </div>
      <div><span class="lbl">الأهمية والتصنيف</span>
        <div class="picks">
          <button class="opt" type="button" data-act="tepri" data-keep aria-pressed="${!!tf.pri}">مهم ⚑</button>
          <button class="pk" type="button" data-act="tecat" data-v="" data-keep aria-pressed="${!tf.cat}">بدون تصنيف</button>
          ${TASK_CATS.map((c) => `<button class="pk" type="button" data-act="tecat" data-v="${esc(c)}" data-keep aria-pressed="${tf.cat === c}">${esc(c)}</button>`).join('')}
        </div>
      </div>
      ${activeGoals.length ? `<div><span class="lbl">ربط بمشروع</span>
        <div class="picks">
          <button class="pk" type="button" data-act="tegoal" data-id="" data-keep aria-pressed="${!tf.goalId}">بدون مشروع</button>
          ${activeGoals.map((g) => `<button class="pk" type="button" data-act="tegoal" data-id="${esc(g.id)}" data-keep aria-pressed="${String(tf.goalId) === String(g.id)}">${esc(g.t)}</button>`).join('')}
        </div>
      </div>` : ''}
      ${delLink('tedel', 'امسح المهمة')}`,
    foot: '<button class="b-pri" type="button" data-act="tesave">احفظ</button>',
  };
}

export function ideaEditSheet(it, ie, s) {
  const cats = s.settings.ideaCats || [];
  return {
    label: 'تعديل الفكرة',
    head: '<h2>تعديل الفكرة</h2>',
    body: `<label class="f"><span class="lbl">نص الفكرة</span>
        <textarea class="fld" rows="4" data-role="ietxt" data-focus>${esc(ie.t)}</textarea>
      </label>
      <div><span class="lbl">التصنيف</span>
        <div class="picks">${cats.map((c) => `<button class="pk" type="button" data-act="iecat" data-c="${esc(c)}" data-keep aria-pressed="${ie.c === c}">${esc(c)}</button>`).join('')}</div>
      </div>
      <div class="chs" role="group" aria-label="اعمل إيه بالفكرة">
        <button class="ch" type="button" data-act="itask" data-id="${esc(it.id)}">حوّلها لمهمة</button>
        <button class="ch" type="button" data-act="igoal" data-id="${esc(it.id)}">عدّيها على الفلتر</button>
        <button class="ch" type="button" data-act="ipin" data-id="${esc(it.id)}" data-keep aria-pressed="${!!it.pin}">${it.pin ? 'شيل التثبيت' : 'ثبّتها فوق'}</button>
      </div>
      ${delLink('iedel', 'امسح الفكرة')}`,
    foot: '<button class="b-pri" type="button" data-act="iesave">احفظ</button>',
  };
}

// ---------- ترتيب المتأخرين (من «الخطة») ----------
/**
 * مهمة متأخرة واحدة في المرة، بنفس المخارج اللي كانت تحت كل مهمة: أصغرها، أو أجّلها لبكرة، أو امسحها.
 * و«عدّيها» تسيبها زي ما هي وتروح للي بعدها. كده ٤ متأخرين = ٤ قرارات صغيرة، مش ١٢ زرار ورا بعض.
 */
export function lateSheet(t, i, n) {
  const id = `data-id="${esc(t.id)}"`;
  return {
    label: `المتأخرين: ${i + 1} من ${n}`,
    head: `<span class="step">متأخرة ${fmtNum(i + 1)} من ${fmtNum(n)}</span>`,
    body: `<p class="gq late-q"><bdi>${esc(t.t)}</bdi></p>
      <p class="gsub">كانت لـ ${shortDate(t.due)}. تعمل فيها إيه؟</p>
      <div class="late-acts">
        <button class="late-b" type="button" data-act="lfix" data-v="split" ${id}><b>${fmtNum(SPLIT_MIN)} دقيقة بس النهارده</b><small>والكبيرة تروح «بعدين» من غير ما تتمسح</small></button>
        <button class="late-b" type="button" data-act="lfix" data-v="tomorrow" ${id}><b>أجّلها لبكرة</b><small>تطلع في مهام بكرة</small></button>
      </div>
      ${delLink('lfix', 'امسحها', `data-v="del" ${id}`)}`,
    foot: `<button class="b-sec full" type="button" data-act="lfix" data-v="skip" ${id}>عدّيها</button>`,
  };
}

// ---------- عادات لسه فاضية (قفلة اليوم) ----------
/**
 * كل عادة ماتسجلتش بـ ٣ إجابات صريحة، عشان «لأ» (ماعملتهاش) تبان غير «نسيت أسجل».
 * القايمة بتتحسب وقت ما الشاشة تفتح، فالعادة اللي بتجاوبها بتفضل قدامك لو حبيت تغيّر.
 */
export function habitsLeftBody(s) {
  const left = new Set(habitsUnlogged(s.day, s.settings).map((h) => h.k));
  if (!left.size) return '<p class="gsub">كل العادات متسجلة.</p>';
  // نفس بلاطات «اليوم» بالظبط (نفس الدوسة ونفس الألوان)، بس للي لسه فاضية
  const tiles = activeHabitGroups(s.settings)
    .flatMap((g) => g.items.filter((h) => left.has(h.k)).map((h) => habitTile(h, g, s.day)));
  return `<div class="hleft">
    <p class="gsub">دوس: تم ← جزئي ← لأ</p>
    ${habitTiles(tiles)}
    <button class="hl-rest" type="button" data-act="hrestno">الباقي كله «لأ»</button>
  </div>`;
}

// ---------- كل شاشة ----------
const SHEETS = {
  hleft: { title: 'عادات لسه فاضية', body: habitsLeftBody },
  sleep: { title: 'النوم', body: sleepBody },
  screen: { title: 'الموبايل والشاشة', body: screenBody },
  energy: { title: 'حالتي', body: energyBody },
  work: { title: 'الشغل', body: (s, ui) => workBody(s, ui) },
  post: { title: 'قرار وتأجيل', body: postBody },
  top: { title: 'أهم حاجة حصلت', body: topBody },
  nextp: { title: 'سطر بكرة', body: nextpBody },
};

/** null لو الشاشة مالهاش وجود (زي عادة اتمسحت أو مالهاش تفاصيل)، فاللي بيفتحها مايعملش حاجة. */
export function sheetFor(id, s, ui) {
  const hd = /^hd:(.+)$/.exec(id);
  if (hd) return habitDetSheet(hd[1], s, ui);
  const p = /^p([1-4])$/.exec(id);
  if (p) {
    const title = periodsFor(s.settings.dayStart)[+p[1] - 1][1];
    return { label: title, head: head(title), body: periodBody(+p[1] - 1, s), foot: done };
  }
  const sh = SHEETS[id];
  if (!sh) return null;
  return { label: sh.title, head: head(sh.title), body: sh.body(s, ui), foot: id === 'energy' && ui?.mo?.k ? momentFoot : done };
}

// ---------- سؤال بسؤال ----------
const GUIDE_BODY = {
  sleep: sleepBody,
  screen: screenBody,
  mood: () => `${rate('mood', { big: true, label: 'المزاج' })}<div class="ends"><span>وحش خالص</span><span>عالي</span></div>`,
  habits: (s, ui) => `<div class="panel" style="padding:10px;display:flex;flex-direction:column;gap:10px">${habitsLeftBody(s)}<div data-out="salahbox">${salahRow(s.day, ui?.prayPick)}</div></div>`,
  work: (s, ui) => workBody(s, ui, { guide: true }),
  money: (s, ui) => moneyBody(ui, s),
  post: postBody,
  top: topBody,
};

export function guideStep(key, i, n, s, ui) {
  const item = STAR_ITEMS.find((x) => x.k === key);
  const last = i === n - 1;
  return {
    label: `سؤال ${i + 1} من ${n}`,
    head: `<span class="step">سؤال ${fmtNum(i + 1)} من ${fmtNum(n)}: ${item.t}</span>`,
    body: `<p class="gq">${item.q}</p><p class="gsub">${HINTS[key]}</p>${GUIDE_BODY[key](s, ui)}`,
    foot: last
      ? '<button class="b-pri" type="button" data-close>خلصت</button>'
      : `<div class="foot2"><button class="b-sec" type="button" data-close>تمام</button><button class="b-pri" type="button" data-act="gnext">احفظ والسؤال الجاي${ic(P.chev)}</button></div>`,
  };
}

export function updateOutputs(root, s, ui) {
  if (!root) return;
  const cfg = s.settings;
  const sb = root.querySelector('[data-out="salahbox"]');
  if (sb) sb.innerHTML = salahRow(s.day, ui?.prayPick);
  const npw = root.querySelector('[data-out="npwarn"]');
  if (npw) {
    const w = allOrNothingWord(s.day.nextp, s.day.npAmt);
    npw.hidden = !w;
    npw.textContent = w ? `«${w}» بتخلّي بكرة يا كله يا مفيش. اكتب أقل حاجة تتعمل حتى في يوم وحش: صفحة، أو ٢٥ دقيقة.` : '';
  }
  const caf = root.querySelector('[data-out="cafval"]');
  if (caf) caf.textContent = +s.day.caf ? fmtNum(+s.day.caf) : '—';
  const list = root.querySelector('[data-out="explist"]');
  if (list) list.innerHTML = expListHtml(s.day);
  const dn = root.querySelector('[data-out="durnote"]');
  if (dn) {
    const raw = root.querySelector('[data-k="screen"]')?.value || '';
    const v = readDuration(raw);
    const m = mins(v);
    dn.classList.toggle('err', !!raw.trim() && !v);
    const lim = cfg.screenLimit || 3;
    if (!raw.trim()) dn.textContent = `اكتب الأرقام بس: ٤٢٠ = ٤:٢٠، و٤٥ = ٤٥ دقيقة (سقفك ${fmtNum(lim)} س)`;
    else if (!v) dn.textContent = 'مش مفهوم. اكتبها زي ٤٢٠ أو ٤:٢٠';
    else dn.innerHTML = `= <b>${fmtNum(Math.floor(m / 60))}</b> ساعات و<b>${fmtNum(m % 60)}</b> دقيقة (السقف ${fmtNum(lim)} س)`;
  }
}

export { addDays, incomeTotal };
