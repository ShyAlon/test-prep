import { companionFor, creatureCard, validMode } from './creatures.js';
import { recruitCreature, strongestRecruit } from './combat-rules.js';

// Each owned copy has an equal chance; other worlds' backpacks stay separate.
export function removeRandomCompanion(collection = {}, collectionStats = {}, mode, random = Math.random) {
  const candidates = Object.entries(collection).filter(([id, count]) =>
    Number.isSafeInteger(count) && count > 0 && creatureCard(id).mode === validMode(mode));
  const total = candidates.reduce((sum, [, count]) => sum + count, 0);
  if (!total) return { collection, collectionStats, lostCreature: null };
  let ticket = Math.min(total - 1, Math.max(0, Math.floor(random() * total)));
  for (const [id, count] of candidates) {
    if (ticket >= count) { ticket -= count; continue; }
    const counts = { ...collection }, stats = { ...collectionStats };
    if (count > 1) counts[id] = count - 1;
    else { delete counts[id]; delete stats[id]; }
    return { collection: counts, collectionStats: stats,
      lostCreature: { id, name: creatureCard(id, count).name, remaining: count - 1 } };
  }
}

export function submitPracticeAnswer(game, random = Math.random) {
  const attempt = game.active;
  if (!attempt || attempt.choice == null || attempt.answers[attempt.index] || attempt.index !== attempt.answers.length) return null;
  const round = attempt.rounds[attempt.index];
  const question = round.question;
  const correct = attempt.choice === question.correct;
  const encountered = companionFor(round, game.creatureMode, attempt.id);
  const recorded = { choice: attempt.choice, correct, ms: attempt.questionMs, creature: encountered };
  let collection = game.collection ?? {}, collectionStats = game.collectionStats ?? {};
  if (correct) {
    recorded.catchCount = (collection[encountered] ?? 0) + 1;
    recorded.recruit = recruitCreature(creatureCard(encountered, recorded.catchCount), recorded.ms, question, recorded.catchCount);
    collection = { ...collection, [encountered]: recorded.catchCount };
    collectionStats = { ...collectionStats, [encountered]: strongestRecruit(collectionStats[encountered], recorded.recruit) };
  } else {
    const loss = removeRandomCompanion(collection, collectionStats, game.creatureMode, random);
    collection = loss.collection;
    collectionStats = loss.collectionStats;
    if (loss.lostCreature) recorded.lostCreature = loss.lostCreature;
  }
  return { active: { ...attempt, answers: [...attempt.answers, recorded], pendingQuestion: null }, collection, collectionStats };
}
