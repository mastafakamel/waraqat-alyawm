import test from 'node:test';
import assert from 'node:assert/strict';
import {
  journalId, isJournalId, isJournalEntry, journalConfig, journalEntry, journalTombstone, journalArchive, journalCounts,
} from '../js/journal.js';
import { BACKUP_APP, mergeDoc, parseBackup } from '../js/logic.js';
import { getDoc, putDoc } from '../js/db.js';
import { importFile, exportFile } from '../js/backup.js';
import { journal, chooseJournalStorage, loadJournal, journalWriter, deleteJournalEntry, saveJournalEntry } from '../js/journal-store.js';

const fields = { day: '2026-12-15', sourceMoment: 'm1', text: '  اللي في بالي\nسطر تاني' };
const entry = journalEntry(null, fields, 10);
const edited = journalEntry(entry, { title: 'عنوان', text: 'جديد' }, 20);
const deleted = journalTombstone(edited, 30);
const doc = (id, data) => ({ id, data, updatedAt: data.editedAt });

test('أسماء الكتابات والتحليل والذاكرة مقبولة في put_docs', () => {
  const ids = new Set();
  for (const kind of ['entry', 'analysis', 'memory']) {
    const id = journalId(kind);
    assert.match(id, /^list\/[a-z]{1,24}$/);
    assert.ok(isJournalId(id));
    assert.ok(isJournalId(journalId(kind, 'device')));
    assert.equal(isJournalEntry(id), kind === 'entry');
  }
  for (let i = 0; i < 100; i++) ids.add(journalId());
  assert.equal(ids.size, 100);
  assert.match(journalId(), /^list\/jn[a-z]{14}$/);
  assert.match(journalId('analysis'), /^list\/ja[a-z]{14}$/);
  assert.equal(journalId('memory'), 'list/jmemory');
  assert.equal(journalId('memory', 'device'), 'local/jmemory');
  assert.ok(!isJournalId('list/journal/abc'));
  assert.ok(!isJournalId('local/journal-config'));
  assert.throws(() => journalId('entry', null));
});

test('اختيار التخزين لازم يتحدد صراحة والتفضيلات بتفضل موجودة', () => {
  assert.deepEqual(journalConfig(), { storage: null, contextDefaults: {}, aiAckAt: null });
  assert.equal(journalConfig({ storage: 'unknown' }).storage, null);
  const config = { storage: 'device', contextDefaults: { week: true }, aiAckAt: 123 };
  assert.deepEqual(journalConfig(config), config);
  assert.deepEqual(journalConfig({ storage: 'sync', contextDefaults: [], aiAckAt: 'bad' }), { storage: 'sync', contextDefaults: {}, aiAckAt: null });
});

test('التعديل بيحافظ على اليوم واللحظة وتاريخ الكتابة، والمسح مابيسيبش أي كلام', () => {
  assert.deepEqual(entry, { ...fields, title: '', revision: 1, createdAt: 10, editedAt: 10 });
  assert.deepEqual(edited, { ...entry, title: 'عنوان', text: 'جديد', revision: 2, editedAt: 20 });
  assert.deepEqual(deleted, { day: fields.day, revision: 3, createdAt: 10, editedAt: 30, deletedAt: 30 });
});

test('كتاباتي بتجمع المكانين والأحدث الأول، والعداد مش بيحسب الممسوح ولا التحليل', () => {
  const a = doc(journalId(), entry);
  const b = doc(journalId('entry', 'device'), journalEntry(null, fields, 12));
  const c = doc(journalId(), journalEntry(null, { ...fields, day: '2026-12-14' }, 14));
  const docs = [a, c, b, doc(journalId(), deleted), doc(journalId('analysis'), entry)];
  assert.deepEqual(journalArchive(docs), [b, a, c]);
  assert.equal(journalCounts(docs).get(fields.day), 2);
  assert.equal(journalCounts(docs).get(c.data.day), 1);
});

test('استيراد مستند كتابة بياخد النسخة الأحدث بالكامل من غير إحياء الممسوح', () => {
  const id = journalId();
  const a = doc(id, entry), b = doc(id, edited), c = doc(id, deleted);
  assert.deepEqual(mergeDoc(id, a, b), { data: edited, changed: true });
  assert.deepEqual(mergeDoc(id, b, a), { data: edited, changed: false });
  assert.deepEqual(mergeDoc(id, b, c), { data: deleted, changed: true });
  assert.deepEqual(mergeDoc(id, c, b), { data: deleted, changed: false });
  const docs = [c, doc(journalId('entry', 'device'), entry), doc('local/journal-config', entry)];
  assert.deepEqual(parseBackup(JSON.stringify({ app: BACKUP_APP, docs })), [c]);
});

