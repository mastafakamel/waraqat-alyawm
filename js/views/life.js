import { fmtNum, fmtDays, fmtShort, shortDate, fmtRemTime, periodDay, durAr, inWhere } from '../logic.js';
import { dueDate, experimentLine } from '../direction.js';
import { esc, ic, ico, P } from '../ui.js';
import { segHtml, progressBar } from './direction.js';

const text = value => `<bdi>${esc(value)}</bdi>`;
const n = value => +value ? fmtNum(value) : 'صفر';

export function lifeIntroSheet(intro) {
  return {
    label: 'جملة عن نفسك', head: '<h2>جملة عن نفسك</h2>', draft: 'lifeintro',
    body: `<label class="f"><span class="lbl">إنت مين ورايح فين؟</span>
      <textarea class="fld" rows="4" maxlength="300" data-role="lifeintro" data-focus>${esc(intro)}</textarea></label>`,
    foot: '<button class="b-pri" type="button" data-act="lifeintrosave">احفظ</button>',
  };
}

const title = (label, sub = '') => `<div class="sec"><b>${label}</b>${sub ? `<span class="mut">${sub}</span>` : ''}</div>`;
const pace = (life, project) => life.projects.find(p => String(p.id) === String(project.id));
const count = p => p?.total ? `${n(p.cur)} من ${n(p.total)}` : 'مشروع شغّال';
function track(value, total, over = false) {
  const width = total ? Math.min(100, Math.max(0, value / total * 100)) : 0;
  return `<span class="life-track${over ? ' life-over' : ''}"><i style="width:${width}%"></i></span>`;
}

function timeline(period, ev, today, flagship) {
  const pd = periodDay(period, today);
  if (!pd) return `<button type="button" class="life-row life-period" data-act="pform">
    <span class="life-muted">لسه مفيش فترة شغّالة</span><span class="life-row life-fixed">ابدأ فترة ${ic(P.chev)}</span></button>`;
  return `<button type="button" class="life-col life-period" data-act="pdetail" data-id="${esc(period.id)}">
    <span class="life-row"><b>${text(period.name || 'الفترة الحالية')}</b>
      <small class="life-fixed">${pd.of === pd.n ? 'آخر يوم' : `فاضل ${fmtDays(pd.of - pd.n)}`}</small></span>
    ${track(pd.n, pd.of)}
    <span class="life-row life-dates"><small>${shortDate(period.from)}</small><small>${shortDate(period.to)}</small></span>
    ${ev && !flagship ? `<small class="cl1">التحدّي: ${text(ev.title)}</small>` : ''}
  </button>`;
}

function identity(s, { life, curPeriod, periodEv }, flagship) {
  const { lifeIntro } = s.settings;
  const { goal, areas } = life;
  const roles = areas.flatMap(x => x.area.roles || []).filter(Boolean);
  return `<section class="life-hero">
    <div class="life-row"><small>أنا مين</small>
      <button type="button" class="life-link" data-act="lifeintro">${lifeIntro ? 'عدّل' : 'اكتب جملتك'}</button></div>
    ${lifeIntro ? `<p class="life-lead">${text(lifeIntro)}</p>` : '<p class="life-muted">إيه اللي يهمّك وعايز تفتكره كل يوم؟</p>'}
    ${roles.length ? `<span class="life-roles">${roles.slice(0, 8).map(text).join('')}
      ${roles.length > 8 ? `<bdi class="life-muted" dir="ltr">+${fmtNum(roles.length - 8)}</bdi>` : ''}</span>` : ''}
    ${goal ? `<div class="life-goal"><button type="button" data-act="gopen" data-id="${esc(goal.id)}">
      ${ico('target')}<span class="life-col"><small>هدفي دلوقتي</small><b class="cl2">${text(goal.t)}</b>
        ${goal.why ? `<small class="cl1">${text(goal.why)}</small>` : ''}</span></button></div>` : ''}
    ${timeline(curPeriod, periodEv, s.today, flagship)}
  </section>`;
}

function projectBar(p, rows) {
  if (!p?.total) return '';
  const label = count(p);
  const segments = p.kind === 'steps' && segHtml(p, { rows, label });
  return segments || progressBar(p, label);
}

function mainProject(ch, { life, curPeriod }, today, flagship) {
  if (!ch) return `<div class="life-wrap"><span class="life-muted">لسه مفيش مشروع شغّال</span>
    <button type="button" class="life-link" data-act="gplan">اختار مشروع في الخطة</button></div>`;
  const { project } = ch;
  const p = pace(life, project);
  const left = p?.total ? Math.max(0, p.total - p.cur) : null;
  const forecast = left == null ? '' : left === 0 ? 'خلصت كل الخطوات' :
    `فاضل ${n(left)}، ${p.eta ? 'بالتقريب تخلص ' + dueDate(p.eta, today) : 'لسه مفيش توقّع'}`;
  return `<button type="button" class="life-col life-main" data-act="gopen" data-id="${esc(project.id)}">
    ${flagship ? `<small>تحدّي «${text(curPeriod.name || 'الفترة الحالية')}»</small>` : ''}
    <span class="life-row life-split"><b class="life-name cl2">${text(project.t)}</b>
      <span class="life-count"><b>${p?.total ? n(p.cur) : '—'}</b>
        <small>${p?.total ? `من ${n(p.total)}${p.kind === 'num' && p.unit ? ' ' + text(p.unit) : ''}` : 'لسه مفيش خطوات'}</small></span></span>
    ${projectBar(p, 0)}
    ${forecast || project.to ? `<small class="life-wrap"><span>${forecast}</span>
      ${project.to ? `<span>معادك ${dueDate(project.to, today)}</span>` : ''}</small>` : ''}
  </button>`;
}

