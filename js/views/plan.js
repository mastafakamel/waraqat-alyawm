// views/plan.js — أول «الخطة» (2026-12-25)، وشاشة «قرّر» اللي بتتفتح منها ومن «اتجاهي». الحساب كله في summary.js.
// الترتيب بيجاوب على سؤالين: أعمل إيه دلوقتي وفاضلي كام (الصندوق)، وبعدها أقرر إيه (قرار واحد بس، حتى لو كله متأخر).
// ⚑ = معاد إنت حددته. اللي على سرعتك اسمه «على سرعتك»، وعمره ما يتقال عليه معاد.

import { fmtNum, addDays } from '../logic.js';
import { esc, ic, P } from '../ui.js';
import { segHtml } from './direction.js';
import { cardsOf } from '../journey.js';
import {
  nz, daysW, stepsW, whenW, capacityOf, dueChoices, needFor, loadLine, dueLine,
} from '../summary.js';

/** عنوان القسم = الخلاصة نفسها، وفوقه اسم القسم صغير. line وside بيوصلوا HTML جاهز. */
export const pdHead = (label, line, side = '', id = '') => `<div class="pd-h"${id ? ` id="${id}"` : ''}><small>${label}</small><b>${line}</b>${side ? `<span>${side}</span>` : ''}</div>`;
/** الاسم الطويل جداً بيتقص، وكامل في صفحة المشروع. */
const cutName = (t) => (t.length > 40 ? `${t.slice(0, 38).trimEnd()}…` : t);
const pc = (x) => `${Math.round(x * 10) / 10}%`;

// ---------- خطوات المشروع ----------
/** كل الخطوات المفتوحة بالترتيب، وبعدها المهام المربوطة بالمشروع: نفس العدد اللي في «فاضل». */
function openOf(goal, tasks) {
  const gid = esc(goal?.id);
  return [
    ...(Array.isArray(goal?.steps) ? goal.steps : []).filter((x) => !x.done)
      .map((x) => ({ t: x.t, attrs: `data-act="gstog" data-gid="${gid}" data-sid="${esc(x.id)}"` })),
    ...(tasks || []).filter((t) => !t.done && String(t.goalId || '') === String(goal?.id))
      .map((t) => ({ t: t.t, task: true, attrs: `data-act="tdone" data-id="${esc(t.id)}"` })),
  ];
}
const leftW = (n) => (n === 2 ? 'فاضلين' : n > 2 && n <= 10 ? 'خطوات فاضلة' : 'خطوة فاضلة');
/** المهام المربوطة بتتعدّ مع الخطوات، فالسطر بيقول إن فيهم مهمة: من غيرها «٣٩» كانت بتبان غلط قدام ٣٨ خطوة. */
const leftT = (n, tasks) => {
  if (!tasks) return leftW(n);
  if (n === 1) return 'مهمة فاضلة';
  const of = tasks === n ? 'كلهم مهام' : `منهم ${tasks === 1 ? 'مهمة' : tasks === 2 ? 'مهمتين' : `${fmtNum(tasks)} مهام`}`;
  return `${n === 2 ? 'فاضلين' : 'فاضلة'}، ${of}`;
};
const doneBtn = (nx, cls) => `<button type="button" class="pd-btn ${cls}" ${nx.attrs} aria-label="خلّصت ${esc(nx.t)}">${ic(P.check)}خلصت</button>`;
/** خانة لكل خطوة: بتتعدّ بالعين، وكل «خلصت» بتملا واحدة. */
const cells = (p, rows) => segHtml({ total: p.total, cur: p.cur, added: p.cur }, { rows, label: `خلصت ${nz(p.cur)} من ${fmtNum(p.total)}` })
  || `<span class="pd-pb"><i style="width:${pc((p.cur / p.total) * 100)}"></i></span>`;
function dueBtn(p, today, heavy) {
  const d = dueLine(p, today, heavy);
  return `<button type="button" class="nx-due${d.w ? ' w' : ''}" data-act="decide" data-id="${esc(p.id)}" aria-label="${esc(d.t)}، غيّر المعاد">${p.own ? ic(P.flag) : ''}<span>${esc(d.t)}</span><em>غيّر${ic(P.chev)}</em></button>`;
}
/** مشروع من غير خطوة مفتوحة (خلص، أو لسه من غير خطوات، أو بيتعدّ برقم): سطر واحد وزرار بيقول تعمل إيه. */
function quietProj(p) {
  const id = esc(p.id);
  const num = p.st === 'num';
  const btn = num ? '' : p.total ? `<button type="button" class="pd-btn" data-act="garchopen" data-id="${id}">خلّصت المشروع</button>`
    : `<button type="button" class="pd-btn" data-act="gopen" data-id="${id}">حدّد أول خطوة</button>`;
  const line = num ? `${nz(p.cur)} من ${fmtNum(p.total)}${p.unit ? ` ${p.unit}` : ''}` : p.total ? 'خلصت كل الخطوات' : 'لسه من غير خطوات';
  return `<div class="nx-q"><button type="button" class="nx-nm" data-act="gopen" data-id="${id}"><small><bdi>${esc(p.short)}</bdi></small><b>${esc(line)}</b></button>${btn}</div>`;
}

// ---------- «الخطوة الجاية»: صندوق الصفحة ----------
/**
 * أول مشروع: الخطوة، وفاضل كام، واللي بعدها، والمعاد. الرقم الكبير هو الفاضل، مش اللي خلص:
 * «١٢ من ٥١» كانت بتخليك تطرح بنفسك (2026-12-25).
 */