// 2026-12-15: بنأخّر نهاية المعاملة عشان نختبر إن «اتحفظ» ماتظهرش قبلها وإن فشل الكتابة مابيضيعش النص
const disk = new Map();
let fail = false, failRead = false;
globalThis.indexedDB = {
  open() {
    const request = { result: {
      transaction() {
        const tx = { writes: [], abort() { tx.aborted = true; }, objectStore: () => ({
          get(id) {
            const r = {};
            queueMicrotask(() => r.onsuccess({ target: { result: disk.get(id) } }));
            return r;
          },
          getAll() {
            if (failRead) throw new Error('read-failed');
            const r = {};
            queueMicrotask(() => r.onsuccess({ target: { result: [...disk.values()] } }));
            return r;
          },
          put(value) { tx.writes.push(structuredClone(value)); },
        }) };
        setTimeout(() => {
          if (tx.aborted) return tx.onabort();
          if (fail && tx.writes.length) {
            tx.error = new Error('quota');
            return tx.onabort();
          }
          for (const value of tx.writes) disk.set(value.id, value);
          tx.oncomplete?.();
        }, 2);
        return tx;
      },
    } };
    queueMicrotask(() => request.onsuccess());
    return request;
  },
};

test('الحفظ في الخلفية بيحفظ آخر حرف حتى وقت الكتابة، والفشل بيقبل إعادة المحاولة', async () => {
  await chooseJournalStorage('device');
  const w = journalWriter(null, fields.day, fields.sourceMoment, () => {});
  w.input('title', 'عنوان');
  await w.flush();
  assert.equal(w.doc, null);
  w.input('text', 'أول');
  const first = w.flush();
  assert.doesNotMatch(w.status, /اتحفظ/);
  w.input('text', 'آخر حرف');
  await Promise.all([first, w.flush()]);
  assert.equal(w.status, 'اتحفظ على الجهاز');
  assert.match(w.doc.id, /^local\/jn/);
  assert.equal(w.doc.dirty, 0);
  assert.equal(w.doc.data.text, 'آخر حرف');
  assert.equal(w.doc.data.revision, 2);
  fail = true;
  w.input('text', fields.text);
  assert.equal(await w.flush(), false);
  assert.doesNotMatch(w.status, /اتحفظ/);
  assert.equal((await getDoc(w.doc.id)).data.text, 'آخر حرف');
  fail = false;
  assert.equal(await w.flush(), true);
  await chooseJournalStorage('sync');
  await loadJournal();
  assert.equal(journal.entries[0].data.text, fields.text);
  assert.equal(journal.config.storage, 'sync');
  assert.equal((await getDoc('local/journal-config')).dirty, 0);
  w.input('title', 'بعد تغيير التخزين');
  await w.flush();
  assert.match(w.doc.id, /^local\/jn/);
  assert.equal(journal.entries.length, 1);
});

test('تعديل قديم مايرجّعش كتابة اتمسحت، والرجوع الصريح بيزوّد النسخة', async () => {
  const old = await saveJournalEntry(null, fields, 'sync');
  assert.equal(old.dirty, 1);
  const w = journalWriter(old, fields.day, '', () => {});
  const tomb = await deleteJournalEntry(old);
  w.input('text', 'تعديل متأخر');
  assert.equal(await w.flush(), false);
  assert.equal(w.conflict, true);
  assert.equal((await getDoc(old.id)).data.text, undefined);
  assert.ok(!journal.entries.some(d => d.id === old.id));
  const restored = await saveJournalEntry(tomb, old.data);
  assert.equal(restored.data.revision, 3);
  assert.equal(restored.data.text, fields.text);
  assert.equal(restored.data.sourceMoment, fields.sourceMoment);
  await chooseJournalStorage('device');
  assert.equal(await w.copy(), true);
  assert.match(w.doc.id, /^local\/jn/);
  assert.equal(w.doc.data.text, 'تعديل متأخر');
});

test('بعد ما الكتابة تقف شوية بتتحفظ لوحدها من غير قفل الشاشة', async () => {
  await chooseJournalStorage('device');
  const saved = Promise.withResolvers();
  const w = journalWriter(null, fields.day, '', writer => {
    if (writer.doc) saved.resolve(writer.doc);
  });
  w.input('text', 'أ');
  w.input('text', 'أ ب');
  const d = await saved.promise;
  assert.equal(d.data.revision, 1);
  assert.equal((await getDoc(d.id)).data.text, 'أ ب');
});

