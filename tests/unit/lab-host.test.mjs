// O lado do node, o Helm e o Kustomize do laboratório (ADR-044), comparados com respostas gravadas dos programas reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadSite } from '../tools/load.mjs';
import { HELM, KUSTOMIZE, normalizeHelm } from '../tools/host-corpus.mjs';

const w = loadSite(['js/term/jsonpath.js', 'js/term/query.js', 'js/term/shell.js', 'assets/vendor/js-yaml/js-yaml.umd.min.js',
  'data/lab/schema.js', 'data/lab/help.js', 'data/lab/host.js', 'data/lab/tasks.js', 'data/lab/index.js', 'js/lab/cluster.js', 'js/lab/kubectl.js',
  'js/lab/kustomize.js', 'js/lab/host.js', 'js/lab/helm.js', 'assets/vendor/re2js/index.umd.js','js/lab/session.js']);
const LAB = w.K8SLAB, official = JSON.parse(readFileSync(new URL('./lab-host-official.json', import.meta.url), 'utf8'));
const start = task => LAB.session({ lang: 'en', task });
const run = (s, ...lines) => lines.map(l => { const r = s.exec(l); assert.ok(!r.err, `${l}\n${r.txt}`); return r.txt; }).at(-1);
const API = '/etc/kubernetes/manifests/kube-apiserver.yaml', ETC = '/etc/kubernetes/pki/etcd/';
const CERTS = `--endpoints=https://127.0.0.1:2379 --cacert=${ETC}ca.crt --cert=${ETC}server.crt --key=${ETC}server.key`;

test(`helm: mesma resposta do Helm ${official.helmVersion} com os mesmos charts`, () => {
  assert.deepEqual(official.helm.map(x => x[0]), [...HELM], 'grave de novo: docs/lab-references.md');
  const s = start(), wrong = [];
  for (const [cmd, out, code] of official.helm) {
    const r = s.exec(cmd.replace('URL', LAB.charts));
    if (normalizeHelm(r.txt) !== out || !!r.err !== !!code) wrong.push({ cmd, real: out, lab: normalizeHelm(r.txt) });
  }
  assert.deepEqual(wrong, []);
});

test(`kustomize: mesma saída do kubectl ${official.kubectlVersion}, com nomes, ordem e hash`, () => {
  const s = start(), { files, builds } = official.kustomize;
  for (const [f, text] of Object.entries(files)) { run(s, 'mkdir -p /root/kz/' + f.split('/').slice(0, -1).join('/')); s.env.put('/root/kz/' + f, text); }
  run(s, 'cd /root/kz');
  assert.deepEqual(builds.map(b => b[0]), [...KUSTOMIZE]);
  for (const [dir, out, code] of builds) {
    const r = s.exec('kubectl kustomize ' + dir);
    assert.equal(r.txt.trim(), out, dir);
    assert.equal(!!r.err, !!code, dir);
  }
  run(s, 'k create ns prod', 'k apply -k prod');
  assert.match(run(s, 'k get -k prod'), /deployment\.apps\/prod-web-v1/);
  run(s, 'k delete -k prod');
  assert.match(s.exec('k apply -k prod -f base/svc.yaml').txt, /only one of -f or -k/);
});

test('API server: um manifesto ruim derruba o cluster e o log tem a frase do programa real', () => {
  const s = start();
  run(s, 'ssh controlplane', `cp ${API} /root/ok.yaml`);
  for (const [flag, file, message] of official.errors) {
    s.env.put('/etc/kubernetes/pki/lab-test.yaml', file);
    const name = flag.split('=')[0];
    run(s, `sed '/    - ${name}=/d' /root/ok.yaml > /root/b.yaml`, `sed 's#^    - --advertise-address=.*#&\\n    - ${flag}#' /root/b.yaml > ${API}`);
    assert.match(s.exec('kubectl get nodes').txt, /was refused - did you specify the right host or port/, flag);
    const id = run(s, 'crictl ps -a --name kube-apiserver').split('\n')[1].split(' ')[0], log = run(s, 'crictl logs ' + id);
    assert.ok(log.includes(message.startsWith('Error:') ? message : JSON.stringify(message)), `${flag}\n${log}`);
  }
  run(s, `cp /root/ok.yaml ${API}`);
  assert.match(run(s, 'kubectl get nodes'), /controlplane +Ready/);
});

