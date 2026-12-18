import test from 'node:test';
import assert from 'node:assert/strict';
import { cardsOf, parseCards, startRound, journeyProject } from '../js/journey.js';
import { dayEnergy } from '../js/state.js';
import { lifeSummary, normalizeSettings, systemState } from '../js/logic.js';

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

test('اختيار مشروع تاني أو رجوع للمشروع الأساسي لو اتجمّد', () => {
  const sys = { activeChain: { project }, extraActiveProjects: [{ project: { id: 'q' } }] };
  assert.equal(journeyProject(sys, { journeyId: 'q' }).project.id, 'q');
  assert.equal(journeyProject(sys, { journeyId: 'missing' }).project, project);
});

test('الأسبوعين منفصلين من غير بكرة، وأهم حاجة وهدف الشهر والخطوات من بيانات صاحبها', () => {
  const settings = normalizeSettings({ lifeAreas: [{ id: 'work', name: 'شغل', month: '2026-12', monthGoal: ' نتيجة ' }] });
  const goals = [{ id: 'p', p: 'work', kind: 'project', steps: [
    { t: 'قبل', done: true, doneOn: '2026-12-10' }, { t: 'جديد', done: true, doneOn: today },
    { t: 'قديم', done: true }, { t: 'بعد', done: true, doneOn: '2026-12-18' },
  ] }];
  const days = ['2026-12-03', '2026-12-04', '2026-12-10', '2026-12-11', today, '2026-12-18']
    .map(key => ({ key, data: { hrs: { 9: { c: 'learn' } }, top: key } }));
  const sys = systemState(goals, [], settings, { today, days });
  const life = lifeSummary({ settings, goals, today }, sys, days);
  assert.equal(life.areas[0].area.monthGoal, 'نتيجة');
  assert.deepEqual(life.areas[0].weekSteps.map(s => s.t), ['جديد']);
  assert.equal(life.time.total, 2);
  assert.equal(life.priorTime.total, 2);
  assert.equal(life.highlights[0].day, today);
  assert.equal(dayEnergy({ ae: 3, be: 5 }, [['a'], ['b'], ['c']]), 4);
  assert.equal(dayEnergy({}, [['a']]), null);
});
