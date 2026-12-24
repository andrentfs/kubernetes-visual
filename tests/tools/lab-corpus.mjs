// Comandos rodados no kubectl v1.37 real e no laboratório prático (ADR-043), na mesma ordem e num cluster limpo.
// tests/unit/lab-official.json guarda as respostas reais. Para gravar de novo: docs/PRACTICAL_LAB.md.
export const CORPUS = String.raw`
kubectl get pods
kubectl get pods,svc -n nope
kubectl get foo
kubectl get pod nope
kubectl create namespace dev
kubectl create ns dev
kubectl create deployment web --image=nginx:1.27 --replicas=3
kubectl create deployment web --image=nginx:1.27
kubectl get deployment web
kubectl get deployment web -o wide
kubectl get deploy web --no-headers
kubectl get deploy web -o name
kubectl get deploy,rs
kubectl get pods --show-labels
kubectl get pods -l app=web --no-headers
kubectl get pods -l app=nope
kubectl get pods -l 'app in (web,api)' --no-headers
kubectl get rs -l app=web
kubectl create deployment api --image=nginx:1.27 --replicas=2 --port=80 --dry-run=client -o yaml
kubectl create deployment two --image=nginx --image=redis:7 --dry-run=client -o yaml
kubectl create deployment cmd --image=busybox --dry-run=client -o yaml -- sleep 3600
kubectl create deployment noimg
kubectl run p1 --image=nginx:1.27 --dry-run=client -o yaml
kubectl run p1 --image=nginx:1.27 --labels=app=x,tier=y --port=80 --env=A=1 --env=B=two --dry-run=client -o yaml
kubectl run p1 --image=busybox --restart=Never --dry-run=client -o yaml -- sh -c 'echo hi; sleep 5'
kubectl run p1 --image=busybox --command --dry-run=client -o yaml -- sleep 60
kubectl run p1 --image=nginx:1.27
kubectl run p1 --image=nginx:1.27
kubectl run p1 --image=nginx:1.27 --dry-run=client
kubectl run p1b --image=nginx:1.27 --dry-run=server
kubectl run P_1 --image=nginx:1.27
kubectl run
kubectl run x
kubectl expose deployment web --port=80
kubectl expose deployment web --port=80
kubectl expose deployment web --name=web-np --port=80 --target-port=8080 --type=NodePort --dry-run=client -o yaml
kubectl expose pod p1 --port=80 --name=p1-svc
kubectl expose deployment web --name=noport
kubectl get svc web -o wide
kubectl get svc p1-svc
kubectl create service clusterip s1 --tcp=80:8080 --dry-run=client -o yaml
kubectl create service nodeport s2 --tcp=80 --node-port=30080 --dry-run=client -o yaml
kubectl create service clusterip s3 --clusterip=None --dry-run=client -o yaml
kubectl create service nodeport s2 --tcp=80:8080 --node-port=30080
kubectl get svc s2
kubectl create service nodeport s4 --tcp=80 --node-port=20080
kubectl create service nodeport s4 --tcp=80 --node-port=30080
kubectl scale deployment web --replicas=5
kubectl scale deploy/web --replicas=2
kubectl scale deploy web --current-replicas=2 --replicas=3
kubectl get deploy web
kubectl scale deploy nope --replicas=2
kubectl scale deploy web
kubectl set image deployment/web nginx=nginx:1.28
kubectl set image deployment/web nope=nginx:1.28
kubectl set image deployment web nginx=nginx:1.28
kubectl rollout status deployment/web
kubectl rollout history deployment/web
kubectl rollout history deployment/web --revision=2
kubectl rollout history deployment/web --revision=9
kubectl annotate deployment web kubernetes.io/change-cause='nginx 1.28'
kubectl rollout history deployment web
kubectl rollout undo deployment/web
kubectl rollout history deployment web
kubectl rollout undo deployment/web --to-revision=9
kubectl rollout undo deployment/web --to-revision=2
kubectl rollout undo deployment/web --to-revision=4
kubectl rollout pause deployment web
kubectl rollout pause deployment web
kubectl rollout undo deployment web
kubectl rollout resume deployment web
kubectl rollout resume deployment web
kubectl rollout restart deployment web
kubectl rollout nope deployment web
kubectl label pod p1 env=prod
kubectl label pod p1 env=prod
kubectl label pod p1 env=dev
kubectl label pod p1 env=dev --overwrite
kubectl label pod p1 env-
kubectl label pod p1 nothere-
kubectl label pod p1 'bad=a b'
kubectl label pod p1
kubectl label pods --all tier=front
kubectl annotate pod p1 note='hello world'
kubectl annotate pod p1 note=bye
kubectl annotate pod p1 note-
kubectl label node node-1 disk=ssd
kubectl get nodes -l disk=ssd --no-headers
kubectl get nodes --show-labels -l disk
kubectl create configmap app --from-literal=color=blue --from-literal=size=10
kubectl create cm app --from-literal=color=blue
kubectl get cm app -o yaml
kubectl get cm app -o jsonpath='{.data.color}'
kubectl create configmap bad --from-literal=color
kubectl create configmap c2 --from-literal=a=true --from-literal=b=1.5 --from-literal=c='x: y' --from-literal=d='' --from-literal=e=null --dry-run=client -o yaml
kubectl create configmap empty --dry-run=client -o yaml
kubectl create secret generic db --from-literal=user=admin --from-literal=password=S3cret
kubectl get secret db -o yaml
kubectl get secret db -o jsonpath='{.data.password}'
kubectl create secret db2
kubectl create secret generic db --from-literal=a=b
kubectl create secret generic x --type=kubernetes.io/basic-auth --from-literal=username=a --dry-run=client -o yaml
kubectl describe cm app
kubectl describe secret db
kubectl create serviceaccount bot
kubectl create sa bot
kubectl get sa
kubectl create role reader --verb=get,list,watch --resource=pods
kubectl create role reader --verb=get --resource=pods
kubectl create role mix --verb=get --verb=create --resource=pods,deployments.apps,pods/log --dry-run=client -o yaml
kubectl create role one --verb=get --resource=secrets --resource-name=db --dry-run=client -o yaml
kubectl create role bad --verb=get
kubectl create role bad --resource=pods
kubectl create role bad --verb=get --resource=foos
kubectl create rolebinding rb --role=reader --serviceaccount=default:bot
kubectl create rolebinding rb2 --clusterrole=view --user=ana --group=devs --dry-run=client -o yaml
kubectl create rolebinding rb2 --user=ana
kubectl create rolebinding rb2 --role=reader --serviceaccount=bot
kubectl get role reader -o yaml
kubectl get rolebinding rb -o wide
kubectl describe role reader
kubectl describe rolebinding rb
kubectl create clusterrole nodes-reader --verb=get,list --resource=nodes
kubectl create clusterrolebinding crb --clusterrole=nodes-reader --user=ana
kubectl describe clusterrole nodes-reader
kubectl get clusterrolebinding crb -o wide
kubectl auth can-i list pods --as=system:serviceaccount:default:bot
kubectl auth can-i delete pods --as=system:serviceaccount:default:bot
kubectl auth can-i list pods --as=system:serviceaccount:default:bot -n dev
kubectl auth can-i get nodes --as=ana
kubectl auth can-i delete nodes --as=ana
kubectl auth can-i create deployments
kubectl auth can-i '*' '*'
kubectl auth can-i get foos
kubectl create job once --image=busybox --dry-run=client -o yaml -- echo hi
kubectl create cronjob tick --image=busybox --schedule='*/5 * * * *' --dry-run=client -o yaml -- date
kubectl create cronjob tick --image=busybox --schedule='*/5 * * * *' -- date
kubectl create cronjob bad --image=busybox --schedule='every hour' -- date
kubectl create cronjob bad --image=busybox
kubectl get cronjob tick
kubectl create ingress web --rule='shop.example.com/*=web:80' --class=nginx --dry-run=client -o yaml
kubectl create ingress web --rule='shop.example.com/api=web:80' --rule='shop.example.com/=web:http' --dry-run=client -o yaml
kubectl create ingress web --rule='shop.example.com/*=web:80' --class=nginx
kubectl get ingress web
kubectl create ingress bad
kubectl create quota q1 --hard=pods=20,requests.cpu=2 --dry-run=client -o yaml
kubectl create quota q1 --hard=pods=20 -n dev
kubectl get quota -n dev
kubectl describe quota q1 -n dev
kubectl create poddisruptionbudget pdb1 --selector=app=web --min-available=1 --dry-run=client -o yaml
kubectl create pdb pdb1 --selector=app=web --min-available=1
kubectl get pdb pdb1
kubectl create priorityclass high --value=1000 --description='important' --dry-run=client -o yaml
kubectl autoscale deployment web --min=2 --max=5 --cpu=80% --dry-run=client -o yaml
kubectl autoscale deployment web --max=5 --cpu=80%
kubectl get hpa web -o jsonpath='{.spec.minReplicas} {.spec.maxReplicas}'
kubectl autoscale deployment web --min=2
kubectl set resources deployment web --requests=cpu=100m,memory=64Mi --limits=memory=128Mi
kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[0].resources}'
kubectl set env deployment/web MODE=prod
kubectl set env deployment/web --list
kubectl set env deployment/web MODE-
kubectl set serviceaccount deployment web bot
kubectl set nope deployment web
kubectl taint nodes node-1 gpu=true:NoSchedule
kubectl taint nodes node-1 gpu=true:NoSchedule
kubectl taint nodes node-1 gpu=false:NoSchedule --overwrite
kubectl taint nodes node-1 gpu-
kubectl taint nodes node-1 gpu-
kubectl taint nodes node-1 gpu=true:Never
kubectl cordon node-1
kubectl cordon node-1
kubectl get node node-1 --no-headers
kubectl uncordon node-1
kubectl uncordon node-1
kubectl cordon nope
kubectl patch deployment web -p '{"spec":{"replicas":2}}'
kubectl patch deployment web -p '{"spec":{"replicas":2}}'
kubectl patch deployment web --type=json -p='[{"op":"replace","path":"/spec/replicas","value":1}]'
kubectl patch deployment web --type=merge -p '{"metadata":{"labels":{"x":"y"}}}'
kubectl patch deployment web
kubectl get deploy web -o custom-columns=NAME:.metadata.name,REPLICAS:.spec.replicas
kubectl get nodes -o jsonpath='{.items[*].metadata.name}'
kubectl get pods --sort-by=.metadata.name -o name -l run=p1
kubectl get pods --field-selector=metadata.name=p1 --no-headers
kubectl get pod p1 -o jsonpath='{.spec.containers[*].image}'
kubectl get deploy web -o foo
kubectl get deploy web --foo
kubectl get deploy web -o
kubectl wait --for=condition=Available deployment/web
kubectl wait --for=condition=Ready pod/p1
kubectl delete pod nope
kubectl delete pod p1
kubectl delete pod p1 --ignore-not-found
kubectl delete pod
kubectl delete svc web p1-svc s2
kubectl delete svc web
kubectl delete deploy/web hpa/web
kubectl delete cm,secret -l app=nope
kubectl delete cm app
kubectl delete secret db
kubectl delete ingress web
kubectl delete pdb pdb1
kubectl delete cronjob tick
kubectl delete role reader
kubectl delete rolebinding rb
kubectl delete clusterrole nodes-reader
kubectl delete clusterrolebinding crb
kubectl delete sa bot
kubectl delete ns dev
kubectl label node node-1 disk-
kubectl explain pod.spec.nope

kubectl xyzzy
`.trim().split('\n').filter(Boolean);

