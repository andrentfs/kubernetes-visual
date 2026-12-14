// ADR-026. One deterministic sample per 15 simulated seconds.
(function(){
  'use strict';
  const step=15, durations=Array.from({length:16},(_,i)=>15+i*5);
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  // Only memory-aware scenarios reserve RAM. Both node types use the same ratio.
  const ram=cpu=>cpu*1024/1000;
  const slots=(s,cpu)=>Math.min(Math.floor(cpu/s.request),
    s.ramRequest?Math.floor(ram(cpu)/s.ramRequest):Infinity);
  // Fictional cents per hour. Only active nodes accrue cost.
  const rate=nodes=>nodes.reduce((sum,cpu)=>sum+(cpu===2000?18:10),0);
  const canShrink=s=>s.policy==='karpenter'&&!s.pending&&s.nodes.at(-1)===2000&&
    s.placement.at(-1)>0&&s.placement.at(-1)<=slots(s,1000);
  function schedule(s){
    let left=s.desired;
    s.placement=s.nodes.map(cpu=>{
      const n=Math.min(left,slots(s,cpu));
      left-=n;
      return n;
    });
    s.pending=left;
    s.ready=s.route==='probe'?0:s.desired-left;
    s.cpu=s.mode==='queue'||!s.ready||!s.metrics?null:100*s.demand/(s.ready*s.request);
  }
  function horizontal(s,t){
    // A sample represents traffic on the ready pods before reconciliation.
    s.measured=s.ready;
    s.sample=s.metrics&&s.ready?100*s.demand/(s.ready*s.request):null;
    if(s.sample===null){s.reason=s.route==='probe'?'unready':s.ready?'missing':'inactive';return;}
    const ratio=s.sample/s.target;
    const raw=Math.ceil(s.ready*ratio-1e-9);
    s.raw=raw;
    let wanted=Math.abs(ratio-1)<=0.10000001?s.ready:raw;
    wanted=clamp(wanted,s.min,s.max);
    s.recs=s.recs.filter(x=>t-x.t<300);
    s.recs.push({t,n:wanted});
    const peak=Math.max(wanted,...s.recs.filter(x=>t-x.t<s.window).map(x=>x.n));
    const next=clamp(wanted<s.desired?Math.min(s.desired,peak):wanted,s.min,s.max);
    s.reason=next>wanted?'hold':raw>s.max?'limit':next>s.desired?'up':next<s.desired?'down':'steady';
    s.desired=next;
  }
  function vertical(s){
    if(s.route==='probe'){s.reason='unready';return;}
    s.reason=s.metrics?'vertical':'missing';
    if(!s.metrics)return;
    // Round simulated recommendations up in 50m and 32 Mi increments.
    s.request=clamp(Math.ceil(s.demand/2*1.2/50)*50,100,1000);
    s.memory=clamp(Math.ceil((64+s.delivered/2)*1.2/32)*32,96,512);
  }
  function consumers(s){
    s.observed=s.queue;
    if(s.queue>0){
      s.idle=0;
      s.desired=s.desired===0?1:Math.min(s.max,Math.ceil(s.queue/s.batch));
      s.reason=s.ready?'drain':'wake';
    }else{
      s.idle+=step;
      s.desired=s.desired&&s.idle<30?1:0;
      s.reason=s.desired?'cool':'empty';
    }
  }
  function tick(s,t){
    if(s.shift?.closed)return;
    s.spend+=rate(s.nodes)*step/3600;
    if(s.shift)window.SREShift.beforeSchedule(s,t);
    // Re-evaluate readiness when a previously failed probe recovers.
    schedule(s);
    s.delivered=s.route==='open'&&(s.manual??s.ready)>0?s.rps:0;
    s.demand=s.delivered*5;
    s.raw=null;
    if(s.pinned!=null){
      s.desired=s.pinned;
      s.recs=[{t,n:s.desired}];
      s.reason='pinned';
    }else if(s.manual!=null){
      s.desired=s.manual;
      delete s.manual;
      s.recs=[{t,n:s.desired}];
      s.reason='manual';
    }else if(s.mode==='hpa')horizontal(s,t);
    else if(s.mode==='vpa')vertical(s);
    else consumers(s);
    // Nodes requested in the previous interval become available now.
    if(s.policy==='fixed')s.nodes=[1000];
    else s.nodes.push(...s.provision);
    s.provision=[];
    schedule(s);
    if(s.consolidate){
      if(canShrink(s))s.nodes[s.nodes.length-1]=1000;
      delete s.consolidate;
    }
    s.idleNode=s.placement.at(-1)===0&&s.nodes.length>1?s.idleNode+1:0;
    if(s.idleNode>=2){
      while(s.nodes.length>1&&!s.placement.at(-1)){s.nodes.pop();s.placement.pop();}
      s.idleNode=0;
    }
    if(s.policy!=='fixed'&&!(s.zone==='B'&&s.rps!==60)){
      for(let left=s.pending;left>0;){
        const cpu=s.policy==='karpenter'&&left>slots(s,1000)?2000:1000;
        if(!slots(s,cpu))break;
        s.provision.push(cpu);
        left-=slots(s,cpu);
      }
    }
    if(s.mode==='queue'){
      s.processed=Math.min(s.queue,s.ready*5);
      s.queue-=s.processed;
    }
    if(s.zone==='B'&&s.rps===60&&s.policy!=='fixed'&&s.desired===2){
      s.nodes=[1000,1000];s.placement=[1,1];s.idleNode=0;
    }
    if(s.shift)window.SREShift.afterSchedule(s);
    if(s.oncall){
      const healthy=s.route==='open'&&s.cpu!==null&&s.cpu<=80&&!s.pending&&s.ready>0;
      const environmentOK=!s.shift||window.SREShift.serviceOK(s);
      if(s.rps===(s.scenario?.peak??900))s.recovered=healthy&&environmentOK&&rate(s.nodes)<=(s.limit??60)?(s.recovered||t):undefined;
      s.complete=!!s.recovered&&s.rps===60&&healthy&&environmentOK&&s.desired===2&&s.pinned==null&&
        (s.zone?s.zone==='B'&&s.nodes.length===2:s.nodes.length===1);
    }
    if(s.shift)window.SREShift.advance(s,t);
    s.series.push(point(s,t));
  }
  function point(s,t){
    const row={t,request:s.request,desired:s.desired,ready:s.ready,cpu:s.cpu,target:s.target,queue:s.queue};
    if(s.release)row.memory=s.memory;
    return row;
  }
  // Only simulator controls may change state. Keep computed values and history private.
  const controls=['rps','route','target','min','max','window','policy','metrics','manual',
    'pinned','consolidate','add','batch','pool','targetPort','release','restart','response','to','note','operation'];
  function applyControls(state,patch){
    if(state.standby)return;
    for(const key of controls){
      if(Object.hasOwn(patch,key))state[key]=patch[key];
    }
  }
  function create(mode='hpa',variant='01'){
    const drill=mode==='drill';
    const oncall=mode==='oncall'||drill;
    if(oncall)mode='hpa';
    const queue=mode==='queue';
    const init={mode,oncall,spend:0,pinned:null,route:'open',delivered:60,rps:60,demand:300,target:60,min:1,max:12,window:60,metrics:true,
      desired:queue?0:2,request:250,memory:128,policy:'ca',nodes:[1000],provision:[],idleNode:0,
      queue:0,batch:10,observed:0,processed:0,idle:30,reason:'start',sample:null,
      recs:[{t:0,n:2}],series:[]};
    if(oncall)Object.assign(init,{rps:900,delivered:900,demand:4500,target:80,desired:12,
      policy:'karpenter',nodes:[1000,1000,1000],recs:[{t:0,n:12}],
      reason:'limit',sample:150,measured:12,raw:23});
    if(drill)window.SREShift.configure(init,variant);
    schedule(init);
    if(drill)window.SREShift.start(init);
    init.series.push(point(init,0));
    const sim=window.K8SSIM.create({init,tick,dt:step,until:durations[0]*60});
    function preview(patch){
      const {state,t}=sim.get();
      const next=JSON.parse(JSON.stringify(state));
      applyControls(next,patch);
      tick(next,t+step);
      const nodes=next.nodes.concat(next.provision);
      return {pods:next.desired,nodes:nodes.length,rate:rate(nodes),limit:next.limit??60,pending:next.pending};
    }
    function change(patch){
      if(sim.get().done)return;
      sim.act({id:'change',replace:true,apply:s=>{
        applyControls(s,patch);
        if(s.add){s.queue+=s.add;delete s.add;}
      }});
      sim.stepForward();
    }
    function duration(minutes){
      if(!durations.includes(minutes))throw new RangeError('Invalid simulation duration');
      sim.setUntil(minutes*60);
    }
    return {sim,change,duration,preview};
  }
  window.K8SScaling={create,step,durations,rate,ram,slots,canShrink};
})();
