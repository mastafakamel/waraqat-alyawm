import { esc, ic, P } from '../ui.js';

export const storageLabel = mode => mode === 'device' ? 'على الجهاز ده بس' : 'تتزامن مع حسابك';

export function journalChoice(current) {
  const option = (mode, info) => `<button type="button" class="lr j-option" data-act="jchoose" data-v="${mode}">
    <span class="m"><span class="t">${storageLabel(mode)}${mode === 'sync' ? ' · المقترح' : ''}${mode === current ? ' ✓' : ''}</span>
    <span class="s">${info}</span></span>${ic(P.chev)}</button>`;
  return {
    label: 'مكان الكتابات', head: '<h2>تحب تحفظ فين؟</h2>',
    body: `<p class="note">الاختيار ده للكتابات والتحليلات واللي فاكره عنك على الجهاز ده.</p>
      ${current ? '<p class="note">الاختيار الجديد للكتابات الجديدة بس. القديمة هتفضل في مكانها وهتلاقي الكل في «كتاباتي».</p>' : ''}
      <section class="panel">
        ${option('sync', 'بتدخل في النسخة الاحتياطية، ومع المزامنة بترجع لما تسجّل دخولك على موبايل تاني.')}
        ${option('device', 'مابتتزامنش ومش في النسخة الاحتياطية، ولو الموبايل ضاع بتضيع. ولو طلبت تحليل، الكلام بيتبعت ساعتها بس.')}
      </section>`,
  };
}

export function journalEditor(writer) {
  const { fields, storage } = writer;
  return {
    label: 'اللي في بالي',
    head: `<div class="j-head"><h2>اللي في بالي</h2><button class="life-link" type="button" data-act="jarchive">كتاباتي</button></div>`,
    body: `<p class="j-prompt">اكتب اللي شاغل بالك، براحتك. مش لازم ترتّب الكلام.</p>
      <details class="j-title"${fields.title ? ' open' : ''}><summary>عنوان؟</summary>
        <input type="text" class="fld" data-role="jtitle" aria-label="عنوان اختياري" autocomplete="off" value="${esc(fields.title)}">
      </details>
      <textarea class="j-text" data-role="jtext" rows="9" aria-label="اللي في بالي" autocomplete="off" spellcheck="false">${esc(fields.text)}</textarea>
      <div class="ja-box" data-jai></div>`,
    foot: `<div class="j-status"><span data-jmode>${storageLabel(storage)}</span><span role="status" data-jstatus></span>
        <button class="life-link" type="button" data-act="jretry" hidden>جرّب تاني</button></div>
      <div class="j-head"><button class="g-act" type="button" data-act="jnew">كتابة جديدة</button>
        <button class="sh-del" type="button" data-act="jdelete" aria-live="polite" hidden>امسح الكتابة</button></div>`,
  };
}

export function journalRows(entries) {
  if (!entries.length) return '<p class="note">لسه مفيش كتابات.</p>';
  return entries.map(({ id, data }) => {
    const date = new Date(data.day + 'T12:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
    const time = new Date(data.createdAt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
    const preview = String(data.title || '').trim() || data.text.trim().split('\n', 1)[0] || 'من غير عنوان';
    return `<button type="button" class="lr j-row" data-act="jedit" data-id="${esc(id)}">
      <span class="m"><span class="s">${esc(date)} · ${esc(time)} · ${id.startsWith('local/') ? 'الجهاز بس' : 'الحساب'}</span>
        <bdi class="t cl2">${esc(preview.slice(0, 200))}</bdi></span>${ic(P.chev)}</button>`;
  }).join('');
}

export function journalArchiveSheet(journal) {
  const mode = journal.config.storage;
  return {
    label: 'كتاباتي', head: '<div class="j-head"><h2>كتاباتي</h2><button type="button" class="life-link" data-act="jai" data-v="memory">اللي فاكره عني</button></div>',
    body: `<button type="button" class="life-link" data-act="jstorage">${mode ? `الجديد · ${storageLabel(mode)} · غيّر` : 'اختار مكان الكتابات'}</button>
      <section class="panel" data-jarchive>${journalRows(journal.entries)}</section>`,
    foot: '<button class="b-pri" type="button" data-act="jnew">كتابة جديدة</button>',
  };
}
