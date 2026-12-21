import { fmtNum, fmtDays, fmtShort, shortDate, fmtRemTime, periodDay, durAr, inWhere } from '../logic.js';
import { dueDate, experimentLine } from '../direction.js';
import { esc, ic, ico, P } from '../ui.js';
import { segHtml, progressBar } from './direction.js';
import { journey } from './journey.js';
import { cardsOf } from '../journey.js';
import { PROFILE_SECTIONS } from '../profile.js';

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
    ${lifeIntro ? `<p class="life-lead">${text(lifeIntro)}</p>` : goal ?
      `<button type="button" class="life-goal-title" data-act="gopen" data-id="${esc(goal.id)}">${text(goal.t)}</button>` :
      '<p class="life-muted">إيه اللي يهمّك وعايز تفتكره كل يوم؟</p>'}
    ${roles.length ? `<span class="life-roles">${roles.slice(0, 8).map(text).join('')}
      ${roles.length > 8 ? `<bdi class="life-muted" dir="ltr">+${fmtNum(roles.length - 8)}</bdi>` : ''}</span>` : ''}
    ${timeline(curPeriod, periodEv, s.today, flagship)}
    <svg class="life-sky" viewBox="0 0 360 72" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="59" cy="40" r="31" fill="var(--amber-w)"/><circle cx="59" cy="40" r="23" fill="var(--amber)"/>
      <path d="M0 40L44 46L116 24L171 45L239 32L301 47L360 29V72H0" fill="var(--c-move)"/>
      <path d="M0 34Q42 39 117 57T271 51T360 47V72H0" fill="var(--c-deen)"/>
      <path d="M0 56Q90 35 186 60T360 54V72H0" fill="var(--c-health)"/>
      <path d="M0 51Q54 49 125 65T294 58L360 46V72H0" fill="var(--ink)" opacity=".55"/>
      <path d="M127 53Q195 59 187 72H148Q190 65 127 53" fill="var(--bg)"/>
      <path d="M87 11q6 0 8 4q2-5 8-5M109 17q4 0 6 3q1-4 6-4" stroke="var(--muted)" fill="none"/>
    </svg>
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
    <small>الجاية في «اليوم»${na.pname ? ' · ' + text(na.pname) : ''}</small><b class="life-name cl2">${text(na.what)}</b>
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
  return `<details class="life-projects"><summary>شغّال على ${!total ? 'إيه؟' : total === 1 ? 'مشروع واحد' : total === 2 ? 'مشروعين' : n(total) + ' مشاريع'}</summary>
    <section class="life-grp">
      <div class="life-focus">${mainProject(sys.activeChain, ctx, today, flagship)}</div>
      ${extra.map(ch => extraProject(ch, ctx.life, today)).join('')}
      ${nextLine(ctx)}
    </section></details>`;
}

function areaTile({ area, activeProjects, habits, empty, goals }, life, selected, style = '') {
  const done = habits.reduce((sum, h) => sum + h.done, 0);
  const of = habits.reduce((sum, h) => sum + h.of, 0);
  const project = activeProjects[0]?.project;
  const label = project ? count(pace(life, project)) : habits.length ? `عادات ${n(done)} من ${n(of)}` :
    goals[0]?.goal.t || area.note || (empty ? 'لسه فاضي' : '');
  return `<button type="button" class="life-tile" data-act="lifearea" data-v="area:${esc(area.id)}"
      aria-controls="life-path" aria-pressed="${selected}" style="${style}">
    ${ico(area.icon)}<b class="cl1">${text(area.name)}</b>
    <small class="cl1">${text(label)}${habits.length && !project ? track(done, of) : ''}</small>
  </button>`;
}

