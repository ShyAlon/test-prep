import config from './explanation-config.json' with {type:'json'};
export function createAdminClient(auth,{endpoint=import.meta.env?.VITE_EXPLANATIONS_API_URL||config.apiUrl,fetcher=fetch}={}) {
  async function get(path,force=false) {
    const user=auth.currentUser;if(!user)throw new Error('Sign in first');
    const token=await user.getIdToken(force);if(auth.currentUser?.uid!==user.uid)throw new Error('Account changed');
    const response=await fetcher(`${endpoint.replace(/\/$/,'')}/admin/${path}`,{headers:{Authorization:`Bearer ${token}`},cache:'no-store',signal:AbortSignal.timeout(60000)});
    const data=await response.json();if(auth.currentUser?.uid!==user.uid)throw new Error('Account changed');
    if(!response.ok)throw Object.assign(new Error('Admin request failed'),{code:data.code,status:response.status});return data;
  }
  return {access:async()=>{try{return (await get('access',true)).admin===true;}catch{return false;}},report:({from,to})=>get(`report?${new URLSearchParams({from,to})}`)};
}
