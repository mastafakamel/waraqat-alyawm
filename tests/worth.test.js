import test from 'node:test';
import assert from 'node:assert/strict';
import {
  birthdayAt, daysBetween, daysLeft, lifeLeft, monthLeft, monthsLived, ageAt, lifeStep, lastWorth, dayStrip, pastLine, judgeDay, daysWord, worthCount,
  dayLeft, dayMark, lifeEnd, nDays, nHours, spanLeft,
} from '../js/worth.js';
import { addDays, fmtNum, normalizeSettings, parseBackup } from '../js/logic.js';

// ملف الشاشة محتاج document وقت التحميل
globalThis.document = globalThis.window = { addEventListener() {} };
const { lifeInfo } = await import('../js/views/worth.js');

const K = '2026-12-25';
const born = '2000-01-15'; // تاريخ تجريبي
const plain = (t) => t.replace(/[\u2068\u2069]/g, '');
/** يوم من ٧ الصبح: كل حتة [المجال، عدد أنصاص الساعات]. '' = فاضي. */
function day(parts, more = {}) {
  const hrs = {};
  let m = 7 * 60;
  for (const [c, n] of parts) {
    for (let i = 0; i < n; i += 1, m += 30) {
      if (!c) continue;
      const h = String(Math.floor(m / 60) % 24);
      hrs[h] ||= { c: '', b: { c: '' } };
      if (m % 60) hrs[h].b.c = c; else hrs[h].c = c;
    }
  }
  return { wake: '07:00', hrs, ...more };
}
const NIGHT = 22 * 60;
const line = { t: 'فيديو ١٠', done: false, part: false };
const judge = (parts, l = line, more = {}) => judgeDay({ day: day(parts), line: l, now: NIGHT, ...more });

test('العمر: النهارده محسوب من اللي فاضل، وكل يوم بيعدّي بينقص واحد', () => {
  assert.equal(birthdayAt(born, 30), '2030-01-15');
  assert.equal(lifeLeft({ born }, '2030-01-14'), 1);
  assert.equal(lifeLeft({ born }, '2030-01-15'), 0);
  assert.equal(lifeLeft({ born }, '2031-01-01'), 0);
  // ٤ سنين ورا بعض، وفيهم سنة كبيسة (٢٠٢٨): مفيش يوم بيقع ولا بيتكرر
  let left = lifeLeft({ born }, '2026-01-01');
  assert.equal(left, 1475);
  for (let k = addDays('2026-01-01', 1); left > 0; k = addDays(k, 1)) {
    assert.equal(lifeLeft({ born }, k), left - 1, k);
    left -= 1;
  }
  assert.equal(lifeLeft({ born, lifeTo: 60 }, K), lifeLeft({ born }, K) + 10957);
});
test('العمر: بعد القفلة الرقم واحد في الكارت وصفحة العمر، واللي عدّى مع اللي فاضل ثابت', () => {
  const total = daysBetween(born, birthdayAt(born, 30));
  for (const closed of [false, true]) {
    const left = daysLeft({ born }, K, closed);
    assert.equal(left, lifeLeft({ born }, K) - (closed ? 1 : 0));
    const html = lifeInfo({ born }, K, closed);
    assert.ok(html.includes(`<b>${fmtNum(left)}</b>`));
    assert.ok(html.includes(`وعدّى من عمرك ${fmtNum(total - left)} `));
  }
  // الصبح بيكمّل من نفس رقم القفلة، وآخر يوم بيقف على صفر
  assert.equal(daysLeft({ born }, K, true), daysLeft({ born }, addDays(K, 1), false));
  assert.deepEqual([daysLeft({ born }, '2030-01-14', true), daysLeft({ born }, '2030-01-15', true), daysLeft({}, K, true)], [0, 0, null]);
});
test('العمر: من غير تاريخ ميلاد مفيش رقم، والتاريخ الغلط بيترفض', () => {
  assert.equal(lifeLeft({}, K), null);
  for (const bad of ['2000-02-31', '15/1/2000', 'x', 5, null, '1700-01-01']) assert.equal(normalizeSettings({ born: bad }).born, '', String(bad));
  assert.equal(lifeLeft({ born: '2027-01-01' }, K), null);
  assert.equal(birthdayAt('2000-02-29', 30), '2030-03-01');
  assert.deepEqual([normalizeSettings({}).lifeTo, normalizeSettings({ lifeTo: 500 }).lifeTo, normalizeSettings({ lifeTo: 60 }).lifeTo], [30, 30, 60]);
  assert.deepEqual([normalizeSettings({}).lifeOn, normalizeSettings({ lifeOn: false }).lifeOn], [true, false]);
});
test('العمر: الشهور والسن، والسن مابتنزلش عن سن عدّى', () => {
  assert.equal(monthsLived(born, '2000-02-14'), 0);
  assert.equal(monthsLived(born, '2000-02-15'), 1);
  assert.equal(ageAt(born, '2026-01-14'), 25);
  assert.equal(ageAt(born, '2026-01-15'), 26);
  assert.equal(lifeStep({ born }, K, 1), 35);
  assert.equal(lifeStep({ born }, K, -1), null);
  assert.equal(lifeStep({ born, lifeTo: 40 }, K, -1), 35);
  assert.equal(lifeStep({ born, lifeTo: 100 }, K, 1), null);
  assert.deepEqual([1, 5, 11, 105, 1200].map(daysWord), ['يوم', 'أيام', 'يوم', 'أيام', 'يوم']);
});
test('آخر ٣٠ يوم: كلمتك بس، واللي ماقلتش فيه بيفضل فاضي، والعدّ لليستحق بس', () => {
  const data = { [K]: { worth: 'n' }, [addDays(K, -1)]: { worth: 'y' }, [addDays(K, -29)]: { worth: 'b' }, [addDays(K, -2)]: { worth: 'zz' } };
  const xs = lastWorth((k) => data[k], K);
  assert.equal(xs.length, 30);
  assert.deepEqual([xs[0], xs[27], xs[28], xs[29]], ['b', '', 'y', 'n']);
  assert.equal(worthCount(xs), '١ يستحق');
  assert.equal(worthCount(['n', 'b', '']), '');
});

