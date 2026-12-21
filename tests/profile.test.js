// profile.test.js — «ملفي»: الأقسام وحدودها، والنص اللي بيتبعت، والمستند في المخزن والنسخة الاحتياطية وسياق «اللي في بالي».
// كل البيانات هنا متألفة: الريبو عام.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_SECTIONS, PROFILE_MAX, TONE_SUGGESTION, normalizeProfile, profileFilled, profileDoc, profileText, computedProfileLines,
} from '../js/profile.js';
import {
  JOURNAL_SECTIONS, buildJournalDigest, isJournalAnalysis, isJournalEntry, isJournalId, isJournalMemory, isJournalProfile,
  isJournalReport, journalEntry, journalId,
} from '../js/journal.js';
import { BACKUP_APP, evalPeriodGoal, mergeDoc, parseBackup } from '../js/logic.js';
import { getDoc, putDoc } from '../js/db.js';
import { importFile } from '../js/backup.js';
import { journal, chooseJournalStorage, loadJournal, saveProfile } from '../js/journal-store.js';

// IndexedDB مزيف زي tests/journal.test.js، بس القراية بترجع نسخة جديدة زي المتصفح بالظبط
const disk = new Map();
globalThis.indexedDB = {
  open() {
    const request = { result: {
      transaction() {
        const tx = { writes: [], abort() { tx.aborted = true; }, objectStore: () => ({
          get(id) {
            const r = {};
            queueMicrotask(() => r.onsuccess({ target: { result: structuredClone(disk.get(id)) } }));
            return r;
          },
          getAll() {
            const r = {};
            queueMicrotask(() => r.onsuccess({ target: { result: [...disk.values()].map(v => structuredClone(v)) } }));
            return r;
          },
          put(value) { tx.writes.push(structuredClone(value)); },
        }) };
        setTimeout(() => {
          if (tx.aborted) return tx.onabort();
          for (const value of tx.writes) disk.set(value.id, value);
          tx.oncomplete?.();
        }, 2);
        return tx;
      },
    } };
    queueMicrotask(() => request.onsuccess());
    return request;
  },
};

const letters = 'abcdefghijklmn';

test('أقسام «ملفي» التمانية بحدودها، والأمثلة متألفة وجوه حدها', () => {
  assert.deepEqual(PROFILE_SECTIONS.map(s => s.key), ['who', 'goal', 'work', 'traps', 'tried', 'fixed', 'tone', 'watch']);
  assert.deepEqual(PROFILE_SECTIONS.map(s => s.max), [250, 250, 300, 350, 350, 200, 250, 250]);
  assert.equal(PROFILE_MAX, 2200);
  for (const s of PROFILE_SECTIONS) {
    assert.ok(s.head && s.q && s.ex, s.key);
    assert.ok(s.ex.length <= s.max, s.key);
    assert.doesNotMatch(s.q + s.hint + s.ex, /·|[0-9٠-٩]\s*\/\s*[0-9٠-٩]/, s.key);
  }
  assert.deepEqual(PROFILE_SECTIONS.filter(s => s.suggest).map(s => s.key), ['tone']);
  assert.equal(PROFILE_SECTIONS.find(s => s.key === 'tone').ex, TONE_SUGGESTION);
  assert.ok(PROFILE_SECTIONS.filter(s => !s.suggest).every(s => s.ex.startsWith('مثلاً:')));
  // «استخدم الاقتراح» بيكتب النص ده بالحرف، فلازم يعدّي من التنضيف ومن maxlength من غير ما يتقص
  assert.equal(normalizeProfile({ sections: { tone: TONE_SUGGESTION } }).sections.tone, TONE_SUGGESTION);
});

