/* Kubernetes Visual — js/lab/session.js (ADR-043)
   Terminal do laboratório prático: cluster inicial, linha de comando (variáveis, alias, &&, heredoc), filtros e ssh para os
   nodes. Usa o shell da ADR-039 para arquivos, pipes e redirecionamento. Nada sai do navegador. */
(function(){
'use strict';
const LAB=window.K8SLAB;
const V='v1.37.4';

/* ---------- cluster inicial ---------- */
function node(name,i,{cpu='4',memory='8Gi'}={}){
 const cp=name==='controlplane';
 return{apiVersion:'v1',kind:'Node',metadata:{name,labels:{'beta.kubernetes.io/arch':'amd64','beta.kubernetes.io/os':'linux','kubernetes.io/arch':'amd64','kubernetes.io/hostname':name,'kubernetes.io/os':'linux',...(cp?{'node-role.kubernetes.io/control-plane':''}:{})}},
  spec:{podCIDR:`10.244.${i}.0/24`,podCIDRs:[`10.244.${i}.0/24`],...(cp?{taints:[{effect:'NoSchedule',key:'node-role.kubernetes.io/control-plane'}]}:{})},
  status:{addresses:[{address:`192.168.1.${10+i}`,type:'InternalIP'},{address:name,type:'Hostname'}],allocatable:{cpu,memory,pods:'110'},capacity:{cpu,memory,pods:'110'},
   nodeInfo:{architecture:'amd64',containerRuntimeVersion:'containerd://2.2.0',kernelVersion:'6.8.0-60-generic',kubeletVersion:V,operatingSystem:'linux',osImage:'Ubuntu 24.04.3 LTS'}}};
}
const obj=(apiVersion,kind,name,rest={},namespace)=>({apiVersion,kind,metadata:{name,...(namespace?{namespace}:{}),...rest.metadata},...Object.fromEntries(Object.entries(rest).filter(([k])=>k!=='metadata'))});
const RBAC='rbac.authorization.k8s.io';
/* O Corefile que o kubeadm grava. */
const COREFILE=`.:53 {
    errors
    health {
       lameduck 5s
    }
    ready
    kubernetes cluster.local in-addr.arpa ip6.arpa {
       pods insecure
       fallthrough in-addr.arpa ip6.arpa
       ttl 30
    }
    prometheus :9153
    forward . /etc/resolv.conf {
       max_concurrent 1000
    }
    cache 30 {
       disable success cluster.local
       disable denial cluster.local
    }
    loop
    reload
    loadbalance
}
`;
LAB.start=function(C,{nodes=['controlplane','node-1','node-2'],bare=false}={}){
 C.batch(()=>{
  for(const n of ['default','kube-system','kube-public','kube-node-lease'])C.create(obj('v1','Namespace',n),{system:true});
  nodes.forEach((n,i)=>C.create(node(n,i),{system:true}));
  C.create(obj('v1','Service','kubernetes',{metadata:{labels:{component:'apiserver',provider:'kubernetes'}},spec:{clusterIP:'10.96.0.1',ports:[{name:'https',port:443,protocol:'TCP',targetPort:6443}]}},'default'),{system:true});
  C.create(obj(RBAC+'/v1','ClusterRole','cluster-admin',{rules:[{apiGroups:['*'],resources:['*'],verbs:['*']},{nonResourceURLs:['*'],verbs:['*']}]}),{system:true});
  const read=['get','list','watch'],write=['create','delete','deletecollection','patch','update'],core=['configmaps','endpoints','persistentvolumeclaims','pods','replicationcontrollers','serviceaccounts','services'],apps=['daemonsets','deployments','deployments/scale','replicasets','replicasets/scale','statefulsets','statefulsets/scale'];
  const view=[{apiGroups:[''],resources:[...core,'events','limitranges','namespaces','pods/log','pods/status','resourcequotas'],verbs:read},{apiGroups:['apps'],resources:apps,verbs:read},{apiGroups:['autoscaling'],resources:['horizontalpodautoscalers'],verbs:read},{apiGroups:['batch'],resources:['cronjobs','jobs'],verbs:read},{apiGroups:['networking.k8s.io'],resources:['ingresses','networkpolicies'],verbs:read},{apiGroups:['policy'],resources:['poddisruptionbudgets'],verbs:read}];
  const edit=[...view,{apiGroups:[''],resources:['secrets'],verbs:read},{apiGroups:[''],resources:[...core,'secrets','pods/attach','pods/exec','pods/portforward','pods/proxy'],verbs:write},{apiGroups:['apps'],resources:apps,verbs:write},{apiGroups:['autoscaling'],resources:['horizontalpodautoscalers'],verbs:write},{apiGroups:['batch'],resources:['cronjobs','jobs'],verbs:write},{apiGroups:['networking.k8s.io'],resources:['ingresses','networkpolicies'],verbs:write},{apiGroups:['policy'],resources:['poddisruptionbudgets'],verbs:write}];
  C.create(obj(RBAC+'/v1','ClusterRole','view',{rules:view}),{system:true});C.create(obj(RBAC+'/v1','ClusterRole','edit',{rules:edit}),{system:true});
  C.create(obj(RBAC+'/v1','ClusterRole','admin',{rules:[...edit,{apiGroups:[RBAC],resources:['rolebindings','roles'],verbs:[...read,...write]}]}),{system:true});
  C.create(obj(RBAC+'/v1','ClusterRoleBinding','cluster-admin',{roleRef:{apiGroup:RBAC,kind:'ClusterRole',name:'cluster-admin'},subjects:[{apiGroup:RBAC,kind:'Group',name:'system:masters'}]}),{system:true});
  if(bare)return;
  C.create(obj('storage.k8s.io/v1','StorageClass','standard',{metadata:{annotations:{'storageclass.kubernetes.io/is-default-class':'true'}},provisioner:'rancher.io/local-path',volumeBindingMode:'WaitForFirstConsumer'}),{system:true});
  C.create(obj('networking.k8s.io/v1','IngressClass','nginx',{spec:{controller:'k8s.io/ingress-nginx'}}),{system:true});
  for(const [n,v] of [['etcd','registry.k8s.io/etcd:3.7.0-0'],...['kube-apiserver','kube-controller-manager','kube-scheduler'].map(x=>[x,'registry.k8s.io/'+x+':'+V])])
   C.create(obj('v1','Pod',n+'-controlplane',{metadata:{annotations:{'kubernetes.io/config.mirror':'static'},labels:{component:n,tier:'control-plane'}},spec:{automountServiceAccountToken:false,containers:[{command:[n],image:v,name:n}],hostNetwork:true,nodeName:'controlplane',priorityClassName:undefined,tolerations:[{effect:'NoExecute',operator:'Exists'}]}},'kube-system'),{system:true});
  const all=[{effect:'NoSchedule',operator:'Exists'},{effect:'NoExecute',operator:'Exists'}],ds=(name,image,c={})=>C.create(obj('apps/v1','DaemonSet',name,{metadata:{labels:{'k8s-app':name}},spec:{selector:{matchLabels:{'k8s-app':name}},template:{metadata:{labels:{'k8s-app':name}},spec:{containers:[{image,name,...c}],hostNetwork:true,tolerations:all}}}},'kube-system'),{system:true});
  ds('kube-proxy','registry.k8s.io/kube-proxy:'+V);ds('calico-node','docker.io/calico/node:v3.31.2');
  C.create(obj('v1','ConfigMap','coredns',{data:{Corefile:COREFILE}},'kube-system'),{system:true});
  C.create(obj('apps/v1','Deployment','coredns',{metadata:{labels:{'k8s-app':'kube-dns'}},spec:{replicas:2,strategy:{type:'RollingUpdate',rollingUpdate:{maxUnavailable:1}},selector:{matchLabels:{'k8s-app':'kube-dns'}},template:{metadata:{labels:{'k8s-app':'kube-dns'}},spec:{containers:[{args:['-conf','/etc/coredns/Corefile'],image:'registry.k8s.io/coredns/coredns:v1.14.6',name:'coredns',volumeMounts:[{mountPath:'/etc/coredns',name:'config-volume',readOnly:true}],ports:[{containerPort:53,name:'dns',protocol:'UDP'},{containerPort:53,name:'dns-tcp'}],resources:{limits:{memory:'170Mi'},requests:{cpu:'100m',memory:'70Mi'}}}],tolerations:[{key:'node-role.kubernetes.io/control-plane',effect:'NoSchedule'}],volumes:[{configMap:{items:[{key:'Corefile',path:'Corefile'}],name:'coredns'},name:'config-volume'}]}}}},'kube-system'),{system:true});
  C.create(obj('v1','Service','kube-dns',{metadata:{labels:{'k8s-app':'kube-dns'}},spec:{clusterIP:'10.96.0.10',ports:[{name:'dns',port:53,protocol:'UDP',targetPort:53},{name:'dns-tcp',port:53,protocol:'TCP',targetPort:53}],selector:{'k8s-app':'kube-dns'}}},'kube-system'),{system:true});
 });
};

/* ---------- linha de comando ---------- */
/** Separa palavras como o bash: aspas simples literais, aspas duplas com escape. */
function words(line){
 const out=[];let w='',open=false,q='';
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(q==="'"){if(c==="'")q='';else w+=c;continue}
  if(c==='\\'){const n=line[++i];if(n===undefined)break;if(n==='\n')continue;w+=q&&!'\\"$`'.includes(n)?c+n:n;open=true;continue}
  if(q){if(c===q)q='';else w+=c;continue}
  if(c==='"'||c==="'"){q=c;open=true;continue}
  if(/\s/.test(c)){if(open||w)out.push(w);w='';open=false;continue}
  w+=c;
 }
 if(open||w)out.push(w);
 return out;
}
/** Divide em ; e && fora das aspas: [[operador anterior, comando]]. */
function sequence(line){
 const out=[];let cur='',q='',op='';
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='\\'){cur+=c+(line[++i]??'');continue}
  if(q){cur+=c;if(c===q)q='';continue}
  if(c==='"'||c==="'"){q=c;cur+=c;continue}
  if(c===';'||line.startsWith('&&',i)||line.startsWith('||',i)){out.push([op,cur]);op=c===';'?';':line.slice(i,i+2);if(c!==';')i++;cur='';continue}
  cur+=c;
 }
 out.push([op,cur]);return out.filter(x=>x[1].trim());
}
const text=r=>typeof r==='string'?r:r.text;
// ADR-077. A sessão também é reproduzida de forma síncrona ao retomar uma prova.
// O motor RE2 não usa backtracking. Limite ainda o trabalho para cada filtro.
const MAX_PATTERN=300,MAX_FILTER=262144,MAX_ROWS=10000;
function filterLimit(cmd,bad,pt){
 bad(cmd+': '+(pt?'limite do filtro atingido':'filter limit reached'));
}
function filterSize(lines,cmd,bad,pt){
 const size=lines.reduce((n,l)=>n+l.length+1,0);
 if(lines.length>MAX_ROWS||size>MAX_FILTER)filterLimit(cmd,bad,pt);
 return size;
}
function compileFilter(cmd,source,ignoreCase,bad,pt){
 const engine=globalThis.RE2JS.RE2JS;
 if(source.length>MAX_PATTERN)filterLimit(cmd,bad,pt);
 let pattern;
 try{pattern=engine.compile(source,ignoreCase?engine.CASE_INSENSITIVE:0)}
 catch{bad(cmd+': '+(pt?'expressão regular inválida ou incompatível':'Invalid regular expression or unsupported syntax'))}
 if(pattern.programSize()>1024)filterLimit(cmd,bad,pt);
 return pattern;
}
/** head, tail, grep, base64, cut, awk, sed e nl, com as opções comuns. */
function filter(rows,[cmd,...args],bad,pt){
 const list=rows.map(text);
 if(['grep','sed','awk'].includes(cmd))filterSize(list,cmd,bad,pt);
 if(cmd==='head'||cmd==='tail'){
  const a=args.join(' '),m=/^(?:-n\s*|-)?([+-]?\d+)$/.exec(a);if(a&&!m)bad(`${cmd}: invalid option`);
  const n=m?+m[1]:10;return cmd==='head'?n<0?list.slice(0,n):list.slice(0,n):/^(-n\s*)?\+/.test(a)?list.slice(n-1):n===0?[]:list.slice(-Math.abs(n));
 }
 if(cmd==='grep'){
  const o={},pats=[];let i=0;
  for(;i<args.length;i++){
   const w=args[i];
   if(w==='--'){i++;break}
   if(/^-[ABC]$/.test(w)){o[w[1]]=+args[++i];continue}
   if(/^-[ABC]\d+$/.test(w)){o[w[1]]=+w.slice(2);continue}
   if(w==='-e'){if(args[i+1]===undefined)bad('grep: missing pattern');pats.push(args[++i]);continue}
   if(w==='--color'||/^--color=/.test(w))continue;
   if(/^-[a-zA-Z]+$/.test(w)){for(const c of w.slice(1)){if(!'EiPvcnowxhqF'.includes(c))bad(`grep: invalid option -- '${c}'`);o[c]=1}continue}
   break;
  }
  if(!pats.length){if(args[i]===undefined)bad('Usage: grep [OPTION]... PATTERNS [FILE]...');pats.push(args[i])}
  // Sem -E, só \| \+ \? \( \) têm significado especial; os sinais soltos são texto.
  const src=pats.map(p=>o.F?p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'):o.E||o.P?p:p.replace(/\\?[|+?(){}]/g,m=>m[0]==='\\'?m[1]:'\\'+m)).map(p=>o.w?`\\b(?:${p})\\b`:o.x?`^(?:${p})$`:`(?:${p})`).join('|');
  const re=compileFilter(cmd,src,o.i,bad,pt);
  const hit=list.map(l=>re.test(l)!==!!o.v);
  if(o.c)return[String(hit.filter(Boolean).length)];
  if(o.q)return[];
  if(o.o){
   const matches=[];
   if(!o.v)for(const line of list){
    const m=re.matcher(line);
    while(m.find()){
     if(m.end()>m.start())matches.push(m.group());
     if(matches.length>MAX_ROWS)filterLimit(cmd,bad,pt);
    }
   }
   return matches;
  }
  const b=o.B??o.C??0,a=o.A??o.C??0,out=[];let last=-1;
  // Prefix sums avoid rescanning the same context for each line.
  const counts=[0];
  for(const match of hit)counts.push(counts.at(-1)+Number(match));
  list.forEach((l,j)=>{if(counts[Math.min(list.length,j+b+1)]===counts[Math.max(0,j-a)])return;if((a||b)&&last>=0&&j>last+1)out.push('--');out.push((o.n?j+1+(hit[j]?':':'-'):'')+l);last=j});
  return out;
 }
 if(cmd==='base64'){
  const raw=list.join('\n');if(args.some(x=>/^(-d|--decode|-D)$/.test(x))){try{atob(raw.replace(/\s/g,''))}catch{bad('base64: invalid input')}return LAB.unb64(raw.replace(/\s/g,'')).split('\n')}
  // O fim de linha do echo entra na conta, como no terminal real; echo -n tira.
  const full=LAB.b64(raw+(rows.noNewline?'':'\n'));return args.some(x=>/^-w ?0$/.test(x))||args[args.indexOf('-w')+1]==='0'?[full]:full.match(/.{1,76}/g)||[''];
 }
 if(cmd==='cut'){
  let d='\t',f=null,c=null;for(let i=0;i<args.length;i++){const m=/^-([dfc])(.*)$/.exec(args[i]);if(!m)bad(`cut: invalid option '${args[i]}'`);const v=m[2]||args[++i];if(m[1]==='d')d=v;else if(m[1]==='f')f=v;else c=v}
  if(!f&&!c)bad('cut: you must specify a list of bytes, characters, or fields');
  const want=(f||c).split(',').map(x=>{const [a,b]=x.split('-');return x.includes('-')?[+a||1,b?+b:1e9]:[+a,+a]}),on=n=>want.some(([a,b])=>n>=a&&n<=b);
  return list.map(l=>f?l.includes(d)?l.split(d).filter((_,i)=>on(i+1)).join(d):l:[...l].filter((_,i)=>on(i+1)).join(''));
 }
 if(cmd==='awk'){
  let fs=null,i=0;if(/^-F/.test(args[0]||'')){fs=args[0].slice(2)||args[1];i=args[0].length>2?1:2}
  const m=/^\s*(?:(NR\s*(?:==|!=|>=|<=|>|<)\s*\d+|\/((?:[^/\\]|\\.)*)\/|\$(\d+)\s*(==|!=|~)\s*(?:"([^"]*)"|\/([^/]*)\/|(\d+)))\s*)?(?:\{\s*print\s*([^}]*?)\s*\})?\s*$/.exec(args[i]||'');
  if(!m||!args[i]?.trim())bad("awk: use '{print $1}', 'NR>1 {print $2}' or '/text/ {print $1}'");
  const separator=fs&&fs!=='\\t'&&fs.length>1?compileFilter(cmd,fs,false,bad,pt):null;
  const condition=m[2]!==undefined||m[4]==='~'?compileFilter(cmd,m[2]??m[6],false,bad,pt):null;
  return list.flatMap((l,n)=>{
   const F=separator?separator.split(l,-1):fs?l.split(fs==='\\t'?'\t':fs):l.trim().split(/\s+/),get=k=>k==='0'?l:F[+k-1]??'';
   if(m[1]){const nr=/^NR\s*(==|!=|>=|<=|>|<)\s*(\d+)/.exec(m[1]);let ok;
    if(nr)ok={'==':n+1===+nr[2],'!=':n+1!==+nr[2],'>':n+1>+nr[2],'<':n+1<+nr[2],'>=':n+1>=+nr[2],'<=':n+1<=+nr[2]}[nr[1]];else if(m[2]!==undefined)ok=condition.test(l);else{const v=get(m[3]);ok=m[4]==='~'?condition.test(v):(v===(m[5]??m[7]))===(m[4]==='==')}
    if(!ok)return[]}
   if(m[8]===undefined||m[8]==='')return[l];
   return[m[8].split(',').map(p=>(p.match(/"[^"]*"|\$NF|\$\d+|NR|NF/g)||[]).map(t=>t[0]==='"'?t.slice(1,-1).replace(/\\t/g,'\t').replace(/\\n/g,'\n'):t==='$NF'?F.at(-1):t==='NR'?n+1:t==='NF'?F.length:get(t.slice(1))).join('')).join(' ')];
  });
 }
 if(cmd==='sed')return sed(args,list,bad,pt);
 if(cmd==='nl')return list.map((l,i)=>String(i+1).padStart(6)+'\t'+l);
 bad(cmd+': unsupported');
}
Object.assign(LAB,{words,sequence,filter});

/* ---------- correção ---------- */
/** O que as tarefas podem conferir. api só precisa de get e list, para as mesmas conferências valerem num cluster real. */
LAB.query=function(api,{file=()=>null,host=()=>({}),disk=()=>null,up=()=>true,saved=()=>null,audit=()=>null,local=false}={}){
 const pod=ref=>{if(ref===null)return null;const [ns,name]=ref.split('/');return api.get('Pod',ns,name)||{metadata:{name,namespace:ns,labels:name==='dns'?{'k8s-app':'kube-dns'}:{app:name}},spec:{containers:[]}}};
 const q={local,volumeFiles:api.volumeFiles,get:(k,ns,n)=>api.get(k,ns,n),list:(k,ns)=>api.list(k,ns),host,disk,up,saved,audit,
  sealed:(ns,n)=>api.sealed?.get(api.get('Secret',ns,n).metadata.uid),
  file:p=>{const t=file(p);if(t===null||t===undefined)throw new Error('no file');return t},
  secret:(ns,n)=>Object.fromEntries(Object.entries(api.get('Secret',ns,n).data||{}).map(([k,v])=>[k,LAB.unb64(v)])),
  ready:p=>!!p?.status?.conditions?.some(c=>c.type==='Ready'&&c.status==='True'),
  pods:(ns,l)=>api.list('Pod',ns).filter(p=>!p.metadata.deletionTimestamp&&LAB.matches({matchLabels:l},p.metadata.labels)),
  rolled:(ns,n,want)=>{const d=api.get('Deployment',ns,n),s=d.status||{};return d.spec.replicas===want&&s.updatedReplicas===want&&s.availableReplicas===want&&s.replicas===want},
  endpoints:(ns,svc)=>api.list('EndpointSlice',ns).filter(e=>e.metadata.labels?.['kubernetes.io/service-name']===svc).flatMap(e=>(e.endpoints||[]).filter(x=>x.conditions?.ready).flatMap(x=>(e.ports||[]).map(p=>({port:p.port,name:p.name,ip:x.addresses[0],pod:api.get('Pod',ns,x.targetRef?.name)})))),
  routes:(ns,n)=>(api.get('Ingress',ns,n).spec.rules||[]).flatMap(r=>(r.http?.paths||[]).map(p=>({host:r.host,path:p.path,type:p.pathType,service:p.backend.service.name,port:p.backend.service.port.number}))),
  can:(user,verb,kind,ns='',o={})=>LAB.can(api,{user},verb,LAB.byKind[kind],LAB.byKind[kind].namespaced?ns:'',o),
  reach:(a,b,port,proto)=>LAB.reach(api,pod(a),pod(b),port,proto),
  violations:(level,spec)=>LAB.podSecurity(spec,level),
  env:(ns,c)=>{const out={};for(const f of c.envFrom||[]){const o=f.configMapRef?api.get('ConfigMap',ns,f.configMapRef.name)?.data:q.secret(ns,f.secretRef.name);for(const [k,v] of Object.entries(o||{}))out[(f.prefix||'')+k]=v}
   for(const e of c.env||[]){const v=e.valueFrom;out[e.name]=v?.configMapKeyRef?api.get('ConfigMap',ns,v.configMapKeyRef.name)?.data?.[v.configMapKeyRef.key]:v?.secretKeyRef?q.secret(ns,v.secretKeyRef.name)[v.secretKeyRef.key]:e.value}return out}};
 return q;
};
/** [{ok, weight}] na ordem de task.checks e a fração de pontos. Um critério que quebra (objeto ausente) não foi cumprido. */
LAB.grade=function(task,q){
 const list=task.checks.map(([,,ok,weight=2])=>{let hit=false;try{hit=!!ok(q)}catch{}return{ok:hit,weight}}),all=list.reduce((n,x)=>n+x.weight,0);
 // Os critérios de peso 1 conferem o que não podia mudar; sozinhos, não são resposta.
 return{list,score:list.some(x=>x.ok&&x.weight>1)?list.reduce((n,x)=>n+(x.ok?x.weight:0),0)/all:0};
};

/* ---------- sessão ---------- */
/** task: tarefa de data/lab/tasks.js. now: relógio, para refazer uma sessão gravada. */
/**
 * sed com o que se usa numa prova: s, d, p, a, i e c; endereços por número, $, /texto/ e intervalos; -n, -E, -e e vários comandos.
 * args sem o nome do arquivo.
 */
function sed(args,list,bad,pt){
 const size=filterSize(list,'sed',bad,pt);
 const limit=()=>filterLimit('sed',bad,pt);
 let quiet=false,ext=false;const scripts=[],rest=[];
 for(let i=0;i<args.length;i++){const w=args[i];if(w==='-e')scripts.push(args[++i]??'');else if(/^-[nEr]+$/.test(w)){quiet=quiet||w.includes('n');ext=ext||/[Er]/.test(w)}else rest.push(w)}
 if(!scripts.length)scripts.push(rest.shift()??bad('Usage: sed [OPTION]... {script} [input-file]...'));
 // Os padrões ficam guardados e são compilados juntos, depois da leitura: {re} é o texto, {f} as opções.
 const cmds=[],sources=[],re=(source,f='')=>{sources.push({source,f});return sources.length-1};
 for(let src of scripts){
  while(src=src.replace(/^[\s;]+/,'')){
   const at=[];let m;
   for(let n=0;n<2;n++){
    if(m=/^(\d+|\$)/.exec(src)){at.push(m[1]==='$'?'$':+m[1]);src=src.slice(m[0].length)}
    else if(m=/^\/((?:\\.|[^/])*)\//.exec(src)){at.push({at:re(m[1].replace(/\\\//g,'/'))});src=src.slice(m[0].length)}
    else break;
    if(!n&&src[0]===',')src=src.slice(1);else break;
   }
   src=src.replace(/^\s+/,'');const not=src[0]==='!';if(not)src=src.slice(1);
   const c=src[0];src=src.slice(1);
   if(c==='d'||c==='p'){cmds.push({at,not,c});continue}
   if('aic'.includes(c)&&c){m=/^\s*(?:\\\n?)?([^\n]*)/.exec(src);cmds.push({at,not,c,text:m[1].replace(/\\n/g,'\n')});src=src.slice(m[0].length);continue}
   if(c!=='s')bad("sed: -e expression #1, char 1: unknown command: `"+(c||'')+"'");
   const d=src[0],part=[''];let k=1;for(;k<src.length&&part.length<3;k++){if(src[k]==='\\'&&k+1<src.length){part[part.length-1]+=src[k+1]===d?d:src[k]+src[k+1];k++}else if(src[k]===d)part.push('');else part[part.length-1]+=src[k]}
   if(part.length<3)bad("sed: -e expression #1, char "+(k+1)+": unterminated `s' command");
   m=/^[gpiI]*/.exec(src.slice(k));src=src.slice(k+m[0].length);
   cmds.push({at,not,c,re:re(part[0],(m[0].includes('g')?'g':'')+(/i/i.test(m[0])?'i':'')),to:part[1],show:m[0].includes('p')});
  }
 }
 if(cmds.length>64||sources.length>32||size*cmds.length>4194304)limit();
 const built=[];
 for(const s of sources){
  // Mantém o limite pedagógico para repetições aninhadas mesmo com RE2.
  if(s.source.length>MAX_PATTERN||/[+*}]\\?\)\\?[+*{]/.test(s.source))bad("sed: "+(pt?'padrão longo ou repetido demais para este laboratório':'pattern too long or too nested for this lab'));
  const source=ext?s.source:s.source.replace(/\\?[|+?(){}]/g,m=>m[0]==='\\'?m[1]:'\\'+m);
  built.push(compileFilter('sed',source,s.f.includes('i'),bad,pt));
 }
 const out=[],on=cmds.map(()=>null);
 let output=0,expanded=0,work=0;
 function emit(line){
  output+=line.length+1;
  if(output>MAX_FILTER||out.length>=MAX_ROWS)limit();
  out.push(line);
 }
 function substitute(line,c){
  const matcher=built[c.re].matcher(line);
  const replace=(...groups)=>{
   const value=c.to.replace(/\\(.)|&/g,(x,key)=>{
    const part=x==='&'?groups[0]:/\d/.test(key)?(+key<=matcher.groupCount()?groups[+key]??'':''):key==='n'?'\n':key==='t'?'\t':key;
    expanded+=part.length;if(expanded>MAX_FILTER)limit();
    return part;
   });
   work+=value.length+1;if(work>2*MAX_FILTER)limit();
   changed=true;
   return value;
  };
  let changed=false;
  const result=sources[c.re].f.includes('g')?matcher.replaceAll(replace):matcher.replaceFirst(replace);
  if(result.length>MAX_FILTER)limit();
  if(changed&&c.show)emit(result);
  return result;
 }
 list.forEach((line,i)=>{
  let l=line,gone=false;const after=[],is=a=>a==='$'?i===list.length-1:typeof a==='number'?i+1===a:built[a.at].test(l);
  for(const [n,c] of cmds.entries()){
   let hit=!c.at.length||c.at.length===1&&is(c.at[0]);
   if(c.at.length===2){if(on[n]){hit=true;if(typeof c.at[1]==='number'?i+1>=c.at[1]:is(c.at[1]))on[n]=null}else if(is(c.at[0])){hit=true;on[n]=typeof c.at[1]==='number'&&c.at[1]<=i+1?null:1}}
   if(hit===c.not)continue;
   if(c.c==='d'){gone=true;break}if(c.c==='p')emit(l);if(c.c==='a')after.push(c.text);if(c.c==='i')emit(c.text);if(c.c==='c'){emit(c.text);gone=true;break}
   if(c.c==='s')l=substitute(l,c);
  }
  if(!gone&&!quiet)emit(l);after.forEach(emit);
 });
 const lines=out.flatMap(l=>l.split('\n'));
 filterSize(lines,'sed',bad,pt);
 return lines;
}
/** sed ARQUIVO…, sed -i e sed depois de um pipe. */
function sedFiles(args,rows,read,bad,save,pt){
 const inplace=args.filter(a=>/^-i/.test(a)||/^-[nEr]+i$/.test(a)),opts=[],names=[];let script=args.includes('-e')?0:1;
 for(let i=0;i<args.length;i++){const w=args[i];if(inplace.includes(w)){if(/^-[nEr]/.test(w))opts.push(w.slice(0,-1));continue}if(w==='-e'){opts.push(w,args[++i]);continue}if(/^-[nEr]+$/.test(w)){opts.push(w);continue}if(/^-./.test(w))bad(`sed: invalid option -- '${w.replace(/^-+/,'')[0]}'`);if(script){script=0;opts.push(w);continue}names.push(w)}
 if(inplace.length){
  if(!names.length)bad('sed: no input files');
  const keep=inplace[0].slice(2),updates=[];
  let total=0;
  for(const name of names){
   const old=read(name),next=sed(opts,old.map(text),bad,pt);
   total+=filterSize(next,'sed',bad,pt);
   if(total>MAX_FILTER)filterLimit('sed',bad,pt);
   updates.push({name,old,next});
  }
  for(const {name,old,next} of updates){if(keep)save(name+keep,old);save(name,next)}
  return [];
 }
 return sed(opts,names.length?names.flatMap(n=>read(n).map(text)):rows.map(text),bad,pt);
}
/** sha256sum de arquivos, da entrada e com -c, que confere uma lista. */
function sums(args,rows,read,bad){
 const check=args.some(a=>/^(-c|--check)$/.test(a)),names=args.filter(a=>!a.startsWith('-')),body=r=>r.map(text).join('\n')+(r.noNewline?'':'\n');
 if(!check)return names.length?names.map(n=>LAB.sha256(body(read(n)))+'  '+n):[LAB.sha256(body(rows))+'  -'];
 let wrong=0;const list=(names.length?names.flatMap(n=>read(n)):rows).map(text).filter(l=>l.trim()),out=list.map(l=>{const m=/^([0-9a-f]{64}) [ *](.+)$/.exec(l);if(!m)bad('sha256sum: no properly formatted checksum lines found');let ok=false;try{ok=LAB.sha256(body(read(m[2])))===m[1]}catch{bad(`sha256sum: ${m[2]}: No such file or directory`)}if(!ok)wrong++;return m[2]+(ok?': OK':': FAILED')});
 if(wrong){out.code=1;out.said=`sha256sum: WARNING: ${wrong} computed checksum${wrong>1?'s':''} did NOT match`}
 return out;
}
LAB.session=function({lang='en',seed='lab',now=()=>Date.now(),task,namespace}={}){
 // O cluster nasceu semanas antes e a preparação da tarefa rodou há pouco: as idades ficam plausíveis.
 let shift=-38*864e5;const C=LAB.cluster({seed,now:()=>now()+shift}),K=LAB.kubectl(C,{lang,context:{namespace:namespace||'default'}}),vars={},aliases={k:'kubectl'},past=[];
 let host='base',L=lang;
 const pt=()=>L==='pt',say=(a,b)=>pt()?a:b;
 LAB.start(C);for(const e of C.list('Event'))C.remove('Event',e.metadata.namespace,e.metadata.name);
 C.hosts=Object.fromEntries(C.list('Node').map(n=>[n.metadata.name,{kubelet:true,enabled:true}]));
 const shell=window.K8SPracticeShell.create({names:()=>[],example:()=>null,readonly:()=>'',editable:true,full:true,home:'root',folders:['root','opt','opt/answers','tmp','etc','var','var/lib','var/log'],extra:['cut','awk','nl'],own:{sha256sum:sums,sed:(...args)=>sedFiles(...args,pt())},
  filter:(rows,args)=>filter(rows,args,m=>{throw Object.assign(new Error(m),{shell:true})},pt()),
  command:(source,read,input)=>{
   const [cmd,...rest]=words(source),real=aliases[cmd]?.split(' ')||[cmd];
   if(real[0]==='kubectl'&&H.refused()&&!rest.some(a=>a==='--help'||a==='-h')&&!/^(help|options|explain|config|kustomize)$/.test(rest[0]||'')&&!rest.some(a=>/^--dry-run(=client)?$/.test(a)))return H.refused();
   if(real[0]==='kubectl'){const r=K.run([...real.slice(1),...rest],{server:H.version,read:n=>{try{return read(n)}catch{throw Object.assign(new Error(`error: the path "${n}" does not exist`),{shell:true})}},input,fs:disk});track(rest,r);return r}
   return tool(cmd,rest,read);
  }});
 const env={shell,put:(name,body)=>shell.put(name.replace(/^\//,''),body),file:name=>shell.file(name.replace(/^\//,''))};
 /** Pedidos do kubectl que o log de auditoria mostra: verbo da API, tipo, namespace e nome. */
 function track(args,r){
  if(!H.audit||r.err||args.some(a=>/^--dry-run/.test(a)))return;
  const pos=[];let ns='';for(let i=0;i<args.length;i++){const w=args[i],m=/^(?:-n|--namespace)(?:=(.+))?$/.exec(w);if(m){ns=m[1]||args[++i];continue}if(/^-[olf]$/.test(w)){i++;continue}if(!w.startsWith('-'))pos.push(w)}
  const API={get:'get',describe:'get',delete:'delete',edit:'patch',patch:'patch',label:'patch',annotate:'patch',scale:'patch',set:'patch',create:'create',run:'create'}[pos[0]];
  const done=[...r.txt.matchAll(/^([a-z]+)(?:\.[a-z0-9.]+)?\/([\w.-]+) (created|configured|patched|labeled|annotated|scaled|replaced|edited)/gm)];
  if(done.length){for(const [,kind,name,what] of done){const k=LAB.kindOf(kind);if(k)H.record(what==='created'?'create':what==='replaced'?'update':'patch',k,k.namespaced?ns||K.ctx.namespace:'',name)}return}
  const [type,slash]=(pos[1]||'').split('/'),k=API&&type&&LAB.kindOf(type.split(',')[0]);if(!k)return;const name=slash||pos[2]||'';
  H.record(API==='get'&&!name?'list':API,k,k.namespaced?ns||K.ctx.namespace:'',name);
 }
 // A mesma pasta de arquivos, com caminho absoluto, para kubectl -k e helm.
 const plain=p=>p.replace(/^\/+/,'').replace(/\/+$/,'');
 const disk={resolve:p=>{const out=p.startsWith('/')?[]:plain(shell.cwd()).split('/').filter(Boolean);for(const x of p.split('/'))if(x==='..')out.pop();else if(x&&x!=='.')out.push(x);return'/'+out.join('/')},stat:p=>shell.kind(plain(p)),text:p=>shell.file(plain(p))};
 const H=LAB.host({C,shell,say});let charts=null;H.start();
 shift=-9e5;
 function tool(cmd,rest,read){
  if(cmd==='sudo')return rest.length?rest[0]==='-i'||rest[0]==='su'?{txt:''}:tool(rest[0],rest.slice(1),read):{txt:'usage: sudo command',err:1};
  if(cmd==='etcdctl')return H.etcdctl(rest,vars);if(cmd==='etcdutl')return H.etcdutl(rest);if(cmd==='kubeadm')return H.kubeadm(rest);if(/^apt(-get|-mark|-cache)?$/.test(cmd))return H.apt(cmd,rest);
  if(cmd==='helm')return(charts=charts||LAB.helm({C,K,fs:disk,shell,say,help:H.help,ns:()=>K.ctx.namespace,refused:H.refused})).run(rest);
  if(cmd==='date')return{txt:new Date(C.now()).toUTCString().replace('GMT','UTC')};
  if(cmd==='clear')return{clear:true};
  if(cmd==='hostname')return{txt:host};
  if(cmd==='whoami')return{txt:'root'};
  if(cmd==='ssh'){
   if(host!=='base')return{txt:say('Saia deste node antes de entrar em outro (exit).','Leave this node before opening another one (exit).'),err:1};
   if(!C.hosts[rest[0]])return{txt:`ssh: Could not resolve hostname ${rest[0]||''}: Name or service not known`,err:1};
   host=rest[0];H.enter(host);return{txt:say(`# Você está no node ${host}. Digite exit para voltar.`,`# You are on ${host}. Type exit to go back.`)};
  }
  if(cmd==='exit'||cmd==='logout'){if(host==='base')return{txt:''};const h=host;host='base';H.enter('base');return{txt:`logout\nConnection to ${h} closed.`}}
  if(['systemctl','journalctl','crictl','service'].includes(cmd))return host==='base'?{txt:say(`${cmd}: rode no node. Entre com ssh NOME.`,`${cmd}: run it on the node. Connect with ssh NAME.`),err:1}:unit(cmd,rest);
  if(cmd==='curl'||cmd==='wget')return{txt:say('# Teste de dentro do cluster: kubectl run t --image=busybox --rm -it --restart=Never -- wget -qO- http://servico','# Test from inside the cluster: kubectl run t --image=busybox --rm -it --restart=Never -- wget -qO- http://service'),err:1};
  if(cmd==='help')return{txt:help(),help:true};
  if(cmd==='vim'||cmd==='nano'||cmd==='vi')return{txt:'vim FILE',err:1};
  return{txt:`${cmd}: command not found`,err:1};
 }
 const clock=t=>{const d=new Date(t);return`${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]} ${d.toISOString().slice(0,19).replace('T',' ')} UTC`};
 function unit(cmd,rest){
  const h=C.hosts[host];
  if(cmd==='crictl')return H.crictl(rest);
  if(cmd==='journalctl'){if(!/kubelet/.test(rest.join(' ')))return{txt:'-- No entries --'};return{txt:h.log?.length?h.log.join('\n'):`${clock(C.now()).slice(4,23)} ${host} systemd[1]: ${h.kubelet?'Started':'Stopped'} kubelet.service - kubelet: The Kubernetes Node Agent.`}}
  const verb=cmd==='service'?rest[1]:rest.find(x=>!x.startsWith('-')),name=(cmd==='service'?rest[0]:rest.filter(x=>!x.startsWith('-'))[1]||'').replace(/\.service$/,'');
  if(verb==='daemon-reload')return{txt:''};
  if(name==='containerd')return{txt:verb==='status'?`● containerd.service - containerd container runtime\n     Active: active (running)`:''};
  if(name!=='kubelet')return{txt:`Unit ${name||'?'}.service could not be found.`,err:1};
  if(verb==='status'||verb==='is-active')return verb==='is-active'?{txt:h.kubelet?'active':'inactive',err:h.kubelet?0:1}:{txt:[`${h.kubelet?'●':'○'} kubelet.service - kubelet: The Kubernetes Node Agent`,`     Loaded: loaded (/usr/lib/systemd/system/kubelet.service; ${h.enabled?'enabled':'disabled'}; preset: enabled)`,`     Active: ${h.kubelet?'active (running)':'inactive (dead)'}`,'       Docs: https://kubernetes.io/docs/'].join('\n'),err:h.kubelet?0:1};
  if(['start','restart','stop','enable','disable'].includes(verb)){
   if(verb==='enable'||verb==='disable'){h.enabled=verb==='enable';if(rest.includes('--now'))h.kubelet=h.enabled}else h.kubelet=verb!=='stop';
   if(verb==='restart'||verb==='start'||rest.includes('--now')&&h.enabled)H.restart(host);H.sync();C.settle();return{txt:verb==='enable'?'Created symlink /etc/systemd/system/multi-user.target.wants/kubelet.service → /usr/lib/systemd/system/kubelet.service.':verb==='disable'?'Removed "/etc/systemd/system/multi-user.target.wants/kubelet.service".':''};
  }
  return{txt:`Unknown command verb '${verb}'.`,err:1};
 }
 const help=()=>pt()?`Este terminal é simulado e roda no seu navegador.
  kubectl (k)     ${K.verbs.join(' ')}
  Arquivos        vim, cat, ls, cd, cp, mv, rm, mkdir, > e >>
  Filtros         grep, awk, cut, sed, sort, uniq, head, tail, wc, tr, base64, jq
  Nodes           ssh node-1, systemctl, journalctl, crictl, exit
  Control plane   ssh controlplane, vim /etc/kubernetes/manifests/…, etcdctl, etcdutl, kubeadm, apt-get, apt-mark
  Pacotes         helm (repositório https://charts.lab.example), kubectl kustomize e -k
  Atalhos         export do="--dry-run=client -o yaml"   Tab completa   ↑ histórico
O que não é simulado avisa. Pode consultar https://kubernetes.io/docs, como na prova.`:`This terminal is simulated and runs in your browser.
  kubectl (k)     ${K.verbs.join(' ')}
  Files           vim, cat, ls, cd, cp, mv, rm, mkdir, > and >>
  Filters         grep, awk, cut, sed, sort, uniq, head, tail, wc, tr, base64, jq
  Nodes           ssh node-1, systemctl, journalctl, crictl, exit
  Control plane   ssh controlplane, vim /etc/kubernetes/manifests/…, etcdctl, etcdutl, kubeadm, apt-get, apt-mark
  Packages        helm (repository https://charts.lab.example), kubectl kustomize and -k
  Shortcuts       export do="--dry-run=client -o yaml"   Tab completes   ↑ history
Anything not simulated says so. You may use https://kubernetes.io/docs, as in the exam.`;
 /** $(comando): a saída entra na linha, sem o fim de linha. */
 const nested=(s,i)=>{let depth=0,q='';for(let j=i+1;j<s.length;j++){const c=s[j];if(q){if(c===q)q='';continue}if(c==="'"||c==='"')q=c;else if(c==='(')depth++;else if(c===')'&&!--depth)return j}return -1};
 const expand=s=>{let out='',q='';for(let i=0;i<s.length;i++){const c=s[i];if(c==='\\'&&q!=="'"){out+=c+(s[++i]??'');continue}if(c==="'"&&q!=='"')q=q?'':"'";else if(c==='"'&&q!=="'")q=q?'':'"';if(c==='$'&&s[i+1]==='('&&q!=="'"){const j=nested(s,i);if(j>0){const said=one(s.slice(i+2,j)).txt||'';out+=q?said.replace(/(["\\$`])/g,'\\$1'):said.replace(/\n/g,' ');i=j;continue}}if(c==='$'&&q!=="'"){const m=/^\$\{?([A-Za-z_]\w*)\}?/.exec(s.slice(i));if(m){out+=vars[m[1]]??'';i+=m[0].length-1;continue}}out+=c}return out};
 /** *.yaml e web-? fora de aspas viram os nomes que existem; sem nenhum, a palavra fica como está, como no bash. */
 const glob=s=>/[*?]/.test(s)&&!/^(k|kubectl|find)\s/.test(s)?s.replace(/"[^"]*"|'[^']*'|[^\s"']+/g,w=>{
  if(/["'\\]/.test(w[0])||!/^[\w./~*?-]+$/.test(w)||!/[*?]/.test(w))return w;
  const cut=w.lastIndexOf('/')+1,dir=w.slice(0,cut),tail=w.slice(cut);
  if(/[*?]/.test(dir))return w;
  const hit=[...new Set(shell.names(dir).map(n=>n.replace(/\/$/,'').split('/').pop()))].filter(n=>LAB.wild(tail,n)&&(n[0]!=='.'||w[cut]==='.')).sort().map(n=>dir+n);
  return hit.length?hit.join(' '):w}):s;
 function one(raw){
  let line=raw.trim(),m;
  if(/^sudo\s+(?!-i|su\b)/.test(line))line=line.replace(/^sudo\s+/,'');
  if(m=/^(?:export\s+)?([A-Za-z_]\w*)=(.*)$/.exec(line)){if(/^export\s/.test(line)||!/\s\S/.test(m[2].replace(/"[^"]*"|'[^']*'/g,''))){vars[m[1]]=words(expand(m[2])).join(' ');return{txt:''}}}
  if(m=/^alias\s+([\w-]+)=(.*)$/.exec(line)){aliases[m[1]]=words(m[2]).join(' ');return{txt:''}}
  if(/^source\s|^complete\s|^set\s-o|^history\s*$/.test(line))return{txt:/^history/.test(line)?past.map((h,i)=>String(i+1).padStart(5)+'  '+h).join('\n'):''};
  line=expand(line).replace(/(^|\s)~(?=\/|\s|$)/g,'$1/root');
  line=glob(line);
  const first=line.split(/\s/)[0];
  if(aliases[first]&&first!=='k')line=aliases[first]+line.slice(first.length);
  // echo: -n sem fim de linha, -e com \n e \t. O shell da ADR-039 só junta as palavras.
  const set_=/^((?:ETCDCTL|HELM|KUBECONFIG)\w*=\S*\s+)+/.exec(line);if(set_){for(const w of set_[0].trim().split(/\s+/))vars[w.slice(0,w.indexOf('='))]=w.slice(w.indexOf('=')+1);line=line.slice(set_[0].length)}
  try{const r=shell.execute(line,L);H.sync();if(r.editor){const save=r.editor.save;r.editor.save=v=>{const x=save(v);H.sync();return x}}return r}
  catch(e){if(e.shell)return{txt:e.message,err:1};throw e}
 }
 /** Uma linha ou um bloco colado com heredoc. */
 function exec(input){
  // Um comando que fez uma pergunta (kubeadm, apt) recebe a próxima linha como resposta.
  if(H.ask){const answer=H.ask;H.ask=null;const r=answer(input);H.sync();return r}
  const raw=input.replace(/\r/g,'').trim();if(!raw)return{txt:''};
  past.push(raw);
  const doc=/^([\s\S]*?)<<-?\s*(['"]?)(\w+)\2([^\n]*)\n([\s\S]*?)\n?\3\s*$/.exec(raw+'\n');
  if(doc){
   const [,before,quoted,,after,body]=doc,tmp='tmp/.heredoc';shell.put(tmp,quoted?body:expandDoc(body));
   const cmd=(before.trim().replace(/\bcat$/,'cat /'+tmp)+' '+after.trim()).trim(),line=/^cat /.test(cmd)?cmd:/-f\s*-/.test(cmd)?`cat /${tmp} | ${cmd}`:cmd+' < /'+tmp;
   const r=one(line);shell.execute('rm /'+tmp,L);return r;
  }
  const out=[];let last={err:0};
  for(const [op,cmd] of sequence(raw.split('\n').join(' ; ').replace(/\\ ; /g,' '))){
   if(op==='&&'&&last.err||op==='||'&&!last.err)continue;
   last=one(cmd);if(last.editor||last.clear)return{...last,txt:[...out,last.txt].filter(Boolean).join('\n')};
   if(last.txt)out.push(last.txt);
  }
  return{...last,txt:out.join('\n')};
 }
 const expandDoc=t=>{let s=t,i;while((i=s.search(/\$\(/))>=0){const j=nested(s,i);if(j<0)break;s=s.slice(0,i)+(one(s.slice(i+2,j)).txt||'')+s.slice(j+1)}return vars_(s)};
 const vars_=s=>s.replace(/\$\{?([A-Za-z_]\w*)\}?/g,(m,k)=>vars[k]??'');
 task?.world?.(C,env,H);H.sync();
 const setup=(task?.setup||[]).map(line=>({line,...exec(line)}));past.length=0;C.settle();shift=0;task?.prepared?.(C);
 const query=()=>LAB.query(C,{file:p=>env.file(p),host:n=>C.hosts[n],disk:(n,p)=>H.file(n,p),up:()=>!C.down,saved:p=>H.saved(p),audit:e=>H.state['kube-apiserver'].ok&&H.audit?LAB.auditLevel(H.policy(),e):null});
 return{C,K,exec,env,past,setup,query,grade:()=>{C.settle();return LAB.grade(task,query())},prompt:()=>host==='base'?'$':`root@${host}:~#`,host:()=>host,setLang:l=>{L=l;K.setLang(l)}};
};
})();
