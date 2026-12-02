import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { creatureModes, creaturesForMode, creatureCard, migrateCreatureGame } from '../src/creatures.js';
import { createAttempt } from '../src/model.js';

test('Tolkien world contains the 24 named characters separately from Fantasy Cuties', () => {
  const roster = creaturesForMode('tolkien');
  assert.equal(roster.length, 24);
  assert.equal(creatureModes.tolkien.name, 'שר הטבעות');
  assert.equal(creatureModes.realms.name, 'Fantasy Cuties');
  assert.equal(creaturesForMode('realms').length, 8);
  for (const [id, name] of [['aragorn', 'ארגורן'], ['gimli', 'גימלי'], ['gandalf', 'גנדלף'], ['frodo', 'פרודו']]) {
    assert.equal(creatureCard(`tolkien-${id}`).name, name);
  }
  const counts = Object.fromEntries(['standard', 'epic', 'legendary', 'mythical'].map(r => [r, roster.filter(c => c.rarity === r).length]));
  assert.deepEqual(counts, { standard: 12, epic: 6, legendary: 4, mythical: 2 });
});

test('every Tolkien character has a distinct sharp transparent illustration and a recorded prompt', () => {
  const prompts = JSON.parse(readFileSync(new URL('../public/licenses/tolkien-art-prompts.json', import.meta.url)));
  const hashes = new Set();
  for (const creature of creaturesForMode('tolkien')) {
    const card = creatureCard(creature.id);
    const bytes = readFileSync(new URL(`../public/${card.image}`, import.meta.url));
    assert.ok(bytes.readUInt32BE(16) >= 1024 && bytes.readUInt32BE(20) >= 1024, creature.english);
    assert.ok([4, 6].includes(bytes[25]), 'native alpha is preserved');
    assert.equal(card.pixelated, false);
    hashes.add(createHash('sha256').update(bytes).digest('hex'));
    assert.ok(prompts.prompts[creature.id.replace('tolkien-', '')]);
  }
  assert.equal(hashes.size, 24);
});

test('Fantasy Cuties progress remains intact and Tolkien encounters use their own roster', () => {
  const old = { creatureMode: 'realms', history: [], collection: { 'realms-lantern-scout': 2, bat: 1 } };
  const restored = migrateCreatureGame(JSON.parse(JSON.stringify(old)));
  assert.equal(restored.creatureMode, 'realms');
  assert.deepEqual(restored.collection, old.collection);
  const attempt = createAttempt(100, 123456, 'tolkien');
  assert.ok(attempt.rounds.every(r => creatureCard(r.creature).mode === 'tolkien'));
});