test('التنضيف بيقصّ كل قسم على حده من غير نص إيموجي، وبيحافظ على أقسام النسخ الأحدث', () => {
  const empty = Object.fromEntries(PROFILE_SECTIONS.map(s => [s.key, '']));
  for (const raw of [undefined, null, 'نص', [], { sections: null }, { sections: ['أ'] }, { sections: 'أ' }]) {
    assert.deepEqual(normalizeProfile(raw), { sections: empty });
  }
  const { sections } = normalizeProfile({ sections: {
    who: '  سطر أول\r\nسطر تاني\r\n\r\n\r\n\r\nسطر تالت  ',
    goal: 42, work: { t: 'كائن' }, traps: null,
    tried: 'ب'.repeat(349) + '😀',
    watch: 'ب'.repeat(248) + '😀',
    fixed: 'ج'.repeat(500),
    future: 'قسم من نسخة أحدث', Bad: 'لأ', x1: 'لأ', other: 7, long: 'د'.repeat(1500),
  } });
  assert.equal(sections.who, 'سطر أول\nسطر تاني\n\nسطر تالت');
  for (const k of ['goal', 'work', 'traps']) assert.equal(sections[k], '', k);
  assert.equal(sections.tried, 'ب'.repeat(349));
  assert.equal(sections.watch, 'ب'.repeat(248) + '😀');
  assert.equal(sections.fixed, 'ج'.repeat(200));
  assert.equal(sections.future, 'قسم من نسخة أحدث');
  assert.equal(sections.long.length, 1000);
  for (const k of ['Bad', 'x1', 'other']) assert.ok(!Object.hasOwn(sections, k), k);
  assert.deepEqual(normalizeProfile({ sections }), { sections });
});

test('العداد بيحسب الأقسام المكتوبة بس، والحفظ بيزوّد النسخة ويحافظ على باقي الأقسام', () => {
  assert.equal(profileFilled(null), 0);
  assert.equal(profileFilled({ sections: { who: 'طالب', goal: '   ', future: 'قسم أحدث' } }), 1);
  const first = profileDoc(null, { who: 'طالب', goal: 'أنجح' }, 100);
  assert.equal(first.revision, 1);
  assert.equal(first.createdAt, 100);
  assert.equal(first.editedAt, 100);
  assert.equal(first.sections.who, 'طالب');
  const second = profileDoc({ ...first, sections: { ...first.sections, future: 'من نسخة أحدث' } }, { goal: '', tone: 'بهدوء' }, 200);
  assert.deepEqual([second.revision, second.createdAt, second.editedAt], [2, 100, 200]);
  assert.equal(second.sections.who, 'طالب');
  assert.equal(second.sections.goal, '');
  assert.equal(second.sections.tone, 'بهدوء');
  assert.equal(second.sections.future, 'من نسخة أحدث');
  assert.equal(profileFilled(second), 2);
});

test('النص اللي بيتبعت: اللي كتبته بترتيب الأقسام، وبعده الذاكرة، وبعده المحسوب', () => {
  assert.equal(profileText(null), '');
  assert.equal(profileText({ sections: { who: '  ' } }, [{ text: ' ' }, '', null], ['', 4]), '');
  const text = profileText(
    { sections: { watch: 'نومي', who: 'طالب\nفي سنة تالتة', future: 'مايتبعتش' } },
    [{ id: 'a', text: 'بيحب\n  الرسم' }, 'بيمشي الصبح', { text: '' }],
    ['جملتك: بحب أتعلم'],
  );
  assert.equal(text, [
    'ملفك، إنت كاتبه بنفسك',
    '«أنا مين ودلوقتي فين»', 'طالب', 'في سنة تالتة',
    '«حاجة عايزك تراقبها»', 'نومي',
    '',
    'اللي فاكره عنك (وافقت عليه)',
    '- بيحب الرسم', '- بيمشي الصبح',
    '',
    'من بياناتك في التطبيق',
    '- جملتك: بحب أتعلم',
  ].join('\n'));
  assert.equal(profileText(null, [], ['سطر']), 'من بياناتك في التطبيق\n- سطر');
});

