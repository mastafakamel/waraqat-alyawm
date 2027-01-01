// main.js — تشغيل ورقة اليوم. كل الدوسات والكتابة بتتسمع هنا من مكان واحد (event delegation).

import {
  state, subscribe, loadDay, setK, setMany, setManyOn, saveCategoryHours, flush, loadLists, refreshToday, addIdea, addTask, getDayData,
  patchItem, removeItem, restoreItem, allDays, setMetric, addItem, patchSettings, hooks,
} from './store.js';
import { exportFile, importFile } from './backup.js';
import { journal, loadJournal, chooseJournalStorage, journalWriter, deleteJournalWithUndo } from './journal-store.js';
import { journalEditor, journalChoice, journalArchiveSheet, journalRows, storageLabel } from './views/journal.js';
import { analysisPanel, memoryEditSheet, memoryNotes, previewLine, journalOmissionLine, safetyCard } from './views/journal-ai.js';
import { buildJournalDigest, journalPlanProject, riskCheck, approvedSummaries, journalId } from './journal.js';
import { rangePresets, validRange, firstLogged, countLogged, evidenceIds, estTokens } from './insight.js';
import { LIMITS, digestBudget, buildRangeDigest, carryEdits, newReportData, runRangeReport, reportStage, lastReportOf } from './report.js';
import { rangePickSheet, rangeCountLine, rangeReviewSheet, rangeSizeLine, reportSheet, reportsListSheet } from './views/report.js';
import { changeMemory, memoryItems, saveAnalysis, saveProfile, updateAnalysis, updateJournalConfig, saveReport, updateReport, deleteReport, restoreReport } from './journal-store.js';
import { PROFILE_SECTIONS, TONE_SUGGESTION, computedProfileLines, profileFilled, profileText } from './profile.js';
import { profileSheet, profileCount } from './views/profile.js';
import { dayMovedOn, decisionStatus, followUpLine, has, journalWeek, periodDay, dayKeyAt, daySlots, prayerSummary } from './logic.js';
import {
  QUOTA, configured, info as syncInfo, initSync, schedule, syncNow, signIn, signUp, resolveConflict, callFunction,
} from './sync.js';
import { askPersist, getDoc, changeDocs } from './db.js';
import {
  addDays, cycleTri, cycleHabit, habitsUnlogged, HABIT_NO, habitAsksDetail, habitHasDetail, mergeCatHrs, applySpan, undoHours, keepNextPart, catParts, partsToWorkRows, recentPartNames, partKey, fmtDays, rateTap, rateSet, readNumber, readDuration, toEn, parseExpense, guessExpCat, fmtNum, validSvMoves, readMoney, missingStars,
  lineTarget, mergeLine, uid, newPeriod, periodOf, periodLabel, AREAS, INC_CATS, STAR_DUE,
  weekKeys, satWeekKeys, baselineFor, timeBaseline, dayBaselines, timeCatUsage, starSplit,
  sleepFromTime, sleepSlotsKey, fmtHour, fmtHours, hourHalves, hourPartAt, fmtHalfHour, halfSpan, togglePrayer, setPrayerScore, activeHabits, activeHabitGroups, activeTimeCats, allTimeCatMap,
  activeLifeAreas, lifeRoles, lifeSummary, isBacklogGoal, periodReviewState,
  TODAY_TASK_LIMIT, projectToFreeze, itemKind, itemStatus, shortDate, hasGoalTarget, canAddTodayTask, systemState,
  HABIT_NUMS, goalRange, goalsSummary, evalPeriodGoal,
  minTarget, putBack, splitTaskTitle, lateTasks, reportNext, periodsFor, periodIndex,
  currentExpenseIndex, periodOverlap, canTransfer, rcState, debtPaid, debtLeft, addDebtPay, addSvMove, svSaved, svPlan, acDefault, acNew, acReconcile, acDay, canDeleteAccount, fmtMoney,
} from './logic.js';
import { debtNewSheet, debtSheet, debtInfo, dirSeg } from './views/debts.js';
import { rcSheet, rcFormHtml } from './views/recurring.js';
import { svNewSheet, svSheet, svInfo } from './views/savings.js';
import { acNewSheet, acSheet, acInfo, acCtx, trSheet, trPick } from './views/accounts.js';
import { monthSheet, updateMonth, shiftMonth } from './views/month.js';
import { weekLine } from './compare.js';
import { $, $$, esc, ic, P, openSheet, requestClose, isSheetOpen, sheetEl, syncFields, toast, toastErr, setHtml } from './ui.js';
import { renderHeader, updateStatus, renderToday, renderTabs, ROOM_OF, dayRoom } from './views/today.js';
import { gameState, dayTotal } from './game.js';
import { createLine } from './linedo.js';
import { isNight, minsOn, safeUrl, closeInProject, reopenInProject } from './line.js';
import { dayLeft, daysLeft, judgeDay, lastWorth, lifeStep, pastLine } from './worth.js';
import { dayBar, lifeInfo, lifeSheet } from './views/worth.js';
import { corner, dayClosed, dayEnds, dayOpens, earned, flush as endFx, habitMarked, held, lineDone, lineStarted, prayed, spot } from './fx.js';
import { isRihla, setLook } from './look.js';
import { pointsSheet } from './views/game.js';
import { worldSheet, worldState, worldCard } from './views/world.js';
import { renderTime, hourSheet, updateHourSheet } from './views/time.js';
import {
  renderPlan, planHeader, filterSheet, updateFilterSheet, projectSwapSheet, taskLimitSheet, nextProjectSheet,
  goalDetailSheet, updateGoalDetail, goalArchiveSheet, lifeAreaFormSheet, goalReviewSheet,
} from './views/goals.js';
import {
  sheetFor, guideStep, updateOutputs, expEditSheet, taskEditSheet, ideaEditSheet, lateSheet, expCatsHtml,
} from './views/sheets.js';
import { ideasShell, updateIdeas, ideasHeader } from './views/ideas.js';
import { moneyShell, updateMoney } from './views/money.js';
import { SUGGEST, metricSheet, metricForm, updateMetricForm } from './views/metrics.js';
import {
  settingsSheet, updateSettings, updateCfgWarn, periodFormSheet, updatePeriodForm, periodDetailSheet, updatePeriodDetail,
  habitFormSheet, timeCatFormSheet, pastPeriodsSheet,
} from './views/settings.js';
import { requestReport, requestJournal, buildDigest, aiError, AI_FIELD } from './ai.js';
import { initBidi } from './bidi.js';
import { aiSheet, aiPreviewSheet, filterReportLines, updateAiSheet } from './views/ai.js';
import { renderDirection, directionHeader, syncDirection } from './views/direction.js';
import { patchReview, cycleRule, patchRuleTick, weekStart } from './week.js';
import {
  newMoment, setMomentRes, removeMoment, dayMoments, playsFor, playsPatch, kindLabel, resLabel,
} from './state.js';
import { rangeKeys, rulesNow, projectsPace, experimentOf, experimentLine, shortName } from './direction.js';
import { plansOf } from './summary.js';
import { decideSheet, needHtml } from './views/plan.js';
import { lifeIntroSheet, dreamSheet } from './views/life.js';
import { wordsSheet, playSheet, playHtml } from './views/journey.js';
import { cardsOf, parseCards, startRound } from './journey.js';
import {
  haptic, clearOldBadge, syncPinnedTasks, getPushState, toggleTasksPin, enablePush, disablePush,
  sendLocalTest, sendRemoteTest, signOutWithNotifications, resumeLocalNotifications,
} from './notify.js';

// حالة الواجهة بس (مش بتتحفظ)
const ui = {
  cat: 'أكل', catManual: false, guide: null,

  inccat: INC_CATS[0], mmode: 'exp', mcatAll: false, mcatOrder: [],
  mview: 'day', dbt: null, // فلوس: [النهارده | الصورة كلها]، والدين المفتوح في الشاشة ({ id } أو { id: null, dir } للجديد)
  rc: null, // فورم «الثابت كل شهر» المفتوح
  sv: null, // id هدف التحويش المفتوح
  ac: null, tr: null, mac: null, // فلوسي فين: الحساب المفتوح، وفورم التحويل { f, t }، والحساب المختار في فورم المصروف/الدخل (null = الأساسي)
  tpri: false, twhen: 'today', tdate: '', tcat: '', tgoal: '', tfilt: 'all',
  icat: 'تاني', ifilt: 'all', drafts: {},
  planView: 'now', ftype: 'all', farea: 'all',
  flt: null, tswap: null, gdet: null, laf: null, rev: null,
  mf: null, mfFrom: null,
  accOpen: new Set(['targets']),
  enPick: null, // الفترة اللي بتقيّم طاقتها في كارت «طاقتك على مدار اليوم»
  pf: null, pdet: null,
  hbf: null, hbfFrom: null, tcf: null,
  ee: null, te: null, ie: null,
  sf: { email: '' },
  push: null,
  prayPick: null,
  // غرفة «اليوم» اللي اخترتها { v, def }: بتفضل لحد ما الغرفة الطبيعية تتغيّر (dayRoom في today.js)
  room: null,
  closeOpen: false,
  mOpen: false, // «مقاييسي» وهي فاضية كلها بتتقفل لحد ما تفتحها
  late: null, // ترتيب المتأخرين: { ids, i } مهمة واحدة في المرة
  month: null, weekly: false,
  tbrush: 'work', topen: null, hf: null,
  // «اتجاهي»: المدة ('7' أو '14' أو 'p' من أول الفترة)، وتعديل التجربة مفتوح ولا لأ، والقوايم المفتوحة (fin الخطوات، mom أهم حاجة)
  dirRange: '7', dirEdit: false, dirLists: {}, hOpen: Object.create(null),
  // «حالتي»: اللحظة اللي بتتكتب { k, why, other, doing, stepOn, step, at, p }، والشاشة مفتوحة ({ all, plays })، وأيامها
  mo: null, st: null, stDays: null,
};

// كاش لكل الأيام عشان حساب الأهداف والمشروع الشغّال يشتغل فوراً
let daysCache = [];
let daysLoaded = false;
async function refreshDaysCache() {
  try { daysCache = await allDays({ checked: true }); }
  catch { return toastErr('ماقدرتش أقرأ سجل الأيام. جرّب تاني.'); }
  daysLoaded = true;
  render();
  if (ui.st) openState({ keep: true }); // «اللي باين» كانت مستنية الأيام
}

// ترتيب مجالات الوقت بالأكتر استخدام. آخر عدّ بيتحفظ على الجهاز، عشان أول ما التطبيق يفتح
// (قبل ما الأيام تتحمّل) المجالات ماتتنقلش من مكانها قدامك.
const TCAT_USE_KEY = 'waraqa.tcatUse';
let tcatUseSaved = null;
try { tcatUseSaved = JSON.parse(localStorage.getItem(TCAT_USE_KEY) || 'null'); } catch { tcatUseSaved = null; }
function tcatUse() {
  if (!daysLoaded) return tcatUseSaved || {};
  const use = timeCatUsage(daysCache, state.today);
  const str = JSON.stringify(use);
  if (str !== JSON.stringify(tcatUseSaved)) {
    tcatUseSaved = use;
    try { localStorage.setItem(TCAT_USE_KEY, str); } catch { /* التخزين مقفول: الترتيب بيتحسب تاني المرة الجاية */ }
  }
  return use;
}
/** بيانات يوم من الكاش (أو اليوم المفتوح نفسه). */
function dayDataNow(key) {
  if (key === state.cur) return state.day;
  return daysCache.find((x) => x.key === key)?.data || {};
}
/** الكاش بيتحدّث على طول عشان الصفحة تبان صح، والحفظ نفسه بعده (setKOn أو setManyOn). */
function cacheDay(key, patch) {
  let d = daysCache.find((x) => x.key === key);
  if (!d) { d = { key, data: {} }; daysCache.push(d); }
  const data = { ...d.data };
  for (const [k, v] of Object.entries(patch)) {
    if (v === '' || v == null) delete data[k];
    else data[k] = v;
  }
  d.data = data;
  render();
}
/** يكتب مفتاح في أي يوم. */
function writeDayKey(key, k, v) {
  if (key === state.cur) return setK(k, v);
  const was = dayDataNow(key)[k];
  cacheDay(key, { [k]: v });
  // القيمة مبنية على الكاش: لو اليوم اتغيّر من تبويب تاني بنتجمع معاه، مش بنكتب فوقه
  return setManyOn(key, { [k]: v }, undefined, { [k]: was });
}
// «كان المفروض» والـ ٣ حاجات: بتتحفظ بعد ٤٠٠ms من آخر حرف، أو أول ما تسيب الخانة
const rvQueue = new Map(); // el → timer
function saveReviewField(el) {
  clearTimeout(rvQueue.get(el));
  rvQueue.delete(el);
  const sat = el.dataset.sat;
  if (!sat) return;
  const patch = { rule: +el.dataset.rvr, value: el.value };
  const focused = document.activeElement === el;
  const start = focused ? el.selectionStart : null;
  const end = focused ? el.selectionEnd : null;
  if (focused) ui.dirEdit = true;
  writeDayKey(sat, 'rvw', patchReview(seedRules(sat), patch));
  if (focused) {
    const fresh = document.querySelector(`[data-rvr="${el.dataset.rvr}"][data-sat="${sat}"]`);
    if (fresh) { fresh.focus({ preventScroll: true }); fresh.setSelectionRange(start, end); }
  }
}
/** rvw بتاع السبت ده، ولو مالوش قواعد والقواعد الشغالة جاية من أسبوع أقدم، بتتنسخ فيه الأول عشان تعديل واحدة مايمسحش الباقي. */
function seedRules(sat) {
  const cur = dayDataNow(sat).rvw;
  if (cur?.next?.some((x) => String(x || '').trim())) return cur;
  const rn = rulesNow(allDaysSync(), state.today);
  return rn.src === sat ? { ...(cur && typeof cur === 'object' ? cur : {}), next: rn.next } : cur;
}
function queueReview(el) {
  // السبت جاي من الخانة نفسها (data-sat): السبت اللي قبل الأسبوع ده
  if (!el.dataset.sat) return;
  clearTimeout(rvQueue.get(el));
  rvQueue.set(el, setTimeout(() => saveReviewField(el), 400));
}
function flushReview() {
  for (const el of [...rvQueue.keys()]) saveReviewField(el);
}

function allDaysSync() {
  const out = daysCache.filter((d) => d.key !== state.cur);
  out.push({ key: state.cur, data: state.day });
  return out;
}
/** النقط والمحطات (game.js): بتتحسب من كل الأيام والمشاريع الشغّالة. chains لو اتحسبت قبل كده. */
function gameFor(chains) {
  const ch = chains || (() => { const sys = sysNow(); return [sys.activeChain, ...(sys.extraActiveProjects || [])].filter(Boolean); })();
  return gameState({
    days: allDaysSync(), goals: state.goals, tasks: state.tasks, settings: state.settings,
    today: state.today, cur: state.cur, active: ch.map((c) => c.project),
  });
}
/** فيه كلام في الخانة بس مش رقم: بتتعلّم حمرا، والرقم اللي كان محفوظ بيفضل (كان بيتمسح). */
function badNumber(el, v) {
  const bad = v === '' && !!el.value.trim();
  el.toggleAttribute('aria-invalid', bad);
  if (bad) el.setAttribute('aria-invalid', 'true');
  return bad;
}

function sysNow() {
  return systemState(state.goals, state.tasks, state.settings, {
    days: allDaysSync(), metrics: state.metrics, today: state.today,
  });
}

// ---------- الأيام اللي حوالين اليوم المفتوح ----------
const win = { cur: null, today: null, days: new Map(), ready: false };
async function loadWindow() {
  const want = new Set([...satWeekKeys(state.cur), ...weekKeys(state.today), ...weekKeys(addDays(state.cur, -1))]);
  want.delete(state.cur);
  const at = `${state.cur}|${state.today}`;
  const docs = await Promise.all([...want].map(async (k) => [k, (await getDoc(`day/${k}`))?.data || null]));
  if (`${state.cur}|${state.today}` !== at) return;
  win.days = new Map(docs.filter(([, d]) => d));
  win.ready = true;
  render();
  openDay();
}
function winCtx() {
  if (win.cur !== state.cur || win.today !== state.today) {
    win.cur = state.cur;
    win.today = state.today;
    win.ready = false;
    loadWindow();
  }
  const days = [...win.days].map(([key, data]) => ({ key, data }));
  const base = {};
  for (const m of ['sleep', 'screen', 'work', 'spend']) base[m] = baselineFor(days, state.cur, m);
  // حكم اليوم: "عادتك" بتتحسب بعد ما الأيام اللي فاتت تتحمّل (vReady)، عشان مانقولش "لسه بدري نقارن" وهي مش صح
  const onDay = state.tab === 'day';
  const tbase = onDay && win.ready ? timeBaseline(days, state.cur, state.settings) : undefined;
  const hb = onDay && win.ready ? dayBaselines(days, state.cur, state.settings) : undefined;
  const onLife = state.tab === 'tasks' && ui.planView === 'areas';
  // «الخطة» و«حياتي» من النهارده دايماً، حتى لو كنت فاتح يوم قديم في «اليوم»
  const curPeriod = periodOf(state.periods, state.tab === 'tasks' ? state.today : state.cur);
  const periodEv = curPeriod
    ? evalPeriodGoal(curPeriod, { days: allDaysSync(), metrics: state.metrics, goals: state.goals, tasks: state.tasks, today: state.today, settings: state.settings })
    : null;
  const review = periodReviewState(state.periods, state.goals, state.today);
  const sys = sysNow();
  const tasksNow = {
    open: sys.todayOpen?.list?.length || 0, done: (sys.todayDone || []).length, proj: sys.activeProject?.t || '',
  };
  // السطر (line.js): حاجة واحدة في الصندوق فوق «الوقت»، ونفسها في القفلة
  const chains = [sys.activeChain, ...(sys.extraActiveProjects || [])].filter(Boolean);
  const box = state.cur === state.today && state.tab === 'time' ? line.box(chains) : null;
  let life = null;
  if (onLife && daysLoaded) {
    life = lifeSummary(state, sys, allDaysSync());
    life.memoryCount = memoryItems().length;
    life.profileFilled = profileFilled(journal.profile?.data);
    // اعرض عناوين اليوميات بس، والنص يفضل جوه المحرّر.
    life.highlights = [...life.highlights, ...journal.entries
      .filter(d => d.data.day <= state.today)
      .map(({ id, data }) => ({ id, day: data.day, title: data.title || 'كتابة في يومياتي' }))]
      .sort((a, b) => b.day.localeCompare(a.day)).slice(0, 12);
    life.journalWeek = satWeekKeys(state.today).reduce((sum, k) => sum + (k <= state.today ? journal.counts.get(k) || 0 : 0), 0);
  }
  const mine = onDay ? line.line(chains) : null;
  return {
    days: state.tab === 'tasks' ? allDaysSync() : null,
    box, line: mine, judge: onDay && daysLoaded && state.cur <= state.today ? judgeNow(mine) : null, life30: onDay && daysLoaded ? lifeNow() : null, close: onDay && state.cur === state.today ? line.closing(chains) : null, life,
    journalCount: journal.counts.get(state.cur) || 0,
    week: Object.fromEntries(satWeekKeys(state.cur).map((k) => [k, daysLoaded ? dayDataNow(k) : win.days.get(k)])),
    cmp: !onDay || state.cur !== state.today ? null : daysLoaded ? weekLine({ today: state.today, read: dayDataNow, settings: state.settings }) : undefined,
    closed: todayClosed(), hours: leftNow().hours, base, tbase, hb, tasksNow, vReady: win.ready,
    tusage: state.tab === 'time' ? tcatUse() : null, hour: new Date().getHours(), minute: new Date().getMinutes(), sys, gsum: sys.gsum, curPeriod, periodEv, review,
    prayPick: ui.prayPick, closeOpen: ui.closeOpen, mOpen: ui.mOpen, hOpen: ui.hOpen, room: ui.room,
    game: onDay && isRihla() ? gameFor(chains) : null,
    now: minsOn(Date.now(), state.today),
    // «قواعدك» بتتعلّم في «اليوم» (2026-12-08)، فقواعد أسبوع اليوم المفتوح بتتحسب هنا بس وإنت على «اليوم»
    rules: state.tab === 'day' && state.cur <= state.today ? rulesNow(allDaysSync(), state.cur) : null,
  };
}
// ---------- «يوم من عمرك» (worth.js) ----------
/** رأي الورقة في اليوم المفتوح، من المسجّل فيه لحد دلوقتي. */
function judgeNow(mine) {
  const isToday = state.cur === state.today;
  return judgeDay({
    day: state.day, settings: state.settings, line: isToday ? mine : pastLine(state.day, dayDataNow(addDays(state.cur, -1))),
    now: isToday ? minsOn(Date.now(), state.cur) : null, early: isToday && !nightNow(),
  });
}
const todayClosed = () => has(dayDataNow(state.today).closed);
/** فاضل قد إيه من النهارده، وخطه في الهيدر والتقويم بيتبعه من غير إعادة رسم. */
const leftNow = () => dayLeft(dayDataNow(state.today), minsOn(Date.now(), state.today), state.settings);
const drainDay = () => document.documentElement.style.setProperty('--day-left', `${leftNow().pct}%`);
const OPENED = 'waraqa-day-opened';
/** أول ما تفتح الورقة في يوم جديد: خط النهارده بينزل من المليان لحد دلوقتي. مرة واحدة في اليوم. */
function openDay() {
  try {
    if (localStorage.getItem(OPENED) === state.today) return;
    localStorage.setItem(OPENED, state.today);
  } catch { return; } // التخزين مقفول: من غير حركة، بدل ما تتعاد كل مرة
  dayOpens();
}
/** «ابدأ سطر النهارده» من التقويم: فيه سطر لسه مابدأش، واليوم لسه مفتوح. */
function canStart() {
  const b = line.box();
  return !!b.line && !b.line.done && ['line', 'heavy', 'maybe', 'sleep', 'gap'].includes(b.state);
}
/** اللي فاضل بعد ما النهارده يتقفل، وكلمتك على آخر ٣٠ يوم. */
function lifeNow() {
  return { on: state.settings.lifeOn, to: state.settings.lifeTo, left: daysLeft(state.settings, state.today, true), days: lastWorth(dayDataNow, state.today) };
}
/** ساعات النهارده كشريط: بيتلم في خانة وقت القفلة. */
const todayBar = () => dayBar(judgeDay({ day: dayDataNow(state.today), settings: state.settings, now: minsOn(Date.now(), state.today) }).strip.list, allTimeCatMap(state.settings), 'om-fly');
/** الرقم والمربعات بيتغيّروا في مكانهم (صفحة العمر والإعدادات)، من غير ما خانة التاريخ تتقفل في وشك. */
function drawLife() {
  const box = sheetEl()?.querySelector('[data-out="lifeinfo"]');
  if (box) setHtml(box, lifeInfo(state.settings, state.today, todayClosed()));
}
// ---------- «السطر» (linedo.js) ----------
const chainsNow = () => { const sys = sysNow(); return [sys.activeChain, ...(sys.extraActiveProjects || [])].filter(Boolean); };
/** نقط يوم واحد. «حجري» من غير نقط، فدايماً صفر ومفيش رقم بيطلع. */
const pointsOn = (key) => (isRihla() ? dayTotal(key, {
  days: allDaysSync(), goals: state.goals, tasks: state.tasks, settings: state.settings, active: chainsNow().map((c) => c.project),
}) : 0);
/** بيعمل التغيير، ولو النقط زادت بيطلّع الرقم فوق المربع اللي اتداس. */
function earn(el, change) {
  const p = el && spot(el);
  const was = pointsOn(state.today);
  change();
  if (p) earned({ x: p.x, y: p.y - 26 }, pointsOn(state.today) - was);
}
const line = createLine({
  ui, dataOf: dayDataNow, days: allDaysSync, loaded: () => daysLoaded, chains: chainsNow, cache: cacheDay, usage: tcatUse,
  syncSleep: syncSleepFromTime, render, haptic, toastErr, openNamed,
  points: pointsOn, started: lineStarted,
  closed(n, was) {
    dayClosed(n, was, todayBar());
    dayEnds(leftNow().pct, daysLeft(state.settings, state.today, false));
  },
  done({ el, kind, was, key }, apply) {
    haptic('done');
    if (kind !== 'done') return apply();
    return lineDone(el, () => { apply(); return pointsOn(key) - was; }, render);
  },
  // «قسّمها»: أول نص ساعة فاضي في الفجوة ييجي قدامك، وفترته مفتوحة
  openSlots(slots) {
    const pers = periodsFor(state.settings.dayStart);
    const open = Object.fromEntries(slots.map((x) => [pers[periodIndex(x.h, state.settings.dayStart)][0], true]));
    ui.topen = { [state.cur]: { ...(ui.topen?.[state.cur] || {}), ...open } };
    render();
    $(`.hr-slot[data-h="${slots[0].h}"][data-half="${slots[0].half}"]`)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' });
  },
  toTime() {
    if (state.tab === 'time' && state.cur === state.today) return undefined;
    state.tab = 'time';
    window.scrollTo(0, 0);
    if (state.cur !== state.today) return goTo(state.today);
    return render();
  },
  toJudge() {
    state.tab = 'day';
    ui.room = { v: 'close', def: nightNow() ? 'close' : 'habits' };
    render();
    const card = $('#eod-sec'); // اليوم والاختيارات التلاتة قدامك من غير سحب
    window.scrollTo(0, card ? card.getBoundingClientRect().top + scrollY - 12 : 0);
  },
  closing(undo) {
    state.tab = 'day';
    ui.room = { v: 'close', def: 'habits' };
    window.scrollTo(0, 0);
    toast('اتحفظ', 'رجّع', undo); // الكارت نفسه بيقول «اليوم اتقفل»
  },
});
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sx = () => ({ configured: configured(), quota: QUOTA, ...syncInfo, todayClosed: todayClosed() });
const DRAFTS = ['taskin', 'ideain', 'iq', 'mamt', 'mdesc', 'iamt', 'idesc', 'linein'];

const theme = new URLSearchParams(location.search).get('theme');
if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;

// ---------- الرسم ----------
const TABS = {
  ideas: { shell: ideasShell, update: (v) => updateIdeas(v, state, ui) },
  money: { shell: moneyShell, update: (v) => updateMoney(v, state, ui, () => allDays({ checked: true })) },
};
let shown = null;

// الصفوف اللي بتتسحب لجنب بتفضل مكانها بعد إعادة الرسم (من غيرها بترجع لأولها مع كل لمسة)
const keepScroll = (view) => $$('[data-keep-scroll]', view).map((el) => [el.dataset.keepScroll, el.scrollLeft]);
function restoreScroll(view, keep) {
  for (const [k, x] of keep) {
    const el = view.querySelector(`[data-keep-scroll="${k}"]`);
    if (el && el.scrollLeft !== x) el.scrollLeft = x;
  }
}

