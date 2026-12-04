// اختبارات أجزاء المجال (شغل على حاجة وبعدها شغل على حاجة تانية) — شغّلها بـ: node --test --test-name-pattern "أجزاء"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  partKey, daySlots, slotBlocks, catParts, recentPartNames, partsToWorkRows, timeByCat, applySpan, halfSpan, packHour,
} from '../js/logic.js';

// مثال مصطفى: من ٩ لـ ١٠ «ورقة اليوم»، ومن ١٠ لـ ١١ «eCIR». كل واحد اتسجل بالمدة (ساعة)،
// فالملاحظة في أول نص ساعة بس، والنص التاني من غير ملاحظة.
const twoParts = { hrs: { 9: { c: 'work', t: 'ورقة اليوم' }, 10: { c: 'work', t: 'eCIR' } } };

test('أجزاء: اسم الجزء من غير مسافات زيادة والإنجليزي صغير', () => {
  assert.equal(partKey('  eCIR  '), 'ecir');
  assert.equal(partKey('ورقة   اليوم'), 'ورقة اليوم');
  assert.equal(partKey(undefined), '');
});

test('أجزاء: ملاحظة جديدة بتبدأ بلوك جديد حتى لو نفس المجال', () => {
  const slots = daySlots(twoParts);
  const at = (h, half) => slots.findIndex((s) => s.h === h && s.half === half);
  const b = slotBlocks(slots);
  assert.deepEqual(b[at(9, 0)], b[at(9, 1)]);
  assert.equal(b[at(9, 0)].name, 'ورقة اليوم');
  assert.notEqual(b[at(10, 0)].id, b[at(9, 0)].id);
  assert.deepEqual(b[at(10, 1)], { id: b[at(10, 0)].id, name: 'eCIR' });
});

test('أجزاء: السطر الفاضي والمجال التاني بيقطعوا البلوك، ونفس الاسم مابيقطعش', () => {
  const b = slotBlocks([
    { c: 'work', t: 'eCIR' }, { c: 'work', t: 'ecir' }, // نفس الاسم: نفس البلوك
    { c: '', t: '' }, { c: 'work', t: '' }, // فاضي في النص، وبعده شغل من غير اسم: بلوك جديد اسمه ''
    { c: 'learn', t: '' }, { c: 'work', t: '' },
  ]);
  assert.deepEqual(b.map((x) => x.id), [0, 0, -1, 1, 2, 3]);
  assert.deepEqual(b.map((x) => x.name), ['eCIR', 'eCIR', '', '', '', '']);
});

test('أجزاء: الشغل بيتقسم ساعة «ورقة اليوم» وساعة «eCIR» والمجموع زي تاب الوقت', () => {
  assert.deepEqual(catParts(twoParts, 'work'), [{ name: 'ورقة اليوم', hours: 1 }, { name: 'eCIR', hours: 1 }]);
  const sum = catParts(twoParts, 'work').reduce((a, x) => a + x.hours, 0);
  assert.equal(sum, timeByCat(twoParts).by.work);
});

test('أجزاء: نفس الاسم في مكانين في اليوم بيتجمع، والكبير الأول', () => {
  const day = { hrs: {
    9: { c: 'work', t: 'eCIR' },
    10: { c: 'work', t: 'إيميلات', b: { c: 'work', t: '' } }, // ساعة مقسومة بنفس المجال
    11: { c: 'learn', t: 'إنجليزي' },
    12: { c: 'work', t: 'ECIR ' },
    13: { c: 'work' },
  } };
  assert.deepEqual(catParts(day, 'work'), [{ name: 'eCIR', hours: 3 }, { name: 'إيميلات', hours: 1 }]);
  assert.deepEqual(catParts(day, 'learn'), [{ name: 'إنجليزي', hours: 1 }]);
});

test('أجزاء: شغل من غير ملاحظة خالص جزء واحد اسمه فاضي، واليوم الفاضي مفيهوش أجزاء', () => {
  assert.deepEqual(catParts({ hrs: { 9: { c: 'work' }, 10: { c: 'work' } } }, 'work'), [{ name: '', hours: 2 }]);
  assert.deepEqual(catParts({}, 'work'), []);
  assert.deepEqual(catParts({ hrs: { 9: { c: 'work', t: 'x' } } }, 'learn'), []);
});

test('أجزاء: النص ساعة التاني ليه ملاحظته بيبدأ جزء من نص الساعة', () => {
  const day = { hrs: { 9: { c: 'work', t: 'ورقة اليوم', b: { c: 'work', t: 'eCIR' } }, 10: { c: 'work' } } };
  assert.deepEqual(catParts(day, 'work'), [{ name: 'eCIR', hours: 1.5 }, { name: 'ورقة اليوم', hours: 0.5 }]);
});

test('أجزاء: الأسماء المقترحة من النهارده الأول، وبعدين الأيام اللي فاتت، وبعدين التصنيفات، من غير تكرار', () => {
  const old = { hrs: { 9: { c: 'work', t: 'ECIR' }, 10: { c: 'work', t: 'اجتماع' }, 11: { c: 'learn', t: 'قرآن' } } };
  const names = recentPartNames([twoParts, old], 'work', ['اجتماع', 'تقارير', ''], 6);
  assert.deepEqual(names, ['ورقة اليوم', 'eCIR', 'اجتماع', 'تقارير']);
  assert.deepEqual(recentPartNames([twoParts, old], 'learn'), ['قرآن']);
  assert.equal(recentPartNames([twoParts, old], 'work', ['a', 'b', 'c'], 3).length, 3);
});

