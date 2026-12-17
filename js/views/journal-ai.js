import { esc, ic, P } from '../ui.js';
import { fmtNum, fmtRemTime } from '../logic.js';
import { JOURNAL_SECTIONS, approvedSummaries, riskCheck } from '../journal.js';
import { storageLabel } from './journal.js';

const bdi = s => `<bdi>${esc(s)}</bdi>`;
const button = (v, label, id = '', cls = 'g-act') => `<button type="button" class="${cls}" data-act="jai" data-v="${v}" data-id="${esc(id)}">${label}</button>`;
const group = html => `<div class="ja-actions">${html}</div>`;
const edit = (text, action, id) => `<details><summary>عدّلها</summary><textarea aria-label="عدّل الذاكرة" class="fld" rows="3" maxlength="1200">${esc(text)}</textarea>
  ${button(action, 'احفظ', id)}</details>`;
const labels = { memory: 'اللي فاكره عنك', last: 'آخر ملخص وافقت عليه', plan: 'خطتك', week: 'أسبوعك', followUp: 'متابعة آخر قرار' };

export const safetyCard = `<section class="panel ja-card" role="status"><b>سلامتك أهم حاجة دلوقتي</b>
  <p>كلّم حد بتثق فيه دلوقتي وخليه يفضل معاك، واطلب مساعدة متخصصة. لو فيه خطر فوري عليك أو على حد تاني، اتصل بالإسعاف ١٢٣ في مصر.</p></section>`;

export function previewLine(include) {
  const omitted = JOURNAL_SECTIONS.filter(k => include[k] === false).map(k => labels[k]);
  return omitted.length ? `هيتبعت كلامك مع اللي اخترته. استبعدت ${omitted.join('، ')}.` : 'هيتبعت كلامك، وآخر تحليل وافقت عليه، واللي فاكره عنك، وملخص خطتك وأسبوعك.';
}

export function journalOmissionLine(meta = {}) {
  if (meta.truncatedEntry) return 'الكتابة الحالية اتقصّ منها جزء بسبب حد الحروف.';
  return meta.omitted?.length ? `اتشال بسبب حد الحروف: ${meta.omitted.join('، ')}.` : '';
}

function preview(ai) {
  const { include, analyses, chosenExtra } = ai.context;
  const checks = JOURNAL_SECTIONS.map(key => `<label><input type="checkbox" data-jsection="${key}" ${include[key] === false ? '' : 'checked'}>${labels[key]}</label>`).join('');
  const extras = approvedSummaries(analyses).slice(1).map(a => `<label><input type="checkbox" data-jextra="${esc(a.id)}"
    ${chosenExtra.includes(a.id) ? 'checked' : chosenExtra.length >= 2 ? 'disabled' : ''}>${bdi(a.summary)}</label>`).join('');
  return `<section class="panel ja-card">
    <p data-jline>${previewLine(include)}</p>
    <p class="note" data-jomitted>${esc(journalOmissionLine(ai.digestMeta))}</p>
    <small>متابعة آخر قرار لو موجودة ومختارها. التحليل الجديد · ${storageLabel(ai.storage)}</small>
    <details data-joptions><summary>غيّر</summary>
      ${checks}${extras ? `<b>ملخصات زيادة، اختار اتنين بالكتير</b>${extras}` : ''}
      <small>النص المعروض هنا وحده هو اللي هيتبعت. بيانات الفلوس مستبعدة من ملخص المشروع تلقائيًا، وراجع كلامك وملخصاتك لو فيها أرقام خاصة.</small>
      <b>ده اللي هيتبعت بالظبط</b><pre dir="auto" data-nobidi data-jdigest>${esc(ai.digest)}</pre>
    </details>
    ${group(button('send', 'ابعت') + button('cancel', 'لأ'))}</section>`;
}

