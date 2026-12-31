'use strict';
window.K8SLAB.addTasks(({yaml,deploy,pod,first,T,D})=>[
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

]);
