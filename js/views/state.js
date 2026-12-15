// views/state.js — شاشة «حالتي» (2026-12-08): بدل «التوتر والأسباب».
// ١. «حصل إيه دلوقتي؟» لحظة بـ ٣ دوسات: الحالة ← ليه ← هتعمل إيه (النهارده بس، لأنها بتتسجل وقت ما بتحصل).
// ٢. لحظات اليوم، وفي كل واحدة «بقيت عامل إزاي؟».
// ٣. «اللي باين من آخر ٤ أسابيع»: الأنماط اللي بتتحسب (js/state.js)، مش أسئلة.
// ٤. «خطتك»: لو حصل كذا، هعمل إيه. بتتعدّل هنا وبتتحفظ في الإعدادات.
// الرسم بس هنا. الدوسات في main.js (قسم «حالتي»)، وحالة الشاشة في ui.mo (اللحظة اللي بتتكتب) و ui.st (المفتوح والمقفول).

import {
  MOMENT_KINDS, RES_OPTS, kindLabel, dayMoments, momentWhen, whyChips, playsFor, playStats, works, statePatterns, nMoments,
  FOLLOW_MIN,
} from '../state.js';
import { fmtNum, periodsFor } from '../logic.js';
import { esc, ic, P } from '../ui.js';

const SHOW = 3; // سطور «اللي باين» اللي بتبان من غير ما تفتح الباقي

/** زرار اختيار (chip) بيتداس عليه ويتعلّم، من غير ما يكتب في اليوم (مش data-set). */
const pick = (act, v, label, on, extra = '') => `<button class="ch" type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}"${extra}>${label}</button>`;

/** فين اللحظة اللي بتتكتب: «عن بعد الضهر» لو جاية من تقييم فترة، أو «الساعة ٢:٣٠». */
function composeCtx(mo, s) {
  if (mo.p) {
    const per = periodsFor(s.settings.dayStart)[+mo.p[1] - 1];
    return per ? `عن ${per[1]}` : '';
  }
  return mo.at ? `الساعة ${momentWhen({ at: mo.at })}` : '';
}

/**
 * «هتعمل إيه؟»: «خطتك» للحالة دي. اللي فرق معاك قبل كده الأول ومعاه «بيفرق معاك»،
 * واللي جرّبته مرتين أو أكتر ومافرقش ولا مرة في الآخر ومعاه «مافرقتش قبل كده».
 */
function doChips(s, ui, k) {
  const plays = playsFor(s.settings, k);
  if (!plays.length) return '<p class="note">«خطتك» للحالة دي فاضية. ضيف فيها من تحت.</p>';
  const st = playStats(ui.stDays || [], k);
  const rank = (p) => (works(st[p]) ? 0 : st[p]?.n >= 2 && !st[p].better ? 2 : 1);
  const ranked = plays.map((p, i) => ({ p, i, r: rank(p) })).sort((a, b) => a.r - b.r || a.i - b.i);
  const tag = ['<small class="hal-tag">بيفرق معاك</small>', '', '<small class="hal-tag no">مافرقتش قبل كده</small>'];
  return `<div class="chs">${ranked.map(({ p, r }) => pick('modo', p, `${esc(p)}${tag[r]}`, ui.mo.doing === p)).join('')}</div>`;
}

/** وإنت بتكتب لحظة: شريط الشاشة اللي تحت بيبقى «مش دلوقتي / سجّل» بدل «تمام» (اللي كان هيقفل ويضيّعها). */
export const momentFoot = `<div class="foot2">
    <button class="b-sec" type="button" data-act="mocancel">مش دلوقتي</button>
    <button class="b-pri" type="button" data-act="mosave">سجّل</button>
  </div>`;

