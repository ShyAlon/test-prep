import test, { before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { createAttempt } from '../src/model.js';
import { createMembershipFixture } from './fixtures/membership.js';
import { shareMessage } from '../src/share-result.js';

// Mount the actual App and click its real controls. Only authentication/network
// explanation generation are substituted; no external account or paid API is used.
const dom = new JSDOM('<!doctype html><div id="root"></div>', {url:'http://localhost/'});
let server, App, root, explanationCalls, resolveExplanation, rejectExplanation;
const browserErrors=[];
dom.window.addEventListener('error',event=>browserErrors.push(event.error));
const uid = 'stage-parity-local';
const key = `poke-training.v1.user.${uid}`;
const saved = () => JSON.parse(localStorage.getItem(key));
const button = text => {
  const found = [...document.querySelectorAll('button,summary')].find(el => el.textContent.trim().includes(text));
  assert.ok(found, `Control exists: ${text}`); return found;
};
const click = async el => { await act(async()=>{el.click();}); };
const choose = async index => click(document.querySelectorAll('input[name="answer"]')[index]);
const parityMembership = {get:async()=>({trialAttemptId:null,subscription:{plan:'beta',status:'active'}}),beginTrial:async()=>({trialAttemptId:null,subscription:{plan:'beta',status:'active'}})};
const mount = async (membershipClient=parityMembership) => {
  root=createRoot(document.getElementById('root'));
  await act(async()=>root.render(React.createElement(App,{user:{uid,displayName:'Local test'},auth:{currentUser:null},membershipClient})));
};
const unmount = async () => { if(root){await act(async()=>root.unmount());root=null;} };
const text = () => document.body.textContent;
before(async()=>{
  for(const [name,value] of Object.entries({window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,HTMLDetailsElement:dom.window.HTMLDetailsElement,ResizeObserver:class{observe(){} disconnect(){}},IS_REACT_ACT_ENVIRONMENT:true})) Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
  window.scrollTo=()=>{};
  window.confirm=()=>true;
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new window.Event('close'));};
  dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
  server=await createServer({server:{middlewareMode:true,ws:false,watch:null},appType:'custom',logLevel:'error',plugins:[{
    name:'test-explanation-transport',enforce:'pre',
    transform(_code,id){if(id.endsWith('/src/explanations.js')) return 'export const requestExplanation = question => globalThis.__parityExplanation(question);';},
  }]});
  ({App}=await server.ssrLoadModule('/src/App.jsx'));
});
afterEach(async()=>{await unmount();delete globalThis.__parityExplanation;assert.deepEqual(browserErrors.splice(0),[],'No uncaught UI errors');});
after(async()=>{await server?.close();dom.window.close();});

