// logic.js — حسابات ورقة اليوم. دوال من غير واجهة ومن غير تخزين، عشان تتختبر لوحدها (tests/logic.test.js).

import { isJournalId } from './journal.js';

const AR = '٠١٢٣٤٥٦٧٨٩';
const FA = '۰۱۲۳۴۵۶۷۸۹';

export const PRAYERS = [
  ['fajr', 'فجر'],
  ['dhuhr', 'ضهر'],
  ['asr', 'عصر'],
  ['maghrib', 'مغرب'],
  ['isha', 'عشاء'],
];

export const KHUSHU_LABELS = [
  '',
  'سريع / مشتت',
  'حاضر جزئياً',
  'تركيز متوسط',
  'خشوع واستعداد جيد',
  'خشوع واستعداد كامل',
];

export const SLEEP_QUAL = [
  ['fresh', 'فايق'],
  ['ok', 'عادي'],
  ['tired', 'مكسّر'],
];
export const NAP_OPTS = [
  ['0', 'مفيش'],
  ['20', '٢٠د'],
  ['45', '٤٥د'],
  ['60', 'ساعة+'],
];
// كلمة المزاج في «قفلة اليوم»: صفين، الكويس الأول وبعده التقيل، كل صف ٥ تحت أرقام المزاج (2026-12-08: كانوا ٥ بس)
export const MOOD_TAGS = ['مبسوط', 'هادي', 'مركّز', 'متحمس', 'راضي', 'تعبان', 'زهقان', 'مضغوط', 'مشتت', 'متضايق'];
export const STRESS_OPTS = [
  ['none', 'لا'],
  ['mild', 'خفيف'],
  ['high', 'عالي'],
];
export const POST_REASONS = ['تعب', 'تشتيت', 'مفيش وقت', 'مش واضح أبدأ منين', 'مماطلة'];
export const TASK_CATS = ['شغل', 'تعلم', 'صحة', 'دين', 'شخصي'];
export const INC_CATS = ['راتب', 'فريلانس', 'مشروع', 'هدية', 'تاني'];
export const TIME_CAT_COLORS = ['sleep', 'work', 'learn', 'move', 'health', 'deen', 'rest', 'distract'];

export const PERIOD_GOAL_KINDS = [
  ['build', 'اكتساب عادة', 'check'],
  ['quit', 'إزالة عادة', 'alert'],
  ['project', 'مشروع تخلّصه', 'tasks'],
  ['target', 'رقم توصله أو سقف', 'target'],
];

const DEFAULT_HABIT_LIST = [
  { k: 'wird', n: 'الورد', g: 'deen', on: true, numK: 'wirdp', numU: 'صفحة', chips: [2, 5, 10, 20] },
  { k: 'azkm', n: 'أذكار الصبح', g: 'deen', on: true },
  { k: 'azke', n: 'أذكار المسا', g: 'deen', on: true },
  { k: 'ex', n: 'تمارين', g: 'health', on: true, workout: true, numK: 'exm', numU: 'دقيقة', chips: [15, 30, 45, 60] },
  { k: 'selfcare', n: 'حفاظ على النفس', g: 'health', on: true },
  { k: 'eng', n: 'إنجليزي', g: 'growth', on: true, numK: 'engm', numU: 'دقيقة', chips: [15, 30, 45, 60] },
  { k: 'read', n: 'قراءة', g: 'growth', on: true, numK: 'readp', numU: 'صفحة', chips: [5, 10, 20, 30] },
  { k: 'tech', n: 'تعلم تقني', g: 'growth', on: true, numK: 'techm', numU: 'دقيقة', chips: [30, 45, 60, 90] },
];

const DEFAULT_HABIT_GROUP_LIST = [
  { id: 'deen', name: 'الدين والروح', icon: 'star', withSalah: true },
  { id: 'health', name: 'الصحة والجسم', icon: 'heart' },
  { id: 'growth', name: 'التعلم والتطوير', icon: 'book' },
];

const DEFAULT_TIME_CAT_LIST = [
  { id: 'sleep', name: 'نوم', icon: 'moon', color: 'sleep', on: true },
  { id: 'work', name: 'شغل', icon: 'brief', color: 'work', on: true },
  { id: 'learn', name: 'تعلم', icon: 'book', color: 'learn', on: true },
  { id: 'move', name: 'مواصلات', icon: 'move', color: 'move', on: true },
  { id: 'health', name: 'صحة', icon: 'heart', color: 'health', on: true },
  { id: 'deen', name: 'دين', icon: 'star', color: 'deen', on: true },
  { id: 'rest', name: 'راحة', icon: 'rest', color: 'rest', on: true },
  { id: 'distract', name: 'تشتيت', icon: 'distract', color: 'distract', on: true },
];

const LEGACY_TIME_CATS = [
  { id: 'life', name: 'علاقات', icon: 'home', color: 'life', on: false },
];

const LEGACY_HABIT_LABELS = {
  fajr: 'الفجر', walk: 'مشي', meals: 'أكل منتظم', nojunk: 'بلا جانك', said: 'قلت اللي حسيته', wed: 'الفرح/الشقة',
};

export const DEFAULT_LIFE_AREAS = [
  { id: 'work',   name: 'شغل',    icon: 'brief', note: '' },
  { id: 'deen',   name: 'ديني',   icon: 'star',  note: '' },
  { id: 'health', name: 'صحة',    icon: 'heart', note: '' },
  { id: 'life',   name: 'علاقات', icon: 'users', note: '' },
  { id: 'growth', name: 'تعلم',   icon: 'book',  note: '' },
];

export const TODAY_TASK_LIMIT = 3;
/** المشاريع الشغّالة في نفس الوقت (CONTEXT.md: «مشروع شغّال»). كانت ١ لحد 2026-11-29. */
export const ACTIVE_PROJECT_LIMIT = 3;

export const EXP_CATS = ['أكل', 'مواصلات', 'بيت', 'شخصي', 'شغل', 'صحة', 'تعلم', 'اشتراكات'];
export const IDEA_CATS = ['مشروع', 'شغل', 'شخصي', 'تعلم', 'تاني'];

export const STAR_DUE = { sleep: 0, habits: 0, work: 2, money: 2, screen: 3, mood: 3, post: 3, top: 3 };

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DEFAULT_NOTIFY = {
  tasksPin: false,
  morning: '08:30',
  evening: '22:00',
  haptic: true,
  tz: 'Africa/Cairo',
};

/** الإعدادات الافتراضية لكل المتغيرات القابلة للتخصيص (تتحفظ في list/settings). */
export const DEFAULT_SETTINGS = {
  dayStart: 4,
  sleepTarget: 7.5,
  // أقصى نوم في اليوم كله (الليل + النوم التاني). أكتر منه يبقى فيه خلل، زي القليل بالظبط
  sleepMax: 9,
  sleepBed: '23:00', // كان ٢٣:٣٠، ومع ٦:٣٠ يبقى ٧ ساعات بس والمطلوب ٧:٣٠ (settingsConflicts)
  sleepWake: '06:30',
  workTarget: 7,
  deepTarget: 3,
  screenLimit: 3,
  budget: 0,
  // «يوم من عمرك» (worth.js): تاريخ ميلادك بيتكتب بإيدك مرة واحدة، والعدّ لحد السن اللي تختارها
  born: '',
  lifeTo: 30,
  lifeOn: true,
  projects: [],
  habits: DEFAULT_HABIT_LIST,
  habitGroups: DEFAULT_HABIT_GROUP_LIST,
  lifeAreas: DEFAULT_LIFE_AREAS,
  timeCats: DEFAULT_TIME_CAT_LIST,
  expCats: EXP_CATS,
  ideaCats: IDEA_CATS,
  stars: Object.fromEntries(Object.entries(STAR_DUE).map(([k, due]) => [k, { on: true, due }])),
  notify: { ...DEFAULT_NOTIFY },
};

/** يطبّع الإعدادات ويملا أي قيمة ناقصة من الافتراضي بأمان. */
/**
 * «خطتك» في «حالتي»: لكل حالة (low / dist / upset) قايمة «هعمل إيه». null يعني لسه ماعدّلتهاش،
 * فالقايمة الجاهزة (DEFAULT_PLAYS في state.js) هي اللي بتطلع. والقايمة الفاضية معناها إنك شلت كل حاجة.
 */
function cleanPlays(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const k of ['low', 'dist', 'upset']) {
    if (!Array.isArray(raw[k])) continue;
    out[k] = [...new Set(raw[k].map((x) => String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, 80)).filter(Boolean))].slice(0, 8);
  }
  return Object.keys(out).length ? out : null;
}

export function lifeRoles(values) {
  if (!Array.isArray(values)) return [];
  return values.filter(v => typeof v === 'string').map(v => v.trim().slice(0, 60).trimEnd()).filter(Boolean).slice(0, 5);
}

export function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const dayStart = [3, 4, 5].includes(+s.dayStart) ? +s.dayStart : DEFAULT_SETTINGS.dayStart;
  const stars = {};
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS.stars)) {
    const cur = s.stars?.[k];
    stars[k] = {
      on: cur?.on !== undefined ? !!cur.on : def.on,
      due: [0, 1, 2, 3].includes(+cur?.due) ? +cur.due : def.due,
    };
  }
  const habits = Array.isArray(s.habits) && s.habits.length ? s.habits : DEFAULT_HABIT_LIST;
  const habitGroups = Array.isArray(s.habitGroups) && s.habitGroups.length ? s.habitGroups : DEFAULT_HABIT_GROUP_LIST;
  const cleanAreas = Array.isArray(s.lifeAreas)
    ? s.lifeAreas
      .filter((a) => a && typeof a.id === 'string' && a.id.trim() && typeof a.name === 'string' && a.name.trim())
      .map((a) => {
        const roles = lifeRoles(a.roles);
        return {
          id: a.id.trim(),
          name: a.name.trim(),
          icon: a.icon || 'target',
          ...(roles.length ? { roles } : {}),
          ...(typeof a.monthGoal === 'string' && a.monthGoal.trim() && /^\d{4}-\d{2}$/.test(a.month)
            ? { monthGoal: a.monthGoal.trim().slice(0, 180), month: a.month } : {}),
          ...(a.note && String(a.note).trim() ? { note: String(a.note).trim() } : {}),
        };
      })
    : [];
  const lifeAreas = cleanAreas.length ? cleanAreas : DEFAULT_LIFE_AREAS;
  // اللون بيتكتب جوه class، فلازم يبقى واحد من الألوان المعروفة
  const timeCats = (Array.isArray(s.timeCats) && s.timeCats.length ? s.timeCats : DEFAULT_TIME_CAT_LIST).map((c) => (
    TIME_CAT_COLORS.includes(c?.color) || !c ? c : { ...c, color: TIME_CAT_COLORS.includes(c.id) ? c.id : 'rest' }));
  const expCats = Array.isArray(s.expCats) && s.expCats.length ? s.expCats : EXP_CATS;
  const ideaCats = Array.isArray(s.ideaCats) && s.ideaCats.length ? s.ideaCats : IDEA_CATS;
  const projects = Array.isArray(s.projects) ? s.projects.filter((x) => typeof x === 'string' && x.trim()) : [];
  const rn = s.notify && typeof s.notify === 'object' ? s.notify : {};
  const optTime = (v, def) => (v === '' || v === null ? '' : (typeof v === 'string' && HHMM_RE.test(v) ? v : def));
  const notify = {
    tasksPin: rn.tasksPin !== undefined ? !!rn.tasksPin : DEFAULT_NOTIFY.tasksPin,
    morning: optTime(rn.morning, DEFAULT_NOTIFY.morning),
    evening: optTime(rn.evening, DEFAULT_NOTIFY.evening),
    // تنبيهات السطر. اللي كان قافل ملخص الصبح أو تذكير القفلة بيفضل قافلهم
    line: rn.line !== undefined ? !!rn.line : rn.morning !== '',
    mid: rn.mid !== undefined ? !!rn.mid : true,
    close: rn.close !== undefined ? !!rn.close : rn.evening !== '',
    haptic: rn.haptic !== undefined ? !!rn.haptic : DEFAULT_NOTIFY.haptic,
    tz: typeof rn.tz === 'string' && rn.tz.trim() ? rn.tz.trim() : DEFAULT_NOTIFY.tz,
  };
  const sleepTarget = +s.sleepTarget > 0 ? +s.sleepTarget : DEFAULT_SETTINGS.sleepTarget;
  return {
    dayStart,
    sleepTarget,
    // الحد لازم يبقى فوق المطلوب، وإلا يرجع ٩ (أو ساعة فوق المطلوب لو المطلوب نفسه ٩ أو أكتر)
    sleepMax: +s.sleepMax > sleepTarget ? +s.sleepMax : Math.max(DEFAULT_SETTINGS.sleepMax, sleepTarget + 1),
    sleepBed: typeof s.sleepBed === 'string' && HHMM_RE.test(s.sleepBed) ? s.sleepBed : DEFAULT_SETTINGS.sleepBed,
    sleepWake: typeof s.sleepWake === 'string' && HHMM_RE.test(s.sleepWake) ? s.sleepWake : DEFAULT_SETTINGS.sleepWake,
    workTarget: +s.workTarget > 0 ? +s.workTarget : DEFAULT_SETTINGS.workTarget,
    deepTarget: +s.deepTarget > 0 ? +s.deepTarget : DEFAULT_SETTINGS.deepTarget,
    screenLimit: +s.screenLimit > 0 ? +s.screenLimit : DEFAULT_SETTINGS.screenLimit,
    budget: +s.budget >= 0 ? +s.budget : 0,
    born: validDay(s.born) && s.born >= '1900-01-01' ? s.born : '',
    lifeTo: Number.isInteger(+s.lifeTo) && +s.lifeTo >= 10 && +s.lifeTo <= 100 ? +s.lifeTo : DEFAULT_SETTINGS.lifeTo,
    lifeOn: s.lifeOn !== undefined ? !!s.lifeOn : DEFAULT_SETTINGS.lifeOn,
    projects,
    habits,
    habitGroups,
    lifeAreas,
    lifeIntro: typeof s.lifeIntro === 'string' ? s.lifeIntro.trim().slice(0, 300).trimEnd() : '',
    timeCats,
    expCats,
    ideaCats,
    stars,
    notify,
    plays: cleanPlays(s.plays),
  };
}

/**
 * الإعدادات اللي بتناقض بعض: الهدف بيبقى مستحيل، فكل يوم يطلع «أقل من المطلوب» حتى لو مشيت على خطتك بالظبط.
 * كل واحدة { id, msg, fixes: [{ k, v, label }] }، والـ fixes زراير بتصلّح الإعداد بدوسة. التطبيق مابيصلّحش لوحده: إنت اللي تختار.
 * - sleep: الوقت من ميعاد النوم لميعاد الصحيان أقل من المطلوب من النوم.
 * - deep: التركيز العميق المطلوب أكتر من الشغل كله (التركيز جزء من الشغل).
 */
export function settingsConflicts(settings) {
  const cfg = normalizeSettings(settings);
  const out = [];
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const win = sleepMinutes(cfg.sleepBed, cfg.sleepWake);
  const goal = Math.round(cfg.sleepTarget * 60);
  if (win != null && win < goal) {
    const bed = hhmm((mins(cfg.sleepWake) - goal + 1440) % 1440);
    out.push({
      id: 'sleep',
      msg: `من ${fmt12(cfg.sleepBed)} لـ ${fmt12(cfg.sleepWake)} = ${fmtHM(win)} بس، والمطلوب من النوم ${fmtHM(goal)}. كده مش هتوصل للمطلوب ولا يوم، حتى لو نمت في ميعادك بالظبط.`,
      fixes: [
        { k: 'sleepBed', v: bed, label: `نام ${fmt12(bed)}` },
        { k: 'sleepTarget', v: Math.round((win / 60) * 100) / 100, label: `خلّي المطلوب ${fmtHM(win)}` },
      ],
    });
  }
  if (cfg.deepTarget > cfg.workTarget) {
    out.push({
      id: 'deep',
      msg: `التركيز العميق المطلوب ${fmtNum(cfg.deepTarget)} س، وده أكتر من الشغل كله (${fmtNum(cfg.workTarget)} س). والتركيز جزء من الشغل، فمش هيتحقق.`,
      fixes: [{ k: 'deepTarget', v: cfg.workTarget, label: `خلّي التركيز ${fmtNum(cfg.workTarget)} س` }],
    });
  }
  return out;
}

export const HABITS = DEFAULT_HABIT_LIST.map((h) => [h.k, h.n]);
export const HABIT_GROUPS = DEFAULT_HABIT_GROUP_LIST.map((g) => ({
  ...g,
  keys: DEFAULT_HABIT_LIST.filter((h) => h.g === g.id).map((h) => h.k),
}));
export const TIME_CATS = DEFAULT_TIME_CAT_LIST;

export function activeHabits(settings) {
  return normalizeSettings(settings).habits.filter((h) => h.on !== false);
}
function sortHabitsByRem(hs, dayStart = DAY_START) {
  const startMin = (dayStart || DAY_START) * 60;
  const rank = (h) => {
    const m = mins(h.rem);
    return m == null ? 9999 : ((m - startMin + 1440) % 1440);
  };
  return [...hs].sort((a, b) => rank(a) - rank(b));
}
/** أيقونة العادة في بلاطتها (اسم من ICO في ui.js): أيقونتها لو ليها، وبعدين الافتراضية، وبعدين أيقونة ركنها. */
const HABIT_ICONS = { wird: 'quran', azkm: 'sun', azke: 'moon', ex: 'dumbbell', selfcare: 'heart', eng: 'chat', read: 'book', tech: 'code' };
export function habitIcon(h, group) {
  return h?.icon || HABIT_ICONS[h?.k] || group?.icon || 'check';
}

export function activeHabitGroups(settings) {
  const cfg = normalizeSettings(settings);
  const hs = sortHabitsByRem(cfg.habits.filter((h) => h.on !== false), cfg.dayStart);
  const seen = new Set();
  const base = cfg.habitGroups.map((g) => {
    seen.add(g.id);
    const items = hs.filter((h) => h.g === g.id);
    return {
      ...g,
      items,
      keys: items.map((h) => h.k),
    };
  });
  for (const a of cfg.lifeAreas || []) {
    if (seen.has(a.id)) continue;
    const items = hs.filter((h) => h.g === a.id);
    if (items.length) {
      seen.add(a.id);
      base.push({ id: a.id, name: a.name, icon: a.icon || 'target', items, keys: items.map((h) => h.k) });
    }
  }
  return base.filter((g) => g.keys.length || g.withSalah);
}
/**
 * مجموعات العادات في «اليوم» على حسب المجال (2026-12-08): g بتاع العادة هو رقم مجالها،
 * فالمجموعة بتاخد اسم المجال وأيقونته وترتيبه من «الخطة ← المجالات». والمجموعة اللي مش مجال بتفضل باسمها وفي الآخر.
 */
export function habitAreaGroups(settings) {
  const cfg = normalizeSettings(settings);
  const areas = cfg.lifeAreas || [];
  const at = (id) => { const i = areas.findIndex((a) => a.id === id); return i < 0 ? areas.length : i; };
  return activeHabitGroups(cfg)
    .filter((g) => g.items.length)
    .map((g) => {
      const a = areas.find((x) => x.id === g.id);
      return a ? { ...g, name: a.name, icon: a.icon || g.icon } : g;
    })
    .sort((x, y) => at(x.id) - at(y.id));
}
export function allHabitLabel(k, settings) {
  const found = normalizeSettings(settings).habits.find((h) => h.k === k);
  return found?.n || LEGACY_HABIT_LABELS[k] || k;
}
export function activeTimeCats(settings) {
  return normalizeSettings(settings).timeCats.filter((c) => c.on !== false);
}
export function allTimeCatMap(settings) {
  const m = new Map();
  for (const c of LEGACY_TIME_CATS) m.set(c.id, c);
  for (const c of DEFAULT_TIME_CAT_LIST) m.set(c.id, c);
  for (const c of normalizeSettings(settings).timeCats) m.set(c.id, { color: c.id, ...c });
  return m;
}

/** الفترات الأربعة حسب ساعة بداية اليوم (٣ أو ٤ أو ٥ الفجر). */
export function periodsFor(dayStart = 4) {
  const ds = [3, 4, 5].includes(+dayStart) ? +dayStart : 4;
  return [
    ['p1', 'بعد الفجر', `من ${arDigits(ds)} الفجر لـ ١٢ الضهر`],
    ['p2', 'بعد الضهر', 'من ١٢ لـ ٥ العصر'],
    ['p3', 'بعد المغرب', 'من ٥ لـ ٩ بالليل'],
    ['p4', 'قبل النوم', 'بعد ٩ بالليل'],
  ];
}
export function periodHoursFor(dayStart = 4) {
  const ds = [3, 4, 5].includes(+dayStart) ? +dayStart : 4;
  const p1 = Array.from({ length: 12 - ds }, (_, i) => ds + i);
  const p4Late = Array.from({ length: ds }, (_, i) => i);
  return [p1, [12, 13, 14, 15, 16], [17, 18, 19, 20], [21, 22, 23, ...p4Late]];
}
export function dayHoursFor(dayStart = 4) {
  return periodHoursFor(dayStart).flat();
}

export const PERIODS = periodsFor(4);
export const PERIOD_HOURS = periodHoursFor(4);
export const DAY_HOURS = PERIOD_HOURS.flat();

// ---------- الأرقام ----------

/** أي أرقام عربي أو فارسي → إنجليزي، والفاصلة العشرية العربي → نقطة. */
export function toEn(s) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => AR.indexOf(d))
    .replace(/[۰-۹]/g, (d) => FA.indexOf(d))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',') // زي الفاصلة الإنجليزي تحت: ١٢٬٥٠٠ ألوف، و١٢٬٥٠ كسر (كانت بتبقى ١٢٥٠)
    .replace(/−/g, '-')
    .replace(/(\d),(?=\d{3}(?:,|\.|\D|$))/g, '$1') // 1,250,000 = مليون ومتين وخمسين ألف
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2'); // 2,5 = اتنين ونص
}

/** يحوّل الأرقام الإنجليزي اللي في نص لعربي، من غير ما يلمس أي حاجة تانية. */
export function arDigits(s) {
  return String(s ?? '').replace(/\d/g, (d) => AR[d]);
}

/** رقم عام للعرض. */
export function fmtNum(n) {
  const r = Math.round((+n || 0) * 10) / 10;
  return r.toLocaleString('ar-EG', { maximumFractionDigits: 1 });
}
/** مبالغ مالية، بمنزلتين عند وجود قروش. */
export function fmtMoney(n) {
  const r = Math.round((+n || 0) * 100) / 100;
  return r.toLocaleString('ar-EG', { maximumFractionDigits: 2 });
}
const cents = n => Math.round((+n || 0) * 100);

/**
 * رقم مختصر للأعمدة الضيقة (ملخص الفلوس): لحد ٩٩٬٩٩٩ زي ما هو، وبعدها «١٥٠ ألف» و«١٫٤ مليون».
 * الرقم عمره ما يتقص بـ «…»: «…٦١٬٣٨٢» كانت بتتقري ٦١ ألف وهي ١٫٣٦ مليون (2026-12-07).
 */
export function fmtShort(n) {
  const v = +n || 0;
  const a = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  if (a < 100000) return sign + fmtMoney(a);
  if (a < 1e6) return `${sign}${fmtNum(Math.round(a / 1000))} ألف`;
  if (a < 1e9) return `${sign}${fmtNum(a / 1e6)} مليون`;
  return `${sign}${fmtNum(a / 1e9)} مليار`;
}

/** خانة رقم: يقبل عربي وإنجليزي ويرجّع رقم، أو '' لو مش رقم. */
export function readNumber(s) {
  const t = toEn(s).trim().replace(/^(-?\d+)،(\d+)$/, '$1.$2'); // ٧٢،٥
  if (t === '') return '';
  const n = Number(t);
  return Number.isFinite(n) ? n : '';
}

/** رقم مالي صالح للقروش. يرجع قيمة فارغة لو فيه كسر قرش أو تنسيق ملتبس. */
export function readMoney(value) {
  const text = toEn(value).trim();
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) return '';
  const amount = Number(text);
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : '';
}