test('etcd: sem certificado não há backup; restaurar troca o estado do cluster', () => {
  const s = start();
  run(s, 'k create cm before --from-literal=a=b', 'ssh controlplane');
  assert.match(s.exec('etcdctl snapshot save /opt/a.db').txt, /hangs here/);
  assert.match(s.exec(`etcdctl --cacert=${ETC}ca.crt --cert=${ETC}server.crt --key=${ETC}peer.key member list`).txt, /private key does not match public key/);
  assert.match(s.exec(`etcdctl --cacert=/etc/kubernetes/pki/ca.crt --cert=${ETC}server.crt --key=${ETC}server.key member list`).txt, /context deadline exceeded/);
  assert.match(run(s, `ETCDCTL_API=3 etcdctl ${CERTS} snapshot save /opt/a.db`), /Snapshot saved at \/opt\/a\.db\nServer version 3\.7\.0$/);
  run(s, 'k create cm after', 'etcdutl snapshot restore /opt/a.db --data-dir /var/lib/new');
  assert.match(s.exec('etcdutl snapshot restore /opt/a.db --data-dir /var/lib/new').txt, /not empty or could not be read/);
  run(s, "sed -i 's#path: /var/lib/etcd$#path: /var/lib/new#' /etc/kubernetes/manifests/etcd.yaml");
  assert.match(run(s, 'k get cm'), /before/);
  assert.doesNotMatch(run(s, 'k get cm'), /after/);
  // Voltar ao diretório antigo traz de volta o que foi criado depois do backup.
  run(s, "sed -i 's#path: /var/lib/new$#path: /var/lib/etcd#' /etc/kubernetes/manifests/etcd.yaml");
  assert.match(run(s, 'k get cm'), /after/);
});

test('etcd: um Secret só fica cifrado quando é gravado com a criptografia ligada', () => {
  const s = start(LAB.tasks.find(t => t.id === 'encrypt-secrets')), get = `etcdctl ${CERTS} get /registry/secrets/vault2/db`;
  for (const line of LAB.tasks.find(t => t.id === 'encrypt-secrets').solve.slice(0, -1)) run(s, line);
  run(s, 'ssh controlplane');
  assert.match(run(s, get), /user app/);
  run(s, 'kubectl get secret db -n vault2 -o json | kubectl replace -f -');
  assert.match(run(s, get), /k8s:enc:aescbc:v1:key1:/);
  assert.equal(run(s, "kubectl get secret db -n vault2 -o jsonpath='{.data.user}' | base64 -d"), 'app');
});

test('scheduler e controller-manager fora do ar: Pods sem node, Deployments sem Pods', () => {
  const s = start();
  run(s, 'ssh controlplane', 'mv /etc/kubernetes/manifests/kube-scheduler.yaml /root/', 'k run a --image=nginx');
  assert.match(run(s, 'k get pod a'), /Pending/);
  assert.match(run(s, 'k describe pod a'), /Events: +<none>/);
  run(s, 'mv /root/kube-scheduler.yaml /etc/kubernetes/manifests/');
  assert.match(run(s, 'k get pod a'), /Running/);
  run(s, 'mv /etc/kubernetes/manifests/kube-controller-manager.yaml /root/', 'k create deployment b --image=nginx');
  assert.match(run(s, 'k get deploy b'), /0\/1 +0 +0/);
});

