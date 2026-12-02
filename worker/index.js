import { normalizeQuestion, questionHash, generateExplanation } from './explanation-core.js';
import { explainWithCache, ExplanationError } from './cache.js';
import { verifyFirebaseToken } from './auth.js';

export function createHandler({ verify = verifyFirebaseToken, generate = generateExplanation } = {}) {
  return async (request, env) => {
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim());
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
    if (origin && !allowed.includes(origin)) return reply({ code: 'permission-denied' }, 403);
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    if (new URL(request.url).pathname !== '/explanations') return reply({ code: 'not-found' }, 404);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply({ code: 'method-not-allowed' }, 405);
    const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
    let uid;
    try {
      if (!token) throw new Error('Missing token');
      uid = await verify(token, env.FIREBASE_PROJECT_ID);
    } catch { return reply({ code: 'unauthenticated' }, 401); }
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ code: 'invalid-argument' }, 415);
    let question;
    try {
      // Enforce a byte limit even when Content-Length is absent or inaccurate.
      const reader = request.body?.getReader();
      if (!reader) throw new Error('Empty body');
      const chunks = [];
      let length = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > 100000) { await reader.cancel(); return reply({ code: 'invalid-argument' }, 413); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(length);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      question = normalizeQuestion(JSON.parse(new TextDecoder().decode(bytes)).question);
    } catch { return reply({ code: 'invalid-argument' }, 400); }
    try {
      const monthlyLimit = Number(env.EXPLANATION_MONTHLY_LIMIT ?? 2000);
      if (!Number.isSafeInteger(monthlyLimit) || monthlyLimit < 0 || !env.GEMINI_API_KEY || !env.GEMINI_MODEL) throw new Error('Invalid configuration');
      const hash = await questionHash(question);
      const result = await explainWithCache({ db: env.DB, hash, uid, model: env.GEMINI_MODEL, monthlyLimit,
        generate: () => generate(question, { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
      });
      return reply(result);
    } catch (error) {
      if (error instanceof ExplanationError) {
        if (error.code === 'pending') headers['Retry-After'] = '2';
        return reply({ code: error.code }, error.status);
      }
      return reply({ code: 'unavailable' }, 503);
    }
  };
}
export default { fetch: createHandler() };