function nextBox(p, s, heavy) {
  const goal = (s.goals || []).find((g) => String(g.id) === String(p.id));
  const open = openOf(goal, s.tasks);
  const [nx, ...rest] = open;
  const id = esc(p.id);
  const after = rest.slice(0, 2).map((x) => `<li><bdi>${esc(x.t)}</bdi></li>`).join('');
  const words = cardsOf(goal).length;
  return `<section class="pd-box nx" aria-label="الخطوة الجاية">
      <button type="button" class="nx-nm" data-act="gopen" data-id="${id}"><small>الخطوة الجاية في <bdi>${esc(cutName(p.short))}</bdi></small><h2 class="pd-big"><bdi>${esc(nx.t)}</bdi></h2></button>
      ${doneBtn(nx, 'pri nx-go')}
      <div class="nx-left"><b class="pd-num">${fmtNum(p.left)}</b><span>${leftT(p.left, open.filter((x) => x.task).length)}</span><small>خلصت ${nz(p.cur)} من ${fmtNum(p.total)}</small></div>
      ${cells(p, 0)}
      ${after ? `<div class="nx-way"><small>وبعدها</small><ol>${after}</ol></div>` : ''}
      ${dueBtn(p, s.today, heavy)}
      <div class="nx-foot"><button type="button" class="pd-all" data-act="gopen" data-id="${id}">${p.left > 1 ? `كل الخطوات (${fmtNum(p.left)})` : 'افتح المشروع'}${ic(P.chev)}</button>${
  words ? `<button type="button" class="pd-all" data-act="jrwords" data-id="${id}">تحدّي الكلمات${ic(P.chev)}</button>` : ''}</div>
    </section>`;
}

// ---------- «المواعيد»: قرار واحد ----------
const units = (n, cls, all) => `<span class="ld-u ${cls}" style="--n:${all}" aria-hidden="true">${'<i></i>'.repeat(Math.max(0, n))}</span>`;
function loadHtml(l, today, inRow = false) {
  const p = l.pick;
  if (!p) return '';
  const why = dueLine(p, today, true, true).t;
  const act = `<div class="ld-p"><span><small>${l.heavy && l.n > 1 ? 'ابدأ بقرار واحد' : 'محتاج قرارك'}</small><b><bdi>${esc(p.short)}</bdi></b><small class="mu">${esc(why)}</small></span>
      <button type="button" class="pd-btn" data-act="decide" data-id="${esc(p.id)}" aria-label="قرّر في ${esc(p.t)}">قرّر${ic(P.chev)}</button></div>`;
  if (!l.heavy) return inRow ? '' : `<section class="pd-pan ld-one" aria-label="المواعيد">${act}</section>`;
  const top = Math.min(28, Math.max(l.need, l.pace));
  return `${pdHead(l.n === 1 ? 'المعاد' : 'المواعيد', esc(loadLine(l)))}<section class="pd-pan ld" aria-label="المواعيد">
      <div class="ld-r"><small>سرعتك</small>${units(Math.min(l.pace, top), 'on', top)}<b>${nz(l.pace)}</b></div>
      <div class="ld-r"><small>المطلوب</small>${units(Math.min(l.need, top), '', top)}<b>${fmtNum(l.need)}</b></div>
      ${act}
    </section>`;
}

// ---------- باقي المشاريع ----------
function restHtml(ps, s, heavy, pick = null) {
  if (!ps.length) return '';
  const goals = new Map((s.goals || []).map((g) => [String(g.id), g]));
  const live = [];
  const rows = ps.map((p) => {
    const [nx] = p.st === 'num' ? [] : openOf(goals.get(String(p.id)), s.tasks);
    if (!nx) return quietProj(p);
    live.push(p);
    return `<div class="nx-b">
        <button type="button" class="nx-nm" data-act="gopen" data-id="${esc(p.id)}"><span class="nx-t"><b><bdi>${esc(p.short)}</bdi></b><span><b>${fmtNum(p.left)}</b> ${leftW(p.left)}</span></span>${cells(p, 1)}</button>
        <div class="nx-s"><span><small>الجاية</small><bdi>${esc(nx.t)}</bdi></span>${doneBtn(nx, 'q')}</div>
        ${pick === p && heavy ? '' : pick === p ? `<div class="ld-p in"><span><small>محتاج قرارك</small><small class="mu">${esc(dueLine(p, s.today, true, true).t)}</small></span><button type="button" class="pd-btn" data-act="decide" data-id="${esc(p.id)}" aria-label="قرّر في ${esc(p.t)}">قرّر${ic(P.chev)}</button></div>` : dueBtn(p, s.today, heavy)}
      </div>`;
  }).join('');
  const line = live.length > 1 ? 'خطوة واحدة من كل مشروع' : live.length ? 'خطوة واحدة، والباقي بعدين' : 'مفيش خطوة مفتوحة';
  return `${pdHead(ps.length > 1 ? 'باقي المشاريع' : 'المشروع التاني', line)}<section class="pd-pan nx-l" aria-label="باقي المشاريع">${rows}</section>`;
}

/** كل اللي فوق المهام: الخطوة الجاية، وبعدها قرار واحد لو محتاج، وبعدها باقي المشاريع. */
export function planHtml(ps, s, load) {
  const i = ps.findIndex((p) => p.kind === 'steps' && p.left > 0);
  const first = i < 0 ? null : ps[i];
  return `${first ? nextBox(first, s, load.heavy) : ''}${loadHtml(load, s.today, !!load.pick && load.pick !== first && load.pick.kind === 'steps' && load.pick.left > 0)}${restHtml(ps.filter((p) => p !== first), s, load.heavy, load.pick)}`;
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
