import { createRequire } from 'node:module';
import { realpathSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, delimiter } from 'node:path';

export function firebaseCliAuth({ account, cwd=process.cwd() }={}) {
  const binary=process.env.FIREBASE_CLI_PATH || (process.env.PATH??'').split(delimiter).map(p=>join(p,process.platform==='win32'?'firebase.cmd':'firebase')).find(existsSync);
  if(!binary)throw new Error('Firebase CLI not found. Install firebase-tools and run firebase login.');
  let root=dirname(realpathSync(binary));
  while(true){
    try {if(JSON.parse(readFileSync(join(root,'package.json'),'utf8')).name==='firebase-tools')break;}catch{}
    const parent=dirname(root);if(parent===root)throw new Error('Cannot locate firebase-tools modules. Set FIREBASE_CLI_PATH to its lib/bin/firebase.js entry.');root=parent;
  }
  // Use the installed CLI's account selection and token refresh; never print or export credentials.
  const require=createRequire(join(root,'package.json'));
  const auth=require('./lib/auth.js');
  const selected=account?auth.findAccountByEmail(account):auth.getProjectDefaultAccount(cwd);
  if(!selected?.tokens?.refresh_token)throw new Error('No Firebase CLI login available. Run firebase login first (or select --account).');
  return async()=>{
    const token=await auth.getAccessToken(selected.tokens.refresh_token,['https://www.googleapis.com/auth/cloud-platform','https://www.googleapis.com/auth/firebase']);
    if(!token?.access_token)throw new Error('Firebase CLI could not refresh its access token. Run firebase login --reauth.');
    return token.access_token;
  };
}
export { decodeValue, readFirebaseUsage } from '../../shared/firebase-usage.js';
