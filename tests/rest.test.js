// اختبارات المرحلة د («الباقي»): اتجاهي بيبدأ باللي ماشي، والساعات الجاية بتتقفل، و«مسموحلك X النهارده»،
// و«خطوة لبكرة» من التقرير، والرقم المشكوك فيه بيتعلّم عليه.
// شغّلها لوحدها بـ: node --test tests/rest.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  laterCut, dayHoursFor, allowanceToday, monthEnd, reportNext, nextAt, sleepDoubt, dayLine, dayDigest,
} from '../js/logic.js';
import { directionVerdict, driverOrder } from '../js/direction.js';

test('الباقي: حكم اتجاهي بيبدأ بأحسن حاجة، ومابيخترعش حاجة كويسة', () => {
  const row = (id, name, trend, state = 'ok') => ({ id, name, trend, state, v: 1, prev: 1 });
  const late = { state: 'late', gap: 2, short: 'eCIR', kind: 'steps' };
  // اللي بيتحسن وفي المطلوب الأول
  const v = directionVerdict([late], [row('phone', 'التلفون', 'better', 'over'), row('sleep', 'النوم', 'better')]);
  assert.equal(v.good, 'أحسن حاجة: النوم بيتحسن');
  assert.equal(v.head, 'مش ماشي في معادك'); // الحكم نفسه زي ما هو، بييجي بعد أحسن حاجة
  // التلفون أحسن لما يقل
  assert.equal(directionVerdict([], [row('phone', 'التلفون', 'better', 'over')]).good, 'أحسن حاجة: التلفون بيقل');
  // مفيش حاجة بتتحسن: مشروع في معاده (لو مش كلهم)
  const ok = { state: 'ok', short: 'الإنجليزي', kind: 'steps' };
  assert.equal(directionVerdict([ok, late], [row('work', 'الشغل', 'worse', 'attn')]).good, 'أحسن حاجة: الإنجليزي في معاده');
  // وبعدين حاجة في المطلوب
  assert.equal(directionVerdict([late], [row('prayers', 'الصلاة', 'same')]).good, 'أحسن حاجة: الصلاة في المطلوب');
  // مفيش ولا حاجة: مفيش سطر
  assert.equal(directionVerdict([late], [row('work', 'الشغل', 'worse', 'attn')]).good, '');
});

test('الباقي: «اللي بيحرّكهم» بيتحسن الأول، وبعدين زي ما هو، وبعدين بيبعد، والمش متسجل في الآخر', () => {
  const rows = [
    { id: 'sleep', trend: 'worse', v: 6 }, { id: 'phone', trend: 'better', v: 2 },
    { id: 'work', trend: '', v: null }, { id: 'learn', trend: 'same', v: 1 }, { id: 'prayers', trend: 'better', v: 5 },
  ];
  assert.deepEqual(driverOrder(rows).map((r) => r.id), ['phone', 'prayers', 'learn', 'sleep', 'work']);
  assert.equal(rows[0].id, 'sleep', 'الترتيب على نسخة، مش على الأصل');
});

test('الباقي: الفترة اللي إنت فيها بتبان لحد الساعة الجاية، والباقي يتقفل', () => {
  const order = dayHoursFor(4);
  const slots = [12, 13, 14, 15, 16, 17].flatMap((h) => [{ h, half: 0 }, { h, half: 1 }]);
  const cut = laterCut(slots, 13, order);
  assert.deepEqual(slots[cut], { h: 15, half: 0 }); // ١٣ و١٤ باينين، ومن ٣ العصر مقفول
  assert.equal(laterCut(slots, 16, order), -1); // ١٧ بس اللي بعد ١٦: ساعة واحدة جاية، مفيش حاجة تتقفل
  assert.equal(laterCut(slots, 9, order), 0); // قبل الفترة بساعات: كلها جاية
  // بعد نص الليل: ١ بالليل بعد ١١ في ترتيب اليوم
  const night = [22, 23, 0, 1, 2, 3].flatMap((h) => [{ h, half: 0 }, { h, half: 1 }]);
  assert.deepEqual(night[laterCut(night, 23, order)], { h: 1, half: 0 });
});

test('الباقي: «مسموحلك X النهارده» من اللي فاضل في السقف على الأيام الباقية', () => {
  const base = { budget: 3000, spentBefore: 1000, today: '2026-12-05', end: '2026-12-31' };
  const a = allowanceToday({ ...base, spentToday: 0 });
  assert.equal(a.dLeft, 27);
  assert.equal(a.allow, 74); // ٢٠٠٠ ÷ ٢٧
  assert.equal(a.state, 'ok');
  assert.equal(allowanceToday({ ...base, spentToday: 50 }).left, 24);
  assert.equal(allowanceToday({ ...base, spentToday: 74 }).state, 'full');
  const over = allowanceToday({ ...base, spentToday: 100 });
  assert.equal(over.state, 'over');
  assert.equal(over.left, -26);
  assert.equal(allowanceToday({ ...base, spentBefore: 3200 }).state, 'cap');
  assert.equal(allowanceToday({ ...base, budget: 0 }), null);
  assert.equal(allowanceToday({ ...base, end: '2026-12-01' }), null);
  assert.equal(allowanceToday({ ...base, end: '2026-12-05' }).allow, 2000); // آخر يوم: اللي فاضل كله
  assert.equal(monthEnd('2026-12-05'), '2026-12-31');
  assert.equal(monthEnd('2026-02-10'), '2026-02-28');
  assert.equal(monthEnd('2028-02-01'), '2028-02-29');
});

test('الباقي: «خطوة لبكرة» من التقرير بالشكل الجديد والقديم', () => {
  const fresh = `اليوم في سطرين:
يوم هادي.
خطوة لبكرة:
- إيه: أحفظ صفحة ٤٨٠
- أد إيه: صفحة واحدة
- إمتى: ٩ بالليل
- فين: في المكتب`;
  assert.deepEqual(reportNext(fresh), { what: 'أحفظ صفحة ٤٨٠', amt: 'صفحة واحدة', at: '21:00', where: 'المكتب' });
  const old = `ملاحظة:
نمت بدري.
خطوة لبكرة:
اقفل الموبايل الساعة ١١`;
  assert.deepEqual(reportNext(old), { what: 'اقفل الموبايل الساعة ١١', amt: '', at: '', where: '' });
  assert.equal(reportNext('اللي مشي كويس:\n- الشغل'), null);
  assert.equal(reportNext(''), null);
  assert.equal(nextAt('09:30'), '09:30');
  assert.equal(nextAt('٩:٣٠ م'), '21:30');
  assert.equal(nextAt('8 الصبح'), '08:00');
  assert.equal(nextAt('بدري'), '');
});

test('الباقي: رقم النوم المشكوك فيه بيتكتب جنبه «مش متأكد» في الملخص', () => {
  assert.equal(sleepDoubt({ sleep: '23:30', wake: '07:00' }), '');
  assert.match(sleepDoubt({ sleep: '23:00', wake: '12:30' }), /أكتر من ١٢/);
  assert.match(sleepDoubt({ sleep: '05:00', wake: '06:30' }), /أقل من ٣/);
  assert.match(dayLine('2026-12-04', { sleep: '23:00', wake: '12:30' }), /مش متأكد/);
  assert.doesNotMatch(dayLine('2026-12-04', { sleep: '23:30', wake: '07:00' }), /مش متأكد/);
  assert.match(dayDigest('2026-12-04', { sleep: '23:00', wake: '12:30' }), /المدة 13:30 \(مش متأكد/);
});
