import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from './fixtures/d1.js';
import { getMembership, changeMembership } from '../worker/membership.js';
import { createHandler } from '../worker/index.js';
import { createMembershipClient } from '../src/membership-client.js';

test('one trial is atomic, retryable for the same attempt and separate per account',async()=>{
  const db=database();assert.equal((await getMembership(db,'one')).trialAttemptId,null);
  const results=await Promise.allSettled(['a','b'].map(attemptId=>changeMembership(db,'one',{action:'begin-trial',attemptId},100)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.code,'subscription-required');
  const membership=await getMembership(db,'one');
  assert.deepEqual(await changeMembership(db,'one',{action:'begin-trial',attemptId:membership.trialAttemptId},200),membership);
  assert.equal((await changeMembership(db,'two',{action:'begin-trial',attemptId:'c'})).trialAttemptId,'c');
});
test('beta activation requires the current offer and is idempotent, free and durable',async()=>{
  const db=database();await changeMembership(db,'one',{action:'begin-trial',attemptId:'first'});
  await assert.rejects(changeMembership(db,'one',{action:'activate-beta',offerVersion:'other'}),e=>e.status===400);
  const first=await changeMembership(db,'one',{action:'activate-beta',offerVersion:'beta-v1'},100);
  assert.deepEqual(first.subscription,{plan:'beta',status:'active',paymentMode:'free_beta',amount:0,activatedAt:100,offerVersion:'beta-v1'});
  assert.deepEqual(await changeMembership(db,'one',{action:'activate-beta',offerVersion:'beta-v1'},200),first);
  for(const attemptId of ['second','third'])assert.deepEqual(await changeMembership(db,'one',{action:'begin-trial',attemptId}),first);
});
test('membership endpoint and client keep trial/subscription state across sessions and reject unauthenticated writes',async()=>{
  const env={DB:database(),ALLOWED_ORIGINS:'https://app.test'};
  const handler=createHandler({verify:async token=>{if(token==='bad')throw new Error();return token;}});
  const fetcher=(url,init)=>handler(new Request(url,{...init,headers:{...init.headers,Origin:'https://app.test'}}),env);
  const client=uid=>createMembershipClient({currentUser:{uid,getIdToken:async()=>uid}},{endpoint:'https://api.test',fetcher});
  await assert.rejects(client('bad').activate(),e=>e.code==='unauthenticated');
  const first=client('one');await first.beginTrial('first');
  await assert.rejects(client('one').beginTrial('second'),e=>e.code==='subscription-required');
  await first.activate();
  assert.equal((await client('one').get()).subscription.status,'active');
  assert.equal((await client('two').get()).subscription,null);
  assert.equal((await client('one').beginTrial('second')).trialAttemptId,'first');
  const denied=await handler(new Request('https://api.test/membership',{headers:{Origin:'https://evil.test',Authorization:'Bearer one'}}),env);
  assert.equal(denied.status,403);
});
test('account changes cannot save another account’s activation response',async()=>{
  const auth={currentUser:{uid:'one',getIdToken:async()=> 'one'}};
  const client=createMembershipClient(auth,{endpoint:'https://api.test',fetcher:async()=>{auth.currentUser={uid:'two'};return Response.json({trialAttemptId:null,subscription:{status:'active'}});}});
  await assert.rejects(client.activate(),/Account changed/);
});
