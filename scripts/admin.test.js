import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from './fixtures/d1.js';
import { createHandler } from '../worker/index.js';
import { buildAdminReport } from '../worker/admin.js';
import { aggregateUsage } from './usage/aggregate.mjs';
import { demoUsage } from './export-usage.mjs';
import { setAdminClaim } from './admin-access.mjs';
import { createAdminClient } from '../src/admin-client.js';
import { verifyFirebaseIdentity } from '../worker/auth.js';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';

test('admin endpoints require both a verified strict admin claim and server UID allowlist before reading data',async()=>{
  let calls=0;
  const handler=createHandler({verify:async token=>{if(token==='invalid')throw new Error();return JSON.parse(token);},adminReport:async()=>{calls++;return {private:'report'};}});
  const env={ADMIN_UIDS:'owner',ALLOWED_ORIGINS:'https://app.test'};
  const request=identity=>new Request('https://api.test/admin/report',{headers:{Authorization:`Bearer ${JSON.stringify(identity)}`}});
  for(const identity of [{uid:'owner',admin:false},{uid:'other',admin:true},{uid:'owner',admin:'true'}])assert.equal((await handler(request(identity),env)).status,403);
  assert.equal(calls,0);
  assert.equal((await handler(request({uid:'owner',admin:true}),{})).status,403);
  const response=await handler(request({uid:'owner',admin:true}),env);
  assert.equal(response.status,200);assert.equal(calls,1);assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.equal((await handler(new Request('https://api.test/admin/report'),env)).status,401);
  assert.equal((await handler(new Request('https://api.test/admin/access',{method:'POST',headers:{Authorization:`Bearer ${JSON.stringify({uid:'owner',admin:true})}`,'Content-Type':'application/json'},body:'{}'}),env)).status,405);
});
test('dashboard report uses the spreadsheet aggregator and excludes credential/explanation content',async()=>{
  const db=database(),source=demoUsage(),now=Date.parse('2026-12-03T00:00:00Z');
  await db.prepare("INSERT INTO memberships(uid,trial_attempt_id,trial_started_at) VALUES ('demo-user','trial',1)").run();
  await db.prepare("INSERT INTO explanations(hash,answer,lease_until) VALUES ('hash','DO NOT EXPOSE ANSWER',0)").run();
  const from=Date.parse('2026-11-20T00:00:00Z'),to=Date.parse('2026-12-01T00:00:00Z');
  const result=await buildAdminReport({DB:db,FIREBASE_PROJECT_ID:'test'},new URL(`https://api.test/admin/report?from=${new Date(from).toISOString()}&to=${new Date(to).toISOString()}`),{readUsage:async()=>source,now});
  assert.deepEqual(result.report,aggregateUsage({...source,from,to}));assert.equal(result.memberships[0].uid,'demo-user');assert.equal(result.explanationCache.saved,1);
  assert.ok(!JSON.stringify(result).includes('DO NOT EXPOSE ANSWER'));
});
test('admin client never renders another account’s report after account switching',async()=>{
  const auth={currentUser:{uid:'owner',getIdToken:async()=> 'token'}};
  const client=createAdminClient(auth,{endpoint:'https://api.test',fetcher:async()=>{auth.currentUser={uid:'other'};return Response.json({private:'data'});}});
  await assert.rejects(client.report({from:'a',to:'b'}),/Account changed/);
});
test('claim grant preserves other claims, supports dry run, and refuses unverified identities',async()=>{
  const requests=[];let verified=true;
  const options={projectId:'test-project',email:'owner@example.test',enabled:true,getToken:async()=> 'cli-token',fetcher:async(url,init)=>{
    requests.push(JSON.parse(init.body));return Response.json(String(url).includes(':lookup')?{users:[{localId:'owner',email:'owner@example.test',emailVerified:verified,customAttributes:'{"existing":1}'}]}:{localId:'owner'});
  }};
  await setAdminClaim(options);assert.equal(requests.length,1);
  await setAdminClaim({...options,dryRun:false});assert.deepEqual(JSON.parse(requests[2].customAttributes),{existing:1,admin:true});
  verified=false;await assert.rejects(setAdminClaim({...options,dryRun:false}),/verified/);
});
test('admin permission comes from the signed JWT, not a request field',async()=>{
  const {publicKey,privateKey}=await generateKeyPair('RS256');const keys=createLocalJWKSet({keys:[{...await exportJWK(publicKey),kid:'test'}]});const now=Math.floor(Date.now()/1000);
  const sign=admin=>new SignJWT({admin,auth_time:now}).setProtectedHeader({alg:'RS256',kid:'test'}).setSubject('owner').setIssuer('https://securetoken.google.com/project').setAudience('project').setIssuedAt(now).setExpirationTime(now+60).sign(privateKey);
  assert.deepEqual(await verifyFirebaseIdentity(await sign(true),'project',keys),{uid:'owner',admin:true});
  assert.equal((await verifyFirebaseIdentity(await sign('true'),'project',keys)).admin,false);
});
