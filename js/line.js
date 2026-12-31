// line.js — «السطر»: حاجة واحدة قدّامك في اليوم، من أول ما تصحى لحد ما تقفل. حسابات بس، من غير رسم ولا حفظ.
//
// السطر مربوط بخطوة في مشروع (npGid وnpSid جنب nextp)، فـ«خلصته» بتقفل السطر والخطوة والحد الأدنى مع بعض.
// اللي بيتحفظ في اليوم:
//   nextp، npGid، npSid، npWhen   سطر بكرة (مكتوب في صفحة النهارده)، وهتبدأه إمتى: wake أو work أو out
//   run: { at, t, g, s, end }     «ابدأ»: الورقة فاكرة إنك بدأت إيه وإمتى. مفيش وقت ولا نقط بتتكتب غير بعد إجابتك
//   ln: { t, g, s, part }         سطر النهارده لو بدّلته، أو اللي خلص فعلاً (مع npDone)، أو اللي اتعمل منه حتة
//   lnq: { maybe, heavy }         أسئلة بتتسأل مرة واحدة في اليوم
//
// الدقايق هنا كلها من نص الليل بتاع اليوم المفتوح: ١:٣٠ بعد نص الليل = ١٥٣٠، و١١ بالليل امبارح = −٦٠.

import {
  DAY_START, NP_WHEN, addDays, daySlots, durAr, fmtNum, has, hourSlots, mins, partKey, suggestTimes,
} from './logic.js';

export const WHEN = NP_WHEN;
const text = (v) => String(v ?? '').trim();
const id = (v) => (v == null ? '' : String(v));
const floor30 = (m) => Math.floor(m / 30) * 30;
const round30 = (m) => Math.round(m / 30) * 30;

// ---------- الوقت ----------
const dayGap = (a, b) => Math.round((new Date(`${a}T12:00:00`) - new Date(`${b}T12:00:00`)) / 864e5);
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** لحظة بساعة الموبايل ← دقايق من نص الليل بتاع key. */
export function minsOn(when, key) {
  const d = new Date(when);
  return dayGap(keyOf(d), key) * 1440 + d.getHours() * 60 + d.getMinutes();
}
/** نص الساعة ده بيتكتب في صفحة مين: قبل بداية اليوم (٤ الفجر) في صفحة اليوم اللي قبله. */
export function slotOn(m, key, dayStart = DAY_START) {
  const day = addDays(key, Math.floor(m / 1440));
  const t = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  return { key: h < dayStart ? addDays(day, -1) : day, h, half: t % 60 >= 30 ? 1 : 0 };
}
/** أنصاص الساعات من from لـ to. */
export function slotsBetween(from, to, key, dayStart = DAY_START) {
  const out = [];
  for (let m = floor30(from); m < to; m += 30) out.push(slotOn(m, key, dayStart));
  return out;
}
/** وقت البلوك بعد «خلصته» أو «عملت حتة»: أقرب عدد أنصاص ساعات، وأقل حاجة نص ساعة. minutes لو قلت قد إيه بإيدك. */
export function runSlots(run, now, key, { minutes = null, dayStart = DAY_START } = {}) {
  const len = minutes ?? (now - run.at) / 60000;
  const HALF = 30 * 60000;
  const from = Math.round(run.at / HALF) * HALF;
  // كل نص ساعة من اللحظة نفسها: ليلة تغيير الساعة فيها ساعة ناقصة أو مكررة، والعدّ بالدقايق كان بيلوّن ساعة ماعدّتش
  const seen = new Set();
  const out = [];
  for (let i = 0; i < Math.max(1, Math.round(len / 30)); i += 1) {
    const s = slotOn(minsOn(from + i * HALF, key), key, dayStart);
    const k = `${s.key}|${s.h}|${s.half}`;
    if (!seen.has(k)) { seen.add(k); out.push(s); }
  }
  return out;
}
export const RUN_LONG = 120;
/** بدأت من أكتر من ساعتين: الورقة بتسألك خد قد إيه، ومابتكتبش ٥ ساعات من دماغها. */
export const runLong = (run, now) => (now - run.at) / 60000 > RUN_LONG;
export const runOpen = (d) => (d?.run?.at > 0 && !d.run.end ? d.run : null);

