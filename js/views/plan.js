// views/plan.js — أول «الخطة»: «هخلص إمتى؟» و«الجاية» (2026-12-25)، وشاشة «قرّر» اللي بتتفتح منها ومن «اتجاهي».
// كل المشاريع على محور أيام واحد (النهارده يمين)، فالمقارنة بالعين من غير قراية. والحساب كله في summary.js.
// الرموز جنب كلامها في السطر نفسه، فمفيش دليل رموز تحت الرسمة:
// ● هيخلص إمتى بسرعتك، ⚑ معاد إنت حددته، ○ لو عملت خطوة كل يوم (بس لو السطر بيتكلم عنها)، والخط المتقطّع آخر الفترة.

import { fmtNum, shortDate, addDays } from '../logic.js';
import { esc, ic, P } from '../ui.js';
import {
  nz, daysW, stepsW, whenW, planHead, axisOf, endLine, periodAhead, nextWhy, capacityOf, dueChoices, needFor,
} from '../summary.js';

/** عنوان القسم = الخلاصة نفسها، وفوقه اسم القسم صغير. line وside بيوصلوا HTML جاهز. */
export const pdHead = (label, line, side = '', id = '') => `<div class="pd-h"${id ? ` id="${id}"` : ''}><small>${label}</small><b>${line}</b>${side ? `<span>${side}</span>` : ''}</div>`;
/** جملة فيها {n}: اسم المشروع بيتلف بـ bdi عشان الإنجليزي مايلخبطش العربي، والاسم الطويل جداً بيتقص (كامل تحت). */
const cutName = (t) => (t.length > 40 ? `${t.slice(0, 38).trimEnd()}…` : t);
export const fillName = ({ text, name }) => esc(text).replace('{n}', () => `<bdi>${esc(cutName(name))}</bdi>`);
const mark = (k) => `<i class="m ${k}">${k === 'f' ? ic(P.flag) : ''}</i>`;
const pc = (x) => `${Math.round(x * 10) / 10}%`;

// ---------- «هخلص إمتى؟» ----------
function laneWhy(p, today) {
  const one = p.oneEta ? `${mark('o')}بخطوة كل يوم: ${whenW(p.oneEta, today)}` : '';
  const due = p.own ? `${mark('f')}معادك ${whenW(p.due, today)}` : '';
  if (p.st === 'still') return [p.idle == null ? 'لسه مفيش ولا خطوة' : `آخر خطوة من ${daysW(p.idle)}`, one].filter(Boolean).join('. ');
  if (p.st === 'none') return ['من غير معاد', one].filter(Boolean).join('. ');
  if (p.st === 'date') return `${due} ${p.passed ? 'عدّى' : 'مابقاش ينفع'}، محتاج معاد جديد`;
  if (p.st === 'push') return p.eta ? `${due}: زوّد ${stepsW(p.more)} في الأسبوع وتلحق` : `${due}: محتاج ${stepsW(Math.ceil(p.need))} في الأسبوع`;
  if (p.st === 'live') return p.late > 0 ? `على ${due} تقريباً` : `قبل ${due}`;
  if (p.st === 'done') return 'كل الخطوات خلصت';
  if (p.st === 'empty') return 'حدّد أول خطوة، والتوقّع هيبدأ منها';
  return due || 'بيتعدّ لوحده من تسجيلك';
}

function laneHtml(p, ax, today) {
  const track = p.kind === 'steps' && p.left > 0;
  const e = track && p.eta && p.st !== 'still' ? ax.at(p.eta) : null;
  const o = track && p.oneEta && (p.st === 'still' || p.st === 'none') ? ax.at(p.oneEta) : null;
  const f = track && p.own ? ax.at(p.due) : null;
  const end = endLine(p, today);
  const line = !track ? '' : `<span class="pd-tr" aria-hidden="true">${ax.pe ? `<u style="inset-inline-start:${pc(ax.at(ax.pe))}"></u>` : ''}${
    e != null ? `<s style="width:${pc(e)}"></s>` : ''}${o != null ? `<i class="o" style="inset-inline-start:${pc(o)}"></i>` : ''}${
    f != null ? `<i class="f" style="inset-inline-start:${pc(f)}">${ic(P.flag)}</i>` : ''}${e != null ? `<i class="e" style="inset-inline-start:${pc(e)}"></i>` : ''}</span>`;
  return `<div class="pd-l st-${p.st}">
      <button type="button" class="pd-lo" data-act="gopen" data-id="${esc(p.id)}"><span class="pd-lt"><b><bdi>${esc(p.t)}</bdi></b><span>${e != null ? mark('e') : ''}${esc(end)}</span></span>${line}<span class="sr">، كل الخطوات والتفاصيل</span></button>
      <div class="pd-lw"><span>${laneWhy(p, today)}</span>${p.decide ? `<button type="button" class="pd-lk" data-act="decide" data-id="${esc(p.id)}" aria-label="قرّر في ${esc(p.t)}">قرّر${ic(P.chev)}</button>` : ''}</div>
    </div>`;
}

