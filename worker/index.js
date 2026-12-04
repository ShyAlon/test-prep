import { isAdmin, buildAdminReport, reportWindow } from './admin.js';
import { getMembership, changeMembership, MembershipError } from './membership.js';
import { readJsonBody } from './request-body.js';
import { normalizeQuestion, questionHash, generateExplanation } from './explanation-core.js';
import { explainWithCache, ExplanationError } from './cache.js';
import { verifyFirebaseIdentity } from './auth.js';

export function createHandler({ verify = verifyFirebaseIdentity, generate = generateExplanation, adminReport = buildAdminReport } = {}) {
  return async (request, env) => {
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim());
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
    if (origin && !allowed.includes(origin)) return reply({ code: 'permission-denied' }, 403);
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    const path = new URL(request.url).pathname;
    if (!['/explanations','/membership','/admin/access','/admin/report'].includes(path)) return reply({ code: 'not-found' }, 404);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' && !(['/membership','/admin/access','/admin/report'].includes(path) && request.method === 'GET')) return reply({ code: 'method-not-allowed' }, 405);
    const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
    let uid, identity;
    try {
      if (!token) throw new Error('Missing token');
      const verified = await verify(token, env.FIREBASE_PROJECT_ID);
      identity=typeof verified==='string'?{uid:verified,admin:false}:verified;uid=identity.uid;
      if(!uid)throw new Error('Invalid identity');
    } catch { return reply({ code: 'unauthenticated' }, 401); }
    if(path.startsWith('/admin/')) {
      if(!isAdmin(identity,env))return reply({code:'permission-denied'},403);
      if(request.method!=='GET')return reply({code:'method-not-allowed'},405);
      if(path==='/admin/access')return reply({admin:true});
      try {reportWindow(new URL(request.url));}catch{return reply({code:'invalid-argument'},400);}
      try {return reply(await adminReport(env,new URL(request.url)));}
      catch{return reply({code:'admin-data-unavailable'},503);}
    }
    if (path === '/membership' && request.method === 'GET') {
      try { return reply(await getMembership(env.DB,uid)); }
      catch { return reply({code:'unavailable'},503); }
    }
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ code: 'invalid-argument' }, 415);
    let input;
    try { input = await readJsonBody(request); }
    catch (error) { return reply({code:'invalid-argument'},error.status ?? 400); }
    if (path === '/membership') {
      try { return reply(await changeMembership(env.DB,uid,input)); }
      catch(error) { return reply({code:error instanceof MembershipError ? error.code : 'unavailable'},error instanceof MembershipError ? error.status : 503); }
    }
    let question;
    try { question = normalizeQuestion(input.question); }
    catch { return reply({code:'invalid-argument'},400); }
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
