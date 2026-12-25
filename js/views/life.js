import { fmtNum, shortDate, periodDay, addDays } from '../logic.js';
import { shortName } from '../direction.js';
import { daysW } from '../summary.js';
import { esc, ic, ico, P } from '../ui.js';
import { pdHead } from './plan.js';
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

/**
 * الفترة جوه الرسمة: الشمس ماشية على السكة من أول يوم (يمين) لآخر يوم (شمال)، فمكانها هو اللي عدّى.
 * كانت شريط ورسمة تحته مالهاش معنى (2026-12-25).
 */
function sky(pd) {
  const x = pd ? Math.round((pd.n / pd.of) * 1000) / 10 : 50;
  return `<span class="lf-sky" aria-hidden="true" style="--at:${Math.min(94, Math.max(6, x))}%"><i></i>
      <svg viewBox="0 0 360 56" preserveAspectRatio="none">
        <path d="M0 24L44 30L116 8L171 29L239 16L301 31L360 13V56H0" fill="var(--c-move)"/>
        <path d="M0 18Q42 23 117 41T271 35T360 31V56H0" fill="var(--c-deen)"/>
        <path d="M0 40Q90 19 186 44T360 38V56H0" fill="var(--c-health)"/>
        <path d="M0 35Q54 33 125 49T294 42L360 30V56H0" fill="var(--ink)" opacity=".5"/>
      </svg></span>`;
}
function timeline(period, ev, today) {
  const pd = periodDay(period, today);
  if (!pd) return `<button type="button" class="lf-per" data-act="pform"><span><b>لسه مفيش فترة شغّالة</b></span><small>ابدأ فترة</small>${ic(P.chev)}</button>${sky(null)}`;
  const left = pd.of === pd.n ? 'النهارده آخر يوم' : `فاضل ${daysW(pd.of - pd.n)}`;
  const sub = !ev ? 'من غير تحدّي، اختار واحد'
    : `التحدّي: ${text(shortName(ev.title))}`;
  return `<button type="button" class="lf-per" data-act="${ev ? 'pdetail' : 'pform'}" data-id="${esc(period.id)}">
      <span><b>${text(period.name || 'الفترة')}، ${left}</b><small>${sub}</small></span>${ic(P.chev)}</button>
    ${sky(pd)}<span class="lf-dates"><small>${shortDate(period.from)}</small><small>${shortDate(period.to)}</small></span>`;
}

function identity(s, { life, curPeriod, periodEv }) {
  const { lifeIntro } = s.settings;
  const roles = life.areas.flatMap(x => x.area.roles || []).filter(Boolean);
  return `<section class="pd-box lf-me" aria-label="أنا مين">
    <div class="lf-top"><span class="pd-lb">أنا مين</span>
      <button type="button" class="life-link" data-act="lifeintro">${lifeIntro ? 'عدّل' : 'اكتب جملتك'}</button></div>
    ${lifeIntro ? `<h2 class="pd-big">${text(lifeIntro)}</h2>` : '<p class="life-muted">جملة واحدة: إنت مين، ورايح فين؟</p>'}
    ${roles.length ? `<span class="life-roles">${roles.slice(0, 8).map(text).join('')}
      ${roles.length > 8 ? `<bdi class="life-muted" dir="ltr">+${fmtNum(roles.length - 8)}</bdi>` : ''}</span>` : ''}
    ${timeline(curPeriod, periodEv, s.today)}
  </section>`;
}

// ---------- مجالات حياتي ----------
/**
 * كل مجال سطرين: رايح فين (الهدف، وهو البارز)، وبيتحقق إزاي (هدف الشهر، أو المشروع، أو العادات).
 * مفيش هنا «١٢ من ٥١»: وصلت فين مكانها «دلوقتي»، وعامل إيه مكانها «اتجاهي».
 */
