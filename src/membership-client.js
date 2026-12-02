import config from './explanation-config.json' with {type:'json'};
export function createMembershipClient(auth, { endpoint = import.meta.env?.VITE_EXPLANATIONS_API_URL || config.apiUrl, fetcher = fetch } = {}) {
  async function request(input) {
    const user=auth.currentUser;
    if(!user) throw new Error('Sign in first');
    const token=await user.getIdToken();
    if(auth.currentUser?.uid!==user.uid) throw new Error('Account changed');
    const response=await fetcher(`${endpoint.replace(/\/$/,'')}/membership`,{
      method:input?'POST':'GET',headers:{Authorization:`Bearer ${token}`,...(input?{'Content-Type':'application/json'}:{})},
      ...(input?{body:JSON.stringify(input)}:{}),signal:AbortSignal.timeout(15000),
    });
    const result=await response.json();
    if(auth.currentUser?.uid!==user.uid) throw new Error('Account changed');
    if(!response.ok) throw Object.assign(new Error('Membership unavailable'),{code:result.code});
    if(!result || !Object.hasOwn(result,'trialAttemptId') || !Object.hasOwn(result,'subscription')) throw new Error('Invalid membership');
    return result;
  }
  return {get:()=>request(),beginTrial:attemptId=>request({action:'begin-trial',attemptId:String(attemptId)}),activate:()=>request({action:'activate-beta',offerVersion:'beta-v1'})};
}
