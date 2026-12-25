import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, habitAreaGroups } from '../js/logic.js';
import { rulesNow } from '../js/direction.js';

// 2026-12-15: بنختبر النص اللي بيتعرض بس، فمش محتاجين غير مكان للمستمعين اللي ui.js بيربطهم أول ما يتحمّل
globalThis.document = globalThis.window = { addEventListener() {} };
const { renderToday, dayRoom, ROOM_OF } = await import('../js/views/today.js');
const { renderDirection } = await import('../js/views/direction.js');
const today = '2026-12-11';
const s = { today, cur: today, day: {}, settings: normalizeSettings({}), tasks: [], goals: [], periods: [], metrics: [] };

test('كل مشروع شغّال ليه صف، و«ابدأ» جنبه مابتسجّلش حاجة، والإنقاذ بيرجّعه مع الالتزامات', () => {
  const project = { id: 'p', t: 'درس eCIR', steps: [{ id: 'a', t: 'درس أول' }] };
  const ctx = { now: 600, sys: { activeChain: { project } }, tasksNow: { open: 1, done: 0 } };
  const html = renderToday(s, ctx);
  assert.match(html, /id="min-sec"/);
  assert.match(html, /data-act="line" data-do="start" data-gid="p"/);
  assert.doesNotMatch(html, /١٠ دقايق بس|سجّل الناقص|data-act="nadone"/);
  assert.match(html, /وقتك ضيق؟/);
  const rescue = renderToday({ ...s, day: { rescue: true } }, ctx);
  assert.match(rescue, /مهام النهارده/);
  assert.match(rescue, /data-act="mindo" data-gid="p"/);
  assert.match(rescue, /خلّصت الخطوة/);
  assert.doesNotMatch(rescue, /inner-sec|habits-sec/);
  assert.equal(renderToday(s, ctx), html);
  project.minDays = [today];
  assert.match(renderToday(s, ctx), /يومك كسبان/);
});

test('غياب أكتر من يوم من غير عدّاد: «امبارح فات» بس، ومفيش «فات ٣ أيام»', () => {
  const project = { id: 'p', t: 'درس', steps: [{ id: 'a', t: 'درس أول' }], minDays: ['2026-12-07'] };
  const html = renderToday(s, { now: 600, sys: { activeChain: { project } } });
  assert.doesNotMatch(html, /فات يومين|فات ٣/);
  project.minDays = ['2026-12-09'];
  assert.match(renderToday(s, { now: 600, sys: { activeChain: { project } } }), /امبارح فات/);
});

const habitsRoom = { v: 'habits', def: 'habits' };

test('الحالة في مكان واحد والعادات مابتظهرش غير لما تفتح المجال', () => {
  const [area] = habitAreaGroups(s.settings);
  const html = renderToday(s, { now: 600 });
  assert.equal(html.match(/data-sheet="energy"/g)?.length, 1);
  assert.match(html, /بص على حياتك/);
  assert.doesNotMatch(html, /data-tri=/);
  assert.match(html, /class="harea-c">(عادة|عادتين|[٠-٩]+ عادات)</);
  assert.doesNotMatch(html, /class="harea-c">صفر/);
  assert.match(renderToday(s, { now: 600, hOpen: { [area.id]: true } }), /data-tri=/);
});

test('غرفتين: «صلاتي وعاداتي» طول اليوم، و«آخر اليوم» ١٤ ساعة بعد الصحيان', () => {
  const day = renderToday(s, { now: 600 });
  assert.match(day, /data-v="habits" aria-selected="true"/);
  assert.match(day, /id="prayers-sec"[\s\S]*id="habits-sec"[\s\S]*id="inner-sec"/);
  assert.doesNotMatch(day, /id="eod-sec"|id="mood-sec"|rm-pip|أكبر فرق|data-v="now"/);
  // من غير صحيان متسجل: ٩ بالليل، وعليها النقطة
  assert.match(renderToday(s, { now: 1255 }), /data-v="habits" aria-selected="true"/);
  const close = { tm: { t: 'فيديو ١١', g: 'p', pname: 'الكورس' }, when: 'work' };
  const night = renderToday(s, { now: 1265, close });
  assert.match(night, /data-v="close" aria-selected="true"/);
  assert.match(night, /rm-pip/);
  assert.match(night, /فيديو ١١[\s\S]*data-v="work" aria-pressed="true"[\s\S]*تمام، اقفل يومي/);
  assert.match(night, /id="mood-sec"[\s\S]*id="facts-sec"/);
  // صحي ١١ الصبح: القفلة ١ بالليل مش ٩
  assert.match(renderToday({ ...s, day: { wake: '11:00' } }, { now: 1300 }), /data-v="habits" aria-selected="true"/);
  // اختيار العادات الضهر مايخبّيش القفلة بالليل، واختيارها بالليل بيفضل
  assert.match(renderToday(s, { now: 1300, close, room: habitsRoom }), /id="eod-sec"/);
  assert.match(renderToday(s, { now: 1300, close, room: { v: 'habits', def: 'close' } }), /id="inner-sec"/);
  assert.equal(dayRoom(null, false), 'habits');
  assert.equal(dayRoom({ v: 'zzz', def: 'habits' }, false), 'habits');
  // كل زرار بيودّي لقسم بيعرف غرفته
  for (const id of ['habits-sec', 'min-sec', 'inner-sec']) assert.equal(ROOM_OF[id], 'habits');
  for (const id of ['eod-sec', 'mood-sec']) assert.equal(ROOM_OF[id], 'close');
});