test('الكتابة والأرشيف بيعزلوا النص المختلط، ولينك اللحظة المحفوظة بس فيه رقمها', async () => {
  globalThis.document = globalThis.window = { addEventListener() {} };
  const { journalEditor, journalRows, journalChoice } = await import('../js/views/journal.js');
  const { stateBody } = await import('../js/views/state.js');
  const data = { ...entry, text: 'سطر eCIR </textarea>\nتاني' };
  const d = doc(journalId(), data);
  const editor = journalEditor(journalWriter(d, fields.day));
  assert.match(editor.body, /اكتب اللي شاغل بالك، براحتك. مش لازم ترتّب الكلام./);
  assert.match(editor.body, /&lt;\/textarea&gt;/);
  assert.match(editor.head, /كتاباتي/);
  assert.match(journalRows([d]), /<bdi[^>]*>سطر eCIR &lt;\/textarea&gt;<\/bdi>/);
  assert.match(journalChoice('device').body, /القديمة هتفضل في مكانها/);
  const s = { cur: fields.day, today: fields.day, settings: {}, day: { moments: [{ id: 'm1', k: 'upset' }] } };
  const html = stateBody(s, { mo: { k: 'upset', why: [] } });
  assert.match(html, /data-act="jmoment" data-id="m1"/);
  assert.match(html, /data-act="jmoment">عايز تحكي أكتر؟/);
});

test('الموافقة والذاكرة بيفضلوا بعد الفتح، ومسح الكتابة بيمسح كل تحليلاتها في المكانين', async () => {
  const { updateJournalConfig, saveAnalysis, updateAnalysis, changeMemory, memoryItems } = await import('../js/journal-store.js');
  await updateJournalConfig({ storage: 'device', aiAckAt: 50, contextDefaults: { week: false } });
  const writing = await saveJournalEntry(null, fields);
  const result = {
    safety: 'ok', understood: 'تجربة', facts: [], possibility: 'ممكن', options: ['أ', 'ب'],
    recommendation: { text: 'اقتراح', confidence: 'enough' },
    step: { what: 'ارسم زهرة', amt: '', at: '', where: '' }, memory: 'بحب الرسم', summary: 'مثال للرسم',
  };
  const meta = { model: 'fake', promptVersion: 'j1' };
  const local = await saveAnalysis(writing, result, meta, journal.config.storage);
  assert.match(local.id, /^local\/ja/);
  assert.equal(local.data.summaryApprovedAt, null);
  assert.equal(local.data.memoryState, 'pending');
  assert.equal(local.data.acceptedAction, null);
  assert.equal(memoryItems().length, 0);
  await changeMemory({ id: 'flower', sourceAnalysisId: local.id }, result.memory);
  const acceptedAction = { kind: 'task', targetId: 'drawing', acceptedAt: 60 };
  await updateAnalysis(local, { summaryApprovedAt: 55, memoryState: 'saved', acceptedAction });
  await chooseJournalStorage('sync');
  const synced = await saveAnalysis(writing, result, meta, journal.config.storage);
  assert.match(synced.id, /^list\/ja/);
  await loadJournal();
  assert.deepEqual(journal.config, { storage: 'sync', aiAckAt: 50, contextDefaults: { week: false } });
  const approved = journal.analyses.find(d => d.id === local.id).data;
  assert.deepEqual(approved.acceptedAction, acceptedAction);
  assert.equal(approved.summaryApprovedAt, 55);
  const [item] = memoryItems();
  assert.equal(item.docId, 'local/jmemory');
  await changeMemory(item, 'رسم بالقلم');
  await assert.rejects(changeMemory({ id: 'other' }, 'ب'.repeat(1200)), /memory-full/);
  assert.equal(memoryItems()[0].text, 'رسم بالقلم');
  await changeMemory(item, '');
  assert.equal(memoryItems().length, 0);
  await changeMemory(item, item.text);
  const { deleteJournalWithUndo } = await import('../js/journal-store.js');
  fail = true;
  try {
    await assert.rejects(deleteJournalWithUndo(writing), /quota/);
    assert.equal((await getDoc(writing.id)).data.text, fields.text);
    assert.equal((await getDoc(local.id)).data.summaryApprovedAt, 55);
  } finally { fail = false; }
  const { undo } = await deleteJournalWithUndo(writing);
  await loadJournal();
  assert.equal(memoryItems()[0].text, result.memory);
  for (const a of [local, synced]) {
    const tomb = await getDoc(a.id);
    assert.deepEqual(Object.keys(tomb.data).sort(), ['createdAt', 'deletedAt', 'entryId']);
    assert.equal(tomb.dirty, Number(a === synced));
    assert.ok(!journal.analyses.some(d => d.id === a.id));
  }
  await undo();
  await loadJournal();
  const restored = await getDoc(writing.id);
  assert.equal(restored.data.text, fields.text);
  assert.equal(restored.data.revision, 3);
  for (const a of [local, synced]) {
    const analysis = journal.analyses.find(d => d.id === a.id);
    assert.deepEqual(analysis.data, { ...(a === local ? approved : synced.data), entryRevision: 3 });
    assert.equal(analysis.dirty, Number(a === synced));
  }
  await assert.rejects(undo(), /journal-conflict/);
});

