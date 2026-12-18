import { esc, ico, ic, P } from '../ui.js';
import { fmtNum } from '../logic.js';
import { cardsOf, journeyProject } from '../journey.js';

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
    return `<b class="jr-title">${questions.length === 1 ? 'راجعت كلمة' : 'راجعت ' + num(index) + ' كلمات'} ✓</b>
      ${progress}<span>${questions.map(c => text(c.term)).join('، ')}</span>
      <small>${left ? 'متبقّي ' + num(left) + ' في المجموعة' : 'راجعت كل كلمات المشروع'}</small>
      <div class="life-actions">${btn('jrstop', 'كفاية كده', '', 'jr-primary')}
      ${btn('jrbegin', left ? 'الجولة الجاية' : 'راجع تاني', 3)}</div>`;
  }
  return `<span class="life-row"><b>${round.review ? 'مراجعة' : 'تحدّي الكلمات'} · ${num(index + 1)} من ${num(questions.length)}</b>
      ${btn('jrstop', 'وقّف هنا', '', 'life-link')}</span>
    ${progress}${index ? `<small class="jr-correct">✓ ${text(questions[index - 1].term)} · ${text(questions[index - 1].meaning)}</small>` : ''}
    <b class="jr-title" dir="auto">${text(q.term)}</b>
    ${q.example ? `<span dir="auto">${text(q.example)}</span>` : ''}
    ${q.choices.length > 1 ? `<div class="jr-options">${q.choices.map((c, i) =>
      btn('jranswer', text(c), i, wrong === i ? 'miss' : '')).join('')}</div>
      ${wrong != null ? '<span>جرّب معنى تاني.</span>' : '<small>اختار المعنى المناسب.</small>'}`
      : reveal ? `<b>${text(q.meaning)}</b>${btn('jranswer', 'راجعتها ✓', 0, 'jr-primary')}`
      : btn('jrshow', 'افتكر المعنى وبعدين اكشفه', '', 'jr-primary')}`;
}

function projectView(project, ui) {
  const deck = cardsOf(project);
  const seen = deck.filter(c => c.doneOn).length;
  const left = deck.length - seen;
  const steps = Array.isArray(project.steps) ? project.steps : [];
  const step = steps.find(x => !x.done);
  const done = steps.filter(x => x.done).length;
  const last = steps.find(x => x.done && String(x.id) === ui.journeyWin);
  const head = `<span class="life-row"><b class="cl1">${text(project.t)}</b>
    ${steps.length ? `<small class="life-fixed">${num(done)} من ${num(steps.length)} خطوة</small>` : ''}</span>`;
  if (last) return `${head}<b class="jr-title">${step ? 'أنجزت خطوة' : 'خلّصت كل الخطوات'} ✓</b>${text(last.t)}
    ${step ? `<small>الجاية · ${text(step.t)}</small>` : ''}
    <div class="life-actions">${btn('jrstop', 'تمام', '', 'jr-primary')}
    ${btn('jrundo', 'رجّع الخطوة', last.id)}</div>`;
  if (ui.journeyStarted && step && ui.journeyStarted === String(step.id)) {
    return `${head}<b class="jr-title">${text(step.t)}</b>
      <small>لما تخلّص الخطوة دي هتتعلّم في الخطة.</small>
      <div class="life-actions">${btn('jrfinish', 'خلّصت الخطوة ✓', step.id, 'jr-primary')}${btn('jrstop', 'أكمّل بعدين')}</div>`;
  }
  if (deck.length && (ui.journeyWords || !step)) {
    const size = Math.min(left || deck.length, 3);
    return `${head}<b class="jr-title">${left ? 'تحدّي الكلمات' : 'مراجعة الكلمات'}</b>
      <span>${num(seen)} من ${num(deck.length)} كلمة</span>
      <span class="life-track"><i style="width:${100 * seen / deck.length}%"></i></span>
      <div class="life-actions">${btn('jrbegin', size === 1 ? 'ابدأ بكلمة' : 'ابدأ بـ ' + num(size) + ' كلمات', size, 'jr-primary')}
      ${size > 1 ? btn('jrbegin', 'كلمة واحدة بس', 1) : ''}</div>
      <span class="life-row">${btn('jredit', 'عدّل الكلمات', '', 'life-link')}${step ? btn('jrstop', 'خطوة المشروع', '', 'life-link')
        : `<button type="button" class="life-link" data-act="gopen" data-id="${esc(project.id)}">افتح المشروع</button>`}</span>`;
  }
  return `${head}<b class="jr-title">${step ? text(step.t) : steps.length ? 'خلّصت كل الخطوات ✓' : 'إيه أول خطوة تقدر تعملها؟'}</b>
    ${steps.length ? `<span class="life-track"><i style="width:${100 * done / steps.length}%"></i></span>` : ''}
    <div class="life-actions">${step?.id != null ? btn('jrstart', 'ابدأ الخطوة', step.id, 'jr-primary')
      : `<button type="button" class="jr-primary" data-act="gopen" data-id="${esc(project.id)}">افتح المشروع</button>`}
      ${btn(deck.length ? 'jrwords' : 'jredit', 'تحدّي الكلمات')}</div>`;
}

export function journey(sys, ui) {
  const ch = journeyProject(sys, ui);
  const list = [sys.activeChain, ...sys.extraActiveProjects].filter(Boolean);
  const round = ui.round?.gid === String(ch?.project.id) ? ui.round : null;
  return `<section class="journey life-col" aria-label="رحلتي">
    <div class="life-row"><b class="jr-label">${ico('compass')} رحلتي</b>
    ${list.length > 1 && !round ? `<button type="button" data-act="jrchoose" aria-expanded="${!!ui.journeyPicker}">غيّر المشروع ${ic(P.chev)}</button>` : '<small>تحدّي واحد دلوقتي</small>'}</div>
    ${ui.journeyPicker ? `<div class="jr-options">${list.map(c => btn('jrselect', text(c.project.t), c.project.id)).join('')}</div>` : ''}
    <div class="life-col" aria-live="polite">${!ch ? `<b class="jr-title">ابدأ بمشروع صغير</b>
      <span>اختار حاجة ليها نهاية واكتب أول خطوة فيها.</span>
      <button type="button" class="jr-primary" data-act="fltform" data-kind="project">ضيف مشروع ${ic(P.plus)}</button>`
      : round ? roundView(round, cardsOf(ch.project)) : projectView(ch.project, ui)}</div>
    </section>`;
}
