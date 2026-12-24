// views/direction.js — تاب «اتجاهي»: ماشي صح ولا لأ، ومتقدم ولا لأ؟
// المبدأ (2026-12-09): الحاجات الصغيرة بتتجمّع، وكل تفصيلة لازم تقول «إنت واقف فين» أو «متقدم ولا لأ» في بصة.
// الصندوق الوحيد بإطار: اللي اتجمّع في المدة (كام خطوة، وسلسلة الأيام لكل مشروع)، واللي بيشدّك لورا.
// بعده: المشاريع (الشريط حتت، كل حتة خطوة)، واللي بيحرّكهم (عمود لكل يوم وخط المطلوب)، واعمل إيه، وقواعدك،
// وفي الآخر التفاصيل مقفولة تحت سطر (التشتيت في كل ساعة، والعادات يوم بيوم).
// كل ده بيتحسب من جديد كل رسمة (direction.js و week.js)، فمفيش حاجة هنا ثابتة.

import { normalizeSettings, fmtNum, fmtHour, shortDate, durAr, wakeStats, fmtRemTime, addDays } from '../logic.js';
import { NEXT_RULES, groupNames, weekMap, phoneWeek, weekHabits } from '../week.js';
import {
  RANGES, rangeKeys, projectsPace, drivers, driverOrder, directionVerdict, suggestions, rulesNow, experimentOf, experimentLine, dueDate,
  accumLine, chainOf, sparkCols, stateOf, daysBetween,
} from '../direction.js';
import { energyPeak } from '../state.js';
import { openDecisionRows } from './journal-ai.js';
import { esc, ic, P } from '../ui.js';

const WEEK_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const DAY_LETTER = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']; // من السبت (خانات القواعد)
const LETTER = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']; // بـ getDay() (الأحد = ٠)
const dow = (k) => new Date(`${k}T12:00:00`).getDay();
// أقل من ساعة بالدقايق، والصفر بالكلام (DESIGN.md: «٠» شكله نقطة)
const hrs = (n) => (!n ? 'صفر' : n < 1 ? durAr(Math.round(n * 60)) : `${fmtNum(n)} س`);
// عدد ممكن يبقى كسر أقل من ١ (متوسط عادات أو صلاة): «٠٫٨» شكلها نقطة، فبالكلام
const numTxt = (n) => (!n ? 'صفر' : n < 1 ? 'أقل من ١' : fmtNum(n));
const daysWord = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : `${fmtNum(n)} ${n <= 10 ? 'أيام' : 'يوم'}`);
const habitsWord = (n) => (n === 1 ? 'عادة واحدة' : n === 2 ? 'عادتين' : `${fmtNum(n)} ${n <= 10 ? 'عادات' : 'عادة'}`);
/** أكتر من كده خطوات، الشريط بيرجع متصل (الحتت بتبقى أرفع من إنها تتشاف). */
const SEG_MAX = 80;

/**
 * هيدر التاب: العنوان وسطر بيقول إنه بيتحسب لوحده. label بيتبعت بس لما يقول حاجة الأزرار مابتقولهاش
 * («من أول الفترة (٢٤ يوم)»)، لأن «آخر ٧ أيام» مكتوبة على الزرار المختار تحته.
 */
export function directionHeader(s, label = '') {
  return `<div class="top-hero plan-h">
      <div class="top-dt">
        <h1 class="date">اتجاهي</h1>
        <span class="plan-h-sub">${label ? `${esc(label)}، و` : ''}بيتحسب مع كل تسجيل</span>
      </div>
      <span class="saved" data-out="saved"></span>
      <button class="wk-nav hdr-gear" type="button" data-act="settings" aria-label="الإعدادات">${ic(P.tune)}</button>
    </div>`;
}

function sec(title, sub = '', id = '') {
  return `<div class="sec"${id ? ` id="${id}"` : ''}><b>${esc(title)}</b>${sub ? `<span class="mut">${esc(sub)}</span>` : ''}</div>`;
}

/**
 * الشريط حتت، كل حتة خطوة: o خلصت قبل المدة، n خلصت في المدة (الأفتح)، g ناقصة عن «المفروض النهارده»، والباقي فاضي.
 * أكتر من ٣٠ خطوة بيبقى صفين (rows: 1 يخليه صف واحد، زي «اليوم»). أكتر من SEG_MAX بيرجع ''.
 */
