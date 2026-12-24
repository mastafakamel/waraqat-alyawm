// views/direction.js — تاب «اتجاهي»: حصل إيه الفترة اللي فاتت، ومحتاج أقرر إيه؟ في أقل من نص دقيقة (2026-12-25).
// كل قسم عنوانه هو خلاصته، والرسمة تحته هي الدليل. فاللي قرا العناوين بس عرف كل حاجة:
// ١. الصندوق: جملة من نصّين (خطواتك، ويومك)، و٣ أرقام، وأول مشروع محتاج قرار وجنبه «قرّر».
// ٢. المشاريع يوم بيوم، ٣. يومك يوم بيوم (نفس أعمدة الأيام، فاليوم بيتقري من فوق لتحت)،
// ٤. تجربة الأسبوع: تكمّل ولا تتغيّر، ٥. أهم حاجة حصلت، وفي الآخر التفاصيل مقفولة تحت سطر.
// التوقّع والمعاد مكانهم «الخطة» بس. والحساب كله في summary.js (والأرقام من direction.js وweek.js).

import { fmtNum, fmtHour, shortDate, durAr, wakeVerdict, fmtRemTime, addDays } from '../logic.js';
import { NEXT_RULES, groupNames, weekMap, phoneWeek, weekHabits, weekStart } from '../week.js';
import { RANGES, rulesNow, suggestions, stateOf, DONE_ON_FROM } from '../direction.js';
import {
  nz, daysW, gather, colsOf, dirSummary, decideLabel, decideWhy, moveLine, lifeLine, finishedIn, momentsIn, experimentNow,
} from '../summary.js';
import { energyPeak } from '../state.js';
import { openDecisionRows } from './journal-ai.js';
import { fillName, pdHead } from './plan.js';
import { esc, ic, P } from '../ui.js';

const WEEK_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const DAY_LETTER = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']; // من السبت (خانات القواعد)
const LETTER = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']; // بـ getDay() (الأحد = ٠)
const dow = (k) => new Date(`${k}T12:00:00`).getDay();
// أقل من ساعة بالدقايق، والصفر بالكلام (DESIGN.md: «٠» شكله نقطة)
const hrs = (n) => (!n ? 'صفر' : n < 1 ? durAr(Math.round(n * 60)) : `${fmtNum(n)} س`);
/** القيمة في عمود الأرقام: الساعات من غير «س» (اسم الصف بيقول)، وأقل من ساعة بالدقايق. */
const hv = (v) => (!v ? 'صفر' : v < 1 ? `${fmtNum(Math.round(v * 60))} د` : fmtNum(Math.round(v * 10) / 10));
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

export function progressBar(p, label) {
  const tot = Math.max(1, p.total);
  return `<div class="rv-pbar" role="img" aria-label="${esc(label)}"><i style="width:${Math.min(100, (p.cur / tot) * 100)}%"></i>${p.expected != null ? `<b style="inset-inline-start:${Math.min(100, (p.expected / tot) * 100)}%"></b>` : ''}</div>`;
}

// ---------- الصندوق: الخلاصة ----------
/** أول مشروع محتاج قرار وجنبه الزرار. ولو مفيش، سطر بيقول كده: عشان تقفل الصفحة وإنت مطمن. */
function decideRow(list, today, any) {
  const p = list[0];
  if (!p) return any ? `<p class="pd-calm">${ic(P.check)}<span>مفيش مشروع محتاج قرار</span></p>` : '';
  return `<div class="pd-dec"><span><small>${decideLabel(list.length)}</small><b><bdi>${esc(p.t)}</bdi></b><small class="mu">${decideWhy(p, today)}</small></span>
      <button type="button" class="pd-btn" data-act="decide" data-id="${esc(p.id)}" aria-label="قرّر في ${esc(p.t)}">قرّر${ic(P.chev)}</button></div>`;
}