test('سطور بيانات التطبيق: جملتك وأدوارك والشغّال والتحدّي والمطلوب، من غير أي فلوس', () => {
  const today = '2026-12-18';
  const settings = {
    lifeIntro: 'بحب أتعلم حاجة جديدة كل يوم',
    lifeAreas: [{ id: 'w', name: 'شغل', roles: ['باحث', 'مدرّس'] }, { id: 'h', name: 'أهل', roles: ['ابن'] }, { id: 'x', name: 'فاضي', roles: [] }],
    sleepTarget: 8, workTarget: 6, deepTarget: 2.5, screenLimit: 2, sleepWake: '05:45',
  };
  const goals = [
    { id: 'p1', t: 'كورس رسم', to: '2026-12-31', steps: [{ t: 'أ', done: true }, { t: 'ب', done: true }, { t: 'ج' }] },
    { id: 'p2', t: 'مشروع متجمّد', st: 'frozen', steps: [{ t: 'أ' }] },
    { id: 'p3', t: 'دخل إضافي', src: { kind: 'income' }, steps: [{ t: 'أ' }] },
    { id: 'p4', t: 'سقف مصاريف', src: { kind: 'exp_cap' }, steps: [{ t: 'أ' }] },
    { id: 'g', kind: 'goal', t: 'هدف كبير' },
  ];
  const periods = [{ id: 'd', name: 'ديسمبر', from: '2026-12-01', to: '2026-12-31',
    goal: { kind: 'build', source: 'manual', title: 'مشي', log: { '2026-12-01': 1, '2026-12-02': 1 } } }];
  assert.deepEqual(computedProfileLines({ settings, goals, periods, today }), [
    'جملتك: بحب أتعلم حاجة جديدة كل يوم',
    'أدوارك: باحث، مدرّس في «شغل»؛ ابن في «أهل»',
    'مشروع شغّال: كورس رسم، خلّص 2 من 3، معاده 2026-12-31',
    'تحدّي الفترة «ديسمبر» (2026-12-01 لـ 2026-12-31): مشي، وصلت 2 من 31 يوم',
    'المطلوب كل يوم: نوم 8 ساعة، وشغل 6 ساعة منها تركيز عميق 2.5، والشاشة سقفها 2 ساعة، وميعاد الصحيان 05:45',
  ]);
  // تحدّي فلوس مابيتبعتش، حتى لو محسوب صح
  for (const source of ['spend', 'income']) {
    const money = [{ id: 'm', name: 'فلوس', from: '2026-12-01', to: '2026-12-31',
      goal: { kind: 'target', source, title: 'رقم فلوس', target: 3000, unit: 'ج' } }];
    assert.equal(evalPeriodGoal(money[0], { today, settings }).source, source);
    const lines = computedProfileLines({ settings, goals, periods: money, today });
    assert.ok(!lines.some(l => l.includes('تحدّي') || l.includes('رقم فلوس')), source);
  }
  const plain = computedProfileLines();
  assert.equal(plain.length, 1);
  assert.match(plain[0], /^المطلوب كل يوم: نوم /);
});

test('عيلة المعرّفات الجديدة: jprofile وjr + ١٤ حرف، والأشكال الغلط مرفوضة', () => {
  for (const id of ['list/jprofile', 'local/jprofile', `list/jr${letters}`, `local/jr${letters}`]) assert.ok(isJournalId(id), id);
  const bad = ['list/jprofiles', 'list/jprofil', 'list/jprofilex', `list/jr${letters.slice(1)}`, `list/jr${letters}o`,
    'list/jrABCDEFGHIJKLMN', `list/jr${letters.slice(1)}1`, `list/jr${letters.slice(1)}-`, 'list/jprofile/x', 'day/jprofile',
    'jprofile', `list/jx${letters}`, 'list/JPROFILE', ' list/jprofile', 'sync/jprofile'];
  for (const id of bad) assert.ok(!isJournalId(id), id);
  assert.equal(journalId('profile'), 'list/jprofile');
  assert.equal(journalId('profile', 'device'), 'local/jprofile');
  assert.match(journalId('report'), /^list\/jr[a-z]{14}$/);
  assert.match(journalId('report', 'device'), /^local\/jr[a-z]{14}$/);
  const kinds = [isJournalEntry, isJournalAnalysis, isJournalReport, isJournalMemory, isJournalProfile];
  for (const kind of ['entry', 'analysis', 'report', 'memory', 'profile']) {
    for (const storage of ['sync', 'device']) {
      const id = journalId(kind, storage);
      // السيرفر بيرمي أي اسم فيه رقم أو شرطة، وأقصاه ٢٤ حرف
      assert.match(id, /^(list|local)\/[a-z]{1,24}$/);
      assert.equal(kinds.filter(is => is(id)).length, 1, id);
    }
  }
});

test('«ملفي» والتقرير بيندمجوا كمستند كامل، والنسخة العادية مافيهاش اللي على الجهاز', () => {
  const a = { id: 'list/jprofile', data: profileDoc(null, { who: 'قديم', goal: 'هدف قديم' }, 10), updatedAt: 10 };
  const b = { id: 'list/jprofile', data: profileDoc(null, { who: 'جديد' }, 20), updatedAt: 20 };
  assert.deepEqual(mergeDoc(a.id, a, b), { data: b.data, changed: true });
  assert.deepEqual(mergeDoc(a.id, b, a), { data: b.data, changed: false });
  const report = { id: `list/jr${letters}`, data: { from: '2026-12-01', to: '2026-12-07', parts: {}, createdAt: 5 }, updatedAt: 5 };
  const docs = [b, report, { ...b, id: 'local/jprofile' }, { ...report, id: `local/jr${letters}` }];
  assert.deepEqual(parseBackup(JSON.stringify({ app: BACKUP_APP, docs })), [b, report]);
});

