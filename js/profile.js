// profile.js — «ملفي»: اللي إنت كاتبه عن نفسك، في مستند واحد (list/jprofile أو local/jprofile).
// بيتبعت مع تحليل «اللي في بالي» وتقارير الفترة. التطبيق عمره ما يكتب فيه، ولا بيصنّف شخصيتك.
// «اللي فاكره عني» مستند تاني (jmemory) زي ما هو، ومفيش حاجة بتدخله غير بـ «افتكرها».
// والجزء المحسوب (computedProfileLines) بيتحسب وقت الإرسال، ومابيتحفظش.
import { normalizeSettings, itemKind, itemStatus, periodOf, evalPeriodGoal, dayKeyAt } from './logic.js';
import { projectsPace } from './direction.js';
import { journalPlanProject } from './journal.js';

export const TONE_SUGGESTION = 'ابدأ باللي نفع في سطرين، وبعدين قول اللي فشلت فيه بصراحة وبالأرقام من غير تجميل، واضغط عليّ زي مدرب في خطة التحسين. من غير شتيمة ولا أحكام زي «كسلان».';

// head: العنوان في النص اللي بيتبعت. q وhint: السؤال وشرحه الرمادي في الشاشة. ex: المثال الرمادي جوه الخانة.
// الأمثلة متألفة: الريبو عام، فماتكتبش هنا أي حاجة حقيقية عن حد.
export const PROFILE_SECTIONS = [
  { key: 'who', head: 'أنا مين ودلوقتي فين', q: 'أنا مين ودلوقتي فين', hint: '',
    ex: 'مثلاً: عندي ٣٤ سنة، بشتغل مدرّس، وبحضّر لامتحان ترقية الشهر ده.', max: 250 },
  { key: 'goal', head: 'رايح فين وليه', q: 'رايح فين وليه', hint: '',
    ex: 'مثلاً: عايز أنقل لمدرسة أقرب للبيت السنة الجاية، عشان أكسب ساعتين كل يوم لأولادي.', max: 250 },
  { key: 'work', head: 'بشتغل أحسن إمتى وإزاي، وإيه اللي بيخليني أبدأ', q: 'بشتغل أحسن إمتى وإزاي', hint: 'وإيه اللي بيخليني أبدأ',
    ex: 'مثلاً: أحسن وقت بعد الفجر لحد ٩. ببدأ أسرع لو الخطوة صغيرة ومكتوبة من بالليل.', max: 300 },
  { key: 'traps', head: 'فخاخي: إيه اللي بيوقعني عادةً', q: 'فخاخي', hint: 'إيه اللي بيوقعني عادةً',
    ex: 'مثلاً: بقول «هخلّص الإيميلات الأول» والصبح كله يروح فيها، ولو سهرت الخميس الجمعة بتبوظ.', max: 350 },
  { key: 'tried', head: 'اللي جرّبته ونفع، واللي ما نفعش', q: 'اللي جرّبته', hint: 'إيه اللي نفع، وإيه اللي ما نفعش',
    ex: 'مثلاً: نفع: أذاكر مع زميل مرتين في الأسبوع. ما نفعش: أصحى ٤ الفجر فجأة من غير ما أظبط نومي.', max: 350 },
  { key: 'fixed', head: 'ظروف ثابتة: أهل، وصحة، وصلاة، والتزامات', q: 'ظروف ثابتة', hint: 'أهل، وصحة، وصلاة، والتزامات',
    ex: 'مثلاً: بوصّل بنتي المدرسة ٧ الصبح، وعندي حساسية صدر بتتعبني في الشتا.', max: 200 },
  // المثال هنا هو الاقتراح نفسه، و«استخدم الاقتراح» بيكتبه في الخانة بدوسة
  { key: 'tone', head: 'إزاي تكلّمني', q: 'إزاي تكلّمني', hint: 'النبرة اللي تناسبك', ex: TONE_SUGGESTION, max: 250, suggest: true },
  { key: 'watch', head: 'حاجة عايزك تراقبها', q: 'حاجة عايزك تراقبها', hint: 'ونبّهني لو ظهرت',
    ex: 'مثلاً: لو نمت أقل من ٦ ساعات ٣ أيام ورا بعض، أو بطّلت أكلّم أهلي.', max: 250 },
];
export const PROFILE_MAX = PROFILE_SECTIONS.reduce((sum, s) => sum + s.max, 0);
const KNOWN = new Set(PROFILE_SECTIONS.map(s => s.key));

function clip(value, max) {
  if (typeof value !== 'string') return '';
  const s = value.replace(/\r\n?/g, '\n').trim().replace(/\n{3,}/g, '\n\n');
  // من غير نص إيموجي في الآخر، زي قصّ الكتابة في buildJournalDigest
  return s.length > max ? s.slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trimEnd() : s;
}

/** الأقسام كلها نصوص منضّفة وفي حدها. أي حاجة مش نص بتبقى فاضية. */
export function normalizeProfile(raw) {
  const src = raw?.sections && typeof raw.sections === 'object' && !Array.isArray(raw.sections) ? raw.sections : {};
  const sections = {};
  for (const s of PROFILE_SECTIONS) sections[s.key] = clip(src[s.key], s.max);
  // 2026-12-18: قسم من نسخة أحدث بيفضل زي ما هو، عشان موبايل لسه على نسخة قديمة مايمسحوش لما يحفظ.
  // مابيظهرش ومابيتبعتش هنا.
  for (const [k, v] of Object.entries(src)) {
    if (!KNOWN.has(k) && /^[a-z]{1,20}$/.test(k) && typeof v === 'string') sections[k] = clip(v, 1000);
  }
  return { sections };
}

