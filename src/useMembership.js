import { useEffect, useRef, useState } from 'react';

export function useMembership(client, game) {
  const [state,setState]=useState({loading:true,value:null,error:false});
  const generation=useRef(0);
  async function load() {
    const current=++generation.current;
    setState(previous=>({...previous,loading:true,error:false}));
    try {
      let value=await client.get();
      // Existing practice is retained, but does not grant another free test.
      const existing=game.history?.[0] ?? game.active;
      if(!value.trialAttemptId && !value.subscription && existing) value=await client.beginTrial(String(existing.id));
      if(generation.current===current)setState({loading:false,value,error:false});
    } catch {
      if(generation.current===current)setState(previous=>({...previous,loading:false,error:true}));
    }
  }
  useEffect(()=>{void load();return()=>{generation.current++;};},[client]);
  return {...state,reload:load,setValue:value=>setState({loading:false,value,error:false})};
}
