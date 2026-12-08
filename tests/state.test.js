// اختبارات «حالتي» (js/state.js). كل اسم اختبار فيه «حالتي»، فتقدر تشغّلهم لوحدهم:
// node --test --test-name-pattern "حالتي"
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newMoment, setMomentRes, removeMoment, dayMoments, momentPeriod, momentWhen, pendingFollowUp, whyChips,
  playsFor, playsPatch, playStats, works, statePatterns, momentDigestLines, DEFAULT_PLAYS, FOLLOW_MIN,
  momentAgo, nMoments, energyPeak,
} from '../js/state.js';
import { normalizeSettings, addDays } from '../js/logic.js';

const T0 = Date.UTC(2026, 11, 8, 10, 0);

test('حالتي: اللحظة الجديدة بتنضف الأسباب وبتاخد «سبب تاني» كسبب', () => {
  const m = newMoment({ k: 'dist', why: ['الموبايل', ' الموبايل '], other: '  الجو حر  ', doing: 'الموبايل في أوضة تانية', at: '14:30' }, T0);
  assert.equal(m.k, 'dist');
  assert.equal(m.ts, T0);
  assert.deepEqual(m.why, ['الموبايل', 'الجو حر']);
  assert.equal(m.at, '14:30');
  assert.equal(m.do, 'الموبايل في أوضة تانية');
  assert.ok(m.id);
  assert.equal(newMoment({ k: 'x' }), null);
  // ساعة غلط وفترة غلط مابيتكتبوش
  const bad = newMoment({ k: 'low', at: '25:00', p: 'p9' });
  assert.equal(bad.at, undefined);
  assert.equal(bad.p, undefined);
});

test('حالتي: «بقيت عامل إزاي؟» بتتكتب، ونفس الإجابة تاني بتشيلها، والمسح', () => {
  const a = newMoment({ k: 'upset' }, T0);
  const b = newMoment({ k: 'low' }, T0 + 1);
  let list = [a, b];
  list = setMomentRes(list, a.id, 'worse');
  assert.equal(list[0].res, 'worse');
  assert.equal(list[1].res, undefined);
  list = setMomentRes(list, a.id, 'worse');
  assert.equal(list[0].res, undefined);
  assert.equal(setMomentRes(list, a.id, 'ممم')[0].res, undefined);
  assert.deepEqual(removeMoment(list, a.id).map((m) => m.id), [b.id]);
  // أي حاجة مش لحظة بتتشال
  assert.equal(dayMoments({ moments: [a, null, { k: 'zzz' }, 'x'] }).length, 1);
  assert.deepEqual(dayMoments({}), []);
});

test('حالتي: الفترة والوقت من الساعة أو من الفترة', () => {
  assert.equal(momentPeriod({ at: '09:15' }, 4), 0);
  assert.equal(momentPeriod({ at: '13:00' }, 4), 1);
  assert.equal(momentPeriod({ at: '18:00' }, 4), 2);
  assert.equal(momentPeriod({ at: '01:30' }, 4), 3); // بعد نص الليل لسه «قبل النوم»
  assert.equal(momentPeriod({ p: 'p2' }, 4), 1);
  assert.equal(momentPeriod({}, 4), -1);
  assert.equal(momentWhen({ at: '14:30' }, 4), '٢:٣٠ م');
  assert.equal(momentWhen({ at: '09:15' }, 4), '٩:١٥ ص');
  assert.equal(momentWhen({ p: 'p2' }, 4), 'بعد الضهر');
});

test('حالتي: سؤال «بعد ساعة» بيطلع بعد ساعة بس، ولأقدم لحظة لسه من غير إجابة', () => {
  const a = { ...newMoment({ k: 'dist' }, T0), id: 'a' };
  const b = { ...newMoment({ k: 'upset' }, T0 + 10 * 60 * 1000), id: 'b' };
  const day = { moments: [b, a] };
  assert.equal(pendingFollowUp(day, T0 + 30 * 60 * 1000), null);
  assert.equal(pendingFollowUp(day, T0 + FOLLOW_MIN + 1).id, 'a');
  const answered = { moments: setMomentRes([a, b], 'a', 'better') };
  assert.equal(pendingFollowUp(answered, T0 + 2 * FOLLOW_MIN).id, 'b');
  assert.equal(pendingFollowUp(day, T0 + 9 * FOLLOW_MIN), null); // عدّى ٨ ساعات: خلاص
});

