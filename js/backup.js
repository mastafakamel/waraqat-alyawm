// backup.js — تصدير واستيراد JSON. الدمج حسب نوع المستند (mergeDoc في logic.js).
// الملف فيه الأيام والقوايم بس (day/ و list/)، ومفيهوش أي حاجة من local/ زي جلسة المزامنة.

import { allDocs, changeDocs, isMemoryOnly } from './db.js';
import { BACKUP_APP, mergeDoc, parseBackup, keyOf } from './logic.js';
import { isJournalId } from './journal.js';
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

function checkJournal({ id, data }) {
  if (!isJournalId(id)) return;
  let valid;
  if (id === 'list/jmemory') {
    valid = Array.isArray(data.items) && data.items.every(x => x && typeof x.text === 'string' && x.id);
  } else if (id.startsWith('list/jn')) {
    valid = typeof data.day === 'string' && (data.deletedAt || typeof data.text === 'string');
  } else {
    const r = data.result;
    valid = typeof data.entryId === 'string' && (data.deletedAt || (r && Array.isArray(r.facts) &&
      Array.isArray(r.options) && r.recommendation && ['risk', 'ok'].includes(r.safety)));
  }
  if (!valid) throw new Error(`بيانات غير سليمة في ${id}. مفيش حاجة اتغيرت`);
}

/** مفيش مستند بيتكتب قبل فحص الملف كله، وأي فشل بيلغي كل الكتابات. */
export async function importFile(file) {
  const stats = {};
  const docs = parseBackup(await file.text(), stats);
  docs.forEach(checkJournal);
  if (!await flush()) throw new Error('احفظ التعديلات المعلقة الأول');
  const saved = await changeDocs(docs.map(d => d.id), current => {
    const rows = [];
    for (const inc of docs) {
      const local = current.get(inc.id);
      const r = mergeDoc(inc.id, local, inc);
      if (!r?.changed) continue;
      // الكتابات لازم تفضل بوقتها الأصلي عشان نسخة أقدم ماتغلبش علامة المسح.
      const updatedAt = isJournalId(inc.id) ? inc.updatedAt : Math.max(Date.now(), (local?.updatedAt || 0) + 1);
      const origin = isJournalId(inc.id) ? (local?.syncedAt ? { syncedAt: local.syncedAt } : {}) : syncOrigin(local);
      rows.push({ id: inc.id, data: r.data, ...origin, updatedAt, dirty: 1 });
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