for(const {label,phase,domain,testId} of [
  {label:'Stage A baseline',phase:'a'},
  ...['verbal','quantitative','figural'].map(domain=>({label:`Stage B ${domain}`,phase:'b',domain})),
  {label:'Stage B fixed set',phase:'b',testId:'stage-b-fixed-1'},
]) test(`${label}: hints, explanations, timers, navigation, save/resume, rewards and results work through the real App`,async()=>{
  localStorage.clear(); explanationCalls=[];
  globalThis.__parityExplanation=question=>{explanationCalls.push(question);return new Promise((resolve,reject)=>{resolveExplanation=resolve;rejectExplanation=reject;});};
  const attempt=createAttempt(5,12345,'srd',testId??'practice',{phase,domain});
  // Two real generated snapshots keep the full completion path fast.
  attempt.rounds=attempt.rounds.slice(0,2);
  attempt.questionMs=7300;attempt.totalMs=18000;
  localStorage.setItem(key,JSON.stringify({trainingPhase:phase,stageBDomain:domain??'all',sound:false,active:attempt,history:[],collection:{bat:2},collectionStats:{}}));
  await mount(); await click(button('ממשיכים את'));
  assert.equal(document.querySelectorAll('input[name="answer"]').length,4);
  assert.ok(button('בדיקת תשובה').disabled);
  const question=attempt.rounds[0].question;
  await click(document.querySelector('.hint-button'));
  assert.equal(document.querySelectorAll('.answer.hinted').length,2);
  assert.ok(document.querySelectorAll('.answer')[question.correct].classList.contains('hinted'));
  assert.equal(saved().active.hintCount,1);
  assert.equal(saved().active.answers.length,0);
  await click(document.querySelector('.hint-button'));
  assert.equal(saved().active.hintCount,1,'Repeated clicks while a hint is showing do not count twice');
  const hintDistractors=saved().active.hintDistractors;
  await click(button('שמירה והפסקה'));await unmount();await mount();await click(button('ממשיכים את'));
  await click(document.querySelector('.hint-button'));
  assert.deepEqual(saved().active.hintDistractors,hintDistractors,'Reload preserves the selected hint distractor');
  assert.equal(saved().active.hintCount,2);
  assert.ok(document.querySelectorAll('.answer')[question.correct].classList.contains('hinted'));
  assert.ok(!text().includes('בקשת הסבר נוסף'),'AI explanation unlocks after submission');
  await click(button('הסתרת זמנים'));
  assert.ok(!text().includes('זמן לשאלה'));
  await click(button('הצגת זמנים'));
  assert.ok(text().includes('זמן לשאלה'));
  await choose(question.correct); await click(button('בדיקת תשובה'));
  assert.equal(saved().active.answers[0].correct,true);
  assert.ok(document.querySelector('fieldset.answers').disabled);
  assert.ok(document.querySelector('.hint-button').disabled);
  assert.ok(saved().active.answers[0].recruit);
  const correctCollection=saved().collection;
  assert.equal(Object.values(correctCollection).reduce((s,n)=>s+n,0),3);
  await click(button('הצגת דרך הפתרון'));
  assert.ok(text().includes(question.explanation));
  await click(button('בקשת הסבר נוסף'));
  assert.ok(button('מכינים הסבר').disabled);
  assert.ok(document.querySelector('.explanation-spinner'));
  assert.equal(document.querySelector('[aria-busy="true"]')!==null,true);
  await click(button('מכינים הסבר'));
  assert.equal(explanationCalls.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(explanationCalls[0])),question);
  await act(async()=>resolveExplanation('הסבר בדיקה עם דרך פתרון'));
  assert.ok(text().includes('הסבר בדיקה עם דרך פתרון'));
  assert.ok(!document.querySelector('.explanation-spinner'));
  await click(button('לשאלה הבאה'));
  const draft=(attempt.rounds[1].question.correct+1)%4;
  await choose(draft);
  const draftMs=saved().active.questionMs;
  await click(button('לשאלה הקודמת'));
  assert.ok(document.querySelector('fieldset.answers').disabled);
  assert.deepEqual(saved().collection,correctCollection);
  await click(button('לשאלה הבאה'));
  assert.ok(document.querySelectorAll('input[name="answer"]')[draft].checked);
  assert.equal(saved().active.questionMs,draftMs,'Back/forward retains draft elapsed time');
  const questionSnapshot=saved().active.rounds;
  await click(button('שמירה והפסקה')); await unmount(); await mount();
  await click(button('ממשיכים את'));
  assert.deepEqual(saved().active.rounds,questionSnapshot);
  assert.equal(saved().active.hintCount,2);
  assert.ok(document.querySelectorAll('input[name="answer"]')[draft].checked);
  await click(button('בדיקת תשובה'));
  assert.equal(saved().active.answers[1].correct,false);
  assert.ok(saved().active.answers[1].lostCreature);
  const wrongCollection=saved().collection;
  assert.equal(Object.values(wrongCollection).reduce((s,n)=>s+n,0),2);
  await click(button('בקשת הסבר נוסף'));
  await act(async()=>rejectExplanation(new Error('Temporary outage')));
  assert.ok(document.querySelector('[role="alert"]'));
  await click(button('ניסיון נוסף לקבלת הסבר'));
  await act(async()=>resolveExplanation('הסבר לאחר ניסיון נוסף'));
  assert.ok(text().includes('הסבר לאחר ניסיון נוסף'));
  await click(button('לשאלה הקודמת')); await click(button('לשאלה הבאה'));
  assert.deepEqual(saved().collection,wrongCollection,'Review does not repeat a reward or loss');
  await click(button('לתוצאות האימון'));
  const completed=saved().history[0];
  assert.equal(saved().active,null);assert.equal(completed.answers.length,2);
  assert.equal(completed.battle.enemies.length,1);
  assert.ok(text().includes('האימון הושלם'));
  assert.ok(text().includes('זירת היסודות'));
  assert.equal(document.querySelectorAll('.ai-explanation').length,2,'Every review question can request an explanation');
  assert.match(shareMessage(completed),/1 מתוך 2/);
  if(phase==='b') assert.match(shareMessage(completed),/שלב ב׳/);
  if(domain==='figural') assert.equal(document.querySelectorAll('.reasoning-diagram').length,2,'Review retains both diagrams');
  await click(button('חזרה למחנה'));
  assert.equal(document.querySelectorAll('.history-list button').length,1);
  if(testId) assert.ok(document.querySelector('.test-card.is-completed'));
});

