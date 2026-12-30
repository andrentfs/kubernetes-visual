/* Kubernetes Visual — js/lab/kustomize.js (ADR-043)
   kubectl kustomize e -k: recursos, bases, prefixo, sufixo, namespace, rótulos, anotações, imagens, réplicas, geradores e
   patches. Ordem, nomes com hash e erros foram comparados com o kubectl v1.37. Um campo que existe no Kustomize e não é
   simulado avisa. */
(function(){
'use strict';
const LAB=window.K8SLAB,{clone}=LAB;
/* ---------- nome com hash ---------- */
function sha256(text){
 const K=[],H=[];for(let n=2;K.length<64;n++){let p=true;for(let i=2;i*i<=n;i++)if(n%i===0){p=false;break}if(p){if(H.length<8)H.push((Math.sqrt(n)%1)*2**32|0);K.push((Math.cbrt(n)%1)*2**32|0)}}
 const b=[...unescape(encodeURIComponent(text))].map(c=>c.charCodeAt(0)),bits=b.length*8;b.push(128);while(b.length%64!==56)b.push(0);for(let i=7;i>=0;i--)b.push(Math.floor(bits/2**(8*i))&255);
 const rot=(x,n)=>x>>>n|x<<32-n;
 for(let o=0;o<b.length;o+=64){
  const w=[];for(let i=0;i<64;i++){if(i<16){w[i]=b[o+i*4]<<24|b[o+i*4+1]<<16|b[o+i*4+2]<<8|b[o+i*4+3];continue}const x=w[i-15],y=w[i-2];w[i]=w[i-16]+(rot(x,7)^rot(x,18)^x>>>3)+w[i-7]+(rot(y,17)^rot(y,19)^y>>>10)|0}
  let [a,c,d,e,f,g,h,j]=H;
  for(let i=0;i<64;i++){const t=j+(rot(f,6)^rot(f,11)^rot(f,25))+(f&g^~f&h)+K[i]+w[i]|0,u=(rot(a,2)^rot(a,13)^rot(a,22))+(a&c^a&d^c&d)|0;j=h;h=g;g=f;f=e+t|0;e=d;d=c;c=a;a=t+u|0}
  [a,c,d,e,f,g,h,j].forEach((v,i)=>{H[i]=H[i]+v|0});
 }
 return H.map(v=>(v>>>0).toString(16).padStart(8,'0')).join('');
}
LAB.sha256=sha256;
const SWAP={0:'g',1:'h',3:'k',a:'m',e:'t'};
const suffix=o=>{const d=o.kind==='Secret'?{data:o.data??'',kind:'Secret',name:'',type:o.type}:{...(o.binaryData?{binaryData:o.binaryData}:{}),data:o.data??'',kind:'ConfigMap',name:''};
 return[...sha256(JSON.stringify(LAB.sortKeys(d)).replace(/[<>&]/g,c=>'\\u00'+c.charCodeAt(0).toString(16))).slice(0,10)].map(c=>SWAP[c]??c).join('')};

const ORDER=['Namespace','ResourceQuota','StorageClass','CustomResourceDefinition','ServiceAccount','PodSecurityPolicy','Role','ClusterRole','RoleBinding','ClusterRoleBinding','ConfigMap','Secret','Endpoints','Service','LimitRange','PriorityClass','PersistentVolume','PersistentVolumeClaim','Deployment','StatefulSet','CronJob','PodDisruptionBudget'];
const rank=o=>{const i=ORDER.indexOf(o.kind);return i<0?/WebhookConfiguration$/.test(o.kind)?1000:500:i};
const FIELDS=['apiVersion','kind','metadata','resources','bases','namespace','namePrefix','nameSuffix','labels','commonLabels','commonAnnotations','images','replicas','configMapGenerator','secretGenerator','generatorOptions','patches','patchesStrategicMerge','patchesJson6902'];
const OTHER=['components','crds','configurations','generators','transformers','validators','replacements','vars','helmCharts','helmGlobals','openapi','buildMetadata','sortOptions'];
const template=o=>o.kind==='CronJob'?o.spec?.jobTemplate?.spec?.template:o.kind==='Pod'?null:o.spec?.template;
const podSpec=o=>o.kind==='Pod'?o.spec:template(o)?.spec;
/** Passa por todo nome que aponta para outro objeto: f(tipo, dono, campo). */
function refs(o,f){
 const s=podSpec(o),b=(o.kind==='Ingress'&&[o.spec?.defaultBackend,...(o.spec?.rules||[]).flatMap(r=>(r.http?.paths||[]).map(p=>p.backend))]||[]).filter(x=>x?.service);
 if(s){
  for(const c of [...(s.containers||[]),...(s.initContainers||[])]){
   for(const e of c.envFrom||[]){if(e.configMapRef)f('ConfigMap',e.configMapRef,'name');if(e.secretRef)f('Secret',e.secretRef,'name')}
   for(const e of c.env||[]){const v=e.valueFrom;if(v?.configMapKeyRef)f('ConfigMap',v.configMapKeyRef,'name');if(v?.secretKeyRef)f('Secret',v.secretKeyRef,'name')}
  }
  for(const v of s.volumes||[]){if(v.configMap)f('ConfigMap',v.configMap,'name');if(v.secret)f('Secret',v.secret,'secretName');if(v.persistentVolumeClaim)f('PersistentVolumeClaim',v.persistentVolumeClaim,'claimName');for(const p of v.projected?.sources||[]){if(p.configMap)f('ConfigMap',p.configMap,'name');if(p.secret)f('Secret',p.secret,'name')}}
  if(s.serviceAccountName)f('ServiceAccount',s,'serviceAccountName');for(const p of s.imagePullSecrets||[])f('Secret',p,'name');
 }
 for(const x of b)f('Service',x.service,'name');
 for(const t of o.spec?.tls||[])if(t.secretName)f('Secret',t,'secretName');
 if(o.kind==='HorizontalPodAutoscaler'&&o.spec?.scaleTargetRef)f(o.spec.scaleTargetRef.kind,o.spec.scaleTargetRef,'name');
 if(o.kind==='StatefulSet'&&o.spec?.serviceName)f('Service',o.spec,'serviceName');
 if(o.roleRef)f(o.roleRef.kind,o.roleRef,'name');
 for(const x of o.subjects||[])if(x.kind==='ServiceAccount')f('ServiceAccount',x,'name');
}
/** Nas listas com chave, o Kustomize põe primeiro os itens do patch, na ordem dele, e depois o resto. */
const LISTS={containers:'name',initContainers:'name',volumes:'name',env:'name',volumeMounts:'mountPath',imagePullSecrets:'name'};
function front(o,p,name='',parent=''){
 if(Array.isArray(o)&&Array.isArray(p)){
  const by=name==='ports'?parent==='spec'?'port':'containerPort':LISTS[name];if(!by)return o;
  const at=x=>{const i=p.findIndex(y=>y?.[by]===x?.[by]);return i<0?p.length:i};
  return o.map(x=>front(x,p.find(y=>y?.[by]===x?.[by]),'',name)).map((x,i)=>[at(x),i,x]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
 }
 if(o&&p&&typeof o==='object'&&typeof p==='object')for(const k of Object.keys(p))if(k in o)o[k]=front(o[k],p[k],k,name);
 return o;
}
/**
 * fs: {stat(caminho) → 'file'|'dir'|null, text(caminho)}. t: {parse(texto, arquivo) → objetos, load(texto), merge, json6902, fail, note, warn}.
 */
LAB.kustomize=function(fs,root,t){
 const abs=p=>{const out=[];for(const x of p.split('/'))if(x==='..')out.pop();else if(x&&x!=='.')out.push(x);return'/'+out.join('/')},join=(d,p)=>p.startsWith('/')?abs(p):abs(d+'/'+p);
 function find(dir){for(const n of ['kustomization.yaml','kustomization.yml','Kustomization'])if(fs.stat(dir+'/'+n)==='file')return dir+'/'+n;t.fail(`error: unable to find one of 'kustomization.yaml', 'kustomization.yml' or 'Kustomization' in directory '${dir}'`)}
 // Cada item: {o: objeto, names: nomes que já teve, hash}
 function build(dir){
  let k;const text=fs.text(find(dir));
  try{k=t.load(text)||{}}catch(e){t.fail('error: invalid Kustomization: '+String(e.message).split('\n')[0])}
  if(!Object.keys(k).length)t.fail('error: kustomization.yaml is empty');
  for(const f of Object.keys(k)){if(OTHER.includes(f))t.note('kustomization.yaml: '+f);if(!FIELDS.includes(f))t.fail(`error: invalid Kustomization: json: unknown field "${f}"`)}
  if(k.commonLabels)t.warn("# Warning: 'commonLabels' is deprecated. Please use 'labels' instead. Run 'kustomize edit fix' to update your Kustomization automatically.");
  if(k.patchesStrategicMerge)t.warn("# Warning: 'patchesStrategicMerge' is deprecated. Please use 'patches' instead. Run 'kustomize edit fix' to update your Kustomization automatically.");
  if(k.patchesJson6902)t.warn("# Warning: 'patchesJson6902' is deprecated. Please use 'patches' instead. Run 'kustomize edit fix' to update your Kustomization automatically.");
  if(k.bases)t.warn("# Warning: 'bases' is deprecated. Please use 'resources' instead. Run 'kustomize edit fix' to update your Kustomization automatically.");
  const list=[];
  const add=x=>{if(list.some(y=>y.o.kind===x.o.kind&&y.o.metadata.name===x.o.metadata.name&&(y.o.metadata.namespace||'')===(x.o.metadata.namespace||'')))t.fail(`error: accumulating resources: may not add resource with an already registered id: ${x.o.kind}.${x.o.apiVersion.split('/').reverse().join('.')}/${x.o.metadata.name}.${x.o.metadata.namespace||'[noNs]'}`);list.push(x)};
  for(const r of [...(k.resources||[]),...(k.bases||[])]){
   if(/^(?:https?:\/\/|github\.com(?:\/|$))/.test(r))t.note('kustomize: '+r);
   const p=join(dir,r),s=fs.stat(p),gone=`evalsymlink failure on '${p}' : lstat ${p}: no such file or directory`;
   if(!s)t.fail(`error: accumulating resources: accumulation err='accumulating resources from '${r}': ${gone}': must build at directory: not a valid directory: ${gone}`);
   if(s==='dir'){build(p).forEach(add);continue}
   if(!p.startsWith(dir==='/'?'/':dir+'/'))t.fail(`error: accumulating resources: accumulation err='accumulating resources from '${r}': security; file '${p}' is not in or below '${dir}'': must build at directory: '${p}': file is not directory`);
   for(const o of t.parse(fs.text(p),p))add({o,names:[o.metadata?.name]});
  }
  const local=(f,what)=>{const p=join(dir,f);if(fs.stat(p)!=='file')t.fail(`error: ${what}: evalsymlink failure on '${p}' : lstat ${p}: no such file or directory`);return fs.text(p)};
  // geradores
  for(const [kind,gens] of [['ConfigMap',k.configMapGenerator],['Secret',k.secretGenerator]])for(const g of gens||[]){
   const data={};
   for(const l of g.literals||[]){const i=l.indexOf('=');if(i<1)t.fail(`error: invalid literal source ${l}, expected key=value`);data[l.slice(0,i)]=l.slice(i+1).replace(/^(["'])(.*)\1$/s,'$2')}
   for(const f of g.files||[]){const m=/^([^=]+)=(.+)$/.exec(f),p=m?m[2]:f;data[m?m[1]:p.split('/').pop()]=local(p,'loading KV pairs')+'\n'}
   for(const f of [...(g.envs||[]),...(g.env?[g.env]:[])])for(const l of local(f,'loading KV pairs').split('\n').filter(x=>x.trim()&&!x.startsWith('#')))data[l.slice(0,l.indexOf('='))]=l.slice(l.indexOf('=')+1);
   if(kind==='Secret')for(const n in data)data[n]=LAB.b64(data[n]);
   const old=list.find(x=>x.o.kind===kind&&x.names.includes(g.name)),opt={...k.generatorOptions,...g.options};
   if(['merge','replace'].includes(g.behavior)){
    if(!old)t.fail(`error: merging from generator ${JSON.stringify(g.name)}: id resid.ResId{Kind:"${kind}", Name:"${g.name}"} does not exist; cannot merge or replace`);
    old.o.data=g.behavior==='merge'?{...old.o.data,...data}:data;continue;
   }
   const meta={name:g.name,...(g.namespace?{namespace:g.namespace}:{}),...(Object.keys(opt.labels||{}).length?{labels:{...k.generatorOptions?.labels,...g.options?.labels}}:{}),...(opt.annotations?{annotations:opt.annotations}:{})};
   add({o:{apiVersion:'v1',...(Object.keys(data).length?{data}:{}),kind,metadata:meta,...(kind==='Secret'?{type:g.type||'Opaque'}:{})},names:[g.name],hash:!(k.generatorOptions?.disableNameSuffixHash||g.options?.disableNameSuffixHash)});
  }
  // patches
  // O nome do alvo é uma expressão regular; aqui valem texto e .*
  const named=(want,n)=>{if(!/^(?:[\w-]|\.\*|\.(?=\w))*$/.test(want))t.note('patches.target.name: '+want);return LAB.wild(want.replace(/\.\*/g,'*'),n)};
  const by=(target,x)=>(!target.kind||target.kind===x.o.kind)&&(!target.name||x.names.some(n=>named(target.name,n)))&&(!target.namespace||target.namespace===x.o.metadata.namespace)&&(!target.labelSelector||target.labelSelector.split(',').every(l=>{const [a,b]=l.split('=');return x.o.metadata.labels?.[a]===b}));
  const strategic=(p,target)=>{
   const hit=target?list.filter(x=>by(target,x)):list.filter(x=>x.o.kind===p.kind&&x.names.includes(p.metadata?.name));
   if(!hit.length&&!target)t.fail(`error: no resource matches strategic merge patch "${p.kind}.${String(p.apiVersion).split('/').reverse().join('.')}/${p.metadata?.name}.${p.metadata?.namespace||'[noNs]'}": no matches for Id ${p.kind}.${String(p.apiVersion).split('/').reverse().join('.')}/${p.metadata?.name}.${p.metadata?.namespace||'[noNs]'}; failed to find unique target for patch ${p.kind}.${String(p.apiVersion).split('/').reverse().join('.')}/${p.metadata?.name}.${p.metadata?.namespace||'[noNs]'}`);
   for(const x of hit){if(p.$patch==='delete'){list.splice(list.indexOf(x),1);continue}const name=x.o.metadata.name,n=front(t.merge(x.o,p,null),p);n.metadata.name=name;x.o=n}
  };
  const patch=(text,target)=>{const p=t.load(text);if(Array.isArray(p)){if(!target)t.fail('error: must specify a target for JSON patch '+text.trim());for(const x of list.filter(x=>by(target,x)))x.o=t.json6902(x.o,p)}else for(const d of t.parse(text,'patch',true))strategic(d,target)};
  for(const p of k.patchesStrategicMerge||[])patch(/\n/.test(p)?p:local(p,'loading patch'));
  for(const p of [...(k.patches||[]),...(k.patchesJson6902||[])])patch(p.patch??local(p.path,'loading patch'),p.target);
  // namespace, nome, rótulos, anotações, réplicas e imagens
  for(const x of list){
   const o=x.o,m=o.metadata,known=LAB.byKind[o.kind],tpl=template(o);
   if(k.namespace){if(!known||known.namespaced)m.namespace=k.namespace;else if(o.kind==='Namespace')m.name=k.namespace;for(const s of o.subjects||[])if(s.kind==='ServiceAccount')s.namespace=k.namespace}
   if((k.namePrefix||k.nameSuffix)&&!['Namespace','CustomResourceDefinition'].includes(o.kind)){m.name=(k.namePrefix||'')+m.name+(k.nameSuffix||'');x.names.push(m.name)}
   const label=(pairs,sel,inTemplate)=>{
    m.labels={...m.labels,...pairs};
    if(sel){if(o.kind==='Service'&&o.spec?.selector)o.spec.selector={...o.spec.selector,...pairs};else if(o.spec?.selector&&['Deployment','ReplicaSet','StatefulSet','DaemonSet'].includes(o.kind))o.spec.selector.matchLabels={...o.spec.selector.matchLabels,...pairs};for(const s of [o.kind==='PodDisruptionBudget'&&o.spec?.selector,...(o.kind==='NetworkPolicy'?[o.spec?.podSelector,...(o.spec?.ingress||[]).flatMap(r=>(r.from||[]).map(x=>x.podSelector)),...(o.spec?.egress||[]).flatMap(r=>(r.to||[]).map(x=>x.podSelector))]:[])])if(s?.matchLabels)s.matchLabels={...s.matchLabels,...pairs}}
    const job=o.spec?.jobTemplate;if((sel||inTemplate)&&job)job.metadata={...job.metadata,labels:{...job.metadata?.labels,...pairs}};
    if((sel||inTemplate)&&tpl)tpl.metadata={...tpl.metadata,labels:{...tpl.metadata?.labels,...pairs}};
   };
   if(k.commonLabels)label(k.commonLabels,true);
   for(const l of k.labels||[])label(l.pairs||{},l.includeSelectors,l.includeTemplates);
   if(k.commonAnnotations){m.annotations={...m.annotations,...k.commonAnnotations};const job=o.spec?.jobTemplate;if(job)job.metadata={...job.metadata,annotations:{...job.metadata?.annotations,...k.commonAnnotations}};if(tpl)tpl.metadata={...tpl.metadata,annotations:{...tpl.metadata?.annotations,...k.commonAnnotations}}}
   for(const r of k.replicas||[])if(x.names.includes(r.name)&&['Deployment','ReplicaSet','StatefulSet'].includes(o.kind))o.spec.replicas=r.count;
   for(const i of k.images||[])for(const c of [...(podSpec(o)?.containers||[]),...(podSpec(o)?.initContainers||[])]){
    const [ref,digest]=(c.image||'').split('@'),cut=ref.lastIndexOf(':')>ref.lastIndexOf('/')?ref.lastIndexOf(':'):ref.length;
    if(ref.slice(0,cut)!==i.name)continue;
    c.image=(i.newName||i.name)+(i.digest?'@'+i.digest:i.newTag!==undefined?':'+i.newTag:digest?'@'+digest:ref.slice(cut));
   }
  }
  for(const r of k.replicas||[])if(!list.some(x=>x.names.includes(r.name)))t.fail(`error: resource with name ${r.name} does not match a config with the following GVK [Deployment.apps/v1 ReplicationController.v1 ReplicaSet.apps/v1 StatefulSet.apps/v1]`);
  for(const x of list)link(x,list);
  return list;
 }
 const link=(x,list)=>refs(x.o,(kind,at,f)=>{const y=list.find(y=>y.o.kind===kind&&y.names.includes(at[f]));if(y)at[f]=y.o.metadata.name});
 const list=build(root);
 for(const x of list)if(x.hash){x.o.metadata.name+='-'+suffix(x.o);x.names.push(x.o.metadata.name)}
 for(const x of list)link(x,list);
 return list.map(x=>clone(x.o)).sort((a,b)=>rank(a)-rank(b)||(rank(a)===500?a.kind<b.kind?-1:a.kind>b.kind?1:0:0)||(a.metadata.name<b.metadata.name?-1:1));
};
})();
