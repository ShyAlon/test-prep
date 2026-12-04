// One-time operator setup. No private key is written to disk or printed.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { firebaseCliAuth } from './usage/firebase-source.mjs';
if(!process.argv.includes('--apply'))throw new Error('Review this script, then run with --apply to provision the read-only dashboard data source.');
const projectId='gifted-test-prep-2026',accountId='gifted-admin-reader';
const getToken=firebaseCliAuth();
async function google(url,body,method='POST') {
  const r=await fetch(url,{method,headers:{Authorization:`Bearer ${await getToken()}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(!r.ok)throw Object.assign(new Error(`Google setup failed (${r.status})`),{status:r.status});
  return r.status===204?{}:r.json();
}
let account;
try {account=await google(`https://iam.googleapis.com/v1/projects/${projectId}/serviceAccounts`,{accountId,serviceAccount:{displayName:'Gifted admin dashboard reader',description:'Read-only Firebase Auth metadata and Firestore usage for the protected admin dashboard.'}});}
catch(error){if(error.status!==409)throw error;account=await google(`https://iam.googleapis.com/v1/projects/${projectId}/serviceAccounts/${accountId}@${projectId}.iam.gserviceaccount.com`,null,'GET');}
const resource=`https://cloudresourcemanager.googleapis.com/v1/projects/${projectId}`;
const policy=await google(resource+':getIamPolicy',{});
const roles=['roles/datastore.viewer','roles/firebaseauth.viewer'];
policy.bindings??=[];
for(const role of roles) {
  let binding=policy.bindings.find(b=>b.role===role&&!b.condition);
  if(!binding){binding={role,members:[]};policy.bindings.push(binding);}
  const member=`serviceAccount:${account.email}`;if(!binding.members.includes(member))binding.members.push(member);
}
await google(resource+':setIamPolicy',{policy});
const key=await google(`https://iam.googleapis.com/v1/projects/-/serviceAccounts/${account.email}/keys`,{privateKeyType:'TYPE_GOOGLE_CREDENTIALS_FILE',keyAlgorithm:'KEY_ALG_RSA_2048'});
let configured=false;
try {
  const secret=Buffer.from(key.privateKeyData,'base64').toString('utf8');
  const parsed=JSON.parse(secret);if(parsed.client_email!==account.email||parsed.project_id!==projectId)throw new Error('Invalid generated reader identity');
  execFileSync(fileURLToPath(new URL('../worker/node_modules/.bin/wrangler',import.meta.url)),['secret','put','ADMIN_GOOGLE_SERVICE_ACCOUNT'],{cwd:fileURLToPath(new URL('../worker/',import.meta.url)),input:secret,stdio:['pipe','pipe','pipe']});
  configured=true;
} finally {
  if(!configured)await google(`https://iam.googleapis.com/v1/${key.name}`,null,'DELETE');
}
console.log(JSON.stringify({serviceAccount:account.email,roles,secretConfigured:true}));
