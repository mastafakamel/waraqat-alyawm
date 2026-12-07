// bidi.js — اتجاه الكلام في مكان واحد (2026-12-07).
//
// المتصفح بياخد اتجاه الجملة من أول حرف فيها، وبيقلب الأقواس والأرقام اللي جنب كلام إنجليزي جوه جملة عربي:
// «أحل أسئلة الـ quiz (25 question) قبل الضهر» كانت بتتعرض «(25 quiz» و«(question».
// القاعدة هنا:
// - الكلام اللي فيه حرف عربي = جملة عربي، والإنجليزي اللي جواها (بأقواسه وأرقامه) قطعة واحدة من الشمال لليمين.
// - الكلام اللي كله إنجليزي = من الشمال لليمين، وبيقعد على نفس حافة العربي (اليمين) عشان المسطرة.
// - الإنجليزي المقصوص بـ «…» بيبان أوله مش آخره.
// - خانات الكتابة بتقلب لوحدها: فيها حرف عربي ← يمين، كلها إنجليزي ← شمال.
//
// splitRuns و textDir دوال pure (عليها اختبارات «اتجاه» في tests/bidi.test.js)، والباقي بيلمس الصفحة.

// حروف عربي بس: الأرقام العربي (١٢٣) والفاصلة «،» مابيحددوش اتجاه
const AR = /[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFC]/;
const LAT = /[A-Za-z]/;
// قطعة لاتيني: تبدأ بحرف أو رقم (وقبلها قوس أو علامة بتفتح)، وتكمل بحروف وأرقام ومسافات وعلامات
const RUN = /[([{"'#@$]*[A-Za-z0-9][A-Za-z0-9 \-–—_.,:;!?'"&+#@%/\\=*()[\]{}~^|<>]*/g;
// آخر القطعة لازم يبقى حرف أو رقم أو قوس بيقفل: النقطة وعلامة التعجب بتوع الجملة العربي
const END_OK = /[A-Za-z0-9)\]}%'"#]/;

const count = (s, ch) => s.split(ch).length - 1;

/** 'rtl' لو فيه حرف عربي، و'ltr' لو فيه لاتيني ومفيش عربي، و'' لو مفيش ولا ده ولا ده (أرقام، إيموجي). */
export function textDir(s) {
  const t = String(s ?? '');
  if (AR.test(t)) return 'rtl';
  if (LAT.test(t)) return 'ltr';
  return '';
}

/**
 * بيقسّم كلام فيه عربي لقطع: [{ t, ltr }]. القطع اللاتيني بس (فيها حرف لاتيني) بتاخد ltr = true.
 * الكلام اللي مفيهوش عربي بيرجع قطعة واحدة كلها ltr، والمفيهوش لاتيني بيرجع قطعة واحدة عادية.
 */
export function splitRuns(s) {
  const t = String(s ?? '');
  if (!LAT.test(t)) return [{ t, ltr: false }];
  if (!AR.test(t)) return [{ t, ltr: true }];
  const out = [];
  let last = 0;
  for (const m of t.matchAll(RUN)) {
    let run = m[0];
    let start = m.index;
    // اقطع من الآخر لحد ما القطعة تخلص بحاجة تنفع آخر
    while (run && !END_OK.test(run[run.length - 1])) run = run.slice(0, -1);
    // الأقواس لازم تبقى أزواج جوه القطعة، وإلا القوس ده بتاع الجملة العربي
    while (run && '([{'.includes(run[0]) && count(run, run[0]) > count(run, { '(': ')', '[': ']', '{': '}' }[run[0]])) {
      run = run.slice(1);
      start += 1;
    }
    while (run && ')]}'.includes(run[run.length - 1]) && count(run, run[run.length - 1]) > count(run, { ')': '(', ']': '[', '}': '{' }[run[run.length - 1]])) {
      run = run.slice(0, -1);
      while (run && !END_OK.test(run[run.length - 1])) run = run.slice(0, -1);
    }
    if (!run || !LAT.test(run)) continue;
    if (start > last) out.push({ t: t.slice(last, start), ltr: false });
    out.push({ t: run, ltr: true });
    last = start + run.length;
  }
  if (last < t.length) out.push({ t: t.slice(last), ltr: false });
  return out.length ? out : [{ t, ltr: false }];
}

// ---------- الصفحة ----------
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION', 'TITLE', 'INPUT', 'SELECT', 'NOSCRIPT']);
const done = new WeakSet();

function skipNode(n) {
  const p = n.parentElement;
  if (!p || SKIP.has(p.tagName)) return true;
  if (p.closest('.ltr, [data-nobidi], svg')) return true;
  return false;
}

function ltrSpan(text) {
  const sp = document.createElement('span');
  sp.className = 'ltr';
  sp.dir = 'ltr';
  sp.textContent = text;
  return sp;
}

function fixText(n) {
  if (done.has(n) || skipNode(n)) return;
  done.add(n);
  const v = n.nodeValue;
  if (!v || !LAT.test(v)) return;
  const p = n.parentElement;
  const runs = splitRuns(v);
  if (runs.length === 1 && runs[0].ltr) {
    // كله إنجليزي. لو الأب بيقص بـ «…» وده كل اللي فيه، الأب نفسه يبقى ltr فالقص يبقى من الآخر
    const solo = p.childNodes.length === 1 && p.tagName !== 'BDI';
    const cs = solo ? getComputedStyle(p) : null;
    if (cs && (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none'))) {
      p.dir = 'ltr';
      p.classList.add('ltr-cut');
      return;
    }
    if (p.tagName === 'BDI') {
      p.dir = 'ltr';
      return;
    }
    const lead = v.match(/^\s*/)[0];
    const tail = v.match(/\s*$/)[0];
    const frag = document.createDocumentFragment();
    if (lead) frag.append(lead);
    frag.append(ltrSpan(v.slice(lead.length, v.length - tail.length)));
    if (tail) frag.append(tail);
    n.replaceWith(frag);
    return;
  }
  if (runs.length === 1) return;
  if (p.tagName === 'BDI') p.dir = 'rtl';
  const frag = document.createDocumentFragment();
  for (const r of runs) frag.append(r.ltr ? ltrSpan(r.t) : document.createTextNode(r.t));
  for (const c of frag.childNodes) if (c.nodeType === 3) done.add(c);
  n.replaceWith(frag);
}

function fixBdi(el) {
  if (el.hasAttribute('dir')) return;
  el.dir = textDir(el.textContent) || 'rtl';
}

function walk(root) {
  if (root.nodeType === 3) return fixText(root);
  if (root.nodeType !== 1) return;
  if (root.tagName === 'BDI') fixBdi(root);
  for (const b of root.querySelectorAll?.('bdi:not([dir])') || []) fixBdi(b);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  for (let t = w.nextNode(); t; t = w.nextNode()) if (/[A-Za-z]/.test(t.nodeValue)) list.push(t);
  for (const t of list) fixText(t);
}

/** خانات الكتابة: الاتجاه بيمشي مع الكلام اللي جواها (نفس قاعدة العرض). */
const FIELD = 'textarea, input:not([type]), input[type="text"], input[type="search"]';
function fixField(el) {
  const d = textDir(el.value);
  el.dir = d || 'rtl';
}

export function initBidi(root = document.body) {
  walk(root);
  for (const f of root.querySelectorAll(FIELD)) fixField(f);
  document.addEventListener('input', (e) => {
    if (e.target.matches?.(FIELD)) fixField(e.target);
  }, true);
  const mo = new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === 'characterData') {
        done.delete(r.target);
        fixText(r.target);
        continue;
      }
      for (const n of r.addedNodes) {
        walk(n);
        if (n.nodeType === 1) {
          if (n.matches(FIELD)) fixField(n);
          for (const f of n.querySelectorAll(FIELD)) fixField(f);
        }
      }
    }
  });
  mo.observe(root, { childList: true, subtree: true, characterData: true });
  return mo;
}