export function segHtml({ total, cur, added = 0, expected = null }, { cls = '', label = '', rows = 0 } = {}) {
  if (!total || total > SEG_MAX) return '';
  const done = Math.min(cur, total);
  const old = Math.max(0, done - added);
  const cols = rows === 1 || total <= 30 ? total : Math.ceil(total / 2);
  let h = '';
  for (let i = 0; i < total; i += 1) {
    const c = i < old ? 'o' : i < done ? 'n' : expected != null && i < expected ? 'g' : '';
    h += c ? `<i class="${c}"></i>` : '<i></i>';
  }
  return `<span class="dir-seg${cls ? ` ${cls}` : ''}" style="--cols:${cols}" role="img"${label ? ` aria-label="${esc(label)}"` : ''}>${h}</span>`;
}

// ---------- الصندوق: اللي اتجمّع ----------
/**
 * الجملة الكبيرة «ضفت ٨ خطوات في آخر ٧ أيام» (accumLine)، وتحتها قدام المدة اللي قبلها لو ليها تاريخ،
 * وسلسلة الأيام لكل مشروع، وفي الآخر اللي بيشدّك لورا. «أحسن حاجة» بتظهر بس لو مفيش ولا خطوة،
 * عشان الصفحة تفضل تبدأ باللي ماشي (د، 2026-12-05). ومن غير مشاريع بخطوات: الحكم القديم («ماشي صح في …»).
 */
function hero(v, acc, ps, keys, today) {
  const good = v.good && !acc?.added ? `<p class="v-good">${ic(P.check)}<span>${esc(v.good)}</span></p>` : '';
  return `<section class="panel v-hero dir-hero" aria-label="اتجاهك">
      ${good}
      <p class="v-big"><small class="v-lbl">اتجاهك</small>${esc(acc ? acc.head : v.head)}</p>
      ${acc?.cmp ? `<p class="dir-cmp${acc.cmp.cls ? ` ${acc.cmp.cls}` : ''}">${esc(acc.cmp.t)}</p>` : ''}
      ${acc ? chainHtml(ps, keys, today, acc) : ''}
      ${v.sub ? `<p class="dir-sub">بيشدّك لورا: ${esc(v.sub)}</p>` : ''}
    </section>`;
}

/**
 * «متقطعش السلسلة»: صف لكل مشروع وخانة لكل يوم (أو أسبوع لو المدة أطول من ١٤ يوم). الخانة بتتلوّن لو اتعمل
 * أي حاجة في المشروع اليوم ده (خطوة أو حد أدنى)، وجواها عدد الخطوات لو أكتر من واحدة. وآخر الصف اللي اتضاف.
 */
function chainHtml(ps, keys, today, acc) {
  if (!ps.length) return '';
  const rows = ps.map((p) => ({ p, ch: chainOf(p, keys, today) }));
  const { weekly, cells } = rows[0].ch;
  const head = cells.map((c) => `<span class="h${!weekly && c.k === today ? ' t' : ''}">${weekly ? fmtNum(+c.k.slice(8)) : LETTER[dow(c.k)]}</span>`).join('');
  const unit = weekly ? 'أسبوع' : 'يوم';
  const said = [];
  const body = rows.map(({ p, ch }) => {
    const on = ch.cells.filter((c) => c.st === 'on').length;
    const known = ch.cells.filter((c) => c.st !== 'nodata').length;
    const add = p.kind === 'steps' ? p.added || 0 : null;
    said.push(`${p.short || p.t}: اتعمل فيه ${fmtNum(on)} من ${fmtNum(known)} ${unit}${add == null ? '' : `، ${add ? `+${fmtNum(add)}` : 'ولا خطوة'}`}`);
    const cellsH = ch.cells.map((c) => `<i class="c${c.st ? ` ${c.st}` : ''}">${c.n > (weekly ? 0 : 1) ? fmtNum(c.n) : ''}</i>`).join('');
    const sum = add == null ? '<span></span>' : `<span class="tot${add ? '' : ' z'}">${add ? `+${fmtNum(add)}` : 'صفر'}</span>`;
    return `<span class="nm" title="${esc(p.t)}">${esc(p.short || p.t)}</span>${cellsH}${sum}`;
  }).join('');
  const note = acc.since
    ? `<p class="dir-cnote">قبل ${esc(shortDate(acc.since))} الخطوات مكانش ليها يوم، فخاناته فاضية بإطار.</p>` : '';
  return `<div class="dir-chain" style="--n:${cells.length}" role="img" aria-label="${esc(`كل ${unit}: ${said.join('. ')}`)}">
      <span></span>${head}<span></span>${body}
    </div>${note}`;
}

