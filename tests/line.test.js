import test from 'node:test';
import assert from 'node:assert/strict';
import {
  minsOn, slotOn, slotsBetween, runSlots, runLong, runOpen, nightAt, isNight, gapBefore, longerAway, sleepGuess, clock, spanText,
  dayLine, lineChoices, nextLine, isHeavy, maybeDone, runCat, boxState, lineNote, lineSub, safeUrl, linkWord,
  closeInProject, reopenInProject, emptyRuns, wasAway,
} from '../js/line.js';
import { applySpan, undoHours, addDays } from '../js/logic.js';

const K = '2026-12-24';
const Y = addDays(K, -1);
const at = (key, hhmm) => new Date(`${key}T${hhmm}:00`).getTime();
const steps = (done, of) => Array.from({ length: of }, (_, i) => ({ id: `s${i + 1}`, t: `فيديو ${i + 1}`, done: i < done, ...(i < done ? { doneOn: '2026-12-01' } : {}) }));
const course = (done = 9) => ({ id: 'p1', kind: 'project', t: 'الكورس', steps: steps(done, 25) });
const book = () => ({ id: 'p2', kind: 'project', t: 'القراية', steps: [{ id: 'b1', t: 'فصل ٥', done: false }] });
const ch = (...ps) => ps.map((project) => ({ project, openTasks: [] }));
const store = (o) => (k) => o[k] || {};
const line = (o, ps = [course(), book()], more = {}) => dayLine({ key: K, dataOf: store(o), chains: ch(...ps), goals: ps, ...more });
/** بيلوّن الأنصاص الفاضية زي main.js بالظبط: صفحة صفحة، والاسم على أول كل جزء. */
function paint(days, slots, c, note) {
  const next = structuredClone(days);
  for (const r of emptyRuns(slots, store(days))) {
    next[r.key] = { ...next[r.key], hrs: applySpan(next[r.key]?.hrs || {}, r.list, c, note) };
  }
  return next;
}

test('الدقايق من نص الليل بتاع اليوم: بعد نص الليل بتكمّل، وامبارح بالسالب', () => {
  assert.equal(minsOn(at(K, '13:40'), K), 820);
  assert.equal(minsOn(at(addDays(K, 1), '01:30'), K), 1530);
  assert.equal(minsOn(at(Y, '23:00'), K), -60);
  assert.equal(clock(-60), '١١ م');
  assert.equal(clock(1530), '١:٣٠ ص');
  assert.equal(clock(605, true), '١٠:٠٥');
  assert.equal(spanText(5), 'ساعتين ونص');
  assert.equal(spanText(1), 'نص ساعة');
});

test('قبل ٤ الفجر بيتكتب في صفحة امبارح، وبعدها في صفحة النهارده', () => {
  assert.deepEqual(slotOn(1410, K), { key: K, h: 23, half: 1 });
  assert.deepEqual(slotOn(1440 + 210, K), { key: K, h: 3, half: 1 });
  assert.deepEqual(slotOn(1440 + 240, K), { key: addDays(K, 1), h: 4, half: 0 });
  assert.deepEqual(slotOn(150, K), { key: Y, h: 2, half: 1 });
});

test('بدأت قبل نص الليل وخلّصت بعده: كله في صفحة نفس اليوم', () => {
  const xs = runSlots({ at: at(K, '23:40') }, at(addDays(K, 1), '00:35'), K);
  assert.deepEqual(xs, [{ key: K, h: 23, half: 1 }, { key: K, h: 0, half: 0 }]);
});

test('بدأت ٣:٣٠ الفجر وخلّصت بعد ٤: نص في صفحة امبارح ونص في صفحة النهارده', () => {
  const xs = runSlots({ at: at(K, '03:30') }, at(K, '04:35'), Y);
  assert.deepEqual(xs.map((x) => [x.key, x.h, x.half]), [[Y, 3, 1], [K, 4, 0]]);
});

