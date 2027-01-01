// views/recurring.js — «الثابت كل شهر»: الدخل الثابت، والمصاريف الثابتة، والأقساط، والجمعية.
// بتتعرّف مرة، وفي ميعادها بتظهر في «مستحق النهارده» وتتسجل بدوسة. الدفع نفسه في مستند اليوم (logic.js: rcState).

import { RC_KINDS, INC_CATS, rcState, rcMonthly, monthName, addMonths, fmtMoney as fmtNum, shortDate } from '../logic.js';
import { delLink, esc } from '../ui.js';

const KIND = Object.fromEntries(RC_KINDS);
const NAME_PH = { inc: 'زي: المرتب', bill: 'زي: الإيجار أو النت', inst: 'زي: قسط الموبايل', gam: 'زي: جمعية الشغل' };
const AMT_LBL = { inc: 'بييجي كام في المعتاد؟ (اختياري)', bill: 'كام؟', inst: 'القسط كام في الشهر؟', gam: 'قسطك كام في الشهر؟' };
const months = (n) => (n === 1 ? 'شهر' : n === 2 ? 'شهرين' : `${fmtNum(n)} ${n <= 10 ? 'شهور' : 'شهر'}`);

/** «في مارس» أو «الشهر ده» أو «كان في نوفمبر». */
const inMonth = (m, now) => (m === now ? 'الشهر ده' : `${m < now ? 'كان ' : ''}في ${monthName(m, now)}`);
/** قبض الجمعية: مرة واحدة، أو على مرتين (اللي اتقبض، وبعده الباقي وشهره). */
function getLine(st) {
  if (st.got) return 'قبضت ✓';
  const next = `${inMonth(st.getYm, st.ym)} (${fmtNum(st.getA)} ج)`;
  if (st.parts === 1) return `قبضك ${next}`;
  if (st.getN === 2) return `${st.before ? 'القبضة الأولى كانت قبل ما تضيفها' : `قبضت ${fmtNum(st.gotA)} ج ✓`}، والباقي ${next}`;
  const ym2 = addMonths(st.getYm, st.it.turn2 - st.it.turn);
  const rest = (Math.round(st.it.a * 100) * st.it.cnt - Math.round(st.getA * 100)) / 100;
  return `قبضك على مرتين: ${next}، و${inMonth(ym2, st.ym)} (${fmtNum(rest)} ج)`;
}

/** سطر صغير تحت اسم البند في «الصورة كلها». */
function rcSub(st) {
  const { it } = st;
  const day = `يوم ${fmtNum(+it.day || 1)}`;
  if (it.k === 'inc') return `${day}، ${st.paid ? `نزل الشهر ده ${fmtNum(st.paidA)} ✓` : 'لسه مانزلش الشهر ده'}`;
  if (it.k === 'bill') return `${day}، ${st.paid ? 'اتدفع الشهر ده ✓' : 'لسه مادفعتوش الشهر ده'}`;
  if (it.k === 'inst') {
    return st.done ? `خلص ✓ (${months(+it.cnt)})`
      : `${day}، اتدفع ${fmtNum(st.paidN)} من ${fmtNum(+it.cnt)}، وفاضل ${fmtNum(st.leftA)} ج`;
  }
  if (st.done) return `خلصت ✓ (${months(+it.cnt)})`;
  return `الشهر ${fmtNum(st.idx)} من ${fmtNum(+it.cnt)}، ${getLine(st)}`;
}

function row(st) {
  return `<button class="dbt-row${st.done ? ' done' : ''}" type="button" data-act="rcopen" data-id="${esc(st.it.id)}">
      <span class="dbt-who"><b>${esc(st.it.n)}</b><small${st.it.k === 'gam' ? ' class="wrap"' : ''}>${rcSub(st)}</small></span>
      <span class="dbt-left">${st.done ? '✓' : st.a ? `${fmtNum(st.a)} <small>ج</small>` : '—'}</span>
    </button>`;
}