// ---------- المشاريع ----------
const TAG = { ok: 'في معاده', done: 'خلص', stopped: 'واقف', '': '' };

/** الشريط: حتت لو المشروع بخطوات، وإلا متصل وعليه خط «المفروض النهارده». */
function barHtml(p, acc) {
  const label = [`${fmtNum(p.cur)} من ${fmtNum(p.total)}`];
  if (p.added) label.push(`منهم ${fmtNum(p.added)} ${acc?.when || ''}`);
  if (p.expected != null) label.push(`والمفروض ${fmtNum(p.expected)} النهارده`);
  if (p.kind === 'steps' && p.total && p.total <= SEG_MAX) {
    return segHtml({ total: p.total, cur: p.cur, added: p.added || 0, expected: p.expected }, { label: label.join('، ') });
  }
  return progressBar(p, label.join('، '));
}

export function progressBar(p, label) {
  const tot = Math.max(1, p.total);
  return `<div class="rv-pbar" role="img" aria-label="${esc(label)}"><i style="width:${Math.min(100, (p.cur / tot) * 100)}%"></i>${p.expected != null ? `<b style="inset-inline-start:${Math.min(100, (p.expected / tot) * 100)}%"></b>` : ''}</div>`;
}

/** سطر واحد: وصلت فين، واتحرّك قد إيه في المدة (أو آخر خطوة كانت إمتى). */
function countLine(p, today, acc) {
  if (p.kind !== 'steps') {
    const bits = [`${p.cur ? fmtNum(p.cur) : 'لسه'} من ${fmtNum(p.total)}${p.unit ? ` ${p.unit}` : ''}`];
    if (p.expected != null) bits.push(`المفروض ${fmtNum(p.expected)} النهارده${p.due ? ` (لحد ${dueDate(p.due, today)})` : ''}`);
    return `<span class="rv-pm">${esc(bits.join('، '))}</span>`;
  }
  if (!p.total) return '<span class="rv-pm">مفيش خطوات لسه</span>';
  const count = `${p.cur ? fmtNum(p.cur) : 'لسه'} من ${fmtNum(p.total)}`;
  let moved = '';
  if (p.added) moved = `<b class="dir-up">+${fmtNum(p.added)} ${esc(acc?.when || '')}</b>`;
  else if (p.state !== 'done') moved = esc(p.lastStep ? `آخر خطوة من ${daysWord(daysBetween(p.lastStep, today))}` : `ولا خطوة ${acc?.when || ''}`);
  return `<span class="rv-pm">${esc(count)}${moved ? `، ${moved}` : ''}</span>`;
}

const lateWord = (d, due, today, sayDue) => {
  if (d == null) return { w: '', cls: '' };
  if (d <= 0) return { w: d === 0 ? '، في معادك بالظبط' : `، قبل معادك بـ ${daysWord(-d)}`, cls: 'ok' };
  return { w: `، بعد معادك${sayDue ? ` (${dueDate(due, today)})` : ''} بـ ${daysWord(d)}`, cls: 'attn' };
};

/**
 * «بالسرعة دي تخلص …» قدام المعاد، و«بخطوة كل يوم تخلص …» للمشروع اللي ماشي أبطأ من كده:
 * ده المبدأ بأرقامك، بدل ما الصفحة تقول «بعد معادك بـ ١٨٦ يوم» وتسكت. والمعاد بيتكتب مرة واحدة.
 */
function etaLine(p, today) {
  if (p.kind !== 'steps' || !p.total) return '';
  if (p.state === 'done') return '<p class="dir-eta ok">خلص</p>';
  const out = [];
  let dueSaid = false;
  if (p.eta) {
    const { w, cls } = lateWord(p.lateDays, p.due, today, true);
    dueSaid = cls === 'attn';
    const period = p.afterPeriod && cls === 'ok' ? ` وبعد آخر الفترة (${shortDate(p.periodEnd)})` : '';
    out.push(`<p class="dir-eta ${cls}">بالسرعة دي تخلص ${esc(dueDate(p.eta, today))}${esc(w)}${esc(period)}</p>`);
  }
  if (p.oneEta) {
    const { w, cls } = lateWord(p.oneLate, p.due, today, !dueSaid);
    out.push(`<p class="dir-one${cls === 'ok' ? ' ok' : ''}">${ic(P.stairs)}<span>بخطوة كل يوم تخلص ${esc(dueDate(p.oneEta, today))}${esc(w)}</span></p>`);
  }
  return out.join('');
}

