import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, addDays } from '../js/logic.js';
import { gameState, levelOf, dayTotal, XP, CAP } from '../js/game.js';

const settings = normalizeSettings({});
const today = '2026-12-22';
const yest = addDays(today, -1);
const proj = (id, minDays = [], extra = {}) => ({ id, kind: 'project', t: id, minDays, steps: [], at: Date.parse('2026-12-01T12:00:00'), ...extra });
const run = (o) => gameState({ settings, today, days: [], goals: [], tasks: [], ...o });
const part = (g, id) => g.day.parts.find((x) => x.id === id)?.xp || 0;
const hrs = (n, c = 'work') => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(8 + i), { c }]));

test('المستوى: ١٠٠ × المستوى عشان تطلع للي بعده', () => {
  assert.deepEqual(levelOf(0), { level: 1, into: 0, need: 100 });
  assert.deepEqual(levelOf(99), { level: 1, into: 99, need: 100 });
  assert.deepEqual(levelOf(100), { level: 2, into: 0, need: 200 });
  assert.equal(levelOf(4500).level, 10);
  assert.equal(levelOf(4499).level, 9);
});

test('الخطوة أعلى من القفلة: اللي يأجّل ويقفل مايكسبش أكتر من اللي يخلّص', () => {
  assert.equal(XP.next, 40);
  assert.equal(XP.close, 20);
  assert.ok(XP.next > XP.close + XP.wake);
});

test('العبادة برا النقط خالص: الصلاة والورد والأذكار، وأي عادة في مجال الدين', () => {
  const custom = normalizeSettings({ habits: [...settings.habits, { k: 'duha', n: 'الضحى', g: 'deen', on: true }] });
  const data = { prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, wird: 2, azkm: 2, azke: 1, duha: 2 };
  assert.equal(run({ settings: custom, days: [{ key: today, data }] }).xp, 0);
  // وعادة عادية جنبهم بتتحسب لوحدها
  const g = run({ settings: custom, days: [{ key: today, data: { ...data, ex: 2, eng: 1 } }] });
  assert.equal(g.xp, XP.habit + XP.habitPart);
  assert.equal(g.day.parts[0].label, 'تمارين، و١ جزئي');
});

test('سطر مربوط بخطوة بيتحسب مرة واحدة (٤٠)، والخطوات الزيادة بـ ١٥', () => {
  const steps = [{ id: 's1', t: 'فيديو ١', done: true, doneOn: today }, { id: 's2', t: 'فيديو ٢', done: false }];
  const p = proj('p', [today], { steps });
  const day = { npDone: '1', ln: { t: 'فيديو ١', g: 'p', s: 's1' } };
  const g = run({ days: [{ key: today, data: day }], goals: [p], active: [p] });
  assert.equal(g.day.total, XP.next);
  const two = proj('p', [today], { steps: [steps[0], { ...steps[1], done: true, doneOn: today }] });
  assert.equal(run({ days: [{ key: today, data: day }], goals: [two], active: [two] }).day.total, XP.next + XP.step);
  // الحد الأدنى في مشروع تاني بيتحسب عادي
  const other = proj('q', [today]);
  assert.equal(run({ days: [{ key: today, data: day }], goals: [p, other], active: [p, other] }).day.total, XP.next + XP.min);
});

test('الأيام القديمة من غير ربط بتفضل شغّالة: أولوية نص حر + حد أدنى', () => {
  const p = proj('p', [today]);
  const g = run({ days: [{ key: yest, data: { nextp: 'درس' } }, { key: today, data: { npDone: '1' } }], goals: [p], active: [p] });
  assert.equal(part(g, 'next'), XP.next);
  assert.equal(part(g, 'min'), XP.min);
});

test('سقف للساعات والعادات: التسجيل الكتير مايغلبش الخطوة', () => {
  const g = run({ days: [{ key: today, data: { hrs: hrs(16) } }] });
  assert.equal(part(g, 'hour'), CAP.hour * XP.hour);
  const all = Object.fromEntries(settings.habits.filter((h) => h.g !== 'deen').map((h) => [h.k, 2]));
  assert.ok(Object.keys(all).length * XP.habit > CAP.habit);
  assert.equal(part(run({ days: [{ key: today, data: all }] }), 'habit'), CAP.habit);
  assert.ok(CAP.hour * XP.hour + CAP.habit < XP.next);
});