/** القسم في «الصورة كلها». days بييجي من allDays (فيه النهارده). */
export function rcSection(s, days) {
  const items = s.recurring || [];
  const head = '<div class="sec"><b>الثابت كل شهر</b></div>';
  const add = '<button class="b-sec full" type="button" data-act="rcnew">+ ضيف حاجة ثابتة</button>';
  if (!items.length) {
    return `${head}<div class="panel dbt-empty">
        <p>المرتب، والإيجار والنت، والأقساط، والجمعية: عرّفها مرة، وفي ميعادها هتلاقيها في «النهارده» وتسجّلها بدوسة.</p>
        ${add}</div>`;
  }
  const sts = items.map((it) => rcState(it, days, s.today));
  const m = rcMonthly(items, days, s.today);
  const parts = [];
  if (m.inc) parts.push(`داخل <b>${fmtNum(m.inc)} ج</b>`);
  if (m.out) parts.push(`وخارج <b>${fmtNum(m.out)} ج</b>`);
  const line = parts.length ? `كل شهر: ${parts.join('، ').replace(/^و/, '')}` : 'كل اللي هنا خلص';
  const groups = RC_KINDS.map(([k, l]) => {
    const list = sts.filter((x) => x.it.k === k).sort((x, y) => Number(x.done) - Number(y.done) || x.due.localeCompare(y.due));
    return list.length ? `<div class="dbt-g"><div class="dbt-gh"><span>${l}</span></div><div class="dbt-list">${list.map(row).join('')}</div></div>` : '';
  }).join('');
  return `${head}<div class="panel dbt-box"><p class="dbt-line">${line}</p>${groups}${add}</div>`;
}

/** فورم البند (جديد أو تعديل). الحقول بتتغير مع النوع، فالفورم كله بيترسم تاني لما النوع يتغير. */
export function rcFormHtml(f, s) {
  const k = f.k;
  const cats = k === 'bill' ? (s.settings.expCats || []) : k === 'inc' ? INC_CATS : [];
  const catHtml = cats.length ? `<div><span class="lbl">التصنيف</span><div class="cats">${cats.map((c) => `<button class="cat${f.c === c ? ' on' : ''}" type="button" data-act="rccat" data-c="${esc(c)}" data-keep aria-pressed="${f.c === c}">${esc(c)}</button>`).join('')}</div></div>` : '';
  const num = (role, lbl, v, ph = '') => `<label class="f"><span class="lbl">${lbl}</span><input class="fld" data-role="${role}" inputmode="numeric" autocomplete="off" value="${esc(v ?? '')}"${ph ? ` placeholder="${ph}"` : ''}></label>`;
  const multi = k === 'inst' || k === 'gam';
  return `<div class="mseg rc-kinds" role="group" aria-label="النوع">${RC_KINDS.map(([v, l]) => `<button type="button" data-act="rckind" data-v="${v}" data-keep aria-pressed="${k === v}">${l}</button>`).join('')}</div>
    <input class="fld" data-role="rcn" placeholder="${NAME_PH[k]}" aria-label="الاسم" autocomplete="off" value="${esc(f.n || '')}"${f.id ? '' : ' data-focus'}>
    <label class="f"><span class="lbl">${AMT_LBL[k]}</span><span class="amt"><input class="fld amt-in" data-role="rca" inputmode="decimal" autocomplete="off" value="${esc(f.a || '')}" placeholder="المبلغ"><span>جنيه</span></span></label>
    <div class="g2">
      ${num('rcday', 'يوم كام في الشهر؟', f.day, '١ لـ ٣١')}
      ${multi ? num('rccnt', 'كام شهر كله؟', f.cnt, 'مثلاً ١٢') : ''}
    </div>
    ${multi ? num('rcpre', k === 'gam' ? 'دفعت كام شهر قبل ما تضيفها هنا؟' : 'اتدفع كام قسط قبل ما تضيفه هنا؟', f.pre ?? 0) : ''}
    ${k === 'gam' ? `<div><span class="lbl">بتقبضها إزاي؟</span><div class="chs" role="group" aria-label="بتقبضها إزاي؟">${[['1', 'مرة واحدة', !f.two], ['2', 'على مرتين', !!f.two]].map(([v, l, on]) => `<button class="ch" type="button" data-act="rctwo" data-v="${v}" data-keep aria-pressed="${on}">${l}</button>`).join('')}</div></div>
    ${f.two ? `<div class="g2">${num('rcturn', 'القبضة الأولى في الشهر كام؟', f.turn, 'مثلاً ٣')}${num('rcturn2', 'القبضة التانية في الشهر كام؟', f.turn2, 'مثلاً ٦')}</div>
    <p class="note">الأولى نص المبلغ، والتانية كل اللي فاضل. وتقدر تعدّل المبلغ وإنت بتسجّل «قبضت».</p>` : num('rcturn', 'دورك تقبض في الشهر كام؟', f.turn, 'مثلاً ٣')}` : ''}
    ${catHtml}
    <button class="b-pri" type="submit">${f.id ? 'احفظ التعديل' : 'احفظ'}</button>`;
}