// ---------- التواريخ ----------
export function keyOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** اليوم بيبدأ ٤ الفجر افتراضياً (قابل للتغيير من الإعدادات: ٣ أو ٤ أو ٥). */
export const DAY_START = 4;
/** مفتاح اليوم المنطقي لوقت معيّن (Date أو timestamp). الساعة ١:٤٠ يوم ٢١ ← '…-20'. */
export function dayKeyAt(when = new Date(), startHour = DAY_START) {
  const d = new Date(when);
  if (d.getHours() < startHour) d.setDate(d.getDate() - 1);
  return keyOf(d);
}
/** اليوم اللي كان «النهارده» لسه مفتوح، والنهارده بقى يوم تاني؟ يوم فات فتحته بإيدك (live فاضي) مابيتغيّرش. */
export const dayMovedOn = (cur, live, today) => !!live && cur === live && cur < today;
export function addDays(key, n) {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + n);
  return keyOf(d);
}
export function dateTitle(key) {
  return new Date(`${key}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
}
export function dayRel(key, today) {
  if (key === today) return 'النهارده';
  return key < today ? 'يوم فات' : 'يوم جاي';
}

/** الفترة حسب الساعة وبداية اليوم: ds–١٢ بعد الفجر، ١٢–٥ بعد الضهر، ٥–٩ بعد المغرب، وغير كده قبل النوم. */
export function periodIndex(hour, dayStart = DAY_START) {
  const ds = [3, 4, 5].includes(+dayStart) ? +dayStart : DAY_START;
  if (hour >= ds && hour < 12) return 0;
  if (hour >= 12 && hour < 17) return 1;
  if (hour >= 17 && hour < 21) return 2;
  return 3;
}

/** الفترة i في اليوم المفتوح: 'past' فاتت، 'now' إنت فيها دلوقتي، 'future' لسه. */
export function periodPhase(i, cur, today, hour, dayStart = DAY_START) {
  if (cur < today) return 'past';
  if (cur > today) return 'future';
  const n = periodIndex(hour, dayStart);
  if (i === n) return 'now';
  return i < n ? 'past' : 'future';
}

// ---------- الوقت والنوم ----------
export function mins(s) {
  const m = /^(\d{1,2}):(\d{2})/.exec(toEn(s || '').trim());
  return m ? (+m[1]) * 60 + (+m[2]) : null;
}
/** مدة النوم بالدقايق = (صحيت − نمت + ١٤٤٠) % ١٤٤٠، فبتمشي صح مع النوم بعد نص الليل. */
export function sleepMinutes(sleep, wake) {
  const s = mins(sleep);
  const w = mins(wake);
  return s == null || w == null ? null : (w - s + 1440) % 1440;
}
/** ٤٣٠ → "٧:١٠" */
export function fmtHM(m) {
  return arDigits(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
}
/** "00:40" → "١٢:٤٠" ، "19:05" → "٧:٠٥" */
export function fmt12(s) {
  const m = mins(s);
  if (m == null) return '';
  const h = Math.floor(m / 60) % 12 || 12;
  return arDigits(`${h}:${String(m % 60).padStart(2, '0')}`);
}

// ---------- التقييمات والعادات والصلوات ----------
/** حاجة من ٣ (زي «إرهاق غير معتاد»): فاضية ← تم ← جزئي ← فاضية. القيم: 0 لا، 1 جزئي، 2 تم. */
export const cycleTri = (v) => [2, 0, 1][v || 0];
/**
 * «لأ» في العادة: قلت إنك معملتهاش، وده غير الفاضية اللي ماتسجلتش (نسيت، أو لسه).
 * القيم: 2 تم، 1 جزئي، -1 لأ، والفاضي (أو 0 القديمة) = ماتسجلتش.
 */
export const HABIT_NO = -1;
/** الدوس على العادة: فاضية ← تم ← جزئي ← لأ ← فاضية. */
export function cycleHabit(v) {
  const n = +v || 0;
  if (n === 2) return 1;
  if (n === 1) return HABIT_NO;
  if (n === HABIT_NO) return '';
  return 2;
}
/** العادات المفعّلة اللي لسه ماتسجلتش خالص (لا تم ولا جزئي ولا لأ). */
export function habitsUnlogged(day, settings) {
  return activeHabits(settings).filter((h) => !has(day?.[h.k]));
}
/** كام عادة اتقال عليها «لأ». */
export function habitsNo(day, settings) {
  return activeHabits(settings).filter((h) => +day?.[h.k] === HABIT_NO).length;
}
/** العدد من ٥: الدوس على رقم بيختار لحد الرقم ده، وعلى نفس الرقم تاني بيقلّل واحد. */
export const rateTap = (cur, v) => ((cur || 0) === v ? v - 1 : v);
/** التقييم ١–٥ (المزاج والطاقة): المختار رقم واحد، ونفس الرقم تاني بيمسحه (''). نفس القيم في البيانات. */
export const rateSet = (cur, v) => (+cur === v ? '' : v);

/** حالة الصلوات الـ ٥ بالاسم من اليوم، مع التوافق الكامل مع بيانات salah/fajr القديمة. */
export function prayersState(day = {}) {
  if (day?.prayers && typeof day.prayers === 'object') {
    return Object.fromEntries(PRAYERS.map(([k]) => [k, !!day.prayers[k]]));
  }
  const out = Object.fromEntries(PRAYERS.map(([k]) => [k, false]));
  const n = Math.max(0, Math.min(5, +day?.salah || 0));
  if (n > 0) {
    for (let i = 0; i < n; i += 1) out[PRAYERS[i][0]] = true;
  } else if (day?.fajr === 2) {
    out.fajr = true;
  }
  return out;
}

/** يبدّل صلاة واحدة بالاسم ويرجّع القيم المتزامنة لـ prayers و salah و fajr. */
export function togglePrayer(day = {}, key) {
  const next = prayersState(day);
  if (!(key in next)) return null;
  next[key] = !next[key];
  const salah = PRAYERS.filter(([k]) => next[k]).length;
  const fajr = next.fajr ? 2 : 0;
  return {
    prayers: salah ? next : '',
    salah: salah || '',
    fajr: fajr || '',
  };
}

/** تقييم الخشوع والاستعداد لكل صلاة (٠ = غير مقيمة/لم تُسجَّل، ١–٥ = الدرجة) + العدد والمتوسط. */
export function prayerSummary(day = {}) {
  const prayed = prayersState(day);
  const scores = {};
  let sum = 0;
  let ratedCount = 0;
  for (const [k] of PRAYERS) {
    const raw = day?.prayers?.[k];
    const sc = typeof raw === 'number' && raw >= 1 && raw <= 5 ? Math.round(raw) : 0;
    scores[k] = sc;
    if (sc > 0) {
      sum += sc;
      ratedCount += 1;
    }
  }
  const count = PRAYERS.filter(([k]) => prayed[k]).length;
  const avg = ratedCount ? Math.round((sum / ratedCount) * 10) / 10 : null;
  return { prayed, scores, count, ratedCount, avg };
}

/** يضبط تقييم صلاة معيّنة (١–٥ للخشوع والاستعداد، أو ٠ لمسحها) ويحافظ على تقييم باقي الصلوات وتزامن salah و fajr. */
export function setPrayerScore(day = {}, key, score) {
  if (!PRAYERS.some(([k]) => k === key)) return null;
  const base = prayersState(day);
  const next = {};
  for (const [k] of PRAYERS) {
    const raw = day?.prayers?.[k];
    if (typeof raw === 'number' && raw >= 1 && raw <= 5) next[k] = Math.round(raw);
    else next[k] = !!base[k];
  }
  const n = Math.round(+score || 0);
  next[key] = n >= 1 && n <= 5 ? n : false;
  const salah = PRAYERS.filter(([k]) => !!next[k]).length;
  const fajr = next.fajr ? 2 : 0;
  return {
    prayers: salah ? next : '',
    salah: salah || '',
    fajr: fajr || '',
  };
}

export function has(v) {
  if (v === undefined || v === null) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.values(v).some(Boolean);
  return v !== 0;
}
export function habitsDone(day, settings) {
  const hs = activeHabits(settings);
  return hs.filter((h) => day?.[h.k] === 2).length;
}

// ---------- تفاصيل العادة (اللي بتتسجل معاها: دقايق التمرين، صفحات الورد…) ----------
/** العادة ليها تفاصيل تتسجل معاها: تمرين، أو رقم بوحدة (صفحة، دقيقة…). */
export function habitHasDetail(h) {
  return !!(h && (h.workout || h.numK || h.numU));
}
/** مفتاح رقم العادة في اليوم، اللي شاشة العادة بتكتب فيه: التمرين دايماً exm. */
export function habitNumKey(h) {
  if (h?.workout) return 'exm';
  return h?.numK || `hn_${h?.k}`;
}
/** تفاصيل العادة اتسجلت؟ التمرين: النوع أو الدقايق أو الأرقام. أي عادة تانية: رقمها. */
export function habitDetailFilled(day, h) {
  if (!habitHasDetail(h)) return false;
  const d = day || {};
  if (h.workout && (has(d.ext) || has(d.exn))) return true;
  return has(d[habitNumKey(h)]);
}
/** الرقم القصير اللي بيتكتب على العادة: «٤٥د»، «١٠ص»، «٣ كوباية». فاضي لو الرقم ماتسجلش. */
export function habitDetailTag(day, h) {
  if (!habitHasDetail(h)) return '';
  const v = day?.[habitNumKey(h)];
  if (!has(v)) return '';
  const n = +toEn(v);
  const txt = Number.isFinite(n) ? fmtNum(n) : String(v).trim();
  const u = h.workout ? 'دقيقة' : (h.numU || '');
  return `${txt}${u === 'دقيقة' ? 'د' : u === 'صفحة' ? 'ص' : u ? ` ${u}` : ''}`;
}
/** أول دوسة على عادة ليها تفاصيل (فاضية ← تم) وتفاصيلها لسه فاضية: وقتها بس تتفتح شاشتها. */
export function habitAsksDetail(day, h, before, after) {
  return habitHasDetail(h) && !has(before) && after === 2 && !habitDetailFilled(day, h);
}

// ---------- الشغل والفلوس ----------
export function workRows(day) {
  return [1, 2, 3, 4]
    .map((i) => ({ p: (day?.[`w${i}p`] || '').trim(), h: +toEn(day?.[`w${i}h`]) || 0 }))
    .filter((r) => r.p || r.h);
}
export function workTotal(day) {
  return workRows(day).reduce((a, r) => a + r.h, 0);
}
export function expTotal(day) {
  return (day?.exp || []).reduce((a, e) => a + cents(e.a), 0) / 100;
}
/** إجمالي الدخل في اليوم: يجمع البنود الجديدة (day.inc) + الخانة القديمة (day.income) للتوافق. */
export function incomeTotal(day = {}) {
  const items = (day?.inc || []).reduce((a, e) => a + cents(e.a), 0);
  return (items + cents(toEn(day?.income))) / 100;
}
/** [['أكل', 75], ['مواصلات', 30]] مترتبة من الأكبر للأصغر. */
export function expByCat(day) {
  const by = Object.create(null);
  for (const e of day?.exp || []) by[e.c] = (by[e.c] || 0) + cents(e.a);
  return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, a]) => [c, a / 100]);
}

/**
 * "٧٥ غدا" → {a:75, w:'غدا'} ، "أوبر 30 ج" → {a:30, w:'أوبر'} ، "١٢٠ جنيه بنزين" → {a:120, w:'بنزين'}
 * أول رقم هو المبلغ، والباقي وصف، ومن غير كلمة ج أو جنيه. لو مفيش رقم أكبر من صفر: null.
 */
export function parseExpense(text) {
  const s = toEn(text).trim();
  const matches = [...s.matchAll(/\d+(?:\.\d+)?/g)];
  if (matches.length !== 1) return null;
  const m = matches[0];
  const a = readMoney(m[0]);
  if (!(a > 0)) return null;
  const rest = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
  if (/[+\-.,]/.test(rest)) return null;
  const w = rest
    .split(/\s+/)
    .filter((t) => t && !/^(ج|ج\.|جم|جنيه|جنية|جنيهات)$/.test(t))
    .join(' ');
  return { a, w };
}

const EXP_GUESS_RULES = [
  ['أكل', ['غدا', 'فطار', 'عشا', 'اكل', 'قهوه', 'شاي', 'كافيه', 'سوبرماركت', 'مطعم', 'ساندوتش', 'عصير', 'ميه', 'خبز', 'عيش', 'فاكهه', 'خضار', 'لحمه', 'فراخ', 'سمك', 'بيتزا', 'شاورما', 'كشري', 'فول', 'طعميه', 'حلويات', 'شوكولاته']],
  ['مواصلات', ['اوبر', 'كريم', 'ديدي', 'اندرايف', 'مترو', 'مواصلات', 'بنزين', 'تاكسي', 'ميكروباص', 'اتوبيس', 'قطر', 'ركنه', 'جراج', 'كارته', 'طريق', 'توصيل', 'مشوار']],
  ['بيت', ['ايجار', 'كهربا', 'غاز', 'مياه', 'نت', 'انترنت', 'بواب', 'صيانه', 'بيت', 'شقه', 'نضافه', 'منظفات', 'اثاث']],
  ['صحة', ['جيم', 'دكتور', 'صيدليه', 'دوا', 'علاج', 'تحليل', 'كشف', 'فيتامين', 'مكمل', 'بروتين', 'اسنان', 'مستشفي', 'صحه']],
  ['تعلم', ['كورس', 'كتاب', 'كتب', 'تعلم', 'دوره', 'محاضره', 'ورشه', 'انجليزي', 'دراسه', 'امتحان', 'شهاده']],
  ['اشتراكات', ['اشتراك', 'باقه', 'شحن', 'رصيد', 'نتفلكس', 'سبوتيفاي', 'يوتيوب', 'كلاود', 'chatgpt', 'claude', 'cursor', 'spotify', 'netflix', 'icloud']],
  ['شغل', ['شغل', 'عميل', 'دومين', 'سيرفر', 'استضافه', 'اعلان', 'تسويق', 'مكتب', 'ادوات', 'بزنس']],
  ['شخصي', ['حلاق', 'لبس', 'هدوم', 'جزمه', 'عطر', 'برفان', 'هديه', 'خروج', 'سينما', 'موبايل', 'اكسسوار']],
];

/** تخمين ذكي لتصنيف المصروف من الوصف؛ يرجّع اسم التصنيف لو موجود في قايمة التصنيفات الحالية، وإلا null. */
export function guessExpCat(text, cats = EXP_CATS) {
  const n = normAr(text);
  if (!n) return null;
  // كلمة كلمة: «ادوات» مش «دوا»، و«مكتب» مش «كتب»، و«نتفلكس» مش «نت»
  const toks = n.split(/[^\p{L}\p{N}]+/u).filter(Boolean).flatMap((x) => [x, x.replace(/^(?:(?:[وفبكل]?ال|لل)(?=..)|[وبل](?=.{4}))/, '')]);
  const hit = (w) => toks.some((x) => x.startsWith(w) && (w.length > 3 || x.length <= w.length + 1));
  for (const [cat, words] of EXP_GUESS_RULES) {
    if (!cats.includes(cat)) continue;
    if (words.some(hit)) return cat;
  }
  return null;
}

// ---------- بنود اليوم (الـ ٨). والأساسي منهم ٥ بس: CORE_KEYS ----------
export const STAR_ITEMS = [
  { k: 'sleep', t: 'النوم', q: 'نمت إمتى وصحيت إمتى؟', done: (d) => has(d.sleep) || has(d.wake) },
  { k: 'screen', t: 'الشاشة', q: 'الـ Screen time كان كام النهارده؟', done: (d) => has(d.screen) },
  { k: 'mood', t: 'المزاج', q: 'مزاجك النهارده من ٥؟', done: (d) => has(d.mood) },
  {
    k: 'habits', t: 'العادات', q: 'عملت إيه من العادات النهارده؟',
    done: (d, cfg) => [...activeHabits(cfg).map((h) => h.k), 'fajr', 'salah', 'prayers'].some((k) => has(d[k])),
  },
  {
    k: 'work', t: 'الشغل', q: 'اشتغلت على إيه وكام ساعة؟',
    done: (d, cfg) => !!d.workOff || [1, 2, 3, 4].some((i) => has(d[`w${i}h`])) || (timeByCat(d, cfg).by.work > 0),
  },
  {
    k: 'money', t: 'الفلوس', q: 'صرفت إيه النهارده؟',
    done: (d) => !!d.noSpend || has(d.exp) || incomeTotal(d) > 0,
  },
  { k: 'post', t: 'قرار وتأجيل', q: 'أجّلت إيه النهارده؟', done: (d) => has(d.post) },
  { k: 'top', t: 'أهم حاجة', q: 'إيه أهم حاجة حصلت النهارده؟', done: (d) => has(d.top) },
];

export function starItemsFor(settings) {
  const cfg = normalizeSettings(settings);
  return STAR_ITEMS
    .filter((s) => cfg.stars[s.k]?.on !== false)
    .map((s) => ({ ...s, due: cfg.stars[s.k]?.due ?? STAR_DUE[s.k] }));
}

export function starState(day, settings) {
  const cfg = normalizeSettings(settings);
  return starItemsFor(cfg).map((s) => ({ ...s, ok: !!s.done(day || {}, cfg) }));
}
export function starCount(day, settings) {
  return starState(day, settings).filter((s) => s.ok).length;
}
export function missingStars(day, settings) {
  return starState(day, settings).filter((s) => !s.ok);
}
/** ١ → "بند واحد" ، ٢ → "بندين" ، ٥ → "٥ بنود" */
export function itemsWord(n) {
  if (n === 1) return 'بند واحد';
  if (n === 2) return 'بندين';
  return `${fmtNum(n)} بنود`;
}

// ---------- ملخص النهارده والأسبوع ----------
/** البنود الناقصة مقسومة: now = وقتها جه، later = لسه. اليوم اللي فات كله now، واليوم الجاي كله later. */
export function starSplit(day, cur, today, hour, settings) {
  const cfg = normalizeSettings(settings);
  const miss = missingStars(day || {}, cfg);
  let n = periodIndex(hour, cfg.dayStart);
  if (cur < today) n = 99;
  else if (cur > today) n = -1;
  return { now: miss.filter((s) => s.due <= n), later: miss.filter((s) => s.due > n) };
}

/** حالة اليوم في شريط الأيام: full = البنود المفعّلة كلها اتسجلت، part = فيه تسجيل، none = مفيش. */
// (من ٢٨ نوفمبر) الحالة والنسبة من الـ ٥ الأساسيين بس (coreItemsFor)، والبنود الزيادة مابتأثرش.
export function dayStatus(d, settings) {
  if (!d || !logged(d)) return 'none';
  const total = coreItemsFor(settings).length;
  if (!total) return 'full';
  return coreMissing(d, settings).length ? 'part' : 'full';
}

/**
 * نسبة الشريط تحت كل يوم (٠ لـ ١٠٠) = الأساسيين اللي اتسجلوا من الأساسيين المفعّلين، يعني ٣ من ٥ = ٦٠.
 * يوم فيه تسجيل ومفيهوش ولا أساسي شريطه فاضي (٠)، بس حالته بتفضل part (فيه تسجيل).
 */
export function dayProgress(d, settings) {
  if (!d || !logged(d)) return 0;
  const total = coreItemsFor(settings).length;
  if (!total) return 100;
  return Math.round(((total - coreMissing(d, settings).length) / total) * 100);
}

/** n مفاتيح لحد endKey، من الأقدم للأحدث (الأقدم بيترسم على اليمين). */
export function weekKeys(endKey, n = 7) {
  return Array.from({ length: n }, (_, i) => addDays(endKey, i - n + 1));
}

/** ٧ أيام الأسبوع الثابت من السبت للجمعة اللي فيه key (السبت الأول على اليمين في RTL). */
export function satWeekKeys(key) {
  const d = new Date(`${key}T12:00:00`);
  const offset = (d.getDay() + 1) % 7; // السبت = ٠، الأحد = ١، … الجمعة = ٦
  const sat = addDays(key, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(sat, i));
}

/** رقم الأسبوع في السنة (بداية الأسبوع من السبت). كل أيام السبت–الجمعة ليهم نفس الرقم. */
export function weekNumber(key) {
  // السنة سنة جمعة الأسبوع: الأسبوع اللي فيه أول يناير كله رقمه واحد، من أول سبته في ديسمبر
  const fri = satWeekKeys(key)[6];
  const jan1 = new Date(`${fri.slice(0, 4)}-01-01T12:00:00`);
  const d = new Date(`${fri}T12:00:00`);
  const jan1Offset = (jan1.getDay() + 1) % 7;
  const doy = Math.round((d - jan1) / 864e5);
  return Math.floor((doy + jan1Offset) / 7) + 1;
}

/** نسبة إنجاز ركن من أركان الحياة: التمام ١ والجزئي ٠٫٥. */
export function habitGroupStats(day = {}, group) {
  const keys = group?.keys || [];
  const done = keys.filter((k) => day[k] === 2).length;
  const part = keys.filter((k) => day[k] === 1).length;
  const total = keys.length;
  const pct = total ? Math.round(((done + part * 0.5) / total) * 100) : 0;
  return { done, part, total, pct };
}

// ---------- سجل الوقت ساعة بساعة (day.hrs) ----------
/** ٩ ← "٩ ص" ، ١٧ ← "٥ م" ، ٠ ← "١٢ ص" */
export function fmtHour(h) {
  const n = ((+h % 24) + 24) % 24;
  return `${fmtNum(n % 12 || 12)} ${n < 12 ? 'ص' : 'م'}`;
}

/** عدد ساعات ورا بعض جوّه نفس اليوم المنطقي من غير ما يلفّ لبكرة. */
export function hourSpan(startHour, count = 1, dayStart = DAY_START) {
  const hours = dayHoursFor(dayStart);
  const i = hours.indexOf(((+startHour % 24) + 24) % 24);
  if (i < 0) return [];
  return hours.slice(i, i + Math.max(1, +count || 1));
}

/**
 * أنصاص ورا بعض من (h, half) جوه نفس اليوم المنطقي من غير ما تلفّ لبكرة: [[h, half], ...].
 * n بالأنصاص: ١ = نص ساعة، ٣ = ساعة ونص.
 */
export function halfSpan(h, half, n = 1, dayStart = DAY_START) {
  const slots = dayHoursFor(dayStart).flatMap((x) => [[x, 0], [x, 1]]);
  const hh = ((+h % 24) + 24) % 24;
  const i = slots.findIndex(([x, y]) => x === hh && y === (half ? 1 : 0));
  if (i < 0) return [];
  return slots.slice(i, i + Math.max(1, +n || 1));
}

/** ١ ← "ساعة" ، ٢ ← "ساعتين" ، ٥ ← "ساعات" */
export function hoursWord(n) {
  if (n === 1) return 'ساعة';
  if (n === 2) return 'ساعتين';
  return n <= 10 ? 'ساعات' : 'ساعة';
}

/** صيغة عربية سليمة للساعات من غير تكرار الرقم في المثنى: ١ ← "ساعة" ، ٢ ← "ساعتين" ، ٣ ← "٣ ساعات" ، ١٢ ← "١٢ ساعة". */
export function fmtHours(n) {
  if (n === 0.5) return 'نص ساعة';
  const whole = Math.floor(n);
  if (n - whole === 0.5) return `${fmtHours(whole)} ونص`;
  if (n === 1) return 'ساعة';
  if (n === 2) return 'ساعتين';
  return `${fmtNum(n)} ${hoursWord(n)}`;
}

/** عدد الساعات المتسجلة "من ٢٤" من غير الصفر العربي اللي شكله نقطة: ٠ ← "لسه"، ٠٫٥ ← "نص"، ٣٫٥ ← "٣٫٥". */
export function loggedNum(n) {
  if (!n) return 'لسه';
  if (n === 0.5) return 'نص';
  return fmtNum(n);
}

// ---------- نص الساعة ----------
// الساعة الكاملة: { c, t }. الساعة المقسومة نصين: { c, t, b: { c, t } }،
// فيها c و t للنص الأول (:٠٠ لـ :٣٠)، و b للنص التاني (:٣٠ لـ :٠٠).
// البيانات القديمة زي ما هي، والنسخة القديمة من التطبيق هتشوف المقسومة ساعة كاملة بمجال النص الأول.

/** نصّين الساعة [الأول، التاني] لو مقسومة، أو null لو ساعة كاملة أو فاضية. */
export function hourHalves(entry) {
  if (!entry || typeof entry !== 'object' || !entry.b || typeof entry.b !== 'object') return null;
  return [{ c: entry.c || '', t: entry.t || '' }, { c: entry.b.c || '', t: entry.b.t || '' }];
}

/** أجزاء الساعة بوزنها: الكاملة [{ c, t, w: 1 }]، والمقسومة نصّين كل واحد w: 0.5. */
export function hourParts(entry) {
  if (!entry || typeof entry !== 'object') return [];
  const halves = hourHalves(entry);
  if (halves) return halves.map((x) => ({ ...x, w: 0.5 }));
  return [{ c: entry.c || '', t: entry.t || '', w: 1 }];
}

/** الساعة اتسجلت كلها؟ الكاملة ليها مجال، والمقسومة نصّيها الاتنين ليهم مجال. */
export function hourDone(entry) {
  const parts = hourParts(entry);
  return parts.length > 0 && parts.every((x) => x.c);
}

/**
 * يبني خانة الساعة من نصّين: لو النصّين زي بعض ترجع ساعة كاملة، ولو فاضيين خالص null (تتمسح).
 * الساعة الكاملة ملاحظتها في النص الأول، فلو الملاحظة في النص التاني بس الساعة بتفضل مقسومة:
 * النص التاني ده بداية جزء جديد، ولو اتنقلت للأول الجزء هيبدأ بدري نص ساعة.
 */
export function packHour(first, second) {
  const a = { c: first?.c || '', t: (first?.t || '').trim() };
  const b = { c: second?.c || '', t: (second?.t || '').trim() };
  const one = (x) => (x.t ? { c: x.c, t: x.t } : { c: x.c });
  if (a.c === b.c && (!b.t || a.t === b.t)) {
    return a.c || a.t ? one(a) : null;
  }
  return { ...one(a), b: one(b) };
}

/**
 * دمج مجال وقت في مجال تاني، في يوم واحد: كل نص ساعة على from يبقى على to، والملاحظات زي ما هي.
 * الساعة المقسومة اللي نصّيها بقوا نفس المجال بترجع ساعة كاملة (packHour).
 * بيرجّع { hrs, n } (n = عدد أنصاص الساعات اللي اتنقلت)، أو null لو اليوم مفيهوش from خالص.
 */
export function mergeCatHrs(hrs, from, to) {
  if (!hrs || typeof hrs !== 'object' || !from || !to || from === to) return null;
  const out = {};
  let n = 0;
  for (const [h, e] of Object.entries(hrs)) {
    const halves = hourHalves(e);
    if (halves) {
      const hit = halves.map((x) => x.c === from);
      n += hit.filter(Boolean).length;
      out[h] = hit.some(Boolean) ? packHour(...halves.map((x, i) => (hit[i] ? { ...x, c: to } : x))) : e;
    } else if (e && typeof e === 'object' && e.c === from) {
      out[h] = { ...e, c: to };
      n += 2;
    } else out[h] = e;
  }
  return n ? { hrs: out, n } : null;
}

/** نصّين الساعة دايماً: المقسومة زي ما هي، والكاملة نصّين بنفس المجال وملاحظتها في النص الأول. */
export function hourSlots(entry) {
  return hourHalves(entry) || [{ c: entry?.c || '', t: entry?.t || '' }, { c: entry?.c || '', t: '' }];
}

/**
 * يغيّر نص واحد من الساعة (0 الأول، 1 التاني). part.c أو part.t لو مش موجودين بيفضلوا زي ما هما.
 * الساعة الكاملة بتتقسم نصّين بنفس المجال، وملاحظتها بتفضل في النص الأول.
 */
export function setHalf(entry, half, part = {}) {
  const halves = hourSlots(entry);
  halves[half] = { c: part.c ?? halves[half].c, t: part.t ?? halves[half].t };
  return packHour(halves[0], halves[1]);
}

/** بنرجّع الخانات اللي العملية غيّرتها بس، وبنوقف لو اتكتب فوقها بعد كده. */
export function undoHours(before, after, current) {
  const out = { ...current };
  for (const h of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (same(before[h], after[h])) continue;
    const a = hourSlots(before[h]), b = hourSlots(after[h]), now = hourSlots(current[h]);
    for (const i of [0, 1]) {
      if (same(a[i], b[i])) continue;
      if (!same(now[i], b[i])) return null;
      now[i] = a[i];
    }
    const restored = packHour(...now);
    if (restored) out[h] = restored;
    else delete out[h];
  }
  return out;
}

/** الساعة كلها (half = null)، أو نص منها (الساعة الكاملة: النص الأول فيه ملاحظتها، والتاني من غير ملاحظة). */
export function hourPartAt(entry, half) {
  if (half == null) return { c: entry?.c || '', t: entry?.t || '' };
  return hourSlots(entry)[half];
}

/** ٧ والنص الأول ← "٧ م" ، ٧ والنص التاني ← "٧:٣٠ م" */
export function fmtHalfHour(h, half) {
  if (!half) return fmtHour(h);
  const n = ((+h % 24) + 24) % 24;
  return `${fmt12(`${n}:30`)} ${n < 12 ? 'ص' : 'م'}`;
}

/** تجميع ساعات اليوم حسب المجال: { total, by, rows: [{ id, name, icon, color, hours }] } مترتبة من الأكبر للأصغر. */
export function timeByCat(day = {}, settings) {
  const cfg = normalizeSettings(settings);
  const catMap = allTimeCatMap(cfg);
  const hours = dayHoursFor(cfg.dayStart);
  const hrs = day?.hrs;
  const by = {};
  let total = 0;
  if (hrs && typeof hrs === 'object') {
    for (const h of hours) {
      for (const { c, w } of hourParts(hrs[String(h)])) {
        if (c && catMap.has(c)) {
          by[c] = (by[c] || 0) + w;
          total += w;
        }
      }
    }
  }
  const order = [...cfg.timeCats.map((c) => c.id), ...LEGACY_TIME_CATS.map((c) => c.id)];
  const idx = (id) => {
    const i = order.indexOf(id);
    return i < 0 ? 999 : i;
  };
  const rows = Object.keys(by)
    .map((id) => ({ ...catMap.get(id), hours: by[id] }))
    .sort((a, b) => b.hours - a.hours || idx(a.id) - idx(b.id));
  return { total, by, rows };
}

/**
 * «الساعات الجاية» في الفترة اللي إنت فيها: أول نص ساعة بعد الساعة الجاية، علشان الفترة تبان لحد
 * الساعة الجاية بس والباقي يتقفل تحت سطر واحد. slots = [{ h, half }] بترتيب اليوم، order = ترتيب ساعات اليوم.
 * بيرجّع -1 لو مفيش ساعة كاملة تستاهل تتقفل.
 */
export function laterCut(slots, hour, order) {
  const lim = order.indexOf(hour);
  if (lim < 0) return -1;
  const j = slots.findIndex((x) => order.indexOf(x.h) > lim + 1);
  return j >= 0 && slots.length - j >= 2 ? j : -1;
}

// ---------- أجزاء المجال (شغل على حاجة، وبعدها شغل على حاجة تانية) ----------
// الملاحظة بتتحفظ في أول نص ساعة من اللي اتسجلوا مرة واحدة، والباقي من غير ملاحظة (applySpan).
// فالملاحظة الجديدة = جزء جديد، والسطر اللي من غير ملاحظة بيكمّل الجزء اللي قبله. مفيش مفتاح جديد في البيانات.

/** مفتاح مقارنة الاسم: من غير مسافات زيادة، والإنجليزي حروف صغيرة («eCIR» و«ecir » نفس الجزء). */
export function partKey(t) {
  return String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** سطور اليوم كله بالترتيب: كل ساعة نصّين { h, half, c, t }. */
export function daySlots(day = {}, dayStart = DAY_START) {
  const hrs = day?.hrs && typeof day.hrs === 'object' ? day.hrs : {};
  return dayHoursFor(dayStart).flatMap((h) => hourSlots(hrs[String(h)])
    .map((p, half) => ({ h, half, c: p.c, t: (p.t || '').trim() })));
}

/**
 * يقسم سطور النص ساعة (بالترتيب) لبلوكات. البلوك بيتقطع لما المجال يتغيّر، أو سطر فاضي ييجي في النص،
 * أو ملاحظة تيجي غير ملاحظة البلوك. بيرجّع لكل سطر { id, name }: رقم بلوكه (-1 لو السطر من غير مجال)،
 * واسم البلوك (ملاحظة أول سطر فيه، أو '' لو أوله من غير ملاحظة).
 */
export function slotBlocks(slots) {
  const out = [];
  let id = -1;
  let c = '';
  let key = '';
  let name = '';
  for (const s of slots || []) {
    const t = String(s?.t || '').trim();
    if (!s?.c) {
      out.push({ id: -1, name: '' });
      c = '';
      continue;
    }
    if (s.c !== c || (t && partKey(t) !== key)) {
      id += 1;
      c = s.c;
      key = partKey(t);
      name = t;
    }
    out.push({ id, name });
  }
  return out;
}

/**
 * أجزاء مجال واحد في اليوم: [{ name, hours }] من الأكبر للأصغر (ولو اتساووا الأقدم الأول).
 * نفس الاسم في أكتر من مكان في اليوم بيتجمع، والوقت اللي ملوش اسم بيبقى name = ''.
 */
export function catParts(day = {}, cat = 'work', dayStart = DAY_START) {
  const slots = daySlots(day, dayStart);
  const blocks = slotBlocks(slots);
  const by = new Map();
  slots.forEach((s, i) => {
    if (s.c !== cat) return;
    const k = partKey(blocks[i].name);
    const cur = by.get(k) || { name: blocks[i].name, hours: 0, i: by.size };
    cur.hours += 0.5;
    by.set(k, cur);
  });
  return [...by.values()].sort((a, b) => b.hours - a.hours || a.i - b.i).map(({ name, hours }) => ({ name, hours }));
}

/**
 * أسماء تختار منها في شاشة النص ساعة: أجزاء المجال ده في الأيام (أولها اليوم المفتوح، وبعدين الأحدث فالأقدم)،
 * وبعدها extra (زي تصنيفات الشغل). من غير تكرار، لحد n.
 */
export function recentPartNames(days, cat, extra = [], n = 6, dayStart = DAY_START) {
  const out = [];
  const seen = new Set();
  const add = (v) => {
    const t = String(v ?? '').trim();
    const k = partKey(t);
    if (t && !seen.has(k) && out.length < n) {
      seen.add(k);
      out.push(t);
    }
  };
  for (const d of days || []) for (const p of catParts(d, cat, dayStart)) add(p.name);
  for (const v of extra || []) add(v);
  return out;
}

/**
 * أجزاء الشغل في تصنيفات شاشة «الشغل» (٤ بالكتير): [{ p, h }]. لو الأجزاء أكتر من ٤،
 * الرابع بيبقى «باقي الشغل» ومجموع الباقي.
 */
export function partsToWorkRows(parts, max = 4) {
  const list = (parts || []).filter((x) => x.hours > 0);
  if (list.length <= max) return list.map((x) => ({ p: x.name, h: x.hours }));
  const head = list.slice(0, max - 1).map((x) => ({ p: x.name, h: x.hours }));
  const rest = list.slice(max - 1).reduce((a, x) => a + x.hours, 0);
  return [...head, { p: 'باقي الشغل', h: rest }];
}

/**
 * يسجّل المجال c على أنصاص ساعات ورا بعض (list من halfSpan)، والملاحظة في أول نص بس عشان ماتتكررش في كل سطر.
 * note = null: الملاحظات اللي موجودة بتفضل زي ما هي (الفرشاة بتغيّر المجال بس).
 */
export function applySpan(hrs, list, c, note, dayStart = DAY_START) {
  const before = hrs || {};
  const next = { ...before };
  (list || []).forEach(([h, half], i) => {
    const k = String(h);
    const part = note == null ? { c } : { c, t: i === 0 ? note : '' };
    const packed = setHalf(next[k], half, part);
    if (packed) next[k] = packed;
    else delete next[k];
  });
  // اسم جديد من أول سطر في جزء بنفس المجال = تغيير اسم الجزء كله (زي تصليح غلطة في الاسم)، فاللي بعده يمشي معاه
  // إلا لو التعديل نفسه عدّى على الجزء اللي بعده: اللي فاضل من التاني بيفضل باسمه
  if (note && list?.length && partStartAt(before, list[0], c, dayStart) && samePart(before, list[0], list.at(-1), dayStart)) return next;
  return keepNextPart(before, next, list, dayStart);
}

/** نص الساعة at ([h, half]) هو أول سطر في جزء بالمجال c؟ */
function partStartAt(hrs, at, c, dayStart = DAY_START) {
  const slots = daySlots({ hrs }, dayStart);
  const i = slotIndex(slots, at);
  if (i < 0 || slots[i].c !== c) return false;
  const blocks = slotBlocks(slots);
  return i === 0 || blocks[i - 1].id !== blocks[i].id;
}

function samePart(hrs, a, b, dayStart) {
  const slots = daySlots({ hrs }, dayStart);
  const blocks = slotBlocks(slots);
  return blocks[slotIndex(slots, a)]?.id === blocks[slotIndex(slots, b)]?.id;
}

const slotIndex = (slots, [h, half]) => {
  const hh = ((+h % 24) + 24) % 24;
  return slots.findIndex((s) => s.h === hh && s.half === (half ? 1 : 0));
};

/**
 * بعد تعديل أنصاص ساعات (list) في اليوم: أول نص ساعة بعدها، لو من غير ملاحظة وكان تبع جزء ليه اسم،
 * بياخد اسم جزءه صريح. من غير كده كان هيكمّل الاسم الجديد اللي قبله (أو يبقى من غير اسم بعد سطر فاضي)،
 * فاسم جديد على نص ساعة في نص جزء كان بياخد باقي الجزء كله.
 */
export function keepNextPart(before, after, list, dayStart = DAY_START) {
  if (!list?.length) return after;
  const old = daySlots({ hrs: before }, dayStart);
  const j = slotIndex(old, list[list.length - 1]) + 1;
  if (j <= 0 || j >= old.length) return after;
  const was = slotBlocks(old)[j].name;
  if (!was) return after;
  const now = daySlots({ hrs: after }, dayStart);
  const s = now[j];
  if (!s.c || s.t || partKey(slotBlocks(now)[j].name) === partKey(was)) return after;
  const k = String(s.h);
  return { ...after, [k]: setHalf(after[k], s.half, { t: was }) };
}

/** أول ساعة في اليوم المنطقي متسجلة بمجال معيّن (افتراضياً الشغل)، أو null. */
export function firstCatHour(day = {}, cat = 'work', dayStart = DAY_START) {
  const hrs = day?.hrs;
  if (!hrs || typeof hrs !== 'object') return null;
  for (const h of dayHoursFor(dayStart)) if (hourParts(hrs[String(h)]).some((x) => x.c === cat)) return h;
  return null;
}

/** آخر ساعة متسجلة قبل hour (غير النوم) في نفس اليوم المنطقي: { h, c } أو null. ده اللي "كمّل" بيكمّله. */
export function lastCatBefore(day = {}, hour, dayStart = DAY_START) {
  const hrs = day?.hrs;
  if (!hrs || typeof hrs !== 'object') return null;
  const order = dayHoursFor(dayStart);
  const i = order.indexOf(((+hour % 24) + 24) % 24);
  for (let j = i - 1; j >= 0; j -= 1) {
    // في الساعة المقسومة، آخر حاجة فيها هي النص التاني
    const c = hourParts(hrs[String(order[j])]).reverse().find((x) => x.c && x.c !== 'sleep')?.c;
    if (c) return { h: order[j], c };
  }
  return null;
}

/**
 * "عادتك" في الوقت من آخر ٧ أيام قبل key:
 * - by: متوسط ساعات كل مجال. اليوم بيدخل لو فيه ٤ ساعات متسجلة أو أكتر غير النوم،
 *   عشان يوم فيه ساعة واحدة مايتحسبش "صفر تشتيت". أقل من min أيام: null.
 * - firstWork: وسيط أول ساعة شغل في الأيام اللي فيها شغل. أقل من min أيام: null.
 */
export function timeBaseline(days, key, settings, min = 3) {
  const cfg = normalizeSettings(settings);
  const order = dayHoursFor(cfg.dayStart);
  const byKey = new Map((days || []).map((x) => [x.key, x.data || {}]));
  const counted = [];
  const firsts = [];
  for (const k of weekKeys(addDays(key, -1))) {
    const d = byKey.get(k);
    if (!d) continue;
    const tb = timeByCat(d, cfg);
    if (tb.total - (tb.by.sleep || 0) >= 4) counted.push(tb.by);
    const fw = firstCatHour(d, 'work', cfg.dayStart);
    if (fw != null) firsts.push(order.indexOf(fw));
  }
  let by = null;
  if (counted.length >= min) {
    by = {};
    for (const id of new Set(counted.flatMap((x) => Object.keys(x)))) {
      by[id] = counted.reduce((a, x) => a + (x[id] || 0), 0) / counted.length;
    }
  }
  let firstWork = null;
  if (firsts.length >= min) {
    const s = [...firsts].sort((a, b) => a - b);
    firstWork = order[s[Math.floor((s.length - 1) / 2)]];
  }
  return { by, n: counted.length, firstWork };
}

/**
 * كام ساعة سجّلتها بإيدك في كل مجال في آخر n يوم قبل key (من غير اليوم نفسه،
 * عشان الترتيب مايتغيّرش تحت صباعك وإنت بتسجّل). الساعات اللي اتملت لوحدها (auto، زي النوم) مابتتحسبش.
 */
export function timeCatUsage(days, key, n = 30) {
  const keys = new Set(weekKeys(addDays(key, -1), n));
  const use = {};
  for (const x of days || []) {
    const hrs = x?.data?.hrs;
    if (!keys.has(x.key) || !hrs || typeof hrs !== 'object') continue;
    for (const e of Object.values(hrs)) {
      if (e?.auto) continue;
      for (const { c } of hourParts(e)) if (c) use[c] = (use[c] || 0) + 1;
    }
  }
  return use;
}

/** المجالات من الأكتر استخدام للأقل. واللي ليهم نفس العدد بيفضلوا بترتيب الإعدادات. */
export function sortTimeCats(cats, usage = {}) {
  return (cats || [])
    .map((c, i) => [c, i])
    .sort(([a, i], [b, j]) => (usage[b.id] || 0) - (usage[a.id] || 0) || i - j)
    .map(([c]) => c);
}

/** الـ ٥ الأساسيين اللي بيخلّوا اليوم "مسجّل"، بترتيب اليوم. */
export const CORE_KEYS = ['sleep', 'habits', 'work', 'mood', 'top'];

/** الأساسيين المفعّلين: الـ ٥، إلا اللي اتقفل من الإعدادات («بنود اليوم»). */
export function coreItemsFor(settings) {
  const cfg = normalizeSettings(settings);
  return CORE_KEYS.filter((k) => cfg.stars[k]?.on !== false);
}

/** الأساسيين اللي لسه ماتسجلوش في اليوم ده (زرار "+ سجّل" بيسأل عليهم هما بس). */
export function coreMissing(day = {}, settings) {
  const cfg = normalizeSettings(settings);
  return coreItemsFor(cfg).filter((k) => !STAR_ITEMS.find((x) => x.k === k)?.done(day || {}, cfg));
}

/** مدة بالعامية للفروق: ٥ دقايق، ٢٠ دقيقة، ساعة، ساعة ونص، ساعتين، ٣ ساعات. */
export function durAr(min) {
  const m = Math.round(Math.abs(+min || 0));
  if (!m) return 'صفر';
  if (m < 55) {
    // من ٣ لـ ١٠ بييجي بعدها جمع («١٠ دقايق»)، ومن ١١ وطالع مفرد («٢٠ دقيقة»)، زي «مرات/مرة»
    const n = Math.max(5, Math.round(m / 5) * 5);
    return `${fmtNum(n)} ${n <= 10 ? 'دقايق' : 'دقيقة'}`;
  }
  const halves = Math.round(m / 30);
  const h = Math.floor(halves / 2);
  const whole = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${fmtNum(h)} ${h <= 10 ? 'ساعات' : 'ساعة'}`;
  return halves % 2 ? `${whole} ونص` : whole;
}

/** "عادتك" في العادات اللي اتعملت والمزاج: متوسط آخر ٧ أيام قبل key، من الأيام اللي فيها قيمة بس. */
export function dayBaselines(days, key, settings, min = 3) {
  const cfg = normalizeSettings(settings);
  const hs = cfg.habits.filter((h) => h.on !== false);
  const byKey = new Map((days || []).map((x) => [x.key, x.data || {}]));
  const habits = [];
  const mood = [];
  for (const k of weekKeys(addDays(key, -1))) {
    const d = byKey.get(k);
    if (!d) continue;
    if (hs.some((h) => has(d[h.k]))) habits.push(habitsDone(d, cfg));
    if (+d.mood > 0) mood.push(+d.mood);
  }
  const avg = (xs) => (xs.length >= min ? xs.reduce((a, x) => a + x, 0) / xs.length : null);
  return { habits: avg(habits), mood: avg(mood) };
}

/**
 * حكم اليوم في تبويبة «اليوم»: كل بند ليه قيمة، ومرجع (المطلوب أو عادتك)، وحالة:
 * ok في السليم، warn محتاج انتباه، wait لسه بيتحسب أو لسه بدري نقارن، none مش متسجل.
 * القاعدة: لو فيه هدف في الإعدادات بنقارن بيه، وإلا بعادتك آخر ٧ أيام.
 * والنهارده: اللي بيتجمع على اليوم (الشغل، والعادات، والمهام) بيقول "فاضل" مش "ناقص" لحد ما اليوم يخلص.
 * opt: { settings, isToday, hour, base (baselineFor)، tbase (timeBaseline)، hb (dayBaselines)، tasks: { open, done, proj } }
 */
export function dayVerdict(day = {}, opt = {}) {
  const cfg = normalizeSettings(opt.settings);
  const isToday = !!opt.isToday;
  const hour = opt.hour ?? 12;
  const base = opt.base || {};
  const tbase = opt.tbase || {};
  const hb = opt.hb || {};
  const d = day || {};
  const tb = timeByCat(d, cfg);
  const nums = dayNums(d);
  const order = dayHoursFor(cfg.dayStart);
  const pos = (h) => order.indexOf(h);
  const awake = tb.total - (tb.by.sleep || 0);
  const empty = (show = '—') => (isToday ? { show, state: 'wait', tag: 'لسه' } : { show, state: 'none', tag: 'مش متسجل' });

  // ١. النوم: لازم يبقى بين المطلوب والحد الأقصى (الاتنين من الإعدادات)، والمجموع هو اللي بيتقاس
  const sleepMin = nums.sleep ?? (tb.by.sleep ? tb.by.sleep * 60 : null);
  const sGoal = Math.round(cfg.sleepTarget * 60);
  const sMax = Math.round(cfg.sleepMax * 60);
  let sleep;
  if (sleepMin == null) sleep = isToday ? { show: '—', state: 'none', tag: 'سجّل' } : empty();
  else if (sleepMin > sMax) {
    sleep = {
      state: 'warn', tag: `أكتر من الحد ب${durAr(sleepMin - sMax)}`,
      dev: (sleepMin - sMax) / sMax, big: `نمت ${fmtHM(Math.round(sleepMin))}، والحد ${fmtHM(sMax)}.`,
    };
  } else if (sleepMin >= sGoal - 15) sleep = { state: 'ok', tag: 'وصلت المطلوب', good: `نمت ${fmtHM(Math.round(sleepMin))}، في المطلوب.` };
  else {
    sleep = {
      state: 'warn', tag: `أقل من المطلوب ب${durAr(sGoal - sleepMin)}`,
      dev: (sGoal - sleepMin) / sGoal, big: `نمت ${fmtHM(Math.round(sleepMin))}، والمطلوب ${fmtHM(sGoal)}.`,
    };
  }
  const napMin = nums.sleep != null ? nums.sleep - sleepMinutes(d.sleep, d.wake) : 0;
  sleep = {
    id: 'sleep', name: 'النوم', show: sleepMin != null ? fmtHM(Math.round(sleepMin)) : '—',
    ref: [napMin > 0 ? `منهم ${fmtHM(napMin)} نوم تاني` : '', `المطلوب من ${fmtHM(sGoal)} لـ ${fmtHM(sMax)}`, base.sleep != null ? `عادتك ${fmtHM(Math.round(base.sleep))}` : ''].filter(Boolean).join('، '),
    ...sleep,
  };

  // ٢. الشغل: من تاب الوقت، والهدف من الإعدادات
  const wGoal = cfg.workTarget;
  const wFromTime = tb.by.work > 0 ? tb.by.work : null;
  const w = wFromTime ?? nums.work ?? 0;
  const wLogged = awake > 0 || nums.work != null;
  const wUsual = tbase.by ? (tbase.by.work || 0) : (base.work ?? null);
  let work;
  if (d.workOff) work = { show: 'إجازة', unit: '', state: 'ok', tag: 'يوم إجازة' };
  else if (!wLogged) work = empty();
  else if (w >= wGoal) work = { state: 'ok', tag: 'وصلت المطلوب', good: `اشتغلت ${durAr(w * 60)}، ووصلت المطلوب.` };
  else if (isToday) work = { state: 'wait', tag: `فاضل ${durAr((wGoal - w) * 60)}` };
  else {
    work = {
      state: 'warn', tag: `أقل من المطلوب ب${durAr((wGoal - w) * 60)}`, dev: (wGoal - w) / wGoal,
      big: w ? `اشتغلت ${durAr(w * 60)}، والمطلوب ${durAr(wGoal * 60)}.` : `مااشتغلتش، والمطلوب ${durAr(wGoal * 60)}.`,
    };
  }
  work = {
    // "صفر" بالكلام: الصفر العربي "٠" شكله نقطة، فـ "٠ س" بتتقري "• س"
    id: 'work', name: 'الشغل', show: w ? fmtNum(w) : 'صفر', unit: w ? 'س' : '',
    ref: [`المطلوب ${fmtNum(wGoal)}`, wUsual != null ? `عادتك ${fmtNum(r1(wUsual))}` : ''].filter(Boolean).join('، '),
    ...work,
  };

  // ٣. العادات: من غير هدف، فالمقارنة بعادتك
  const hs = activeHabits(cfg);
  const hDone = habitsDone(d, cfg);
  const hLogged = hs.some((h) => has(d[h.k])) || prayerSummary(d).count > 0;
  // «فاضل» = اللي لسه ممكن تعملها: مش «تم» ومش «لأ» (الجزئي لسه فاضل)
  const hLeft = hs.length - hDone - habitsNo(d, cfg);
  let habits;
  if (!hLogged) habits = isToday ? { show: '—', state: 'wait', tag: `فاضل ${fmtNum(hs.length)}` } : empty();
  else if (hDone >= hs.length) habits = { state: 'ok', tag: 'كلها اتعملت', good: hs.length ? 'العادات كلها اتعملت.' : '' };
  else if (isToday && hLeft > 0) habits = { state: 'wait', tag: `فاضل ${fmtNum(hLeft)}` };
  else if (hb.habits == null) habits = { state: 'wait', tag: 'لسه بدري نقارن' };
  else if (hDone >= hb.habits - 0.5) {
    const better = hDone > hb.habits + 0.5;
    habits = { state: 'ok', tag: better ? 'أحسن من عادتك' : 'زي عادتك', good: better ? `عملت ${fmtNum(hDone)} من العادات، أحسن من عادتك.` : '' };
  }
  else {
    habits = {
      state: 'warn', tag: 'أقل من عادتك', dev: (hb.habits - hDone) / Math.max(hb.habits, 1),
      big: `عملت ${fmtNum(hDone)} من العادات، وعادتك ${fmtNum(r1(hb.habits))}.`,
    };
  }
  habits = {
    id: 'habits', name: 'العادات', show: hDone ? fmtNum(hDone) : 'صفر', unit: `من ${fmtNum(hs.length)}`,
    ref: hb.habits != null ? `عادتك ${fmtNum(r1(hb.habits))}` : '', ...habits,
  };

  // ٤. المزاج: بعادتك
  const mood = +d.mood || 0;
  let moodR;
  if (!mood) moodR = isToday ? { show: '—', state: 'wait', tag: 'بالليل' } : empty();
  else if (hb.mood == null) moodR = { state: 'wait', tag: 'لسه بدري نقارن' };
  else if (mood >= hb.mood + 0.5) moodR = { state: 'ok', tag: 'أحسن من عادتك', good: `مزاجك ${fmtNum(mood)} من ٥، أحسن من عادتك.` };
  else if (mood <= hb.mood - 0.5) {
    moodR = {
      state: 'warn', tag: 'أقل من عادتك', dev: (hb.mood - mood) / hb.mood,
      big: `مزاجك ${fmtNum(mood)} من ٥، وعادتك ${fmtNum(r1(hb.mood))}.`,
    };
  } else moodR = { state: 'ok', tag: 'زي عادتك' };
  moodR = {
    id: 'mood', name: 'المزاج', show: fmtNum(mood), unit: 'من ٥',
    ref: hb.mood != null ? `عادتك ${fmtNum(r1(hb.mood))}` : '', ...moodR,
  };

  // ٥. أهم حاجة حصلت
  const topTxt = String(d.top || '').trim();
  const top = topTxt
    ? { id: 'top', name: 'أهم حاجة', show: topTxt, text: true, ref: '', state: 'ok', tag: 'اتكتبت' }
    : { id: 'top', name: 'أهم حاجة', ref: '', ...(isToday ? { show: '—', state: 'wait', tag: 'بالليل' } : empty()) };

  // ٦. أول ساعة شغل: بعادتك
  const fw = firstCatHour(d, 'work', cfg.dayStart);
  const usual = tbase.firstWork ?? null;
  let first;
  if (d.workOff) first = { state: 'ok', tag: 'يوم إجازة' };
  else if (fw == null) {
    if (!isToday) first = { state: 'none', tag: wLogged ? 'مفيش شغل' : 'مش متسجل' };
    else if (usual != null && pos(hour) > pos(usual) + 1) {
      first = {
        state: 'warn', tag: 'لسه مابدأتش', dev: (pos(hour) - pos(usual)) / 4,
        big: `لسه مابدأتش شغل، وعادتك تبدأ ${fmtHour(usual)}.`,
      };
    } else first = { state: 'wait', tag: 'لسه' };
  } else if (usual == null) first = { state: 'wait', tag: 'لسه بدري نقارن' };
  else if (pos(fw) > pos(usual) + 1) {
    first = {
      state: 'warn', tag: `اتأخرت ${durAr((pos(fw) - pos(usual)) * 60)}`, dev: (pos(fw) - pos(usual)) / 4,
      big: `بدأت الشغل ${fmtHour(fw)}، وعادتك ${fmtHour(usual)}.`,
    };
  } else {
    const early = pos(fw) < pos(usual);
    first = { state: 'ok', tag: early ? 'بدري عن عادتك' : 'زي عادتك', good: `بدأت الشغل ${fmtHour(fw)}، ${early ? 'بدري عن عادتك' : 'في ميعادك'}.` };
  }
  first = { id: 'first', name: 'أول شغل', show: fw != null ? fmtHour(fw) : '—', ref: usual != null ? `عادتك ${fmtHour(usual)}` : '', ...first };

  // ٧. الشاشة والتشتيت: ساعات «تشتيت» في تاب الوقت هي الشاشة (مش بتتكتب بإيدك).
  //    الأول بنقارن بسقف الشاشة اللي في الإعدادات، وبعدين بعادتك.
  const dist = tb.by.distract || 0;
  const cap = cfg.screenLimit;
  const dUsual = tbase.by ? (tbase.by.distract || 0) : null;
  let distract;
  if (!awake) distract = isToday ? { show: '—', state: 'wait', tag: 'سجّل من الوقت' } : empty();
  else if (dist > cap) {
    distract = {
      state: 'warn', tag: 'فوق سقف الشاشة', dev: (dist - cap) / cap,
      big: `الشاشة والتشتيت ${durAr(dist * 60)}، وسقفك ${durAr(cap * 60)}.`,
    };
  } else if (dUsual != null && dist > dUsual + 0.5) {
    distract = {
      state: 'warn', tag: 'أكتر من عادتك', dev: (dist - dUsual) / Math.max(dUsual, 1),
      big: `الشاشة والتشتيت ${durAr(dist * 60)}، وعادتك ${dUsual < 1 ? 'أقل من ساعة' : durAr(dUsual * 60)}.`,
    };
  } else {
    distract = {
      state: 'ok', tag: !dist ? 'صفر تشتيت' : dUsual != null ? 'في حدود عادتك' : 'تحت سقفك',
      good: !dist ? `صفر تشتيت${isToday ? ' لحد دلوقتي' : ''}.` : `الشاشة والتشتيت ${durAr(dist * 60)}، تحت سقفك.`,
    };
  }
  distract = {
    id: 'distract', name: 'الشاشة والتشتيت', show: dist ? fmtNum(dist) : 'صفر', unit: dist ? 'س' : '',
    // أقل من ساعة بالدقايق: "٠٫٨" فيها الصفر العربي اللي شكله نقطة
    ref: [`سقفك ${fmtNum(cap)}`, dUsual != null ? `عادتك ${dUsual >= 1 ? fmtNum(r1(dUsual)) : dUsual ? durAr(dUsual * 60) : 'صفر'}` : ''].filter(Boolean).join('، '),
    ...distract,
  };

  // ٨. مهام النهارده (النهارده بس)
  let tasks = null;
  if (isToday && opt.tasks) {
    const { open = 0, done = 0, proj = '' } = opt.tasks;
    const total = open + done;
    tasks = {
      id: 'tasks', name: 'مهام النهارده', show: total ? (done ? fmtNum(done) : 'صفر') : '—', unit: total ? `من ${fmtNum(total)}` : '',
      ref: proj ? `المشروع: ${proj}` : '',
      ...(!total ? { state: 'none', tag: 'مفيش مهام' } : !open ? { state: 'ok', tag: 'خلصوا', good: 'مهام النهارده خلصت كلها.' } : { state: 'wait', tag: `فاضل ${fmtNum(open)}` }),
    };
  }

  const core = [sleep, work, habits, moodR, top];
  const time = [first, distract];
  const all = [...core, ...time, ...(tasks ? [tasks] : [])];
  const counts = { ok: 0, warn: 0, wait: 0, none: 0 };
  for (const r of all) counts[r.state] += 1;
  // أكبر فرق: البنود اللي بتتقارن بعادتك الأول (هي اللي بتقول "خرجت عن نمطك")، ولو مفيش، أكبر فرق عن هدف
  const warns = all.filter((r) => r.state === 'warn' && r.big);
  const byDev = (a, b) => b.dev - a.dev;
  const vsUsual = warns.filter((r) => !['sleep', 'work'].includes(r.id)).sort(byDev)[0];
  const worst = vsUsual || warns.sort(byDev)[0];
  const anyLogged = all.some((r) => r.state === 'ok' || r.state === 'warn');
  let big;
  if (worst) big = worst.big;
  else if (anyLogged) big = isToday ? 'مفيش حاجة خرجت عن عادتك لحد دلوقتي.' : 'مفيش حاجة خرجت عن عادتك اليوم ده.';
  else if (logged(d)) big = 'اتسجل، ولسه بدري نقارنه بعادتك.';
  else big = isToday ? 'لسه مفيش تسجيل النهارده.' : 'اليوم ده مااتسجلش.';
  // العنوان الصغير بيتكتب بس لما فيه فرق فعلاً، عشان ميقولش «أكبر فرق» فوق «مفيش تسجيل»
  const bigLabel = !worst ? '' : !vsUsual ? 'أكبر فرق عن المطلوب' : 'أكبر فرق عن عادتك';
  // اللي ماشي بيتقال الأول (good)، قبل أكبر فرق: حاجة واحدة بس، بترتيب الأهم للإنجاز
  const byId = new Map(all.map((r) => [r.id, r]));
  const goodR = GOOD_ORDER.map((id) => byId.get(id)).find((r) => r?.state === 'ok' && r.good);
  return { core, time, tasks, counts, big, bigLabel, good: goodR?.good || '', warnBig: !!worst, empty: !anyLogged, hours: tb.total };
}

/** ترتيب «اللي ماشي» في حكم اليوم: الشغل، وبعدين العادات، والنوم، وأول شغل، والمهام، والمزاج، والتشتيت. */
const GOOD_ORDER = ['work', 'habits', 'sleep', 'first', 'tasks', 'mood', 'distract'];

// ---------- الترتيب السلوكي في «اليوم» (المرحلة ج) ----------

/** «يومك كسبان»: فيه مشاريع شغّالة، والحد الأدنى اتعمل فيهم كلهم. */
export function minWon(items = []) {
  return (items || []).length > 0 && items.every((x) => x.st?.done);
}

// ---------- ميعاد الصحيان (البند ٣): نص ساعة قبل ميعادك ونص ساعة بعده ----------
export const WAKE_WINDOW = 30;

/**
 * حكم الصحيان: wake اللي اتسجل (من ساعات النوم في «الوقت»)، وtarget ميعادك من الإعدادات (sleepWake).
 * 'on' جوه النص ساعة قبل أو بعد، و'late' أو 'early' برّه ومعاهم الفرق بالدقايق. ولو مش متسجل: null (مفيش حكم).
 */
export function wakeVerdict(wake, target) {
  const w = mins(wake);
  const t = mins(target);
  if (w == null || t == null || !has(wake)) return null;
  let diff = w - t;
  if (diff > 720) diff -= 1440;
  if (diff < -720) diff += 1440;
  if (Math.abs(diff) <= WAKE_WINDOW) return { state: 'on', diff };
  return { state: diff > 0 ? 'late' : 'early', diff };
}

/** «صحيت ٨:٤٠، في معادك» أو «بعد معادك بـ ٤٥ دقيقة». */
export function wakeLine(wake, target) {
  const v = wakeVerdict(wake, target);
  if (!v) return null;
  const at = fmtRemTime(wake);
  if (v.state === 'on') return { state: 'on', text: `صحيت ${at}، في معادك` };
  const d = durAr(Math.abs(v.diff));
  return { state: v.state, text: v.state === 'late' ? `صحيت ${at}، بعد معادك بـ ${d}` : `صحيت ${at}، قبل معادك بـ ${d}` };
}

/** الصحيان على كذا يوم ({ key, data }): كام يوم في المعاد من الأيام اللي اتسجلت، وكام يوم من غير تسجيل. */
export function wakeStats(days = [], keys = [], target = '') {
  const map = new Map((days || []).map((x) => [x.key, x.data || {}]));
  let on = 0;
  let of = 0;
  let none = 0;
  for (const k of keys || []) {
    const v = wakeVerdict(map.get(k)?.wake, target);
    if (!v) none += 1;
    else {
      of += 1;
      if (v.state === 'on') on += 1;
    }
  }
  return { on, of, none };
}

/** المهام المتأخرة من مهام النهارده المفتوحة، الأقدم الأول: دي اللي بتترتب واحدة واحدة. */
export function lateTasks(list = [], today) {
  return (list || []).filter((t) => !t.done && isOverdue(t, today))
    .sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')));
}

/** سطر المتأخرين في «الخطة»، بدل ٣ زراير تحت كل مهمة. */
export function lateLine(n) {
  if (n === 1) return 'مهمة متأخرة، رتّبها في دقيقة';
  if (n === 2) return 'مهمتين متأخرين، رتّبهم في دقيقة';
  return `${fmtNum(n)} ${n <= 10 ? 'مهام متأخرة' : 'مهمة متأخرة'}، رتّبهم في دقيقة`;
}

/**
 * الفترة في تاب الوقت تتقفل ولا تفضل مفتوحة:
 * الحالية مفتوحة دايماً، واللي عدّت وفيها فجوات مفتوحة، واللي اتملت أو لسه ماجتش أو عدّت فاضية خالص بتتقفل.
 */
export function periodFold(phase, filled, total) {
  if (phase === 'now') return { open: true, kind: 'now' };
  if (phase === 'future') return { open: false, kind: 'future' };
  if (filled >= total) return { open: false, kind: 'full' };
  if (filled === 0) return { open: false, kind: 'empty' };
  return { open: true, kind: 'gaps' };
}

/** أنصاص ساعات النوم في صفحة وقت واحدة كنص واحد ("4:0,4:1"): لو ماتغيّرش يبقى التعديل ماغيّرش النوم. */
export function sleepSlotsKey(hrs) {
  const out = [];
  for (const [h, entry] of Object.entries(hrs || {})) {
    hourSlots(entry).forEach((x, half) => { if (x.c === 'sleep') out.push(`${h}:${half}`); });
  }
  return out.sort().join(',');
}

/**
 * نوم يوم بالتاريخ العادي (بيبدأ ١٢ بالليل) من ساعات تاب الوقت. صفحة الوقت نفسها بتفضل بادئة من dayStart،
 * فساعات ١٢ بالليل لحد dayStart بتبقى في صفحة امبارح: prevHrs صفحة امبارح، و curHrs صفحة اليوم ده.
 * - النومة اللي صحيت منها في اليوم ده بتتحسب له كلها، حتى لو نمت قبل ١٢ (١١ بالليل لـ ٧ = ٨ ساعات).
 * - نومة الليل هي اللي بتبقى «نمت/صحيت»: النومة اللي كانت شغالة قبل dayStart (الأطول لو أكتر من واحدة).
 *   لو مفيش نوم بالليل خالص (سهرت للصبح)، بتاخد أطول نومة في اليوم.
 * - أي نوم تاني في اليوم (بعد الفجر، أو العصر، أو بدري بالليل) بيروح للقيلولة كله، حتى لو الصحيان في النص نص ساعة،
 *   فالمجموع (المدة + القيلولة) = كل أنصاص النوم بالظبط، والرجوع للنوم بعد الفجر بيبان لوحده.
 * بترجع { sleep: 'HH:MM', wake: 'HH:MM', nap: دقايق }، أو null لو مفيش نوم صحيت منه في اليوم ده.
 */
export function sleepFromTime(prevHrs, curHrs, dayStart = DAY_START) {
  const ds = [3, 4, 5].includes(+dayStart) ? +dayStart : DAY_START;
  const order = [...Array.from({ length: 24 - ds }, (_, i) => ds + i), ...Array.from({ length: ds }, (_, i) => i)];
  // خط بأنصاص الساعات من dayStart امبارح لحد dayStart بكرة، والدقيقة صفر فيه = ١٢ بالليل في أول اليوم ده
  const on = [];
  for (const hrs of [prevHrs, curHrs]) {
    for (const h of order) for (const x of hourSlots(hrs?.[String(h)])) on.push(x.c === 'sleep');
  }
  const t0 = -(24 - ds) * 60;
  const blocks = [];
  for (let i = 0; i < on.length;) {
    if (!on[i]) { i += 1; continue; }
    let j = i;
    while (j < on.length && on[j]) j += 1;
    blocks.push({ a: i, b: j });
    i = j;
  }
  const inDay = blocks.filter((x) => t0 + x.b * 30 > 0 && t0 + x.b * 30 <= 1440);
  if (!inDay.length) return null;
  const longest = (xs) => xs.reduce((m, x) => (x.b - x.a > m.b - m.a ? x : m));
  // نومة الليل: بدأت قبل dayStart بتاع اليوم ده (ولو بدأت امبارح بالليل)
  const night = inDay.filter((x) => t0 + x.a * 30 < ds * 60);
  const best = longest(night.length ? night : inDay);
  const nap = inDay.filter((x) => x !== best).reduce((s, x) => s + (x.b - x.a) * 30, 0);
  const hm = (m) => {
    const n = ((m % 1440) + 1440) % 1440;
    return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  };
  return { sleep: hm(t0 + best.a * 30), wake: hm(t0 + best.b * 30), nap };
}

/** النوم كله في اليوم بالدقايق: نمت ← صحيت + القيلولة. null لو «نمت/صحيت» مش متسجلين. */
export function sleepTotal(d = {}) {
  const m = sleepMinutes(d.sleep, d.wake);
  if (m == null) return null;
  const nap = +toEn(d.nap ?? '');
  return m + (Number.isFinite(nap) && nap > 0 ? nap : 0);
}

/** الأرقام الأربعة بتاعة الملخص بالدقايق والساعات والجنيه، و null للي ماتسجلش (مش صفر). */
export function dayNums(d = {}) {
  return {
    sleep: sleepTotal(d),
    screen: has(d.screen) ? screenMin(d.screen) : null,
    work: [1, 2, 3, 4].some((i) => has(d[`w${i}h`]) || d[`w${i}h`] === '0') ? workTotal(d) : null,
    spend: has(d.exp) ? expTotal(d) : null,
  };
}

/** متوسط القيم الموجودة بس: { avg, n }. الفاضي مابيدخلش المتوسط ومابيتحسبش صفر. */
export function avgOf(xs) {
  const v = (xs || []).filter((x) => x != null && x !== '' && Number.isFinite(+x)).map(Number);
  return { avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, n: v.length };
}

/**
 * المتوسط اللي اليوم ده بيتقارن بيه: الأيام اللي فيها قيمة من آخر ٧ قبله (من غيره هو).
 * days = [{ key, data }]. لو أقل من min أيام: null ("لسه بدري نقارن").
 */
export function baselineFor(days, key, metric, min = 3) {
  const by = new Map((days || []).map((x) => [x.key, x.data || {}]));
  const { avg, n } = avgOf(weekKeys(addDays(key, -1)).map((k) => (by.has(k) ? dayNums(by.get(k))[metric] : null)));
  return n >= min ? avg : null;
}

/** الفرق عن المتوسط: { dir: up | down | same, diff }. لو الفرق أقل من eps يبقى "زي متوسطك". */
export function compareTo(v, base, eps = 0) {
  if (v == null || base == null) return null;
  const diff = v - base;
  if (Math.abs(diff) < eps || diff === 0) return { dir: 'same', diff: 0 };
  return { dir: diff > 0 ? 'up' : 'down', diff: Math.abs(diff) };
}

/** الفرق للعرض: دقايق "٢٤د" أو "١:١٠"، وساعات "٠٫٨"، وجنيه "٤٣". */
export function fmtDiff(kind, diff) {
  if (kind === 'min') {
    const m = Math.round(diff);
    return m < 60 ? `${fmtNum(m)}د` : fmtHM(m);
  }
  return fmtNum(kind === 'money' ? Math.round(diff) : diff);
}

// ---------- نظام الإدخال: اقتراحات من أيامك اللي فاتت ----------
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** ٥ أوقات (HH:MM) كل ربع ساعة حوالين وسيط آخر ٧ أيام قبل cur، للـ chips. */
export function suggestTimes(days, key, cur, fallback) {
  const by = new Map((days || []).map((x) => [x.key, x.data || {}]));
  const vals = weekKeys(addDays(cur, -1)).map((k) => mins(by.get(k)?.[key])).filter((v) => v != null);
  let center = mins(fallback) ?? 0;
  if (vals.length) {
    const ref = vals[0];
    const near = vals.map((v) => (v - ref > 720 ? v - 1440 : ref - v > 720 ? v + 1440 : v)).sort((a, b) => a - b);
    center = Math.round(near[Math.floor((near.length - 1) / 2)] / 15) * 15;
  }
  return [-30, -15, 0, 15, 30].map((d) => hhmm((((center + d) % 1440) + 1440) % 1440));
}

/** "زي امبارح": قيم المفاتيح دي من آخر يوم قبل cur فيه كلهم، أو null. */
export function lastWith(days, cur, keys) {
  const sorted = (days || []).filter((x) => x.key < cur).sort((a, b) => b.key.localeCompare(a.key));
  for (const { data } of sorted) {
    if (keys.every((k) => has(data?.[k]))) return Object.fromEntries(keys.map((k) => [k, data[k]]));
  }
  return null;
}

/** مدة الشاشة اللي بتتكتب بكيبورد أرقام → "H:MM". */
export function readDuration(s) {
  const t = toEn(s).trim();
  let m = null;
  if (/^\d{1,2}:\d{2}$/.test(t)) {
    const [h, mm] = t.split(':').map(Number);
    if (mm < 60) m = h * 60 + mm;
  } else if (/^\d*\.\d+$/.test(t)) m = Math.round(parseFloat(t) * 60);
  else if (/^\d{1,2}$/.test(t)) m = +t <= 24 ? +t * 60 : +t;
  else if (/^\d{3,4}$/.test(t)) {
    const h = +t.slice(0, -2);
    const mm = +t.slice(-2);
    if (mm < 60) m = h * 60 + mm;
  }
  if (m == null || m > 1440) return '';
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** آخر n قيم مختلفة للمفاتيح دي (المشاريع، أو أجّلت إيه) من الأيام اللي قبل cur، الأحدث الأول. */
export function recentValues(days, keys, cur, n = 3, skip = []) {
  const ks = [].concat(keys);
  const sorted = (days || []).filter((x) => x.key < cur).sort((a, b) => b.key.localeCompare(a.key));
  const out = [];
  for (const { data } of sorted) {
    for (const k of ks) {
      const v = String(data?.[k] ?? '').trim();
      if (v && !skip.includes(v) && !out.includes(v)) out.push(v);
      if (out.length >= n) return out;
    }
  }
  return out;
}

// ---------- المهام ----------
/** يوم ما المهمة خلصت: اليوم المنطقي اللي اتسجل معاها، والقديمة من وقتها. '' لو مش معروف. */
export const taskDay = (t, dayStart = DAY_START) => t?.dDay || (t?.dAt ? dayKeyAt(t.dAt, dayStart) : '');

/** مهام النهارده = ميعادها النهارده أو قبله ولسه ماخلصتش، + اللي خلصت النهارده. */
export function todayTasks(tasks, today, dayStart = DAY_START) {
  return (tasks || []).filter(
    (t) => (t.due && t.due <= today && !t.done) || (t.done && taskDay(t, dayStart) === today),
  );
}

/** المهمة اتأخرت لو ميعادها فات ولسه ماخلصتش. */
export function isOverdue(t, today) {
  return !t.done && !!t.due && t.due < today;
}

/** تبويبة المهام: النهارده، وبعدين، وخلصت (آخر ٣٠). */
export function groupTasks(tasks, today) {
  const byPri = (a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (a.at || 0) - (b.at || 0);
  const open = (tasks || []).filter((t) => !t.done);
  return {
    today: open.filter((t) => t.due && t.due <= today).sort(byPri),
    later: open.filter((t) => !t.due || t.due > today).sort(byPri),
    done: (tasks || []).filter((t) => t.done).sort((a, b) => (b.dAt || 0) - (a.dAt || 0)).slice(0, 30),
  };
}

// ---------- ضد «كله أو مفيش»: الحد الأدنى، وأولوية بكرة، واليوم الوحش، والمهمة المتأخرة ----------
/**
 * الأيام اللي الحد الأدنى بتاع المشروع اتعمل فيها:
 * - الأيام اللي دست فيها «خلصت» في «اليوم» (p.minDays).
 * - أيام الخطوات اللي اتعلّمت (step.doneOn). الخطوات اللي اتعلّمت قبل الميزة دي مالهاش يوم، فمابتتحسبش.
 * - أيام المهام المربوطة بالمشروع اللي خلصت.
 */
export function projectMinDays(p, tasks = [], dayStart = DAY_START) {
  const out = new Set(Array.isArray(p?.minDays) ? p.minDays : []);
  for (const s of Array.isArray(p?.steps) ? p.steps : []) if (s?.done && s.doneOn) out.add(s.doneOn);
  const id = String(p?.id ?? '');
  for (const t of tasks || []) {
    if (id && t?.done && String(t.goalId ?? '') === id) {
      const doneDay = taskDay(t, dayStart);
      if (doneDay) out.add(doneDay);
    }
  }
  return out;
}

/** يضيف يوم لأيام الحد الأدنى: من غير تكرار، ومترتبة، وآخر ١٢٠ يوم بس عشان القايمة ماتكبرش. */
/** بيرجّع عنصر اتمسح لمكانه في القايمة زي ما هي دلوقتي، فأي حاجة اتغيّرت بعد المسح بتفضل. */
export function putBack(list, item, i) {
  const now = Array.isArray(list) ? list : [];
  return now.some((x) => String(x.id) === String(item.id)) ? now : [...now.slice(0, i), item, ...now.slice(i)];
}
export function withMinDay(list, day) {
  const set = new Set(Array.isArray(list) ? list : []);
  set.add(day);
  return [...set].sort().slice(-120);
}

/**
 * حالة الحد الأدنى لمشروع في يوم day:
 * - done: اتعمل في اليوم ده.
 * - missed: كام يوم ورا بعض قبله ماتعملش. بيتعد بس بعد أول يوم متسجل،
 *   لأن الأيام اللي قبل الميزة مالهاش سجل، ومش هنقول «فوّت» على حاجة مانعرفهاش.
 * - week من weekOf: كام يوم اتعمل من أول الأسبوع (السبت) لحد day.
 */
export function minState(p, { tasks = [], day, dayStart = DAY_START } = {}) {
  const days = projectMinDays(p, tasks, dayStart);
  const before = [...days].filter((k) => k < day).sort();
  const first = before[0] || '';
  let missed = 0;
  if (first) {
    for (let d = addDays(day, -1); d > first && !days.has(d) && missed < 60; d = addDays(d, -1)) missed += 1;
  }
  const wk = satWeekKeys(day).filter((k) => k <= day);
  return { done: days.has(day), missed, last: before[before.length - 1] || '', week: wk.filter((k) => days.has(k)).length, weekOf: wk.length };
}

/**
 * الحد الأدنى بتاع المشروع:
 * - custom: لو مكتوب (p.min) يبقى «أقل من خطوة»، والزرار بيسجّل اليوم بس.
 * - غير كده الخطوة الجاية (step)، أو أول مهمة مفتوحة مربوطة بيه (task)، والزرار بيعلّمها في الخطة.
 */
export function minTarget(p, openTasks = []) {
  const custom = String(p?.min ?? '').trim();
  const step = (Array.isArray(p?.steps) ? p.steps : []).find((x) => !x.done) || null;
  const task = step ? null : (openTasks || [])[0] || null;
  return { custom, step, task };
}

const ALL_WORDS = ['كامل', 'كاملة', 'كاملين', 'بالكامل', 'كله', 'كلها', 'كلهم', 'كل'];
/** أول كلمة بتخلّي الخطة «يا كله يا مفيش» (كامل، كله، كل…) زي ما هي مكتوبة، أو '' لو مفيش. */
export function allOrNothingWord(...texts) {
  for (const t of texts) {
    for (const raw of String(t ?? '').split(/[\s،,.؛;:!؟?()«»"'\-]+/)) {
      const w = raw.replace(/[ً-ْـ]/g, '');
      const forms = [w, w.replace(/^و/, '')].flatMap((x) => [x, x.replace(/^ال/, '')]);
      if (raw && forms.some((x) => ALL_WORDS.includes(x))) return raw;
    }
  }
  return '';
}

/** سطر بكرة هتبدأه إمتى: مربوط بحاجة بتحصل فعلاً في يومك، مش بساعة. */
export const NP_WHEN = { wake: 'لما أصحى', work: 'لما أوصل الشغل', out: 'بعد أول مشوار' };
/** سطر بكرة كله: «أحفظ صفحة ٤٨٠ (صفحة واحدة)، الساعة ٨:٠٠ ص، في المكتب» أو «…، لما أصحى». ومن غير «إيه» يبقى فاضي. */
export function decisionText(d = {}) {
  const what = String(d.nextp ?? '').trim();
  if (!what) return '';
  const amt = String(d.npAmt ?? '').trim();
  const at = fmtRemTime(d.npAt);
  const where = String(d.npWhere ?? '').trim();
  return [`${what}${amt ? ` (${amt})` : ''}`, at ? `الساعة ${at}` : NP_WHEN[d.npWhen] || '', inWhere(where)].filter(Boolean).join('، ');
}

/** «في المكتب»: ولو المكان مكتوب أصلاً بـ «في» (زي «في البيت») مابتتكررش. */
export function inWhere(w) {
  const t = String(w ?? '').trim();
  if (!t) return '';
  return /^(في|فى)\s/.test(t) ? t : `في ${t}`;
}

/** الدقايق من بداية اليوم المنطقي: الساعة قبل dayStart تبع آخر الليلة، مش أول النهار. */
function dayMin(m, dayStart) {
  return m < dayStart * 60 ? m + 1440 : m;
}

/** فاضل كام دقيقة على ميعاد النوم (بالسالب لو عدّى). نوم ١٢:٣٠ بالليل تبع نفس اليوم مش اليوم اللي بعده. */
export function bedtimeLeft(bed, hour, minute = 0, dayStart = DAY_START) {
  const m = mins(bed);
  if (m == null) return null;
  return dayMin(m, dayStart) - dayMin(hour * 60 + minute, dayStart);
}

/** المهمة المتأخرة «قسّمها»: «مذاكرة التلخيص» ← «٢٥ دقيقة: مذاكرة التلخيص». ولو اتقسمت قبل كده البداية مابتتكررش. */
export const SPLIT_MIN = 25;
export function splitTaskTitle(t) {
  const base = String(t ?? '').trim().replace(/^(٢٥|25) دقيقة: /, '');
  return `${fmtNum(SPLIT_MIN)} دقيقة: ${base}`;
}

// ---------- الأفكار ----------
/** المثبتة الأول، وبعدين الأحدث. */
export function sortIdeas(ideas) {
  return [...(ideas || [])].sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (b.at || 0) - (a.at || 0));
}

/** بيوحّد الحروف اللي بتتكتب بأكتر من شكل، عشان "اسكندرية" تلاقي "إسكندريه". */
export function normAr(s) {
  return toEn(s)
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

/** البحث في النص والتصنيف. */
export function searchIdeas(ideas, q) {
  const n = normAr(q);
  if (!n) return ideas || [];
  return (ideas || []).filter((i) => normAr(`${i.t} ${i.c}`).includes(n));
}

const MONTHS = ['ينا', 'فبر', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
/** '2026-11-18' أو timestamp → "١٨ نوف" */
export function shortDate(v) {
  const d = typeof v === 'number' ? new Date(v) : new Date(`${v}T12:00:00`);
  return `${fmtNum(d.getDate())} ${MONTHS[d.getMonth()]}`;
}

/** "٢٠ نوفمبر" */
export function longDate(key) {
  return new Date(`${key}T12:00:00`).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
}

// ---------- الفترات وتحدّي الفترة (list/periods) ----------
/** الفترة اللي فيها اليوم ده، أو null. */
export function periodOf(periods, key) {
  return (periods || []).find((p) => p.from <= key && key <= p.to) || null;
}
/** أول فترة أيامها داخلة في أيام p (غيرها هي)، أو null. فترتين على نفس اليوم: التانية مابتبانش. */
export function periodOverlap(periods, p) {
  return (periods || []).find((x) => String(x.id) !== String(p.id ?? '') && x.from <= p.to && x.to >= p.from) || null;
}
/** يوم كام من كام: { n: 3, of: 11 } */
export function periodDay(p, key) {
  if (!p) return null;
  const days = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
  return { n: days(p.from, key) + 1, of: days(p.from, p.to) + 1 };
}
/** فترة جديدة من يوم معيّن، افتراضي ١١ يوم (أو أي مدة تختارها، ومعاها اسم وتحدّي اختياري). */
export function newPeriod(from, len = 11, extra = {}) {
  return { id: uid(), from, to: addDays(from, Math.max(1, len) - 1), ...extra };
}
/** "٢٠ – ٣٠ نوفمبر" ، "٢٨ نوفمبر – ٨ ديسمبر" */
export function periodLabel(p) {
  const [a, b] = [new Date(`${p.from}T12:00:00`), new Date(`${p.to}T12:00:00`)];
  if (p.from.slice(0, 7) === p.to.slice(0, 7)) return `${fmtNum(a.getDate())} – ${longDate(p.to)}`;
  // نفس الشهر في سنتين: من غير السنة كانت «٣١ – ٣١ ديسمبر»
  if (a.getMonth() === b.getMonth()) return `${longDate(p.from)} ${arDigits(p.from.slice(0, 4))} – ${longDate(p.to)} ${arDigits(p.to.slice(0, 4))}`;
  return `${longDate(p.from)} – ${longDate(p.to)}`;
}
/** بداية ملخص الفلوس: أول الفترة اللي فيها النهارده، ولو مفيش فترة: أول الشهر. */
export function summaryStart(periods, today) {
  const p = periodOf(periods, today);
  return p ? { from: p.from, title: `من ${longDate(p.from)} لحد دلوقتي`, to: p.to } : { from: `${today.slice(0, 8)}01`, title: 'من أول الشهر لحد دلوقتي', to: '' };
}

/**
 * تقييم تحدّي الفترة (اكتساب عادة / إزالة عادة / خطوات تخلّصها / رقم توصله أو سقف).
 * period.goal = { title, kind, source, target, unit?, dir?, steps?, log?, val? }
 * source = 'goal:<id>': التحدّي مشروع من «الخطة»، وتقدّمه من خطواته ومهامه المربوطة (محتاج goals وtasks).
 */
export function evalPeriodGoal(period, { days = [], metrics = [], goals = [], tasks = [], today = dayKeyAt(), settings } = {}) {
  const g = period?.goal;
  if (!period || !g || !g.title) return null;
  const cfg = normalizeSettings(settings);
  const tp = goalTimeProgress(period, today);
  const ended = today > period.to;
  const inRange = (days || []).filter((x) => x.key >= period.from && x.key <= period.to);
  const byKey = new Map(inRange.map((x) => [x.key, x.data || {}]));

  const kind = g.kind || 'build';
  const kindMeta = PERIOD_GOAL_KINDS.find(([k]) => k === kind) || PERIOD_GOAL_KINDS[0];
  const src = g.source || (kind === 'project' ? 'steps' : 'manual');
  const dir = g.dir === 'max' ? 'max' : 'min';

  let cur = 0;
  // «نص ساعة» هدف صالح. عدد الأيام (اكتساب وإزالة) أقله ١
  let target = ['build', 'quit'].includes(kind) ? Math.max(1, +g.target || tp.daysTotal) : +g.target > 0 ? +g.target : tp.daysTotal;
  let unit = g.unit || '';
  let pct = 0;
  let streak = 0;
  let slipped = 0;
  let sourceLabel = 'تسجيل يدوي';
  let steps = null;
  let nextStep = '';
  let projectId = '';
  let title = g.title;
  let left = 0;
  const todayVal = g.log?.[today];

  // مساعدة لحساب أطول سلسلة متواصلة جوه الفترة
  const calcStreak = (passFn) => {
    let best = 0;
    let run = 0;
    for (let i = 0; i < tp.daysTotal; i += 1) {
      const k = addDays(period.from, i);
      if (k > today && !ended) break;
      if (passFn(k, byKey.get(k) || {})) {
        run += 1;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    return best;
  };

  if (kind === 'build') {
    unit = unit || 'يوم';
    if (src === 'manual') {
      sourceLabel = 'تسجيل يومي بدوسة';
      const pass = (k) => (g.log?.[k] || 0) >= 1;
      for (let i = 0; i < tp.daysTotal; i += 1) if (pass(addDays(period.from, i))) cur += 1;
      streak = calcStreak(pass);
    } else if (src === 'sleep') {
      sourceLabel = `تلقائي: نوم من ${fmtNum(cfg.sleepTarget)} لـ ${fmtNum(cfg.sleepMax)} س`;
      // اليوم بيتحسب بس لو النوم بين المطلوب والحد: النوم الكتير مش نجاح
      const pass = (_k, d) => {
        const sm = sleepTotal(d);
        return sm != null && sm >= cfg.sleepTarget * 60 && sm <= cfg.sleepMax * 60;
      };
      cur = inRange.filter(({ key, data }) => pass(key, data)).length;
      streak = calcStreak(pass);
    } else if (src === 'salah') {
      sourceLabel = 'تلقائي: الصلوات ٥/٥';
      const pass = (_k, d) => (+d.salah || 0) >= 5;
      cur = inRange.filter(({ key, data }) => pass(key, data)).length;
      streak = calcStreak(pass);
    } else if (src.startsWith('habit:')) {
      const hk = src.slice(6);
      sourceLabel = `تلقائي: عادة «${allHabitLabel(hk, cfg)}»`;
      cur = r1(inRange.reduce((a, { data }) => a + (data[hk] === 2 ? 1 : data[hk] === 1 ? 0.5 : 0), 0));
      streak = calcStreak((_k, d) => d[hk] === 2);
    } else if (src.startsWith('metric:')) {
      const mid = src.slice(7);
      const met = (metrics || []).find((m) => String(m.id) === String(mid));
      sourceLabel = met ? `تلقائي: مقياس «${met.n}»` : 'تلقائي من مقاييسي';
      const pass = (_k, d) => {
        const v = d.m?.[mid];
        if (!has(v)) return false;
        return met?.t === 'tri' ? +v === 2 : true;
      };
      cur = inRange.filter(({ key, data }) => pass(key, data)).length;
      streak = calcStreak(pass);
    }
    pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  } else if (kind === 'quit') {
    unit = unit || 'يوم نضيف';
    if (src === 'manual') {
      sourceLabel = 'متابعة يومية (نضيف / وقعت)';
      const pass = (k) => g.log?.[k] === 1;
      for (let i = 0; i < tp.daysTotal; i += 1) {
        const v = g.log?.[addDays(period.from, i)];
        if (v === 1) cur += 1;
        else if (v === 0) slipped += 1;
      }
      streak = calcStreak(pass);
    } else if (src === 'screen') {
      sourceLabel = `تلقائي: شاشة ≤ ${fmtNum(cfg.screenLimit)} س`;
      const pass = (_k, d) => {
        const sm = has(d.screen) ? screenMin(d.screen) : null;
        return sm != null && sm <= cfg.screenLimit * 60;
      };
      cur = inRange.filter(({ key, data }) => pass(key, data)).length;
      slipped = inRange.filter(({ data }) => {
        const sm = has(data.screen) ? screenMin(data.screen) : null;
        return sm != null && sm > cfg.screenLimit * 60;
      }).length;
      streak = calcStreak(pass);
    } else if (src === 'distract') {
      sourceLabel = 'تلقائي: صفر ساعات تشتيت';
      const pass = (_k, d) => {
        const tb = timeByCat(d, cfg);
        return tb.total > 0 && !(tb.by.distract > 0);
      };
      cur = inRange.filter(({ key, data }) => pass(key, data)).length;
      slipped = inRange.filter(({ data }) => (timeByCat(data, cfg).by.distract || 0) > 0).length;
      streak = calcStreak(pass);
    }
    pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  } else if (kind === 'project') {
    if (src.startsWith('goal:')) {
      // مشروع من «الخطة»: مفيش خطوات خاصة بالفترة، بنعدّ خطوات المشروع نفسه ومهامه المربوطة.
      // اللي خلص قبل أول الفترة مش من شغلها: المطلوب من الفترة هو اللي كان فاضل يوم ما بدأت (والخطوة القديمة من غير يوم بتتحسب قبلها).
      projectId = src.slice(5);
      const proj = (goals || []).find((x) => String(x.id) === projectId) || null;
      const pSteps = Array.isArray(proj?.steps) ? proj.steps : [];
      const linked = (tasks || []).filter((t) => String(t.goalId || '') === projectId);
      const total = pSteps.length + linked.length;
      // اللي خلص بعد آخر الفترة مش من نتيجتها
      const doneOn = [...pSteps.filter((x) => x.done).map((x) => x.doneOn || ''), ...linked.filter((t) => t.done).map((t) => taskDay(t, cfg.dayStart))];
      const doneAll = doneOn.filter((k) => k <= period.to).length;
      const before = doneOn.filter((k) => k < period.from).length;
      left = total - doneAll;
      cur = doneAll - before;
      target = total - before;
      if (total && !target) { cur = total; target = total; }
      unit = 'خطوة';
      pct = target ? Math.min(100, Math.round((cur / target) * 100)) : 0;
      nextStep = pSteps.find((x) => !x.done)?.t || linked.find((t) => !t.done)?.t || '';
      sourceLabel = proj ? 'من خطوات المشروع ومهامه' : 'المشروع ده اتمسح';
      if (proj?.t) title = proj.t;
    } else if (src === 'steps') {
      steps = Array.isArray(g.steps) ? g.steps : [];
      cur = steps.filter((x) => x.done).length;
      target = steps.length;
      unit = 'خطوة';
      pct = target ? Math.round((cur / target) * 100) : 0;
      nextStep = steps.find((x) => !x.done)?.t || '';
      sourceLabel = 'خطوات المشروع';
    } else if (src === 'work') {
      sourceLabel = 'تلقائي: ساعات الشغل';
      unit = unit || 'ساعة';
      cur = r1(inRange.reduce((a, { data }) => a + Math.max(workTotal(data), timeByCat(data, cfg).by.work || 0), 0));
      pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
    } else if (src.startsWith('proj:')) {
      const pName = src.slice(5);
      const want = normAr(pName);
      sourceLabel = `تلقائي: تصنيف الشغل «${pName}»`;
      unit = unit || 'ساعة';
      cur = r1(inRange.reduce((a, { data }) => a + workRows(data).filter((w) => want && normAr(w.p) === want).reduce((x, w) => x + w.h, 0), 0));
      pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
    } else {
      sourceLabel = 'تحديث يدوي';
      cur = Math.max(0, r1(+g.val || 0));
      pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
    }
  } else {
    // target (رقم توصله أو سقف)
    if (src === 'spend') {
      sourceLabel = 'تلقائي: مصاريف الفترة';
      unit = unit || 'ج';
      cur = r2(inRange.reduce((a, { data }) => a + expTotal(data), 0));
    } else if (src === 'income') {
      sourceLabel = 'تلقائي: دخل الفترة';
      unit = unit || 'ج';
      cur = r2(inRange.reduce((a, { data }) => a + incomeTotal(data), 0));
    } else if (src === 'work') {
      sourceLabel = 'تلقائي: ساعات الشغل';
      unit = unit || 'ساعة';
      cur = r1(inRange.reduce((a, { data }) => a + Math.max(workTotal(data), timeByCat(data, cfg).by.work || 0), 0));
    } else if (src.startsWith('metric:')) {
      const mid = src.slice(7);
      const met = (metrics || []).find((m) => String(m.id) === String(mid));
      sourceLabel = met ? `تلقائي: مقياس «${met.n}»` : 'تلقائي من مقاييسي';
      unit = unit || met?.u || '';
      cur = r1(inRange.reduce((a, { data }) => {
        const v = data.m?.[mid];
        if (!has(v)) return a;
        if (met?.t === 'tri') return a + (+v === 2 ? 1 : +v === 1 ? 0.5 : 0);
        return a + (numOf(v) || 0);
      }, 0));
    } else {
      sourceLabel = 'تحديث يدوي';
      cur = Math.max(0, r1(+g.val || 0));
    }
    pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  }

  const isCap = kind === 'target' && dir === 'max';
  let succeeded = false;
  let isBehind = false;
  let status = 'done';
  let statusText = '';
  let paceText = '';

  if (isCap) {
    const over = cur > target;
    succeeded = !over && ended;
    isBehind = over || (!ended && tp.timePct > 0 && pct > tp.timePct + 8);
    status = isBehind ? 'attn' : 'done';
    if (over) {
      statusText = 'عدّيت السقف';
      paceText = `زيادة ${fmtMoney(cur - target)} ${unit}`.trim();
    } else if (ended) {
      statusText = 'نجحت الفترة ✓';
      paceText = `تحت السقف بـ ${fmtMoney(target - cur)} ${unit}`.trim();
    } else if (isBehind) {
      statusText = 'محتاج تركيز';
      paceText = `فاضل ${fmtMoney(target - cur)} ${unit}، ${fmtDays(tp.daysLeft)}`.trim();
    } else {
      statusText = 'على الطريق';
      paceText = `تحت السقف، فاضل ${fmtMoney(target - cur)} ${unit}`.trim();
    }
  } else {
    succeeded = target > 0 && cur >= target;
    isBehind = !succeeded && (ended || (tp.timePct > 0 && pct + 8 < tp.timePct));
    status = isBehind ? 'attn' : 'done';
    if (succeeded) {
      statusText = ended ? 'نجحت الفترة ✓' : 'عدّيت التحدّي ✓';
      paceText = streak >= 2 ? `أطول سلسلة ${fmtDays(streak)}` : 'التحدّي اتحقق بالكامل';
    } else if (ended) {
      statusText = `وصلت ${fmtNum(pct)}٪`;
      paceText = `انتهت الفترة (${fmtMoney(cur)} من ${fmtMoney(target)} ${unit})`.trim();
    } else if (isBehind) {
      statusText = 'محتاج تركيز';
      paceText = tp.daysLeft > 0 ? `فاضل ${fmtMoney(Math.max(0, target - cur))} ${unit}، ${fmtDays(tp.daysLeft)}`.trim() : 'آخر يوم في الفترة';
    } else {
      statusText = 'على الطريق';
      paceText = streak >= 2 && (kind === 'build' || kind === 'quit')
        ? `سلسلة ${fmtDays(streak)}، فاضل ${fmtDays(tp.daysLeft)}`
        : tp.daysLeft > 0 ? `فاضل ${fmtDays(tp.daysLeft)} في الفترة` : 'آخر يوم في الفترة';
    }
  }

  return {
    title, kind, kindLabel: kindMeta[1], kindIcon: kindMeta[2], source: src, sourceLabel,
    cur, target, unit, pct, streak, slipped, isCap, succeeded, ended, status, isBehind,
    statusText, paceText, steps, nextStep, todayVal, projectId, left,
    daysTotal: tp.daysTotal, daysPassed: tp.daysPassed, daysLeft: tp.daysLeft, timePct: tp.timePct,
  };
}

export function periodGoalDigestLines(periods, ctx) {
  const cur = periodOf(periods, ctx?.today || dayKeyAt());
  if (!cur?.goal) return [];
  const ev = evalPeriodGoal(cur, ctx);
  if (!ev) return [];
  return [
    `تحدّي الفترة الحالية (${cur.name ? `${clip(cur.name, 40)}، ` : ''}${cur.from} لـ ${cur.to}): ${clip(ev.title, 80)} [${ev.kindLabel}] — ${ev.pct}% (${ev.cur}/${ev.target}${ev.unit ? ` ${ev.unit}` : ''}، فاضل ${ev.daysLeft} يوم، ${ev.statusText})`,
  ];
}

// ---------- مقاييسي (list/metrics) ----------
export const METRIC_TYPES = [['tri', 'تم / جزئي'], ['count', 'عدّاد'], ['num', 'رقم'], ['time', 'وقت'], ['text', 'كلام']];
export const METRIC_WHEN = [['day', 'طول اليوم'], ...PERIODS.map(([k, l]) => [k, l])];
export const AREAS = ['الشغل والبيزنس', 'الصحة', 'التعلم', 'شخصي'];

/** المجالات: الأساسية، وبعدها أي مجال جديد اتعمل في المقاييس. */
export function metricAreas(metrics) {
  const out = [...AREAS];
  for (const m of metrics || []) if (m.a && !out.includes(m.a)) out.push(m.a);
  return out;
}

/** المقياس يبان في اليوم ده؟ لو مقفول لأ. ولو ليه فترة، بيبان من أول ما الفترة دي تيجي (والأيام اللي فاتت كله باين). */
export function metricVisible(m, cur, today, hour, dayStart = DAY_START) {
  if (!m.on) return false;
  if (!m.w || m.w === 'day') return true;
  const i = PERIODS.findIndex(([k]) => k === m.w);
  return i < 0 || periodPhase(i, cur, today, hour, dayStart) !== 'future';
}

/** [[المجال، [مقاييس]]] بترتيب المجالات. */
export function groupMetrics(metrics) {
  const order = metricAreas(metrics);
  const by = new Map();
  for (const m of metrics || []) {
    const a = m.a || order[0];
    if (!by.has(a)) by.set(a, []);
    by.get(a).push(m);
  }
  return order.filter((a) => by.has(a)).map((a) => [a, by.get(a)]);
}

/** "عدّاد بالكوباية، طول اليوم" */
export function metricDesc(m) {
  const t = (METRIC_TYPES.find(([k]) => k === m.t) || [])[1] || '';
  const w = (METRIC_WHEN.find(([k]) => k === (m.w || 'day')) || [])[1] || '';
  const unit = m.u && (m.t === 'count' || m.t === 'num') ? ` بال${m.u.replace(/^ال/, '')}` : '';
  return `${t}${unit}، ${w}${m.on ? '' : '، مقفول'}`;
}

/** قيمة المقياس للعرض، و'' لو ماتسجلش. */
export function metricValue(m, v) {
  if (m.t === 'tri') return ['', 'جزئي', 'تم'][+v || 0];
  if (v === undefined || v === null || v === '') return '';
  if (m.t === 'count') return fmtNum(+v || 0);
  if (m.t === 'num') return fmtNum(+v);
  if (m.t === 'time') return arDigits(v);
  return String(v);
}

/** إجمالي المصروف والدخل والصافي والمتوسط اليومي والميزانية من from لحد to. */
export function moneySummary(days, from, to, budget = 0) {
  let spent = 0;
  let fixed = 0; // المصاريف الثابتة (إيجار، نت…): جوه «صرفت»، بس برّه السقف
  let income = 0;
  const by = Object.create(null);
  for (const { key, data } of days || []) {
    if (key < from || key > to) continue;
    for (const e of data.exp || []) {
      const a = cents(e.a);
      spent += a;
      if (e.rc != null && e.rc !== '') fixed += a;
      by[e.c] = (by[e.c] || 0) + a;
    }
    income += cents(incomeTotal(data));
  }
  const daysElapsed = Math.max(1, daysBetween(from, to) + 1);
  const variable = spent - fixed;
  const cap = Math.max(0, cents(budget));
  return {
    spent: spent / 100, fixed: fixed / 100, income: income / 100, net: (income - spent) / 100,
    avgPerDay: Math.round(variable / (100 * daysElapsed)), daysElapsed, budget: cap / 100,
    remaining: cap ? (cap - variable) / 100 : 0,
    budgetPct: cap ? Math.min(100, Math.round(variable / cap * 100)) : 0,
    cats: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, a]) => [c, a / 100]),
  };
}

/**
 * التصنيفات بعدد مرات التسجيل من from لحد to (الأكتر الأول)، ولو اتساووا بالمبلغ.
 * للفورم: اللي بتسجّله كتير يبقى قريب، مش اللي اتصرف فيه مبلغ كبير مرة واحدة (كورس بـ ٤٠٠).
 */
export function expCatsByUse(days, from, to) {
  const n = {};
  const a = {};
  for (const { key, data } of days || []) {
    if (key < from || key > to) continue;
    for (const e of data?.exp || []) {
      if (e.rc != null && e.rc !== '') continue; // الثابت بيتسجل من «مستحق النهارده»، مش من الفورم
      n[e.c] = (n[e.c] || 0) + 1;
      a[e.c] = (a[e.c] || 0) + (+e.a || 0);
    }
  }
  return Object.keys(n).sort((x, y) => n[y] - n[x] || a[y] - a[x]);
}

/**
 * متوسط الصرف في اليوم من آخر n يوم قبل today (النهارده مش منهم، لأنه لسه ماخلصش).
 * بيتحسب بس من الأيام اللي اتسجل فيها مصروف أو «من غير مصاريف»: اليوم اللي ماتسجلش مش معروف، مش صفر.
 * null لو أقل من ٣ أيام متسجلة.
 */
export function dailySpendAvg(days, today, n = 30) {
  const from = addDays(today, -n);
  let sum = 0;
  let cnt = 0;
  for (const { key, data } of days || []) {
    if (key < from || key >= today) continue;
    if (!(data?.exp || []).length && !data?.noSpend) continue;
    sum += expVarTotal(data); // يوم الإيجار مايبوّظش المتوسط
    cnt += 1;
  }
  return cnt >= 3 ? { avg: Math.round(sum / cnt), days: cnt } : null;
}

/** آخر يوم في شهر اليوم ده: "2026-12-05" → "2026-12-31". */
export function monthEnd(key) {
  const [y, m] = key.split('-').map(Number);
  return `${key.slice(0, 8)}${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
}

/**
 * «مسموحلك X النهارده»: السقف اللي فاضل قبل النهارده متقسّم على الأيام الباقية (والنهارده منهم)،
 * وناقص اللي اتصرف النهارده. الحالة: ok لسه فيه، full خلص بالظبط، over عدّيت مسموح النهارده،
 * cap السقف كله كان خلص قبل النهارده. بيرجّع null لو مفيش سقف أو مفيش آخر للمدة.
 */
export function allowanceToday({ budget = 0, spentBefore = 0, spentToday = 0, today, end }) {
  const cap = +budget || 0;
  if (!cap || !today || !end || end < today) return null;
  const dLeft = daysBetween(today, end) + 1;
  const rem = (cents(cap) - cents(spentBefore)) / 100;
  if (rem <= 0) return { state: 'cap', allow: 0, left: -spentToday, dLeft, rem };
  const allow = Math.floor(rem / dLeft);
  const left = (cents(allow) - cents(spentToday)) / 100;
  return { state: left > 0 ? 'ok' : left === 0 ? 'full' : 'over', allow, left, dLeft, rem };
}

// ---------- اللي عليّا واللي ليّا (list/debts) ----------
/*
 * الدين: { id, who, dir: 'owe' (عليّا لحد) | 'owed' (ليّا عند حد), a, d, note?, pays: [{ d, a }], at }
 * a = المبلغ كله، وpays = الدفعات اللي اتدفعت أو رجعت. السداد مش «صرف» ولا «دخل»:
 * الدين بيقلّ، ومفيش حاجة جديدة اتصرفت، فمش بيدخل في المصاريف ولا السقف (2026-12-09).
 */
export const DEBT_DIR = { owe: 'عليّا', owed: 'ليّا' };

export function debtPaid(d) {
  return (d?.pays || []).reduce((s, p) => s + cents(p.a), 0) / 100;
}
/** اللي فاضل، ومايقلّش عن صفر. */
export function debtLeft(d) {
  return Math.max(0, cents(d?.a) - cents(debtPaid(d))) / 100;
}
/** آخر يوم اتحرك فيه الدين: آخر دفعة، أو يوم ما اتسجل. */
export function debtLastDate(d) {
  return (d?.pays || []).reduce((m, p) => (p.d > m ? p.d : m), d?.d || '');
}
/** المفتوح (الأكبر الأول) واللي خلص (الأحدث الأول)، وإجمالي اللي عليك واللي ليك. */
export function debtsView(debts) {
  const open = [];
  const done = [];
  let owe = 0;
  let owed = 0;
  for (const d of debts || []) {
    const left = debtLeft(d);
    if (left <= 0) {
      done.push(d);
      continue;
    }
    open.push(d);
    if (d.dir === 'owed') owed += cents(left);
    else owe += cents(left);
  }
  open.sort((x, y) => debtLeft(y) - debtLeft(x));
  done.sort((x, y) => debtLastDate(y).localeCompare(debtLastDate(x)));
  return { owe: owe / 100, owed: owed / 100, open, done };
}
/** دفعة جديدة: مابتعدّيش اللي فاضل. بيرجّع الدين الجديد، أو null لو المبلغ مش صحيح أو الدين خلص. */
export function addDebtPay(d, a, day) {
  const left = debtLeft(d);
  const amt = Math.min(cents(a), cents(left)) / 100;
  if (!(amt > 0)) return null;
  return { ...d, pays: [...(d.pays || []), { d: day, a: amt }] };
}

// ---------- الثابت كل شهر (list/recurring) ----------
/*
 * البند: { id, k, n, a, day, c?, cnt?, pre?, turn?, turn2?, ym, at }
 *  k: 'inc' دخل ثابت (القيمة بتتغير)، 'bill' مصروف ثابت، 'inst' قسط، 'gam' جمعية.
 *  a: المبلغ في الشهر (في الدخل: المعتاد، واختياري). day: يوم في الشهر (ولو الشهر أقصر، آخر يوم فيه).
 *  ym: أول شهر اتسجل فيه. cnt (قسط وجمعية): عدد الشهور كلها، وpre: اتدفع منهم كام قبل ما يتسجل.
 *  turn (جمعية): رقم شهر قبضك. turn2 (اختياري): بتتقبض على مرتين، وده شهر القبضة التانية (2027-01-01).
 * الدفع بيتسجل في مستند اليوم، فمسحه من هناك بيرجّع البند «مستحق» (مصدر واحد للحقيقة، 2026-12-09):
 *  دخل ← day.inc بـ rc، ومصروف ثابت ← day.exp بـ rc (صرف حقيقي، بس برّه السقف والمتوسط)،
 *  وقسط وجمعية ← day.mv = [{ rc, a, got? }] (مش صرف: سداد وتحويش، وgot = قبضت الجمعية).
 */
export const RC_KINDS = [['inc', 'دخل ثابت'], ['bill', 'مصروف ثابت'], ['inst', 'قسط'], ['gam', 'جمعية']];
const MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** "2026-12" + ٢ → "2027-02" */
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}
function monthsBetween(a, b) {
  const [y1, m1] = a.split('-').map(Number);
  const [y2, m2] = b.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
/** "2027-02" → "فبراير" (والسنة لو مش السنة دي) */
export function monthName(ym, thisYm = '') {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]}${thisYm && thisYm.slice(0, 4) !== String(y) ? ` ${arDigits(y)}` : ''}`; // السنة من غير فاصلة الآلاف (٢٠٢٧ مش ٢٬٠٢٧)
}
/** ميعاد البند في الشهر ده: يوم ٣١ في فبراير بيبقى آخر فبراير. */
export function rcDueDate(it, ym) {
  const last = +monthEnd(`${ym}-01`).slice(8);
  return `${ym}-${String(Math.min(Math.max(1, Math.round(+it.day || 1)), last)).padStart(2, '0')}`;
}
/** المصروف ده من بند ثابت؟ (بيتحسب في «صرفت»، بس برّه السقف والمتوسط وترتيب التصنيفات) */
const isFixed = (e) => e?.rc != null && e.rc !== '';
/** مصاريف اليوم من غير الثابت. */
export function expVarTotal(day) {
  return (day?.exp || []).reduce((s, e) => s + (isFixed(e) ? 0 : cents(e.a)), 0) / 100;
}
/** كل تسجيلات البند في الأيام، من الأقدم: [{ key, a, got }] */
export function rcLog(it, days) {
  const field = it.k === 'inc' ? 'inc' : it.k === 'bill' ? 'exp' : 'mv';
  const out = [];
  for (const { key, data } of days || []) {
    for (const e of data?.[field] || []) {
      if (String(e.rc) === String(it.id)) out.push({ key, ...(e.id != null ? { id: e.id } : {}), a: +e.a || 0, got: !!e.got });
    }
  }
  return out.sort((x, y) => x.key.localeCompare(y.key));
}

/**
 * حالة البند في شهر today:
 *  paid: اتدفع/نزل الشهر ده، due: ميعاده، need: لسه مستحق، done: القسط أو الجمعية خلصوا،
 *  a: المبلغ المقترح (الدخل: آخر مرة نزل، أو المعتاد)، left/leftA: شهور وفلوس فاضلة في القسط،
 *  idx: رقم شهر الجمعية، getYm/get: شهر القبضة الجاية، ولو جه ولسه ماقبضتش.
 *  parts: بتتقبض على كام مرة، getN: رقم القبضة الجاية، getA: مبلغها، gotA: اتقبض كام، got: اتقبضت كلها.
 */
export function rcState(it, days, today) {
  const ym = today.slice(0, 7);
  const log = rcLog(it, days);
  const pays = log.filter((l) => !l.got);
  const thisMonth = pays.filter((l) => l.key.slice(0, 7) === ym);
  const due = rcDueDate(it, ym);
  const st = {
    it, ym, due, paid: thisMonth.length > 0, paidA: thisMonth.reduce((s, l) => s + cents(l.a), 0) / 100,
    late: due < today, todayRecs: log.filter((l) => l.key === today), done: false, need: false, a: +it.a || 0,
  };
  const started = ym >= (it.ym || ym);
  if (it.k === 'inc') {
    const last = pays.at(-1);
    if (last) st.a = last.a;
  }
  if (it.k === 'inst' && cents(it.a) > 0) {
    const unit = cents(it.a);
    const paid = (+it.pre || 0) * unit + pays.reduce((s, l) => s + cents(l.a), 0);
    const count = +it.cnt || 0;
    st.paidN = Math.min(count, Math.floor(paid / unit));
    st.left = count - st.paidN;
    st.leftA = Math.max(0, count * unit - paid) / 100;
    st.done = !st.leftA;
    st.paid = cents(st.paidA) >= unit || st.done;
    if (!st.paid) st.a = Math.min(unit - cents(st.paidA), cents(st.leftA)) / 100;
  }
  if (it.k === 'gam') {
    st.idx = (+it.pre || 0) + 1 + monthsBetween(it.ym || ym, ym);
    st.done = st.idx > (+it.cnt || 0);
    // شهر القبض ثابت: من أول شهر اتسجلت فيه (رقمه pre + 1)، مش من الشهر اللي إحنا فيه
    const turn = +it.turn || 1;
    const two = +it.turn2 > turn;
    const pre = +it.pre || 0;
    const total = cents(it.a) * (+it.cnt || 0);
    const half = Math.round(total / 2);
    const gots = log.filter((l) => l.got);
    // على مرتين: قبضة شهرها عدّى قبل ما تضيف الجمعية هنا = قبضتها وقتها، فمابنطلبهاش تاني
    st.before = two ? (+it.turn2 <= pre ? 2 : turn <= pre ? 1 : 0) : 0;
    const n = st.before + gots.length;
    const sum = gots.reduce((s, l) => s + cents(l.a), 0) + (st.before === 2 ? total : st.before ? half : 0);
    st.parts = two ? 2 : 1;
    st.got = two ? n >= 2 || (n > 0 && sum >= total) : n > 0;
    st.gotA = sum / 100;
    st.getN = two && n > 0 ? 2 : 1;
    st.getYm = addMonths(it.ym || ym, (st.getN === 2 ? +it.turn2 : turn) - (pre + 1));
    // التانية = كل اللي فاضل، مش النص: لو الأولى جت أقل، الفرق بييجي معاها
    st.getA = (!two ? total : st.getN === 2 ? Math.max(0, total - sum) : half) / 100;
    st.getDue = rcDueDate(it, st.getYm);
    st.get = !st.got && st.getYm <= ym && st.getDue <= today;
  }
  st.need = started && !st.done && !st.paid;
  return st;
}

/** «مستحق النهارده»: now = ميعاده جه أو عدّى الشهر ده، soon = خلال ٣ أيام. */
export function rcDue(items, days, today) {
  const now = [];
  const soon = [];
  const soonEnd = addDays(today, 3);
  for (const it of items || []) {
    const st = rcState(it, days, today);
    if (st.need && st.due <= today) now.push(st);
    else if (st.need && st.due <= soonEnd) soon.push(st);
    if (st.get) now.push({ ...st, due: st.getDue, getting: true });
    // القبض جاي خلال ٣ أيام، في الشهر ده أو أول اللي بعده
    else if (it.k === 'gam' && !st.got && st.getDue > today && st.getDue <= soonEnd) soon.push({ ...st, due: st.getDue, getting: true });
    const nextMonth = addMonths(today.slice(0, 7), 1);
    const upcoming = rcState(it, days, nextMonth + '-01');
    if (upcoming.due > today && upcoming.due <= soonEnd && upcoming.need) soon.push(upcoming);
  }
  const by = (x, y) => x.due.localeCompare(y.due);
  return { now: now.sort(by), soon: soon.sort(by) };
}

/** المتوقع كل شهر: الدخل الثابت، والمصاريف الثابتة، والأقساط والجمعيات اللي لسه شغالة. */
export function rcMonthly(items, days, today) {
  const t = { inc: 0, bill: 0, inst: 0, gam: 0 };
  for (const it of items || []) {
    const st = rcState(it, days, today);
    if (st.done) continue;
    t[it.k] += cents(it.k === 'inst' ? it.a : st.a);
  }
  return { inc: t.inc / 100, bill: t.bill / 100, inst: t.inst / 100, gam: t.gam / 100,
    out: (t.bill + t.inst + t.gam) / 100 };
}

// ---------- بحوّش لإيه (list/savings) ----------
/*
 * الهدف: { id, n, target, by?: 'YYYY-MM' (آخر شهر عشان توصل), moves: [{ d, a }], at }
 * a موجب = حطّيت فيه، وسالب = سحبت منه. التحويش مش صرف: الفلوس لسه بتاعتك، بس اتجنّبت لهدف.
 * الحركات جوه الهدف نفسه زي دفعات الدين، مش في مستند اليوم، لأن مفيش حاجة تانية في اليوم بتتأثر بيها (2026-12-09).
 */
export function svSaved(g) {
  return Math.max(0, (g?.moves || []).reduce((s, m) => s + cents(m.a), 0)) / 100;
}
/** السحب لا يمكن أن يتجاوز المتاح عند أي نقطة من سجل الحركات. */
export function validSvMoves(moves) {
  let balance = 0;
  for (const move of moves) {
    balance += cents(move.a);
    if (balance < 0 || !Number.isSafeInteger(balance)) return false;
  }
  return true;
}
export function svLeft(g) {
  return Math.max(0, cents(g?.target) - cents(svSaved(g))) / 100;
}
/** صافي اللي اتحط في الهدف في شهر معيّن ("2026-12"). */
export function svMonthIn(g, ym) {
  return (g?.moves || []).reduce((s, m) => s + (String(m.d).startsWith(ym) ? cents(m.a) : 0), 0) / 100;
}
const up10 = (x) => Math.ceil(x / 10) * 10;
/**
 * الهدف ماشي إزاي: محوّش كام، والنسبة، ولو ليه ميعاد: محتاج كام في الشهر.
 * القسط الشهري بيتحسب من اللي كان فاضل أول الشهر ده، فمابيتغيّرش كل ما تحط جزء في نفس الشهر.
 * من غير ميعاد: بعد شهرين تحويش، بيقول هتوصل إمتى بمعدّلك.
 */
export function svPlan(g, today) {
  const ym = today.slice(0, 7);
  const target = +g?.target || 0;
  const saved = svSaved(g);
  const left = svLeft(g);
  const pct = target > 0 ? Math.min(100, Math.floor((saved / target) * 100)) : 0;
  const thisMonth = svMonthIn(g, ym);
  const r = { saved, left, pct, thisMonth, done: target > 0 && left <= 0 };
  if (r.done) return r;
  if (g.by) {
    const n = monthsBetween(ym, g.by) + 1;
    if (n <= 0) return { ...r, late: true };
    const leftStart = Math.max(0, cents(target) - cents(saved) + cents(thisMonth)) / 100;
    const perMonth = up10(leftStart / n);
    return { ...r, months: n, perMonth, monthLeft: Math.max(0, cents(perMonth) - cents(thisMonth)) / 100 };
  }
  const first = (g.moves || []).reduce((m, x) => (!m || x.d < m ? x.d : m), '');
  if (first && saved > 0) {
    const m = monthsBetween(first.slice(0, 7), ym) + 1;
    if (m >= 2) {
      const rate = saved / m;
      return { ...r, rate: Math.round(rate), eta: addMonths(ym, Math.ceil(left / rate)) };
    }
  }
  return r;
}
/** حركة جديدة: السحب مابيعدّيش اللي محوّش. بيرجّع الهدف الجديد، أو null. */
export function addSvMove(g, a, day) {
  let amt = +a || 0;
  if (amt < 0) amt = -Math.min(-amt, svSaved(g));
  if (!amt) return null;
  return { ...g, moves: [...(g.moves || []), { d: day, a: amt }] };
}
/** المفتوح (اللي ليه ميعاد الأقرب الأول، وبعده الأقرب للوصول) واللي وصل، وإجمالي المحوّش في كل الأهداف. */
export function svView(goals, today) {
  const open = [];
  const done = [];
  let total = 0;
  for (const g of goals || []) {
    total += cents(svSaved(g));
    (svPlan(g, today).done ? done : open).push(g);
  }
  const pct = (g) => svPlan(g, today).pct;
  open.sort((x, y) => (x.by || '9999').localeCompare(y.by || '9999') || pct(y) - pct(x));
  return { open, done, total: total / 100 };
}

// ---------- فلوسي فين (list/accounts) ----------
/*
 * الحساب: { id, n, since: 'YYYY-MM-DD', def?: true, adj: [{ d, a, first? }], at }
 * الرصيد مش متخزن: بيتحسب من كل اللي اتسجل من يوم since (قيمة محسوبة):
 *   المصاريف (−) والدخل (+) والأقساط والجمعية (mv) ودفعات الديون والتحويلات (day.tr = [{ f, t, a }])،
 *   وadj = الرصيد في الأول (first) وفروق «طابق».
 * أي تسجيل عليه ac = id الحساب. اللي من غير ac (أو حسابه اتمسح) بيروح للحساب الأساسي (2026-12-09)،
 * إلا في يوم since نفسه: من ساعة أول حساب، كل تسجيل جديد بيتختم بـ ac، فاللي من غير ac في اليوم ده
 * اتسجل قبل ما الحساب يتضاف، وهو جوه الرصيد اللي كتبته. كده الرصيد الأول = اللي كتبته بالظبط.
 * التحويش لهدف مش بيطلّع فلوس من الحساب: الفلوس لسه فيه، بس متجنّبة.
 */
export function acDefault(accounts) {
  const list = accounts || [];
  return list.find((x) => x.def) || list[0] || null;
}
export function canTransfer(accounts, from, to, date) {
  if (String(from) === String(to) || !validDay(date)) return false;
  return [from, to].every(id => accounts.some(a => String(a.id) === String(id) && (!a.since || a.since <= date)));
}

export function currentExpenseIndex(draft, day, rows) {
  if (!draft || day !== draft.key) return -1;
  const { item, i } = draft;
  const index = item.id == null ? i : rows.findIndex(r => String(r.id) === String(item.id));
  return index >= 0 && same(rows[index], item) ? index : -1;
}

/**
 * تحويل بيتحسب في الأرصدة: الحسابين موجودين وصالحين، أو واحد منهم اتمسح من جهاز وإنت بتحوّل من التاني قبل المزامنة.
 * ساعتها الفلوس خرجت من الحساب الباقي بجد (واسم التاني «حساب اتمسح»).
 */
export function knownTransfer(accounts, from, to, date) {
  const find = (id) => (accounts || []).find((x) => String(x.id) === String(id));
  const [a, b] = [find(from), find(to)];
  if (a && b) return canTransfer(accounts, from, to, date);
  const one = a || b;
  return !!one && String(from) !== String(to) && date >= (one.since || '');
}

/** كل حركات الحساب (الأحدث الأول): { d, a, t, k: exp|inc|mv|debt|tr|adj, i? }. ctx = { accounts, days, debts, recurring } */
export function acFlows(acc, ctx) {
  const { accounts = [], days = [], debts = [], recurring = [] } = ctx;
  const ids = new Set(accounts.map((x) => String(x.id)));
  const defId = String(acDefault(accounts)?.id ?? acc.id);
  const since = acc.since || '';
  const own = (ac, d) => {
    if (ac != null && ids.has(String(ac))) return String(ac) === String(acc.id);
    // الحركة التي فقدت حسابها كانت مسجلة بالفعل يوم إنشاء الحساب الأساسي.
    if (ac != null) return defId === String(acc.id) && d >= since;
    return defId === String(acc.id) && d > since;
  };
  const nameOf = (id) => accounts.find((x) => String(x.id) === String(id))?.n || 'حساب اتمسح';
  const rcName = (id) => recurring.find((x) => String(x.id) === String(id))?.n || 'قسط';
  const out = [];
  for (const { key, data } of days) {
    if (!data || key < since) continue;
    for (const e of data.exp || []) if (own(e.ac, key)) out.push({ d: key, a: -(+e.a || 0), t: e.w || e.c || 'مصروف', k: 'exp' });
    for (const e of data.inc || []) if (own(e.ac, key)) out.push({ d: key, a: +e.a || 0, t: e.w || e.c || 'دخل', k: 'inc' });
    if (+toEn(data.income) > 0 && own(null, key)) out.push({ d: key, a: +toEn(data.income), t: 'دخل', k: 'inc' });
    for (const m of data.mv || []) if (own(m.ac, key)) out.push({ d: key, a: m.got ? +m.a || 0 : -(+m.a || 0), t: `${m.got ? 'قبضت ' : ''}${rcName(m.rc)}`, k: 'mv' });
    (data.tr || []).forEach((x, i) => {
      // تحويل قديم غير صالح ماينفعش يغيّر رصيد طرف واحد.
      if (!knownTransfer(accounts, x.f, x.t, key)) return;
      if (String(x.f) === String(acc.id)) out.push({ d: key, a: -(+x.a || 0), t: `تحويل لـ ${nameOf(x.t)}`, k: 'tr', i, row: x });
      if (String(x.t) === String(acc.id)) out.push({ d: key, a: +x.a || 0, t: `تحويل من ${nameOf(x.f)}`, k: 'tr', i, row: x });
    });
  }
  for (const db of debts) {
    for (const p of db.pays || []) {
      if (p.d < since || !own(p.ac, p.d)) continue;
      const owed = db.dir === 'owed';
      out.push({ d: p.d, a: owed ? +p.a || 0 : -(+p.a || 0), t: `${owed ? 'استلمت من' : 'دفعت لـ'} ${db.who}`, k: 'debt' });
    }
  }
  // «مظبوط» بيتسجل كحركة صفر (عشان «آخر مطابقة»)، بس مابتظهرش في الحركات
  (acc.adj || []).forEach((x, i) => { if (validDay(x.d) && (x.first || +x.a)) out.push({ d: x.d, a: +x.a || 0, t: x.first ? 'الرصيد في الأول' : 'فرق «طابق»', k: 'adj', i, row: x, first: !!x.first }); });
  // جوه اليوم الواحد: فرق «طابق» الأحدث (بيتعمل بعد ما تسجّل)، والرصيد الأول الأقدم
  const rank = (f) => (f.first ? 2 : f.k === 'adj' ? 0 : 1);
  return out.sort((x, y) => y.d.localeCompare(x.d) || rank(x) - rank(y));
}
export function acBalance(acc, ctx) {
  return acFlows(acc, ctx).reduce((s, f) => s + cents(f.a), 0) / 100;
}
/** حذف الحساب آمن لو مفيش حركة تعتمد على معرّفه أو رصيده. */
export function canDeleteAccount(acc, ctx) {
  const linked = id => id != null && String(id) === String(acc.id);
  return (ctx.accounts || []).length > 1 && acFlows(acc, ctx).every(x => x.first && !x.a) &&
    !(acc.adj || []).some(x => +x.a) &&
    !(ctx.debts || []).some(d => d.pays?.some(p => linked(p.ac))) &&
    !(ctx.days || []).some(({ data }) => data?.tr?.some(x => linked(x.f) || linked(x.t)) ||
      ['exp', 'inc', 'mv'].some(k => data?.[k]?.some(x => linked(x.ac))));
}
/** حساب جديد رصيده دلوقتي = real: الرصيد الأول بيتحسب بحيث اللي اتسجل النهارده قبل ما تضيفه مايتحسبش مرتين. */
export function acNew(fields, real, ctx, today) {
  const acc = { ...fields, since: today, adj: [] };
  const accounts = [...(ctx.accounts || []), acc];
  const cur = acBalance(acc, { ...ctx, accounts });
  return { ...acc, adj: [{ d: today, a: Math.round(((+real || 0) - cur) * 100) / 100, first: true }] };
}
/** «طابق»: الفرق بين اللي معاك فعلاً واللي محسوب، بيتسجل كحركة. بيرجّع { acc, diff } (diff = صفر يعني مظبوط). */
export function acReconcile(acc, real, ctx, today) {
  const diff = Math.round(((+real || 0) - acBalance(acc, ctx)) * 100) / 100;
  if (!diff) return { acc, diff: 0 };
  return { acc: { ...acc, adj: [...(acc.adj || []), { d: acDay(acc, today), a: diff }] }, diff };
}
/** يوم المطابقة. لو غيّرت بداية يومك، «النهارده» ممكن يرجع قبل يوم فتح الحساب، والحفظ كان بيترفض ويقف. */
export const acDay = (acc, today) => (acc?.since > today ? acc.since : today);
/** آخر مرة اتطابق فيها الحساب (أو اتضاف). */
export function acLastCheck(acc) {
  return (acc?.adj || []).reduce((m, x) => (x.d > m ? x.d : m), acc?.since || '');
}

// ---------- النسخة الاحتياطية والمزامنة ----------
export const LIST_NAMES = ['tasks', 'ideas', 'metrics', 'periods', 'goals', 'debts', 'recurring', 'savings', 'accounts'];
export const BACKUP_APP = 'waraqat-alyawm';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// الحركات القديمة مالهاش معرّف. بنطابق كل نسخة من الحركة مرة واحدة حتى لو المبلغ والوصف اتكرروا.
function mergeRows(local, incoming, newer, adjustments = false) {
  const out = local.slice();
  const indices = new Map();
  const key = row => adjustments && row.first ? 'opening' : row.id != null ? 'id:' + row.id : JSON.stringify(row, Object.keys(row).sort());
  local.forEach((row, i) => {
    const k = key(row);
    if (!indices.has(k)) indices.set(k, []);
    indices.get(k).push(i);
  });
  for (const row of incoming) {
    const i = indices.get(key(row))?.shift();
    if (i === undefined) out.push(row);
    else if (newer && (row.id != null || (adjustments && row.first))) out[i] = row;
  }
  return out;
}

export function mergeDoc(id, local, incoming) {
  if (!incoming?.data || typeof incoming.data !== 'object') return null;
  if (!local?.data) return { data: incoming.data, changed: true };
  const newer = (incoming.updatedAt || 0) > (local.updatedAt || 0);
  let data;
  if (isJournalId(id)) {
    // 2026-12-15: الكتابة مستند كامل، دمج الخانات بيرجّع كلام اتمسح
    return { data: newer ? incoming.data : local.data, changed: newer };
  } else if (id === 'list/settings') {
    data = newer ? { ...local.data, ...incoming.data } : { ...incoming.data, ...local.data };
  } else if (id.startsWith('list/')) {
    const items = [...(local.data.items || [])];
    for (const it of incoming.data.items || []) {
      const i = items.findIndex((x) => String(x.id) === String(it.id));
      if (i < 0) items.push(it);
      else {
        const prev = items[i];
        const item = { ...(newer ? it : prev) };
        for (const k of ['moves', 'pays', 'adj']) {
          if (prev[k] || it[k]) item[k] = mergeRows(prev[k] || [], it[k] || [], newer, k === 'adj');
        }
        items[i] = item;
      }
    }
    data = { ...local.data, items };
  } else {
    data = { ...local.data };
    for (const [k, v] of Object.entries(incoming.data)) {
      if (k === 'exp' && local.data.noSpend && !newer) continue;
      if (['exp', 'inc', 'mv', 'tr', 'moments'].includes(k) && Array.isArray(v)) {
        data[k] = mergeRows(data[k] || [], v, newer);
      } else if ((k === 'm' || k === 'hrs') && v && typeof v === 'object' && data[k] && typeof data[k] === 'object') {
        data[k] = newer ? { ...data[k], ...v } : { ...v, ...data[k] };
      } else if (!(k in data) || newer) {
        data[k] = v;
      }
    }
  }
  if (id.startsWith('day/') && data.exp?.length) delete data.noSpend;
  return { data, changed: !same(data, local.data) };
}

const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
const records = xs => Array.isArray(xs) && xs.every(record);
const hasId = x => (typeof x.id === 'string' && !!x.id.trim()) || Number.isFinite(x.id);
const validDay = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && addDays(k, 0) === k;
const strings = (x, keys) => keys.every(k => x[k] == null || typeof x[k] === 'string');
const validHalf = x => record(x) && strings(x, ['c', 't']);
function validRows(rows) {
  if (!records(rows)) return false;
  const ids = new Set();
  for (const row of rows) {
    if (row.id == null) continue;
    if (!hasId(row) || ids.has(String(row.id))) return false;
    ids.add(String(row.id));
  }
  return true;
}

const moneyValue = a => (typeof a === 'number' || (typeof a === 'string' && /^-?\d+(?:\.\d{1,2})?$/.test(a))) &&
  Number.isSafeInteger(cents(a)) && cents(a) / 100 === Number(a);
const positive = a => moneyValue(a) && +a > 0;
const reference = id => hasId({ id });
const dated = row => validDay(row.d) && moneyValue(row.a);
const validMonth = ym => typeof ym === 'string' && validDay(ym + '-01');
const financialLists = ['list/debts', 'list/savings', 'list/accounts', 'list/recurring'];

function validFinancialItem(id, x) {
  if (!hasId(x) || !strings(x, ['who', 'n', 'note'])) return false;
  if (id === 'list/accounts') {
    const adj = x.adj === undefined ? [] : x.adj;
    return (x.since == null || validDay(x.since)) && validRows(adj) &&
      adj.every(m => dated(m) && (!x.since || m.d >= x.since) &&
        (m.first == null || typeof m.first === 'boolean')) && adj.filter(m => m.first).length <= 1;
  }
  if (id === 'list/debts') {
    const pays = x.pays === undefined ? [] : x.pays;
    return (x.d == null || validDay(x.d)) && (x.dir == null || ['owe', 'owed'].includes(x.dir)) &&
      validRows(pays) && pays.every(p => dated(p) && +p.a > 0 && (p.ac == null || reference(p.ac))) &&
      (x.a === undefined ? !pays.length : positive(x.a) && debtPaid(x) <= +x.a);
  }
  if (id === 'list/savings') {
    const moves = x.moves === undefined ? [] : x.moves;
    return (!x.by || validMonth(x.by)) && validRows(moves) && moves.every(m => dated(m) && +m.a !== 0) &&
      (x.target === undefined ? !moves.length : positive(x.target)) && validSvMoves(moves);
  }
  if (x.k === undefined) return x.a === undefined && x.day === undefined && x.ym === undefined;
  const multi = x.k === 'inst' || x.k === 'gam';
  return RC_KINDS.some(([kind]) => kind === x.k) &&
    (x.k === 'inc' && (x.a == null || x.a === '' || x.a === 0) || positive(x.a)) &&
    Number.isInteger(x.day) && x.day >= 1 && x.day <= 31 && (x.ym == null || validMonth(x.ym)) &&
    (!multi || (Number.isSafeInteger(x.cnt) && x.cnt > 0 && Number.isSafeInteger(cents(x.a) * x.cnt) &&
      (x.pre == null || (Number.isInteger(x.pre) && x.pre >= 0 && x.pre < x.cnt)))) &&
    (x.k !== 'gam' || (Number.isInteger(x.turn) && x.turn >= 1 && x.turn <= x.cnt &&
      (x.turn2 == null || (Number.isInteger(x.turn2) && x.turn2 > x.turn && x.turn2 <= x.cnt))));
}

// نفس الفحص قبل الحفظ والرفع والسحب والاستيراد، بما فيه الناتج بعد جمع الحركات.
export function validFinancialData(id, data) {
  if (financialLists.includes(id)) {
    return record(data) && validRows(data.items) && data.items.every(x => validFinancialItem(id, x));
  }
  if (!id.startsWith('day/')) return true;
  if (!record(data)) return false;
  if (data.income != null && data.income !== '' &&
      (!['number', 'string'].includes(typeof data.income) || !moneyValue(toEn(data.income)) || +toEn(data.income) < 0)) return false;
  for (const key of ['exp', 'inc', 'mv', 'tr']) {
    if (!(key in data)) continue;
    if (!validRows(data[key])) return false;
    for (const r of data[key]) {
      if (!positive(r.a) || (r.ac != null && !reference(r.ac)) || (r.rc != null && !reference(r.rc))) return false;
      if (key === 'tr' && (!reference(r.f) || !reference(r.t) || String(r.f) === String(r.t))) return false;
      if (key === 'mv' && (!reference(r.rc) || (r.got != null && typeof r.got !== 'boolean'))) return false;
      if (!strings(r, ['w', 'c'])) return false;
    }
  }
  return true;
}

export function normalizeSpending(id, data) {
  if (!id.startsWith('day/') || !data?.exp?.length || !data.noSpend) return data;
  const copy = { ...data };
  delete copy.noSpend;
  return copy;
}

function validBackupData(id, data) {
  if (!record(data) || !validFinancialData(id, data)) return false;
  if (id.startsWith('day/')) {
    return validDay(id.slice(4)) &&
      (!('moments' in data) || validRows(data.moments)) &&
      (!data.moments || data.moments.every(m => m.why == null || Array.isArray(m.why))) &&
      ['hrs', 'm', 'rvw', 'run', 'ln', 'lnq'].every(k => !(k in data) || record(data[k])) &&
      (!data.hrs || Object.values(data.hrs).every(h => validHalf(h) && (h.b == null || validHalf(h.b)))) &&
      (data.rvw?.next == null || (Array.isArray(data.rvw.next) && data.rvw.next.every(x => x == null || typeof x === 'string'))) &&
      strings(data, ['p1t', 'p2t', 'p3t', 'p4t', 'top', 'dec', 'post', 'postw', 'nextp', 'npWhere', 'npAt', 'npGid', 'npSid', 'npWhen', 'worth']) && strings(data.ln || {}, ['t']) && strings(data.run || {}, ['t']);
  }
  if (id === 'list/settings') {
    return ['habits', 'habitGroups', 'timeCats', 'lifeAreas'].every(k => !(k in data) || records(data[k])) &&
      (!data.habits || data.habits.every(h => typeof h.k === 'string' && (h.chips == null || Array.isArray(h.chips)))) &&
      ['expCats', 'ideaCats', 'projects'].every(k => !(k in data) ||
        (Array.isArray(data[k]) && data[k].every(x => typeof x === 'string')));
  }
  if (isJournalId(id)) return true; // تركيب الكتابة والتحليل بيتراجع قبل الاستيراد في backup.js
  return validRows(data.items) && data.items.every(x => hasId(x) &&
    strings(x, ['t', 'n', 'title', 'who', 'url']) &&
    ['steps', 'moves', 'pays', 'adj'].every(k => !(k in x) || validRows(x[k])) &&
    (id !== 'list/periods' || x.goal == null || (record(x.goal) && (x.goal.steps == null || validRows(x.goal.steps)))) &&
    ['from', 'to', 'due', 'since'].every(k => !x[k] || validDay(x[k])));
}

/** المحلي والمستندات المجهولة مابتدخلش. أي مستند معروف تالف يوقف الملف كله. */
export function parseBackup(text, stats = {}) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('الملف ده مش JSON');
  }
  if (!j || j.app !== BACKUP_APP || !Array.isArray(j.docs)) throw new Error('الملف ده مش نسخة من ورقة اليوم');
  if (j.v !== undefined && j.v !== 1) throw new Error('إصدار النسخة دي مش مدعوم');
  const seen = new Set();
  stats.skipped = 0;
  return j.docs.filter(d => {
    const id = d?.id;
    if (typeof id !== 'string' || !(/^day\/\d{4}-\d{2}-\d{2}$/.test(id) ||
        id === 'list/settings' || LIST_NAMES.some(name => id === 'list/' + name) ||
        (id.startsWith('list/') && isJournalId(id)))) {
      stats.skipped++;
      return false;
    }
    if (seen.has(id) || !validBackupData(id, d.data) ||
        ((isJournalId(id) || d.updatedAt !== undefined) && !Number.isSafeInteger(d.updatedAt))) {
      throw new Error(`النسخة فيها بيانات مش سليمة أو مكررة في ${id}. مفيش حاجة اتغيرت`);
    }
    seen.add(id);
    return true;
  });
}

/** المزامنة: آخر تعديل بيكسب على مستوى المستند كله. */
export function takeRemote(local, remote) {
  return !local || (+remote.updated_at || 0) > (+local.updatedAt || 0);
}

/** حد للاستخدام في الكود عشان الخطة المجانية: عدد طلبات المزامنة في اليوم. */
export function useQuota(meta, today, cap) {
  const m = meta?.day === today ? { ...meta } : { day: today, n: 0 };
  if (m.n >= cap) return { ok: false, meta: m };
  m.n += 1;
  return { ok: true, meta: m };
}

/** "سطر لليوم": لو فيه كلام قبل كده، الجديد بيتضاف بعده بفاصل " · ". */
export function mergeLine(old, line) {
  return has(old) ? `${old} · ${line}` : line;
}

/** السطر بيروح لخانة "عملت إيه" بتاعة الفترة اللي إنت فيها. */
export function lineTarget(hour, dayStart = DAY_START) {
  const [k, label] = periodsFor(dayStart)[periodIndex(hour, dayStart)];
  return { key: `${k}t`, label };
}

/** id قصير ومش بيتكرر للمهام والأفكار. */
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- تقرير الذكاء الاصطناعي: ملخص البيانات ----------
// clip وhmEn وnumOf وweekday وlogged متصدّرين كمان لمحرك أدلة «تقرير الفترة» (js/insight.js)، عشان يقرا اليوم بنفس القواعد
export const clip = (s, n = 200) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
export const hmEn = (min) => { const m = Math.round(min); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
export const numOf = (v) => {
  if (!has(v)) return null;
  const n = Number(toEn(v));
  return Number.isFinite(n) ? n : null;
};
export const weekday = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long' });
const AI_KEYS = ['ai', 'aiw'];
// مفاتيح «مراجعة الأسبوع» (week.js) مش تسجيل لليوم نفسه: السبت اللي فيه ملاحظات المراجعة بس يفضل فاضي
const NOT_LOG_KEYS = [...AI_KEYS, 'rvw', 'rvt'];
export const logged = (d) => Object.keys(d || {}).some((k) => !NOT_LOG_KEYS.includes(k));
const screenMin = (v) => mins(v) ?? (numOf(v) != null ? numOf(v) * 60 : null);

export const HABIT_NUMS = [
  ['wirdp', 'الورد', 'صفحة'], ['exm', 'تمارين', 'دقيقة'], ['engm', 'إنجليزي', 'دقيقة'], ['readp', 'قراءة', 'صفحة'],
  ['techm', 'تعلم تقني', 'دقيقة'], ['caf', 'قهوة/شاي', 'كوباية'], ['relm', 'وقت بدون موبايل', 'دقيقة'],
];

// ---------- نظام الأهداف المتكامل وبنك الأهداف وخريطة جوانب الحياة (list/goals) ----------
export const GOAL_PILLARS = DEFAULT_LIFE_AREAS;
export const GOAL_MODES = [
  ['habit',  'عادة يومية',   'check'],
  ['time',   'وقت / شغل',    'clock'],
  ['metric', 'مقياس / فلوس', 'wallet'],
  ['steps',  'مراحل ومهام',  'tasks'],
  ['manual', 'عدّاد يدوي',   'target'],
];
export const GOAL_HORIZONS = [
  ['period', 'الفترة الحالية'],
  ['week',   'الأسبوع ده'],
  ['month',  'الشهر ده'],
  ['custom', 'تاريخ محدد'],
];

const HABIT_NUM_MAP = new Map(HABIT_NUMS.map(([k, l, u]) => [k, { l, u }]));

/** جوانب الحياة القابلة للتخصيص (بيتها «الخطة ← حياتي»، 2026-12-15). */
export function activeLifeAreas(settings) {
  return normalizeSettings(settings).lifeAreas;
}

// «حياتي»: المجالات بأهدافها وعاداتها (من السبت)، و«أهم حاجة حصلت» في الأيام. اللي بيتقاس مكانه «اتجاهي» (2026-12-25)
export function lifeSummary(s, sys, days) {
  const { today } = s;
  const map = new Map(days.map(d => [d.key, d.data || {}]));
  const week = satWeekKeys(today).filter(k => k <= today).map(k => map.get(k) || {});
  const areas = sys.areas.map(({ area, goals, activeProjects, activeHabits }) => ({
    area, goals, activeProjects,
    habits: activeHabits.map(h => ({
      name: h.n, done: week.filter(d => +d[h.k] > 0).length, of: week.length,
    })),
  }));
  const highlights = days.filter(d => d.key <= today && typeof d.data?.top === 'string' && d.data.top.trim())
    .map(d => ({ day: d.key, title: d.data.top.trim() }))
    .sort((a, b) => b.day.localeCompare(a.day)).slice(0, 12);
  return { areas, highlights };
}

/** خريطة id ← جانب حياة (بتحتفظ بالافتراضي كاحتياطي لأي هدف قديم). */
export function lifeAreaMap(settings) {
  const m = new Map();
  for (const a of DEFAULT_LIFE_AREAS) m.set(a.id, a);
  for (const a of activeLifeAreas(settings)) m.set(a.id, a);
  return m;
}

/** نوع العنصر داخل list/goals: 'goal' (هدف = ليه) أو 'project' (مشروع = إيه اللي هيحققه). */
export function itemKind(g) {
  return g?.kind === 'goal' ? 'goal' : 'project';
}

/** حالة العنصر: 'active' (شغّال دلوقتي) | 'frozen' (مجمّد مش ممسوح) | 'done' (مكتمل). */
export function itemStatus(g) {
  if (!g) return 'frozen';
  if (g.done) return 'done';
  if (g.st === 'frozen' || g.st === 'backlog') return 'frozen';
  return 'active';
}

/** لو تشغيل المشروع incomingId هيعدّي حد الـ ٣ شغّالين، بيرجّع المشروع اللي هيتجمّد مكانه (الأقدم في ترتيب الشغّالين)، وإلا null.
 *  ولو incomingId نفسه شغّال أصلاً، مش بيتحسب، فمفيش حاجة بتتجمّد. */
export function projectToFreeze(goals, incomingId = '') {
  const active = (goals || [])
    .filter((g) => itemKind(g) === 'project' && itemStatus(g) === 'active' && String(g.id) !== String(incomingId || ''))
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.f ? 1 : 0) - (a.f ? 1 : 0) || (b.at || 0) - (a.at || 0));
  return active.length >= ACTIVE_PROJECT_LIMIT ? active[active.length - 1] : null;
}

/** هل الهدف/المشروع مجمّد (في الانتظار للمراجعة)؟ يدعم الاسم القديم backlog والجديد frozen. */
export function isBacklogGoal(g) {
  return !!g && !g.done && (g.st === 'backlog' || g.st === 'frozen');
}

/** مهام النهارده المفتوحة فقط (بحد أقصى ٣ للتركيز). */
export function todayOpenTasks(tasks, today) {
  return (tasks || [])
    .filter((t) => !t.done && t.due && t.due <= today)
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (a.at || 0) - (b.at || 0));
}

/** فحص قاعدة الـ ٣ مهام للنهارده قبل الإضافة أو النقل للنهارده. */
export function canAddTodayTask(tasks, today, excludeId = '') {
  const open = todayOpenTasks(tasks, today).filter((t) => String(t.id) !== String(excludeId));
  return { ok: open.length < TODAY_TASK_LIMIT, count: open.length, limit: TODAY_TASK_LIMIT, open };
}

/** عمر فكرة الهدف في بنك الأهداف (قاعدة التبريد): النهارده / من امبارح / من ٥ أيام. */
export function backlogAgeText(at, today = dayKeyAt(), dayStart = DAY_START) {
  if (!at) return '';
  const k = typeof at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : dayKeyAt(at, dayStart);
  const diff = daysBetween(k, today);
  if (diff <= 0) return 'النهارده';
  if (diff === 1) return 'من امبارح';
  return `من ${fmtDays(diff)}`;
}

/**
 * حالة «مراجعة نهاية الفترة» لبنك الأهداف:
 * بتتنبه لما يكون عندك أهداف في الانتظار + إما النهارده آخر يوم في الفترة الحالية أو آخر فترة انتهت ولسه ماتراجعتش.
 */
export function periodReviewState(periods, goals, today = dayKeyAt()) {
  const count = (goals || []).filter(isBacklogGoal).length;
  const cur = periodOf(periods, today);
  const ended = (periods || [])
    .filter((p) => p?.to && p.to < today)
    .sort((a, b) => b.to.localeCompare(a.to))[0] || null;
  if (!count) return { due: false, reason: null, period: cur || ended || null, count: 0 };
  if (cur && cur.to === today && !cur.reviewedAt) {
    return { due: true, reason: 'last_day', period: cur, count };
  }
  if (!cur && ended && !ended.reviewedAt) {
    return { due: true, reason: 'ended', period: ended, count };
  }
  return { due: false, reason: null, period: cur || ended || null, count };
}

/** نطاق التواريخ الفعلي للهدف حسب الإطار الزمني المختار. */
export function goalRange(hz, today, periods = [], customFrom = '', customTo = '') {
  if (hz === 'period') {
    const p = periodOf(periods, today);
    return p ? { from: p.from, to: p.to } : { from: today, to: addDays(today, 10) };
  }
  if (hz === 'week') {
    const wk = satWeekKeys(today);
    return { from: wk[0], to: wk[6] };
  }
  if (hz === 'month') {
    const [y, m] = today.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return { from: `${today.slice(0, 8)}01`, to: `${today.slice(0, 8)}${String(last).padStart(2, '0')}` };
  }
  const f = customFrom || today;
  const t = customTo && customTo >= f ? customTo : addDays(f, 29);
  return { from: f, to: t };
}

function daysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5);
}