function projectsHtml(ps, today, acc) {
  if (!ps.length) return '<p class="rv-key">مفيش مشروع شغّال. شغّل مشروع من «الخطة» عشان تشوف اتجاهك فيه.</p>';
  return `<div class="rv-projs">${ps.map((p) => {
    const tag = p.state === 'late' ? `ورا ${fmtNum(p.gap)}` : TAG[p.state] || '';
    const stCls = p.state === 'done' ? 'ok' : p.state;
    return `<div class="rv-proj">
        ${p.goal ? `<span class="dir-goal">${esc(p.goal)}</span>` : ''}
        <div class="rv-pt"><b>${esc(p.t)}</b>${tag ? `<span class="rv-st ${stCls}">${esc(tag)}</span>` : ''}</div>
        ${barHtml(p, acc)}
        ${countLine(p, today, acc)}
        ${etaLine(p, today)}
      </div>`;
  }).join('')}</div>`;
}

// ---------- اللي بيحرّكهم ----------
// عمود لكل يوم وخط المطلوب، فتشوف بتعمل كل يوم ولا يوم واحد كبير (المتوسط بيخبّي ده).
// الكلمة بتظهر بس لو الرقم اتغيّر عن المدة اللي قبلها («زي ما هو» كانت بتتكرر في كل صف تقريباً)، والسهم = زاد ولا قل.
const TREND = { better: ['بيتحسن', 'ok'], worse: ['بيبعد', 'warn'] };
const LINE = { sleep: 'sleepTarget', phone: 'screenLimit', work: 'workTarget', learn: 'deepTarget' };
function drvVal(r) {
  if (r.unit === 'n') return `${numTxt(r.v)} <small>${esc(r.tlabel)}</small>`;
  if (!r.v) return 'صفر'; // «٠ س» كانت بتبان نقطة لوحدها
  return r.v < 1 && r.v > 0 ? esc(durAr(Math.round(r.v * 60))) : `${fmtNum(r.v)} <small>س</small>`;
}
function sparkHtml(r, keys, cfg) {
  const { weekly, cols } = sparkCols(keys, r.series || []);
  const line = LINE[r.id] ? cfg[LINE[r.id]] : null;
  const vals = cols.map((c) => c.v).filter((x) => x != null);
  let top;
  if (r.id === 'prayers') top = 5;
  else if (r.id === 'habits') top = Math.max(1, r.of || 0, ...vals);
  else top = Math.max(line || 0, 0.5, ...vals) * 1.15;
  const bars = cols.map((c) => (c.v == null
    ? '<i class="nd"></i>'
    : `<i class="${stateOf(r.id, c.v, cfg) || 'nt'}" style="height:${Math.max(6, Math.round((c.v / top) * 100))}%"></i>`)).join('');
  const ln = line != null ? `<b style="bottom:${Math.round((line / top) * 100)}%"></b>` : '';
  const txt = (x) => (r.unit === 'n' ? numTxt(x) : hrs(x));
  const label = `${r.name} ${weekly ? 'كل أسبوع' : 'كل يوم'}: ${cols.map((c) => (c.v == null ? 'مش متسجل' : txt(c.v))).join('، ')}`;
  return `<span class="dir-spark" role="img" aria-label="${esc(label)}">${bars}${ln}</span>`;
}
function driversHtml(rows, keys, cfg) {
  return rows.map((r) => {
    if (r.v == null) return `<div class="v-row dir-row empty"><span class="v-n">${esc(r.name)}</span><span class="v-tag none">مش متسجل</span></div>`;
    const t = TREND[r.trend];
    const arrow = r.prev == null || r.v === r.prev ? '' : ic(r.v > r.prev ? P.up : P.down);
    const before = r.prev == null ? '' : ` title="${esc(`قبلها ${r.unit === 'n' ? numTxt(r.prev) : hrs(r.prev)}`)}"`;
    const tag = t ? `<span class="v-tag ${t[1]}"${before}>${arrow}${t[0]}</span>` : '';
    return `<div class="v-row dir-row">
        <span class="dir-dn"><b>${esc(r.name)}</b>${r.unit === 'n' ? '' : `<small>${esc(r.tlabel)}</small>`}</span>
        ${sparkHtml(r, keys, cfg)}
        <span class="dir-dv"><span class="v-v ${r.state}">${drvVal(r)}</span>${tag}</span>
      </div>`;
  }).join('');
}