/** قفلة اليوم: ١٤ ساعة بعد صحيانك، بين ٩ بالليل و٢. ومن غير صحيان متسجل: ٩ بالليل. */
export function nightAt(wake) {
  const w = has(wake) ? mins(wake) : null;
  return w == null ? 1260 : Math.min(Math.max(w + 840, 1260), 1560);
}
/** دلوقتي وقت القفلة؟ الأيام اللي فاتت آه دايماً. */
export function isNight(d, key, { today, now }) {
  return key < today || (key === today && now >= nightAt(d?.wake));
}

// ---------- الفجوة والنوم ----------
/**
 * الوقت الفاضي اللي ورا النص ساعة دي على طول. من ساعة لـ ٣ ساعات بيتسأل عنه بدوسة واحدة،
 * والأقل مش مستاهل سؤال، والأكتر (many) بتلوّنه بنفسك. ومن قبل الصحيان أو من غير أي تسجيل قبله: مفيش.
 */
export function gapBefore(d, now, dayStart = DAY_START) {
  const slots = daySlots(d, dayStart);
  const i = Math.floor((floor30(now) - dayStart * 60) / 30);
  if (i <= 0 || i > slots.length) return null;
  const woke = has(d?.wake) ? mins(d.wake) : null;
  const first = woke == null ? 0 : Math.max(0, Math.ceil((woke - dayStart * 60) / 30));
  let a = i;
  while (a > first && !slots[a - 1].c) a -= 1;
  if (a === i || (a === 0 && woke == null)) return null;
  const n = i - a;
  return n < 2 ? null : { from: dayStart * 60 + a * 30, to: dayStart * 60 + i * 30, n, many: n > 6 };
}

/**
 * الورقة كانت مقفولة من from لـ to: أطول غيبة صحيت منها النهارده هي الأقرب للنوم.
 * أقل من ٣ ساعات مش نوم.
 */
export function longerAway(prev, from, to, key, dayStart = DAY_START) {
  const ok = (x) => x && x.to - x.from >= 3 * 36e5 && x.to - x.from <= 18 * 36e5 && slotOn(minsOn(x.to, key), key, dayStart).key === key;
  const a = ok(prev) ? prev : null;
  const b = ok({ from, to }) ? { from, to } : null;
  return a && b ? (b.to - b.from > a.to - a.from ? b : a) : a || b;
}
/** تقدير النوم: من آخر مرة فتحت فيها الورقة، وإلا من مواعيدك الأيام اللي فاتت. بيرجّع { s, w, src }. */
export function sleepGuess({ away = null, key, now, days = [], settings = {} }) {
  const cap = floor30(now);
  if (away) {
    const w = Math.min(floor30(minsOn(away.to, key)), cap);
    const s = round30(minsOn(away.from, key));
    if (w - s >= 120) return { s, w, src: 'away' };
  }
  const mid = (k, fb) => mins(suggestTimes(days, k, key, fb)[2]);
  const w = Math.min(round30(mid('wake', settings.sleepWake || '07:30')), cap);
  let s = round30(mid('sleep', settings.sleepBed || '00:00'));
  while (s > w - 120) s -= 1440;
  return { s, w, src: 'days' };
}

/** «ساعتين ونص»: مدة عدد من أنصاص الساعات. */
export const spanText = (n) => (n === 1 ? 'نص ساعة' : durAr(n * 30));
/** «١:٣٠ م»، والساعة الكاملة من غير دقايق: «١١ ص». short من غير ص/م. */
export function clock(m, short = false) {
  const t = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  const k = t % 60;
  return `${fmtNum(h % 12 || 12)}${k ? `:${fmtNum(Math.floor(k / 10))}${fmtNum(k % 10)}` : ''}${short ? '' : h < 12 ? ' ص' : ' م'}`;
}

// ---------- السطر ----------
const projectOf = (goals, gid) => (goals || []).find((g) => id(g.id) === id(gid)) || null;
const stepOf = (g, sid) => (g?.steps || []).find((s) => id(s.id) === id(sid)) || null;
const count = (g) => { const xs = g?.steps || []; return xs.length ? { n: xs.filter((s) => s.done).length, of: xs.length } : { n: 0, of: 0 }; };

