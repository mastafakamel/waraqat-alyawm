// اختبار دالة report (اللي على Supabase) جوه Node: بنحط Deno مزيّف، ونكلّمها بطلبات حقيقية،
// ونرد بدل Supabase وGroq. كده بنتأكد إن مفيش طلب بيوصل لـ Groq من غير جلسة أو بعد ما الحد يخلص.
// (Node 24 بيشغّل ملفات TypeScript البسيطة لوحده)
import { test } from 'node:test';
import assert from 'node:assert/strict';

const env = { SUPABASE_URL: 'https://fake.supabase.co', GROQ_API_KEY: 'gsk-test' };
let handler = null;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (fn) => { handler = fn; } };

// groqQueue: ردود Groq بالترتيب قبل net.groq (للرجوع خطوة خطوة). headers للرد، وthrows كأن النت وقع.
const net = { quota: { status: 200, json: 5 }, groq: { status: 200, json: { choices: [{ message: { content: ' التقرير ' } }] } }, groqQueue: [], calls: [] };
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url);
  net.calls.push({ host: u.host, path: u.pathname, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
  const r = u.host === 'api.groq.com' ? (net.groqQueue.shift() || net.groq) : net.quota;
  if (r.throws) throw new TypeError('network');
  return new Response(JSON.stringify(r.json), { status: r.status, headers: r.headers });
};

const load = async (tag) => {
  await import(`../supabase/functions/report/index.ts?${tag}`);
  return handler;
};
const req = (body, { origin = 'https://mastafakamel.github.io', method = 'POST' } = {}) => new Request('https://fake.supabase.co/functions/v1/report', {
  method,
  headers: { Origin: origin, apikey: 'pub', Authorization: 'Bearer user-jwt', 'Content-Type': 'application/json' },
  body: method === 'POST' ? JSON.stringify(body) : undefined,
});
const ok = { kind: 'day', digest: 'اليوم: الجمعة 2026-11-20\nالمزاج: 4 من 5' };
const groqCalls = () => net.calls.filter((c) => c.host === 'api.groq.com');

test('CORS: الموقع بس، والـ preflight بيعدّي', async () => {
  const h = await load('a');
  const r = await h(req(null, { method: 'OPTIONS' }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://mastafakamel.github.io');
  assert.match(r.headers.get('Access-Control-Allow-Headers'), /authorization/);
  const other = await h(req(null, { method: 'OPTIONS', origin: 'https://evil.example' }));
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), 'https://mastafakamel.github.io'); // مش بيرجّع أصل غريب
});

test('تقرير ناجح: الحد بيتخصم بجلسة المستخدم، وGroq بياخد التعليمات والملخص', async () => {
  const h = await load('b');
  net.calls = [];
  const r = await h(req(ok));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { text: 'التقرير', left: 5, model: 'openai/gpt-oss-120b' });
  const [q, g] = net.calls;
  assert.equal(q.path, '/rest/v1/rpc/take_ai_quota');
  assert.equal(q.headers.Authorization, 'Bearer user-jwt'); // جلسة المستخدم مش مفتاح سري
  assert.equal(q.headers.apikey, 'pub');
  assert.equal(g.headers.Authorization, 'Bearer gsk-test');
  assert.equal(g.body.model, 'openai/gpt-oss-120b');
  assert.equal(g.body.reasoning_effort, 'low');
  assert.match(g.body.messages[0].content, /بتحلل يوم واحد/);
  assert.equal(g.body.messages[1].content, ok.digest);
});

test('من غير جلسة، أو بعد ما الحد يخلص، أو طلب غلط: مفيش ولا طلب لـ Groq', async () => {
  const h = await load('c');
  net.calls = [];
  net.quota = { status: 401, json: { message: 'JWT expired' } };
  assert.equal((await h(req(ok))).status, 401);
  net.quota = { status: 200, json: -1 };
  const capped = await h(req(ok));
  assert.equal(capped.status, 429);
  assert.equal((await capped.json()).code, 'ai_quota');
  assert.equal((await h(req({ kind: 'month', digest: ok.digest }))).status, 400);
  assert.equal((await h(req({ kind: 'day', digest: 'x'.repeat(13000) }))).status, 400);
  assert.equal(groqCalls().length, 0);
  net.quota = { status: 200, json: 5 };
});

