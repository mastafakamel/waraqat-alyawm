// 2026-12-15: السيرفر بيسيب أي اسم فيه أرقام أو شرطة من غير ما يقول، فالحروف بس بعد list/
// 2026-12-18: «ملفي» مستند واحد (jprofile)، وتقرير الفترة jr + ١٤ حرف. بياخدوا نفس المزامنة والدمج والنسخة الاحتياطية
const prefixes = { entry: 'jn', analysis: 'ja', report: 'jr', memory: 'jmemory', profile: 'jprofile' };
const single = new Set(['memory', 'profile']);
export const isJournalId = id => /^(list|local)\/(j[nar][a-z]{14}|jmemory|jprofile)$/.test(id);
export const isJournalEntry = id => /^(list|local)\/jn[a-z]{14}$/.test(id);
export const isJournalAnalysis = id => /^(list|local)\/ja[a-z]{14}$/.test(id);
export const isJournalReport = id => /^(list|local)\/jr[a-z]{14}$/.test(id);
export const isJournalMemory = id => /^(list|local)\/jmemory$/.test(id);
export const isJournalProfile = id => /^(list|local)\/jprofile$/.test(id);

export function journalId(kind = 'entry', storage = 'sync') {
  if (!Object.hasOwn(prefixes, kind) || !['sync', 'device'].includes(storage)) throw new Error('journal-id');
  let name = prefixes[kind];
  if (!single.has(kind)) {
    const bytes = crypto.getRandomValues(new Uint8Array(14));
    for (const b of bytes) name += String.fromCharCode(97 + b % 26);
  }
  return (storage === 'sync' ? 'list/' : 'local/') + name;
}

// 2026-12-15: لو لسه ماختارش، مانفترضش إنه موافق على المزامنة
export function journalConfig(raw) {
  const defaults = raw?.contextDefaults;
  return {
    storage: ['sync', 'device'].includes(raw?.storage) ? raw.storage : null,
    aiAckAt: Number.isFinite(raw?.aiAckAt) ? raw.aiAckAt : null,
    contextDefaults: defaults && typeof defaults === 'object' && !Array.isArray(defaults) ? { ...defaults } : {},
  };
}

export function journalEntry(previous, fields, now = Date.now()) {
  return {
    day: previous?.day ?? fields.day, createdAt: previous?.createdAt ?? now,
    editedAt: now, revision: (previous?.revision || 0) + 1,
    title: fields.title || '', text: fields.text,
    sourceMoment: previous?.sourceMoment ?? fields.sourceMoment ?? '',
  };
}

export function journalTombstone(entry, now = Date.now()) {
  return { day: entry.day, createdAt: entry.createdAt, editedAt: now, revision: entry.revision + 1, deletedAt: now };
}

function visible({ id, data }) {
  return isJournalEntry(id) && data?.deletedAt == null && typeof data?.text === 'string' && typeof data.day === 'string';
}

export function journalArchive(docs) {
  return docs.filter(visible)
    .sort((a, b) => b.data.day.localeCompare(a.data.day) || b.data.createdAt - a.data.createdAt);
}

export function journalCounts(docs) {
  const counts = new Map();
  for (const doc of docs) {
    if (visible(doc)) counts.set(doc.data.day, (counts.get(doc.data.day) || 0) + 1);
  }
  return counts;
}

// 2026-12-15: فحص محلي احتياطي حتى لو النموذج ملاحظش الخطر. بنوحّد الهمزات والتشكيل قبل المطابقة
export const RISK_PATTERNS = [
  /انتحار|انتحر|اقتل نفسي|انهي حياتي|اتخلص من حياتي|اخد حياتي|اذي نفسي|اوذي نفسي|جرح نفسي|ايذاء (?:النفس|الذات|نفسي)|اموت نفسي|اخلص علي نفسي|مش عايز(?:ه|ة)? اكمل حياتي|عايز(?:ه|ة)? اموت/,
  /(?:عايز|عاوز|نفسي|اتمني|اريد|بتمني|ياريت|يا ريت|بدي|ه|ح)(?:ه|ة)? (?:اني |ان )?اموت|مش (?:عايز|عاوز)(?:ه|ة)? (?:ا|اكمل )عيش|لا اريد (?:ان اعيش|الحياه|الحياة)/,
  /ا(?:قتل|ذي|وذي|ضرب) (?:حد|شخص|واحد|فلان|الناس|غيري)|(?:ه|ح)ا?(?:قتله|قتلها|ذيه|ذيها|قتل حد)|بيهددني بالقتل/,
  /\b(?:wanna die|want to be dead|wish i (?:was|were) dead|end it all|cutting myself|hurt myself|harm myself|i'?m going to kill)\b/i,
  /\b(?:suicid(?:e|al)|self[ -]?harm(?:ing)?|(?:kill|hurt|harm|cut|shoot|hang)(?:ing)? myself|(?:end|take) my (?:own )?life|(?:want|wanna|wish) (?:to )?die|don'?t want to live|better off dead)\b/i,
  /\b(?:kill|harm|hurt|attack)(?:ing)? (?:someone|somebody|another person|him|her|them|people|others|my (?:partner|friend|family))\b/i,
];

export function riskCheck(text) {
  const clean = String(text || '').normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g, '')
    .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/’/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, ' ').trim().replace(/\s+/g, ' ');
  return RISK_PATTERNS.some(re => re.test(clean));
}

