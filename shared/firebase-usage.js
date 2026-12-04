export function decodeValue(v) {
  if('stringValue'in v)return v.stringValue;
  if('integerValue'in v)return Number(v.integerValue);
  if('doubleValue'in v)return v.doubleValue;
  if('booleanValue'in v)return v.booleanValue;
  if('timestampValue'in v)return v.timestampValue;
  if('arrayValue'in v)return (v.arrayValue.values??[]).map(decodeValue);
  if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields??{}).map(([k,v])=>[k,decodeValue(v)]));
  return null;
}
export async function readFirebaseUsage({projectId,getToken,fetcher=fetch,includeUsers=true,maxBatches=Infinity,maxUsers=Infinity}) {
  if(!/^[a-z][a-z0-9-]+$/.test(projectId))throw new Error('Invalid Firebase project ID');
  async function get(url){
    for(let n=0;n<3;n++){
      const response=await fetcher(url,{headers:{Authorization:`Bearer ${await getToken()}`},signal:AbortSignal.timeout(30000)});
      if(response.ok)return response.json();
      if([429,500,502,503,504].includes(response.status)&&n<2){await new Promise(r=>setTimeout(r,500*2**n));continue;}
      throw new Error(`Firebase read failed (HTTP ${response.status}). Check CLI login and project IAM read permissions.`);
    }
  }
  const batches=[];let pageToken='';const visited=new Set();
  do {
    const url=new URL(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/behaviorBatches`);
    url.searchParams.set('pageSize','1000');if(pageToken)url.searchParams.set('pageToken',pageToken);
    for(const field of ['uid','sessionId','events'])url.searchParams.append('mask.fieldPaths',field);
    const page=await get(url);for(const doc of page.documents??[])batches.push({id:doc.name.split('/').pop(),...Object.fromEntries(Object.entries(doc.fields??{}).map(([k,v])=>[k,decodeValue(v)]))});
    if(batches.length>maxBatches)throw new Error('Usage dataset exceeds the dashboard limit. Use the CLI exporter.');
    pageToken=page.nextPageToken??'';if(pageToken&&visited.has(pageToken))throw new Error('Repeated Firestore page token');visited.add(pageToken);
  }while(pageToken);
  const users=[];pageToken='';visited.clear();
  if(includeUsers) do {
    const url=new URL(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:batchGet`);
    url.searchParams.set('maxResults','1000');if(pageToken)url.searchParams.set('nextPageToken',pageToken);
    url.searchParams.set('fields','users(localId,email,displayName,createdAt,lastLoginAt,disabled),nextPageToken');
    const page=await get(url);for(const u of page.users??[])users.push({uid:u.localId,email:u.email??'',name:u.displayName??'',created:u.createdAt?Number(u.createdAt):null,lastLogin:u.lastLoginAt?Number(u.lastLoginAt):null,disabled:u.disabled===true});
    if(users.length>maxUsers)throw new Error('User dataset exceeds the dashboard limit. Use the CLI exporter.');
    pageToken=page.nextPageToken??'';if(pageToken&&visited.has(pageToken))throw new Error('Repeated Auth page token');visited.add(pageToken);
  }while(pageToken);
  return {batches,users};
}
