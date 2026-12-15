import { fmtNum, fmtDays, fmtRemTime, periodDay, durAr, inWhere } from '../logic.js';
import { dueDate, experimentLine } from '../direction.js';
import { esc, ic, ico, P } from '../ui.js';
import { segHtml } from './direction.js';

const text = value => `<bdi>${esc(value)}</bdi>`;
const n = value => +value ? fmtNum(value) : 'صفر';
const title = label => `<div class="sec"><b>${label}</b></div>`;
const goalLine = goal => `<span><b>${text(goal.t)}</b>${goal.why ? ` · ${text(goal.why)}` : ''}</span>`;

export function lifeIntroSheet(intro) {
  return {
    label: 'جملة عن نفسك', head: '<h2>جملة عن نفسك</h2>', draft: 'lifeintro',
    body: `<label class="f"><span class="lbl">إنت مين ورايح فين؟</span>
      <textarea class="fld" rows="4" maxlength="300" data-role="lifeintro" data-focus>${esc(intro)}</textarea></label>`,
    foot: '<button class="b-pri" type="button" data-act="lifeintrosave">احفظ</button>',
  };
}

function projectLine(ch, life, today, main = false) {
  const p = life.projects.find(x => String(x.id) === String(ch.project.id));
  const progress = p?.total ? `خلّصت ${n(p.cur)} من ${n(p.total)}${p.kind === 'num' ? ' ' + text(p.unit) : ''}` : 'لسه مفيش عدد محدد';
  if (!main) return `<span class="life-other"><b>${text(ch.project.t)}</b> · ${progress}
    ${ch.nextStep ? ` · الجاية ${text(ch.nextStep)}` : ''}</span>`;
  const left = p?.total ? Math.max(0, p.total - p.cur) : null;
  return `<b class="life-lead">${text(ch.project.t)}</b>
    <span>${progress}${left != null ? ` · فاضل ${n(left)}` : ''}</span>
    ${p?.kind === 'steps' ? segHtml(p, { label: progress }) : ''}
    ${left > 0 ? `<span class="life-sub">${p.eta ? `بالمعدل ده هتخلص ${esc(dueDate(p.eta, today))}` : 'لسه مفيش توقّع للانتهاء'}</span>` : ''}
    ${ch.project.to ? `<span>معادك ${esc(dueDate(ch.project.to, today))}</span>` : ''}`;
}

function nextLine(na) {
  if (!na) return '';
  const note = na.kind === 'step' || na.kind === 'min' ? na.pname || na.what : na.what;
  return `<div class="life-next"><span>الجاية · <b>${text(na.what)}</b>
    ${na.amt ? text(na.amt) : ''} ${na.at ? esc(fmtRemTime(na.at)) : ''} ${na.where ? text(inWhere(na.where)) : ''}</span>
    <button class="g-act" type="button" data-act="nastart" data-v="${esc(note)}">ابدأ</button></div>`;
}

function periodLine(period, ev, today) {
  const pd = periodDay(period, today);
  if (!pd) return 'لسه مفيش فترة شغّالة';
  return `<b>${text(period.name || 'الفترة الحالية')}</b>
    <span>يوم ${n(pd.n)} من ${n(pd.of)} · ${pd.of === pd.n ? 'آخر يوم' : `فاضل ${fmtDays(pd.of - pd.n)}`}</span>
    ${ev ? `<span>التحدّي · ${text(ev.title)}</span>` : ''}`;
}

function areaCard({ area, goals, activeProjects, habits, empty }) {
  return `<button type="button" class="panel life-card" data-act="planview" data-v="area:${esc(area.id)}">
    <span class="life-heading">${ico(area.icon)}<b>${text(area.name)}</b>${ic(P.chev)}</span>
    ${area.roles?.length ? `<span class="life-roles">${area.roles.map(text).join('')}</span>` : ''}
    ${area.note ? `<span>اللي مهم تحافظ عليه · ${text(area.note)}</span>` : ''}
    ${goals.map(({ goal }) => goalLine(goal)).join('')}
    ${activeProjects.map(ch => `<span>شغّال على ${text(ch.project.t)}</span>`).join('')}
    ${habits.length ? '<span class="life-sub">عادات الأسبوع ده</span>' : ''}
    ${habits.map(h => `<span class="life-habit">${text(h.name)}<small>${n(h.done)} من ${n(h.of)}</small></span>`).join('')}
    ${empty ? '<span class="life-sub">لسه فاضي</span>' : ''}
  </button>`;
}

function home(tab, label, sub, extra = '') {
  return `<button type="button" class="lr" data-act="lifehome" data-tab="${tab}">
    <span class="m"><span class="t">${label}</span><span class="s">${sub}</span>${extra}</span>
    <span class="chev">${ic(P.chev)}</span></button>`;
}