test('بعد القفل: اللي حصل فعلاً بس، وسطر بكرة، ومن غير نقطة', () => {
  const goals = [{ id: 'p', t: 'الكورس', steps: [{ id: 'a', t: 'فيديو ١٠', done: true, doneOn: today }, { id: 'b', t: 'فيديو ١١', done: true, doneOn: today }] }];
  const day = { closed: '1', npDone: '1', ln: { t: 'فيديو ١٠', g: 'p', s: 'a' }, nextp: 'فيديو ١٢', npWhen: 'work', hrs: { 9: { c: 'work' }, 10: { c: 'work' } } };
  const html = renderToday({ ...s, goals, day }, { now: 1300 });
  assert.match(html, /done-card/);
  assert.match(html, /تصبح على خير/);
  assert.match(html, /فيديو ١٠، وكان سطر اليوم[\s\S]*خطوة في مشاريعك[\s\S]*ساعة متسجلة/);
  assert.match(html, /فيديو ١٢[\s\S]*لما أوصل الشغل/);
  assert.match(html, /افتح القفلة تاني/);
  assert.doesNotMatch(html, /rm-pip|صفر عادة/);
  // يوم فاضي اتقفل: مفيش قايمة فاضية
  assert.doesNotMatch(renderToday({ ...s, day: { closed: '1' } }, { now: 1300 }), /dn-did/);
});

test('يوم فات: بيفتح على «آخر اليوم»، وبيتقفل من غير ما يسأل عن بكرة', () => {
  const html = renderToday({ ...s, cur: '2026-12-08' }, { now: 600 });
  assert.match(html, /data-v="close" aria-selected="true"/);
  assert.match(html, /data-act="eodclose" data-v="1"/);
  assert.doesNotMatch(html, /هتبدأ إمتى/);
});

test('التجربة اللي ما نفعتش بتطلب تصغيرها وخانة القاعدة القديمة بتفضل في مكانها', () => {
  const days = [
    { key: '2026-11-28', data: { rvw: { next: ['موبايل', '', 'قديم'] } } },
    ...['05', '06', '07'].map(d => ({ key: '2026-12-' + d, data: { rvt: { 0: -1 } } })),
  ];
  const html = renderToday(s, { now: 600, room: habitsRoom, rules: rulesNow(days, today) });
  assert.match(html, /data-act="expchange"/);
  assert.match(html, /data-i="2"/);
  const dc = { today, days, range: '7', loaded: true, editing: true };
  const dir = renderDirection(s, dc);
  assert.match(dir, /راجع حياتك/);
  assert.doesNotMatch(renderDirection(s, { ...dc, today: '2026-12-10' }), /راجع حياتك/);
  assert.match(dir, /ما نفعتش ٣ مرات/);
  assert.match(dir, /data-rvr="2"/);
  assert.doesNotMatch(dir, /data-rvr="1"|data-act="dirrule"/);
  assert.equal(renderDirection(s, { ...dc, days: [] }).match(/data-rvr=/g)?.length, 1);
});

