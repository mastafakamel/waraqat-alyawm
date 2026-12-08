// views/direction.js — تاب «اتجاهي»: ماشي صح ولا لأ؟
// الصندوق الوحيد بإطار هو الحكم. بعده: المشاريع وتوقّع كل واحد، واللي بيحرّكهم، واعمل إيه، وقواعدك،
// وفي الآخر التفاصيل مقفولة تحت سطر (يومك بالنص ساعة، والتلفون في اليوم، وباقي يومك، والعادات).
// كل ده بيتحسب من جديد كل رسمة (direction.js و week.js)، فمفيش حاجة هنا ثابتة.

import {
  normalizeSettings, allTimeCatMap, fmtNum, fmtHour, fmtHalfHour, shortDate, durAr,
} from '../logic.js';
import { TIME_GROUPS, NEXT_RULES, groupNames, weekMap, phoneWeek, weekTime, weekHabits } from '../week.js';
import {
  RANGES, rangeKeys, projectsPace, drivers, driverOrder, directionVerdict, suggestions, rulesNow, dueDate,
} from '../direction.js';
import { energyPeak } from '../state.js';
import { esc, ic, P } from '../ui.js';

const WEEK_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const DAY_LETTER = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const wdName = (k) => WEEK_DAYS[new Date(`${k}T12:00:00`).getDay()];
// أقل من ساعة بالدقايق، والصفر بالكلام (DESIGN.md: «٠» شكله نقطة)
const hrs = (n) => (!n ? 'صفر' : n < 1 ? durAr(Math.round(n * 60)) : `${fmtNum(n)} س`);
// عدد ممكن يبقى كسر أقل من ١ (متوسط عادات أو صلاة): «٠٫٨» شكلها نقطة، فبالكلام
const numTxt = (n) => (!n ? 'صفر' : n < 1 ? 'أقل من ١' : fmtNum(n));
const daysWord = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : `${fmtNum(n)} ${n <= 10 ? 'أيام' : 'يوم'}`);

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

// ---------- الحكم ----------
// بيبدأ باللي ماشي («أحسن حاجة: النوم بيتحسن»)، وبعده الجملة الكبيرة، وبعدها اللي بيشدّك لورا.
// عدّاد «١ في معاده / ٢ ورا» اتشال (2026-12-08): الجملة الكبيرة بتقول نفس الرقم، واللي ورا متسمّيين تحتها.
function hero(v) {
  return `<section class="panel v-hero dir-hero" aria-label="اتجاهك">
      ${v.good ? `<p class="v-good">${ic(P.check)}<span>${esc(v.good)}</span></p>` : ''}
      <p class="v-big"><small class="v-lbl">اتجاهك</small>${esc(v.head)}</p>
      ${v.sub ? `<p class="dir-sub">${esc(v.sub)}</p>` : ''}
    </section>`;
}