test('الوقت: أقرب عدد أنصاص ساعات، وأقل حاجة نص ساعة، ولو قلت المدة بتتاخد هي', () => {
  const run = { at: at(K, '13:40') };
  assert.equal(runSlots(run, at(K, '13:44'), K).length, 1);
  assert.equal(runSlots(run, at(K, '14:30'), K).length, 2);
  assert.equal(runSlots(run, at(K, '19:00'), K, { minutes: 60 }).length, 2);
  assert.equal(runLong(run, at(K, '15:40')), false);
  assert.equal(runLong(run, at(K, '15:41')), true);
});

test('الأنصاص اللي متسجلة بتفضل زي ما هي، والاسم بيتكتب على كل جزء، و«رجّع» بيمسح اللي اتكتب بس', () => {
  const days = { [K]: { hrs: { 14: { c: 'deen', t: '', b: { c: '', t: '' } } } } };
  const slots = slotsBetween(13 * 60 + 30, 15 * 60 + 30, K);
  const next = paint(days, slots, 'learn', 'الكورس');
  assert.deepEqual(emptyRuns(slots, store(days)).map((r) => r.list), [[[13, 1]], [[14, 1], [15, 0]]]);
  assert.equal(next[K].hrs[14].c, 'deen');
  assert.deepEqual(next[K].hrs[14].b, { c: 'learn', t: 'الكورس' });
  // بعد التسجيل كتب ساعة تانية بإيده: «رجّع» مابيلمسهاش
  const later = { ...next[K].hrs, 18: { c: 'work', t: '' } };
  const back = undoHours(days[K].hrs, next[K].hrs, later);
  assert.equal(back[14].c, 'deen');
  assert.equal(back[13], undefined);
  assert.equal(back[18].c, 'work');
});

test('ملاحظة من غير مجال مش بتتمسح من «خلصته»', () => {
  const days = { [K]: { hrs: { 13: { c: '', t: 'كلمت أحمد' } } } };
  const next = paint(days, slotsBetween(780, 840, K), 'learn', 'الكورس');
  assert.equal(next[K].hrs[13].t, 'كلمت أحمد');
  assert.equal(next[K].hrs[13].b.c, 'learn');
});

test('ميعاد القفلة: ١٤ ساعة بعد الصحيان، بين ٩ و٢، ومن غير صحيان ٩', () => {
  assert.equal(nightAt('07:00'), 1260);
  assert.equal(nightAt('10:00'), 1440);
  assert.equal(nightAt('14:00'), 1560);
  assert.equal(nightAt(''), 1260);
  assert.equal(isNight({ wake: '10:00' }, K, { today: K, now: 1380 }), false);
  assert.equal(isNight({}, Y, { today: K, now: 600 }), true);
});

test('الفجوة: من ساعة لـ ٣ بتتسأل، والأقل لأ، والأكتر بتتلوّن بالإيد، وقبل الصحيان مش فجوة', () => {
  const d = { wake: '10:00', hrs: { 9: { c: 'sleep', t: '' }, 10: { c: 'health', t: '' } } };
  assert.deepEqual(gapBefore(d, 815), { from: 660, to: 810, n: 5, many: false });
  assert.equal(gapBefore(d, 695), null);
  assert.equal(gapBefore(d, 900).many, true);
  assert.equal(gapBefore({ hrs: {} }, 900), null);
  assert.deepEqual(gapBefore({ wake: '10:00', hrs: {} }, 725), { from: 600, to: 720, n: 4, many: false });
});

