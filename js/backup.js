// backup.js — تصدير واستيراد JSON. الدمج حسب نوع المستند (mergeDoc في logic.js).
// الملف فيه الأيام والقوايم بس (day/ و list/)، ومفيهوش أي حاجة من local/ زي جلسة المزامنة.

import { allDocs, changeDocs, isMemoryOnly } from './db.js';
import { BACKUP_APP, validFinancialData, normalizeSpending, knownTransfer, acBalance, mergeDoc, parseBackup, keyOf } from './logic.js';
import { isJournalId, isJournalProfile, isJournalReport } from './journal.js';
import { state, flush, pendingDocs, loadLists, loadDay, hooks, syncOrigin } from './store.js';

const isData = (id) => /^(day|list)\//.test(id);

/** بيعمل الملف. على الموبايل بيفتح قايمة المشاركة (Drive، واتساب لنفسك…)، وعلى اللابتوب بينزّله. */
export async function exportFile() {
  const recovery = !await flush() || isMemoryOnly();
  const rows = new Map((await allDocs('', { checked: true })).filter(d => isData(d.id)).map(d => [d.id, d]));
  if (recovery) {
    for (const [id, item] of pendingDocs()) {
      let data = item.data;
      if (item.patch) {
        data = { ...rows.get(id)?.data, ...data };
        for (const k of Object.keys(data)) if (data[k] === '' || data[k] == null || (Array.isArray(data[k]) && !data[k].length)) delete data[k];
      }
      rows.set(id, { id, data, updatedAt: Date.now() });
    }
  }
  if (recovery && !rows.size) throw new Error('storage-unavailable');
  const docs = [...rows.values()].map(({ id, data, updatedAt }) => ({ id, data, updatedAt }));
  const body = JSON.stringify({ app: BACKUP_APP, v: 1, exportedAt: new Date().toISOString(), docs });
  const name = `waraqat-alyawm-${recovery ? 'recovery-' : ''}${keyOf(new Date())}.json`;
  const file = new File([body], name, { type: 'application/json' });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'ورقة اليوم: نسخة احتياطية' });
      return { count: docs.length, how: 'share' };
    } catch (e) {
      if (e.name === 'AbortError') return { count: 0, how: 'cancel' };
      // لو المشاركة فشلت لأي سبب تاني، ننزّله عادي
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { count: docs.length, how: 'download' };
}

const record = v => !!v && typeof v === 'object' && !Array.isArray(v);
// يوم حقيقي بس: «2026-02-30» بيترفض لأنه بيرجع تاريخ تاني
const isDay = v => {
  const t = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(v + 'T00:00:00Z') : NaN;
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v;
};

function checkJournal({ id, data }) {
  if (!isJournalId(id)) return;
  let valid;
  if (id === 'list/jmemory') {
    valid = Array.isArray(data.items) && data.items.every(x => x && typeof x.text === 'string' && x.id);
  } else if (isJournalProfile(id)) {
    valid = record(data.sections) && Object.values(data.sections).every(v => typeof v === 'string');
  } else if (isJournalReport(id)) {
    // علامة مسح التقرير بتفضل فيها الفترة، عشان كده from وto مطلوبين في الحالتين
    valid = isDay(data.from) && isDay(data.to) && data.from <= data.to && (!!data.deletedAt || record(data.parts));
  } else if (id.startsWith('list/jn')) {
    valid = typeof data.day === 'string' && (data.deletedAt || typeof data.text === 'string');
  } else {
    const r = data.result;
    valid = typeof data.entryId === 'string' && (data.deletedAt || (r && Array.isArray(r.facts) &&
      Array.isArray(r.options) && r.recommendation && ['risk', 'ok'].includes(r.safety)));
  }
  if (!valid) throw new Error(`بيانات غير سليمة في ${id}. مفيش حاجة اتغيرت`);
}

function balancesOf(docs) {
  const accounts = docs.get('list/accounts')?.data.items || [];
  const debts = docs.get('list/debts')?.data.items || [];
  const days = [...docs.values()].filter(d => d.id.startsWith('day/')).map(d => ({ key: d.id.slice(4), data: d.data }));
  return new Map(accounts.map(a => [String(a.id), { name: a.n || 'حساب', amount: acBalance(a, { accounts, debts, days }) }]));
}

