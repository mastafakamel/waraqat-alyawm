import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, lifeSummary, lifeRoles, systemState } from '../js/logic.js';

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
  assert.deepEqual(life.highlights, []);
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

test('أهم حاجة حصلت: الأحدث الأول، والفاضي وبكرة مابيظهروش', () => {
  const days = [['2026-12-10', 'قديمة'], ['2026-12-14', ' جديدة '], ['2026-12-13', '  '], ['2026-12-16', 'بكرة']].map(([key, top]) => ({ key, data: { top } }));
  assert.deepEqual(summary(days).highlights, [{ day: '2026-12-14', title: 'جديدة' }, { day: '2026-12-10', title: 'قديمة' }]);
});

globalThis.document = globalThis.window = { addEventListener() {} };
const { renderPlan, lifeAreaFormSheet } = await import('../js/views/goals.js');

function page({ config = {}, goals = [], days = [], ideas = [], ctx = {} } = {}) {
  const settings = normalizeSettings(config);
  const s = { settings, today, goals, tasks: [], ideas };
  const sys = systemState(goals, [], settings, { today, days });
  const life = lifeSummary(s, sys, days);
  const all = { life, days, ...ctx };
  return { life, ctx: all, render: () => renderPlan(s, { planView: 'areas' }, sys, null, all) };
}

/** الترتيب ثابت، ومفيش فيها حاجة بتتقاس: دي مكانها «دلوقتي» و«اتجاهي» و«فلوس». */
function checkLife(html) {
  const body = html.slice(html.indexOf('<div class="life">'));
  assert.match(body, /أنا مين[\s\S]*مجالات حياتي[\s\S]*أحلامي[\s\S]*يومياتي[\s\S]*عني/);
  assert.equal(body.match(/class="pd-box/g)?.length, 1, 'صندوق واحد بحدود');
  assert.doesNotMatch(body, /رحلتي|توازني|طريقي|class="(?:panel|b-pri|pd-btn pri)|[0-9٠-٩]\s*·|·\s*[0-9٠-٩]/);
  for (const action of ['lifeintro', 'laform', 'dreamedit', 'jnew', 'jarchive', 'jai', 'planfrozen', 'tab']) {
    assert.ok(body.includes(`data-act="${action}"`), action);
  }
  return body;
}

test('حياتي من أول يوم: الترتيب، وكل مجال بيسأل سؤاله، ومفيش أرقام فاضية', () => {
  const html = checkLife(page().render());
  for (const label of ['اكتب جملتك', 'لسه مفيش فترة شغّالة', 'ابدأ فترة', '٥ مجالات، ولسه مفيش مشروع شغّال', 'عايز توصل لإيه هنا؟']) assert.ok(html.includes(label), label);
  assert.equal(html.match(/data-act="planview" data-v="area:/g).length, 5);
  assert.doesNotMatch(html, /life-roles|undefined|NaN/);
});

test('المجال: الهدف هو البارز، وتحته هدف الشهر أو المشروع أو العادات، والملاحظة مش هدف', () => {
  const goal = { kind: 'goal', id: 'g', t: 'وظيفة <1>', p: 'work' };
  const project = { id: 'p', parentId: 'g', t: 'كورس: فيديو كل يوم', p: 'work', steps: [{ t: 'أول' }] };
  const areas = normalizeSettings({}).lifeAreas.map((a) => ({ ...a, note: a.id === 'life' ? 'مكالمة كل يوم' : '' }));
  const { life, render } = page({ config: { lifeAreas: areas }, goals: [goal, project] });
  const row = (id) => { const h = render(); const i = h.indexOf(`data-v="area:${id}"`); return h.slice(i, h.indexOf('</button>', i)); };
  assert.match(row('work'), /<b class=""><bdi>وظيفة &lt;1&gt;<\/bdi><\/b><small>شغّال على/);
  assert.match(row('life'), /<b class="nt"><bdi>مكالمة كل يوم[\s\S]*لسه من غير هدف/);
  life.areas[0].area = { ...life.areas[0].area, month: today.slice(0, 7), monthGoal: 'أخلص نص الكورس' };
  assert.match(row(life.areas[0].area.id), /هدف الشهر: <bdi>أخلص نص الكورس/);
  life.areas[0].area.month = '2026-11';
  assert.doesNotMatch(render(), /هدف الشهر/, 'هدف شهر فات مابيظهرش');
  const h = life.areas.find((a) => a.area.id === 'health');
  Object.assign(h, { habits: [{ done: 2, of: 4 }, { done: 1, of: 4 }], goals: [{ goal: { t: 'مشي' } }] });
  assert.match(row('health'), /العادات: ٣ من ٨ الأسبوع ده/);
  assert.doesNotMatch(render(), /٠|من ٥١/);
});

test('الأدوار بترتيب المجالات ولحد ٨، والباقي رقم', () => {
  const areas = normalizeSettings({}).lifeAreas.map((a, i) => ({ ...a, roles: [`دور${i}أ`, `دور${i}ب`] }));
  const html = page({ config: { lifeAreas: areas } }).render();
  assert.deepEqual(html.match(/دور\d[أب]/g), areas.flatMap(a => a.roles).slice(0, 8));
  assert.match(html, /\+٢<\/bdi>/);
});

test('الفترة في صندوق «أنا مين»: فاضل كام، والتحدّي، ومكان الشمس من الأيام اللي عدّت', () => {
  const per = { id: 'c', name: 'آخر السنة', from: '2026-12-06', to: '2026-12-25' };
  const { render, ctx } = page({ config: { lifeIntro: 'تعلم <eCIR>' }, ctx: { curPeriod: per, periodEv: { title: 'كورس: كل يوم' } } });
  const html = checkLife(render());
  assert.match(html, /تعلم &lt;eCIR&gt;/);
  assert.match(html, /آخر السنة<\/bdi>، فاضل ١٠ أيام/);
  assert.match(html, /التحدّي: <bdi>كورس/);
  assert.match(html, /--at:50%/, 'اليوم العاشر من عشرين');
  assert.match(html, /data-act="pdetail" data-id="c"/);
  ctx.periodEv = null;
  assert.match(render(), /من غير تحدّي[\s\S]*/);
  ctx.curPeriod = { ...per, to: today };
  assert.match(render(), /النهارده آخر يوم/);
});

test('يومياتي: لحظة أقدم من أسبوع بتيجي الأول، والأحلام معاها «حوّله لهدف»', () => {
  const days = [['2026-12-14', 'امبارح'], ['2026-12-01', 'من أسبوعين']].map(([key, top]) => ({ key, data: { top } }));
  const html = page({ days, ideas: [{ id: 'd', c: 'أحلامي', t: 'عمرة مع أمي', at: 1 }, { id: 'e', c: 'شغل', t: 'فكرة' }] }).render();
  assert.match(html, /من أسبوعين[\s\S]*لحظات تانية \(١\)[\s\S]*امبارح/);
  assert.match(html, /حلم مستني خطة[\s\S]*عمرة مع أمي[\s\S]*data-act="dreamplan" data-id="d"/);
  assert.match(lifeAreaFormSheet({ roles: 'دور، test' }, true).body, /value="دور، test"/);
});
