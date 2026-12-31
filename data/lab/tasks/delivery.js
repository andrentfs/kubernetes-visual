'use strict';
window.K8SLAB.addTasks(({yaml,deploy,pod,SLEEP,first,T,D})=>[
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

]);
