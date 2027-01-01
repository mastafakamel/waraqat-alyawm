// views/accounts.js — «فلوسي فين»: الكاش والبنك والمحفظة، والرصيد بيتحسب لوحده، والتحويل، و«طابق».
// الحساب ورصيده في logic.js (acFlows / acBalance). اللي من غير حساب بيروح للأساسي.

import { canTransfer, acDefault, acBalance, acFlows, acLastCheck, svView, fmtMoney as fmtNum, shortDate, addDays } from '../logic.js';
import { delLink, esc, ic, P } from '../ui.js';

const NAME_HINTS = ['كاش', 'البنك', 'فودافون كاش', 'InstaPay'];
const money = (a) => `${a < 0 ? '−' : ''}${fmtNum(Math.abs(a))}`;

/** صف اختيار الحساب في الفورمات. بيظهر بس لو فيه أكتر من حساب. sel = id أو null (الأساسي). */
export function acChips(s, sel, act, lbl) {
  const list = s.accounts || [];
  if (list.length < 2) return '';
  const cur = String(sel ?? acDefault(list).id);
  return `<div class="cats acs" role="group" aria-label="${lbl}"><span class="acs-l">${lbl}</span>${list.map((a) => {
    const on = String(a.id) === cur;
    return `<button class="cat${on ? ' on' : ''}" type="button" data-act="${act}" data-id="${esc(a.id)}" data-keep aria-pressed="${on}">${esc(a.n)}</button>`;
  }).join('')}</div>`;
}

/** ctx للحسابات من الحالة + الأيام. */
export function acCtx(s, days) {
  return { accounts: s.accounts || [], days, debts: s.debts || [], recurring: s.recurring || [] };
}

function checkText(acc, today) {
  const checks = (acc.adj || []).filter((x) => !x.first);
  const last = checks.length ? acLastCheck({ adj: checks }) : acc.since;
  if (!last) return '';
  const verb = checks.length ? 'اتطابق' : 'اتضاف';
  if (last === today) return `${verb} النهارده`;
  if (last === addDays(today, -1)) return `${verb} امبارح`;
  return checks.length ? `آخر مطابقة ${shortDate(last)}` : `اتضاف ${shortDate(last)}`;
}

/** القسم في «الصورة كلها». days من allDays. */
export function accountsSection(s, days) {
  const list = s.accounts || [];
  const head = '<div class="sec"><b>فلوسي فين</b></div>';
  if (!list.length) {
    return `${head}<div class="panel dbt-empty">
        <p>الكاش اللي معاك، والبنك، والمحفظة: اكتب في كل واحد كام مرة واحدة، وبعد كده الرصيد بيتحسب لوحده من المصاريف والدخل. ولما تحب تتأكد، دوس «طابق» واكتب اللي معاك فعلاً.</p>
        <button class="b-sec full" type="button" data-act="acnew">+ ضيف حساب</button></div>`;
  }
  const ctx = acCtx(s, days);
  const def = acDefault(list);
  const bals = list.map((a) => ({ a, bal: acBalance(a, ctx) }));
  const total = bals.reduce((t, x) => t + Math.round(x.bal * 100), 0) / 100;
  const invalid = days.filter(({ key, data }) => data?.tr?.some(x => !canTransfer(list, x.f, x.t, key))).length;
  const saved = svView(s.savings, s.today).total;
  // المحوّش لأهداف جوه الحسابات (التحويش مش بيطلّع فلوس). لو أكتر من اللي فيها، يبقى فيه حساب لسه ماتضافش
  const sub = !(saved > 0) ? ''
    : `<p class="note" style="margin:0">${saved <= total
      ? `منهم ${fmtNum(saved)} ج محوّش لأهداف، فالحر <b class="ac-free">${money(total - saved)} ج</b>`
      : `المحوّش لأهداف ${fmtNum(saved)} ج، أكتر من اللي في الحسابات: لو حاطه في مكان تاني، ضيفه حساب`}</p>`;
  const rows = bals.map(({ a, bal }) => `<button class="dbt-row" type="button" data-act="acopen" data-id="${esc(a.id)}">
      <span class="dbt-who"><b>${esc(a.n)}</b><small>${[String(a.id) === String(def.id) && list.length > 1 ? 'الأساسي' : '', checkText(a, s.today)].filter(Boolean).join('، ')}</small></span>
      <span class="dbt-left${bal < 0 ? ' neg' : ''}">${money(bal)} <small>ج</small></span>
    </button>`).join('');
  return `${head}<div class="panel dbt-box">
      <p class="dbt-line">معاك <b>${money(total)} ج</b></p>${sub}
      ${invalid ? `<p class="note">فيه تحويلات في ${fmtNum(invalid)} يوم خارج تواريخ الحسابات أو لحساب مفقود. استبعدناها من الرصيد عند الطرفين.</p>` : ''}
      <div class="dbt-list">${rows}</div>
      <div class="dbt-adds">
        <button class="b-sec" type="button" data-act="acnew">+ حساب</button>
        ${list.length > 1 ? '<button class="b-sec" type="button" data-act="trnew">تحويل بينهم</button>' : ''}
      </div>
    </div>`;
}

