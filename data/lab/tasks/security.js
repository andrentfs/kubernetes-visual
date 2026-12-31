'use strict';
window.K8SLAB.addTasks(({yaml,deploy,pod,SLEEP,first,T,D})=>[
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

]);
