// sync.js — المزامنة مع Supabase بـ fetch عادي (من غير SDK).
//
// - الدخول: إيميل وباسورد (من غير أي إيميلات). الجلسة بتتحفظ في local/session وبتتجدد لوحدها.
//   (كان كود OTP، بس Supabase مابقاش بيسمح تعدّل قالب الإيميل من غير SMTP خاص)
// - الرفع مشروط بنسخة الخادم. ندمج التعديلات المستقلة ونوقف المستند المتعارض للمراجعة.
// - السحب حسب synced_at مع الاحتفاظ بالتعديلات اللي اتسجلت أثناء الطلب.
// - حد محلي لطلبات العميل في اليوم، مش حصة مشتركة للحساب على كل الأجهزة.
//
// local/… مستندات على الجهاز بس: مابتترفعش ومابتتصدّرش.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { allDocs, changeDocs, getDoc, putDoc } from './db.js';
import { normalizeSpending, takeRemote, useQuota, keyOf, LIST_NAMES } from './logic.js';
import { checkSyncData, sameData, uploadDocs } from './sync-docs.js';
import { isJournalId } from './journal.js';
import { state, emit, flush, loadLists, loadDay, hooks } from './store.js';

// طلبات في اليوم: حماية من لفّة بتكرر نفسها، مش حصة. كل حفظة حوالي ٣ طلبات، فـ ٤٠٠ كانت بتخلص في يوم تسجيل عادي.
// نفس الرقم مكتوب في sw.js (tests/connection.test.js بيتأكد).
export const QUOTA = 2000;
// 2026-12-31: طلب مابيردش كان بيسيب المزامنة «بيزامن» لحد ما تقفل التطبيق. الدالة نفسها بتاخد لحد دقيقتين
export const TIMEOUT = { sync: 60_000, fn: 160_000 };
const isData = id => /^day\/\d{4}-\d{2}-\d{2}$/.test(id) ||
  (id.startsWith('list/') && (id === 'list/settings' || LIST_NAMES.includes(id.slice(5)) || isJournalId(id)));
let URL_ = SUPABASE_URL;
let KEY = SUPABASE_KEY;
/** للاختبار بس: سيرفر مزيّف بدل Supabase الحقيقي. */
export function configure(url, key) {
  URL_ = url;
  KEY = key;
}
export const configured = () => !!(URL_ && KEY);
export const info = { email: '', last: 0, error: '', conflict: null, remaining: 0 };

function set(s, error = '') {
  info.error = error;
  if (state.sync !== s || error) {
    state.sync = s;
    emit();
  }
}

async function meta(name) {
  return (await getDoc(`local/${name}`))?.data ?? null;
}
async function setMeta(name, data) {
  await putDoc({ id: `local/${name}`, data, updatedAt: Date.now(), dirty: 0 });
}

// put_docs القديم على السيرفر ماكانش بيقبل list/goals ولا list/settings. كان بيتجاهلهم من غير ما يقول،
// والجهاز فاكر إنهم اترفعوا. فمرة واحدة بس بعد تحديث الـ SQL، بنعلّمهم إنهم لسه ماترفعوش.
const RESYNC_LISTS = ['list/goals', 'list/settings'];
async function resyncOnce() {
  if (await meta('resync-v1')) return;
  await markForRetry(RESYNC_LISTS);
  await setMeta('resync-v1', { at: Date.now() });
}

async function markForRetry(ids) {
  await changeDocs(ids, docs => [...docs.values()].filter(d => d && !d.dirty && !d.syncedAt)
    .map(d => ({ ...d, dirty: 1 })), { durable: false });
}

async function retrySkippedLists() {
  if (await meta('resync-v2')) return;
  // نسخة الخادم القديمة كانت تقبل ست قوائم فقط. لا نلمس كتابات local/.
  const ids = (await allDocs('list/', { checked: true })).map(d => d.id)
    .filter(id => isJournalId(id) || /^list\/(accounts|savings|debts|recurring)$/.test(id));
  await markForRetry(ids);
  await setMeta('resync-v2', { at: Date.now() });
}

function err(msg, extra) {
  return Object.assign(new Error(msg), extra);
}

