// views/debts.js — «اللي عليّا واللي ليّا»: سلف عليك لناس، وفلوس ليك عند ناس، والدفعات على مراحل.
// السداد مش صرف ولا دخل، فمابيدخلش في مصاريف اليوم ولا السقف (logic.js: debtsView).

import { debtLeft, debtPaid, debtsView, fmtMoney as fmtNum, shortDate } from '../logic.js';
import { delLink, esc, ic, P } from '../ui.js';

const DIRS = [['owe', 'عليّا لحد'], ['owed', 'ليّا عند حد']];

function row(d) {
  const left = debtLeft(d);
  const paid = debtPaid(d);
  const done = left <= 0;
  const sub = done
    ? `${fmtNum(d.a)} ج، ${d.dir === 'owed' ? 'استلمتها كلها' : 'اتدفعت كلها'}`
    : paid > 0 ? `من ${fmtNum(d.a)}، ${d.dir === 'owed' ? 'استلمت' : 'دفعت'} ${fmtNum(paid)}`
      : `من ${shortDate(d.d)}${d.note ? `، ${esc(d.note)}` : ''}`;
  return `<button class="dbt-row${done ? ' done' : ''}" type="button" data-act="dbtopen" data-id="${esc(d.id)}">
      <span class="dbt-who"><b>${esc(d.who)}</b><small>${sub}</small></span>
      <span class="dbt-left">${done ? '✓' : `${fmtNum(left)} <small>ج</small>`}</span>
    </button>`;
}

function group(title, list, total) {
  if (!list.length) return '';
  return `<div class="dbt-g"><div class="dbt-gh"><span>${title}</span><b>${fmtNum(total)} ج</b></div>
    <div class="dbt-list">${list.map(row).join('')}</div></div>`;
}

/** القسم في «الصورة كلها». */
export function debtsSection(s) {
  const v = debtsView(s.debts);
  const head = '<div class="sec"><b>اللي عليّا واللي ليّا</b></div>';
  const adds = `<div class="dbt-adds">${DIRS.map(([k, l]) => `<button class="b-sec" type="button" data-act="dbtnew" data-v="${k}">+ ${l}</button>`).join('')}</div>`;
  if (!v.open.length && !v.done.length) {
    return `${head}<div class="panel dbt-empty">
        <p>سلفة عليك لحد، أو فلوس ليك عند حد. سجّلها هنا، وكل ما تدفع أو يرجّعلك جزء، اللي فاضل بيتحسب لوحده.</p>
        ${adds}</div>`;
  }
  const parts = [];
  if (v.owe) parts.push(`عليك <b>${fmtNum(v.owe)} ج</b>`);
  if (v.owed) parts.push(`وليك <b>${fmtNum(v.owed)} ج</b>`);
  const line = parts.length ? parts.join('، ').replace(/^و/, '') : 'مفيش حاجة مفتوحة، كله خلص';
  const owe = v.open.filter((d) => d.dir !== 'owed');
  const owed = v.open.filter((d) => d.dir === 'owed');
  const done = v.done.length
    ? `<details class="dbt-done"><summary>خلصت (${fmtNum(v.done.length)})</summary><div class="dbt-list">${v.done.map(row).join('')}</div></details>` : '';
  return `${head}<div class="panel dbt-box">
      <p class="dbt-line">${line}</p>
      ${group('عليّا', owe, v.owe)}${group('ليّا', owed, v.owed)}
      ${adds}${done}
    </div>`;
}

