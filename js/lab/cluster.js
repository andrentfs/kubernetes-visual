/* Kubernetes Visual — js/lab/cluster.js (ADR-043)
   Cluster em memória do laboratório prático: guarda objetos como o API server e roda os controllers até estabilizar.
   Sem DOM e sem rede. As mensagens e os padrões foram comparados com um Kubernetes v1.37.4
   (tests/unit/lab-official.json). O que não é simulado fica de fora, em vez de responder algo inventado. */
(function(){
'use strict';
const LAB=window.K8SLAB=window.K8SLAB||{};
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const cpuDemandReplicas=(demand,request,target)=>Math.ceil(demand*100/(request*target));

/* ---------- tipos ---------- */
// [plural, kind, grupo/versão, tem namespace, apelidos]
const KINDS=[
 ['pods','Pod','v1',1,'po pod'],['services','Service','v1',1,'svc service'],['configmaps','ConfigMap','v1',1,'cm configmap'],
 ['secrets','Secret','v1',1,'secret'],['serviceaccounts','ServiceAccount','v1',1,'sa serviceaccount'],['namespaces','Namespace','v1',0,'ns namespace'],
 ['nodes','Node','v1',0,'no node'],['persistentvolumes','PersistentVolume','v1',0,'pv persistentvolume'],
 ['persistentvolumeclaims','PersistentVolumeClaim','v1',1,'pvc persistentvolumeclaim'],['events','Event','v1',1,'ev event'],
 ['resourcequotas','ResourceQuota','v1',1,'quota resourcequota'],['limitranges','LimitRange','v1',1,'limits limitrange'],
 ['deployments','Deployment','apps/v1',1,'deploy deployment'],['replicasets','ReplicaSet','apps/v1',1,'rs replicaset'],
 ['statefulsets','StatefulSet','apps/v1',1,'sts statefulset'],['daemonsets','DaemonSet','apps/v1',1,'ds daemonset'],
 ['jobs','Job','batch/v1',1,'job'],['cronjobs','CronJob','batch/v1',1,'cj cronjob'],
 ['horizontalpodautoscalers','HorizontalPodAutoscaler','autoscaling/v2',1,'hpa horizontalpodautoscaler'],
 ['ingresses','Ingress','networking.k8s.io/v1',1,'ing ingress'],['ingressclasses','IngressClass','networking.k8s.io/v1',0,'ingressclass'],
 ['networkpolicies','NetworkPolicy','networking.k8s.io/v1',1,'netpol networkpolicy'],
 ['poddisruptionbudgets','PodDisruptionBudget','policy/v1',1,'pdb poddisruptionbudget'],
 ['roles','Role','rbac.authorization.k8s.io/v1',1,'role'],['rolebindings','RoleBinding','rbac.authorization.k8s.io/v1',1,'rolebinding'],
 ['clusterroles','ClusterRole','rbac.authorization.k8s.io/v1',0,'clusterrole'],
 ['clusterrolebindings','ClusterRoleBinding','rbac.authorization.k8s.io/v1',0,'clusterrolebinding'],
 ['storageclasses','StorageClass','storage.k8s.io/v1',0,'sc storageclass'],
 ['endpoints','Endpoints','v1',1,'ep','endpoint'],
 ['endpointslices','EndpointSlice','discovery.k8s.io/v1',1,'endpointslice'],
 ['priorityclasses','PriorityClass','scheduling.k8s.io/v1',0,'pc priorityclass'],['runtimeclasses','RuntimeClass','node.k8s.io/v1',0,'runtimeclass'],
].map(typeOf);
// Tipos da Gateway API: vêm de CRDs, então só existem na sessão que chama C.installGatewayAPI().
const CRDS=[
 ['gatewayclasses','GatewayClass','gateway.networking.k8s.io/v1',0,'gc gatewayclass'],['gateways','Gateway','gateway.networking.k8s.io/v1',1,'gtw gateway'],
 ['httproutes','HTTPRoute','gateway.networking.k8s.io/v1',1,'httproute'],
].map(x=>({...typeOf(x),crd:true}));
function typeOf([plural,kind,apiVersion,namespaced,names]){
 const group=apiVersion.includes('/')?apiVersion.split('/')[0]:'';
 return{plural,kind,apiVersion,group,namespaced:!!namespaced,names:names.split(' '),full:group?plural+'.'+group:plural,one:kind.toLowerCase()+(group?'.'+group:'')};
}
const byKind=Object.fromEntries([...KINDS,...CRDS].map(k=>[k.kind,k]));
function kindOf(word){
 const w=word.toLowerCase(),[name,...rest]=w.split('.'),group=rest.join('.').replace(/^v\d\w*\./,'');
 return [...KINDS,...CRDS].find(k=>(k.plural===name||k.names.includes(name))&&(!group||group===k.group));
}
class ApiError extends Error{constructor(reason,message){super(message);this.reason=reason}}
const notFound=(k,name)=>new ApiError('NotFound',`${k.full} "${name}" not found`);
const invalid=(k,name,...causes)=>Object.assign(new ApiError('Invalid',`${k.kind}${k.group?'.'+k.group:''} "${name}" is invalid: `+(causes.length>1?'['+causes.join(', ')+']':causes[0])),{causes,kind:k.kind,object:name});

/* ---------- quantidades, rótulos, modelos ---------- */
const UNIT={'':1,m:1e-3,k:1e3,M:1e6,G:1e9,T:1e12,P:1e15,Ki:2**10,Mi:2**20,Gi:2**30,Ti:2**40,Pi:2**50};
const QTY=/^([+-]?(?:\d+\.?\d*|\.\d+))(m|[kMGTP]i?|Ki)?$/;
function qty(v){const m=QTY.exec(String(v??0));return m?Number(m[1])*UNIT[m[2]||'']:NaN}
const showQty=(n,cpu)=>cpu?(Number.isInteger(n)?String(n):Math.round(n*1000)+'m'):n%UNIT.Gi===0&&n?n/UNIT.Gi+'Gi':n%UNIT.Mi===0&&n?n/UNIT.Mi+'Mi':n%UNIT.Ki===0&&n?n/UNIT.Ki+'Ki':String(n);
function matches(sel,labels={}){
 if(!sel)return false;
 for(const [k,v] of Object.entries(sel.matchLabels||{}))if(labels[k]!==String(v))return false;
 return (sel.matchExpressions||[]).every(e=>expr(e,labels));
}
function expr({key,operator,values=[]},labels){
 const v=labels[key];
 return operator==='In'?values.includes(v):operator==='NotIn'?!values.includes(v):operator==='Exists'?v!==undefined:operator==='DoesNotExist'?v===undefined:
  operator==='Gt'?+v>+values[0]:operator==='Lt'?+v<+values[0]:false;
}
const has=(labels,sel)=>!!sel&&Object.keys(sel).length>0&&Object.entries(sel).every(([k,v])=>labels?.[k]===String(v));
// Alfabeto que o Kubernetes usa em nomes gerados: sem vogais nem caracteres parecidos.
const ALPHA='bcdfghjklmnpqrstvwxz2456789';
// Os controllers pedem os mesmos nomes a cada volta: guardar o resultado deixa a montagem do cluster bem mais rápida.
const HASHES=new Map();
function hash(text){let h=HASHES.get(text);if(h!==undefined)return h;h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)>>>0}if(HASHES.size>20000)HASHES.clear();HASHES.set(text,h);return h}
function code(seed,n){let h=hash(seed),out='';while(out.length<n){out+=ALPHA[h%ALPHA.length];h=Math.imul(h^(h>>>13),0x5bd1e995)>>>0;h^=out.length*2654435761>>>0;h>>>=0}return out}

/* ---------- validação ---------- */
const SUBDOMAIN=/^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/,DNSLABEL=/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
const SUBMSG="a lowercase RFC 1123 subdomain must consist of lower case alphanumeric characters, '-' or '.', and must start and end with an alphanumeric character (e.g. 'example.com', regex used for validation is '[a-z0-9]([-a-z0-9]*[a-z0-9])?(\\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*')";
const LABMSG="a lowercase RFC 1123 label must consist of lower case alphanumeric characters or '-', and must start and end with an alphanumeric character (e.g. 'my-name',  or '123-abc', regex used for validation is '[a-z0-9]([-a-z0-9]*[a-z0-9])?')";
const GO={s:'string',i:'int32',b:'bool'};
/** Compara com o esquema: devolve [campos desconhecidos] e lança no primeiro tipo errado. */
function strict(kind,obj){
 const crd=byKind[kind]?.crd,S=crd?{...LAB.schema,...GATEWAY}:LAB.schema,unknown=[];
 // Num CRD, o tipo errado é erro de validação do objeto, com o caminho do campo.
 const wrong=(v,path,want)=>{if(crd)throw invalid(byKind[kind],obj.metadata?.name||'',`${path}: Invalid value: "${type(v)}": ${path} in body must be of type ${want}: "${type(v)}"`)};
 const type=v=>v===null?'null':Array.isArray(v)?'array':typeof v==='object'?'object':typeof v==='boolean'?'bool':typeof v;
 function walk(v,t,path,owner){
  if(v===null||v===undefined||t==='o')return;
  if(t[0]==='['){
   if(!Array.isArray(v))wrong(v,path,'array');
   if(!Array.isArray(v))throw new ApiError('Type',`json: cannot unmarshal ${type(v)} into Go struct field ${owner} of type []${GO[t.slice(1)]||'v1.'+t.slice(1)}`);
   return v.forEach((x,i)=>walk(x,t.slice(1),`${path}[${i}]`,owner));
  }
  if(t[0]==='{'){
   if(type(v)!=='object')throw new ApiError('Type',`json: cannot unmarshal ${type(v)} into Go struct field ${owner} of type map[string]string`);
   return Object.entries(v).forEach(([k,x])=>walk(x,t.slice(1),path+'.'+k,owner));
  }
  if(t==='q'||t==='x')return;
  if(GO[t]||t==='n'){
   const ok=t==='s'?typeof v==='string':t==='b'?typeof v==='boolean':typeof v==='number'&&(t==='n'||Number.isInteger(v));
   if(!ok)wrong(v,path,{s:'string',b:'boolean',i:'integer'}[t]||'number');
   if(!ok)throw new ApiError('Type',`json: cannot unmarshal ${type(v)} into Go struct field ${owner} of type ${GO[t]||'float64'}`);
   return;
  }
  if(type(v)!=='object')wrong(v,path,'object');
  if(type(v)!=='object')throw new ApiError('Type',`json: cannot unmarshal ${type(v)} into Go struct field ${owner} of type v1.${t}`);
  for(const [k,x] of Object.entries(v)){
   const next=path?path+'.'+k:k;
   if(!Object.hasOwn(S[t],k)||k==='*')unknown.push(next);else walk(x,S[t][k],next,`${t}.${next.replace(/\[\d+\]/g,'')}`);
  }
 }
 if(S?.[kind])walk(obj,kind,'',kind);
 return unknown;
}

/* ---------- Gateway API ---------- */
// Campos do canal standard v1.4.0. Os marcados com 'o' são aceitos e guardados, mas o laboratório não simula o efeito deles.
const GATEWAY={
 GatewayClass:{apiVersion:'s',kind:'s',metadata:'ObjectMeta',spec:'GatewayClassSpec',status:'o'},
 GatewayClassSpec:{controllerName:'s',description:'s',parametersRef:'o'},
 Gateway:{apiVersion:'s',kind:'s',metadata:'ObjectMeta',spec:'GatewaySpec',status:'o'},
 GatewaySpec:{addresses:'o',gatewayClassName:'s',infrastructure:'o',listeners:'[GatewayListener'},
 GatewayListener:{allowedRoutes:'GatewayAllowedRoutes',hostname:'s',name:'s',port:'i',protocol:'s',tls:'o'},
 GatewayAllowedRoutes:{kinds:'o',namespaces:'GatewayRouteNamespaces'},
 GatewayRouteNamespaces:{from:'s',selector:'LabelSelector'},
 HTTPRoute:{apiVersion:'s',kind:'s',metadata:'ObjectMeta',spec:'HTTPRouteSpec',status:'o'},
 HTTPRouteSpec:{hostnames:'[s',parentRefs:'[HTTPRouteParent',rules:'[HTTPRouteRule'},
 HTTPRouteParent:{group:'s',kind:'s',name:'s',namespace:'s',port:'i',sectionName:'s'},
 HTTPRouteRule:{backendRefs:'[HTTPRouteBackend',filters:'o',matches:'[HTTPRouteMatch',name:'s',timeouts:'o'},
 HTTPRouteBackend:{filters:'o',group:'s',kind:'s',name:'s',namespace:'s',port:'i',weight:'i'},
 HTTPRouteMatch:{headers:'o',method:'s',path:'HTTPRoutePath',queryParams:'o'},
 HTTPRoutePath:{type:'s',value:'s'},
};
const GW_GROUP='gateway.networking.k8s.io',GW_CONTROLLER='gateway.nginx.org/nginx-gateway-controller';
function gatewayDefaults(k,s){
 if(k.kind==='Gateway')for(const l of s.listeners||[]){set(l,'allowedRoutes',{});set(l.allowedRoutes,'namespaces',{});set(l.allowedRoutes.namespaces,'from','Same')}
 if(k.kind!=='HTTPRoute')return;
 for(const p of s.parentRefs||[]){set(p,'group',GW_GROUP);set(p,'kind','Gateway')}
 set(s,'rules',[{}]);
 for(const r of s.rules){
  set(r,'matches',[{path:{}}]);
  for(const m of r.matches){set(m,'path',{});set(m.path,'type','PathPrefix');set(m.path,'value','/')}
  for(const b of r.backendRefs||[]){set(b,'group','');set(b,'kind','Service');set(b,'weight',1)}
 }
}
function checkGateway(k,s,out){
 const need=(o,at,...fields)=>{for(const f of fields)if(o[f]===undefined||o[f]===null)out.push(`${at}.${f}: Required value`)};
 const among=(v,at,list)=>{if(v!==undefined&&!list.includes(v))out.push(`${at}: Unsupported value: "${v}": supported values: ${list.map(x=>`"${x}"`).join(', ')}`)};
 const port=(v,at)=>{if(v<1)out.push(`${at}: Invalid value: ${v}: ${at} in body should be greater than or equal to 1`);if(v>65535)out.push(`${at}: Invalid value: ${v}: ${at} in body should be less than or equal to 65535`)};
 const HOST='^(\\*\\.)?[a-z0-9]([-a-z0-9]*[a-z0-9])?(\\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$',host=(v,at)=>{if(v!==undefined&&!SUBDOMAIN.test(v.replace(/^\*\./,'')))out.push(`${at}: Invalid value: "${v}": ${at} in body should match '${HOST}'`)};
 if(k.kind==='GatewayClass')need(s,'spec','controllerName');
 if(k.kind==='Gateway'){
  need(s,'spec','gatewayClassName','listeners');
  (s.listeners||[]).forEach((l,i)=>{const at=`spec.listeners[${i}]`;need(l,at,'name','port','protocol');port(l.port,at+'.port');host(l.hostname,at+'.hostname');among(l.allowedRoutes.namespaces.from,at+'.allowedRoutes.namespaces.from',['All','Selector','Same'])});
 }
 if(k.kind!=='HTTPRoute')return;
 const rules=[];
 (s.parentRefs||[]).forEach((p,i)=>{need(p,`spec.parentRefs[${i}]`,'name');port(p.port,`spec.parentRefs[${i}].port`)});
 (s.hostnames||[]).forEach((h,i)=>host(h,`spec.hostnames[${i}]`));
 s.rules.forEach((r,i)=>{
  r.matches.forEach((m,j)=>{
   const at=`spec.rules[${i}].matches[${j}]`;among(m.path.type,at+'.path.type',['Exact','PathPrefix','RegularExpression']);
   among(m.method,at+'.method',['GET','HEAD','POST','PUT','DELETE','CONNECT','OPTIONS','TRACE','PATCH']);
   if(m.path.type!=='RegularExpression'&&!m.path.value.startsWith('/'))rules.push(`${at}.path: Invalid value: "object": value must be an absolute path and start with '/' when type one of ['Exact', 'PathPrefix']`);
  });
  (r.backendRefs||[]).forEach((b,j)=>{
   const at=`spec.rules[${i}].backendRefs[${j}]`;need(b,at,'name');port(b.port,at+'.port');
   if(b.group===''&&b.kind==='Service'&&b.port===undefined)rules.push(`${at}: Invalid value: "object": Must have port for Service reference`);
  });
 });
 // As regras CEL só rodam quando a estrutura está certa.
 if(!out.length)out.push(...rules);
}
/** Um nome de host atende ao outro? *.example.com cobre qualquer nome abaixo, mas não o próprio example.com. */
const hostCovers=(a,b)=>a===b||a.startsWith('*.')&&b.endsWith(a.slice(1))&&b.length>a.length-1;
/** Listeners do Gateway que aceitam a rota por esse parentRef, ou o motivo da recusa. api só precisa de get e list. */
function gatewayAttach(api,route,ref,gw){
 let ls=(gw.spec.listeners||[]).filter(l=>(!ref.sectionName||l.name===ref.sectionName)&&(!ref.port||l.port===ref.port));
 if(!ls.length)return{reason:'NoMatchingParent'};
 const ns=route.metadata.namespace;
 ls=ls.filter(l=>{
  const kinds=l.allowedRoutes?.kinds,n=l.allowedRoutes?.namespaces,from=n?.from||'Same';
  return ['HTTP','HTTPS'].includes(l.protocol)&&(!kinds?.length||kinds.some(x=>x.kind==='HTTPRoute'))&&(from==='All'||from==='Same'&&ns===gw.metadata.namespace||from==='Selector'&&matches(n.selector,api.get('Namespace','',ns)?.metadata.labels));
 });
 if(!ls.length)return{reason:'NotAllowedByListeners'};
 const hosts=route.spec.hostnames||[];
 ls=ls.filter(l=>!l.hostname||!hosts.length||hosts.some(h=>hostCovers(l.hostname,h)||hostCovers(h,l.hostname)));
 return ls.length?{reason:'Accepted',listeners:ls}:{reason:'NoMatchingListenerHostname'};
}
const toGateway=(route,ref,gw)=>(ref.group??GW_GROUP)===GW_GROUP&&(ref.kind||'Gateway')==='Gateway'&&ref.name===gw.metadata.name&&(ref.namespace||route.metadata.namespace)===gw.metadata.namespace;
/**
 * Para onde vai um GET sem cabeçalhos especiais que chega ao Gateway na porta dada. Sai da spec, e não do status, para valer num cluster real.
 * Devolve {route, backends:[{namespace,name,port}], filters} ou null quando nenhuma regra atende.
 */
