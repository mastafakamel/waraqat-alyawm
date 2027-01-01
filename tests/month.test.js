import test from 'node:test';
import assert from 'node:assert/strict';
// ui.js registers page listeners at import time.
globalThis.document = globalThis.window = { addEventListener() {} };
const { lifeField, periodLine, monthSheet, periods, updateMonth } = await import('../js/views/month.js');
const { renderHeader } = await import('../js/views/today.js');
const { dayMark } = await import('../js/worth.js');
const { addDays, satWeekKeys } = await import('../js/logic.js');

const born = '2000-01-15'; // تاريخ تجريبي
const T = '2026-12-15';
/** الورقة من غير متصفح: كل خانة data-out بترجع الـ html بتاعها. */
function paper() {
  const nodes = new Map();
  const root = { querySelector(k) { if (!nodes.has(k)) nodes.set(k, {}); return nodes.get(k); }, querySelectorAll: () => [] };
  return { root, html: k => nodes.get(`[data-out="${k}"]`)?.innerHTML ?? '' };
}

test('الشهر الجاري قد نفس الجزء من الشهر اللي فات', () => {
  const p = periods('2026-01-03', '2026-01-15', false);
  assert.equal(p.keys.length, 31);
  assert.equal(p.current.at(-1), '2026-01-15');
  assert.equal(p.previous.at(-1), '2025-12-15');
});

test('مارس بيظهر كامل والمقارنة بتقف عند آخر فبراير', () => {
  for (const [year, n] of [[2024,29], [2025,28]]) {
    const p = periods(year + '-03-01', '2026-12-15', false);
    assert.equal(p.keys.length, 31);
    assert.equal(p.current.length, n);
    assert.equal(p.previous.length, n);
  }
});

test('الأسبوع من السبت حتى لو السنة اتغيرت', () => {
  const p = periods('2027-01-01', '2026-12-28', true);
  assert.equal(p.keys[0], '2026-12-26');
  assert.equal(p.keys.at(-1), '2027-01-01');
  assert.equal(p.previous.at(-1), '2026-12-21');
  assert.equal(periods('2027-01-02', '2026-12-28', true).current.length, 0);
});

test('التبديل بين الشهر والأسبوع بيحافظ على زرار اليوم والمقارنة', () => {
  const nodes = new Map();
  const root = {querySelector(k) {
    if (!nodes.has(k)) nodes.set(k, {});
    return nodes.get(k);
  }, querySelectorAll: () => []};
  const s = {today:'2026-12-15', cur:'2026-12-15'};
  for (const weekly of [false,true]) {
    updateMonth(root, s.cur, s, k => [s.cur,'2026-12-08','2026-11-15'].includes(k) ? {mood:3} : {}, weekly);
    const grid = root.querySelector('[data-out="mgrid"]').innerHTML;
    assert.equal(grid.match(/data-act="day"/g).length, weekly ? 7 : 31);
    assert.match(grid, /cal-day dl now"\s+data-act="day" data-key="2026-12-15" aria-current/);
    assert.match(grid, /cal-day dl next/);
    assert.match(root.querySelector('[data-out="comparison"]').innerHTML, /لسه بدري نقارن/);
  }
});

test('المقارنة: كل حاجة بقيمتها واللي قبلها والفرق، والاسم اللي إنت كاتبه مابيشتغلش كود', () => {
  const { root, html } = paper();
  const hrs = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(9 + i), { c: i < 5 ? 'work' : 'distract', t: '' }]));
  const now = satWeekKeys(T).filter((k) => k <= T);
  const read = (k) => (k <= T ? { sleep: now.includes(k) ? '23:00' : '01:00', wake: '07:00', hrs: hrs(7) } : {});
  updateMonth(root, T, { today: T, cur: T, settings: {} }, read, true);
  const cmp = html('comparison');
  assert.match(cmp, /<strong class="cmp-h">نومك أحسن<\/strong>/);
  assert.match(cmp, /كان ٦ ساعات<\/span><span class="better">.*أكتر بـ ساعتين/);
  assert.match(cmp, /لسه مش متسجل كفاية: .*المزاج/);
  assert.match(cmp, /النهارده مابيدخلش غير في النوم والصحيان/);
  assert.doesNotMatch(cmp, /NaN|undefined|null/);
  // فترة قديمة من غير أي تسجيل، وفترة لسه ماجتش
  updateMonth(root, '2026-08-01', { today: T, cur: T, settings: {} }, () => ({}), false);
  assert.match(html('comparison'), /مفيش تسجيل في الفترتين/);
  updateMonth(root, '2027-02-01', { today: T, cur: T, settings: {} }, () => ({}), false);
  assert.match(html('comparison'), /لسه مبدأتش/);
});
test('التقويم: العدّ أول حاجة لو جاي من «فاضلك»، وغير كده المقارنة قبله', () => {
  const at = (first) => { const { body } = monthSheet(first); return body.indexOf('data-out="mlife"') < body.indexOf('data-out="mgrid"'); };
  assert.deepEqual([at(true), at()], [true, false]);
  assert.equal(monthSheet().body.match(/data-out="mlife"/g).length, 1);
});

