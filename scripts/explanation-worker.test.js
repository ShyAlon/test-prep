import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { explainWithCache } from '../worker/cache.js';
import { createHandler } from '../worker/index.js';
import { verifyFirebaseToken } from '../worker/auth.js';
import { createExplanationRequester } from '../src/explanation-request.js';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../worker/migrations/0001_explanations.sql', import.meta.url), 'utf8'));
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    run: async () => ({ meta: sqlite.prepare(sql).run(...args) }),
  });
  return { prepare: sql => statement(sql), batch: async statements => {
    sqlite.exec('BEGIN');
    try { const results = []; for (const s of statements) results.push(await s.run()); sqlite.exec('COMMIT'); return results; }
    catch (error) { sqlite.exec('ROLLBACK'); throw error; }
  } };
}
const question = { prompt: '2 + 2 = ?', choices: ['3', '4'], correct: 1 };
const params = db => ({ db, hash: 'hash', uid: 'user', model: 'test', monthlyLimit: 2000, generate: async () => 'הסבר' });

test('D1 persists an explanation and serves other users without another generation or quota charge', async () => {
  const db = database(); let calls = 0;
  const first = await explainWithCache({ ...params(db), generate: async () => { calls++; return 'הסבר'; } });
  const second = await explainWithCache({ ...params(db), uid: 'other', monthlyLimit: 0, generate: () => assert.fail('cache miss') });
  assert.equal(first.cached, false); assert.equal(second.cached, true); assert.equal(second.answer, first.answer); assert.equal(calls, 1);
  assert.equal((await db.prepare("SELECT count FROM explanation_usage WHERE bucket LIKE 'month:%'").first()).count, 1);
});
test('D1 reservations prevent concurrent generation and release after failures', async () => {
  const db = database(); let finish;
  const first = explainWithCache({ ...params(db), generate: () => new Promise(resolve => { finish = resolve; }) });
  while (!finish) await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(explainWithCache(params(db)), e => e.code === 'pending');
  finish('done'); await first;
  await assert.rejects(explainWithCache({ ...params(db), hash: 'failed', generate: async () => { throw new Error('API error'); } }), e => e.code === 'unavailable');
  assert.equal(await db.prepare("SELECT * FROM explanations WHERE hash = 'failed'").first(), null);
  assert.equal((await explainWithCache({ ...params(db), hash: 'failed' })).cached, false);
});
test('generation quotas are atomic, include failures, and reject misses at the limit', async () => {
  const db = database();
  await explainWithCache(params(db));
  await assert.rejects(explainWithCache({ ...params(db), hash: 'new', monthlyLimit: 1 }), e => e.status === 429);
  assert.equal(await db.prepare("SELECT * FROM explanations WHERE hash = 'new'").first(), null);
  const day = `user:user:${new Date().toISOString().slice(0, 10)}`;
  await db.prepare('UPDATE explanation_usage SET count = 30 WHERE bucket = ?').bind(day).run();
  await assert.rejects(explainWithCache({ ...params(db), hash: 'daily-limit' }), e => e.status === 429);
});
test('expired reservations can be recovered, and a stale generator cannot replace a saved answer', async () => {
  const db = database(); const now = Date.now(); let finish;
  const first = explainWithCache({ ...params(db), now, generate: () => new Promise(resolve => { finish = resolve; }) });
  while (!finish) await new Promise(resolve => setImmediate(resolve));
  await explainWithCache({ ...params(db), now: now + 120001, generate: async () => 'new answer' });
  finish('stale answer'); await assert.rejects(first);
  assert.equal((await explainWithCache(params(db))).answer, 'new answer');
});
test('HTTP endpoint enforces auth, origin and input limits before generation', async () => {
  const env = { DB: database(), FIREBASE_PROJECT_ID: 'project', ALLOWED_ORIGINS: 'https://app.test', GEMINI_API_KEY: 'secret', GEMINI_MODEL: 'test' };
  const handler = createHandler({ verify: async token => { if (token !== 'valid') throw new Error(); return 'uid'; }, generate: async () => 'הסבר' });
  const request = (body, headers = {}) => new Request('https://api.test/explanations', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  assert.equal((await handler(request({ question }), env)).status, 401);
  assert.equal((await handler(request({ question }, { Origin: 'https://evil.test' }), env)).status, 403);
  const headers = { Authorization: 'Bearer valid', Origin: 'https://app.test' };
  assert.equal((await handler(request({ question: { ...question, correct: 10 } }, headers), env)).status, 400);
  assert.equal((await handler(request({ data: 'x'.repeat(100001) }, headers), env)).status, 413);
  const response = await handler(request({ question }, headers), env);
  assert.equal(response.status, 200); assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://app.test');
  assert.equal((await response.json()).answer, 'הסבר');
});
test('Firebase token verification checks signatures, project, expiry and auth time', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const keys = createLocalJWKSet({ keys: [{ ...await exportJWK(publicKey), kid: 'test' }] });
  const now = Math.floor(Date.now() / 1000);
  const sign = (audience = 'project', extra = {}) => new SignJWT({ auth_time: now, ...extra }).setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setIssuer('https://securetoken.google.com/project').setAudience(audience).setSubject('user').setIssuedAt(now).setExpirationTime(now + 60).sign(privateKey);
  assert.equal(await verifyFirebaseToken(await sign(), 'project', keys), 'user');
  await assert.rejects(verifyFirebaseToken(await sign('wrong-project'), 'project', keys));
  await assert.rejects(verifyFirebaseToken(await sign('project', { auth_time: now + 600 }), 'project', keys));
  const expired = await new SignJWT({ auth_time: now }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer('https://securetoken.google.com/project')
    .setAudience('project').setSubject('user').setIssuedAt(now - 120).setExpirationTime(now - 60).sign(privateKey);
  await assert.rejects(verifyFirebaseToken(expired, 'project', keys));
});
test('browser waits for a reserved answer, deduplicates clicks, and rejects account changes', async () => {
  const auth = { currentUser: { uid: 'user', getIdToken: async () => 'token' } }; let calls = 0;
  const request = createExplanationRequester({ auth, endpoint: 'https://api.test', wait: async () => {}, fetcher: async () => {
    calls++; return new Response(JSON.stringify(calls === 1 ? { code: 'pending' } : { answer: 'answer' }), { status: calls === 1 ? 409 : 200 });
  } });
  assert.deepEqual(await Promise.all([request(question), request(question)]), ['answer', 'answer']); assert.equal(calls, 2);
  const changed = createExplanationRequester({ auth, endpoint: 'https://api.test', fetcher: async () => {
    auth.currentUser = { uid: 'other' }; return new Response(JSON.stringify({ answer: 'old user answer' }));
  } });
  await assert.rejects(changed(question), /Account changed/);
});

// Use real Stage B snapshots through the frontend serializer, HTTP handler,
// question hash and SQLite-backed D1 adapter. Only Gemini/auth are stubbed.
const stageBBank = JSON.parse(readFileSync(new URL('../public/practice/stage-b-bank.json',import.meta.url)));
for(const category of ['verbal','quantitative','figural']) test(`Stage B ${category} explanation travels through HTTP and D1, then reuses the cache across users`,async()=>{
  const question=stageBBank.questions.find(q=>q.category===category);
  const env={DB:database(),FIREBASE_PROJECT_ID:'local-test',ALLOWED_ORIGINS:'https://app.test',GEMINI_API_KEY:'unused',GEMINI_MODEL:'test'};
  let generations=0;const results=[];
  const handler=createHandler({verify:async token=>token,generate:async received=>{
    generations++;
    assert.match(received.instruction,/שלב ב׳/);
    assert.deepEqual(received.choices,question.choices);
    assert.equal(received.correct,question.correct);
    assert.equal(received.explanation,question.explanation);
    if(category==='figural') assert.ok(received.prompt.includes(question.visual.description));
    return `הסבר שמור ${category}`;
  }});
  const requester=uid=>createExplanationRequester({auth:{currentUser:{uid,getIdToken:async()=>uid}},endpoint:'https://api.test',fetcher:async(url,init)=>{
    const response=await handler(new Request(url,{...init,headers:{...init.headers,Origin:'https://app.test'}}),env);
    results.push(await response.clone().json());return response;
  }});
  assert.equal(await requester('first')(question),`הסבר שמור ${category}`);
  assert.equal(await requester('second')({...question,id:'new-attempt'}),`הסבר שמור ${category}`);
  assert.equal(generations,1);
  assert.deepEqual(results.map(result=>result.cached),[false,true]);
  assert.equal((await env.DB.prepare("SELECT count FROM explanation_usage WHERE bucket LIKE 'month:%'").first()).count,1);
});
