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

test('الخطوة فوق مرة واحدة، والإنقاذ بيرجّع سطر المشروع مع الالتزامات', () => {
  const project = { id: 'p', t: 'درس eCIR', steps: [{ id: 'a', t: 'درس أول' }] };
  const ctx = { hour: 10, sys: { activeChain: { project } }, tasksNow: { open: 1, done: 0 },
    na: { kind: 'step', gid: 'p', what: 'درس أول', pname: project.t } };
  const html = renderToday(s, ctx);
  assert.match(html, /data-act="na10"[^>]*data-gid="p"/);
  assert.doesNotMatch(html, /id="min-sec"/);
  assert.match(html, /وقتك ضيق؟/);
  const rescue = renderToday({ ...s, day: { rescue: true } }, ctx);
  assert.match(rescue, /مهام النهارده/);
  assert.match(rescue, /data-act="minten" data-gid="p"/);
  assert.match(rescue, /خلّصت الخطوة/);
  assert.doesNotMatch(rescue, /inner-sec|habits-sec/);
  assert.equal(renderToday(s, ctx), html);
  project.minDays = [today];
  assert.match(renderToday(s, ctx), /يومك كسبان/);
});

const habitsRoom = { v: 'habits', def: 'now' };

test('الحالة في مكان واحد والعادات مابتظهرش غير لما تفتح المجال', () => {
  const [area] = habitAreaGroups(s.settings);
  const html = renderToday(s, { closeOpen: true, hour: 10 });
  assert.equal(html.match(/data-sheet="energy"/g)?.length, 1);
  assert.match(html, /بص على حياتك/);
  const habits = renderToday(s, { hour: 10, room: habitsRoom });
  assert.doesNotMatch(habits, /data-tri=/);
  assert.match(habits, /class="harea-c">صفر من/);
  assert.match(renderToday(s, { hour: 10, room: habitsRoom, hOpen: { [area.id]: true } }), /data-tri=/);
});

test('غرف «اليوم»: كل قسم في غرفة واحدة، وبالليل «آخر اليوم» لحد ما تقفل', () => {
  const now = renderToday(s, { hour: 10 });
  assert.match(now, /data-v="now" aria-selected="true"/);
  assert.match(now, /id="inner-sec"/);
  assert.doesNotMatch(now, /id="habits-sec"|id="prayers-sec"|id="eod-sec"/);
  assert.doesNotMatch(now, /rm-pip/);
  const habits = renderToday(s, { hour: 10, room: habitsRoom });
  assert.match(habits, /id="prayers-sec"[\s\S]*id="habits-sec"/);
  assert.doesNotMatch(habits, /id="inner-sec"|id="eod-sec"|v-hero/);
  // بالليل: القفلة هي الغرفة الطبيعية، وعليها النقطة الصفرا
  const night = renderToday(s, { hour: 22 });
  assert.match(night, /data-v="close" aria-selected="true"/);
  assert.match(night, /id="eod-sec"/);
  assert.match(night, /rm-pip/);
  // اختيار «دلوقتي» الضهر مايخبّيش القفلة بالليل، واختيارها بالليل بيفضل
  assert.match(renderToday(s, { hour: 22, room: { v: 'now', def: 'now' } }), /id="eod-sec"/);
  assert.match(renderToday(s, { hour: 22, room: { v: 'now', def: 'close' } }), /id="inner-sec"/);
  // بعد القفل: «دلوقتي» تاني، ومن غير نقطة
  const closed = renderToday({ ...s, day: { closed: '1' } }, { hour: 22 });
  assert.match(closed, /data-v="now" aria-selected="true"/);
  assert.doesNotMatch(closed, /rm-pip/);
  assert.equal(dayRoom(null, false, false), 'now');
  assert.equal(dayRoom({ v: 'zzz', def: 'now' }, false, false), 'now');
  // كل زرار بيودّي لقسم بيعرف غرفته
  assert.equal(ROOM_OF['habits-sec'], 'habits');
  assert.equal(ROOM_OF['eod-sec'], 'close');
});

test('التجربة اللي ما نفعتش بتطلب تصغيرها وخانة القاعدة القديمة بتفضل في مكانها', () => {
  const days = [
    { key: '2026-11-28', data: { rvw: { next: ['موبايل', '', 'قديم'] } } },
    ...['05', '06', '07'].map(d => ({ key: '2026-12-' + d, data: { rvt: { 0: -1 } } })),
  ];
  const html = renderToday(s, { hour: 10, room: habitsRoom, rules: rulesNow(days, today) });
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
  assert.match(none, /لسه مفيش تقرير فترة/);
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