/** "يوم واحد" / "يومين" / "٤ أيام" / "١٥ يوم" */
export function fmtDays(n) {
  const x = Math.max(0, Math.round(n));
  if (x === 0) return 'النهارده';
  if (x === 1) return 'يوم واحد';
  if (x === 2) return 'يومين';
  return `${fmtNum(x)} ${x <= 10 ? 'أيام' : 'يوم'}`;
}

/** نسبة الوقت اللي عدّى من الهدف عشان نقارن بيها التقدم الفعلي (Pace Engine). */
export function goalTimeProgress(g, today) {
  if (!g?.from || !g?.to) return { timePct: 0, daysTotal: 1, daysPassed: 0, daysLeft: 0, overdue: false };
  const daysTotal = Math.max(1, daysBetween(g.from, g.to) + 1);
  if (today < g.from) return { timePct: 0, daysTotal, daysPassed: 0, daysLeft: daysTotal, overdue: false };
  if (today > g.to) return { timePct: 100, daysTotal, daysPassed: daysTotal, daysLeft: 0, overdue: !g.done };
  const daysPassed = Math.max(1, daysBetween(g.from, today) + 1);
  const daysLeft = Math.max(0, daysBetween(today, g.to));
  const timePct = Math.min(100, Math.round((daysPassed / daysTotal) * 100));
  return { timePct, daysTotal, daysPassed, daysLeft, overdue: false };
}