function sumBox(d) {
  const x = dirSummary(d);
  const cmp = !x.added && !x.prev && x.prev != null ? '' : x.prev == null ? (x.since ? `<em>من ${shortDate(x.since)}</em>` : '')
    : `<em class="${x.added > x.prev ? 'ok' : ''}">${x.added > x.prev ? ic(P.up) : x.added < x.prev ? ic(P.down) : ''}كانوا ${nz(x.prev)}</em>`;
  const of = (n, all) => (n ? `${fmtNum(n)} <u>من ${fmtNum(all)}</u>` : 'صفر');
  // من غير مشاريع ولا مقارنة: ٣ أصفار مابيقولوش حاجة، فالجملة لوحدها كفاية
  const facts = !d.ps.length && !d.closed.length && !x.cmp ? '' : `<div class="pd-3">
        <span><b class="pd-num">${nz(x.added)}</b><small>${x.added === 1 || x.added > 10 ? 'خطوة' : 'خطوات'}</small>${cmp}</span>
        <span><b class="pd-num">${x.of ? of(x.on, x.of) : '—'}</b><small>أيام نشطة</small><em>${x.todayOn ? 'والنهارده كمان' : 'النهارده لسه'}</em></span>
        ${x.cmp ? `<span><b class="pd-num">${of(x.up, x.cmp)}</b><small>حاجات اتحسنت</small><em>في يومك</em></span>` : '<span><b class="pd-num">—</b><small>يومك</small><em>لسه من غير مقارنة</em></span>'}
      </div>`;
  return `<section class="pd-box dir-hero" aria-label="الخلاصة">
      <p class="pd-lb">الخلاصة، من ${shortDate(d.rk.keys[0])} لـ ${shortDate(d.today)}</p>
      <h2 class="pd-big">${esc(x.title)}</h2>
      ${facts}${decideRow(x.decide, d.today, d.ps.length)}
    </section>`;
}

// ---------- الأيام ----------
/** سطر أسامي الأيام. ١٤ يوم: الجمعة والنهارده بس مكتوبين، وأكتر من كده كل عمود أسبوع. */
function dayHead(cols, keys, first = '') {
  const day = (k) => fmtNum(+k.slice(8));
  const lb = (c) => (c.weekly ? (c.k === c.to ? day(c.k) : `${day(c.k)}–${day(c.to)}`)
    : keys.length <= 7 || dow(c.k) === 5 || c.now ? LETTER[dow(c.k)] : '');
  return `<div class="pd-g pd-gh" aria-hidden="true"><small>${first}</small><span class="pd-c${many(cols)}">${cols.map((c) => `<i class="${c.now ? 't' : ''}">${lb(c)}</i>`).join('')}</span><span></span></div>`;
}
/** أكتر من ٧ أعمدة: المسافات بينهم بتصغر عشان يتساعوا. */
const many = (cols) => (cols.length > 7 ? ' many' : '');
const nameOf = (c, today) => (c.weekly ? `من ${shortDate(c.k)}` : c.k === today ? 'النهارده' : WEEK_DAYS[dow(c.k)]);
const sum = (a) => a.reduce((x, y) => x + y, 0);

function openBtn(key, open, label) {
  return `<button type="button" class="pd-all" data-act="dirlist" data-v="${key}" aria-expanded="${!!open}">${label}${ic(P.chev)}</button>`;
}

