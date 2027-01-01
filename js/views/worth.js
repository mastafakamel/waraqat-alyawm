// views/worth.js — «يوم من عمرك»: الحكم قبل القفلة، والعمر اللي بينقص يوم، وصفحة العمر. الحسابات في worth.js.
// مليان = حاجة فضلت، ونصه = كان فيه أحسن، وفاضي = وقت راح. نفس الرسمة في شريط اليوم، وآخر ٣٠ يوم، والهيدر، والتقويم.

import { fmtNum, normalizeSettings } from '../logic.js';
import { esc, ic, P } from '../ui.js';
import { clock } from '../line.js';
import { WORTH, ageAt, daysBetween, daysLeft, daysWord, lifeStep, monthLeft, monthsLived, spanOf, unlogged, worthCount, yearsWord } from '../worth.js';
import { digits } from './game.js';

const kick = (t) => `<small class="yb-k">${esc(t)}</small>`;
const head = (t) => `<p class="yb-h">${esc(t)}</p>`;
const li = (t, cls = '') => `<li${cls ? ` class="${cls}"` : ''}><bdi>${esc(t)}</bdi></li>`;

/** شريط اليوم نص ساعة نص ساعة. cls = om-fly للنسخة اللي بتتلم في الخانة وقت القفلة. */
export function dayBar(list, catMap, cls = 'om-day') {
  const one = ({ c }, i) => {
    const cat = catMap.get(c);
    const kind = !cat ? 'no' : c === 'distract' ? 'go' : `tc-${esc(cat.color || cat.id)}${c === 'sleep' ? ' sl' : ''}`;
    return `<i class="${kind}${list[i - 1]?.c === c ? '' : ' a'}${list[i + 1]?.c === c ? '' : ' z'}"></i>`;
  };
  return `<div class="${cls}" aria-hidden="true">${list.map(one).join('')}</div>`;
}

/** الاختيارات التلاتة بنفس الحجم والوزن: الورقة مابتزقّكش لواحدة منهم. */
const picks = (cur = '') => `<div class="om-q" role="group" aria-label="وإنت شايف إيه؟">${Object.entries(WORTH).map(([k, t]) => `<button type="button" class="tn-b" data-act="line" data-do="worth" data-v="${k}" aria-pressed="${cur === k}"><i class="om-m ${k}" aria-hidden="true"></i><span>${t}</span></button>`).join('')}</div>`;

/** الحكم: يومك قدامك، ورأي الورقة، وكلمتك. did: اللي اتعمل غير الوقت. next: سطر بكرة لو اخترته خلاص. */
export function judgeBox(j, { did = [], catMap, isToday = true, next = '' }) {
  const { list, from, to, woke } = j.strip;
  const kept = [...did.slice(0, 2), ...j.kept.slice(0, 3).map((x) => spanOf(x.n, x.name))].slice(0, 4);
  const lost = j.lost ? li(spanOf(j.lost, 'تشتيت')) : '';
  return `<section class="panel eod-card yd-box qk" id="eod-sec" data-b="judge" aria-label="حكم اليوم">
      ${next ? `<div class="yb-rc" role="status"><span>${ic(P.check)}<bdi>سطر بكرة: ${esc(next)}</bdi></span></div>` : ''}
      ${kick(isToday ? 'قبل ما تقفل' : 'قبل ما تقفل اليوم ده')}${head(isToday ? 'النهارده مش راجع تاني' : 'اليوم ده مش راجع تاني')}
      ${list.length ? `${dayBar(list, catMap)}<div class="om-ax"><span>${woke ? `صحيت ${clock(from, true)}` : clock(from)}</span><span>${isToday ? 'دلوقتي' : clock(to)}</span></div>` : ''}
      ${j.blank ? `<p class="yb-s om-un">${esc(spanOf(j.blank, unlogged(j.blank)))}</p>` : ''}
      ${kept.length || lost ? `<div class="om-2"><div><small>فضل منه</small><ul>${kept.map((t) => li(t)).join('') || li('لسه مفيش', 'un')}</ul></div>
        ${lost ? `<div class="g"><small>راح منه</small><ul>${lost}</ul></div>` : ''}</div>` : ''}
      <div class="om-v">${kick('رأي الورقة')}${head(j.h)}<p class="yb-s">${esc(j.s)}</p>
        <p class="yb-l">وإنت شايف إيه؟</p>${picks()}</div>
    </section>`;
}
/** كلمتك فوق سطر بكرة، وتقدر ترجع فيها. */
export const saidRow = (v) => `<div class="yb-rc" role="status"><span class="om-said"><i class="om-m ${v}" aria-hidden="true"></i>قلت: ${WORTH[v]}</span><button type="button" class="lnk" data-act="line" data-do="unworth">رجّع</button></div>`;
/** اتقفل من التنبيه من غير حكم: السؤال بيستنى في كارت القفلة، ومرة واحدة. */
export const askRow = () => `<div class="dn-row om-askw"><small>قبل ما تنام</small><b>يومك كان يستحق؟</b>${picks()}</div>`;