/** هل الهدف له قياس/رقم مستهدف (مثل عدد ساعات إنجليزي أو صفحات كتاب أو دروس كورس)؟ */
export function hasGoalTarget(g) {
  return !!g && !!g.m && +g.target > 0;
}

/** تنسيق ميعاد تذكير العادة: "06:30" → "٦:٣٠ ص" ، "21:00" → "٩:٠٠ م". */
export function fmtRemTime(hhmm) {
  const m = mins(hhmm);
  if (m == null) return '';
  const h24 = Math.floor(m / 60) % 24;
  const h12 = h24 % 12 || 12;
  const suf = h24 < 12 ? 'ص' : 'م';
  return `${arDigits(`${h12}:${String(m % 60).padStart(2, '0')}`)} ${suf}`;
}

/** وصف بشري مختصر لمصدر قياس الهدف. */
export function goalSourceLabel(g, metrics = [], settings) {
  const s = g.src || {};
  const cfg = normalizeSettings(settings);
  const tMap = allTimeCatMap(cfg);
  if (g.m === 'habit') {
    if (s.kind === 'salah') return 'تلقائي من الصلوات في وقتها';
    if (s.kind === 'sum') {
      const customH = cfg.habits.find((h) => h.numK === s.k);
      const lbl = customH?.n || HABIT_NUM_MAP.get(s.k)?.l || s.k || '';
      return +s.div === 60 ? `تلقائي من ساعات «${lbl}»` : `تلقائي من أرقام «${lbl}»`;
    }
    return `تلقائي من عادة «${allHabitLabel(s.k, cfg)}»`;
  }
  if (g.m === 'time') {
    if (s.kind === 'deep') return 'تلقائي من التركيز العميق';
    if (s.kind === 'proj') return `تلقائي من تصنيف الشغل «${s.proj || ''}»`;
    if (s.kind === 'work' || s.c === 'work') return 'تلقائي من الوقت والشغل';
    return `تلقائي من تاب الوقت (${tMap.get(s.c)?.name || 'وقت'})`;
  }
  if (g.m === 'metric') {
    if (s.kind === 'income') return 'تلقائي من دخل الفلوس';
    if (s.kind === 'exp_cap') return s.cat ? `تلقائي من مصاريف «${s.cat}»` : 'تلقائي من إجمالي المصاريف';
    const met = (metrics || []).find((x) => String(x.id) === String(s.id));
    return met ? `تلقائي من مقياس «${met.n}»` : 'تلقائي من مقاييسي';
  }
  if (g.m === 'steps') return 'مراحل + مهام مربوطة';
  return 'عدّاد يدوي سريع';
}