// ---------- المشاريع ----------
function projHtml(d, s, open) {
  // المقفول بيظهر بس لو اتعمل فيه حاجة في المدة نفسها (اللي قبلها بتدخل في المقارنة فوق بس)
  const rows = [...d.ps, ...d.closed.filter((p) => p.added)];
  const title = pdHead('المشاريع', fillName(moveLine(d)));
  if (!rows.length) return `${title}<section class="pd-pan pd-no">شغّل مشروع من «الخطة»، وخطواته هتظهر هنا يوم بيوم.</section>`;
  const { keys } = d.rk;
  const cols = colsOf(keys);
  let half = false; // يوم فيه حد أدنى من غير خطوة: نص خانة، وسطر يشرحها لو موجودة بس
  const body = rows.map((p) => {
    if (p.kind === 'num') { // بيتعدّ برقم مش بخطوات: مالوش أيام، فشريط وصلت فين
      return `<div class="pd-p"><b><bdi>${esc(p.t)}</bdi></b><div class="pd-g"><span class="pd-last">من تسجيلك</span><span class="pd-pb"><i style="width:${p.total ? Math.min(100, (p.cur / p.total) * 100) : 0}%"></i></span><span class="pd-v"><b>${nz(p.cur)}</b><em>من ${fmtNum(p.total)}</em></span></div></div>`;
    }
    const last = p.st === 'closed' ? (p.was === 'done' ? 'خلص' : 'مجمّد')
      : p.rest == null ? 'لسه' : p.rest === 0 ? 'النهارده' : p.rest === 1 ? 'امبارح' : `من ${daysW(p.rest)}`;
    const said = [];
    const cells = cols.map((c) => {
      const n = sum(c.ix.map((i) => p.perDay[i] || 0));
      const on = n || c.ix.some((i) => p.minOn[i]);
      const dark = c.ix.every((i) => keys[i] < DONE_ON_FROM); // الخطوات مكانش ليها يوم: مش «ماعملتش»
      if (on && !n) half = true;
      if (on) said.push(`${nameOf(c, d.today)} ${n ? nz(n) : 'حد أدنى'}`);
      return `<i class="${n ? 'on' : on ? 'half' : dark ? 'nd' : c.now ? 't' : ''}">${n > 1 && cols.length <= 7 ? fmtNum(n) : ''}</i>`;
    }).join('');
    const val = `<b class="${p.added ? 'ok' : 'z'}">${p.added ? `<bdi dir="ltr">+${fmtNum(p.added)}</bdi>` : 'صفر'}</b>`;
    return `<div class="pd-p"><b><bdi>${esc(p.t)}</bdi></b><div class="pd-g"><span class="pd-last${p.st === 'still' ? ' w' : ''}">${last}</span><span class="pd-c box${many(cols)}" role="img" aria-label="${esc(said.length ? said.join('، ') : 'مفيش خطوات في المدة دي')}">${cells}</span><span class="pd-v">${val}</span></div></div>`;
  }).join('');
  const done = finishedIn(s, keys);
  const list = open && done.length > 1 ? `<ul class="pd-list">${done.map((x) => `<li><small>${shortDate(x.k)}</small><span><b><bdi>${esc(x.t)}</bdi></b><small><bdi>${esc(x.p)}</bdi></small></span></li>`).join('')}</ul>` : '';
  const fin = done.length ? `<div class="pd-fin"><span>آخر حاجة خلصت: <b><bdi>${esc(done[0].t)}</bdi></b></span>${done.length > 1 ? openBtn('fin', open, `كل الـ ${fmtNum(done.length)}`) : ''}</div>${list}` : '';
  return `${title}<section class="pd-pan" aria-label="المشاريع يوم بيوم">${dayHead(cols, keys, 'آخر حركة')}${body}${half ? '<p class="pd-key" aria-hidden="true"><span><i class="k half"></i>حد أدنى من غير خطوة</span></p>' : ''}${fin}</section>`;
}

// ---------- يومك ----------
const LINE = { sleep: 'sleepTarget', phone: 'screenLimit', work: 'workTarget' };
const mean = (a) => { const v = a.filter((x) => x != null); return v.length ? sum(v) / v.length : null; };

function barRow(r, d, cols) {
  const { cfg, today } = d;
  const { keys } = d.rk;
  const lim = LINE[r.id] ? cfg[LINE[r.id]] : null;
  const seen = r.series.filter((x) => x != null);
  const top = r.id === 'prayers' ? 5 : r.id === 'habits' ? Math.max(1, r.of || 0, ...seen) : Math.max(lim || 0, 0.5, ...seen) * 1.12;
  const txt = (v) => (v == null ? '—' : r.unit === 'n' ? (v && v < 1 ? 'أقل من ١' : nz(Math.round(v * 10) / 10)) : hv(v));
  const said = [];
  const bars = cols.map((c) => {
    // متوسط الأسبوع من غير النهارده (لسه ماخلصش)، والنوم بتاع النهارده خلص فبيدخل
    const v = c.weekly ? mean(c.ix.filter((i) => keys[i] !== today || r.id === 'sleep').map((i) => r.series[i])) : r.series[c.ix[0]];
    said.push(`${nameOf(c, today)} ${v == null ? 'مش متسجل' : txt(v)}`);
    if (v == null) return '<i class="nd"></i>';
    const now = c.now && r.id !== 'sleep';
    const st = stateOf(r.id, v, cfg);
    return `<i class="${now ? 'now' : st === 'over' ? 'over' : st === 'ok' ? 'ok' : ''}" style="height:${Math.min(100, Math.max(8, Math.round((v / top) * 100)))}%"></i>`;
  }).join('');
  const sub = r.id === 'phone' ? `الحد ${fmtNum(r.target)}` : r.id === 'learn' ? 'ساعات' : r.unit === 'h' ? `المطلوب ${fmtNum(r.target)}` : `من ${fmtNum(r.id === 'habits' ? r.of : 5)}`;
  const was = r.prev == null ? '' : `<em class="${r.trend === 'better' ? 'ok' : r.trend === 'worse' ? 'w' : ''}">${r.trend && r.trend !== 'same' ? ic(r.v > r.prev ? P.up : P.down) : ''}كان ${txt(r.prev)}</em>`;
  return `<div class="pd-g pd-r"><span class="pd-n"><b>${esc(r.name)}</b><small>${sub}</small></span><span class="pd-c bar${many(cols)}" role="img" aria-label="${esc(said.join('، '))}">${bars}${lim ? `<s style="bottom:${Math.round((lim / top) * 100)}%"></s>` : ''}</span><span class="pd-v"><b>${txt(r.v)}</b>${was}</span></div>`;
}

