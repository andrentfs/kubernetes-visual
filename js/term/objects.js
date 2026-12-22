/* Kubernetes Visual — js/term/objects.js (ADR-042)
   Transforma o estado simulado da cena nos objetos que o API server devolveria, para -o json, jsonpath,
   custom-columns e --sort-by. Os valores são os mesmos que get e describe já mostram; campos que a simulação
   não conhece ficam de fora. Devolve null para tipos que ainda não têm objeto. */
window.K8SObjects=(()=>{
'use strict';
const T0=Date.now();   // uma referência só, para o mesmo objeto não mudar de horário a cada consulta
const RBAC='rbac.authorization.k8s.io';
const MODE={RWO:'ReadWriteOnce',RWX:'ReadWriteMany',ROX:'ReadOnlyMany',RWOP:'ReadWriteOncePod'};
const clean=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined));
const pairs=text=>Object.fromEntries((text||'').split(',').filter(Boolean).map(t=>t.trim().split('=')));

return h=>{
 const at=age=>new Date(T0-h.ageS(age)*1000).toISOString().replace(/\.\d+Z$/,'Z');
 const obj=(apiVersion,kind,x,meta,rest)=>({apiVersion,kind,metadata:clean({name:x.name,namespace:meta.ns===null?undefined:x.ns||'default',labels:meta.labels&&Object.keys(meta.labels).length?meta.labels:undefined,annotations:meta.annotations,ownerReferences:meta.owners,creationTimestamp:at(meta.age||x.age)}),...clean(rest)});
 function pod(p,s){
  const names=p.containers||[p.labels['k8s-app']||p.labels.component];
  const ready=Number(h.readyS(p).split('/')[0]),known=names[0]!==undefined;
  const o=p.owner,waiting=['ImagePullBackOff','CrashLoopBackOff','ContainerCreating'].includes(p.status)?p.status:null;
  const image=(name,i)=>i?h.IMG[name]||'busybox:1.36':p.image||h.sysImage(name);
  const state=i=>i?{running:{startedAt:at(p.age)}}:waiting?{waiting:{reason:waiting}}:p.status==='Completed'?{terminated:{exitCode:0,reason:'Completed'}}:
   p.status==='Error'?{terminated:{exitCode:1,reason:'Error'}}:p.status==='OOMKilled'?{terminated:{exitCode:137,reason:'OOMKilled'}}:{running:{startedAt:at(p.restarts?'12s':p.age)}};
  const last=p.restarts&&['CrashLoopBackOff','Running'].includes(p.status)?{terminated:{exitCode:p.reason==='OOMKilled'||p.status==='Running'?137:1,reason:p.reason==='OOMKilled'?'OOMKilled':'Error'}}:undefined;
  const scheduled=p.node&&p.node!=='<none>',node=scheduled&&s.nodes.find(n=>n.name===p.node);
  const isReady=ready===names.length;
  return obj('v1','Pod',p,{labels:p.labels,owners:o?[o.kind==='Deployment'?{apiVersion:'apps/v1',kind:'ReplicaSet',name:h.rsName(o,s.lesson)}:{apiVersion:o.kind==='Job'?'batch/v1':'apps/v1',kind:o.kind,name:o.name}]:undefined},{
   spec:clean({containers:known?names.map((name,i)=>clean({name,image:image(name,i),resources:p.sys?undefined:{limits:{cpu:'500m',memory:p.reason==='OOMKilled'?'256Mi':'512Mi'},requests:{cpu:String(p.cpu||'250m'),memory:'128Mi'}}})):[],
    nodeName:scheduled?p.node:undefined,serviceAccountName:p.sys?undefined:'default',
    volumes:p.claim?[{name:'data',persistentVolumeClaim:{claimName:p.claim}}]:undefined}),
   status:clean({phase:p.phase||(p.status==='Completed'?'Succeeded':p.status==='Pending'?'Pending':'Running'),
    conditions:scheduled?[{type:'PodScheduled',status:'True'},{type:'Ready',status:isReady?'True':'False'}]:[{type:'PodScheduled',status:'False',reason:'Unschedulable'}],
    hostIP:node?.ip,podIP:p.ip&&p.ip!=='<none>'?p.ip:undefined,startTime:scheduled?at(p.age):undefined,
    containerStatuses:scheduled&&known?names.map((name,i)=>clean({name,image:image(name,i),ready:i<ready,restartCount:i?0:p.restarts||0,state:state(i),lastState:i?undefined:last})):undefined})});
 }
 const plain=labels=>Object.fromEntries(Object.entries(labels||{}).filter(([k])=>k!=='pod-template-hash'));
 const template=x=>({metadata:{labels:plain(x.labels)},spec:{containers:[{name:x.name.replace(/-v[\d.]+$/,''),image:x.image}]}});
 function deployment(x,s){
  const n=h.depStatus(s,x),how=s.so.strategy,moving=n.updated<x.replicas||n.total>n.updated;
  return obj('apps/v1','Deployment',x,{labels:plain(x.labels),age:x.age||'2d',annotations:x.revs?{'deployment.kubernetes.io/revision':String(Math.max(...Object.values(x.revs).map(r=>r[0])))}:undefined},{
   spec:{replicas:x.replicas,selector:{matchLabels:plain(x.labels)},strategy:how?.type?{type:how.type}:{type:'RollingUpdate',rollingUpdate:{maxSurge:how?.surge??'25%',maxUnavailable:how?.unavailable??'25%'}},template:template(x)},
   status:clean({replicas:n.total,updatedReplicas:n.updated||undefined,readyReplicas:n.ready||undefined,availableReplicas:n.ready||undefined,unavailableReplicas:n.unavailable||undefined,
    conditions:[{type:'Available',status:n.enough?'True':'False',reason:n.enough?'MinimumReplicasAvailable':'MinimumReplicasUnavailable'},{type:'Progressing',status:s.so.deadline?'False':'True',reason:s.so.deadline?'ProgressDeadlineExceeded':moving?'ReplicaSetUpdated':'NewReplicaSetAvailable'}]})});
 }
 function service(x,s){
  const ports=String(x.port).split(',').map(p=>{const m=/^(\d+)(?::(\d+))?\/(\w+)$/.exec(p);return m?clean({port:Number(m[1]),nodePort:m[2]?Number(m[2]):undefined,protocol:m[3],targetPort:x.target||(x.selector?Number(m[1]):6443)}):null}).filter(Boolean);
  return obj('v1','Service',x,{labels:x.selector?{app:x.name}:{component:'apiserver',provider:'kubernetes'}},{
   spec:clean({type:x.type,clusterIP:x.ip,clusterIPs:[x.ip],ports,selector:x.selector||undefined}),
   status:{loadBalancer:x.ext?{ingress:[{ip:x.ext}]}:{}}});
 }
 function slice(x,s){
  const eps=x.selector?h.epsOf(s,x):null;
  return obj('discovery.k8s.io/v1','EndpointSlice',{name:x.name+(x.selector?'-'+h.hs(x.name+s.lesson,5):''),ns:x.ns,age:x.age},{labels:{'kubernetes.io/service-name':x.name}},{
   addressType:'IPv4',ports:[{port:x.target||6443,protocol:'TCP'}],
   endpoints:eps?eps.map(p=>({addresses:[p.ip],conditions:{ready:true},nodeName:p.node,targetRef:{kind:'Pod',name:p.name}})):[{addresses:['192.168.1.10'],conditions:{ready:true}}]});
 }
 function node(n,s){
  const cp=n.name==='controlplane',x=s.so.nodeX?.[n.name]||{},st=v=>n.ready?v:'Unknown',why=v=>n.ready?v:'NodeStatusUnknown';
  const taints=s.so.taintOOS&&n.name==='node-3'?[{key:'node.kubernetes.io/out-of-service',value:'nodeshutdown',effect:'NoExecute'}]:cp?[{key:'node-role.kubernetes.io/control-plane',effect:'NoSchedule'}]:[];
  if(x.taint){const [,key,value,effect]=/^([^=:]+)(?:=([^:]*))?:(\w+)$/.exec(x.taint);taints.push(clean({key,value,effect}))}
  if(x.cordoned)taints.push({key:'node.kubernetes.io/unschedulable',effect:'NoSchedule'});
  if(!n.ready)taints.push({key:'node.kubernetes.io/unreachable',effect:'NoExecute'},{key:'node.kubernetes.io/unreachable',effect:'NoSchedule'});
  return obj('v1','Node',n,{ns:null,age:cp?'30d':'29d',labels:{'kubernetes.io/arch':'amd64','kubernetes.io/hostname':n.name,'kubernetes.io/os':'linux',...x.labels,...(cp?{'node-role.kubernetes.io/control-plane':''}:{})}},{
   spec:clean({podCIDR:`10.244.${cp?3:Number(n.name.slice(-1))-1}.0/24`,taints:taints.length?taints:undefined,unschedulable:x.cordoned}),
   status:{addresses:[{type:'InternalIP',address:n.ip},{type:'Hostname',address:n.name}],
    capacity:{cpu:'2',memory:'4015300Ki',pods:'110'},allocatable:{cpu:'2',memory:'3912900Ki',pods:'110'},
    conditions:[{type:'MemoryPressure',status:st('False'),reason:why('KubeletHasSufficientMemory')},{type:'DiskPressure',status:st('False'),reason:why('KubeletHasNoDiskPressure')},{type:'PIDPressure',status:st('False'),reason:why('KubeletHasSufficientPID')},{type:'Ready',status:st('True'),reason:why('KubeletReady')}],
    nodeInfo:{architecture:'amd64',operatingSystem:'linux',osImage:'Ubuntu 24.04.1 LTS',kernelVersion:'6.8.0-48-generic',containerRuntimeVersion:'containerd://1.7.22',kubeletVersion:h.REFV}}});
 }
 const ingress=x=>obj('networking.k8s.io/v1','Ingress',x,{age:'3d'},{
  spec:clean({ingressClassName:'nginx',tls:x.tls?[{hosts:[x.host]}]:undefined,rules:[{host:x.host,http:{paths:x.rules.map(r=>({path:r.path,pathType:'Prefix',backend:{service:{name:r.svc,port:{number:80}}}}))}}]}),
  status:{loadBalancer:{ingress:[{ip:'203.0.113.10'}]}}});
 const pvc=x=>obj('v1','PersistentVolumeClaim',x,{age:x.status==='Pending'?'5s':'8d'},{
  spec:clean({accessModes:x.mode?[MODE[x.mode]||x.mode]:undefined,resources:x.cap?{requests:{storage:x.cap}}:undefined,storageClassName:x.sc,volumeName:x.vol||undefined}),
  status:clean({phase:x.status,capacity:x.cap?{storage:x.cap}:undefined})});
 const pv=x=>obj('v1','PersistentVolume',x,{ns:null,age:x.status==='Available'?'40s':'8d'},{
  spec:clean({capacity:{storage:x.cap},accessModes:[MODE[x.mode]||x.mode],persistentVolumeReclaimPolicy:x.reclaim,storageClassName:x.sc,claimRef:x.claim?{namespace:x.claim.split('/')[0],name:x.claim.split('/')[1]}:undefined}),status:{phase:x.status}});
 const sc=x=>obj('storage.k8s.io/v1','StorageClass',x,{ns:null,age:'30d',annotations:{'storageclass.kubernetes.io/is-default-class':'true'}},{provisioner:x.prov,reclaimPolicy:x.reclaim,volumeBindingMode:x.bind,allowVolumeExpansion:!!x.exp});
 const cm=x=>obj('v1','ConfigMap',x,{age:x.name==='kube-root-ca.crt'?'30d':x.age||'3m'},{data:x.data});
 const secret=x=>obj('v1','Secret',x,{age:x.age||'2m'},{type:x.type,data:x.data});
 const np=x=>obj('networking.k8s.io/v1','NetworkPolicy',x,{age:'2m'},{spec:{podSelector:x.sel?{matchLabels:pairs(x.sel)}:{},policyTypes:String(x.types||'').split(/,\s*/).filter(Boolean)}});
 const ns=([name,phase,age,labels])=>obj('v1','Namespace',{name},{ns:null,age,labels:pairs(labels)},{status:{phase}});

 /** RBAC: o que todo cluster traz (recorte) mais o que a lição de RBAC cria em cada passo. */
 function rbac(s,R){
  const step=s.lesson==='rbac'?s.step+1:0,user=name=>({apiGroup:RBAC,kind:'User',name});
  if(R==='roles')return step>=5?[obj(RBAC+'/v1','Role',{name:'leitor-pods',ns:'loja'},{age:'1m'},{rules:[{apiGroups:[''],resources:['pods'],verbs:['get','list','watch']}]})]:[];
  if(R==='rolebindings')return step>=6?[obj(RBAC+'/v1','RoleBinding',{name:'ana-leitora',ns:'loja'},{age:'1m'},{roleRef:{apiGroup:RBAC,kind:'Role',name:'leitor-pods'},subjects:[user('ana')]})]:[];
  if(R==='clusterroles')return[obj(RBAC+'/v1','ClusterRole',{name:'cluster-admin'},{ns:null,age:'30d'},{rules:[{apiGroups:['*'],resources:['*'],verbs:['*']},{nonResourceURLs:['*'],verbs:['*']}]})];
  const bind=(name,role,subjects,age)=>obj(RBAC+'/v1','ClusterRoleBinding',{name},{ns:null,age},{roleRef:{apiGroup:RBAC,kind:'ClusterRole',name:role},subjects});
  return[bind('cluster-admin','cluster-admin',[{apiGroup:RBAC,kind:'Group',name:'system:masters'}],'30d'),
   ...(step&&step<=2?[bind('ana-admin','cluster-admin',[user('ana')],'2d'),bind('ci-bot-admin','cluster-admin',[{kind:'ServiceAccount',name:'ci-bot',namespace:'loja'}],'2d')]:[]),
   ...(step===8?[bind('monitor-view','view',[{kind:'ServiceAccount',name:'prometheus',namespace:'monitoring'}],'5s')]:[])];
 }
 const by=(list,make)=>list.map(x=>({ref:x,value:make(x)}));
 const RB=/^(roles|rolebindings|clusterroles|clusterrolebindings)$/;
 const kinds=['pods','deployments','replicasets','services','endpointslices','nodes','ingress','pvc','pv','storageclasses','configmaps','secrets','networkpolicies','namespaces','roles','rolebindings','clusterroles','clusterrolebindings'];
 /** rows: itens do estado que o get já filtrou por nome, rótulo e namespace. */
 function build(R,rows,s){
  const make={pods:x=>pod(x,s),deployments:x=>deployment(x,s),services:x=>service(x,s),endpointslices:x=>slice(x,s),nodes:x=>node(x,s),ingress,pvc,pv,storageclasses:sc,configmaps:cm,secrets:secret,networkpolicies:np,namespaces:ns,
   replicasets:x=>obj('apps/v1','ReplicaSet',x,{labels:{...plain(x.labels),'pod-template-hash':x.name.slice(x.app.length+1)},age:x.age||'2d',annotations:x.revision?{'deployment.kubernetes.io/revision':String(x.revision)}:undefined,owners:[{apiVersion:'apps/v1',kind:'Deployment',name:x.app}]},{
    spec:{replicas:x.replicas,template:template({...x,name:x.app})},status:clean({replicas:x.replicas,readyReplicas:x.ready||undefined})})}[R];
  return RB.test(R)?rows.map(value=>({ref:value,value})):by(rows,make);
 }
 return{build,rbac,kinds,isRbac:R=>RB.test(R)};
};
})();
