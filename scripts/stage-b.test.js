import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateStageBPractice } from '../src/stage-b-generator.js';
import { createAttempt, generatedOnlyGame } from '../src/model.js';
import { fixedTestsForPhase } from '../src/practice-catalog.js';
import { createExplanationRequester } from '../src/explanation-request.js';
import { seededRandom as seeded } from '../src/random.js';
const bank = JSON.parse(readFileSync(new URL('../public/practice/stage-b-bank.json',import.meta.url)));
function checkQuestion(q) {
  assert.equal(q.phase,'b'); assert.equal(q.choices.length,4); assert.equal(new Set(q.choices).size,4);
  assert.ok(q.correct>=0 && q.correct<4); assert.ok(q.explanation); assert.ok(q.instruction);
  if(q.category==='quantitative') {
    const {a,b,c}=q.parameters;
    const expected=[b,a*b*c,a*b-a+c,a*c,a*b-c,a+4*b][Number(q.templateId.at(-1))];
    assert.equal(Number(q.choices[q.correct]),expected);
  }
  if(q.category==='figural') {
    const answer=q.visualChoices[q.correct], frames=q.visual.frames, last=frames.at(-1), first=frames[0];
    assert.equal(frames.length,4);
    if(answer.kind==='arrow') assert.equal(answer.angle,(last.angle+(frames[1].angle-first.angle)+720)%360);
    if(answer.kind==='position') assert.equal(answer.position,(last.position+(frames[1].position-first.position)+16)%8);
    if(answer.kind==='growth') {assert.equal(answer.count,last.count+1);assert.notEqual(answer.rising,last.rising);}
    if(answer.kind==='transfer') assert.equal(answer.moved,last.moved+1);
    assert.ok(q.visual.description.includes('משמאל לימין'));
  }
}
test('Stage B bank has 300 original four-choice questions, independently checked arithmetic and visual rules',()=>{
  assert.equal(bank.questions.length,300);
  for(const domain of ['verbal','quantitative','figural']) assert.equal(bank.questions.filter(q=>q.category===domain).length,100);
  assert.equal(new Set(bank.questions.map(q=>q.id)).size,300);
  bank.questions.forEach(checkQuestion);
});
test('mixed practice balances areas; filters support 100 unique saved snapshots',()=>{
  for(const domain of ['all','verbal','quantitative','figural']) for(let seed=1;seed<=12;seed++) {
    const questions=generateStageBPractice(seeded(seed),100,{domain});
    questions.forEach(checkQuestion);
    assert.equal(new Set(questions.map(q=>JSON.stringify([q.prompt,q.visual?.frames]))).size,100);
    if(domain!=='all') assert.ok(questions.every(q=>q.category===domain));
    else for(const category of ['verbal','quantitative','figural']) assert.ok(questions.filter(q=>q.category===category).length>=33);
  }
});
test('phase switches preserve active and historical snapshots; old Stage A remains supported',()=>{
  const a=createAttempt(5,1), b=createAttempt(5,2,'srd','practice',{phase:'b',domain:'figural'});
  assert.equal(a.phase,'a'); assert.ok(a.rounds.every(r=>r.question.phase!=='b'));
  assert.ok(b.rounds.every(r=>r.question.category==='figural'));
  delete a.phase;
  const game=generatedOnlyGame(JSON.parse(JSON.stringify({trainingPhase:'a',active:b,history:[a],collection:{}})));
  assert.deepEqual(game.active,b); assert.equal(game.history.length,1);
  for(const fixed of fixedTestsForPhase('b')) {
    const one=createAttempt(1,123,'srd',fixed.id),two=createAttempt(10,456,'srd',fixed.id);
    assert.equal(one.phase,'b');assert.equal(one.rounds.length,30);
    assert.deepEqual(one.rounds.map(r=>r.question),two.rounds.map(r=>r.question));
    for(const category of ['verbal','quantitative','figural']) assert.equal(one.rounds.filter(r=>r.question.category===category).length,10);
  }
});
test('visual explanation request carries the complete sequence so different diagrams cannot share a cache key',async()=>{
  const requests=[];
  const request=createExplanationRequester({auth:{currentUser:{uid:'local-test',getIdToken:async()=> 'test-token'}},endpoint:'https://example.invalid',fetcher:async(_url,init)=>{requests.push(JSON.parse(init.body));return{ok:true,json:async()=>({answer:'הסבר'})};}});
  const questions=bank.questions.filter(q=>q.category==='figural');
  await request(questions[0]); await request(questions[1]);
  assert.ok(requests[0].question.prompt.includes(questions[0].visual.description));
  assert.match(requests[0].question.instruction,/שלב ב׳/);
  assert.notEqual(JSON.stringify(requests[0]),JSON.stringify(requests[1]));
});