function nextLine({ na, hour, minute }) {
  if (!na) return '';
  const project = na.kind === 'step' || na.kind === 'min';
  const note = project ? na.pname || na.what : na.what;
  const hours = hour == null || minute == null ? '' : `data-h="${hour}" data-half="${minute >= 30 ? 1 : 0}" `;
  const attrs = `${hours}data-v="${esc(note)}"`;
  const meta = [na.amt, na.at && fmtRemTime(na.at), na.where && inWhere(na.where)].filter(Boolean);
  return `<div class="life-col life-next">
    <small>الجاية دلوقتي</small><b class="life-name cl2">${text(na.what)}</b>
    ${meta.length ? `<small>${meta.map(text).join('، ')}</small>` : ''}
    <div class="life-actions">
      <button type="button" data-act="nastart" ${attrs}>ابدأ</button>
      <button type="button" data-act="na10" ${attrs}${project ? ` data-gid="${esc(na.gid || '')}"` : ''}>١٠ دقايق بس</button>
    </div></div>`;
}

function extraProject({ area, project, nextStep }, life, today) {
  const p = pace(life, project);
  const forecast = p?.eta ? 'توقّع ' + dueDate(p.eta, today) : p?.total ? 'فاضل ' + n(Math.max(0, p.total - p.cur)) : '';
  return `<button type="button" class="life-col life-extra" data-act="gopen" data-id="${esc(project.id)}">
    <span class="life-row">${ico(area?.icon)}<b class="cl2">${text(project.t)}</b>
      <span class="life-fixed">${count(p)}</span></span>
    ${projectBar(p, 1)}
    ${nextStep || forecast ? `<small class="life-row"><span class="cl1">${nextStep ? 'الجاية: ' + text(nextStep) : ''}</span>
      <span class="life-fixed">${forecast}</span></small>` : ''}
  </button>`;
}

function projects(sys, ctx, today, flagship) {
  const extra = sys.extraActiveProjects;
  const total = extra.length + Number(!!sys.activeChain);
  return `${title('شغّال على', total === 1 ? 'مشروع واحد' : total === 2 ? 'مشروعين' : n(total) + ' مشاريع')}
    <section class="life-grp">
      <div class="life-focus">${mainProject(sys.activeChain, ctx, today, flagship)}${nextLine(ctx)}</div>
      ${extra.map(ch => extraProject(ch, ctx.life, today)).join('')}
    </section>`;
}

function areaTile({ area, goals, activeProjects, habits, empty }, life) {
  const anchor = goals[0]?.goal.t || area.note;
  let footer = '';
  if (habits.length) {
    const done = habits.reduce((sum, h) => sum + h.done, 0);
    const of = habits.reduce((sum, h) => sum + h.of, 0);
    footer = `عادات ${n(done)} من ${n(of)}${track(done, of)}`;
  } else if (activeProjects.length) {
    footer = `<span class="life-project-dot">${count(pace(life, activeProjects[0].project))}</span>`;
  }
  return `<button type="button" class="life-tile" data-act="planview" data-v="area:${esc(area.id)}">
    <span class="life-row">${ico(area.icon)}<b>${text(area.name)}</b>${ic(P.chev)}</span>
    ${anchor ? `<span class="cl2">${text(anchor)}</span>` : empty ? '<small>لسه فاضي</small>' : ''}
    ${goals.length && area.note ? `<small class="cl1">حافظ على: ${text(area.note)}</small>` : ''}
    ${footer ? `<small class="life-col">${footer}</small>` : ''}
  </button>`;
}

function areaGrid(life) {
  const even = life.areas.length % 2 === 0;
  return `${title('مجالات حياتي', n(life.areas.length) + ' مجالات')}
    <div class="life-grid">
      ${life.areas.map(a => areaTile(a, life)).join('')}
      <button type="button" class="life-tile life-add${even ? ' life-wide' : ''}" data-act="laform">
        ${ic(P.plus)}${even ? 'أضف مجال جديد' : 'مجال جديد'}</button>
    </div>`;
}

function vital(label, value, sub) {
  return `<button type="button" data-act="lifehome" data-tab="dir">
    <small>${label}</small><b class="life-num">${value || '—'}</b><small>${value ? sub : 'لسه مفيش تسجيل'}</small></button>`;
}