test('تقدير النوم: من أطول غيبة عن الورقة، وإلا من مواعيد الأيام اللي فاتت', () => {
  const a = longerAway(null, at(K, '02:25'), at(K, '10:05'), K);
  assert.ok(a);
  assert.equal(longerAway(null, at(K, '11:00'), at(K, '12:30'), K), null);
  assert.equal(longerAway(a, at(K, '11:00'), at(K, '15:00'), K), a);
  assert.deepEqual(sleepGuess({ away: a, key: K, now: 605 }), { s: 150, w: 600, src: 'away' });
  const days = [1, 2, 3].map((n) => ({ key: addDays(K, -n), data: { sleep: '02:00', wake: '10:30' } }));
  assert.deepEqual(sleepGuess({ key: K, now: 700, days }), { s: 120, w: 630, src: 'days' });
  assert.deepEqual(sleepGuess({ key: K, now: 700, days: [{ key: Y, data: { sleep: '23:30', wake: '07:00' } }] }), { s: -30, w: 420, src: 'days' });
});

test('السطر: اللي اخترته امبارح الأول، ومربوط بالخطوة نفسها حتى لو اسمها اتغيّر', () => {
  const o = { [Y]: { nextp: 'فيديو ١٠', npGid: 'p1', npSid: 's10', npWhen: 'work', closed: '1' } };
  const l = line(o);
  assert.equal(l.s, 's10');
  assert.equal(l.t, 'فيديو 10');
  assert.equal(l.src, 'pick');
  assert.equal(lineNote(l), 'اخترته امبارح: لما أوصل الشغل');
  assert.deepEqual([l.n, l.of], [9, 25]);
});

test('من غير اختيار: اقتراح من أول مشروع، ومابيقولش «اخترته»', () => {
  const l = line({});
  assert.equal(l.src, 'sug');
  assert.equal(lineNote(l), 'اقتراح من «الكورس»');
  assert.equal(lineNote(line({}, undefined, { away: true })), 'وقفنا هنا');
});

test('الكلام القديم من غير رقم بيتعرف باسم الخطوة، والكلام الحر بيفضل حر', () => {
  assert.equal(line({ [Y]: { nextp: 'فيديو 10' } }).s, 's10');
  const free = line({ [Y]: { nextp: 'أكلم أحمد' } });
  assert.deepEqual([free.t, free.g, free.s, free.of], ['أكلم أحمد', '', '', 0]);
  assert.equal(line({ [Y]: { nextp: 'أكلم أحمد' }, [K]: { npDone: '1', ln: { t: 'أكلم أحمد' } } }).done, true);
});

test('خطوة امبارح خلصت من بالليل: السطر بيبقى اللي بعدها كاقتراح', () => {
  const l = line({ [Y]: { nextp: 'فيديو 9', npGid: 'p1', npSid: 's9' } });
  assert.deepEqual([l.s, l.src], ['s10', 'sug']);
});

test('علّمت الخطوة من «الخطة»: السطر خلص، ومابيطلبش نفس الفيديو تاني', () => {
  const g = course();
  g.steps[9] = { ...g.steps[9], done: true, doneOn: K };
  assert.equal(line({ [Y]: { nextp: 'فيديو 10', npGid: 'p1', npSid: 's10' } }, [g]).done, true);
  assert.equal(line({}, [g]).done, true);
});

test('«سطر تاني» بيغلب، و«عملت حتة» بيخلّيه «مكانك محفوظ» بكرة كمان', () => {
  const l = line({ [K]: { ln: { t: 'فصل ٥', g: 'p2', s: 'b1', sw: 1 } } });
  assert.deepEqual([l.s, lineNote(l)], ['b1', 'القراية']);
  const part = { t: 'فيديو 10', g: 'p1', s: 's10', part: 1 };
  assert.equal(line({ [K]: { ln: part } }).part, true);
  assert.equal(line({ [Y]: { ln: part } }).part, true);
  assert.equal(line({ [Y]: { ln: { ...part, s: 's3' } } }).part, false);
});

