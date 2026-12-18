// sync.js — المزامنة مع Supabase بـ fetch عادي (من غير SDK).
//
// - الدخول: إيميل وباسورد (من غير أي إيميلات). الجلسة بتتحفظ في local/session وبتتجدد لوحدها.
//   (كان كود OTP، بس Supabase مابقاش بيسمح تعدّل قالب الإيميل من غير SMTP خاص)
// - الرفع: كل المستندات اللي dirty في طلب واحد (put_docs)، ثم التأكد من قبول كل مستند.
// - السحب: كل اللي synced_at بتاعه بعد آخر سحب. ولو أحدث من اللي عندنا، بيحل محله (آخر تعديل يكسب، على مستوى المستند).
// - حد محلي لطلبات العميل في اليوم، مش حصة مشتركة للحساب على كل الأجهزة.
//
// local/… مستندات على الجهاز بس: مابتترفعش ومابتتصدّرش.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { allDocs, changeDocs, getDoc, putDoc } from './db.js';
import { takeRemote, useQuota, keyOf } from './logic.js';
import { isJournalId } from './journal.js';
import { state, emit, flush, loadLists, loadDay, hooks } from './store.js';

const QUOTA = 400; // طلبات في اليوم
const isData = (id) => /^(day|list)\//.test(id);
let URL_ = SUPABASE_URL;
let KEY = SUPABASE_KEY;
/** للاختبار بس: سيرفر مزيّف بدل Supabase الحقيقي. */
export function configure(url, key) {
  URL_ = url;
  KEY = key;
}
export const configured = () => !!(URL_ && KEY);
export const info = { email: '', last: 0, error: '' };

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
  for (const id of RESYNC_LISTS) {
    const d = await getDoc(id);
    if (d && !d.dirty) await putDoc({ ...d, dirty: 1 });
  }
  await setMeta('resync-v1', { at: Date.now() });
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
  const res = await fetch(`${URL_}${path}`, { method, headers, signal, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    let msg = `${res.status}`;
    let code = '';
    try {
      const j = await res.json();
      msg = j.msg || j.message || j.error_description || j.error || msg;
      code = j.error_code || j.code || j.error || '';
    } catch { /* مش JSON */ }
    throw err(msg, { status: res.status, code: String(code) });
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

async function accessToken(signal) {
  let s = await meta('session');
  if (!s) throw err('signed out', { signedOut: true });
  if (Date.now() > s.expires_at - 60_000) {
    try {
      const r = await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, auth: false, signal });
      const previous = s.access_token;
      s = toSession(r, s.email);
      const saved = await putDoc({ id: 'local/session', data: s, updatedAt: Date.now(), dirty: 0 },
        { accept: current => current?.data?.access_token === previous });
      if (!saved) throw err('session changed', { signedOut: true });
    } catch (e) {
      if (e.status === 400 || e.status === 401) {
        await putDoc({ id: 'local/session', data: null, updatedAt: Date.now(), dirty: 0 },
          { accept: current => current?.data?.access_token === s.access_token });
        throw err('signed out', { signedOut: true });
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
const canonical = value => JSON.stringify(value, (_key, item) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
    : item);

async function push() {
  const dirty = (await allDocs('', { checked: true })).filter((d) => d.dirty && isData(d.id));
  if (!dirty.length) return 0;
  await api('/rest/v1/rpc/put_docs', {
    method: 'POST',
    body: { p_docs: dirty.map((d) => ({ id: d.id, data: d.data, updated_at: d.updatedAt })) },
  });
  for (let i = 0; i < dirty.length; i += 200) {
    const chunk = dirty.slice(i, i + 200);
    const ids = chunk.map(d => d.id).join(',');
    const rows = await api(`/rest/v1/docs?select=id,data,updated_at&id=in.(${ids})&limit=200`);
    if (!Array.isArray(rows)) throw err('تعذر التحقق من الرفع');
    const accepted = new Map(rows.map(r => [r.id, r]));
    for (const d of chunk) {
      const r = accepted.get(d.id);
      if (!r || +r.updated_at !== d.updatedAt || canonical(r.data) !== canonical(d.data)) {
        throw err('الخادم لم يقبل بعض التعديلات. نسختك على الجهاز محفوظة؛ صدّر نسخة احتياطية قبل حل التعارض');
      }
    }
  }
  for (const d of dirty) {
    // شرط النسخة والكتابة في نفس المعاملة عشان مانشيلش علامة الرفع من تعديل أحدث.
    await putDoc({ ...d, dirty: 0 }, { accept: current =>
      current?.updatedAt === d.updatedAt && canonical(current.data) === canonical(d.data) });
  }
  return dirty.length;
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
      ? `or=(synced_at.gt.${after.at},and(synced_at.eq.${after.at},id.gt.${after.id}))`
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
      if (isData(r.id)) received.push(r);
    }
    if (rows.length < 1000) break;
  }
  let conflict = false;
  for (const r of received) {
    const saved = await putDoc({ id: r.id, data: r.data, updatedAt: +r.updated_at, dirty: 0 },
      { accept: current => {
        // ممكن تبويب أو إشعار يكتب بعد ما الرفع بدأ. ما نستبدلش تعديل لسه مستني الرفع.
        if (current && (current.dirty || current.updatedAt === +r.updated_at)) {
          if (+r.updated_at >= current.updatedAt && canonical(current.data) !== canonical(r.data)) conflict = true;
          return false;
        }
        return takeRemote(current, r);
      } });
    if (saved) changed.push(r.id);
  }
  // لا نحفظ المؤشر إلا بعد اكتمال كل الصفحات، حتى تعاد المحاولة من البداية عند الفشل.
  if (!conflict && max !== since) await setMeta('cursor', { at: max });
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
  if (!s) { set('signedout'); return state.sync; }
  info.email = s.email;
  if (!navigator.onLine) { set('offline'); return state.sync; }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    set('busy');
    try {
      if (!await flush()) { set('error', 'احفظ التعديلات المعلقة الأول'); return state.sync; }
      await resyncOnce();
      await push();
      const { changed, conflict } = await pull();
      if (changed.some(isJournalId)) await hooks.journalChanged?.();
      // لو جه جديد يخص اللي مفتوح دلوقتي، نعيد تحميله
      if (changed.some((id) => id.startsWith('list/') && !isJournalId(id))) await loadLists();
      if (changed.some((id) => !isJournalId(id))) await loadDay(state.cur);
      // أيام اتسجّلت على جهاز تاني: أرقام الأهداف محتاجة تتحسب من جديد
      if (changed.some((id) => id.startsWith('day/'))) await hooks.daysPulled?.();
      if (conflict) throw err('في تعديل مختلف على الخادم. احتفظنا بنسختك على الجهاز. صدّر نسخة احتياطية قبل حل التعارض');
      info.last = Date.now();
      if (await meta('session')) set('ok');
    } catch (e) {
      if (!await meta('session')) set('signedout');
      else if (e.capped) set('capped');
      else if (e.signedOut) set('signedout');
      else if (!navigator.onLine || e instanceof TypeError) set('offline'); // TypeError = fetch مقدرش يوصل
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

/** بعد أي حفظ بـ ٣ ثواني: كذا تعديل ورا بعض بيترفعوا في طلب واحد. */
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
