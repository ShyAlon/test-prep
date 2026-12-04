import { readFirebaseUsage } from '../shared/firebase-usage.js';
import { aggregateUsage, NOTES } from '../scripts/usage/aggregate.mjs';
import { createGoogleTokenProvider } from './admin-google.js';

export function isAdmin(identity,env) {
  return identity?.admin===true && (env.ADMIN_UIDS??'').split(',').map(uid=>uid.trim()).filter(Boolean).includes(identity.uid);
}
export function reportWindow(url,now=Date.now()) {
  const parse=(key,fallback)=>{
    const value=url.searchParams.get(key);if(!value)return fallback;
    if(!/^\d{4}-\d{2}-\d{2}T/.test(value))throw new Error('Invalid report date');
    const result=Date.parse(value);if(!Number.isFinite(result))throw new Error('Invalid report date');return result;
  };
  const to=parse('to',now),from=parse('from',to-30*86400000);
  if(from>=to || to-from>85*86400000 || to>now+300000)throw new Error('Select a range of up to 85 days');
  return {from,to};
}
export async function buildAdminReport(env,url,{readUsage=readFirebaseUsage,fetcher=fetch,now=Date.now()}={}) {
  const window=reportWindow(url,now);
  const source=await readUsage({projectId:env.FIREBASE_PROJECT_ID,getToken:createGoogleTokenProvider(env,fetcher),fetcher,maxBatches:4000,maxUsers:4000});
  const report=aggregateUsage({...source,...window});
  // Return only operational fields, never cached explanation answers or tokens.
  const rows=await env.DB.prepare('SELECT uid, trial_attempt_id, trial_started_at, beta_activated_at, offer_version FROM memberships').all();
  const explanationUsage=await env.DB.prepare('SELECT bucket, count FROM explanation_usage').all();
  const explanationCache=await env.DB.prepare('SELECT COUNT(*) AS saved, SUM(CASE WHEN answer IS NULL THEN 1 ELSE 0 END) AS pending FROM explanations').first();
  return {generatedAt:now,window,report,notes:NOTES,memberships:rows.results,explanationUsage:explanationUsage.results,explanationCache};
}
