import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeQuestion, questionHash, generateExplanation } from '../worker/explanation-core.js';

const question = { prompt: '2 + 2 = ?', choices: ['3', '4'], correct: 1 };
test('cache ignores ephemeral IDs but includes passage, choices, answer and solution', async () => {
  assert.equal(await questionHash(question), await questionHash({ ...question, id: 'another-round' }));
  assert.equal(await questionHash(question), await questionHash({ ...question, prompt: ' 2 + 2 = ? ' }));
  for (const change of [{ passageText: 'story' }, { correct: 0 }, { choices: ['4', '3'] }, { explanation: 'add two' }, { instruction: 'choose' }]) {
    assert.notEqual(await questionHash(question), await questionHash({ ...question, ...change }));
  }
});
test('rejects invalid and oversized inputs', () => {
  for (const change of [{ correct: -1 }, { correct: 2 }, { choices: [] }, { prompt: '' }, { passageText: 'a'.repeat(20001) }]) {
    assert.throws(() => normalizeQuestion({ ...question, ...change }));
  }
});
test('generation sends server key, bounds output, and excludes thought parts', async () => {
  const answer = await generateExplanation(question, { apiKey: 'secret', model: 'test', fetcher: async (url, options) => {
    assert.equal(options.headers['x-goog-api-key'], 'secret');
    assert.equal(JSON.parse(options.body).generationConfig.maxOutputTokens, 2048);
    assert.match(url, /test:generateContent$/);
    return { ok: true, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ thought: true, text: 'private' }, { text: 'הסבר' }] } }] }) };
  } });
  assert.equal(answer, 'הסבר');
});
test('blocked, truncated and failed generation cannot be cached as an answer', async () => {
  for (const result of [{}, { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'partial' }] } }] }]) {
    await assert.rejects(generateExplanation(question, { apiKey: 'x', model: 'test', fetcher: async () => ({ ok: true, json: async () => result }) }));
  }
  await assert.rejects(generateExplanation(question, { apiKey: 'x', model: 'test', fetcher: async () => ({ ok: false }) }));
});
