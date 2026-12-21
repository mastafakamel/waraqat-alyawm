// views/ai.js — قسم "تقرير الذكاء الاصطناعي" في تبويبة اليوم، والشاشة اللي بتعرض التقرير.
// التقرير متخزّن في اليوم نفسه: day.ai (اليومي) و day.aiw (الأسبوعي) = { t: النص، at: وقت عمله }.

import { reportBlocks, reportNext, decisionText, shortDate, addDays, dateTitle, fmtNum } from '../logic.js';
import { esc, ic, P } from '../ui.js';

const FIELD = { day: 'ai', week: 'aiw' };
const TITLE = { day: 'تقرير اليوم', week: 'تقرير الأسبوع' };

/** أول جملة في التقرير (مش العنوان)، عشان تبان تحت اسم التقرير. */
function preview(t) {
  const b = reportBlocks(t).find((x) => x.p || x.ul);
  return b ? (b.p || b.ul[0]) : '';
}

/** نص التقرير → HTML. كل الكلام بيتعمله esc، فمفيش أي HTML من الموديل بيتنفّذ. */
export function reportHtml(text) {
  return reportBlocks(text).map((b) => {
    if (b.h) return `<h3>${esc(b.h)}</h3>`;
    if (b.ul) return `<ul>${b.ul.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    return `<p>${esc(b.p)}</p>`;
  }).join('');
}

export function aiSection(s) {
  const off = s.sync === 'off' || s.sync === 'signedout';
  const row = (kind, empty) => {
    const rep = s.day[FIELD[kind]];
    let sub = esc(empty);
    let cls = '';
    // "بيحلل" و"محتاج تدخل" رمادي: مش بند ناقص، فمش كهرماني (DESIGN.md نسخة ٢)
    if (s.aiBusy === kind) {
      sub = 'بيحلل…';
    } else if (rep?.t) {
      sub = esc(preview(rep.t));
      cls = 'txt';
    } else if (off) {
      sub = 'محتاج تدخل بحسابك (الإعدادات ← المزامنة)';
    }
    return `<button class="lr c" type="button" data-act="ai" data-kind="${kind}"${s.aiBusy ? ' aria-busy="true"' : ''}>
      <span class="m"><span class="t">${TITLE[kind]}</span><span class="s ${cls}">${sub}</span></span>
      <span class="chev">${ic(P.chev)}</span></button>`;
  };
  return `<div class="sec"><b>تقرير الذكاء الاصطناعي</b></div>
    <section class="ledger">
      ${row('day', 'دوس وهيحلل اليوم ده')}
      ${row('week', 'آخر ٧ أيام لحد اليوم ده')}
      <button class="lr c" type="button" data-act="rrpick">
        <span class="m"><span class="t">فترة تانية…</span><span class="s">من يوم لـ يوم، بالتفصيل وعلى جزئين</span></span>
        <span class="chev">${ic(P.chev)}</span></button>
      ${s.rangeCount ? `<button class="lr c" type="button" data-act="rrlist">
        <span class="m"><span class="t">تقاريري</span><span class="s">${fmtNum(s.rangeCount)} ${s.rangeCount <= 10 && s.rangeCount > 2 ? 'تقارير' : 'تقرير'}</span></span>
        <span class="chev">${ic(P.chev)}</span></button>` : ''}
    </section>`;
}

// The editable preview is the exact request body; no digest is rebuilt after confirmation.
export function aiPreviewSheet(kind, digest) {
  return {
    label: `مراجعة ${TITLE[kind]}`,
    head: `<h2>راجع اللي هيتبعت</h2>`,
    body: `<p class="note">التحليل هيبعت النص ده إلى Groq عن طريق Supabase. ممكن يحتوي على ملاحظات شخصية ومبالغ من تسجيلاتك. احذف أي سطر أو قسم مش عايز تشاركه قبل الإرسال.</p>
      <p class="note">الأزرار دي بتشيل سطور واضحة فقط؛ راجع النص كله قبل ما تبعت.</p>
      <div class="ja-actions"><button type="button" class="b-sec" data-act="aifilter" data-filter="money">شيل سطور الفلوس</button>
      <button type="button" class="b-sec" data-act="aifilter" data-filter="notes">شيل سطور الملاحظات</button></div>
      <textarea class="fld" data-role="aidigest" aria-label="النص اللي هيتبعت" rows="16" maxlength="12000" dir="auto">${esc(digest)}</textarea>
      <small>النص اللي في الخانة هو اللي هيتبعت بالضبط. من ١٠ لـ ١٢٠٠٠ حرف.</small>`,
    foot: `<div class="foot2"><button class="b-sec" type="button" data-close>لأ</button>
      <button class="b-pri" type="button" data-act="aisend" data-kind="${kind}">ابعت وحلّل</button></div>`,
  };
}

export function filterReportLines(digest, category) {
  const pattern = category === 'money' ? /الفلوس|المصاريف|مصروف|صرف |دخل|صافي|ميزاني|جنيه|سقف المصروف|تحويش|ادخار|\bexp_cap\b/
    : /أهم حاجة|أولوية بكرة|تفاصيل الساعات|رفع طاقته|وطّى طاقته|اتعلم:|توتر:|قرار:|أجّل:|الناتج:|لحظات|أنماط محسوبة/;
  return String(digest).split('\n').filter(line => !pattern.test(line)).join('\n');
}

function when(at) {
  const d = new Date(at);
  return `${shortDate(at)}، الساعة ${d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}`;
}

/**
 * «خطوة لبكرة» من التقرير اليومي، وتحتها زرار يحطها في أولوية بكرة بخاناتها الأربعة.
 * بيظهر في تقرير النهارده بس، لأن أولوية بكرة بتتحفظ في اليوم اللي قبلها.
 */
function nextBox(rep, s) {
  const nx = reportNext(rep.t);
  if (!nx || s.cur !== s.today) return '';
  const txt = decisionText({ nextp: nx.what, npAmt: nx.amt, npAt: nx.at, npWhere: nx.where });
  const same = String(s.day.nextp || '').trim() === nx.what;
  const act = same
    ? '<p class="ai-next-ok">دي أولوية بكرة ✓</p>'
    : `<button class="b-sec full" type="button" data-act="ainext">${s.day.nextp ? 'خليها أولوية بكرة بدل اللي مكتوبة' : 'خليها أولوية بكرة'}</button>`;
  return `<div class="ai-next"><span class="lbl">خطوة لبكرة</span><b>${esc(txt || nx.what)}</b>${act}</div>`;
}

export function aiSheet(kind, s) {
  const rep = s.day[FIELD[kind]];
  const range = kind === 'week' ? `من ${shortDate(addDays(s.cur, -6))} لـ ${shortDate(s.cur)}` : dateTitle(s.cur);
  const body = rep?.t
    ? `<p class="note" style="margin:0">${range}</p>
      <div class="airep">${reportHtml(rep.t)}</div>
      ${kind === 'day' ? nextBox(rep, s) : ''}
      <p class="note" style="margin:0">اتعمل ${when(rep.at)}. التقرير اتبعت لـ Groq عبر Supabase بالنص اللي راجعته قبل الإرسال.</p>`
    : '<p class="empty-s">لسه مفيش تقرير.</p>';
  return {
    label: TITLE[kind],
    head: `<h2>${TITLE[kind]}</h2>`,
    body,
    foot: `<div class="foot2"><button class="b-sec" type="button" data-close>تمام</button>
      <button class="b-pri" type="button" data-act="airegen" data-kind="${kind}">حلّل تاني</button></div>`,
  };
}

/** وإنت مستني: زرار "حلّل تاني" بيقول "بيحلل…" ومايتداسش. */
export function updateAiSheet(sh, s) {
  const b = sh?.querySelector('[data-act="airegen"]');
  if (!b) return;
  b.textContent = s.aiBusy === b.dataset.kind ? 'بيحلل…' : 'حلّل تاني';
  b.disabled = !!s.aiBusy;
}