/**
 * الصحيان (2026-12-15): كام يوم صحيت في معادك (نص ساعة قبله أو بعده) من الأيام اللي اتسجلت، وكام يوم من غير تسجيل.
 * اليوم اللي مااتسجلش مايتحسبش لا عليك ولا ليك.
 */
function wakeHtml(days, keys, today, cfg) {
  const ks = keys.filter((k) => k <= today);
  const w = wakeStats(days, ks, cfg.sleepWake);
  // الصفر العربي شكله نقطة، فبيتكتب كلام
  const val = w.of ? `${w.on ? fmtNum(w.on) : 'ولا يوم'} من ${fmtNum(w.of)}` : 'مش متسجل'; // و«معادك ٦:٣٠» تحت الاسم
  const none = w.none ? `${daysWord(w.none)} من غير تسجيل` : '';
  const st = !w.of ? 'none' : w.on * 2 >= w.of ? 'ok' : 'warn';
  return `<div class="v-row dir-row dir-wake">
      <span class="dir-dn"><b>الصحيان</b><small>معادك ${esc(fmtRemTime(cfg.sleepWake))}</small></span>
      <span class="dir-dv"><span class="v-v ${st}">${esc(val)}</span>${none ? `<span class="v-tag none">${esc(none)}</span>` : ''}</span>
    </div>`;
}

// ---------- اعمل إيه ----------
function todoHtml(sg, ex) {
  // 2026-12-15: ساعات الاقتراح نفسه هو القاعدة الأصعب، فبنسيب الملاحظة بس لحد ما التجربة تتصغّر
  if (ex?.change) sg = [
    { act: `"${ex.t}" ما نفعتش ${fmtNum(ex.no)} مرات`, why: 'صغّرها لحاجة أسهل تقدر تعملها حتى في يوم وحش' },
    ...sg.map(({ why }) => ({ why })),
  ];
  if (!sg.length) return '<p class="rv-key">مفيش حاجة بره المطلوب في المدة دي. كمّل زي ما إنت.</p>';
  return sg.map((x) => {
    const btn = !ex && x.rule ? `<button type="button" class="g-act dir-add" data-act="dirrule" data-t="${esc(x.rule)}">جرّبها الأسبوع ده</button>` : '';
    return `<div class="dir-todo">
        <div class="m">${x.act ? `<b><bdi>${esc(x.act)}</bdi></b>` : ''}<span><bdi>${esc(x.why)}</bdi></span></div>
        ${btn}
      </div>`;
  }).join('');
}

// ---------- القواعد ----------
const CELL_TXT = { done: ic(P.check), no: 'لأ', '': '', future: '' };
const CELL_NAME = { done: 'اتعملت', no: 'لأ', '': 'ماتسجلتش', future: 'لسه' };
const RULE_PH = ['مثلاً: الموبايل بره الأوضة من ١٠ بالليل', 'مثلاً: فيديو eCIR قبل الضهر', 'مثلاً: صفحة حفظ بعد الفجر'];
function rulesHtml(rn, today, editing) {
  const rows = rn.rules.map((r) => `<div class="rv-rule">
      <b><bdi>${esc(r.t)}</bdi></b>
      <div class="rv-rcells">${r.cells.map((c, d) => {
        const k = rn.keys[d];
        const lbl = `${WEEK_DAYS[(d + 6) % 7]}${k === today ? ' (النهارده)' : ''}: ${CELL_NAME[c]}`;
        return c === 'future'
          ? `<span class="rv-rc future" aria-label="${esc(lbl)}">${DAY_LETTER[d]}</span>`
          : `<button type="button" class="rv-rc ${c || 'none'}${k === today ? ' today' : ''}" data-act="rvtick" data-k="${k}" data-i="${r.i}" aria-label="${esc(lbl)}">${c ? CELL_TXT[c] : DAY_LETTER[d]}</button>`;
      }).join('')}</div>
    </div>`).join('');
  const open = editing || !rn.rules.length;
  const inputs = open ? `<div class="dir-rin">
      <p class="hint">حاجة واحدة صغيرة ليها ميعاد ومكان، بتجرّبها أسبوع وبتعلّم عليها كل يوم في «اليوم».</p>
      ${Array.from({ length: NEXT_RULES }, (_, i) => i && !rn.next[i]?.trim() ? '' : `<label class="rv-in"><span>${fmtNum(i + 1)}</span><input class="fld" data-rvr="${i}" data-sat="${rn.src}" placeholder="${esc(RULE_PH[i])}" maxlength="80"></label>`).join('')}
    </div>` : '';
  const toggle = rn.rules.length ? `<button type="button" class="gh dir-edit" data-act="diredit">${editing ? 'خلصت' : 'عدّل التجربة'}</button>` : '';
  return `${rows ? `<div class="rv-rules dir-rules">${rows}</div>` : ''}${inputs}${toggle}`;
}

