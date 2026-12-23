/* Simulated kubectl terminal. Builds a fake cluster state from the current diagram
   (pods, nodes, Services…) plus per-step overrides, and answers kubectl commands
   with realistic output. Language-neutral output; UI strings in T. */
(function(){
'use strict';
const {LESSONS,OV,ASK,FILES,LS,FILEV,CMT_EN}=window.K8STERM_DATA||{};
const REFV=(window.K8S_REF||{}).patch||'v1.37.0';
const T={
 pt:{title:'Terminal',sim:'simulado',disc:'Terminal simulado. As respostas usam o diagrama e exemplos da aula. Os comandos não alteram o passo nem acessam sistemas reais.',try:'Experimente:',ph:'digite um comando ou help',run:'Rodar no terminal',clear:'limpar',step:'Passo',
  unknownCmd:c=>`# Este terminal simulado não conhece "${c}". Digite help para ver o que dá para rodar.`,
  unknownVerb:v=>`# Dica: o verbo "${v}" não está na simulação. Digite help.`,
  help:`Comandos que este terminal simulado entende:
  kubectl get pods | deploy | rs | svc | endpoints | nodes | ingress
              ds | sts | jobs | cronjobs | cm | secret | pv | pvc | sc
              netpol | events | ns | all
  kubectl describe pod | node | deploy | svc | cm | pvc | pv | netpol <nome>
  kubectl exec <pod> -- env | id | cat <arquivo> | nc | wget | nslookup
  kubectl logs <pod> [--previous] [-c <container>]
  kubectl scale deploy <nome> --replicas=N
  kubectl delete pod <nome>
  kubectl run · create · apply · expose · patch · rollout · set image · top
  opções: -n <ns>  -A  -o wide|yaml|name  -l app=api  -w  --show-labels
          --dry-run=client -o yaml
  atalhos: k = kubectl · | grep · | grep -v · | base64 -d · clear · history
  ls · cat <arquivo>.yaml (somente leitura) · na aula de troubleshooting: systemctl, journalctl, crictl.
# A saída é de exemplo, gerada a partir do que o diagrama mostra neste passo.`,
  watch:'# (-w fica observando; aqui a simulação para sozinha)'},
 en:{title:'Terminal',sim:'simulated',disc:'Simulated terminal. Responses use the diagram and lesson examples. Commands never change the step or access real systems.',try:'Try:',ph:'type a command or help',run:'Run in terminal',clear:'clear',step:'Step',
  unknownCmd:c=>`# This simulated terminal doesn't know "${c}". Type help to see what you can run.`,
  unknownVerb:v=>`# Tip: the verb "${v}" isn't part of the simulation. Type help.`,
  help:`Commands this simulated terminal understands:
  kubectl get pods | deploy | rs | svc | endpoints | nodes | ingress
              ds | sts | jobs | cronjobs | cm | secret | pv | pvc | sc
              netpol | events | ns | all
  kubectl describe pod | node | deploy | svc | cm | pvc | pv | netpol <name>
  kubectl exec <pod> -- env | id | cat <file> | nc | wget | nslookup
  kubectl logs <pod> [--previous] [-c <container>]
  kubectl scale deploy <name> --replicas=N
  kubectl delete pod <name>
  kubectl run · create · apply · expose · patch · rollout · set image · top
  flags: -n <ns>  -A  -o wide|yaml|name  -l app=api  -w  --show-labels
         --dry-run=client -o yaml
  shortcuts: k = kubectl · | grep · | grep -v · | base64 -d · clear · history
  ls · cat <file>.yaml (read-only) · in the troubleshooting lesson: systemctl, journalctl, crictl.
# Output is an example, generated from what the diagram shows in this step.`,
  watch:'# (-w keeps watching; here the simulation stops by itself)'}
};

/* ---------- small utils ---------- */
const AL='bcdfghjklmnpqrstvwxz2456789';
function hs(s,n){let h=2166136261>>>0;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;let o='';for(let i=0;i<n;i++){h=Math.imul(h^(h>>>13),2654435761)>>>0;o+=AL[h%AL.length]}return o}
function hn(s,m){let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h%m}
function table(rows,head){const all=[head,...rows].map(r=>r.map(x=>String(x??'')));const w=head.map((_,i)=>Math.max(...all.map(r=>r[i].length)));return all.map(r=>r.map((x,i)=>i===r.length-1?x:x.padEnd(w[i]+3)).join('').trimEnd()).join('\n')}
const pad=(k,n=18)=>(k+':').padEnd(n);
const clone=o=>JSON.parse(JSON.stringify(o));
function now(){return new Date()}
function iso(d){return d.toISOString().replace(/\.\d+Z$/,'.'+String(d.getMilliseconds()).padStart(3,'0')+'Z')}
function rfc(d){return d.toUTCString().replace('GMT','+0000')}
const ago=(sec)=>new Date(Date.now()-sec*1000);
function ageS(a){const m=/^(\d+)([smhd])$/.exec(a||'');if(!m)return 3600;return +m[1]*({s:1,m:60,h:3600,d:86400})[m[2]]}

/* ---------- images / owners ---------- */
const IMG={api:'loja/api:1.0',web:'nginx:1.27',db:'postgres:16',agent:'fluent/fluent-bit:3.0',relatorio:'busybox:1.36',backup:'busybox:1.36',relatorios:'loja/relatorios:2.3',app:'loja/app:1.4','loja-v1':'loja/api:1.0','loja-v2':'loja/api:2.0','loja-v2.1':'loja/api:2.1',log:'busybox:1.36'};
const NOTPOD=new Set(['kubelet','registry','crictl','etcd','apiserver','sched','init','proxy','adapter','taint','cni','kube-proxy','coredns','attacker','root','log','/data','loja/api']);
// ReplicaSet de um pod ou Deployment. Na lição de rollout, o Deployment api tem um ReplicaSet por versão (rev).
const rsName=(o,lesson)=>o.name+'-'+hs(o.name+(o.rev||'')+lesson,9);
const revImage=rev=>'loja/api:'+rev.slice(1)+(rev.includes('.')?'':'.0');
/** Contagem que o Deployment mostra em status. Com revs, vem dos pods da cena. */
function depStatus(s,d){
 const [max,min]=[s.so.strategy?.unavailable??Math.floor(d.replicas/4),d.replicas];
 const done=x=>({...x,unavailable:x.total-x.ready,enough:x.ready>=min-max});
 if(!d.revs)return done({updated:d.replicas,total:d.replicas,ready:d.ready});
 const sets=setsOf(s,d);
 return done({updated:sets.at(-1).replicas,total:sets.reduce((n,x)=>n+x.replicas,0),ready:sets.reduce((n,x)=>n+x.ready,0)});
}
/** ReplicaSets do Deployment, do mais antigo ao atual. */
function setsOf(s,d){
 if(!d.revs)return[{...d,name:rsName(d,s.lesson),app:d.name}];
 return Object.entries(d.revs).map(([rev,[revision,age]])=>{
  const mine=s.pods.filter(p=>p.owner?.name===d.name&&p.owner.rev===rev&&!p.gone&&p.status!=='Terminating');
  return{name:rsName({name:d.name,rev},s.lesson),app:d.name,replicas:mine.length,ready:mine.filter(p=>p.ready).length,image:revImage(rev),labels:d.labels,age,revision};
 }).sort((a,b)=>a.revision-b.revision);
}
function ownerOf(lb,lesson){
 if(/^db-\d$/.test(lb))return{kind:'StatefulSet',name:'db',fixed:lb};
 if(/^job(-\d)?$/.test(lb))return{kind:'Job',name:'relatorio'};
 if(lb==='backup')return{kind:'Job',name:'backup-29387700',cron:'backup'};
 if(lb==='agent')return{kind:'DaemonSet',name:'node-agent'};
 if(lb==='java')return{kind:'Deployment',name:'relatorios'};
 if(/^v[\d.]+$/.test(lb)&&lesson==='rollout')return{kind:'Deployment',name:'api',rev:lb,labels:{app:'api'}};
 if(/^v[\d.]+$/.test(lb))return{kind:'Deployment',name:'loja-'+lb,labels:{app:'loja',version:lb}};
 // api:v2 é uma réplica do Deployment api com outra imagem; nome de objeto só aceita minúsculas, números, ponto e hífen.
 return{kind:'Deployment',name:lb.split(':')[0].toLowerCase().replace(/[^a-z0-9.-]+/g,'-')};
}
function podName(o,id,lesson){
 if(o.fixed)return o.fixed;
 const k=lesson+':'+id;
 if(o.kind==='Deployment')return`${rsName(o,lesson)}-${hs(k,5)}`;
 return`${o.name}-${hs(k,5)}`;
}

/* ---------- status from diagram state ---------- */
function statusOf(e,bad,nodeDown){
 const b=(e.b||[]).filter(x=>x!=='bad'&&x!=='ok').join(' · ');
 const r={status:'Running',ready:true,restarts:0,reason:'',badge:b};
 const t=b;
 if(/Ready: False|tolerationSeconds|^300 s/.test(t))return{...r,ready:false,reason:'nodeNR'};
 if(/RWO: busy/.test(t))return{...r,status:'ContainerCreating',ready:false,phase:'Pending',reason:'multiattach',age:'40s'};
 if(/^empty$|data lost/.test(t)&&e.st!=='dead')return{...r,reason:'emptydb',age:'20s'};
 if(/Multi-Attach/.test(t))return{...r,status:'ContainerCreating',ready:false,phase:'Pending',reason:'multiattach',age:'40s'};
 if(/Completed/.test(t))return{...r,status:'Completed',ready:false,phase:'Succeeded'};
 if(/OOMKilled|exit 137/.test(t))return{...r,status:/exit 137/.test(t)?'CrashLoopBackOff':'OOMKilled',ready:false,restarts:/exit 137/.test(t)?5:1,reason:'OOMKilled'};
 if(/CrashLoopBackOff|restarting/.test(t))return{...r,status:'CrashLoopBackOff',ready:false,restarts:6,reason:'crash'};
 if(/ImagePullBackOff/.test(t))return{...r,status:'ImagePullBackOff',ready:false,reason:'image',phase:'Pending'};
 if(/Insufficient|Pending/.test(t))return{...r,status:'Pending',ready:false,reason:/Insufficient/.test(t)?'cpu':'pending',phase:'Pending',unsched:true};
 if(/Failed|Error/.test(t))return{...r,status:'Error',ready:false,reason:'error',phase:'Failed'};
 if(/readiness: no|probe failed|off the list/.test(t))return{...r,ready:false,reason:'readiness'};
 if(/readiness: yes/.test(t))return r;
 if(/frozen/.test(t))return{...r,reason:'frozen'};
 if(/restarted/.test(t))return{...r,restarts:1,reason:'restarted'};
 if(/loading/.test(t))return{...r,reason:'loading'};
 if(/startup:/.test(t))return{...r,ready:false,reason:'startup'};
 if(/starting/.test(t))return{...r,status:'ContainerCreating',ready:false,phase:'Pending',age:'6s'};
 if(/waiting/.test(t))return{...r,status:'Pending',ready:false,phase:'Pending',unsched:true,reason:'order'};
 if(/Running/.test(t))return r;
 if(e.st==='dead')return nodeDown?{...r,status:'Terminating',ready:false,reason:'node'}:{...r,status:'Error',ready:false,reason:'error',phase:'Failed'};
 if(e.st==='pend')return{...r,status:'Pending',ready:false,phase:'Pending',unsched:true,reason:'pending'};
 if(e.c==='green')return{...r,age:'20s'};
 return r;
}

/* ---------- per-lesson / per-step overrides ----------
   names:{eid:name}  pods:{eid:{patch}}  set:[full pod list]  svc:{eid:{name,selector}}
   deploys:[{name,replicas}]  out:[[regex,text]]  watch:[lines]  apiDown  chips:[cmds] */
const API_LOGS=(t)=>[
 `${t(40)} INFO  starting loja-api v1.0 on :8080`,
 `${t(39)} INFO  connected to postgres db:5432 (pool=10)`,
 `${t(30)} INFO  GET /healthz 200 1ms`,
 `${t(22)} INFO  GET /api/produtos 200 18ms`,
 `${t(12)} INFO  POST /api/pedidos 201 42ms`,
 `${t(4)} INFO  GET /healthz 200 1ms`];
/* ---------- derive cluster state ---------- */
function terminal(read){
let ST=null,CTX=null,LANG='pt',HIST=[],HI=-1,REAL={};
let practice=null,readyTimer,sceneView,closeEditor,queryGuide;
function command(line,readFile){
 const args=tok(line);
 if(!practice){
  if(!read&&['k','kubectl'].includes(args[0])&&args.includes('edit')&&args.some(a=>/^deploy(?:ments?)?(?:\/|$)/.test(a)))
   return {err:1,txt:LANG==='pt'?'Edite api em Pods (passo 7) ou Escala.':'Edit api in Pods (step 7) or Scaling.'};
  return single(line,true);
 }
 const change=practice.execute(args,readFile);
 if(change)return change;
 const result=single(line,true);
 if(result)result.confirmation=practice.receipt(args,result);
 return result;
}
const workspace=window.K8SPracticeShell?.create({
 editable:!read,example:name=>read?null:fileOf(ST.lesson,name),names:()=>read?[]:LS[ST.lesson]||[],readonly:ro,
 command,
 filter:(rows,args)=>{
  let indices;
  const txt=rows.map(row=>typeof row==='string'?row:row.text).join('\n');
  const result=pipe({txt},['',args],kept=>{indices=kept});
  if(args[0]==='base64')return result.txt?result.txt.split('\n'):[];
  return indices.map(i=>rows[i]);
 }
});
function derive(c){
 if(workspace&&ST?.lesson!==c.lesson){workspace.reset();HIST=[];HI=0;}
 const E=c.sc.e,ov=OV[c.lesson]||{},so=Object.assign({},ov.all||{},ov[c.step+1]||{});
 const merge=(k)=>Object.assign({},(ov.all||{})[k]||{},(ov[c.step+1]||{})[k]||{});
 const names=merge('names'),pp=merge('pods'),svO=merge('svc'),imgs=merge('images');
 const slabs=E.filter(e=>e.t==='slab');
 const nodeSlab=n=>slabs.find(s=>String(s.lb||'').startsWith(n));
 const nodes=[{name:'controlplane',role:'control-plane',ip:'192.168.1.10',eid:slabs.find(s=>s.lb==='controlplane'||s.id==='cp')?.id,ready:true}];
 for(let k=1;k<=3;k++){const s=nodeSlab('node-'+k);nodes.push({name:'node-'+k,role:'<none>',ip:'192.168.1.1'+k,eid:s?.id,ready:!(s&&(s.st==='down'||/NotReady/.test(s.lb)))})}
 if(so.kubelet==='dead')nodes[3].ready=false;
 if(so.nodeReady)nodes.forEach(n=>{if(so.nodeReady[n.name]!=null)n.ready=so.nodeReady[n.name]});
 const nodeOfSlab=s=>{if(!s)return null;if(s.lb==='controlplane')return'controlplane';const m=/node-(\d)/.exec(s.lb||'');if(m)return'node-'+m[1];return null};
 let pods=[];
 if(so.set){pods=clone(so.set).map(p=>({ns:'default',restarts:0,ready:true,status:'Running',age:'2d',containers:[p.lb],owner:p.owner===undefined?ownerOf(p.lb):p.owner,ip:p.ip||ipFor(p.name,p.node),...p}))}
 else E.filter(e=>e.pod&&!NOTPOD.has(e.lb)&&!/^data-\d$/.test(e.lb||'')).forEach(e=>{
  const host=c.hostOf(e,slabs),nsm=host&&/^ns: (\S+)/.exec(host.lb||''),node=nodeOfSlab(host)||(nsm?'node-'+(slabs.indexOf(host)+1):'node-1'),nd=nodes.find(n=>n.name===node);
  const {st:over,...patch}=pp[e.id]||{},st={...statusOf(e,0,nd&&!nd.ready),...over};
  if(so.skipPend&&e.st==='pend'&&!st.badge)return;
  const o=ownerOf(e.lb,c.lesson),name=names[e.id]||podName(o,e.id,c.lesson);
  const ipm=/(\d+\.\d+\.\d+\.\d+)/.exec(st.badge||'');
  const p={name,eid:[e.id],lb:e.lb,ns:nsm?nsm[1]:'default',node:st.unsched?'<none>':node,ip:st.unsched?'<none>':(ipm?ipm[1]:ipFor(e.id+c.lesson,node)),owner:o,containers:[o.kind==='Deployment'?o.name.replace(/-v[\d.]+$/,''):o.name.replace(/-\d+$/,'')],age:st.age||'2d',...st};
  if(o.labels)p.labels=o.labels;
  if(c.lesson==='escala'&&Number.isFinite(e.m))p.cpuPercent=e.m;
  {const cm=/claimName: (\S+)/.exec(st.badge||'');if(cm)p.claim=cm[1]}
  if(/^[a-z]+:v\d/.test(e.lb))p.image='loja/'+e.lb;
  if(o.rev){p.image=revImage(o.rev);p.lb='api';}
  if(imgs[e.id])p.image=imgs[e.id];
  Object.assign(p,patch);
  pods.push(p)});
 pods.forEach(p=>{if(!p.labels)p.labels=p.owner&&p.owner.labels?p.owner.labels:{app:p.owner&&p.owner.kind!=='Deployment'?p.owner.name:(p.owner?p.owner.name:p.lb)};
  if(!p.image)p.image=IMG[p.owner?.cron||p.owner?.name]||IMG[p.lb]||'loja/'+(p.owner?.name||p.lb)+':1.0';
  if(p.owner&&p.owner.kind==='Deployment'&&!p.labels['pod-template-hash'])p.labels['pod-template-hash']=rsName(p.owner,c.lesson).slice(p.owner.name.length+1)});
 // deployments
 const deps={};pods.forEach(p=>{if(p.owner&&p.owner.kind==='Deployment'&&!p.gone){const d=deps[p.owner.name]||(deps[p.owner.name]={name:p.owner.name,replicas:0,ready:0,labels:p.labels,image:p.image});d.replicas++;if(p.ready&&p.status==='Running')d.ready++}});
 (so.deploys||[]).forEach(d=>{deps[d.name]=Object.assign({ready:0,labels:{app:d.name},image:IMG[d.name]||'loja/'+d.name+':1.0'},deps[d.name]||{},d)});
 if(so.revs){const image=revImage(Object.entries(so.revs).sort((a,b)=>b[1][0]-a[1][0])[0][0]);deps.api={name:'api',replicas:3,ready:pods.filter(p=>p.owner?.rev&&p.ready).length,labels:{app:'api'},image,revs:so.revs,age:so.revs.v1[1]};}
 // services
 const svcs=[{name:'kubernetes',ip:'10.96.0.1',port:'443/TCP',selector:null,type:'ClusterIP',age:'30d'}];
 E.filter(e=>e.lb==='Service').forEach(e=>{const b=(e.b||[]).filter(x=>x!=='bad'&&x!=='ok').join(' ');const o=svO[e.id]||{};
  const name=o.name||(e.id==='ws'?'web':/^[a-z][a-z-]*$/.test(b)?b:'api');
  let sel=o.selector;if(!sel){const m=/(?:selector:\s*)?(app|version)=(\S+)/.exec(b);sel=m?(m[1]==='version'?{app:'loja',version:m[2]}:{app:m[2]}):{app:name}}
  const ipb=/(10\.96\.\d+\.\d+)/.exec(b);const headless=/clusterIP: None/.test(b);
  if(!svcs.some(s=>s.name===name))svcs.push({name,eid:e.id,ns:o.ns||'default',ip:headless?'None':ipb?ipb[1]:'10.96.'+hn(name,200)+'.'+(10+hn(name+'x',200)),port:o.port||'80/TCP',target:o.target||(name==='web'?80:name==='db'?5432:8080),selector:sel,type:'ClusterIP',age:'5d'})});
 if(slabs.some(x=>/:30080/.test(x.lb||''))){const a=svcs.find(x=>x.name==='api');if(a){a.type='NodePort';a.port='80:30080/TCP'}else svcs.push({name:'api',ns:'default',ip:'10.96.44.120',port:'80:30080/TCP',target:8080,selector:{app:'api'},type:'NodePort',age:'1m'})}
 E.filter(e=>e.lb==='LoadBalancer').forEach(e=>{const a=svcs.find(x=>x.name==='api');const o={type:'LoadBalancer',port:'80:31480/TCP',ext:'203.0.113.10',eid:e.id};if(a)Object.assign(a,o);else svcs.push({name:'api',ns:'default',ip:'10.96.44.120',target:8080,selector:{app:'api'},age:'1m',...o})});
(so.svcAdd||[]).forEach(x=>{if(!svcs.some(v=>v.name===x.name))svcs.push({ns:'default',ip:'10.96.'+hn(x.name,200)+'.'+(10+hn(x.name+'x',200)),port:'80/TCP',target:8080,type:'ClusterIP',age:'5d',...x})});
 // ingress
 const ings=E.filter(e=>e.lb==='Ingress').map(e=>({name:'loja',eid:e.id,host:'loja.com',tls:/https/.test((e.b||[]).join()),rules:svcs.filter(s=>s.selector).map(s=>({path:s.name==='web'?'/':'/'+s.name,svc:s.name}))}));
 // pvcs
 const pvcs=E.filter(e=>/^data-\d$/.test(e.lb||'')).map(e=>({name:'data-db-'+e.lb.slice(-1),eid:e.id,vol:'pvc-'+hs(e.id+c.lesson,8)+'-'+hs(e.id,4)+'-'+hs(e.id+'a',4)}));
 const lbE=l=>E.filter(e=>e.lb===l),bd=e=>(e.b||[]).filter(x=>x!=='bad'&&x!=='ok').join(' ');
 pvcs.forEach(x=>Object.assign(x,{status:'Bound',cap:'1Gi',mode:'RWO',sc:'standard'}));
 const pvE=lbE('PV')[0],pvcE=lbE('PVC')[0],scE=lbE('StorageClass')[0],all=E.map(bd).join(' ');
 const size=/20Gi/.test(all)?'20Gi':'10Gi';let pvs=null;
 const pvcSt=pvcE&&pvcE.st!=='dead'?(/Pending/.test(bd(pvcE))?'Pending':'Bound'):null;
 const pvName=so.pvName||'pv-dados';
 if(pvE&&pvcSt!=='Pending'){const t=bd(pvE);const stt=/Released/.test(t)?'Released':(/Bound/.test(t)||pvcSt==='Bound')?'Bound':'Available';pvs=[{name:pvName,eid:pvE.id,cap:size,mode:/RWX/.test(t)?'RWX':'RWO',reclaim:so.reclaim||(scE?'Delete':'Retain'),status:stt,claim:stt==='Available'?'':'default/dados',sc:scE?'standard':'manual',zone:/zona-b/.test(t)?'zona-b':null}]}
 if(pvcSt)pvcs.push({name:'dados',eid:pvcE.id,status:pvcSt,vol:pvcSt==='Bound'?pvName:'',cap:pvcSt==='Bound'?size:'',mode:pvcSt==='Bound'?'RWO':'',sc:scE?'standard':'manual',wffc:scE&&/WaitForFirstConsumer/.test(bd(scE))});
 const scs=scE?[{name:'standard',eid:scE.id,prov:'ebs.csi.aws.com',reclaim:'Delete',bind:/WaitForFirstConsumer/.test(all)?'WaitForFirstConsumer':'Immediate',exp:/allowVolumeExpansion/.test(all)||c.step>=10}]:[];
 const cms=lbE('ConfigMap').map(e=>({name:'loja-config',eid:e.id,data:so.cmData||{DB_HOST:'db',LOG_LEVEL:'info'}}));
 const secrets=lbE('Secret').map(e=>/docker-registry/.test(bd(e))?{name:'regcred',eid:e.id,type:'kubernetes.io/dockerconfigjson',data:{'.dockerconfigjson':'eyJhdXRocyI6eyJyZWdpc3RyeS5sb2phLmNvbSI6eyJ1c2VybmFtZSI6ImxvamEifX19'}}:{name:'db-cred',eid:e.id,type:'Opaque',data:{password:'czNuaDQ=',username:'bG9qYQ=='}});
 const gw={gc:lbE('GatewayClass')[0],gw:lbE('Gateway')[0],hr:lbE('HTTPRoute')[0]};
 // control plane extras
 const has=l=>E.some(e=>e.lb===l);
 return{lesson:c.lesson,step:c.step,nodes,pods,deps,svcs,ings,pvcs,pvs,scs,cms,secrets,gw,netpols:so.netpols||[],so,
  ds:has('DaemonSet')||pods.some(p=>p.owner?.kind==='DaemonSet'),sts:has('StatefulSet')||pods.some(p=>p.owner?.kind==='StatefulSet'),
  job:E.find(e=>e.lb==='Job'),cron:has('CronJob')};
}
function ipFor(seed,node){const n=+((/node-(\d)/.exec(node||'')||[0,1])[1]);return`10.244.${Math.max(0,n-1)}.${10+hn(seed,230)}`}

/* ---------- selectors / flags ---------- */
function parseArgs(argv){const f={ns:null,all:false,o:null,l:null,w:false,prev:false,c:null,labels:false,dry:false,rest:[],kv:{}};
 for(let i=0;i<argv.length;i++){const a=argv[i];
  if(a==='-n'||a==='--namespace')f.ns=argv[++i];else if(/^--namespace=/.test(a))f.ns=a.split('=')[1];
  else if(a==='-A'||a==='--all-namespaces')f.all=true;
  else if(a==='-o'||a==='--output')f.o=argv[++i];else if(/^-o(.+)/.test(a)&&!/^-o=/.test(a))f.o=a.slice(2);else if(/^(-o|--output)=/.test(a))f.o=a.slice(a.indexOf('=')+1);
  else if(a==='-l'||a==='--selector')f.l=argv[++i];else if(/^(-l|--selector)=/.test(a))f.l=a.slice(a.indexOf('=')+1);
  else if(a==='-w'||a==='--watch')f.w=true;else if(a==='-p'||a==='--previous')f.prev=true;
  else if(a==='-c'||a==='--container')f.c=argv[++i];else if(/^(-c|--container)=/.test(a))f.c=a.split('=')[1];
  else if(a==='--no-headers')f.kv['no-headers']=true;else if(a==='--sort-by')f.kv['sort-by']=argv[++i];else if(a==='--as')f.kv.as=argv[++i];else if(a==='--show-labels')f.labels=true;else if(/^--dry-run/.test(a))f.dry=true;
  else if(/^--[a-z-]+=/.test(a)){const[k,v]=a.slice(2).split(/=(.*)/);f.kv[k]=v}
  else if(/^--[a-z-]+$/.test(a)&&argv[i+1]&&!/^-/.test(argv[i+1])&&['image','replicas','port','schedule','target-port','type','name','restart','from'].includes(a.slice(2)))f.kv[a.slice(2)]=argv[++i];
  else if(a==='-f'||a==='--filename')f.kv.f=argv[++i];
  else if(a==='--')break;
  else if(/^-/.test(a)){f.unknown=true}
  else f.rest.push(a)}
 return f}
function matchSel(labels,sel){if(!sel)return true;return sel.split(',').every(t=>{const[k,v]=t.split('=');return labels&&labels[k]===v})}
const RT={role:'roles',roles:'roles',rolebinding:'rolebindings',rolebindings:'rolebindings',clusterrole:'clusterroles',clusterroles:'clusterroles',clusterrolebinding:'clusterrolebindings',clusterrolebindings:'clusterrolebindings',hpa:'hpa',horizontalpodautoscaler:'hpa',horizontalpodautoscalers:'hpa',po:'pods',pod:'pods',pods:'pods',deploy:'deployments',deployment:'deployments',deployments:'deployments',rs:'replicasets',replicaset:'replicasets',replicasets:'replicasets',svc:'services',service:'services',services:'services',ep:'endpoints',endpoints:'endpoints',endpointslice:'endpointslices',endpointslices:'endpointslices',no:'nodes',node:'nodes',nodes:'nodes',ing:'ingress',ingress:'ingress',ingresses:'ingress',ds:'daemonsets',daemonset:'daemonsets',daemonsets:'daemonsets',sts:'statefulsets',statefulset:'statefulsets',statefulsets:'statefulsets',job:'jobs',jobs:'jobs',cj:'cronjobs',cronjob:'cronjobs',cronjobs:'cronjobs',pvc:'pvc',persistentvolumeclaim:'pvc',persistentvolumeclaims:'pvc',ev:'events',event:'events',events:'events',ns:'namespaces',namespace:'namespaces',namespaces:'namespaces',lease:'leases',leases:'leases',all:'all',pv:'pv',persistentvolume:'pv',persistentvolumes:'pv',sc:'storageclasses',storageclass:'storageclasses',storageclasses:'storageclasses',cm:'configmaps',configmap:'configmaps',configmaps:'configmaps',secret:'secrets',secrets:'secrets',netpol:'networkpolicies',networkpolicy:'networkpolicies',networkpolicies:'networkpolicies',gateway:'gateways',gateways:'gateways',gtw:'gateways',gatewayclass:'gatewayclasses',gatewayclasses:'gatewayclasses',gc:'gatewayclasses',httproute:'httproutes',httproutes:'httproutes'};

/* ---------- system pods ---------- */
function sysPods(s){const so=s.so;const L=[
 ['coredns-76f75df574-8xk2p',so.dnsDown?'0/1':'1/1',so.dnsDown?'CrashLoopBackOff':'Running',so.dnsDown?6:0,'30d','10.1.0.2','controlplane'],
 ['coredns-76f75df574-tq9vz',so.dnsDown?'0/1':'1/1',so.dnsDown?'CrashLoopBackOff':'Running',so.dnsDown?6:0,'30d','10.1.0.3','controlplane'],
 ['etcd-controlplane','1/1','Running',0,'30d','192.168.1.10','controlplane'],
 ['kube-apiserver-controlplane',so.apiExited?'0/1':'1/1',so.apiExited?'CrashLoopBackOff':'Running',so.apiExited?7:0,'30d','192.168.1.10','controlplane'],
 ['kube-controller-manager-controlplane','1/1','Running',0,'30d','192.168.1.10','controlplane'],
 ['kube-scheduler-controlplane',so.schedDown?'0/1':'1/1',so.schedDown?'CrashLoopBackOff':'Running',so.schedDown?9:0,'30d','192.168.1.10','controlplane']];
 s.nodes.forEach(n=>L.push(['kube-proxy-'+hs(n.name,5),n.ready?'1/1':'1/1','Running',0,'30d',n.ip,n.name]));
 s.nodes.forEach(n=>L.push(['calico-node-'+hs(n.name+'c',5),n.ready?'1/1':'0/1','Running',0,'30d',n.ip,n.name]));
 return L.map(r=>({ns:'kube-system',name:r[0],readyS:r[1],status:r[2],restarts:r[3],age:r[4],ip:r[5],node:r[6],sys:1,labels:/-controlplane$/.test(r[0])?{component:r[0].replace('-controlplane',''),tier:'control-plane'}:{'k8s-app':/^coredns/.test(r[0])?'kube-dns':r[0].split('-').slice(0,2).join('-')},containers:[/^coredns/.test(r[0])?'coredns':r[0].replace(/-(controlplane|[^-]+)$/,'')]}))}

/* ---------- get ---------- */
function readyS(p){if(p.readyS)return p.readyS;const n=p.containers.length;const r=p.ready?n:(p.status==='Running'&&p.reason==='readiness'||p.reason==='startup'||p.reason==='loading')?Math.max(0,n-1):0;return`${p.status==='Completed'?0:r}/${n}`}
function restartsS(p){return p.restarts?`${p.restarts} (${p.restarts>3?'2m':'45s'} ago)`:'0'}
// Zero-based output rows allow pipes to discard hidden observations.
function fact(resource,obj,field,value,row){
 return {resource,namespace:obj.ns||'default',name:obj.name,field,value,revision:ST.revision,row}
}
// Saídas para programas (ADR-042): os objetos vêm de objects.js, a formatação de query.js e jsonpath.js.
const structured=f=>!read&&(f.o==='json'||/^(?:jsonpath|custom-columns)(?:=|$)/.test(f.o||''));
const SYSIMG={etcd:'registry.k8s.io/etcd:3.7.0-0',coredns:'registry.k8s.io/coredns/coredns:v1.14.6','calico-node':'calico/node:v3.28.0'};
const sysImage=name=>SYSIMG[name]||(/^kube-/.test(name||'')?'registry.k8s.io/'+name+':'+REFV:undefined);
const O=window.K8SObjects?.({hs,rsName,depStatus,ageS,epsOf,readyS,IMG,REFV,sysImage});
/** --sort-by vale para tabela, nome e saídas estruturadas: ordena as linhas do estado pelo campo do objeto. */
function sortRows(R,f,rows){
 const path=f.kv['sort-by'];
 if(read||!O||path==null||rows.length<2&&!rows.length)return rows;
 return window.K8SJsonPath.order(path,O.build(R,rows,ST).map(x=>x.value)).map(i=>rows[i]);
}
function structuredResult(R,f,rows){
 const items=O.build(R,rows,ST).map(x=>x.value);
 const r=window.K8SQuery.project(f.rest[2]?items[0]:{apiVersion:'v1',kind:'List',metadata:{resourceVersion:''},items},f.o,LANG,{items,noHeaders:f.kv['no-headers']});
 // Destaca no diagrama só o que apareceu na resposta (os nomes); sem nomes na saída, destaca tudo o que foi lido.
 const seen=rows.filter((x,i)=>items[i].metadata.name&&r.txt.includes(items[i].metadata.name)),on=seen.length?seen:rows;
 return R==='pods'?{...r,hi:on}:{...r,hiE:on.map(x=>x.eid).filter(Boolean)};
}
function getPods(s,f){
 let list=s.pods.filter(p=>!p.gone);
 const ns=f.ns||'default';const others=[...new Set(list.filter(p=>p.ns!=='default').map(p=>p.ns))];
 if(f.all&&!read)list=[...sysPods(s),...list];else if(ns==='kube-system')list=sysPods(s);else list=list.filter(p=>p.ns===ns);
 if(f.l)list=list.filter(p=>matchSel(p.labels,f.l));
 if(f.rest[2]){const n=f.rest[2];const p=list.find(x=>x.name===n);if(!p)return err404('pods',n);list=[p]}
 if(structured(f))return structuredResult('pods',f,sortRows('pods',f,list));
 list=sortRows('pods',f,list);
 if(!list.length)return{txt:`No resources found in ${f.all?'any':ns} namespace.`+(!f.ns&&!f.all&&others.length?`\n# ${LANG==='pt'?'Dica: os pods desta lição estão nos namespaces '+others.join(', ')+'. Use -A ou -n '+others[0]+'.':'Tip: this lesson’s pods are in the '+others.join(', ')+' namespaces. Use -A or -n '+others[0]+'.'}`:'')};
 if(f.o==='name')return{txt:list.map(p=>'pod/'+p.name).join('\n'),hi:list};
 if(f.o==='yaml')return{txt:list.map(p=>podYaml(s,p)).join('\n---\n'),hi:list};
 const wide=f.o==='wide';
 const head=[...(f.all?['NAMESPACE']:[]),'NAME','READY','STATUS','RESTARTS','AGE',...(wide?['IP','NODE','NOMINATED NODE','READINESS GATES']:[]),...(f.labels?['LABELS']:[])];
 const rows=list.map(p=>[...(f.all?[p.ns]:[]),p.name,readyS(p),p.status,restartsS(p),p.age,...(wide?[p.ip,p.node,'<none>','<none>']:[]),...(f.labels?[Object.entries(p.labels||{}).map(([k,v])=>k+'='+v).join(',')]:[])]);
 const text=table(rows,head);
 return{txt:!read&&f.kv['no-headers']?text.slice(text.indexOf('\n')+1):text,hi:list,observations:read?list.flatMap((p,i)=>[
  fact('pods',p,'ready',p.ready,i+1),
  ...(f.labels?[fact('pods',p,'labels',p.labels,i+1)]:[])
 ]):[]}}
function err404(kind,n){return{txt:`Error from server (NotFound): ${kind} "${n}" not found`,err:1}}
function getDeps(s,f,one){let d=Object.values(s.deps);if((f.ns||'default')!=='default'&&!f.all)d=[];
 if(f.all)d=[{name:'coredns',ns:'kube-system',replicas:2,ready:2,image:'registry.k8s.io/coredns/coredns:v1.14.6',labels:{'k8s-app':'kube-dns'}},{name:'calico-kube-controllers',ns:'kube-system',replicas:1,ready:1,image:'calico/kube-controllers:v3.28.0',labels:{}},...d];
 if(f.l)d=d.filter(x=>matchSel(x.labels,f.l));
 if(one){d=d.filter(x=>x.name===one);if(!d.length)return err404('deployments.apps',one)}
 d=sortRows('deployments',f,d);if(structured(f))return structuredResult('deployments',f,d);
 if(!d.length)return{txt:`No resources found in ${f.ns||'default'} namespace.`};
 if(f.o==='name')return{txt:d.map(x=>'deployment.apps/'+x.name).join('\n')};
 const wide=f.o==='wide';
 return{txt:table(d.map(x=>[...(f.all?[x.ns||'default']:[]),x.name,...(({ready,updated})=>[`${ready}/${x.replicas}`,updated,ready])(depStatus(s,x)),x.age||'2d',...(wide?[x.name.replace(/-v[\d.]+$/,''),x.image,Object.entries(x.labels||{}).filter(([k])=>k!=='pod-template-hash').map(([k,v])=>k+'='+v).join(',')]:[])]),[...(f.all?['NAMESPACE']:[]),'NAME','READY','UP-TO-DATE','AVAILABLE','AGE',...(wide?['CONTAINERS','IMAGES','SELECTOR']:[])]),hi:s.pods.filter(p=>d.some(x=>p.owner?.name===x.name))}}
function getRS(s,f,one){let d=Object.values(s.deps).flatMap(x=>setsOf(s,x));if(f.l)d=d.filter(x=>matchSel(x.labels,f.l));if(one){d=d.filter(x=>x.name===one);if(!d.length)return err404('replicasets.apps',one)}d=sortRows('replicasets',f,d);if(structured(f))return structuredResult('replicasets',f,d);if(!d.length)return{txt:'No resources found in default namespace.'};
 return{txt:table(d.map(x=>[x.name,x.replicas,x.replicas,x.ready,x.age||'2d']),['NAME','DESIRED','CURRENT','READY','AGE'])}}
function epsOf(s,sv){
 if(s.targets && sv.name==='web')return s.targets;
 return s.pods.filter(p=>(p.ns||'default')===(sv.ns||'default')&&!p.gone&&p.status==='Running'&&p.ready&&matchSel(p.labels,Object.entries(sv.selector||{}).map(([k,v])=>k+'='+v).join(',')))}
function getSvc(s,f,one){let L=f.all?s.svcs:s.svcs.filter(x=>(x.ns||'default')===(f.ns||'default'));if((f.ns||'default')!=='default'&&!f.all&&f.ns==='kube-system')L=f.ns==='kube-system'?[{name:'kube-dns',ip:'10.96.0.10',port:'53/UDP,53/TCP,9153/TCP',type:'ClusterIP',age:'30d',selector:{'k8s-app':'kube-dns'}}]:[];
 if(one){L=L.filter(x=>x.name===one);if(!L.length)return err404('services',one)}
 L=sortRows('services',f,L);if(structured(f))return structuredResult('services',f,L);
 if(!L.length)return{txt:`No resources found in ${f.ns} namespace.`};
 const wide=f.o==='wide';
 return{txt:table(L.map(x=>[x.name,x.type,x.ip,x.ext||'<none>',x.port,x.age,...(wide?[x.selector?Object.entries(x.selector).map(([k,v])=>k+'='+v).join(','):'<none>']:[])]),['NAME','TYPE','CLUSTER-IP','EXTERNAL-IP','PORT(S)','AGE',...(wide?['SELECTOR']:[])]),hiE:L.map(x=>x.eid).filter(Boolean),
 observations:read&&wide?L.map((x,i)=>fact('services',x,'selector',x.selector,i+1)):[]}}
function getEps(s,f,one){let L=s.svcs.filter(x=>f.all||(x.ns||'default')===(f.ns||'default'));
 const m=/^kubernetes\.io\/service-name=(.+)$/.exec(f.l||'');if(m)L=L.filter(x=>x.name===m[1]);
 if(structured(f)){if(one)L=L.filter(x=>x.name+'-'+hs(x.name+s.lesson,5)===one||x.name===one);if(one&&!L.length)return err404('endpointslices.discovery.k8s.io',one);return structuredResult('endpointslices',f,sortRows('endpointslices',f,L))}
 const rows=L.map(x=>{const nm=x.name+'-'+hs(x.name+s.lesson,5);if(!x.selector)return{nm,x,row:[nm,'IPv4','6443','192.168.1.10','30d'],eps:[]};const e=epsOf(s,x);const ips=e.map(p=>p.ip);return{nm,x,eps:e,row:[nm,'IPv4',String(x.target),ips.length?(ips.length>3?ips.slice(0,3).join(',')+` + ${ips.length-3} more...`:ips.join(',')):'<unset>',x.age]}});
 const R=one?rows.filter(r=>r.nm===one):rows;if(one&&!R.length)return err404('endpointslices.discovery.k8s.io',one);
 if(!R.length)return{txt:`No resources found in ${f.ns||'default'} namespace.`};
 return{txt:table(R.map(r=>f.all?[r.x.ns||'default',...r.row]:r.row),[...(f.all?['NAMESPACE']:[]),'NAME','ADDRESSTYPE','PORTS','ENDPOINTS','AGE']),observations:read?R.map((r,i)=>fact('services',r.x,'readyTargets',r.eps.map(p=>p.ip),i+1)):[],hi:R.flatMap(r=>r.eps),hiE:R.map(r=>r.x.eid).filter(Boolean)}}
function getEp(s,f,one){const r=getEp0(s,f,one);return r.err?r:{...r,txt:'Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice\n'+r.txt}}
function getEp0(s,f,one){let L=s.svcs;if(one){L=L.filter(x=>x.name===one);if(!L.length)return err404('endpoints',one)}
 const hi=[];const rows=L.map(x=>{if(!x.selector)return[x.name,'192.168.1.10:6443','30d'];const e=epsOf(s,x);hi.push(...e);const t=e.map(p=>p.ip+':'+x.target);return[x.name,t.length?(t.length>3?t.slice(0,3).join(',')+` + ${t.length-3} more...`:t.join(',')):'<none>',x.age]});
 return{txt:table(rows,['NAME','ENDPOINTS','AGE']),hi,hiE:L.map(x=>x.eid).filter(Boolean)}}
// Rótulos, taints e cordon que o passo mostra no diagrama (nodeX em lessons.js).
const nodeX=(s,n)=>s.so.nodeX?.[n.name]||{};
function getNodes(s,f,one){let L=s.nodes;if(one){L=L.filter(n=>n.name===one);if(!L.length)return err404('nodes',one)}
 L=sortRows('nodes',f,L);if(structured(f))return structuredResult('nodes',f,L);
 const wide=f.o==='wide';
 return{txt:table(L.map(n=>[n.name,(n.ready?'Ready':'NotReady')+(nodeX(s,n).cordoned?',SchedulingDisabled':''),n.role,n.name==='controlplane'?'30d':'29d',REFV,...(wide?[n.ip,'<none>','Ubuntu 24.04.1 LTS','6.8.0-48-generic','containerd://1.7.22']:[])]),['NAME','STATUS','ROLES','AGE','VERSION',...(wide?['INTERNAL-IP','EXTERNAL-IP','OS-IMAGE','KERNEL-VERSION','CONTAINER-RUNTIME']:[])]),hiE:L.map(n=>n.eid).filter(Boolean)}}
function getIng(s,f){if(structured(f))return structuredResult('ingress',f,sortRows('ingress',f,s.ings));if(!s.ings.length)return{txt:'No resources found in default namespace.'};
 return{txt:table(s.ings.map(i=>[i.name,'nginx',i.host,'203.0.113.10',i.tls?'80, 443':'80','3d']),['NAME','CLASS','HOSTS','ADDRESS','PORTS','AGE']),hiE:s.ings.map(i=>i.eid)}}
function getDS(s,f){const rows=[];const n=s.nodes.filter(x=>x.name!=='controlplane').length;
 if(f.all||f.ns==='kube-system'){rows.push(['kube-system','calico-node',4,4,s.nodes.filter(x=>x.ready).length,4,s.nodes.filter(x=>x.ready).length,'kubernetes.io/os=linux','30d']);rows.push(['kube-system','kube-proxy',4,4,4,4,4,'kubernetes.io/os=linux','30d'])}
 const ag=s.pods.filter(p=>p.owner?.kind==='DaemonSet');
 if(ag.length&&(f.all||!f.ns||f.ns==='default')){const r=ag.filter(p=>p.status==='Running').length;rows.push(['default','node-agent',ag.length,ag.length,r,ag.length,r,'<none>','12d'])}
 if(!rows.length)return{txt:`No resources found in ${f.ns||'default'} namespace.`};
 const head=['NAMESPACE','NAME','DESIRED','CURRENT','READY','UP-TO-DATE','AVAILABLE','NODE SELECTOR','AGE'];
 return{txt:f.all?table(rows,head):table(rows.map(r=>r.slice(1)),head.slice(1)),hi:ag}}
function getSTS(s){const p=s.pods.filter(x=>x.owner?.kind==='StatefulSet');if(!p.length)return{txt:'No resources found in default namespace.'};
 const r=p.filter(x=>x.ready&&x.status==='Running').length;return{txt:table([['db',`${r}/${s.so.stsReplicas||3}`,'8d']],['NAME','READY','AGE']),hi:p}}
function getJobs(s){const p=s.pods.filter(x=>x.owner?.kind==='Job');if(!p.length)return{txt:'No resources found in default namespace.'};
 const by={};p.forEach(x=>{(by[x.owner.name]=by[x.owner.name]||[]).push(x)});
 const st=s.so;return{txt:table(Object.entries(by).map(([n,L])=>{const done=L.filter(x=>x.status==='Completed').length,failed=L.filter(x=>x.status==='Error').length;const tot=n==='relatorio'?3:1;return[n,failed>=3?'Failed':done>=tot?'Complete':'Running',`${done}/${tot}`,done>=tot?'21s':failed>=3?'2m':'34s','2m']}),['NAME','STATUS','COMPLETIONS','DURATION','AGE']),hi:p}}
function getCJ(s){if(!s.cron)return{txt:'No resources found in default namespace.'};return{txt:table([['backup','0 3 * * *','<none>','False',0,'6h','9d']],['NAME','SCHEDULE','TIMEZONE','SUSPEND','ACTIVE','LAST SCHEDULE','AGE'])}}
function getPVC(s,f,one){let L=s.pvcs;if(one){L=L.filter(x=>x.name===one);if(!L.length)return err404('persistentvolumeclaims',one)}L=sortRows('pvc',f,L);if(structured(f))return structuredResult('pvc',f,L);if(!L.length)return{txt:'No resources found in default namespace.'};return{txt:table(L.map(p=>[p.name,p.status,p.vol,p.cap,p.mode,p.sc,'<unset>',p.status==='Pending'?'5s':'8d']),['NAME','STATUS','VOLUME','CAPACITY','ACCESS MODES','STORAGECLASS','VOLUMEATTRIBUTESCLASS','AGE']),hiE:L.map(p=>p.eid)}}
function pvList(s){return s.pvs||s.pvcs.filter(p=>p.vol).map(p=>({name:p.vol,cap:p.cap,mode:p.mode,reclaim:'Delete',status:'Bound',claim:'default/'+p.name,sc:p.sc,eid:p.eid}))}
function getPV(s,f,one){let L=pvList(s);if(one){L=L.filter(x=>x.name===one);if(!L.length)return err404('persistentvolumes',one)}L=sortRows('pv',f,L);if(structured(f))return structuredResult('pv',f,L);if(!L.length)return{txt:'No resources found'};return{txt:table(L.map(p=>[p.name,p.cap,p.mode,p.reclaim,p.status,p.claim,p.sc,'<unset>','',p.status==='Available'?'40s':'8d']),['NAME','CAPACITY','ACCESS MODES','RECLAIM POLICY','STATUS','CLAIM','STORAGECLASS','VOLUMEATTRIBUTESCLASS','REASON','AGE']),hiE:L.map(p=>p.eid).filter(Boolean)}}
function getSC(s,f){if(structured(f))return structuredResult('storageclasses',f,s.scs);if(!s.scs.length)return{txt:'No resources found'};return{txt:table(s.scs.map(c=>[c.name+' (default)',c.prov,c.reclaim,c.bind,String(c.exp),'30d']),['NAME','PROVISIONER','RECLAIMPOLICY','VOLUMEBINDINGMODE','ALLOWVOLUMEEXPANSION','AGE']),hiE:s.scs.map(c=>c.eid)}}
function getCM(s,f,one){let L=[...s.cms];if(f.ns==='kube-system')L=[{name:'coredns',data:{Corefile:'.:53 {...}'}},{name:'kube-proxy',data:{'config.conf':'','kubeconfig.conf':''}}];L.push({name:'kube-root-ca.crt',data:{'ca.crt':''}});if(one){L=L.filter(x=>x.name===one);if(!L.length)return err404('configmaps',one)}
 L=sortRows('configmaps',f,L);if(structured(f))return structuredResult('configmaps',f,L);
 if(one&&f.o==='yaml'){const c=L[0];return{txt:`apiVersion: v1\ndata:\n${Object.entries(c.data).map(([k,v])=>`  ${k}: ${v}`).join('\n')}\nkind: ConfigMap\nmetadata:\n  name: ${c.name}\n  namespace: default`,hiE:[c.eid].filter(Boolean)}}
 return{txt:table(L.map(c=>[c.name,Object.keys(c.data).length,c.name==='kube-root-ca.crt'?'30d':c.age||'3m']),['NAME','DATA','AGE']),hiE:L.map(c=>c.eid).filter(Boolean)}}
function getSecret(s,f,one){let L=s.secrets;if(one){L=L.filter(x=>x.name===one);if(!L.length)return err404('secrets',one)}L=sortRows('secrets',f,L);if(structured(f))return structuredResult('secrets',f,L);
 if(!L.length)return{txt:'No resources found in default namespace.'};
 if(one&&f.o==='yaml'){const c=L[0];return{txt:`apiVersion: v1\ndata:\n${Object.entries(c.data).map(([k,v])=>`  ${k}: ${v}`).join('\n')}\nkind: Secret\nmetadata:\n  name: ${c.name}\n  namespace: default\ntype: ${c.type}\n# ${LANG==='pt'?'base64 não é criptografia: echo czNuaDQ= | base64 -d':'base64 is not encryption: echo czNuaDQ= | base64 -d'}`,hiE:[c.eid]}}
 return{txt:table(L.map(c=>[c.name,c.type,Object.keys(c.data).length,c.age||'2m']),['NAME','TYPE','DATA','AGE']),hiE:L.map(c=>c.eid)}}
function describeCM(s,c){return`Name:         ${c.name}\nNamespace:    default\nLabels:       <none>\nAnnotations:  <none>\n\nData\n====\n${Object.entries(c.data).map(([k,v])=>`${k}:\n----\n${v}\n`).join('\n')}\nBinaryData\n====\n\nEvents:  <none>`}
function describeSecret(s,c){return`Name:         ${c.name}\nNamespace:    default\nLabels:       <none>\nAnnotations:  <none>\n\nType:  ${c.type}\n\nData\n====\n${Object.entries(c.data).map(([k,v])=>`${k}:  ${atob(v).length} bytes`).join('\n')}`}
function describePVC(s,p){const ev=p.status==='Pending'?(p.wffc?[['Normal','WaitForFirstConsumer','4s','persistentvolume-controller','waiting for first consumer to be created before binding']]:[['Normal','ExternalProvisioning','3s','persistentvolume-controller','Waiting for a volume to be created either by the external provisioner "ebs.csi.aws.com" or manually by the system administrator. If volume creation is delayed, please verify that the provisioner is running and correctly registered.'],['Normal','Provisioning','3s','ebs.csi.aws.com','External provisioner is provisioning volume for claim "default/dados"']]):[['Normal','ProvisioningSucceeded','8d','ebs.csi.aws.com',`Successfully provisioned volume ${p.vol}`]];
 const used=s.pods.filter(x=>x.claim===p.name).map(x=>x.name);
 return[`Name:          ${p.name}`,`Namespace:     default`,`StorageClass:  ${p.sc}`,`Status:        ${p.status}`,`Volume:        ${p.vol}`,`Labels:        <none>`,`Capacity:      ${p.cap}`,`Access Modes:  ${p.mode}`,`VolumeMode:    Filesystem`,`Used By:       ${used.join(', ')||'<none>'}`,evT(ev)].join('\n')}
function describePV(s,p){return[`Name:            ${p.name}`,`Labels:          <none>`,`StorageClass:    ${p.sc}`,`Status:          ${p.status}`,`Claim:           ${p.claim}`,`Reclaim Policy:  ${p.reclaim}`,`Access Modes:    ${p.mode}`,`VolumeMode:      Filesystem`,`Capacity:        ${p.cap}`,`Node Affinity:   ${p.zone?`\n  Required Terms:\n    Term 0:        topology.kubernetes.io/zone in [${p.zone}]`:'<none>'}`,`Source:\n    Type:              CSI (a Container Storage Interface (CSI) volume source)\n    Driver:            ebs.csi.aws.com\n    VolumeHandle:      vol-0${hs(p.name,15)}`,'Events:            <none>'].join('\n')}
function getNetpol(s,f,one){let L=s.netpols;if(!f.all)L=L.filter(n=>n.ns===(f.ns||'default'));if(one){L=L.filter(n=>n.name===one);if(!L.length)return err404('networkpolicies.networking.k8s.io',one)}
 L=sortRows('networkpolicies',f,L);if(structured(f))return structuredResult('networkpolicies',f,L);
 if(!L.length)return{txt:f.all?'No resources found':`No resources found in ${f.ns||'default'} namespace.`+(s.netpols.length&&!f.ns?`\n# ${LANG==='pt'?'Dica: as políticas desta lição estão em outros namespaces. Use -A ou -n dados.':'Tip: this lesson’s policies live in other namespaces. Use -A or -n dados.'}`:'')};
 return{txt:table(L.map(n=>[...(f.all?[n.ns]:[]),n.name,n.sel||'<none>','2m']),[...(f.all?['NAMESPACE']:[]),'NAME','POD-SELECTOR','AGE']),hiE:['pol']}}
function describeNP(s,n){return[`Name:         ${n.name}`,`Namespace:    ${n.ns}`,`Created on:   ${rfc(ago(120))}`,`Labels:       <none>`,`Annotations:  <none>`,`Spec:`,`  PodSelector:     ${n.sel||'<none> (Allowing the specific traffic to all pods in this namespace)'}`,`  ${n.ing||'Not affecting ingress traffic'}`.replace(/\n/g,'\n  '),`  ${n.eg||'Not affecting egress traffic'}`.replace(/\n/g,'\n  '),`  Policy Types: ${n.types}`].join('\n')}
/** Colunas do kubectl: papéis mostram CREATED AT; ligações mostram ROLE e, com -o wide, quem recebe. */
function getRbac(s,f,R,one){
 const scoped=/^role/.test(R),kind=R+'.rbac.authorization.k8s.io',ns=f.ns||'default';
 let L=O.rbac(s,R);if(scoped&&!f.all)L=L.filter(x=>x.metadata.namespace===ns);
 if(one){L=L.filter(x=>x.metadata.name===one);if(!L.length)return err404(kind,one)}
 L=sortRows(R,f,L);
 if(structured(f))return structuredResult(R,f,L);
 if(!L.length)return{txt:scoped&&!f.all?`No resources found in ${ns} namespace.`:'No resources found'};
 if(f.o==='name')return{txt:L.map(x=>x.kind.toLowerCase()+'.rbac.authorization.k8s.io/'+x.metadata.name).join('\n')};
 const head=f.all&&scoped?['NAMESPACE']:[],lead=x=>head.length?[x.metadata.namespace]:[];
 if(L[0].rules)return{txt:table(L.map(x=>[...lead(x),x.metadata.name,x.metadata.creationTimestamp]),[...head,'NAME','CREATED AT'])};
 const who=(x,k)=>x.subjects.filter(t=>t.kind===k).map(t=>(t.namespace?t.namespace+'/':'')+t.name).join(', ');
 const age=x=>{const d=(Date.now()-Date.parse(x.metadata.creationTimestamp))/1000;return d<60?Math.round(d)+'s':d<7200?Math.round(d/60)+'m':Math.round(d/86400)+'d'};
 const text=table(L.map(x=>[...lead(x),x.metadata.name,x.roleRef.kind+'/'+x.roleRef.name,age(x),...(f.o==='wide'?[who(x,'User'),who(x,'Group'),who(x,'ServiceAccount')]:[])]),[...head,'NAME','ROLE','AGE',...(f.o==='wide'?['USERS','GROUPS','SERVICEACCOUNTS']:[])]);
 return{txt:f.kv['no-headers']?text.slice(text.indexOf('\n')+1):text}}
function getGW(s,R){const g=s.gw;if(R==='gatewayclasses')return g.gc?{txt:table([['nginx','gateway.nginx.org/nginx-gateway-controller','True','3d']],['NAME','CONTROLLER','ACCEPTED','AGE']),hiE:[g.gc.id]}:{txt:'No resources found'};
 if(R==='gateways')return g.gw?{txt:table([['loja','nginx','203.0.113.10','True','3d']],['NAME','CLASS','ADDRESS','PROGRAMMED','AGE']),hiE:[g.gw.id]}:{txt:'No resources found in default namespace.'};
 return g.hr?{txt:table([['api','["loja.com"]','3d']],['NAME','HOSTNAMES','AGE']),hiE:[g.hr.id]}:{txt:'No resources found in default namespace.'}}
function dnsLookup(s,host){const d=s.so.dnsDown;if(d)return{txt:';; connection timed out; no servers could be reached\n',err:1,hiE:['dns']};
 const parts=host.split('.');const name=parts[0];const ns=parts[1]||'default';const fq=parts.length>=3?host:`${name}.${ns}.svc.cluster.local`;
 const sv=s.svcs.find(x=>x.name===name);if(!sv&&!['kubernetes'].includes(name))return{txt:`Server:\t\t10.96.0.10\nAddress:\t10.96.0.10:53\n\n** server can't find ${fq}: NXDOMAIN\n`,err:1,hiE:['dns']};
 const ips=sv&&sv.ip==='None'?epsOf(s,sv).map(p=>p.ip):[sv?sv.ip:'10.96.0.1'];
 return{txt:`Server:\t\t10.96.0.10\nAddress:\t10.96.0.10:53\n\n${ips.map(ip=>`Name:\t${fq}\nAddress: ${ip}`).join('\n')}\n`,hiE:['dns',sv&&sv.eid].filter(Boolean),hi:sv&&sv.ip==='None'?epsOf(s,sv):[]}}
function netTest(s,p,cmd){const c0=cmd[0];const args=cmd.slice(1).filter(a=>!/^-/.test(a)&&!/^\d+$/.test(a)||/^\d{2,5}$/.test(a));
 let host=(cmd.slice(1).find(a=>!/^-/.test(a)&&!/^\d+$/.test(a))||'').replace(/^https?:\/\//,'').split('/')[0];let port=(cmd.slice(1).find(a=>/^\d{2,5}$/.test(a)))||((host.split(':')[1])||(c0==='nc'?'':'80'));host=host.split(':')[0];
 if(!host)return{txt:`${c0}: missing host`,err:1};
 const key=`${p.ns}/${p.lb}`;const rmap=s.so.reach||{};let r=rmap[key]??rmap[p.lb]??'open';if(r==='open'&&s.so.reachPort&&port&&String(port)!==String(s.so.reachPort)&&/^db/.test(host))r='timeout';
 if(s.so.dnsDown||r==='dns'){return{txt:c0==='curl'?`curl: (6) Could not resolve host: ${host}`:`${c0}: bad address '${host}'`,err:1,hi:[p]}}
 const [service,namespace=p.ns||'default']=host.split('.');
 const sv=s.svcs.find(x=>x.name===service&&(x.ns||'default')===namespace);
 if(r==='open'&&sv?.selector&&!epsOf(s,sv).length)
  return{txt:c0+': '+host+': Connection refused',err:1,hi:[p]};
 const ip=sv&&sv.ip!=='None'?sv.ip:'10.244.2.3';
 if(r==='timeout')return{txt:c0==='curl'?`curl: (28) Connection timed out after 2002 milliseconds`:c0==='wget'?`Connecting to ${host} (${ip}:${port||80})\nwget: download timed out`:`nc: ${host} (${ip}:${port}): Connection timed out`,err:1,hi:[p]};
 return{txt:c0==='curl'?`HTTP/1.1 200 OK\ncontent-type: application/json\n\n{"status":"ok"}`:c0==='wget'?`Connecting to ${host} (${ip}:${port||80})\nwriting to stdout\n{"status":"ok"}\n-                    100% |********************************|    15  0:00:00 ETA\nwritten to stdout`:`${host} (${ip}:${port}) open`,hi:[p],hiE:[sv&&sv.eid].filter(Boolean)}}
function execCmd(s,f,argv){const i=argv.indexOf('--');const cmd=i>0?argv.slice(i+1):[];let t=(f.rest[1]||'').replace(/^(pod|pods|po)\//,'');
 const p=s.pods.find(x=>x.name===t&&!x.gone)||s.pods.find(x=>!x.gone&&(x.name.startsWith(t+'-')||x.lb===t));
 if(!p)return err404('pods',t);if(!cmd.length)return{txt:'error: you must specify at least one command for the container',err:1};
 if(p.phase==='Failed'||p.phase==='Succeeded'||p.status==='Completed')return{txt:`error: cannot exec into a container in a completed pod; current phase is ${p.phase==='Succeeded'||p.status==='Completed'?'Succeeded':'Failed'}`,err:1};
 if(p.status!=='Running')return{txt:`error: unable to upgrade connection: container not found ("${p.containers[0]}")`,err:1};
 const c0=cmd[0];const env={DB_HOST:'db',LOG_LEVEL:'info',...(s.so.env||{}),...((s.so.envBy||{})[p.eid&&p.eid[0]]||{})};
 if(c0==='id'){const u=(s.so.uidBy||{})[p.eid&&p.eid[0]]??s.so.uid??0;return{txt:u===0?'uid=0(root) gid=0(root) groups=0(root),1(bin),2(daemon),3(sys),4(adm),6(disk),10(wheel),11(floppy),20(dialout),26(tape),27(video)':`uid=${u} gid=3000 groups=2000,3000`,hi:[p]}}
 if(c0==='whoami'){const u=s.so.uid??0;return{txt:u===0?'root':'whoami: unknown uid '+u,hi:[p]}}
 if(c0==='env'||c0==='printenv')return{txt:['PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin','HOSTNAME='+p.name,...Object.entries(env).map(([k,v])=>k+'='+v),'KUBERNETES_SERVICE_HOST=10.96.0.1','KUBERNETES_SERVICE_PORT=443'].join('\n'),hi:[p]};
 if(c0==='cat'||c0==='ls'){const fp=cmd[1]||'';const files=s.so.files||{};if(c0==='ls'&&/\/etc\/config\/?$/.test(fp))return{txt:Object.keys(files).filter(k=>k.startsWith('/etc/config/')).map(k=>k.split('/').pop()).join('\n')||`ls: ${fp}: No such file or directory`,hi:[p]};if(files[fp]!=null)return{txt:files[fp],hi:[p]};if(fp==='/etc/resolv.conf')return{txt:`search ${p.ns}.svc.cluster.local svc.cluster.local cluster.local\nnameserver 10.96.0.10\noptions ndots:5`,hi:[p]};return{txt:`${c0}: can't open '${fp}': No such file or directory`,err:1}}
 if(/^(nc|wget|curl)$/.test(c0))return netTest(s,p,cmd);
 if(c0==='nslookup'){const r=dnsLookup(s,cmd[1]||'');return{...r,hi:[p]}}
 if(c0==='sh'||c0==='bash'||c0==='/bin/sh')return{txt:`# ${LANG==='pt'?'(simulado: sem shell interativo; passe o comando depois do --, ex.: kubectl exec '+p.name+' -- env)':'(simulated: no interactive shell; pass the command after --, e.g. kubectl exec '+p.name+' -- env)'}`};
 if(c0==='date')return{txt:new Date().toUTCString()};
 return{txt:`sh: ${c0}: not found`,err:1}}

function getEvents(s){const ev=[];s.pods.forEach(p=>podEvents(s,p).forEach(e=>ev.push([e[2],e[0],e[1],'pod/'+p.name,e[4]])));
 s.nodes.filter(n=>!n.ready).forEach(n=>ev.push(['2m','Normal','NodeNotReady','node/'+n.name,`Node ${n.name} status is now: NodeNotReady`]));
 if(!ev.length)return{txt:'No events found in default namespace.'};return{txt:table(ev,['LAST SEEN','TYPE','REASON','OBJECT','MESSAGE'])}}
function getAll(s,f){const o=[];const p=getPods(s,f);if(!/^No resources/.test(p.txt))o.push(p.txt.replace(/^NAME/,'NAME').split('\n').map((l,i)=>i?l.replace(/^(\S+)/,'pod/$1'):l).join('\n'));
 o.push(getSvc(s,f).txt.split('\n').map((l,i)=>i?l.replace(/^(\S+)/,'service/$1'):l).join('\n'));
 const d=Object.values(s.deps);if(d.length){o.push(getDeps(s,f).txt.split('\n').map((l,i)=>i?l.replace(/^(\S+)/,'deployment.apps/$1'):l).join('\n'));o.push(getRS(s,f).txt.split('\n').map((l,i)=>i?l.replace(/^(\S+)/,'replicaset.apps/$1'):l).join('\n'))}
 return{txt:o.join('\n\n'),hi:p.hi}}

/* ---------- describe ---------- */
function podEvents(s,p){const n=p.name,img=p.image,E=[];const node=p.node;
 if(p.unsched){if(s.so.schedDown)return[];E.push(['Warning','FailedScheduling','2m','default-scheduler',p.reason==='cpu'?`0/4 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 3 Insufficient cpu. preemption: 0/4 nodes are available: 1 Preemption is not helpful for scheduling, 3 No preemption victims found for incoming pod.`:p.reason==='order'?`pod is waiting for db-${(+p.name.slice(-1))-1} to be Running and Ready (OrderedReady)`:`0/4 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 3 node(s) didn't match Pod's node affinity/selector.`]);return E}
 E.push(['Normal','Scheduled',p.age,'default-scheduler',`Successfully assigned default/${n} to ${node}`]);
 if(p.init)E.push(['Normal','Started','40s','kubelet','Started container wait-for-db']);
 if(p.status==='ImagePullBackOff'){E.push(['Normal','Pulling','95s (x4 over 3m)','kubelet',`Pulling image "${img}"`]);E.push(['Warning','Failed','94s (x4 over 3m)','kubelet',`Failed to pull image "${img}": rpc error: code = NotFound desc = failed to pull and unpack image "docker.io/library/${img}": failed to resolve reference "docker.io/library/${img}": docker.io/library/${img}: not found`]);E.push(['Warning','Failed','94s (x4 over 3m)','kubelet','Error: ErrImagePull']);E.push(['Normal','BackOff','8s (x12 over 3m)','kubelet',`Back-off pulling image "${img}"`]);E.push(['Warning','Failed','8s (x12 over 3m)','kubelet','Error: ImagePullBackOff']);return E}
 if(p.reason==='multiattach'){E.push(['Warning','FailedAttachVolume','38s','attachdetach-controller',`Multi-Attach error for volume "pvc-${hs('pv0'+s.lesson,8)}" Volume is already exclusively attached to one node and can't be attached to another`]);E.push(['Warning','FailedMount','6s','kubelet',`Unable to attach or mount volumes: unmounted volumes=[data], unattached volumes=[data]: timed out waiting for the condition`]);return E}
 if(p.status==='ContainerCreating'){E.push(['Normal','Pulling','3s','kubelet',`Pulling image "${img}"`]);return E}
 E.push(['Normal','Pulled',p.restarts?'2m (x'+(p.restarts+1)+' over 9m)':p.age,'kubelet',`Container image "${img}" already present on machine`]);
 E.push(['Normal','Created',p.restarts?'2m (x'+(p.restarts+1)+' over 9m)':p.age,'kubelet',`Created container: ${p.containers[0]}`]);
 E.push(['Normal','Started',p.restarts?'2m (x'+(p.restarts+1)+' over 9m)':p.age,'kubelet',`Started container ${p.containers[0]}`]);
 const url=`http://${p.ip}:8080/healthz`;
 if(p.reason==='readiness')E.push(['Warning','Unhealthy','4s (x18 over 90s)','kubelet','Readiness probe failed: HTTP probe failed with statuscode: 503']);
 if(p.reason==='startup')E.push(['Warning','Unhealthy','6s (x9 over 86s)','kubelet',`Startup probe failed: Get "${url}": dial tcp ${p.ip}:8080: connect: connection refused`]);
 if(p.reason==='restarted'){E.push(['Warning','Unhealthy','40s (x3 over 60s)','kubelet',`Liveness probe failed: Get "${url}": context deadline exceeded (Client.Timeout exceeded while awaiting headers)`]);E.push(['Normal','Killing','40s','kubelet',`Container ${p.containers[0]} failed liveness probe, will be restarted`])}
 if(p.reason==='crash'&&p.lb==='java'){E.push(['Warning','Unhealthy','2m (x18 over 9m)','kubelet',`Liveness probe failed: Get "${url}": dial tcp ${p.ip}:8080: connect: connection refused`]);E.push(['Normal','Killing','2m (x6 over 9m)','kubelet','Container relatorios failed liveness probe, will be restarted'])}
 if(p.probeDb){E.push(['Warning','Unhealthy','20s (x9 over 70s)','kubelet','Liveness probe failed: HTTP probe failed with statuscode: 500']);E.push(['Normal','Killing','20s (x3 over 70s)','kubelet',`Container ${p.containers[0]} failed liveness probe, will be restarted`])}
 if(p.status==='CrashLoopBackOff'||p.status==='OOMKilled')E.push(['Warning','BackOff','5s (x'+(p.restarts*4+3)+' over 9m)','kubelet',`Back-off restarting failed container ${p.containers[0]} in pod ${n}_default(${hs(n,8)}-${hs(n+'u',4)})`]);
 if(p.reason==='nodeNR')E.push(['Warning','NodeNotReady','30s','node-controller','Node is not ready']);
 if(p.status==='Terminating'&&p.reason==='node')E.push(['Warning','NodeNotReady','90s','node-controller','Node is not ready']);
 return E}
function evTable(E){if(!E.length)return'Events:            <none>';return'Events:\n'+table(E,['Type','Reason','Age','From','Message']).split('\n').map((l,i)=>'  '+(i===0?l:l)).join('\n').replace(/^(  .*)\n/,(m,h)=>m+'  '+h.replace(/[^ ]/g,'-').replace(/-+/g,x=>x)+'\n').replace(/\n  (-[ -]+)\n/,'\n  $1\n')}
function evT(E){if(!E.length)return'Events:            <none>';const h=['Type','Reason','Age','From','Message'];const rows=[h,h.map(x=>'-'.repeat(x.length)),...E];return'Events:\n'+table(rows.slice(1),rows[0]).split('\n').map(l=>'  '+l).join('\n')}
function describePod(s,p){const o=p.owner,crash=p.status==='CrashLoopBackOff'||p.status==='OOMKilled',start=rfc(ago(ageS(p.age)));
 const lim=p.reason==='OOMKilled'?{cpu:'500m',memory:'256Mi'}:{cpu:'500m',memory:'512Mi'},req={cpu:p.cpu||'250m',memory:'128Mi'};
 const probeL=p.probeFx||(p.lb==='api'||p.lb==='java'||p.lb==='web')&&s.lesson!=='pods'?(s.lesson==='probes'&&s.step<6&&!p.probeFx?null:`http-get http://:${p.lb==='web'?80:8080}/${p.probeDb?'health/full':'healthz'} delay=0s timeout=1s period=10s #success=1 #failure=3`):null;
 const probeR=(p.lb==='api'||p.lb==='web')&&!(s.lesson==='probes'&&s.step<3)&&s.lesson!=='pods'?`http-get http://:${p.lb==='web'?80:8080}/${p.owner?.rev?'health':'ready'} delay=0s timeout=1s period=5s #success=1 #failure=3`:null;
 const probeS=p.lb==='java'&&p.reason==='startup'?'http-get http://:8080/healthz delay=0s timeout=1s period=10s #success=1 #failure=30':null;
 const cont=p.containers.map((c,i)=>{const main=i===0;const img=main?p.image:IMG[c]||'loja/'+c+':1.0';
  let state;if(p.status==='ImagePullBackOff')state=`    State:          Waiting\n      Reason:       ImagePullBackOff\n    Ready:          False\n    Restart Count:  0`;
  else if(p.status==='ContainerCreating'||p.unsched||p.init&&main)state=`    State:          Waiting\n      Reason:       ${p.init&&main?'PodInitializing':'ContainerCreating'}\n    Ready:          False\n    Restart Count:  0`;
  else if(p.status==='Completed')state=`    State:          Terminated\n      Reason:       Completed\n      Exit Code:    0\n      Started:      ${start}\n      Finished:     ${start}\n    Ready:          False\n    Restart Count:  0`;
  else if(p.status==='Error'&&main)state=`    State:          Terminated\n      Reason:       Error\n      Exit Code:    1\n      Started:      ${start}\n      Finished:     ${start}\n    Ready:          False\n    Restart Count:  ${p.restarts}`;
  else if(crash&&main)state=`    State:          Waiting\n      Reason:       CrashLoopBackOff\n    Last State:     Terminated\n      Reason:       ${p.reason==='OOMKilled'?'OOMKilled':'Error'}\n      Exit Code:    ${p.reason==='OOMKilled'?137:p.lb==='java'?143:1}\n      Started:      ${rfc(ago(150))}\n      Finished:     ${rfc(ago(128))}\n    Ready:          False\n    Restart Count:  ${p.restarts}`;
  else state=`    State:          Running\n      Started:      ${rfc(ago(p.restarts?12:ageS(p.age)))}\n${p.restarts?`    Last State:     Terminated\n      Reason:       Error\n      Exit Code:    137\n`:''}    Ready:          ${p.ready||!main?'True':'False'}\n    Restart Count:  ${main?p.restarts:0}`;
  return`  ${c}:\n    Container ID:   ${p.status==='ImagePullBackOff'||p.unsched?'':'containerd://'+hs(p.name+c,12)+hs(c,12)}\n    Image:          ${img}\n    Port:           ${main?(p.lb==='web'?'80/TCP':p.lb==='db'?'5432/TCP':'8080/TCP'):'<none>'}\n${state}\n    Limits:\n      cpu:     ${lim.cpu}\n      memory:  ${lim.memory}\n    Requests:\n      cpu:        ${req.cpu}\n      memory:     ${req.memory}\n${main&&probeL?`    Liveness:     ${probeL}\n`:''}${main&&probeR?`    Readiness:    ${probeR}\n`:''}${main&&probeS?`    Startup:      ${probeS}\n`:''}    Environment:  <none>\n    Mounts:\n      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-${hs(p.name,5)} (ro)`}).join('\n');
 const init=p.init?`Init Containers:\n  wait-for-db:\n    Image:          busybox:1.36\n    Command:\n      sh\n      -c\n      until nc -z db 5432; do echo esperando db; sleep 2; done\n    State:          Running\n      Started:      ${rfc(ago(40))}\n    Ready:          False\n    Restart Count:  0\n`:'';
 const ready=p.ready&&p.status==='Running';
 const ctrl=o?(o.kind==='Deployment'?`ReplicaSet/${rsName(o,s.lesson)}`:`${o.kind}/${o.name}`):'';
 return[`Name:             ${p.name}`,`Namespace:        default`,`Priority:         0`,`Service Account:  default`,`Node:             ${p.unsched?'<none>':p.node+'/'+(s.nodes.find(n=>n.name===p.node)?.ip||'')}`,`Start Time:       ${p.unsched?'<unset>':start}`,
  `Labels:           ${Object.entries(p.labels||{}).map(([k,v])=>k+'='+v).join('\n                  ')}`,`Annotations:      <none>`,
  `Status:           ${p.status==='Terminating'?'Terminating (lasts 30s)':p.phase||'Running'}`,`IP:               ${p.ip==='<none>'?'':p.ip}`,`IPs:\n  IP:  ${p.ip==='<none>'?'':p.ip}`,...(ctrl?[`Controlled By:    ${ctrl}`]:[]),
  init+`Containers:\n${cont}`,
  `Conditions:\n  Type                        Status\n  PodReadyToStartContainers   ${p.unsched?'False':'True'}\n  Initialized                 ${p.init?'False':'True'}\n  Ready                       ${ready?'True':'False'}\n  ContainersReady             ${ready?'True':'False'}\n  PodScheduled                ${p.unsched?'False':'True'}`,
  `Volumes:\n${p.claim?`  data:\n    Type:       PersistentVolumeClaim (a reference to a PersistentVolumeClaim in the same namespace)\n    ClaimName:  ${p.claim}\n    ReadOnly:   false\n`:''}  kube-api-access-${hs(p.name,5)}:\n    Type:                    Projected (a volume that contains injected data from multiple sources)`,
  `QoS Class:                   Burstable`,`Node-Selectors:              <none>`,`Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s\n                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s`,
  evT(podEvents(s,p))].join('\n')}
function describeNode(s,n){const pods=s.pods.filter(p=>p.node===n.name);const cpu=pods.length*250+(n.name==='controlplane'?950:350);
 const cond=n.ready?[['MemoryPressure','False','KubeletHasSufficientMemory','kubelet has sufficient memory available'],['DiskPressure','False','KubeletHasNoDiskPressure','kubelet has no disk pressure'],['PIDPressure','False','KubeletHasSufficientPID','kubelet has sufficient PID available'],['Ready','True','KubeletReady','kubelet is posting ready status']]
  :[['MemoryPressure','Unknown','NodeStatusUnknown','Kubelet stopped posting node status.'],['DiskPressure','Unknown','NodeStatusUnknown','Kubelet stopped posting node status.'],['PIDPressure','Unknown','NodeStatusUnknown','Kubelet stopped posting node status.'],['Ready','Unknown','NodeStatusUnknown','Kubelet stopped posting node status.']];
 return[`Name:               ${n.name}`,`Roles:              ${n.role}`,`Labels:             kubernetes.io/arch=amd64\n                    kubernetes.io/hostname=${n.name}\n                    kubernetes.io/os=linux${Object.entries(nodeX(s,n).labels||{}).map(([k,v])=>`\n                    ${k}=${v}`).join('')}${n.name==='controlplane'?'\n                    node-role.kubernetes.io/control-plane=':''}`,
  `CreationTimestamp:  ${rfc(ago(86400*29))}`,`Taints:             ${nodeX(s,n).taint||nodeX(s,n).cordoned?nodeX(s,n).taint||'node.kubernetes.io/unschedulable:NoSchedule':s.so.taintOOS&&n.name==='node-3'?'node.kubernetes.io/out-of-service=nodeshutdown:NoExecute\n                    node.kubernetes.io/unreachable:NoExecute\n                    node.kubernetes.io/unreachable:NoSchedule':n.name==='controlplane'?'node-role.kubernetes.io/control-plane:NoSchedule':n.ready?'<none>':'node.kubernetes.io/unreachable:NoExecute\n                    node.kubernetes.io/unreachable:NoSchedule'}`,`Unschedulable:      ${!!nodeX(s,n).cordoned}`,
  `Conditions:\n  ${table(cond.map(c=>[c[0],c[1],n.ready?'Thu, 26 Nov 2026 17:01:12':'Thu, 26 Nov 2026 16:52:40',c[2],c[3]]),['Type','Status','LastHeartbeatTime','Reason','Message']).split('\n').join('\n  ')}`,
  `Addresses:\n  InternalIP:  ${n.ip}\n  Hostname:    ${n.name}`,`Capacity:\n  cpu:                2\n  memory:             4015300Ki\n  pods:               110`,`Allocatable:\n  cpu:                2\n  memory:             3912900Ki\n  pods:               110`,
  `System Info:\n  Kernel Version:             6.8.0-48-generic\n  OS Image:                   Ubuntu 24.04.1 LTS\n  Container Runtime Version:  containerd://1.7.22\n  Kubelet Version:            ${REFV}`,
  `Non-terminated Pods:          (${pods.length+2} in total)\n  ${table([['kube-system','kube-proxy-'+hs(n.name,5),'0 (0%)','0 (0%)','30d'],['kube-system','calico-node-'+hs(n.name+'c',5),'250m (12%)','0 (0%)','30d'],...pods.map(p=>['default',p.name,(p.cpu?p.cpu*1000+'m':'250m')+` (${p.cpu?200:12}%)`,'500m (25%)',p.age])],['Namespace','Name','CPU Requests','CPU Limits','Age']).split('\n').join('\n  ')}`,
  `Allocated resources:\n  Resource           Requests     Limits\n  cpu                ${cpu}m (${Math.round(cpu/20)}%)   ${pods.length*500}m (${pods.length*25}%)\n  memory             ${pods.length*128+140}Mi (${Math.round((pods.length*128+140)/38)}%)  ${pods.length*512+170}Mi`,
  evT(n.ready?[]:[['Normal','NodeNotReady','8m','node-controller',`Node ${n.name} status is now: NodeNotReady`]])].join('\n')}
function describeDep(s,d){const pods=s.pods.filter(p=>p.owner?.name===d.name);const x=depStatus(s,d),un=x.unavailable,sets=setsOf(s,d),now=sets.at(-1),how=s.so.strategy;
 return[`Name:                   ${d.name}`,`Namespace:              default`,`CreationTimestamp:      ${rfc(ago(ageS(d.age||'2d')))}`,`Labels:                 app=${d.name.replace(/-v[\d.]+$/,'')}`,`Selector:               ${Object.entries(d.labels||{app:d.name}).filter(([k])=>k!=='pod-template-hash').map(([k,v])=>k+'='+v).join(',')}`,
  `Replicas:               ${d.replicas} desired | ${x.updated} updated | ${x.total} total | ${x.ready} available | ${un} unavailable`,`StrategyType:           ${how?.type||'RollingUpdate'}`,`MinReadySeconds:        0`,...(how?.type?[]:[`RollingUpdateStrategy:  ${how?.unavailable??'25%'} max unavailable, ${how?.surge??'25%'} max surge`]),
  `Pod Template:\n  Labels:  app=${d.name.replace(/-v[\d.]+$/,'')}\n  Containers:\n   ${d.name.replace(/-v[\d.]+$/,'')}:\n    Image:      ${d.image}\n    Port:       8080/TCP\n    Limits:\n      cpu:     500m\n      memory:  ${s.lesson==='pods'&&s.step===7?'256Mi':'512Mi'}`,
  `Conditions:\n  Type           Status  Reason\n  ----           ------  ------\n  Available      ${x.enough?'True ':'False'}   ${x.enough?'MinimumReplicasAvailable':'MinimumReplicasUnavailable'}\n  Progressing    ${s.so.deadline?'False   ProgressDeadlineExceeded':x.updated<d.replicas||x.total>x.updated?'True    ReplicaSetUpdated':'True    NewReplicaSetAvailable'}`,
  `OldReplicaSets:  ${sets.slice(0,-1).map(r=>`${r.name} (${r.replicas}/${r.replicas} replicas created)`).join(', ')||'<none>'}`,`NewReplicaSet:   ${now.name} (${now.replicas}/${now.replicas} replicas created)`,
  evT(now.replicas?[['Normal','ScalingReplicaSet',d.revs?pods.filter(p=>rsName(p.owner,s.lesson)===now.name).map(p=>p.age).sort((a,b)=>ageS(b)-ageS(a))[0]:'2d','deployment-controller',`Scaled up replica set ${now.name} from 0 to ${sets.length>1?1:d.replicas}`]]:[])].join('\n')}
function describeSvc(s,sv,observations=[]){
 const e=sv.selector?epsOf(s,sv):[];
 function show(field,value,text){
  if(read)observations.push({...fact('services',sv,field,value),text});
  return text;
 }
 const lines=[`Name:                     ${sv.name}`,`Namespace:                ${sv.ns||'default'}`,`Labels:                   ${sv.selector?'app='+sv.name:'component=apiserver'}`,`Annotations:              <none>`,show('selector',sv.selector,`Selector:                 ${sv.selector?Object.entries(sv.selector).map(([k,v])=>k+'='+v).join(','):'<none>'}`),`Type:                     ${sv.type}`,`IP Family Policy:         SingleStack`,`IP Families:              IPv4`,`IP:                       ${sv.ip}`,`IPs:                      ${sv.ip}`,
  `Port:                     <unset>  ${sv.port}`,`TargetPort:               ${sv.target||6443}/TCP`,show('readyTargets',e.map(p=>p.ip),`Endpoints:                ${sv.selector?(e.length?e.map(p=>p.ip+':'+sv.target).join(','):''):'192.168.1.10:6443'}`),`Session Affinity:         None`,`Internal Traffic Policy:  Cluster`,'Events:                   <none>'];
 for(const item of observations){item.row=lines.indexOf(item.text);delete item.text}
 return lines.join('\n')}

/* ---------- logs ---------- */
function logsOf(s,p,f){
 const r=podLogs(s,p,f),rev=p.owner?.rev;
 return rev?{...r,txt:r.txt.replace('loja-api v1.0','loja-api v'+revImage(rev).split(':')[1])}:r;
}
function podLogs(s,p,f){const t=sec=>iso(ago(sec));
 if(p.sys)return{txt:'I1126 17:01:02.112310       1 leaderelection.go:254] successfully acquired lease'};
 if(p.containers.length>1&&!f.c)return{txt:`Defaulted container "${p.containers[0]}" out of: ${p.containers.join(', ')}\n`+logsOf(s,p,{...f,c:p.containers[0]}).txt};
 const c=f.c||p.containers[0];
 if(!p.containers.includes(c))return{txt:`error: container ${c} is not valid for pod ${p.name}`,err:1};
 if(p.status==='ImagePullBackOff')return{txt:`Error from server (BadRequest): container "${c}" in pod "${p.name}" is waiting to start: trying and failing to pull image`,err:1};
 if(p.unsched||p.status==='ContainerCreating')return{txt:`Error from server (BadRequest): container "${c}" in pod "${p.name}" is waiting to start: ContainerCreating`,err:1};
 if(p.init&&c===p.containers[0])return{txt:`Error from server (BadRequest): container "${c}" in pod "${p.name}" is waiting to start: PodInitializing`,err:1};
 if(f.prev&&!p.restarts&&p.status!=='Error')return{txt:`Error from server (BadRequest): previous terminated container "${c}" in pod "${p.name}" not found`,err:1};
 if(c==='log')return{txt:[`[sidecar] tail -F /var/log/app/api.log`,...API_LOGS(t).slice(2)].join('\n')};
 if(c==='proxy')return{txt:`[proxy] listening on :15001, forwarding to 127.0.0.1:8080\n[proxy] ${t(9)} GET /api 200 14ms`};
 if(c==='adapter')return{txt:`# HELP app_requests_total Total requests\napp_requests_total{code="200"} 18231\napp_requests_total{code="500"} 12`};
 if(c==='wait-for-db')return{txt:'esperando db\nesperando db\nesperando db'};
 const lb=p.lb;
 if(p.reason==='OOMKilled')return{txt:[`${t(175)} INFO  starting loja-api v1.0 on :8080`,`${t(174)} INFO  connected to postgres db:5432 (pool=10)`,`${t(160)} INFO  GET /healthz 200 1ms`,`${t(150)} INFO  importing catalog batch 1/40`,`${t(141)} WARN  heap 198Mi / limit 256Mi`,`${t(133)} WARN  heap 241Mi / limit 256Mi`,`${t(129)} INFO  importing catalog batch 7/40`].join('\n')+(f.prev?'':'')};
 if(p.reason==='crash'&&lb==='java')return{txt:[`${t(160)}  INFO 1 --- [main] c.l.relatorios.Application : Starting Application v2.3 using Java 21`,`${t(150)}  INFO 1 --- [main] c.l.relatorios.Application : Loading 4.2 GB of report templates...`,`${t(132)}  INFO 1 --- [main] o.s.b.w.e.tomcat.TomcatWebServer : Tomcat initialized with port 8080`,`${t(129)}  INFO 1 --- [ionShutdownHook] o.s.b.w.e.tomcat.GracefulShutdown : Commencing graceful shutdown (SIGTERM)`].join('\n')};
 if(p.probeDb)return{txt:[`${t(30)} INFO  GET /health/full -> checking db:5432`,`${t(29)} ERROR health check failed: dial tcp 10.96.88.14:5432: connect: connection refused`,`${t(29)} INFO  GET /health/full 500 1003ms`].join('\n')};
 if(p.reason==='crash')return{txt:[`${t(70)} INFO  starting loja-api v1.0 on :8080`,`${t(69)} ERROR cannot connect to db:5432: connection refused`,`${t(69)} FATAL exiting with code 1`].join('\n')};
 if(p.status==='Error')return{txt:lb==='job'||/relatorio/.test(p.name)?'gerando relatorio...\nerro: arquivo /data/vendas.csv não encontrado\n':[`${t(80)} INFO  starting loja-api v1.0 on :8080`,`${t(79)} FATAL panic: runtime error: invalid memory address or nil pointer dereference`].join('\n')};
 if(p.reason==='starting')return{txt:[`${t(7)} INFO  starting loja-api v1.0 on :8080`,`${t(6)} INFO  loading configuration`,`${t(2)} INFO  GET /health 503 0ms (starting)`].join('\n')};
 if(p.noDb)return{txt:[`${t(110)} INFO  starting loja-api v1.0 on :8080`,`${t(109)} ERROR cannot connect to db:5432: connection refused`,`${t(4)} INFO  GET /health 503 1ms (database unavailable)`].join('\n')};
 if(p.bug)return{txt:[...API_LOGS(t).slice(0,4),`${t(11)} ERROR POST /api/pagamentos 500 9ms`,`${t(4)} INFO  GET /health 200 1ms`].join('\n')};
 if(p.reason==='readiness'||p.reason==='loading')return{txt:[`${t(20)} INFO  starting loja-api v1.0 on :8080`,`${t(19)} INFO  warming cache: 18% (9.000 / 50.000 produtos)`,`${t(9)} INFO  warming cache: 41% (20.500 / 50.000 produtos)`,p.reason==='readiness'?`${t(4)} INFO  GET /ready 503 0ms (cache not ready)`:`${t(3)} WARN  GET /api/produtos 503 0ms (cache not ready)`].join('\n')};
 if(p.reason==='frozen')return{txt:[`${t(900)} INFO  GET /api/produtos 200 16ms`,`${t(880)} WARN  worker pool exhausted (10/10 busy)`,`${t(870)} WARN  deadlock detected? waiting for lock orders_tx`].join('\n')};
 if(p.reason==='startup')return{txt:`${t(80)}  INFO 1 --- [main] c.l.relatorios.Application : Starting Application v2.3 using Java 21\n${t(70)}  INFO 1 --- [main] c.l.relatorios.Application : Loading 4.2 GB of report templates... (37%)`};
 if(lb==='web')return{txt:[`/docker-entrypoint.sh: Configuration complete; ready for start up`,`10.1.0.1 - - [${new Date().toUTCString()}] "GET / HTTP/1.1" 200 1532 "-" "Mozilla/5.0"`,`10.1.0.1 - - [${new Date().toUTCString()}] "GET /static/app.js HTTP/1.1" 200 48213 "-" "Mozilla/5.0"`].join('\n')};
 if(lb==='db'||/^db-/.test(lb))return{txt:`${t(600)} UTC [1] LOG:  starting PostgreSQL 16.4 on x86_64-pc-linux-gnu\n${t(599)} UTC [1] LOG:  listening on IPv4 address "0.0.0.0", port 5432\n${t(598)} UTC [1] LOG:  database system is ready to accept connections`};
 if(lb==='agent')return{txt:`[${t(120)}] [ info] [fluent bit] version=3.0.7\n[${t(119)}] [ info] [input:tail:tail.0] initializing\n[${t(110)}] [ info] [output:forward:forward.0] worker #0 started`};
 if(/^job/.test(lb))return{txt:'ok'};
 if(lb==='backup')return{txt:new Date().toUTCString()};
 if(lb==='java')return{txt:`${t(300)}  INFO 1 --- [main] c.l.relatorios.Application : Started Application in 212.4 seconds`};
 if(/^v\d$/.test(lb))return{txt:`${t(60)} INFO  loja ${lb==='v2'?'2.0':'1.0'} listening on :8080\n${t(5)} INFO  GET / 200 9ms`};
 return{txt:(p.restarts?[`${t(12)} INFO  starting loja-api v1.0 on :8080 (restart #${p.restarts})`,`${t(11)} INFO  connected to postgres db:5432 (pool=10)`,`${t(2)} INFO  GET /healthz 200 1ms`]:API_LOGS(t)).join('\n')};
}

/* ---------- yaml ---------- */
function podYaml(s,p){return`apiVersion: v1
kind: Pod
metadata:
  name: ${p.name}
  namespace: ${p.ns||'default'}
  labels:
${Object.entries(p.labels||{}).map(([k,v])=>`    ${k}: ${v}`).join('\n')}
spec:
  nodeName: ${p.node}
  containers:
${(p.containers||[]).map((c,i)=>`  - name: ${c}\n    image: ${i?IMG[c]||'busybox:1.36':p.image}\n    resources:\n      requests: {cpu: 250m, memory: 128Mi}\n      limits: {cpu: 500m, memory: ${p.reason==='OOMKilled'?'256Mi':'512Mi'}}`).join('\n')}
status:
  phase: ${p.phase||'Running'}
  podIP: ${p.ip}`}
function dryYaml(kind,name,img,f){
 if(kind==='pod')return`apiVersion: v1
kind: Pod
metadata:
  creationTimestamp: null
  labels:
    run: ${name}
  name: ${name}
spec:
  containers:
  - image: ${img}
    name: ${name}
${f.kv.port?`    ports:\n    - containerPort: ${f.kv.port}\n`:''}    resources: {}
  dnsPolicy: ClusterFirst
  restartPolicy: ${f.kv.restart||'Always'}
status: {}`;
 if(kind==='deployment')return`apiVersion: apps/v1
kind: Deployment
metadata:
  creationTimestamp: null
  labels:
    app: ${name}
  name: ${name}
spec:
  replicas: ${f.kv.replicas||1}
  selector:
    matchLabels:
      app: ${name}
  strategy: {}
  template:
    metadata:
      creationTimestamp: null
      labels:
        app: ${name}
    spec:
      containers:
      - image: ${img}
        name: ${img.split('/').pop().split(':')[0]}
        resources: {}
status: {}`;
 if(kind==='job')return`apiVersion: batch/v1
kind: Job
metadata:
  creationTimestamp: null
  name: ${name}
spec:
  template:
    metadata:
      creationTimestamp: null
    spec:
      containers:
      - image: ${img}
        name: ${name}
        resources: {}
      restartPolicy: Never
status: {}`;
 return`apiVersion: v1
kind: ${kind}
metadata:
  name: ${name}`}

/* ---------- top ---------- */
function top(s,f){const what=RT[f.rest[1]]||f.rest[1],by=f.kv['sort-by'];
 if(by!==undefined&&!['cpu','memory'].includes(by))return{txt:'error: --sort-by accepts only cpu or memory',err:1};
 // Como no kubectl, --sort-by põe o maior consumo primeiro.
 const rank=rows=>by?rows.sort((a,b)=>parseInt(b[by==='cpu'?1:what==='nodes'?3:2])-parseInt(a[by==='cpu'?1:what==='nodes'?3:2])||0):rows;
 if(what==='nodes')return{txt:table(rank(s.nodes.map(n=>n.ready?[n.name,(120+hn(n.name,700))+'m',Math.round((120+hn(n.name,700))/20)+'%',(900+hn(n.name+'m',1600))+'Mi',Math.round((900+hn(n.name+'m',1600))/38)+'%']:[n.name,'<unknown>','<unknown>','<unknown>','<unknown>'])),['NAME','CPU(cores)','CPU(%)','MEMORY(bytes)','MEMORY(%)']),hiE:s.nodes.map(n=>n.eid).filter(Boolean)};
 const L=s.pods.filter(p=>p.status==='Running');if(!L.length)return{txt:'No resources found in default namespace.'};
 return{txt:table(rank(L.map(p=>[p.name,(p.reason==='OOMKilled'?480:5+hn(p.name,180))+'m',(p.reason==='OOMKilled'?250:40+hn(p.name+'m',200))+'Mi'])),['NAME','CPU(cores)','MEMORY(bytes)']),hi:L}}

/* ---------- mutations ---------- */
function newPod(s,owner,lb,node){const name=`${owner.name}-${hs(owner.name+s.lesson,9)}-${hs(owner.name+Math.random(),5)}`;return{name,lb,ns:'default',node,ip:ipFor(name,node),owner,containers:[owner.name.replace(/-v[\d.]+$/,'')],labels:{app:owner.name.replace(/-v[\d.]+$/,''),'pod-template-hash':hs(owner.name+s.lesson,9)},image:IMG[owner.name]||IMG[lb]||'loja/'+lb+':1.0',status:'ContainerCreating',ready:false,restarts:0,age:'1s',phase:'Pending'}}
function scale(s,f){const t=(f.rest[1]||'').replace(/^(deploy|deployment|deployments)\//,'');const name=f.rest[2]||(t.includes('/')?t.split('/')[1]:t);const dn=/^(deploy|deployment|deployments)$/.test(f.rest[1])?f.rest[2]:t;
 const d=s.deps[dn];if(!d)return err404('deployments.apps',dn||'');const n=+f.kv.replicas;if(!Number.isInteger(n)||n<0||n>100)return{txt:'error: --replicas=COUNT is required, and COUNT must be greater than or equal to 0',err:1};
 const mine=s.pods.filter(p=>p.owner?.name===dn&&!p.gone&&p.status!=='Terminating');
 if(n>mine.length){const nodes=s.nodes.filter(x=>x.ready&&x.name!=='controlplane');for(let i=mine.length;i<n;i++){const p=newPod(s,mine[0]?.owner||{kind:'Deployment',name:dn},mine[0]?.lb||dn,nodes[i%nodes.length].name);s.pods.push(p);setTimeout(()=>{p.status='Running';p.ready=true;p.phase='Running';p.age='14s';d.ready++},4000)}}
 else mine.slice(n).forEach(p=>{p.status='Terminating';p.ready=false;setTimeout(()=>{p.gone=1},3000)});
 d.replicas=n;d.ready=Math.min(d.ready,n);return{txt:`deployment.apps/${dn} scaled`}}
function del(s,f){const k=RT[f.rest[1]]||f.rest[1];let n=f.rest[2];if((f.rest[1]||'').includes('/')){const[a,b]=f.rest[1].split('/');n=b;if(!/^(pod|pods|po)$/.test(a))return{txt:`${a}.apps "${b}" deleted`}}
 if(k!=='pods')return n?{txt:`${(f.rest[1]||'').replace(/s$/,'')} "${n}" deleted`}:{txt:'error: resource(s) were provided, but no name was specified',err:1};
 const p=s.pods.find(x=>x.name===n&&!x.gone);if(!p)return err404('pods',n||'');
 p.status='Terminating';p.ready=false;setTimeout(()=>{p.gone=1},2500);
 const out={txt:`pod "${n}" deleted`,hi:[p]};
 if(p.owner&&(p.owner.kind==='Deployment'||p.owner.kind==='DaemonSet'||p.owner.kind==='StatefulSet')){const nodes=s.nodes.filter(x=>x.ready&&x.name!=='controlplane');const r=p.owner.kind==='StatefulSet'?{...clone(p),status:'ContainerCreating',ready:false,age:'1s',restarts:0}:newPod(s,p.owner,p.lb,p.owner.kind==='DaemonSet'?p.node:nodes[hn(n,nodes.length)].name);s.pods.push(r);setTimeout(()=>{r.status='Running';r.ready=true;r.phase='Running';r.age='9s'},3500);
  out.note=LANG==='pt'?`# O ${p.owner.kind} já está criando um substituto. Rode kubectl get pods de novo.`:`# The ${p.owner.kind} is already creating a replacement. Run kubectl get pods again.`}
 return out}

/* ---------- troubleshooting shell extras ---------- */
function shellCmd(s,line){const so=s.so;
 if(/^(sudo )?grep /.test(line)){const a=tok(line.replace(/^sudo /,''));const args=a.slice(1);const fl=[];let pat=null,file=null;for(let i=0;i<args.length;i++){const x=args[i];if(/^-[ABC]$/.test(x)){fl.push(x,args[++i]);continue}if(/^-/.test(x)){fl.push(x);continue}if(pat==null)pat=x;else file=x}
  if(!file)return null;let txt=/kube-apiserver\.yaml$/.test(file)?(shellCmd(s,'cat '+file)||{}).txt:fileOf(s.lesson,file.replace(/^\.\//,''));
  if(txt==null)return{txt:`grep: ${file}: No such file or directory`,err:1};return pipe({txt},['',['grep',...fl,JSON.stringify(pat)].join(' ')])}
 if(/^(sudo )?systemctl (status|is-active) kubelet/.test(line)){const dead=so.kubelet==='dead';return{txt:dead?`○ kubelet.service - kubelet: The Kubernetes Node Agent
     Loaded: loaded (/usr/lib/systemd/system/kubelet.service; enabled; preset: enabled)
    Drop-In: /usr/lib/systemd/system/kubelet.service.d
             └─10-kubeadm.conf
     Active: activating (auto-restart) (Result: exit-code) since ${new Date().toUTCString()}; 4s ago
    Process: 48211 ExecStart=/usr/bin/kubelet $KUBELET_KUBECONFIG_ARGS $KUBELET_CONFIG_ARGS (code=exited, status=1/FAILURE)
   Main PID: 48211 (code=exited, status=1/FAILURE)`:`● kubelet.service - kubelet: The Kubernetes Node Agent
     Loaded: loaded (/usr/lib/systemd/system/kubelet.service; enabled; preset: enabled)
    Drop-In: /usr/lib/systemd/system/kubelet.service.d
             └─10-kubeadm.conf
     Active: active (running) since ${new Date().toUTCString()}; 2min ago
   Main PID: 51022 (kubelet)
      Tasks: 13 (limit: 4598)
     Memory: 41.2M`,hiE:['k2']}}
 if(/^(sudo )?journalctl .*kubelet/.test(line)){return{txt:so.kubelet==='dead'?`kubelet[48211]: E1126 16:52:40.118 run.go:72] "command failed" err="failed to load kubelet config file, path: /var/lib/kubelet/config.yml, error: open /var/lib/kubelet/config.yml: no such file or directory"
systemd[1]: kubelet.service: Main process exited, code=exited, status=1/FAILURE
systemd[1]: kubelet.service: Failed with result 'exit-code'.
# Dica: o arquivo certo é /var/lib/kubelet/config.yaml (veja o drop-in 10-kubeadm.conf)`.replace('# Dica: o arquivo certo é','# '+(LANG==='pt'?'Dica: o arquivo certo é':'Tip: the right file is')).replace('(veja o drop-in','('+(LANG==='pt'?'veja o drop-in':'see the drop-in')):`kubelet[51022]: I1126 17:00:02.441 kubelet.go:2392] "Starting kubelet main sync loop"
kubelet[51022]: I1126 17:00:03.019 kubelet_node_status.go:76] "Successfully registered node" node="node-3"`,hiE:['k2']}}
 if(/^(sudo )?systemctl (restart|start|stop|enable|disable|daemon-reload)\b/.test(line))return{txt:/enable/.test(line)&&!/--now/.test(line)?'':''};
 if(/^(sudo )?crictl ps/.test(line)){const ex=so.apiExited;return{txt:table([
  [ex?'7f3e2a9c1b4d':'a1c9e2f7d3b8',hs('img1',13),'40 seconds ago',ex?'Exited':'Running','kube-apiserver',ex?'7':'0',hs('pod1',13),'kube-apiserver-controlplane'],
  ['3b8d1e6f0a2c',hs('img2',13),'30 days ago','Running','etcd','0',hs('pod2',13),'etcd-controlplane'],
  ['9e4f7a2b5c1d',hs('img3',13),'30 days ago','Running','kube-scheduler','0',hs('pod3',13),'kube-scheduler-controlplane'],
  ['5c2a8d9e3f7b',hs('img4',13),'30 days ago','Running','kube-controller-manager','0',hs('pod4',13),'kube-controller-manager-controlplane'],
  ['1d6b3f8a4e9c',hs('img5',13),'30 days ago','Running','kube-proxy','0',hs('pod5',13),'kube-proxy-'+hs('controlplane',5)]],['CONTAINER','IMAGE','CREATED','STATE','NAME','ATTEMPT','POD ID','POD']),hiE:['sa','se','ss']}}
 if(/^(sudo )?crictl logs/.test(line))return{txt:so.apiExited?`I1126 17:02:01.002 options.go:228] external host was not specified, using 192.168.1.10
E1126 17:02:01.311 run.go:72] "command failed" err="unknown flag: --etcd-servrs"`:'I1126 17:00:01.002 server.go:150] Version: v1.31.2',hiE:['sa']};
 if(/^(sudo )?cat \/etc\/kubernetes\/manifests\/kube-apiserver\.yaml/.test(line))return{txt:`    - --advertise-address=192.168.1.10\n${so.encProv?'    - --encryption-provider-config=/etc/kubernetes/enc/enc.yaml\n':''}    - --etcd-cafile=/etc/kubernetes/pki/etcd/ca.crt\n    - --${so.apiExited?'etcd-servrs':'etcd-servers'}=https://127.0.0.1:2379\n    - --secure-port=6443`};
 if(/^curl /.test(line)){const np=s.svcs.find(x=>x.type==='NodePort');const m=/:(\d{4,5})/.exec(line);return np&&m&&np.port.includes(':'+m[1])?{txt:'{"status":"ok","pod":"'+((s.pods.find(p=>p.lb==='api')||{}).name||'api')+'"}',hiE:s.nodes.map(n=>n.eid).filter(Boolean)}:{txt:`curl: (7) Failed to connect to ${(line.split('//')[1]||'').split(/[:/]/)[0]} port ${m?m[1]:80} after 3 ms: Couldn't connect to server`,err:1}}
 if(/^ssh /.test(line))return{txt:`Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-48-generic x86_64)\n# ${LANG==='pt'?'(simulado: os comandos continuam aqui mesmo)':'(simulated: commands keep running here)'}`};
 return null}

function fileOf(lesson,name){let v=Object.hasOwn(FILEV[lesson]||{},name)?FILEV[lesson][name]:null;if(v==null){const ls=LS[lesson]||[];v=ls.includes(name)?FILES[name]:null}if(v!=null&&LANG==='en')CMT_EN.forEach(([a,b])=>{v=v.split(a).join(b)});return v}
function ro(){return LANG==='pt'?'# Somente leitura: este arquivo é só para visualizar. Por ser uma simulação, não é possível alterá-lo.':'# Read-only: this file is just for viewing. Since this is a simulation, it can’t be changed.'}
function fileCmd(s,line){const a=tok(line);const c=a[0];
 if(c==='ls'){const L=LS[s.lesson]||[];if(!L.length)return{txt:''};return{txt:a.includes('-l')?L.map(f=>`-rw-r--r-- 1 aluno aluno ${String(fileOf(s.lesson,f).length).padStart(5)} Nov 27 09:00 ${f}`).join('\n'):L.join('  ')}}
 if(/^(cat|more|less|head|tail|bat|view)$/.test(c)){const n=a.filter(x=>!/^-/.test(x))[1];if(!n)return{txt:`${c}: missing operand`,err:1};const t=fileOf(s.lesson,n.replace(/^\.\//,''));if(t==null)return{txt:`${c}: ${n}: No such file or directory`+((LS[s.lesson]||[]).length?`\n# ${LANG==='pt'?'Arquivos desta lição':'Files in this lesson'}: ${(LS[s.lesson]||[]).join(', ')}`:''),err:1};let out=t;if(c==='head')out=t.split('\n').slice(0,10).join('\n');return{txt:out,note:ro()}}
 if(/^(vi|vim|nano|emacs|code|sed|touch|rm|mv|cp|echo)$/.test(c)){if(c==='echo'&&!/>/.test(line))return{txt:line.replace(/^echo\s*/,'').replace(/^["']|["']$/g,'')};return{txt:'',note:LANG==='pt'?'# Não dá para alterar arquivos aqui: por ser uma simulação, os arquivos são somente leitura. Use cat para ver o conteúdo.':'# Files can’t be changed here: since this is a simulation, they are read-only. Use cat to view the content.'}}
 return null}

/* ---------- main dispatcher ---------- */
// Match resource queries after alias, namespace and flag parsing. One output row
// can be reached by several commands. pipe() drops evidence for hidden rows.
function caseQuery(s,verb,f,argv){
 const spec=s.scenario;
 if(!spec?.rows)return;
 const ns=f.ns||'default';
 const args=f.rest.slice(1);
 if(args[0]?.includes('/')&&['get','describe','logs','exec'].includes(verb)){
  const [kind,name]=args[0].split('/');
  args.splice(0,1,...(['logs','exec'].includes(verb)?[name]:[kind,name]));
 }
 if(args.length&&['get','describe','top'].includes(verb))args[0]=RT[args[0]]||args[0];
 if(verb==='auth'&&args[0]==='can-i')args[2]=RT[args[2]]||args[2];
 if(f.prev)args.push('--previous');
 if(argv.includes('--'))args.push(...argv.slice(argv.indexOf('--')));
 if(f.kv.as)args.push('--as='+f.kv.as);
 if(f.kv.raw)args.push('--raw='+f.kv.raw);
 if(ns!=='default')args.push('-n',ns);
 const key=[verb,...args].join(' ');
 const lines=[],observations=[];
 for(const [i,[queries,before,after]] of spec.rows.entries()){
  const match=queries.some(q=>q===key ||
    (key==='get pods web-1'&&q==='get pods'&&s.pods.length===1) ||
    (key==='get pods'&&q==='get pods web-1') ||
    (key==='get nodes node-1'&&q==='get nodes') ||
    (verb==='get' && args.length===1 && q.startsWith(key+' ') && !q.includes(' -')) ||
    (verb==='describe' && args.length===1 && q.startsWith(key+' ') && !q.includes(' -')));
  if(!match)continue;
  const value=verb==='auth'?canI(s,f).txt:s.revision?after:before;
  observations.push(fact(args[0]||verb,{name:args[1]||args[0],ns},'row'+i,value,lines.length));
  lines.push(value);
 }
 if(!lines.length)return;
 return {txt:lines.join('\n'),observations};
}
function canI(s,f){
 if(f.rest[1]!=='can-i'||!f.rest[3])return {txt:'Usage: kubectl auth can-i VERB RESOURCE',err:1};
 const user=f.kv.as,resource=RT[f.rest[3]]||f.rest[3];
 if(f.kv.subresource&&(resource!=='pods'||f.kv.subresource!=='log'))
  return {err:1,txt:LANG==='pt'?'Sub-recurso não simulado.':'Unsupported subresource.'};
 if(s.lesson==='rbac'&&user==='ana'){
  const reader=!f.kv.subresource&&s.step>=5&&f.ns==='loja'&&!f.all&&resource==='pods'&&['get','list','watch'].includes(f.rest[2]);
  return {txt:s.step<2||reader?'yes':'no'};
 }
 const allowed=!user || (user==='report' && !f.kv.subresource && s.id==='15' && s.revision &&
  f.rest[2]==='list'&&resource==='pods'&&(f.ns||'default')==='default'&&!f.all);
 const result={txt:allowed?'yes':'no'};
 if(!user&&s.lesson==='rbac')result.note=LANG==='pt'
  ?'# Identidade atual: administrador simulado. Para consultar Ana, acrescente --as=ana.'
  :'# Current identity: simulated administrator. Append --as=ana to check Ana’s access.';
 return result;
}
function manifests(s,resource,target,f){
 const lines=[],observations=[];
 function line(text,obj,field,value){
  if(field)observations.push(fact(resource,obj,field,value,lines.length));
  lines.push(text);
 }
 const list=(resource==='pods'?s.pods:s.svcs).filter(x=>(!target||target===x.name)&&
   (!f.l||matchSel(x.labels,f.l)));
 if(!list.length)return err404(resource,target||'');
 for(const x of list){
  if(lines.length)line('---');
  line('apiVersion: v1');
  line('kind: '+(resource==='pods'?'Pod':'Service'));
  line('metadata:');line('  name: '+x.name);line('  namespace: default');
  if(resource==='services'){
   line('spec:');line('  selector:');line('    app: '+x.selector.app,x,'selector',x.selector);
   line('  ports:');line('    - port: '+x.target);line('      targetPort: '+x.target);
  }else{
   line('  labels:');line('    app: '+x.labels.app,x,'labels',x.labels);
   line('spec:');line('  containers:');line('    - name: '+x.containers[0]);
   line('      readinessProbe:');line('        httpGet:');line('          port: 80');
   line('          path: '+x.path,x,'path',x.path);
   line('status:');line('  conditions:');line('    - type: Ready');
   line('      status: "'+(x.ready?'True':'False')+'"',x,'ready',x.ready);
  }
 }
 return {txt:lines.join('\n'),observations};
}
/* Uso atual nos incidentes (ADR-011). Mensagens e colunas do kubectl v1.37. Só pod em execução tem métrica, e
   o consumo não é o pedido: no caso 06 os nodes têm CPU ociosa e mesmo assim o pod não cabe. */
const LAB_USE={'web-1':[12,38],'web-2':[11,37],'web-3':[14,36],db:[18,96],teste:[1,2]};
function incidentTop(s,f,resource,target){
 const by=f.kv['sort-by'];
 if(by!==undefined&&!['cpu','memory'].includes(by))return {txt:'error: --sort-by accepts only cpu or memory',err:1};
 if(s.id==='16'&&!s.revision)return {txt:'error: Metrics API not available',err:1};
 const up=p=>p.status==='Running';
 const use=p=>s.scenario.use?.[p.name]||LAB_USE[p.name]||[10,32];
 const sorted=(rows,memory)=>by?rows.sort((a,b)=>parseInt(b[by==='cpu'?1:memory])-parseInt(a[by==='cpu'?1:memory])):rows;
 if(resource==='nodes'){
  const names=['node-1','node-2'].filter(n=>!target||n===target);
  if(!names.length)return {txt:`Error from server (NotFound): nodemetrics.metrics.k8s.io "${target}" not found`,err:1};
  const down=n=>s.id==='09'&&!s.revision&&n==='node-1';
  if(target&&down(target))return {txt:`Error from server (NotFound): nodemetrics.metrics.k8s.io "${target}" not found`,err:1};
  const rows=names.filter(n=>!down(n)).map(n=>{
   const own=s.pods.filter(p=>up(p)&&p.node===n).map(use);
   const cpu=own.reduce((sum,x)=>sum+x[0],n==='node-1'?104:96),mem=own.reduce((sum,x)=>sum+x[1],n==='node-1'?1080:1012);
   return [n,cpu+'m',Math.floor(cpu/20)+'%',mem+'Mi',Math.floor(mem*100/3900)+'%'];
  });
  // Como no kubectl, o node sem métrica vai para o fim.
  return {txt:table([...sorted(rows,3),...names.filter(down).map(n=>[n,...Array(4).fill('<unknown>')])],['NAME','CPU(cores)','CPU(%)','MEMORY(bytes)','MEMORY(%)'])};
 }
 const pods=s.pods.filter(p=>(!target||p.name===target)&&(!f.l||matchSel(p.labels,f.l)));
 const running=pods.filter(up);
 if(target&&!running.length)return {txt:`Error from server (NotFound): podmetrics.metrics.k8s.io "default/${target}" not found`,err:1};
 if(!pods.length)return {txt:'No resources found in default namespace.'};
 if(!running.length)return {txt:`error: Metrics not available for pod default/${pods[0].name}, age: 2m13.417263s`,err:1};
 return {txt:table(sorted(running.map(p=>{const [cpu,mem]=use(p);return [p.name,cpu+'m',mem+'Mi']}),2),['NAME','CPU(cores)','MEMORY(bytes)'])};
}
function incidentQuery(s,verb,f,argv){
 const [kind,name]= (f.rest[1]||'').split('/');
 const resource=RT[kind], target=name||f.rest[2];
 const unsupported=()=>({err:1,txt:LANG==='pt'?'Consulta indisponível. Use get, describe ou help.':'Query unavailable. Use get, describe or help.'});
 if(f.unknown||f.w||f.c||f.dry||[f.ns,f.l,f.o].some(v=>v===undefined||v==='')||
    Object.keys(f.kv).some(k=>!['as','raw','sort-by'].includes(k)))return unsupported();
 if(verb==='logs'&&f.l){
  if(f.ns==='kube-system'&&f.l==='k8s-app=kube-dns')f.rest[1]='coredns';
  else if(f.l==='app=web'&&(!f.ns||f.ns==='default'))f.rest[1]='web-1';
  else return unsupported();
  f.l=null;
 }
 if(f.l && !(verb==='top'&&resource==='pods'||verb==='get'&&(resource==='pods'||resource==='endpointslices'&&/^kubernetes\.io\/service-name=.+$/.test(f.l))))return unsupported();
 let details;
 if(!f.l&&!f.all&&!f.labels&&(!f.o||f.o==='wide')){
   const response=caseQuery(s,verb,f,argv);
   if(response && resource==='pods'&&verb==='describe'&&(!f.ns||f.ns==='default'))details=response;
   else if(response)return response;
 }
 if(s.id==='10'&&!s.revision)return {txt:'The connection to the server :6443 was refused',err:1};
 if(verb==='auth')return canI(s,f);
 if(f.kv.as)return {txt:'Forbidden',err:1};
 if(verb==='top'&&['pods','nodes'].includes(resource)&&!f.o&&!f.all&&(!f.ns||f.ns==='default'))return incidentTop(s,f,resource,target);
 if(f.ns&&f.ns!=='default')return err404(resource,target||'');
 if(verb==='exec'&&s.id==='12'&&!s.revision&&argv.at(-1)==='http://web')return {txt:'curl: (6) Could not resolve host: web',err:1};
 if(verb==='exec' && argv.slice(-3).join(' ')==='-- curl http://web')return execCmd(s,f,argv);
 if(verb==='logs'&&/^po(ds?)?\//.test(f.rest[1]))f.rest[1]=f.rest[1].split('/')[1];
 if(verb==='logs'&&s.pods.some(p=>p.name===f.rest[1])){
  return {txt:f.prev?'No previous container logs':s.pods[0].status==='Running'?'Listening on :80':'container is not running'};
 }
 if(verb==='get'&&resource==='nodes'&&!target)return {txt:'NAME     STATUS\nnode-1   '+(s.id==='09'&&!s.revision?'NotReady':'Ready')+'\nnode-2   Ready'};
 if(verb==='get'&&resource==='all'){
  const pods=getPods(s,{...f,rest:['get','pods']});
  const svc=getSvc(s,f);
  return {...pods,txt:pods.txt+'\n'+svc.txt};
 }
 if(!['get','describe'].includes(verb)||!['pods','services','endpointslices','events'].includes(resource))return unsupported();
 if(verb==='get'&&f.o==='yaml'&&['pods','services'].includes(resource))return manifests(s,resource,target,f);
 if(f.o&&f.o!=='wide'&&!(f.o==='name'&&resource==='pods'))return unsupported();
 if(verb==='get'&&resource==='pods'&&f.all&&!f.o){
  const base=getPods(s,f);
  const extra=caseQuery(s,'get',{...f,ns:'kube-system'},argv);
  if(extra){
    const offset=base.txt.split('\n').length;
    base.txt+='\nkube-system   '+extra.txt;
    base.observations.push(...extra.observations.map(o=>({...o,row:o.row+offset})));
  }
  return base;
 }
 if(verb==='describe'&&resource==='endpointslices'){
   const result=getEps(s,f,target);
   if(result.err)return result;
   const ips=s.targets.map(p=>p.ip);
   return {txt:'Service: web\nAddressType: IPv4\nEndpoints: '+(ips.join(', ')||'<none>'),
     observations:[fact('services',s.svcs[0],'readyTargets',ips,2)]};
 }
 if(resource==='pods'&&verb==='describe'||resource==='events'&&verb==='get'){
  const pods=s.pods.filter(p=>!target||p.name===target);
  if(!pods.length)return err404('pods',target);
  const lines=[],observations=[];
  for(const p of pods){
   const show=(text,field,value)=>{
    if(field)observations.push(fact('pods',p,field,value,lines.length));
    lines.push(text);
   };
   if(resource==='pods'){
    show('Name: '+p.name);
    show('Labels: app='+p.labels.app,'labels',p.labels);
    show('Status: '+p.status);
    show('Node: '+p.node);
    show('Ready: '+(p.ready?'True':'False'),'ready',p.ready);
    show('Readiness: http-get http://:80'+p.path,'path',p.path);
   }
   if(!p.ready&&p.path==='/readyz')show('Warning  Unhealthy  pod/'+p.name+'  Readiness probe failed: HTTP statuscode: 404','failure',404);
  }
  if(details){
    const offset=lines.length;
    lines.push(details.txt);
    observations.push(...details.observations.map(o=>({...o,row:o.row+offset})));
  }
  return {txt:lines.join('\n')||'No events found in default namespace.',observations};
 }
 return dispatch(s,verb,f,argv)
}
function podExercise(){
 const pt=LANG==='pt';
 return {exercise:true,txt:[
  pt?'Salve os Pods, conte os que estão em execução e leia a lista de baixo para cima.':
     'Save the Pods, count the running ones and read the list in reverse.',
  pt?'Selecione uma linha para editar. Enter executa.':'Choose a line to edit. Enter runs it.',
  '$ k get pods -A --no-headers > pods.txt',
  '$ grep Running pods.txt | wc -l',
  '$ tac pods.txt | more',
  pt?'Avance um passo na aula e compare com a lista salva.':
     'Advance one lesson step and compare with the saved list.',
  '$ k get pods -A --no-headers | diff -u pods.txt -'
 ].join('\n')};
}
function comparisonHelp(){
 return '\n  k get pods | diff -u pods.txt -\n  sort pods.txt | uniq -c | sort -nr\n  '+
  (LANG==='pt'?'diff · − saiu, + entrou. Sem saída se os arquivos forem iguais.':
   'diff · − removed, + added. No output for identical files.');
}
function exec(line){
 const raw=line.trim();
 if(!workspace||!raw)return single(raw);
 if(read&&/^(help|k help|kubectl help|\?|kubectl --help)$/.test(raw)){
  const r=single('help');
  r.txt+='\n\n'+(LANG==='pt'?'Arquivos desta tentativa':'Files in this attempt')+
   '\n  k get pods > pods.txt\n  cat pods.txt | more\n  ls · grep · head · tail · tac · tee · wc -l'+comparisonHelp();
  return r;
 }
 if(read)return workspace.execute(raw,LANG);
 if(raw==='help jq'||raw==='help jsonpath'){
  const jq=raw==='help jq',here=ST.lesson==='jsonpath';
  const text=LANG==='pt'?
   (jq?'jq recebe JSON pelo pipe. Use [] para percorrer a lista e -r para exibir texto sem aspas.':
    'JSONPath faz parte do kubectl e funciona em todas as lições. O caminho vai entre { }: [0] pega o primeiro item, e [*] pega todos.'):
   (jq?'jq reads JSON from the pipe. Use [] to iterate and -r to print unquoted strings.':
    'JSONPath is part of kubectl and works in every lesson. The path goes inside { }: [0] takes the first item, and [*] takes them all.');
  return {txt:text+'\n'+(jq?"k get pods -o json | jq -r '.items[].metadata.name'":"k get pods -o jsonpath='{.items[*].metadata.name}'"),
   ...(here?{guide:1}:{lesson:jq?'jsonpath-12':'jsonpath-3'})};
 }
 if(ST.lesson==='pods'&&raw==='help pods')return podExercise();
 // Keep authored compound examples, placeholders and simulated system paths.
 if(raw==='vi /etc/kubernetes/manifests/kube-apiserver.yaml')return single(raw);
 if(/^cp \/etc\/kubernetes\/manifests\/kube-apiserver\.yaml \/root\/(?:kube-apiserver\.yaml\.bak)?$/.test(raw))
  return {txt:'',note:LANG==='pt'?'# Exemplo de backup simulado. /root não faz parte da área de prática.':'# Simulated backup example. /root is outside the practice area.'};
 if(Object.hasOwn(ST.so.examples||{},raw)&&!raw.startsWith('helm template '))return single(raw);
 if(/^(?:sudo )?(?:ls|grep|cat|tail|head)\b[^<>]* (?:~\/|\/(?:etc|var|root|home|proc|sys|opt)\/)/.test(raw)||
    /<(?:digest|id|contexto-da-tarefa|task-context)>/.test(raw)||
    /^(kubectl|k) get secrets -A -o json \| (kubectl|k) replace -f -$/.test(raw))return single(raw);
 if(/^(?:help|\?|kubectl help|k help)$/.test(raw)){
  const r=single(raw);
  r.txt+='\n'+(LANG==='pt'?'Arquivos da prática · somente nesta lição':'Practice files · this lesson only')+
   '\n  pwd · ls · cd · mkdir · touch · cp · mv · rm\n  echo · cat · tac · more · grep · head · tail · wc -l · sort · uniq · tr · tee\n  >  >>  <  |  2>  2>>  2>&1\n  k get pods > pods.txt\n  tac pods.txt | more'+comparisonHelp()+
   '\n  '+(LANG==='pt'?'Ctrl+R busca o texto digitado no histórico · Esc recupera o rascunho':
    'Ctrl+R searches history for the typed text · Esc restores the draft');
  r.txt+='\n  vim '+(LANG==='pt'?'arquivo':'file')+'.yaml · Esc → :wq / :q! · Ctrl+S';
  r.txt+="\n  help jq · help jsonpath\n  k explain pod.status.phase\n  k get pods -o json | jq -r '.items[].metadata.name'\n  k get pods -o jsonpath='{.items[*].metadata.name}'";
  if(ST.lesson==='pods')r.txt+='\n  help pods · '+(LANG==='pt'?'Exercício de arquivos e filtros':'File and filter exercise');
  const mission=practice?.snapshot();
  if(mission)r.txt+='\n\n'+(LANG==='pt'?'Deployment local · 0 a 12 réplicas · Restaurar cena preserva arquivos':
    'Local Deployment · 0 to 12 replicas · Restore scene keeps files')+
    '\n  k edit deploy/api\n  k get deploy api -o yaml > api.yaml\n  vim api.yaml\n  k scale deploy/api --replicas='+mission.goal+
    '\n  k get pods\n  k get deploy api -o yaml | diff -u api.yaml -\n  k set image deploy/api api=loja/api:2\n  k rollout history deploy/api\n  k rollout undo deploy/api\n  k apply -f api.yaml';
  return r;
 }
 return workspace.execute(raw,LANG);
}
function single(line,parsed=false){const s=ST,so=s.so;let raw=line.trim().replace(/^(sudo\s+)?k(?=\s|$)/,'$1kubectl').replace(/\|\s*k(?=\s)/g,'| kubectl');if(!raw)return{txt:''};
 const parts=parsed?[raw]:raw.split(/\s*\|\s*/);let cmd=parts[0];
 if(!read){
  const example=window.K8STERM_DATA.practice?.(s,raw,LANG);
  if(example!=null)return {txt:example};
  if(parts.length>1){
   const source=window.K8STERM_DATA.practice?.(s,cmd,LANG);
   if(source!=null)return pipe({txt:source},parts);
  }
  if(so.examples&&Object.hasOwn(so.examples,raw))return {txt:so.examples[raw]};
  if(so.examples&&Object.hasOwn(so.examples,cmd))return pipe({txt:so.examples[cmd]},parts);
 }
 // exact overrides
 for(const[re,txt]of(so.out||[])){if(re.test(cmd)&&txt!==null){if(typeof txt==='string'&&txt.startsWith('@describe:')){const p=s.pods.find(x=>x.name===txt.slice(10))||s.pods.find(x=>/relatorios/.test(x.name));return pipe({txt:describePod(s,p),hi:[p]},parts)}return pipe({txt},parts)}}
 if(read&&['help','kubectl help','?','kubectl --help'].includes(cmd))return {txt:window.K8SCOMPLETE?.commands(s).join('\n')||T[LANG].help};
 if(cmd==='help'||cmd==='kubectl help'||cmd==='?')return{txt:T[LANG].help+(so.chips?'\n'+T[LANG].try+'\n  '+suggest(s,CTX?.cmd).join('\n  '):'')};
 if(cmd==='clear')return{clear:1};
 if(cmd==='history')return{txt:HIST.map((h,i)=>String(i+1).padStart(4)+'  '+h).join('\n')};
 if(read&&!cmd.startsWith('kubectl ')){
  const response=caseQuery(s,cmd,{rest:[cmd],kv:{}},[]);
  if(response)return pipe(response,parts);
 }
 if(read&&!cmd.startsWith('kubectl '))return {err:1,txt:T[LANG].unknownCmd(cmd)};
 const sh=read?null:shellCmd(s,cmd);if(sh)return pipe(sh,parts);
 const fc=read?null:fileCmd(s,cmd);if(fc)return pipe(fc,parts);
 const argv=tok(cmd);if(argv[0]==='k')argv[0]='kubectl';
 if(argv[0]==='kubectl'){const lead=[];while(argv[1]&&/^-/.test(argv[1])){const a=argv.splice(1,1)[0];lead.push(a);if((a==='-n'||a==='--namespace'||a==='--context')&&argv[1])lead.push(argv.splice(1,1)[0])}argv.push(...lead)}
 if(argv[0]!=='kubectl'){if(/^(alias|export|source|complete)\b/.test(argv[0]))return{txt:''};return{txt:`bash: ${argv[0]}: command not found\n`+T[LANG].unknownCmd(argv[0]),err:1}}
 if(so.apiDown)return{txt:'The connection to the server 192.168.1.10:6443 was refused - did you specify the right host or port?',err:1,hiE:['api','kc']};
 const verb=argv[1],f=parseArgs(argv.slice(1));
 if(!read&&['get','describe','logs'].includes(verb)){
  const missing=[f.ns,f.o,f.l,f.c,...Object.values(f.kv)].some(v=>v===undefined||v===''||typeof v==='string'&&v.startsWith('-'));
  if(missing)return {err:1,txt:LANG==='pt'?'Falta o valor de uma opção. Use help.':'Missing option value. Use help.'};
  const flags=['no-headers','sort-by','field-selector','as','tail','since','context'];
  if(f.unknown||Object.keys(f.kv).some(key=>!flags.includes(key)))
   return {err:1,txt:LANG==='pt'?'Opção não simulada. Use help.':'Unsupported option. Use help.'};
 }
 if(!read&&verb==='create'&&f.kv.replicas!=null&&!/^(?:\d{1,2}|100)$/.test(f.kv.replicas))return {txt:'error: --replicas must be 0–100',err:1};
 if(read)return pipe(incidentQuery(s,verb,f,argv),parts);
 if(verb==='auth'&&f.rest[1]==='can-i'){
  const invalid=Object.keys(f.kv).find(key=>!['as','subresource'].includes(key));
  if(invalid||f.unknown)return {err:1,txt:LANG==='pt'?'Opção não simulada para auth can-i. Use help.':'Unsupported option for auth can-i. Use help.'};
  if(!f.rest[3]||f.ns===undefined||f.kv.as===''||f.kv.subresource==='')
   return {err:1,txt:LANG==='pt'?'Informe verbo, recurso e valores das opções. Ex.: k auth can-i get pods':'Provide verb, resource and option values. Example: k auth can-i get pods'};
 }
 let r=dispatch(s,verb,f,argv);
 // Comandos de exemplo da lição (caixa “Na prova”) que citam um recurso fora do diagrama: cria o recurso e roda de novo.
 if(r&&r.err&&so.fx){for(const[re,spec]of so.fx){if(re.test(cmd)){const added=fixture(s,spec);r=dispatch(s,verb,parseArgs(argv.slice(1)),argv);if(spec.tmp)unfix(s,added);break}}}
 return pipe(r,parts)}
function fixture(s,spec){const add=[];
 (spec.pods||(spec.pod?[spec.pod]:[])).forEach(o=>{const p=s.pods.find(x=>x.name===o.name&&!x.gone);if(p){const{containers,...rest}=o;if(containers)containers.forEach(c=>{if(!p.containers.includes(c))p.containers.push(c)});Object.assign(p,rest);return}
  const node=o.node||'node-1',q={name:o.name,lb:o.lb||o.name,ns:'default',node,ip:ipFor(o.name,node),owner:null,containers:[o.name],labels:{run:o.name},image:'loja/'+o.name+':1.0',status:'Running',ready:true,restarts:0,age:'2h',phase:'Running',...o};s.pods.push(q);add.push(['pods',q])});
 if(spec.deploy){const d=spec.deploy;if(!s.deps[d.name]){const rep=d.replicas||2;s.deps[d.name]={name:d.name,replicas:rep,ready:rep,labels:{app:d.name},image:d.image||'loja/'+d.name+':1.0'};const ns=s.nodes.filter(x=>x.ready&&x.name!=='controlplane');for(let i=0;i<rep;i++){const p=newPod(s,{kind:'Deployment',name:d.name},d.name,ns[i%ns.length].name);Object.assign(p,{status:'Running',ready:true,phase:'Running',age:'2h'});s.pods.push(p);add.push(['pods',p])}add.push(['deps',d.name])}}
 (spec.cms||[]).forEach(c=>{if(!s.cms.find(x=>x.name===c.name)){s.cms.push(c);add.push(['cms',c])}});
 if(spec.secret&&!s.secrets.find(x=>x.name===spec.secret.name)){const c={type:'Opaque',...spec.secret};s.secrets.push(c);add.push(['secrets',c])}
 if(spec.pvc&&!s.pvcs.find(x=>x.name===spec.pvc.name)){const c={status:'Bound',cap:'10Gi',mode:'RWO',sc:'gp3',vol:'pvc-'+hs(spec.pvc.name,8)+'-'+hs(spec.pvc.name+'x',4),...spec.pvc};s.pvcs.push(c);add.push(['pvcs',c])}
 if(spec.svc&&!s.svcs.find(x=>x.name===spec.svc.name)){const c={ns:'default',type:'ClusterIP',ip:'10.96.'+(40+hn(spec.svc.name,200))+'.'+(10+hn(spec.svc.name+'i',200)),port:'80/TCP',age:'2h',selector:{app:spec.svc.name},...spec.svc};s.svcs.push(c);add.push(['svcs',c])}
 (spec.nps||[]).forEach(n=>{if(!s.netpols.find(x=>x.name===n.name&&x.ns===n.ns)){s.netpols.push(n);add.push(['netpols',n])}});
 return add}
function unfix(s,added){added.forEach(([k,o])=>{if(k==='deps')delete s.deps[o];else{const i=s[k].indexOf(o);if(i>=0)s[k].splice(i,1)}})}
function tok(s){const o=[];let cur='',q=null;for(let i=0;i<s.length;i++){const ch=s[i];if(q){if(q==='"'&&ch==='\\'&&(s[i+1]==='"'||s[i+1]==='\\'))cur+=s[++i];else if(ch===q)q=null;else cur+=ch}else if(ch==='"'||ch==="'")q=ch;else if(/\s/.test(ch)){if(cur){o.push(cur);cur=''}}else cur+=ch}if(cur)o.push(cur);return o}
function pipeCount(args){
 const count=args[1]==='-n'?args[2]:(args[1]||'10').replace(/^-(?:n)?/,'');
 return /^\d+$/.test(count)?Number(count):0;
}
function pipe(r,parts,track){if(!r||r.clear)return r;let txt=r.txt||'',rows=txt.split('\n').map((_,i)=>i);
 for(const p of parts.slice(1)){const a=Array.isArray(p)?p:tok(p);if(a[0]==='grep'){let A=0,B=0,pat=null;const fl=new Set();for(let i=1;i<a.length;i++){const x=a[i];let m=/^-([ABC])(\d*)$/.exec(x);if(m){const n=+(m[2]||a[++i]||0);if(m[1]!=='B')A=n;if(m[1]!=='A')B=n;continue}if(/^-[a-zA-Z]+$/.test(x)){[...x.slice(1)].forEach(c=>fl.add(c));continue}if(pat==null)pat=x}pat=pat||'';const inv=fl.has('v'),ic=fl.has('i');const needle=ic?pat.toLowerCase():pat;const ls=txt.split('\n');const keep=new Set();ls.forEach((l,i)=>{if((ic?l.toLowerCase():l).includes(needle)!==inv)for(let j=Math.max(0,i-B);j<=Math.min(ls.length-1,i+A);j++)keep.add(j)});rows=rows.filter((_,i)=>keep.has(i));txt=ls.filter((_,i)=>keep.has(i)).join('\n')}else if(a[0]==='base64'&&(a.includes('-d')||a.includes('--decode'))){rows=[];try{txt=atob(txt.trim())}catch(e){txt='base64: invalid input'}}else if(a[0]==='tail'){const n=pipeCount(a);rows=n?rows.slice(-n):[];txt=n?txt.split('\n').slice(-n).join('\n'):''}else if(a[0]==='head'){const n=pipeCount(a);rows=rows.slice(0,n);txt=txt.split('\n').slice(0,n).join('\n')}else if(a[0]==='wc'&&a.includes('-l')){rows=[];txt=String(txt.split('\n').filter(Boolean).length)}else rows=[]}
 if(track)track(rows);
 if(read)r.observations=(r.observations||[]).filter(o=>rows.includes(o.row)).map(o=>({...o,row:rows.indexOf(o.row)}));
 return{...r,txt}}
function dispatch(s,verb,f,argv){
 try{return route(s,verb,f,argv)}catch(e){if(!e.jsonpath)throw e;return{err:1,txt:'error: '+e.message}}
}
function route(s,verb,f,argv){const one=f.rest[2];
 if(!verb)return{txt:'kubectl controls the Kubernetes cluster manager.\n\n'+T[LANG].help};
 if(verb==='get'){let k=f.rest[1]||'';if(k.includes('/')){const[a,b]=k.split('/');k=a;f.rest[1]=a;f.rest[2]=b}if(k.includes(',')){return{txt:k.split(',').map(x=>{f.rest[1]=x;return dispatch(s,'get',{...f,rest:[ 'get',x]},argv).txt}).join('\n\n')}}
  const R=RT[k];if(!k)return{txt:'You must specify the type of resource to get. Use "kubectl api-resources" for a complete list of supported resources.',err:1};
  if(!R)return{txt:`error: the server doesn't have a resource type "${k}"`,err:1};
  if(structured(f)&&!O.kinds.includes(R))
   return {err:1,txt:(LANG==='pt'?'# Este recurso ainda não tem JSON na simulação. Tente com: ':'# This resource has no JSON in the simulation yet. Try: ')+'pods, deploy, svc, nodes, ingress, pv, pvc, cm, secret, netpol, clusterrolebindings.'};
  const n=f.rest[2];let r;
  if(R==='pods'){r=getPods(s,{...f,rest:['get','pods',n].filter(Boolean)});if(f.w&&!r.err){const w=typeof s.so.watch==='function'?s.so.watch(s.pods):[];r.watch=[...w,T[LANG].watch]}}
  else if(R==='deployments')r=getDeps(s,f,n);else if(R==='replicasets')r=getRS(s,f,n);else if(R==='services')r=getSvc(s,f,n);else if(R==='endpoints')r=getEp(s,f,n);else if(R==='endpointslices')r=getEps(s,f,n);else if(R==='nodes')r=getNodes(s,f,n);else if(R==='ingress')r=getIng(s,f);else if(R==='daemonsets')r=getDS(s,f);else if(R==='statefulsets')r=getSTS(s);else if(R==='jobs')r=getJobs(s);else if(R==='cronjobs')r=getCJ(s);else if(R==='pvc')r=getPVC(s,f,n);else if(R==='events')r=getEvents(s);else if(R==='all')r=getAll(s,f);
  else if(R==='leases')r=f.ns!=='kube-node-lease'?{txt:`No resources found in ${f.ns||'default'} namespace.\n# ${LANG==='pt'?'Dica: os leases dos nodes ficam no namespace kube-node-lease (-n kube-node-lease)':'Tip: node leases live in the kube-node-lease namespace (-n kube-node-lease)'}`}:{txt:table(s.nodes.map(n=>[n.name,n.name,n.ready?'30d':'30d']),['NAME','HOLDER','AGE'])+`\n# ${LANG==='pt'?'Cada kubelet renova o seu lease a cada 10 s. Veja: kubectl get lease node-1 -n kube-node-lease -o yaml':'Each kubelet renews its lease every 10 s. See: kubectl get lease node-1 -n kube-node-lease -o yaml'}`,hiE:s.nodes.map(n=>n.eid).filter(Boolean)};
  else if(R==='namespaces'){let L=[['default','Active','30d','kubernetes.io/metadata.name=default'],['kube-node-lease','Active','30d','kubernetes.io/metadata.name=kube-node-lease'],['kube-public','Active','30d','kubernetes.io/metadata.name=kube-public'],['kube-system','Active','30d','kubernetes.io/metadata.name=kube-system'],...(s.so.nsList||[]).map(x=>[x[0],'Active','2d',x[1]||'kubernetes.io/metadata.name='+x[0]])];if(n)L=L.filter(x=>x[0]===n);if(!L.length)r=err404('namespaces',n);else if(structured(f))r=structuredResult('namespaces',f,sortRows('namespaces',f,L));else r={txt:table(L.map(x=>f.labels?x:x.slice(0,3)),['NAME','STATUS','AGE',...(f.labels?['LABELS']:[])])}}
  else if(R==='pv')r=getPV(s,f,n);else if(R==='storageclasses')r=getSC(s,f);else if(R==='configmaps')r=getCM(s,f,n);else if(R==='secrets')r=getSecret(s,f,n);else if(R==='networkpolicies')r=getNetpol(s,f,n);else if(/^(gateways|gatewayclasses|httproutes)$/.test(R))r=getGW(s,R);
  if(!read&&O?.isRbac(R))r=getRbac(s,f,R,n);
  if(R==='deployments'&&f.o==='yaml'&&!r.err&&practice&&(!n||n==='api')&&!f.all&&(!f.ns||f.ns==='default'))
   return {txt:practice.manifest()};
  if(R==='deployments'&&f.o==='yaml'&&!r.err){const t=fileOf(s.lesson,'deployment.yaml');if(t&&(!n||t.split(/\r?\n/).some(line=>line.trim()==='name: '+n)))r={txt:t+`\nstatus:\n  replicas: ${(s.deps[n]||Object.values(s.deps)[0]||{replicas:3}).replicas}\n  readyReplicas: ${(s.deps[n]||Object.values(s.deps)[0]||{ready:3}).ready}`}}
  if(r&&f.o==='yaml'&&!/^(pods|configmaps|secrets|deployments)$/.test(R)&&!r.err)r={...r,txt:`# (${LANG==='pt'?'simulado: YAML completo só para pods':'simulated: full YAML only for pods'})\n`+r.txt};
  return r||{err:1,txt:T[LANG].unknownCmd('get '+k)}}
 if(verb==='describe'){let k=f.rest[1]||'',n=f.rest[2];if(k.includes('/')){[k,n]=k.split('/')}const R=RT[k];if(!R)return{txt:`error: the server doesn't have a resource type "${k}"`,err:1};
  if(R==='pods'){if(!n){const L=s.pods.filter(p=>!p.gone);return{txt:L.map(p=>describePod(s,p)).join('\n\n\n'),hi:L}}const p=s.pods.find(x=>x.name===n&&!x.gone)||sysPods(s).find(x=>x.name===n);if(!p)return err404('pods',n);if(p.sys)return{txt:`Name:             ${p.name}\nNamespace:        kube-system\nNode:             controlplane/192.168.1.10\nStatus:           Running\nControlled By:    Node/controlplane\nEvents:           <none>`};return{txt:describePod(s,p),hi:[p]}}
  if(R==='nodes'){const L=n?s.nodes.filter(x=>x.name===n):s.nodes;if(!L.length)return err404('nodes',n);return{txt:L.map(x=>describeNode(s,x)).join('\n\n\n'),hiE:L.map(x=>x.eid).filter(Boolean)}}
  if(R==='deployments'){const d=n?s.deps[n]:Object.values(s.deps)[0];if(!d)return err404('deployments.apps',n||'');return{txt:describeDep(s,d),hi:s.pods.filter(p=>p.owner?.name===d.name)}}
  if(R==='services'){const sv=s.svcs.find(x=>(n?x.name===n:x.selector)&&(x.ns||'default')===(f.ns||'default'));if(!sv)return err404('services',n||'');const observations=[];
   return{txt:describeSvc(s,sv,observations),observations,hiE:[sv.eid].filter(Boolean),hi:sv.selector?epsOf(s,sv):[]}}
  if(R==='endpoints'){return getEp(s,f,n)}
  if(R==='configmaps'){const c=s.cms.find(x=>x.name===n)||(!n&&s.cms[0]);if(!c)return err404('configmaps',n||'');return{txt:describeCM(s,c),hiE:[c.eid]}}
  if(R==='secrets'){const c=s.secrets.find(x=>x.name===n)||(!n&&s.secrets[0]);if(!c)return err404('secrets',n||'');return{txt:describeSecret(s,c),hiE:[c.eid]}}
  if(R==='pvc'){const c=s.pvcs.find(x=>x.name===n)||(!n&&s.pvcs[0]);if(!c)return err404('persistentvolumeclaims',n||'');return{txt:describePVC(s,c),hiE:[c.eid]}}
  if(R==='pv'){const c=pvList(s).find(x=>x.name===n)||(!n&&pvList(s)[0]);if(!c)return err404('persistentvolumes',n||'');return{txt:describePV(s,c),hiE:[c.eid].filter(Boolean)}}
  if(R==='networkpolicies'){const L=s.netpols.filter(x=>(!f.ns||x.ns===f.ns)&&(!n||x.name===n));if(!L.length)return err404('networkpolicies.networking.k8s.io',n||'');return{txt:L.map(x=>describeNP(s,x)).join('\n\n'),hiE:['pol']}}
  if(R==='storageclasses'){const c=s.scs[0];if(!c)return err404('storageclasses.storage.k8s.io',n||'');return{txt:`Name:                  ${c.name}\nIsDefaultClass:        Yes\nProvisioner:           ${c.prov}\nParameters:            type=gp3\nAllowVolumeExpansion:  ${c.exp?'True':'False'}\nReclaimPolicy:         ${c.reclaim}\nVolumeBindingMode:     ${c.bind}\nEvents:                <none>`,hiE:[c.eid]}}
  return{txt:`# (${LANG==='pt'?'simulado: describe disponível para pod, node, deploy e svc':'simulated: describe is available for pod, node, deploy and svc'})`}}
 if(verb==='logs'&&f.l){if(/kube-dns/.test(f.l))return{txt:s.so.dnsDown?`.:53\n[INFO] plugin/reload: Running configuration SHA512 = 1b226df79860026c6a52e67daa10d7f0d57ec5b023288ec00c5e05f93523c894\nCoreDNS-1.11.3\nlinux/amd64, go1.21.11, a6338e9\n[FATAL] plugin/loop: Loop (127.0.0.1:47128 -> :53) detected for zone ".", see https://coredns.io/plugins/loop#troubleshooting. Query: "HINFO 5577006791947779410.8674665223082153551."`:`.:53\n[INFO] plugin/reload: Running configuration SHA512 = 1b226df79860026c6a52e67daa10d7f0d57ec5b023288ec00c5e05f93523c894\nCoreDNS-1.11.3\nlinux/amd64, go1.21.11, a6338e9`,hiE:['dns']};const L=s.pods.filter(p=>!p.gone&&matchSel(p.labels,f.l));if(!L.length)return{txt:'No resources found in default namespace.'};return{txt:L.map(p=>logsOf(s,p,f).txt).join('\n'),hi:L}}
 if(verb==='logs'){let n=f.rest[1];if(!n)return{txt:'error: expected \'logs [-f] [-p] (POD | TYPE/NAME) [-c CONTAINER]\'.',err:1};n=n.replace(/^(pod|pods|po)\//,'');
  if(/^(deploy|deployment)\//.test(n)){const d=n.split('/')[1];const p=s.pods.find(x=>x.owner?.name===d&&!x.gone);if(!p)return err404('deployments.apps',d);n=p.name;}
  const p=s.pods.find(x=>x.name===n&&!x.gone);if(!p)return err404('pods',n);const r=logsOf(s,p,f);return{...r,hi:[p]}}
 if(verb==='run'&&argv.includes('--')){const cmd=argv.slice(argv.indexOf('--')+1);const n=f.rest[1]||'t';if(cmd[0]==='nslookup'){const r=dnsLookup(s,cmd[1]||'');return{...r,txt:r.txt+(argv.includes('--rm')?`pod "${n}" deleted`+(r.err?`\npod default/${n} terminated (Error)`:''):'')}}if(/^(wget|curl|nc)$/.test(cmd[0])){const r=netTest(s,{ns:f.ns||'default',lb:n,name:n},cmd);return{...r,txt:r.txt+(argv.includes('--rm')?`\npod "${n}" deleted`:'')}}}
 if(verb==='run'){const n=f.rest[1];const img=f.kv.image;if(!n||!img)return{txt:'error: required flag(s) "image" not set',err:1};if(f.dry&&f.o==='yaml')return{txt:dryYaml('pod',n,img,f)};if(f.dry)return{txt:`pod/${n} created (dry run)`};
  s.pods.push({name:n,lb:n,ns:'default',node:'node-1',ip:ipFor(n,'node-1'),owner:null,containers:[n],labels:{run:n},image:img,status:'ContainerCreating',ready:false,restarts:0,age:'1s',phase:'Pending'});setTimeout(()=>{const p=s.pods.find(x=>x.name===n);if(p){p.status=f.kv.restart==='Never'?'Completed':'Running';p.ready=f.kv.restart!=='Never';p.age='12s';p.phase='Running'}},3500);return{txt:`pod/${n} created`}}
 if(verb==='create'){const k=f.rest[1],n=f.rest[2];if(!k)return{txt:'error: must specify one of -f and -k',err:1};
  const kind=({deployment:'deployment',deploy:'deployment',job:'job',cronjob:'cronjob',cj:'cronjob',namespace:'namespace',ns:'namespace',configmap:'configmap',cm:'configmap',secret:'secret',serviceaccount:'serviceaccount',sa:'serviceaccount',role:'role',rolebinding:'rolebinding',clusterrole:'clusterrole',clusterrolebinding:'clusterrolebinding',service:'service',svc:'service',ingress:'ingress',ing:'ingress'})[k];
  if(!kind)return{txt:`error: unknown command "${k}" for "kubectl create"`,err:1};
  if(f.dry&&f.o==='yaml')return{txt:dryYaml(kind,kind==='secret'||kind==='service'?f.rest[3]||n:n,f.kv.image||'nginx',f)};
  const nm=kind==='secret'||kind==='service'?f.rest[3]:n;
  if((kind==='configmap'||kind==='secret')&&nm&&!f.dry){const lit=[];argv.forEach((a,i)=>{let v=null;if(/^--from-literal=/.test(a))v=a.slice(15);else if(a==='--from-literal')v=argv[i+1];if(v!=null){const j=v.indexOf('=');if(j>0)lit.push([v.slice(0,j),v.slice(j+1)])}let fl=null;if(/^--from-file=/.test(a))fl=a.slice(12);else if(a==='--from-file')fl=argv[i+1];if(fl){const kf=fl.includes('=')?fl.split('=')[0]:fl.split('/').pop();const t=fileOf(s.lesson,(fl.split('=').pop()).replace(/^\.\//,''));lit.push([kf,t!=null?t:'(conteúdo de '+fl+')'])}});
   const L=kind==='secret'?s.secrets:s.cms,ex=L.find(x=>x.name===nm);if(ex&&!ex.eid)return{txt:`error: failed to create ${kind}: ${kind}s "${nm}" already exists`,err:1};
   // o diagrama do passo já mostra o recurso criado por este comando: responde “created” sem duplicar
   if(!ex)L.push(kind==='secret'?{name:nm,type:f.rest[2]==='tls'?'kubernetes.io/tls':f.rest[2]==='docker-registry'?'kubernetes.io/dockerconfigjson':'Opaque',data:Object.fromEntries(lit.map(([k,v])=>[k,btoa(unescape(encodeURIComponent(v)))])),age:'5s'}:{name:nm,data:Object.fromEntries(lit),age:'5s'})}
  const api={deployment:'deployment.apps',job:'job.batch',cronjob:'cronjob.batch',namespace:'namespace',configmap:'configmap',secret:'secret',serviceaccount:'serviceaccount',role:'role.rbac.authorization.k8s.io',rolebinding:'rolebinding.rbac.authorization.k8s.io',clusterrole:'clusterrole.rbac.authorization.k8s.io',clusterrolebinding:'clusterrolebinding.rbac.authorization.k8s.io',service:'service',ingress:'ingress.networking.k8s.io'}[kind];
  if(kind==='deployment'&&nm&&!s.deps[nm]){const img=f.kv.image||'nginx';const rep=+(f.kv.replicas||1);s.deps[nm]={name:nm,replicas:rep,ready:0,labels:{app:nm},image:img};const nodes=s.nodes.filter(x=>x.ready&&x.name!=='controlplane');for(let i=0;i<rep;i++){const p=newPod(s,{kind:'Deployment',name:nm},nm,nodes[i%nodes.length].name);p.image=img;s.pods.push(p);setTimeout(()=>{p.status='Running';p.ready=true;p.age='10s';p.phase='Running';s.deps[nm].ready++},3500)}}
  return{txt:`${api}/${nm||'x'} created${f.dry?' (dry run)':''}`}}
 if(verb==='apply'){const fn=f.kv.f||'';const n=fn.replace(/\.ya?ml$/,'').split('/').pop();return{txt:/deploy/.test(fn)?'deployment.apps/api configured':/svc|service/.test(fn)?'service/'+(n.replace(/-?(svc|service)/,'')||'api')+' configured':/pod/.test(fn)?`pod/${n} created`:fn?`${n.includes('-')?n.split('-').pop():'configmap'}/${n} configured`:'error: must specify one of -f and -k'}}
 if(verb==='expose'){const t=f.rest[1],n=f.rest[2]||(t||'').split('/')[1];return{txt:`service/${f.kv.name||n} exposed`}}
 if(verb==='scale')return scale(s,f);
 if(verb==='delete')return del(s,f);
 if(verb==='patch'||verb==='label'||verb==='annotate'){const t=f.rest[1]||'',n=f.rest[2]||t.split('/')[1];const k0=(t.split('/')[0]||'');const k=({svc:'service',service:'service',deploy:'deployment.apps',deployment:'deployment.apps',po:'pod',pod:'pod',ns:'namespace',namespace:'namespace',pv:'persistentvolume',pvc:'persistentvolumeclaim',cm:'configmap',configmap:'configmap',node:'node',no:'node',secret:'secret'})[k0]||k0;return{txt:`${k}/${n} ${verb==='patch'?'patched':verb==='label'?'labeled':'annotated'}`}}
 if(verb==='set'&&/^(env|resources|serviceaccount|sa)$/.test(f.rest[1]||'')){const sub=f.rest[1],t=f.rest[2]||'';const m=/^(deploy|deployment|deployments)\/(.+)$/.exec(t);const n=m?m[2]:/^(deploy|deployment)$/.test(t)?f.rest[3]:null;
  if(!n)return{txt:`error: you must specify resources by --filename when --local is set.\nExample resource specifications include:\n   '-f rsrc.yaml'\n   '--filename=rsrc.json'`,err:1};
  if(Object.keys(s.deps).length&&!s.deps[n])return err404('deployments.apps',n);
  const fr=(argv.find(a=>/^--from=/.test(a))||'').slice(7)||(argv.includes('--from')?argv[argv.indexOf('--from')+1]:'');if(fr){const[fk,fn]=fr.split('/');const L=/^(secret|secrets)$/.test(fk)?s.secrets:s.cms;if(fn&&!L.find(x=>x.name===fn))return err404(/^secret/.test(fk)?'secrets':'configmaps',fn)}
  return{txt:`deployment.apps/${n} ${sub==='env'?'env':sub==='resources'?'resource requirements':'serviceaccount'} updated`}}
 if(verb==='port-forward'){const t=f.rest[1]||'';const ports=f.rest.slice(2);if(!t||!ports.length)return{txt:'error: TYPE/NAME and list of ports are required for port-forward',err:1};
  const[k0,n0]=t.includes('/')?t.split('/'):['pod',t];const svc=/^(svc|service|services)$/.test(k0);
  if(svc&&!s.svcs.find(x=>x.name===n0))return err404('services',n0);if(!svc&&/^(pod|pods|po)$/.test(k0)&&!s.pods.find(x=>x.name===n0&&!x.gone))return err404('pods',n0);
  return{txt:ports.map(pp=>{const[a,b]=pp.split(':');return`Forwarding from 127.0.0.1:${a} -> ${b||a}\nForwarding from [::1]:${a} -> ${b||a}`}).join('\n'),note:LANG==='pt'?'# (simulado: no seu terminal o comando fica rodando até Ctrl+C; abra outro terminal e use curl localhost:'+ports[0].split(':')[0]+')':'# (simulated: in your terminal the command keeps running until Ctrl+C; open another terminal and use curl localhost:'+ports[0].split(':')[0]+')'}}
 if(verb==='set'&&f.rest[1]==='image'){const t=f.rest[2]||'';return{txt:`${t.replace(/^deploy\//,'deployment.apps/').replace(/^deployment\//,'deployment.apps/')} image updated`}}
 if(verb==='rollout'){const sub=f.rest[1],t=(f.rest[2]||'').replace(/^deploy(ment)?\//,''),n=f.rest[3]||t;const d=s.deps[n];if(!d)return err404('deployments.apps',n);
  if(sub==='status'){
   // Mesma ordem de checagem e mesmas frases do kubectl (polymorphichelpers/rollout_status.go).
   if(s.so.deadline)return{txt:`error: deployment "${n}" exceeded its progress deadline`,err:1};
   const x=depStatus(s,d),wait=`Waiting for deployment "${n}" rollout to finish: `;
   return{txt:x.updated<d.replicas?wait+`${x.updated} out of ${d.replicas} new replicas have been updated...`:x.total>x.updated?wait+`${x.total-x.updated} old replicas are pending termination...`:
    x.ready<x.updated?wait+`${x.ready} of ${x.updated} updated replicas are available...`:`deployment "${n}" successfully rolled out`};
  }
  const revisions=d.revs?Object.values(d.revs).map(r=>r[0]).sort((a,b)=>a-b):[1,2];
  if(sub==='history')return{txt:`deployment.apps/${n}\nREVISION  CHANGE-CAUSE\n`+revisions.map(r=>String(r).padEnd(10)+'<none>').join('\n')};
  if(sub==='undo'&&d.revs){
   const to=Number(f.kv['to-revision']||0);
   if(!to&&revisions.length<2)return{txt:`error: no rollout history found for deployment "${n}"`,err:1};
   if(to&&!revisions.includes(to))return{txt:`error: unable to find specified revision ${to} in history`,err:1};
   if(to===revisions.at(-1))return{txt:`deployment.apps/${n} skipped rollback (current template already matches revision ${to})`};
  }
  if(sub==='undo')return{txt:`deployment.apps/${n} rolled back`};if(sub==='restart')return{txt:`deployment.apps/${n} restarted`};if(sub==='pause')return{txt:`deployment.apps/${n} paused`};if(sub==='resume')return{txt:`deployment.apps/${n} resumed`};
  return{txt:'error: unknown rollout subcommand',err:1}}
 if(verb==='top')return top(s,f);
 if(verb==='edit')return{txt:'Edit cancelled, no changes made.',note:LANG==='pt'?'# Por ser uma simulação, não dá para editar recursos aqui. Use kubectl get <recurso> -o yaml para ver o conteúdo.':'# Since this is a simulation, resources can’t be edited here. Use kubectl get <resource> -o yaml to view the content.'};
 if(verb==='explain')return window.K8SQuery.explain(f.rest[1]||'pods',LANG);

 if(verb==='auth')return canI(s,f);
 if(verb==='version')return{txt:`Client Version: ${REFV}\nServer Version: ${REFV}`};
 if(verb==='cluster-info')return{txt:'Kubernetes control plane is running at https://192.168.1.10:6443\nCoreDNS is running at https://192.168.1.10:6443/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy'};
 if(verb==='config')return{txt:/current-context/.test(argv.join(' '))?'kubernetes-admin@kubernetes':table([['*','kubernetes-admin@kubernetes','kubernetes','kubernetes-admin','']],['CURRENT','NAME','CLUSTER','AUTHINFO','NAMESPACE'])};
 if(verb==='api-resources')return{txt:table([['pods','po','v1','true','Pod'],['services','svc','v1','true','Service'],['deployments','deploy','apps/v1','true','Deployment'],['daemonsets','ds','apps/v1','true','DaemonSet'],['statefulsets','sts','apps/v1','true','StatefulSet'],['jobs','','batch/v1','true','Job'],['cronjobs','cj','batch/v1','true','CronJob'],['ingresses','ing','networking.k8s.io/v1','true','Ingress'],['nodes','no','v1','false','Node']],['NAME','SHORTNAMES','APIVERSION','NAMESPACED','KIND'])};
 if(verb==='exec')return execCmd(s,f,argv);
 if(verb==='exec-old')return{txt:/env/.test(argv.join(' '))?'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin\nHOSTNAME='+(f.rest[1]||'pod'):`# ${LANG==='pt'?'(simulado: exec não abre shell aqui)':'(simulated: exec does not open a shell here)'}`};
 if(verb==='taint'){const k=f.rest[1],n=f.rest[2];if(!/^(node|nodes|no)$/.test(k||''))return{txt:'error: at least one taint update is required',err:1};const nd=s.nodes.find(x=>x.name===n);if(!nd)return err404('nodes',n||'');const t=f.rest[3]||'';if(!t)return{txt:'error: at least one taint update is required',err:1};return{txt:`node/${n} ${/-$/.test(t)?'untainted':'tainted'}`,hiE:[nd.eid].filter(Boolean)}}
 if(verb==='cordon'||verb==='uncordon'||verb==='drain'){const n=f.rest[1];const nd=s.nodes.find(x=>x.name===n);if(!nd)return err404('nodes',n||'');return{txt:verb==='drain'?`node/${n} cordoned\nevicting pod default/${(s.pods.find(p=>p.node===n)||{name:'api'}).name}\nnode/${n} drained`:`node/${n} ${verb}ed`,hiE:[nd.eid].filter(Boolean)}}
 return{txt:`error: unknown command "${verb}" for "kubectl"\n\nDid you mean this?\n\tget\n\tdescribe\n\tlogs\n`+T[LANG].unknownVerb(verb),err:1}}

/* ---------- suggestions ---------- */
function suggest(s,cmd){const o=[];const add=c=>{if(c&&!o.includes(c))o.push(c)};
 const res=c=>c&&c.replace('$P0',(s.pods[0]||{}).name||'api').replace('$A2',(s.pods.find(p=>p.eid&&p.eid.includes('a2'))||{}).name||'api').replace(/\$E:(\w+)/g,(m,id)=>(s.pods.find(p=>p.eid&&p.eid.includes(id))||{}).name||id);
 if(s.so.chips)s.so.chips.forEach(c=>add(res(c)));
 if(cmd)add(cmd.replace(/^kubectl logs api-7d9/,'kubectl logs api-7d9'));
 {const m=/-f (\S+\.ya?ml)/.exec(cmd||'');if(m&&fileOf(s.lesson,m[1]))add('cat '+m[1])}
 if(s.so.apiDown)return o.slice(0,4);
 const bad=s.pods.find(p=>!p.gone&&p.status!=='Running'&&p.status!=='Completed')||s.pods.find(p=>!p.ready&&p.status==='Running');
 add('kubectl get pods'+(s.lesson==='pods'&&s.step>=6?' -o wide':''));
 if(bad){add('kubectl describe pod '+bad.name);if(bad.restarts)add(`kubectl logs ${bad.name} --previous`)}
 const sv=s.svcs.find(x=>x.selector);if(sv)add('kubectl get endpointslices -l kubernetes.io/service-name='+sv.name);
 if(s.nodes.some(n=>!n.ready))add('kubectl get nodes');
 if(Object.keys(s.deps).length&&o.length<4)add('kubectl get deploy');
 if(!bad&&s.pods[0]&&o.length<4)add('kubectl logs '+s.pods[0].name);
 return o.slice(0,4)}

// Pergunta sobre o assunto da lição, só quando a consulta tem resposta na cena.
function askOf(s){
 const ask=s.so.ask||ASK?.[s.lesson];
 if(!ask||s.so.apiDown||ask[3]&&!ask[3].includes(s.step+1))return null;
 const r=exec(ask[2]),rows=String(r.txt||'').split('\n');
 return r.err||!rows[0].trim()||/^No resources/.test(rows[0])||/custom-columns|\btop\b/.test(ask[2])&&rows.length<2?null:{text:ask[LANG==='pt'?0:1],cmd:ask[2]};
}

/* ---------- UI ---------- */
let root,out,inp,chipsEl,hiFn,lastKey='',busy=false,QUEUE=[],timer;
let pager=null;
function cancelOutput(){closeEditor?.();closeEditor=null;clearTimeout(timer);QUEUE=[];busy=false;pager=null;if(root)root.querySelector('.tpage').hidden=true;}
function pageMore(count){
 if(!pager)return;
 const {rows,finish}=pager,bar=root.querySelector('.tpage');
 const end=Math.min(rows.length,pager.pos+count);
 while(pager.pos<end)out.append(outputRow(rows[pager.pos++],''));
 out.scrollTop=out.scrollHeight;
 if(!count||end===rows.length){
  bar.hidden=true;pager=null;inp.focus({preventScroll:true});finish();return;
 }
 bar.hidden=false;
 bar.querySelector('span').textContent=end+' / '+rows.length;
 inp.scrollIntoView({block:'nearest'});
}
const statusPattern=/\b(?:(Running|Ready|Completed|Bound|Active|True|created|configured|exposed|scaled|patched|deleted|successfully rolled out)|(CrashLoopBackOff|ImagePullBackOff|ErrImagePull|OOMKilled|Error|NotReady|Failed|FailedScheduling|Unhealthy|BackOff|Warning|Unknown|refused|NotFound|FATAL|ERROR|Exited|Insufficient cpu)|(Pending|ContainerCreating|Terminating|Init:0\/1|WARN|Waiting|activating))\b/g;
function outputRow(text,cls=''){
 const row=document.createElement('div');
 row.className=cls;
 if(cls==='cm'){
  const prompt=document.createElement('b');
  prompt.textContent='$';
  row.append(prompt,' ',text);
 }else if(cls==='exercise'){
  if(!text.startsWith('$ '))row.textContent=text;
  else{
   const button=document.createElement('button');
   button.type='button';button.textContent=text;
   button.onclick=()=>{
    if(pager)return;
    resetHistoryCursor();inp.value=text.slice(2);inp.focus();
   };
   row.append(button);
  }
 }else if(cls==='json'&&/^\s*"[^"]+":/.test(text)){
  const key=document.createElement('span');
  key.textContent=text.slice(0,text.indexOf(':'));
  key.className=key.textContent.trim()==='"items"'?'ty':'json-key';
  row.append(key,text.slice(text.indexOf(':')));
 }else if(cls==='diff'){
  row.className=text.startsWith('+')?'tg':text.startsWith('-')?'tr':text.startsWith('@@')?'ty':'';
  row.textContent=text;
 }else if(cls==='nt'||cls==='sep'||!text){
  row.textContent=text||'\u00a0';
 }else{
  let start=0;
  for(const match of text.matchAll(statusPattern)){
   const token=document.createElement('i');
   token.className=match[1]?'tg':match[2]?'tr':'ty';
   token.textContent=match[0];
   row.append(text.slice(start,match.index),token);
   start=match.index+match[0].length;
  }
  row.append(text.slice(start));
 }
 return row;
}
function print(lines,cls,done){
 const arr=lines.split('\n');
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||arr.length>60){
  const batch=document.createDocumentFragment();
  for(const line of arr)batch.append(outputRow(line,cls));
  out.append(batch);
  out.scrollTop=out.scrollHeight;
  done?.();
  return;
 }
 let i=0;
 const dt=Math.max(6,Math.min(28,500/arr.length));
 function tick(){
  if(i>=arr.length){done?.();return}
  out.append(outputRow(arr[i++],cls));
  out.scrollTop=out.scrollHeight;
  timer=setTimeout(tick,dt);
 }
 tick();
}
let draft=null;
function resetHistoryCursor(){draft=null;HI=HIST.length;}
function run(line){if(busy){QUEUE.push(line);return}line=line.trim();if(!line)return;HIST.push(line);resetHistoryCursor();
 const commandRow=outputRow(line,'cm');
 out.append(commandRow);out.scrollTop=out.scrollHeight;
 let r;try{r=exec(line)}catch(e){r={txt:'error: '+e.message,err:1};console.error(e)}
 if(r&&r.clear){out.replaceChildren();return}
 if(r.guide)queryGuide?.open();
 queryGuide?.report(line,r,CTX?.cmd);
 busy=true;const fin=()=>{
  if(r.txt?.startsWith('{\n')&&commandRow.isConnected){
   out.scrollTop+=commandRow.getBoundingClientRect().top-out.getBoundingClientRect().top-6;
   out.scrollLeft=0;
  }
  busy=false;practice?.confirm(r.confirmation);if(r.hi||r.hiE)hiFn([...(r.hi||[]).flatMap(p=>p.eid||[]),...(r.hiE||[])]);if(QUEUE.length)run(QUEUE.shift())};
 const after=()=>{
  if(r.lesson){
   const row=document.createElement('div'),link=document.createElement('a');
   link.href='#'+r.lesson;link.textContent=LANG==='pt'?'Abrir a lição JSONPath na prática →':'Open the lesson JSONPath in practice →';
   row.className='tlink';row.append(link);out.append(row);out.scrollTop=out.scrollHeight;
  }
  if(r.note)print(r.note,'nt',fin);else fin()};
 const w=()=>{if(r.watch&&r.watch.length){let k=0;const nx=()=>{if(k>=r.watch.length){after();return}const l=r.watch[k++];timer=setTimeout(()=>print(l,/^#/.test(l)?'nt':'',nx),900)};nx()}else after()};
 if(r.editor){
  closeEditor=window.K8STermEditor(r.editor,LANG,result=>{
   closeEditor=null;
   out.append(outputRow(result.txt));out.scrollTop=out.scrollHeight;
   inp.focus({preventScroll:true});fin();
  });
  return;
 }
 if(r.page&&!r.err&&r.txt.split('\n').length>8){
  pager={rows:r.txt.split('\n'),pos:0,finish:w};pageMore(8);
 }else if(r.txt==='')w();else print(r.txt||'',r.err?'er':r.diff?'diff':r.exercise?'exercise':r.txt?.startsWith('{\n')?'json':'',w)}
function loadStep(c,interactive=false){
 clearTimeout(readyTimer);
 ST=derive(c);
 practice=window.K8SDeploymentPractice?.create(ST,{
  newPod,lang:()=>LANG,changed:interactive?refreshPractice:()=>{}
 });
 ST.editableApi=!!practice;
}
function refreshPractice(view){
 if(!view||!root)return;
 const pt=LANG==='pt';
 const status=root.querySelector('.tdisc span');
 const goal=pt?'Deixe api com '+view.goal+' réplicas prontas. Confira com get deploy ou get pods.':
  'Bring api to '+view.goal+' ready replicas. Verify with get deploy or get pods.';
 status.textContent=(pt?'Simulação local · ':'Local simulation · ')+(view.done?
  (pt?'✓ Missão concluída. Você verificou as réplicas prontas.':'✓ Mission complete. You verified the ready replicas.'):goal);
 root.querySelector('.tdisc').classList.toggle('verified',view.done);
 const summary=root.querySelector('.tscene');
 summary.hidden=!view.active;
 summary.textContent=view.active?'api · '+view.ready+'/'+view.count+(pt?' prontos':' ready')+' · '+view.image:'';
 const restore=root.querySelector('.trestore');
 restore.hidden=!view.active;
 restore.textContent=pt?'Restaurar cena':'Restore scene';
 if(!view.active)return;
 sceneView(view);
 clearTimeout(readyTimer);
 if(view.ready<view.count){
  const current=practice;
  readyTimer=setTimeout(()=>{if(current===practice)current.settle();},1200);
 }
}
function restoreScene(){
 if(!CTX)return;
 cancelOutput();
 loadStep(CTX,true);
 sceneView(null);
 drawChips(CTX);
 inp.value='';inp.focus({preventScroll:true});
}
function drawChips(c){
 ui();queryGuide?.update(ST);
 const view=practice?.snapshot();
 root.querySelector('.trestore').hidden=true;
 root.querySelector('.tscene').hidden=true;
 root.querySelector('.tdisc').classList.remove('verified');
 if(view)refreshPractice(view);
 const commands=suggest(ST,c.cmd);
 if(ST.lesson==='pods')commands.push('help pods');
 if(view){
  const examples=['k edit deploy/api','k scale deploy/api --replicas='+view.goal,'k get deploy api -o wide','k set image deploy/api api=loja/api:2.0'];
  for(const cmd of examples)if(!commands.includes(cmd))commands.push(cmd);
 }
 const chip=cmd=>{
  const button=document.createElement('button');
  button.type='button';button.dataset.c=cmd;button.textContent=cmd;
  return button;
 };
 const ask=askOf(ST),row=ask&&!commands.includes(ask.cmd)?document.createElement('p'):null;
 if(row){row.className='task-q';row.append(ask.text,' ',chip(ask.cmd));}
 chipsEl.replaceChildren(...commands.map(chip),...(row?[row]:[]));
}
function init(o){root=document.getElementById('term');if(!root)return;hiFn=o.hi;sceneView=o.scene;
 root.innerHTML=`<div class="thd"><span class="tdots"><i></i><i></i><i></i></span><b class="ttl"></b><em class="tsim"></em><button type="button" class="tclr"></button></div><p class="tdisc"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg><span></span></p><div class="tchips"><span class="ttry"></span><span class="tcl"></span></div><div class="tout" role="log" aria-live="polite"></div><label class="tin"><b>$</b><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="kubectl"></label>`;
 out=root.querySelector('.tout');inp=root.querySelector('input');chipsEl=root.querySelector('.tcl');
 root.querySelector('.thd').insertAdjacentHTML('beforeend','<button class="treset" type="button"></button>');
 root.querySelector('.tdisc').insertAdjacentHTML('beforeend','<button type="button" class="trestore" hidden></button>');
 root.querySelector('.tdisc').insertAdjacentHTML('afterend','<div class="tscene" role="status" hidden></div>');
 root.querySelector('.trestore').onclick=restoreScene;
 root.querySelector('.tin').insertAdjacentHTML('beforebegin','<div class="tpage" hidden><span role="status"></span><button type="button" data-lines="8"></button><button type="button" data-lines="1"></button><button type="button" data-lines="0"></button></div>');
 root.querySelector('.tpage').onclick=e=>{if(e.target.dataset.lines!=null)pageMore(Number(e.target.dataset.lines));};
 root.addEventListener('keydown',e=>{
 if(!pager||!(e.target===inp||e.target.closest('.tpage')))return;
 if(e.target!==inp&&(e.key==='Enter'||e.key===' '))return;
  const count={' ':8,Enter:1,q:0,Q:0,Escape:0}[e.key];
  if(count==null)return;
  e.preventDefault();e.stopImmediatePropagation();pageMore(count);
 },true);
 root.querySelector('.treset').onclick=()=>{
  if(!confirm(LANG==='pt'?'Apagar os arquivos da prática e o histórico desta lição?':'Clear practice files and history for this lesson?'))return;
  workspace.reset();HIST=[];resetHistoryCursor();inp.value='';out.replaceChildren();restoreScene();
 };
 const closeSuggestions=window.K8SCOMPLETE?.bind(inp,()=>ST,fragment=>workspace.names(fragment));
 queryGuide=window.K8SQueryGuide(root,inp,()=>LANG,cmd=>{
  if(pager)pageMore(0);
  resetHistoryCursor();closeSuggestions?.();
  inp.value=cmd;inp.focus();inp.setSelectionRange(cmd.length,cmd.length);
 },cmd=>exec(cmd));
 inp.addEventListener('input',resetHistoryCursor);
 inp.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.key==='Enter'){
   e.preventDefault();
   const v=inp.value;
   inp.value='';resetHistoryCursor();run(v);
  }else if(e.ctrlKey&&e.key==='r'){
   e.preventDefault();closeSuggestions?.();
   if(draft===null)draft=inp.value;
   for(let i=HI-1;i>=0;i--){
    if(!HIST[i].includes(draft))continue;
    HI=i;inp.value=HIST[i];break;
   }
  }else if(e.key==='ArrowUp'&&HI>0){
   e.preventDefault();
   if(draft===null)draft=inp.value;
   inp.value=HIST[--HI];
  }else if(e.key==='ArrowDown'&&draft!==null){
   e.preventDefault();
   if(HI<HIST.length-1)inp.value=HIST[++HI];
   else{inp.value=draft;resetHistoryCursor();}
  }else if(e.key==='Escape'&&draft!==null){
   inp.value=draft;resetHistoryCursor();
  }else if(e.key==='l'&&e.ctrlKey){out.replaceChildren();e.preventDefault()}
 });
 root.querySelector('.tclr').addEventListener('click',()=>{cancelOutput();out.replaceChildren();inp.focus()});
 chipsEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;inp.value='';run(b.dataset.c);inp.focus({preventScroll:true})});
 out.addEventListener('click',()=>{if(!getSelection().toString())inp.focus({preventScroll:true})})}
function ui(){const t=T[LANG];
 root.querySelector('.treset').textContent=LANG==='pt'?'reiniciar':'reset';
 const labels=LANG==='pt'?['Página · Espaço','Linha · Enter','Sair · Q']:['Page · Space','Line · Enter','Quit · Q'];
 root.querySelectorAll('.tpage button').forEach((b,i)=>b.textContent=labels[i]);
 root.querySelector('.ttl').textContent=t.title;root.querySelector('.tsim').textContent=t.sim;root.querySelector('.tsim').title=t.disc;root.querySelector('.tdisc span').textContent=t.disc;root.querySelector('.tclr').textContent=t.clear;root.querySelector('.ttry').textContent=t.try;inp.placeholder=t.ph}
function step(c){if(!root)return;queryGuide?.collapse();LANG=c.lang;const on=LESSONS.includes(c.lesson);root.hidden=!on;if(!on)return;ui();
 const key=c.lesson+'-'+c.step+'-'+LANG;
 const same=CTX?.lesson===c.lesson&&CTX.step===c.step;
 const newLesson=ST?.lesson!==c.lesson;
 cancelOutput();
 CTX=c;
 if(!same||!practice?.snapshot().active)loadStep(c,true);
 if(newLesson)out.replaceChildren();
 else if(key!==lastKey&&out.children.length)out.append(outputRow('── '+T[LANG].step+' '+(c.step+1)+' · '+c.title+' ──','sep'));
 lastKey=key;
 drawChips(c);
 resetHistoryCursor();inp.value=c.cmd||'';out.scrollTop=out.scrollHeight}
function runNow(cmd){if(!root||root.hidden)return;root.scrollIntoView({behavior:'smooth',block:'nearest'});inp.value='';run(cmd);inp.focus({preventScroll:true})}
if(read){
 let pending=null;
 function nextPage(n=8){
  if(!pending||n===0||read().revision!==pending.revision){pending=null;return null;}
  const {rows,start,observations}=pending;
  const end=Math.min(rows.length,start+(n===1?1:8));
  pending.start=end;
  if(end===rows.length)pending=null;
  return {txt:rows.slice(start,end).join('\n'),more:!!pending,position:end,total:rows.length,
   observations:observations.filter(o=>o.row>=start&&o.row<end).map(o=>({...o,row:o.row-start}))};
 }
 return {
  execute(line,lang='pt'){
   pending=null;
   ST=read();LANG=lang;HIST.push(line);
   const result={observations:[],...JSON.parse(JSON.stringify(exec(line)))};
   if(result.page&&result.txt.split('\n').length>8){
    pending={rows:result.txt.split('\n'),start:0,revision:ST.revision,observations:result.observations};
    return nextPage();
   }
   return result;
  },
  nextPage,names:fragment=>workspace?.names(fragment)||[],history:()=>HIST.slice()
 };
}
function leave(){
 queryGuide?.collapse();cancelOutput();clearTimeout(readyTimer);
 if(practice){practice=null;CTX=null;lastKey='';}
}
return {cancelOutput:leave,repaint:()=>{const view=practice?.snapshot();if(view?.active)sceneView(view);return !!view?.active;},createSession:terminal,targets:epsOf,init,step,run:runNow,has:id=>LESSONS.includes(id),T:()=>T[LANG],_exec:exec,_state:()=>ST,
 /* test hooks: build the simulated state without the DOM */
 _load:c=>{LANG=c.lang||'pt';loadStep(c);return ST},_practice:()=>practice,_lessons:()=>LESSONS.slice()};
}
window.K8STERM=terminal();
})();
