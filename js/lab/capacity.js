/* Kubernetes Visual — laboratório de capacidade (ADR-058). */
(function(){
'use strict';
const LAB=window.K8SLAB;
const namespace='shop',name='checkout',nodeName='node-1';
const hostname='kubernetes.io/hostname',image='nginx:1.27',memory=192;
const traffic=[300,1200,300];

function quantity(value,unit){
 if(value==null)return null;
 const amount=LAB.qty(value)*unit;
 return Number.isFinite(amount)?amount:null;
}

function start(lang='en',now=Date.now){
 const session=LAB.session({seed:'capacity',lang,now});
 const {C}=session;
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
  C.create({apiVersion:'v1',kind:'Namespace',metadata:{name:namespace}});
  C.create({apiVersion:'apps/v1',kind:'Deployment',metadata:{namespace,name},spec:{
   replicas:2,selector:{matchLabels:{app:name}},strategy:{type:'Recreate'},
   template:{metadata:{labels:{app:name}},spec:{
    nodeSelector:{[hostname]:nodeName},
    containers:[{name,image,resources:{requests:{memory:'3Gi'},limits:{memory:'3Gi'}}}]
   }}
  }});
  C.create({apiVersion:'autoscaling/v2',kind:'HorizontalPodAutoscaler',metadata:{namespace,name},spec:{
   scaleTargetRef:{apiVersion:'apps/v1',kind:'Deployment',name},minReplicas:2,maxReplicas:6,
   metrics:[{type:'Resource',resource:{name:'cpu',target:{type:'Utilization',averageUtilization:60}}}]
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
   hpa:!!hpa&&targetsCheckout(hpa)&&target===60&&hpa.spec.metrics.length===1&&hpa.spec.minReplicas===2&&hpa.spec.maxReplicas===6,
   resources:requestCpu>0&&requestMi>=memory&&limitCpu>=requestCpu&&limitMi>=requestMi,
   available:desired>0&&container?.image===image&&template.containers.length===1&&!container.command?.length&&template.nodeSelector?.[hostname]===nodeName&&
    status?.observedGeneration===deployment.metadata.generation&&status?.updatedReplicas===desired&&
    status?.availableReplicas===desired&&status?.replicas===desired&&serving.length===desired&&
    serving.every(p=>p.spec.nodeName===nodeName)&&pending===0,
   load:(phase===1?serving.length>2:desired===2&&serving.length===2)&&
    demand()<=serving.length*requestCpu*0.60&&demand()<=serving.length*limitCpu
  };
  return {phase,demand:demand(),requestCpu,limitCpu,requestMi,limitMi,desired,ready:serving.length,pending,
   utilization,target,nodeCpu:quantity(node?.status.allocatable.cpu,1000),nodeMi:quantity(node?.status.allocatable.memory,2**-20),
   checks,ok:Object.values(checks).every(Boolean)};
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

 return {session,read,advance,experiment,get peakEntry(){return peakEntry},get phase(){return phase},history};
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

function stabilization(){
 const windowSeconds=300,end=540;
 const samples=[];
 function sample(seconds,current,history){
  const demand=seconds===0?1200:seconds===240?900:300;
  const raw=Math.min(6,Math.max(2,LAB.cpuDemandReplicas(demand,500,60)));
  const latest={seconds,raw};
  if(samples.length&&samples[0].seconds<=seconds-windowSeconds)samples.shift();
  samples.push(latest);
  const strongest=samples.reduce((best,entry)=>entry.raw>=best.raw?entry:best);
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
 const windowSeconds=60,end=drop+180;
 function policy(pods,{percent=0,select='Max'}={}){
  if(![0,25,50,100].includes(percent)||!['Max','Min','Disabled'].includes(select)){
   throw new RangeError('Invalid scaling percentage or policy selection');
  }
  return {pods,percent,select};
 }
 const rules={up:policy(up,options.up),down:policy(down,options.down)};
 function behaviorFor({pods,percent,select}){
  const policies=[{type:'Pods',value:pods,periodSeconds:windowSeconds}];
  if(percent)policies.push({type:'Percent',value:percent,periodSeconds:windowSeconds});
  return {stabilizationWindowSeconds:0,selectPolicy:select,policies};
 }
 const behavior={scaleUp:behaviorFor(rules.up),scaleDown:behaviorFor(rules.down)};
 const events=[];
 function sample(seconds,current,history){
  const demand=seconds<drop?1800:300;
  const raw=Math.min(6,Math.max(2,LAB.cpuDemandReplicas(demand,500,60)));
  const actual=current?.applied??2;
  while(events.length&&events[0].seconds<=seconds-windowSeconds)events.shift();
  // As duas direções usam a escala anterior aos eventos da janela.
  const base=actual-events.reduce((sum,event)=>sum+event.delta,0);
  let applied=actual;
  const direction=raw>actual?'up':raw<actual?'down':null;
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
    if(direction==='up')applied=Math.min(raw,Math.max(actual,base+selectedDelta));
    else applied=Math.max(raw,Math.min(actual,base-selectedDelta));
   }
  }
  if(applied!==actual)events.push({seconds,delta:applied-actual});
  const snapshot={seconds,demand,raw,applied,base,direction,podsDelta,percentDelta,selectedDelta,selection,winner};
  if(!current||demand!==current.demand||applied!==actual)history.push(snapshot);
  return {...snapshot,done:seconds===end};
 }

 return {...timeline(end,sample),behavior};
}
LAB.capacity={start,stabilization,velocity};
})();
