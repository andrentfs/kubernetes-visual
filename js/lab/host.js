/* Kubernetes Visual — js/lab/host.js (ADR-044)
   O lado do node: manifestos estáticos lidos pelo kubelet, dados do etcd, etcdctl, etcdutl, kubeadm, apt e crictl.
   As saídas foram comparadas com kubeadm v1.37.4, etcd v3.7.0 e apt 2.8 num control plane criado pelo kubeadm. O que não é
   simulado avisa. Nada aqui toca em máquina nenhuma: os arquivos são os do shell do laboratório. */
(function(){
'use strict';
const LAB=window.K8SLAB,IP='192.168.1.10',DIR='etc/kubernetes/manifests/',PKI='etc/kubernetes/pki/',DATA='var/lib/etcd';
const TREES=['etc/kubernetes','var/lib/kubelet','var/lib/etcd'],ETCD={'1.36':'3.6.8-0','1.37':'3.7.0-0'},DNS={'1.36':'v1.14.2','1.37':'v1.14.6'};
const PKGS=['1.37.4-1.1','1.37.3-1.1','1.37.2-1.1','1.37.1-1.1','1.37.0-1.1','1.36.0-1.1'],minor=v=>v.replace(/^v/,'').split('.').slice(0,2).join('.');
const PARTS=['etcd','kube-apiserver','kube-controller-manager','kube-scheduler'];
// Só o cabeçalho de um PEM: não é chave de verdade. Montado aqui para nenhum arquivo do site parecer guardar uma.
const pem=(what,seed)=>`-----BEGIN ${what}-----\n${LAB.b64('laboratorio '+seed+' '.repeat(40)).slice(0,64)}\n-----END ${what}-----`;
LAB.pem=pem;
/** Quem assinou cada certificado de cliente que o etcd aceita. */
const CLIENTS={[PKI+'etcd/server']:1,[PKI+'etcd/peer']:1,[PKI+'etcd/healthcheck-client']:1,[PKI+'apiserver-etcd-client']:1};
const LEAF=['apiserver','apiserver-etcd-client','apiserver-kubelet-client','front-proxy-client','etcd/healthcheck-client','etcd/peer','etcd/server'];
// Opções que apontam para um arquivo que o componente lê ao subir.
const READS=['audit-policy-file','encryption-provider-config','admission-control-config-file','client-ca-file','tls-cert-file','tls-private-key-file','etcd-cafile','etcd-certfile','etcd-keyfile','kubelet-client-certificate','kubelet-client-key','service-account-key-file','service-account-signing-key-file','kubeconfig','authentication-kubeconfig','authorization-kubeconfig','root-ca-file','cert-file','key-file','trusted-ca-file','peer-cert-file','peer-key-file','peer-trusted-ca-file','cluster-signing-cert-file','cluster-signing-key-file','authentication-config','authorization-config','requestheader-client-ca-file','proxy-client-cert-file','proxy-client-key-file'];
const PLUGINS='AlwaysAdmit AlwaysDeny AlwaysPullImages CertificateApproval CertificateSigning CertificateSubjectRestriction ClusterTrustBundleAttest DefaultIngressClass DefaultStorageClass DefaultTolerationSeconds DenyServiceExternalIPs EventRateLimit ExtendedResourceToleration ImagePolicyWebhook LimitPodHardAntiAffinityTopology LimitRanger MutatingAdmissionPolicy MutatingAdmissionWebhook NamespaceAutoProvision NamespaceExists NamespaceLifecycle NodeDeclaredFeatureValidator NodeRestriction OwnerReferencesPermissionEnforcement PersistentVolumeClaimResize PodGroupProtection PodNodeSelector PodResizeValidator PodSecurity PodTolerationRestriction PodTopologyLabels Priority ResourceQuota RuntimeClass ServiceAccount StorageObjectInUseProtection TaintNodesByCondition ValidatingAdmissionPolicy ValidatingAdmissionWebhook'.split(' ');
const LEVELS=['None','Metadata','Request','RequestResponse'];

/** O nível que uma política de auditoria dá a um pedido: vale a primeira regra que casa. e: {verb, group, resource, ns, name, user, groups}. */
LAB.auditLevel=function(policy,e){
 const r=(policy?.rules||[]).find(r=>(!r.verbs?.length||r.verbs.includes(e.verb))&&(!r.users?.length||r.users.includes(e.user))&&(!r.userGroups?.length||r.userGroups.some(g=>(e.groups||[]).includes(g)))&&(!r.nonResourceURLs?.length)&&
  (!r.namespaces?.length||r.namespaces.includes(e.ns||''))&&(!r.resources?.length||r.resources.some(x=>(x.group||'')===(e.group||'')&&(!x.resources?.length||x.resources.some(n=>n===e.resource||n==='*'))&&(!x.resourceNames?.length||x.resourceNames.includes(e.name)))));
 return r?r.level:'None';
};
LAB.host=function({C,shell,say,version='v1.37.4'}){
 const D=LAB.hostData,Y=()=>globalThis.jsyaml,H={state:{},snaps:{},ask:null},plain=p=>p.replace(/^\/+/,'').replace(/\/+$/,'');
 let where='base',trees={},data='live',next=1;
 const nodes=C.list('Node').map(n=>n.metadata.name),bad=(txt,err=1)=>({txt,err});
 const fill=(t,v)=>t.replace(/\{v\}/g,v).replace(/\{e\}/g,ETCD[minor(v)]);
 function plant(node,v){
  const files={},dirs=['etc/kubernetes','var/lib/kubelet'],cp=node==='controlplane',put=(p,t)=>{files[p]=t;const d=p.split('/');for(let i=1;i<d.length;i++)dirs.push(d.slice(0,i).join('/'))};
  put('var/lib/kubelet/config.yaml',D.kubelet);put(PKI+'ca.crt',pem('CERTIFICATE','ca'));put('etc/kubernetes/kubelet.conf','# kubeconfig: system:node:'+node);
  if(cp){
   for(const n of PARTS)put(DIR+n+'.yaml',fill(D.manifests[n],v));
   for(const n of [...LEAF,'ca','front-proxy-ca','etcd/ca']){put(PKI+n+'.crt',pem('CERTIFICATE',n));put(PKI+n+'.key',pem('RSA PRIVATE '+'KEY',n))}
   put(PKI+'sa.key',pem('RSA PRIVATE '+'KEY','sa'));put(PKI+'sa.pub',pem('PUBLIC KEY','sa'));
   for(const n of ['admin','super-admin','controller-manager','scheduler'])put('etc/kubernetes/'+n+'.conf','# kubeconfig: '+n);
   put(DATA+'/member/snap/db','etcd live');dirs.push(DATA+'/member/wal');
  }
  return{files,dirs:[...new Set(dirs)]};
 }
 // Cada node tem as suas pastas do Kubernetes; /root, /opt e /tmp são as mesmas em todo lugar.
 function setup(v){
  version=v;trees={base:{files:{},dirs:[]}};
  for(const n of nodes){trees[n]=plant(n,v);const h=C.hosts[n];h.version=v;h.pkg={kubeadm:v.slice(1)+'-1.1',kubelet:v.slice(1)+'-1.1',kubectl:v.slice(1)+'-1.1'};h.hold=['kubeadm','kubectl','kubelet']}
 }
 setup(version);
 H.enter=node=>{trees[where]=shell.lift(TREES);where=node;shell.plant(trees[node])};
 /** Arquivo de um node, esteja a pessoa nele ou não. */
 H.file=(node,p)=>{const k=plain(p);if(node===where||!TREES.some(t=>k===t||k.startsWith(t+'/')))return shell.file(k);return trees[node]?.files[k]??null};
 H.put=(node,p,text)=>{const k=plain(p);if(node===where||!TREES.some(t=>k.startsWith(t+'/')))return shell.put(k,text);trees[node].files[k]=text;const d=k.split('/');for(let i=1;i<d.length;i++){const x=d.slice(0,i).join('/');if(!trees[node].dirs.includes(x))trees[node].dirs.push(x)}};
 const drop=(node,p)=>{const k=plain(p);if(node===where)shell.unlink(k);else delete trees[node].files[k]};
 const kind=(node,p)=>{const k=plain(p);if(node===where||!TREES.some(t=>k===t||k.startsWith(t+'/')))return shell.kind(k);const t=trees[node];return k in t.files?'file':t.dirs.includes(k)?'dir':null};
 /** Um cluster mais antigo, para as tarefas de atualização. */
 H.old=v=>{
  setup(v);for(const n of nodes){const o=C.raw('Node','',n);o.status.nodeInfo.kubeletVersion=v}
  images(v,'controlplane');where='base';last='';sync();
 };
 function images(v,cp){
  for(const [k,name,image] of [['DaemonSet','kube-proxy','registry.k8s.io/kube-proxy:'+v],['Deployment','coredns','registry.k8s.io/coredns/coredns:'+DNS[minor(v)]]]){const o=C.get(k,'kube-system',name);if(!o)continue;o.spec.template.spec.containers[0].image=image;C.update(o,{system:true})}
 }

 /* ---------- kubelet: manifestos estáticos ---------- */
 const parsed=new Map();
 function manifest(text){if(!parsed.has(text)){let o=null;try{o=Y().load(text)}catch{}if(parsed.size>40)parsed.clear();parsed.set(text,o)}return parsed.get(text)}
 /** O caminho do container vira caminho do host pelo volume que o cobre; sem volume, o arquivo não existe lá dentro. */
 function outside(pod,p){
  const c=pod.spec.containers[0],m=(c.volumeMounts||[]).filter(m=>p===m.mountPath||p.startsWith(m.mountPath.replace(/\/$/,'')+'/')).sort((a,b)=>b.mountPath.length-a.mountPath.length)[0],v=m&&(pod.spec.volumes||[]).find(v=>v.name===m.name);
  return v?.hostPath?v.hostPath.path.replace(/\/$/,'')+p.slice(m.mountPath.replace(/\/$/,'').length):null;
 }
 const clock=()=>{const d=new Date(C.now()).toISOString();return`${d.slice(5,7)}${d.slice(8,10)} ${d.slice(11,19)}.000000`};
 const E=(name,line)=>name==='etcd'?`{"level":"fatal","ts":"${new Date(C.now()).toISOString()}","caller":"etcdmain/etcd.go:172","msg":"listener failed","error":${JSON.stringify(line)}}`:`E${clock()}       1 run.go:72] "command failed" err=${JSON.stringify(line)}`;
 const HEAD=(f,p)=>({'encryption-provider-config':`error while parsing file: error while loading file: error reading encryption provider configuration file "${p}": `,'audit-policy-file':`loading audit policy file: failed to read file path "${p}": `,'etcd-cafile':'error creating storage factory: ','admission-control-config-file':`failed to apply admission: failed to read plugin config: unable to read admission control configuration from "${p}" [`})[f]||'';
 /** O que o API server v1.37.4 responde a uma política de auditoria ou a uma configuração de criptografia ruim; '' se serve. */
 function auditError(p,file){
  const end=': from file '+file;if(!p||typeof p!=='object'||p.kind!=='Policy'||p.apiVersion!=='audit.k8s.io/v1')return'failed decoding'+end;
  if(!p.rules?.length)return'loaded illegal policy with 0 rules'+end;
  const i=p.rules.findIndex(r=>!LEVELS.includes(r?.level));
  return i<0?'':`rules[${i}].level: Unsupported value: ${JSON.stringify(p.rules[i]?.level||'')}: supported values: "None", "Metadata", "Request", "RequestResponse"${end}`;
 }
 function sealError(p){
  if(!p||p.kind!=='EncryptionConfiguration'||!p.resources?.length)return'error decoding encryption provider configuration file';
  for(const [i,r] of p.resources.entries()){
   if(!r.providers?.length)return`resources[${i}].providers: Required value: at least one resources[${i}].providers is required`;
   for(const [j,x] of r.providers.entries())for(const k of ['aescbc','aesgcm','secretbox'])if(x&&x[k])for(const [n,y] of (x[k].keys||[]).entries()){
    const at=`resources[${i}].providers[${j}].${k}.keys[${n}].secret: Invalid value: "REDACTED": `;let raw=null;try{raw=atob(y.secret||'')}catch{}
    if(raw===null||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(y.secret))return at+'secrets must be base64 encoded';
    const sizes=k==='secretbox'?[32]:[16,24,32];if(!sizes.includes(raw.length))return at+`secret is not of the expected length, got ${raw.length}, expected one of [${sizes.join(' ')}]`;
   }
  }
  return'';
 }
 /** null quando o componente sobe; senão, {why, log}. */
 function start(name,pod){
  const c=pod.spec?.containers?.[0],argv=[...(c?.command||[]),...(c?.args||[])];
  const img=new RegExp('^registry\\.k8s\\.io/'+name+':(.+)$').exec(c?.image||''),known=name==='etcd'?/^3\.[67]\.\d+-0$/:/^v1\.3[67]\.\d+$/;
  if(!img||!known.test(img[1]))return{why:'ImagePullBackOff',log:''};
  if(argv[0]!==name)return{why:'RunContainerError',log:''};
  const flags={},list=D.flags[name].split(' ');
  for(const w of argv.slice(1)){
   const m=/^--([^=]+)(?:=([\s\S]*))?$/.exec(w);if(!m)return{why:'CrashLoopBackOff',log:`Error: unknown command ${JSON.stringify(w)} for "${name}"`};
   if(!list.includes(m[1]))return{why:'CrashLoopBackOff',log:`Error: unknown flag: --${m[1]}`};
   flags[m[1]]=m[2]??'true';
  }
  for(const f of READS)if(flags[f]){
   const real=outside(pod,flags[f]),gone=!real||kind('controlplane',real)!=='file';
   if(gone)return{why:'CrashLoopBackOff',log:E(name,/kubeconfig$/.test(f)?`stat ${flags[f]}: no such file or directory`:(HEAD(f,flags[f])+`open ${flags[f]}: no such file or directory`+(f==='admission-control-config-file'?']':'')))};
  }
  if(name==='kube-apiserver'){
   const text=f=>manifest(H.file('controlplane',outside(pod,flags[f])));
   for(const x of (flags['enable-admission-plugins']||'').split(',').filter(Boolean))if(!PLUGINS.includes(x))return{why:'CrashLoopBackOff',log:E(name,`enable-admission-plugins plugin ${JSON.stringify(x)} is unknown`)};
   for(const x of (flags['authorization-mode']||'').split(',').filter(Boolean))if(!['AlwaysAllow','AlwaysDeny','ABAC','Webhook','RBAC','Node'].includes(x))return{why:'CrashLoopBackOff',log:E(name,`authorization-mode ${JSON.stringify(x)} is not a valid mode`)};
   if(flags['audit-policy-file']){const e=auditError(text('audit-policy-file'),flags['audit-policy-file']);if(e)return{why:'CrashLoopBackOff',log:E(name,'loading audit policy file: '+e)}}
   if(flags['encryption-provider-config']){const e=sealError(text('encryption-provider-config'));if(e)return{why:'CrashLoopBackOff',log:E(name,'error while parsing file: '+e)}}
   if(flags['audit-log-path']&&flags['audit-log-path']!=='-'&&flags['audit-policy-file']){const dir=outside(pod,flags['audit-log-path']);if(dir)H.audit=dir}else H.audit=null;
   const old=flags['etcd-servers'];if(old&&!/^https:\/\/(127\.0\.0\.1|192\.168\.1\.10|localhost):2379$/.test(old))return{why:'CrashLoopBackOff',log:E(name,'context deadline exceeded')};
  }
  if(name==='etcd'){const dir=outside(pod,flags['data-dir']||'/var/lib/etcd');if(!dir)return{flags,dir:null};return{flags,dir}}
  return{flags};
 }
 let last='';
 /** Relê os manifestos depois de cada comando, como o kubelet faz com a pasta. */
 function sync(){
  const cp='controlplane';if(!C.hosts[cp]||!C.raw('Node','',cp))return;
  const text=PARTS.map(n=>H.file(cp,DIR+n+'.yaml')),up=C.hosts[cp].kubelet;
  const mark=JSON.stringify([text,up,READS.length,PARTS.slice(0,2).map((n,i)=>{const o=text[i]&&manifest(text[i]);return o?.spec?.volumes?.map(v=>v.hostPath&&[v.hostPath.path,kind(cp,v.hostPath.path),H.file(cp,v.hostPath.path+'/member/snap/db')])})]);
  const deep=mark+JSON.stringify(['audit-policy-file','encryption-provider-config'].map(f=>{const m=text[1]&&new RegExp('--'+f+'=(\\S+)').exec(text[1]),o=m&&manifest(text[1]),p=o?.spec&&outside(o,m[1]);return p&&H.file(cp,p)}));
  if(deep===last)return;last=deep;if(!up)return;   // sem kubelet, os containers seguem como estavam
  const was=H.state;H.state={};
  PARTS.forEach((n,i)=>{
   const pod=text[i]===null?null:manifest(text[i]),r=!pod?.spec?.containers?{why:'gone'}:start(n,pod);
   H.state[n]={...r,ok:!r.why,pod};
  });
  const etcd=H.state.etcd;
  if(etcd.ok){
   const db=etcd.dir&&H.file(cp,etcd.dir+'/member/snap/db'),id=db?/^etcd (\S+)/.exec(db)?.[1]:'new';
   if(id!==data){
    // Outro diretório de dados: o cluster passa a ser o que está nele. Vazio, o etcd começa do zero.
    H.snaps[data]=C.dump();data=id;
    if(id==='new'){H.blank=true;data='new'+next++;C.load(null);LAB.start(C);if(etcd.dir)H.put(cp,etcd.dir+'/member/snap/db','etcd '+data)}else C.load(H.snaps[id]);
   }
  }
  const api=H.state['kube-apiserver'];
  const seal=api.ok&&api.flags['encryption-provider-config']&&H.file(cp,outside(api.pod,api.flags['encryption-provider-config']));
  if(seal){const p=manifest(seal).resources.find(r=>r.resources.some(x=>x==='secrets'||x==='*.'||x==='*.*'))?.providers[0],name=p&&Object.keys(p)[0];C.seal=name&&name!=='identity'?`${name}:v1:${p[name]?.keys?.[0]?.name}`:null}else if(api.ok)C.seal=null;
  C.off={scheduler:!H.state['kube-scheduler'].ok,manager:!H.state['kube-controller-manager'].ok};
  C.down=!etcd.ok||!api.ok;
  // Os mirror pods acompanham os manifestos.
  C.batch(()=>{for(const n of PARTS){
     const s=H.state[n],old=C.raw('Pod','kube-system',n+'-controlplane');
     if(s.why==='gone'){if(old&&n!=='etcd'&&n!=='kube-apiserver')C.erase(old);continue}
     if(!s.pod)continue;
     const spec=LAB.clone(s.pod.spec);spec.nodeName=cp;spec.automountServiceAccountToken=false;spec.tolerations=[{effect:'NoExecute',operator:'Exists'}];
     const key=n+'-controlplane',mark=JSON.stringify(s.pod.spec),fresh=!old||C.statics[key]?.mark!==mark||was[n]?.why!==s.why;
     if(!fresh)continue;
     if(old)C.erase(old);C.statics[key]={mark,why:s.why};
     C.create({apiVersion:'v1',kind:'Pod',metadata:{name:n+'-controlplane',namespace:'kube-system',annotations:{...s.pod.metadata?.annotations,'kubernetes.io/config.mirror':'static','kubernetes.io/config.source':'file'},labels:{...s.pod.metadata?.labels}},spec},{system:true});
    }});
 }
 H.sync=sync;
 const policy=()=>{const a=H.state['kube-apiserver'];return a?.ok&&a.flags['audit-policy-file']?manifest(H.file('controlplane',outside(a.pod,a.flags['audit-policy-file']))):null};
 H.policy=policy;
 /** Uma linha no log de auditoria para cada pedido que a política registra, no formato do API server. */
 H.record=(verb,k,ns,name)=>{
  if(!H.audit||C.down)return;const p=policy(),groups=['kubeadm:cluster-admins','system:authenticated'],level=LAB.auditLevel(p,{verb,group:k.group,resource:k.plural,ns,name,user:'kubernetes-admin',groups});if(level==='None')return;
  const t=new Date(C.now()).toISOString().replace('Z','000Z'),base=k.group?`/apis/${k.apiVersion}`:'/api/v1',path=H.audit,old=H.file('controlplane',path);
  const line=JSON.stringify({kind:'Event',apiVersion:'audit.k8s.io/v1',level,auditID:`${LAB.hash('a'+C.now()+verb+name).toString(16).padStart(8,'0')}-0000-4000-8000-000000000000`,stage:'ResponseComplete',requestURI:base+(ns?'/namespaces/'+ns:'')+'/'+k.plural+(name&&verb!=='create'?'/'+name:''),verb,user:{username:'kubernetes-admin',groups},sourceIPs:[IP],userAgent:'kubectl/v1.37.4 (linux/amd64)',objectRef:{resource:k.plural,...(ns?{namespace:ns}:{}),...(name?{name}:{}),...(k.group?{apiGroup:k.group}:{}),apiVersion:k.apiVersion.split('/').pop()},responseStatus:{metadata:{},code:verb==='create'?201:200},requestReceivedTimestamp:t,stageTimestamp:t,annotations:{'authorization.k8s.io/decision':'allow','authorization.k8s.io/reason':''}});
  const d=path.replace(/^\//,'').split('/').slice(0,-1);shell.plant({files:{},dirs:d.map((_,i)=>d.slice(0,i+1).join('/'))});H.put('controlplane',path,[...(old?old.split('\n').slice(-60):[]),line].join('\n'));
 };
 /** O que há num snapshot do etcd, para a correção. */
 H.saved=p=>{const id=/^etcd (s\d+)$/.exec(shell.file(plain(p))||'')?.[1];return id?{...stat(id),list:LAB.clone(H.snaps[id].list)}:null};
 H.version=()=>/kube-apiserver:(v[\d.]+)/.exec(H.file('controlplane',DIR+'kube-apiserver.yaml')||'')?.[1]||version;
 /** O kubectl não alcança o API server parado. */
 H.refused=()=>C.down?bad(`The connection to the server ${IP}:6443 was refused - did you specify the right host or port?`):null;

 /* ---------- argumentos e ajuda ---------- */
 function read(args,value,bool=[]){
  const pos=[],f={},put=(k,v)=>{f[k]=f[k]===undefined?v:f[k]+','+v};let lost=null;
  for(let i=0;i<args.length;i++){
   const m=/^--([\w-]+)(?:=([\s\S]*))?$/.exec(args[i]),s=/^-([a-zA-Z])(?:=?([\s\S]+))?$/.exec(args[i]);
   if(!m&&!s){pos.push(args[i]);continue}
   const k=m?m[1]:value[s[1]]||bool[s[1]]||s[1],v=m?m[2]:s[2],takes=Object.values(value).includes(k);
   if(!takes&&!Object.values(bool).includes(k)){lost=lost||(m?`unknown flag: --${m[1]}`:`unknown shorthand flag: '${s[1]}' in -${s[1]}`);continue}
   if(!takes)put(k,v??'true');else if(v!==undefined)put(k,v);else if(++i<args.length)put(k,args[i]);else lost=lost||`flag needs an argument: ${m?'--'+m[1]:`'${s[1]}' in -${s[1]}`}`;
  }
  return{pos,f,lost};
 }
 /** A tela real de --help do comando, ou do pai mais próximo que existe. */
 H.help=words=>{let key='';for(const w of words){const n=(key+' '+w).trim();if(!Object.hasOwn(D.help,n))break;key=n}return key?{txt:D.help[key].map(i=>D.parts[i]).join('\n\n'),wrap:true}:null};
 const asked=args=>args.some(a=>a==='--help'||a==='-h')||args[0]==='help';
 const note=what=>bad(say('Este laboratório não simula: ','Not simulated in this lab: ')+what);
 const box=(head,rows,right=[])=>{const w=head.map((h,i)=>Math.max(...[head,...rows].map(r=>String(r[i]).length))),line=(a,b,c)=>a+w.map(n=>'─'.repeat(n+2)).join(b)+c,mid=(t,n)=>{const p=n-t.length,l=Math.floor(p/2);return' '.repeat(l)+t+' '.repeat(p-l)};
  return[line('┌','┬','┐'),'│'+head.map((h,i)=>' '+mid(h,w[i])+' ').join('│')+'│',line('├','┼','┤'),...rows.map(r=>'│'+r.map((v,i)=>' '+(right.includes(i)?String(v).padStart(w[i]):String(v).padEnd(w[i]))+' ').join('│')+'│'),line('└','┴','┘')].join('\n')};
 const onNode=cmd=>where==='base'?bad(say(`${cmd}: rode no node. Entre com ssh controlplane.`,`${cmd}: run it on the node. Connect with ssh controlplane.`)):null;

 /* ---------- etcdctl e etcdutl ---------- */
 const cwd=p=>p.startsWith('/')?p:(shell.cwd()==='/'?'':shell.cwd())+'/'+p,EV={w:'write-out'},ES=['endpoints','cacert','cert','key','write-out','data-dir','name','initial-cluster','initial-cluster-token','initial-advertise-peer-urls','limit','dial-timeout','command-timeout','user','password','wal-dir'];
 const stat=id=>{const s=H.snaps[id].list,keys=s.length+260,rev=900+s.length*3;return{hash:(LAB.hash(JSON.stringify(s.map(o=>[o.kind,o.metadata.name,o.metadata.resourceVersion])))>>>0),revision:rev,totalKey:keys,totalSize:3022848,version:ETCD[minor(H.etcd||version)].split('-')[0]}};
 const SIZE='3.0 MB';
 H.etcdctl=(args,vars={})=>{
  if(asked(args)||!args.length)return H.help(['etcdctl',...args.filter(a=>!a.startsWith('-')&&a!=='help')]);
  const {pos,f,lost}=read(args,{...EV,...Object.fromEntries(ES.map(x=>[x,x]))},{p:'prefix',a:'prefix','keys-only':'keys-only',k:'keys-only',insecure:'insecure-skip-tls-verify',t:'insecure-transport',x:'cluster',v:'print-value-only',d:'debug'}),off=onNode('etcdctl');
  if(off)return off;
  if(lost)return bad('Error: '+lost+(pos[0]&&D.help['etcdctl '+pos[0]]?'\n'+H.help(['etcdctl',pos[0]]).txt.replace(/^[\s\S]*?(?=Usage:)/,''):''));
  for(const [k,e] of [['endpoints','ETCDCTL_ENDPOINTS'],['cacert','ETCDCTL_CACERT'],['cert','ETCDCTL_CERT'],['key','ETCDCTL_KEY'],['write-out','ETCDCTL_WRITE_OUT']])if(!f[k]&&vars[e])f[k]=vars[e];
  const cmd=pos.slice(0,['snapshot','endpoint','member'].includes(pos[0])?2:1).join(' ');
  if(cmd==='version')return{txt:`etcdctl version: ${ETCD['1.37'].split('-')[0]}\nAPI version: 3.7`};
  if(['snapshot','endpoint','member'].includes(cmd)||pos[0]==='snapshot'&&cmd!=='snapshot save')return H.help(['etcdctl',pos[0]]);
  if(!['snapshot save','endpoint health','endpoint status','member list','get'].includes(cmd))return D.help['etcdctl'].map(i=>D.parts[i]).join('\n').match(new RegExp('^\\s+'+pos[0]+'\\b','m'))?note('etcdctl '+cmd):bad(`Error: unknown command "${pos[0]}" for "etcdctl"\nRun 'etcdctl --help' for usage.`);
  if(cmd==='snapshot save'&&pos.length!==3)return bad('Error: snapshot save expects one argument <filename>');
  for(const k of ['cacert','cert','key'])if(f[k]&&shell.kind(plain(cwd(f[k])))!=='file')return bad(`Error: open ${f[k]}: no such file or directory`);
  if(!f.cert!==!f.key)return bad(`Error: KeyFile and CertFile must both be present[key: ${f.key||''}, cert: ${f.cert||''}]`);
  const pair=f.cert&&plain(cwd(f.cert)).replace(/\.crt$/,'');
  if(pair&&pair!==plain(cwd(f.key)).replace(/\.key$/,''))return bad('Error: tls: private key does not match public key');
  const url=(f.endpoints||'127.0.0.1:2379').split(',')[0],reach=/^(https:\/\/)?(127\.0\.0\.1|localhost|192\.168\.1\.10):2379\/?$/.test(url)&&H.state.etcd?.ok&&where==='controlplane',ok=reach&&plain(cwd(f.cacert||'x'))===PKI+'etcd/ca.crt'&&CLIENTS[pair];
  const file=pos[2]&&cwd(pos[2]),part=`{"level":"info","ts":"${new Date(C.now()).toISOString().replace('Z','000Z')}","caller":"snapshot/v3_snapshot.go:83","msg":"created temporary db file","path":"${pos[2]}.part"}`;
  if(cmd==='snapshot save'){
   if(shell.kind(plain(file).split('/').slice(0,-1).join('/'))!=='dir')return bad(`Error: could not open ${pos[2]}.part (open ${pos[2]}.part: no such file or directory)`);
   // O etcdctl real espera sem dizer por quê. Aqui ele para sozinho.
   if(!ok)return bad(part+'\n# '+say('O etcdctl real fica parado aqui até você apertar Ctrl+C: ele não conseguiu falar com o etcd. Confira --endpoints, --cacert, --cert e --key no manifesto do etcd.','The real etcdctl hangs here until you press Ctrl+C: it could not talk to etcd. Check --endpoints, --cacert, --cert and --key in the etcd manifest.'));
   const id='s'+next++;H.snaps[id]=C.dump();shell.put(plain(file),'etcd '+id);
   const at=n=>`{"level":"info","ts":"${new Date(C.now()).toISOString().replace('Z','000Z')}",${n}}`,v=ETCD[minor(H.etcd||version)].split('-')[0];
   return{txt:[part,at('"logger":"client","caller":"v3/maintenance.go:236","msg":"opened snapshot stream; downloading"'),at(`"caller":"snapshot/v3_snapshot.go:96","msg":"fetching snapshot","endpoint":"${url}"`),at('"logger":"client","caller":"v3/maintenance.go:302","msg":"completed snapshot read; closing"'),at(`"caller":"snapshot/v3_snapshot.go:111","msg":"fetched snapshot","endpoint":"${url}","size":"${SIZE}","took":"38.600046ms","etcd-version":"${v}"`),at(`"caller":"snapshot/v3_snapshot.go:121","msg":"saved","path":"${pos[2]}"`),'Snapshot saved at '+pos[2],'Server version '+v].join('\n')};
  }
  if(cmd==='endpoint health'){
   if(!ok)return bad(`${url} is unhealthy: failed to commit proposal: context deadline exceeded\nError: unhealthy cluster`);
   return{txt:f['write-out']==='table'?box(['ENDPOINT','HEALTH','TOOK','ERROR'],[[url,'true','8.262188ms','']],[1]):`${url} is healthy: successfully committed proposal: took = 8.047713ms`};
  }
  if(!ok)return bad('Error: context deadline exceeded');
  const me=['481f037ee2342e31','started','controlplane',`https://${IP}:2380`,`https://${IP}:2379`,'false'],v=ETCD[minor(H.etcd||version)].split('-')[0];
  if(cmd==='member list')return{txt:f['write-out']==='table'?box(['ID','STATUS','NAME','PEER ADDRS','CLIENT ADDRS','IS LEARNER'],[me],[5]):me.join(', ')};
  if(cmd==='endpoint status')return f['write-out']&&f['write-out']!=='simple'&&f['write-out']!=='table'?note('etcdctl endpoint status -w '+f['write-out']):{txt:f['write-out']==='table'?box(['ENDPOINT','ID','VERSION','DB SIZE','IS LEADER','IS LEARNER','RAFT TERM','ERRORS'],[[url,me[0],v,SIZE,'true','false','3','']],[2,3,4,5,6]):[url,me[0],v,SIZE,'true','false','3',''].join(', ')};
  return stored(pos[1]||'',f);
 };
 /** etcdctl get /registry/…: o suficiente para ver se um Secret está cifrado. */
 function stored(key,f){
  const path=o=>{const k=LAB.byKind[o.kind];return['/registry',k.group&&!['apps','batch','policy','autoscaling'].includes(k.group)&&k.plural==='ingresses'?'ingress':{services:'services/specs',nodes:'minions',endpoints:'services/endpoints'}[k.plural]||k.plural,...(k.namespaced?[o.metadata.namespace]:[]),o.metadata.name].join('/')};
  if(!key)return bad('Error: get command needs one argument as key and an optional argument as range_end');
  const list=C.dump().list.filter(o=>LAB.byKind[o.kind]).map(o=>[path(o),o]).filter(([p])=>f.prefix?p.startsWith(key):p===key).sort((a,b)=>a[0]<b[0]?-1:1).slice(0,+f.limit||1e9);
  return{txt:list.flatMap(([p,o])=>f['keys-only']?[p,'']:[...(f['print-value-only']?[]:[p]),o.kind==='Secret'&&C.sealed.get(o.metadata.uid)?`k8s:enc:${C.sealed.get(o.metadata.uid)}:`+LAB.b64(LAB.hash(p+o.metadata.resourceVersion).toString(16).repeat(6)):`k8s\n\n${o.apiVersion}${o.kind}\n${o.metadata.name}"*${o.metadata.namespace||''}\n`+Object.entries(o.data||{}).map(([k,v])=>k+' '+(o.kind==='Secret'?LAB.unb64(v):v)).join('\n')+(o.type?'\n'+o.type+'"':'')]).join('\n').trimEnd()};
 }
 H.etcdutl=args=>{
  if(asked(args)||!args.length)return H.help(['etcdutl',...args.filter(a=>!a.startsWith('-')&&a!=='help')]);
  const {pos,f,lost}=read(args,{...EV,...Object.fromEntries(ES.map(x=>[x,x]))},{s:'skip-hash-check','bump':'bump-revision',m:'mark-compacted'}),off=onNode('etcdutl');
  if(off)return off;if(lost)return bad('Error: '+lost);
  if(pos[0]==='version')return{txt:'etcdutl version: 3.7.0\nAPI version: 3.7'};
  if(pos[0]!=='snapshot')return /^(defrag|backup|hashkv|migrate|completion|check)$/.test(pos[0])?note('etcdutl '+pos[0]):bad(`Error: unknown command "${pos[0]}" for "etcdutl"\nRun 'etcdutl --help' for usage.`);
  if(!['status','restore'].includes(pos[1]))return H.help(['etcdutl','snapshot']);
  if(pos.length!==3)return bad(`Error: snapshot ${pos[1]} requires exactly one argument`);
  const text=shell.file(plain(cwd(pos[2]))),id=text&&/^etcd (s\d+)/.exec(text)?.[1];
  if(pos[1]==='status'){
   if(text===null)return bad(`Error: stat ${pos[2]}: no such file or directory`);if(!id)return bad('Error: invalid database');
   const s=stat(id),row=[s.hash.toString(16),s.revision,s.totalKey,SIZE,s.version];
   return{txt:f['write-out']==='table'?box(['HASH','REVISION','TOTAL KEYS','TOTAL SIZE','VERSION'],[row],[0,1,2,3,4]):f['write-out']==='json'?JSON.stringify(s):row.join(', ')};
  }
  const dir=cwd(f['data-dir']||(f.name||'default')+'.etcd').replace(/\/$/,''),k=plain(dir),t=new Date(C.now()).toISOString().replace(/\.\d+/,''),shown=f['data-dir']||(f.name||'default')+'.etcd',info=`{"path": "${pos[2]}", "wal-dir": "${shown}/member/wal", "data-dir": "${shown}", "snap-dir": "${shown}/member/snap", "initial-memory-map-size": 10737418240}`;
  if(shell.kind(k)==='file'||shell.names('/'+k+'/').length)return bad(`Error: data-dir "${shown}" not empty or could not be read`);
  if(text===null||!id)return bad(`${t}\tinfo\tsnapshot/v3_snapshot.go:306\trestoring snapshot\t${info}\nError: ${text===null?`open ${pos[2]}: no such file or directory`:'invalid database'}`);
  // Cada restauração é um diretório de dados novo, com o mesmo conteúdo.
  const copy='r'+next++;H.snaps[copy]=H.snaps[id];
  shell.plant({files:{[k+'/member/snap/db']:'etcd '+copy},dirs:[...k.split('/').map((_,i,a)=>a.slice(0,i+1).join('/')),k+'/member',k+'/member/snap',k+'/member/wal']});
  return{txt:[`${t}\tinfo\tsnapshot/v3_snapshot.go:306\trestoring snapshot\t${info}`,`${t}\tinfo\tschema/membership.go:125\tTrimming membership information from the backend...`,`${t}\tinfo\tmembership/cluster.go:408\tadded member\t{"cluster-id": "cdf818194e3a8c32", "local-member-id": "0", "added-peer-id": "8e9e05c52164694d", "added-peer-peer-urls": ["http://localhost:2380"], "added-peer-is-learner": false}`,`${t}\tinfo\tsnapshot/v3_snapshot.go:334\trestored snapshot\t${info}`].join('\n')};
 };

 /* ---------- kubeadm ---------- */
 const day=t=>{const d=new Date(t);return`${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2,'0')}, ${d.getUTCFullYear()} ${d.toISOString().slice(11,16)} UTC`};
 const pad=(rows,gap=3)=>{const w=rows[0].map((_,i)=>Math.max(...rows.map(r=>String(r[i]).length))+gap);return rows.map(r=>r.map((v,i)=>i===r.length-1?v:String(v).padEnd(w[i])).join('')).join('\n')};
 const STACK='\nTo see the stack trace of this error execute with --v=5 or higher';
 const READ='[upgrade] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[upgrade] Use \'kubeadm init phase upload-config kubeadm --config your-config-file\' to re-upload it.';
 H.kubeadm=args=>{
  const words=args.filter(a=>!a.startsWith('-')&&a!=='help');
  if(asked(args)||!args.length||args.length===1&&['upgrade','token','certs'].includes(args[0]))return H.help(['kubeadm',...words]);
  const off=onNode('kubeadm');if(off)return off;
  const h=C.hosts[where],v='v'+h.pkg.kubeadm.split('-')[0],cp=where==='controlplane',{pos,f,lost}=read(args,{o:'output',o2:'ttl',o3:'ignore-preflight-errors',o4:'config',o5:'kubeconfig',o6:'description',v:'v',o7:'certificate-key'},{y:'yes',f:'force',d:'dry-run',p:'print-join-command',e:'etcd-upgrade',c:'certificate-renewal',a:'allow-experimental-upgrades'});
  if(lost)return bad('error: '+lost+STACK);
  const cmd=pos.slice(0,2).join(' ');
  if(pos[0]==='version')return f.output&&f.output!=='short'?note('kubeadm version -o '+f.output):{txt:f.output==='short'?v:`kubeadm version: &version.Info{Major:"1", Minor:"${v.split('.')[1]}", GitVersion:"${v}", GitTreeState:"clean", Compiler:"gc", Platform:"linux/amd64"}`};
  const down=C.down&&['upgrade','token'].includes(pos[0]);if(down)return bad(`error: Get "https://${IP}:6443/api/v1/namespaces/kube-system/configmaps/kubeadm-config?timeout=10s": dial tcp ${IP}:6443: connect: connection refused`+STACK);
  const cluster=/kube-apiserver:(v[\d.]+)/.exec(H.file('controlplane',DIR+'kube-apiserver.yaml')||'')?.[1]||version;
  if(cmd==='upgrade plan'){
   if(!cp)return bad(`error: couldn't create a Kubernetes client from file "/etc/kubernetes/admin.conf": failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: no such file or directory`+STACK);
   const to=pos[2]||v,out=D.run.plan.split('\n');
   if(cluster===to||minor(cluster)===minor(to)&&to<cluster)return{txt:out.slice(0,out.findIndex(l=>/Latest version/.test(l))+1).join('\n').replace(/Cluster version: [\d.]+/,'Cluster version: '+cluster.slice(1)).replace(/kubeadm version: \S+/,'kubeadm version: '+v).replace(/Target version: \S+/,'Target version: '+to).replace(/v1\.36 series: \S+/,`v${minor(cluster)} series: ${to}`)};
   if(cluster!=='v1.36.0'||to!=='v1.37.4')return note(`kubeadm upgrade plan ${cluster} → ${to}`);
   const nodesNow=C.list('Node').map(n=>['kubelet',n.metadata.name,n.status.nodeInfo.kubeletVersion,to]),at=out.findIndex(l=>/^COMPONENT/.test(l));
   return{txt:[...out.slice(0,at),pad([['COMPONENT','NODE','CURRENT','TARGET'],...nodesNow]),...out.slice(out.findIndex((l,i)=>i>at&&!l))].join('\n')};
  }
  if(cmd==='upgrade apply'){
   const to=pos[2];if(!to)return bad('error: missing one or more required arguments. Required arguments: [version]'+STACK);
   if(!cp)return bad(`error: couldn't create a Kubernetes client from file "/etc/kubernetes/admin.conf": failed to load admin kubeconfig: open /etc/kubernetes/admin.conf: no such file or directory`+STACK);
   const want=/^v?\d+\.\d+\.\d+$/.test(to)?'v'+to.replace(/^v/,''):null;if(!want)return note('kubeadm upgrade apply '+to);
   const intro=`${READ}\n[upgrade/preflight] Running preflight checks\n[upgrade] Running cluster health checks\n[upgrade/preflight] You have chosen to upgrade the cluster version to "${want}"\n[upgrade/versions] Cluster version: ${cluster}\n[upgrade/versions] kubeadm version: ${v}`,a=+minor(want).split('.')[1],b=+minor(v).split('.')[1];
   if(a>b)return bad(`${intro}\nerror: error execution phase preflight: the version argument is invalid due to these fatal errors:\n\n\t- Specified version to upgrade to "${want}" is at least one minor release higher than the kubeadm minor release (${a} > ${b}). Such an upgrade is not supported\n\nPlease fix the misalignments highlighted above and try upgrading again`+STACK);
   if(want!=='v1.37.4')return note('kubeadm upgrade apply '+want);
   if(f['dry-run'])return note('kubeadm upgrade apply --dry-run');
   const go=()=>{
    const out=D.run.apply,cut=out.indexOf('[upgrade/preflight] Pulling images');
    for(const n of PARTS){const t=H.file('controlplane',DIR+n+'.yaml');if(t!==null)H.put('controlplane',DIR+n+'.yaml',t.replace(n==='etcd'?/etcd:[\w.-]+/:new RegExp(n+':v[\\d.]+'),n==='etcd'?'etcd:'+ETCD['1.37']:n+':'+want))}
    images(want);H.etcd=want;sync();
    const stamp=new Date(C.now()).toISOString().slice(0,19).replace(/[T:]/g,'-');
    return out.slice(cut).replace(/2026-12-22-17-2\d-\d\d/g,stamp);
   };
   if(f.yes||f.force)return{txt:intro+'\n'+go()};
   H.ask=answer=>/^y$/i.test(answer.trim())?{txt:go()}:bad("error: error execution phase preflight: won't proceed; the user didn't answer (Y|y) in order to continue"+STACK);
   return{txt:intro+'\n[upgrade] Are you sure you want to proceed? [y/N]: '};
  }
  if(cmd==='upgrade node'){
   if(cp)return note('kubeadm upgrade node (control plane)');
   return{txt:D.run.node.replace(/2026-12-22-17-2\d-\d\d/g,new Date(C.now()).toISOString().slice(0,19).replace(/[T:]/g,'-')).replace(/^\[upgrade\/preflight\] Running pre-flight checks$/m,'[upgrade/preflight] Running pre-flight checks'),done:h.config=v};
  }
  if(cmd==='certs check-expiration'){
   if(!cp)return note('kubeadm certs check-expiration (worker)');
   const from=C.now()-37*864e5,rows=[['admin.conf','ca'],['apiserver','ca'],['apiserver-etcd-client','etcd-ca'],['apiserver-kubelet-client','ca'],['controller-manager.conf','ca'],['etcd-healthcheck-client','etcd-ca'],['etcd-peer','etcd-ca'],['etcd-server','etcd-ca'],['front-proxy-client','front-proxy-ca'],['scheduler.conf','ca'],['super-admin.conf','ca']].map(([n,ca])=>{const at=(h.renewed?.[n]||from)+365*864e5;return[n,day(at),Math.floor((at-C.now())/864e5)+'d',ca,'no      ']});
   return{txt:'[check-expiration] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[check-expiration] Use \'kubeadm init phase upload-config kubeadm --config your-config-file\' to re-upload it.\n\n'+pad([['CERTIFICATE','EXPIRES','RESIDUAL TIME','CERTIFICATE AUTHORITY','EXTERNALLY MANAGED'],...rows])+'\n\n'+pad([['CERTIFICATE AUTHORITY','EXPIRES','RESIDUAL TIME','EXTERNALLY MANAGED'],...['ca','etcd-ca','front-proxy-ca'].map(n=>[n,day(from+3650*864e5),'9y','no      '])])};
  }
  if(cmd==='certs renew'){
   const TEXT={apiserver:'certificate for serving the Kubernetes API'};if(!TEXT[pos[2]])return note('kubeadm certs renew '+(pos[2]||''));
   (h.renewed=h.renewed||{})[pos[2]]=C.now();return{txt:'[renew] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[renew] Use \'kubeadm init phase upload-config kubeadm --config your-config-file\' to re-upload it.\n\n'+TEXT[pos[2]]+' renewed'};
  }
  if(cmd==='token create'){
   const x=LAB.hash('token'+C.now()+next++).toString(36).padStart(7,'0')+LAB.hash('t2'+C.now()+next).toString(36).padStart(7,'0')+'abcdefgh',tok=x.slice(0,6)+'.'+x.slice(4,20);(H.tokens=H.tokens||[]).push([tok,C.now()]);
   return{txt:f['print-join-command']?`kubeadm join ${IP}:6443 --token ${tok} --discovery-token-ca-cert-hash sha256:${Array.from({length:8},(_,i)=>LAB.hash('ca'+i).toString(16).padStart(8,'0')).join('')} `:tok};
  }
  if(cmd==='token list')return{txt:(H.tokens||[]).length?pad([['TOKEN','TTL','EXPIRES','USAGES','DESCRIPTION','EXTRA GROUPS'],...H.tokens.map(([t,at])=>[t,'23h',new Date(at+864e5).toISOString().replace(/\.\d+/,''),'authentication,signing','<none>','system:bootstrappers:kubeadm:default-node-token'])]):''};
  return note('kubeadm '+cmd);
 };

 /* ---------- apt ---------- */
 const APT=['kubeadm','kubectl','kubelet'],LISTS='Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done';
 H.apt=(cmd,args)=>{
  const off=onNode(cmd);if(off)return off;
  const h=C.hosts[where],pos=args.filter(a=>!a.startsWith('-')),opt=args.filter(a=>a.startsWith('-'));
  if(cmd==='apt-mark'){
   const [verb,...list]=pos,lost=list.find(p=>!APT.includes(p));if(verb==='showhold')return{txt:h.hold.slice().sort().join('\n')};
   if(!['hold','unhold'].includes(verb))return note('apt-mark '+(verb||''));if(lost)return bad('E: Unable to locate package '+lost);if(!list.length)return bad('E: No packages found');
   return{txt:list.map(p=>{const on=h.hold.includes(p);if(verb==='hold'){if(!on)h.hold.push(p);return on?`${p} was already set on hold.`:`${p} set on hold.`}h.hold=h.hold.filter(x=>x!==p);return on?`Canceled hold on ${p}.`:`${p} was already not on hold.`}).join('\n')};
  }
  if(cmd==='apt-cache'||cmd==='apt'&&pos[0]==='list'){if(cmd==='apt'||pos[0]!=='madison')return note(cmd+' '+(pos[0]||''));return{txt:pos.slice(1).filter(p=>APT.includes(p)).flatMap(p=>PKGS.map(v=>`   ${p} | ${v} | https://pkgs.k8s.io/core:/stable:/v${minor(v)}/deb  Packages`)).join('\n')}}
  if(pos[0]==='update')return{txt:'Reading package lists... Done'};
  if(pos[0]!=='install'&&pos[0]!=='upgrade'&&pos[0]!=='dist-upgrade')return note(cmd+' '+(pos[0]||''));
  if(pos[0]!=='install')return note(cmd+' '+pos[0]);
  const list=[];
  for(const w of pos.slice(1)){
   const [p,v]=w.split('=');if(!APT.includes(p))return bad(LISTS+'\nE: Unable to locate package '+p,100);
   const to=v===undefined?PKGS[0]:PKGS.find(x=>new RegExp('^'+v.replace(/[.+]/g,'\\$&').replace(/\*/g,'.*')+'$').test(x));
   if(!to)return bad(`${LISTS}\nPackage ${p} is not available, but is referred to by another package.\nThis may mean that the package is missing, has been obsoleted, or\nis only available from another source\n\nE: Version '${v}' for '${p}' was not found`,100);
   list.push([p,to]);
  }
  const same=list.filter(([p,v])=>h.pkg[p]===v),move=list.filter(([p,v])=>h.pkg[p]!==v).sort((a,b)=>a[0]<b[0]?-1:1),held=move.filter(([p])=>h.hold.includes(p)),rank=v=>-PKGS.indexOf(v),up=move.filter(([p,v])=>rank(v)>rank(h.pkg[p])),lower=move.filter(x=>!up.includes(x));
  const rest=APT.filter(p=>!move.some(x=>x[0]===p)&&h.pkg[p]!==PKGS[0]).length,names=l=>'  '+l.map(x=>x[0]).join(' '),out=[LISTS,...same.map(([p,v])=>`${p} is already the newest version (${v}).`),...(held.length?['The following held packages will be changed:',names(held)]:[]),...(up.length?['The following packages will be upgraded:',names(up)]:[]),...(lower.length?['The following packages will be DOWNGRADED:',names(lower)]:[]),`${up.length} upgraded, 0 newly installed, ${lower.length?lower.length+' downgraded, ':''}0 to remove and ${rest} not upgraded.`];
  if(!move.length)return{txt:out.join('\n')};
  if(held.length&&!opt.includes('--allow-change-held-packages'))return bad([...out,'E: Held packages were changed and -y was used without --allow-change-held-packages.'].join('\n'),100);
  if(lower.length)return note(cmd+' (downgrade)');
  const go=()=>{const said=[...move.map(([p,v])=>`Preparing to unpack .../${p}_${v}_amd64.deb ...\nUnpacking ${p} (${v}) over (${h.pkg[p]}) ...`),...move.map(([p,v])=>`Setting up ${p} (${v}) ...`)];for(const [p,v] of move)h.pkg[p]=v;return said.join('\n')};
  if(opt.some(o=>/^(-\w*y\w*|--yes|--assume-yes)$/.test(o)))return{txt:out.join('\n')+'\n'+go()};
  H.ask=a=>/^(y|yes|s|sim)?$/i.test(a.trim())?{txt:go()}:bad('Abort.');
  return{txt:out.join('\n')+'\nDo you want to continue? [Y/n] '};
 };
 /** Reiniciar o kubelet faz valer o binário instalado e o config.yaml. */
 H.restart=node=>{
  const h=C.hosts[node],o=manifest(H.file(node,'/var/lib/kubelet/config.yaml')||'');
  if(o?.kind!=='KubeletConfiguration'){h.kubelet=false;h.log=[`E${clock()}    1201 run.go:72] "command failed" err="failed to load kubelet config file, path: /var/lib/kubelet/config.yaml"`];return}h.log=null;
  h.config=h.config;h.version='v'+h.pkg.kubelet.split('-')[0];h.live=o;const n=C.raw('Node','',node);if(n)n.status.nodeInfo.kubeletVersion=h.version;last='';
 };
 for(const n of nodes)C.hosts[n].live=manifest(D.kubelet);
 /** Containers do node: os que rodam e, com -a, os que caíram. */
 H.crictl=args=>{
  const id=u=>LAB.hash(u).toString(16).padStart(8,'0')+LAB.hash(u+'x').toString(16).slice(0,5).padStart(5,'0');
  const list=C.list('Pod').filter(p=>p.spec.nodeName===where).flatMap(p=>p.spec.containers.map(c=>{const st=p.status.containerStatuses?.find(s=>s.name===c.name),part=where==='controlplane'&&H.state[c.name];return{id:id(p.metadata.uid+c.name),name:c.name,pod:p.metadata.name,image:c.image,up:part?part.ok:!!st?.state.running,log:part&&!part.ok?part.log:(C.log[p.metadata.uid+'/'+c.name]||[]).join('\n'),gone:part?.why==='ImagePullBackOff'||part?.why==='gone'}}));
  const cmd=args.find(a=>!a.startsWith('-')),all=args.some(a=>/^-\w*a|^--all$/.test(a)),name=args[args.indexOf('--name')+1];
  if(cmd==='ps'){const rows=list.filter(c=>!c.gone&&(all||c.up)&&(!args.includes('--name')||c.name.includes(name)));return{txt:pad([['CONTAINER','IMAGE','STATE','NAME','POD'],...rows.map(c=>[c.id,c.image,c.up?'Running':'Exited',c.name,c.pod])],4)}}
  if(cmd==='pods')return{txt:pad([['POD ID','STATE','NAME'],...[...new Set(list.map(c=>c.pod))].map(p=>[id(p),'Ready',p])],4)};
  if(cmd==='logs'){const want=args.filter(a=>!a.startsWith('-'))[1],c=want&&list.find(c=>c.id.startsWith(want));return c?{txt:c.log}:bad(say('container não encontrado: ','container not found: ')+(want||''))}
  return note('crictl '+(cmd||''));
 };
 H.where=()=>where;H.start=()=>{last='';sync()};
 return H;
};
})();