function make(g, s, more = {}) {
  return {
    t: text(s ? s.t : more.t), g: id(g?.id), s: id(s?.id), k: '', pname: text(g?.t), url: safeUrl(g?.url), ...count(g), amt: '', where: '', when: '', src: 'sug', done: false, part: false, ...more,
    ...(s ? { t: text(s.t) } : {}),
  };
}
/** الحاجة الجاية في مشروع: أول خطوة مفتوحة (غير skip)، وإلا أول مهمة مربوطة، وإلا الحد الأدنى المكتوب. */
function nextIn(ch, skip = '') {
  const g = ch?.project;
  if (!g) return null;
  const step = (g.steps || []).find((s) => !s.done && id(s.id) !== skip);
  if (step) return make(g, step);
  const task = (ch.openTasks || []).find((t) => !t.done && id(t.id) !== skip);
  if (task) return make(g, null, { t: text(task.t), k: id(task.id) });
  return text(g.min) ? make(g, null, { t: text(g.min) }) : null;
}

/** اختيار مكتوب (سطر بكرة، أو ln) ← السطر نفسه. الخطوة بتتعرف برقمها، والكلام القديم من غير رقم بيتعرف باسمه. */
function fromPick({ t, g, s, k }, goals, chains) {
  let p = projectOf(goals, g);
  let step = stepOf(p, s);
  if (!step && !g) {
    for (const ch of chains || []) {
      const hit = (ch.project?.steps || []).find((x) => !x.done && text(x.t) === text(t));
      if (hit) { p = projectOf(goals, ch.project.id) || ch.project; step = hit; break; }
    }
  }
  // مهمة مربوطة بالمشروع بنفس الاسم: «خلصته» بتخلّصها هي كمان
  const task = !step && !k && (chains || []).find((c) => id(c.project?.id) === id(g))?.openTasks?.find((x) => !x.done && text(x.t) === text(t));
  return { p, step, line: make(p, step, { t: text(t), k: id(k || task?.id) }) };
}

/** الحاجة الجاية في مشروع بعينه: «ابدأ» اللي جنب المشروع في الحد الأدنى. */
export const projectLine = (chains, gid) => nextIn((chains || []).find((c) => id(c.project?.id) === id(gid)));

/** يوم فاضي: ولا وقت ولا عادة ولا أي تسجيل. */
const blank = (d) => !d || !Object.keys(d).some((k) => k !== 'rescue' && has(d[k]));
/** رجعت بعد غياب يومين أو أكتر (وقبلهم كان فيه تسجيل). */
export function wasAway(dataOf, key, known = true) {
  return known && blank(dataOf(addDays(key, -1))) && blank(dataOf(addDays(key, -2)));
}

/**
 * سطر اليوم key. dataOf(k) بترجّع بيانات أي يوم، وchains المشاريع الشغّالة بالترتيب (systemState).
 * ١. خلص (npDone، أو الخطوة اتعلّمت من «الخطة» النهارده) ٢. اللي بدّلته النهارده ٣. اللي اخترته امبارح ٤. اقتراح من أول مشروع.
 */
export function dayLine({ key, dataOf, chains = [], goals = [], away = false }) {
  const d = dataOf(key) || {};
  const prev = dataOf(addDays(key, -1)) || {};
  const doneToday = (s) => s?.done && s.doneOn === key;
  const picked = text(prev.nextp) ? { t: prev.nextp, g: prev.npGid, s: prev.npSid } : null;
  if (has(d.npDone)) return { ...fromPick(d.ln?.t ? d.ln : picked || { t: '' }, goals, chains).line, done: true };
  const partOf = (l) => [d.ln, prev.ln].some((x) => x?.part && (x.s ? id(x.s) === l.s : text(x.t) === l.t));
  const fin = (l) => (l ? { ...l, part: partOf(l) } : null);
  if (d.ln?.t) {
    const x = fromPick(d.ln, goals, chains);
    if (doneToday(x.step)) return { ...x.line, done: true };
    if (!x.step?.done) return fin({ ...x.line, src: d.ln.sw ? 'now' : picked && text(picked.t) === text(d.ln.t) ? 'pick' : 'now', when: text(prev.npWhen) });
  }
  if (picked) {
    const x = fromPick(picked, goals, chains);
    if (doneToday(x.step)) return { ...x.line, done: true };
    if (!x.step?.done) {
      return fin({ ...x.line, src: 'pick', amt: text(prev.npAmt), where: text(prev.npWhere), at: text(prev.npAt), when: text(prev.npWhen), night: has(prev.closed) });
    }
    // خطوته خلصت قبل النهارده: اللي بعدها في نفس المشروع، كاقتراح
    const same = nextIn((chains || []).find((c) => id(c.project?.id) === id(x.p?.id)));
    if (same) return fin(same);
  } else {
    for (const ch of chains || []) {
      const s = (ch.project?.steps || []).find(doneToday);
      if (s) return make(ch.project, s, { done: true });
    }
  }
  for (const ch of chains || []) {
    const l = nextIn(ch);
    if (l) return fin(away ? { ...l, src: 'back' } : l);
  }
  return null;
}

