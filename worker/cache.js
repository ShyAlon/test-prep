export class ExplanationError extends Error {
  constructor(code, status, message) { super(message); this.code = code; this.status = status; }
}

export async function explainWithCache({ db, hash, uid, model, monthlyLimit, generate, now = Date.now() }) {
  const cached = await db.prepare('SELECT answer FROM explanations WHERE hash = ?').bind(hash).first();
  if (cached?.answer) return { answer: cached.answer, hash, cached: true };
  const date = new Date(now).toISOString();
  const month = `month:${date.slice(0, 7)}`;
  const day = `user:${uid}:${date.slice(0, 10)}`;
  const lease = crypto.randomUUID();
  // D1 batches are atomic. Claim and quota updates commit together, or roll back.
  await db.batch([
    db.prepare(`INSERT INTO explanations (hash, lease, lease_until)
      SELECT ?, ?, ? WHERE
        COALESCE((SELECT count FROM explanation_usage WHERE bucket = ?), 0) < ? AND
        COALESCE((SELECT count FROM explanation_usage WHERE bucket = ?), 0) < 30
      ON CONFLICT(hash) DO UPDATE SET lease = excluded.lease, lease_until = excluded.lease_until
      WHERE explanations.answer IS NULL AND explanations.lease_until <= ?`)
      .bind(hash, lease, now + 120000, month, monthlyLimit, day, now),
    ...[month, day].map(bucket => db.prepare(`INSERT INTO explanation_usage (bucket, count)
      SELECT ?, 1 WHERE EXISTS (SELECT 1 FROM explanations WHERE hash = ? AND lease = ?)
      ON CONFLICT(bucket) DO UPDATE SET count = count + 1`).bind(bucket, hash, lease)),
  ]);
  const entry = await db.prepare('SELECT answer, lease, lease_until FROM explanations WHERE hash = ?').bind(hash).first();
  if (entry?.answer) return { answer: entry.answer, hash, cached: true };
  if (entry?.lease !== lease) {
    if (entry?.lease_until > now) throw new ExplanationError('pending', 409, 'Explanation is being prepared.');
    throw new ExplanationError('resource-exhausted', 429, 'Explanation limit reached.');
  }
  try {
    const answer = await generate();
    const saved = await db.prepare(`UPDATE explanations SET answer = ?, model = ?, created_at = ?, lease = NULL, lease_until = 0
      WHERE hash = ? AND lease = ?`).bind(answer, model, Date.now(), hash, lease).run();
    if (saved.meta.changes !== 1) throw new Error('Lease lost');
    return { answer, hash, cached: false };
  } catch {
    await db.prepare('DELETE FROM explanations WHERE hash = ? AND lease = ? AND answer IS NULL').bind(hash, lease).run();
    throw new ExplanationError('unavailable', 503, 'Could not prepare an explanation.');
  }
}
