// views/review.js — صفحة «مراجعة الأسبوع» (بتتفتح من «الخطة»): كل قسم فيه «اللي حصل» محسوب لوحده،
// و«كان المفروض» بتكتبه إنت في مراجعة الجمعة. وفي الآخر ٣ حاجات بس للأسبوع الجاي، بتعلّم عليهم كل يوم.

import {
  normalizeSettings, allTimeCatMap, fmtNum, fmtHour, fmtHalfHour, shortDate, addDays, dateTitle, durAr,
} from '../logic.js';
import {
  WEEK_DAYS, NEXT_RULES, TIME_GROUPS, weekStart, weekLabel, groupNames, weekMap, phoneWeek,
  weekTime, weekPlan, weekHabits, weekNotes, weekRules,
} from '../week.js';
import { esc, ic, ico, P } from '../ui.js';

// أقل من ساعة بالدقايق (DESIGN.md: «٠» شكله نقطة)، والصفر بالكلام
const hrs = (n) => (!n ? 'صفر' : n < 1 ? durAr(n * 60) : `${fmtNum(n)} س`);
const DAY_LETTER = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

/** هيدر الصفحة: العنوان والأسبوع. */
export function reviewHeader(sat) {
  return `<div class="top-hero plan-h">
      <div class="top-dt">
        <h1 class="date">مراجعة الأسبوع</h1>
        <span class="plan-h-sub">${esc(weekLabel(sat))}</span>
      </div>
      <span class="saved" data-out="saved"></span>
    </div>`;
}

/** الزرار اللي بيفتح الصفحة من «الخطة»: يوم الجمعة بيقول إن ده وقتها، ولو فيه حاجات للأسبوع بيقول فاضل كام النهارده. */
export function reviewEntry(days, today) {
  const sat = weekStart(today);
  const wr = weekRules(days, sat, today);
  const ti = wr.keys.indexOf(today);
  const left = wr.rules.filter((r) => r.cells[ti] === '').length;
  const isFri = ti === 6;
  let sub = 'اللي حصل الأسبوع ده، واللي كان المفروض';
  if (isFri) sub = 'النهارده الجمعة: وقت المراجعة والـ ٣ حاجات للأسبوع الجاي';
  else if (wr.rules.length && left) sub = `علّم على حاجات النهارده (فاضل ${fmtNum(left)} من ${fmtNum(wr.rules.length)})`;
  else if (wr.rules.length) sub = 'علّمت على حاجات النهارده كلها';
  const top = isFri || left > 0;
  const html = `<button type="button" class="rv-entry${top ? ' now' : ''}" data-act="planview" data-v="review"${!isFri && left ? ' data-to="rv-rules"' : ''}>
      <span class="g-med sm">${ico('compass')}</span>
      <span class="m"><b>مراجعة الأسبوع</b><span>${esc(sub)}</span></span>
      ${ic(P.chev)}
    </button>`;
  return { html, top };
}

function noteBox(sec, ph) {
  return `<label class="rv-note">
      <span class="rv-lbl">كان المفروض</span>
      <textarea class="fld" data-rvn="${sec}" rows="2" placeholder="${esc(ph)}"></textarea>
    </label>`;
}

function section(n, title, sub, body, sec, ph) {
  return `<div class="sec"><b>${fmtNum(n)}. ${esc(title)}</b>${sub ? `<span class="mut">${esc(sub)}</span>` : ''}</div>
    <section class="panel rv-grp" aria-label="${esc(title)}">
      <span class="rv-lbl">اللي حصل</span>
      ${body}
      ${sec ? noteBox(sec, ph) : ''}
    </section>`;
}

