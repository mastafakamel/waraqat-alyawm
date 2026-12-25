// views/world.js — «خريطة الورقة»: الورقة كلها في شاشة واحدة. كل مكان بيرد على سؤال، والطريق هو ترتيب استخدامهم:
// حياتي ← الخطة ← الوقت ← اليوم ← آخر اليوم ← اتجاهي، ومن «اتجاهي» بنرجع نعدّل «الخطة».
// كل الأماكن مفتوحة دايماً: الخريطة بتشرح وتودّيك، ومابتقفلش حاجة. وشكلها واحد في «حجري» و«رحلة».

import { fmtDays, fmtNum } from '../logic.js';
import { esc, ic, ico, P } from '../ui.js';
import { MAP_TOPO } from './mapart.js';

/** id، ومكانه بالعرض، والأيقونة، والاسم، والسؤال اللي بيرد عليه، والشرح، وجواه إيه. */
const PATH = [
  ['life', 268, 'home', 'حياتي', 'رايح فين؟', 'إنت مين، وعايز توصل لإيه في كل مجال، والفترة اللي إنت فيها. من هنا بتختار المشاريع اللي تستاهل وقتك.', 'مجالات حياتي، وأحلامي، ويومياتي'],
  ['plan', 75, 'target', 'الخطة', 'الخطوة الجاية إيه؟', 'الخطوة الجاية، وفاضلك كام، وأول مشروع محتاج قرار (٣ مشاريع بالكتير).', 'المشاريع، ومهام النهارده، والمواعيد'],
  ['time', 268, 'clock', 'الوقت', 'بعمل إيه دلوقتي؟', 'سطر النهارده: حاجة واحدة بتبدأها بدوسة. وتحته بتلوّن يومك بالنص ساعة، فتعرف وقتك راح فين.', 'السطر، والساعة دي، وتسجيل كذا ساعة'],
  ['day', 75, 'sun', 'اليوم', 'صلاتي وعاداتي ماشية؟', 'صلواتك وعاداتك، والحد الأدنى لكل مشروع عشان اليوم مايضيعش. والصلاة عمرها ما بتتحول لنقط.', 'الصلوات، والعادات، والحد الأدنى، وجوايا إيه'],
  ['close', 268, 'moon', 'آخر اليوم', 'بكرة هتبدأ بإيه؟', 'بتختار سطر بكرة وهتبدأه إمتى، وتقفل في دوسة. فتصحى وإنت عارف أول خطوة.', 'سطر بكرة، والمزاج، ويومك لحد دلوقتي'],
  ['dir', 75, 'compass', 'اتجاهي', 'ماشي صح؟', 'حصل إيه الأيام اللي فاتت، ومحتاج تقرر إيه، في نص دقيقة. اللي تعرفه هنا بيرجع يعدّل الخطة.', 'الخلاصة، ومراجعة الجمعة، وتجربة الأسبوع'],
];
const SIDE = [
  ['money', 0, 'wallet', 'فلوس', 'وضعي المالي عامل إيه؟', 'مصاريفك ودخلك للشهر، والسقف اللي حطيته لنفسك.', 'مصروف، ودخل، وملخص الشهر'],
  ['ideas', 0, 'ideas', 'الأفكار', 'فين الفكرة؟', 'أي فكرة تيجي في بالك ارميها هنا، عشان ماتاخدش من وقت الخطوة اللي معاك.', 'الفكرة المثبّتة، وباقي الأفكار'],
  ['set', 0, 'tune', 'الإعدادات', 'التطبيق ماشي بمقاسك؟', 'مواعيد نومك وشغلك، والتنبيهات، والشكل.', 'الشكل، والتنبيهات، والعادات'],
];
export const PLACES = [...PATH, ...SIDE].map(([id, x, icon, name, q, about, inside]) => ({ id, x, icon, name, q, about, inside }));
const placeOf = (id) => PLACES.find((p) => p.id === id);

