// views/line.js — صندوق «السطر» فوق تاب «الوقت»: سؤال واحد أو حاجة واحدة في كل لحظة من اليوم.
// الحالات والترتيب في line.js، والأفعال في linedo.js. هنا الكلام والشكل بس.

import { fmtNum, fmtHalfHour, hourSlots, lastCatBefore } from '../logic.js';
import { esc, ic, ico, P } from '../ui.js';
import { WHEN, clock, linkWord, spanText } from '../line.js';
import { nq, ptsUnit } from './game.js';
import { morningRow, saidRow } from './worth.js';

const catCls = (cat) => `tc-${cat.color || cat.id}`;
const btn = (act, label, cls = '', attrs = '') => `<button type="button" class="tn-b${cls ? ` ${cls}` : ''}" data-act="line" data-do="${act}"${attrs ? ` ${attrs}` : ''}>${label}</button>`;
const kick = (t, cls = '') => `<small class="yb-k${cls ? ` ${cls}` : ''}">${esc(t)}</small>`;
const head = (t) => `<p class="yb-h"><bdi>${esc(t)}</bdi></p>`;
const sub = (t) => (t ? `<p class="yb-s">${esc(t)}</p>` : '');
const check = ic(P.check);

/** السطر المرسوم: رصاص (لسه)، وكهرماني (شغّال)، وحبر (خلص). */
export const lineArt = (st) => `<div class="yl ${st}" aria-hidden="true"><i class="yl-a"></i><span class="yl-p">${'<i></i>'.repeat(13)}<u></u></span><i class="yl-b">${ic(P.flag)}<span class="gm-ink">${check}</span></i></div>`;

/** «كده ١٠ من ٢٥»: خانة لكل خطوة، والأخيرة هي اللي لسه خلصانة. أكتر من ٦٠ خطوة بتبقى شريط. */
function stepBar(n, of) {
  if (!of) return '';
  const label = `${fmtNum(n)} من ${fmtNum(of)}`;
  if (of > 60) return `<span class="gm-bar yb-bar" role="img" aria-label="${label}"><i style="width:${Math.round((n / of) * 100)}%"></i></span>`;
  return `<span class="dir-seg yb-seg" style="--cols:${of}" role="img" aria-label="${label}">${Array.from({ length: of }, (_, i) => `<i class="${i < n - 1 ? 'o' : i === n - 1 ? 'n' : ''}"></i>`).join('')}</span>`;
}

const receipt = (rc) => (rc ? `<div class="yb-rc" role="status"><span>${check}<bdi>${esc(rc.text)}</bdi></span>${rc.undo ? '<button type="button" class="lnk" data-act="line" data-do="undo">رجّع</button>' : ''}</div>` : '');

/** تحت سؤال النوم والفجوة: السؤال مابيقفلش الطريق للسطر. */
const under = (l) => (l && !l.done ? `<button type="button" class="yb-small go" data-act="line" data-do="start"><span class="yb-pen">${ic(P.edit)}</span><span><small>بعدها</small><b>${esc(l.t)}</b></span><i class="yb-go">ابدأ</i></button>` : '');
const startLabel = (l, word = 'ابدأ') => (l.url ? `افتح ${linkWord(l)} و${word}${ic(P.ext)}` : word);

/** الساعة دي: لسه بدوسة واحدة، في سطر. */
function nowRow(s, b, catMap) {
  const { h, half } = b.slot;
  const cat = catMap.get(hourSlots(s.day.hrs?.[String(h)])[half].c);
  const attrs = `data-h="${h}" data-half="${half}"`;
  const at = `<b>الساعة ${fmtHalfHour(h, half)}</b>`;
  if (cat) return `<div class="yb-now"><span>${at}<small>${esc(cat.name)}، متسجلة</small></span><button type="button" class="tn-b txt" data-act="hedit" ${attrs}>غيّر</button></div>`;
  const first = half === 1 ? catMap.get(hourSlots(s.day.hrs?.[String(h)])[0].c) : null;
  const last = (first && first.id !== 'sleep' ? first : null) || catMap.get(lastCatBefore(s.day, h, s.settings.dayStart)?.c);
  const go = b.run ? catMap.get(b.cat) : last || catMap.get(b.brush);
  return `<div class="yb-now"><span>${at}<small>لسه فاضية</small></span>${go
    ? `<button type="button" class="tn-b sec" data-act="hnow" ${attrs} data-c="${esc(go.id)}"><i class="tn-dot ${catCls(go)}"></i>${last && !b.run ? 'كمّل' : 'سجّل'} ${esc(go.name)}</button>`
    : `<button type="button" class="tn-b sec" data-act="hedit" ${attrs}>اختار المجال</button>`}</div>`;
}
function pendRow(b) {
  if (!b.pend) return '';
  const t = b.pend === 'sleep' ? 'نومك' : `من ${clock(b.gap.from, true)} لـ ${clock(b.gap.to, true)}`;
  return `<div class="yb-now"><span><b>${t}</b><small>لسه ${b.pend === 'sleep' ? 'ماتسجّلش' : 'فاضية'}</small></span>${btn('pend', b.pend === 'sleep' ? 'سجّله' : 'سجّلها', 'sec')}</div>`;
}

