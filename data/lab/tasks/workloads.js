'use strict';
window.K8SLAB.addTasks(({yaml,deploy,pod,first,SHARE,T,D})=>[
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

]);