/** ١. «حصل إيه دلوقتي؟». من غير حالة مختارة: الـ ٣ أزرار بس. */
function composer(s, ui) {
  const mo = ui.mo;
  const kinds = `<div class="seg3" role="group" aria-label="حصل إيه دلوقتي؟">${MOMENT_KINDS.map(([k, l]) => `<button class="so${mo?.k === k ? ' on' : ''}" type="button" data-act="mok" data-v="${k}" aria-pressed="${mo?.k === k}">${l}</button>`).join('')}</div>`;
  if (!mo?.k) return `<section class="hal-now"><span class="lbl">حصل إيه دلوقتي؟</span>${kinds}</section>`;
  const ctx = composeCtx(mo, s);
  const why = whyChips(mo.k, ui.stDays || []);
  const step = mo.k === 'upset' ? `<div class="hal-stepbox">
      <button class="life-link" type="button" data-act="jmoment">عايز تحكي أكتر؟</button>
      ${pick('mostep', '1', 'ليها خطوة؟ حطها في الخطة', !!mo.stepOn)}
      ${mo.stepOn ? `<input class="fld" data-role="mostepin" value="${esc(mo.step || '')}" placeholder="الخطوة إيه؟ (هتتحط في «بعدين»)" aria-label="الخطوة" enterkeyhint="done" autocomplete="off">` : ''}
    </div>` : '';
  return `<section class="hal-now hal-form">
      <span class="lbl">حصل إيه دلوقتي؟${ctx ? `<small class="lbl-h">${ctx}</small>` : ''}</span>
      ${kinds}
      <span class="lbl">ليه؟<small class="lbl-h">اختار كل اللي ينطبق</small></span>
      <div class="chs">${why.map((w) => pick('mowhy', w, esc(w), mo.why.includes(w), ' data-keep')).join('')}</div>
      <input class="fld" data-role="mooth" value="${esc(mo.other || '')}" placeholder="سبب تاني (اختياري)" aria-label="سبب تاني" enterkeyhint="done" autocomplete="off">
      <span class="lbl">هتعمل إيه؟<small class="lbl-h">من «خطتك»</small></span>
      ${doChips(s, ui, mo.k)}
      ${step}
    </section>`;
}

/**
 * ٢. لحظات اليوم المفتوح، الأحدث الأول. «بقيت عامل إزاي؟» بيبان بعد ساعة من اللحظة (أو لو جاوبت، أو يوم قديم)؛
 * قبلها سطر «هسألك بعد ساعة»، عشان الإجابة تبقى عن اللي حصل بعدها فعلاً مش عن نفس اللحظة.
 */
function dayList(s, isToday, now = Date.now()) {
  const list = [...dayMoments(s.day)].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  if (!list.length) return isToday ? '' : '<p class="note">مفيش لحظات متسجلة اليوم ده. اللحظة بتتسجل في يومها بس.</p>';
  const ds = s.settings.dayStart;
  return `<section class="hal-day">
      <span class="lbl">${isToday ? 'النهارده' : 'اليوم ده'}<small class="lbl-h">${nMoments(list.length)}</small></span>
      <ul class="hal-list">${list.map((m) => {
        const when = momentWhen(m, ds);
        return `<li class="hal-row">
          <div class="hal-r1"><b>${kindLabel(m.k)}</b>${when ? `<span class="hal-at">${when}</span>` : ''}
            <button class="ib hal-del" type="button" data-act="model" data-id="${esc(m.id)}" aria-label="امسح لحظة «${kindLabel(m.k)}»">${ic(P.close)}</button></div>
          ${m.why?.length ? `<p class="hal-why">${m.why.map(esc).join('، ')}</p>` : ''}
          ${m.do ? `<p class="hal-do">هعمل: ${esc(m.do)}</p>` : ''}
          ${m.step ? `<p class="hal-do">في الخطة: ${esc(m.step)}</p>` : ''}
          ${m.k === 'upset' ? `<button class="life-link" type="button" data-act="jmoment" data-id="${esc(m.id)}">عايز تحكي أكتر؟</button>` : ''}
          ${!isToday || m.res || now - (+m.ts || 0) >= FOLLOW_MIN ? `<div class="hal-res" role="group" aria-label="بقيت عامل إزاي بعدها؟"><span>بقيت عامل إزاي؟</span>
            <div class="chs">${RES_OPTS.map(([r, l]) => `<button class="ch" type="button" data-act="mores" data-id="${esc(m.id)}" data-v="${r}" aria-pressed="${m.res === r}">${l}</button>`).join('')}</div>
          </div>` : '<p class="hal-later">هسألك بعد ساعة بقيت إزاي</p>'}
        </li>`;
      }).join('')}</ul>
    </section>`;
}