test('مراجعة الجمعة: آخر تقرير اخترت منه إيه وحصل فيه إيه، وتقرير آخر ٧ أيام لو الأسبوع ده لسه', async () => {
  const { fridayHtml } = await import('../js/views/direction.js');
  const fri = '2026-12-18';
  const none = fridayHtml({ last: null }, fri);
  assert.match(none, /تقرير الأسبوع لسه/);
  assert.doesNotMatch(none, /rropen|مااخترتش/);
  assert.match(none, /طلبين من الـ ٦/);
  assert.match(none, /data-act="rrweek"/);
  assert.match(none, /راجع حياتك/);
  const old = fridayHtml({ last: { id: 'r1', from: '2026-12-05', to: '2026-12-11', picks: [{ text: 'نام قبل ١٢', st: 'done' }] } }, fri);
  assert.match(old, /آخر تقرير/);
  assert.match(old, /data-act="rropen" data-id="r1"/);
  assert.match(old, /نام قبل ١٢[\s\S]*v-tag ok">اتعملت/);
  assert.match(old, /data-act="rrweek"/);
  // تقرير الأسبوع ده اتعمل: مفيش زرار تقرير تاني (كل تقرير طلبين من الـ ٦)
  const done = fridayHtml({ last: { id: 'r2', from: '2026-12-12', to: fri, picks: [] } }, fri);
  assert.match(done, /تقرير الأسبوع ده/);
  assert.match(done, /مااخترتش منه خطوة لسه/);
  assert.doesNotMatch(done, /data-act="rrweek"/);
  // «اتجاهي» بيعرضها يوم الجمعة بس
  const dc = { today: fri, days: [], range: '7', loaded: true, friday: { last: null } };
  assert.match(renderDirection(s, dc), /id="fri-sec"/);
  assert.doesNotMatch(renderDirection(s, { ...dc, today: '2026-12-17' }), /id="fri-sec"/);
});

test('قبل القفلة: يومك، ورأي الورقة، و٣ اختيارات بنفس الوزن. وبعد كلمتك بييجي سطر بكرة', async () => {
  const { judgeDay } = await import('../js/worth.js');
  const hrs = { 9: { c: 'work' }, 10: { c: 'work' }, ...Object.fromEntries([11, 12, 13, 14, 15].map((h) => [h, { c: 'distract' }])) };
  const day = { wake: '09:00', hrs };
  const judge = judgeDay({ day, line: { t: 'فيديو <b>١٠</b>' }, settings: s.settings, now: 1290 });
  const close = { tm: { t: 'فيديو ١١', g: 'p', pname: 'الكورس' }, when: 'wake', worth: '' };
  const html = renderToday({ ...s, day }, { now: 1385, judge, close });
  assert.match(html, /data-b="judge"[\s\S]*النهارده مش راجع تاني[\s\S]*ساعتين شغل[\s\S]*٥ ساعات تشتيت[\s\S]*اليوم ده ضاع منك/);
  assert.deepEqual([...html.matchAll(/data-do="worth" data-v="(.)"/g)].map((m) => m[1]), ['y', 'b', 'n']);
  assert.doesNotMatch(html, /تمام، اقفل يومي|<b>١٠<\/b>/);
  const next = renderToday({ ...s, day: { ...day, worth: 'n' } }, { now: 1385, judge, close: { ...close, worth: 'n' } });
  assert.match(next, /قلت: ضيّعته[\s\S]*data-do="unworth"[\s\S]*فيديو ١١[\s\S]*ابدأ بكرة بـ ١٠ دقايق[\s\S]*تمام، اقفل يومي/);
  assert.doesNotMatch(next, /data-b="judge"/);
});

test('بعد القفلة: العمر وآخر ٣٠ يوم، والعدّ لليستحق بس. ومن غير تاريخ ميلاد بيسأل عنه', () => {
  const days = [...Array(28).fill('n'), 'y', 'b'];
  const day = { closed: '1', worth: 'b' };
  const html = renderToday({ ...s, day }, { now: 1300, life30: { on: true, to: 30, left: 642, days } });
  assert.match(html, /data-n="642"[\s\S]*آخر ٣٠ يوم[\s\S]*١ يستحق[\s\S]*وبكرة لسه في إيدك/);
  assert.equal(html.match(/<i class="n"/g).length, 28);
  assert.doesNotMatch(html, /ضيّعت|يومك كان يستحق؟/);
  assert.match(renderToday({ ...s, day }, { now: 1300, life30: { on: true, to: 30, left: null, days } }), /فاضلك كام يوم؟/);
  const off = renderToday({ ...s, day }, { now: 1300, life30: { on: false, to: 30, left: 642, days } });
  assert.doesNotMatch(off, /يوم فاضل|data-act="lifesheet"/);
  // اتقفل من التنبيه من غير كلمة: السؤال بيستنى في الكارت
  assert.match(renderToday({ ...s, day: { closed: '1' } }, { now: 1300, life30: { on: true, to: 30, left: 642, days } }), /يومك كان يستحق؟/);
});
