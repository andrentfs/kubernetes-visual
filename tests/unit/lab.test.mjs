// Laboratório prático (ADR-043): o simulador responde como o kubectl real, e toda tarefa tem solução e correção que funcionam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSite, ROOT } from '../tools/load.mjs';
import { CORPUS, MANIFESTS, corefiles, normalize } from '../tools/lab-corpus.mjs';

const FILES = ['js/term/jsonpath.js', 'js/term/query.js', 'js/term/shell.js', 'assets/vendor/js-yaml/js-yaml.umd.min.js', 'data/lab/schema.js', 'data/lab/explain.js', 'data/lab/help.js','data/lab/host.js',
  'data/lab/tasks.js', 'js/lab/cluster.js', 'js/lab/kubectl.js', 'js/lab/kustomize.js', 'js/lab/host.js', 'js/lab/helm.js', 'js/lab/session.js', 'js/lab/vim.js', 'js/lab/ui.js'];
const w = loadSite(['i18n/labels.js', 'i18n/pt.js', 'i18n/en.js', 'data/certs.js', ...FILES]), LAB = w.K8SLAB;
const official = JSON.parse(readFileSync(ROOT + '/tests/unit/lab-official.json', 'utf8'));
const TASKS = [...LAB.tasks], plain = x => JSON.parse(JSON.stringify(x));

for (const [name, list, source] of [['comandos', official.commands, CORPUS], ['manifestos', official.manifests, MANIFESTS]])
  test(`laboratório · ${name}: mesma resposta do kubectl ${official.version}`, () => {
    assert.deepEqual(list.map(x => x[0]), [...source], 'grave de novo: docs/lab-references.md');
    const s = LAB.session(), wrong = [];
    for (const [cmd, out, code] of list) {
      const r = s.exec(cmd);
      if (normalize(r.txt, cmd) !== out || !!r.err !== !!code) wrong.push({ cmd, real: out, lab: normalize(r.txt, cmd) });
    }
    assert.deepEqual(wrong, []);
  });

test('laboratório · toda tarefa começa sem pontos e a solução cumpre todos os critérios', () => {
  assert.ok(TASKS.length >= 40);
  for (const t of TASKS) {
    const s = LAB.session({ task: t });
    assert.deepEqual(plain(s.setup.filter(x => x.err)), [], t.id + ' preparação');
    assert.equal(s.grade().score, 0, t.id + ' dá pontos sem resposta');
    for (const line of t.solve) { const r = s.exec(line); assert.ok(!r.err, `${t.id}: ${line}\n${r.txt}`); }
    assert.deepEqual(plain(s.grade().list.map(x => x.ok)), [...t.checks].map(() => true), t.id);
  }
});

