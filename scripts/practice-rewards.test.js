import test from 'node:test';
import assert from 'node:assert/strict';
import { removeRandomCompanion, submitPracticeAnswer } from '../src/practice-rewards.js';
import { createAttempt } from '../src/model.js';

test('random loss weights owned copies equally and leaves other worlds untouched', () => {
  const collection = { bat: 2, troll: 1, 'animal-lion': 5 };
  const stats = { bat: { attack: 30 }, troll: { attack: 20 } };
  for (const [random, lost] of [[0, 'bat'], [0.5, 'bat'], [0.9999, 'troll']]) {
    const result = removeRandomCompanion(collection, stats, 'srd', () => random);
    assert.equal(result.lostCreature.id, lost);
    assert.equal(result.collection['animal-lion'], 5);
    assert.equal(result.collection[lost] ?? 0, collection[lost] - 1);
    if (lost === 'bat') assert.deepEqual(result.collectionStats.bat, stats.bat);
    else assert.equal(result.collectionStats.troll, undefined);
  }
  assert.deepEqual(collection, { bat: 2, troll: 1, 'animal-lion': 5 });
  assert.ok(stats.troll);
});
test('empty current backpack loses nothing, even with companions in another world', () => {
  const collection = { bat: 0, 'animal-lion': 2 };
  const result = removeRandomCompanion(collection, {}, 'srd', () => assert.fail('random should not run'));
  assert.equal(result.lostCreature, null);
  assert.deepEqual(result.collection, collection);
});
test('wrong answer and loss save together, and review/reload cannot charge twice', () => {
  const active = createAttempt(5, 123, 'srd');
  active.choice = (active.rounds[0].question.correct + 1) % 4;
  const game = { active, creatureMode: 'srd', collection: { bat: 1 }, collectionStats: { bat: { attack: 30 } } };
  const patch = submitPracticeAnswer(game, () => 0);
  assert.deepEqual(patch.collection, {});
  assert.deepEqual(patch.collectionStats, {});
  assert.equal(patch.active.answers[0].lostCreature.id, 'bat');
  const saved = JSON.parse(JSON.stringify({ ...game, ...patch }));
  assert.equal(submitPracticeAnswer(saved, () => assert.fail('repeat charge')), null);
  assert.equal(saved.active.answers[0].lostCreature.remaining, 0);
});
test('correct answers still recruit, and unsubmitted drafts have no side effects', () => {
  const active = createAttempt(5, 123, 'srd');
  const game = { active, creatureMode: 'srd', collection: { bat: 2 } };
  assert.equal(submitPracticeAnswer(game), null);
  active.choice = active.rounds[0].question.correct;
  const patch = submitPracticeAnswer(game, () => assert.fail('correct answer must not remove anything'));
  const answer = patch.active.answers[0];
  assert.equal(answer.correct, true);
  assert.equal(answer.lostCreature, undefined);
  assert.equal(patch.collection[answer.creature], (game.collection[answer.creature] ?? 0) + 1);
  assert.ok(answer.recruit);
});
