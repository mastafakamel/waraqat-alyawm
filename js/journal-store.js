import { allDocs, putDoc } from './db.js';
import { hooks } from './store.js';
import {
  isJournalEntry, isJournalId, journalArchive, journalConfig, journalCounts, journalEntry, journalId, journalTombstone,
} from './journal.js';

const CONFIG = 'local/journal-config';
export const journal = { config: journalConfig(), entries: [], counts: new Map(), ready: false, analyses: [], memories: [] };
let generation = 0;

function updateEntries(docs) {
  journal.entries = journalArchive(docs);
  journal.counts = journalCounts(journal.entries);
}

export async function loadJournal() {
  const version = ++generation;
  const [synced, local] = await Promise.all([
    allDocs('list/j', { checked: true }), allDocs('local/j', { checked: true }),
  ]);
  if (generation !== version) return;
  journal.config = journalConfig(local.find(d => d.id === CONFIG)?.data);
  const docs = [...synced, ...local].filter(d => isJournalId(d.id) && d.data);
  updateEntries(docs);
  journal.memories = docs.filter(d => d.id.endsWith('/jmemory'));
  journal.analyses = docs.filter(d => d.id.includes('/ja') && !d.data.deletedAt).sort(newest);
  // 2026-12-15: ممكن علامة المسح تيجي من جهاز تاني قبل ما يوصل التحليل
  const removed = new Set(docs.filter(d => isJournalEntry(d.id) && d.data.deletedAt).map(d => d.id));
  for (const id of removed) await deleteJournalAnalysis(id);
  journal.ready = true;
}

export function chooseJournalStorage(storage) {
  return updateJournalConfig({ storage });
}

export async function updateJournalConfig(patch) {
  const data = journalConfig({ ...journal.config, ...patch });
  if (!data.storage) throw new Error('journal-storage');
  await putDoc({ id: CONFIG, data, updatedAt: Date.now(), dirty: 0 }, { durable: true });
  journal.config = data;
}

const newest = (a, b) => b.data.createdAt - a.data.createdAt;
async function commit(id, before, data) {
  if (!isJournalId(id)) throw new Error('journal-id');
  const dirty = id.startsWith('list/') ? 1 : 0;
  const updatedAt = Math.max(data.editedAt ?? data.deletedAt ?? Date.now(), (before?.updatedAt || 0) + 1);
  const doc = { id, data, updatedAt, dirty };
  const saved = await putDoc(doc, {
    durable: true,
    accept: current => before ? current?.updatedAt === before.updatedAt : !current,
  });
  if (!saved) throw new Error('journal-conflict');
  if (isJournalEntry(id)) updateEntries([...journal.entries.filter(d => d.id !== id), doc]);
  else if (id.endsWith('/jmemory')) journal.memories = [...journal.memories.filter(d => d.id !== id), doc];
  else journal.analyses = [...journal.analyses.filter(d => d.id !== id), ...(data.deletedAt ? [] : [doc])].sort(newest);
  if (dirty) hooks.saved?.();
  return doc;
}

// 2026-12-15: التعديل بيرجع لنفس المستند حتى لو مكان الكتابات الجديدة اتغيّر
export function saveJournalEntry(before, fields, storage = journal.config.storage) {
  if (!before && !fields.text.trim()) return null;
  const now = Math.max(Date.now(), (before?.updatedAt || 0) + 1);
  return commit(before?.id || journalId('entry', storage), before, journalEntry(before?.data, fields, now));
}

async function deleteJournalAnalysis(entryId) {
  for (const a of journal.analyses.filter(d => d.data.entryId === entryId)) {
    await commit(a.id, a, { entryId, createdAt: a.data.createdAt, deletedAt: Math.max(Date.now(), a.updatedAt + 1) });
  }
}

