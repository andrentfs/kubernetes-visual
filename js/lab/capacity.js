/* Kubernetes Visual — laboratório de capacidade (ADR-058). */
(function(){
'use strict';
const LAB=window.K8SLAB;
const namespace='shop',name='checkout',nodeName='node-1';
const hostname='kubernetes.io/hostname',image='nginx:1.27',memory=192;
const profiles=new Map([
 ['classic',Object.freeze({id:'classic',demand:1200,maxReplicas:6,nodeGi:8,memoryMi:3072,cpu:500,ceilingCpu:100})],
 ['A',Object.freeze({id:'A',demand:900,maxReplicas:5,nodeGi:5,memoryMi:2048,cpu:375,ceilingCpu:150})],
 ['B',Object.freeze({id:'B',demand:1500,maxReplicas:4,nodeGi:7,memoryMi:3072,cpu:625,ceilingCpu:250})],
 ['C',Object.freeze({id:'C',demand:1800,maxReplicas:5,nodeGi:10,memoryMi:4096,cpu:600,ceilingCpu:300})]
]);
const profileIds=Object.freeze(['A','B','C']);
const targetPercent=60;
const referenceCpu=500;

function quantity(value,unit){
 if(value==null)return null;
 const amount=LAB.qty(value)*unit;
 return Number.isFinite(amount)?amount:null;
}

function start(lang='en',now=Date.now,resources={requests:{memory:'3Gi'},limits:{memory:'3Gi'}},profile=profiles.get('classic')){
 return scenario(lang,now,resources,profile);
}

function scenario(lang,now,resources,profile,options={}){
 const {ceiling=profile?.maxReplicas,extraMi=0,secondMi}=options;
 const split=secondMi!==undefined;
 const workers=split?[nodeName,'node-2']:[nodeName];
 const selectorKey=split?'lab.kubernetes-visual/pool':hostname;
 const selectorValue=split?'checkout':nodeName;
 if(profiles.get(profile?.id)!==profile)throw new RangeError('Invalid capacity profile');
 if(!Number.isSafeInteger(ceiling)||ceiling<profile.maxReplicas)throw new RangeError('Invalid replica ceiling');
 const nodeMi=profile.nodeGi*1024+extraMi;
 if(!Number.isSafeInteger(nodeMi)||extraMi<0)throw new RangeError('Invalid node memory');
 if(split&&(!Number.isSafeInteger(secondMi)||secondMi<=0||extraMi!==0))throw new RangeError('Invalid second node memory');
 const session=LAB.session({seed:'capacity',lang,now});
 const {C}=session;
 // A sessão já contém os Pods do sistema, mas ainda não criou o checkout.
 const otherMi=C.nodeRequests(nodeName,'memory')/2**20;
 const traffic=[300,profile.demand,300];
 let phase=0,peakEntry=null,peakLimits;
 const history=[];
 const demand=()=>traffic[Math.min(phase,traffic.length-1)];
 const checkout=p=>p.metadata.namespace===namespace&&p.metadata.labels?.app===name;
 const ready=p=>p.status?.conditions?.some(c=>c.type==='Ready'&&c.status==='True');
 const targetsCheckout=h=>{
  const ref=h.spec.scaleTargetRef;
  return h.metadata.namespace===namespace&&ref?.apiVersion==='apps/v1'&&ref.kind==='Deployment'&&ref.name===name;
 };
 const use=C.use;
 C.imageMemory={...C.imageMemory,nginx:`${memory}Mi`};
 C.use=p=>{
  if(!checkout(p))return use(p);
  const serving=C.list('Pod',namespace).filter(p=>checkout(p)&&ready(p)).length;
  const limit=quantity(p.spec.containers.find(c=>c.name===name)?.resources?.limits?.cpu,1000);
  const cpu=ready(p)&&serving?Math.ceil(demand()/serving):0;
  return {cpu:Math.min(cpu,limit??Infinity),memory};
 };
 C.hpaDemand=h=>h.metadata.name===name&&targetsCheckout(h)?demand():undefined;
 C.batch(()=>{
  const {capacity,allocatable}=C.raw('Node',null,nodeName).status;
  capacity.memory=allocatable.memory=extraMi?nodeMi+'Mi':profile.nodeGi+'Gi';
  if(split){
   // A folga informada já desconta os Pods de sistema do segundo nó.
   for(const worker of workers)C.raw('Node',null,worker).metadata.labels[selectorKey]=selectorValue;
   const second=C.raw('Node',null,'node-2').status;
   const bytes=C.nodeRequests('node-2','memory')+secondMi*2**20;
   second.capacity.memory=second.allocatable.memory=String(bytes);
  }
  C.create({apiVersion:'v1',kind:'Namespace',metadata:{name:namespace}});
  C.create({apiVersion:'apps/v1',kind:'Deployment',metadata:{namespace,name},spec:{
   replicas:2,selector:{matchLabels:{app:name}},strategy:{type:'Recreate'},
   template:{metadata:{labels:{app:name}},spec:{
    nodeSelector:{[selectorKey]:selectorValue},
    containers:[{name,image,resources}]
   }}
  }});
  C.create({apiVersion:'autoscaling/v2',kind:'HorizontalPodAutoscaler',metadata:{namespace,name},spec:{
   scaleTargetRef:{apiVersion:'apps/v1',kind:'Deployment',name},minReplicas:2,maxReplicas:ceiling,
   metrics:[{type:'Resource',resource:{name:'cpu',target:{type:'Utilization',averageUtilization:targetPercent}}}]
  }});
 });

 function read(){
  const deployment=C.get('Deployment',namespace,name);
  const hpa=C.get('HorizontalPodAutoscaler',namespace,name);
  const node=C.get('Node',null,nodeName);
  const template=deployment?.spec.template.spec;
  const container=template?.containers.find(c=>c.name===name);
  const {requests,limits}=container?.resources||{};
  const requestCpu=quantity(requests?.cpu,1000),limitCpu=quantity(limits?.cpu,1000);
  const requestMi=quantity(requests?.memory,2**-20),limitMi=quantity(limits?.memory,2**-20);
  const target=hpa?.spec.metrics?.find(m=>m.type==='Resource'&&m.resource?.name==='cpu'&&m.resource.target?.type==='Utilization')?.resource.target.averageUtilization??null;
  const utilization=hpa?.status?.currentMetrics?.find(m=>m.type==='Resource'&&m.resource.name==='cpu')?.resource.current.averageUtilization??null;
  const desired=deployment?.spec.replicas??null,status=deployment?.status;
  const pods=C.list('Pod',namespace).filter(checkout);
  const serving=pods.filter(ready);
  const pending=pods.filter(p=>p.status?.phase==='Pending').length;
  const checks={
   hpa:!!hpa&&targetsCheckout(hpa)&&target===targetPercent&&hpa.spec.metrics.length===1&&hpa.spec.minReplicas===2&&hpa.spec.maxReplicas===ceiling,
   resources:requestCpu>0&&requestMi>=memory&&limitCpu>=requestCpu&&limitMi>=requestMi,
   available:desired>0&&container?.image===image&&template.containers.length===1&&!container.command?.length&&template.nodeSelector?.[selectorKey]===selectorValue&&
    status?.observedGeneration===deployment.metadata.generation&&status?.updatedReplicas===desired&&
    status?.availableReplicas===desired&&status?.replicas===desired&&serving.length===desired&&
    serving.every(p=>workers.includes(p.spec.nodeName))&&pending===0,
   load:(phase===1?serving.length>2:desired===2&&serving.length===2)&&
    demand()*100<=serving.length*requestCpu*targetPercent&&demand()<=serving.length*limitCpu
  };
  const distribution=split?{nodes:workers.map(name=>({
   name,ready:serving.filter(p=>p.spec.nodeName===name).length,
   freeMi:(LAB.qty(C.raw('Node',null,name).status.allocatable.memory)-C.nodeRequests(name,'memory'))/2**20
  }))}:{};
  return {...distribution,phase,demand:demand(),requestCpu,limitCpu,requestMi,limitMi,desired,ready:serving.length,pending,
   utilization,target,nodeCpu:quantity(node?.status.allocatable.cpu,1000),nodeMi:quantity(node?.status.allocatable.memory,2**-20),
   hpaPresent:!!hpa,deploymentPresent:!!deployment,checks,ok:Object.values(checks).every(Boolean)};
 }

 // ADR-059: reproduz só os recursos no cenário padrão, sem copiar o cluster do aluno.
 function experiment(cpu,mi){
  if(phase!==traffic.length||![cpu,mi].every(n=>Number.isSafeInteger(n)&&n>0)||
     cpu>history[1].limitCpu||mi>history[1].limitMi)return null;
  const trial=start(lang,now),cluster=trial.session.C;
  const deployment=cluster.get('Deployment',namespace,name);
  deployment.spec.template.spec.containers[0].resources={
   requests:{cpu:cpu+'m',memory:mi+'Mi'},limits:{...peakLimits}
  };
  cluster.update(deployment);
  trial.advance();
  return trial.peakEntry;
 }

 function advance(){
  if(phase>=traffic.length)return false;
  const snapshot=read();
  if(phase>0&&!snapshot.ok)return false;
  if(phase===1){
   const containers=C.get('Deployment',namespace,name).spec.template.spec.containers;
   peakLimits=containers[0].resources.limits;
  }
  history.push(snapshot);
  phase++;
  C.settle();
  if(phase===1)peakEntry=read();
  return true;
 }

 return {session,read,advance,experiment,otherMi,get peakEntry(){return peakEntry},get phase(){return phase},history};
}

// ADR-069 a 075: cada pico usa uma sessão nova e recursos de referência.
function simulatePeak(lang,now,profile,cpu,options={}){
 const {memoryMi=256,limitMi=Math.max(512,memoryMi)}=options;
 const trial=scenario(lang,now,{
  requests:{cpu:cpu+'m',memory:memoryMi+'Mi'},
  limits:{cpu:'1',memory:limitMi+'Mi'}
 },profile,options);
 trial.advance();
 const peak=trial.peakEntry;
 return {required:LAB.cpuDemandReplicas(peak.demand,peak.requestCpu,peak.target),peak,otherMi:trial.otherMi};
}

function minimumRequest(profile){
 return Math.ceil(profile.demand*100/(profile.maxReplicas*targetPercent));
}

function comparePlans(id,lang='en',now=Date.now,memoryMi=256){
 if(!profileIds.includes(id))throw new RangeError('Invalid comparison profile');
 if(memoryMi!==256&&memoryMi!==1536)throw new RangeError('Invalid comparison memory request');
 const profile=profiles.get(id);
 const needed=LAB.cpuDemandReplicas(profile.demand,referenceCpu,targetPercent);
 function plan(cpu,ceiling){
  const {peak,otherMi}=simulatePeak(lang,now,profile,cpu,{ceiling,memoryMi});
  let boundary=null;
  if(peak.pending){
   const maximum=Math.floor((peak.nodeMi-otherMi)/peak.desired);
   if(maximum>=memory&&maximum<memoryMi){
    const testRequest=mi=>simulatePeak(lang,now,profile,cpu,{ceiling,memoryMi:mi,limitMi:peak.limitMi}).peak;
    const freeMi=peak.nodeMi-otherMi-peak.ready*memoryMi;
    // Cada aumento parte do nó original. Com um único Pod pendente os dois casos coincidem.
    function growth(){
     const testNode=extraMi=>simulatePeak(lang,now,profile,cpu,{ceiling,memoryMi,limitMi:peak.limitMi,extraMi}).peak;
     const counts=peak.pending===1?[1]:[1,peak.pending];
     return counts.map(count=>{
      const extraMi=Math.ceil(count*memoryMi-freeMi);
      return {extraMi,at:testNode(extraMi),below:testNode(extraMi-1)};
     });
    }
    function split(){
     const wholePods=peak.pending*memoryMi;
     return [Math.ceil(wholePods-freeMi),wholePods].map(secondMi=>{
      const trial=simulatePeak(lang,now,profile,cpu,{ceiling,memoryMi,limitMi:peak.limitMi,secondMi});
      return {secondMi,peak:trial.peak,nodes:trial.peak.nodes};
     });
    }
    boundary={otherMi,maximum,at:testRequest(maximum),above:testRequest(maximum+1),freeMi,growth,split};
   }
  }
  return {ceiling,peak,boundary,
   requestedCpu:peak.desired*peak.requestCpu,requestedMi:peak.desired*peak.requestMi,
   totalCpu:peak.ready*peak.requestCpu,totalMi:peak.ready*peak.requestMi};
 }
 return {profile,fixed:plan(minimumRequest(profile),profile.maxReplicas),
  reference:plan(referenceCpu,Math.max(profile.maxReplicas,needed))};
}

function incident(id,lang='en',now=Date.now,profileId='classic'){
 const profile=profiles.get(profileId);
 if(!profile)throw new RangeError('Invalid capacity profile');
 const memorySize=profileId==='classic'?'3Gi':profile.memoryMi+'Mi';
 const resourcesById=new Map([
  ['metric',{requests:{memory:'256Mi'},limits:{memory:'512Mi'}}],
  ['memory',{requests:{cpu:profile.cpu+'m',memory:memorySize},limits:{cpu:'1',memory:memorySize}}],
  ['ceiling',{requests:{cpu:profile.ceilingCpu+'m',memory:'256Mi'},limits:{cpu:'1',memory:'512Mi'}}]
 ]);
 if(!resourcesById.has(id))throw new RangeError('Invalid capacity incident');
 return create();

 function create(hypothesis,changed=false,attempt=1){
  // Inicie com os recursos do incidente para não gerar um rollout artificial nos eventos.
  const run=start(lang,now,resourcesById.get(id),profile);
  run.advance();

  const {C}=run.session;
  const tracked=['Deployment','HorizontalPodAutoscaler'].map(kind=>({
   kind,initial:C.get(kind,namespace,name)
  }));

  function noteChanges(){
   changed||=tracked.some(({kind,initial})=>{
    const current=C.get(kind,namespace,name);
    return !current||current.metadata.uid!==initial.metadata.uid||
     current.metadata.resourceVersion!==initial.metadata.resourceVersion||
     !LAB.same(LAB.sortKeys(current.spec),LAB.sortKeys(initial.spec));
   });
  }

  function timing(current){
   noteChanges();
   if(current.ok)return 'recovered';
   return changed?'after':'before';
  }

  function observe(){
   return hypothesis?.timing??timing(run.read());
  }

  function verify(choice){
   if(!resourcesById.has(choice))throw new RangeError('Invalid incident hypothesis');
   const current=run.read();
   hypothesis??={choice,timing:timing(current),snapshot:LAB.clone(current),attempt};
   return {choice:hypothesis.choice,correct:hypothesis.choice===id,recovered:current.ok,current,timing:hypothesis.timing,
    atHypothesis:LAB.clone(hypothesis.snapshot),hypothesisAttempt:hypothesis.attempt,attempt};
  }

  function restart(){
   if(!hypothesis)noteChanges();
   return create(hypothesis,changed,attempt+1);
  }

  const simulate=cpu=>simulatePeak(lang,now,profile,cpu);

  // ADR-070: calcule antes de arredondar a utilização exibida pelo HPA.
  function requestBoundary(){
   const minimum=minimumRequest(profile);
   return {minimum,at:simulate(minimum),below:simulate(minimum-1)};
  }

  return {session:run.session,profile,initial:run.peakEntry,read:run.read,verify,observe,restart,
   referencePeak:()=>simulate(referenceCpu),requestBoundary};
 }
}

// ADR-060/061: o botão de 60 s também processa as três leituras intermediárias.
function timeline(end,sample){
 const tick=15,history=[];
 let current=sample(0,null,history);
 function read(){
  return {...current,history:history.map(entry=>({...entry}))};
 }

 function step(delta){
  if(delta===tick||delta===60){
   const stop=Math.min(current.seconds+delta,end);
   for(let seconds=current.seconds+tick;seconds<=stop;seconds+=tick)current=sample(seconds,current,history);
  }
  return read();
 }

 return {read,step};
}

function strongestRecommendation(samples,seconds,raw,windowSeconds){
 while(samples.length&&samples[0].seconds<=seconds-windowSeconds)samples.shift();
 samples.push({seconds,raw});
 return samples.reduce((best,entry)=>entry.raw>=best.raw?entry:best);
}

function stabilization(){
 const windowSeconds=300,end=540;
 const samples=[];
 function sample(seconds,current,history){
  const demand=seconds===0?1200:seconds===240?900:300;
  const raw=Math.min(6,Math.max(2,LAB.cpuDemandReplicas(demand,500,60)));
  const strongest=strongestRecommendation(samples,seconds,raw,windowSeconds);
  const applied=strongest.raw,source=strongest.seconds;
  if(!current||demand!==current.demand||raw!==current.raw||applied!==current.applied){
   history.push({seconds,demand,raw,applied});
  }
  return {seconds,demand,raw,applied,source,expires:source+windowSeconds,done:seconds===end};
 }

 return timeline(end,sample);
}
function velocity(up=2,down=1,drop=240,options={}){
 if(![1,2,4].includes(up)||![1,2,4].includes(down)||![75,240].includes(drop)){
  throw new RangeError('Invalid scaling limit or demand drop time');
 }
 const {windowSeconds=0}=options;
 if(![0,300].includes(windowSeconds))throw new RangeError('Invalid scale-down stabilization window');
 // A última amostra alta antecede a queda em um passo. Depois da primeira
 // redução, o caso mais lento ainda precisa de três períodos para voltar a 2.
 const periodSeconds=60;
 const end=drop+Math.max(0,windowSeconds-15)+3*periodSeconds;
 function policy(pods,{percent=0,select='Max'}={}){
  if(![0,25,50,100].includes(percent)||!['Max','Min','Disabled'].includes(select)){
   throw new RangeError('Invalid scaling percentage or policy selection');
  }
  return {pods,percent,select};
 }
 const rules={up:policy(up,options.up),down:policy(down,options.down)};
 function behaviorFor({pods,percent,select},stabilizationWindowSeconds=0){
  const policies=[{type:'Pods',value:pods,periodSeconds}];
  if(percent)policies.push({type:'Percent',value:percent,periodSeconds});
  return {stabilizationWindowSeconds,selectPolicy:select,policies};
 }
 const behavior={scaleUp:behaviorFor(rules.up),scaleDown:behaviorFor(rules.down,windowSeconds)};
 const events=[],samples=[];
 function sample(seconds,current,history){
  const demand=seconds<drop?1800:300;
  const raw=Math.min(6,Math.max(2,LAB.cpuDemandReplicas(demand,500,60)));
  const actual=current?.applied??2;
  const strongest=windowSeconds?strongestRecommendation(samples,seconds,raw,windowSeconds):null;
  const stabilized=strongest&&raw<actual?Math.min(actual,strongest.raw):raw;
  const expires=stabilized>raw?strongest.seconds+windowSeconds:null;
  while(events.length&&events[0].seconds<=seconds-periodSeconds)events.shift();
  // As duas direções usam a escala anterior aos eventos da janela.
  const base=actual-events.reduce((sum,event)=>sum+event.delta,0);
  let applied=actual;
  const direction=stabilized>actual?'up':stabilized<actual?'down':null;
  let podsDelta=null,percentDelta=null,selectedDelta=null,selection=null,winner=null;
  if(direction){
   const {pods,percent,select}=rules[direction];
   selection=select;
   if(selection==='Disabled'){
    selectedDelta=0;
    winner='Disabled';
   }else{
    // O percentual arredonda a variação para cima nas duas direções.
    podsDelta=pods;
    percentDelta=percent?Math.ceil(base*percent/100):null;
    selectedDelta=podsDelta;
    winner='Pods';
    if(percentDelta!==null){
     selectedDelta=selection==='Max'?Math.max(podsDelta,percentDelta):Math.min(podsDelta,percentDelta);
     if(podsDelta===percentDelta)winner='tie';
     else if(selectedDelta===percentDelta)winner='Percent';
    }
    if(direction==='up')applied=Math.min(stabilized,Math.max(actual,base+selectedDelta));
    else applied=Math.max(stabilized,Math.min(actual,base-selectedDelta));
   }
  }
  if(applied!==actual)events.push({seconds,delta:applied-actual});
  const cause=expires!==null?'stabilization':selection==='Disabled'?'disabled':applied!==stabilized?'rate':'none';
  const snapshot={seconds,demand,raw,applied,base,direction,podsDelta,percentDelta,selectedDelta,selection,winner,stabilized,cause,expires};
  if(!current||demand!==current.demand||applied!==actual||
     (windowSeconds&&(cause!==current.cause||stabilized!==current.stabilized)))history.push(snapshot);
  return {...snapshot,done:seconds===end};
 }

 return {...timeline(end,sample),behavior};
}
const trainingIds=['metric','memory','ceiling'];
const trainingLimit=5;

function trainingHistory(value){
 const rounds=[];
 if(!Array.isArray(value))return rounds;
 for(const row of value){
  if(!Array.isArray(row)||row.length>trainingIds.length)continue;
  const ids=[...row];
  if(ids.every(id=>trainingIds.includes(id))&&new Set(ids).size===ids.length){
   rounds.push(ids);
   if(rounds.length===trainingLimit)break;
  }
 }
 return rounds;
}

function recordTraining(value,results){
 const rounds=trainingHistory(value);
 if(!Array.isArray(results)||results.length!==trainingIds.length)return rounds;
 const seen=new Set(),missed=[];
 for(const result of results){
  if(!result||typeof result!=='object')return rounds;
  const {id,correct}=result;
  if(!trainingIds.includes(id)||seen.has(id)||typeof correct!=='boolean')return rounds;
  seen.add(id);
  if(!correct)missed.push(id);
 }
 return [missed,...rounds].slice(0,trainingLimit);
}

function recommendTraining(value,random=Math.random){
 const rounds=trainingHistory(value);
 let focus=null,misses=0,latest=rounds.length;
 for(const id of trainingIds){
  const recent=rounds.findIndex(row=>row.includes(id));
  if(recent<0||recent>=2)continue;
  const count=rounds.filter(row=>row.includes(id)).length;
  if(count>=2&&(count>misses||(count===misses&&recent<latest))){
   focus=id;
   misses=count;
   latest=recent;
  }
 }
 if(focus===null)return null;
 const others=trainingIds.filter(id=>id!==focus);
 const other=others[Math.floor(random()*others.length)];
 const ids=random()<0.5?[focus,other]:[other,focus];
 return {focus,misses,total:rounds.length,ids};
}

LAB.capacity={start,incident,profileIds,comparePlans,stabilization,velocity,
 training:{history:trainingHistory,record:recordTraining,recommend:recommendTraining}};
})();