// ---------- المشاريع ----------
const TAG = { ok: 'في معاده', done: 'خلص', stopped: 'واقف', '': '' };
function etaLine(p, today) {
  if (p.kind !== 'steps' || !p.total) return '';
  if (p.state === 'done') return '<p class="dir-eta ok">خلص</p>';
  const speed = p.rateWhy === 'recent' ? `بسرعة آخر ${daysWord(p.winDays)}` : 'بسرعتك من أول المشروع';
  const need = p.dueWhy === 'daily' ? '، والمفروض ٧' : '';
  const rate = `${speed}: ${!p.rate ? 'صفر' : p.rate < 1 ? 'أقل من خطوة في الأسبوع' : `${fmtNum(p.rate)} في الأسبوع`}${need}`;
  // من غير توقّع، السرعة دايماً صفر، فسطر السرعة كان بيعيد نفس الكلام
  if (!p.eta) return `<p class="dir-eta attn">مفيش توقّع: مفيش خطوات ${p.rateWhy === 'recent' ? `في آخر ${daysWord(p.winDays)}` : 'لسه'}</p>`;
  let when;
  let cls;
  if (p.lateDays == null) { when = ''; cls = ''; }
  else if (p.lateDays <= 0) { when = p.lateDays === 0 ? '، في معادك بالظبط' : `، قبل معادك بـ ${daysWord(-p.lateDays)}`; cls = 'ok'; }
  else { when = `، بعد معادك (${dueDate(p.due, today)}) بـ ${daysWord(p.lateDays)}`; cls = 'attn'; }
  const period = p.afterPeriod && cls === 'ok' ? ` وبعد آخر الفترة (${shortDate(p.periodEnd)})` : '';
  return `<p class="dir-eta ${cls}">هتخلص ${esc(dueDate(p.eta, today))}${esc(when)}${esc(period)}</p><p class="rv-pm">${esc(rate)}</p>`;
}
function projectsHtml(ps, today) {
  if (!ps.length) return '<p class="rv-key">مفيش مشروع شغّال. شغّل مشروع من «الخطة» عشان تشوف اتجاهك فيه.</p>';
  return `<div class="rv-projs">${ps.map((p) => {
    const tot = Math.max(1, p.total);
    const tag = p.state === 'late' ? `ورا ${fmtNum(p.gap)}` : TAG[p.state] || '';
    const stCls = p.state === 'done' ? 'ok' : p.state;
    const bits = [!p.total ? 'مفيش خطوات لسه' : `${p.cur ? fmtNum(p.cur) : 'لسه'} من ${fmtNum(p.total)}${p.unit && p.unit !== 'خطوة' ? ` ${esc(p.unit)}` : ''}`];
    if (p.expected != null) bits.push(`المفروض ${fmtNum(p.expected)} النهارده (${p.dueWhy === 'daily' ? 'خطوة كل يوم' : p.due ? `لحد ${dueDate(p.due, today)}` : ''})`);
    return `<div class="rv-proj">
        ${p.goal ? `<span class="dir-goal">${esc(p.goal)}</span>` : ''}
        <div class="rv-pt"><b>${esc(p.t)}</b>${tag ? `<span class="rv-st ${stCls}">${esc(tag)}</span>` : ''}</div>
        <div class="rv-pbar" role="img" aria-label="${esc(bits.join('، '))}"><i style="width:${Math.min(100, (p.cur / tot) * 100)}%"></i>${p.expected != null ? `<b style="inset-inline-start:${Math.min(100, (p.expected / tot) * 100)}%"></b>` : ''}</div>
        <span class="rv-pm">${esc(bits.join('، '))}</span>
        ${etaLine(p, today)}
      </div>`;
  }).join('')}</div>`;
}

// ---------- اللي بيحرّكهم ----------
// الكلمة واللون بيقولوا أحسن ولا أسوأ، والسهم بيقول الرقم زاد ولا قل (التلفون لو زاد: سهم لفوق وأصفر)
const TREND = { better: ['بيتحسن', 'ok'], worse: ['بيبعد', 'warn'], same: ['زي ما هو', 'wait'] };
function drvVal(r) {
  if (r.v == null) return '—';
  if (r.unit === 'n') return `${numTxt(r.v)} <small>${esc(r.tlabel)}</small>`;
  if (!r.v) return 'صفر'; // «٠ س» كانت بتبان نقطة لوحدها
  return r.v < 1 && r.v > 0 ? esc(durAr(Math.round(r.v * 60))) : `${fmtNum(r.v)} <small>س</small>`;
}
function driversHtml(rows) {
  return rows.map((r) => {
    const arrow = r.v == null || r.prev == null || r.v === r.prev ? '' : ic(r.v > r.prev ? P.up : P.down);
    const tag = r.v == null ? '<span class="v-tag none">مش متسجل</span>'
      : TREND[r.trend] ? `<span class="v-tag ${TREND[r.trend][1]}">${r.trend === 'same' ? '' : arrow}${TREND[r.trend][0]}</span>` : '';
    const prev = r.prev == null ? 'مفيش قبلها' : `قبلها ${r.unit === 'n' ? numTxt(r.prev) : hrs(r.prev)}`;
    const ref = r.unit === 'n' ? `${prev}${r.days ? `، من ${daysWord(r.days)}` : ''}` : `${r.tlabel}، ${prev}`;
    return `<div class="v-row dir-row">
        <span class="v-n">${esc(r.name)}</span>
        <span class="v-v ${r.state}">${drvVal(r)}</span>
        <span class="v-ref">${esc(ref)}</span>
        ${tag}
      </div>`;
  }).join('');
}