export async function saveAnalysis(entry, result, { model, promptVersion }, storage = journal.config.storage) {
  if (!journal.entries.some(d => d.id === entry.id)) throw new Error('journal-deleted');
  const doc = await commit(journalId('analysis', storage), null, {
    entryId: entry.id, entryRevision: entry.data.revision, model, promptVersion, createdAt: Date.now(),
    result, summary: result.summary, summaryApprovedAt: null,
    memoryState: result.memory ? 'pending' : 'none', acceptedAction: null,
  });
  if (!journal.entries.some(d => d.id === entry.id)) await deleteJournalAnalysis(entry.id);
  return doc;
}

export function updateAnalysis(doc, patch) {
  return commit(doc.id, doc, { ...doc.data, ...patch });
}

export function memoryItems() {
  return journal.memories.flatMap(d => d.data.items.map(item => ({ ...item, docId: d.id })));
}

export async function changeMemory(item, text) {
  const docId = item.docId || journalId('memory', journal.config.storage);
  const before = journal.memories.find(d => d.id === docId);
  const items = (before?.data.items || []).filter(x => x.id !== item.id);
  const clean = text?.trim();
  if (clean) {
    const used = memoryItems().reduce((sum, m) => sum + (m.id === item.id ? 0 : m.text.length), 0);
    if (used + clean.length > 1200) throw new Error('memory-full');
    items.push({ id: item.id, text: clean, sourceAnalysisId: item.sourceAnalysisId, approvedAt: Date.now() });
  }
  return commit(docId, before, { items, updatedAt: Math.max(Date.now(), (before?.updatedAt || 0) + 1) });
}

export async function deleteJournalEntry(doc) {
  const now = Math.max(Date.now(), doc.updatedAt + 1);
  const deleted = await commit(doc.id, doc, journalTombstone(doc.data, now));
  await deleteJournalAnalysis(doc.id);
  return deleted;
}

// 2026-12-15: كل حفظ بيستنى اللي قبله عشان دوسة الرجوع وقت الحفظ ماتعملش نسختين أو تضيّع آخر حرف
export function journalWriter(doc, day, sourceMoment, notify = () => {}) {
  const storage = doc ? (doc.id.startsWith('local/') ? 'device' : 'sync') : journal.config.storage;
  const fields = { day: doc?.data.day || day, sourceMoment: doc?.data.sourceMoment || sourceMoment, title: doc?.data.title || '', text: doc?.data.text || '' };
  let timer;
  let pending;
  let changed = false;
  const writer = {
    doc, fields, storage, status: '', conflict: false, failed: false,
    get busy() { return changed || !!pending; },
    input(key, value) {
      fields[key] = value;
      changed = true;
      clearTimeout(timer);
      if (writer.conflict) return;
      writer.failed = false;
      writer.status = 'بيتحفظ…';
      notify(writer);
      timer = setTimeout(writer.flush, 600);
    },
    async flush() {
      clearTimeout(timer);
      if (writer.conflict) return false;
      if (pending) return pending;
      if (!changed) return true;
      pending = save().finally(() => { pending = null; });
      return pending;
    },
    copy() {
      if (!writer.conflict) return;
      writer.doc = null;
      writer.storage = journal.config.storage;
      writer.conflict = false;
      return writer.flush();
    },
  };
  async function save() {
    while (changed) {
      changed = false;
      try {
        writer.doc = await saveJournalEntry(writer.doc, { ...fields }, writer.storage);
        writer.failed = false;
        writer.status = writer.doc ? 'اتحفظ على الجهاز' : fields.title.trim() ? 'اكتب تحت العنوان عشان يتحفظ' : '';
      } catch (error) {
        changed = true;
        writer.failed = true;
        writer.conflict = error.message === 'journal-conflict';
        writer.status = writer.conflict ? 'الكتابة اتغيّرت على جهاز تاني. احفظ كلامك كنسخة جديدة.' : 'الحفظ ماكملش. انسخ كلامك قبل ما تقفل التطبيق.';
        notify(writer);
        return false;
      }
    }
    notify(writer);
    return true;
  }
  return writer;
}