/** الصحيان: نقطة لكل يوم (في معادك، أو لأ، أو مش متسجل)، ولو العمود أسبوع فعدد الأيام. اليوم اللي مااتسجلش مابيتحسبش. */
function wakeRow(d, cols) {
  const at = new Map(d.days.map((x) => [x.key, x.data?.wake]));
  const said = [];
  const cells = cols.map((c) => {
    const vs = c.ix.map((i) => wakeVerdict(at.get(d.rk.keys[i]), d.cfg.sleepWake)).filter(Boolean);
    const on = vs.filter((v) => v.state === 'on').length;
    said.push(`${nameOf(c, d.today)} ${!vs.length ? 'مش متسجل' : c.weekly ? `${nz(on)} من ${fmtNum(vs.length)}` : on ? 'في معادك' : 'مش في معادك'}`);
    return c.weekly ? `<em>${vs.length ? nz(on) : '—'}</em>` : `<i class="${!vs.length ? 'nd' : on ? 'on' : ''}"></i>`;
  }).join('');
  const { on, of } = d.wake;
  return `<div class="pd-g pd-r"><span class="pd-n"><b>الصحيان</b><small>معادك ${fmtRemTime(d.cfg.sleepWake).replace(/ ص$/, '')}</small></span><span class="pd-c wak${many(cols)}" role="img" aria-label="${esc(said.join('، '))}">${cells}</span><span class="pd-v"><b>${of ? nz(on) : '—'}</b>${of ? `<em>من ${fmtNum(of)}</em>` : ''}</span></div>`;
}

function lifeHtml(d) {
  const line = lifeLine(d.rows);
  if (!line && !d.wake.of && !d.rows.some((r) => r.series.some((v) => v != null))) return `${pdHead('يومك', 'لسه مفيش تسجيل في المدة دي')}<section class="pd-pan pd-no">سجّل نومك أو كام ساعة من يومك، والرسمة هتبدأ من هنا.</section>`;
  const { keys } = d.rk;
  const cols = colsOf(keys);
  const last = cols.at(-1).weekly ? '<span>العمود متوسط أسبوع</span>' : '<span><i class="k now"></i>النهارده لسه</span>';
  return `${pdHead('يومك', esc(line || 'لسه بدري على المتوسط'))}<section class="pd-pan" aria-label="يومك يوم بيوم">${dayHead(cols, keys)}${d.rows.map((r) => barRow(r, d, cols)).join('')}${wakeRow(d, cols)}
      <p class="pd-key" aria-hidden="true"><span><i class="k ok"></i>في المطلوب</span><span><i class="k"></i>باقي الأيام</span><span><i class="k over"></i>فوق الحد</span>${last}</p></section>`;
}

