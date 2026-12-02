export function createExplanationRequester({ auth, endpoint, fetcher = fetch, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  const pending = new Map();
  return async question => {
    if (!endpoint) throw Object.assign(new Error('Explanations unavailable'), { code: 'unavailable' });
    const user = auth.currentUser;
    if (!user) throw Object.assign(new Error('Sign in first'), { code: 'unauthenticated' });
    const { instruction, prompt, passageText, choices, correct, explanation } = question;
    const body = JSON.stringify({ question: { instruction: question.phase === 'b' ? `שלב ב׳, כיתה ב׳. ${instruction ?? ''}` : instruction ?? '', prompt: question.visual ? `${prompt}\n${question.visual.description}` : prompt,
      passageText: passageText ?? '', choices, correct, explanation: explanation ?? '' } });
    const key = `${user.uid}:${body}`;
    if (pending.has(key)) return pending.get(key);
    const task = (async () => {
      const token = await user.getIdToken();
      const signal = AbortSignal.timeout(85000);
      while (true) {
        if (auth.currentUser?.uid !== user.uid) throw new Error('Account changed');
        signal.throwIfAborted();
        const response = await fetcher(`${endpoint.replace(/\/$/, '')}/explanations`, {
          method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body, signal,
        });
        const result = await response.json();
        if (auth.currentUser?.uid !== user.uid) throw new Error('Account changed');
        if (response.status === 409 && result.code === 'pending') {
          await wait(2000);
          continue;
        }
        if (!response.ok) throw Object.assign(new Error('Explanation unavailable'), { code: result.code ?? 'unavailable' });
        if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('Empty explanation');
        return result.answer;
      }
    })();
    pending.set(key, task);
    try { return await task; } finally { pending.delete(key); }
  };
}
