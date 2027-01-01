// store.js — حالة التطبيق والحفظ. أي تعديل بيغيّر الحالة ويحدّث الشاشة على طول،
// والكتابة في IndexedDB بتحصل بعد 600ms من آخر تعديل (ومفيش زرار حفظ).

import { getDoc, changeDocs, allDocs, isMemoryOnly } from './db.js';
import { dayKeyAt, uid, normalizeSettings, LIST_NAMES, normalizeSpending, validFinancialData, hourSlots, packHour } from './logic.js';

// "النهارده" = اليوم المنطقي (بيبدأ من ساعة بداية اليوم في الإعدادات، افتراضياً ٤ الفجر)
export const state = {
  today: dayKeyAt(),
  cur: dayKeyAt(), // اليوم المفتوح
  day: {}, // بيانات اليوم المفتوح
  tasks: [],
  ideas: [],
  metrics: [], // مقاييسي: { id, n, t, u, a, w, on, at }
  periods: [], // الفترات: { id, name?, from, to, goal?, note? }
  goals: [], // الأهداف
  debts: [], // اللي عليّا واللي ليّا: { id, who, dir, a, d, note?, pays: [{ d, a }], at }
  recurring: [], // الثابت كل شهر: { id, k: inc|bill|inst|gam, n, a, day, c?, cnt?, pre?, turn?, turn2?, ym, at }
  savings: [], // بحوّش لإيه: { id, n, target, by?, moves: [{ d, a }], at }
  accounts: [], // فلوسي فين: { id, n, since, def?, adj: [{ d, a, first? }], at } — الرصيد بيتحسب (logic.js: acFlows)
  settings: normalizeSettings(), // الإعدادات القابلة للتخصيص (list/settings)
  tab: 'time', // التطبيق بيفتح على «الوقت»: أهم حاجة بتتسجل
  status: 'loading', // loading | saving | saved | memory | failed | conflict
  sync: 'off', // off | signedout | busy | ok | offline | error | capped (sync.js)
  aiBusy: null, // 'day' أو 'week' وإحنا مستنيين تقرير الذكاء الاصطناعي (مابيتحفظش)
};

// main.js بيربط هنا: بعد أي حفظ، المزامنة تعرف إن فيه جديد ترفعه.
// وdaysPulled: المزامنة سحبت أيام من جهاز تاني، فـ main.js يعيد تحميل كاش الأيام (أرقام الأهداف بتتحسب منه).
export const hooks = { saved: null, daysPulled: null, journalChanged: null };

const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function emit() {
  for (const fn of listeners) fn(state);
}