function moneyLine(m, hidden) {
  const amount = v => (v ? fmtShort(v) : 'صفر') + ' ج';
  const eye = 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0' + (hidden ? 'M3 3L21 21' : '');
  return `<div class="life-money">
    <button type="button" class="life-col" data-act="lifehome" data-tab="money">
      <b>فلوسي الشهر ده</b>
      ${hidden ? '<span class="life-muted">الأرقام مخفية</span>' : `
        <span class="life-wrap"><b class="life-num">${amount(m.spent)}</b>
          <small>إجمالي المصروفات${m.fixed > 0 ? '، منها ثابت ' + amount(m.fixed) : ''}</small></span>
        ${m.cap > 0 ? `<small>المستهلك من سقف ${amount(m.cap)}: ${amount(m.spent - m.fixed)}</small>${track(m.spent - m.fixed, m.cap, m.spent - m.fixed > m.cap)}` : '<small>من غير سقف</small>'}
        <small>محوّش ${amount(m.saved)}، التزامات ٣ أيام: ${n(m.upcoming)}</small>`}
    </button>
    <button type="button" class="life-eye" data-act="lifehide" aria-label="${hidden ? 'اظهر الأرقام' : 'اخفي الأرقام'}">${ic(eye)}</button>
  </div>`;
}

function wakingTime(time) {
  const rows = time.rows.filter(r => r.id !== 'sleep');
  const total = rows.reduce((sum, r) => sum + r.hours, 0);
  const label = rows.map(r => `${r.name} ${n(r.hours)} س`).join('، ');
  return `<button type="button" class="life-col life-time" data-act="lifehome" data-tab="time">
    <span class="life-row"><b>وقتي وأنا صاحي</b>${ic(P.chev)}</span>
    ${total ? `<span class="tstack" role="img" aria-label="${esc(label)}">${rows.map(r =>
      `<i class="tc-${esc(r.color || r.id)}" style="width:${100 * r.hours / total}%"></i>`).join('')}</span>
      <small class="life-wrap">${rows.slice(0, 3).map(r => `<span class="life-leg"><i class="tc-${esc(r.color || r.id)}"></i>
        <span>${text(r.name)} ${n(r.hours)} س</span></span>`).join('')}</small>` : '<small>لسه مفيش وقت صاحي متسجّل</small>'}
  </button>`;
}

function balance({ sleep, prayersWeek, mood, wake, money, time }, hidden) {
  return `${title('توازن الأسبوع', 'آخر ٧ أيام')}
    <section class="life-grp">
      <div class="life-cells life-vitals">
        ${vital('النوم', sleep == null ? '' : durAr(sleep), 'في المتوسط')}
        ${vital('الصلاة', n(prayersWeek) + ' من ٣٥', 'فرض اتصلّى')}
        ${vital('المزاج', mood == null ? '' : n(mood) + ' من ٥', 'في المتوسط')}
        ${vital('الصحيان', wake.of ? n(wake.on) + ' من ' + n(wake.of) : '', 'في معادك')}
      </div>
      ${moneyLine(money, hidden)}
      ${wakingTime(time)}
    </section>`;
}

function archive(s, sys, { experiment, journalWeek, memoryCount }) {
  const done = sys.completedProjects;
  return `${title('في بالي واللي خلّصته')}
    <section class="life-grp">
      <button type="button" class="lr" data-act="lifehome" data-tab="dir">
        <span class="m"><b>تجربة الأسبوع</b><small>${experiment ? text(experiment.t) + '، ' + experimentLine(experiment) : 'لسه مفيش تجربة'}</small></span>
        ${ic(P.chev)}</button>
      <div class="life-cells">
        <button type="button" data-act="jarchive"><b>اللي في بالي</b><small>${n(journalWeek)} الأسبوع ده</small></button>
        <button type="button" data-act="jai" data-v="memory"><b>اللي فاكره عني</b>
          <small>${n(memoryCount)} ${memoryCount >= 3 && memoryCount <= 10 ? 'حاجات' : 'حاجة'}</small></button>
      </div>
      <div class="life-cells life-counters">
        <button type="button" data-act="planfrozen" data-v="done"><b class="life-num">${n(done.length)}</b><small>مشاريع خلصت</small>
          ${done.length ? `<small class="cl1">${text(done[0].project.t)}</small>` : ''}</button>
        <button type="button" data-act="planfrozen"><b class="life-num">${n(sys.frozenTotal)}</b><small>مجمّد</small></button>
        <button type="button" data-act="tab" data-tab="ideas"><b class="life-num">${n(s.ideas?.length)}</b><small>أفكار</small></button>
      </div>
    </section>`;
}

export function renderLife(s, ui, sys, ctx) {
  const { life, curPeriod } = ctx;
  if (!life) return '<p class="empty-s">بيحمّل الأيام…</p>';
  const flagship = sys.activeChain && curPeriod?.goal?.source === 'goal:' + sys.activeChain.project.id;
  return `<div class="life">
    ${identity(s, ctx, flagship)}
    ${projects(sys, ctx, s.today, flagship)}
    ${areaGrid(life)}
    ${balance(life, ui.lifeHideMoney)}
    ${archive(s, sys, life)}
  </div>`;
}
