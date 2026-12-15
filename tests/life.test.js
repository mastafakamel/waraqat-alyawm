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

test('الخطة بتفتح حياتي، والجملة والمشروع والفلوس بيظهروا في مكانهم', async () => {
  globalThis.document = globalThis.window = { addEventListener() {} };
  const { renderPlan, lifeAreaFormSheet } = await import('../js/views/goals.js');
  const settings = normalizeSettings({ lifeIntro: 'تعلم <eCIR>', budget: 12345 });
  const goal = { kind: 'goal', id: 'g', t: 'هدف', why: 'ليه', p: 'work' };
  const project = { id: 'p', parentId: 'g', t: 'مشروع eCIR', from: '2026-12-10', to: '2026-12-20',
    steps: [{ done: true, t: 'أول' }, { t: 'تاني' }] };
  const s = { settings, today, goals: [goal, project], tasks: [], ideas: [] };
  const sys = systemState(s.goals, [], settings, { today, days: [] });
  const life = lifeSummary(s, sys, []);
  life.projects = projectsPace(s.goals, [], today);
  const ctx = { life, na: { kind: 'step', what: 'تاني', pname: project.t } };
  const plan = lifeHideMoney => renderPlan(s, { planView: 'areas', lifeHideMoney }, sys, null, ctx);
  const html = plan(false);
  assert.equal(life.goal.t, goal.t);
  assert.match(html, /تعلم &lt;eCIR&gt;/);
  assert.match(html, /خلّصت ١ من ٢ · فاضل ١/);
  assert.match(html, /معادك ٢٠/);
  assert.match(html, /data-act="nastart" data-v="مشروع eCIR"/);
  assert.equal(html.match(/data-v="area:/g).length, 5);
  assert.match(html, /لسه فاضي/);
  assert.match(html, /السقف ١٢/);
  assert.doesNotMatch(plan(true), /السقف ١٢/);
  assert.match(lifeAreaFormSheet({ roles: 'دور، test' }, true).body, /value="دور، test"/);
});
