// اختبارات تفاصيل العادة (اللي بتتسجل معاها بالمرة: دقايق التمرين، صفحات الورد…) — شغّلها بـ: node --test --test-name-pattern "تفاصيل العادة"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  habitHasDetail, habitNumKey, habitDetailFilled, habitDetailTag, habitAsksDetail, cycleHabit, activeHabits, habitIcon,
} from '../js/logic.js';

// العادات الافتراضية نفسها، عشان لو حد غيّر شكلها الاختبار يقول
const hs = activeHabits({});
const by = (k) => hs.find((h) => h.k === k);
const ex = by('ex'); // تمارين: workout + exm بالدقيقة
const wird = by('wird'); // الورد: wirdp بالصفحة
const azkm = by('azkm'); // أذكار الصبح: من غير تفاصيل
const custom = { k: 'walk', n: 'مشي', numU: 'خطوة' }; // عادة متضافة من الإعدادات بوحدة بس

test('تفاصيل العادة: مين ليها تفاصيل ومفتاح رقمها فين', () => {
  assert.equal(habitHasDetail(ex), true);
  assert.equal(habitHasDetail(wird), true);
  assert.equal(habitHasDetail(custom), true);
  assert.equal(habitHasDetail(azkm), false);
  assert.equal(habitHasDetail(undefined), false);
  assert.equal(habitNumKey(ex), 'exm');
  assert.equal(habitNumKey(wird), 'wirdp');
  assert.equal(habitNumKey(custom), 'hn_walk'); // نفس المفتاح اللي شاشة التفاصيل بتكتب فيه
});

test('تفاصيل العادة: اتسجلت ولا لأ (التمرين يكفي فيه النوع أو الدقايق أو الأرقام)', () => {
  assert.equal(habitDetailFilled({}, ex), false);
  assert.equal(habitDetailFilled({ ext: 'مشي' }, ex), true);
  assert.equal(habitDetailFilled({ exm: 30 }, ex), true);
  assert.equal(habitDetailFilled({ exn: '٤×١٢' }, ex), true);
  assert.equal(habitDetailFilled({ ext: '  ' }, ex), false); // مسافات بس = فاضي
  assert.equal(habitDetailFilled({ wirdp: 10 }, wird), true);
  assert.equal(habitDetailFilled({ exm: 30 }, wird), false); // رقم عادة تانية مايحسبش
  assert.equal(habitDetailFilled({ wird: 2 }, azkm), false);
});

test('تفاصيل العادة: الرقم القصير اللي بيتكتب تحت اسم العادة', () => {
  assert.equal(habitDetailTag({ exm: 45 }, ex), '٤٥د');
  assert.equal(habitDetailTag({ exm: '٣٠' }, ex), '٣٠د'); // اتكتب بالعربي
  assert.equal(habitDetailTag({ wirdp: 10 }, wird), '١٠ص');
  assert.equal(habitDetailTag({ hn_walk: 5000 }, custom), `${(5000).toLocaleString('ar-EG')} خطوة`);
  assert.equal(habitDetailTag({ ext: 'مشي' }, ex), ''); // النوع من غير دقايق: مفيش رقم يتكتب
  assert.equal(habitDetailTag({}, wird), '');
  assert.equal(habitDetailTag({ wird: 2 }, azkm), '');
});

test('تفاصيل العادة: الشاشة بتفتح مع أول «تم» بس، ومش مع كل دوسة', () => {
  // أول دوسة: فاضية ← تم، والتفاصيل فاضية = تفتح
  assert.equal(habitAsksDetail({ ex: 2 }, ex, undefined, cycleHabit(undefined)), true);
  assert.equal(habitAsksDetail({ ex: 2 }, ex, '', 2), true);
  // باقي اللفة (تم ← جزئي ← لأ ← فاضية) = ماتفتحش
  assert.equal(habitAsksDetail({}, ex, 2, cycleHabit(2)), false);
  assert.equal(habitAsksDetail({}, ex, 1, cycleHabit(1)), false);
  assert.equal(habitAsksDetail({}, ex, -1, cycleHabit(-1)), false);
  // التفاصيل متسجلة قبل كده (من الشاشة الكبيرة مثلاً) = ماتفتحش
  assert.equal(habitAsksDetail({ ex: 2, exm: 30 }, ex, '', 2), false);
  // عادة من غير تفاصيل = ماتفتحش أبداً
  assert.equal(habitAsksDetail({ azkm: 2 }, azkm, '', 2), false);
});

test('تفاصيل العادة: أيقونة البلاطة: الافتراضية، وبعدين أيقونة الركن', () => {
  assert.equal(habitIcon(ex), 'dumbbell');
  assert.equal(habitIcon(wird), 'quran'); // مصحف على حامل، مش النجمة (كانت بتبان ترس صغير)
  assert.equal(habitIcon(custom, { icon: 'heart' }), 'heart'); // عادة متضافة: أيقونة ركنها
  assert.equal(habitIcon({ ...custom, icon: 'sun' }, { icon: 'heart' }), 'sun');
  assert.equal(habitIcon(custom), 'check');
});