function render() {
  if (held()) return; // حركة الإنجاز شغّالة: الرسمة بتيجي معاها في الآخر (ثانية بالكتير)
  state.rangeCount = journal.reports.length; // سطر «تقاريري» في قسم الذكاء الاصطناعي
  const warning = $('#save-warning');
  warning.hidden = !['conflict', 'failed', 'memory'].includes(state.status);
  warning.querySelector('[data-act="retry-save"]').hidden = state.status !== 'failed';
  if (!warning.hidden) warning.querySelector('span').textContent = state.status === 'conflict'
    ? 'نفس البيانات اتعدّلت في مكان تاني. تعديلاتك لسه هنا. صدّر نسخة إنقاذ قبل إعادة التحميل.'
    : state.status === 'memory' ? 'تخزين الجهاز مش متاح. أي تعديل هنا مؤقت. صدّر نسخة إنقاذ قبل ما تقفل التطبيق.'
    : 'الحفظ ماكملش. ماتقفلش التطبيق. فضّي مساحة وجرب تاني أو صدّر نسخة إنقاذ.';
  const ctx = winCtx();
  drainDay();
  const onDir = state.tab === 'dir';
  // «آخر ٧ أيام» مكتوبة على الزرار المختار، فالهيدر بيقول المدة بس لـ «من أول الفترة» (فيها عدد الأيام)
  const top = onDir ? directionHeader(state, ui.dirRange === 'p' ? rangeKeys(state.today, 'p', state.periods).label : '')
    : state.tab === 'tasks' ? planHeader(state) : state.tab === 'ideas' ? ideasHeader(state) : renderHeader(state, ctx);
  setHtml($('#top'), top);
  updateStatus($('#top'), state);
  const view = $('#view');
  view.dataset.tab = state.tab; // الـ CSS بيشيل صناديق «اليوم» من غير ما يلمس باقي التبويبات
  if (onDir) {
    const days = allDaysSync();
    setHtml(view, renderDirection(state, {
      decisions: fridayDecisions(days), friday: fridayReport(days),
      range: ui.dirRange, today: state.today, days, loaded: daysLoaded, editing: ui.dirEdit, more: ui.dirMore, lists: ui.dirLists, pick: ui.dirPick,
    }));
    syncDirection(view, days, state.today);
    shown = 'dir';
  } else if (state.tab === 'tasks') {
    setHtml(view, renderPlan(state, ui, ctx.sys, ctx.review, ctx));
    shown = 'plan';
  } else if (TABS[state.tab]) {
    const tab = TABS[state.tab];
    if (shown !== state.tab) {
      view.innerHTML = tab.shell(state, ui);
      view._html = null;
      shown = state.tab;
    }
    tab.update(view);
  } else if (state.tab === 'time') {
    const entering = shown !== 'time';
    if (entering) ui.tfold = null; // حد طيّة «اللي اتسجل» بيتحسب من جديد كل ما تدخل الصفحة
    const keep = keepScroll(view);
    setHtml(view, renderTime(state, ui, ctx));
    restoreScroll(view, keep);
    // أول ما تفتح التاب: المجال المختار يبان في الصف حتى لو كان في آخره
    if (entering) view.querySelector('.tbrush .bchip[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    shown = 'time';
  } else {
    const keep = keepScroll(view);
    setHtml(view, renderToday(state, ctx));
    restoreScroll(view, keep);
    const li = view.querySelector('[data-role="linein"]');
    if (li && li !== document.activeElement && ui.drafts.linein) li.value = ui.drafts.linein;
    shown = 'day';
  }
  syncFields(view, state.day);
  setHtml($('#tabs'), renderTabs(state));
  const sh = sheetEl();
  if (sh) {
    syncFields(sh, state.day);
    updateOutputs(sh, state, ui);
    updateSettings(sh, state, ui, sx());
    if (ui.mf) updateMetricForm(sh, ui.mf, state);
    if (ui.pf) updatePeriodForm(sh, ui.pf, state);
    if (ui.pdet) {
      const p = state.periods.find((x) => String(x.id) === String(ui.pdet));
      if (p) {
        const pev = evalPeriodGoal(p, { days: allDaysSync(), metrics: state.metrics, goals: state.goals, tasks: state.tasks, today: state.today, settings: state.settings });
        updatePeriodDetail(sh, p, pev, state);
      }
    }
    updateAiSheet(sh, state);
    if (ui.month) drawMonth();
    if (ui.hf) updateHourSheet(sh, ui.hf, state, hourNames(ui.hf.c));
    if (ui.wordsId) updateWords();
    if (ui.gdet) {
      const g = state.goals.find((x) => String(x.id) === String(ui.gdet));
      if (g) updateGoalDetail(sh, g, ctx.sys, state);
    }
    if (ui.flt) updateFilterSheet(sh, ui.flt, ctx.sys, state);
    if (ui.dbt?.id) {
      const d = findDebt(ui.dbt.id);
      if (d) setHtml(sh.querySelector('[data-out="dbtinfo"]'), debtInfo(d));
    } else if (ui.dbt) setHtml(sh.querySelector('[data-out="dbtdir"]'), dirSeg(ui.dbt.dir));
    if (ui.ac) refreshAcInfo();
    if (ui.tr) setHtml(sh.querySelector('[data-out="trpick"]'), trPick(state, ui.tr));
    if (ui.sv) {
      const g = findSv(ui.sv);
      if (g) setHtml(sh.querySelector('[data-out="svinfo"]'), svInfo(g, state.today));
    }
  }
  scheduleNotifSync();
}
let notifTimer = null;
function scheduleNotifSync() {
  clearTimeout(notifTimer);
  notifTimer = setTimeout(() => syncPinnedTasks(state.tasks, state.today, state.settings), 250);
}
async function refreshPushUi() {
  ui.push = await getPushState();
  const sh = sheetEl();
  if (sh?.querySelector('[data-out="sroot"]')) updateSettings(sh, state, ui, sx());
}
/** زرار اتداس في تنبيه السطر (sw.js كتبه): بيتاخد مرة واحدة، وبعد دقيقتين بيبقى قديم. */
async function takeLineAct() {
  let got = null;
  await changeDocs(['local/lineAct'], (docs) => {
    got = docs.get('local/lineAct')?.data || null;
    return got ? [{ id: 'local/lineAct', data: null, updatedAt: Date.now(), dirty: 0 }] : [];
  }).catch(() => {});
  return got && Date.now() - got.ts < 120000 ? got : null;
}
async function handleOpenTarget(rawUrl) {
  let open = '';
  try {
    const u = new URL(rawUrl, location.href);
    open = u.searchParams.get('open') || '';
  } catch { open = String(rawUrl || ''); }
  if (!open) return;
  refreshToday();
  if ((open === 'quick' || open === 'day') && !await goTo(state.today)) return;
  if (isSheetOpen()) requestClose();
  if (open === 'tasks' || open === 'newtask') {
    state.tab = 'tasks';
    ui.planView = 'now';
    render();
    window.scrollTo(0, 0);
    if (open === 'newtask') setTimeout(() => openFilterSheet({ kind: 'task', st: 'active' }), 60);
  } else if (open === 'quick') {
    // اختصار "تسجيل سريع" من أيقونة التطبيق: صندوق السطر فوق «الوقت»
    state.tab = 'time';
    render();
    window.scrollTo(0, 0);
    const act = await takeLineAct();
    if (act) await line.fromNotif(act);
  } else if (open === 'day') {
    // الإشعار (زي تذكير القفلة) بيفتح الغرفة الطبيعية: «آخر اليوم» بالليل
    state.tab = 'day';
    ui.room = null;
    render();
    window.scrollTo(0, 0);
  }
}
subscribe(render);
const updateView = () => {
  if (state.tab === 'tasks' || state.tab === 'dir') render();
  else TABS[state.tab]?.update($('#view'));
};

function withHistory() {
  ui.hist = [...win.days].map(([key, data]) => ({ key, data }));
}

function afterOpen() {
  const sh = sheetEl();
  syncFields(sh, state.day);
  updateOutputs(sh, state);
  const f = sh?.querySelector('[data-focus]');
  if (f && !f.value) f.focus({ preventScroll: true });
}

function openNamed(id, { keepRows = false } = {}) {
  if (id === 'journal') return openJournal({ day: state.cur });
  if (id === 'energy') return openState();
  if (!keepRows) ui.workRows = 1;
  withHistory();
  const sh = sheetFor(id, state, ui);
  if (!sh) return;
  openSheet(sh);
  afterOpen();
}

// 2026-12-15: الكتابة ليها حفظها الخاص عشان ماتدخلش في مسودات الفورمات ولا في بيانات اليوم
let writing = null;
let journalTarget = null;

async function refreshJournal() {
  try {
    await loadJournal();
    const list = sheetEl()?.querySelector('[data-jarchive]');
    if (list) setHtml(list, journalRows(journal.entries));
    if (writing?.doc && !writing.busy && sheetEl()?.querySelector('[data-jstatus]')) {
      const current = journal.entries.find(d => d.id === writing.doc.id);
      if (!current) {
        writing = null;
        showJournalArchive();
        toast('الكتابة اتمسحت على جهاز تاني');
      } else if (current.updatedAt > writing.doc.updatedAt) {
        showWriting(journalWriter(current, current.data.day, '', writingStatus));
        toast('الكتابة اتحدّثت من جهاز تاني');
      } else if (!writing.ai?.busy && !writing.acting) {
        if (writing.ai?.context) writing.ai = {};
        drawJournalAI(writing);
      }
    }
    render();
    return true;
  } catch {
    toastErr('مش قادر أفتح الكتابات دلوقتي');
    return false;
  }
}

function sizeWriting(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}

function writingStatus(w) {
  const sh = sheetEl();
  const status = sh?.querySelector('[data-jstatus]');
  if (writing !== w || !status) return;
  sh.querySelector('[data-jmode]').textContent = storageLabel(w.storage);
  status.textContent = w.status;
  status.classList.toggle('ask', w.failed);
  const retry = sh.querySelector('[data-act="jretry"]');
  retry.hidden = !w.failed;
  retry.textContent = w.conflict ? `احفظ نسخة جديدة ${storageLabel(journal.config.storage)}` : 'جرّب تاني';
  sh.querySelector('[data-act="jdelete"]').hidden = !w.doc || w.conflict;
  drawJournalAI(w);
}

function showWriting(w) {
  writing = w;
  openSheet({ ...journalEditor(w), onClose: async () => {
    const saved = await w.flush();
    if (writing !== w || sheetEl()?.querySelector('[data-jstatus]')) return;
    if (saved) writing = null;
    else toast('الكتابة ماتحفظتش، ارجع لكلامك', 'افتح', () => {
      if (writing === w) showWriting(w);
    }, { err: true });
    render();
  } });
  const sh = sheetEl();
  sh.classList.add('j-full');
  const el = sh.querySelector('[data-role="jtext"]');
  el.value = w.fields.text;
  sizeWriting(el);
  writingStatus(w);
  if (!w.doc) el.focus({ preventScroll: true });
}

function showJournalArchive() {
  openSheet(journalArchiveSheet(journal));
  sheetEl().classList.add('j-full');
}

async function openJournal(target = {}) {
  const sh = sheetEl();
  if (writing) {
    const w = writing;
    const ok = await w.flush();
    if (sh !== sheetEl() || writing !== w) return;
    if (!ok) return showWriting(w);
    writing = null;
    render();
  }
  if (!journal.ready && !(await refreshJournal())) return;
  if (sh !== sheetEl()) return;
  if (target.archive) return showJournalArchive();
  if (target.settings || !journal.config.storage) {
    journalTarget = target.settings ? { archive: true } : target;
    return openSheet(journalChoice(journal.config.storage));
  }
  if (target.profile) return showProfile(target);
  const doc = target.id ? journal.entries.find(d => d.id === target.id) : null;
  if (target.id && !doc) return toastErr('الكتابة دي مش موجودة');
  showWriting(journalWriter(doc, target.day || state.today, target.sourceMoment, writingStatus));
}

async function setJournalStorage(mode) {
  const sh = sheetEl();
  for (const b of sh.querySelectorAll('[data-act="jchoose"]')) b.disabled = true;
  try {
    await chooseJournalStorage(mode);
    if (sheetEl() === sh) return openJournal(journalTarget);
  } catch {
    for (const b of sh.querySelectorAll('[data-act="jchoose"]')) b.disabled = false;
    toastErr('الاختيار ماتحفظش. اتأكد إن التخزين متاح وجرّب تاني.');
  }
}

// 2026-12-15: متابعة القرار من مكانه بس، واللي اتحفظ فكرة ملوش متابعة
function decisions() {
  return journal.analyses.filter(a => a.data.acceptedAction && a.data.acceptedAction.kind !== 'idea' && a.data.result?.step)
    .sort((a, b) => b.data.acceptedAction.acceptedAt - a.data.acceptedAction.acceptedAt);
}

function fridayDecisions(days) {
  if (new Date(state.today + 'T12:00:00').getDay() !== 5) return [];
  const from = addDays(state.today, -13);
  return decisions().filter(a => {
    const action = a.data.acceptedAction;
    const key = dayKeyAt(action.acceptedAt, state.settings.dayStart);
    return key >= from && key <= state.today && ['open', 'unknown'].includes(decisionStatus(action, { ...state, days }));
  });
}

/** مراجعة الجمعة: آخر تقرير فترة، والحاجات اللي اخترتها منه وحالة كل واحدة (قفل الدايرة). */
function fridayReport(days) {
  if (new Date(state.today + 'T12:00:00').getDay() !== 5) return null;
  const doc = journal.reports.find(r => r.data.parts?.a?.result && r.data.parts.a.result.safety !== 'risk');
  const last = doc && lastReportOf(doc);
  if (!last) return { last: null };
  const picks = last.actions.filter(x => x.action && x.action.kind !== 'idea')
    .map(x => ({ text: x.text, st: decisionStatus(x.action, { ...state, days }) || 'unknown' }));
  return { last: { id: doc.id, from: last.from, to: last.to, picks } };
}

async function followDecision(action) {
  if (!action) return;
  if (action.kind === 'tomorrow') {
    state.tab = 'day';
    await goTo(action.dayKey);
  } else if (action.kind === 'experiment') {
    state.tab = 'dir';
    render();
    return $('#dir-rules')?.scrollIntoView({ block: 'start' });
  } else {
    state.tab = 'tasks';
    ui.planView = action.kind === 'task' && !state.tasks.find(t => t.id === action.targetId)?.due ? 'frozen' : 'now';
  }
  render();
  window.scrollTo(0, 0);
  if (action.kind === 'step' && findGoal(action.targetId)) openGoalDetail(action.targetId);
}

function journalContext(entry) {
  const { today, settings, periods } = state;
  const days = allDaysSync();
  const activeId = sysNow().activeProject?.id;
  const activeGoal = state.goals.find(g => g.id === activeId);
  const project = journalPlanProject(projectsPace(state.goals, state.tasks, today, periods, { days, settings, metrics: state.metrics })
    .find(p => p.id === activeId), activeGoal);
  const period = periodOf(periods, today);
  const week = journalWeek(days, today, settings);
  const ex = experimentOf(rulesNow(days, today));
  if (ex) week.experiment = { t: ex.t, line: experimentLine(ex) };
  const last = decisions()[0];
  // «ملفي» من غير «اللي فاكره عنك»، لأنها ليها مربعها في المعاينة
  const profile = profileText(journal.profile?.data, [], computedProfileLines({
    settings, goals: state.goals, tasks: state.tasks, periods, metrics: state.metrics, days, today,
  }));
  return {
    entry, profile, memory: memoryItems(), analyses: journal.analyses, chosenExtra: [],
    plan: { project, period: period && { name: period.name, ...periodDay(period, today) } }, week,
    followUp: last ? followUpLine(last, decisionStatus(last.data.acceptedAction, { ...state, days })) : '',
    include: { ...journal.config.contextDefaults },
  };
}

function drawJournalAI(w) {
  const box = sheetEl()?.querySelector('[data-jai]');
  if (!box || writing !== w) return;
  const docs = w.doc ? journal.analyses.filter(d => d.data.entryId === w.doc.id) : [];
  setHtml(box, analysisPanel(w, docs));
}

function prepareJournal(w) {
  const context = journalContext(w.doc.data);
  const digestMeta = {};
  const digest = buildJournalDigest(context, digestMeta);
  w.ai = { context, entry: w.doc, storage: journal.config.storage, digest, digestMeta };
  drawJournalAI(w);
}

let savingDefaults = Promise.resolve();
function journalToggle(el) {
  const ai = writing?.ai;
  if (!ai?.context) return;
  const box = el.closest('[data-jai]');
  if (el.dataset.jsection) {
    ai.context.include[el.dataset.jsection] = el.checked;
    const contextDefaults = { ...ai.context.include };
    savingDefaults = savingDefaults.then(() => updateJournalConfig({ contextDefaults }))
      .catch(() => toastErr('اختيارات الإرسال ماتحفظتش'));
  }
  const extras = [...box.querySelectorAll('[data-jextra]')];
  ai.context.chosenExtra = extras.filter(x => x.checked).map(x => x.dataset.jextra).slice(0, 2);
  for (const x of extras) x.disabled = !x.checked && ai.context.chosenExtra.length >= 2;
  ai.digest = buildJournalDigest(ai.context, ai.digestMeta);
  box.querySelector('[data-jomitted]').textContent = journalOmissionLine(ai.digestMeta);
  box.querySelector('[data-jline]').textContent = previewLine(ai.context.include);
  box.querySelector('[data-jdigest]').textContent = ai.digest;
}

// 2026-12-15: بنبعت نفس النص اللي اتعرض، حتى لو بيانات اليوم اتغيّرت بعد المعاينة
async function sendJournal(w) {
  const preview = w.ai;
  if (!preview?.context || w.doc !== preview.entry || w.busy) return;
  w.ai = { busy: true };
  drawJournalAI(w);
  let reply;
  try {
    reply = await requestJournal(preview.digest, preview.entry.data.text);
  } catch (e) {
    w.ai = { error: aiError(e, 'journal'), left: preview.left };
    return drawJournalAI(w);
  }
  w.ai = { left: reply.left };
  if (!reply.ok) {
    w.ai.invalid = true;
    w.ai.error = 'الرد جه مش مفهوم، جرّب تاني. اتحسب تحليل واحد من حد النهارده.';
  } else {
    w.ai.risk = reply.value.safety === 'risk';
    try {
      await saveAnalysis(preview.entry, reply.value, reply, preview.storage);
    } catch {
      toastErr('التحليل مااتحفظش على الجهاز');
    }
  }
  drawJournalAI(w);
}

// 2026-12-18: «ملفي» صفحة واحدة: اللي كتبته فوق، و«اللي فاكره عني» تحت. بتتفتح من openJournal عشان اختيار
// مكان الحفظ يتسأل مرة واحدة. والمستند اللي الشاشة اتفتحت عليه بيتحفظ، عشان لو جهاز تاني عدّل الملف
// وإنت بتكتب، «احفظ» مايمسحش تعديله من غير ما تعرف.
let profileBase = null;
function showProfile({ notes = false } = {}) {
  profileBase = journal.profile;
  const storage = profileBase ? (profileBase.id.startsWith('local/') ? 'device' : 'sync') : journal.config.storage;
  openSheet(profileSheet(profileBase?.data, memoryItems(), storage));
  sheetEl().classList.add('j-full');
  if (notes) sheetEl().querySelector('[data-jmemory]')?.scrollIntoView({ block: 'start' });
}

// تعديل الملاحظات بيرسم جزءها بس، عشان كلام الأقسام اللي لسه ماتحفظش مايضيعش
function drawMemoryNotes() {
  const box = sheetEl()?.querySelector('[data-jmemory]');
  if (box) setHtml(box, memoryNotes(memoryItems()));
}

async function saveProfileSheet(b) {
  const sh = sheetEl();
  if (!sh || b.disabled) return;
  const sections = Object.fromEntries(PROFILE_SECTIONS.map(s => [s.key, sh.querySelector(`[data-role="prof-${s.key}"]`)?.value ?? '']));
  b.disabled = true;
  try {
    const saved = await saveProfile(sections, profileBase);
    if (sheetEl() === sh) requestClose();
    if (saved) toast('ملفك اتحفظ');
    render();
  } catch (err) {
    // «احفظ» علّم المسودة إنها اتحفظت. الكتابة المزيّفة دي بترجّعها مسودة، فلو قفلت الكلام مايضيعش
    sh.querySelector('[data-role^="prof-"]')?.dispatchEvent(new Event('input', { bubbles: true }));
    if (err.message !== 'journal-conflict') return journalError(err);
    if (await refreshJournal()) profileBase = journal.profile;
    toastErr('ملفك اتعدّل على جهاز تاني. كلامك لسه هنا، ولو دوست «احفظ» تاني هو اللي هيتحفظ.');
  } finally { b.disabled = false; }
}

function useToneSuggestion() {
  const el = sheetEl()?.querySelector('[data-role="prof-tone"]');
  if (!el || el.value.trim()) return;
  el.value = TONE_SUGGESTION;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus({ preventScroll: true });
}

function profileInput(el) {
  const key = el.dataset.role.slice('prof-'.length);
  const s = PROFILE_SECTIONS.find(x => x.key === key);
  const sh = sheetEl();
  if (!s || !sh) return;
  const count = sh.querySelector(`[data-profn="${key}"]`);
  if (count) {
    count.textContent = profileCount(el.value.length, s.max);
    count.classList.toggle('ask', el.value.length >= s.max);
  }
  const tone = s.suggest && sh.querySelector('[data-act="proftone"]');
  if (tone) tone.hidden = !!el.value.trim();
}

function journalError(error) {
  toastErr(error.message === 'memory-full' ? 'الذاكرة مليانة، امسح حاجة الأول' :
    error.message === 'journal-conflict' ? 'البيانات اتغيّرت، افتح الكتابة تاني' : 'الحفظ ماكملش، جرّب تاني');
}

// 2026-12-21: الشاشة دي بتاخد مكان «ملفي»، فمسودة الأقسام بتتحفظ لوحدها وبترجع لما «ملفي» يتفتح تاني
let memOpen = null; // نص الملاحظة وهي بتتفتح: لو اتغيّرت من جهاز تاني وإنت بتعدّل، مابنكتبش فوقها
function showMemoryEdit(id) {
  const item = memoryItems().find(x => x.id === id);
  memOpen = item ? { id, text: item.text } : null;
  if (item) openSheet(memoryEditSheet(item));
}

async function editMemory(b, action, id) {
  const item = memoryItems().find(x => x.id === id);
  if (!item) return;
  const field = action === 'memedit' ? sheetEl()?.querySelector('[data-role="memtext"]') : null;
  const value = field ? field.value.trim() : '';
  // «احفظ» علّم المسودة إنها اتحفظت. الكتابة المزيّفة دي بترجّعها مسودة لو الحفظ ماتمّش
  const keepDraft = () => field?.dispatchEvent(new Event('input', { bubbles: true }));
  if (action === 'memedit' && !value) {
    keepDraft();
    return toastErr('اكتب اللي تحب تفتكره');
  }
  if (action === 'memedit' && memOpen?.id === id && memOpen.text !== item.text) {
    keepDraft();
    return toastErr('الملاحظة دي اتعدّلت من جهاز تاني وإنت فاتحها. اقفلها وافتحها تاني');
  }
  try { await changeMemory(item, value); } catch (err) {
    keepDraft();
    throw err;
  }
  if (field) showProfile({ notes: true });
  else drawMemoryNotes();
  render();
  if (!value) toast('اتمسحت من الذاكرة', 'رجّع', async () => {
    try {
      await changeMemory(item, item.text);
      drawMemoryNotes();
      render();
    } catch (err) { journalError(err); }
  });
}

async function journalClick(b) {
  const { v, id } = b.dataset;
  if (b.disabled) return;
  b.disabled = true;
  try {
    // «اللي فاكره عني» جزء من «ملفي»، فاللينك بتاعها بيفتح «ملفي» عند الملاحظات
    if (v === 'memory' || v === 'profile') return await openJournal({ profile: true, notes: v === 'memory' });
    if (v === 'memopen') return showMemoryEdit(id);
    if (v === 'memdel' || v === 'memedit') return await editMemory(b, v, id);
    const w = writing;
    const a = journal.analyses.find(d => d.id === (v === 'project' ? w?.ai?.projectsFor : id));
    if (v === 'follow') return await followDecision(a?.data.acceptedAction);
    if (!w || w.ai?.busy || w.acting) return;
    if (v === 'cancel') {
      w.ai = {};
      return drawJournalAI(w);
    }
    if (v === 'send') return await sendJournal(w);
    if (!(await w.flush()) || !w.doc || w !== writing || w.acting) return;
    if (v === 'start' || v === 'ack') {
      if (riskCheck(w.fields.title + ' ' + w.fields.text)) w.ai = { risk: true };
      else if (v === 'start' && journal.config.aiAckAt == null) w.ai = { ack: true };
      else {
        if (v === 'ack') await updateJournalConfig({ aiAckAt: Date.now() });
        if (writing === w && !w.busy) prepareJournal(w);
        return;
      }
      return drawJournalAI(w);
    }
    if (v === 'entryidea') return journalIdea(w, null);
    if (!a || a.data.entryId !== w.doc.id || a.data.result.safety === 'risk') return;
    if (v === 'yes' || v === 'no') {
      await updateAnalysis(a, { summaryApprovedAt: v === 'yes' ? Date.now() : null });
      toast(v === 'yes' ? 'الملخص هيتستخدم المرة الجاية' : 'مش هنستخدم الملخص');
    } else if (v === 'decline') {
      await updateAnalysis(a, { memoryState: 'declined' });
    } else if (v === 'remember' || v === 'edited') {
      const text = v === 'remember' ? a.data.result.memory : b.closest('details').querySelector('textarea').value.trim();
      if (!text) return toastErr('اكتب اللي تحب تفتكره');
      if (a.data.memoryState !== 'pending') return;
      await changeMemory({ id: a.id.split('/')[1], sourceAnalysisId: a.id }, text);
      await updateAnalysis(a, { memoryState: 'saved' });
      toast('هفتكرها');
      render();
    } else if (a.data.result.step && !a.data.acceptedAction) {
      w.acting = true;
      try { return await journalAction(w, a, v, id); }
      finally { w.acting = false; }
    }
    drawJournalAI(w);
  } catch (err) { journalError(err); }
  finally { b.disabled = false; }
}

// 2026-12-15: الربط بعد الحفظ في بيت الخطوة، عشان قفل الفورم أو رفض التبديل مايتحسبش قرار
async function recordDecision(a, action) {
  try {
    const acceptedAt = Date.now();
    if (!await flush()) throw new Error('save-failed');
    await updateAnalysis(a, { acceptedAction: { ...action, acceptedAt } });
    render();
    if (writing) drawJournalAI(writing);
  } catch {
    toastErr('الخطوة اتضافت بس رابط المتابعة ماتحفظش');
  }
}

function journalIdea(w, analysis) {
  const text = analysis ? analysis.data.result.step.what : [w.fields.title, w.fields.text].filter(Boolean).join('\n');
  if (!text.trim()) return;
  const targetId = addIdeaFromForm(null, text);
  if (analysis) return recordDecision(analysis, { kind: 'idea', targetId });
}

async function journalAction(w, a, kind, id) {
  refreshToday();
  const step = a.data.result.step;
  if (kind === 'idea') return journalIdea(w, a);
  if (kind === 'task') {
    writing = null;
    return openFilterSheet({ t: step.what, kind: 'task', journalAnalysis: a });
  }
  if (kind === 'tomorrow') {
    if (!await goTo(state.today) || writing !== w || w.busy) return;
    writing = null;
    const dayKey = addDays(state.today, 1);
    return applyTomorrow({ ...step, journal: true }, { quiet: true, after: () => {
      openNamed('nextp');
      recordDecision(a, { kind: 'tomorrow', dayKey, expectedText: step.what });
    } });
  }
  if (kind === 'step') {
    const sys = sysNow();
    const projects = [sys.activeChain, ...sys.extraActiveProjects].filter(Boolean).map(ch => ch.project);
    w.ai = { left: w.ai?.left, projectsFor: a.id, projects };
    return drawJournalAI(w);
  }
  if (kind === 'project') {
    const project = findGoal(id);
    if (w.ai?.projectsFor !== a.id || !project || itemKind(project) !== 'project' || itemStatus(project) !== 'active') return;
    const stepId = appendGoalStep(project, step.what);
    w.ai = { left: w.ai.left };
    return recordDecision(a, { kind: 'step', targetId: project.id, stepId });
  }
  if (kind === 'experiment' || kind === 'replace') {
    const sat = weekStart(state.today);
    const rules = seedRules(sat);
    const old = rules?.next?.[0]?.trim();
    if (old && old !== step.what && !(kind === 'replace' && w.ai?.replace?.old === old && w.ai.replace.sat === sat)) {
      w.ai = { left: w.ai?.left, replace: { id: a.id, sat, old } };
      return drawJournalAI(w);
    }
    await writeDayKey(sat, 'rvw', patchReview(rules, { rule: 0, value: step.what }));
    w.ai = { left: w.ai?.left };
    toast('بقت تجربة الأسبوع الجاي');
    return recordDecision(a, { kind: 'experiment', ruleWeek: addDays(sat, 7), ruleSlot: 0, expectedText: step.what });
  }
}

let armedDelete = null;
function disarmDelete() {
  if (!armedDelete) return;
  clearTimeout(armedDelete.timer);
  armedDelete.button.textContent = 'امسح الكتابة';
  armedDelete = null;
}
document.addEventListener('pointerdown', e => {
  if (armedDelete && !armedDelete.button.contains(e.target)) disarmDelete();
}, true);

async function removeWriting(button) {
  const w = writing;
  const sh = sheetEl();
  if (!w?.doc) return;
  if (armedDelete?.button !== button || Date.now() > armedDelete.until) {
    disarmDelete();
    button.textContent = 'دوس تاني عشان تمسح';
    armedDelete = { button, until: Date.now() + 4000, timer: setTimeout(disarmDelete, 4000) };
    return;
  }
  disarmDelete();
  const body = sh.querySelector('.sh-body');
  body.inert = true;
  sh.querySelector('.sh-foot').inert = true;
  try {
    if (!(await w.flush()) || writing !== w || sh !== sheetEl()) return;
    const { undo } = await deleteJournalWithUndo(w.doc);
    if (writing === w) writing = null;
    if (sh === sheetEl()) showJournalArchive();
    render();
    toast('اتمسحت الكتابة', 'رجّع', async () => {
      try {
        await undo();
        await refreshJournal();
      } catch { toastErr('ماقدرتش أرجّع الكتابة'); }
    });
  } catch {
    toastErr('الكتابة ماتمسحتش. افتح كتاباتي وجرّب تاني.');
  } finally {
    body.inert = false;
    sh.querySelector('.sh-foot').inert = false;
  }
}

// ---------- «حالتي» (views/state.js و state.js) ----------
/** بيفتح «حالتي»، أو بيرسمها تاني وهي مفتوحة (keep) من غير ما الصفحة تتحرك من مكانها. */
function openState({ keep = false } = {}) {
  const top = keep ? sheetEl()?.querySelector('.sh-body')?.scrollTop || 0 : 0;
  if (!ui.st) ui.st = { all: false, plays: false };
  ui.stDays = daysLoaded ? allDaysSync() : null;
  withHistory();
  openSheet({ ...sheetFor('energy', state, ui), onClose: () => { ui.st = null; ui.mo = null; ui.stDays = null; } });
  afterOpen();
  if (top) sheetEl().querySelector('.sh-body').scrollTop = top;
}
const redrawState = () => { if (ui.st && isSheetOpen()) openState({ keep: true }); };

/** «ليه؟» من التوست (طاقة فترة واطية، أو نص ساعة «تشتيت»): «حالتي» بتفتح على الحالة دي ومعاها الفترة أو الساعة. */
function openMoment(k, { at = '', p = '' } = {}) {
  refreshToday();
  if (state.cur !== state.today) return;
  ui.mo = { k, why: [], other: '', doing: '', stepOn: false, step: '', at, p };
  openState();
}

/** طاقة فترة النهارده اتقيّمت ١ أو ٢: توست «ليه؟». مرة واحدة للفترة (لو ليها لحظة «طاقتي واطية» خلاص). */
function lowEnergyAsk(k, v) {
  const p = /^(p[1-4])e$/.exec(k)?.[1];
  if (!p || !(+v >= 1 && +v <= 2) || state.cur !== state.today) return;
  if (dayMoments(state.day).some((m) => m.k === 'low' && m.p === p)) return;
  const label = periodsFor(state.settings.dayStart)[+p[1] - 1][1];
  toast(`طاقة ${label} واطية`, 'ليه؟', () => openMoment('low', { p }));
}
/** نص ساعة النهارده اتلوّنت «تشتيت»: توست «ليه؟» بساعتها. مرة واحدة للساعة. true لو التوست طلع. */
function distractAsk(h, half, label) {
  if (state.cur !== state.today) return false;
  const hh = String(h).padStart(2, '0');
  if (dayMoments(state.day).some((m) => m.k === 'dist' && (m.at || '').slice(0, 2) === hh)) return false;
  toast(`${label}: تشتيت`, 'ليه؟', () => openMoment('dist', { at: `${hh}:${half ? '30' : '00'}` }));
  return true;
}

/** «سجّل»: اللحظة بتتكتب في النهارده، والخطوة (لو فيه) مهمة في «بعدين». «رجّع» بيشيل الاتنين. */
function saveMoment() {
  const mo = ui.mo;
  if (!mo?.k) return undefined;
  refreshToday();
  if (state.cur !== state.today) {
    ui.mo = null;
    redrawState();
    return toastErr('اللحظة بتتسجل في النهارده بس');
  }
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const m = newMoment({
    k: mo.k, why: mo.why, other: mo.other, doing: mo.doing, step: mo.stepOn ? mo.step : '', at: mo.at || (mo.p ? '' : hhmm), p: mo.p,
  }, now.getTime());
  if (!m) return undefined;
  const key = state.cur;
  const taskId = m.step ? addTask(m.step, { due: '' }) : null;
  ui.mo = null;
  setK('moments', [...dayMoments(state.day), m]);
  haptic('done');
  redrawState();
  return toast(taskId ? 'اتسجلت، والخطوة في «بعدين»' : 'اتسجلت. بعد ساعة هسألك بقيت إزاي', 'رجّع', () => {
    writeDayKey(key, 'moments', removeMoment(dayDataNow(key).moments, m.id));
    if (taskId) removeItem('tasks', taskId);
    redrawState();
  });
}

/** «خطتك»: ضيف حاجة للحالة اللي في الفورم (data-v). */
function addPlay(form) {
  const inp = form.querySelector('[data-role="playin"]');
  const v = inp.value.trim().replace(/\s+/g, ' ');
  if (!v) return inp.focus();
  const k = form.dataset.v;
  const list = playsFor(state.settings, k);
  if (list.includes(v)) return toastErr('موجودة بالفعل');
  if (list.length >= 8) return toastErr('٨ كفاية. شيل واحدة الأول');
  patchSettings(playsPatch(state.settings, k, [...list, v]));
  redrawState();
  sheetEl()?.querySelector(`form[data-act="playadd"][data-v="${k}"] [data-role="playin"]`)?.focus({ preventScroll: true });
  return toast(`اتضافت لـ «لو ${kindLabel(k)}»`);
}

// ---------- سؤال بسؤال ----------
function startGuide(startKey) {
  const { now, later } = starSplit(state.day, state.cur, state.today, new Date().getHours(), state.settings);
  const miss = [...now, ...later].map((x) => x.k);
  // القفلة بتسأل على العادات اللي ماتسجلتش (تم ولا «لأ»؟)، حتى لو فيه عادات تانية اتسجلت
  if (!miss.includes('habits') && habitsUnlogged(state.day, state.settings).length) miss.push('habits');
  if (!miss.length) return;
  const at = Math.max(0, miss.indexOf(startKey));
  ui.guide = { order: [...miss.slice(at), ...miss.slice(0, at)], i: 0 };
  showStep();
}
function showStep() {
  const g = ui.guide;
  withHistory();
  openSheet({
    ...guideStep(g.order[g.i], g.i, g.order.length, state, ui),
    onClose: () => {
      ui.guide = null;
      render();
      if (!missingStars(state.day, state.settings).length) toast('اليوم اتسجل كله');
    },
  });
  afterOpen();
}
function nextStep() {
  const g = ui.guide;
  if (g && g.i < g.order.length - 1) {
    g.i += 1;
    showStep();
  }
}

// ---------- الفلوس: مصروف + تعديل + دخل ----------
function syncExpCatBtns(cat) {
  for (const x of $$('[data-act="cat"]')) {
    const on = x.dataset.c === cat;
    x.classList.toggle('on', on);
    x.setAttribute('aria-pressed', on);
  }
  // الفورم بيعرض أكتر ٣ تصنيفات + المختار: نرسم الصف تاني عشان المختار الجديد يبان والقديم يختفي
  refreshExpCats();
}
/** صف التصنيفات في تاب «فلوس» وفي سؤال القفلة (لو مفتوح). */
function refreshExpCats() {
  const mc = sheetEl()?.querySelector('[data-out="mcats"]');
  if (mc) mc.innerHTML = expCatsHtml(state, ui);
  if (state.tab === 'money' && !isSheetOpen()) updateView();
}

function addMoney(form) {
  const amt = form.querySelector('[data-role="mamt"]');
  const desc = form.querySelector('[data-role="mdesc"]');
  const r = parseExpense(amt.value);
  if (!r) {
    toastErr('اكتب المبلغ رقم، زي ٧٥ غدا');
    amt.focus();
    return;
  }
  const w = desc.value.trim() || r.w;
  amt.value = '';
  desc.value = '';
  ui.drafts.mamt = '';
  ui.drafts.mdesc = '';
  ui.catManual = false;
  const ac = acStamp(ui.mac);
  ui.mac = null; // الاختيار لمرة واحدة، والجاي يرجع للأساسي (قبل الحفظ، عشان الرسم اللي بعده يبان صح)
  setMany({ exp: [...(state.day.exp || []), { id: uid(), a: r.a, w, c: ui.cat, ...ac }], noSpend: '' });
  toast(`اتسجل ${fmtMoney(r.a)} جنيه، ${ui.cat}`);
}

function openExpEdit(i) {
  const item = (state.day.exp || [])[i];
  if (!item) return;
  ui.ee = { key: state.cur, item: structuredClone(item), i, c: item.c };
  const draft = item.id == null ? null : `exp:${state.cur}:id:${item.id}`;
  openSheet({ ...expEditSheet(item, i, state), draft, onClose: () => { ui.ee = null; } });
}

function saveExpEdit() {
  if (!ui.ee) return;
  const sh = sheetEl();
  const a = readMoney(sh?.querySelector('[data-role="eeamt"]')?.value || '');
  if (!a || a <= 0) {
    toastErr('اكتب مبلغ صحيح');
    sh?.querySelector('[data-role="eeamt"]')?.focus();
    return;
  }
  const w = (sh?.querySelector('[data-role="eedesc"]')?.value || '').trim();
  const ex = [...(state.day.exp || [])];
  const index = currentExpenseIndex(ui.ee, state.cur, ex);
  if (index < 0) return staleMovement();
  if (ui.ee.ac != null && !findAc(ui.ee.ac)) return staleMovement();
  ex[index] = { ...ex[index], a, w, c: ui.ee.c, ...(ui.ee.ac != null ? { ac: ui.ee.ac } : {}) };
  setK('exp', ex);
  requestClose();
  toast('اتحفظ تعديل المصروف');
}

function staleMovement() {
  toastErr('الحركة اتغيّرت أو اتمسحت. افتحها تاني وراجعها قبل الحفظ');
}

function sameMovement(button, movement) {
  return !!movement && button.dataset.row === JSON.stringify(movement);
}

function deleteExpense(i) {
  const key = state.cur;
  const ex = [...(state.day.exp || [])];
  const [gone] = ex.splice(i, 1);
  if (!gone) return;
  setK('exp', ex);
  toast(`اتمسح ${fmtMoney(gone.a)} جنيه`, 'رجّع', () => restoreToDay(key, 'exp', i, gone));
}

/**
 * «رجّع» بيرجّع البند لليوم اللي اتمسح منه (key محفوظ وقت المسح)، حتى لو فتحت يوم تاني في النص.
 * الدخل كان بيقرا state.day وقت الدوس، فكان بيروح لليوم المفتوح (اتصلّح 2026-12-09).
 */
async function restoreToDay(key, k, i, item) {
  const put = (list) => {
    const cur = [...(list || [])];
    cur.splice(Math.min(i, cur.length), 0, item);
    return cur;
  };
  const data = await getDayData(key);
  if (item.id && data[k]?.some(x => x.id === item.id)) return;
  const patch = { [k]: put(data[k]) };
  if (k === 'exp') patch.noSpend = '';
  if (await setManyOn(key, patch, { [k]: data[k] }) && key !== state.cur) await refreshAfterUndo();
}

function addIncome(form) {
  const amt = form.querySelector('[data-role="iamt"]');
  const desc = form.querySelector('[data-role="idesc"]');
  const a = readMoney(amt.value);
  if (!a || a <= 0) {
    toastErr('اكتب مبلغ الدخل');
    amt.focus();
    return;
  }
  const w = desc.value.trim();
  amt.value = '';
  desc.value = '';
  ui.drafts.iamt = '';
  ui.drafts.idesc = '';
  const ac = acStamp(ui.mac);
  ui.mac = null;
  setK('inc', [...(state.day.inc || []), { id: uid(), a, w, c: ui.inccat, ...ac }]);
  toast(`اتسجل دخل ${fmtMoney(a)} جنيه`);
}

function deleteIncome(i) {
  const key = state.cur;
  const list = [...(state.day.inc || [])];
  const [gone] = list.splice(i, 1);
  if (!gone) return;
  setK('inc', list);
  toast(`اتمسح دخل ${fmtMoney(gone.a)} جنيه`, 'رجّع', () => restoreToDay(key, 'inc', i, gone));
}

// ---------- اللي عليّا واللي ليّا (list/debts) ----------
// السداد بيتسجل جوه الدين نفسه (pays)، مش في مصاريف اليوم: ترجيع سلفة مش صرف جديد.
function findDebt(id) {
  return state.debts.find((x) => String(x.id) === String(id));
}
function openDebtNew(dir) {
  ui.dbt = { id: null, dir: dir === 'owed' ? 'owed' : 'owe' };
  openSheet({ ...debtNewSheet(ui.dbt), draft: 'debt:new', onClose: () => { ui.dbt = null; } });
  sheetEl()?.querySelector('[data-focus]')?.focus({ preventScroll: true });
}
function setDebtDir(dir) {
  if (!ui.dbt || ui.dbt.id) return;
  ui.dbt.dir = dir === 'owed' ? 'owed' : 'owe';
  const who = sheetEl()?.querySelector('[data-role="dbwho"]');
  if (who) who.placeholder = ui.dbt.dir === 'owed' ? 'عند مين؟' : 'لمين؟';
  render(); // الاختيار نفسه جوه الشاشة، وupdateView بيرسم التاب اللي وراها بس
}
function saveDebtNew() {
  if (!ui.dbt || ui.dbt.id) return undefined;
  const sh = sheetEl();
  const whoEl = sh?.querySelector('[data-role="dbwho"]');
  const amtEl = sh?.querySelector('[data-role="dbamt"]');
  const who = (whoEl?.value || '').trim();
  const a = readMoney(amtEl?.value || '');
  if (!who) {
    toastErr('اكتب الاسم');
    return whoEl?.focus();
  }
  if (!a || a <= 0) {
    toastErr('اكتب المبلغ');
    return amtEl?.focus();
  }
  const note = (sh.querySelector('[data-role="dbnote"]')?.value || '').trim();
  const { dir } = ui.dbt;
  addItem('debts', { id: uid(), who, dir, a, d: state.today, ...(note ? { note } : {}), pays: [], at: Date.now() });
  requestClose();
  return toast(dir === 'owed' ? `اتسجل: ليك ${fmtMoney(a)} ج عند ${who}` : `اتسجل: عليك ${fmtMoney(a)} ج لـ ${who}`);
}
function openDebt(id) {
  const d = findDebt(id);
  if (!d) return;
  ui.dbt = { id: d.id };
  openSheet({ ...debtSheet(d), onClose: () => { ui.dbt = null; } });
}
function payDebt(form) {
  const d = findDebt(ui.dbt?.id);
  if (!d) return undefined;
  const inp = form.querySelector('[data-role="dbpay"]');
  const raw = (inp?.value || '').trim();
  const a = raw ? readMoney(raw) : debtLeft(d);
  if (!a || a <= 0) {
    toastErr('اكتب مبلغ صحيح');
    return inp?.focus();
  }
  const nd = addDebtPay(d, a, state.today);
  if (!nd) return undefined;
  nd.pays[nd.pays.length - 1] = { id: uid(), ...nd.pays.at(-1), ...acStamp(null) };
  patchItem('debts', d.id, { pays: nd.pays });
  const left = debtLeft(nd);
  return toast(left > 0 ? `اتسجلت ${fmtMoney(nd.pays.at(-1).a)} ج، وفاضل ${fmtMoney(left)} ج` : `خلصت ✓ ${d.who}`);
}
function delDebtPay(button) {
  const d = findDebt(ui.dbt?.id);
  if (!d) return;
  const pays = [...(d.pays || [])];
  const i = +button.dataset.i;
  if (!sameMovement(button, pays[i])) return staleMovement();
  const [gone] = pays.splice(i, 1);
  if (!gone) return;
  const { id } = d;
  patchItem('debts', id, { pays });
  toast(`اتمسحت دفعة ${fmtMoney(gone.a)} ج`, 'رجّع', () => {
    const x = findDebt(id);
    if (!x) return;
    const p = [...(x.pays || [])];
    if (gone.id != null && p.some(row => row.id === gone.id)) return;
    p.splice(Math.min(i, p.length), 0, gone);
    if (debtPaid({ pays: p }) > x.a) return toastErr('رجوع الدفعة هيخلّي المدفوع أكبر من الدين');
    patchItem('debts', id, { pays: p });
  });
}
function editDebt(form) {
  const d = findDebt(ui.dbt?.id);
  if (!d) return undefined;
  const who = (form.querySelector('[data-role="dbewho"]')?.value || '').trim();
  const a = readMoney(form.querySelector('[data-role="dbeamt"]')?.value || '');
  if (!who) return toastErr('اكتب الاسم');
  if (!a || a <= 0) return toastErr('اكتب المبلغ كله');
  if (a < debtPaid(d)) return toastErr(`المبلغ أقل من اللي اتسدّد بالفعل، وهو ${fmtMoney(debtPaid(d))} ج`);
  const note = (form.querySelector('[data-role="dbenote"]')?.value || '').trim();
  patchItem('debts', d.id, { who, a, note: note || undefined });
  const h = sheetEl()?.querySelector('.sh-h h2');
  if (h) h.textContent = who;
  const det = form.closest('details');
  if (det) det.open = false;
  return toast('اتحفظ التعديل');
}
function deleteDebt(id) {
  const d = findDebt(id);
  if (!d) return false;
  const paid = debtPaid(d);
  if (paid && !confirm(`هتمسح دين «${d.who}» وكل دفعاته بإجمالي ${fmtMoney(paid)} ج. ده هيلغي تأثير الدفعات على أرصدة الحسابات. تكمّل الحذف؟`)) return false;
  const r = removeItem('debts', id);
  if (r) toast(`اتمسح دين ${r.item.who}`, 'رجّع', () => restoreItem('debts', r));
  return !!r;
}

// ---------- فلوسي فين (list/accounts) ----------
// الرصيد مش متخزن: بيتحسب من الأيام والديون (logic.js: acFlows). كل تسجيل جديد بيتختم بـ ac،
// عشان لو غيّرت الحساب الأساسي بعدين، اللي اتسجل قبل كده مايتنقلش معاه.
function findAc(id) {
  return state.accounts.find((x) => String(x.id) === String(id));
}
/** { ac } للتسجيل الجديد: المختار لو موجود، وإلا الأساسي. فاضي لو مفيش حسابات خالص. */
function acStamp(sel) {
  const def = acDefault(state.accounts);
  if (!def) return {};
  return { ac: (sel != null && findAc(sel)) ? findAc(sel).id : def.id };
}
let acTok = 0;
function refreshAcInfo() {
  const acc = findAc(ui.ac);
  if (!acc) return;
  const my = ++acTok;
  allDays({ checked: true }).then((days) => {
    if (my !== acTok || !ui.ac) return;
    const el = sheetEl()?.querySelector('[data-out="acinfo"]');
    if (el) setHtml(el, acInfo(acc, state, days));
  }).catch(() => toastErr('تعذّر قراءة الحركات، جرّب تاني'));
}
async function daysForBalance() {
  if (!await flush()) return null;
  try { return await allDays({ checked: true }); }
  catch {
    toastErr('تعذّر قراءة الحركات، الرصيد ماتغيّرش');
    return null;
  }
}
function openAcNew() {
  openSheet({ ...acNewSheet(state), draft: 'ac:new' });
  sheetEl()?.querySelector('[data-focus]')?.focus({ preventScroll: true });
}
function setAcName(v) {
  const sh = sheetEl();
  const inp = sh?.querySelector('[data-role="acn"]');
  if (!inp) return;
  inp.value = v;
  sh.querySelector('[data-role="acbal"]')?.focus();
}
let acSaving = false;
async function saveAcNew(form) {
  if (acSaving) return undefined; // دوسة تانية والأولى لسه بتقرا الأيام: كانت بتعمل حسابين
  const nEl = form.querySelector('[data-role="acn"]');
  const n = (nEl?.value || '').trim();
  if (!n) {
    toastErr('اكتب اسم الحساب');
    return nEl?.focus();
  }
  if (state.accounts.some((x) => x.n === n)) return toastErr(`فيه حساب اسمه «${n}» قبل كده`);
  const raw = (form.querySelector('[data-role="acbal"]')?.value || '').trim();
  const real = raw ? readMoney(raw) : 0;
  if (raw && real === '') return toastErr('اكتب الرصيد بمبلغ صحيح لحد قرشين');
  acSaving = true;
  let days;
  try { days = await daysForBalance(); } finally { acSaving = false; }
  if (!days || !form.isConnected) return undefined;
  if (state.accounts.some((x) => x.n === n)) return toastErr(`فيه حساب اسمه «${n}» قبل كده`);
  const acc = acNew({ id: uid(), n, at: Date.now() }, real, acCtx(state, days), state.today);
  addItem('accounts', acc);
  requestClose();
  return toast(`اتضاف «${n}»، وفيه ${fmtMoney(real)} ج`);
}
function openAc(id) {
  const acc = findAc(id);
  if (!acc) return;
  ui.ac = acc.id;
  openSheet({ ...acSheet(acc, state), onClose: () => { ui.ac = null; } });
  refreshAcInfo();
}
async function reconcileAc(form) {
  const acc = findAc(ui.ac);
  if (!acc) return undefined;
  const inp = form.querySelector('[data-role="acreal"]');
  const raw = (inp?.value || '').trim();
  const real = readMoney(raw);
  if (!raw || real === '') {
    toastErr('اكتب اللي معاك فعلاً');
    return inp?.focus();
  }
  const days = await daysForBalance();
  if (!days) return;
  const r = acReconcile(acc, real, acCtx(state, days), state.today);
  inp.value = '';
  if (!r.diff) {
    // مظبوط: بنسجّل إنه اتطابق النهارده (حركة صفر مابتغيّرش الرصيد)
    patchItem('accounts', acc.id, { adj: [...(acc.adj || []), { id: uid(), d: acDay(acc, state.today), a: 0 }] });
    return toast(`مظبوط ✓ ${acc.n} فيه ${fmtMoney(real)} ج`);
  }
  r.acc.adj.at(-1).id = uid();
  patchItem('accounts', acc.id, { adj: r.acc.adj });
  return toast(`اتطابق. كان فيه فرق ${r.diff > 0 ? 'زيادة' : 'ناقص'} ${fmtMoney(Math.abs(r.diff))} ج، واتسجل`);
}
/** مسح حركة من شاشة الحساب: تحويل (من اليوم بتاعه) أو فرق «طابق». */
async function delAcFlow(b) {
  const { k, d } = b.dataset;
  const i = +b.dataset.i;
  if (k === 'tr') {
    const { tr } = await getDayData(d);
    const list = [...(tr || [])];
    if (!sameMovement(b, list[i])) return staleMovement();
    const [gone] = list.splice(i, 1);
    if (!gone) return;
    if (!await setManyOn(d, { tr: list }, { tr })) return staleMovement();
    toast(`اتمسح تحويل ${fmtMoney(gone.a)} ج`, 'رجّع', () => restoreToDay(d, 'tr', i, gone));
    return;
  }
  const acc = findAc(ui.ac);
  if (!acc || k !== 'adj') return;
  const adj = [...(acc.adj || [])];
  if (!sameMovement(b, adj[i])) return staleMovement();
  const [gone] = adj.splice(i, 1);
  if (!gone || gone.first) return;
  const { id } = acc;
  patchItem('accounts', id, { adj });
  toast(`اتمسح فرق ${fmtMoney(Math.abs(gone.a))} ج`, 'رجّع', () => {
    const x = findAc(id);
    if (!x) return;
    const a = [...(x.adj || [])];
    if (gone.id != null && a.some(row => row.id === gone.id)) return;
    a.splice(Math.min(i, a.length), 0, gone);
    patchItem('accounts', id, { adj: a });
  });
}
function editAc(form) {
  const acc = findAc(ui.ac);
  if (!acc) return undefined;
  const n = (form.querySelector('[data-role="acen"]')?.value || '').trim();
  if (!n) return toastErr('اكتب الاسم');
  if (state.accounts.some((x) => x.n === n && x.id !== acc.id)) return toastErr(`فيه حساب اسمه «${n}» قبل كده`);
  patchItem('accounts', acc.id, { n });
  const h = sheetEl()?.querySelector('.sh-h h2');
  if (h) h.textContent = n;
  const det = form.closest('details');
  if (det) det.open = false;
  return toast('اتحفظ الاسم');
}
function setAcDef(b) {
  const acc = findAc(b.dataset.id);
  if (!acc) return;
  for (const x of state.accounts) if (x.def && x.id !== acc.id) patchItem('accounts', x.id, { def: undefined });
  patchItem('accounts', acc.id, { def: true });
  b.remove();
  toast(`«${acc.n}» بقى الأساسي: أي مصروف جديد بيتحسب عليه`);
}
async function deleteAc(id) {
  const acc = findAc(id);
  if (!acc) return;
  const days = await daysForBalance();
  if (!days) return;
  if (!findAc(id) || !canDeleteAccount(findAc(id), acCtx(state, days))) {
    return toastErr('الحساب عليه رصيد أو حركات مرتبطة، أو هو الحساب الوحيد. احتفظ بيه عشان الأرصدة ماتتغيرش.');
  }
  const r = removeItem('accounts', id);
  if (r) {
    toast(`اتمسح «${r.item.n}»`, 'رجّع', () => restoreItem('accounts', r));
    return true;
  }
}
function openTr() {
  const list = state.accounts;
  if (list.length < 2) return;
  const def = acDefault(list);
  const other = list.find((x) => x.id !== def.id);
  ui.tr = { key: state.cur, f: other.id, t: def.id }; // الأشهر: من البنك للكاش
  openSheet({ ...trSheet(state, ui.tr), draft: `tr:new:${state.cur}`, onClose: () => { ui.tr = null; } });
  sheetEl()?.querySelector('[data-focus]')?.focus({ preventScroll: true });
}
function pickTr(side, id) {
  if (!ui.tr) return;
  ui.tr[side] = id;
  if (String(ui.tr.f) === String(ui.tr.t)) ui.tr.t = state.accounts.find((x) => String(x.id) !== String(ui.tr.f))?.id;
  render(); // updateView كان بيسيب الشاشة على «من/لـ» القديم، والتحويل بيتحفظ بالعكس
}
function saveTr(form) {
  if (!ui.tr) return undefined;
  const inp = form.querySelector('[data-role="tramt"]');
  const a = readMoney(inp?.value || '');
  if (!a || a <= 0) {
    toastErr('اكتب المبلغ');
    return inp?.focus();
  }
  const { f, t } = ui.tr;
  if (!findAc(f) || !findAc(t) || String(f) === String(t)) return toastErr('اختار حسابين مختلفين');
  if (ui.tr.key !== state.cur) return staleMovement();
  if (!canTransfer(state.accounts, f, t, state.cur)) return toastErr('تاريخ التحويل قبل فتح أحد الحسابين. اختار يوم بعد فتح الحسابين');
  setK('tr', [...(state.day.tr || []), { id: uid(), f, t, a }]);
  requestClose();
  return toast(`اتحوّل ${fmtMoney(a)} ج من ${findAc(f).n} لـ ${findAc(t).n}`);
}

// ---------- بحوّش لإيه (list/savings) ----------
// الحركات جوه الهدف (moves)، زي دفعات الدين: التحويش مش صرف، فمابيلمسش مصاريف اليوم.
function findSv(id) {
  return state.savings.find((x) => String(x.id) === String(id));
}
function openSvNew() {
  openSheet({ ...svNewSheet(state), draft: 'sv:new' });
  sheetEl()?.querySelector('[data-focus]')?.focus({ preventScroll: true });
}
function saveSvNew(form) {
  const nEl = form.querySelector('[data-role="svn"]');
  const tEl = form.querySelector('[data-role="svt"]');
  const n = (nEl?.value || '').trim();
  const target = readMoney(tEl?.value || '');
  if (!n) {
    toastErr('اكتب بتحوّش لإيه');
    return nEl?.focus();
  }
  if (!target || target <= 0) {
    toastErr('اكتب المبلغ اللي محتاجه');
    return tEl?.focus();
  }
  const by = form.querySelector('[data-role="svby"]')?.value || '';
  const haveRaw = form.querySelector('[data-role="svhave"]')?.value || '';
  const have = haveRaw ? readMoney(haveRaw) : 0;
  if (have === '') return toastErr('اكتب المحوّش بمبلغ صحيح لحد قرشين');
  if (have < 0) return toastErr('المبلغ المحوّش ماينفعش يبقى سالب');
  const g = { id: uid(), n, target, ...(by ? { by } : {}), moves: have > 0 ? [{ id: uid(), d: state.today, a: have }] : [], at: Date.now() };
  addItem('savings', g);
  requestClose();
  const p = svPlan(g, state.today);
  return toast(p.perMonth ? `اتضاف «${n}»: محتاج ${fmtMoney(p.perMonth)} ج في الشهر` : `اتضاف «${n}»`);
}
function openSv(id) {
  const g = findSv(id);
  if (!g) return;
  ui.sv = g.id;
  openSheet({ ...svSheet(g, state), onClose: () => { ui.sv = null; } });
}
/** حطّيت (+) أو سحبت (−). «حطّيت» بخانة فاضية = نصيب الشهر ده لو الهدف ليه ميعاد. */
function svMove(sign) {
  const g = findSv(ui.sv);
  if (!g) return undefined;
  const inp = sheetEl()?.querySelector('[data-role="svamt"]');
  const raw = (inp?.value || '').trim();
  const p = svPlan(g, state.today);
  const a = raw ? readMoney(raw) : sign > 0 ? p.monthLeft || 0 : 0;
  if (!a || a <= 0) {
    toastErr(sign < 0 ? 'اكتب سحبت كام' : 'اكتب المبلغ');
    return inp?.focus();
  }
  const ng = addSvMove(g, sign * a, state.today);
  if (!ng) return undefined;
  ng.moves.at(-1).id = uid();
  patchItem('savings', g.id, { moves: ng.moves });
  const np = svPlan(ng, state.today);
  const m = ng.moves.at(-1);
  if (sign < 0) {
    // السحب مابيعدّيش المحوّش: لو كتبت أكتر، بيتسحب اللي موجود بس، والرسالة بتقول كده
    return toast(np.saved ? `سحبت ${fmtMoney(-m.a)} ج من «${g.n}»، وفاضل محوّش ${fmtMoney(np.saved)} ج`
      : `سحبت ${fmtMoney(-m.a)} ج، كل اللي كان محوّش في «${g.n}»`);
  }
  return toast(np.done ? `وصلت ✓ «${g.n}»` : `حطّيت ${fmtMoney(m.a)} ج، وبقى ${fmtMoney(np.saved)} من ${fmtMoney(+g.target)}`);
}
function delSvMove(button) {
  const g = findSv(ui.sv);
  if (!g) return;
  const moves = [...(g.moves || [])];
  const i = +button.dataset.i;
  if (!sameMovement(button, moves[i])) return staleMovement();
  const [gone] = moves.splice(i, 1);
  if (!gone) return;
  if (!validSvMoves(moves)) {
    toastErr('ماينفعش تمسح الإيداع ده، فيه سحب بعده هيبقى أكبر من الرصيد. رجّع السحب الأول.');
    return;
  }
  const { id } = g;
  patchItem('savings', id, { moves });
  toast(`اتمسحت حركة ${fmtMoney(Math.abs(gone.a))} ج`, 'رجّع', () => {
    const x = findSv(id);
    if (!x) return;
    const m = [...(x.moves || [])];
    if (gone.id != null && m.some(row => row.id === gone.id)) return;
    m.splice(Math.min(i, m.length), 0, gone);
    if (!validSvMoves(m)) return toastErr('رجوع الحركة هيخلّي التحويش بالسالب');
    patchItem('savings', id, { moves: m });
  });
}
function editSv(form) {
  const g = findSv(ui.sv);
  if (!g) return undefined;
  const n = (form.querySelector('[data-role="sven"]')?.value || '').trim();
  const target = readMoney(form.querySelector('[data-role="svet"]')?.value || '');
  if (!n) return toastErr('اكتب الهدف');
  if (!target || target <= 0) return toastErr('اكتب المبلغ');
  const by = form.querySelector('[data-role="sveby"]')?.value || '';
  patchItem('savings', g.id, { n, target, by: by || undefined });
  const h = sheetEl()?.querySelector('.sh-h h2');
  if (h) h.textContent = n;
  const det = form.closest('details');
  if (det) det.open = false;
  return toast('اتحفظ التعديل');
}
function deleteSv(id) {
  const r = removeItem('savings', id);
  if (r) toast(`اتمسح هدف «${r.item.n}»`, 'رجّع', () => restoreItem('savings', r));
}

// ---------- الثابت كل شهر (list/recurring) ----------
// الدفع بيتسجل في اليوم نفسه: الدخل في inc، والمصروف الثابت في exp (برّه السقف)، والقسط والجمعية في mv.
// كل تسجيل عليه rc = id البند، فمسحه من اليوم بيرجّع البند «مستحق».
const RC_FIELD = { inc: 'inc', bill: 'exp', inst: 'mv', gam: 'mv' };
function findRc(id) {
  return state.recurring.find((x) => String(x.id) === String(id));
}
function openRc(id) {
  const it = id ? findRc(id) : null;
  if (id && !it) return;
  ui.rc = it ? { ...it, two: it.turn2 != null } : { id: null, k: 'bill', n: '', a: '', day: '', c: 'بيت', pre: 0 };
  openSheet({ ...rcSheet(ui.rc, state), draft: `rc:${id || 'new'}`, onClose: () => { ui.rc = null; } });
  sheetEl()?.querySelector('[data-focus]')?.focus({ preventScroll: true });
}
/** بيقرا الحقول من الفورم لـ ui.rc (قبل ما الفورم يترسم تاني أو يتحفظ). */
function readRcForm() {
  const f = sheetEl()?.querySelector('[data-out="rcform"]');
  if (!f || !ui.rc) return;
  const v = (r) => f.querySelector(`[data-role="${r}"]`)?.value;
  ui.rc.n = (v('rcn') ?? ui.rc.n ?? '').trim();
  ui.rc.a = v('rca') ?? ui.rc.a;
  ui.rc.day = v('rcday') ?? ui.rc.day;
  for (const [r, k] of [['rccnt', 'cnt'], ['rcpre', 'pre'], ['rcturn', 'turn'], ['rcturn2', 'turn2']]) {
    const x = v(r);
    if (x !== undefined) ui.rc[k] = x;
  }
}
function setRcKind(k) {
  if (!ui.rc) return;
  readRcForm();
  ui.rc.k = k;
  ui.rc.c = k === 'bill' ? 'بيت' : k === 'inc' ? INC_CATS[0] : '';
  const f = sheetEl()?.querySelector('[data-out="rcform"]');
  if (f) f.innerHTML = rcFormHtml(ui.rc, state);
}
/** الجمعية بتتقبض مرة واحدة ولا على مرتين: الفورم بيترسم تاني عشان خانة القبضة التانية تظهر أو تختفي. */
function setRcTwo(two) {
  if (!ui.rc) return;
  readRcForm();
  ui.rc.two = two;
  const f = sheetEl()?.querySelector('[data-out="rcform"]');
  if (!f) return;
  f.innerHTML = rcFormHtml(ui.rc, state);
  f.querySelector('[data-act="rctwo"][aria-pressed="true"]')?.focus({ preventScroll: true });
}
function setRcCat(c) {
  if (!ui.rc) return;
  ui.rc.c = c;
  for (const x of sheetEl()?.querySelectorAll('[data-act="rccat"]') || []) {
    x.classList.toggle('on', x.dataset.c === c);
    x.setAttribute('aria-pressed', x.dataset.c === c);
  }
}
function saveRc() {
  if (!ui.rc) return undefined;
  readRcForm();
  const f = ui.rc;
  const num = (x) => readNumber(String(x ?? ''));
  const a = readMoney(String(f.a ?? ''));
  const day = Math.round(num(f.day));
  const multi = f.k === 'inst' || f.k === 'gam';
  const cnt = Math.round(num(f.cnt));
  const pre = Math.round(num(f.pre)) || 0;
  const turn = Math.round(num(f.turn));
  if (!f.n) return toastErr('اكتب الاسم');
  if (!(a > 0) && (f.k !== 'inc' || String(f.a ?? '').trim())) return toastErr('اكتب المبلغ');
  if (!(day >= 1 && day <= 31)) return toastErr('اكتب يوم من ١ لـ ٣١');
  if (multi && (!(cnt >= 1) || !Number.isSafeInteger(Math.round(a * 100) * cnt))) return toastErr('اكتب عدد الشهور كلها');
  if (multi && (pre < 0 || pre >= cnt)) return toastErr('اللي اتدفع لازم يبقى أقل من عدد الشهور');
  const two = f.k === 'gam' && f.two;
  const turn2 = Math.round(num(f.turn2));
  if (f.k === 'gam' && !(turn >= 1 && turn <= cnt)) return toastErr(`دورك لازم يبقى من ١ لـ ${fmtNum(cnt)}`);
  if (two && !(turn2 > turn && turn2 <= cnt)) return toastErr(`القبضة التانية لازم تبقى بعد الأولى، ولحد الشهر ${fmtNum(cnt)}`);
  const item = {
    k: f.k, n: f.n, a, day,
    ...(f.c ? { c: f.c } : {}),
    ...(multi ? { cnt, pre } : {}),
    ...(f.k === 'gam' ? { turn } : {}),
    ...(two ? { turn2 } : {}),
  };
  if (f.id) {
    const old = findRc(f.id);
    if (!old) return undefined;
    // الحقول اللي مالهاش لازمة في النوع الجديد بتتشال (undefined = امسح)
    patchItem('recurring', f.id, { c: undefined, cnt: undefined, pre: undefined, turn: undefined, turn2: undefined, ...item });
  } else {
    addItem('recurring', { id: uid(), ...item, ym: state.today.slice(0, 7), at: Date.now() });
  }
  requestClose();
  return toast(f.id ? 'اتحفظ التعديل' : `اتضاف «${f.n}». في ميعاده هتلاقيه في «النهارده»`);
}
function deleteRc(id) {
  const r = removeItem('recurring', id);
  if (r) toast(`اتمسح «${r.item.n}»`, 'رجّع', () => restoreItem('recurring', r));
}
/** «نزل / اتدفع / قبضت» من «مستحق النهارده»: بيتسجل في النهارده بالمبلغ اللي في الخانة. */
function doRc(b) {
  const it = findRc(b.dataset.id);
  if (!it || state.cur !== state.today) return undefined;
  const inp = b.closest('.due-row')?.querySelector('input');
  const a = readMoney(inp?.value || '');
  if (!a || a <= 0) {
    toastErr('اكتب المبلغ');
    return inp?.focus();
  }
  const got = 'get' in b.dataset;
  const st = rcState(it, allDaysSync(), state.today);
  if (it.k !== 'inst' && !(got ? st.get : st.need)) return undefined; // اتسجّل خلاص، والزرار لسه ماتشالش
  if (it.k === 'inst') {
    if (!st.need || a > st.a) return toastErr(`المستحق للقسط ده ${fmtMoney(st.need ? st.a : 0)} ج`);
  }
  const field = RC_FIELD[it.k];
  const rec = it.k === 'inc' ? { a, w: it.n, c: it.c || INC_CATS[0], rc: it.id, ...acStamp(null) }
    : it.k === 'bill' ? { a, w: it.n, c: it.c || 'بيت', rc: it.id, ...acStamp(null) }
      : { rc: it.id, a, ...(got ? { got: true } : {}), ...acStamp(null) };
  const list = [...(state.day[field] || []), { id: uid(), ...rec }];
  if (field === 'exp') setMany({ exp: list, noSpend: '' });
  else setK(field, list);
  const verb = got ? 'قبضت' : { inc: 'نزل', bill: 'اتدفع', inst: 'اتدفع', gam: 'دفعت' }[it.k];
  const key = state.cur;
  return toast(`${verb} ${it.n}: ${fmtMoney(a)} ج`, 'رجّع', () => undoRc(it.id, got, key, list.at(-1).id));
}
/** بيشيل آخر تسجيل للبند في اليوم ده (key محفوظ وقت التسجيل). */
async function undoRc(id, got, key = state.today, movementId = null) {
  const it = findRc(id);
  if (!it) return;
  const field = RC_FIELD[it.k];
  const drop = (list) => {
    const cur = [...(list || [])];
    for (let i = cur.length - 1; i >= 0; i -= 1) {
      if (String(cur[i].rc) === String(id) && !!cur[i].got === !!got && (movementId == null || String(cur[i].id) === String(movementId))) {
        cur.splice(i, 1);
        break;
      }
    }
    return cur;
  };
  if (state.cur === key) setK(field, drop(state.day[field]));
  else {
    const data = await getDayData(key);
    await setManyOn(key, { [field]: drop(data[field]) }, { [field]: data[field] });
    await refreshAfterUndo();
  }
}

// ---------- المهام والأفكار ----------
function resolveTaskDue(when, customDate) {
  if (when === 'today') return state.today;
  if (when === 'tomorrow') return addDays(state.today, 1);
  if (when === 'date') return customDate || state.today;
  return '';
}

function addTaskFromForm(form, options, analysis) {
  if (options) {
    const targetId = addTask(form.querySelector('[data-role="flttitle"]').value.trim(), options);
    if (analysis) recordDecision(analysis, { kind: 'task', targetId });
    return targetId;
  }
  const inp = form.querySelector('[data-role="taskin"]');
  const v = inp.value.trim();
  if (!v) return inp.focus();
  refreshToday();
  const customDate = form.querySelector('[data-role="tdate"]')?.value || ui.tdate;
  const due = resolveTaskDue(ui.twhen, customDate);
  addTask(v, { pri: ui.tpri, due, goalId: ui.tgoal || '', cat: ui.tcat || '' });
  ui.tpri = false;
  inp.value = '';
  ui.drafts.taskin = '';
  updateView();
  return toast(ui.tgoal ? 'اتضافت واتربطت بالمشروع' : due === state.today ? 'اتضافت للنهارده' : due ? 'اتجدولت المهمة' : 'اتضافت لبعدين');
}

/** شاشة تعديل المهمة. ومع postpone (زرار «أجّلها» في المهمة المتأخرة) بتفتح على «بكرة»، والعنوان «أجّلها لإمتى؟». */
function openTaskEdit(id, { postpone = false } = {}) {
  const t = state.tasks.find((x) => String(x.id) === String(id));
  if (!t) return;
  refreshToday();
  const tom = addDays(state.today, 1);
  let when = 'later';
  if (postpone) when = 'tomorrow';
  else if (t.due && t.due <= state.today) when = 'today';
  else if (t.due === tom) when = 'tomorrow';
  else if (t.due) when = 'date';
  ui.te = { id: t.id, t: t.t, when, date: postpone ? tom : t.due || tom, pri: !!t.pri, cat: t.cat || '', goalId: t.goalId || '', postpone };
  ui.te.was = { t: t.t, due: t.due || '', pri: !!t.pri, cat: t.cat || '', goalId: t.goalId || '' };
  openSheet({ ...taskEditSheet(t, ui.te, state), draft: `task:${t.id}`, onClose: () => { ui.te = null; } });
}

function refreshTaskEditSheet() {
  const sh = sheetEl();
  if (!sh || !ui.te) return;
  for (const b of sh.querySelectorAll('[data-act="tewhen"]')) b.setAttribute('aria-pressed', b.dataset.v === ui.te.when);
  const dt = sh.querySelector('[data-role="tedate"]');
  if (dt) dt.hidden = ui.te.when !== 'date';
  sh.querySelector('[data-act="tepri"]')?.setAttribute('aria-pressed', !!ui.te.pri);
  for (const b of sh.querySelectorAll('[data-act="tecat"]')) b.setAttribute('aria-pressed', b.dataset.v === ui.te.cat);
  for (const b of sh.querySelectorAll('[data-act="tegoal"]')) b.setAttribute('aria-pressed', String(b.dataset.id) === String(ui.te.goalId));
}

/** الخانات اللي غيّرتها إنت بس. الباقي بيفضل زي ما هو دلوقتي، حتى لو اتعدّل من جهاز تاني والشاشة مفتوحة. */
const changedOnly = (was, now) => Object.fromEntries(Object.entries(now).filter(([k, v]) => (v || '') !== (was?.[k] || '')));

function saveTaskEdit() {
  if (!ui.te) return;
  if (!state.tasks.some((x) => String(x.id) === String(ui.te.id))) return toastErr('المهمة دي اتمسحت من جهاز تاني');
  const sh = sheetEl();
  const txt = (sh?.querySelector('[data-role="tetxt"]')?.value || '').trim();
  if (!txt) {
    toastErr('اكتب نص المهمة');
    sh?.querySelector('[data-role="tetxt"]')?.focus();
    return;
  }
  const customDate = sh?.querySelector('[data-role="tedate"]')?.value || ui.te.date;
  const due = resolveTaskDue(ui.te.when, customDate);
  const chk = due && due <= state.today ? canAddTodayTask(state.tasks, state.today, ui.te.id) : { ok: true };
  if (!chk.ok) {
    const tid = ui.te.id;
    patchItem('tasks', tid, changedOnly(ui.te.was, { t: txt, pri: !!ui.te.pri, cat: ui.te.cat || undefined, goalId: ui.te.goalId || undefined }));
    ui.te = null;
    ui.tswap = { id: tid, t: txt };
    openSheet({ ...taskLimitSheet(ui.tswap, chk.open), onClose: () => { ui.tswap = null; } });
    return;
  }
  patchItem('tasks', ui.te.id, changedOnly(ui.te.was, {
    t: txt, due, pri: !!ui.te.pri,
    cat: ui.te.cat || undefined,
    goalId: ui.te.goalId || undefined,
  }));
  requestClose();
  toast('اتحفظ تعديل المهمة');
}

/**
 * زرار «خلصت» في «الخطة» (.pd-btn): الخطوة بتختفي وبتيجي اللي بعدها مكانها. فدوستين ورا بعض = خطوة واحدة،
 * وبعدها «رجّع» في التنبيه (المربع اللي في صفحة المشروع بيفضل قدامك، فمش محتاجها).
 */
let lastDone = 0;
function tapTwice(el) {
  if (!el?.matches('.pd-btn')) return false;
  const was = lastDone;
  lastDone = performance.now();
  return was > 0 && lastDone - was < 700;
}
function toggleTask(id, el) {
  const t = state.tasks.find((x) => String(x.id) === id);
  if (!t || tapTwice(el)) return;
  refreshToday();
  haptic(t.done ? 'tap' : 'done');
  const open = { done: false, dAt: undefined, dDay: undefined };
  earn(el, () => patchItem('tasks', id, t.done ? open : { done: true, dAt: Date.now(), dDay: state.today }));
  if (el?.matches('.pd-btn')) toast(`خلصت «${t.t}»`, 'رجّع', () => patchItem('tasks', id, open));
}
function moveTask(id) {
  const t = state.tasks.find((x) => String(x.id) === id);
  if (!t) return;
  refreshToday();
  const inToday = t.due && t.due <= state.today;
  patchItem('tasks', id, { due: inToday ? '' : state.today });
  toast(inToday ? 'اتنقلت لبعدين' : 'اتنقلت للنهارده');
}
function deleteItem(name, id) {
  const r = removeItem(name, id);
  if (r) toast(name === 'tasks' ? 'اتمسحت المهمة' : 'اتمسحت الفكرة', 'رجّع', () => restoreItem(name, r));
}
function addIdeaFromForm(form, text) {
  const inp = form?.querySelector('[data-role="ideain"]');
  const v = (text ?? inp?.value ?? '').trim();
  if (!v) return inp?.focus();
  const id = addIdea(v, ui.icat);
  if (inp) {
    inp.value = '';
    ui.drafts.ideain = '';
  }
  toast('الفكرة اتحفظت');
  return id;
}
function openIdeaEdit(id) {
  const it = state.ideas.find((x) => String(x.id) === String(id));
  if (!it) return;
  ui.ie = { id: it.id, t: it.t, c: it.c, was: { t: it.t, c: it.c } };
  openSheet({ ...ideaEditSheet(it, ui.ie, state), draft: `idea:${it.id}`, onClose: () => { ui.ie = null; } });
}
function saveIdeaEdit() {
  if (!ui.ie) return;
  if (!state.ideas.some((x) => String(x.id) === String(ui.ie.id))) return toastErr('الفكرة دي اتمسحت من جهاز تاني');
  const sh = sheetEl();
  const txt = (sh?.querySelector('[data-role="ietxt"]')?.value || '').trim();
  if (!txt) {
    toastErr('اكتب نص الفكرة');
    sh?.querySelector('[data-role="ietxt"]')?.focus();
    return;
  }
  patchItem('ideas', ui.ie.id, changedOnly(ui.ie.was, { t: txt, c: ui.ie.c }));
  requestClose();
  toast('اتحفظ تعديل الفكرة');
}
/** أزرار شاشة الفكرة بتشتغل على اللي قدامك: لو عدّلت النص أو التصنيف، التعديل بيتحفظ الأول. false = النص فاضي. */
function keepIdeaEdit(id) {
  if (!ui.ie || String(ui.ie.id) !== String(id)) return true;
  const box = sheetEl()?.querySelector('[data-role="ietxt"]');
  const t = (box?.value || '').trim();
  if (!t) { toastErr('اكتب نص الفكرة'); box?.focus(); return false; }
  const diff = changedOnly(ui.ie.was, { t, c: ui.ie.c });
  if (Object.keys(diff).length) patchItem('ideas', id, diff);
  ui.ie.was = { t, c: ui.ie.c };
  return true;
}
function ideaToTask(id) {
  if (!keepIdeaEdit(id)) return;
  const it = state.ideas.find((x) => String(x.id) === String(id));
  if (!it) return;
  refreshToday();
  const txt = it.t.replace(/\s+/g, ' ').trim().slice(0, 140);
  if (tryAddTodayTask(txt, { goalId: sysNow().activeProject?.id || '' })) {
    if (ui.ie) requestClose();
    toast('اتحولت لمهمة في النهارده ✓');
  }
}

// ---------- الإعدادات ومقاييسي ----------
const findMetric = (id) => state.metrics.find((x) => String(x.id) === String(id));

function openSettings(focusAcc = null) {
  ui.mf = null;
  ui.pf = null;
  ui.pdet = null;
  ui.hbf = null;
  ui.tcf = null;
  if (focusAcc) ui.accOpen = new Set([focusAcc]);
  openSheet(settingsSheet());
  updateSettings(sheetEl(), state, ui, sx());
  refreshPushUi();
  if (focusAcc) showAcc(focusAcc);
}

/** بعد ما ليست تتفتح، الشاشة بتنزل لعنوانها: اللي كانت مفتوحة فوقها اتقفلت، فمكانها اتحرك. */
function showAcc(id) {
  const h = sheetEl()?.querySelector(`.sacc-h[data-v="${id}"]`);
  if (!h) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => h.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }));
}