// ---------- ١. يومك بالنص ساعة ----------
function mapHtml(wm, names, cfg, cell) {
  const map = allTimeCatMap(cfg);
  const mid = wm.midnight >= 0 ? `<b class="rv-mid" style="inset-inline-start:${(wm.midnight / 48) * 100}%" aria-hidden="true"></b>` : '';
  const rows = wm.rows.map((r, d) => {
    const parts = TIME_GROUPS.filter((g) => r.by[g]).map((g) => `${names[g]} ${hrs(r.by[g])}`);
    const label = `${WEEK_DAYS[d]} ${shortDate(r.key)}: ${parts.length ? parts.join('، ') : 'مفيش وقت متسجل'}`;
    const sel = cell?.k === r.key ? cell.i : -1;
    const cells = r.slots.map((x, i) => `<i data-k="${r.key}" data-i="${i}"${x.g || i === sel ? ` class="${x.g ? `g-${x.g}` : ''}${i === sel ? ' sel' : ''}"` : ''}></i>`).join('');
    return `<span class="rv-dn"><b>${WEEK_DAYS[d]}</b>${fmtNum(+r.key.slice(8))}</span>
      <span class="rv-row" title="${esc(label)}">${cells}${mid}</span>`;
  }).join('');
  const sum = wm.rows.map((r, d) => `${WEEK_DAYS[d]}: ${TIME_GROUPS.filter((g) => r.by[g]).map((g) => `${names[g]} ${hrs(r.by[g])}`).join('، ') || 'مفيش'}`).join('. ');
  const ticks = [];
  // كل ٤ ساعات من ١٢ بالليل، فخط نص الليل والضهر عليهم علامة
  for (let i = 0; i < 48; i += 2) if (wm.hours[i / 2] % 4 === 0) ticks.push(`<span style="inset-inline-start:${(i / 48) * 100}%">${fmtHour(wm.hours[i / 2])}</span>`);
  let detail = '';
  if (cell) {
    const r = wm.rows.find((x) => x.key === cell.k);
    const x = r?.slots[cell.i];
    if (x) {
      const h = wm.hours[Math.floor(cell.i / 2)];
      const what = x.c ? `${map.get(x.c)?.name || x.c}${x.t ? `، «${x.t}»` : ''}` : 'مش متسجل';
      detail = `<p class="rv-detail"><b>${esc(WEEK_DAYS[wm.rows.indexOf(r)])} ${esc(fmtHalfHour(h, cell.i % 2))}</b>: ${esc(what)}</p>`;
    }
  }
  const tot = { s: 0, p: 0, w: 0, o: 0 };
  for (const r of wm.rows) for (const g of TIME_GROUPS) tot[g] += r.by[g];
  const legend = TIME_GROUPS.map((g) => `<span><i class="g-${g}"></i>${esc(names[g])} ${hrs(tot[g])}</span>`).join('');
  return `<button type="button" class="rv-map" data-act="rvcell" aria-label="${esc(`يومك بالنص ساعة، دوس على خانة تشوف كانت إيه. ${sum}`)}">${rows}<span></span><span class="rv-axis" aria-hidden="true">${ticks.join('')}</span></button>
    ${detail || '<p class="rv-detail mut">دوس على أي خانة تشوف كانت إيه.</p>'}
    <div class="rv-legend">${legend}</div>`;
}

// ---------- ٢. التلفون ----------
function phoneHtml(ph, names, cfg) {
  if (!ph.total) return `<p class="rv-key">مفيش «${esc(names.p)}» متسجل الأسبوع ده.</p>`;
  const max = Math.max(...ph.byHour);
  const bars = ph.byHour.map((v, i) => {
    const pct = v ? Math.max(4, (v / max) * 100) : 0;
    const pk = v === max ? `<b style="bottom:calc(${pct}% + 2px)">${fmtNum(v)}</b>` : '';
    return `<div class="rv-bar${v ? '' : ' zero'}">${pk}<i style="height:${pct}%"></i></div>`;
  }).join('');
  const xs = ph.hours.map((h, i) => `<span>${i % 3 === 0 ? fmtHour(h) : ''}</span>`).join('');
  const per = ph.periods.map((p) => `<div class="rv-line"><span>${esc(p.name)}<small>${esc(p.hint)}</small></span><b>${hrs(p.hours)}</b><span class="rv-pct">${p.pct ? `${fmtNum(p.pct)}٪` : ''}</span></div>`).join('');
  const perDay = ph.perDay == null ? '' : `${hrs(ph.perDay)} في اليوم${ph.perDay > cfg.screenLimit ? ` (الحد ${fmtNum(cfg.screenLimit)})` : ''}، و`;
  return `<p class="rv-key">${perDay}${fmtNum(ph.latePct)}٪ منه بعد ٥ العصر. أكتر ساعة: ${esc(fmtHour(ph.peak))}.</p>
    <div class="rv-bars" role="img" aria-label="${esc(`ساعات ${names.p} في كل ساعة من اليوم، الأسبوع كله`)}">${bars}</div>
    <div class="rv-bx" aria-hidden="true">${xs}</div>
    <div class="rv-lines">${per}</div>`;
}