test('سطر بكرة: اللي كتبته، وإلا اللي لسه ماخلصش، وإلا اللي بعده', () => {
  const ps = [course(), book()];
  const o = { chains: ch(...ps), goals: ps };
  const open = line({}, ps);
  assert.equal(nextLine({ day: {}, line: open, ...o }).s, 's10');
  assert.equal(nextLine({ day: { nextp: 'فصل ٥', npGid: 'p2', npSid: 'b1' }, line: open, ...o }).s, 'b1');
  const g = course(10);
  g.steps[9].doneOn = K;
  const done = line({ [K]: { npDone: '1', ln: { t: 'فيديو 10', g: 'p1', s: 's10' } } }, [g, book()]);
  assert.equal(nextLine({ day: {}, line: done, chains: ch(g, book()), goals: [g, book()] }).s, 's11');
  assert.deepEqual(lineChoices(ch(...ps)).map((x) => x.s), ['s10', 'b1']);
  assert.deepEqual(lineChoices(ch(course())).map((x) => x.s), ['s10', 's11', 's12']);
  assert.deepEqual(lineChoices(ch(course()), 's10').map((x) => x.s), ['s11', 's12', 's13']);
});

test('مشروع من غير خطوات: مهمة مربوطة، وإلا الحد الأدنى المكتوب', () => {
  const p = { id: 'p3', t: 'إنجليزي', min: '١٠ دقايق سماع' };
  assert.equal(dayLine({ key: K, dataOf: store({}), chains: [{ project: p, openTasks: [] }], goals: [p] }).t, '١٠ دقايق سماع');
  const l = dayLine({ key: K, dataOf: store({}), chains: [{ project: p, openTasks: [{ id: 't1', t: 'درس' }] }], goals: [p] });
  assert.deepEqual([l.t, l.k], ['درس', 't1']);
  assert.equal(dayLine({ key: K, dataOf: store({}), chains: [], goals: [] }), null);
});

test('«تقيل شوية؟» بعد ليلتين تأجيل ورا بعض، مش ليلة واحدة، ومش بعد حتة اتعملت', () => {
  const pick = { nextp: 'فيديو 10', npGid: 'p1', npSid: 's10' };
  const o = { [Y]: pick, [addDays(K, -2)]: pick, [addDays(K, -3)]: pick };
  assert.equal(isHeavy(line(o), K, store(o)), true);
  const one = { [Y]: pick, [addDays(K, -2)]: pick };
  assert.equal(isHeavy(line(one), K, store(one)), false);
  const asked = { ...o, [K]: { lnq: { heavy: 1 } } };
  assert.equal(isHeavy(line(asked), K, store(asked)), false);
  const part = { ...o, [Y]: { ...pick, ln: { t: 'فيديو 10', s: 's10', part: 1 } } };
  assert.equal(isHeavy(line(part), K, store(part)), false);
});

test('سجّلت ساعتين من غير «ابدأ»: بيتسأل مرة واحدة بس', () => {
  const l = line({});
  const d = { hrs: { 13: { c: 'learn', t: '' }, 14: { c: 'learn', t: '' } } };
  assert.equal(maybeDone(l, d, 'learn'), true);
  assert.equal(maybeDone(l, { hrs: { 13: { c: 'learn', t: '' } } }, 'learn'), false);
  assert.equal(maybeDone(l, { ...d, lnq: { maybe: 1 } }, 'learn'), false);
  assert.equal(maybeDone(l, { hrs: { 13: { c: 'work', t: 'الكورس' }, 14: { c: 'work', t: '' } } }, 'learn'), false);
});

test('مجال وقت المشروع: آخر مجال استخدمته باسمه، وإلا تعلم', () => {
  const days = [{ key: Y, data: { hrs: { 13: { c: 'work', t: 'الكورس' } } } }, { key: '2026-12-01', data: { hrs: { 13: { c: 'learn', t: 'الكورس' } } } }];
  assert.equal(runCat(days, 'الكورس', ['work', 'learn']), 'work');
  assert.equal(runCat(days, 'القراية', ['work', 'learn']), 'learn');
  assert.equal(runCat([], '', ['sleep', 'work']), 'work');
});