export function evalGoal(g, { days = [], tasks = [], metrics = [], today = dayKeyAt(), settings } = {}) {
  const cfg = normalizeSettings(settings);
  const aMap = lifeAreaMap(cfg);
  const pillar = aMap.get(g.p) || cfg.lifeAreas[0] || DEFAULT_LIFE_AREAS[0];
  if (isBacklogGoal(g)) {
    return {
      cur: 0, target: 0, unit: '', pct: 0,
      timePct: 0, daysTotal: 0, daysPassed: 0, daysLeft: 0, overdue: false,
      isCap: false, isTargetMetric: false, isBacklog: true,
      status: 'wait', isBehind: false,
      paceText: backlogAgeText(g.at, today, cfg.dayStart),
      sourceLabel: 'في بنك الأهداف',
      horizonText: '', pillar, segs: null, nextText: '', linked: [],
    };
  }
  const tp = goalTimeProgress(g, today);
  const horizonText = g.from && g.to ? periodLabel({ from: g.from, to: g.to }) : '';
  const sourceLabel = goalSourceLabel(g, metrics, cfg);
  const linked = (tasks || []).filter((t) => String(t.goalId || '') === String(g.id));
  const inRange = (days || []).filter((x) => x.key <= today && (!g.from || x.key >= g.from) && (!g.to || x.key <= g.to));

  const s = g.src || {};
  let cur = 0;
  let target = +g.target > 0 ? +g.target : 1;
  let unit = g.unit || '';
  let pct = 0;
  let isCap = false;
  let isTargetMetric = false;
  let segs = null;
  let nextText = '';

  if (g.m === 'habit') {
    if (s.kind === 'salah') {
      cur = inRange.reduce((a, { data }) => a + (+data.salah || 0), 0);
      unit = unit || 'صلاة';
    } else if (s.kind === 'sum') {
      const raw = inRange.reduce((a, { data }) => a + (numOf(data[s.k]) || 0), 0);
      const div = +s.div > 0 ? +s.div : 1;
      cur = r1(raw / div);
      const customH = cfg.habits.find((h) => h.numK === s.k);
      unit = unit || (div === 60 ? 'ساعة' : (customH?.numU || HABIT_NUM_MAP.get(s.k)?.u || ''));
    } else {
      cur = r1(inRange.reduce((a, { data }) => a + (data[s.k] === 2 ? 1 : data[s.k] === 1 ? 0.5 : 0), 0));
      unit = unit || 'يوم';
    }
    pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  } else if (g.m === 'time') {
    if (s.kind === 'deep') {
      cur = r1(inRange.reduce((a, { data }) => a + (numOf(data.deep) || 0), 0));
    } else if (s.kind === 'proj') {
      const want = normAr(s.proj || '');
      cur = r1(inRange.reduce((a, { data }) => a + workRows(data).filter((w) => want && normAr(w.p) === want).reduce((x, w) => x + w.h, 0), 0));
    } else {
      const cat = s.kind === 'work' ? 'work' : (s.c || 'work');
      cur = r1(inRange.reduce((a, { data }) => {
        const hrsCat = timeByCat(data, cfg).by[cat] || 0;
        return a + (cat === 'work' ? Math.max(workTotal(data), hrsCat) : hrsCat);
      }, 0));
    }
    unit = unit || 'ساعة';
    pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  } else if (g.m === 'metric') {
    if (s.kind === 'income') {
      cur = r1(inRange.reduce((a, { data }) => a + incomeTotal(data), 0));
      unit = unit || 'ج';
      pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
    } else if (s.kind === 'exp_cap') {
      isCap = true;
      cur = r1(inRange.reduce((a, { data }) => {
        if (!s.cat) return a + expTotal(data);
        return a + (data.exp || []).filter((e) => e.c === s.cat).reduce((x, e) => x + (+e.a || 0), 0);
      }, 0));
      unit = unit || 'ج';
      pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
    } else if (s.kind === 'target') {
      isTargetMetric = true;
      const sorted = inRange.filter((x) => x.data?.m && has(x.data.m[s.id])).sort((a, b) => a.key.localeCompare(b.key));
      const last = sorted.at(-1);
      cur = last ? numOf(last.data.m[s.id]) : null;
      const start = numOf(g.start) ?? cur ?? 0;
      target = numOf(g.target) ?? 0;
      const met = (metrics || []).find((x) => String(x.id) === String(s.id));
      unit = unit || met?.u || '';
      if (cur == null) pct = 0;
      else if (target === start) pct = cur === target ? 100 : 0;
      else pct = Math.min(100, Math.max(0, Math.round(((cur - start) / (target - start)) * 100)));
    } else {
      const met = (metrics || []).find((x) => String(x.id) === String(s.id));
      cur = r1(inRange.reduce((a, { data }) => {
        const v = data.m?.[s.id];
        if (!has(v)) return a;
        if (met?.t === 'tri') return a + (+v === 2 ? 1 : +v === 1 ? 0.5 : 0);
        return a + (numOf(v) || 0);
      }, 0));
      unit = unit || met?.u || (met?.t === 'tri' ? 'يوم' : '');
      pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
    }
  } else if (g.m === 'steps') {
    const steps = Array.isArray(g.steps) ? g.steps : [];
    const total = steps.length + linked.length;
    const doneCnt = steps.filter((x) => x.done).length + linked.filter((t) => t.done).length;
    cur = doneCnt;
    target = total;
    unit = 'خطوة';
    pct = total ? Math.round((doneCnt / total) * 100) : 0;
    segs = [...steps.map((x) => !!x.done), ...linked.map((t) => !!t.done)];
    const nextTask = linked.find((t) => !t.done);
    const nextStep = steps.find((x) => !x.done);
    nextText = nextTask ? nextTask.t : nextStep ? nextStep.t : total ? 'كل الخطوات خلصت' : 'ضيف أول خطوة أو مهمة';
  } else {
    cur = Math.max(0, r1(+g.cur || 0));
    pct = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  }

  let status = 'done';
  let isBehind = false;
  let paceText = '';

  if (g.done) {
    pct = 100;
    status = 'done';
    isBehind = false;
    paceText = 'مكتمل ✓';
  } else if (isCap) {
    const over = cur > target;
    const overPace = over || (tp.timePct > 0 && pct > tp.timePct + 5);
    status = overPace ? 'attn' : 'done';
    isBehind = overPace;
    if (over) paceText = `عدّيت السقف بـ ${fmtMoney(cur - target)} ${unit}`;
    else if (overPace) paceText = `صرف أسرع من المعدّل، فاضل ${fmtMoney(target - cur)} ${unit}`;
    else paceText = `تحت السقف، فاضل ${fmtMoney(target - cur)} ${unit}`;
  } else if (pct >= 100) {
    status = 'done';
    isBehind = false;
    paceText = 'جاهز للأرشفة ✓';
  } else if (isTargetMetric && cur == null) {
    isBehind = tp.timePct > 15;
    status = isBehind ? 'attn' : 'done';
    paceText = 'سجّل أول قراية في مقاييسي';
  } else {
    isBehind = tp.timePct > 0 && pct + 5 < tp.timePct;
    status = isBehind ? 'attn' : 'done';
    if (tp.overdue) {
      paceText = g.m === 'steps' ? `عدّى الميعاد، فاضل ${fmtNum(Math.max(0, target - cur))}` : `عدّى الميعاد، فاضل ${fmtNum(Math.max(0, target - cur))} ${unit}`.trim();
    } else if (!isBehind) {
      if (pct - tp.timePct >= 8 && tp.timePct > 0) {
        if (g.m !== 'steps' && !isTargetMetric) {
          const ahead = Math.max(1, Math.round(cur - (target * tp.timePct) / 100));
          paceText = `سابق المعدّل بـ ${fmtNum(ahead)} ${unit}`.trim();
        } else {
          paceText = 'سابق المعدّل';
        }
      } else {
        paceText = tp.daysLeft > 0 ? `على المسار، فاضل ${fmtDays(tp.daysLeft)}` : 'على المسار تماماً';
      }
    } else if (isBehind && unit === 'يوم') {
      const behind = Math.max(1, Math.round((target * tp.timePct) / 100 - cur));
      paceText = tp.daysLeft > 0 && (target - cur) > tp.daysLeft
        ? `متأخر ${fmtDays(behind)}، فاضل ${fmtDays(tp.daysLeft)}`
        : `متأخر ${fmtDays(behind)}، محتاج دفعة`;
    } else if (g.m !== 'steps' && !isTargetMetric && tp.daysLeft > 0) {
      const rem = Math.max(0, target - cur);
      const perDay = r1(rem / tp.daysLeft);
      const shortU = unit === 'ساعة' ? 'س' : unit;
      paceText = perDay > 0 ? `محتاج ${fmtNum(perDay)} ${shortU}/يوم عشان تلحق` : 'محتاج دفعة';
    } else {
      paceText = tp.daysLeft > 0 ? `محتاج دفعة، فاضل ${fmtDays(tp.daysLeft)}` : 'محتاج دفعة';
    }
  }

  return {
    cur, target, unit, pct, ...tp, isCap, isTargetMetric, isBacklog: false, status, isBehind,
    paceText, sourceLabel, horizonText, pillar, segs, nextText, linked,
  };
}