// ---------- فاضلك قد إيه ----------
const data = {
  '2026-11-20': { worth: 'y', closed: '1' }, '2026-11-21': { worth: 'n', closed: '1' },
  '2026-12-12': { worth: 'y', closed: '1' }, '2026-12-13': { worth: 'b', closed: '1' }, '2026-12-14': { closed: '1', mood: 3 },
};
const all = Object.entries(data).map(([key, d]) => ({ key, data: d }));
function draw(more = {}, { weekly = false, anchor = T, today = T, read = k => data[k] || {}, ...rest } = {}) {
  const { root, html } = paper();
  updateMonth(root, anchor, { today, cur: today, settings: { born, ...more } }, read, weekly, { days: all, hours: 9, start: true, ...rest });
  return html;
}
test('التقويم: كل يوم بشكل كلمته، والنسبة لليوم اللي مالوش حكم بس', () => {
  const html = draw({}, { weekly: true });
  const cell = k => html('mgrid').match(new RegExp(`class="cal-day dl (\\w+)[^"]*"\\s+data-act="day" data-key="${k}"[^>]*>([^/]*)`));
  assert.deepEqual(satWeekKeys(T).map(k => cell(k)[1]), ['y', 'b', 'c', 'now', 'next', 'next', 'next']);
  assert.match(html('mgrid'), /اتقفل من غير حكم، \S+٪ من الأساسي/);
  assert.equal(html('mgrid').match(/<small>/g).length, 1);
  assert.match(html('mkey'), /اتقفل من غير حكم/);
  assert.match(html('mlife'), /يومين كانوا يستحقوا من اللي راح/);
  assert.match(html('mlife'), /<b>١٦١<\/b> أسبوع لحد سن ٣٠/); // ١١٢٧ يوم = ١٦١ × ٧
});
test('التقويم: العمر مخفي أو من غير تاريخ، الأيام بتفضل والعدّ بيختفي', () => {
  for (const more of [{ lifeOn: false }, { born: '' }]) {
    const html = draw(more);
    assert.equal(html('mlife'), '');
    assert.match(html('mgrid'), /cal-day dl y/);
  }
  assert.equal(draw({}, { today: '2030-01-15', anchor: '2030-01-15' })('mlife'), ''); // العدّ خلص
});
test('التقويم: الزرار الأساسي على حسب الفترة، ومابيبانش لو مفيش حاجة تتبدأ', () => {
  assert.match(draw()('mfoot'), /data-act="calstart" data-do="start">ابدأ سطر النهارده/);
  assert.doesNotMatch(draw({}, { start: false })('mfoot'), /calstart|mnow/);
  assert.match(draw({}, { anchor: '2026-11-01' })('mfoot'), /data-act="mnow">ارجع للنهارده/);
});
test('جملة الفترة: النهارده مابيتعدّش مرتين، واللي راح بيتقال عليه راح', () => {
  const say = (anchor, { weekly = false, today = T, hours = 9, closed = false, end = '2030-01-15' } = {}) => {
    const { keys } = periods(anchor, today, weekly);
    const markOf = k => dayMark(k, k === today && closed ? { closed: '1', worth: 'y' } : data[k], { today, end });
    return periodLine({ keys, weekly, today, end, age: 30, hours, markOf });
  };
  assert.equal(say(T), 'ديسمبر مش راجع. فاضل منه ١٦ يوم و٩ ساعات.');
  assert.equal(say(T, { closed: true }), 'ديسمبر مش راجع. فاضل منه ١٦ يوم.');
  assert.equal(say(T, { hours: 1 }), 'ديسمبر مش راجع. فاضل منه ١٦ يوم بعد النهارده.');
  assert.equal(say(T, { weekly: true }), 'الأسبوع ده مش راجع. فاضل منه ٣ أيام و٩ ساعات.');
  assert.equal(say('2026-12-31', { today: '2026-12-31' }), 'ديسمبر مش راجع. فاضل منه ٩ ساعات بس.');
  assert.equal(say('2026-12-31', { today: '2026-12-31', hours: 0 }), 'ديسمبر مش راجع، والنهارده آخر يوم فيه.');
  assert.equal(say('2026-12-31', { today: '2026-12-31', closed: true }), 'ديسمبر راح ومش راجع. يومين منه كانوا يستحقوا.');
  assert.equal(say('2026-11-01'), 'نوفمبر راح ومش راجع. يوم واحد منه كان يستحق.');
  assert.equal(say('2026-10-01'), 'أكتوبر راح ومش راجع.');
  assert.equal(say('2027-01-01'), 'يناير لسه كامل في إيدك: ٣١ يوم.');
  assert.equal(say('2026-12-19', { weekly: true }), 'الأسبوع الجاي لسه كامل في إيدك.');
  assert.equal(say('2030-01-01'), 'يناير فيه ١٤ يوم بس قبل ما تتم ٣٠.');
  assert.equal(say('2030-02-01'), 'فبراير بعد ما تتم ٣٠.');
});
test('خريطة العدّ: مربع لكل فترة من أول حكم لحد آخر يوم، ومربع واحد بس هو دلوقتي', () => {
  const markOf = k => dayMark(k, data[k], { today: T, end: '2030-01-15' });
  const base = { anchor: T, today: T, start: '2026-11-20', end: '2030-01-15', markOf };
  const months = lifeField({ ...base, weekly: false });
  const cells = months.groups.flatMap(g => g.cells);
  assert.equal(months.unit, 'month');
  assert.deepEqual(months.groups.map(g => g.cells.length), [2, 12, 12, 12, 1]);
  assert.deepEqual([cells[0], cells[1].k, cells[2].k, cells.at(-1)], [{ k: 'p', p: 50, on: false }, 't', '', { k: 'e', p: 45, on: false }]);
  const weeks = lifeField({ ...base, weekly: true }).groups[0].cells;
  assert.equal(weeks.length, 166); // من سبت ١٤ نوفمبر ٢٠٢٦ لحد سبت ١٢ يناير ٢٠٣٠: ١١٥٥ يوم
  assert.deepEqual(weeks.at(-1), { k: 'e', p: 43, on: false }); // ٣ أيام من ٧
  assert.equal(weeks.filter(c => c.k === 't').length, 1);
  assert.ok(weeks.every(c => c.p >= 0 && c.p <= 100));
  assert.equal(lifeField({ ...base, weekly: false, anchor: '2026-11-01' }).groups[0].cells[0].on, true);
  // بعيد: كل مربع سنة
  const far = lifeField({ ...base, weekly: true, end: '2060-01-15' });
  assert.deepEqual([far.unit, far.groups[0].cells.length], ['year', 35]);
  assert.equal(lifeField({ ...base, weekly: false, end: '2035-01-15' }).unit, 'month');
  assert.equal(lifeField({ ...base, weekly: false, end: '2040-01-15' }).unit, 'year');
});