async function api(path, { method = 'GET', body, auth = true, headers: extra = {}, signal } = {}) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json', ...extra };
  if (auth) headers.Authorization = `Bearer ${await accessToken(signal)}`;
  const id = 'local/quota';
  const reserved = await changeDocs([id], docs => {
    const q = useQuota(docs.get(id)?.data, keyOf(new Date()), QUOTA);
    return q.ok ? [{ id, data: q.meta, updatedAt: Date.now(), dirty: 0 }] : [];
  }, { durable: false });
  if (!reserved.length) {
    retryAtMidnight();
    throw err('quota', { capped: true });
  }
  const limit = signal || AbortSignal.timeout(path.startsWith('/functions/') ? TIMEOUT.fn : TIMEOUT.sync);
  const res = await fetch(`${URL_}${path}`, { method, headers, signal: limit, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    let msg = `${res.status}`;
    let code = '';
    let detail = null;
    try {
      const j = await res.json();
      msg = j.msg || j.message || j.error_description || j.error || msg;
      code = j.error_code || j.code || j.error || '';
      // 2026-12-21: باقي الرد (left وretryAfterMs والنص الخام…) عشان «تقرير الفترة» يتصرّف بيه
      if (j && typeof j === 'object') detail = j;
    } catch { /* مش JSON */ }
    throw err(msg, { status: res.status, code: String(code), detail });
  }
  if (res.status === 204) return null;
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

// ---------- الجلسة ----------
function toSession(r, email) {
  return {
    access_token: r.access_token,
    refresh_token: r.refresh_token,
    expires_at: Date.now() + (r.expires_in || 3600) * 1000,
    email: r.user?.email || email,
  };
}

/** الجلسة خلصت بجد: الشاشة كلها تعرف، مش بس اللي طلب. */
function ended() {
  info.email = '';
  set('signedout');
  return err('signed out', { signedOut: true });
}

// الخلفية (sw.js) أو طلب تاني ممكن يكون جدّد الجلسة قبلنا: نكمّل بالجديدة بدل ما نخرّجك
async function newerToken(previous) {
  const cur = await meta('session');
  return cur && cur.access_token !== previous && cur.expires_at - 60_000 > Date.now() ? cur.access_token : '';
}

async function accessToken(signal) {
  let s = await meta('session');
  if (!s) throw ended();
  if (Date.now() > s.expires_at - 60_000) {
    const previous = s.access_token;
    try {
      const r = await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, auth: false, signal });
      s = toSession(r, s.email);
      const saved = await putDoc({ id: 'local/session', data: s, updatedAt: Date.now(), dirty: 0 },
        { accept: current => current?.data?.access_token === previous });
      if (!saved) {
        const token = await newerToken(previous);
        if (token) return token;
        throw ended();
      }
    } catch (e) {
      if (e.status === 400 || e.status === 401) {
        const token = await newerToken(previous);
        if (token) return token;
        await putDoc({ id: 'local/session', data: null, updatedAt: Date.now(), dirty: 0 },
          { accept: current => current?.data?.access_token === previous });
        throw ended();
      }
      throw e;
    }
  }
  return s.access_token;
}

async function startSession(r, email) {
  if (!r?.access_token) {
    // التسجيل اتعمل بس من غير جلسة: يعني "Confirm email" لسه شغال في Supabase
    throw err('confirm email is on', { code: 'confirm_on' });
  }
  const s = toSession(r, email);
  await setMeta('session', s);
  await setMeta('cursor', null); // أول مرة: نسحب كل حاجة
  info.email = s.email;
  return syncNow();
}

/** الدخول بالإيميل والباسورد. */
export async function signIn(email, password) {
  const r = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false });
  return startSession(r, email);
}

/** حساب جديد (مرة واحدة بس). "Confirm email" لازم يكون مقفول في Supabase عشان مايتبعتش إيميل. */
export async function signUp(email, password) {
  const r = await api('/auth/v1/signup', { method: 'POST', body: { email, password }, auth: false });
  return startSession(r, email);
}

export async function signOut() {
  clearTimeout(midnightTimer);
  midnightTimer = null;
  await changeDocs(['local/session'], () => [
    { id: 'local/session', data: null, updatedAt: Date.now(), dirty: 0 },
  ], { durable: false });
  await setMeta('cursor', null);
  info.email = '';
  info.conflict = null;
  info.last = 0;
  set('signedout'); // البيانات اللي على الجهاز بتفضل زي ما هي
}

/**
 * يكلّم Edge Function على Supabase (زي report) بجلسة الدخول. الأخطاء بترجع زي api: { status, code }،
 * و signedOut لو مفيش جلسة. ده طلب زيه زي أي طلب، فبيتحسب من حد اليوم بتاع المزامنة كمان.
 */
export async function callFunction(name, body) {
  if (!configured()) throw err('sync off', { code: 'off' });
  return api(`/functions/v1/${name}`, { method: 'POST', body });
}