// ---------- التفاصيل ----------
function phoneHtml(ph, names, cfg) {
  if (!ph.total) return `<p class="rv-key">مفيش «${esc(names.p)}» متسجل في المدة دي.</p>`;
  const max = Math.max(...ph.byHour);
  const bars = ph.byHour.map((v) => {
    const pct = v ? Math.max(4, (v / max) * 100) : 0;
    const pk = v === max ? `<b style="bottom:calc(${pct}% + 2px)">${fmtNum(v)}</b>` : '';
    return `<div class="rv-bar${v ? '' : ' zero'}">${pk}<i style="height:${pct}%"></i></div>`;
  }).join('');
  const xs = ph.hours.map((h, i) => `<span>${i % 3 === 0 ? fmtHour(h) : ''}</span>`).join('');
  const per = ph.periods.map((p) => `<div class="rv-line"><span>${esc(p.name)}<small>${esc(p.hint)}</small></span><b>${hrs(p.hours)}</b><span class="rv-pct">${p.pct ? `${fmtNum(p.pct)}٪` : ''}</span></div>`).join('');
  const perDay = ph.perDay == null ? '' : `${hrs(ph.perDay)} في اليوم${ph.perDay > cfg.screenLimit ? ` (الحد ${fmtNum(cfg.screenLimit)})` : ''}، و`;
  return `<p class="rv-key">${perDay}${fmtNum(ph.latePct)}٪ منه بعد ٥ العصر. أكتر ساعة: ${esc(fmtHour(ph.peak))}.</p>
    <div class="rv-bars" role="img" aria-label="${esc(`ساعات ${names.p} في كل ساعة من اليوم، المدة كلها`)}">${bars}</div>
    <div class="rv-bx" aria-hidden="true">${xs}</div>
    <div class="rv-lines">${per}</div>`;
}

/**
 * العادات يوم بيوم (2026-12-09، كانت شريط لكل عادة): خانة لكل يوم زي «قواعدك»، فتشوف مين بيثبت ومين بيقع،
 * والعدد آخر الصف من المدة كلها. hg = آخر ١٤ يوم بس لو المدة أطول (الخانات بتبقى أرفع من إنها تتشاف).
 * ومفيش «X عادة في اليوم» هنا: هو نفس رقم العادات في «اللي بيحرّكهم».
 * «ماتعملتش خالص» للي ماتعملتش ولا حتى جزئي، واللي جزئي بس بيتكتب جنبها «٥ جزئي» بدل «صفر».
 */