const word = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${fmtNum(n)} ${n <= 10 ? few : many}`);

/**
 * الجملة الحية تحت كل مكان، وعلامة «سجّلت فيه النهارده»، والمكان الأفضل دلوقتي.
 * الأفضل: القفلة بالليل، والخطة لو مفيش مشروع، والوقت طول ما السطر لسه، والمراجعة يوم الجمعة، وإلا «اليوم».
 */
export function worldState({ here, line = null, night = false, closed = false, projects = 0, tasks = 0, slots = 0, prayers = 0, habits = 0, habitsOf = 0, moved = 0, period = null, spent = 0, ideas = 0, review = false }) {
  const plan = [
    projects ? word(projects, 'مشروع شغّال', 'مشروعين شغّالين', 'مشاريع شغّالين', 'مشروع شغّال') : 'مفيش مشروع شغّال',
    tasks ? `${word(tasks, 'مهمة', 'مهمتين', 'مهام', 'مهمة')} النهارده` : '',
  ].filter(Boolean).join('، و');
  const day = [
    prayers ? `${word(prayers, 'صلاة', 'صلاتين', 'صلوات', 'صلاة')} من ٥` : '',
    habits ? `${prayers ? '' : 'العادات: '}${fmtNum(habits)} من ${fmtNum(habitsOf)}${prayers ? ' عادات' : ''}` : '',
  ].filter(Boolean).join('، و');
  const left = period ? period.of - period.n : 0;
  const live = {
    life: period ? (left > 0 ? `فاضل ${fmtDays(left)} في الفترة` : 'آخر يوم في الفترة') : 'أهدافك وأدوارك',
    plan,
    time: line && !line.done ? `السطر: ${line.t}` : slots ? `${fmtNum(slots / 2)} من ٢٤ ساعة متسجلة` : 'لسه مفيش تسجيل',
    day: day || 'لسه مفيش تسجيل',
    close: closed ? 'اليوم اتقفل' : 'سطر بكرة، ودوسة واحدة',
    dir: moved ? `حرّكت مشاريعك ${fmtNum(moved)} من ٧ أيام` : 'آخر ٧ أيام قدامك',
  };
  const done = { time: slots > 0, day: prayers > 0 || habits > 0, close: closed, money: spent > 0, ideas: ideas > 0 };
  const best = closed ? '' : night ? 'close' : !projects ? 'plan' : line && !line.done ? 'time' : review ? 'dir' : 'day';
  return { here, best, live, done };
}

// ---------- الرسمة ----------
const TOP = 32;
const PITCH = 78;
const W = 343;
const H = TOP + 5 * PITCH + 40;
const pt = PATH.map((p, i) => [p[1], TOP + i * PITCH]);
const curve = (i) => { const [a, b] = [pt[i], pt[i + 1]]; const h = Math.round((b[1] - a[1]) * 0.56); return [a, [a[0], a[1] + h], [b[0], b[1] - h], b]; };
const at = (c, t) => [0, 1].map((k) => (1 - t) ** 3 * c[0][k] + 3 * (1 - t) ** 2 * t * c[1][k] + 3 * (1 - t) * t * t * c[2][k] + t ** 3 * c[3][k]);
const stone = ([x, y], r) => `M${(x - r).toFixed(1)} ${(y - r / 10).toFixed(1)}l${(r * 0.9).toFixed(1)} ${(-r * 0.9).toFixed(1)}l${(r * 1.1).toFixed(1)} ${(r * 1.1).toFixed(1)}l${(-r * 0.9).toFixed(1)} ${(r * 0.9).toFixed(1)}z`;
/** نقط على مسافات متساوية بطول الوصلة، من حافة المحطة لحافة اللي بعدها. */
function stones(i, r) {
  const q = Array.from({ length: 201 }, (_, k) => at(curve(i), k / 200));
  const len = [0];
  for (let k = 1; k < q.length; k += 1) len.push(len[k - 1] + Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]));
  const n = Math.floor((len[200] - 68) / 12);
  const s0 = (len[200] - n * 12) / 2;
  return Array.from({ length: n + 1 }, (_, k) => stone(q[len.findIndex((x) => x >= s0 + k * 12)], r)).join('');
}
const OK = `<i class="wm-ok">${ic(P.check)}</i>`;

function art(best, note) {
  const nx = PATH.findIndex((p) => p[0] === best) - 1; // الوصلة اللي بتودّي للمكان الأفضل
  const seg = PATH.slice(1).map((_, i) => i);
  const road = seg.map((i) => { const c = curve(i); return `M${c[0].join(' ')}C${c.slice(1).map((q) => q.join(' ')).join(' ')}`; }).join('');
  const [plan, dir] = [pt[1], pt[5]];
  // الكلام محتاج أرضية هادية: خطوط الارتفاع بتبهت وراه
  const holes = `${pt.map(([x, y]) => `<rect x="${x > 170 ? 114 : 131}" y="${y - 22}" width="130" height="44" rx="20"/>`).join('')}${note < 0 ? '' : `<rect x="24" y="${pt[note][1] - 20}" width="92" height="40" rx="18"/>`}`;
  return `<svg class="wm-topo" viewBox="0 0 ${W + 32} ${H}" aria-hidden="true"><defs><filter id="wmb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter><mask id="wmm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W + 32}" height="${H}"><rect width="${W + 32}" height="${H}" fill="#fff"/><g filter="url(#wmb)">${holes}</g></mask></defs><path class="topo" mask="url(#wmm)" d="${MAP_TOPO}"/></svg>
    <svg class="wm-bg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path class="rback" d="M${dir[0]} ${dir[1]}C-6 ${dir[1] - 30} 14 ${pt[3][1] + 50} 14 ${pt[3][1]}S-6 ${plan[1] + 30} ${plan[0]} ${plan[1]}"/><path class="rarr" d="M${plan[0] - 38} ${plan[1] + 13}l10 -2l-1 10"/><path class="road" d="${road}"/><path class="stones" d="${seg.filter((i) => i !== nx).map((i) => stones(i, 2)).join('')}"/>${nx >= 0 ? `<path class="stones nx" d="${stones(nx, 3.4)}"/>` : ''}</svg>`;
}