/** يحفظ اشتراك إشعارات Web Push للجهاز ده على Supabase (RLS يخص المستخدم بس). */
export async function savePushSub({ endpoint, p256dh, auth, userAgent = '' }) {
  if (!configured()) throw err('sync off', { code: 'off' });
  return api('/rest/v1/push_subs?on_conflict=endpoint', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: { endpoint, p256dh, auth, user_agent: userAgent.slice(0, 180) },
  });
}

/** يمسح اشتراك الجهاز ده من Supabase. */
export async function removePushSub(endpoint) {
  if (!configured()) throw err('sync off', { code: 'off' });
  return api(`/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(5000),
    headers: { Prefer: 'return=minimal' },
  });
}

export async function hasPushSub(endpoint) {
  const rows = await api(`/rest/v1/push_subs?select=endpoint&endpoint=eq.${encodeURIComponent(endpoint)}`);
  return Array.isArray(rows) && rows.some(row => row.endpoint === endpoint);
}

// ---------- الرفع والسحب ----------
function noteConflict(local, remote) {
  info.conflict ??= { local, remote };
}

function clean(r) {
  return { id: r.id, data: normalizeSpending(r.id, r.data), updatedAt: +r.updated_at, syncedAt: r.synced_at, dirty: 0 };
}

const matches = (current, d) => current?.updatedAt === d.updatedAt && current.syncedAt === d.syncedAt
  && current.dirty === d.dirty && sameData(current.data, d.data);

/**
 * اتعدّل على الجهاز والرد لسه في السكة: التعديل الجديد مبني على اللي اترفع (d)، مش على الأصل القديم.
 * من غير كده، مسح حاجة في اللحظة دي كان بيتفهم «ماتغيّرتش»، والمزامنة الجاية ترجّعها.
 */
function rebase(d, r) {
  return changeDocs([d.id], docs => {
    const cur = docs.get(d.id);
    if (!cur?.dirty || cur.syncedAt !== d.syncedAt || !sameData(cur.base, d.base)) return [];
    return [{ ...cur, ...(isJournalId(d.id) ? {} : { base: d.data }), ...(sameData(d.data, r.data) ? { syncedAt: r.synced_at } : {}) }];
  }, { durable: false });
}

async function push(changed) {
  const dirty = (await allDocs('', { checked: true })).filter(d => d.dirty && isData(d.id));
  info.remaining = dirty.length;
  await uploadDocs(api, dirty, async (d, r) => {
    const saved = await putDoc(clean(r), { accept: current => matches(current, d) });
    if (saved) info.remaining--;
    else await rebase(d, r);
    if (saved && (!sameData(d.data, r.data) || +r.updated_at !== d.updatedAt)) changed.push(d.id);
  }, noteConflict);
}

async function refreshChanged(changed) {
  if (changed.some(isJournalId)) await hooks.journalChanged?.();
  if (changed.some(id => id.startsWith('list/') && !isJournalId(id))) await loadLists();
  if (changed.some(id => !isJournalId(id))) await loadDay(state.cur);
  if (changed.some(id => id.startsWith('day/'))) await hooks.daysPulled?.();
}

export async function resolveConflict(conflict, useRemote) {
  if (!conflict || conflict !== info.conflict || !await flush()) throw err('راجع التعارض تاني');
  const { local, remote } = conflict;
  const rows = await api(`/rest/v1/docs?select=id,data,updated_at,synced_at&id=in.(${encodeURIComponent(local.id)})`);
  if (conflict !== info.conflict || rows?.[0]?.synced_at !== remote.synced_at || !sameData(rows[0].data, remote.data)) {
    throw err('نسخة الخادم اتغيّرت. زامن وراجع الاختلاف تاني');
  }
  checkSyncData(local.id, useRemote ? remote.data : local.data);
  const next = useRemote ? clean(remote) : {
    ...local, dirty: 1, syncedAt: remote.synced_at, base: isJournalId(local.id) ? undefined : remote.data,
  };
  if (!await putDoc(next, { accept: current => matches(current, local) })) throw err('المستند اتغيّر. زامن وراجعه تاني');
  info.conflict = null;
  if (useRemote) await refreshChanged([local.id]);
  return syncNow();
}

async function pull() {
  const since = (await meta('cursor'))?.at || '1970-01-01T00:00:00Z';
  // بنرجع ١٠ ثواني لورا لتغطية الكتابات القريبة من آخر سحب.
  const from = new Date(Math.max(0, Date.parse(since) - 10_000)).toISOString();
  const changed = [];
  const received = [];
  let max = since;
  let after = null;
  for (;;) {
    const filter = after
      ? `or=(synced_at.gt.${encodeURIComponent(after.at)},and(synced_at.eq.${encodeURIComponent(after.at)},id.gt.${encodeURIComponent(after.id)}))`
      : `synced_at=gt.${from}`;
    const rows = await api(`/rest/v1/docs?select=id,data,updated_at,synced_at&${filter}&order=synced_at.asc,id.asc&limit=1000`);
    if (!Array.isArray(rows)) throw err('رد السحب غير صالح');
    for (const r of rows) {
      if (typeof r?.id !== 'string' || typeof r?.synced_at !== 'string' ||
        (after && (r.synced_at < after.at || (r.synced_at === after.at && r.id <= after.id)))) {
        throw err('ترتيب السحب غير صالح');
      }
      after = { at: r.synced_at, id: r.id };
      if (r.synced_at > max) max = r.synced_at;
      if (isData(r.id)) {
        checkSyncData(r.id, r.data);
        received.push(r);
      }
    }
    if (rows.length < 1000) break;
  }
  let conflict = false;
  for (const r of received) {
    const next = clean(r);
    const saved = await putDoc(next,
      { accept: current => {
        // ممكن تبويب أو إشعار يكتب بعد ما الرفع بدأ. ما نستبدلش تعديل لسه مستني الرفع.
        if (current && (current.dirty || current.updatedAt === +r.updated_at)) {
          if (!sameData(current.data, next.data) && (+r.updated_at >= current.updatedAt || info.conflict?.local.id === r.id)) {
            conflict = true;
            if (!current.dirty) noteConflict(current, r);
          } else if (!current.dirty && !current.syncedAt && sameData(current.data, next.data)) return true;
          return false;
        }
        return takeRemote(current, r);
      } });
    if (saved) changed.push(r.id);
  }
  // لا نحفظ المؤشر إلا بعد اكتمال كل الصفحات، حتى تعاد المحاولة من البداية عند الفشل.
  if (!conflict && !info.conflict && max !== since) await setMeta('cursor', { at: max });
  return { changed, conflict };
}

// ---------- التشغيل ----------
let running = null;
let again = false;
let timer = null;
let midnightTimer = null;

function retryAtMidnight() {
  if (midnightTimer != null) return;
  const next = new Date();
  next.setHours(24, 0, 0, 0);
  midnightTimer = setTimeout(() => {
    midnightTimer = null;
    syncNow();
  }, Math.max(1, next.getTime() - Date.now()));
  midnightTimer.unref?.();
}

export async function syncNow() {
  if (!configured()) { set('off'); return state.sync; }
  const s = await meta('session');
  if (!s) { info.email = ''; set('signedout'); return state.sync; }
  info.email = s.email;
  if (!navigator.onLine) { set('offline'); return state.sync; }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    info.conflict = null;
    set('busy');
    try {
      if (!await flush()) { set('error', 'احفظ التعديلات المعلقة الأول'); return state.sync; }
      await resyncOnce();
      await retrySkippedLists();
      const changed = [];
      try {
        await push(changed);
        const pulled = await pull();
        changed.push(...pulled.changed);
        if (info.conflict) throw err('في نسختين مختلفتين. راجعهما من إعدادات المزامنة');
        if (pulled.conflict) throw err('اتحفظ تعديل أثناء المزامنة. زامن تاني عشان نراجع النسختين');
      } finally {
        await refreshChanged(changed);
      }
      info.last = Date.now();
      if (await meta('session')) set('ok');
    } catch (e) {
      if (!await meta('session')) set('signedout');
      else if (e.capped) set('capped');
      else if (e.signedOut) set('signedout');
      else if (!navigator.onLine || e instanceof TypeError || e?.name === 'TimeoutError') set('offline'); // TypeError = fetch مقدرش يوصل
      else set('error', e.message);
    } finally {
      running = null;
      if (again) {
        again = false;
        schedule();
      }
    }
    return state.sync;
  })();
  return running;
}

/** بعد أي حفظ بـ ٣ ثواني بنزامن آخر نسخة من كل مستند اتغيّر. */
export function schedule(ms = 3000) {
  if (!configured()) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

export async function initSync() {
  if (!configured()) return set('off');
  await setMeta('supa', { url: URL_, key: KEY });
  window.addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => {
    // لما التطبيق يرجع قدامك، لو آخر مزامنة من أكتر من دقيقة
    if (!document.hidden && Date.now() - info.last > 60_000) syncNow();
  });
  return syncNow();
}
