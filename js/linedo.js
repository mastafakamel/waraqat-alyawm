// linedo.js — أفعال «السطر»: ابدأ، وخلصته، وعملت حتة، والنوم، والفجوة، والقفلة. الحسابات في line.js والشكل في views/line.js.
//
// ٣ قواعد مابتتكسرش:
// ١. «ابدأ» مابتكتبش وقت ولا نقط ولا حد أدنى. كله بيتكتب بعد إجابتك.
// ٢. الوقت بيتكتب في أنصاص الساعات الفاضية بس.
// ٣. «رجّع» بترجّع كل اللي الدوسة عملته، واللي سجّلته بعدها بيفضل.

import { state, setManyOn, patchItem, getDayData } from './store.js';
import {
  addDays, applySpan, undoHours, sleepSlotsKey, activeTimeCats, sortTimeCats, has, hourSlots, mins,
} from './logic.js';
import {
  minsOn, slotOn, slotsBetween, runSlots, runLong, runOpen, gapBefore, longerAway, sleepGuess, clock, spanText, wasAway,
  dayLine, projectLine, lineChoices, nextLine, isHeavy, maybeDone, runCat, boxState, lineNote, lineSub, closeInProject, reopenInProject, emptyRuns, WHEN,
} from './line.js';
import { WORTH, lifeLeft } from './worth.js';

const AWAY_FROM = 'waraqa.awayFrom';
const AWAY = 'waraqa.away';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* التخزين مقفول: تقدير النوم هييجي من الأيام اللي فاتت */ } };
const FRESH = 10 * 60000;
/** غبت عن الورقة أكتر من كده: الإيصال بيتقفل. وأقل منه «رجّع» لسه قدامك. */
const SETTLE = 5 * 60000;
const sameHours = (a, b) => { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); return [...ks].every((k) => JSON.stringify(hourSlots(a[k])) === JSON.stringify(hourSlots(b[k]))); };
const blankUi = (key) => ({ key, just: '', rc: null, note: '', skipSleep: false, skipGap: null, edit: null, long: '', swap: false, tm: null, when: '', pre: null });
/** «فاضل كذا يوم، والنهارده أولهم» و«امبارح قلت…» بيبانوا أول ٣ ساعات من صحيانك بس. */
const MORNING = 180;
/** كلمتك على امبارح بتفتح النهارده. */
const AFTER = { b: 'امبارح قلت كان فيه أحسن. أول ٤٥ دقيقة النهارده ليه.', n: 'امبارح راح، والنهارده لسه كله قدامك. ابدأ بـ ١٠ دقايق.' };

/**
 * d: اللي بييجي من main.js: ui، وdataOf(key)، وdays()، وloaded()، وchains()، وcache(key, patch) اللي بيحدّث كاش الأيام،
 * وsyncSleep، وusage، وtoday() (بيرجع true لو اليوم المفتوح هو النهارده)، وpoints(key)، وdone(...) لحظة الإنجاز، وstarted() وclosed(زاد كام، المجموع قبلها) حركة البداية والقفلة، وtoTime() (بيفتح «الوقت» النهارده)، وtoJudge() (بيفتح الحكم في «آخر اليوم»)، وclosing(undo) بعد القفلة، وtoastErr/haptic/openNamed.
 */