test('الصندوق: حاجة واحدة، والأولوية بالترتيب', () => {
  const l = line({});
  const woke = { wake: '10:00' };
  const st = (o) => boxState({ line: l, now: 700, day: woke, ...o });
  assert.equal(st({}), 'line');
  assert.equal(st({ run: { at: 1 }, day: {} }), 'ask');
  assert.equal(st({ day: {} }), 'sleep');
  assert.equal(st({ day: {}, skip: { sleep: true } }), 'line');
  assert.equal(st({ gap: { n: 4 } }), 'gap');
  assert.equal(st({ gap: { n: 9, many: true } }), 'line');
  assert.equal(st({ now: 1450 }), 'nodo');
  assert.equal(st({ now: 1450, day: { ...woke, nextp: 'x' } }), 'night');
  assert.equal(st({ now: 1450, line: { ...l, done: true } }), 'night');
  assert.equal(st({ now: 1450, day: { ...woke, closed: '1' } }), 'shut');
  assert.equal(st({ line: { ...l, done: true } }), 'doneS');
  assert.equal(st({ line: { ...l, done: true }, just: 'done', now: 1450 }), 'done');
  assert.equal(st({ line: null }), 'empty');
  assert.equal(st({ heavy: true, maybe: true }), 'heavy');
});

test('«ابدأ» مابتقفلش حاجة: run مفتوح لحد ما تجاوب', () => {
  assert.equal(runOpen({ run: { at: 5 } }).at, 5);
  assert.equal(runOpen({ run: { at: 5, end: 9 } }), null);
  assert.equal(runOpen({}), null);
});

test('امبارح خلّصت كذا بتفتح النهارده', () => {
  const g = course(10);
  const prev = { npDone: '1', ln: { t: 'فيديو 10', g: 'p1', s: 's10' } };
  assert.equal(lineSub(line({ [Y]: prev }, [g]), prev, [g]), 'امبارح خلّصت فيديو 10. كده ١٠ من ٢٥.');
  assert.equal(lineSub(line({}), {}, []), '٤٥ دقيقة. ولو يومك زحمة، ١٠ كفاية.');
  assert.equal(lineSub({ ...line({}), amt: 'صفحة', where: 'المكتب' }, {}, []), 'صفحة، في المكتب');
  assert.equal(wasAway(store({ [Y]: { mood: 3 } }), K), false);
  assert.equal(wasAway(store({}), K), true);
});

test('«خلصته» بتقفل الخطوة والحد الأدنى، و«رجّع» مابيلمسش خطوة اتعلّمت بعدها', () => {
  const g = course();
  const { patch, had } = closeInProject(g, 's10', K);
  assert.deepEqual(had, { step: true, min: true });
  const after = { ...g, ...patch };
  assert.equal(after.steps[9].doneOn, K);
  assert.deepEqual(after.minDays, [K]);
  after.steps[10] = { ...after.steps[10], done: true, doneOn: K };
  const back = { ...after, ...reopenInProject(after, 's10', K, had) };
  assert.equal(back.steps[9].done, false);
  assert.equal(back.steps[9].doneOn, undefined);
  assert.equal(back.steps[10].done, true);
  assert.equal(back.minDays, undefined);
  // الدوسة التانية: مفيش حاجة تتغيّر
  assert.deepEqual(closeInProject(after, 's10', K), { had: { step: false, min: false }, patch: {} });
});

test('«عملت حتة»: الحد الأدنى بس، والخطوة مفتوحة', () => {
  const { patch } = closeInProject(course(), 's10', K, { step: false });
  assert.deepEqual(Object.keys(patch), ['minDays']);
});

test('لينك المشروع: http وhttps بس', () => {
  assert.equal(safeUrl('youtube.com/watch?v=1'), 'https://youtube.com/watch?v=1');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,x'), '');
  assert.equal(safeUrl('كلام'), '');
  assert.equal(safeUrl(''), '');
  assert.equal(linkWord({ t: 'درس ٣', url: 'https://youtu.be/x' }), 'الفيديو');
  assert.equal(linkWord({ t: 'درس ٣', url: 'https://example.com/x' }), 'اللينك');
});