test('النسخة الاحتياطية بتقبل «ملفي» والتقرير السليمين وبترفض الأشكال الغلط من غير ما تغيّر حاجة', async () => {
  disk.clear();
  const file = docs => ({ text: async () => JSON.stringify({ app: BACKUP_APP, docs }) });
  const rid = `list/jr${'b'.repeat(14)}`;
  const profile = { id: 'list/jprofile', data: profileDoc(null, { who: 'مثال' }, 30), updatedAt: 30 };
  const report = { id: rid, data: { from: '2026-12-01', to: '2026-12-07', parts: { summary: 'أسبوع هادي' }, createdAt: 30 }, updatedAt: 30 };
  const badProfiles = [{ sections: ['أ'] }, { sections: { who: 5 } }, { sections: 'نص' }, {}];
  const badReports = [
    { from: '2026-02-30', to: '2026-03-02', parts: {} },
    { from: '2026-12-08', to: '2026-12-01', parts: {} },
    { from: '2026-12-01', to: '2026-12-07' },
    { from: '2026-12-01', to: '2026-12-07', parts: [] },
    { to: '2026-12-07', deletedAt: 40 },
    { from: '2026/12/01', to: '2026-12-07', parts: {} },
  ];
  for (const data of badProfiles) {
    await assert.rejects(importFile(file([report, { id: 'list/jprofile', data, updatedAt: 40 }])), /بيانات غير سليمة في list\/jprofile/);
  }
  for (const data of badReports) {
    await assert.rejects(importFile(file([profile, { id: rid, data, updatedAt: 40 }])), /بيانات غير سليمة في list\/jr/, JSON.stringify(data));
  }
  assert.equal(await getDoc('list/jprofile'), null);
  assert.equal(await getDoc(rid), null);
  await importFile(file([profile, report]));
  assert.deepEqual(await getDoc('list/jprofile'), { ...profile, dirty: 1 });
  assert.deepEqual(await getDoc(rid), { ...report, dirty: 1 });
  // علامة مسح التقرير بتفضل فيها الفترة، وبتغلب النسخة الأقدم
  const tomb = { id: rid, data: { from: '2026-12-01', to: '2026-12-07', createdAt: 30, deletedAt: 50 }, updatedAt: 50 };
  await importFile(file([tomb]));
  await importFile(file([report]));
  assert.deepEqual((await getDoc(rid)).data, tomb.data);
});

test('المخزن بيفصل التقارير و«ملفي» عن الكتابات والتحليلات، والأحدث من النسختين بيكسب', async () => {
  disk.clear();
  const entry = { id: journalId('entry'), data: journalEntry(null, { day: '2026-12-15', sourceMoment: '', text: 'كتابة' }, 10), updatedAt: 10 };
  const analysis = { id: journalId('analysis'), data: { entryId: entry.id, createdAt: 11 }, updatedAt: 11 };
  const report = { id: journalId('report'), data: { from: '2026-12-08', to: '2026-12-14', parts: { summary: 'أسبوع' }, createdAt: 12 }, updatedAt: 12 };
  const older = { id: journalId('report', 'device'), data: { from: '2026-12-01', to: '2026-12-07', parts: {}, createdAt: 9 }, updatedAt: 9 };
  const gone = { id: journalId('report'), data: { from: '2026-11-24', to: '2026-11-30', createdAt: 8, deletedAt: 13 }, updatedAt: 13 };
  const synced = { id: 'list/jprofile', data: profileDoc(null, { who: 'نسخة متزامنة' }, 20), updatedAt: 20 };
  const local = { id: 'local/jprofile', data: profileDoc(null, { who: 'نسخة الجهاز' }, 25), updatedAt: 25 };
  for (const d of [entry, analysis, report, older, gone, synced, local]) await putDoc({ ...d, dirty: 0 });
  await loadJournal();
  assert.deepEqual(journal.entries.map(d => d.id), [entry.id]);
  assert.deepEqual([...journal.counts], [['2026-12-15', 1]]);
  assert.deepEqual(journal.analyses.map(d => d.id), [analysis.id]);
  assert.deepEqual(journal.reports.map(d => d.id), [report.id, older.id]);
  assert.equal(journal.profile.id, 'local/jprofile');
  assert.equal(journal.memories.length, 0);
  await putDoc({ ...synced, data: profileDoc(synced.data, { goal: 'اتعدّل بعدين' }, 30), updatedAt: 30, dirty: 0 });
  await loadJournal();
  assert.equal(journal.profile.id, 'list/jprofile');
  assert.equal(journal.profile.data.sections.goal, 'اتعدّل بعدين');
});

