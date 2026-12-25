import test from 'node:test';
import assert from 'node:assert/strict';
import { cardsOf, parseCards, startRound } from '../js/journey.js';
import { dayEnergy } from '../js/state.js';

const today = '2026-12-17';
const lines = 'one | واحد | One note.\ntwo | اتنين\nthree | تلاتة\nfour | أربعة';
const project = { id: 'p', words: parseCards(lines).cards };

test('كل كلمة مرة واحدة، والمثال اختياري، ورسالة الخطأ بتحدد السطر', () => {
  assert.equal(cardsOf(project).length, 4);
  assert.equal(project.words[0].example, 'One note.');
  assert.equal(parseCards(lines + '\nONE | رقم').error, 5);
  assert.equal(parseCards('foo | bar\n\nwrong').error, 3);
  assert.equal(parseCards('foo | ').error, 1);
  assert.equal(parseCards('foo | bar | baz | other').error, 1);
  assert.deepEqual(cardsOf({ words: [null, { term: 1 }] }), []);
});

test('التعديل يحافظ على التقدّم لو المعنى ما اتغيرش', () => {
  const done = project.words.map(c => ({ ...c, doneOn: today, reviewedAt: 23 }));
  const { cards } = parseCards('one | واحد | One day.\ntwo | اثنين', done);
  assert.equal(cards[0].doneOn, today);
  assert.equal(cards[0].reviewedAt, 23);
  assert.ok(!cards[1].doneOn);
});

test('جولة محدودة، اختيارات مختلفة فيها الإجابة، والجولة الجديدة بتكمّل الناقص', () => {
  const first = startRound(project, 3);
  assert.equal(first.questions.length, 3);
  for (const q of first.questions) {
    assert.equal(new Set(q.choices).size, 3);
    assert.ok(q.choices.includes(q.meaning));
  }
  assert.equal(startRound(project, 1).questions.length, 1);
  const words = project.words.map((c, i) => i < 3 ? { ...c, doneOn: today } : c);
  const last = startRound({ words }, 3);
  assert.deepEqual(last.questions.map(q => q.term), ['four']);
  assert.equal(last.review, false);
  const review = startRound({ words: words.map((c, i) => ({ ...c, doneOn: today, reviewedAt: 8 - i })) }, 1);
  assert.equal(review.review, true);
  assert.equal(review.questions[0].term, 'four');
  assert.deepEqual(startRound({ words: words.slice(0, 1) }, 1).questions[0].choices, ['واحد']);
  assert.equal(project.words[0].doneOn, undefined);
});

test('طاقة اليوم = متوسط الفترات اللي اتسجلت بس', () => {
  assert.equal(dayEnergy({ ae: 3, be: 5 }, [['a'], ['b'], ['c']]), 4);
  assert.equal(dayEnergy({}, [['a']]), null);
});

globalThis.document = globalThis.window = { addEventListener() {} };
const { playHtml, wordsRow, wordsSheet } = await import('../js/views/journey.js');

test('صف «كلمات المشروع»: من غير كلمات بيفتح الإضافة، وبكلمات بيفتح الجولة', () => {
  assert.match(wordsRow({ id: 'p' }), /data-act="jredit" data-id="p"[\s\S]*ضيف كلمات/);
  assert.match(wordsRow(project), /data-act="jrwords" data-id="p"[\s\S]*فاضل ٤ من ٤/);
  assert.match(wordsRow({ ...project, words: project.words.map(c => ({ ...c, doneOn: today })) }), /راجعت الـ ٤/);
});

test('الجولة: البداية، والسؤال، والمعنى الغلط، والنهاية، والكلام اللي جاي من بره بيتأمّن', () => {
  assert.match(playHtml(project, null), /فاضل ٤ من ٤[\s\S]*data-act="jrbegin" data-v="3"[\s\S]*كلمة واحدة بس/);
  const round = startRound(project, 3);
  assert.match(playHtml(project, round), /تحدّي الكلمات، ١ من ٣[\s\S]*data-act="jranswer"/);
  assert.match(playHtml(project, { ...round, wrong: 0 }), /class="miss"[\s\S]*جرّب معنى تاني/);
  assert.match(playHtml(project, { ...round, index: 3 }), /راجعت ٣ كلمات[\s\S]*data-act="jrstop"/);
  // جولة مشروع تاني مابتظهرش هنا
  assert.match(playHtml(project, { ...round, gid: 'q' }), /data-act="jrbegin"/);
  const bad = { id: 'x', t: '<b>', words: [{ term: '<i>', meaning: '"' }] };
  assert.doesNotMatch(playHtml(bad, startRound(bad, 1)) + playHtml(bad, null) + wordsSheet(bad).body, /<bdi><[ib]>/);
});