// ---------- ٣. الشغل والتعلم ----------
function timeHtml(t) {
  if (!t.n) return '<p class="rv-key">مفيش يوم كامل في الوقت الأسبوع ده. اليوم الكامل فيه ٤ ساعات أو أكتر متسجلة غير النوم.</p>';
  const max = Math.max(...t.rows.map((r) => Math.max(r.hours, r.max || r.target || 0)));
  const rows = t.rows.map((r) => {
    const tg = r.kind ? `<b class="rv-tg" style="inset-inline-start:${(r.target / max) * 100}%"><span>${esc(r.tlabel)}</span></b>` : '';
    return `<span class="rv-k">${esc(r.name)}</span>
      <div class="rv-tr"><i style="width:${(r.hours / max) * 100}%;background:var(--c-${esc(r.color)})"></i>${tg}</div>
      <span class="rv-v ${r.state || ''}">${hrs(r.hours)}</span>`;
  }).join('');
  return `<p class="rv-key">متوسط ${fmtNum(t.n)} ${t.n === 1 ? 'يوم كامل' : t.n === 2 ? 'يومين كاملين' : 'أيام كاملة'}. وصلت المطلوب في ${t.met ? fmtNum(t.met) : 'صفر'} من ${fmtNum(t.withTarget)}.</p>
    <div class="rv-hb${t.rows.some((r) => r.kind) ? ' tall' : ''}">${rows}</div>`;
}

// ---------- ٤. الخطة ----------
const PLAN_STATE = { ok: 'ماشي', late: 'متأخر', stopped: 'واقف' };
function planHtml(pl) {
  if (!pl.length) return '<p class="rv-key">مفيش مشروع شغّال دلوقتي.</p>';
  const cnt = (st) => pl.filter((p) => p.state === st).length;
  const key = [['ok', 'ماشي'], ['late', 'متأخر'], ['stopped', 'واقف']]
    .filter(([st]) => cnt(st)).map(([st, w]) => `${w}: ${fmtNum(cnt(st))}`).join('، ');
  const rows = pl.map((p) => {
    const tot = Math.max(1, p.total);
    const tag = p.state === 'late' ? `متأخر ${fmtNum(p.gap)}` : PLAN_STATE[p.state] || '';
    const bits = [!p.total ? 'مفيش خطوات لسه' : `${p.cur ? fmtNum(p.cur) : 'لسه'} من ${fmtNum(p.total)}${p.unit && p.unit !== 'خطوة' ? ` ${esc(p.unit)}` : ''}`];
    if (p.expected != null) bits.push(`المفروض ${fmtNum(p.expected)} (${esc(p.pace)})`);
    if (p.week != null) bits.push(`الأسبوع ده ${p.week ? fmtNum(p.week) : 'صفر'}`);
    return `<div class="rv-proj">
        <div class="rv-pt"><b>${esc(p.t)}</b>${tag ? `<span class="rv-st ${p.state}">${tag}</span>` : ''}</div>
        <div class="rv-pbar"><i style="width:${Math.min(100, (p.cur / tot) * 100)}%"></i>${p.expected != null ? `<b style="inset-inline-start:${Math.min(100, (p.expected / tot) * 100)}%"></b>` : ''}</div>
        <span class="rv-pm">${bits.join('، ')}</span>
      </div>`;
  }).join('');
  return `${key ? `<p class="rv-key">${esc(key)}.</p>` : ''}<div class="rv-projs">${rows}</div>`;
}