// ---------- العمر ----------
const number = (n) => `<b class="num" data-n="${n}" dir="ltr">${digits(n)}</b>`;
const until = (to) => `لحد ما تتم ${fmtNum(to)} ${yearsWord(to)}`;
/** life من main.js: { left (بعد القفلة)، to، days (آخر ٣٠ يوم) }. left = null: تاريخ الميلاد لسه ماتكتبش. */
export function lifeBlock({ left, to, days }) {
  if (!left) {
    return `<button type="button" class="om om-ask" data-act="lifesheet"><b>${left === null ? 'فاضلك كام يوم؟' : `العدّ لحد ${fmtNum(to)} خلص`}</b><small>${left === null ? 'اكتب تاريخ ميلادك مرة واحدة، والورقة تعدّ معاك.' : 'اختار سن تانية، وابدأ عدّ جديد.'}</small>${ic(P.chev)}</button>`;
  }
  const said = worthCount(days);
  return `<button type="button" class="om" data-act="lifesheet" aria-label="فاضل ${fmtNum(left)} ${daysWord(left)} ${until(to)}. افتح صفحة العمر">
      <small>${until(to)}</small>
      <span class="om-n">${number(left)}<span>${daysWord(left)} فاضل</span></span>
      <span class="om-30" aria-hidden="true">${days.map((v, i) => `<i class="${v || 'u'}${i === days.length - 1 ? ' t' : ''}"></i>`).join('')}</span>
      <span class="om-c"><span>آخر ${fmtNum(days.length)} يوم</span><span>${said}</span></span></button>`;
}
/** أول الصبح: الرقم بيرجع كحاجة لسه في إيدك. */
export const morningRow = (left) => `<div class="om-am"><span>فاضل <b>${fmtNum(left)}</b> ${daysWord(left)}، والنهارده أولهم</span></div>`;

/** شهور العمر: كل عمود سنة. زي الهيدر والتقويم: المليان لسه في إيدك، والكهرماني الشهر ده وبيفضى، والفاضي راح. */
function months(born, to, today) {
  const at = monthsLived(born, today);
  return `<div class="om-yr" style="--cols:${to}" role="img" aria-label="عدّى ${fmtNum(at)} شهر من ${fmtNum(to * 12)}">${Array.from({ length: to * 12 }, (_, i) => `<i${i < at ? ' class="p"' : i === at ? ` class="t" style="--p:${monthLeft(born, today)}%"` : ''}></i>`).join('')}</div>
    <p class="yb-s">كل مربع شهر. المليان لسه في إيدك، والفاضي راح.</p>`;
}
/** الجزء اللي بيتغيّر مع كل اختيار. نفسه في صفحة العمر وفي الإعدادات. closed: النهارده اتقفل. */
export function lifeInfo(settings, today, closed) {
  const cfg = normalizeSettings(settings);
  const left = daysLeft(cfg, today, closed);
  const age = left ? ageAt(cfg.born, today) : 0;
  const lived = left ? daysBetween(cfg.born, today) + (closed ? 1 : 0) : 0;
  const step = (dir, sign, label) => `<button type="button" class="tn-b sec" data-act="lifeto" data-v="${dir}" aria-label="${label}"${lifeStep(cfg, today, dir) ? '' : ' disabled'}>${sign}</button>`;
  return `${left ? `<p class="om-big"><b>${fmtNum(left)}</b> ${daysWord(left)} ${until(cfg.lifeTo)}<small>عندك ${fmtNum(age)} ${yearsWord(age)}، وعدّى من عمرك ${fmtNum(lived)} ${daysWord(lived)}.</small></p>${months(cfg.born, cfg.lifeTo, today)}` : left === 0 ? '<p class="yb-s">العدّ لحد السن دي خلص. اختار سن أكبر.</p>' : ''}
    <div class="om-set"><span>بتحسب لحد سن</span><span>${step(-1, '−', 'أقل خمس سنين')}<b aria-live="polite">${fmtNum(cfg.lifeTo)}</b>${step(1, '+', 'أكتر خمس سنين')}</span></div>
    <div class="om-set"><span>اعرض العمر في القفلة والصبح</span><button type="button" class="sw" role="switch" data-act="lifeon" aria-checked="${cfg.lifeOn}" aria-label="اعرض العمر في القفلة والصبح"><i></i></button></div>`;
}
export const lifeFields = (settings, today, closed) => `<label class="f"><span class="lbl">تاريخ ميلادك</span><input class="fld" type="date" data-role="born" value="${esc(settings.born)}" min="1900-01-01" max="${esc(today)}"></label>
    <div class="om-info" data-out="lifeinfo">${lifeInfo(settings, today, closed)}</div>`;
export function lifeSheet(settings, today, closed) {
  return {
    label: 'العمر',
    head: '<h2>عمرك</h2>',
    body: `<p class="om-qt">«يا ابن آدم، إنما أنت أيام، كلما ذهب يوم ذهب بعضك»<small>الحسن البصري</small></p>${lifeFields(settings, today, closed)}`,
    foot: '<button class="b-pri" type="button" data-close>تمام</button>',
  };
}