// ---------- الهيدر ----------
const header = (settings, ctx = {}, more = {}) => renderHeader({ today: T, cur: T, day: {}, settings, ...more }, { week: data, hours: 9, ...ctx });
test('الهيدر: الأيام بنفس علامات التقويم، والعدّ بينقص بعد القفلة', () => {
  const html = header({ born });
  assert.deepEqual([...html.matchAll(/class="dn dl (\w+)"/g)].map(m => m[1]), ['y', 'b', 'c', 'now', 'next', 'next', 'next']);
  assert.match(html, /فاضل منه حوالي ٩ ساعات/);
  assert.match(html, /aria-label="فاضل ١١٢٧ يوم لحد سن ٣٠/);
  const shut = header({ born }, { closed: true }, { day: { closed: '1', worth: 'n' } });
  assert.match(shut, /aria-label="فاضل ١١٢٦ يوم لحد سن ٣٠/);
  assert.match(shut, /class="dn dl n"/);
});
test('الهيدر: من غير تاريخ بيسأل، ومخفي بيرجع الأسبوع، وآخر العدّ بالكلام', () => {
  assert.match(header({}), /data-act="lifesheet">فاضلك كام يوم؟/);
  const off = header({ born, lifeOn: false });
  assert.match(off, /<b>الأسبوع \S+<\/b> مقارنة/);
  assert.doesNotMatch(off, /لحد سن/);
  const on = key => header({ born }, {}, { today: key, cur: key });
  assert.match(on('2030-01-13'), /<b>يومين<\/b>/);
  assert.match(on('2030-01-15'), /تمّيت ٣٠\. اختار سن تانية/);
  // يوم فات مفتوح: العدّ بيفضل على النهارده
  assert.match(header({ born }, {}, { cur: addDays(T, -3), day: data['2026-12-12'] }), /فاضل ١١٢٧ يوم[\s\S]*بتعدّل يوم فات/);
});
test('الهيدر: سطر المقارنة في «اليوم» بس، ومكانه محجوز لحد ما الأيام تتحمّل', () => {
  const cmp = { key: '2026-12-05', label: 'الأسبوع اللي فات', text: '<b>س</b> أقل' };
  const day = (ctx, more = {}) => header({ born }, ctx, { tab: 'day', ...more });
  assert.match(day({ cmp }), /class="wk-cmp" type="button" data-act="month" data-mode="week" data-key="2026-12-05"><span>الأسبوع اللي فات:<\/span><b>&lt;b&gt;س/);
  assert.match(day({}), /<div class="wk-cmp" aria-hidden="true"><\/div>/);
  for (const html of [day({ cmp: null }), header({ born }, { cmp }, { tab: 'time' }), day({ cmp }, { cur: addDays(T, -1) }), day({ cmp }, { day: { rescue: 1 } })]) assert.doesNotMatch(html, /wk-cmp/);
  assert.match(day({ cmp }), /<span class="l">سبت<\/span>/);
});
