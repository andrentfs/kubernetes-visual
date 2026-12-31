'use strict';
window.K8SLAB.addTasks(({yaml,deploy,first,ETCD,PKG,FLAGS,RELEASES,RELEASE,T,D})=>[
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

]);