function openMetricForm(id) {
  const m = id ? findMetric(id) : null;
  ui.mfFrom = sheetEl()?.querySelector('[data-out="sroot"]') ? 'settings' : null;
  ui.mf = m
    ? { id: m.id, n: m.n, t: m.t, u: m.u || '', a: m.a, w: m.w || 'day', newArea: false }
    : { n: '', t: 'count', u: '', a: AREAS[0], w: 'day', newArea: false };
  openSheet({ ...metricForm(ui.mf, state), draft: `metric:${id || 'new'}`, onClose: () => { ui.mf = null; } });
  updateMetricForm(sheetEl(), ui.mf, state);
}
function afterMetricForm() {
  if (ui.mfFrom === 'settings') openSettings('metrics');
  else requestClose();
}
function saveMetric() {
  const f = ui.mf;
  const n = f.n.trim();
  if (!n) {
    toastErr('اكتب اسم المقياس');
    return sheetEl()?.querySelector('[data-role="mname"]').focus();
  }
  const a = f.a.trim() || AREAS[0];
  const u = f.t === 'count' || f.t === 'num' ? f.u.trim() : '';
  if (f.id) {
    patchItem('metrics', f.id, { n, t: f.t, u: u || undefined, a, w: f.w });
    toast('اتحفظ التعديل');
  } else {
    addItem('metrics', { id: uid(), n, t: f.t, ...(u ? { u } : {}), a, w: f.w, on: true, at: Date.now() });
    toast(`اتضاف "${n}" لمقاييسي`);
  }
  return afterMetricForm();
}
function deleteMetric() {
  const r = removeItem('metrics', ui.mf.id);
  afterMetricForm();
  if (r) toast(`اتمسح "${r.item.n}"`, 'رجّع', () => restoreItem('metrics', r));
}