test('حالتي: الأسباب الجاهزة وبعدها اللي كتبته قبل كده (الأحدث الأول)', () => {
  const days = [
    { key: '2026-12-01', data: { moments: [newMoment({ k: 'upset', other: 'الجيران' })] } },
    { key: '2026-12-05', data: { moments: [newMoment({ k: 'upset', other: 'المواصلات' }), newMoment({ k: 'low', other: 'صداع' })] } },
  ];
  const chips = whyChips('upset', days);
  assert.equal(chips[0], 'ناس');
  assert.deepEqual(chips.slice(-2), ['المواصلات', 'الجيران']);
  assert.ok(!chips.includes('صداع'));
});

test('حالتي: «خطتك» الجاهزة لحد ما تعدّلها، والتعديل بيتحفظ في الإعدادات', () => {
  const cfg = normalizeSettings({});
  assert.equal(cfg.plays, null);
  assert.deepEqual(playsFor(cfg, 'low'), DEFAULT_PLAYS.low);
  const patch = playsPatch(cfg, 'low', ['أمشي ١٠ دقايق', ' أمشي ١٠ دقايق ', 'أنام بدري']);
  assert.deepEqual(patch.plays.low, ['أمشي ١٠ دقايق', 'أنام بدري']);
  assert.deepEqual(patch.plays.dist, DEFAULT_PLAYS.dist);
  const cfg2 = normalizeSettings({ plays: patch.plays });
  assert.deepEqual(playsFor(cfg2, 'low'), ['أمشي ١٠ دقايق', 'أنام بدري']);
  // شلت كل حاجة: القايمة فاضية مش الجاهزة
  assert.deepEqual(playsFor(normalizeSettings(playsPatch(cfg2, 'dist', [])), 'dist'), []);
});

test('حالتي: إيه اللي بيفرق معاك من «هتعمل إيه» و«بقيت عامل إزاي؟»', () => {
  const mk = (doing, res) => ({ ...newMoment({ k: 'dist', doing }), res });
  const days = [{ key: '2026-12-01', data: { moments: [mk('أمشي', 'better'), mk('أمشي', 'better'), mk('أمشي', 'same'), mk('قهوة', 'worse'), mk('قهوة', 'same'), mk('ساكت', undefined)] } }];
  const st = playStats(days, 'dist');
  assert.deepEqual(st['أمشي'], { better: 2, same: 1, worse: 0, n: 3 });
  assert.equal(st['ساكت'], undefined); // من غير إجابة مابتتحسبش
  assert.ok(works(st['أمشي']));
  assert.ok(!works(st['قهوة']));
});

// ٢٨ يوم وهمي لحد ٨ ديسمبر، فيهم الأنماط اللي المفروض تطلع
function fakeMonth() {
  const today = '2026-12-08';
  const days = [];
  for (let i = 0; i < 28; i += 1) {
    const key = addDays(today, -i);
    const shortSleep = i % 3 === 0;
    const hrs = {};
    // تشتيت كل يوم من ٩ لـ ١١ بالليل، والصبح شغل
    hrs['21'] = { c: 'distract' };
    hrs['22'] = { c: 'distract' };
    hrs['9'] = { c: 'work' };
    const data = {
      // بعد الضهر دايماً واطية، والنوم القليل بيوطّي اليوم كله
      p1e: shortSleep ? 3 : 4, p2e: 2, p3e: shortSleep ? 2 : 4, p4e: 3,
      sleep: '00:00', wake: shortSleep ? '05:30' : '07:30',
      hrs,
      postw: i % 4 === 0 ? 'مماطلة' : '',
      moments: [],
    };
    if (i < 6) {
      data.moments.push({ ...newMoment({ k: 'upset', why: ['شغل'], at: '13:00', doing: 'أمشي أو أتوضى' }), res: i < 4 ? 'better' : 'same' });
      data.moments.push({ ...newMoment({ k: 'dist', why: ['الموبايل'], at: '21:00', doing: 'أكتب أنا بهرب من إيه' }), res: 'same' });
      data.moments.push({ ...newMoment({ k: 'low', why: ['نوم قليل'], p: 'p2' }) });
    }
    days.push({ key, data });
  }
  return { today, days };
}