/** Manifestos: aplicar, mudar, errar. Cada item é um bloco colado no terminal. */
export const MANIFESTS = [
String.raw`cat <<EOF > /tmp/web.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  labels:
    app: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: nginx:1.27
        ports:
        - containerPort: 80
          name: http
        env:
        - name: MODE
          value: prod
        - name: COLOR
          valueFrom:
            configMapKeyRef:
              name: app
              key: color
              optional: true
        resources:
          requests:
            cpu: 100m
            memory: 64Mi
          limits:
            memory: 128Mi
        readinessProbe:
          httpGet:
            path: /
            port: 80
        livenessProbe:
          tcpSocket:
            port: http
          periodSeconds: 5
        volumeMounts:
        - name: tmp
          mountPath: /tmp
        - name: conf
          mountPath: /etc/conf
          readOnly: true
      volumes:
      - name: tmp
        emptyDir: {}
      - name: conf
        configMap:
          name: app
          optional: true
EOF`,
'kubectl apply -f /tmp/web.yaml','kubectl apply -f /tmp/web.yaml','kubectl get deploy web','kubectl describe deploy web',
"sed 's/nginx:1.27/nginx:1.28/' /tmp/web.yaml | kubectl apply -f -",'kubectl rollout history deploy web','kubectl create -f /tmp/web.yaml','kubectl replace -f /tmp/web.yaml',
'kubectl apply -f /tmp/nothere.yaml','kubectl delete -f /tmp/web.yaml','kubectl delete -f /tmp/web.yaml',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: bad
spec:
  containers:
  - name: c
    image: nginx
    imagepull: x
    ports:
    - containerport: 80
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: bad
spec:
  containers:
  - name: c
    image: nginx
    ports:
    - containerPort: "80"
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: bad
spec:
  containers:
  - name: C_1
    restartPolicy: Sometimes
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bad
spec:
  selector:
    matchLabels:
      app: a
  template:
    metadata:
      labels:
        app: b
    spec:
      containers:
      - name: c
        image: nginx
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: extensions/v1beta1
kind: Ingress
metadata:
  name: old
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
kind: Pod
metadata:
  name: old
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Service
metadata:
  name: svc
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: http
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: app
data:
  color: blue
  file.txt: |
    line one
    line two
EOF`,
'kubectl apply -f /tmp/web.yaml','kubectl describe svc svc','kubectl describe cm app','kubectl get cm app -o yaml',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: multi
  labels:
    app: multi
spec:
  initContainers:
  - name: setup
    image: busybox:1.37
    command: ["sh", "-c", "echo ok"]
  - name: agent
    image: busybox:1.37
    restartPolicy: Always
    command: ["sleep", "3600"]
  containers:
  - name: main
    image: nginx:1.27
    envFrom:
    - configMapRef:
        name: app
    securityContext:
      runAsUser: 1000
      allowPrivilegeEscalation: false
  - name: side
    image: busybox:1.37
    command: ["sleep", "3600"]
EOF`,
'kubectl get pod multi -o yaml',
'kubectl patch pod multi -p \'{"spec":{"containers":[{"name":"main","image":"nginx:1.28"}]}}\'',
'kubectl patch pod multi -p \'{"spec":{"containers":[{"name":"main","resources":{"limits":{"cpu":"1"}}}]}}\'',
'kubectl set image pod/multi main=nginx:1.29',
'kubectl delete pod multi',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: api
    - namespaceSelector:
        matchLabels:
          team: ops
    ports:
    - protocol: TCP
      port: 5432
EOF`,
'kubectl describe netpol allow-api','kubectl get netpol','kubectl get netpol allow-api -o yaml','kubectl delete netpol allow-api',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv1
spec:
  capacity:
    storage: 1Gi
  accessModes:
  - ReadWriteOnce
  hostPath:
    path: /data
  storageClassName: manual
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: claim
spec:
  storageClassName: manual
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
EOF`,
'kubectl get pv pv1','kubectl get pvc claim','kubectl get pvc claim -o yaml',
'kubectl patch pvc claim -p \'{"spec":{"accessModes":["ReadWriteMany"]}}\'',
'kubectl delete pvc claim','kubectl get pv pv1 --no-headers','kubectl delete pv pv1',
'kubectl create ns secure','kubectl label ns secure pod-security.kubernetes.io/enforce=restricted',
'kubectl run x --image=nginx -n secure',
'kubectl create deploy x --image=nginx -n secure',
'kubectl label ns secure pod-security.kubernetes.io/enforce=baseline --overwrite',
String.raw`cat <<EOF | kubectl apply -n secure -f -
apiVersion: v1
kind: Pod
metadata:
  name: priv
spec:
  hostNetwork: true
  containers:
  - name: c
    image: nginx
    securityContext:
      privileged: true
EOF`,
'kubectl create ns limited','kubectl create quota q --hard=pods=1,requests.cpu=1 -n limited',
'kubectl run a --image=nginx -n limited',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: limited
spec:
  limits:
  - type: Container
    default:
      cpu: 500m
    defaultRequest:
      cpu: 200m
    max:
      cpu: "1"
EOF`,
'kubectl run a --image=nginx -n limited','kubectl run b --image=nginx -n limited',
'kubectl get pod a -n limited -o jsonpath=\'{.spec.containers[0].resources}\'',
'kubectl get quota -n limited','kubectl describe ns limited',
'kubectl create deploy big --image=nginx --replicas=1','kubectl set resources deploy big --requests=cpu=64','kubectl get deploy big',
'kubectl create deploy keep --image=nginx --replicas=1','kubectl create pdb keep --selector=app=keep --min-available=1','kubectl describe pdb keep',
'kubectl run lone --image=nginx','kubectl delete deploy big keep','kubectl delete pdb keep',
'kubectl patch svc svc -p \'{"spec":{"type":"NodePort","ports":[{"port":80,"nodePort":30090}]}}\'','kubectl get svc svc',
'kubectl patch deploy web -p \'{"spec":{"selector":{"matchLabels":{"app":"z"}}}}\'',
'kubectl patch deploy web --type=json -p \'[{"op":"remove","path":"/spec/nope"}]\'',
'kubectl patch deploy web -p \'{"spec":{"replicaz":1}}\'',
'kubectl get deploy web -o yaml',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: ds
spec:
  selector:
    matchLabels:
      a: ds
  template:
    metadata:
      labels:
        a: ds
    spec:
      containers:
      - name: c
        image: nginx
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: ss
spec:
  serviceName: ss
  replicas: 2
  selector:
    matchLabels:
      a: ss
  template:
    metadata:
      labels:
        a: ss
    spec:
      containers:
      - name: c
        image: nginx
---
apiVersion: batch/v1
kind: CronJob
metadata:
  name: cj
spec:
  schedule: "*/5 * * * *"
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: Never
          containers:
          - name: c
            image: busybox
            command: ["sh", "-c", "date; sleep 5"]
---
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: zsc
provisioner: rancher.io/local-path
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ing
spec:
  ingressClassName: x
  tls:
  - hosts: [a.b]
    secretName: s
  rules:
  - host: a.b
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: sv
            port:
              number: 80
      - path: /no
        pathType: Exact
        backend:
          service:
            name: none
            port:
              number: 80
---
apiVersion: v1
kind: Service
metadata:
  name: sv
spec:
  selector:
    a: ss
  ports:
  - port: 80
    name: web
  - port: 443
    name: tls
    targetPort: 8443
---
apiVersion: v1
kind: Pod
metadata:
  name: big
spec:
  containers:
  - name: c
    image: busybox
    resources:
      requests:
        cpu: "50"
---
apiVersion: v1
kind: Pod
metadata:
  name: sel
  labels:
    b: x
  annotations:
    note: hi there
spec:
  nodeSelector:
    x: z
    w: z
  securityContext:
    runAsUser: 5
    seccompProfile:
      type: RuntimeDefault
  tolerations:
  - key: k
    operator: Equal
    value: v
    effect: NoSchedule
  - key: z
    operator: Exists
  initContainers:
  - name: i
    image: busybox
    args: ["a", "b"]
  containers:
  - name: c
    image: busybox
    ports:
    - containerPort: 80
      name: aa
    - containerPort: 81
    envFrom:
    - secretRef:
        name: zz
    - configMapRef:
        name: zc
        optional: true
      prefix: P_
    env:
    - name: M
      valueFrom:
        fieldRef:
          fieldPath: status.podIP
    - name: S
      valueFrom:
        secretKeyRef:
          name: a
          key: b
    startupProbe:
      exec:
        command: [ls, /tmp]
    livenessProbe:
      httpGet:
        path: /x
        port: aa
        scheme: HTTPS
      initialDelaySeconds: 3
    volumeMounts:
    - name: s
      mountPath: /s
      subPath: q
      readOnly: true
    - name: e
      mountPath: /e
  volumes:
  - name: s
    secret:
      secretName: ss
      optional: true
      defaultMode: 0400
  - name: e
    emptyDir:
      medium: Memory
      sizeLimit: 1Gi
  - name: hp
    hostPath:
      path: /p
      type: Directory
EOF`,
'kubectl get ds,sts,cj,sc zsc -o wide','kubectl get ds ds','kubectl get sts ss','kubectl get cj cj','kubectl get sc zsc','kubectl get ing ing',
'kubectl describe ds ds','kubectl describe sts ss','kubectl describe cj cj','kubectl describe sc zsc','kubectl describe ing ing','kubectl describe svc sv',
'kubectl describe pod big','kubectl describe pod sel','kubectl get pod sel -o yaml','kubectl get pod big sel',
'kubectl get ds ds -o yaml','kubectl get sts ss -o yaml','kubectl get cj cj -o yaml',
'kubectl rollout status sts/ss','kubectl rollout status ds/ds',
'kubectl create job jj --from=cronjob/cj','kubectl get job jj -o yaml',
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: ConfigMap
metadata:
  name: bools
data:
  a: yes
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: ConfigMap
metadata:
  name: bools
  labels:
    on: "1"
    a: 5
data:
  a: "yes"
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: ConfigMap
metadata:
  name: tab
data:
	a: b
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: ConfigMap
metadata:
  name: dup
data:
  a: b
  a: c
EOF`,
String.raw`cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: ConfigMap
metadata:
 name: indent
  labels:
    a: b
EOF`,
'kubectl label ns default pod-security.kubernetes.io/warn=restricted','kubectl create deploy warned --image=nginx','kubectl run warned --image=nginx','kubectl label ns default pod-security.kubernetes.io/warn-',
'kubectl label ns default pod-security.kubernetes.io/enforce=bogus',
'kubectl delete pod warned','kubectl delete deploy warned','kubectl delete ds,sts,cj,ing,svc,job ds ss cj ing sv jj','kubectl delete pod big sel','kubectl delete sc zsc -n default',
'kubectl create sa builder',
'kubectl delete ns secure limited','kubectl delete svc svc','kubectl delete deploy web','kubectl delete pod lone','kubectl delete cm app',
];

/** Nomes gerados, idades, IPs, portas sorteadas e versões mudam a cada execução. Os espaços da tabela também. */
export function normalize(text, cmd = '') {
  const yaml = /-o (yaml|json)\b/.test(cmd);
  let raw = String(text).replace(/\r/g, '');
  // O status de um pod real vem do KWOK, que não roda containers: do pod, só o que o API server escreve é comparado.
  if (yaml && /^kind: Pod$/m.test(raw)) raw = raw.split(/^status:/m)[0];
  // Ao recusar uma mudança, o servidor mostra também o diff das estruturas internas dele.
  raw = raw.split(/^@@ /m)[0].replace(/^Resource quotas.*$/m, '');
  // A ordem das condições depende de qual mudou por último.
  raw = raw.replace(/^( *(?:Available|Progressing) .*\n){2}/gm, m => m.split('\n').filter(Boolean).sort().join('\n') + '\n');
  return raw
    .replace(/kube-api-access-\w+/g, 'kube-api-access-X').replace(/nodeName: node-\d/g, 'nodeName: node-N').replace(/(\w+Revision: \w+)-\w+/g, '$1-X').replace(/ \(x\d+ over \w+\)/g, '').replace(/\w{3}, \d\d \w{3} \d{4} [\d:]+ [+-]\d{4}/g, 'TIME').replace(/\d{4}-\d\d-\d\d [\d:]{8} [+-]\d{4} \S+/g, 'TIME')
    .replace(/\b([a-z]+)-[a-z0-9]{5}(?=\s|$)/gm, (m, n) => ['ds', 'jj', 'sv', 'ss'].includes(n) ? n + '-X' : m).replace(/controller-uid[=:]\s*\S+/g, 'controller-uid=UID')
    .replace(/\b([a-z0-9]+)-[a-z0-9]{8,10}-[a-z0-9]{5}\b/g, '$1-RS-POD')
    .replace(/\b(web|api|two)-(?=[a-z0-9]{8,10}\b)[a-z0-9]*\d?[a-z0-9]*\b/g, '$1-RS')
    .replace(/pod-template-hash=\w+/g, 'pod-template-hash=RS')
    .replace(/\b\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ\b/g, 'TIME')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, 'UID')
    .replace(/resourceVersion: "\d+"/g, 'resourceVersion: "N"')
    .replace(/\b10\.\d+\.\d+\.\d+\b/g, 'IP').replace(/v1\.37\.\d+\S*|kwok-v0\.8\.0/g, 'V')
    .replace(/(?<=\s)\d+[smhd](\d+[smh])?(?=\s|$)/g, 'AGE')
    .split('\n').map(l => (yaml ? l : l.replace(/\t| {2,}/g, '  ')).trimEnd()).join('\n').trim();
}

/** Corefiles para comparar com o CoreDNS: o do kubeadm, uma linha a menos por vez, uma palavra errada por vez e formatos raros. */
export function corefiles(ok) {
  const rows = ok.split('\n'), each = f => rows.slice(0, -1).map((_, i) => f(i).join('\n'));
  return [ok, ...each(i => rows.filter((_, k) => k !== i)), ...each(i => rows.map((x, k) => k === i ? x.replace(/([a-z])([a-z_]*)/, '$1x$2') : x)),
    ok + ok.replace('kubernetes', 'kubernets').replace('.:53', 'x:53'), '# nada\n' + ok];
}