export function rcSheet(f, s) {
  const title = f.id ? `تعديل: ${esc(f.n)}` : 'حاجة ثابتة كل شهر';
  return {
    label: f.id ? `تعديل ${f.n}` : title,
    head: `<h2>${title}</h2>`,
    body: `<form class="addform" data-act="rcsave" data-out="rcform">${rcFormHtml(f, s)}</form>
      ${f.id ? delLink('rcdel', 'امسحه', `data-id="${esc(f.id)}" data-close-after`) : ''}
      <p class="note" style="margin:0">اللي اتسجل قبل كده في الأيام بيفضل زي ما هو، حتى لو مسحته أو غيّرت المبلغ.</p>`,
  };
}

const DO_LBL = { inc: 'نزل', bill: 'اتدفع', inst: 'اتدفع', gam: 'دفعت' };

/** «مستحق النهارده» في «النهارده»: اللي ميعاده جه، واللي اتسجل النهارده (ومعاه «رجّع»)، واللي جاي قريب. */
export function dueSection(s, due, todayDone) {
  if (!due.now.length && !due.soon.length && !todayDone.length) return '';
  const rows = due.now.map((st) => {
    const { it } = st;
    const a = st.getting ? st.getA : st.a;
    const when = st.getting ? (st.parts === 2 ? `القبضة ${st.getN === 2 ? 'التانية' : 'الأولى'} من اتنين` : 'دورك تقبض الشهر ده') : st.due === s.today ? 'النهارده' : `من ${shortDate(st.due)}`;
    const lbl = st.getting ? 'قبضت' : DO_LBL[it.k];
    // المتأخر بيتلوّن بس لو فلوس طالعة منك (الدخل المتأخر مش غلطتك)
    return `<div class="due-row${st.late && !st.getting && it.k !== 'inc' ? ' late' : ''}">
        <span class="dbt-who"><b>${esc(it.n)}</b><small>${KIND[it.k]}، ${when}</small></span>
        <input class="fld due-in" inputmode="decimal" autocomplete="off" value="${a || ''}" placeholder="كام؟" aria-label="مبلغ ${esc(it.n)}">
        <button class="due-b" type="button" data-act="rcdo" data-id="${esc(it.id)}"${st.getting ? ' data-get' : ''}>${lbl}</button>
      </div>`;
  }).join('');
  const done = todayDone.map(({ it, a, got, id }) => `<div class="due-row done">
      <span class="dbt-who"><b>${esc(it.n)} ✓</b><small>${got ? 'قبضت' : DO_LBL[it.k]} ${fmtNum(a)} ج النهارده</small></span>
      <button class="lnk2" type="button" data-act="rcundo"${id == null ? '' : ` data-movement="${esc(id)}"`} data-id="${esc(it.id)}"${got ? ' data-get' : ''}>رجّع</button>
    </div>`).join('');
  const soon = due.soon.length
    ? `<p class="note due-soon">جاي: ${due.soon.map((st) => `${st.getting ? 'قبض ' : ''}${esc(st.it.n)} ${(st.getting ? st.getA : st.a) ? `${fmtNum(st.getting ? st.getA : st.a)} ج ` : ''}يوم ${fmtNum(+st.due.slice(8))}`).join('، ')}</p>` : '';
  return `<div class="sec"><b>${due.now.length ? 'مستحق النهارده' : 'الثابت'}</b></div>
    ${rows || done ? `<div class="due-list">${rows}${done}</div>` : ''}${soon}`;
}