test('kubeadm: a versão do pacote decide, e a pergunta espera a resposta', () => {
  const s = start({ checks: [], world: (C, env, H) => H.old('v1.36.0') });
  run(s, 'ssh controlplane');
  assert.match(s.exec('kubeadm upgrade apply v1.37.4').txt, /at least one minor release higher than the kubeadm minor release \(37 > 36\)/);
  assert.match(s.exec('apt-get install -y kubeadm=1.37.4-1.1').txt, /Held packages were changed/);
  run(s, 'apt-mark unhold kubeadm', "apt-get install -y kubeadm='1.37.4-*'");
  assert.match(run(s, 'kubeadm upgrade plan'), /kube-apiserver +controlplane +v1\.36\.0 +v1\.37\.4/);
  assert.match(run(s, 'kubeadm upgrade apply v1.37.4'), /\[y\/N\]: $/);
  assert.match(s.exec('n').txt, /won't proceed/);
  assert.match(run(s, 'k version'), /Server Version: v1\.36\.0/);
  run(s, 'kubeadm upgrade apply v1.37.4');
  assert.match(run(s, 'y'), /SUCCESS! A control plane node of your cluster was upgraded to "v1\.37\.4"/);
  assert.match(run(s, 'k version'), /Server Version: v1\.37\.4/);
  assert.match(run(s, 'k get node controlplane'), /v1\.36\.0/);
});

test('auditoria: a política decide o nível e o log cresce com os pedidos', () => {
  const t = LAB.tasks.find(x => x.id === 'audit-log'), s = start(t);
  for (const line of t.solve) run(s, line);
  run(s, 'k run p --image=nginx -n billing', 'k get secrets -A', 'k get nodes', 'ssh controlplane');
  const log = run(s, 'cat /var/log/kubernetes/audit/audit.log').split('\n').map(l => JSON.parse(l));
  assert.deepEqual(log.map(e => [e.level, e.verb, e.objectRef.resource]), [['RequestResponse', 'create', 'pods'], ['Metadata', 'list', 'secrets']]);
});

test('cada node tem os seus arquivos do Kubernetes, e /opt é o mesmo em todos', () => {
  const s = start();
  assert.ok(s.exec('ls /etc/kubernetes/manifests').err);
  run(s, 'ssh node-1');
  assert.ok(s.exec('cat ' + API).err);
  run(s, 'echo hi > /opt/x', 'cat /var/lib/kubelet/config.yaml', 'exit', 'ssh controlplane');
  assert.equal(run(s, 'cat /opt/x'), 'hi');
  run(s, 'ls /etc/kubernetes/manifests');
});

test('sha256sum e sed iguais aos do sistema', () => {
  const s = start(), text = 'a: 1\nb: 2\nc: 3\n  volumes:\nx\n';
  s.env.put('/tmp/t', text);
  assert.equal(run(s, 'sha256sum /tmp/t'), createHash('sha256').update(text).digest('hex') + '  /tmp/t');
  for (const args of [['s/1/9/'], ['-n', '2,3p'], ['/b/d'], ['/a/,/c/s/: /=/'], ['s#^  volumes:$#&\\n  - x: 1#'], ['-E', 's/([a-z]): ([0-9])/\\2 \\1/'],
    ['-e', 's/a/b/g', '-e', '$d'], ['2a\\  new line'], ['2i top'], ['s/a/x/;s/b/y/'], ['/b/!d'], ['3,$d'], ['2c\\  hey'], ['-n', 's/a/z/p']]) {
    // O sed do macOS exige uma quebra de linha após a barra em a, i e c.
    const portable = args.map(a => a.replace(/^([0-9]+[aic])(?:\\| )/, '$1\\\n'));
    assert.equal(run(s, 'sed ' + args.map(a => `'${a}'`).join(' ') + ' /tmp/t'), execFileSync('sed', portable, { input: text, encoding: 'utf8' }).replace(/\n$/, ''), args.join(' '));
  }
  run(s, "sed -i 's/a/z/' /tmp/t");
  assert.match(run(s, 'cat /tmp/t'), /^z: 1/);
});

test('padrões que poderiam travar a página são recusados, e os curingas não usam expressão regular', () => {
  const s = start();
  s.env.put('/tmp/t', 'a'.repeat(40) + 'b');
  assert.match(s.exec("sed -E 's/(a+)+$/x/' /tmp/t").txt, /too nested/);
  assert.equal(LAB.wild('*a*a*a*a*a*a*c', 'a'.repeat(5000)), false);
  for (const [p, t, ok] of [['1.37.4-*', '1.37.4-1.1', true], ['1.37.4-*', '1x37.4-1.1', false], ['?b*', 'abc', true], ['', '', true], ['*', '', true], ['a', 'ab', false]]) assert.equal(LAB.wild(p, t), ok, p);
});

test('curingas, grep em vários arquivos e $(comando)', () => {
  const s = start();
  run(s, 'ssh controlplane', 'mkdir -p /root/a/b', 'cp /etc/kubernetes/manifests/*.yaml /root/a/b/');
  assert.equal(run(s, 'ls /root/a/b/kube-*.yaml').split(/\s+/).length, 3);
  assert.equal(run(s, 'grep image: /root/a/b/*.yaml').split('\n').length, 4);
  assert.match(run(s, 'grep -r secure-port /root/a'), /^\/root\/a\/b\/kube-apiserver\.yaml: +- --secure-port=6443$/);
  assert.equal(run(s, 'grep -rl secure-port /root/a'), '/root/a/b/kube-apiserver.yaml');
  assert.equal(run(s, 'echo *.none "*.yaml"'), '*.none *.yaml');
  assert.equal(run(s, "echo $(kubectl get node controlplane -o jsonpath='{.metadata.name}')-ok"), 'controlplane-ok');
});

test('kubectl create token, create secret tls e auth can-i --list', () => {
  const s = start(), pem = (a, b) => `-----BEGIN ${a}-----\n${b}\n-----END ${a}-----\n`;
  run(s, 'k create sa bot', 'k create role r --verb=list,get --resource=pods,deployments.apps', 'k create rolebinding r --role=r --serviceaccount=default:bot');
  const claims = JSON.parse(Buffer.from(run(s, 'k create token bot --duration=2h').split('.')[1], 'base64url'));
  assert.equal(claims.sub, 'system:serviceaccount:default:bot');
  assert.equal(claims.exp - claims.iat, 7200);
  assert.match(s.exec('k create token bot --duration=1m').txt, /may not specify a duration less than 10 minutes/);
  assert.match(run(s, 'k auth can-i --list --as=system:serviceaccount:default:bot'), /\npods +\[\] +\[\] +\[list get\]\n(.*\n)*/);
  s.env.put('/tmp/c', pem('CERTIFICATE', 'YQ==')); s.env.put('/tmp/k', pem('EC PRIVATE ' + 'KEY', 'YQ=='));
  run(s, 'k create secret tls web --cert=/tmp/c --key=/tmp/k');
  assert.match(run(s, 'k get secret web'), /kubernetes\.io\/tls +2/);
  assert.match(s.exec('k create secret tls x --cert=/tmp/nope --key=/tmp/k').txt, /Cannot read file \/tmp\/nope/);
});

test('o índice das tarefas está em dia', () => {
  execFileSync(process.execPath, ['scripts/gen-lab-index.mjs', '--check'], { cwd: new URL('../..', import.meta.url).pathname });
  assert.equal(Object.keys(w.K8SLABTASKS).length, LAB.tasks.length);
});

test('ADR-077 · filtros RE2 preservam capturas, campos e pipelines', () => {
  const s = start();
  s.env.put('/tmp/labels', 'APP::web\napp::api\n');
  assert.equal(run(s, "grep -io 'app' /tmp/labels"), 'APP\napp');
  assert.equal(run(s, "cat /tmp/labels | awk -F '::' '/^app/ {print $2}'"), 'api');
  assert.equal(run(s, "sed -E 's/([a-z]+)::/\\1=/gi' /tmp/labels"), 'APP=web\napp=api');
  assert.equal(run(s, "grep -F '::' /tmp/labels | sed -n '2p'"), 'app::api');
});

test('ADR-077 · falha do filtro preserva os arquivos e a sessão', () => {
  const s = start();
  s.env.put('/tmp/first', 'web');
  s.env.put('/tmp/second', 'a'.repeat(3000));
  assert.match(s.exec("sed -i 's/a/" + 'b'.repeat(100) + "/g;s/web/api/' /tmp/first /tmp/second").txt, /limit reached/);
  assert.equal(run(s, 'cat /tmp/first'), 'web');
  assert.equal(run(s, 'cat /tmp/second'), 'a'.repeat(3000));
  assert.match(s.exec("grep -E '" + 'a'.repeat(301) + "' /tmp/first").txt, /limit reached/);
  assert.match(s.exec("awk '/[/ {print $1}' /tmp/first").txt, /Invalid regular expression/);
  assert.match(s.exec("sed -E 's/(?=web)/x/' /tmp/first").txt, /unsupported syntax/);
  assert.equal(run(s, "grep web /tmp/first"), 'web');
});
