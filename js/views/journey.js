import { esc, ic, P } from '../ui.js';
import { fmtNum } from '../logic.js';
import { cardsOf } from '../journey.js';

const text = s => `<bdi>${esc(s)}</bdi>`;
const num = n => n ? fmtNum(n) : '٠';
const btn = (act, label, value = '', cls = '') =>
  `<button type="button" data-act="${act}" data-v="${esc(value)}" class="${cls}">${label}</button>`;

export function wordsSheet(project) {
  const lines = cardsOf(project).map(c => [c.term, c.meaning, c.example].filter(Boolean).join(' | '));
  return {
    head: '<h2>كلمات المشروع</h2>', label: 'كلمات المشروع', draft: 'words:' + project.id,
    body: `<p class="note">${text(project.t)}</p>
      <label class="f"><span class="lbl">كل سطر فيه كلمة | معناها | مثال اختياري</span>
      <textarea class="fld" dir="ltr" data-role="deck" data-focus rows="7" maxlength="30000"
        placeholder="alert | تنبيه | The alert appeared.">${esc(lines.join('\n'))}</textarea></label>
      ${lines.length ? '<p class="note">لو مسحت سطر أو غيّرت المعنى هيتشال تقدّم الكلمة دي.</p>'
        : btn('wordexample', 'جرّب ٣ كلمات كمثال', '', 'lnk')}
      <p class="note">تقدر تلصق الكلمات من الملخّص بنفس الترتيب. الكلمة مرة واحدة.</p>`,
    foot: `<button class="b-pri" type="button" data-act="wordsave" data-id="${esc(project.id)}">احفظ الكلمات</button>`,
  };
}

function roundView(round, deck) {
  const { questions, index, wrong, reveal } = round;
  const q = questions[index];
  const progress = `<div class="jr-marks">${questions.map((_, i) =>
    `<i class="${i < index ? 'past' : i === index ? 'current' : ''}"></i>`).join('')}</div>`;
  if (!q) {
    const left = deck.filter(c => !c.doneOn).length;
    return `<b class="jr-title">${questions.length === 1 ? 'راجعت كلمة' : 'راجعت ' + num(index) + ' كلمات'}</b>
      ${progress}<span>${questions.map(c => text(c.term)).join('، ')}</span>
      <small>${left ? 'متبقّي ' + num(left) + ' في المجموعة' : 'راجعت كل كلمات المشروع'}</small>
      <div class="life-actions">${btn('jrstop', 'كفاية كده', '', 'jr-primary')}
      ${btn('jrbegin', left ? 'الجولة الجاية' : 'راجع تاني', 3)}</div>`;
  }
  return `<span class="life-row"><b>${round.review ? 'مراجعة' : 'تحدّي الكلمات'}، ${num(index + 1)} من ${num(questions.length)}</b>
      ${btn('jrstop', 'وقّف هنا', '', 'life-link')}</span>
    ${progress}${index ? `<small class="jr-correct">صح: ${text(questions[index - 1].term)} يعني ${text(questions[index - 1].meaning)}</small>` : ''}
    <b class="jr-title" dir="auto">${text(q.term)}</b>
    ${q.example ? `<span dir="auto">${text(q.example)}</span>` : ''}
    ${q.choices.length > 1 ? `<div class="jr-options">${q.choices.map((c, i) =>
      btn('jranswer', text(c), i, wrong === i ? 'miss' : '')).join('')}</div>
      ${wrong != null ? '<span>جرّب معنى تاني.</span>' : '<small>اختار المعنى المناسب.</small>'}`
      : reveal ? `<b>${text(q.meaning)}</b>${btn('jranswer', 'راجعتها', 0, 'jr-primary')}`
      : btn('jrshow', 'افتكر المعنى وبعدين اكشفه', '', 'jr-primary')}`;
}

/** ورقة «كلمات المشروع»: البداية، والجولة نفسها، ونهايتها. بتتفتح من صفحة أي مشروع. */
export function playSheet() {
  return { head: '<h2>كلمات المشروع</h2>', label: 'كلمات المشروع', body: '<div class="journey life-col" data-out="words" aria-live="polite"></div>' };
}
export function playHtml(project, round) {
  const deck = cardsOf(project);
  if (round?.gid === String(project.id)) return roundView(round, deck);
  const seen = deck.filter(c => c.doneOn).length;
  const left = deck.length - seen;
  const size = Math.min(left || deck.length, 3);
  return `<span class="mu">${text(project.t)}</span>
    <b class="jr-title">${left ? `فاضل ${num(left)} من ${num(deck.length)}` : 'راجعت كل الكلمات'}</b>
    <span class="life-track"><i style="width:${100 * seen / deck.length}%"></i></span>
    <div class="life-actions">${btn('jrbegin', size === 1 ? 'ابدأ بكلمة' : 'ابدأ بـ ' + num(size) + ' كلمات', size, 'jr-primary')}
    ${size > 1 ? btn('jrbegin', 'كلمة واحدة بس', 1) : ''}</div>
    <span class="life-row">${btn('jredit', 'عدّل الكلمات', '', 'life-link')}</span>`;
}
/** الصف اللي في صفحة المشروع. */
export function wordsRow(project) {
  const deck = cardsOf(project);
  const left = deck.filter(c => !c.doneOn).length;
  return `<button type="button" class="srow srow-b wd-row" data-act="${deck.length ? 'jrwords' : 'jredit'}" data-id="${esc(project.id)}"><span>كلمات المشروع</span><small>${
    !deck.length ? 'ضيف كلمات' : left ? `فاضل ${num(left)} من ${num(deck.length)}` : `راجعت الـ ${num(deck.length)}`}${ic(P.chev)}</small></button>`;
}