function httpRoute(api,ns,name,host,path,port=80){
 const gw=api.get('Gateway',ns,name);if(!gw)return null;
 const found=[];
 for(const n of api.list('Namespace'))for(const route of api.list('HTTPRoute',n.metadata.name)){
  const open=(route.spec.parentRefs||[]).filter(r=>toGateway(route,r,gw)).flatMap(r=>gatewayAttach(api,route,r,gw).listeners||[]).filter(l=>l.port===port&&(!l.hostname||hostCovers(l.hostname,host)));
  if(!open.length)continue;
  const hosts=route.spec.hostnames?.length?route.spec.hostnames.filter(h=>hostCovers(h,host)):[''];if(!hosts.length)continue;
  const near=Math.max(...hosts.map(h=>h===host?1e4:h.length));
  (route.spec.rules||[]).forEach((rule,i)=>{for(const m of rule.matches?.length?rule.matches:[{}]){
   if(m.headers?.length||m.queryParams?.length||m.method&&m.method!=='GET')continue;
   const type=m.path?.type||'PathPrefix',value=m.path?.value||'/',base=value.replace(/\/+$/,'');
   if(type==='Exact'?path!==value:type==='PathPrefix'?path!==base&&!path.startsWith(base+'/'):true)continue;
   found.push({route,rule,i,rank:[near,type==='Exact'?1:0,base.length,m.method?1:0]});
  }});
 }
 const id=r=>r.metadata.creationTimestamp+' '+r.metadata.namespace+'/'+r.metadata.name;
 found.sort((a,b)=>{for(let i=0;i<4;i++)if(a.rank[i]!==b.rank[i])return b.rank[i]-a.rank[i];const x=id(a.route),y=id(b.route);return x<y?-1:x>y?1:a.i-b.i});
 const hit=found[0];if(!hit)return null;
 return{route:hit.route.metadata.namespace+'/'+hit.route.metadata.name,filters:hit.rule.filters||[],backends:(hit.rule.backendRefs||[]).filter(b=>b.weight!==0).map(b=>({namespace:b.namespace||hit.route.metadata.namespace,name:b.name,port:b.port}))};
}

function checkPodSpec(spec,at,out){
 if(!spec?.containers?.length)out.push(`${at}.containers: Required value`);
 const names=new Set(),vols=new Set((spec?.volumes||[]).map(v=>v.name));
 for(const list of ['containers','initContainers'])(spec?.[list]||[]).forEach((c,i)=>{
  const p=`${at}.${list}[${i}]`;
  if(!c.name)out.push(p+'.name: Required value');
  else if(!DNSLABEL.test(c.name))out.push(`${p}.name: Invalid value: "${c.name}": ${LABMSG}`);
  else if(names.has(c.name))out.push(`${p}.name: Duplicate value: "${c.name}"`);
  names.add(c.name);
  if(!c.image)out.push(p+'.image: Required value');
  if(c.restartPolicy&&!['Always','Never','OnFailure'].includes(c.restartPolicy))out.push(`${p}.restartPolicy: Unsupported value: "${c.restartPolicy}": supported values: "Always", "Never", "OnFailure"`);
  (c.ports||[]).forEach((x,j)=>{if(!(x.containerPort>0&&x.containerPort<65536))out.push(`${p}.ports[${j}].containerPort: `+(x.containerPort===undefined?'Required value':`Invalid value: ${x.containerPort}: must be between 1 and 65535, inclusive`))});
  (c.volumeMounts||[]).forEach((x,j)=>{
   if(!x.name||!vols.has(x.name))out.push(`${p}.volumeMounts[${j}].name: Not found: "${x.name||''}"`);
   if(!x.mountPath)out.push(`${p}.volumeMounts[${j}].mountPath: Required value`);
  });
  for(const r of ['cpu','memory']){
   const lim=c.resources?.limits?.[r],req=c.resources?.requests?.[r];
   if(lim!==undefined&&req!==undefined&&qty(req)>qty(lim))out.push(`${p}.resources.requests: Invalid value: "${req}": must be less than or equal to ${r} limit of ${lim}`);
  }
 });
}
function validate(k,o,old){
 const out=[],name=o.metadata?.name||'',s=o.spec||{};
 if(!name&&!o.metadata?.generateName)throw invalid(k,'','metadata.name: Required value: name or generateName is required');
 const plain=['Service','Namespace'].includes(k.kind),rbac=k.group.startsWith('rbac');
 if(!rbac&&!(plain?DNSLABEL:SUBDOMAIN).test(name))out.push(`metadata.name: Invalid value: "${name}": `+(plain?LABMSG:SUBMSG));
 if(k.crd)checkGateway(k,s,out);
 if(k.kind==='Pod')checkPodSpec(s,'spec',out);
 if(['Deployment','ReplicaSet','StatefulSet','DaemonSet'].includes(k.kind)){
  if(!s.selector)out.push('spec.selector: Required value');
  else if(!matches(s.selector,s.template?.metadata?.labels))out.push(`spec.template.metadata.labels: Invalid value: ${JSON.stringify(s.template?.metadata?.labels||{})}: \`selector\` does not match template \`labels\``);
  checkPodSpec(s.template?.spec,'spec.template.spec',out);
  if(old&&!same(old.spec.selector,s.selector))out.push(`spec.selector: Invalid value: ${goSelector(s.selector)}: field is immutable`);
 }
 if(k.kind==='Job'){
  checkPodSpec(s.template?.spec,'spec.template.spec',out);
  if(!['Never','OnFailure'].includes(s.template?.spec?.restartPolicy))out.push(`spec.template.spec.restartPolicy: `+(s.template?.spec?.restartPolicy?`Unsupported value: "${s.template.spec.restartPolicy}": supported values: "OnFailure", "Never"`:'Required value: valid values: "OnFailure", "Never"'));
  if(old&&!same(old.spec.template.spec,s.template.spec))out.push('spec.template: Invalid value: field is immutable');
 }
 if(k.kind==='CronJob'){
  if(!s.schedule)out.push('spec.schedule: Required value');
  else if(!cron(s.schedule))out.push(`spec.schedule: Invalid value: "${s.schedule}": ${s.schedule.trim().split(/\s+/).length!==5&&!s.schedule.startsWith('@')?`expected exactly 5 fields, found ${s.schedule.trim().split(/\s+/).length}: [${s.schedule.trim().split(/\s+/).join(' ')}]`:'failed to parse schedule'}`);
  checkPodSpec(s.jobTemplate?.spec?.template?.spec,'spec.jobTemplate.spec.template.spec',out);
 }
 if(k.kind==='Service'){
  if(!s.ports?.length&&s.type!=='ExternalName'&&s.clusterIP!=='None')out.push('spec.ports: Required value');
  (s.ports||[]).forEach((p,i)=>{
   if(!(p.port>0&&p.port<65536))out.push(`spec.ports[${i}].port: Invalid value: ${p.port??0}: must be between 1 and 65535, inclusive`);
   if(s.ports.length>1&&!p.name)out.push(`spec.ports[${i}].name: Required value`);
   if(p.nodePort&&(p.nodePort<30000||p.nodePort>32767))out.push(`spec.ports[${i}].nodePort: Invalid value: ${p.nodePort}: provided port is not in the valid range. The range of valid ports is 30000-32767`);
  });
 }
 if(k.kind==='PersistentVolumeClaim'){
  if(!s.accessModes?.length)out.push('spec.accessModes: Required value: at least 1 access mode is required');
  if(!s.resources?.requests?.storage)out.push('spec.resources[storage]: Required value');
  if(old&&old.spec.volumeName&&!same({...old.spec,resources:0},{...s,resources:0}))out.push('spec: Forbidden: spec is immutable after creation except resources.requests and volumeAttributesClassName for bound claims');
 }
 if(k.kind==='PersistentVolume'){
  if(!s.accessModes?.length)out.push('spec.accessModes: Required value');
  if(!s.capacity?.storage)out.push('spec.capacity: Required value');
  if(!Object.keys(s).some(x=>['hostPath','local','nfs','csi'].includes(x)))out.push('spec: Required value: must specify a volume type');
 }
 if(k.kind==='StorageClass'){
  if(!o.provisioner)out.push('provisioner: Required value');
  if(old)for(const f of ['provisioner','parameters','reclaimPolicy','volumeBindingMode'])if(!same(old[f],o[f]))out.push(`${f}: Forbidden: updates to ${f} are forbidden.`);
 }
 if(k.kind==='Ingress')(s.rules||[]).forEach((r,i)=>(r.http?.paths||[]).forEach((p,j)=>{
  const at=`spec.rules[${i}].http.paths[${j}]`;
  if(!p.pathType)out.push(at+'.pathType: Required value: pathType must be specified');
  else if(!['Exact','Prefix','ImplementationSpecific'].includes(p.pathType))out.push(`${at}.pathType: Unsupported value: "${p.pathType}": supported values: "Exact", "ImplementationSpecific", "Prefix"`);
  if(!p.backend?.service&&!p.backend?.resource)out.push(at+'.backend: Required value: port name or number is required');
 }));
 if(rbac&&/Binding$/.test(k.kind)){
  if(!o.roleRef?.name)out.push('roleRef.name: Required value');
  if(old&&!same(old.roleRef,o.roleRef))out.push(`roleRef: Invalid value: ${JSON.stringify(o.roleRef)}: cannot change roleRef`);
  (o.subjects||[]).forEach((x,i)=>{if(x.kind==='ServiceAccount'&&!x.namespace)out.push(`subjects[${i}].namespace: Required value`)});
 }
 if(/^(Cluster)?Role$/.test(k.kind))(o.rules||[]).forEach((r,i)=>{if(!r.verbs?.length)out.push(`rules[${i}].verbs: Required value: verbs must contain at least one value`)});
 if(['ConfigMap','Secret'].includes(k.kind)&&old?.immutable&&!same([old.data,old.stringData],[o.data,o.stringData]))out.push('data: Forbidden: field is immutable when `immutable` is set');
 if(k.kind==='Pod'&&old){
  const strip=x=>{const c=clone(x);for(const l of ['containers','initContainers'])(c[l]||[]).forEach(y=>delete y.image);delete c.tolerations;delete c.activeDeadlineSeconds;delete c.terminationGracePeriodSeconds;return c};
  if(!same(sortKeys(strip(old.spec)),sortKeys(strip(s))))out.push('spec: Forbidden: pod updates may not change fields other than `spec.containers[*].image`,`spec.initContainers[*].image`,`spec.activeDeadlineSeconds`,`spec.tolerations` (only additions to existing tolerations),`spec.terminationGracePeriodSeconds` (allow it to be set to 1 if it was previously negative)');
 }
 if(out.length)throw invalid(k,name,...out);
}
const goSelector=s=>JSON.stringify(s||{});
const sortKeys=v=>Array.isArray(v)?v.map(sortKeys):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sortKeys(v[k])])):v;
function cron(text){
 if(/^@(yearly|annually|monthly|weekly|daily|midnight|hourly|every \S+)$/.test(text))return true;
 const f=text.trim().split(/\s+/),max=[59,23,31,12,7];
 return f.length===5&&f.every((x,i)=>x.split(',').every(p=>{const m=/^(\*|\?|\d+|[A-Za-z]{3})(?:-(\d+|[A-Za-z]{3}))?(?:\/(\d+))?$/.exec(p);return m&&[m[1],m[2]].every(n=>!/^\d+$/.test(n||'')||+n<=max[i])}));
}

/* ---------- padrões que o API server preenche ---------- */
const set=(o,k,v)=>{if(o[k]===undefined||o[k]===null)o[k]=v};
function podDefaults(s){
 for(const c of [...(s.initContainers||[]),...(s.containers||[])]){
  const tag=/@/.test(c.image)?'':/:([^/:]+)$/.exec(c.image||'')?.[1];
  set(c,'imagePullPolicy',/@/.test(c.image)||tag&&tag!=='latest'?'IfNotPresent':'Always');
  set(c,'resources',{});set(c,'terminationMessagePath','/dev/termination-log');set(c,'terminationMessagePolicy','File');
  for(const p of c.ports||[])set(p,'protocol','TCP');
  const lim=c.resources.limits;
  if(lim){set(c.resources,'requests',{});for(const r of Object.keys(lim))set(c.resources.requests,r,lim[r])}
  for(const p of ['livenessProbe','readinessProbe','startupProbe'])if(c[p]){set(c[p],'failureThreshold',3);set(c[p],'periodSeconds',10);set(c[p],'successThreshold',1);set(c[p],'timeoutSeconds',1);if(c[p].httpGet){set(c[p].httpGet,'scheme','HTTP');set(c[p].httpGet,'path','/')}}
  for(const e of c.env||[])if(e.valueFrom?.fieldRef)set(e.valueFrom.fieldRef,'apiVersion','v1');
 }
 set(s,'dnsPolicy','ClusterFirst');set(s,'restartPolicy','Always');set(s,'schedulerName','default-scheduler');set(s,'securityContext',{});set(s,'terminationGracePeriodSeconds',30);
 if(s.serviceAccountName)s.serviceAccount=s.serviceAccountName;else if(s.serviceAccount)s.serviceAccountName=s.serviceAccount;
 for(const v of s.volumes||[]){
  for(const t of ['configMap','secret'])if(v[t])set(v[t],'defaultMode',420);
  if(v.projected)set(v.projected,'defaultMode',420);
  if(v.hostPath)set(v.hostPath,'type','');
  if(Object.keys(v).length===1)v.emptyDir={};
 }
}
function defaults(k,o){
 const s=o.spec=o.spec===undefined&&!['ConfigMap','Secret','ServiceAccount','StorageClass','PriorityClass'].includes(k.kind)&&!k.group.startsWith('rbac')?{}:o.spec;
 if(k.crd)gatewayDefaults(k,s);
 if(k.kind==='Pod')podDefaults(s);
 if(s?.template){set(s.template,'metadata',{});if(s.template.spec)podDefaults(s.template.spec)}
 if(k.kind==='Deployment'){
  set(s,'progressDeadlineSeconds',600);set(s,'replicas',1);set(s,'revisionHistoryLimit',10);set(s,'strategy',{});set(s.strategy,'type','RollingUpdate');
  if(s.strategy.type==='RollingUpdate'){set(s.strategy,'rollingUpdate',{});set(s.strategy.rollingUpdate,'maxSurge','25%');set(s.strategy.rollingUpdate,'maxUnavailable','25%')}
 }
 if(k.kind==='ReplicaSet')set(s,'replicas',1);
 if(k.kind==='StatefulSet'){set(s,'replicas',1);set(s,'podManagementPolicy','OrderedReady');set(s,'revisionHistoryLimit',10);set(s,'serviceName','');set(s,'updateStrategy',{rollingUpdate:{maxUnavailable:1,partition:0},type:'RollingUpdate'});set(s,'persistentVolumeClaimRetentionPolicy',{whenDeleted:'Retain',whenScaled:'Retain'});for(const c of s.volumeClaimTemplates||[]){c.apiVersion='v1';c.kind='PersistentVolumeClaim';set(c.spec,'volumeMode','Filesystem');set(c,'status',{phase:'Pending'})}}
 if(k.kind==='DaemonSet'){set(s,'revisionHistoryLimit',10);set(s,'updateStrategy',{rollingUpdate:{maxSurge:0,maxUnavailable:1},type:'RollingUpdate'})}
 if(k.kind==='Job')jobDefaults(s);
 if(k.kind==='CronJob'){set(s,'concurrencyPolicy','Allow');set(s,'failedJobsHistoryLimit',1);set(s,'successfulJobsHistoryLimit',3);set(s,'suspend',false);set(s.jobTemplate,'metadata',{});if(s.jobTemplate.spec?.template){set(s.jobTemplate.spec.template,'metadata',{});podDefaults(s.jobTemplate.spec.template.spec)}}
 if(k.kind==='Service'){
  set(s,'type','ClusterIP');set(s,'sessionAffinity','None');set(s,'internalTrafficPolicy','Cluster');set(s,'ipFamilies',['IPv4']);set(s,'ipFamilyPolicy','SingleStack');
  if(s.type!=='ClusterIP')set(s,'externalTrafficPolicy','Cluster');
  if(s.type==='LoadBalancer')set(s,'allocateLoadBalancerNodePorts',true);
  for(const p of s.ports||[]){set(p,'protocol','TCP');set(p,'targetPort',p.port)}
 }
 if(k.kind==='Secret'){set(o,'type','Opaque');if(o.stringData){o.data={...o.data,...Object.fromEntries(Object.entries(o.stringData).map(([a,b])=>[a,LAB.b64(b)]))};delete o.stringData}}
 if(k.kind==='PersistentVolumeClaim')set(s,'volumeMode','Filesystem');
 if(k.kind==='PersistentVolume'){set(s,'volumeMode','Filesystem');set(s,'persistentVolumeReclaimPolicy','Retain');if(s.hostPath)set(s.hostPath,'type','')}
 if(k.kind==='StorageClass'){set(o,'reclaimPolicy','Delete');set(o,'volumeBindingMode','Immediate')}
 if(k.kind==='NetworkPolicy'){set(s,'podSelector',{});set(s,'policyTypes',s.egress?['Ingress','Egress']:['Ingress']);for(const r of [...(s.ingress||[]),...(s.egress||[])])for(const p of r.ports||[])set(p,'protocol','TCP')}
 if(k.kind==='HorizontalPodAutoscaler')set(s,'minReplicas',1);
 if(/Binding$/.test(k.kind)&&k.group.startsWith('rbac'))for(const x of o.subjects||[])if(['User','Group'].includes(x.kind))set(x,'apiGroup','rbac.authorization.k8s.io');
 if(k.kind==='Namespace'){set(s,'finalizers',['kubernetes']);o.status={phase:'Active'}}
}
function jobDefaults(s){set(s,'backoffLimit',6);set(s,'completionMode','NonIndexed');if(s.parallelism===undefined&&s.completions===undefined)s.completions=1;set(s,'parallelism',1);set(s,'manualSelector',false);set(s,'podReplacementPolicy','TerminatingOrFailed');set(s,'suspend',false)}

