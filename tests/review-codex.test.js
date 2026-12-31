// عيوب لقاها Codex في main.js والشاشات (2026-12-31) واتأكدنا منها: كل اختبار هنا كان بيفشل قبل الإصلاح.
// شغّلها لوحدها بـ: node --test tests/review-codex.test.js
process.env.TZ = 'Africa/Cairo';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../js/store.js';
import { createLine } from '../js/linedo.js';
import { closeInProject, reopenInProject, runSlots, boxState } from '../js/line.js';
import * as L from '../js/logic.js';

globalThis.document ??= { addEventListener() {}, querySelector: () => null };
globalThis.window ??= { addEventListener() {} };
const { dayRoad } = await import('../js/views/game.js');
const { sheetFor } = await import('../js/views/sheets.js');
const { rcFormHtml } = await import('../js/views/recurring.js');

const T = '2027-01-07';
const Y = '2027-01-06';
const project = (id, ...steps) => ({ id, kind: 'project', st: 'active', t: `مشروع ${id}`, steps: steps.map((t, i) => ({ id: `${id}${i}`, t, done: false })) });
let pages;
let dirty; // بيتنادى مرة واحدة مع أول كتابة في صفحة امبارح
function controller(goals = [project('a', 'أ١', 'أ٢'), project('b', 'ب١')], over = {}) {
  state.today = T; state.cur = T; state.goals = goals; state.tasks = []; state.day = {};
  state.settings = L.normalizeSettings({});
  pages = new Map([[Y, {}]]);
  const chains = () => state.goals.map((g) => ({ project: g, openTasks: [] }));
  return createLine({
    ui: { ln: null, tbrush: '' }, dataOf: (k) => (k === state.cur ? state.day : pages.get(k) || {}),
    days: () => [...pages, [T, state.day]].map(([key, data]) => ({ key, data })), loaded: () => true, chains,
    cache: (k, p) => { pages.set(k, { ...pages.get(k), ...p }); dirty?.(); dirty = null; },
    syncSleep: async () => {}, usage: () => ({}), render: () => {}, haptic: () => {}, toastErr: () => {}, openNamed: () => {},
    points: () => 0, done: (_, apply) => apply(), toTime: () => {}, toJudge: () => {}, closing: () => {}, ...over,
  });
}
const act = (line, what, v) => line.act({ dataset: { do: what, ...(v == null ? {} : { v: String(v) }), ...(what === 'start' && v ? { gid: v } : {}) } });
beforeEach((t) => { dirty = null; t.mock?.timers?.reset?.(); });

test('«رجّع» في الحد الأدنى بيرجّع أقدم يوم كان وقع من القايمة', () => {
  const minDays = Array.from({ length: 120 }, (_, i) => L.addDays('2027-01-01', i));
  const g = { id: 'g', minDays };
  const { patch, had } = closeInProject(g, '', '2027-05-01', { step: false });
  assert.equal(patch.minDays.length, 120);
  assert.deepEqual(reopenInProject({ ...g, ...patch }, '', '2027-05-01', had).minDays, minDays);
});

test('خطوة اتمسحت ورجعت: اللي اتعلّم بعدها بيفضل', () => {
  const list = [{ id: 1, done: true }, { id: 3 }];
  assert.deepEqual(L.putBack(list, { id: 2 }, 1), [{ id: 1, done: true }, { id: 2 }, { id: 3 }]);
  assert.equal(L.putBack(list, { id: 3 }, 0), list);
});

test('سطر بكرة: اللي كتبته بإيدك بيغلب اللي كنت اخترته قبله، بكميته ومكانه', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(`${T}T22:00`) });
  const line = controller();
  state.day.wake = '07:00';
  await act(line, 'swap');
  await act(line, 'pick', 1);
  const picked = line.closing().tm.t;
  line.typed();
  Object.assign(state.day, { nextp: 'أكلّم سامي', npAmt: '١٠ دقايق', npWhere: 'البيت' });
  assert.notEqual(picked, 'أكلّم سامي');
  await act(line, 'close');
  await line.act({ dataset: { do: 'worth', v: 'y' } });
  assert.deepEqual([state.day.nextp, state.day.npAmt, state.day.npWhere], ['أكلّم سامي', '١٠ دقايق', 'البيت']);
});