// ---------- الحفظ بعد 600ms ----------
const SAVE_DELAY = 600;
const pending = new Map();
// آخر حالة قراها التبويب. بنقارن المحتوى كمان لأن تبويبين ممكن يكتبوا في نفس المللي ثانية.
const loaded = new Map();
// Postgres (jsonb) بيرجّع مفاتيح الـ JSON بترتيب تاني، فالمقارنة من غير ترتيب المفاتيح. من غيرها كل حاجة اتزامنت كانت بتبان «متغيّرة»
const canonical = (data) => JSON.stringify(data, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
export const sameData = (a, b) => a === b || canonical(a) === canonical(b);
const equal = sameData;
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const keyed = xs => Array.isArray(xs) && xs.every(x => x?.id != null)
  && new Set(xs.map(x => String(x.id))).size === xs.length;

// التعديلات المستقلة تتجمع. لو نفس الخانة اتغيّرت بطريقتين مانختارش واحدة ونضيّع التانية.
export function reconcile(base, mine, disk) {
  if (equal(base, disk) || equal(mine, disk)) return mine;
  if (equal(base, mine)) return disk;
  if (object(mine) && object(disk) && (base === undefined || object(base))) {
    const result = {};
    for (const key of new Set([...Object.keys(disk), ...Object.keys(mine)])) {
      const val = reconcile(base?.[key], mine[key], disk[key]);
      if (val !== undefined) result[key] = val;
    }
    return result;
  }
  if (keyed(mine) && keyed(disk) && keyed(base ?? [])) {
    const byId = rows => new Map(rows.map(x => [String(x.id), x]));
    const a = byId(base ?? []), b = byId(mine), c = byId(disk);
    return [...new Set([...c.keys(), ...b.keys()])]
      .map(id => reconcile(a.get(id), b.get(id), c.get(id))).filter(Boolean);
  }
  throw new Error('edit-conflict');
}

// الساعة اللي نصّيها زي بعض بتتخزن من غير b، فالدمج كان بيفهم «نص اتغيّر» على إنه «b اتمسح». بنفردها نصّين، ندمج، ونرجّعها
function reconcileDay(base, mine, disk) {
  if (equal(base, disk) || equal(mine, disk)) return mine;
  if (equal(base, mine)) return disk;
  const split = (d) => d?.hrs ? { ...d, hrs: Object.fromEntries(Object.entries(d.hrs).map(([h, e]) => {
    const [a, b] = hourSlots(e);
    return [h, { a, b }];
  })) } : d;
  const day = reconcile(split(base), split(mine), split(disk));
  if (!day.hrs) return day;
  const hrs = Object.entries(day.hrs).map(([h, x]) => [h, packHour(x.a, x.b)]).filter(([, e]) => e);
  const { hrs: _split, ...rest } = day;
  return hrs.length ? { ...rest, hrs: Object.fromEntries(hrs) } : rest;
}

// دفعتان لنفس البند في نفس اليوم قد تكونان تسجيلًا واحدًا من جهازين.
// لو كل طرف أضاف حركة لا توجد عند الطرف الآخر نحتاج مراجعة قبل الجمع.
export function reconcileDoc(id, base, mine, disk) {
  if (id.startsWith('day/')) {
    for (const k of ['mv', 'inc', 'exp']) {
      const ids = data => new Set((data?.[k] || []).map(x => String(x.id)));
      const old = ids(base), local = ids(mine), remote = ids(disk);
      const additions = (rows, other) => (rows || []).filter(x => x.rc != null && x.id != null &&
        !old.has(String(x.id)) && !other.has(String(x.id))).map(x => JSON.stringify([String(x.rc), !!x.got]));
      const incoming = new Set(additions(disk[k], local));
      if (additions(mine[k], remote).some(key => incoming.has(key))) throw new Error('edit-conflict');
    }
  }
  const data = normalizeSpending(id, id.startsWith('day/') ? reconcileDay(base, mine, disk) : reconcile(base, mine, disk));
  if (!validFinancialData(id, data)) throw new Error('edit-conflict');
  return data;
}

function viewOf(id, data) {
  if (id === 'list/settings') return normalizeSettings(data);
  return data ?? (id.startsWith('list/') ? { items: [] } : {});
}

function displayDoc(id, data) {
  if (id === 'list/settings') {
    state.settings = data;
    state.today = dayKeyAt(new Date(), data.dayStart);
  } else if (id.startsWith('list/')) state[id.slice(5)] = data.items;
  else if (id === `day/${state.cur}`) state.day = data;
}

let timer = null;
let flushing = Promise.resolve(true);

function setStatus(s) {
  if (state.status !== s) {
    state.status = s;
    emit();
  }
}

function mark(id, data, patch = false, expected, base) {
  pending.set(id, { data, patch, expected, base });
  if (!['failed', 'conflict'].includes(state.status)) setStatus('saving');
  clearTimeout(timer);
  timer = setTimeout(flush, SAVE_DELAY);
}

// اليوم غير المفتوح بيتعدّل بالخانات المطلوبة بس، على آخر نسخة جوه المعاملة.
function applyPatch(data, patch) {
  const next = { ...data };
  for (const [k, v] of Object.entries(patch)) applyField(next, k, v);
  return next;
}

export function pendingDocs() {
  return structuredClone([...pending]);
}

async function savePending() {
  if (!pending.size) return true;
  const batch = new Map(pending);
  const snapshot = pendingDocs();
  try {
    const saved = await changeDocs([...batch.keys()], current => snapshot.map(([id, item]) => {
      const old = current.get(id);
      if (item.expected && !matches(old?.data, item.expected)) throw new Error('edit-conflict');
      const data = item.patch ? normalizeSpending(id, applyPatch(old?.data, rebaseKeys(item.data, item.base, old?.data)))
        : reconcileDoc(id, loaded.get(id) ?? viewOf(id), item.data, viewOf(id, old?.data));
      if (item.patch && !validFinancialData(id, data)) throw new Error('edit-conflict');
      return { id, data, ...syncOrigin(old), updatedAt: Math.max(Date.now(), (old?.updatedAt || 0) + 1), dirty: 1 };
    }), { durable: false });
    saved.forEach(({ id, data }, i) => {
      const item = snapshot[i][1];
      if (item.patch) return;
      // لو اتكتب حرف تاني وإحنا مستنيين، هنقارن النسخة اللي بدأنا بيها في المحاولة الجاية.
      if (batch.get(id) !== pending.get(id)) loaded.set(id, item.data);
      else {
        loaded.set(id, structuredClone(data));
        if (!equal(item.data, data)) displayDoc(id, data);
      }
    });
  } catch (err) {
    setStatus(err?.message === 'edit-conflict' ? 'conflict' : 'failed');
    return false;
  }
  // أي تعديل جديد حصل وإحنا بنكتب يفضل في الطابور لحد ما هو كمان يتأكد.
  for (const [id, item] of batch) if (pending.get(id) === item) pending.delete(id);
  setStatus(pending.size ? 'saving' : isMemoryOnly() ? 'memory' : 'saved');
  hooks.saved?.();
  return true;
}

// احتفظ بأصل التعديل الأول فقط، حتى لو اتعدل المستند عدة مرات بدون اتصال.
export function syncOrigin(old) {
  const origin = old?.syncedAt ? { syncedAt: old.syncedAt } : {};
  if (!old?.dirty) origin.base = old?.data ?? null;
  else if (old.base !== undefined) origin.base = old.base;
  return origin;
}

async function drain() {
  while (pending.size) if (!await savePending()) return false;
  return true;
}

export function flush() {
  clearTimeout(timer);
  if (pending.size) flushing = flushing.then(drain, drain);
  return flushing;
}

// ---------- اليوم ----------
export async function loadDay(key) {
  if (!await flush()) return false;
  const doc = await getDoc(`day/${key}`, { checked: true });
  if (pending.has(`day/${key}`) || pending.has(`day/${state.cur}`)) return false;
  loaded.delete(`day/${state.cur}`);
  state.cur = key;
  state.day = structuredClone(doc?.data || {});
  loaded.set(`day/${key}`, structuredClone(state.day));
  if (state.status === 'loading') state.status = isMemoryOnly() ? 'memory' : 'saved';
  emit();
  return true;
}

function applyField(obj, k, v) {
  if (v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length)) delete obj[k];
  else obj[k] = v;
}