function moneyLine(m, hidden) {
  const summary = hidden ? 'الأرقام مخفية' : [
    `صرفت ${n(m.spent)} ج الشهر ده`, m.fixed ? `منهم ${n(m.fixed)} ج ثابت برّه السقف` : '',
    m.cap ? `السقف ${n(m.cap)} ج` : 'من غير سقف', `التزامات لحد ٣ أيام قدّام ${n(m.upcoming)}`, `محوّش ${n(m.saved)} ج`,
  ].filter(Boolean).join(' · ');
  const eye = 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0' + (hidden ? 'M3 3L21 21' : '');
  return `<div class="life-pair">${home('money', 'فلوسي', summary)}
    <button type="button" class="life-eye" data-act="lifehide" aria-label="${hidden ? 'اظهر الأرقام' : 'اخفي الأرقام'}">${ic(eye)}</button></div>`;
}

function summaries(s, sys, life, hidden) {
  const { sleep, wake, mood, time, experiment, money } = life;
  const rest = [
    sleep == null ? '' : `متوسط النوم ${durAr(sleep)}`,
    wake.of ? `الصحيان ${n(wake.on)} من ${n(wake.of)} في معادك` : '',
    mood == null ? '' : `متوسط المزاج ${n(mood)} من ٥`,
  ].filter(Boolean).join(' · ') || 'لسه مفيش تسجيل آخر ٧ أيام';
  const top = time.rows[0];
  const labels = time.rows.map(r => `${r.name} ${n(r.hours)} س`).join('، ');
  const bar = time.total ? `<span class="tstack" role="img" aria-label="${esc(labels)}">${time.rows.map(r =>
    `<i class="tc-${esc(r.color || r.id)}" style="width:${100 * r.hours / time.total}%"></i>`).join('')}</span>` : '';
  const done = sys.completedProjects;
  return `<section class="v-list life-summary">
    ${home('day', 'اللي لازم أحافظ عليه', `مهام مفتوحة ${n(sys.todayOpen.count)} · صلوات ${n(life.prayers)} من ٥`)}
    <div class="j-rest">${home('dir', 'نفسي وراحتي', rest)}
      <button class="life-link" type="button" data-act="jarchive">اللي في بالي · ${n(life.journalWeek)} الأسبوع ده</button>
      <button class="life-link" type="button" data-act="jai" data-v="memory">اللي فاكره عني: ${n(life.memoryCount)} ${life.memoryCount >= 3 && life.memoryCount <= 10 ? 'حاجات' : 'حاجة'}</button></div>
    ${moneyLine(money, hidden)}
    ${home('time', 'وقتي بيروح فين', top ? `أكتر وقت آخر ٧ أيام · ${text(top.name)} ${n(top.hours)} س` : 'لسه مفيش وقت متسجّل', bar)}
    ${home('dir', 'بجرّب إيه', experiment ? `${text(experiment.t)} · ${experimentLine(experiment)}` : 'لسه مفيش تجربة')}
    <div class="life-pair">
      <button class="lr" type="button" data-act="planfrozen"><span class="m"><span class="t">اللي أنجزته واللي مستني دوره</span>
        <span class="s">مشاريع خلصت ${n(done.length)}${done.length ? ` · آخرها ${text(done[0].project.t)}` : ''} · المجمّد ${n(sys.frozenTotal)}</span></span>${ic(P.chev)}</button>
      <button class="life-link" type="button" data-act="tab" data-tab="ideas">أفكار ${n(s.ideas?.length)}</button>
    </div>
  </section>`;
}

export function renderLife(s, ui, sys, ctx) {
  const { life, na, curPeriod, periodEv } = ctx;
  if (!life) return '<p class="empty-s">بيحمّل الأيام…</p>';
  const intro = s.settings.lifeIntro;
  return `<div class="life">
    ${title('أنا مين ورايح فين')}
    <section class="panel life-card">
      ${intro ? `<b class="life-lead">${text(intro)}</b>` : 'إيه اللي يهمّك وعايز تفتكره كل يوم؟'}
      <button type="button" class="life-link" data-act="lifeintro">${intro ? 'عدّل الجملة' : 'اكتب جملة عن نفسك'}</button>
      ${life.goal ? goalLine(life.goal) : ''}
    </section>
    ${title('أهم حاجة الفترة دي')}
    <section class="panel life-card">
      ${sys.activeChain ? projectLine(sys.activeChain, life, s.today, true) : 'لسه مفيش مشروع شغّال'}
      ${nextLine(na)}
    </section>
    ${title('الفترة اللي أنا فيها')}
    <section class="panel life-card">${periodLine(curPeriod, periodEv, s.today)}</section>
    ${sys.extraActiveProjects.length ? `${title('باقي اللي شغّال عليه')}<section class="panel life-card">
      ${sys.extraActiveProjects.map(ch => projectLine(ch, life, s.today)).join('')}</section>` : ''}
    ${title('أدواري ومجالات حياتي')}
    ${life.areas.map(areaCard).join('')}
    <button type="button" class="gh full" data-act="laform">${ic(P.plus)} أضف مجال جديد</button>
    ${summaries(s, sys, life, ui.lifeHideMoney)}
  </div>`;
}