// ---------- إدارة العادات (بيتها «الخطة») ومجالات الوقت (في الإعدادات) ----------
function openHabitForm(k) {
  const h = k ? state.settings.habits.find((x) => x.k === k) : null;
  // من «مواعيد تذكير العادات» في الإعدادات: بعد الحفظ نرجع للإعدادات (زي فورم المقياس)
  ui.hbfFrom = sheetEl()?.querySelector('[data-out="sroot"]') ? 'settings' : null;
  ui.hbf = h
    ? { origK: h.k, n: h.n, g: h.g, numU: h.numU || '', rem: h.rem || '' }
    : { origK: '', n: '', g: activeLifeAreas(state.settings)[0]?.id || 'deen', numU: '', rem: '' };
  openSheet({ ...habitFormSheet(ui.hbf, state), draft: `habit:${k || 'new'}`, onClose: () => { ui.hbf = null; } });
}
function saveHabitForm() {
  const f = ui.hbf;
  if (!f) return;
  const sh = sheetEl();
  const n = (sh?.querySelector('[data-role="hfname"]')?.value ?? f.n ?? '').trim();
  if (!n) {
    toastErr('اكتب اسم العادة');
    sh?.querySelector('[data-role="hfname"]')?.focus();
    return;
  }
  const numU = (sh?.querySelector('[data-role="hfunit"]')?.value ?? f.numU ?? '').trim();
  const rem = (sh?.querySelector('[data-role="hfrem"]')?.value ?? f.rem ?? '').trim();
  const list = structuredClone(state.settings.habits);
  if (f.origK) {
    const it = list.find((x) => x.k === f.origK);
    if (it) {
      it.n = n;
      it.g = f.g;
      if (numU) {
        it.numU = numU;
        if (!it.numK) it.numK = `hn_${it.k}`;
      } else if (!it.workout) {
        delete it.numU;
        delete it.numK;
      }
      if (rem) it.rem = rem;
      else delete it.rem;
    }
    patchSettings({ habits: list });
    toast('اتحفظ تعديل العادة ✓');
  } else {
    const k = `h_${uid().slice(-5)}`;
    list.push({ k, n, g: f.g, on: true, ...(numU ? { numK: `hn_${k}`, numU } : {}), ...(rem ? { rem } : {}) });
    patchSettings({ habits: list });
    toast(`اتضافت عادة «${n}»`);
  }
  afterHabitForm();
}
function afterHabitForm() {
  if (ui.hbfFrom === 'settings') openSettings('notify');
  else requestClose();
}
function deleteHabitForm() {
  if (!ui.hbf?.origK) return;
  const before = structuredClone(state.settings.habits);
  const next = before.filter((x) => x.k !== ui.hbf.origK);
  if (!next.length) return toastErr('لازم تفضل عادة واحدة على الأقل');
  patchSettings({ habits: next });
  afterHabitForm();
  return toast('اتمسحت العادة', 'رجّع', () => patchSettings({ habits: before }));
}
// «جمّد» من جوه شاشة تعديل العادة (اتشال من الـ chip نفسها في الخطة)
function freezeHabitForm() {
  const k = ui.hbf?.origK;
  if (!k) return;
  setHabitActive(k, false);
  afterHabitForm();
}

function openTimeCatForm(id) {
  const c = id ? state.settings.timeCats.find((x) => x.id === id) : null;
  ui.tcf = c
    ? { origId: c.id, name: c.name, icon: c.icon || 'target', color: c.color || c.id, custom: !!c.custom }
    : { origId: '', name: '', icon: 'target', color: 'learn', custom: true };
  openSheet({ ...timeCatFormSheet(ui.tcf, state.settings.timeCats), draft: `tcat:${id || 'new'}`, onClose: () => { ui.tcf = null; } });
}
function saveTimeCatForm() {
  const f = ui.tcf;
  if (!f) return;
  const sh = sheetEl();
  const name = (sh?.querySelector('[data-role="tcfname"]')?.value || '').trim();
  if (!name) {
    toastErr('اكتب اسم المجال');
    sh?.querySelector('[data-role="tcfname"]')?.focus();
    return;
  }
  const list = structuredClone(state.settings.timeCats);
  if (f.origId) {
    const it = list.find((x) => x.id === f.origId);
    if (it) Object.assign(it, { name, icon: f.icon, color: f.color });
  } else {
    list.push({ id: `tc_${uid().slice(-5)}`, name, icon: f.icon, color: f.color, on: true, custom: true });
  }
  patchSettings({ timeCats: list });
  toast('اتحفظ مجال الوقت');
  openSettings('cats');
}
/**
 * دمج المجال المفتوح في مجال تاني: كل أنصاص ساعاته في كل الأيام تتنقل، وبعدها يتمسح من الإعدادات.
 * «رجّع» بيرجّع ساعات كل يوم زي ما كانت، والمجال نفسه.
 */
async function mergeTimeCatForm() {
  const f = ui.tcf;
  if (!f?.origId || !f.custom) return undefined;
  const target = state.settings.timeCats.find((x) => x.id === f.mergeTo);
  if (!target) return toastErr('اختار المجال اللي هتدمج فيه');
  const from = f.origId;
  const catsBefore = structuredClone(state.settings.timeCats);
  if (!await flush()) return;
  let days;
  try { days = await allDays({ checked: true }); }
  catch { return toastErr('تعذّر قراءة الأيام. مفيش حاجة اتدمجت.'); }
  const changes = [];
  let n = 0;
  for (const { key, data } of days) {
    const r = mergeCatHrs(data.hrs, from, target.id);
    if (!r) continue;
    changes.push({ key, before: data.hrs, after: r.hrs });
    n += r.n;
  }
  try {
    if (!await saveCategoryHours(changes, catsBefore.filter(x => x.id !== from))) return;
  } catch { return toastErr('فيه تعديلات جديدة. جرّب الدمج تاني.'); }
  if (ui.tbrush === from) ui.tbrush = target.id; // الفرشاة مابتفضلش على مجال اتمسح
  openSettings('cats');
  refreshDaysCache();
  const hrsTxt = n ? `${fmtHours(n / 2)} في ${fmtDays(changes.length)}` : 'مفيش ساعات';
  return toast(`اتدمج «${f.name}» في «${target.name}»: ${hrsTxt}`, 'رجّع', async () => {
    if (!await flush()) return;
    const days = new Map((await allDays({ checked: true })).map(d => [d.key, d.data]));
    const reverse = [];
    for (const { key, before, after } of changes) {
      const current = days.get(key)?.hrs;
      const restored = undoHours(before, after, current || {});
      if (!restored) return toastErr('الساعات اتعدّلت بعد الدمج، ماقدرناش نرجّعها');
      reverse.push({ key, before: current, after: restored });
    }
    const cats = [...state.settings.timeCats];
    const index = catsBefore.findIndex(c => c.id === from);
    if (index >= 0 && !cats.some(c => c.id === from)) cats.splice(index, 0, catsBefore[index]);
    if (await saveCategoryHours(reverse, cats)) await refreshAfterUndo();
  });
}
function deleteTimeCatForm() {
  if (!ui.tcf?.origId) return;
  const before = structuredClone(state.settings.timeCats);
  patchSettings({ timeCats: before.filter((x) => x.id !== ui.tcf.origId) });
  if (ui.tbrush === ui.tcf?.origId) ui.tbrush = activeTimeCats(state.settings)[1]?.id || 'work';
  openSettings('cats');
  toast('اتمسح المجال', 'رجّع', () => patchSettings({ timeCats: before }));
}

// ---------- الفترات وتحدّي الفترة ----------
const findPeriod = (id) => state.periods.find((x) => String(x.id) === String(id));

function openPeriodDetail(id) {
  const p = findPeriod(id);
  if (!p) return;
  ui.pdet = p.id;
  ui.pf = null;
  openSheet({ ...periodDetailSheet(p), onClose: () => { ui.pdet = null; } });
  const ev = evalPeriodGoal(p, { days: allDaysSync(), metrics: state.metrics, goals: state.goals, tasks: state.tasks, today: state.today, settings: state.settings });
  updatePeriodDetail(sheetEl(), p, ev, state);
}

/** المشاريع الشغّالة بنفس ترتيب «الخطة»: اختيارات تحدّي الفترة من نوع «مشروع». */
function activeProjectOpts() {
  const sys = sysNow();
  return (sys.activeChain ? [sys.activeChain, ...sys.extraActiveProjects] : []).map(({ project: p }) => ({ id: String(p.id), t: p.t }));
}
function defaultPeriodSource(kind) {
  // المشروع بيتقاس من مشروع شغّال في «الخطة» (2026-12-08)، ولو مفيش: ساعات الشغل
  if (kind === 'project') {
    const first = activeProjectOpts()[0];
    return first ? `goal:${first.id}` : 'work';
  }
  return 'manual';
}
function defaultPeriodUnit(kind, src) {
  if (kind === 'build') return 'يوم';
  if (kind === 'quit') return 'يوم نضيف';
  if (kind === 'project') return src === 'steps' || src.startsWith('goal:') ? 'خطوة' : src === 'work' || src.startsWith('proj:') ? 'ساعة' : 'وحدة';
  if (src === 'spend' || src === 'income') return 'ج';
  if (src === 'work') return 'ساعة';
  return '';
}

function openPeriodForm(id, prefill = null) {
  refreshToday();
  const p = id ? findPeriod(id) : null;
  const g = p?.goal || null;
  const len = p ? 0 : 11;
  const from = p ? p.from : state.today;
  const to = p ? p.to : addDays(state.today, len - 1);
  const projOpts = activeProjectOpts();
  // فترة جديدة: التحدّي الافتراضي مشروع من الشغّالين، ولو مفيش مشاريع: عادة زي الأول
  const gKind = g?.kind || prefill?.gKind || (projOpts.length ? 'project' : 'build');
  const gSource = g?.source || defaultPeriodSource(gKind);
  const daysLen = Math.max(1, Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 864e5) + 1);
  ui.pdet = null;
  ui.pf = {
    id: p?.id || null,
    len,
    from,
    to,
    name: p?.name || prefill?.name || '',
    gTitle: g?.title || prefill?.gTitle || '',
    gKind,
    gSource,
    gDir: g?.dir || 'min',
    gTarget: g?.target != null ? String(g.target) : String(Math.max(1, Math.round(daysLen * 0.8))),
    gUnit: g?.unit ?? defaultPeriodUnit(gKind, gSource),
    gStepsText: Array.isArray(g?.steps) ? g.steps.map((x) => x.t).join('\n') : '',
    // فترة قديمة ليها خطوات خاصة بيها: الاختيار ده بيفضل ظاهر ليها بس
    hadSteps: g?.source === 'steps',
    projOpts,
    fromBacklogId: prefill?.fromBacklogId || null,
    fromReview: !!prefill?.fromReview,
  };
  openSheet({
    ...periodFormSheet(ui.pf),
    draft: `period:${id || 'new'}`,
    onClose: () => {
      ui.pf = null;
      if (ui.rev && !ui.rev._handoff) ui.rev = null;
    },
  });
  updatePeriodForm(sheetEl(), ui.pf, state);
}