/** يغيّر مفتاح في اليوم المفتوح. القيمة الفاضية بتتمسح عشان المستند يفضل نضيف. */
export function setK(k, v) {
  applyField(state.day, k, v);
  mark(`day/${state.cur}`, state.day);
  emit();
}

/** يغيّر أكتر من مفتاح في اليوم المفتوح في مرة واحدة (زي الصلوات الـ ٥ مع salah و fajr). */
export function setMany(patch) {
  for (const [k, v] of Object.entries(patch)) applyField(state.day, k, v);
  mark(`day/${state.cur}`, state.day);
  emit();
}

/** يعدّل في يوم معيّن حتى لو مش هو المفتوح (المصروف والسطر، والنوم اللي جاي من «الوقت» لليوم اللي جنبه). */
export function setKOn(key, k, v) {
  return setManyOn(key, { [k]: v });
}

function matches(data, expected) {
  return Object.entries(expected).every(([k, v]) => equal(data?.[k], v));
}

// rvw.next قايمة بالترتيب (٣ قواعد): بنفردها بأرقامها عشان قاعدتين اتكتبوا من تبويبين يتجمعوا
const spreadRules = (r) => (object(r) && Array.isArray(r.next) ? { ...r, next: { ...r.next } } : r);
const gatherRules = (r) => (object(r) && object(r.next)
  ? { ...r, next: Array.from({ length: Math.max(0, ...Object.keys(r.next).map((i) => +i + 1)) }, (_, i) => r.next[i] ?? '') } : r);

/** قيمة بُنيت على نسخة قديمة (base) من مفتاح: بتتدمج على اللي على الجهاز. ولو نفس الخانة اتغيّرت في الاتنين، اللي كتبته دلوقتي. */
function rebaseKeys(patch, base, disk) {
  const out = { ...patch };
  for (const [k, was] of Object.entries(base || {})) {
    if (!object(patch[k]) || !object(disk?.[k])) continue;
    try { out[k] = gatherRules(reconcile(spreadRules(was), spreadRules(patch[k]), spreadRules(disk[k]))); } catch { /* نفس الخانة */ }
  }
  return out;
}

/** base: قيم المفاتيح اللي التعديل اتبنى عليها (لو جاية من كاش ممكن يكون قديم). */
export async function setManyOn(key, patch, expected, base) {
  if (key === state.cur) {
    if (expected && !matches(state.day, expected)) return false;
    setMany(patch);
    return true;
  }
  const id = `day/${key}`;
  const previous = pending.get(id);
  mark(id, { ...previous?.data, ...patch }, true, { ...expected, ...previous?.expected }, { ...base, ...previous?.base });
  return flush();
}