test('الشريط: من الصحيان لحد دلوقتي، والنوم اللي قبله وبعده مش منه', () => {
  const d = day([['work', 4], ['', 2], ['rest', 2]]);
  assert.equal(dayStrip(d, { dayStart: 4, now: 11 * 60 }).list.length, 8);
  assert.deepEqual(dayStrip(d, { dayStart: 4, now: 11 * 60 }).list.map((x) => x.c), ['work', 'work', 'work', 'work', '', '', 'rest', 'rest']);
  // يوم فات ونام ٩ بالليل: آخره أول النوم. ومن غير نوم: لحد وقت القفلة
  const past = day([['work', 28], ['sleep', 6]]);
  assert.equal(dayStrip(past, { dayStart: 4 }).list.length, 28);
  assert.equal(dayStrip(d, { dayStart: 4 }).list.length, 28);
  // بعد نص الليل لسه نفس اليوم
  assert.equal(dayStrip(d, { dayStart: 4, now: 25 * 60 }).list.length, 36);
  assert.deepEqual(dayStrip({}, { dayStart: 4, now: NIGHT }).list, []);
  assert.deepEqual(dayStrip({ wake: '07:00' }, { dayStart: 4, now: NIGHT }).list, []);
});

test('رأي الورقة: السطر خلص والتشتيت تحت السقف = يستحق', () => {
  const j = judge([['work', 16], ['learn', 4], ['distract', 4], ['rest', 6]], { ...line, done: true });
  assert.deepEqual([j.k, j.h, plain(j.s)], ['y', 'يوم يستحق', 'خلّصت فيديو ١٠، والتشتيت ساعتين بس.']);
  assert.equal(plain(judge([['work', 30]], { ...line, part: true }).s), 'عملت حتة من فيديو ١٠، ومفيش تشتيت متسجل.');
});
test('رأي الورقة: على السقف بالظبط لسه تمام، وفوقه بنص ساعة بيتقال', () => {
  assert.equal(judge([['work', 24], ['distract', 6]], { ...line, done: true }).h, 'يوم يستحق');
  const j = judge([['work', 23], ['distract', 7]], { ...line, done: true });
  assert.deepEqual([j.k, j.h, plain(j.s)], ['y', 'يستحق، وكان ممكن أحسن', 'خلّصت فيديو ١٠. بس التشتيت خد ٣ ساعات ونص.']);
});
test('رأي الورقة: السطر ماتحرّكش والتشتيت فوق السقف = كان فيه أحسن، ولو أكتر من كل الباقي = ضاع', () => {
  const b = judge([['work', 20], ['distract', 8], ['', 2]]);
  assert.deepEqual([b.k, plain(b.s)], ['b', '٤٥ دقيقة كانت هتحرّك فيديو ١٠. والتشتيت خد ٤ ساعات، وسقفك ٣ ساعات.']);
  const n = judge([['work', 6], ['distract', 14], ['', 10]]);
  assert.deepEqual([n.k, n.h, n.s], ['n', 'اليوم ده ضاع منك', 'التشتيت خد ٧ ساعات، وكل الباقي ٣ ساعات.']);
  assert.equal(judge([['distract', 14]], null).s, 'التشتيت خد ٧ ساعات.');
  // سقفك إنت هو المقياس
  assert.equal(judge([['work', 20], ['distract', 8], ['', 2]], line, { settings: { screenLimit: 5 } }).k, '');
});
test('رأي الورقة: تسجيل ناقص أو شغل طول اليوم = مابتحكمش', () => {
  const thin = judge([['work', 4], ['', 26]]);
  assert.deepEqual([thin.k, thin.h, thin.s], ['', 'مش هقدر أحكم', '١٣ ساعة مش متسجلة. إنت عارف يومك راح فين.']);
  assert.equal(judge([], line).s, 'مفيش وقت متسجل. إنت عارف يومك راح فين.');
  assert.match(plain(judge([['work', 4], ['', 26]], { ...line, done: true }).s), /^خلّصت فيديو ١٠\. و١٣ ساعة مش متسجلة\.$/);
  const busy = judge([['work', 26], ['move', 4]]);
  assert.deepEqual([busy.k, busy.h, plain(busy.s)], ['', 'إنت اللي تحكم', 'أكتر وقتك كان شغل، ١٣ ساعة. وماقرّبتش من فيديو ١٠. كان لازم؟']);
  assert.equal(plain(judge([['work', 30]], null).s), 'أكتر وقتك كان شغل، ١٥ ساعة.');
});
test('رأي الورقة: قبل وقت القفلة اليوم لسه في إيدك، حتى لو التشتيت عدّى', () => {
  const j = judgeDay({ day: day([['distract', 14]]), line, now: 14 * 60, early: true });
  assert.deepEqual([j.k, j.h], ['', 'اليوم لسه ماخلصش']);
});
test('«فضل منه»: الراحة مش ضياع، وبتتقال لو مفيش غيرها. والمجال الممسوح مابيبانش', () => {
  assert.deepEqual(judge([['work', 10], ['rest', 12], ['move', 4]]).kept.map((x) => x.id), ['work']);
  assert.deepEqual(judge([['rest', 12], ['move', 4]]).kept.map((x) => x.id), ['rest']);
  assert.deepEqual(judge([['gone-cat', 12]]).kept, []);
});
test('يوم فات: سطره اللي خلص، وإلا اللي اخترته قبلها بيوم', () => {
  assert.deepEqual(pastLine({ npDone: '1', ln: { t: 'س' } }, { nextp: 'ص' }), { t: 'س', done: true, part: false });
  assert.deepEqual(pastLine({}, { nextp: 'ص' }), { t: 'ص', done: false, part: false });
  assert.equal(pastLine({}, {}), null);
});
test('النسخة الاحتياطية: الحكم بيرجع، والتالف بيوقف الملف', () => {
  const file = (data) => JSON.stringify({ app: 'waraqat-alyawm', v: 1, docs: [{ id: `day/${K}`, data }] });
  let app = 'waraqat-alyawm';
  try { parseBackup(file({ worth: 'y' })); } catch (e) { app = e.message; }
  if (app === 'waraqat-alyawm') assert.throws(() => parseBackup(file({ worth: { x: 1 } })));
  else assert.fail(app);
});

