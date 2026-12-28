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
  const {at,seed,timed,seconds,points,hits,adaptive,investigation}=entry;
  if(!Number.isSafeInteger(at)||at<0||at>8.64e15||
   !Number.isInteger(seed)||seed<0||seed>=size||typeof timed!=='boolean'||
   !Number.isSafeInteger(seconds)||seconds<0||!Number.isInteger(points)||points<0||points>6||
   !Array.isArray(hits)||hits.length!==2||typeof hits[0]!=='boolean'||typeof hits[1]!=='boolean'||
   (Object.hasOwn(entry,'adaptive')&&adaptive!==true)||
   (Object.hasOwn(entry,'investigation')&&investigation!==true))continue;
  records.push({at,seed,timed,seconds,points,hits:[hits[0],hits[1]],...(adaptive===true?{adaptive:true}:{}),...(investigation===true?{investigation:true}:{})});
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
 return records.find(record=>record.seed===entry.seed&&record.timed===entry.timed&&record.adaptive===entry.adaptive&&record.investigation===entry.investigation);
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
const references={
 scale:{
  pt:['Confira as réplicas desejadas e disponíveis do Deployment.','Restaure duas réplicas desejadas.','Confirme duas réplicas disponíveis, dois endpoints e HTTP funcionando.'],
  en:['Check the Deployment’s desired and available replica counts.','Restore the desired count to two.','Verify two available replicas, two endpoints, and a successful HTTP response.']
 },
 selector:{
  pt:['Compare o seletor do Service com os rótulos dos Pods prontos.','Ajuste o seletor para corresponder ao rótulo app do Deployment.','Confirme dois endpoints dos Pods do Deployment e HTTP funcionando.'],
  en:['Compare the Service selector with the labels on ready Pods.','Match the selector to the Deployment’s app label.','Verify two endpoints backed by the Deployment’s Pods and a successful HTTP response.']
 },
 port:{
  pt:['Compare a porta de destino do Service com a porta do processo nos Pods.','Ajuste a porta de destino para 80, mantendo a porta 80/TCP do Service.','Confirme dois endpoints na porta 80 e HTTP funcionando.'],
  en:['Compare the Service target port with the port the process listens on.','Set the target port to 80 and keep the Service on TCP port 80.','Verify two endpoints on port 80 and a successful HTTP response.']
 },
 image:{
  pt:['Procure nos eventos dos Pods falhas ao baixar a imagem.','Restaure a imagem nginx:1.27 no Deployment.','Confirme o rollout com duas réplicas disponíveis e HTTP funcionando.'],
  en:['Check Pod events for image pull failures.','Restore the nginx:1.27 image in the Deployment.','Verify the rollout has two available replicas and HTTP succeeds.']
 },
 crash:{
  pt:['Confira o motivo dos reinícios e o comando configurado no contêiner.','Retire a sobrescrita do comando para restaurar a inicialização padrão.','Confirme o rollout com duas réplicas disponíveis e HTTP funcionando.'],
  en:['Check the restart reason and the container’s configured command.','Remove the command override to restore the default startup.','Verify the rollout has two available replicas and HTTP succeeds.']
 },
 oom:{
  pt:['Procure OOMKilled nos Pods e compare o limite de memória com o consumo.','Ajuste o limite de memória para permitir o consumo simulado de 8 MiB.','Confirme duas réplicas disponíveis e HTTP funcionando.'],
  en:['Look for OOMKilled in Pod status and compare the memory limit with usage.','Adjust the memory limit to allow the simulated usage of 8 MiB.','Verify two available replicas and a successful HTTP response.']
 },
 readiness:{
  pt:['Compare a sonda de prontidão com o endereço servido pelo contêiner.','Configure a sonda para usar HTTP GET no caminho / e na porta 80.','Confirme a sonda nos dois Pods prontos e HTTP funcionando pelo Service.'],
  en:['Compare the readiness probe with the address the container serves.','Set the probe to use HTTP GET on path / and port 80.','Verify the probe on both ready Pods and HTTP through the Service.']
 },
 policy:{
  pt:['Confira quais políticas de ingresso selecionam os Pods de destino.','Permita o tráfego necessário na porta 80 a partir da origem da sonda.','Confirme HTTP a partir do cliente para checkout ou dos Pods de checkout para payments.'],
  en:['Check which ingress policies select the destination Pods.','Allow the required traffic on port 80 from the probe’s source.','Verify HTTP from the client to checkout or from the checkout Pods to payments.']
 },
 pvc:{
  pt:['Compare o claim referenciado pelos Pods pendentes com o PVC vinculado do serviço.','Aponte o volume data para o claim correto e mantenha a montagem em /data.','Confirme o PVC vinculado, a montagem nos dois Pods prontos e HTTP funcionando.'],
  en:['Compare the claim referenced by pending Pods with the service’s bound PVC.','Point the data volume to the correct claim and keep the mount at /data.','Verify the PVC is bound, both ready Pods mount it, and HTTP succeeds.']
 },
 dns:{
  pt:['Compare o acesso por nome e por IP do Service e confira o CoreDNS.','Restaure duas réplicas do CoreDNS.','Confirme duas réplicas disponíveis e teste HTTP por nome nos dois fluxos.'],
  en:['Compare access by Service name and IP, and check CoreDNS.','Restore two CoreDNS replicas.','Verify two available replicas and test HTTP by name on both paths.']
 },
 combined:{
  pt:['Compare o seletor com os rótulos dos Pods e a porta de destino com a porta do processo.','Corrija o seletor do Service e ajuste a porta de destino para 80.','Confirme dois endpoints na porta 80 e HTTP funcionando pelo Service.'],
  en:['Compare the selector with the Pod labels and the target port with the listening port.','Fix the Service selector and set the target port to 80.','Verify two endpoints on port 80 and a successful HTTP response through the Service.']
 }
};
function reference(fault,lang='en'){
 return faults.includes(fault)?[...references[fault][lang==='pt'?'pt':'en']]:[];
}
function review(step,answers){
 const [checkout,payments]=step.initial;
 const impact=checkout.http===false
  ?(payments.http===null?'source':payments.http===true?'checkout':'both')
  :(checkout.http===true&&payments.http===false?'payments':
   step.dynamic&&step.fault==='oom'&&checkout.http===true&&payments.http===true?'risk':null);
 return {cause:answers.cause===step.fault,impact:impact!==null&&answers.impact===impact,prevention:answers.prevention===step.fault};
}
const dynamicSeed=pairs.findIndex(([first,second])=>first==='oom'&&second==='policy');
const dynamicLoad=[{rps:40,memory:[8,6]},{rps:80,memory:[14,10]},{rps:120,memory:[24,18]}];
function start(seed,lang='en',now=Date.now){
 return startShift(seed,lang,now);
}
function startDynamic(lang='en',now=Date.now){
 return startShift(dynamicSeed,lang,now,true);
}
function startShift(seed,lang,now,dynamic=false){
 if(!Number.isInteger(seed)||seed<0||seed>=size)throw new RangeError('Invalid shift');
 const setup=['kubectl create namespace shop','kubectl run client -n shop --image=busybox:1.37 --restart=Never --command -- sleep infinity',
  ...services.flatMap(name=>[`kubectl create deployment ${name} -n shop --image=nginx:1.27 --replicas=2`,`kubectl expose deployment ${name} -n shop --port=80 --target-port=80`])];
 const session=LAB.session({seed:'sre-'+seed,task:{setup},lang,now});
 const {C,K}=session,started=now();
 C.imageMemory={nginx:'8Mi'};
 for(const name of services)C.usage['shop/'+name]={cpu:3,memory:8};
 const steps=pairs[seed].map((fault,i)=>({name:services[i],fault,checks:0,answer:null,at:null,protected:true}));
 let phase=0,truncated=false;
 let round=0,hotPod,temporaryPolicy;
 const traffic=()=>dynamicLoad[phase===0?round:2];
 const load=()=>({round,rps:traffic().rps,memory:traffic().memory[0]});
 if(dynamic){
  for(const step of steps)step.dynamic=true;
  const checkout=p=>p.metadata.namespace==='shop'&&p.metadata.labels?.app==='checkout';
  const memory=p=>{
   const pods=C.list('Pod','shop').filter(checkout);
   if(!pods.some(pod=>pod.metadata.uid===hotPod))hotPod=pods[0]?.metadata.uid;
   return traffic().memory[p.metadata.uid===hotPod?0:1];
  };
  const use=C.use;
  C.memoryForPod=(p,c)=>checkout(p)&&c===p.spec.containers[0]?`${memory(p)}Mi`:undefined;
  C.use=p=>checkout(p)?{...use(p),memory:memory(p)}:use(p);
 }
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
   if(fault==='oom')c.resources={...c.resources,limits:{...c.resources?.limits,memory:dynamic?'10Mi':'1Mi'}};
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
  // Cada coluna precisa continuar legível mesmo após o descarte do evento anterior.
  const readings=rows.map(({name,http,ready,availablePods,pods,endpoints})=>
   ({name,http,ready,availablePods,pods,endpoints}));
  events.push({type,action,phase,at,changes,rows:readings,...(dynamic?{load:load()}:{})});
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
 function advance(){
  if(phase>=steps.length||round===2)return inspect();
  round++;
  if(phase===1){
   if(round===1){
    temporaryPolicy=C.create({apiVersion:'networking.k8s.io/v1',kind:'NetworkPolicy',
     metadata:{namespace:'shop',generateName:'allow-payments-temporary-'},
     spec:{podSelector:{matchLabels:{app:'payments'}},policyTypes:['Ingress'],
      ingress:[{from:[{podSelector:{matchLabels:{app:'checkout'}}}],ports:[{port:80,protocol:'TCP'}]}]}}).metadata;
   }else{
    const policy=C.get('NetworkPolicy','shop',temporaryPolicy.name);
    // A exceção expira mesmo se anotada. Não apague uma substituição criada pelo aluno.
    if(policy?.metadata.uid===temporaryPolicy.uid){
     C.remove('NetworkPolicy','shop',temporaryPolicy.name);
    }
   }
  }
  C.settle();
  const rows=inspect();
  record('round',rows);
  return rows;
 }
 function isPartial(rows){return rows.every(r=>r.http===true)&&rows.some(r=>!r.healthy)}
 function verify(answer){
  const step=steps[phase];
  if(!step||!faults.includes(answer)||(dynamic&&round<2))return false;
  step.answer??=answer;step.checks++;
  const rows=sample(),ok=rows.every(r=>r.healthy&&r.http);
  record(ok?'recovered':'pending',rows);
  if(!ok){
   if(isPartial(rows))step.partial??={at:elapsed(),rows};
   return false;
  }
  step.at=elapsed();
  phase++;
  if(steps[phase]){
   round=0;
   alert();
  }
  return true;
 }
 alert();
 const run={session,seed,steps,elapsed,sample,observe,events,isPartial,verify,get truncated(){return truncated},get phase(){return phase}};
 if(dynamic)Object.defineProperties(run,{
  advance:{value:advance,enumerable:true},
  round:{get:()=>round,enumerable:true},
  load:{get:load,enumerable:true}
 });
 return run;
}
LAB.oncall={draw,start,startDynamic,review,reference,history,reinforce,previous,adapt,historyLimit,pairs};
})();