for(const phase of ['a','b']) test(`Stage ${phase.toUpperCase()}: continuing while an explanation loads cannot show a stale answer on the next question`,async()=>{
  localStorage.clear();const resolvers=[];
  globalThis.__parityExplanation=()=>new Promise(resolve=>resolvers.push(resolve));
  const attempt=createAttempt(5,54321,'srd','practice',{phase});
  localStorage.setItem(key,JSON.stringify({sound:false,active:attempt,history:[]}));
  await mount();await click(button('ממשיכים את'));
  await choose(attempt.rounds[0].question.correct);await click(button('בדיקת תשובה'));
  await click(button('בקשת הסבר נוסף'));
  assert.ok(document.querySelector('.explanation-spinner'));
  await click(button('לשאלה הבאה'));
  await act(async()=>resolvers[0]('STALE PREVIOUS EXPLANATION'));
  assert.ok(!text().includes('STALE PREVIOUS EXPLANATION'));
  await choose(attempt.rounds[1].question.correct);await click(button('בדיקת תשובה'));
  await click(button('בקשת הסבר נוסף'));
  await act(async()=>resolvers[1]('CURRENT EXPLANATION'));
  assert.ok(text().includes('CURRENT EXPLANATION'));
  assert.ok(!text().includes('STALE PREVIOUS EXPLANATION'));
});

test('phase and area selectors start the requested practice and preserve a paused Stage B test when returning to Stage A',async()=>{
  localStorage.clear();await mount();
  const select=async(element,value)=>act(async()=>{element.value=value;element.dispatchEvent(new window.Event('change',{bubbles:true}));});
  await select(document.querySelector('.phase-picker select'),'b');
  await select(document.querySelectorAll('.phase-picker select')[1],'quantitative');
  assert.equal(saved().trainingPhase,'b');assert.equal(saved().stageBDomain,'quantitative');
  await click(button('לאימון'));
  assert.ok(saved().active.rounds.every(round=>round.question.category==='quantitative'));
  const snapshot=saved().active.rounds;
  await click(button('שמירה והפסקה'));
  await select(document.querySelector('.phase-picker select'),'a');
  await unmount();await mount();
  assert.equal(document.querySelector('.phase-picker select').value,'a');
  await click(button('ממשיכים את'));
  assert.equal(saved().active.phase,'b');assert.deepEqual(saved().active.rounds,snapshot);
});

test('one free test across phases: gate, cancel, explicit beta checkout and return to the selected fixed set',async()=>{
  localStorage.clear();const membership=createMembershipFixture();
  await mount(membership.client);
  await click(button('לאימון'));
  assert.equal(saved().active.rounds.length,20);
  const original=saved().active;
  assert.equal(membership.value.trialAttemptId,String(original.id));
  await click(button('שמירה והפסקה'));
  const phase=document.querySelector('.phase-picker select');
  await act(async()=>{phase.value='b';phase.dispatchEvent(new window.Event('change',{bubbles:true}));});
  await click([...document.querySelectorAll('.test-card')][0]);
  assert.ok(document.querySelector('dialog[open]'));
  assert.ok(text().includes('ממשיכים להתאמן עם מנוי'));
  assert.deepEqual(saved().active,original);
  await click(button('להתחלת ההרשמה למנוי'));
  assert.equal(membership.activations,0);
  await click(button('בחירת מנוי הבטא'));
  assert.ok(text().includes('בחינם בתקופת הבטא'));assert.ok(!text().includes('Free while in Beta'));assert.ok(text().includes('₪0'));
  assert.equal(document.querySelectorAll('input[autocomplete="cc-number"]').length,0);
  await click(document.querySelector('.modal-close'));
  assert.equal(membership.activations,0,'Closing checkout must not activate a subscription');
  await click(button('ממשיכים את'));
  assert.deepEqual(saved().active,original,'Trial remains resumable without subscribing');
  await click(button('שמירה והפסקה'));
  await click([...document.querySelectorAll('.test-card')][0]);
  await click(button('להתחלת ההרשמה למנוי'));await click(button('בחירת מנוי הבטא'));
  await click(button('הפעלת המנוי בחינם'));
  assert.equal(membership.activations,1);assert.ok(text().includes('המנוי שלכם פעיל'));
  await click(button('ממשיכים למבחן'));
  assert.equal(saved().active.testId,'stage-b-fixed-1');
  await click(button('שמירה והפסקה'));await unmount();await mount(membership.client);
  assert.ok(text().includes('מנוי בטא פעיל'));
  await click(button('לאימון'));
  assert.equal(saved().active.phase,'b');
});