function balanceChanges(current, rows) {
  const next = new Map(current);
  for (const row of rows) next.set(row.id, row);
  const before = balancesOf(current);
  const changes = [];
  for (const [id, { name, amount }] of balancesOf(next)) {
    const previous = before.get(id)?.amount ?? 0;
    if (amount !== previous) changes.push({ name, before: previous, after: amount });
  }
  return changes;
}

function planImport(docs, current) {
  const rows = [];
  const financial = [];
  let older = 0;
  for (const inc of docs) {
    const local = current.get(inc.id);
    const r = mergeDoc(inc.id, local, inc);
    if (!r?.changed) continue;
    const data = normalizeSpending(inc.id, r.data);
    if (!validFinancialData(inc.id, data)) {
      throw new Error(`دمج ${inc.id} هيعمل تعارض في الحسابات. مفيش حاجة اتغيرت`);
    }
    const money = ['list/accounts', 'list/debts', 'list/savings', 'list/recurring'].includes(inc.id) ||
      (inc.id.startsWith('day/') && ['exp', 'inc', 'income', 'mv', 'tr'].some(k =>
        JSON.stringify(data[k]) !== JSON.stringify(local?.data?.[k])));
    if (money) {
      financial.push(inc.id);
      if (local && (inc.updatedAt || 0) <= (local.updatedAt || 0)) older++;
    }
    // الكتابات لازم تفضل بوقتها الأصلي عشان نسخة أقدم ماتغلبش علامة المسح.
    const updatedAt = isJournalId(inc.id) ? inc.updatedAt : Math.max(Date.now(), (local?.updatedAt || 0) + 1);
    const origin = isJournalId(inc.id) ? (local?.syncedAt ? { syncedAt: local.syncedAt } : {}) : syncOrigin(local);
    rows.push({ id: inc.id, data, ...origin, updatedAt, dirty: 1 });
  }
  const accounts = (rows.find(d => d.id === 'list/accounts') || current.get('list/accounts'))?.data.items || [];
  for (const { id, data } of rows) {
    if (id.startsWith('day/') && data.tr?.some(t => !knownTransfer(accounts, t.f, t.t, id.slice(4)))) {
      throw new Error(`تحويل في ${id} قبل فتح الحساب أو لحساب مفقود. مفيش حاجة اتغيرت`);
    }
  }
  return { rows, financial, older };
}

/** المراجعة خارج المعاملة. لو أي مستند اتغيّر بعدها، نوقف الاستيراد كله. */
export async function importFile(file, review) {
  const stats = {};
  const docs = parseBackup(await file.text(), stats);
  docs.forEach(checkJournal);
  if (!await flush()) throw new Error('احفظ التعديلات المعلقة الأول');
  const ids = new Set(docs.map(d => d.id));
  const money = docs.some(d => ['list/accounts', 'list/debts'].includes(d.id) || d.id.startsWith('day/'));
  if (money) {
    ids.add('list/accounts');
    ids.add('list/debts');
  }
  const snapshot = new Map();
  for (const prefix of ['day/', 'list/']) {
    const history = money && prefix === 'day/';
    if (!history && ![...ids].some(id => id.startsWith(prefix))) continue;
    for (const doc of await allDocs(prefix, { checked: true })) {
      if (history || ids.has(doc.id)) snapshot.set(doc.id, doc);
    }
  }
  const { rows, financial, older } = planImport(docs, snapshot);
  if (review && rows.length) {
    const added = rows.filter(d => !snapshot.has(d.id)).length;
    const balances = money && financial.length ? balanceChanges(snapshot, rows) : [];
    if (!await review({ count: rows.length, added, balances, financial, older, skipped: stats.skipped })) return { cancelled: true };
    if (!await flush()) throw new Error('احفظ التعديلات المعلقة الأول');
  }
  const saved = await changeDocs([...ids], current => {
    for (const id of ids) {
      if (JSON.stringify(current.get(id)) !== JSON.stringify(snapshot.get(id))) {
        throw new Error('البيانات اتغيّرت بعد المعاينة. راجع الملف تاني، مفيش حاجة اتستوردت');
      }
    }
    return rows;
  });
  if (saved.some(d => isJournalId(d.id))) await hooks.journalChanged?.();
  await loadLists();
  await loadDay(state.cur);
  if (saved.length) hooks.saved?.();
  const days = saved.filter(d => d.id.startsWith('day/')).length;
  return { days, lists: saved.length - days, total: docs.length + stats.skipped, skipped: stats.skipped };
}