// ---------- تجربة الأسبوع ----------
const CELL_TXT = { done: ic(P.check), no: 'لأ', '': '', future: '' };
const CELL_NAME = { done: 'اتعملت', no: 'لأ', '': 'ماتسجلتش', future: 'لسه' };
const RULE_PH = ['مثلاً: الموبايل بره الأوضة من ١٠ بالليل', 'مثلاً: فيديو eCIR قبل الضهر', 'مثلاً: صفحة حفظ بعد الفجر'];
/** ٧ خانات من السبت: دوسة بتعلّم «اتعملت»، والتانية «لأ»، والتالتة بترجّعها فاضية. */
function weekCells(r, rn, today) {
  return `<div class="pd-7">${r.cells.map((c, i) => {
    const k = rn.keys[i];
    const lbl = `${WEEK_DAYS[(i + 6) % 7]}${k === today ? ' (النهارده)' : ''}: ${CELL_NAME[c]}`;
    return c === 'future' ? `<span class="future" aria-label="${lbl}">${DAY_LETTER[i]}</span>`
      : `<button type="button" class="${c}${k === today ? ' t' : ''}" data-act="rvtick" data-k="${k}" data-i="${r.i}" aria-label="${lbl}">${c ? CELL_TXT[c] : DAY_LETTER[i]}</button>`;
  }).join('')}</div>`;
}
const ruleIn = (label, i, sat, ph) => `<label class="f"><span class="lbl">${label}</span><input class="fld" data-rvr="${i}" data-sat="${sat}" placeholder="${esc(ph)}" maxlength="80" autocomplete="off"></label>`;

/**
 * الحكم في العنوان، والأيام تحته (بتتعلّم بدوسة)، وبعدها قرار واحد: كمّلها ولا غيّرها.
 * «غيّرها» بتفتح اقتراحات من أرقامك وخانة للأسبوع الجاي: التجربة الحالية بتفضل بعلاماتها لحد الجمعة، فالنتيجة ماتتنسبش لغيرها.
 */
function expHtml(d, sg, editing) {
  const { rn, today } = d;
  const { ex, line, next, ask } = experimentNow(rn, d.days, today);
  const sat = weekStart(today);
  const ideas = (label) => sg.map((x) => `<div class="pd-idea"><span><b><bdi>${esc(x.act)}</bdi></b><small><bdi>${esc(x.why)}</bdi></small></span><button type="button" class="pd-btn q" data-act="dirrule" data-t="${esc(x.rule)}">${label}</button></div>`).join('');
  if (!ex) {
    const write = editing || !sg.length;
    return `${pdHead('تجربة الأسبوع', next ? `الأسبوع الجاي: <bdi>${esc(next)}</bdi>` : 'جرّب حاجة واحدة صغيرة أسبوع', '', 'dir-rules')}<section class="pd-pan pd-exp">
        ${ideas('جرّبها')}${write ? ruleIn(sg.length ? 'أو اكتب تجربتك' : 'حاجة صغيرة ليها ميعاد ومكان', 0, rn.src, RULE_PH[0]) : openEdit('اكتب واحدة بنفسك', false)}</section>`;
  }
  const same = next === ex.t;
  const status = same ? `<p class="pd-calm">${ic(P.check)}<span>هتكمّل معاك الأسبوع الجاي</span></p>`
    : next ? `<p class="pd-calm q"><span>الأسبوع الجاي: <b><bdi>${esc(next)}</bdi></b></span></p>` : '';
  const old = ex.extra.map((r) => `<b class="pd-et sm"><bdi>${esc(r.t)}</bdi></b>${weekCells(r, rn, today)}`).join('');
  const edit = editing ? `<div class="pd-edit">${ideas('الأسبوع الجاي')}
        ${ruleIn('الأسبوع الجاي أجرّب', 0, sat, RULE_PH[0])}
        ${Array.from({ length: NEXT_RULES }, (_, i) => (rn.next[i]?.trim() ? ruleIn(i ? `القاعدة ${fmtNum(i + 1)}` : 'صحّح كلام التجربة الحالية', i, rn.src, RULE_PH[i]) : '')).join('')}</div>` : '';
  const keep = ask && !next && !ex.change ? '<button type="button" class="pd-btn" data-act="expkeep">كمّلها أسبوع كمان</button>' : '';
  return `${pdHead('تجربة الأسبوع', esc(line), ex.none ? `${daysW(ex.none)} من غير علامة` : '', 'dir-rules')}<section class="pd-pan pd-exp">
      <b class="pd-et"><bdi>${esc(ex.t)}</bdi></b>${weekCells({ i: ex.i, cells: ex.cells }, rn, today)}${status}
      <div class="pd-two${keep ? '' : ' one'}">${keep}<button type="button" class="pd-btn${ex.change ? '' : ' q'}" data-act="diredit" aria-expanded="${!!editing}">${editing ? 'تمام' : 'غيّرها'}</button></div>${edit}${old}</section>`;
}
const openEdit = (label, open) => `<button type="button" class="pd-all" data-act="diredit" aria-expanded="${open}">${label}${ic(P.chev)}</button>`;

