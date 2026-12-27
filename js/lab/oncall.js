// Plantão no terminal. Os dois incidentes usam o mesmo cluster, sem comandos
// de injeção no histórico do aluno. A semente identifica o par de falhas.
(function(){
'use strict';
const LAB=window.K8SLAB;
const services=['checkout','payments'];
const faults=['scale','selector','port','image','crash','oom','readiness','policy','pvc','dns','combined'];
const legacy=faults.slice(0,3);
const orderedPairs=choices=>choices.flatMap(first=>choices.map(second=>Object.freeze([first,second])));
const pairs=Object.freeze([...orderedPairs(legacy),...orderedPairs(faults)
 .filter(pair=>pair.some(fault=>!legacy.includes(fault)))]);
const size=pairs.length;
const historyLimit=20;
function history(raw){
 if(!Array.isArray(raw))return [];
 const records=[];
 for(const entry of raw){
  if(!entry||typeof entry!=='object'||Array.isArray(entry))continue;
  const {at,seed,timed,seconds,points,hits,adaptive}=entry;
  if(!Number.isSafeInteger(at)||at<0||at>8.64e15||
   !Number.isInteger(seed)||seed<0||seed>=size||typeof timed!=='boolean'||
   !Number.isSafeInteger(seconds)||seconds<0||!Number.isInteger(points)||points<0||points>6||
   !Array.isArray(hits)||hits.length!==2||typeof hits[0]!=='boolean'||typeof hits[1]!=='boolean'||
   (Object.hasOwn(entry,'adaptive')&&adaptive!==true))continue;
  records.push({at,seed,timed,seconds,points,hits:[hits[0],hits[1]],...(adaptive===true?{adaptive:true}:{})});
 }
 return records.sort((a,b)=>b.at-a.at).slice(0,historyLimit);
}
// Uma observação por plantão, mesmo quando a causa aparece nos dois alertas.
function observations(records,cause){
 const hits=[];
 let recent=Infinity;
 records.forEach((record,shift)=>{
  const index=pairs[record.seed].indexOf(cause);
  if(index===-1)return;
  if(!hits.length)recent=shift;
  hits.push(record.hits[index]);
 });
 return {cause,hits,recent,improved:hits[0]===true&&hits[1]===true};
}
function needsPractice(hits,offset=0){
 const sample=hits.slice(offset,offset+3);
 return sample.length===3&&sample.filter(hit=>!hit).length>=2;
}
function reinforce(records){
 return faults.filter(cause=>needsPractice(observations(records,cause).hits));
}
function previous(records,entry){
 return records.find(record=>record.seed===entry.seed&&record.timed===entry.timed&&record.adaptive===entry.adaptive);
}
function adapt(records,last,random=Math.random){
 const topics=faults.map(cause=>observations(records,cause));
 const pick=options=>options.length===1?options[0]:options[Math.floor(random()*options.length)];
 let reason='reinforce',candidates=topics.filter(topic=>needsPractice(topic.hits));
 if(!candidates.length){
  reason='review';
  candidates=topics.filter(({hits,recent,improved})=>improved&&recent>=2&&
   hits.some((_,offset)=>offset>0&&needsPractice(hits,offset)));
 }
 if(!candidates.length){
  reason='explore';
  const fewest=Math.min(...topics.map(topic=>topic.hits.length));
  candidates=topics.filter(topic=>topic.hits.length===fewest);
 }
 const oldest=Math.max(...candidates.map(topic=>topic.recent));
 const {cause:focus,improved}=pick(candidates.filter(topic=>topic.recent===oldest));
 const same=pairs.findIndex(([first,second])=>first===focus&&second===focus);
 const mixed=pairs.flatMap((pair,seed)=>seed!==last&&seed!==same&&pair.includes(focus)?[seed]:[]);
 const seed=reason==='review'||improved||same===last?pick(mixed):same;
 return {seed,reason,focus};
}
function draw(previous,random=Math.random){
 const exclude=Number.isInteger(previous)&&previous>=0&&previous<size;
 const n=Math.floor(random()*(exclude?size-1:size));
 return exclude&&n>=previous?n+1:n;
}
function review(step,answers){
 const [checkout,payments]=step.initial;
 const impact=checkout.http===false
  ?(payments.http===null?'source':payments.http===true?'checkout':'both')
  :(checkout.http===true&&payments.http===false?'payments':null);
 return {cause:answers.cause===step.fault,impact:impact!==null&&answers.impact===impact,prevention:answers.prevention===step.fault};
}
function start(seed,lang='en',now=Date.now){
 if(!Number.isInteger(seed)||seed<0||seed>=size)throw new RangeError('Invalid shift');
 const setup=['kubectl create namespace shop','kubectl run client -n shop --image=busybox:1.37 --restart=Never --command -- sleep infinity',
  ...services.flatMap(name=>[`kubectl create deployment ${name} -n shop --image=nginx:1.27 --replicas=2`,`kubectl expose deployment ${name} -n shop --port=80 --target-port=80`])];
 const session=LAB.session({seed:'sre-'+seed,task:{setup},lang,now});
 const {C,K}=session,started=now();
 C.imageMemory={nginx:'8Mi'};
 for(const name of services)C.usage['shop/'+name]={cpu:3,memory:8};
 const steps=pairs[seed].map((fault,i)=>({name:services[i],fault,checks:0,answer:null,at:null,protected:true}));
 let phase=0,truncated=false;
 const update=(kind,namespace,name,change)=>{
  const obj=C.get(kind,namespace,name);
  change(obj.spec);
  C.update(obj);
  C.settle();
 };
 const scale=(namespace,name,replicas)=>update('Deployment',namespace,name,spec=>{spec.replicas=replicas});
 function inject({name,fault}){
  if(fault==='scale')return scale('shop',name,0);
  if(fault==='dns')return scale('kube-system','coredns',0);
  if(['selector','port','combined'].includes(fault))return update('Service','shop',name,spec=>{
   if(fault!=='port')spec.selector={app:name+'-old'};
   if(fault!=='selector')spec.ports.find(p=>p.port===80).targetPort=8080;
  });
  if(fault==='policy'){
   C.create({apiVersion:'networking.k8s.io/v1',kind:'NetworkPolicy',metadata:{namespace:'shop',name:'block-'+name},
    spec:{podSelector:{matchLabels:{app:name}},policyTypes:['Ingress'],ingress:[]}});
   return;
  }
  if(fault==='pvc'){
   const claim=name+'-data',accessModes=['ReadWriteOnce'],storageClassName='';
   C.create({apiVersion:'v1',kind:'PersistentVolume',metadata:{name:'shop-'+claim},
    spec:{accessModes,storageClassName,capacity:{storage:'1Gi'},hostPath:{path:'/srv/shop/'+claim},
     claimRef:{namespace:'shop',name:claim}}});
   C.create({apiVersion:'v1',kind:'PersistentVolumeClaim',metadata:{namespace:'shop',name:claim},
    spec:{accessModes,storageClassName,volumeName:'shop-'+claim,resources:{requests:{storage:'1Gi'}}}});
  }
  scale('shop',name,0);
  update('Deployment','shop',name,spec=>{
   const pod=spec.template.spec,c=pod.containers[0];
   if(fault==='image')c.image='nginx:missing';
   if(fault==='crash')c.command=['sh','-c','exit 1'];
   if(fault==='oom')c.resources={...c.resources,limits:{...c.resources?.limits,memory:'1Mi'}};
   if(fault==='readiness')c.readinessProbe={httpGet:{path:'/',port:8080}};
   if(fault==='pvc'){
    pod.volumes=[...(pod.volumes||[]),{name:'data',persistentVolumeClaim:{claimName:name+'-missing'}}];
    c.volumeMounts=[...(c.volumeMounts||[]),{name:'data',mountPath:'/data'}];
   }
  });
  scale('shop',name,2);
 }
 function inspect(ignoreInjectedDNS=false){
  const q=session.query(),client=q.get('Pod','shop','client');
  let sources=client&&q.ready(client)?[client]:[];
  return services.map((name,index)=>{
   const d=q.get('Deployment','shop',name),svc=q.get('Service','shop',name);
   const ends=q.endpoints('shop',name);
   const pods=ends.filter(e=>{
    const owner=e.pod?.metadata.ownerReferences?.[0],rs=owner&&q.get('ReplicaSet','shop',owner.name);
    return d&&rs&&owner.uid===rs.metadata.uid&&rs.metadata.ownerReferences?.[0]?.uid===d.metadata.uid&&q.ready(e.pod)&&e.port===80;
   }).map(e=>e.pod);
   const ready=d?.status?.availableReplicas||0;
   const host=ignoreInjectedDNS?svc?.spec.clusterIP:name;
   const http=sources.length?!!host&&sources.every(p=>K.fetch(p,'http://'+host).ok):null;
   const pod=d?.spec.template.spec;
   const fault=index<=phase?steps[index].fault:null;
   const claim=name+'-data';
   const mountValid=spec=>spec.volumes?.some(v=>v.name==='data'&&v.persistentVolumeClaim?.claimName===claim)&&
    spec.containers[0].volumeMounts?.some(m=>m.name==='data'&&m.mountPath==='/data');
   const probeValid=spec=>{
    const get=spec.containers[0].readinessProbe?.httpGet;
    return get?.port===80&&get.path==='/'&&get.scheme==='HTTP';
   };
   // A meta compartilhada pertence à etapa ativa, sem penalizar o serviço vizinho.
   const checkDNS=index===Math.min(phase,steps.length-1);
   const coredns=checkDNS&&q.get('Deployment','kube-system','coredns');
   const healthy=!!(pod&&svc&&q.rolled('shop',name,2)&&pod.containers[0].image==='nginx:1.27'&&!pod.containers[0].command?.length&&
    svc.spec.selector?.app===name&&svc.spec.ports.some(p=>p.port===80&&p.targetPort===80&&p.protocol==='TCP')&&
    ends.length===2&&new Set(pods.map(p=>p.metadata.uid)).size===2&&
    (fault!=='readiness'||probeValid(pod)&&pods.every(p=>probeValid(p.spec)))&&
    (fault!=='pvc'||q.get('PersistentVolumeClaim','shop',claim)?.status?.phase==='Bound'&&
     mountValid(pod)&&pods.every(p=>mountValid(p.spec)))&&
    (!checkDNS||coredns&&q.rolled('kube-system','coredns',2)));
   // A saída do checkout parte dos Pods, mesmo quando o Service de entrada está quebrado.
   const selected=q.pods('shop',{app:name}),running=selected.filter(q.ready);
   if(name==='checkout')sources=running;
   return {name,ready,pods:selected.length,availablePods:running.length,endpoints:ends.length,http,healthy};
  });
 }
 function sample(action='',failed=false){
  const rows=inspect();
  if(phase<steps.length){
   record(failed?'error':'sample',rows,operations.has(action)?action:'');
   const dnsOutage=steps[phase].fault==='dns'&&C.dns()===null;
   const other=(dnsOutage?inspect(true):rows)[1-phase];
   if(!other.healthy||other.http===false)steps[phase].protected=false;
  }
  return rows;
 }
 const elapsed=()=>Math.max(0,Math.floor((now()-started)/1000));
 const events=[],operations=new Set(['scale','patch','apply','replace','edit','delete','create','rollout','set','label','save']);
 function record(type,rows,action=''){
  const step=steps[phase],before=step.last,changes=[];
  if(before)rows.forEach((r,i)=>{
   for(const key of ['ready','pods','availablePods','endpoints','http','healthy']){
    if(r[key]!==before[i][key])changes.push({name:r.name,key,from:before[i][key],to:r[key]});
   }
  });
  step.last=rows;
  const at=elapsed();
  if(type==='alert'){
   step.initial=rows;
   step.started=at;
  }
  if(type==='sample'&&!changes.length&&!action)return;
  events.push({type,action,phase,at,changes});
  if(events.length>80){events.shift();truncated=true}
 }
 function observe(line,result){
  const verb=/^\s*(?:kubectl|k)\s+([a-z]+)\b/.exec(line)?.[1];
  return sample(result?.editor?'':verb,!!result?.err);
 }
 function alert(){
  inject(steps[phase]);
  record('alert',inspect());
 }
 function isPartial(rows){return rows.every(r=>r.http===true)&&rows.some(r=>!r.healthy)}
 function verify(answer){
  const step=steps[phase];
  if(!step||!faults.includes(answer))return false;
  step.answer??=answer;step.checks++;
  const rows=sample(),ok=rows.every(r=>r.healthy&&r.http);
  record(ok?'recovered':'pending',rows);
  if(!ok){
   if(isPartial(rows))step.partial??={at:elapsed(),rows};
   return false;
  }
  step.at=elapsed();
  phase++;
  if(steps[phase])alert();
  return true;
 }
 alert();
 return {session,seed,steps,elapsed,sample,observe,events,isPartial,verify,get truncated(){return truncated},get phase(){return phase}};
}
LAB.oncall={draw,start,review,history,reinforce,previous,adapt,historyLimit,pairs};
})();
