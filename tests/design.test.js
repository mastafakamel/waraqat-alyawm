// اختبارات مراجعة التصميم (2027-01-01): اللي بيتقفل مايخبّيش حاجة ناقصة، ومايتحركش تحت صباعك
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings } from '../js/logic.js';

globalThis.document = globalThis.window = { addEventListener() {} };
const { renderTime } = await import('../js/views/time.js');
const { ideaEditSheet } = await import('../js/views/sheets.js');
const { dueNote } = await import('../js/views/money.js');
const { judgeBox } = await import('../js/views/worth.js');

const today = '2026-12-11';
const settings = normalizeSettings({});
const full = { c: 'work', t: '' };
/** يوم متسجل فيه الساعات دي كلها. */
const st = (hours, extra = {}) => ({ today, cur: today, day: { hrs: Object.fromEntries(hours.map((h) => [String(h), full])), ...extra }, settings, tasks: [], goals: [], periods: [], metrics: [] });
const at = (h) => ({ hour: h, minute: 5, now: h * 60 + 5 });
const rowsOf = (html) => [...html.matchAll(/data-act="hedit" data-h="(\d+)" data-half="(\d)"/g)].map((m) => `${m[1]}:${m[2]}`);
const folds = (html) => (html.match(/data-act="tpast"/g) || []).length;

test('الوقت: المتسجل من أول الفترة بيتقفل في سطر، والفاضي بيفضل باين', () => {
  const html = renderTime(st([4, 5, 6, 7, 8, 9]), {}, at(14));
  assert.equal(folds(html), 1);
  assert.match(html, /افتح اللي اتسجل لحد/);
  const rows = rowsOf(html);
  assert.ok(!rows.includes('5:0') && rows.includes('10:0') && rows.includes('11:1'));
});

test('الوقت: فاضية في الأول بتوقف القفل، فمفيش ناقص بيستخبى', () => {
  const html = renderTime(st([5, 6, 7, 8, 9]), {}, at(14));
  assert.equal(folds(html), 0);
  assert.ok(rowsOf(html).includes('4:0'));
});

test('الوقت: فترة متسجلة كلها وفتحتها بإيدك بتبان كل سطورها ومن غير ما تقع', () => {
  const html = renderTime(st([4, 5, 6, 7, 8, 9, 10, 11]), { topen: {} }, at(14));
  const key = html.match(/data-act="tptog" data-p="([^"]+)"/)[1];
  const open = renderTime(st([4, 5, 6, 7, 8, 9, 10, 11]), { topen: { [today]: { [key]: true } } }, at(14));
  assert.ok(rowsOf(open).includes('4:0') && rowsOf(open).includes('11:1'));
  assert.equal(folds(open), 0);
});

test('الوقت: لما تلوّن فاضية السطور ماتتحركش، ولما تدخل الصفحة من جديد بتتقفل', () => {
  const ui = {};
  const a = rowsOf(renderTime(st([4, 5, 6, 7]), ui, at(14)));
  const b = rowsOf(renderTime(st([4, 5, 6, 7, 8]), ui, at(14)));
  assert.deepEqual(b, a);
  ui.tfold = null;
  assert.ok(!rowsOf(renderTime(st([4, 5, 6, 7, 8]), ui, at(14))).includes('8:0'));
});

test('الوقت: كل فترة بتتفتح لوحدها، واليوم اللي فات مافيهوش قفل', () => {
  const s = st([4, 5, 6, 7, 12, 13]);
  const html = renderTime(s, {}, at(18));
  assert.equal(folds(html), 2);
  const key = html.match(/data-act="tpast" data-p="([^"]+)"/)[1];
  const one = renderTime(s, { tpast: { [today]: { [key]: true } } }, at(18));
  assert.ok(rowsOf(one).includes('4:0') && !rowsOf(one).includes('12:0'));
  assert.equal(folds(renderTime({ ...s, cur: '2026-12-10' }, {}, at(18))), 0);
});

test('فلوس: سطر المستحق بيعدّ صح، والدخل اللي لسه مانزلش مش متأخر', () => {
  const x = (late, k = 'exp') => ({ late, it: { k } });
  const t = (...a) => dueNote(a).replace(/<svg.*?<\/svg>|<[^>]+>/g, '');
  assert.equal(dueNote([]), '');
  assert.equal(t(x(false)), 'حاجة واحدة مستحقة');
  assert.equal(t(x(true)), 'حاجة واحدة مستحقة ومتأخرة');
  assert.equal(t(x(true), x(true)), 'حاجتين مستحقين ومتأخرين');
  assert.equal(t(x(true), x(true), x(true, 'inc'), x(false)), '٤ حاجات مستحقة، منهم اتنين متأخرين');
  assert.doesNotMatch(dueNote([x(true, 'inc')]), /متأخر|class="due-note late"/);
});

test('آخر اليوم: «مش متسجل» مابيتكتبش تحت «راح منه»', () => {
  const j = { strip: { list: [], from: 480, to: 840 }, kept: [], lost: 0, blank: 2, h: 'x', s: 'y' };
  const html = judgeBox(j, { did: ['خطوة'], catMap: new Map() });
  assert.match(html, /متسجل/);
  assert.doesNotMatch(html, /راح منه/);
  assert.match(judgeBox({ ...j, lost: 1 }, { catMap: new Map() }), /راح منه[\s\S]*تشتيت/);
});

test('الأفكار: أزرار الفكرة كلها جوه شاشتها', () => {
  const it = { id: 'i1', t: 'فكرة', c: 'شغل', at: today, pin: true };
  const { body } = ideaEditSheet(it, { t: it.t, c: it.c }, { settings });
  for (const act of ['itask', 'igoal', 'ipin', 'iedel']) assert.match(body, new RegExp(`data-act="${act}"`));
  assert.match(body, /شيل التثبيت/);
});