function habitsHtml(hb, hg, today) {
  if (!hb.total) return '<p class="rv-key">مفيش عادات شغّالة.</p>';
  if (!hb.passed) return '<p class="rv-key">لسه مفيش أيام.</p>';
  const parts = (r) => r.cells.filter((c) => c === 'part').length;
  const rows = hb.rows.map((r, i) => ({ r, cells: hg.rows[i]?.cells || [] })).sort((a, b) => b.r.done - a.r.done);
  const head = hg.keys.map((k) => `<span class="h${k === today ? ' t' : ''}">${LETTER[dow(k)]}</span>`).join('');
  const body = rows.map(({ r, cells }) => `<span class="nm" title="${esc(r.n)}">${esc(r.n)}</span>
      <span class="dir-hc">${cells.map((c, d) => `<i${c || hg.keys[d] === today ? ` class="${c || 'today'}"` : ''}></i>`).join('')}</span>
      <span class="rv-v">${r.done ? `${fmtNum(r.done)} من ${fmtNum(hb.passed)}` : parts(r) ? `${fmtNum(parts(r))} جزئي` : 'صفر'}</span>`).join('');
  const none = hb.never.filter((r) => !parts(r));
  const never = none.length
    ? `<p class="rv-key">ماتعملتش خالص: ${esc(none.length > 3 ? habitsWord(none.length) : none.map((r) => r.n).join('، '))}.</p>` : '';
  const label = rows.map(({ r }) => `${r.n}: ${fmtNum(r.done)} من ${fmtNum(hb.passed)}`).join('، ');
  return `${never}<div class="dir-hg" style="--n:${hg.keys.length}" role="img" aria-label="${esc(label)}">
      <span></span><span class="dir-hh">${head}</span><span></span>${body}
    </div>`;
}

/**
 * الصفحة كلها. dc = { range, today, days, loaded, editing, more }.
 * خانات القواعد مالهاش value هنا: syncDirection بيملاها بعد الرسم، عشان الصفحة ماتترسمش تاني وإنت بتكتب.
 */
// ---------- مراجعة الجمعة (2026-12-22) ----------
const PICK_ST = { done: ['ok', 'اتعملت'], open: ['wait', 'لسه مفتوحة'], failed: ['warn', 'ما نفعتش'], unknown: ['', 'مش معروف'] };
/**
 * الـ AI مراجعة أسبوعية، مش محور اليوم: التقرير اللي فات اخترت منه إيه وحصل فيه إيه، وزرار لتقرير آخر ٧ أيام.
 * الزرار بيفتح النص تراجعه قبل ما يتبعت (عمره ما يتبعت لوحده)، وبياخد طلبين من الـ ٦.
 * والخطوة بتتختار من جوه التقرير نفسه (أولوية بكرة أو تجربة الأسبوع)، والتقرير الجاي بيقول حصل فيها إيه (قفل الدايرة).
 * fr = { last: { id, from, to, picks: [{ text, st }] } | null }
 */
export function fridayHtml(fr, today, decisions = []) {
  const last = fr?.last || null;
  const thisWeek = !!last && last.to >= addDays(today, -1);
  const range = last ? `${shortDate(last.from)} لـ ${shortDate(last.to)}` : '';
  const pick = last?.picks?.length ? last.picks[last.picks.length - 1] : null;
  const [cls, word] = pick ? PICK_ST[pick.st] || PICK_ST.unknown : ['', ''];
  const lastRow = !last ? '<p class="rv-key">لسه مفيش تقرير فترة. أول واحد بيبدأ الدايرة.</p>'
    : `<button type="button" class="fri-row fri-open" data-act="rropen" data-id="${esc(last.id)}"><span class="m"><b>${thisWeek ? 'تقرير الأسبوع ده' : 'آخر تقرير'}</b><span>${esc(range)}</span></span>${ic(P.chev)}</button>
      <div class="fri-row"><span class="m">${pick ? `<span>اخترت منه</span><b><bdi>${esc(pick.text)}</bdi></b>` : '<span>مااخترتش منه خطوة لسه</span>'}</span>
        ${pick ? `<span class="v-tag ${cls}">${word}</span>` : ''}</div>`;
  const ask = thisWeek ? '' : `<button type="button" class="g-act fri-go" data-act="rrweek">تقرير آخر ٧ أيام</button>
      <p class="hint">بتشوف النص قبل ما يتبعت، وبياخد طلبين من الـ ٦. ومنه اختار خطوة واحدة بس: سطر بكرة أو تجربة الأسبوع.</p>`;
  return `<div class="sec" id="fri-sec"><b>مراجعة الجمعة</b><span class="mut">ربع ساعة</span></div>
    <section class="panel rv-grp fri-rev" aria-label="مراجعة الجمعة">
      ${lastRow}
      ${ask}
      <div class="j-friday"><button type="button" class="life-link" data-act="life">راجع حياتك${ic(P.chev)}</button>
        <button type="button" class="life-link" data-act="jnew">اكتب اللي في بالك</button></div>
    </section>
    ${openDecisionRows(decisions)}`;
}

