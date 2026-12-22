// Comandos de Helm e pastas de Kustomize comparados com os programas reais (docs/lab-references.md, ADR-044).
// As respostas gravadas ficam em tests/unit/lab-host-official.json.
export const HELM = `helm repo list
helm search repo web
helm repo add lab URL
helm repo add lab URL
helm repo list
helm repo update
helm repo update nope
helm search repo
helm search repo lab/web --versions
helm search repo cache
helm search repo zzz
helm show values lab/web
helm show chart lab/web --version 1.0.0
helm list
helm install shop lab/web --version 1.0.0 -n store
helm install shop lab/web --version 1.0.0 --set replicaCount=2 -n store --create-namespace
helm install shop lab/web -n store
helm list -n store
helm list -A
helm list -n store -q
helm get values shop -n store
helm get values shop -n store --all
helm get manifest shop -n store
helm upgrade shop lab/web --version 1.1.0 -n store
helm get values shop -n store
helm upgrade shop lab/web --version 1.2.0 --set image.tag=1.28 -n store
helm get values shop -n store
helm history shop -n store
helm rollback shop 1 -n store
helm history shop -n store
helm history shop -n store --max 2
helm rollback shop 9 -n store
helm rollback nope 1 -n store
helm upgrade shop lab/web -n store --reuse-values --set service.type=NodePort
helm get values shop -n store
helm upgrade shop lab/web -n store --reset-values
helm get values shop -n store
helm upgrade nope lab/web -n store
helm upgrade --install extra lab/cache -n store
helm list -n store
helm uninstall extra -n store
helm uninstall extra -n store
helm install a lab/none -n store
helm install a zz/web -n store
helm install a lab/web --version 9.9.9 -n store
helm install a ./nope -n store
helm install lab/web -n store
helm install Bad_Name lab/web -n store
helm install a lab/web extra -n store
helm install a lab/web --set foo -n store
helm install a lab/web -f nope.yaml -n store
helm install a lab/web --bogus
helm install a lab/web -n store --dry-run=client
helm template a lab/web --set service.type=NodePort
helm template a lab/web -s templates/service.yaml
helm list -n store --all
helm list -n store -a
helm history nope -n store
helm status nope
helm get values nope -n store
helm uninstall shop -n store --keep-history
helm history shop -n store
helm list -n store
helm foo
helm repo remove lab
helm repo remove lab`.split('\n');

export const normalizeHelm = t => t.replace(/http:\/\/127\.0\.0\.1:\d+/g, 'https://charts.lab.example').replace(/\w{3} \w{3} [ \d]\d \d\d:\d\d:\d\d \d{4}/g, 'TIME')
  .replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+ [+-]\d{4} \S+/g, 'TIME').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trimEnd()).join('\n').trim();

export const KUSTOMIZE = ['base', 'prod', 'more', 'ov/stage', 'gen', 'bad', 'nope', 'list'];