/* ---------- imagens e processos ---------- */
// Só o comportamento documentado das imagens públicas que as tarefas usam. Uma imagem desconhecida roda e escuta nas portas declaradas.
function version(tag){
 if(/^(latest|stable[a-z0-9-]*|mainline[a-z0-9-]*|alpine[0-9.]*)$/.test(tag))return true;
 // Separate suffixes before matching so adjacent letters have only one parse.
 const [base,...suffixes]=tag.split('-');
 return /^\d+(?:\.\d+)*(?:[a-z][a-z0-9.]*)?$/.test(base)&&
  suffixes.every(part=>/^[a-z][a-z0-9.]*$/.test(part));
}
const IMAGES={
 nginx:{ok:t=>/^(1\.(1[4-9]|2\d)(\.\d+)?(-[a-z0-9.-]+)?|latest|stable(-[a-z0-9.-]+)?|mainline(-[a-z0-9.-]+)?|alpine(-[a-z]+)?|1)$/.test(t),port:80,root:1,writes:['/var/cache/nginx','/var/run'],log:'nginx'},
 httpd:{ok:t=>/^(2\.4(\.\d+)?(-[a-z0-9.-]+)?|latest|alpine|2)$/.test(t),port:80,root:1,writes:['/usr/local/apache2/logs'],log:'httpd'},
 'nginxinc/nginx-unprivileged':{ok:version,port:8080,uid:101,writes:['/tmp'],log:'nginx'},
 redis:{ok:t=>/^([4-8](\.\d+)*(-[a-z0-9.-]+)?|latest|alpine)$/.test(t),port:6379,root:1,writes:[]},
 postgres:{ok:t=>/^((9|1[0-8])(\.\d+)*(-[a-z0-9.-]+)?|latest|alpine)$/.test(t),port:5432,root:1,env:['POSTGRES_PASSWORD'],writes:['/var/lib/postgresql/data','/var/run/postgresql'],
  fail:['Error: Database is uninitialized and superuser password is not specified.','       You must specify POSTGRES_PASSWORD to a non-empty value for the','       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".']},
 busybox:{ok:t=>/^(1(\.\d+)*(-[a-z0-9.-]+)?|latest|stable|musl|glibc)$/.test(t),shell:1,root:1},
 alpine:{ok:t=>/^(3(\.\d+)*|latest|edge)$/.test(t),shell:1,root:1},
};
function image(ref){
 const m=/^(.+?)(?::([^/:@]+))?(?:@(sha256:[0-9a-f]{64}))?$/.exec(ref||''),repo=(m?.[1]||'').replace(/^(docker\.io\/)?(library\/)?/,'');
 return{repo,tag:m?.[2]||(m?.[3]?'':'latest'),digest:m?.[3]};
}
/* Os plugins do CoreDNS 1.14.6 (coredns -plugins) e as opções do plugin kubernetes. */
const PLUGINS=new Set('acl any auto autopath azure bind bufsize cache cancel chaos clouddns debug dns64 dnssec dnstap erratic errors etcd file forward geoip grpc grpc_server header health hosts https https3 k8s_external kubernetes loadbalance local log loop metadata minimal multisocket nomad nsid pprof prometheus proxyproto quic ready reload rewrite root route53 secondary sign template timeouts tls trace transfer tsig view whoami on'.split(' '));
/* Opções dos blocos internos, na ordem em que o CoreDNS prepara os plugins: é a do primeiro erro mostrado. */
const PLUGIN_OPTS={
 health:'lameduck',
 cache:'success denial prefetch serve_stale servfail disable keepttl',
 kubernetes:'endpoint_pod_names pods namespaces endpoint tls labels namespace_labels fallthrough ttl noendpoints ignore kubeconfig multicluster startup_timeout apiserver_qps apiserver_burst apiserver_max_inflight',
 forward:'except max_fails max_connect_attempts health_check no_rec domain force_tcp prefer_udp tls tls_servername expire max_age max_idle_conns read_timeout doh_method policy max_concurrent next next_on_nodata failfast_all_unhealthy_upstreams failover resolver source_address'};