/** ٣. «اللي باين»: ٣ سطور، والباقي بدوسة. ولما مفيش أنماط (أو فاتح الكل): محتاج إيه عشان تبان. */
function insights(s, ui) {
  const head = '<span class="lbl">اللي باين من آخر ٤ أسابيع</span>';
  if (!ui.stDays) return `<section class="hal-ins">${head}<p class="note">بحسب من الأيام اللي فاتت…</p></section>`;
  const { lines, need } = statePatterns(ui.stDays, { today: s.today, settings: s.settings });
  const all = !!ui.st?.all;
  const shown = all ? lines : lines.slice(0, SHOW);
  const needHtml = need.length && (!lines.length || all) ? `<ul class="hal-need">${need.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  const more = lines.length > SHOW || (lines.length && need.length)
    ? `<button class="v-go" type="button" data-act="moall" aria-expanded="${all}">${all ? 'أقل' : `كل اللي باين (${fmtNum(lines.length)})`}${ic(P.chev)}</button>` : '';
  return `<section class="hal-ins">${head}
      ${shown.length ? `<ul class="hal-lines">${shown.map((l) => `<li><b>${esc(l.lead)}</b><span>${esc(l.text)}</span></li>`).join('')}</ul>` : ''}
      ${needHtml}${more}
    </section>`;
}

/** ١ + ٢ + ٣. القهوة بتتحط بعدهم في sheets.js (صف واحد: العدد ووقت آخر كوباية)، و«خطتك» في الآخر. */
export function stateBody(s, ui) {
  const isToday = s.cur === s.today;
  return `${isToday ? composer(s, ui) : ''}${dayList(s, isToday)}${insights(s, ui)}`;
}

/** ٤. «خطتك»: مقفولة لحد ما تفتحها. لكل حالة: اللي هتعمله (تشيل منه) وخانة تضيف. */
export function playsEditor(s, ui) {
  const open = !!ui.st?.plays;
  const btn = `<button class="eod-more" type="button" data-act="playsopen" aria-expanded="${open}"><span>خطتك<small>لو حصل كذا، هعمل إيه</small></span>${ic(P.chev)}</button>`;
  if (!open) return btn;
  return `${btn}<div class="hal-plays">${MOMENT_KINDS.map(([k, l]) => {
    const plays = playsFor(s.settings, k);
    return `<div class="hal-pk"><span class="lbl">لو ${l}</span>
        ${plays.length ? `<ul class="hal-pl">${plays.map((p, i) => `<li><span>${esc(p)}</span>
          <button class="ib" type="button" data-act="playdel" data-v="${k}" data-i="${i}" aria-label="شيل «${esc(p)}»">${ic(P.close)}</button></li>`).join('')}</ul>` : '<p class="note">فاضية.</p>'}
        <form class="addrow" data-act="playadd" data-v="${k}">
          <input class="fld" data-role="playin" placeholder="حاجة هتعملها" aria-label="ضيف لـ «لو ${l}»" autocomplete="off" enterkeyhint="done">
          <button class="addbtn" type="submit" aria-label="ضيف">${ic(P.plus)}</button>
        </form>
      </div>`;
  }).join('')}</div>`;
}
