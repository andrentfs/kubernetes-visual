/* Kubernetes Visual — js/term/lessons.js
   Dados do terminal simulado por lição e passo (sem lógica de interpretação).
   - O terminal acompanha a ordem das lições em data/scenes.js.
   - OV[lição][passo|'all']: ajustes do estado derivado do diagrama.
     names:{eid:nome}  pods:{eid:{patch}}  set:[lista completa de pods]  svc:{eid:{name,selector}}
     deploys:[{name,replicas}]  out:[[regex,texto]]  watch:fn  apiDown  chips:[comandos]  …
   Carregar ANTES de js/term/engine.js. */
(function(){
const NP=(ns,name,sel,ing,eg,types)=>({ns,name,sel,ing:ing||(types.includes('Ingress')?'Allowing ingress traffic:\n  <none> (Selected pods are isolated for ingress connectivity)':null),eg,types});
// Pods da lição de rollout: desligando, no ar sem estar pronto, e os que já rodam há uma semana.
const DOWN={status:'Terminating',ready:false,phase:'Running',reason:''},UP={status:'Running',ready:false,phase:'Running',unsched:false,reason:''};
const WEEK={r3a:{age:'7d'},r3b:{age:'7d'},r3c:{age:'7d'}};
const OV={
 jsonpath:{
  all:{fx:[[/\bsecret db-cred\b/,{secret:{name:'db-cred',data:{password:'czNuaDQ=',username:'bG9qYQ=='}}}]],names:{a0:'api-7d9',a1:'api-x2k',w0:'web-5f6',w1:'web-q8z'},pods:{a0:{age:'5d'},a1:{age:'2h'},w0:{age:'1d'},w1:{age:'40s'}}},
  2:{chips:['kubectl get pod api-7d9 -o json']},
  3:{chips:["kubectl get pods -o jsonpath='{.items[0].metadata.labels.app}'","kubectl get pods -o jsonpath='.items[0].metadata.name'"]},
  4:{chips:["kubectl get pods -o jsonpath='{.items[-1].metadata.name}'","kubectl get pods -o jsonpath='{.items[0:2].metadata.name}'","kubectl get pods -o jsonpath='{.items[9].metadata.name}'"]},
  6:{chips:["kubectl get pods -o jsonpath='{range .items[*]}{.metadata.name}{\"\\n\"}{end}'"]},
  7:{chips:['kubectl explain pod.spec','kubectl explain pod.status.podIP']},
  8:{chips:["kubectl get deploy -o jsonpath='{.items[?(@.spec.replicas>1)].metadata.name}'",'kubectl get pods -l app=web']},
  9:{chips:['kubectl get nodes -o custom-columns=NODE:.metadata.name,TAINT:.spec.taints[*].key',"kubectl get nodes -o jsonpath='{.items[0].metadata.labels.kubernetes\\.io/hostname}'"]},
  10:{chips:['kubectl get pods --sort-by=.metadata.creationTimestamp','kubectl get pods --no-headers -o custom-columns=POD:.metadata.name']},
  11:{chips:["kubectl get secret db-cred -o jsonpath='{.data}'",'kubectl describe secret db-cred']},
  12:{chips:['kubectl get pods --no-headers | wc -l','kubectl get pods -o custom-columns=POD:.metadata.name']},
  13:{chips:["kubectl get pods -o jsonpath='{range .items[*]}{.metadata.name}{\"\\t\"}{.spec.nodeName}{\"\\n\"}{end}' > pods.txt",'cat pods.txt']},
 },
 pods:{
  // fx: recursos citados nos comandos da caixa “Na prova”; o terminal cria quando o comando não acha o recurso no passo.
  all:{fx:[[/\bdeploy(ment)?\/?\s*web\b/,{deploy:{name:'web',replicas:2,image:'nginx:1.27'}}],[/^kubectl (logs|exec)( -it)? api /,{pod:{name:'api',node:'node-2',containers:['api','log']}}]]},
  1:{set:[{name:'api',eid:['pd','ca'],node:'node-2',ip:'10.1.0.12',age:'15s',owner:null,lb:'api'}],
     out:[[/^kubectl run /,'pod/api created']]},
  2:{set:[{name:'api',eid:['pd','ca','cl'],node:'node-2',ip:'10.1.0.12',age:'3m',owner:null,lb:'api',containers:['api','log']}]},
  4:{set:[{name:'api',eid:['pd','ca','cl'],node:'node-2',ip:'10.1.0.12',age:'41m',owner:null,lb:'api',containers:['api','log'],status:'Error',ready:false,phase:'Failed',reason:'error'}]},
  5:{set:[{name:'api',eid:['pd2','ca2','cl2'],node:'node-2',ip:'10.1.0.47',age:'8s',owner:null,lb:'api',containers:['api','log']}]},
  6:{set:[],deploys:[{name:'api',replicas:3}],out:[[/^kubectl apply -f /,'deployment.apps/api created']]},
 },
 workloads:{
  all:{svc:{sv:{name:'loja'}}},
  2:{out:[[/^kubectl get ds -A$/,null]]},
  5:{skipPend:true,out:[[/^kubectl create job /,'job.batch/relatorio created']]},
  7:{out:[[/^kubectl create cronjob /,'cronjob.batch/backup created']]},
  8:{set:[{name:'app-7f6b9c4d8-qx2lm',eid:['in','ap'],lb:'app',node:'node-1',status:'Init:0/1',ready:false,phase:'Pending',reason:'init',containers:['app'],init:['wait-for-db']},
          {name:'db-0',eid:['db'],lb:'db',node:'node-2',owner:{kind:'StatefulSet',name:'db'}}]},
  9:{set:[{name:'app-7f6b9c4d8-qx2lm',eid:['ap','sc'],lb:'app',node:'node-1',containers:['app','proxy']},
          {name:'metrics-5c8d7b6f9-r4wzt',eid:['ad','ad2'],lb:'app',node:'node-2',containers:['app','adapter'],owner:{kind:'Deployment',name:'metrics'}}]},
  10:{out:[[/^kubectl patch svc loja /,'service/loja patched']]},
 },
 service:{
  all:{svc:{sv:{name:'api'},ws:{name:'web'}}},
  3:{out:[[/^kubectl expose deployment api/,'service/api exposed']]},
 },
 sched:{
  5:{nodeX:{'node-2':{labels:{disktype:'ssd'}}},ask:['Qual node tem disco SSD?','Which node has an SSD?','kubectl get nodes -o custom-columns=NODE:.metadata.name,DISK:.metadata.labels.disktype']},
  8:{nodeX:{'node-3':{taint:'gpu=true:NoSchedule'}}},
  9:{nodeX:{'node-3':{taint:'gpu=true:NoSchedule'}}},
  10:{nodeX:{'node-2':{cordoned:true}}},
  12:{nodeX:{'node-2':{labels:{disktype:'ssd'}},'node-3':{taint:'gpu=true:NoSchedule'}}},
 },
 probes:{
  all:{fx:[[/\bpod web-xyz\b|logs web-xyz\b/,{pod:{name:'web-xyz',lb:'web',image:'nginx:1.27',restarts:3,probeFx:'http-get http://:80/healthz delay=0s timeout=1s period=10s #success=1 #failure=3'}}],[/describe pod api\b/,{pod:{name:'api',probeFx:'http-get http://:8080/healthz delay=0s timeout=1s period=10s #success=1 #failure=3'}}]],svc:{sv:{name:'api'}},names:{j0:'relatorios-6d5f8b7c9-m2xkp',j1:'relatorios-6d5f8b7c9-w8tqz'}},
  7:{watch:p=>{const n=p.find(x=>x.eid&&x.eid.includes('p1b'))?.name||'api-x';return[
    `${n.padEnd(30)}0/1     Running   0          2d`,
    `${n.padEnd(30)}0/1     Running   1 (1s ago) 2d`,
    `${n.padEnd(30)}1/1     Running   1 (12s ago) 2d`]}},
  8:{out:[[/^kubectl describe pod relatorios$/,'@describe:relatorios-6d5f8b7c9-m2xkp']]},
  10:{pods:{db:{status:'Error',ready:false,reason:'error',phase:'Failed'},p2:{status:'CrashLoopBackOff',ready:false,restarts:4,reason:'crash',probeDb:true},p0:{probeDb:true},p1b:{probeDb:true}}},
 },
 config:{
  all:{uid:1000,encProv:true,fx:[[/\bsecret s\b/,{secret:{name:'s',data:{pass:'czNuaDQ='}}}],[/^kubectl set env deploy\/api --from=configmap\/(\S+)/,{deploy:{name:'api',replicas:2},cms:[{name:'app',data:{MODO:'producao'}},{name:'loja-config',data:{DB_HOST:'db'}}]}]]},
  1:{env:{DB_HOST:'prod-db',LOG_LEVEL:'debug'},chips:['kubectl exec api -- env','kubectl get cm']},
  2:{chips:['kubectl create configmap loja-config --from-literal=DB_HOST=db','kubectl get cm','kubectl describe cm loja-config']},
  3:{files:{'/etc/config/DB_HOST':'db','/etc/config/LOG_LEVEL':'info'},chips:['kubectl exec $E:a0 -- env','kubectl exec $E:a1 -- ls /etc/config','kubectl exec $E:a1 -- cat /etc/config/DB_HOST']},
  4:{cmData:{DB_HOST:'db-v2',LOG_LEVEL:'info'},env:{DB_HOST:'db'},files:{'/etc/config/DB_HOST':'db-v2','/etc/config/LOG_LEVEL':'info'},chips:['kubectl get cm loja-config -o yaml','kubectl exec $E:a0 -- env','kubectl exec $E:a1 -- cat /etc/config/DB_HOST','kubectl rollout restart deployment/api']},
  5:{chips:['kubectl create secret generic db-cred --from-literal=password=s3nh4','kubectl get secret','kubectl describe secret db-cred',"kubectl get secret db-cred -o jsonpath='{.data.password}' | base64 -d"]},
  6:{chips:['kubectl create secret tls loja-tls --cert=tls.crt --key=tls.key','kubectl get secret','kubectl create secret docker-registry regcred --docker-server=registry.loja.com --docker-username=loja --docker-password=s3nh4']},
  7:{uid:0,chips:['kubectl exec $E:a0 -- id','kubectl exec $E:a0 -- whoami','kubectl describe pod $E:a0']},
  8:{chips:['kubectl exec $E:a0 -- id','kubectl exec $E:a1 -- id']},
  9:{chips:['kubectl exec $E:a0 -- id','kubectl describe pod $E:a1']},
  10:{nsList:[['loja','kubernetes.io/metadata.name=loja,pod-security.kubernetes.io/enforce=restricted']],out:[[/^kubectl run root/,'Error from server (Forbidden): pods "root" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "root" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "root" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "root" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "root" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")']],chips:['kubectl label ns loja pod-security.kubernetes.io/enforce=restricted','kubectl run root --image=nginx -n loja','kubectl get ns loja --show-labels']},
 },
 storage:{
  all:{pvName:'pv-dados',fx:[[/\bpvc dados\b/,{pvc:{name:'dados',cap:'10Gi',mode:'RWO',sc:'gp3'}}]]},
  1:{chips:['kubectl get pods','kubectl logs $E:db2','kubectl get pvc']},
  2:{pods:{w:{containers:['web','log']}},chips:['kubectl get pods -o wide','kubectl describe pod $E:db','kubectl logs $E:w -c log']},
  3:{chips:['kubectl get pods -o wide','kubectl logs $E:db']},
  4:{chips:['kubectl get pv','kubectl describe pv pv-dados','kubectl get pvc']},
  5:{chips:['kubectl get pvc','kubectl get pv','kubectl describe pvc dados']},
  6:{pods:{db:{claim:'dados'}},chips:['kubectl describe pod $E:db','kubectl describe pvc dados','kubectl get pv']},
  7:{pods:{db:{claim:'dados'},db2:{claim:'dados'}},chips:['kubectl get pods -o wide','kubectl describe pod $E:db2','kubectl get pv']},
  8:{chips:['kubectl get storageclass','kubectl get pvc','kubectl describe pvc dados']},
  9:{pods:{db:{claim:'dados'}},chips:['kubectl describe sc standard','kubectl get pvc','kubectl describe pv pv-dados']},
  10:{reclaim:'Retain',out:[[/^kubectl patch pv pv-dados/,'persistentvolume/pv-dados patched']],chips:['kubectl get pv','kubectl get pvc',`kubectl patch pv pv-dados -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'`]},
  11:{pods:{db:{claim:'dados'}},out:[[/^kubectl edit pvc/,'persistentvolumeclaim/dados edited']],chips:['kubectl get pvc','kubectl get sc',`kubectl patch pvc dados -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'`]},
  12:{pods:{db:{claim:'dados'}}},
 },
 network:{
  all:{svc:{sv:{name:'api'}},fx:[[/nslookup web\.default\b/,{svc:{name:'web'}}],[/port-forward svc\/api\b/,{svc:{name:'api',port:'80/TCP'}}]]},
  1:{chips:['kubectl get pods -o wide','kubectl exec $E:w0 -- wget -qO- -T 2 10.244.1.8:8080']},
  2:{chips:['kubectl get pods -n kube-system -o wide','kubectl get ds -n kube-system','kubectl get nodes -o wide']},
  3:{chips:['kubectl get svc','kubectl get endpointslices -l kubernetes.io/service-name=api','kubectl get pods -n kube-system -l k8s-app=kube-proxy']},
  4:{chips:['kubectl expose deploy api --port=80 --target-port=8080','kubectl get svc api','kubectl exec $E:w0 -- wget -qO- -T 2 api']},
  5:{chips:['kubectl expose deploy api --type=NodePort --port=80','kubectl get svc api','curl http://192.168.1.11:30080']},
  6:{chips:['kubectl get svc api','kubectl describe svc api']},
  7:{svc:{sv:{name:'db',selector:{app:'db'},port:'5432/TCP',target:5432}},chips:['kubectl get svc db','kubectl get endpointslices -l kubernetes.io/service-name=db','kubectl run t --image=busybox --rm -it -- nslookup db']},
  8:{chips:['kubectl run t --image=busybox --rm -it -- nslookup api.loja','kubectl get svc -n kube-system','kubectl exec $E:w0 -- cat /etc/resolv.conf']},
  9:{dnsDown:true,chips:['kubectl -n kube-system logs -l k8s-app=kube-dns','kubectl get pods -n kube-system -l k8s-app=kube-dns','kubectl run t --image=busybox --rm -it -- nslookup api.loja']},
  10:{chips:['kubectl get gatewayclass','kubectl get gateway','kubectl get httproute']},
 },
 netpol:{
  all:{fx:[[/describe netpol allow-web -n dados/,{tmp:1,nps:[NP('dados','allow-web','app=db','Allowing ingress traffic:\n  To Port: <any> (traffic allowed to all ports)\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja\n    PodSelector: app=web',null,'Ingress')]}],[/describe netpol allow-loja -n dados/,{tmp:1,nps:[NP('dados','allow-loja','app=db','Allowing ingress traffic:\n  To Port: 5432/TCP\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja',null,'Ingress')]}],[/describe netpol deny-all -n loja/,{tmp:1,nps:[NP('loja','deny-all','',null,null,'Ingress')]}]],names:{x:'hacker'},svcAdd:[{name:'db',ns:'dados',selector:{app:'db'},port:'5432/TCP',target:5432}],nsList:[['loja','kubernetes.io/metadata.name=loja'],['teste','kubernetes.io/metadata.name=teste'],['dados','kubernetes.io/metadata.name=dados']],chips:['kubectl get pods -A -o wide','kubectl get netpol -A','kubectl exec web -n loja -- nc -zv -w 2 db.dados 5432','kubectl exec hacker -n teste -- nc -zv -w 2 db.dados 5432']},
  1:{},2:{chips:['kubectl get pods -A -o wide','kubectl get netpol -A','kubectl exec web -n loja -- nc -zv -w 2 db.dados 5432']},
  3:{netpols:[NP('dados','deny-all','',null,null,'Ingress')],reach:{web:'timeout',hacker:'timeout'}},
  4:{netpols:[NP('dados','deny-all','',null,null,'Ingress'),NP('dados','allow-web','app=db','Allowing ingress traffic:\n  To Port: <any> (traffic allowed to all ports)\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja\n    PodSelector: app=web',null,'Ingress')],reach:{hacker:'timeout'}},
  5:{netpols:[NP('dados','deny-all','',null,null,'Ingress'),NP('dados','allow-loja','app=db','Allowing ingress traffic:\n  To Port: <any> (traffic allowed to all ports)\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja',null,'Ingress')],reach:{hacker:'timeout'}},
  6:{netpols:[NP('dados','deny-all','',null,null,'Ingress'),NP('dados','allow-loja','app=db','Allowing ingress traffic:\n  To Port: 5432/TCP\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja',null,'Ingress')],reach:{hacker:'timeout'},reachPort:5432,chips:['kubectl describe netpol allow-loja -n dados','kubectl exec web -n loja -- nc -zv -w 2 db.dados 5432','kubectl exec web -n loja -- nc -zv -w 2 db.dados 22']},
  7:{names:{x:'web-6f7c9d5b8-qzt2k'},netpols:[NP('dados','allow-web','app=db','Allowing ingress traffic:\n  To Port: <any> (traffic allowed to all ports)\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja\n  ----------\n  To Port: <any> (traffic allowed to all ports)\n  From:\n    NamespaceSelector: <none>\n    PodSelector: app=web',null,'Ingress')],chips:['kubectl describe netpol allow-web -n dados','kubectl exec web-6f7c9d5b8-qzt2k -n teste -- nc -zv -w 2 db.dados 5432','kubectl get pods -A --show-labels']},
  8:{netpols:[NP('dados','allow-loja','app=db','Allowing ingress traffic:\n  To Port: 5432/TCP\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja',null,'Ingress'),NP('loja','deny-egress','',null,'Allowing egress traffic:\n  <none> (Selected pods are isolated for egress connectivity)','Egress')],reach:{web:'dns',hacker:'timeout'},chips:['kubectl get netpol -A','kubectl exec web -n loja -- nc -zv -w 2 db.dados 5432','kubectl exec web -n loja -- nslookup db.dados']},
  9:{netpols:[NP('dados','allow-loja','app=db','Allowing ingress traffic:\n  To Port: 5432/TCP\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja',null,'Ingress'),NP('loja','deny-egress','',null,'Allowing egress traffic:\n  <none> (Selected pods are isolated for egress connectivity)','Egress'),NP('loja','allow-dns-db','',null,'Allowing egress traffic:\n  To Port: 53/UDP\n  To Port: 53/TCP\n  To:\n    NamespaceSelector: kubernetes.io/metadata.name=kube-system\n    PodSelector: k8s-app=kube-dns\n  ----------\n  To Port: 5432/TCP\n  To:\n    NamespaceSelector: kubernetes.io/metadata.name=dados','Egress')],reach:{hacker:'timeout'},chips:['kubectl exec web -n loja -- nc -zv -w 2 db.dados 5432','kubectl describe netpol allow-dns-db -n loja','kubectl get netpol -A']},
  10:{netpols:[NP('dados','deny-all','',null,null,'Ingress'),NP('dados','allow-loja','app=db','Allowing ingress traffic:\n  To Port: 5432/TCP\n  From:\n    NamespaceSelector: kubernetes.io/metadata.name=loja',null,'Ingress'),NP('loja','deny-egress','',null,'Allowing egress traffic:\n  <none> (Selected pods are isolated for egress connectivity)','Egress'),NP('loja','allow-dns-db','',null,'Allowing egress traffic:\n  To Port: 53/UDP, 53/TCP (kube-dns)\n  ----------\n  To Port: 5432/TCP (ns dados)','Egress')],reach:{hacker:'timeout'}},
 },
 nodefail:{
  all:{stsReplicas:1,svcAdd:[{name:'api',selector:{app:'api'}},{name:'db',selector:{app:'db'},port:'5432/TCP',target:5432,ip:'None'}],pods:{a3:{age:'5m'},db1:{age:'3m'}}},
  1:{chips:['kubectl get nodes','kubectl get leases -n kube-node-lease','kubectl get pods -o wide']},
  6:{pods:{a3:{age:'4s',status:'ContainerCreating',ready:false,phase:'Pending'}}},
  2:{nodeReady:{'node-3':true},chips:['kubectl get nodes','kubectl get pods -o wide']},
  3:{chips:['kubectl get nodes','kubectl get pods -o wide','kubectl get endpointslices','kubectl describe node node-3']},
  5:{chips:['kubectl describe pod $A2','kubectl get pods -o wide']},
  8:{pods:{db1:{gone:1}},chips:['kubectl get pods -l app=db','kubectl get sts','kubectl describe pod db-0']},
  9:{out:[[/^kubectl delete pod db-0 --force/,'Warning: Immediate deletion does not wait for confirmation that the running resource has been terminated. The resource may continue to run on the cluster indefinitely.\npod "db-0" force deleted']],chips:['kubectl delete pod db-0 --force --grace-period=0','kubectl describe pod db-0','kubectl get pods -o wide']},
  10:{taintOOS:true,pods:{db1:{status:'Running',ready:true,phase:'Running',age:'40s',reason:''}},chips:['kubectl taint nodes node-3 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute','kubectl get pods -o wide','kubectl describe node node-3']},
  11:{chips:['kubectl taint nodes node-3 node.kubernetes.io/out-of-service-','kubectl get nodes','kubectl get pods -o wide']},
 },
 trouble:{
  all:{fx:[[/describe pod web\b/,{pod:{name:'web',lb:'web',image:'nginx:1.27'}}]],names:{cr:'api-7d9',ip:'web'},svc:{sv:{name:'web'}},images:{ip:'nginx:1.2O'},pods:{cr:{reason:'OOMKilled'}}},
  1:{chips:['kubectl get pods -A | grep -v Running','kubectl describe pod web','kubectl logs api-7d9 --previous']},
  3:{pods:{pe:{cpu:'4'}}},
  6:{kubelet:'dead',chips:['kubectl get nodes','kubectl describe node node-3','systemctl status kubelet','journalctl -u kubelet | tail -3']},
  7:{kubelet:'ok',chips:['systemctl restart kubelet','systemctl status kubelet','kubectl get nodes'],out:[[/^(sudo )?systemctl restart kubelet$/,'']]},
  8:{apiDown:true,chips:['kubectl get pods','crictl ps -a | grep kube-apiserver','systemctl status kubelet']},
  9:{apiDown:true,apiExited:true,chips:['crictl ps -a | grep kube-apiserver','crictl logs 7f3e2a9c1b4d','cat /etc/kubernetes/manifests/kube-apiserver.yaml | grep etcd']},
  10:{schedDown:true,chips:['kubectl get pods','kubectl get pods -n kube-system','kubectl describe pod '+'$P0']},
 },
 // Um Deployment api com um ReplicaSet por versão. revs: {versão:[revisão, idade do ReplicaSet]}; a maior revisão é a atual.
 // st corrige o que o diagrama simplifica: o pod novo já está no node, só não está pronto.
 rollout:{
  1:{revs:{v1:[1,'2d']}},
  2:{revs:{v1:[1,'2d'],v2:[2,'4s']},strategy:{type:'Recreate',unavailable:0},pods:{r1a:{st:DOWN},r1b:{st:DOWN},r1c:{st:DOWN}}},
  3:{revs:{v1:[1,'2d'],v2:[2,'3s']},pods:{r2a:{st:{status:'ContainerCreating',phase:'Pending',unsched:false,reason:'',age:'3s'},ip:'<none>'}}},
  4:{revs:{v1:[1,'2d'],v2:[2,'9s']},pods:{r2a:{st:{...UP,reason:'starting',age:'9s'}}}},
  5:{revs:{v1:[1,'2d'],v2:[2,'25s']},pods:{r2a:{age:'25s'}}},
  6:{revs:{v1:[1,'2d'],v2:[2,'70s']},pods:{r2a:{age:'70s'},r2b:{age:'40s'},r2c:{st:{...UP,reason:'starting',age:'9s'}}}},
  7:{revs:{v1:[1,'2d'],v2:[2,'3m']},pods:{r2a:{age:'3m'},r2b:{age:'2m'},r2c:{age:'90s'}}},
  8:{revs:{v1:[1,'2d'],v2:[2,'33m']},pods:{r2a:{age:'33m',bug:true},r2b:{age:'32m'},r2c:{age:'31m',bug:true}}},
  9:{revs:{v2:[2,'35m'],v1:[3,'2d']}},
  10:{revs:{v2:[2,'7d'],v1:[3,'9d'],'v2.1':[4,'2m']},pods:{...WEEK,r4a:{noDb:true,st:{...UP,reason:'readiness',age:'2m'}}}},
  11:{revs:{v2:[2,'7d'],v1:[3,'9d'],'v2.1':[4,'2m']},strategy:{surge:0,unavailable:1},pods:{...WEEK,r4a:{noDb:true,st:{...UP,reason:'readiness',age:'2m'}}}},
  12:{revs:{v2:[2,'7d'],v1:[3,'9d'],'v2.1':[4,'11m']},deadline:true,pods:{...WEEK,r4a:{noDb:true,st:{...UP,reason:'readiness',age:'11m'}}}},
  13:{revs:{v2:[2,'7d'],'v2.1':[4,'2h'],v1:[5,'9d']},pods:{...WEEK,r3b:{ready:false,age:'7d'}}},
  14:{revs:{v2:[2,'7d'],'v2.1':[4,'2h'],v1:[5,'9d']},pods:WEEK},
 },
 // Imagens que os comandos e o diagrama citam. O admission recusa o miner, então ele não existe no cluster.
 supply:{
  all:{images:{p0:'loja/api:v3',p1:'loja/api:v3'}},
  1:{images:{p0:'loja/api:v2',p1:'loja/api:v2'}},2:{images:{p0:'loja/api:v2',p1:'loja/api:v2'}},3:{images:{p0:'loja/api:v2',p1:'loja/api:v2'}},
  8:{pods:{x:{gone:1}}},10:{pods:{x:{gone:1}}},
 },
 gitops:{all:{images:{a1:'loja/api:v1',a2:'loja/api:v1'}},8:{images:{a1:'loja/api:v2',a2:'loja/api:v2'}}},
 devsecops:{all:{images:{a0:'loja/api:v3',a1:'loja/api:v3'}}},
};
/* Uma consulta sobre o assunto de cada lição: [pergunta PT, pergunta EN, comando, passos]. Sem a lista de passos, vale
   para todos. O terminal só mostra quando a consulta tem resposta no passo, e ask em OV troca a pergunta de um passo.
   Ficam de fora as lições em que a cena não tem um objeto do assunto. Como montar o comando fica na lição jsonpath. */
const COLS=' -o custom-columns=',NODES='kubectl get nodes',PODS='kubectl get pods',DEP='kubectl get deploy';
const ADMIN=['Quem tem cluster-admin?','Who has cluster-admin?',`kubectl get clusterrolebindings -o jsonpath='{range .items[?(@.roleRef.name=="cluster-admin")]}{.metadata.name}{"\\t"}{.subjects[*].name}{"\\n"}{end}'`];
const IMAGES=['Qual imagem cada pod usa?','Which image does each pod use?',PODS+COLS+'POD:.metadata.name,IMAGE:.spec.containers[*].image'];
const WHERE=['Em qual node está cada pod?','Which node is each pod on?',PODS+COLS+'POD:.metadata.name,NODE:.spec.nodeName'];
const DEPIMG=['Qual imagem o Deployment api usa?','Which image does the api Deployment use?',DEP+" api -o jsonpath='{.spec.template.spec.containers[0].image}'"];
const ASK={
 cluster:['Qual versão do kubelet roda em cada node?','Which kubelet version runs on each node?',NODES+COLS+'NODE:.metadata.name,KUBELET:.status.nodeInfo.kubeletVersion'],
 images:IMAGES,
 pods:['Qual é o IP de cada pod?','What’s each pod’s IP?',PODS+COLS+'POD:.metadata.name,IP:.status.podIP'],
 workloads:['Quem criou cada pod?','What created each pod?',PODS+COLS+'POD:.metadata.name,OWNER:.metadata.ownerReferences[0].kind'],
 config:['Qual valor está gravado em DB_HOST?','Which value is stored in DB_HOST?',"kubectl get cm loja-config -o jsonpath='{.data.DB_HOST}'"],
 storage:['Qual volume cada PVC recebeu?','Which volume did each PVC get?','kubectl get pvc'+COLS+'PVC:.metadata.name,PV:.spec.volumeName,STATUS:.status.phase'],
 service:['Quais são os IPs dos Services?','What are the Service IPs?','kubectl get svc'+COLS+'SERVICE:.metadata.name,IP:.spec.clusterIP,PORT:.spec.ports[0].port'],
 network:['Qual faixa de IPs cada node distribui aos pods?','Which IP range does each node hand out to pods?',NODES+COLS+'NODE:.metadata.name,PODS:.spec.podCIDR'],
 netpol:['Quais pods cada política seleciona?','Which pods does each policy select?','kubectl get netpol -A'+COLS+'NS:.metadata.namespace,POLICY:.metadata.name,PODS:.spec.podSelector.matchLabels'],
 escala:['Quantas réplicas foram pedidas e quantas estão prontas?','How many replicas were requested, and how many are ready?',DEP+COLS+'DEPLOY:.metadata.name,SPEC:.spec.replicas,READY:.status.readyReplicas'],
 sched:['Quais nodes têm taint?','Which nodes have taints?',NODES+COLS+'NODE:.metadata.name,TAINTS:.spec.taints[*].key'],
 rollout:IMAGES,
 probes:['Quais pods estão prontos e quantas vezes reiniciaram?','Which pods are ready, and how often did they restart?',PODS+COLS+'POD:.metadata.name,READY:.status.containerStatuses[0].ready,RESTARTS:.status.containerStatuses[0].restartCount'],
 nodefail:['Qual é a condição Ready de cada node?','What’s the Ready condition of each node?',`kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\\t"}{.status.conditions[?(@.type=="Ready")].status}{"\\n"}{end}'`],
 helm:['Quantas réplicas cada Deployment pede?','How many replicas does each Deployment ask for?',DEP+COLS+'DEPLOY:.metadata.name,REPLICAS:.spec.replicas',[4,9,10]],
 observ:['Qual pod gasta mais CPU? Ele vem primeiro.','Which pod uses the most CPU? It comes first.','kubectl top pods --sort-by=cpu'],
 kubeadm:['Qual imagem cada componente do cluster usa?','Which image does each cluster component use?',PODS+' -n kube-system'+COLS+'POD:.metadata.name,IMAGE:.spec.containers[*].image',[5,9,10,12,13]],
 trouble:['Quais pods não estão em Running?','Which pods aren’t Running?',`kubectl get pods -o jsonpath='{range .items[?(@.status.phase!="Running")]}{.metadata.name}{"\\t"}{.status.phase}{"\\n"}{end}'`],
 rbac:ADMIN,hardening:ADMIN,
 tudo:WHERE,runtime:WHERE,
 ameacas:['Com qual ServiceAccount cada pod roda?','Which ServiceAccount does each pod run as?',PODS+COLS+'POD:.metadata.name,SA:.spec.serviceAccountName'],
 supply:[...IMAGES,[1,2,3,4,5,6,7,8,10,11]],entrega:IMAGES,
 cilium:['Quais são os IPs dos pods da api?','What are the api pods’ IPs?',PODS+' -l app=api'+COLS+'POD:.metadata.name,IP:.status.podIP,NODE:.spec.nodeName'],
 gitops:DEPIMG,devsecops:DEPIMG,
};
const D=window.K8STERM_DATA=window.K8STERM_DATA||{};
D.LESSONS=window.LESSON_ORDER||Object.keys(OV);D.OV=OV;D.ASK=ASK;
})();