test('أخطاء Groq: الحد، والموديل اللي اتشال', async () => {
  const h = await load('d');
  net.groq = { status: 429, json: { error: { message: 'Rate limit reached' } } };
  assert.equal((await (await h(req(ok))).json()).code, 'ai_busy');
  net.groq = { status: 404, json: { error: { message: 'The model `x` does not exist', code: 'model_not_found' } } };
  assert.equal((await (await h(req(ok))).json()).code, 'ai_model');
});

test('تقرير اليوم: الرد المقصوص غلط (فالقديم مايتمسحش)، والطلب الكبير مايتقالش عليه «غيّر الموديل»', async () => {
  const h = await load('cut');
  net.groq = { status: 200, json: { choices: [{ message: { content: 'نص تقري' }, finish_reason: 'length' }] } };
  const cut = await h(req(ok));
  assert.equal(cut.status, 502);
  assert.equal((await cut.json()).code, 'ai_cut');
  net.groq = { status: 413, json: { error: { message: 'Request too large for model `x`' } } };
  assert.equal((await (await h(req(ok))).json()).code, 'ai_too_big');
});

test('الموديل من GROQ_MODEL، ومن غير مفتاح الدالة بتقول كده', async () => {
  env.GROQ_MODEL = 'llama-x';
  net.groq = { status: 200, json: { choices: [{ message: { content: 'تمام' } }] } };
  const h = await load('e');
  net.calls = [];
  await h(req(ok));
  assert.equal(groqCalls()[0].body.model, 'llama-x');
  assert.equal(groqCalls()[0].body.reasoning_effort, undefined); // الموديلات العادية من غير إعدادات التفكير
  delete env.GROQ_MODEL;
  delete env.GROQ_API_KEY;
  const noKey = await load('f');
  assert.equal((await (await noKey(req(ok))).json()).code, 'ai_key');
});

// ---------- تقرير الفترة (kind: 'range') ----------
// بيانات متألفة بس: الريبو عام.
const rangeDigest = [
  '«ملفي»',
  'فخاخي: بأجّل لما المهمة تبان كبيرة.',
  'الأدلة:',
  '[E1] الفترة من 2026-11-01 لـ 2026-11-07: اتسجل 5 من 7 أيام.',
  '[E2] مشروع تجريبي: 12 من 40 خطوة. توقّع: يخلص بعد المعاد بـ 9 أيام.',
].join('\n');
const rangeRecap = 'الحكم: متلخبط. اللي نفع: التسجيل [E1]. اللي فشل: المشروع التجريبي [E2].';
const partA = { kind: 'range', part: 'a', digest: rangeDigest };
const partB = { kind: 'range', part: 'b', digest: rangeDigest, recap: rangeRecap };
const groqJson = (content, finish = 'stop') => ({
  choices: [{ message: { content }, finish_reason: finish }],
  usage: { prompt_tokens: 3100, completion_tokens: 1200, prompt_tokens_details: { cached_tokens: 2048 } },
});
const groqOk = (content = '{"safety":"ok"}', headers = { 'x-ratelimit-remaining-tokens': '3700', 'x-ratelimit-reset-tokens': '7.66s' }) =>
  ({ status: 200, json: groqJson(content), headers });
const quotaCalls = () => net.calls.filter((c) => c.path === '/rest/v1/rpc/take_ai_quota');
const RANGE_SECRETS = ['GROQ_MODEL', 'GROQ_TPM', 'REPORT_MAX_OUT', 'REPORT_CHARS_PER_TOKEN', 'GROQ_REASONING'];
let rangeLoads = 0;
/** نسخة جديدة من الدالة بـ Secrets معينة (بتتقري وقت التحميل)، ورد ناجح من الحد ومن Groq. */
const loadRange = async (secrets = {}) => {
  for (const k of RANGE_SECRETS) delete env[k];
  Object.assign(env, { GROQ_API_KEY: 'gsk-test' }, secrets);
  const h = await load(`range-${++rangeLoads}`);
  net.quota = { status: 200, json: 5 };
  net.groq = groqOk();
  net.groqQueue = [];
  net.calls = [];
  return h;
};
const send = async (h, body) => {
  const r = await h(req(body));
  return { status: r.status, body: await r.json() };
};
/** مشاكل الشكل المقفول: كائن من غير additionalProperties: false، أو فيه مفتاح مش مطلوب. */
function strictIssues(node, path = '$') {
  const types = [].concat(node.type);
  const out = [];
  if (types.includes('object')) {
    const keys = Object.keys(node.properties || {});
    if (node.additionalProperties !== false) out.push(`${path} additionalProperties`);
    if ([...(node.required || [])].sort().join() !== [...keys].sort().join()) out.push(`${path} required`);
    for (const k of keys) out.push(...strictIssues(node.properties[k], `${path}.${k}`));
  }
  if (types.includes('array')) out.push(...strictIssues(node.items, `${path}[]`));
  return out;
}
const keysOf = (node) => Object.keys(node.properties);