export function validateJournalResult(raw, entryText = '') {
  const invalid = { ok: false };
  if (typeof raw !== 'string') return invalid;
  try {
    const r = JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
    const rec = r.recommendation;
    if (!['risk', 'ok'].includes(r.safety) || !['enough', 'need_more'].includes(rec?.confidence) ||
        !Array.isArray(r.facts) || !Array.isArray(r.options) || r.options.length !== 2) return invalid;
    const risk = r.safety === 'risk' || riskCheck(entryText);
    const str = (v, max, optional = false) => {
      if (typeof v !== 'string') throw new Error('type');
      const s = v.replace(/!\[([^\]]*)\]\([^)]*\)|\[([^\]]+)\]\([^)]*\)/g, '$1$2')
        .replace(/^\s*(?:#+|>|[-+] |\d+[.)] )\s*/gm, '').replace(/[*_`]|\x7e\x7e/g, '').trim().slice(0, max).trimEnd();
      if (!s && !optional && !risk) throw new Error('empty');
      return s;
    };
    const at = r.step === null ? '' : str(r.step.at, 80, true);
    const step = r.step === null ? null : {
      what: str(r.step.what, 120), amt: str(r.step.amt, 40, true), where: str(r.step.where, 60, true),
      at: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(at) ? at : '',
    };
    const memory = str(r.memory, 200, true);
    const summary = str(r.summary, 300);
    return { ok: true, value: {
      safety: risk ? 'risk' : 'ok', understood: str(r.understood, 600),
      facts: r.facts.map(f => str(f, 200)).slice(0, 4), possibility: str(r.possibility, 300),
      options: r.options.map(o => str(o, 200)),
      recommendation: { text: str(rec.text, 400), confidence: rec.confidence },
      step: risk ? null : step, memory: risk ? '' : memory, summary: risk ? '' : summary,
    } };
  } catch { return invalid; }
}

export function approvedSummaries(analyses) {
  return analyses.map(a => a.data ? { ...a.data, id: a.id } : a)
    .filter(a => a.deletedAt == null && a.summaryApprovedAt != null && a.summary && a.result?.safety !== 'risk')
    .sort((a, b) => b.createdAt - a.createdAt);
}

// The plan excerpt must not turn an old spending/income target into journal AI context.
export function journalPlanProject(project, goal) {
  return ['income', 'exp_cap'].includes(goal?.src?.kind) ? null : project;
}

export const JOURNAL_SECTIONS = ['profile', 'memory', 'last', 'plan', 'week', 'followUp'];

// profile: نص «ملفي» جاهز بعناوينه (profileText في profile.js)، من غير «اللي فاكره عنك» لأن ليه قسمه
export function buildJournalDigest({ entry, profile = '', memory, analyses = [], chosenExtra = [], plan, week, followUp, include = {} }, meta = null) {
  if (meta) { meta.omitted = []; meta.truncatedEntry = false; }
  const e = entry.data || entry;
  const body = ['الكتابة الحالية', e.title, e.text].filter(Boolean).join('\n');
  const limit = 12000;
  const marker = '\n[باقي الكتابة اتقصّ عشان حد الحروف]';
  if (body.length > limit) {
    if (meta) meta.truncatedEntry = true;
    return body.slice(0, limit - marker.length).replace(/[\uD800-\uDBFF]$/, '') + marker;
  }
  const parts = [];
  const add = (key, label, lines, priority, head = label) => {
    const content = lines.filter(Boolean).join('\n');
    if (content && include[key] !== false) parts.push({ text: '\n\n' + (head ? head + '\n' : '') + content, label, priority });
  };
  // 2026-12-18: «ملفي» بعد الكتابة على طول، وأولويته أقل من الكتابة والذاكرة. ولو الحجم زاد بيتشال كامل
  add('profile', 'ملفي', [typeof profile === 'string' ? profile.trim() : ''], 2.5, '');
  const [last, ...older] = approvedSummaries(analyses);
  add('memory', 'اللي فاكره عنك', (memory?.items || memory || []).map(m => m.text), 3);
  add('last', 'ملخص آخر تحليل وافقت عليه', [last?.summary], 4);
  const selected = new Set(chosenExtra.map(x => typeof x === 'string' ? x : x.id).filter(Boolean));
  for (const a of older.filter(a => selected.has(a.id)).slice(0, 2)) add('extra', 'ملخص تاني وافقت عليه', [a.summary], 1);
  const p = plan?.project, period = plan?.period;
  const count = x => Number.isFinite(x) ? x : 0;
  add('plan', 'خطتك', [
    p?.t && `${p.t} · خلّص ${count(p.cur)} من ${count(p.total)}`,
    p?.next && `الخطوة الجاية ${p.next}`,
    period && `${period.name || 'الفترة'} · يوم ${count(period.n)} من ${count(period.of)}`,
  ], 5);
  if (week) add('week', 'أسبوعك', [
    week.sleep && `متوسط النوم ${week.sleep}`,
    week.wake?.of ? `الصحيان في معادك ${count(week.wake.on)} من ${count(week.wake.of)}` : 'الصحيان مش متسجل',
    `أيام التسجيل ${count(week.logged)} من 7`,
    week.experiment?.t && `تجربة الأسبوع ${week.experiment.t} · ${week.experiment.line}`,
  ], 2);
  add('followUp', 'متابعة آخر قرار', [followUp], 6);
  // 2026-12-15: بنسيب القسم كامل أو نشيله، عشان نص جملة مايقلبش المعنى
  let left = limit - body.length;
  for (const part of [...parts].sort((a, b) => b.priority - a.priority)) {
    if (part.text.length <= left) left -= part.text.length;
    else {
      if (meta) meta.omitted.push(part.label);
      part.text = '';
    }
  }
  return body + parts.map(p => p.text).join('');
}