/** سطر الفترة في آخر الصندوق: فاضل فيها كام، ومشروعها هيوصل لفين. ومن غير تحدّي بيفتح اختياره. */
function periodRow(ps, period, periodEv, today) {
  if (!period) return '';
  const pid = periodEv?.projectId || '';
  const ahead = periodAhead(ps, period, today, pid);
  const left = ahead ? `فاضل ${daysW(ahead.left)}` : 'النهارده آخر يوم';
  let sub = '';
  if (!periodEv) sub = 'من غير تحدّي، اختار مشروع';
  else if (ahead?.p) sub = `<bdi>${esc(cutName(ahead.p.short))}</bdi> ${ahead.p.st !== 'still' && ahead.at > ahead.p.cur ? `هيوصل فيها حوالي ${fmtNum(ahead.at)}` : `واقف عند ${nz(ahead.p.cur)}`} من ${fmtNum(ahead.p.total)}`;
  else if (pid && periodEv.left === 0 && periodEv.target > 0) sub = 'خلّصت تحدّيها';
  return `<button type="button" class="pd-per" data-act="${periodEv ? 'pdetail' : 'pform'}" data-id="${esc(period.id)}"><span><i class="m p"></i><b><bdi>${esc(period.name || 'الفترة')}</bdi></b>، ${left}${sub ? `<small>${sub}</small>` : ''}</span>${ic(P.chev)}</button>`;
}

export function finishHtml(ps, { today, period = null, periodEv = null }) {
  const dated = ps.some((p) => p.kind === 'steps' && p.left > 0);
  const ax = axisOf(ps, today, period?.to || '');
  const axis = dated ? `<div class="pd-ax" aria-hidden="true"><i class="now">النهارده</i>${ax.months.map((k) => `<i style="inset-inline-start:${pc(ax.at(k))}">${shortDate(k).replace(/^[^ ]+ /, '')}</i>`).join('')}</div>` : '';
  return `<section class="pd-box" aria-label="هخلص إمتى؟">
      <p class="pd-lb">هخلص إمتى؟${dated ? ` ${mark('e')}على سرعتك في آخر ١٤ يوم` : ''}</p>
      <h2 class="pd-big">${fillName(planHead(ps))}</h2>
      ${axis}${ps.map((p) => laneHtml(p, ax, today)).join('')}
      ${periodRow(ps, period, periodEv, today)}
    </section>`;
}

// ---------- «الجاية» ----------
/** الخطوة الجاية: أول خطوة مفتوحة، ولو الخطوات خلصت فأول مهمة مربوطة بالمشروع. */
function nextOf(goal, tasks) {
  const step = (Array.isArray(goal?.steps) ? goal.steps : []).find((x) => !x.done);
  if (step) return { t: step.t, attrs: `data-act="gstog" data-gid="${esc(goal.id)}" data-sid="${esc(step.id)}"` };
  const task = (tasks || []).find((t) => !t.done && String(t.goalId || '') === String(goal?.id));
  return task ? { t: task.t, attrs: `data-act="tdone" data-id="${esc(task.id)}"` } : null;
}

export function nextHtml(ps, s) {
  const goals = new Map((s.goals || []).map((g) => [String(g.id), g]));
  let first = true;
  const live = [];
  const rows = ps.map((p) => {
    if (p.st === 'num') return '';
    const nx = nextOf(goals.get(String(p.id)), s.tasks);
    const meta = p.total ? `<em>${nz(p.cur)} من ${fmtNum(p.total)}</em>` : '';
    let name = nx?.t || '';
    let btn;
    if (nx) {
      live.push(p);
      btn = `<button type="button" class="pd-btn${first ? ' pri' : ' q'}" ${nx.attrs} aria-label="خلّصت ${esc(nx.t)}">${ic(P.check)}خلصت</button>`;
      first = false;
    } else if (p.total) {
      name = 'كل الخطوات خلصت';
      btn = `<button type="button" class="pd-btn" data-act="garchopen" data-id="${esc(p.id)}">خلّصت المشروع</button>`;
    } else {
      name = 'لسه مفيش خطوات';
      btn = `<button type="button" class="pd-btn" data-act="gopen" data-id="${esc(p.id)}">حدّد الجاية</button>`;
    }
    return `<div class="pd-x"><button type="button" class="pd-xm" data-act="gopen" data-id="${esc(p.id)}"><small><bdi>${esc(p.short)}</bdi>${meta}</small><b><bdi>${esc(name)}</bdi></b>${
      p.total ? `<span class="pd-pb"><i style="width:${pc((p.cur / p.total) * 100)}"></i></span>` : ''}</button>${btn}</div>`;
  }).join('');
  if (!rows) return '';
  return `${pdHead('الجاية', esc(live.length ? nextWhy(live) : 'مفيش خطوة مفتوحة'))}<section class="pd-pan pd-xs" aria-label="الجاية">${rows}</section>`;
}