// ---------- أهم حاجة حصلت ----------
function momHtml(d, open) {
  const list = momentsIn(d.days, d.rk.keys);
  if (!list.length) return '';
  const all = open && list.length > 1 ? `<section class="pd-pan"><ul class="pd-list">${list.map((m) => `<li><small>${shortDate(m.k)}</small><span><bdi>${esc(m.t)}</bdi></span></li>`).join('')}</ul></section>` : '';
  return `${pdHead('أهم حاجة حصلت', `<bdi>${esc(list[0].t)}</bdi>`)}${list.length > 1 ? openBtn('mom', open, `كل الـ ${fmtNum(list.length)}`) : ''}${all}`;
}

// ---------- التفاصيل ----------
function phoneHtml(ph, names) {
  if (!ph.total) return `<p class="rv-key">مفيش «${esc(names.p)}» متسجل في المدة دي.</p>`;
  const max = Math.max(...ph.byHour);
  const bars = ph.byHour.map((v) => {
    const pct = v ? Math.max(4, (v / max) * 100) : 0;
    const pk = v === max ? `<b style="bottom:calc(${pct}% + 2px)">${fmtNum(v)}</b>` : '';
    return `<div class="rv-bar${v ? '' : ' zero'}">${pk}<i style="height:${pct}%"></i></div>`;
  }).join('');
  const xs = ph.hours.map((h, i) => `<span>${i % 3 === 0 ? fmtHour(h) : ''}</span>`).join('');
  const per = ph.periods.map((p) => `<div class="rv-line"><span>${esc(p.name)}<small>${esc(p.hint)}</small></span><b>${hrs(p.hours)}</b><span class="rv-pct">${p.pct ? `${fmtNum(p.pct)}٪` : ''}</span></div>`).join('');
  // المتوسط والحد مكانهم «يومك» فوق: رقمين للحاجة الواحدة في صفحة واحدة بيلخبطوا
  return `<p class="rv-key">${fmtNum(ph.latePct)}٪ منه بعد ٥ العصر. أكتر ساعة: ${esc(fmtHour(ph.peak))}.</p>
    <div class="rv-bars" role="img" aria-label="${esc(`ساعات ${names.p} في كل ساعة من اليوم، المدة كلها`)}">${bars}</div>
    <div class="rv-bx" aria-hidden="true">${xs}</div>
    <div class="rv-lines">${per}</div>`;
}

/**
 * العادات يوم بيوم (2026-12-09، كانت شريط لكل عادة): خانة لكل يوم زي «قواعدك»، فتشوف مين بيثبت ومين بيقع،
 * والعدد آخر الصف من المدة كلها. hg = آخر ١٤ يوم بس لو المدة أطول (الخانات بتبقى أرفع من إنها تتشاف).
 * ومفيش «X عادة في اليوم» هنا: هو نفس رقم العادات في «يومك».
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
  return `${pdHead('مراجعة الجمعة', thisWeek ? 'تقرير الأسبوع ده جاهز' : 'تقرير الأسبوع لسه', 'ربع ساعة', 'fri-sec')}
    <section class="panel rv-grp fri-rev" aria-label="مراجعة الجمعة">
      ${lastRow}
      ${ask}
      <div class="j-friday"><button type="button" class="life-link" data-act="life">راجع حياتك${ic(P.chev)}</button>
        <button type="button" class="life-link" data-act="jnew">اكتب اللي في بالك</button></div>
    </section>
    ${openDecisionRows(decisions)}`;
}

/**
 * الصفحة كلها. dc = { range, today, days, loaded, editing, more, lists: { fin, mom }, friday, decisions }.
 * خانات التجربة مالهاش value هنا: syncDirection بيملاها بعد الرسم، عشان الصفحة ماتترسمش تاني وإنت بتكتب.
 */
