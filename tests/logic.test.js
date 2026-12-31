// اختبارات logic.js — شغّلها بـ: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  projectToFreeze, ACTIVE_PROJECT_LIMIT,
  toEn, arDigits, fmtNum, readNumber, addDays, periodIndex, sleepMinutes, fmtHM, fmt12,
  cycleTri, rateTap, rateSet, parseExpense, starCount, missingStars, itemsWord, todayTasks, mergeLine,
  habitsDone, workTotal, expTotal, expByCat, dayRel, lineTarget, uid,
  groupTasks, isOverdue, sortIdeas, searchIdeas, normAr, shortDate, moneySummary, longDate, periodPhase,
  periodOf, periodDay, newPeriod, periodLabel, summaryStart, metricVisible, groupMetrics, metricDesc, metricValue, metricAreas,
  mergeDoc, parseBackup, takeRemote, useQuota, dayLine, dayDigest, weekDigest, reportBlocks, dayKeyAt,
  weekKeys, satWeekKeys, weekNumber, HABITS, HABIT_GROUPS, habitGroupStats,
  dayStatus, dayProgress, starSplit, dayNums, avgOf, baselineFor, compareTo, fmtDiff,
  suggestTimes, lastWith, readDuration, recentValues,
  fmtHour, hourSpan, hoursWord, fmtHours, timeByCat, sleepFromTime, sleepSlotsKey, sleepTotal,
  firstCatHour, lastCatBefore, timeBaseline, periodFold, timeCatUsage, sortTimeCats, durAr, dayBaselines, dayVerdict,
  hourHalves, hourParts, hourDone, packHour, setHalf, hourPartAt, fmtHalfHour, loggedNum, hourSlots, halfSpan,
  CORE_KEYS, coreMissing,
  goalRange, goalTimeProgress, evalGoal, goalsSummary, goalDigestLines,
  DEFAULT_LIFE_AREAS, TODAY_TASK_LIMIT, activeLifeAreas, lifeAreaMap, isBacklogGoal, backlogAgeText, periodReviewState,
  itemKind, itemStatus, hasGoalTarget, fmtRemTime, todayOpenTasks, canAddTodayTask, systemState, activeHabitGroups, habitAreaGroups, dueReminders,
  DEFAULT_SETTINGS, normalizeSettings, periodsFor, periodHoursFor,
  prayersState, togglePrayer, prayerSummary, setPrayerScore, guessExpCat, incomeTotal, evalPeriodGoal, periodGoalDigestLines,
  HABIT_NO, cycleHabit, habitsUnlogged, habitsNo, mergeCatHrs, settingsConflicts,
  projectMinDays, withMinDay, minState, minTarget, allOrNothingWord, decisionText, bedtimeLeft, splitTaskTitle,
} from '../js/logic.js';

test('الأرقام العربي والإنجليزي بتتحول قبل الحفظ', () => {
  assert.equal(toEn('١٢٫٥'), '12.5');
  assert.equal(toEn('۱۲۳'), '123');
  assert.equal(toEn('1,250'), '1250');
  assert.equal(toEn('2,5'), '2.5');
  assert.equal(readNumber('٣٠'), 30);
  assert.equal(readNumber('abc'), '');
  assert.equal(readNumber(''), '');
  assert.equal(arDigits('7:10'), '٧:١٠');
  assert.equal(fmtNum(5.5), '٥٫٥');
  assert.equal(fmtNum(105), '١٠٥');
});

test('المصروف: أول رقم مبلغ، والباقي وصف من غير ج أو جنيه', () => {
  assert.deepEqual(parseExpense('٧٥ غدا'), { a: 75, w: 'غدا' });
  assert.deepEqual(parseExpense('أوبر 30 ج'), { a: 30, w: 'أوبر' });
  assert.deepEqual(parseExpense('١٢٠ جنيه بنزين'), { a: 120, w: 'بنزين' });
  assert.deepEqual(parseExpense('قهوة ٢٢٫٥'), { a: 22.5, w: 'قهوة' });
  assert.deepEqual(parseExpense('50ج'), { a: 50, w: '' });
  assert.deepEqual(parseExpense('حجز ٢٠٠'), { a: 200, w: 'حجز' }); // "حجز" فيها ج ومتتشالش
  assert.equal(parseExpense('غدا'), null);
  assert.equal(parseExpense('٠ غدا'), null);
});

test('سطر لليوم بيروح للفترة حسب الساعة', () => {
  assert.equal(periodIndex(4), 0);
  assert.equal(periodIndex(11), 0);
  assert.equal(periodIndex(12), 1);
  assert.equal(periodIndex(16), 1);
  assert.equal(periodIndex(17), 2);
  assert.equal(periodIndex(19), 2); // ٧ بالليل → بعد المغرب
  assert.equal(periodIndex(21), 3);
  assert.equal(periodIndex(1), 3);
  assert.equal(periodIndex(3), 3);
});

test('النوم من ١٢:٤٠ لـ ٧:٥٠ = ٧:١٠', () => {
  const m = sleepMinutes('00:40', '07:50');
  assert.equal(m, 430);
  assert.equal(fmtHM(m), '٧:١٠');
  assert.equal(sleepMinutes('23:30', '06:00'), 390);
  assert.equal(sleepMinutes('٠٠:٤٠', '٠٧:٥٠'), 430);
  assert.equal(sleepMinutes('', '07:50'), null);
  assert.equal(fmt12('00:40'), '١٢:٤٠');
  assert.equal(fmt12('19:05'), '٧:٠٥');
});

test('العادة بتلف على ٣ حالات: فاضية ← تم ← جزئي ← فاضية', () => {
  assert.equal(cycleTri(undefined), 2);
  assert.equal(cycleTri(0), 2);
  assert.equal(cycleTri(2), 1);
  assert.equal(cycleTri(1), 0);
});

test('العدد من ٥ (الصلوات): رقم جديد بيختار لحده، ونفس الرقم بيقلّل واحد', () => {
  assert.equal(rateTap(0, 4), 4);
  assert.equal(rateTap(4, 2), 2);
  assert.equal(rateTap(4, 4), 3);
  assert.equal(rateTap(1, 1), 0);
});

test('التقييم (المزاج والطاقة): المختار رقم واحد، ونفس الرقم تاني بيمسحه', () => {
  assert.equal(rateSet(0, 4), 4);
  assert.equal(rateSet(undefined, 3), 3);
  assert.equal(rateSet(4, 2), 2);
  assert.equal(rateSet(4, 4), ''); // '' = المفتاح بيتشال من اليوم (setK)
});

test('عداد ★ من ٨', () => {
  assert.equal(starCount({}), 0);
  const day = {
    sleep: '00:40', wake: '07:50', screen: '4:20', mood: 4, fajr: 2,
    w1p: 'ورقة اليوم', w1h: '3.5', exp: [{ a: 75, w: 'غدا', c: 'أكل' }],
  };
  assert.equal(starCount(day), 6);
  assert.deepEqual(missingStars(day).map((s) => s.k), ['post', 'top']);
  assert.equal(starCount({ ...day, post: 'مكالمة', top: 'خلصت' }), 8);
  assert.equal(starCount({ income: 500 }), 1);
  assert.equal(starCount({ salah: 3 }), 1);
  assert.equal(starCount({ mood: 0, post: '   ' }), 0);
});

test('العادات والشغل والفلوس', () => {
  assert.equal(habitsDone({ wird: 2, azkm: 1, eng: 2, selfcare: 2 }), 3);
  assert.equal(workTotal({ w1p: 'أ', w1h: '٣٫٥', w2p: 'ب', w2h: '2' }), 5.5);
  const d = { exp: [{ a: 30, w: 'أوبر', c: 'مواصلات' }, { a: 75, w: 'غدا', c: 'أكل' }] };
  assert.equal(expTotal(d), 105);
  assert.deepEqual(expByCat(d), [['أكل', 75], ['مواصلات', 30]]);
});

test('مهام النهارده: المفتوحة لحد النهارده + اللي خلصت النهارده', () => {
  const today = '2026-11-20';
  const doneToday = new Date('2026-11-20T10:00:00').getTime();
  const doneBefore = new Date('2026-11-19T10:00:00').getTime();
  const tasks = [
    { id: 'a', due: '2026-11-20', done: false },
    { id: 'b', due: '2026-11-18', done: false },
    { id: 'c', due: '', done: false },
    { id: 'd', due: '2026-11-20', done: true, dAt: doneToday },
    { id: 'e', due: '2026-11-19', done: true, dAt: doneBefore },
    { id: 'f', due: '2026-11-21', done: false },
  ];
  assert.deepEqual(todayTasks(tasks, today).map((t) => t.id), ['a', 'b', 'd']);
  // مهمة خلصت ١:٣٠ بالليل (تاريخ ٢١) لسه من مهام يوم ٢٠، لأن اليوم بيبدأ ٤ الفجر
  const lateNight = new Date('2026-11-21T01:30:00').getTime();
  assert.deepEqual(todayTasks([{ id: 'g', due: '2026-11-20', done: true, dAt: lateNight }], today).map((t) => t.id), ['g']);
});

test('اليوم بيبدأ ٤ الفجر، مش ١٢ بالليل', () => {
  assert.equal(dayKeyAt(new Date('2026-11-21T01:40:00')), '2026-11-20');
  assert.equal(dayKeyAt(new Date('2026-11-21T03:59:00')), '2026-11-20');
  assert.equal(dayKeyAt(new Date('2026-11-21T04:00:00')), '2026-11-21');
  assert.equal(dayKeyAt(new Date('2026-11-21T23:59:00')), '2026-11-21');
  assert.equal(dayKeyAt(new Date('2026-12-01T00:30:00')), '2026-11-30'); // أول الشهر
  assert.equal(dayKeyAt(new Date('2027-01-01T02:00:00')), '2026-12-31'); // أول السنة
  assert.equal(dayKeyAt(new Date('2026-11-21T01:40:00').getTime()), '2026-11-20'); // timestamp كمان
  // الساعة ١:٤٠ في اليوم المنطقي: الفترات الأولى فاتت، و"قبل النوم" دلوقتي (مش فترات السبت اللي لسه ماحصلتش)
  assert.deepEqual([0, 1, 2, 3].map((i) => periodPhase(i, '2026-11-20', dayKeyAt(new Date('2026-11-21T01:40:00')), 1)), ['past', 'past', 'past', 'now']);
});

test('"سطر لليوم" الساعة ٧ بالليل بيروح لـ "بعد المغرب"', () => {
  assert.deepEqual(lineTarget(19), { key: 'p3t', label: 'بعد المغرب' });
  assert.deepEqual(lineTarget(9), { key: 'p1t', label: 'بعد الفجر' });
  assert.deepEqual(lineTarget(14), { key: 'p2t', label: 'بعد الضهر' });
  assert.deepEqual(lineTarget(23), { key: 'p4t', label: 'قبل النوم' });
  assert.deepEqual(lineTarget(2), { key: 'p4t', label: 'قبل النوم' });
});

test('uid مش بيتكرر', () => {
  const ids = new Set(Array.from({ length: 500 }, uid));
  assert.equal(ids.size, 500);
});

test('حاجات صغيرة: الكلام والتواريخ والسطر', () => {
  assert.equal(itemsWord(1), 'بند واحد');
  assert.equal(itemsWord(2), 'بندين');
  assert.equal(itemsWord(5), '٥ بنود');
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-11-20', -1), '2026-11-19');
  assert.equal(dayRel('2026-11-19', '2026-11-20'), 'يوم فات');
  assert.equal(mergeLine('', 'مشوار'), 'مشوار');
  assert.equal(mergeLine('مشوار', 'شغل'), 'مشوار · شغل');
});

test('تبويبة المهام: النهارده وبعدين وخلصت، والمهم الأول وبعدين الأقدم', () => {
  const today = '2026-11-20';
  const tasks = [
    { id: 'a', due: '2026-11-20', done: false, pri: false, at: 1 },
    { id: 'b', due: '2026-11-18', done: false, pri: false, at: 5 },
    { id: 'c', due: '2026-11-20', done: false, pri: true, at: 9 },
    { id: 'd', due: '', done: false, pri: false, at: 2 },
    { id: 'e', due: '2026-11-25', done: false, pri: true, at: 3 },
    { id: 'f', due: '2026-11-20', done: true, dAt: 100, at: 4 },
    { id: 'g', due: '', done: true, dAt: 200, at: 6 },
  ];
  const g = groupTasks(tasks, today);
  assert.deepEqual(g.today.map((t) => t.id), ['c', 'a', 'b']);
  assert.deepEqual(g.later.map((t) => t.id), ['e', 'd']);
  assert.deepEqual(g.done.map((t) => t.id), ['g', 'f']);
  assert.equal(isOverdue(tasks[1], today), true);
  assert.equal(isOverdue(tasks[0], today), false);
  assert.equal(isOverdue({ due: '2026-11-18', done: true }, today), false);
  assert.equal(isOverdue({ due: '' }, today), false);
  // "خلصت" بتعرض آخر ٣٠ بس
  const many = Array.from({ length: 40 }, (_, i) => ({ id: `x${i}`, done: true, dAt: i }));
  const d = groupTasks(many, today).done;
  assert.equal(d.length, 30);
  assert.equal(d[0].id, 'x39');
});

test('الأفكار: المثبت الأول وبعدين الأحدث، والبحث في النص والتصنيف', () => {
  const ideas = [
    { id: 1, t: 'محل في إسكندرية', c: 'مشروع', pin: false, at: 1 },
    { id: 2, t: 'كورس SQL', c: 'تعلم', pin: true, at: 2 },
    { id: 3, t: 'أكلم أحمد', c: 'شخصي', pin: false, at: 3 },
  ];
  assert.deepEqual(sortIdeas(ideas).map((i) => i.id), [2, 3, 1]);
  assert.deepEqual(searchIdeas(ideas, 'اسكندريه').map((i) => i.id), [1]);
  assert.deepEqual(searchIdeas(ideas, 'تعلم').map((i) => i.id), [2]);
  assert.deepEqual(searchIdeas(ideas, 'sql').map((i) => i.id), [2]);
  assert.equal(searchIdeas(ideas, '  ').length, 3);
  assert.equal(normAr('أَحْمَد'), 'احمد');
  assert.equal(shortDate('2026-11-18'), '١٨ نوف');
  assert.equal(shortDate(new Date('2026-12-03T09:00:00').getTime()), '٣ ديس');
  assert.equal(longDate('2026-11-20'), '٢٠ نوفمبر');
});

test('الفلوس من أول الفترة لحد النهارده', () => {
  const days = [
    { key: '2026-11-19', data: { exp: [{ a: 999, c: 'أكل' }], income: 999 } }, // قبل الفترة
    { key: '2026-11-20', data: { exp: [{ a: 75, c: 'أكل' }, { a: 30, c: 'مواصلات' }], income: '٥٠٠' } },
    { key: '2026-11-21', data: { exp: [{ a: 120, c: 'مواصلات' }, { a: 20, c: 'أكل' }] } },
    { key: '2026-11-22', data: { exp: [{ a: 50, c: 'بيت' }] } }, // بعد النهارده
  ];
  const s = moneySummary(days, '2026-11-20', '2026-11-21', 500);
  assert.equal(s.spent, 245);
  assert.equal(s.income, 500);
  assert.equal(s.net, 255);
  assert.equal(s.remaining, 255);
  assert.deepEqual(s.cats, [['مواصلات', 150], ['أكل', 95]]);
  const empty = moneySummary([], '2026-11-20', '2026-11-21');
  assert.equal(empty.spent, 0);
  assert.equal(empty.income, 0);
  assert.deepEqual(empty.cats, []);
});

test('خط اليوم: كل فترة فاتت ولا دلوقتي ولا لسه', () => {
  const t = '2026-11-20';
  // الساعة ٧ بالليل: بعد المغرب دلوقتي، وقبل النوم لسه، والفترتين الأولانيين فاتوا
  assert.deepEqual([0, 1, 2, 3].map((i) => periodPhase(i, t, t, 19)), ['past', 'past', 'now', 'future']);
  // ٢ بالليل: لسه "قبل النوم"
  assert.deepEqual([0, 1, 2, 3].map((i) => periodPhase(i, t, t, 2)), ['past', 'past', 'past', 'now']);
  assert.equal(periodPhase(3, '2026-11-19', t, 9), 'past'); // يوم فات
  assert.equal(periodPhase(0, '2026-11-21', t, 9), 'future'); // يوم جاي
});

