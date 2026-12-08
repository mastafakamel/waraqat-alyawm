// اختبارات الالتقاط الحر: سطر واحد بيقبل أي حاجة، والتطبيق يقرر تروح فين.
// شغّلها لوحدها بـ: node --test --test-name-pattern "التقاط"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeCapture } from '../js/logic.js';

const T = '2026-12-05';

test('التقاط: الرقم في الأول = مصروف، والتصنيف بالتخمين', () => {
  assert.deepEqual(routeCapture('٧٥ غدا', { today: T }), { kind: 'exp', a: 75, w: 'غدا', c: 'أكل' });
  assert.deepEqual(routeCapture('صرفت 40 اوبر', { today: T }), { kind: 'exp', a: 40, w: 'اوبر', c: 'مواصلات' });
  // وصف مش معروف ← «شخصي» بدل ما يخمّن غلط
  assert.equal(routeCapture('120 حاجات', { today: T }).c, 'شخصي');
});

test('التقاط: كلمة فعل في الأول = مهمة، و«بكرة» بتوديها لبكرة', () => {
  assert.deepEqual(routeCapture('لازم أكلم أحمد', { today: T }), { kind: 'task', t: 'لازم أكلم أحمد', due: T });
  assert.deepEqual(routeCapture('افتكر أبعت الـ CV بكرة', { today: T }), { kind: 'task', t: 'افتكر أبعت الـ CV', due: '2026-12-06' });
  assert.deepEqual(routeCapture('مهمة: الفاتورة', { today: T }), { kind: 'task', t: 'الفاتورة', due: T });
});

test('التقاط: أي حاجة تانية = فكرة، ومفيش حاجة تضيع', () => {
  assert.deepEqual(routeCapture('فكرة: كورس عن Python', { today: T }), { kind: 'idea', t: 'كورس عن Python', c: 'تاني' });
  assert.equal(routeCapture('الناس في الجيم الصبح أقل', { today: T }).kind, 'idea');
  // رقم في النص مش في الأول ← مش مصروف
  assert.equal(routeCapture('اجتماع الساعة 5', { today: T }).kind, 'idea');
});

test('التقاط: النوع اللي اخترته بإيدك بيكسب، والمصروف لازم رقم', () => {
  assert.equal(routeCapture('٧٥ غدا', { today: T, force: 'idea' }).t, '٧٥ غدا');
  assert.equal(routeCapture('كورس جديد', { today: T, force: 'task' }).kind, 'task');
  assert.equal(routeCapture('كورس جديد', { today: T, force: 'exp' }), null);
  assert.equal(routeCapture('اشتريت كتاب ب 90', { today: T, force: 'exp' }).a, 90);
});

test('التقاط: الفاضي مابيتسجلش، وتصنيفاتك إنت بتتحترم', () => {
  assert.equal(routeCapture('   ', { today: T }), null);
  assert.equal(routeCapture('', { today: T }), null);
  assert.equal(routeCapture('75 غدا', { today: T, expCats: ['مطاعم', 'تاني'] }).c, 'مطاعم');
  assert.equal(routeCapture('فكرة حلوة', { today: T, ideaCats: ['شغل', 'حياة'] }).c, 'حياة');
});