function areaRow({ area, goals, activeProjects, habits }, today) {
  const goal = (activeProjects[0]?.goal || goals[0]?.goal)?.t;
  const proj = activeProjects.map(c => text(shortName(c.project.t))).join('، و');
  const month = area.month === today.slice(0, 7) && area.monthGoal;
  const done = habits.reduce((sum, h) => sum + h.done, 0);
  const of = habits.reduce((sum, h) => sum + h.of, 0);
  const main = goal ? text(goal) : area.note ? text(area.note) : proj || '';
  const subs = [month ? `هدف الشهر: ${text(month)}` : '', !month && proj && main !== proj ? `شغّال على ${proj}` : '',
    !month && !proj && of ? `العادات: ${n(done)} من ${n(of)} الأسبوع ده` : ''].filter(Boolean);
  // ملاحظة المجال مش هدف: بتتكتب من غير خط تقيل، وتحتها إنها حاجة بتحافظ عليها
  const note = !goal && !!area.note;
  const sub = subs[0] || (goal ? 'لسه مفيش مشروع بيقرّبك منه' : note ? 'بتحافظ عليها، ولسه من غير هدف' : main ? 'مشروع شغّال، ولسه من غير هدف' : '');
  return `<button type="button" class="lf-a" data-act="planview" data-v="area:${esc(area.id)}">
      ${ico(area.icon)}<span><small>${text(area.name)}</small><b class="${!main ? 'mu' : note ? 'nt' : ''}">${main || 'عايز توصل لإيه هنا؟'}</b>${sub ? `<small>${sub}</small>` : ''}</span>${ic(P.chev)}</button>`;
}
function areaList(life, today) {
  const { areas } = life;
  const on = areas.filter(a => a.activeProjects.length).length;
  const c = areas.length;
  const all = c === 1 ? 'مجال واحد' : c === 2 ? 'مجالين' : `${fmtNum(c)} ${c <= 10 ? 'مجالات' : 'مجال'}`;
  const line = !on ? `${all}، ولسه مفيش مشروع شغّال` : on === 1 ? `${all}، واحد منهم فيه مشروع شغّال` : on === 2 ? `${all}، اتنين منهم فيهم مشروع شغّال` : `${all}، ${on === c ? 'وكلهم' : `${fmtNum(on)} منهم`} فيهم مشروع شغّال`;
  return `${pdHead('مجالات حياتي', line)}
    <section class="pd-pan lf-l" aria-label="مجالات حياتي">${areas.map(a => areaRow(a, today)).join('')}
      <button type="button" class="lf-add" data-act="laform">${ic(P.plus)}مجال جديد</button></section>`;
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

function dreamsHtml(s) {
  const dreams = (s.ideas || []).filter(i => i.c === 'أحلامي').sort((a,b) => b.at - a.at);
  const c = dreams.length;
  const line = !c ? 'لو الوقت متاح، إيه أول حاجة نفسك تعملها؟' : c === 1 ? 'حلم مستني خطة' : c === 2 ? 'حلمين مستنيين خطة' : `${fmtNum(c)} ${c <= 10 ? 'أحلام' : 'حلم'} مستنيين خطة`;
  return `${pdHead('أحلامي', line)}
    <section class="pd-pan lf-l" aria-label="أحلامي">
      ${dreams.map(i => `<details class="lf-d"><summary><b>${text(i.t)}</b>${ic(P.chev)}</summary>
        <p>${text(i.dreamWhy || 'إيه اللي هيتغيّر لو وصلت؟')}</p>
        <div><button type="button" class="life-link" data-act="dreamplan" data-id="${esc(i.id)}">حوّله لهدف</button>
        <button type="button" class="life-link" data-act="dreamedit" data-id="${esc(i.id)}">عدّل</button>
        <button type="button" class="life-link" data-act="idel" data-id="${esc(i.id)}">امسح</button></div></details>`).join('')}
      <button type="button" class="lf-add" data-act="dreamedit">${ic(P.plus)}ضيف حلم</button>
    </section>`;
}

/** لحظة أقدم من أسبوع الأول: لحظات الأسبوع ده مكانها «اتجاهي»، وهنا الحاجة اللي نفسك تفتكرها بعد وقت. */
function momentsHtml(s, life) {
  const all = life.highlights;
  const first = all.find(m => m.day < addDays(s.today, -6)) || all[0];
  const moment = m => `<button type="button" class="lf-m" ${m.id
    ? `data-act="jedit" data-id="${esc(m.id)}"` : `data-act="lifemoment" data-key="${esc(m.day)}"`}>
    <small>${shortDate(m.day)}</small><span>${text(m.title)}</span></button>`;
  const rest = all.filter(m => m !== first);
  return `${pdHead('يومياتي', first ? 'لحظة تستاهل تفتكرها' : 'إيه اللي حصل ونفسك تفتكره بعد سنة؟')}
    <section class="pd-pan lf-l" aria-label="يومياتي">
      ${first ? moment(first) : ''}
      ${rest.length ? `<details class="lf-d"><summary><span>لحظات تانية (${fmtNum(rest.length)})</span>${ic(P.chev)}</summary>${rest.map(moment).join('')}</details>` : ''}
      <button type="button" class="lf-add" data-act="jnew">${ic(P.plus)}اكتب لحظة</button>
    </section>`;
}

function aboutHtml(s, sys, { journalWeek, memoryCount, profileFilled = 0 }) {
  const row = (label, value, attrs) => `<button type="button" class="lf-r" ${attrs}><b>${label}</b><small>${value}</small>${ic(P.chev)}</button>`;
  const done = sys.completedProjects.length;
  return `${pdHead('عني', 'ملفي وأفكاري واللي خلّصته')}
    <section class="pd-pan lf-l" aria-label="عني">
      ${row('ملفي', `${profileFilled ? `${n(profileFilled)} من ${n(PROFILE_SECTIONS.length)} أقسام` : 'اكتب عن نفسك'}${memoryCount ? `، فاكر عني ${n(memoryCount)}` : ''}`, 'data-act="jai" data-v="profile"')}
      ${row('اللي في بالي', `${journalWeek ? n(journalWeek) : 'مفيش'} الأسبوع ده`, 'data-act="jarchive"')}
      ${row('أفكار', n(s.ideas?.length), 'data-act="tab" data-tab="ideas"')}
      ${row('مشاريع خلصت', n(done), 'data-act="planfrozen" data-v="done"')}
    </section>`;
}

/**
 * «حياتي»: أنا مين، ورايح فين. الترتيب (2026-12-25): الجملة والفترة، المجالات بأهدافها، الأحلام، اليوميات، وعني.
 * اللي بيتقاس مش هنا: الخطوات في «دلوقتي»، والنوم والصلاة والوقت في «اتجاهي»، والفلوس في «فلوس».
 */
export function renderLife(s, ui, sys, ctx) {
  const { life } = ctx;
  if (!life) return '<p class="empty-s">بيحمّل الأيام…</p>';
  return `<div class="life">
    ${identity(s, ctx)}
    ${areaList(life, s.today)}
    ${dreamsHtml(s)}
    ${momentsHtml(s, life)}
    ${aboutHtml(s, sys, life)}
  </div>`;
}
