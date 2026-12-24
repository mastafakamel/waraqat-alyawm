// اختبار «خريطة الورقة»: الأفضل دلوقتي، والجمل الحية، والرسمة.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = globalThis.window = { addEventListener() {} }; // ui.js بيربط مستمعين أول ما يتحمّل
const { PLACES, worldCard, worldSheet, worldState } = await import('../js/views/world.js');

const base = { here: 'day', projects: 2, tasks: 2, slots: 24, prayers: 2, habits: 2, habitsOf: 8, moved: 3, period: { n: 4, of: 11 } };

test('الخريطة: الأفضل دلوقتي حاجة واحدة، والقفلة بالليل قبل أي حاجة', () => {
  const best = (x) => worldState({ ...base, ...x }).best;
  assert.equal(best({ line: { t: 'فيديو ١٠' } }), 'time');
  assert.equal(best({ line: { t: 'فيديو ١٠', done: true } }), 'day');
  assert.equal(best({ line: { t: 'فيديو ١٠', done: true }, review: true }), 'dir');
  assert.equal(best({ projects: 0 }), 'plan');
  assert.equal(best({ line: { t: 'فيديو ١٠' }, night: true }), 'close');
  assert.equal(best({ night: true, closed: true }), '');
});

test('الخريطة: الجمل بالعربي الصح، ومن غير «صفر من»', () => {
  const { live, done } = worldState(base);
  assert.equal(live.plan, 'مشروعين شغّالين، ومهمتين النهارده');
  assert.equal(live.day, 'صلاتين من ٥، و٢ من ٨ عادات');
  assert.equal(live.time, '١٢ من ٢٤ ساعة متسجلة');
  assert.equal(live.life, 'فاضل ٧ أيام في الفترة');
  assert.ok(done.time && done.day && !done.close && !done.money);
  const empty = worldState({ here: 'time' });
  assert.doesNotMatch(JSON.stringify(empty.live), /٠|صفر/);
  assert.equal(empty.live.time, 'لسه مفيش تسجيل');
});

test('الخريطة: ٩ أماكن، وواحد بس مختار، والكلام اللي كتبته بيتأمّن', () => {
  const s = worldSheet(worldState({ ...base, line: { t: '<b>x</b>' } }));
  assert.equal(PLACES.length, 9);
  assert.equal(s.body.match(/data-act="wmpick"/g).length, 9);
  assert.equal(s.body.match(/aria-pressed="true"/g).length, 1);
  assert.equal(s.body.match(/class="wm-here"/g).length, 1);
  assert.equal(s.body.match(/class="wm-best"/g).length, 1);
  assert.match(s.foot, /روح لـ«الوقت»/);
  assert.ok(!s.body.includes('<b>x</b>') && !s.body.includes('NaN'));
  const same = worldSheet(worldState({ ...base, here: 'day', line: null }));
  assert.ok(!same.body.includes('wm-best'), 'إنت فيه خلاص');
  for (const p of PLACES) assert.match(worldCard(p.id), new RegExp(`data-v="${p.id}"`));
});