/** اللي ينفع يبقى سطر: أول خطوة في كل مشروع شغّال، ولو مشروع واحد بس، خطواته الجاية. */
export function lineChoices(chains = [], skip = '', n = 3) {
  const out = (chains || []).map((ch) => nextIn(ch, skip)).filter(Boolean);
  if (out.length === 1 && out[0].s) {
    const g = chains.find((c) => id(c.project?.id) === out[0].g).project;
    for (const s of g.steps || []) if (!s.done && id(s.id) !== skip && id(s.id) !== out[0].s && out.length < n) out.push(make(g, s));
  }
  return out.slice(0, n);
}
/** سطر بكرة: اللي كتبته، وإلا سطر النهارده لو لسه ماخلصش، وإلا اللي بعده في نفس المشروع. */
export function nextLine({ day = {}, line = null, chains = [], goals = [] }) {
  if (text(day.nextp)) {
    return { ...fromPick({ t: day.nextp, g: day.npGid, s: day.npSid }, goals, chains).line, src: 'pick', when: text(day.npWhen) };
  }
  if (line && !line.done) return line;
  const same = (chains || []).find((c) => line?.g && id(c.project?.id) === line.g);
  return nextIn(same) || lineChoices(chains, line?.s)[0] || null;
}

/** نفس الخطوة اتأجلت ليلتين ورا بعض: كانت سطر امبارح وأول امبارح، وماتحرّكتش فيهم، واخترتها تاني. */
export function isHeavy(line, key, dataOf) {
  if (!line?.s || line.part || line.src !== 'pick' || dataOf(key)?.lnq?.heavy) return false;
  const was = (k) => id(dataOf(addDays(k, -1))?.npSid) === line.s && !has(dataOf(k)?.npDone);
  return was(addDays(key, -1)) && was(addDays(key, -2));
}
/** سجّلت ساعتين في مجال السطر من غير ما تدوس «ابدأ»: سؤال واحد في اليوم. */
export function maybeDone(line, d, cat, dayStart = DAY_START) {
  if (!line || line.done || d?.lnq?.maybe || d?.run) return false;
  const name = partKey(line.pname);
  return daySlots(d, dayStart).filter((x) => x.c === cat || (name && x.c && partKey(x.t) === name)).length >= 4;
}
/** المجال اللي بيتسجّل فيه وقت المشروع: آخر مجال استخدمته باسمه، وإلا «تعلم». */
export function runCat(days, pname, ids) {
  const name = partKey(pname);
  if (name) {
    for (const { data } of [...(days || [])].sort((a, b) => b.key.localeCompare(a.key))) {
      const hit = daySlots(data).reverse().find((x) => x.c && x.c !== 'sleep' && partKey(x.t) === name);
      if (hit && ids.includes(hit.c)) return hit.c;
    }
  }
  return ids.includes('learn') ? 'learn' : ids.find((c) => c !== 'sleep') || '';
}

/** الصندوق بيقول إيه دلوقتي. حاجة واحدة بس، والترتيب هو الأولوية. just: اللي لسه حاصل قدامك. */
export function boxState({ day = {}, line, run, now, gap, heavy, maybe, skip = {}, just = '' }) {
  if (run) return 'ask';
  if (just === 'done' || (just === 'line' && line)) return just;
  if (has(day.closed)) return 'shut';
  if (now >= nightAt(day.wake)) return line && !line.done && !text(day.nextp) ? 'nodo' : 'night';
  if (!has(day.wake) && !skip.sleep) return 'sleep';
  if (gap && !gap.many && !skip.gap) return 'gap';
  if (!line) return 'empty';
  if (line.done) return 'doneS';
  return heavy ? 'heavy' : maybe ? 'maybe' : 'line';
}

