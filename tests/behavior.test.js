// اختبارات الترتيب السلوكي (المرحلة ج): اللي ماشي يتقال الأول، وحاجة واحدة تتعمل دلوقتي، والقفلة بأولوية بكرة.
// شغّلها لوحدها بـ: node --test --test-name-pattern "سلوكي"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dayVerdict, todayFocus, minWon, closeFirst, closeSteps, lateTasks, lateLine, habitsUnlogged,
} from '../js/logic.js';

const hrsOf = (cat, from, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(from + i), { c: cat }]));

test('سلوكي: الحكم بيقول اللي ماشي قبل أكبر فرق', () => {
  // نوم ٧:٣٠ (في المطلوب) وشغل ٣ ساعات بس في يوم خلص
  const v = dayVerdict({ sleep: '23:00', wake: '06:30', hrs: hrsOf('work', 9, 3) }, { isToday: false });
  assert.equal(v.good, 'نمت ٧:٣٠، في المطلوب.');
  assert.ok(v.big.includes('اشتغلت')); // أكبر فرق لسه موجود، بس بعد اللي ماشي
});

test('سلوكي: الشغل اللي وصل المطلوب بيتقال قبل النوم', () => {
  const v = dayVerdict({ sleep: '23:00', wake: '06:30', hrs: hrsOf('work', 8, 8) }, { isToday: false });
  assert.equal(v.good, 'اشتغلت ٨ ساعات، ووصلت المطلوب.');
});

test('سلوكي: مفيش حاجة ماشية يبقى مفيش جملة', () => {
  assert.equal(dayVerdict({}, { isToday: true }).good, '');
  // نوم أقل من المطلوب: مش «ماشي»
  assert.equal(dayVerdict({ sleep: '01:00', wake: '05:00' }, { isToday: false }).good, '');
});

test('سلوكي: حاجة واحدة دلوقتي: أولوية النهارده، وبعدها الحد الأدنى', () => {
  const items = [
    { ch: { project: { id: 'a' } }, st: { done: true } },
    { ch: { project: { id: 'b' } }, st: { done: false } },
  ];
  const dec = { nextp: 'أحفظ صفحة ٤٨٠' };
  assert.deepEqual(todayFocus({ dec, items }), { kind: 'np' });
  // الأولوية اتعملت: الجاية أول مشروع لسه
  assert.equal(todayFocus({ dec, npDone: true, items }).item.ch.project.id, 'b');
  // قرار فاضي (مسافات) مايتحسبش
  assert.equal(todayFocus({ dec: { nextp: '  ' }, items }).kind, 'min');
  // كله اتعمل: مفيش حاجة فوق، و«يومك كسبان» تحت
  const all = items.map((x) => ({ ...x, st: { done: true } }));
  assert.equal(todayFocus({ dec, npDone: true, items: all }), null);
  assert.equal(minWon(all), true);
  assert.equal(minWon(items), false);
  assert.equal(minWon([]), false); // من غير مشاريع مفيش «كسبان»
});

test('سلوكي: القفلة بتطلع الأول من المغرب، وفي الأيام اللي فاتت', () => {
  const today = '2026-12-04';
  assert.equal(closeFirst(today, today, 16), false);
  assert.equal(closeFirst(today, today, 17), true);
  assert.equal(closeFirst(today, today, 2), true); // ٢ بالليل لسه تبع النهارده
  assert.equal(closeFirst(today, today, 5), false); // بعد الفجر يوم جديد
  assert.equal(closeFirst('2026-12-03', today, 10), true);
  assert.equal(closeFirst('2026-12-05', today, 22), false);
});

test('سلوكي: خطوات القفلة بالترتيب: العادات، والمزاج، وأولوية بكرة', () => {
  const left = habitsUnlogged({}, undefined).length > 0;
  assert.deepEqual(closeSteps({}), [...(left ? ['habits'] : []), 'mood', 'nextp']);
  assert.deepEqual(closeSteps({ mood: 3 }).slice(-1), ['nextp']);
  assert.ok(!closeSteps({ mood: 3, nextp: 'صفحة' }).includes('nextp'));
  assert.ok(!closeSteps({ mood: 3, nextp: 'صفحة' }).includes('mood'));
});

test('سلوكي: المتأخرين سطر واحد، والأقدم يترتب الأول', () => {
  const today = '2026-12-04';
  const list = [
    { id: 1, t: 'أ', due: '2026-12-03' },
    { id: 2, t: 'ب', due: today },
    { id: 3, t: 'ج', due: '2026-12-01' },
    { id: 4, t: 'د', due: '2026-12-02', done: true },
  ];
  assert.deepEqual(lateTasks(list, today).map((t) => t.id), [3, 1]);
  assert.equal(lateLine(1), 'مهمة متأخرة، رتّبها في دقيقة');
  assert.equal(lateLine(2), 'مهمتين متأخرين، رتّبهم في دقيقة');
  assert.equal(lateLine(4), '٤ مهام متأخرة، رتّبهم في دقيقة');
});
