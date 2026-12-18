import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDoc, putDoc } from '../js/db.js';
import { configure } from '../js/sync.js';
import { getPushState, signOutWithNotifications } from '../js/notify.js';
import { state } from '../js/store.js';

test('حالة الاشتراك تتأكد من الخادم والخروج يقفل التنبيهات حتى مع فشل الشبكة', async () => {
  configure('https://example.test', 'test');
  const endpoint = 'https://example.test/a?b=c&d=e';
  const log = [];
  const reg = {
    active: true,
    getNotifications: async () => [{ close: () => log.push('close') }],
    pushManager: { getSubscription: async () => ({ endpoint, unsubscribe: async () => { log.push('unsubscribe'); return true; } }) },
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    serviceWorker: { getRegistration: async () => reg }, clearAppBadge: () => log.push('clear'),
  } });
  await putDoc({ id: 'local/session', data: { access_token: 'test', expires_at: Date.now() + 300000 }, dirty: 0 });
  state.sync = 'ok';
  let registered = false;
  globalThis.fetch = async url => {
    assert.equal(new URL(url).searchParams.get('endpoint'), 'eq.' + endpoint);
    return Response.json(registered ? [{ endpoint }] : []);
  };
  assert.equal((await getPushState()).subscribed, false);
  registered = true;
  assert.equal((await getPushState()).subscribed, true);
  globalThis.fetch = async (_, init) => {
    if (init.method === 'DELETE') log.push('delete');
    throw new TypeError('offline');
  };
  assert.equal((await getPushState()).unverified, true);
  await signOutWithNotifications();
  assert.deepEqual(log.sort(), ['clear', 'close', 'delete', 'unsubscribe']);
  assert.equal((await getDoc('local/session')).data, null);
  assert.equal((await getDoc('local/notificationPrefs')).data.pushOff, true);
  assert.equal(state.sync, 'signedout');
});
