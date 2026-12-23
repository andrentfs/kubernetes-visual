/* Scene structure: language-neutral. Text lives in pt.js / en.js, keyed by lesson id and step index. */
window.buildScenes=function(H){
const{node,nodes,pod,blk,cp,users,kub,SV,ING,at,tl}=H;
const PP=(id,i,lx,ly,...r)=>{const p=pod(id,i,0,...r);p.x+=lx-1.4;p.y+=ly-1.3;return p};
const cpb=(hi,bad={},c)=>{const a=cp(hi,c);a.forEach(e=>{if(bad[e.id]){Object.assign(e,bad[e.id])}});return a};
const UR=at(-3,-13);
const srv3=(st={})=>[0,1,2].map(i=>node(i,{id:'v'+i,lb:tl('server')+'-'+(i+1),st:st[i]}));
const nd3=(st={})=>[0,1,2].map(i=>node(i,{id:'v'+i,st:st[i]}));
const bigNode=()=>({id:'bn',t:'slab',x:0,y:-1,w:13,d:9,th:12,c:'paper',lb:'node-2'});
const podSlab=(id,c,lb,st)=>({id,t:'slab',x:2.5,y:1,w:8.5,d:5.5,z:12,th:10,c,lb,st,lr:1});
const vol=(id,c)=>({id,t:'slab',x:3.3,y:4.9,w:6.9,d:1.1,z:22,th:5,c,lb:''});
const hpa=(st,b)=>blk('hpa',...at(-5,-6.1),'violet','HPA',{ic:'gauge',st,b:b?[b]:null});
const SVE=(b,m)=>SV(b,...at(9.3,-6.1),m);
const UE=n=>users(n,...at(9.3,-19));
const others=()=>[3,4,5].flatMap(k=>[pod('o0'+k,0,k,'other',tl('other')),pod('o1'+k,1,k,'other',tl('other'))]);
const UR6=()=>users(6,...at(16.9,-20));
const CF={api:(id,n,o={})=>pod(id,n,1,o.st||'ok','api',{b:o.b}),cm:v=>blk('cm',...at(4,-13),'yellow','ConfigMap',{s:2.1,h:30,ic:'log',b:v?[v,'ok']:null}),sec:b=>blk('sec',...at(18,-13),'yellow','Secret',{s:2.1,h:30,ic:'lock',b:b?[b]:null})};
const ST={PV:at(26,-6),PVC:at(9,-14),SC:at(25,-17),pv:(b,dyn,t)=>blk('pv',...ST.PV,dyn?'green':'blue','PV',{s:2.2,h:34,ic:'db',b:[b,t||'']}),pvc:b=>blk('pvc',...ST.PVC,'yellow','PVC',{s:2,h:28,ic:'link',b:[b,b==='Pending'?'':'ok']}),sc:b=>blk('sc',...ST.SC,'violet','StorageClass',{s:2.2,h:30,ic:'gauge',b:b?[b]:null})};
const SC={s:()=>blk('sch',...at(17,-16),'violet','scheduler',{s:2.1,h:32,ic:'cal'})};
const KA={n:(o={})=>[node(0,{lb:'controlplane'+(o[0]?' · '+o[0]:''),c:'violet'}),node(1,{lb:'worker-1'+(o[1]&&o[1]!=='new'?' · '+o[1]:''),st:o[1]==='new'?'new':'',c:o[1]==='drain'?'grey':undefined}),node(2,{lb:'worker-2',st:o[2]==='new'?'new':''})],
cp:(up,hi)=>[pod('ke',0,0,hi==='etcd'?'new':'v2','etcd',{ic:'db'}),pod('ka',0,2,'v2','apiserver',{ic:'api'}),pod('ks',0,3,'v2','sched',{ic:'cal'}),pod('kc2',0,5,'v2','ctrl-mgr',{ic:'loop'})]};
const KB=b=>blk('kc',...at(9.3,-15),'orange','kubectl',{s:2.1,h:32,ic:'term',b:b?[b]:null});
const NP={base:()=>[node(0,{id:'ns1',lb:'ns: loja'}),node(1,{id:'nsx',lb:'ns: teste'}),node(2,{id:'ns2',lb:'ns: dados'}),pod('w0',0,0,'web','web',{ic:'web'}),pod('w1',0,4,'web','web',{ic:'web'}),pod('db',2,1,'ok','db',{ic:'db'})],pol:b=>blk('pol',...at(30,-12),'violet','NetworkPolicy',{s:2.2,h:30,ic:'shield',b:b?[b]:null})};
const EX={kl:()=>pod('kl',1,1,'other','kubelet',{ic:'srv',z:12}),cri:()=>blk('cri',...at(30,-15),'orange','CRI · containerd',{s:2.1,h:30,ic:'box'}),cni:()=>blk('cni',...at(16,-20),'violet','CNI',{s:2,h:28,ic:'svc'}),csi:()=>blk('csi',...at(30,-3),'yellow','CSI',{s:2,h:28,ic:'db'})};
const KX=()=>blk('kc',...at(1,-25),'orange','kubectl',{s:2.1,h:32,ic:'term'});
const IM={stack:(n,st={},ox=0,pre='',min)=>{const names=min?['distroless','app','config']:['FROM node:22','WORKDIR /app','COPY package.json','RUN npm ci','COPY . .'],cols=['blue','paper','paper','orange','green'],p=pre?pre[0]:'';return names.slice(0,n).map((lb,i)=>({id:p+'L'+i,t:'slab',x:at(ox,-4)[0],y:at(ox,-4)[1],w:5.5,d:5.5,th:10,z:i*36,lr:1,c:st[i]==='new'?'green':st[i]==='distroless'?'blue':(cols[i]||'paper'),lb:i===n-1&&pre?pre+' · '+lb:lb,st:st[i]==='new'?'new':''}))}};
/* JSONPath: os pods da lição (a0, a1, w0 e um Pending) e as peças do caminho, com a peça da vez em verde. */
const JP={
 pods:(on=[])=>[pod('a0',0,1),pod('a1',1,1),pod('w0',2,1,'web','web'),{...pod('w1',2,1,'pend','web',{z:0,b:['Pending']}),x:at(38,-9)[0],y:at(38,-9)[1]}].map((p,i)=>on.includes(i)&&p.st!=='pend'?{...p,st:'hi'}:p),
 path:(parts,on,mid=16.9,dx=Math.min(11,39/parts.length))=>parts.map((lb,i)=>blk('j'+i,...at(mid+(i-(parts.length-1)/2)*dx,-15),i===on?'green':'paper',lb,{s:parts.length>4?2.2:2.9,h:parts.length>4?34:40,st:i===on?'hi':''}))};
const RB={API:at(17,-15),
base:(o={})=>{const r=[node(0,{id:'ns1',lb:'ns: loja'}),node(2,{id:'ns2',lb:'ns: financeiro'}),blk('apis',...RB.API,'violet','API server',{ic:'shield'}),
 pod('l0',0,0,o.sa?'new':'ok','api',o.sa?{b:['sa: loja-api','ok']}:{}),pod('l1',0,2,'web','secret',{ic:'lock'}),
 pod('f0',2,0,o.f0||'ok','api'),pod('f1',2,2,o.f1||'web','secret',{ic:'lock'})];
 if(o.role)r.push(pod('role',0,3,'v2','Role',{ic:'log',b:['get, list pods']}));
 if(o.rb)r.push(pod('rb',0,5,'new','Binding',{ic:'link'}));
 if(o.rbv)r.push(pod('rbv',0,4,'new','Binding',{ic:'link',b:['view @ loja']}));
 if(o.rbv2)r.push(pod('rbv2',2,4,'new','Binding',{ic:'link',b:['view @ financeiro']}));
 return r},
ana:b=>blk('ana',...at(-9,-20),'orange','ana',{s:1.9,h:30,ic:'user',b:b?[b,b==='cluster-admin'?'bad':'']:null}),
ci:b=>blk('ci',...at(-9,-2),'orange','ci-bot',{s:1.9,h:30,ic:'term',b:b?[b]:null}),
gates:()=>[blk('g1',...at(-1,-24),'paper',tl('authn'),{s:1.8,h:28,ic:'user',b:[tl('who')]}),blk('g2',...at(5.5,-21),'paper','RBAC',{s:1.8,h:28,ic:'lock',b:[tl('may')]}),blk('g3',...at(12,-18),'paper','admission',{s:1.8,h:28,ic:'shield',b:[tl('rules')]})]};
return {
intro:{min:9,lvl:'beg',mod:0,steps:[
{k:'contexto',s:()=>({e:[{...node(1,{id:'v0',lb:tl('server')}),w:10.5,d:7},users(4,...at(2,-7)),pod('a0',1,1,'plain',tl('store'),{ic:'srv'})],f:[['u','a0',2]]})},
{k:'problema',s:()=>({e:[{...node(1,{id:'v0',lb:tl('server')}),w:10.5,d:7},users(4,...at(2,-7)),PP('a0',1,2.2,1.6,'plain',tl('store'),{ic:'srv',b:[tl('version'),'bad']}),PP('a1',1,8.3,5.3,'plain','db',{ic:'db'})],f:[['u','a0',2],['a0','a1',2,'bad']]})},
{k:'solucao',cmd:'docker run -d -p 80:8080 loja/app:1.0',s:()=>({e:[{...node(1,{id:'v0',lb:tl('server')}),w:10.5,d:7},users(4,...at(2,-7)),PP('a0',1,2.2,1.6,'cont',tl('store'),{b:['loja/app:1.0']}),PP('a1',1,8.3,5.3,'cont','db',{ic:'db'})],f:[['u','a0',2],['a0','a1',1]]})},
{k:'conceito',s:()=>({e:[{...node(1,{id:'v0',lb:tl('server')}),w:10.5,d:7},users(4,...at(2,-7)),PP('w',1,1.6,1.5,'cont','web',{ic:'web'}),PP('a0',1,8.9,1.5,'cont','api'),PP('a1',1,1.6,5.5,'cont','db',{ic:'db'}),PP('q',1,8.9,5.5,'cont',tl('queue'))],f:[['u','w',2],['w','a0',1],['a0','a1',1]]})},
{k:'problema',s:()=>({e:[{...node(1,{id:'v0',lb:tl('server')}),w:10.5,d:7},users(9,...at(2,-7)),PP('w',1,1.6,1.5,'cont','web',{ic:'web',m:92}),PP('a0',1,8.9,1.5,'cont','api',{m:97}),PP('a1',1,1.6,5.5,'cont','db',{ic:'db'}),PP('q',1,8.9,5.5,'cont',tl('queue'))],f:[['u','w',4,'heavy'],['w','a0',2,'heavy'],['a0','a1',1],['u','w',1,'bad']]})},
{k:'problema',s:()=>({e:[{...node(1,{id:'v0',lb:tl('server'),st:'down'}),w:10.5,d:7},users(9,...at(2,-7)),PP('w',1,1.6,1.5,'dead','web'),PP('a0',1,8.9,1.5,'dead','api'),PP('a1',1,1.6,5.5,'dead','db'),PP('q',1,8.9,5.5,'dead',tl('queue'))],f:[['u','w',4,'bad']]})},
{k:'solucao',s:()=>({e:[...srv3(),users(9,...UR),pod('w',0,1,'cont','web',{ic:'web',m:45}),pod('a0',0,4,'cont','api'),pod('w2',1,1,'cont','web',{ic:'web',m:44}),pod('a2',1,4,'cont','api'),pod('a1',2,1,'cont','db',{ic:'db'}),pod('q',2,4,'cont',tl('queue'))],f:[['u','w2',2],['u','w',2]]})},
{k:'problema',s:()=>({e:[...srv3({0:'down'}),users(9,...UR),pod('w',0,1,'dead','web'),pod('a0',0,4,'dead','api'),pod('w2',1,1,'cont','web',{ic:'web',m:88,b:[tl('whoRestarts')]}),pod('a2',1,4,'cont','api',{b:[tl('whereRun')]}),pod('a1',2,1,'cont','db',{ic:'db',b:[tl('howUpdate')]}),pod('q',2,4,'cont',tl('queue'))],f:[['u','w2',3,'heavy'],['u','w',2,'bad']]})},
{k:'conceito',s:()=>({e:[...cp(),...nd3(),users(9,...UR),pod('w',0,1,'cont','web',{ic:'web'}),pod('a0',0,4,'cont','api'),pod('w2',1,1,'cont','web',{ic:'web'}),pod('a2',1,4,'cont','api'),pod('a1',2,1,'cont','db',{ic:'db'}),pod('q',2,4,'cont',tl('queue'))],l:[['cp','v0','d'],['cp','v1','d'],['cp','v2','d']],f:[['u','w2',2],['u','w',2]]})},
{k:'conceito',cmd:'kubectl apply -f loja.yaml',s:()=>({e:[...cpb(['ctrl'],{ctrl:{b:[tl('want2web'),'ok']}}),...nd3(),users(9,...UR),pod('w',0,1,'ok','web',{ic:'web'}),pod('a0',0,4),pod('w2',1,1,'ok','web',{ic:'web'}),pod('a2',1,4),pod('a1',2,1,'ok','db',{ic:'db'}),pod('q',2,4,'ok',tl('queue'))],l:[['ctrl','w','d'],['ctrl','w2','d']],f:[['u','w2',2],['u','w',2]]})},
{k:'resumo',s:()=>({e:[...cp(['api','etcd','sched','ctrl']),...nd3({0:'hi',1:'hi',2:'hi'}),users(9,...UR),pod('w',0,1,'ok','web',{ic:'web'}),pod('a0',0,4),pod('w2',1,1,'ok','web',{ic:'web'}),pod('a2',1,4),pod('a1',2,1,'ok','db',{ic:'db'}),pod('q',2,4,'ok',tl('queue'))],f:[['u','w2',2],['u','w',2]]})}
]},
cluster:{min:10,lvl:'beg',mod:0,steps:[
{k:'conceito',cmd:'kubectl get nodes',s:()=>({e:[...nodes(),pod('p0',0,1,'ok','web',{ic:'web'}),pod('p1',1,1),pod('p2',2,1,'ok','db',{ic:'db'})]})},
{k:'conceito',s:()=>({e:[...cp(),...nodes(),pod('p0',0,1,'ok','web',{ic:'web'}),pod('p1',1,1),pod('p2',2,1,'ok','db',{ic:'db'})],l:[['cp','n0','d'],['cp','n1','d'],['cp','n2','d']]})},
{k:'conceito',cmd:'kubectl get pods',s:()=>({e:[kub(),...cp(['api'])],f:[['kc','api',3]]})},
{k:'conceito',s:()=>({e:[kub(),...cpb(['api','etcd'],{etcd:{b:[tl('saved'),'ok']}})],f:[['kc','api',1],['api','etcd',3]]})},
{k:'conceito',cmd:'kubectl get pods -o wide',s:()=>({e:[...cp(['sched']),...nodes({1:{st:'hi'}}),pod('p1',1,1),pod('p0',0,1,'ok','web',{ic:'web'}),pod('p2',2,1,'ok','db',{ic:'db'}),pod('p3',1,3,'new','api',{b:[tl('score'),'ok']})],l:[['sched','p3']]})},
{k:'conceito',s:()=>({e:[...cpb(['ctrl'],{ctrl:{b:[tl('want4'),'ok']}}),...nodes(),pod('p1',1,1),pod('p0',0,1,'ok','web',{ic:'web'}),pod('p2',2,1,'ok','db',{ic:'db'}),pod('p3',1,3),pod('p4',0,3,'new'),pod('p5',2,3,'new')],l:[['ctrl','p4','d'],['ctrl','p5','d']]})},
{k:'conceito',cmd:'kubectl describe node node-1',s:()=>({e:[...cp(['api']),...nodes({0:{st:'hi'},1:{st:'hi'},2:{st:'hi'}}),pod('p0',0,1,'ok','web',{ic:'web'}),pod('p1',1,1),pod('p2',2,1,'ok','db',{ic:'db'}),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'}),pod('k2',2,3,'other','kubelet',{ic:'srv'})],f:[['k0','api',1],['k1','api',1],['k2','api',1],['k0','p0',2,'hc'],['k1','p1',2,'hc'],['k2','p2',2,'hc']]})},
{k:'conceito',s:()=>({e:[...nodes(),blk('reg',...at(16.9,-13),'yellow','registry',{ic:'box',b:['loja/api:1.0']}),pod('p0',0,1,'pend','api',{b:[tl('pulling')]}),pod('p1',1,1,'pend','api',{b:[tl('pulling')]}),pod('p2',2,1,'new','api')],f:[['reg','p0',2,'heavy'],['reg','p1',2,'heavy']]})},
{k:'conceito',s:()=>({e:[...nodes(),pod('w0',0,4,'web','web',{ic:'web',b:['10.1.0.3']}),pod('a0',1,0,'ok','api',{b:['10.1.1.4']}),pod('a1',2,0,'ok','api',{b:['10.1.2.7']}),pod('d0',1,5,'ok','db',{ic:'db'})],f:[['w0','a0',2],['w0','a1',2],['a0','d0',1],['a1','d0',1]]})},
{k:'tradeoff',s:()=>({e:[kub(),...cpb([],{api:{st:'dead',b:[tl('down'),'bad']}}),...nodes(),pod('w0',0,4,'web','web',{ic:'web'}),pod('a0',1,0),pod('a1',2,4)],f:[['kc','api',2,'bad'],['w0','a0',1],['w0','a1',1]]})},
{k:'resumo',s:()=>({e:[...cp(['api','etcd','sched','ctrl']),...nodes({0:{st:'hi'},1:{st:'hi'},2:{st:'hi'}}),pod('w0',0,1,'web','web',{ic:'web'}),pod('a0',1,1),pod('a1',2,1),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'}),pod('k2',2,3,'other','kubelet',{ic:'srv'})],l:[['api','k0'],['api','k1'],['api','k2']]})}
]},
pods:{min:11,lvl:'beg',mod:1,steps:[
{k:'conceito',cmd:'kubectl run api --image=loja/api:1.0',s:()=>({e:[bigNode(),podSlab('pd','blue','pod · 10.1.0.12'),blk('ca',4,3.6,'orange','api',{z:22,s:2.2,h:34,ic:'box'})]})},
{k:'conceito',s:()=>({e:[bigNode(),podSlab('pd','blue','pod · 10.1.0.12'),vol('vol','yellow'),blk('ca',4,3.6,'orange','api',{z:22,s:2.2,h:34,ic:'box'}),blk('cl',9.6,2.2,'violet','log',{z:22,s:2.2,h:34,ic:'log',b:['sidecar']})],f:[['ca','cl',2]]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('pw0',0,0,'web','web',{ic:'web',b:['× 3']}),pod('pw1',0,2,'web','web',{ic:'web'}),pod('pw2',0,4,'web','web',{ic:'web'}),pod('pdb',1,1,'ok','db',{ic:'db',b:['× 1']})],f:[['pw1','pdb',1],['pw2','pdb',1]]})},
{k:'problema',cmd:'kubectl get pods',s:()=>({e:[bigNode(),podSlab('pd','red','pod · Failed'),vol('vol','grey'),blk('ca',4,3.6,'orange','api',{z:22,s:2.2,h:34,st:'dead'}),blk('cl',9.6,2.2,'violet','log',{z:22,s:2.2,h:34,st:'dead'})]})},
{k:'conceito',s:()=>({e:[bigNode(),podSlab('pd2','green','pod · 10.1.0.47','new'),vol('vol2','yellow'),blk('ca2',4,3.6,'orange','api',{z:22,s:2.2,h:34,ic:'box'}),blk('cl2',9.6,2.2,'violet','log',{z:22,s:2.2,h:34,ic:'log'})],f:[['ca2','cl2',2]]})},
{k:'solucao',cmd:'kubectl apply -f deployment.yaml',s:()=>({e:[kub('replicas: 3'),...cp(['api','etcd'])],f:[['kc','api',2],['api','etcd',1]]})},
{k:'conceito',s:()=>({e:[...cp(['sched']),...nodes(),pod('a0',0,1,'new'),pod('a1',1,1,'new'),pod('a2',2,1,'new')],l:[['sched','a0','d'],['sched','a1','d'],['sched','a2','d']]})},
{k:'problema',cmd:'kubectl get deploy api',s:()=>({e:[...cp(['ctrl']),...nodes(),pod('a0',0,1),pod('a1',1,1,'dead','api',{b:['OOMKilled','bad']}),pod('a2',2,1)],l:[['ctrl','a1','d']]})},
{k:'solucao',s:()=>({e:[...cp(['ctrl','sched']),...nodes(),pod('a0',0,1),pod('a3',1,4,'new'),pod('a2',2,1)],l:[['sched','a3','d']]})},
{k:'problema',s:()=>({e:[...cp(['ctrl']),...nodes({2:{st:'down'}}),pod('a0',0,1),pod('a3',1,4),pod('a2',2,1,'dead')],f:[['n2','ctrl',2,'bad']]})},
{k:'solucao',cmd:'kubectl get pods -o wide',s:()=>({e:[...cp(['ctrl','sched']),...nodes({2:{st:'down'}}),pod('a0',0,1),pod('a3',1,4),pod('a4',0,4,'new')],l:[['sched','a4','d']]})},
{k:'resumo',s:()=>({e:[...cp(['ctrl']),...nodes(),pod('a0',0,1),pod('a3',1,4),pod('a4',0,4)]})}
]},
service:{min:11,lvl:'beg',mod:1,steps:[
{k:'contexto',s:()=>({e:[...nodes(),pod('w0',0,0,'web','web',{ic:'web'}),pod('b0',1,0),pod('b1',2,4),pod('b2',1,5)],f:[['w0','b0',1],['w0','b1',1],['w0','b2',1]]})},
{k:'problema',s:()=>({e:[...nodes(),pod('w0',0,0,'web','web',{ic:'web',b:['→ 10.1.2.7 ?']}),pod('b0',1,0),pod('b1',2,4,'dead','api',{b:['10.1.2.7','bad']}),pod('b2',1,5),pod('b3',2,2,'new','api',{b:['10.1.2.9','ok']})],f:[['w0','b1',3,'bad']]})},
{k:'solucao',cmd:'kubectl expose deployment api --port=80',s:()=>({e:[...nodes(),SV('api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('b0',1,1),pod('b2',1,3),pod('b3',2,3)],l:[['w0','sv'],['sv','b0'],['sv','b2'],['sv','b3']]})},
{k:'conceito',s:()=>({e:[...nodes(),SV('app=api'),pod('w0',0,1,'web','web',{ic:'web',b:['app=web']}),pod('b0',1,1,'ok','api',{b:['app=api','ok']}),pod('b2',1,3,'ok','api',{b:['app=api','ok']}),pod('b3',2,3,'ok','api',{b:['app=api','ok']})],l:[['sv','b0','d'],['sv','b2','d'],['sv','b3','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),SV('api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('b0',1,1,'ok','api',{m:34}),pod('b2',1,3,'ok','api',{m:33}),pod('b3',2,3,'ok','api',{m:35})],f:[['w0','sv',3],['sv','b0',1],['sv','b2',1],['sv','b3',1]]})},
{k:'problema',s:()=>({e:[...nodes(),SV('api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('b0',1,1,'ok','api',{m:34}),pod('b2',1,3,'ok','api',{b:[tl('probeFail'),'bad']}),pod('b3',2,3,'ok','api',{m:35}),pod('k1',1,5,'other','kubelet',{ic:'srv'})],f:[['w0','sv',3],['sv','b0',1],['sv','b3',1],['sv','b2',1,'bad'],['k1','b2',2,'hc']]})},
{k:'solucao',cmd:'kubectl get endpointslices -l kubernetes.io/service-name=api',s:()=>({e:[...nodes(),SV('api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('b0',1,1,'ok','api',{m:50}),pod('b2',1,3,'dead','api',{b:[tl('outOfList'),'bad']}),pod('b3',2,3,'ok','api',{m:51}),pod('k1',1,5,'other','kubelet',{ic:'srv'})],f:[['w0','sv',3],['sv','b0',2],['sv','b3',2],['k1','b2',2,'hc']]})},
{k:'problema',s:()=>({e:[...nodes(),users(9),SV(tl('internal')),pod('w0',0,1,'web','web',{ic:'web'}),pod('b0',1,1),pod('b2',1,3,'new'),pod('b3',2,3)],f:[['u','sv',3,'bad']]})},
{k:'solucao',cmd:'kubectl get ingress',s:()=>({e:[...nodes(),users(9),ING(),SV('api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('b0',1,1),pod('b2',1,3),pod('b3',2,3)],f:[['u','ing',3],['ing','sv',2],['sv','b0',1],['sv','b2',1],['sv','b3',1]]})},
{k:'conceito',s:()=>({e:[...nodes(),users(9,...at(24,-24)),blk('ing',...at(9.3,-18),'yellow','Ingress',{ic:'globe',b:['https://loja.com']}),blk('ws',...at(1.7,-6.1),'orange','Service',{ic:'svc',b:['/']}),SV('/api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('w1',0,3,'web','web',{ic:'web'}),pod('b0',1,1),pod('b2',1,3),pod('b3',2,3)],f:[['u','ing',3],['ing','ws',1],['ing','sv',2],['ws','w0',1],['ws','w1',1],['sv','b0',1],['sv','b2',1],['sv','b3',1]]})},
{k:'resumo',s:()=>({e:[...nodes(),users(9,...at(24,-24)),blk('ing',...at(9.3,-18),'yellow','Ingress',{ic:'globe',b:['https://loja.com']}),blk('ws',...at(1.7,-6.1),'orange','Service',{ic:'svc',b:['/']}),SV('/api'),pod('w0',0,1,'web','web',{ic:'web'}),pod('w1',0,3,'web','web',{ic:'web'}),pod('b0',1,1),pod('b2',1,3),pod('b3',2,3)],f:[['u','ing',3],['ing','ws',1],['ing','sv',2],['ws','w0',1],['ws','w1',1],['sv','b0',1],['sv','b2',1],['sv','b3',1]]})}
]},
escala:{min:12,lvl:'int',mod:2,steps:[
{k:'contexto',s:()=>({e:[...nodes({},2),UE(4),hpa(),SVE(),pod('e0',0,1,'ok','api',{m:30}),pod('e1',1,1,'ok','api',{m:31})],f:[['u','sv',1],['sv','e0',1],['sv','e1',1]]})},
{k:'problema',s:()=>({e:[...nodes({},2),UE(9),hpa(),SVE(),pod('e0',0,1,'ok','api',{m:95}),pod('e1',1,1,'ok','api',{m:94})],f:[['u','sv',4],['sv','e0',3,'heavy'],['sv','e1',3,'heavy'],['sv','e0',1,'bad']]})},
{k:'tradeoff',s:()=>({e:[...nodes({},2),UE(9),hpa(),SVE(),pod('e0',0,1,'pend','api',{b:[tl('restarting'),'bad']}),pod('e1',1,1,'ok','api',{m:99,b:['2 → 4 CPU']})],f:[['u','sv',4],['sv','e1',4,'heavy'],['sv','e1',1,'bad']]})},
{k:'solucao',cmd:'kubectl scale deployment api --replicas=4',s:()=>({e:[...nodes({},2),UE(9),hpa(),SVE(),pod('e0',0,1,'ok','api',{m:50}),pod('e1',1,1,'ok','api',{m:49}),pod('e2',0,0,'new','api'),pod('e3',1,0,'new','api')],f:[['u','sv',4],['sv','e0',2,'heavy'],['sv','e1',2,'heavy'],['sv','e2',2,'heavy'],['sv','e3',2,'heavy']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),UE(9),hpa(),SVE(),pod('e0',0,1,'ok','api',{m:50}),pod('e1',1,1,'ok','api',{m:49}),pod('e2',0,0,'ok','api',{b:['request: 0.5 CPU']}),pod('e3',1,0,'ok','api')],f:[['u','sv',3],['sv','e0',1],['sv','e1',1],['sv','e2',1],['sv','e3',1]]})},
{k:'solucao',cmd:'kubectl autoscale deployment api --cpu-percent=70 --min=2 --max=10',s:()=>({e:[...nodes({},2),UE(9),hpa('hi','4 → 6'),SVE(),pod('e0',0,1,'ok','api',{m:66}),pod('e1',1,1,'ok','api',{m:64}),pod('e2',0,0,'ok','api'),pod('e3',1,0,'ok','api'),pod('e4',0,2,'new','api'),pod('e5',1,2,'new','api')],l:[['hpa','e4','d']],f:[['u','sv',4],['sv','e0',1,'heavy'],['sv','e1',1,'heavy'],['sv','e2',1],['sv','e3',1],['sv','e4',1],['sv','e5',1]]})},
{k:'problema',cmd:'kubectl get pods --field-selector=status.phase=Pending',s:()=>({e:[...nodes({},2),UE(9),hpa('hi','6 → 7'),SVE(),pod('e0',0,1,'ok','api',{m:82}),pod('e1',1,1,'ok','api',{m:80}),pod('e2',0,0),pod('e3',1,0),pod('e4',0,2),pod('e5',1,2),...others(),pod('e6',2,1,'pend','api',{b:['Pending','bad'],z:0})],f:[['u','sv',4],['sv','e0',1,'heavy'],['sv','e1',1,'heavy'],['sv','e2',1],['sv','e3',1],['sv','e4',1],['sv','e5',1]]})},
{k:'solucao',s:()=>({e:[...nodes({2:{st:'new'}}),UE(9),hpa('',tl('pods7')),SVE(),pod('e0',0,1,'ok','api',{m:63}),pod('e1',1,1,'ok','api',{m:62}),pod('e2',0,0),pod('e3',1,0),pod('e4',0,2),pod('e5',1,2),...others(),pod('e6',2,1,'new','api',{m:58})],f:[['u','sv',4],...['e0','e1','e2','e3','e4','e5','e6'].map(p=>['sv',p,1])]})},
{k:'conceito',s:()=>({e:[...nodes({},2),UE(2),hpa('','7 → 2'),SVE(),pod('e0',0,1,'ok','api',{m:22}),pod('e1',1,1,'ok','api',{m:21}),...others()],f:[['u','sv',1],['sv','e0',1],['sv','e1',1]]})},
{k:'tradeoff',s:()=>({e:[...nodes({2:{st:'new'}}),UE(9),hpa('hi','2 → 7'),SVE(),pod('e0',0,1,'ok','api',{m:96}),pod('e1',1,1,'ok','api',{m:97}),...others(),pod('e6',2,1,'pend','api',{b:[tl('booting')]}),pod('e7',2,0,'pend','api'),pod('e8',2,2,'pend','api')],f:[['u','sv',4],['sv','e0',2,'heavy'],['sv','e1',2,'heavy'],['sv','e0',1,'bad']]})},
{k:'resumo',s:()=>({e:[...nodes(),UE(9),hpa('',tl('auto')),SVE(),pod('e0',0,1,'ok','api',{m:60}),pod('e1',1,1,'ok','api',{m:61}),pod('e6',2,1,'ok','api',{m:59})],f:[['u','sv',3],['sv','e0',1],['sv','e1',1],['sv','e6',1]]})}
]},
rollout:{min:14,lvl:'int',mod:2,steps:[
{k:'contexto',s:()=>({e:[...nodes(),UR6(),SV(),pod('r1a',0,1,'ok','v1'),pod('r1b',1,1,'ok','v1'),pod('r1c',2,1,'ok','v1')],f:[['u','sv',3],['sv','r1a',1],['sv','r1b',1],['sv','r1c',1]]})},
{k:'problema',s:()=>({e:[...nodes(),UR6(),SV(tl('maint'),undefined,undefined),pod('r1a',0,1,'dead','v1'),pod('r1b',1,1,'dead','v1'),pod('r1c',2,1,'dead','v1')],f:[['u','sv',4,'bad']]})},
{k:'solucao',cmd:'kubectl set image deployment/api api=loja/api:2.0',s:()=>({e:[...nodes(),UR6(),SV(),pod('r1a',0,1,'ok','v1'),pod('r1b',1,1,'ok','v1'),pod('r1c',2,1,'ok','v1'),pod('r2a',0,3,'pend','v2')],f:[['u','sv',3],['sv','r1a',1],['sv','r1b',1],['sv','r1c',1]]})},
{k:'conceito',s:()=>({e:[...nodes(),UR6(),SV(),pod('r1a',0,1,'ok','v1'),pod('r1b',1,1,'ok','v1'),pod('r1c',2,1,'ok','v1'),pod('r2a',0,3,'pend','v2',{b:['GET /health …']}),pod('k0',0,5,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','r1a',1],['sv','r1b',1],['sv','r1c',1],['k0','r2a',2,'hc']]})},
{k:'solucao',s:()=>({e:[...nodes(),UR6(),SV(),pod('r2a',0,3,'v2','v2',{b:['200 OK','ok']}),pod('r1b',1,1,'ok','v1'),pod('r1c',2,1,'ok','v1')],f:[['u','sv',3],['sv','r2a',1],['sv','r1b',1],['sv','r1c',1]]})},
{k:'tradeoff',s:()=>({e:[...nodes(),UR6(),SV(),pod('r2a',0,3,'v2','v2'),pod('r2b',1,3,'v2','v2'),pod('r1c',2,1,'ok','v1'),pod('r2c',2,3,'pend','v2')],f:[['u','sv',3],['sv','r2a',1],['sv','r2b',1],['sv','r1c',1]]})},
{k:'solucao',cmd:'kubectl rollout status deployment/api',s:()=>({e:[...nodes(),UR6(),SV(),pod('r2a',0,3,'v2','v2'),pod('r2b',1,3,'v2','v2'),pod('r2c',2,3,'v2','v2')],f:[['u','sv',3],['sv','r2a',1],['sv','r2b',1],['sv','r2c',1]]})},
{k:'problema',s:()=>({e:[...nodes(),UR6(),SV(),pod('r2a',0,3,'v2','v2',{b:['500','bad']}),pod('r2b',1,3,'v2','v2'),pod('r2c',2,3,'v2','v2',{b:['500','bad']})],f:[['u','sv',3],['sv','r2a',1,'bad'],['sv','r2b',1],['sv','r2c',1,'bad']]})},
{k:'solucao',cmd:'kubectl rollout undo deployment/api',s:()=>({e:[...nodes(),UR6(),SV(),pod('r3a',0,1,'new','v1'),pod('r3b',1,1,'new','v1'),pod('r3c',2,1,'new','v1')],f:[['u','sv',3],['sv','r3a',1],['sv','r3b',1],['sv','r3c',1]]})},
{k:'problema',cmd:'kubectl set image deployment/api api=loja/api:2.1',s:()=>({e:[...nodes(),UR6(),SV(),pod('r3a',0,1,'ok','v1'),pod('r3b',1,1,'ok','v1'),pod('r3c',2,1,'ok','v1'),pod('r4a',0,3,'pend','v2.1',{b:['Not Ready','bad']}),pod('k2',0,5,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','r3a',1],['sv','r3b',1],['sv','r3c',1],['k2','r4a',2,'hc']]})},
{k:'conceito',s:()=>({e:[...nodes(),UR6(),SV(),pod('r3b',1,1,'ok','v1'),pod('r3c',2,1,'ok','v1'),pod('r4a',0,3,'pend','v2.1',{b:['Not Ready','bad']})],f:[['u','sv',3],['sv','r3b',1],['sv','r3c',1]]})},
{k:'solucao',cmd:'kubectl rollout status deployment/api',s:()=>({e:[...nodes(),UR6(),SV(),pod('r3a',0,1,'ok','v1'),pod('r3b',1,1,'ok','v1'),pod('r3c',2,1,'ok','v1'),pod('r4a',0,3,'pend','v2.1',{b:['ProgressDeadlineExceeded','bad']})],f:[['u','sv',3],['sv','r3a',1],['sv','r3b',1],['sv','r3c',1]]})},
{k:'conceito',s:()=>({e:[...nodes(),UR6(),SV(),pod('r3a',0,1,'ok','v1'),pod('r3b',1,1,'dead','v1',{b:[tl('frozen'),'bad']}),pod('r3c',2,1,'ok','v1'),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','r3a',2],['sv','r3c',2],['k1','r3b',2,'hc']]})},
{k:'resumo',s:()=>({e:[...nodes(),UR6(),SV(),pod('r3a',0,1,'ok','v1'),pod('r3b',1,1,'new','v1',{b:[tl('restarted'),'ok']}),pod('r3c',2,1,'ok','v1')],f:[['u','sv',3],['sv','r3a',1],['sv','r3b',1],['sv','r3c',1]]})}
]},
config:{min:12,lvl:'int',mod:1,steps:[
{k:'problema',s:()=>({e:[...nodes({},2),CF.api('a0',0,{b:['DB_HOST=prod-db','bad']}),CF.api('a1',1),blk('img',...at(9,-15),'paper','loja/api',{s:2,h:30,ic:'box',b:[tl('rebuild')]})],f:[['img','a0',1],['img','a1',1]]})},
{k:'solucao',cmd:'kubectl create configmap loja-config --from-literal=DB_HOST=db',s:()=>({e:[...nodes({},2),CF.api('a0',0),CF.api('a1',1),CF.cm()],l:[['cm','a0'],['cm','a1']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),CF.api('a0',0,{b:['env']}),CF.api('a1',1,{b:['/etc/config']}),CF.cm()],l:[['cm','a0'],['cm','a1']]})},
{k:'tradeoff',cmd:'kubectl rollout restart deployment/api',s:()=>({e:[...nodes({},2),CF.api('a0',0,{b:[tl('old'),'bad']}),CF.api('a1',1,{b:[tl('updated'),'ok']}),CF.cm('v2')],l:[['cm','a1']],f:[['cm','a1',1]]})},
{k:'solucao',cmd:'kubectl create secret generic db-cred --from-literal=password=s3nh4',s:()=>({e:[...nodes({},2),CF.api('a0',0),CF.api('a1',1),CF.cm(),CF.sec('base64')],l:[['cm','a0'],['cm','a1'],['sec','a0'],['sec','a1']]})},
{k:'conceito',cmd:'kubectl create secret tls loja-tls --cert=tls.crt --key=tls.key',s:()=>({e:[...nodes({},2),CF.api('a0',0),CF.api('a1',1),CF.sec('docker-registry'),blk('reg',...at(26,-14),'yellow','registry',{s:2,h:30,ic:'lock',b:[tl('private')]})],l:[['sec','a1']],f:[['reg','a1',2,'heavy']]})},
{k:'problema',s:()=>({e:[...nodes({},2),CF.api('a0',0,{b:['uid 0 (root)','bad'],m:null}),CF.api('a1',1),blk('atk',...at(-9,-12),'red',tl('attacker'),{s:1.9,h:30,ic:'user'})],f:[['atk','a0',2,'bad']]})},
{k:'solucao',s:()=>({e:[...nodes({},2),CF.api('a0',0,{st:'new',b:['uid 1000','ok']}),CF.api('a1',1,{st:'new',b:['uid 1000','ok']}),blk('atk',...at(-9,-12),'red',tl('attacker'),{s:1.9,h:30,ic:'user'})],f:[['atk','a0',2,'bad']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),CF.api('a0',0,{st:'new',b:['drop: ALL']}),CF.api('a1',1,{st:'new',b:['+NET_BIND_SERVICE']})]})},
{k:'conceito',cmd:'kubectl label ns loja pod-security.kubernetes.io/enforce=restricted',s:()=>({e:[node(0,{lb:'ns: loja · restricted',c:'violet'}),node(1,{lb:'node-2'}),CF.api('a0',0,{st:'new'}),pod('bad',0,4,'pend','root',{b:[tl('rejected'),'bad']}),blk('apis',...at(9,-15),'violet','API server',{s:2,h:30,ic:'shield'})],f:[['apis','bad',2,'bad']]})},
{k:'conceito',cmd:'kubectl label ns loja pod-security.kubernetes.io/warn=restricted pod-security.kubernetes.io/audit=restricted',s:()=>({e:[node(0,{lb:'ns: loja · baseline',c:'violet'}),node(1,{lb:'node-2'}),CF.api('a0',0,{st:'new'}),pod('p2',0,4,'web','app',{b:['warn: restricted']}),blk('apis',...at(9,-15),'violet','API server',{s:2,h:30,ic:'shield',b:['audit']})],f:[['apis','p2',2]]})},
{k:'resumo',s:()=>({e:[...nodes({},2),CF.api('a0',0,{st:'new'}),CF.api('a1',1,{st:'new'}),CF.cm(),CF.sec()],l:[['cm','a0'],['cm','a1'],['sec','a0'],['sec','a1']]})}
]},
storage:{min:13,lvl:'int',mod:1,steps:[
{k:'problema',s:()=>({e:[...nodes({},2),pod('db',0,1,'dead','db',{ic:'db',b:[tl('dataLost'),'bad']}),pod('db2',1,1,'new','db',{ic:'db',b:[tl('empty')]})]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('w',0,1,'web','web',{ic:'web',b:['emptyDir']}),pod('lg',0,3,'v2','log',{ic:'log'}),pod('db',1,1,'ok','db',{ic:'db',b:['hostPath']}),blk('hd',...at(23,14),'yellow','/data',{s:1.7,h:20,ic:'db'})],l:[['w','lg'],['db','hd']]})},
{k:'problema',s:()=>({e:[...nodes({},2),pod('db',1,4,'new','db',{ic:'db',b:[tl('empty'),'bad']}),blk('hd',...at(3,10),'yellow','/data',{s:1.7,h:20,ic:'db',b:[tl('stuck')]})],f:[['hd','db',1,'bad']]})},
{k:'conceito',cmd:'kubectl get pv',s:()=>({e:[...nodes({},2),ST.pv('Available')]})},
{k:'conceito',cmd:'kubectl get pvc',s:()=>({e:[...nodes({},2),ST.pv('Bound'),ST.pvc('Bound')],l:[['pvc','pv']]})},
{k:'solucao',s:()=>({e:[...nodes({},2),ST.pv('Bound'),ST.pvc('Bound'),pod('db',1,1,'ok','db',{ic:'db',b:['claimName: dados']})],l:[['pvc','pv'],['db','pvc']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),ST.pv('RWO'),pod('db',0,1,'ok','db',{ic:'db'}),pod('db2',1,1,'pend','db',{ic:'db',b:['RWO: '+tl('busy'),'bad']})],l:[['db','pv']]})},
{k:'conceito',cmd:'kubectl get storageclass',s:()=>({e:[...nodes({},2),ST.sc(),ST.pvc('Pending'),ST.pv('Bound',1)],f:[['pvc','sc',1],['sc','pv',1,'heavy']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),ST.sc('WaitForFirstConsumer'),ST.pvc('Bound'),ST.pv('zona-b',1),pod('db',1,1,'new','db',{ic:'db'})],l:[['db','pvc'],['pvc','pv']]})},
{k:'tradeoff',cmd:'kubectl patch pv pv-dados -p \'{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}\'',s:()=>({e:[...nodes({},2),ST.sc(),ST.pv('Released',1,'bad'),blk('pvc',...ST.PVC,'yellow','PVC',{s:2,h:28,ic:'link',st:'dead'})]})},
{k:'conceito',cmd:'kubectl edit pvc dados',s:()=>({e:[...nodes({},2),ST.sc('allowVolumeExpansion'),ST.pvc('10Gi → 20Gi'),ST.pv('20Gi',1),pod('db',1,1,'ok','db',{ic:'db'})],l:[['db','pvc'],['pvc','pv']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),ST.pvc('readOnly'),ST.pv('fsGroup 2000',1),pod('db',1,1,'ok','db',{ic:'db',b:['runAsNonRoot','ok']}),pod('w',0,1,'web','web',{ic:'web',b:['tmpfs: Secret']}),blk('hd',...at(3,10),'yellow','hostPath',{s:1.7,h:20,ic:'db',st:'dead',b:['restricted ✗','bad']})],l:[['db','pvc'],['pvc','pv']]})},
{k:'resumo',s:()=>({e:[...nodes({},2),ST.sc(),ST.pvc('Bound'),ST.pv('Bound',1),pod('db',1,1,'ok','db',{ic:'db'})],l:[['db','pvc'],['pvc','pv'],['pvc','sc','d']]})}
]},
sched:{min:13,lvl:'int',mod:2,steps:[
{k:'contexto',s:()=>({e:[...nodes(),SC.s(),pod('p0',0,1),pod('p1',1,1),pod('p9',1,3,'new','api',{b:[tl('score')+'','ok']})],l:[['sch','p9']]})},
{k:'conceito',s:()=>({e:[...nodes(),pod('g',0,1,'ok','api',{b:['Guaranteed','ok']}),pod('b',1,1,'web','web',{ic:'web',b:['Burstable']}),pod('be',2,1,'other','batch',{b:['BestEffort','bad']})]})},
{k:'problema',s:()=>({e:[...nodes({1:{c:'red',lb:'node-2 · MemoryPressure'}}),pod('g',0,1,'ok','api'),pod('b',1,1,'web','web',{ic:'web',m:99}),pod('be',1,3,'dead','batch',{b:[tl('evicted'),'bad']}),pod('b2',1,4,'other','batch',{m:97})]})},
{k:'solucao',cmd:'kubectl create quota loja --hard=requests.cpu=4,pods=10 -n loja',s:()=>({e:[node(0,{lb:'ns: loja · quota',c:'violet'}),...nodes().slice(1),pod('g',0,1,'ok','api'),pod('g2',0,2,'ok','api'),pod('x',0,4,'pend','api',{b:['exceeded quota','bad']}),blk('apis',...at(9,-15),'violet','API server',{s:2,h:30,ic:'shield'})],f:[['apis','x',2,'bad']]})},
{k:'conceito',cmd:'kubectl label node node-2 disktype=ssd',s:()=>({e:[...nodes({1:{lb:'node-2 · disktype=ssd',st:'hi'}}),SC.s(),pod('db',1,1,'new','db',{ic:'db',b:['nodeSelector']})],l:[['sch','db']]})},
{k:'conceito',s:()=>({e:[...nodes({0:{lb:'node-1 · zone=a'},1:{lb:'node-2 · zone=b',st:'hi'},2:{lb:'node-3 · zone=b'}}),SC.s(),pod('p',1,1,'new','api',{b:['required: zone=b']}),pod('p2',2,1,'ok','api',{b:['preferred']})],l:[['sch','p'],['sch','p2','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),SC.s(),pod('r0',0,1,'ok','api'),pod('r1',1,1,'ok','api'),pod('r2',2,1,'new','api',{b:['anti-affinity']})],l:[['sch','r2']]})},
{k:'conceito',cmd:'kubectl taint nodes node-3 gpu=true:NoSchedule',s:()=>({e:[...nodes({2:{lb:'node-3 · taint gpu',c:'yellow'}}),SC.s(),pod('p',0,1),pod('p1',1,1),pod('ml',2,1,'v2','ml',{b:['toleration','ok']}),pod('x',1,4,'pend','api',{b:[tl('refused'),'bad']})],l:[['sch','ml']]})},
{k:'tradeoff',s:()=>({e:[...nodes({2:{lb:'node-3 · taint gpu',c:'yellow'}}),SC.s(),pod('p',0,1),pod('ml',1,1,'v2','ml',{b:[tl('wrongNode'),'bad']})],l:[['sch','ml']]})},
{k:'conceito',cmd:'kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data',s:()=>({e:[...nodes({1:{lb:'node-2 · SchedulingDisabled',c:'grey'}}),SC.s(),pod('p',0,1),pod('m1',0,2,'new','api'),pod('m2',2,1,'new','api')],l:[['sch','m1','d'],['sch','m2','d']]})},
{k:'conceito',s:()=>({e:[{...node(0,{lb:'controlplane',c:'violet'}),w:9.6,d:6.4},...nodes().slice(1),PP('s0',0,1.5,1.4,'v2','etcd',{ic:'db',b:['/etc/kubernetes/manifests']}),PP('s1',0,8.1,1.4,'v2','api',{ic:'api'}),PP('s2',0,1.5,5,'v2','sched',{ic:'cal'}),PP('k',0,8.1,5,'other','kubelet',{ic:'srv'}),pod('m',2,1,'new','api',{b:['nodeName: node-3']})],f:[['k','s0',1,'hc'],['k','s1',1,'hc'],['k','s2',1,'hc']]})},
{k:'resumo',s:()=>({e:[...nodes({1:{lb:'node-2 · disktype=ssd'},2:{lb:'node-3 · taint gpu',c:'yellow'}}),SC.s(),pod('p',0,1),pod('db',1,1,'ok','db',{ic:'db'}),pod('ml',2,1,'v2','ml')]})}
]},
trouble:{min:14,lvl:'int',mod:3,steps:[
{k:'contexto',cmd:'kubectl get pods -A | grep -v Running',s:()=>({e:[kub('get · describe · logs'),...cp(['api']),...nodes(),pod('ok0',0,1),pod('pe',1,1,'pend','api',{b:['Pending','bad']}),pod('cr',2,1,'dead','api',{b:['CrashLoopBackOff','bad']}),pod('ip',0,3,'pend','web',{b:['ImagePullBackOff','bad']})],f:[['kc','api',2]]})},
{k:'problema',cmd:'kubectl describe pod web',s:()=>({e:[...nodes(),blk('reg',...at(16.9,-14),'yellow','registry',{s:2.1,h:30,ic:'box',b:['nginx:1.2O ?','bad']}),pod('ok0',0,1),pod('ip',0,3,'pend','web',{b:['ImagePullBackOff','bad']}),pod('ok1',1,1),pod('ok2',2,1)],f:[['reg','ip',2,'bad']]})},
{k:'problema',s:()=>({e:[...cp(['sched']),...nodes(),pod('ok0',0,1,'ok','api',{m:95}),pod('ok1',1,1,'ok','api',{m:96}),pod('ok2',2,1,'ok','api',{m:94}),pod('pe',1,4,'pend','api',{b:['Insufficient cpu','bad']})],f:[['sched','pe',2,'bad']]})},
{k:'problema',cmd:'kubectl logs api-7d9 --previous',s:()=>({e:[KB('logs --previous'),...nodes(),pod('ok0',0,1),pod('cr',2,1,'dead','api',{b:['exit 137 · OOMKilled','bad']}),pod('ok1',1,1)],f:[['cr','kc',2]]})},
{k:'problema',cmd:'kubectl get endpointslices -l kubernetes.io/service-name=web',s:()=>({e:[...nodes(),SV('selector: app=wbe'),pod('w0',0,1,'web','web',{ic:'web',b:['app=web']}),pod('w1',1,1,'web','web',{ic:'web',b:['app=web']}),users(6)],f:[['u','sv',3,'bad']]})},
{k:'problema',cmd:'kubectl describe node node-3',s:()=>({e:[...cp(['ctrl']),...nodes({2:{c:'red',lb:'node-3 · NotReady'}}),pod('ok0',0,1),pod('ok1',1,1),pod('k2',2,5,'dead','kubelet',{b:['inactive','bad']}),pod('x',2,1,'pend','api')],f:[['k2','api',2,'bad']]})},
{k:'solucao',cmd:'systemctl restart kubelet',s:()=>({e:[...cp(['api']),...nodes({2:{st:'new'}}),pod('ok0',0,1),pod('ok1',1,1),pod('k2',2,5,'new','kubelet',{ic:'srv',b:['/var/lib/kubelet/config.yaml']}),pod('x',2,1,'ok','api')],f:[['k2','api',2]]})},
{k:'problema',s:()=>({e:[kub('connection refused :6443'),...cp([],undefined),...nodes(),pod('ok0',0,1),pod('ok1',1,1),pod('ok2',2,1)],f:[['kc','api',3,'bad']],dead:['api']})},
{k:'solucao',cmd:'crictl ps -a | grep kube-apiserver',s:()=>({e:[node(0,{lb:'controlplane',c:'violet'}),...nodes().slice(1),pod('se',0,0,'v2','etcd',{ic:'db'}),pod('sa',0,2,'dead','apiserver',{b:['/etc/kubernetes/manifests','bad']}),pod('ss',0,4,'v2','sched',{ic:'cal'}),blk('cri',...at(-7,-9),'orange','crictl',{s:1.9,h:30,ic:'term'}),pod('ok1',1,1),pod('ok2',2,1)],f:[['cri','sa',2,'hc'],['cri','se',1,'hc']]})},
{k:'problema',s:()=>({e:[...cp([]),...nodes(),pod('p0',0,1,'pend','api',{b:['Pending']}),pod('p1',1,1,'pend','api'),pod('p2',2,1,'pend','api')],dead:['sched']})},
{k:'resumo',s:()=>({e:[...cp(['api','etcd','sched','ctrl']),...nodes({0:{st:'new'},1:{st:'new'},2:{st:'new'}}),pod('ok0',0,1),pod('ok1',1,1),pod('ok2',2,1)]})}
]},
observ:{min:12,lvl:'int',mod:2,steps:[
{k:'contexto',cmd:'kubectl logs -f deploy/api',s:()=>({e:[KB('logs'),...nodes({},2),pod('a0',0,1),pod('a1',1,1)],f:[['a0','kc',2]]})},
{k:'conceito',cmd:'kubectl logs api-7d9 -c log-shipper',s:()=>({e:[KB('-c app | -c log'),...nodes({},2),pod('a0',0,1,'ok','app',{b:['-c app']}),pod('l0',0,2,'v2','log',{ic:'log',b:['-c log']}),pod('a1',1,1)],f:[['a0','kc',1],['l0','kc',1]]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('a0',0,1),pod('a1',1,1),pod('f0',0,5,'other','fluent-bit',{ic:'log',b:['/var/log/pods']}),pod('f1',1,5,'other','fluent-bit',{ic:'log'}),blk('lk',...at(9.3,-15),'yellow','Loki',{s:2.2,h:30,ic:'db'})],f:[['f0','lk',2],['f1','lk',2]]})},
{k:'conceito',cmd:'kubectl get events -A --sort-by=.lastTimestamp',s:()=>({e:[...nodes({},2),blk('ev',...at(9.3,-15),'yellow','events',{s:2.1,h:30,ic:'log',b:['Scheduled · Pulled · Started']}),pod('a0',0,1),pod('a1',1,1,'dead','api',{b:['BackOff','bad']})],f:[['a0','ev',1],['a1','ev',1,'bad']]})},
{k:'conceito',cmd:'kubectl top pods -A --sort-by=memory',s:()=>({e:[...nodes({},2),blk('ms',...at(9.3,-15),'violet','metrics-server',{s:2.2,h:30,ic:'gauge'}),pod('a0',0,1,'ok','api',{m:35}),pod('a1',1,1,'ok','api',{m:86}),pod('k0',0,5,'other','kubelet',{ic:'srv'}),pod('k1',1,5,'other','kubelet',{ic:'srv'})],f:[['k0','ms',1],['k1','ms',1]]})},
{k:'conceito',cmd:'kubectl port-forward svc/api 8080:80',s:()=>({e:[KB(),...nodes({},2),pod('a0',0,1,'ok','api',{b:['exec -it -- sh']}),pod('a1',1,1,'ok','api',{b:['port-forward 8080:80']})],f:[['kc','a0',1],['kc','a1',2]]})},
{k:'conceito',cmd:'kubectl debug -it api-7d9 --image=busybox --target=api',s:()=>({e:[KB(),...nodes({},2),pod('a0',0,1,'ok','distroless',{b:[tl('noShell')]}),pod('dbg',0,3,'new','debug',{ic:'term',b:['ephemeral']}),pod('a1',1,1)],f:[['kc','dbg',2],['dbg','a0',1,'hc']]})},
{k:'conceito',cmd:"kubectl get pods -o custom-columns=NAME:.metadata.name,NODE:.spec.nodeName",s:()=>({e:[KB('-o jsonpath'),...cp(['api']),...nodes(),pod('a0',0,1),pod('a1',1,1),pod('a2',2,1)],f:[['api','kc',2]]})},
{k:'tradeoff',cmd:'kubectl api-resources | grep -i ingress',s:()=>({e:[...nodes({},2),blk('old',...at(3,-15),'grey','extensions/v1beta1',{s:2.2,h:30,ic:'log',st:'dead',b:[tl('removed'),'bad']}),blk('new',...at(16,-15),'green','networking.k8s.io/v1',{s:2.2,h:30,ic:'log',b:['Ingress','ok']}),pod('a0',0,1),pod('a1',1,1)],l:[['new','a1']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('a0',0,1),pod('a1',1,1),blk('lg',...at(-6,-14),'yellow','logs',{s:2,h:28,ic:'log',b:['Loki']}),blk('mt',...at(9.3,-17),'violet','metrics',{s:2,h:28,ic:'gauge',b:['Prometheus']}),blk('tr',...at(26,-14),'blue','traces',{s:2,h:28,ic:'link',b:['Jaeger']})],f:[['a0','lg',1],['a0','mt',1],['a1','tr',1]]})},
{k:'conceito',cmd:'curl -s http://api:8080/metrics | head',s:()=>({e:[...nodes({},2),pod('a0',0,1,'ok','api',{b:['/metrics']}),pod('a1',1,1,'ok','api',{b:['/metrics']}),blk('pm',...at(9.3,-17),'orange','Prometheus',{s:2.2,h:30,ic:'gauge',b:['scrape 15s']})],f:[['pm','a0',2],['pm','a1',2]]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('a0',0,1,'ok','api',{b:['SDK']}),pod('a1',1,1,'ok','web',{ic:'web',b:['SDK']}),blk('oc',...at(9.3,-17),'violet','collector',{s:2.1,h:30,ic:'loop',b:['OTLP']}),blk('pm',...at(-6,-14),'orange','Prometheus',{s:2,h:28,ic:'gauge'}),blk('jg',...at(26,-14),'blue','Jaeger',{s:2,h:28,ic:'link'})],f:[['a0','oc',1],['a1','oc',1],['oc','pm',2],['oc','jg',2]]})},
{k:'resumo',s:()=>({e:[KB(),...nodes({},2),blk('ms',...at(9.3,-15),'violet','metrics-server',{s:2.2,h:30,ic:'gauge'}),pod('a0',0,1,'ok','api',{m:35}),pod('a1',1,1,'ok','api',{m:40})],f:[['a0','kc',1],['a1','kc',1]]})}
]},
jsonpath:{min:15,lvl:'int',mod:2,steps:[
{k:'contexto',cmd:"kubectl get pods -o wide",s:()=>({e:[kub('-o wide'),...cp(['api']),...nodes(),...JP.pods()],f:[['api','kc',2]]})},
{k:'conceito',cmd:"kubectl get pods -o json",s:()=>({e:[...nodes(),...JP.pods([0,1,2]),...JP.path(['List','.items'],1,16.9)],l:[['j0','j1']],f:[['j1','a1',1]]})},
{k:'conceito',cmd:"kubectl get pods -o jsonpath='{.items[0].metadata.name}'",s:()=>({e:[...nodes(),...JP.pods([0]),...JP.path(['.items','[0]','.metadata','.name'],1)],l:[['j0','j1'],['j1','j2'],['j2','j3']]})},
{k:'conceito',cmd:"kubectl get pods -o jsonpath='{.items[*].metadata.name}'",s:()=>({e:[...nodes(),...JP.pods([0,1,2,3]),...JP.path(['.items','[*]','.metadata','.name'],1)],l:[['j0','j1'],['j1','j2'],['j2','j3']]})},
{k:'problema',cmd:"kubectl get pods -o jsonpath='{.items[*].metadata.name}{.items[*].status.podIP}'",s:()=>({e:[...nodes(),...JP.pods(),blk('j0',...at(8,-15),'orange','.name',{s:2.8,h:40,ic:'log',b:['4']}),blk('j1',...at(25,-15),'red','.podIP',{s:2.8,h:40,ic:'log',b:['3','bad']})]})},
{k:'solucao',cmd:"kubectl get pods -o jsonpath='{range .items[*]}{.metadata.name}{\"\\t\"}{.status.podIP}{\"\\n\"}{end}'",s:()=>({e:[...nodes(),...JP.pods([0]),...JP.path(['range','.name','\\t','.podIP','\\n','end'],0)]})},
{k:'conceito',cmd:"kubectl explain pod.status",s:()=>({e:[...nodes(),...JP.pods(),...JP.path(['pod','.status','.podIP'],2)],l:[['j0','j1'],['j1','j2']]})},
{k:'conceito',cmd:"kubectl get pods -o jsonpath='{.items[?(@.status.phase==\"Running\")].metadata.name}'",s:()=>({e:[...nodes(),...JP.pods([0,1,2]),...JP.path(['.items','[?( )]','.metadata','.name'],1)],l:[['j0','j1'],['j1','j2'],['j2','j3']]})},
{k:'conceito',cmd:"kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{\"\\t\"}{.status.conditions[?(@.type==\"Ready\")].status}{\"\\n\"}{end}'",s:()=>({e:[...nodes({0:{st:'hi'},1:{st:'hi'},2:{st:'down'}}),...JP.pods(),...JP.path(['range','conditions','[?( )]','.status'],2)],l:[['j0','j1'],['j1','j2'],['j2','j3']]})},
{k:'conceito',cmd:"kubectl get pods --sort-by=.spec.nodeName -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName",s:()=>({e:[...nodes(),...JP.pods(),...JP.path(['POD','NODE'],1,16.9),blk('srt',...at(16.9,-27),'violet','sort-by',{s:2.6,h:38,ic:'gauge'})],l:[['srt','j0'],['srt','j1']]})},
{k:'conceito',cmd:"kubectl get secret db-cred -o jsonpath='{.data.password}' | base64 -d",s:()=>({e:[...nodes(),...JP.pods(),blk('sec',...at(-2,-15),'yellow','Secret',{s:2.7,h:40,ic:'lock',b:['db-cred']}),...JP.path(['.data','.password','base64 -d'],2,20)],l:[['sec','j0'],['j0','j1'],['j1','j2']]})},
{k:'tradeoff',cmd:"kubectl get pods -o json | jq '.items | length'",s:()=>({e:[...nodes(),...JP.pods(),blk('kc',...at(3,-15),'orange','kubectl',{s:2.7,h:40,ic:'term',b:['jsonpath','ok']}),blk('js',...at(16.9,-15),'paper','JSON',{s:2.5,h:36,ic:'log'}),blk('jq',...at(30.8,-15),'violet','jq',{s:2.5,h:36,ic:'term',b:['.items | length']})],l:[['kc','js'],['js','jq']]})},
{k:'resumo',cmd:"kubectl get pods -o jsonpath='{range .items[*]}{.metadata.name}{\"\\t\"}{.spec.nodeName}{\"\\n\"}{end}' > pods.txt",s:()=>({e:[kub('> pods.txt'),...cp(['api']),...nodes(),...JP.pods([0,1,2,3])],f:[['api','kc',2]]})}
]},
kubeadm:{min:15,lvl:'int',mod:3,steps:[
{k:'contexto',s:()=>({e:[...KA.n(),...[0,1,2].flatMap(i=>[pod('rt'+i,i,1,'other','containerd',{ic:'box'}),pod('kl'+i,i,3,'other','kubelet',{ic:'srv'})]),blk('pk',...at(15,-15),'paper','kubeadm',{s:2.2,h:30,ic:'term',b:['swap off · ip_forward=1']})]})},
{k:'solucao',cmd:'kubeadm init --pod-network-cidr=10.244.0.0/16',s:()=>({e:[...KA.n(),...KA.cp(),blk('pk',...at(15,-15),'paper','kubeadm',{s:2.2,h:30,ic:'term',b:['init']})],f:[['pk','ka',2]]})},
{k:'problema',s:()=>({e:[...KA.n({0:'NotReady'}),...KA.cp(),pod('dns',0,4,'pend','coredns',{ic:'globe',b:[tl('noCni'),'bad']})]})},
{k:'solucao',cmd:'kubectl apply -f calico.yaml',s:()=>({e:[...KA.n(),...KA.cp(),pod('dns',0,4,'ok','coredns',{ic:'globe'}),pod('cn0',0,1,'new','cni',{ic:'svc'})]})},
{k:'solucao',cmd:'kubeadm token create --print-join-command',s:()=>({e:[...KA.n({1:'new',2:'new'}),...KA.cp(),pod('dns',0,4,'ok','coredns',{ic:'globe'}),pod('cn0',0,1,'ok','cni',{ic:'svc'}),pod('kl1',1,1,'new','kubelet',{ic:'srv',b:['kubeadm join']}),pod('kl2',2,1,'new','kubelet',{ic:'srv'})],f:[['kl1','ka',2],['kl2','ka',2]]})},
{k:'conceito',cmd:'kubectl config use-context prod',s:()=>({e:[kub('context: prod'),...KA.n(),...KA.cp(),blk('kcf',...at(-9,-20),'yellow','~/.kube/config',{s:2,h:28,ic:'log',b:['clusters · users · contexts']})],l:[['kcf','kc']],f:[['kc','ka',2]]})},
{k:'conceito',cmd:'kubeadm upgrade plan',s:()=>({e:[...KA.n({0:'v1.35 → 1.36'}),...KA.cp(),pod('kl1',1,1,'other','kubelet',{ic:'srv',b:['v1.35']}),pod('kl2',2,1,'other','kubelet',{ic:'srv',b:['v1.35']})]})},
{k:'solucao',cmd:'kubeadm upgrade apply v1.36.0',s:()=>({e:[...KA.n({0:'v1.36',1:'drain'}),...KA.cp(true),pod('kl1',1,1,'pend','kubelet',{ic:'srv',b:['kubeadm upgrade node']}),pod('kl2',2,1,'other','kubelet',{ic:'srv',b:['v1.35']}),pod('mv',2,3,'new','api')]})},
{k:'solucao',cmd:'ETCDCTL_API=3 etcdctl snapshot save /opt/backup.db',s:()=>({e:[...KA.n(),...KA.cp(true,'etcd'),blk('snap',...at(-9,-14),'yellow','snapshot.db',{s:2,h:26,ic:'db'})],f:[['ke','snap',2,'heavy']]})},
{k:'solucao',cmd:'etcdctl snapshot restore /opt/backup.db --data-dir /var/lib/etcd-restore',s:()=>({e:[...KA.n(),...KA.cp(true,'etcd'),blk('snap',...at(-9,-14),'yellow','snapshot.db',{s:2,h:26,ic:'db',b:['--data-dir']})],f:[['snap','ke',2,'heavy']]})},
{k:'conceito',s:()=>({e:[node(0,{lb:'cp-1',c:'violet'}),node(1,{lb:'cp-2',c:'violet'}),node(2,{lb:'cp-3',c:'violet'}),...[0,1,2].flatMap(i=>[pod('ha'+i,i,1,'v2','apiserver',{ic:'api'}),pod('he'+i,i,3,'v2','etcd',{ic:'db'})]),blk('lb',...at(15,-15),'orange','load balancer',{s:2.3,h:30,ic:'svc',b:[':6443']})],f:[['lb','ha0',1],['lb','ha1',1],['lb','ha2',1]]})},
{k:'conceito',cmd:'kubeadm certs check-expiration',s:()=>({e:[...KA.n(),...KA.cp(true),blk('pki',...at(-9,-14),'yellow','/etc/kubernetes/pki',{s:2.1,h:28,ic:'lock',b:[tl('oneYear')]})],l:[['pki','ka']]})},
{k:'resumo',s:()=>({e:[...KA.n({1:'new',2:'new'}),...KA.cp(true),pod('kl1',1,1,'ok','kubelet',{ic:'srv'}),pod('kl2',2,1,'ok','kubelet',{ic:'srv'})]})}
]},
network:{min:14,lvl:'int',mod:1,steps:[
{k:'contexto',s:()=>({e:[...nodes(),pod('w0',0,1,'web','web',{ic:'web',b:['10.244.0.5']}),pod('a1',1,1,'ok','api',{b:['10.244.1.8']}),pod('d2',2,1,'ok','db',{ic:'db',b:['10.244.2.3']})],f:[['w0','a1',2],['a1','d2',2]]})},
{k:'conceito',s:()=>({e:[...nodes(),...[0,1,2].map(i=>pod('cni'+i,i,5,'v2','cni',{ic:'svc'})),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1),pod('d2',2,1,'ok','db',{ic:'db'}),blk('cn',...at(16.9,-14),'violet','Calico · Cilium',{s:2.2,h:30,ic:'svc',b:['DaemonSet']})],l:[['cn','cni0','d'],['cn','cni1','d'],['cn','cni2','d']],f:[['w0','a1',1],['a1','d2',1]]})},
{k:'conceito',s:()=>({e:[...nodes(),...[0,1,2].map(i=>pod('kp'+i,i,5,'other','kube-proxy',{ic:'srv'})),SV('10.96.0.20'),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1),pod('a2',2,1)],f:[['w0','sv',2],['sv','a1',1],['sv','a2',1]]})},
{k:'conceito',cmd:'kubectl expose deploy api --port=80 --target-port=8080',s:()=>({e:[...nodes(),SV('ClusterIP'),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1),pod('a2',2,1),users(6)],f:[['w0','sv',2],['sv','a1',1],['sv','a2',1],['u','sv',2,'bad']]})},
{k:'conceito',cmd:'kubectl expose deploy api --type=NodePort --port=80',s:()=>({e:[...nodes({0:{lb:'node-1 :30080'},1:{lb:'node-2 :30080'},2:{lb:'node-3 :30080'}}),pod('a1',1,1),pod('a2',2,4),users(6,...at(-6,-14))],f:[['u','n0',2],['n0','a1',1],['n0','a2',1]]})},
{k:'conceito',s:()=>({e:[...nodes(),blk('lb',...at(16.9,-14),'orange','LoadBalancer',{s:2.3,h:32,ic:'svc',b:['203.0.113.10']}),pod('a1',1,1),pod('a2',2,1),pod('a0',0,1),users(6)],f:[['u','lb',2],['lb','n0',1],['lb','n1',1],['lb','n2',1]]})},
{k:'conceito',s:()=>({e:[...nodes(),SV('clusterIP: None'),pod('d0',0,1,'ok','db-0',{ic:'db'}),pod('d1',1,1,'ok','db-1',{ic:'db'}),pod('d2',2,1,'ok','db-2',{ic:'db'})],l:[['sv','d0','d'],['sv','d1','d'],['sv','d2','d']]})},
{k:'conceito',cmd:'kubectl run t --image=busybox --rm -it -- nslookup api.loja',s:()=>({e:[...nodes(),SV(),pod('dns',0,3,'v2','coredns',{ic:'globe',b:['api.loja.svc.cluster.local']}),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1),pod('a2',2,1)],f:[['w0','dns',2],['w0','sv',1],['sv','a1',1],['sv','a2',1]]})},
{k:'problema',cmd:'kubectl -n kube-system logs -l k8s-app=kube-dns',s:()=>({e:[...nodes(),SV(),pod('dns',0,3,'dead','coredns',{b:['NXDOMAIN · timeout','bad']}),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1),pod('a2',2,1)],f:[['w0','dns',2,'bad']]})},
{k:'conceito',s:()=>({e:[...nodes(),users(6,...at(30,-24)),blk('gc',...at(4,-22),'violet','GatewayClass',{s:2,h:28,ic:'log'}),blk('gw',...at(17,-20),'yellow','Gateway',{s:2.2,h:32,ic:'globe',b:[':443 loja.com']}),blk('hr',...at(10,-11),'green','HTTPRoute',{s:2,h:28,ic:'link',b:['/api → api']}),SV(null,...at(22,-8)),pod('a1',1,1),pod('a2',2,1)],l:[['gc','gw','d'],['hr','gw','d']],f:[['u','gw',2],['gw','sv',2],['sv','a1',1],['sv','a2',1]]})},
{k:'resumo',s:()=>({e:[...nodes(),users(6),blk('gw',...at(16.9,-16),'yellow','Gateway',{s:2.2,h:32,ic:'globe'}),SV(),pod('dns',0,3,'v2','coredns',{ic:'globe'}),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1),pod('a2',2,1)],f:[['u','gw',2],['gw','sv',2],['sv','a1',1],['sv','a2',1],['w0','dns',1]]})}
]},
netpol:{min:12,lvl:'int',mod:1,steps:[
{k:'contexto',s:()=>({e:[...NP.base(),pod('x',1,5,'other','hacker',{ic:'user',b:[tl('anyPod')]})],f:[['w0','db',1],['x','db',2]]})},
{k:'conceito',s:()=>({e:[...NP.base(),NP.pol('podSelector: app=db')],l:[['pol','db','d']]})},
{k:'solucao',cmd:'kubectl apply -f deny-all.yaml',s:()=>({e:[...NP.base(),pod('x',1,5,'other','hacker',{ic:'user'}),NP.pol('default deny')],l:[['pol','db','d']],f:[['w0','db',2,'bad'],['x','db',2,'bad']]})},
{k:'solucao',s:()=>({e:[...NP.base(),pod('x',1,5,'other','hacker',{ic:'user'}),NP.pol('from: app=web')],l:[['pol','db','d']],f:[['w0','db',2],['x','db',2,'bad']]})},
{k:'conceito',s:()=>({e:[...NP.base(),pod('x',1,5,'other','hacker',{ic:'user'}),NP.pol('namespaceSelector: loja')],l:[['pol','db','d']],f:[['w0','db',1],['w1','db',1],['x','db',1,'bad']]})},
{k:'conceito',s:()=>({e:[...NP.base(),NP.pol('port: 5432/TCP')],f:[['w0','db',2],['w1','db',1,'bad']]})},
{k:'tradeoff',s:()=>({e:[...NP.base(),pod('bl',0,2,'other','blog',{ic:'box'}),pod('x',1,5,'other','web',{ic:'web'}),NP.pol('AND × OR')],l:[['pol','db','d']],f:[['w0','db',1],['bl','db',2],['x','db',2,'bad']]})},
{k:'problema',s:()=>({e:[...NP.base(),pod('dns',1,5,'v2','coredns',{ic:'globe',b:[':53']}),NP.pol('egress deny')],l:[['pol','w0','d']],f:[['w0','dns',2,'bad'],['w0','db',1,'bad']]})},
{k:'solucao',cmd:'kubectl exec web -- nc -zv -w 2 db.dados 5432',s:()=>({e:[...NP.base(),pod('dns',1,5,'v2','coredns',{ic:'globe',b:[':53 ok','ok']}),NP.pol('egress: 53 + db')],l:[['pol','w0','d']],f:[['w0','dns',1],['w0','db',2]]})},
{k:'resumo',s:()=>({e:[...NP.base(),pod('x',1,5,'other','hacker',{ic:'user'}),NP.pol('NetworkPolicy')],l:[['pol','db','d']],f:[['w0','db',2],['x','db',1,'bad']]})}
]},
nodefail:{min:12,lvl:'int',mod:2,sim:'nodefail',steps:(()=>{
const HB=(n=[0,1,2])=>n.map(i=>['n'+i,'api',1,'hc']);
const A=(o={})=>[pod('a0',0,1),pod('a1',1,1),...(o.a2===null?[]:[pod('a2',2,1,o.a2||'ok','api',{b:o.ab})]),...(o.a3?[pod('a3',0,4,o.a3)]:[])];
const DB=(st,b)=>[pod('db0',2,3,st||'ok','db-0',{ic:'db',b}),pod('pv0',2,0,'other','data-0',{ic:'db'})];
const TN=b=>[pod('tn',2,2,'other','taint',{ic:'lock',b:[b||'unreachable','bad']})];
const D3=(lb)=>nodes({2:{st:'down',lb}});
return[
{k:'contexto',s:()=>({e:[...cp(['api']),...nodes(),...A(),...DB()],f:HB()})},
{k:'problema',cmd:'kubectl get nodes',s:()=>({e:[...cp(['api']),...D3(),...A({ab:['Running?','bad']}),...DB('ok',['Running?','bad'])],f:HB([0,1])})},
{k:'conceito',cmd:'kubectl get nodes',s:()=>({e:[...cp(['ctrl']),...D3('node-3 · NotReady'),...A({ab:['Ready: False','bad']}),...DB('ok',['Ready: False','bad'])],f:[...HB([0,1]),['n2','ctrl',2,'bad']]})},
{k:'conceito',cmd:'kubectl describe node node-3',s:()=>({e:[...cp(['ctrl','sched']),...D3('node-3 · NotReady'),...A({ab:['Ready: False','bad']}),...DB('ok',['Ready: False','bad']),...TN('unreachable:NoExecute')],f:HB([0,1])})},
{k:'conceito',s:()=>({e:[...cp(['ctrl']),...D3('node-3 · NotReady'),...A({ab:['tolerationSeconds: 300']}),...DB('ok',['300 s']),...TN()],f:HB([0,1])})},
{k:'solucao',cmd:'kubectl get pods -o wide',s:()=>({e:[...cp(['ctrl','sched']),...D3('node-3 · NotReady'),...A({a2:'dead',ab:['Terminating','bad'],a3:'new'}),...DB('dead',['Terminating','bad']),...TN()],f:HB([0,1]),l:[['sched','a3','d']]})},
{k:'conceito',s:()=>({e:[...cp(['ctrl']),...D3('node-3 · NotReady'),...A({a2:'dead',ab:['Terminating','bad'],a3:'ok'}),...DB('dead',['Terminating','bad']),...TN()],f:HB([0,1])})},
{k:'problema',cmd:'kubectl get pods -l app=db',s:()=>({e:[...cp(['ctrl']),...D3('node-3 · NotReady'),...A({a2:'dead',ab:['Terminating'],a3:'ok'}),...DB('dead',['Terminating','bad']),pod('db1',1,3,'pend','db-0',{ic:'db',b:[tl('waiting'),'bad']}),...TN()],f:HB([0,1])})},
{k:'problema',cmd:'kubectl delete pod db-0 --force --grace-period=0',s:()=>({e:[...cp(['ctrl']),...D3('node-3 · NotReady'),...A({a2:'dead',a3:'ok'}),pod('pv0',2,0,'other','data-0',{ic:'db'}),pod('db1',1,3,'pend','db-0',{ic:'db',b:['Multi-Attach error','bad']}),...TN()],f:[...HB([0,1]),['pv0','db1',2,'bad']]})},
{k:'solucao',cmd:'kubectl taint nodes node-3 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute',s:()=>({e:[...cp(['ctrl']),...D3('node-3 · NotReady'),...A({a2:null,a3:'ok'}),pod('db1',1,3,'new','db-0',{ic:'db'}),pod('pv1',1,5,'other','data-0',{ic:'db'}),...TN('out-of-service')],f:[...HB([0,1]),['pv1','db1',1]]})},
{k:'solucao',cmd:'kubectl taint nodes node-3 node.kubernetes.io/out-of-service-',s:()=>({e:[...cp(['api']),...nodes({2:{st:'new'}}),...A({a2:null,a3:'ok'}),pod('db1',1,3,'ok','db-0',{ic:'db'}),pod('pv1',1,5,'other','data-0',{ic:'db'})],f:HB()})},
{k:'resumo',s:()=>({e:[...cp([]),...nodes(),...A({a2:null,a3:'ok'}),pod('db1',1,3,'ok','db-0',{ic:'db'}),pod('pv1',1,5,'other','data-0',{ic:'db'})],f:HB()})}
]})()},
helm:{min:13,lvl:'int',mod:2,steps:[
{k:'problema',s:()=>({e:[...nodes({},2),...['dev','hml','prod'].map((n,i)=>blk('y'+i,...at(-2+i*8,-15),'paper',n+'.yaml',{s:1.9,h:26,ic:'log',b:[i===2?tl('copyPaste'):null,'bad'].filter(Boolean).length>1?[tl('copyPaste'),'bad']:null})),pod('a0',0,1),pod('a1',1,1)],f:[['y0','a0',1],['y1','a0',1],['y2','a1',1]]})},
{k:'conceito',s:()=>({e:[...nodes({},2),blk('ch',...at(9,-16),'violet','chart',{s:2.3,h:32,ic:'box',b:['templates/ + values.yaml']}),blk('rp',...at(-6,-16),'yellow','repo',{s:2,h:28,ic:'globe',b:['bitnami']})],f:[['rp','ch',1]]})},
{k:'solucao',cmd:'helm install loja bitnami/nginx -n loja --create-namespace',s:()=>({e:[...nodes({},2),blk('ch',...at(9,-16),'violet','chart',{s:2.3,h:32,ic:'box',b:['release: loja']}),pod('a0',0,1,'new','nginx',{ic:'web'}),pod('a1',1,1,'new','nginx',{ic:'web'}),pod('sv',0,3,'new','svc',{ic:'svc'})],f:[['ch','a0',1],['ch','a1',1],['ch','sv',1]]})},
{k:'conceito',cmd:'helm upgrade loja bitnami/nginx --set replicaCount=3 -f values-prod.yaml',s:()=>({e:[...nodes({},2),blk('ch',...at(9,-16),'violet','chart',{s:2.3,h:32,ic:'box'}),blk('vl',...at(-4,-14),'yellow','values-prod.yaml',{s:2,h:26,ic:'log',b:['replicaCount: 3']}),pod('a0',0,1,'ok','nginx',{ic:'web'}),pod('a1',1,1,'ok','nginx',{ic:'web'}),pod('a2',1,3,'new','nginx',{ic:'web'})],l:[['vl','ch']],f:[['ch','a2',1]]})},
{k:'conceito',cmd:'helm history loja && helm rollback loja 1',s:()=>({e:[...nodes({},2),blk('ch',...at(9,-16),'violet','chart',{s:2.3,h:32,ic:'box',b:['rev 1 · 2 · 3']}),pod('a0',0,1,'ok','nginx',{ic:'web'}),pod('a1',1,1,'ok','nginx',{ic:'web'}),pod('a2',1,3,'dead','nginx',{b:['rollback → 1','bad']})]})},
{k:'conceito',cmd:'helm template loja bitnami/nginx > out.yaml',s:()=>({e:[...nodes({},2),blk('ch',...at(9,-16),'violet','chart',{s:2.3,h:32,ic:'box'}),blk('out',...at(-4,-14),'paper','out.yaml',{s:2,h:26,ic:'log',b:['helm template']})],f:[['ch','out',2]]})},
{k:'conceito',s:()=>({e:[...nodes({},2),blk('base',...at(9,-18),'blue','base/',{s:2.2,h:30,ic:'log',b:['deployment · service']}),blk('ov1',...at(2,-9),'green','overlays/dev',{s:2,h:26,ic:'log'}),blk('ov2',...at(16,-9),'orange','overlays/prod',{s:2,h:26,ic:'log'})],l:[['ov1','base'],['ov2','base']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),blk('base',...at(9,-18),'blue','base/',{s:2.2,h:30,ic:'log'}),blk('ov2',...at(16,-9),'orange','overlays/prod',{s:2,h:26,ic:'log',b:['namePrefix · images · patches']})],l:[['ov2','base']]})},
{k:'solucao',cmd:'kubectl apply -k overlays/prod',s:()=>({e:[...nodes({},2),blk('base',...at(9,-18),'blue','base/',{s:2.2,h:30,ic:'log'}),blk('ov2',...at(16,-9),'orange','overlays/prod',{s:2,h:26,ic:'log',b:['apply -k']}),pod('a0',0,1,'new','prod-api'),pod('a1',1,1,'new','prod-api'),pod('a2',1,3,'new','prod-api')],l:[['ov2','base']],f:[['ov2','a0',1],['ov2','a1',1],['ov2','a2',1]]})},
{k:'resumo',s:()=>({e:[...nodes({},2),blk('ch',...at(2,-16),'violet','Helm',{s:2.2,h:30,ic:'box'}),blk('kz',...at(16,-16),'blue','Kustomize',{s:2.2,h:30,ic:'log'}),pod('a0',0,1),pod('a1',1,1)],f:[['ch','a0',1],['kz','a1',1]]})}
]},
workloads:{min:14,lvl:'int',mod:1,steps:[
{k:'contexto',s:()=>({e:[...nodes(),pod('d0',0,1),pod('d1',1,1),pod('d2',2,1),blk('dp',...at(16.9,-15),'blue','Deployment',{s:2.2,h:30,ic:'pod',b:['replicas: 3']})],l:[['dp','d0','d'],['dp','d1','d'],['dp','d2','d']]})},
{k:'conceito',cmd:'kubectl get ds -A',s:()=>({e:[...nodes({2:{st:'new'}}),...[0,1,2].map(i=>pod('ag'+i,i,4,i===2?'new':'v2','agent',{ic:'log'})),pod('d0',0,1),pod('d1',1,1),blk('ds',...at(16.9,-15),'violet','DaemonSet',{s:2.2,h:30,ic:'log',b:[tl('onePerNode')]})],l:[['ds','ag0','d'],['ds','ag1','d'],['ds','ag2','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),...[0,1,2].flatMap(i=>[pod('db'+i,i,1,'ok','db-'+i,{ic:'db'}),pod('pv'+i,i,3,'web','data-'+i,{ic:'db'})]),blk('ss',...at(16.9,-15),'blue','StatefulSet',{s:2.2,h:30,ic:'db',b:['serviceName: db']})],l:[['db0','pv0'],['db1','pv1'],['db2','pv2']]})},
{k:'conceito',s:()=>({e:[...nodes(),pod('db0',0,1,'ok','db-0',{ic:'db',b:['Running','ok']}),pod('db1',1,1,'pend','db-1',{b:[tl('starting')]}),pod('db2',2,1,'pend','db-2',{b:[tl('waiting')]}),blk('ss',...at(16.9,-15),'blue','StatefulSet',{s:2.2,h:30,ic:'db',b:['0 → 1 → 2']})]})},
{k:'conceito',cmd:'kubectl create job relatorio --image=busybox -- sh -c "echo ok"',s:()=>({e:[...nodes(),blk('jb',...at(16.9,-15),'yellow','Job',{s:2.2,h:30,ic:'cal',b:['completions: 3 · parallelism: 2']}),pod('j0',0,1,'new','job-0',{b:['Completed','ok']}),pod('j1',1,1,'ok','job-1',{b:['Running']}),pod('j2',2,1,'pend','job-2')],l:[['jb','j0','d'],['jb','j1','d']]})},
{k:'problema',s:()=>({e:[...nodes(),blk('jb',...at(16.9,-15),'yellow','Job',{s:2.2,h:30,ic:'cal',b:['backoffLimit: 4','bad']}),pod('j0',0,1,'dead','job',{b:['Error']}),pod('j1',1,1,'dead','job'),pod('j2',2,1,'dead','job',{b:['Failed','bad']})]})},
{k:'conceito',cmd:'kubectl create cronjob backup --image=busybox --schedule="0 3 * * *" -- sh -c "date"',s:()=>({e:[...nodes(),blk('cj',...at(9,-17),'orange','CronJob',{s:2.2,h:30,ic:'cal',b:['0 3 * * *']}),blk('jb',...at(22,-12),'yellow','Job',{s:2,h:28,ic:'cal',b:['03:00']}),pod('j0',1,1,'new','backup',{b:['Completed','ok']})],f:[['cj','jb',1],['jb','j0',1]]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('in',0,1,'v2','init',{ic:'loop',b:['wait-for-db · 1º']}),pod('ap',0,2,'pend','app',{b:[tl('waiting')]}),pod('db',1,1,'ok','db',{ic:'db'})],f:[['in','db',2,'hc']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),pod('ap',0,1,'ok','app'),pod('sc',0,3,'v2','proxy',{ic:'svc',b:['sidecar nativo']}),pod('ad',1,1,'ok','app'),pod('ad2',1,3,'v2','adapter',{ic:'log',b:['adapter']})],f:[['sc','ap',1],['ad','ad2',1]]})},
{k:'conceito',cmd:'kubectl patch svc loja -p \'{"spec":{"selector":{"version":"v2"}}}\'',s:()=>({e:[...nodes(),users(6),SV('version=v2'),pod('b0',0,1,'ok','v1'),pod('b1',0,3,'ok','v1'),pod('g0',2,1,'new','v2'),pod('g1',2,3,'new','v2')],f:[['u','sv',2],['sv','g0',1],['sv','g1',1]],l:[['sv','b0','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),users(6),SV('app=loja'),pod('c0',0,1,'ok','v1'),pod('c1',1,1,'ok','v1'),pod('c2',0,3,'ok','v1'),pod('c3',2,1,'v2','v2',{b:['canary 25%']})],f:[['u','sv',2],['sv','c0',1],['sv','c1',1],['sv','c2',1],['sv','c3',1]]})},
{k:'resumo',s:()=>({e:[...nodes(),pod('d0',0,1),pod('ag0',0,4,'v2','agent',{ic:'log'}),pod('db1',1,1,'ok','db-0',{ic:'db'}),pod('ag1',1,4,'v2','agent',{ic:'log'}),pod('j2',2,1,'new','job',{b:['Completed','ok']}),pod('ag2',2,4,'v2','agent',{ic:'log'})]})}
]},
extend:{min:12,lvl:'int',mod:3,steps:[
{k:'contexto',s:()=>({e:[node(1,{lb:'node-2',st:'hi'}),EX.kl(),EX.cri(),EX.cni(),EX.csi()],l:[['kl','cri'],['kl','cni'],['kl','csi']]})},
{k:'conceito',cmd:'crictl ps',s:()=>({e:[node(1,{lb:'node-2'}),EX.kl(),{...EX.cri(),st:'hi'},pod('p0',1,1),pod('p1',1,3)],f:[['kl','cri',2],['cri','p0',1],['cri','p1',1]]})},
{k:'conceito',cmd:'kubectl get csidrivers',s:()=>({e:[node(1,{lb:'node-2'}),EX.kl(),{...EX.csi(),st:'hi'},blk('dk',...at(20,-15),'yellow','disco',{s:1.9,h:26,ic:'db'}),pod('p0',1,1,'ok','db',{ic:'db'})],f:[['kl','csi',1],['csi','dk',2,'heavy']]})},
{k:'conceito',cmd:'ls /etc/cni/net.d',s:()=>({e:[...nodes(),...[0,1,2].map(i=>pod('cn'+i,i,4,'v2','cni',{ic:'svc'})),pod('p0',0,1),pod('p1',1,1),pod('p2',2,1)],f:[['p0','p1',1],['p1','p2',1]]})},
{k:'conceito',cmd:'kubectl apply -f database-crd.yaml',s:()=>({e:[...cp(['api','etcd']),...nodes(),blk('crd',...at(1,-15),'violet','CRD',{s:2.2,h:30,ic:'log',b:['kind: Database']})],f:[['crd','api',2]]})},
{k:'conceito',cmd:'kubectl get databases',s:()=>({e:[...cp(['api','etcd']),...nodes(),blk('crd',...at(1,-15),'violet','CRD',{s:2.2,h:30,ic:'log',b:['kind: Database']}),blk('cr',...at(30,-14),'yellow','loja-db',{s:2,h:28,ic:'db',b:['replicas: 3 · 20Gi']})],f:[['cr','api',1]]})},
{k:'conceito',s:()=>({e:[...cp(['api']),...nodes(),blk('cr',...at(30,-14),'yellow','loja-db',{s:2,h:28,ic:'db'}),pod('op',0,1,'v2','operator',{ic:'loop',b:['reconcile']}),pod('d0',1,0,'new','db-0',{ic:'db'}),pod('d1',2,4,'new','db-1',{ic:'db'}),pod('d2',1,5,'new','db-2',{ic:'db'})],f:[['op','api',2],['op','d0',1],['op','d1',1],['op','d2',1]]})},
{k:'conceito',cmd:'helm install cert-manager jetstack/cert-manager -n cert-manager --create-namespace --set crds.enabled=true',s:()=>({e:[...nodes(),blk('ch',...at(9,-16),'violet','chart',{s:2.2,h:30,ic:'box',b:['cert-manager']}),pod('op',0,1,'new','operator',{ic:'loop'}),blk('crd',...at(24,-14),'violet','CRDs',{s:2,h:28,ic:'log',b:['Certificate · Issuer']})],f:[['ch','op',1],['ch','crd',1]]})},
{k:'conceito',cmd:'kubectl get crd | grep cert-manager',s:()=>({e:[KX(),...cp(['api']),...nodes(),blk('crd',...at(1,-15),'violet','CRD',{s:2.2,h:30,ic:'log',b:['explain database.spec']})],f:[['kc','api',2]]})},
{k:'resumo',s:()=>({e:[...cp(['api']),...nodes(),blk('cr',...at(30,-14),'yellow','loja-db',{s:2,h:28,ic:'db'}),pod('op',0,1,'v2','operator',{ic:'loop'}),pod('d0',1,1,'ok','db-0',{ic:'db'}),pod('d1',2,1,'ok','db-1',{ic:'db'})],f:[['op','api',1]]})}
]},
images:{min:10,lvl:'beg',mod:0,steps:[
{k:'contexto',s:()=>({e:[...IM.stack(5),blk('df',...at(-10,-8),'paper','Dockerfile',{s:2,h:28,ic:'log'})],l:[['df','L4']]})},
{k:'conceito',cmd:'docker build -t loja/api:1.0 .',s:()=>({e:[...IM.stack(5,{}),blk('df',...at(-10,-8),'paper','Dockerfile',{s:2,h:28,ic:'log',b:['FROM · COPY · RUN · CMD']})],l:[['df','L4']]})},
{k:'conceito',s:()=>({e:[...IM.stack(5,{4:'new'}),blk('df',...at(-10,-8),'paper','Dockerfile',{s:2,h:28,ic:'log',b:[tl('onlyCode')]})],l:[['df','L4']]})},
{k:'problema',s:()=>({e:[...IM.stack(5,{2:'new',3:'new',4:'new'}),blk('df',...at(-10,-8),'paper','Dockerfile',{s:2,h:28,ic:'log',b:[tl('wrongOrder'),'bad']})],l:[['df','L2']]})},
{k:'solucao',cmd:'docker push registry.loja.com/api:1.0',s:()=>({e:[...IM.stack(5),blk('reg',...at(22,-14),'yellow','registry',{s:2.2,h:30,ic:'globe',b:['api:1.0']}),...nodes().slice(1),pod('p1',1,1,'new','api'),pod('p2',2,1,'new','api')],f:[['L4','reg',2,'heavy'],['reg','p1',1,'heavy'],['reg','p2',1,'heavy']]})},
{k:'conceito',s:()=>({e:[...IM.stack(5,{},-12,'build'),...IM.stack(2,{},10,'final'),blk('sz',...at(10,-22),'green','~25 MB',{s:1.7,h:22,ic:'box'}),blk('sz2',...at(-12,-30),'red','~900 MB',{s:1.7,h:22,ic:'box'})],f:[['bL4','fL1',1,'heavy']]})},
{k:'tradeoff',s:()=>({e:[...nodes().slice(1),blk('reg',...at(16,-14),'yellow','registry',{s:2.2,h:30,ic:'globe',b:['api:latest ?','bad']}),pod('p1',1,1,'ok','v1',{b:['latest = v1']}),pod('p2',2,1,'v2','v2',{b:['latest = v2','bad']})],f:[['reg','p1',1],['reg','p2',1,'bad']]})},
{k:'conceito',s:()=>({e:[...IM.stack(3,{0:'distroless'},0,'',true),blk('sec',...at(16,-10),'green','USER 1000',{s:2,h:28,ic:'shield',b:['non-root · scan','ok']})],l:[['sec','L2']]})},
{k:'resumo',s:()=>({e:[...IM.stack(2,{},0,'final'),blk('reg',...at(16,-14),'yellow','registry',{s:2.2,h:30,ic:'globe',b:['api:1.0@sha256']}),blk('df',...at(-10,-8),'paper','Dockerfile',{s:2,h:28,ic:'log'})],f:[['fL1','reg',1]]})}
]},
probes:{min:11,lvl:'int',mod:2,steps:[
{k:'contexto',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1',1,1)],f:[['u','sv',2],['sv','p0',1],['sv','p1',1]]})},
{k:'problema',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1',1,1),pod('p2',0,5,'pend','api',{b:[tl('loading'),'bad']})],f:[['u','sv',2],['sv','p0',1],['sv','p1',1],['sv','p2',2,'bad']]})},
{k:'conceito',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1,'ok','api',{b:['GET /healthz']}),pod('p1',1,1),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',2],['sv','p0',1],['sv','p1',1],['k0','p0',2,'hc'],['k1','p1',2,'hc']]})},
{k:'solucao',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1',1,1),pod('p2',0,5,'pend','api',{b:['readiness: '+tl('no'),'bad']}),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',2],['sv','p0',1],['sv','p1',1],['k0','p2',2,'hc']]})},
{k:'solucao',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1',1,1),pod('p2',0,5,'new','api',{b:['readiness: '+tl('yes'),'ok']}),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','p0',1],['sv','p1',1],['sv','p2',1],['k0','p2',1,'hc']]})},
{k:'problema',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1',1,1,'ok','api',{b:[tl('frozen'),'bad']}),pod('p2',0,3),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','p0',2],['sv','p2',2],['k1','p1',2,'hc']]})},
{k:'solucao',cmd:'kubectl get pods -w',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1b',1,1,'new','api',{b:[tl('restarted'),'ok']}),pod('p2',0,3),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','p0',1],['sv','p1b',1],['sv','p2',1],['k1','p1b',1,'hc']]})},
{k:'problema',cmd:'kubectl describe pod relatorios',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1b',1,1),pod('p2',0,3),pod('j0',1,5,'dead','java',{b:['CrashLoopBackOff','bad']}),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','p0',1],['sv','p1b',1],['sv','p2',1],['k1','j0',2,'bad']]})},
{k:'solucao',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1b',1,1),pod('p2',0,3),pod('j1',1,5,'pend','java',{b:['startup: 30 × 10 s']}),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','p0',1],['sv','p1b',1],['sv','p2',1],['k1','j1',2,'hc']]})},
{k:'tradeoff',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1,'pend','api',{b:[tl('restarting'),'bad']}),pod('p1b',1,1,'pend','api',{b:[tl('restarting'),'bad']}),pod('p2',0,5,'pend','api'),pod('db',1,2,'dead','db',{b:[tl('down'),'bad']}),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3,'bad'],['k0','p0',1,'hc'],['k1','p1b',1,'hc']]})},
{k:'resumo',s:()=>({e:[...nodes({},2),UE(6),SVE(),pod('p0',0,1),pod('p1b',1,1),pod('p2',0,3),pod('j1',1,5,'ok','java'),pod('k0',0,3,'other','kubelet',{ic:'srv'}),pod('k1',1,3,'other','kubelet',{ic:'srv'})],f:[['u','sv',3],['sv','p0',1],['sv','p1b',1],['sv','p2',1],['sv','j1',1],['k0','p0',1,'hc'],['k1','j1',1,'hc']]})}
]},
rbac:{min:13,lvl:'int',mod:4,steps:[
{k:'contexto',cmd:'kubectl get clusterrolebindings',s:()=>({e:[...RB.base(),RB.ana('cluster-admin'),RB.ci()],f:[['ana','apis',2]],l:[['apis','ns1','d'],['apis','ns2','d']]})},
{k:'problema',cmd:'kubectl delete pods --all -n financeiro',s:()=>({e:[...RB.base({f0:'dead',f1:'dead'}),RB.ana('cluster-admin'),RB.ci()],f:[['ana','apis',2],['apis','f0',2,'bad'],['apis','f1',2,'bad']]})},
{k:'conceito',s:()=>({e:[...RB.base(),RB.ana(),RB.ci(),...RB.gates()],f:[['ana','g1',2],['g1','g2',2],['g2','g3',2],['g3','apis',2]]})},
{k:'conceito',s:()=>({e:[...RB.base(),RB.ana(tl('user')),RB.ci('ServiceAccount'),blk('grp',...at(-9,-11),'orange',tl('group'),{s:1.9,h:30,ic:'user',b:['devs']})],f:[['ana','apis',1],['grp','apis',1],['ci','apis',1]]})},
{k:'conceito',cmd:'kubectl create role leitor-pods --verb=get,list,watch --resource=pods -n loja',s:()=>({e:[...RB.base({role:1}),RB.ana(),RB.ci()]})},
{k:'conceito',cmd:'kubectl create rolebinding ana-leitora --role=leitor-pods --user=ana -n loja',s:()=>({e:[...RB.base({role:1,rb:1}),RB.ana(),RB.ci()],l:[['ana','rb'],['rb','role']]})},
{k:'solucao',cmd:'kubectl auth can-i delete pods -n financeiro --as ana',s:()=>({e:[...RB.base({role:1,rb:1}),RB.ana(),RB.ci(),{...blk('apis',...RB.API,'violet','API server',{ic:'shield',b:['403 Forbidden','bad']})}],f:[['ana','apis',2],['apis','l0',1],['apis','f0',1,'bad']]})},
{k:'conceito',cmd:'kubectl create clusterrolebinding monitor-view --clusterrole=view --serviceaccount=monitoring:prometheus',s:()=>({e:[...RB.base(),RB.ana(),RB.ci(),blk('cr',...at(18,4),'violet','ClusterRole',{s:2.1,h:32,ic:'log',b:['view']}),blk('crb',...at(18,13),'green','ClusterRoleBinding',{s:2.3,h:30,ic:'link'}),blk('mon',...at(-9,-11),'orange','prometheus',{s:1.9,h:30,ic:'gauge',b:['ServiceAccount']})],l:[['mon','crb'],['crb','cr']],f:[['mon','apis',1],['apis','l0',1],['apis','f0',1]]})},
{k:'conceito',s:()=>({e:[...RB.base({rbv:1,rbv2:1}),RB.ana(),RB.ci(),blk('cr',...at(18,4),'violet','ClusterRole',{s:2.1,h:32,ic:'log',b:['view']})],l:[['rbv','cr'],['rbv2','cr']]})},
{k:'conceito',s:()=>({e:[...RB.base({role:1,rb:1,sa:1}),RB.ana(),RB.ci()],f:[['l0','apis',2]]})},
{k:'tradeoff',cmd:'kubectl auth can-i get secrets -n financeiro --as ana',s:()=>({e:[...RB.base({role:1,rb:1}),RB.ana(),RB.ci(),{...blk('apis',...RB.API,'violet','API server',{ic:'shield',b:['403 Forbidden','bad']})}],f:[['ana','apis',2],['apis','f1',1,'bad']]})},
{k:'resumo',s:()=>({e:[...RB.base({role:1,rb:1,sa:1}),RB.ana(),RB.ci(),blk('cr',...at(18,4),'violet','ClusterRole',{s:2.1,h:32,ic:'log',b:['view']})],l:[['ana','rb'],['rb','role']]})}
]},
/* ---------- Ecossistema e comunidade (KCNA · Cloud Native Architecture). Fontes: docs/kcna-kcsa-references.md ---------- */
ecossistema:{min:12,lvl:'beg',mod:4,steps:(()=>{
const B=(id,p,c,lb,ic,b,o={})=>blk(id,...at(...p),c,lb,{s:2,h:28,ic,b:b?(Array.isArray(b)?b:[b]):null,...o});
const LOJA=(o={})=>[...nodes(),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1,o.a||'ok','api',{b:o.ab}),pod('d2',2,1,'ok','db',{ic:'db'})];
const PRJ=()=>[pod('rt',0,4,'other','containerd',{ic:'box'}),pod('cn',1,4,'other','cilium',{ic:'svc'}),pod('pm',2,4,'other','prometheus',{ic:'gauge'})];
const LV=(hi)=>[B('sb',[-6,-14],hi==='sb'?'yellow':'paper','Sandbox','box',[tl('experimental')]),B('ic',[6,-14],hi==='ic'?'yellow':'paper','Incubating','loop',[tl('growing')]),B('gr',[18,-14],'green','Graduated','shield',[tl('production'),'ok']),B('ar',[30,-14],'grey','Archived','log',[tl('inactive')])];
const VER=(o={})=>[B('v34',[-6,-14],'grey','v1.34','log',['EOL','bad'],{st:'dead'}),B('v35',[6,-14],'blue','v1.35','log',['patches']),B('v36',[18,-14],'blue','v1.36','log',['patches']),B('v37',[30,-14],o.new?'green':'blue','v1.37','log',[o.new?tl('newest'):'patches',o.new?'ok':''])];
return[
{k:'contexto',cmd:'kubectl get pods -A',s:()=>({e:[...LOJA(),...PRJ(),B('hm',[-8,-26],'violet','Helm','box'),B('et',[34,-26],'violet','etcd','db')],f:[['w0','a1',2],['a1','d2',2]]})},
{k:'conceito',s:()=>({e:[...nodes(),B('mono',[-8,-20],'grey','monolith','box',[tl('oneDeploy')]),pod('w0',0,1,'web','web',{ic:'web'}),pod('c0',2,4,'ok','cart'),pod('a1',1,1,'ok','api'),pod('p1',1,4,'v2','pay'),pod('d2',2,1,'ok','db',{ic:'db'})],f:[['w0','a1',2],['c0','p1',2],['a1','d2',2]]})},
{k:'conceito',cmd:'kubectl apply -f api.yaml',s:()=>({e:[...nodes(),B('ym',[-8,-20],'paper','api.yaml','log',['image: api:v2']),pod('w0',0,1,'web','web',{ic:'web'}),pod('a0',0,4,'dead','api:v1'),pod('a1',1,1,'new','api:v2'),pod('a2',2,1,'new','api:v2')],f:[['ym','a1',2],['ym','a2',2]]})},
{k:'conceito',s:()=>({e:[B('cncf',[16,-26],'violet','CNCF','globe',['Linux Foundation'],{s:2.4,h:34}),B('k8s',[-6,-14],'blue','Kubernetes','pod'),B('pm',[16,-10],'orange','Prometheus','gauge'),B('hm',[36,-14],'yellow','Helm','box')],l:[['cncf','k8s'],['cncf','pm'],['cncf','hm']]})},
{k:'conceito',s:()=>({e:[...LV('gr')],f:[['sb','ic',2],['ic','gr',2]]})},
{k:'conceito',s:()=>({e:[...LOJA(),pod('rt',0,4,'other','containerd',{ic:'box'}),pod('cn',1,4,'other','cilium',{ic:'svc'}),pod('ot',2,4,'other','otel',{ic:'gauge'}),pod('fc',2,3,'other','falco',{ic:'shield'}),B('ag',[-8,-26],'orange','Argo CD','loop'),B('pm',[34,-26],'orange','Prometheus','gauge')],f:[['ot','pm',2],['ag','a1',1]]})},
{k:'conceito',cmd:'crictl info',s:()=>({e:[node(1,{lb:'node-2'}),EX.kl(),EX.cri(),EX.cni(),EX.csi(),B('oci',[42,-24],'blue','OCI','box',[tl('imageSpec')])],l:[['kl','cri'],['kl','cni'],['kl','csi'],['oci','cri','d']]})},
{k:'conceito',s:()=>({e:[B('kep',[16,-14],'paper','KEP','log',['sig-network'],{s:2.3,h:32}),B('sn',[-6,-14],'blue','SIG Network','svc'),B('sd',[4,-28],'blue','SIG Node','srv'),B('ss',[30,-26],'blue','SIG Security','lock'),B('st',[38,-10],'violet','Steering','user',[tl('escalations')])],f:[['sn','kep',2]],l:[['sd','kep'],['ss','kep'],['st','kep','d']]})},
{k:'conceito',cmd:'kubectl version',s:()=>({e:[...VER()]})},
{k:'solucao',s:()=>({e:[B('you',[-8,-14],'orange',tl('you'),'user'),B('iss',[4,-20],'paper','issue','log',['/sig network']),B('pr',[18,-24],'paper','PR','link',['/lgtm']),B('ap',[32,-12],'green','approver','shield',['/approve','ok'])],f:[['you','iss',2],['iss','pr',2],['pr','ap',2]]})},
{k:'resumo',s:()=>({e:[...LOJA(),...PRJ(),B('cncf',[-8,-26],'violet','CNCF','globe',['graduated','ok']),B('kep',[34,-26],'paper','KEP','log',['v1.37'])],l:[['cncf','rt'],['cncf','pm']]})}
]})()},
tudo:{min:5,lvl:'beg',mod:4,steps:[
{k:'resumo',s:()=>({e:[...cp([],at(-3,-16)),...nodes(),users(9),ING(),SV('HPA 2–10'),pod('t0',0,1,'ok','api',{m:41}),pod('t1',1,1,'ok','api',{m:39}),pod('t2',2,1,'ok','api',{m:40}),pod('t3',1,3,'ok','api',{m:42})],f:[['u','ing',3],['ing','sv',3],['sv','t0',1],['sv','t1',1],['sv','t2',1],['sv','t3',1]]})},
{k:'resumo',s:()=>({e:[...cp(['api','etcd','sched','ctrl'],at(-3,-16)),...nodes({0:{st:'hi'},1:{st:'hi'},2:{st:'hi'}}),users(9),ING(),SV('HPA 2–10'),pod('t0',0,1),pod('t1',1,1),pod('t2',2,1),pod('t3',1,3)],l:[['cp','n0','d'],['cp','n1','d']],f:[['u','ing',3],['ing','sv',3],['sv','t0',1],['sv','t1',1],['sv','t2',1],['sv','t3',1]]})},
{k:'resumo',cmd:'kubectl get all',s:()=>({e:[...cp(['api','etcd','sched','ctrl'],at(-3,-16)),...nodes(),users(9),ING(),SV(),pod('t0',0,1),pod('t1',1,1),pod('t2',2,1),pod('t3',1,3)],f:[['u','ing',3],['ing','sv',3],['sv','t0',1],['sv','t1',1],['sv','t2',1],['sv','t3',1]]})}
]},
/* ---------- Modelo de ameaças (KCSA · visão geral, ameaças e frameworks). Fontes: docs/kcna-kcsa-references.md ---------- */
ameacas:{min:16,lvl:'int',mod:5,steps:(()=>{
const B=(id,p,c,lb,ic,b,o={})=>blk(id,...at(...p),c,lb,{s:2,h:28,ic,b:b?(Array.isArray(b)?b:[b]):null,...o});
const AP=(o={})=>[pod('w0',0,1,o.w||'web','web',{ic:'web',b:o.wb}),pod('a1',1,1,o.a||'ok','api',{b:o.ab}),pod('d2',2,1,'ok','db',{ic:'db',b:o.db})];
const X=b=>B('x',[-8,-14],'red',tl('attacker'),'user',b?[b,'bad']:null,{s:1.9,h:30});
const C4=(b={})=>[{id:'cl',t:'slab',x:-1.5,y:-2,w:16,d:11,th:10,c:'blue',lb:'Cloud',st:b.cl?'hi':''},{id:'cs',t:'slab',x:0.5,y:-0.5,w:12,d:8,z:10,th:10,c:'violet',lb:'Cluster',lr:1,st:b.cs?'hi':''},{id:'ct',t:'slab',x:3,y:1.2,w:7,d:4.6,z:20,th:10,c:'orange',lb:'Container',lr:1,st:b.ct?'hi':''},blk('cc',...[6.5,3.5],'green','Code',{z:30,s:1.8,h:28,ic:'log',b:b.cc?[b.cc]:null,st:b.code?'hi':''})];
const DV=()=>B('dev',[-8,-14],'paper','git','link');
const CI=b=>B('ci',[4,-20],'orange','CI','loop',b);
const REG=b=>B('reg',[18,-24],'blue','registry','db',b);
return[
{k:'contexto',s:()=>({e:[...cp([]),...nodes(),...AP(),X('?')],f:[['x','w0',2,'bad']]})},
{k:'conceito',s:()=>({e:[...C4()]})},
{k:'conceito',s:()=>({e:[...C4({cc:'TLS · deps',code:1})]})},
{k:'conceito',s:()=>({e:[...cpb(['api'],{api:{b:['6443 · TLS']}}),...nodes({1:{st:'hi'}}),...AP({ab:['ns: loja']}),pod('kl1',1,4,'other','kubelet',{ic:'srv',b:['10250']}),users(4,...at(-8,-20))],f:[['u','w0',2]],l:[['cp','kl1','d']]})},
{k:'conceito',cmd:'kubectl get secret db-cred -o yaml',s:()=>({e:[KX(),...cp(['api','etcd']),...nodes(),...AP(),pod('kl1',1,5,'other','kubelet',{ic:'srv'})],f:[['kc','api',2,'tls'],['api','etcd',1,'tls'],['api','kl1',1,'tls']]})},
{k:'conceito',s:()=>({e:[...cp([]),...nodes(),...AP({w:'web',wb:['S · T · R','bad'],db:['I · D · E','bad']}),X('STRIDE')],f:[['x','w0',2,'bad']]})},
{k:'problema',s:()=>({e:[...cp([]),...nodes(),...AP({w:'web',wb:[tl('invaded'),'bad']}),pod('cj',1,4,'web','CronJob',{ic:'cal',b:['*/5 * * * *','bad']}),pod('sp',2,4,'web','static',{ic:'pod',b:['manifests/','bad']}),X()],f:[['x','w0',2,'bad']]})},
{k:'problema',s:()=>({e:[...nodes(),pod('w0',0,1,'web','web',{ic:'web'}),pod('m1',1,1,'web','miner',{ic:'box',m:99}),pod('a4',1,4,'pend','api',{b:['Pending','bad']}),pod('d2',2,1,'ok','db',{ic:'db'}),X()],f:[['x','m1',2,'bad']]})},
{k:'problema',s:()=>({e:[...nodes(),...AP({w:'web',wb:[tl('invaded'),'bad']}),pod('dn',1,4,'other','CoreDNS',{ic:'svc'}),X()],f:[['x','w0',2,'bad'],['w0','a1',2,'bad'],['w0','dn',1,'bad']]})},
{k:'conceito',s:()=>({e:[...nodes(),...AP({w:'web',wb:['Initial Access','bad'],ab:['Lateral Movement','bad'],db:['Impact','bad']}),X()],f:[['x','w0',2,'bad'],['w0','a1',2,'bad'],['a1','d2',2,'bad']]})},
{k:'conceito',cmd:'kube-bench run',s:()=>({e:[...cp([]),...nodes(),...AP(),B('cis',[-8,-14],'orange','CIS','gauge',['kube-bench']),B('nsa',[-8,-26],'blue','NSA/CISA','shield',['v1.2']),B('nist',[36,-14],'blue','NIST','log',['SP 800-190'])],l:[['cis','cp','d'],['nist','a1','d']]})},
{k:'conceito',cmd:'cosign verify-attestation --type slsaprovenance --key cosign.pub registry.loja.com/api:v3',s:()=>({e:[DV(),CI(['SLSA L2','ok']),REG(['provenance · SBOM','ok']),...nodes(),pod('a1',1,1,'new','api')],f:[['dev','ci',2],['ci','reg',2],['reg','a1',2]]})},
{k:'solucao',s:()=>({e:[...cp(['api']),...nodes(),...AP({a:'new'}),B('adm',[-8,-14],'violet','admission','shield',['PSA · VAP','ok']),pod('fc',2,4,'other','falco',{ic:'shield'}),B('cis',[36,-14],'orange','kube-bench','gauge',['PASS','ok'])],l:[['adm','cp','d'],['cis','cp','d']]})},
{k:'resumo',s:()=>({e:[...C4({cc:'✓',code:1})]})}
]})()},
hardening:{min:14,lvl:'adv',mod:5,steps:(()=>{
const KL=(b={})=>[0,1,2].map(i=>pod('kl'+i,i,4,'other','kubelet',{ic:'srv',b:b[i]}));
const AP=(o={})=>[pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,1,o.a1||'ok','api',{b:o.ab}),pod('x',2,1,o.x||'other','app',{ic:'box',b:o.xb})];
const KBN=b=>blk('kb',...at(-6,-12),'orange','kube-bench',{s:2.1,h:30,ic:'gauge',b});
const MD=b=>blk('md',...at(36,-14),'red','169.254.169.254',{s:2.1,h:30,ic:'globe',b});
const POL=b=>blk('pol',...at(40,-2),'violet','NetworkPolicy',{s:2.1,h:30,ic:'shield',b});
return[
{k:'contexto',s:()=>({e:[...cpb(['api'],{api:{b:[':6443']},etcd:{b:[':2379']}}),...nodes(),...KL({0:[':10250']}),...AP(),MD()]})},
{k:'conceito',cmd:'kube-bench run --targets master',s:()=>({e:[...cp(['api','etcd','sched','ctrl']),...nodes(),...KL(),...AP(),KBN(['[FAIL] 1.2.x','bad'])],l:[['kb','cp','d']]})},
{k:'solucao',cmd:'vi /etc/kubernetes/manifests/kube-apiserver.yaml',s:()=>({e:[...cpb(['api'],{api:{b:['--profiling=false','ok']}}),...nodes(),...KL(),...AP(),KBN(['[PASS]','ok'])],l:[['kb','cp','d']]})},
{k:'problema',cmd:'crictl ps -a | grep kube-apiserver',s:()=>({e:[...cpb([],{api:{c:'red',b:['Exited','bad']}}),...nodes(),...KL(),...AP(),KBN()],f:[['kl0','cp',2,'bad']]})},
{k:'conceito',s:()=>({e:[...cpb(['api'],{api:{b:['Node,RBAC']}}),...nodes(),...KL({1:['NodeRestriction','ok']}),...AP(),blk('anon',...at(-6,-12),'grey','system:anonymous',{s:2.1,h:30,ic:'user',b:['403','bad']})],f:[['anon','cp',2,'bad'],['kl1','cp',1]]})},
{k:'solucao',cmd:'kubectl patch sa default -n loja -p \'{"automountServiceAccountToken":false}\'',s:()=>({e:[...cp(['api']),...nodes(),...KL(),...AP({a1:'new',ab:['token: não','ok']})]})},
{k:'problema',cmd:'kubectl exec app -- curl -s 169.254.169.254',s:()=>({e:[...cp([]),...nodes(),...KL(),...AP({x:'web',xb:[tl('invaded'),'bad']}),MD([tl('cloudCreds'),'bad'])],f:[['x','md',2]]})},
{k:'solucao',cmd:'kubectl apply -f deny-metadata.yaml',s:()=>({e:[...cp([]),...nodes(),...KL(),...AP({x:'web'}),MD(),POL(['except /32'])],l:[['pol','x','d']],f:[['x','md',2,'bad']]})},
{k:'solucao',cmd:'kubectl create secret tls loja-tls --cert=tls.crt --key=tls.key',s:()=>({e:[...nodes(),users(6),{...ING(),b:['TLS · loja.com','ok']},blk('sec',...at(4,-24),'yellow','loja-tls',{s:1.9,h:28,ic:'lock'}),SV(),pod('a0',0,1),pod('a1',1,1),pod('a2',2,1)],l:[['sec','ing','d']],f:[['u','ing',2],['ing','sv',2],['sv','a0',1],['sv','a1',1],['sv','a2',1]]})},
{k:'conceito',cmd:'sha512sum /usr/bin/kubelet',s:()=>({e:[...cp([]),...nodes(),...KL({0:['sha512 ✓','ok'],1:['sha512 ✓','ok'],2:['sha512 ≠','bad']}),...AP()]})},
{k:'conceito',cmd:'grep -E "bind-address|profiling|service-account" /etc/kubernetes/manifests/kube-controller-manager.yaml',s:()=>({e:[...cpb(['ctrl','sched'],{ctrl:{b:['SA por controller','ok']},sched:{b:['127.0.0.1','ok']}}),...nodes(),...KL(),pod('kp1',1,5,'other','kube-proxy',{ic:'svc',b:['127.0.0.1:10249']}),...AP()]})},
{k:'conceito',cmd:'ls -l ~/.kube/config',s:()=>({e:[KX(),...cp(['api']),...nodes(),...AP(),blk('kcf',...at(-6,-12),'yellow','kubeconfig',{s:2,h:28,ic:'lock',b:['chmod 600','ok']}),blk('oidc',...at(-10,-28),'violet','OIDC',{s:2,h:28,ic:'user',b:['token 1h','ok']})],l:[['kcf','kc','d'],['oidc','kc','d']],f:[['kc','api',2,'tls']]})},
{k:'resumo',s:()=>({e:[...cpb(['api'],{api:{b:['CIS ✓','ok']}}),...nodes(),...KL(),...AP({a1:'new'}),MD(),POL()],l:[['pol','x','d']],f:[['x','md',1,'bad']]})}
]})()},
sistema:{min:13,lvl:'adv',mod:5,steps:(()=>{
const SVC=(o={})=>[pod('s0',0,0,'other','kubelet',{ic:'srv'}),pod('s1',0,1,'other','containerd',{ic:'box'}),pod('s2',0,2,'other','sshd',{ic:'term',b:o.ssh}),...(o.apache===null?[]:[pod('s3',0,3,o.apache||'web','apache2',{ic:'web',b:o.ab})]),...(o.cups===null?[]:[pod('s4',0,4,o.cups||'web','cups',{ic:'log',b:o.cb})])];
const CPP=(b={})=>[pod('ke',0,0,'v2','etcd',{ic:'db',b:b.e}),pod('ka',0,2,'v2','apiserver',{ic:'api',b:b.a}),pod('ks',0,3,'v2','sched',{ic:'cal',b:b.s}),pod('kc2',0,5,'v2','ctrl-mgr',{ic:'loop',b:b.c})];
const KLW=(b={})=>[pod('k1',1,4,'other','kubelet',{ic:'srv',b:b[1]}),pod('k2',2,4,'other','kubelet',{ic:'srv',b:b[2]})];
const WEB=(i,st,b)=>pod('wb'+i,i,1,st||'web','web',{ic:'web',b});
const AA=(b,id='aa',p=at(12,-16))=>blk(id,...p,'violet','AppArmor',{s:2,h:28,ic:'shield',b});
return[
{k:'contexto',cmd:'ss -tlnp',s:()=>({e:[node(0,{lb:'node-1'}),...SVC({ab:[':80','bad'],cb:[':631','bad']})]})},
{k:'solucao',cmd:'systemctl disable --now apache2 cups',s:()=>({e:[node(0,{lb:'node-1'}),...SVC({apache:'dead',cups:'dead',ab:[tl('removed')],cb:[tl('removed')]})]})},
{k:'conceito',s:()=>({e:[...KA.n(),...CPP({e:['2379-2380'],a:['6443'],s:['10259'],c:['10257']}),...KLW({1:['10250'],2:['10250']})]})},
{k:'solucao',cmd:'ufw default deny incoming',s:()=>({e:[...KA.n(),...CPP({e:['2379-2380','bad'],a:['6443','ok']}),...KLW(),users(4,...at(-8,-14))],f:[['u','ka',2],['u','ke',2,'bad']]})},
{k:'conceito',cmd:'id ana',s:()=>({e:[...KA.n(),...CPP(),...KLW(),users(4,...at(-8,-14),'ssh'),blk('iam',...at(30,-14),'orange','IAM',{s:2.1,h:30,ic:'user',b:[tl('minimum'),'ok']})],f:[['u','n0',1]],l:[['iam','n2','d']]})},
{k:'conceito',cmd:'aa-status',s:()=>({e:[...KA.n(),...KLW(),WEB(1),AA(['k8s-deny-write'])],l:[['aa','n1','d']]})},
{k:'solucao',cmd:'kubectl exec web -- touch /tmp/x',s:()=>({e:[...KA.n(),...KLW(),WEB(1,'new',['Permission denied','ok']),AA(['Localhost'])],l:[['aa','wb1','d']]})},
{k:'tradeoff',cmd:'kubectl describe pod web-2',s:()=>({e:[...KA.n(),...KLW(),WEB(1,'new'),WEB(2,'dead',[tl('noProfile'),'bad']),AA()],l:[['aa','wb1','d']]})},
{k:'conceito',s:()=>({e:[...KA.n(),...KLW(),WEB(1,'new'),WEB(2,'new'),blk('sc',...at(34,-16),'violet','seccomp',{s:2,h:28,ic:'shield',b:['RuntimeDefault']}),AA()],l:[['sc','wb2','d'],['aa','wb1','d']]})},
{k:'resumo',s:()=>({e:[...KA.n(),...CPP(),...KLW(),WEB(1,'new'),WEB(2,'new'),AA(),blk('sc',...at(34,-16),'violet','seccomp',{s:2,h:28,ic:'shield'})],l:[['sc','wb2','d'],['aa','wb1','d']]})}
]})()},
isolamento:{min:14,lvl:'adv',mod:5,steps:(()=>{
const T=(o={})=>[node(0,{id:'ns1',lb:'ns: tenant-a'}),node(1,{id:'nsb',lb:'ns: tenant-b'}),node(2,{id:'ns2',lb:'node-3'}),pod('ta',0,1,'ok','app-a',{b:o.ab}),pod('tb',1,1,o.tb||'web','app-b',{ic:'web',b:o.bb})];
const ET=b=>blk('etcd',...at(-6,-12),'violet','etcd',{s:2.1,h:30,ic:'db',b});
const API=b=>blk('apis',...at(17,-15),'violet','API server',{ic:'api',b});
const ENC=b=>blk('enc',...at(30,-24),'green','EncryptionConfiguration',{s:2,h:28,ic:'lock',b});
const SB=(st,b)=>pod('gv',2,1,st||'new','app-b',{ic:'box',b});
const SEC=()=>blk('sec',...at(30,-24),'yellow','Secret',{s:2.1,h:30,ic:'lock'});
return[
{k:'contexto',s:()=>({e:[...T(),API(),ET(),SEC()],l:[['sec','apis','d'],['apis','etcd','d']]})},
{k:'problema',cmd:'etcdctl get /registry/secrets/loja/db-pass',s:()=>({e:[...T(),API(),ET([tl('plainPwd'),'bad'])],f:[['apis','etcd',2]]})},
{k:'solucao',cmd:'grep encryption-provider-config /etc/kubernetes/manifests/kube-apiserver.yaml',s:()=>({e:[...T(),API(['aescbc','ok']),ET(['k8s:enc:aescbc:v1:','ok']),ENC()],l:[['enc','apis','d']],f:[['apis','etcd',2]]})},
{k:'conceito',cmd:'kubectl get secrets -A -o json | kubectl replace -f -',s:()=>({e:[...T(),API(),ET(['100%','ok']),ENC()],l:[['enc','apis','d']],f:[['apis','etcd',3]]})},
{k:'conceito',s:()=>({e:[...T({ab:['volume','ok'],bb:['403','bad']}),API(),SEC()],l:[['sec','apis','d']],f:[['ta','apis',1],['tb','apis',1,'bad']]})},
{k:'conceito',cmd:'kubectl label ns tenant-a pod-security.kubernetes.io/enforce=restricted',s:()=>({e:[...T({ab:['RBAC · quota'],bb:['RBAC · quota']}),blk('pol',...at(30,-12),'violet','NetworkPolicy',{s:2.2,h:30,ic:'shield'})],f:[['ta','tb',2,'bad']]})},
{k:'problema',s:()=>({e:[...T(),SB('web',[tl('sharedKernel'),'bad']),blk('kern',...at(30,-14),'red','kernel',{s:2.2,h:30,ic:'srv'})],f:[['gv','kern',2,'bad']]})},
{k:'solucao',cmd:'kubectl get runtimeclass',s:()=>({e:[...T(),SB('new',['runsc','ok']),blk('kern',...at(30,-14),'grey','kernel',{s:2.2,h:30,ic:'srv'}),blk('rc',...at(44,-2),'green','RuntimeClass',{s:2,h:28,ic:'box',b:['gvisor']})],l:[['rc','gv','d']],f:[['gv','kern',1]]})},
{k:'conceito',s:()=>({e:[...T({ab:['mTLS','ok'],bb:['mTLS','ok']}),blk('mesh',...at(30,-12),'violet','Istio · Cilium',{s:2.2,h:30,ic:'lock'})],f:[['ta','tb',2]],l:[['mesh','tb','d']]})},
{k:'tradeoff',s:()=>({e:[...T({ab:['+ proxy'],bb:['+ proxy']}),SB('new',['+ ms']),blk('mesh',...at(30,-12),'violet','Istio · Cilium',{s:2.2,h:30,ic:'lock'})],f:[['ta','tb',2]]})},
{k:'resumo',s:()=>({e:[...T({ab:['mTLS','ok'],bb:['mTLS','ok']}),SB(),API(['aescbc','ok']),ET(['k8s:enc:…','ok']),ENC()],l:[['enc','apis','d']],f:[['apis','etcd',1],['ta','tb',1]]})}
]})()},
supply:{min:14,lvl:'adv',mod:5,steps:(()=>{
const DEV=()=>blk('dev',...at(-8,-14),'paper','git',{s:2,h:28,ic:'link'});
const CI=b=>blk('ci',...at(4,-20),'orange','CI',{s:2.1,h:30,ic:'loop',b});
const REG=b=>blk('reg',...at(18,-24),'blue','registry',{s:2.2,h:32,ic:'db',b});
const TV=b=>blk('tv',...at(-8,-26),'yellow','trivy',{s:2,h:28,ic:'gauge',b});
const P=(o={})=>[...nodes(),pod('p0',0,1,o.st||'new','api',{b:o.b}),pod('p1',1,1,o.st||'new','api'),...(o.x?[pod('x',2,1,'dead','miner',{ic:'box',b:o.x})]:[])];
const ADM=b=>blk('adm',...at(32,-12),'violet','admission',{s:2.1,h:30,ic:'shield',b});
return[
{k:'contexto',s:()=>({e:[DEV(),CI(),REG(),...P({st:'ok'})],f:[['dev','ci',2],['ci','reg',2],['reg','p1',2]]})},
{k:'conceito',cmd:'podman build -t loja/api:v2 .',s:()=>({e:[DEV(),CI(['distroless · nonroot','ok']),REG(),...P({st:'ok'})],f:[['dev','ci',2],['ci','reg',1]]})},
{k:'problema',cmd:'trivy image --severity HIGH,CRITICAL loja/api:v2',s:()=>({e:[DEV(),CI(),REG(['CRITICAL: 2','bad']),TV(),...P({st:'ok'})],l:[['tv','reg','d']]})},
{k:'solucao',cmd:'trivy image --severity HIGH,CRITICAL loja/api:v3',s:()=>({e:[DEV(),CI(),REG(['CRITICAL: 0','ok']),TV(),...P()],l:[['tv','reg','d']],f:[['reg','p1',2]]})},
{k:'conceito',cmd:'trivy image --format cyclonedx --output sbom.json loja/api:v3',s:()=>({e:[DEV(),CI(['SBOM','ok']),REG(['sbom.json']),...P()],f:[['ci','reg',1]]})},
{k:'conceito',cmd:'kubesec scan pod.yaml',s:()=>({e:[DEV(),CI(['kubesec · kube-linter']),REG(),...P()],f:[['dev','ci',2]]})},
{k:'solucao',cmd:'cosign verify --key cosign.pub registry.loja.com/api:v3',s:()=>({e:[DEV(),CI(['cosign sign','ok']),REG([tl('signed'),'ok']),...P()],f:[['ci','reg',2],['reg','p1',1]]})},
{k:'solucao',cmd:'kubectl run x --image=docker.io/evil/miner',s:()=>({e:[DEV(),CI(),REG(),ADM(['registry.loja.com/*']),...P({x:['denied','bad']})],l:[['adm','x','d']]})},
{k:'tradeoff',cmd:'kubectl set image deploy/api api=registry.loja.com/api@sha256:<digest>',s:()=>({e:[DEV(),CI(),REG(['@sha256','ok']),...P({b:[tl('pinned')]})],f:[['reg','p1',2]]})},
{k:'conceito',cmd:'kubectl get validatingadmissionpolicies',s:()=>({e:[DEV(),CI(),REG(),ADM(['VAP · CEL','ok']),...P({x:['denied: :latest','bad']})],l:[['adm','x','d']]})},
{k:'resumo',s:()=>({e:[DEV(),CI(['scan · sign','ok']),REG(['✓','ok']),ADM(),...P()],f:[['dev','ci',1],['ci','reg',1],['reg','p1',1]]})}
]})()},
runtime:{min:14,lvl:'adv',mod:5,steps:(()=>{
const N=(o={})=>[...nodes({1:{st:o.n1}}),pod('w0',0,1,'web','web',{ic:'web'}),pod('a1',1,0,o.a1||'ok','api',{b:o.ab}),pod('d2',2,1,'ok','db',{ic:'db'}),pod('fa',1,5,'other','falco',{ic:'gauge',b:o.fb})];
const API=b=>blk('apis',...at(17,-15),'violet','API server',{ic:'api',b});
const AUD=b=>blk('aud',...at(30,-24),'yellow','audit.log',{s:2,h:28,ic:'log',b});
const HK=()=>users(1,...at(-8,-14),tl('attacker'));
return[
{k:'contexto',cmd:'kubectl exec -it api -- sh',s:()=>({e:[...N({a1:'web',ab:['sh','bad']}),HK()],f:[['u','a1',2,'bad']]})},
{k:'conceito',s:()=>({e:[...N({a1:'web',fb:['syscalls']}),HK()],f:[['a1','fa',2,'hc']]})},
{k:'solucao',cmd:'journalctl -u falco --since "10 min ago"',s:()=>({e:[...N({a1:'web',ab:['Terminal shell','bad'],fb:['Notice','bad']}),HK()],f:[['fa','a1',2,'bad']]})},
{k:'conceito',s:()=>({e:[...N({a1:'web',ab:['CPU 100%','bad']}),blk('ext',...at(36,-14),'red','pool.miner:3333',{s:2,h:28,ic:'globe'})],f:[['a1','ext',2,'bad']]})},
{k:'conceito',s:()=>({e:[...N({a1:'dead',ab:['?','bad']}),HK(),API(),AUD()],f:[['u','a1',1,'bad']],l:[['apis','aud','d']]})},
{k:'solucao',cmd:'kubectl get pod api -o jsonpath=\'{.spec.containers[*].securityContext}\'',s:()=>({e:[...N({a1:'new',ab:['readOnlyRootFilesystem','ok']}),HK()],f:[['u','a1',2,'bad']]})},
{k:'conceito',s:()=>({e:[...N(),API(['policy.yaml']),AUD(['Metadata'])],f:[['apis','aud',2]]})},
{k:'solucao',cmd:'grep audit /etc/kubernetes/manifests/kube-apiserver.yaml',s:()=>({e:[...N(),API(['--audit-log-path','ok']),AUD(['+ JSON','ok'])],f:[['apis','aud',2]]})},
{k:'problema',cmd:'grep \'"resource":"secrets"\' /var/log/kubernetes/audit/audit.log | grep \'"verb":"delete"\'',s:()=>({e:[...N(),API(),AUD(['user: ci-bot','bad'])],f:[['apis','aud',1]]})},
{k:'resumo',s:()=>({e:[...N({a1:'new',fb:['✓','ok']}),API(),AUD(['✓','ok'])],f:[['apis','aud',1],['a1','fa',1,'hc']]})}
]})()},

/* ---------- Módulo 07: Extras (fora das provas). Fontes: docs/extras-references.md ---------- */
istio:{min:20,lvl:'adv',mod:6,extra:true,steps:(()=>{
const AP=(st={})=>[pod('w0',0,0,'web','web',{ic:'web',b:st.w}),pod('a1',1,0,'ok','api',{b:st.a1}),pod('a2',2,3,'ok','api',{b:st.a2})];
const X=b=>pod('x',0,5,'other',tl('attacker'),{ic:'user',b:b?[b,'bad']:null});
const RP=b=>pod('rp',0,5,'v2','report',{ic:'log',b:b?[b[0],b[1]||'']:null});
const ZT=b=>[0,1,2].map(i=>pod('z'+i,i,5,'v2','ztunnel',{ic:'shield',b:i===0&&b?[b]:null}));
const IOD=b=>blk('iod',...at(30,-12),'violet','istiod',{s:2.2,h:32,ic:'lock',b:b?[b]:null});
const MF=[['w0','a1',2,'tls'],['w0','a2',2,'tls']];
const ZTF=[['z0','z1',2,'tls'],['z0','z2',2,'tls']];
const GW=()=>blk('gw',...at(16.9,-18),'yellow','Gateway',{ic:'globe',b:['istio']});
const ZN=()=>({id:'bn',t:'slab',x:0,y:-1,w:13,d:9,th:12,c:'paper',lb:'node-1'});
const ZP=()=>({id:'zp',t:'slab',x:0.8,y:0,w:11.4,d:4.6,z:12,th:10,c:'yellow',lb:'pod web · iptables → :15001',lr:1});
return[
{k:'contexto',s:()=>({e:[...nodes(),...AP({a1:[tl('plain'),'bad']}),X()],f:[['w0','a1',2],['w0','a2',2],['x','a1',2]]})},
{k:'conceito',s:()=>({e:[...nodes(),...AP(),IOD('CA · xDS')],l:[['iod','w0','d'],['iod','a1','d'],['iod','a2','d']]})},
{k:'conceito',cmd:'kubectl label namespace default istio-injection=enabled',s:()=>({e:[ZN(),ZP(),blk('ca',3,2.3,'orange','web',{z:22,s:2,h:32,ic:'box'}),blk('cl',10,2.3,'violet','istio-proxy',{z:22,s:2,h:32,ic:'shield',b:['Envoy']}),blk('out',10,6.9,'blue','api',{z:12,s:2,h:30,ic:'pod',b:['node-2']})],f:[['ca','cl',2],['cl','out',2,'tls']]})},
{k:'conceito',s:()=>({e:[...nodes(),...AP({w:['sa/web'],a1:['sa/api']}),IOD('CA')],l:[['iod','w0','d'],['iod','a1','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),...AP({a1:['PERMISSIVE']}),IOD(),X(tl('plain'))],f:[...MF,['x','a1',2]]})},
{k:'solucao',cmd:'kubectl apply -n default -f peer-authentication.yaml',s:()=>({e:[...nodes(),...AP({a1:['STRICT','ok']}),IOD(),X(tl('rejected'))],f:[...MF,['x','a1',2,'bad']]})},
{k:'problema',s:()=>({e:[...nodes(),...AP({a1:['STRICT','ok']}),IOD(),RP([tl('compromised'),'bad'])],f:[...MF,['rp','a1',2,'tls']]})},
{k:'solucao',cmd:'kubectl apply -n default -f allow-web-to-api.yaml',s:()=>({e:[...nodes(),...AP({a1:['ALLOW: sa/web','ok']}),IOD(),RP(['403','bad'])],f:[...MF,['rp','a1',2,'bad']]})},
{k:'conceito',s:()=>({e:[...nodes(),...AP(),blk('prom',...at(30,-12),'yellow','Prometheus',{s:2.2,h:30,ic:'gauge',b:[':15090']})],f:MF,l:[['prom','w0','d'],['prom','a1','d'],['prom','a2','d']]})},
{k:'conceito',cmd:'kubectl label namespace default istio.io/dataplane-mode=ambient',s:()=>({e:[...nodes(),...AP(),IOD(),...ZT('HBONE :15008')],f:ZTF})},
{k:'conceito',cmd:'istioctl waypoint apply -n default --enroll-namespace',s:()=>({e:[...nodes(),...AP(),...ZT(),blk('wp',...at(16.9,-6.1),'violet','waypoint',{ic:'shield',b:['L7']})],f:[['z0','wp',2,'tls'],['wp','z1',2,'tls'],['wp','z2',2,'tls']]})},
{k:'problema',cmd:'kubectl get pods -l app=api -o wide',s:()=>({e:[...nodes(),pod('w0',0,0,'web','web',{ic:'web',b:['gRPC · HTTP/2']}),pod('a1',1,0,'web','api',{m:95}),pod('a2',2,3,'ok','api',{b:[tl('idle')]}),pod('a3',1,3,'ok','api',{b:[tl('idle')]})],f:[['w0','a1',3,'heavy']]})},
{k:'tradeoff',s:()=>({e:[...nodes(),...AP({a1:['L4 ✓']}),...ZT(),blk('wp',...at(16.9,-6.1),'violet','waypoint',{ic:'shield',b:['L7 ✓']}),RP(['DENY L7?','bad'])],f:[['z0','wp',2,'tls'],['wp','z1',2,'tls'],['rp','z1',2,'tls']]})},
{k:'solucao',cmd:'kubectl apply -f gateway.yaml -f httproute.yaml -f request-authentication.yaml -f require-jwt.yaml',s:()=>({e:[...nodes(),users(9),blk('gw',...at(16.9,-18),'yellow','Gateway',{ic:'globe',b:['JWT ✓','ok']}),blk('nt',...at(40,-10),'red',tl('noToken'),{s:1.9,h:28,ic:'user',b:['403','bad']}),...AP(),...ZT()],f:[['u','gw',3],['nt','gw',2,'bad'],['gw','z0',2,'tls'],...ZTF]})},
{k:'tradeoff',s:()=>({e:[...nodes(),...AP({w:['+ sidecar']}),...ZT()],f:[['w0','a1',2,'tls'],['z0','z2',2,'tls']]})},
{k:'resumo',s:()=>({e:[...nodes(),users(9),GW(),IOD(),...AP({a1:['STRICT + ALLOW','ok']}),...ZT()],f:[['u','gw',3],['gw','z0',2,'tls'],...ZTF]})}
]})()},
cilium:{min:20,lvl:'adv',mod:6,extra:true,steps:(()=>{
const AP=(st={})=>[pod('w0',0,0,'web','web',{ic:'web',b:st.w}),pod('a0',0,2,'ok','api',{b:st.a0}),pod('a1',1,0,'ok','api',{b:st.a1}),pod('a2',2,0,'ok','api',{b:st.a2})];
const KP=()=>[0,1,2].map(i=>pod('kp'+i,i,5,'other','kube-proxy',{ic:'loop',b:i===0?['iptables']:null}));
const AG=b=>[0,1,2].map(i=>pod('ag'+i,i,4,'v2','cilium-agent',{ic:'gauge',b:i===0&&b?[b]:null}));
const ZT=()=>[0,1,2].map(i=>pod('z'+i,i,5,'v2','ztunnel',{ic:'shield'}));
const X=b=>pod('x',1,2,'other',tl('attacker'),{ic:'user',b:b?[b,'bad']:null});
const SVF=[['w0','sv',2],['sv','a1',1],['sv','a2',1]];
const POL=b=>blk('pol',...at(30,-12),'violet','CiliumNetworkPolicy',{s:2.2,h:30,ic:'shield',b:b?[b]:null});
const KN=()=>({id:'bn',t:'slab',x:0,y:-1,w:16,d:11,th:12,c:'paper',lb:'node-1 · kernel'});
const KPOD=b=>[{id:'kp',t:'slab',x:0.7,y:0.6,w:4.4,d:4.4,z:12,th:10,c:'yellow',lb:'pod web',lr:1},blk('kw',2.9,2.8,'orange','web',{z:22,s:1.9,h:30,ic:'box',b:b?[b]:null})];
const TC=b=>blk('tc',8.6,2.8,'violet','tc · eBPF',{z:12,s:2,h:30,ic:'shield',b:b?[b]:null});
const NIC=b=>blk('nic',14.2,2.8,'grey','eth0',{z:12,s:1.9,h:28,ic:'srv',b:b?[b]:null});
const MAP=b=>blk('map',12,8.6,'yellow',tl('maps'),{z:12,s:2,h:28,ic:'db',b:b?[b]:null});
const AGN=()=>blk('agn',4,8.6,'violet','cilium-agent',{z:12,s:1.8,h:28,ic:'gauge'});
return[
{k:'contexto',s:()=>({e:[...nodes(),SV('api'),...AP(),...KP()],f:SVF})},
{k:'conceito',s:()=>({e:[KN(),...KPOD(),TC(tl('verified')),NIC()],f:[['kw','tc',2],['tc','nic',2]]})},
{k:'conceito',s:()=>({e:[KN(),...KPOD(),TC(),NIC(),MAP('ipcache · LB · CT'),AGN()],f:[['kw','tc',2],['tc','nic',2]],l:[['tc','map','d'],['agn','map','d']]})},
{k:'conceito',s:()=>({e:[KN(),...KPOD('connect()'),TC('tc'),NIC('XDP'),MAP(),AGN()],f:[['kw','tc',2],['tc','nic',2]],l:[['tc','map','d']]})},
{k:'solucao',cmd:'cilium install --set kubeProxyReplacement=true',s:()=>({e:[...nodes(),SV('eBPF'),...AP(),...AG()],f:SVF})},
{k:'conceito',s:()=>({e:[...nodes(),...AP({w:['id 48213']}),...AG(),X(),POL('app=web → api')],l:[['pol','a1','d']],f:[['w0','a1',2],['x','a1',2,'bad']]})},
{k:'conceito',s:()=>({e:[...nodes(),...AP({a1:['GET 200','ok']}),...AG(),X('DELETE 403'),POL('L7: HTTP')],l:[['pol','a1','d']],f:[['w0','a1',2],['x','a1',2,'bad']]})},
{k:'conceito',cmd:'hubble observe --verdict DROPPED',s:()=>({e:[...nodes(),...AP(),...AG('Hubble'),X('Policy denied'),blk('hb',...at(30,-12),'yellow','Hubble Relay',{s:2.2,h:30,ic:'log'})],f:[['w0','a1',2],['x','a1',2,'bad']],l:[['hb','ag0','d'],['hb','ag1','d']]})},
{k:'solucao',cmd:'cilium install --set encryption.enabled=true --set encryption.type=wireguard',s:()=>({e:[...nodes(),...AP({a0:[tl('sameNode')]}),...AG('WG · IPsec')],f:[['w0','a1',2,'tls'],['w0','a2',2,'tls'],['w0','a0',1]]})},
{k:'conceito',cmd:'kubectl label namespace default io.cilium/mtls-enabled=true',s:()=>({e:[...nodes(),...AP(),...AG(),...ZT(),X(tl('plain'))],f:[['z0','z1',2,'tls'],['x','a1',2]]})},
{k:'solucao',cmd:'cilium upgrade --set gatewayAPI.enabled=true',s:()=>({e:[...nodes(),users(9),blk('gw',...at(16.9,-18),'yellow','Gateway',{ic:'globe',b:['cilium']}),...AP(),...AG('Envoy')],f:[['u','gw',3],['gw','a1',2],['gw','a2',2]]})},
{k:'tradeoff',s:()=>({e:[...nodes(),SV('eBPF'),...AP(),...AG(),...ZT()],f:[...SVF,['z0','z1',2,'tls']]})},
{k:'resumo',s:()=>({e:[...nodes(),users(9),blk('gw',...at(16.9,-18),'yellow','Gateway',{ic:'globe',b:['cilium']}),...AP(),...AG('eBPF'),POL()],l:[['pol','a1','d']],f:[['u','gw',3],['gw','a1',2,'tls'],['gw','a2',2,'tls']]})}
]})()},
gitops:{min:16,lvl:'adv',mod:6,extra:true,steps:(()=>{
const G=b=>blk('git',...at(28,-20),'orange','Git',{s:2.3,h:34,ic:'log',b:b?[b]:null});
const AP=(o={})=>[pod('a1',1,0,o.st1||'ok','api',{b:o.b1}),pod('a2',2,0,o.st2||'ok','api',{b:o.b2})];
const AG=b=>pod('ag',0,1,'v2',tl('gitopsAgent'),{ic:'loop',b:b?[b]:null});
const FX=(hi)=>[pod('fs',0,0,'v2','source',{ic:'link',b:hi==='s'?['GitRepository']:null}),pod('fk',0,1,'v2','kustomize',{ic:'loop',b:hi==='k'?['Kustomization']:null}),pod('fh',0,3,'v2','helm',{ic:'box'}),pod('fn',0,4,'v2','notification',{ic:'log'})];
const AR=(b)=>[pod('ar',0,0,'v2','repo-server',{ic:'link'}),pod('ac',0,2,'v2','controller',{ic:'loop',b:b?[b]:null}),pod('as',0,4,'v2','argocd-server',{ic:'web'})];
const APPS=()=>[blk('apps',...at(16.9,-18),'violet','Application: apps',{s:2.2,h:30,ic:'loop',b:['app of apps']}),blk('c1',...at(4,-13),'violet','loja-web',{s:2,h:26,ic:'loop'}),blk('c2',...at(30,-12),'violet','loja-api',{s:2,h:26,ic:'loop'})];
return[
{k:'contexto',s:()=>({e:[...nodes(),kub('apply'),...AP({b1:[tl('manualEdit'),'bad']})],f:[['kc','a1',2],['kc','a2',2]]})},
{k:'conceito',s:()=>({e:[...nodes(),G('main'),...AP()],l:[['git','a2','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),G('main'),AG(),...AP()],f:[['ag','git',2]],l:[['ag','a1','d'],['ag','a2','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),G('main'),kub('edit'),AG(tl('reverted')),...AP({st1:'new',b1:[tl('reverted'),'ok']})],f:[['kc','a1',2,'bad'],['ag','a1',2,'hc'],['ag','git',2]]})},
{k:'solucao',cmd:'flux bootstrap github --owner=$GITHUB_USER --repository=fleet-infra --branch=main --path=./clusters/my-cluster --personal',s:()=>({e:[...nodes(),G('fleet-infra'),...FX(),...AP()],f:[['fs','git',2]]})},
{k:'conceito',cmd:'flux create source git podinfo --url=https://github.com/stefanprodan/podinfo --branch=master --interval=1m --export',s:()=>({e:[...nodes(),G('podinfo'),...FX('s'),...AP()],f:[['fs','git',2]]})},
{k:'conceito',cmd:'flux create kustomization podinfo --source=podinfo --path="./kustomize" --prune=true --interval=30m --export',s:()=>({e:[...nodes(),G('podinfo'),...FX('k'),...AP()],f:[['fs','git',2]],l:[['fk','a1','d'],['fk','a2','d']]})},
{k:'solucao',cmd:'flux get kustomizations',s:()=>({e:[...nodes(),G('commit v2'),...FX(),...AP({st1:'v2',st2:'v2',b1:['v2','ok'],b2:['v2','ok']})],f:[['fs','git',2],['fk','a1',2,'hc'],['fk','a2',2,'hc']]})},
{k:'conceito',s:()=>({e:[...nodes(),G('main'),...AR('Synced'),...AP({b1:['Healthy','ok'],b2:['Healthy','ok']})],f:[['ar','git',2]],l:[['ac','a1','d'],['ac','a2','d']]})},
{k:'solucao',s:()=>({e:[...nodes(),G('main'),kub('edit'),...AR('selfHeal'),...AP({st1:'new',b1:[tl('reverted'),'ok']})],f:[['kc','a1',2,'bad'],['ac','a1',2,'hc'],['ar','git',2]]})},
{k:'conceito',s:()=>({e:[...nodes(),G('apps/'),...AR(),...APPS(),...AP()],f:[['ar','git',2]],l:[['apps','c1','d'],['apps','c2','d'],['c2','a2','d']]})},
{k:'tradeoff',s:()=>({e:[...nodes(),G('main'),...FX(),...AP()],f:[['fs','git',2]],l:[['fk','a1','d'],['fk','a2','d']]})},
{k:'resumo',s:()=>({e:[...nodes(),G('main'),AG('Synced'),...AP({b1:['Healthy','ok'],b2:['Healthy','ok']})],f:[['ag','git',2],['ag','a1',2,'hc'],['ag','a2',2,'hc']]})}
]})()},
entrega:{min:18,lvl:'adv',mod:6,extra:true,steps:(()=>{
const GW=b=>blk('gw',...at(16.9,-18),'yellow','Gateway',{ic:'globe',b:b?[b]:null});
const V1=(st='ok',b={})=>[0,1,2].map(i=>pod('a'+i,i,1,st,'v1',{b:b[i]}));
const V2=(b,st='v2')=>pod('c1',1,4,st,'v2',{b:b?[b[0],b[1]||'']:null});
const PR=b=>blk('prom',...at(30,-12),'yellow','Prometheus',{s:2.2,h:30,ic:'gauge',b:b?[b[0],b[1]||'']:null});
const ENV=()=>[node(0,{lb:'teste'}),node(1,{lb:'stage'}),node(2,{lb:'prod'})];
const W=(w2)=>[['u','gw',3],['gw','a0',2],['gw','a1',2],['gw','a2',2],...(w2?[['gw','c1',w2]]:[])];
return[
{k:'problema',cmd:'kubectl set image deployment/api api=loja/api:2.0',s:()=>({e:[...nodes(),users(9),GW(),...[0,1,2].map(i=>pod('a'+i,i,1,'v2','v2',{b:['500','bad']}))],f:[['u','gw',3],['gw','a0',2,'bad'],['gw','a1',2,'bad'],['gw','a2',2,'bad']]})},
{k:'conceito',cmd:'kubectl apply -f httproute-canary.yaml',s:()=>({e:[...nodes(),users(9),GW('v1: 90 · v2: 10'),...V1(),V2()],f:W(1)})},
{k:'solucao',cmd:'kubectl argo rollouts get rollout api --watch',s:()=>({e:[...nodes(),users(9),GW('5% → 25% → 100%'),...V1(),V2([tl('errors')+' 0,1%','ok']),PR()],f:W(2),l:[['prom','c1','d']]})},
{k:'conceito',cmd:'kubectl argo rollouts promote api',s:()=>({e:[...nodes(),users(9),GW('active: v2'),...V1('ok',{0:[tl('standby')]}),...[0,1,2].map(i=>pod('g'+i,i,4,'new','v2'))],f:[['u','gw',3],['gw','g0',2],['gw','g1',2],['gw','g2',2]]})},
{k:'solucao',cmd:'kubectl apply -f httproute-header.yaml',s:()=>({e:[...nodes(),users(9),GW(),blk('bt',...at(40,-10),'green','x-beta: 1',{s:1.9,h:28,ic:'user'}),...V1(),V2()],f:[...W(0),['bt','gw',2],['gw','c1',2]]})},
{k:'problema',cmd:'kubectl argo rollouts get rollout api',s:()=>({e:[...nodes(),users(9),GW('v2: 0'),...V1(),V2(['Degraded','bad'],'dead'),PR(['5xx 4% > 1%','bad'])],f:W(0),l:[['prom','c1','d']]})},
{k:'conceito',s:()=>({e:[...nodes(),users(9),GW('HTTPRoute'),...V1(),V2(),PR(),blk('ctl',...at(4,-13),'violet','controller',{s:2.1,h:30,ic:'loop',b:['Rollout · Canary']})],f:W(1),l:[['ctl','gw','d'],['ctl','prom','d'],['ctl','c1','d']]})},
{k:'tradeoff',s:()=>({e:[...nodes(),users(9),GW('?'),...V1(),V2()],f:W(1)})},
{k:'conceito',s:()=>({e:[...ENV(),blk('reg',...at(18,-24),'blue','registry',{s:2.2,h:32,ic:'db',b:['@sha256:9f2c…']}),pod('t0',0,1,'v2','v2',{b:[tl('verified'),'ok']}),pod('s0',1,1,'v2','v2'),pod('p0',2,1,'ok','v1')],f:[['reg','t0',2],['reg','s0',2]]})},
{k:'solucao',cmd:'kargo get stages --project loja',s:()=>({e:[...ENV(),blk('wh',...at(18,-24),'orange','Warehouse',{s:2.2,h:32,ic:'box',b:['Freight v2']}),blk('git',...at(28,-20),'orange','Git',{s:2.3,h:34,ic:'log',b:['prod: v2']}),pod('t0',0,1,'v2','v2',{b:[tl('verified'),'ok']}),pod('s0',1,1,'v2','v2',{b:[tl('verified'),'ok']}),pod('p0',2,1,'new','v2',{b:['Promotion']})],f:[['wh','git',2],['git','p0',2,'hc']]})},
{k:'conceito',s:()=>({e:[...nodes(),users(9),GW('v1: 90 · v2: 10'),blk('git',...at(-9,-20),'orange','Git',{s:2.3,h:34,ic:'log',b:['Kargo']}),blk('ctl',...at(4,-13),'violet','Argo CD',{s:2.1,h:30,ic:'loop',b:['Rollout']}),...V1(),V2(),PR(['5xx 0,1%','ok'])],f:[...W(1),['git','ctl',2]],l:[['ctl','c1','d'],['prom','c1','d']]})},
{k:'resumo',s:()=>({e:[...nodes(),users(9),GW('v2: 100'),...[0,1,2].map(i=>pod('a'+i,i,1,'v2','v2',{b:i===1?['Healthy','ok']:null})),PR(['✓','ok'])],f:[['u','gw',3],['gw','a0',2],['gw','a1',2],['gw','a2',2]]})}
]})()},
devsecops:{min:18,lvl:'adv',mod:6,extra:true,steps:(()=>{
const CI=b=>blk('ci',...at(4,-20),'orange','CI',{s:2.1,h:30,ic:'loop',b:b?[b[0],b[1]||'']:null});
const REG=(b,lb)=>blk('reg',...at(18,-24),'blue',lb||'registry',{s:2.2,h:32,ic:'db',b:b?[b[0],b[1]||'']:null});
const T1=(lb,b,ic)=>blk('t1',...at(-8,-26),'yellow',lb,{s:2,h:28,ic:ic||'gauge',b:b?[b[0],b[1]||'']:null});
const T2=(lb,b)=>blk('t2',...at(30,-12),'yellow',lb,{s:2.1,h:28,ic:'gauge',b:b?[b[0],b[1]||'']:null});
const ZAP=b=>blk('zap',...at(-8,-26),'red','ZAP',{s:2,h:28,ic:'globe',b:b?[b[0],b[1]||'']:null});
const KS=b=>blk('ks',...at(30,-12),'violet','kubescape',{s:2.2,h:30,ic:'shield',b:b?[b[0],b[1]||'']:null});
const P=(o={})=>[...nodes(),pod('a0',0,1,'ok','api',{b:o.a0}),pod('a1',1,1,'ok','api',{b:o.a1}),pod('d2',2,1,'ok','db',{ic:'db',b:o.d2}),...(o.t?[pod('tt',0,0,'web',tl('testEnv'),{ic:'web',b:o.t})]:[])];
return[
{k:'contexto',s:()=>({e:[...P({a0:['K01','bad'],a1:['K02','bad'],d2:['K05','bad']}),CI(),REG()],f:[['ci','reg',2],['reg','a0',1],['reg','a1',1]]})},
{k:'conceito',cmd:'syft loja/api:v3 -o cyclonedx-json=sbom.json',s:()=>({e:[...P(),CI(['sbom.json','ok']),REG(),T1('syft',['SBOM'],'log')],f:[['ci','reg',2]],l:[['t1','ci','d']]})},
{k:'solucao',cmd:'grype sbom:./sbom.json',s:()=>({e:[...P({a0:['CVE?','bad']}),CI(['sbom.json']),REG(),T1('grype',['CRITICAL: 1','bad'])],l:[['t1','ci','d']]})},
{k:'tradeoff',cmd:'trivy image loja/api:v3',s:()=>({e:[...P(),CI(),REG(),T1('trivy',['CRITICAL: 1']),T2('grype',['CRITICAL: 1'])],l:[['t1','reg','d'],['t2','reg','d']]})},
{k:'solucao',s:()=>({e:[...nodes(),pod('a0',0,1,'ok','api'),pod('a1',1,1,'ok','api'),pod('x',2,1,'dead','api:v4',{b:['pull ✗','bad']}),CI(),REG(['CRITICAL ≥ High','bad'],'Harbor')],f:[['ci','reg',2],['reg','x',2,'bad']]})},
{k:'conceito',cmd:'docker run -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://teste.loja.com',s:()=>({e:[...P({t:['WARN: 2','bad']}),ZAP(['baseline'])],f:[['zap','tt',1]]})},
{k:'problema',cmd:'docker run -t ghcr.io/zaproxy/zaproxy:stable zap-full-scan.py -t https://teste.loja.com',s:()=>({e:[...P({t:['FAIL: 1','bad']}),ZAP([tl('attacks'),'bad'])],f:[['zap','tt',3,'bad']]})},
{k:'conceito',cmd:'kubescape scan framework nsa',s:()=>({e:[...P({a0:['privileged','bad']}),KS(['NSA · CIS · MITRE'])],l:[['ks','a0','d'],['ks','a1','d'],['ks','d2','d']]})},
{k:'solucao',cmd:'kubescape scan framework nsa --compliance-threshold 80',s:()=>({e:[...P(),CI(['72% < 80 · exit 1','bad']),REG(),KS()],l:[['ks','ci','d']]})},
{k:'conceito',cmd:'helm upgrade --install kubescape kubescape/kubescape-operator -n kubescape --create-namespace',s:()=>({e:[...P({a1:['shell?','bad']}),...[0,1,2].map(i=>pod('k'+i,i,5,'other','kubescape',{ic:'shield'})),KS(['NetworkPolicy','ok'])],f:[['a1','ks',2,'bad']],l:[['ks','k0','d'],['ks','k2','d']]})},
{k:'tradeoff',s:()=>({e:[...P({t:['DAST']}),CI(['SBOM · SCA']),REG(['scan on push'],'Harbor'),ZAP(),KS([tl('posture')])],f:[['ci','reg',2],['zap','tt',1]],l:[['ks','a1','d']]})},
{k:'resumo',s:()=>({e:[...P({a0:['✓','ok']}),CI(['SBOM ✓','ok']),REG(['✓','ok'],'Harbor'),KS(['✓','ok'])],f:[['ci','reg',2],['reg','a0',1],['reg','a1',1]],l:[['ks','a0','d']]})}
]})()}

};};
window.LESSON_ORDER=['intro','cluster','images','pods','workloads','config','storage','service','network','netpol','escala','sched','rollout','probes','nodefail','helm','observ','jsonpath','kubeadm','trouble','extend','rbac','ecossistema','tudo','ameacas','hardening','sistema','isolamento','supply','runtime','istio','cilium','gitops','entrega','devsecops'];
