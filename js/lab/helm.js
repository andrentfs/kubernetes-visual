/* Kubernetes Visual — js/lab/helm.js (ADR-044)
   Helm do laboratório: um repositório de charts que só existe aqui, instalação, atualização, histórico e volta.
   Mensagens, ordem e revisões foram comparadas com o Helm v4.3.3 usando os mesmos charts. Os modelos aceitam só o básico da
   linguagem de templates (valores, if, quote, default); o resto avisa que não é simulado. */
(function(){
'use strict';
const LAB=window.K8SLAB,{clone}=LAB,URL_='https://charts.lab.example';
const DEPLOY=(port)=>`apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-{{ .Chart.Name }}
  labels:
    app.kubernetes.io/instance: {{ .Release.Name }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app.kubernetes.io/instance: {{ .Release.Name }}
  template:
    metadata:
      labels:
        app.kubernetes.io/instance: {{ .Release.Name }}
    spec:
      containers:
      - name: {{ .Chart.Name }}
        image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
        ports:
        - containerPort: ${port}
`;
const SERVICE=`apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}-{{ .Chart.Name }}
spec:
  type: {{ .Values.service.type }}
  selector:
    app.kubernetes.io/instance: {{ .Release.Name }}
  ports:
  - port: {{ .Values.service.port }}
`;
const chart=(name,version,app,about,repo,tag,port)=>({meta:{apiVersion:'v2',appVersion:app,description:about,name,type:'application',version},values:`replicaCount: 1\nimage:\n  repository: ${repo}\n  tag: "${tag}"\nservice:\n  type: ClusterIP\n  port: ${port}\n`,templates:{'deployment.yaml':DEPLOY(port),'service.yaml':SERVICE}});
const WEB='A small web server for practice',CACHE='An in-memory cache for practice';
const INDEX=[chart('web','1.2.0','1.29.0',WEB,'nginx','1.29',80),chart('web','1.1.0','1.28.0',WEB,'nginx','1.28',80),chart('web','1.0.0','1.27.0',WEB,'nginx','1.27',80),chart('cache','2.1.0','8.0.0',CACHE,'redis','8',6379),chart('cache','2.0.0','7.4.0',CACHE,'redis','7.4',6379)];
const ORDER=['PriorityClass','Namespace','NetworkPolicy','ResourceQuota','LimitRange','PodDisruptionBudget','ServiceAccount','Secret','ConfigMap','StorageClass','PersistentVolume','PersistentVolumeClaim','ClusterRole','ClusterRoleBinding','Role','RoleBinding','Service','DaemonSet','Pod','ReplicaSet','Deployment','HorizontalPodAutoscaler','StatefulSet','Job','CronJob','IngressClass','Ingress'];
class Stop extends Error{}

LAB.helm=function({C,K,fs,shell,say,help,ns:current,refused}){
 const repos=[],Y=globalThis.jsyaml,fail=m=>{throw new Stop(m)},note=w=>fail(say('Este laboratório não simula: ','Not simulated in this lab: ')+w);
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),mix=(a,b)=>{const out=clone(a)||{};for(const [k,v] of Object.entries(b||{}))if(v===null)delete out[k];else out[k]=obj(v)&&obj(out[k])?mix(out[k],v):clone(v);return out};
 const pad=rows=>{const w=rows[0].map((_,i)=>Math.max(...rows.map(r=>String(r[i]).length)));return rows.map(r=>r.map((v,i)=>String(v).padEnd(w[i])).join('\t')).join('\n')};
 const D2=n=>String(n).padStart(2,'0'),stamp=t=>{const d=new Date(t);return`${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()]} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${D2(d.getUTCHours())}:${D2(d.getUTCMinutes())}:${D2(d.getUTCSeconds())} ${d.getUTCFullYear()}`},full=t=>new Date(t).toISOString().replace('T',' ').replace('Z','000000 +0000 UTC');

 /* ---------- argumentos ---------- */
 const SHORT={n:'namespace',f:'values',o:'output',i:'install',A:'all-namespaces',g:'generate-name',a:'all',q:'short',l:'selector',s:'show-only'};
 const TAKES='namespace values output version set set-string timeout revision max filter repo untardir destination selector show-only description history-max'.split(' ');
 const BOOL='install all-namespaces create-namespace generate-name all short wait rollback-on-failure atomic reuse-values reset-values reset-then-reuse-values keep-history untar versions force-update skip-crds debug no-headers dry-run cleanup-on-fail devel'.split(' ');
 const ALL={list:['all-namespaces','short','filter','output','namespace','max','selector','no-headers']};
 function parse(args){
  const pos=[],f={};
  for(let i=0;i<args.length;i++){
   const m=/^--([\w-]+)(?:=([\s\S]*))?$/.exec(args[i]),s=/^-([a-zA-Z])(?:=?([\s\S]+))?$/.exec(args[i]);
   if(!m&&!s){pos.push(args[i]);continue}
   const k=m?m[1]:SHORT[s[1]],v=m?m[2]:s[2],only=ALL[pos[0]];
   if(!k||!TAKES.includes(k)&&!BOOL.includes(k)||only&&!only.includes(k)||k==='all'&&pos[0]!=='get'){
    const known=m&&help(['helm',...pos])?.txt.includes('--'+k);if(known&&!only)note('helm --'+k);
    fail('Error: '+(m?'unknown flag: --'+m[1]:`unknown shorthand flag: '${s[1]}' in -${s[1]}`));
   }
   if(BOOL.includes(k)){f[k]=v??'true';continue}
   const val=v??args[++i];if(val===undefined)fail(`Error: flag needs an argument: ${m?'--'+k:`'${s[1]}' in -${s[1]}`}`);
   (f[k]=f[k]||[]).push(val);
  }
  return{pos,f,one:k=>f[k]?.at?.(-1)};
 }
 /** --set a.b=1,c=x: números e booleanos viram tipos; --set-string mantém texto. */
 function assign(into,text,string){
  for(const part of text.match(/(?:\\.|[^,\\])+/g)||[]){
   const i=part.indexOf('=');if(i<1)fail(`Error: failed parsing --set data: key ${JSON.stringify(part)} has no value`);
   const keys=part.slice(0,i).replace(/\[(\d+)\]/g,'.$1').split('.'),raw=part.slice(i+1).replace(/\\(.)/g,'$1');if(keys.some(k=>['__proto__','constructor','prototype'].includes(k)))fail('Error: invalid key');
   const v=string?raw:raw==='true'?true:raw==='false'?false:raw==='null'?null:/^-?(0|[1-9]\d*)$/.test(raw)?+raw:raw,add=keys.reduceRight((x,k)=>({[k]:x}),v);
   const put=(a,b)=>{const out={...a};for(const [k,x] of Object.entries(b))out[k]=obj(x)?put(obj(out[k])?out[k]:{},x):x;return out};into=put(into,add);
  }
  return into;
 }
 function given(a){
  let v={};
  for(const file of a.f.values||[]){const p=fs.resolve(file);if(fs.stat(p)!=='file')fail(`Error: open ${file}: no such file or directory`);let x;try{x=Y.load(fs.text(p))}catch(e){fail(`Error: failed to parse ${file}: error converting YAML to JSON: yaml: line ${(e.mark?.line??0)+1}: ${e.reason}`)}v=mix(v,x||{})}
  for(const s of a.f.set||[])v=assign(v,s);for(const s of a.f['set-string']||[])v=assign(v,s,true);
  return v;
 }

 /* ---------- charts ---------- */
 const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return y[i]-x[i];return 0};
 const range=(v,want)=>{const m=/^(\^|~|>=|>|<=|<|=)?\s*v?(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?$/.exec(want);if(!m)return false;const [,op='',a,b,c]=m,free=x=>x===undefined||x==='x'||x==='*',p=v.split('.').map(Number),base=`${a}.${free(b)?0:b}.${free(c)?0:c}`,d=-newer(v,base);
  if(op==='^')return d>=0&&p[0]===+a;if(op==='~')return d>=0&&p[0]===+a&&(free(b)||p[1]===+b);if(op==='>=')return d>=0;if(op==='>')return d>0;if(op==='<=')return d<=0;if(op==='<')return d<0;return p[0]===+a&&(free(b)||p[1]===+b)&&(free(c)||p[2]===+c)};
 function fromFolder(ref){
  const dir=fs.resolve(ref);if(fs.stat(dir)!=='dir')return null;
  if(fs.stat(dir+'/Chart.yaml')!=='file')fail('Error: Chart.yaml file is missing');
  const meta=Y.load(fs.text(dir+'/Chart.yaml'))||{},templates={},names=shell.names(dir+'/templates/').filter(n=>/\.(ya?ml|txt)$/.test(n.replace(/.*\//,'')));
  for(const n of names){const b=n.replace(/.*\//,'');templates[b]=fs.text(dir+'/templates/'+b)+'\n'}
  return{meta,values:fs.stat(dir+'/values.yaml')==='file'?fs.text(dir+'/values.yaml')+'\n':'',templates};
 }
 function find(ref,a,FAIL=''){
  const err=m=>fail('Error: '+FAIL+m),want=a.one('version'),folder=/^[./]/.test(ref)||fs.stat(fs.resolve(ref))==='dir'?fromFolder(ref):null;
  if(folder)return folder;
  let name=ref,where;
  if(a.one('repo')){if(a.one('repo').replace(/\/$/,'')!==URL_)err(`looks like ${JSON.stringify(a.one('repo'))} is not a valid chart repository or cannot be reached`);where=a.one('repo')}
  else{
   const m=/^([\w-]+)\/([\w-]+)$/.exec(ref);if(!m)err(/^(oci|https?):/.test(ref)?say('sem acesso à internet neste laboratório','no internet access in this lab'):/^[./]/.test(ref)?`path ${JSON.stringify(ref)} not found`:`non-absolute URLs should be in form of repo_name/path_to_chart, got: ${ref}`);
   if(!repos.some(r=>r.name===m[1]))err(`repo ${m[1]} not found`);where=m[1];name=m[2];
  }
  const list=INDEX.filter(c=>c.meta.name===name);if(!list.length)err(`chart ${JSON.stringify(name)} matching ${want||''} not found in ${where} index. (try 'helm repo update'): no chart name found`);
  const hit=want?list.find(c=>range(c.meta.version,want)):list[0];if(!hit)err(`chart ${JSON.stringify(name)} matching ${want} not found in ${where} index. (try 'helm repo update'): no chart version found for ${name}-${want}`);
  return hit;
 }
 /** O básico de Go templates. Um valor ausente num texto sai vazio, como no Helm. */
 function render(text,ctx){
  const value=(e)=>{
   const [head,...pipes]=e.split('|').map(x=>x.trim()),get=p=>p.slice(1).split('.').filter(Boolean).reduce((x,k)=>x==null?undefined:x[k],ctx),atom=w=>/^"/.test(w)?w.slice(1,-1):/^-?\d+$/.test(w)?+w:w==='true'?true:w==='false'?false:/^\.[\w.]*$/.test(w)?get(w):note('template: '+w);
   let v;const m=/^(quote|default|upper|lower)\s+(.+)$/.exec(head);if(m)pipes.unshift(m[1]==='default'?'default '+m[2].split(/\s+/)[0]:m[1]);v=atom(m?m[1]==='default'?m[2].split(/\s+/)[1]:m[2]:head);
   for(const p of pipes){const d=/^default\s+(.+)$/.exec(p);if(p==='quote')v=JSON.stringify(String(v??''));else if(p==='upper')v=String(v).toUpperCase();else if(p==='lower')v=String(v).toLowerCase();else if(d)v=v===undefined||v===''||v===null||v===0||v===false?atom(d[1]):v;else note('template: '+p)}
   return v;
  };
  // {{- e -}} comem os espaços dos lados.
  const parts=text.replace(/\s*\{\{-/g,'{{').replace(/-\}\}\s*/g,'}}').split(/(\{\{[\s\S]*?\}\})/),stack=[];let out='';
  for(const p of parts){
   const m=/^\{\{\s*([\s\S]*?)\s*\}\}$/.exec(p),live=stack.every(x=>x.on);
   if(!m){if(live)out+=p;continue}
   if(/^\/\*/.test(m[1]))continue;
   if(/^if\s/.test(m[1])){const e=m[1].slice(3),not=/^not\s+/.test(e),v=live&&value(e.replace(/^not\s+/,'')),yes=!!v&&!(Array.isArray(v)&&!v.length)&&!(obj(v)&&!Object.keys(v).length);stack.push({on:not?!yes:yes});continue}
   if(m[1]==='else'){const t=stack.at(-1);if(!t)fail('Error: parse error');t.on=!t.on;continue}
   if(m[1]==='end'){if(!stack.pop())fail('Error: parse error');continue}
   if(/^(range|with|include|define|template|block)\b|^\$/.test(m[1]))note('template: '+m[1]);
   if(live){const v=value(m[1]);out+=v===undefined||v===null?'':obj(v)?`map[${Object.keys(v).sort().map(k=>k+':'+v[k]).join(' ')}]`:v}
  }
  return out;
 }
 /** Arquivos prontos na ordem em que o Helm os instala: [{file, text, o}]. */
 function make(c,user,name,ns,rev){
  const values=mix(Y.load(c.values)||{},user),ctx={Values:values,Release:{Name:name,Namespace:ns,Service:'Helm',Revision:rev,IsInstall:rev===1,IsUpgrade:rev>1},Chart:{Name:c.meta.name,Version:c.meta.version,AppVersion:c.meta.appVersion,Description:c.meta.description}},docs=[];
  let notes='';
  for(const [file,t] of Object.entries(c.templates)){
   const text=render(t,ctx);if(/NOTES\.txt$/.test(file)){notes=text.trim();continue}
   for(const part of text.split(/^---\s*$/m)){if(!part.trim())continue;let o;try{o=Y.load(part)}catch(e){fail(`Error: YAML parse error on ${c.meta.name}/templates/${file}: error converting YAML to JSON: yaml: line ${(e.mark?.line??0)+1}: ${e.reason}`)}if(o)docs.push({file:`${c.meta.name}/templates/${file}`,text:part.replace(/^\n+/,''),o})}
  }
  const rank=o=>{const i=ORDER.indexOf(o.kind);return i<0?99:i};docs.sort((a,b)=>rank(a.o)-rank(b.o)||(a.o.metadata?.name<b.o.metadata?.name?-1:1));
  return{docs,notes,values,manifest:docs.map(d=>`---\n# Source: ${d.file}\n${d.text}`).join('\n')};
 }

 /* ---------- releases: guardados em Secrets, como o Helm faz ---------- */
 const KIND='helm.sh/release.v1',secret=(name,rev)=>`sh.helm.release.v1.${name}.v${rev}`;
 const all=ns=>C.list('Secret',ns||undefined).filter(s=>s.type===KIND).map(s=>JSON.parse(LAB.unb64(s.data.release))).sort((a,b)=>a.revision-b.revision);
 const history=(ns,name)=>all(ns).filter(r=>r.name===name),current_=(ns,name)=>history(ns,name).at(-1);
 function store(r){
  const name=secret(r.name,r.revision),o={apiVersion:'v1',kind:'Secret',metadata:{name,namespace:r.namespace,labels:{modifiedAt:String(Math.floor(C.now()/1000)),name:r.name,owner:'helm',status:r.status,version:String(r.revision)}},type:KIND,data:{release:LAB.b64(JSON.stringify(r))}},old=C.get('Secret',r.namespace,name);
  if(old)C.update({...old,metadata:{...old.metadata,labels:o.metadata.labels},data:o.data});else C.create(o);
 }
 const mark=r=>{for(const x of history(r.namespace,r.name))if(x.status==='deployed'){x.status='superseded';store(x)}store(r)};
 const owned=(o,r)=>{const n=clone(o),k=LAB.byKind[n.kind];n.metadata=n.metadata||{};if(k.namespaced)n.metadata.namespace=n.metadata.namespace||r.namespace;n.metadata.labels={...n.metadata.labels,'app.kubernetes.io/managed-by':'Helm'};n.metadata.annotations={...n.metadata.annotations,'meta.helm.sh/release-name':r.name,'meta.helm.sh/release-namespace':r.namespace};return n};
 const objects=m=>m.split(/^---\s*$/m).map(t=>t.trim()&&Y.load(t)).filter(Boolean);
 function deploy(r,before,what){
  const now=objects(r.manifest).map(o=>{if(!LAB.byKind[o.kind]||LAB.byKind[o.kind].apiVersion!==o.apiVersion)fail(`Error: ${what} FAILED: unable to build kubernetes objects from release manifest: resource mapping not found for name: ${JSON.stringify(o.metadata?.name||'')} namespace: "" from "": no matches for kind ${JSON.stringify(o.kind)} in version ${JSON.stringify(o.apiVersion)}\nensure CRDs are installed first`);return owned(o,r)}),was=before?objects(before.manifest).map(o=>owned(o,r)):[],id=o=>o.kind+'/'+(o.metadata.namespace||'')+'/'+o.metadata.name;
  for(const o of now){
   const live=C.get(o.kind,o.metadata.namespace,o.metadata.name);
   if(live&&!was.some(x=>id(x)===id(o))&&live.metadata.annotations?.['meta.helm.sh/release-name']!==r.name)
    fail(`Error: ${what} FAILED: unable to continue with ${what==='UPGRADE'?'update':'install'}: ${o.kind} ${JSON.stringify(o.metadata.name)} in namespace ${JSON.stringify(o.metadata.namespace||'')} exists and cannot be imported into the current release: invalid ownership metadata; label validation error: missing key "app.kubernetes.io/managed-by": must be set to "Helm"; annotation validation error: missing key "meta.helm.sh/release-name": must be set to ${JSON.stringify(r.name)}; annotation validation error: missing key "meta.helm.sh/release-namespace": must be set to ${JSON.stringify(r.namespace)}`);
  }
  try{for(const o of now){const live=C.get(o.kind,o.metadata.namespace,o.metadata.name);if(!live)C.create(o);else C.update({...K.merge(live,o,was.find(x=>id(x)===id(o))),status:live.status})}}
  catch(e){if(!(e instanceof LAB.ApiError))throw e;fail(`Error: ${what} FAILED: ${e.message}`)}
  for(const o of was)if(!now.some(x=>id(x)===id(o))&&C.get(o.kind,o.metadata.namespace,o.metadata.name))C.remove(o.kind,o.metadata.namespace,o.metadata.name);
 }
 const card=r=>[`NAME: ${r.name}`,`LAST DEPLOYED: ${stamp(r.at)}`,`NAMESPACE: ${r.namespace}`,`STATUS: ${r.status}`,`REVISION: ${r.revision}`,`DESCRIPTION: ${r.about}`];
 const tail=r=>['TEST SUITE: None',...(r.notes?['NOTES:',r.notes]:[])];
 const title=r=>`${r.chart.name}-${r.chart.version}`;
 const out=(v,a)=>a.one('output')==='json'?JSON.stringify(v):a.one('output')==='yaml'?LAB.dump(v):null;

 function install(a,ns,[name,ref,more],{upgrade=false}={}){
  if(a.f['generate-name']){if(ref)fail(`Error: INSTALLATION FAILED: cannot set --generate-name and also specify a name`);ref=name;name=(ref||'').split('/').pop()+'-'+Math.floor(C.now()/1000)}
  if(!ref)fail(name?'Error: INSTALLATION FAILED: must either provide a name or specify --generate-name':`Error: "helm install" requires at least 1 argument\n\nUsage:  helm install [NAME] [CHART] [flags]`);
  if(more)fail('Error: INSTALLATION FAILED: expected at most two arguments, unexpected arguments: '+more);
  let user;const c=find(ref,a,'INSTALLATION FAILED: '),dry=a.f['dry-run'];try{user=given(a)}catch(e){if(e instanceof Stop)e.message=e.message.replace(/^Error: (?=failed|open)/,'Error: INSTALLATION FAILED: ');throw e}
  if(name.length>53||!/^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/.test(name)){const why=`release name ${JSON.stringify(name)}: invalid release name, must match regex ^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$ and the length must not be longer than 53`;fail(`level=ERROR msg="release name check failed" error=${JSON.stringify(why)}\nError: INSTALLATION FAILED: release name check failed: ${why}`)}
  if(current_(ns,name)&&!dry)fail('level=ERROR msg="release name check failed" error="cannot reuse a name that is still in use"\nError: INSTALLATION FAILED: release name check failed: cannot reuse a name that is still in use');
  const b=make(c,user,name,ns,1),r={name,namespace:ns,revision:1,at:C.now(),status:'deployed',about:'Install complete',chart:c.meta,defaults:c.values,values:user,manifest:b.manifest,notes:b.notes};
  if(dry){r.status='pending-install';r.about='Dry run complete';return[...(dry==='true'?[`level=WARN msg="--dry-run is deprecated and should be replaced with '--dry-run=client'"`]:[]),...card(r),'TEST SUITE: None','HOOKS:','MANIFEST:',b.manifest,...(b.notes?['NOTES:',b.notes]:[])].join('\n')}
  if(!C.get('Namespace','',ns)){if(!a.f['create-namespace'])fail(`Error: INSTALLATION FAILED: create: failed to create: namespaces ${JSON.stringify(ns)} not found`);C.create({apiVersion:'v1',kind:'Namespace',metadata:{name:ns}})}
  deploy(r,null,'INSTALLATION');store(r);
  return[...(upgrade?[`Release ${JSON.stringify(name)} does not exist. Installing it now.`]:[]),...card(r),...tail(r)].join('\n');
 }
 const flagOld=a=>a.f.atomic?['Flag --atomic has been deprecated, use --rollback-on-failure instead']:[];
 const DO={
  version:a=>a.f.short?'v4.3.3':'version.BuildInfo{Version:"v4.3.3", GitTreeState:"clean", GoVersion:"go1.27.5", KubeClientVersion:"v1.37"}',
  repo(a,ns,[sub,name,url]){
   if(sub==='list'||sub==='ls')return repos.length?out(repos.map(r=>({name:r.name,url:r.url})),a)??pad([['NAME','URL'],...repos.map(r=>[r.name,r.url])]):'no repositories to show';
   if(sub==='add'){
    if(!url)fail('Error: "helm repo add" requires 2 arguments\n\nUsage:  helm repo add [NAME] [URL] [flags]');
    const u=url.replace(/\/$/,''),old=repos.find(r=>r.name===name);
    if(old&&old.url===url)return`${JSON.stringify(name)} already exists with the same configuration, skipping`;
    if(old&&!a.f['force-update'])fail(`Error: repository name (${name}) already exists, please specify a different name`);
    if(u!==URL_)fail(`Error: looks like ${JSON.stringify(url)} is not a valid chart repository or cannot be reached: ${say(`este laboratório não acessa a internet; o repositório daqui é ${URL_}`,`this lab has no internet access; the repository here is ${URL_}`)}`);
    if(old)old.url=url;else repos.push({name,url});return`${JSON.stringify(name)} has been added to your repositories`;
   }
   if(sub==='update'||sub==='up'){
    if(!repos.length)fail('Error: no repositories found. You must add one before updating');
    if(name&&!repos.some(r=>r.name===name))fail(`Error: no repositories found matching '${name}'.  Nothing will be updated`);
    return['Hang tight while we grab the latest from your chart repositories...',...repos.filter(r=>!name||r.name===name).map(r=>`...Successfully got an update from the ${JSON.stringify(r.name)} chart repository`),'Update Complete. ⎈Happy Helming!⎈'].join('\n');
   }
   if(sub==='remove'||sub==='rm'){if(!repos.length)fail('Error: no repositories configured');const i=repos.findIndex(r=>r.name===name);if(i<0)fail(`Error: no repo named ${JSON.stringify(name)} found`);repos.splice(i,1);return`${JSON.stringify(name)} has been removed from your repositories`}
   return note('helm repo '+(sub||''));
  },
  search(a,ns,[where,...words]){
   if(where!=='repo')note('helm search '+(where||''));if(!repos.length)fail('Error: no repositories configured');
   const list=repos.flatMap(r=>INDEX.map(c=>({c,name:r.name+'/'+c.meta.name}))).filter(x=>words.every(w=>(x.name+' '+x.c.meta.description).toLowerCase().includes(w.toLowerCase()))),seen=new Set(),want=a.one('version'),rows=list.filter(x=>want?range(x.c.meta.version,want):1).filter(x=>a.f.versions||!seen.has(x.name)&&seen.add(x.name)).sort((x,y)=>x.name<y.name?-1:x.name>y.name?1:newer(x.c.meta.version,y.c.meta.version));
   return rows.length?pad([['NAME','CHART VERSION','APP VERSION','DESCRIPTION'],...rows.map(x=>[x.name,x.c.meta.version,x.c.meta.appVersion,x.c.meta.description])]):'No results found';
  },
  show(a,ns,[what,ref]){if(!['values','chart'].includes(what))note('helm show '+(what||''));if(!ref)fail(`Error: "helm show ${what}" requires 1 argument\n\nUsage:  helm show ${what} [CHART] [flags]`);const c=find(ref,a);return what==='values'?c.values:LAB.dump(c.meta)+'\n'},
  list(a,ns){
   const by=new Map();for(const r of all(a.f['all-namespaces']?null:ns))by.set(r.namespace+'/'+r.name,r);
   // --filter é uma expressão regular; aqui valem texto, ^, $ e .*
   const want=a.one('filter')||'';if(!/^\^?(?:[\w-]|\.\*)*\$?$/.test(want))note('--filter '+want);
   const seek=(want[0]==='^'?'':'*')+want.replace(/^\^|\$$/g,'').replace(/\.\*/g,'*')+(want.endsWith('$')?'':'*'),rows=[...by.values()].filter(r=>LAB.wild(seek,r.name)).sort((x,y)=>x.name<y.name?-1:1);
   if(a.f.short)return rows.map(r=>r.name).join('\n');
   const data=rows.map(r=>({app_version:r.chart.appVersion,chart:title(r),name:r.name,namespace:r.namespace,revision:String(r.revision),status:r.status,updated:full(r.at)}));
   return out(data,a)??pad([['NAME','NAMESPACE','REVISION','UPDATED','STATUS','CHART','APP VERSION'],...data.map(r=>[r.name,r.namespace,r.revision,r.updated,r.status,r.chart,r.app_version])]);
  },
  install:(a,ns,p)=>[...flagOld(a),install(a,ns,p)].join('\n'),
  upgrade(a,ns,[name,ref]){
   if(!ref)fail('Error: "helm upgrade" requires 2 arguments\n\nUsage:  helm upgrade [RELEASE] [CHART] [flags]');
   const last=current_(ns,name),live=history(ns,name).filter(r=>r.status==='deployed').at(-1);
   if(!last||last.status==='uninstalled'){if(a.f.install)return[...flagOld(a),install(a,ns,[name,ref],{upgrade:true})].join('\n');fail(`Error: UPGRADE FAILED: ${JSON.stringify(name)} has no deployed releases`)}
   const c=find(ref,a,'UPGRADE FAILED: '),mine=given(a),reuse=a.f['reuse-values']||a.f['reset-then-reuse-values']||!a.f['reset-values']&&!Object.keys(mine).length,user=reuse?mix(live.values||{},mine):mine;
   const base=a.f['reuse-values']?{...c,values:LAB.dump(mix(Y.load(c.values)||{},Y.load(live.defaults)||{}))}:c,b=make(base,user,name,ns,last.revision+1),r={name,namespace:ns,revision:last.revision+1,at:C.now(),status:'deployed',about:'Upgrade complete',chart:c.meta,defaults:base.values,values:user,manifest:b.manifest,notes:b.notes};
   if(a.f['dry-run']){r.status='pending-upgrade';r.about='Dry run complete';return[`Release ${JSON.stringify(name)} has been upgraded. Happy Helming!`,...card(r),'TEST SUITE: None','HOOKS:','MANIFEST:',b.manifest].join('\n')}
   deploy(r,live,'UPGRADE');mark(r);return[...flagOld(a),`Release ${JSON.stringify(name)} has been upgraded. Happy Helming!`,...card(r),...tail(r)].join('\n');
  },
  rollback(a,ns,[name,rev]){
   if(!name)fail('Error: "helm rollback" requires at least 1 argument\n\nUsage:  helm rollback <RELEASE> [REVISION] [flags]');
   const h=history(ns,name),last=h.at(-1);if(!last)fail('Error: release: not found');
   const to=!rev||rev==='0'?h.at(-2):h.find(r=>r.revision===+rev);if(!to)fail(`Error: release has no ${rev||0} version`);
   const live=h.filter(r=>r.status==='deployed').at(-1)||last,r={...clone(to),revision:last.revision+1,at:C.now(),status:'deployed',about:'Rollback to '+to.revision};
   deploy(r,live,'ROLLBACK');mark(r);return'Rollback was a success! Happy Helming!';
  },
  uninstall(a,ns,names){
   if(!names.length)fail('Error: "helm uninstall" requires at least 1 argument\n\nUsage:  helm uninstall RELEASE_NAME [...] [flags]');
   return names.map(name=>{const h=history(ns,name),last=h.at(-1);if(!last)fail(`Error: uninstall: Release not loaded: ${name}: release: not found`);
    if(last.status==='uninstalled')fail(`Error: the release named ${JSON.stringify(name)} is already deleted`);
    for(const o of objects(last.manifest).map(o=>owned(o,last)))if(C.get(o.kind,o.metadata.namespace,o.metadata.name))C.remove(o.kind,o.metadata.namespace,o.metadata.name);
    if(a.f['keep-history']){last.status='uninstalled';last.about='Uninstallation complete';store(last)}else for(const r of h)C.remove('Secret',ns,secret(name,r.revision));
    return`release ${JSON.stringify(name)} uninstalled`}).join('\n');
  },
  history(a,ns,[name]){
   if(!name)fail('Error: "helm history" requires 1 argument\n\nUsage:  helm history RELEASE_NAME [flags]');
   const h=history(ns,name).slice(a.one('max')?-a.one('max'):0);if(!h.length)fail('Error: release: not found');
   return out(h.map(r=>({app_version:r.chart.appVersion,chart:title(r),description:r.about,revision:r.revision,status:r.status,updated:new Date(r.at).toISOString()})),a)??pad([['REVISION','UPDATED','STATUS','CHART','APP VERSION','DESCRIPTION'],...h.map(r=>[r.revision,stamp(r.at),r.status,title(r),r.chart.appVersion,r.about])]);
  },
  status(a,ns,[name]){
   const r=pick(a,ns,name,'status');if(a.one('output'))note('helm status -o '+a.one('output'));
   const list=objects(r.manifest).map(o=>owned(o,r)),show=(...w)=>K.run(['get',...w,'-n',ns]).txt,parts=[];
   for(const o of list.filter(o=>o.spec?.selector?.matchLabels||o.kind==='Pod')){const sel=Object.entries(o.spec.selector?.matchLabels||{}).map(([k,v])=>k+'='+v).join(',');if(sel)parts.push('==> v1/Pod(related)\n'+show('pods','-l',sel))}
   for(const o of list)parts.push(`==> ${o.apiVersion.split('/').pop()}/${o.kind}\n`+show(LAB.byKind[o.kind].plural,o.metadata.name));
   return[...card(r),...(r.status==='deployed'?['RESOURCES:',parts.join('\n\n'),'','']:[]),...tail(r)].join('\n');
  },
  get(a,ns,[what,name]){
   if(!['values','manifest','notes','all','metadata','hooks'].includes(what))fail(what?`Error: unknown command ${JSON.stringify(what)} for "helm get"`:help(['helm','get']).txt);
   if(['metadata','hooks'].includes(what))note('helm get '+what);
   const r=pick(a,ns,name,'get '+what),user=r.values&&Object.keys(r.values).length?r.values:null,every=mix(Y.load(r.defaults)||{},r.values);
   if(what==='values')return out(a.f.all?every:user,a)??(a.f.all?'COMPUTED VALUES:\n'+LAB.dump(every):'USER-SUPPLIED VALUES:\n'+(user?LAB.dump(user):'null'));
   if(what==='manifest')return r.manifest;if(what==='notes')return r.notes?'NOTES:\n'+r.notes:'';
   return[...card(r).slice(0,5),`CHART: ${r.chart.name}`,`VERSION: ${r.chart.version}`,`APP_VERSION: ${r.chart.appVersion}`,'TEST SUITE: None','USER-SUPPLIED VALUES:',user?LAB.dump(user):'null','','COMPUTED VALUES:',LAB.dump(every),'','HOOKS:','MANIFEST:',r.manifest,...(r.notes?['NOTES:',r.notes]:[])].join('\n');
  },
  template(a,ns,p){
   const [name,ref]=p.length>1?p:['release-name',p[0]];if(!ref)fail('Error: "helm template" requires at least 1 argument\n\nUsage:  helm template [NAME] [CHART] [flags]');
   const c=find(ref,a),b=make(c,given(a),name,ns,1),only=a.f['show-only'];
   if(only){const hit=b.docs.filter(d=>only.some(x=>d.file===c.meta.name+'/'+x));if(!hit.length)fail(`Error: could not find template ${only[0]} in chart`);return hit.map(d=>`---\n# Source: ${d.file}\n${d.text}`).join('\n').trimEnd()}
   return b.manifest.trimEnd();
  },
  pull(a,ns,[ref]){
   if(!ref)fail('Error: "helm pull" requires at least 1 argument\n\nUsage:  helm pull [chart URL | repo/chartname] [...] [flags]');
   const c=find(ref,a),dir=fs.resolve(a.one('untardir')||a.one('destination')||'.')+'/'+c.meta.name,k=dir.replace(/^\/+/,'').replace(/\/+/g,'/');
   if(!a.f.untar){shell.put(k+'-'+c.meta.version+'.tgz','chart '+c.meta.name+' '+c.meta.version);return''}
   if(shell.kind(k))fail(`Error: failed to untar: a file or directory with the name ${k.split('/').pop()} already exists`);
   shell.plant({dirs:[k,k+'/templates'],files:{[k+'/Chart.yaml']:LAB.dump(c.meta),[k+'/values.yaml']:c.values,...Object.fromEntries(Object.entries(c.templates).map(([f,t])=>[k+'/templates/'+f,t]))}});return'';
  },
 };
 const pick=(a,ns,name,cmd)=>{if(!name)fail(`Error: "helm ${cmd}" requires 1 argument\n\nUsage:  helm ${cmd} RELEASE_NAME [flags]`);const rev=a.one('revision'),h=history(ns,name),r=rev?h.find(x=>x.revision===+rev):h.at(-1);if(!r)fail('Error: release: not found');return r};
 const ALIAS={ls:'list',delete:'uninstall',un:'uninstall',del:'uninstall',hist:'history',inspect:'show',fetch:'pull'};
 function run(args){
  try{
   const words=args.filter(a=>!a.startsWith('-')&&a!=='help');
   if(!args.length||args.some(a=>a==='--help'||a==='-h')||args[0]==='help'||['repo','search','show','get'].includes(args[0])&&args.length===1)return help(['helm',...words.map((w,i)=>i?w:ALIAS[w]||w)]);
   const cmd=ALIAS[words[0]]||words[0];
   if(!Object.hasOwn(DO,cmd||''))return LAB.listed(help(['helm']).txt,words[0])?note('helm '+words[0]):fail(`Error: unknown command ${JSON.stringify(words[0]||'')} for "helm"\nRun 'helm --help' for usage.`);
   const a=parse([cmd,...args.slice(args.indexOf(words[0])+1),...args.slice(0,args.indexOf(words[0]))]),off=refused();
   if(off&&!['repo','search','show','pull','template','version'].includes(cmd))fail('Error: kubernetes cluster unreachable: Get "https://192.168.1.10:6443/version": dial tcp 192.168.1.10:6443: connect: connection refused');
   C.warnings.length=0;return{txt:DO[cmd](a,a.one('namespace')||current(),a.pos.slice(1))};
  }catch(e){if(e instanceof Stop)return{txt:e.message,err:1};throw e}
 }
 return{run,repos,url:URL_};
};
LAB.charts=URL_;
})();
