// كل تحديث مشروط بنسخة الخادم. الكتابة الأولى لا تستبدل أي صف موجود.
import { reconcileDoc } from './store.js';
import { isJournalId } from './journal.js';
import { normalizeSpending, validFinancialData } from './logic.js';

const canonical = data => JSON.stringify(data, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
export const sameData = (a, b) => canonical(a) === canonical(b);
const fields = 'id,data,updated_at,synced_at';
const select = '/rest/v1/docs?select=' + fields;
const version = r => typeof r?.synced_at === 'string' && Number.isFinite(Date.parse(r.synced_at))
  && Number.isSafeInteger(+r.updated_at) && r.data && typeof r.data === 'object';

export function checkSyncData(id, data) {
  if (!validFinancialData(id, data)) throw new Error(`راجع البيانات المالية في ${id}. المزامنة اتوقفت لحماية الرصيد`);
}

function mergeForUpload(doc, remote) {
  if (doc.syncedAt === remote.synced_at) return normalizeSpending(doc.id, doc.data);
  // النصوص والتحليلات وحدة واحدة، وما ندمجش علامة المسح مع محتوى قديم.
  if (isJournalId(doc.id) || doc.base === undefined) return null;
  try {
    return reconcileDoc(doc.id, doc.base ?? {}, doc.data, remote.data);
  } catch (e) {
    if (e.message !== 'edit-conflict') throw e;
    return null;
  }
}

async function update(api, doc, remote) {
  if (!version(remote)) throw new Error('رد الخادم ناقص');
  checkSyncData(doc.id, remote.data);
  if (sameData(doc.data, remote.data)) return remote;
  const data = mergeForUpload(doc, remote);
  if (!data) return null;
  if (sameData(data, remote.data)) return remote;
  const updated_at = Math.max(doc.updatedAt, +remote.updated_at + 1);
  const rows = await api(`${select}&id=eq.${encodeURIComponent(doc.id)}&synced_at=eq.${encodeURIComponent(remote.synced_at)}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: { data, updated_at, synced_at: 'now' },
  });
  const r = rows?.[0];
  if (!Array.isArray(rows) || rows.length !== 1 || !version(r) || r.id !== doc.id ||
      +r.updated_at !== updated_at || r.synced_at === remote.synced_at || !sameData(r.data, data)) {
    throw new Error('نسخة الخادم اتغيّرت أثناء الرفع. تعديلاتك محفوظة، جرّب المزامنة تاني');
  }
  return r;
}

export async function uploadDocs(api, docs, accepted, conflict) {
  for (const d of docs) checkSyncData(d.id, d.data);
  for (let i = 0; i < docs.length; i += 150) {
    const batch = docs.slice(i, i + 150);
    const ids = batch.map(d => encodeURIComponent(d.id)).join(',');
    const rows = await api(`${select}&id=in.(${ids})&limit=150`);
    if (!Array.isArray(rows)) throw new Error('تعذر قراءة نسخ المستندات');
    const byId = new Map(rows.map(r => [r.id, r]));
    const fresh = batch.filter(d => !byId.has(d.id));
    if (fresh.length) {
      const inserted = await api(select, {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: fresh.map(d => ({ id: d.id, data: normalizeSpending(d.id, d.data), updated_at: d.updatedAt })),
      });
      if (!Array.isArray(inserted)) throw new Error('تعذّر تأكيد إضافة المستندات');
      const added = new Map(inserted.map(r => [r.id, r]));
      for (const d of fresh) {
        const r = added.get(d.id);
        if (!version(r) || +r.updated_at !== d.updatedAt || !sameData(r.data, normalizeSpending(d.id, d.data))) {
          throw new Error('تعذّر تأكيد إضافة مستند. تعديلاتك محفوظة، جرّب المزامنة تاني');
        }
        await accepted(d, r);
      }
    }
    for (const d of batch) {
      if (!byId.has(d.id)) continue;
      const remote = byId.get(d.id);
      const saved = await update(api, d, remote);
      if (saved) await accepted(d, saved);
      else conflict(d, remote);
    }
  }
}