// بنجهّز كل الأيام والإعدادات قبل أول انتظار، عشان يتكتبوا مع بعض أو يفضلوا في طابور الحفظ.
export function saveCategoryHours(changes, timeCats) {
  if (pending.size) throw new Error('changes-pending');
  for (const { key, before, after } of changes) {
    if (key === state.cur) setK('hrs', after);
    else mark('day/' + key, { hrs: after }, true, { hrs: before });
  }
  patchSettings({ timeCats });
  return flush();
}

// ---------- القوايم والإعدادات ----------
export async function loadLists() {
  if (!await flush()) return false;
  const names = LIST_NAMES;
  const [setDoc, ...docs] = await Promise.all([getDoc('list/settings', { checked: true }), ...names.map((n) => getDoc(`list/${n}`, { checked: true }))]);
  if ([...pending.keys()].some(id => id.startsWith('list/'))) return false;
  state.settings = normalizeSettings(setDoc?.data);
  loaded.set('list/settings', structuredClone(state.settings));
  names.forEach((n, i) => {
    state[n] = structuredClone(docs[i]?.data?.items || []);
    loaded.set(`list/${n}`, { items: structuredClone(state[n]) });
  });
  state.today = dayKeyAt(new Date(), state.settings.dayStart);
  return true;
}
export function saveList(name) {
  mark(`list/${name}`, { items: state[name] });
  emit();
}
export function patchSettings(patch) {
  state.settings = normalizeSettings({ ...state.settings, ...patch });
  state.today = dayKeyAt(new Date(), state.settings.dayStart);
  mark('list/settings', state.settings);
  emit();
}
/** بيضيف فكرة ويرجّع الـ id بتاعها (عشان «رجّع» يقدر يمسحها). */
export function addIdea(t, c = 'تاني') {
  const id = uid();
  state.ideas.push({ id, t, c, pin: false, at: Date.now() });
  saveList('ideas');
  return id;
}
/** بيضيف مهمة ويرجّع الـ id بتاعها (عشان «رجّع» يقدر يمسحها). */
export function addTask(t, { pri = false, due = state.today, goalId = '', cat = '' } = {}) {
  const id = uid();
  state.tasks.push({
    id, t, pri, due,
    ...(goalId ? { goalId } : {}),
    ...(cat ? { cat } : {}),
    done: false, at: Date.now(),
  });
  saveList('tasks');
  return id;
}

/** قيمة مقياس في اليوم المفتوح: day.m = { <id>: قيمة }. القيمة الفاضية بتتشال. */
export function setMetric(id, v) {
  const m = { ...(state.day.m || {}) };
  if (v === '' || v === null || v === undefined) delete m[id];
  else m[id] = v;
  setK('m', Object.keys(m).length ? m : '');
}

/** يضيف عنصر لقايمة (metrics أو periods أو goals) ويحفظ. */
export function addItem(name, item) {
  state[name].push(item);
  saveList(name);
}

/** يعدّل عنصر في قايمة (tasks أو ideas أو periods أو metrics أو goals). */
export function patchItem(name, id, patch) {
  const it = state[name].find((x) => String(x.id) === String(id));
  if (!it) return;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete it[k];
    else it[k] = v;
  }
  saveList(name);
}

/** يمسح عنصر ويرجّعه هو ومكانه، عشان زرار "رجّع" يحطه في نفس المكان. */
export function removeItem(name, id) {
  const i = state[name].findIndex((x) => String(x.id) === String(id));
  if (i < 0) return null;
  const [item] = state[name].splice(i, 1);
  saveList(name);
  return { item, i };
}
export function restoreItem(name, { item, i }) {
  if (state[name].some((x) => x.id === item.id)) return;
  state[name].splice(Math.min(i, state[name].length), 0, item);
  saveList(name);
}

/** كل الأيام المتسجلة [{ key, data }]. اليوم المفتوح بييجي من الذاكرة. */
export async function allDays(options) {
  const docs = await allDocs('day/', options);
  const out = docs.filter((d) => d.id !== `day/${state.cur}`).map((d) => ({ key: d.id.slice(4), data: d.data || {} }));
  out.push({ key: state.cur, data: state.day });
  return out;
}

/** بيانات يوم معيّن، حتى لو مش هو المفتوح. */
export async function getDayData(key) {
  if (key === state.cur) return state.day;
  await flush();
  const id = `day/${key}`;
  const doc = await getDoc(id, { checked: true });
  return pending.has(id) ? applyPatch(doc?.data, pending.get(id).data) : doc?.data || {};
}

/** لو اليوم اتغيّر وإحنا فاتحين التطبيق (عدّت ساعة بداية اليوم). */
export function refreshToday() {
  const t = dayKeyAt(new Date(), state.settings.dayStart);
  if (t !== state.today) {
    state.today = t;
    emit();
  }
}