function areaGrid(life, selected) {
  const areas = life.areas;
  const even = areas.length % 2 === 0;
  const add = `<button type="button" class="life-tile life-add${even ? ' life-wide' : ''}" data-act="laform">
        ${ic(P.plus)}${even ? 'أضف مجال جديد' : 'مجال جديد'}</button>`;
  const orbit = areas.slice(0, 6);
  if (orbit.length < 6) orbit.push(null);
  // ست نقاط بالكتير حوالين المركز، وباقي المجالات متاحة تحت الخريطة.
  const positions = orbit.map((_, i) => {
    const a = i * Math.PI * 2 / orbit.length;
    return [50 + 41 * Math.sin(a), 50 - 38 * Math.cos(a)];
  });
  return `${title('خريطة حياتي', 'اختار مجال وشوف طريقك فيه')}
    <div class="life-map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <ellipse cx="50" cy="50" rx="41" ry="38"/>
        ${positions.map(([x,y]) => `<line x1="50" y1="50" x2="${x}" y2="${y}"/>`).join('')}
      </svg>
      <div class="life-self">أنا</div>
      ${orbit.map((a,i) => {
        const [x,y] = positions[i];
        const style = `left:${Math.max(16, Math.min(84,x))}%;top:${y}%`;
        return a ? areaTile(a, life, a === selected, style) : `<div class="life-plus" style="${style}">${add}</div>`;
      }).join('')}
    </div>
    ${areas.length >= 6 ? `<div class="life-grid">${areas.slice(6).map(a => areaTile(a, life, a === selected)).join('')}${add}</div>` : ''}`;
}