const choiceList = (b) => `<div class="yb-sw">${b.choices.map((c, i) => `<button type="button" data-act="line" data-do="pick" data-v="${i}" aria-pressed="${c.t === b.tm?.t && c.g === b.tm?.g}"><b><bdi>${esc(c.t)}</bdi></b><small>${esc(c.pname)}</small></button>`).join('')}</div>${btn('write', 'اكتبه بنفسك', 'txt')}`;

/** اللي قلته على يومك بيغيّر بكرة: يوم كان ممكن أحسن بيبدأ بيه قبل الموبايل، واليوم اللي ضاع بيتبعه بداية صغيرة. */
const TOMORROW = { b: 'أول ٤٥ دقيقة بكرة ليه، قبل الموبايل.', n: 'ابدأ بكرة بـ ١٠ دقايق منه بس، قبل الموبايل.' };
/** القفلة: سطر بكرة، وهتبدأه إمتى، وزرار واحد بيقفل. نفسها في صندوق «الوقت» بالليل وفي «آخر اليوم». */
export const closeBox = (b) => (b.worth ? saidRow(b.worth) : '') + (b.tm
  ? `${kick('سطر بكرة')}${head(b.tm.t)}${sub(TOMORROW[b.worth] || (b.tm.pname ? `من «${b.tm.pname}»` : ''))}${b.swap ? choiceList(b) : ''}
      <p class="yb-l" id="yb-when">هتبدأ إمتى؟</p>
      <div class="yb-c when" role="group" aria-labelledby="yb-when">${Object.entries(WHEN).map(([k, t]) => btn('when', t, 'chip', `data-v="${k}" aria-pressed="${b.when === k}"`)).join('')}</div>
      <div class="yb-a">${btn('close', 'تمام، اقفل يومي', 'pri')}${b.swap ? '' : btn('swap', 'اختار سطر تاني', 'txt')}</div>`
  : `${kick('سطر بكرة')}${head('بكرة هتبدأ بإيه؟')}${sub('حاجة واحدة صغيرة، وهتلاقيها أول ما تفتح الورقة الصبح.')}
      <div class="yb-a">${btn('write', 'اكتب سطر بكرة', 'pri')}${btn('close', 'اقفل من غيره', 'txt')}</div>`);

