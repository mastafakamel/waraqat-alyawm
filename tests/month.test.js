import test from 'node:test';
import assert from 'node:assert/strict';
// ui.js registers page listeners at import time.
globalThis.document = globalThis.window = { addEventListener() {} };
const { periods, summarize, updateMonth } = await import('../js/views/month.js');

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

test('اليوم الفاضي بيأثر على التسجيل بس مش المزاج', () => {
  const read = k => k === 'a' ? { sleep: '00:15', mood: 4 } : {};
  const stats = summarize(['a','b'], read, {stars:{top:{on:false}}});
  assert.equal(stats.progress, 25);
  assert.equal(stats.mood, 4);
  assert.equal(stats.logged, 1);
  assert.equal(summarize(['b'], read).progress, null);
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
    assert.match(grid, /heat-1 sel/);
    assert.match(grid, /upcoming/);
    assert.match(root.querySelector('[data-out="comparison"]').innerHTML, /<table>/);
  }
});