function pathView({ area, goals, activeProjects, habits, weekSteps: recent }, life, today) {
  const a = esc(area.id);
  const ch = activeProjects[0];
  const goal = ch?.goal || goals[0]?.goal;
  const month = area.month === today.slice(0, 7) && area.monthGoal;
  const reviewed = activeProjects.reduce((sum, c) =>
    sum + cardsOf(c.project).filter(card => life.keys.includes(card.doneOn)).length, 0);
  const next = ch?.project.min || ch?.nextStep;
  const p = ch && pace(life, ch.project);
  return `<section class="life-path life-col" id="life-path">
    <div class="life-row"><b class="jr-label">${ico(area.icon)} ${text(area.name)} · طموحاتي</b>
      <button type="button" class="life-link" data-act="planview" data-v="area:${a}">تفاصيل المجال ${ic(P.chev)}</button></div>
    ${goal ? `<button type="button" class="life-col" data-act="fltedit" data-id="${esc(goal.id)}">
      <b class="jr-title">${text(goal.t)}</b><span>${goal.why ? text(goal.why) : 'اكتب ليه الهدف ده مهم ليك'}</span></button>`
      : `<button type="button" class="life-row" data-act="fltform" data-kind="goal" data-p="${a}">إيه اللي بتحلم توصله في المجال ده؟ ${ic(P.plus)}</button>`}
    ${area.note ? `<span>بحافظ على ${text(area.note)}</span>` : ''}
    ${goals.filter(g => g.goal !== goal && g.goal.id !== goal?.id).map(({ goal: g }) =>
      `<button type="button" class="life-link" data-act="fltedit" data-id="${esc(g.id)}">${text(g.t)}</button>`).join('')}
    <b class="life-name">طريقي</b><div class="life-route">
      <button type="button" data-act="laform" data-id="${a}"><small>هدف الشهر ${ic(P.edit)}</small>
        <b>${month ? text(month) : 'حدّد نتيجة نفسك توصل لها الشهر ده'}</b></button>
      <div><small>إنجاز آخر ٧ أيام</small>
        ${recent.length ? `<b>${recent.length === 1 ? 'خلّصت خطوة' : recent.length === 2 ? 'خلّصت خطوتين' : 'خطوات خلّصتها ' + n(recent.length)}</b><span>${text(recent[0].t)}</span>` :
          reviewed || habits.some(h => h.done) ? '' : '<span>لسه مفيش خطوات متسجّلة</span>'}
        ${reviewed ? `<span>كلمات راجعتها · ${n(reviewed)}</span>` : ''}
        ${habits.filter(h => h.done).map(h => `<span>${text(h.name)} · ${n(h.done)} من ${n(h.of)} من السبت</span>`).join('')}
      </div>
      ${ch ? `<button type="button" data-act="gopen" data-id="${esc(ch.project.id)}">
        <small>خطوة النهارده · ${text(ch.project.t)}</small><b>${next ? text(next) : 'راجع المشروع وحدّد خطوتك'}</b>
        ${p?.total ? track(p.cur, p.total) : ''}</button>`
        : `<button type="button" data-act="fltform" data-kind="project" data-p="${a}" data-parent="${esc(goal?.id)}">
        <small>خطوة النهارده</small><b>ابدأ مشروع في المجال ده ${ic(P.plus)}</b></button>`}
    </div>
    ${ch ? `<button type="button" class="life-link" data-act="jrselect" data-v="${esc(ch.project.id)}">افتح التحدّي في رحلتي ${ic(P.chev)}</button>` : ''}
  </section>`;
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

function comparison({ priorTime, time, keys, previousKeys }) {
  if (!priorTime.total || !time.total) return '';
  const rows = [...new Map([...time.rows, ...priorTime.rows].map(r => [r.id, r])).values()]
    .filter(r => r.id !== 'sleep')
    .map(r => ({ ...r, now: time.rows.find(t => t.id === r.id)?.hours || 0,
      before: priorTime.rows.find(t => t.id === r.id)?.hours || 0 }))
    .sort((a,b) => b.now + b.before - a.now - a.before);
  if (!rows.length) return '';
  const max = Math.max(...rows.map(r => Math.max(r.now, r.before)));
  const period = arr => shortDate(arr[0]) + ' – ' + shortDate(arr[6]);
  return `<div class="life-compare life-col">
    <span class="life-row"><b>وقتي بين أسبوعين</b><small>بالساعات</small></span>
    <div class="life-key"><span>${period(previousKeys)} · ${n(priorTime.total)} س</span>
      <span>${period(keys)} · ${n(time.total)} س</span></div>
    ${rows.map(r => `<div class="life-compare-row"><span>${text(r.name)}</span>
      <span aria-hidden="true"><i style="width:${r.before * 100 / max}%"></i><i style="width:${r.now * 100 / max}%"></i></span>
      <b class="life-pair"><span>${fmtNum(r.before)}</span><span>${fmtNum(r.now)}</span></b></div>`).join('')}
    ${time.total < 168 || priorTime.total < 168 ? '<small>المقارنة للساعات اللي سجّلتها بس، وفيه وقت لسه فاضي.</small>' : ''}
  </div>`;
}

export function dreamSheet(idea) {
  return { label: 'حلمي', head: '<h2>حلمي</h2>', draft: 'dream:' + (idea?.id || 'new'),
    body: `<label class="f"><span class="lbl">نفسي في يوم…</span>
      <textarea class="fld" rows="3" data-role="dreamtitle" data-focus>${esc(idea?.t)}</textarea></label>
      <label class="f"><span class="lbl">إيه اللي هيتغيّر في حياتي لو وصلت؟</span>
      <textarea class="fld" rows="3" data-role="dreamwhy">${esc(idea?.dreamWhy)}</textarea></label>
      <p class="note">هيظهر كمان في «الأفكار» تحت تصنيف «أحلامي».</p>`,
    foot: `<button type="button" class="b-pri" data-act="dreamsave" data-id="${esc(idea?.id)}">احفظ حلمي</button>` };
}

function stories(s, life) {
  const dreams = (s.ideas || []).filter(i => i.c === 'أحلامي').sort((a,b) => b.at - a.at);
  const moments = life.highlights;
  const moment = m => `<button type="button" class="life-col life-quote" ${m.id
    ? `data-act="jedit" data-id="${esc(m.id)}"` : `data-act="lifemoment" data-key="${esc(m.day)}"`}>
    <small>${shortDate(m.day)} · ${m.id ? 'اللي في بالي' : 'أهم حاجة حصلت'}</small><span class="cl2">${text(m.title)}</span></button>`;
  return `${title('يومياتي', 'لحظات عايز أفتكرها')}
    <section class="life-stories">
      ${moments.length ? moment(moments[0]) : '<p>إيه اللي حصل النهارده ونفسك تفتكره بعد سنة؟</p>'}
      ${moments.length > 1 ? `<details><summary>ذكريات أقدم</summary>${moments.slice(1).map(moment).join('')}</details>` : ''}
      <button type="button" class="life-link" data-act="jnew">${ic(P.plus)} اكتب لحظة</button>
    </section>
    ${title('أحلامي', 'حتى لو لسه مفيش خطة')}
    <section class="life-stories">
      ${dreams.map(i => `<details><summary>${text(i.t)}</summary>
        <p>${text(i.dreamWhy || 'إيه اللي هيتغيّر لو وصلت؟')}</p>
        <div class="life-wrap"><button type="button" class="life-link" data-act="dreamplan" data-id="${esc(i.id)}">حوّله لهدف</button>
        <button type="button" class="life-link" data-act="dreamedit" data-id="${esc(i.id)}">عدّل</button>
        <button type="button" class="life-link" data-act="idel" data-id="${esc(i.id)}">امسح</button></div></details>`).join('')}
      ${!dreams.length ? '<p>لو الوقت متاح، إيه أول حاجة نفسك تجرّبها؟</p>' : ''}
      <button type="button" class="life-link" data-act="dreamedit">${ic(P.plus)} ضيف حلم</button>
    </section>`;
}

function balance(life, hidden) {
  const { sleep, prayersWeek, mood, wake, money, time } = life;
  return `${title('توازني', 'آخر ٧ أيام')}
    <section class="life-grp">
      ${comparison(life)}
      <div class="life-cells life-vitals">
        ${vital('النوم', sleep == null ? '' : durAr(sleep), 'في المتوسط')}
        ${vital('الصلاة', n(prayersWeek) + ' من ٣٥', 'فرض اتصلّى')}
        ${vital('المزاج', mood == null ? '' : n(mood) + ' من ٥', 'في المتوسط')}
        ${vital('الصحيان', wake.of ? n(wake.on) + ' من ' + n(wake.of) : '', 'في معادك')}
      </div>
      ${life.energy != null ? `<div class="life-row life-energy"><span>متوسط طاقتي في الأيام المسجّلة</span><b>${n(life.energy)} من ٥</b></div>` : ''}
      ${moneyLine(money, hidden)}
      ${wakingTime(time)}
    </section>`;
}

function archive(s, sys, { experiment, journalWeek, memoryCount, profileFilled = 0 }) {
  const done = sys.completedProjects;
  return `${title('في بالي واللي خلّصته')}
    <section class="life-grp">
      <button type="button" class="lr" data-act="lifehome" data-tab="dir">
        <span class="m"><b>تجربة الأسبوع</b><small>${experiment ? text(experiment.t) + '، ' + experimentLine(experiment) : 'لسه مفيش تجربة'}</small></span>
        ${ic(P.chev)}</button>
      <div class="life-cells">
        <button type="button" data-act="jarchive"><b>اللي في بالي</b><small>${n(journalWeek)} الأسبوع ده</small></button>
        <button type="button" data-act="jai" data-v="profile"><b>ملفي</b>
          <small>${profileFilled ? `${n(profileFilled)} من ${n(PROFILE_SECTIONS.length)} أقسام` : 'اكتب عن نفسك'}</small>
          ${memoryCount ? `<small>فاكر عني ${n(memoryCount)} ${memoryCount >= 3 && memoryCount <= 10 ? 'حاجات' : 'حاجة'}</small>` : ''}</button>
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
  const selected = life.areas.find(a => a.area.id === ui.lifeArea)
    || life.areas.find(a => a.area.id === sys.activeChain?.area.id) || life.areas[0];
  return `<div class="life">
    ${identity(s, ctx, flagship)}
    ${journey(sys, ui)}
    ${areaGrid(life, selected)}
    ${pathView(selected, life, s.today)}
    ${projects(sys, ctx, s.today, flagship)}
    ${balance(life, ui.lifeHideMoney)}
    ${stories(s, life)}
    ${archive(s, sys, life)}
  </div>`;
}