test('laboratório · textos nos dois idiomas e competências que existem no currículo', () => {
  assert.equal(new Set(TASKS.map(t => t.id)).size, TASKS.length);
  const lessons = new Set(Object.keys(w.TXT.pt.les)), marks = s => (s.match(/`[^`]+`/g) || []).sort();
  for (const t of TASKS) {
    assert.match(t.id, /^[a-z][a-z-]+$/);
    assert.deepEqual(marks(t.en), marks(t.pt), t.id + ': os valores do enunciado diferem entre os idiomas');
    for (const pair of [t.title, t.hint, ...t.checks]) assert.ok(pair[0] && pair[1] && pair[0] !== pair[1], t.id);
    assert.ok(lessons.has(t.lesson), t.id + ' → ' + t.lesson);
    assert.match(t.docs, /^https:\/\/(kubernetes\.io|helm\.sh)\/docs\//);
    for (const [cert, at] of Object.entries(t.at)) {
      const [d, c] = at.split('-');
      assert.ok(w.CERTS[cert].comp[d]?.some(x => x[0] === c), `${t.id}: ${cert} ${at}`);
    }
  }
});

test('laboratório · a prova cobre todos os domínios, com os pesos do currículo', () => {
  for (const cert of ['cka', 'ckad', 'cks']) for (let i = 0; i < 20; i++) {
    const ids = [...w.LABUI.draw(cert)], sum = {};
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.length >= 14 && ids.length <= 16, cert + ' ' + ids.length);
    for (const [id, n] of Object.entries(w.LABUI.weights(cert, ids))) { const d = TASKS.find(t => t.id === id).at[cert].split('-')[0]; sum[d] = (sum[d] || 0) + n; }
    for (const [d, n] of w.CERTS[cert].weights) assert.ok(Math.abs(sum[d] - n) < 1e-6, `${cert} ${d}: ${sum[d]}`);
  }
});

test('laboratório · refazer os mesmos comandos dá o mesmo cluster', () => {
  const run = () => { const s = LAB.session({ seed: 'x', now: () => 1.8e12 }); s.exec('kubectl create deployment a --image=nginx --replicas=3'); s.exec('kubectl set image deploy/a nginx=nginx:1.28'); return s.exec('kubectl get pods -A -o yaml').txt; };
  assert.equal(run(), run());
});

test('laboratório · linha de comando: variáveis, &&, pipes, heredoc e filtros', () => {
  const s = LAB.session(), out = c => s.exec(c).txt;
  out('export do="--dry-run=client -o yaml"');
  assert.match(out('k run p --image=nginx $do'), /^apiVersion: v1\nkind: Pod/);
  assert.equal(out("k get nodes --no-headers | awk '{print $1}' | grep -v control | sort -r | head -1"), 'node-2');
  assert.equal(out('echo -n admin | base64'), 'YWRtaW4=');
  assert.equal(out('echo YWRtaW4= | base64 -d'), 'admin');
  assert.equal(out('k get ns nope && echo sim'), s.exec('k get ns nope').txt);
  assert.equal(out('k get ns nope || echo não').split('\n').at(-1), 'não');
  assert.match(out('cat <<EOF | k apply -f -\napiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: h\ndata:\n  mode: 0400\nEOF'), /cannot unmarshal|unmarshal/);
  assert.equal(w.LABUI.unfinished('cat <<EOF\na'), true);
  assert.equal(w.LABUI.unfinished('cat <<EOF\na\nEOF'), false);
  assert.equal(w.LABUI.unfinished("echo 'a"), true);
  assert.deepEqual(plain(w.LABUI.suggest(s, 'k get po')), ['poddisruptionbudgets', 'pods']);
  assert.deepEqual(plain(w.LABUI.suggest(s, 'k drain node-')), ['node-1', 'node-2']);
});

test('laboratório · NetworkPolicy e RBAC decidem o que passa', () => {
  const t = TASKS.find(x => x.id === 'netpol-db'), s = LAB.session({ task: t });
  // Um só item em from com os dois seletores exige as duas coisas: é o erro mais comum da tarefa.
  s.exec(t.solve[0].replace('    - namespaceSelector', '      namespaceSelector'));
  assert.ok(s.grade().score < 1);
  assert.equal(s.exec('k auth can-i get pods --as=ana').txt, 'no');
});

test('laboratório · o que não é simulado avisa em vez de inventar', () => {
  const s = LAB.session({ lang: 'en' });
  for (const c of ['kubectl port-forward pod/x 80', 'kubectl debug node/node-1 -it', 'helm lint .', 'helm push x y']) assert.match(s.exec(c).txt, /not simulated/i, c);
});

test('laboratório · patch JSON não alcança o protótipo dos objetos', () => {
  const s = LAB.session();
  s.exec('kubectl create deployment a --image=nginx');
  for (const path of ['/__proto__/hit', '/metadata/constructor/prototype/hit']) {
    const r = s.exec(`kubectl patch deployment a --type=json -p '[{"op":"add","path":"${path}","value":"x"}]'`);
    assert.ok(r.err, path);
  }
  assert.equal(s.exec('kubectl get deployment a -o json').txt.includes('"hit"'), false);
  assert.equal(s.K.ctx.hit, undefined);
  assert.equal(s.exec(`kubectl patch deployment a --type=json -p '[{"op":"replace","path":"/spec/replicas","value":2}]'`).txt, 'deployment.apps/a patched');
});

test('laboratório · --help mostra a ajuda do kubectl para todo comando e subcomando', () => {
  const s = LAB.session(), keys = Object.keys(LAB.help.commands), out = c => s.exec(c).txt;
  assert.ok(keys.length >= 110);
  for (const v of s.K.verbs) assert.ok(keys.includes(v), v);
  assert.match(out('k create clusterrole --help'), /^Create a cluster role\.\n\nExamples:[\s\S]*--resource=\[\][\s\S]*Usage:\n  kubectl create clusterrole NAME --verb=verb/);
  for (const [a, b] of [['k create sa -h', 'k create serviceaccount --help'], ['k help create cm', 'k create configmap --help'], ['k top po --help', 'k top pod --help'], ['k create role x --verb=get --help', 'k create role --help']]) assert.equal(out(a), out(b), a);
  assert.match(out('k'), /^kubectl controls the Kubernetes cluster manager/);
  assert.match(out('k create role --help | grep -A1 Usage'), /kubectl create role NAME/);
  // Depois de --, a opção é do container.
  assert.equal(out('k run x --image=nginx -- app --help'), 'pod/x created');
  assert.equal(out('k create role x --blah=1'), "error: unknown flag: --blah\nSee 'kubectl create role --help' for usage.");
  assert.match(out('k create clusterrole x --aggregation-rule=a'), /não simula|not simulated/i);
  assert.ok([...w.LABUI.suggest(s, 'k create clusterrole --res')].includes('--resource-name='));
});

test(`laboratório · explain: mesma página do kubectl ${official.version}`, () => {
  const s = LAB.session();
  for (const [path, text] of official.explain) assert.equal(s.exec('kubectl explain ' + path).txt.trimEnd(), text, path);
});

test('laboratório · endpoints, set subject e tipos conhecidos respondem como o kubectl real', () => {
  const s = LAB.session(), out = c => s.exec(c).txt;
  for (const c of ['create ns e', 'create deploy web --image=nginx --replicas=2 -n e', 'expose deploy web --port=80 -n e', 'create svc clusterip lost --tcp=80 -n e', 'create svc clusterip head --clusterip=None -n e']) assert.ok(!s.exec('kubectl ' + c).err, c);
  const ips = [...s.C.list('Pod', 'e')].map(p => p.status.podIP);
  assert.equal(out('k get ep -n e').replace(/ +/g, ' ').replace(/ \d+s/g, ' AGE'), `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice\nNAME ENDPOINTS AGE\nhead <none> AGE\nlost <none> AGE\nweb ${ips.map(i => i + ':80').join(',')} AGE`);
  assert.match(out('k describe ep web -n e'), /Subsets:\n  Addresses: +[\d.,]+\n  NotReadyAddresses:  <none>\n  Ports:\n    Name     Port  Protocol\n    ----     ----  --------\n    <unset>  80    TCP\n\nEvents:  <none>/);
  out('k delete svc web -n e');
  assert.doesNotMatch(out('k get ep -n e'), /web/);
  out('k create rolebinding b --clusterrole=view --user=u');
  assert.equal(out('k set subject rolebinding b --serviceaccount=e:s --group=g'), 'rolebinding.rbac.authorization.k8s.io/b subjects updated');
  assert.equal(out('k auth can-i list pods --as=system:serviceaccount:e:s'), 'yes');
  assert.match(out('k create clusterrole r --verb=get --resource=csr --dry-run=client -o yaml'), /certificates\.k8s\.io\n  resources:\n  - certificatesigningrequests/);
  assert.match(out('k get rc'), /não simula|not simulated/i);
});

test('laboratório · IPs de pod válidos e sem repetição, mesmo depois de muitos', () => {
  const s = LAB.session(), ips = () => [...s.C.list('Pod')].filter(p => !p.spec.hostNetwork && p.status.podIP).map(p => p.status.podIP);
  s.exec('kubectl create deployment a --image=nginx --replicas=20');
  for (let i = 0; i < 16; i++) s.exec('kubectl rollout restart deployment a');
  assert.ok(ips().length >= 20);
  assert.equal(new Set(ips()).size, ips().length);
  for (const ip of ips()) { assert.match(ip, /^10\.244\.[12]\.\d+$/); assert.ok(+ip.split('.')[3] <= 254, ip); }
});

test('laboratório · nenhum exemplo da ajuda oficial derruba o terminal', () => {
  const s = LAB.session(), { commands, parts } = LAB.help;
  let n = 0;
  for (const ids of Object.values(commands)) for (const line of ids.map(i => parts[i]).join('\n').split('\n').map(l => l.trim()).filter(l => /^kubectl /.test(l))) { n++; assert.doesNotThrow(() => s.exec(line), line); }
  assert.ok(n > 300);
});

test('laboratório · Corefile: mesmo erro do CoreDNS real', () => {
  const { base, errors, version } = JSON.parse(readFileSync(ROOT + '/tests/unit/lab-corefile-official.json', 'utf8')), files = corefiles(base);
  assert.equal(files.length, errors.length, 'grave de novo: docs/lab-references.md');
  files.forEach((text, i) => assert.equal(LAB.corefile(text).error || null, errors[i], `CoreDNS ${version}, arquivo ${i}`));
});

test('laboratório · DNS: sem CoreDNS nenhum nome resolve; o IP continua respondendo', () => {
  const s = LAB.session(), out = c => s.exec(c).txt, cm = 'kubectl get cm coredns -n kube-system -o yaml', put = (a, b) => out(`${cm} | sed 's/${a}/${b}/' | kubectl replace -f -`);
  out('kubectl create deployment web --image=nginx:1.27'); out('kubectl expose deployment web --port=80');
  out('kubectl run c --image=busybox:1.36 -- sleep infinity');
  const ask = n => out(`kubectl exec c -- nslookup ${n}`), ip = out("kubectl get svc web -o jsonpath='{.spec.clusterIP}'");
  assert.match(ask('web'), /Name:\tweb\.default\.svc\.cluster\.local/);
  // Quem já rodava recusa o arquivo ruim e segue com o anterior.
  put('    cache', '    cahce');
  assert.match(out('kubectl logs -n kube-system deploy/coredns'), /plugin\/reload: Corefile changed but reload failed.*Corefile:16 - Error during parsing: Unknown directive 'cahce'/);
  assert.match(ask('web'), /Name:/);
  // Quem nasce com o arquivo ruim não sobe.
  out('kubectl delete pod -n kube-system -l k8s-app=kube-dns');
  assert.match(out('kubectl get pods -n kube-system -l k8s-app=kube-dns'), /0\/1 +CrashLoopBackOff/);
  assert.match(ask('web'), /^;; connection timed out; no servers could be reached/);
  assert.match(out('kubectl exec c -- wget -qO- web'), /bad address 'web'/);
  assert.match(out(`kubectl exec c -- wget -qO- ${ip}`), /Welcome to nginx/);
  put('cahce', 'cache');
  assert.match(ask('web'), /Name:/);
  assert.match(out('kubectl get pods -n kube-system -l k8s-app=kube-dns'), /1\/1 +Running +[1-9]/);
  // Sem a zona do cluster, o servidor responde que o nome não existe.
  put('kubernetes cluster.local', 'kubernetes outro.local'); out('kubectl rollout restart deploy coredns -n kube-system');
  assert.match(ask('web'), /NXDOMAIN/);
  out('kubectl scale deploy coredns -n kube-system --replicas=0');
  assert.match(ask('web'), /no servers could be reached/);
});

test('laboratório · share-node: a faixa é a do enunciado, e pedir demais deixa réplicas sem node', () => {
  const task = TASKS.find(t => t.id === 'share-node'), go = req => { const s = LAB.session({ task }); s.exec(`kubectl set resources deployment render -n studio --requests=${req}`); s.exec('kubectl scale deployment render -n studio --replicas=3'); return plain(s.grade().list.map(x => x.ok)); };
  assert.deepEqual(go('cpu=750m,memory=1600Mi'), [true, true, true, true]);
  assert.deepEqual(go('cpu=100m,memory=1600Mi'), [false, true, true, true]);
  assert.deepEqual(go('cpu=900m,memory=2Gi'), [false, false, false, true]);
  assert.deepEqual(go('cpu=1300m,memory=1600Mi'), [false, true, false, true]);
});