function savePeriodForm() {
  const f = ui.pf;
  if (!f) return;
  const sh = sheetEl();
  const from = (sh?.querySelector('[data-role="pffrom"]')?.value || f.from || '').trim();
  const to = (sh?.querySelector('[data-role="pfto"]')?.value || f.to || '').trim();
  if (!from || !to || from > to) {
    toastErr('تاريخ البداية لازم يبقى قبل النهاية');
    return;
  }
  // فترتين على نفس اليوم: واحدة منهم بس بتبان. الفترة الشغّالة اللي بدأت قبلها بتتقفل لوحدها تحت
  const old = f.id ? findPeriod(f.id) : null;
  const closing = f.id ? null : periodOf(state.periods, from);
  const clash = old && old.from === from && old.to === to ? null
    : periodOverlap(state.periods.filter((x) => !(closing && x.id === closing.id && x.from < from)), { id: f.id, from, to });
  if (clash) {
    toastErr(`الأيام دي داخلة في فترة تانية (${periodLabel(clash)}). غيّر التاريخ، أو عدّل الفترة دي نفسها`);
    return;
  }
  const name = (sh?.querySelector('[data-role="pfname"]')?.value ?? f.name ?? '').trim();
  // تحدّي «مشروع»: اسمه هو اسم المشروع، ومالوش رقم مستهدف (بيتقاس من خطوات المشروع نفسه)
  const isProj = f.gKind === 'project' && String(f.gSource || '').startsWith('goal:');
  const proj = isProj ? (state.goals || []).find((x) => String(x.id) === f.gSource.slice(5)) : null;
  const gTitle = isProj
    ? (proj?.t || '').trim()
    : (sh?.querySelector('[data-role="pgtitle"]')?.value ?? f.gTitle ?? '').trim();

  let goal;
  if (gTitle) {
    const old = f.id ? findPeriod(f.id)?.goal : null;
    const isSteps = f.gKind === 'project' && f.gSource === 'steps';
    const noNums = isSteps || isProj;
    const tVal = noNums ? 0 : readNumber(sh?.querySelector('[data-role="pgtarget"]')?.value ?? f.gTarget);
    if (!noNums && (!tVal || tVal <= 0)) {
      toastErr('اكتب الرقم المستهدف لنجاح الفترة');
      sh?.querySelector('[data-role="pgtarget"]')?.focus();
      return;
    }
    const unit = isSteps ? 'خطوة' : ((sh?.querySelector('[data-role="pgunit"]')?.value ?? f.gUnit ?? '').trim() || defaultPeriodUnit(f.gKind, f.gSource));
    const steps = isSteps
      ? (f.id && Array.isArray(old?.steps)
        ? old.steps
        : (sh?.querySelector('[data-role="pgsteps"]')?.value ?? f.gStepsText ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((t) => ({ id: uid(), t, done: false })))
      : undefined;
    goal = {
      title: gTitle,
      kind: f.gKind,
      source: f.gSource,
      ...(f.gKind === 'target' ? { dir: f.gDir === 'max' ? 'max' : 'min' } : {}),
      ...(isSteps ? { steps } : isProj ? {} : { target: tVal, unit }),
      ...(old?.log ? { log: old.log } : {}),
      ...(old?.val != null ? { val: old.val } : {}),
    };
  }

  if (f.id) {
    patchItem('periods', f.id, { from, to, name: name || undefined, goal: goal || undefined });
    toast('اتحفظت الفترة');
    openPeriodDetail(f.id);
    return;
  }

  const cur = periodOf(state.periods, from);
  const previousEnd = cur?.to;
  if (cur && cur.from < from) patchItem('periods', cur.id, { to: addDays(from, -1) });
  const p = newPeriod(from, 1, { to, ...(name ? { name } : {}), ...(goal ? { goal } : {}) });
  addItem('periods', p);
  const backlog = f.fromBacklogId && removeItem('goals', f.fromBacklogId);
  if (f.fromReview && ui.rev) {
    ui.rev.stats.period += 1;
    ui.rev.i += 1;
    ui.rev._handoff = true;
    showReviewStep();
    ui.rev._handoff = false;
    toast(`بدأت فترة جديدة بالهدف «${gTitle || name || periodLabel(p)}»`);
    return;
  }
  requestClose();
  toast(`بدأت فترة جديدة: ${name || periodLabel(p)}`, 'رجّع', () => {
    removeItem('periods', p.id);
    if (cur && cur.from < from && cur.to === addDays(from, -1)) patchItem('periods', cur.id, { to: previousEnd });
    if (backlog) restoreItem('goals', backlog);
  });
}

function deletePeriod(id) {
  const r = removeItem('periods', id);
  if (!r) return;
  requestClose();
  toast('اتمسحت الفترة', 'رجّع', () => restoreItem('periods', r));
}

function logPeriodGoalDay(pid, rawVal) {
  const p = findPeriod(pid);
  if (!p?.goal) return;
  refreshToday();
  const log = { ...(p.goal.log || {}) };
  if (rawVal === '') delete log[state.today];
  else log[state.today] = +rawVal;
  patchItem('periods', pid, { goal: { ...p.goal, log } });
}

function adjustPeriodGoalVal(pid, delta) {
  const p = findPeriod(pid);
  if (!p?.goal) return;
  const val = Math.max(0, (+p.goal.val || 0) + delta);
  patchItem('periods', pid, { goal: { ...p.goal, val } });
}

function togglePeriodStep(pid, sid) {
  const p = findPeriod(pid);
  if (!p?.goal || !Array.isArray(p.goal.steps)) return;
  const steps = p.goal.steps.map((x) => (String(x.id) === String(sid) ? { ...x, done: !x.done } : x));
  patchItem('periods', pid, { goal: { ...p.goal, steps } });
}

function deletePeriodStep(pid, sid) {
  const p = findPeriod(pid);
  if (!p?.goal || !Array.isArray(p.goal.steps)) return;
  const i = p.goal.steps.findIndex((x) => String(x.id) === String(sid));
  if (i < 0) return;
  const gone = p.goal.steps[i];
  patchItem('periods', pid, { goal: { ...p.goal, steps: p.goal.steps.filter((x) => x !== gone) } });
  toast('اتمسحت الخطوة', 'رجّع', () => {
    const goal = findPeriod(pid)?.goal;
    if (goal) patchItem('periods', pid, { goal: { ...goal, steps: putBack(goal.steps, gone, i) } });
  });
}

function addPeriodStep(form) {
  const pid = form.dataset.pid;
  const inp = form.querySelector('[data-role="pgstepin"]');
  const v = inp.value.trim();
  if (!v) return inp.focus();
  const p = findPeriod(pid);
  if (!p?.goal) return undefined;
  const steps = [...(p.goal.steps || []), { id: uid(), t: v, done: false }];
  inp.value = '';
  patchItem('periods', pid, { goal: { ...p.goal, steps } });
  return toast('اتضافت الخطوة');
}

// ---------- النسخة الاحتياطية ----------
async function doExport() {
  try {
    const r = await exportFile();
    if (r.how === 'download') toast(`اتنزّل ملف فيه ${fmtNum(r.count)} مستند`);
    else if (r.how === 'share') toast('اتعمل الملف');
  } catch {
    toastErr('التصدير ماشتغلش، جرّب تاني');
  }
}
async function doImport(input) {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const r = await importFile(file, ({ count, added, balances, financial, older, skipped }) => {
      const lines = [`مستندات جديدة ${fmtNum(added)}، وتعديل ${fmtNum(count - added)} من الموجود.`];
      if (financial.length) {
        const names = { accounts: 'الحسابات', debts: 'الديون', savings: 'التحويش', recurring: 'الثابت' };
        const labels = financial.slice(0, 6).map(id => names[id.slice(5)] || id.slice(4));
        lines.push(`التغييرات المالية في ${fmtNum(financial.length)} مستند، منها ${labels.join('، ')}.`);
        for (const { name, before, after } of balances) {
          lines.push(`رصيد «${name}» من ${fmtMoney(before)} إلى ${fmtMoney(after)} ج.`);
        }
        if (older) lines.push(`فيه ${fmtNum(older)} مستند مالي مش أحدث من الموجود. الدمج ممكن يرجّع حركات مسحتها.`);
      }
      if (skipped) lines.push(`هنتخطى ${fmtNum(skipped)} مستند محلي أو غير معروف.`);
      return confirm([...lines, 'تكمّل الاستيراد؟'].join('\n'));
    });
    if (r.cancelled) return toast('اتلغى الاستيراد');
    await refreshDaysCache();
    const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${fmtNum(n)} ${n <= 10 ? few : many}`);
    const parts = [];
    if (r.days) parts.push(count(r.days, 'يوم واحد', 'يومين', 'أيام', 'يوم'));
    if (r.lists) parts.push(count(r.lists, 'قايمة واحدة', 'قايمتين', 'قوايم', 'قايمة'));
    const summary = parts.length ? `اتدمج: ${parts.join(' و')}` : 'مفيش بيانات جديدة اتضافت';
    if (r.skipped) toastErr(`${summary}. اتخطّينا ${fmtNum(r.skipped)} مستند محلي أو غير معروف من ${fmtNum(r.total)}`);
    else toast(summary);
  } catch (e) {
    toastErr(e.message || 'الاستيراد ماشتغلش');
  }
}

// ---------- دخول المزامنة ----------
function loginError(e) {
  const t = `${e.code} ${e.message}`.toLowerCase();
  if (e instanceof TypeError) return 'مفيش نت';
  if (e.code === 'confirm_on') return 'الحساب اتعمل بس محتاج تأكيد بالإيميل. اقفل "Confirm email" في Supabase (README) وادخل تاني';
  if (t.includes('invalid') && t.includes('credential')) return 'الإيميل أو الباسورد غلط';
  if (t.includes('already') || t.includes('exists')) return 'الإيميل ده عليه حساب بالفعل، دوس "دخول"';
  if (t.includes('signup') && (t.includes('disabled') || t.includes('not allowed'))) return 'عمل الحسابات مقفول في المشروع، دوس "دخول"';
  if (t.includes('password')) return 'الباسورد ضعيف، خليه ٨ حروف على الأقل وفيه أرقام';
  if (e.status === 429) return 'محاولات كتير، استنى شوية وجرّب تاني';
  return 'حصلت مشكلة، جرّب تاني';
}
function reviewSyncConflict() {
  const conflict = syncInfo.conflict;
  if (!conflict) return;
  const { local, remote } = conflict;
  const preview = (label, data) => `<details><summary>${label}</summary><pre dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(data, null, 2))}</pre></details>`;
  openSheet({
    label: 'مراجعة تعارض المزامنة', head: '<h2>راجع النسختين</h2>',
    body: `<p>في تعديل مختلف في <bdi>${esc(local.id)}</bdi>. اختيارك هيستبدل النسخة التانية للمستند ده بالكامل. تقدر تقفل وترجع بعدين.</p>
      ${preview('نسخة الجهاز', local.data)}${preview('نسخة الخادم', remote.data)}
      <button type="button" data-copy-conflict>نزّل النسختين للمراجعة</button>`,
    foot: '<button type="button" data-pick="local">استخدم نسخة الجهاز</button><button type="button" data-pick="remote">استخدم نسخة الخادم</button>',
  });
  const sheet = sheetEl();
  sheet.querySelector('[data-copy-conflict]').onclick = () => {
    const copy = { id: local.id, local: local.data, remote: remote.data };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' }));
    a.download = 'waraqa-conflict-' + local.id.replace('/', '-') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  for (const button of sheet.querySelectorAll('[data-pick]')) button.onclick = async () => {
    if (!confirm(button.textContent + ' واستبدال النسخة التانية بالكامل؟')) return;
    try {
      const result = await resolveConflict(conflict, button.dataset.pick === 'remote');
      if (sheetEl() === sheet) openSettings('sync');
      if (result !== 'ok') toastErr('راجع حالة المزامنة، لسه ماكملتش');
    } catch (e) { toastErr(e.message); }
  };
}

async function login(form, isNew) {
  const email = form.querySelector('[data-role="semail"]').value.trim();
  const pass = form.querySelector('[data-role="spass"]').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toastErr('اكتب إيميل صحيح');
  if (pass.length < (isNew ? 8 : 1)) return toastErr(isNew ? 'الباسورد ٨ حروف على الأقل' : 'اكتب الباسورد');
  try {
    toast(isNew ? 'بيعمل الحساب…' : 'بيدخل…');
    const result = await (isNew ? signUp : signIn)(email, pass);
    if (result !== 'signedout') await resumeLocalNotifications();
    refreshPushUi();
    ui.sf = { email: '' };
    updateSettings(sheetEl(), state, ui, sx());
    if (result === 'ok') return toast(isNew ? 'الحساب اتعمل، والمزامنة اكتملت' : 'دخلت، والمزامنة اكتملت');
    const reason = {
      offline: 'مفيش نت. بياناتك على الجهاز، وجرب المزامنة لما النت يرجع',
      capped: 'وصلت لحد الطلبات المحلي النهارده. البيانات لسه على الجهاز',
      error: `المزامنة ماكملتش: ${syncInfo.error || 'جرّب تاني'}`,
      signedout: 'الجلسة انتهت. ادخل تاني',
    }[result] || 'المزامنة ماكملتش. جرّب تاني';
    return toastErr(`${isNew ? 'الحساب اتعمل' : 'دخلت'}، لكن ${reason}`);
  } catch (e) {
    return toastErr(loginError(e));
  }
}

// ---------- تقرير الذكاء الاصطناعي ----------
function openAi(kind) {
  if (state.day[AI_FIELD[kind]]?.t) return openSheet(aiSheet(kind, state));
  return previewReport(kind);
}
let reportPreview = null;
async function previewReport(kind) {
  if (state.aiBusy) return;
  if (!configured()) return toastErr(aiError({ code: 'off' }));
  if (state.sync === 'signedout') return toastErr(aiError({ signedOut: true }));
  try {
    const key = state.cur;
    const digest = await buildDigest(kind, key);
    if (state.cur !== key) return;
    reportPreview = { kind, key };
    openSheet(aiPreviewSheet(kind, digest));
  } catch (e) { toastErr(aiError(e)); }
}
async function makeReport(kind) {
  if (state.aiBusy || reportPreview?.kind !== kind || reportPreview.key !== state.cur) return undefined;
  const digest = sheetEl()?.querySelector('[data-role="aidigest"]')?.value;
  if (typeof digest !== 'string' || digest.trim().length < 10 || digest.length > 12000) return toastErr(aiError({ code: 'digest_size' }));
  const key = state.cur;
  state.aiBusy = kind;
  render();
  try {
    const r = await requestReport(kind, digest);
    reportPreview = null;
    toast(Number.isFinite(r.left) ? `التقرير جاهز، فاضلك ${fmtNum(r.left)} النهارده` : 'التقرير جاهز');
    const sh = sheetEl();
    if (state.cur === key && (!sh || sh.querySelector('[data-act="airegen"]') || sh.querySelector('[data-role="aidigest"]'))) openSheet(aiSheet(kind, state));
  } catch (e) {
    toastErr(aiError(e));
  } finally {
    state.aiBusy = null;
    render();
  }
  return undefined;
}

// ---------- تقرير الفترة (2026-12-21) ----------
// اختيار الفترة ← المراجعة (النص اللي هيتبعت بالحرف) ← الجزء أ يتحفظ ← انتظار حد الدقيقة ← الجزء ب.
// المستند list/jr… (أو local/jr…) جنب «اللي في بالي»، فبياخد نفس المزامنة والنسخة الاحتياطية.
let rrPick = null; // { from, to, days, firstDay }
let rrReview = null; // { from, to, n, built }
let rrBusy = null; // { id, stage, until }
let rrTimer = 0;
let rrSeq = 0; // آخر مرة النص اتبنى: القديم اللي يوصل متأخر بيترمي

const rrDoc = (id) => journal.reports.find(d => d.id === id) || null;
const rrOpenId = () => sheetEl()?.querySelector('[data-rrdoc]')?.dataset.rrdoc || '';
const rrState = (doc) => ({ busy: rrBusy, canTomorrow: doc?.data.to === state.today });

/** يرسم التقرير تاني من غير ما الشاشة ترجع لأولها. */
function redrawReport(id, force = false) {
  const sh = sheetEl();
  const doc = rrDoc(id);
  if (!doc || !sh || (!force && rrOpenId() !== id && !sh.querySelector('[data-rrwaiting]'))) return;
  const top = sh.querySelector('.sh-body')?.scrollTop || 0;
  openSheet(reportSheet(doc, rrState(doc)));
  const body = sheetEl()?.querySelector('.sh-body');
  if (body && rrOpenId() === id) body.scrollTop = top;
}

async function rrReady() {
  if (!configured()) return toastErr(aiError({ code: 'off' })), false;
  if (state.sync === 'signedout') return toastErr(aiError({ signedOut: true })), false;
  if (!journal.ready && !(await refreshJournal())) return false;
  refreshToday();
  if (await flush() === false) return toastErr(aiError({ code: 'storage' })), false;
  return true;
}

/** كل الأيام للتقرير، أو null (ورسالة) لو التخزين مش بيتقري: أحسن من تقرير عن أيام ناقصة. */
async function rrDays() {
  try {
    return await allDays({ checked: true });
  } catch {
    toastErr(aiError({ code: 'storage' }));
    return null;
  }
}

async function openRangePick(from = '', to = '') {
  if (!await rrReady()) return;
  const days = await rrDays();
  if (!days) return;
  const presets = rangePresets(state.today);
  const last3 = presets.find(p => p.id === 'last3');
  rrPick = { from: from || rrPick?.from || last3.from, to: to || rrPick?.to || last3.to, days, firstDay: firstLogged(days) };
  const check = validRange(rrPick.from, rrPick.to, { today: state.today, firstDay: rrPick.firstDay });
  openSheet(rangePickSheet({
    presets, from: rrPick.from, to: rrPick.to, today: state.today, firstDay: rrPick.firstDay, check,
    logged: check.ok ? countLogged(days, check.from, check.to) : 0,
  }));
}

function updateRangePick() {
  const sh = sheetEl();
  if (!sh || !rrPick) return;
  rrPick.from = sh.querySelector('[data-role="rrfrom"]')?.value || '';
  rrPick.to = sh.querySelector('[data-role="rrto"]')?.value || '';
  const check = validRange(rrPick.from, rrPick.to, { today: state.today, firstDay: rrPick.firstDay });
  const line = sh.querySelector('[data-rrcount]');
  if (line) line.textContent = rangeCountLine(check, check.ok ? countLogged(rrPick.days, check.from, check.to) : 0);
  const next = sh.querySelector('[data-act="rrnext"]');
  if (next) next.disabled = !check.ok;
  for (const b of sh.querySelectorAll('[data-act="rrpreset"]')) b.setAttribute('aria-pressed', String(b.dataset.from === rrPick.from && b.dataset.to === rrPick.to));
}

/** النص اللي هيتبعت: «ملفي» (اللي كتبته، واللي وافقت إنه يتفتكر، والمحسوب) + الأدلة. */
function rangeDigest(from, to, days, include) {
  const { settings, goals, tasks, periods, metrics, today } = state;
  const profile = profileText(journal.profile?.data, memoryItems(), computedProfileLines({ settings, goals, tasks, periods, metrics, days, today }));
  const last = journal.reports.find(r => r.data.parts?.a?.result && r.data.parts.a.result.safety !== 'risk');
  return buildRangeDigest({
    from, to, today, days, tasks, goals, periods, metrics, settings, profile, include, profileWritten: profileFilled(journal.profile?.data),
    journal: { summaries: approvedSummaries(journal.analyses) }, lastReport: lastReportOf(last),
  });
}

/** carry: { box, built } لما بتغيّر مربع: تعديلاتك بتتنقل للنص الجديد، ولو الشاشة اتقفلت أو غيّرت تاني النتيجة دي بتترمي. */
async function openRangeReview(from, to, include = {}, carry = null) {
  const seq = ++rrSeq;
  const stale = () => seq !== rrSeq || (carry && sheetEl()?.querySelector('[data-role="rrtext"]') !== carry.box);
  if (!await rrReady()) return;
  const days = await rrDays();
  if (!days || stale()) return;
  const check = validRange(from, to, { today: state.today, firstDay: firstLogged(days) });
  if (!check.ok) return toastErr(rangeCountLine(check, 0));
  const built = rangeDigest(check.from, check.to, days, include);
  rrPick = { ...rrPick, from: check.from, to: check.to, days, firstDay: firstLogged(days) };
  rrReview = { from: check.from, to: check.to, n: check.n, built };
  const text = carry ? carryEdits(carry.built, carry.box.value, built.text) : built.text;
  openSheet(rangeReviewSheet({ from: check.from, to: check.to, n: check.n, text, meta: { ...built.meta, chars: text.length, tokens: estTokens(text) } }));
}

async function rangeIncludeChanged() {
  const sh = sheetEl();
  if (!sh || !rrReview) return;
  const include = Object.fromEntries([...sh.querySelectorAll('[data-role="rrinc"]')].map(el => [el.value, el.checked]));
  // الإرسال مقفول لحد ما النص الجديد يجهز، عشان اللي قفلته دلوقتي مايتبعتش من النص القديم
  const send = sh.querySelector('[data-act="rrsend"]');
  if (send) send.disabled = true;
  await openRangeReview(rrReview.from, rrReview.to, include, { box: sh.querySelector('[data-role="rrtext"]'), built: rrReview.built.text });
}

function rangeTextInput(el) {
  const out = sheetEl()?.querySelector('[data-rrsize]');
  if (out) out.textContent = rangeSizeLine(el.value.length, estTokens(el.value), digestBudget());
}

function rangeError(e) {
  if (e?.code === 'digest_too_big' || e?.code === 'ai_too_big') return 'النص كبير على حد Groq في الدقيقة: شيل أقسام (زي «اليوم بيومه») وجرّب تاني';
  if (e?.code === 'ai_cut') return 'الرد اتقص قبل ما يخلص: صغّر النص وجرّب تاني';
  return aiError(e);
}

function startRrTimer() {
  clearInterval(rrTimer);
  rrTimer = setInterval(() => {
    const el = sheetEl()?.querySelector('[data-rrleft]');
    if (el && rrBusy?.until) el.textContent = fmtNum(Math.max(0, Math.ceil((rrBusy.until - Date.now()) / 1000)));
  }, 1000);
}

/** بيشغّل التقرير من مكانه (جديد، أو «كمّل الجزء التاني»). كل جزء بيتحفظ أول ما يوصل.
 *  back: بيرجّع شاشة المراجعة بنفس النص لو مفيش أي جزء وصل. */
async function runRange(data, doc = null, back = requestClose) {
  if (rrBusy) return;
  let cur = doc;
  // التقرير بيتحفظ زي «اللي في بالي». ولو لسه مااخترتش، على الجهاز بس لحد ما تختار
  const storage = journal.config.storage || 'device';
  rrBusy = { id: doc?.id || '', stage: 'a', until: 0 };
  render();
  if (doc) redrawReport(doc.id, true);
  else {
    openSheet({
      label: 'تقرير الفترة', head: '<h2>تقرير الفترة</h2>',
      body: '<p class="note" data-rrwaiting aria-live="polite">الجزء الأول بيتجهّز… ده بياخد لحد دقيقة. ممكن تقفل الشاشة، وهيكمّل لوحده طول ما التطبيق مفتوح.</p>',
      foot: '<button class="b-sec full" type="button" data-close>اقفل</button>',
    });
  }
  const save = async (next) => {
    const latest = cur ? rrDoc(cur.id) || cur : null;
    cur = latest ? await updateReport(latest, next) : await saveReport(next, storage);
    rrBusy.id = cur.id;
    return cur.data;
  };
  try {
    const r = await runRangeReport({
      data, save, send: body => callFunction('report', body),
      onStage: (st) => {
        rrBusy.stage = st.stage;
        rrBusy.until = st.ms ? Date.now() + st.ms : 0;
        if (st.stage === 'wait') startRrTimer();
        if (cur && st.stage !== 'a') redrawReport(cur.id);
      },
    });
    toast(Number.isFinite(r.left) ? `التقرير جاهز، فاضلك ${fmtNum(r.left)} النهارده` : 'التقرير جاهز');
  } catch (e) {
    if (e?.message === 'journal-conflict' || e?.message === 'journal-id') journalError(e);
    else toastErr(cur?.data.parts?.a ? `الجزء الأول اتحفظ، والتاني ماكملش: ${rangeError(e)}` : rangeError(e));
    if (!cur && sheetEl()?.querySelector('[data-rrwaiting]')) back();
  } finally {
    clearInterval(rrTimer);
    rrBusy = null;
    render();
    if (cur) redrawReport(cur.id);
  }
}

async function sendRange() {
  if (rrBusy || !rrReview || sheetEl()?.querySelector('[data-act="rrsend"]')?.disabled) return undefined;
  const text = sheetEl()?.querySelector('[data-role="rrtext"]')?.value ?? '';
  if (text.trim().length < 10 || text.length > LIMITS.maxDigest) return toastErr('النص اللي هيتبعت لازم يكون من ١٠ لـ ١٦٠٠٠ حرف');
  if (!evidenceIds(text).size) return toastErr('النص مافيهوش أدلة [E1]…، فالتقرير مش هيقدر يشاور على حاجة');
  if (riskCheck(text)) {
    return openSheet({ label: 'سلامتك', head: '<h2>قبل أي تقرير</h2>', body: safetyCard, foot: '<button class="b-pri" type="button" data-close>تمام</button>' });
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return toastErr('مفيش نت');
  const { from, to, n, built } = rrReview;
  const m = built.meta;
  const data = newReportData({ from, to, n, text, include: m.include, omitted: m.omitted.map(o => o.id), compressed: m.compressed });
  const review = rrReview;
  rrReview = null;
  rrSeq += 1;
  return runRange(data, null, () => {
    rrReview = review;
    openSheet(rangeReviewSheet({ from, to, n, text, meta: { ...m, chars: text.length, tokens: estTokens(text) } }));
  });
}

/** اللي اخترته من التقرير بيتسجّل فيه، عشان التقرير الجاي يعرف حصل فيه إيه (decisionStatus). */
async function recordReportAction(id, entry) {
  try {
    if (!await flush()) throw new Error('save-failed');
    const doc = rrDoc(id);
    if (!doc) return;
    await updateReport(doc, { actions: [...(doc.data.actions || []), { ...entry, at: Date.now() }] });
  } catch {
    toastErr('اتضافت، بس ربطها بالتقرير ماتحفظش');
  }
}

function addTaskForReport(t, options, ra) {
  const targetId = addTask(t, options);
  recordReportAction(ra.id, { i: ra.i, text: ra.text, action: { kind: 'task', targetId } });
  return targetId;
}

async function reportAction(b) {
  const doc = rrDoc(rrOpenId());
  const res = doc?.data.parts?.b?.result;
  if (!res) return undefined;
  const i = +b.dataset.i;
  const v = b.dataset.v;
  refreshToday();
  if (v === 'tomorrow') {
    const x = res.tomorrow;
    if (!x || doc.data.to !== state.today || !await goTo(state.today)) return undefined;
    const dayKey = addDays(state.today, 1);
    return applyTomorrow({ what: x.what, amt: x.amt, at: x.at, where: x.where }, {
      after: () => recordReportAction(doc.id, { text: x.what, action: { kind: 'tomorrow', dayKey, expectedText: x.what } }).then(() => redrawReport(doc.id, true)),
    });
  }
  const imp = res.improvements[i];
  if (!imp) return undefined;
  if (v === 'task') return openFilterSheet({ t: imp.what, kind: 'task', reportAction: { id: doc.id, i, text: imp.what } });
  if (v === 'experiment') {
    const sat = weekStart(state.today);
    const rules = seedRules(sat);
    const old = rules?.next?.[0]?.trim();
    if (old && old !== imp.what) return toastErr(`فيه تجربة للأسبوع الجاي: «${old}». غيّرها من «اتجاهي» الأول`);
    await writeDayKey(sat, 'rvw', patchReview(rules, { rule: 0, value: imp.what }));
    toast('بقت تجربة الأسبوع الجاي');
    await recordReportAction(doc.id, { i, text: imp.what, action: { kind: 'experiment', ruleWeek: addDays(sat, 7), ruleSlot: 0, expectedText: imp.what } });
    return redrawReport(doc.id);
  }
  return undefined;
}

/** «ملاحظات عنك»: مابتتحفظش في «اللي فاكره عني» غير بـ «افتكرها». */
async function reportNote(b) {
  const doc = rrDoc(rrOpenId());
  const i = +b.dataset.i;
  const n = doc?.data.parts?.b?.result?.profile_notes?.[i];
  if (!n || doc.data.notes?.[i]) return undefined;
  try {
    if (b.dataset.v !== 'decline') {
      const text = b.dataset.v === 'remember' ? n.text : sheetEl()?.querySelector(`[data-role="rrnotetext"][data-i="${i}"]`)?.value.trim();
      if (!text) return toastErr('اكتب اللي تحب تفتكره');
      // نفس مستند «اللي فاكره عني»، ولو لسه مااخترتش مكان «اللي في بالي»: على الجهاز بس، زي التقرير
      const docId = journal.memories[0]?.id || journalId('memory', journal.config.storage || 'device');
      await changeMemory({ id: `${doc.id.split('/')[1]}n${i}`, sourceReportId: doc.id, docId }, text);
      toast('هفتكرها');
    }
    const fresh = rrDoc(doc.id);
    await updateReport(fresh, { notes: { ...fresh.data.notes, [i]: b.dataset.v === 'decline' ? 'declined' : 'saved' } });
    render();
  } catch (err) { journalError(err); }
  return redrawReport(doc.id);
}

async function removeReport() {
  const doc = rrDoc(rrOpenId());
  if (!doc || rrBusy?.id === doc.id) return;
  try {
    const before = doc.data;
    const tomb = await deleteReport(doc);
    render();
    requestClose();
    toast('التقرير اتمسح', 'رجّع', async () => {
      try { await restoreReport(tomb, before); render(); } catch (err) { journalError(err); }
    });
  } catch (err) { journalError(err); }
}

async function rangeClick(b) {
  const act = b.dataset.act;
  if (act === 'rrpick') return openRangePick();
  if (act === 'rrpreset') {
    const sh = sheetEl();
    sh.querySelector('[data-role="rrfrom"]').value = b.dataset.from;
    sh.querySelector('[data-role="rrto"]').value = b.dataset.to;
    return updateRangePick();
  }
  if (act === 'rrnext') return rrPick && openRangeReview(rrPick.from, rrPick.to);
  // مراجعة الجمعة: آخر ٧ أيام على طول لشاشة مراجعة النص (مابيتبعتش غير لما تدوس «ابعت»)
  if (act === 'rrweek') return openRangeReview(addDays(state.today, -6), state.today);
  if (act === 'rrsend') return sendRange();
  if (act === 'rrprofile') return openJournal({ profile: true });
  if (act === 'rrlist') {
    if (!journal.ready && !(await refreshJournal())) return undefined;
    return openSheet(reportsListSheet(journal.reports));
  }
  if (act === 'rropen') {
    const doc = rrDoc(b.dataset.id);
    return doc ? openSheet(reportSheet(doc, rrState(doc))) : toastErr('التقرير ده مش موجود');
  }
  const doc = rrDoc(rrOpenId());
  if (act === 'rrcont') return doc && reportStage(doc.data) === 'needB' ? runRange(doc.data, doc) : undefined;
  if (act === 'rrredo') return doc && !rrBusy ? openRangeReview(doc.data.from, doc.data.to, doc.data.sent?.include || {}) : undefined;
  if (act === 'rrdel') return removeReport();
  if (act === 'rract') return reportAction(b);
  if (act === 'rrnote') return reportNote(b);
  return undefined;
}

// ---------- التنقل ----------
let liveDay = ''; // اليوم المفتوح لما كان هو «النهارده» (مش يوم فات فتحته بإيدك)
async function goTo(key) {
  if (!key || key === state.cur) return !!key;
  try {
    if (!await loadDay(key)) return false;
  } catch {
    toastErr('ماقدرتش أفتح اليوم ده. جرّب تاني.');
    return false;
  }
  liveDay = key === state.today ? key : '';
  refreshDaysCache();
  window.scrollTo(0, 0);
  return true;
}

// ---------- خريطة الورقة ----------
const nightNow = () => isNight(dayDataNow(state.today), state.today, { today: state.today, now: minsOn(Date.now(), state.today) });
function worldNow() {
  const sys = sysNow();
  const chains = chainsNow();
  const day = dayDataNow(state.today);
  const habits = activeHabits(state.settings);
  const night = nightNow();
  const period = periodOf(state.periods, state.today);
  const here = state.tab === 'tasks' ? (ui.planView === 'areas' ? 'life' : 'plan')
    : state.tab === 'day' ? (dayRoom(ui.room, night) === 'close' ? 'close' : 'day') : state.tab;
  return worldState({
    here, night, closed: has(day.closed), line: line.line(chains), projects: chains.length, tasks: sys.todayOpen?.list?.length || 0,
    slots: daySlots(day).filter((x) => x.c).length, prayers: prayerSummary(day).count,
    habits: habits.filter((h) => +day[h.k] > 0).length, habitsOf: habits.length,
    moved: gameFor(chains).week.n, period: periodDay(period, state.today),
    spent: (day.exp || []).length, ideas: state.ideas.filter((i) => i.at && dayKeyAt(new Date(i.at), state.settings.dayStart) === state.today).length,
    review: new Date(`${state.today}T12:00:00`).getDay() === 5,
  });
}
async function goPlace(id) {
  if (id === 'set') return openSettings();
  requestClose();
  line.settle();
  state.tab = { life: 'tasks', plan: 'tasks', close: 'day' }[id] || id;
  if (state.tab === 'tasks') ui.planView = id === 'life' ? 'areas' : 'now';
  if (state.tab === 'day' || state.tab === 'time') await goTo(state.today);
  if (state.tab === 'day') {
    ui.room = { v: id === 'close' ? 'close' : 'habits', def: nightNow() ? 'close' : 'habits' };
  }
  render();
  return window.scrollTo(0, 0);
}

// ---------- sheet الشهر ----------
/** key: يوم من الفترة اللي هتتفتح (سطر المقارنة في أول الأسبوع بيفتح اللي فات)، وlifeFirst: جاي من «فاضلك كام يوم». */
function openMonth({ weekly = false, key = state.cur, lifeFirst = false } = {}) {
  ui.month = key;
  ui.weekly = weekly;
  openSheet({ ...monthSheet(lifeFirst), onClose: () => { ui.month = null; } });
  moveMonth(0);
}
function moveMonth(n) {
  if (n) {
    if (ui.weekly) ui.month = addDays(ui.month, 7 * n);
    else {
      const ym = shiftMonth(ui.month.slice(0, 7), n);
      ui.month = [state.cur, state.today].find(k => k.startsWith(ym)) || ym + '-01';
    }
  }
  drawMonth();
}
const drawMonth = () => updateMonth(sheetEl(), ui.month, state, dayDataNow, ui.weekly, { days: allDaysSync(), hours: leftNow().hours, start: canStart() });

// ---------- سجل الوقت ساعة بساعة ----------
// احتفظ بتاريخ العملية وقت التسجيل، حتى لو التوست لسه ظاهر بعد تغيير اليوم.
function undoDay(before) {
  const key = state.cur;
  const expected = Object.entries(before).map(([k]) => [k, state.day[k]]);
  return async () => {
    const data = await getDayData(key);
    if (expected.some(([k, v]) => data[k] !== v)) return toastErr('البيانات اتغيّرت بعد التسجيل');
    if (await setManyOn(key, before, Object.fromEntries(expected)) && key !== state.cur) await refreshAfterUndo();
  };
}

async function refreshAfterUndo() {
  await Promise.all([refreshDaysCache(), loadWindow()]);
}

function undoTime(before) {
  const key = state.cur;
  const after = structuredClone(state.day.hrs || {});
  return async () => {
    const { hrs } = await getDayData(key);
    const current = hrs || {};
    const restored = undoHours(before, after, current);
    if (!restored) return toastErr('الوقت ده اتغيّر بعد التسجيل');
    if (key === state.cur) return saveHrs(restored);
    if (!await setManyOn(key, { hrs: Object.keys(restored).length ? restored : '' }, { hrs })) return;
    if (sleepSlotsKey(current) !== sleepSlotsKey(restored)) await syncSleepFromTime(key, current, restored);
    await refreshAfterUndo();
  };
}

function saveHrs(next, syncSleep = true) {
  const before = state.day.hrs || {};
  setK('hrs', Object.keys(next).length ? next : '');
  if (syncSleep && sleepSlotsKey(before) !== sleepSlotsKey(next)) syncSleepFromTime(state.cur, before, next);
}

/**
 * ساعات النوم اتغيّرت في صفحة وقت: «النوم» في اليوم يتحدّث منها بالتاريخ العادي (sleepFromTime).
 * الصفحة دي فيها صباح اليوم ده، وفيها كمان ساعات بعد ١٢ بالليل اللي تبع بكرة، فبنشوف اليومين،
 * وبنغيّر بس اليوم اللي نومه اتغيّر فعلاً من التعديل ده.
 */
async function syncSleepFromTime(pageKey, beforeHrs, afterHrs) {
  const ds = state.settings.dayStart;
  const nextKey = addDays(pageKey, 1);
  const [prevDoc, nextDoc] = await Promise.all([getDayData(addDays(pageKey, -1)), getDayData(nextKey)]);
  const checks = [
    [pageKey, sleepFromTime(prevDoc.hrs, beforeHrs, ds), sleepFromTime(prevDoc.hrs, afterHrs, ds)],
    [nextKey, sleepFromTime(beforeHrs, nextDoc.hrs, ds), sleepFromTime(afterHrs, nextDoc.hrs, ds)],
  ];
  let other = false;
  const napOf = (x) => (x?.nap > 0 ? String(x.nap) : '');
  for (const [key, was, now] of checks) {
    const sameTimes = was?.sleep === now?.sleep && was?.wake === now?.wake;
    const sameNap = napOf(was) === napOf(now);
    if (sameTimes && sameNap) continue;
    const doc = await getDayData(key);
    const vals = {};
    // النوم اتمسح من الوقت: بيتمسح من اليوم بس لو كان جاي من الوقت، مش لو إنت كاتبه بإيدك
    const writeTimes = !sameTimes && (now || (doc.sleep === was.sleep && doc.wake === was.wake));
    // والقيلولة نفس الكلام: بتتمسح بس لو كانت جاية من الوقت، مش ٢٠د إنت مختارها
    const writeNap = !sameNap && (napOf(now) || String(doc.nap ?? '') === napOf(was));
    // القيلولة محسوبة جنب نومة الليل اللي في الوقت، فلما تتكتب، نمت/صحيت بيتكتبوا معاها
    // (الأيام القديمة كان فيها ١٢ ← ١٢:٣٠ بالطريقة القديمة، فالمجموع كان هيتحسب مرتين)
    if (writeTimes || (writeNap && now)) {
      vals.sleep = now?.sleep || '';
      vals.wake = now?.wake || '';
    }
    if (writeNap) vals.nap = napOf(now);
    for (const k of Object.keys(vals)) if (String(doc[k] ?? '') === vals[k]) delete vals[k];
    if (!Object.keys(vals).length) continue;
    if (key === state.cur) {
      setMany(vals);
    } else {
      await setManyOn(key, vals);
      other = true;
    }
  }
  if (other) refreshDaysCache();
}
/** نص ساعة من البيانات (data-half): 0 أو 1، أو null لو الساعة كلها. */
const readHalf = (v) => (v === '0' || v === '1' ? +v : null);
function paintHour(hStr, halfStr) {
  const ds = state.settings.dayStart;
  const before = state.day.hrs || {};
  const next = { ...before };
  const prev = next[hStr];
  const half = readHalf(halfStr);
  if (half != null) {
    // نص ساعة: نفس قواعد الساعة (نفس المجال تاني يشيله، والممحاة تمسح النص بملاحظته).
    // ومن applySpan عشان النص ساعة اللي بعدها تفضل في جزءها (keepNextPart)
    const clear = ui.tbrush === 'clear';
    const c = clear || hourPartAt(prev, half).c === ui.tbrush ? '' : ui.tbrush;
    saveHrs(applySpan(before, [[+hStr, half]], c, clear ? '' : null, ds));
    if (c === 'distract') distractAsk(+hStr, half, fmtHalfHour(+hStr, half));
    return undefined;
  }
  if (ui.tbrush === 'clear') {
    delete next[hStr];
  } else if (prev?.c === ui.tbrush) {
    if (prev.t) next[hStr] = { c: '', t: prev.t };
    else delete next[hStr];
  } else {
    next[hStr] = prev?.t ? { c: ui.tbrush, t: prev.t } : { c: ui.tbrush };
  }
  saveHrs(keepNextPart(before, next, [[+hStr, 0], [+hStr, 1]], ds));
  if (next[hStr]?.c === 'distract' && prev?.c !== 'distract') distractAsk(+hStr, 0, `الساعة ${fmtHour(+hStr)}`);
}
/** «كمّل» أو «سجّل» من كارت الساعة دي: الساعة الحالية تاخد المجال ده، ومعاه «رجّع». */
async function paintNow(hStr, c, halfStr) {
  const cat = allTimeCatMap(state.settings).get(c);
  if (!cat) return;
  refreshToday();
  if (state.cur !== state.today && !await goTo(state.today)) return;
  // زر «دلوقتي» يقرأ الوقت عند الضغط، لأن الكارت ممكن يكون مرسومًا قبل عبور النصف ساعة.
  const actual = new Date();
  hStr = String(actual.getHours());
  const half = actual.getMinutes() >= 30 ? 1 : 0;
  const before = structuredClone(state.day.hrs || {});
  const list = half != null ? [[+hStr, half]] : [[+hStr, 0], [+hStr, 1]];
  saveHrs(applySpan(before, list, c, null, state.settings.dayStart));
  const at = half != null ? fmtHalfHour(+hStr, half) : `الساعة ${fmtHour(+hStr)}`;
  // «تشتيت»: التوست بيسأل «ليه؟» بدل «رجّع» (و«غيّر» في الكارت نفسه لو كانت غلط)
  if (c === 'distract' && distractAsk(+hStr, half ?? 0, at)) return;
  toast(`${at}: ${cat.name}`, 'رجّع', undoTime(before));
}
/**
 * أسماء الأجزاء اللي تختار منها في شاشة النص ساعة، للمجال c: من اليوم المفتوح، وبعدين الأيام اللي حواليه
 * (الأحدث الأول)، وفي الشغل كمان تصنيفات شاشة «الشغل» والمشاريع اللي في الإعدادات.
 */
function hourNames(c) {
  if (!c) return []; // من غير مجال مفيش أسماء: catParts كانت هتجمع السطور الفاضية
  const past = [...win.days].filter(([k]) => k !== state.cur).sort((a, b) => b[0].localeCompare(a[0])).map(([, d]) => d);
  const wp = (d) => [1, 2, 3, 4].map((i) => d?.[`w${i}p`]);
  const extra = c === 'work' ? [...wp(state.day), ...past.flatMap(wp), ...(state.settings.projects || [])] : [];
  return recentPartNames([state.day, ...past], c, extra, 6, state.settings.dayStart);
}
/** note: ملاحظة تتكتب لو النص ساعة فاضية . */
function openHourEdit(h, halfStr, note = '') {
  const half = readHalf(halfStr) ?? 0;
  const part = hourPartAt(state.day.hrs?.[String(h)], half);
  // النص ساعة الفاضية بتفتح من غير مجال مختار (2026-12-08): كان بيختار «شغل» لوحده، فـ«احفظ» على طول كانت بتسجّل شغل
  ui.hf = { h, half, c: part.c || '', t: part.t || note || '', span: 1 };
  openSheet({ ...hourSheet(h, ui.hf, state, tcatUse()), draft: `hour:${state.cur}:${h}:${half}`, onClose: () => { ui.hf = null; } });
  updateHourSheet(sheetEl(), ui.hf, state, hourNames(ui.hf.c));
  afterOpen();
}
function saveHourSheet() {
  if (!ui.hf) return undefined;
  const note = (sheetEl()?.querySelector('[data-role="hnote"]')?.value ?? ui.hf.t ?? '').trim();
  // من غير مجال: الملاحظة بس على النص ساعة دي، عشان المدة مابتمسحش اللي بعدها
  const list = ui.hf.c ? halfSpan(ui.hf.h, ui.hf.half, ui.hf.span, state.settings.dayStart) : [[ui.hf.h, ui.hf.half]];
  const { c, h, half } = ui.hf;
  saveHrs(applySpan(state.day.hrs || {}, list, c, note, state.settings.dayStart));
  requestClose();
  if (c === 'distract' && distractAsk(h, half, list.length > 1 ? `${fmtHours(list.length / 2)} من ${fmtHalfHour(h, half)}` : fmtHalfHour(h, half))) return undefined;
  if (list.length > 1) toast(`اتسجل ${fmtHours(list.length / 2)}`);
  return undefined;
}
function clearHourSheet() {
  if (!ui.hf) return undefined;
  const list = halfSpan(ui.hf.h, ui.hf.half, ui.hf.span, state.settings.dayStart);
  const before = structuredClone(state.day.hrs || {});
  const had = list.filter(([h, half]) => {
    const p = hourPartAt(before[String(h)], half);
    return p.c || p.t;
  }).length;
  if (had) {
    saveHrs(applySpan(before, list, '', '', state.settings.dayStart));
    toast(`اتمسح ${fmtHours(had / 2)}`, 'رجّع', undoTime(before));
  }
  return requestClose();
}

function addLine(form) {
  const inp = form.querySelector('[data-role="linein"]');
  const v = inp.value.trim();
  if (!v) return inp.focus();
  refreshToday();
  if (state.cur !== state.today) return undefined;
  const { key, label } = lineTarget(new Date().getHours(), state.settings.dayStart);
  inp.value = '';
  ui.drafts.linein = '';
  setK(key, mergeLine(state.day[key], v));
  return toast(`اتكتب في ${label}`);
}

// ---------- نظام الفلتر والربط الموحّد (المجال ← هدف ← ٣ مشاريع شغّالة بالكتير ← ٣ مهام للنهارده + عادات للمجال) ----------
const findGoal = (id) => state.goals.find((x) => String(x.id) === String(id));

/** بيفضّي مكان لمشروع شغّال: لو الشغّالين (غير ده) وصلوا ٣، بيجمّد الأقدم فيهم. بيرجّع اسمه، أو null لو مفيش حاجة اتجمّدت. */
function makeRoomForProject(incomingId = '') {
  const victim = projectToFreeze(state.goals, incomingId);
  if (!victim) return null;
  patchItem('goals', victim.id, { st: 'frozen', f: false });
  return victim.t;
}

function openGoalDetail(id) {
  const g = findGoal(id);
  if (!g) return;
  if (itemKind(g) === 'goal') return openFilterEdit(g.id);
  ui.gdet = g.id;
  ui.flt = null;
  openSheet({ ...goalDetailSheet(g), onClose: () => { ui.gdet = null; } });
  updateGoalDetail(sheetEl(), g, sysNow(), state);
}

// ---------- الفلتر السريع (٣ أسئلة بس) ----------
function openFilterSheet(prefill = {}) {
  refreshToday();
  const sys = sysNow();
  const areas = activeLifeAreas(state.settings);
  const curArea = String(ui.planView || '').startsWith('area:') ? ui.planView.slice(5) : '';
  const p = areas.some((a) => a.id === prefill.p)
    ? prefill.p
    : (areas.some((a) => a.id === curArea) ? curArea : (areas[0]?.id || 'work'));
  const kind = prefill.kind || 'project';
  const defaultSt = kind === 'habit' || kind === 'task'
    ? 'active'
    : (kind === 'project' ? (projectToFreeze(state.goals) ? 'frozen' : 'active') : 'active');
  ui.gdet = null;
  ui.flt = {
    id: null,
    p,
    kind,
    st: prefill.st || defaultSt,
    t: prefill.t || '',
    why: prefill.why || '',
    outcome: prefill.outcome || '',
    parentId: prefill.parentId || '',
    newGoal: false,
    newGoalTitle: '',
    unit: '',
    rem: prefill.rem || '',
    track: 'none',
    src: {},
    target: '',
    from: state.today,
    stepsText: '',
    min: '',
    url: prefill.url || '',
    minMode: 'step',
    pri: !!prefill.pri,
    linkActive: !!sys.activeProject,
    swapTaskId: '',
    fromReview: !!prefill.fromReview,
    journalAnalysis: prefill.journalAnalysis,
    reportAction: prefill.reportAction,
    fromArea: !!prefill.fromArea && areas.some((a) => a.id === prefill.p),
  };
  openSheet({
    ...filterSheet(ui.flt, sys, state),
    draft: prefill.journalAnalysis || prefill.reportAction ? null : 'flt:new',
    onClose: () => {
      ui.flt = null;
      if (ui.rev && !ui.rev._handoff) ui.rev = null;
    },
  });
  updateFilterSheet(sheetEl(), ui.flt, sys, state, true);
}

function openFilterEdit(id) {
  const g = findGoal(id);
  if (!g) return;
  refreshToday();
  const sys = sysNow();
  const areas = activeLifeAreas(state.settings);
  const p = areas.some((a) => a.id === g.p) ? g.p : (areas[0]?.id || 'work');
  const kind = itemKind(g);
  const tracked = kind === 'goal' && hasGoalTarget(g) && ['habit', 'time', 'manual'].includes(g.m);
  ui.gdet = null;
  ui.flt = {
    id: g.id,
    p,
    kind,
    st: itemStatus(g) === 'frozen' ? 'frozen' : 'active',
    done: !!g.done, // خلصان: التعديل مايفتحوش تاني غير لو اخترت «شغّال» أو «مجمّد» بنفسك
    t: g.t || '',
    why: g.why || '',
    outcome: g.outcome || '',
    parentId: g.parentId || '',
    newGoal: false,
    newGoalTitle: '',
    unit: tracked ? (g.unit || '') : '',
    rem: '',
    track: tracked ? g.m : 'none',
    src: tracked && g.src ? structuredClone(g.src) : {},
    target: tracked && g.target != null ? String(g.target) : '',
    from: g.from || state.today,
    stepsText: '',
    min: g.min || '',
    url: g.url || '',
    minMode: g.min ? 'custom' : 'step',
    pri: !!g.pri,
    linkActive: false,
    swapTaskId: '',
    fromReview: false,
  };
  openSheet({
    ...filterSheet(ui.flt, sys, state),
    draft: `flt:${id}`,
    onClose: () => { ui.flt = null; },
  });
  updateFilterSheet(sheetEl(), ui.flt, sys, state, true);
}

function defaultHabitTrack(areaId) {
  const hs = activeHabits(state.settings);
  const h = hs.find((x) => x.g === areaId && x.numK) || hs.find((x) => x.g === areaId) || hs[0];
  if (!h) return { src: {}, unit: '' };
  if (h.numK && h.numU === 'دقيقة') return { src: { kind: 'sum', k: h.numK, div: 60 }, unit: 'ساعة' };
  if (h.numK) return { src: { kind: 'sum', k: h.numK }, unit: h.numU || '' };
  return { src: { kind: 'days', k: h.k }, unit: 'يوم' };
}

function defaultTimeTrack(areaId) {
  const cats = activeTimeCats(state.settings);
  const map = { growth: 'learn', work: 'work', deen: 'deen', health: 'health' };
  const pref = map[areaId];
  const c = cats.find((x) => x.id === pref)?.id || cats[0]?.id || 'learn';
  return { src: { kind: c === 'work' ? 'work' : 'cat', c }, unit: 'ساعة' };
}

function saveFilterSheet() {
  const f = ui.flt;
  if (!f) return undefined;
  const sh = sheetEl();
  const t = (sh?.querySelector('[data-role="flttitle"]')?.value ?? f.t ?? '').trim();
  if (!t) {
    toastErr('اكتب الاسم الأول');
    return sh?.querySelector('[data-role="flttitle"]')?.focus();
  }

  // ١. عادة صغيرة ← تخدم المجال مباشرة
  if (f.kind === 'habit') {
    const unit = (sh?.querySelector('[data-role="fltunit"]')?.value ?? f.unit ?? '').trim();
    const rem = (sh?.querySelector('[data-role="fltrem"]')?.value ?? f.rem ?? '').trim();
    const k = `h_${uid().slice(-5)}`;
    const list = structuredClone(state.settings.habits);
    list.push({
      k, n: t, g: f.p, on: f.st === 'active',
      ...(unit ? { numK: `hn_${k}`, numU: unit } : {}),
      ...(rem ? { rem } : {}),
    });
    patchSettings({ habits: list });
    requestClose();
    return toast(f.st === 'active' ? `اتضافت عادة «${t}» للمجال ✓` : `اتحفظت عادة «${t}» في المجمّد`);
  }

  // ٢. مهمة مرة واحدة ← قاعدة ٣ مهام بالكتير للنهارده
  if (f.kind === 'task') {
    refreshToday();
    const sys = sysNow();
    const goalId = f.linkActive && sys.activeProject ? sys.activeProject.id : '';
    const areaObj = activeLifeAreas(state.settings).find((a) => a.id === f.p);
    const cat = areaObj?.name || '';
    const save = due => {
      const options = { due, pri: !!f.pri, goalId, cat };
      if (f.reportAction) return addTaskForReport(t, options, f.reportAction);
      return f.journalAnalysis ? addTaskFromForm(sh, options, f.journalAnalysis) : addTask(t, options);
    };
    if (f.st === 'frozen') {
      save('');
      requestClose();
      return toast(`اتجمّدت مهمة «${t}» لبعدين`);
    }
    const chk = canAddTodayTask(state.tasks, state.today);
    if (!chk.ok) {
      if (f.swapTaskId) {
        patchItem('tasks', f.swapTaskId, { due: '' });
        save(state.today);
        requestClose();
        return toast('اتبدّلت المهمة واتضافت للنهارده ✓');
      }
      save('');
      requestClose();
      return toast(`اتحفظت في المجمّد (عندك ${fmtNum(TODAY_TASK_LIMIT)} مهام للنهارده)`);
    }
    save(state.today);
    requestClose();
    return toast('اتضافت لمهام النهارده ✓');
  }

  // ٣. هدف (ليه؟) — اختيارياً بقياس تقدّم تلقائي أو عدّاد يدوي
  if (f.kind === 'goal') {
    const why = (sh?.querySelector('[data-role="fltwhy"]')?.value ?? f.why ?? '').trim();
    const payload = { kind: 'goal', p: f.p, t, why: why || undefined, ...(f.done ? {} : { st: f.st, done: false }) };
    if (f.track && f.track !== 'none') {
      const target = readNumber(sh?.querySelector('[data-role="flttarget"]')?.value ?? f.target);
      if (!target || target <= 0) {
        toastErr('اكتب الرقم المستهدف للهدف');
        return sh?.querySelector('[data-role="flttarget"]')?.focus();
      }
      const unit = (sh?.querySelector('[data-role="fltunit"]')?.value ?? f.unit ?? '').trim();
      const from = (sh?.querySelector('[data-role="fltfrom"]')?.value ?? f.from ?? state.today).trim() || state.today;
      if (f.track === 'habit') {
        const src = f.src?.k ? f.src : defaultHabitTrack(f.p).src;
        Object.assign(payload, { m: 'habit', src, target, unit: unit || undefined, from, cur: undefined });
      } else if (f.track === 'time') {
        const src = f.src?.c ? f.src : defaultTimeTrack(f.p).src;
        Object.assign(payload, { m: 'time', src, target, unit: 'ساعة', from, cur: undefined });
      } else {
        const prevCur = f.id ? (+(findGoal(f.id)?.cur) || 0) : 0;
        Object.assign(payload, { m: 'manual', src: undefined, target, unit: unit || undefined, from: undefined, cur: prevCur });
      }
    } else if (f.id) {
      Object.assign(payload, { m: undefined, src: undefined, target: undefined, unit: undefined, from: undefined, cur: undefined });
    }
    if (f.id) {
      patchItem('goals', f.id, payload);
      requestClose();
      return toast('اتحفظ تعديل الهدف ✓');
    }
    addItem('goals', { id: uid(), ...payload, at: Date.now() });
    requestClose();
    return toast(f.st === 'frozen' ? `اتجمّد هدف «${t}»` : `اتضاف هدف «${t}» ✓`);
  }

  // ٤. مشروع (ليه آخر وخطوات وبيقرّب من هدف — قاعدة ٣ مشاريع شغّالة بالكتير)
  const outcome = (sh?.querySelector('[data-role="fltout"]')?.value ?? f.outcome ?? '').trim();
  // الحد الأدنى: فاضي = الخطوة الجاية، ومكتوب = «أقل من خطوة»
  const min = f.minMode === 'custom' ? (sh?.querySelector('[data-role="fltmin"]')?.value ?? f.min ?? '').trim() : '';
  const link = (sh?.querySelector('[data-role="flturl"]')?.value ?? f.url ?? '').trim();
  const url = safeUrl(link);
  if (link && !url) {
    toastErr('اللينك مش مظبوط. لازم يبقى زي: youtube.com/…');
    return sh?.querySelector('[data-role="flturl"]')?.focus();
  }
  let parentId = f.parentId || '';
  if (f.newGoal) {
    const ngt = (sh?.querySelector('[data-role="fltnewg"]')?.value ?? f.newGoalTitle ?? '').trim();
    if (ngt) {
      const ng = { id: uid(), kind: 'goal', p: f.p, t: ngt, st: f.st, done: false, at: Date.now() };
      addItem('goals', ng);
      parentId = ng.id;
    }
  }

  let frozenOld = null;
  if (f.st === 'active' && !f.done) frozenOld = makeRoomForProject(f.id || '');

  if (f.id) {
    const old = findGoal(f.id);
    patchItem('goals', f.id, {
      kind: 'project', p: f.p, parentId: parentId || undefined, t,
      outcome: outcome || undefined, min: min || undefined, url: url || undefined, pri: !!f.pri, m: old?.m || 'steps',
      ...(f.done ? {} : { st: f.st, f: f.st === 'active', done: false }),
      ...(!f.done && f.st === 'active' && itemStatus(old) !== 'active' ? { decOn: state.today, dAt: undefined } : {}),
    });
    requestClose();
    if (f.st === 'active' && !f.done) {
      state.tab = 'tasks';
      ui.planView = 'now';
      render();
    }
    return toast(frozenOld ? `اتجمّد «${frozenOld}» واشتغل «${t}» ✓` : 'اتحفظ تعديل المشروع ✓');
  }

  const steps = (sh?.querySelector('[data-role="fltsteps"]')?.value ?? f.stepsText ?? '')
    .split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((stTxt) => ({ id: uid(), t: stTxt, done: false }));
  addItem('goals', {
    id: uid(), kind: 'project', p: f.p, parentId: parentId || undefined, t,
    outcome: outcome || undefined, ...(min ? { min } : {}), ...(url ? { url } : {}), pri: !!f.pri, st: f.st, f: f.st === 'active',
    m: 'steps', steps, done: false, at: Date.now(),
  });
  requestClose();
  state.tab = 'tasks';
  if (!String(ui.planView || '').startsWith('area:')) ui.planView = f.st === 'active' ? 'now' : 'frozen';
  render();
  return toast(frozenOld ? `اتجمّد «${frozenOld}» وبدأ «${t}» ✓` : (f.st === 'active' ? `بدأ مشروع «${t}» ✓` : `اتجمّد مشروع «${t}»`));
}

// ---------- «قرّر» (2026-12-25) ----------
/** المشاريع بحالتها دلوقتي، بنفس الحساب اللي «الخطة» بترسم بيه. */
function openDecide(id, pick = false) {
  refreshToday();
  const ps = plansOf(state, allDaysSync());
  const p = ps.find((x) => String(x.id) === String(id));
  if (!p) return;
  ui.gdet = null;
  // التاريخ المبدئي: معادك الحالي لو لسه جاي، وإلا خطوة كل يوم
  const to = p.own && p.due > state.today ? p.due : p.oneEta || p.eta || addDays(state.today, Math.max(1, p.left));
  openSheet({ ...decideSheet(p, ps, state.today, { pick, to }), onClose: () => { ui.dec = null; } });
  ui.dec = { id: p.id, p };
}
/** بيحفظ المعاد ويوم القرار (decOn): المشروع الواقف بياخد أسبوع قبل ما الصفحة تسأل عليه تاني. «رجّع» بترجّع الاتنين. */
function setDue(id, to) {
  const g = findGoal(id);
  if (!g || !to) return;
  const prev = { to: g.to, decOn: g.decOn };
  haptic('done');
  patchItem('goals', id, { to, decOn: state.today });
  requestClose();
  toast(`معاد «${shortName(g.t)}» بقى ${shortDate(to)}`, 'رجّع', () => patchItem('goals', id, prev));
}
/** تجربة الأسبوع الجاي بتتكتب على سبت الأسبوع ده، فتجربة الأسبوع ده وعلاماتها مابتتلمسش. */
function nextExperiment(t, msg) {
  flushReview();
  const sat = weekStart(state.today);
  const before = structuredClone(dayDataNow(sat).rvw ?? '');
  haptic('done');
  writeDayKey(sat, 'rvw', patchReview(seedRules(sat), { rule: 0, value: t }));
  ui.dirEdit = false;
  render();
  toast(msg, 'رجّع', () => writeDayKey(sat, 'rvw', before));
}

// ---------- التجميد وإلغاء التجميد وحراس القواعد ----------
function freezeGoal(id) {
  const g = findGoal(id);
  if (!g) return;
  const prev = { st: g.st, f: g.f, done: g.done };
  patchItem('goals', id, { st: 'frozen', f: false, done: false });
  if (isSheetOpen()) requestClose();
  toast(`اتجمّد «${g.t}» (مش ممسوح)`, 'رجّع', () => patchItem('goals', id, prev));
}

/** مشروع بيبدأ أو بيرجع دلوقتي: decOn بيديله أسبوع قبل ما «الخطة» تسأل عليه «قرّر». */
const startedNow = () => ({ st: 'active', f: true, done: false, dAt: undefined, decOn: state.today });

function unfreezeGoal(id) {
  const g = findGoal(id);
  if (!g) return;
  if (itemKind(g) === 'goal') {
    patchItem('goals', id, { st: 'active', done: false });
    toast(`الهدف «${g.t}» بقى نشط ✓`);
    return;
  }
  const victim = projectToFreeze(state.goals, g.id);
  if (victim) {
    openSheet(projectSwapSheet(g, victim));
    return;
  }
  patchItem('goals', id, startedNow());
  if (isSheetOpen()) requestClose();
  state.tab = 'tasks';
  ui.planView = 'now';
  render();
  toast(`بدأ مشروع «${g.t}» ✓`);
}

function doProjectSwap(incomingId) {
  const g = findGoal(incomingId);
  if (!g) return;
  const oldTitle = makeRoomForProject(incomingId);
  patchItem('goals', incomingId, startedNow());
  requestClose();
  state.tab = 'tasks';
  ui.planView = 'now';
  render();
  toast(oldTitle ? `اتجمّد «${oldTitle}» وبدأ «${g.t}» ✓` : `بدأ «${g.t}» ✓`);
}

function setHabitActive(k, on) {
  const before = structuredClone(state.settings.habits);
  const h = before.find((x) => x.k === k);
  if (!h) return;
  const next = before.map((x) => (x.k === k ? { ...x, on } : x));
  patchSettings({ habits: next });
  toast(on ? `رجّعت عادة «${h.n}» شغّالة ✓` : `اتجمّدت عادة «${h.n}» (تاريخها محفوظ)`, 'رجّع', () => patchSettings({ habits: before }));
}

function freezeTask(id) {
  const t = state.tasks.find((x) => String(x.id) === String(id));
  if (!t) return;
  const oldDue = t.due || '';
  patchItem('tasks', id, { due: '' });
  toast(`اتجمّدت «${t.t}» لبعدين`, 'رجّع', () => patchItem('tasks', id, { due: oldDue }));
}

function tryAddTodayTask(title, opts = {}) {
  refreshToday();
  const chk = canAddTodayTask(state.tasks, state.today);
  if (chk.ok) {
    addTask(title, { ...opts, due: state.today });
    return true;
  }
  ui.tswap = { id: null, t: title, pri: !!opts.pri, goalId: opts.goalId || '', cat: opts.cat || '' };
  openSheet({ ...taskLimitSheet(ui.tswap, chk.open), onClose: () => { ui.tswap = null; } });
  return false;
}

function activateTaskForToday(id) {
  const t = state.tasks.find((x) => String(x.id) === String(id));
  if (!t) return;
  refreshToday();
  const chk = canAddTodayTask(state.tasks, state.today, id);
  if (chk.ok) {
    patchItem('tasks', id, { due: state.today });
    toast('اتنقلت لمهام النهارده ✓');
    return;
  }
  ui.tswap = { id: t.id, t: t.t };
  openSheet({ ...taskLimitSheet(ui.tswap, chk.open), onClose: () => { ui.tswap = null; } });
}

function doTaskSwap(swapOutId) {
  if (!ui.tswap) return;
  refreshToday();
  patchItem('tasks', swapOutId, { due: '' });
  if (ui.tswap.id) {
    patchItem('tasks', ui.tswap.id, { due: state.today });
  } else {
    addTask(ui.tswap.t, { due: state.today, pri: !!ui.tswap.pri, goalId: ui.tswap.goalId, cat: ui.tswap.cat });
  }
  ui.tswap = null;
  requestClose();
  toast('اتجمّدت القديمة ودخلت دي للنهارده ✓');
}

function doTaskSwapFreeze() {
  if (!ui.tswap) return requestClose();
  if (!ui.tswap.id) {
    addTask(ui.tswap.t, { due: '', pri: !!ui.tswap.pri, goalId: ui.tswap.goalId, cat: ui.tswap.cat });
  }
  ui.tswap = null;
  requestClose();
  toast('اتحفظت في المجمّد لبعدين');
}

// ---------- خريطة مجالات الحياة القابلة للتخصيص ----------
function openWords(id) {
  const p = findGoal(id);
  if (!p) return toastErr('المشروع مش موجود');
  ui.gdet = null;
  ui.wordsId = String(p.id);
  if (!cardsOf(p).length) return openSheet({ ...wordsSheet(p), onClose: closeWords });
  openSheet({ ...playSheet(), onClose: closeWords });
  updateWords();
}
function closeWords() { ui.round = null; ui.wordsId = null; }
function updateWords() {
  const box = sheetEl()?.querySelector('[data-out="words"]');
  const p = findGoal(ui.wordsId);
  if (box && p) setHtml(box, playHtml(p, ui.round));
}

function wordsAction(b) {
  const act = b.dataset.act;
  const value = b.dataset.v;
  refreshToday();
  if (act === 'jrwords') return openWords(b.dataset.id);
  const p = findGoal(b.dataset.id || ui.wordsId);
  if (!p) return requestClose();
  if (act === 'jredit') {
    ui.gdet = null;
    ui.round = null;
    ui.wordsId = String(p.id);
    return openSheet({ ...wordsSheet(p), onClose: closeWords });
  }
  const deck = cardsOf(p);
  const r = ui.round;
  if (act === 'jrstop') ui.round = null;
  if (act === 'jrbegin' && deck.length) ui.round = startRound(p, +value);
  if (act === 'jrshow' && r) r.reveal = true;
  if (act === 'jranswer') {
    const q = r?.questions[r.index];
    const card = deck.find(c => c.term === q?.term && c.meaning === q.meaning);
    if (!q || !card || r.gid !== String(p.id)) {
      ui.round = null;
      toastErr('الكلمات اتغيّرت. ابدأ جولة جديدة.');
    } else if (q.choices[+value] !== q.meaning) r.wrong = +value;
    else {
      r.index++;
      r.wrong = null;
      r.reveal = false;
      haptic('done');
      patchItem('goals', p.id, { words: deck.map(c => c === card ? { ...c, doneOn: state.today, reviewedAt: Date.now() } : c) });
    }
  }
  updateWords();
}

function saveWords(id) {
  const p = findGoal(id);
  if (!p) return toastErr('المشروع مش موجود');
  const input = sheetEl().querySelector('[data-role="deck"]');
  const before = cardsOf(p);
  const { cards, error } = parseCards(input.value, before);
  if (error) return toastErr(`راجع السطر ${fmtNum(error)}. اكتب كلمة | معناها، من غير تكرار.`);
  patchItem('goals', id, { words: cards.length ? cards : undefined });
  requestClose();
  toast('اتحفظت الكلمات', 'رجّع', () => {
    patchItem('goals', id, { words: before });
  });
}

function editDream(id) {
  const idea = state.ideas.find(i => String(i.id) === id);
  openSheet(dreamSheet(idea));
}

function saveDream(id) {
  const sh = sheetEl();
  const t = sh.querySelector('[data-role="dreamtitle"]').value.trim();
  const dreamWhy = sh.querySelector('[data-role="dreamwhy"]').value.trim();
  if (!t) return toastErr('اكتب حلمك الأول');
  if (id) patchItem('ideas', id, { t, dreamWhy });
  else addItem('ideas', { id: uid(), t, dreamWhy, c: 'أحلامي', at: Date.now() });
  requestClose();
  toast('اتحفظ في أحلامي والأفكار');
}

function openLifeAreaForm(id) {
  const areas = activeLifeAreas(state.settings);
  const a = id ? areas.find((x) => x.id === id) : null;
  ui.laf = a
    ? { origId: a.id, name: a.name, icon: a.icon || 'target', note: a.note || '', roles: a.roles?.join('، ') || '',
        monthGoal: a.month === state.today.slice(0, 7) ? a.monthGoal : '' }
    : { origId: '', name: '', icon: 'compass', note: '' };
  openSheet({ ...lifeAreaFormSheet(ui.laf, areas.length > 1), draft: `area:${id || 'new'}`, onClose: () => { ui.laf = null; } });
}
function saveLifeAreaForm() {
  const f = ui.laf;
  if (!f) return;
  const sh = sheetEl();
  const name = (sh?.querySelector('[data-role="laname"]')?.value || '').trim();
  if (!name) {
    toastErr('اكتب اسم المجال');
    sh?.querySelector('[data-role="laname"]')?.focus();
    return;
  }
  const note = (sh?.querySelector('[data-role="lanote"]')?.value || '').trim();
  const roles = lifeRoles(sh.querySelector('[data-role="laroles"]').value.split(/[،,]/));
  const monthGoal = sh.querySelector('[data-role="lamonth"]').value.trim();
  const month = state.today.slice(0, 7);
  const list = structuredClone(activeLifeAreas(state.settings));
  if (f.origId) {
    const it = list.find((x) => x.id === f.origId);
    if (it) {
      it.name = name;
      it.icon = f.icon || 'target';
      Object.assign(it, { monthGoal, month });
      if (roles.length) it.roles = roles;
      else delete it.roles;
      if (note) it.note = note;
      else delete it.note;
    }
    patchSettings({ lifeAreas: list });
    toast(`اتحفظ مجال «${name}»`);
  } else {
    const newArea = { id: `la_${uid().slice(-5)}`, name, icon: f.icon || 'compass', ...(note ? { note } : {}) };
    if (roles.length) newArea.roles = roles;
    if (monthGoal) Object.assign(newArea, { monthGoal, month });
    list.push(newArea);
    patchSettings({ lifeAreas: list });
    toast(`اتضاف مجال «${name}»`);
  }
  requestClose();
}
function deleteLifeAreaForm() {
  if (!ui.laf?.origId) return;
  const before = structuredClone(activeLifeAreas(state.settings));
  const next = before.filter((x) => x.id !== ui.laf.origId);
  if (!next.length) return toastErr('لازم يفضل مجال حياة واحد على الأقل');
  if (ui.planView === `area:${ui.laf.origId}`) ui.planView = 'areas';
  patchSettings({ lifeAreas: next });
  requestClose();
  return toast('اتمسح المجال', 'رجّع', () => patchSettings({ lifeAreas: before }));
}

// ---------- جلسة مراجعة المجمّد (نهاية الفترة) ----------
function startGoalReview(pid = null) {
  refreshToday();
  const sys = sysNow();
  const ids = [...sys.frozenProjects.map((x) => x.project.id), ...sys.frozenGoals.map((x) => x.goal.id)];
  if (!ids.length) return toastErr('مفيش مشاريع أو أهداف مجمّدة دلوقتي');
  const revSt = periodReviewState(state.periods, state.goals, state.today);
  const stampPeriodId = pid || (revSt.due ? revSt.period?.id : null);
  ui.rev = {
    ids,
    i: 0,
    stampPeriodId,
    stats: { activated: 0, kept: 0, dropped: 0 },
    _handoff: false,
  };
  return showReviewStep();
}
function showReviewStep() {
  const rv = ui.rev;
  if (!rv) return;
  while (rv.i < rv.ids.length) {
    const cur = findGoal(rv.ids[rv.i]);
    if (cur && isBacklogGoal(cur)) break;
    rv.i += 1;
  }
  if (rv.i >= rv.ids.length && rv.stampPeriodId) {
    patchItem('periods', rv.stampPeriodId, { reviewedAt: Date.now() });
    rv.stampPeriodId = null;
  }
  openSheet({
    ...goalReviewSheet(rv, sysNow(), state),
    onClose: () => { if (!ui.rev?._handoff) ui.rev = null; },
  });
}
function reviewActivate(id) {
  const g = findGoal(id);
  if (!g) return;
  if (itemKind(g) === 'project') {
    makeRoomForProject(id);
    patchItem('goals', id, startedNow());
    toast(`بدأ مشروع «${g.t}» دلوقتي ✓`);
  } else {
    patchItem('goals', id, { st: 'active', done: false });
    toast(`الهدف «${g.t}» بقى نشط ✓`);
  }
  if (!ui.rev) return;
  ui.rev.stats.activated += 1;
  ui.rev.i += 1;
  ui.rev._handoff = true;
  showReviewStep();
  ui.rev._handoff = false;
}
function reviewKeep(id) {
  if (id && findGoal(id)) patchItem('goals', id, { revAt: Date.now() });
  if (!ui.rev) return;
  ui.rev.stats.kept += 1;
  ui.rev.i += 1;
  ui.rev._handoff = true;
  showReviewStep();
  ui.rev._handoff = false;
}
function reviewDrop(id) {
  const r = id ? removeItem('goals', id) : null;
  if (!ui.rev) return;
  ui.rev.stats.dropped += 1;
  ui.rev.i += 1;
  ui.rev._handoff = true;
  showReviewStep();
  ui.rev._handoff = false;
  if (r) toast(`اتشال «${r.item.t}»`, 'رجّع', () => restoreItem('goals', r));
}
function dismissReviewBanner(pid) {
  if (pid) patchItem('periods', pid, { reviewedAt: Date.now() });
  toast('اتأجلت المراجعة — تقدر تبدأها أي وقت من المجمّد');
}

function toggleGoalStep(gid, sid, el) {
  const g = findGoal(gid);
  if (!g || !Array.isArray(g.steps) || tapTwice(el)) return;
  haptic('tap');
  refreshToday();
  // doneOn: يوم ما الخطوة خلصت، عشان «مراجعة الأسبوع» و«الحد الأدنى» و«متفوّتش مرتين» يعرفوا اتعملت إمتى. ولو اترجعت بيتشال
  earn(el, () => patchItem('goals', gid, {
    steps: g.steps.map((s) => {
      if (String(s.id) !== String(sid)) return s;
      const { doneOn, ...rest } = s;
      return s.done ? { ...rest, done: false } : { ...rest, done: true, doneOn: state.today };
    }),
  }));
  const now = () => findGoal(gid)?.steps?.find((s) => String(s.id) === String(sid));
  line.stepChanged(gid, sid, !!now()?.done);
  if (el?.matches('.pd-btn') && now()?.done) toast(`خلصت «${now().t}»`, 'رجّع', () => { if (now()?.done) toggleGoalStep(gid, sid); });
}

/**
 * «خلصت» في «الحد الأدنى»: بيسجّل اليوم المفتوح في المشروع، ولو الحد الأدنى هو الخطوة الجاية بيعلّمها في الخطة
 * (أو أول مهمة مفتوحة مربوطة بيه)، فمفيش تعليم مرتين. و«رجّع» بيرجّع الاتنين.
 */
function doMinimum(gid) {
  const g = findGoal(gid);
  if (!g) return;
  refreshToday();
  const day = state.cur > state.today ? state.today : state.cur;
  const sys = sysNow();
  const ch = [sys.activeChain, ...(sys.extraActiveProjects || [])].find((x) => x && String(x.project.id) === String(gid));
  const tg = minTarget(g, ch?.openTasks || []);
  const step = !tg.custom && tg.step ? tg.step : null;
  const { patch, had } = closeInProject(g, step?.id, day, { step: !!step });
  let marked = '';
  let taskUndo = null;
  if (step) marked = step.t;
  else if (!tg.custom && tg.task) {
    patchItem('tasks', tg.task.id, { done: true, dAt: Date.now(), dDay: day });
    taskUndo = tg.task.id;
    marked = tg.task.t;
  }
  haptic('done');
  patchItem('goals', gid, patch);
  const sid = patch.steps && day === state.today ? tg.step.id : null;
  if (sid) line.stepChanged(gid, sid, true);
  toast(marked ? `اتعلّمت «${marked}» في الخطة ✓` : 'الحد الأدنى اتعمل ✓', 'رجّع', () => {
    const now = findGoal(gid);
    if (now) patchItem('goals', gid, reopenInProject(now, step?.id, day, had));
    if (sid) line.stepChanged(gid, sid, false);
    if (taskUndo) patchItem('tasks', taskUndo, { done: false, dAt: undefined, dDay: undefined });
  });
}
// 2026-12-15: العشر دقايق ممارسة بس، فحتى «رجّع» مالوش دعوة بالخطوات ولا المهام
// ---------- سطر بكرة من التقارير (2026-12-15) ----------
/**
 * سطر بكرة من تقرير اليوم أو تحليل «اللي في بالي»: كلام حر من غير خطوة (npGid وnpSid بيتشالوا)، في نفس خانات القفلة.
 * ولبكرة أولوية واحدة بس: لو فيه أولوية معتمدة غيرها، بيسألك الأول.
 */
function applyTomorrow(nx, { after = null, quiet = false } = {}) {
  if (!nx?.what) return undefined;
  const cur = String(state.day.nextp || '').trim();
  if (cur && cur !== nx.what) {
    ui.tmrAsk = { ...nx, after };
    withHistory();
    return openSheet({
      label: 'تبدّل سطر بكرة؟',
      head: '<h2>تبدّل سطر بكرة؟</h2>',
      body: `<p class="note">لبكرة أولوية واحدة بس.</p>
        <div class="v-list"><div class="v-row"><span class="v-n">المعتمدة دلوقتي</span><span class="v-ref"><bdi>${esc(cur)}</bdi></span></div>
        <div class="v-row"><span class="v-n">الجديدة</span><span class="v-ref"><bdi>${esc(nx.what)}</bdi></span></div></div>`,
      foot: '<button class="b-pri" type="button" data-act="tmrswap">بدّلها</button><button class="b-sec" type="button" data-act="tmrkeep">سيب المعتمدة</button>',
      onClose: () => { ui.tmrAsk = null; },
    });
  }
  return writeTomorrow({ ...nx, after }, quiet);
}
function writeTomorrow(nx, quiet = false) {
  const next = { nextp: nx.what, npAmt: nx.amt || '', npAt: nx.at || '', npWhere: nx.where || '', npWhen: '', npGid: '', npSid: '' };
  const before = Object.fromEntries(Object.keys(next).map((k) => [k, state.day[k] ?? '']));
  if (state.cur === state.today) line.typed();
  setMany(next);
  haptic('done');
  nx.after?.();
  if (quiet) return undefined;
  return toast('بقت سطر بكرة، وهتلاقيها الصبح', 'رجّع', undoDay(before));
}

/** «اليوم باظ؟»: بيتحفظ في اليوم نفسه، فلو قفلت التطبيق وفتحته يفضل على الحد الأدنى لحد ما ترجّعه. */
function setRescue(on) {
  refreshToday();
  if (state.cur !== state.today) return;
  setK('rescue', on ? '1' : '');
  window.scrollTo(0, 0);
  if (on) toast('اليوم على الحد الأدنى بس. «رجّع اليوم كله» تحت');
}

/** «رتّبهم في دقيقة»: المتأخرين في شاشة واحدة، مهمة واحدة في المرة (الأقدم الأول). */
function openLateTriage() {
  refreshToday();
  const late = lateTasks(sysNow().todayOpen?.list || [], state.today);
  if (!late.length) return toast('مفيش مهام متأخرة ✓');
  ui.late = { ids: late.map((t) => String(t.id)), i: 0 };
  return showLate();
}
/** المهمة اللي عليها الدور. اللي اتمسحت أو خلصت في النص بتتعدّى، ولما يخلصوا الشاشة بتتقفل. */
function showLate() {
  const g = ui.late;
  const open = (id) => state.tasks.find((t) => String(t.id) === id && !t.done);
  while (g && g.i < g.ids.length && !open(g.ids[g.i])) g.i += 1;
  if (!g || g.i >= g.ids.length) {
    ui.late = null;
    return requestClose();
  }
  return openSheet({ ...lateSheet(open(g.ids[g.i]), g.i, g.ids.length), onClose: () => { ui.late = null; } });
}
/** مخرج واحد للمهمة المتأخرة: أصغرها، أو بكرة، أو امسحها، أو عدّيها. وكل واحد ليه «رجّع» في الرسالة. */
function lateFix(v, id) {
  if (!ui.late) return undefined;
  refreshToday();
  if (v === 'split') splitTask(id);
  else if (v === 'del') deleteItem('tasks', id);
  else if (v === 'tomorrow') {
    const t = state.tasks.find((x) => String(x.id) === String(id));
    if (t) {
      const old = t.due;
      patchItem('tasks', id, { due: addDays(state.today, 1) });
      toast('اتأجلت لبكرة', 'رجّع', () => patchItem('tasks', id, { due: old }));
    }
  }
  ui.late.i += 1;
  return showLate();
}

/** المهمة المتأخرة «٢٥ دقيقة بس»: مهمة صغيرة للنهارده، والكبيرة تروح «بعدين» من غير ما تتمسح. */
function splitTask(id) {
  const t = state.tasks.find((x) => String(x.id) === String(id));
  if (!t) return;
  refreshToday();
  const oldDue = t.due;
  const nid = addTask(splitTaskTitle(t.t), { due: state.today, pri: !!t.pri, goalId: t.goalId || '', cat: t.cat || '' });
  patchItem('tasks', id, { due: '' });
  haptic('tap');
  toast(`اتعملت «${splitTaskTitle(t.t)}» للنهارده، والكبيرة في «بعدين»`, 'رجّع', () => {
    patchItem('tasks', id, { due: oldDue });
    removeItem('tasks', nid);
  });
}
function deleteGoalStep(gid, sid) {
  const g = findGoal(gid);
  if (!g || !Array.isArray(g.steps)) return;
  const i = g.steps.findIndex((s) => String(s.id) === String(sid));
  if (i < 0) return;
  const gone = g.steps[i];
  patchItem('goals', gid, { steps: g.steps.filter((s) => s !== gone) });
  toast('اتمسحت الخطوة', 'رجّع', () => patchItem('goals', gid, { steps: putBack(findGoal(gid)?.steps, gone, i) }));
}
function addGoalStep(form) {
  const gid = form.dataset.gid;
  const inp = form.querySelector('[data-role="gstepin"]');
  const v = inp.value.trim();
  if (!v) return inp.focus();
  const g = findGoal(gid);
  if (!g) return undefined;
  inp.value = '';
  return appendGoalStep(g, v);
}
function appendGoalStep(g, t) {
  const id = uid();
  patchItem('goals', g.id, { steps: [...(g.steps || []), { id, t, done: false }] });
  toast('اتضافت الخطوة');
  return id;
}
function addGoalTask(form) {
  const gid = form.dataset.gid;
  const inp = form.querySelector('[data-role="gtaskin"]');
  const v = inp.value.trim();
  if (!v) return inp.focus();
  inp.value = '';
  if (tryAddTodayTask(v, { goalId: gid })) toast('اتضافت لمهام النهارده ✓');
  return undefined;
}
function openGoalArchive(id) {
  const g = findGoal(id);
  if (!g) return;
  ui.gdet = null;
  openSheet({ ...goalArchiveSheet(g), draft: `garch:${g.id}` });
  const ta = sheetEl()?.querySelector('[data-role="gnote"]');
  if (ta) ta.focus({ preventScroll: true });
}
function incrementGoal(id, delta = 1) {
  const g = findGoal(id);
  if (!g) return;
  const next = Math.max(0, (+g.cur || 0) + delta);
  const reached = +g.target > 0 && next >= +g.target;
  haptic(reached ? 'done' : 'tap');
  patchItem('goals', id, { cur: next });
  if (reached) toast(`عاش! وصلت لـ ${fmtNum(next)} ${g.unit || ''} — تقدر تأرشف «${g.t}» ✓`);
}
function saveGoalArchive(id) {
  const g = findGoal(id);
  const isGoal = itemKind(g) === 'goal';
  const note = (sheetEl()?.querySelector('[data-role="gnote"]')?.value || '').trim();
  patchItem('goals', id, { done: true, f: false, st: 'active', dAt: Date.now(), ...(note ? { note } : {}) });
  haptic('done');
  const nextFrozen = sysNow().frozenProjects;
  if (!isGoal && nextFrozen.length) {
    openSheet(nextProjectSheet(g?.t || 'المشروع', nextFrozen));
    toast('عاش! المشروع خلص ✓');
    return;
  }
  requestClose();
  ui.planView = 'now';
  render();
  toast(isGoal ? 'عاش! الهدف خلص ✓' : 'عاش! المشروع خلص ✓');
}
function deleteGoal(id) {
  const r = removeItem('goals', id);
  if (!r) return;
  if (isSheetOpen()) requestClose();
  toast(`اتمسح "${r.item.t}"`, 'رجّع', () => restoreItem('goals', r));
}
function ideaToGoal(id) {
  if (!keepIdeaEdit(id)) return;
  const idea = state.ideas.find((x) => String(x.id) === String(id));
  if (!idea) return;
  const pMap = { شغل: 'work', مشروع: 'work', تعلم: 'growth', شخصي: 'health' };
  const areas = activeLifeAreas(state.settings);
  const guessed = pMap[idea.c] || 'work';
  const p = areas.some((a) => a.id === guessed) ? guessed : (areas[0]?.id || 'work');
  openFilterSheet({ t: idea.t.replace(/\s+/g, ' ').trim().slice(0, 90), p, kind: 'project', st: 'frozen' });
}

// ---------- الدوسات ----------
document.addEventListener('click', async (e) => {
  if (e.target.id === 'ov') return requestClose({ dismiss: true });
  const b = e.target.closest('button');
  if (!b) return;
  if (b.closest('.yd-box') && line.justSwapped()) return;
  if (!b.matches('.ht')) endFx(); // دوسة جديدة: أي حركة شغّالة بتخلص في لحظتها
  if ('close' in b.dataset) return requestClose({ dismiss: true });

  const rg = b.closest('[data-rate]');
  if (rg && b.dataset.v) {
    const k = rg.dataset.rate;
    // في كارت الطاقة: بعد ما تختار الرقم، العمود بيتقفل وتشوف طوله اتغيّر
    if (rg.closest('.en-pick')) ui.enPick = null;
    const nv = rg.dataset.kind === 'count' ? rateTap(state.day[k], +b.dataset.v) : rateSet(state.day[k], +b.dataset.v);
    setK(k, nv);
    return lowEnergyAsk(k, nv);
  }
  if (b.dataset.set) {
    const k = b.dataset.set;
    const next = String(state.day[k] ?? '') === b.dataset.v ? '' : b.dataset.v;
    setK(k, next);
    return undefined;
  }
  if (b.dataset.tri) {
    if (hold?.fired && hold.b === b) { hold = null; return undefined; }
    // العادة فيها «لأ» (فاضية ← تم ← جزئي ← لأ)، والباقي (زي الإرهاق) من غيرها
    const k = b.dataset.tri;
    const habit = b.classList.contains('ht');
    const before = state.day[k];
    const next = (habit ? cycleHabit : cycleTri)(before);
    haptic(next === 2 ? 'done' : 'tap');
    const at = habit && corner(b);
    const was = pointsOn(state.cur);
    setK(k, next);
    if (habit) {
      earned(at, pointsOn(state.cur) - was);
      habitMarked(b.isConnected ? b : $(`#view .ht[data-tri="${k}"]`), next === 2, isRihla() ? was : null);
    }
    // أول «تم» على عادة ليها تفاصيل (زي دقايق التمرين) وتفاصيلها فاضية: شاشتها بتفتح عشان تسجّلها بالمرة.
    // جوه شاشة (زي «عادات لسه فاضية») لأ: الشاشة اللي إنت فيها ماتتقفلش. وبعد كده التفاصيل بدوسة طويلة على البلاطة
    const h = habit && !b.closest('#ov') ? activeHabits(state.settings).find((x) => x.k === k) : null;
    if (h && habitAsksDetail(state.day, h, before, next)) openNamed(`hd:${k}`);
    return undefined;
  }
  const sg = b.closest('[data-seg]');
  if (sg && b.dataset.v) {
    const k = sg.dataset.seg;
    return setK(k, state.day[k] === b.dataset.v ? '' : b.dataset.v);
  }

  const id = b.dataset.id;
  switch (b.dataset.act) {
    // الصلوات الـ ٥ بتقييم الخشوع والاستعداد (١–٥) + التوافق مع التبديل القديم
    case 'prayer': {
      const patch = togglePrayer(state.day, b.dataset.p);
      if (patch) {
        haptic('tap');
        setMany(patch);
        prayed($(`#view .ps5[data-p="${b.dataset.p}"] .ps5-v`));
      }
      return undefined;
    }
    case 'praypick':
      ui.prayPick = ui.prayPick === b.dataset.p ? null : b.dataset.p;
      haptic('tap');
      return render();
    case 'prayrate': {
      const v = +b.dataset.v || 0;
      const patch = setPrayerScore(state.day, b.dataset.p, v);
      ui.prayPick = null;
      if (patch) {
        haptic(v > 0 ? 'done' : 'tap');
        setMany(patch);
        if (v > 0) prayed($(`#view .ps5[data-p="${b.dataset.p}"] .ps5-v`));
      } else {
        render();
      }
      return undefined;
    }
    case 'eodtoggle':
      ui.closeOpen = !ui.closeOpen;
      return render();
    // «خلاص»: القفلة ليها آخر. اليوم بيتعلّم إنه اتقفل، والكارت بيصغر وينزل تحت
    case 'eodclose':
      if (b.dataset.v === '1') {
        ui.closeOpen = false;
        setK('closed', '1');
        return toast(state.cur === state.today ? 'اليوم اتقفل. تصبح على خير' : 'اليوم ده اتقفل', 'رجّع', undoDay({ closed: '' }));
      }
      return setK('closed', '');
    case 'line':
      refreshToday();
      return line.act(b);
    case 'mtog':
      ui.mOpen = !ui.mOpen;
      return render();
    // «خطوة لبكرة» من التقرير وفيه سطر معتمد: «بدّلها» أو «سيب المعتمدة»
    case 'tmrswap': {
      const nx = ui.tmrAsk;
      ui.tmrAsk = null;
      if (nx?.journal) return writeTomorrow(nx, true);
      requestClose();
      return nx ? writeTomorrow(nx) : undefined;
    }
    case 'tmrkeep':
      ui.tmrAsk = null;
      return requestClose();
    case 'latefix': return openLateTriage();
    case 'lfix': return lateFix(b.dataset.v, b.dataset.id);
    // «حالتي»: الحالة (نفسها تاني = اقفل اللحظة)، والأسباب و«هتعمل إيه» بيتعلّموا في مكانهم من غير رسم.
    // الساعة أو الفترة اللي جت من توست «ليه؟» تبع الحالة دي بس، فحالة تانية بتتسجل بساعة التسجيل
    case 'mok': {
      const k = b.dataset.v;
      ui.mo = ui.mo?.k === k ? null : { k, why: [], other: '', doing: '', stepOn: false, step: '', at: '', p: '' };
      haptic('tap');
      return redrawState();
    }
    case 'mowhy': {
      if (!ui.mo) return undefined;
      const v = b.dataset.v;
      const on = !ui.mo.why.includes(v);
      ui.mo.why = on ? [...ui.mo.why, v] : ui.mo.why.filter((x) => x !== v);
      b.setAttribute('aria-pressed', on);
      return haptic('tap');
    }
    case 'modo': {
      if (!ui.mo) return undefined;
      ui.mo.doing = ui.mo.doing === b.dataset.v ? '' : b.dataset.v;
      for (const x of $$('[data-act="modo"]', sheetEl())) x.setAttribute('aria-pressed', x.dataset.v === ui.mo.doing);
      return haptic('tap');
    }
    case 'mostep':
      if (!ui.mo) return undefined;
      ui.mo.stepOn = !ui.mo.stepOn;
      redrawState();
      if (ui.mo.stepOn) sheetEl()?.querySelector('[data-role="mostepin"]')?.focus({ preventScroll: true });
      return undefined;
    case 'mosave': return saveMoment();
    case 'mocancel':
      ui.mo = null;
      return redrawState();
    // «بقيت عامل إزاي؟»: من «حالتي» أو من كارت «دلوقتي» في «الوقت» (نفس الإجابة تاني بتشيلها)
    case 'mores': {
      const m = dayMoments(state.day).find((x) => x.id === b.dataset.id);
      if (!m) return undefined;
      haptic('tap');
      setK('moments', setMomentRes(state.day.moments, m.id, b.dataset.v));
      if (ui.st) return redrawState();
      return toast(`بعد «${kindLabel(m.k)}»: ${resLabel(b.dataset.v)}`);
    }
    case 'model': {
      const key = state.cur;
      const list = dayMoments(state.day);
      const m = list.find((x) => x.id === b.dataset.id);
      if (!m) return undefined;
      setK('moments', removeMoment(list, m.id));
      redrawState();
      return toast(`اتمسحت لحظة «${kindLabel(m.k)}»`, 'رجّع', () => {
        const cur = dayMoments(dayDataNow(key));
        if (!cur.some((x) => x.id === m.id)) writeDayKey(key, 'moments', [...cur, m]);
        redrawState();
      });
    }
    case 'moall':
      if (ui.st) ui.st.all = !ui.st.all;
      return redrawState();
    case 'playsopen':
      if (ui.st) ui.st.plays = !ui.st.plays;
      return redrawState();
    case 'playdel': {
      const k = b.dataset.v;
      const list = playsFor(state.settings, k);
      const gone = list[+b.dataset.i];
      if (gone == null) return undefined;
      const before = state.settings.plays;
      patchSettings(playsPatch(state.settings, k, list.filter((_, j) => j !== +b.dataset.i)));
      redrawState();
      return toast(`اتشالت «${gone}»`, 'رجّع', () => {
        patchSettings({ plays: before });
        redrawState();
      });
    }
    // الكافيين +/-
    case 'cafstep': {
      const next = Math.max(0, (+state.day.caf || 0) + (+b.dataset.d || 0));
      return setK('caf', next || '');
    }
    // الشغل: إجازة + نقل من تاب الوقت
    case 'workoff':
      setK('workOff', state.day.workOff ? '' : true);
      return undefined;
    case 'workfromtime': {
      // لو ملاحظات تاب الوقت قسمت الشغل لأجزاء بأسامي، كل جزء بيروح لتصنيف لوحده (اسمه وساعاته)
      const rows = partsToWorkRows(catParts(state.day, 'work', state.settings.dayStart));
      if (rows.length > 1 || rows[0]?.p) {
        const keys = [1, 2, 3, 4].flatMap((i) => [`w${i}p`, `w${i}h`]);
        const before = Object.fromEntries(keys.map((k) => [k, state.day[k] ?? '']));
        const patch = {};
        [1, 2, 3, 4].forEach((i) => {
          const r = rows[i - 1];
          patch[`w${i}p`] = r ? r.p : '';
          patch[`w${i}h`] = r ? String(r.h) : '';
        });
        setMany(patch);
        // عدد خانات التصنيفات بيتحسب وقت ما الشاشة بتتفتح، فبنفتحها تاني عشان التصنيفات الجديدة تبان (زي «+ تصنيف تاني»)
        ui.workRows = rows.length;
        if (ui.guide) showStep();
        else openNamed('work', { keepRows: true });
        const total = rows.reduce((a, r) => a + r.h, 0);
        const where = rows.length === 1 ? 'لتصنيف ١' : rows.length === 2 ? 'لتصنيفين' : `لـ ${fmtNum(rows.length)} تصنيفات`;
        return toast(`اتنقلت ${fmtHours(total)} ${where}`, 'رجّع', undoDay(before));
      }
      const h = b.dataset.h;
      const before = state.day.w1h ?? '';
      setK('w1h', h);
      return toast(`اتنقلت ${fmtHours(+h)} لتصنيف ١`, 'رجّع', undoDay({ w1h: before }));
    }
    // الفلوس: ماصرفتش + تعديل مصروف + دخل
    case 'nospend':
      setK('noSpend', state.day.noSpend ? '' : true);
      return undefined;
    case 'editexp': return sameMovement(b, state.day.exp?.[+b.dataset.i]) ? openExpEdit(+b.dataset.i) : staleMovement();
    case 'eecat':
      if (ui.ee) {
        ui.ee.c = b.dataset.c;
        for (const x of sheetEl().querySelectorAll('[data-act="eecat"]')) {
          const on = x.dataset.c === ui.ee.c;
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', on);
        }
      }
      return undefined;
    case 'saveexpbtn': return saveExpEdit();
    case 'delexp': {
      const modal = 'closeAfter' in b.dataset;
      const index = modal ? currentExpenseIndex(ui.ee, state.cur, state.day.exp || []) : +b.dataset.i;
      if (index < 0 || (!modal && !sameMovement(b, state.day.exp?.[index]))) return staleMovement();
      deleteExpense(index);
      if (modal) requestClose();
      return undefined;
    }
    case 'inccat':
      ui.inccat = b.dataset.c;
      return updateView();
    case 'mmode':
      ui.mmode = b.dataset.v === 'inc' ? 'inc' : 'exp';
      updateView();
      return $(`[data-role="${ui.mmode === 'inc' ? 'iamt' : 'mamt'}"]`)?.focus({ preventScroll: true });
    case 'mcatall':
      ui.mcatAll = !ui.mcatAll;
      return refreshExpCats();
    case 'delinc': return sameMovement(b, state.day.inc?.[+b.dataset.i]) ? deleteIncome(+b.dataset.i) : staleMovement();
    case 'acnew': return openAcNew();
    case 'acname': return setAcName(b.dataset.v);
    case 'acopen': return openAc(b.dataset.id);
    case 'acfdel': return delAcFlow(b);
    case 'acdef': return setAcDef(b);
    case 'acdel':
      if (await deleteAc(b.dataset.id) && 'closeAfter' in b.dataset) requestClose();
      return undefined;
    case 'trnew': return openTr();
    case 'trf': return pickTr('f', b.dataset.id);
    case 'trt': return pickTr('t', b.dataset.id);
    case 'mac':
      ui.mac = b.dataset.id;
      return updateView();
    case 'eeac':
      if (!ui.ee) return undefined;
      ui.ee.ac = b.dataset.id;
      for (const x of sheetEl()?.querySelectorAll('[data-act="eeac"]') || []) {
        x.classList.toggle('on', x.dataset.id === b.dataset.id);
        x.setAttribute('aria-pressed', x.dataset.id === b.dataset.id);
      }
      return undefined;
    case 'svnew': return openSvNew();
    case 'svopen': return openSv(b.dataset.id);
    case 'svout': return svMove(-1);
    case 'svmdel': return delSvMove(b);
    case 'svdel':
      deleteSv(b.dataset.id);
      if ('closeAfter' in b.dataset) requestClose();
      return undefined;
    case 'rcnew': return openRc(null);
    case 'rcopen': return openRc(b.dataset.id);
    case 'rckind': return setRcKind(b.dataset.v);
    case 'rccat': return setRcCat(b.dataset.c);
    case 'rctwo': return setRcTwo(b.dataset.v === '2');
    case 'duego': return document.querySelector('[data-out="mdue"]')?.scrollIntoView({ block: 'start' });
    case 'rcdo': return doRc(b);
    case 'rcundo': return undoRc(b.dataset.id, 'get' in b.dataset, state.today, b.dataset.movement);
    case 'rcdel':
      deleteRc(b.dataset.id);
      if ('closeAfter' in b.dataset) requestClose();
      return undefined;
    case 'mview':
      ui.mview = b.dataset.v === 'all' ? 'all' : 'day';
      return updateView();
    case 'dbtnew': return openDebtNew(b.dataset.v);
    case 'dbtdir': return setDebtDir(b.dataset.v);
    case 'dbtopen': return openDebt(b.dataset.id);
    case 'dbtpdel': return delDebtPay(b);
    case 'dbtdel':
      if (deleteDebt(b.dataset.id) && 'closeAfter' in b.dataset) requestClose();
      return undefined;
    case 'delleginc': {
      const old = state.day.income;
      setK('income', '');
      return toast('اتمسح الدخل', 'رجّع', undoDay({ income: old }));
    }
    // التنقل بين الأيام
    case 'day':
      if (isSheetOpen()) requestClose();
      return goTo(b.dataset.key);
    case 'today':
      if (isSheetOpen()) requestClose();
      refreshToday();
      return goTo(state.today);
    case 'month': return openMonth({ weekly: b.dataset.mode === 'week', key: b.dataset.key, lifeFirst: 'life' in b.dataset });
    case 'period-mode': ui.weekly = b.dataset.mode === 'week'; return moveMonth(0);
    case 'mprev': return moveMonth(-1);
    case 'mnext': return moveMonth(1);
    case 'mnow': ui.month = state.today; return moveMonth(0);
    case 'calstart':
      requestClose({ dismiss: true });
      refreshToday();
      return line.act(b);
    case 'wprev': return goTo(addDays(state.cur, -7));
    case 'wnext': return goTo(addDays(state.cur, 7));
    case 'scroll': {
      // القسم ممكن يكون في غرفة تانية من غرف «اليوم»: نفتحها الأول وبعدين ننزل له
      const to = b.dataset.to;
      if (!document.getElementById(to) && ROOM_OF[to]) {
        ui.room = { v: ROOM_OF[to], def: $('.day-rooms')?.dataset.def || 'habits' };
        render();
      }
      return (document.getElementById(to) || document.getElementById(b.dataset.alt || ''))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // خريطة اللعبة كاملة: المستوى والسلسلة والدروع، ونقط اليوم، والمحطات، والشارات
    case 'points': return openSheet(pointsSheet(gameFor(), { isToday: state.cur === state.today }));
    // ---------- خريطة الورقة ----------
    case 'map': openSheet(worldSheet(worldNow())); return sheetEl().classList.add('j-full', 'wm-sh');
    case 'wmpick':
      $$('[data-act="wmpick"]', sheetEl()).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      return setHtml(sheetEl().querySelector('.wm-card'), worldCard(b.dataset.v));
    case 'wmgo': return goPlace(b.dataset.v);
    case 'room':
      ui.room = { v: b.dataset.v, def: b.closest('.day-rooms')?.dataset.def || 'habits' };
      render();
      return window.scrollTo(0, 0);
    // تاب «الوقت»
    case 'timecat':
      // من جوه شاشة (زي «سجّله في الوقت» في شاشة النوم): الشاشة بتتقفل الأول
      if (isSheetOpen()) requestClose();
      ui.tbrush = b.dataset.c;
      state.tab = 'time';
      render();
      return window.scrollTo(0, 0);
    case 'tbrush':
      ui.tbrush = b.dataset.c;
      return render();
    case 'tptog': {
      // فتح/قفل فترة بإيدك: بيغلب القاعدة لحد ما تغيّر اليوم المفتوح
      ui.topen = { [state.cur]: { ...(ui.topen?.[state.cur] || {}), [b.dataset.p]: b.getAttribute('aria-expanded') !== 'true' } };
      return render();
    }
    // «اللي اتسجل» من أول الفترة: سطر واحد لحد ما تفتحه، وكل فترة لوحدها
    case 'tpast': {
      const was = ui.tpast?.[state.cur] || {};
      ui.tpast = { [state.cur]: { ...was, [b.dataset.p]: !was[b.dataset.p] } };
      return render();
    }
    // «الساعات الجاية» في الفترة اللي إنت فيها: مقفولة لحد ما تفتحها، ولما اليوم يتغيّر بترجع تتقفل
    case 'tlater':
      ui.tlater = { [state.cur]: !ui.tlater?.[state.cur] };
      return render();
    case 'hnow': return paintNow(b.dataset.h, b.dataset.c, b.dataset.half);
    case 'hset': return paintHour(b.dataset.h, b.dataset.half);
    case 'hedit': return openHourEdit(+b.dataset.h, b.dataset.half);
    case 'hcat':
      if (ui.hf) { ui.hf.c = b.dataset.c; updateHourSheet(sheetEl(), ui.hf, state, hourNames(ui.hf.c)); }
      return undefined;
    case 'hspan':
      if (ui.hf) { ui.hf.span = +b.dataset.n; updateHourSheet(sheetEl(), ui.hf, state, hourNames(ui.hf.c)); }
      return undefined;
    case 'hname': {
      // اسم من اللي سجّلتهم قبل كده: بيتكتب في الملاحظة بنفس الشكل، والدوسة التانية عليه بتمسحه
      const inp = sheetEl()?.querySelector('[data-role="hnote"]');
      if (!ui.hf || !inp) return undefined;
      const v = partKey(inp.value) === partKey(b.dataset.v) ? '' : b.dataset.v;
      inp.value = v;
      ui.hf.t = v;
      updateHourSheet(sheetEl(), ui.hf, state, hourNames(ui.hf.c));
      return undefined;
    }
    case 'hsave': return saveHourSheet();
    case 'hclear': return clearHourSheet();
    case 'guide': return startGuide(b.dataset.q);
    case 'hrestno': {
      // «الباقي كله لأ»: كل عادة لسه فاضية تبقى «لأ». والزراير اللي في الشاشة بتتحدّث لوحدها
      const left = habitsUnlogged(state.day, state.settings);
      if (!left.length) return toast('مفيش عادات فاضية');
      setMany(Object.fromEntries(left.map((h) => [h.k, HABIT_NO])));
      haptic('tap');
      const n = left.length;
      return toast(`اتسجل «لأ» لـ ${n === 1 ? 'عادة واحدة' : n === 2 ? 'عادتين' : `${fmtNum(n)} ${n <= 10 ? 'عادات' : 'عادة'}`}`);
    }
    case 'gnext': return nextStep();
    case 'jmoment':
      ui.st = ui.mo = ui.stDays = null;
      return openJournal({ day: state.cur, sourceMoment: id });
    case 'jnew': return openJournal({ day: writing?.fields.day || state.today });
    case 'jarchive': return openJournal({ archive: true });
    case 'jedit': return openJournal({ id });
    case 'jstorage': return openJournal({ settings: true });
    case 'jchoose': return setJournalStorage(b.dataset.v);
    case 'jai': return journalClick(b);
    case 'jdelete': return removeWriting(b);
    case 'retry-save':
      if (await flush()) toast('التعديلات اتحفظت على الجهاز');
      return;
    case 'jretry': return writing?.conflict ? writing.copy() : writing?.flush();
    case 'sheet': return openNamed(b.dataset.sheet);
    case 'workmore':
      ui.workRows = (ui.workRows || 1) + 1;
      return 'guide' in b.dataset ? showStep() : openNamed('work', { keepRows: true });
    case 'tab':
      if (b.dataset.tab !== state.tab) line.settle();
      state.tab = b.dataset.tab;
      render();
      return window.scrollTo(0, 0);
    case 'cat':
      ui.cat = b.dataset.c;
      ui.catManual = true;
      return syncExpCatBtns(ui.cat);
    // المهام
    case 'tpri': ui.tpri = !ui.tpri; return updateView();
    case 'twhen': ui.twhen = b.dataset.v; return updateView();
    case 'tcat': ui.tcat = b.dataset.v; return updateView();
    case 'tgoal': ui.tgoal = id || ''; return updateView();
    case 'tfilt': ui.tfilt = b.dataset.v; return updateView();
    case 'tdone': return toggleTask(id, b);
    case 'tmove': return moveTask(id);
    case 'tdel': return deleteItem('tasks', id);
    case 'tedit': return openTaskEdit(id);
    case 'tewhen': if (ui.te) { ui.te.when = b.dataset.v; refreshTaskEditSheet(); } return undefined;
    case 'tepri': if (ui.te) { ui.te.pri = !ui.te.pri; refreshTaskEditSheet(); } return undefined;
    case 'tecat': if (ui.te) { ui.te.cat = b.dataset.v; refreshTaskEditSheet(); } return undefined;
    case 'tegoal': if (ui.te) { ui.te.goalId = id || ''; refreshTaskEditSheet(); } return undefined;
    case 'tesave': return saveTaskEdit();
    case 'tedel': if (ui.te) { const tid = ui.te.id; requestClose(); deleteItem('tasks', tid); } return undefined;
    // الأفكار
    case 'icat': ui.icat = b.dataset.c; return updateView();
    case 'ifilt': ui.ifilt = b.dataset.v; return updateView();
    case 'iedit': return openIdeaEdit(id);
    case 'iecat':
      if (ui.ie) {
        ui.ie.c = b.dataset.c;
        for (const x of sheetEl().querySelectorAll('[data-act="iecat"]')) x.setAttribute('aria-pressed', x.dataset.c === ui.ie.c);
      }
      return undefined;
    case 'iesave': return saveIdeaEdit();
    case 'iedel': if (ui.ie) { const iid = ui.ie.id; requestClose(); deleteItem('ideas', iid); } return undefined;
    case 'itask': return ideaToTask(id);
    case 'ipin': {
      const it = state.ideas.find((x) => String(x.id) === id);
      if (!it) return undefined;
      patchItem('ideas', id, { pin: !it.pin });
      b.textContent = it.pin ? 'شيل التثبيت' : 'ثبّتها فوق'; // الشاشة مابتترسمش تاني عشان اللي بتكتبه مايضيعش
      b.setAttribute('aria-pressed', String(!!it.pin));
      return toast(it.pin ? 'اتثبّتت فوق' : 'اتشال التثبيت');
    }
    case 'idel': return deleteItem('ideas', id);
    case 'igoal': return ideaToGoal(id);
    // 2026-12-15: الاختصار بيروح لنفس صفحة «حياتي» في الخطة عشان ميبقاش ليها بيتين
    case 'jrwords': case 'jredit': case 'jrbegin': case 'jranswer': case 'jrshow': case 'jrstop':
      return wordsAction(b);
    case 'wordexample': {
      const input = sheetEl().querySelector('[data-role="deck"]');
      if (!input.value.trim()) input.value = 'alert | تنبيه | I received an alert.\nreview | يراجع | Please review your notes.\nevidence | دليل | We found evidence.';
      else toast('امسح النص الأول لو عايز تجرّب المثال');
      return;
    }
    case 'wordsave': return saveWords(id);
    case 'dreamedit': return editDream(id);
    case 'dreamsave': return saveDream(id);
    case 'dreamplan': {
      const idea = state.ideas.find(i => String(i.id) === id);
      if (idea) openFilterSheet({ kind: 'goal', t: idea.t, why: idea.dreamWhy });
      return;
    }
    case 'lifemoment':
      state.tab = 'day';
      await goTo(b.dataset.key);
      render();
      return window.scrollTo(0, 0);
    case 'life':
      state.tab = 'tasks';
      ui.planView = 'areas';
      render();
      return window.scrollTo(0, 0);
    case 'lifehome':
      state.tab = b.dataset.tab;
      await goTo(state.today);
      render();
      return window.scrollTo(0, 0);
    case 'profsave': return saveProfileSheet(b);
    case 'proftone': return useToneSuggestion();
    case 'lifeintro': return openSheet(lifeIntroSheet(state.settings.lifeIntro));
    case 'lifeintrosave':
      patchSettings({ lifeIntro: sheetEl().querySelector('[data-role="lifeintro"]').value });
      return requestClose();
    case 'planview':
      ui.planView = b.dataset.v;
      render();
      return window.scrollTo(0, 0);
    // «اتجاهي»
    case 'dirrange':
      ui.dirRange = b.dataset.v;
      return render();
    case 'expchange':
      state.tab = 'dir';
      ui.dirEdit = true;
      render();
      return $('#dir-rules')?.scrollIntoView({ block: 'start' });
    case 'diredit':
      flushReview();
      ui.dirEdit = !ui.dirEdit;
      return render();
    case 'dirmore':
      ui.dirMore = !ui.dirMore;
      return render();
    case 'dirpick': ui.dirPick = b.dataset.v; return render();
    case 'dirlist':
      ui.dirLists = { ...ui.dirLists, [b.dataset.v]: !ui.dirLists[b.dataset.v] };
      return render();
    case 'dirrule': {
      flushReview();
      const rn = rulesNow(allDaysSync(), state.today);
      // عندك تجربة شغّالة: اللي اخترتها بتبدأ السبت، والحالية بتكمّل بعلاماتها لآخر الأسبوع
      if (rn.rules.length) return nextExperiment(b.dataset.t, 'بقت تجربة الأسبوع الجاي');
      haptic('done');
      writeDayKey(rn.src, 'rvw', patchReview(seedRules(rn.src), { rule: rn.free, value: b.dataset.t }));
      return toast('اتضافت تجربة الأسبوع، علّم عليها كل يوم');
    }
    case 'expkeep': {
      const ex = experimentOf(rulesNow(allDaysSync(), state.today));
      return ex ? nextExperiment(ex.t, 'هتكمّل معاك الأسبوع الجاي') : undefined;
    }
    // «قرّر» (من «الخطة» و«اتجاهي» وتفاصيل المشروع)
    case 'decide': return openDecide(id);
    case 'decpick': return openDecide(id, true);
    case 'decback': return openDecide(ui.dec?.id);
    case 'decset': return setDue(id, b.dataset.v);
    case 'decsave': {
      const to = sheetEl()?.querySelector('[data-role="decto"]')?.value || '';
      if (to <= state.today) return toastErr('اختار يوم بعد النهارده');
      return setDue(id, to);
    }
    case 'rvtick': {
      const key = b.dataset.k;
      const i = +b.dataset.i;
      const rvt = dayDataNow(key).rvt;
      const next = cycleRule(rvt?.[i]);
      haptic(next === 2 ? 'done' : 'tap');
      return writeDayKey(key, 'rvt', patchRuleTick(rvt, i, next));
    }
    case 'planfrozen': state.tab = 'tasks'; ui.planView = 'frozen'; ui.ftype = b.dataset.v === 'done' ? 'done' : 'all'; render(); return window.scrollTo(0, 0);
    case 'gplan': state.tab = 'tasks'; ui.planView = 'now'; render(); return window.scrollTo(0, 0);
    case 'gtasks': state.tab = 'tasks'; ui.planView = 'now'; render(); return window.scrollTo(0, 0);
    case 'ftype': ui.ftype = b.dataset.v; return render();
    case 'farea': ui.farea = b.dataset.v; return render();
    case 'fltform':
      return openFilterSheet({
        kind: b.dataset.kind || undefined,
        p: b.dataset.p || undefined,
        st: b.dataset.st || undefined,
        parentId: b.dataset.parent || undefined,
        fromArea: b.dataset.from === 'area',
      });
    case 'fltedit': return openFilterEdit(id);
    case 'fltp':
      if (ui.flt) {
        ui.flt.p = b.dataset.v;
        ui.flt.parentId = '';
        ui.flt.newGoal = false;
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
      }
      return undefined;
    case 'fltkind':
      if (ui.flt) {
        ui.flt.kind = b.dataset.v;
        if (!ui.flt.id) ui.flt.parentId = '';
        ui.flt.newGoal = false;
        ui.flt.swapTaskId = '';
        if (ui.flt.kind === 'project' && !ui.flt.id) ui.flt.st = projectToFreeze(state.goals) ? 'frozen' : 'active';
        else if (ui.flt.kind === 'habit' || ui.flt.kind === 'task') ui.flt.st = 'active';
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
      }
      return undefined;
    case 'fltst':
      if (ui.flt) {
        ui.flt.st = b.dataset.v === 'frozen' ? 'frozen' : 'active';
        ui.flt.done = false;
        ui.flt.swapTaskId = '';
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, false);
      }
      return undefined;
    case 'fltpar':
      if (ui.flt) {
        if (b.dataset.v === '__new__') {
          ui.flt.newGoal = !ui.flt.newGoal;
          ui.flt.parentId = '';
        } else {
          ui.flt.newGoal = false;
          ui.flt.parentId = b.dataset.v;
        }
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
        if (ui.flt.newGoal) sheetEl()?.querySelector('[data-role="fltnewg"]')?.focus();
      }
      return undefined;
    case 'fltpri':
      if (ui.flt) { ui.flt.pri = !ui.flt.pri; updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true); }
      return undefined;
    case 'fltlinkp':
      if (ui.flt) { ui.flt.linkActive = !ui.flt.linkActive; updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true); }
      return undefined;
    case 'flttrack':
      if (ui.flt) {
        const tr = b.dataset.v || 'none';
        ui.flt.track = tr;
        if (tr === 'habit') {
          const def = defaultHabitTrack(ui.flt.p);
          ui.flt.src = def.src;
          ui.flt.unit = def.unit;
        } else if (tr === 'time') {
          const def = defaultTimeTrack(ui.flt.p);
          ui.flt.src = def.src;
          ui.flt.unit = def.unit;
        } else if (tr === 'manual') {
          ui.flt.src = {};
        } else {
          ui.flt.src = {};
        }
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
      }
      return undefined;
    case 'flthsrc':
      if (ui.flt) {
        const div = +b.dataset.div || 1;
        ui.flt.src = { kind: b.dataset.sk || 'days', k: b.dataset.k, ...(div > 1 ? { div } : {}) };
        ui.flt.unit = b.dataset.u || '';
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
      }
      return undefined;
    case 'flttcat':
      if (ui.flt) {
        const c = b.dataset.v || 'learn';
        ui.flt.src = { kind: c === 'work' ? 'work' : 'cat', c };
        ui.flt.unit = 'ساعة';
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
      }
      return undefined;
    case 'fltswap':
      if (ui.flt) {
        ui.flt.swapTaskId = String(ui.flt.swapTaskId) === String(id) ? '' : id;
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state);
      }
      return undefined;
    case 'fltsave': return saveFilterSheet();
    // تفاصيل وتجميد وإلغاء تجميد المشاريع والأهداف والعادات والمهام
    case 'gopen': return openGoalDetail(id);
    case 'ginc': return incrementGoal(id, 1);
    case 'gfreeze': return freezeGoal(id);
    case 'gunfreeze': return unfreezeGoal(id);
    case 'gswapdo': return doProjectSwap(id);
    case 'hfreeze': return setHabitActive(b.dataset.k, false);
    case 'hunfreeze': return setHabitActive(b.dataset.k, true);
    case 'tfreeze': return freezeTask(id);
    case 'tactivate': return activateTaskForToday(id);
    case 'tswapdo': return doTaskSwap(b.dataset.swap);
    case 'tswapfreeze': return doTaskSwapFreeze();
    case 'gstog': return toggleGoalStep(b.dataset.gid, b.dataset.sid, b);
    // ضد «كله أو مفيش»
    case 'hgrp':
      ui.hOpen[id] = !ui.hOpen[id];
      return render();
    case 'mindo': return doMinimum(b.dataset.gid);
    case 'rescue': return setRescue(b.dataset.v === '1');
    case 'tsplit': return splitTask(id);
    case 'tpost': return openTaskEdit(id, { postpone: true });
    case 'fltminm':
      if (ui.flt) {
        ui.flt.minMode = b.dataset.v;
        updateFilterSheet(sheetEl(), ui.flt, sysNow(), state, true);
      }
      return undefined;
    case 'gsdel': return deleteGoalStep(b.dataset.gid, b.dataset.sid);
    case 'garchopen': return openGoalArchive(id);
    case 'garchsave': return saveGoalArchive(id);
    case 'gdel': return deleteGoal(id);
    // مجالات الحياة القابلة للتخصيص
    case 'laform': return openLifeAreaForm(id);
    case 'laico':
      if (ui.laf) {
        ui.laf.icon = b.dataset.v;
        for (const x of sheetEl().querySelectorAll('[data-act="laico"]')) x.setAttribute('aria-pressed', x.dataset.v === ui.laf.icon);
      }
      return undefined;
    case 'lasave': return saveLifeAreaForm();
    case 'ladel': return deleteLifeAreaForm();
    // جلسة مراجعة المجمّد (نهاية الفترة)
    case 'grevstart': return startGoalReview(b.dataset.pid || null);
    case 'grevdone': return dismissReviewBanner(b.dataset.pid || null);
    case 'grevact': return reviewActivate(id);
    case 'grevkeep': return reviewKeep(id);
    case 'grevdrop': return reviewDrop(id);
    case 'grevback':
      if (ui.rev) {
        ui.rev._handoff = true;
        showReviewStep();
        ui.rev._handoff = false;
      } else {
        requestClose();
      }
      return undefined;
    // الفترات وتحدّي الفترة
    case 'pdetail': return openPeriodDetail(id);
    case 'ppast': return openSheet(pastPeriodsSheet(state, allDaysSync()));
    case 'pform': return openPeriodForm(id);
    case 'pflen':
      if (ui.pf) {
        ui.pf.len = +b.dataset.v;
        if (ui.pf.len > 0) {
          ui.pf.from = state.today;
          ui.pf.to = addDays(state.today, ui.pf.len - 1);
          if (ui.pf.gKind === 'build' || ui.pf.gKind === 'quit') {
            ui.pf.gTarget = String(Math.max(1, Math.round(ui.pf.len * 0.8)));
          }
        }
        updatePeriodForm(sheetEl(), ui.pf, state);
      }
      return undefined;
    case 'pgkind':
      if (ui.pf) {
        ui.pf.gKind = b.dataset.v;
        ui.pf.gSource = defaultPeriodSource(ui.pf.gKind);
        ui.pf.gUnit = defaultPeriodUnit(ui.pf.gKind, ui.pf.gSource);
        updatePeriodForm(sheetEl(), ui.pf, state);
      }
      return undefined;
    case 'pgsrc':
      if (ui.pf) {
        ui.pf.gSource = b.dataset.v;
        ui.pf.gUnit = defaultPeriodUnit(ui.pf.gKind, ui.pf.gSource);
        updatePeriodForm(sheetEl(), ui.pf, state);
      }
      return undefined;
    case 'pgdir':
      if (ui.pf) { ui.pf.gDir = b.dataset.v; updatePeriodForm(sheetEl(), ui.pf, state); }
      return undefined;
    case 'pfsave': return savePeriodForm();
    case 'pdel': return deletePeriod(id);
    case 'pglog': return logPeriodGoalDay(id, b.dataset.v);
    case 'pginc': return adjustPeriodGoalVal(id, 1);
    case 'pgdec': return adjustPeriodGoalVal(id, -1);
    case 'pgstep': return togglePeriodStep(id, b.dataset.sid);
    case 'pgstepdel': return deletePeriodStep(id, b.dataset.sid);
    // مقاييسي
    case 'mplus': return setMetric(id, (+(state.day.m?.[id]) || 0) + 1);
    case 'mtri': return setMetric(id, cycleTri(state.day.m?.[id]) || '');
    case 'medit': {
      const m = findMetric(id);
      if (!m) return undefined;
      openSheet(metricSheet(m));
      return afterOpen();
    }
    case 'mform': return openMetricForm(id);
    case 'mtoggle': {
      const m = findMetric(id);
      return m && patchItem('metrics', id, { on: !m.on });
    }
    case 'msugg': {
      const x = SUGGEST[+b.dataset.i];
      Object.assign(ui.mf, { n: x.n, t: x.t, u: x.u, a: x.a, w: x.w, newArea: false });
      const sh = sheetEl();
      sh.querySelector('[data-role="mname"]').value = x.n;
      sh.querySelector('[data-role="munit"]').value = x.u;
      return updateMetricForm(sh, ui.mf, state);
    }
    case 'mtype': ui.mf.t = b.dataset.v; return updateMetricForm(sheetEl(), ui.mf, state);
    case 'mwhen': ui.mf.w = b.dataset.v; return updateMetricForm(sheetEl(), ui.mf, state);
    case 'marea': Object.assign(ui.mf, { a: b.dataset.v, newArea: false }); return updateMetricForm(sheetEl(), ui.mf, state);
    case 'mareanew': {
      Object.assign(ui.mf, { newArea: true, a: '' });
      updateMetricForm(sheetEl(), ui.mf, state);
      const inp = sheetEl().querySelector('[data-role="marea"]');
      inp.value = '';
      return inp.focus();
    }
    case 'msave': return saveMetric();
    case 'mdel': return deleteMetric();
    // الإعدادات المنظّمة
    case 'settings': return openSettings();
    case 'setbudget':
      openSettings('targets');
      return sheetEl()?.querySelector('[data-setcfg="budget"]')?.focus({ preventScroll: true });
    case 'enpick':
      ui.enPick = ui.enPick === b.dataset.p ? null : b.dataset.p;
      return render();
    case 'sacc': {
      // ليست واحدة مفتوحة بس: فتح ليست بيقفل اللي قبلها
      const v = b.dataset.v;
      const opening = !ui.accOpen.has(v);
      ui.accOpen = new Set(opening ? [v] : []);
      updateSettings(sheetEl(), state, ui, sx());
      if (opening) showAcc(v);
      return;
    }
    case 'setdaystart':
      patchSettings({ dayStart: +b.dataset.v });
      return toast(`بداية اليوم بقت ${fmtNum(+b.dataset.v)} الفجر`);
    case 'lifesheet': return openSheet(lifeSheet(state.settings, state.today, todayClosed()));
    case 'lifeto': {
      const to = lifeStep(state.settings, state.today, +b.dataset.v);
      if (!to) return undefined;
      patchSettings({ lifeTo: to });
      drawLife();
      return sheetEl()?.querySelector(`[data-act="lifeto"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true });
    }
    case 'lifeon':
      patchSettings({ lifeOn: !state.settings.lifeOn });
      drawLife();
      return sheetEl()?.querySelector('[data-act="lifeon"]')?.focus({ preventScroll: true });
    case 'settoggle':
      return patchSettings({ [b.dataset.k]: !state.settings[b.dataset.k] });
    case 'hform': return openHabitForm(b.dataset.k);
    case 'hfgrp':
      if (ui.hbf) {
        ui.hbf.g = b.dataset.v;
        for (const x of sheetEl().querySelectorAll('[data-act="hfgrp"]')) x.setAttribute('aria-pressed', x.dataset.v === ui.hbf.g);
      }
      return undefined;
    case 'hfsave': return saveHabitForm();
    case 'hfdel': return deleteHabitForm();
    case 'hffreeze': return freezeHabitForm();
    case 'tctoggle': {
      const list = state.settings.timeCats.map((c) => (c.id === id ? { ...c, on: c.on === false } : c));
      return patchSettings({ timeCats: list });
    }
    case 'tcform': return openTimeCatForm(id);
    case 'tcfico':
      if (ui.tcf) {
        ui.tcf.icon = b.dataset.v;
        for (const x of sheetEl().querySelectorAll('[data-act="tcfico"]')) x.setAttribute('aria-pressed', x.dataset.v === ui.tcf.icon);
      }
      return undefined;
    case 'tcfcol':
      if (ui.tcf) {
        ui.tcf.color = b.dataset.v;
        for (const x of sheetEl().querySelectorAll('[data-act="tcfcol"]')) x.setAttribute('aria-pressed', x.dataset.v === ui.tcf.color);
      }
      return undefined;
    case 'tcfsave': return saveTimeCatForm();
    case 'tcfdel': return deleteTimeCatForm();
    case 'tcmergeto':
      if (ui.tcf) {
        ui.tcf.mergeTo = b.dataset.v;
        for (const x of sheetEl().querySelectorAll('[data-act="tcmergeto"]')) x.setAttribute('aria-pressed', x.dataset.v === ui.tcf.mergeTo);
      }
      return undefined;
    case 'tcmerge': return mergeTimeCatForm();
    case 'cfgfix': {
      // زرار تصليح تحت تحذير الإعدادات المتناقضة: المواعيد نص (HH:MM)، والباقي رقم
      const k = b.dataset.k;
      if (!['sleepBed', 'sleepTarget', 'deepTarget'].includes(k)) return undefined;
      patchSettings({ [k]: k === 'sleepBed' ? b.dataset.v : +b.dataset.v });
      return toast('اتعدّل الإعداد');
    }
    case 'delproj':
      return patchSettings({ projects: state.settings.projects.filter((x) => x !== b.dataset.v) });
    case 'delexpcat': {
      const next = state.settings.expCats.filter((x) => x !== b.dataset.v);
      if (!next.length) return toastErr('لازم يفضل تصنيف واحد على الأقل');
      return patchSettings({ expCats: next });
    }
    case 'delideacat': {
      const next = state.settings.ideaCats.filter((x) => x !== b.dataset.v);
      if (!next.length) return toastErr('لازم يفضل تصنيف واحد على الأقل');
      return patchSettings({ ideaCats: next });
    }
    case 'startoggle': {
      const k = b.dataset.k;
      const stars = structuredClone(state.settings.stars);
      stars[k] = { ...(stars[k] || { on: true, due: STAR_DUE[k] }), on: !(stars[k]?.on !== false) };
      return patchSettings({ stars });
    }
    case 'stardue': {
      const k = b.dataset.k;
      const stars = structuredClone(state.settings.stars);
      const curDue = stars[k]?.due ?? STAR_DUE[k];
      stars[k] = { ...(stars[k] || { on: true }), due: (curDue + 1) % 4 };
      return patchSettings({ stars });
    }
    // التنبيهات والتفاعل
    case 'ntaskspin':
      try {
        const on = await toggleTasksPin();
        await refreshPushUi();
        return toast(on ? 'اتثبّتت قائمة مهام النهارده في الإشعارات ✓' : 'اتقفلت قائمة المهام في الإشعارات');
      } catch (err) {
        return toastErr(err.message || 'ماقدرناش نفعّل الإشعارات');
      }
    case 'ntasksrefresh': {
      const ok = await syncPinnedTasks(state.tasks, state.today, state.settings, { force: true });
      return ok ? toast('اتحدّثت قائمة المهام في الستارة ✓') : toastErr('اسمح بالإشعارات الأول أو افتح من الرابط المنشور');
    }
    case 'ntoggle': {
      const nk = b.dataset.k;
      const next = !(state.settings.notify?.[nk] !== false);
      // لحد ما دالة السيرفر تتنشر من جديد، القديمة بتبص على ميعاد الصبح والقفلة: فبيتقفلوا معاهم
      const old = { line: { morning: next ? '08:30' : '' }, close: { evening: next ? '22:00' : '' } }[nk];
      patchSettings({ notify: { ...state.settings.notify, [nk]: next, ...old } });
      if (nk === 'haptic' && next) haptic('tap');
      return undefined;
    }
    case 'look':
      setLook(b.dataset.v);
      haptic('tap');
      render();
      updateSettings(sheetEl(), state, ui, sx());
      return sheetEl()?.querySelector(`[data-act="look"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true });
    case 'npushon':
      try {
        await enablePush();
        await refreshPushUi();
        return toast('اتفعّلت إشعارات الخلفية على الجهاز ده ✓');
      } catch (err) {
        return toastErr(err.message || 'فشل تفعيل الإشعارات');
      }
    case 'npushoff':
      try {
        await disablePush();
        await refreshPushUi();
        return toast('اتوقفت إشعارات الخلفية على الجهاز ده');
      } catch (err) {
        return toastErr(err.message || 'فشل إيقاف الإشعارات');
      }
    case 'nlocaltest':
      try {
        await sendLocalTest();
        return toast('اتبعَت إشعار تجريبي — بص في الستارة فوق');
      } catch (err) {
        return toastErr(err.message || 'ماقدرناش نبعت إشعار تجريبي');
      }
    case 'nremotetest':
      try {
        const r = await sendRemoteTest();
        return r?.sent ? toast('اتبعَت إشعار من السيرفر ✓')
          : toastErr(r?.total ? 'خدمة الإشعارات رفضت الإرسال. اقفل إشعارات الخلفية وافتحها تاني' : 'مفيش اشتراك متسجّل على السيرفر، فعّله تاني');
      } catch (err) {
        return toastErr(err.message || 'فشل اختبار السيرفر');
      }
    // النسخة الاحتياطية والمزامنة
    case 'export': return doExport();
    case 'import': return sheetEl()?.querySelector('[data-role="importfile"]').click();
    case 'ssignup': return login(b.closest('form'), true);
    case 'ssync': return syncNow().then(() => refreshDaysCache());
    case 'sync-review': return reviewSyncConflict();
    case 'rrpick': case 'rrpreset': case 'rrnext': case 'rrweek': case 'rrsend': case 'rrprofile': case 'rrlist': case 'rropen':
    case 'rrcont': case 'rrredo': case 'rrdel': case 'rract': case 'rrnote': return rangeClick(b);
    case 'ai': return openAi(b.dataset.kind);
    case 'airegen': return previewReport(b.dataset.kind);
    case 'aisend': return makeReport(b.dataset.kind);
    case 'aifilter': {
      const field = sheetEl()?.querySelector('[data-role="aidigest"]');
      if (field) field.value = filterReportLines(field.value, b.dataset.filter);
      return;
    }
    case 'ainext': {
      // «خطوة لبكرة» من التقرير → نفس فورم بكرة الواحد (applyTomorrow): لو فيه أولوية معتمدة بيسألك الأول
      const nx = reportNext(state.day.ai?.t);
      if (!nx || state.cur !== state.today) return undefined;
      return applyTomorrow(nx, { after: () => openSheet(aiSheet('day', state)) });
    }
    case 'sout': {
      try {
        const stopped = await signOutWithNotifications();
        ui.push = null;
        refreshPushUi();
        return stopped ? toast('خرجت. بياناتك لسه على الجهاز ده') : toastErr('خرجت، لكن راجع إيقاف الإشعارات من المتصفح');
      } catch { return toastErr('الخروج ماكملش، جرّب تاني'); }
    }
    default: return undefined;
  }
});