/** شاشة حساب جديد. */
export function acNewSheet(s) {
  const first = !(s.accounts || []).length;
  return {
    label: 'حساب جديد',
    head: '<h2>حساب جديد</h2>',
    body: `<form class="addform" data-act="acsave">
        <input class="fld" data-role="acn" placeholder="اسمه، زي: كاش" aria-label="اسم الحساب" autocomplete="off" enterkeyhint="next" data-focus>
        <div class="cats">${NAME_HINTS.map((n) => `<button class="cat" type="button" data-act="acname" data-v="${esc(n)}" data-keep>${esc(n)}</button>`).join('')}</div>
        <label class="f"><span class="lbl">فيه كام دلوقتي؟</span><span class="amt"><input class="fld amt-in" data-role="acbal" inputmode="decimal" placeholder="صفر" autocomplete="off" enterkeyhint="done"><span>جنيه</span></span></label>
        <button class="b-pri" type="submit">احفظ</button>
      </form>
      <p class="note" style="margin:0">${first
    ? 'ده هيبقى الحساب الأساسي: أي مصروف أو دخل بيتحسب عليه، إلا لو اخترت غيره.'
    : 'المصروف بيتحسب على الأساسي، ولو دفعت من الحساب ده اختاره في الفورم بدوسة.'}</p>`,
  };
}

/** شاشة الحساب: الرصيد، و«طابق»، والحركات، والتعديل. */
export function acSheet(acc, s) {
  const list = s.accounts || [];
  const isDef = String(acDefault(list)?.id) === String(acc.id);
  return {
    label: acc.n,
    head: `<h2>${esc(acc.n)}</h2>`,
    body: `<div data-out="acinfo"></div>
      <details class="dbt-edit"><summary>عدّل الاسم${isDef || list.length < 2 ? '' : '، أو خليه الأساسي'}</summary>
        <form class="addform" data-act="acedit">
          <input class="fld" data-role="acen" value="${esc(acc.n)}" aria-label="الاسم" autocomplete="off">
          <button class="b-sec" type="submit">احفظ الاسم</button>
        </form>
        ${isDef || list.length < 2 ? '' : `<button class="b-sec full" type="button" data-act="acdef" data-id="${esc(acc.id)}">خليه الأساسي</button>`}
      </details>
      ${delLink('acdel', 'امسح الحساب', `data-id="${esc(acc.id)}" data-close-after`)}`,
    foot: '<button class="b-pri" type="button" data-close>تمام</button>',
  };
}

/** الجزء اللي بيتحدّث: الرصيد، وفورم «طابق»، وآخر الحركات. */
export function acInfo(acc, s, days) {
  const ctx = acCtx(s, days);
  const flows = acFlows(acc, ctx);
  const bal = flows.reduce((t, f) => t + Math.round(f.a * 100), 0) / 100;
  const rows = flows.slice(0, 40).map((f) => `<div class="ex">
      <span class="a${f.a >= 0 ? ' inc' : ''}">${f.a >= 0 ? '+' : '−'}${fmtNum(Math.abs(f.a))}</span>
      <span class="w">${esc(f.t)}</span>
      <span class="c">${shortDate(f.d)}</span>
      ${(f.k === 'tr' || (f.k === 'adj' && !f.first))
    ? `<button class="del" type="button" data-act="acfdel" data-k="${f.k}" data-d="${f.d}" data-row="${esc(JSON.stringify(f.row))}" data-i="${f.i}" aria-label="امسح ${esc(f.t)}">${ic(P.close)}</button>` : '<span></span>'}
    </div>`).join('');
  return `<p class="mv-big">فيه <b>${money(bal)} ج</b></p>
    <span class="mv-sub">${checkText(acc, s.today) || ''}</span>
    <form class="addform dbt-pay" data-act="acrec">
      <label class="amt"><input class="fld amt-in" data-role="acreal" inputmode="decimal" placeholder="معاك فعلاً كام؟" aria-label="معاك فعلاً كام" autocomplete="off" enterkeyhint="done"><span>جنيه</span></label>
      <button class="b-pri" type="submit">طابق</button>
    </form>
    <p class="note" style="margin:0">لو الرقم مختلف، الفرق بيتسجل كحركة لوحده، والرصيد يبقى زي اللي معاك.</p>
    ${rows ? `<div class="sec"><b>الحركات</b><span class="mut">الأحدث الأول</span></div><div class="explist">${rows}</div>` : ''}`;
}

/** شاشة التحويل: من، لـ، كام. */
export function trSheet(s, f) {
  return {
    label: 'تحويل',
    head: '<h2>تحويل بين الحسابات</h2>',
    body: `<form class="addform" data-act="trsave">
        <p class="note">بتاريخ ${shortDate(s.cur)}</p>
        <div data-out="trpick">${trPick(s, f)}</div>
        <label class="amt"><input class="fld amt-in" data-role="tramt" inputmode="decimal" placeholder="كام؟" aria-label="المبلغ" autocomplete="off" enterkeyhint="done" data-focus><span>جنيه</span></label>
        <button class="b-pri" type="submit">حوّل</button>
      </form>
      <p class="note" style="margin:0">زي ما تسحب من الـ ATM: البنك بيقلّ والكاش بيزيد. التحويل مش صرف.</p>`,
  };
}
export function trPick(s, f) {
  const list = s.accounts || [];
  const row = (lbl, act, sel, skip) => `<div class="cats acs" role="group" aria-label="${lbl}"><span class="acs-l">${lbl}</span>${list.filter((a) => String(a.id) !== String(skip)).map((a) => {
    const on = String(a.id) === String(sel);
    return `<button class="cat${on ? ' on' : ''}" type="button" data-act="${act}" data-id="${esc(a.id)}" data-keep aria-pressed="${on}">${esc(a.n)}</button>`;
  }).join('')}</div>`;
  return row('من', 'trf', f.f) + row('لـ', 'trt', f.t, f.f);
}