// ---------- «قرّر» ----------
const paceW = (p) => {
  const n = p.rate < 1 ? 'أقل من خطوة' : stepsW(Math.round(p.rate));
  return `${n} في الأسبوع، زي ${p.rateWhy === 'recent' ? 'آخر ١٤ يوم' : 'من أول المشروع'}`;
};
const lastW = (p) => (p.idle == null ? 'ولسه مفيش خطوة ليها يوم' : p.idle === 0 ? 'وآخر خطوة النهارده' : p.idle === 1 ? 'وآخر خطوة امبارح' : `وآخر خطوة من ${daysW(p.idle)}`);

/**
 * شاشة القرار: ٤ اختيارات بالكتير، وكل واحد قدامه اليوم اللي هيطلع منه. دوسة واحدة بتحفظ (وفي التنبيه «رجّع»).
 * التحذير بقدرتك بيظهر هنا بس، وقت ما بتختار، وبأرقامك إنت.
 * pick = «أختار معاد بنفسي»: خانة تاريخ، وتحتها محتاج كام في الأسبوع.
 */
export function decideSheet(p, ps, today, { pick = false, to = '' } = {}) {
  const head = `<h2 class="pd-dh"><small>هتعمل إيه في</small><bdi>${esc(p.t)}</bdi>؟</h2>`;
  if (pick) {
    return {
      label: `معاد ${p.t}`,
      head,
      body: `<label class="f"><span class="lbl">عايز تخلص إمتى؟</span>
          <input class="fld" type="date" data-role="decto" data-focus value="${esc(to)}" min="${addDays(today, 1)}"></label>
        <p class="pd-need" data-out="decneed" role="status">${needHtml(p, to, today)}</p>`,
      foot: `<div class="foot2"><button class="b-sec" type="button" data-act="decback">رجوع</button>
        <button class="b-pri" type="button" data-act="decsave" data-id="${esc(p.id)}">احفظ المعاد</button></div>`,
    };
  }
  const cap = capacityOf(ps);
  const { one, pace } = dueChoices(p);
  const warn = one && cap.tight
    ? `<p class="pd-cap">خد بالك: خطوة كل يوم في الـ ${fmtNum(cap.n)} يعني ${fmtNum(cap.need)} في الأسبوع، وآخر ١٤ يوم كنت بتعمل ${cap.pace ? `حوالي ${fmtNum(cap.pace)}` : 'أقل من خطوة'} في الأسبوع.</p>` : '';
  const opt = (t, sub, attrs, day = '') => `<button type="button" class="pd-op" ${attrs} data-id="${esc(p.id)}"><span><b>${t}</b><small>${sub}</small></span>${day ? `<em><small>تخلص</small>${whenW(day, today)}</em>` : ''}${ic(P.chev)}</button>`;
  return {
    label: `قرّر في ${p.t}`,
    head,
    body: `<p class="pd-fx">وصلت ${nz(p.cur)} من ${fmtNum(p.total)}، ${lastW(p)}. ${p.own ? `ومعادك ${whenW(p.due, today)}.` : 'ومالوش معاد إنت حددته.'}</p>${warn}
      <div class="pd-ops">
        ${one ? opt('خطوة كل يوم', `${stepsW(p.left)}، والمعاد يتحط لوحده`, `data-act="decset" data-v="${one}"`, one) : ''}
        ${pace ? opt('أكمّل على سرعتي', paceW(p), `data-act="decset" data-v="${pace}"`, pace) : ''}
        ${opt('مش وقته، جمّده', 'اللي خلصته محفوظ، ومكانه يفضى لغيره', 'data-act="gfreeze"')}
        ${opt('أختار معاد بنفسي', 'والصفحة تقولك محتاج كام في الأسبوع', 'data-act="decpick"')}
      </div>
      <p class="pd-un">دوسة واحدة بتحفظ، ومعاها «رجّع».</p>`,
    foot: '',
  };
}

/** الرد على التاريخ اللي بتختاره، قبل ما تحفظ. */
export function needHtml(p, to, today) {
  const n = needFor(p, to, today);
  if (!n) return 'اختار يوم بعد النهارده.';
  return `محتاج <b>${stepsW(n.need)} في الأسبوع</b> لمدة ${daysW(n.days)}.${n.hard ? ' ده أكتر من خطوتين كل يوم، فخد معاد أبعد لو تقدر.' : ''}`;
}