test('الفترات: يوم كام من كام، والفترة الجديدة ١١ يوم، وبداية ملخص الفلوس', () => {
  const p = { id: 'x', from: '2026-11-20', to: '2026-11-30' };
  assert.equal(periodOf([p], '2026-11-22'), p);
  assert.equal(periodOf([p], '2026-12-01'), null);
  assert.deepEqual(periodDay(p, '2026-11-22'), { n: 3, of: 11 });
  assert.equal(periodDay(null, '2026-11-22'), null);
  const np = newPeriod('2026-11-28');
  assert.equal(np.from, '2026-11-28');
  assert.equal(np.to, '2026-12-08');
  assert.equal(periodLabel(p), '٢٠ – ٣٠ نوفمبر');
  assert.equal(periodLabel(np), '٢٨ نوفمبر – ٨ ديسمبر');
  assert.equal(periodLabel({ from: '2026-12-20', to: '2027-01-10' }), '٢٠ ديسمبر – ١٠ يناير');
  assert.equal(periodLabel({ from: '2026-12-31', to: '2027-12-31' }), '٣١ ديسمبر ٢٠٢٦ – ٣١ ديسمبر ٢٠٢٧');
  assert.deepEqual(summaryStart([p], '2026-11-25'), { from: '2026-11-20', to: '2026-11-30', title: 'من ٢٠ نوفمبر لحد دلوقتي' });
  assert.deepEqual(summaryStart([], '2026-11-25'), { from: '2026-11-01', to: '', title: 'من أول الشهر لحد دلوقتي' });
});

test('مقاييسي: يبان إمتى، والتجميع بالمجال، والوصف والقيمة', () => {
  const t = '2026-11-20';
  const night = { id: 'a', n: 'خطوات', t: 'num', a: 'الصحة', w: 'p4', on: true };
  const all = { id: 'b', n: 'مية', t: 'count', u: 'كوباية', a: 'الصحة', w: 'day', on: true };
  const off = { id: 'c', n: 'سوشيال', t: 'num', a: 'الموبايل والسوشيال', w: 'day', on: false };
  // الساعة ٧ بالليل: "قبل النوم" لسه ماجاش، فالخطوات مستخبية. والمقفول مستخبي دايماً
  assert.equal(metricVisible(night, t, t, 19), false);
  assert.equal(metricVisible(night, t, t, 22), true);
  assert.equal(metricVisible(night, '2026-11-19', t, 9), true); // يوم فات: كله باين
  assert.equal(metricVisible(all, t, t, 9), true);
  assert.equal(metricVisible(off, t, t, 9), false);
  const biz = { id: 'd', n: 'مكالمات', t: 'count', a: 'الشغل والبيزنس', w: 'day', on: true };
  const own = { id: 'e', n: 'ورد', t: 'tri', a: 'الدين', w: 'p1', on: true };
  assert.deepEqual(groupMetrics([night, own, biz, all]).map(([a, ms]) => [a, ms.map((m) => m.id)]), [['الشغل والبيزنس', ['d']], ['الصحة', ['a', 'b']], ['الدين', ['e']]]);
  assert.deepEqual(metricAreas([own]), ['الشغل والبيزنس', 'الصحة', 'التعلم', 'شخصي', 'الدين']);
  assert.equal(metricDesc(all), 'عدّاد بالكوباية، طول اليوم');
  assert.equal(metricDesc(night), 'رقم، قبل النوم');
  assert.equal(metricDesc(off), 'رقم، طول اليوم، مقفول');
  // الفاضي مش صفر (DESIGN.md نسخة ٢): العدّاد اللي ماتسجلش بيرجع '' والواجهة بتكتب "—". والصفر بيبان بس لو اتسجل صفر.
  // (كان '٠'، واتغيّر عمداً في دفعة لغة العلامات.)
  assert.equal(metricValue(all, undefined), '');
  assert.equal(metricValue(all, 0), '٠');
  assert.equal(metricValue({ t: 'tri' }, 0), '');
  assert.equal(metricValue({ t: 'tri' }, 1), 'جزئي');
  assert.equal(metricValue(all, 5), '٥');
  assert.equal(metricValue(night, ''), '');
  assert.equal(metricValue({ t: 'num' }, 78.4), '٧٨٫٤');
  assert.equal(metricValue({ t: 'tri' }, 2), 'تم');
  assert.equal(metricValue({ t: 'time' }, '13:30'), '١٣:٣٠');
});

test('الاستيراد بيدمج ومابيمسحش: الأيام بالمفاتيح، والقوايم بالـ id، والأحدث يكسب', () => {
  const local = { updatedAt: 200, data: { mood: 4, post: 'محلي', m: { a: 1 } } };
  const older = { updatedAt: 100, data: { mood: 2, top: 'من الملف', m: { a: 9, b: 3 } } };
  const r1 = mergeDoc('day/2026-11-20', local, older);
  assert.deepEqual(r1.data, { mood: 4, post: 'محلي', top: 'من الملف', m: { a: 1, b: 3 } }); // المحلي أحدث: مفاتيحه تكسب
  assert.equal(r1.changed, true);
  const newer = { updatedAt: 300, data: { mood: 5, m: { a: 7 } } };
  assert.deepEqual(mergeDoc('day/2026-11-20', local, newer).data, { mood: 5, post: 'محلي', m: { a: 7 } });
  assert.deepEqual(mergeDoc('day/2026-11-20', null, older), { data: older.data, changed: true });
  assert.equal(mergeDoc('day/2026-11-20', local, { data: null }), null);
  assert.equal(mergeDoc('day/2026-11-20', local, { updatedAt: 1, data: { mood: 1 } }).changed, false); // مفيش جديد
  const lt = { updatedAt: 200, data: { items: [{ id: 'x', t: 'محلي' }, { id: 'y', t: 'واي' }] } };
  const it = { updatedAt: 300, data: { items: [{ id: 'x', t: 'من الملف' }, { id: 'z', t: 'جديد' }] } };
  assert.deepEqual(mergeDoc('list/tasks', lt, it).data.items.map((x) => `${x.id}:${x.t}`), ['x:من الملف', 'y:واي', 'z:جديد']);
});

test('ملف النسخة الاحتياطية: بيقبل ملفنا بس، وبيشيل أي مستند غريب', () => {
  const ok = JSON.stringify({ app: 'waraqat-alyawm', v: 1, docs: [
    { id: 'day/2026-11-20', data: { mood: 4 }, updatedAt: 1 },
    { id: 'list/tasks', data: { items: [] }, updatedAt: 1 },
    { id: 'local/session', data: { token: 'x' } }, // ده مايتستوردش أبداً
    { id: 'day/../x', data: {} },
  ] });
  assert.deepEqual(parseBackup(ok).map((d) => d.id), ['day/2026-11-20', 'list/tasks']);
  assert.throws(() => parseBackup('مش json'), /مش JSON/);
  assert.throws(() => parseBackup('{"docs":[]}'), /مش نسخة/);
});

test('المزامنة: الأحدث يكسب، وحد الاستخدام في اليوم', () => {
  assert.equal(takeRemote(null, { updated_at: 5 }), true);
  assert.equal(takeRemote({ updatedAt: 10 }, { updated_at: 5 }), false);
  assert.equal(takeRemote({ updatedAt: 10 }, { updated_at: 11 }), true);
  let q = useQuota(undefined, '2026-11-20', 2);
  assert.deepEqual(q, { ok: true, meta: { day: '2026-11-20', n: 1 } });
  q = useQuota(q.meta, '2026-11-20', 2);
  assert.equal(q.ok, true);
  q = useQuota(q.meta, '2026-11-20', 2);
  assert.equal(q.ok, false); // وصل للحد
  assert.deepEqual(useQuota(q.meta, '2026-11-21', 2), { ok: true, meta: { day: '2026-11-21', n: 1 } }); // يوم جديد
});

// ---------- تقرير الذكاء الاصطناعي ----------
test('ملخص اليوم: اللي اتسجل بس، وبأرقام إنجليزي، والناقص مكتوب', () => {
  const d = {
    sleep: '01:10', wake: '08:30', screen: '٥:٣٠', mood: 3, p1e: 4, p1t: 'ذاكرت', p1h: '٢', fajr: 2, wird: 1,
    salah: 4, w1p: 'الأسواف', w1h: '٣', w1o: 'صفحة الأسعار', exp: [{ a: 75, w: 'غدا', c: 'أكل' }], decs: 'slow', deci: 'part',
    m: { k1: 3 }, ai: { t: 'تقرير قديم', at: 1 },
  };
  const tasks = [
    { id: 1, t: 'ابعت الفاتورة', done: true, dAt: new Date('2026-11-20T15:00:00').getTime() },
    { id: 2, t: 'مكالمة', done: false, due: '2026-11-18' },
  ];
  const metrics = [{ id: 'k1', n: 'مية', t: 'count', u: 'كوباية', on: true }];
  const prev = { key: '2026-11-19', data: { mood: 2, top: 'يوم تقيل' } };
  const t = dayDigest('2026-11-20', d, { prev, tasks, metrics });
  assert.match(t, /النوم: نام 01:10، صحي 08:30، المدة 7:20/);
  assert.match(t, /Screen time 5:30/); // الأرقام العربي بقت إنجليزي
  assert.match(t, /- بعد الفجر: طاقة 4 من 5، 2 ساعة، عمل: ذاكرت/);
  assert.match(t, /- تم: الفجر/);
  assert.match(t, /- جزئي: الورد/);
  assert.match(t, /- الأسواف: 3 ساعة، الناتج: صفحة الأسعار/);
  assert.match(t, /صرف 75 جنيه \(أكل 75\)/);
  assert.match(t, /أخد قرار بعد تفكير، بمعلومات ناقصة/);
  assert.match(t, /مقاييسي: مية: 3 كوباية/);
  assert.match(t, /المهام: خلّص 1 \(ابعت الفاتورة\)، ولسه مفتوح 1 منهم 1 متأخرة/);
  assert.match(t, /مش متسجل: قرار وتأجيل، أهم حاجة/);
  assert.match(t, /امبارح: 2026-11-19 .*مزاج 2\/5/);
  assert.doesNotMatch(t, /تقرير قديم/); // التقرير القديم مابيتبعتش تاني
  assert.doesNotMatch(t, /دخل|توتر|رفع طاقته/); // الفاضي مابيتكتبش
});

test('ملخص اليوم: الكلام الطويل بيتقص', () => {
  const t = dayDigest('2026-11-20', { top: 'ا'.repeat(1000) });
  const line = t.split('\n').find((l) => l.startsWith('أهم حاجة'));
  assert.ok(line.length < 420);
  assert.ok(line.endsWith('…'));
});

test('سطر اليوم: مختصر، ولو مفيش حاجة بيقول كده', () => {
  assert.match(dayLine('2026-11-20', { sleep: '23:00', wake: '07:00', p1e: 4, p2e: 2, w1h: '2.5' }), /نوم 8:00، طاقة 3\/5، شغل 2.5 ساعة/);
  assert.match(dayLine('2026-11-21', {}), /مفيش تسجيل$/);
});

test('ملخص الأسبوع: ٧ أيام، ومتوسطات للأيام اللي اتسجلت بس', () => {
  const days = [
    { key: '2026-11-14', data: { mood: 5 } }, // برّه الأسبوع
    { key: '2026-11-15', data: { sleep: '23:00', wake: '07:00', mood: 4, fajr: 2, exp: [{ a: 100, c: 'أكل' }], w1p: 'أ', w1h: '3' } },
    { key: '2026-11-17', data: { sleep: '00:00', wake: '06:00', mood: 2, fajr: 2, wird: 2, post: 'الجيم', decs: 'fast' } },
    { key: '2026-11-21', data: { ai: { t: 'x' } } }, // تقرير بس = مش متسجل
  ];
  const tasks = [{ id: 1, t: 'x', done: true, dAt: new Date('2026-11-16T10:00:00').getTime() }, { id: 2, t: 'y', done: false, due: '2026-11-10' }];
  const t = weekDigest('2026-11-21', days, { tasks });
  assert.match(t, /من 2026-11-15 لـ 2026-11-21، اتسجل فيه 2 من 7 أيام/);
  assert.equal(t.split('\n').filter((l) => /^- 2026-11-/.test(l)).length, 7);
  assert.match(t, /نوم 7:00، مزاج 3\/5/);
  assert.match(t, /العادات \(عدد أيام التمام من 2\): الفجر 2، الورد 1/);
  assert.match(t, /الشغل: 3 ساعة \(أ 3\)/);
  assert.match(t, /الفلوس: صرف 100 جنيه \(أكل 100\)/);
  assert.match(t, /المهام: خلّص 1 في الأسبوع، و1 متأخرة دلوقتي/);
  assert.match(t, /أجّل خلال الأسبوع: الجيم/);
  assert.doesNotMatch(t, /مزاج 5/); // اليوم اللي برّه الأسبوع مادخلش
});

test('نص التقرير بيتقسم لعناوين وبنود وفقرات', () => {
  const b = reportBlocks('**اليوم في سطرين:**\nيوم كويس.\n\n- نمت بدري\n- خلصت المهام\n## خطوة لبكرة:\nنام قبل ١٢');
  assert.deepEqual(b, [
    { h: 'اليوم في سطرين' }, { p: 'يوم كويس.' }, { ul: ['نمت بدري', 'خلصت المهام'] }, { h: 'خطوة لبكرة' }, { p: 'نام قبل ١٢' },
  ]);
});

// ---------- ملخص النهارده والأسبوع (إعادة التصميم، الدفعة ٤) ----------
const FULL_DAY = { sleep: '00:15', wake: '06:40', screen: '4:20', mood: 4, fajr: 2, w1h: '6', exp: [{ a: 75, w: 'غدا', c: 'أكل' }], post: 'مكالمة البنك', top: 'خلصت' };

