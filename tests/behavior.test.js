// اختبارات الترتيب السلوكي (المرحلة ج): اللي ماشي يتقال الأول، وحاجة واحدة تتعمل دلوقتي، والقفلة بأولوية بكرة.
// شغّلها لوحدها بـ: node --test --test-name-pattern "سلوكي"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dayVerdict, todayFocus, minWon, closeFirst, closeSteps, lateTasks, lateLine, habitsUnlogged,
  nextAction, nextDoneLabel, tomorrowProposal, shiftHHMM, wakeVerdict, wakeLine, wakeStats,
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

test('سلوكي: خطوات القفلة بالترتيب: بكرة الأول، وبعده المزاج، وبعده العادات', () => {
  const left = habitsUnlogged({}, undefined).length > 0;
  assert.deepEqual(closeSteps({}), ['nextp', 'mood', ...(left ? ['habits'] : [])]);
  assert.deepEqual(closeSteps({ mood: 3 })[0], 'nextp');
  assert.ok(!closeSteps({ mood: 3, nextp: 'صفحة' }).includes('nextp'));
  assert.ok(!closeSteps({ mood: 3, nextp: 'صفحة' }).includes('mood'));
});

const proj = (id, extra = {}) => ({ id, t: `مشروع ${id}`, kind: 'project', steps: [{ id: `${id}1`, t: `خطوة ${id}`, done: false }], ...extra });
const item = (p, done = false, tg = null) => ({ ch: { project: p }, st: { done }, tg: tg || { custom: '', step: p.steps.find((s) => !s.done) || null, task: null } });

test('سلوكي: الحاجة الجاية واحدة: الأولوية المعتمدة، وبعدها المهمة المستعجلة، وبعدها المشروع', () => {
  const a = proj('a', { pri: true });
  const items = [item(a), item(proj('b'))];
  const dec = { nextp: 'راجع إعلان وظيفة', npAmt: '٤٥ دقيقة', npAt: '09:00', npWhere: 'المكتب' };
  // أولوية ميعادها ٩ الصبح لسه ظاهرة حتى لو الساعة ٢ الضهر: الدالة مابتبصش على الساعة خالص
  assert.equal(nextAction({ dec, items }).kind, 'np');
  assert.equal(nextAction({ dec, items }).what, 'راجع إعلان وظيفة');
  // خلصت: بتختفي، والجاية مهمة مستعجلة لو فيه
  const tasks = [{ id: 7, t: 'ادفع الفاتورة', pri: true }, { id: 8, t: 'عادية' }];
  assert.deepEqual(nextAction({ dec, npDone: true, tasks, items }).kind, 'task');
  // مهمة من غير أولوية مش مستعجلة
  assert.equal(nextAction({ dec, npDone: true, tasks: [{ id: 8, t: 'عادية' }], items }).kind, 'step');
  const st = nextAction({ npDone: true, items });
  assert.equal(st.gid, 'a');
  assert.equal(st.flag, true);
  assert.equal(st.what, 'خطوة a');
  // الحد الأدنى في المشروع الأول اتعمل: الجاي التاني
  assert.equal(nextAction({ items: [item(a, true), item(proj('b'))] }).gid, 'b');
  // حد أدنى مكتوب
  assert.equal(nextAction({ items: [item(a, false, { custom: '١٠ دقايق', step: null, task: null })] }).kind, 'min');
  assert.equal(nextAction({ items: [item(a, true)] }), null);
  assert.equal(nextDoneLabel({ kind: 'min' }), 'عملت الحد الأدنى');
});

test('سلوكي: اقتراح بكرة من الخطوة الجاية، ونص ساعة بعد ميعاد الصحيان، وآخر مكان', () => {
  const p = proj('a', { pri: true });
  const pr = tomorrowProposal({ items: [item(p, true)], settings: { sleepWake: '08:45' }, lastWhere: 'المكتب' });
  assert.equal(pr.what, 'خطوة a');
  assert.equal(pr.at, '09:15');
  assert.equal(pr.where, 'المكتب');
  assert.equal(tomorrowProposal({ items: [], settings: {} }), null);
  assert.equal(shiftHHMM('23:50', 30), '00:20');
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
