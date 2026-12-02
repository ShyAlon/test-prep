import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom, seedFor } from '../src/random.js';
import { questionCategory } from '../src/training-phases.js';
import { questionType, questionTypeIcon } from '../src/practice-summary.js';
import { allFixedTests } from '../src/practice-catalog.js';
import { aggregateUsage } from './usage/aggregate.mjs';

test('shared random helpers retain the historical sequence and string seed algorithm',()=>{
  const random=seededRandom(0);
  assert.deepEqual(Array.from({length:4},()=>random()*2**32),[1013904223,1196435762,3519870697,2868466484]);
  assert.equal(seedFor('hello'),1335831723);
});

test('quiz, review and telemetry classifications preserve both phases and legacy reading snapshots',()=>{
  const cases=[
    [{origin:'generated'},'math','חשבון','🧮','Math'],
    [{passage:'Legacy reading'},'reading','הבנת הנקרא','📖','Reading comprehension'],
    [{phase:'b',category:'verbal',origin:'generated'},'verbal','חשיבה מילולית','🧩','Verbal reasoning'],
    [{phase:'b',category:'quantitative',origin:'generated'},'quantitative','חשיבה כמותית','🧩','Quantitative reasoning'],
    [{phase:'b',category:'figural',origin:'generated'},'figural','חשיבה צורנית','🧩','Figural reasoning'],
    [{},'unknown','תרגול כללי','🧩','Unknown'],
  ];
  for(const [question,category,label,icon,reportLabel] of cases) {
    assert.equal(questionCategory(question),category);
    assert.equal(questionType(question),label);assert.equal(questionTypeIcon(question),icon);
    const report=aggregateUsage({batches:[{uid:'local',sessionId:'test',events:[{type:'answer_submit',at:1,attemptId:'a',questionId:'q',questionType:category,correct:true}]}]});
    assert.equal(report.questions[0].type,reportLabel);
    assert.equal(report.byType.find(row=>row.type===reportLabel).answered,1);
  }
});

test('reporting resolves fixed snapshots when old telemetry has unknown classification',()=>{
  for(const phase of ['a','b']) {
    const fixed=allFixedTests.find(test=>(test.phase??'a')===phase);
    const report=aggregateUsage({batches:[{uid:'local',sessionId:'test',events:[{type:'answer_submit',at:1,attemptId:'a',testId:fixed.id,questionId:fixed.questions[0].id,questionType:'unknown',correct:true}]}]});
    assert.notEqual(report.questions[0].type,'Unknown');
  }
});
