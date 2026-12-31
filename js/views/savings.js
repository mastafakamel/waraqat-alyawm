// views/savings.js — «بحوّش لإيه»: أهداف تحويش، ولكل هدف مبلغ وميعاد اختياري، والحركات (حطّيت / سحبت).
// التحويش مش صرف، فمابيدخلش في مصاريف اليوم ولا السقف (logic.js: svPlan).

import { svView, svPlan, addMonths, monthName, fmtMoney as fmtNum, shortDate } from '../logic.js';
import { delLink, esc, ic, P } from '../ui.js';

/** سطر الخطة: محتاج كام في الشهر، أو هتوصل إمتى. */
function planText(p, g, ym) {
  if (p.done) return `وصلت ✓ ${fmtNum(p.saved)} ج`;
  if (p.late) return `الميعاد (${monthName(g.by, ym)}) عدّى، وفاضل ${fmtNum(p.left)} ج`;
  if (p.perMonth) {
    const last = p.months === 1;
    const share = last ? `${fmtNum(p.perMonth)} ج، والشهر ده آخر شهر` : `${fmtNum(p.perMonth)} ج في الشهر لحد ${monthName(g.by, ym)}`;
    const need = `محتاج ${share}`;
    return p.monthLeft > 0
      ? (p.thisMonth > 0 ? `${need}، فاضل منهم ${fmtNum(p.monthLeft)}${last ? '' : ' الشهر ده'}` : need)
      : `حطّيت نصيب الشهر ده ✓ (${share})`;
  }
  if (p.eta) return `بمعدّلك (${fmtNum(p.rate)} ج في الشهر) هتوصل في ${monthName(p.eta, ym)}`;
  return `فاضل ${fmtNum(p.left)} ج`;
}

function bar(pct) {
  return `<span class="sv-bar" role="img" aria-label="${fmtNum(pct)}٪"><i style="width:${pct}%"></i></span>`;
}

function row(g, today) {
  const p = svPlan(g, today);
  const ym = today.slice(0, 7);
  return `<button class="dbt-row sv-row${p.done ? ' done' : ''}" type="button" data-act="svopen" data-id="${esc(g.id)}">
      <span class="dbt-who"><b>${esc(g.n)}</b><small>${planText(p, g, ym)}</small>${bar(p.pct)}</span>
      <span class="dbt-left">${p.saved ? fmtNum(p.saved) : 'صفر'} <small>من ${fmtNum(+g.target)}</small></span>
    </button>`;
}

/** القسم في «الصورة كلها». */
export function savingsSection(s) {
  const v = svView(s.savings, s.today);
  const head = '<div class="sec"><b>بحوّش لإيه</b></div>';
  const add = '<button class="b-sec full" type="button" data-act="svnew">+ هدف تحويش</button>';
  if (!v.open.length && !v.done.length) {
    return `${head}<div class="panel dbt-empty">
        <p>لابتوب، أو فلوس طوارئ، أو مقدّم حاجة: حط المبلغ، ولو ليه ميعاد، هقولك محتاج تحوّش كام كل شهر.</p>
        ${add}</div>`;
  }
  const line = v.total > 0 ? `محوّش <b>${fmtNum(v.total)} ج</b>` : 'لسه ماحطّيتش حاجة';
  const done = v.done.length
    ? `<details class="dbt-done"><summary>وصلت (${fmtNum(v.done.length)})</summary><div class="dbt-list">${v.done.map((g) => row(g, s.today)).join('')}</div></details>` : '';
  return `${head}<div class="panel dbt-box">
      <p class="dbt-line">${line}</p>
      ${v.open.length ? `<div class="dbt-list">${v.open.map((g) => row(g, s.today)).join('')}</div>` : ''}
      ${add}${done}
    </div>`;
}

/** اختيار الميعاد: من غير ميعاد، أو آخر شهر من الشهر ده لـ ٣ سنين قدّام. */
function bySelect(by, today, role) {
  const ym = today.slice(0, 7);
  const opts = Array.from({ length: 36 }, (_, i) => addMonths(ym, i));
  if (by && !opts.includes(by)) opts.unshift(by);
  return `<label class="f"><span class="lbl">لحد إمتى؟</span>
    <select class="fld" data-role="${role}">
      <option value=""${by ? '' : ' selected'}>من غير ميعاد</option>
      ${opts.map((m) => `<option value="${m}"${m === by ? ' selected' : ''}>آخر ${monthName(m, '0000')}</option>`).join('')}
    </select></label>`;
}

