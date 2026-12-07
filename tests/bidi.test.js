// اختبارات «اتجاه»: تقسيم الكلام المخلوط لقطع عربي وإنجليزي (js/bidi.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitRuns, textDir } from '../js/bidi.js';

const ltrOf = (s) => splitRuns(s).filter((r) => r.ltr).map((r) => r.t);

test('اتجاه: الجملة اللي فيها عربي عربي، حتى لو بدأت بإنجليزي', () => {
  assert.equal(textDir('eCIR: أخلّص الموديول التالت'), 'rtl');
  assert.equal(textDir('Call the bank!'), 'ltr');
  assert.equal(textDir('١٢٣ 🏋️'), '');
  assert.equal(textDir(''), '');
});

test('اتجاه: الإنجليزي بأقواسه وأرقامه قطعة واحدة', () => {
  assert.deepEqual(ltrOf('أحل كل أسئلة الـ quiz (25 question) قبل الضهر'), ['quiz (25 question)']);
  assert.deepEqual(ltrOf('آخر السنة: eCIR + English + الحفظ (Q4 Sprint)'), ['eCIR + English', '(Q4 Sprint)']);
});

test('اتجاه: علامات الجملة العربي برّه القطعة', () => {
  assert.deepEqual(ltrOf('eCIR: أخلّص الموديول التالت (Incident Response).'), ['eCIR', '(Incident Response)']);
  assert.deepEqual(ltrOf('أخلّص eCIR module 3 قبل الخميس.'), ['eCIR module 3']);
  assert.deepEqual(ltrOf('(ساعتين) مع Uber'), ['Uber']);
});

test('اتجاه: القوس اللي مالوش زوج جوه القطعة بتاع الجملة', () => {
  assert.deepEqual(ltrOf('الموديول (اللي فيه Lesson 3)'), ['Lesson 3']);
});

test('اتجاه: الكلام كله إنجليزي أو كله عربي قطعة واحدة', () => {
  assert.deepEqual(splitRuns('Call the bank before Thursday!'), [{ t: 'Call the bank before Thursday!', ltr: true }]);
  assert.deepEqual(splitRuns('أراجع الخطوات'), [{ t: 'أراجع الخطوات', ltr: false }]);
  assert.deepEqual(splitRuns('اشتري 3 كتب'), [{ t: 'اشتري 3 كتب', ltr: false }]);
});

test('اتجاه: لما القطع تتجمع ترجع نفس الكلام بالظبط', () => {
  for (const s of ['وEnglish plan ورا خطوة، والنوم', 'https://x.com/a?b=1 ده اللينك', 'x', 'أ', 'eCIR ورا خطوة، وEnglish plan ورا']) {
    assert.equal(splitRuns(s).map((r) => r.t).join(''), s);
  }
});