// ---------- الكلام ----------
export function lineNote(l) {
  if (l.part) return 'مكانك محفوظ';
  if (l.src === 'pick') return WHEN[l.when] ? `اخترته امبارح: ${WHEN[l.when]}` : l.night ? 'اخترته امبارح بالليل' : 'اخترته امبارح';
  if (l.src === 'back') return 'وقفنا هنا';
  return l.src === 'now' ? l.pname || 'سطر النهارده' : l.pname ? `اقتراح من «${l.pname}»` : 'اقتراح';
}
/** آخر خطوة خلصت امبارح هي اللي بتفتح النهارده، وبعدها الحاجة اللي كتبتها، وإلا «١٠ كفاية». */
export function lineSub(l, prev, goals) {
  if (l.part) return 'كمّل وقت ما تفضى.';
  if (l.src === 'back') return '١٠ دقايق كفاية النهارده.';
  if (has(prev?.npDone) && prev.ln?.t) {
    const c = count(projectOf(goals, prev.ln.g));
    return `امبارح خلّصت ${prev.ln.t}.${prev.ln.s && c.of ? ` كده ${fmtNum(c.n)} من ${fmtNum(c.of)}.` : ''}`;
  }
  const mine = [l.amt, l.where && `في ${l.where.replace(/^في\s+/, '')}`].filter(Boolean).join('، ');
  return mine || '٤٥ دقيقة. ولو يومك زحمة، ١٠ كفاية.';
}

// ---------- لينك المشروع ----------
/** http وhttps بس. أي حاجة تانية (زي javascript:) بترجع فاضية. */
export function safeUrl(v) {
  const s = text(v);
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.') ? u.href : '';
  } catch { return ''; }
}
const VIDEO = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|udemy\.com|coursera\.org|netacad\.com)$/;
/** «الفيديو» ولا «اللينك»، على حسب الخطوة واللينك نفسه. */
export function linkWord(l) {
  if (/فيديو|حلقة|video/i.test(l.t)) return 'الفيديو';
  try { return VIDEO.test(new URL(l.url).hostname) ? 'الفيديو' : 'اللينك'; } catch { return 'اللينك'; }
}

// ---------- قفل السطر في المشروع ورجوعه ----------
const MIN_KEEP = 120;
/** «خلصته»: الخطوة والحد الأدنى مع بعض. had بيفتكر إيه اللي اتغيّر، عشان «رجّع» يلمس اللي اتلمس بس. */
export function closeInProject(g, sid, day, { step = true } = {}) {
  const s = step ? stepOf(g, sid) : null;
  const days = [...new Set([...(g?.minDays || []), day])].sort();
  const gone = days.slice(0, -MIN_KEEP); // اللي هيقع من أول القايمة: «رجّع» بيرجّعه
  const had = { step: !!s && !s.done, min: !(g?.minDays || []).includes(day) };
  if (had.min && gone.length) had.gone = gone;
  return {
    had,
    patch: {
      ...(had.step ? { steps: g.steps.map((x) => (x === s ? { ...x, done: true, doneOn: day } : x)) } : {}),
      ...(had.min ? { minDays: days.slice(-MIN_KEEP) } : {}),
    },
  };
}
/** بيتحسب على المشروع زي ما هو وقت الدوسة: أي خطوة تانية اتعلّمت بعدها بتفضل. */
export function reopenInProject(g, sid, day, had) {
  const left = [...new Set([...(had.gone || []), ...(g?.minDays || [])])].filter((k) => k !== day).sort();
  return {
    ...(had.step ? { steps: (g?.steps || []).map((x) => { if (id(x.id) !== id(sid)) return x; const { doneOn, ...rest } = x; return { ...rest, done: false }; }) } : {}),
    ...(had.min ? { minDays: left.length ? left : undefined } : {}),
  };
}
/** أنصاص الساعات الفاضية فعلاً (لا مجال ولا ملاحظة)، متجمّعة جزء جزء عشان الاسم يتكتب على أول كل جزء. */
export function emptyRuns(slots, dataOf) {
  const out = [];
  let last = null;
  for (const x of slots) {
    const e = dataOf(x.key)?.hrs?.[String(x.h)];
    const { c, t } = hourSlots(e)[x.half];
    if (c || has(t)) { last = null; continue; }
    if (!last || last.key !== x.key) { last = { key: x.key, list: [] }; out.push(last); }
    last.list.push([x.h, x.half]);
  }
  return out;
}