/** تقييم كل الأهداف والمشاريع وبنك المجمّد وخريطة المجالات مرة واحدة. */
export function goalsSummary(goals, ctx) {
  const list = goals || [];
  const active = list.filter((g) => !g.done && !isBacklogGoal(g));
  const backlog = list
    .filter(isBacklogGoal)
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.at || 0) - (a.at || 0));
  const archived = list.filter((g) => g.done).sort((a, b) => (b.dAt || 0) - (a.dAt || 0));
  const evals = new Map();
  for (const g of list) evals.set(g.id, evalGoal(g, ctx));

  const actProjects = active.filter((g) => itemKind(g) === 'project');
  const actEvals = actProjects.map((g) => evals.get(g.id));
  const avgPct = actEvals.length ? Math.round(actEvals.reduce((a, x) => a + x.pct, 0) / actEvals.length) : 0;
  const onTrack = actEvals.filter((x) => !x.isBehind).length;
  const needPush = actEvals.filter((x) => x.isBehind).length;
  const pinned = actProjects.filter((g) => g.f);
  const focus = (pinned.length ? pinned : actProjects.slice(0, 2)).slice(0, 3);
  const cfg = normalizeSettings(ctx?.settings);
  const linkedHabits = new Set();
  for (const g of active) {
    if (g.m === 'habit' && g.src?.kind !== 'salah' && g.src?.k) {
      linkedHabits.add(g.src.k);
      if (g.src.kind === 'sum') {
        const mh = cfg.habits.find((h) => h.numK === g.src.k);
        if (mh) linkedHabits.add(mh.k);
      }
    }
  }

  const areasList = activeLifeAreas(ctx?.settings);
  const areaIds = new Set(areasList.map((a) => a.id));
  const fallbackId = areasList[0]?.id || 'life';
  const belong = (g) => (g.p && areaIds.has(g.p) ? g.p : fallbackId);
  const areas = areasList.map((area) => {
    const act = active.filter((g) => belong(g) === area.id);
    const bak = backlog.filter((g) => belong(g) === area.id);
    const arc = archived.filter((g) => belong(g) === area.id);
    const actP = act.filter((g) => itemKind(g) === 'project');
    const areaAvg = actP.length ? Math.round(actP.reduce((sum, g) => sum + (evals.get(g.id)?.pct || 0), 0) / actP.length) : null;
    const areaPush = actP.filter((g) => evals.get(g.id)?.isBehind).length;
    return { area, active: act, backlog: bak, archived: arc, avgPct: areaAvg, needPush: areaPush };
  });

  return { active, backlog, archived, focus, evals, avgPct, onTrack, needPush, linkedHabits, areas };
}

