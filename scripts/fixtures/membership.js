export function createMembershipFixture(initial={trialAttemptId:null,trialStartedAt:null,subscription:null}) {
  let value=structuredClone(initial), activations=0;
  return {
    get value(){return structuredClone(value);},get activations(){return activations;},
    client:{
      get:async()=>structuredClone(value),
      beginTrial:async attemptId=>{
        if(!value.subscription && value.trialAttemptId && value.trialAttemptId!==String(attemptId))throw Object.assign(new Error('Subscribe'),{code:'subscription-required'});
        value={...value,trialAttemptId:value.trialAttemptId??String(attemptId),trialStartedAt:value.trialStartedAt??1};return structuredClone(value);
      },
      activate:async()=>{activations++;value={...value,subscription:{plan:'beta',status:'active',paymentMode:'free_beta',amount:0,activatedAt:1,offerVersion:'beta-v1'}};return structuredClone(value);},
    },
  };
}