/** شاشة دين جديد. */
export function debtNewSheet(f) {
  return {
    label: 'دين جديد',
    head: '<h2>دين جديد</h2>',
    body: `<div class="mseg" role="group" aria-label="النوع" data-out="dbtdir">${dirSeg(f.dir)}</div>
      <form class="addform" data-act="dbtsave">
        <input class="fld" data-role="dbwho" placeholder="${f.dir === 'owed' ? 'عند مين؟' : 'لمين؟'}" aria-label="الاسم" autocomplete="off" enterkeyhint="next" data-focus>
        <label class="amt"><input class="fld amt-in" data-role="dbamt" inputmode="decimal" placeholder="المبلغ" aria-label="المبلغ" autocomplete="off" enterkeyhint="next"><span>جنيه</span></label>
        <input class="fld" data-role="dbnote" placeholder="ملاحظة (اختياري)، زي: هرجّعها أول الشهر" aria-label="ملاحظة" autocomplete="off" enterkeyhint="done">
        <button class="b-pri" type="submit">احفظ</button>
      </form>`,
  };
}
export function dirSeg(dir) {
  return DIRS.map(([k, l]) => `<button type="button" data-act="dbtdir" data-v="${k}" data-keep aria-pressed="${dir === k}">${l}</button>`).join('');
}

/** شاشة دين موجود: اللي فاضل، والدفعات، ودفعة جديدة، والتعديل. */
export function debtSheet(d) {
  return {
    label: d.who,
    head: `<h2>${esc(d.who)}</h2>`,
    body: `<div data-out="dbtinfo">${debtInfo(d)}</div>
      <details class="dbt-edit"><summary>عدّل الاسم أو المبلغ</summary>
        <form class="addform" data-act="dbtedit">
          <input class="fld" data-role="dbewho" value="${esc(d.who)}" aria-label="الاسم" autocomplete="off">
          <label class="amt"><input class="fld amt-in" data-role="dbeamt" inputmode="decimal" value="${esc(d.a)}" aria-label="المبلغ كله" autocomplete="off"><span>جنيه</span></label>
          <input class="fld" data-role="dbenote" value="${esc(d.note || '')}" placeholder="ملاحظة (اختياري)" aria-label="ملاحظة" autocomplete="off">
          <button class="b-sec" type="submit">احفظ التعديل</button>
        </form>
      </details>
      ${delLink('dbtdel', 'امسح الدين', `data-id="${esc(d.id)}" data-close-after`)}`,
    foot: '<button class="b-pri" type="button" data-close>تمام</button>',
  };
}

/** الجزء اللي بيتحدّث بعد كل دفعة. */
export function debtInfo(d) {
  const left = debtLeft(d);
  const owed = d.dir === 'owed';
  const big = left > 0
    ? `${owed ? 'ليك' : 'عليك'} <b>${fmtNum(left)} ج</b>`
    : `<b>خلصت ✓</b> ${owed ? 'استلمتها كلها' : 'اتدفعت كلها'}`;
  const sub = `من ${fmtNum(d.a)} ج، اتسجلت ${shortDate(d.d)}${d.note ? `، ${esc(d.note)}` : ''}`;
  const pays = (d.pays || []).map((p, i) => `<div class="ex">
      <span class="a">${fmtNum(p.a)} ج</span>
      <span class="w">${owed ? 'استلمت' : 'دفعت'}</span>
      <span class="c">${shortDate(p.d)}</span>
      <button class="del" type="button" data-act="dbtpdel" data-row="${esc(JSON.stringify(p))}" data-i="${i}" aria-label="امسح دفعة ${fmtNum(p.a)} جنيه">${ic(P.close)}</button>
    </div>`).join('');
  const form = left > 0 ? `<form class="addform dbt-pay" data-act="dbtpay">
      <label class="amt"><input class="fld amt-in" data-role="dbpay" inputmode="decimal" placeholder="${fmtNum(left)}" aria-label="مبلغ الدفعة" autocomplete="off" enterkeyhint="done"><span>جنيه</span></label>
      <button class="b-pri" type="submit">${owed ? 'استلمت' : 'دفعت'}</button>
    </form>
    <p class="note" style="margin:0">لو سبت الخانة فاضية، الدفعة بتبقى اللي فاضل كله (${fmtNum(left)} ج)</p>` : '';
  return `<p class="mv-big">${big}</p><span class="mv-sub">${sub}</span>
    ${form}
    ${pays ? `<div class="sec"><b>الدفعات</b></div><div class="explist">${pays}</div>` : ''}`;
}
