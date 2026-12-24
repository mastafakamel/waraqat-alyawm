import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, lifeSummary, lifeRoles, systemState } from '../js/logic.js';
import { projectsPace } from '../js/direction.js';

const today = '2026-12-15';
function summary(days = [], extra = {}) {
  const s = { today, ...extra, settings: normalizeSettings(extra.settings) };
  const sys = systemState(s.goals || [], [], s.settings, { today, days });
  return lifeSummary(s, sys, days);
}

test('حياتي من أول يوم بخمس مجالات ومن غير جملة أو أدوار', () => {
  const life = summary();
  assert.equal(life.areas.length, 5);
  assert.ok(life.areas.every(a => !a.area.roles));
  assert.equal(normalizeSettings({}).lifeIntro, '');
  assert.equal(life.sleep, null);
  assert.equal(life.mood, null);
  assert.equal(life.time.total, 0);
});

test('المجال الفاضي ملوش محتوى، والأدوار لوحدها كفاية', () => {
  const area = { id: 'extra', name: 'إبداع' };
  const data = roles => summary([], { settings: { lifeAreas: [...normalizeSettings({}).lifeAreas, { ...area, roles }] } });
  assert.equal(data([]).areas.at(-1).empty, true);
  assert.equal(data(['كاتب']).areas.at(-1).empty, false);
});

test('الجملة والأدوار بيفضلوا بعد الحفظ وإعادة القراءة', () => {
  const cfg = normalizeSettings({
    lifeIntro: '  بحب أتعلم  ',
    lifeAreas: [{ id: 'work', name: 'شغل', note: 'وقت', roles: ['  باحث ', '', null, 'صاحب شغل'] }],
  });
  assert.equal(cfg.lifeIntro, 'بحب أتعلم');
  assert.deepEqual(cfg.lifeAreas[0].roles, ['باحث', 'صاحب شغل']);
  const saved = normalizeSettings(JSON.parse(JSON.stringify(cfg)));
  assert.deepEqual(saved.lifeAreas, cfg.lifeAreas);
  assert.equal(saved.lifeIntro, cfg.lifeIntro);
  assert.equal(normalizeSettings({ lifeIntro: 'x'.repeat(400) }).lifeIntro.length, 300);
  assert.deepEqual(lifeRoles(Array(7).fill('x'.repeat(70))), Array(5).fill('x'.repeat(60)));
  assert.ok(!('roles' in normalizeSettings({ lifeAreas: [{ ...cfg.lifeAreas[0], roles: [' '] }] }).lifeAreas[0]));
});

test('من السبت للنهارده بس، الجزئي بيتحسب ولأ والفاضي مابيتحسبوش', () => {
  const days = [2, 1, -1, undefined, 2, 2].map((v, i) => ({
    key: `2026-12-${11 + i}`, data: v == null ? {} : { tech: v },
  }));
  const life = summary(days);
  const h = life.areas.flatMap(a => a.habits).find(h => h.name === 'تعلم تقني');
  assert.deepEqual(h, { name: 'تعلم تقني', done: 2, of: 4 });
  assert.deepEqual(days[3].data, {});
  assert.equal(days[2].data.tech, -1);
});

test('الراحة والوقت آخر ٧ أيام والمصاريف من أول الشهر', () => {
  const days = [
    { key: '2026-11-30', data: { exp: [{ a: 99 }] } },
    { key: '2026-12-08', data: { mood: 1, hrs: { 8: { c: 'work' } }, exp: [{ a: 15 }] } },
    { key: '2026-12-09', data: { mood: 2, sleep: '22:00', wake: '06:00', hrs: { 8: { c: 'work' } } } },
    { key: today, data: { mood: 4, wake: '09:00', hrs: { 9: { c: 'work' } }, exp: [{ a: 5, rc: 'net' }] } },
  ];
  const life = summary(days, { settings: { budget: 500 } });
  assert.equal(life.sleep, 480);
  assert.equal(life.mood, 3);
  assert.deepEqual(life.wake, { on: 1, of: 2, none: 5 });
  assert.equal(life.time.total, 2);
  assert.equal(life.time.rows[0].hours, 2);
  assert.deepEqual(life.money, { spent: 20, fixed: 5, cap: 500, saved: 0, upcoming: 0 });
});

globalThis.document = globalThis.window = { addEventListener() {} };
const { renderPlan, lifeAreaFormSheet } = await import('../js/views/goals.js');