test('النوم: ساعة لوّنتها والورقة لسه بتكتب صفحة امبارح مابتتمسحش', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(`${T}T09:10`) });
  const line = controller();
  dirty = () => { state.day.hrs = { 9: { c: 'work' } }; };
  await act(line, 'sleep');
  assert.equal(state.day.hrs[9]?.c, 'work');
  assert.equal(state.day.hrs[5]?.c, 'sleep');
  assert.ok(Object.values(pages.get(Y).hrs).some((h) => h.c === 'sleep'));
});

test('النوم من غير أي مشروع: الصندوق بيترسم من غير خطأ', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(`${T}T09:10`) });
  const line = controller([]);
  await act(line, 'sleep');
  assert.doesNotThrow(() => line.box());
  assert.notEqual(boxState({ day: {}, line: null, now: 600, just: 'line' }), 'line');
});

test('حتة من مشروع تاني بعد ما السطر خلص: سطر اليوم بيفضل اللي خلص', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(`${T}T12:00`) });
  const line = controller();
  Object.assign(state.day, { wake: '07:00', npDone: '1', ln: { t: 'أ١', g: 'a', s: 'a0' } });
  state.goals[0].steps[0] = { ...state.goals[0].steps[0], done: true, doneOn: T };
  await act(line, 'start', 'b');
  t.mock.timers.tick(30 * 60000);
  await act(line, 'part');
  assert.deepEqual(state.day.ln, { t: 'أ١', g: 'a', s: 'a0' });
  assert.deepEqual(state.goals[1].minDays, [T]);
  assert.equal(state.goals[1].steps[0].done, false);
});

test('«ابدأ» من التقويم على يوم فات: الصفحة بتتفتح قبل الكتابة', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(`${T}T12:00`) });
  let open;
  const line = controller(undefined, { toTime: () => new Promise((r) => { open = r; }) });
  state.day.wake = '07:00';
  const going = act(line, 'start');
  await null;
  assert.equal(state.day.run, undefined);
  open(true);
  await going;
  assert.equal(state.day.run.t, 'أ١');
});

test('ليلة تغيير الساعة: الشغل بيتكتب في الساعات اللي عدّت فعلاً', () => {
  // ٣٠ أبريل ٢٠٢٧ في مصر: من ١١:٥٩ بالليل لـ ١:٠٠ على طول
  const from = +new Date('2027-04-29T23:30');
  const slots = runSlots({ at: from }, from + 60 * 60000, '2027-04-29');
  assert.deepEqual(slots.map((s) => [s.h, s.half]), [[23, 1], [1, 0]]);
});

test('«طابق» بعد تغيير بداية اليوم: مابيتسجلش قبل يوم فتح الحساب', () => {
  const acc = { id: 'k', n: 'كاش', since: '2027-01-01', adj: [{ id: 'f', d: '2027-01-01', a: 100, first: true }] };
  const ctx = { accounts: [acc], days: [] };
  const r = L.acReconcile(acc, 150, ctx, '2026-12-31');
  assert.equal(r.acc.adj.at(-1).d, '2027-01-01');
  assert.equal(L.validFinancialData('list/accounts', { items: [{ ...r.acc, adj: r.acc.adj.map((x, i) => ({ id: `x${i}`, ...x })) }] }), true);
  assert.equal(L.acDay(acc, '2027-01-05'), '2027-01-05');
});

test('طريق اليوم: كل محطة بتودّي مكان موجود', () => {
  const g = { day: { total: 0 }, week: { n: 0 }, stations: [{ id: 'min', name: 'م', icon: 'flag', state: 'none' }, { id: 'close', name: 'ق', icon: 'flag', state: 'later' }] };
  assert.match(dayRoad(g), /data-tab="tasks"/);
  assert.match(dayRoad(g, { rescue: true }), /data-to="rescue-sleep"/);
  assert.match(dayRoad(g), /data-v="close"/);
});

test('تفاصيل العادة: «اتسجلت» بتتقال بس لو اتعلّمت', () => {
  const settings = L.normalizeSettings({});
  const h = settings.habits.find((x) => x.on !== false && L.habitHasDetail(x));
  const s = (day) => ({ settings, day, cur: T, today: T });
  assert.doesNotMatch(sheetFor(`hd:${h.k}`, s({}), {}).head, /اتسجلت/);
  assert.match(sheetFor(`hd:${h.k}`, s({ [h.k]: 2 }), {}).head, /اتسجلت/);
});

test('القسط: الخانة بتسأل عن اللي اتدفع قبل التطبيق، عشان مايتحسبش مرتين', () => {
  assert.match(rcFormHtml({ k: 'inst', id: 'i', pre: 0 }, { settings: {} }), /قبل ما تضيفه هنا/);
});
