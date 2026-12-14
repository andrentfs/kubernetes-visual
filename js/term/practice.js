/* Complementos das aulas. Somente exemplos locais, nunca um shell ou um cliente externo.
   Cada consulta pertence ao cenário indicado. O restante continua no motor de kubectl. */
(function(){
'use strict';
const {OV}=window.K8STERM_DATA;
const audit='{"verb":"delete","user":{"username":"ana"},"objectRef":{"resource":"secrets","namespace":"loja"},"responseStatus":{"code":403}}';
const falco='12:04:16 Warning Shell spawned in a container (pod=api namespace=loja user=app)';
const bench='[PASS] Anonymous authentication disabled\n[WARN] Review audit log retention';
const checksum='[SHA512 example]  /usr/bin/kubelet';
const scan='pod.yaml · Pod/web · score: 5\nAdvice: set runAsNonRoot and readOnlyRootFilesystem';
const build='Successfully tagged localhost/loja/api:v2';
const inventory='NAME        READY   STATUS\nfleet       True    Applied revision: main@sha1:7fb1c21';
const tools={
 intro:['kubectl cluster-info','kubectl get nodes'],
 cluster:['kubectl get nodes -o wide','kubectl get pods -n kube-system'],
 images:['podman images','podman inspect loja/api:v2 --format "{{.Config.User}}"'],
 escala:['kubectl get hpa','kubectl top pods'],
 sched:['kubectl get nodes','kubectl describe quota -n dev'],
 rollout:['kubectl rollout status deployment/api','kubectl get rs'],
 helm:['helm list -A','helm history loja'],
 observ:['kubectl top pods -A --sort-by=memory','kubectl get events -A --sort-by=.lastTimestamp'],
 kubeadm:['kubeadm certs check-expiration','kubeadm upgrade plan'],
 extend:['kubectl get crd','kubectl get csidrivers'],
 rbac:['kubectl auth can-i list pods -n loja --as ana','kubectl auth can-i delete pods -n financeiro --as ana'],
 ecossistema:['kubectl version','crictl info'],
 tudo:['kubectl config current-context','kubectl get all'],
 ameacas:['kube-bench run','kubectl get networkpolicy -A'],
 hardening:['kube-bench run --targets master','ls -l ~/.kube/config'],
 sistema:['aa-status','id ana'],
 isolamento:['kubectl get runtimeclass','kubectl get ns --show-labels'],
 supply:['trivy image --severity HIGH,CRITICAL loja/api:v2','trivy image --severity HIGH,CRITICAL loja/api:v3'],
 runtime:['journalctl -u falco --since "10 min ago"','tail -f /var/log/kubernetes/audit/audit.log'],
 istio:['istioctl proxy-status','kubectl get pods -l app=api -o wide'],
 cilium:['cilium status','hubble observe --verdict DROPPED'],
 gitops:['flux get kustomizations','flux get sources git'],
 entrega:['kubectl argo rollouts get rollout api','kargo get stages --project loja'],
 devsecops:['grype sbom:./sbom.json','kubescape scan framework nsa']
};
const examples={
 intro:{'docker run -d -p 80:8080 loja/app:1.0':'7dc3296ac347'},
 images:{
  'podman images':'REPOSITORY          TAG    IMAGE ID      SIZE\nlocalhost/api       1.0    bda2148370ce  81 MB\nlocalhost/loja/api  v2     53cb170caedf  58 MB',
  'podman build -t api:1.0 .':'Successfully tagged localhost/api:1.0',
  'podman save -o /opt/api.tar api:1.0':'Copying config bda2148370ce\nWriting manifest to image destination',
  'docker build -t api:1.0 . && docker save api:1.0 > api.tar':'Successfully tagged api:1.0',
  'podman build -t loja/api:v2 .':build,
  'podman save -o /root/api-v2.tar loja/api:v2':'Copying config 53cb170caedf\nWriting manifest to image destination',
  'podman inspect loja/api:v2 --format "{{.Config.User}}"':'1000',
  'trivy image --severity HIGH,CRITICAL nginx:1.27':'nginx:1.27 · demo\nTotal: 2 (HIGH: 2, CRITICAL: 0)',
  'kubesec scan pod.yaml':scan,
  'docker build -t loja/api:1.0 .':'Successfully tagged loja/api:1.0',
  'docker push registry.loja.com/api:1.0':'# registry.loja.com/api:1.0 requires a matching local tag'
 },
 escala:{
  'kubectl autoscale deploy web --cpu-percent=70 --min=2 --max=10':'horizontalpodautoscaler.autoscaling/web autoscaled',
  'kubectl autoscale deployment api --cpu-percent=70 --min=2 --max=10':'horizontalpodautoscaler.autoscaling/api autoscaled'
 },
 sched:{
  'kubectl drain node01 --ignore-daemonsets':'node/node01 cordoned\nnode/node01 drained',
  'kubectl uncordon node01':'node/node01 uncordoned',
  'kubectl taint nodes node01 key=val:NoSchedule-':'node/node01 untainted',
  'kubectl describe node node01':'Name: node01\nTaints: key=val:NoSchedule',
  'kubectl create quota dev-q --hard=pods=10,requests.cpu=2,limits.memory=4Gi -n dev':'resourcequota/dev-q created',
  'kubectl create quota loja --hard=requests.cpu=4,pods=10 -n loja':'resourcequota/loja created',
  'kubectl describe quota -n dev':'Name: dev-q\nNamespace: dev\nResource       Used   Hard\npods           10     10\nrequests.cpu   1      2\nlimits.memory  2Gi    4Gi'
 },
 rollout:{
  'kubectl rollout status deploy/web':'deployment "web" successfully rolled out',
  'kubectl rollout history deploy/web':'deployment.apps/web\nREVISION  CHANGE-CAUSE\n1         <none>\n2         <none>',
  'kubectl rollout undo deploy/web --to-revision=1':'deployment.apps/web rolled back',
  'kubectl rollout undo deployment/api':'deployment.apps/api rolled back'
 },
 helm:{
  'helm list -A':'NAME   NAMESPACE  REVISION  STATUS    CHART\nloja   loja       2         deployed  nginx-18.0.0\nweb    web        1         deployed  nginx-18.0.0',
  'helm history loja':'REVISION  STATUS      CHART\n1         superseded  nginx-17.0.0\n2         deployed    nginx-18.0.0',
  'helm repo add bitnami https://charts.bitnami.com/bitnami && helm repo update':'"bitnami" has been added to your repositories\nUpdate Complete.',
  'helm install web bitnami/nginx -n web --create-namespace --set replicaCount=2':'NAME: web\nNAMESPACE: web\nSTATUS: deployed\nREVISION: 1',
  'helm show values bitnami/nginx':'replicaCount: 1\nservice:\n  type: LoadBalancer',
  'helm upgrade web bitnami/nginx -n web --set replicaCount=3':'Release "web" has been upgraded.\nREVISION: 2',
  'helm rollback web 1 -n web':'Rollback was a success!',
  'kubectl kustomize overlays/prod':'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\nspec:\n  replicas: 3\n  # …',
  'helm install loja bitnami/nginx -n loja --create-namespace':'NAME: loja\nNAMESPACE: loja\nSTATUS: deployed',
  'helm upgrade loja bitnami/nginx --set replicaCount=3 -f values-prod.yaml':'Release "loja" has been upgraded.\nREVISION: 2',
  'helm history loja && helm rollback loja 1':'REVISION  STATUS\n1         superseded\n2         deployed\nRollback was a success!',
  'helm template loja bitnami/nginx':'apiVersion: v1\nkind: Service\nmetadata:\n  name: loja-nginx\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: loja-nginx\n# …'
 },
 observ:{
  'kubectl logs -f deploy/api':'GET /healthz 200 3ms\nGET /checkout 503 2500ms',
  'kubectl logs X -c app --previous':'ERROR connection timeout · db:5432',
  'kubectl logs api-7d9 --previous':'ERROR connection timeout · db:5432',
  'kubectl logs api-7d9 -c log-shipper':'INFO forwarded 42 records',
  'kubectl debug -it api-7d9 --image=busybox:1.36 --target=api':'Targeting container "api".\nDefaulting debug container name to debugger-demo.',
  'kubectl debug -it api-7d9 --image=busybox --target=api':'Targeting container "api".\nDefaulting debug container name to debugger-demo.',
  'tail -f /var/log/kubernetes/audit/audit.log':audit,
  'journalctl -u falco --since "10 min ago"':falco,
  'kubectl port-forward svc/api 8080:80':'Forwarding from 127.0.0.1:8080 -> 80',
  'curl -s http://api:8080/metrics':'# TYPE http_requests_total counter\nhttp_requests_total{code="200"} 321\nhttp_requests_total{code="503"} 12'
 },
 kubeadm:{
  'kubeadm upgrade plan':'COMPONENT      CURRENT   TARGET\nkube-apiserver v1.35.0   v1.36.0\nkubelet        v1.35.0   v1.36.0',
  'apt-mark unhold kubeadm && apt-get install -y kubeadm=1.36.*':'Setting up kubeadm (1.36.0)',
  'ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /opt/backup.db':'Snapshot saved at /opt/backup.db',
  'kubeadm token create --print-join-command':'kubeadm join controlplane:6443 --token <demo> --discovery-token-ca-cert-hash sha256:<demo>',
  'sha512sum /usr/bin/kubelet':checksum,
  'kube-bench run --targets master':bench,
  'kube-bench run --targets node':'[PASS] Kubelet authentication configured\n[WARN] Check kubelet file permissions',
  'kubeadm init --pod-network-cidr=10.244.0.0/16':'Your Kubernetes control-plane has initialized successfully!',
  'kubeadm upgrade apply v1.36.0':'[upgrade/successful] Cluster upgraded to v1.36.0',
  'ETCDCTL_API=3 etcdctl snapshot save /opt/backup.db':'Snapshot saved at /opt/backup.db',
  'etcdctl snapshot restore /opt/backup.db --data-dir /var/lib/etcd-restore':'snapshot restored · /var/lib/etcd-restore',
  'kubeadm certs check-expiration':'CERTIFICATE   RESIDUAL TIME   CERTIFICATE AUTHORITY\napiserver     82d             ca\nadmin.conf    82d             ca'
 },
 extend:{
  'kubectl get crd':'NAME\ncertificates.cert-manager.io\nbackups.loja.com\ndatabases.loja.com',
  'kubectl api-resources --api-group=cert-manager.io':'NAME           APIVERSION            NAMESPACED  KIND\ncertificates   cert-manager.io/v1    true        Certificate',
  'crictl images; crictl ps':'IMAGE       TAG\nloja/api    v3\nCONTAINER   STATE    NAME\n14bbbc0     Running  api',
  'kubectl get backups -A':'NAMESPACE   NAME     PHASE\nloja        daily    Completed',
  'kubectl get validatingwebhookconfigurations':'NAME           WEBHOOKS\ncert-manager   1',
  'kubectl get csidrivers':'NAME                ATTACHREQUIRED\nebs.csi.aws.com     true',
  'kubectl get databases':'NAME    PHASE\nloja    Ready',
  'helm install cert-manager jetstack/cert-manager -n cert-manager --create-namespace --set crds.enabled=true':'NAME: cert-manager\nNAMESPACE: cert-manager\nSTATUS: deployed'
 },
 rbac:{
  'kubectl set serviceaccount deploy/web app-sa -n loja':'deployment.apps/web serviceaccount updated',
  'kubectl auth can-i --list --as=system:serviceaccount:loja:app-sa -n loja':'Resources   Verbs\npods        [get list watch]',
  'kubectl auth can-i list pods --as=system:serviceaccount:loja:app-sa -n loja':'yes'
 },
 ecossistema:{'crictl info':'{"status":{"conditions":[{"type":"RuntimeReady","status":true},{"type":"NetworkReady","status":true}]}}'},
 ameacas:{
  'kube-bench run --targets master':bench,
  'kube-bench run':bench,
  'kubectl get secret db-cred -o yaml':'apiVersion: v1\nkind: Secret\nmetadata:\n  name: db-cred\ndata:\n  password: <redacted>',
  'cosign verify-attestation --type slsaprovenance --key cosign.pub registry.loja.com/api:v3':'Verified attestation · registry.loja.com/api:v3 · SLSA provenance'
 },
 hardening:{
  'kube-bench run --targets master':bench,
  'kubectl create secret tls loja-tls --cert=tls.crt --key=tls.key':'secret/loja-tls created',
  'sha512sum /usr/bin/kubelet':checksum,
  'grep -E "bind-address|profiling|service-account" /etc/kubernetes/manifests/kube-controller-manager.yaml':'    - --bind-address=127.0.0.1\n    - --profiling=false\n    - --use-service-account-credentials=true'
 },
 sistema:{
  'ss -tlnp':'State   Local Address:Port   Process\nLISTEN  0.0.0.0:10250        kubelet\nLISTEN  127.0.0.1:631        cupsd',
  'aa-status':'apparmor module is loaded.\n1 profiles are in enforce mode.\n   k8s-deny-write',
  'apparmor_parser -q /etc/apparmor.d/k8s-deny-write':'',
  'ufw default deny incoming':"Default incoming policy changed to 'deny'",
  'id ana':'uid=1001(ana) gid=1001(ana) groups=1001(ana)',
  'kubectl exec web -- touch /tmp/x':"touch: /tmp/x: Permission denied",
  'kubectl describe pod web-2':'Name: web-2\nStatus: Running\nAppArmorProfile: Localhost/k8s-deny-write'
 },
 isolamento:{
  'etcdctl get /registry/secrets/default/s1 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key':'/registry/secrets/default/s1\nk8s:enc:aescbc:v1:key1:<redacted>',
  'kubectl get runtimeclass':'NAME      HANDLER\ngvisor    runsc\nkata      kata',
  'etcdctl get /registry/secrets/loja/db-pass':'/registry/secrets/loja/db-pass\nk8s:enc:aescbc:v1:key1:<redacted>'
 },
 supply:{
  'trivy image --severity CRITICAL nginx:1.27':'nginx:1.27 · demo\nTotal: 0 (CRITICAL: 0)',
  'kubesec scan pod.yaml':scan,
  'podman build -t loja/api:v2 .':build,
  'trivy image --severity HIGH,CRITICAL loja/api:v2':'loja/api:v2 · demo\nTotal: 3 (HIGH: 2, CRITICAL: 1)',
  'trivy image --severity HIGH,CRITICAL loja/api:v3':'loja/api:v3 · demo\nTotal: 0 (HIGH: 0, CRITICAL: 0)',
  'trivy image --format cyclonedx --output sbom.json loja/api:v3':'# CycloneDX · sbom.json · loja/api:v3',
  'cosign verify --key cosign.pub registry.loja.com/api:v3':'Verification for registry.loja.com/api:v3\nThe signatures were verified against the specified public key',
  'kubectl run x --image=docker.io/evil/miner':'Error from server (Forbidden): image registry denied by admission policy',
  'kubectl get validatingadmissionpolicies':'NAME                 FAILUREPOLICY\nallowed-registries   Fail'
 },
 runtime:{
  'journalctl -u falco --since "10 min ago"':falco,
  'tail -f /var/log/kubernetes/audit/audit.log':audit,
  'kubectl get pod api -o jsonpath=\'{.spec.containers[*].securityContext}\'':'{"allowPrivilegeEscalation":false,"runAsNonRoot":true}',
  'grep \'"resource":"secrets"\' /var/log/kubernetes/audit/audit.log':audit
 },
 istio:{
  'istioctl proxy-status':'NAME               CDS      LDS      EDS      RDS\napi.loja           SYNCED   SYNCED   SYNCED   SYNCED',
  'istioctl waypoint apply -n default --enroll-namespace':'waypoint default/waypoint applied\nnamespace default enrolled'
 },
 cilium:{
  'cilium status':'Cilium: OK\nOperator: OK\nHubble Relay: OK',
  'cilium install --set kubeProxyReplacement=true':'Cilium installed · kubeProxyReplacement=true',
  'hubble observe --verdict DROPPED':'loja/web:41122 -> dados/db:5432 Policy denied DROPPED (TCP)',
  'cilium install --set encryption.enabled=true --set encryption.type=wireguard':'Cilium installed · encryption: WireGuard',
  'cilium upgrade --set gatewayAPI.enabled=true':'Cilium upgraded · Gateway API enabled'
 },
 gitops:{
  'flux bootstrap github --owner=$GITHUB_USER --repository=fleet-infra --branch=main --path=./clusters/my-cluster --personal':'✔ components installed\n✔ reconciliation completed',
  'flux create source git podinfo --url=https://github.com/stefanprodan/podinfo --branch=master --interval=1m --export':'apiVersion: source.toolkit.fluxcd.io/v1\nkind: GitRepository\nmetadata:\n  name: podinfo\nspec:\n  interval: 1m\n  ref:\n    branch: master\n  url: https://github.com/stefanprodan/podinfo',
  'flux create kustomization podinfo --source=podinfo --path="./kustomize" --prune=true --interval=30m --export':'apiVersion: kustomize.toolkit.fluxcd.io/v1\nkind: Kustomization\nmetadata:\n  name: podinfo\nspec:\n  interval: 30m\n  path: ./kustomize\n  prune: true\n  sourceRef:\n    kind: GitRepository\n    name: podinfo',
  'flux get kustomizations':inventory,
  'flux get sources git':'NAME    READY   REVISION\nfleet   True    main@sha1:7fb1c21'
 },
 entrega:{
  'kubectl argo rollouts get rollout api --watch':'Name: api\nStrategy: Canary\nWeight: 5 → 25 → 100\nStatus: Healthy',
  'kubectl argo rollouts promote api':'rollout api promoted',
  'kargo get stages --project loja':'NAME      PHASE\nstaging   Steady\nprod      Promoting'
 },
 devsecops:{
  'syft loja/api:v3 -o cyclonedx-json=sbom.json':'✔ Cataloged contents of loja/api:v3\n✔ CycloneDX · sbom.json',
  'grype sbom:./sbom.json':'loja/api:v3 · demo\nNo vulnerabilities found',
  'trivy image loja/api:v3':'loja/api:v3 · demo\nTotal: 0 (HIGH: 0, CRITICAL: 0)',
  'kubescape scan framework nsa':'NSA · demo\nCompliance score: 86%',
  'kubescape scan framework nsa --compliance-threshold 80':'Compliance score: 86% · threshold: 80% · PASS',
  'helm upgrade --install kubescape kubescape/kubescape-operator -n kubescape --create-namespace':'NAME: kubescape\nNAMESPACE: kubescape\nSTATUS: deployed'
 }
};
// Queries whose answers depend on the current diagram or the lesson timeline.
window.K8STERM_DATA.practice=(s,line,lang)=>{
 const n=s.step+1;
 if(s.lesson==='escala'&&/^kubectl get (?:hpa|horizontalpodautoscalers?)$/.test(line)){
  if(n<6)return 'No resources found in default namespace.';
  const api=s.pods.filter(p=>p.lb==='api');
  const samples=api.filter(p=>p.ready&&p.cpuPercent!=null);
  const cpu=samples.length?Math.round(samples.reduce((sum,p)=>sum+p.cpuPercent,0)/samples.length)+'%':'<unknown>';
  return 'NAME   REFERENCE        TARGETS   MINPODS   MAXPODS   REPLICAS\napi    Deployment/api   '+cpu+'/70%   2         10        '+api.length;
 }
 if(s.lesson==='rollout'&&/^kubectl rollout status deploy(?:ment)?\/api$/.test(line)){
  if(n>=10&&n<=12)return 'Waiting for deployment "api" rollout to finish: 1 replica unavailable';
  if(n>=3&&n<=6||n===9)return 'Waiting for deployment "api" rollout to finish: updating replicas';
  return 'deployment "api" successfully rolled out';
 }
 if(s.lesson==='rbac'){
  const admin=n<=2;
  if(line==='kubectl get roles -n loja')return n<5?'No resources found in loja namespace.':'NAME          AGE\nleitor-pods   1m';
  if(line==='kubectl get rolebindings -n loja')return n<6?'No resources found in loja namespace.':'NAME          ROLE              AGE\nana-leitora   Role/leitor-pods   1m';
  if(/^kubectl get clusterrolebindings(?: -o wide)?(?: \| grep cluster-admin)?$/.test(line)){
   const binding='cluster-admin   ClusterRole/cluster-admin   system:masters';
   return (line.includes('|')?'':'NAME            ROLE                        SUBJECTS\n')+binding+(admin?'\nana-admin       ClusterRole/cluster-admin   ana':'');
  }
  if(line==='kubectl delete pods --all -n financeiro')return admin?'pod "financeiro-0" deleted\npod "financeiro-1" deleted':'Error from server (Forbidden): ana cannot delete pods in financeiro';
 }
 if(s.lesson==='entrega'&&line==='kubectl argo rollouts get rollout api'){
  return 'Name: api\nStatus: '+(n===6?'Degraded\nCanary weight: 0% · 5xx 4% > 1%':n===2?'Progressing\nCanary weight: 10%':'Healthy');
 }
 if(s.lesson==='devsecops'&&line.startsWith('docker run -t ghcr.io/zaproxy/zaproxy:stable ')){
  return lang==='pt'?'# Exercício offline. Nenhuma varredura foi executada.':'# Offline exercise. No scan was run.';
 }
};
for(const [lesson,chips] of Object.entries(tools)){
 OV[lesson]={all:{chips,examples:examples[lesson]}};
}
})();