// ---------- الهيدر والتقويم ----------
test('علامة اليوم: كلمتك بس، والنهارده بيفضل مفتوح لحد القفلة', () => {
  const at = (key, d, more) => dayMark(key, d, { today: K, ...more });
  assert.equal(at(K, {}), 'now');
  assert.equal(at(K, { worth: 'y' }), 'now'); // قلت كلمتك ولسه ماقفلتش
  assert.equal(at(K, { worth: 'y', closed: '1' }), 'y');
  assert.equal(at(K, { closed: '1' }), 'c');
  assert.deepEqual(['y', 'b', 'n', 'x', ''].map((worth) => at('2026-12-20', { worth })), ['y', 'b', 'n', 'u', 'u']);
  assert.equal(at('2026-12-20', { closed: '1' }), 'c');
  assert.equal(at('2026-12-20', undefined), 'u');
  assert.equal(at('2026-12-26'), 'next');
  assert.deepEqual(['2026-12-27', '2026-12-28'].map((k) => at(k, {}, { end: '2026-12-28' })), ['next', 'aft']);
});
test('فاضل من النهارده: بينزل مع الساعات، ومابيوصلش لصفر ولا بيعدّي المية', () => {
  const left = (wake, h, more) => dayLeft({ wake }, h * 60, { dayStart: 4, ...more });
  assert.deepEqual(left('07:00', 7), { pct: 100, hours: 17 });
  assert.deepEqual(left('07:00', 15), { pct: 53, hours: 9 });
  assert.deepEqual(left('07:00', 24), { pct: 4, hours: 0 });
  assert.equal(left('07:00', 5).pct, 100); // قبل الصحيان
  assert.equal(left('10:00', 24).hours, 3); // صحي متأخر: يومه بيعدّي نص الليل
  assert.equal(left('16:00', 24).hours, 4); // بس مابيعدّيش بداية اليوم الجديد
  assert.equal(left('', 15, { sleepWake: '07:00' }).hours, 9); // من غير صحيان متسجل: ميعادك المعتاد
  let last = 101;
  for (let h = 7; h <= 28; h += 0.5) { const { pct } = left('07:00', h); assert.ok(pct <= last && pct >= 4); last = pct; }
});
test('المدة الحقيقية: وحدات كاملة والباقي أيام، ومجموعها هو نفس عدد الأيام', () => {
  assert.equal(spanLeft('2026-12-07', '2030-01-15'), '٣٧ شهر و٨ أيام');
  assert.equal(spanLeft('2029-12-15', '2030-01-15'), 'شهر واحد');
  assert.equal(spanLeft('2030-01-14', '2030-01-15'), 'يوم واحد');
  assert.equal(spanLeft('2027-01-31', '2027-03-07'), 'شهر واحد و٧ أيام'); // فبراير أقصر
  assert.equal(spanLeft('2030-01-01', '2030-01-15', true), 'أسبوعين');
  assert.equal(spanLeft('2029-12-29', '2030-01-15', true), 'أسبوعين و٣ أيام');
  assert.equal(spanLeft('2030-01-13', '2030-01-15', true), 'يومين');
  assert.deepEqual([1, 2, 3, 10, 11, 100, 103, 1450].map(nDays), ['يوم واحد', 'يومين', '٣ أيام', '١٠ أيام', '١١ يوم', '١٠٠ يوم', '١٠٣ أيام', '١٤٥٠ يوم']);
  assert.deepEqual([1, 2, 9, 11].map(nHours), ['ساعة', 'ساعتين', '٩ ساعات', '١١ ساعة']);
});
test('آخر العدّ: مفيش لو العمر مخفي أو التاريخ لسه ماتكتبش', () => {
  assert.equal(lifeEnd({ born }, K), '2030-01-15');
  assert.equal(lifeEnd({ born, lifeTo: 60 }, K), '2060-01-15');
  assert.equal(lifeEnd({ born, lifeOn: false }, K), null);
  assert.equal(lifeEnd({}, K), null);
});
test('صفحة العمر: المليان لسه في إيدك زي التقويم، والشهر ده بيفضى', () => {
  assert.equal(monthLeft(born, '2026-12-15'), 100);
  assert.equal(monthLeft(born, '2026-12-30'), 52); // ١٦ يوم من ٣١
  assert.equal(monthLeft(born, '2027-01-14'), 12); // آخر يوم: لسه باين
  assert.equal(monthLeft('2000-01-31', '2026-02-28'), 12); // شهر من غير يوم ٣١: بيخلص آخر يوم فيه، ومايطلعش بالسالب
  const html = lifeInfo({ born }, '2026-12-30', false);
  assert.match(html, /المليان لسه في إيدك، والفاضي راح/);
  assert.equal(html.match(/<i class="p">/g).length, monthsLived(born, '2026-12-30'));
  assert.equal(html.match(/<i class="t" style="--p:52%">/g).length, 1);
  assert.equal(html.match(/<i><\/i>/g).length - 1, 360 - monthsLived(born, '2026-12-30') - 1); // -1: زرار الإظهار فيه <i> كمان
});