// ---------- ٥. العادات ----------
const CELL_TXT = { done: ic(P.check), part: '½', no: 'لأ', '': '', future: '' };
const CELL_NAME = { done: 'اتعملت', part: 'جزئي', no: 'لأ', '': 'ماتسجلتش', future: 'لسه' };
function habitsHtml(h) {
  if (!h.total) return '<p class="rv-key">مفيش عادات شغّالة.</p>';
  const head = h.keys.map((k, i) => `<th scope="col" title="${esc(dateTitle(k))}">${DAY_LETTER[i]}</th>`).join('');
  const rows = h.rows.map((r) => `<tr><th scope="row">${esc(r.n)}</th>${r.cells.map((c, i) => `<td class="hc ${c || 'none'}" aria-label="${esc(`${WEEK_DAYS[i]}: ${CELL_NAME[c]}`)}">${CELL_TXT[c]}</td>`).join('')}<td class="hn">${r.done ? fmtNum(r.done) : '—'}</td></tr>`).join('');
  const day = h.perDay.map((v) => `<td class="hd">${v == null ? '' : v ? fmtNum(v) : '—'}</td>`).join('');
  const bits = [h.avg ? `${fmtNum(h.avg)} عادة في اليوم من ${fmtNum(h.total)}` : `ولا عادة اتعملت من ${fmtNum(h.total)}`];
  if (h.best) bits.push(`أكتر واحدة: ${h.best.n} (${fmtNum(h.best.done)} من ${fmtNum(h.passed)})`);
  if (h.never.length) bits.push(`ماتعملتش خالص: ${h.never.slice(0, 3).map((r) => r.n).join('، ')}${h.never.length > 3 ? ` و${fmtNum(h.never.length - 3)} كمان` : ''}`);
  return `<p class="rv-key">${esc(bits.join('. '))}.</p>
    <div class="rv-tw"><table class="rv-ht">
      <thead><tr><td></td>${head}<td></td></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row">في اليوم</th>${day}<td></td></tr></tfoot>
    </table></div>`;
}

// ---------- ٦. الأسبوع الجاي ----------
function rulesHtml(wr, today) {
  if (!wr.rules.length) return '';
  const rows = wr.rules.map((r) => `<div class="rv-rule">
      <b>${esc(r.t)}</b>
      <div class="rv-rcells">${r.cells.map((c, d) => {
        const k = wr.keys[d];
        const lbl = `${WEEK_DAYS[d]}${k === today ? ' (النهارده)' : ''}: ${CELL_NAME[c]}`;
        return c === 'future'
          ? `<span class="rv-rc future" aria-label="${esc(lbl)}">${DAY_LETTER[d]}</span>`
          : `<button type="button" class="rv-rc ${c || 'none'}${k === today ? ' today' : ''}" data-act="rvtick" data-k="${k}" data-i="${r.i}" aria-label="${esc(lbl)}">${c ? CELL_TXT[c] : DAY_LETTER[d]}</button>`;
      }).join('')}</div>
    </div>`).join('');
  return `<div class="rv-rules" id="rv-rules">
      <span class="rv-lbl">حاجات الأسبوع ده: اتعملت ${wr.done ? fmtNum(wr.done) : 'صفر'} من ${fmtNum(wr.possible)}</span>
      ${rows}
    </div>`;
}

const NEXT_PH = ['مثلاً: التلفون بره الأوضة من ١٠ بالليل', 'مثلاً: فيديو eCIR قبل الضهر', 'مثلاً: صفحة حفظ بعد الفجر'];
function nextHtml(wr, today) {
  const inputs = Array.from({ length: NEXT_RULES }, (_, i) => `<label class="rv-in"><span>${fmtNum(i + 1)}</span><input class="fld" data-rvr="${i}" placeholder="${esc(NEXT_PH[i])}" maxlength="80"></label>`).join('');
  return `<div class="sec"><b>${fmtNum(6)}. الأسبوع الجاي: ٣ حاجات بس</b></div>
    <section class="panel rv-next" aria-label="الأسبوع الجاي">
      ${rulesHtml(wr, today)}
      <span class="rv-lbl">الأسبوع الجاي</span>
      <p class="hint">٣ حاجات صغيرة ليها ميعاد ومكان، مش أهداف كبيرة. هتظهر هنا الأسبوع الجاي وتعلّم عليها كل يوم.</p>
      ${inputs}
    </section>`;
}