test('«ملفي» بيتحفظ في المكان المختار وبيفضل بعد الفتح من جديد، والتعديل بيرجع لنفس المستند', async () => {
  disk.clear();
  journal.profile = null;
  await chooseJournalStorage('device');
  assert.equal(await saveProfile({ who: '   ', tone: '' }), null);
  assert.equal(await getDoc('local/jprofile'), null);
  const first = await saveProfile({ who: 'طالب في سنة تالتة' });
  assert.equal(first.id, 'local/jprofile');
  assert.equal(first.dirty, 0);
  assert.equal(first.data.revision, 1);
  // الفتح من جديد: نفضّي اللي في الذاكرة ونقرا من القاعدة
  journal.profile = null;
  await loadJournal();
  assert.deepEqual(journal.profile, first);
  assert.notEqual(journal.profile, first);
  await chooseJournalStorage('sync');
  const second = await saveProfile({ goal: 'أخلّص المشروع' });
  assert.equal(second.id, 'local/jprofile');
  assert.equal(second.dirty, 0);
  assert.equal(second.data.revision, 2);
  assert.equal(second.data.createdAt, first.data.createdAt);
  assert.equal(second.data.sections.who, 'طالب في سنة تالتة');
  // جهاز تاني عدّل من ساعة ما الشاشة اتفتحت: مفيش كتابة فوق كلامه
  await assert.rejects(saveProfile({ who: 'من شاشة قديمة' }, first), /journal-conflict/);
  assert.equal((await getDoc('local/jprofile')).data.revision, 2);
  assert.equal(journal.profile, second);
  // ملف جديد بياخد اختيار التخزين الحالي
  const fresh = await saveProfile({ who: 'ملف متزامن' }, null);
  assert.equal(fresh.id, 'list/jprofile');
  assert.equal(fresh.dirty, 1);
  assert.equal((await getDoc('list/jprofile')).data.sections.who, 'ملف متزامن');
});

test('سياق «اللي في بالي»: «ملفي» بيتبعت لو متعلّم عليه، وبيتشال كامل لو مش هيكفّي', () => {
  assert.ok(JOURNAL_SECTIONS.includes('profile'));
  const profile = profileText({ sections: { who: 'طالب', traps: 'السهر' } }, [], ['جملتك: بحب أتعلم']);
  const entry = { text: 'النهارده كان طويل' };
  const memory = { items: [{ text: 'بيحب الرسم' }] };
  const digest = buildJournalDigest({ entry, profile, memory });
  assert.ok(digest.startsWith(`الكتابة الحالية\nالنهارده كان طويل\n\n${profile}\n\nاللي فاكره عنك\nبيحب الرسم`));
  assert.equal(buildJournalDigest({ entry, profile, memory, include: { profile: false } }), buildJournalDigest({ entry, memory }));
  assert.equal(buildJournalDigest({ entry, profile: '   ' }), buildJournalDigest({ entry }));
  // الكتابة بتفضل، والمكان مكفّي «ملفي» لوحده أو الذاكرة لوحدها، مش الاتنين:
  // الذاكرة أولويتها أعلى، و«ملفي» بيتشال كله من غير ما يتقص
  const head = 'الكتابة الحالية\n';
  const memoryPart = '\n\nاللي فاكره عنك\nبيحب الرسم';
  const profilePart = '\n\n' + profile;
  assert.ok(memoryPart.length > 5 && memoryPart.length < profilePart.length);
  const meta = {};
  const tight = buildJournalDigest({ entry: { text: 'ب'.repeat(12000 - head.length - profilePart.length - 5) }, profile, memory }, meta);
  assert.deepEqual(meta.omitted, ['ملفي']);
  assert.ok(tight.endsWith(memoryPart));
  assert.doesNotMatch(tight, /ملفك|طالب|السهر/);
  assert.ok(tight.length <= 12000);
  // وأولويته أعلى من ملخص الأسبوع
  const week = { sleep: '7 س', wake: { on: 3, of: 5 }, logged: 4 };
  const meta2 = {};
  const kept = buildJournalDigest({ entry: { text: 'ب'.repeat(12000 - head.length - profilePart.length - 5) }, profile, week }, meta2);
  assert.deepEqual(meta2.omitted, ['أسبوعك']);
  assert.ok(kept.endsWith(profilePart));
});

