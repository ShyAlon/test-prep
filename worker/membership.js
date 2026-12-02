export const BETA_OFFER = 'beta-v1';
export class MembershipError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}
export async function getMembership(db, uid) {
  const row = await db.prepare('SELECT * FROM memberships WHERE uid = ?').bind(uid).first();
  return {
    trialAttemptId: row?.trial_attempt_id ?? null,
    trialStartedAt: row?.trial_started_at ?? null,
    subscription: row?.beta_activated_at != null ? {
      plan: 'beta', status: 'active', paymentMode: 'free_beta', amount: 0,
      activatedAt: row.beta_activated_at, offerVersion: row.offer_version,
    } : null,
  };
}
export async function changeMembership(db, uid, input, now = Date.now()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new MembershipError('invalid-argument',400);
  if (input.action === 'begin-trial') {
    if (Object.keys(input).some(key=>!['action','attemptId'].includes(key)) || typeof input.attemptId !== 'string' || !/^[\w-]{1,100}$/.test(input.attemptId)) throw new MembershipError('invalid-argument',400);
    await db.prepare(`INSERT INTO memberships (uid, trial_attempt_id, trial_started_at) VALUES (?, ?, ?)
      ON CONFLICT(uid) DO UPDATE SET trial_attempt_id = COALESCE(memberships.trial_attempt_id, excluded.trial_attempt_id),
      trial_started_at = COALESCE(memberships.trial_started_at, excluded.trial_started_at)`)
      .bind(uid,input.attemptId,now).run();
    const membership = await getMembership(db,uid);
    if (!membership.subscription && membership.trialAttemptId !== input.attemptId) throw new MembershipError('subscription-required',403);
    return membership;
  }
  if (input.action === 'activate-beta') {
    if (Object.keys(input).some(key=>!['action','offerVersion'].includes(key)) || input.offerVersion !== BETA_OFFER) throw new MembershipError('invalid-argument',400);
    await db.prepare(`INSERT INTO memberships (uid, beta_activated_at, offer_version) VALUES (?, ?, ?)
      ON CONFLICT(uid) DO UPDATE SET beta_activated_at = COALESCE(memberships.beta_activated_at, excluded.beta_activated_at),
      offer_version = COALESCE(memberships.offer_version, excluded.offer_version)`)
      .bind(uid,now,BETA_OFFER).run();
    return getMembership(db,uid);
  }
  throw new MembershipError('invalid-argument',400);
}