test('أجزاء: النقل لتصنيفات الشغل، ولو أكتر من ٤ الرابع «باقي الشغل»', () => {
  assert.deepEqual(partsToWorkRows(catParts(twoParts, 'work')), [{ p: 'ورقة اليوم', h: 1 }, { p: 'eCIR', h: 1 }]);
  const five = ['a', 'b', 'c', 'd', 'e'].map((name, i) => ({ name, hours: 5 - i }));
  assert.deepEqual(partsToWorkRows(five), [{ p: 'a', h: 5 }, { p: 'b', h: 4 }, { p: 'c', h: 3 }, { p: 'باقي الشغل', h: 3 }]);
  assert.deepEqual(partsToWorkRows([]), []);
});

// ---------- الاسم الجديد بياخد المدة اللي اخترتها بالظبط ----------
// سجّل مدة بمجال وملاحظة (زي شاشة النص ساعة)، و«فرشاة» = مجال من غير ما الملاحظات تتغيّر.
const span = (hrs, h, half, n, c, note) => applySpan(hrs, halfSpan(h, half, n), c, note);
const brush = (hrs, h, half, c) => applySpan(hrs, [[h, half]], c, null);
const work = (hrs) => catParts({ hrs }, 'work');

test('أجزاء: حالة مصطفى: اسم جديد في نص جزء مابياخدش باقيه', () => {
  // بيانات ٤ ديسمبر بالظبط: «ورقة اليوم» ساعة ونص من ١٢:٣٠، وبعدها «اسنؤ» نص ساعة من ١
  let hrs = { 12: { c: 'deen', t: 'قهوه وصلاه الجمعه' } };
  hrs = span(hrs, 12, 1, 3, 'work', 'تعديل علي ورقه اليوم');
  hrs = span(hrs, 13, 0, 1, 'work', 'اسنؤ');
  assert.deepEqual(work(hrs), [{ name: 'تعديل علي ورقه اليوم', hours: 1 }, { name: 'اسنؤ', hours: 0.5 }]);
  // ونفس الكلام لو الأول اتسجل ساعة، وبعدين ١:٣٠ اتلوّنت بالفرشاة
  let b = span({}, 12, 1, 2, 'work', 'ورقة اليوم');
  b = brush(b, 13, 1, 'work');
  b = span(b, 13, 0, 1, 'work', 'اسنؤ');
  assert.deepEqual(work(b), [{ name: 'ورقة اليوم', hours: 1 }, { name: 'اسنؤ', hours: 0.5 }]);
});

test('أجزاء: مثال ٩–١٠ وبعده ١٠–١٠:٣٠ بيفضل ساعة ونص ساعة', () => {
  let hrs = span({}, 9, 0, 2, 'work', 'eCIR');
  hrs = span(hrs, 10, 0, 1, 'work', 'اجتماع');
  assert.deepEqual(work(hrs), [{ name: 'eCIR', hours: 1 }, { name: 'اجتماع', hours: 0.5 }]);
});

test('أجزاء: مسح نص ساعة أو مجال تاني في نص الجزء مابيضيّعش اسم اللي بعده', () => {
  const a = span({}, 9, 0, 4, 'work', 'eCIR'); // ٩ لـ ١١
  assert.deepEqual(work(span(a, 10, 0, 1, '', '')), [{ name: 'eCIR', hours: 1.5 }]); // «امسح» في الشاشة
  assert.deepEqual(work(brush(a, 10, 0, 'deen')), [{ name: 'eCIR', hours: 1.5 }]); // الفرشاة بمجال تاني
  assert.deepEqual(work(span(a, 10, 0, 1, 'deen', 'صلاة')), [{ name: 'eCIR', hours: 1.5 }]);
});

test('أجزاء: تغيير الاسم من أول سطر في الجزء بيغيّر اسم الجزء كله', () => {
  const a = span({}, 9, 0, 4, 'work', 'اسنؤ');
  assert.deepEqual(work(span(a, 9, 0, 1, 'work', 'eCIR')), [{ name: 'eCIR', hours: 2 }]);
  // واسم لجزء ماكانش ليه اسم من أوله بيسمّيه كله
  const none = span({}, 9, 0, 4, 'work', '');
  assert.deepEqual(work(span(none, 9, 0, 1, 'work', 'eCIR')), [{ name: 'eCIR', hours: 2 }]);
});

test('أجزاء: ملاحظة النص التاني من الساعة بتفضل في النص التاني', () => {
  assert.deepEqual(packHour({ c: 'work' }, { c: 'work', t: 'eCIR' }), { c: 'work', b: { c: 'work', t: 'eCIR' } });
  assert.deepEqual(packHour({ c: 'work', t: 'x' }, { c: 'work' }), { c: 'work', t: 'x' }); // دي ساعة كاملة عادي
  assert.deepEqual(packHour({ c: 'work', t: 'x' }, { c: 'work', t: 'x' }), { c: 'work', t: 'x' });
});
