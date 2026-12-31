// ai.js — تقرير الذكاء الاصطناعي: اليومي والأسبوعي.
//
// التطبيق بيجهّز الملخص من البيانات اللي على الجهاز (dayDigest وweekDigest في logic.js)،
// والدالة report على Supabase بتبعته لـ Groq وترجّع التقرير. المفتاح على السيرفر بس.
// التقرير بيتحفظ جوه اليوم نفسه (ai لليومي، aiw للأسبوعي)، فبيتزامن بين الأجهزة زي أي خانة.
// لحظات «حالتي» وأنماطها بتتضاف هنا في الآخر (state.js بيستورد من logic.js، فـ logic.js مايقدرش يستورد منه).
// وقبلها اللي اتجمّع في كل مشروع (stepsDigestLines من direction.js)، بنفس أرقام «اتجاهي».

import { state, allDays, setKOn, flush } from './store.js';
import { dayDigest, weekDigest, addDays } from './logic.js';
import { momentDigestLines, statePatterns } from './state.js';
import { stepsDigestLines } from './direction.js';
import { callFunction } from './sync.js';
import { validateJournalResult } from './journal.js';

export async function requestJournal(digest, entryText, send = callFunction) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new TypeError('offline');
  const r = await send('report', { kind: 'journal', digest });
  return { ...validateJournalResult(r.text, entryText), left: r.left, model: r.model, promptVersion: r.promptVersion };
}

export const AI_FIELD = { day: 'ai', week: 'aiw' };

// السيرفر بيرفض أكتر من ١٢٠٠٠ حرف (MAX_DIGEST في supabase/functions/report)، فسطور «حالتي» بتقف قبلها
const ROOM = 11500;
function addLines(digest, head, lines) {
  if (!lines.length) return digest;
  let out = `${digest}\n${head}`;
  for (const l of lines) {
    if (out.length + l.length + 1 > ROOM) break;
    out += `\n${l}`;
  }
  return out;
}

/** اليوم: سطر لكل لحظة. الأسبوع: لحظات كل يوم، وبعدها الأنماط المحسوبة من آخر ٤ أسابيع. */
function withState(kind, key, digest, days, settings) {
  const ds = settings.dayStart;
  if (kind !== 'week') {
    const data = days.find((d) => d.key === key)?.data || {};
    return addLines(digest, 'لحظات «حالتي» (وقتها وسببها، وهيعمل إيه، وبقى إزاي بعدها):', momentDigestLines(data, ds));
  }
  const keys = Array.from({ length: 7 }, (_, i) => addDays(key, i - 6));
  const by = new Map(days.map((d) => [d.key, d.data || {}]));
  const mLines = keys.flatMap((k) => momentDigestLines(by.get(k) || {}, ds).map((l) => `- ${k}: ${l}`));
  const out = addLines(digest, 'لحظات «حالتي» في الأسبوع:', mLines);
  const { lines } = statePatterns(days, { today: key, settings });
  return addLines(out, 'أنماط محسوبة من آخر ٤ أسابيع (الطاقة والتشتيت واللي بيضايقه):', lines.map((l) => `- ${l.lead}: ${l.text}`));
}

/** كام خطوة اتجمّعت في كل مشروع: في اليوم ده لليومي، وفي آخر ٧ أيام للأسبوعي. */
function withSteps(kind, key, digest, days) {
  const r = stepsDigestLines(state.goals, state.tasks, key, kind === 'week' ? 7 : 1, { periods: state.periods, settings: state.settings, days });
  return r ? addLines(digest, r.head, r.lines) : digest;
}

/** الملخص اللي هيتبعت لليوم المفتوح، أو لآخر ٧ أيام لحد اليوم المفتوح. */
export async function buildDigest(kind, key = state.cur) {
  // تخزين مش بيتقري = مفيش تقرير، بدل تقرير عن أسبوع ناقص
  if (await flush() === false) throw Object.assign(new Error('save-failed'), { code: 'storage' });
  const days = await allDays({ checked: true }).catch(() => { throw Object.assign(new Error('read-failed'), { code: 'storage' }); });
  const opts = { tasks: state.tasks, metrics: state.metrics, goals: state.goals, periods: state.periods, settings: state.settings };
  if (kind === 'week') return withState(kind, key, withSteps(kind, key, weekDigest(key, days, opts), days), days, state.settings);
  const data = days.find((d) => d.key === key)?.data || {};
  const prevKey = addDays(key, -1);
  const prev = days.find((d) => d.key === prevKey) || null;
  return withState(kind, key, withSteps(kind, key, dayDigest(key, data, { ...opts, prev, days }), days), days, state.settings);
}

/** يطلب التقرير ويحفظه في اليوم اللي اتطلب له (حتى لو اتنقلت ليوم تاني وإحنا مستنيين). بيرجّع { text, left }. */
export async function requestReport(kind, reviewedDigest = null) {
  const key = state.cur;
  const digest = reviewedDigest == null ? await buildDigest(kind, key) : reviewedDigest;
  if (typeof digest !== 'string' || digest.trim().length < 10 || digest.length > 12000) throw Object.assign(new Error('digest-size'), { code: 'digest_size' });
  const r = await callFunction('report', { kind, digest });
  await setKOn(key, AI_FIELD[kind], { t: r.text, at: Date.now() });
  return { text: r.text, left: r.left };
}

/** رسالة مفهومة لأي غلط. */
export function aiError(e, kind = '') {
  if (e?.code === 'digest_size') return 'النص اللي هيتبعت لازم يكون من ١٠ لـ ١٢٠٠٠ حرف';
  if (e?.status === 400 && e.code === 'bad_request') return 'الطلب مرفوض: راجع حجم النص اللي هيتبعت وجرّب تاني';
  if (e?.signedOut || e?.code === 'signed_out') return 'ادخل بحسابك الأول: الإعدادات ← المزامنة';
  if (e?.code === 'off') return 'المزامنة مش متظبطة، والتقرير محتاجها';
  if (e?.capped) return 'المزامنة وصلت حد النهارده، جرّب بكرة';
  if (e?.name === 'TimeoutError') return 'الرد اتأخر، جرّب تاني';
  if (e instanceof TypeError || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'مفيش نت';
  switch (e?.code) {
    case 'storage': return 'التطبيق مش قادر يقرا بياناتك من الجهاز دلوقتي. اقفله وافتحه، وجرّب تاني';
    case 'ai_cut': return 'الرد اتقص قبل ما يخلص، والتقرير القديم زي ما هو. جرّب تاني';
    case 'ai_too_big': return 'النص كبير على حد Groq في الدقيقة: شيل شوية سطور وجرّب تاني';
    case 'ai_quota': return 'خلصت تقارير النهارده، جرّب بكرة';
    case 'ai_busy': return 'Groq مشغول أو وصلت حده المجاني، جرّب كمان دقيقة';
    case 'ai_timeout': return 'Groq اتأخر في الرد، جرّب تاني';
    case 'ai_key': return 'مفتاح Groq مش متظبط في Supabase (README)';
    case 'ai_model': return 'الموديل ده مابقاش موجود في Groq. غيّر GROQ_MODEL في Supabase (README)';
    default: break;
  }
  if (e?.status === 404) return 'دالة report لسه مش موجودة على Supabase (README)';
  return 'حصلت مشكلة في التقرير، جرّب تاني';
}