test('شاشة «ملفي»: ٨ خانات بحدودها، وزرار حفظ واحد، و«امسح» الذاكرة مابيقفلش المسودة', async () => {
  globalThis.document = globalThis.window = { addEventListener() {} };
  const { profileSheet, profileCount } = await import('../js/views/profile.js');
  const { fmtNum } = await import('../js/logic.js');
  const empty = profileSheet(null, [], 'device');
  assert.equal(empty.label, 'ملفي');
  assert.equal(empty.draft, 'profile');
  const html = empty.head + empty.body + empty.foot;
  assert.equal(html.match(/<textarea/g).length, 8);
  for (const s of PROFILE_SECTIONS) {
    assert.match(empty.body, new RegExp(`maxlength="${s.max}" data-role="prof-${s.key}"`), s.key);
    assert.match(empty.body, new RegExp(`data-profn="${s.key}">لحد ${fmtNum(s.max)} حرف<`), s.key);
  }
  assert.equal(html.match(/class="b-pri"/g).length, 1);
  assert.match(empty.foot, /data-act="profsave">احفظ</);
  assert.match(empty.body, /data-act="proftone">استخدم الاقتراح/);
  assert.match(empty.body, /لسه مفيش حاجة اخترت أفتكرها/);
  assert.doesNotMatch(html, /·|sh-del/);
  assert.equal(profileCount(0, 250), `لحد ${fmtNum(250)} حرف`);
  assert.equal(profileCount(120, 250), `${fmtNum(120)} من ${fmtNum(250)}`);

  const filled = profileSheet({ sections: { who: '</textarea><b>x</b>', tone: TONE_SUGGESTION, fixed: 'ج'.repeat(200) } },
    [{ id: 'm1', text: 'بيحب <الرسم>', docId: 'list/jmemory' }, { id: 'm2', text: 'بيمشي', docId: 'local/jmemory' }], 'sync');
  assert.match(filled.body, /&lt;\/textarea&gt;&lt;b&gt;x&lt;\/b&gt;<\/textarea>/);
  assert.doesNotMatch(filled.body, /<b>x<\/b>/);
  assert.match(filled.body, /data-act="proftone" hidden>/);
  assert.match(filled.body, /data-profn="fixed" class="ask">/);
  // المسودة بترجع بس لو خانات الشاشة زي ما كانت وقت الفتح، فالملاحظات مالهاش خانات هنا:
  // لو كان ليها، مسح ملاحظة كان بيضيّع كلام الأقسام اللي ماتحفظش
  assert.equal(filled.body.match(/<textarea/g).length, 8);
  assert.equal(filled.body.match(/data-v="memdel"/g).length, 2);
  assert.match(filled.body, /class="life-link" data-act="jai" data-v="memopen" data-id="m1">عدّلها</);
  assert.match(filled.body, /class="ja-del" data-act="jai" data-v="memdel" data-id="m1"/);
  assert.match(filled.body, /بيحب &lt;الرسم&gt;/);
  assert.doesNotMatch(filled.body, /sh-del/);
});

test('تعديل ملاحظة من «اللي فاكره عني» في شاشة لوحدها بمسودتها وزرار حفظ واحد', async () => {
  globalThis.document = globalThis.window = { addEventListener() {} };
  const { memoryEditSheet } = await import('../js/views/journal-ai.js');
  const sheet = memoryEditSheet({ id: 'm1', text: 'بيحب <الرسم>', docId: 'local/jmemory' });
  assert.equal(sheet.draft, 'memory:m1');
  assert.equal((sheet.body + sheet.foot).match(/<textarea/g).length, 1);
  assert.match(sheet.body, /maxlength="1200" data-role="memtext">بيحب &lt;الرسم&gt;<\/textarea>/);
  assert.match(sheet.body, /على الجهاز/);
  assert.equal((sheet.head + sheet.body + sheet.foot).match(/b-pri/g).length, 1);
  assert.match(sheet.foot, /class="b-pri" data-act="jai" data-v="memedit" data-id="m1">احفظ</);
});