test('تقرير الفترة: كل جزء بياخد من الحد مرة، والجزئين بنفس بداية الرسايل', async () => {
  const h = await loadRange();
  const a = await send(h, { ...partA, recap: 'ملخص قديم المفروض الجزء أ يتجاهله' });
  net.quota = { status: 200, json: 4 };
  const b = await send(h, partB);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(a.body.left, 5);
  assert.equal(b.body.left, 4);
  // الحد قبل Groq، مرة لكل جزء، وبجلسة المستخدم زي الأنواع القديمة
  assert.deepEqual(net.calls.map((c) => c.host), ['fake.supabase.co', 'api.groq.com', 'fake.supabase.co', 'api.groq.com']);
  assert.equal(quotaCalls()[1].headers.Authorization, 'Bearer user-jwt');
  const [ga, gb] = groqCalls().map((c) => c.body);
  assert.deepEqual(ga.messages.map((m) => m.role), ['system', 'user', 'user']);
  assert.equal(ga.messages[1].content, rangeDigest);
  assert.deepEqual(gb.messages.slice(0, 2), ga.messages.slice(0, 2)); // نفس البداية، فGroq ممكن يحسبها cached
  assert.doesNotMatch(ga.messages[2].content, /ملخص قديم/);
  assert.match(gb.messages[2].content, /الجزء ب/);
  assert.ok(gb.messages[2].content.endsWith(rangeRecap));
});

test('تقرير الفترة: الشكل المقفول (json_schema strict) باسم كل جزء ومفاتيحه', async () => {
  const h = await loadRange();
  await send(h, partA);
  await send(h, partB);
  const [fa, fb] = groqCalls().map((c) => c.body.response_format);
  for (const [f, name] of [[fa, 'range_part_a'], [fb, 'range_part_b']]) {
    assert.equal(f.type, 'json_schema');
    assert.equal(f.json_schema.name, name);
    assert.equal(f.json_schema.strict, true);
    assert.deepEqual(strictIssues(f.json_schema.schema), []);
  }
  const a = fa.json_schema.schema.properties;
  assert.deepEqual(keysOf(fa.json_schema.schema), ['safety', 'headline', 'summary', 'verdict', 'data_quality', 'wins', 'misses', 'patterns', 'compare', 'watch']);
  assert.deepEqual(a.safety.enum, ['ok', 'risk']);
  assert.deepEqual(a.verdict.enum, ['on_track', 'mixed', 'off_track', 'unknown']);
  assert.deepEqual(keysOf(a.data_quality), ['note', 'confidence']);
  assert.deepEqual(a.data_quality.properties.confidence.enum, ['high', 'medium', 'low']);
  assert.deepEqual(keysOf(a.wins.items), ['title', 'detail', 'why', 'evidence']);
  assert.deepEqual(keysOf(a.misses.items), ['title', 'detail', 'cause', 'confidence', 'evidence']);
  assert.deepEqual(keysOf(a.patterns.items), ['name', 'chain', 'times', 'why', 'trait', 'confidence', 'evidence']);
  assert.equal(a.patterns.items.properties.times.type, 'integer');
  assert.deepEqual(a.compare, { type: 'array', items: { type: 'string' } });
  const b = fb.json_schema.schema.properties;
  assert.deepEqual(keysOf(fb.json_schema.schema), ['improvements', 'trajectory', 'tomorrow', 'profile_notes', 'questions']);
  assert.deepEqual(keysOf(b.improvements.items), ['target', 'what', 'minimum', 'when', 'where', 'if_then', 'fits_you', 'evidence']);
  assert.deepEqual(keysOf(b.trajectory), ['if_continue', 'if_improve', 'evidence']);
  assert.deepEqual(b.tomorrow.type, ['object', 'null']);
  assert.deepEqual(keysOf(b.tomorrow), ['what', 'amt', 'at', 'where']);
  assert.deepEqual(keysOf(b.profile_notes.items), ['text', 'evidence']);
  // التفكير قليل ومايرجعش في الرد
  const g = groqCalls()[0].body;
  assert.equal(g.reasoning_effort, 'low');
  assert.equal(g.include_reasoning, false);
});

