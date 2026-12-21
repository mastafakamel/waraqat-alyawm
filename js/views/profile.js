// views/profile.js — شاشة «ملفي»: بيت واحد ومستندين. اللي كتبته فوق (jprofile)، و«اللي فاكره عني» تحت (jmemory).
import { esc } from '../ui.js';
import { fmtNum } from '../logic.js';
import { PROFILE_SECTIONS, normalizeProfile } from '../profile.js';
import { memoryNotes } from './journal-ai.js';
import { storageLabel } from './journal.js';

/** العدّاد تحت الخانة: «١٢٠ من ٢٥٠»، ولو فاضية «لحد ٢٥٠ حرف» بدل «صفر». */
export const profileCount = (length, max) => length ? `${fmtNum(length)} من ${fmtNum(max)}` : `لحد ${fmtNum(max)} حرف`;

function field(s, value) {
  const id = `prof-n-${s.key}`;
  return `<div class="prof-f">
    <label class="f"><span class="lbl">${esc(s.q)}${s.hint ? `<small class="lbl-h">${esc(s.hint)}</small>` : ''}</span>
      <textarea class="fld" rows="3" maxlength="${s.max}" data-role="prof-${s.key}" placeholder="${esc(s.ex)}"
        aria-describedby="${id}">${esc(value)}</textarea></label>
    <div class="prof-meta">${s.suggest ? `<button type="button" class="life-link" data-act="proftone"${value ? ' hidden' : ''}>استخدم الاقتراح</button>` : ''}
      <small id="${id}" data-profn="${s.key}"${value.length >= s.max ? ' class="ask"' : ''}>${profileCount(value.length, s.max)}</small></div>
  </div>`;
}

/** profile: بيانات المستند أو null. items: «اللي فاكره عني» (memoryItems). storage: مكان الملف دلوقتي. */
export function profileSheet(profile, items, storage) {
  const { sections } = normalizeProfile(profile);
  return {
    label: 'ملفي',
    head: '<h2>ملفي</h2>',
    draft: 'profile',
    body: `<div class="sec"><b>اللي كتبته</b><span class="mut">${storageLabel(storage)}</span></div>
      <p class="note">إنت اللي بتكتبه، والتطبيق مابيضيفش فيه حاجة. بيتبعت مع تحليل «اللي في بالي» وتقارير الذكاء الاصطناعي لما تختاره، وبتشوف النص بالظبط قبل ما يتبعت. سيب أي قسم فاضي لو مش عايزه.</p>
      ${PROFILE_SECTIONS.map(s => field(s, sections[s.key])).join('')}
      <div class="ja-box" data-jmemory>${memoryNotes(items)}</div>`,
    foot: '<button class="b-pri" type="button" data-act="profsave">احفظ</button>',
  };
}