// ---------- اعمل إيه ----------
function todoHtml(sg, rn) {
  if (!sg.length) return '<p class="rv-key">مفيش حاجة بره المطلوب في المدة دي. كمّل زي ما إنت.</p>';
  return sg.map((x) => {
    const taken = rn.next.some((t) => t.trim() === x.rule);
    const btn = !x.rule ? '' : taken
      ? '<span class="dir-taken">قاعدة</span>'
      : rn.free >= 0 ? `<button type="button" class="g-act dir-add" data-act="dirrule" data-t="${esc(x.rule)}">خليها قاعدة</button>` : '';
    return `<div class="dir-todo">
        <div class="m"><b>${esc(x.act)}</b><span>${esc(x.why)}</span></div>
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
      <b>${esc(r.t)}</b>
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
      ${!rn.rules.length ? '<p class="hint">٣ حاجات صغيرة ليها ميعاد ومكان. بتعلّم عليها كل يوم في «اليوم»، وبتفضل شغالة لحد ما تغيّرها.</p>' : ''}
      ${Array.from({ length: NEXT_RULES }, (_, i) => `<label class="rv-in"><span>${fmtNum(i + 1)}</span><input class="fld" data-rvr="${i}" data-sat="${rn.src}" placeholder="${esc(RULE_PH[i])}" maxlength="80"></label>`).join('')}
    </div>` : '';
  const toggle = rn.rules.length ? `<button type="button" class="gh dir-edit" data-act="diredit">${editing ? 'خلصت' : 'عدّل القواعد'}</button>` : '';
  return `${rows ? `<div class="rv-rules dir-rules">${rows}</div>` : ''}${inputs}${toggle}`;
}

// ---------- التفاصيل ----------
function mapHtml(wm, names, cfg, cell) {
  const map = allTimeCatMap(cfg);
  const mid = wm.midnight >= 0 ? `<b class="rv-mid" style="inset-inline-start:${(wm.midnight / 48) * 100}%" aria-hidden="true"></b>` : '';
  const line = (r) => TIME_GROUPS.filter((g) => r.by[g]).map((g) => `${names[g]} ${hrs(r.by[g])}`).join('، ') || 'مفيش وقت متسجل';
  const rows = wm.rows.map((r) => {
    const sel = cell?.k === r.key ? cell.i : -1;
    const cells = r.slots.map((x, i) => `<i data-k="${r.key}" data-i="${i}"${x.g || i === sel ? ` class="${x.g ? `g-${x.g}` : ''}${i === sel ? ' sel' : ''}"` : ''}></i>`).join('');
    return `<span class="rv-dn"><b>${wdName(r.key)}</b>${fmtNum(+r.key.slice(8))}</span>
      <span class="rv-row" title="${esc(`${wdName(r.key)} ${shortDate(r.key)}: ${line(r)}`)}">${cells}${mid}</span>`;
  }).join('');
  const ticks = [];
  for (let i = 0; i < 48; i += 2) if (wm.hours[i / 2] % 4 === 0) ticks.push(`<span style="inset-inline-start:${(i / 48) * 100}%">${fmtHour(wm.hours[i / 2])}</span>`);
  let detail = '';
  if (cell) {
    const r = wm.rows.find((x) => x.key === cell.k);
    const x = r?.slots[cell.i];
    if (x) {
      const h = wm.hours[Math.floor(cell.i / 2)];
      const what = x.c ? `${map.get(x.c)?.name || x.c}${x.t ? `، «${x.t}»` : ''}` : 'مش متسجل';
      detail = `<p class="rv-detail"><b>${esc(wdName(r.key))} ${esc(fmtHalfHour(h, cell.i % 2))}</b>: ${esc(what)}</p>`;
    }
  }
  const tot = { s: 0, p: 0, w: 0, o: 0 };
  for (const r of wm.rows) for (const g of TIME_GROUPS) tot[g] += r.by[g];
  const legend = TIME_GROUPS.map((g) => `<span><i class="g-${g}"></i>${esc(names[g])} ${hrs(tot[g])}</span>`).join('');
  const sum = wm.rows.map((r) => `${wdName(r.key)}: ${line(r)}`).join('. ');
  return `<button type="button" class="rv-map" data-act="rvcell" aria-label="${esc(`يومك بالنص ساعة، دوس على خانة تشوف كانت إيه. ${sum}`)}">${rows}<span></span><span class="rv-axis" aria-hidden="true">${ticks.join('')}</span></button>
    ${detail || '<p class="rv-detail mut">دوس على أي خانة تشوف كانت إيه.</p>'}
    <div class="rv-legend">${legend}</div>`;
}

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
 * «باقي يومك» (كان «يومك في المتوسط» لحد 2026-12-08): النوم والتشتيت والشغل والتعلم أرقامهم في «اللي بيحرّكهم»
 * فوق، فكانوا بيتكرروا هنا. فاضل المجالات التانية بس (مواصلات، ودين، وراحة…) في متوسط اليوم الكامل.
 */
const DRIVER_CATS = new Set(['sleep', 'phone', 'work', 'learn']);
function restHtml(t) {
  if (!t.n) return '<p class="rv-key">مفيش يوم كامل في الوقت في المدة دي. اليوم الكامل فيه ٤ ساعات أو أكتر متسجلة غير النوم.</p>';
  const full = `${daysWord(t.n)} ${t.n === 1 ? 'كامل' : 'كاملين'}`;
  const rest = t.rows.filter((r) => !DRIVER_CATS.has(r.id) && r.hours > 0).sort((a, b) => b.hours - a.hours);
  if (!rest.length) return `<p class="rv-key">في ${full}، مفيش وقت متسجل غير اللي فوق.</p>`;
  const max = Math.max(...rest.map((r) => r.hours));
  const rows = rest.map((r) => `<span class="rv-k">${esc(r.name)}</span>
      <div class="rv-tr"><i style="width:${(r.hours / max) * 100}%;background:var(--c-${esc(r.color)})"></i></div>
      <span class="rv-v">${hrs(r.hours)}</span>`).join('');
  return `<p class="rv-key">متوسط ${full}.</p><div class="rv-hb">${rows}</div>`;
}

function habitsHtml(h) {
  if (!h.total) return '<p class="rv-key">مفيش عادات شغّالة.</p>';
  if (!h.passed) return '<p class="rv-key">لسه مفيش أيام.</p>';
  const rows = [...h.rows].sort((a, b) => b.done - a.done).map((r) => `<span class="rv-k dir-hn">${esc(r.n)}</span>
      <div class="rv-tr"><i style="width:${(r.done / h.passed) * 100}%;background:var(--done)"></i></div>
      <span class="rv-v">${r.done ? `${fmtNum(r.done)} من ${fmtNum(h.passed)}` : '—'}</span>`).join('');
  const bits = [h.avg ? `${numTxt(h.avg)} عادة في اليوم من ${fmtNum(h.total)}` : `ولا عادة اتعملت من ${fmtNum(h.total)}`];
  if (h.never.length) bits.push(`ماتعملتش خالص: ${h.never.length > 3 ? `${fmtNum(h.never.length)} عادات` : h.never.map((r) => r.n).join('، ')}`);
  return `<p class="rv-key">${esc(bits.join('. '))}.</p><div class="rv-hb">${rows}</div>`;
}

/**
 * الصفحة كلها. dc = { range, today, days, loaded, cell, editing }.
 * خانات القواعد مالهاش value هنا: syncDirection بيملاها بعد الرسم، عشان الصفحة ماتترسمش تاني وإنت بتكتب.
 */
export function renderDirection(s, dc) {
  const cfg = normalizeSettings(s.settings);
  const { today, days } = dc;
  const rk = rangeKeys(today, dc.range, s.periods);
  const seg = `<div class="seg-top seg-top3 dir-rng" role="tablist" aria-label="المدة">${RANGES.map(([v, l]) => `<button type="button" role="tab" class="${dc.range === v ? 'on' : ''}" data-act="dirrange" data-v="${v}" aria-selected="${dc.range === v}">${esc(l)}</button>`).join('')}</div>`;
  if (!dc.loaded) return `${seg}<p class="empty-s">بيحمّل الأيام…</p>`;
  const names = groupNames(cfg);
  const ps = projectsPace(s.goals, s.tasks, today, s.periods, { days, metrics: s.metrics, settings: cfg });
  const rows = drivers(days, rk.keys, rk.prev, cfg);
  const v = directionVerdict(ps, rows);
  const wmAll = weekMap(days, null, cfg, rk.keys);
  const ph = phoneWeek(days, null, cfg, wmAll);
  const hb = weekHabits(days, null, cfg, today, rk.keys);
  const tm = weekTime(days, null, cfg, rk.keys);
  const sg = suggestions(ps, rows, ph, cfg, hb, energyPeak(days, { today, settings: cfg }));
  const rn = rulesNow(days, today);
  // الخريطة ١٤ صف بالكتير عشان تفضل مقروءة على الموبايل
  const mapKeys = rk.keys.slice(-14);
  const wm = mapKeys.length === rk.keys.length ? wmAll : weekMap(days, null, cfg, mapKeys);
  const logged = wm.rows.filter((r) => r.logged).length;
  const group = (body, cls = '') => `<section class="panel rv-grp${cls}">${body}</section>`;
  return `${seg}
    ${hero(v)}
    ${sec('مشاريعك', ps.length ? 'وصلت فين، وهتخلص إمتى بالسرعة دي' : '')}
    ${group(projectsHtml(ps, today))}
    ${sec('اللي بيحرّكهم', `${rk.label} قدام اللي قبلها`)}
    <section class="v-list dir-drv" aria-label="اللي بيحرّكهم">${driversHtml(driverOrder(rows))}</section>
    ${sec('اعمل إيه', sg.length ? `${fmtNum(sg.length)} بالكتير، الأهم الأول` : '')}
    ${group(todoHtml(sg, rn), ' dir-todos')}
    ${sec('قواعدك', rn.rules.length ? `اتعملت ${rn.done ? fmtNum(rn.done) : 'صفر'} من ${fmtNum(rn.possible)} الأسبوع ده` : 'لسه مفيش', 'dir-rules')}
    ${group(rulesHtml(rn, today, dc.editing))}
    ${detailsHtml(dc.more, names, () => `
    ${sec('يومك بالنص ساعة', logged ? `${fmtNum(logged)} من ${daysWord(wm.rows.length)} فيهم وقت` : 'مفيش وقت متسجل')}
    ${group(mapHtml(wm, names, cfg, dc.cell))}
    ${sec(names.p, ph.total ? `${hrs(ph.total)} في المدة كلها` : '')}
    ${group(phoneHtml(ph, names, cfg))}
    ${sec('باقي يومك', 'غير اللي في «اللي بيحرّكهم»')}
    ${group(restHtml(tm))}
    ${sec('العادات', hb.total ? `${fmtNum(hb.total)} عادة شغّالة` : '')}
    ${group(habitsHtml(hb))}`)}`;
}

/**
 * التفاصيل (يومك بالنص ساعة، والتلفون، وباقي يومك، والعادات) مقفولة تحت سطر واحد: الحكم والمشاريع والقواعد
 * هما اللي بتفتح الصفحة علشانهم، والتفاصيل للي عايز يدوّر. ui.dirMore بيفضل مفتوح وإنت بتدوس على الخريطة.
 */
function detailsHtml(open, names, body) {
  const btn = `<button class="eod-more dir-more" type="button" data-act="dirmore" aria-expanded="${!!open}">
      <span>التفاصيل<small>يومك بالنص ساعة، و${esc(names.p)}، وباقي يومك، والعادات</small></span>${ic(P.chev)}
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
