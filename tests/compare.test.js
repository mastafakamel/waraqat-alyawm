// المقارنة (compare.js): الأسبوع والشهر قدام اللي قبلهم، من الأيام المتسجلة بس
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, headline, weekLine } from '../js/compare.js';
import { addDays, normalizeSettings, satWeekKeys } from '../js/logic.js';

const T = '2026-12-17'; // خميس
const settings = normalizeSettings({ sleepWake: '07:00' });
/** يوم فيه نوم وصحيان ومزاج وشغل بالساعات. */
const day = ({ sleep = '23:00', wake = '07:00', mood = 3, work = 6, prayers = null } = {}) => ({
  sleep, wake, mood, hrs: Object.fromEntries(Array.from({ length: work }, (_, i) => [String(9 + i), { c: 'work', t: '' }])),
  ...(prayers ? { prayers } : {}),
});
const week = satWeekKeys(T).filter((k) => k <= T);
const before = week.map((k) => addDays(k, -7));
const run = (data, more = {}) => compare({ keys: week, prev: before, read: (k) => data[k], settings, today: T, ...more });
const fill = (keys, x) => Object.fromEntries(keys.map((k) => [k, day(x)]));
const row = (r, id) => r.rows.find((x) => x.id === id);

test('المقارنة: القيمة، واللي قبلها، والفرق بالكلام', () => {
  const r = run({ ...fill(week, { sleep: '23:00', work: 5 }), ...fill(before, { sleep: '01:00', work: 7 }) });
  const sleep = row(r, 'sleep');
  assert.deepEqual([sleep.now, sleep.was, sleep.diff, sleep.trend], ['٨ ساعات', '٦ ساعات', 'أكتر بـ ساعتين', 'better']);
  const work = row(r, 'work');
  assert.deepEqual([work.now, work.was, work.diff, work.trend], ['٥ ساعات', '٧ ساعات', 'أقل بـ ساعتين', 'worse']);
  assert.equal(row(r, 'mood').diff, 'زي اللي قبله');
  assert.equal(headline(r.rows), 'نومك أحسن، وشغلك أقل');
});

test('المقارنة: اليوم الفاضي مابيتحسبش بصفر', () => {
  const r = run({ ...fill(week.slice(0, 3), {}), ...fill(before, {}) });
  assert.equal(row(r, 'work').diff, 'زي اللي قبله');
  assert.equal(row(r, 'work').now, '٦ ساعات');
  assert.deepEqual(r.log, { now: 3, was: 6 });
});

test('المقارنة: أقل من ٣ أيام في أي ناحية مابتتقارنش، وبتتقال بالاسم', () => {
  const r = run({ ...fill(week.slice(0, 2), {}), ...fill(before, {}) });
  assert.deepEqual(r.rows, []);
  assert.ok(r.few.includes('النوم') && r.few.includes('المزاج'));
  assert.equal(headline(r.rows), '');
});

test('المقارنة: النهارده بيدخل في النوم والصحيان بس', () => {
  const data = { ...fill(week, { work: 6 }), ...fill(before, { work: 6 }) };
  data[T] = day({ work: 12, mood: 5, sleep: '01:00', wake: '09:00' });
  const r = run(data);
  assert.equal(row(r, 'work').now, '٦ ساعات');
  assert.equal(row(r, 'mood').diff, 'زي اللي قبله');
  assert.equal(row(r, 'wake').now, '٥ أيام من ٦');
});

test('المقارنة: الصحيان والمزاج', () => {
  const r = run({ ...fill(week, { wake: '07:10', mood: 4 }), ...fill(before, { wake: '10:00', mood: 3 }) });
  assert.deepEqual([row(r, 'wake').now, row(r, 'wake').was, row(r, 'wake').trend], ['٦ أيام من ٦', 'ولا يوم من ٦', 'better']);
  assert.deepEqual([row(r, 'mood').now, row(r, 'mood').was, row(r, 'mood').diff], ['٤ من ٥', '٣ من ٥', 'أكتر']);
  assert.match(headline(r.rows), /صحيانك أظبط/);
});

test('سطر الأسبوع: أول الأسبوع بيتكلم عن اللي فات، وبعد كده عن اللي إحنا فيه', () => {
  const data = { ...fill(week, { work: 5 }), ...fill(before, { work: 7 }), ...fill(before.map((k) => addDays(k, -7)), { work: 4 }) };
  const at = (today) => weekLine({ today, read: (k) => (k <= today ? data[k] : undefined), settings });
  assert.deepEqual([at(T).label, at(T).text, at(T).key], ['الأسبوع ده', 'شغلك أقل', T]);
  const sunday = week[1];
  assert.deepEqual([at(sunday).label, at(sunday).text, at(sunday).key], ['الأسبوع اللي فات', 'شغلك أكتر', before[0]]);
  assert.equal(weekLine({ today: T, read: () => undefined, settings }), null);
});

test('الجملة: لو مفيش فرق بتقول زي بعض، ومفيش أكتر من حاجتين', () => {
  const same = run({ ...fill(week, {}), ...fill(before, {}) });
  assert.equal(headline(same.rows), 'زي اللي قبله تقريباً');
  const lots = run({ ...fill(week, { work: 4, mood: 1, wake: '10:00' }), ...fill(before, { work: 9, mood: 5 }) });
  assert.equal(headline(lots.rows).split('، و').length, 2);
});
