import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { firebaseCliAuth } from './usage/firebase-source.mjs';
export async function setAdminClaim({projectId,email,enabled,getToken,fetcher=fetch,dryRun=true}) {
  if(!/^[a-z][a-z0-9-]+$/.test(projectId)||typeof email!=='string'||!email.includes('@'))throw new Error('Provide a project and an exact account email');
  async function post(method,body,fields) {
    const url=new URL(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:${method}`);if(fields)url.searchParams.set('fields',fields);
    const r=await fetcher(url,{method:'POST',headers:{Authorization:`Bearer ${await getToken()}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!r.ok)throw new Error(`Firebase admin operation failed (${r.status})`);return r.json();
  }
  const {users}=await post('lookup',{email:[email]},'users(localId,email,emailVerified,customAttributes)');
  if(users?.length!==1||users[0].email?.toLowerCase()!==email.toLowerCase()||users[0].emailVerified!==true)throw new Error('Expected exactly one verified account matching that email');
  const user=users[0],claims=JSON.parse(user.customAttributes||'{}');
  if(enabled)claims.admin=true;else delete claims.admin;
  if(!dryRun)await post('update',{localId:user.localId,customAttributes:JSON.stringify(claims)},'localId');
  return {uid:user.localId,email:user.email,admin:enabled,dryRun};
}
async function main() {
  const {values}=parseArgs({options:{email:{type:'string'},project:{type:'string',default:'gifted-test-prep-2026'},grant:{type:'boolean'},revoke:{type:'boolean'},apply:{type:'boolean'},account:{type:'string'}}});
  if(Boolean(values.grant)===Boolean(values.revoke))throw new Error('Choose --grant or --revoke');
  console.log(JSON.stringify(await setAdminClaim({projectId:values.project,email:values.email,enabled:!!values.grant,dryRun:!values.apply,getToken:firebaseCliAuth({account:values.account})})));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error.message);process.exitCode=1;});