test('شريط الأيام: ٧ مفاتيح من الأقدم، وحالة كل يوم', () => {
  assert.deepEqual(weekKeys('2026-11-21'), ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21']);
  assert.deepEqual(weekKeys('2026-12-02').slice(0, 2), ['2026-11-26', '2026-11-27']);
  assert.equal(dayStatus(undefined), 'none');
  assert.equal(dayStatus({}), 'none');
  assert.equal(dayStatus({ ai: { t: 'تقرير', at: 1 } }), 'none'); // التقرير لوحده مش تسجيل
  assert.equal(dayStatus({ mood: 3 }), 'part');
  assert.equal(dayStatus(FULL_DAY), 'full');
  assert.equal(dayProgress({}), 0);
  assert.equal(dayProgress({ ai: { t: 'تقرير' } }), 0);
  assert.equal(dayProgress({ hrs: { 9: { c: 'learn' } } }), 0); // فيه تسجيل بس مفيش ولا أساسي: الشريط فاضي (مابقاش ١٥٪)
  assert.equal(dayStatus({ hrs: { 9: { c: 'learn' } } }), 'part'); // وبيفضل متعلّم إن فيه تسجيل
  assert.equal(dayProgress({ hrs: { 9: { c: 'work' } } }), 20); // شغل من تاب الوقت بيكمّل بند الشغل (١ من ٥ أساسيين)
  assert.equal(dayProgress({ sleep: '00:15', mood: 4 }), 40); // ٢ من ٥
  assert.equal(dayProgress({ sleep: '00:15', mood: 4, screen: '3:00', exp: [{ a: 50 }] }), 40); // الزيادة (الشاشة والفلوس) مابتأثرش
  // بند أساسي مقفول من الإعدادات بيطلع من الحسبة: ٢ من ٤
  assert.equal(dayProgress({ sleep: '00:15', mood: 4 }, { stars: { top: { on: false } } }), 50);
  assert.equal(dayStatus({ sleep: '00:15', fajr: 2, w1h: '5', mood: 3 }, { stars: { top: { on: false } } }), 'full');
  assert.equal(dayProgress(FULL_DAY), 100);
});

test('فاضل دلوقتي ولا بعدين: كل بند ★ ليه وقت بيبقى فيه ناقص', () => {
  const keys = (r) => [r.now.map((s) => s.k), r.later.map((s) => s.k)];
  const t = '2026-11-21';
  // الصبح: النوم والعادات بس
  assert.deepEqual(keys(starSplit({}, t, t, 8)), [['sleep', 'habits'], ['screen', 'mood', 'work', 'money', 'post', 'top']]);
  // بعد المغرب: والشغل والفلوس
  assert.deepEqual(keys(starSplit({}, t, t, 18)), [['sleep', 'habits', 'work', 'money'], ['screen', 'mood', 'post', 'top']]);
  // قبل النوم، و١٢–٤ الفجر كمان: كله
  assert.equal(starSplit({}, t, t, 22).now.length, 8);
  assert.equal(starSplit({}, t, t, 2).now.length, 8);
  // يوم فات: كله ناقص. ويوم جاي: كله بعدين
  assert.equal(starSplit({}, '2026-11-18', t, 8).now.length, 8);
  assert.equal(starSplit({}, '2026-11-25', t, 23).later.length, 8);
  // اللي اتسجل مابيظهرش في الاتنين
  assert.deepEqual(keys(starSplit({ sleep: '00:15', fajr: 2 }, t, t, 8)), [[], ['screen', 'mood', 'work', 'money', 'post', 'top']]);
});

test('أرقام الملخص، و null للي ماتسجلش (مش صفر)', () => {
  assert.deepEqual(dayNums(FULL_DAY), { sleep: 385, screen: 260, work: 6, spend: 75 });
  assert.deepEqual(dayNums({}), { sleep: null, screen: null, work: null, spend: null });
  assert.equal(dayNums({ screen: '5' }).screen, 300); // "5" = ٥ ساعات
  assert.equal(dayNums({ w1p: 'ورقة اليوم' }).work, null); // مشروع من غير ساعات = لسه ماتسجلش
  assert.equal(dayNums({ w1h: '0' }).work, 0); // صفر ساعات اتسجل = صفر
});

test('المقارنة بمتوسطك: الأيام اللي فيها قيمة بس، و٣ أيام على الأقل', () => {
  assert.deepEqual(avgOf([null, 2, 4, undefined]), { avg: 3, n: 2 });
  assert.deepEqual(avgOf([]), { avg: null, n: 0 });
  const days = [
    { key: '2026-11-16', data: { sleep: '23:55', wake: '06:30' } }, // 395
    { key: '2026-11-17', data: { sleep: '00:20', wake: '06:45' } }, // 385
    { key: '2026-11-18', data: { sleep: '23:30', wake: '06:10' } }, // 400
    { key: '2026-11-19', data: { mood: 3 } }, // من غير نوم: مابيدخلش المتوسط ولا بيتحسب صفر
    { key: '2026-11-21', data: { sleep: '01:05', wake: '07:10' } }, // اليوم نفسه: مش داخل في المتوسط
  ];
  assert.equal(baselineFor(days, '2026-11-21', 'sleep'), (395 + 385 + 400) / 3);
  assert.equal(baselineFor(days.slice(0, 2), '2026-11-21', 'sleep'), null); // يومين بس = لسه بدري
  assert.equal(baselineFor(days, '2026-11-30', 'sleep'), null); // الأيام دي برّه آخر ٧
  assert.deepEqual(compareTo(365, 389, 5), { dir: 'down', diff: 24 });
  assert.deepEqual(compareTo(388, 389, 5), { dir: 'same', diff: 0 });
  assert.deepEqual(compareTo(110, 152.5, 5), { dir: 'down', diff: 42.5 });
  assert.equal(compareTo(null, 389), null);
  assert.equal(compareTo(380, null), null);
  assert.equal(fmtDiff('min', 24), '٢٤د');
  assert.equal(fmtDiff('min', 70), '١:١٠');
  assert.equal(fmtDiff('h', 0.75), '٠٫٨');
  assert.equal(fmtDiff('money', 42.5), '٤٣');
});

// ---------- نظام الإدخال (الدفعة ٦) ----------
const HIST = [
  { key: '2026-11-16', data: { sleep: '23:55', wake: '06:30', screen: '4:50', w1p: 'موقع الأسواف', post: 'القراية' } },
  { key: '2026-11-17', data: { sleep: '00:20', wake: '06:45' } },
  { key: '2026-11-18', data: { sleep: '23:30', wake: '06:10', w1p: 'ورقة اليوم', w2p: 'موقع الأسواف', post: 'ولا حاجة' } },
  { key: '2026-11-19', data: { sleep: '00:45', wake: '07:05', w1p: 'ورقة اليوم', post: 'المشي' } },
  { key: '2026-11-20', data: { sleep: '00:15', wake: '06:40', screen: '4:20', w1p: 'ورقة اليوم', post: 'مكالمة البنك' } },
  { key: '2026-11-21', data: { sleep: '01:05' } }, // اليوم نفسه: مابيدخلش في الاقتراحات
];

test('اقتراحات الوقت: ٥ chips كل ربع ساعة حوالين الوسيط، والوسيط بيفهم إن ١١:٣٠ و١٢:٤٥ قريبين', () => {
  assert.deepEqual(suggestTimes(HIST, 'sleep', '2026-11-21', '00:00'), ['23:45', '00:00', '00:15', '00:30', '00:45']);
  assert.deepEqual(suggestTimes(HIST, 'wake', '2026-11-21', '06:30'), ['06:15', '06:30', '06:45', '07:00', '07:15']);
  // من غير تاريخ: حوالين القيمة الافتراضية
  assert.deepEqual(suggestTimes([], 'sleep', '2026-11-21', '00:00'), ['23:30', '23:45', '00:00', '00:15', '00:30']);
});

test('"زي امبارح": آخر يوم قبل اليوم المفتوح فيه المفاتيح كلها', () => {
  assert.deepEqual(lastWith(HIST, '2026-11-21', ['sleep', 'wake']), { sleep: '00:15', wake: '06:40' });
  assert.deepEqual(lastWith(HIST, '2026-11-21', ['screen']), { screen: '4:20' });
  assert.deepEqual(lastWith(HIST, '2026-11-17', ['screen']), { screen: '4:50' });
  assert.equal(lastWith(HIST, '2026-11-16', ['sleep', 'wake']), null);
});

test('مدة الشاشة: اللي بيتكتب بأرقام بس بيتفهم ويتحفظ بنفس شكل "٥:٣٠" القديم', () => {
  assert.equal(readDuration('420'), '4:20');
  assert.equal(readDuration('٤٢٠'), '4:20');
  assert.equal(readDuration('1130'), '11:30');
  assert.equal(readDuration('5'), '5:00'); // ٥ = ساعات
  assert.equal(readDuration('45'), '0:45'); // أكبر من ٢٤ = دقايق
  assert.equal(readDuration('٢٫٥'), '2:30');
  assert.equal(readDuration('4:20'), '4:20');
  assert.equal(readDuration('٤:٠٥'), '4:05');
  assert.equal(readDuration(''), '');
  assert.equal(readDuration('470'), ''); // ٧٠ دقيقة مش منطقي
  assert.equal(readDuration('abc'), '');
});

test('آخر قيم مختلفة (المشاريع، وأجّلت إيه): الأحدث الأول، ومن غير تكرار', () => {
  assert.deepEqual(recentValues(HIST, ['w1p', 'w2p', 'w3p', 'w4p'], '2026-11-21'), ['ورقة اليوم', 'موقع الأسواف']);
  assert.deepEqual(recentValues(HIST, 'post', '2026-11-21', 3, ['ولا حاجة']), ['مكالمة البنك', 'المشي', 'القراية']);
  assert.deepEqual(recentValues(HIST, 'post', '2026-11-19', 3), ['ولا حاجة', 'القراية']);
});

// ---------- أركان الحياة + الأسبوع السبت←الجمعة + سجل الوقت ساعة بساعة ----------
test('شريط الأسبوع الثابت من السبت للجمعة، ورقم الأسبوع واحد للأسبوع كله', () => {
  const expected = ['2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'];
  assert.deepEqual(satWeekKeys('2026-11-14'), expected); // السبت
  assert.deepEqual(satWeekKeys('2026-11-18'), expected); // الأربعاء
  assert.deepEqual(satWeekKeys('2026-11-20'), expected); // الجمعة
  // رقم الأسبوع ثابت من السبت للجمعة، والسبت الجديد بيزيد ١
  assert.equal(weekNumber('2026-11-14'), 47);
  assert.equal(weekNumber('2026-11-18'), 47);
  assert.equal(weekNumber('2026-11-20'), 47);
  assert.equal(weekNumber('2026-11-21'), 48); // السبت اللي بعده
  assert.equal(weekNumber('2026-01-01'), 1);
  assert.equal(weekNumber('2026-01-03'), 2);
  // الأسبوع اللي فيه أول يناير رقمه واحد من السبت للجمعة، حتى لو بدأ في السنة اللي قبلها
  assert.deepEqual(satWeekKeys('2027-01-01').map(weekNumber), [1, 1, 1, 1, 1, 1, 1]);
  assert.equal(weekNumber('2026-12-25'), 52);
  assert.equal(weekNumber('2027-01-02'), 2);
});

test('أركان الحياة الـ ٣ بتغطي العادات الـ ٨ من غير تكرار ولا نقص، والنسبة صح', () => {
  const grouped = HABIT_GROUPS.flatMap((g) => g.keys);
  assert.equal(grouped.length, HABITS.length);
  assert.deepEqual(new Set(grouped), new Set(HABITS.map(([k]) => k)));
  assert.equal(HABIT_GROUPS.length, 3);
  const deen = HABIT_GROUPS[0];
  assert.deepEqual(habitGroupStats({ wird: 2, azkm: 1 }, deen), { done: 1, part: 1, total: 3, pct: 50 });
  assert.deepEqual(habitGroupStats({ wird: 2, azkm: 2, azke: 2 }, deen), { done: 3, part: 0, total: 3, pct: 100 });
});

test('سجل الوقت: تجميع المجالات، وامتداد الساعات، وملء النوم، والدمج والذكاء الاصطناعي', () => {
  assert.equal(fmtHour(4), '٤ ص');
  assert.equal(fmtHour(12), '١٢ م');
  assert.equal(fmtHour(17), '٥ م');
  assert.equal(fmtHour(0), '١٢ ص');
  assert.equal(hoursWord(1), 'ساعة');
  assert.equal(hoursWord(2), 'ساعتين');
  assert.equal(hoursWord(5), 'ساعات');
  assert.equal(fmtHours(1), 'ساعة');
  assert.equal(fmtHours(2), 'ساعتين');
  assert.equal(fmtHours(5), '٥ ساعات');
  assert.equal(fmtHours(12), '١٢ ساعة');
  assert.deepEqual(hourSpan(9, 3), [9, 10, 11]);
  assert.deepEqual(hourSpan(23, 3), [23, 0, 1]);
  assert.deepEqual(hourSpan(2, 4), [2, 3]); // مايلفش على ٤ الفجر بتاع بكرة
  // تجميع ساعات كل مجال
  const d = {
    hrs: {
      9: { c: 'work', t: 'ورقة اليوم' },
      10: { c: 'work', t: 'مكالمة' },
      11: { c: 'work' },
      8: { c: 'move', t: 'طريق الشغل' },
      15: { c: 'learn', t: 'إنجليزي' },
      16: { c: '', t: 'ملاحظة بس من غير مجال' },
    },
  };
  const tb = timeByCat(d);
  assert.equal(tb.total, 5);
  assert.deepEqual(tb.rows.map((r) => [r.id, r.hours]), [['work', 3], ['learn', 1], ['move', 1]]);
  // الاستيراد بيدمج hrs من غير ما يمسح ساعات أي طرف
  const m = mergeDoc('day/2026-11-20', { updatedAt: 200, data: { hrs: { 9: { c: 'work' } } } }, { updatedAt: 100, data: { hrs: { 9: { c: 'rest' }, 10: { c: 'learn' } } } });
  assert.deepEqual(m.data.hrs, { 9: { c: 'work' }, 10: { c: 'learn' } });
  // تقرير الذكاء الاصطناعي اليومي والأسبوعي بياخد توزيع الوقت
  const dig = dayDigest('2026-11-20', d);
  assert.match(dig, /توزيع الوقت \(5 ساعة\): شغل 3 ساعة، تعلم 1 ساعة، مواصلات 1 ساعة/);
  assert.match(dig, /ورقة اليوم/);
  const wdig = weekDigest('2026-11-21', [{ key: '2026-11-20', data: d }]);
  assert.match(wdig, /توزيع الوقت في الأسبوع \(5 ساعة\): شغل 3 ساعة، تعلم 1 ساعة، مواصلات 1 ساعة/);
});

test('نظام الأهداف المتكامل: النطاق الزمني، الـ ٥ طرق قياس، محرك الإيقاع، النسخ الاحتياطي والذكاء الاصطناعي', () => {
  const periods = [{ id: 'p1', from: '2026-11-15', to: '2026-11-25' }];
  assert.deepEqual(goalRange('period', '2026-11-20', periods), { from: '2026-11-15', to: '2026-11-25' });
  assert.deepEqual(goalRange('week', '2026-11-20', periods), { from: '2026-11-14', to: '2026-11-20' });
  assert.deepEqual(goalRange('month', '2026-11-20', periods), { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(goalRange('month', '2026-02-10', periods), { from: '2026-02-01', to: '2026-02-28' });

  const tp = goalTimeProgress({ from: '2026-11-01', to: '2026-11-20' }, '2026-11-10');
  assert.equal(tp.timePct, 50);
  assert.equal(tp.daysLeft, 10);

  const days = [
    { key: '2026-11-05', data: { ex: 2, wirdp: '10', w1p: 'ورقة اليوم', w1h: '4', hrs: { 9: { c: 'work' }, 10: { c: 'work' }, 15: { c: 'learn' } }, m: { w: 82, calls: 5 }, exp: [{ a: 400, c: 'أكل' }, { a: 100, c: 'مواصلات' }], income: '5000' } },
    { key: '2026-11-10', data: { ex: 1, wirdp: '15', deep: '3', hrs: { 9: { c: 'work' }, 10: { c: 'work' }, 11: { c: 'work' } }, m: { w: 80.5, calls: 7 }, exp: [{ a: 250, c: 'أكل' }] } },
    { key: '2026-11-25', data: { ex: 2, exp: [{ a: 900, c: 'أكل' }] } }, // برّه نطاق 1..20
  ];
  const metrics = [
    { id: 'w', n: 'الوزن', t: 'num', u: 'كجم', on: true },
    { id: 'calls', n: 'مكالمات', t: 'count', u: 'مكالمة', on: true },
  ];
  const tasks = [
    { id: 't1', t: 'خطوة ١', done: true, goalId: 'gSteps' },
    { id: 't2', t: 'خطوة ٢', done: false, goalId: 'gSteps' },
  ];
  const ctx = { days, tasks, metrics, today: '2026-11-10' };

  // ١. عادة (أيام + رقم عادة)
  const gHabit = { id: 'g1', t: 'تمرين', p: 'health', f: true, m: 'habit', src: { kind: 'days', k: 'ex' }, from: '2026-11-01', to: '2026-11-20', target: 10, unit: 'يوم' };
  const evH = evalGoal(gHabit, ctx);
  assert.equal(evH.cur, 1.5); // يوم تم (1) + يوم جزئي (0.5)
  assert.equal(evH.pct, 15);
  assert.equal(evH.isBehind, true);
  assert.equal(evH.status, 'attn');
  assert.doesNotMatch(evH.paceText, /يوم\/يوم/); // مايقولش "يوم/يوم" أبداً

  const gWird = { id: 'g1b', t: 'صفحات ورد', p: 'deen', f: false, m: 'habit', src: { kind: 'sum', k: 'wirdp' }, from: '2026-11-01', to: '2026-11-20', target: 50, unit: 'صفحة' };
  assert.equal(evalGoal(gWird, ctx).cur, 25);

  // ٢. وقت وشغل (مايجمعش نفس اليوم مرتين، ياخد الأكبر بين الشغل والوقت)
  const gWork = { id: 'g2', t: 'شغل', p: 'work', f: true, m: 'time', src: { kind: 'work', c: 'work' }, from: '2026-11-01', to: '2026-11-20', target: 10, unit: 'ساعة' };
  const evW = evalGoal(gWork, ctx);
  assert.equal(evW.cur, 7); // 4 (max(4,2)) + 3 (max(0,3))
  assert.equal(evW.pct, 70);
  assert.equal(evW.isBehind, false);
  assert.equal(evW.status, 'done');

  // ٣. مقياس وصول لقيمة (نزول وزن 84 → 78، وآخر قراية 80.5 = 58%) + مجموع مقياس + سقف مصاريف
  const gWeight = { id: 'g3', t: 'الوزن', p: 'health', m: 'metric', src: { kind: 'target', id: 'w' }, from: '2026-11-01', to: '2026-11-20', start: 84, target: 78, unit: 'كجم' };
  const evWt = evalGoal(gWeight, ctx);
  assert.equal(evWt.cur, 80.5);
  assert.equal(evWt.pct, 58);
  assert.equal(evWt.isBehind, false);

  const gCalls = { id: 'g3b', t: 'مكالمات', p: 'work', m: 'metric', src: { kind: 'sum', id: 'calls' }, from: '2026-11-01', to: '2026-11-20', target: 20, unit: 'مكالمة' };
  assert.equal(evalGoal(gCalls, ctx).cur, 12);

  const gCap = { id: 'g3c', t: 'سقف أكل', p: 'work', m: 'metric', src: { kind: 'exp_cap', cat: 'أكل' }, from: '2026-11-01', to: '2026-11-20', target: 2000, unit: 'ج' };
  const evCap = evalGoal(gCap, ctx);
  assert.equal(evCap.cur, 650); // 400 + 250 بس (برّه النطاق مااتحسبش، والمواصلات مااتحسبتش)
  assert.equal(evCap.isCap, true);
  assert.equal(evCap.isBehind, false); // 33% < 50% وقت = تحت السقف

  // ٤. مراحل + مهام مربوطة
  const gSteps = { id: 'gSteps', t: 'إطلاق', p: 'growth', f: true, m: 'steps', from: '2026-11-01', to: '2026-11-20', steps: [{ id: 's1', t: 'تصميم', done: true }, { id: 's2', t: 'كود', done: false }] };
  const evS = evalGoal(gSteps, ctx);
  assert.equal(evS.cur, 2); // 1 milestone + 1 linked task
  assert.equal(evS.target, 4);
  assert.equal(evS.pct, 50);
  assert.equal(evS.nextText, 'خطوة ٢');

  // ٥. يدوي + أرشفة + تجميع + باك أب + ذكاء اصطناعي
  const gMan = { id: 'g5', t: 'كتب', p: 'growth', m: 'manual', cur: 6, target: 10, unit: 'كتاب', from: '2026-11-01', to: '2026-11-20' };
  const gArch = { id: 'gDone', t: 'مكتمل', p: 'deen', m: 'manual', cur: 5, target: 5, done: true, dAt: 100 };
  const allG = [gHabit, gWork, gWeight, gCap, gSteps, gMan, gArch];
  const sum = goalsSummary(allG, ctx);
  assert.equal(sum.active.length, 6);
  assert.equal(sum.archived.length, 1);
  assert.equal(sum.focus.length, 3);
  assert.equal(sum.linkedHabits.has('ex'), true);

  // parseBackup يقبل list/goals و mergeDoc يدمجها
  const bk = parseBackup(JSON.stringify({ app: 'waraqat-alyawm', docs: [{ id: 'list/goals', data: { items: [gWork] }, updatedAt: 50 }] }));
  assert.equal(bk.length, 1);
  const mg = mergeDoc('list/goals', { updatedAt: 10, data: { items: [gHabit] } }, { updatedAt: 20, data: { items: [gWork] } });
  assert.equal(mg.data.items.length, 2);

  // دمج الأهداف في تقرير الذكاء الاصطناعي اليومي والأسبوعي
  const gl = goalDigestLines([gWork, gHabit, gArch], ctx);
  assert.equal(gl.length, 3); // العنوان + الهدفين النشطين بس (المؤرشف لأ)
  assert.match(gl[1], /شغل \[تركيز\]: 70%/);
  const dd = dayDigest('2026-11-10', days[1].data, { goals: [gWork], days, tasks, metrics });
  assert.match(dd, /الأهداف النشطة:/);
  const wd = weekDigest('2026-11-10', days, { goals: [gWork], tasks, metrics });
  assert.match(wd, /الأهداف النشطة:/);
});

test('ترتيب المتغيرات (الأجزاء ١–٦): الإعدادات، النوم، الصلوات بالاسم، التخمين، الدخل، وتحدّي الفترة', () => {
  // ١. الإعدادات وبداية اليوم الديناميكية وتقسيم ساعات النوم بعد نص الليل
  const cfg = normalizeSettings({ dayStart: 5, sleepTarget: 8, screenLimit: 2.5, budget: 4000 });
  assert.equal(cfg.dayStart, 5);
  assert.equal(periodsFor(5)[0][2], 'من ٥ الفجر لـ ١٢ الضهر');
  assert.deepEqual(periodHoursFor(5)[0], [5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(periodHoursFor(5)[3], [21, 22, 23, 0, 1, 2, 3, 4]);

  // ٢. الصلوات الـ ٥ بالاسم والتزامن مع salah و fajr
  let d = {};
  const p1 = togglePrayer(d, 'fajr');
  assert.equal(p1.salah, 1);
  assert.equal(p1.fajr, 2);
  assert.equal(p1.prayers.fajr, true);
  d = { ...d, ...p1 };
  const p2 = togglePrayer(d, 'asr');
  assert.equal(p2.salah, 2);
  assert.equal(p2.fajr, 2);
  assert.equal(p2.prayers.asr, true);
  // التوافق مع أيام قديمة فيها salah=3 بس من غير prayers
  assert.equal(prayersState({ salah: 3 }).fajr, true);
  assert.equal(prayersState({ salah: 3 }).asr, true);
  assert.equal(prayersState({ salah: 3 }).isha, false);

  // ٣. التخمين الذكي لتصنيف المصاريف + الدخل كبنود + إجازة وماصرفتش
  assert.equal(guessExpCat('غدا في المطعم'), 'أكل');
  assert.equal(guessExpCat('أوبر للمكتب'), 'مواصلات');
  assert.equal(guessExpCat('اشتراك جيم'), 'صحة');
  assert.equal(guessExpCat('كتاب برمجة'), 'تعلم');
  assert.equal(guessExpCat('حاجة غير معروفة'), null);
  assert.equal(incomeTotal({ income: 1000, inc: [{ a: 500, c: 'فريلانس' }, { a: 250, c: 'مشروع' }] }), 1750);
  assert.equal(starCount({ workOff: true, noSpend: true }), 2);
  // قفل بند من الإعدادات يطلعه من العدّاد
  const cfgNoPost = normalizeSettings({ stars: { ...DEFAULT_SETTINGS.stars, post: { on: false, due: 3 } } });
  assert.equal(missingStars({}, cfgNoPost).length, 7);

  // ٤. تحدّي الفترة (الـ ٤ أنواع: اكتساب عادة، إزالة عادة، خطوات تخلّصها، هدف رقمي/سقف)
  const pDays = [
    { key: '2026-11-15', data: { ex: 2, screen: '2:00', hrs: { 9: { c: 'work' }, 10: { c: 'work' } }, exp: [{ a: 300, c: 'أكل' }] } },
    { key: '2026-11-16', data: { ex: 2, screen: '4:30', hrs: { 9: { c: 'distract' } }, exp: [{ a: 200, c: 'أكل' }] } },
    { key: '2026-11-17', data: { ex: 1, screen: '1:45', hrs: { 9: { c: 'work' } }, exp: [{ a: 150, c: 'أكل' }] } },
  ];
  const pBuild = { id: 'p1', name: 'الرياضة', from: '2026-11-15', to: '2026-11-25', goal: { title: 'أتمرن ٨ أيام', kind: 'build', source: 'habit:ex', target: 8, unit: 'يوم' } };
  const evB = evalPeriodGoal(pBuild, { days: pDays, today: '2026-11-17' });
  assert.equal(evB.cur, 2.5); // يومين تم + يوم جزئي
  assert.equal(evB.streak, 2);
  assert.equal(evB.pct, 31);

  const pQuit = { id: 'p2', from: '2026-11-15', to: '2026-11-25', goal: { title: 'شاشة تحت ٣ س', kind: 'quit', source: 'screen', target: 8, unit: 'يوم نضيف' } };
  const evQ = evalPeriodGoal(pQuit, { days: pDays, today: '2026-11-17' });
  assert.equal(evQ.cur, 2); // يومين تحت السقف
  assert.equal(evQ.slipped, 1); // يوم عدّى السقف

  const pProj = { id: 'p3', from: '2026-11-15', to: '2026-11-25', goal: { title: 'إطلاق النسخة', kind: 'project', source: 'steps', steps: [{ id: '1', t: 'خطوة ١', done: true }, { id: '2', t: 'خطوة ٢', done: false }] } };
  const evP = evalPeriodGoal(pProj, { days: pDays, today: '2026-11-17' });
  assert.equal(evP.cur, 1);
  assert.equal(evP.target, 2);
  assert.equal(evP.pct, 50);
  assert.equal(evP.nextStep, 'خطوة ٢');

  const pCap = { id: 'p4', from: '2026-11-15', to: '2026-11-25', goal: { title: 'سقف مصاريف', kind: 'target', source: 'spend', dir: 'max', target: 2000, unit: 'ج' } };
  const evC = evalPeriodGoal(pCap, { days: pDays, today: '2026-11-17' });
  assert.equal(evC.cur, 650);
  assert.equal(evC.isCap, true);
  assert.equal(evC.status, 'done');

  // ٥. النسخة الاحتياطية والدمج لـ list/settings وتقرير الذكاء الاصطناعي المحدّث
  const bk = parseBackup(JSON.stringify({ app: 'waraqat-alyawm', docs: [{ id: 'list/settings', data: { sleepTarget: 8 }, updatedAt: 50 }] }));
  assert.equal(bk.length, 1);
  const mg = mergeDoc('list/settings', { updatedAt: 10, data: { sleepTarget: 7.5, workTarget: 7 } }, { updatedAt: 20, data: { sleepTarget: 8 } });
  assert.deepEqual(mg.data, { sleepTarget: 8, workTarget: 7 });

  const dig = dayDigest('2026-11-17', {
    sleep: '23:30', wake: '07:00', sleepq: 'fresh', nap: '20',
    ext: 'مقاومة صدر', exm: '45', exn: '٤×١٢', stress: 'mild', moodTag: 'مركّز', nextp: 'تقفيل الميزة',
  }, { periods: [pBuild], days: pDays, settings: cfg });
  assert.match(dig, /المطلوب منه كل يوم: نوم 8 ساعة \(أقصى 9\)/);
  assert.match(dig, /الجودة فايق، قيلولة أو نوم تاني في اليوم 20 دقيقة، المجموع 7:50/);
  assert.match(dig, /تفاصيل التمرين: النوع: مقاومة صدر، 45 دقيقة، أرقام: 4×12/);
  assert.match(dig, /أولوية بكرة: تقفيل الميزة/);
  assert.match(dig, /تحدّي الفترة الحالية/);
  assert.equal(periodGoalDigestLines([pBuild], { days: pDays, today: '2026-11-17' }).length, 1);
});

test('بنك الأهداف + خريطة جوانب الحياة القابلة للتخصيص + مراجعة نهاية الفترة', () => {
  // ١. جوانب الحياة القابلة للتخصيص في الإعدادات
  assert.equal(activeLifeAreas().length, DEFAULT_LIFE_AREAS.length);
  const customCfg = normalizeSettings({
    lifeAreas: [
      { id: 'deen', name: 'الدين', icon: 'star', note: 'محافظة على الفجر' },
      { id: 'rel', name: 'العلاقات والعائلة', icon: 'users', note: 'صلة رحم أسبوعياً' },
      { id: 'money', name: 'المال والاستثمار', icon: 'wallet' },
    ],
  });
  assert.equal(customCfg.lifeAreas.length, 3);
  assert.equal(lifeAreaMap(customCfg).get('rel').name, 'العلاقات والعائلة');
  assert.equal(lifeAreaMap(customCfg).get('work').name, 'شغل'); // fallback للافتراضي

  // ٢. فصل بنك الأهداف عن النشطة + خريطة الجوانب + عدم تلويث متوسط التقدّم
  const goals = [
    { id: 'g1', t: 'ورد يومي', p: 'deen', m: 'manual', cur: 5, target: 10, from: '2026-11-15', to: '2026-11-25', f: true, done: false },
    { id: 'b1', st: 'backlog', t: 'أصلح علاقتي بأخويا', p: 'rel', pri: false, why: 'مهم لراحة بالي', done: false, at: new Date('2026-11-10T12:00:00').getTime() },
    { id: 'b2', st: 'backlog', t: 'أبني صندوق طوارئ', p: 'money', pri: true, why: 'أمان مالي', done: false, at: new Date('2026-11-18T12:00:00').getTime() },
    { id: 'd1', t: 'هدف قديم خلص', p: 'deen', m: 'manual', cur: 10, target: 10, done: true, dAt: 1000 },
  ];
  assert.equal(isBacklogGoal(goals[0]), false);
  assert.equal(isBacklogGoal(goals[1]), true);
  assert.equal(backlogAgeText('2026-11-20', '2026-11-20'), 'النهارده');
  assert.equal(backlogAgeText('2026-11-19', '2026-11-20'), 'من امبارح');
  assert.equal(backlogAgeText('2026-11-15', '2026-11-20'), 'من ٥ أيام');

  const sum = goalsSummary(goals, { days: [], tasks: [], metrics: [], today: '2026-11-20', settings: customCfg });
  assert.equal(sum.active.length, 1);
  assert.equal(sum.backlog.length, 2);
  assert.equal(sum.backlog[0].id, 'b2'); // الأولوية العالية فوق
  assert.equal(sum.archived.length, 1);
  assert.equal(sum.avgPct, 50); // بنك الأهداف ما أثرش على متوسط التقدّم (٥٠٪ بس من g1)
  assert.equal(sum.focus.length, 1);
  assert.equal(sum.evals.get('b1').isBacklog, true);
  assert.equal(sum.evals.get('b1').pillar.name, 'العلاقات والعائلة');

  // خريطة الجوانب
  const deenArea = sum.areas.find((x) => x.area.id === 'deen');
  const relArea = sum.areas.find((x) => x.area.id === 'rel');
  const moneyArea = sum.areas.find((x) => x.area.id === 'money');
  assert.equal(deenArea.active.length, 1);
  assert.equal(deenArea.avgPct, 50);
  assert.equal(deenArea.archived.length, 1);
  assert.equal(relArea.active.length, 0);
  assert.equal(relArea.backlog.length, 1);
  assert.equal(moneyArea.backlog.length, 1);

  // ملخص الـ AI مايحسبش بنك الأهداف كأهداف نشطة
  const digLines = goalDigestLines(goals, { days: [], tasks: [], metrics: [], today: '2026-11-20', settings: customCfg });
  assert.equal(digLines.some((l) => l.includes('ورد يومي')), true);
  assert.equal(digLines.some((l) => l.includes('أبني صندوق طوارئ')), false);
  assert.equal(digLines.some((l) => l.includes('بنك الأهداف') && l.includes('2')), true);

  // ٣. حالة مراجعة نهاية الفترة
  const p = { id: 'p1', name: 'سبرنت نوفمبر', from: '2026-11-10', to: '2026-11-20' };
  // في نص الفترة ← مش وقت المراجعة
  assert.equal(periodReviewState([p], goals, '2026-11-15').due, false);
  // آخر يوم في الفترة + فيه أهداف في البنك ← وقت المراجعة
  const rLast = periodReviewState([p], goals, '2026-11-20');
  assert.equal(rLast.due, true);
  assert.equal(rLast.reason, 'last_day');
  assert.equal(rLast.count, 2);
  // بعد ما الفترة انتهت ومفيش فترة جديدة ← وقت المراجعة
  const rEnd = periodReviewState([p], goals, '2026-11-22');
  assert.equal(rEnd.due, true);
  assert.equal(rEnd.reason, 'ended');
  // لو بنك الأهداف فاضي ← مفيش تنبيه
  assert.equal(periodReviewState([p], [goals[0]], '2026-11-22').due, false);
  // بعد ما تتعلّم إنها اتراجعت ← مفيش تنبيه
  assert.equal(periodReviewState([{ ...p, reviewedAt: Date.now() }], goals, '2026-11-22').due, false);
});

test('نظام الفلتر والربط الموحّد: المجال ← هدف ← مشروع واحد شغّال ← ٣ مهام للنهاردة + عادات مباشرة', () => {
  assert.equal(TODAY_TASK_LIMIT, 3);
  assert.deepEqual(DEFAULT_LIFE_AREAS.map((a) => a.name), ['شغل', 'ديني', 'صحة', 'علاقات', 'تعلم']);

  const settings = normalizeSettings({
    habits: [
      ...DEFAULT_SETTINGS.habits.map((h) => (h.k === 'tech' ? { ...h, on: false } : h)), // عادة مجمّدة
      { k: 'h_rel1', n: 'مكالمة أهلي', g: 'life', on: true }, // عادة في مجال علاقات
    ],
  });
  // العادة المضافة في مجال علاقات تظهر تلقائياً في activeHabitGroups
  assert.equal(activeHabitGroups(settings).some((g) => g.id === 'life' && g.keys.includes('h_rel1')), true);

  const items = [
    { id: 'goal1', kind: 'goal', p: 'work', t: 'الاستقرار المادي', why: 'راحة بالي', st: 'active', done: false, at: 10 },
    { id: 'goal2', kind: 'goal', p: 'health', t: 'لياقة عالية', st: 'frozen', done: false, at: 20 },
    { id: 'proj1', kind: 'project', p: 'work', parentId: 'goal1', t: 'إطلاق المتجر', outcome: 'أول ١٠ مبيعات', st: 'active', f: true, m: 'steps', steps: [{ id: 's1', t: 'تجهيز الصفحة', done: false }], done: false, at: 30 },
    { id: 'proj2', kind: 'project', p: 'health', parentId: 'goal2', t: 'برنامج جري شهر', outcome: '٥ كيلو متواصل', st: 'frozen', pri: true, m: 'steps', done: false, at: 40 },
    { id: 'projDone', kind: 'project', p: 'work', parentId: 'goal1', t: 'تسجيل الدومين', st: 'active', done: true, dAt: 50 },
  ];
  assert.equal(itemKind(items[0]), 'goal');
  assert.equal(itemKind(items[2]), 'project');
  assert.equal(itemStatus(items[2]), 'active');
  assert.equal(itemStatus(items[3]), 'frozen');
  assert.equal(itemStatus(items[4]), 'done');

  const tasks = [
    { id: 't1', t: 'تصميم الهيدر', due: '2026-11-25', goalId: 'proj1', done: false, at: 1 },
    { id: 't2', t: 'ربط الدفع', due: '2026-11-25', goalId: 'proj1', done: false, at: 2 },
    { id: 't3', t: 'اختبار الطلب', due: '2026-11-25', goalId: 'proj1', done: false, at: 3 },
    { id: 't4', t: 'مهمة مجمّدة لبعدين', due: '', goalId: 'proj2', done: false, at: 4 },
    { id: 't5', t: 'مهمة خلصت النهاردة', due: '2026-11-25', goalId: 'proj1', done: true, dAt: new Date('2026-11-25T14:00:00').getTime(), at: 5 },
  ];
  assert.equal(todayOpenTasks(tasks, '2026-11-25').length, 3);
  assert.equal(canAddTodayTask(tasks, '2026-11-25').ok, false); // وصلنا حد الـ ٣ مهام!
  assert.equal(canAddTodayTask(tasks, '2026-11-25', 't1').ok, true); // لو بنعدّل مهمة من التلاتة مسموح

  const sys = systemState(items, tasks, settings, { today: '2026-11-25' });
  assert.equal(sys.activeProject.id, 'proj1');
  assert.equal(sys.activeChain.area.name, 'شغل');
  assert.equal(sys.activeChain.goal.t, 'الاستقرار المادي');
  assert.equal(sys.activeChain.nextStep, 'تجهيز الصفحة');
  assert.equal(sys.frozenProjects.length, 1);
  assert.equal(sys.frozenGoals.length, 1);
  assert.equal(sys.frozenHabits.length, 1);
  assert.equal(sys.frozenTasks.length, 1);
  assert.equal(sys.frozenTotal, 4);
  assert.equal(sys.todayOpen.count, 3);
  assert.equal(sys.todayOpen.atLimit, true);
  assert.equal(sys.completedProjects.length, 1);

  // شجرة المجال بتربط الهدف بمشاريعه والعادات مباشرة بالمجال
  const workArea = sys.areas.find((x) => x.area.id === 'work');
  assert.equal(workArea.hasActiveProject, true);
  assert.equal(workArea.goals.length, 1);
  assert.equal(workArea.goals[0].projects.length, 1);
  assert.equal(workArea.goals[0].projects[0].project.id, 'proj1');
  const lifeArea = sys.areas.find((x) => x.area.id === 'life');
  assert.equal(lifeArea.activeHabits.some((h) => h.k === 'h_rel1'), true);
});

test('خريطة المجالات: كل مشروع شغّال بيظهر في مجاله، مش الأول بس', () => {
  const settings = normalizeSettings({});
  const items = [
    { id: 'pWork', kind: 'project', p: 'work', t: 'كورس eCIR', st: 'active', pri: true, done: false, at: 30 },
    { id: 'pDeen', kind: 'project', p: 'deen', t: 'حفظ صفحة', st: 'active', done: false, at: 20 },
    { id: 'pGrow', kind: 'project', p: 'growth', t: 'خطة الإنجليزي', st: 'active', done: false, at: 10 },
    { id: 'pGrow2', kind: 'project', p: 'growth', t: 'مشروع مجمّد', st: 'frozen', done: false, at: 5 },
  ];
  const sys = systemState(items, [], settings, { today: '2026-12-08' });
  const byId = (id) => sys.areas.find((x) => x.area.id === id);
  assert.equal(sys.activeChain.project.id, 'pWork'); // الأول زي ما هو
  assert.deepEqual(sys.extraActiveProjects.map((c) => c.project.id), ['pDeen', 'pGrow']);
  assert.deepEqual(byId('work').activeProjects.map((c) => c.project.id), ['pWork']);
  assert.deepEqual(byId('deen').activeProjects.map((c) => c.project.id), ['pDeen']);
  assert.deepEqual(byId('growth').activeProjects.map((c) => c.project.id), ['pGrow']); // المجمّد مش منهم
  assert.equal(byId('deen').hasActiveProject, true);
  assert.equal(byId('deen').activeProject.project.id, 'pDeen');
  assert.equal(byId('health').hasActiveProject, false);
  assert.deepEqual(byId('health').activeProjects, []);
});

test('تقييم الصلوات الخمس (١–٥ خشوع واستعداد) + التوافق مع الأيام القديمة وملخص AI', () => {
  let d = {};
  d = { ...d, ...setPrayerScore(d, 'fajr', 5) };
  assert.equal(d.salah, 1);
  assert.equal(d.fajr, 2);
  assert.equal(d.prayers.fajr, 5);
  d = { ...d, ...setPrayerScore(d, 'dhuhr', 3) };
  d = { ...d, ...setPrayerScore(d, 'asr', 4) };
  const ps = prayerSummary(d);
  assert.equal(ps.count, 3);
  assert.equal(ps.ratedCount, 3);
  assert.equal(ps.avg, 4);
  assert.equal(ps.prayed.fajr, true);
  assert.equal(ps.prayed.isha, false);

  // مسح صلاة واحدة بيحافظ على تقييم الباقي
  d = { ...d, ...setPrayerScore(d, 'dhuhr', 0) };
  const ps2 = prayerSummary(d);
  assert.equal(ps2.count, 2);
  assert.equal(ps2.scores.fajr, 5);
  assert.equal(ps2.scores.asr, 4);
  assert.equal(ps2.avg, 4.5);

  // التوافق مع أيام قديمة (boolean بدون تقييم رقمي)
  const legacy = prayerSummary({ prayers: { fajr: true, dhuhr: true, asr: false, maghrib: false, isha: false }, salah: 2 });
  assert.equal(legacy.count, 2);
  assert.equal(legacy.ratedCount, 0);
  assert.equal(legacy.avg, null);

  // ملخص اليوم للذكاء الاصطناعي يعرض تقييم الصلوات ومتوسط الخشوع
  const dig = dayDigest('2026-11-26', d, {});
  assert.match(dig, /فجر 5\/5/);
  assert.match(dig, /متوسط الخشوع 4\.5\/5/);
});

test('الأهداف بقياس (ساعات إنجليزي، كتاب، كورس) + فصل حفظ ومراجعة القرآن + أوقات وتنبيهات العادات', () => {
  assert.equal(fmtRemTime('06:30'), '٦:٣٠ ص');
  assert.equal(fmtRemTime('21:05'), '٩:٠٥ م');
  assert.equal(fmtRemTime('00:15'), '١٢:١٥ ص');
  assert.equal(fmtRemTime(''), '');

  const settings = normalizeSettings({
    habits: [
      { k: 'wird', n: 'مراجعة القرآن', g: 'deen', on: true, numK: 'wirdp', numU: 'صفحة', rem: '05:30' },
      { k: 'hifz', n: 'حفظ القرآن', g: 'deen', on: true, numK: 'hifzp', numU: 'صفحة', rem: '06:00' },
      { k: 'read', n: 'قراءة', g: 'growth', on: true, numK: 'readp', numU: 'صفحة', rem: '22:00' },
      { k: 'eng', n: 'إنجليزي', g: 'growth', on: true, numK: 'engm', numU: 'دقيقة', rem: '08:00' },
      { k: 'tech', n: 'تعلم تقني', g: 'growth', on: true, numK: 'techm', numU: 'دقيقة' }, // بدون ميعاد
    ],
  });

  const days = [
    { key: '2026-11-25', data: { engm: '45', readp: '4', hifzp: '1', wirdp: '5' } },
    { key: '2026-11-26', data: { engm: '45', readp: '6', hifzp: '0.5', wirdp: '5' } },
  ];

  const items = [
    { id: 'gDir', kind: 'goal', p: 'work', t: 'استقرار مادي', st: 'active', done: false, at: 1 },
    { id: 'pIncome', kind: 'project', p: 'work', parentId: 'gDir', t: 'عطور البداية', st: 'active', f: true, m: 'steps', done: false, at: 2 },
    { id: 'gEng', kind: 'goal', p: 'growth', t: '٣٠ ساعة إنجليزي', st: 'active', m: 'habit', src: { kind: 'sum', k: 'engm', div: 60 }, target: 30, unit: 'ساعة', from: '2026-11-25', done: false, at: 3 },
    { id: 'gBook', kind: 'goal', p: 'growth', t: 'كتاب العادات الذرية', st: 'active', m: 'habit', src: { kind: 'sum', k: 'readp' }, target: 200, unit: 'صفحة', from: '2026-11-25', done: false, at: 4 },
    { id: 'gCourse', kind: 'goal', p: 'growth', t: 'كورس Node.js', st: 'active', m: 'manual', cur: 6, target: 20, unit: 'درس', done: false, at: 5 },
    { id: 'gHifz', kind: 'goal', p: 'deen', t: 'حفظ جزء عمّ', st: 'active', m: 'habit', src: { kind: 'sum', k: 'hifzp' }, target: 20, unit: 'صفحة', from: '2026-11-25', done: false, at: 6 },
  ];

  assert.equal(hasGoalTarget(items[0]), false);
  assert.equal(hasGoalTarget(items[2]), true);

  const sys = systemState(items, [], settings, { days, today: '2026-11-26' });
  // قاعدة الـ ٣ مشاريع سليمة، والأهداف بقياس تتتبع لوحدها
  assert.equal(sys.activeProject.id, 'pIncome');
  assert.equal(sys.trackedGoals.length, 4);

  const evEng = sys.evals.get('gEng');
  assert.equal(evEng.cur, 1.5); // 90 دقيقة / 60 = 1.5 ساعة
  assert.equal(evEng.unit, 'ساعة');
  assert.equal(evEng.pct, 5);
  assert.match(evEng.sourceLabel, /ساعات «إنجليزي»/);

  const evBook = sys.evals.get('gBook');
  assert.equal(evBook.cur, 10);
  assert.equal(evBook.pct, 5);

  const evCourse = sys.evals.get('gCourse');
  assert.equal(evCourse.cur, 6);
  assert.equal(evCourse.pct, 30);

  const evHifz = sys.evals.get('gHifz');
  assert.equal(evHifz.cur, 1.5);
  assert.match(evHifz.sourceLabel, /حفظ القرآن/);

  // linkedHabits بترجع مفاتيح العادات المرتبطة بالأهداف بقياس
  assert.equal(sys.gsum.linkedHabits.has('eng'), true);
  assert.equal(sys.gsum.linkedHabits.has('read'), true);
  assert.equal(sys.gsum.linkedHabits.has('hifz'), true);

  // ترتيب العادات زمنياً حسب وقت التذكير (اللي ليه وقت قبل اللي من غير وقت)
  const growthArea = sys.areas.find((a) => a.area.id === 'growth');
  assert.deepEqual(growthArea.activeHabits.map((h) => h.k), ['eng', 'read', 'tech']);
  const growthGrp = activeHabitGroups(settings).find((g) => g.id === 'growth');
  assert.deepEqual(growthGrp.keys, ['eng', 'read', 'tech']);

  // تنبيهات العادات تشتغل في وقت كل عادة منفصلة (مراجعة vs حفظ) وتختفي لو اتسجلت
  const r1 = dueReminders({ settings, day: {}, tasks: [], today: '2026-11-26', nowHHMM: '05:35' });
  assert.equal(r1.some((x) => x.key === 'habit:wird'), true);
  assert.equal(r1.some((x) => x.key === 'habit:hifz'), false);
  const r2 = dueReminders({ settings, day: { hifz: 2 }, tasks: [], today: '2026-11-26', nowHHMM: '06:05' });
  assert.equal(r2.some((x) => x.key === 'habit:hifz'), false); // اتسجلت فمايتبعتش تاني
  const r3 = dueReminders({ settings, day: {}, tasks: [], today: '2026-11-26', nowHHMM: '06:05' });
  assert.equal(r3.some((x) => x.key === 'habit:hifz'), true);
});

test('تاب الوقت: أول ساعة شغل، وكمّل اللي قبلها، وعادتك، وقفل الفترات', () => {
  const d = { hrs: { 6: { c: 'sleep', auto: 1 }, 9: { c: 'move' }, 11: { c: 'work' }, 12: { c: 'work' }, 2: { c: 'work' } } };
  // أول شغل بترتيب اليوم (من ٤ الفجر)، مش أصغر رقم: ١١ مش ٢ بالليل
  assert.equal(firstCatHour(d, 'work'), 11);
  assert.equal(firstCatHour(d, 'learn'), null);
  assert.equal(firstCatHour({}, 'work'), null);
  // كمّل: آخر ساعة متسجلة قبل الساعة دي، والنوم مابيتحسبش
  assert.deepEqual(lastCatBefore(d, 14), { h: 12, c: 'work' });
  assert.deepEqual(lastCatBefore(d, 10), { h: 9, c: 'move' });
  assert.equal(lastCatBefore(d, 8), null); // اللي قبلها نوم بس
  assert.deepEqual(lastCatBefore(d, 3), { h: 2, c: 'work' }); // بعد نص الليل لسه نفس اليوم

  // عادتك من آخر ٧ أيام: اليوم بيدخل لو فيه ٤ ساعات غير النوم
  const full = (first, distract) => {
    const hrs = { 5: { c: 'sleep' } };
    for (let h = first; h < first + 4; h += 1) hrs[h] = { c: 'work' };
    for (let i = 0; i < distract; i += 1) hrs[20 + i] = { c: 'distract' };
    return { hrs };
  };
  const days = [
    { key: '2026-11-25', data: full(10, 1) },
    { key: '2026-11-26', data: full(11, 3) },
    { key: '2026-11-27', data: full(9, 2) },
    { key: '2026-11-24', data: { hrs: { 16: { c: 'work' } } } }, // ساعة واحدة: مابتدخلش متوسط المجالات
  ];
  const b = timeBaseline(days, '2026-11-28');
  assert.equal(b.n, 3);
  assert.equal(b.by.distract, 2);
  assert.equal(b.by.work, 4);
  assert.equal(b.firstWork, 10); // وسيط ٩ و١٠ و١١ و١٦
  // اليوم نفسه مابيدخلش، وأقل من ٣ أيام = لسه بدري نقارن
  const few = timeBaseline(days.slice(0, 2), '2026-11-28');
  assert.equal(few.by, null);
  assert.equal(few.firstWork, null);
  assert.equal(timeBaseline(days, '2026-11-26').by, null);

  // قفل الفترات
  assert.deepEqual(periodFold('now', 0, 5), { open: true, kind: 'now' });
  assert.deepEqual(periodFold('future', 0, 4), { open: false, kind: 'future' });
  assert.deepEqual(periodFold('past', 8, 8), { open: false, kind: 'full' });
  assert.deepEqual(periodFold('past', 3, 8), { open: true, kind: 'gaps' });
  assert.deepEqual(periodFold('past', 0, 8), { open: false, kind: 'empty' });
});

test('تاب الوقت: المجالات بتترتب بالأكتر استخدام (بإيدك، آخر ٣٠ يوم، من غير النهارده)', () => {
  const days = [
    { key: '2026-11-27', data: { hrs: { 9: { c: 'work' }, 10: { c: 'work' }, 20: { c: 'distract' }, 1: { c: 'sleep', auto: 1 }, 2: { c: 'sleep', auto: 1 } } } },
    { key: '2026-11-26', data: { hrs: { 9: { c: 'work' }, 18: { c: 'learn' }, 19: { c: 'learn' }, 8: { c: 'move' } } } },
    { key: '2026-11-28', data: { hrs: { 8: { c: 'move' }, 9: { c: 'move' }, 10: { c: 'move' } } } }, // النهارده: مابيتحسبش
    { key: '2026-10-01', data: { hrs: { 8: { c: 'move' }, 9: { c: 'move' }, 10: { c: 'move' } } } }, // أقدم من ٣٠ يوم
    { key: '2026-11-25', data: { hrs: { 7: { c: '', t: 'ملاحظة من غير مجال' } } } },
  ];
  const use = timeCatUsage(days, '2026-11-28');
  assert.deepEqual(use, { work: 3, distract: 1, learn: 2, move: 1 }); // النوم auto مابيدخلش
  const cats = ['sleep', 'work', 'learn', 'move', 'health', 'distract'].map((id) => ({ id }));
  // الأكتر الأول، واللي بنفس العدد بترتيب الإعدادات (move قبل distract)، واللي ماستخدمتهوش في الآخر
  assert.deepEqual(sortTimeCats(cats, use).map((c) => c.id), ['work', 'learn', 'move', 'distract', 'sleep', 'health']);
  assert.deepEqual(sortTimeCats(cats, {}).map((c) => c.id), cats.map((c) => c.id)); // من غير بيانات: زي الإعدادات
});

test('حكم اليوم: الهدف الأول وبعده عادتك، والنهارده "فاضل" مش "ناقص"', () => {
  assert.equal(durAr(20), '٢٠ دقيقة');
  assert.equal(durAr(10), '١٠ دقايق'); // من ٣ لـ ١٠ جمع
  assert.equal(durAr(3), '٥ دقايق');
  assert.equal(durAr(60), 'ساعة');
  assert.equal(durAr(90), 'ساعة ونص');
  assert.equal(durAr(120), 'ساعتين');
  assert.equal(durAr(180), '٣ ساعات');

  // عادتك في العادات والمزاج: الأيام اللي فيها قيمة بس، و٣ أيام على الأقل
  const days = [
    { key: '2026-11-25', data: { wird: 2, azkm: 2, mood: 3 } },
    { key: '2026-11-26', data: { wird: 2, mood: 4 } },
    { key: '2026-11-27', data: { wird: 2, azkm: 2, azke: 2, mood: 2 } },
    { key: '2026-11-24', data: { sleep: '23:00' } }, // مفيش عادات ولا مزاج: مابيدخلش
  ];
  const hb = dayBaselines(days, '2026-11-28');
  assert.equal(hb.habits, 2);
  assert.equal(hb.mood, 3);
  assert.deepEqual(dayBaselines(days.slice(0, 2), '2026-11-28'), { habits: null, mood: null });

  const tbase = { by: { work: 5, distract: 0.8 }, firstWork: 8 };
  const st = (v, id) => [...v.core, ...v.time, ...(v.tasks ? [v.tasks] : [])].find((r) => r.id === id);

  // يوم خلص: كل حاجة ليها حكم نهائي
  const past = {
    sleep: '23:30', wake: '05:30', mood: 2,
    hrs: { 11: { c: 'work' }, 12: { c: 'work' }, 13: { c: 'work' }, 20: { c: 'distract' }, 21: { c: 'distract' }, 22: { c: 'distract' } },
  };
  const v1 = dayVerdict(past, { isToday: false, tbase, hb });
  assert.equal(st(v1, 'sleep').state, 'warn'); // ٦ ساعات والمطلوب ٧:٣٠
  assert.equal(st(v1, 'sleep').tag, 'أقل من المطلوب بساعة ونص');
  assert.equal(st(v1, 'work').state, 'warn'); // ٣ من ٧
  assert.equal(st(v1, 'mood').state, 'warn'); // ٢ وعادتك ٣
  assert.equal(st(v1, 'top').state, 'none'); // ماتكتبتش في يوم خلص
  assert.equal(st(v1, 'first').tag, 'اتأخرت ٣ ساعات'); // ١١ وعادتك ٨
  assert.equal(st(v1, 'distract').state, 'warn');
  assert.ok(v1.warnBig);
  assert.equal(v1.big, 'الشاشة والتشتيت ٣ ساعات، وعادتك أقل من ساعة.'); // أكبر فرق عن عادتك: ٣ ساعات وعادتك أقل من ساعة
  assert.equal(v1.bigLabel, 'أكبر فرق عن عادتك');
  // لو مفيش فرق عن العادة، أكبر فرق عن الهدف
  const v1b = dayVerdict({ sleep: '01:00', wake: '06:00', hrs: { 8: { c: 'work' }, 9: { c: 'work' }, 10: { c: 'work' }, 11: { c: 'work' } } }, { isToday: false, tbase, hb });
  assert.equal(v1b.bigLabel, 'أكبر فرق عن المطلوب');

  // النهارده الساعة ١٠ الصبح: الشغل "فاضل"، والمزاج "بالليل"، ومفيش "ناقص"
  const today = { sleep: '23:30', wake: '07:00', hrs: { 8: { c: 'work' }, 9: { c: 'work' } }, wird: 2 };
  const v2 = dayVerdict(today, { isToday: true, hour: 10, tbase, hb, tasks: { open: 2, done: 1, proj: 'ورقة اليوم' } });
  assert.equal(st(v2, 'sleep').state, 'ok');
  assert.equal(st(v2, 'work').state, 'wait');
  assert.equal(st(v2, 'work').tag, 'فاضل ٥ ساعات');
  assert.equal(st(v2, 'habits').state, 'wait');
  assert.equal(st(v2, 'mood').tag, 'بالليل');
  assert.equal(st(v2, 'first').tag, 'زي عادتك');
  assert.equal(st(v2, 'tasks').tag, 'فاضل ٢');
  assert.equal(v2.counts.warn, 0);
  assert.equal(v2.big, 'مفيش حاجة خرجت عن عادتك لحد دلوقتي.');
  assert.equal(v2.bigLabel, '');
  assert.ok(!v2.empty);

  // النهارده الساعة ٢ الضهر ومابدأتش شغل وعادتك ٨: ده تنبيه حقيقي
  const v3 = dayVerdict({ hrs: { 9: { c: 'rest' } } }, { isToday: true, hour: 14, tbase, hb });
  assert.equal(st(v3, 'first').state, 'warn');

  // يوم فاضي ويوم إجازة
  const empty = dayVerdict({}, { isToday: true });
  assert.equal(empty.big, 'لسه مفيش تسجيل النهارده.');
  assert.equal(empty.bigLabel, ''); // مفيش «أكبر فرق» فوق «مفيش تسجيل»
  assert.ok(empty.empty);
  assert.equal(st(dayVerdict({}, { isToday: false }), 'work').state, 'none');
  const off = dayVerdict({ workOff: 1, hrs: { 10: { c: 'rest' } } }, { isToday: false, tbase, hb });
  assert.equal(st(off, 'work').show, 'إجازة');
  assert.equal(st(off, 'work').unit, '');
});

test('زرار سجّل: الـ ٥ الأساسيين الناقصين بس، والشاشة من التشتيت بسقفها', () => {
  assert.deepEqual(CORE_KEYS, ['sleep', 'habits', 'work', 'mood', 'top']);
  assert.deepEqual(coreMissing({}), ['sleep', 'habits', 'work', 'mood', 'top']);
  // الشغل بيتحسب متسجل من تاب الوقت أو يوم إجازة، والشاشة مش من الأساسي خالص
  const d = { sleep: '23:30', wake: '06:30', wird: 2, hrs: { 9: { c: 'work' } }, screen: '3:00' };
  assert.deepEqual(coreMissing(d), ['mood', 'top']);
  assert.deepEqual(coreMissing({ workOff: 1, mood: 4, top: 'خلصت التقرير' }), ['sleep', 'habits']);

  // الشاشة = ساعات «تشتيت»: فوق السقف (٣ في الإعدادات) تنبيه حتى من غير عادة
  const hrs = { 9: { c: 'work' }, 18: { c: 'distract' }, 19: { c: 'distract' }, 20: { c: 'distract' }, 21: { c: 'distract' } };
  const v = dayVerdict({ hrs }, { isToday: false });
  const row = v.time.find((r) => r.id === 'distract');
  assert.equal(row.name, 'الشاشة والتشتيت');
  assert.equal(row.state, 'warn');
  assert.equal(row.tag, 'فوق سقف الشاشة');
  assert.equal(row.ref, 'سقفك ٣');
  // تحت السقف ومن غير عادة: في السليم
  const ok = dayVerdict({ hrs: { 9: { c: 'work' }, 20: { c: 'distract' } } }, { isToday: false }).time.find((r) => r.id === 'distract');
  assert.equal(ok.state, 'ok');
  assert.equal(ok.tag, 'تحت سقفك');
});

test('تاب الوقت: الساعة تتقسم نصين، وكل نص بيتحسب نص ساعة', () => {
  // الساعة الكاملة زي ما هي، والمقسومة فيها b للنص التاني
  assert.equal(hourHalves({ c: 'work' }), null);
  assert.deepEqual(hourHalves({ c: 'deen', t: 'ورد', b: { c: 'learn' } }), [{ c: 'deen', t: 'ورد' }, { c: 'learn', t: '' }]);
  assert.deepEqual(hourParts({ c: 'work' }), [{ c: 'work', t: '', w: 1 }]);
  assert.deepEqual(hourParts(undefined), []);
  assert.equal(hourDone({ c: 'work' }), true);
  assert.equal(hourDone({ c: 'deen', b: { c: '' } }), false); // النص التاني لسه فاضي
  assert.equal(hourDone({ c: '', t: 'ملاحظة' }), false);

  // الساعة الكاملة = نصّين بنفس المجال، وملاحظتها في النص الأول (عشان ماتتكتبش مرتين في السطرين)
  const whole = { c: 'work', t: 'ورقة اليوم' };
  assert.deepEqual(hourSlots(whole), [{ c: 'work', t: 'ورقة اليوم' }, { c: 'work', t: '' }]);
  assert.deepEqual(hourSlots(undefined), [{ c: '', t: '' }, { c: '', t: '' }]);
  assert.deepEqual(setHalf(whole, 1, { c: 'deen' }), { c: 'work', t: 'ورقة اليوم', b: { c: 'deen' } });
  assert.deepEqual(setHalf(whole, 0, { c: 'deen', t: 'أذكار' }), { c: 'deen', t: 'أذكار', b: { c: 'work' } });
  assert.deepEqual(setHalf(whole, 0, { c: 'deen' }), { c: 'deen', t: 'ورقة اليوم', b: { c: 'work' } }); // الفرشاة بتسيب الملاحظة مكانها
  // لو النصين بقوا زي بعض، ترجع ساعة واحدة
  assert.deepEqual(setHalf({ c: 'work', b: { c: 'deen' } }, 1, { c: 'work' }), { c: 'work' });
  assert.deepEqual(setHalf(whole, 1, { c: 'work' }), whole); // نفس المجال: مفيش تقسيم
  // مسح نص واحد بيسيب التاني، ومسح النصين بيمسح الساعة
  assert.deepEqual(setHalf({ c: 'work', b: { c: 'deen' } }, 0, { c: '', t: '' }), { c: '', b: { c: 'deen' } });
  assert.equal(setHalf({ c: '', b: { c: 'deen' } }, 1, { c: '', t: '' }), null);
  assert.equal(packHour({ c: '' }, { c: '' }), null);
  // الملاحظة لوحدها من غير المجال بتتغيّر وتسيب المجال
  assert.deepEqual(setHalf({ c: 'work', b: { c: 'deen' } }, 1, { t: 'ورد' }), { c: 'work', b: { c: 'deen', t: 'ورد' } });
  // اللي بيتعدّل في شاشة الساعة
  assert.deepEqual(hourPartAt({ c: 'work', t: 'x' }, 1), { c: 'work', t: '' });
  assert.deepEqual(hourPartAt({ c: 'work', t: 'x' }, 0), { c: 'work', t: 'x' });

  // المدة بالأنصاص من أي سطر، ومن غير ما تعدّي بداية اليوم الجاي (٤ الفجر)
  assert.deepEqual(halfSpan(7, 1, 3), [[7, 1], [8, 0], [8, 1]]);
  assert.deepEqual(halfSpan(7, 0, 1), [[7, 0]]);
  assert.deepEqual(halfSpan(23, 1, 2), [[23, 1], [0, 0]]);
  assert.deepEqual(halfSpan(3, 0, 6), [[3, 0], [3, 1]]);
  assert.deepEqual(halfSpan(4, 0, 2, 5), [[4, 0], [4, 1]]); // يوم بيبدأ ٥: الساعة ٤ آخره
  assert.deepEqual(hourPartAt({ c: 'work', t: 'x' }, null), { c: 'work', t: 'x' });
  assert.deepEqual(hourPartAt({ c: 'work', b: { c: 'deen', t: 'ورد' } }, 1), { c: 'deen', t: 'ورد' });

  // الحساب: نص ساعة = ٠٫٥
  const d = { hrs: { 7: { c: 'deen', b: { c: 'learn' } }, 8: { c: 'learn' }, 9: { c: '', b: { c: 'work', t: 'eCIR' } } } };
  const tb = timeByCat(d);
  assert.equal(tb.total, 2.5);
  assert.equal(tb.by.learn, 1.5);
  assert.equal(tb.by.deen, 0.5);
  assert.equal(tb.by.work, 0.5);
  assert.equal(firstCatHour(d, 'work'), 9);
  assert.deepEqual(lastCatBefore(d, 8), { h: 7, c: 'learn' }); // آخر حاجة في الساعة المقسومة هي النص التاني
  assert.deepEqual(timeCatUsage([{ key: '2026-11-28', data: d }], '2026-11-29'), { deen: 1, learn: 2, work: 1 });
  assert.match(dayDigest('2026-11-28', d), /9:30 شغل \(eCIR\)/);

  // الكلام
  assert.equal(fmtHours(0.5), 'نص ساعة');
  assert.equal(fmtHours(1.5), 'ساعة ونص');
  assert.equal(fmtHours(2.5), 'ساعتين ونص');
  assert.equal(fmtHours(3.5), '٣ ساعات ونص');
  assert.equal(fmtHalfHour(19, 0), '٧ م');
  assert.equal(fmtHalfHour(19, 1), '٧:٣٠ م');
  assert.equal(fmtHalfHour(0, 1), '١٢:٣٠ ص');
  // "من ٢٤ ساعة" من غير الصفر العربي اللي شكله نقطة
  assert.equal(loggedNum(0), 'لسه');
  assert.equal(loggedNum(0.5), 'نص');
  assert.equal(loggedNum(3.5), '٣٫٥');
  assert.equal(loggedNum(10), '١٠');
});

test("قاعدة ٣ مشاريع شغّالة: الرابع بيجمّد الأقدم، واللي شغّال أصلاً مابيجمّدش حاجة", () => {
  const P = (id, at, st) => ({ id, kind: "project", t: id, st, f: st === "active", at });
  const two = [P("a", 1, "active"), P("b", 2, "active"), { id: "g", kind: "goal", t: "g", st: "active" }];
  assert.equal(ACTIVE_PROJECT_LIMIT, 3);
  assert.equal(projectToFreeze(two, "new"), null);
  const three = [...two, P("c", 3, "active"), P("z", 9, "frozen")];
  assert.equal(projectToFreeze(three, "new").id, "a");
  assert.equal(projectToFreeze(three, "b"), null);
  assert.equal(projectToFreeze(three, "z").id, "a");
});

test('النوم من تاب الوقت بالتاريخ العادي من ١٢ بالليل', () => {
  const S = (...hs) => Object.fromEntries(hs.map((h) => [String(h), { c: 'sleep' }]));
  // نمت ٢ بالليل وصحيت ٩: ساعة ٢ و٣ في صفحة امبارح (اليوم بيبدأ ٤)، والباقي في صفحة النهارده
  assert.deepEqual(sleepFromTime(S(2, 3), S(4, 5, 6, 7, 8), 4), { sleep: '02:00', wake: '09:00', nap: 0 });
  // نمت ١١ بالليل قبل ١٢: النومة كلها لليوم اللي صحيت فيه
  assert.deepEqual(sleepFromTime(S(23, 0, 1, 2, 3), S(4, 5, 6), 4), { sleep: '23:00', wake: '07:00', nap: 0 });
  // صحيت نص ساعة للفجر ورجعت نمت: الصحيان هو ٤:٣٠، واللي بعده نوم تاني (٤ ساعات)، والمجموع = كل الأنصاص (٨ ونص)
  const fajr = { ...S(5, 6, 7, 8), 4: { c: 'sleep', b: { c: 'deen' } } };
  assert.deepEqual(sleepFromTime(S(0, 1, 2, 3), fajr, 4), { sleep: '00:00', wake: '04:30', nap: 240 });
  // قيلولة الضهر مابتغلبش نومة الليل، وبتروح للقيلولة
  assert.deepEqual(sleepFromTime(S(1, 2, 3), S(4, 5, 6, 15), 4), { sleep: '01:00', wake: '07:00', nap: 60 });
  // أنصاص الساعات: نمت ١:٣٠ وصحيت ٧:٣٠
  const half = { ...S(2, 3), 1: { c: '', b: { c: 'sleep' } } };
  assert.deepEqual(sleepFromTime(half, { ...S(4, 5, 6), 7: { c: 'sleep', b: { c: 'work' } } }, 4), { sleep: '01:30', wake: '07:30', nap: 0 });
  // النوم اللي بدأ ١١ بالليل وكمّل بعد ١٢ تبع بكرة، مش النهارده
  assert.equal(sleepFromTime({}, S(23, 0, 1, 2, 3), 4), null);
  assert.equal(sleepFromTime({}, {}, 4), null);
  // اليوم بيبدأ ٣: ساعة ٢ لسه في صفحة امبارح
  assert.deepEqual(sleepFromTime(S(2), S(3, 4, 5, 6, 7, 8), 3), { sleep: '02:00', wake: '09:00', nap: 0 });
  // تلوين ساعة شغل مابيغيّرش النوم، وتلوين ساعة نوم بيغيّره
  const day = S(4, 5);
  assert.equal(sleepSlotsKey({ ...day, 10: { c: 'work' } }), sleepSlotsKey(day));
  assert.notEqual(sleepSlotsKey({ ...day, 6: { c: 'sleep' } }), sleepSlotsKey(day));
  assert.equal(sleepSlotsKey(''), '');
});

test('نومة الليل قبل القيلولة، والمجموع = كل أنصاص النوم (أيام حقيقية، اليوم بيبدأ ٥)', () => {
  const S = (...hs) => Object.fromEntries(hs.map((h) => [String(h), { c: 'sleep' }]));
  // ١ ديسمبر: نوم ١٢ لـ ٥، الفجر والحفظ ٥ لـ ٦، ورجع نام ٦ لـ ١٢:٣٠ ← الليل ٥ ساعات + نوم تاني ٦ ونص = ١١ ونص (مش ١٢ ونص)
  const dec1 = sleepFromTime(S(0, 1, 2, 3, 4), { 5: { c: 'deen' }, ...S(6, 7, 8, 9, 10, 11), 12: { c: 'sleep', b: { c: 'rest' } } }, 5);
  assert.deepEqual(dec1, { sleep: '00:00', wake: '05:00', nap: 390 });
  assert.equal(sleepTotal(dec1), 690);
  // ٢ ديسمبر: نوم ٢:٣٠ لـ ٥، وبالليل ٧:٣٠ لـ ١٠:٣٠ ← نومة الليل هي اللي فازت (مش الأطول)، والمجموع ٥ ونص (مش ٣)
  const prev2 = { 1: { c: 'distract' }, 2: { c: 'distract', b: { c: 'sleep' } }, ...S(3, 4) };
  const cur2 = { 5: { c: 'deen' }, 19: { c: 'rest', b: { c: 'sleep' } }, ...S(20, 21), 22: { c: 'sleep', b: { c: 'work' } }, 0: { c: 'distract', b: { c: 'sleep' } }, ...S(1, 2, 3, 4) };
  const dec2 = sleepFromTime(prev2, cur2, 5);
  assert.deepEqual(dec2, { sleep: '02:30', wake: '05:00', nap: 180 });
  assert.equal(sleepTotal(dec2), 330);
  // سهرت للصبح ونمت ٦ لـ ١ الضهر: مفيش نوم بالليل، فأطول نومة هي «نمت/صحيت»
  assert.deepEqual(sleepFromTime({}, S(6, 7, 8, 9, 10, 11, 12), 5), { sleep: '06:00', wake: '13:00', nap: 0 });
  // المجموع: القيلولة بأرقام عربي أو فاضية، ومن غير نمت/صحيت مفيش مجموع
  assert.equal(sleepTotal({ sleep: '23:30', wake: '06:30', nap: '٢٠' }), 440);
  assert.equal(sleepTotal({ sleep: '23:30', wake: '06:30' }), 420);
  assert.equal(sleepTotal({ nap: '60' }), null);
  // الرقم اللي «اليوم» بيقارنه بالمطلوب هو المجموع
  assert.equal(dayNums({ sleep: '00:00', wake: '05:00', nap: '390' }).sleep, 690);
});

test('النوم ليه حد أقصى: أكتر من ٩ ساعات في اليوم كله (بالنوم التاني) يبقى خلل', () => {
  // الإعداد: ٩ لو مش متكتب، ولو اتكتب تحت المطلوب يرجع لحاجة فوقه
  assert.equal(normalizeSettings().sleepMax, 9);
  assert.equal(normalizeSettings({ sleepMax: 10 }).sleepMax, 10);
  assert.equal(normalizeSettings({ sleepTarget: 7.5, sleepMax: 6 }).sleepMax, 9);
  assert.equal(normalizeSettings({ sleepTarget: 9.5 }).sleepMax, 10.5);

  const st = (d) => dayVerdict(d, { isToday: false }).core.find((r) => r.id === 'sleep');
  assert.equal(st({ sleep: '23:00', wake: '07:00' }).state, 'ok'); // ٨ ساعات
  assert.equal(st({ sleep: '22:00', wake: '07:00' }).state, 'ok'); // ٩ بالظبط لسه تمام
  const s1 = st({ sleep: '22:00', wake: '07:30' }); // ٩ ونص
  assert.equal(s1.state, 'warn');
  assert.equal(s1.tag, 'أكتر من الحد ب٣٠ دقيقة');
  // ١ ديسمبر: الليل ٥ ساعات بس، بس مع النوم التاني المجموع ١١:٣٠ ← فوق الحد
  const s2 = st({ sleep: '00:00', wake: '05:00', nap: '390' });
  assert.equal(s2.state, 'warn');
  assert.equal(s2.tag, 'أكتر من الحد بساعتين ونص');
  assert.equal(s2.big, 'نمت ١١:٣٠، والحد ٩:٠٠.');
  assert.match(s2.ref, /منهم ٦:٣٠ نوم تاني، المطلوب من ٧:٣٠ لـ ٩:٠٠/);
  // أكبر فرق في اليوم بيطلع هو النوم الزيادة لو مفيش حاجة تانية
  assert.equal(dayVerdict({ sleep: '00:00', wake: '05:00', nap: '390' }, { isToday: false }).big, 'نمت ١١:٣٠، والحد ٩:٠٠.');

  // تحدّي النوم: اليوم بيتحسب بس لو بين المطلوب والحد
  const days = [
    { key: '2026-12-01', data: { sleep: '00:00', wake: '05:00', nap: '390' } }, // ١١:٣٠ فوق الحد
    { key: '2026-12-02', data: { sleep: '23:00', wake: '07:00' } }, // ٨ تمام
    { key: '2026-12-03', data: { sleep: '01:00', wake: '06:00' } }, // ٥ أقل
  ];
  const p = { id: 's', from: '2026-12-01', to: '2026-12-10', goal: { title: 'نوم مظبوط', kind: 'build', source: 'sleep', target: 10 } };
  const ev = evalPeriodGoal(p, { days, today: '2026-12-03' });
  assert.equal(ev.cur, 1);
  assert.equal(ev.streak, 1);
});

// ---------- «لأ» في العادات، ودمج مجالات الوقت، والإعدادات المتناقضة (٣ ديسمبر ٢٠٢٦) ----------
const HCFG = {
  habits: [
    { k: 'ex', n: 'تمارين', g: 'health', on: true },
    { k: 'wird', n: 'ورد', g: 'deen', on: true, rem: '06:00' },
    { k: 'read', n: 'قراءة', g: 'growth', on: true },
    { k: 'tech', n: 'تعلم تقني', g: 'growth', on: true },
  ],
};

test('العادات: الدوس بيلف فاضية ← تم ← جزئي ← لأ ← فاضية، و«لأ» غير الفاضية', () => {
  assert.equal(HABIT_NO, -1);
  assert.equal(cycleHabit(undefined), 2);
  assert.equal(cycleHabit(''), 2);
  assert.equal(cycleHabit(0), 2); // الـ 0 القديمة = فاضية
  assert.equal(cycleHabit(2), 1);
  assert.equal(cycleHabit(1), HABIT_NO);
  assert.equal(cycleHabit(HABIT_NO), '');
  // الحاجات التانية (زي الإرهاق) من غير «لأ» زي ما هي
  assert.equal(cycleTri(1), 0);

  const d = { ex: 2, wird: HABIT_NO, read: 0 }; // read: 0 قديمة = ماتسجلتش
  assert.deepEqual(habitsUnlogged(d, HCFG).map((h) => h.k), ['read', 'tech']);
  assert.equal(habitsNo(d, HCFG), 1);
  assert.equal(habitsDone(d, HCFG), 1);
});

test('العادات: «لأ» مش «فاضل» في حكم النهارده، والـ AI بيفرّق بين «لأ» و«ماتسجلتش»', () => {
  const d = { ex: 2, wird: HABIT_NO, read: 1 };
  const v = dayVerdict(d, { settings: HCFG, isToday: true, hour: 22 });
  const h = v.core.find((x) => x.id === 'habits');
  assert.equal(h.tag, 'فاضل ٢'); // الجزئي والفاضية، من غير «لأ»

  // كلها اتجاوبت (تم أو «لأ»): مفيش «فاضل»
  const all = dayVerdict({ ex: 2, wird: HABIT_NO, read: HABIT_NO, tech: 2 }, { settings: HCFG, isToday: true, hour: 22 });
  assert.equal(all.core.find((x) => x.id === 'habits').tag.startsWith('فاضل'), false);

  const t = dayDigest('2026-12-03', { ...d, read: 0 }, { settings: HCFG });
  assert.match(t, /- تم: تمارين/);
  assert.match(t, /- قال «لأ» \(ماعملهاش\): ورد/);
  assert.match(t, /- ماتسجلتش \(مش معروف عملها ولا لأ\): قراءة، تعلم تقني/);
});

test('العادات: التذكير مايتبعتش لعادة اتقال عليها «لأ»', () => {
  const r = (day, now) => dueReminders({ settings: HCFG, day, tasks: [], today: '2026-12-03', nowHHMM: now });
  assert.equal(r({}, '06:05').some((x) => x.key === 'habit:wird'), true);
  assert.equal(r({ wird: HABIT_NO }, '06:05').some((x) => x.key === 'habit:wird'), false);
});

test('دمج مجال وقت في مجال تاني: الأنصاص بتتنقل، والملاحظات بتفضل، والنصين لو بقوا زي بعض ترجع ساعة كاملة', () => {
  const hrs = {
    9: { c: 'tc_x' },
    10: { c: 'tc_x', t: 'فيسبوك' },
    11: { c: 'distract', b: { c: 'tc_x' } },
    12: { c: 'work', b: { c: 'tc_x', t: 'يوتيوب' } },
    13: { c: 'work' },
  };
  const r = mergeCatHrs(hrs, 'tc_x', 'distract');
  assert.equal(r.n, 2 + 2 + 1 + 1);
  assert.deepEqual(r.hrs[9], { c: 'distract' });
  assert.deepEqual(r.hrs[10], { c: 'distract', t: 'فيسبوك' });
  assert.deepEqual(r.hrs[11], { c: 'distract' }); // النصين بقوا تلفون: ساعة كاملة
  assert.deepEqual(r.hrs[12], { c: 'work', b: { c: 'distract', t: 'يوتيوب' } });
  assert.equal(r.hrs[13], hrs[13]);
  assert.deepEqual(hrs[9], { c: 'tc_x' }); // الأصل ماتغيّرش
  assert.equal(timeByCat({ hrs: r.hrs }).by.distract, 3.5); // ٩ و١٠ و١١ كاملين + نص ١٢
  assert.equal(mergeCatHrs({ 9: { c: 'work' } }, 'tc_x', 'distract'), null);
  assert.equal(mergeCatHrs(undefined, 'tc_x', 'distract'), null);
  assert.equal(mergeCatHrs(hrs, 'tc_x', 'tc_x'), null);
});

test('الإعدادات المتناقضة: نوم ١٠:٣٠ وصحيان ٥ = ٦:٣٠، والمطلوب ٧:٣٠ مستحيل', () => {
  const c = settingsConflicts({ sleepBed: '22:30', sleepWake: '05:00', sleepTarget: 7.5 });
  const sl = c.find((x) => x.id === 'sleep');
  assert.match(sl.msg, /= ٦:٣٠ بس، والمطلوب من النوم ٧:٣٠/);
  assert.deepEqual(sl.fixes.map((f) => [f.k, f.v]), [['sleepBed', '21:30'], ['sleepTarget', 6.5]]);
  assert.deepEqual(sl.fixes.map((f) => f.label), ['نام ٩:٣٠', 'خلّي المطلوب ٦:٣٠']);
  // ميعاد يعدّي نص الليل: ٢٣:٠٠ لـ ٦:٣٠ = ٧:٣٠، يبقى مفيش تناقض
  assert.equal(settingsConflicts({ sleepBed: '23:00', sleepWake: '06:30', sleepTarget: 7.5 }).length, 0);
  // الافتراضي نفسه كان متناقض (١١:٣٠ لـ ٦:٣٠ = ٧ والمطلوب ٧:٣٠)، فبقى ١١ بالليل
  assert.equal(settingsConflicts(DEFAULT_SETTINGS).length, 0);
  // التركيز أكتر من الشغل كله
  const dp = settingsConflicts({ workTarget: 4, deepTarget: 5 }).find((x) => x.id === 'deep');
  assert.deepEqual(dp.fixes.map((f) => [f.k, f.v]), [['deepTarget', 4]]);
});

// ---------- المرحلة ٢: ضد «كله أو مفيش» ----------
test('الحد الأدنى: الأيام من «خلصت» والخطوات والمهام، و«فات امبارح» بعد أول سجل بس', () => {
  const p = {
    id: 'p1',
    minDays: ['2026-11-30'],
    steps: [
      { id: 's1', t: 'صفحة ٤٧٩', done: true, doneOn: '2026-12-01' },
      { id: 's2', t: 'صفحة ٤٨٠', done: true }, // اتعلّمت قبل الميزة: مالهاش يوم
      { id: 's3', t: 'صفحة ٤٨١', done: false },
    ],
  };
  const tasks = [
    { id: 't1', goalId: 'p1', done: true, dAt: new Date('2026-12-03T10:00:00').getTime() },
    { id: 't2', goalId: 'غيره', done: true, dAt: new Date('2026-12-02T10:00:00').getTime() },
    { id: 't3', goalId: 'p1', done: false },
  ];
  assert.deepEqual([...projectMinDays(p, tasks, 4)].sort(), ['2026-11-30', '2026-12-01', '2026-12-03']);
  // ٣ ديسمبر (خميس): اتعمل، و٢ ديسمبر فات، والأسبوع من السبت ٢٨ نوفمبر فيه ٣ من ٦
  assert.deepEqual(minState(p, { tasks, day: '2026-12-03', dayStart: 4 }), { done: true, missed: 1, last: '2026-12-01', week: 3, weekOf: 6 });
  // ٤ ديسمبر: امبارح اتعمل، فمفيش «فات»
  assert.equal(minState(p, { tasks, day: '2026-12-04', dayStart: 4 }).missed, 0);
  // ٦ ديسمبر: فات ٤ و٥
  assert.deepEqual(minState(p, { tasks, day: '2026-12-06', dayStart: 4 }).missed, 2);
  // مشروع مالوش أي سجل (قبل الميزة): مانقولش «فات» على حاجة مانعرفهاش
  assert.equal(minState({ id: 'p2', steps: [{ id: 'x', done: true }] }, { day: '2026-12-03' }).missed, 0);
  // أول سجل هو النهارده: لسه مفيش قبله
  assert.deepEqual(minState({ id: 'p3', minDays: ['2026-12-03'] }, { day: '2026-12-03' }), { done: true, missed: 0, last: '', week: 1, weekOf: 6 });
});

test('أيام الحد الأدنى: من غير تكرار، ومترتبة، وآخر ١٢٠ يوم', () => {
  assert.deepEqual(withMinDay(['2026-12-02', '2026-11-30'], '2026-12-01'), ['2026-11-30', '2026-12-01', '2026-12-02']);
  assert.deepEqual(withMinDay(['2026-12-01'], '2026-12-01'), ['2026-12-01']);
  assert.deepEqual(withMinDay(undefined, '2026-12-01'), ['2026-12-01']);
  const many = Array.from({ length: 130 }, (_, i) => addDays('2026-01-01', i));
  const out = withMinDay(many, '2026-12-01');
  assert.equal(out.length, 120);
  assert.equal(out[out.length - 1], '2026-12-01');
});

test('الحد الأدنى: المكتوب «أقل من خطوة»، وغير كده الخطوة الجاية أو أول مهمة مربوطة', () => {
  const p = { min: ' ١٥ دقيقة ', steps: [{ id: 'a', t: 'فيديو ١', done: true }, { id: 'b', t: 'فيديو ٢', done: false }] };
  assert.equal(minTarget(p).custom, '١٥ دقيقة');
  assert.equal(minTarget(p).step.id, 'b');
  assert.equal(minTarget({ steps: [] }, [{ id: 't', t: 'مهمة' }]).task.id, 't');
  assert.equal(minTarget({ steps: [{ id: 'x', done: false }] }, [{ id: 't' }]).task, null);
  assert.deepEqual(minTarget(undefined), { custom: '', step: null, task: null });
});

test('القرار: تنبيه «كامل/كله/كل»، والسطر بأجزائه، وميعاده', () => {
  assert.equal(allOrNothingWord('هخلص الجزء كامل'), 'كامل');
  assert.equal(allOrNothingWord('أذاكر', 'الفصل كله'), 'كله');
  assert.equal(allOrNothingWord('أراجع كلّ الصفحات'), 'كلّ');
  assert.equal(allOrNothingWord('وكلها النهارده'), 'وكلها');
  assert.equal(allOrNothingWord('أخلصه بالكامل'), 'بالكامل');
  assert.equal(allOrNothingWord('أحفظ صفحة ٤٨٠', 'صفحة واحدة'), '');
  assert.equal(allOrNothingWord('آكل بدري', 'كلية'), '');
  assert.equal(allOrNothingWord(undefined, null), '');

  assert.equal(
    decisionText({ nextp: 'أحفظ صفحة ٤٨٠', npAmt: 'صفحة واحدة', npAt: '08:00', npWhere: 'المكتب' }),
    'أحفظ صفحة ٤٨٠ (صفحة واحدة)، الساعة ٨:٠٠ ص، في المكتب',
  );
  assert.equal(decisionText({ nextp: ' أذاكر ' }), 'أذاكر');
  assert.equal(decisionText({ npAmt: 'ساعة' }), '');
  // من غير ساعة: هتبدأ إمتى بتتقال بالحاجة اللي مربوطة بيها
  assert.equal(decisionText({ nextp: 'أذاكر', npWhen: 'work' }), 'أذاكر، لما أوصل الشغل');
});

test('اليوم الوحش: فاضل كام على ميعاد النوم، والنوم بعد نص الليل تبع نفس الليلة', () => {
  assert.equal(bedtimeLeft('23:30', 19, 30, 4), 240);
  assert.equal(bedtimeLeft('00:30', 23, 0, 4), 90);
  assert.equal(bedtimeLeft('23:30', 0, 15, 4), -45);
  assert.equal(bedtimeLeft('', 20, 0, 4), null);
});

test('المهمة المتأخرة «٢٥ دقيقة بس»: الاسم مابيتكررش أوله', () => {
  assert.equal(splitTaskTitle('مذاكرة التلخيص'), '٢٥ دقيقة: مذاكرة التلخيص');
  assert.equal(splitTaskTitle('٢٥ دقيقة: مذاكرة التلخيص'), '٢٥ دقيقة: مذاكرة التلخيص');
});

test('تقرير اليوم للـ AI فيه القرار بأجزائه، و«اليوم باظ؟»، والحد الأدنى للمشاريع الشغّالة بس', () => {
  const goals = [
    { id: 'p1', kind: 'project', t: 'حفظ جزء', st: 'active', steps: [{ id: 's', t: 'صفحة', done: true, doneOn: '2026-12-03' }] },
    { id: 'p2', kind: 'project', t: 'eCIR', st: 'active', minDays: ['2026-12-01'] },
    { id: 'p3', kind: 'project', t: 'مشروع مجمّد', st: 'frozen' },
  ];
  const txt = dayDigest('2026-12-03', { nextp: 'أحفظ صفحة ٤٨١', npAmt: 'صفحة', npAt: '08:00', rescue: '1' }, { goals });
  assert.match(txt, /أولوية بكرة: أحفظ صفحة 481 \(صفحة\)، الساعة 8:00 ص/);
  assert.match(txt, /داس «اليوم باظ؟»/);
  assert.match(txt, /الحد الأدنى للمشاريع: حفظ جزء اتعمل، eCIR ماتعملش \(وماتعملش 1 يوم قبله\)/);
  assert.doesNotMatch(txt, /مشروع مجمّد/);
});

test('fmtShort: المبالغ الكبيرة بتتكتب قصيرة ومن غير ما تتقص', async () => {
  const { fmtShort, fmtNum } = await import('../js/logic.js');
  assert.equal(fmtShort(99999), fmtNum(99999));
  assert.equal(fmtShort(250000), fmtNum(250) + ' ألف');
  assert.equal(fmtShort(1361382), fmtNum(1.4) + ' مليون');
  assert.equal(fmtShort(2.5e9), fmtNum(2.5) + ' مليار');
  assert.equal(fmtShort(-1250000), '−' + fmtNum(1.3) + ' مليون');
  assert.equal(fmtShort(0), fmtNum(0));
});

test('تحدّي الفترة = مشروع من «الخطة»: التقدّم من خطوات المشروع نفسه (goal:<id>)', () => {
  const proj = {
    id: 'p1', kind: 'project', t: 'أخلّص الكورس', steps: [
      { id: 's1', t: 'درس ١', done: true, doneOn: '2026-11-28' }, // قبل الفترة
      { id: 's2', t: 'درس ٢', done: true }, // قديمة من غير يوم: بتتحسب قبل الفترة
      { id: 's3', t: 'درس ٣', done: true, doneOn: '2026-12-03' }, // جوه الفترة
      { id: 's4', t: 'درس ٤', done: false },
      { id: 's5', t: 'درس ٥', done: false },
      { id: 's6', t: 'درس ٦', done: false },
    ],
  };
  const tasks = [
    { id: 't1', t: 'ملخص', goalId: 'p1', done: true, dAt: new Date('2026-12-05T12:00:00').getTime() }, // جوه الفترة
    { id: 't2', t: 'مراجعة', goalId: 'p1', done: false },
    { id: 't3', t: 'مش تبعه', goalId: 'p9', done: true, dAt: new Date('2026-12-05T12:00:00').getTime() },
  ];
  const per = { id: 'per1', name: 'دفعة ديسمبر', from: '2026-12-01', to: '2026-12-31', goal: { title: 'اسم قديم', kind: 'project', source: 'goal:p1' } };

  const ev = evalPeriodGoal(per, { goals: [proj], tasks, today: '2026-12-08' });
  assert.equal(ev.projectId, 'p1');
  assert.equal(ev.title, 'أخلّص الكورس'); // الاسم الحي للمشروع، مش المتسجل في الفترة
  assert.equal(ev.target, 6); // اللي كان فاضل يوم ما الفترة بدأت (٨ − ٢)
  assert.equal(ev.cur, 2); // درس ٣ + المهمة
  assert.equal(ev.left, 4);
  assert.equal(ev.pct, 33);
  assert.equal(ev.nextStep, 'درس ٤');
  assert.equal(ev.isBehind, false); // ٣٣٪ والوقت ٢٦٪

  const late = evalPeriodGoal(per, { goals: [proj], tasks, today: '2026-12-25' });
  assert.equal(late.isBehind, true); // ٣٣٪ والوقت ٨١٪
  assert.equal(late.status, 'attn');

  // كل الخطوات خلصت جوه الفترة
  const doneProj = { ...proj, steps: proj.steps.map((s) => (s.done ? s : { ...s, done: true, doneOn: '2026-12-10' })) };
  const doneTasks = tasks.map((t) => (t.id === 't2' ? { ...t, done: true, dAt: new Date('2026-12-10T12:00:00').getTime() } : t));
  const evDone = evalPeriodGoal(per, { goals: [doneProj], tasks: doneTasks, today: '2026-12-12' });
  assert.equal(evDone.left, 0);
  assert.equal(evDone.succeeded, true);

  // المشروع اتمسح: الفترة مابتكسرش
  const gone = evalPeriodGoal(per, { goals: [], tasks: [], today: '2026-12-08' });
  assert.equal(gone.title, 'اسم قديم');
  assert.equal(gone.sourceLabel, 'المشروع ده اتمسح');

  // ملخص الذكاء الاصطناعي بيشوف نفس الأرقام
  const line = periodGoalDigestLines([per], { goals: [proj], tasks, today: '2026-12-08' })[0];
  assert.match(line, /أخلّص الكورس/);
  assert.match(line, /33% \(2\/6 خطوة/);
});

test('العادات في «اليوم» على حسب المجال: اسم المجال وترتيبه، والمجموعة اللي مش مجال في الآخر', () => {
  const settings = {
    lifeAreas: [
      { id: 'growth', name: 'تعلم', icon: 'book' },
      { id: 'deen', name: 'ديني', icon: 'star' },
      { id: 'health', name: 'صحة', icon: 'heart' },
    ],
    habitGroups: [
      { id: 'deen', name: 'الدين والروح', icon: 'star', withSalah: true },
      { id: 'side', name: 'جانبي', icon: 'check' },
      { id: 'growth', name: 'التعلم والتطوير', icon: 'book' },
      { id: 'health', name: 'الصحة والجسم', icon: 'heart' },
    ],
    habits: [
      { k: 'wird', n: 'الورد', g: 'deen', on: true },
      { k: 'eng', n: 'إنجليزي', g: 'growth', on: true },
      { k: 'x1', n: 'حاجة جانبية', g: 'side', on: true },
      { k: 'ex', n: 'تمارين', g: 'health', on: false },
    ],
  };
  const gs = habitAreaGroups(settings);
  // ترتيب «المجالات» (تعلم قبل ديني)، والمجموعة اللي مش مجال في الآخر باسمها
  assert.deepEqual(gs.map((g) => g.id), ['growth', 'deen', 'side']);
  assert.deepEqual(gs.map((g) => g.name), ['تعلم', 'ديني', 'جانبي']);
  // المجال اللي عاداته كلها مقفولة مابيظهرش (صحة)
  assert.equal(gs.some((g) => g.id === 'health'), false);
  assert.deepEqual(gs.find((g) => g.id === 'deen').keys, ['wird']);
});


test('التقييم التاريخي لا يحتسب يومًا أو مقياسًا من المستقبل', () => {
  const day = { key: '2026-12-18', data: { hrs: { 9: { c: 'work' } }, m: { weight: 70 } } };
  const ctx = { days: [day], today: '2026-12-17' };
  const time = { id: 'future-time', m: 'time', src: { kind: 'work' }, from: '2026-12-17', to: '2026-12-31', target: 3 };
  const target = { id: 'future-weight', m: 'metric', src: { kind: 'target', id: 'weight' }, from: '2026-12-17', to: '2026-12-31', start: 80, target: 70 };
  assert.equal(evalGoal(time, ctx).cur, 0);
  assert.equal(evalGoal(target, ctx).cur, null);
});

test('إنجاز المهمة في الحد الأدنى يستعمل يوم التنفيذ المسجل', () => {
  const p = { id: 'p', steps: [] };
  const tasks = [{ goalId: 'p', done: true, dDay: '2026-12-16', dAt: new Date('2026-12-17T12:00:00').getTime() }];
  assert.deepEqual([...projectMinDays(p, tasks, 4)], ['2026-12-16']);
});

test('المهمة المجمّدة والمستقبلية لا تصبح الخطوة الحالية للمشروع', () => {
  const p = { id: 'p-now', kind: 'project', t: 'مشروع', st: 'active', steps: [] };
  const tasks = [
    { id: 'frozen', goalId: p.id, t: 'مجمّدة', due: '' },
    { id: 'future', goalId: p.id, t: 'بكرة', due: '2026-12-18' },
    { id: 'ready', goalId: p.id, t: 'النهارده', due: '2026-12-17' },
  ];
  const chain = systemState([p], tasks, undefined, { today: '2026-12-17' }).activeChain;
  assert.equal(chain.openTasks[0].id, 'ready');
  assert.equal(chain.nextStep, 'النهارده');
});