test('existing histories use up the trial; activation failure offers retry and does not unlock tests',async()=>{
  localStorage.clear();const membership=createMembershipFixture();
  const old=createAttempt(5,111);old.finishedAt=222;old.answers=old.rounds.map(round=>({choice:round.question.correct,correct:true,ms:100}));
  localStorage.setItem(key,JSON.stringify({sound:false,history:[old]}));
  await mount(membership.client);
  assert.equal(membership.value.trialAttemptId,'111');
  await click(button('לאימון'));assert.equal(saved()?.active,undefined);
  await click(button('להתחלת ההרשמה למנוי'));await click(button('בחירת מנוי הבטא'));
  const activate=membership.client.activate;
  membership.client.activate=async()=>{throw new Error('Offline');};
  await click(button('הפעלת המנוי בחינם'));
  assert.ok(document.querySelector('dialog [role="alert"]'));assert.equal(membership.value.subscription,null);
  membership.client.activate=activate;await click(button('הפעלת המנוי בחינם'));
  assert.equal(membership.value.subscription.status,'active');
  await click(button('ממשיכים למבחן'));assert.ok(saved().active);
  assert.equal(saved().history.length,1);
});

test('lost trial acknowledgement retries the saved snapshot instead of consuming another test',async()=>{
  localStorage.clear();const membership=createMembershipFixture();const begin=membership.client.beginTrial;let fail=true;
  membership.client.beginTrial=async id=>{const value=await begin(id);if(fail){fail=false;throw new Error('Lost response');}return value;};
  await mount(membership.client);await click(button('לאימון'));
  const pending=saved().pendingAttempt;
  assert.ok(pending);assert.equal(saved()?.active,undefined);
  assert.ok(text().includes('המבחן נשמר'));
  await click(button('ניסיון נוסף לפתיחת המבחן'));
  assert.deepEqual(saved().active,pending);assert.equal(saved().pendingAttempt,null);
  assert.equal(membership.value.trialAttemptId,String(pending.id));
});

test('beta activation shows waiting feedback, prevents duplicate clicks and keeps access locked until success',async()=>{
  localStorage.clear();const membership=createMembershipFixture({trialAttemptId:'used',trialStartedAt:1,subscription:null});
  let finish;const activate=membership.client.activate;
  membership.client.activate=()=>new Promise(resolve=>{finish=async()=>resolve(await activate());});
  await mount(membership.client);await click(button('לאימון'));
  await click(button('להתחלת ההרשמה למנוי'));await click(button('בחירת מנוי הבטא'));
  await click(button('הפעלת המנוי בחינם'));
  assert.ok(button('מפעילים את המנוי').disabled);assert.ok(text().includes('שומרים את המנוי'));
  await click(button('מפעילים את המנוי'));
  assert.equal(membership.activations,0);assert.equal(saved()?.active,undefined);
  await act(async()=>finish());
  assert.equal(membership.activations,1);assert.ok(text().includes('המנוי שלכם פעיל'));
});

test('unavailable membership check disables new tests and supports a safe retry',async()=>{
  localStorage.clear();const membership=createMembershipFixture();const get=membership.client.get;
  membership.client.get=async()=>{throw new Error('Offline');};
  await mount(membership.client);
  assert.ok(button('לאימון').disabled);assert.ok([...document.querySelectorAll('.test-card')].every(button=>button.disabled));
  membership.client.get=get;await click(button('בדיקה מחדש'));
  assert.ok(!button('לאימון').disabled);await click(button('לאימון'));assert.ok(saved().active);
});

