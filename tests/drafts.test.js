// اختبارات المسودة: اللي اتكتب في فورم ماتحفظش مايضيعش لما تقفل — شغّلها بـ: node --test --test-name-pattern "مسودة"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftChanged, draftOnClose, draftToRestore, pruneDrafts, DRAFT_DAYS } from '../js/logic.js';

const NOW = Date.UTC(2026, 11, 4, 20);
const DAY = 864e5;

test('مسودة: مفيش تغيير يبقى مفيش مسودة', () => {
  assert.equal(draftChanged({ ietxt: 'فكرة' }, { ietxt: 'فكرة' }), false);
  assert.equal(draftOnClose({ ietxt: 'فكرة' }, { ietxt: 'فكرة' }, false, NOW), null);
});

test('مسودة: كتبت وقفلت بـ × من غير «احفظ» = الكلام بيتحفظ مسودة', () => {
  const d = draftOnClose({ ietxt: 'فكرة' }, { ietxt: 'فكرة وزيادة' }, false, NOW);
  assert.deepEqual(d, { base: { ietxt: 'فكرة' }, vals: { ietxt: 'فكرة وزيادة' }, at: NOW });
});

test('مسودة: «احفظ» أو «امسح» (committed) = مفيش مسودة', () => {
  assert.equal(draftOnClose({ ietxt: '' }, { ietxt: 'جديدة' }, true, NOW), null);
});

test('مسودة: بترجع لما الفورم يفتح بنفس اللي كان فاتح بيه', () => {
  const stored = draftOnClose({ ietxt: 'فكرة' }, { ietxt: 'فكرة وزيادة' }, false, NOW);
  assert.deepEqual(draftToRestore(stored, { ietxt: 'فكرة' }, NOW + 60e3), { ietxt: 'فكرة وزيادة' });
});

test('مسودة: لو الحاجة اتحفظت بشكل تاني من ساعتها، المسودة القديمة ماترجعش فوقها', () => {
  const stored = draftOnClose({ ietxt: 'فكرة' }, { ietxt: 'فكرة وزيادة' }, false, NOW);
  assert.equal(draftToRestore(stored, { ietxt: 'فكرة اتعدلت من مكان تاني' }, NOW), null);
  // ولو اللي اتحفظ هو نفس المسودة، مفيش حاجة ترجع
  assert.equal(draftToRestore(stored, { ietxt: 'فكرة وزيادة' }, NOW), null);
});

test('مسودة: فورم جديد فاضي بيرجّع اللي اتكتب فيه', () => {
  const stored = draftOnClose({ fltname: '', fltwhy: '' }, { fltname: 'كورس جديد', fltwhy: '' }, false, NOW);
  assert.deepEqual(draftToRestore(stored, { fltname: '', fltwhy: '' }, NOW), { fltname: 'كورس جديد', fltwhy: '' });
});

test(`مسودة: أقدم من ${DRAFT_DAYS} أيام بتتشال`, () => {
  const old = draftOnClose({ a: '' }, { a: 'x' }, false, NOW - (DRAFT_DAYS + 1) * DAY);
  const fresh = draftOnClose({ a: '' }, { a: 'y' }, false, NOW - DAY);
  assert.equal(draftToRestore(old, { a: '' }, NOW), null);
  assert.deepEqual(Object.keys(pruneDrafts({ old, fresh, bad: null }, NOW)), ['fresh']);
});
