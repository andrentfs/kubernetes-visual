// Each observation belongs to a real output row. The same row can appear in several views.
// Row: query variants, value before correction, value after correction.
(function(){
 const cases=window.INCIDENTS.cases;
 const add=(id,lesson,title,goal,hint,cause,other,fix,wrong,rows,options={})=>{
   cases[id]={id,lesson,title,goal,hint,cause:'repair',choices:[cause,other],fixes:[fix,wrong],rows,...options};
 };
 const pod='describe pods web-1', events='get events', logs='logs web-1', prev='logs web-1 --previous';
 const run='web-1   1/1   Running   0';
 const status=(value,after=run)=>[['get pods'],value,after];
 const event=(value,after='Normal  Started  pod/web-1  Started container web')=>[[events,pod],value,after];
 const test=(cmd,failed,ok)=>[[cmd],failed,ok];
 const curl='exec web-1 -- curl http://web';
 add('03','images-1',
 'Uma versão nova não inicia|A new release fails to start',
 'A imagem publicada é loja/web:1.20.|The published image is loja/web:1.20.',
 'Compare a tag solicitada com a do registro.|Compare the requested tag with the published one.',
 'Tag inexistente|Missing image tag','Registro sem autorização|Registry access denied',
 'image → loja/web:1.20','imagePullPolicy → Always',[
 status('web-1   0/1   ImagePullBackOff   0'),
 event('Warning  Failed  pod/web-1  Failed to pull image "loja/web:1.2O": manifest unknown','Normal  Pulled  pod/web-1  Pulled image "loja/web:1.20"'),
 [[pod,'describe deployments web'],'Image: loja/web:1.2O','Image: loja/web:1.20'],
 test(logs,'container web is waiting to start','Listening on :80')],{status:'ImagePullBackOff'});
 add('04','config-1',
 'O processo reinicia a cada tentativa|The process keeps restarting',
 'A aplicação lê APP_MODE do ConfigMap web.|The app reads APP_MODE from ConfigMap web.',
 'Compare o log anterior e as chaves de configuração.|Compare previous logs with configuration keys.',
 'Variável obrigatória ausente|Missing required variable','Porta já ocupada|Port already in use',
 'ConfigMap web → APP_MODE=prod + rollout','containerPort → 8080',[
 status('web-1   0/1   CrashLoopBackOff   6',run+'   (stable for 60s)'),
 [[prev,logs],'FATAL missing required APP_MODE','APP_MODE=prod • listening :80'],
 [['get configmaps web','describe configmaps web'],'Data: LOG_LEVEL=info','Data: LOG_LEVEL=info APP_MODE=prod'],
 event('Warning  BackOff  pod/web-1  Back-off restarting failed container')],{status:'CrashLoopBackOff'});
 add('05','trouble-4',
 'O worker reinicia sob carga|The worker restarts under load',
 'O lote usa 180 MiB. O node tem memória livre.|The batch uses 180 MiB. The node has free memory.',
 'Confira o último término e o limite do contêiner.|Check last termination and container limit.',
 'Limite de memória insuficiente|Memory limit too low','Falha de imagem|Image pull failed',
 'limits.memory → 256Mi','requests.cpu → 500m',[
 [[pod,events],'Last State: Terminated  Reason: OOMKilled  Exit Code: 137','State: Running  Restarts: 0'],
 [[pod,'describe deployments web'],'Limits: memory 128Mi','Limits: memory 256Mi'],
 test(logs,'Batch interrupted at 180Mi','Batch completed • peak 180Mi'),
 status('web-1   0/1   CrashLoopBackOff   4')],{status:'CrashLoopBackOff',control:2,use:{'web-1':[140,180]}});
 add('06','sched-1',
 'O pod aguarda um node|The pod is waiting for a node',
 'O perfil validado precisa de 500m. Cada node tem 1 CPU livre.|The validated profile needs 500m. Each node has 1 free CPU.',
 'Compare requests e capacidade livre em um único node.|Compare requests with free capacity on a single node.',
 'Pedido de CPU acima da capacidade|CPU request exceeds capacity','Scheduler indisponível|Scheduler unavailable',
 'requests.cpu → 500m','replicas → 3',[
 event('Warning  FailedScheduling  pod/web-1  0/2 nodes are available: 2 Insufficient cpu','Normal  Scheduled  pod/web-1  Assigned to node-1'),
 [[pod,'describe deployments web'],'Requests: cpu 4','Requests: cpu 500m'],
 status('web-1   0/1   Pending   0   <none>',run+'   node-1'),
 [['describe nodes node-1'],'Allocatable: 2 CPU • requested: 1 CPU','Allocatable: 2 CPU • requested: 1500m']],{status:'Pending',use:{'web-1':[310,64]}});
 add('07','storage-1',
 'O contêiner fica em criação|The container is stuck creating',
 'O arquivo esperado é /etc/web/app.ini.|The app expects /etc/web/app.ini.',
 'Compare a referência do volume com os ConfigMaps disponíveis.|Compare the volume reference with available ConfigMaps.',
 'Referência de volume incorreta|Wrong volume reference','Imagem privada|Private image',
 'volumes.configMap.name → web-config','imagePullPolicy → Always',[
 event('Warning  FailedMount  pod/web-1  configmap "web-conf" not found','Normal  Mounted  pod/web-1  web-config mounted'),
 [['get configmaps','describe configmaps web-config'],'web-config   app.ini','web-config   app.ini'],
 test('exec web-1 -- cat /etc/web/app.ini','container is not running','[web] port=80'),
 status('web-1   0/1   ContainerCreating   0')],{status:'ContainerCreating',control:2});
 add('08','storage-1',
 'A aplicação espera o disco|The app is waiting for a disk',
 'O volume ainda não contém dados.|The volume contains no data yet.',
 'Compare a classe pedida pelo claim com as classes disponíveis.|Compare the requested class with available classes.',
 'Classe inexistente|Missing storage class','CPU insuficiente|Insufficient CPU',
 'PVC data → standard (recreate)','requests.cpu → 100m',[
 [['get pvc data','describe pvc data',events,pod],'data   Pending   storageclass "fast" not found','data   Bound   pv-data   standard   Mounted by web-1'],
 [['get storageclasses','describe storageclasses standard'],'standard   local.csi.example   Immediate','standard   local.csi.example   Immediate'],
 status('web-1   0/1   Pending   0')],{status:'Pending'});
 add('09','nodefail-1',
 'Um worker parou de responder|A worker stopped responding',
 'A aplicação depende de node-1.|The application depends on node-1.',
 'Compare Ready e o serviço local do worker.|Compare Ready with the worker service.',
 'Kubelet parado|Kubelet stopped','Disco cheio|Disk full',
 'Iniciar kubelet|Start kubelet','Recriar Service|Recreate Service',[
 [['get nodes','describe nodes node-1',events],'node-1   NotReady   DiskPressure=False','node-1   Ready   DiskPressure=False'],
 [['systemctl status kubelet','journalctl -u kubelet'],'kubelet.service   inactive (dead)','kubelet.service   active (running)'],
 test(curl,'Connection timed out','HTTP/1.1 200 OK')],{status:'Unknown',control:2});
 add('10','trouble-8',
 'O painel perdeu o acesso ao cluster|The dashboard lost access to the cluster',
 'Você tem um console simulado no control plane.|You have a simulated control plane shell.',
 'Consulte o runtime local e os logs do componente encerrado.|Check the local runtime and the exited component logs.',
 'Opção inválida do API server|Invalid API server flag','Falha do scheduler|Scheduler failure',
 '--etcd-servrs → --etcd-servers','Restart scheduler',[
 [['crictl ps -a'],'a1   kube-apiserver   Exited','a2   kube-apiserver   Running'],
 [['crictl logs a1','journalctl -u kubelet'],'kube-apiserver: unknown flag: --etcd-servrs','kube-apiserver: serving on :6443'],
 [['get nodes'],'The connection to the server :6443 was refused','node-1   Ready'],
 test('get --raw=/readyz','Connection refused','ok')],{verify:3});
 add('11','trouble-10',
 'Novos pods ficam na fila|New pods stay queued',
 'Há capacidade para o pedido de 250m.|The cluster can handle a 250m request.',
 'Veja se há tentativa de agendamento e consulte kube-system.|Look for scheduling attempts and inspect kube-system.',
 'Scheduler parado|Stopped scheduler','CPU insuficiente|Insufficient CPU',
 'Restaurar kube-scheduler|Restore kube-scheduler','requests.cpu → 100m',[
 [[pod,'get pods',events],'web-1   0/1   Pending   Node: <none>   CPU: 250m   Events: <none>',run+'   Node: node-1   CPU: 250m'],
 [['get pods -n kube-system','describe pods kube-scheduler -n kube-system','crictl ps -a'],'kube-scheduler   0/1   CrashLoopBackOff','kube-scheduler   1/1   Running'],
 test('logs kube-scheduler -n kube-system','scheduler terminated','Scheduled default/web-1')],{status:'Pending'});
 add('12','network-9',
 'O cliente perdeu o acesso pelo nome|The client lost access by name',
 'O Service web usa 10.96.125.205.|Service web uses 10.96.125.205.',
 'Teste o IP e o nome a partir do mesmo cliente.|Test IP and name from the same client.',
 'DNS indisponível|DNS unavailable','Service sem destinos|No Service targets',
 'Restaurar CoreDNS|Restore CoreDNS','Service → NodePort',[
 [['exec web-1 -- nslookup web'],'web: DNS lookup timed out','web.default.svc.cluster.local   10.96.125.205'],
 test('exec web-1 -- curl http://10.96.125.205','HTTP/1.1 200 OK','HTTP/1.1 200 OK'),
 test(curl,'curl: (6) Could not resolve host: web','HTTP/1.1 200 OK'),
 [['get pods -n kube-system','logs coredns -n kube-system'],'coredns   0/1   CrashLoopBackOff','coredns   1/1   Running']],{control:2});
 add('13','netpol-1',
 'A loja não alcança o banco|The store cannot reach the database',
 'Só web-1 deve acessar db:5432. O pod teste deve continuar bloqueado.|Only web-1 should reach db:5432. Pod teste must remain blocked.',
 'Compare a origem autorizada com o seletor da política.|Compare the allowed source with the policy selector.',
 'Seletor da política divergente|Policy selector mismatch','Banco desligado|Database down',
 'allow-db → from app=web','Service db → NodePort',[
 [['describe networkpolicies allow-db','get networkpolicies'],'allow-db   ingress db:5432 from app=www','allow-db   ingress db:5432 from app=web'],
 [['exec web-1 -- nc -zv db 5432'],'web-1 (app=web) → db:5432 timeout','web-1 (app=web) → db:5432 open'],
 test('exec teste -- nc -zv db 5432','teste → db:5432 timeout','teste → db:5432 timeout')],{verify:1,control:2});
 add('14','network-1',
 'A rota pública devolve 404|The public route returns 404',
 'O contrato público é loja.test/web.|The public path is loja.test/web.',
 'Compare o caminho do Ingress e a resposta interna.|Compare the Ingress path with the internal response.',
 'Caminho incorreto|Incorrect path','Backend indisponível|Backend unavailable',
 'Ingress path → /web','Service port → 8080',[
 [['describe ingress loja','get ingress'],'loja.test   /old   web:80','loja.test   /web   web:80'],
 test(curl,'HTTP/1.1 200 OK','HTTP/1.1 200 OK'),
 test('curl http://loja.test/web','HTTP/1.1 404 Not Found','HTTP/1.1 200 OK')],{verify:2});
 add('15','rbac-1',
 'O relatório não consegue listar pods|The report cannot list pods',
 'A identidade report só precisa listar pods em default.|Identity report only needs to list pods in default.',
 'Confira a permissão efetiva e os verbos da Role.|Check effective permission and the Role verbs.',
 'Falta o verbo list|Missing list verb','Indisponibilidade da API|API outage',
 'Role report → list pods','Role report → get pods',[
 test('auth can-i list pods --as=report','no','yes'),
 [['describe roles report','get roles'],'report   pods   verbs: []','report   pods   verbs: [list]'],
 test('auth can-i delete pods --as=report','no','no'),
 test('get pods --as=report','Forbidden: report cannot list pods',run)],{control:2});
 add('16','escala-1',
 'A demanda subiu e as réplicas não mudam|Demand rises but replicas stay flat',
 'O alvo é 50% de CPU. Cada pod solicita 100m.|Target CPU is 50%. Each pod requests 100m.',
 'Compare o alvo do HPA com a disponibilidade de métricas.|Compare the HPA target with metric availability.',
 'Métricas indisponíveis|Metrics unavailable','Máximo de duas réplicas|Two replica maximum',
 'Restaurar Metrics Server|Restore Metrics Server','maxReplicas → 12',[
 [['get hpa','describe hpa web',events],'web   <unknown>/50%   MIN 2   MAX 8   REPLICAS 2   FailedGetResourceMetric','web   75%/50%   MIN 2   MAX 8   REPLICAS 2 → 3'],
 [['top pods','top pods web-1'],'error: Metrics API not available','web-1   75m   64Mi'],
 [['get pods -n kube-system'],'metrics-server   0/1   NotReady','metrics-server   1/1   Running']],{control:1});
})();
