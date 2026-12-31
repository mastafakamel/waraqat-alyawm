// views/direction.js — تاب «اتجاهي»: حصل إيه الفترة اللي فاتت، ومحتاج أقرر إيه؟ في أقل من نص دقيقة (2026-12-25).
// كل قسم عنوانه هو خلاصته، والرسمة تحته هي الدليل. فاللي قرا العناوين بس عرف كل حاجة:
// ١. الصندوق: جملة، وعملت كام خطوة في كام يوم، ونفس القرار اللي في «الخطة».
// ٢. يومك: الأبعد عن المطلوب مفتوح برسمة كبيرة، والباقي صفوف بتتفتح مكانه بدوسة.
// ٣. حصل إيه: المشاريع يوم بيوم، وأهم لحظة وآخر خطوة. ٤. تجربة الأسبوع. ٥. مراجعة الجمعة (يوم الجمعة بس).
// وفي الآخر التفاصيل مقفولة تحت سطر: وقتك بين المدتين، والتشتيت في كل ساعة، والعادات يوم بيوم.
// التوقّع والمعاد مكانهم «الخطة» بس. والحساب كله في summary.js (والأرقام من direction.js وweek.js).

import { fmtNum, fmtHour, shortDate, durAr, wakeVerdict, fmtRemTime, addDays, timeByCat, avgOf, periodsFor } from '../logic.js';
import { NEXT_RULES, groupNames, weekMap, phoneWeek, weekHabits, weekStart } from '../week.js';
import { RANGES, shortName, rulesNow, suggestions, stateOf, DONE_ON_FROM } from '../direction.js';
import {
  nz, daysW, stepsW, gather, colsOf, dirSummary, finishedIn, momentsIn, experimentNow, loadOf, loadLine, dueLine, dayItems, dayLine, dirHead, hm,
} from '../summary.js';
import { energyPeak, dayEnergy } from '../state.js';
import { openDecisionRows } from './journal-ai.js';
import { pdHead } from './plan.js';
import { esc, ic, P } from '../ui.js';

const WEEK_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const DAY_LETTER = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']; // من السبت (خانات القواعد)
const LETTER = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']; // بـ getDay() (الأحد = ٠)
const dow = (k) => new Date(`${k}T12:00:00`).getDay();
// أقل من ساعة بالدقايق، والصفر بالكلام (DESIGN.md: «٠» شكله نقطة)
const hrs = (n) => (!n ? 'صفر' : n < 1 ? durAr(Math.round(n * 60)) : `${fmtNum(n)} س`);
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

// ---------- الصندوق: الخلاصة ----------
/** المدة: الرقم كبير والوحدة صغيرة جنبه. */
const dur = (v) => { if (!v) return 'صفر'; const { h, m } = hm(v); return `${h ? `${fmtNum(h)}<u>س</u>` : ''}${m ? `${h ? ' ' : ''}${fmtNum(m)}<u>د</u>` : ''}` || '٥<u>د</u>'; };
const trendIc = (r) => (!r.trend || r.trend === 'same' || r.prev == null ? '' : `<i class="tr ${r.trend === 'better' ? 'ok' : ''}">${ic(r.v > r.prev ? P.up : P.down)}</i>`);

/** القرار: نفس الجملة ونفس المشروع اللي في «الخطة». الأخضر بيظهر بس لما مفيش حد متأخر. */
function decideRow(l, d) {
  const p = l.pick;
  if (p) {
    return `<div class="pd-dec"><span><small>${l.heavy && l.n > 1 ? 'ابدأ بقرار واحد' : 'محتاج قرارك'}</small><b><bdi>${esc(p.short)}</bdi></b><small class="mu">${esc(l.heavy ? `${l.n === 1 ? 'معاده' : 'كل المواعيد'} ${loadLine(l)}` : dueLine(p, d.today).t)}</small></span>
      <button type="button" class="pd-btn" data-act="decide" data-id="${esc(p.id)}" aria-label="قرّر في ${esc(p.t)}">قرّر${ic(P.chev)}</button></div>`;
  }
  if (!d.ps.length) return '';
  if (l.late.length) return `<p class="pd-calm q"><span>${l.heavy ? 'خدت قرار في المواعيد الأسبوع ده' : l.late.length === 1 ? 'مشروع واحد محتاج يزوّد شوية' : 'المشاريع محتاجة تزوّد شوية'}، والتفاصيل في «الخطة»</span></p>`;
  return `<p class="pd-calm">${ic(P.check)}<span>مفيش مشروع محتاج قرار</span></p>`;
}