/** شاشة هدف جديد. */
export function svNewSheet(s) {
  return {
    label: 'هدف تحويش',
    head: '<h2>هدف تحويش</h2>',
    body: `<form class="addform" data-act="svsave">
        <input class="fld" data-role="svn" placeholder="بتحوّش لإيه؟ زي: لابتوب" aria-label="الهدف" autocomplete="off" enterkeyhint="next" data-focus>
        <label class="amt"><input class="fld amt-in" data-role="svt" inputmode="decimal" placeholder="محتاج كام؟" aria-label="المبلغ" autocomplete="off" enterkeyhint="next"><span>جنيه</span></label>
        ${bySelect('', s.today, 'svby')}
        <label class="f"><span class="lbl">محوّش منه كام دلوقتي؟ (اختياري)</span><span class="amt"><input class="fld amt-in" data-role="svhave" inputmode="decimal" placeholder="صفر" autocomplete="off" enterkeyhint="done"><span>جنيه</span></span></label>
        <button class="b-pri" type="submit">احفظ</button>
      </form>`,
  };
}

/** شاشة هدف موجود. */
export function svSheet(g, s) {
  return {
    label: g.n,
    head: `<h2>${esc(g.n)}</h2>`,
    body: `<div data-out="svinfo">${svInfo(g, s.today)}</div>
      <details class="dbt-edit"><summary>عدّل الهدف أو المبلغ أو الميعاد</summary>
        <form class="addform" data-act="svedit">
          <input class="fld" data-role="sven" value="${esc(g.n)}" aria-label="الهدف" autocomplete="off">
          <label class="amt"><input class="fld amt-in" data-role="svet" inputmode="decimal" value="${esc(g.target)}" aria-label="المبلغ" autocomplete="off"><span>جنيه</span></label>
          ${bySelect(g.by || '', s.today, 'sveby')}
          <button class="b-sec" type="submit">احفظ التعديل</button>
        </form>
      </details>
      ${delLink('svdel', 'امسح الهدف', `data-id="${esc(g.id)}" data-close-after`)}`,
    foot: '<button class="b-pri" type="button" data-close>تمام</button>',
  };
}

/** الجزء اللي بيتحدّث بعد كل حركة. */
export function svInfo(g, today) {
  const p = svPlan(g, today);
  const ym = today.slice(0, 7);
  const big = p.done ? `<b>وصلت ✓</b> ${fmtNum(p.saved)} ج`
    : p.saved ? `محوّش <b>${fmtNum(p.saved)} ج</b> من ${fmtNum(+g.target)}`
      : `الهدف <b>${fmtNum(+g.target)} ج</b>، ولسه ماحطّيتش حاجة`;
  const moves = (g.moves || []).map((m, i) => ({ m, i })).reverse().map(({ m, i }) => `<div class="ex">
      <span class="a">${fmtNum(Math.abs(m.a))} ج</span>
      <span class="w">${m.a < 0 ? 'سحبت' : 'حطّيت'}</span>
      <span class="c">${shortDate(m.d)}</span>
      <button class="del" type="button" data-act="svmdel" data-row="${esc(JSON.stringify(m))}" data-i="${i}" aria-label="امسح حركة ${fmtNum(Math.abs(m.a))} جنيه">${ic(P.close)}</button>
    </div>`).join('');
  const ph = p.monthLeft > 0 ? fmtNum(p.monthLeft) : 'المبلغ';
  return `<p class="mv-big">${big}</p>${bar(p.pct)}<span class="mv-sub">${planText(p, g, ym)}</span>
    <form class="addform dbt-pay" data-act="svin">
      <label class="amt"><input class="fld amt-in" data-role="svamt" inputmode="decimal" placeholder="${ph}" aria-label="المبلغ" autocomplete="off" enterkeyhint="done"><span>جنيه</span></label>
      <button class="b-pri" type="submit">حطّيت</button>
      ${p.saved > 0 ? '<button class="b-sec" type="button" data-act="svout">سحبت</button>' : ''}
    </form>
    ${p.monthLeft > 0 ? `<p class="note" style="margin:0">لو سبت الخانة فاضية ودوست «حطّيت»، بيتسجل نصيب الشهر ده (${fmtNum(p.monthLeft)} ج)</p>` : ''}
    ${moves ? `<div class="sec"><b>الحركات</b></div><div class="explist">${moves}</div>` : ''}`;
}