const BOX = {
  load: () => '<div class="yb-load" aria-hidden="true"></div>',
  sleep: (b) => {
    const { s, w, src } = b.sleep;
    const row = (k, name, v) => `<div><span>${name}</span>${btn('adj', '−', 'sec', `data-v="${k}-" aria-label="${name} أبدر نص ساعة"`)}<b>${clock(v)}</b>${btn('adj', '+', 'sec', `data-v="${k}+" aria-label="${name} أوخر نص ساعة"`)}</div>`;
    return `${kick('صباح الخير', 'on')}${head(`نمت من ${clock(s, true)} لـ ${clock(w, true)}؟`)}
      ${b.edit ? `<div class="yb-ed">${row('s', 'نمت', s)}${row('w', 'صحيت', w)}</div>` : sub(src === 'away' ? 'ده تقدير، من آخر مرة فتحت فيها الورقة.' : 'ده تقدير، من مواعيدك الأيام اللي فاتت.')}
      <div class="yb-a">${btn('sleep', 'أيوه، سجّل نومي', 'pri')}${b.edit ? '' : btn('edit', 'عدّل المواعيد', 'txt')}</div>${under(b.line)}`;
  },
  gap: (b) => `${kick('الوقت اللي فات')}${head(`كنت بتعمل إيه من ${clock(b.gap.from, true)} لـ ${clock(b.gap.to, true)}؟`)}${sub(`${spanText(b.gap.n)}، في دوسة واحدة.`)}
      <div class="yb-c">${b.cats.map((c) => btn('gap', `<span class="bic">${ico(c.icon)}</span>${esc(c.name)}`, `chip ${catCls(c)}`, `data-v="${esc(c.id)}"`)).join('')}</div>
      ${btn('split', 'قسّمها، أو اختار مجال تاني', 'txt')}${under(b.line)}`,
  line: (b) => `${kick(b.note)}${head(`${b.line.part ? 'كمّل ' : ''}${b.line.t}`)}${sub(b.sub)}${lineArt('pencil')}
      <div class="yb-a">${btn('start', startLabel(b.line, b.line.part ? 'كمّل' : 'ابدأ'), 'pri')}${btn('done', `${check}خلصته`, 'txt')}</div>`,
  heavy: (b) => `${kick('سطر النهارده')}${head(`${b.line.t} تقيل شوية؟`)}${sub('ناخد منه حتة صغيرة، أو نبدأ بحاجة تانية.')}${lineArt('pencil')}
      <div class="yb-a">${btn('start', `١٠ دقايق منه${b.line.url ? ic(P.ext) : ''}`, 'pri')}${b.alt ? btn('alt', 'سطر تاني', 'txt') : ''}</div>`,
  ask: (b) => (b.long
    ? `${kick(`بدأت ${b.runAt}`, 'run')}${head('خد منك قد إيه تقريباً؟')}${sub('الباقي هيفضل فاضي وتلوّنه عادي.')}
      <div class="yb-c">${btn('len', 'نص ساعة', 'chip', 'data-v="30"')}${btn('len', 'ساعة', 'chip', 'data-v="60"')}${btn('len', 'ساعتين', 'chip', 'data-v="120"')}</div>${btn('len', 'هلوّنها بنفسي', 'txt', 'data-v="0"')}`
    : `${kick(`بدأت ${b.runAt}`, 'run')}${head(b.fresh ? b.run.t : `عملت إيه في ${b.run.t}؟`)}${b.fresh ? sub('الورقة فاكرة إنك بدأت. ولما ترجع، قول عملت إيه.') : ''}${lineArt('run')}
      <div class="yb-a">${btn('done', `${check}خلصته`, 'pri')}<div class="yb-2">${btn('part', 'عملت حتة', 'sec')}${btn('none', 'مالحقتش', 'sec')}</div></div>`),
  maybe: (b) => `${kick(`سجّلت ساعتين ${b.catName}`, 'on')}${head(`${b.line.t} خلص؟`)}${lineArt('pencil')}
      <div class="yb-a">${btn('done', `${check}خلصته`, 'pri')}${btn('notyet', 'لسه', 'txt')}</div>`,
  done: (b) => `${lineArt('ink')}${b.line.of && b.line.s ? `<p class="yb-h">كده ${fmtNum(b.line.n)} من ${fmtNum(b.line.of)}</p>${stepBar(b.line.n, b.line.of)}` : ''}
      ${b.line.pname || b.pts ? `<p class="yb-s yb-pr"><span>${esc(b.line.pname)}</span>${b.pts ? `<span class="yb-pts">${nq(10)}النهارده ${fmtNum(b.pts)} ${ptsUnit(b.pts)}</span>` : ''}</p>` : ''}
      ${b.tm ? `<div class="yb-small tom"><span class="yb-pen">${ic(P.edit)}</span><span><small>${b.tm.src === 'pick' ? 'سطر بكرة' : 'اقتراح لبكرة'}</small><b><bdi>${esc(b.tm.t)}</bdi></b></span></div>` : ''}`,
  doneS: (b) => (b.rc ? '' : receipt({ text: `خلّصت ${b.line.t}${b.line.of && b.line.s ? `، كده ${fmtNum(b.line.n)} من ${fmtNum(b.line.of)}` : ''}` })),
  shut: (b) => (b.rc ? '' : receipt({ text: `اليوم اتقفل.${b.tm ? ` بكرة: ${b.tm.t}` : ''}` })),
  nodo: (b) => `${kick('سطر النهارده')}${head(b.line.t)}${sub('نخليه أول حاجة بكرة، ولا ١٠ دقايق دلوقتي؟')}${lineArt('pencil')}
      <div class="yb-a">${btn('later', 'خليه لبكرة، واقفل يومي', 'pri')}${btn('start', `١٠ دقايق دلوقتي${b.line.url ? ic(P.ext) : ''}`, 'txt')}</div>`,
  night: (b) => closeBox(b),
  empty: () => `${kick('السطر الجاي')}${head('مفيش مشروع شغّال')}${sub('شغّل مشروع واحد، والورقة هتطلّعلك منه خطوة كل يوم.')}
      <div class="yb-a"><button type="button" class="tn-b pri" data-act="gplan">اختار مشروع</button></div>`,
};

/** b من linedo.js: كل اللي الصندوق محتاجه يتقال. after: سؤال «حالتي» لو فيه. */
export function lineBox(s, b, catMap, after = '') {
  const quiet = ['sleep', 'gap', 'load'].includes(b.state);
  return `<section class="panel yd-box" data-b="${b.state}" aria-label="السطر">
      ${b.lifeAm ? morningRow(b.lifeAm) : ''}${receipt(b.rc)}${BOX[b.state](b)}
      ${quiet ? '' : pendRow(b) + nowRow(s, b, catMap)}
      ${after}
    </section>`;
}