// نماذج الإضافة جوه الإعدادات
function addSettingChip(form, role, key, label) {
  const inp = form.querySelector(`[data-role="${role}"]`);
  const v = inp.value.trim();
  if (!v) return inp.focus();
  if (state.settings[key].includes(v)) return toastErr('موجود بالفعل');
  inp.value = '';
  patchSettings({ [key]: [...state.settings[key], v] });
  return toast(`اتضاف ${label}: ${v}`);
}

const FORMS = {
  addtask: addTaskFromForm,
  addidea: addIdeaFromForm,
  addmoney: addMoney,
  addinc: addIncome,
  addline: addLine,
  slogin: (f) => login(f, false),
  hsave: saveHourSheet,
  saveexp: saveExpEdit,
  dbtsave: saveDebtNew,
  dbtpay: payDebt,
  dbtedit: editDebt,
  rcsave: saveRc,
  svsave: saveSvNew,
  acsave: saveAcNew,
  acrec: reconcileAc,
  acedit: editAc,
  trsave: saveTr,
  svin: () => svMove(1),
  svedit: editSv,
  gstepadd: addGoalStep,
  gtaskadd: addGoalTask,
  pgstepadd: addPeriodStep,
  addproj: (f) => addSettingChip(f, 'newproj', 'projects', 'التصنيف'),
  addexpcat: (f) => addSettingChip(f, 'newexpcat', 'expCats', 'التصنيف'),
  addideacat: (f) => addSettingChip(f, 'newideacat', 'ideaCats', 'التصنيف'),
  playadd: addPlay,
};
let lastSubmit = { act: '', at: -1e9 };
document.addEventListener('submit', (e) => {
  const { act } = e.target.dataset;
  const fn = FORMS[act];
  if (!fn) return;
  e.preventDefault();
  // دوستين ورا بعض: بعد الأولى الخانة بتفضى، و«سدّد» الفاضية معناها «سدّد الباقي كله»
  const at = performance.now();
  if (act === lastSubmit.act && at - lastSubmit.at < 500) return;
  lastSubmit = { act, at };
  fn(e.target);
});

