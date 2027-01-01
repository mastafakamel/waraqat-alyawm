// views/money.js — تبويبة الفلوس: مصاريف اليوم، «ماصرفتش»، الدخل كبنود، وملخص الفترة (الصافي + المتوسط + الميزانية).

import {
  INC_CATS, toEn, expTotal, incomeTotal, expByCat, moneySummary, summaryStart, fmtMoney as fmtNum, fmtShort, addDays,
  allowanceToday, monthEnd, expCatsByUse, dailySpendAvg, expVarTotal, rcDue, rcState,
} from '../logic.js';
import { esc, ic, P, setHtml } from '../ui.js';
import { expListHtml, expCatsHtml } from './sheets.js';
import { debtsSection } from './debts.js';
import { rcSection, dueSection } from './recurring.js';
import { savingsSection } from './savings.js';
import { accountsSection, acChips } from './accounts.js';

/** سطر واحد فوق التسجيل: كام حاجة مستحقة وكام متأخرة، والدوسة بتنزّلك لصفوفها. الدخل بيتعد مستحق، مش متأخر. */
export function dueNote(now) {
  const n = now.length;
  if (!n) return '';
  const late = now.filter((x) => x.late && !x.getting && x.it.k !== 'inc').length;
  const what = n === 1 ? 'حاجة واحدة مستحقة' : n === 2 ? 'حاجتين مستحقين' : `${fmtNum(n)} ${n <= 10 ? 'حاجات مستحقة' : 'حاجة مستحقة'}`;
  const how = !late ? '' : late === n ? (n === 2 ? ' ومتأخرين' : ' ومتأخرة')
    : late === 1 ? '، منهم واحدة متأخرة' : late === 2 ? '، منهم اتنين متأخرين' : `، منهم ${fmtNum(late)} متأخرين`;
  return `<button type="button" class="due-note${late ? ' late' : ''}" data-act="duego"><span>${what}${how}</span>${ic(P.chev)}</button>`;
}

// أول سطر جملة بتجاوب "صرفت كام؟"، وبعدها صندوق واحد فيه [مصروف | دخل] (فورم واحد ظاهر في المرة)،
// والأحمر مابقاش لون الفلوس.
// فوق: [النهارده | الصورة كلها]. «النهارده» = اللي بيتسجل كل يوم، و«الصورة كلها» = اللي عليّا وليّا (وبعدها الأقساط والادخار والحسابات).
export function moneyShell(s, ui) {
  return `<div class="mseg mview" role="group" aria-label="عرض الفلوس">
      <button type="button" data-act="mview" data-v="day" aria-pressed="true">النهارده</button>
      <button type="button" data-act="mview" data-v="all" aria-pressed="false">الصورة كلها</button>
    </div>
    <div class="mall" data-out="mall" hidden><div data-out="macct"></div><div data-out="mrc"></div><div data-out="msv"></div><div data-out="mdebt"></div></div>
    <div class="mday" data-out="mday">
    <section class="spent" data-out="spent" aria-live="polite"></section>
    <div data-out="mduen"></div>
    <div class="panel mbox">
      <div class="mseg" role="group" aria-label="نوع الفلوس">
        <button type="button" data-act="mmode" data-v="exp" aria-pressed="true">مصروف</button>
        <button type="button" data-act="mmode" data-v="inc" aria-pressed="false">دخل</button>
      </div>
      <form class="addform" data-act="addmoney" data-out="mexp">
        <label class="amt"><input class="fld amt-in" data-role="mamt" inputmode="decimal" placeholder="المبلغ" aria-label="المبلغ" autocomplete="off" enterkeyhint="next" value="${esc(ui.drafts.mamt || '')}"><span>جنيه</span></label>
        <input class="fld amt-what" data-role="mdesc" placeholder="على إيه؟ (اختياري)" aria-label="على إيه" autocomplete="off" enterkeyhint="done" value="${esc(ui.drafts.mdesc || '')}">
        <div class="cats" data-out="mcats" role="group" aria-label="التصنيف"></div>
        <div data-out="macs"></div>
        <button class="b-pri" type="submit">سجّل المصروف</button>
      </form>
      <form class="addform" data-act="addinc" data-out="minc" hidden>
        <label class="amt"><input class="fld amt-in" data-role="iamt" inputmode="decimal" placeholder="المبلغ" aria-label="مبلغ الدخل" autocomplete="off" enterkeyhint="next" value="${esc(ui.drafts.iamt || '')}"><span>جنيه</span></label>
        <input class="fld amt-what" data-role="idesc" placeholder="المصدر (اختياري)" aria-label="مصدر الدخل" autocomplete="off" enterkeyhint="done" value="${esc(ui.drafts.idesc || '')}">
        <div class="cats" data-out="icatsm" role="group" aria-label="نوع الدخل">${INC_CATS.map((c) => `<button class="cat" type="button" data-act="inccat" data-c="${esc(c)}" data-keep aria-pressed="false">${esc(c)}</button>`).join('')}</div>
        <div data-out="iacs"></div>
        <button class="b-pri" type="submit">سجّل الدخل</button>
      </form>
    </div>
    <div data-out="mnospend"></div>
    <div class="due" data-out="mdue"></div>
    <div class="sec"><b data-out="mlisth"></b><span data-out="mlistm">دوس على بند تعدّله</span></div>
    <div data-out="mlist"></div>
    <div class="sec" data-out="inchead"><b>دخل اليوم</b><span class="mut" data-out="inctot"></span></div>
    <div data-out="inclist"></div>
    <section class="sum" data-out="sum" aria-label="ملخص الفترة"></section>
    </div>`;
}

