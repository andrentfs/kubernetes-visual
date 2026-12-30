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

(window.K8SLAB=window.K8SLAB||{}).tasks=[
/* ---------- armazenamento ---------- */
T('pv-pvc',{cka:'storage-pvpvc',ckad:'design-vols'},8,'apollo','storage',{
 title:['Volume para os logs','A volume for the logs'],
 en:`Create a PersistentVolume named \`logs-pv\`:
- capacity \`1Gi\`, access mode \`ReadWriteOnce\`
- storage class \`manual\`, reclaim policy \`Retain\`
- host path \`/srv/logs\`

In namespace \`apollo\`, create a PersistentVolumeClaim named \`logs-pvc\` that requests \`500Mi\` from the same class. It must bind to \`logs-pv\`.

Create a Pod named \`logger\` in the same namespace, with image \`nginx:1.27\`, that mounts the claim at \`/var/log/app\`.`,
 pt:`Crie um PersistentVolume chamado \`logs-pv\`:
- capacidade \`1Gi\`, modo de acesso \`ReadWriteOnce\`
- classe de armazenamento \`manual\`, política de recuperação \`Retain\`
- caminho no host \`/srv/logs\`

No namespace \`apollo\`, crie um PersistentVolumeClaim chamado \`logs-pvc\` que pede \`500Mi\` da mesma classe. Ele deve se ligar ao \`logs-pv\`.

Crie um Pod chamado \`logger\` no mesmo namespace, com a imagem \`nginx:1.27\`, que monta o claim em \`/var/log/app\`.`,
 hint:['O PVC e o PV precisam do mesmo storageClassName e do mesmo modo de acesso. PV e PVC não têm gerador no kubectl: copie o exemplo da documentação.','The PVC and the PV need the same storageClassName and access mode. kubectl has no generator for them: start from the example in the docs.'],
 docs:D+'tasks/configure-pod-container/configure-persistent-volume-storage/',
 setup:['kubectl create namespace apollo'],
 solve:[yaml(`apiVersion: v1
kind: PersistentVolume
metadata:
  name: logs-pv
spec:
  capacity:
    storage: 1Gi
  accessModes:
  - ReadWriteOnce
  storageClassName: manual
  persistentVolumeReclaimPolicy: Retain
  hostPath:
    path: /srv/logs
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: logs-pvc
  namespace: apollo
spec:
  storageClassName: manual
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: logger
  namespace: apollo
spec:
  containers:
  - name: logger
    image: nginx:1.27
    volumeMounts:
    - name: logs
      mountPath: /var/log/app
  volumes:
  - name: logs
    persistentVolumeClaim:
      claimName: logs-pvc`)],
 checks:[
  ['O PV logs-pv tem a capacidade, o modo, a classe, a política e o caminho pedidos','PV logs-pv has the requested capacity, mode, class, policy and path',q=>{const s=q.get('PersistentVolume','','logs-pv').spec;return s.capacity.storage==='1Gi'&&s.accessModes.join()==='ReadWriteOnce'&&s.storageClassName==='manual'&&s.persistentVolumeReclaimPolicy==='Retain'&&s.hostPath.path==='/srv/logs'}],
  ['O PVC logs-pvc está ligado ao logs-pv','PVC logs-pvc is bound to logs-pv',q=>{const c=q.get('PersistentVolumeClaim','apollo','logs-pvc');return c.status.phase==='Bound'&&c.spec.volumeName==='logs-pv'&&c.spec.resources.requests.storage==='500Mi'}],
  ['O Pod logger monta o claim em /var/log/app e está pronto','Pod logger mounts the claim at /var/log/app and is ready',q=>{const p=q.get('Pod','apollo','logger'),c=p.spec.containers[0],v=p.spec.volumes.find(x=>x.persistentVolumeClaim?.claimName==='logs-pvc');return c.image==='nginx:1.27'&&c.volumeMounts.some(m=>m.name===v.name&&m.mountPath==='/var/log/app')&&q.ready(p)}],
 ]}),
T('default-class',{cka:'storage-sc'},5,'','storage',{
 title:['Uma nova classe padrão','A new default class'],
 en:`Create a StorageClass named \`fast\`:
- provisioner \`rancher.io/local-path\`
- volumes are created only when a Pod uses them (\`WaitForFirstConsumer\`)
- volume expansion is allowed

Make \`fast\` the default class. It must be the only default class in the cluster. Don't delete any other class.`,
 pt:`Crie uma StorageClass chamada \`fast\`:
- provisioner \`rancher.io/local-path\`
- os volumes só são criados quando um Pod os usa (\`WaitForFirstConsumer\`)
- a expansão de volume é permitida

Faça da \`fast\` a classe padrão. Ela deve ser a única padrão do cluster. Não apague nenhuma outra classe.`,
 hint:['A classe padrão é marcada pela anotação storageclass.kubernetes.io/is-default-class. Veja quem a tem agora com kubectl get sc.','The default class is marked by the annotation storageclass.kubernetes.io/is-default-class. See which class has it with kubectl get sc.'],
 docs:D+'tasks/administer-cluster/change-default-storage-class/',
 setup:[yaml(`apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: standard
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"
provisioner: rancher.io/local-path
volumeBindingMode: WaitForFirstConsumer`)],
 solve:[yaml(`apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"
provisioner: rancher.io/local-path
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true`),`kubectl annotate storageclass standard storageclass.kubernetes.io/is-default-class=false --overwrite`],
 checks:[
  ['A classe fast tem o provisioner, o modo de ligação e a expansão pedidos','Class fast has the requested provisioner, binding mode and expansion',q=>{const c=q.get('StorageClass','','fast');return c.provisioner==='rancher.io/local-path'&&c.volumeBindingMode==='WaitForFirstConsumer'&&c.allowVolumeExpansion===true}],
  ['A fast é a única classe padrão','fast is the only default class',q=>q.list('StorageClass').filter(c=>c.metadata.annotations?.['storageclass.kubernetes.io/is-default-class']==='true').map(c=>c.metadata.name).join()==='fast'],
  ['A classe standard continua no cluster','Class standard is still in the cluster',q=>!!q.get('StorageClass','','standard'),1],
 ]}),

T('late-binding',{cka:'storage-vol'},7,'mercury','storage',{
 title:['O volume que espera o Pod','The volume that waits for the Pod'],
 en:`In namespace \`mercury\`, create a PersistentVolumeClaim named \`data\`:
- storage class \`standard\`, access mode \`ReadWriteOnce\`
- request \`2Gi\`

Create a Pod named \`writer\` in the same namespace, with image \`nginx:1.27\`, that mounts the claim at \`/data\`.

The data must survive the claim. Change the reclaim policy of the volume that was created for \`data\` to \`Retain\`. Don't change the storage class.`,
 pt:`No namespace \`mercury\`, crie um PersistentVolumeClaim chamado \`data\`:
- classe \`standard\`, modo de acesso \`ReadWriteOnce\`
- pedido de \`2Gi\`

Crie um Pod chamado \`writer\` no mesmo namespace, com a imagem \`nginx:1.27\`, que monte o PVC em \`/data\`.

Os dados devem sobreviver ao PVC. Mude a política de retenção do volume criado para \`data\` para \`Retain\`. Não mude a classe.`,
 hint:['Com WaitForFirstConsumer, o PVC fica Pending até um Pod usá-lo. Crie o Pod e só depois procure o volume com kubectl get pv.','With WaitForFirstConsumer, the claim stays Pending until a Pod uses it. Create the Pod, then look for the volume with kubectl get pv.'],
 docs:D+'tasks/administer-cluster/change-pv-reclaim-policy/',
 setup:['kubectl create namespace mercury'],
 solve:[yaml(`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
  namespace: mercury
spec:
  storageClassName: standard
  accessModes: ["ReadWriteOnce"]
  resources:
    requests:
      storage: 2Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: writer
  namespace: mercury
spec:
  containers:
  - name: writer
    image: nginx:1.27
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: data`),
  "kubectl patch pv $(kubectl get pvc data -n mercury -o jsonpath='{.spec.volumeName}') -p '{\"spec\":{\"persistentVolumeReclaimPolicy\":\"Retain\"}}'"],
 checks:[
  ['O PVC pede o que foi solicitado e está Bound','The claim matches the request and is Bound',q=>{const c=q.get('PersistentVolumeClaim','mercury','data');return c.spec.storageClassName==='standard'&&c.spec.accessModes.join()==='ReadWriteOnce'&&c.spec.resources.requests.storage==='2Gi'&&c.status.phase==='Bound'}],
  ['O Pod está pronto e monta o PVC em /data','The Pod is ready and mounts the claim at /data',q=>{const p=q.get('Pod','mercury','writer'),v=p.spec.volumes.find(x=>x.persistentVolumeClaim?.claimName==='data');return q.ready(p)&&p.spec.containers[0].image==='nginx:1.27'&&p.spec.containers[0].volumeMounts.some(m=>m.name===v.name&&m.mountPath==='/data')}],
  ['O volume do PVC fica com a política Retain','The volume of the claim has the Retain policy',q=>q.get('PersistentVolume','',q.get('PersistentVolumeClaim','mercury','data').spec.volumeName).spec.persistentVolumeReclaimPolicy==='Retain',3],
  ['A classe standard não mudou','The standard class did not change',q=>(q.get('StorageClass','','standard').reclaimPolicy||'Delete')==='Delete',1],
 ]}),
/* ---------- investigação ---------- */
T('node-notready',{cka:'trouble-tnode'},6,'','trouble',{
 title:['Um node fora do ar','A node is down'],
 en:`Node \`node-2\` is \`NotReady\`.

Connect to it with \`ssh node-2\`, find the cause and fix it. The fix must still work after the node restarts.`,
 pt:`O node \`node-2\` está \`NotReady\`.

Entre nele com \`ssh node-2\`, encontre a causa e corrija. A correção deve continuar valendo depois que o node reiniciar.`,
 hint:['Quem avisa o control plane que o node está vivo é o kubelet. No node: systemctl status kubelet.','The kubelet tells the control plane that the node is alive. On the node: systemctl status kubelet.'],
 docs:D+'tasks/debug/debug-cluster/',
 setup:[],local:true,
 world:C=>{Object.assign(C.hosts['node-2'],{kubelet:false,enabled:false})},
 solve:['ssh node-2','sudo systemctl enable --now kubelet','exit'],
 checks:[
  ['O node-2 está Ready','node-2 is Ready',q=>q.get('Node','','node-2').status.conditions.find(c=>c.type==='Ready').status==='True'],
  ['O kubelet sobe sozinho com o node (enable)','The kubelet starts with the node (enable)',q=>q.host('node-2').enabled],
 ]}),
T('no-endpoints',{cka:'trouble-tsvc',ckad:'obs-debug'},6,'store','trouble',{
 title:['Service sem resposta','A Service that never answers'],
 en:`Clients in namespace \`store\` can't reach the Service \`cart\` on port \`80\`. The Pods of Deployment \`cart\` are healthy.

Find what is wrong in the Service and fix it. Don't change the Deployment or the Service port.`,
 pt:`Os clientes do namespace \`store\` não alcançam o Service \`cart\` na porta \`80\`. Os Pods do Deployment \`cart\` estão saudáveis.

Descubra o que está errado no Service e corrija. Não mude o Deployment nem a porta do Service.`,
 hint:['Compare o selector do Service com os rótulos dos Pods e o targetPort com a porta do container. São dois erros.','Compare the Service selector with the Pod labels, and targetPort with the container port. There are two mistakes.'],
 docs:D+'tasks/debug/debug-application/debug-service/',
 setup:['kubectl create namespace store',deploy('store','cart','nginx:1.27',{replicas:2,extra:`
        ports:
        - containerPort: 80`}),yaml(`apiVersion: v1
kind: Service
metadata:
  name: cart
  namespace: store
spec:
  selector:
    app: carts
  ports:
  - port: 80
    targetPort: 8080`)],
 solve:[`kubectl patch service cart -n store -p '{"spec":{"selector":{"app":"cart"},"ports":[{"port":80,"targetPort":80}]}}'`],
 checks:[
  ['O Service tem os 2 Pods como destino','The Service has both Pods as endpoints',q=>q.endpoints('store','cart').length===2],
  ['Os destinos usam a porta 80 do container','The endpoints use container port 80',q=>q.endpoints('store','cart').length>0&&q.endpoints('store','cart').every(e=>e.port===80)&&q.get('Service','store','cart').spec.ports[0].port===80],
  ['O Deployment não mudou','The Deployment didn’t change',q=>{const d=q.get('Deployment','store','cart');return d.spec.replicas===2&&d.spec.template.metadata.labels.app==='cart'&&first(d).image==='nginx:1.27'},1],
 ]}),
T('pending-pods',{cka:'work-sched',ckad:'env-req'},5,'batch','sched',{
 title:['Pods que não saem de Pending','Pods stuck in Pending'],
 en:`The Pods of Deployment \`report\` in namespace \`batch\` stay \`Pending\`.

Each container needs only \`250m\` of CPU to work. Fix the Deployment so that all \`3\` replicas run. Don't change the number of replicas.`,
 pt:`Os Pods do Deployment \`report\`, no namespace \`batch\`, não saem de \`Pending\`.

Cada container precisa de só \`250m\` de CPU para funcionar. Corrija o Deployment para que as \`3\` réplicas rodem. Não mude o número de réplicas.`,
 hint:['O motivo está no fim do kubectl describe pod. Depois, kubectl set resources.','The reason is at the end of kubectl describe pod. Then use kubectl set resources.'],
 docs:D+'concepts/configuration/manage-resources-containers/',
 setup:['kubectl create namespace batch',deploy('batch','report','nginx:1.27',{replicas:3,extra:`
        resources:
          requests:
            cpu: "6"`})],
 solve:['kubectl set resources deployment report -n batch --requests=cpu=250m'],
 checks:[
  ['O container pede 250m de CPU','The container requests 250m of CPU',q=>first(q.get('Deployment','batch','report')).resources.requests.cpu==='250m'],
  ['As 3 réplicas estão prontas','All 3 replicas are ready',q=>q.rolled('batch','report',3)],
 ]}),
T('crash-config',{cka:'trouble-tlogs',ckad:'obs-debug'},8,'pay','trouble',{
 title:['CrashLoopBackOff no gateway','CrashLoopBackOff in the gateway'],
 en:`The Pods of Deployment \`gateway\` in namespace \`pay\` keep restarting.

1. Write the logs of one failing Pod to \`/opt/answers/gateway.log\`.
2. The missing value is in the ConfigMap \`gateway\`, key \`db_host\`. Fix the Deployment so that the container reads it from the ConfigMap. Don't write the value in the Deployment.`,
 pt:`Os Pods do Deployment \`gateway\`, no namespace \`pay\`, reiniciam sem parar.

1. Grave os logs de um Pod com falha em \`/opt/answers/gateway.log\`.
2. O valor que falta está no ConfigMap \`gateway\`, chave \`db_host\`. Corrija o Deployment para o container ler o valor do ConfigMap. Não escreva o valor no Deployment.`,
 hint:['O log diz o nome da variável. Use valueFrom.configMapKeyRef ou kubectl set env --from=configmap/… e confira o nome.','The log gives the variable name. Use valueFrom.configMapKeyRef, or kubectl set env --from=configmap/… and check the name.'],
 docs:D+'tasks/configure-pod-container/configure-pod-configmap/',
 setup:['kubectl create namespace pay','kubectl create configmap gateway --from-literal=db_host=postgres.pay.svc -n pay',deploy('pay','gateway','registry.example.com/gateway:2.4',{replicas:2})],
 world:C=>{C.images['registry.example.com/gateway']={tags:['2.4'],port:8080,env:['DB_HOST'],fail:['gateway 2.4 starting','fatal: environment variable DB_HOST is not set'],lines:['gateway 2.4 starting','connected to the database','listening on :8080']}},
 solve:[`kubectl logs deployment/gateway -n pay > /opt/answers/gateway.log`,'kubectl set env deployment/gateway -n pay --from=configmap/gateway'],
 checks:[
  ['O arquivo tem o erro do container','The file has the container error',q=>q.local||/DB_HOST is not set/.test(q.file('/opt/answers/gateway.log'))],
  ['DB_HOST vem do ConfigMap gateway','DB_HOST comes from ConfigMap gateway',q=>{const e=first(q.get('Deployment','pay','gateway')).env.find(x=>x.name==='DB_HOST');return e.valueFrom.configMapKeyRef.name==='gateway'&&e.valueFrom.configMapKeyRef.key==='db_host'}],
  ['As 2 réplicas estão prontas','Both replicas are ready',q=>q.rolled('pay','gateway',2)],
 ]}),
T('top-cpu',{cka:'trouble-tmon',ckad:'obs-cli'},3,'telemetry','observ',{
 title:['Quem usa mais CPU','The Pod that uses the most CPU'],
 en:`Look at the Pods with the label \`tier=worker\` in namespace \`telemetry\`.

Write the name of the one that uses the most CPU to \`/opt/answers/top-pod.txt\`.`,
 pt:`Veja os Pods com o rótulo \`tier=worker\` no namespace \`telemetry\`.

Grave em \`/opt/answers/top-pod.txt\` o nome do que mais usa CPU.`,
 hint:['kubectl top pods aceita -l e --sort-by=cpu.','kubectl top pods accepts -l and --sort-by=cpu.'],
 docs:D+'reference/kubectl/generated/kubectl_top/kubectl_top_pod/',
 setup:['kubectl create namespace telemetry',...['worker-a','worker-b','worker-c'].map(n=>pod('telemetry',n,'nginx:1.27',{labels:{app:n,tier:'worker'}})),pod('telemetry','indexer','nginx:1.27',{labels:{app:'indexer',tier:'search'}})],local:true,
 world:C=>{Object.assign(C.usage,{'telemetry/worker-a':{cpu:84,memory:210},'telemetry/worker-b':{cpu:312,memory:96},'telemetry/worker-c':{cpu:127,memory:340},'telemetry/indexer':{cpu:655,memory:512}})},
 solve:['kubectl top pods -n telemetry -l tier=worker --sort-by=cpu --no-headers | head -1 | awk \'{print $1}\' > /opt/answers/top-pod.txt'],
 checks:[['O arquivo tem só o nome do Pod certo','The file has only the right Pod name',q=>q.file('/opt/answers/top-pod.txt').trim().replace(/^pods?\//,'')==='worker-b']]}),

/* ---------- workloads e agendamento ---------- */
T('rollback',{cka:'work-roll',ckad:'deploy-roll'},5,'shop','rollout',{
 title:['Voltar a versão','Roll back a release'],
 en:`The last release of Deployment \`web\` in namespace \`shop\` never became ready.

1. Roll the Deployment back to the previous revision.
2. Scale it to \`4\` replicas.
3. Write the image it runs now to \`/opt/answers/web-image.txt\`.`,
 pt:`A última versão do Deployment \`web\`, no namespace \`shop\`, nunca ficou pronta.

1. Volte o Deployment para a revisão anterior.
2. Escale para \`4\` réplicas.
3. Grave em \`/opt/answers/web-image.txt\` a imagem que ele usa agora.`,
 hint:['kubectl rollout history mostra as revisões; kubectl rollout undo volta uma.','kubectl rollout history lists the revisions; kubectl rollout undo goes back one.'],
 docs:D+'concepts/workloads/controllers/deployment/#rolling-back-a-deployment',
 setup:['kubectl create namespace shop','kubectl create deployment web --image=nginx:1.27 --replicas=3 -n shop','kubectl set image deployment/web nginx=nginx:1.270 -n shop'],
 solve:['kubectl rollout undo deployment/web -n shop','kubectl scale deployment web --replicas=4 -n shop',`kubectl get deployment web -n shop -o jsonpath='{.spec.template.spec.containers[0].image}' > /opt/answers/web-image.txt`],
 checks:[
  ['O Deployment usa nginx:1.27 de novo','The Deployment runs nginx:1.27 again',q=>first(q.get('Deployment','shop','web')).image==='nginx:1.27'],
  ['As 4 réplicas estão prontas','All 4 replicas are ready',q=>q.rolled('shop','web',4)],
  ['O arquivo tem a imagem','The file has the image',q=>q.file('/opt/answers/web-image.txt').trim()==='nginx:1.27',1],
 ]}),
T('rolling-params',{ckad:'deploy-roll'},6,'release','rollout',{
 title:['Atualizar sem perder capacidade','Update without losing capacity'],
 en:`Deployment \`api\` in namespace \`release\` must never run fewer Pods than its replica count during an update.

1. Set the rolling update to at most \`1\` extra Pod and \`0\` unavailable Pods.
2. Update container \`api\` to the image \`nginx:1.28\`.
3. Record the change cause \`upgrade to 1.28\` in the rollout history.`,
 pt:`O Deployment \`api\`, no namespace \`release\`, nunca pode ter menos Pods que o número de réplicas durante uma atualização.

1. Configure a atualização gradual com no máximo \`1\` Pod a mais e \`0\` indisponíveis.
2. Atualize o container \`api\` para a imagem \`nginx:1.28\`.
3. Registre a causa \`upgrade to 1.28\` no histórico de rollout.`,
 hint:['strategy.rollingUpdate tem maxSurge e maxUnavailable. A causa é a anotação kubernetes.io/change-cause no Deployment.','strategy.rollingUpdate has maxSurge and maxUnavailable. The cause is the annotation kubernetes.io/change-cause on the Deployment.'],
 docs:D+'concepts/workloads/controllers/deployment/#rolling-update-deployment',
 setup:['kubectl create namespace release',deploy('release','api','nginx:1.27',{replicas:3})],
 solve:[`kubectl patch deployment api -n release -p '{"spec":{"strategy":{"rollingUpdate":{"maxSurge":1,"maxUnavailable":0}}}}'`,'kubectl set image deployment/api api=nginx:1.28 -n release',`kubectl annotate deployment api -n release kubernetes.io/change-cause='upgrade to 1.28'`],
 checks:[
  ['maxSurge é 1 e maxUnavailable é 0','maxSurge is 1 and maxUnavailable is 0',q=>{const s=q.get('Deployment','release','api').spec.strategy;return s.type==='RollingUpdate'&&String(s.rollingUpdate.maxSurge)==='1'&&['0','0%'].includes(String(s.rollingUpdate.maxUnavailable))}],
  ['As 3 réplicas usam nginx:1.28','All 3 replicas run nginx:1.28',q=>first(q.get('Deployment','release','api')).image==='nginx:1.28'&&q.rolled('release','api',3)],
  ['A causa aparece na revisão atual','The change cause is on the current revision',q=>q.get('Deployment','release','api').metadata.annotations['kubernetes.io/change-cause']==='upgrade to 1.28',1],
 ]}),
T('node-select',{cka:'work-sched'},7,'','sched',{
 title:['Um node reservado','A dedicated node'],
 en:`Node \`node-1\` is reserved for caches: it has the taint \`dedicated=cache:NoSchedule\`. Don't remove the taint.

1. Add the label \`disk=ssd\` to \`node-1\`.
2. In namespace \`default\`, create a Pod named \`cache\` with image \`redis:7\`. It must tolerate the taint and must run only on nodes with the label \`disk=ssd\`.`,
 pt:`O node \`node-1\` é reservado para caches: ele tem o taint \`dedicated=cache:NoSchedule\`. Não remova o taint.

1. Coloque o rótulo \`disk=ssd\` no \`node-1\`.
2. No namespace \`default\`, crie um Pod chamado \`cache\` com a imagem \`redis:7\`. Ele deve tolerar o taint e só pode rodar em nodes com o rótulo \`disk=ssd\`.`,
 hint:['A toleration deixa entrar; o nodeSelector escolhe o node. Você precisa dos dois.','The toleration lets the Pod in; the nodeSelector picks the node. You need both.'],
 docs:D+'concepts/scheduling-eviction/taint-and-toleration/',
 setup:['kubectl taint nodes node-1 dedicated=cache:NoSchedule'],
 solve:['kubectl label node node-1 disk=ssd',yaml(`apiVersion: v1
kind: Pod
metadata:
  name: cache
spec:
  nodeSelector:
    disk: ssd
  tolerations:
  - key: dedicated
    operator: Equal
    value: cache
    effect: NoSchedule
  containers:
  - name: cache
    image: redis:7`)],
 checks:[
  ['O node-1 tem o rótulo e manteve o taint','node-1 has the label and kept the taint',q=>{const n=q.get('Node','','node-1');return n.metadata.labels.disk==='ssd'&&n.spec.taints.some(t=>t.key==='dedicated'&&t.value==='cache'&&t.effect==='NoSchedule')}],
  ['O Pod só aceita nodes com disk=ssd','The Pod accepts only nodes with disk=ssd',q=>{const s=q.get('Pod','default','cache').spec;return s.nodeSelector?.disk==='ssd'||(s.affinity?.nodeAffinity?.requiredDuringSchedulingIgnoredDuringExecution?.nodeSelectorTerms||[]).some(t=>(t.matchExpressions||[]).some(e=>e.key==='disk'&&(e.operator==='Exists'||e.values?.join()==='ssd')))}],
  ['O Pod roda redis:7 no node-1','The Pod runs redis:7 on node-1',q=>{const p=q.get('Pod','default','cache');return p.spec.nodeName==='node-1'&&p.spec.containers[0].image==='redis:7'&&q.ready(p)}],
 ]}),
T('priority',{cka:'work-sched'},6,'priority','sched',{
 title:['Prioridade de agendamento','Scheduling priority'],
 en:`Two priority classes were created by users: \`batch-low\` and \`critical-app\`.

1. Create a PriorityClass named \`app-high\`. Its value must be exactly \`1\` lower than the highest user-created class. It must not be the global default.
2. Make Deployment \`checkout\` in namespace \`priority\` use \`app-high\`.

Ignore the classes whose names start with \`system-\`.`,
 pt:`Duas classes de prioridade foram criadas por usuários: \`batch-low\` e \`critical-app\`.

1. Crie uma PriorityClass chamada \`app-high\`. O valor deve ser exatamente \`1\` a menos que a maior classe criada por usuários. Ela não pode ser a padrão global.
2. Faça o Deployment \`checkout\`, no namespace \`priority\`, usar a \`app-high\`.

Ignore as classes cujo nome começa com \`system-\`.`,
 hint:['kubectl get priorityclass mostra os valores. No Deployment, priorityClassName fica no spec do Pod.','kubectl get priorityclass lists the values. In the Deployment, priorityClassName goes in the Pod spec.'],
 docs:D+'concepts/scheduling-eviction/pod-priority-preemption/',
 setup:['kubectl create namespace priority','kubectl create priorityclass batch-low --value=1000','kubectl create priorityclass critical-app --value=50000',deploy('priority','checkout','nginx:1.27',{replicas:2})],
 solve:['kubectl create priorityclass app-high --value=49999',`kubectl patch deployment checkout -n priority -p '{"spec":{"template":{"spec":{"priorityClassName":"app-high"}}}}'`],
 checks:[
  ['A app-high vale 49999 e não é padrão global','app-high is 49999 and isn’t the global default',q=>{const c=q.get('PriorityClass','','app-high');return c.value===49999&&!c.globalDefault}],
  ['Os Pods do checkout usam a app-high','The checkout Pods use app-high',q=>q.get('Deployment','priority','checkout').spec.template.spec.priorityClassName==='app-high'&&q.rolled('priority','checkout',2)&&q.pods('priority',{app:'checkout'}).every(p=>p.spec.priority===49999)],
 ]}),
T('hpa',{cka:'work-hpa'},7,'scale','escala',{
 title:['Escalar pela CPU','Scale on CPU'],
 en:`Deployment \`front\` in namespace \`scale\` must scale by itself.

1. Its container has no CPU request, so utilization can't be calculated. Set a request of \`100m\`.
2. Create a HorizontalPodAutoscaler named \`front\` that keeps between \`2\` and \`6\` replicas and targets \`70%\` average CPU utilization.`,
 pt:`O Deployment \`front\`, no namespace \`scale\`, deve escalar sozinho.

1. O container não tem request de CPU, então a utilização não pode ser calculada. Defina um request de \`100m\`.
2. Crie um HorizontalPodAutoscaler chamado \`front\` que mantém entre \`2\` e \`6\` réplicas e mira \`70%\` de utilização média de CPU.`,
 hint:['kubectl set resources e depois kubectl autoscale … --cpu=70%.','kubectl set resources, then kubectl autoscale … --cpu=70%.'],
 docs:D+'tasks/run-application/horizontal-pod-autoscale-walkthrough/',
 setup:['kubectl create namespace scale',deploy('scale','front','nginx:1.27')],
 solve:['kubectl set resources deployment front -n scale --requests=cpu=100m','kubectl autoscale deployment front -n scale --min=2 --max=6 --cpu=70%'],
 checks:[
  ['O container pede 100m de CPU','The container requests 100m of CPU',q=>first(q.get('Deployment','scale','front')).resources.requests.cpu==='100m'],
  ['O HPA front aponta para o Deployment, de 2 a 6 réplicas','HPA front targets the Deployment, from 2 to 6 replicas',q=>{const h=q.get('HorizontalPodAutoscaler','scale','front').spec;return h.minReplicas===2&&h.maxReplicas===6&&h.scaleTargetRef.kind==='Deployment'&&h.scaleTargetRef.name==='front'}],
  ['O alvo é 70% de CPU','The target is 70% CPU',q=>q.get('HorizontalPodAutoscaler','scale','front').spec.metrics.some(m=>m.resource?.name==='cpu'&&m.resource.target.averageUtilization===70)],
 ]}),
T('config-env',{cka:'work-cm',ckad:'env-cm'},7,'conf','config',{
 title:['Configuração por variáveis','Configuration in variables'],
 en:`In namespace \`conf\`:

1. Create a ConfigMap named \`app-config\` with \`LOG_LEVEL=info\` and \`CACHE_TTL=60\`.
2. Create a Secret named \`app-secret\` with \`API_TOKEN=s3cr3t-42\`.
3. Change Deployment \`backend\`: its container must receive every key of \`app-config\` as an environment variable, and the key \`API_TOKEN\` of \`app-secret\` as the variable \`TOKEN\`.`,
 pt:`No namespace \`conf\`:

1. Crie um ConfigMap chamado \`app-config\` com \`LOG_LEVEL=info\` e \`CACHE_TTL=60\`.
2. Crie um Secret chamado \`app-secret\` com \`API_TOKEN=s3cr3t-42\`.
3. Altere o Deployment \`backend\`: o container deve receber todas as chaves do \`app-config\` como variáveis de ambiente, e a chave \`API_TOKEN\` do \`app-secret\` como a variável \`TOKEN\`.`,
 hint:['envFrom traz todas as chaves; env com valueFrom.secretKeyRef troca o nome da variável.','envFrom brings every key; env with valueFrom.secretKeyRef renames the variable.'],
 docs:D+'tasks/configure-pod-container/configure-pod-configmap/#configure-all-key-value-pairs-in-a-configmap-as-container-environment-variables',
 setup:['kubectl create namespace conf',deploy('conf','backend','nginx:1.27',{replicas:2})],
 solve:['kubectl create configmap app-config -n conf --from-literal=LOG_LEVEL=info --from-literal=CACHE_TTL=60','kubectl create secret generic app-secret -n conf --from-literal=API_TOKEN=s3cr3t-42',`kubectl patch deployment backend -n conf -p '{"spec":{"template":{"spec":{"containers":[{"name":"backend","envFrom":[{"configMapRef":{"name":"app-config"}}],"env":[{"name":"TOKEN","valueFrom":{"secretKeyRef":{"name":"app-secret","key":"API_TOKEN"}}}]}]}}}}'`],
 checks:[
  ['ConfigMap e Secret têm os valores pedidos','The ConfigMap and the Secret have the requested values',q=>{const d=q.get('ConfigMap','conf','app-config').data;return d.LOG_LEVEL==='info'&&d.CACHE_TTL==='60'&&q.secret('conf','app-secret').API_TOKEN==='s3cr3t-42'}],
  ['O container recebe LOG_LEVEL e CACHE_TTL do ConfigMap','The container gets LOG_LEVEL and CACHE_TTL from the ConfigMap',q=>{const c=first(q.get('Deployment','conf','backend')),e=q.env('conf',c);return e.LOG_LEVEL==='info'&&e.CACHE_TTL==='60'&&!(c.env||[]).some(x=>x.value==='info'||x.value==='60')}],
  ['TOKEN vem do Secret, sem o valor no Deployment','TOKEN comes from the Secret, not from the Deployment',q=>{const e=first(q.get('Deployment','conf','backend')).env.find(x=>x.name==='TOKEN').valueFrom.secretKeyRef;return e.name==='app-secret'&&e.key==='API_TOKEN'}],
  ['As 2 réplicas estão prontas','Both replicas are ready',q=>q.rolled('conf','backend',2),1],
 ]}),

T('share-node',{cka:'work-sched'},8,'studio','sched',{
 title:['Dividir o que sobra no node','Share what is left on the node'],
 en:`Deployment \`render\` in namespace \`studio\` is scaled to \`0\`. Its Pods can only run on \`node-1\`, next to other workloads.

Split what is still free on \`node-1\` among \`3\` replicas. Free is what the node can allocate minus what its Pods already request.
1. Set CPU and memory requests on the container. Together, the \`3\` replicas must request between \`70%\` and \`90%\` of the free CPU, and the same for memory.
2. Scale the Deployment to \`3\`. All replicas must run.

Don't change the other Pods.`,
 pt:`O Deployment \`render\`, no namespace \`studio\`, está com \`0\` réplicas. Os Pods dele só podem rodar no \`node-1\`, junto com outras cargas.

Divida o que ainda está livre no \`node-1\` entre \`3\` réplicas. Livre é o que o node pode alocar menos o que os Pods dele já pedem.
1. Defina requests de CPU e de memória no container. Juntas, as \`3\` réplicas devem pedir entre \`70%\` e \`90%\` da CPU livre, e o mesmo para a memória.
2. Escale o Deployment para \`3\`. Todas as réplicas devem rodar.

Não mude os outros Pods.`,
 hint:['kubectl describe node node-1 mostra Allocatable e, no fim, Allocated resources. Subtraia, tire uns 20% de folga e divida por 3. Se uma tentativa travar com réplicas Pending, escale para 0 antes de mudar os requests.','kubectl describe node node-1 shows Allocatable and, near the end, Allocated resources. Subtract, keep about 20% as slack and divide by 3. If an attempt gets stuck with Pending replicas, scale to 0 before you change the requests.'],
 docs:D+'concepts/configuration/manage-resources-containers/',
 setup:['kubectl create namespace studio',
  pod('studio','encoder','nginx:1.27',{spec:`
  nodeSelector:
    kubernetes.io/hostname: node-1`,extra:`
    resources:
      requests:
        cpu: 1200m
        memory: 2Gi`}),
  deploy('studio','render','nginx:1.27',{replicas:0,pod:`
      nodeSelector:
        kubernetes.io/hostname: node-1`})],
 solve:['kubectl describe node node-1','kubectl set resources deployment render -n studio --requests=cpu=750m,memory=1600Mi','kubectl scale deployment render -n studio --replicas=3'],
 checks:[
  ['Os requests de CPU usam de 70% a 90% do que estava livre','CPU requests use 70% to 90% of what was free',q=>SHARE(q,'cpu'),3],
  ['Os requests de memória usam de 70% a 90% do que estava livre','Memory requests use 70% to 90% of what was free',q=>SHARE(q,'memory'),3],
  ['As 3 réplicas estão prontas no node-1','All 3 replicas are ready on node-1',q=>q.rolled('studio','render',3)&&q.pods('studio',{app:'render'}).every(p=>p.spec.nodeName==='node-1')],
  ['O Pod encoder não mudou','The encoder Pod did not change',q=>{const r=q.get('Pod','studio','encoder').spec.containers[0].resources.requests;return r.cpu==='1200m'&&r.memory==='2Gi'},1],
 ]}),
/* ---------- arquitetura e acesso ---------- */
T('rbac-sa',{cka:'arch-rbac',ckad:'env-aaa'},7,'ci','rbac',{
 title:['Permissão para o pipeline','Permissions for the pipeline'],
 en:`In namespace \`ci\`:

1. Create a ServiceAccount named \`deployer\`.
2. Create a Role named \`deploy-manager\` that allows only \`get\`, \`list\`, \`create\` and \`update\` on Deployments.
3. Bind the Role to the ServiceAccount with a RoleBinding named \`deploy-manager\`.`,
 pt:`No namespace \`ci\`:

1. Crie uma ServiceAccount chamada \`deployer\`.
2. Crie um Role chamado \`deploy-manager\` que permite só \`get\`, \`list\`, \`create\` e \`update\` em Deployments.
3. Ligue o Role à ServiceAccount com um RoleBinding chamado \`deploy-manager\`.`,
 hint:['Os três têm gerador: kubectl create sa, role e rolebinding. Confira com kubectl auth can-i … --as=system:serviceaccount:ci:deployer -n ci.','All three have generators: kubectl create sa, role and rolebinding. Check with kubectl auth can-i … --as=system:serviceaccount:ci:deployer -n ci.'],
 docs:D+'reference/access-authn-authz/rbac/',
 setup:['kubectl create namespace ci'],
 solve:['kubectl create serviceaccount deployer -n ci','kubectl create role deploy-manager --verb=get,list,create,update --resource=deployments.apps -n ci','kubectl create rolebinding deploy-manager --role=deploy-manager --serviceaccount=ci:deployer -n ci'],
 checks:[
  ['A ServiceAccount, o Role e o RoleBinding existem com os nomes pedidos','The ServiceAccount, Role and RoleBinding exist with the right names',q=>!!q.get('ServiceAccount','ci','deployer')&&!!q.get('Role','ci','deploy-manager')&&q.get('RoleBinding','ci','deploy-manager').roleRef.name==='deploy-manager'],
  ['A conta pode get, list, create e update em Deployments no ci','The account can get, list, create and update Deployments in ci',q=>['get','list','create','update'].every(v=>q.can('system:serviceaccount:ci:deployer',v,'Deployment','ci'))],
  ['E não pode mais nada: nem apagar, nem Secrets, nem outro namespace','And nothing else: no delete, no Secrets, no other namespace',q=>!!q.get('RoleBinding','ci','deploy-manager')&&![['delete','Deployment','ci'],['patch','Deployment','ci'],['get','Secret','ci'],['get','Pod','ci'],['get','Deployment','default']].some(([v,k,n])=>q.can('system:serviceaccount:ci:deployer',v,k,n))],
 ]}),
T('rbac-user',{cka:'arch-rbac'},8,'support','rbac',{
 title:['Acesso de leitura para a Ana','Read access for Ana'],
 en:`User \`ana\` joined the support team.

1. In the whole cluster, she must be able to \`get\` and \`list\` nodes and PersistentVolumes. Use a ClusterRole and a ClusterRoleBinding, both named \`infra-viewer\`.
2. Only in namespace \`support\`, she must be able to \`get\` and \`list\` Pods and \`get\` their logs. Use a Role and a RoleBinding, both named \`log-reader\`.`,
 pt:`A usuária \`ana\` entrou no time de suporte.

1. No cluster inteiro, ela deve poder usar \`get\` e \`list\` em nodes e PersistentVolumes. Use um ClusterRole e um ClusterRoleBinding, ambos chamados \`infra-viewer\`.
2. Só no namespace \`support\`, ela deve poder usar \`get\` e \`list\` em Pods e \`get\` nos logs. Use um Role e um RoleBinding, ambos chamados \`log-reader\`.`,
 hint:['Logs são o sub-recurso pods/log. Nodes e PersistentVolumes não têm namespace, por isso pedem ClusterRoleBinding.','Logs are the subresource pods/log. Nodes and PersistentVolumes have no namespace, so they need a ClusterRoleBinding.'],
 docs:D+'reference/access-authn-authz/rbac/#referring-to-resources',
 setup:['kubectl create namespace support'],
 solve:['kubectl create clusterrole infra-viewer --verb=get,list --resource=nodes,persistentvolumes','kubectl create clusterrolebinding infra-viewer --clusterrole=infra-viewer --user=ana',yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: log-reader
  namespace: support
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list"]
- apiGroups: [""]
  resources: ["pods/log"]
  verbs: ["get"]`),'kubectl create rolebinding log-reader --role=log-reader --user=ana -n support'],
 checks:[
  ['A ana lê nodes e PersistentVolumes','ana can read nodes and PersistentVolumes',q=>!!q.get('ClusterRoleBinding','','infra-viewer')&&['get','list'].every(v=>q.can('ana',v,'Node')&&q.can('ana',v,'PersistentVolume'))],
  ['A ana lê Pods e logs no support','ana can read Pods and logs in support',q=>q.get('RoleBinding','support','log-reader').roleRef.kind==='Role'&&q.can('ana','get','Pod','support')&&q.can('ana','list','Pod','support')&&q.can('ana','get','Pod','support',{sub:'log'})],
  ['Ela não lê Pods em outros namespaces nem apaga nodes','She can’t read Pods in other namespaces or delete nodes',q=>!!q.get('ClusterRoleBinding','','infra-viewer')&&!q.can('ana','get','Pod','default')&&!q.can('ana','delete','Node')&&!q.can('ana','get','Secret','support')],
 ]}),
T('drain',{cka:'arch-life'},6,'prod','kubeadm',{
 title:['Manutenção de um node','Node maintenance'],
 en:`Node \`node-1\` will be updated.

1. Move every workload off \`node-1\` and make sure it receives no new Pods. DaemonSet Pods may stay.
2. The Pod \`legacy\` in namespace \`prod\` has no controller. It may be deleted.
3. Deployment \`orders\` in namespace \`prod\` must finish with its \`4\` replicas ready.

Leave the node ready for the maintenance: don't uncordon it.`,
 pt:`O node \`node-1\` vai ser atualizado.

1. Tire todas as cargas do \`node-1\` e garanta que ele não receba Pods novos. Os Pods de DaemonSet podem ficar.
2. O Pod \`legacy\`, no namespace \`prod\`, não tem controller. Ele pode ser apagado.
3. O Deployment \`orders\`, no namespace \`prod\`, deve terminar com as \`4\` réplicas prontas.

Deixe o node pronto para a manutenção: não use uncordon.`,
 hint:['kubectl drain diz qual opção falta: DaemonSets, dados em emptyDir e Pods sem controller.','kubectl drain tells you which option is missing: DaemonSets, emptyDir data and Pods with no controller.'],
 docs:D+'tasks/administer-cluster/safely-drain-node/',
 setup:['kubectl create namespace prod',yaml(`apiVersion: v1
kind: Pod
metadata:
  name: legacy
  namespace: prod
spec:
  nodeName: node-1
  containers:
  - name: legacy
    image: nginx:1.27`),deploy('prod','orders','nginx:1.27',{replicas:4,extra:`
        volumeMounts:
        - name: tmp
          mountPath: /scratch
      volumes:
      - name: tmp
        emptyDir: {}`}),'kubectl create poddisruptionbudget orders -n prod --selector=app=orders --min-available=2'],
 solve:['kubectl drain node-1 --ignore-daemonsets --delete-emptydir-data --force'],
 checks:[
  ['O node-1 não aceita Pods novos','node-1 accepts no new Pods',q=>q.get('Node','','node-1').spec.unschedulable===true],
  ['Só Pods de DaemonSet ficaram no node-1','Only DaemonSet Pods are left on node-1',q=>q.get('Node','','node-1').spec.unschedulable&&q.list('Pod').filter(p=>p.spec.nodeName==='node-1'&&p.metadata.ownerReferences?.[0]?.kind!=='DaemonSet'&&!p.metadata.deletionTimestamp).length===0],
  ['O orders tem 4 réplicas prontas em outro node','orders has 4 ready replicas on another node',q=>q.get('Node','','node-1').spec.unschedulable&&q.rolled('prod','orders',4)],
 ]}),

/* ---------- Services e rede ---------- */
T('nodeport',{cka:'net-svctype',ckad:'net-svc'},5,'edge','network',{
 title:['Abrir uma porta nos nodes','Open a port on the nodes'],
 en:`Deployment \`landing\` in namespace \`edge\` answers on container port \`80\`.

Create a Service named \`landing-np\` that makes it reachable from outside the cluster on port \`30080\` of every node. Inside the cluster, the Service port must be \`8080\`.`,
 pt:`O Deployment \`landing\`, no namespace \`edge\`, responde na porta \`80\` do container.

Crie um Service chamado \`landing-np\` que o torne acessível de fora do cluster na porta \`30080\` de cada node. Dentro do cluster, a porta do Service deve ser \`8080\`.`,
 hint:['kubectl expose não escolhe a nodePort: gere o YAML com --dry-run=client -o yaml e acrescente nodePort.','kubectl expose can’t choose the nodePort: generate the YAML with --dry-run=client -o yaml and add nodePort.'],
 docs:D+'concepts/services-networking/service/#type-nodeport',
 setup:['kubectl create namespace edge',deploy('edge','landing','nginx:1.27',{replicas:2})],
 solve:[yaml(`apiVersion: v1
kind: Service
metadata:
  name: landing-np
  namespace: edge
spec:
  type: NodePort
  selector:
    app: landing
  ports:
  - port: 8080
    targetPort: 80
    nodePort: 30080`)],
 checks:[
  ['O Service é NodePort na porta 30080','The Service is a NodePort on port 30080',q=>{const s=q.get('Service','edge','landing-np').spec;return s.type==='NodePort'&&s.ports.some(p=>p.nodePort===30080)}],
  ['A porta interna é 8080 e chega na 80 do container','The internal port is 8080 and reaches container port 80',q=>{const p=q.get('Service','edge','landing-np').spec.ports.find(p=>p.port===8080);return p.nodePort===30080&&String(p.targetPort??8080)==='80'}],
  ['Os 2 Pods recebem tráfego','Both Pods receive traffic',q=>q.endpoints('edge','landing-np').length===2],
 ]}),
T('ingress',{cka:'net-ing',ckad:'net-ing'},7,'web','service',{
 title:['Rotas por caminho','Routes by path'],
 en:`Services \`front\` (port \`80\`) and \`api\` (port \`8080\`) run in namespace \`web\`.

Create an Ingress named \`shop\` with the ingress class \`nginx\` for the host \`shop.example.com\`:
- paths that start with \`/\` go to \`front\`
- paths that start with \`/api\` go to \`api\``,
 pt:`Os Services \`front\` (porta \`80\`) e \`api\` (porta \`8080\`) rodam no namespace \`web\`.

Crie um Ingress chamado \`shop\` com a classe \`nginx\` para o host \`shop.example.com\`:
- caminhos que começam com \`/\` vão para o \`front\`
- caminhos que começam com \`/api\` vão para o \`api\``,
 hint:['Em kubectl create ingress --rule, o asterisco no fim do caminho gera pathType Prefix.','In kubectl create ingress --rule, an asterisk at the end of the path gives pathType Prefix.'],
 docs:D+'concepts/services-networking/ingress/',
 setup:['kubectl create namespace web',deploy('web','front','nginx:1.27'),deploy('web','api','nginx:1.27'),'kubectl expose deployment front -n web --port=80','kubectl expose deployment api -n web --port=8080 --target-port=80'],
 solve:[`kubectl create ingress shop -n web --class=nginx --rule='shop.example.com/*=front:80' --rule='shop.example.com/api*=api:8080'`],
 checks:[
  ['O Ingress usa a classe nginx e o host certo','The Ingress has class nginx and the right host',q=>{const s=q.get('Ingress','web','shop').spec;return s.ingressClassName==='nginx'&&s.rules.every(r=>r.host==='shop.example.com')}],
  ['/ vai para front:80','/ goes to front:80',q=>q.routes('web','shop').some(r=>r.path==='/'&&r.type==='Prefix'&&r.service==='front'&&r.port===80)],
  ['/api vai para api:8080','/api goes to api:8080',q=>q.routes('web','shop').some(r=>/^\/api\/?$/.test(r.path)&&r.type==='Prefix'&&r.service==='api'&&r.port===8080)],
 ]}),
T('netpol-db',{cka:'net-netpol',ckad:'net-netpol',cks:'setup-netsec'},9,'data','netpol',{
 title:['Quem pode falar com o banco','Who can talk to the database'],
 en:`In namespace \`data\`, the Pod with the label \`app=db\` accepts connections from anywhere.

Create a NetworkPolicy named \`db-access\` so that only these Pods can reach it, and only on TCP port \`5432\`:
- Pods with the label \`app=api\` in namespace \`data\`
- every Pod in namespace \`monitoring\`

Don't affect the traffic of the other Pods.`,
 pt:`No namespace \`data\`, o Pod com o rótulo \`app=db\` aceita conexões de qualquer lugar.

Crie uma NetworkPolicy chamada \`db-access\` para que só estes Pods o alcancem, e só na porta TCP \`5432\`:
- Pods com o rótulo \`app=api\` no namespace \`data\`
- todos os Pods do namespace \`monitoring\`

Não afete o tráfego dos outros Pods.`,
 hint:['São dois itens em from (um OU o outro). Todo namespace tem o rótulo kubernetes.io/metadata.name.','You need two items in from (one OR the other). Every namespace has the label kubernetes.io/metadata.name.'],
 docs:D+'concepts/services-networking/network-policies/',
 setup:['kubectl create namespace data','kubectl create namespace monitoring',pod('data','db','postgres:17',{extra:`
    env:
    - name: POSTGRES_PASSWORD
      value: example`}),pod('data','api','nginx:1.27'),pod('data','importer','nginx:1.27'),pod('monitoring','prometheus','nginx:1.27')],
 solve:[yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-access
  namespace: data
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: api
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: monitoring
    ports:
    - protocol: TCP
      port: 5432`)],
 checks:[
  ['api e monitoring chegam no db pela 5432','api and monitoring reach db on 5432',q=>!!q.get('NetworkPolicy','data','db-access')&&q.reach('data/api','data/db',5432)&&q.reach('monitoring/prometheus','data/db',5432)],
  ['O importer e outros namespaces não chegam','importer and other namespaces can’t reach it',q=>!q.reach('data/importer','data/db',5432)&&!q.reach('default/other','data/db',5432)],
  ['Só a porta 5432 está liberada','Only port 5432 is open',q=>!!q.get('NetworkPolicy','data','db-access')&&!q.reach('data/api','data/db',22)&&!q.reach('monitoring/prometheus','data/db',9090)],
  ['Os outros Pods não foram afetados','The other Pods aren’t affected',q=>!!q.get('NetworkPolicy','data','db-access')&&q.reach('data/importer','data/api',80)&&q.reach('data/db','data/api',80),1],
 ]}),

T('dns-down',{cka:'net-dns'},9,'atlas','network',{
 title:['Nenhum nome resolve','No name resolves'],
 en:`Pods in the cluster can't resolve Service names. CoreDNS stopped working after someone edited its configuration.

1. Write the log line that explains the failure to \`/opt/answers/coredns.log\`.
2. Fix the configuration. All \`2\` replicas of Deployment \`coredns\` must be ready.
3. From Pod \`client\` in namespace \`atlas\`, resolve \`catalog.atlas.svc.cluster.local\`. Write the IP address to \`/opt/answers/catalog.txt\`.

Don't change the image or the number of replicas.`,
 pt:`Os Pods do cluster não resolvem nomes de Services. O CoreDNS parou depois que alguém editou a configuração dele.

1. Grave em \`/opt/answers/coredns.log\` a linha do log que explica a falha.
2. Corrija a configuração. As \`2\` réplicas do Deployment \`coredns\` devem ficar prontas.
3. No Pod \`client\`, do namespace \`atlas\`, resolva \`catalog.atlas.svc.cluster.local\`. Grave o endereço IP em \`/opt/answers/catalog.txt\`.

Não mude a imagem nem o número de réplicas.`,
 hint:['O log mostra o arquivo e a linha do erro. O Corefile fica no ConfigMap coredns, no namespace kube-system. Depois de corrigir, reinicie com kubectl rollout restart.','The log gives the file and the line of the error. The Corefile is in ConfigMap coredns, in namespace kube-system. After the fix, use kubectl rollout restart.'],
 docs:D+'tasks/administer-cluster/dns-debugging-resolution/',
 setup:['kubectl create namespace atlas',deploy('atlas','catalog','nginx:1.27',{replicas:2}),'kubectl expose deployment catalog -n atlas --port=80',pod('atlas','client','busybox:1.36',{extra:`
    command: ["sleep", "infinity"]`}),
  "kubectl get configmap coredns -n kube-system -o yaml | sed 's/kubernetes cluster.local/kubernets cluster.local/' | kubectl replace -f -",'kubectl delete pod -n kube-system -l k8s-app=kube-dns'],
 solve:['kubectl logs -n kube-system -l k8s-app=kube-dns --tail=1 > /opt/answers/coredns.log',"kubectl get configmap coredns -n kube-system -o yaml | sed 's/kubernets cluster.local/kubernetes cluster.local/' | kubectl replace -f -",'kubectl rollout restart deployment coredns -n kube-system','kubectl exec client -n atlas -- nslookup catalog.atlas.svc.cluster.local',"kubectl get service catalog -n atlas -o jsonpath='{.spec.clusterIP}' > /opt/answers/catalog.txt"],
 checks:[
  ['A linha do log está em /opt/answers/coredns.log','The log line is in /opt/answers/coredns.log',q=>/Unknown directive 'kubernets'/.test(q.file('/opt/answers/coredns.log'))],
  ['O Corefile é válido e responde por cluster.local','The Corefile is valid and serves cluster.local',q=>{const r=window.K8SLAB.corefile(q.get('ConfigMap','kube-system','coredns').data.Corefile);return!r.error&&r.zones.includes('cluster.local')},3],
  ['As 2 réplicas do coredns estão prontas','Both coredns replicas are ready',q=>q.rolled('kube-system','coredns',2),3],
  ['O endereço do Service está em /opt/answers/catalog.txt','The address of the Service is in /opt/answers/catalog.txt',q=>q.file('/opt/answers/catalog.txt').trim()===q.get('Service','atlas','catalog').spec.clusterIP],
  ['A imagem do CoreDNS não mudou','The CoreDNS image did not change',q=>/\/coredns:v1\.14\.6$/.test(first(q.get('Deployment','kube-system','coredns')).image),1],
 ]}),
/* ---------- desenho e entrega de aplicações ---------- */
T('sidecar',{ckad:'design-multi'},9,'logs','pods',{
 title:['Sidecar que lê os logs','A sidecar that reads the logs'],
 en:`In namespace \`logs\`, create a Pod named \`web-logs\`:

- container \`web\`, image \`nginx:1.27\`
- a native sidecar named \`tailer\`, image \`busybox:1.37\`, that starts before \`web\` and keeps running. Its command is \`tail -F /var/log/nginx/access.log\`
- both containers share the directory \`/var/log/nginx\` through an \`emptyDir\` volume named \`logs\``,
 pt:`No namespace \`logs\`, crie um Pod chamado \`web-logs\`:

- container \`web\`, imagem \`nginx:1.27\`
- um sidecar nativo chamado \`tailer\`, imagem \`busybox:1.37\`, que sobe antes do \`web\` e continua rodando. O comando é \`tail -F /var/log/nginx/access.log\`
- os dois containers dividem o diretório \`/var/log/nginx\` por um volume \`emptyDir\` chamado \`logs\``,
 hint:['Sidecar nativo é um item de initContainers com restartPolicy: Always.','A native sidecar is an item in initContainers with restartPolicy: Always.'],
 docs:D+'concepts/workloads/pods/sidecar-containers/',
 setup:['kubectl create namespace logs'],
 solve:[yaml(`apiVersion: v1
kind: Pod
metadata:
  name: web-logs
  namespace: logs
spec:
  initContainers:
  - name: tailer
    image: busybox:1.37
    restartPolicy: Always
    command: ["tail", "-F", "/var/log/nginx/access.log"]
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx
  containers:
  - name: web
    image: nginx:1.27
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx
  volumes:
  - name: logs
    emptyDir: {}`)],
 checks:[
  ['O tailer é um sidecar nativo com a imagem e o comando pedidos','tailer is a native sidecar with the requested image and command',q=>{const c=q.get('Pod','logs','web-logs').spec.initContainers.find(x=>x.name==='tailer');return c.restartPolicy==='Always'&&c.image==='busybox:1.37'&&/tail\s+-F\s+\/var\/log\/nginx\/access\.log/.test([...(c.command||[]),...(c.args||[])].join(' '))}],
  ['Os dois montam o emptyDir logs em /var/log/nginx','Both mount the emptyDir logs at /var/log/nginx',q=>{const s=q.get('Pod','logs','web-logs').spec;return!!s.volumes.find(v=>v.name==='logs').emptyDir&&[s.containers.find(c=>c.name==='web'),s.initContainers.find(c=>c.name==='tailer')].every(c=>c.volumeMounts.some(m=>m.name==='logs'&&m.mountPath.replace(/\/$/,'')==='/var/log/nginx'))}],
  ['O Pod está pronto','The Pod is ready',q=>q.ready(q.get('Pod','logs','web-logs'))],
 ]}),
T('cronjob',{ckad:'design-wl'},8,'ops','workloads',{
 title:['Limpeza agendada','Scheduled cleanup'],
 en:`In namespace \`ops\`, create a CronJob named \`cleanup\` with image \`busybox:1.37\` that runs the command \`date\`:

- it runs every \`15\` minutes
- two Jobs must never run at the same time: skip the new one
- keep the last \`2\` successful Jobs and the last failed one
- a Job that takes more than \`30\` seconds is stopped

Then start one run now: create a Job named \`cleanup-now\` from the CronJob.`,
 pt:`No namespace \`ops\`, crie um CronJob chamado \`cleanup\` com a imagem \`busybox:1.37\` que roda o comando \`date\`:

- ele roda a cada \`15\` minutos
- dois Jobs nunca podem rodar ao mesmo tempo: pule o novo
- guarde os \`2\` últimos Jobs com sucesso e o último com falha
- um Job que passa de \`30\` segundos é interrompido

Depois, rode uma vez agora: crie um Job chamado \`cleanup-now\` a partir do CronJob.`,
 hint:['concurrencyPolicy e os limites de histórico ficam no spec do CronJob; activeDeadlineSeconds, no spec do Job. kubectl create job --from=cronjob/….','concurrencyPolicy and the history limits go in the CronJob spec; activeDeadlineSeconds goes in the Job spec. kubectl create job --from=cronjob/….'],
 docs:D+'concepts/workloads/controllers/cron-jobs/',
 setup:['kubectl create namespace ops'],
 solve:[yaml(`apiVersion: batch/v1
kind: CronJob
metadata:
  name: cleanup
  namespace: ops
spec:
  schedule: "*/15 * * * *"
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 2
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      activeDeadlineSeconds: 30
      template:
        spec:
          restartPolicy: OnFailure
          containers:
          - name: cleanup
            image: busybox:1.37
            command: ["date"]`),'kubectl create job cleanup-now --from=cronjob/cleanup -n ops'],
 checks:[
  ['O CronJob roda date a cada 15 minutos','The CronJob runs date every 15 minutes',q=>{const s=q.get('CronJob','ops','cleanup').spec,c=s.jobTemplate.spec.template.spec.containers[0];return['*/15 * * * *','0,15,30,45 * * * *','0/15 * * * *'].includes(s.schedule)&&c.image==='busybox:1.37'&&/date/.test([...(c.command||[]),...(c.args||[])].join(' '))}],
  ['Execuções simultâneas são puladas','Concurrent runs are skipped',q=>q.get('CronJob','ops','cleanup').spec.concurrencyPolicy==='Forbid'],
  ['O histórico e o tempo limite estão certos','The history limits and the deadline are right',q=>{const s=q.get('CronJob','ops','cleanup').spec;return s.successfulJobsHistoryLimit===2&&s.failedJobsHistoryLimit===1&&s.jobTemplate.spec.activeDeadlineSeconds===30}],
  ['O Job cleanup-now foi criado a partir do CronJob','Job cleanup-now was created from the CronJob',q=>q.get('Job','ops','cleanup-now').metadata.ownerReferences?.some(o=>o.kind==='CronJob'&&o.name==='cleanup')],
 ]}),
T('job-parallel',{ckad:'design-wl'},6,'etl','workloads',{
 title:['Importação em paralelo','Import in parallel'],
 en:`In namespace \`etl\`, create a Job named \`import\` with image \`busybox:1.37\` that runs \`echo done\`.

It must finish \`6\` successful Pods, run at most \`3\` at the same time, and give up after \`2\` retries.`,
 pt:`No namespace \`etl\`, crie um Job chamado \`import\` com a imagem \`busybox:1.37\` que roda \`echo done\`.

Ele deve terminar \`6\` Pods com sucesso, rodar no máximo \`3\` ao mesmo tempo e desistir depois de \`2\` novas tentativas.`,
 hint:['Gere com kubectl create job --dry-run=client -o yaml e acrescente completions, parallelism e backoffLimit antes de criar: completions não muda depois.','Generate it with kubectl create job --dry-run=client -o yaml and add completions, parallelism and backoffLimit before you create it: completions can’t change later.'],
 docs:D+'concepts/workloads/controllers/job/#parallel-jobs',
 setup:['kubectl create namespace etl'],
 solve:[yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: import
  namespace: etl
spec:
  completions: 6
  parallelism: 3
  backoffLimit: 2
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: import
        image: busybox:1.37
        command: ["echo", "done"]`)],
 checks:[
  ['completions 6, parallelism 3 e backoffLimit 2','completions 6, parallelism 3 and backoffLimit 2',q=>{const s=q.get('Job','etl','import').spec;return s.completions===6&&s.parallelism===3&&s.backoffLimit===2}],
  ['Imagem e comando certos','Right image and command',q=>{const c=q.get('Job','etl','import').spec.template.spec.containers[0];return c.image==='busybox:1.37'&&/echo done/.test([...(c.command||[]),...(c.args||[])].join(' '))}],
  ['O Job terminou com 6 sucessos','The Job finished with 6 successes',q=>q.local||q.get('Job','etl','import').status.succeeded===6],
 ]}),
T('canary',{ckad:'deploy-strat'},9,'canary','workloads',{
 title:['Versão canário','Canary release'],
 en:`Service \`web\` in namespace \`canary\` sends traffic to the \`5\` Pods of Deployment \`web-v1\` (image \`nginx:1.27\`).

Release version 2 to about 20% of the requests:
1. Create a Deployment named \`web-v2\` with image \`nginx:1.28\` and the Pod labels \`app=web\` and \`version=v2\`.
2. Service \`web\` must send traffic to both versions.
3. The Service must still have exactly \`5\` Pods: \`4\` of version 1 and \`1\` of version 2.`,
 pt:`O Service \`web\`, no namespace \`canary\`, manda tráfego para os \`5\` Pods do Deployment \`web-v1\` (imagem \`nginx:1.27\`).

Libere a versão 2 para cerca de 20% das requisições:
1. Crie um Deployment chamado \`web-v2\` com a imagem \`nginx:1.28\` e os rótulos de Pod \`app=web\` e \`version=v2\`.
2. O Service \`web\` deve mandar tráfego para as duas versões.
3. O Service deve continuar com exatamente \`5\` Pods: \`4\` da versão 1 e \`1\` da versão 2.`,
 hint:['O selector do Service ainda prende o tráfego em version=v1. Deixe só o rótulo que as duas versões têm.','The Service selector still pins traffic to version=v1. Keep only the label that both versions share.'],
 docs:D+'concepts/workloads/management/#canary-deployments',
 setup:['kubectl create namespace canary',deploy('canary','web-v1','nginx:1.27',{replicas:5,labels:{app:'web',version:'v1'}}),yaml(`apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: canary
spec:
  selector:
    app: web
    version: v1
  ports:
  - port: 80`)],
 solve:[deploy('canary','web-v2','nginx:1.28',{replicas:1,labels:{app:'web',version:'v2'}}),`kubectl patch service web -n canary -p '{"spec":{"selector":{"version":null}}}'`,'kubectl scale deployment web-v1 -n canary --replicas=4'],
 checks:[
  ['web-v2 roda nginx:1.28 com os rótulos pedidos','web-v2 runs nginx:1.28 with the requested labels',q=>{const d=q.get('Deployment','canary','web-v2'),l=d.spec.template.metadata.labels;return first(d).image==='nginx:1.28'&&l.app==='web'&&l.version==='v2'&&q.rolled('canary','web-v2',1)}],
  ['O Service alcança as duas versões','The Service reaches both versions',q=>new Set(q.endpoints('canary','web').map(e=>e.pod.metadata.labels.version)).size===2],
  ['São 4 Pods da versão 1 e 1 da versão 2','There are 4 Pods of version 1 and 1 of version 2',q=>q.endpoints('canary','web').map(e=>e.pod.metadata.labels.version).sort().join()==='v1,v1,v1,v1,v2'],
 ]}),
T('probes',{ckad:'obs-probes',cka:'work-heal'},7,'health','probes',{
 title:['Saúde do container','Container health'],
 en:`Add health checks to container \`site\` of Deployment \`site\` in namespace \`health\`:

- readiness: HTTP GET on path \`/\`, port \`80\`, every \`5\` seconds
- liveness: TCP connection to port \`80\`, starting \`10\` seconds after the container starts. Restart the container after \`3\` failures in a row`,
 pt:`Acrescente verificações de saúde ao container \`site\` do Deployment \`site\`, no namespace \`health\`:

- readiness: HTTP GET no caminho \`/\`, porta \`80\`, a cada \`5\` segundos
- liveness: conexão TCP na porta \`80\`, começando \`10\` segundos depois que o container sobe. Reinicie o container depois de \`3\` falhas seguidas`,
 hint:['Os campos são periodSeconds, initialDelaySeconds e failureThreshold. kubectl edit deployment resolve direto.','The fields are periodSeconds, initialDelaySeconds and failureThreshold. kubectl edit deployment is enough.'],
 docs:D+'tasks/configure-pod-container/configure-liveness-readiness-startup-probes/',
 setup:['kubectl create namespace health',deploy('health','site','nginx:1.27',{replicas:2})],
 solve:[`kubectl patch deployment site -n health -p '{"spec":{"template":{"spec":{"containers":[{"name":"site","readinessProbe":{"httpGet":{"path":"/","port":80},"periodSeconds":5},"livenessProbe":{"tcpSocket":{"port":80},"initialDelaySeconds":10,"failureThreshold":3}}]}}}}'`],
 checks:[
  ['Readiness: GET / na 80 a cada 5 s','Readiness: GET / on 80 every 5 s',q=>{const p=first(q.get('Deployment','health','site')).readinessProbe;return p.httpGet.path==='/'&&String(p.httpGet.port)==='80'&&p.periodSeconds===5}],
  ['Liveness: TCP na 80, 10 s de espera, 3 falhas','Liveness: TCP on 80, 10 s delay, 3 failures',q=>{const p=first(q.get('Deployment','health','site')).livenessProbe;return String(p.tcpSocket.port)==='80'&&p.initialDelaySeconds===10&&p.failureThreshold===3}],
  ['As 2 réplicas estão prontas','Both replicas are ready',q=>q.rolled('health','site',2)&&!!first(q.get('Deployment','health','site')).readinessProbe],
 ]}),
T('old-api',{ckad:'obs-depr'},7,'legacy','observ',{
 title:['Manifesto de uma API removida','A manifest from a removed API'],
 en:`The file \`/opt/legacy/ingress.yaml\` was written for an old cluster. Its API version no longer exists.

Fix the file for this cluster and create the Ingress in namespace \`legacy\`. Requests to \`/\` on any host must still go to port \`80\` of Service \`blog\`.`,
 pt:`O arquivo \`/opt/legacy/ingress.yaml\` foi escrito para um cluster antigo. A versão de API dele não existe mais.

Corrija o arquivo para este cluster e crie o Ingress no namespace \`legacy\`. As requisições para \`/\` em qualquer host devem continuar indo para a porta \`80\` do Service \`blog\`.`,
 hint:['Em networking.k8s.io/v1, o backend mudou de formato e pathType é obrigatório. kubectl explain ingress.spec.rules.http.paths mostra os campos.','In networking.k8s.io/v1 the backend has another shape and pathType is required. kubectl explain ingress.spec.rules.http.paths shows the fields.'],
 docs:D+'reference/using-api/deprecation-guide/#ingress-v122',
 setup:['kubectl create namespace legacy',deploy('legacy','blog','nginx:1.27'),'kubectl expose deployment blog -n legacy --port=80','mkdir -p /opt/legacy',`cat <<'EOF' > /opt/legacy/ingress.yaml
apiVersion: networking.k8s.io/v1beta1
kind: Ingress
metadata:
  name: blog
  namespace: legacy
spec:
  rules:
  - http:
      paths:
      - path: /
        backend:
          serviceName: blog
          servicePort: 80
EOF`],
 solve:[`cat <<'EOF' > /opt/legacy/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: blog
  namespace: legacy
spec:
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: blog
            port:
              number: 80
EOF`,'kubectl apply -f /opt/legacy/ingress.yaml'],
 checks:[
  ['O arquivo usa networking.k8s.io/v1','The file uses networking.k8s.io/v1',q=>/apiVersion:\s*networking\.k8s\.io\/v1\s*(\n|$)/.test(q.file('/opt/legacy/ingress.yaml'))],
  ['O Ingress blog manda / para blog:80','Ingress blog sends / to blog:80',q=>q.routes('legacy','blog').some(r=>r.path==='/'&&r.type==='Prefix'&&r.service==='blog'&&r.port===80)],
 ]}),
T('quota',{ckad:'env-quota'},6,'team-a','sched',{
 title:['Bloqueado pela cota','Blocked by the quota'],
 en:`Deployment \`worker\` in namespace \`team-a\` asks for \`3\` replicas, but no Pod is created.

Find the reason in the events. Then fix the Deployment: each container needs \`200m\` of CPU and \`128Mi\` of memory. Don't change or delete the ResourceQuota.`,
 pt:`O Deployment \`worker\`, no namespace \`team-a\`, pede \`3\` réplicas, mas nenhum Pod é criado.

Descubra o motivo nos eventos. Depois corrija o Deployment: cada container precisa de \`200m\` de CPU e \`128Mi\` de memória. Não mude nem apague a ResourceQuota.`,
 hint:['Quem cria os Pods é o ReplicaSet, então o erro está nele: kubectl describe rs. A cota exige requests.','The ReplicaSet creates the Pods, so it has the error: kubectl describe rs. The quota requires requests.'],
 docs:D+'concepts/policy/resource-quotas/',
 setup:['kubectl create namespace team-a','kubectl create quota team -n team-a --hard=requests.cpu=1,requests.memory=1Gi,pods=5',deploy('team-a','worker','nginx:1.27',{replicas:3})],
 solve:['kubectl set resources deployment worker -n team-a --requests=cpu=200m,memory=128Mi'],
 checks:[
  ['O container pede 200m e 128Mi','The container requests 200m and 128Mi',q=>{const r=first(q.get('Deployment','team-a','worker')).resources.requests;return r.cpu==='200m'&&r.memory==='128Mi'}],
  ['As 3 réplicas estão prontas','All 3 replicas are ready',q=>q.rolled('team-a','worker',3)],
  ['A cota não mudou','The quota didn’t change',q=>{const h=q.get('ResourceQuota','team-a','team').spec.hard;return h['requests.cpu']==='1'&&h['requests.memory']==='1Gi'&&h.pods==='5'},1],
 ]}),
T('security-context',{ckad:'env-secctx'},6,'identity','config',{
 title:['Identidade do processo','The identity of the process'],
 en:`Change Deployment \`token\` in namespace \`identity\`:

- its processes run as user \`1000\` and group \`3000\`
- the container can't gain more privileges than its parent process
- the container drops \`ALL\` capabilities`,
 pt:`Altere o Deployment \`token\`, no namespace \`identity\`:

- os processos rodam como usuário \`1000\` e grupo \`3000\`
- o container não pode ganhar mais privilégios que o processo pai
- o container abre mão de \`ALL\` as capabilities`,
 hint:['runAsUser e runAsGroup valem no Pod ou no container; allowPrivilegeEscalation e capabilities só no container.','runAsUser and runAsGroup work in the Pod or in the container; allowPrivilegeEscalation and capabilities only in the container.'],
 docs:D+'tasks/configure-pod-container/security-context/',
 setup:['kubectl create namespace identity',deploy('identity','token','busybox:1.37',{extra:SLEEP})],
 solve:[`kubectl patch deployment token -n identity -p '{"spec":{"template":{"spec":{"securityContext":{"runAsUser":1000,"runAsGroup":3000},"containers":[{"name":"token","securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}}}'`],
 checks:[
  ['Usuário 1000 e grupo 3000','User 1000 and group 3000',q=>{const s=q.get('Deployment','identity','token').spec.template.spec,x={...s.securityContext,...s.containers[0].securityContext};return x.runAsUser===1000&&x.runAsGroup===3000}],
  ['Sem escalada de privilégio','No privilege escalation',q=>first(q.get('Deployment','identity','token')).securityContext.allowPrivilegeEscalation===false],
  ['Todas as capabilities foram retiradas','All capabilities are dropped',q=>first(q.get('Deployment','identity','token')).securityContext.capabilities.drop.includes('ALL')],
  ['O Pod novo está pronto','The new Pod is ready',q=>q.rolled('identity','token',1)&&!!first(q.get('Deployment','identity','token')).securityContext,1],
 ]}),
T('secret-read',{ckad:'env-secret',cks:'micro-secrets'},4,'archive','config',{
 title:['Ler e trocar um Secret','Read and replace a Secret'],
 en:`In namespace \`archive\`:

1. Write the decoded value of the key \`password\` of Secret \`old-db\` to \`/opt/answers/password.txt\`.
2. Create a Secret named \`new-db\` with the key \`username\` set to \`app\` and the key \`password\` set to \`n3w-Pa55\`.
3. Delete the Secret \`old-db\`.`,
 pt:`No namespace \`archive\`:

1. Grave em \`/opt/answers/password.txt\` o valor decodificado da chave \`password\` do Secret \`old-db\`.
2. Crie um Secret chamado \`new-db\` com a chave \`username\` igual a \`app\` e a chave \`password\` igual a \`n3w-Pa55\`.
3. Apague o Secret \`old-db\`.`,
 hint:['kubectl get secret … -o jsonpath entrega o valor em base64: passe por base64 -d.','kubectl get secret … -o jsonpath gives the value in base64: pipe it to base64 -d.'],
 docs:D+'tasks/configmap-secret/managing-secret-using-kubectl/',
 setup:['kubectl create namespace archive','kubectl create secret generic old-db -n archive --from-literal=username=root --from-literal=password=0ld-Pa55'],
 solve:[`kubectl get secret old-db -n archive -o jsonpath='{.data.password}' | base64 -d > /opt/answers/password.txt`,'kubectl create secret generic new-db -n archive --from-literal=username=app --from-literal=password=n3w-Pa55','kubectl delete secret old-db -n archive'],
 checks:[
  ['O arquivo tem a senha decodificada','The file has the decoded password',q=>q.file('/opt/answers/password.txt').trim()==='0ld-Pa55'],
  ['O Secret new-db tem as duas chaves','Secret new-db has both keys',q=>{const s=q.secret('archive','new-db');return s.username==='app'&&s.password==='n3w-Pa55'}],
  ['O Secret old-db foi apagado','Secret old-db is gone',q=>!!q.get('Secret','archive','new-db')&&!q.get('Secret','archive','old-db')],
 ]}),

/* ---------- segurança ---------- */
T('secret-mount',{cks:'micro-secrets'},9,'vault','config',{
 title:['Tirar a senha do manifesto','Take the password out of the manifest'],
 en:`Deployment \`reader\` in namespace \`vault\` has a database password in clear text, in the environment variable \`DB_PASS\`.

1. Create a Secret named \`db-pass\` with that value in the key \`password\`.
2. Remove the variable \`DB_PASS\` from the Deployment.
3. Mount the Secret read-only at \`/etc/db\`. Its files must have the mode \`0400\`.`,
 pt:`O Deployment \`reader\`, no namespace \`vault\`, tem a senha do banco em texto claro, na variável de ambiente \`DB_PASS\`.

1. Crie um Secret chamado \`db-pass\` com esse valor na chave \`password\`.
2. Remova a variável \`DB_PASS\` do Deployment.
3. Monte o Secret somente para leitura em \`/etc/db\`. Os arquivos devem ter o modo \`0400\`.`,
 hint:['defaultMode fica no volume do Secret; readOnly, no volumeMounts. kubectl set env … DB_PASS- remove a variável.','defaultMode goes in the Secret volume; readOnly goes in volumeMounts. kubectl set env … DB_PASS- removes the variable.'],
 docs:D+'concepts/configuration/secret/#using-secrets-as-files-from-a-pod',
 setup:['kubectl create namespace vault',deploy('vault','reader','busybox:1.37',{extra:SLEEP+`
        env:
        - name: DB_PASS
          value: tr0ub4dor`})],
 solve:['kubectl create secret generic db-pass -n vault --from-literal=password=tr0ub4dor','kubectl set env deployment/reader -n vault DB_PASS-',`kubectl patch deployment reader -n vault -p '{"spec":{"template":{"spec":{"containers":[{"name":"reader","volumeMounts":[{"name":"db","mountPath":"/etc/db","readOnly":true}]}],"volumes":[{"name":"db","secret":{"secretName":"db-pass","defaultMode":256}}]}}}}'`],
 checks:[
  ['O Secret db-pass tem a senha','Secret db-pass has the password',q=>q.secret('vault','db-pass').password==='tr0ub4dor'],
  ['A senha saiu das variáveis','The password is gone from the variables',q=>!(first(q.get('Deployment','vault','reader')).env||[]).some(e=>e.name==='DB_PASS'||e.value==='tr0ub4dor')&&!!q.get('Secret','vault','db-pass')],
  ['O Secret está montado em /etc/db, só leitura, modo 0400','The Secret is mounted at /etc/db, read-only, mode 0400',q=>{const s=q.get('Deployment','vault','reader').spec.template.spec,v=s.volumes.find(x=>x.secret?.secretName==='db-pass'),m=s.containers[0].volumeMounts.find(x=>x.name===v.name);return v.secret.defaultMode===256&&m.mountPath.replace(/\/$/,'')==='/etc/db'&&m.readOnly===true}],
  ['O Pod novo está pronto','The new Pod is ready',q=>q.rolled('vault','reader',1)&&!!q.get('Secret','vault','db-pass'),1],
 ]}),
T('default-deny',{cks:'setup-netsec'},8,'fin','netpol',{
 title:['Fechar o namespace','Close the namespace'],
 en:`In namespace \`fin\`:

1. Create a NetworkPolicy named \`deny-all\` that blocks all incoming and all outgoing traffic of every Pod.
2. Create a second NetworkPolicy named \`allow-dns\` that lets every Pod send DNS queries to namespace \`kube-system\`, on port \`53\` UDP and TCP.`,
 pt:`No namespace \`fin\`:

1. Crie uma NetworkPolicy chamada \`deny-all\` que bloqueia todo o tráfego de entrada e de saída de todos os Pods.
2. Crie uma segunda NetworkPolicy chamada \`allow-dns\` que deixa todos os Pods enviarem consultas DNS ao namespace \`kube-system\`, na porta \`53\` UDP e TCP.`,
 hint:['podSelector vazio pega todos os Pods. Para bloquear, declare a direção em policyTypes e não escreva regra.','An empty podSelector matches every Pod. To block, list the direction in policyTypes and write no rule.'],
 docs:D+'concepts/services-networking/network-policies/#default-deny-all-ingress-and-all-egress-traffic',
 setup:['kubectl create namespace fin',pod('fin','ledger','nginx:1.27'),pod('fin','audit','nginx:1.27')],
 solve:[yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all
  namespace: fin
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: fin
spec:
  podSelector: {}
  policyTypes:
  - Egress
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
    ports:
    - protocol: UDP
      port: 53
    - protocol: TCP
      port: 53`)],
 checks:[
  ['Nenhum Pod recebe tráfego','No Pod receives traffic',q=>!!q.get('NetworkPolicy','fin','deny-all')&&!q.reach('fin/audit','fin/ledger',80)&&!q.reach('default/other','fin/ledger',80)],
  ['Nenhum Pod envia tráfego comum','No Pod sends ordinary traffic',q=>!!q.get('NetworkPolicy','fin','deny-all')&&!q.reach('fin/audit','default/other',80)&&!q.reach('fin/audit','kube-system/dns',80)&&!q.reach('fin/audit',null,443)],
  ['Consultas DNS ao kube-system passam em UDP e TCP','DNS queries to kube-system pass over UDP and TCP',q=>q.reach('fin/audit','kube-system/dns',53,'UDP')&&q.reach('fin/ledger','kube-system/dns',53,'TCP')&&!!q.get('NetworkPolicy','fin','allow-dns')],
  ['DNS para outros lugares continua bloqueado','DNS to other places is still blocked',q=>!!q.get('NetworkPolicy','fin','allow-dns')&&!q.reach('fin/audit','default/other',53,'UDP'),1],
 ]}),
T('ingress-tls',{cks:'setup-ingtls'},5,'portal','service',{
 title:['HTTPS na entrada','HTTPS at the entrance'],
 en:`Ingress \`portal\` in namespace \`portal\` serves \`portal.example.com\` only over HTTP. The certificate is already in the Secret \`portal-tls\`.

Change the Ingress so that this host uses the certificate. Keep its current rule.`,
 pt:`O Ingress \`portal\`, no namespace \`portal\`, atende \`portal.example.com\` só por HTTP. O certificado já está no Secret \`portal-tls\`.

Altere o Ingress para esse host usar o certificado. Mantenha a regra atual.`,
 hint:['spec.tls é uma lista com hosts e secretName.','spec.tls is a list with hosts and secretName.'],
 docs:D+'concepts/services-networking/ingress/#tls',
 setup:['kubectl create namespace portal',deploy('portal','portal','nginx:1.27'),'kubectl expose deployment portal -n portal --port=80','kubectl create secret generic portal-tls -n portal --type=kubernetes.io/tls --from-literal=tls.crt=example --from-literal=tls.key=example',`kubectl create ingress portal -n portal --class=nginx --rule='portal.example.com/*=portal:80'`],
 solve:[`kubectl patch ingress portal -n portal -p '{"spec":{"tls":[{"hosts":["portal.example.com"],"secretName":"portal-tls"}]}}'`],
 checks:[
  ['O host usa o certificado do Secret portal-tls','The host uses the certificate in Secret portal-tls',q=>q.get('Ingress','portal','portal').spec.tls.some(t=>t.secretName==='portal-tls'&&Array.isArray(t.hosts)&&t.hosts.some(host=>host==='portal.example.com'))],
  ['A rota para portal:80 continua','The route to portal:80 is still there',q=>!!q.get('Ingress','portal','portal').spec.tls&&q.routes('portal','portal').some(r=>r.path==='/'&&r.service==='portal'&&r.port===80&&r.host==='portal.example.com')],
 ]}),
T('least-privilege',{cks:'harden-rbac'},8,'dash','rbac',{
 title:['Poder demais','Too much power'],
 en:`The ServiceAccount \`dashboard\` in namespace \`dash\` can do anything in the cluster.

1. Find the binding that gives it this power and delete it.
2. Give the account only \`get\`, \`list\` and \`watch\` on Pods and Services, only in namespace \`dash\`. Use a Role and a RoleBinding, both named \`dashboard-view\`.

Don't delete the ServiceAccount or any ClusterRole.`,
 pt:`A ServiceAccount \`dashboard\`, no namespace \`dash\`, pode fazer qualquer coisa no cluster.

1. Encontre o vínculo que dá esse poder e apague-o.
2. Dê à conta só \`get\`, \`list\` e \`watch\` em Pods e Services, só no namespace \`dash\`. Use um Role e um RoleBinding, ambos chamados \`dashboard-view\`.

Não apague a ServiceAccount nem nenhum ClusterRole.`,
 hint:['kubectl get clusterrolebindings -o wide mostra as contas de cada vínculo.','kubectl get clusterrolebindings -o wide shows the accounts in each binding.'],
 docs:D+'concepts/security/rbac-good-practices/',
 setup:['kubectl create namespace dash','kubectl create serviceaccount dashboard -n dash','kubectl create clusterrolebinding tools-legacy --clusterrole=cluster-admin --serviceaccount=dash:dashboard','kubectl create clusterrolebinding auditors --clusterrole=view --group=auditors'],
 solve:['kubectl delete clusterrolebinding tools-legacy','kubectl create role dashboard-view -n dash --verb=get,list,watch --resource=pods,services','kubectl create rolebinding dashboard-view -n dash --role=dashboard-view --serviceaccount=dash:dashboard'],
 checks:[
  ['A conta não é mais administradora do cluster','The account is no longer a cluster admin',q=>!!q.get('ServiceAccount','dash','dashboard')&&!q.can('system:serviceaccount:dash:dashboard','delete','Node')&&!q.can('system:serviceaccount:dash:dashboard','get','Secret','kube-system')],
  ['Ela lê Pods e Services no dash','It can read Pods and Services in dash',q=>['get','list','watch'].every(v=>['Pod','Service'].every(k=>q.can('system:serviceaccount:dash:dashboard',v,k,'dash')))&&q.get('RoleBinding','dash','dashboard-view').roleRef.kind==='Role'],
  ['E mais nada','And nothing else',q=>!!q.get('RoleBinding','dash','dashboard-view')&&![['get','Secret','dash'],['delete','Pod','dash'],['get','Pod','default'],['create','Service','dash']].some(([v,k,n])=>q.can('system:serviceaccount:dash:dashboard',v,k,n))],
  ['O ClusterRole cluster-admin e o vínculo auditors continuam','ClusterRole cluster-admin and binding auditors are still there',q=>!!q.get('ClusterRole','','cluster-admin')&&!!q.get('ClusterRoleBinding','','auditors'),1],
 ]}),
T('no-token',{cks:'harden-sa'},6,'static','rbac',{
 title:['Pod sem token da API','A Pod with no API token'],
 en:`Deployment \`site\` in namespace \`static\` serves files and never calls the Kubernetes API, but its Pods receive an API token.

1. Create a ServiceAccount named \`static-site\` that doesn't mount its token automatically.
2. Make the Deployment use this account. The new Pods must not have the token.`,
 pt:`O Deployment \`site\`, no namespace \`static\`, serve arquivos e nunca chama a API do Kubernetes, mas os Pods recebem um token da API.

1. Crie uma ServiceAccount chamada \`static-site\` que não monta o token automaticamente.
2. Faça o Deployment usar essa conta. Os Pods novos não podem ter o token.`,
 hint:['automountServiceAccountToken: false fica na raiz da ServiceAccount, fora do metadata.','automountServiceAccountToken: false goes at the root of the ServiceAccount, outside metadata.'],
 docs:D+'tasks/configure-pod-container/configure-service-account/#opt-out-of-api-credential-automounting',
 setup:['kubectl create namespace static',deploy('static','site','nginx:1.27',{replicas:2})],
 solve:[yaml(`apiVersion: v1
kind: ServiceAccount
metadata:
  name: static-site
  namespace: static
automountServiceAccountToken: false`),'kubectl set serviceaccount deployment site static-site -n static'],
 checks:[
  ['A ServiceAccount não monta o token','The ServiceAccount doesn’t mount the token',q=>q.get('ServiceAccount','static','static-site').automountServiceAccountToken===false],
  ['O Deployment usa a static-site','The Deployment uses static-site',q=>q.get('Deployment','static','site').spec.template.spec.serviceAccountName==='static-site'&&q.rolled('static','site',2)],
  ['Os Pods não têm o token','The Pods have no token',q=>{const l=q.pods('static',{app:'site'});return l.length===2&&l.every(p=>p.spec.serviceAccountName==='static-site'&&!(p.spec.volumes||[]).some(v=>v.projected))}],
 ]}),
T('seccomp',{cks:'system-kernel'},6,'kernel','config',{
 title:['Menos acesso ao kernel','Less access to the kernel'],
 en:`Deployment \`parser\` in namespace \`kernel\` handles files from the internet. Reduce what it can ask of the kernel:

- use the runtime's default seccomp profile for the whole Pod
- drop \`ALL\` capabilities and add back only \`NET_BIND_SERVICE\``,
 pt:`O Deployment \`parser\`, no namespace \`kernel\`, trata arquivos vindos da internet. Reduza o que ele pode pedir ao kernel:

- use o perfil seccomp padrão do runtime para o Pod inteiro
- retire \`ALL\` as capabilities e devolva só \`NET_BIND_SERVICE\``,
 hint:['O tipo é RuntimeDefault, em securityContext.seccompProfile do Pod. Capabilities ficam no container.','The type is RuntimeDefault, in the Pod’s securityContext.seccompProfile. Capabilities go in the container.'],
 docs:D+'tutorials/security/seccomp/',
 setup:['kubectl create namespace kernel',deploy('kernel','parser','busybox:1.37',{extra:SLEEP})],
 solve:[`kubectl patch deployment parser -n kernel -p '{"spec":{"template":{"spec":{"securityContext":{"seccompProfile":{"type":"RuntimeDefault"}},"containers":[{"name":"parser","securityContext":{"capabilities":{"drop":["ALL"],"add":["NET_BIND_SERVICE"]}}}]}}}}'`],
 checks:[
  ['O Pod usa seccomp RuntimeDefault','The Pod uses seccomp RuntimeDefault',q=>q.get('Deployment','kernel','parser').spec.template.spec.securityContext.seccompProfile.type==='RuntimeDefault'],
  ['Só NET_BIND_SERVICE sobrou','Only NET_BIND_SERVICE is left',q=>{const c=first(q.get('Deployment','kernel','parser')).securityContext.capabilities;return c.drop.join()==='ALL'&&c.add.join()==='NET_BIND_SERVICE'}],
  ['O Pod novo está pronto','The new Pod is ready',q=>q.rolled('kernel','parser',1)&&!!first(q.get('Deployment','kernel','parser')).securityContext,1],
 ]}),
T('host-access',{cks:'system-host'},6,'platform','sistema',{
 title:['Quem enxerga o host','Who can see the host'],
 en:`Some Pods in namespace \`platform\` can reach the node they run on.

Find every Pod that is privileged or mounts a \`hostPath\` volume. Write their names to \`/opt/answers/host-pods.txt\`, one per line, then delete them. Don't touch the other Pods.`,
 pt:`Alguns Pods do namespace \`platform\` conseguem alcançar o node em que rodam.

Encontre todos os Pods que são privilegiados ou montam um volume \`hostPath\`. Grave os nomes em \`/opt/answers/host-pods.txt\`, um por linha, e depois apague esses Pods. Não mexa nos outros.`,
 hint:['kubectl get pods -o yaml | grep -E "^    name:|privileged|hostPath" dá um mapa rápido. Confira cada um.','kubectl get pods -o yaml | grep -E "^    name:|privileged|hostPath" gives a quick map. Check each one.'],
 docs:D+'concepts/security/pod-security-standards/',
 setup:['kubectl create namespace platform',pod('platform','web','nginx:1.27'),pod('platform','collector','busybox:1.37',{extra:`
    command: ["sleep", "infinity"]
    volumeMounts:
    - name: host
      mountPath: /host`,spec:`
  volumes:
  - name: host
    hostPath:
      path: /`}),pod('platform','cache','redis:7',{extra:`
    securityContext:
      privileged: false`}),pod('platform','tuner','busybox:1.37',{extra:`
    command: ["sleep", "infinity"]
    securityContext:
      privileged: true`}),pod('platform','queue','nginx:1.27',{extra:`
    volumeMounts:
    - name: data
      mountPath: /data`,spec:`
  volumes:
  - name: data
    emptyDir: {}`})],
 solve:[`printf 'collector\\ntuner\\n' > /opt/answers/host-pods.txt`,'kubectl delete pod collector tuner -n platform'],
 checks:[
  ['O arquivo lista collector e tuner','The file lists collector and tuner',q=>q.file('/opt/answers/host-pods.txt').trim().split(/\s+/).map(x=>x.replace(/^pods?\//,'')).sort().join()==='collector,tuner'],
  ['Os dois Pods foram apagados','Both Pods are gone',q=>!q.get('Pod','platform','collector')&&!q.get('Pod','platform','tuner')],
  ['web, cache e queue continuam','web, cache and queue are still there',q=>['web','cache','queue'].every(n=>q.get('Pod','platform',n))&&!q.get('Pod','platform','tuner'),1],
 ]}),
T('pod-security',{cks:'micro-pss'},10,'tenant','config',{
 title:['Padrão restricted','The restricted standard'],
 en:`Namespace \`tenant\` must enforce the \`restricted\` Pod Security Standard.

1. Set the namespace label that enforces it.
2. Change Deployment \`app\` so that it meets the standard. It must run as user \`1000\` and finish with \`2\` new Pods ready.`,
 pt:`O namespace \`tenant\` deve exigir o Pod Security Standard \`restricted\`.

1. Coloque no namespace o rótulo que faz essa exigência.
2. Altere o Deployment \`app\` para atender ao padrão. Ele deve rodar como o usuário \`1000\` e terminar com \`2\` Pods novos prontos.`,
 hint:['Ao mudar o Deployment, o aviso lista tudo o que falta: runAsNonRoot, allowPrivilegeEscalation, capabilities e seccompProfile.','When you change the Deployment, the warning lists everything that is missing: runAsNonRoot, allowPrivilegeEscalation, capabilities and seccompProfile.'],
 docs:D+'tasks/configure-pod-container/enforce-standards-namespace-labels/',
 setup:['kubectl create namespace tenant',deploy('tenant','app','busybox:1.37',{replicas:2,extra:SLEEP})],
 solve:['kubectl label namespace tenant pod-security.kubernetes.io/enforce=restricted',`kubectl patch deployment app -n tenant -p '{"spec":{"template":{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":1000,"seccompProfile":{"type":"RuntimeDefault"}},"containers":[{"name":"app","securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}}}'`],
 checks:[
  ['O namespace exige restricted','The namespace enforces restricted',q=>q.get('Namespace','','tenant').metadata.labels['pod-security.kubernetes.io/enforce']==='restricted'],
  ['O Deployment atende ao padrão e usa o usuário 1000','The Deployment meets the standard and uses user 1000',q=>{const s=q.get('Deployment','tenant','app').spec.template.spec;return!q.violations('restricted',s).length&&{...s.securityContext,...s.containers[0].securityContext}.runAsUser===1000}],
  ['Os 2 Pods novos estão prontos','Both new Pods are ready',q=>q.rolled('tenant','app',2)&&q.pods('tenant',{app:'app'}).every(p=>!q.violations('restricted',p.spec).length)],
 ]}),
T('image-registry',{cks:'supply-sign'},6,'trade','supply',{
 title:['Só o registry permitido','Only the allowed registry'],
 en:`In namespace \`trade\`, images may come only from \`registry.example.com\`.

1. Write the names of the Deployments that break this rule to \`/opt/answers/images.txt\`, one per line, in alphabetical order.
2. Scale those Deployments to \`0\` replicas. Don't change the others.`,
 pt:`No namespace \`trade\`, as imagens só podem vir de \`registry.example.com\`.

1. Grave em \`/opt/answers/images.txt\` os nomes dos Deployments que quebram essa regra, um por linha, em ordem alfabética.
2. Escale esses Deployments para \`0\` réplicas. Não mude os outros.`,
 hint:['kubectl get deployments -o wide mostra as imagens. Uma imagem sem registry vem do Docker Hub.','kubectl get deployments -o wide shows the images. An image with no registry comes from Docker Hub.'],
 docs:D+'concepts/containers/images/#image-names',
 setup:['kubectl create namespace trade',...[['quotes','registry.example.com/quotes:1.4'],['orders','nginx:1.27'],['ledger','registry.example.com/ledger:2.0'],['risk','quay.io/risk/engine:0.9'],['feed','registry.example.com.mirror.test/feed:1.0']].map(([n,i])=>deploy('trade',n,i))],
 world:C=>{for(const r of ['registry.example.com/quotes','registry.example.com/ledger','quay.io/risk/engine','registry.example.com.mirror.test/feed'])C.images[r]={port:8080,lines:['ready']}},
 solve:[`printf 'feed\\norders\\nrisk\\n' > /opt/answers/images.txt`,'kubectl scale deployment feed orders risk -n trade --replicas=0'],
 checks:[
  ['O arquivo lista os três Deployments em ordem','The file lists the three Deployments in order',q=>q.file('/opt/answers/images.txt').trim().split(/\s*\n\s*/).join()==='feed,orders,risk'],
  ['Os três têm 0 réplicas','All three have 0 replicas',q=>['feed','orders','risk'].every(n=>q.get('Deployment','trade',n).spec.replicas===0)],
  ['quotes e ledger continuam com 1','quotes and ledger still have 1',q=>['quotes','ledger'].every(n=>q.get('Deployment','trade',n).spec.replicas===1)&&q.get('Deployment','trade','risk').spec.replicas===0,1],
 ]}),
T('manifest-review',{cks:'supply-static'},8,'review','supply',{
 title:['Revisar antes de criar','Review before you create'],
 en:`The file \`/opt/review/agent.yaml\` was rejected by the security team. Fix it, then create the Pod in namespace \`review\`:

- use the image tag \`1.37\` instead of \`latest\`
- the container must not be privileged and must not share the host's process namespace
- the container must run as user \`1000\`
- the root file system must be read-only`,
 pt:`O arquivo \`/opt/review/agent.yaml\` foi rejeitado pelo time de segurança. Corrija e depois crie o Pod no namespace \`review\`:

- use a tag \`1.37\` da imagem em vez de \`latest\`
- o container não pode ser privilegiado nem dividir o namespace de processos do host
- o container deve rodar como o usuário \`1000\`
- o sistema de arquivos raiz deve ser somente leitura`,
 hint:['Edite com vim /opt/review/agent.yaml. O campo do host é hostPID; o do disco, readOnlyRootFilesystem.','Edit it with vim /opt/review/agent.yaml. The host field is hostPID; the disk field is readOnlyRootFilesystem.'],
 docs:D+'tasks/configure-pod-container/security-context/',
 setup:['kubectl create namespace review','mkdir -p /opt/review',`cat <<'EOF' > /opt/review/agent.yaml
apiVersion: v1
kind: Pod
metadata:
  name: agent
  namespace: review
spec:
  hostPID: true
  containers:
  - name: agent
    image: busybox:latest
    command: ["sleep", "infinity"]
    securityContext:
      privileged: true
      runAsUser: 0
EOF`],
 solve:[`cat <<'EOF' > /opt/review/agent.yaml
apiVersion: v1
kind: Pod
metadata:
  name: agent
  namespace: review
spec:
  containers:
  - name: agent
    image: busybox:1.37
    command: ["sleep", "infinity"]
    securityContext:
      runAsUser: 1000
      readOnlyRootFilesystem: true
EOF`,'kubectl apply -f /opt/review/agent.yaml'],
 checks:[
  ['A imagem é busybox:1.37 e o Pod está pronto','The image is busybox:1.37 and the Pod is ready',q=>{const p=q.get('Pod','review','agent');return p.spec.containers[0].image==='busybox:1.37'&&q.ready(p)}],
  ['Sem modo privilegiado e sem hostPID','Not privileged and no hostPID',q=>{const s=q.get('Pod','review','agent').spec;return!s.hostPID&&!s.containers[0].securityContext?.privileged}],
  ['Usuário 1000 e disco somente leitura','User 1000 and read-only disk',q=>{const s=q.get('Pod','review','agent').spec,x={...s.securityContext,...s.containers[0].securityContext};return x.runAsUser===1000&&x.readOnlyRootFilesystem===true}],
 ]}),
T('read-only-root',{cks:'runtime-immut'},9,'immutable','runtime',{
 title:['Container imutável','An immutable container'],
 en:`Make the containers of Deployment \`web\` in namespace \`immutable\` immutable:

1. Set the root file system to read-only.
2. nginx still needs to write to \`/var/cache/nginx\` and \`/var/run\`. Mount an \`emptyDir\` volume at each path.
3. The Deployment must finish with its \`2\` replicas ready.`,
 pt:`Torne imutáveis os containers do Deployment \`web\`, no namespace \`immutable\`:

1. Deixe o sistema de arquivos raiz somente leitura.
2. O nginx ainda precisa escrever em \`/var/cache/nginx\` e \`/var/run\`. Monte um volume \`emptyDir\` em cada caminho.
3. O Deployment deve terminar com as \`2\` réplicas prontas.`,
 hint:['Só com readOnlyRootFilesystem o nginx cai: veja o log. São dois volumes e dois volumeMounts.','With readOnlyRootFilesystem alone, nginx crashes: read its log. You need two volumes and two volumeMounts.'],
 docs:D+'concepts/storage/volumes/#emptydir',
 setup:['kubectl create namespace immutable',deploy('immutable','web','nginx:1.27',{replicas:2})],
 solve:[`kubectl patch deployment web -n immutable -p '{"spec":{"template":{"spec":{"containers":[{"name":"web","securityContext":{"readOnlyRootFilesystem":true},"volumeMounts":[{"name":"cache","mountPath":"/var/cache/nginx"},{"name":"run","mountPath":"/var/run"}]}],"volumes":[{"name":"cache","emptyDir":{}},{"name":"run","emptyDir":{}}]}}}}'`],
 checks:[
  ['O disco raiz é somente leitura','The root file system is read-only',q=>first(q.get('Deployment','immutable','web')).securityContext.readOnlyRootFilesystem===true],
  ['Os dois caminhos usam emptyDir','Both paths use emptyDir',q=>{const s=q.get('Deployment','immutable','web').spec.template.spec;return[/^\/var\/cache\/nginx\/?$/,/^(\/var)?\/run\/?$/].every(r=>{const m=s.containers[0].volumeMounts.find(x=>r.test(x.mountPath));return!!s.volumes.find(v=>v.name===m.name).emptyDir})}],
  ['As 2 réplicas estão prontas','Both replicas are ready',q=>q.rolled('immutable','web',2)&&first(q.get('Deployment','immutable','web')).securityContext.readOnlyRootFilesystem===true],
 ]}),
T('suspicious',{cks:'runtime-threat'},7,'payments','runtime',{
 title:['Tráfego suspeito','Suspicious traffic'],
 en:`The network team saw connections from namespace \`payments\` to a mining pool, on port \`3333\`.

1. Use the logs to find which Deployment does it. Write its name to \`/opt/answers/suspect.txt\`.
2. Stop it: scale this Deployment to \`0\` replicas. Don't delete it, because the team will investigate it.`,
 pt:`O time de redes viu conexões do namespace \`payments\` para um pool de mineração, na porta \`3333\`.

1. Use os logs para descobrir qual Deployment faz isso. Grave o nome em \`/opt/answers/suspect.txt\`.
2. Pare-o: escale esse Deployment para \`0\` réplicas. Não apague, porque o time vai investigar.`,
 hint:['kubectl logs deployment/NOME -n payments | grep 3333, um por um.','kubectl logs deployment/NAME -n payments | grep 3333, one at a time.'],
 docs:D+'concepts/cluster-administration/logging/',
 setup:['kubectl create namespace payments',...['api','invoices','mailer','receipts'].map(n=>deploy('payments',n,`registry.example.com/${n}:1.0`))],
 world:C=>{for(const [n,l] of [['api',['listening on :8080','POST /charge 201','GET /healthz 200']],['invoices',['listening on :8080','invoice 8841 created','invoice 8842 created']],['mailer',['listening on :8080','connected to smtp.example.com:587','receipt 8841 sent']],['receipts',['listening on :8080','worker started','connecting to stratum+tcp://pool.example.net:3333','receipt 8842 stored']]])C.images['registry.example.com/'+n]={port:8080,lines:l}},
 solve:[`echo receipts > /opt/answers/suspect.txt`,'kubectl scale deployment receipts -n payments --replicas=0'],
 checks:[
  ['O arquivo tem o Deployment certo','The file has the right Deployment',q=>q.file('/opt/answers/suspect.txt').trim().replace(/^deploy\w*(\.apps)?\//,'')==='receipts'],
  ['O receipts tem 0 réplicas e ainda existe','receipts has 0 replicas and still exists',q=>q.get('Deployment','payments','receipts').spec.replicas===0],
  ['Os outros continuam rodando','The others are still running',q=>['api','invoices','mailer'].every(n=>q.rolled('payments',n,1))&&q.get('Deployment','payments','receipts').spec.replicas===0,1],
 ]}),

/* ---------- o node do control plane: etcd, kubeadm, manifestos ---------- */
T('etcd-backup',{cka:'arch-life'},7,'bank','kubeadm',{local:true,
 title:['Backup do etcd','etcd backup'],
 en:`etcd runs as a static Pod on node \`controlplane\`. Connect to it with \`ssh controlplane\`.

1. Save a snapshot of etcd to \`/opt/backup/etcd.db\`. The certificates are in \`/etc/kubernetes/pki/etcd\`.
2. Write the status of the snapshot, as a table, to \`/opt/backup/status.txt\`.`,
 pt:`O etcd roda como Pod estático no node \`controlplane\`. Entre nele com \`ssh controlplane\`.

1. Salve um snapshot do etcd em \`/opt/backup/etcd.db\`. Os certificados estão em \`/etc/kubernetes/pki/etcd\`.
2. Grave o status do snapshot, em tabela, em \`/opt/backup/status.txt\`.`,
 hint:['O manifesto /etc/kubernetes/manifests/etcd.yaml mostra o endereço e os certificados. etcdctl salva; etcdutl lê o arquivo.','The manifest /etc/kubernetes/manifests/etcd.yaml shows the address and the certificates. etcdctl saves; etcdutl reads the file.'],
 docs:D+'tasks/administer-cluster/configure-upgrade-etcd/#backing-up-an-etcd-cluster',
 setup:['mkdir -p /opt/backup','kubectl create namespace bank','kubectl create configmap ledger -n bank --from-literal=owner=finance'],
 solve:['ssh controlplane',ETCD('snapshot save /opt/backup/etcd.db'),'etcdutl snapshot status /opt/backup/etcd.db --write-out=table > /opt/backup/status.txt','exit'],
 checks:[
  ['O arquivo é um snapshot deste cluster','The file is a snapshot of this cluster',q=>q.saved('/opt/backup/etcd.db').list.some(o=>o.kind==='ConfigMap'&&o.metadata.namespace==='bank'&&o.metadata.name==='ledger'),3],
  ['O status está em tabela no arquivo certo','The status is a table in the right file',q=>{const t=q.file('/opt/backup/status.txt');return/HASH.*REVISION/.test(t)&&t.includes(q.saved('/opt/backup/etcd.db').hash.toString(16))}],
 ]}),
T('etcd-restore',{cka:'arch-life'},12,'bank','kubeadm',{local:true,
 title:['Restaurar o etcd','Restore etcd'],
 en:`Someone deleted namespace \`bank\`. A snapshot taken before that is on node \`controlplane\`, at \`/opt/backup/etcd.db\`.

1. Restore the snapshot into a new data directory, \`/var/lib/etcd-restored\`. Keep \`/var/lib/etcd\` as it is.
2. Make etcd use the restored directory.

Namespace \`bank\` and its Deployment \`ledger\` must be back.`,
 pt:`Alguém apagou o namespace \`bank\`. Um snapshot tirado antes disso está no node \`controlplane\`, em \`/opt/backup/etcd.db\`.

1. Restaure o snapshot num diretório de dados novo, \`/var/lib/etcd-restored\`. Deixe \`/var/lib/etcd\` como está.
2. Faça o etcd usar o diretório restaurado.

O namespace \`bank\` e o Deployment \`ledger\` precisam voltar.`,
 hint:['Pare o control plane tirando os manifestos da pasta. etcdutl snapshot restore cria o diretório, e o hostPath do volume etcd-data, no manifesto do etcd, aponta para ele. Depois, devolva os manifestos.','Stop the control plane by moving the manifests out of the directory. etcdutl snapshot restore creates the new directory, and the hostPath of the etcd-data volume, in the etcd manifest, points to it. Then move the manifests back.'],
 docs:D+'tasks/administer-cluster/configure-upgrade-etcd/#restoring-an-etcd-cluster',
 setup:['mkdir -p /opt/backup','kubectl create namespace bank',deploy('bank','ledger','nginx:1.27',{replicas:2}),'ssh controlplane',ETCD('snapshot save /opt/backup/etcd.db'),'exit','kubectl delete namespace bank'],
 // A documentação manda parar o API server antes: com ele no ar, os componentes ainda agem com o estado antigo em memória.
 solve:['ssh controlplane','mkdir -p /root/manifests','mv /etc/kubernetes/manifests/*.yaml /root/manifests/','etcdutl snapshot restore /opt/backup/etcd.db --data-dir=/var/lib/etcd-restored',"sed -i 's#path: /var/lib/etcd$#path: /var/lib/etcd-restored#' /root/manifests/etcd.yaml",'mv /root/manifests/*.yaml /etc/kubernetes/manifests/','exit'],
 checks:[
  ['O namespace bank e o Deployment ledger voltaram','Namespace bank and Deployment ledger are back',q=>q.up()&&q.rolled('bank','ledger',2),3],
  ['O etcd usa /var/lib/etcd-restored','etcd uses /var/lib/etcd-restored',q=>q.up()&&q.get('Pod','kube-system','etcd-controlplane').spec.volumes.some(v=>/^\/var\/lib\/etcd-restored\/?$/.test(v.hostPath?.path))],
  ['Os dados antigos continuam em /var/lib/etcd','The old data is still in /var/lib/etcd',q=>!!q.get('Deployment','bank','ledger')&&/^etcd live/.test(q.disk('controlplane','/var/lib/etcd/member/snap/db')),1],
 ]}),
T('kubeadm-upgrade',{cka:'arch-life',cks:'harden-upgrade'},14,'','kubeadm',{local:true,
 title:['Atualizar o control plane','Upgrade the control plane'],
 en:`The cluster runs Kubernetes \`v1.36.0\`. Upgrade node \`controlplane\`, and only this node, to \`v1.37.4\`:

- the control plane components, with \`kubeadm\`
- \`kubelet\` and \`kubectl\`

Drain the node before you upgrade the kubelet and make it schedulable again at the end. The package repository for v1.37 is already configured, and the packages are on hold.`,
 pt:`O cluster roda Kubernetes \`v1.36.0\`. Atualize o node \`controlplane\`, e só ele, para \`v1.37.4\`:

- os componentes do control plane, com o \`kubeadm\`
- o \`kubelet\` e o \`kubectl\`

Esvazie o node antes de atualizar o kubelet e, no fim, libere-o para receber Pods. O repositório de pacotes da v1.37 já está configurado, e os pacotes estão travados (hold).`,
 hint:['A ordem é: pacote kubeadm, kubeadm upgrade apply, drain, pacotes kubelet e kubectl, reiniciar o kubelet, uncordon.','The order is: kubeadm package, kubeadm upgrade apply, drain, kubelet and kubectl packages, restart the kubelet, uncordon.'],
 docs:D+'tasks/administer-cluster/kubeadm/kubeadm-upgrade/',
 setup:[],world:(C,env,H)=>H.old('v1.36.0'),
 solve:['ssh controlplane',...PKG('kubeadm'),'kubeadm upgrade plan','kubeadm upgrade apply v1.37.4 -y','kubectl drain controlplane --ignore-daemonsets',...PKG('kubelet kubectl'),'systemctl daemon-reload','systemctl restart kubelet','kubectl uncordon controlplane','exit'],
 checks:[
  ['O control plane roda v1.37.4','The control plane runs v1.37.4',q=>q.up()&&['kube-apiserver','kube-controller-manager','kube-scheduler'].every(n=>q.get('Pod','kube-system',n+'-controlplane').spec.containers[0].image.endsWith(':v1.37.4')),3],
  ['O kubelet e o kubectl do node estão em v1.37.4','The node’s kubelet and kubectl are at v1.37.4',q=>q.get('Node','','controlplane').status.nodeInfo.kubeletVersion==='v1.37.4'&&q.host('controlplane').pkg.kubectl.startsWith('1.37.4')],
  ['O node está Ready e recebe Pods','The node is Ready and schedulable',q=>{const n=q.get('Node','','controlplane');return n.status.nodeInfo.kubeletVersion==='v1.37.4'&&!n.spec.unschedulable&&q.ready(n)}],
  ['Os outros nodes não mudaram','The other nodes didn’t change',q=>q.get('Node','','controlplane').status.nodeInfo.kubeletVersion==='v1.37.4'&&['node-1','node-2'].every(n=>q.get('Node','',n).status.nodeInfo.kubeletVersion==='v1.36.0'),1],
 ]}),
T('worker-upgrade',{cka:'arch-kubeadm',cks:'harden-upgrade'},10,'prod','kubeadm',{local:true,
 title:['Atualizar um worker','Upgrade a worker node'],
 en:`The control plane already runs \`v1.37.4\`, but node \`node-1\` is still at \`v1.36.0\`.

Upgrade \`kubeadm\`, the node configuration and \`kubelet\` on \`node-1\` to \`v1.37.4\`. Move the workloads away first, and make the node schedulable again at the end. Deployment \`orders\` in namespace \`prod\` must keep its \`4\` replicas.`,
 pt:`O control plane já roda \`v1.37.4\`, mas o node \`node-1\` ainda está em \`v1.36.0\`.

Atualize o \`kubeadm\`, a configuração do node e o \`kubelet\` do \`node-1\` para \`v1.37.4\`. Antes, tire as cargas dele e, no fim, libere-o para receber Pods. O Deployment \`orders\`, no namespace \`prod\`, deve manter as \`4\` réplicas.`,
 hint:['No worker o comando é kubeadm upgrade node. O drain e o uncordon rodam fora do node.','On a worker, the command is kubeadm upgrade node. Run drain and uncordon from outside the node.'],
 docs:D+'tasks/administer-cluster/kubeadm/upgrading-linux-nodes/',
 world:(C,env,H)=>H.old('v1.36.0'),
 setup:['ssh controlplane',...PKG('kubeadm'),'kubeadm upgrade apply v1.37.4 -y',...PKG('kubelet kubectl'),'systemctl restart kubelet','exit','kubectl create namespace prod',deploy('prod','orders','nginx:1.27',{replicas:4})],
 solve:['kubectl drain node-1 --ignore-daemonsets','ssh node-1',...PKG('kubeadm'),'kubeadm upgrade node',...PKG('kubelet kubectl'),'systemctl daemon-reload','systemctl restart kubelet','exit','kubectl uncordon node-1'],
 checks:[
  ['O kubelet do node-1 roda v1.37.4','The kubelet on node-1 runs v1.37.4',q=>q.get('Node','','node-1').status.nodeInfo.kubeletVersion==='v1.37.4',3],
  ['O kubeadm upgrade node rodou com a versão nova','kubeadm upgrade node ran with the new version',q=>q.host('node-1').config==='v1.37.4'],
  ['O node-1 está Ready e recebe Pods','node-1 is Ready and schedulable',q=>{const n=q.get('Node','','node-1');return n.status.nodeInfo.kubeletVersion==='v1.37.4'&&!n.spec.unschedulable&&q.ready(n)}],
  ['O orders tem 4 réplicas prontas','orders has 4 ready replicas',q=>q.get('Node','','node-1').status.nodeInfo.kubeletVersion==='v1.37.4'&&q.rolled('prod','orders',4),1],
 ]}),
T('scheduler-down',{cka:'trouble-tcomp'},7,'queue','trouble',{local:true,
 title:['Pods que ninguém agenda','Pods nobody schedules'],
 en:`The Pods of Deployment \`jobs\` in namespace \`queue\` stay \`Pending\`, and \`kubectl describe\` shows no events.

A control plane component is failing on node \`controlplane\`. Find it, fix its manifest and get the \`2\` replicas running. Don't assign the Pods to a node by hand.`,
 pt:`Os Pods do Deployment \`jobs\`, no namespace \`queue\`, ficam em \`Pending\`, e o \`kubectl describe\` não mostra eventos.

Um componente do control plane está falhando no node \`controlplane\`. Descubra qual é, corrija o manifesto dele e deixe as \`2\` réplicas rodando. Não escolha o node dos Pods na mão.`,
 hint:['Sem evento de agendamento, quem está fora é o scheduler. Veja kubectl get pods -n kube-system e o log dele.','With no scheduling event, the scheduler is the one that’s down. Look at kubectl get pods -n kube-system and at its log.'],
 docs:D+'tasks/debug/debug-cluster/',
 setup:['ssh controlplane','cp /etc/kubernetes/manifests/kube-scheduler.yaml /tmp/s.yaml',"sed 's#--kubeconfig=/etc/kubernetes/scheduler.conf#--kubeconfig=/etc/kubernetes/schedule.conf#' /tmp/s.yaml > /etc/kubernetes/manifests/kube-scheduler.yaml",'rm /tmp/s.yaml','exit','kubectl create namespace queue',deploy('queue','jobs','nginx:1.27',{replicas:2})],
 solve:['ssh controlplane','cp /etc/kubernetes/manifests/kube-scheduler.yaml /root/s.yaml',"sed 's#/etc/kubernetes/schedule.conf#/etc/kubernetes/scheduler.conf#' /root/s.yaml > /etc/kubernetes/manifests/kube-scheduler.yaml",'exit'],
 checks:[
  ['O kube-scheduler está rodando','kube-scheduler is running',q=>q.ready(q.get('Pod','kube-system','kube-scheduler-controlplane'))],
  ['As 2 réplicas estão prontas','Both replicas are ready',q=>q.rolled('queue','jobs',2)&&!q.get('Deployment','queue','jobs').spec.template.spec.nodeName],
 ]}),
T('apiserver-down',{cka:'trouble-tcomp'},9,'','trouble',{local:true,
 title:['O kubectl parou de responder','kubectl stopped answering'],
 en:`After a change on node \`controlplane\`, every \`kubectl\` command fails with \`connection refused\`.

Find out why the API server doesn't start and fix it. Don't remove any of its other options.`,
 pt:`Depois de uma mudança no node \`controlplane\`, todo comando \`kubectl\` falha com \`connection refused\`.

Descubra por que o API server não sobe e corrija. Não retire nenhuma outra opção dele.`,
 hint:['Sem API, o kubectl não ajuda. No node: crictl ps -a mostra o container que caiu, e crictl logs ID mostra o motivo.','With no API, kubectl can’t help. On the node: crictl ps -a shows the container that exited, and crictl logs ID shows why.'],
 docs:D+'tasks/debug/debug-cluster/crictl/',
 setup:['ssh controlplane','cp /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/a.yaml',"sed 's#--etcd-cafile=/etc/kubernetes/pki/etcd/ca.crt#--etcd-cafile=/etc/kubernetes/pki/etcd/etcd-ca.crt#' /tmp/a.yaml > /etc/kubernetes/manifests/kube-apiserver.yaml",'rm /tmp/a.yaml','exit'],
 solve:['ssh controlplane','cp /etc/kubernetes/manifests/kube-apiserver.yaml /root/a.yaml',"sed 's#etcd/etcd-ca.crt#etcd/ca.crt#' /root/a.yaml > /etc/kubernetes/manifests/kube-apiserver.yaml",'exit'],
 checks:[
  ['O API server responde','The API server answers',q=>q.up(),3],
  ['Ele usa a CA do etcd','It uses the etcd CA',q=>q.up()&&FLAGS(q)['etcd-cafile']==='/etc/kubernetes/pki/etcd/ca.crt'],
  ['As outras opções continuam lá','The other options are still there',q=>q.up()&&Object.keys(FLAGS(q)).length>=27&&FLAGS(q)['authorization-mode']==='Node,RBAC',1],
 ]}),

/* ---------- Helm e Kustomize ---------- */
T('helm-install',{cka:'arch-helm',ckad:'deploy-helm'},7,'platform','helm',{local:true,
 title:['Instalar um chart','Install a chart'],
 en:`Use Helm to install a cache:

1. Add the repository \`https://charts.lab.example\` with the name \`lab\`.
2. Install version \`2.0.0\` of chart \`lab/cache\` as release \`session\` in namespace \`platform\`. The namespace doesn't exist yet. The release must run \`2\` replicas: set the chart value \`replicaCount\`.
3. Write the manifests of the release to \`/opt/answers/session.yaml\`.`,
 pt:`Use o Helm para instalar um cache:

1. Adicione o repositório \`https://charts.lab.example\` com o nome \`lab\`.
2. Instale a versão \`2.0.0\` do chart \`lab/cache\` como release \`session\`, no namespace \`platform\`. O namespace ainda não existe. A release deve rodar \`2\` réplicas: use o valor \`replicaCount\` do chart.
3. Grave os manifestos da release em \`/opt/answers/session.yaml\`.`,
 hint:['helm show values mostra o que o chart aceita. --version, --set e --create-namespace resolvem o passo 2; helm get manifest, o 3.','helm show values shows what the chart accepts. --version, --set and --create-namespace solve step 2; helm get manifest, step 3.'],
 docs:'https://helm.sh/docs/intro/using_helm/',
 setup:[],
 solve:['helm repo add lab https://charts.lab.example','helm install session lab/cache --version 2.0.0 --set replicaCount=2 -n platform --create-namespace','helm get manifest session -n platform > /opt/answers/session.yaml'],
 checks:[
  ['A release session usa o chart cache 2.0.0','Release session uses chart cache 2.0.0',q=>{const r=RELEASE(q,'platform','session');return r.status==='deployed'&&r.chart.name==='cache'&&r.chart.version==='2.0.0'},3],
  ['O Deployment tem 2 réplicas prontas','The Deployment has 2 ready replicas',q=>q.rolled('platform','session-cache',2)&&RELEASE(q,'platform','session').values.replicaCount===2],
  ['O arquivo tem os manifestos','The file has the manifests',q=>{const t=q.file('/opt/answers/session.yaml');return/kind: Deployment/.test(t)&&/kind: Service/.test(t)&&/name: session-cache/.test(t)&&/redis:7\.4/.test(t)}],
 ]}),
T('helm-rollback',{cka:'arch-helm',ckad:'deploy-helm'},8,'retail','helm',{local:true,
 title:['Voltar e atualizar uma release','Roll back and upgrade a release'],
 en:`Release \`shop\` in namespace \`retail\` was upgraded, and the new Pods don't start.

1. Roll the release back to its last working revision.
2. Then upgrade it to version \`1.1.0\` of chart \`lab/web\`. Keep the custom values of the release: it must still run \`3\` replicas.`,
 pt:`A release \`shop\`, no namespace \`retail\`, foi atualizada, e os Pods novos não sobem.

1. Volte a release para a última revisão que funcionava.
2. Depois, atualize para a versão \`1.1.0\` do chart \`lab/web\`. Mantenha os valores próprios da release: ela deve continuar com \`3\` réplicas.`,
 hint:['helm history mostra as revisões, e helm get values --revision N, o que mudou. O upgrade sem --set nem -f reaproveita os valores.','helm history shows the revisions, and helm get values --revision N shows what changed. An upgrade with no --set or -f reuses the values.'],
 docs:'https://helm.sh/docs/helm/helm_rollback/',
 setup:['helm repo add lab https://charts.lab.example','helm install shop lab/web --version 1.0.0 --set replicaCount=3 -n retail --create-namespace','helm upgrade shop lab/web --version 1.0.0 --set replicaCount=3,image.tag=stable-broken-1 -n retail'],
 solve:['helm rollback shop 1 -n retail','helm upgrade shop lab/web --version 1.1.0 -n retail'],
 checks:[
  ['O histórico tem a volta para a revisão 1','The history has the rollback to revision 1',q=>RELEASES(q,'retail','shop').some(r=>r.about==='Rollback to 1')],
  ['A release usa o chart web 1.1.0','The release uses chart web 1.1.0',q=>{const r=RELEASE(q,'retail','shop');return r.status==='deployed'&&r.chart.version==='1.1.0'}],
  ['As 3 réplicas estão prontas com a imagem do chart','The 3 replicas are ready with the chart’s image',q=>q.rolled('retail','shop-web',3)&&first(q.get('Deployment','retail','shop-web')).image==='nginx:1.28'],
 ]}),
T('kustomize-overlay',{cka:'arch-helm',ckad:'deploy-kust'},9,'prod-web','helm',{
 title:['Um overlay de produção','A production overlay'],
 en:`The directory \`/opt/kustomize/base\` has a Kustomize base for a web server. Create an overlay in \`/opt/kustomize/prod\` that uses the base and:

- puts everything in namespace \`prod-web\`, which already exists
- adds the prefix \`prod-\` to the names
- runs \`3\` replicas with image \`nginx:1.28\`
- changes the key \`MODE\` of ConfigMap \`site-config\` to \`production\`, and keeps the other keys

Apply the overlay. Don't change the base.`,
 pt:`A pasta \`/opt/kustomize/base\` tem uma base do Kustomize para um servidor web. Crie um overlay em \`/opt/kustomize/prod\` que use a base e:

- ponha tudo no namespace \`prod-web\`, que já existe
- acrescente o prefixo \`prod-\` aos nomes
- rode \`3\` réplicas com a imagem \`nginx:1.28\`
- mude a chave \`MODE\` do ConfigMap \`site-config\` para \`production\`, mantendo as outras chaves

Aplique o overlay. Não mude a base.`,
 hint:['Campos: namespace, namePrefix, replicas, images e configMapGenerator com behavior: merge. kubectl kustomize mostra o resultado antes de aplicar.','Fields: namespace, namePrefix, replicas, images and configMapGenerator with behavior: merge. kubectl kustomize shows the result before you apply it.'],
 docs:D+'tasks/manage-kubernetes-objects/kustomization/',
 setup:['kubectl create namespace prod-web','mkdir -p /opt/kustomize/base',`cat <<'EOF' > /opt/kustomize/base/web.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: site
spec:
  replicas: 1
  selector:
    matchLabels:
      app: site
  template:
    metadata:
      labels:
        app: site
    spec:
      containers:
      - name: nginx
        image: nginx:1.27
        envFrom:
        - configMapRef:
            name: site-config
---
apiVersion: v1
kind: Service
metadata:
  name: site
spec:
  selector:
    app: site
  ports:
  - port: 80
EOF`,`cat <<'EOF' > /opt/kustomize/base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- web.yaml
configMapGenerator:
- name: site-config
  literals:
  - MODE=development
  - LOG_LEVEL=info
EOF`],
 solve:['mkdir -p /opt/kustomize/prod',`cat <<'EOF' > /opt/kustomize/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: prod-web
namePrefix: prod-
resources:
- ../base
replicas:
- name: site
  count: 3
images:
- name: nginx
  newTag: "1.28"
configMapGenerator:
- name: site-config
  behavior: merge
  literals:
  - MODE=production
EOF`,'kubectl apply -k /opt/kustomize/prod'],
 checks:[
  ['O Deployment prod-site tem 3 réplicas prontas com nginx:1.28','Deployment prod-site has 3 ready replicas with nginx:1.28',q=>q.rolled('prod-web','prod-site',3)&&first(q.get('Deployment','prod-web','prod-site')).image==='nginx:1.28'],
  ['O Pod recebe MODE=production e LOG_LEVEL=info','The Pod gets MODE=production and LOG_LEVEL=info',q=>{const e=q.env('prod-web',first(q.get('Deployment','prod-web','prod-site')));return e.MODE==='production'&&e.LOG_LEVEL==='info'}],
  ['O Service prod-site encontra os Pods','Service prod-site finds the Pods',q=>q.local?!!q.get('Service','prod-web','prod-site'):q.endpoints('prod-web','prod-site').length===3],
  ['O overlay existe e a base não mudou','The overlay exists and the base didn’t change',q=>/base/.test(q.file('/opt/kustomize/prod/kustomization.yaml'))&&/MODE=development/.test(q.file('/opt/kustomize/base/kustomization.yaml'))&&/nginx:1\.27/.test(q.file('/opt/kustomize/base/web.yaml')),1],
 ]}),

/* ---------- segurança do cluster e do sistema ---------- */
T('audit-log',{cks:'runtime-audit'},12,'billing','runtime',{local:true,
 title:['Registrar quem mexeu em quê','Record who touched what'],
 en:`Turn on audit logging in the API server on node \`controlplane\`. Write the policy to \`/etc/kubernetes/audit/policy.yaml\`. It must log:

1. Pods in namespace \`billing\`: the request and the response
2. Secrets and ConfigMaps in every namespace: only the metadata
3. nothing else

Send the log to \`/var/log/kubernetes/audit/audit.log\` on the node. Keep files for \`7\` days and at most \`3\` old files.`,
 pt:`Ligue os logs de auditoria do API server, no node \`controlplane\`. Grave a política em \`/etc/kubernetes/audit/policy.yaml\`. Ela deve registrar:

1. Pods do namespace \`billing\`: o pedido e a resposta
2. Secrets e ConfigMaps de todos os namespaces: só os metadados
3. nada mais

Mande o log para \`/var/log/kubernetes/audit/audit.log\`, no node. Guarde os arquivos por \`7\` dias e no máximo \`3\` arquivos antigos.`,
 hint:['São quatro opções --audit-… no manifesto, mais dois volumes hostPath com os seus volumeMounts: a política e a pasta do log.','You need four --audit-… options in the manifest, plus two hostPath volumes with their volumeMounts: the policy and the log directory.'],
 docs:D+'tasks/debug/debug-cluster/audit/',
 setup:['kubectl create namespace billing'],
 solve:['ssh controlplane','mkdir -p /etc/kubernetes/audit /var/log/kubernetes/audit',`cat <<'EOF' > /etc/kubernetes/audit/policy.yaml
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
- level: RequestResponse
  namespaces: ["billing"]
  resources:
  - group: ""
    resources: ["pods"]
- level: Metadata
  resources:
  - group: ""
    resources: ["secrets", "configmaps"]
- level: None
EOF`,'cp /etc/kubernetes/manifests/kube-apiserver.yaml /root/a.yaml',MANIFEST('/root/a.yaml',['--audit-policy-file=/etc/kubernetes/audit/policy.yaml','--audit-log-path=/var/log/kubernetes/audit/audit.log','--audit-log-maxage=7','--audit-log-maxbackup=3'],[['audit','/etc/kubernetes/audit'],['audit-log','/var/log/kubernetes/audit']]),'exit'],
 checks:[
  ['O API server está no ar com a auditoria ligada','The API server is up with audit logging on',q=>q.up()&&q.audit({verb:'get',resource:'secrets',ns:'default'})!==null&&FLAGS(q)['audit-policy-file']==='/etc/kubernetes/audit/policy.yaml'&&FLAGS(q)['audit-log-path']==='/var/log/kubernetes/audit/audit.log',3],
  ['Pods do billing: pedido e resposta','Pods in billing: request and response',q=>q.audit({verb:'create',resource:'pods',ns:'billing'})==='RequestResponse'],
  ['Secrets e ConfigMaps: só metadados','Secrets and ConfigMaps: metadata only',q=>['secrets','configmaps'].every(r=>['default','billing'].every(ns=>q.audit({verb:'get',resource:r,ns})==='Metadata'))],
  ['O resto não é registrado','Nothing else is logged',q=>q.audit({verb:'get',resource:'pods',ns:'default'})==='None'&&q.audit({verb:'create',group:'apps',resource:'deployments',ns:'billing'})==='None'],
  ['7 dias e 3 arquivos','7 days and 3 files',q=>FLAGS(q)['audit-log-maxage']==='7'&&FLAGS(q)['audit-log-maxbackup']==='3',1],
 ]}),
T('encrypt-secrets',{cks:'micro-secrets'},12,'vault2','isolamento',{local:true,
 title:['Secrets cifrados no etcd','Secrets encrypted in etcd'],
 en:`Secrets are stored in etcd as plain text. On node \`controlplane\`:

1. Create \`/etc/kubernetes/enc/config.yaml\`, an EncryptionConfiguration that encrypts Secrets with provider \`aescbc\`. Name the key \`key1\` and use the base64 value in \`/root/enc.key\`. Objects that aren't encrypted yet must still be readable.
2. Make the API server use this file.
3. Secret \`db\` in namespace \`vault2\` already existed. Make sure it is encrypted in etcd too.`,
 pt:`Os Secrets estão no etcd em texto puro. No node \`controlplane\`:

1. Crie \`/etc/kubernetes/enc/config.yaml\`, um EncryptionConfiguration que cifra Secrets com o provider \`aescbc\`. Chame a chave de \`key1\` e use o valor em base64 de \`/root/enc.key\`. Os objetos que ainda não estão cifrados precisam continuar legíveis.
2. Faça o API server usar esse arquivo.
3. O Secret \`db\`, no namespace \`vault2\`, já existia. Garanta que ele também fique cifrado no etcd.`,
 hint:['O provider identity, por último, mantém a leitura do que é antigo. Um Secret só é cifrado quando é gravado: kubectl get … -o json | kubectl replace -f -.','Provider identity, listed last, keeps old objects readable. A Secret is only encrypted when it’s written: kubectl get … -o json | kubectl replace -f -.'],
 docs:D+'tasks/administer-cluster/encrypt-data/',
 world:(C,env)=>env.put('/root/enc.key',KEY32()),
 setup:['kubectl create namespace vault2','kubectl create secret generic db -n vault2 --from-literal=user=app'],
 solve:['ssh controlplane','mkdir -p /etc/kubernetes/enc',`cat <<EOF > /etc/kubernetes/enc/config.yaml
apiVersion: apiserver.config.k8s.io/v1
kind: EncryptionConfiguration
resources:
- resources:
  - secrets
  providers:
  - aescbc:
      keys:
      - name: key1
        secret: $(cat /root/enc.key)
  - identity: {}
EOF`,'cp /etc/kubernetes/manifests/kube-apiserver.yaml /root/a.yaml',MANIFEST('/root/a.yaml',['--encryption-provider-config=/etc/kubernetes/enc/config.yaml'],[['enc','/etc/kubernetes/enc']]),'exit','kubectl get secret db -n vault2 -o json | kubectl replace -f -'],
 checks:[
  ['O API server está no ar e usa o arquivo','The API server is up and uses the file',q=>q.up()&&FLAGS(q)['encryption-provider-config']==='/etc/kubernetes/enc/config.yaml',3],
  ['aescbc com key1 vem primeiro, e identity por último','aescbc with key1 comes first, and identity last',q=>{const p=ENC(q).resources.find(r=>r.resources.includes('secrets')).providers;return p[0].aescbc.keys[0].name==='key1'&&p[0].aescbc.keys[0].secret===KEY32()&&'identity' in p.at(-1)}],
  ['O Secret db está cifrado no etcd','Secret db is encrypted in etcd',q=>q.sealed('vault2','db')==='aescbc:v1:key1'&&q.secret('vault2','db').user==='app'],
 ]}),
T('kubelet-auth',{cks:'setup-cis'},7,'','hardening',{local:true,
 title:['Um kubelet aberto demais','A kubelet that’s too open'],
 en:`A CIS Benchmark scan failed for the kubelet on node \`node-1\`. Fix its configuration file, \`/var/lib/kubelet/config.yaml\`:

- anonymous requests must be refused
- the authorization mode must be \`Webhook\`, not \`AlwaysAllow\`
- the read-only port must be off

The change must be in effect, and the node must be \`Ready\`.`,
 pt:`Uma varredura do CIS Benchmark reprovou o kubelet do node \`node-1\`. Corrija o arquivo de configuração dele, \`/var/lib/kubelet/config.yaml\`:

- pedidos anônimos precisam ser recusados
- o modo de autorização deve ser \`Webhook\`, e não \`AlwaysAllow\`
- a porta somente leitura deve ficar desligada

A mudança precisa estar valendo, e o node deve estar \`Ready\`.`,
 hint:['Os campos são authentication.anonymous.enabled, authorization.mode e readOnlyPort (0 desliga). O kubelet só lê o arquivo quando sobe.','The fields are authentication.anonymous.enabled, authorization.mode and readOnlyPort (0 turns it off). The kubelet only reads the file when it starts.'],
 docs:D+'reference/access-authn-authz/kubelet-authn-authz/',
 setup:['ssh node-1','cp /var/lib/kubelet/config.yaml /tmp/k.yaml',"sed 's/mode: Webhook/mode: AlwaysAllow/' /tmp/k.yaml | sed '/anonymous:/,/enabled:/s/enabled: false/enabled: true/' > /var/lib/kubelet/config.yaml",'echo "readOnlyPort: 10255" >> /var/lib/kubelet/config.yaml','rm /tmp/k.yaml','systemctl restart kubelet','exit'],
 solve:['ssh node-1','cp /var/lib/kubelet/config.yaml /root/k.yaml',"sed 's/mode: AlwaysAllow/mode: Webhook/' /root/k.yaml | sed '/anonymous:/,/enabled:/s/enabled: true/enabled: false/' | sed 's/readOnlyPort: 10255/readOnlyPort: 0/' > /var/lib/kubelet/config.yaml",'systemctl restart kubelet','exit'],
 checks:[
  ['Pedidos anônimos são recusados','Anonymous requests are refused',q=>q.host('node-1').live.authentication.anonymous.enabled===false],
  ['A autorização é Webhook','Authorization is Webhook',q=>q.host('node-1').live.authorization.mode==='Webhook'],
  ['A porta somente leitura está desligada','The read-only port is off',q=>!q.host('node-1').live.readOnlyPort],
  ['O node-1 está Ready','node-1 is Ready',q=>q.host('node-1').live.authorization.mode==='Webhook'&&q.ready(q.get('Node','','node-1')),1],
 ]}),
T('apiserver-flags',{cks:'harden-api'},9,'','hardening',{local:true,
 title:['Fechar o API server','Lock down the API server'],
 en:`A CIS Benchmark scan reported three problems in the API server. Fix them in its manifest on node \`controlplane\`:

- the authorization modes must be \`Node\` and \`RBAC\`. \`AlwaysAllow\` isn't allowed
- the \`NodeRestriction\` admission plugin must be on
- profiling must be off

The API server must be running at the end.`,
 pt:`Uma varredura do CIS Benchmark apontou três problemas no API server. Corrija no manifesto dele, no node \`controlplane\`:

- os modos de autorização devem ser \`Node\` e \`RBAC\`. \`AlwaysAllow\` não pode
- o plugin de admissão \`NodeRestriction\` deve estar ligado
- o profiling deve estar desligado

No fim, o API server precisa estar rodando.`,
 hint:['As opções são --authorization-mode, --enable-admission-plugins e --profiling. Guarde uma cópia do manifesto fora da pasta manifests antes de mexer.','The options are --authorization-mode, --enable-admission-plugins and --profiling. Keep a copy of the manifest outside the manifests directory before you change it.'],
 docs:D+'reference/command-line-tools-reference/kube-apiserver/',
 setup:['ssh controlplane','cp /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/a.yaml',"sed 's/--authorization-mode=Node,RBAC/--authorization-mode=AlwaysAllow/' /tmp/a.yaml | sed '/--enable-admission-plugins/d' > /etc/kubernetes/manifests/kube-apiserver.yaml",'rm /tmp/a.yaml','exit'],
 solve:['ssh controlplane','cp /etc/kubernetes/manifests/kube-apiserver.yaml /root/a.yaml',"sed 's/--authorization-mode=AlwaysAllow/--authorization-mode=Node,RBAC/' /root/a.yaml > /root/b.yaml",MANIFEST('/root/b.yaml',['--enable-admission-plugins=NodeRestriction','--profiling=false'],[]),'exit'],
 checks:[
  ['Os modos são Node e RBAC','The modes are Node and RBAC',q=>q.up()&&FLAGS(q)['authorization-mode'].split(',').sort().join()==='Node,RBAC'],
  ['NodeRestriction está ligado','NodeRestriction is on',q=>q.up()&&(FLAGS(q)['enable-admission-plugins']||'').split(',').includes('NodeRestriction')],
  ['O profiling está desligado','Profiling is off',q=>q.up()&&FLAGS(q).profiling==='false'],
 ]}),
T('verify-binaries',{cks:'setup-bin'},5,'','hardening',{
 title:['Binários que não conferem','Binaries that don’t match'],
 en:`The directory \`/opt/release\` has Kubernetes binaries that will be installed on a node. The file \`/opt/release/SHA256SUMS\` has the official checksums.

Check the binaries and delete the ones that don't match. Keep the others and the checksum file.`,
 pt:`A pasta \`/opt/release\` tem binários do Kubernetes que serão instalados num node. O arquivo \`/opt/release/SHA256SUMS\` tem os checksums oficiais.

Confira os binários e apague os que não batem. Mantenha os outros e o arquivo de checksums.`,
 hint:['sha256sum -c lê a lista e diz OK ou FAILED para cada arquivo. Rode de dentro da pasta.','sha256sum -c reads the list and says OK or FAILED for each file. Run it from inside the directory.'],
 docs:D+'tasks/tools/install-kubectl-linux/#install-kubectl-binary-with-curl-on-linux',
 setup:['mkdir -p /opt/release',...['kube-proxy','kubeadm','kubectl','kubelet'].map(n=>`echo "${n} v1.37.4 linux/amd64" > /opt/release/${n}`),'cd /opt/release','sha256sum kube-proxy kubeadm kubectl kubelet > SHA256SUMS','echo "kubelet v1.37.4 linux/amd64 +patch" > /opt/release/kubelet','echo "kube-proxy v1.37.4 linux/amd64 " > /opt/release/kube-proxy','cd /root'],
 solve:['cd /opt/release','sha256sum -c SHA256SUMS || echo delete the FAILED ones','rm kubelet kube-proxy','cd /root'],
 checks:[
  ['Os binários alterados foram apagados','The changed binaries are gone',q=>['kubelet','kube-proxy'].every(n=>{try{q.file('/opt/release/'+n);return false}catch{return true}})],
  ['kubeadm, kubectl e a lista continuam lá','kubeadm, kubectl and the list are still there',q=>['kubeadm','kubectl','SHA256SUMS'].every(n=>q.file('/opt/release/'+n))&&(()=>{try{q.file('/opt/release/kubelet');return false}catch{return true}})(),1],
 ]}),
T('apparmor',{cks:'system-kernel'},6,'guard','sistema',{
 title:['Perfil do AppArmor','An AppArmor profile'],
 en:`The AppArmor profile \`lab-deny-write\` is already loaded on every node.

Make the container of Deployment \`reader\` in namespace \`guard\` run with this profile. Don't use the old annotation. The Deployment must finish with its \`2\` replicas ready.`,
 pt:`O perfil do AppArmor \`lab-deny-write\` já está carregado em todos os nodes.

Faça o container do Deployment \`reader\`, no namespace \`guard\`, rodar com esse perfil. Não use a anotação antiga. O Deployment deve terminar com as \`2\` réplicas prontas.`,
 hint:['O campo é securityContext.appArmorProfile, com type Localhost e localhostProfile. kubectl explain mostra os valores.','The field is securityContext.appArmorProfile, with type Localhost and localhostProfile. kubectl explain shows the values.'],
 docs:D+'tutorials/security/apparmor/',
 setup:['kubectl create namespace guard',deploy('guard','reader','busybox:1.37',{replicas:2,extra:SLEEP})],
 solve:[`kubectl patch deployment reader -n guard -p '{"spec":{"template":{"spec":{"containers":[{"name":"reader","securityContext":{"appArmorProfile":{"type":"Localhost","localhostProfile":"lab-deny-write"}}}]}}}}'`],
 checks:[
  ['O container usa o perfil lab-deny-write','The container uses profile lab-deny-write',q=>{const s=q.get('Deployment','guard','reader').spec.template.spec,p=s.containers[0].securityContext?.appArmorProfile||s.securityContext.appArmorProfile;return p.type==='Localhost'&&p.localhostProfile==='lab-deny-write'},3],
  ['As 2 réplicas estão prontas','Both replicas are ready',q=>{const s=q.get('Deployment','guard','reader').spec.template.spec;return q.rolled('guard','reader',2)&&!!(s.containers[0].securityContext||s.securityContext).appArmorProfile}],
 ]}),
T('runtime-class',{cks:'micro-iso'},6,'tenant-x','isolamento',{
 title:['Rodar num sandbox','Run in a sandbox'],
 en:`The nodes already have gVisor, and containerd knows it as handler \`runsc\`.

1. Create a RuntimeClass named \`sandboxed\` that uses this handler.
2. Make the Pods of Deployment \`plugin\` in namespace \`tenant-x\` use it.`,
 pt:`Os nodes já têm o gVisor, e o containerd o conhece como handler \`runsc\`.

1. Crie um RuntimeClass chamado \`sandboxed\` que use esse handler.
2. Faça os Pods do Deployment \`plugin\`, no namespace \`tenant-x\`, usarem ele.`,
 hint:['handler fica na raiz do RuntimeClass, e não em spec. No Pod, o campo é runtimeClassName.','handler sits at the root of the RuntimeClass, not in spec. In the Pod, the field is runtimeClassName.'],
 docs:D+'concepts/containers/runtime-class/',
 setup:['kubectl create namespace tenant-x',deploy('tenant-x','plugin','nginx:1.27')],
 solve:[yaml(`apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: sandboxed
handler: runsc`),`kubectl patch deployment plugin -n tenant-x -p '{"spec":{"template":{"spec":{"runtimeClassName":"sandboxed"}}}}'`],
 checks:[
  ['O RuntimeClass sandboxed usa runsc','RuntimeClass sandboxed uses runsc',q=>q.get('RuntimeClass','','sandboxed').handler==='runsc'],
  ['O Deployment usa o RuntimeClass e está pronto','The Deployment uses the RuntimeClass and is ready',q=>q.get('Deployment','tenant-x','plugin').spec.template.spec.runtimeClassName==='sandboxed'&&q.rolled('tenant-x','plugin',1)],
 ]}),
T('metadata-block',{cks:'setup-meta'},7,'cloud','netpol',{
 title:['Bloquear os metadados da nuvem','Block the cloud metadata'],
 en:`Pods in namespace \`cloud\` must not reach the cloud metadata service, at \`169.254.169.254\`.

Create a NetworkPolicy named \`deny-metadata\` in this namespace. It applies to every Pod and allows egress to any address except that one. Don't restrict ingress.`,
 pt:`Os Pods do namespace \`cloud\` não podem alcançar o serviço de metadados da nuvem, em \`169.254.169.254\`.

Crie uma NetworkPolicy chamada \`deny-metadata\` nesse namespace. Ela vale para todos os Pods e libera a saída para qualquer endereço, menos esse. Não restrinja a entrada.`,
 hint:['Em egress, um ipBlock com cidr 0.0.0.0/0 e except com 169.254.169.254/32.','In egress, an ipBlock with cidr 0.0.0.0/0 and an except of 169.254.169.254/32.'],
 docs:D+'concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors',
 setup:['kubectl create namespace cloud',pod('cloud','worker','nginx:1.27')],
 solve:[yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-metadata
  namespace: cloud
spec:
  podSelector: {}
  policyTypes: ["Egress"]
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except: ["169.254.169.254/32"]`)],
 checks:[
  ['A política vale para todos os Pods e só para a saída','The policy applies to every Pod and only to egress',q=>{const s=q.get('NetworkPolicy','cloud','deny-metadata').spec;return!Object.keys(s.podSelector||{}).length&&s.policyTypes.join()==='Egress'}],
  ['O endereço dos metadados fica de fora','The metadata address is left out',q=>EGRESS(q).length>0&&EGRESS(q).every(t=>t.ipBlock&&!COVERS(t.ipBlock,'169.254.169.254')),3],
  ['Os outros endereços continuam liberados','Other addresses are still allowed',q=>['8.8.8.8','10.96.0.10','169.254.169.253'].every(ip=>EGRESS(q).some(t=>COVERS(t.ipBlock,ip)))&&q.list('NetworkPolicy','cloud').find(p=>p.metadata.name==='deny-metadata').spec.egress.some(r=>!r.ports?.length)],
 ]}),
T('custom-cache',{cka:'arch-crd',ckad:'env-crd'},6,'shop','extend',{
 title:['Criar um recurso a partir de uma CRD','Write a custom resource from a CRD'],
 en:`Read the CRD in \`/opt/cache-crd.yaml\`. Write one custom resource to \`/opt/answers/cache.yaml\` using the served version. Name it \`cart\` in namespace \`shop\`. Choose the persistent mode and three replicas. Use only the fields defined in the spec schema. Save the file without applying it.`,
 pt:`Leia a CRD em \`/opt/cache-crd.yaml\`. Grave um recurso personalizado em \`/opt/answers/cache.yaml\` usando a versão servida pela API. Use o nome \`cart\` no namespace \`shop\`. Escolha o modo persistente e três réplicas. Use apenas os campos definidos no esquema de spec. Salve o arquivo sem aplicá-lo.`,
 hint:['Junte spec.group e o nome da versão com uma barra. Use names.kind no singular e consulte enum para o modo.','Join spec.group and the version name with a slash. Use the singular names.kind and check the mode enum.'],
 docs:D+'tasks/extend-kubernetes/custom-resources/custom-resource-definitions/',
 setup:['kubectl create namespace shop',`cat <<'EOF' > /opt/cache-crd.yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: caches.store.example.com
spec:
  group: store.example.com
  scope: Namespaced
  names:
    plural: caches
    singular: cache
    kind: Cache
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        required: [spec]
        properties:
          spec:
            type: object
            required: [mode, replicas]
            properties:
              mode:
                type: string
                enum: [Ephemeral, Persistent]
              replicas:
                type: integer
                minimum: 1
EOF`],
 solve:['cat /opt/cache-crd.yaml',`cat <<'EOF' > /opt/answers/cache.yaml
apiVersion: store.example.com/v1
kind: Cache
metadata:
  name: cart
  namespace: shop
spec:
  mode: Persistent
  replicas: 3
EOF`],
 checks:[
  ['Grupo, versão e tipo da CRD','Group, version and kind match the CRD',q=>{const x=cacheManifest(q);return x.apiVersion==='store.example.com/v1'&&x.kind==='Cache'}],
  ['Recurso cart no namespace shop','Resource cart in namespace shop',q=>{const m=cacheManifest(q).metadata;return m.name==='cart'&&m.namespace==='shop'}],
  ['Spec com modo persistente e três réplicas inteiras','Spec with persistent mode and three replicas as an integer',q=>{const s=cacheManifest(q).spec;return s.mode==='Persistent'&&s.replicas===3&&Object.keys(s).length===2}],
 ]}),
T('falco-alert',{cks:'runtime-behav'},7,'edge','runtime',{
 title:['Investigar um alerta do Falco','Investigate a Falco alert'],
 en:`Review simulated Falco events in \`/var/log/falco/alerts.log\`.

1. Find the \`Warning\` alert in namespace \`edge\` and write the name of the Deployment that owns that Pod to \`/opt/answers/falco-deployment.txt\`.
2. Harden that Deployment so its container can't write to the root file system, can't gain new privileges, and runs as non-root user \`1000\`. Keep \`2\` replicas ready and don't change the other Deployments.`,
 pt:`Leia os eventos simulados do Falco em \`/var/log/falco/alerts.log\`.

1. Encontre o alerta \`Warning\` no namespace \`edge\` e grave o nome do Deployment dono desse Pod em \`/opt/answers/falco-deployment.txt\`.
2. Proteja esse Deployment para que o container não escreva no sistema de arquivos raiz, não ganhe novos privilégios e rode como usuário não-root \`1000\`. Mantenha \`2\` réplicas prontas e não altere os outros Deployments.`,
 hint:['Leia o arquivo de alertas, ache o Pod no namespace edge com kubectl get pods e aplique readOnlyRootFilesystem, allowPrivilegeEscalation, runAsNonRoot e runAsUser no Deployment.','Read the alerts file, match the Pod in namespace edge with kubectl get pods, and set readOnlyRootFilesystem, allowPrivilegeEscalation, runAsNonRoot and runAsUser on the Deployment.'],
 docs:D+'tasks/configure-pod-container/security-context/',
 setup:['kubectl create namespace edge',deploy('edge','gateway','nginx:1.27',{replicas:1}),deploy('edge','worker','busybox:1.37',{replicas:2,extra:SLEEP}),deploy('edge','cache','redis:7',{replicas:1}),'mkdir -p /var/log/falco',`cat <<EOF > /var/log/falco/alerts.log
14:02:11.104120000: Informational Container started (k8s.ns=edge k8s.pod=$(kubectl get pod -n edge -l app=gateway -o jsonpath='{.items[0].metadata.name}') container=gateway image=nginx:1.27)
14:05:44.319002000: Notice Package manager launched in container (k8s.ns=staging k8s.pod=builder-0 container=builder user=1000)
14:08:19.882410000: Warning Write below binary dir (user=root k8s.ns=edge k8s.pod=$(kubectl get pod -n edge -l app=worker -o jsonpath='{.items[0].metadata.name}') container=worker file=/usr/local/bin/helper)
EOF`],
 solve:['cat /var/log/falco/alerts.log','kubectl get pods -n edge --show-labels',`echo worker > /opt/answers/falco-deployment.txt`,`kubectl patch deployment worker -n edge -p '{"spec":{"template":{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":1000},"containers":[{"name":"worker","securityContext":{"readOnlyRootFilesystem":true,"allowPrivilegeEscalation":false}}]}}}}'`],
 checks:[
  ['O arquivo aponta para o Deployment worker','The file names Deployment worker',q=>q.file('/opt/answers/falco-deployment.txt').trim().replace(/^deploy\w*(\.apps)?\//,'')==='worker'],
  ['O container tem raiz somente leitura e sem escalada de privilégios','The container has a read-only root and no privilege escalation',q=>{const c=first(q.get('Deployment','edge','worker')).securityContext||{};return c.readOnlyRootFilesystem===true&&c.allowPrivilegeEscalation===false}],
  ['O Deployment roda como não-root (UID 1000) com 2 réplicas prontas','The Deployment runs as non-root (UID 1000) with 2 ready replicas',q=>{const d=q.get('Deployment','edge','worker'),s=d.spec.template.spec,sc={...s.securityContext,...s.containers[0].securityContext};return sc.runAsNonRoot===true&&sc.runAsUser===1000&&q.rolled('edge','worker',2)}],
  ['gateway e cache não mudaram','gateway and cache did not change',q=>q.rolled('edge','gateway',1)&&q.rolled('edge','cache',1)&&first(q.get('Deployment','edge','gateway')).image==='nginx:1.27'&&first(q.get('Deployment','edge','cache')).image==='redis:7',1],
 ]}),
T('image-scan-report',{cks:'supply-sbom'},8,'checkout','supply',{
 title:['Relatório de varredura de imagens','Image scan report'],
 en:`A simulated image vulnerability report for namespace \`checkout\` was saved to \`/opt/reports/image-scan.json\`.

Review the report and remediate every Deployment with \`CRITICAL\` vulnerabilities:
- if \`fixedImage\` is set, update the Deployment to that image and keep its \`2\` replicas ready
- if \`fixedImage\` is \`null\`, scale the Deployment to \`0\` replicas without deleting it

Don't change Deployments without \`CRITICAL\` vulnerabilities.`,
 pt:`Um relatório simulado de vulnerabilidades de imagens para o namespace \`checkout\` foi salvo em \`/opt/reports/image-scan.json\`.

Analise o relatório e corrija cada Deployment com vulnerabilidades \`CRITICAL\`:
- se \`fixedImage\` estiver preenchido, atualize o Deployment para essa imagem e mantenha as \`2\` réplicas prontas
- se \`fixedImage\` for \`null\`, escale o Deployment para \`0\` réplicas sem apagá-lo

Não altere os Deployments sem vulnerabilidades \`CRITICAL\`.`,
 hint:['Leia o JSON com cat ou jq. Use kubectl set image para atualizar payments e kubectl scale para zerar legacy-pdf.','Read the JSON with cat or jq. Use kubectl set image to update payments and kubectl scale to zero legacy-pdf.'],
 docs:D+'concepts/containers/images/',
 world:C=>{for(const [n,tags] of [['web',['1.12.0']],['payments',['3.1.0','3.1.4']],['legacy-pdf',['0.4.0']]])C.images['registry.example.com/'+n]={tags,port:8080,lines:['ready']}},
 setup:['kubectl create namespace checkout',deploy('checkout','web','registry.example.com/web:1.12.0',{replicas:1}),deploy('checkout','payments','registry.example.com/payments:3.1.0',{replicas:2}),deploy('checkout','legacy-pdf','registry.example.com/legacy-pdf:0.4.0',{replicas:1}),'mkdir -p /opt/reports',`cat <<'EOF' > /opt/reports/image-scan.json
{
  "generatedBy": "ci-sbom-scan",
  "simulated": true,
  "namespace": "checkout",
  "images": [
    {
      "image": "registry.example.com/web:1.12.0",
      "maxSeverity": "LOW",
      "critical": 0,
      "high": 0,
      "low": 1,
      "findings": [],
      "fixedImage": null
    },
    {
      "image": "registry.example.com/payments:3.1.0",
      "maxSeverity": "CRITICAL",
      "critical": 2,
      "high": 1,
      "low": 0,
      "findings": ["LAB-9901", "LAB-9902"],
      "fixedImage": "registry.example.com/payments:3.1.4"
    },
    {
      "image": "registry.example.com/legacy-pdf:0.4.0",
      "maxSeverity": "CRITICAL",
      "critical": 1,
      "high": 0,
      "low": 0,
      "findings": ["LAB-9903"],
      "fixedImage": null
    }
  ]
}
EOF`],
 solve:['cat /opt/reports/image-scan.json','kubectl set image deployment/payments payments=registry.example.com/payments:3.1.4 -n checkout','kubectl scale deployment legacy-pdf -n checkout --replicas=0'],
 checks:[
  ['O Deployment payments usa a imagem corrigida 3.1.4 com 2 réplicas prontas','Deployment payments uses fixed image 3.1.4 with 2 ready replicas',q=>first(q.get('Deployment','checkout','payments')).image==='registry.example.com/payments:3.1.4'&&q.rolled('checkout','payments',2)],
  ['O Deployment legacy-pdf foi escalado para 0 réplicas e ainda existe','Deployment legacy-pdf is scaled to 0 replicas and still exists',q=>q.get('Deployment','checkout','legacy-pdf').spec.replicas===0],
  ['O Deployment web não foi alterado','Deployment web was not changed',q=>{const d=q.get('Deployment','checkout','web');return first(d).image==='registry.example.com/web:1.12.0'&&q.rolled('checkout','web',1)},1],
 ]}),
T('httproute',{cka:'net-gw'},8,'store','network',{
 title:['Configurar HTTPRoute na Gateway API','Configure an HTTPRoute with the Gateway API'],
 en:`The Gateway \`public\` in namespace \`infra\` already accepts HTTP traffic on port \`80\` and allows routes from every namespace. Services \`web\` (port \`80\`) and \`cart\` (port \`8080\`) run in namespace \`store\`.

Create an HTTPRoute named \`store\` in namespace \`store\`, attached to this Gateway, only for the host \`store.example.com\`:
- other paths under \`/\` go to \`web\`
- \`/cart\` and its subpaths go to \`cart\`

Don't change the Gateway.`,
 pt:`O Gateway \`public\`, no namespace \`infra\`, já recebe tráfego HTTP na porta \`80\` e aceita rotas de todos os namespaces. Os Services \`web\` (porta \`80\`) e \`cart\` (porta \`8080\`) rodam no namespace \`store\`.

Crie um HTTPRoute chamado \`store\` no namespace \`store\`, ligado a esse Gateway, só para o host \`store.example.com\`:
- os demais caminhos sob \`/\` vão para o \`web\`
- \`/cart\` e seus subcaminhos vão para o \`cart\`

Não altere o Gateway.`,
 hint:['O Gateway está em outro namespace: parentRefs precisa de name e namespace. O tipo do caminho é PathPrefix, e não Prefix. kubectl describe httproute mostra se a rota foi aceita.','The Gateway is in another namespace: parentRefs needs name and namespace. The path type is PathPrefix, not Prefix. kubectl describe httproute shows whether the route was accepted.'],
 docs:D+'concepts/services-networking/gateway/',
 world:C=>C.installGatewayAPI(),
 setup:['kubectl create namespace infra','kubectl create namespace store',deploy('store','web','nginx:1.27'),deploy('store','cart','nginx:1.27'),'kubectl expose deployment web -n store --port=80','kubectl expose deployment cart -n store --port=8080 --target-port=80',yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: public
  namespace: infra
spec:
  gatewayClassName: nginx
  listeners:
  - name: http
    port: 80
    protocol: HTTP
    allowedRoutes:
      namespaces:
        from: All`)],
 solve:[yaml(`apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: store
  namespace: store
spec:
  parentRefs:
  - name: public
    namespace: infra
  hostnames:
  - store.example.com
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /cart
    backendRefs:
    - name: cart
      port: 8080
  - matches:
    - path:
        type: PathPrefix
        value: /
    backendRefs:
    - name: web
      port: 80`)],
 checks:[
  ['O HTTPRoute store está ligado ao Gateway, só para o host pedido','HTTPRoute store is attached to the Gateway, only for the requested host',q=>{const r=q.get('HTTPRoute','store','store');return r.spec.hostnames?.length===1&&r.spec.hostnames[0]==='store.example.com'&&r.status.parents.some(p=>p.parentRef.name==='public'&&p.parentRef.namespace==='infra'&&['Accepted','ResolvedRefs'].every(type=>p.conditions.some(c=>c.type===type&&c.status==='True')))}],
  ['/ vai para web:80','/ goes to web:80',q=>['/','/about','/cartoon'].every(p=>ROUTED(q,p,'web',80))],
  ['/cart vai para cart:8080','/cart goes to cart:8080',q=>['/cart','/cart/items'].every(p=>ROUTED(q,p,'cart',8080))],
  ['O Gateway continua como estava','The Gateway is unchanged',q=>{const s=q.get('Gateway','infra','public').spec,l=s.listeners;return s.gatewayClassName==='nginx'&&l.length===1&&l[0].name==='http'&&l[0].port===80&&l[0].protocol==='HTTP'&&!l[0].hostname&&l[0].allowedRoutes.namespaces.from==='All'},1],
 ]}),
];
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