test('تقرير الفترة: الملخص الكبير بيترفض قبل الحد وقبل Groq، والرد على قد اللي فاضل في الدقيقة', async () => {
  const h = await loadRange();
  await send(h, partA);
  const sent = groqCalls()[0].body;
  // التقدير من الحروف اللي اتبعتت فعلاً: التعليمات وسطر الجزء والشكل ثابتين، والملخص فوقهم
  const fixed = sent.messages[0].content.length + sent.messages[2].content.length + JSON.stringify(sent.response_format.json_schema.schema).length;
  const room = (n) => Math.min(3500, 8000 - Math.ceil((fixed + n) / 2.6) - 300);
  assert.equal(sent.max_completion_tokens, room(rangeDigest.length));
  // أكبر ملخص لسه بيسيب ١٨٠٠ للرد
  let n = Math.floor((8000 - 300 - 1800) * 2.6) - fixed;
  while (room(n + 1) >= 1800) n++;
  while (room(n) < 1800) n--;
  net.calls = [];
  const fits = await send(h, { ...partA, digest: 'ع'.repeat(n) });
  assert.equal(fits.status, 200);
  assert.equal(groqCalls()[0].body.max_completion_tokens, 1800);
  assert.deepEqual(fits.body.budget, { chars: fixed + n, estimate: Math.ceil((fixed + n) / 2.6), maxOut: 1800 });
  net.calls = [];
  const big = await send(h, { ...partA, digest: 'ع'.repeat(n + 1) });
  assert.equal(big.status, 400);
  assert.equal(big.body.code, 'digest_too_big');
  assert.equal(big.body.room, 1799);
  assert.equal(big.body.need, 1800);
  assert.equal(big.body.estimate, Math.ceil((fixed + n + 1) / 2.6));
  assert.ok(big.body.overChars >= 1);
  assert.equal(net.calls.length, 0); // لا خصم من الحد ولا Groq
  // وفوق ١٦٠٠٠ حرف بيترفض من الأول
  const huge = await send(h, { ...partA, digest: 'ع'.repeat(16001) });
  assert.equal(huge.body.code, 'bad_request');
  assert.equal(net.calls.length, 0);
});

test('تقرير الفترة: لو الشكل المقفول مش مدعوم بيرجع لـ json_object وبعده من غير شكل، بخصم واحد', async () => {
  const h = await loadRange();
  net.groqQueue = [
    { status: 400, json: { error: { message: '`response_format` of type `json_schema` is not supported with this model', type: 'invalid_request_error' } } },
    { status: 400, json: { error: { message: 'json mode is not supported with this model', type: 'invalid_request_error' } } },
  ];
  net.groq = groqOk('نص من غير شكل');
  const r = await send(h, partB);
  assert.equal(r.status, 200);
  assert.equal(r.body.format, 'none');
  assert.equal(r.body.text, 'نص من غير شكل');
  assert.equal(quotaCalls().length, 1);
  assert.equal(groqCalls().length, 3);
  const [s, o, none] = groqCalls().map((c) => c.body);
  assert.equal(s.response_format.type, 'json_schema');
  assert.deepEqual(o.response_format, { type: 'json_object' });
  assert.equal(none.response_format, undefined);
  // أول رسالتين زي ما هم، والشكل بيتكتب في آخر رسالة عشان الموديل يعرفه من غير schema
  const shape = JSON.stringify(s.response_format.json_schema.schema);
  assert.ok(!s.messages[2].content.includes(shape));
  for (const f of [o, none]) {
    assert.deepEqual(f.messages.slice(0, 2), s.messages.slice(0, 2));
    assert.ok(f.messages[2].content.includes(shape));
    assert.ok(f.messages[2].content.endsWith(rangeRecap));
    assert.equal(f.max_completion_tokens, s.max_completion_tokens);
  }

  // json_object اتقبل: بيقف عنده
  net.calls = [];
  net.groqQueue = [{ status: 422, json: { error: { message: 'response_format json_schema with strict mode is not available for this model' } } }];
  const r2 = await send(h, partA);
  assert.equal(r2.body.format, 'json_object');
  assert.equal(groqCalls().length, 2);
  assert.equal(quotaCalls().length, 1);

  // ٤٠٠ لسبب تاني: مفيش محاولة تانية
  net.calls = [];
  net.groq = { status: 400, json: { error: { message: 'Please reduce the length of the messages or completion.', type: 'invalid_request_error', code: 'context_length_exceeded' } } };
  const r3 = await send(h, partA);
  assert.equal(r3.body.code, 'ai_error');
  assert.equal(r3.body.left, 5);
  assert.equal(groqCalls().length, 1);
});