/** الكارت اللي تحت: السؤال، والشرح، وجواه إيه، و«روح». */
export function worldCard(id) {
  const p = placeOf(id);
  return `<p class="wm-q">${p.q}</p><p class="wm-t">${p.about}</p><p class="wm-in">جواه: ${p.inside}</p>
    <button class="b-pri" type="button" data-act="wmgo" data-v="${p.id}">روح لـ«${p.name}»</button>`;
}

export function worldSheet(w) {
  const pick = w.best || w.here || 'time';
  // «من اتجاهي بنعدّل الخطة» بتقف جنب مكان هادي: مش اللي عليه علامة، عشان الكلام مايركبش على بعضه
  const note = [2, 4].find((i) => ![w.best, w.here].includes(PATH[i][0])) ?? -1;
  const node = (p, i) => {
    const chip = p.id === w.here ? '<em class="wm-here">إنت هنا</em>' : p.id === w.best ? '<em class="wm-best">الأفضل دلوقتي</em>' : '';
    const cls = `wm-n ${p.x > 170 ? 'r' : 'l'}${p.id === w.here ? ' here' : p.id === w.best ? ' best' : ''}${i === note ? ' nt' : ''}`;
    return `<button type="button" class="${cls}" style="--y:${pt[i][1]}px" data-act="wmpick" data-v="${p.id}" aria-pressed="${p.id === pick}"><span class="wm-d">${ico(p.icon)}${w.done[p.id] ? OK : ''}</span><span class="wm-l"><b>${p.name}${chip}</b><small>${esc(w.live[p.id])}</small></span></button>`;
  };
  const side = (p) => `<button type="button" class="wm-s" data-act="wmpick" data-v="${p.id}" aria-pressed="${p.id === pick}"><span class="wm-d sm">${ico(p.icon)}${w.done[p.id] ? OK : ''}</span><b>${p.name}</b></button>`;
  return {
    label: 'خريطة الورقة',
    head: '<h2>خريطة الورقة</h2>',
    body: `<p class="wm-hint">كل الأماكن مفتوحة. و${OK}<span class="sr">علامة صح</span> يعني سجّلت فيه النهارده.</p>
      <div class="wm" style="height:${H}px">${art(w.best, note)}${PLACES.slice(0, 6).map(node).join('')}${note < 0 ? '' : `<span class="wm-loop" style="--y:${pt[note][1]}px">من اتجاهي<br>بنعدّل الخطة</span>`}</div>
      <div class="wm-side" role="group" aria-label="على جنب">${PLACES.slice(6).map(side).join('')}</div>`,
    foot: `<div class="wm-card" aria-live="polite">${worldCard(pick)}</div>`,
  };
}