// الحفاظ على الكيبورد
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const typing = document.activeElement?.matches?.('input, textarea');
  if (typing && 'keep' in b.dataset) e.preventDefault();
});

// ---------- سحب شريط الأيام لجنب: أسبوع قدام أو ورا ----------
// الأيام ماشية من اليمين للشمال، فالسحب لليمين بيجيب الأسبوع اللي بعده، ولليسار اللي فات. والأسهم لسه موجودة.
let swipe = null;
let swipedAt = 0;
document.addEventListener('pointerdown', (e) => {
  swipe = e.button === 0 && e.isPrimary && e.target.closest('#top .wk') ? { x: e.clientX, y: e.clientY } : null;
});
document.addEventListener('pointerup', (e) => {
  const from = swipe;
  swipe = null;
  if (!from) return;
  const dx = e.clientX - from.x;
  if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(e.clientY - from.y) * 1.5) return;
  swipedAt = performance.now();
  haptic('tap');
  goTo(addDays(state.cur, dx > 0 ? 7 : -7));
});
document.addEventListener('pointercancel', () => { swipe = null; });
// رفع صباعك بعد السحب بييجي دوسة على اليوم اللي تحته: مابتتحسبش
document.addEventListener('click', (e) => {
  if (performance.now() - swipedAt < 350 && e.target.closest('#top .wk')) { e.stopPropagation(); e.preventDefault(); }
  swipedAt = 0;
}, true);

