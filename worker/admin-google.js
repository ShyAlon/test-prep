import { importPKCS8, SignJWT } from 'jose';
let cached;
export function createGoogleTokenProvider(env,fetcher=fetch) {
  return async()=>{
    const raw=env.ADMIN_GOOGLE_SERVICE_ACCOUNT;
    if(!raw)throw new Error('Admin data source is not configured');
    if(cached?.raw===raw && cached.expires>Date.now()+60000)return cached.token;
    const account=JSON.parse(raw);
    if(account.project_id!==env.FIREBASE_PROJECT_ID || typeof account.client_email!=='string' || !account.private_key)throw new Error('Invalid admin data source');
    const key=await importPKCS8(account.private_key,'RS256');
    const assertion=await new SignJWT({scope:'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase'})
      .setProtectedHeader({alg:'RS256',typ:'JWT'}).setIssuer(account.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('1h').sign(key);
    const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('Admin data authentication failed');
    const data=await response.json();
    if(typeof data.access_token!=='string' || !Number.isFinite(data.expires_in))throw new Error('Invalid admin access token');
    cached={raw,token:data.access_token,expires:Date.now()+data.expires_in*1000};return cached.token;
  };
}
