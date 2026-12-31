// db.js — غلاف صغير لـ IndexedDB. كل حاجة متخزنة كـ "مستند": { id, data, updatedAt, dirty }
// id زي 'day/2026-11-20' أو 'list/tasks'. و dirty = 1 معناها لسه ماترفعش للمزامنة (المرحلة ٦).

const DB_NAME = 'waraqa';
const STORE = 'docs';
let dbPromise = null;
let opened = false;
let memory = null; // لو IndexedDB مش متاح (وضع خاص قديم مثلاً) بنحفظ في الذاكرة وبنقول ده

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('no-idb'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => {
      const db = req.result;
      opened = true;
      // 2026-12-31: المتصفح ممكن يقفل القاعدة والتطبيق مفتوح. ننسى الاتصال القديم، والعملية الجاية تفتح واحد جديد
      db.onclose = () => { dbPromise = null; };
      db.onversionchange = () => { dbPromise = null; db.close(); };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    // اشتغلت قبل كده في الجلسة دي: يبقى عطل مؤقت، ومانحوّلش للذاكرة (كانت هتبان فاضية)
    if (opened) dbPromise = null;
    else memory = new Map();
    throw e;
  });
  return dbPromise;
}

function tx(mode, fn, again = true) {
  return run(mode, fn).catch((e) => {
    // الاتصال مقفول من غير ما يقول: المعاملة مابدأتش أصلاً، فإعادتها مرة واحدة آمنة
    if (!again || e?.name !== 'InvalidStateError') throw e;
    dbPromise = null;
    return tx(mode, fn, false);
  });
}

function run(mode, fn) {
  return open().then(
    (db) => new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const result = fn(t.objectStore(STORE), t);
      t.oncomplete = () => resolve(result.value);
      t.onabort = () => reject(result.error || t.error || new Error('transaction-aborted'));
    }),
  );
}

export function isMemoryOnly() {
  return memory !== null;
}

export async function getDoc(id, { checked = false } = {}) {
  try {
    return await tx('readonly', (s) => {
      const out = {};
      s.get(id).onsuccess = (e) => { out.value = e.target.result || null; };
      return out;
    });
  } catch (err) {
    if (checked && !memory) throw err;
    return memory?.get(id) || null;
  }
}

// 2026-12-15: الكتابة الخاصة محتاجة تعرف لو الحفظ فشل. شرط النسخة بيتفحص جوه نفس المعاملة عشان السحب والحفظ مايدوسوش على بعض
export async function putDoc(doc, { durable = false, accept } = {}) {
  try {
    return await tx('readwrite', (s) => {
      const out = { value: true };
      if (!accept) s.put(doc);
      else s.get(doc.id).onsuccess = e => {
        out.value = accept(e.target.result);
        if (out.value) s.put(doc);
      };
      return out;
    });
  } catch (err) {
    if (durable || (accept && !memory)) throw err;
    if (!memory || (accept && !accept(memory.get(doc.id)))) return false;
    memory.set(doc.id, doc);
    return true;
  }
}

// القراءة والدمج والكتابة في معاملة واحدة. change متزامنة عشان المعاملة تفضل مفتوحة.
export async function changeDocs(ids, change, { durable = true } = {}) {
  if (!ids.length) return [];
  try {
    await open();
  } catch (err) {
    if (durable || !memory) throw err;
    const rows = change(new Map(ids.map(id => [id, structuredClone(memory.get(id))])));
    for (const row of rows) memory.set(row.id, structuredClone(row));
    return rows;
  }
  return tx('readwrite', (s, t) => {
    const out = {};
    const current = new Map();
    let left = ids.length;
    for (const id of ids) {
      s.get(id).onsuccess = e => {
        current.set(id, e.target.result);
        if (--left) return;
        try {
          out.value = change(current);
          for (const doc of out.value) s.put(doc);
        } catch (err) {
          out.error = err;
          t.abort();
        }
      };
    }
    return out;
  });
}

/** كل المستندات اللي الـ id بتاعها بيبدأ بـ prefix (مثلاً 'day/'). */
export async function allDocs(prefix = '', { checked = false } = {}) {
  try {
    const all = await tx('readonly', (s) => {
      const out = {};
      // 2026-12-15: لما نطلب الأيام بس، مانحمّلش نصوص الكتابات الخاصة معاها
      const range = prefix && globalThis.IDBKeyRange ? IDBKeyRange.bound(prefix, prefix + '\uffff') : undefined;
      s.getAll(range).onsuccess = (e) => { out.value = e.target.result; };
      return out;
    });
    return all.filter((d) => d.id.startsWith(prefix));
  } catch (err) {
    if (checked && !memory) throw err;
    return [...(memory?.values() || [])].filter((d) => d.id.startsWith(prefix));
  }
}

/** بنطلب من المتصفح ميمسحش البيانات لوحده. */
export async function askPersist() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch { /* مش مهم لو فشل */ }
}