function sumBox(d, l, day) {
  const x = dirSummary(d);
  const cmp = x.prev == null || (!x.added && !x.prev) ? '' : `<em class="${x.added > x.prev ? 'ok' : ''}">${x.added > x.prev ? ic(P.up) : x.added < x.prev ? ic(P.down) : ''}كانوا ${nz(x.prev)}</em>`;
  // رقمين بس: عملت قد إيه، وفي كام يوم. أبعد حاجة في يومك رسمتها تحت على طول، فمابتتكررش هنا
  const facts = !d.ps.length && !d.closed.length ? '' : `<div class="pd-3 two">
        <span><b class="pd-num">${nz(x.added)}</b><small>${x.added === 1 || x.added > 10 ? 'خطوة خلصت' : 'خطوات خلصت'}</small>${cmp}</span>
        <span><b class="pd-num">${x.of ? (x.on ? `${fmtNum(x.on)} <u>من ${fmtNum(x.of)}</u>` : 'صفر') : '—'}</b><small>أيام اتحركت فيها</small><em>${x.todayOn ? 'والنهارده كمان' : 'النهارده لسه'}</em></span>
      </div>`;
  return `<section class="pd-box dir-hero" aria-label="الخلاصة">
      <p class="pd-lb">الخلاصة، من ${shortDate(d.rk.keys[0])} لـ ${shortDate(d.today)}</p>
      <h2 class="pd-big">${esc(dirHead(d, x, l, day.first))}</h2>
      ${facts}${decideRow(l, d)}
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

// ---------- «حصل إيه» ----------
/** المشاريع يوم بيوم (مين اتحرّك وإمتى)، وتحتهم أهم لحظة وآخر خطوة. القايمة كلها بتتفتح يوم بيوم. */
function doneHtml(d, s, open) {
  const rows = [...d.ps.filter((p) => p.kind !== 'num'), ...d.closed.filter((p) => p.added)];
  const { keys } = d.rk;
  const cols = colsOf(keys);
  const x = dirSummary(d);
  const stepDays = keys.filter((k, i) => rows.some((p) => p.perDay[i])).length; // أيام الخطوات نفسها، والنهارده معاهم
  const line = !x.added ? 'مفيش خطوات في المدة دي' : `${stepsW(x.added)}${stepDays ? ` في ${daysW(stepDays)}` : ''}`;
  let half = false; // يوم فيه حد أدنى من غير خطوة: نص خانة، وسطر يشرحها لو موجودة بس
  const body = rows.map((p) => {
    const said = [];
    const cells = cols.map((c) => {
      const n = sum(c.ix.map((i) => p.perDay[i] || 0));
      const on = n || c.ix.some((i) => p.minOn[i]);
      const dark = c.ix.every((i) => keys[i] < DONE_ON_FROM); // الخطوات مكانش ليها يوم: مش «ماعملتش»
      if (on && !n) half = true;
      if (on) said.push(`${nameOf(c, d.today)} ${n ? nz(n) : 'حد أدنى'}`);
      return `<i class="${n ? 'on' : on ? 'half' : dark ? 'nd' : c.now ? 't' : ''}">${n > 1 && cols.length <= 7 ? fmtNum(n) : ''}</i>`;
    }).join('');
    return `<div class="pd-g hp"><b><bdi>${esc(p.short)}</bdi></b><span class="pd-c box${many(cols)}" role="img" aria-label="${esc(said.length ? said.join('، ') : 'مفيش خطوات في المدة دي')}">${cells}</span><span class="hp-n${p.added ? '' : ' z'}">${p.added ? stepsW(p.added) : 'صفر'}</span></div>`;
  }).join('');
  const done = finishedIn(s, keys);
  const moms = momentsIn(d.days, keys);
  const all = [...moms.map((m) => ({ k: m.k, t: m.t, p: 'أهم حاجة في اليوم' })), ...done].sort((a, b) => b.k.localeCompare(a.k));
  const li = (it, p) => `<li><small>${shortDate(it.k)}</small><span><b><bdi>${esc(it.t)}</bdi></b><small><bdi>${esc(p || it.p)}</bdi></small></span></li>`;
  const short = [moms[0] && li(moms[0], 'أهم حاجة في اليوم'), done[0] && li(done[0], `آخر خطوة، ${shortName(done[0].p)}`)].filter(Boolean);
  const list = all.length ? `<ul class="pd-list">${open ? all.map((it) => li(it)).join('') : short.join('')}</ul>${all.length > short.length ? openBtn('fin', open, open ? 'الأهم بس' : `كل اللي حصل (${fmtNum(all.length)})`) : ''}` : '';
  if (!rows.length && !list) return `${pdHead('حصل إيه', line)}<section class="pd-pan pd-no">شغّل مشروع من «الخطة»، وخطواته هتظهر هنا يوم بيوم.</section>`;
  return `${pdHead('حصل إيه', line)}<section class="pd-pan" aria-label="المشاريع يوم بيوم">${rows.length ? `${dayHead(cols, keys, '')}${body}` : ''}${half ? '<p class="pd-key" aria-hidden="true"><span><i class="k half"></i>حد أدنى من غير خطوة</span></p>' : ''}${list}</section>`;
}

// ---------- يومك ----------
const LINE = { sleep: 'sleepTarget', phone: 'screenLimit', work: 'workTarget' };
const mean = (a) => { const v = a.filter((x) => x != null); return v.length ? sum(v) / v.length : null; };
/** قيمة كل عمود وحالته (في المطلوب، فوق الحد، النهارده لسه، مش متسجل). */
function colVals(r, d, cols) {
  const { cfg, today } = d;
  const { keys } = d.rk;
  if (r.kind === 'w') {
    const at = new Map(d.days.map((x) => [x.key, x.data?.wake]));
    return cols.map((c) => {
      const vs = c.ix.map((i) => wakeVerdict(at.get(keys[i]), cfg.sleepWake)).filter(Boolean);
      const on = vs.filter((v) => v.state === 'on').length;
      return { c, v: vs.length ? on : null, of: vs.length, off: c.weekly ? null : vs[0]?.diff ?? null, t: c.weekly ? null : at.get(keys[c.ix[0]]), st: !vs.length ? 'nd' : on === vs.length ? 'ok' : '' };
    });
  }
  return cols.map((c) => {
    // متوسط الأسبوع من غير النهارده (لسه ماخلصش)، والنوم بتاع النهارده خلص فبيدخل
    const v = c.weekly ? mean(c.ix.filter((i) => keys[i] !== today || r.id === 'sleep').map((i) => r.series[i])) : r.series[c.ix[0]];
    const st = v == null ? 'nd' : c.now && r.id !== 'sleep' ? 'now' : stateOf(r.id, v, cfg);
    return { c, v, st: st === 'attn' ? '' : st };
  });
}
const valHtml = (r) => (r.sumOf ? `${nz(r.sumOf.n)} <u>من ${fmtNum(r.sumOf.of)}</u>` : r.v == null ? '—' : r.kind === 'h' ? dur(r.v) : nz(Math.round(r.v * 10) / 10));
const said = (r, vals, d) => vals.map(({ c, v, t }) => `${nameOf(c, d.today)} ${v == null ? 'مش متسجل' : r.kind === 'h' ? durAr(v * 60) : r.kind === 'w' ? (t ? fmtRemTime(t) : nz(v)) : nz(Math.round(v * 10) / 10)}`).join('، ');

/** الأيام صغيرة في الصف: خانة بلون الحالة للي ليه مطلوب، وعمود بطوله للي مالوش (لون واحد مابيقولش حاجة). */
function mini(r, vals, cols) {
  const plain = r.id === 'learn' || r.id === 'habits';
  const top = Math.max(0.1, ...vals.map((x) => x.v || 0));
  return `<span class="dy-m${many(cols)}${plain ? ' bars' : ''}" aria-hidden="true">${vals.map((x) => `<i class="${x.st}"${plain && x.v != null ? ` style="height:${Math.max(3, Math.round((x.v / top) * 18))}px"` : ''}></i>`).join('')}</span>`;
}

/** الحاجة المفتوحة: رسمة كبيرة، والقيمة فوق كل عمود، وخط المطلوب مكتوب عليه رقمه. */
function bigChart(r, vals, d, cols) {
  const lab = cols.length <= 7;
  const days = `<div class="dy-x" aria-hidden="true">${cols.map((c) => `<i class="${c.now ? 't' : ''}">${c.weekly ? fmtNum(+c.k.slice(8)) : lab || dow(c.k) === 5 || c.now ? LETTER[dow(c.k)] : ''}</i>`).join('')}</div>`;
  if (r.kind === 'w' && !cols.at(-1).weekly) {
    // الصحيان بالساعة نفسها: النقطة فوق الخط = بعد معادك، وكل ما تعلى كل ما اتأخرت
    const off = vals.map((x) => x.off);
    const hi = Math.max(60, ...off.filter((x) => x != null)) + 10;
    const lo = Math.min(-30, ...off.filter((x) => x != null)) - 10;
    const y = (m) => ((m - lo) / (hi - lo)) * 100;
    return `<div class="dy-ch w${many(cols)}" role="img" aria-label="${esc(said(r, vals, d))}"><div class="dy-b">${vals.map((x, i) => `<span class="${x.st}">${off[i] == null ? '<b>—</b>' : `<i style="bottom:${y(off[i])}%">${lab ? `<b>${fmtRemTime(x.t).replace(/ [صم]$/, '')}</b>` : ''}</i>`}</span>`).join('')}<s style="bottom:${y(0)}%"><em>معادك</em></s></div>${days}</div>`;
  }
  if (r.kind === 'w') return `<div class="dy-ch wk" role="img" aria-label="${esc(said(r, vals, d))}"><div class="dy-b">${vals.map((x) => `<span><b>${x.v == null ? '—' : `${nz(x.v)} من ${fmtNum(x.of)}`}</b></span>`).join('')}</div>${days}</div>`;
  const lim = LINE[r.id] ? d.cfg[LINE[r.id]] : null;
  const seen = r.series.filter((x) => x != null);
  const top = (r.id === 'prayers' ? 5 : r.id === 'habits' ? Math.max(1, r.of || 0, ...seen) : Math.max(lim || 0, 0.5, ...seen)) * 1.02;
  const one = (v) => (!v ? 'صفر' : r.kind === 'h' ? (v < 1 ? `${fmtNum(Math.round(v * 60))}د` : fmtNum(Math.round(v * 10) / 10)) : nz(Math.round(v)));
  const bars = vals.map(({ v, st }) => `<span class="${st}">${v == null ? '<b>—</b>' : `${lab ? `<b>${st === 'now' ? 'لسه' : one(v)}</b>` : ''}<i style="height:${Math.max(4, Math.round((v / top) * 100))}%"></i>`}</span>`).join('');
  return `<div class="dy-ch${cols.length > 7 ? ' many' : ''}" role="img" aria-label="${esc(said(r, vals, d))}"><div class="dy-b">${bars}${lim ? `<s style="bottom:${(lim / top) * 100}%"><em>${r.id === 'phone' ? 'الحد' : 'المطلوب'} ${fmtNum(lim)}</em></s>` : ''}</div>${days}</div>`;
}

function lifeHtml(d, day, pick) {
  const { items, first } = day;
  if (!items.some((x) => x.far > -2)) return `${pdHead('يومك', 'لسه مفيش تسجيل في المدة دي')}<section class="pd-pan pd-no">سجّل نومك أو كام ساعة من يومك، والرسمة هتبدأ من هنا.</section>`;
  const { keys } = d.rk;
  const cols = colsOf(keys);
  const openId = pick ?? (first || items[0]).id;
  const span = keys.length === 7 ? 'الأسبوع اللي قبله' : 'المدة اللي قبلها';
  const rows = items.map((r) => {
    const vals = colVals(r, d, cols);
    const on = r.id === openId;
    const cls = r.over ? ' over' : r.ok ? ' ok' : '';
    const act = `data-act="dirpick" data-v="${on ? '' : r.id}" aria-expanded="${on}"`;
    if (!on) {
      return `<button type="button" class="dy-r" ${act}><span class="dy-n"><b>${esc(r.name)}</b><small class="${cls}">${esc(r.gap)}${r.id === 'wake' && r.sumOf ? ` ${fmtRemTime(d.cfg.sleepWake).replace(/ ص$/, '')}` : ''}</small></span>${mini(r, vals, cols)}<span class="dy-v">${valHtml(r)}${trendIc(r)}</span>${ic(P.chev)}</button>`;
    }
    const was = r.wasOf ? `${nz(r.wasOf.n)} من ${fmtNum(r.wasOf.of)}` : r.prev == null ? '' : `${r.kind === 'h' ? dur(r.prev) : `${nz(Math.round(r.prev * 10) / 10)} في اليوم`}`;
    return `<div class="dy-o"><button type="button" class="dy-h" ${act}><span><small>${esc(r.name)}${r.kind === 'h' ? ' في اليوم' : ''}</small><b class="dy-big">${valHtml(r)}${trendIc(r)}</b></span><span class="dy-g"><small class="${cls}">${esc(r.gap)}${r.id === 'wake' && r.sumOf ? ` ${fmtRemTime(d.cfg.sleepWake).replace(/ ص$/, '')}، بسماح نص ساعة` : ''}</small>${was ? `<small>كان ${was} ${span}</small>` : ''}</span></button>${bigChart(r, vals, d, cols)}</div>`;
  }).join('');
  return `${pdHead('يومك', esc(dayLine(day) || 'لسه بدري على المتوسط'))}<section class="pd-pan dy" aria-label="يومك">${rows}
      <p class="pd-key" aria-hidden="true"><span><i class="k ok"></i>في المطلوب</span><span><i class="k"></i>بره المطلوب</span><span><i class="k over"></i>فوق الحد</span>${cols.at(-1).weekly ? '<span>العمود أسبوع</span>' : '<span><i class="k now"></i>النهارده لسه</span>'}</p></section>`;
}

/** وقتك بين المدتين والمزاج والطاقة: كانوا في «حياتي» (2026-12-25)، ومكانهم هنا مع باقي اللي بيتقاس. */
function timeHtml(d) {
  const { cfg, rk, days } = d;
  const map = new Map(days.map((x) => [x.key, x.data || {}]));
  const total = (keys) => { const o = new Map(); for (const k of keys) for (const r of timeByCat(map.get(k) || {}, cfg).rows) if (r.id !== 'sleep') o.set(r.id, { name: r.name, h: (o.get(r.id)?.h || 0) + r.hours }); return o; };
  const now = total(rk.keys);
  const was = total(rk.prev);
  if (!now.size) return '';
  const rows = [...new Set([...now.keys(), ...was.keys()])].map((id) => ({ name: (now.get(id) || was.get(id)).name, a: now.get(id)?.h || 0, b: was.get(id)?.h || 0 })).sort((x, y) => y.a - x.a);
  const top = Math.max(...rows.map((r) => Math.max(r.a, r.b)));
  const mood = avgOf(rk.keys.map((k) => map.get(k)?.mood).filter((v) => +v > 0)).avg;
  const en = avgOf(rk.keys.map((k) => dayEnergy(map.get(k), periodsFor(cfg.dayStart)))).avg;
  const feel = (t, v) => (v == null ? '' : `<p class="tw-m"><span>${t}</span><b>${fmtNum(Math.round(v * 10) / 10)} من ٥</b></p>`);
  return `${pdHead('وقتك وإنت صاحي', 'المدة دي قدام اللي قبلها، بالساعات')}<section class="pd-pan tw">${rows.map((r) => `<div class="tw-r"><span>${esc(r.name)}</span><span aria-hidden="true"><i class="n" style="width:${(r.a / top) * 100}%"></i><i style="width:${(r.b / top) * 100}%"></i></span><b>${nz(Math.round(r.a))}</b><small>كان ${nz(Math.round(r.b))}</small></div>`).join('')}${feel('مزاجك في المتوسط', mood)}${feel('طاقتك في المتوسط', en)}</section>`;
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
  const blank = ex.cells.filter((c, i) => !c && rn.keys[i] < today).length; // النهارده لسه ماخلصش، فمش ناقص
  const same = next === ex.t;
  const status = same ? `<p class="pd-calm">${ic(P.check)}<span>هتكمّل معاك الأسبوع الجاي</span></p>`
    : next ? `<p class="pd-calm q"><span>الأسبوع الجاي: <b><bdi>${esc(next)}</bdi></b></span></p>` : '';
  const old = ex.extra.map((r) => `<b class="pd-et sm"><bdi>${esc(r.t)}</bdi></b>${weekCells(r, rn, today)}`).join('');
  const edit = editing ? `<div class="pd-edit">${ideas('الأسبوع الجاي')}
        ${ruleIn('الأسبوع الجاي أجرّب', 0, sat, RULE_PH[0])}
        ${Array.from({ length: NEXT_RULES }, (_, i) => (rn.next[i]?.trim() ? ruleIn(i ? `القاعدة ${fmtNum(i + 1)}` : 'صحّح كلام التجربة الحالية', i, rn.src, RULE_PH[i]) : '')).join('')}</div>` : '';
  const keep = ask && !next && !ex.change ? '<button type="button" class="pd-btn" data-act="expkeep">كمّلها أسبوع كمان</button>' : '';
  return `${pdHead('تجربة الأسبوع', esc(line), blank ? `${daysW(blank)} من غير علامة` : '', 'dir-rules')}<section class="pd-pan pd-exp">
      <b class="pd-et"><bdi>${esc(ex.t)}</bdi></b>${weekCells({ i: ex.i, cells: ex.cells }, rn, today)}${status}
      <div class="pd-two${keep ? '' : ' one'}">${keep}<button type="button" class="pd-btn${ex.change ? '' : ' q'}" data-act="diredit" aria-expanded="${!!editing}">${editing ? 'تمام' : 'غيّرها'}</button></div>${edit}${old}</section>`;
}
const openEdit = (label, open) => `<button type="button" class="pd-all" data-act="diredit" aria-expanded="${open}">${label}${ic(P.chev)}</button>`;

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
  const lastRow = !last ? ''
    : `<button type="button" class="fri-row fri-open" data-act="rropen" data-id="${esc(last.id)}"><span class="m"><b>${thisWeek ? 'تقرير الأسبوع ده' : 'آخر تقرير'}</b><span>${esc(range)}</span></span>${ic(P.chev)}</button>
      <div class="fri-row"><span class="m">${pick ? `<span>اخترت منه</span><b><bdi>${esc(pick.text)}</bdi></b>` : '<span>مااخترتش منه خطوة لسه</span>'}</span>
        ${pick ? `<span class="v-tag ${cls}">${word}</span>` : ''}</div>`;
  const ask = thisWeek ? '' : `<button type="button" class="g-act fri-go" data-act="rrweek">تقرير آخر ٧ أيام</button>
      <p class="hint">هتشوف النص قبل ما يتبعت (بياخد طلبين من الـ ٦)، وتختار منه خطوة واحدة.</p>`;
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
  const load = loadOf(d.ps, today);
  const day = dayItems(d);
  return `${seg}
    ${sumBox(d, load, day)}
    ${lifeHtml(d, day, dc.pick)}
    ${doneHtml(d, s, lists.fin)}
    ${expHtml(d, sg.slice(0, d.rn.rules.length ? 2 : 1), dc.editing)}
    ${dow(today) === 5 ? fridayHtml(dc.friday, today, dc.decisions) : ''}
    ${detailsHtml(dc.more, detailLine(ph, hb, names), () => {
      const hg = long ? weekHabits(days, null, cfg, today, rk.keys.slice(-14)) : hb;
      const group = (body) => `<section class="panel rv-grp">${body}</section>`;
      return `${timeHtml(d)}${pdHead(esc(names.p), ph.total ? `${hrs(ph.total)} في المدة كلها` : 'مفيش تسجيل')}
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
