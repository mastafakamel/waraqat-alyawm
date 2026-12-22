import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, addDays } from '../js/logic.js';
import { gameState, levelOf, gameDiff, gameSeen, XP } from '../js/game.js';

const settings = normalizeSettings({});
const today = '2026-12-22';
const proj = (id, minDays = [], extra = {}) => ({ id, kind: 'project', t: id, minDays, steps: [], at: Date.parse('2026-12-01T12:00:00'), ...extra });
const run = (o) => gameState({ settings, today, days: [], goals: [], tasks: [], ...o });

test('المستوى: ١٠٠ × المستوى عشان تطلع للي بعده', () => {
  assert.deepEqual(levelOf(0), { level: 1, into: 0, need: 100 });
  assert.deepEqual(levelOf(99), { level: 1, into: 99, need: 100 });
  assert.deepEqual(levelOf(100), { level: 2, into: 0, need: 200 });
  assert.equal(levelOf(4500).level, 10);
  assert.equal(levelOf(4499).level, 9);
});

test('نقط اليوم: كل محطة ليها نقطها، والصلاة مالهاش نقط', () => {
  const p = proj('p', [today]);
  const days = [
    { key: addDays(today, -1), data: { nextp: 'درس' } },
    { key: today, data: { wake: '07:00', npDone: '1', closed: '1', prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true } } },
  ];
  const g = run({ days, goals: [p], active: [p] });
  const ids = g.day.parts.map((x) => x.id);
  assert.ok(ids.includes('wake') && ids.includes('next') && ids.includes('min') && ids.includes('close') && ids.includes('won'));
  assert.ok(!ids.some((x) => /pray|salah/.test(x)));
  const onlyPrayers = run({ days: [{ key: today, data: { prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true } } }] });
  assert.equal(onlyPrayers.xp, 0);
  assert.equal(g.day.total, g.day.parts.reduce((a, x) => a + x.xp, 0));
  assert.ok(g.won);
});

test('المحطات: أول واحدة لسه هي «دلوقتي»، و«وقتك ضيق؟» بيغيّر اسم المحطتين الأخيرتين', () => {
  const p = proj('p');
  const g = run({ days: [{ key: today, data: { wake: '08:00' } }], goals: [p], active: [p] });
  assert.deepEqual(g.stations.map((s) => s.state), ['done', 'now', 'later', 'later', 'later']);
  const r = run({ days: [{ key: today, data: { rescue: true } }], goals: [p], active: [p] });
  assert.deepEqual(r.stations.map((s) => s.name), ['الصحيان', 'الحاجة الجاية', 'الحد الأدنى', 'الصلاة', 'النوم']);
  // من غير مشاريع شغّالة: الحد الأدنى مالوش معنى، ومش بيقف في السكة
  const none = run({ days: [{ key: today, data: {} }] });
  assert.equal(none.stations[2].state, 'none');
  // يوم فات: مفيش «دلوقتي»
  const past = run({ days: [{ key: '2026-12-20', data: {} }], cur: '2026-12-20' });
  assert.ok(!past.stations.some((s) => s.state === 'now'));
});

test('السلسلة: أيام كسبانة ورا بعض، والدرع بيحمي يوم واحد، والنهارده مابيكسرش', () => {
  const start = '2026-12-01';
  const won = [];
  for (let i = 0; i < 7; i += 1) won.push(addDays(start, i)); // ١ لـ ٧ ديسمبر: سلسلة ٧ ودرع
  won.push('2026-12-09', '2026-12-10'); // ٨ فات (الدرع اتصرف)
  const p = proj('p', won);
  const g = run({ today: '2026-12-10', goals: [p], active: [p] });
  assert.equal(g.streak.cur, 9);
  assert.equal(g.streak.shields, 0);
  assert.deepEqual(g.streak.shielded, ['2026-12-08']);
  // ١١ فات ومفيش درع: السلسلة بتتصفّر
  assert.equal(run({ today: '2026-12-12', goals: [p], active: [p] }).streak.cur, 0);
  // النهارده لسه: السلسلة زي ما هي، والشعلة مطفية
  const t = run({ today: '2026-12-11', goals: [p], active: [p] });
  assert.equal(t.streak.cur, 9);
  assert.equal(t.streak.todayWon, false);
  assert.equal(t.streak.best, 9);
});

test('«كسبان» بيتحسب على المشاريع اللي كانت موجودة يومها بس', () => {
  const old = proj('a', ['2026-12-05', today]);
  const fresh = proj('b', [today], { at: Date.parse('2026-12-20T12:00:00') });
  const g = run({ goals: [old, fresh], active: [old, fresh] });
  assert.equal(g.streak.won, 2); // ٥ ديسمبر (b لسه ماكانش موجود) والنهارده
  const missing = run({ goals: [old, proj('c', [], { at: Date.parse('2026-12-20T12:00:00') })], active: [old, proj('c', [], { at: Date.parse('2026-12-20T12:00:00') })] });
  assert.equal(missing.won, false);
});

test('خطوة اتعلّمت من «الخطة» في يوم مالوش ورقة بتجيب نقطها، والشارات بالتقدّم', () => {
  const steps = Array.from({ length: 4 }, (_, i) => ({ id: 's' + i, t: 'خطوة', done: i < 2, doneOn: i < 2 ? '2026-12-15' : undefined }));
  const p = proj('p', [], { steps });
  const g = run({ goals: [p], active: [p] });
  assert.equal(g.xp, 2 * XP.step + XP.min + XP.won);
  const half = g.badges.find((b) => b.id === 'half');
  assert.equal(half.got, true);
  const proj100 = g.badges.find((b) => b.id === 'project');
  assert.deepEqual([proj100.got, proj100.cur, proj100.of], [false, 50, 100]);
  assert.equal(proj100.pct, true);
  assert.equal(g.badges.find((b) => b.id === 'steps25').pct, false);
});

test('لحظة اللعبة: أول مرة مفيش احتفال، وبعدها المحطة اللي نوّرت والنقط والمستوى', () => {
  const p = proj('p');
  const before = run({ days: [{ key: today, data: {} }], goals: [p], active: [p] });
  assert.equal(gameDiff(null, before), null);
  const after = run({ days: [{ key: today, data: { wake: '07:00', closed: '1' } }], goals: [p], active: [p] });
  const d = gameDiff(gameSeen(before), after);
  assert.deepEqual(d.done, ['wake', 'close']);
  assert.equal(d.gain, after.xp - before.xp);
  assert.equal(gameDiff(gameSeen(after), after), null);
});