/**
 * حالة النظام الكاملة بناءً على الفلتر والربط الموحّد:
 * المجال ← هدف (ليه) ← مشروع (إيه اللي هيحققه — ٣ شغّالين بالكتير) ← مهمة النهارده (٣ بالكتير)
 * + العادات تخدم المجال مباشرة (شغّالة / مجمّدة) من غير هدف تحتها.
 */
export function systemState(goals, tasks, settings, ctx = {}) {
  const cfg = normalizeSettings(settings);
  const today = ctx.today || dayKeyAt(new Date(), cfg.dayStart);
  const gsum = goalsSummary(goals, { ...ctx, tasks, today, settings: cfg });
  const list = goals || [];
  const areasList = activeLifeAreas(cfg);
  const areaMap = lifeAreaMap(cfg);
  const areaIds = new Set(areasList.map((a) => a.id));
  const fallbackId = areasList[0]?.id || 'work';
  const resolveArea = (id) => (id && areaIds.has(id) ? id : fallbackId);

  const goalsById = new Map(list.map((g) => [String(g.id), g]));
  const allGoals = list.filter((g) => itemKind(g) === 'goal');
  const allProjects = list.filter((g) => itemKind(g) === 'project');

  const activeProjects = allProjects
    .filter((p) => itemStatus(p) === 'active')
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.f ? 1 : 0) - (a.f ? 1 : 0) || (b.at || 0) - (a.at || 0));
  const activeProject = activeProjects[0] || null;

  const frozenProjects = allProjects
    .filter((p) => itemStatus(p) === 'frozen')
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.at || 0) - (a.at || 0));
  const completedProjects = allProjects
    .filter((p) => itemStatus(p) === 'done')
    .sort((a, b) => (b.dAt || 0) - (a.dAt || 0));

  const activeGoals = allGoals.filter((g) => itemStatus(g) === 'active');
  const trackedGoals = activeGoals
    .filter(hasGoalTarget)
    .map((goal) => ({
      goal,
      area: areaMap.get(resolveArea(goal.p)) || areasList[0] || DEFAULT_LIFE_AREAS[0],
      ev: gsum.evals.get(goal.id),
    }));
  const frozenGoals = allGoals
    .filter((g) => itemStatus(g) === 'frozen')
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (b.at || 0) - (a.at || 0));
  const completedGoals = allGoals.filter((g) => itemStatus(g) === 'done');

  const allHabits = cfg.habits || [];
  const actHabits = sortHabitsByRem(allHabits.filter((h) => h.on !== false), cfg.dayStart);
  const frozenHabits = allHabits.filter((h) => h.on === false);

  const openToday = todayOpenTasks(tasks, today);
  const todayAll = todayTasks(tasks, today, cfg.dayStart);
  const todayDone = todayAll.filter((t) => t.done);
  const frozenTasks = (tasks || [])
    .filter((t) => !t.done && (!t.due || t.due > today))
    .sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || (a.at || 0) - (b.at || 0));

  const enrichProject = (proj) => {
    const parentGoal = proj.parentId ? goalsById.get(String(proj.parentId)) || null : null;
    const areaId = resolveArea(proj.p || parentGoal?.p);
    const area = areaMap.get(areaId) || areasList[0] || DEFAULT_LIFE_AREAS[0];
    const ev = gsum.evals.get(proj.id);
    const linkedTasks = (tasks || []).filter((t) => String(t.goalId || '') === String(proj.id));
    const openLinked = linkedTasks.filter((t) => !t.done && t.due && t.due <= today);
    const nextStep = (Array.isArray(proj.steps) ? proj.steps.find((s) => !s.done)?.t : '') || openLinked[0]?.t || '';
    return { project: proj, goal: parentGoal, area, ev, tasks: linkedTasks, openTasks: openLinked, nextStep };
  };

  // كل المشاريع الشغّالة (لحد ٣)، والأول هو activeChain
  const activeChains = activeProjects.map(enrichProject);
  const activeChain = activeChains[0] || null;

  const areas = areasList.map((area) => {
    const aActiveHabits = actHabits.filter((h) => resolveArea(h.g) === area.id);
    const aFrozenHabits = frozenHabits.filter((h) => resolveArea(h.g) === area.id);
    const aGoals = allGoals
      .filter((g) => resolveArea(g.p) === area.id && !g.done)
      .sort((a, b) => (itemStatus(a) === 'active' ? -1 : 1) - (itemStatus(b) === 'active' ? -1 : 1) || (b.at || 0) - (a.at || 0));
    const goalIds = new Set(aGoals.map((g) => String(g.id)));
    const aProjects = allProjects.filter((p) => {
      if (p.done) return false;
      const pid = p.parentId ? String(p.parentId) : '';
      if (pid && goalIds.has(pid)) return true;
      return resolveArea(p.p) === area.id;
    });
    const goalTree = aGoals.map((goal) => {
      const children = aProjects
        .filter((p) => String(p.parentId || '') === String(goal.id))
        .map(enrichProject);
      return { goal, projects: children };
    });
    const standaloneProjects = aProjects
      .filter((p) => !p.parentId || !goalIds.has(String(p.parentId)))
      .map(enrichProject);
    const areaCompleted = completedProjects.filter((p) => resolveArea(p.p) === area.id).map(enrichProject);
    // كل مشروع شغّال بيظهر في مجاله، مش الأول بس
    const areaActive = activeChains.filter((ch) => ch.area?.id === area.id);
    const hasActiveProj = areaActive.length > 0;
    const frozenCount = aFrozenHabits.length
      + aGoals.filter((g) => itemStatus(g) === 'frozen').length
      + aProjects.filter((p) => itemStatus(p) === 'frozen').length;
    return {
      area,
      activeHabits: aActiveHabits,
      frozenHabits: aFrozenHabits,
      goals: goalTree,
      standaloneProjects,
      completedProjects: areaCompleted,
      hasActiveProject: hasActiveProj,
      activeProject: areaActive[0] || null,
      activeProjects: areaActive,
      frozenCount,
    };
  });

  const frozenTotal = frozenProjects.length + frozenGoals.length + frozenHabits.length + frozenTasks.length;

  return {
    today,
    activeProject,
    activeChain,
    extraActiveProjects: activeChains.slice(1),
    activeGoals,
    trackedGoals,
    frozenProjects: frozenProjects.map(enrichProject),
    frozenGoals: frozenGoals.map((goal) => ({
      goal,
      area: areaMap.get(resolveArea(goal.p)) || areasList[0] || DEFAULT_LIFE_AREAS[0],
    })),
    frozenHabits: frozenHabits.map((habit) => ({
      habit,
      area: areaMap.get(resolveArea(habit.g)) || areasList[0] || DEFAULT_LIFE_AREAS[0],
    })),
    frozenTasks,
    completedProjects: completedProjects.map(enrichProject),
    completedGoals,
    todayOpen: { list: openToday, count: openToday.length, limit: TODAY_TASK_LIMIT, atLimit: openToday.length >= TODAY_TASK_LIMIT },
    todayDone,
    areas,
    frozenTotal,
    gsum,
    evals: gsum.evals,
  };
}

/** سطور مختصرة لمشروعك الشغّال وأهدافك عشان تتبعت لتقرير الذكاء الاصطناعي. */
export function goalDigestLines(goals, ctx) {
  const list = goals || [];
  const active = list.filter((g) => !g.done && !isBacklogGoal(g) && (itemKind(g) === 'project' || hasGoalTarget(g)));
  const frozen = list.filter(isBacklogGoal);
  const byId = new Map(list.map((g) => [String(g.id), g]));
  const lines = [];
  if (active.length) {
    lines.push('الأهداف النشطة:');
    for (const g of active.slice(0, 8)) {
      const ev = evalGoal(g, ctx);
      const parent = g.parentId ? byId.get(String(g.parentId)) : null;
      const chain = parent ? ` [${ev.pillar.name} ← ${clip(parent.t, 40)}]` : '';
      const val = ev.isTargetMetric
        ? `${ev.cur ?? '—'} من أصل ${g.start ?? 0} → ${ev.target} ${ev.unit}`.trim()
        : `${ev.cur}/${ev.target}${ev.unit ? ` ${ev.unit}` : ''}`;
      const stateWord = ev.pct >= 100 && !ev.isCap ? 'مكتمل' : ev.isBehind ? 'محتاج دفعة' : 'على المسار';
      lines.push(`- ${clip(g.t, 80)}${g.f ? ' [تركيز]' : ''}${chain}: ${ev.pct}% (${val}، عدّى ${ev.timePct}% من الوقت، ${stateWord})`);
    }
  }
  if (frozen.length) {
    lines.push(`بنك الأهداف (في الانتظار للمراجعة): ${frozen.length} هدف`);
  }
  return lines;
}

function metricText(m, v) {
  if (m.t === 'tri') return ['لسه', 'جزئي', 'تم'][+v || 0];
  if (m.t === 'count' || m.t === 'num') return `${toEn(v)}${m.u ? ` ${m.u}` : ''}`;
  return clip(toEn(v), 80);
}

/**
 * رقم نوم مشكوك فيه (البند ١٤ في PLAN.md): مدة أقل من ٣ ساعات أو أكتر من ١٢ غالباً اتكتبت غلط
 * (ساعة الصحيان مكان النوم، أو ص بدل م). بيرجّع السبب بكلمتين، أو '' لو الرقم منطقي.
 * التقرير بيكتبه جنب الرقم، والبرومبت بيقول للـ AI مايبنيش عليه نصيحة.
 */
export function sleepDoubt(d = {}) {
  const sm = sleepMinutes(d.sleep, d.wake);
  if (sm == null) return '';
  if (sm < 180) return 'أقل من ٣ ساعات، يمكن اتكتب غلط';
  if (sm > 720) return 'أكتر من ١٢ ساعة، يمكن اتكتب غلط';
  return '';
}
const DOUBT = (why) => ` (مش متأكد: ${why})`;

/** سطر واحد مختصر لليوم: للتقرير الأسبوعي، وللمقارنة بامبارح في التقرير اليومي. */
export function dayLine(key, d = {}, settings) {
  const cfg = normalizeSettings(settings);
  const hs = activeHabits(cfg);
  const p = [];
  const sm = sleepTotal(d);
  const sd = sleepDoubt(d);
  if (sm != null) p.push(`نوم ${hmEn(sm)}${sd ? DOUBT(sd) : ''}`);
  if (has(d.screen)) p.push(`شاشة ${toEn(d.screen)}`);
  if (has(d.mood)) p.push(`مزاج ${d.mood}/5`);
  const es = PERIODS.map(([k]) => +d[`${k}e`] || 0).filter(Boolean);
  if (es.length) p.push(`طاقة ${r1(es.reduce((a, b) => a + b, 0) / es.length)}/5`);
  if (hs.some((h) => has(d[h.k]))) p.push(`عادات ${habitsDone(d, cfg)}/${hs.length}`);
  if (has(d.salah)) p.push(`صلوات ${d.salah}/5`);
  const w = workTotal(d);
  if (w) p.push(`شغل ${r1(w)} ساعة`);
  else if (d.workOff) p.push('شغل: إجازة');
  if (has(d.deep)) p.push(`تركيز عميق ${toEn(d.deep)} ساعة`);
  const e = expTotal(d);
  if (e) p.push(`صرف ${r1(e)} ج`);
  else if (d.noSpend) p.push('صرف 0 ج');
  if (has(d.top)) p.push(`أهم حاجة: ${clip(d.top, 120)}`);
  return `${key} (${weekday(key)}): ${p.length ? p.join('، ') : 'مفيش تسجيل'}`;
}

/** ملخص يوم كامل للتقرير اليومي. */
export function dayDigest(key, d = {}, { prev = null, tasks = [], metrics = [], goals = [], periods = [], days = null, settings = null } = {}) {
  const cfg = normalizeSettings(settings);
  const hs = activeHabits(cfg);
  const tMap = allTimeCatMap(cfg);
  const pers = periodsFor(cfg.dayStart);
  const hours = dayHoursFor(cfg.dayStart);
  const L = [`اليوم: ${weekday(key)} ${key}`];

  // أهداف المستخدم الشخصية عشان التحليل يقارن بيها
  const targets = [`نوم ${cfg.sleepTarget} ساعة (أقصى ${cfg.sleepMax})`, `شغل ${cfg.workTarget} ساعة`, `تركيز ${cfg.deepTarget} ساعة`, `سقف الشاشة ${cfg.screenLimit} ساعة`];
  if (cfg.budget > 0) targets.push(`ميزانية الشهر كله ${cfg.budget} جنيه (مش اليوم)`);
  L.push(`المطلوب منه كل يوم: ${targets.join('، ')}`);

  const sleep = [];
  if (has(d.sleep)) sleep.push(`نام ${toEn(d.sleep)}`);
  if (has(d.wake)) sleep.push(`صحي ${toEn(d.wake)}`);
  const sm = sleepMinutes(d.sleep, d.wake);
  const sd = sleepDoubt(d);
  if (sm != null) sleep.push(`المدة ${hmEn(sm)}${sd ? DOUBT(sd) : ''}`);
  const sq = SLEEP_QUAL.find(([k]) => k === d.sleepq)?.[1];
  if (sq) sleep.push(`الجودة ${sq}`);
  if (has(d.nap) && +toEn(d.nap) > 0) {
    sleep.push(`قيلولة أو نوم تاني في اليوم ${toEn(d.nap)} دقيقة`);
    if (sm != null) sleep.push(`المجموع ${hmEn(sleepTotal(d))}`);
  }
  if (sleep.length) L.push(`النوم: ${sleep.join('، ')}`);

  const phone = [];
  if (has(d.screen)) phone.push(`Screen time ${toEn(d.screen)}`);
  if (has(d.lastuse)) phone.push(`آخر استخدام ${toEn(d.lastuse)}`);
  if (has(d.relm)) phone.push(`وقت بدون موبايل ${toEn(d.relm)} دقيقة`);
  if (phone.length) L.push(`الموبايل: ${phone.join('، ')}`);

  if (has(d.mood) || has(d.moodTag)) {
    const mp = [];
    if (has(d.mood)) mp.push(`${d.mood} من 5`);
    if (has(d.moodTag)) mp.push(clip(d.moodTag, 40));
    L.push(`المزاج: ${mp.join('، ')}`);
  }

  const per = pers.map(([k, l]) => {
    const p = [];
    if (has(d[`${k}e`])) p.push(`طاقة ${d[`${k}e`]} من 5`);
    const h = numOf(d[`${k}h`]);
    if (h) p.push(`${h} ساعة`);
    if (has(d[`${k}t`])) p.push(`عمل: ${clip(d[`${k}t`])}`);
    return p.length ? `- ${l}: ${p.join('، ')}` : '';
  }).filter(Boolean);
  if (per.length) L.push('الفترات:', ...per);

  const tb = timeByCat(d, cfg);
  if (tb.total) {
    // ساعات النوم اللي اتملت لوحدها من «نمت/صحيت» مش تسجيل تاني: نفس الرقم، فمايتعدّش دليل لوحده
    const autoSleep = Object.values(d.hrs || {}).some((x) => x?.c === 'sleep' && x.auto);
    L.push(`توزيع الوقت (${tb.total} ساعة): ${tb.rows.map((r) => `${r.name} ${r.hours} ساعة`).join('، ')}${autoSleep ? ' (ساعات النوم هنا اتملت لوحدها من وقت النوم، مش تسجيل تاني)' : ''}`);
    const notes = hours
      .flatMap((h) => hourParts(d.hrs?.[String(h)]).map((x, i) => [i ? `${h}:30` : `${h}:00`, x]))
      .filter(([, x]) => has(x.t))
      .map(([at, x]) => `${at} ${tMap.get(x.c)?.name || ''} (${clip(x.t, 40)})`);
    if (notes.length) L.push(`- تفاصيل الساعات: ${clip(notes.join('، '), 320)}`);
  }
  if (has(d.up)) L.push(`رفع طاقته: ${clip(d.up)}`);
  if (has(d.down)) L.push(`وطّى طاقته: ${clip(d.down)}`);
  if (has(d.unpl)) L.push(`مهام طلعت من غير تخطيط: ${toEn(d.unpl)}`);

  // العادات المفعّلة + أي عادة قديمة متسجلة في اليوم ده
  const legacyLogged = Object.keys(LEGACY_HABIT_LABELS).filter((k) => has(d[k]) && !hs.some((h) => h.k === k));
  const allShown = [...hs.map((h) => [h.k, h.n]), ...legacyLogged.map((k) => [k, LEGACY_HABIT_LABELS[k]])];
  if (allShown.some(([k]) => has(d[k]))) {
    const pick = (v) => allShown.filter(([k]) => (+d[k] || 0) === v).map(([, l]) => l);
    L.push(`العادات: ${allShown.filter(([k]) => d[k] === 2).length} من ${allShown.length} تم`);
    if (pick(2).length) L.push(`- تم: ${pick(2).join('، ')}`);
    if (pick(1).length) L.push(`- جزئي: ${pick(1).join('، ')}`);
    if (pick(HABIT_NO).length) L.push(`- قال «لأ» (ماعملهاش): ${pick(HABIT_NO).join('، ')}`);
    if (pick(0).length) L.push(`- ماتسجلتش (مش معروف عملها ولا لأ): ${pick(0).join('، ')}`);
  }
  if (has(d.salah) || has(d.prayers)) {
    const psum = prayerSummary(d);
    const doneP = PRAYERS.filter(([k]) => psum.prayed[k]).map(([k, l]) => (psum.scores[k] ? `${l} ${psum.scores[k]}/5` : l));
    const cnt = has(d.prayers) ? psum.count : +d.salah || 0;
    const avgTxt = psum.avg != null ? `، متوسط الخشوع ${psum.avg}/5` : '';
    L.push(`الصلوات: ${cnt} من 5${has(d.prayers) && doneP.length ? ` (${doneP.join('، ')})` : ''}${avgTxt}`);
  }
  const wkParts = [];
  if (has(d.ext)) wkParts.push(`النوع: ${clip(d.ext, 80)}`);
  if (has(d.exm)) wkParts.push(`${toEn(d.exm)} دقيقة`);
  if (has(d.exn)) wkParts.push(`أرقام: ${clip(toEn(d.exn), 80)}`);
  if (wkParts.length) L.push(`تفاصيل التمرين: ${wkParts.join('، ')}`);

  const nums = HABIT_NUMS.filter(([k]) => k !== 'exm' && k !== 'relm' && has(d[k])).map(([k, l, u]) => `${l} ${toEn(d[k])} ${u}`);
  // أرقام العادات المخصصة
  for (const h of hs) {
    if (h.numK && !HABIT_NUMS.some(([k]) => k === h.numK) && has(d[h.numK])) {
      nums.push(`${h.n} ${toEn(d[h.numK])}${h.numU ? ` ${h.numU}` : ''}`);
    }
  }
  if (has(d.cafl)) nums.push(`آخر كوباية ${toEn(d.cafl)}`);
  if (nums.length) L.push(`تفاصيل العادات: ${nums.join('، ')}`);

  const stLbl = STRESS_OPTS.find(([k]) => k === d.stress)?.[1];
  if (stLbl || has(d.tens)) {
    L.push(`توتر: ${[stLbl, has(d.tens) ? clip(d.tens) : ''].filter(Boolean).join(' — ')}`);
  }
  if (has(d.tired)) L.push(`إرهاق غير معتاد: ${['', 'جزئي', 'آه'][+d.tired || 0]}`);
  if (has(d.learnt)) L.push(`اتعلم: ${clip(d.learnt)}`);

  const work = [1, 2, 3, 4]
    .map((i) => ({ p: clip(d[`w${i}p`], 80), h: numOf(d[`w${i}h`]) || 0, o: clip(d[`w${i}o`]) }))
    .filter((w) => w.p || w.h || w.o);
  if (work.length) {
    L.push(`الشغل: ${r1(work.reduce((a, w) => a + w.h, 0))} ساعة`);
    for (const w of work) L.push(`- ${w.p || 'من غير اسم'}: ${w.h} ساعة${w.o ? `، الناتج: ${w.o}` : ''}`);
  } else if (d.workOff) {
    L.push('الشغل: إجازة النهارده');
  }
  if (has(d.deep)) L.push(`تركيز عميق متواصل: ${toEn(d.deep)} ساعة`);

  if (has(d.exp)) {
    L.push(`الفلوس: صرف ${r1(expTotal(d))} جنيه (${expByCat(d).map(([c, v]) => `${c} ${r1(v)}`).join('، ')})`);
    L.push(`- البنود: ${clip(d.exp.map((e) => `${r1(+e.a || 0)} ${e.w || e.c}`).join('، '), 300)}`);
  } else if (d.noSpend) {
    L.push('الفلوس: ماصرفش النهارده');
  }
  const inc = incomeTotal(d);
  if (inc > 0) {
    const incDetail = (d.inc || []).map((x) => `${r1(+x.a || 0)} ${x.w || x.c || ''}`.trim()).join('، ');
    L.push(`دخل: ${r1(inc)} جنيه${incDetail ? ` (${clip(incDetail, 160)})` : ''}`);
  }

  const how = [{ fast: 'بسرعة', slow: 'بعد تفكير' }[d.decs], { full: 'بمعلومات كاملة', part: 'بمعلومات ناقصة' }[d.deci]].filter(Boolean);
  if (has(d.dec)) L.push(`قرار: ${clip(d.dec)}${how.length ? ` (${how.join('، ')})` : ''}`);
  else if (how.length) L.push(`أخد قرار ${how.join('، ')}`);
  if (has(d.post)) L.push(`أجّل: ${clip(d.post)}${has(d.postw) ? `، وليه: ${clip(d.postw)}` : ''}`);
  if (has(d.top)) L.push(`أهم حاجة حصلت: ${clip(d.top, 400)}`);
  if (has(d.nextp)) L.push(`أولوية بكرة: ${clip(toEn(decisionText(d)), 220)}`);
  if (d.rescue) L.push('داس «اليوم باظ؟»: اليوم اتقفل على الحد الأدنى والصلاة وميعاد النوم بس');
  const actP = (goals || []).filter((g) => itemKind(g) === 'project' && itemStatus(g) === 'active');
  if (actP.length) {
    L.push(`الحد الأدنى للمشاريع: ${actP.map((p) => {
      const st = minState(p, { tasks, day: key, dayStart: cfg.dayStart });
      return `${clip(p.t, 60)} ${st.done ? 'اتعمل' : 'ماتعملش'}${st.missed ? ` (وماتعملش ${st.missed} يوم قبله)` : ''}`;
    }).join('، ')}`);
  }

  const ms = (metrics || []).filter((m) => d.m && has(d.m[m.id])).map((m) => `${m.n}: ${metricText(m, d.m[m.id])}`);
  if (ms.length) L.push(`مقاييسي: ${ms.join('، ')}`);

  const doneT = (tasks || []).filter((t) => t.done && taskDay(t, cfg.dayStart) === key);
  const openT = (tasks || []).filter((t) => !t.done && t.due && t.due <= key);
  const late = openT.filter((t) => t.due < key).length;
  if (doneT.length || openT.length) {
    const names = doneT.slice(0, 5).map((t) => clip(t.t, 60)).join('، ');
    L.push(`المهام: خلّص ${doneT.length}${names ? ` (${names})` : ''}، ولسه مفتوح ${openT.length}${late ? ` منهم ${late} متأخرة` : ''}`);
  }

  const gDays = days || [{ key, data: d }, ...(prev ? [prev] : [])];
  const pLines = periodGoalDigestLines(periods, { days: gDays, metrics, goals, tasks, today: key, settings: cfg });
  if (pLines.length) L.push(...pLines);
  const gLines = goalDigestLines(goals, { days: gDays, tasks, metrics, today: key, settings: cfg });
  if (gLines.length) L.push(...gLines);

  const miss = missingStars(d, cfg).map((s) => s.t);
  if (miss.length) L.push(`مش متسجل: ${miss.join('، ')}`);
  if (prev && logged(prev.data)) L.push(`للمقارنة، امبارح: ${dayLine(prev.key, prev.data, cfg)}`);
  return L.join('\n');
}

