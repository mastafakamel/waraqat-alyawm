// views/goals.js — نظام الفلتر والربط الموحّد:
// المجال ← هدف (ليه) ← مشروع (٣ شغّالين بالكتير) ← مهمة النهاردة (٣ بالكتير)
// والعادات الصغيرة بتخدم المجال مباشرة من غير هدف تحتها، والباقي مجمّد مش ممسوح.

import {
  TODAY_TASK_LIMIT, ACTIVE_PROJECT_LIMIT, projectToFreeze, activeLifeAreas, activeTimeCats, itemKind, itemStatus,
  isBacklogGoal, backlogAgeText, hasGoalTarget, fmtRemTime,
  fmtNum, fmtDays, isOverdue, shortDate, periodOf, periodDay, dateTitle, SPLIT_MIN,
} from '../logic.js';
import { delLink, esc, ic, ico, P, setHtml } from '../ui.js';
import { periodCardToday } from './settings.js';

export const LIFE_AREA_ICONS = [
  ['brief', 'شغل'],
  ['star', 'ديني'],
  ['heart', 'صحة'],
  ['users', 'علاقات'],
  ['book', 'تعلم'],
  ['wallet', 'مال'],
  ['home', 'بيت وحياة'],
  ['spark', 'إبداع'],
  ['compass', 'تطوير'],
  ['target', 'مشاريع'],
  ['moon', 'نوم وهدوء'],
  ['rest', 'راحة'],
];

export const FILTER_KINDS = [
  ['habit',   'عادة صغيرة', 'check',  'بتتكرر وصغيرة وتخدم المجال مباشرة (مش محتاجة هدف تحتها).'],
  ['goal',    'هدف (ليه؟)', 'compass', 'ليه بتعمل الحاجة: نتيجة مالهاش آخر بزرار، والمشاريع هي اللي بتقرّبك منها.'],
  ['project', 'مشروع',      'target', 'ليه آخر وخطوات، وبيقرّبك من هدف. القاعدة: ٣ مشاريع شغّالة بالكتير.'],
  ['task',    'مهمة',       'tasks',  'خطوة مرة واحدة. القاعدة: ٣ مهام بالكتير للنهاردة من الشغّال.'],
];

/** فلاتر المجمّد (النوع والمجال) بتظهر من العدد ده وطالع بس. */
const FROZEN_FILTER_MIN = 6;

