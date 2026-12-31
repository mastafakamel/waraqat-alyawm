// views/report.js — شاشات «تقرير الفترة» (2026-12-21): اختيار الفترة، والمراجعة، والتقرير بكروته، و«تقاريري».
// كل كلام الموديل وكلامك بيعدّي من esc، فمفيش HTML بيتنفّذ. والقواعد من DESIGN.md: زرار أساسي واحد، و«امسح» لينك رمادي.

import { esc } from '../ui.js';
import { fmtNum, fmtRemTime, shortDate } from '../logic.js';
import { RANGE_SECTIONS, evidenceMap, reportStage, reportUsage, verdictWord } from '../report.js';
import { safetyCard } from './journal-ai.js';

const LEVEL = { high: 'عالي', medium: 'متوسط', low: 'قليل' };
const days = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${fmtNum(n)} أيام` : `${fmtNum(n)} يوم`);
export const rangeLabel = (from, to) => (from === to ? shortDate(from) : `من ${shortDate(from)} لـ ${shortDate(to)}`);

// ---------- اختيار الفترة ----------

/** p: { presets, from, to, today, firstDay, check: validRange، logged } */
export function rangePickSheet(p) {
  const picks = p.presets.map((x) => `<button class="pk" type="button" data-act="rrpreset" data-from="${x.from}" data-to="${x.to}"
    aria-pressed="${x.from === p.from && x.to === p.to}">${esc(x.label)}</button>`).join('');
  return {
    label: 'تقرير فترة',
    head: '<h2>تقرير فترة</h2>',
    body: `<p class="note">اختار الفترة اللي عايز تحللها: من يوم لـ يوم، لحد ٩٢ يوم.</p>
      <div class="picks" role="group" aria-label="اختصارات">${picks}</div>
      <div class="g2">
        <label class="f"><span class="lbl">من</span><input class="fld" type="date" data-role="rrfrom" value="${esc(p.from)}" min="${esc(p.firstDay)}" max="${esc(p.today)}"></label>
        <label class="f"><span class="lbl">لـ</span><input class="fld" type="date" data-role="rrto" value="${esc(p.to)}" min="${esc(p.firstDay)}" max="${esc(p.today)}"></label>
      </div>
      <p class="note" data-rrcount aria-live="polite">${rangeCountLine(p.check, p.logged)}</p>`,
    foot: `<button class="b-pri" type="button" data-act="rrnext"${p.check.ok ? '' : ' disabled'}>كمّل</button>`,
  };
}

const RANGE_ERR = {
  format: 'اختار التاريخين.',
  order: 'البداية لازم تبقى قبل النهاية.',
  future: 'النهاية مش ممكن تبقى بعد النهارده.',
  before: 'مفيش تسجيل في الفترة دي خالص.',
};
/** السطر اللي تحت التاريخين: «اتسجل ١١ من ١٤ يوم»، أو ليه الفترة مش نافعة. */
export function rangeCountLine(check, logged) {
  if (!check.ok) return check.error === 'long' ? `الفترة ${days(check.n)}، والحد ٩٢ يوم.` : RANGE_ERR[check.error] || '';
  const start = check.clamped ? ` (من أول يوم متسجل، ${shortDate(check.from)})` : '';
  return `اتسجل ${fmtNum(logged)} من ${days(check.n)}${start}.`;
}

// ---------- المراجعة ----------

const LABEL = Object.fromEntries(RANGE_SECTIONS);

/** النسخة اللي بتتحدّث وإنت بتعدّل النص: الحروف وتقدير الـ tokens قدام الحد. */
export function rangeSizeLine(chars, tokens, max) {
  return `${fmtNum(chars)} حرف، حوالي ${fmtNum(tokens)} token${chars > max ? `. أكبر من الحد (${fmtNum(max)} حرف)، فالتقرير ممكن يترفض أو يتقص` : ''}.`;
}

/** r: { from, to, n, text, meta (من buildRangeDigest) } */
export function rangeReviewSheet(r) {
  const m = r.meta;
  const checks = RANGE_SECTIONS.map(([k, l]) => `<label><input type="checkbox" data-role="rrinc" value="${k}"${m.include[k] === false ? '' : ' checked'}>${esc(l)}</label>`).join('');
  const omitted = m.omitted.length ? `اتشال عشان الحجم: ${m.omitted.map((o) => esc(o.title)).join('، ')}.` : '';
  const small = m.compressed.length ? ` واتصغّر: ${m.compressed.map((id) => (id === 'days' ? 'اليوم بيومه' : esc(id))).join('، ')}.` : '';
  return {
    label: 'راجع اللي هيتبعت',
    head: '<h2>راجع اللي هيتبعت</h2>',
    body: `<p class="note">${rangeLabel(r.from, r.to)}، ${days(r.n)}. النص ده هيتبعت لـ Groq عن طريق Supabase، وفيه ملاحظاتك الشخصية.</p>
      <section class="panel ja-card">
        <b>هيتبعت إيه</b>
        ${checks}
        ${m.include.profile !== false && m.profileEmpty ? '<p class="note">«ملفي» لسه فاضي، فالتقرير هيبقى أعم. <button type="button" class="life-link" data-act="rrprofile">اكتبه</button></p>' : ''}
        ${omitted || small ? `<small data-rromit>${omitted}${small}</small>` : ''}
      </section>
      <label class="f"><span class="lbl">ده اللي هيتبعت بالظبط<small class="lbl-h">تقدر تشيل أي سطر</small></span>
        <textarea class="fld" data-role="rrtext" rows="14" maxlength="16000" dir="auto" data-nobidi>${esc(r.text)}</textarea></label>
      <small data-rrsize aria-live="polite">${rangeSizeLine(m.chars, m.tokens, m.max)}</small>
      <p class="note">التقرير على جزئين، بينهم حوالي دقيقة، وبياخد ٢ من حد النهارده. ولو Groq كان مشغول بنعيد المحاولة مرة لوحدنا، وبتتحسب كمان.</p>`,
    foot: `<div class="foot2"><button class="b-sec" type="button" data-act="rrpick">رجوع</button>
      <button class="b-pri" type="button" data-act="rrsend">ابعت وحلّل</button></div>`,
  };
}

// ---------- التقرير ----------

/** «الدليل» تحت الكارت: السطور نفسها من النص اللي اتبعت. */
function evBox(ids, map) {
  if (!ids?.length) return '';
  return `<details class="rr-ev"><summary>الدليل (${ids.map(esc).join('، ')})</summary>
    <ul>${ids.map((id) => `<li><b>${esc(id)}</b> <bdi>${esc(map.get(id) || 'السطر ده اتشال من النص قبل الإرسال')}</bdi></li>`).join('')}</ul></details>`;
}
const p = (label, text) => (text ? `<p>${label ? `<span class="mut">${label}:</span> ` : ''}${esc(text)}</p>` : '');
const sec = (title, body) => (body ? `<div class="sec"><b>${title}</b></div>${body}` : '');
const cardHtml = (inner, ev, map, extra = '') => `<section class="panel ja-card">${inner}${extra}${evBox(ev, map)}</section>`;

function rawBox(part) {
  return `<section class="panel ja-card"><b>الرد ماجاش بالشكل المتوقع</b>
    <p class="note">ده النص زي ما رجع، من غير أزرار. ممكن تحلّل تاني.</p><pre dir="auto">${esc(part.raw)}</pre></section>`;
}

function partA(a, map, dropped) {
  const head = `<section class="panel ja-card"><b>${esc(a.headline)}</b>
    <p><span class="rr-verdict" data-v="${esc(a.verdict)}">${verdictWord(a.verdict)}</span></p>
    ${a.summary.length ? `<ul>${a.summary.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul>` : ''}
    ${a.data_quality.note ? `<small>البيانات: ${esc(a.data_quality.note)} (الثقة: ${LEVEL[a.data_quality.confidence]})</small>` : ''}
    ${dropped ? `<small>اتشال ${fmtNum(dropped)} من كلام التقرير لأنه مالوش دليل من بياناتك.</small>` : ''}
    ${evBox([...new Set(a.summary.flatMap((x) => x.evidence))], map)}</section>`;
  const wins = a.wins.map((w) => cardHtml(`<b>${esc(w.title)}</b>${p('', w.detail)}${p('ليه نفع', w.why)}`, w.evidence, map)).join('');
  const misses = a.misses.map((w) => cardHtml(`<b>${esc(w.title)}</b>${p('', w.detail)}${p('السبب المحتمل', w.cause)}<small>متأكد: ${LEVEL[w.confidence]}</small>`, w.evidence, map)).join('');
  const pats = a.patterns.map((w) => cardHtml(`<b>${esc(w.name)}</b>${p('', w.chain)}
    <small>${w.times >= 2 ? `اتكرر ${w.times === 2 ? 'مرتين' : `${fmtNum(w.times)} ${w.times <= 10 ? 'مرات' : 'مرة'}`}` : 'مرة واحدة، لسه مش نمط'}، ومتأكد: ${LEVEL[w.confidence]}</small>
    ${p('ليه', w.why)}${p('مربوط بـ', w.trait)}`, w.evidence, map)).join('');
  const cmp = a.compare.length ? cardHtml(`<ul>${a.compare.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul>`, [...new Set(a.compare.flatMap((x) => x.evidence))], map) : '';
  return `${head}${sec('نجحت في إيه', wins)}${sec('فشلت في إيه', misses)}${sec('أنماط بتتكرر', pats)}
    ${sec('قدام الفترة اللي قبلها', cmp)}${a.watch ? sec('راقب الفترة الجاية', `<section class="panel ja-card"><p>${esc(a.watch)}</p></section>`) : ''}`;
}

function partB(b, map, s, data) {
  const done = (i) => (data.actions || []).filter((x) => x.i === i).map((x) => x.action?.kind);
  const imps = b.improvements.map((w, i) => {
    const did = done(i);
    const acts = `<div class="ja-actions">${did.includes('task') ? '<small>اتحوّلت لمهمة ✓</small>' : `<button type="button" class="life-link" data-act="rract" data-v="task" data-i="${i}">حوّلها لمهمة</button>`}
      ${did.includes('experiment') ? '<small>بقت تجربة الأسبوع الجاي ✓</small>' : `<button type="button" class="life-link" data-act="rract" data-v="experiment" data-i="${i}">جرّبها الأسبوع الجاي</button>`}</div>`;
    return cardHtml(`${w.target ? `<small>${esc(w.target)}</small>` : ''}<b>${esc(w.what)}</b>${p('الحد الأدنى', w.minimum)}
      ${p('إمتى وفين', [w.when, w.where].filter(Boolean).join('، '))}${p('لو حصل كذا', w.if_then)}${p('ليه يناسبك', w.fits_you)}`, w.evidence, map, acts);
  }).join('');
  const t = b.trajectory;
  const traj = t.if_continue.length || t.if_improve.length ? cardHtml(`${t.if_continue.length ? `<b>لو كمّلت كده</b><ul>${t.if_continue.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${t.if_improve.length ? `<b>لو طبّقت</b><ul>${t.if_improve.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`, t.evidence, map) : '';
  let tm = '';
  if (b.tomorrow) {
    const x = b.tomorrow;
    const meta = [x.amt, x.at && fmtRemTime(x.at), x.where].filter(Boolean).join('، ');
    const set = (data.actions || []).some((a) => a.action?.kind === 'tomorrow');
    const btn = set ? '<p class="ai-next-ok">دي سطر بكرة ✓</p>'
      : s.canTomorrow ? '<button class="b-sec full" type="button" data-act="rract" data-v="tomorrow">خليها سطر بكرة</button>' : '';
    tm = `<div class="ai-next"><span class="lbl">خطوة لبكرة</span><b>${esc(x.what)}</b>${meta ? `<small>${esc(meta)}</small>` : ''}${btn}</div>`;
  }
  const notes = b.profile_notes.map((n, i) => {
    const st = data.notes?.[i];
    const body = st === 'saved' ? '<small>اتحفظت في «اللي فاكره عني» ✓</small>' : st === 'declined' ? '<small>مش هتتحفظ</small>'
      : `<div class="ja-actions"><button type="button" class="life-link" data-act="rrnote" data-v="remember" data-i="${i}">افتكرها</button>
        <button type="button" class="life-link" data-act="rrnote" data-v="decline" data-i="${i}">لأ</button></div>
        <details><summary>عدّلها</summary><textarea class="fld" rows="2" maxlength="200" data-role="rrnotetext" data-i="${i}">${esc(n.text)}</textarea>
        <button type="button" class="life-link" data-act="rrnote" data-v="edited" data-i="${i}">احفظ النسخة دي</button></details>`;
    return cardHtml(`<p>${esc(n.text)}</p>`, n.evidence, map, body);
  }).join('');
  const qs = b.questions.length ? `<section class="panel ja-card"><ul>${b.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section>` : '';
  return `${sec('إزاي تحسّن', imps)}${sec('هتوصل لفين', traj)}${tm}${sec('ملاحظات عنك', notes)}${sec('سجّل المرة الجاية', qs)}`;
}

function when(at) {
  const d = new Date(at);
  return `${shortDate(at)}، الساعة ${d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}`;
}

/** s: { busy: { id, stage, until }، canTomorrow } */
export function reportSheet(doc, s = {}) {
  const d = doc.data;
  const map = evidenceMap(d.sent?.text);
  const stage = reportStage(d);
  const busy = s.busy?.id === doc.id ? s.busy : null;
  const a = d.parts?.a;
  let body;
  if (!a) body = `<p class="note" data-rrwait>${busy ? 'الجزء الأول بيتجهّز…' : 'التقرير ماكملش.'}</p>`;
  else if (stage === 'risk') body = safetyCard;
  else body = a.raw ? rawBox(a) : partA(a.result, map, a.dropped);
  if (stage === 'needB' || stage === 'done') {
    const b = d.parts.b;
    let bHtml = '';
    if (b) bHtml = b.raw ? rawBox(b) : partB(b.result, map, s, d);
    else if (busy) {
      const left = busy.until ? Math.max(0, Math.ceil((busy.until - Date.now()) / 1000)) : 0;
      bHtml = `<p class="note" data-rrwait aria-live="polite">${busy.stage === 'wait' ? `الجزء التاني بيتجهّز… <span data-rrleft>${fmtNum(left)}</span> ثانية` : 'الجزء التاني بيتجهّز…'}</p>`;
    } else bHtml = '<section class="panel ja-card"><b>الجزء التاني (الخطة والتوقّع) ماوصلش</b><button type="button" class="b-sec" data-act="rrcont">كمّل الجزء التاني</button><small>بياخد ١ من حد النهارده.</small></section>';
    // «الخطة» عنوان لمكان الجزء التاني وهو لسه جاي. ولما يوصل، أقسامه ليها عناوينها
    body += `<div class="rr-part">${b && !b.raw ? '' : '<div class="sec"><b>الخطة</b></div>'}${bHtml}</div>`;
  }
  const u = reportUsage(d);
  const usage = u ? `، ${fmtNum(u.prompt + u.completion)} token (${fmtNum(u.prompt)} اتبعت${u.cached ? ` منهم ${fmtNum(u.cached)} cached` : ''}، و${fmtNum(u.completion)} رد)` : '';
  return {
    label: 'تقرير الفترة',
    head: `<h2>تقرير الفترة</h2>`,
    body: `<div class="rr" data-rrdoc="${esc(doc.id)}"><p class="note">${rangeLabel(d.from, d.to)}، ${days(d.n || 1)}.</p>${body}
      <p class="note">اتعمل ${when(d.createdAt)}${d.model ? ` بـ ${esc(d.model)}` : ''}${usage}. اتبعت لـ Groq عبر Supabase بالنص اللي راجعته.</p>
      <button class="ja-del" type="button" data-act="rrdel">امسح التقرير</button></div>`,
    foot: `<div class="foot2"><button class="b-sec" type="button" data-close>تمام</button>
      <button class="b-pri" type="button" data-act="rrredo"${busy ? ' disabled' : ''}>${busy ? 'بيحلل…' : 'حلّل تاني'}</button></div>`,
  };
}

/** «تقاريري»: الأحدث فوق. */
export function reportsListSheet(reports) {
  const rows = reports.map((r) => {
    const d = r.data;
    const st = reportStage(d);
    const sub = st === 'risk' ? 'سلامتك أهم حاجة' : d.parts?.a?.result?.headline || (d.parts?.a?.raw ? 'رد مش بالشكل المتوقع' : 'ماكملش');
    const more = st === 'needB' ? ' · ناقص الجزء التاني' : '';
    return `<button class="lr c" type="button" data-act="rropen" data-id="${esc(r.id)}">
      <span class="m"><span class="t">${rangeLabel(d.from, d.to)}</span><span class="s txt">${esc(sub)}${more}</span></span></button>`;
  }).join('');
  return {
    label: 'تقاريري',
    head: '<h2>تقاريري</h2>',
    body: rows ? `<section class="ledger">${rows}</section>` : '<p class="empty-s">لسه مفيش تقارير فترة.</p>',
    foot: '<button class="b-pri" type="button" data-act="rrpick">تقرير فترة جديد</button>',
  };
}
