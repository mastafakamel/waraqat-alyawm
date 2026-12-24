// اختبارات الترتيب السلوكي (المرحلة ج): اللي ماشي يتقال الأول، وحاجة واحدة تتعمل دلوقتي، والقفلة بأولوية بكرة.
// شغّلها لوحدها بـ: node --test --test-name-pattern "سلوكي"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dayVerdict, minWon, lateTasks, lateLine, wakeVerdict, wakeLine, wakeStats,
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

test('سلوكي: يومك كسبان لما الحد الأدنى يتعمل في كل مشروع', () => {
  const items = [{ st: { done: true } }, { st: { done: false } }];
  assert.equal(minWon(items), false);
  assert.equal(minWon(items.map(() => ({ st: { done: true } }))), true);
  assert.equal(minWon([]), false); // من غير مشاريع مفيش «كسبان»
});

test('سلوكي: ميعاد الصحيان نص ساعة قبله ونص ساعة بعده', () => {
  assert.equal(wakeVerdict('08:30', '09:00').state, 'on');
  assert.equal(wakeVerdict('09:30', '09:00').state, 'on');
  assert.equal(wakeVerdict('09:31', '09:00').state, 'late');
  assert.equal(wakeVerdict('08:29', '09:00').state, 'early');
  assert.equal(wakeVerdict('', '09:00'), null); // مش متسجل: مفيش حكم
  assert.equal(wakeVerdict('00:10', '23:50').state, 'on'); // حوالين نص الليل
  assert.match(wakeLine('09:45', '09:00').text, /بعد معادك/);
  const days = [{ key: 'a', data: { wake: '09:10' } }, { key: 'b', data: { wake: '11:00' } }, { key: 'c', data: {} }];
  assert.deepEqual(wakeStats(days, ['a', 'b', 'c', 'd'], '09:00'), { on: 1, of: 2, none: 2 });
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
