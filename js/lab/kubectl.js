/* Kubernetes Visual — js/lab/kubectl.js (ADR-043)
   kubectl do laboratório prático, sobre js/lab/cluster.js. Tabelas, geradores e erros seguem o kubectl v1.37 e são
   comparados com ele em tests/unit/lab-official.json. Um subcomando que não existe aqui avisa que não é simulado. */
(function(){
'use strict';
const LAB=window.K8SLAB,{clone,qty,showQty,byKind,KINDS,ApiError,matches,sortKeys}=LAB;
class Usage extends Error{}
// Tipos que o API server v1.37 conhece e o laboratório não simula. Valem em regras de RBAC e em api-resources.
const OTHERS='bindings||v1|1|Binding;componentstatuses|cs|v1|0|ComponentStatus;podtemplates||v1|1|PodTemplate;replicationcontrollers|rc|v1|1|ReplicationController;mutatingadmissionpolicies||admissionregistration.k8s.io/v1|0|MutatingAdmissionPolicy;mutatingadmissionpolicybindings||admissionregistration.k8s.io/v1|0|MutatingAdmissionPolicyBinding;mutatingwebhookconfigurations||admissionregistration.k8s.io/v1|0|MutatingWebhookConfiguration;validatingadmissionpolicies||admissionregistration.k8s.io/v1|0|ValidatingAdmissionPolicy;validatingadmissionpolicybindings||admissionregistration.k8s.io/v1|0|ValidatingAdmissionPolicyBinding;validatingwebhookconfigurations||admissionregistration.k8s.io/v1|0|ValidatingWebhookConfiguration;customresourcedefinitions|crd,crds|apiextensions.k8s.io/v1|0|CustomResourceDefinition;apiservices||apiregistration.k8s.io/v1|0|APIService;controllerrevisions||apps/v1|1|ControllerRevision;selfsubjectreviews||authentication.k8s.io/v1|0|SelfSubjectReview;tokenreviews||authentication.k8s.io/v1|0|TokenReview;localsubjectaccessreviews||authorization.k8s.io/v1|1|LocalSubjectAccessReview;selfsubjectaccessreviews||authorization.k8s.io/v1|0|SelfSubjectAccessReview;selfsubjectrulesreviews||authorization.k8s.io/v1|0|SelfSubjectRulesReview;subjectaccessreviews||authorization.k8s.io/v1|0|SubjectAccessReview;certificatesigningrequests|csr|certificates.k8s.io/v1|0|CertificateSigningRequest;clustertrustbundles||certificates.k8s.io/v1|0|ClusterTrustBundle;podcertificaterequests||certificates.k8s.io/v1|1|PodCertificateRequest;leases||coordination.k8s.io/v1|1|Lease;flowschemas||flowcontrol.apiserver.k8s.io/v1|0|FlowSchema;prioritylevelconfigurations||flowcontrol.apiserver.k8s.io/v1|0|PriorityLevelConfiguration;ipaddresses|ip|networking.k8s.io/v1|0|IPAddress;servicecidrs||networking.k8s.io/v1|0|ServiceCIDR;deviceclasses||resource.k8s.io/v1|0|DeviceClass;devicetaintrules||resource.k8s.io/v1|0|DeviceTaintRule;resourceclaims||resource.k8s.io/v1|1|ResourceClaim;resourceclaimtemplates||resource.k8s.io/v1|1|ResourceClaimTemplate;resourceslices||resource.k8s.io/v1|0|ResourceSlice;csidrivers||storage.k8s.io/v1|0|CSIDriver;csinodes||storage.k8s.io/v1|0|CSINode;csistoragecapacities||storage.k8s.io/v1|1|CSIStorageCapacity;volumeattachments||storage.k8s.io/v1|0|VolumeAttachment;volumeattributesclasses|vac|storage.k8s.io/v1|0|VolumeAttributesClass;storageversionmigrations||storagemigration.k8s.io/v1|0|StorageVersionMigration'.split(';').map(l=>{const [plural,short,apiVersion,ns,kind]=l.split('|');return{plural,short,apiVersion,group:apiVersion.includes('/')?apiVersion.split('/')[0]:'',namespaced:ns==='1',kind,names:[plural,kind.toLowerCase(),...short.split(',').filter(Boolean)]}});
const other=w=>{const [n,...g]=String(w).toLowerCase().split('.');return OTHERS.find(k=>k.names.includes(n)&&(!g.length||k.group===g.join('.')))};
const fail=m=>{throw new Usage(m)};
const Y=()=>globalThis.jsyaml;
/* Leitura com as regras do go-yaml (YAML 1.1): yes, no, on, off, y e n sem aspas são booleanos e 0400 é octal. */
let SCHEMA;
const schema=()=>{const y=Y(),int=y.intCoreTag;return SCHEMA||=y.CORE_SCHEMA.withTags(y.boolYaml11Tag,y.mergeTag,{...int,resolve:(t,...r)=>/^[-+]?0[0-7_]+$/.test(t)?parseInt(t.replace(/_/g,''),8):/^[-+]?[1-9][\d_]*$/.test(t)?+t.replace(/_/g,''):int.resolve(t,...r)})};
/* YAML como o kubectl escreve: aspas, blocos e quebra em 80 colunas seguem o go-yaml, que o js-yaml não reproduz. */
const TYPED=/^(?:~|null|Null|NULL|y|Y|yes|Yes|YES|n|N|no|No|NO|on|On|ON|off|Off|OFF|true|True|TRUE|false|False|FALSE|[-+]?(?:0b[01_]+|0o?[0-7_]+|0x[\da-fA-F_]+|\d[\d_]*|\d[\d_]*(?::[0-5]?\d)+(?:\.[\d_]*)?|(?:\d[\d_]*)?\.\d[\d_]*(?:[eE][-+]?\d+)?|\d[\d_]*\.?(?:[eE][-+]?\d+)?|\.(?:inf|Inf|INF))|\.(?:nan|NaN|NAN)|\d{4}-\d\d?-\d\d?(?:[Tt ].*\d.*)?)$/;
function scalar(v,pad,col,key){
 if(v===null||v===undefined)return'null';
 if(typeof v!=='string')return String(v);
 const special=/[^\n\x20-\x7e\x85\xa0-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u.test(v)||/ \n/.test(v),quote=()=>{const t=JSON.stringify(v);return t.replace(/\\u([0-9a-f]{4})/g,(m,h)=>h.startsWith('00')?'\\x'+h.slice(2).toUpperCase():m)};
 const fold=(text,edge)=>{let out='',at=col;for(let i=0;i<text.length;i++){const c=text[i];if(c===' '&&at>80&&text[i-1]!==' '&&text[i+1]!==' '&&i>0&&(!edge||i<text.length-1)&&!key){out+='\n'+pad;at=pad.length;continue}out+=c;at++}return out};
 if(v===''||TYPED.test(v))return quote();
 if(v.includes('\n')){
  if(key||special||/ $/.test(v))return quote();
  const body=v.replace(/\n+$/,''),end=v.length-body.length;
  return'|'+(/^[ \n]/.test(v)?'2':'')+(end===0?'-':end>1?'+':'')+'\n'+(body+'\n'.repeat(Math.max(0,end-1))).split('\n').map(l=>l&&pad+l).join('\n');
 }
 if(special)return quote();
 if(/^[#,[\]{}&*!|>'"%@`]|^[-?:](?: |$)|: |:$| #|^ | $|^---|^\.\.\./.test(v))return"'"+fold(v.replace(/'/g,"''"),true)+"'";
 return fold(v);
}
function lines_(v,pad){
 if(Array.isArray(v))return v.map(x=>{if(x&&typeof x==='object'&&Object.keys(x).length){const b=lines_(x,pad+'  ');return pad+'- '+b.slice(pad.length+2)}return pad+'- '+leaf(x,pad+'  ',pad.length+2)}).join('\n');
 return Object.keys(v).sort().map(k=>{const x=v[k],name=pad+scalar(k,'',0,true)+':';if(x&&typeof x==='object'&&Object.keys(x).length)return name+'\n'+lines_(x,Array.isArray(x)?pad:pad+'  ');return name+' '+leaf(x,pad+'  ',name.length+1)}).join('\n');
}
const leaf=(x,pad,col)=>Array.isArray(x)?'[]':x&&typeof x==='object'?'{}':scalar(x,pad,col);
const dump=o=>o&&typeof o==='object'&&Object.keys(o).length?lines_(JSON.parse(JSON.stringify(o)),''):leaf(o,'',0);
LAB.dump=dump;
/** Opções de um comando do kubectl, lidas da ajuda oficial. option(nome): existe em algum comando. */
const optionsIn=text=>[...text.matchAll(/^    (?:-\w, )?--([\w-]+)=/gm)].map(m=>m[1]);
LAB.options=key=>(LAB.help?.commands[key]||[]).flatMap(i=>optionsIn(LAB.help.parts[i]));
LAB.option=name=>!!LAB.help?.parts.some(p=>optionsIn(p).includes(name));

/* ---------- argumentos ---------- */
const VALUE='kustomize namespace output selector filename image replicas port target-port name type labels env from-literal from-file from-env-file verb resource resource-name role clusterrole serviceaccount user group rule class schedule restart dry-run cascade grace-period timeout for tail container patch as as-group min max cpu cpu-percent requests limits containers from external-name tcp node-port clusterip cluster-ip protocol sort-by field-selector to-revision revision subresource context current-replicas default-backend annotation hard server-side field-manager min-available max-unavailable value description since show-kind-x type-x overrides override-type template key cert docker-username docker-password docker-server docker-email duration audience load-balancer-ip kubeconfig keys pod-selector'.split(' ');
const BOOL='all-namespaces no-headers show-labels watch force overwrite all ignore-not-found ignore-daemonsets delete-emptydir-data local command stdin tty rm quiet previous follow help expose record list save-config append-hash wait recursive show-kind containers-x client short windows-line-endings current minify raw flatten disable-eviction save server-print attach now timestamps edit all-containers prefix'.split(' ');
const SHORT={n:'namespace',o:'output',l:'selector',f:'filename',c:'container',A:'all-namespaces',w:'watch',i:'stdin',t:'tty',p:'previous',e:'env',h:'help',R:'recursive',q:'quiet',k:'kustomize'};
function parse(words){
 const pos=[],F={},rest=words.indexOf('--'),tail=rest<0?null:words.slice(rest+1),list=rest<0?words:words.slice(0,rest);
 const put=(k,v)=>{(F[k]=F[k]||[]).push(v)};
 for(let i=0;i<list.length;i++){
  const w=list[i];let m;
  if(m=/^--([\w-]+)(?:=([\s\S]*))?$/.exec(w)){
   const [,k,v]=m;
   if(k==='dry-run'&&v===undefined){put(k,'unchanged');continue}
   if(BOOL.includes(k)){put(k,v===undefined?'true':v);continue}
   if(!VALUE.includes(k)&&LAB.option(k))throw new Usage((LAB.pt?'Este laboratório não simula a opção --':'Not simulated in this lab: option --')+k);
   if(!VALUE.includes(k))fail(`error: unknown flag: --${k}\nSee 'kubectl ${pos[0]||''} --help' for usage.`);
   if(v!==undefined)put(k,v);else if(++i<list.length)put(k,list[i]);else fail(`error: flag needs an argument: --${k}\nSee 'kubectl ${pos[0]||''} --help' for usage.`);
  }else if(w.length>1&&w[0]==='-'&&!/^-\d/.test(w)){
   for(let j=1;j<w.length;j++){
    let k=SHORT[w[j]];
    if(pos[0]==='logs'&&w[j]==='f')k='follow';if(pos[0]==='patch'&&w[j]==='p')k='patch';if(pos[0]==='run'&&w[j]==='l')k='labels';
    if(!k)fail(`error: unknown shorthand flag: '${w[j]}' in ${w}\nSee 'kubectl ${pos[0]||''} --help' for usage.`);
    if(BOOL.includes(k)){put(k,'true');continue}
    const v=w.slice(j+1).replace(/^=/,'');
    if(v)put(k,v);else if(++i<list.length)put(k,list[i]);else fail(`error: flag needs an argument: '${w[j]}' in ${w}\nSee 'kubectl ${pos[0]||''} --help' for usage.`);
    break;
   }
  }else pos.push(w);
 }
 return{pos,F,tail,one:(k,d)=>F[k]?F[k].at(-1):d,on:k=>F[k]?.at(-1)==='true',many:k=>(F[k]||[]).flatMap(v=>v.split(',')).filter(Boolean)};
}
/** Seletor de rótulos: a=b, a!=b, a in (x,y), a, !a. */
function selector(text){
 const out=[];
 for(const part of text.split(/,(?![^(]*\))/).map(x=>x.trim()).filter(Boolean)){
  let m;
  if(m=/^([^\s=!]+)\s*(=|==|!=)\s*([^\s=]*)$/.exec(part))out.push({key:m[1],operator:m[2]==='!='?'NotIn':'In',values:[m[3]]});
  else if(m=/^(\S+)\s+(in|notin)\s+\(([^)]*)\)$/.exec(part))out.push({key:m[1],operator:m[2]==='in'?'In':'NotIn',values:m[3].split(',').map(x=>x.trim())});
  else if(m=/^(!?)([\w./-]+)$/.exec(part))out.push({key:m[2],operator:m[1]?'DoesNotExist':'Exists'});
  else fail(`error: unable to parse requirement: found '${part}'`);
 }
 return{matchExpressions:out};
}

/* ---------- tabelas ---------- */
function age(ms){
 const s=Math.max(0,Math.floor(ms/1000)),m=Math.floor(s/60),h=Math.floor(m/60),d=Math.floor(h/24),two=(a,A,b,B)=>b?a+A+b+B:a+A;
 if(s<120)return s+'s';if(m<10)return two(m,'m',s%60,'s');if(m<180)return m+'m';if(h<8)return two(h,'h',m%60,'m');if(h<48)return h+'h';
 if(d<8)return two(d,'d',h%24,'h');if(d<730)return d+'d';return Math.floor(d/365)+'y';
}
function table(head,rows,noHeaders){
 const all=(noHeaders?[]:[head]).concat(rows.map(r=>r.map(v=>String(v??'<none>')))),w=head.map((_,i)=>Math.max(...all.map(r=>r[i].length))+3);
 return all.map(r=>r.map((v,i)=>i===r.length-1?v:v.padEnd(w[i])).join('')).join('\n');
}
const labelText=l=>Object.keys(l||{}).length?Object.keys(l).sort().map(k=>k+'='+l[k]).join(','):'<none>';
const reqText=e=>e.operator==='In'?`${e.key} in (${e.values.slice().sort().join(',')})`:e.operator==='NotIn'?`${e.key} notin (${e.values.slice().sort().join(',')})`:e.operator==='Exists'?e.key:'!'+e.key;
const selText=s=>!s?'<none>':[...Object.entries(s.matchLabels||{}).map(([k,v])=>[k,k+'='+v]),...(s.matchExpressions||[]).map(e=>[e.key,reqText(e)])].sort((a,b)=>a[0]<b[0]?-1:1).map(x=>x[1]).join(',')||'<none>';
const dur=(a,b)=>age(Date.parse(b)-Date.parse(a));

window.K8SLAB.kubectl=function(C,{lang='en',context={}}={}){
 const A=o=>age(C.now()-Date.parse(o.metadata.creationTimestamp)),pt=()=>lang==='pt';
 // Um tipo que vem de CRD só existe depois de instalado.
 const here=k=>k&&(!k.crd||C.gatewayAPI)?k:undefined,kindOf=w=>here(LAB.kindOf(w));
 const ctx={namespace:'default',name:'kubernetes-admin@kubernetes',...context};
 function podRow(p){
  const s=p.status||{},cs=s.containerStatuses||[],inits=s.initContainerStatuses||[];let why=s.phase||'Pending',ready=cs.filter(x=>x.ready).length,restarts=0,last='';
  const total=p.spec.containers.length+(p.spec.initContainers||[]).filter(c=>c.restartPolicy==='Always').length;
  const back=x=>{restarts+=x.restartCount;if(x.restartCount&&x.lastState?.terminated)last=x.lastState.terminated.finishedAt};
  let initing=false;
  for(const [i,x] of inits.entries()){
   const side=p.spec.initContainers[i].restartPolicy==='Always';
   if(side&&x.started){if(x.ready)ready++;back(x);continue}
   if(x.state.terminated?.exitCode===0)continue;
   why=x.state.terminated?'Init:'+x.state.terminated.reason:x.state.waiting?.reason&&x.state.waiting.reason!=='PodInitializing'?'Init:'+x.state.waiting.reason:`Init:${i}/${inits.length}`;back(x);initing=true;break;
  }
  if(!initing){for(const x of cs.slice().reverse()){back(x);if(x.state.waiting?.reason)why=x.state.waiting.reason;else if(x.state.terminated)why=x.state.terminated.reason||'Error'}
   if(why==='Completed'&&cs.some(x=>x.state.running))why=C.podReady(p)?'Running':'NotReady'}
  return{ready:ready+'/'+total,why,restarts:restarts&&last?`${restarts} (${age(C.now()-Date.parse(last))} ago)`:String(restarts)};
 }
 const nodeStatus=n=>{const r=n.status?.conditions?.find(c=>c.type==='Ready');return(r?.status==='True'?'Ready':'NotReady')+(n.spec.unschedulable?',SchedulingDisabled':'')};
 const images=t=>[t.spec.containers.map(c=>c.name).join(','),t.spec.containers.map(c=>c.image).join(',')];
 const svcPorts=s=>(s.spec.ports||[]).map(p=>p.port+(p.nodePort?':'+p.nodePort:'')+'/'+p.protocol).join(',')||'<none>';
 const modes=l=>(l||[]).map(m=>({ReadWriteOnce:'RWO',ReadOnlyMany:'ROX',ReadWriteMany:'RWX',ReadWriteOncePod:'RWOP'}[m])).join(',');
 const refText=r=>r.apiGroup&&`${r.kind}/${r.name}`;
 const subjects=(b,k)=>(b.subjects||[]).filter(x=>x.kind===k).map(x=>k==='ServiceAccount'?(x.namespace||'')+'/'+x.name:x.name).join(', ');
 const jobStatus=j=>{const c=j.status?.conditions||[];return c.some(x=>x.type==='Complete')?'Complete':c.some(x=>x.type==='Failed')?'Failed':j.spec.suspend?'Suspended':'Running'};
 const metric=h=>{const cur=h.status?.currentMetrics;return(h.spec.metrics||[]).map((m,i)=>m.type==='Resource'&&m.resource.target.type==='Utilization'?`${m.resource.name}: ${cur?.[i]?cur[i].resource.current.averageUtilization+'%':'<unknown>'}/${m.resource.target.averageUtilization}%`:m.type==='Resource'?`${m.resource.name}: <unknown>/${m.resource.target.averageValue}`:'<unknown>').join(', ')||'<none>'};
 const condition=(o,type)=>o.status?.conditions?.find(c=>c.type===type)?.status||'';
 // [colunas, linha, colunas do -o wide, linha do -o wide]
 const T={
  Pod:['NAME READY STATUS RESTARTS AGE',p=>{const r=podRow(p);return[p.metadata.name,r.ready,r.why,r.restarts,A(p)]},'IP|NODE|NOMINATED NODE|READINESS GATES',p=>[p.status?.podIP||'<none>',p.spec.nodeName||'<none>','<none>','<none>']],
  Service:['NAME|TYPE|CLUSTER-IP|EXTERNAL-IP|PORT(S)|AGE',s=>[s.metadata.name,s.spec.type,s.spec.clusterIP||'<none>',s.spec.type==='LoadBalancer'?s.status?.loadBalancer?.ingress?.[0]?.ip||'<pending>':s.spec.type==='ExternalName'?s.spec.externalName:s.spec.externalIPs?.join(',')||'<none>',svcPorts(s),A(s)],'SELECTOR',s=>[labelText(s.spec.selector)]],
  ConfigMap:['NAME DATA AGE',c=>[c.metadata.name,Object.keys({...c.data,...c.binaryData}).length,A(c)]],
  Secret:['NAME TYPE DATA AGE',c=>[c.metadata.name,c.type,Object.keys(c.data||{}).length,A(c)]],
  ServiceAccount:['NAME AGE',c=>[c.metadata.name,A(c)]],
  Namespace:['NAME STATUS AGE',c=>[c.metadata.name,c.status.phase,A(c)]],
  Node:['NAME STATUS ROLES AGE VERSION',n=>[n.metadata.name,nodeStatus(n),Object.keys(n.metadata.labels||{}).filter(k=>k.startsWith('node-role.kubernetes.io/')).map(k=>k.split('/')[1]).join(',')||'<none>',A(n),n.status.nodeInfo.kubeletVersion],'INTERNAL-IP|EXTERNAL-IP|OS-IMAGE|KERNEL-VERSION|CONTAINER-RUNTIME',n=>[n.status.addresses.find(x=>x.type==='InternalIP').address,'<none>',n.status.nodeInfo.osImage,n.status.nodeInfo.kernelVersion,n.status.nodeInfo.containerRuntimeVersion]],
  PersistentVolume:['NAME|CAPACITY|ACCESS MODES|RECLAIM POLICY|STATUS|CLAIM|STORAGECLASS|VOLUMEATTRIBUTESCLASS|REASON|AGE',v=>[v.metadata.name,v.spec.capacity.storage,modes(v.spec.accessModes),v.spec.persistentVolumeReclaimPolicy,v.metadata.deletionTimestamp?'Terminating':v.status?.phase||'Pending',v.spec.claimRef?v.spec.claimRef.namespace+'/'+v.spec.claimRef.name:'',v.spec.storageClassName||'','<unset>','',A(v)],'VOLUMEMODE',v=>[v.spec.volumeMode]],
  PersistentVolumeClaim:['NAME|STATUS|VOLUME|CAPACITY|ACCESS MODES|STORAGECLASS|VOLUMEATTRIBUTESCLASS|AGE',v=>[v.metadata.name,v.metadata.deletionTimestamp?'Terminating':v.status?.phase||'Pending',v.spec.volumeName||'',v.spec.volumeName?v.status.capacity?.storage||'0':'',v.spec.volumeName?modes(v.status.accessModes):'',v.spec.storageClassName??'','<unset>',A(v)],'VOLUMEMODE',v=>[v.spec.volumeMode]],
  Event:['LAST SEEN|TYPE|REASON|OBJECT|MESSAGE',e=>[age(C.now()-Date.parse(e.lastTimestamp)),e.type,e.reason,e.involvedObject.kind.toLowerCase()+'/'+e.involvedObject.name,e.message]],
  ResourceQuota:['NAME REQUEST LIMIT AGE',q=>{const f=l=>Object.keys(q.spec.hard||{}).sort().filter(r=>/^limits\./.test(r)===l).map(r=>`${r}: ${q.status?.used?.[r]??0}/${q.spec.hard[r]}`).join(', ');return[q.metadata.name,f(false),f(true),A(q)]}],
  LimitRange:['NAME|CREATED AT',c=>[c.metadata.name,c.metadata.creationTimestamp]],
  Deployment:['NAME READY UP-TO-DATE AVAILABLE AGE',d=>[d.metadata.name,`${d.status?.readyReplicas||0}/${d.spec.replicas}`,d.status?.updatedReplicas||0,d.status?.availableReplicas||0,A(d)],'CONTAINERS|IMAGES|SELECTOR',d=>[...images(d.spec.template),selText(d.spec.selector)]],
  ReplicaSet:['NAME DESIRED CURRENT READY AGE',d=>[d.metadata.name,d.spec.replicas,d.status?.replicas||0,d.status?.readyReplicas||0,A(d)],'CONTAINERS|IMAGES|SELECTOR',d=>[...images(d.spec.template),selText(d.spec.selector)]],
  StatefulSet:['NAME READY AGE',d=>[d.metadata.name,`${d.status?.readyReplicas||0}/${d.spec.replicas}`,A(d)],'CONTAINERS|IMAGES',d=>images(d.spec.template)],
  DaemonSet:['NAME|DESIRED|CURRENT|READY|UP-TO-DATE|AVAILABLE|NODE SELECTOR|AGE',d=>[d.metadata.name,d.status?.desiredNumberScheduled||0,d.status?.currentNumberScheduled||0,d.status?.numberReady||0,d.status?.updatedNumberScheduled||0,d.status?.numberAvailable||0,labelText(d.spec.template.spec.nodeSelector),A(d)],'CONTAINERS|IMAGES|SELECTOR',d=>[...images(d.spec.template),selText(d.spec.selector)]],
  Job:['NAME STATUS COMPLETIONS DURATION AGE',j=>[j.metadata.name,jobStatus(j),`${j.status?.succeeded||0}/${j.spec.completions??'1 of '+j.spec.parallelism}`,j.status?.startTime?dur(j.status.startTime,j.status.completionTime||new Date(C.now()).toISOString()):'',A(j)],'CONTAINERS|IMAGES|SELECTOR',d=>[...images(d.spec.template),selText(d.spec.selector)]],
  CronJob:['NAME|SCHEDULE|TIMEZONE|SUSPEND|ACTIVE|LAST SCHEDULE|AGE',j=>[j.metadata.name,j.spec.schedule,j.spec.timeZone||'<none>',j.spec.suspend?'True':'False',0,'<none>',A(j)],'CONTAINERS|IMAGES|SELECTOR',d=>[...images(d.spec.jobTemplate.spec.template),'<none>']],
  HorizontalPodAutoscaler:['NAME|REFERENCE|TARGETS|MINPODS|MAXPODS|REPLICAS|AGE',h=>[h.metadata.name,h.spec.scaleTargetRef.kind+'/'+h.spec.scaleTargetRef.name,metric(h),h.spec.minReplicas??'<unset>',h.spec.maxReplicas,h.status?.currentReplicas||0,A(h)]],
  Ingress:['NAME CLASS HOSTS ADDRESS PORTS AGE',i=>[i.metadata.name,i.spec.ingressClassName||'<none>',[...new Set((i.spec.rules||[]).map(r=>r.host).filter(Boolean))].join(',')||'*',i.status?.loadBalancer?.ingress?.[0]?.ip||'',i.spec.tls?.length?'80, 443':'80',A(i)]],
  IngressClass:['NAME CONTROLLER PARAMETERS AGE',i=>[i.metadata.name,i.spec.controller,'<none>',A(i)]],
  NetworkPolicy:['NAME|POD-SELECTOR|AGE',n=>[n.metadata.name,selText(n.spec.podSelector),A(n)]],
  PodDisruptionBudget:['NAME|MIN AVAILABLE|MAX UNAVAILABLE|ALLOWED DISRUPTIONS|AGE',b=>[b.metadata.name,b.spec.minAvailable??'N/A',b.spec.maxUnavailable??'N/A',b.status?.disruptionsAllowed??0,A(b)]],
  Role:['NAME|CREATED AT',c=>[c.metadata.name,c.metadata.creationTimestamp]],ClusterRole:['NAME|CREATED AT',c=>[c.metadata.name,c.metadata.creationTimestamp]],
  RoleBinding:['NAME ROLE AGE',b=>[b.metadata.name,refText(b.roleRef),A(b)],'USERS|GROUPS|SERVICEACCOUNTS',b=>['User','Group','ServiceAccount'].map(k=>subjects(b,k))],
  ClusterRoleBinding:['NAME ROLE AGE',b=>[b.metadata.name,refText(b.roleRef),A(b)],'USERS|GROUPS|SERVICEACCOUNTS',b=>['User','Group','ServiceAccount'].map(k=>subjects(b,k))],
  StorageClass:['NAME PROVISIONER RECLAIMPOLICY VOLUMEBINDINGMODE ALLOWVOLUMEEXPANSION AGE',c=>[c.metadata.name+(c.metadata.annotations?.['storageclass.kubernetes.io/is-default-class']==='true'?' (default)':''),c.provisioner,c.reclaimPolicy,c.volumeBindingMode,!!c.allowVolumeExpansion,A(c)]],
  Endpoints:['NAME ENDPOINTS AGE',e=>{const l=(e.subsets||[]).flatMap(s=>s.ports.flatMap(p=>(s.addresses||[]).map(x=>x.ip+':'+p.port)));return[e.metadata.name,l.slice(0,3).join(',')+(l.length>3?` + ${l.length-3} more...`:'')||'<none>',A(e)]}],
  EndpointSlice:['NAME ADDRESSTYPE PORTS ENDPOINTS AGE',e=>[e.metadata.name,e.addressType,(e.ports||[]).map(p=>p.port).join(',')||'<unset>',e.endpoints.flatMap(x=>x.addresses).slice(0,3).join(',')+(e.endpoints.length>3?` + ${e.endpoints.length-3} more...`:'')||'<unset>',A(e)]],
  GatewayClass:['NAME CONTROLLER ACCEPTED AGE',c=>[c.metadata.name,c.spec.controllerName,condition(c,'Accepted'),A(c)],'DESCRIPTION',c=>[c.spec.description||'']],
  Gateway:['NAME CLASS ADDRESS PROGRAMMED AGE',g=>[g.metadata.name,g.spec.gatewayClassName,g.status?.addresses?.[0]?.value||'',condition(g,'Programmed'),A(g)]],
  HTTPRoute:['NAME HOSTNAMES AGE',r=>[r.metadata.name,r.spec.hostnames?JSON.stringify(r.spec.hostnames):'',A(r)]],
  RuntimeClass:['NAME HANDLER AGE',c=>[c.metadata.name,c.handler,A(c)]],
  PriorityClass:['NAME|VALUE|GLOBAL-DEFAULT|AGE|PREEMPTIONPOLICY',c=>[c.metadata.name,c.value,!!c.globalDefault,A(c),c.preemptionPolicy||'PreemptLowerPriority']],
 };
 const cols=s=>s?s.split(s.includes('|')?'|':' '):[];
 function show(kind,list,{wide,all,labels,noHeaders,prefix}={}){
  const [h,row,wh,wrow]=T[kind],head=[...(all&&byKind[kind].namespaced?['NAMESPACE']:[]),...cols(h),...(wide?cols(wh):[]),...(labels?['LABELS']:[])];
  if(kind==='Event'&&wide)head.splice(-1);
  return table(head,list.map(o=>{const r=row(o);if(prefix)r[0]=byKind[kind].one+'/'+r[0];return[...(all&&byKind[kind].namespaced?[o.metadata.namespace]:[]),...r,...(wide&&wrow?wrow(o):[]),...(labels?[labelText(o.metadata.labels)]:[])]}),noHeaders);
 }

 /* ---------- objetos: leitura e escrita ---------- */
 const need=w=>kindOf(w)||(other(w)?note(other(w).plural):0)||fail(`error: the server doesn't have a resource type "${w}"`);
 const nsOf=(a,k)=>k&&!k.namespaced?'':a.one('namespace',ctx.namespace);
 const outside=(k,o)=>k.one+'/'+o.metadata.name;
 /** Aceita: tipo nome…, tipo/nome…, tipo,tipo e devolve [[tipo, nome|null]]. */
 function targets(args){
  if(!args.length)return[];
  if(args.some(x=>x.includes('/')))return args.map(x=>{if(!x.includes('/'))fail('error: there is no need to specify a resource type as a separate argument when passing arguments in resource/name form (e.g. \'kubectl get resource/<resource_name>\' instead of \'kubectl get resource resource/<resource_name>\'');const [t,n]=x.split('/');return[need(t),n]});
  const kinds=(args[0]==='all'?'pods,services,daemonsets,deployments,replicasets,statefulsets,horizontalpodautoscalers,cronjobs,jobs':args[0]).split(',').map(need),names=args.slice(1);
  return kinds.flatMap(k=>names.length?names.map(n=>[k,n]):[[k,null]]);
 }
 // As mensagens do go-yaml para os erros mais comuns de digitação.
 const goError=m=>/tab characters/.test(m)?'found character that cannot start any token':/bad indentation of a mapping|mapping values/.test(m)?'mapping values are not allowed in this context':/colon is missed|implicit mapping|end of the stream/.test(m)?"could not find expected ':'":/bad indentation of a sequence|block sequence/.test(m)?'block sequence entries are not allowed in this context':m;
 const old=l=>{if(l.some(x=>x[0].kind==='Endpoints'))C.warn('v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice');return l};
 /** plain: YAML 1.2, em que n e yes são texto, como o Kustomize lê. */
 function docs(text,file,plain){
  let list;try{list=Y().loadAll(text,{...(plain?{}:{schema:schema()}),json:true}).filter(Boolean)}catch(e){const line=(e.mark?.line??0)+1;fail(`error: error parsing ${file}: error converting YAML to JSON: yaml: line ${line}: ${goError(String(e.reason||e.message).split('\n')[0])}`)}
  return list.flatMap(o=>o.kind==='List'?o.items||[]:[o]).map(o=>{
   if(typeof o!=='object'||Array.isArray(o))fail(`error: error validating "${file}": error validating data: invalid object to validate; if you choose to ignore these errors, turn validation off with --validate=false`);
   const lost=['apiVersion','kind'].filter(f=>!o[f]);
   if(lost.length)fail(`error: error validating "${file}": error validating data: ${lost.length>1?'['+lost.map(f=>f+' not set').join(', ')+']':lost[0]+' not set'}; if you choose to ignore these errors, turn validation off with --validate=false`);
   const k=here(byKind[o.kind]);
   if(!k||k.apiVersion!==o.apiVersion)fail(`error: resource mapping not found for name: "${o.metadata?.name||''}" namespace: "${o.metadata?.namespace||''}" from "${file}": no matches for kind "${o.kind}" in version "${o.apiVersion}"\nensure CRDs are installed first`);
   const labels=[o.metadata?.labels,'labels'],notes=[o.metadata?.annotations,'annotations'];
   for(const [m,f] of [labels,notes])for(const v of Object.values(m||{}))if(typeof v!=='string'&&v!==null)fail(`error: unable to decode "${file}": json: cannot unmarshal ${typeof v==='boolean'?'bool':typeof v} into Go struct field ObjectMeta.metadata.${f} of type string`);
   return clone(o);
  });
 }
 const version=k=>k.apiVersion.split('/').pop();
 /** Campo desconhecido ou de tipo errado: o API server recusa o objeto inteiro. */
 function check(o,verb,file){
  const k=byKind[o.kind],head=file?`Error from server (BadRequest): error when ${verb} "${file}": `:'Error from server (BadRequest): ',v=k.group?k.group.replace(/^(apps|batch|policy|autoscaling)$/,'$1')+'/'+version(k):version(k);
  try{const lost=LAB.strict(o.kind,o);if(lost.length)fail(`${head}${o.kind} in version "${version(k)}" cannot be handled as a ${o.kind}: strict decoding error: ${lost.sort().map(f=>`unknown field "${f}"`).join(', ')}`)}
  catch(e){if(e instanceof ApiError&&!e.causes)fail(`${head}${o.kind} in version "${version(k)}" cannot be handled as a ${o.kind}: ${e.message}`);throw e}
 }
 const load=(a,io)=>a.F.kustomize?kustomized(a.one('kustomize'),io).map(o=>[o,'']):a.F.filename.flatMap(f=>{const text=f==='-'?io.input??'':io.read(f);return docs(text,f==='-'?'STDIN':f).map(o=>[o,f==='-'?'STDIN':f])});
 const given=a=>a.F.filename||a.F.kustomize;
 /** Objetos que uma pasta com kustomization.yaml gera. */
 function kustomized(dir,io){
  if(!io.fs)note('kustomize');
  const root=io.fs.resolve(dir);
  if(io.fs.stat(root)!=='dir')fail(`error: must build at directory: not a valid directory: evalsymlink failure on '${dir}' : lstat ${root}: no such file or directory`);
  const said=io.said||[];return LAB.kustomize(io.fs,root,{parse:(text,file)=>docs(text,file,true),load:text=>Y().load(text),merge,json6902,fail,note,warn:w=>said.includes(w)||said.push(w)});
 }
 const errText=(e,file,verb)=>e.generic?e.message:e.causes?`The ${e.kind} "${e.object}" is invalid: ${e.causes.length>1?'\n'+e.causes.map(c=>'* '+c).join('\n'):e.causes[0]}`:`Error from server (${e.reason}): ${file?`error when ${verb} "${file}": `:''}${e.message}`;
 const LAST='kubectl.kubernetes.io/last-applied-configuration';
 const clean=o=>{const c=clone(o);if(c.metadata.annotations)delete c.metadata.annotations[LAST];if(c.metadata.annotations&&!Object.keys(c.metadata.annotations).length)delete c.metadata.annotations;return c};

 function print(o,a,k=byKind[o.kind]){
  const f=a.one('output');
  if(f==='yaml')return dump(o);
  if(f==='json')return JSON.stringify(sortKeys(o),null,4);
  if(f==='name')return outside(k,o);
  return query([o],o,f,a);
 }
 function query(items,root,f,a){
  const J=window.K8SJsonPath,m=/^(jsonpath|jsonpath-as-json|custom-columns)=([\s\S]*)$/.exec(f)||/^(go-template|jsonpath-file|custom-columns-file|template)/.exec(f);
  if(f==='jsonpath')fail('error: template format specified but no template given');
  if(!m)fail(`error: unable to match a printer suitable for the output format "${f}", allowed formats are: custom-columns,custom-columns-file,go-template,go-template-file,json,jsonpath,jsonpath-as-json,jsonpath-file,kyaml,name,template,templatefile,wide,yaml`);
  if(!m[2]&&m[1]!=='custom-columns')return note('-o '+f.split('=')[0]);
  try{
   if(m[1]==='custom-columns')return J.columns(m[2],items,a.on('no-headers'));
   return J.run(/[{]/.test(m[2])?m[2]:'{'+m[2].replace(/^\{?/,'')+'}',root);
  }catch(e){if(!e.jsonpath)throw e;fail(e.exec?`error: error executing jsonpath ${JSON.stringify(m[2])}: Error executing template: ${e.message}. Printing more information for debugging the template:\n\ttemplate was:\n\t\t${m[2]}`:`error: error parsing jsonpath ${m[2]}, ${e.message}`)}
 }
 const note=what=>fail((pt()?'Este laboratório não simula: ':'Not simulated in this lab: ')+what);

 /* ---------- get e describe ---------- */
 function get(a){
  const args=a.pos.slice(1);
  if(!args.length)fail('error: You must specify the type of resource to get. Use "kubectl api-resources" for a complete list of supported resources.');
  const all=a.on('all-namespaces'),list=old(targets(args)),f=a.one('output'),sel=a.one('selector')&&selector(a.one('selector')),errors=[];
  const fields=a.one('field-selector')?.split(',').map(x=>/^([\w.]+)(!?=)=?(.*)$/.exec(x));
  const pick=o=>(!sel||matches(sel,o.metadata.labels))&&(!fields||fields.every(([,p,op,v])=>(String(p.split('.').reduce((x,q)=>x?.[q],o)??'')===v)===(op==='=')));
  const groups=[];
  for(const [k,name] of list){
   const ns=all?null:nsOf(a,k);
   if(name){
    if(all)fail('error: a resource cannot be retrieved by name across all namespaces');
    const o=C.get(k.kind,ns,name);if(!o){if(!a.on('ignore-not-found'))errors.push(`Error from server (NotFound): ${k.full} "${name}" not found`);continue}
    const g=groups.find(x=>x[0]===k);if(g)g[1].push(o);else groups.push([k,[o]]);
   }else groups.push([k,C.list(k.kind,ns).filter(pick)]);
  }
  const sort=a.one('sort-by');
  if(sort)for(const g of groups){try{g[1]=window.K8SJsonPath.order(sort,g[1]).map(i=>g[1][i])}catch(e){if(!e.jsonpath)throw e;fail('error: '+e.message)}}
  const items=groups.flatMap(g=>g[1]),single=args.length===2&&!args[1].includes('/')&&list.length===1||args.length===1&&args[0].includes('/');
  let out='';
  if(f&&f!=='wide'){
   if(single&&!items.length)return done('',errors);
   if(f==='name')out=items.map(o=>outside(byKind[o.kind],o)).join('\n');
   else{
    const root=single?items[0]:{apiVersion:'v1',items,kind:'List',metadata:{resourceVersion:''}};
    out=f==='yaml'?dump(root):f==='json'?JSON.stringify(sortKeys(root),null,4):query(items,root,f,a);
   }
  }else{
   const shown=groups.filter(g=>g[1].length);
   if(!shown.length&&!errors.length){
    const k=list[0][0];return done('',[!all&&k.namespaced?`No resources found in ${nsOf(a,k)} namespace.`:'No resources found'],0);
   }
   out=shown.map(([k,o])=>show(k.kind,o,{wide:f==='wide',all,labels:a.on('show-labels'),noHeaders:a.on('no-headers'),prefix:(list.some(x=>x[1])?shown.length:new Set(list.map(x=>x[0])).size)>1||args[0]==='all'||a.on('show-kind')})).join('\n\n');
  }
  return done(out,errors);
 }
 const done=(txt,errors=[],err=errors.length?1:0)=>({txt:[txt,...errors].filter(x=>x!=='').join('\n'),err});

 /** Alinha como o tabwriter do Go: a coluna vale enquanto as linhas seguidas tiverem a célula. */
 function align(rows){
  const cells=rows.map(l=>l.split('\t')),out=cells.map(()=>'');
  const block=(from,to,col)=>{
   for(let i=from;i<to;){
    if(cells[i].length<=col+1){out[i]+=cells[i][col]??'';i++;continue}
    let j=i;while(j<to&&cells[j].length>col+1)j++;
    const w=Math.max(...cells.slice(i,j).map(c=>c[col].length))+2;
    for(let k=i;k<j;k++)out[k]+=cells[k][col].padEnd(w);
    block(i,j,col+1);i=j;
   }
  };
  block(0,cells.length,0);return out;
 }
 const lines=rows=>rows.map(([k,v])=>v===undefined?k:k+'\t'+v),tabs=rows=>rows.map(r=>r.join('\t'));
 const multi=o=>{const k=Object.keys(o||{}).filter(x=>x!==LAST).sort();return k.length?k:null};
 function labelsRows(title,o,sep='='){const k=multi(o);return k?k.map((x,i)=>[i?'':title,x+sep+o[x]]):[[title,'<none>']]}
 function events(o){
  const list=C.list('Event',o.metadata.namespace||'default').filter(e=>e.involvedObject.uid===o.metadata.uid);
  if(!list.length)return['Events:\t<none>'];
  return['Events:',...tabs([['  Type','Reason','Age','From','Message'],['  ----','------','----','----','-------'],...list.map(e=>['  '+e.type,e.reason,age(C.now()-Date.parse(e.lastTimestamp))+(e.count>1?` (x${e.count} over ${age(C.now()-Date.parse(e.firstTimestamp))})`:''),e.source.component,e.message])])];
 }
 const probeText=p=>{const act=p.httpGet?`http-get ${(p.httpGet.scheme||'HTTP').toLowerCase()}://${p.httpGet.host||''}:${p.httpGet.port}${p.httpGet.path}`:p.tcpSocket?`tcp-socket :${p.tcpSocket.port}`:p.exec?`exec [${p.exec.command.join(' ')}]`:`grpc <pod>:${p.grpc?.port} ${p.grpc?.service||''}`;return`${act} delay=${p.initialDelaySeconds||0}s timeout=${p.timeoutSeconds}s period=${p.periodSeconds}s successThreshold=${p.successThreshold} failureThreshold=${p.failureThreshold}`};
 function containers(list,status,tpl,title){
  const out=[title+':'],st=Object.fromEntries((status||[]).map(x=>[x.name,x])),pad='    ';
  const port=p=>p.containerPort+'/'+p.protocol+(p.name?' ('+p.name+')':''),host=p=>(p.hostPort||0)+'/'+p.protocol+(p.name?' ('+p.name+')':'');
  for(const c of list){
   const s=st[c.name],r=[],many=(c.ports||[]).length>1?'s:':':';
   out.push((tpl?'   ':'  ')+c.name+':');
   if(s)r.push(['Container ID:',s.containerID||'']);
   r.push(['Image:',c.image]);if(s)r.push(['Image ID:',s.imageID||'']);
   r.push(['Port'+many,(c.ports||[]).map(port).join(', ')||'<none>'],['Host Port'+many,(c.ports||[]).map(host).join(', ')||'<none>']);
   for(const [t,l] of [['Command:',c.command],['Args:',c.args]])if(l?.length){r.push([t]);for(const x of l)for(const y of x.split('\n'))r.push(['  '+y])}
   if(s){
    const state=(t,x)=>{const [k,v]=Object.entries(x||{})[0]||[];if(!k){r.push([t,'Waiting']);return}
     r.push([t,k[0].toUpperCase()+k.slice(1)]);if(k==='running')r.push(['  Started:',stamp(v.startedAt)]);else{if(v.reason)r.push(['  Reason:',v.reason]);if(k==='terminated')r.push(['  Exit Code:',String(v.exitCode)],['  Started:',stamp(v.startedAt)],['  Finished:',stamp(v.finishedAt)])}};
    state('State:',s.state);if(s.lastState?.terminated)state('Last State:',s.lastState);
    r.push(['Ready:',s.ready?'True':'False'],['Restart Count:',String(s.restartCount||0)]);
   }
   for(const [t,x] of [['Limits:',c.resources?.limits],['Requests:',c.resources?.requests]])if(x&&Object.keys(x).length){r.push([t]);for(const n of Object.keys(x).sort())r.push(['  '+n+':',x[n]])}
   for(const [t,n] of [['Liveness:','livenessProbe'],['Readiness:','readinessProbe'],['Startup:','startupProbe']])if(c[n])r.push([t,probeText(c[n])]);
   if(c.envFrom?.length){r.push(['Environment Variables from:']);for(const f of c.envFrom){const x=f.configMapRef||f.secretRef;r.push(['  '+x.name,`${f.configMapRef?'ConfigMap':'Secret'}${f.prefix?` with prefix '${f.prefix}'`:''}\tOptional: ${!!x.optional}`])}}
   if(c.env?.length){r.push(['Environment:']);for(const e of c.env){const v=e.valueFrom,x=v?.secretKeyRef||v?.configMapKeyRef;r.push(['  '+e.name+':',!v?e.value??'':x?`<set to the key '${x.key}' ${v.secretKeyRef?'in secret':'of config map'} '${x.name}'>\tOptional: ${!!x.optional}`:v.fieldRef?`${!tpl&&v.fieldRef.fieldPath==='metadata.name'&&st.pod||''} (${v.fieldRef.apiVersion||'v1'}:${v.fieldRef.fieldPath})`:''])}}
   else r.push(['Environment:','<none>']);
   if(c.volumeMounts?.length){r.push(['Mounts:']);for(const m of c.volumeMounts.slice().sort((x,y)=>x.mountPath<y.mountPath?-1:1))r.push([`  ${m.mountPath} from ${m.name} (${m.readOnly?'ro':'rw'}${m.subPath?`,path="${m.subPath}"`:''})`])}else r.push(['Mounts:','<none>']);
   out.push(...lines(r.map(([k,v])=>[pad+k,v])));
  }
  return out;
 }
 const stamp=t=>{const d=new Date(t);return`${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2,'0')} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${d.getUTCFullYear()} ${d.toISOString().slice(11,19)} +0000`};
 function volumes(list,pad){
  if(!list?.length)return[pad+'Volumes:\t<none>'];
  const out=[pad+'Volumes:'],o=x=>String(!!x.optional);
  for(const v of list){
   const r=v.configMap?[['Type:','ConfigMap (a volume populated by a ConfigMap)'],['Name:',v.configMap.name],['Optional:',o(v.configMap)]]
    :v.secret?[['Type:','Secret (a volume populated by a Secret)'],['SecretName:',v.secret.secretName],['Optional:',o(v.secret)]]
    :v.emptyDir?[['Type:','EmptyDir (a temporary directory that shares a pod\'s lifetime)'],['Medium:',v.emptyDir.medium||''],['SizeLimit:',v.emptyDir.sizeLimit||'<unset>']]
    :v.persistentVolumeClaim?[['Type:','PersistentVolumeClaim (a reference to a PersistentVolumeClaim in the same namespace)'],['ClaimName:',v.persistentVolumeClaim.claimName],['ReadOnly:',String(!!v.persistentVolumeClaim.readOnly)]]
    :v.hostPath?[['Type:','HostPath (bare host directory volume)'],['Path:',v.hostPath.path],['HostPathType:',v.hostPath.type||'']]
    :v.projected?[['Type:','Projected (a volume that contains injected data from multiple sources)'],['TokenExpirationSeconds:','3607'],['ConfigMapName:','kube-root-ca.crt'],['Optional:','false'],['DownwardAPI:','true']]:[];
   out.push(pad+'  '+v.name+':',...lines(r.map(([k,x])=>[pad+'    '+k,x])));
  }
  return out;
 }
 const tols=l=>(l||[]).map(t=>`${t.key||''}${t.value?'='+t.value:''}${t.effect?':'+t.effect:''}${t.operator==='Exists'&&!t.value?' op=Exists':''}${t.tolerationSeconds!==undefined?` for ${t.tolerationSeconds}s`:''}`).sort();
 const list=(title,rows)=>rows.length?rows.map((r,i)=>[i?'':title,r]):[[title,'<none>']];
 const controlled=o=>o.metadata.ownerReferences?.[0]?[['Controlled By:',o.metadata.ownerReferences[0].kind+'/'+o.metadata.ownerReferences[0].name]]:[];
 const meta=o=>[['Name:',o.metadata.name],...(byKind[o.kind].namespaced?[['Namespace:',o.metadata.namespace]]:[])];
 const both=o=>[...labelsRows('Labels:',o.metadata.labels),...labelsRows('Annotations:',o.metadata.annotations,': ')];
 function rules(r){
  const rows=[];
  for(const x of r||[])for(const g of x.apiGroups||[])for(const n of x.resources||[])rows.push([n+(g?'.'+g:''),'[]',`[${(x.resourceNames||[]).join(' ')}]`,`[${x.verbs.join(' ')}]`]);
  for(const x of r||[])for(const u of x.nonResourceURLs||[])rows.push(['',`[${u}]`,'[]',`[${x.verbs.join(' ')}]`]);
  return tabs([['  Resources','Non-Resource URLs','Resource Names','Verbs'],['  ---------','-----------------','--------------','-----'],...rows.sort((a,b)=>a[0]<b[0]?-1:1).map(([a,...b])=>['  '+a,...b])]);
 }
 const peerRows=(r,key,dir)=>{
  const out=[];
  if(!r.ports?.length)out.push('    To Port: <any> (traffic allowed to all ports)');else for(const p of r.ports)out.push(`    To Port: ${p.port??'<any>'}/${p.protocol}`);
  if(!r[key]?.length)out.push(`    ${dir}: <any> (traffic not restricted by ${dir==='From'?'source':'destination'})`);
  else for(const p of r[key]){out.push(`    ${dir}:`);if(p.ipBlock){out.push('      IPBlock:','        CIDR: '+p.ipBlock.cidr,'        Except: '+(p.ipBlock.except||[]).join(', '))}else{if(p.namespaceSelector)out.push('      NamespaceSelector: '+selText(p.namespaceSelector));if(p.podSelector)out.push('      PodSelector: '+selText(p.podSelector))}}
  return out;
 };
 const phases=(o,first='Pods Status:')=>{const n=f=>C.owned('Pod',o).filter(p=>p.status.phase===f).length;return[first,`${n('Running')} Running / ${n('Pending')} Waiting / ${n('Succeeded')} Succeeded / ${n('Failed')} Failed`]};
 const flat=o=>Object.keys(o||{}).sort().map(k=>k+'='+o[k]).join(',')||'<none>';
 const limitRows=(l,pad)=>tabs([[pad+'Type','Resource','Min','Max','Default Request','Default Limit','Max Limit/Request Ratio'],[pad+'----','--------','---','---','---------------','-------------','-----------------------'],...(l.spec.limits||[]).flatMap(x=>[...new Set(['min','max','defaultRequest','default','maxLimitRequestRatio'].flatMap(f=>Object.keys(x[f]||{})))].sort().map(r=>[pad+x.type,r,x.min?.[r]??'-',x.max?.[r]??'-',x.defaultRequest?.[r]??'-',x.default?.[r]??'-',x.maxLimitRequestRatio?.[r]??'-']))]);
 const DESCRIBE={
  Pod(p){
   const s=p.status||{},spec=p.spec,status=l=>l&&Object.assign(l.slice(),{});
   return[...lines([...meta(p),['Priority:',String(spec.priority||0)],...(spec.priorityClassName?[['Priority Class Name:',spec.priorityClassName]]:[]),['Service Account:',spec.serviceAccountName],['Node:',spec.nodeName?spec.nodeName+'/'+(s.hostIP||''):'<none>'],...(s.startTime?[['Start Time:',stamp(s.startTime)]]:[]),...both(p),
     ...(p.metadata.deletionTimestamp?[['Status:','Terminating (lasts '+age(C.now()-Date.parse(p.metadata.deletionTimestamp))+')']]:[['Status:',s.phase]]),...(spec.securityContext?.seccompProfile?[['SeccompProfile:',spec.securityContext.seccompProfile.type]]:[]),['IP:',s.podIP||''],...(s.podIP?[]:[['IPs:','<none>']])]),
    ...(s.podIP?['IPs:','  IP:\t'+s.podIP]:[]),...lines(controlled(p)),
    ...(spec.initContainers?.length?containers(spec.initContainers,status(s.initContainerStatuses),false,'Init Containers'):[]),...containers(spec.containers,status(s.containerStatuses),false,'Containers'),
    ...(s.conditions?.length?['Conditions:','  Type\tStatus',...s.conditions.map(c=>'  '+c.type+'\t'+c.status+' ')]:[]),
    ...volumes(spec.volumes,''),...lines([['QoS Class:',s.qosClass],...labelsRows('Node-Selectors:',spec.nodeSelector),...list('Tolerations:',tols(spec.tolerations))]),...events(p)];
  },
  Deployment(d){
   const s=d.status||{},r=d.spec.strategy.rollingUpdate,sets=C.sets(d),cur=sets.find(x=>C.revision(x)===C.revision(d)),state=x=>x?`${x.metadata.name} (${x.status?.replicas||0}/${x.spec.replicas} replicas created)`:'<none>';
   return[...lines([...meta(d),['CreationTimestamp:',stamp(d.metadata.creationTimestamp)],...both(d),['Selector:',selText(d.spec.selector)],['Replicas:',`${d.spec.replicas} desired | ${s.updatedReplicas||0} updated | ${s.replicas||0} total | ${s.availableReplicas||0} available | ${s.unavailableReplicas||0} unavailable`],['StrategyType:',d.spec.strategy.type],['MinReadySeconds:',String(d.spec.minReadySeconds||0)],...(r?[['RollingUpdateStrategy:',`${r.maxUnavailable} max unavailable, ${r.maxSurge} max surge`]]:[])]),
    ...template(d.spec.template),'Conditions:',...tabs([['  Type','Status','Reason'],['  ----','------','------'],...(s.conditions||[]).map(c=>['  '+c.type,c.status,c.reason])]),...lines([['OldReplicaSets:',sets.filter(x=>x!==cur).map(state).join(', ')||'<none>'],['NewReplicaSet:',state(cur)]]),...events(d)];
  },
  ReplicaSet(d){const s=d.status||{};return[...lines([...meta(d),['Selector:',selText(d.spec.selector)],...both(d),...controlled(d),['Replicas:',`${s.replicas||0} current / ${d.spec.replicas} desired`],phases(d)]),...template(d.spec.template),...(s.conditions?.length?['Conditions:',...tabs([['  Type','Status','Reason'],['  ----','------','------'],...s.conditions.map(c=>['  '+c.type,c.status,c.reason])])]:[]),...events(d)]},
  DaemonSet(d){const s=d.status||{};return[...lines([...meta(d),['Selector:',selText(d.spec.selector)],['Node-Selector:',flat(d.spec.template.spec.nodeSelector)],...both(d)]),`Desired Number of Nodes Scheduled: ${s.desiredNumberScheduled||0}`,`Current Number of Nodes Scheduled: ${s.currentNumberScheduled||0}`,`Number of Nodes Scheduled with Up-to-date Pods: ${s.updatedNumberScheduled||0}`,`Number of Nodes Scheduled with Available Pods: ${s.numberAvailable||0}`,`Number of Nodes Misscheduled: ${s.numberMisscheduled||0}`,...lines([phases(d)]),...template(d.spec.template),...events(d)]},
  StatefulSet(d){const x=d.spec;return[...lines([...meta(d),['CreationTimestamp:',stamp(d.metadata.creationTimestamp)],['Selector:',selText(x.selector)],...both(d),['Service Name:',x.serviceName||''],['Pod Management Policy:',x.podManagementPolicy],['Replicas:',`${x.replicas} desired | ${d.status?.replicas||0} total`],['Update Strategy:',x.updateStrategy.type],...(x.updateStrategy.rollingUpdate?[['  Partition:',String(x.updateStrategy.rollingUpdate.partition||0)],['  MaxUnavailable:',String(x.updateStrategy.rollingUpdate.maxUnavailable??1)]]:[])]),'Persistent Volume Claim Retention Policy:',...lines([['  WhenDeleted:',x.persistentVolumeClaimRetentionPolicy?.whenDeleted||'Retain'],['  WhenScaled:',x.persistentVolumeClaimRetentionPolicy?.whenScaled||'Retain']]),...lines([phases(d)]),...template(x.template),...(x.volumeClaimTemplates?.length?['Volume Claims:',...x.volumeClaimTemplates.flatMap(v=>lines([['  Name:',v.metadata.name],['  StorageClass:',v.spec.storageClassName||''],...labelsRows('  Labels:',v.metadata.labels),...labelsRows('  Annotations:',v.metadata.annotations),['  Capacity:',v.spec.resources?.requests?.storage||''],['  Access Modes:','['+(v.spec.accessModes||[]).join(' ')+']']]))]:['Volume Claims:\t<none>']),...events(d)]},
  Job(j){const s=j.status||{};return[...lines([...meta(j),['Selector:',selText(j.spec.selector)],...both(j),...controlled(j),['Parallelism:',String(j.spec.parallelism)],['Completions:',String(j.spec.completions??'<unset>')],['Completion Mode:',j.spec.completionMode],['Suspend:',String(j.spec.suspend)],['Backoff Limit:',String(j.spec.backoffLimit)],...(s.startTime?[['Start Time:',stamp(s.startTime)]]:[]),...(s.completionTime?[['Completed At:',stamp(s.completionTime)],['Duration:',dur(s.startTime,s.completionTime)]]:[]),...(j.spec.activeDeadlineSeconds!==undefined?[['Active Deadline Seconds:',j.spec.activeDeadlineSeconds+'s']]:[]),['Pods Statuses:',`${s.active||0} Active (${s.ready||0} Ready) / ${s.succeeded||0} Succeeded / ${s.failed||0} Failed`]]),...template(j.spec.template),...events(j)]},
  CronJob(c){const x=c.spec,j=x.jobTemplate.spec;return[...lines([...meta(c),...both(c),['Schedule:',x.schedule],['Concurrency Policy:',x.concurrencyPolicy],['Suspend:',x.suspend?'True':'False'],['Time Zone:',x.timeZone||'<unset>'],['Successful Job History Limit:',String(x.successfulJobsHistoryLimit)],['Failed Job History Limit:',String(x.failedJobsHistoryLimit)],['Starting Deadline Seconds:',x.startingDeadlineSeconds!==undefined?x.startingDeadlineSeconds+'s':'<unset>'],['Selector:','<unset>'],['Parallelism:',String(j.parallelism??'<unset>')],['Completions:',String(j.completions??'<unset>')],...(j.activeDeadlineSeconds!==undefined?[['Active Deadline Seconds:',j.activeDeadlineSeconds+'s']]:[])]),...template(j.template),...lines([['Last Schedule Time:','<unset>'],['Active Jobs:','<none>']]),...events(c)]},
  Service(s){
   const x=s.spec,ep=C.list('EndpointSlice',s.metadata.namespace).filter(e=>e.metadata.labels['kubernetes.io/service-name']===s.metadata.name),r=[...meta(s),...both(s),['Selector:',x.selector?flat(x.selector):'<none>'],['Type:',x.type],['IP Family Policy:',x.ipFamilyPolicy||''],['IP Families:',(x.ipFamilies||[]).join(',')||'<none>'],['IP:',x.clusterIP||''],['IPs:',(x.clusterIPs||[]).join(',')||'<none>'],...(x.externalName?[['External Name:',x.externalName]]:[])];
   for(const p of x.ports||[]){
    r.push(['Port:',`${p.name||'<unset>'}  ${p.port}/${p.protocol}`],['TargetPort:',p.targetPort+'/'+p.protocol]);
    if(p.nodePort)r.push(['NodePort:',`${p.name||'<unset>'}  ${p.nodePort}/${p.protocol}`]);
    const at=ep.flatMap(e=>(e.ports||[]).filter(q=>(q.name||'')===(p.name||'')).flatMap(q=>e.endpoints.filter(z=>z.conditions.ready).map(z=>z.addresses[0]+':'+q.port)));
    r.push(['Endpoints:',at.slice(0,3).join(',')+(at.length>3?` + ${at.length-3} more...`:'')]);
   }
   r.push(['Session Affinity:',x.sessionAffinity]);if(x.externalTrafficPolicy)r.push(['External Traffic Policy:',x.externalTrafficPolicy]);if(x.internalTrafficPolicy)r.push(['Internal Traffic Policy:',x.internalTrafficPolicy]);
   return[...lines(r),...events(s)];
  },
  Endpoints(e){const ips=l=>(l||[]).map(x=>x.ip).join(',')||'<none>';return[...lines([...meta(e),...both(e)]),'Subsets:',...(e.subsets||[]).flatMap(s=>['  Addresses:\t'+ips(s.addresses),'  NotReadyAddresses:\t'+ips(s.notReadyAddresses),'  Ports:',...tabs([['    Name','Port','Protocol'],['    ----','----','--------'],...s.ports.map(p=>['    '+(p.name||'<unset>'),p.port,p.protocol])]),'']),...events(e)]},
  EndpointSlice(e){return[...lines([...meta(e),...both(e),['AddressType:',e.addressType]]),...(e.ports?.length?['Ports:',...tabs([['  Name','Port','Protocol'],['  ----','----','--------'],...e.ports.map(p=>['  '+(p.name||'<unset>'),p.port,p.protocol])])]:['Ports:\t<unset>']),...(e.endpoints.length?['Endpoints:',...e.endpoints.flatMap(x=>['  - Addresses:\t'+x.addresses.join(','),'    Conditions:','      Ready:\t'+x.conditions.ready,'    Hostname:\t<unset>',...(x.targetRef?[`    TargetRef:\t${x.targetRef.kind}/${x.targetRef.name}`]:[]),'    NodeName:\t'+(x.nodeName||'<unset>'),'    Zone:\t<unset>'])]:['Endpoints: <none>']),...events(e)]},
  Node(n){
   const pods=C.list('Pod').filter(p=>p.spec.nodeName===n.metadata.name&&!['Succeeded','Failed'].includes(p.status.phase)),sum=(l,r)=>pods.reduce((t,p)=>t+p.spec.containers.reduce((x,c)=>x+qty(c.resources?.[l]?.[r]),0),0),pc=(v,r)=>`${showQty(v,r==='cpu')} (${Math.floor(100*v/qty(n.status.allocatable[r]))}%)`,i=n.status.nodeInfo,beat=stamp(C.now()-20000);
   const out=[...lines([['Name:',n.metadata.name],['Roles:',T.Node[1](n)[2]],...both(n),['CreationTimestamp:',stamp(n.metadata.creationTimestamp)],...list('Taints:',(n.spec.taints||[]).map(t=>t.key+(t.value?'='+t.value:'')+':'+t.effect)),['Unschedulable:',String(!!n.spec.unschedulable)]]),'Conditions:',...tabs([['  Type','Status','LastHeartbeatTime','LastTransitionTime','Reason','Message'],['  ----','------','-----------------','------------------','------','-------'],...n.status.conditions.map(c=>['  '+c.type,c.status,c.status==='Unknown'?stamp(c.lastTransitionTime):beat,stamp(c.lastTransitionTime),c.reason,c.message])]),'Addresses:',...lines(n.status.addresses.map(x=>['  '+x.type+':',x.address]))];
   for(const [t,o] of [['Capacity:',n.status.capacity],['Allocatable:',n.status.allocatable]])out.push(t,...lines(Object.keys(o).sort().map(k=>['  '+k+':',o[k]])));
   out.push('System Info:',...lines([['  Kernel Version:',i.kernelVersion],['  OS Image:',i.osImage],['  Operating System:',i.operatingSystem],['  Architecture:',i.architecture],['  Container Runtime Version:',i.containerRuntimeVersion],['  Kubelet Version:',i.kubeletVersion],['PodCIDR:',n.spec.podCIDR],['PodCIDRs:',(n.spec.podCIDRs||[]).join(',')],['Non-terminated Pods:',`(${pods.length} in total)`]]));
   out.push(...tabs([['  Namespace','Name','','CPU Requests','CPU Limits','Memory Requests','Memory Limits','Age'],['  ---------','----','','------------','----------','---------------','-------------','---'],...pods.map(p=>{const v=(l,r)=>pc(p.spec.containers.reduce((x,c)=>x+qty(c.resources?.[l]?.[r]),0),r);return['  '+p.metadata.namespace,p.metadata.name,'',v('requests','cpu'),v('limits','cpu'),v('requests','memory'),v('limits','memory'),A(p)]})]));
   out.push('Allocated resources:','  (Total limits may be over 100 percent, i.e., overcommitted.)',...tabs([['  Resource','Requests','Limits'],['  --------','--------','------'],...['cpu','memory'].map(r=>['  '+r,pc(sum('requests',r),r),pc(sum('limits',r),r)])]));
   return[...out,...events(n)];
  },
  PersistentVolumeClaim(c){const used=C.list('Pod',c.metadata.namespace).filter(p=>(p.spec.volumes||[]).some(v=>v.persistentVolumeClaim?.claimName===c.metadata.name)).map(p=>p.metadata.name),s=c.status;return[...lines([...meta(c),['StorageClass:',c.spec.storageClassName||''],['Status:',c.metadata.deletionTimestamp?`Terminating (lasts ${age(C.now()-Date.parse(c.metadata.deletionTimestamp))})`:s.phase],['Volume:',c.spec.volumeName||''],...both(c),['Finalizers:','['+(c.metadata.finalizers||[]).join(' ')+']'],['Capacity:',s.capacity?.storage||''],['Access Modes:',modes(s.accessModes)],['VolumeMode:',c.spec.volumeMode],...list('Used By:',used)]),...(s.conditions?.length?['Conditions:',...tabs([['  Type','Status','LastProbeTime','LastTransitionTime','Reason','Message'],['  ----','------','-----------------','------------------','------','-------'],...s.conditions.map(x=>['  '+x.type,x.status,'Mon, 01 Jan 0001 00:00:00 +0000',stamp(x.lastTransitionTime),x.reason,x.message])])]:[]),...events(c)]},
  PersistentVolume(v){const x=v.spec,h=x.hostPath;return[...lines([['Name:',v.metadata.name],...both(v),['Finalizers:','['+(v.metadata.finalizers||[]).join(' ')+']'],['StorageClass:',x.storageClassName||''],['Status:',v.metadata.deletionTimestamp?`Terminating (lasts ${age(C.now()-Date.parse(v.metadata.deletionTimestamp))})`:v.status.phase],['Claim:',x.claimRef?x.claimRef.namespace+'/'+x.claimRef.name:''],['Reclaim Policy:',x.persistentVolumeReclaimPolicy],['Access Modes:',modes(x.accessModes)],['VolumeMode:',x.volumeMode],['Capacity:',x.capacity.storage],['Node Affinity:','<none>'],['Message:','']]),'Source:',...lines(h?[['    Type:','HostPath (bare host directory volume)'],['    Path:',h.path],['    HostPathType:',h.type||'']]:x.csi?[['    Type:','CSI (a Container Storage Interface (CSI) volume source)'],['    Driver:',x.csi.driver],['    VolumeHandle:',x.csi.volumeHandle],['    ReadOnly:','false']]:[['    Type:',Object.keys(x).find(k=>['local','nfs'].includes(k))||'']]),...events(v)]},
  StorageClass(c){const d=c.metadata.annotations?.['storageclass.kubernetes.io/is-default-class'];return lines([['Name:',c.metadata.name],['IsDefaultClass:',d==='true'?'Yes':'No'],['Annotations:',flat(c.metadata.annotations)],['Provisioner:',c.provisioner],['Parameters:',flat(c.parameters)],['AllowVolumeExpansion:',c.allowVolumeExpansion===undefined?'<unset>':c.allowVolumeExpansion?'True':'False'],['MountOptions:',(c.mountOptions||[]).join(',')||'<none>'],['ReclaimPolicy:',c.reclaimPolicy],['VolumeBindingMode:',c.volumeBindingMode]]).concat(events(c))},
  // Sem página própria no kubectl: ele mostra os campos do objeto.
  RuntimeClass(c){const m=c.metadata;return[...lines([['Name:',m.name],['Namespace:',''],...labelsRows('Labels:',m.labels),...labelsRows('Annotations:',clean(c).metadata.annotations,': '),['API Version:',c.apiVersion],['Handler:',c.handler],['Kind:',c.kind]]),'Metadata:',...lines([['  Creation Timestamp:',m.creationTimestamp],['  Resource Version:',m.resourceVersion],['  UID:',m.uid]]),...events(c)]},
  PriorityClass(c){return[...lines([['Name:',c.metadata.name],['Value:',c.value],['GlobalDefault:',!!c.globalDefault],['PreemptionPolicy:',c.preemptionPolicy||'PreemptLowerPriority'],['Description:',c.description||''],['Annotations:',flat(c.metadata.annotations)]]),'',...events(c)]},
  LimitRange:l=>[...lines(meta(l)),...limitRows(l,'')],
  PodDisruptionBudget(b){const x=b.spec,s=b.status||{};return[...lines([...meta(b),x.minAvailable!==undefined?['Min available:',x.minAvailable]:['Max unavailable:',x.maxUnavailable],['Selector:',selText(x.selector)],['Status:']]),...lines([['    Allowed disruptions:',s.disruptionsAllowed??0],['    Current:',s.currentHealthy??0],['    Desired:',s.desiredHealthy??0],['    Total:',s.expectedPods??0]]),...events(b)]},
  ConfigMap(c){const out=[...lines([...meta(c),...both(c)]),'','Data','===='];for(const k of Object.keys(c.data||{}).sort())out.push(k+':','----',...c.data[k].split('\n'),'');return[...out,'','BinaryData','====','',...events(c)]},
  Secret(c){return[...lines([...meta(c),...both(c)]),'','Type:  '+c.type,'','Data','====',...lines(Object.keys(c.data||{}).sort().map(k=>[k+':',atob(c.data[k]).length+' bytes']))]},
  Role:c=>[...lines([['Name:',c.metadata.name],...both(c)]),'PolicyRule:',...rules(c.rules)],
  RoleBinding:b=>[...lines([['Name:',b.metadata.name],...both(b)]),'Role:',...lines([['  Kind:',b.roleRef.kind],['  Name:',b.roleRef.name]]),'Subjects:',...tabs([['  Kind','Name','Namespace'],['  ----','----','---------'],...(b.subjects||[]).map(x=>['  '+x.kind,x.name,x.namespace||''])])],
  NetworkPolicy(n){const s=n.spec,block=(t,r,key,dir,word)=>(s.policyTypes||[]).includes(t)?[`  Allowing ${word} traffic:`,...(r?.length?r.flatMap((x,i)=>[...(i?['    ----------']:[]),...peerRows(x,key,dir)]):[`    <none> (Selected pods are isolated for ${word} connectivity)`])]:[`  Not affecting ${word} traffic`];return[...lines([...meta(n),['Created on:',n.metadata.creationTimestamp.replace('T',' ').replace('Z',' +0000 UTC')],...both(n)]),'Spec:','  PodSelector:     '+(selText(s.podSelector)==='<none>'?'<none> (Allowing the specific traffic to all pods in this namespace)':selText(s.podSelector)),...block('Ingress',s.ingress,'from','From','ingress'),...block('Egress',s.egress,'to','To','egress'),'  Policy Types: '+(s.policyTypes||[]).join(', ')]},
  Ingress(i){
   const back=b=>{const s=C.get('Service',i.metadata.namespace,b.service.name),port=b.service.port.number??b.service.port.name;return`${b.service.name}:${port} (${!s?`<error: services "${b.service.name}" not found>`:slices(s,(s.spec.ports||[]).find(p=>p.port===port||p.name===port)?.name).join(',')})`};
   return[...lines([['Name:',i.metadata.name],...labelsRows('Labels:',i.metadata.labels),['Namespace:',i.metadata.namespace],['Address:',i.status?.loadBalancer?.ingress?.[0]?.ip||''],['Ingress Class:',i.spec.ingressClassName||'<none>'],['Default backend:',i.spec.defaultBackend?back(i.spec.defaultBackend):'<default>']]),...(i.spec.tls?.length?['TLS:',...i.spec.tls.map(t=>`  ${t.secretName||'SNI routes'} terminates ${(t.hosts||[]).join(',')}`)]:[]),'Rules:',...tabs([['  Host','Path','Backends'],['  ----','----','--------'],...(i.spec.rules||[]).flatMap(r=>[['  '+(r.host||'*'),''],...(r.http?.paths||[]).map(p=>['  ','',(p.path||'')+' ',back(p.backend)].slice(1).map((x,n)=>n===0?'  ':x))])]),...lines(labelsRows('Annotations:',i.metadata.annotations,': ')),...events(i)];
  },
  IngressClass:c=>[...lines([['Name:',c.metadata.name],...both(c),['Controller:',c.spec.controller]]),...events(c)],
  Namespace(n){const q=C.list('ResourceQuota',n.metadata.name),l=C.list('LimitRange',n.metadata.name);return[...lines([['Name:',n.metadata.name],...both(n),['Status:',n.status.phase]]),'',...(q.length?['Resource Quotas',...q.flatMap(x=>quotaRows(x,'  '))]:['No resource quota.']),'',...(l.length?['Resource Limits',...l.flatMap(x=>limitRows(x,' '))]:['No LimitRange resource.'])]},
  ResourceQuota:q=>quotaRows(q,''),
  ServiceAccount:s=>[...lines([...meta(s),...both(s),['Image pull secrets:','<none>']]),...events(s)],
  HorizontalPodAutoscaler(h){return[...lines([...meta(h),...both(h),['CreationTimestamp:',stamp(h.metadata.creationTimestamp)],['Reference:',h.spec.scaleTargetRef.kind+'/'+h.spec.scaleTargetRef.name],['Metrics:','( current / target )'],...(h.spec.metrics||[]).filter(m=>m.resource).map((m,i)=>[`  resource ${m.resource.name} on pods  (as a percentage of request):`,metric(h).split(', ')[i].replace(/^\w+: /,'').replace('/',' / ')]),['Min replicas:',String(h.spec.minReplicas??'<unset>')],['Max replicas:',String(h.spec.maxReplicas)],[h.spec.scaleTargetRef.kind+' pods:',`${h.status?.currentReplicas||0} current / ${h.status?.desiredReplicas||0} desired`]]),...events(h)]},
 };
 // O kubectl não conhece o tipo de um CRD: escreve o objeto inteiro, campo por campo.
 function custom(o){
  const label=k=>k.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+/g).map(w=>['API','URL','UID'].includes(w.toUpperCase())?w.toUpperCase():w[0].toUpperCase()+w.slice(1)).join(' ');
  const tree=(v,pad,skip=[])=>Object.keys(v).sort().filter(k=>!skip.includes(k)).flatMap(k=>{const x=v[k],name=pad+label(k)+':';
   return Array.isArray(x)?[name,...x.flatMap(y=>y&&typeof y==='object'?tree(y,pad+'  '):[pad+'  '+y])]:x&&typeof x==='object'?[name,...tree(x,pad+'  ',k==='metadata'&&!pad?['name','namespace','labels','annotations','managedFields']:[])]:[name+'\t'+x]});
  return[...lines([['Name:',o.metadata.name],['Namespace:',o.metadata.namespace||''],...both(o)]),...tree(o,''),...events(o)];
 }
 for(const k of LAB.CRDS)DESCRIBE[k.kind]=custom;
 DESCRIBE.ClusterRole=DESCRIBE.Role;DESCRIBE.ClusterRoleBinding=DESCRIBE.RoleBinding;
 const slices=(s,name='')=>C.list('EndpointSlice',s.metadata.namespace).filter(e=>e.metadata.labels['kubernetes.io/service-name']===s.metadata.name).flatMap(e=>(e.ports||[]).filter(p=>(p.name||'')===name).flatMap(p=>e.endpoints.filter(x=>x.conditions.ready).map(x=>x.addresses[0]+':'+p.port)));
 const quotaRows=(q,pad)=>[...lines([[pad+'Name:',q.metadata.name],...(pad?[]:[['Namespace:',q.metadata.namespace]])]),...tabs([[pad+'Resource','Used','Hard'],[pad+'--------',...(pad?['---','---']:['----','----'])],...Object.keys(q.spec.hard||{}).sort().map(r=>[pad+r,q.status?.used?.[r]??'0',q.spec.hard[r]])])];
 function template(t){
  return['Pod Template:',...lines([...labelsRows('  Labels:',t.metadata?.labels),...(multi(t.metadata?.annotations)?labelsRows('  Annotations:',t.metadata.annotations,': '):[]),...(t.spec.serviceAccountName?[['  Service Account:',t.spec.serviceAccountName]]:[])]),...(t.spec.initContainers?.length?containers(t.spec.initContainers,null,true,'  Init Containers'):[]),...containers(t.spec.containers,null,true,'  Containers'),...volumes(t.spec.volumes,'  '),...lines([...labelsRows('  Node-Selectors:',t.spec.nodeSelector),...list('  Tolerations:',tols(t.spec.tolerations))])];
 }
 function describe(a){
  const args=a.pos.slice(1);if(!args.length)fail('error: You must specify the type of resource to describe. Use "kubectl api-resources" for a complete list of supported resources.');
  const out=[],errors=[],sel=a.one('selector')&&selector(a.one('selector'));
  for(const [k,name] of old(targets(args))){
   if(!DESCRIBE[k.kind])note('describe '+k.plural+(pt()?'. Use -o yaml.':'. Use -o yaml instead.'));
   const ns=a.on('all-namespaces')?null:nsOf(a,k);
   let found=name?[C.get(k.kind,ns,name)].filter(Boolean):C.list(k.kind,ns).filter(o=>!sel||matches(sel,o.metadata.labels));
   if(name&&!found.length)found=C.list(k.kind,ns).filter(o=>o.metadata.name.startsWith(name));
   if(name&&!found.length)errors.push(`Error from server (NotFound): ${k.full} "${name}" not found`);
   for(const o of found)out.push(align(DESCRIBE[k.kind](o)).join('\n'));
  }
  if(!out.length&&!errors.length)return done('',[`No resources found in ${nsOf(a)} namespace.`],0);
  return done(out.join('\n\n\n'),errors);
 }

 /* ---------- create, run, expose ---------- */
 const dry=a=>{const v=a.one('dry-run');if(v==='unchanged')fail('error: Invalid dry-run value (unchanged). Must be "none", "server", or "client".');if(v&&!['none','client','server'].includes(v))fail(`error: Invalid dry-run value (${v}). Must be "none", "server", or "client".`);return v&&v!=='none'?v:''};
 /** Cria e responde; com --dry-run=client -o yaml só mostra o manifesto. */
 function make(o,a,{file,verb='creating'}={}){
  const k=byKind[o.kind],d=dry(a);
  if(k.namespaced){const want=a.one('namespace');if(file&&want&&o.metadata.namespace&&want!==o.metadata.namespace)fail(`error: the namespace from the provided object "${o.metadata.namespace}" does not match the namespace "${want}". You must pass '--namespace=${o.metadata.namespace}' to perform this operation.`);if(!o.metadata.namespace&&(file||want||d!=='client'))o.metadata.namespace=nsOf(a,k)}
  if(d==='client'){
   if(a.one('output'))return print(o,a);
   return`${outside(k,o)} created (dry run)`;
  }
  const live=C.create(o,{dry:d==='server'});
  if(a.one('output'))return print(live,a);
  return`${outside(k,live)} created${d?' (server dry run)':''}`;
 }
 const literal=(a,what)=>{
  const data={};
  for(const v of a.F['from-literal']||[]){const i=v.indexOf('=');if(i<1)fail(`error: invalid literal source ${v}, expected key=value`);const k=v.slice(0,i);if(k in data)fail(`error: cannot add key ${k}, another key by that name already exists in Data for ${what}`);data[k]=v.slice(i+1).replace(/^(["'])(.*)\1$/,'$2')}
  return data;
 };
 const fromFiles=(a,io)=>Object.fromEntries([...(a.F['from-file']||[]).map(v=>{const m=/^([^=]+)=(.+)$/.exec(v),f=m?m[2]:v;return[m?m[1]:f.split('/').pop(),io.read(f)+'\n']}),...(a.F['from-env-file']||[]).flatMap(f=>io.read(f).split('\n').filter(x=>x.trim()&&!x.startsWith('#')).map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]))]);
 const wantName=(a,i,use)=>a.pos[i]||fail(`error: exactly one NAME is required, got 0\nSee 'kubectl ${use} --help' for usage.`);
 const must=(a,flag)=>a.one(flag)??fail(`error: required flag(s) "${flag}" not set`);
 const res=(a)=>{const r=a.many('resource').map(x=>{const [n,sub]=x.split('/'),k=kindOf(n)||other(n);if(!k)fail(`the server doesn't have a resource type "${n}"`);return[k,sub]});return r};
 function rulesFrom(a){
  const verbs=a.many('verb');if(!verbs.length)fail('error: at least one verb must be specified');
  for(const v of verbs)if(!['get','list','watch','create','update','patch','delete','deletecollection','use','bind','escalate','impersonate','*','approve','sign','proxy'].includes(v))C.warn(`'${v}' is not a standard resource verb`);
  if(!a.F.resource&&!a.F['non-resource-url'])fail('error: at least one resource must be specified');
  const by={};for(const [k,sub] of res(a))(by[k.group]=by[k.group]||[]).push(k.plural+(sub?'/'+sub:''));
  return Object.keys(by).sort().map(g=>({apiGroups:[g],resources:by[g],...(a.F['resource-name']?{resourceNames:a.many('resource-name')}:{}),verbs}));
 }
 const subjectsFrom=a=>[...a.many('user').map(name=>({apiGroup:'rbac.authorization.k8s.io',kind:'User',name})),...a.many('group').map(name=>({apiGroup:'rbac.authorization.k8s.io',kind:'Group',name})),...a.many('serviceaccount').map(x=>{const m=/^([^:]+):([^:]+)$/.exec(x);if(!m)fail('error: serviceaccount must be <namespace>:<name>');return{kind:'ServiceAccount',name:m[2],namespace:m[1]}})];
 const RB='rbac.authorization.k8s.io',tcp=(a,o)=>(a.F.tcp||[]).flatMap(v=>v.split(',')).map(v=>{const m=/^(\d+)(?::(.+))?$/.exec(v);if(!m)fail(`error: invalid port "${v}"`);return{name:v.replace(':','-'),port:+m[1],protocol:'TCP',targetPort:/^\d+$/.test(m[2]||m[1])?+(m[2]||m[1]):m[2],...(o||{})}});
 const one=(a,use)=>a.pos[3]||fail(`error: exactly one NAME is required, got 0\nSee 'kubectl create secret ${use} -h' for help and examples`);
 function tlsSecret(a,io){
  const name=one(a,'tls'),cert=a.one('cert'),key=a.one('key');if(!cert||!key)fail('error: key and cert must be specified');
  const open=f=>{try{return io.read(f)}catch{fail(`error: Cannot read file ${f}, open ${f}: no such file or directory`)}},c=open(cert),k=open(key);
  if(!/-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/.test(c))fail('error: tls: failed to find any PEM data in certificate input');
  if(!/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+-----END/.test(k))fail('error: tls: failed to find any PEM data in key input');
  return{apiVersion:'v1',data:{'tls.crt':LAB.b64(c+'\n'),'tls.key':LAB.b64(k+'\n')},kind:'Secret',metadata:{name},type:'kubernetes.io/tls'};
 }
 function dockerSecret(a,io){
  const name=one(a,'docker-registry'),u=a.one('docker-username'),p=a.one('docker-password'),e=a.one('docker-email'),server=a.one('docker-server','https://index.docker.io/v1/');
  if(a.F['from-file'])return{apiVersion:'v1',data:Object.fromEntries(Object.entries(fromFiles(a,io)).map(([k,v])=>[k,LAB.b64(v)])),kind:'Secret',metadata:{name},type:'kubernetes.io/dockerconfigjson'};
  if(!u||!p)fail('error: either --from-file or the combination of --docker-username, --docker-password and --docker-server is required');
  return{apiVersion:'v1',data:{'.dockerconfigjson':LAB.b64(JSON.stringify({auths:{[server]:{username:u,password:p,...(e?{email:e}:{}),auth:LAB.b64(u+':'+p)}}}))},kind:'Secret',metadata:{name},type:'kubernetes.io/dockerconfigjson'};
 }
 /** kubectl create token: o formato é o de um JWT, mas a assinatura é inventada e não abre cluster nenhum. */
 function token(a){
  const name=a.pos[2]||fail("error: exactly one NAME is required, got 0\nSee 'kubectl create token -h' for help and examples"),ns=nsOf(a,byKind.ServiceAccount),sa=C.get('ServiceAccount',ns,name),text=a.one('duration'),m=text&&/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(text);
  if(text&&!m)fail(`error: invalid argument ${JSON.stringify(text)} for "--duration" flag: time: invalid duration ${JSON.stringify(text)}\nSee 'kubectl create token --help' for usage.`);
  if(!sa)fail(`error: failed to create token: serviceaccounts "${name}" not found`);
  const s=m?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):3600;
  if(s<600)fail(`error: failed to create token: TokenRequest.authentication.k8s.io "" is invalid: spec.expirationSeconds: Invalid value: ${s}: may not specify a duration less than 10 minutes`);
  const url=t=>LAB.b64(t).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_'),t=Math.floor(C.now()/1000),iss='https://kubernetes.default.svc.cluster.local',aud=a.many('audience');
  const jwt=[url(JSON.stringify({alg:'RS256',kid:'lab'})),url(JSON.stringify({aud:aud.length?aud:[iss],exp:t+s,iat:t,iss,'kubernetes.io':{namespace:ns,serviceaccount:{name,uid:sa.metadata.uid}},nbf:t,sub:`system:serviceaccount:${ns}:${name}`})),url(('simulated-signature-'+sa.metadata.uid+t).repeat(5).slice(0,256))].join('.');
  if(!a.one('output'))return{txt:jwt};
  return{txt:print({apiVersion:'authentication.k8s.io/v1',kind:'TokenRequest',metadata:{creationTimestamp:new Date(t*1000).toISOString().replace('.000',''),name,namespace:ns,uid:sa.metadata.uid},spec:{audiences:aud.length?aud:[iss],boundObjectRef:null,expirationSeconds:s},status:{expirationTimestamp:new Date((t+s)*1000).toISOString().replace('.000',''),token:jwt}},a)};
 }
 const GEN={
  namespace:(a)=>({apiVersion:'v1',kind:'Namespace',metadata:{name:wantName(a,2,'create namespace')},spec:{},status:{}}),
  serviceaccount:a=>({apiVersion:'v1',kind:'ServiceAccount',metadata:{name:wantName(a,2,'create serviceaccount')}}),
  configmap:(a,io)=>{const name=wantName(a,2,'create configmap'),data={...literal(a,`ConfigMap "${name}"`),...fromFiles(a,io)};return{apiVersion:'v1',...(Object.keys(data).length?{data}:{}),kind:'ConfigMap',metadata:{name}}},
  secret:(a,io)=>{const t=a.pos[2];if(!['generic','tls','docker-registry'].includes(t))fail(t?`error: unknown command "${a.pos.slice(2).join(' ')}"\nSee 'kubectl create secret -h' for help and examples`:"error: must specify one of the available subcommands: docker-registry, generic, tls\nSee 'kubectl create secret -h' for help and examples");if(t==='tls')return tlsSecret(a,io);if(t==='docker-registry')return dockerSecret(a,io);const name=wantName(a,3,'create secret generic'),data={...literal(a,`Secret "${name}"`),...fromFiles(a,io)};return{apiVersion:'v1',...(Object.keys(data).length?{data:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,LAB.b64(v)]))}:{}),kind:'Secret',metadata:{name},...(a.one('type')?{type:a.one('type')}:{})}},
  deployment:a=>{const name=wantName(a,2,'create deployment'),imgs=a.many('image');if(!imgs.length)fail('error: required flag(s) "image" not set');const labels={app:name};return{apiVersion:'apps/v1',kind:'Deployment',metadata:{labels,name},spec:{replicas:+a.one('replicas',1),selector:{matchLabels:labels},strategy:{},template:{metadata:{labels},spec:{containers:imgs.map(image=>({...(a.tail?{command:a.tail}:{}),image,name:cname(image),...(a.one('port')?{ports:[{containerPort:+a.one('port')}]}:{}),resources:{}}))}}},status:{}}},
  job:a=>{
   const name=wantName(a,2,'create job'),from=a.one('from');
   if(from){const [t,n]=from.split('/'),k=kindOf(t);if(k?.kind!=='CronJob')fail('error: from must be an existing cronjob');const c=C.need('CronJob',nsOf(a,k),n);return{apiVersion:'batch/v1',kind:'Job',metadata:{annotations:{'cronjob.kubernetes.io/instantiate':'manual',...c.spec.jobTemplate.metadata?.annotations},...(c.spec.jobTemplate.metadata?.labels?{labels:c.spec.jobTemplate.metadata.labels}:{}),name,ownerReferences:[{apiVersion:'batch/v1',controller:true,kind:'CronJob',name:n,uid:c.metadata.uid}]},spec:c.spec.jobTemplate.spec}}
   const image=a.one('image')||fail('error: either --image or --from must be specified');
   return{apiVersion:'batch/v1',kind:'Job',metadata:{name},spec:{template:{metadata:{},spec:{containers:[{...(a.tail?{command:a.tail}:{}),image,name,resources:{}}],restartPolicy:'Never'}}},status:{}}},
  cronjob:a=>{const name=wantName(a,2,'create cronjob'),image=must(a,'image'),schedule=must(a,'schedule');return{apiVersion:'batch/v1',kind:'CronJob',metadata:{name},spec:{jobTemplate:{metadata:{name},spec:{template:{metadata:{},spec:{containers:[{...(a.tail?{command:a.tail}:{}),image,name,resources:{}}],restartPolicy:a.one('restart','OnFailure')}}}},schedule},status:{}}},
  role:a=>({apiVersion:RB+'/v1',kind:'Role',metadata:{name:wantName(a,2,'create role')},rules:rulesFrom(a)}),
  clusterrole:a=>({apiVersion:RB+'/v1',kind:'ClusterRole',metadata:{name:wantName(a,2,'create clusterrole')},rules:rulesFrom(a)}),
  rolebinding:a=>{const name=wantName(a,2,'create rolebinding'),r=a.one('role'),c=a.one('clusterrole');if(!r===!c)fail('error: exactly one of clusterrole or role must be specified');return{apiVersion:RB+'/v1',kind:'RoleBinding',metadata:{name},roleRef:{apiGroup:RB,kind:r?'Role':'ClusterRole',name:r||c},subjects:subjectsFrom(a)}},
  clusterrolebinding:a=>({apiVersion:RB+'/v1',kind:'ClusterRoleBinding',metadata:{name:wantName(a,2,'create clusterrolebinding')},roleRef:{apiGroup:RB,kind:'ClusterRole',name:a.one('clusterrole')||fail('error: clusterrole must be specified')},subjects:subjectsFrom(a)}),
  service:a=>{const t=a.pos[2],name=wantName(a,3,'create service '+t),type={clusterip:'ClusterIP',nodeport:'NodePort',loadbalancer:'LoadBalancer',externalname:'ExternalName'}[t]||fail("error: must specify one of the available subcommands: clusterip, externalname, loadbalancer, nodeport\nSee 'kubectl create service -h' for help and examples"),labels={app:name},ports=tcp(a);if(!ports.length&&type!=='ExternalName'&&a.one('clusterip')!=='None')fail('error: at least one tcp port specifier must be provided');if(a.one('node-port'))ports[0].nodePort=+a.one('node-port');return{apiVersion:'v1',kind:'Service',metadata:{labels,name},spec:{...(a.one('clusterip')?{clusterIP:a.one('clusterip')}:{}),...(type==='ExternalName'?{externalName:must(a,'external-name')}:{}),...(ports.length?{ports}:{}),selector:labels,type},status:{loadBalancer:{}}}},
  ingress:a=>{const name=wantName(a,2,'create ingress'),R=(a.F.rule||[]).flatMap(r=>r.split(/,(?=[^=,]*\/|[^=,]*=[^=,]*:)(?!tls)/)),hosts=[];if(!R.length&&!a.one('default-backend'))fail('error: not enough information provided: every ingress has to either specify a default-backend (which catches all traffic) or a list of rules (which catch specific paths)');
   for(const r of R){const m=/^([^/=]*)(\/[^=]*)?=([^:=]+):([^,]+?)(,tls(?:=(.+))?)?$/.exec(r);if(!m)fail(`error: rule ${r} is invalid and should be in format host/path=svcname:svcport[,tls[=secret]]`);const [,host,path='',svc,port]=m,star=path.endsWith('*');let h=hosts.find(x=>x.host===host);if(!h)hosts.push(h={host,paths:[]});h.paths.push({backend:{service:{name:svc,port:/^\d+$/.test(port)?{number:+port}:{name:port}}},path:star?path.slice(0,-1)||'/':path||'/',pathType:star?'Prefix':'Exact'})}
   const d=a.one('default-backend')?.split(':');
   return{apiVersion:'networking.k8s.io/v1',kind:'Ingress',metadata:{...(a.F.annotation?{annotations:Object.fromEntries(a.F.annotation.map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]))}:{}),name},spec:{...(d?{defaultBackend:{service:{name:d[0],port:/^\d+$/.test(d[1])?{number:+d[1]}:{name:d[1]}}}}:{}),...(a.one('class')?{ingressClassName:a.one('class')}:{}),...(hosts.length?{rules:hosts.map(h=>({...(h.host?{host:h.host}:{}),http:{paths:h.paths}}))}:{})},status:{loadBalancer:{}}}},
  quota:a=>({apiVersion:'v1',kind:'ResourceQuota',metadata:{name:wantName(a,2,'create quota')},spec:{...(a.F.hard?{hard:Object.fromEntries(a.many('hard').map(x=>x.split('=')))}:{})},status:{}}),
  poddisruptionbudget:a=>{const name=wantName(a,2,'create poddisruptionbudget'),s=selector(must(a,'selector')),n=v=>/^\d+$/.test(v)?+v:v;return{apiVersion:'policy/v1',kind:'PodDisruptionBudget',metadata:{name},spec:{...(a.one('max-unavailable')?{maxUnavailable:n(a.one('max-unavailable'))}:{}),...(a.one('min-available')?{minAvailable:n(a.one('min-available'))}:{}),selector:{matchLabels:Object.fromEntries(s.matchExpressions.map(e=>[e.key,e.values[0]]))}},status:{currentHealthy:0,desiredHealthy:0,disruptionsAllowed:0,expectedPods:0}}},
  priorityclass:a=>({apiVersion:'scheduling.k8s.io/v1',...(a.one('description')?{description:a.one('description')}:{}),kind:'PriorityClass',metadata:{name:wantName(a,2,'create priorityclass')},preemptionPolicy:'PreemptLowerPriority',value:+a.one('value',0)}),
 };
 const ALIAS={ns:'namespace',sa:'serviceaccount',cm:'configmap',deploy:'deployment',cj:'cronjob',svc:'service',ing:'ingress',resourcequota:'quota',pdb:'poddisruptionbudget',pc:'priorityclass'};
 const cname=image=>{const r=image.split('/').pop().split('@')[0].split(':')[0];return r.toLowerCase().replace(/[^a-z0-9-]/g,'-')};
 function create(a,io){
  if(given(a))return each(load(a,io),([o,file])=>{check(o,'creating',file);return make(o,a,{file})},'creating');
  const t=a.pos[1];if(!t)fail("error: must specify one of -f and -k");
  const g=GEN[ALIAS[t]||t];
  if(!g&&t==='token')return token(a);
  if(!g){if(kindOf(t))return done('',[`Error: must specify one of -f and -k`]);fail(`error: unknown command "${t}" for "kubectl create"`.replace(/^error: /,'Error: '))}
  const o=g(a,io);
  // Quase todo gerador escreve a sua própria frase antes do erro do API server.
  try{return{txt:make(o,a)}}catch(e){const w={Deployment:'deployment:',Job:'job:',CronJob:'cronjob:',Ingress:'ingress:',ResourceQuota:'quota:',RoleBinding:'rolebinding:',ClusterRoleBinding:'clusterrolebinding:',PodDisruptionBudget:'poddisruptionbudgets:',PriorityClass:'priorityclass:',ConfigMap:'configmap:',Secret:'secret',ServiceAccount:'serviceaccount:',Service:(o.spec?.type||'')+' service:'}[o.kind];if(!(e instanceof ApiError)||!w)throw e;fail(`error: failed to create ${w} ${e.message}`)}
 }
 function each(list,f,verb){
  const out=[],errors=[];
  for(const x of list){try{out.push(f(x))}catch(e){if(e instanceof ApiError)errors.push(errText(e,x[1],e.verb||verb));else if(e instanceof Usage&&list.length>1)errors.push(e.message);else throw e}}
  return done(out.join('\n'),errors);
 }
 const envList=l=>(l||[]).map(v=>{const i=v.indexOf('=');if(i<1)fail(`error: invalid env: ${v}`);return{name:v.slice(0,i),value:v.slice(i+1).replace(/^(["'])(.*)\1$/,'$2')}});
 const labelMap=t=>Object.fromEntries(t.split(',').map(x=>{const i=x.indexOf('=');if(i<1)fail(`error: unexpected label spec: ${x}`);return[x.slice(0,i),x.slice(i+1)]}));
 function run(a,io){
  const image=a.one('image')||fail('error: required flag(s) "image" not set'),name=a.pos[1]||fail('error: NAME is required for run'),extra=a.tail||a.pos.slice(2);
  const labels=a.one('labels')?labelMap(a.one('labels')):{run:name},port=a.one('port');
  const o={apiVersion:'v1',kind:'Pod',metadata:{labels,name},spec:{containers:[{...(extra.length?{[a.on('command')?'command':'args']:extra}:{}),...(a.F.env?{env:envList(a.F.env)}:{}),image,name,...(port?{ports:[{containerPort:+port}]}:{}),resources:{},...(a.on('stdin')?{stdin:true,stdinOnce:true}:{}),...(a.on('tty')?{tty:true}:{})}],dnsPolicy:'ClusterFirst',restartPolicy:a.one('restart','Always')},status:{}};
  if(a.F.overrides){let over;try{over=JSON.parse(a.one('overrides'))}catch{fail(`error: Invalid JSON Patch`)}if(a.one('override-type','merge')!=='merge')note('--override-type='+a.one('override-type'));const merged=plainMerge(o,over);o.metadata=merged.metadata;o.spec=merged.spec;for(const c of o.spec.containers||[])c.resources=c.resources||{}}
  if(!['Always','OnFailure','Never'].includes(o.spec.restartPolicy))fail(`error: invalid restart policy: ${o.spec.restartPolicy}, valid values are: Always, OnFailure, Never`);
  if(a.on('expose')&&!port)fail('error: --port must be set when exposing a service');
  if(a.on('rm')||a.on('stdin')&&extra.length){
   // Pod de teste descartável: roda o comando, mostra a saída e some.
   const pod=C.create({...o,metadata:{...o.metadata,namespace:nsOf(a,byKind.Pod)},spec:{...o.spec,containers:[{...o.spec.containers[0],args:undefined,command:['sleep','3600']}]}}),r=shellIn(pod,pod.spec.containers[0],extra);
   if(a.on('rm')){C.remove('Pod',pod.metadata.namespace,name);return{txt:[r.txt,`pod "${name}" deleted from ${pod.metadata.namespace} namespace`].filter(Boolean).join('\n'),err:r.err}}
   return r;
  }
  const out=[make(o,a)];
  if(a.on('expose'))out.push((a.one('output')?'---\n':'')+make({apiVersion:'v1',kind:'Service',metadata:{name},spec:{ports:[{port:+port,protocol:'TCP',targetPort:+port}],selector:labels},status:{loadBalancer:{}}},a));
  return{txt:out.join('\n')};
 }
 function expose(a){
  const [[k,name]]=targets(a.pos.slice(1).length?a.pos.slice(1):fail('error: you must provide one or more resources by argument or filename'));
  if(!name)fail('error: resource(s) were provided, but no name was specified');
  if(!['Deployment','ReplicaSet','Pod','Service'].includes(k.kind))fail(`error: cannot expose a ${k.kind}.${k.group}`);
  const o=C.need(k.kind,nsOf(a,k),name),sel=a.one('selector')?labelMap(a.one('selector')):k.kind==='Pod'?o.metadata.labels:k.kind==='Service'?o.spec.selector:o.spec.selector.matchLabels;
  if(!sel||!Object.keys(sel).length)fail("error: couldn't retrieve selectors via --selector flag or introspection: "+(k.kind==='Service'?'the service has no pod selector set':'the pod has no labels and cannot be exposed'));
  const spec=k.kind==='Pod'?o.spec:o.spec.template?.spec,open=(spec?.containers||[]).flatMap(c=>c.ports||[]),given=a.one('port')?.split(',');
  if(!given&&!open.length)fail("error: couldn't find port via --port flag or introspection");
  const list=(given||open.map(p=>p.containerPort)).map((p,i,l)=>({...(l.length>1?{name:'port-'+(i+1)}:{}),port:+p,protocol:a.one('protocol','TCP'),targetPort:a.one('target-port')?/^\d+$/.test(a.one('target-port'))?+a.one('target-port'):a.one('target-port'):+p}));
  const svc={apiVersion:'v1',kind:'Service',metadata:{...(o.metadata.labels?{labels:o.metadata.labels}:{}),name:a.one('name',name),namespace:o.metadata.namespace},spec:{ports:list,selector:sel,...(a.one('type')?{type:a.one('type')}:{})},status:{loadBalancer:{}}};
  if(dry(a)==='client'&&!a.one('namespace'))delete svc.metadata.namespace;
  const m=make(svc,a);return{txt:a.one('output')?m:m.replace(' created',' exposed')};
 }

 /* ---------- apply, replace, edit, patch ---------- */
 const KEY={containers:['name'],initContainers:['name'],volumes:['name'],env:['name'],volumeMounts:['mountPath'],imagePullSecrets:['name'],tolerations:null};
 const listKey=(name,parent)=>name==='ports'?(parent==='spec'?['port']:['containerPort']):KEY[name];
 /** Junta o que mudou no arquivo com o que está no ar (patch estratégico de três vias). */
 function merge(live,next,last,name='',parent=''){
  if(Array.isArray(next)){
   const by=listKey(name,parent)?.[0];
   if(!by||!Array.isArray(live)||!next.every(x=>x&&typeof x==='object'))return clone(next);
   const out=live.filter(x=>next.some(y=>y[by]===x[by])||!(last||[]).some(y=>y[by]===x[by])).map(x=>{const y=next.find(z=>z[by]===x[by]);return y?merge(x,y,(last||[]).find(z=>z[by]===x[by]),'',name):x});
   for(const y of next)if(!out.some(x=>x[by]===y[by]))out.push(clone(y));
   return out;
  }
  if(!next||typeof next!=='object')return next;
  const out=live&&typeof live==='object'&&!Array.isArray(live)?clone(live):{};
  for(const k of Object.keys(last||{}))if(!(k in next))delete out[k];
  for(const [k,v] of Object.entries(next)){if(v===null)delete out[k];else out[k]=merge(out[k],v,last?.[k],k,name)}
  return out;
 }
 function apply(a,io){
  if(!given(a))fail('error: must specify one of -f and -k');
  const warn=[];
  const r=each(load(a,io),([o,file])=>{
   const k=byKind[o.kind],d=dry(a);o.metadata=o.metadata||{};
   if(k.namespaced)o.metadata.namespace=o.metadata.namespace||nsOf(a,k);
   const old=C.get(k.kind,o.metadata.namespace,o.metadata.name),mark=JSON.stringify(sortKeys({...o,metadata:{annotations:{},...o.metadata}}))+'\n';
   check(o,old?'applying patch to':'creating',file);
   if(!old){const n=clone(o);n.metadata.annotations={...n.metadata.annotations,[LAST]:mark};delete n.status;if(d==='client')return a.one('output')?print(n,a):`${outside(k,o)} created (dry run)`;let live;try{live=C.create(n,{dry:!!d})}catch(e){e.verb='creating';throw e}return a.one('output')?print(live,a):`${outside(k,o)} created${d?' (server dry run)':''}`}
   const prev=old.metadata.annotations?.[LAST];
   if(!prev&&!d)warn.push(`Warning: resource ${k.plural}/${o.metadata.name} is missing the ${LAST} annotation which is required by kubectl apply. kubectl apply should only be used on resources created declaratively by either kubectl create --save-config or kubectl apply. The missing annotation will be patched automatically.`);
   const n=merge(old,{...o,metadata:{annotations:{},...o.metadata}},prev?JSON.parse(prev):null);n.status=old.status;n.metadata.annotations={...n.metadata.annotations,[LAST]:mark};
   const base=clone(old);base.metadata.annotations={...base.metadata.annotations,[LAST]:mark};
   const {changed}=C.update(n,{dry:!!d});
   const same=!changed||LAB.same(sortKeys(clean(old).spec??clean(old)),sortKeys(clean(n).spec??clean(n)))&&LAB.same(clean(old).metadata.labels,clean(n).metadata.labels)&&LAB.same(sortKeys(clean(old).metadata.annotations||{}),sortKeys(clean(n).metadata.annotations||{}))&&!!prev;
   return a.one('output')?print(C.get(k.kind,o.metadata.namespace,o.metadata.name),a):`${outside(k,o)} ${same?'unchanged':'configured'}${d?` (${d==='server'?'server ':''}dry run)`:''}`;
  },'applying patch to');
  return{...r,txt:[...warn,r.txt].filter(Boolean).join('\n')};
 }
 function replace(a,io){
  if(!given(a))fail('error: must specify one of -f and -k');
  const force=a.on('force');
  return each(load(a,io),([o,file])=>{
   const k=byKind[o.kind];check(o,'replacing',file);if(k.namespaced)o.metadata.namespace=o.metadata.namespace||nsOf(a,k);
   const old=C.get(k.kind,o.metadata.namespace,o.metadata.name);
   if(force){let t='';if(old){C.remove(k.kind,o.metadata.namespace,o.metadata.name);t=deleted(k,old,a)+'\n'}for(const f of ['uid','resourceVersion','creationTimestamp','ownerReferences','generation'])delete o.metadata[f];C.create(o);return t+`${outside(k,o)} replaced`}
   if(!old)throw new ApiError('NotFound',`${k.full} "${o.metadata.name}" not found`);
   C.update(o);return`${outside(k,o)} replaced`;
  },'replacing');
 }
 function edit(a){
  const [[k,name]]=targets(a.pos.slice(1).length?a.pos.slice(1):fail('error: must specify the type of resource to edit'));
  if(!name)note('edit sem nome');
  const o=C.need(k.kind,nsOf(a,k),name),initial=`# Please edit the object below. Lines beginning with a '#' will be ignored,\n# and an empty file will abort the edit. If an error occurs while saving this file will be\n# reopened with the relevant failures.\n#\n`+dump(o);
  return{txt:'',editor:{name:`${k.plural}/${name}`,initial,kubectl:true,save(text){
   try{
    const list=docs(text.replace(/^#.*\n/gm,''),name+'.yaml');if(!list.length)return{txt:'Edit cancelled, no changes made.'};
    const n=list[0];check(n,'editing');if(n.kind!==o.kind||n.metadata?.name!==name)fail(`error: At least one of apiVersion, kind and name was changed`);
    const {changed}=C.update(n);return{txt:changed?`${outside(k,o)} edited`:'Edit cancelled, no changes made.'};
   }catch(e){
    if(!(e instanceof ApiError||e instanceof Usage))throw e;
    const line=/line (\d+)/.exec(e.message);
    return{err:1,txt:e instanceof ApiError?errText(e):e.message,...(line?{line:+line[1]+4}:{})};
   }
  }}};
 }
 const rejected=()=>Object.assign(new ApiError('Invalid','The request is invalid: the server rejected our request due to an error in our request'),{generic:true});
 const json6902=(o,ops)=>{
  for(const op of ops){
   const path=(op.path||'').split('/').slice(1).map(x=>x.replace(/~1/g,'/').replace(/~0/g,'~'));
   // Só campos do próprio objeto: /__proto__/x não pode alcançar o protótipo comum da página.
   if(path.some(p=>['__proto__','constructor','prototype'].includes(p)))throw rejected();
   const at=path.slice(0,-1).reduce((x,p)=>{if(!x||typeof x!=='object'||!Object.hasOwn(x,p))throw rejected();return x[p]},o);
   const k=path.at(-1);
   if(op.op==='remove'){if(!(k in at))throw rejected();Array.isArray(at)?at.splice(+k,1):delete at[k]}
   else if(Array.isArray(at)&&op.op==='add')k==='-'?at.push(op.value):at.splice(+k,0,op.value);
   else if(op.op==='replace'&&!(k in at))throw rejected();
   else at[k]=op.value;
  }
  return o;
 };
 const plainMerge=(o,p)=>{if(!p||typeof p!=='object'||Array.isArray(p))return clone(p);const out=o&&typeof o==='object'&&!Array.isArray(o)?clone(o):{};for(const [k,v] of Object.entries(p))if(v===null)delete out[k];else out[k]=plainMerge(out[k],v);return out};
 const drop=(o,path)=>{const p=path.replace(/\[(\d+)\]/g,'.$1').split('.'),last=p.pop(),at=p.reduce((x,k)=>x?.[k],o);if(at)delete at[last]};
 function patch(a){
  const [[k,name]]=targets(a.pos.slice(1)),text=a.one('patch')||fail('error: must specify --patch or --patch-file containing the contents of the patch'),type=a.one('type','strategic');
  if(!name)fail('error: resource(s) were provided, but no name was specified');
  let p;try{p=Y().load(text,{schema:schema()})}catch{fail(`error: unable to parse "${text}": yaml: ${pt()?'YAML ou JSON inválido':'invalid YAML or JSON'}`)}
  const old=C.need(k.kind,nsOf(a,k),name),n=type==='json'?json6902(clone(old),p):type==='merge'?plainMerge(old,p):merge(old,p,null);
  const lost=LAB.strict(k.kind,n);for(const f of lost)drop(n,f);const {changed,object}=C.update(n,{dry:!!dry(a)});
  if(a.one('output'))return{txt:print(object,a)};
  return{txt:[...lost.map(f=>`Warning: unknown field "${f}"`),`${outside(k,old)} patched${changed?'':' (no change)'}`].join('\n')};
 }

 /* ---------- mudanças pontuais ---------- */
 const picked=(a,args)=>{
  const sel=a.one('selector')&&selector(a.one('selector')),out=[];
  for(const [k,name] of targets(args)){
   if(name)out.push([k,C.need(k.kind,nsOf(a,k),name)]);
   else if(sel||a.on('all'))for(const o of C.list(k.kind,a.on('all-namespaces')?null:nsOf(a,k)))if(!sel||matches(sel,o.metadata.labels))out.push([k,o]);
  }
  return out;
 };
 const change=(a,k,o,word)=>{const d=dry(a);if(d&&a.one('output'))return print(o,a);const {changed,object}=C.update(o,{dry:!!d});return a.one('output')?print(object,a):`${outside(k,o)} ${typeof word==='function'?word(changed):word}${d?` (${d==='server'?'server ':''}dry run)`:''}`};
 function scale(a){
  if(a.F.replicas===undefined)fail("error: required flag(s) \"replicas\" not set");
  const n=+a.one('replicas');if(!(n>=0))fail('error: The --replicas=COUNT flag is required, and COUNT must be greater than or equal to 0');
  const list=picked(a,a.pos.slice(1));if(!list.length)fail('error: no objects passed to scale');
  return{txt:list.map(([k,o])=>{if(o.spec?.replicas===undefined)fail(`Error from server (NotFound): the server could not find the requested resource`);o.spec.replicas=n;return change(a,k,o,'scaled')}).join('\n')};
 }
 function marks(a,field){
  const args=a.pos.slice(1),i=args.findIndex((x,j)=>j>0&&(/=/.test(x)||/-$/.test(x))),spec=i<0?[]:args.slice(i),verb=field==='labels'?'label':'annotation';
  if(a.on('list')){const list=picked(a,args);return{txt:list.flatMap(([,o])=>Object.keys(o.metadata[field]||{}).sort().map(k=>k+'='+o.metadata[field][k])).join('\n')}}
  if(!spec.length)fail(`error: at least one ${verb} update is required`);
  const list=picked(a,args.slice(0,i));if(!list.length){if(a.on('all')||a.F.selector)return{txt:''};fail(`error: resource(s) were provided, but no name was specified`)}
  return each(list.map(x=>[x]),([[k,o]])=>{
   const m={...o.metadata[field]},was=JSON.stringify(m);let gone=false;const notes=[];
   for(const s of spec){
    if(/-$/.test(s)&&!s.includes('=')){const n=s.slice(0,-1);if(n in m){delete m[n];gone=true}else notes.push(`${verb} "${n}" not found.`);continue}
    const j=s.indexOf('='),n=s.slice(0,j),v=s.slice(j+1);
    if(field==='labels'&&v&&!/^[A-Za-z0-9]([-A-Za-z0-9_.]*[A-Za-z0-9])?$/.test(v))fail(`error: invalid label value: "${n}=${v}": a valid label must be an empty string or consist of alphanumeric characters, '-', '_' or '.', and must start and end with an alphanumeric character (e.g. 'MyValue',  or 'my_value',  or '12345', regex used for validation is '(([A-Za-z0-9][-A-Za-z0-9_.]*)?[A-Za-z0-9])?')`);
    if(n in m&&m[n]!==v&&!a.on('overwrite'))fail(field==='labels'?`error: '${n}' already has a value (${m[n]}), and --overwrite is false`:`error: --overwrite is false but found the following declared annotation(s): '${n}' already has a value (${m[n]})`);
    m[n]=v;
   }
   if(Object.keys(m).length)o.metadata[field]=m;else delete o.metadata[field];
   const same=was===JSON.stringify(m);
   return[...notes,change(a,k,o,field==='labels'?same?'not labeled':gone&&spec.every(s=>/-$/.test(s))?'unlabeled':'labeled':'annotated')].join('\n');
  });
 }
 function taint(a){
  const args=a.pos.slice(1);if(args[0]!=='node'&&args[0]!=='nodes'&&args[0]!=='no')fail(`error: invalid resource type ${args[0]}, only node(s) is supported`.replace('node(s) is','nodes are'));
  const names=args.slice(1).filter(x=>!/[:=]|-$/.test(x)),spec=args.slice(1).filter(x=>/[:=]|-$/.test(x)&&!names.includes(x));
  if(!spec.length)fail('error: at least one taint update is required');
  const nodes=a.on('all')||a.one('selector')?picked(a,['nodes']).map(x=>x[1]):names.map(n=>C.need('Node','',n));
  return{txt:nodes.map(n=>{
   const t=[...(n.spec.taints||[])];let add=0,del=0;
   for(const s of spec){
    const off=/-$/.test(s),m=/^([^=:]+)(?:=([^:]*))?(?::(\w+))?$/.exec(off?s.slice(0,-1):s);
    if(!m||!off&&!m[3])fail(`error: invalid taint spec: ${s}, expected <key>=<value>:<effect>, <key>:<effect> or <key>-`.replace(/, expected.*$/,''));
    if(m[3]&&!['NoSchedule','PreferNoSchedule','NoExecute'].includes(m[3]))fail(`error: invalid taint effect: ${m[3]}, unsupported taint effect\nSee 'kubectl taint -h' for help and examples`);
    const hit=t.findIndex(x=>x.key===m[1]&&(!m[3]||x.effect===m[3]));
    if(off){if(hit<0)fail(`error: taint "${s.slice(0,-1)}" not found`);for(let i=t.length-1;i>=0;i--)if(t[i].key===m[1]&&(!m[3]||t[i].effect===m[3]))t.splice(i,1);del++;continue}
    if(hit>=0){if(!a.on('overwrite'))fail(`error: node ${n.metadata.name} already has ${m[1]} taint(s) with same effect(s) and --overwrite is false`);t.splice(hit,1)}
    t.push({effect:m[3],key:m[1],...(m[2]?{value:m[2]}:{})});add++;if(hit>=0)del++;
   }
   if(t.length)n.spec.taints=t;else delete n.spec.taints;
   C.update(n);return`node/${n.metadata.name} ${add&&del?'modified':del?'untainted':'tainted'}`;
  }).join('\n')};
 }
 function cordon(a,off){
  const list=a.one('selector')?picked(a,['nodes']).map(x=>x[1]):a.pos.slice(1).map(n=>C.need('Node','',n.replace(/^nodes?\//,'')));
  if(!list.length)fail(`error: USAGE: ${off?'cordon':'uncordon'} NODE [flags]\nSee 'kubectl ${off?'cordon':'uncordon'} -h' for help and examples`);
  return{txt:list.map(n=>{const was=!!n.spec.unschedulable;if(was===off)return`node/${n.metadata.name} already ${off?'cordoned':'uncordoned'}`;if(off)n.spec.unschedulable=true;else delete n.spec.unschedulable;C.update(n);return`node/${n.metadata.name} ${off?'cordoned':'uncordoned'}`}).join('\n')};
 }
 function drain(a){
  const n=C.need('Node','',(a.pos[1]||fail("error: USAGE: drain NODE [flags]\nSee 'kubectl drain -h' for help and examples")).replace(/^nodes?\//,'')),name=n.metadata.name;
  const out=[n.spec.unschedulable?`node/${name} already cordoned`:`node/${name} cordoned`];
  if(!n.spec.unschedulable){n.spec.unschedulable=true;C.update(n)}
  const pods=C.list('Pod').filter(p=>p.spec.nodeName===name),ds=pods.filter(p=>p.metadata.ownerReferences?.[0]?.kind==='DaemonSet'),lone=pods.filter(p=>!p.metadata.ownerReferences&&!p.metadata.annotations?.['kubernetes.io/config.mirror']&&!['Succeeded','Failed'].includes(p.status.phase)),local=pods.filter(p=>!ds.includes(p)&&!lone.includes(p)&&(p.spec.volumes||[]).some(v=>v.emptyDir)&&!['Succeeded','Failed'].includes(p.status.phase)),id=p=>p.metadata.namespace+'/'+p.metadata.name,errors=[];
  if(ds.length&&!a.on('ignore-daemonsets'))errors.push('cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore): '+ds.map(id).join(', '));
  if(local.length&&!a.on('delete-emptydir-data'))errors.push('cannot delete Pods with local storage (use --delete-emptydir-data to override): '+local.map(id).join(', '));
  if(lone.length&&!a.on('force'))errors.push('cannot delete cannot delete Pods that declare no controller (use --force to override): '.replace('cannot delete cannot','cannot')+lone.map(id).join(', '));
  if(errors.length){const t=errors.length>1?'['+errors.join(', ')+']':errors[0];return{txt:[...out,`error: unable to drain node "${name}" due to error: ${t}, continuing command...`,`There are pending nodes to be drained:`,` ${name}`,...errors].join('\n'),err:1}}
  const warn=[lone.length?'deleting Pods that declare no controller: '+lone.map(id).join(', '):'',ds.length?'ignoring DaemonSet-managed Pods: '+ds.map(id).join(', '):''].filter(Boolean);
  if(warn.length)out.push('Warning: '+warn.join('; '));
  const go=pods.filter(p=>!ds.includes(p)&&!p.metadata.annotations?.['kubernetes.io/config.mirror']);
  for(const p of go)out.push(`evicting pod ${id(p)}`);
  for(const p of go){
   const b=C.disrupt(p);
   if(b){out.push(`error when evicting pods/"${p.metadata.name}" -n "${p.metadata.namespace}" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.`,pt()?`# O kubectl real repete a cada 5 s até o PodDisruptionBudget "${b.metadata.name}" permitir.`:`# Real kubectl retries every 5s until PodDisruptionBudget "${b.metadata.name}" allows it.`);return{txt:out.join('\n'),err:1}}
   if(C.get('Pod',p.metadata.namespace,p.metadata.name))C.remove('Pod',p.metadata.namespace,p.metadata.name);out.push(`pod/${p.metadata.name} evicted`);
  }
  out.push(`node/${name} drained`);return{txt:out.join('\n')};
 }
 const deleted=(k,o,a)=>`${k.one} "${o.metadata.name}" ${a.on('force')&&a.one('grace-period')==='0'?'force ':''}deleted${k.namespaced?` from ${o.metadata.namespace} namespace`:''}`;
 function remove(a,io){
  const cascade=a.one('cascade','background')!=='orphan'&&a.one('cascade')!=='false',zap=(k,o)=>{C.remove(k.kind,o.metadata.namespace,o.metadata.name,{cascade});const held=C.get(k.kind,o.metadata.namespace,o.metadata.name);return deleted(k,o,a)+(held?.metadata.deletionTimestamp?`\n# ${pt()?'O kubectl real espera aqui: o objeto está em uso e fica Terminating até ser liberado.':'Real kubectl waits here: the object is in use and stays Terminating until it is released.'}`:'')},warn=a.on('force')&&a.one('grace-period')==='0'?['Warning: Immediate deletion does not wait for confirmation that the running resource has been terminated. The resource may continue to run on the cluster indefinitely.']:[];
  if(given(a))return each(load(a,io),([o,file])=>{const k=byKind[o.kind],ns=k.namespaced?o.metadata.namespace||nsOf(a,k):'';return zap(k,C.need(k.kind,ns,o.metadata.name))},'deleting');
  const args=a.pos.slice(1);if(!args.length)fail('error: You must provide one or more resources by argument or filename.\nExample resource specifications include:\n   \'-f rsrc.yaml\'\n   \'--filename=rsrc.json\'\n   \'<resource> <name>\'\n   \'<resource>\'');
  const out=[],errors=[],sel=a.one('selector')&&selector(a.one('selector')),list=targets(args);
  if(a.F.namespace&&list.some(x=>!x[0].namespaced))C.warn('deleting cluster-scoped resources, not scoped to the provided namespace');
  if(list.every(x=>!x[1])&&!sel&&!a.on('all'))fail('error: resource(s) were provided, but no name was specified');
  for(const [k,name] of list){
   if(name){const o=C.get(k.kind,nsOf(a,k),name);if(o)out.push(zap(k,o));else if(!a.on('ignore-not-found'))errors.push(`Error from server (NotFound): ${k.full} "${name}" not found`)}
   else for(const o of C.list(k.kind,a.on('all-namespaces')?null:nsOf(a,k)))if((!sel||matches(sel,o.metadata.labels))&&C.get(k.kind,o.metadata.namespace,o.metadata.name))out.push(zap(k,o));
  }
  if(!out.length&&!errors.length)return{txt:list.some(x=>x[1])?'':'No resources found'};
  return done([...warn,...out].join('\n'),errors);
 }
 const tpl=o=>o.kind==='Pod'?o:o.kind==='CronJob'?o.spec.jobTemplate.spec.template:o.spec?.template;
 /** set subject acrescenta contas a um vínculo que já existe. */
 function subject(a){
  const add=subjectsFrom(a);if(!add.length)fail('error: you must specify at least one value of user, group or serviceaccount');
  return each(picked(a,a.pos.slice(2)).map(x=>[x]),([[k,o]])=>{
   if(!/Binding$/.test(k.kind))fail('error: setting subjects is not supported for '+k.plural);
   const list=o.subjects||[],id=s=>[s.kind,s.namespace||'',s.name].join('/'),fresh=add.filter(s=>!list.some(x=>id(x)===id(s)));if(!fresh.length)return'';
   o.subjects=[...list,...fresh];return change(a,k,o,'subjects updated');
  });
 }
 function set(a){
  const what=a.pos[1],args=a.pos.slice(2),i=args.findIndex(x=>/^[^/]+=|-$/.test(x)||/=/.test(x)),spec=i<0?[]:args.slice(i);
  if(what==='subject')return subject(a);
  if(!['image','resources','env','serviceaccount','sa','selector'].includes(what))fail(`error: unknown command "${a.pos.slice(1).join(' ')}"\nSee 'kubectl set -h' for help and examples`);
  const names=what==='serviceaccount'||what==='sa'?args.slice(0,-1):i<0?args:args.slice(0,i),list=picked(a,names);
  if(!list.length&&(a.on('all')||a.F.selector))return{txt:''};
  if(!list.length)fail('error: one or more resources must be specified as <resource> <name> or <resource>/<name>');
  return each(list.map(x=>[x]),([[k,o]])=>{
   const t=tpl(o),all=t?[...t.spec.containers,...(t.spec.initContainers||[])]:[];
   if(what==='image'){
    if(!spec.length)fail('error: at least one image update is required');
    for(const s of spec){const [n,img]=[s.slice(0,s.indexOf('=')),s.slice(s.indexOf('=')+1)],hit=n==='*'?all:all.filter(c=>c.name===n);if(!hit.length)fail(`error: unable to find container named "${n}"`);for(const c of hit)c.image=img}
    const same=LAB.same(tpl(C.get(k.kind,o.metadata.namespace,o.metadata.name)),t);if(same)return'';
    return change(a,k,o,'image updated');
   }
   if(what==='resources'){
    const pick=a.one('containers')?all.filter(c=>c.name===a.one('containers')):t.spec.containers;if(!pick.length)fail(`error: unable to find container named ${a.one('containers')}`);
    for(const c of pick)for(const f of ['limits','requests'])if(a.F[f]){c.resources=c.resources||{};c.resources[f]={...c.resources[f],...Object.fromEntries(a.many(f).map(x=>x.split('=')))}}
    return change(a,k,o,'resource requirements updated');
   }
   if(what==='env'){
    if(a.on('list'))return all.flatMap(c=>[`# ${k.kind} ${o.metadata.name}, container ${c.name}`,...(c.env||[]).map(e=>e.valueFrom?`# ${e.name} from ${e.valueFrom.secretKeyRef?`secret ${e.valueFrom.secretKeyRef.name}, key ${e.valueFrom.secretKeyRef.key}`:e.valueFrom.configMapKeyRef?`configmap ${e.valueFrom.configMapKeyRef.name}, key ${e.valueFrom.configMapKeyRef.key}`:'field path'}`:`${e.name}=${e.value??''}`)]).join('\n');
    const pick=a.one('containers')?all.filter(c=>c.name===a.one('containers')):t.spec.containers,from=a.one('from');
    if(from){const [ty,n]=from.split('/'),fk=kindOf(ty),src=C.need(fk.kind,o.metadata.namespace,n),ref=fk.kind==='Secret'?'secretKeyRef':'configMapKeyRef',keys=a.F.keys?a.many('keys'):Object.keys(src.data||{}).sort();for(const c of pick)for(const key of keys)put(c,{name:(a.one('prefix')||'')+key.toUpperCase().replace(/[^A-Z0-9_]/g,'_'),valueFrom:{[ref]:{key,name:n}}})}
    for(const s of spec)for(const c of pick){if(/-$/.test(s)&&!s.includes('='))c.env=(c.env||[]).filter(e=>e.name!==s.slice(0,-1));else put(c,envList([s])[0])}
    return change(a,k,o,'env updated');
   }
   if(what==='selector'){o.spec.selector=Object.fromEntries((args.at(-1)||'').split(',').map(x=>x.split('=')));return change(a,k,o,'selector updated')}
   t.spec.serviceAccountName=t.spec.serviceAccount=args.at(-1);return change(a,k,o,'serviceaccount updated');
  });
 }
 const put=(c,e)=>{c.env=c.env||[];const i=c.env.findIndex(x=>x.name===e.name);if(i<0)c.env.push(e);else c.env[i]=e};
 function autoscale(a){
  const [[k,name]]=targets(a.pos.slice(1)),max=+a.one('max',0),cpu=a.one('cpu')||a.one('cpu-percent');if(a.one('max')===undefined)fail('error: required flag(s) "max" not set');if(!(max>0))fail('error: --max=MAXPODS is required and must be at least 1, max: '+max);
  const o=C.need(k.kind,nsOf(a,k),name),n=cpu&&/^\d+%?$/.test(cpu)?parseInt(cpu):null;
  const h={apiVersion:'autoscaling/v2',kind:'HorizontalPodAutoscaler',metadata:{name:a.one('name',name)},spec:{maxReplicas:max,...(cpu?{metrics:[{resource:{name:'cpu',target:n!==null?{averageUtilization:n,type:'Utilization'}:{averageValue:cpu,type:'AverageValue'}},type:'Resource'}]}:{}),...(a.one('min')?{minReplicas:+a.one('min')}:{}),scaleTargetRef:{apiVersion:k.apiVersion,kind:k.kind,name}},status:{currentMetrics:null,desiredReplicas:0}};
  if(!dry(a))h.metadata.namespace=o.metadata.namespace;
  const m=make(h,a),old=a.one('cpu-percent')&&!a.one('output')?['Flag --cpu-percent has been deprecated, Use --cpu with percentage or resource quantity format (e.g., \'70%\' for utilization or \'500m\' for milliCPU).']:[];
  return{txt:[...old,a.one('output')?m:m.replace(' created',' autoscaled')].join('\n')};
 }
 function rollout(a){
  const sub=a.pos[1];if(!['status','history','undo','restart','pause','resume'].includes(sub))fail(`error: unknown command "${a.pos.slice(1).join(' ')}"\nSee 'kubectl rollout -h' for help and examples`);
  const args=a.pos.slice(2);if(!args.length)fail('error: required resource not specified');
  return each(targets(args).map(x=>[x]),([[k,name]])=>{
   const o=C.need(k.kind,nsOf(a,k),name),id=outside(k,o);
   if(!['Deployment','DaemonSet','StatefulSet'].includes(k.kind))fail(`error: ${sub==='restart'?`${k.plural} "${name}" restarting is not supported`:`no ${sub==='history'?'history viewer':sub==='status'?'status viewer':'rollbacker'} has been implemented for ${/* */''}${k.group?k.kind+'.'+k.group:k.kind}`}`);
   if(sub==='restart'){(o.spec.template.metadata=o.spec.template.metadata||{}).annotations={...o.spec.template.metadata.annotations,'kubectl.kubernetes.io/restartedAt':new Date(C.now()).toISOString().replace(/\.\d+Z/,'Z')};C.update(o);return id+' restarted'}
   if(sub==='pause'||sub==='resume'){const on=sub==='pause';if(!!o.spec.paused===on)fail(`error: ${k.plural}.${k.group} "${name}" ${on?'is already paused':'is not paused'}`);if(on)o.spec.paused=true;else delete o.spec.paused;C.update(o);return`${id} ${sub}d`}
   const s=o.status||{};
   if(sub==='status'){
    if(k.kind==='DaemonSet')return s.updatedNumberScheduled<s.desiredNumberScheduled?`Waiting for daemon set "${name}" rollout to finish: ${s.updatedNumberScheduled} out of ${s.desiredNumberScheduled} new pods have been updated...`:(s.numberAvailable||0)<s.desiredNumberScheduled?`Waiting for daemon set "${name}" rollout to finish: ${s.numberAvailable||0} of ${s.desiredNumberScheduled} updated pods are available...`:`daemon set "${name}" successfully rolled out`;
    if(k.kind==='StatefulSet')return(s.readyReplicas||0)<o.spec.replicas?`Waiting for ${o.spec.replicas-(s.readyReplicas||0)} pods to be ready...`:`partitioned roll out complete: ${o.spec.replicas} new pods have been updated...`;
    if(s.conditions?.some(c=>c.reason==='ProgressDeadlineExceeded'))fail(`error: deployment "${name}" exceeded its progress deadline`);
    const w=`Waiting for deployment "${name}" rollout to finish: `,up=s.updatedReplicas||0,all=s.replicas||0,ok=s.availableReplicas||0;
    return up<o.spec.replicas?w+`${up} out of ${o.spec.replicas} new replicas have been updated...`:all>up?w+`${all-up} old replicas are pending termination...`:ok<up?w+`${ok} of ${up} updated replicas are available...`:`deployment "${name}" successfully rolled out`;
   }
   if(k.kind!=='Deployment')note('rollout '+sub+' '+k.plural);
   const sets=C.sets(o),rev=+(a.one('revision')||a.one('to-revision')||0);
   if(sub==='history'){
    if(rev){const r=sets.find(x=>C.revision(x)===rev);if(!r)fail(`error: unable to find the specified revision`);return`${id} with revision #${rev}\n`+align(template(r.spec.template)).join('\n')}
    return`${id} \nREVISION  CHANGE-CAUSE\n`+sets.map(r=>String(C.revision(r)).padEnd(10)+(r.metadata.annotations['kubernetes.io/change-cause']||'<none>')).join('\n')+'\n';
   }
   if(o.spec.paused)fail(`error: you cannot rollback a paused deployment; resume it first with 'kubectl rollout resume' and try again`);
   if(rev&&!sets.some(x=>C.revision(x)===rev))fail(`error: unable to find specified revision ${rev} in history`);
   const to=rev?sets.find(x=>C.revision(x)===rev):sets.at(-2);
   if(!to)fail(`error: no rollout history found for deployment "${name}"`);
   if(rev&&rev===C.revision(o))return`${id} skipped rollback (current template already matches revision ${rev})`;
   const t=clone(to.spec.template);delete t.metadata.labels['pod-template-hash'];o.spec.template=t;
   const own=n=>n===LAST||n.startsWith('deployment.kubernetes.io/'),pick=(m,f)=>Object.fromEntries(Object.entries(m||{}).filter(([n])=>f(n)));
   o.metadata.annotations={...pick(o.metadata.annotations,own),...pick(to.metadata.annotations,n=>!own(n))};C.update(o);return id+' rolled back';
  });
 }

 /* ---------- diagnóstico ---------- */
 function podOf(a,ref){
  const [t,n]=ref.includes('/')?ref.split('/'):['pod',ref],k=need(t),o=C.need(k.kind,nsOf(a,k),n);
  if(k.kind==='Pod')return o;
  const sel=k.kind==='Service'?{matchLabels:o.spec.selector}:o.spec.selector,p=C.list('Pod',o.metadata.namespace).filter(x=>matches(sel,x.metadata.labels));
  if(!p.length)fail(`error: timed out waiting for the condition`);
  return p.find(C.podReady)||p[0];
 }
 function logs(a){
  if(!a.pos[1]&&!a.one('selector'))fail("error: expected 'logs [-f] [-p] (POD | TYPE/NAME) [-c CONTAINER]'.\nPOD or TYPE/NAME is a required argument for the logs command\nSee 'kubectl logs -h' for help and examples");
  const pods=a.one('selector')?C.list('Pod',nsOf(a,byKind.Pod)).filter(p=>matches(selector(a.one('selector')),p.metadata.labels)):[podOf(a,a.pos[1])],out=[];
  for(const p of pods){
   const all=[...(p.spec.initContainers||[]),...p.spec.containers],want=a.one('container')||a.pos[2],c=want?all.find(x=>x.name===want):p.spec.containers[0];
   if(a.on('all-containers')){for(const x of all){const l=C.log[p.metadata.uid+'/'+x.name]||[],n=a.one('tail');out.push(...(n&&+n>=0?+n?l.slice(-n):[]:l).map(y=>a.on('prefix')?`[pod/${p.metadata.name}/${x.name}] ${y}`:y))}continue}
   if(!c)fail(`error: container ${want} is not valid for pod ${p.metadata.name}`);
   if(!want&&all.length>1)out.push(`Defaulted container "${c.name}" out of: ${[...p.spec.containers.map(x=>x.name),...(p.spec.initContainers||[]).map(x=>x.name+' (init)')].join(', ')}`);
   const st=[...(p.status.containerStatuses||[]),...(p.status.initContainerStatuses||[])].find(x=>x.name===c.name),w=st?.state.waiting?.reason;
   if(!p.spec.nodeName)return done(out.join('\n'),[]);
   if(a.on('previous')&&!st?.lastState?.terminated)return done('',[`Error from server (BadRequest): previous terminated container "${c.name}" in pod "${p.metadata.name}" not found`]);
   if(w&&!['CrashLoopBackOff'].includes(w))return done('',[`Error from server (BadRequest): container "${c.name}" in pod "${p.metadata.name}" is waiting to start: ${{ImagePullBackOff:"trying and failing to pull image",ErrImagePull:'image can\'t be pulled',CreateContainerConfigError:st.state.waiting.message||'CreateContainerConfigError'}[w]||w}`]);
   const l=C.log[p.metadata.uid+'/'+c.name]||[];out.push(...(a.one('tail')&&+a.one('tail')>=0?+a.one('tail')?l.slice(-a.one('tail')):[]:l).map(y=>a.on('prefix')?`[pod/${p.metadata.name}/${c.name}] ${y}`:y));
  }
  return{txt:out.join('\n')};
 }
 /** Quem responde num endereço: nome de Service, IP de Service ou IP de pod. */
 function resolve(host,ns){
  const m=/^([a-z0-9-]+)(?:\.([a-z0-9-]+))?(?:\.svc(?:\.cluster\.local)?)?$/.exec(host),ip=/^\d+\.\d+\.\d+\.\d+$/.test(host);
  if(ip){const s=C.list('Service').find(x=>x.spec.clusterIP===host);if(s)return{svc:s};const p=C.list('Pod').find(x=>x.status?.podIP===host);return p?{pod:p}:{ip:1};}
  // Nomes dependem do CoreDNS: sem pod pronto não há resposta, e sem a zona cluster.local o nome não existe.
  const zones=C.dns();if(!zones)return{down:1};
  const s=m&&zones.includes('cluster.local')&&C.get('Service',m[2]||ns,m[1]);return s?{svc:s}:null;
 }
 function fetch(p,url){
  const m=/^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/\S*)?$/.exec(url);if(!m)return{code:1,txt:'bad address'};
  const port=+(m[2]||80),to=resolve(m[1],p.metadata.namespace);
  if(!to||to.down)return{dns:1,host:m[1],port};
  if(to.ip)return{timeout:1,host:m[1],port};
  let pods,at=port;
  if(to.svc){const sp=(to.svc.spec.ports||[]).find(x=>x.port===port);if(!sp)return{timeout:1,host:m[1],port};const e=C.list('EndpointSlice',to.svc.metadata.namespace).filter(x=>x.metadata.labels['kubernetes.io/service-name']===to.svc.metadata.name),q=e.flatMap(x=>x.ports||[]).find(x=>(x.name||'')===(sp.name||''));at=q?.port;pods=e.flatMap(x=>x.endpoints.filter(y=>y.conditions.ready).map(y=>C.get('Pod',y.targetRef.namespace,y.targetRef.name))).filter(Boolean);if(!pods.length)return{refused:1,host:m[1],port}}
  else pods=[to.pod];
  const q=pods[0];
  if(!LAB.reach(C,p,q,at))return{timeout:1,host:m[1],port};
  const c=q.spec.containers.find(x=>{const i=LAB.image(x.image),b=C.images[i.repo]||{nginx:{port:80},httpd:{port:80},'nginxinc/nginx-unprivileged':{port:8080},redis:{port:6379},postgres:{port:5432}}[i.repo];return b?.port?b.port===at:(x.ports||[]).some(y=>y.containerPort===at)});
  if(!c||!C.podReady(q)&&q.status.phase!=='Running')return{refused:1,host:m[1],port};
  const i=LAB.image(c.image),own=C.images[i.repo];
  return{ok:1,host:m[1],port,body:own?.body||(/nginx/.test(i.repo)?['<!DOCTYPE html>','<html>','<head>','<title>Welcome to nginx!</title>','</head>','<body>','<h1>Welcome to nginx!</h1>','</body>','</html>']:i.repo==='httpd'?['<html><body><h1>It works!</h1></body></html>']:['OK'])};
 }
 function shellIn(p,c,argv){
  const st=p.status.containerStatuses?.find(x=>x.name===c.name);
  if(!st?.state.running)return done('',[`error: Internal error occurred: unable to upgrade connection: container not found ("${c.name}")`]);
  if(!argv.length||/^(sh|bash|ash|\/bin\/(sh|bash|ash))$/.test(argv[0])&&argv.length===1)return{txt:pt()?'# Shell interativo não é simulado. Passe o comando direto: kubectl exec '+p.metadata.name+' -- env':'# Interactive shells aren’t simulated. Pass the command: kubectl exec '+p.metadata.name+' -- env',err:1};
  const words=/^(\/bin\/)?(sh|bash|ash)$/.test(argv[0])&&argv[1]==='-c'?argv.slice(2).join(' ').trim().split(/\s+/):argv,[cmd,...rest]=words,bin=cmd.split('/').pop(),env=C.env(p,c),ns=p.metadata.namespace;
  if(bin==='env'||bin==='printenv'){if(rest.length)return env[rest[0]]===undefined?{txt:'command terminated with exit code 1',err:1}:{txt:env[rest[0]]};return{txt:['PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin','HOSTNAME='+p.metadata.name,...Object.entries(env).map(([k,v])=>k+'='+v),'KUBERNETES_SERVICE_HOST=10.96.0.1','KUBERNETES_SERVICE_PORT=443','HOME=/root'].join('\n')}}
  if(bin==='hostname')return{txt:p.metadata.name};
  if(bin==='echo')return{txt:rest.join(' ').replace(/\$\{?(\w+)\}?/g,(m,k)=>env[k]??'')};
  if(bin==='id'||bin==='whoami'){const u=c.securityContext?.runAsUser??p.spec.securityContext?.runAsUser??0;return{txt:bin==='id'?`uid=${u}${u?'':'(root)'} gid=${c.securityContext?.runAsGroup??p.spec.securityContext?.runAsGroup??0}${u?'':'(root)'}`:u?`whoami: cannot find name for user ID ${u}`:'root'}}
  if(bin==='cat'||bin==='ls'){
   const path=rest.filter(x=>!x.startsWith('-'))[0]||'/',m=(c.volumeMounts||[]).find(x=>path===x.mountPath||path.startsWith(x.mountPath.replace(/\/$/,'')+'/')),v=m&&(p.spec.volumes||[]).find(x=>x.name===m.name),src=v?.configMap?C.get('ConfigMap',ns,v.configMap.name):v?.secret?C.get('Secret',ns,v.secret.secretName):null;
   if(v?.persistentVolumeClaim&&C.volumeFiles){
    const claim=C.get('PersistentVolumeClaim',ns,v.persistentVolumeClaim.claimName);
    const pv=claim&&C.get('PersistentVolume','',claim.spec.volumeName);
    const files=pv&&pv.spec.claimRef?.uid===claim.metadata.uid&&C.volumeFiles.get(pv.metadata.uid+'@'+claim.metadata.uid);
    if(files){
     const leaf=m.subPath||path.slice(m.mountPath.length+1);
     if(bin==='ls'&&!leaf)return{txt:Object.keys(files).join('\n')};
     if(Object.hasOwn(files,leaf))return{txt:bin==='cat'?files[leaf]:path};
    }
   }
   if(src){const items=(v.configMap||v.secret).items,names=items?items.map(i=>[i.path,i.key]):Object.keys(src.data||{}).map(k=>[k,k]),leaf=m.subPath?m.subPath:path.slice(m.mountPath.replace(/\/$/,'').length+1);
    if(bin==='ls')return{txt:names.map(x=>x[0]).sort().join('\n')};
    const hit=names.find(x=>x[0]===leaf);if(hit){const x=src.data[hit[1]];return{txt:v.secret?LAB.unb64(x):x.replace(/\n$/,'')}}}
   return{txt:`${bin}: ${bin==='cat'?"can't open '"+path+"'":path}: No such file or directory\ncommand terminated with exit code 1`,err:1};
  }
  if(bin==='touch'||bin==='mkdir'||bin==='tee'){const path=rest.at(-1)||'/',ro={...p.spec.securityContext,...c.securityContext}.readOnlyRootFilesystem,m=(c.volumeMounts||[]).find(x=>path.startsWith(x.mountPath));return ro&&(!m||m.readOnly)?{txt:`${bin}: ${path}: Read-only file system\ncommand terminated with exit code 1`,err:1}:{txt:''}}
  if(bin==='nslookup'){const h=rest[0],r=resolve(h,ns);if(r?.down)return{txt:';; connection timed out; no servers could be reached\n\ncommand terminated with exit code 1',err:1};return r?.svc?{txt:`Server:\t\t10.96.0.10\nAddress:\t10.96.0.10:53\n\nName:\t${r.svc.metadata.name}.${r.svc.metadata.namespace}.svc.cluster.local\nAddress: ${r.svc.spec.clusterIP}`}:{txt:`Server:\t\t10.96.0.10\nAddress:\t10.96.0.10:53\n\n** server can't find ${h}: NXDOMAIN\ncommand terminated with exit code 1`,err:1}}
  if(['curl','wget','nc'].includes(bin)){
   const host=bin==='nc'?rest.filter(x=>!x.startsWith('-')).slice(-2).join(':'):rest.filter((x,i)=>!x.startsWith('-')&&!/^(-m|--max-time|-T|--timeout|--connect-timeout|-o|-O|-w)$/.test(rest[i-1]||'')).at(-1);
   if(!host)return{txt:bin+': '+(pt()?'informe o endereço':'missing address'),err:1};
   const r=fetch(p,host),x=n=>`\ncommand terminated with exit code ${n}`;
   if(r.ok)return{txt:bin==='nc'?`${r.host} (${resolve(r.host,ns)?.svc?.spec.clusterIP||r.host}:${r.port}) open`:r.body.join('\n')};
   if(r.dns)return{txt:(bin==='curl'?`curl: (6) Could not resolve host: ${r.host}`:`${bin}: bad address '${r.host}${bin==='wget'&&r.port!==80?':'+r.port:''}'`)+x(bin==='curl'?6:1),err:1};
   if(r.timeout)return{txt:(bin==='curl'?`curl: (28) Connection timed out`:`${bin}: ${bin==='nc'?`${r.host} (${r.host}:${r.port}): Connection timed out`:'download timed out'}`)+x(bin==='curl'?28:1),err:1};
   return{txt:(bin==='curl'?`curl: (7) Failed to connect to ${r.host} port ${r.port}: Connection refused`:`${bin}: can't connect to remote host (${resolve(r.host,ns)?.svc?.spec.clusterIP||r.host}): Connection refused`)+x(bin==='curl'?7:1),err:1};
  }
  return{txt:(pt()?'# Comando não simulado dentro do container: ':'# Command not simulated inside the container: ')+cmd,err:1};
 }
 function exec(a){
  const ref=a.pos[1]||fail("error: pod, type/name or --filename must be specified"),argv=a.tail||a.pos.slice(2);if(!argv.length)fail('error: you must specify at least one command for the container');
  const p=podOf(a,ref),w=a.one('container'),c=w?p.spec.containers.find(x=>x.name===w):p.spec.containers[0];if(!c)fail(`error: container ${w} is not valid for pod ${p.metadata.name}`);
  const r=shellIn(p,c,argv);return!w&&p.spec.containers.length>1?{...r,txt:`Defaulted container "${c.name}" out of: ${p.spec.containers.map(x=>x.name).join(', ')}\n`+r.txt}:r;
 }
 function top(a){
  const k=a.pos[1]&&kindOf(a.pos[1])?.kind,by=a.one('sort-by');if(!['Pod','Node'].includes(k))fail(`error: unknown command "${a.pos[1]||''}"\nSee 'kubectl top -h' for help and examples`);
  if(by&&!['cpu','memory'].includes(by))fail('error: --sort-by accepts only cpu or memory');
  const all=a.on('all-namespaces'),sel=a.one('selector')&&selector(a.one('selector'));
  const pods=C.list('Pod',k==='Node'||all?null:nsOf(a,byKind.Pod)).filter(p=>p.status.phase==='Running'),use=p=>C.use(p);
  if(k==='Pod'){
   const rows=pods.filter(p=>(!a.pos[2]||p.metadata.name===a.pos[2])&&(!sel||matches(sel,p.metadata.labels))).map(p=>[p,use(p)]);if(a.pos[2]&&!rows.length)return done('',[`Error from server (NotFound): pods "${a.pos[2]}" not found`]);if(!rows.length)return{txt:`No resources found in ${nsOf(a)} namespace.`};
   if(by)rows.sort((x,y)=>y[1][by]-x[1][by]);
   return{txt:table([...(all?['NAMESPACE']:[]),'NAME','CPU(cores)','MEMORY(bytes)'],rows.map(([p,u])=>[...(all?[p.metadata.namespace]:[]),p.metadata.name,u.cpu+'m',u.memory+'Mi']),a.on('no-headers'))};
  }
  const rows=C.list('Node').map(n=>{const mine=pods.filter(p=>p.spec.nodeName===n.metadata.name).map(use),cpu=(C.usage['node/'+n.metadata.name]?.cpu||60)+mine.reduce((t,u)=>t+u.cpu,0),mem=(C.usage['node/'+n.metadata.name]?.memory||700)+mine.reduce((t,u)=>t+u.memory,0);return{n,cpu,memory:mem}});if(by)rows.sort((x,y)=>y[by]-x[by]);
  return{txt:table(['NAME','CPU(cores)','CPU(%)','MEMORY(bytes)','MEMORY(%)'],rows.map(({n,cpu,memory})=>[n.metadata.name,cpu+'m',Math.floor(cpu/10/qty(n.status.allocatable.cpu))+'%',memory+'Mi',Math.floor(100*memory*2**20/qty(n.status.allocatable.memory))+'%']),a.on('no-headers'))};
 }
 function auth(a){
  if(a.pos[1]!=='can-i')note('auth '+(a.pos[1]||''));
  const who=a.one('as')?{user:a.one('as'),groups:a.many('as-group')}:{user:'kubernetes-admin',groups:['system:masters']},ns=a.on('all-namespaces')?'':a.one('namespace',ctx.namespace);
  if(a.on('list')){
   const rows=LAB.rules(C,who,ns).map(r=>[r.resource?r.group?r.resource.replace(/^[^/]+/,x=>x+'.'+r.group):r.resource:'',`[${r.url||''}]`,`[${r.name||''}]`,`[${r.verbs.join(' ')}]`]);
   return{txt:table(['Resources','Non-Resource URLs','Resource Names','Verbs'],rows,a.on('no-headers'))};
  }
  const verb=a.pos[2],what=a.pos[3];if(!verb||!what)fail('error: you must specify two arguments: verb resource or verb resource/resourceName.\nSee \'kubectl auth can-i -h\' for help and examples.');
  const [r,name=a.pos[4]||'']=what.split('/'),k=kindOf(r)||other(r)||(verb==='*'&&what==='*'?{plural:'*',group:'*',namespaced:true}:null);
  const out=[];if(!k)out.push(`Warning: the server doesn't have a resource type '${r}'`,'');else if(!k.namespaced&&ns&&k.plural!=='*')out.push(`Warning: resource '${k.plural}' is not namespace scoped${k.group?` in group '${k.group}'`:''}`,'');
  const ok=k?C.can(who,verb,k,k.namespaced?ns:'',{name,sub:a.one('subresource')||''}):who.groups.includes('system:masters');out.push(ok?'yes':'no');return{txt:out.join('\n'),err:ok?0:1};
 }
 function config(a){
  const s=a.pos[1];
  if(s==='current-context')return{txt:ctx.name};
  if(s==='get-contexts')return{txt:table(['CURRENT','NAME','CLUSTER','AUTHINFO','NAMESPACE'],[['*',ctx.name,'kubernetes','kubernetes-admin',ctx.namespace==='default'?'':ctx.namespace]]).replace(/ +$/gm,'')};
  if(s==='set-context'){if(!a.on('current')&&a.pos[2]!==ctx.name)note('config set-context '+(a.pos[2]||''));if(a.one('namespace'))ctx.namespace=a.one('namespace');return{txt:`Context "${ctx.name}" modified.`}}
  if(s==='use-context'){if(a.pos[2]!==ctx.name)fail(`error: no context exists with the name: "${a.pos[2]}"`);return{txt:`Switched to context "${ctx.name}".`}}
  if(s==='view')return{txt:dump({apiVersion:'v1',clusters:[{cluster:{'certificate-authority-data':'DATA+OMITTED',server:'https://192.168.1.10:6443'},name:'kubernetes'}],contexts:[{context:{cluster:'kubernetes',...(ctx.namespace!=='default'?{namespace:ctx.namespace}:{}),user:'kubernetes-admin'},name:ctx.name}],'current-context':ctx.name,kind:'Config',users:[{name:'kubernetes-admin',user:{'client-certificate-data':'DATA+OMITTED','client-key-data':'DATA+OMITTED'}}]})};
  note('config '+(s||''));
 }
 /** Quebra em 76 colunas como o kubectl explain: junta linhas do mesmo parágrafo; linha com recuo ou vazia começa outra. */
 function wrap(d){
  const src=d.split('\n'),joined=[];
  src.forEach((l,i)=>{const flat=x=>x!==undefined&&/^\S/.test(x);if(i&&flat(l)&&flat(src[i-1]))joined[joined.length-1]+=' '+l;else joined.push(l)});
  return joined.flatMap(l=>{const out=[];let rest=l.trimEnd();while(rest.length>76){let cut=rest.lastIndexOf(' ',76);if(cut<=0||!rest.slice(0,cut).trim())cut=rest.indexOf(' ',76);if(cut<0)break;out.push(rest.slice(0,cut).trimEnd());rest=rest.slice(cut+1).trimStart()}out.push(rest);return out});
 }
 function explain(a){
  const [w,...path]=(a.pos[1]||fail('error: You must specify the type of resource to explain. Use "kubectl api-resources" for a complete list of supported resources.')).split('.'),k=need(w),DOC=LAB.docs||note('explain'),S={...DOC['+'],...LAB.schema};
  if(!S[k.kind]||k.crd)note('explain '+w);
  let t=k.kind,type='',owner='';
  for(const p of path){const v=S[t]?.[p];if(!v)fail([...(k.group?['GROUP:      '+k.group]:[]),'KIND:       '+k.kind,'VERSION:    '+version(k),'',`error: field "${path.at(-1)}" does not exist`].join('\n'));type=v;owner=t;t=v==='o'?DOC['*'][owner]?.[p]||v:v.replace(/^[[{]+/,'')}
  const name={s:'string',i:'integer',b:'boolean',n:'number',q:'Quantity',x:'IntOrString',o:'Object'},base=v=>v.replace(/^[[{]+/,''),say=(v,ty,f)=>v[0]==='['?'[]'+say(v.slice(1)):v[0]==='{'?`map[string]${say(v.slice(1))}`:(x=>x&&!/Time$/.test(x)&&x)(DOC['*'][ty]?.[f])||name[v]||v;
  const at=path.at(-1),entry=(ty,f)=>{const d=DOC[ty]?.[f];return Array.isArray(d)?d:[d||'']},pad='    ',text=d=>wrap(d).map(l=>pad+l);
  const out=[...(k.group?['GROUP:      '+k.group]:[]),'KIND:       '+k.kind,'VERSION:    '+version(k),''];
  let about=[DOC[k.kind]?.['']].filter(Boolean);
  if(path.length){
   const [d,values]=entry(owner,at),own=DOC['*'][owner]?.[at]||{q:'Quantity',x:'IntOrString'}[base(type)]||base(type);
   out.push(`FIELD: ${at} <${say(type,owner,at)}>`,...(values?['ENUM:',...values.map(v=>pad+v)]:['']),'');about=[d,DOC[own]?.['']].filter(Boolean);
  }
  out.push('DESCRIPTION:',...(about.length?about:['<empty>']).flatMap(text),pad);
  if(S[t]){
   const deep=a.on('recursive'),must=ty=>(S[ty]['*']||'').split(','),tree=(ty,space,seen)=>Object.keys(S[ty]).filter(f=>f!=='*').sort().flatMap(f=>{
    const v=S[ty][f],n=v==='o'?DOC['*'][ty]?.[f]||v:base(v),[d,list]=entry(ty,f),values=list?.map(x=>x||'""');
    return[`${space}${f}\t<${say(v,ty,f)}>${must(ty).includes(f)?' -required-':''}`,...(values?[`${space}enum: ${values.length>4?values.slice(0,4).join(', ')+', ....':values.join(', ')}`]:[]),...(deep?S[n]&&!seen.includes(n)?tree(n,space+'  ',[...seen,n]):[]:[...text(d||'<no description>'),''])]});
   out.push('FIELDS:',...tree(t,'  ',[t]),'');
  }
  return{txt:out.join('\n')};
 }
 function wait(a){
  const f=a.one('for')||fail('error: --for must be provided').toString(),list=picked(a,a.pos.slice(1));if(!list.length)fail('error: no matching resources found');
  return each(list.map(x=>[x]),([[k,o]])=>{
   const m=/^condition=([^=]+)(?:=(.+))?$/i.exec(f),j=/^jsonpath=(\{.+?\})=(.+)$/.exec(f);
   const ok=m?(o.status?.conditions||[]).some(c=>c.type.toLowerCase()===m[1].toLowerCase()&&c.status.toLowerCase()===(m[2]||'true').toLowerCase()):j?window.K8SJsonPath.run(j[1],o)===j[2]:f==='delete'?false:fail(`error: unrecognized condition: "${f}"`);
   if(!ok)fail(`error: timed out waiting for the condition on ${k.plural}/${o.metadata.name}`);
   return`${outside(k,o)} condition met`;
  });
 }
 const resources=a=>({txt:table(['NAME','SHORTNAMES','APIVERSION','NAMESPACED','KIND'],[...[...KINDS,...LAB.CRDS.filter(here)].map(k=>({...k,short:k.names.filter(n=>n!==k.kind.toLowerCase()&&n!==k.plural&&n.length<=6).join(',')})),...OTHERS].sort((x,y)=>x.group===y.group?(x.plural<y.plural?-1:1):x.group<y.group?-1:1).map(k=>[k.plural,k.short,k.apiVersion,k.namespaced,k.kind]),a.on('no-headers'))});

 const VERBS={get,describe,create,run,expose,apply,replace,edit,patch,scale,set,autoscale,rollout,delete:remove,logs,exec,top,auth,config,explain,wait,label:a=>marks(a,'labels'),annotate:a=>marks(a,'annotations'),taint,cordon:a=>cordon(a,true),uncordon:a=>cordon(a,false),drain,
  'api-resources':resources,kustomize:(a,io)=>{if(a.pos.length>2)fail('error: specify one path to kustomization.yaml');if(a.F.output)note('kustomize -o');return{txt:kustomized(a.pos[1]||'.',io).map(dump).join('\n---\n')}},'cluster-info':()=>({txt:'Kubernetes control plane is running at https://192.168.1.10:6443\nCoreDNS is running at https://192.168.1.10:6443/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy\n\nTo further debug and diagnose cluster problems, use \'kubectl cluster-info dump\'.'}),
  version:(a,io)=>({txt:'Client Version: v1.37.4\nKustomize Version: v5.8.1'+(a.on('client')?'':'\nServer Version: '+(io.server?.()||'v1.37.4'))}),
  events:a=>{const all=a.on('all-namespaces'),l=C.list('Event',all?null:nsOf(a,byKind.Event)).filter(e=>!a.one('for')||(e.involvedObject.kind.toLowerCase()+'/'+e.involvedObject.name)===a.one('for').replace(/^po(ds)?\//,'pod/').replace(/^deploy\//,'deployment/'));return{txt:l.length?table([...(all?['NAMESPACE']:[]),'LAST SEEN','TYPE','REASON','OBJECT','MESSAGE'],l.map(e=>[...(all?[e.metadata.namespace]:[]),...T.Event[1](e).map((v,i)=>i===3?e.involvedObject.kind+'/'+e.involvedObject.name:v)])):`No events found in ${nsOf(a)} namespace.`}}};
 /* --help, -h, kubectl help X e kubectl sozinho: a tela do kubectl v1.37 (data/lab/help.js). */
 const SAME={create:ALIAS,top:{pod:'pod',pods:'pod',po:'pod',node:'node',nodes:'node',no:'node'},set:{sa:'serviceaccount'},'':{}};
 const helpKey=pos=>{let key='';for(const w of pos){const n=Object.hasOwn(SAME[key]||{},w)?SAME[key][w]:w,next=(key+' '+n).trim();if(!Object.hasOwn(LAB.help?.commands||{},next))break;key=next}return key};
 function help(words){
  const cut=words.indexOf('--'),list=cut<0?words:words.slice(0,cut),first=list[0]==='help',H=LAB.help;
  if(!H||list.length&&!first&&list[0]!=='options'&&!list.some(w=>w==='--help'||w==='-h'))return null;
  const pos=(first?list.slice(1):list).filter(w=>!w.startsWith('-')),key=helpKey(pos);
  if(pos.length&&!key)return first?{txt:`Unknown help topic "${pos.join(' ')}"`,err:1}:null;
  return{txt:H.commands[key].map(i=>H.parts[i]).join('\n\n'),wrap:true};
 }
 /** words: argumentos sem o kubectl. io: {read(nome), input}. */
 function run_(words,io={}){
  const early=[];   // avisos que o Kustomize escreve antes de um erro
  try{
   LAB.pt=pt();const asked=help(words);if(asked)return asked;
   if(words[0]==='top')words=words.map(w=>w==='--containers'?'--containers=true':w);
   const a=parse(words),verb=a.pos[0];
   const from={read:n=>fail(`error: the path "${n}" does not exist`),said:early,...io};
   if(a.F.kustomize&&a.F.filename)fail('error: only one of -f or -k can be specified');
   if(given(a)&&!['apply','create','replace','delete'].includes(verb)){
    // Os outros comandos leem do arquivo só o tipo, o nome e o namespace.
    if(['edit','logs','exec','top'].includes(verb))note(verb+' -f');
    const at=verb==='rollout'||verb==='set'?2:1;if(a.pos[at]&&!['set','label','annotate'].includes(verb))fail('error: when paths, URLs, or stdin is provided as input, you may not specify resource arguments as well');
    const list=load(a,from).map(([o])=>o);a.pos.splice(at,0,...list.map(o=>byKind[o.kind].full+'/'+o.metadata?.name));
    const ns=list.find(o=>o.metadata?.namespace)?.metadata.namespace;if(ns&&!a.F.namespace)a.F.namespace=[ns];
   }
   if(!verb)return{txt:pt()?'kubectl controla o cluster. Ex.: kubectl get pods -A':'kubectl controls the cluster. Example: kubectl get pods -A'};
   if(!VERBS[verb])return{txt:['attach','cp','port-forward','proxy','debug','diff','plugin','certificate','completion','alpha','options','kuberc','api-versions'].includes(verb)?(pt()?'Este laboratório não simula: kubectl ':'Not simulated in this lab: kubectl ')+verb:`error: unknown command "${verb}" for "kubectl"`,err:1};
   C.warnings.length=0;
   const r=VERBS[verb](a,from),said=[...from.said,...[...new Set(C.warnings)].map(w=>'Warning: '+w)];
   return said.length?{...r,txt:said.concat(r.txt||[]).join('\n')}:r;
  }catch(e){
   // O erro de opção aponta para a ajuda do subcomando: kubectl create role --help.
   if(e instanceof Usage)return{txt:early.map(l=>l+'\n').join('')+e.message.replace(/^See 'kubectl \S* ?--help' for usage/m,`See 'kubectl ${helpKey(words.filter(w=>!w.startsWith('-')))||words[0]} --help' for usage`),err:1};
   if(e instanceof ApiError)return{txt:errText(e),err:1};
   throw e;
  }
 }
 return{run:run_,merge,ctx,verbs:Object.keys(VERBS),generators:Object.keys(GEN),fetch,helpKey,setLang:l=>{lang=l}};
};
})();
