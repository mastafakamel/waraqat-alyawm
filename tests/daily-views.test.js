import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, habitAreaGroups } from '../js/logic.js';
import { rulesNow } from '../js/direction.js';

// 2026-12-15: بنختبر النص اللي بيتعرض بس، فمش محتاجين غير مكان للمستمعين اللي ui.js بيربطهم أول ما يتحمّل
globalThis.document = globalThis.window = { addEventListener() {} };
const { renderToday } = await import('../js/views/today.js');
const { renderDirection } = await import('../js/views/direction.js');
const today = '2026-12-11';
const s = { today, cur: today, day: {}, settings: normalizeSettings({}), tasks: [], goals: [], periods: [], metrics: [] };

test('الخطوة فوق مرة واحدة، والإنقاذ بيرجّع سطر المشروع مع الالتزامات', () => {
  const project = { id: 'p', t: 'درس eCIR', steps: [{ id: 'a', t: 'درس أول' }] };
  const ctx = { sys: { activeChain: { project } }, tasksNow: { open: 1, done: 0 },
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

test('الحالة في مكان واحد والعادات مابتظهرش غير لما تفتح المجال', () => {
  const [area] = habitAreaGroups(s.settings);
  const html = renderToday(s, { closeOpen: true });
  assert.equal(html.match(/data-sheet="energy"/g)?.length, 1);
  assert.doesNotMatch(html, /data-tri=/);
  assert.match(html, /بص على حياتك/);
  assert.match(html, /class="harea-c">صفر من/);
  assert.match(renderToday(s, { hOpen: { [area.id]: true } }), /data-tri=/);
});

test('التجربة اللي ما نفعتش بتطلب تصغيرها وخانة القاعدة القديمة بتفضل في مكانها', () => {
  const days = [
    { key: '2026-11-28', data: { rvw: { next: ['موبايل', '', 'قديم'] } } },
    ...['05', '06', '07'].map(d => ({ key: '2026-12-' + d, data: { rvt: { 0: -1 } } })),
  ];
  const html = renderToday(s, { rules: rulesNow(days, today) });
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