test('النسخة العادية بتستبعد المحلي وبتحافظ على وقت المسح بعد الاستيراد', async () => {
  const id = journalId();
  await putDoc(doc(id, entry));
  const file = data => ({ text: async () => JSON.stringify({ app: BACKUP_APP, docs: [doc(id, data)] }) });
  await importFile(file(deleted));
  await importFile(file(edited));
  assert.deepEqual(await getDoc(id), { ...doc(id, deleted), dirty: 1 });
  let exported;
  globalThis.matchMedia = () => ({ matches: true });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    canShare: () => true, share: async ({ files }) => { exported = JSON.parse(await files[0].text()); },
  } });
  await exportFile();
  assert.ok(!exported.docs.some(d => d.id.startsWith('local/')));
  assert.deepEqual(exported.docs.find(d => d.id === id), doc(id, deleted));
});

test('استيراد النسخة يتوقف بالكامل لو المعاملة فشلت', async () => {
  const id = 'day/2026-12-01';
  fail = true;
  try {
    await assert.rejects(importFile({ text: async () => JSON.stringify({ app: BACKUP_APP,
      docs: [{ id, data: { mood: 3 } }, { id: 'list/accounts', data: { items: [] } }] }) }));
    assert.equal(await getDoc(id), null);
  } finally { fail = false; }
});

test('لو التخزين رفض المهمة تفضل معلّقة وتتكتب لما نجرب تاني', async () => {
  const { state, addTask, flush, loadLists } = await import('../js/store.js');
  await loadLists();
  fail = true;
  const id = addTask('حفظها مهم');
  try {
    assert.equal(await flush(), false);
    assert.equal(state.status, 'failed');
    assert.equal((await getDoc('list/tasks'))?.data.items.some(x => x.id === id) || false, false);
  } finally { fail = false; }
  assert.equal(await flush(), true);
  assert.ok((await getDoc('list/tasks')).data.items.some(x => x.id === id));
});

test('فشل قراءة قاعدة البيانات يوقف التصدير من غير إنشاء ملف', async () => {
  failRead = true;
  try { await assert.rejects(exportFile(), /read-failed/); }
  finally { failRead = false; }
});

test('انتظار الحفظ يشمل التعديلات اللي حصلت أثناء الكتابة', async () => {
  const { addTask, flush } = await import('../js/store.js');
  addTask('قبل');
  const saving = flush();
  await Promise.resolve();
  const id = addTask('أثناء');
  assert.equal(await saving, true);
  assert.ok((await getDoc('list/tasks')).data.items.some(x => x.id === id));
});

test('دمج مجالات الوقت يحفظ الأيام والإعدادات مع بعض حتى مع إعادة المحاولة', async () => {
  const { saveCategoryHours, state, flush, setKOn } = await import('../js/store.js');
  const before = { 10: { c: 'work' } };
  const after = { 10: { c: 'learn' } };
  const changes = ['2026-06-03', '2026-06-04'].map(key => ({ key, before, after }));
  for (const { key } of changes) await setKOn(key, 'hrs', before);
  const settings = await getDoc('list/settings');
  const cats = state.settings.timeCats.filter(x => x.id !== 'work');
  fail = true;
  try {
    assert.equal(await saveCategoryHours(changes, cats), false);
    for (const { key } of changes) assert.deepEqual((await getDoc('day/' + key)).data.hrs, before);
    assert.deepEqual(await getDoc('list/settings'), settings);
  } finally { fail = false; }
  assert.equal(await flush(), true);
  for (const { key } of changes) assert.deepEqual((await getDoc('day/' + key)).data.hrs, after);
  assert.deepEqual((await getDoc('list/settings')).data.timeCats, cats);
});