let sumToken = 0;

function incListHtml(day) {
  const list = day.inc || [];
  const leg = +toEn(day.income) || 0;
  if (!list.length && !leg) return '';
  const rows = list.map((e, i) => `<div class="ex">
      <span class="a inc">${fmtNum(e.a)} ج</span>
      <span class="w">${esc(e.w) || '—'}</span>
      <span class="c">${esc(e.c || '')}</span>
      <button class="del" type="button" data-act="delinc" data-row="${esc(JSON.stringify(e))}" data-i="${i}" aria-label="امسح دخل ${fmtNum(e.a)} جنيه">${ic(P.close)}</button>
    </div>`).join('');
  const legRow = leg > 0 ? `<div class="ex">
      <span class="a inc">${fmtNum(leg)} ج</span>
      <span class="w">دخل مسجّل</span>
      <span class="c">قديم</span>
      <button class="del" type="button" data-act="delleginc" aria-label="امسح الدخل">${ic(P.close)}</button>
    </div>` : '';
  return `<div class="explist" style="margin-top:4px">${rows}${legRow}</div>`;
}

/** قراية الأيام فشلت: من غير أرقام أحسن من رصيد محسوب على النهارده بس. */
const UNREAD = '<p class="empty-s" role="alert">ماقدرتش أقرا الأيام اللي فاتت، فالأرقام هنا متوقفة. اقفل التطبيق وافتحه تاني، وبياناتك زي ما هي.</p>';

