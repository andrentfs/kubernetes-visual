/* Kubernetes Visual — data/lab/tasks.js (ADR-043)
   Tarefas do laboratório prático. São originais: nenhuma foi copiada de prova. O enunciado é em inglês, como no exame; a
   tradução só aparece no treino. at: domínio e competência em cada currículo (ids de data/certs.js).
   setup e solve usam o terminal simulado (docs/lab-references.md). ok(q) confere o estado do cluster e vale também para respostas por outros caminhos. */
(function(){
'use strict';
const yaml=t=>`cat <<'EOF' | kubectl apply -f -\n${t.trim()}\nEOF`;
const deploy=(ns,name,image,{replicas=1,labels={app:name},extra='',pod=''}={})=>{
 const l=pad=>Object.entries(labels).map(([k,v])=>`\n${pad}${k}: ${v}`).join('');
 return yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${name}
  namespace: ${ns}
spec:
  replicas: ${replicas}
  selector:
    matchLabels:${l('      ')}
  template:
    metadata:
      labels:${l('        ')}
    spec:${pod}
      containers:
      - name: ${name}
        image: ${image}${extra}`);
};
const pod=(ns,name,image,{labels={app:name},extra='',spec=''}={})=>yaml(`apiVersion: v1
kind: Pod
metadata:
  name: ${name}
  namespace: ${ns}
  labels:${Object.entries(labels).map(([k,v])=>`\n    ${k}: ${v}`).join('')}
spec:${spec}
  containers:
  - name: ${name}
    image: ${image}${extra}`);
const SLEEP=`
        command: ["sleep", "infinity"]`;
const first=d=>d.spec.template.spec.containers[0];
/* comandos do node, usados na preparação e nas soluções */
const ETCD=c=>`etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key ${c}`;
const PKG=list=>[`apt-mark unhold ${list}`,`apt-get install -y ${list.split(' ').map(p=>p+"='1.37.4-*'").join(' ')}`,`apt-mark hold ${list}`];
/** Acrescenta opções e pastas do host ao manifesto do API server. No terminal da pessoa, isso é uma edição no vim. */
const MANIFEST=(from,flags,dirs)=>`sed 's#^    - --advertise-address=.*#${flags.map(f=>'    - '+f+'\\n').join('')}&#' ${from}${dirs.length?` | sed 's#^    volumeMounts:$#&${dirs.map(([n,p])=>`\\n    - mountPath: ${p}\\n      name: ${n}`).join('')}#' | sed 's#^  volumes:$#&${dirs.map(([n,p])=>`\\n  - hostPath:\\n      path: ${p}\\n      type: DirectoryOrCreate\\n    name: ${n}`).join('')}#'`:''} > /etc/kubernetes/manifests/kube-apiserver.yaml`;
const FLAGS=q=>Object.fromEntries(q.get('Pod','kube-system','kube-apiserver-controlplane').spec.containers[0].command.slice(1).map(f=>{const i=f.indexOf('=');return i<0?[f.slice(2),'true']:[f.slice(2,i),f.slice(i+1)]}));
const RELEASES=(q,ns,n)=>q.list('Secret',ns).filter(s=>s.type==='helm.sh/release.v1').map(s=>JSON.parse(q.secret(ns,s.metadata.name).release)).filter(r=>r.name===n).sort((a,b)=>a.revision-b.revision);
const RELEASE=(q,ns,n)=>RELEASES(q,ns,n).at(-1);
const ENC=q=>globalThis.jsyaml.load(q.disk('controlplane','/etc/kubernetes/enc/config.yaml'));
const KEY32=()=>window.K8SLAB.b64('k'.repeat(32));   // valor de treino, montado na hora
const EGRESS=q=>q.get('NetworkPolicy','cloud','deny-metadata').spec.egress.flatMap(r=>r.to?.length?r.to:[{}]);
const number=ip=>ip.split('.').reduce((n,x)=>n*256+ +x,0),within=(cidr,ip)=>{const [a,b]=cidr.split('/'),size=2**(32-b);return Math.floor(number(a)/size)===Math.floor(number(ip)/size)};
const COVERS=(b,ip)=>!!b&&within(b.cidr,ip)&&!(b.except||[]).some(x=>within(x,ip));
/** Os requests das 3 réplicas de render ocupam de 70% a 90% do que o resto do node-1 deixa livre? */
const SHARE=(q,r)=>{const n=window.K8SLAB.qty,need=l=>l.reduce((t,c)=>t+n(c.resources?.requests?.[r]||0),0),free=n(q.get('Node','','node-1').status.allocatable[r])-q.list('Pod').filter(p=>p.spec.nodeName==='node-1'&&!['Succeeded','Failed'].includes(p.status?.phase)&&!(p.metadata.namespace==='studio'&&p.metadata.labels?.app==='render')).reduce((t,p)=>t+need(p.spec.containers),0),all=3*need(q.get('Deployment','studio','render').spec.template.spec.containers);return all>=.7*free&&all<=.9*free};
const T=(id,at,minutes,ns,lesson,rest)=>({id,at,minutes,ns,lesson,...rest});
const D='https://kubernetes.io/docs/';
// Um GET nesse caminho de store.example.com, pelo Gateway infra/public, chega só a este Service.
const ROUTED=(q,path,name,port)=>{const r=window.K8SLAB.httpRoute(q,'infra','public','store.example.com',path);return r?.route==='store/store'&&!r.filters.length&&r.backends.length>0&&r.backends.every(b=>b.namespace==='store'&&b.name===name&&b.port===port)};
const cacheManifest=q=>globalThis.jsyaml.load(q.file('/opt/answers/cache.yaml'));

// ADR-078. Os módulos registram as tarefas em ordem, sem expor os auxiliares no escopo global.
const registry=window.K8SLAB=window.K8SLAB||{};
registry.tasks=[];
const helpers=Object.freeze({yaml,deploy,pod,SLEEP,first,ETCD,PKG,MANIFEST,FLAGS,RELEASES,RELEASE,ENC,KEY32,EGRESS,COVERS,SHARE,T,D,ROUTED,cacheManifest});
registry.addTasks=build=>registry.tasks.push(...build(helpers));

// Missão integrada fora do sorteio de provas. O mesmo sintoma tem duas combinações de causas.
window.K8SLAB.checkout=function(variant){
 if(variant!=='checkout'&&variant!=='checkout-alt')return integrated(variant);
 const rollout=variant==='checkout';
 return {
  id:variant,
  diagnosis:[rollout?'image':'scale',rollout?'selector':'port'],
  setup:['kubectl create namespace shop',
   pod('shop','client','busybox:1.37',{extra:'\n    command: ["sleep", "infinity"]'}),
   deploy('shop','checkout',rollout?'nginx:missing':'nginx:1.27',{replicas:rollout?2:0,extra:`
        ports:
        - containerPort: 80`}),
   yaml(`apiVersion: v1
kind: Service
metadata: {name: checkout, namespace: shop}
spec:
  selector: {app: ${rollout?'checkout-old':'checkout'}}
  ports:
  - port: 80
    targetPort: ${rollout?80:8080}`)],
  solve:rollout?['kubectl set image deployment/checkout checkout=nginx:1.27 -n shop',
   `kubectl patch svc checkout -n shop -p '{"spec":{"selector":{"app":"checkout"}}}'`]:
   ['kubectl scale deployment checkout --replicas=2 -n shop',
   `kubectl patch svc checkout -n shop -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'`],
  checks:[
   ['Duas réplicas prontas com nginx:1.27','Two ready replicas running nginx:1.27',q=>q.rolled('shop','checkout',2)&&first(q.get('Deployment','shop','checkout')).image==='nginx:1.27'],
   ['Service checkout na porta 80 com destino na porta 80','Service checkout on port 80 targeting port 80',q=>{
    const s=q.get('Service','shop','checkout').spec;
    return s.selector?.app==='checkout'&&s.ports.some(p=>p.port===80&&p.protocol==='TCP'&&p.targetPort===80);
   }],
   ['Dois endpoints prontos do Deployment','Two ready endpoints from the Deployment',q=>{
    const ends=q.endpoints('shop','checkout'),uid=q.get('Deployment','shop','checkout').metadata.uid;
    return ends.length===2&&new Set(ends.map(e=>e.ip)).size===2&&ends.every(({pod,port})=>{
     const owner=pod.metadata.ownerReferences[0],rs=q.get('ReplicaSet','shop',owner.name);
     return port===80&&q.ready(pod)&&rs.metadata.uid===owner.uid&&rs.metadata.ownerReferences[0].uid===uid;
    });
   }],
  ],
 };
};
// Cada abertura cria um cenário isolado, inclusive os identificadores do volume original.
const lab=window.K8SLAB;
lab.missions={
 checkout:['Checkout indisponível · A','Checkout outage · A'],
 'checkout-alt':['Checkout indisponível · B','Checkout outage · B'],
 'checkout-dns':['DNS · Nomes sem resposta','DNS · Unresolved names'],
 'checkout-policy':['NetworkPolicy · Acesso seletivo','NetworkPolicy · Selective access'],
 'checkout-scale':['Escala · Capacidade mínima','Scaling · Minimum capacity'],
 'checkout-volume':['Armazenamento · Recuperar pedidos','Storage · Recover orders']
};
function integrated(id){
 const app=options=>deploy('shop','checkout','nginx:1.27',options);
 const client=name=>pod('shop',name,'busybox:1.37',{extra:'\n    command: ["sleep", "infinity"]'});
 const setup=['kubectl create namespace shop',client('client')];
 const expose='kubectl expose deployment checkout -n shop --port=80 --target-port=80';
 const healthy=['Duas réplicas disponíveis e dois endpoints','Two available replicas and two endpoints',q=>q.rolled('shop','checkout',2)&&first(q.get('Deployment','shop','checkout')).image==='nginx:1.27'&&q.endpoints('shop','checkout').length===2,1];
 const inspect=['Pods','Pods','kubectl get pods -n shop --show-labels'];
 if(id==='checkout-dns')return {
  id,diagnosis:['dns','zone'],
  brief:['O checkout tem endpoints, mas o Pod client não resolve o nome. Restaure a zona cluster.local e as duas réplicas do CoreDNS sem alterar o checkout.','Checkout has endpoints but Pod client cannot resolve the name. Restore the cluster.local zone and both CoreDNS replicas without changing checkout.'],
  questions:[
   ['Que camada falha antes da conexão?','Which layer fails before connecting?',{port:['Porta TCP','TCP port'],dns:['Resolução DNS','DNS resolution'],disk:['Volume','Volume']}],
   ['O que deve voltar após o reparo?','What should recover after the repair?',{zone:['O nome retorna o IP do Service','The name resolves to the Service IP'],ip:['O IP do Service muda','The Service IP changes'],pods:['O checkout ganha réplicas','Checkout gains replicas']}]],
  evidence:[['DNS','DNS','kubectl exec client -n shop -- nslookup checkout'],['Logs','Logs','kubectl logs -n kube-system -l k8s-app=kube-dns --tail=1'],['Endpoints','Endpoints','kubectl get endpointslice -n shop']],
  hints:[['Compare o log do CoreDNS com o Corefile do ConfigMap coredns.','Compare the CoreDNS log with the Corefile in ConfigMap coredns.'],['Corrija a diretiva kubernetes e reinicie o Deployment coredns em kube-system.','Fix the kubernetes directive and restart Deployment coredns in kube-system.']],
  cause:['Uma diretiva inválida impedia o CoreDNS de iniciar. Os endpoints continuavam prontos.','An invalid directive prevented CoreDNS startup. The endpoints stayed ready.'],
  setup:[...setup,app({replicas:2}),expose,"kubectl get cm coredns -n kube-system -o yaml | sed 's/kubernetes cluster.local/kubernets cluster.local/' | kubectl replace -f -",'kubectl delete pod -n kube-system -l k8s-app=kube-dns'],
  solve:["kubectl get cm coredns -n kube-system -o yaml | sed 's/kubernets cluster.local/kubernetes cluster.local/' | kubectl replace -f -",'kubectl rollout restart deployment coredns -n kube-system'],
  checks:[['Corefile válido para cluster.local','Valid Corefile for cluster.local',q=>{const r=lab.corefile(q.get('ConfigMap','kube-system','coredns').data.Corefile);return !r.error&&r.zones.includes('cluster.local')}],
   ['CoreDNS com duas réplicas prontas','Two ready CoreDNS replicas',q=>q.rolled('kube-system','coredns',2)],healthy]
 };
 if(id==='checkout-policy'){
  const policy=ingress=>yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: checkout, namespace: shop}
spec:
  podSelector: {matchLabels: {app: checkout}}
  policyTypes: [Ingress]
  ingress: ${ingress}`);
  const every=(q,fn)=>{const ends=q.endpoints('shop','checkout');return ends.length===2&&ends.every(e=>fn('shop/'+e.pod.metadata.name))};
  return {
   id,diagnosis:['ingress','blocked'],
   brief:['Libere o checkout apenas para Pods com app=client em shop, via TCP 80. Mantenha o Pod guest bloqueado e preserve os clientes.','Allow only Pods labeled app=client in shop to reach checkout on TCP 80. Keep Pod guest blocked and preserve both clients.'],
   questions:[
    ['O que bloqueia a requisição?','What blocks the request?',{dns:['DNS','DNS'],cpu:['CPU','CPU'],ingress:['Política de entrada','Ingress policy']}],
    ['Qual é o controle negativo?','Which is the negative control?',{both:['Ambos recebem HTTP','Both get HTTP'],blocked:['guest continua bloqueado','guest stays blocked'],none:['Sem endpoints','No endpoints']}]],
   evidence:[inspect,['Política','Policy','kubectl get netpol checkout -n shop -o yaml'],['Teste guest','Test guest','kubectl exec guest -n shop -- wget -qO- http://checkout']],
   hints:[['Compare os rótulos dos clientes com as regras de entrada.','Compare client labels with ingress rules.'],['Use podSelector em from e limite ports a TCP 80.','Use podSelector in from and restrict ports to TCP 80.']],
   cause:['A lista de entrada vazia bloqueava inclusive o cliente autorizado. Remover a política também liberaria guest.','Empty ingress rules blocked even the authorized client. Removing the policy would also admit guest.'],
   setup:[...setup,client('guest'),app({replicas:2}),expose,policy('[]')],
   solve:[policy('[{from: [{podSelector: {matchLabels: {app: client}}}], ports: [{protocol: TCP, port: 80}]}]')],
   checks:[healthy,['client alcança cada Pod em TCP 80','client reaches each Pod on TCP 80',q=>q.get('Pod','shop','client').metadata.labels.app==='client'&&q.ready(q.get('Pod','shop','client'))&&every(q,p=>q.reach('shop/client',p,80))],
    ['guest e clientes externos continuam bloqueados','guest and external clients stay blocked',q=>q.get('Pod','shop','guest').metadata.labels.app==='guest'&&q.ready(q.get('Pod','shop','guest'))&&every(q,p=>!q.reach('shop/guest',p,80)&&!q.reach('default/client',p,80)&&!q.reach('shop/other',p,80)),1],
    ['Entrada restrita a TCP 80','Ingress restricted to TCP 80',q=>q.endpoints('shop','checkout').every(({pod})=>
     q.list('NetworkPolicy','shop').filter(n=>lab.matches(n.spec.podSelector,pod.metadata.labels)).every(n=>
      (n.spec.ingress||[]).every(r=>r.ports?.length&&r.ports.every(p=>p.port===80&&(p.protocol||'TCP')==='TCP'&&(!p.endPort||p.endPort===80))))),1]]
  };
 }
 if(id==='checkout-scale')return {
  id,diagnosis:['capacity','request'],
  brief:['O HTTP responde com apenas uma réplica. Configure o checkout com request de CPU de 100m e HPA checkout de 3 a 6 réplicas, alvo de CPU de 70%. O simulador aplica os limites, sem gerar tráfego.','HTTP works with just one replica. Set a 100m CPU request and configure HPA checkout for 3 to 6 replicas targeting 70% CPU. The simulator enforces bounds without generating traffic.'],
  questions:[
   ['O que o teste HTTP não garante?','What does HTTP success fail to prove?',{capacity:['Capacidade mínima','Minimum capacity'],dns:['Resolução do nome','Name resolution'],route:['Conexão ao Service','Service connectivity']}],
   ['O que falta para medir utilização?','What is missing for utilization?',{limit:['Limite de memória','Memory limit'],request:['Request de CPU','CPU request'],disk:['Um PVC','A PVC']}]],
  evidence:[['Deployment','Deployment','kubectl get deploy checkout -n shop -o yaml'],['HPA','HPA','kubectl get hpa -n shop'],['CPU','CPU','kubectl top pods -n shop']],
  hints:[['Inspecione resources.requests do container.','Inspect the container resources.requests.'],['Use set resources e autoscale com --min, --max e --cpu.','Use set resources and autoscale with --min, --max and --cpu.']],
  cause:['O mínimo do HPA recupera a capacidade. O request fornece a referência para a utilização de CPU.','The HPA minimum restores capacity. The request provides the baseline for CPU utilization.'],
  setup:[...setup,app({replicas:1}),expose],
  solve:['kubectl set resources deployment checkout -n shop --requests=cpu=100m','kubectl autoscale deployment checkout -n shop --min=3 --max=6 --cpu=70%'],
  checks:[['Request de CPU de 100m','100m CPU request',q=>lab.qty(first(q.get('Deployment','shop','checkout')).resources.requests.cpu)===0.1],
   ['HPA checkout de 3 a 6 com CPU a 70% e métrica disponível','HPA checkout spans 3–6 with a 70% CPU target and available metrics',q=>{
    const h=q.get('HorizontalPodAutoscaler','shop','checkout'),s=h.spec;
    return s.scaleTargetRef.kind==='Deployment'&&s.scaleTargetRef.name==='checkout'&&s.minReplicas===3&&s.maxReplicas===6&&s.metrics.some(m=>m.resource?.name==='cpu'&&m.resource.target.averageUtilization===70)&&h.status.currentMetrics?.length>0;
   }],
   ['3 a 6 réplicas disponíveis com endpoints','3–6 available replicas with endpoints',q=>{const n=q.endpoints('shop','checkout').length;return n>=3&&n<=6&&q.rolled('shop','checkout',n)}]]
 };
 if(id==='checkout-volume'){
  const original=q=>{
   const c=q.get('PersistentVolumeClaim','shop','orders'),v=q.get('PersistentVolume','','orders-pv');
   if(c.metadata.deletionTimestamp||v.metadata.deletionTimestamp||c.status.phase!=='Bound'||v.status.phase!=='Bound'||c.spec.volumeName!=='orders-pv'||v.spec.claimRef.uid!==c.metadata.uid)return;
   return q.volumeFiles.get(v.metadata.uid+'@'+c.metadata.uid);
  };
  return {
   id,diagnosis:['claim','record'],
   brief:['Restaure uma réplica do checkout com o PVC original orders montado em /data. Salve o conteúdo de /data/last-order em /opt/answers/order.txt. Não recrie o PV nem o PVC.','Restore one checkout replica with the original orders PVC mounted at /data. Save the contents of /data/last-order to /opt/answers/order.txt. Do not recreate the PV or PVC.'],
   questions:[
    ['Por que o Pod está Pending?','Why is the Pod Pending?',{cpu:['CPU insuficiente','Insufficient CPU'],claim:['Referência a PVC inexistente','Missing PVC reference'],image:['Imagem inválida','Bad image']}],
    ['Que evidência confirma a recuperação?','What confirms recovery?',{http:['Somente HTTP','HTTP alone'],bound:['Qualquer PVC Bound','Any bound PVC'],record:['Ler o pedido do volume original','Read the order from the original volume']}]],
   evidence:[['Volumes','Volumes','kubectl get pvc -n shop'],['Eventos','Events','kubectl get events -n shop'],['Deployment','Deployment','kubectl get deploy checkout -n shop -o yaml']],
   hints:[['Compare claimName no Deployment com o nome do PVC Bound.','Compare claimName in the Deployment with the bound PVC name.'],['Corrija o volume do template e use kubectl exec com cat e redirecionamento.','Repair the template volume and use kubectl exec with cat and redirection.']],
   cause:['O Pod referenciava orders-old. Criar um volume vazio poderia restaurar HTTP sem recuperar o pedido.','The Pod referenced orders-old. A blank volume could restore HTTP without recovering the order.'],
   setup:[...setup,yaml(`apiVersion: v1
kind: PersistentVolume
metadata: {name: orders-pv}
spec:
  storageClassName: manual
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  hostPath: {path: /srv/orders}`),yaml(`apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: orders, namespace: shop}
spec:
  storageClassName: manual
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}`),
    app({pod:`
      volumes:
      - name: data
        persistentVolumeClaim: {claimName: orders-old}`,extra:`
        volumeMounts:
        - {name: data, mountPath: /data}`}),expose],
   prepared:C=>{
    const claimUid=C.get('PersistentVolumeClaim','shop','orders').metadata.uid;
    const volumeUid=C.get('PersistentVolume','','orders-pv').metadata.uid;
    C.volumeFiles=new Map([[volumeUid+'@'+claimUid,{'last-order':'ORDER-'+lab.hash(volumeUid)}]]);
   },
   solve:[`kubectl patch deploy checkout -n shop -p '{"spec":{"template":{"spec":{"volumes":[{"name":"data","persistentVolumeClaim":{"claimName":"orders"}}]}}}}'`,
    'kubectl exec -n shop deploy/checkout -- cat /data/last-order > /opt/answers/order.txt'],
   checks:[['PV e PVC originais vinculados','Original PV and PVC bound',q=>!!original(q),1],
   ['Uma réplica pronta com orders em /data','One ready replica with orders at /data',q=>{
    const d=q.get('Deployment','shop','checkout'),v=d.spec.template.spec.volumes.find(v=>v.persistentVolumeClaim?.claimName==='orders');
    return q.rolled('shop','checkout',1)&&first(d).volumeMounts.some(m=>m.name===v.name&&m.mountPath==='/data'&&!m.subPath);
   }],
   ['Último pedido recuperado','Last order recovered',q=>q.file('/opt/answers/order.txt').trim()===original(q)?.['last-order']]]
  };
 }
}
})();
