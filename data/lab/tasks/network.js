'use strict';
window.K8SLAB.addTasks(({yaml,deploy,pod,first,T,D})=>[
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
]);