export function updateMoney(root, s, ui, loadDays) {
  const spent = root.querySelector('[data-out="spent"]');
  if (!spent) return;
  const view = ui.mview === 'all' ? 'all' : 'day';
  for (const b of root.querySelectorAll('[data-act="mview"]')) b.setAttribute('aria-pressed', b.dataset.v === view);
  const all = root.querySelector('[data-out="mall"]');
  all.hidden = view !== 'all';
  root.querySelector('[data-out="mday"]').hidden = view !== 'day';
  if (view === 'all') {
    setHtml(root.querySelector('[data-out="msv"]'), savingsSection(s));
    setHtml(root.querySelector('[data-out="mdebt"]'), debtsSection(s));
    const myAll = ++sumToken;
    loadDays().then((days) => {
      if (myAll !== sumToken) return;
      setHtml(root.querySelector('[data-out="macct"]'), accountsSection(s, days));
      setHtml(root.querySelector('[data-out="mrc"]'), rcSection(s, days));
    }).catch(() => {
      if (myAll !== sumToken) return;
      setHtml(root.querySelector('[data-out="macct"]'), UNREAD);
      setHtml(root.querySelector('[data-out="mrc"]'), '');
    });
    return;
  }
  // اختيار الحساب في الفورمين (بيظهر بس لو فيه أكتر من حساب)
  setHtml(root.querySelector('[data-out="macs"]'), acChips(s, ui.mac, 'mac', 'من'));
  setHtml(root.querySelector('[data-out="iacs"]'), acChips(s, ui.mac, 'mac', 'في'));
  const isToday = s.cur === s.today;
  const when = isToday ? 'النهارده' : 'في اليوم ده';
  const cats = expByCat(s.day).map(([c, v]) => `${esc(c)} ${fmtNum(v)}`);
  const expCount = (s.day.exp || []).length;
  const total = expTotal(s.day);
  const varTotal = expVarTotal(s.day); // من غير الثابت (إيجار، نت…): ده اللي بيتقارن بالسقف والمتوسط
  const big = expCount
    ? `صرفت <b>${fmtNum(total)} ج</b> ${when}`
    : s.day.noSpend ? `${isToday ? 'النهارده' : 'اليوم ده'} عدّى من غير مصاريف`
      : isToday ? 'لسه ماصرفتش حاجة النهارده' : 'مفيش مصاريف متسجلة في اليوم ده';
  setHtml(spent, `<p class="mv-big">${big}</p>
    <span class="mv-sub" data-out="mavg">${cats.length ? cats.join('، ') : ''}</span>`);

  // مصروف ولا دخل: فورم واحد ظاهر في المرة
  const mode = ui.mmode === 'inc' ? 'inc' : 'exp';
  for (const b of root.querySelectorAll('[data-act="mmode"]')) b.setAttribute('aria-pressed', b.dataset.v === mode);
  root.querySelector('[data-out="mexp"]').hidden = mode !== 'exp';
  root.querySelector('[data-out="minc"]').hidden = mode !== 'inc';

  // تصنيفات المصاريف الديناميكية من الإعدادات
  const expCats = s.settings.expCats || [];
  if (!expCats.includes(ui.cat) && expCats.length) ui.cat = expCats[0];
  setHtml(root.querySelector('[data-out="mcats"]'), expCatsHtml(s, ui));

  const nsp = root.querySelector('[data-out="mnospend"]');
  if (nsp) {
    setHtml(nsp, expCount || mode !== 'exp' ? '' : `<button class="lnk2 mnone" type="button" data-act="nospend" aria-pressed="${!!s.day.noSpend}">
      ${s.day.noSpend ? 'شيل علامة «من غير مصاريف»' : `${isToday ? 'النهارده' : 'اليوم ده'} عدّى من غير مصاريف`}</button>`);
  }

  const lh = root.querySelector('[data-out="mlisth"]');
  lh.textContent = isToday ? 'مصاريف النهارده' : 'مصاريف اليوم ده';
  lh.parentElement.hidden = !expCount;
  setHtml(root.querySelector('[data-out="mlist"]'), expCount ? expListHtml(s.day, { total: false }) : '');

  // الدخل
  for (const b of root.querySelectorAll('[data-act="inccat"]')) {
    b.setAttribute('aria-pressed', b.dataset.c === ui.inccat);
  }
  const incTot = incomeTotal(s.day);
  const incTotEl = root.querySelector('[data-out="inctot"]');
  if (incTotEl) incTotEl.textContent = incTot > 0 ? `${fmtNum(incTot)} ج` : '';
  const incList = incListHtml(s.day);
  root.querySelector('[data-out="inchead"]').hidden = !incList;
  setHtml(root.querySelector('[data-out="inclist"]'), incList);

  // ملخص الفترة: الصرف + الدخل + الصافي + المتوسط اليومي + الميزانية
  const my = ++sumToken;
  const { from, to: periodEnd, title } = summaryStart(s.periods, s.today);
  const budget = +s.settings.budget || 0;
  loadDays().then((days) => {
    if (my !== sumToken) return;
    const box = root.querySelector('[data-out="sum"]');
    if (!box) return;
    // «مستحق النهارده»: الثابت اللي ميعاده جه، واللي اتسجل النهارده ومعاه «رجّع»
    const dueEl = root.querySelector('[data-out="mdue"]');
    if (dueEl) {
      const items = s.recurring || [];
      const done = isToday ? items.flatMap((it) => rcState(it, days, s.today).todayRecs.map((r) => ({ it, ...r }))) : [];
      const due = isToday && items.length ? rcDue(items, days, s.today) : null;
      setHtml(root.querySelector('[data-out="mduen"]'), due ? dueNote(due.now) : '');
      setHtml(dueEl, due ? dueSection(s, due, done) : '');
    }
    const sum = moneySummary(days, from, s.today, budget);
    const max = sum.cats[0]?.[1] || 1;

    // الجملة الكبيرة بتبقى «مسموحلك X النهارده» لو فيه سقف: رقم واحد تمشي عليه النهارده،
    // بدل «صرفت كام» اللي بيتقري بعد ما الفلوس تتصرف. النهارده بييجي من اليوم المفتوح (أحدث من الأيام المتخزنة).
    const allow = isToday && budget > 0 ? allowanceToday({
      budget,
      spentBefore: from < s.today ? (({ spent: a, fixed: f }) => a - f)(moneySummary(days, from, addDays(s.today, -1))) : 0,
      spentToday: varTotal,
      today: s.today,
      end: periodEnd || monthEnd(s.today),
    }) : null;
    const bigEl = spent.querySelector('.mv-big');
    const subEl = root.querySelector('[data-out="mavg"]');
    subEl?.classList.remove('warn', 'ok');
    if (allow) {
      const bigAllow = {
        ok: varTotal ? `مسموحلك <b>${fmtNum(allow.left)} ج</b> كمان النهارده` : `مسموحلك <b>${fmtNum(allow.allow)} ج</b> النهارده`,
        full: `صرفت <b>${fmtNum(varTotal)} ج</b>، ده مسموح النهارده بالظبط`,
        over: `صرفت <b>${fmtNum(varTotal)} ج</b>، أكتر من مسموح النهارده بـ ${fmtNum(-allow.left)} ج`,
        cap: varTotal ? `صرفت <b>${fmtNum(varTotal)} ج</b> النهارده، والسقف كان خلص` : 'السقف خلص، فأي صرف النهارده زيادة',
      }[allow.state];
      if (bigEl) bigEl.innerHTML = bigAllow;
      if (subEl) {
        const dTxt = allow.dLeft === 1 ? 'آخر يوم' : `${fmtNum(allow.dLeft)} يوم`;
        subEl.textContent = allow.state === 'cap' ? `السقف ${fmtNum(budget)} ج، ${sum.remaining < 0 ? `وعدّيته بـ ${fmtNum(-sum.remaining)} ج` : 'وخلص بالظبط'}`
          : varTotal ? `${cats.join('، ')}، من ${fmtNum(allow.allow)} ج مسموح النهارده`
            : `فاضل ${fmtNum(allow.rem)} ج لـ ${dTxt}، والمسموح بيتحسب كل يوم من اللي فاضل`;
      }
    } else if (bigEl?.dataset.allow) {
      // السقف اتشال: الجملة ترجع لأصلها. setHtml فوق مابيعملهاش، لأن نصه هو ماتغيّرش
      bigEl.innerHTML = big;
      if (subEl) subEl.textContent = [...expByCat(s.day)].map(([c, v]) => `${c} ${fmtNum(v)}`).join('، ');
    }
    if (bigEl) bigEl.dataset.allow = allow ? '1' : '';

    // ترتيب التصنيفات في الفورم بعدد مرات التسجيل في آخر ٣٠ يوم (مش بالمبلغ، ومش بيبدأ من الصفر أول الشهر)
    const order = expCatsByUse(days, addDays(s.today, -29), s.today);
    if (order.join('|') !== (ui.mcatOrder || []).join('|')) {
      ui.mcatOrder = order;
      const mc = root.querySelector('[data-out="mcats"]');
      if (mc) setHtml(mc, expCatsHtml(s, ui));
    }
    // سطر تحت الجملة: مقارنة بمتوسطك من الأيام اللي قبل النهارده (النهارده لسه ماخلصش، فـ«لسه تحت»)
    const avgEl = root.querySelector('[data-out="mavg"]');
    const da = isToday && !allow ? dailySpendAvg(days, s.today) : null;
    if (avgEl && da && da.avg > 0) {
      const avg = `${fmtNum(da.avg)} ج`;
      if (!expCount) avgEl.innerHTML = `متوسطك في اليوم <b>${avg}</b>`;
      else {
        const over = varTotal > da.avg;
        avgEl.classList.toggle('warn', over);
        avgEl.classList.toggle('ok', !over);
        const vs = `${over ? 'أكتر من' : 'لسه تحت'} متوسطك (${avg})`;
        avgEl.textContent = `${cats.join('، ')}، ${varTotal !== total ? `ومن غير الثابت ${vs}` : vs}`;
      }
    }
    const head = `<b class="sum-h">${title}</b>`;
    if (!sum.spent && !sum.income && !budget) {
      setHtml(box, `${head}<p class="empty-s" style="padding:0;text-align:right">لسه مفيش مصاريف ولا دخل. أول ما تسجّل، الإجمالي والتقسيم هيظهروا هنا.</p>`);
      return;
    }

    // «مسموح كام في اليوم» بقى الجملة الكبيرة فوق، فهنا السقف واللي فاضل منه بس
    // من غير سقف: لينك واحد بيفتح خانة السقف في الإعدادات، عشان «مسموحلك X النهارده» مايفضلش مستخبي
    let budgetHtml = '<button class="lnk2 sum-cap" type="button" data-act="setbudget">حط سقف للشهر، وأقولك مسموحلك كام كل يوم</button>';
    if (budget > 0) {
      const over = sum.remaining < 0;
      budgetHtml = `<div class="bud-box">
          <div class="pace-meta">
            <span>السقف: <b>${fmtNum(budget)} ج</b></span>
            <span class="pace-tag ${over ? 'attn' : 'done'}">${over ? `زيادة ${fmtNum(Math.abs(sum.remaining))} ج` : `فاضل ${fmtNum(sum.remaining)} ج`}</span>
          </div>
          <div class="pace-bar" aria-hidden="true"><div class="pace-fill${over || sum.budgetPct >= 85 ? ' attn' : ''}" style="width:${sum.budgetPct}%"></div></div>
        </div>`;
    }

    const netCls = sum.net >= 0 ? 'net-pos' : 'net-neg';
    const netSign = sum.net < 0 ? '−' : '';

    // من غير دخل، "الصافي" بالسالب كان بيبان مصيبة، فبنعرض متوسط اليوم مكانه
    const third = sum.income
      ? `<div class="${netCls}"><span>الصافي</span><b>${netSign}${fmtShort(Math.abs(sum.net))}<small>ج</small></b></div>`
      : `<div><span>في اليوم</span><b>${sum.avgPerDay ? `${fmtShort(sum.avgPerDay)}<small>ج</small>` : '—'}</b></div>`;
    setHtml(box, `${head}
      <p class="sum-sub">على مدار ${fmtNum(sum.daysElapsed)} يوم${sum.fixed ? `، ومنهم ثابت ${fmtNum(sum.fixed)} ج برّه السقف` : ''}</p>
      <div class="sum-tot3">
        <div class="out"><span>صرفت</span><b>${sum.spent ? `${fmtShort(sum.spent)}<small>ج</small>` : '—'}</b></div>
        <div class="in"><span>دخل</span><b class="${sum.income ? '' : 'mut'}">${sum.income ? `${fmtShort(sum.income)}<small>ج</small>` : 'لسه'}</b></div>
        ${third}
      </div>
      ${budgetHtml}
      ${sum.cats.length
        ? `<div class="sum-bars">${sum.cats.map(([c, v]) => `<div class="br"><span>${esc(c)}</span><span class="br-t"><i style="width:${Math.max(3, Math.round((v / max) * 100))}%"></i></span><span class="br-v">${fmtShort(v)}</span></div>`).join('')}</div>`
        : '<p class="empty-s" style="padding:0;text-align:right">لسه مفيش مصاريف.</p>'}`);
  }).catch(() => { if (my === sumToken) setHtml(root.querySelector('[data-out="sum"]'), UNREAD); });
}

export { addDays };