export function renderDirection(s, dc) {
  const { today, days } = dc;
  const seg = `<div class="seg-top seg-top3 dir-rng" role="tablist" aria-label="المدة">${RANGES.map(([v, l]) => `<button type="button" role="tab" class="${dc.range === v ? 'on' : ''}" data-act="dirrange" data-v="${v}" aria-selected="${dc.range === v}">${esc(l)}</button>`).join('')}</div>`;
  if (!dc.loaded) return `${seg}<p class="empty-s">بيحمّل الأيام…</p>`;
  const d = gather({ ...s, today }, days, dc.range);
  const { cfg, rk } = d;
  const names = groupNames(cfg);
  const ph = phoneWeek(days, null, cfg, weekMap(days, null, cfg, rk.keys));
  const hb = weekHabits(days, null, cfg, today, rk.keys);
  // الاقتراحات بتظهر بس لما تدوس «غيّرها» أو لو مفيش تجربة، فاللي بيقرا بيشوف قرار واحد مش قايمة نصايح
  const still = d.ps.filter((p) => p.st === 'still').map((p) => ({ ...p, state: 'stopped' }));
  const sg = suggestions(still, d.rows, ph, cfg, hb, energyPeak(days, { today, settings: cfg })).filter((x) => x.rule);
  const lists = dc.lists || {};
  const long = rk.keys.length > 14;
  return `${seg}
    ${sumBox(d)}
    ${dow(today) === 5 ? fridayHtml(dc.friday, today, dc.decisions) : ''}
    ${projHtml(d, s, lists.fin)}
    ${lifeHtml(d)}
    ${expHtml(d, sg.slice(0, d.rn.rules.length ? 2 : 1), dc.editing)}
    ${momHtml(d, lists.mom)}
    ${detailsHtml(dc.more, detailLine(ph, hb, names), () => {
      const hg = long ? weekHabits(days, null, cfg, today, rk.keys.slice(-14)) : hb;
      const group = (body) => `<section class="panel rv-grp">${body}</section>`;
      return `${pdHead(esc(names.p), ph.total ? `${hrs(ph.total)} في المدة كلها` : 'مفيش تسجيل')}
        ${group(phoneHtml(ph, names))}
        ${pdHead('العادات', hb.total ? `${habitsWord(hb.total)} شغّالة` : 'مفيش عادات شغّالة', long ? 'الخانات آخر ١٤ يوم' : '')}
        ${group(habitsHtml(hb, hg, today))}`;
    })}`;
}

/** سطر «التفاصيل» وهي مقفولة بيقول أهم حاجتين جواها، فغالباً مش محتاج تفتحها. */
function detailLine(ph, hb, names) {
  const best = [...hb.rows].sort((a, b) => b.done - a.done)[0];
  const bits = [ph.peak == null ? '' : `أكتر ${names.p} الساعة ${fmtHour(ph.peak)}`, best?.done ? `أثبت عادة ${best.n}` : ''].filter(Boolean);
  return bits.join('، و') || `${names.p} في كل ساعة، والعادات يوم بيوم`;
}

/** التفاصيل مقفولة تحت سطر واحد: التشتيت في كل ساعة، والعادات يوم بيوم. للي عايز يدوّر على السبب. */
function detailsHtml(open, line, body) {
  const btn = `<button class="pd-more" type="button" data-act="dirmore" aria-expanded="${!!open}"><span><b>التفاصيل</b><small>${esc(line)}</small></span>${ic(P.chev)}</button>`;
  return open ? `${btn}${body()}` : btn;
}

/** يملا خانات التجربة من المتسجل (الأسبوع ده من rulesNow، والأسبوع الجاي من السبت بتاعه)، إلا الخانة اللي إنت بتكتب فيها. */
export function syncDirection(root, days, today) {
  if (!root) return;
  const { next, src } = rulesNow(days, today);
  const active = document.activeElement;
  for (const el of root.querySelectorAll('[data-rvr]')) {
    const i = +el.dataset.rvr;
    if (el !== active) el.value = (el.dataset.sat === src ? next[i] : days.find((x) => x.key === el.dataset.sat)?.data?.rvw?.next?.[i]) || '';
  }
}