test('حالتي: الأنماط بتطلع بترتيب أسئلتك ولما البيانات كفاية', () => {
  const { today, days } = fakeMonth();
  const { lines, need } = statePatterns(days, { today, settings: normalizeSettings({ sleepTarget: 7 }) });
  const by = Object.fromEntries(lines.map((l) => [l.id, l]));
  assert.match(by.lowWhen.lead, /بعد الضهر/);
  assert.match(by.lowWhen.text, /٢ من ٥/);
  assert.match(by.sleep.lead, /أقل من ٧ ساعات/);
  assert.match(by.lowWhy.lead, /نوم قليل/);
  assert.match(by.distWhen.lead, /من ٩ م لـ ١١ م/);
  assert.match(by.distWhy.lead, /الموبايل|مماطلة/);
  assert.match(by.upsetWhy.lead, /شغل/);
  // اتضايق الساعة ١ (بعد الضهر)، والفترة اللي بعدها (بعد المغرب) مش أوطى من عادتها، فمفيش سطر طاقة؛ بس فيه «بعد ساعة»
  assert.match(by.upsetAfter.text, /بعد ساعة قلت/);
  assert.match(by['works-upset'].lead, /أمشي أو أتوضى/);
  assert.match(by['nowork-dist'].lead, /أكتب أنا بهرب من إيه/);
  assert.deepEqual(need, []);
  // الترتيب: الطاقة قبل التشتيت قبل اللي بيضايقك
  const ids = lines.map((l) => l.id);
  assert.ok(ids.indexOf('lowWhen') < ids.indexOf('distWhen'));
  assert.ok(ids.indexOf('distWhen') < ids.indexOf('upsetWhy'));
});

test('حالتي: من غير بيانات كفاية مفيش أنماط، وبيقول محتاج إيه', () => {
  const { lines, need } = statePatterns([{ key: '2026-12-08', data: { p1e: 2 } }], { today: '2026-12-08', settings: normalizeSettings({}) });
  assert.deepEqual(lines, []);
  assert.equal(need.length, 3);
  assert.match(need[0], /٤ أيام كمان/);
});

test('حالتي: سطر لكل لحظة في تقرير الذكاء الاصطناعي', () => {
  const day = { moments: [{ ...newMoment({ k: 'dist', why: ['الموبايل'], at: '21:00', doing: 'الموبايل في أوضة تانية' }), res: 'better' }] };
  assert.deepEqual(momentDigestLines(day, 4), ['21:00 مشتت (الموبايل) ← هعمل: الموبايل في أوضة تانية ← بعدها: أحسن']);
});

test('حالتي: «من ساعتين» و«٣ لحظات» بالعدّ العربي', () => {
  const m = newMoment({ k: 'low' }, T0);
  assert.equal(momentAgo(m, T0 + FOLLOW_MIN + 5), 'من ساعة');
  assert.equal(momentAgo(m, T0 + 2 * FOLLOW_MIN), 'من ساعتين');
  assert.equal(momentAgo(m, T0 + 5 * FOLLOW_MIN), 'من ٥ ساعات');
  assert.deepEqual([1, 2, 3, 10, 11].map(nMoments), ['لحظة', 'لحظتين', '٣ لحظات', '١٠ لحظات', '١١ لحظة']);
});

test('حالتي: أعلى فترة طاقة (لـ «اعمل إيه» في «اتجاهي»)، ومن غير بيانات كفاية أو فرق واضح null', () => {
  const { today, days } = fakeMonth();
  const settings = normalizeSettings({});
  // بعد الفجر: ١٠ أيام ٣ و١٨ يوم ٤ = ٣٫٦
  assert.deepEqual(energyPeak(days, { today, settings }), { k: 'p1', label: 'بعد الفجر', a: 3.6 });
  assert.equal(energyPeak(days.slice(0, 4), { today, settings }), null);
  const flat = days.map(({ key }) => ({ key, data: { p1e: 3, p2e: 3, p3e: 3, p4e: 3 } }));
  assert.equal(energyPeak(flat, { today, settings }), null);
});
