// store.js — حالة التطبيق والحفظ. أي تعديل بيغيّر الحالة ويحدّث الشاشة على طول،
// والكتابة في IndexedDB بتحصل بعد 600ms من آخر تعديل (ومفيش زرار حفظ).

import { getDoc, putDoc, allDocs, isMemoryOnly } from './db.js';
import { dayKeyAt, uid, normalizeSettings } from './logic.js';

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
  recurring: [], // الثابت كل شهر: { id, k: inc|bill|inst|gam, n, a, day, c?, cnt?, pre?, turn?, ym, at }
  savings: [], // بحوّش لإيه: { id, n, target, by?, moves: [{ d, a }], at }
  accounts: [], // فلوسي فين: { id, n, since, def?, adj: [{ d, a, first? }], at } — الرصيد بيتحسب (logic.js: acFlows)
  settings: normalizeSettings(), // الإعدادات القابلة للتخصيص (list/settings)
  tab: 'time', // التطبيق بيفتح على «الوقت»: أهم حاجة بتتسجل
  status: 'loading', // loading | saving | saved | memory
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
const pending = new Map(); // id → البيانات (مرجع حي)
let timer = null;
let flushing = Promise.resolve();

function setStatus(s) {
  if (state.status !== s) {
    state.status = s;
    emit();
  }
}

function mark(id, data) {
  pending.set(id, data);
  setStatus('saving');
  clearTimeout(timer);
  timer = setTimeout(flush, SAVE_DELAY);
}

/** يكتب كل اللي مستني على طول. بنناديه قبل التنقل بين الأيام، ولما التطبيق يروح للخلفية. */
export function flush() {
  clearTimeout(timer);
  if (!pending.size) return flushing;
  const items = [...pending];
  pending.clear();
  flushing = flushing.then(async () => {
    for (const [id, data] of items) {
      await putDoc({ id, data: structuredClone(data), updatedAt: Date.now(), dirty: 1 });
    }
    if (!pending.size) setStatus(isMemoryOnly() ? 'memory' : 'saved');
    hooks.saved?.();
  });
  return flushing;
}

// ---------- اليوم ----------
export async function loadDay(key) {
  await flush();
  const doc = await getDoc(`day/${key}`);
  state.cur = key;
  state.day = doc?.data || {};
  if (state.status === 'loading') state.status = isMemoryOnly() ? 'memory' : 'saved';
  emit();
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
export async function setKOn(key, k, v) {
  if (key === state.cur) return setK(k, v);
  await flush();
  const doc = await getDoc(`day/${key}`);
  const data = doc?.data || {};
  applyField(data, k, v);
  mark(`day/${key}`, data);
  return flush();
}

// ---------- القوايم والإعدادات ----------
export async function loadLists() {
  const names = ['tasks', 'ideas', 'metrics', 'periods', 'goals', 'debts', 'recurring', 'savings', 'accounts'];
  const [setDoc, ...docs] = await Promise.all([getDoc('list/settings'), ...names.map((n) => getDoc(`list/${n}`))]);
  state.settings = normalizeSettings(setDoc?.data);
  names.forEach((n, i) => { state[n] = docs[i]?.data?.items || []; });
  state.today = dayKeyAt(new Date(), state.settings.dayStart);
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
export async function allDays() {
  const docs = await allDocs('day/');
  const out = docs.filter((d) => d.id !== `day/${state.cur}`).map((d) => ({ key: d.id.slice(4), data: d.data || {} }));
  out.push({ key: state.cur, data: state.day });
  return out;
}

/** بيانات يوم معيّن، حتى لو مش هو المفتوح. */
export async function getDayData(key) {
  if (key === state.cur) return state.day;
  await flush();
  const doc = await getDoc(`day/${key}`);
  return doc?.data || {};
}

/** لو اليوم اتغيّر وإحنا فاتحين التطبيق (عدّت ساعة بداية اليوم). */
export function refreshToday() {
  const t = dayKeyAt(new Date(), state.settings.dayStart);
  if (t !== state.today) {
    state.today = t;
    emit();
  }
}