/** Lê um Corefile como o CoreDNS: {error} com a mensagem do programa, ou {zones} com as zonas do plugin kubernetes. */
LAB.corefile=function(text){
 const F='/etc/coredns/Corefile',rows=text.split('\n').map((l,i)=>[i+1,l.replace(/(^|\s)#.*$/,'').trim().split(/\s+/).filter(Boolean)]).filter(r=>r[1].length),zones=[];
 const late={};let depth=0,inside=null;
 // Sem a chave na primeira linha, o arquivo inteiro é um bloco só.
 const open=rows.some(([,w])=>w.at(-1)==='{'&&!PLUGINS.has(w[0]));
 for(const [i,[n,w]] of rows.entries()){
  if(w[0]==='}'){if(depth)depth--;if(depth<2)inside=null;continue}
  const block=w.at(-1)==='{';
  if(!depth&&(open||!i)){depth=1;continue}
  if(!depth)depth=1;
  if(depth===1){
   if(!PLUGINS.has(w[0]))return{error:`${F}:${n} - Error during parsing: Unknown directive '${w[0]}'`};
   if(w[0]==='kubernetes')zones.push(...w.slice(1).filter(z=>z!=='{').map(z=>z.replace(/\.$/,'')));
   inside=w[0];
  }else if(depth===2&&PLUGIN_OPTS[inside]&&!PLUGIN_OPTS[inside].split(' ').includes(w[0]))late[inside]=late[inside]||`plugin/${inside}: ${F}:${n} - Error during parsing: ${inside==='cache'?`Wrong argument count or unexpected line ending after '${w[0]}'`:`unknown property '${w[0]}'`}`;
  if(block)depth++;
 }
 if(depth&&open&&rows.at(-1)[1].at(-1)!=='}')return{error:`${F}:${rows.at(-1)[0]} - Syntax error: Unexpected token '${rows.at(-1)[1].at(-1)}', expecting '}'`};
 const first=Object.keys(PLUGIN_OPTS).find(p=>late[p]);
 return first?{error:late[first]}:{zones};
};
/** O que o processo faz: roda para sempre, termina com um código ou quebra. */
function process(c,app){
 const argv=[...(c.command||[]),...(c.args||[])];
 if(!app.shell&&!c.command?.length)return{run:true};
 if(!argv.length)return{run:false,exit:0,log:[]};
 const text=argv.join(' '),script=/^(\/bin\/)?(sh|bash|ash)$/.test(argv[0])&&argv[1]==='-c'?argv.slice(2).join(' '):text,log=[];
 for(const m of script.matchAll(/(?:^|[;&|{]|\bdo\b|\bthen\b)\s*echo\s+(?:-[ne]\s+)*("[^"]*"|'[^']*'|[^;&|>]+)(\s*>)?/g))if(!m[2]&&!/>\s*\S+\s*$/.test(m[1]))log.push(m[1].trim().replace(/^(["'])(.*)\1$/,'$2'));
 if(/\b(sleep\s+(infinity|inf|\d{3,}|\d+[mhd])|while\s+(true|:|\[\s*1\s*\])|until\s|tail\s+-[a-zA-Z]*[fF]|httpd\s+-f|nc\s+-l)/.test(script))return{run:true,log};
 const bad=/\bexit\s+([1-9]\d*)/.exec(script);
 if(bad)return{run:false,exit:+bad[1],log};
 if(/(^|;\s*)false\s*$/.test(script))return{run:false,exit:1,log};
 const bin=argv[0].split('/').pop();
 if(/^(etcd|kube-(apiserver|controller-manager|scheduler|proxy))$/.test(bin))return{run:true,log};
 if(!/^(sh|bash|ash|echo|date|sleep|true|ls|cat|env|printenv|wget|nc|hostname|id|uname|nginx|perl|python3?|httpd|redis-server|touch|expr|seq|tail|test)$/.test(bin))return{missing:argv[0]};
 return{run:/^(nginx|httpd|redis-server)$/.test(bin),exit:0,log};
}

/* ---------- cluster ---------- */
function cluster({now=()=>Date.now(),seed='lab'}={}){
 const store=new Map(),order=new Map();
 let rv=100,uid=0,svcIp=20,nodePort=30100,quiet=false;
 const ips={};
 const iso=t=>new Date(t).toISOString().replace(/\.\d+Z$/,'Z'),key=(kind,ns,name)=>kind+'/'+(byKind[kind].namespaced?ns:'')+'/'+name;
 const C={images:{},hosts:{},usage:{},log:{},statics:{},sealed:new Map(),seal:null,off:{},down:false,warnings:[],warn:m=>{C.warnings.push(m)},KINDS,kindOf};
 const rand=n=>code(seed+':'+uid+':'+rv,n);
 const mint=()=>{const h=hash(seed+'uid'+uid++).toString(16).padStart(8,'0');return `${h}-${code2(uid,4)}-4${code2(uid+1,3)}-9${code2(uid+2,3)}-${code2(uid+3,12)}`};
 const code2=(n,len)=>{let s='';for(let i=0;s.length<len;i++)s+=hash(seed+n+'-'+i).toString(16);return s.slice(0,len)};

 C.get=(kind,ns,name)=>clone(store.get(key(kind,ns,name)));
 const raw=(kind,ns,name)=>store.get(key(kind,ns,name));
 const all=(kind,ns)=>{const out=[];for(const o of store.values())if(o.kind===kind&&(!ns||!byKind[kind].namespaced||o.metadata.namespace===ns))out.push(o);return out};
 C.list=(kind,ns)=>clone(all(kind,ns)).sort((a,b)=>a.metadata.namespace===b.metadata.namespace?(kind==='Event'?0:a.metadata.name<b.metadata.name?-1:1):a.metadata.namespace<b.metadata.namespace?-1:1);
 C.need=(kind,ns,name)=>{const o=C.get(kind,ns,name);if(!o)throw notFound(byKind[kind],name);return o};
 const owner=(o,k)=>({apiVersion:byKind[k].apiVersion,blockOwnerDeletion:true,controller:true,kind:k,name:o.metadata.name,uid:o.metadata.uid});
 const owned=(kind,o)=>all(kind,o.metadata.namespace).filter(x=>x.metadata.ownerReferences?.[0]?.uid===o.metadata.uid);

 C.event=(o,type,reason,message,component)=>{
  const ns=o.metadata.namespace||'default',old=all('Event',ns).find(e=>e.involvedObject.uid===o.metadata.uid&&e.reason===reason&&e.message===message);
  if(old){const t=iso(now());if(Date.parse(t)-Date.parse(old.lastTimestamp)>=5000){old.count++;old.lastTimestamp=t}return}
  const e={apiVersion:'v1',kind:'Event',metadata:{name:o.metadata.name+'.'+code2(uid++,16),namespace:ns,creationTimestamp:iso(now()),uid:mint()},involvedObject:{apiVersion:o.apiVersion,kind:o.kind,name:o.metadata.name,namespace:o.metadata.namespace,uid:o.metadata.uid},
   type,reason,message,count:1,firstTimestamp:iso(now()),lastTimestamp:iso(now()),source:{component}};
  store.set(key('Event',ns,e.metadata.name),e);
 };

 /* Pod Security: enforce recusa o pod; em Deployment e afins, só avisa. warn sem valor herda o enforce. */
 const PSA='pod-security.kubernetes.io/';
 function podWarning(o,k,system){
  const l=raw('Namespace','',o.metadata.namespace)?.metadata.labels||{},level=l[PSA+'warn']||l[PSA+'enforce'],spec=k.kind==='Pod'?o.spec:k.kind==='CronJob'?o.spec.jobTemplate?.spec?.template?.spec:o.spec?.template?.spec;
  if(system||!level||level==='privileged'||!spec?.containers||!['Pod','Deployment','ReplicaSet','StatefulSet','DaemonSet','Job','CronJob'].includes(k.kind))return;
  const bad=podSecurity(spec,level);if(bad.length)C.warn(`would violate PodSecurity "${level}:${l[PSA+(l[PSA+'warn']?'warn':'enforce')+'-version']||'latest'}": ${bad.join(', ')}`);
 }
 function namespaceLabels(o,old){
  const l=o.metadata.labels||{},was=old?.metadata.labels||{},bad=[];
  for(const mode of ['enforce','audit','warn'])if(l[PSA+mode]!==undefined&&!['privileged','baseline','restricted'].includes(l[PSA+mode]))bad.push(`metadata.labels[${PSA+mode}]: Invalid value: "${l[PSA+mode]}": must be one of privileged, baseline, restricted`);
  if(bad.length)throw invalid(byKind.Namespace,o.metadata.name,...bad);
  const level=l[PSA+'enforce'],rank=x=>['privileged','baseline','restricted'].indexOf(x||'privileged');
  if(!level||level===was[PSA+'enforce']||rank(level)<=rank(was[PSA+'enforce']))return;
  const groups=new Map();
  for(const p of C.list('Pod',o.metadata.name)){const why=podSecurity(p.spec,level).map(x=>x.replace(/ \(.*$/,'')).join(', ');if(why)groups.set(why,[...(groups.get(why)||[]),p.metadata.name])}
  if(!groups.size)return;
  C.warn(`existing pods in namespace "${o.metadata.name}" violate the new PodSecurity enforce level "${level}:${l[PSA+'enforce-version']||'latest'}"`);
  for(const [why,[first,...more]] of [...groups].sort((a,b)=>a[1][0]<b[1][0]?-1:1))C.warn(`${first}${more.length?` (and ${more.length} other pod${more.length>1?'s':''})`:''}: ${why}`);
 }
 /* admissão: LimitRange, ServiceAccount, Pod Security e cota, na ordem do API server */
 function admitPod(o){
  const ns=o.metadata.namespace,s=o.spec;
  set(s,'serviceAccountName','default');s.serviceAccount=s.serviceAccountName;
  const sa=raw('ServiceAccount',ns,s.serviceAccountName);
  if(!sa)throw new ApiError('Forbidden',`pods "${o.metadata.name||o.metadata.generateName}" is forbidden: error looking up service account ${ns}/${s.serviceAccountName}: serviceaccount "${s.serviceAccountName}" not found`);
  for(const l of all('LimitRange',ns))for(const r of l.spec.limits||[])if(r.type==='Container')for(const c of s.containers){
   for(const [n,v] of Object.entries(r.default||{})){set(c.resources,'limits',{});set(c.resources.limits,n,v)}
   for(const [n,v] of Object.entries(r.defaultRequest||r.default||{})){set(c.resources,'requests',{});set(c.resources.requests,n,v)}
   for(const [n,v] of Object.entries(r.max||{}))if(qty(c.resources.limits?.[n])>qty(v))throw new ApiError('Forbidden',`pods "${o.metadata.name}" is forbidden: maximum ${n} usage per Container is ${v}, but limit is ${c.resources.limits[n]}`);
  }
  const level=raw('Namespace','',ns)?.metadata.labels?.['pod-security.kubernetes.io/enforce'];
  const bad=level&&level!=='privileged'?podSecurity(s,level):[];
  if(bad.length)throw new ApiError('Forbidden',`pods "${o.metadata.name||o.metadata.generateName}" is forbidden: violates PodSecurity "${level}:${raw('Namespace','',ns).metadata.labels['pod-security.kubernetes.io/enforce-version']||'latest'}": ${bad.join(', ')}`);
  if((s.automountServiceAccountToken??sa.automountServiceAccountToken)!==false){
   const v='kube-api-access-'+rand(5);
   (s.volumes=s.volumes||[]).push({name:v,projected:{defaultMode:420,sources:[{serviceAccountToken:{expirationSeconds:3607,path:'token'}},{configMap:{items:[{key:'ca.crt',path:'ca.crt'}],name:'kube-root-ca.crt'}},{downwardAPI:{items:[{fieldRef:{apiVersion:'v1',fieldPath:'metadata.namespace'},path:'namespace'}]}}]}});
   for(const c of [...(s.initContainers||[]),...s.containers])(c.volumeMounts=c.volumeMounts||[]).push({mountPath:'/var/run/secrets/kubernetes.io/serviceaccount',name:v,readOnly:true});
  }
  set(s,'enableServiceLinks',true);set(s,'preemptionPolicy','PreemptLowerPriority');
  if(s.runtimeClassName&&!raw('RuntimeClass','',s.runtimeClassName))throw new ApiError('Forbidden',`pods "${o.metadata.name}" is forbidden: pod rejected: RuntimeClass "${s.runtimeClassName}" not found`);
  const pc=s.priorityClassName&&raw('PriorityClass','',s.priorityClassName);
  const core={'system-node-critical':2000001000,'system-cluster-critical':2000000000}[s.priorityClassName];
  if(s.priorityClassName&&!pc&&!core)throw new ApiError('Forbidden',`pods "${o.metadata.name}" is forbidden: no PriorityClass with name ${s.priorityClassName} was found`);
  set(s,'priority',pc?pc.value:core||0);
  s.tolerations=[...(s.tolerations||[]),...['not-ready','unreachable'].map(t=>({effect:'NoExecute',key:'node.kubernetes.io/'+t,operator:'Exists',tolerationSeconds:300})).filter(t=>!(s.tolerations||[]).some(x=>x.key===t.key))];
 }
 const total=(p,list,r)=>p.spec.containers.reduce((n,c)=>n+qty(c.resources?.[list]?.[r]),0);
 function use(name,pods,ns){
  if(name==='pods')return pods.length;
  const m=/^(requests|limits)\.(cpu|memory)$/.exec(name)||/^()(cpu|memory)$/.exec(name);
  if(m)return pods.reduce((n,p)=>n+total(p,m[1]||'requests',m[2]),0);
  const k=kindOf(name.replace(/^count\//,''));
  return k?all(k.kind,ns).length:0;
 }
 function quota(o,k){
  const ns=o.metadata.namespace;
  for(const q of all('ResourceQuota',ns)){
   const live=all('Pod',ns).filter(p=>!['Succeeded','Failed'].includes(p.status?.phase)),over=[],must=[];
   for(const [r,max] of Object.entries(q.spec.hard||{})){
    const res=/^(?:(requests|limits)\.)?(cpu|memory)$/.exec(r);
    if(k.kind==='Pod'&&res&&o.spec.containers.some(c=>c.resources?.[res[1]||'requests']?.[res[2]]===undefined)){must.push(r);continue}
    const cpu=/cpu$/.test(r),used=use(r,live,ns),want=k.kind==='Pod'?res?total(o,res[1]||'requests',res[2]):r==='pods'?1:0:kindOf(r.replace(/^count\//,''))===k?1:0;
    if(want&&used+want>qty(max)+1e-9)over.push([r,showQty(want,cpu),showQty(used,cpu),max]);
   }
   const who=`${k.full} "${o.metadata.name}" is forbidden: `;
   if(must.length)throw new ApiError('Forbidden',who+`failed quota: ${q.metadata.name}: must specify `+must.sort().map(r=>{const [,l='requests',x]=/^(?:(requests|limits)\.)?(cpu|memory)$/.exec(r);return `${r} for: ${o.spec.containers.filter(c=>c.resources?.[l]?.[x]===undefined).map(c=>c.name).join(',')}`}).join('; '));
   if(over.length){over.sort();const f=i=>over.map(x=>x[0]+'='+x[i]).join(',');throw new ApiError('Forbidden',who+`exceeded quota: ${q.metadata.name}, requested: ${f(1)}, used: ${f(2)}, limited: ${f(3)}`)}
  }
 }

 const GEN='deprecated.daemonset.template.generation';
 C.create=(input,{dry=false,system=false}={})=>{
  const o=clone(input),k=byKind[o.kind];
  if(k.crd&&!C.gatewayAPI)throw new ApiError('NotFound','the server could not find the requested resource');
  o.metadata=o.metadata||{};
  if(k.namespaced)set(o.metadata,'namespace','default');else delete o.metadata.namespace;
  if(o.metadata.generateName&&!o.metadata.name)o.metadata.name=o.metadata.generateName+rand(5);
  const m=o.metadata,ns=m.namespace;
  if(k.namespaced&&!raw('Namespace','',ns))throw new ApiError('NotFound',`namespaces "${ns}" not found`);
  if(m.name&&raw(k.kind,ns,m.name))throw new ApiError('AlreadyExists',`${k.full} "${m.name}" already exists`);
  if(k.kind==='Namespace')namespaceLabels(o);
  if(k.kind==='DaemonSet')m.annotations={...m.annotations,[GEN]:'1'};
  defaults(k,o);validate(k,o);if(k.kind!=='Pod')podWarning(o,k,system);
  const guard={PersistentVolumeClaim:'pvc',PersistentVolume:'pv'}[k.kind];if(guard)m.finalizers=[`kubernetes.io/${guard}-protection`];
  if(k.kind==='Pod'){admitPod(o);podWarning(o,k,system)}
  if(!system||k.kind==='Pod')quota(o,k);
  if(k.kind==='PersistentVolumeClaim'&&o.spec.storageClassName===undefined){const d=all('StorageClass').filter(isDefault)[0];if(d)o.spec.storageClassName=d.metadata.name}
  if(k.kind==='Service')allocate(o);
  if(k.kind==='Job'){const u=mint();o.metadata.uid=u;if(!o.spec.selector){o.spec.selector={matchLabels:{'batch.kubernetes.io/controller-uid':u}};const l=(o.spec.template.metadata.labels=o.spec.template.metadata.labels||{});Object.assign(l,{'batch.kubernetes.io/controller-uid':u,'batch.kubernetes.io/job-name':m.name,'controller-uid':u,'job-name':m.name});m.labels={...l,...m.labels}}}
  if(k.kind==='Namespace'){m.labels={'kubernetes.io/metadata.name':m.name,...m.labels}}
  set(m,'creationTimestamp',iso(now()));set(m,'uid',mint());m.resourceVersion=String(++rv);
  if(['Deployment','ReplicaSet','StatefulSet','DaemonSet','Ingress','NetworkPolicy','PodDisruptionBudget','Job','CronJob','Pod'].includes(k.kind)||k.crd)m.generation=1;
  if(dry){if(k.kind==='Pod')o.status={phase:'Pending',qosClass:qos(o.spec)};return o}
  store.set(key(k.kind,ns,m.name),o);seal(o);
  if(k.kind==='Namespace'){
   C.create({kind:'ServiceAccount',apiVersion:'v1',metadata:{name:'default',namespace:m.name}},{system:true});
   C.create({kind:'ConfigMap',apiVersion:'v1',metadata:{name:'kube-root-ca.crt',namespace:m.name,annotations:{'kubernetes.io/description':"Contains a CA bundle that can be used to verify the kube-apiserver when using internal endpoints such as the internal service IP or kubernetes.default.svc. No other usage is guaranteed across distributions of Kubernetes clusters."}},data:{'ca.crt':'-----BEGIN CERTIFICATE-----\n(simulated)\n-----END CERTIFICATE-----\n'}},{system:true});
  }
  if(k.kind==='Pod')o.status={phase:'Pending',qosClass:qos(o.spec)};
  if(k.kind==='CronJob')o.status={};
  if(!system)C.settle();
  return C.get(k.kind,ns,m.name)||clone(o);
 };
 const isDefault=sc=>sc.metadata.annotations?.['storageclass.kubernetes.io/is-default-class']==='true';
 const qos=s=>{const r=s.containers.flatMap(c=>['cpu','memory'].map(x=>[c.resources?.requests?.[x],c.resources?.limits?.[x]]));return r.every(([a,b])=>a&&b&&qty(a)===qty(b))?'Guaranteed':r.some(([a,b])=>a||b)?'Burstable':'BestEffort'};
 function allocate(o){
  const s=o.spec;
  if(s.type==='ExternalName')return;
  if(s.clusterIP===undefined||s.clusterIP==='')s.clusterIP=`10.96.${svcIp>>8&255}.${(svcIp+=7)&255||9}`;
  s.clusterIPs=[s.clusterIP];
  const taken=new Set(all('Service').flatMap(x=>x.metadata.uid===o.metadata.uid?[]:(x.spec.ports||[]).map(p=>p.nodePort)));
  (s.ports||[]).forEach((p,i)=>{
   if(s.type==='ClusterIP'){delete p.nodePort;return}
   if(p.nodePort&&taken.has(p.nodePort))throw invalid(byKind.Service,o.metadata.name,`spec.ports[${i}].nodePort: Invalid value: ${p.nodePort}: provided port is already allocated`);
   if(!p.nodePort){while(taken.has(nodePort))nodePort++;p.nodePort=nodePort;nodePort+=337}
  });
  if(s.type==='ClusterIP'){delete s.externalTrafficPolicy;delete s.allocateLoadBalancerNodePorts}
 }
 // Secret gravado com a criptografia ligada fica cifrado no etcd; o que já estava lá só muda quando é gravado de novo.
 const seal=o=>{if(o.kind==='Secret'){if(C.seal)C.sealed.set(o.metadata.uid,C.seal);else C.sealed.delete(o.metadata.uid)}};
 C.update=(input,{dry=false}={})=>{
  const o=clone(input),k=byKind[o.kind],m=o.metadata,old=raw(k.kind,m.namespace,m.name);
  if(!old)throw notFound(k,m.name);
  if(m.uid&&m.uid!==old.metadata.uid)throw new ApiError('Conflict',`Operation cannot be fulfilled on ${k.full} "${m.name}": Precondition failed: UID in precondition: ${m.uid}, UID in object meta: ${old.metadata.uid}`);
  Object.assign(m,{uid:old.metadata.uid,creationTimestamp:old.metadata.creationTimestamp});if(old.metadata.ownerReferences)m.ownerReferences=old.metadata.ownerReferences;
  o.status=clone(old.status);
  defaults(k,o);
  if(k.kind==='Namespace'){o.status=old.status;m.labels={...m.labels,'kubernetes.io/metadata.name':m.name}}
  if(k.kind==='Service'){if(o.spec.clusterIP===undefined)o.spec.clusterIP=old.spec.clusterIP;m.uid=old.metadata.uid}
  validate(k,o,old);if(k.kind==='Namespace')namespaceLabels(o,old);
  if(k.kind==='DaemonSet')m.annotations={...m.annotations,[GEN]:String(+old.metadata.annotations[GEN]+(same(sortKeys(old.spec.template),sortKeys(o.spec.template))?0:1))};
  if(k.kind==='Service')allocate(o);
  const strip=x=>{const c=clone(x);delete c.metadata.resourceVersion;delete c.metadata.generation;delete c.status;return c};
  const changed=!same(sortKeys(strip(old)),sortKeys(strip(o)));
  if(changed&&!same(sortKeys(old.spec),sortKeys(o.spec)))podWarning(o,k);
  if(!dry&&!changed)seal(old);
  if(dry||!changed)return{object:changed?o:clone(old),changed};
  m.resourceVersion=String(++rv);if(old.metadata.generation)m.generation=old.metadata.generation+(same(sortKeys(old.spec),sortKeys(o.spec))?0:1);
  store.set(key(k.kind,m.namespace,m.name),o);seal(o);
  if(k.kind==='Pod'){o.status={...old.status};delete o.status.started}
  C.settle();
  return{object:C.get(k.kind,m.namespace,m.name),changed};
 };
 /* PVC usado por um pod e PV ligado a um PVC não somem: ficam Terminating até serem liberados. */
 const inUse=o=>o.kind==='PersistentVolumeClaim'?all('Pod',o.metadata.namespace).some(p=>!['Succeeded','Failed'].includes(p.status?.phase)&&(p.spec.volumes||[]).some(v=>v.persistentVolumeClaim?.claimName===o.metadata.name)):o.kind==='PersistentVolume'?o.status?.phase==='Bound':false;
 C.remove=(kind,ns,name,{cascade=true}={})=>{
  const o=raw(kind,ns,name);if(!o)throw notFound(byKind[kind],name);
  if(inUse(o)){if(!o.metadata.deletionTimestamp){o.metadata.deletionTimestamp=iso(now());o.metadata.deletionGracePeriodSeconds=0;o.metadata.resourceVersion=String(++rv)}return clone(o)}
  store.delete(key(kind,ns,name));
  for(const x of [...store.values()])if(x.metadata.ownerReferences?.some(r=>r.uid===o.metadata.uid)){if(cascade)C.remove(x.kind,x.metadata.namespace,x.metadata.name);else delete x.metadata.ownerReferences}
  if(kind==='Namespace')for(const x of [...store.values()])if(x.metadata.namespace===name&&byKind[x.kind].namespaced)store.delete(key(x.kind,name,x.metadata.name));
  if(kind==='ServiceAccount'&&name==='default'&&raw('Namespace','',ns))C.create({kind:'ServiceAccount',apiVersion:'v1',metadata:{name:'default',namespace:ns}},{system:true});
  if(!quiet)C.settle();
  return clone(o);
 };
 const drop=o=>{store.delete(key(o.kind,o.metadata.namespace,o.metadata.name))};

 /* ---------- scheduler ---------- */
 const nodeReady=n=>C.hosts[n.metadata.name]?.kubelet!==false;
 const taintsOf=n=>[...(n.spec.taints||[])];
 const tolerates=(tols,t)=>(tols||[]).some(x=>(!x.effect||x.effect===t.effect)&&(!x.key&&x.operator==='Exists'||x.key===t.key&&(x.operator==='Exists'||(x.value||'')===(t.value||''))));
 const term=(t,n)=>(t.matchExpressions||[]).every(e=>expr(e,n.metadata.labels||{}))&&(t.matchFields||[]).every(e=>expr({...e,key:'n'},{n:n.metadata.name}));
 const assigned=name=>all('Pod').filter(x=>x.spec.nodeName===name&&!['Succeeded','Failed'].includes(x.status?.phase));
 const requests=(pods,r)=>pods.reduce((sum,p)=>sum+total(p,'requests',r),0);
 C.nodeRequests=(name,r)=>requests(assigned(name),r);
 const short=(p,n)=>{
  const here=assigned(n.metadata.name);
  return ['cpu','memory'].filter(r=>total(p,'requests',r)&&requests(here,r)+total(p,'requests',r)>qty(n.status.allocatable[r])+1e-9).map(r=>'Insufficient '+r);
 };
 function fits(p,n){
  const s=p.spec,labels=n.metadata.labels||{};
  if(n.spec.unschedulable&&!tolerates(s.tolerations,{key:'node.kubernetes.io/unschedulable',effect:'NoSchedule'}))return'node(s) were unschedulable';
  const taint=taintsOf(n).find(t=>t.effect!=='PreferNoSchedule'&&!tolerates(s.tolerations,t));
  if(taint)return'node(s) had untolerated taint(s)';
  const sel=s.nodeSelector||{},need=s.affinity?.nodeAffinity?.requiredDuringSchedulingIgnoredDuringExecution?.nodeSelectorTerms;
  if(Object.entries(sel).some(([k,v])=>labels[k]!==v)||need&&!need.some(t=>term(t,n)))return"node(s) didn't match Pod's node affinity/selector";
  const here=all('Pod').filter(x=>x.spec.nodeName===n.metadata.name&&!['Succeeded','Failed'].includes(x.status?.phase));
  for(const a of s.affinity?.podAntiAffinity?.requiredDuringSchedulingIgnoredDuringExecution||[]){
   const zone=labels[a.topologyKey],peers=all('Pod',p.metadata.namespace).filter(x=>x!==p&&x.spec.nodeName&&matches(a.labelSelector,x.metadata.labels)&&raw('Node','',x.spec.nodeName)?.metadata.labels?.[a.topologyKey]===zone);
   if(peers.length)return"node(s) didn't match pod anti-affinity rules";
  }
  const lack=short(p,n);if(lack.length)return lack[0];
  return null;
 }
 function schedule(p){
  if(C.off.scheduler&&(p.spec.schedulerName||'default-scheduler')==='default-scheduler')return false;   // sem scheduler ninguém escolhe o node, e não há evento
  const nodes=all('Node');
  for(const v of p.spec.volumes||[])if(v.persistentVolumeClaim){
   const c=raw('PersistentVolumeClaim',p.metadata.namespace,v.persistentVolumeClaim.claimName);
   if(!c)return unsched(p,`0/${nodes.length} nodes are available: persistentvolumeclaim "${v.persistentVolumeClaim.claimName}" not found. not found`);
   if(!c.spec.volumeName){const sc=raw('StorageClass','',c.spec.storageClassName);if(sc?.volumeBindingMode==='WaitForFirstConsumer'){c.selected=true;bindClaims();if(c.spec.volumeName)continue}
    return unsched(p,`0/${nodes.length} nodes are available: `+(sc?.volumeBindingMode==='WaitForFirstConsumer'?"node(s) didn't find available persistent volumes to bind.":'pod has unbound immediate PersistentVolumeClaims.')+' not found')}
  }
  // Um motivo por node, menos na falta de recurso, que lista todos. hope: nodes em que tirar outros pods poderia ajudar.
  const why={},ok=[];let hope=0;
  for(const n of nodes){
   const r=nodeReady(n)?fits(p,n):'node(s) had untolerated taint(s)';if(!r){ok.push(n);continue}
   const lack=/^Insufficient/.test(r)?short(p,n):[r];for(const x of lack)why[x]=(why[x]||0)+1;
   if(/anti-affinity/.test(r)||/^Insufficient/.test(r)&&['cpu','memory'].every(x=>total(p,'requests',x)<=qty(n.status.allocatable[x])))hope++;
  }
  if(!ok.length){
   const tell=(n,t)=>n?[n+' '+t]:[];
   return unsched(p,`0/${nodes.length} nodes are available: ${Object.entries(why).map(([r,n])=>n+' '+r).sort().join(', ')}. preemption: 0/${nodes.length} nodes are available: ${[...tell(nodes.length-hope,'Preemption is not helpful for scheduling'),...tell(hope,'No preemption victims found for incoming pod')].sort().join(', ')}.`);
  }
  const load=n=>all('Pod').filter(x=>x.spec.nodeName===n.metadata.name).length,mine=n=>all('Pod').filter(x=>x.spec.nodeName===n.metadata.name&&x.metadata.ownerReferences?.[0]?.uid===p.metadata.ownerReferences?.[0]?.uid&&p.metadata.ownerReferences).length;
  ok.sort((a,b)=>mine(a)-mine(b)||load(a)-load(b)||(a.metadata.name<b.metadata.name?-1:1));
  p.spec.nodeName=ok[0].metadata.name;
  p.status.conditions=[];
  C.event(p,'Normal','Scheduled',`Successfully assigned ${p.metadata.namespace}/${p.metadata.name} to ${p.spec.nodeName}`,'default-scheduler');
  return true;
 }
 function unsched(p,text){
  p.status={phase:'Pending',qosClass:qos(p.spec),conditions:[{type:'PodScheduled',status:'False',reason:'Unschedulable',message:text}]};
  C.event(p,'Warning','FailedScheduling',text,'default-scheduler');
  return false;
 }

 /* ---------- kubelet ---------- */
 const app=ref=>{const {repo,tag,digest}=image(ref),own=C.images[repo],known=own||IMAGES[repo];return{...known,repo,tag,pull:digest?true:own?(own.tags?own.tags.includes(tag):true):known?.ok?known.ok(tag):true}};
 function envOf(p,c){
  const ns=p.metadata.namespace,vars={},missing=[];
  const take=(kind,ref,k)=>{const o=raw(kind,ns,ref.name);if(!o){if(!ref.optional)missing.push(`${kind.toLowerCase()} "${ref.name}" not found`);return}
   if(k===undefined)return o.data||{};if(o.data?.[k]===undefined){if(!ref.optional)missing.push(`couldn't find key ${k} in ${kind} ${ns}/${ref.name}`);return}
   return kind==='Secret'?LAB.unb64(o.data[k]):o.data[k]};
  for(const f of c.envFrom||[])for(const [t,kind] of [['configMapRef','ConfigMap'],['secretRef','Secret']])if(f[t])for(const [a,b] of Object.entries(take(kind,f[t])||{}))vars[(f.prefix||'')+a]=kind==='Secret'?LAB.unb64(b):b;
  for(const e of c.env||[]){const v=e.valueFrom;
   if(!v)vars[e.name]=e.value??'';
   else if(v.configMapKeyRef)vars[e.name]=take('ConfigMap',v.configMapKeyRef,v.configMapKeyRef.key);
   else if(v.secretKeyRef)vars[e.name]=take('Secret',v.secretKeyRef,v.secretKeyRef.key);
   else if(v.fieldRef)vars[e.name]={'metadata.name':p.metadata.name,'metadata.namespace':ns,'spec.nodeName':p.spec.nodeName,'status.podIP':p.status?.podIP}[v.fieldRef.fieldPath]||'';
  }
  return{vars,missing};
 }
 C.env=(p,c)=>envOf(p,c).vars;

 /* ---------- CoreDNS ---------- */
 // O Corefile em uso em cada pod: quem já roda continua com o último válido, e quem nasce lê o do ConfigMap.
 const zones={},DNS='registry.k8s.io/coredns/coredns';
 /** O Corefile do container: o texto, null se o ConfigMap não o tem e undefined se o pod não monta um ConfigMap. */
 function corefile(p,c){
  const at=(c.args||[])[(c.args||[]).indexOf('-conf')+1]||'',m=(c.volumeMounts||[]).find(x=>at.startsWith(x.mountPath.replace(/\/$/,'')+'/')),v=m&&(p.spec.volumes||[]).find(x=>x.name===m.name)?.configMap;
  if(!v)return undefined;
  const leaf=at.slice(m.mountPath.replace(/\/$/,'').length+1),key=v.items?v.items.find(i=>i.path===leaf)?.key:leaf;
  return raw('ConfigMap',p.metadata.namespace,v.name)?.data?.[key]??null;
 }
 function dnsServer(p,c,crash){
  const text=corefile(p,c),id=p.metadata.uid,old=zones[id];
  if(text===undefined)return null;
  const bad=text===null?null:LAB.corefile(text).error,first=['maxprocs: Leaving GOMAXPROCS=4: CPU quota undefined'],on=['.:53','[INFO] plugin/reload: Running configuration SHA512 = '+code2(text||'',128),'CoreDNS-'+image(c.image).tag.replace(/^v/,''),'linux/amd64, go1.26.5, 424d125'];
  if(!old){if(bad)return crash(1,[...first,bad]);if(text===null)return null;zones[id]={text,log:[...first,...on]}}
  else if(text!==null&&text!==old.text&&text!==old.tried&&/^\s*reload\b/m.test(old.text)){
   old.tried=text;old.log.push('[INFO] Reloading');
   if(bad)old.log.push('[ERROR] Restart failed: '+bad,'[ERROR] plugin/reload: Corefile changed but reload failed: starting with listener file descriptors: '+bad);
   else{old.text=text;old.log.push(...on.slice(1,2),'[INFO] Reloading complete')}
  }
  return{running:true,ready:true,log:zones[id].log,events:[]};
 }
 /** O DNS do cluster agora: null se nenhum pod responde; senão, as zonas do plugin kubernetes de quem responde. */
 C.dns=()=>{
  const s=raw('Service','kube-system','kube-dns');if(!s)return null;
  const up=all('EndpointSlice').filter(e=>e.metadata.namespace==='kube-system'&&e.metadata.labels['kubernetes.io/service-name']==='kube-dns').flatMap(e=>e.endpoints||[]).find(e=>e.conditions?.ready);
  if(!up)return null;
  const p=raw('Pod','kube-system',up.targetRef.name);
  return zones[p?.metadata.uid]?LAB.corefile(zones[p.metadata.uid].text).zones:['cluster.local'];
 };
 function mountProblem(p){
  const ns=p.metadata.namespace;
  for(const v of p.spec.volumes||[]){
   const ref=v.configMap?['ConfigMap',v.configMap.name,v.configMap]:v.secret?['Secret',v.secret.secretName,v.secret]:null;
   if(!ref||ref[2].optional)continue;
   const o=raw(ref[0],ns,ref[1]);
   if(!o)return`MountVolume.SetUp failed for volume "${v.name}" : ${ref[0].toLowerCase()} "${ref[1]}" not found`;
   const lost=(ref[2].items||[]).find(i=>o.data?.[i.key]===undefined);
   if(lost)return`MountVolume.SetUp failed for volume "${v.name}" : references non-existent ${ref[0]==='Secret'?'secret':'config'} key: ${lost.key}`;
  }
  return null;
 }
 const writable=(p,c,path)=>(c.volumeMounts||[]).some(m=>!m.readOnly&&(path===m.mountPath||path.startsWith(m.mountPath.replace(/\/$/,'')+'/')||(m.mountPath==='/run'&&path.startsWith('/var/run'))));
 /** Estado de um container agora: esperando, rodando ou terminado. */
 function state(p,c,init){
  const a=app(c.image),sc={...p.spec.securityContext,...c.securityContext},id=p.metadata.uid+c.name;
  if(!a.pull)return{waiting:'ImagePullBackOff',message:`Back-off pulling image "${c.image}"`,ready:false,events:[['Normal','Pulling',`Pulling image "${c.image}"`],['Warning','Failed',`Failed to pull image "${c.image}": rpc error: code = NotFound desc = failed to pull and unpack image "${full(c.image)}": failed to resolve image: ${full(c.image)}: not found`],['Warning','Failed','Error: ErrImagePull'],['Normal','BackOff',`Back-off pulling image "${c.image}"`],['Warning','Failed','Error: ImagePullBackOff']]};
  const env=envOf(p,c);
  if(env.missing.length)return{waiting:'CreateContainerConfigError',message:env.missing[0],ready:false,events:[['Warning','Failed','Error: '+env.missing[0]]]};
  if(sc.runAsNonRoot&&!(sc.runAsUser>0)&&(sc.runAsUser===0||a.root))return{waiting:'CreateContainerConfigError',message:sc.runAsUser===0?"container's runAsUser breaks non-root policy":'container has runAsNonRoot and image will run as root',ready:false,events:[['Warning','Failed',sc.runAsUser===0?"Error: container's runAsUser breaks non-root policy":`Error: container has runAsNonRoot and image will run as root`]]};
  const crash=(exit,log,reason='Error')=>p.spec.restartPolicy==='Always'||p.spec.restartPolicy==='OnFailure'&&exit?{waiting:'CrashLoopBackOff',message:`back-off restarting failed container ${c.name} in pod ${p.metadata.name}_${p.metadata.namespace}(${p.metadata.uid})`,ready:false,crash:true,exit,reason,log}:{done:true,exit,reason:exit?reason:'Completed',log,ready:false};
  if(a.repo===DNS&&!c.command?.length){const r=dnsServer(p,c,crash);if(r)return r}
  const proc=process(c,a);
  if(proc.missing)return{waiting:'RunContainerError',message:`failed to create containerd task: exec: "${proc.missing}": executable file not found in $PATH`,ready:false,crash:true,exit:128,reason:'StartError',log:[]};
  const lack=(a.env||[]).find(n=>!env.vars[n]);
  if(proc.run&&!c.command?.length&&lack)return crash(1,a.fail||[`${lack} is not set`]);
  if(sc.readOnlyRootFilesystem&&proc.run&&!c.command?.length){const lock=(a.writes||[]).find(w=>!writable(p,c,w));if(lock)return crash(1,a.log==='nginx'?[`nginx: [emerg] mkdir() "${lock}/client_temp" failed (30: Read-only file system)`]:[`cannot write to ${lock}: Read-only file system`])}
  const memory=C.memoryForPod?.(p,c)??C.imageMemory?.[a.repo]??a.memory;
  if(memory&&qty(c.resources?.limits?.memory)&&qty(c.resources.limits.memory)<qty(memory))return crash(137,proc.log||a.lines||[],'OOMKilled');
  if(!proc.run)return crash(proc.exit,proc.log);
  const log=[...(proc.log||[]),...(typeof a.lines==='function'?a.lines(env.vars):a.lines||[]),...(a.log==='nginx'&&!c.command?.length?['/docker-entrypoint.sh: Configuration complete; ready for start up']:[])];
  const live=c.livenessProbe&&probe(p,c,c.livenessProbe,a),up=c.startupProbe&&probe(p,c,c.startupProbe,a),rd=c.readinessProbe&&probe(p,c,c.readinessProbe,a);
  if(up||live)return{running:true,ready:false,killed:true,log,events:[['Warning','Unhealthy',`${up?'Startup':'Liveness'} probe failed: ${up||live}`],['Normal','Killing',`Container ${c.name} failed ${up?'startup':'liveness'} probe, will be restarted`]]};
  return{running:true,ready:!rd,log,events:rd?[['Warning','Unhealthy','Readiness probe failed: '+rd]]:[]};
 }
 const full=ref=>{const {repo,tag,digest}=image(ref);return(/^[^/]+[.:]/.test(repo)?repo:'docker.io/'+(repo.includes('/')?repo:'library/'+repo))+(digest?'@'+digest:':'+tag)};
 const portOf=(c,v)=>typeof v==='number'||/^\d+$/.test(v)?+v:(c.ports||[]).find(x=>x.name===v)?.containerPort;
 const listens=(c,a,port)=>c.command?.length&&a.shell?(c.ports||[]).some(x=>x.containerPort===port):a.port?a.port===port:(c.ports||[]).some(x=>x.containerPort===port);
 function probe(p,c,pr,a){
  if(pr.exec)return pr.exec.command?.join(' ')==='false'?'':null;
  const act=pr.httpGet||pr.tcpSocket||pr.grpc;if(!act)return null;
  const port=portOf(c,act.port),ip=p.status?.podIP||'10.244.1.2';
  if(!listens(c,a,port))return pr.httpGet?`Get "http://${ip}:${port}${act.path}": dial tcp ${ip}:${port}: connect: connection refused`:`dial tcp ${ip}:${port}: connect: connection refused`;
  if(pr.httpGet&&(a.paths||(a.port&&['nginx','httpd'].includes(a.log)?['/','/index.html']:null))&&!(a.paths||['/','/index.html']).includes(act.path))return'HTTP probe failed with statuscode: 404';
  return null;
 }
 C.podIP=(node)=>{const i=all('Node').findIndex(n=>n.metadata.name===node);let n=ips[i]||1;const used=new Set(all('Pod').map(p=>p.status?.podIP));do n=n>=254?2:n+1;while(used.has(`10.244.${i}.${n}`));ips[i]=n;return`10.244.${i}.${n}`};
 function run(p){
  const n=raw('Node','',p.spec.nodeName),t=iso(now());
  if(!n)return;
  if(!nodeReady(n)){if(!p.status.started)p.status={phase:'Pending',qosClass:qos(p.spec),conditions:[{type:'PodScheduled',status:'True'}]};return}
  const st=p.status,was=JSON.stringify([st.containerStatuses,st.phase]);
  set(st,'startTime',t);st.hostIP=n.status.addresses.find(x=>x.type==='InternalIP').address;st.hostIPs=[{ip:st.hostIP}];
  const down=p.metadata.namespace==='kube-system'&&C.statics[p.metadata.name]?.why;
  if(down){st.phase=down==='ImagePullBackOff'?'Pending':'Running';st.podIP=st.hostIP;st.podIPs=[{ip:st.hostIP}];st.containerStatuses=p.spec.containers.map(c=>({image:c.image,imageID:'',lastState:down==='CrashLoopBackOff'?{terminated:{exitCode:1,reason:'Error',startedAt:t,finishedAt:t}}:{},name:c.name,ready:false,restartCount:down==='CrashLoopBackOff'?3:0,started:false,state:{waiting:{reason:down,message:down==='CrashLoopBackOff'?'back-off 40s restarting failed container':`Back-off pulling image "${c.image}"`}}}));st.conditions=['PodReadyToStartContainers','Initialized','Ready','ContainersReady','PodScheduled'].map(type=>({type,status:/Ready$/.test(type)?'False':'True'}));return}
  const problem=mountProblem(p),spec=p.spec;
  if(!problem&&!st.podIP)st.podIP=spec.hostNetwork?st.hostIP:C.podIP(p.spec.nodeName);
  if(st.podIP)st.podIPs=[{ip:st.podIP}];
  const prev=Object.fromEntries([...(st.containerStatuses||[]),...(st.initContainerStatuses||[])].map(x=>[x.name,x]));
  const make=(c,s)=>{
   const old=prev[c.name],base={image:c.image,imageID:'',lastState:old?.lastState||{},name:c.name,ready:s.ready&&true||false,restartCount:old?.restartCount||0,started:!!s.running};
   const began=old?.state?.running?.startedAt||t;
   if(s.waiting)base.state={waiting:{message:s.message,reason:s.waiting}};
   else if(s.running){base.state={running:{startedAt:began}};base.containerID='containerd://'+code2(p.metadata.uid+c.name,64);base.imageID=full(c.image).replace(/:[^:/]+$/,'')+'@sha256:'+code2(c.image,64)}
   else base.state={terminated:{exitCode:s.exit,reason:s.reason,startedAt:began,finishedAt:t}};
   if(s.crash||s.killed){
    // O intervalo dobra a cada queda (10 s, 20 s, 40 s…), até cinco minutos.
    const since=(now()-Date.parse(st.startTime))/1000;let n=1,wait=10,sum=12;while(sum<since&&n<200){n++;wait=Math.min(300,wait*2);sum+=wait}
    base.restartCount=n;base.lastState={terminated:{exitCode:s.killed?0:s.exit,reason:s.killed?'Completed':s.reason,startedAt:st.startTime,finishedAt:t}};
   }
   return base;
  };
  if(problem){
   const wait=c=>({image:c.image,imageID:'',lastState:{},name:c.name,ready:false,restartCount:0,started:false,state:{waiting:{reason:'ContainerCreating'}}});
   st.containerStatuses=spec.containers.map(wait);if(spec.initContainers)st.initContainerStatuses=spec.initContainers.map(wait);
   st.phase='Pending';C.event(p,'Warning','FailedMount',problem,'kubelet');
  }else{
   let blocked=null;const inits=[];
   for(const c of spec.initContainers||[]){
    const side=c.restartPolicy==='Always',s=blocked?{waiting:'PodInitializing',ready:false}:state(p,{...c},!side);
    if(!blocked&&!side){if(s.running){blocked='running'}else if(!(s.done&&s.exit===0)&&!(s.crash&&s.exit===0))blocked='fail';if(s.crash&&s.exit===0){delete s.crash;delete s.waiting;s.done=true;s.reason='Completed';s.exit=0}}
    if(s.done&&s.exit===0)s.ready=true;
    inits.push([c,s]);
   }
   if(inits.length)st.initContainerStatuses=inits.map(([c,s])=>make(c,s));
   const list=spec.containers.map(c=>[c,blocked?{waiting:'PodInitializing',ready:false}:state(p,c)]);
   st.containerStatuses=list.map(([c,s])=>make(c,s));
   const states=list.map(x=>x[1]);
   st.phase=blocked||states.some(s=>s.waiting&&!s.crash)?'Pending':states.every(s=>s.done)?(states.every(s=>s.exit===0)?'Succeeded':'Failed'):'Running';
   for(const [c,s] of [...inits,...list]){
    C.log[p.metadata.uid+'/'+c.name]=s.log||[];
    if(!s.waiting||s.crash){C.event(p,'Normal','Pulled',c.imagePullPolicy==='Always'?`Successfully pulled image "${c.image}"`:`Container image "${c.image}" already present on machine`,'kubelet');C.event(p,'Normal','Created','Container created','kubelet');C.event(p,'Normal','Started','Container started','kubelet')}
    for(const [type,reason,message] of s.events||[])C.event(p,type,reason,message,'kubelet');
    if(s.crash)C.event(p,'Warning','BackOff',`Back-off restarting failed container ${c.name} in pod ${p.metadata.name}_${p.metadata.namespace}(${p.metadata.uid})`,'kubelet');
   }
  }
  st.started=true;
  const ready=st.phase==='Running'&&st.containerStatuses.every(x=>x.ready),old=Object.fromEntries((st.conditions||[]).map(c=>[c.type,c]));
  const cond=(type,ok,reason)=>({...(ok?{}:{reason}),lastTransitionTime:old[type]?.status===(ok?'True':'False')?old[type].lastTransitionTime:t,status:ok?'True':'False',type});
  const names=st.containerStatuses.filter(x=>!x.ready).map(x=>x.name).join(' ');
  st.conditions=[cond('PodReadyToStartContainers',!problem),cond('Initialized',!(spec.initContainers||[]).length||st.phase!=='Pending'||(st.initContainerStatuses||[]).every(x=>x.ready),'ContainersNotInitialized'),{...cond('Ready',ready,st.phase==='Succeeded'?'PodCompleted':'ContainersNotReady'),...(ready||st.phase==='Succeeded'?{}:{message:`containers with unready status: [${names}]`})},{...cond('ContainersReady',ready,st.phase==='Succeeded'?'PodCompleted':'ContainersNotReady'),...(ready||st.phase==='Succeeded'?{}:{message:`containers with unready status: [${names}]`})},cond('PodScheduled',true)];
  if(was!==JSON.stringify([st.containerStatuses,st.phase]))touched=true;
 }
 let touched=false;

 /* ---------- controllers ---------- */
 const podReady=p=>p.status?.conditions?.some(c=>c.type==='Ready'&&c.status==='True');
 C.podReady=podReady;
 const spawn=(o,kind,template,name)=>{
  const pod={apiVersion:'v1',kind:'Pod',metadata:{...clone(template.metadata),...(name?{name}:{generateName:o.metadata.name+'-',name:o.metadata.name+'-'+rand(5)}),namespace:o.metadata.namespace,ownerReferences:[owner(o,kind)]},spec:clone(template.spec)};
  if(name)delete pod.metadata.generateName;
  try{const p=C.create(pod,{system:true});if(kind!=='Job')C.event(o,'Normal','SuccessfulCreate',kind==='StatefulSet'?`Create Pod ${p.metadata.name} in StatefulSet ${o.metadata.name} successful`:`Created pod: ${p.metadata.name}`,{ReplicaSet:'replicaset-controller',StatefulSet:'statefulset-controller',DaemonSet:'daemonset-controller'}[kind]);else C.event(o,'Normal','SuccessfulCreate',`Created pod: ${p.metadata.name}`,'job-controller');return true}
  catch(e){if(!(e instanceof ApiError))throw e;C.event(o,'Warning','FailedCreate','Error creating: '+e.message,{ReplicaSet:'replicaset-controller',StatefulSet:'statefulset-controller',DaemonSet:'daemonset-controller',Job:'job-controller'}[kind]);o.status={...o.status,failed:e.message};return false}
 };
 const active=p=>!['Succeeded','Failed'].includes(p.status?.phase);
 function replicaSet(o){
  const pods=owned('Pod',o).filter(active),want=o.spec.replicas;let n=pods.length;
  // Um pod solto com o mesmo rótulo é adotado, como no controller real.
  if(n<want)for(const p of all('Pod',o.metadata.namespace))if(n<want&&!p.metadata.ownerReferences&&matches(o.spec.selector,p.metadata.labels)&&active(p)){p.metadata.ownerReferences=[owner(o,'ReplicaSet')];n++}
  delete o.status?.failed;
  while(n<want){if(!spawn(o,'ReplicaSet',o.spec.template))break;n++}
  if(n>want){
   const rank=p=>(p.spec.nodeName?1:0)*4+(p.status.phase==='Running'?1:0)*2+(podReady(p)?1:0);
   pods.sort((a,b)=>rank(a)-rank(b)||(a.metadata.creationTimestamp<b.metadata.creationTimestamp?1:-1));
   for(const p of pods.slice(0,n-want)){drop(p);C.event(o,'Normal','SuccessfulDelete',`Deleted pod: ${p.metadata.name}`,'replicaset-controller')}
  }
  const live=owned('Pod',o).filter(active),ok=live.filter(podReady).length,failed=o.status?.failed;
  o.status={...(ok?{availableReplicas:ok}:{}),...(failed?{conditions:[{lastTransitionTime:iso(now()),message:failed,reason:'FailedCreate',status:'True',type:'ReplicaFailure'}]}:{}),...(live.length?{fullyLabeledReplicas:live.length}:{}),observedGeneration:o.metadata.generation,...(ok?{readyReplicas:ok}:{}),replicas:live.length};
 }
 const share=(v,n,up)=>typeof v==='string'&&v.endsWith('%')?Math[up?'ceil':'floor'](parseInt(v)*n/100):+v;
 C.revision=o=>+(o.metadata.annotations?.['deployment.kubernetes.io/revision']||0);
 const bare=t=>{const c=clone(t);if(c.metadata?.labels)delete c.metadata.labels['pod-template-hash'];return JSON.stringify(sortKeys(c))};
 function deployment(o){
  const sets=()=>owned('ReplicaSet',o),same=sets().find(r=>bare(r.spec.template)===bare(o.spec.template)),want=o.spec.replicas;
  let cur=same;
  const top=Math.max(0,...sets().map(C.revision));
  if(!cur){
   if(o.spec.paused)cur=sets().sort((a,b)=>C.revision(b)-C.revision(a))[0];
   if(!cur){
    const h=code(bare(o.spec.template)+o.metadata.name,10),labels={...o.spec.template.metadata?.labels,'pod-template-hash':h},template=clone(o.spec.template);template.metadata={...template.metadata,labels};
    C.create({apiVersion:'apps/v1',kind:'ReplicaSet',metadata:{name:o.metadata.name+'-'+h,namespace:o.metadata.namespace,labels,annotations:{...note(o),'deployment.kubernetes.io/desired-replicas':String(want),'deployment.kubernetes.io/max-replicas':String(want+share(o.spec.strategy.rollingUpdate?.maxSurge??0,want,true)),'deployment.kubernetes.io/revision':String(top+1)},ownerReferences:[owner(o,'Deployment')]},spec:{replicas:0,selector:{matchLabels:{...o.spec.selector.matchLabels,'pod-template-hash':h}},template}},{system:true});
    cur=sets().find(r=>r.metadata.name===o.metadata.name+'-'+h);
   }
  }else if(C.revision(cur)<top)cur.metadata.annotations['deployment.kubernetes.io/revision']=String(top+1);
  // As anotações do Deployment (como a causa da mudança) vão para o ReplicaSet atual; nenhuma é tirada dele.
  if(same)Object.assign(cur.metadata.annotations,note(o));
  (o.metadata.annotations=o.metadata.annotations||{})['deployment.kubernetes.io/revision']=String(C.revision(cur));
  const scale=(r,n)=>{const from=r.spec.replicas;if(from===n)return;r.spec.replicas=n;replicaSet(r);pump();replicaSet(r);C.event(o,'Normal','ScalingReplicaSet',`Scaled ${n>from?'up':'down'} replica set ${r.metadata.name} from ${from} to ${n}`,'deployment-controller')};
  const olds=()=>sets().filter(r=>r!==cur&&r.spec.replicas>0),ready=r=>owned('Pod',r).filter(podReady).length,count=()=>sets().reduce((n,r)=>n+r.spec.replicas,0);
  if(o.spec.strategy.type==='Recreate'){for(const r of olds())scale(r,0);scale(cur,want)}
  else{
   let surge=share(o.spec.strategy.rollingUpdate.maxSurge,want,true),down=share(o.spec.strategy.rollingUpdate.maxUnavailable,want,false);
   if(!surge&&!down)down=1;
   if(!olds().length)scale(cur,want);
   for(let i=0;i<200&&(olds().length||cur.spec.replicas!==want);i++){
    const before=JSON.stringify(sets().map(r=>r.spec.replicas));
    const room=want+surge-count();
    if(cur.spec.replicas>want)scale(cur,want);else if(room>0&&cur.spec.replicas<want)scale(cur,Math.min(want,cur.spec.replicas+room));
    pump();
    // Tira primeiro os antigos que já não funcionam; depois, só o que o maxUnavailable permite.
    let spare=count()-(want-down)-(cur.spec.replicas-ready(cur));
    for(const r of olds()){const sick=Math.min(r.spec.replicas-ready(r),Math.max(0,spare));if(sick>0){scale(r,r.spec.replicas-sick);spare-=sick}}
    let extra=sets().reduce((n,r)=>n+ready(r),0)-(want-down);
    for(const r of olds())if(extra>0){const cut=Math.min(extra,r.spec.replicas);scale(r,r.spec.replicas-cut);extra-=cut}
    if(before===JSON.stringify(sets().map(r=>r.spec.replicas)))break;
   }
  }
  const all_=sets().filter(r=>r.spec.replicas||r===cur),sum=f=>all_.reduce((n,r)=>n+(r.status?.[f]||0),0);
  for(const r of all_)replicaSet(r);
  const replicas=sum('replicas'),avail=sum('availableReplicas'),updated=cur.status.replicas,least=want-(o.spec.strategy.type==='Recreate'?0:share(o.spec.strategy.rollingUpdate.maxUnavailable,want,false)),done=updated===want&&replicas===want&&avail===want,fail=cur.status.conditions?.[0];
  const old=Object.fromEntries((o.status?.conditions||[]).map(c=>[c.type,c])),t=iso(now()),started=done?null:old.Progressing&&old.Progressing.reason!=='NewReplicaSetAvailable'&&old.Progressing.rs===cur.metadata.name?old.Progressing.lastUpdateTime:t;
  const late=!done&&!o.spec.paused&&now()-Date.parse(started)>o.spec.progressDeadlineSeconds*1000;
  const cond=(type,status,reason,message)=>({lastTransitionTime:old[type]?.status===status?old[type].lastTransitionTime:t,lastUpdateTime:type==='Progressing'&&started||(old[type]?.reason===reason?old[type].lastUpdateTime:t),message,reason,status,type});
  const progress=o.spec.paused&&!done?cond('Progressing','Unknown','DeploymentPaused','Deployment is paused'):done?cond('Progressing','True','NewReplicaSetAvailable',`ReplicaSet "${cur.metadata.name}" has successfully progressed.`):late?cond('Progressing','False','ProgressDeadlineExceeded',`ReplicaSet "${cur.metadata.name}" has timed out progressing.`):cond('Progressing','True','ReplicaSetUpdated',`ReplicaSet "${cur.metadata.name}" is progressing.`);
  Object.defineProperty(progress,'rs',{value:cur.metadata.name});
  o.status={...(avail?{availableReplicas:avail}:{}),conditions:[avail>=least?cond('Available','True','MinimumReplicasAvailable','Deployment has minimum availability.'):cond('Available','False','MinimumReplicasUnavailable','Deployment does not have minimum availability.'),progress,...(fail?[{...fail,lastUpdateTime:t}]:[])],observedGeneration:o.metadata.generation,...(sum('readyReplicas')?{readyReplicas:sum('readyReplicas')}:{}),...(replicas?{replicas}:{}),terminatingReplicas:0,...(replicas-avail>0||want-avail>0?{unavailableReplicas:Math.max(replicas,want)-avail}:{}),...(updated?{updatedReplicas:updated}:{})};
 }
 const note=o=>Object.fromEntries(Object.entries(o.metadata.annotations||{}).filter(([k])=>k!=='kubectl.kubernetes.io/last-applied-configuration'&&k!=='deployment.kubernetes.io/revision'));
 C.current=o=>{const sets=owned('ReplicaSet',o);return clone(sets.find(r=>C.revision(r)===C.revision(o)))};
 C.sets=o=>clone(owned('ReplicaSet',o)).sort((a,b)=>C.revision(a)-C.revision(b));
 C.owned=(kind,o)=>clone(owned(kind,o));
 function statefulSet(o){
  const h=code(bare(o.spec.template)+o.metadata.name,10),label='controller-revision-hash',rev=o.metadata.name+'-'+h;
  const template=clone(o.spec.template);template.metadata.labels={...template.metadata.labels};
  for(const p of owned('Pod',o))if(+p.metadata.name.slice(o.metadata.name.length+1)>=o.spec.replicas||p.metadata.labels[label]!==rev)drop(p);
  for(let i=0;i<o.spec.replicas;i++){
   const name=o.metadata.name+'-'+i;
   if(!raw('Pod',o.metadata.namespace,name)){
    const t=clone(template);t.metadata.labels={...t.metadata.labels,'apps.kubernetes.io/pod-index':String(i),[label]:rev,'statefulset.kubernetes.io/pod-name':name};t.spec.hostname=name;if(o.spec.serviceName)t.spec.subdomain=o.spec.serviceName;
    for(const c of o.spec.volumeClaimTemplates||[]){
     const claim=c.metadata.name+'-'+name;
     if(!raw('PersistentVolumeClaim',o.metadata.namespace,claim))C.create({apiVersion:'v1',kind:'PersistentVolumeClaim',metadata:{name:claim,namespace:o.metadata.namespace,labels:clone(o.spec.selector.matchLabels)},spec:clone(c.spec)},{system:true});
     (t.spec.volumes=t.spec.volumes||[]).push({name:c.metadata.name,persistentVolumeClaim:{claimName:claim}});
    }
    bindClaims();
    if(!spawn(o,'StatefulSet',t,name))break;
    pump();
   }
   if(o.spec.podManagementPolicy==='OrderedReady'&&!podReady(raw('Pod',o.metadata.namespace,name)))break;
  }
  const pods=owned('Pod',o),ok=pods.filter(podReady).length;
  o.status={availableReplicas:ok,collisionCount:0,currentReplicas:pods.length,currentRevision:rev,observedGeneration:o.metadata.generation,...(ok?{readyReplicas:ok}:{}),replicas:pods.length,updateRevision:rev,updatedReplicas:pods.length};
 }
 function daemonSet(o){
  const h=code(bare(o.spec.template)+o.metadata.name,10),template=clone(o.spec.template);template.metadata.labels={...template.metadata.labels,'controller-revision-hash':h,'pod-template-generation':String(o.metadata.generation)};
  template.spec.tolerations=[...(template.spec.tolerations||[]),...[['not-ready','NoExecute'],['unreachable','NoExecute'],['disk-pressure','NoSchedule'],['memory-pressure','NoSchedule'],['pid-pressure','NoSchedule'],['unschedulable','NoSchedule']].map(([k,effect])=>({effect,key:'node.kubernetes.io/'+k,operator:'Exists'}))];
  const test={metadata:{namespace:o.metadata.namespace},spec:template.spec},nodes=all('Node').filter(n=>{const r=fits(test,n);return!r||/^Insufficient/.test(r)}).map(n=>n.metadata.name);
  const node=p=>p.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms[0].matchFields[0].values[0];
  for(const p of owned('Pod',o))if(!nodes.includes(node(p))||p.metadata.labels['controller-revision-hash']!==h)drop(p);
  for(const n of nodes)if(!owned('Pod',o).some(p=>node(p)===n)){
   const t=clone(template);t.spec.affinity={nodeAffinity:{requiredDuringSchedulingIgnoredDuringExecution:{nodeSelectorTerms:[{matchFields:[{key:'metadata.name',operator:'In',values:[n]}]}]}}};
   if(!spawn(o,'DaemonSet',t))break;
  }
  pump();
  const pods=owned('Pod',o),ok=pods.filter(podReady).length,want=nodes.length;
  o.status={currentNumberScheduled:pods.length,desiredNumberScheduled:want,...(ok?{numberAvailable:ok}:{}),numberMisscheduled:0,numberReady:ok,...(want-ok?{numberUnavailable:want-ok}:{}),observedGeneration:o.metadata.generation,updatedNumberScheduled:pods.length};
 }
 function job(o){
  const s=o.spec,old=o.status||{};
  if(old.conditions?.some(c=>c.type==='Complete'||c.type==='Failed'))return;
  const t=iso(now()),begin=old.startTime||t;
  for(let i=0;i<200;i++){
   const pods=owned('Pod',o),done=pods.filter(p=>p.status.phase==='Succeeded').length,bad=pods.filter(p=>p.status.phase==='Failed').length,live=pods.filter(active).length,want=s.completions??1;
   o.status={...(live?{active:live}:{}),...(done?{succeeded:done}:{}),...(bad?{failed:bad}:{}),ready:pods.filter(podReady).length,startTime:begin,terminating:0,uncountedTerminatedPods:{}};
   if(s.suspend){delete o.status.startTime;return}
   if(done>=want){o.status.completionTime=t;o.status.conditions=['SuccessCriteriaMet','Complete'].map(type=>({lastProbeTime:t,lastTransitionTime:t,message:'Reached expected number of succeeded pods',reason:'CompletionsReached',status:'True',type}));C.event(o,'Normal','Completed','Job completed','job-controller');return}
   if(bad>s.backoffLimit){o.status.conditions=['FailureTarget','Failed'].map(type=>({lastProbeTime:t,lastTransitionTime:t,message:'Job has reached the specified backoff limit',reason:'BackoffLimitExceeded',status:'True',type}));C.event(o,'Warning','BackoffLimitExceeded','Job has reached the specified backoff limit','job-controller');return}
   if(live>=Math.min(s.parallelism,want-done))return;
   if(!spawn(o,'Job',s.template))return;
   pump();
  }
 }
 function bindClaims(){
  for(const c of all('PersistentVolumeClaim')){
   const s=c.spec,cls=s.storageClassName??'';
   if(!s.volumeName||!c.status?.phase||c.status.phase==='Pending'){
    let v=s.volumeName?raw('PersistentVolume','',s.volumeName):all('PersistentVolume').filter(v=>!v.spec.claimRef||v.spec.claimRef.name===c.metadata.name&&v.spec.claimRef.namespace===c.metadata.namespace&&!v.spec.claimRef.uid)
     .filter(v=>(v.spec.storageClassName||'')===cls&&s.accessModes.every(m=>v.spec.accessModes.includes(m))&&qty(v.spec.capacity.storage)>=qty(s.resources.requests.storage)&&v.spec.volumeMode===s.volumeMode&&(!s.selector||matches(s.selector,v.metadata.labels)))
     .sort((a,b)=>qty(a.spec.capacity.storage)-qty(b.spec.capacity.storage)||(a.metadata.name<b.metadata.name?-1:1))[0];
    const sc=cls&&raw('StorageClass','',cls),wait=sc?.volumeBindingMode==='WaitForFirstConsumer'&&!c.selected;
    if(wait)v=null;
    if(!v&&sc&&!wait&&sc.provisioner!=='kubernetes.io/no-provisioner'&&!s.volumeName){
     const name='pvc-'+c.metadata.uid;
     C.create({apiVersion:'v1',kind:'PersistentVolume',metadata:{name,annotations:{'pv.kubernetes.io/provisioned-by':sc.provisioner}},spec:{accessModes:clone(s.accessModes),capacity:{storage:s.resources.requests.storage},csi:{driver:sc.provisioner,volumeHandle:name},persistentVolumeReclaimPolicy:sc.reclaimPolicy,storageClassName:cls,volumeMode:s.volumeMode}},{system:true});
     v=raw('PersistentVolume','',name);C.event(c,'Normal','ProvisioningSucceeded',`Successfully provisioned volume ${name}`,sc.provisioner);
    }
    if(v){
     s.volumeName=v.metadata.name;v.spec.claimRef={apiVersion:'v1',kind:'PersistentVolumeClaim',name:c.metadata.name,namespace:c.metadata.namespace,resourceVersion:c.metadata.resourceVersion,uid:c.metadata.uid};
     c.metadata.annotations={...c.metadata.annotations,'pv.kubernetes.io/bind-completed':'yes','pv.kubernetes.io/bound-by-controller':'yes'};
     c.status={accessModes:clone(v.spec.accessModes),capacity:clone(v.spec.capacity),phase:'Bound'};v.status={phase:'Bound'};
    }else{
     c.status={phase:'Pending'};
     if(wait)C.event(c,'Normal','WaitForFirstConsumer','waiting for first consumer to be created before binding','persistentvolume-controller');
     else if(cls&&!sc)C.event(c,'Warning','ProvisioningFailed',`storageclass.storage.k8s.io "${cls}" not found`,'persistentvolume-controller');
     else C.event(c,'Normal','FailedBinding','no persistent volumes available for this claim and no storage class is set','persistentvolume-controller');
    }
   }
  }
  for(const v of [...all('PersistentVolume')]){
   const r=v.spec.claimRef,c=r&&raw('PersistentVolumeClaim',r.namespace,r.name);
   if(!r)v.status={phase:'Available'};
   else if(r.uid&&(!c||c.metadata.uid!==r.uid)){if(v.spec.persistentVolumeReclaimPolicy==='Delete')drop(v);else v.status={phase:'Released'}}
   else if(!r.uid)v.status={phase:'Available'};
  }
 }
 function endpoints(){
  const keep=new Set();
  for(const s of all('Service')){
   if(s.metadata.name==='kubernetes'&&s.metadata.namespace==='default'){keep.add('kubernetes');store.set(key('EndpointSlice','default','kubernetes'),{addressType:'IPv4',apiVersion:'discovery.k8s.io/v1',endpoints:[{addresses:[raw('Node','','controlplane')?.status.addresses[0].address||'192.168.1.10'],conditions:{ready:true}}],kind:'EndpointSlice',metadata:{creationTimestamp:s.metadata.creationTimestamp,labels:{'kubernetes.io/service-name':'kubernetes'},name:'kubernetes',namespace:'default',resourceVersion:s.metadata.resourceVersion,uid:s.metadata.uid.replace(/^./,'e')},ports:[{name:'https',port:6443,protocol:'TCP'}]});continue}
   if(!s.spec.selector||!Object.keys(s.spec.selector).length)continue;
   const pods=all('Pod',s.metadata.namespace).filter(p=>has(p.metadata.labels,s.spec.selector)&&p.status?.podIP&&active(p));
   const ports=(s.spec.ports||[]).map(x=>{let port=x.targetPort;if(typeof port==='string'&&!/^\d+$/.test(port))port=pods.flatMap(p=>p.spec.containers).map(c=>portOf(c,port)).find(Boolean);return port&&{name:x.name||'',port:+port,protocol:x.protocol}}).filter(Boolean);
   const k=[...store.values()].find(e=>e.kind==='EndpointSlice'&&e.metadata.ownerReferences?.[0].uid===s.metadata.uid),name=k?.metadata.name||s.metadata.name+'-'+code(s.metadata.uid,5);
   const e={addressType:'IPv4',apiVersion:'discovery.k8s.io/v1',endpoints:pods.map(p=>({addresses:[p.status.podIP],conditions:{ready:podReady(p),serving:podReady(p),terminating:false},nodeName:p.spec.nodeName,targetRef:{kind:'Pod',name:p.metadata.name,namespace:p.metadata.namespace,uid:p.metadata.uid}})),kind:'EndpointSlice',
    metadata:{creationTimestamp:k?.metadata.creationTimestamp||s.metadata.creationTimestamp,generateName:s.metadata.name+'-',labels:{...s.metadata.labels,'endpointslice.kubernetes.io/managed-by':'endpointslice-controller.k8s.io','kubernetes.io/service-name':s.metadata.name},name,namespace:s.metadata.namespace,ownerReferences:[owner(s,'Service')],resourceVersion:k?.metadata.resourceVersion||String(++rv),uid:k?.metadata.uid||mint()},ports:pods.length?ports:null};
   store.set(key('EndpointSlice',s.metadata.namespace,name),e);keep.add(name);
  }
  // v1 Endpoints: o mesmo conteúdo, no formato antigo que o kubectl get endpoints ainda lê.
  const live=new Set();
  for(const s of all('Service')){
   const own=all('EndpointSlice',s.metadata.namespace).filter(e=>e.metadata.labels['kubernetes.io/service-name']===s.metadata.name),core=s.metadata.name==='kubernetes'&&s.metadata.namespace==='default';
   if(!own.length)continue;
   const at=key('Endpoints',s.metadata.namespace,s.metadata.name),item=x=>({ip:x.addresses[0],...(x.nodeName?{nodeName:x.nodeName}:{}),...(x.targetRef?{targetRef:x.targetRef}:{})}),list=ready=>own[0].endpoints.filter(x=>x.conditions.ready===ready).map(item),yes=list(true),no=list(false);
   live.add(at);store.set(at,{apiVersion:'v1',kind:'Endpoints',metadata:{...(core?{}:{annotations:{'endpoints.kubernetes.io/last-change-trigger-time':s.metadata.creationTimestamp}}),creationTimestamp:s.metadata.creationTimestamp,labels:core?{'endpointslice.kubernetes.io/skip-mirror':'true'}:{...s.metadata.labels,'endpoints.kubernetes.io/managed-by':'endpoint-controller'},name:s.metadata.name,namespace:s.metadata.namespace,resourceVersion:s.metadata.resourceVersion,uid:s.metadata.uid.replace(/^./,'d')},
    ...((yes.length||no.length)&&(own[0].ports||[]).length?{subsets:[{...(yes.length?{addresses:yes}:{}),...(no.length?{notReadyAddresses:no}:{}),ports:own[0].ports.map(p=>({...(p.name?{name:p.name}:{}),port:p.port,protocol:p.protocol}))}]}:{})});
  }
  for(const at of [...store.keys()])if(store.get(at).kind==='Endpoints'&&!live.has(at))store.delete(at);
 }
 C.endpoints=s=>all('EndpointSlice',s.metadata.namespace).filter(e=>e.metadata.labels['kubernetes.io/service-name']===s.metadata.name).flatMap(e=>e.endpoints.filter(x=>x.conditions.ready).flatMap(x=>(e.ports||[]).map(p=>x.addresses[0]+':'+p.port)));
 const target=h=>raw(h.spec.scaleTargetRef.kind,h.metadata.namespace,h.spec.scaleTargetRef.name);
 function hpa(h){
  const o=target(h),t=iso(now());
  if(!o){h.status={conditions:[{lastTransitionTime:t,message:`the HPA controller was unable to get the target's current scale: ${kindOf(h.spec.scaleTargetRef.kind)?.full} "${h.spec.scaleTargetRef.name}" not found`,reason:'FailedGetScale',status:'False',type:'AbleToScale'}],currentMetrics:null,desiredReplicas:0};return}
  // ADR-058: só o exercício de capacidade fornece demanda agregada em millicores.
  const demand=C.hpaDemand?.(h,o),n=o.spec.replicas;
  let desired=n;
  if(Number.isFinite(demand)){
   const metric=h.spec.metrics?.find(m=>m.type==='Resource'&&m.resource?.name==='cpu')?.resource.target;
   const template=o.spec.template,request=total(template,'requests','cpu')*1000;
   if(metric?.type==='Utilization'&&metric.averageUtilization>0&&request>0&&
      template.spec.containers.every(c=>qty(c.resources?.requests?.cpu)>0)){
    desired=cpuDemandReplicas(demand,request,metric.averageUtilization);
   }
  }
  const fit=Math.min(h.spec.maxReplicas,Math.max(h.spec.minReplicas,desired));
  if(fit!==n){
   const reason=Number.isFinite(demand)?'Simulated CPU demand':n<fit?'Current number of replicas below Spec.MinReplicas':'Current number of replicas above Spec.MaxReplicas';
   o.spec.replicas=fit;
   C.event(h,'Normal','SuccessfulRescale',`New size: ${fit}; reason: ${reason}`,'horizontal-pod-autoscaler');
   (o.kind==='Deployment'?deployment:statefulSet)(o);
  }
  const utilization=C.cpuOf(o);
  const averageValue=Number.isFinite(demand)&&utilization!==null?
   Math.round(total(o.spec.template,'requests','cpu')*10*utilization)+'m':'1m';
  h.status={currentReplicas:fit,desiredReplicas:fit,currentMetrics:utilization===null?null:[{type:'Resource',resource:{name:'cpu',current:{averageUtilization:utilization,averageValue}}}]};
 }
 /** Uso médio de CPU sobre o request, em %. Sem request, o HPA não tem com o que comparar. */
 C.cpuOf=o=>{const pods=all('Pod',o.metadata.namespace).filter(p=>matches(o.spec.selector,p.metadata.labels)&&p.status?.phase==='Running');if(!pods.length||pods.some(p=>p.spec.containers.some(c=>!c.resources?.requests?.cpu)))return null;return Math.round(100*pods.reduce((n,p)=>n+C.use(p).cpu/1000/total(p,'requests','cpu'),0)/pods.length)};
 C.use=p=>C.usage[p.metadata.namespace+'/'+(p.metadata.labels?.app||p.metadata.name)]||{cpu:1+hash(p.metadata.name)%4,memory:3+hash(p.metadata.name+'m')%9};
 function pdb(o){
  const pods=all('Pod',o.metadata.namespace).filter(p=>matches(o.spec.selector,p.metadata.labels)&&active(p)),ok=pods.filter(podReady).length,n=pods.length;
  const want=o.spec.minAvailable!==undefined?share(o.spec.minAvailable,n,true):n-share(o.spec.maxUnavailable??0,n,true);
  o.status={currentHealthy:ok,desiredHealthy:want,disruptionsAllowed:Math.max(0,ok-want),expectedPods:n,observedGeneration:o.metadata.generation};
 }
 C.disrupt=p=>all('PodDisruptionBudget',p.metadata.namespace).find(b=>matches(b.spec.selector,p.metadata.labels)&&b.status.disruptionsAllowed<1);
 function nodes(){
  for(const n of all('Node')){
   const up=nodeReady(n),t=iso(now()),old=n.status.conditions?.find(c=>c.type==='Ready'),want=up?'True':'Unknown',at=old?.status===want?old.lastTransitionTime:t;
   n.status.conditions=[...[['MemoryPressure','KubeletHasSufficientMemory','kubelet has sufficient memory available'],['DiskPressure','KubeletHasNoDiskPressure','kubelet has no disk pressure'],['PIDPressure','KubeletHasSufficientPID','kubelet has sufficient PID available']].map(([type,reason,message])=>({lastHeartbeatTime:t,lastTransitionTime:at,message:up?message:'Kubelet stopped posting node status.',reason:up?reason:'NodeStatusUnknown',status:up?'False':'Unknown',type})),
    {lastHeartbeatTime:t,lastTransitionTime:at,message:up?'kubelet is posting ready status':'Kubelet stopped posting node status.',reason:up?'KubeletReady':'NodeStatusUnknown',status:want,type:'Ready'}];
   const auto=['node.kubernetes.io/unreachable','node.kubernetes.io/unschedulable'];
   const rest=(n.spec.taints||[]).filter(x=>!auto.includes(x.key));
   if(!up)rest.push({effect:'NoSchedule',key:auto[0]},{effect:'NoExecute',key:auto[0]});
   if(n.spec.unschedulable)rest.push({effect:'NoSchedule',key:auto[1]});
   if(rest.length)n.spec.taints=rest;else delete n.spec.taints;
   // NoExecute tira do node quem não tolera.
   if(up)for(const x of rest)if(x.effect==='NoExecute')for(const p of all('Pod'))if(p.spec.nodeName===n.metadata.name&&!tolerates(p.spec.tolerations,x)){C.event(p,'Normal','TaintManagerEviction',`Marking for deletion Pod ${p.metadata.namespace}/${p.metadata.name}`,'taint-eviction-controller');drop(p)}
  }
 }
 function pump(){
  bindClaims();
  for(const p of all('Pod')){if(!p.spec.nodeName&&!schedule(p))continue;run(p)}
 }
 /** CRDs da Gateway API, um controller e a GatewayClass nginx, como uma instalação deixa no cluster. */
 C.installGatewayAPI=()=>{
  C.gatewayAPI=true;
  if(!raw('GatewayClass','','nginx'))C.create({apiVersion:GW_GROUP+'/v1',kind:'GatewayClass',metadata:{name:'nginx'},spec:{controllerName:GW_CONTROLLER}},{system:true});
 };
 function gateways(){
  const cond=(o,old,type,status,reason,message)=>{const was=old?.find(c=>c.type===type);return{lastTransitionTime:was?.status===status?was.lastTransitionTime:iso(now()),message,observedGeneration:o.metadata.generation,reason,status,type}};
  const ours=n=>raw('GatewayClass','',n)?.spec.controllerName===GW_CONTROLLER,wait=(o,old,...types)=>types.map(t=>({...cond(o,old,t,'Unknown','Pending','Waiting for controller'),observedGeneration:undefined})).map(c=>clone(c));
  for(const c of all('GatewayClass')){const old=c.status?.conditions;c.status={conditions:c.spec.controllerName===GW_CONTROLLER?[cond(c,old,'Accepted','True','Accepted','The GatewayClass is accepted')]:wait(c,old,'Accepted')}}
  const attached={};
  for(const r of all('HTTPRoute')){
   const parents=[];
   for(const ref of r.spec.parentRefs||[]){
    const gw=raw('Gateway',ref.namespace||r.metadata.namespace,ref.name);
    // Sem um Gateway deste controller, ninguém escreve o status.
    if(!gw||!toGateway(r,ref,gw)||!ours(gw.spec.gatewayClassName))continue;
    const old=r.status?.parents?.find(p=>same(p.parentRef,ref))?.conditions,hit=gatewayAttach(C,r,ref,gw);
    for(const l of hit.listeners||[]){const id=gw.metadata.uid+'/'+l.name;(attached[id]=attached[id]||new Set()).add(r.metadata.uid)}
    const text={Accepted:'The Route is accepted',NoMatchingParent:'No listener matches the parentRef',NotAllowedByListeners:'The Route is not allowed by any listener',NoMatchingListenerHostname:'The Route hostnames do not match any listener hostname'}[hit.reason];
    let bad=null;
    for(const b of r.spec.rules.flatMap(x=>x.backendRefs||[])){
     const ns=b.namespace||r.metadata.namespace,svc=raw('Service',ns,b.name);
     bad=b.group||b.kind!=='Service'?['InvalidKind',`Unsupported backend kind "${b.kind}"`]:ns!==r.metadata.namespace?['RefNotPermitted',`Backend ref to Service ${ns}/${b.name} not permitted by any ReferenceGrant`]:!svc?['BackendNotFound',`Service "${b.name}" not found`]:!(svc.spec.ports||[]).some(p=>p.port===b.port)?['BackendNotFound',`Service "${b.name}" has no port ${b.port}`]:null;
     if(bad)break;
    }
    parents.push({conditions:[cond(r,old,'Accepted',hit.listeners?'True':'False',hit.reason,text),bad?cond(r,old,'ResolvedRefs','False',...bad):cond(r,old,'ResolvedRefs','True','ResolvedRefs','All references are resolved')],controllerName:GW_CONTROLLER,parentRef:clone(ref)});
   }
   if(parents.length)r.status={parents};else delete r.status;
  }
  let ip=0;
  for(const g of all('Gateway')){
   ip++;const old=g.status?.conditions;
   if(!ours(g.spec.gatewayClassName)){g.status={conditions:wait(g,old,'Accepted','Programmed')};continue}
   g.status={addresses:g.status?.addresses||[{type:'IPAddress',value:'172.18.0.'+(199+ip)}],conditions:[cond(g,old,'Accepted','True','Accepted','The Gateway is accepted'),cond(g,old,'Programmed','True','Programmed','The Gateway is programmed')],
    listeners:g.spec.listeners.map(l=>{const o=g.status?.listeners?.find(x=>x.name===l.name)?.conditions;return{attachedRoutes:attached[g.metadata.uid+'/'+l.name]?.size||0,conditions:[cond(g,o,'Accepted','True','Accepted','The Listener is accepted'),cond(g,o,'Programmed','True','Programmed','The Listener is programmed')],name:l.name,supportedKinds:[{group:GW_GROUP,kind:'HTTPRoute'}]}})};
  }
 }
 let busy=false;
 C.settle=()=>{
  if(busy)return;busy=true;
  try{
   for(let i=0;i<12;i++){
    const before=JSON.stringify([...store.values()].filter(o=>o.kind!=='Event').map(o=>[o.metadata.uid,o.metadata.annotations,o.spec,o.status&&{...o.status,conditions:o.status.conditions?.map(c=>[c.type,c.status,c.reason])}]));
    nodes();pump();if(C.gatewayAPI)gateways();if(C.off.manager)break;
    for(const o of all('Deployment'))deployment(o);
    for(const o of all('ReplicaSet'))replicaSet(o);
    for(const o of all('StatefulSet'))statefulSet(o);
    for(const o of all('DaemonSet'))daemonSet(o);
    for(const o of all('Job'))job(o);
    pump();endpoints();
    for(const o of all('PersistentVolumeClaim')){
     if(o.metadata.deletionTimestamp&&!inUse(o)){drop(o);continue}
     if(o.status?.phase!=='Bound')continue;
     const busy_=inUse(o),was=o.status.conditions?.[0],status=busy_?'False':'True';
     if(was?.status!==status)o.status.conditions=[{lastProbeTime:null,lastTransitionTime:iso(now()),message:busy_?'A pod is currently referencing this PVC':'No pods are currently referencing this PVC',reason:busy_?'PodUsingPVC':'NoPodsUsingPVC',status,type:'Unused'}];
    }
    for(const o of all('PersistentVolume'))if(o.metadata.deletionTimestamp&&!inUse(o))drop(o);
    for(const o of all('HorizontalPodAutoscaler'))hpa(o);
    for(const o of all('PodDisruptionBudget'))pdb(o);
    for(const q of all('ResourceQuota')){const live=all('Pod',q.metadata.namespace).filter(active);q.status={hard:clone(q.spec.hard),used:Object.fromEntries(Object.keys(q.spec.hard||{}).map(r=>[r,showQty(use(r,live,q.metadata.namespace),/cpu$/.test(r))]))}}
    const after=JSON.stringify([...store.values()].filter(o=>o.kind!=='Event').map(o=>[o.metadata.uid,o.metadata.annotations,o.spec,o.status&&{...o.status,conditions:o.status.conditions?.map(c=>[c.type,c.status,c.reason])}]));
if(before===after)break;
   }
  }finally{busy=false}
 };

 C.can=(...a)=>can(C,...a);
 /* o que o etcd guarda: usado pelo backup e pela restauração (js/lab/host.js) */
 C.dump=()=>({list:clone([...store.values()]),sealed:[...C.sealed]});
 C.load=s=>{store.clear();C.sealed=new Map(s?.sealed);for(const o of clone(s?.list||[]))store.set(key(o.kind,o.metadata.namespace,o.metadata.name),o)};
 C.erase=o=>{store.delete(key(o.kind,o.metadata.namespace,o.metadata.name))};
 C.now=now;C.raw=raw;
 C.batch=f=>{quiet=busy=true;try{return f()}finally{quiet=busy=false;C.settle()}};
 return C;
}

/* ---------- autorização e rede, sobre qualquer api com get() e list() ---------- */
function can(api,{user,groups=[]},verb,k,ns,{name='',sub=''}={}){
 if(groups.includes('system:masters'))return true;
 const g=[...groups,'system:authenticated'],sa=/^system:serviceaccount:([^:]+):([^:]+)$/.exec(user||'');
 if(sa)g.push('system:serviceaccounts','system:serviceaccounts:'+sa[1]);
 const hit=b=>(b.subjects||[]).some(s=>s.kind==='User'?s.name===user:s.kind==='Group'?g.includes(s.name):s.kind==='ServiceAccount'&&sa&&s.name===sa[2]&&(s.namespace||b.metadata.namespace)===sa[1]);
 const res=k.plural+(sub?'/'+sub:'');
 const allow=rules=>(rules||[]).some(r=>(r.verbs||[]).some(v=>v===verb||v==='*')&&(r.apiGroups||[]).some(x=>x===k.group||x==='*')&&(r.resources||[]).some(x=>x===res||x==='*'||sub&&x==='*/'+sub)&&(!r.resourceNames?.length||r.resourceNames.includes(name)));
 return api.list('ClusterRoleBinding').some(b=>hit(b)&&allow(api.get('ClusterRole','',b.roleRef.name)?.rules))||!!ns&&api.list('RoleBinding',ns).some(b=>hit(b)&&allow(api.get(b.roleRef.kind,ns,b.roleRef.name)?.rules));
}
/** Tudo o que alguém pode fazer num namespace, na ordem do kubectl auth can-i --list. */
const OPEN=['/api/*','/api','/apis/*','/apis','/healthz','/healthz','/livez','/livez','/openapi/*','/openapi','/readyz','/readyz','/version/','/version/','/version','/version'];
function rules(api,{user,groups=[]},ns){
 const sa=/^system:serviceaccount:([^:]+):([^:]+)$/.exec(user||''),g=[...groups,'system:authenticated',...(sa?['system:serviceaccounts','system:serviceaccounts:'+sa[1]]:[])],by=new Map(),urls=[];
 const hit=b=>(b.subjects||[]).some(s=>s.kind==='User'?s.name===user:s.kind==='Group'?g.includes(s.name):s.kind==='ServiceAccount'&&sa&&s.name===sa[2]&&(s.namespace||b.metadata.namespace)===sa[1]);
 const add=r=>{
  for(const url of r.nonResourceURLs||[])urls.push({url,verbs:r.verbs});
  for(const group of r.apiGroups||[])for(const resource of r.resources||[])for(const name of r.resourceNames?.length?r.resourceNames:['']){const key=[group,resource,name].join('|'),at=by.get(key)||{group,resource,name,verbs:[]};by.set(key,at);for(const v of r.verbs||[])if(!at.verbs.includes(v))at.verbs.push(v)}
 };
 if(groups.includes('system:masters')){add({apiGroups:['*'],resources:['*'],verbs:['*']});add({nonResourceURLs:['*'],verbs:['*']})}
 add({apiGroups:['authentication.k8s.io'],resources:['selfsubjectreviews'],verbs:['create']});
 add({apiGroups:['authorization.k8s.io'],resources:['selfsubjectaccessreviews','selfsubjectrulesreviews'],verbs:['create']});
 add({nonResourceURLs:OPEN,verbs:['get']});
 if(sa){add({apiGroups:['certificates.k8s.io'],resources:['clustertrustbundles'],verbs:['get','list','watch']});add({nonResourceURLs:['/.well-known/openid-configuration/','/.well-known/openid-configuration','/openid/v1/jwks/','/openid/v1/jwks'],verbs:['get']})}
 for(const b of api.list('ClusterRoleBinding').filter(b=>hit(b)&&!(b.roleRef.name==='cluster-admin'&&groups.includes('system:masters'))))(api.get('ClusterRole','',b.roleRef.name)?.rules||[]).forEach(add);
 if(ns)for(const b of api.list('RoleBinding',ns).filter(hit))(api.get(b.roleRef.kind,ns,b.roleRef.name)?.rules||[]).forEach(add);
 const key=r=>`Verbs:[${r.verbs.join(' ')}],APIGroups:[${r.resource?r.group:''}],Resources:[${r.resource||''}],ResourceNames:[${r.name||''}],NonResourceURLs:[${r.url||''}],`;
 return[...by.values(),...urls].map(r=>[key(r),r]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(x=>x[1]);
}
/** Uma NetworkPolicy só restringe a direção que ela declara. from e to são pods; null é alguém de fora do cluster. */
function reach(api,from,to,port,protocol='TCP'){
 const nsLabels=n=>api.get('Namespace','',n)?.metadata.labels||{};
 const peer=(p,other,ns)=>{
  if(p.ipBlock){if(other)return false;return p.ipBlock.cidr==='0.0.0.0/0'}
  if(!other)return false;
  if(p.namespaceSelector?!matches(p.namespaceSelector,nsLabels(other.metadata.namespace)):other.metadata.namespace!==ns)return false;
  return !p.podSelector||matches(p.podSelector,other.metadata.labels);
 };
 const named=(pod,v)=>pod?.spec.containers.flatMap(c=>c.ports||[]).find(x=>x.name===v)?.containerPort;
 const side=(self,other,type,rules,list)=>{
  if(!self)return true;
  const on=api.list('NetworkPolicy',self.metadata.namespace).filter(n=>(n.spec.policyTypes||['Ingress']).includes(type)&&matches(n.spec.podSelector||{},self.metadata.labels));
  return !on.length||on.some(n=>(n.spec[rules]||[]).some(r=>(!r[list]?.length||r[list].some(p=>peer(p,other,n.metadata.namespace)))&&(!r.ports?.length||r.ports.some(x=>(x.protocol||'TCP')===protocol&&(x.port===undefined||(typeof x.port==='number'?x.port:named(to,x.port))===port||x.endPort&&port>=x.port&&port<=x.endPort)))));
 };
 return side(to,from,'Ingress','ingress','from')&&side(from,to,'Egress','egress','to');
}

/* ---------- Pod Security Standards ---------- */
function podSecurity(s,level){
 const all=[...(s.initContainers||[]),...s.containers],pod=s.securityContext||{},out=[];
 const who=(list,text)=>list.length?`${list.length>1?'containers':'container'} ${list.map(c=>'"'+c.name+'"').join(', ')} ${text}`:'';
 const add=(title,text)=>{if(text)out.push(`${title} (${text})`)};
 add('host namespaces',['hostNetwork','hostPID','hostIPC'].filter(k=>s[k]).map(k=>k+'=true').join(', '));
 const bad=all.filter(c=>c.securityContext?.privileged);if(bad.length)add('privileged',who(bad,'must not set securityContext.privileged=true'));
 const OK=['AUDIT_WRITE','CHOWN','DAC_OVERRIDE','FOWNER','FSETID','KILL','MKNOD','NET_BIND_SERVICE','SETFCAP','SETGID','SETPCAP','SETUID','SYS_CHROOT'];
 const caps=all.filter(c=>c.securityContext?.capabilities?.add?.some(x=>!OK.includes(x)));
 if(level==='baseline'&&caps.length)add('non-default capabilities',who(caps,`must not include ${caps.flatMap(c=>c.securityContext.capabilities.add.filter(x=>!OK.includes(x))).map(x=>'"'+x+'"').join(', ')} in securityContext.capabilities.add`));
 const host=(s.volumes||[]).filter(v=>v.hostPath);if(host.length&&level==='baseline')add('hostPath volumes',`volume${host.length>1?'s':''} ${host.map(v=>'"'+v.name+'"').join(', ')}`);
 const ports=all.filter(c=>(c.ports||[]).some(p=>p.hostPort));if(ports.length)add('hostPort',who(ports,`${ports.length>1?'use':'uses'} hostPort${ports.length>1?'s':''} ${ports.flatMap(c=>c.ports.filter(p=>p.hostPort).map(p=>p.hostPort)).join(', ')}`));
 if(level!=='restricted')return out;
 add('allowPrivilegeEscalation != false',who(all.filter(c=>c.securityContext?.allowPrivilegeEscalation!==false),'must set securityContext.allowPrivilegeEscalation=false'));
 const drop=all.filter(c=>!c.securityContext?.capabilities?.drop?.includes('ALL')),plus=all.filter(c=>c.securityContext?.capabilities?.add?.some(x=>x!=='NET_BIND_SERVICE'));
 add('unrestricted capabilities',[who(drop,'must set securityContext.capabilities.drop=["ALL"]'),who(plus,`must not include ${[...new Set(plus.flatMap(c=>c.securityContext.capabilities.add.filter(x=>x!=='NET_BIND_SERVICE')))].map(x=>'"'+x+'"').join(', ')} in securityContext.capabilities.add`)].filter(Boolean).join('; '));
 const vols=(s.volumes||[]).filter(v=>v.hostPath);if(vols.length)add('restricted volume types',`volume${vols.length>1?'s':''} ${vols.map(v=>'"'+v.name+'"').join(', ')} ${vols.length>1?'use':'uses'} restricted volume type "hostPath"`);
 const root=all.filter(c=>(c.securityContext?.runAsNonRoot??pod.runAsNonRoot)!==true);
 if(root.length)add('runAsNonRoot != true',(all.length>1||root[0].securityContext?.runAsNonRoot===undefined)&&pod.runAsNonRoot===undefined&&root.every(c=>c.securityContext?.runAsNonRoot===undefined)?`pod or ${who(root,'must set securityContext.runAsNonRoot=true')}`:who(root,'must not set securityContext.runAsNonRoot=false'));
 if(pod.runAsUser===0||all.some(c=>c.securityContext?.runAsUser===0))add('runAsUser=0',[pod.runAsUser===0?'pod must not set runAsUser=0':'',who(all.filter(c=>c.securityContext?.runAsUser===0),'must not set runAsUser=0')].filter(Boolean).join(' and '));
 const sec=all.filter(c=>!['RuntimeDefault','Localhost'].includes((c.securityContext?.seccompProfile||pod.seccompProfile)?.type));
 add('seccompProfile',sec.length?`pod or ${who(sec,'must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost"')}`:'');
 return out;
}
/** * vale qualquer trecho e ? um caractere, sem expressão regular: o tempo cresce só com o tamanho dos textos. */
function wild(pattern,text){
 let p=0,t=0,star=-1,mark=0;
 while(t<text.length){
  if(pattern[p]==='*'){star=p++;mark=t}
  else if(p<pattern.length&&(pattern[p]==='?'||pattern[p]===text[t])){p++;t++}
  else if(star>=0){p=star+1;t=++mark}
  else return false;
 }
 while(pattern[p]==='*')p++;
 return p===pattern.length;
}
/** Uma ajuda de comando lista o subcomando no começo de uma linha recuada. */
const listed=(help,word)=>!!word&&help.split('\n').some(l=>l.startsWith(' ')&&l.trim().split(/\s+/)[0]===word);
const bytes=s=>unescape(encodeURIComponent(s));
Object.assign(LAB,{cluster,cpuDemandReplicas,can,reach,rules,hash,wild,listed,httpRoute,KINDS,CRDS,byKind,kindOf,ApiError,strict,qty,showQty,matches,has,clone,same,sortKeys,image,podSecurity,
 b64:s=>btoa(bytes(s)),unb64:s=>{try{const b=atob(s);try{return decodeURIComponent(escape(b))}catch{return b}}catch{return s}}});
})();