// ---------- دوسة طويلة على بلاطة عادة ليها تفاصيل: بتفتح شاشة تفاصيلها ----------
// (2026-12-08) سطر «التفاصيل» اتشال من «اليوم»، والتفاصيل باينة جوه البلاطة. الدوسة العادية لسه بتلفّ تم ← جزئي ← لأ.
// على الكمبيوتر الكليك اليمين (أو زرار القايمة في الكيبورد) بيعمل نفس الحاجة. وجوه شاشة («عادات لسه فاضية») لأ.
const HOLD_MS = 450;
let hold = null;
function detailTile(el) {
  const b = el?.closest?.('.ht[data-tri]');
  if (!b || b.closest('#ov')) return null;
  const h = activeHabits(state.settings).find((x) => x.k === b.dataset.tri);
  return h && habitHasDetail(h) ? b : null;
}
function openHold(b) {
  if (hold?.t) clearTimeout(hold.t);
  hold = { b, fired: true };
  haptic('tap');
  openNamed(`hd:${b.dataset.tri}`);
}
const dropHold = () => {
  if (hold && !hold.fired) { clearTimeout(hold.t); hold = null; }
};
document.addEventListener('pointerdown', (e) => {
  if (hold?.t) clearTimeout(hold.t);
  hold = null;
  const b = e.button === 0 ? detailTile(e.target) : null;
  if (b) hold = { b, x: e.clientX, y: e.clientY, t: setTimeout(() => openHold(b), HOLD_MS) };
});
document.addEventListener('pointermove', (e) => {
  if (hold && !hold.fired && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) dropHold();
});
document.addEventListener('pointerup', dropHold);
document.addEventListener('pointercancel', dropHold);
document.addEventListener('contextmenu', (e) => {
  const b = detailTile(e.target);
  if (!b) return;
  e.preventDefault();
  if (!hold?.fired) openHold(b);
});
const typingClass = (el) => {
  if (el.matches?.('input, textarea') && el.closest('#view')) return 'typing-page';
  return null;
};
document.addEventListener('focusin', (e) => {
  const c = typingClass(e.target);
  if (c) document.documentElement.classList.add(c);
  if (e.target.matches?.('input, textarea') && e.target.closest('.sheet')) {
    setTimeout(() => { if (document.activeElement === e.target) e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 300);
  }
});
document.addEventListener('focusout', (e) => {
  if (e.target.dataset?.rvn || e.target.dataset?.rvr != null) flushReview();
  const c = typingClass(e.target);
  if (c) document.documentElement.classList.remove(c);
  // أقصى نوم بيتصلّح لوحده لو اتكتب تحت المطلوب، فخانته تعرض اللي اتحفظ فعلاً بعد ما تسيبها
  if (e.target.dataset?.setcfg === 'sleepMax' || e.target.dataset?.setcfg === 'sleepTarget') {
    const box = document.querySelector('[data-setcfg="sleepMax"]');
    if (box && readNumber(box.value) !== state.settings.sleepMax) box.value = String(state.settings.sleepMax);
  }
});

if (window.visualViewport) {
  const vv = window.visualViewport;
  let lastH = vv.height;
  const onVV = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', `${kb}px`);
    const a = document.activeElement;
    if (vv.height > lastH + 120 && a?.matches?.('input, textarea') && !isSheetOpen()) a.blur();
    lastH = vv.height;
  };
  vv.addEventListener('resize', onVV);
  vv.addEventListener('scroll', onVV);
}

// ---------- الكتابة ----------
document.addEventListener('input', (e) => {
  const el = e.target;
  const role = el.dataset.role;
  if (writing && (role === 'jtext' || role === 'jtitle')) {
    if (!writing.ai?.busy) writing.ai = {};
    if (role === 'jtext') sizeWriting(el);
    return writing.input(role === 'jtext' ? 'text' : 'title', el.value);
  }
  if (role?.startsWith('prof-')) return profileInput(el);
  if (role === 'rrtext') return rangeTextInput(el);
  if (role === 'decto') return ui.dec ? setHtml(sheetEl()?.querySelector('[data-out="decneed"]'), needHtml(ui.dec.p, el.value, state.today)) : undefined;

  // إعدادات الأهداف الرقمية والوقت
  if (el.dataset.setcfg) {
    const ck = el.dataset.setcfg;
    if (ck === 'sleepBed' || ck === 'sleepWake') {
      if (el.value) patchSettings({ [ck]: el.value });
    } else {
      const n = readNumber(el.value);
      if (n !== '' && n >= 0) patchSettings({ [ck]: n });
      else if (ck === 'budget' && !el.value.trim()) patchSettings({ budget: 0 });
    }
    updateCfgWarn(sheetEl(), state.settings);
    return undefined;
  }

  // ملخص/درس نهاية الفترة
  if (role === 'pnote' && el.dataset.pid) {
    patchItem('periods', el.dataset.pid, { note: el.value.trim() || undefined });
    return undefined;
  }

  // فورم الفترة
  if (ui.pf) {
    if (role === 'pfname') { ui.pf.name = el.value; return undefined; }
    if (role === 'pgtitle') { ui.pf.gTitle = el.value; return undefined; }
    if (role === 'pgtarget') { ui.pf.gTarget = el.value; return undefined; }
    if (role === 'pgunit') { ui.pf.gUnit = el.value; return undefined; }
    if (role === 'pgsteps') { ui.pf.gStepsText = el.value; return undefined; }
  }

  if (el.dataset.rvn || el.dataset.rvr != null) return queueReview(el);
  if (ui.mf && (role === 'mname' || role === 'munit' || role === 'marea')) {
    ui.mf[{ mname: 'n', munit: 'u', marea: 'a' }[role]] = el.value;
    return updateMetricForm(sheetEl(), ui.mf, state);
  }
  if (role === 'semail') { ui.sf.email = el.value; return undefined; }
  if (ui.hf && role === 'hnote') { ui.hf.t = el.value; return undefined; }
  if (ui.flt) {
    if (role === 'flttitle') { ui.flt.t = el.value; return undefined; }
    if (role === 'fltunit') { ui.flt.unit = el.value; return undefined; }
    if (role === 'fltrem') { ui.flt.rem = el.value; return undefined; }
    if (role === 'flttarget') { ui.flt.target = el.value; return undefined; }
    if (role === 'fltfrom') { ui.flt.from = el.value; return undefined; }
    if (role === 'fltwhy') { ui.flt.why = el.value; return undefined; }
    if (role === 'fltnewg') { ui.flt.newGoalTitle = el.value; return undefined; }
    if (role === 'fltout') { ui.flt.outcome = el.value; return undefined; }
    if (role === 'fltsteps') { ui.flt.stepsText = el.value; return undefined; }
    if (role === 'fltmin') { ui.flt.min = el.value; return undefined; }
    if (role === 'flturl') { ui.flt.url = el.value; return undefined; }
  }
  if (ui.laf) {
    if (role === 'laname') { ui.laf.name = el.value; return undefined; }
    if (role === 'lanote') { ui.laf.note = el.value; return undefined; }
  }
  if (el.dataset.m) {
    const v = el.dataset.type === 'num' ? readNumber(el.value) : el.value;
    if (badNumber(el, v)) return undefined;
    return setMetric(el.dataset.m, typeof v === 'string' && !v.trim() ? '' : v);
  }
  if (ui.mo && role === 'mooth') { ui.mo.other = el.value; return undefined; }
  if (ui.mo && role === 'mostepin') { ui.mo.step = el.value; return undefined; }
  if (DRAFTS.includes(role)) {
    ui.drafts[role] = el.value;
    if (role === 'iq') updateView();
    if (role === 'ideain') el.closest('form')?.classList.toggle('has-text', !!el.value.trim());
    // تخمين ذكي لتصنيف المصروف في تبويبة الفلوس
    if ((role === 'mdesc' || role === 'mamt') && !ui.catManual) {
      const txt = `${ui.drafts.mdesc || ''} ${ui.drafts.mamt || ''}`;
      if (!txt.trim()) ui.catManual = false;
      const g = guessExpCat(txt, state.settings.expCats);
      if (g && g !== ui.cat) {
        ui.cat = g;
        syncExpCatBtns(g);
      }
    }
    return undefined;
  }
  const k = el.dataset.k;
  if (!k) return undefined;
  const t = el.dataset.type;
  let v = el.value;
  if (t === 'num') {
    v = readNumber(v);
    if (badNumber(el, v)) return undefined;
  }
  else if (t === 'hrs' || t === 'dig') v = toEn(v).trim();
  else if (t === 'dur') {
    const d = readDuration(v);
    if (v.trim() && !d) return updateOutputs(sheetEl(), state);
    v = d;
  }
  if (k === 'nextp') {
    if (state.cur === state.today) line.typed();
    setMany({ nextp: v, npGid: '', npSid: '' });
  }
  else setK(k, v);
  return undefined;
});

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-jsection], [data-jextra]')) return journalToggle(e.target);
  if (e.target.matches('[data-role="rrinc"]')) return rangeIncludeChanged();
  if (e.target.matches('[data-role="rrfrom"], [data-role="rrto"]')) return updateRangePick();
  const el = e.target;
  const role = el.dataset?.role;
  if (role === 'importfile') doImport(el);
  if (role === 'born' && (!el.value || el.validity.valid)) {
    patchSettings({ born: el.value });
    drawLife();
  }
  if (role === 'tdate') ui.tdate = el.value;
  if (ui.flt && role === 'fltrem') ui.flt.rem = el.value;
  if (ui.flt && role === 'fltfrom') ui.flt.from = el.value;
  if (ui.hbf && role === 'hfrem') ui.hbf.rem = el.value;
  if (ui.gf && role === 'gffrom') ui.gf.from = el.value;
  if (ui.gf && role === 'gfto') ui.gf.to = el.value;
  if (ui.pf && role === 'pffrom') ui.pf.from = el.value;
  if (ui.pf && role === 'pfto') ui.pf.to = el.value;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isSheetOpen()) requestClose({ dismiss: true });
  const el = e.target;
  if (e.key !== 'Enter' || e.isComposing || !el.matches?.('input.fld') || el.form || !el.closest('.sheet')) return;
  e.preventDefault();
  if (el.closest('.hal-form')) return el.blur(); // «سجّل» بس هو اللي بيحفظ اللحظة
  const all = [...sheetEl().querySelectorAll('input.fld:not([type="time"]):not([type="date"]), textarea.fld')].filter((x) => x.getClientRects().length);
  const next = all[all.indexOf(el) + 1];
  if (next) next.focus();
  else if (ui.flt) saveFilterSheet();
  else if (ui.laf) saveLifeAreaForm();
  else if (ui.pf) savePeriodForm();
  else if (ui.te) saveTaskEdit();
  else { el.blur(); requestClose({ dismiss: true }); }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    writing?.flush();
    flush();
    line.hidden();
  }
  else {
    refreshToday();
    line.shown();
    drainDay();
    // صحيت والتطبيق لسه مفتوح من امبارح: بيفتحلك صفحة النهارده، إلا لو كنت بتكتب حاجة
    // مقارنة بـ liveDay مش بـ state.today: مؤقّت النص ساعة بيحدّث «النهارده» والتطبيق في الخلفية
    if (!rollDay() && state.tab === 'time') render();
    scheduleNotifSync();
  }
});
/** اليوم قلب والشاشة مفتوحة على امبارح: بتنقل لصفحة النهارده، إلا وإنت بتكتب (وبتتجرّب تاني كل ٥ دقايق). */
function rollDay() {
  const el = document.activeElement;
  if (!dayMovedOn(state.cur, liveDay, state.today) || writing || isSheetOpen() || el?.dataset?.k || el?.dataset?.m) return false;
  goTo(state.today);
  return true;
}
function refreshAtHalfHour() {
  const now = new Date();
  const wait = (30 - now.getMinutes() % 30) * 60000 - now.getSeconds() * 1000 - now.getMilliseconds() + 100;
  setTimeout(() => { refreshToday(); if ((document.hidden || !rollDay()) && state.tab === 'time') render(); refreshAtHalfHour(); }, wait);
}
refreshAtHalfHour();
setInterval(() => { if (!document.hidden) { drainDay(); rollDay(); } }, 3e5);
window.addEventListener('beforeunload', e => {
  if (writing?.busy || ['failed', 'conflict', 'saving', 'memory'].includes(state.status)) {
    e.preventDefault();
    e.returnValue = true;
  }
});
window.addEventListener('pagehide', () => { writing?.flush(); flush(); line.hidden(); });

// ---------- Service Worker ----------
const devHost = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('sw');
if ('serviceWorker' in navigator && !devHost) {
  const hadOld = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadOld) toast('فيه نسخة جديدة من التطبيق', 'حدّث', async () => {
      if (writing && !await writing.flush()) return;
      if (await flush() && state.status !== 'memory') location.reload();
    });
  });
  navigator.serviceWorker.addEventListener('message', async (e) => {
    const msg = e.data || {};
    if (msg.type === 'waraqa-nav' && msg.url) {
      await handleOpenTarget(msg.url);
    } else if (msg.type === 'waraqa-updated') {
      schedule();
      try {
        if (await loadLists() && await loadDay(state.cur)) await refreshDaysCache();
      } catch { toastErr('تعذّر تحديث البيانات، جرّب تفتح التطبيق تاني'); }
    }
  });
}

// ---------- التشغيل ----------
// اتجاه الكلام (عربي وإنجليزي ومخلوط) بيتظبط في مكان واحد لأي حاجة بتظهر في الصفحة: js/bidi.js
initBidi(document.body);
(async () => {
  clearOldBadge();
  await askPersist();
  try {
    await loadLists();
    ui.cat = state.settings.expCats[0] || 'أكل';
    ui.icat = state.settings.ideaCats.at(-1) || 'تاني';
    ui.tbrush = activeTimeCats(state.settings)[1]?.id || 'work';
    await loadDay(state.today);
    liveDay = state.cur;
  } catch {
    $('#view').innerHTML = '<section class="card pad" role="alert"><p>مش قادر أقرأ بياناتك. جرّب تفتح التطبيق تاني من غير ما تمسح بيانات المتصفح.</p><button type="button">إعادة المحاولة</button></section>';
    $('#view button').onclick = () => location.reload();
    return;
  }
  await refreshDaysCache();
  if (new URLSearchParams(location.search).has('open')) {
    await handleOpenTarget(location.href);
    const clean = new URL(location.href);
    clean.searchParams.delete('open');
    history.replaceState(null, '', clean);
  }
  line.shown();
  hooks.saved = () => schedule();
  hooks.journalChanged = refreshJournal;
  await refreshJournal();
  hooks.daysPulled = () => { loadWindow(); return refreshDaysCache(); };
  await initSync();
  await refreshDaysCache();
})();