/** كام قسم من الـ ٨ مكتوب. */
export function profileFilled(raw) {
  const { sections } = normalizeProfile(raw);
  return PROFILE_SECTIONS.filter(s => sections[s.key]).length;
}

/** بيانات المستند بعد «احفظ». النسخة بتزيد مع كل حفظ، زي الكتابة. */
export function profileDoc(previous, sections, now = Date.now()) {
  return {
    sections: normalizeProfile({ sections: { ...previous?.sections, ...sections } }).sections,
    createdAt: previous?.createdAt ?? now, editedAt: now, revision: (previous?.revision || 0) + 1,
  };
}

const bullet = text => '- ' + text.trim().replace(/\s*\n\s*/g, ' ');

/**
 * النص اللي بيتبعت بالظبط: اللي كتبته بعناوينه وبترتيب الأقسام، وبعده «اللي فاكره عنك»، وبعده المحسوب.
 * أي جزء فاضي مابيظهرش، ولو كله فاضي بيرجع ''.
 */
export function profileText(profile, memoryItems = [], computed = []) {
  const { sections } = normalizeProfile(profile);
  const blocks = [];
  const written = PROFILE_SECTIONS.filter(s => sections[s.key]).map(s => `«${s.head}»\n${sections[s.key]}`);
  if (written.length) blocks.push(['ملفك، إنت كاتبه بنفسك', ...written].join('\n'));
  const notes = (memoryItems || []).map(m => typeof m === 'string' ? m : m?.text)
    .filter(t => typeof t === 'string' && t.trim()).map(bullet);
  if (notes.length) blocks.push(['اللي فاكره عنك (وافقت عليه)', ...notes].join('\n'));
  const facts = (computed || []).filter(t => typeof t === 'string' && t.trim()).map(bullet);
  if (facts.length) blocks.push(['من بياناتك في التطبيق', ...facts].join('\n'));
  return blocks.join('\n\n');
}

const num = v => String(Math.round((+v || 0) * 10) / 10);
// 2026-12-18: نفس قاعدة «اللي في بالي»: الفلوس مابتتبعتش من هنا، لا مشروع هدفه مالي ولا تحدّي مصروف أو دخل
const MONEY_CHALLENGE = new Set(['spend', 'income']);

/**
 * سطور من بيانات التطبيق، بتتحسب وقت الإرسال ومابتتحفظش: جملتك، وأدوارك، والمشاريع الشغّالة،
 * وتحدّي الفترة، والمطلوب كل يوم.
 * input: { settings, goals, tasks, periods, metrics, days, today }
 */
export function computedProfileLines({ settings, goals = [], tasks = [], periods = [], metrics = [], days = [], today } = {}) {
  const cfg = normalizeSettings(settings);
  const day = today || dayKeyAt(new Date(), cfg.dayStart);
  const lines = [];
  if (cfg.lifeIntro) lines.push(`جملتك: ${cfg.lifeIntro}`);
  const roles = cfg.lifeAreas.filter(a => a.roles?.length).map(a => `${a.roles.join('، ')} في «${a.name}»`);
  if (roles.length) lines.push(`أدوارك: ${roles.join('؛ ')}`);
  const active = (goals || []).filter(g => itemKind(g) === 'project' && itemStatus(g) === 'active' && journalPlanProject(g, g));
  if (active.length) {
    const pace = new Map(projectsPace(active, tasks, day, periods, { days, settings: cfg, metrics }).map(p => [String(p.id), p]));
    for (const g of active) {
      const p = pace.get(String(g.id));
      const unit = p?.kind === 'num' && p.unit ? ' ' + p.unit : '';
      const facts = [p?.total ? `خلّص ${num(p.cur)} من ${num(p.total)}${unit}` : '', g.to ? `معاده ${g.to}` : ''].filter(Boolean);
      lines.push(`مشروع شغّال: ${g.t}${facts.length ? '، ' + facts.join('، ') : ''}`);
    }
  }
  const period = periodOf(periods, day);
  const ev = period?.goal ? evalPeriodGoal(period, { days, metrics, goals, tasks, today: day, settings: cfg }) : null;
  if (ev && !MONEY_CHALLENGE.has(ev.source)) {
    lines.push(`تحدّي الفترة${period.name ? ` «${period.name}»` : ''} (${period.from} لـ ${period.to}): ${ev.title}، `
      + `وصلت ${num(ev.cur)} من ${num(ev.target)}${ev.unit ? ' ' + ev.unit : ''}`);
  }
  lines.push(`المطلوب كل يوم: نوم ${num(cfg.sleepTarget)} ساعة، وشغل ${num(cfg.workTarget)} ساعة منها تركيز عميق ${num(cfg.deepTarget)}، `
    + `والشاشة سقفها ${num(cfg.screenLimit)} ساعة، وميعاد الصحيان ${cfg.sleepWake}`);
  return lines;
}