test('تقرير الفترة: الجزء ب من غير ملخص «أ»، أو part غلط، أو نص مش نص: 400 من غير حد ولا Groq', async () => {
  const h = await loadRange();
  const bad = [
    { kind: 'range', part: 'b', digest: rangeDigest },
    { kind: 'range', part: 'b', digest: rangeDigest, recap: '      ' },
    { kind: 'range', part: 'b', digest: rangeDigest, recap: 'ع'.repeat(3001) },
    { kind: 'range', part: 'b', digest: rangeDigest, recap: { verdict: 'mixed', note: 'كائن مش نص' } },
    { kind: 'range', part: 'c', digest: rangeDigest },
    { kind: 'range', digest: rangeDigest },
    { kind: 'range', part: 'a', digest: 'قصير' },
    { kind: 'range', part: 'a', digest: 12345678901234 },
  ];
  for (const body of bad) {
    const r = await send(h, body);
    assert.equal(r.status, 400, JSON.stringify(body).slice(0, 60));
    assert.equal(r.body.code, 'bad_request');
  }
  assert.equal(net.calls.length, 0);
  // ملخص «أ» لحد ٣٠٠٠ حرف بالظبط بيعدّي
  assert.equal((await send(h, { ...partB, recap: 'ع'.repeat(3000) })).status, 200);
});

test('تقرير الفترة: الرد فيه usage وrate وfinish، ومدة Groq بتتقري بكل أشكالها', async () => {
  const h = await loadRange();
  net.groq = groqOk('{"improvements":[]}');
  const r = await send(h, partB);
  assert.equal(r.status, 200);
  const { budget, ...rest } = r.body;
  assert.deepEqual(rest, {
    text: '{"improvements":[]}', left: 5, model: 'openai/gpt-oss-120b', promptVersion: 'r1',
    usage: { prompt: 3100, completion: 1200, cached: 2048 },
    rate: { remainingTokens: 3700, resetMs: 7660 },
    finish: 'stop', format: 'json_schema',
  });
  assert.equal(budget.maxOut, groqCalls()[0].body.max_completion_tokens);
  for (const [raw, ms] of [['1m2.5s', 62500], ['120ms', 120], ['2m59.56s', 179560], ['1h0m1s', 3601000], ['0s', 0], ['3', 3000], ['soon', null], ['5x', null]]) {
    net.groq = groqOk('{}', { 'x-ratelimit-reset-tokens': raw });
    const b = (await send(h, partA)).body;
    assert.equal(b.rate.resetMs, ms, raw);
    assert.equal(b.rate.remainingTokens, null); // الـ header مش موجود
  }
  // Groq مارجّعش usage خالص
  net.groq = { status: 200, json: { choices: [{ message: { content: '{}' }, finish_reason: 'stop' }] } };
  assert.deepEqual((await send(h, partA)).body.usage, { prompt: null, completion: null, cached: 0 });
});