/** ملخص آخر ٧ أيام (لحد endKey) للتقرير الأسبوعي. */
export function weekDigest(endKey, days, { tasks = [], metrics = [], goals = [], periods = [], settings = null } = {}) {
  const cfg = normalizeSettings(settings);
  const hs = activeHabits(cfg);
  const tMap = allTimeCatMap(cfg);
  const pers = periodsFor(cfg.dayStart);
  const from = addDays(endKey, -6);
  const by = new Map((days || []).map((x) => [x.key, x.data || {}]));
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((k) => [k, by.get(k) || {}]);
  const on = week.filter(([, d]) => logged(d));
  const avg = (xs) => (xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const L = [`الأسبوع: من ${from} لـ ${endKey}، اتسجل فيه ${on.length} من 7 أيام`];
  L.push(`المطلوب منه كل يوم: نوم ${cfg.sleepTarget} ساعة (أقصى ${cfg.sleepMax})، شغل ${cfg.workTarget} ساعة، تركيز ${cfg.deepTarget} ساعة، سقف الشاشة ${cfg.screenLimit} ساعة${cfg.budget > 0 ? `. وميزانية الشهر كله ${cfg.budget} جنيه` : ''}`);
  L.push('كل يوم:');
  for (const [k, d] of week) L.push(`- ${dayLine(k, d, cfg)}`);

  const ds = on.map(([, d]) => d);
  const pick = (f) => ds.map(f).filter((v) => v != null);
  const av = [];
  const sl = avg(pick((d) => sleepTotal(d)));
  if (sl != null) av.push(`نوم ${hmEn(sl)}`);
  const sc = avg(pick((d) => screenMin(d.screen)));
  if (sc != null) av.push(`شاشة ${hmEn(sc)}`);
  const mo = avg(pick((d) => (has(d.mood) ? +d.mood : null)));
  if (mo != null) av.push(`مزاج ${mo}/5`);
  const sa = avg(pick((d) => (has(d.salah) ? +d.salah : null)));
  if (sa != null) av.push(`صلوات في وقتها ${sa}/5`);
  if (av.length) L.push(`المتوسطات (للأيام اللي اتسجلت): ${av.join('، ')}`);

  const pe = pers.map(([k, l]) => [l, avg(pick((d) => (has(d[`${k}e`]) ? +d[`${k}e`] : null)))]).filter(([, v]) => v != null);
  if (pe.length) L.push(`متوسط الطاقة في كل فترة: ${pe.map(([l, v]) => `${l} ${v}/5`).join('، ')}`);

  const wtBy = {};
  let wtTotal = 0;
  for (const d of ds) {
    const tb = timeByCat(d, cfg);
    wtTotal += tb.total;
    for (const r of tb.rows) wtBy[r.id] = (wtBy[r.id] || 0) + r.hours;
  }
  if (wtTotal) {
    const wtRows = Object.entries(wtBy).map(([id, h]) => [tMap.get(id)?.name || id, h]).sort((a, b) => b[1] - a[1]);
    L.push(`توزيع الوقت في الأسبوع (${wtTotal} ساعة): ${wtRows.map(([n, h]) => `${n} ${h} ساعة`).join('، ')}`);
  }

  const allHabitKeys = [...hs.map((h) => [h.k, h.n])];
  for (const [k, l] of Object.entries(LEGACY_HABIT_LABELS)) {
    if (!allHabitKeys.some(([x]) => x === k) && ds.some((d) => has(d[k]))) allHabitKeys.push([k, l]);
  }
  const habitDays = ds.filter((d) => allHabitKeys.some(([k]) => has(d[k])));
  if (habitDays.length) {
    const cnt = allHabitKeys.map(([k, l]) => [l, habitDays.filter((d) => d[k] === 2).length]).sort((a, b) => b[1] - a[1]);
    L.push(`العادات (عدد أيام التمام من ${habitDays.length}): ${cnt.map(([l, n]) => `${l} ${n}`).join('، ')}`);
    // «لأ» غير «ماتسجلتش»: الأولى عارف إنه ماعملهاش، والتانية مش معروف
    const no = allHabitKeys.map(([k, l]) => [l, habitDays.filter((d) => +d[k] === HABIT_NO).length]).filter(([, n]) => n);
    if (no.length) L.push(`أيام قال فيها «لأ» (ماعملهاش): ${no.map(([l, n]) => `${l} ${n}`).join('، ')}`);
  }

  const wk = ds.reduce((a, d) => a + workTotal(d), 0);
  const deep = ds.reduce((a, d) => a + (numOf(d.deep) || 0), 0);
  if (wk || deep) {
    const proj = {};
    for (const d of ds) for (const r of workRows(d)) if (r.p) proj[r.p] = (proj[r.p] || 0) + r.h;
    const top = Object.entries(proj).sort((a, b) => b[1] - a[1]).slice(0, 5);
    L.push(`الشغل: ${r1(wk)} ساعة${deep ? `، منهم تركيز عميق ${r1(deep)}` : ''}${top.length ? ` (${top.map(([p, h]) => `${clip(p, 40)} ${r1(h)}`).join('، ')})` : ''}`);
  }

  const money = moneySummary(on.map(([key, data]) => ({ key, data })), from, endKey, cfg.budget);
  if (money.spent || money.income) {
    L.push(`الفلوس: صرف ${r1(money.spent)} جنيه${money.cats.length ? ` (${money.cats.map(([c, v]) => `${c} ${r1(v)}`).join('، ')})` : ''}، ودخل ${r1(money.income)}، والصافي ${r1(money.net)}`);
  }

  const doneW = (tasks || []).filter((t) => t.done && taskDay(t, cfg.dayStart) >= from && taskDay(t, cfg.dayStart) <= endKey).length;
  const lateNow = (tasks || []).filter((t) => !t.done && t.due && t.due < endKey).length;
  const later = (tasks || []).filter((t) => !t.done && !t.due).length;
  if (doneW || lateNow || later) L.push(`المهام: خلّص ${doneW} في الأسبوع، و${lateNow} متأخرة دلوقتي، و${later} مستنية من غير ميعاد`);

  for (const m of (metrics || []).filter((x) => x.on !== false)) {
    const vs = ds.map((d) => d.m?.[m.id]).filter(has);
    if (!vs.length) continue;
    if (m.t === 'tri') L.push(`مقياس ${m.n}: تم ${vs.filter((v) => +v === 2).length} أيام، وجزئي ${vs.filter((v) => +v === 1).length}`);
    else if (m.t === 'count' || m.t === 'num') {
      const ns = vs.map((v) => numOf(v)).filter((v) => v != null);
      if (ns.length) L.push(`مقياس ${m.n}: المجموع ${r1(ns.reduce((a, b) => a + b, 0))}، والمتوسط ${avg(ns)}${m.u ? ` ${m.u}` : ''}`);
    } else L.push(`مقياس ${m.n}: ${vs.slice(-3).map((v) => metricText(m, v)).join('، ')}`);
  }

  const posts = ds.filter((d) => has(d.post)).map((d) => `${clip(d.post, 60)}${has(d.postw) ? ` (${clip(d.postw, 40)})` : ''}`);
  if (posts.length) L.push(`أجّل خلال الأسبوع: ${posts.join('، ')}`);
  const decs = ds.filter((d) => d.decs || d.deci);
  if (decs.length) {
    const c = (k, v) => decs.filter((d) => d[k] === v).length;
    L.push(`القرارات: ${c('decs', 'fast')} بسرعة و${c('decs', 'slow')} بعد تفكير، و${c('deci', 'part')} بمعلومات ناقصة`);
  }
  const pLines = periodGoalDigestLines(periods, { days, metrics, goals, tasks, today: endKey, settings: cfg });
  if (pLines.length) L.push(...pLines);
  const gLines = goalDigestLines(goals, { days, tasks, metrics, today: endKey, settings: cfg });
  if (gLines.length) L.push(...gLines);

  const highStress = ds.filter((d) => d.stress === 'high').length;
  if (highStress) L.push(`أيام فيها توتر عالي: ${highStress}`);
  const tired = ds.filter((d) => has(d.tired)).length;
  if (tired) L.push(`أيام فيها إرهاق غير معتاد: ${tired}`);
  return L.join('\n');
}

/** نص التقرير → أجزاء للعرض: { h: عنوان } و { ul: [بنود] } و { p: فقرة }. */
export function reportBlocks(text) {
  const out = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/\*\*/g, '').replace(/^#+\s*/, '').trim();
    if (!line) continue;
    const li = /^[-•*]\s+(.*)$/.exec(line);
    if (li) {
      const last = out[out.length - 1];
      if (last?.ul) last.ul.push(li[1]);
      else out.push({ ul: [li[1]] });
    } else if (/[:：]$/.test(line) && line.length <= 40) out.push({ h: line.replace(/[:：]$/, '') });
    else out.push({ p: line });
  }
  return out;
}

// «خطوة لبكرة» بنفس خانات أولوية بكرة: إيه، وأد إيه، وإمتى، وفين
const NEXT_KEYS = [
  ['amt', /^(أد|اد|قد|قدّ) ?إيه\s*[:：]\s*/],
  ['what', /^(إيه|ايه)\s*[:：]\s*/],
  ['at', /^(إمتى|امتى|إمتي)\s*[:：]\s*/],
  ['where', /^فين\s*[:：]\s*/],
];

/** «٩ بالليل» أو «21:00» أو «٩:٣٠ الصبح» → "HH:MM" لخانة الوقت، أو '' لو مش واضح. */
export function nextAt(txt) {
  const s = toEn(txt);
  const m = /(\d{1,2})(?:[:.](\d{2}))?/.exec(s);
  if (!m) return '';
  let h = +m[1];
  const min = m[2] ? +m[2] : 0;
  // \b مابيشتغلش مع الحروف العربي، فـ«م» و«ص» لوحدهم لازم مسافة أو آخر الكلام حواليهم
  const night = /بالليل|نص الليل|منتصف الليل/.test(s);
  if (night || /الصبح|صباح|الفجر|السحر|(^|[\s\d])ص(\s|$)/.test(s)) {
    if (h === 12) h = 0;
    else if (night && h >= 5 && h < 12) h += 12; // «٢ بالليل» بعد نص الليل، و«٩ بالليل» ٢١
  } else if (/الضهر|الظهر/.test(s)) {
    if (h < (/بعد/.test(s) ? 12 : 8)) h += 12; // «١ الضهر» ١٣، و«١١ الضهر» زي ما هي
  } else if (h < 12 && /مساء|المسا|العصر|المغرب|العشا|(^|[\s\d])م(\s|$)/.test(s)) h += 12;
  if (h > 23 || min > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/**
 * «خطوة لبكرة» من التقرير اليومي → { what, amt, at, where }، أو null.
 * الشكل الجديد ٤ سطور بأسماء («- إيه: …»)، والقديم سطر واحد هو «إيه» بس. كده الزرار بيشتغل
 * مع التقارير القديمة، ومع دالة report قبل وبعد ما تتحدّث على Supabase.
 */
export function reportNext(text) {
  const blocks = reportBlocks(text);
  const i = blocks.findIndex((b) => b.h && /خطوة لبكرة/.test(b.h));
  if (i < 0) return null;
  const lines = [];
  for (const b of blocks.slice(i + 1)) {
    if (b.h) break;
    if (b.p) lines.push(b.p);
    if (b.ul) lines.push(...b.ul);
  }
  const out = { what: '', amt: '', at: '', where: '' };
  for (const l of lines) {
    const k = NEXT_KEYS.find(([, re]) => re.test(l));
    if (k) out[k[0]] = l.replace(k[1], '').trim();
    else if (!out.what) out.what = l.trim();
  }
  if (!out.what) return null;
  out.at = out.at ? nextAt(out.at) : '';
  out.where = out.where.replace(/^في\s+/, ''); // decisionText بيزوّد «في» لوحده
  return out;
}

// ---------- التنبيهات والتفاعل ----------

/** يبني محتوى إشعار «قائمة مهام النهارده» المفتوحة (أو null لو مفيش مهام مفتوحة النهارده). */
export function buildTasksNotification(tasks, today) {
  const open = groupTasks(tasks, today).today;
  if (!open.length) return null;
  const shown = open.slice(0, 5);
  const lines = shown.map((t) => `${t.pri ? '⚑' : '•'} ${t.t}`);
  if (open.length > shown.length) lines.push(`+${fmtNum(open.length - shown.length)} مهام تانية`);
  return {
    count: open.length,
    firstId: open[0].id,
    firstTitle: open[0].t,
    firstDue: open[0].due,
    title: `مهام النهارده (${fmtNum(open.length)})`,
    body: lines.join('\n'),
    actions: [
      { action: 'done-task', title: '✓ خلّصت أول مهمة' },
      { action: 'open-tasks', title: 'افتح المهام' },
    ],
  };
}

/** هل الوقت الحالي (HH:MM) داخل نافذة التنبيه بعد الميعاد المطلوب بـ windowMin دقيقة؟ */
export function timeWindowMatch(targetHHMM, nowHHMM, windowMin = 15, dayStart = DAY_START) {
  if (!HHMM_RE.test(String(targetHHMM || '')) || !HHMM_RE.test(String(nowHHMM || ''))) return false;
  // الدقايق من أول اليوم المنطقي، عشان ميعاد آخر اليوم (٣:٥٥) مايعدّيش على اليوم اللي بعده ويتبعت مرتين.
  // وآخر ٥ دقايق في اليوم بتتبعت مع آخر جدولة قبلهم (كل ٥ دقايق)
  const pos = (s) => ((+s.slice(0, 2)) * 60 + (+s.slice(3, 5)) - dayStart * 60 + 1440) % 1440;
  const diff = pos(nowHHMM) - Math.min(pos(targetHHMM), 1435);
  return diff >= 0 && diff < windowMin;
}

// <line-nudges> النص من هنا لـ </line-nudges> واحد بالحرف في js/logic.js وsupabase/functions/notify/index.ts (الاختبار بيقارنهم)
/**
 * تنبيهات «السطر»، ٣ بالكتير في اليوم، ومربوطة بصحيانك مش بساعة ثابتة:
 *   line   سطر النهارده بعد الصحيان بـ ٤٠ دقيقة. ومن غير صحيان لحد ٢:٣٠ الضهر: «نسجّل النوم؟»
 *   mid    بدأت وعدّى وقت السطر بنص ساعة، أو ٥ ساعات من غير أي تسجيل
 *   close  القفلة: ١٤ ساعة بعد الصحيان، بين ٩ بالليل و٢
 * touched آخر كتابة في صفحة النهارده: طول ما إنت بتستخدم الورقة مفيش تنبيه. والتكرار بيمنعه push_log.
 */
export function lineNudges({ notify = {}, day = {}, prev = {}, goals = [], today, hhmm, dayStart = 4, nowMs = 0, touched = 0, sent = new Set() }) {
  const full = (v) => (v && typeof v === 'object' ? Object.values(v).some(Boolean) : String(v ?? '').trim() !== '' && v !== 0);
  const txt = (v) => String(v ?? '').trim();
  const mins = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(txt(v)); return m ? +m[1] * 60 + +m[2] : null; };
  const ar = (n) => String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]);
  const clock = (m) => {
    const t = ((m % 1440) + 1440) % 1440;
    const h = Math.floor(t / 60);
    return `${ar(h % 12 || 12)}${t % 60 ? `:${ar(String(t % 60).padStart(2, '0'))}` : ''} ${h < 12 ? 'ص' : 'م'}`;
  };
  const clockNow = mins(hhmm);
  if (clockNow == null || full(day.closed)) return [];
  const now = clockNow < dayStart * 60 ? clockNow + 1440 : clockNow; // بعد نص الليل لسه نفس اليوم
  const quiet = touched > 0 ? (nowMs - touched) / 60000 : 1440;
  const wake = mins(day.wake);
  const night = wake == null ? 1260 : Math.min(Math.max(wake + 840, 1260), 1560);
  const run = day.run && day.run.at > 0 && !day.run.end ? day.run : null;
  const on = (k) => notify[k] !== false && !sent.has(k);
  const base = { today, url: './?open=quick' };
  const openBtn = { action: 'open-app', title: 'افتح الورقة' };

  const stepOf = (g, s) => (goals.find((x) => String(x.id) === String(g || ''))?.steps || []).find((x) => String(x.id) === String(s || ''));
  // سطر النهارده: اللي بدّلته، وإلا اللي اخترته امبارح ولسه مفتوح. ومن غير اختيار مابنخمّنش اسمه
  const pick = [
    day.ln && { t: day.ln.t, g: day.ln.g, s: day.ln.s },
    { t: prev.nextp, g: prev.npGid, s: prev.npSid, when: prev.npWhen },
  ].find((x) => x && txt(x.t) && !stepOf(x.g, x.s)?.done);
  const line = txt(pick?.t);

  const hrs = day.hrs && typeof day.hrs === 'object' ? day.hrs : {};
  const slots = [];
  for (const [h, e] of Object.entries(hrs)) {
    const at = (+h < dayStart ? +h + 24 : +h) * 60;
    if (e?.c) slots.push({ at, to: at + (e.b ? 30 : 60), c: e.c });
    if (e?.b?.c) slots.push({ at: at + 30, to: at + 60, c: e.b.c });
  }

  if (now >= night) {
    // يوم فاضي خالص مالوش قفلة، واللي شغّال دلوقتي مايتقاطعش
    if (!on('close') || run || quiet < 10 || now >= Math.min(night + 120, 1590) || !Object.values(day).some(full)) return [];
    const from = goals.find((x) => String(x.id) === String(day.ln?.g || pick?.g || ''));
    const next = txt(day.nextp) || (full(day.npDone) ? '' : line) || txt((from?.steps || []).find((x) => !x.done)?.t);
    return [{
      key: 'close',
      payload: {
        ...base, kind: 'close', t: next, tag: 'line-close',
        title: next ? `بكرة: ${next}` : 'نقفل اليوم؟',
        body: next ? 'تمام كده؟ دوسة واحدة وتنام.' : 'دوسة واحدة، وسطر بكرة معاها.',
        actions: [...(next ? [{ action: 'line-close', title: 'تمام، اقفل يومي' }] : []), openBtn],
      },
    }];
  }

  if (run) {
    const mm = (nowMs - run.at) / 60000;
    if (!on('mid') || mm < 75 || mm > 360 || quiet < 30) return [];
    return [{
      key: 'mid',
      payload: {
        ...base, kind: 'run', at: run.at, tag: 'line-mid',
        title: `بدأت ${txt(run.t)} الساعة ${clock(Math.round(now - mm))}`,
        body: 'عملت إيه فيه؟',
        actions: [{ action: 'line-done', title: 'خلصته' }, { action: 'line-part', title: 'عملت حتة' }],
      },
    }];
  }

  if (wake == null) {
    if (!on('line') || now < 870 || now >= 930) return [];
    return [{
      key: 'line',
      payload: {
        ...base, kind: 'line', tag: 'line-start', title: 'نسجّل النوم؟',
        body: line ? `دوسة واحدة، وبعدها ${line}.` : 'دوسة واحدة، وبعدها سطر النهارده.',
        actions: [openBtn],
      },
    }];
  }

  // مربوط بالشغل أو بأول مشوار: بيستنى تسجيله، ولو ماتسجلش مفيش تنبيه
  const tie = { work: 'work', out: 'move' }[pick?.when];
  const free = !full(day.npDone) && !day.ln?.part && !day.run;
  const due = tie ? slots.some((x) => x.c === tie && x.at <= now) : now >= wake + 40 && now < wake + 300;
  if (on('line') && free && due && quiet >= 40) {
    return [{
      key: 'line',
      payload: {
        ...base, kind: 'line', tag: 'line-start',
        title: line || 'سطر النهارده',
        body: line ? 'اخترته امبارح. ولو يومك زحمة، ١٠ دقايق كفاية.' : 'ابدأ بحاجة واحدة، و١٠ دقايق كفاية.',
        actions: [openBtn],
      },
    }];
  }

  const last = Math.max(wake, ...slots.filter((x) => x.at < now).map((x) => x.to));
  if (on('mid') && now - last >= 300 && quiet >= 300) {
    return [{
      key: 'mid',
      payload: {
        ...base, kind: 'gap', tag: 'line-mid',
        title: `كنت بتعمل إيه من ${clock(last)}؟`,
        body: 'سجّله بدوسة، وكمّل يومك.',
        actions: [openBtn],
      },
    }];
  }
  return [];
}
// </line-nudges>

/** التنبيهات المستحقة دلوقتي لمستخدم واحد: العادات اللي حطيت لها ميعاد، وتنبيهات السطر. */
export function dueReminders({ settings, day = {}, prev = {}, goals = [], today, nowHHMM, nowMs = 0, touched = 0, sent = new Set(), windowMin = 15 }) {
  const cfg = normalizeSettings(settings);
  const out = [];
  for (const h of activeHabits(cfg)) {
    if (!h.rem || !timeWindowMatch(h.rem, nowHHMM, windowMin, cfg.dayStart)) continue;
    const key = `habit:${h.k}`;
    if (sent.has(key) || has(day[h.k])) continue; // تم أو جزئي أو «لأ»: خلاص اتجاوبت
    out.push({
      key,
      payload: {
        kind: 'habit',
        k: h.k,
        rem: h.rem,
        today,
        title: `وقت ${h.n}`,
        body: 'لسه ماتسجلتش النهارده، وتقدر تعلّمها من هنا على طول.',
        tag: `habit-${h.k}`,
        url: './?open=day',
        actions: [
          { action: 'done-habit', title: '✓ عملتها' },
          { action: 'open-app', title: 'افتح اليوم' },
        ],
      },
    });
  }
  return [...out, ...lineNudges({ notify: cfg.notify, day, prev, goals, today, hhmm: nowHHMM, dayStart: cfg.dayStart, nowMs, touched, sent })];
}

// ---------- المسودة: اللي اتكتب في فورم ماتحفظش مايضيعش لما تقفل (2026-12-04) ----------
// الفورمات (مهمة، فكرة، ساعة، مشروع…) بتتحفظ بـ «احفظ» بس. فلو قفلت بـ × أو بزرار الرجوع، الكلام بيفضل مسودة،
// وبيرجع لما تفتح نفس الحاجة تاني. القيم متخزنة باسم الخانة ({ ietxt: '…' })، مش بترتيبها.
export const DRAFT_DAYS = 7;
const DRAFT_MS = DRAFT_DAYS * 864e5;

/** فيه خانة اتغيّرت عن اللي الفورم فتح بيه؟ */
export function draftChanged(base = {}, vals = {}) {
  return Object.keys(vals || {}).some((k) => (vals[k] ?? '') !== (base?.[k] ?? ''));
}

/** وإنت بتقفل: «احفظ» أو «امسح» (committed) أو مفيش تغيير = مفيش مسودة. */
export function draftOnClose(base, vals, committed, now) {
  if (committed || !draftChanged(base, vals)) return null;
  return { base, vals, at: now };
}

/**
 * وإنت بتفتح: المسودة بترجع بس لو الفورم فاتح بنفس اللي كان فاتح بيه (يعني محدش حفظ الحاجة دي بشكل تاني من ساعتها)،
 * وعمرها أقل من DRAFT_DAYS.
 */
export function draftToRestore(stored, base, now) {
  if (!stored?.vals || now - (stored.at || 0) > DRAFT_MS) return null;
  const a = stored.base || {};
  const b = base || {};
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length || keys.some((k) => (a[k] ?? '') !== (b[k] ?? ''))) return null;
  return draftChanged(b, stored.vals) ? stored.vals : null;
}

/** بيشيل المسودات اللي عدّى عليها أكتر من DRAFT_DAYS. */
export function pruneDrafts(all = {}, now) {
  return Object.fromEntries(Object.entries(all || {}).filter(([, d]) => d && now - (d.at || 0) <= DRAFT_MS));
}

/** سطر امبارح (src.nextp) حصل فيه إيه النهارده: 'done'، أو 'other' (بدّلته وخلّصت غيره)، أو ''. القديم من غير ln بيتحسب هو نفسه. */
export function plannedDone(src, day) {
  if (!has(day?.npDone)) return '';
  const l = day.ln;
  if (!has(l?.t)) return 'done';
  const same = has(src?.npSid) && has(l.s) ? String(l.s) === String(src.npSid) : String(l.t).trim() === String(src?.nextp || '').trim();
  return same ? 'done' : 'other';
}

// 2026-12-15: القرار بنقراه من الحاجة نفسها، فلو اختفت أو مفيش تسجيل مانفترضش إنها ما نفعتش
export function decisionStatus(action, { days = [], tasks = [], goals = [], today = dayKeyAt() } = {}) {
  if (!action || action.kind === 'idea') return null;
  const { kind, targetId, stepId, dayKey, ruleWeek, ruleSlot } = action;
  const status = item => !item ? 'unknown' : item.done ? 'done' : 'open';
  const target = list => list.find(x => String(x.id) === String(targetId));
  if (kind === 'task') return status(target(tasks));
  if (kind === 'step') return status(target(goals)?.steps?.find(s => String(s.id) === String(stepId)));
  if (kind === 'tomorrow') {
    const expected = String(action.expectedText || '').trim();
    const source = days.find(d => d.key === addDays(dayKey, -1))?.data;
    if (!expected || String(source?.nextp || '').trim() !== expected) return 'unknown';
    const on = days.find(d => d.key === dayKey)?.data;
    if (['1', 1, true].includes(on?.npDone)) return plannedDone(source, on) === 'done' ? 'done' : 'unknown';
    return dayKey >= today ? 'open' : 'unknown';
  }
  if (kind === 'experiment' && ruleWeek) {
    const expected = String(action.expectedText || '').trim();
    const source = days.find(d => d.key === addDays(ruleWeek, -7))?.data?.rvw?.next?.[ruleSlot];
    if (!expected || String(source || '').trim() !== expected) return 'unknown';
    const end = addDays(ruleWeek, 6);
    const ticks = days.filter(d => d.key >= ruleWeek && d.key <= end && d.key <= today)
      .map(d => d.data?.rvt?.[ruleSlot]).filter(v => v === 2 || v === -1);
    if (ticks.includes(2)) return 'done';
    if (ticks.length >= 3) return 'failed';
    return end >= today ? 'open' : 'unknown';
  }
  return 'unknown';
}

export function followUpLine(analysis, status) {
  const a = analysis?.data || analysis;
  const kind = a?.acceptedAction?.kind;
  const where = { tomorrow: 'بقت سطر بكرة', task: 'راحت لمهمة', step: 'بقت خطوة في مشروع', experiment: 'بقت تجربة أسبوع' };
  const line = {
    done: 'اتسجّل إنها اتعملت. فرقت معاك إزاي؟',
    open: 'التطبيق بيوضح إنها لسه مفتوحة. عملتها ونسيت تسجّل، ولا فيه حاجة عطّلتك؟',
    failed: 'اتسجّل إنها ما نفعتش كذا مرة. تحب تصغّرها؟',
    unknown: 'مش معروف حصل إيه. تحب تحكيلي؟',
  };
  if (!line[status] || !where[kind] || !a.result?.step?.what) return '';
  return `آخر مرة اخترت «${a.result.step.what}» (${where[kind]}). ${line[status]}`;
}

export function journalWeek(days, today, settings) {
  const keys = weekKeys(today);
  const recent = days.filter(d => keys.includes(d.key));
  const sleep = avgOf(recent.map(d => sleepTotal(d.data))).avg;
  return {
    sleep: sleep == null ? '' : durAr(sleep),
    wake: wakeStats(recent, keys, settings.sleepWake),
    logged: recent.filter(d => logged(d.data)).length,
  };
}
