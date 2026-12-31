'use strict';
window.K8SLAB.addTasks(({yaml,deploy,pod,SLEEP,first,MANIFEST,FLAGS,ENC,KEY32,EGRESS,COVERS,T,D,ROUTED,cacheManifest})=>[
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
]);