test('تقرير الفترة: أخطاء Groq (كبير، مشغول، اتقص، JSON بايظ) وكل طلب بخصم واحد ومن غير محاولة تانية', async () => {
  const h = await loadRange();
  const one = async (groq) => {
    net.groq = groq;
    net.calls = [];
    const r = await send(h, partA);
    assert.equal(quotaCalls().length, 1);
    assert.equal(groqCalls().length, 1);
    return r;
  };
  const tooBig = 'Request too large for model `openai/gpt-oss-120b` in organization `org_test` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Requested 9520, please reduce your message size and try again.';
  let r = await one({ status: 413, json: { error: { message: tooBig, type: 'tokens', code: 'rate_limit_exceeded' } } });
  assert.equal(r.status, 413);
  assert.equal(r.body.code, 'ai_too_big');
  assert.equal(r.body.limit, 8000);
  assert.equal(r.body.requested, 9520);
  assert.equal(r.body.left, 5);
  assert.equal(typeof r.body.estimate, 'number');
  // «Request too large» حتى مع 429: كبير مش مشغول، والاستنا مش هيفيد
  assert.equal((await one({ status: 429, json: { error: { message: tooBig, type: 'tokens' } } })).body.code, 'ai_too_big');

  r = await one({ status: 429, json: { error: { message: 'Rate limit reached. Please try again in 3s.' } }, headers: { 'retry-after': '3', 'x-ratelimit-reset-tokens': '2.5s' } });
  assert.equal(r.status, 429);
  assert.equal(r.body.code, 'ai_busy');
  assert.equal(r.body.retryAfterMs, 3000);
  assert.equal(r.body.left, 5);
  // من غير retry-after: لحد ما حد الدقيقة يرجع. ومن غير الاتنين: null
  assert.equal((await one({ status: 429, json: { error: { message: 'Rate limit reached' } }, headers: { 'x-ratelimit-reset-tokens': '7.66s' } })).body.retryAfterMs, 7660);
  assert.equal((await one({ status: 429, json: { error: { message: 'Rate limit reached' } } })).body.retryAfterMs, null);

  r = await one({ status: 200, json: groqJson('{"safety":"ok","headline":"نص ناق', 'length') });
  assert.equal(r.status, 502);
  assert.equal(r.body.code, 'ai_cut');
  assert.equal(r.body.text, '{"safety":"ok","headline":"نص ناق'); // النص الناقص مايضيعش
  assert.equal(r.body.finish, 'length');
  assert.equal(r.body.usage.completion, 1200);

  r = await one({ status: 400, json: { error: { message: "Failed to generate JSON. Please adjust your prompt. See 'failed_generation' for more details.", type: 'invalid_request_error', code: 'json_validate_failed', failed_generation: '{"safety":"ok","headline":' } } });
  assert.equal(r.status, 502);
  assert.equal(r.body.code, 'ai_json');
  assert.equal(r.body.text, '{"safety":"ok","headline":');
  // حتى لو الرسالة فيها json_schema: ده غلط الموديل نفسه مش إن الشكل مش مدعوم، فمفيش محاولة تانية
  r = await one({ status: 400, json: { error: { message: 'Generated JSON does not match the json_schema in response_format.', code: 'json_validate_failed', failed_generation: '{"safety":"maybe"}' } } });
  assert.equal(r.body.code, 'ai_json');
  assert.equal(r.body.text, '{"safety":"maybe"}');

  assert.equal((await one({ status: 404, json: { error: { message: 'The model `x` does not exist or you do not have access to it.', code: 'model_not_found' } } })).body.code, 'ai_model');
  assert.equal((await one({ status: 401, json: { error: { message: 'Invalid API Key' } } })).body.code, 'ai_key');
  r = await one({ throws: true });
  assert.equal(r.status, 504);
  assert.equal(r.body.code, 'ai_timeout');
});