function page({ config = {}, goals = [], days = [], ideas = [] } = {}) {
  const settings = normalizeSettings(config);
  const s = { settings, today, goals, tasks: [], ideas };
  const sys = systemState(goals, [], settings, { today, days });
  const life = lifeSummary(s, sys, days);
  life.projects = projectsPace(goals, [], today);
  const ctx = { life };
  const render = (lifeHideMoney = false) => renderPlan(s, { planView: 'areas', lifeHideMoney }, sys, null, ctx);
  return { life, ctx, render };
}

function checkZones(html) {
  const body = html.slice(html.indexOf('<div class="life">'));
  assert.match(body, /أنا مين[\s\S]*رحلتي[\s\S]*خريطة حياتي[\s\S]*طموحاتي[\s\S]*طريقي[\s\S]*شغّال على[\s\S]*توازني[\s\S]*يومياتي[\s\S]*أحلامي[\s\S]*في بالي واللي خلّصته/);
  assert.equal(body.match(/class="life-hero"/g)?.length, 1);
  assert.equal(body.match(/class="life-grp"/g)?.length, 3);
  assert.doesNotMatch(body, /class="(?:panel|b-pri|life-card)|[0-9٠-٩]\s*·|·\s*[0-9٠-٩]/);
  for (const action of ['lifeintro', 'laform', 'lifehide', 'jarchive', 'jai', 'planfrozen', 'tab']) {
    assert.ok(body.includes(`data-act="${action}"`), action);
  }
}

test('خريطة حياتي والبدء من غير مشروع', () => {
  const { render, ctx } = page();
  const html = render();
  checkZones(html);
  assert.match(html, /data-act="planfrozen" data-v="done"/);
  assert.doesNotMatch(html, /life-roles|life-lead|life-track life-over/);
  for (const label of ['اكتب جملتك', 'لسه مفيش فترة شغّالة', 'ابدأ فترة', 'لسه مفيش مشروع شغّال', 'لسه فاضي',
    'لسه مفيش تسجيل', 'صفر من ٣٥', 'لسه مفيش وقت صاحي متسجّل', 'من غير سقف', 'لسه مفيش تجربة']) assert.ok(html.includes(label), label);
  assert.equal(html.match(/data-act="lifearea" data-v="area:/g).length, 5);
  assert.equal(html.match(/data-act="planview" data-v="area:/g).length, 1);
  assert.doesNotMatch(html, /life-wide/);
  ctx.line = { t: 'مهمة <1>', pname: '', done: false };
  assert.match(render(), /سطر النهارده[\s\S]*مهمة &lt;1&gt;[\s\S]*data-act="line" data-do="start">ابدأ</);
  // خلص: مفيش «ابدأ» تانية
  ctx.line.done = true;
  assert.match(render(), /سطر النهارده خلص/);
  assert.doesNotMatch(render(), /data-do="start"/);
});

test('الصلاة بتجمع آخر سبع أيام بس بما فيهم النهارده', () => {
  const days = [
    { key: '2026-12-08', data: { salah: 5 } },
    { key: '2026-12-09', data: { salah: 4 } },
    { key: today, data: { prayers: { asr: 1, fajr: 4 } } },
    { key: '2026-12-16', data: { salah: 5 } },
  ];
  const { life, render } = page({ days });
  assert.equal(life.prayersWeek, 6);
  assert.match(render(), /٦ من ٣٥<\/b><small>فرض اتصلّى/);
});

test('الأدوار بترتيب المجالات مرة واحدة والعادات مجموعها في كل بلاطة', () => {
  const areas = normalizeSettings({}).lifeAreas.map((a, i) => ({ ...a, roles: [`دور${i}أ`, `دور${i}ب`] }));
  const { life, render } = page({ config: { lifeAreas: areas } });
  life.areas[0].habits = [{ done: 2, of: 4 }, { done: 1, of: 4 }];
  life.areas[1].habits = [{ done: 0, of: 4 }];
  const html = render();
  assert.deepEqual(html.match(/دور\d[أب]/g), areas.flatMap(a => a.roles).slice(0, 8));
  assert.match(html, /\+٢<\/bdi>/);
  assert.match(html, /عادات ٣ من ٨.*width:37\.5%/);
  assert.match(html, /عادات صفر من ٤/);
  life.areas.pop();
  assert.match(render(), /life-add life-wide".*أضف مجال جديد/s);
});

test('الوقت الصاحي بيشيل النوم من الشريط والشرح وبيسمّي أول تلاتة بس', () => {
  const { life, render } = page();
  life.time.rows = ['sleep', 'work', 'learn', 'phone', 'life'].map((id, i) => ({ id, name: 'cat-' + id, hours: 5 - i }));
  const html = render();
  assert.doesNotMatch(html, /tc-sleep|cat-sleep/);
  assert.match(html, /tc-work" style="width:40%/);
  assert.match(html, /tc-life" style="width:10%/);
  assert.equal(html.match(/class="life-leg"/g).length, 3);
  assert.deepEqual(html.match(/<bdi>cat-\w+/g), ['<bdi>cat-work', '<bdi>cat-learn', '<bdi>cat-phone']);
  life.time.rows.length = 1;
  assert.match(render(), /لسه مفيش وقت صاحي متسجّل/);
});

test('الخطة بتفتح الصورة كاملة والتحدّي بيبان مرة واحدة والسقف بيتخبّى', () => {
  const goal = { kind: 'goal', id: 'g', t: 'هدف', why: 'ليه', p: 'work' };
  const project = { id: 'p', flag: true, parentId: 'g', t: 'مشروع eCIR', from: '2026-12-10', to: '2026-12-20',
    steps: [{ done: true, t: 'أول' }, { t: 'تاني' }] };
  const other = { id: 'q', t: 'رسم', steps: Array.from({ length: 35 }, () => ({ t: 'وردة' })) };
  const { life, ctx, render } = page({ config: { lifeIntro: 'تعلم <eCIR>', budget: 12345 }, goals: [goal, project, other],
    days: [{ key: today, data: { mood: 4, sleep: '22:00', wake: '06:00', exp: [{ a: 14000 }] } }], ideas: [{}] });
  Object.assign(life, { experiment: { t: 'جرب', done: 2, no: 1, none: 1 }, journalWeek: 2, memoryCount: 3 });
  life.areas[0].area.roles = ['كاتب'];
  Object.assign(ctx, { line: { t: 'تاني', g: 'p', pname: project.t, url: 'https://youtu.be/x', done: false },
    curPeriod: { id: 'c', name: 'ديسمبر', from: '2026-12-01', to: today, goal: { source: 'goal:p' } },
    periodEv: { title: 'عنوان التحدّي' } });
  const html = render();
  checkZones(html);
  assert.equal(life.goal.t, goal.t);
  assert.match(html, /تعلم &lt;eCIR&gt;/);
  assert.match(html, /تحدّي «<bdi>ديسمبر/);
  assert.doesNotMatch(html, /التحدّي:|عنوان التحدّي/);
  assert.match(html, /آخر يوم/);
  assert.match(html, /فاضل ١،/);
  assert.match(html, /معادك ٢٠/);
  assert.match(html, /--cols:35/);
  assert.match(html, /سطر النهارده · <bdi>مشروع eCIR[\s\S]*data-act="line" data-do="start">افتح الفيديو وابدأ</);
  assert.match(html, /من سقف ١٢/);
  assert.match(html, /life-track life-over/);
  assert.match(html, /٣ حاجات/);
  assert.match(html, /٢ الأسبوع ده/);
  assert.match(render(true), /الأرقام مخفية/);
  assert.doesNotMatch(render(true), /من سقف|محوّش|life-over|١٤٬٠٠٠/);
  ctx.curPeriod.goal.source = 'goal:q';
  assert.match(render(), /التحدّي: <bdi>عنوان التحدّي/);
  assert.doesNotMatch(render(), /تحدّي «/);
  life.projects[0].total = 81;
  assert.match(render(), /class="rv-pbar"/);
  assert.match(lifeAreaFormSheet({ roles: 'دور، test' }, true).body, /value="دور، test"/);
});

test('حياتي تعرض الإجمالي والمستهلك من السقف كل واحد بقيمته', () => {
  const days = [{ key: today, data: { exp: [{ a: 1300, rc: 'rent', c: 'بيت' }, { a: 100, c: 'أكل' }] } }];
  const { render } = page({ config: { budget: 1000 }, days });
  const html = render();
  assert.match(html, /إجمالي المصروفات/);
  assert.match(html, /المستهلك من سقف ١٬٠٠٠ ج: ١٠٠ ج/);
  assert.match(html, /١٬٤٠٠/);
});