function countWord(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${fmtNum(n)} ${n <= 10 ? few : many}`;
}

/** شريط التنقل فوق تبويبة «الخطة»: دلوقتي | المجمّد | المجالات + زرار «+ الفلتر» */
export function planSwitch(sys, ui) {
  const cur = String(ui.planView || 'now');
  const tabCur = cur.startsWith('area:') ? 'areas' : cur;
  return `<div class="plan-top">
      <div class="seg-top seg-top3" role="tablist" aria-label="أقسام الخطة">
        <button type="button" role="tab" class="${tabCur === 'now' ? 'on' : ''}" data-act="planview" data-v="now" aria-selected="${tabCur === 'now'}">دلوقتي</button>
        <button type="button" role="tab" class="${tabCur === 'frozen' ? 'on' : ''}" data-act="planview" data-v="frozen" aria-selected="${tabCur === 'frozen'}">المجمّد<span class="seg-cnt">${fmtNum(sys.frozenTotal)}</span></button>
        <button type="button" role="tab" class="${tabCur === 'areas' ? 'on' : ''}" data-act="planview" data-v="areas" aria-selected="${tabCur === 'areas'}">المجالات</button>
      </div>
      <button type="button" class="g-newbtn" data-act="fltform">${ic(P.plus)}<span>الفلتر</span></button>
    </div>`;
}

/** هيدر تبويبة «الخطة»: الخطة بتتحسب من النهارده دايماً، فمفيش شريط أسبوع ولا اختيار يوم. */
export function planHeader(s) {
  const curP = periodOf(s.periods, s.today);
  const pd = periodDay(curP, s.today);
  const sub = pd
    ? `<button class="pday-btn" type="button" data-act="pdetail" data-id="${esc(curP.id)}">يوم ${fmtNum(pd.n)} من ${fmtNum(pd.of)}${curP.name ? `، ${esc(curP.name)}` : ' في الفترة'}</button>`
    : `<span class="plan-h-sub">${esc(dateTitle(s.today))}</span>`;
  return `<div class="top-hero plan-h">
      <div class="top-dt">
        <h1 class="date">الخطة</h1>
        ${sub}
      </div>
      <span class="saved" data-out="saved"></span>
      <button class="wk-nav hdr-gear" type="button" data-act="settings" aria-label="الإعدادات">${ic(P.tune)}</button>
    </div>`;
}

/** شريط تذكير مراجعة نهاية الفترة (يظهر عند نهاية الفترة لما يكون في مشاريع/أهداف مجمّدة). */
export function reviewBannerHtml(rev) {
  if (!rev?.due) return '';
  const pName = rev.period?.name ? ` «${rev.period.name}»` : '';
  const head = rev.reason === 'last_day'
    ? `آخر يوم في الفترة${pName}`
    : `انتهت الفترة${pName}`;
  const sub = `عندك ${countWord(rev.count, 'حاجة واحدة مجمّدة', 'حاجتين مجمّدين', 'حاجات مجمّدة', 'حاجة مجمّدة')} — راجعهم واختار إيه يتفتح دلوقتي.`;
  return `<section class="rev-ban" aria-label="مراجعة نهاية الفترة">
      <div class="rev-ban-h">
        <span class="g-med sm attn">${ico('inbox')}</span>
        <div class="rev-ban-m">
          <b>${esc(head)}، وقت المراجعة</b>
          <span>${esc(sub)}</span>
        </div>
      </div>
      <div class="rev-ban-acts">
        <button type="button" class="g-act attn" data-act="grevstart">ابدأ المراجعة (${fmtNum(rev.count)})${ic(P.chev)}</button>
        <button type="button" class="rev-skip" data-act="grevdone" data-pid="${esc(rev.period?.id || '')}">مش دلوقتي</button>
      </div>
    </section>`;
}

/** السلسلة البصرية: المجال ← الهدف (ليه) */
function chainCrumbs(area, goal) {
  return `<div class="chain-crumbs">
      <span class="apill on">${ico(area.icon)}<span>${esc(area.name)}</span></span>
      ${goal ? `<span class="chain-arr" aria-hidden="true">←</span><button type="button" class="apill chain-gbtn" data-act="fltedit" data-id="${esc(goal.id)}">${esc(goal.t)}</button>` : ''}
    </div>`;
}

/** سطر قصير لمشروع بيتعدّ تلقائي (من عادة أو وقت أو عدّاد): «لسه من ٢٠ صفحة، تلقائي من …». ولمشروع الخطوات بيرجّع فاضي. */
function trackedProjLine(p, ev) {
  if (!p?.m || p.m === 'steps' || !(ev?.target > 0)) return '';
  return `${ev.cur ? fmtNum(ev.cur) : 'لسه'} من ${fmtNum(ev.target)} ${esc(ev.unit || '')}، ${esc(ev.sourceLabel || '')}`;
}

/**
 * صف مشروع شغّال تاني (تحت «شغّال كمان»): اسمه ومجاله. ومشروع الخطوات بيقول كام خلص،
 * والخطوة الجاية، وجنبها «خلّصتها» عشان تعلّمها من غير ما تفتح التفاصيل (زي الكارت الكبير).
 */
function extraProjRow(ep, ea, eev, overLimit) {
  const steps = (!ep.m || ep.m === 'steps') && Array.isArray(ep.steps) ? ep.steps : [];
  const next = steps.find((x) => !x.done) || null;
  const doneCnt = steps.filter((x) => x.done).length;
  const meta = steps.length
    ? `${esc(ea.name)}، ${doneCnt ? fmtNum(doneCnt) : 'لسه'} من ${fmtNum(steps.length)}`
    : `${esc(ea.name)}${trackedProjLine(ep, eev) ? `، ${trackedProjLine(ep, eev)}` : ''}`;
  return `<div class="srow">
      <button class="srow-b" type="button" data-act="gopen" data-id="${esc(ep.id)}"><span class="m"><b>${esc(ep.t)}</b><span>${meta}</span>${next ? `<span class="srow-next">الجاية: <bdi>${esc(next.t)}</bdi></span>` : ''}</span></button>
      ${next ? `<button class="g-act sm" type="button" data-act="gstog" data-gid="${esc(ep.id)}" data-sid="${esc(next.id)}" aria-label="خلّصت ${esc(next.t)}">${ic(P.check)}خلّصتها</button>` : ''}
      ${overLimit ? `<button class="g-act sm attn" type="button" data-act="gfreeze" data-id="${esc(ep.id)}">جمّده</button>` : ''}
    </div>`;
}

function projectProgressHtml(project, ev) {
  const steps = Array.isArray(project.steps) ? project.steps : [];
  if (project.m && project.m !== 'steps' && ev && ev.target > 0) {
    return `<div class="pace-wrap">
        <div class="pace-bar" aria-hidden="true"><div class="pace-fill${ev.status === 'attn' ? ' attn' : ''}" style="width:${ev.pct}%"></div></div>
        <div class="pace-meta">
          <span class="pace-val">${fmtNum(ev.cur)} <small>/ ${fmtNum(ev.target)} ${esc(ev.unit || '')}</small></span>
          <span class="pace-tag ${ev.status}">${fmtNum(ev.pct)}٪</span>
        </div>
      </div>`;
  }
  const doneCnt = steps.filter((x) => x.done).length + (ev?.linked?.filter((t) => t.done).length || 0);
  const total = steps.length + (ev?.linked?.length || 0);
  if (!total) return '';
  const pct = Math.round((doneCnt / total) * 100);
  return `<div class="pace-wrap">
      <div class="m-segs" style="grid-template-columns:repeat(${Math.min(total, 12)},1fr)" aria-hidden="true">
        ${Array.from({ length: Math.min(total, 12) }, (_, i) => `<i class="${i < Math.round((doneCnt / total) * Math.min(total, 12)) ? 'on' : ''}"></i>`).join('')}
      </div>
      <div class="pace-meta">
        <span class="pace-val">${fmtNum(doneCnt)} <small>من ${fmtNum(total)} خطوة ومهمة</small></span>
        <span class="pace-tag done">${fmtNum(pct)}٪</span>
      </div>
    </div>`;
}

/** كارت «المشروع الواحد الشغّال دلوقتي» (يظهر في اليوم والخطة). */
export function activeProjectToday(s, sys) {
  const ch = sys?.activeChain;
  if (!ch) {
    if (!sys?.frozenProjects?.length) return '';
    return `<section class="panel now-empty-card" aria-label="المشروع الشغّال">
        <div class="gcard-h">
          <span class="g-med sm">${ico('target')}</span>
          <div class="g-main">
            <span class="g-title">مفيش مشروع شغّال دلوقتي</span>
            <span class="g-src">عندك ${countWord(sys.frozenProjects.length, 'مشروع واحد مجمّد', 'مشروعين مجمّدين', 'مشاريع مجمّدة', 'مشروع مجمّد')} مستني دوره</span>
          </div>
          <button type="button" class="g-act attn" data-act="planfrozen">افتح واحد${ic(P.chev)}</button>
        </div>
      </section>`;
  }
  const { project: p, goal, area, ev, nextStep } = ch;
  const id = esc(p.id);
  const firstOpenStep = Array.isArray(p.steps) ? p.steps.find((x) => !x.done) : null;
  const actBtn = firstOpenStep
    ? `<button type="button" class="g-act attn" data-act="gstog" data-gid="${id}" data-sid="${esc(firstOpenStep.id)}">${ic(P.check)}خلّصت الخطوة</button>`
    : `<button type="button" class="g-act" data-act="gopen" data-id="${id}">التفاصيل${ic(P.chev)}</button>`;

  return `<div class="sec"><b>المشروع الشغّال دلوقتي</b><span class="mut">١ فقط للتركيز</span></div>
    <article class="gcard chain-card" aria-label="المشروع الشغّال دلوقتي">
      ${chainCrumbs(area, goal)}
      <button type="button" class="g-main chain-head" data-act="gopen" data-id="${id}">
        <span class="chain-title">${esc(p.t)}</span>
        ${p.outcome ? `<span class="chain-out">النتيجة: ${esc(p.outcome)}</span>` : ''}
      </button>
      ${projectProgressHtml(p, ev)}
      <div class="g-foot">
        <div class="g-next">${nextStep ? `الجاية: <b>${esc(nextStep)}</b>` : 'ضيف خطوات أو مهام للنهاردة'}</div>
        ${actBtn}
      </div>
    </article>`;
}

/** التوافق مع الاستيراد القديم في today.js إن وُجد. */
export const focusGoalsToday = activeProjectToday;

/** صف مهمة في الخطة. «جمّد لبعدين» و«امسح» موجودين في شاشة تعديل المهمة (بعدين / امسح)،
 *  فمش بيتكرروا على كل صف. والتأخير بيتكتب رمادي: معلومة، مش إنذار (درس ١٧). */
function taskRowHtml(t, today, projMap, inFrozen = false) {
  const late = !t.done && isOverdue(t, today);
  const proj = t.goalId ? projMap.get(String(t.goalId)) : null;
  const actionBtn = !t.done && inFrozen
    ? `<button class="g-act sm" type="button" data-act="tactivate" data-id="${esc(t.id)}" aria-label="انقلها للنهاردة">للنهاردة${ic(P.up)}</button>`
    : '';
  // المهمة المتأخرة ليها ٣ مخارج بدل ما تفضل متعلّقة: أصغرها، أو أجّلها بميعاد، أو امسحها
  const lateActs = late && !inFrozen
    ? `<div class="tk-late" role="group" aria-label="المهمة متأخرة: تعمل فيها إيه؟">
        <button class="g-act sm" type="button" data-act="tsplit" data-id="${esc(t.id)}">${fmtNum(SPLIT_MIN)} دقيقة بس</button>
        <button class="g-act sm" type="button" data-act="tpost" data-id="${esc(t.id)}">أجّلها</button>
        <button class="g-act sm" type="button" data-act="tdel" data-id="${esc(t.id)}">امسحها</button>
      </div>`
    : '';
  return `<div class="tk${t.done ? ' done' : ''}${t.pri && !t.done ? ' pri' : ''}${lateActs ? ' late' : ''}">
      <button class="tk-c" type="button" data-act="tdone" data-id="${esc(t.id)}" aria-pressed="${!!t.done}" aria-label="${t.done ? 'رجّعها مفتوحة' : 'علّم إنها خلصت'}: ${esc(t.t)}"><i>${t.done ? ic(P.check) : ''}</i></button>
      <button class="tk-m tk-editb" type="button" data-act="tedit" data-id="${esc(t.id)}" aria-label="عدّل المهمة: ${esc(t.t)}">
        <span class="tk-t">${t.pri && !t.done ? '<span class="flag" aria-label="مهم">⚑</span>' : ''}<bdi>${esc(t.t)}</bdi></span>
        <span class="tk-tags">
          ${proj ? `<span class="g-tag">${ico('target')}<span>${esc(proj.t)}</span></span>` : ''}
          ${t.cat ? `<span class="tcat">${esc(t.cat)}</span>` : ''}
          ${late ? `<span class="tk-s mut">${ic(P.clock)}متأخرة من ${shortDate(t.due)}</span>` : ''}
        </span>
      </button>
      ${actionBtn}
      ${lateActs}
    </div>`;
}

/** «الخطوة الجاية» في كارت المشروع: أكبر خط في الكارت وجنبها فعل واحد بس.
 *  «خلّصت المشروع» مابيظهرش هنا غير لما كل الخطوات تخلص؛ غير كده مكانه شاشة التفاصيل مع «جمّده». */
function nextStepHtml(p, openTasks) {
  const id = esc(p.id);
  const steps = Array.isArray(p.steps) ? p.steps : [];
  const openSteps = steps.filter((x) => !x.done);
  const openLinked = openTasks || [];
  const next = openSteps[0] || null;
  const nextTask = next ? null : openLinked[0] || null;
  const after = [...openSteps.slice(1), ...(next ? openLinked : openLinked.slice(1))].map((x) => x.t);

  let body;
  if (next || nextTask) {
    const btn = next
      ? `<button type="button" class="g-act attn now-next-btn" data-act="gstog" data-gid="${id}" data-sid="${esc(next.id)}">${ic(P.check)}خلّصتها</button>`
      : `<button type="button" class="g-act attn now-next-btn" data-act="tdone" data-id="${esc(nextTask.id)}">${ic(P.check)}خلّصتها</button>`;
    body = `<div class="now-next-row">
        <span class="now-next-t"><bdi>${esc((next || nextTask).t)}</bdi></span>
        ${btn}
      </div>
      ${after.length ? `<span class="now-next-after">بعدها: ${after.slice(0, 2).map((t) => `<bdi>${esc(t)}</bdi>`).join('، ')}${after.length > 2 ? ` و${fmtNum(after.length - 2)} كمان` : ''}</span>` : ''}`;
  } else if (steps.length) {
    body = `<div class="now-next-row">
        <span class="now-next-t">كل الخطوات خلصت</span>
        <button type="button" class="g-act done now-next-btn" data-act="garchopen" data-id="${id}">${ic(P.check)}خلّصت المشروع</button>
      </div>`;
  } else {
    body = `<div class="now-next-row">
        <span class="now-next-t mut">لسه مفيش خطوات</span>
        <button type="button" class="g-act now-next-btn" data-act="gopen" data-id="${id}">${ic(P.plus)}حدّد الجاية</button>
      </div>`;
  }
  return `<div class="now-next"><span class="now-next-k">الخطوة الجاية</span>${body}</div>`;
}

// ---------- شاشة ١: «دلوقتي» (المشروع الواحد + تحدّي الفترة + أهداف بقياس + ٣ مهام بالكتير + العادات) ----------
function renderNowView(s, sys, ctx = {}) {
  const projMap = new Map((s.goals || []).map((g) => [String(g.id), g]));
  const ch = sys.activeChain;

  // ١. المشروع الشغّال دلوقتي (١ فقط)
  let projSection = '';
  if (ch) {
    const { project: p, goal, area, ev, openTasks } = ch;
    const id = esc(p.id);
    projSection = `<div class="sec"><b>المشروع الشغّال</b><span class="mut">${fmtNum(1 + sys.extraActiveProjects.length)} من ${fmtNum(ACTIVE_PROJECT_LIMIT)}</span></div>
      <article class="gcard chain-card">
        ${chainCrumbs(area, goal)}
        <button type="button" class="g-main chain-head" data-act="gopen" data-id="${id}">
          <span class="chain-title">${esc(p.t)}</span>
          ${p.outcome ? `<span class="chain-out">النتيجة: ${esc(p.outcome)}</span>` : ''}
          ${goal?.why ? `<span class="g-src">ليه: ${esc(goal.why)}</span>` : ''}
        </button>
        ${projectProgressHtml(p, ev)}
        ${nextStepHtml(p, openTasks)}
        <button type="button" class="lnk chain-more" data-act="gopen" data-id="${id}">كل الخطوات والتفاصيل${ic(P.chev)}</button>
      </article>`;
  } else {
    projSection = `<div class="sec"><b>المشروع الشغّال دلوقتي</b><span class="mut">٠ من ١</span></div>
      <div class="empty g-empty">
        <b>مفيش مشروع شغّال دلوقتي</b>
        <p>القاعدة بسيطة: <b>مشروع كبير واحد بس</b> شغّال في المرة، والباقي مجمّد مش ممسوح — ولما يخلص تفتح اللي بعده.</p>
        <div class="btns" style="margin-top:12px">
          ${sys.frozenProjects.length
            ? `<button type="button" class="pri" data-act="planview" data-v="frozen">افتح مشروع من المجمّد (${fmtNum(sys.frozenProjects.length)})</button>`
            : `<button type="button" class="pri" data-act="fltform" data-kind="project" data-st="active">+ ابدأ أول مشروع بالفلتر</button>`}
          <button type="button" data-act="fltform" data-kind="project" data-st="frozen">+ اركن مشروع مجمّد</button>
        </div>
      </div>`;
  }

  // المشاريع الشغّالة كمان (لحد ٣ مع اللي فوق). ولو زادوا عن الحد (من بيانات قديمة) بيظهر تنبيه وزرار «جمّده»
  const overLimit = 1 + sys.extraActiveProjects.length > ACTIVE_PROJECT_LIMIT;
  const extraWarn = sys.extraActiveProjects.length
    ? `<div class="sec"><b>شغّال كمان</b></div>
      ${overLimit ? `<p class="hint" style="margin:0">عندك أكتر من ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع شغّالة. جمّد اللي مش وقته عشان التركيز.</p>` : ''}
      <div class="list">${sys.extraActiveProjects.map(({ project: ep, area: ea, ev: eev }) => extraProjRow(ep, ea, eev, overLimit)).join('')}</div>` : '';

  // ٢. مهام النهاردة (٣ مهام بالكتير من الشغّال)
  const overCap = sys.todayOpen.count > TODAY_TASK_LIMIT;
  const atCap = sys.todayOpen.count >= TODAY_TASK_LIMIT;
  const capCls = overCap ? 'ask' : atCap ? 'ok' : '';
  const tasksBody = sys.todayOpen.list.length
    ? `<div class="list">${sys.todayOpen.list.map((t) => taskRowHtml(t, s.today, projMap, false)).join('')}</div>`
    : `<div class="list"><p class="empty-s">${sys.todayDone.length ? 'خلّصت مهام النهاردة كلها ✓' : 'مفيش مهام للنهاردة — اختار لحد ٣ مهام من الشغّال بس.'}</p></div>`;

  const todayDoneBox = sys.todayDone.length
    ? `<details class="done-det"><summary>خلّصت النهاردة (${fmtNum(sys.todayDone.length)})</summary>
        <div class="list">${sys.todayDone.map((t) => taskRowHtml(t, s.today, projMap, false)).join('')}</div>
      </details>` : '';

  const tasksSection = `<div class="sec">
      <b>مهام النهاردة</b>
      <span class="${capCls}">${fmtNum(sys.todayOpen.count)} من ${fmtNum(TODAY_TASK_LIMIT)}${overCap ? '، فوق الحد' : atCap ? '، كفاية للنهاردة' : ''}</span>
    </div>
    ${tasksBody}
    <div class="now-tacts">
      <button type="button" class="gh full" data-act="fltform" data-kind="task" data-st="active">${ic(P.plus)} ${atCap ? 'ضيف أو بدّل مهمة للنهاردة (حد ٣)' : 'مهمة جديدة للنهاردة'}</button>
    </div>
    ${todayDoneBox}`;

  // ٣. أهداف بقياس (تتحدّث تلقائي من العادات/الوقت أو عدّاد يدوي — من غير ما تكسر قاعدة المشروع الواحد)
  const trackedSection = sys.trackedGoals.length
    ? `<div class="sec"><b>أهداف بقياس</b><span class="mut">${fmtNum(sys.trackedGoals.length)}، تتحدّث من يومك</span></div>
      <section class="panel tgoal-list" aria-label="أهداف بقياس">
        ${sys.trackedGoals.map(({ goal: g, area, ev }) => {
          const gid = esc(g.id);
          const isMan = g.m === 'manual';
          const canDone = ev.pct >= 100;
          return `<div class="grow">
            <span class="g-med sm${canDone ? ' ok' : ''}">${ico(area.icon)}</span>
            <button type="button" class="grow-m" data-act="fltedit" data-id="${gid}">
              <span class="grow-r1">
                <b>${esc(g.t)}</b>
                <span class="${ev.status}">${fmtNum(ev.pct)}٪</span>
              </span>
              <div class="pace-bar" aria-hidden="true"><div class="pace-fill${ev.status === 'attn' ? ' attn' : ''}" style="width:${ev.pct}%"></div></div>
              <span class="grow-r2">
                <span>${fmtNum(ev.cur)} / ${fmtNum(ev.target)} ${esc(ev.unit || '')}</span>
                <span>${esc(ev.sourceLabel)}</span>
              </span>
            </button>
            ${isMan ? `<button type="button" class="g-incsm" data-act="ginc" data-id="${gid}" aria-label="زوّد ١ على ${esc(g.t)}">+١</button>` : ''}
            ${canDone ? `<button type="button" class="g-incsm done" data-act="garchopen" data-id="${gid}" aria-label="أرشف الهدف المكتمل ${esc(g.t)}">${ic(P.check)}</button>` : ''}
          </div>`;
        }).join('')}
      </section>` : '';

  // ٤. العادات الصغيرة الشغّالة (تخدم المجال مباشرة)
  const areasWithHabits = sys.areas.filter((a) => a.activeHabits.length > 0);
  const totalActHabits = areasWithHabits.reduce((sum, a) => sum + a.activeHabits.length, 0);
  // العادات بتتسجل في «اليوم»، فهنا سطر واحد بيفتح التعديل. والأفكار جوه الخطة (بذرة مشروع أو مهمة)
  const nIdeas = (s.ideas || []).length;
  const moreSection = `<div class="sec"><b>العادات والأفكار</b></div>
    <section class="v-list plan-more" aria-label="العادات والأفكار">
      <button class="v-row x" type="button" data-act="planhab" aria-expanded="${!!ctx.habOpen}">
        <span class="v-n">العادات الصغيرة</span><span class="v-v">${totalActHabits ? fmtNum(totalActHabits) : 'صفر'} <small>شغّالة</small></span>
        <span class="v-ref">${ctx.habOpen ? 'دوس على عادة تعدّلها أو تجمّدها' : 'بتتسجل في «اليوم»، ودوس هنا تعدّلها'}</span>${ic(ctx.habOpen ? P.up : P.down2)}
      </button>
      <button class="v-row x" type="button" data-act="tab" data-tab="ideas">
        <span class="v-n">الأفكار</span><span class="v-v">${nIdeas ? fmtNum(nIdeas) : 'صفر'}</span>
        <span class="v-ref">اكتب فكرة، أو حوّل واحدة لمهمة أو مشروع</span>${ic(P.chev)}
      </button>
    </section>`;
  const habitsSection = !ctx.habOpen ? '' : `
    ${areasWithHabits.length ? `<section class="panel hab-overview">
      ${areasWithHabits.map(({ area, activeHabits: hs }) => `<div class="hab-ov-grp">
        <div class="hab-ov-h"><span class="apill on">${ico(area.icon)}<span>${esc(area.name)}</span></span></div>
        <div class="hab-ov-chips">${hs.map((h) => habitChipHtml(h)).join('')}</div>
      </div>`).join('')}
      <button type="button" class="lnk" data-act="fltform" data-kind="habit" data-st="active">${ic(P.plus)} عادة صغيرة جديدة${ic(P.chev)}</button>
    </section>` : `<div class="list"><p class="empty-s">مفيش عادات شغّالة دلوقتي. <button type="button" class="bk-link" data-act="fltform" data-kind="habit" data-st="active">+ ضيف عادة</button></p></div>`}`;

  const periodCard = periodHome(s, ctx);

  // الترتيب: تحذير كسر القاعدة ← المشروع ← تحدّي الفترة ← أهداف بقياس (العائد من يومك) ← المهام ← العادات
  return `${projSection}${extraWarn}${periodCard}${trackedSection}${tasksSection}${moreSection}${habitsSection}`;
}

/**
 * الفترة وتحدّيها: بيتها هنا بس («اليوم» بيقول عليها في آخر يوم، والإعدادات مافيهاش نسخة).
 * فترة شغالة بتحدّي: الكارت. من غير تحدّي أو من غير فترة: سطر بيفتح التفاصيل أو «ابدأ فترة».
 * وتحتها باب «الفترات اللي فاتت» لو فيه.
 */
function periodHome(s, ctx) {
  const p = ctx.curPeriod;
  const card = periodCardToday(p, ctx.periodEv, s);
  const pastN = (s.periods || []).filter((x) => x.id !== p?.id).length;
  const past = pastN ? `<button class="v-row x" type="button" data-act="ppast">
      <span class="v-n">الفترات اللي فاتت</span><span class="v-v">${fmtNum(pastN)}</span>
      <span class="v-ref">نتيجة كل تحدّي، ودرس كل فترة</span>${ic(P.chev)}
    </button>` : '';
  if (card) return `${card}${past ? `<section class="v-list plan-more" aria-label="الفترات اللي فاتت">${past}</section>` : ''}`;
  const now = p
    ? `<button class="v-row x" type="button" data-act="pdetail" data-id="${esc(p.id)}">
        <span class="v-n">${esc(p.name || 'الفترة دي')}</span><span class="v-v">من غير تحدّي</span>
        <span class="v-ref">حدّد تحدّي واحد تقيس عليه نجاحها</span>${ic(P.chev)}
      </button>`
    : `<button class="v-row x" type="button" data-act="pform">
        <span class="v-n">مفيش فترة شغالة</span><span class="v-v">ابدأ فترة</span>
        <span class="v-ref">أيام محددة وتحدّي واحد تقيس عليه نجاحها</span>${ic(P.chev)}
      </button>`;
  return `<div class="sec"><b>الفترة</b></div>
    <section class="v-list plan-more" aria-label="الفترة">${now}${past}</section>`;
}

/** chip عادة: لمسة واحدة بتفتح التعديل، و«جمّد» اتنقل جوه شاشة التعديل (كان زرار على كل عادة). */
function habitChipHtml(h) {
  const rem = h.rem ? `<small class="hchip-t">${fmtRemTime(h.rem)}</small>` : '';
  return `<span class="hchip"><button type="button" class="hchip-btn" data-act="hform" data-k="${esc(h.k)}" aria-label="عدّل أو جمّد عادة ${esc(h.n)}"><span>${esc(h.n)}</span>${rem}</button></span>`;
}

// ---------- شاشة ٢: «المجمّد» (مش ممسوح — بيتفتح لما حاجة تخلص) ----------
function renderFrozenView(s, ui, sys, rev) {
  const projMap = new Map((s.goals || []).map((g) => [String(g.id), g]));
  const ftype = ui.ftype || 'all';
  const farea = ui.farea || 'all';

  const doneTotal = sys.completedProjects.length + sys.completedGoals.length;
  // الفلاتر بتظهر بس لما المجمّد يكتر: مع ٣ حاجات كان فيه صفّين فلاتر أكبر من المحتوى نفسه
  const many = sys.frozenTotal >= FROZEN_FILTER_MIN;
  // الأنواع الفاضية مابتظهرش كفلتر (كان فيه «أهداف (٠)»)
  const typeTabs = [
    ['all', 'الكل', sys.frozenTotal],
    ['project', 'مشاريع', sys.frozenProjects.length],
    ['goal', 'أهداف', sys.frozenGoals.length],
    ['task', 'مهام', sys.frozenTasks.length],
    ['habit', 'عادات', sys.frozenHabits.length],
  ].filter(([k, , n]) => k === 'all' || n > 0).map(([k, l, n]) => [k, `${l} (${fmtNum(n)})`]);
  const curType = ftype === 'done' && doneTotal
    ? 'done'
    : many && typeTabs.some(([k]) => k === ftype) ? ftype : 'all';

  const revCount = sys.frozenProjects.length + sys.frozenGoals.length;
  const revBtn = revCount > 0
    ? `<div class="bk-bar"><button type="button" class="g-act${rev?.due ? ' attn' : ''}" data-act="grevstart">${ico('inbox')}<span>جلسة مراجعة (${fmtNum(revCount)})</span></button></div>`
    : '';
  const typeBar = many && typeTabs.length > 2
    ? `<div class="pfilt" role="group" aria-label="نوع المجمّد">
        ${typeTabs.map(([k, l]) => `<button type="button" class="pf" data-act="ftype" data-v="${k}" aria-pressed="${curType === k}">${l}</button>`).join('')}
      </div>` : '';
  const topBar = `${revBtn}${typeBar}`;
  // المكتمل مش مجمّد، فبقى لينك في الآخر بدل فلتر جنب الأنواع
  const doneLink = doneTotal
    ? `<button type="button" class="gh full" data-act="ftype" data-v="done">${ico('trophy')}<span>اللي خلصته (${fmtNum(doneTotal)})</span>${ic(P.chev)}</button>`
    : '';

  if (curType === 'done') {
    const projCards = sys.completedProjects.map(({ project: p, goal, area }) => `<article class="gcard done">
        ${chainCrumbs(area, goal)}
        <div class="gcard-h">
          <span class="g-med ok">${ico('trophy')}</span>
          <button type="button" class="g-main" data-act="gopen" data-id="${esc(p.id)}">
            <span class="g-title">${esc(p.t)}</span>
            ${p.outcome ? `<span class="g-src">${esc(p.outcome)}</span>` : ''}
          </button>
          <span class="g-pct done">خلص ✓</span>
        </div>
        ${p.note ? `<p class="g-ref"><b>الدرس المستفاد:</b> ${esc(p.note)}</p>` : ''}
      </article>`).join('');
    const goalCards = sys.completedGoals.map((g) => {
      const ev = sys.evals.get(g.id);
      return `<article class="gcard done">
        <div class="gcard-h">
          <span class="g-med ok">${ico('trophy')}</span>
          <button type="button" class="g-main" data-act="fltedit" data-id="${esc(g.id)}">
            <span class="g-title">${esc(g.t)}</span>
            <span class="g-src">${esc(ev?.pillar?.name || '')}${hasGoalTarget(g) ? `، ${fmtNum(g.target)} ${esc(ev?.unit || g.unit || '')}` : ''}</span>
          </button>
          <span class="g-pct done">تم ✓</span>
        </div>
        ${g.note ? `<p class="g-ref"><b>ملحوظة:</b> ${esc(g.note)}</p>` : ''}
      </article>`;
    }).join('');
    const doneHtml = `<div class="adet-top"><button type="button" class="adet-back" data-act="ftype" data-v="all">${ic(P.prev)}<span>المجمّد</span></button></div>
      <div class="sec"><b>اللي خلصته</b><span>${fmtNum(doneTotal)}</span></div>
      <div class="pillars">${projCards}${goalCards}</div>`;
    return doneHtml;
  }

  const fa = many ? farea : 'all';
  const areaBar = many && sys.areas.length > 1
    ? `<div class="pfilt sub-filt" role="group" aria-label="فلترة بالمجال">
        <button type="button" class="pf" data-act="farea" data-v="all" aria-pressed="${fa === 'all'}">كل المجالات</button>
        ${sys.areas.map((a) => `<button type="button" class="pf" data-act="farea" data-v="${esc(a.area.id)}" aria-pressed="${fa === a.area.id}">${esc(a.area.name)}</button>`).join('')}
      </div>` : '';

  const byArea = (areaId) => fa === 'all' || areaId === fa;
  const fProjs = (curType === 'all' || curType === 'project') ? sys.frozenProjects.filter((x) => byArea(x.area.id)) : [];
  const fGoals = (curType === 'all' || curType === 'goal') ? sys.frozenGoals.filter((x) => byArea(x.area.id)) : [];
  const fTasks = (curType === 'all' || curType === 'task')
    ? sys.frozenTasks.filter((t) => {
      if (fa === 'all') return true;
      const pr = t.goalId ? projMap.get(String(t.goalId)) : null;
      return pr?.p === fa || t.p === fa;
    }) : [];
  const fHabits = (curType === 'all' || curType === 'habit') ? sys.frozenHabits.filter((x) => byArea(x.area.id)) : [];

  let sections = '';
  if (fProjs.length) {
    sections += `<div class="sec"><b>مشاريع مجمّدة</b><span class="ask">${fmtNum(fProjs.length)}</span></div>
      <div class="pillars">${fProjs.map(({ project: p, goal, area }) => {
        const age = backlogAgeText(p.at, s.today, s.settings?.dayStart);
        return `<article class="gcard bkcard${p.pri ? ' pri' : ''}">
          ${chainCrumbs(area, goal)}
          <div class="gcard-h">
            <button type="button" class="g-main" data-act="fltedit" data-id="${esc(p.id)}">
              <span class="g-title">${p.pri ? '<span class="flag" aria-label="أولوية">⚑</span>' : ''}${esc(p.t)}</span>
              <span class="g-src">${p.outcome ? `النتيجة: ${esc(p.outcome)}` : (age ? `مجمّد ${esc(age)}` : 'مشروع مجمّد')}</span>
            </button>
          </div>
          ${p.why ? `<p class="bk-why">${esc(p.why)}</p>` : ''}
          <div class="g-foot">
            <button type="button" class="bk-link" data-act="fltedit" data-id="${esc(p.id)}">تعديل</button>
            <button type="button" class="g-act attn" data-act="gunfreeze" data-id="${esc(p.id)}">شغّله دلوقتي${ic(P.arrowUpLeft)}</button>
          </div>
        </article>`;
      }).join('')}</div>`;
  }

  if (fGoals.length) {
    sections += `<div class="sec"><b>أهداف مجمّدة (ليه؟)</b><span>${fmtNum(fGoals.length)}</span></div>
      <div class="pillars">${fGoals.map(({ goal: g, area }) => `<article class="gcard bkcard">
        <div class="gcard-h">
          <span class="g-med sm">${ico(area.icon)}</span>
          <button type="button" class="g-main" data-act="fltedit" data-id="${esc(g.id)}">
            <span class="g-title">${esc(g.t)}</span>
            <span class="g-src">${esc(area.name)}، هدف مجمّد</span>
          </button>
        </div>
        ${g.why ? `<p class="bk-why">ليه: ${esc(g.why)}</p>` : ''}
        <div class="g-foot">
          <button type="button" class="bk-link" data-act="fltform" data-kind="project" data-p="${esc(area.id)}" data-parent="${esc(g.id)}">+ مشروع للهدف ده</button>
          <button type="button" class="g-act" data-act="gunfreeze" data-id="${esc(g.id)}">فعّل الهدف</button>
        </div>
      </article>`).join('')}</div>`;
  }

  if (fTasks.length) {
    sections += `<div class="sec"><b>مهام مجمّدة / لبعدين</b><span>${fmtNum(fTasks.length)}</span></div>
      <div class="list">${fTasks.map((t) => taskRowHtml(t, s.today, projMap, true)).join('')}</div>`;
  }

  if (fHabits.length) {
    sections += `<div class="sec"><b>عادات مجمّدة (محفوظ تاريخها)</b><span>${fmtNum(fHabits.length)}</span></div>
      <div class="list">${fHabits.map(({ habit: h, area }) => `<div class="srow">
        <span class="g-med sm" style="margin-inline-end:8px">${ico(area.icon)}</span>
        <span class="m"><b>${esc(h.n)}</b><span>${esc(area.name)}، مجمّدة</span></span>
        <button type="button" class="g-act sm done" data-act="hunfreeze" data-k="${esc(h.k)}">رجّعها شغّالة</button>
      </div>`).join('')}</div>`;
  }

  if (!sections) {
    sections = `<div class="empty g-empty">
        <b>مفيش حاجة مجمّدة هنا</b>
        <p>أي مشروع أو هدف أو عادة مش وقتهم دلوقتي اركنهم هنا بدل ما تمسحهم أو تزحم يومك بيهم — ولما حاجة تخلص تفتحهم.</p>
      </div>`;
  }

  return `${topBar}${areaBar}${sections}${doneLink}`;
}

// ---------- شاشة ٣: «المجالات» (خريطة الحياة + شجرة كل مجال) ----------
/** عدد الحاجات في المجال (عشان الترتيب: اللي فيه المشروع الشغّال الأول، والفاضي في الآخر). */
function areaWeight(entry) {
  const projects = entry.goals.reduce((a, x) => a + x.projects.length, 0) + entry.standaloneProjects.length;
  return entry.activeHabits.length + entry.goals.length + projects;
}

function renderAreasMap(sys) {
  const sorted = [...sys.areas].sort((a, b) =>
    (b.hasActiveProject ? 1 : 0) - (a.hasActiveProject ? 1 : 0) || (areaWeight(b) > 0) - (areaWeight(a) > 0));
  const cards = sorted.map((entry) => {
    const { area, activeHabits, goals, standaloneProjects, hasActiveProject, activeProject } = entry;
    const aid = esc(area.id);
    const totalProjects = goals.reduce((a, x) => a + x.projects.length, 0) + standaloneProjects.length;
    // سطر واحد للأعداد بدل ٣ pills، والصفر مابيتكتبش
    const counts = [
      activeHabits.length ? countWord(activeHabits.length, 'عادة واحدة', 'عادتين', 'عادات', 'عادة') : '',
      goals.length ? countWord(goals.length, 'هدف واحد', 'هدفين', 'أهداف', 'هدف') : '',
      totalProjects ? countWord(totalProjects, 'مشروع واحد', 'مشروعين', 'مشاريع', 'مشروع') : '',
    ].filter(Boolean).join('، ') || 'لسه فاضي';
    return `<article class="gcard acard${hasActiveProject ? ' has-now' : ''}">
        <div class="gcard-h">
          <span class="g-med${hasActiveProject ? ' ok' : ''}">${ico(area.icon)}</span>
          <button type="button" class="g-main" data-act="planview" data-v="area:${aid}" aria-label="افتح مجال ${esc(area.name)}">
            <span class="g-title">${esc(area.name)}</span>
            ${area.note ? `<span class="g-src">${esc(area.note)}</span>` : ''}
          </button>
          <button type="button" class="ib" data-act="laform" data-id="${aid}" aria-label="عدّل مجال ${esc(area.name)}">${ic(P.edit)}</button>
        </div>
        ${hasActiveProject && activeProject
          ? `<div class="area-now-strip"><i class="f-dot" aria-hidden="true"></i><span>شغّال دلوقتي: <b>${esc(activeProject.project.t)}</b></span></div>`
          : ''}
        <button type="button" class="acard-foot acard-go" data-act="planview" data-v="area:${aid}">
          <span>${counts}</span>${ic(P.chev)}
        </button>
      </article>`;
  }).join('');

  return `<div class="sec"><b>خريطة مجالات حياتك</b><span>${fmtNum(sys.areas.length)} مجالات</span></div>
    <div class="pillars">${cards}</div>
    <button type="button" class="gh full" data-act="laform">${ic(P.plus)} أضف مجال جديد</button>`;
}

function renderAreaTree(entry, sys) {
  const { area, activeHabits, frozenHabits, goals, standaloneProjects, completedProjects } = entry;
  const aid = esc(area.id);

  const topBar = `<div class="adet-top">
      <button type="button" class="adet-back" data-act="planview" data-v="areas">${ic(P.prev)}<span>كل المجالات</span></button>
      <button type="button" class="adet-ed" data-act="laform" data-id="${aid}">${ic(P.edit)}<span>تعديل المجال</span></button>
    </div>`;

  const hero = `<section class="panel adet-hero">
      <div class="gcard-h">
        <span class="g-med">${ico(area.icon)}</span>
        <div class="g-main">
          <span class="g-title">${esc(area.name)}</span>
          <span class="g-src">${area.note ? esc(area.note) : 'عادات مباشرة + أهداف (ليه) ← مشاريع'}</span>
        </div>
      </div>
      <div class="adet-acts">
        <button type="button" class="g-act" data-act="fltform" data-p="${aid}" data-kind="habit">+ عادة للمجال</button>
        <button type="button" class="g-act attn" data-act="fltform" data-p="${aid}" data-kind="goal">+ هدف / مشروع</button>
      </div>
    </section>`;

  // ١. العادات (تخدم المجال مباشرة من غير هدف تحتها)
  const habBlock = `<div class="sec"><b>عادات المجال (مباشرة)</b><span>${fmtNum(activeHabits.length)} شغّالة</span></div>
    <section class="panel hab-overview">
      ${activeHabits.length ? `<div class="hab-ov-chips">${activeHabits.map((h) => habitChipHtml(h)).join('')}</div>`
        : '<p class="hint" style="margin:0">مفيش عادات شغّالة في المجال ده لسه.</p>'}
      ${frozenHabits.length ? `<div class="hab-frz-row"><span class="hint" style="margin:0">مجمّدة:</span>${frozenHabits.map((h) => `<button type="button" class="hchip muted" data-act="hunfreeze" data-k="${esc(h.k)}">${esc(h.n)} ↺</button>`).join('')}</div>` : ''}
    </section>`;

  // ٢. الأهداف (ليه) ← وتحت كل هدف مشاريعه
  const projRow = ({ project: p, ev, openTasks }) => {
    const isAct = itemStatus(p) === 'active';
    return `<div class="tree-proj${isAct ? ' is-now' : ''}">
        <button type="button" class="tree-proj-m" data-act="gopen" data-id="${esc(p.id)}">
          <span class="tree-proj-r1">
            <b>${esc(p.t)}</b>
            <span class="apill ${isAct ? 'done' : ''}">${isAct ? 'شغّال دلوقتي' : 'مجمّد'}</span>
          </span>
          ${p.outcome ? `<span class="g-src">النتيجة: ${esc(p.outcome)}</span>` : ''}
          ${trackedProjLine(p, ev) ? `<span class="g-src">${trackedProjLine(p, ev)}</span>` : ''}
          ${openTasks.length ? `<span class="g-src">${countWord(openTasks.length, 'مهمة مفتوحة', 'مهمتين مفتوحين', 'مهام مفتوحة', 'مهمة مفتوحة')}</span>` : (ev?.pct > 0 ? `<span class="g-src">تقدّم ${fmtNum(ev.pct)}٪</span>` : '')}
        </button>
        ${isAct
          ? `<button type="button" class="g-act sm" data-act="gfreeze" data-id="${esc(p.id)}">جمّده</button>`
          : `<button type="button" class="g-act sm attn" data-act="gunfreeze" data-id="${esc(p.id)}">شغّله</button>`}
      </div>`;
  };

  let goalsBlock = `<div class="sec"><b>الأهداف (ليه؟) ومشاريعها</b><span>${fmtNum(goals.length)}</span></div>`;
  if (goals.length) {
    goalsBlock += `<div class="pillars">${goals.map(({ goal: g, projects }) => {
      const isFrz = itemStatus(g) === 'frozen';
      const tracked = !isFrz && hasGoalTarget(g);
      const ev = tracked ? sys?.evals?.get(g.id) : null;
      const trackHtml = ev ? `<div class="tgoal-in">
          <div class="pace-wrap">
            <div class="pace-bar" aria-hidden="true"><div class="pace-fill${ev.status === 'attn' ? ' attn' : ''}" style="width:${ev.pct}%"></div></div>
            <div class="pace-meta">
              <span class="pace-val">${fmtNum(ev.cur)} <small>/ ${fmtNum(ev.target)} ${esc(ev.unit || '')}</small></span>
              <span class="pace-tag ${ev.status}">${fmtNum(ev.pct)}٪، ${esc(ev.sourceLabel)}</span>
            </div>
          </div>
          ${g.m === 'manual' ? `<button type="button" class="g-incsm" data-act="ginc" data-id="${esc(g.id)}" aria-label="زوّد ١ على ${esc(g.t)}">+١</button>` : ''}
          ${ev.pct >= 100 ? `<button type="button" class="g-incsm done" data-act="garchopen" data-id="${esc(g.id)}" aria-label="أرشف الهدف المكتمل">${ic(P.check)}</button>` : ''}
        </div>` : '';
      return `<article class="gcard tree-goal">
          <div class="gcard-h">
            <span class="g-med sm">${ico('compass')}</span>
            <button type="button" class="g-main" data-act="fltedit" data-id="${esc(g.id)}">
              <span class="g-title">${esc(g.t)}</span>
              <span class="g-src">${g.why ? `ليه: ${esc(g.why)}` : (isFrz ? 'هدف مجمّد' : 'هدف نشط')}</span>
            </button>
            <button type="button" class="g-act sm" data-act="${isFrz ? 'gunfreeze' : 'gfreeze'}" data-id="${esc(g.id)}">${isFrz ? 'فعّل' : 'جمّد'}</button>
          </div>
          ${trackHtml}
          ${projects.length ? `<div class="tree-children">${projects.map(projRow).join('')}</div>` : (!tracked ? '<p class="hint" style="margin:0">لسه مفيش مشروع مربوط بالهدف ده.</p>' : '')}
          <button type="button" class="lnk" data-act="fltform" data-kind="project" data-p="${aid}" data-parent="${esc(g.id)}">${ic(P.plus)} مشروع يحقق الهدف ده${ic(P.chev)}</button>
        </article>`;
    }).join('')}</div>`;
  } else {
    goalsBlock += `<div class="list"><p class="empty-s">مفيش أهداف في «${esc(area.name)}» لسه. ضيف هدف (ليه) واربط بيه مشروع يحققه.</p></div>`;
  }

  const standaloneBlock = standaloneProjects.length
    ? `<div class="sec"><b>مشاريع في المجال ده (بدون هدف مربوط)</b><span>${fmtNum(standaloneProjects.length)}</span></div>
      <div class="panel tree-children">${standaloneProjects.map(projRow).join('')}</div>` : '';

  const doneBlock = completedProjects.length
    ? `<div class="sec"><b>مشاريع خلصت هنا</b><span>${fmtNum(completedProjects.length)}</span></div>
      <div class="list">${completedProjects.map(({ project: p }) => `<button type="button" class="srow srow-b" data-act="gopen" data-id="${esc(p.id)}" style="width:100%;padding-inline:14px">
        <span class="g-med sm ok" style="margin-inline-end:8px">${ico('trophy')}</span>
        <span class="m"><b>${esc(p.t)}</b>${p.outcome ? `<span>${esc(p.outcome)}</span>` : ''}</span>
      </button>`).join('')}</div>` : '';

  // الأهداف (ليه) ومشاريعها الأول، وبعدها العادات: قسم العادات الفاضي كان بيزق الأهداف لتحت
  return `${topBar}${hero}${goalsBlock}${standaloneBlock}${habBlock}${doneBlock}`;
}

/** التبويبة الموحدة «الخطة»: دلوقتي · المجمّد · المجالات
 *  (كارت الأرقام الـ ٣ اتشال: كان بيكرر أزرار الأقسام وعناوينها — قرار ٥٩ في phase1). */
export function renderPlan(s, ui, sys, rev = null, ctx = {}) {
  const head = planSwitch(sys, ui);
  const ban = reviewBannerHtml(rev);
  const view = String(ui.planView || 'now');

  if (view.startsWith('area:')) {
    const aid = view.slice(5);
    const entry = sys.areas.find((x) => x.area.id === aid);
    if (entry) return `${head}${renderAreaTree(entry, sys)}`;
  }
  if (view === 'frozen') return `${head}${ban}${renderFrozenView(s, ui, sys, rev)}`;
  if (view === 'areas') return `${head}${ban}${renderAreasMap(sys)}`;
  // «مراجعة الأسبوع» اتشالت من هنا (٤ ديسمبر ٢٠٢٦): بقت تاب «اتجاهي»
  return `${head}${ban}${renderNowView(s, sys, { ...ctx, habOpen: !!ui.planHab })}`;
}

// ---------- شاشة الفلتر السريع (٣ أسئلة بس: المجال؟ · النوع؟ · الحالة؟) ----------
export function filterSheet(f, sys, s) {
  const editing = !!f.id;
  const areas = activeLifeAreas(s.settings);
  // في التعديل: الهدف والمشروع يتبدّلوا (CONTEXT.md). إلا هدف تحته مشاريع، عشان مشاريعه ماتفضلش من غير هدف
  const hasChildren = f.kind === 'goal' && (s.goals || []).some((x) => String(x.parentId || '') === String(f.id));
  const canSwitchKind = editing && (f.kind === 'goal' || f.kind === 'project') && !hasChildren;
  const title = editing
    ? (f.kind === 'goal' ? 'عدّل الهدف' : f.kind === 'habit' ? 'عدّل العادة' : 'عدّل المشروع')
    : 'حاجة جديدة';

  return {
    label: title,
    head: `<h2>${title}</h2>`,
    body: `<div class="flt-wrap">
        <div>
          <span class="lbl">١. المجال؟</span>
          <div class="picks" role="group" aria-label="المجال">
            ${areas.map((a) => `<button class="pk" type="button" data-act="fltp" data-v="${esc(a.id)}" data-keep aria-pressed="false">${esc(a.name)}</button>`).join('')}
          </div>
        </div>
        ${!editing ? `<div>
          <span class="lbl">٢. نوعها إيه؟</span>
          <div class="mode-grid2" role="group" aria-label="النوع">
            ${FILTER_KINDS.map(([k, l, icon]) => `<button class="mopt" type="button" data-act="fltkind" data-v="${k}" data-keep aria-pressed="false">${ico(icon)}<span>${l}</span></button>`).join('')}
          </div>
          <p class="hint" data-out="fltkdesc" style="margin-top:6px"></p>
        </div>` : ''}
        ${canSwitchKind ? `<div>
          <span class="lbl">النوع</span>
          <div class="seg2" role="group" aria-label="النوع">
            <button type="button" class="so" data-act="fltkind" data-v="goal" data-keep aria-pressed="false">هدف (ليه)</button>
            <button type="button" class="so" data-act="fltkind" data-v="project" data-keep aria-pressed="false">مشروع (ليه آخر)</button>
          </div>
          <p class="hint" data-out="fltkdesc" style="margin-top:6px"></p>
        </div>` : ''}
        <div class="blk" data-out="fltfields"></div>
        <div>
          <span class="lbl">${editing ? 'الحالة' : '٣. حالتها؟'}</span>
          <div class="seg2" role="group" aria-label="الحالة">
            <button type="button" class="so" data-act="fltst" data-v="active" data-keep aria-pressed="false" data-out="fltactlbl">شغّال دلوقتي</button>
            <button type="button" class="so" data-act="fltst" data-v="frozen" data-keep aria-pressed="false">مجمّد (مش ممسوح)</button>
          </div>
        </div>
        <div data-out="fltguard"></div>
      </div>
      ${editing ? delLink('gdel', f.kind === 'goal' ? 'امسح الهدف' : f.kind === 'habit' ? 'امسح العادة' : 'امسح المشروع', `data-id="${esc(f.id)}"`) : ''}`,
    foot: `<div data-out="fltfoot"></div>`,
  };
}

function habitTrackOptions(settings) {
  const hs = (settings?.habits || []).filter((h) => h.on !== false);
  return hs.map((h) => {
    if (h.numK && h.numU === 'دقيقة') {
      return { kind: 'sum', k: h.numK, div: 60, u: 'ساعة', label: `${h.n} (ساعات)` };
    }
    if (h.numK) {
      return { kind: 'sum', k: h.numK, div: 1, u: h.numU || '', label: `${h.n} (${h.numU || 'أرقام'})` };
    }
    return { kind: 'days', k: h.k, div: 1, u: 'يوم', label: `${h.n} (أيام)` };
  });
}

/** «الحد الأدنى كل يوم» في شاشة المشروع: الخطوة الجاية (الافتراضي)، أو حاجة أقل من خطوة تكتبها. */
function minFieldHtml(f) {
  const mode = f.minMode || (f.min ? 'custom' : 'step');
  return `<div>
      <span class="lbl">الحد الأدنى كل يوم<small class="lbl-h">أقل حاجة حتى في يوم وحش</small></span>
      <div class="picks" role="group" aria-label="الحد الأدنى كل يوم">
        <button class="pk" type="button" data-act="fltminm" data-v="step" data-keep aria-pressed="${mode === 'step'}">الخطوة الجاية</button>
        <button class="pk" type="button" data-act="fltminm" data-v="custom" data-keep aria-pressed="${mode === 'custom'}">أقل من خطوة</button>
      </div>
      ${mode === 'custom' ? `<input class="fld" data-role="fltmin" autocomplete="off" style="margin-top:8px" placeholder="مثلاً: ١٥ دقيقة، أو نص صفحة" aria-label="الحد الأدنى كل يوم" value="${esc(f.min || '')}">` : ''}
      <p class="hint" style="margin:6px 0 0">${mode === 'custom'
        ? '«خلصت» في «اليوم» بيسجّل اليوم بس، والخطوة تعلّمها في الخطة لما تخلص.'
        : '«خلصت» في «اليوم» بيعلّم الخطوة الجاية هنا في الخطة على طول.'}</p>
    </div>`;
}

export function updateFilterSheet(sh, f, sys, s, forceFields = false) {
  if (!sh || !f) return;
  for (const b of sh.querySelectorAll('[data-act="fltp"]')) b.setAttribute('aria-pressed', b.dataset.v === f.p);
  for (const b of sh.querySelectorAll('[data-act="fltkind"]')) b.setAttribute('aria-pressed', b.dataset.v === f.kind);
  for (const b of sh.querySelectorAll('[data-act="fltst"]')) {
    const on = b.dataset.v === f.st;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  const desc = sh.querySelector('[data-out="fltkdesc"]');
  if (desc) desc.textContent = FILTER_KINDS.find(([k]) => k === f.kind)?.[3] || '';
  const actLbl = sh.querySelector('[data-out="fltactlbl"]');
  if (actLbl) {
    actLbl.textContent = f.kind === 'task' ? 'للنهاردة (شغّال)' : f.kind === 'habit' ? 'شغّالة دلوقتي' : 'شغّال دلوقتي';
  }

  // الحقول المبسطة حسب النوع
  const fieldsBox = sh.querySelector('[data-out="fltfields"]');
  const activeEl = document.activeElement;
  const skipFields = !forceFields && activeEl && fieldsBox?.contains(activeEl) && activeEl.matches('input, textarea');
  if (fieldsBox && !skipFields) {
    let html = '';
    if (f.kind === 'habit') {
      html = `<label class="f"><span class="lbl">اسم العادة الصغيرة</span>
          <input class="fld" data-role="flttitle" autocomplete="off" placeholder="مثلاً: مراجعة القرآن، حفظ القرآن، إنجليزي، قراءة…" value="${esc(f.t)}">
        </label>
        <div class="g2">
          <label class="f"><span class="lbl">وحدة الرقم<small class="lbl-h">اختياري</small></span>
            <input class="fld" data-role="fltunit" autocomplete="off" placeholder="صفحة / دقيقة…" value="${esc(f.unit || '')}">
          </label>
          <label class="f"><span class="lbl">وقت وتنبيه يومي</span>
            <input class="fld" type="time" data-role="fltrem" value="${esc(f.rem || '')}">
          </label>
        </div>
        <p class="hint" style="margin:0">لو حدّدت وقت للعادة هيظهر جنبها في «اليوم» ويبعتلك إشعار لما تكون إشعارات الخلفية شغّالة.</p>`;
    } else if (f.kind === 'goal') {
      const tr = f.track || 'none';
      const trackModes = [
        ['none', 'اتجاه بس'],
        ['habit', 'تلقائي من عادة'],
        ['time', 'تلقائي من الوقت'],
        ['manual', 'عدّاد يدوي (+١)'],
      ];
      let trackHtml = '';
      if (tr === 'habit') {
        const opts = habitTrackOptions(s.settings);
        trackHtml = `<div><span class="lbl">يتحسب تلقائياً من أنهي عادة؟</span>
            <div class="picks">${opts.map((o) => {
              const on = f.src?.k === o.k && (f.src?.kind || 'days') === o.kind && (+(f.src?.div || 1) === o.div);
              return `<button class="pk" type="button" data-act="flthsrc" data-sk="${o.kind}" data-k="${esc(o.k)}" data-div="${o.div}" data-u="${esc(o.u)}" data-keep aria-pressed="${on}">${esc(o.label)}</button>`;
            }).join('')}</div>
          </div>
          <div class="g2">
            <label class="f"><span class="lbl">المستهدف<small class="lbl-h">الرقم</small></span>
              <input class="fld" data-role="flttarget" inputmode="decimal" autocomplete="off" placeholder="مثلاً ٣٠ أو ٢٠٠" value="${esc(f.target || '')}">
            </label>
            <label class="f"><span class="lbl">الوحدة</span>
              <input class="fld" data-role="fltunit" autocomplete="off" placeholder="ساعة / صفحة" value="${esc(f.unit || '')}">
            </label>
          </div>
          <label class="f"><span class="lbl">بداية الحساب من يوم</span>
            <input class="fld" type="date" data-role="fltfrom" value="${esc(f.from || s.today)}">
          </label>`;
      } else if (tr === 'time') {
        const cats = activeTimeCats(s.settings);
        trackHtml = `<div><span class="lbl">يتحسب من أنهي مجال في تاب «الوقت»؟</span>
            <div class="picks">${cats.map((c) => `<button class="pk" type="button" data-act="flttcat" data-v="${esc(c.id)}" data-keep aria-pressed="${f.src?.c === c.id}">${esc(c.name)}</button>`).join('')}</div>
          </div>
          <div class="g2">
            <label class="f"><span class="lbl">عدد الساعات المستهدف</span>
              <input class="fld" data-role="flttarget" inputmode="decimal" autocomplete="off" placeholder="مثلاً ٥٠" value="${esc(f.target || '')}">
            </label>
            <label class="f"><span class="lbl">من يوم</span>
              <input class="fld" type="date" data-role="fltfrom" value="${esc(f.from || s.today)}">
            </label>
          </div>`;
      } else if (tr === 'manual') {
        trackHtml = `<div class="g2">
            <label class="f"><span class="lbl">المستهدف<small class="lbl-h">مثلاً عدد الدروس</small></span>
              <input class="fld" data-role="flttarget" inputmode="decimal" autocomplete="off" placeholder="مثلاً ٢٠" value="${esc(f.target || '')}">
            </label>
            <label class="f"><span class="lbl">الوحدة</span>
              <input class="fld" data-role="fltunit" autocomplete="off" placeholder="درس / فصل / كتاب" value="${esc(f.unit || '')}">
            </label>
          </div>`;
      }
      html = `<label class="f"><span class="lbl">الهدف</span>
          <input class="fld" data-role="flttitle" autocomplete="off" placeholder="مثلاً: ٣٠ ساعة إنجليزي، أخلص كتاب X، أخلص كورس Y…" value="${esc(f.t)}">
        </label>
        <label class="f"><span class="lbl">ليه الهدف ده مهم ليك؟<small class="lbl-h">اختياري</small></span>
          <textarea class="fld" rows="2" data-role="fltwhy" placeholder="السبب الحقيقي اللي بيخلّيك عايز تحققه…">${esc(f.why || '')}</textarea>
        </label>
        <div class="blk">
          <span class="lbl">قياس التقدّم<small class="lbl-h">اختياري</small></span>
          <div class="picks" role="group" aria-label="طريقة قياس الهدف">
            ${trackModes.map(([k, l]) => `<button class="pk" type="button" data-act="flttrack" data-v="${k}" data-keep aria-pressed="${tr === k}">${l}</button>`).join('')}
          </div>
          ${trackHtml}
        </div>`;
    } else if (f.kind === 'project') {
      // الهدف نفسه مايبقاش أب لنفسه لما يتحوّل لمشروع
      const areaGoals = (s.goals || []).filter((g) => itemKind(g) === 'goal' && !g.done && g.p === f.p && String(g.id) !== String(f.id || ''));
      html = `<label class="f"><span class="lbl">اسم المشروع<small class="lbl-h">له نتيجة ونهاية</small></span>
          <input class="fld" data-role="flttitle" autocomplete="off" placeholder="مثلاً: إطلاق متجر الأسواف، تظبيط نومي ١٤ يوم…" value="${esc(f.t)}">
        </label>
        <div>
          <span class="lbl">بيحقق أنهي هدف؟</span>
          <div class="picks" role="group" aria-label="الهدف المربوط">
            <button class="pk" type="button" data-act="fltpar" data-v="" data-keep aria-pressed="${!f.parentId && !f.newGoal}">بدون هدف دلوقتي</button>
            ${areaGoals.map((g) => `<button class="pk" type="button" data-act="fltpar" data-v="${esc(g.id)}" data-keep aria-pressed="${String(f.parentId) === String(g.id)}">${esc(g.t)}</button>`).join('')}
            <button class="pk dash" type="button" data-act="fltpar" data-v="__new__" data-keep aria-pressed="${!!f.newGoal}">+ اكتب هدف جديد</button>
          </div>
          ${f.newGoal ? `<input class="fld" data-role="fltnewg" autocomplete="off" style="margin-top:8px" placeholder="اسم الهدف (ليه) اللي المشروع ده بيحققه…" value="${esc(f.newGoalTitle || '')}">` : ''}
        </div>
        <label class="f"><span class="lbl">النتيجة النهائية<small class="lbl-h">إمتى أقول خلص؟</small></span>
          <input class="fld" data-role="fltout" autocomplete="off" placeholder="مثلاً: أول ١٠ مبيعات، أو الموقع شغال أونلاين…" value="${esc(f.outcome || '')}">
        </label>
        ${minFieldHtml(f)}
        ${!f.id ? `<label class="f"><span class="lbl">أول خطوات المشروع<small class="lbl-h">كل خطوة في سطر — اختياري</small></span>
          <textarea class="fld" rows="2" data-role="fltsteps" placeholder="الخطوة الأولى&#10;الخطوة التانية">${esc(f.stepsText || '')}</textarea>
        </label>` : ''}
        <div class="topts">
          <button class="opt" type="button" data-act="fltpri" data-keep aria-pressed="${!!f.pri}">أولوية عالية ⚑</button>
        </div>`;
    } else {
      // مهمة
      const actP = sys.activeProject;
      const projLabel = actP ? `مربوطة بالمشروع الشغّال: «${actP.t}»` : 'مفيش مشروع شغّال — هتتحفظ كمهمة مباشرة';
      html = `<label class="f"><span class="lbl">المهمة<small class="lbl-h">خطوة مرة واحدة</small></span>
          <input class="fld" data-role="flttitle" autocomplete="off" placeholder="اكتب خطوة واضحة تتعمل مرة واحدة…" value="${esc(f.t)}">
        </label>
        <div class="topts">
          <button class="opt" type="button" data-act="fltpri" data-keep aria-pressed="${!!f.pri}">مهم ⚑</button>
          ${actP ? `<button class="opt" type="button" data-act="fltlinkp" data-keep aria-pressed="${!!f.linkActive}">${f.linkActive ? `✓ ${esc(actP.t)}` : 'اربطها بالمشروع الشغّال'}</button>` : `<span class="hint" style="margin:0">${esc(projLabel)}</span>`}
        </div>`;
    }
    setHtml(fieldsBox, html);
  }

  // حارس القواعد (٣ مشاريع شغّالة بالكتير + ٣ مهام بالكتير للنهاردة)
  const projVictim = f.kind === 'project' && f.st === 'active' ? projectToFreeze(s.goals, f.id) : null;
  const guardBox = sh.querySelector('[data-out="fltguard"]');
  if (guardBox) {
    let gHtml = '';
    if (projVictim) {
      gHtml = `<div class="guard-box">
          <b>قاعدة الـ ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع:</b>
          <p>عندك ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع شغّالة. لو حفظت ده شغّال، <b>«${esc(projVictim.t)}»</b> هيتجمّد (مش هيتمسح) وده ياخد مكانه. أو اختار «مجمّد» فوق.</p>
        </div>`;
    } else if (f.kind === 'task' && f.st === 'active' && sys.todayOpen.count >= TODAY_TASK_LIMIT) {
      gHtml = `<div class="guard-box">
          <b>قاعدة ٣ مهام للنهاردة (${fmtNum(sys.todayOpen.count)}/${fmtNum(TODAY_TASK_LIMIT)}):</b>
          <p>عشان النهاردة يفضل مركز، اختار «مجمّد» فوق أو اختار مهمة نجمّدها ونحط دي مكانها:</p>
          <div class="picks">
            ${sys.todayOpen.list.map((t) => `<button type="button" class="pk" data-act="fltswap" data-id="${esc(t.id)}" data-keep aria-pressed="${String(f.swapTaskId) === String(t.id)}">بدّل مكان: ${esc(t.t)}</button>`).join('')}
          </div>
        </div>`;
    }
    setHtml(guardBox, gHtml);
  }

  const foot = sh.querySelector('[data-out="fltfoot"]');
  if (foot) {
    let saveLbl = f.id ? 'احفظ' : (f.st === 'frozen' ? 'احفظها في المجمّد' : 'أضف للشغّال ✓');
    if (projVictim) {
      saveLbl = `جمّد «${esc(projVictim.t)}» وشغّل ده ✓`;
    } else if (f.kind === 'task' && f.st === 'active' && sys.todayOpen.count >= TODAY_TASK_LIMIT) {
      saveLbl = f.swapTaskId ? 'بدّل وأضف للنهاردة ✓' : 'احفظها في المجمّد لبعدين';
    }
    const footHtml = f.fromReview
      ? `<div class="foot2"><button class="b-sec" type="button" data-act="grevback">رجوع للمراجعة</button>
          <button class="b-pri" type="button" data-act="fltsave">${saveLbl}</button></div>`
      : `<button class="b-pri" type="button" data-act="fltsave">${saveLbl}</button>`;
    setHtml(foot, footHtml);
  }
}

// ---------- شاشات حارس القواعد (تبديل مشروع لما الشغّالين ٣ + حد الـ ٣ مهام + المشروع التالي بعد الإنجاز) ----------
export function projectSwapSheet(incoming, current) {
  return {
    label: `قاعدة الـ ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع`,
    head: `<h2>${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع شغّالة بالكتير</h2>`,
    body: `<div class="guard-box">
        <b>اللي هيتجمّد: «${esc(current.t)}»</b>
        <p>عشان التركيز، القاعدة إن يكون ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع بالكتير شغّالين. لو شغّلت <b>«${esc(incoming.t)}»</b>، «${esc(current.t)}» هيتجمّد (مش هيتمسح) وتقدر ترجعله في أي وقت.</p>
      </div>
      <div class="rev-decisions">
        <button type="button" class="b-pri" data-act="gswapdo" data-id="${esc(incoming.id)}">جمّد «${esc(current.t)}» وشغّل ده ✓</button>
        <button type="button" class="b-sec" type="button" data-close>سيب ده مجمّد دلوقتي</button>
      </div>`,
    foot: '',
  };
}

export function taskLimitSheet(pending, openTasks) {
  const label = pending.id ? 'نقل المهمة للنهاردة' : 'حد ٣ مهام للنهاردة';
  return {
    label,
    head: `<h2>عندك ${fmtNum(openTasks.length)} مهام للنهاردة</h2>`,
    body: `<div class="guard-box">
        <b>«${esc(pending.t)}»</b>
        <p>القاعدة ٣ مهام بالكتير للنهاردة عشان تنفّذهم فعلاً. تحب تجمّد دي لبعدين، ولا تجمّد واحدة من التلاتة وتحط دي مكانها؟</p>
      </div>
      <div class="blk">
        <span class="lbl">بدّل مكان مهمة من النهاردة<small class="lbl-h">هتتجمّد مش هتتمسح</small></span>
        <div class="list">${openTasks.map((t) => `<button type="button" class="srow srow-b" data-act="tswapdo" data-swap="${esc(t.id)}" style="width:100%;padding-inline:14px">
          <span class="m"><b>جمّد: ${esc(t.t)}</b><span>ودخّل «${esc(pending.t)}» مكانها للنهاردة</span></span>
        </button>`).join('')}</div>
      </div>`,
    foot: `<button type="button" class="b-pri" data-act="tswapfreeze">جمّد «${esc(pending.t)}» لبعدين</button>`,
  };
}

export function nextProjectSheet(finishedTitle, frozenProjects) {
  return {
    label: 'اختار المشروع الجاي',
    head: '<h2>عاش! المشروع خلص ✓</h2>',
    body: `<p class="note" style="margin:0">خلّصت <b>«${esc(finishedTitle)}»</b>. تحب تفتح مشروع جديد من المجمّد دلوقتي، ولا تاخد راحة؟</p>
      <div class="list">${frozenProjects.slice(0, 6).map(({ project: p, goal, area }) => `<button type="button" class="srow srow-b" data-act="gunfreeze" data-id="${esc(p.id)}" style="width:100%;padding-inline:14px">
        <span class="g-med sm" style="margin-inline-end:8px">${ico(area.icon)}</span>
        <span class="m"><b>${esc(p.t)}</b><span>${esc(area.name)}${goal ? ` ← ${esc(goal.t)}` : ''}</span></span>
      </button>`).join('')}</div>`,
    foot: '<button type="button" class="b-sec" type="button" data-close>هاخد راحة دلوقتي</button>',
  };
}

// ---------- شاشة تفاصيل المشروع ----------
export function goalDetailSheet(g) {
  return {
    label: g.t,
    head: `<h2>${esc(g.t)}</h2>`,
    body: `<div class="gdet" data-out="gdet" data-gid="${esc(g.id)}"></div>`,
    foot: `<div class="foot2"><button class="b-sec" type="button" data-act="fltedit" data-id="${esc(g.id)}">تعديل</button>
      <button class="b-pri" type="button" data-close>تمام</button></div>`,
  };
}

export function updateGoalDetail(sh, g, sys, s) {
  const box = sh?.querySelector('[data-out="gdet"]');
  if (!box || !g) return;
  const id = esc(g.id);
  const ev = sys.evals.get(g.id);
  const parentGoal = g.parentId ? (s.goals || []).find((x) => String(x.id) === String(g.parentId)) : null;
  const steps = Array.isArray(g.steps) ? g.steps : [];
  const linked = (s.tasks || []).filter((t) => String(t.goalId || '') === String(g.id));
  const isFrz = itemStatus(g) === 'frozen';

  const stepsBox = `<div class="blk">
      <div class="blk-h"><h3>خطوات المشروع</h3><span>${fmtNum(steps.filter((x) => x.done).length)}/${fmtNum(steps.length)}</span></div>
      ${steps.length ? `<div class="list">${steps.map((st) => `<div class="tk${st.done ? ' done' : ''}">
        <button class="tk-c" type="button" data-act="gstog" data-gid="${id}" data-sid="${esc(st.id)}" aria-pressed="${!!st.done}" aria-label="${esc(st.t)}"><i>${st.done ? ic(P.check) : ''}</i></button>
        <div class="tk-m"><span class="tk-t"><bdi>${esc(st.t)}</bdi></span></div>
        <button class="ib" type="button" data-act="gsdel" data-gid="${id}" data-sid="${esc(st.id)}" aria-label="امسح الخطوة">${ic(P.close)}</button>
      </div>`).join('')}</div>` : '<p class="hint">لسه مفيش خطوات — ضيف أول خطوة واضحة تحت.</p>'}
      ${!g.done ? `<form class="addrow" data-act="gstepadd" data-gid="${id}">
        <input class="fld" data-role="gstepin" placeholder="+ خطوة جديدة في المشروع…" aria-label="خطوة جديدة" autocomplete="off" enterkeyhint="done">
        <button class="addbtn" type="submit" aria-label="ضيف الخطوة">${ic(P.plus)}</button>
      </form>` : ''}
    </div>`;

  const linkedBox = `<div class="blk">
      <div class="blk-h"><h3>مهام المشروع</h3><span>${fmtNum(linked.length)}</span></div>
      ${linked.length ? `<div class="list">${linked.map((t) => `<div class="tk${t.done ? ' done' : ''}${t.pri && !t.done ? ' pri' : ''}">
        <button class="tk-c" type="button" data-act="tdone" data-id="${esc(t.id)}" aria-pressed="${!!t.done}" aria-label="${esc(t.t)}"><i>${t.done ? ic(P.check) : ''}</i></button>
        <div class="tk-m"><span class="tk-t"><bdi>${esc(t.t)}</bdi></span><span class="tk-tags"><span class="tcat">${t.due ? (t.due <= s.today ? 'النهاردة' : shortDate(t.due)) : 'مجمّدة'}</span></span></div>
      </div>`).join('')}</div>` : '<p class="hint">أي مهمة تضيفها هنا بتتربط بالمشروع (مع احترام حد ٣ مهام للنهاردة).</p>'}
      ${!g.done ? `<form class="addrow" data-act="gtaskadd" data-gid="${id}">
        <input class="fld" data-role="gtaskin" placeholder="+ مهمة للنهاردة في المشروع ده…" aria-label="مهمة جديدة" autocomplete="off" enterkeyhint="done">
        <button class="addbtn" type="submit" aria-label="ضيف المهمة">${ic(P.plus)}</button>
      </form>` : ''}
    </div>`;

  const acts = `<div class="g-detacts">
      ${!g.done && !isFrz ? `<button type="button" class="gh done" data-act="garchopen" data-id="${id}">خلّصت المشروع ✓</button>` : ''}
      ${!g.done && !isFrz ? `<button type="button" class="gh" data-act="gfreeze" data-id="${id}">جمّده مؤقتاً</button>` : ''}
      ${!g.done && isFrz ? `<button type="button" class="gh on" data-act="gunfreeze" data-id="${id}">شغّله دلوقتي</button>` : ''}
      ${g.done ? `<button type="button" class="gh" data-act="gunfreeze" data-id="${id}">افتحه تاني</button>` : ''}
      <button type="button" class="gh" data-act="gdel" data-id="${id}">امسح</button>
    </div>`;

  const html = `<div class="panel g-detsum">
      ${chainCrumbs(ev.pillar, parentGoal)}
      ${g.outcome ? `<p class="g-ref" style="margin:0"><b>النتيجة النهائية:</b> ${esc(g.outcome)}</p>` : ''}
      ${parentGoal?.why ? `<p class="g-ref" style="margin:0"><b>ليه الهدف ده:</b> ${esc(parentGoal.why)}</p>` : ''}
      ${projectProgressHtml(g, ev)}
    </div>
    ${g.done && g.note ? `<p class="g-ref"><b>الدرس المستفاد:</b> ${esc(g.note)}</p>` : ''}
    ${stepsBox}${linkedBox}${acts}`;
  setHtml(box, html);
}

// ---------- شاشة إنهاء المشروع أو الهدف وأرشفته ----------
export function goalArchiveSheet(g) {
  const isGoal = itemKind(g) === 'goal';
  const noun = isGoal ? 'الهدف' : 'المشروع';
  return {
    label: `إنهاء ${noun}`,
    head: `<h2>خلّصت ${noun} ✓</h2>`,
    body: `<p class="note" style="margin:0"><b>${esc(g.t)}</b></p>
      <label class="f"><span class="lbl">إيه اللي فرّق معاك في إنجاز ${noun}؟<small class="lbl-h">اختياري</small></span>
        <textarea class="fld" rows="3" data-focus data-role="gnote" placeholder="مثلاً: الالتزام اليومي الصغير فرّق جداً…">${esc(g.note || '')}</textarea>
      </label>`,
    foot: `<div class="foot2"><button class="b-sec" type="button" data-close>إلغاء</button>
      <button class="b-pri" type="button" data-act="garchsave" data-id="${esc(g.id)}">اتمّ ${noun} ✓</button></div>`,
  };
}

// ---------- فورم مجال حياة جديد / تعديل ----------
export function lifeAreaFormSheet(f, canDelete) {
  const editing = !!f.origId;
  return {
    label: editing ? 'تعديل المجال' : 'مجال جديد',
    head: `<h2>${editing ? 'تعديل المجال' : 'مجال جديد'}</h2>`,
    body: `<label class="f"><span class="lbl">اسم المجال</span>
        <input class="fld" data-role="laname" autocomplete="off" data-focus placeholder="مثلاً: شغل، ديني، صحة، علاقات، تعلم…" value="${esc(f.name || '')}">
      </label>
      <label class="f"><span class="lbl">سطر رؤية أو معيار للمجال<small class="lbl-h">اختياري</small></span>
        <input class="fld" data-role="lanote" autocomplete="off" placeholder="مثلاً: أحافظ على هدوئي ووقت حقيقي مع أهلي" value="${esc(f.note || '')}">
      </label>
      <div><span class="lbl">الأيقونة</span>
        <div class="picks">${LIFE_AREA_ICONS.map(([id, l]) => `<button class="bchip" type="button" data-act="laico" data-v="${id}" data-keep aria-pressed="${f.icon === id}"><span class="bic">${ico(id)}</span><span>${l}</span></button>`).join('')}</div>
      </div>
      ${editing && canDelete ? delLink('ladel', 'امسح المجال') : ''}`,
    foot: '<button class="b-pri" type="button" data-act="lasave">احفظ</button>',
  };
}

// ---------- جلسة مراجعة المجمّد (نهاية الفترة) ----------
export function goalReviewSheet(rv, sys, s) {
  const total = rv.ids.length;
  const pct = total ? Math.min(100, Math.round((rv.i / total) * 100)) : 100;

  if (rv.i >= total) {
    const hasCurPeriod = !!periodOf(s.periods, s.today);
    const parts = [];
    if (rv.stats.activated) parts.push(`شغّلت ${fmtNum(rv.stats.activated)}`);
    if (rv.stats.kept) parts.push(`سبت مجمّد ${fmtNum(rv.stats.kept)}`);
    if (rv.stats.dropped) parts.push(`استبعدت ${fmtNum(rv.stats.dropped)}`);
    return {
      label: 'ملخص المراجعة',
      head: '<h2>خلصت المراجعة ✓</h2>',
      body: `<div class="panel rev-done">
          <span class="g-med ok">${ico('check')}</span>
          <b>المسار واضح دلوقتي</b>
          <p>${parts.length ? esc(parts.join('، ')) : 'راجعت كل اللي في المجمّد.'}</p>
          <p class="hint">${sys.activeProject ? `المشروع الشغّال دلوقتي: <b>${esc(sys.activeProject.t)}</b>` : 'مفيش مشروع شغّال دلوقتي — اختار واحد لما تبقى جاهز.'}</p>
        </div>`,
      foot: !hasCurPeriod
        ? `<div class="foot2"><button class="b-sec" type="button" data-close>تمام</button>
            <button class="b-pri" type="button" data-act="pform">ابدأ الفترة الجاية</button></div>`
        : '<button class="b-pri" type="button" data-close>تمام</button>',
    };
  }

  const gid = rv.ids[rv.i];
  const g = (s.goals || []).find((x) => String(x.id) === String(gid));
  if (!g) {
    return {
      label: 'مراجعة المجمّد',
      head: '<h2>مراجعة المجمّد</h2>',
      body: '<p class="hint">العنصر ده اتنقل أو اتمسح.</p>',
      foot: '<button class="b-pri" type="button" data-act="grevkeep">اللي بعده</button>',
    };
  }
  const ev = sys.evals.get(g.id);
  const kind = itemKind(g);
  const parentGoal = g.parentId ? (s.goals || []).find((x) => String(x.id) === String(g.parentId)) : null;
  const age = backlogAgeText(g.at, s.today, s.settings?.dayStart);
  const revVictim = kind === 'project' ? projectToFreeze(s.goals, g.id) : null;

  return {
    label: 'مراجعة المجمّد',
    head: `<h2>مراجعة المجمّد <small class="rev-step">${fmtNum(rv.i + 1)} من ${fmtNum(total)}</small></h2>`,
    body: `<div class="pace-bar" aria-hidden="true"><div class="pace-fill" style="width:${pct}%"></div></div>
      <div class="panel rev-card">
        <div class="rev-meta">
          <span class="apill on">${ico(ev.pillar.icon)}<span>${esc(ev.pillar.name)}</span></span>
          <span class="apill">${kind === 'goal' ? 'هدف (ليه)' : 'مشروع'}</span>
          ${age ? `<span class="apill">${esc(age)}</span>` : ''}
          ${g.pri ? '<span class="apill attn">أولوية ⚑</span>' : ''}
        </div>
        ${parentGoal ? `<span class="g-src">تبع هدف: <b>${esc(parentGoal.t)}</b></span>` : ''}
        <h3 class="rev-title">${esc(g.t)}</h3>
        ${g.outcome ? `<p class="g-ref"><b>النتيجة:</b> ${esc(g.outcome)}</p>` : ''}
        ${g.why ? `<p class="g-ref"><b>ليه كنت عايز ده:</b> ${esc(g.why)}</p>` : ''}
        <p class="rev-ctx">${sys.activeProject
          ? `شغّال دلوقتي ${fmtNum(1 + sys.extraActiveProjects.length)} من ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع${revVictim ? `. لو شغّلت ده، «${esc(revVictim.t)}» هيتجمّد` : ''}`
          : `مفيش مشروع شغّال دلوقتي، والمساحة فاضية لـ ${fmtNum(ACTIVE_PROJECT_LIMIT)} مشاريع.`}</p>
      </div>
      <div class="rev-decisions">
        <button type="button" class="b-pri" data-act="grevact" data-id="${esc(g.id)}">${kind === 'goal' ? 'فعّل الهدف دلوقتي ←' : (sys.activeProject ? 'جمّد الحالي وشغّل ده ←' : 'شغّله كمشروعك الواحد ←')}</button>
        <div class="foot2">
          <button type="button" class="b-sec" data-act="grevkeep" data-id="${esc(g.id)}">سيبه مجمّد</button>
          <button type="button" class="gh rev-drop" data-act="grevdrop" data-id="${esc(g.id)}">مش مستاهل</button>
        </div>
      </div>`,
    foot: '',
  };
}