test('تقرير الفترة: الـ Secrets الاختيارية بتغيّر الميزانية والتفكير، والقيمة الغلط بترجع للافتراضي', async () => {
  // المتوقع من الحروف اللي اتبعتت فعلاً (الجزء أ بالشكل المقفول)
  const expected = (g, { tpm = 8000, out = 3500, cpt = 2.6 } = {}) => {
    const chars = g.messages.reduce((n, m) => n + m.content.length, 0) + JSON.stringify(g.response_format.json_schema.schema).length;
    return Math.min(out, tpm - Math.ceil(chars / cpt) - 300);
  };
  const medium = { ...partA, digest: 'ع'.repeat(3000) };
  let h = await loadRange({ REPORT_MAX_OUT: '2000', GROQ_REASONING: 'medium' });
  await send(h, partA);
  let g = groqCalls()[0].body;
  assert.equal(g.max_completion_tokens, 2000);
  assert.equal(g.reasoning_effort, 'medium');

  h = await loadRange({ REPORT_CHARS_PER_TOKEN: '1.5' }); // تقدير أتقل ← مساحة أقل للرد
  await send(h, medium);
  g = groqCalls()[0].body;
  assert.equal(g.max_completion_tokens, expected(g, { cpt: 1.5 }));
  assert.ok(g.max_completion_tokens < 3500);

  h = await loadRange({ GROQ_TPM: '30000' }); // لو الحد أكبر، ملخص ١٦٠٠٠ حرف بيعدّي
  assert.equal((await send(h, { ...partA, digest: 'ع'.repeat(16000) })).status, 200);
  assert.equal(groqCalls()[0].body.max_completion_tokens, 3500);

  h = await loadRange({ REPORT_MAX_OUT: '1000' }); // أصغر من ١٨٠٠: هو اللي بيبقى الحد الأدنى، فالطلبات مابتترفضش كلها
  assert.equal((await send(h, partA)).status, 200);
  assert.equal(groqCalls()[0].body.max_completion_tokens, 1000);

  h = await loadRange({ GROQ_TPM: 'كتير', REPORT_MAX_OUT: '-5', REPORT_CHARS_PER_TOKEN: '0', GROQ_REASONING: 'max' });
  await send(h, medium);
  g = groqCalls()[0].body;
  assert.equal(g.max_completion_tokens, expected(g));
  assert.equal(g.reasoning_effort, 'low');

  h = await loadRange({ GROQ_MODEL: 'llama-x', GROQ_REASONING: 'high' }); // الموديلات العادية من غير إعدادات التفكير
  await send(h, partA);
  g = groqCalls()[0].body;
  assert.equal(g.model, 'llama-x');
  assert.equal(g.reasoning_effort, undefined);
  assert.equal(g.include_reasoning, undefined);
});

test('تقرير الفترة: التعليمات الثابتة فيها القواعد المتفق عليها', async () => {
  const h = await loadRange();
  await send(h, partA);
  const sys = groqCalls()[0].body.messages[0].content;
  for (const rule of ['بيانات', 'ماتنفّذش', '[E1]', '"E3"', 'ماتخترعش', '«ماتعملش»', '«مش متسجل»', 'احتمال', 'مرة واحدة، لسه مش نمط',
    '«مش متأكد»', '«فخاخي»', 'نسخة أصغر', 'لو حصل كذا هعمل كذا', 'تصغر', '«توقّع»', 'MBTI', 'نصايح عامة', 'data_quality', 'unknown',
    'اضغط زي مدرب', '«إزاي تكلّمني»', 'risk', 'JSON']) {
    assert.ok(sys.includes(rule), rule);
  }
});

test('تقرير الفترة مابيغيّرش الأنواع القديمة، حتى بالـ Secrets الجديدة', async () => {
  const h = await loadRange({ GROQ_REASONING: 'high', REPORT_MAX_OUT: '1000', GROQ_TPM: '2000' });
  const r = await send(h, { ...ok, part: 'b', recap: 'ع'.repeat(50) });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.body), ['text', 'left', 'model']);
  const g = groqCalls()[0].body;
  assert.equal(g.messages.length, 2);
  assert.equal(g.max_completion_tokens, 2500);
  assert.equal(g.reasoning_effort, 'low');
  assert.equal(g.response_format, undefined);
  net.calls = [];
  await send(h, { kind: 'journal', digest: 'كتابة متألفة للتجربة بس' });
  assert.deepEqual(groqCalls()[0].body.response_format, { type: 'json_object' });
  // و429 بنفس الرد القديم، من غير حقول زيادة
  net.groq = { status: 429, json: { error: { message: 'Rate limit reached' } }, headers: { 'retry-after': '3' } };
  assert.deepEqual((await send(h, ok)).body, { code: 'ai_busy', message: 'Groq: وصلت حد الخطة المجانية دلوقتي' });
});