const PH = {
  map: 'مثلاً: النوم من ١٢ لـ ٨، ومفيش نوم بعد الفجر',
  phone: 'مثلاً: ٢ ساعة بالكتير، ومفيش تلفون بعد ١٠ بالليل',
  time: 'مثلاً: المذاكرة الصبح وأنا فايق، مش آخر الليل',
  plan: 'مثلاً: صفحة حفظ ويوم إنجليزي كل يوم',
  habits: 'مثلاً: ٥ عادات بس لحد ما يثبتوا',
};

/**
 * الصفحة كلها. rc = { sat, cur, today, days, loaded, cell, goals, tasks, metrics }.
 * الخانات اللي بتتكتب مالهاش value هنا: syncReview بيملاها بعد الرسم، عشان الصفحة ماتترسمش تاني وإنت بتكتب.
 */
export function renderReview(s, rc) {
  const cfg = normalizeSettings(s.settings);
  const { sat, today, days } = rc;
  const isCur = sat === rc.cur;
  const top = `<div class="adet-top rv-top">
      <button type="button" class="adet-back" data-act="planview" data-v="now">${ic(P.prev)}<span>الخطة</span></button>
      <div class="rv-wk">
        <button type="button" class="wk-nav" data-act="rvweek" data-d="-7" aria-label="الأسبوع اللي قبله">${ic(P.prev)}</button>
        <span>${isCur ? 'الأسبوع ده' : sat === addDays(rc.cur, -7) ? 'الأسبوع اللي فات' : `أسبوع ${esc(shortDate(sat))}`}</span>
        <button type="button" class="wk-nav" data-act="rvweek" data-d="7" aria-label="الأسبوع اللي بعده"${isCur ? ' disabled' : ''}>${ic(P.next)}</button>
      </div>
    </div>`;
  if (!rc.loaded) return `${top}<p class="empty-s">بيحمّل الأيام…</p>`;
  const names = groupNames(cfg);
  const wm = weekMap(days, sat, cfg);
  const ph = phoneWeek(days, sat, cfg, wm);
  const tm = weekTime(days, sat, cfg);
  const pl = weekPlan(rc.goals, rc.tasks, days, sat, cfg, rc.metrics, today);
  const hb = weekHabits(days, sat, cfg, today);
  const wr = weekRules(days, sat, today);
  const logged = wm.rows.filter((r) => r.logged).length;
  return `${top}
    ${section(1, 'يومك بالنص ساعة', logged ? `${fmtNum(logged)} من ٧ أيام فيهم وقت` : 'مفيش وقت متسجل', mapHtml(wm, names, cfg, rc.cell), 'map', PH.map)}
    ${section(2, names.p, ph.total ? `${hrs(ph.total)} في الأسبوع` : '', phoneHtml(ph, names, cfg), 'phone', PH.phone)}
    ${section(3, 'الشغل والتعلم', 'متوسط اليوم قدام المطلوب', timeHtml(tm), 'time', PH.time)}
    ${section(4, 'الخطة', 'وصلت فين قدام المفروض', planHtml(pl), 'plan', PH.plan)}
    ${section(5, 'العادات', hb.total ? `${fmtNum(hb.total)} عادة شغّالة` : '', habitsHtml(hb), 'habits', PH.habits)}
    ${nextHtml(wr, today)}`;
}

/** يملا خانات «كان المفروض» والـ ٣ حاجات من المتسجل، إلا الخانة اللي إنت بتكتب فيها. */
export function syncReview(root, days, sat) {
  if (!root) return;
  const { n, next } = weekNotes(days, sat);
  const active = document.activeElement;
  for (const el of root.querySelectorAll('[data-rvn]')) {
    if (el !== active) el.value = n[el.dataset.rvn] || '';
  }
  for (const el of root.querySelectorAll('[data-rvr]')) {
    if (el !== active) el.value = next[+el.dataset.rvr] || '';
  }
}