for(const [label,initial,expected] of [
  ['trial available',{trialAttemptId:null,subscription:null},'מבחן ניסיון זמין'],
  ['trial used',{trialAttemptId:'used',subscription:null},'מבחן הניסיון נוצל'],
  ['beta subscriber',{trialAttemptId:'used',subscription:{plan:'beta',status:'active'}},'מנוי בטא פעיל'],
]) test(`account dialog shows the signed-in identity and ${label} status`,async()=>{
  localStorage.clear();const membership=createMembershipFixture(initial);await mount(membership.client);
  await click(document.querySelector('.topbar-menu > summary'));
  await click(button('חשבון ועדכונים'));
  const dialog=document.querySelector('dialog[open]');assert.ok(dialog);
  assert.ok(dialog.textContent.includes('Local test'));
  assert.ok(dialog.querySelector('.account-profile-avatar'));
  assert.ok(dialog.textContent.includes(expected));
  assert.ok(dialog.textContent.includes('עדכוני האפליקציה'));
  assert.equal(document.querySelector('.topbar-menu').open,false);
  await click(document.querySelector('.modal-close'));
  assert.equal(document.querySelector('dialog'),null);
  assert.equal(document.activeElement,document.querySelector('.topbar-menu > summary'));
});

test('header avatar opens account details and the icon-only close restores focus to the avatar',async()=>{
  localStorage.clear();await mount();
  const avatar=document.querySelector('.account-avatar-button');
  assert.equal(avatar.getAttribute('aria-haspopup'),'dialog');
  avatar.focus();await click(avatar);
  const dialog=document.querySelector('dialog[open]');assert.ok(dialog);
  assert.equal(dialog.dir,'rtl');assert.equal(dialog.lang,'he');
  assert.ok(dialog.textContent.includes('חשבון ועדכונים'));
  const close=dialog.querySelector('.modal-close');
  assert.equal(close.textContent.trim(),'');
  assert.equal(close.getAttribute('aria-label'),'סגירת החלון');
  assert.ok(close.querySelector('svg[aria-hidden="true"]'));
  await click(close);assert.equal(document.querySelector('dialog'),null);
  assert.equal(document.activeElement,avatar);
});

test('admin dashboard is absent for ordinary users and available through protected account/menu entries for admins',async()=>{
  localStorage.clear();await mount();assert.ok(!text().includes('ניהול המערכת'));await unmount();
  const {App:AdminApp}=await server.ssrLoadModule('/src/App.jsx');
  const {demoUsage}=await import('./export-usage.mjs');const {aggregateUsage}=await import('./usage/aggregate.mjs');
  const source=demoUsage();let calls=0;
  const adminClient={access:async()=>true,report:async()=>{calls++;return {generatedAt:Date.now(),report:aggregateUsage(source),notes:[],memberships:[],explanationUsage:[],explanationCache:{saved:2,pending:0}};}};
  root=createRoot(document.getElementById('root'));
  await act(async()=>root.render(React.createElement(AdminApp,{user:{uid,displayName:'Owner'},auth:{currentUser:null},membershipClient:parityMembership,adminClient})));
  assert.ok(text().includes('ניהול המערכת'));
  await click(button('ניהול המערכת'));
  // Resolve the lazy admin screen before asserting its loaded report.
  await act(async()=>{await server.ssrLoadModule('/src/components/AdminDashboard.jsx');});
  for(let i=0;i<20&&!document.querySelector('.admin-table');i++)await act(async()=>{await new Promise(resolve=>setTimeout(resolve,10));});
  assert.equal(calls,1);assert.ok(text().includes('ניהול מחנה האימונים'));
  assert.ok(text().includes('learner@example.org'));
  assert.ok(text().includes('שאלות שנענו'));
  await click(button('משתמשים'));
  assert.ok(text().includes('שניות באימון'));
  await click([...document.querySelectorAll('.admin-tabs button')].find(button=>button.textContent==='שאלות'));
  assert.ok(text().includes('לפני מענה'));
});