test('المحطات: الخمسة، و«دلوقتي» بتقف عند الخطوة، ومفيش حاجة بتنوّر بعدها', () => {
  const p = proj('p');
  const st = (data, more = {}) => run({ days: [{ key: today, data }], goals: [p], active: [p], ...more }).stations.map((s) => s.state);
  assert.deepEqual(st({}), ['now', 'later', 'later', 'later', 'later']);
  assert.deepEqual(st({ wake: '08:00' }), ['done', 'now', 'later', 'later', 'later']);
  assert.deepEqual(st({ wake: '08:00', npDone: '1' }), ['done', 'done', 'later', 'later', 'later']);
  assert.deepEqual(st({ npDone: '1' }), ['later', 'done', 'later', 'later', 'later']);
  assert.deepEqual(st({ closed: '1' }), ['later', 'later', 'later', 'later', 'done']);
  const names = (data) => run({ days: [{ key: today, data }], goals: [p], active: [p] }).stations.map((s) => s.name);
  assert.deepEqual(names({}), ['الصحيان', 'الخطوة', 'الحد الأدنى', 'الوقت', 'القفلة']);
  // «وقتك ضيق؟»: نفس المحطات، والصلاة مابتقعدش جنب النقط
  assert.deepEqual(names({ rescue: true }), names({}));
  // من غير مشاريع شغّالة: الحد الأدنى مالوش معنى. ويوم فات: مفيش «دلوقتي»
  assert.equal(run({ days: [{ key: today, data: {} }] }).stations[2].state, 'none');
  assert.ok(!run({ days: [{ key: '2026-12-20', data: {} }], cur: '2026-12-20' }).stations.some((s) => s.state === 'now'));
});

test('خطوة اتعلّمت من «الخطة» بتخضّر محطة «الخطوة»، والحد الأدنى لوحده لأ', () => {
  const stepped = proj('p', [], { steps: [{ id: 'a', t: 'خ', done: true, doneOn: today }] });
  assert.equal(run({ goals: [stepped], active: [stepped] }).stations[1].state, 'done');
  const ten = proj('p', [today]);
  const g = run({ days: [{ key: yest, data: { nextp: 'درس' } }], goals: [ten], active: [ten] });
  assert.deepEqual([g.stations[1].state, g.stations[2].state], ['later', 'done']);
});

test('«مشاريعك»: كام يوم من آخر ٧ اتحرّك فيه أي مشروع، حتى اللي خلص أو اتجمّد، والفوات مابيصفّرش', () => {
  const live = proj('a', [today, addDays(today, -2)]);
  const frozen = proj('b', [addDays(today, -2), addDays(today, -5), addDays(today, -7)], { st: 'frozen' });
  const finished = proj('c', [], { done: true, steps: [{ id: 'x', t: 'خ', done: true, doneOn: addDays(today, -6) }] });
  const g = run({ goals: [live, frozen, finished], active: [live] });
  assert.equal(g.week.n, 4); // النهارده، و-٢، و-٥، و-٦ (و-٧ برا السبعة)
  assert.equal(g.week.days.length, 7);
  assert.deepEqual(g.week.days.map((d) => d.on), [true, true, false, false, true, false, true]);
  assert.equal(g.streak, undefined);
});

test('المجموع بيتحسب من اللي اتسجّل، وخطوة في يوم مالوش ورقة بتجيب نقطها', () => {
  const steps = Array.from({ length: 4 }, (_, i) => ({ id: 's' + i, t: 'خطوة', done: i < 2, doneOn: i < 2 ? '2026-12-15' : undefined }));
  const p = proj('p', [], { steps });
  const g = run({ goals: [p], active: [p] });
  assert.equal(g.xp, 2 * XP.step + XP.min);
  const by = (id) => g.badges.find((b) => b.id === id);
  assert.equal(by('step1').got, true);
  assert.equal(by('half').got, true);
  assert.deepEqual([by('project').got, by('project').cur, by('project').of, by('project').pct], [false, 50, 100, true]);
  assert.equal(by('steps25').pct, false);
  assert.ok(!g.badges.some((b) => ['week', 'month', 'win1'].includes(b.id)));
});

test('الرقم اللي بيطير = الفرق الحقيقي في مجموع اليوم', () => {
  const steps = (done) => [{ id: 's1', t: 'فيديو ١', done, ...(done ? { doneOn: today } : {}) }];
  const total = (data, p) => dayTotal(today, { days: [{ key: today, data }], goals: [p], tasks: [], settings, today, active: [p] });
  const ln = { t: 'فيديو ١', g: 'p', s: 's1' };
  const before = total({ wake: '09:00' }, proj('p', [], { steps: steps(false) }));
  const after = total({ wake: '09:00', npDone: '1', ln }, proj('p', [today], { steps: steps(true) }));
  assert.equal(after - before, XP.next);
  // عمل حتة الأول (الحد الأدنى اتحسب)، وبعدها خلّص: الفرق هو الباقي بس
  const part1 = total({ wake: '09:00', ln }, proj('p', [today], { steps: steps(false) }));
  assert.equal(part1 - before, XP.min);
  assert.equal(after - part1, XP.next - XP.min);
  // والقفلة
  assert.equal(total({ wake: '09:00', closed: '1' }, proj('p')) - total({ wake: '09:00' }, proj('p')), XP.close);
});