export function analysisCard(doc, revision, ui = {}) {
  const { id, data: a } = doc;
  const r = a.result;
  if (r.safety === 'risk') return (revision > a.entryRevision ? '<small>الكتابة اتعدّلت بعد التحليل</small>' : '') + safetyCard;
  const list = items => `<ul>${items.map(t => `<li>${bdi(t)}</li>`).join('')}</ul>`;
  const step = r.step;
  const actions = [
    ['tomorrow', 'خلّيها أولوية بكرة'], ['task', 'حوّلها لمهمة'], ['experiment', 'جرّبها الأسبوع الجاي'],
    ['step', 'ضيفها لمشروع'], ['idea', 'احفظها فكرة'],
  ];
  const chosen = a.acceptedAction?.kind;
  return `<section class="panel ja-card">
    ${revision > a.entryRevision ? '<small>الكتابة اتعدّلت بعد التحليل</small>' : ''}
    <b>اللي فهمته منك</b><p>${bdi(r.understood)}</p>
    <b>اللي أعرفه من كلامك وبياناتك</b>${r.facts.length ? list(r.facts) : '<p>مفيش معلومات كفاية</p>'}
    <b>احتمال يستاهل تفكر فيه</b><p>${bdi(r.possibility)}</p>
    <b>قدامك اختيارين</b>${list(r.options)}
    <b>${r.recommendation.confidence === 'need_more' ? 'محتاج أعرف أكتر' : 'اللي أرجّحه وليه'}</b><p>${bdi(r.recommendation.text)}</p>
    <b>خطوة ممكن تعملها</b>
    ${step ? `<p>${[step.what, step.amt, fmtRemTime(step.at), step.where].filter(Boolean).map(bdi).join(' · ')}</p>
      ${chosen ? '<small>اخترت الخطوة دي قبل كده</small>' :
        group(actions.map(([key, label]) => button(key, label, id)).join(''))}` : '<p>مفيش خطوة مقترحة دلوقتي</p>'}
    ${ui.projectsFor === id ? `<b>اختار مشروع</b>${group(ui.projects.map(p => button('project', bdi(p.t), p.id)).join('') || 'لسه مفيش مشروع شغّال')}` : ''}
    ${ui.replace?.id === id ? `<p>تبدّل تجربة الأسبوع الجاي «${bdi(ui.replace.old)}»؟</p>${group(button('replace', 'بدّلها', id) + button('cancel', 'لأ'))}` : ''}
    <b>استخدم الملخص ده المرة الجاية؟</b><p>${bdi(a.summary)}</p>
    ${group(button('yes', a.summaryApprovedAt ? 'أيوه ✓' : 'أيوه', id) + button('no', 'لأ', id))}
    ${a.memoryState === 'pending' && r.memory ? `<b>تحب أفتكر إن ${bdi(r.memory)}؟</b>
      ${group(button('remember', 'افتكرها', id) + button('decline', 'لأ', id))}
      ${edit(r.memory, 'edited', id)}` : ''}
  </section>`;
}

export function analysisPanel(w, docs) {
  const ai = w.ai || {};
  const quota = Number.isFinite(ai.left) ? `<small>فاضل ${ai.left ? fmtNum(ai.left) : 'صفر'} تحليلات النهارده</small>` : '';
  if (ai.risk || (docs.length && riskCheck([w.fields.title, w.fields.text].join(' '))) ||
      (docs[0]?.data.result.safety === 'risk' && w.doc.data.revision === docs[0].data.entryRevision)) return safetyCard + quota;
  // The invalid response still consumes quota; keep previous analyses and a retry action visible.
  if (ai.invalid) return `<p role="alert">${esc(ai.error)}</p>${quota}${group(button('start', 'جرّب تحليل جديد'))}${docs.map(d => analysisCard(d, w.doc?.data.revision, ai)).join('')}`;
  if (ai.busy) return '<p role="status">براجع كلامك…</p>';
  if (ai.ack) return `<section class="panel ja-card"><p>التحليل محتاج يبعت الكلام لـ Groq عن طريق Supabase. راجع اللي هيتبعت، وشيل أي تفاصيل مش عايز تشاركها.</p>
    ${group(button('ack', 'كمّل') + button('cancel', 'لأ'))}</section>`;
  if (ai.context) return preview(ai);
  const [latest, ...older] = docs;
  const rev = w.doc?.data.revision;
  return `${ai.error ? `<p role="alert">${esc(ai.error)}</p>` : ''}${quota}
    ${w.fields.text.trim() ? group(button('start', 'خلّيني أفهم اللي كتبته') + button('entryidea', 'احفظها فكرة', '', 'life-link')) : ''}
    ${w.storage === 'device' ? '<small>لو حفظت كتابة أو خطوة في مكان تاني زي الأفكار، النسخة دي بتدخل المزامنة والنسخة الاحتياطية.</small>' : ''}
    ${latest ? analysisCard(latest, rev, ai) : ''}
    ${older.length ? `<details><summary>التحليلات اللي فاتت</summary>${older.map(d => analysisCard(d, rev, ai)).join('')}</details>` : ''}`;
}

export function memorySheet(items) {
  return {
    label: 'اللي فاكره عني',
    head: '<h2>اللي فاكره عني</h2>',
    body: `<div class="ja-box" data-jmemory>${items.map(m => `<section class="panel ja-card"><p>${bdi(m.text)}</p>
      <small>${storageLabel(m.docId.startsWith('local/') ? 'device' : 'sync')}</small>
      ${edit(m.text, 'memedit', m.id)}${button('memdel', 'امسح', m.id, 'sh-del')}</section>`).join('') || 'لسه مفيش حاجة اخترت أفتكرها.'}</div>`,
    foot: `<button class="b-sec" type="button" data-act="jarchive">كتاباتي</button>`,
  };
}

export function openDecisionRows(decisions = []) {
  if (!decisions.length) return '';
  return `<div class="sec"><b>قرارات مفتوحة</b></div><section class="v-list">${decisions.map(a =>
    `<button class="lr ja-decision" type="button" data-act="jai" data-v="follow" data-id="${esc(a.id)}">
    <span class="m">القرار ده حصل؟ ${bdi(a.data.result.step.what)}</span>${ic(P.chev)}</button>`).join('')}</section>`;
}