export function renderDirection(s, dc) {
  const cfg = normalizeSettings(s.settings);
  const { today, days } = dc;
  const rk = rangeKeys(today, dc.range, s.periods);
  const seg = `<div class="seg-top seg-top3 dir-rng" role="tablist" aria-label="المدة">${RANGES.map(([v, l]) => `<button type="button" role="tab" class="${dc.range === v ? 'on' : ''}" data-act="dirrange" data-v="${v}" aria-selected="${dc.range === v}">${esc(l)}</button>`).join('')}</div>`;
  if (!dc.loaded) return `${seg}<p class="empty-s">بيحمّل الأيام…</p>`;
  const names = groupNames(cfg);
  const ps = projectsPace(s.goals, s.tasks, today, s.periods, { days, metrics: s.metrics, settings: cfg, keys: rk.keys, prev: rk.prev });
  const rows = drivers(days, rk.keys, rk.prev, cfg);
  const v = directionVerdict(ps, rows);
  const acc = accumLine(ps, rk);
  const ph = phoneWeek(days, null, cfg, weekMap(days, null, cfg, rk.keys));
  const hb = weekHabits(days, null, cfg, today, rk.keys);
  const sg = suggestions(ps, rows, ph, cfg, hb, energyPeak(days, { today, settings: cfg }));
  const rn = rulesNow(days, today);
  const ex = experimentOf(rn);
  const long = rk.keys.length > 14;
  const group = (body, cls = '') => `<section class="panel rv-grp${cls}">${body}</section>`;
  return `${seg}
    ${hero(v, acc, ps, rk.keys, today)}
    ${dow(today) === 5 ? fridayHtml(dc.friday, today, dc.decisions) : ''}
    ${sec('مشاريعك', ps.length ? 'كل حتة في الشريط خطوة' : '')}
    ${group(projectsHtml(ps, today, acc))}
    ${sec('اللي بيحرّكهم', `كل عمود ${long ? 'أسبوع' : 'يوم'}، والخط المطلوب`)}
    <section class="v-list dir-drv" aria-label="اللي بيحرّكهم">${driversHtml(driverOrder(rows), rk.keys, cfg)}${wakeHtml(days, rk.keys, today, cfg)}</section>
    ${sec('اعمل إيه', !ex?.change && sg.length ? `${fmtNum(sg.length)} بالكتير، الأهم الأول` : '')}
    ${group(todoHtml(sg, ex), ' dir-todos')}
    ${sec('تجربة الأسبوع', experimentLine(ex) || 'لسه مفيش', 'dir-rules')}
    ${group(rulesHtml(rn, today, dc.editing))}
    ${detailsHtml(dc.more, names, () => {
      const hg = long ? weekHabits(days, null, cfg, today, rk.keys.slice(-14)) : hb;
      return `
    ${sec(names.p, ph.total ? `${hrs(ph.total)} في المدة كلها` : '')}
    ${group(phoneHtml(ph, names, cfg))}
    ${sec('العادات', hb.total ? `${habitsWord(hb.total)} شغّالة${long ? '، والخانات آخر ١٤ يوم' : ''}` : '')}
    ${group(habitsHtml(hb, hg, today))}`;
    })}`;
}

/**
 * التفاصيل مقفولة تحت سطر واحد: الصندوق والمشاريع والقواعد هما اللي بتفتح الصفحة علشانهم، والتفاصيل للي عايز يدوّر.
 * اتشالوا منها (2026-12-09): «يومك بالنص ساعة» (موجودة يوم بيوم في «الوقت») و«باقي يومك»، لأنهم بيوصفوا اليوم
 * ومابيقولوش إنت واقف فين ولا متقدم ولا لأ.
 */
function detailsHtml(open, names, body) {
  const btn = `<button class="eod-more dir-more" type="button" data-act="dirmore" aria-expanded="${!!open}">
      <span>التفاصيل<small>${esc(names.p)} في كل ساعة، والعادات يوم بيوم</small></span>${ic(P.chev)}
    </button>`;
  return open ? `${btn}${body()}` : btn;
}

/** يملا خانات القواعد من المتسجل، إلا الخانة اللي إنت بتكتب فيها. */
export function syncDirection(root, days, today) {
  if (!root) return;
  const { next } = rulesNow(days, today);
  const active = document.activeElement;
  for (const el of root.querySelectorAll('[data-rvr]')) {
    if (el !== active) el.value = next[+el.dataset.rvr] || '';
  }
}