export function createLine(d) {
  let busy = false;
  const u = () => {
    if (d.ui.ln?.key !== state.today) d.ui.ln = blankUi(state.today);
    return d.ui.ln;
  };
  const ds = () => state.settings.dayStart;
  const goal = (gid) => state.goals.find((g) => String(g.id) === String(gid));

  /** السطر نفسه، من غير الصندوق: لـ«اليوم» و«حياتي» والخطة. */
  function line(chains = d.chains()) {
    const key = state.today;
    const first = d.days().some((x) => x.key < addDays(key, -2) && Object.keys(x.data || {}).length);
    return dayLine({ key, dataOf: d.dataOf, chains, goals: state.goals, away: d.loaded() && first && wasAway(d.dataOf, key) });
  }

  function box(chains = d.chains()) {
    const key = state.today;
    const x = u();
    const nowMs = Date.now();
    const now = minsOn(nowMs, key);
    const day = d.dataOf(key);
    const slot = slotOn(now, key, ds());
    const base = { slot, brush: d.ui.tbrush === 'clear' ? '' : d.ui.tbrush };
    if (!d.loaded()) return { ...base, state: 'load' };
    const prevKey = addDays(key, -1);
    const prev = d.dataOf(prevKey);
    const mine = runOpen(day);
    const run = mine ? { ...mine, on: key } : runOpen(prev) ? { ...runOpen(prev), on: prevKey } : null;
    const l = line(chains);
    const cats = activeTimeCats(state.settings);
    const cat = runCat(d.days(), run ? goal(run.g)?.t : l?.pname, cats.map((c) => c.id));
    const gap = gapBefore(day, now, ds());
    const skip = { sleep: x.skipSleep || !!x.just, gap: gap && x.skipGap === gap.from };
    const st = boxState({
      day, line: l, run, now, gap, just: x.just, skip,
      heavy: isHeavy(l, key, d.dataOf), maybe: maybeDone(l, day, cat, ds()),
    });
    const out = { ...base, state: st, key, line: l, run, cat, catName: cats.find((c) => c.id === cat)?.name || '', gap, rc: x.rc };
    if (run) {
      const at = clock(minsOn(run.at, key));
      Object.assign(out, { runAt: run.on === key || nowMs - run.at < 6 * 36e5 ? at : `امبارح ${at}`, long: x.long, fresh: nowMs - run.at < FRESH });
    }
    if (st === 'sleep') {
      const a = read(AWAY);
      const g = x.edit || sleepGuess({ away: a ? longerAway(null, a.from, a.to, key, ds()) : null, key, now, days: d.days(), settings: state.settings });
      Object.assign(out, { sleep: g, edit: !!x.edit });
    }
    if (st === 'gap') out.cats = sortTimeCats(cats, d.usage()).filter((c) => !['sleep', 'distract'].includes(c.id)).slice(0, 3);
    const am = !run && (has(day.wake) ? now - mins(day.wake) >= 0 && now - mins(day.wake) < MORNING : st === 'sleep');
    if (st === 'line') Object.assign(out, { note: x.note || lineNote(l), sub: (am && !l.part && AFTER[prev.worth]) || lineSub(l, prev, state.goals) });
    if (am && state.settings.lifeOn && ['sleep', 'line', 'heavy'].includes(st)) out.lifeAm = lifeLeft(state.settings, key) || 0;
    if (st === 'heavy') {
      // «سطر تاني» = مشروع تاني لو فيه، وإلا الخطوة اللي بعدها
      const xs = lineChoices(chains, l.s);
      out.alt = xs.find((c) => c.g !== l.g) || xs[0] || null;
    }
    if (['night', 'done', 'shut', 'nodo'].includes(st)) Object.assign(out, closing(chains, l));
    if (st === 'done') out.pts = d.points(key);
    if (!['sleep', 'gap', 'night', 'nodo', 'shut'].includes(st)) {
      // وإنت شغّال مفيش أسئلة تانية
      out.pend = run ? '' : !has(day.wake) ? 'sleep' : gap && !gap.many ? 'gap' : '';
    }
    return out;
  }
  /** سطر بكرة، وهتبدأه إمتى، والاختيارات لو دوست «اختار سطر تاني». */
  function closing(chains = d.chains(), l = line(chains)) {
    const x = u();
    const day = d.dataOf(state.today);
    const tm = x.tm || nextLine({ day, line: l, chains, goals: state.goals });
    const out = { tm, swap: x.swap, when: x.when || day.npWhen || lastWhen(), worth: WORTH[day.worth] ? day.worth : '', pre: x.pre };
    if (x.swap) {
      out.choices = lineChoices(chains, l?.done ? l.s : '');
      if (tm && !out.choices.some((c) => c.t === tm.t && c.g === tm.g)) out.choices.unshift(tm);
    }
    return out;
  }
  /** «هتبدأ إمتى؟» بتفتح على آخر اختيار ليك. */
  function lastWhen() {
    const hit = [...d.days()].sort((a, b) => b.key.localeCompare(a.key)).find((x) => WHEN[x.data?.npWhen]);
    return hit?.data.npWhen || 'wake';
  }

  // ---------- الكتابة و«رجّع» ----------
  /** بيكتب في صفحة أي يوم. المفتوح بيتغيّر على طول، والتاني الكاش بيتحدّث الأول عشان الشاشة تبان صح. */
  function write(key, patch, expected) {
    if (key !== state.cur) d.cache(key, patch);
    return setManyOn(key, patch, expected);
  }
  /** بيلوّن الأنصاص الفاضية، صفحة صفحة. note: اسم المشروع. وبيرجّع [{ key, before, after }] عشان «رجّع». */
  function painted(slots, c, note, { keepNotes = false } = {}) {
    const pages = new Map();
    const runs = keepNotes
      ? slots.filter((x) => !hourSlots(d.dataOf(x.key)?.hrs?.[String(x.h)])[x.half].c).map((x) => ({ key: x.key, list: [[x.h, x.half]] }))
      : emptyRuns(slots, d.dataOf);
    for (const r of runs) {
      const page = pages.get(r.key) || { key: r.key, c, note, runs: [], before: structuredClone(d.dataOf(r.key)?.hrs || {}) };
      page.after = applySpan(page.after || page.before, r.list, c, note, ds());
      page.runs.push(r.list);
      pages.set(r.key, page);
    }
    return [...pages.values()].sort((a, b) => a.key.localeCompare(b.key));
  }
  /** ساعات الصفحة وقت الكتابة نفسها. لو لوّنت حاجة بين الدوسة والكتابة، بتفضل، والتسجيل بياخد الفاضي بس. */
  function hoursNow(p) {
    const cur = d.dataOf(p.key)?.hrs || {};
    if (!sameHours(cur, p.before)) {
      p.before = structuredClone(cur);
      p.after = p.runs.reduce((hrs, list) => applySpan(hrs, list.filter(([h, half]) => !hourSlots(hrs[String(h)])[half].c), p.c, p.note, ds()), p.before);
    }
    return packed(p.after);
  }
  const packed = (hrs) => (Object.keys(hrs).length ? hrs : '');
  async function sleepSync(p, from, to) {
    if (sleepSlotsKey(from) !== sleepSlotsKey(to)) await d.syncSleep(p.key, from, to);
  }
  /** بيرجّع أنصاص الساعات اللي اتكتبت بس. لو اتغيّرت بعدها بتفضل زي ما هي، وبيقول كده. */
  async function unpaint(pages, extra = {}) {
    let kept = false;
    for (const p of pages) {
      const cur = (await getDayData(p.key)).hrs || {};
      const back = undoHours(p.before, p.after, cur);
      if (!back) { kept = true; if (extra[p.key]) await write(p.key, extra[p.key]); continue; }
      await write(p.key, { hrs: packed(back), ...extra[p.key] });
      await sleepSync(p, cur, back);
    }
    for (const [key, patch] of Object.entries(extra)) if (!pages.some((p) => p.key === key)) await write(key, patch);
    if (kept) d.toastErr('الوقت اتغيّر بعد التسجيل، فسبته زي ما هو');
  }

  const DO = {
    start(el) {
      const b = box();
      // «ابدأ» اللي جنب مشروع معيّن في «اليوم»، وإلا سطر النهارده
      const l = el?.dataset.gid ? projectLine(d.chains(), el.dataset.gid) : b.line;
      if (b.run) return d.toTime();
      if (!l || l.done) return undefined;
      if (l.url) window.open(l.url, '_blank', 'noopener'); // قبل أي انتظار، وإلا المتصفح بيمنعها
      const x = u();
      if (b.state === 'sleep') x.skipSleep = true;
      if (b.state === 'gap') x.skipGap = b.gap.from;
      Object.assign(x, { just: '', rc: null, note: '', long: '' });
      d.haptic('tap');
      const opened = d.toTime();
      const at = Date.now();
      const go = () => {
        const day = d.dataOf(state.today);
        const saved = write(state.today, {
          run: { at, t: l.t, g: l.g, s: l.s, ...(l.k ? { k: l.k } : {}) },
          ...(b.state === 'heavy' ? { lnq: { ...day.lnq, heavy: 1 } } : {}),
        });
        d.started?.();
        return saved;
      };
      // من التقويم على يوم فات: صفحة النهارده تتفتح الأول، وإلا الكتابة بتمنع فتحها
      return opened?.then ? opened.then(go) : go();
    },
    done: (el) => finish('done', null, el),
    part: (el) => finish('part', null, el),
    len: (el) => finish(u().long || 'done', +el.dataset.v, el),
    none() {
      const { run } = box();
      if (!run) return undefined;
      Object.assign(u(), { just: run.on === state.today ? 'line' : '', rc: null, note: 'ولا يهمك، السطر زي ما هو' });
      return write(run.on, { run: { ...d.dataOf(run.on).run, end: Date.now() } });
    },
    notyet() {
      Object.assign(u(), { just: 'line', note: 'مكانك محفوظ' });
      return write(state.today, { lnq: { ...d.dataOf(state.today).lnq, maybe: 1 } });
    },
    alt() {
      const { alt } = box();
      if (!alt) return undefined;
      d.haptic('tap');
      Object.assign(u(), { just: 'line', note: '' });
      return write(state.today, { ln: { t: alt.t, g: alt.g, s: alt.s, sw: 1 }, lnq: { ...d.dataOf(state.today).lnq, heavy: 1 } });
    },
    undo() {
      const back = u().rc?.undo;
      Object.assign(u(), { just: '', rc: null, note: '', long: '' });
      return back?.();
    },
    edit() { u().edit = box().sleep; return d.render(); },
    adj(el) {
      const x = u();
      const [k, dir] = el.dataset.v;
      const g = { ...x.edit, src: 'edit' };
      g[k] += dir === '+' ? 30 : -30;
      if (g.w - g.s < 60 || g.w - g.s > 18 * 60 || g.w > minsOn(Date.now(), state.today)) return undefined;
      x.edit = g;
      d.render();
      return document.querySelector(`.yd-box [data-do="adj"][data-v="${k}${dir}"]`)?.focus({ preventScroll: true });
    },
    async sleep() {
      const { sleep: g } = box();
      if (!g) return undefined;
      const key = state.today;
      const day = d.dataOf(key);
      const was = { sleep: day.sleep || '', wake: day.wake || '' };
      const pages = painted(slotsBetween(g.s, g.w, key, ds()), 'sleep', null, { keepNotes: true });
      d.haptic('done');
      const x = u();
      Object.assign(x, { just: 'line', note: '', edit: null });
      x.rc = {
        text: `نومك اتسجّل: ${spanText((g.w - g.s) / 30)}`,
        undo: async () => { await unpaint(pages); await write(key, was); },
      };
      const l = line();
      if (!l || l.done) x.just = '';
      for (const p of pages) { await write(p.key, { hrs: hoursNow(p) }); await sleepSync(p, p.before, p.after); }
      // النوم اللي ساعاته كانت متلوّنة بحاجة تانية: المواعيد بتتكتب بإيدنا، فالورقة ماتسألش تاني
      if (!has(d.dataOf(key).wake)) await write(key, { sleep: hhmm(g.s), wake: hhmm(g.w) });
      return d.render();
    },
    async gap(el) {
      const { gap, line: l } = box();
      const cat = activeTimeCats(state.settings).find((c) => c.id === el.dataset.v);
      if (!gap || !cat) return undefined;
      const pages = painted(slotsBetween(gap.from, gap.to, state.today, ds()), cat.id, null, { keepNotes: true });
      d.haptic('done');
      Object.assign(u(), {
        just: l && !l.done ? 'line' : '', note: 'فاضي دلوقتي؟',
        rc: { text: `${spanText(gap.n)} ${cat.name}، اتسجّلت`, undo: () => unpaint(pages) },
      });
      for (const p of pages) await write(p.key, { hrs: hoursNow(p) });
      return undefined;
    },
    split() {
      const { gap } = box();
      if (!gap) return undefined;
      u().skipGap = gap.from;
      return d.openSlots(slotsBetween(gap.from, gap.to, state.today, ds()));
    },
    pend() {
      const x = u();
      Object.assign(x, { just: '', rc: null, skipSleep: false, skipGap: null });
      return d.render();
    },
    // ---------- القفلة ----------
    when(el) { u().when = el.dataset.v; return d.render(); },
    swap() { u().swap = true; return d.render(); },
    pick(el) {
      const c = closing().choices?.[+el.dataset.v];
      if (c) Object.assign(u(), { tm: c, swap: false });
      return d.render();
    },
    write: () => d.openNamed('nextp'),
    close(el) { const b = closing(); return el ? judged(b.tm, b.tm ? b.when : '') : shut(b.tm, b.tm ? b.when : ''); },
    later: () => judged(line(), 'wake'),
    // ---------- كلمتك على اليوم (worth.js) ----------
    worth(el) {
      const v = el.dataset.v;
      if (!WORTH[v]) return undefined;
      fresh = performance.now() + 300;
      d.haptic('tap');
      const { pre } = u();
      // سطر بكرة اتختار خلاص من «الوقت»: الكلمة هي اللي بتقفل
      if (pre && state.cur === state.today) return shut('tm' in pre ? pre.tm : closing().tm, pre.when, v);
      return write(state.cur, { worth: v });
    },
    unworth: () => write(state.cur, { worth: '' }),
  };
  /** القفلة بتسأل «كان يستحق؟» مرة واحدة. من التنبيه بتقفل على طول، والسؤال بيستنى في الكارت. واليوم «الضيق» مابيتحكمش عليه. */
  function judged(tm, when) {
    const day = d.dataOf(state.today);
    if (WORTH[day.worth] || day.rescue) return shut(tm, when);
    u().pre = { tm, when };
    return d.toJudge();
  }
  const hhmm = (m) => { const t = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

  /** بيقفل اليوم بدوسة: سطر بكرة، وهتبدأه إمتى، والقفلة. */
  function shut(tm, when, worth = '') {
    const key = state.today;
    const day = d.dataOf(key);
    const keys = ['nextp', 'npGid', 'npSid', 'npWhen', 'npAmt', 'npAt', 'npWhere', 'closed', 'run', 'worth'];
    const before = Object.fromEntries(keys.map((k) => [k, day[k] ?? '']));
    const wrote = String(day.nextp || '').trim();
    const same = tm && (!wrote || wrote === tm.t); // «قد إيه وفين» من غير سطر مكتوب: تبع اللي اخترته
    const patch = {
      ...(tm ? { nextp: tm.t, npGid: tm.g, npSid: tm.s, npWhen: when } : {}),
      ...(tm && !same ? { npAmt: '', npAt: '', npWhere: '' } : {}),
      closed: '1',
      ...(worth ? { worth } : {}),
      ...(runOpen(day) ? { run: { ...day.run, end: Date.now() } } : {}),
    };
    Object.assign(u(), { just: '', rc: null, tm: null, swap: false, when: '', pre: null });
    d.haptic('done');
    const was = d.points(key);
    d.closing(() => write(key, before));
    const saved = write(key, patch);
    d.closed?.(d.points(key) - was, was);
    return saved;
  }

  /** «خلصته» و«عملت حتة». minutes: المدة اللي قلتها لو البلوك طويل (صفر = هتلوّنها بنفسك). */
  async function finish(kind, minutes, el) {
    const b = box();
    const { run } = b;
    if (!run && (!b.line || b.line.done)) return undefined; // دوسة تانية على نفس الزرار
    const now = Date.now();
    const x = u();
    if (run && minutes == null && runLong(run, now)) { x.long = kind; return d.render(); }
    const key = run ? run.on : state.today;
    const day = d.dataOf(key);
    const t = run ? { t: run.t, g: run.g || '', s: run.s || '', k: run.k || '' } : b.line;
    const ln = { t: t.t, g: t.g, s: t.s, ...(t.k ? { k: t.k } : {}), ...(kind === 'part' ? { part: 1 } : {}) };
    const g = goal(t.g);
    const task = kind === 'done' && t.k ? state.tasks.find((q) => String(q.id) === t.k && !q.done) : null;
    const closed = g ? closeInProject(g, t.s, key, { step: kind === 'done' }) : null;
    const before = { npDone: day.npDone || '', ln: day.ln || '', run: day.run || '' };
    const pages = run && minutes !== 0
      ? painted(runSlots(run, now, state.today, { minutes, dayStart: ds() }), b.cat, g ? String(g.t || '').trim() : t.t)
      : [];
    const was = d.points(key);
    const undo = async () => {
      if (closed) patchItem('goals', t.g, reopenInProject(goal(t.g), t.s, key, closed.had));
      if (task) patchItem('tasks', task.id, { done: false, dAt: undefined, dDay: undefined });
      await unpaint(pages, { [key]: before });
      d.render();
    };
    const today = key === state.today;
    // حتة من مشروع تاني بعد ما سطر اليوم خلص: السطر اللي خلص بيفضل هو سطر اليوم
    const keep = kind === 'part' && has(day.npDone);
    Object.assign(x, {
      just: !today ? '' : kind === 'done' ? 'done' : keep ? '' : 'line', long: '', note: '',
      rc: { text: kind === 'done' ? `خلّصت ${t.t}` : `عملت حتة${g ? '، والحد الأدنى اتحسب' : ''}`, undo },
    });
    if (kind === 'part' && !keep) x.note = 'مكانك محفوظ';
    d.done({ el, kind, was, key, t }, () => {
      if (closed && Object.keys(closed.patch).length) patchItem('goals', t.g, closed.patch);
      if (task) patchItem('tasks', task.id, { done: true, dAt: now, dDay: key });
      const fields = { ...(keep ? {} : { ln }), ...(kind === 'done' ? { npDone: '1' } : {}), ...(run ? { run: { ...day.run, end: now } } : {}) };
      const page = pages.find((p) => p.key === key);
      write(key, { ...fields, ...(page ? { hrs: hoursNow(page) } : {}) });
      for (const p of pages) if (p.key !== key) write(p.key, { hrs: hoursNow(p) });
    });
    return undefined;
  }

  let fresh = 0;
  function settle() { if (d.ui.ln) Object.assign(d.ui.ln, { just: '', rc: null, note: '', long: '', edit: null, pre: null }); }

  return {
    line, box, closing,
    /** كتبت سطر بكرة بإيدك (أو من تقرير): اللي كنت اخترته قبله مابيغلبوش. */
    typed() {
      const x = u();
      Object.assign(x, { tm: null, swap: false });
      if (x.pre) x.pre = { when: x.pre.when }; // السطر بيتقرا وقت القفلة
    },
    async act(el) {
      if (busy) return;
      busy = true;
      const was = box().state;
      try {
        const saved = DO[el.dataset.do]?.(el);
        if (box().state !== was) fresh = performance.now() + 300;
        await saved;
      } finally { busy = false; }
    },
    /** الصندوق لسه متبدّل حالاً: الدوسة التانية من دوسة مزدوجة بتيجي على زرار جديد إنت ماقصدتوش. */
    justSwapped: () => performance.now() < fresh,
    /** زرار من التنبيه: بيشتغل لو لسه بيتكلم عن نفس الحاجة، وإلا الصندوق بيفتح وإنت بتختار. */
    async fromNotif({ act, today, at, t }) {
      if (busy || today !== state.today) return;
      const b = box();
      if (act === 'close' ? has(d.dataOf(today).closed) || closing().tm?.t !== t : b.run?.at !== at) return;
      busy = true;
      try { await DO[act]?.(null); } finally { busy = false; }
    },
    /** الخطوة اتعلّمت أو رجعت من «الخطة»: السطر بيمشي معاها، عشان الاتنين يفضلوا حاجة واحدة. */
    stepChanged(gid, sid, done) {
      const key = state.today;
      const day = d.dataOf(key);
      if (!done) {
        if (has(day.npDone) && day.ln?.s && String(day.ln.s) === String(sid)) write(key, { npDone: '', ln: '' });
        return;
      }
      const l = line();
      if (has(day.npDone) || l?.s !== String(sid) || l.g !== String(gid)) return;
      write(key, { npDone: '1', ln: { t: l.t, g: l.g, s: l.s }, ...(runOpen(day) ? { run: { ...day.run, end: Date.now() } } : {}) });
    },
    /** سبت التاب: الإيصال بيتقفل، والفتحة اللي بعدها سطر واحد. */
    settle,
    /** الورقة اتقفلت أو اتفتحت: أطول غيبة هي تقدير النوم. */
    hidden() { save(AWAY_FROM, Date.now()); },
    shown() {
      const from = read(AWAY_FROM);
      const now = Date.now();
      if (!(from > 0)) return;
      if (now - from > SETTLE) settle();
      if (now - from < 3 * 36e5) return;
      const x = longerAway(read(AWAY), from, now, state.today, ds());
      if (x) save(AWAY, { from: x.from, to: x.to });
      save(AWAY_FROM, now);
    },
  };
}
