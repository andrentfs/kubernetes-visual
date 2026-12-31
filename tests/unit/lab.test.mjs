// Laboratório prático (ADR-043): o simulador responde como o kubectl real, e toda tarefa tem solução e correção que funcionam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSite, ROOT } from '../tools/load.mjs';
import { CORPUS, MANIFESTS, corefiles, normalize } from '../tools/lab-corpus.mjs';

const FILES = ['js/term/jsonpath.js', 'js/term/query.js', 'js/term/shell.js', 'assets/vendor/js-yaml/js-yaml.umd.min.js', 'data/lab/schema.js', 'data/lab/explain.js', 'data/lab/help.js','data/lab/host.js',
  'data/lab/tasks.js', 'js/lab/cluster.js', 'js/lab/kubectl.js', 'js/lab/kustomize.js', 'js/lab/host.js', 'js/lab/helm.js', 'assets/vendor/re2js/index.umd.js','js/lab/session.js', 'js/lab/vim.js', 'js/lab/oncall.js','js/lab/capacity.js', 'js/lab/ui.js'];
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

test('laboratório · variar a prova preserva cotas e competências por domínio', () => {
  for (const cert of ['cka', 'ckad', 'cks']) {
    const draw = previous => [...w.LABUI.draw(cert, () => 0.5, previous)];
    const first = draw(), next = draw(first);
    assert.deepEqual(draw({broken:true}), first);
    assert.equal(new Set(next).size, 16);
    assert.equal(next.length, 16);
    assert.ok(next.some(id => !first.includes(id)));
    for (const [domain, weight] of w.CERTS[cert].weights) {
      const pool = TASKS.filter(x => x.at[cert]?.startsWith(domain + '-'));
      const selected = pool.filter(x => next.includes(x.id));
      const skills = tasks => new Set(tasks.map(x => x.at[cert]));
      assert.ok(selected.length >= Math.min(pool.length, Math.round(weight * 16 / 100)));
      assert.equal(skills(selected).size, Math.min(selected.length, skills(pool).size));
      // Se uma competência se repete, nenhuma variante inédita dela ficou de fora.
      for (const x of selected.filter(x => first.includes(x.id)))
        assert.ok(!pool.some(y => y.at[cert] === x.at[cert] && !first.includes(y.id) && !next.includes(y.id)));
    }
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

test('CRD · corrige o recurso pelo YAML, inclusive tipos e escopo', () => {
  const task = TASKS.find(t => t.id === 'custom-cache'), s = LAB.session({ task });
  const grade = body => {
    assert.ok(!s.exec("cat <<'EOF' > /opt/answers/cache.yaml\n" + body + "\nEOF").err);
    return plain(s.grade().list.map(x => x.ok));
  };
  const answer = 'kind: Cache\nmetadata: {namespace: shop, name: cart}\nspec: {replicas: 3, mode: Persistent}\napiVersion: store.example.com/v1';
  assert.deepEqual(grade(answer), [true, true, true]);
  assert.deepEqual(grade(answer.replace('v1', 'v2')), [false, true, true]);
  assert.deepEqual(grade(answer.replace('shop', 'default')), [true, false, true]);
  for (const wrong of ['"3"', '2', '3, extra: true'])
    assert.deepEqual(grade(answer.replace('3', wrong)), [true, true, false]);
  assert.deepEqual(grade(answer + '\n---\n' + answer), [false, false, false]);
  assert.deepEqual(grade('spec: ['), [false, false, false]);
});

test('Falco · alerta aponta para um Pod da sessão e a correção preserva os demais serviços', () => {
  const task = TASKS.find(t => t.id === 'falco-alert'), s = LAB.session({task, seed:'incident'});
  const log = s.exec('cat /var/log/falco/alerts.log').txt;
  const pod = /Warning .*k8s\.pod=(\S+)/.exec(log)[1];
  assert.equal(s.query().get('Pod', 'edge', pod).metadata.labels.app, 'worker');
  for (const line of task.solve) s.exec(line);
  assert.equal(s.grade().score, 1);
  s.exec('k scale deploy worker -n edge --replicas=0');
  assert.equal(s.grade().list[2].ok, false);
  s.exec('k scale deploy cache -n edge --replicas=0');
  assert.equal(s.grade().list[3].ok, false);
});

test('imagens · apagar o Deployment sem correção ou usar tag inexistente não resolve', () => {
  const task = TASKS.find(t => t.id === 'image-scan-report'), s = LAB.session({task});
  const report = JSON.parse(s.exec('cat /opt/reports/image-scan.json').txt);
  assert.equal(report.images.filter(x => x.critical && !x.fixedImage).length, 1);
  for (const line of task.solve) s.exec(line);
  assert.equal(s.grade().score, 1);
  assert.ok(!s.exec('k delete deployment legacy-pdf -n checkout').err);
  assert.ok(!s.exec('k set image deployment/payments payments=registry.example.com/payments:missing -n checkout').err);
  assert.deepEqual(plain(s.grade().list.map(x => x.ok)), [false, false, true]);
});

test('Ingress TLS · exige o host exato na lista do certificado', () => {
  const task = TASKS.find(t => t.id === 'ingress-tls');
  const accepts = hosts => task.checks[0][2]({
    get: () => ({spec: {tls: [{secretName: 'portal-tls', hosts}]}})
  });
  assert.equal(accepts(['portal.example.com.br']), false);
  assert.equal(accepts('portal.example.com'), false);
  assert.equal(accepts(['other.example.com', 'portal.example.com']), true);
});

test('Gateway API · Tab respeita a sessão e a rota não pode expor outro host', () => {
  const task = TASKS.find(t => t.id === 'httproute'), s = LAB.session({task});
  assert.ok(w.LABUI.suggest(s,'k get htt').includes('httproutes'));
  assert.ok(!w.LABUI.suggest(LAB.session({}),'k get htt').includes('httproutes'));
  const extra = task.solve[0].replace('  - store.example.com', '  - store.example.com\n  - extra.example.com');
  assert.ok(!s.exec(extra).err);
  assert.equal(s.grade().list[0].ok, false);
  assert.ok(!s.exec(task.solve[0]).err);
  assert.equal(s.grade().score, 1);
});

for (const id of ['checkout','checkout-alt']) test('missão · ' + id + ' exige as duas correções e endpoints do Deployment', () => {
  const task = LAB.checkout(id), s = LAB.session({task,seed:id});
  const probe = () => !!s.K.fetch(s.query().get('Pod','shop','client'),'http://checkout').ok;
  assert.ok(!TASKS.some(x => x.id === id));
  assert.ok(s.setup.every(r=>!r.err));
  assert.equal(s.grade().score,0);
  assert.equal(probe(),false);
  assert.ok(!s.exec(task.solve[0]).err);
  assert.deepEqual(plain(s.grade().list.map(x=>x.ok)),[true,false,false]);
  assert.equal(s.query().endpoints('shop','checkout').length,id==='checkout'?0:2);
  assert.equal(probe(),false);
  assert.ok(!s.exec(task.solve[1]).err);
  assert.equal(s.grade().score,1);
  assert.equal(probe(),true);
  assert.ok(!s.exec('k scale deployment checkout -n shop --replicas=1').err);
  assert.equal(probe(),true);
  assert.ok(s.grade().score<1);
});

for (const area of ['dns','policy','scale','volume']) test('missão integrada · '+area, () => {
  const id='checkout-'+area, task=LAB.checkout(id), s=LAB.session({task,seed:id});
  const get = (name='client')=>!!s.K.fetch(s.query().get('Pod','shop',name),'http://checkout').ok;
  const run = line=>{const r=s.exec(line);assert.ok(!r.err,line+' '+r.txt);return r.txt};
  assert.ok(!TASKS.some(x=>x.id===id));
  assert.ok(s.setup.every(r=>!r.err));
  assert.equal(s.grade().score,0);
  assert.equal(get(),area==='scale');
  if(area==='dns'){
    assert.equal(s.query().endpoints('shop','checkout').length,2);
    assert.ok(s.exec('k exec client -n shop -- nslookup checkout').err);
  }
  if(area==='policy'){
    run('k delete netpol checkout -n shop');
    assert.ok(get()&&get('guest'));
    assert.ok(s.grade().score<1);
    run(task.solve[0].replace('port: 80','port: 80, endPort: 81'));
    assert.ok(s.grade().score<1);
  }
  if(area==='scale'){
    run('k scale deploy checkout -n shop --replicas=3');
    assert.ok(s.grade().score<1);
    run(task.solve[1]);
    assert.ok(s.grade().score<1);
    run('k delete hpa checkout -n shop');
  }
  if(area==='volume'){
    run(task.solve[0]);
    assert.ok(get());
    assert.ok(s.grade().score<1);
    assert.match(run('k exec deploy/checkout -n shop -- cat /data/last-order'),/^ORDER-/);
  }
  for(const cmd of task.solve)run(cmd);
  assert.ok(get());
  assert.equal(s.grade().score,1);
  if(area==='policy')assert.ok(!get('guest'));
  if(area==='volume'){
    const fresh=LAB.session({task,seed:'another'});
    fresh.exec(task.solve[0]);
    fresh.env.put('/opt/answers/order.txt',s.query().file('/opt/answers/order.txt'));
    assert.ok(fresh.grade().score<1);
    assert.equal(s.grade().score,1);
    run('k delete pvc orders -n shop');
    assert.ok(s.grade().score<1);
  }
});

test('plantão SRE · os nove pares exigem recuperação de ponta a ponta e preservam o cluster', () => {
  const pairs=new Set();
  for(let seed=0;seed<9;seed++){
    let now=1000;
    const run=LAB.oncall.start(seed,'en',()=>now),s=run.session;
    assert.ok(s.setup.every(x=>!x.err));
    pairs.add(run.steps.map(x=>x.fault).join('/'));
    const uid=s.query().get('Namespace','','shop').metadata.uid;
    for(const [i,step] of run.steps.entries()){
      assert.equal(run.phase,i);
      assert.equal(run.sample()[i].http,false);
      assert.equal(run.verify(step.fault),false);
      const name=step.name;
      const fix={
        scale:'k scale deploy '+name+' -n shop --replicas=2',
        selector:`k patch svc ${name} -n shop -p '{"spec":{"selector":{"app":"${name}"}}}'`,
        port:`k patch svc ${name} -n shop -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'`
      };
      assert.ok(!s.exec(fix[step.fault]).err);
      now+=5000;
      assert.equal(run.verify('scale'),true);
      assert.equal(step.answer,step.fault);
      assert.equal(step.at,5*(i+1));
      assert.equal(step.started,5*i);
      const impact=i?'payments':step.fault==='scale'?'source':'checkout';
      const answers={cause:step.fault,impact,prevention:step.fault};
      const snapshot=plain(step);
      assert.deepEqual(plain(LAB.oncall.review(step,answers)),{cause:true,impact:true,prevention:true});
      for(const field of Object.keys(answers)){
        const wrong=field==='impact'?(i?'checkout':'payments'):(step.fault==='scale'?'port':'scale');
        assert.deepEqual(plain(LAB.oncall.review(step,{...answers,[field]:wrong})),
          {cause:true,impact:true,prevention:true,[field]:false});
      }
      assert.deepEqual(plain(step),snapshot);
      assert.equal(step.protected,true);
      assert.equal(s.query().get('Namespace','','shop').metadata.uid,uid);
    }
    assert.equal(run.phase,2);
    assert.ok(run.sample().every(r=>r.healthy&&r.http));
    assert.equal(run.verify('port'),false);
    for(let i=0;i<8;i++)assert.notEqual(LAB.oncall.draw(seed,()=>i/8),seed);
  }
  assert.equal(pairs.size,9);
});

test('plantão SRE · impacto colateral permanece registrado e HTTP sozinho não basta',()=>{
  const run=LAB.oncall.start(0),s=run.session;
  assert.equal(run.sample()[1].http,null);
  s.exec('k scale deployment payments -n shop --replicas=0');
  run.sample();
  s.exec('k scale deployment payments -n shop --replicas=2');
  s.exec('k scale deployment checkout -n shop --replicas=1');
  assert.ok(run.sample().every(r=>r.http));
  assert.equal(run.verify('port'),false);
  s.exec('k scale deployment checkout -n shop --replicas=2');
  assert.equal(run.verify('scale'),true);
  assert.equal(run.steps[0].answer,'port');
  assert.equal(run.steps[0].protected,false);
});

test('ADR-049 · histórico por incidente sem argumentos e sem misturar a próxima falha',()=>{
  let now=0;
  const run=LAB.oncall.start(0,'pt',()=>now),s=run.session;
  const command=line=>run.observe(line,s.exec(line));
  command('k get pods -n shop');
  assert.equal(run.events.length,1);
  command('k delete pod never-store-this -n shop');
  assert.equal(run.events.at(-1).type,'error');
  assert.ok(!JSON.stringify(run.events).includes('never-store-this'));
  now=5000;
  command('k scale deploy checkout -n shop --replicas=2');
  const event=run.events.at(-1);
  assert.equal(event.action,'scale');
  assert.equal(event.at,5);
  assert.ok(event.changes.some(c=>c.key==='availablePods'&&c.from===0&&c.to===2));
  assert.equal(run.verify('scale'),true);
  assert.equal(run.steps[0].initial[0].ready,0);
  assert.equal(run.steps[0].last[1].http,true);
  assert.equal(run.steps[1].initial[1].http,false);
  for(let i=0;i<90;i++)run.sample('save');
  assert.equal(run.events.length,80);
  assert.equal(run.truncated,true);
  assert.equal(run.steps[0].started,0);
  assert.equal(run.steps[1].started,5);
  assert.equal(LAB.oncall.review(run.steps[0],{impact:'source'}).impact,true);
  assert.equal(run.steps[0].initial[0].ready,0);
  assert.equal(LAB.oncall.start(0).events.length,1);
});

test('ADR-050 · a primeira verificação parcial pertence ao alerta, sem substituir o diagnóstico',()=>{
  let now=0;
  const run=LAB.oncall.start(0,'pt',()=>now);
  for(const [i,step] of run.steps.entries()){
    assert.equal(run.verify('scale'),false);
    assert.equal(step.partial,undefined);
    for(const n of [1,3,2]){
      now+=1000;
      assert.ok(!run.session.exec('k scale deploy '+step.name+' -n shop --replicas='+n).err);
      assert.ok(run.sample().every(r=>r.http));
      if(n===1)assert.equal(step.partial,undefined);
      assert.equal(run.verify('port'),n===2);
      assert.equal(step.partial.at,3*i+1);
      assert.equal(step.partial.rows[i].ready,1);
      assert.equal(step.last[i].ready,n);
      assert.equal(step.answer,'scale');
      assert.equal(step.protected,true);
    }
  }
  assert.equal(run.phase,2);
});

test('ADR-052 · valida a janela local e compara só o mesmo cenário e modo',()=>{
  const {history,previous}=LAB.oncall;
  const record={at:1798400000000,seed:0,timed:true,seconds:90,points:5,hits:[false,true]};
  for(const raw of [null,{},'invalid',42])assert.deepEqual(plain(history(raw)),[]);
  const bad=[null,{},...[{at:-1},{seed:121},{seed:1.5},{timed:1},{points:7},{seconds:-1},{hits:[true]},{hits:[true,1]}].map(x=>({...record,...x}))];
  assert.deepEqual(plain(history([...bad,{...record,command:'private'}])),[record]);
  const rows=Array.from({length:25},(_,i)=>({...record,at:record.at-i}));
  assert.deepEqual(plain(history(rows)),rows.slice(0,20));
  const other=[{...record,timed:false},{...record,seed:2}];
  assert.ok(!previous(other,record));
  assert.deepEqual(plain(previous([...other,...rows],record)),record);
});

test('ADR-052 · reforço exige três plantões com a causa e conta a primeira ocorrência de cada um',()=>{
  const suggest=(...rows)=>plain(LAB.oncall.reinforce(rows));
  const entry=(seed,a,b)=>({seed,at:1798400000000,timed:true,seconds:10,points:4+Number(a)+Number(b),hits:[a,b]});
  const miss=entry(0,false,true),hit=entry(0,true,false);
  assert.deepEqual(suggest(miss,miss),[]);
  assert.deepEqual(suggest(miss,entry(5,false,false),hit,miss),['scale']);
  assert.deepEqual(suggest(hit,hit,miss,miss),[]);
  assert.deepEqual(suggest(entry(5,false,true),entry(7,true,false),entry(4,true,false)),['selector']);
  assert.deepEqual(suggest(entry(8,false,true),entry(2,true,false),entry(7,true,true)),['port']);
});

test('ADR-053 · reforço, espaçamento e revisão mista pelo primeiro diagnóstico',()=>{
  const {adapt}=LAB.oncall;
  const entry=(seed,hit=true)=>({seed,hits:[hit,true]});
  const misses=[entry(0,false),entry(0,false),entry(0)];
  const pick=rows=>adapt(rows,rows[0]?.seed,()=>0);
  const plan=pick(misses);
  assert.equal(plan.reason,'reinforce');
  assert.equal(plan.focus,'scale');
  assert.ok([1,2,3,6].includes(plan.seed));
  const better=[entry(0),entry(0),...misses];
  assert.equal(pick(better).reason,'explore');
  assert.equal(pick([entry(4),...better]).reason,'explore');
  const due=[entry(8),entry(4),...better];
  const review=pick(due);
  assert.equal(review.reason,'review');
  assert.equal(review.focus,'scale');
  assert.ok([1,2,3,6].includes(review.seed));
  assert.equal(pick([entry(0),...due]).reason,'explore');
  const urgent=pick([entry(4,false),entry(4,false),...due]);
  assert.equal(urgent.reason,'reinforce');
  assert.equal(urgent.focus,'selector');
});

test('ADR-053 · treino inicial, cobertura e progressão sem repetir o último par',()=>{
  const {adapt}=LAB.oncall;
  const pairs=plain(LAB.oncall.pairs);
  const entry=seed=>({seed,hits:[true,true]});
  for(const last of [null,...pairs.keys()]){
    for(const random of [0,0.4,0.999]){
      const plan=adapt([],last,()=>random);
      assert.equal(plan.reason,'explore');
      assert.notEqual(plan.seed,last);
      assert.ok(pairs[plan.seed].includes(plan.focus));
      const same=pairs.findIndex(pair=>pair.every(x=>x===plan.focus));
      if(last!==same)assert.equal(plan.seed,same);
    }
  }
  const plan=adapt([entry(0),entry(4)],4,()=>0);
  assert.equal(plan.focus,'port');
  assert.equal(plan.seed,8);
  const all=pairs.flatMap(([a,b],i)=>a===b?[entry(i)]:[]);
  const mixed=adapt([...all,...all],0,()=>0);
  assert.equal(mixed.focus, pairs[all.at(-1).seed][0]);
  assert.ok(pairs[mixed.seed].includes(mixed.focus));
  assert.notEqual(...pairs[mixed.seed]);
});

test('ADR-053 · histórico legado não se mistura com comparações adaptativas',()=>{
  const {history,previous}=LAB.oncall;
  const old={at:100,seed:4,timed:false,seconds:20,points:6,hits:[true,true]};
  const training={...old,at:200,adaptive:true};
  const rows=history([old,training]);
  assert.deepEqual(plain(rows),[training,old]);
  assert.deepEqual(plain(previous(rows,old)),old);
  assert.deepEqual(plain(previous(rows,training)),training);
  assert.ok(!previous([old],training));
  assert.ok(!previous([training],old));
});

test('ADR-054 · catálogo estável e recuperação pelo terminal de cada par',()=>{
  const catalog=plain(LAB.oncall.pairs);
  const legacy=['scale','selector','port'];
  assert.deepEqual(catalog.slice(0,9),legacy.flatMap(a=>legacy.map(b=>[a,b])));
  assert.equal(new Set(catalog.map(pair=>pair.join('/'))).size,121);
  assert.equal(catalog.length,121);
  const failures=[];
  for(const [seed,pair] of catalog.entries()){
    try{
      const run=LAB.oncall.start(seed),s=run.session;
      for(const [i,fault] of pair.entries()){
        const step=run.steps[i],name=step.name;
        const exec=line=>{
          const r=s.exec(line);
          assert.ok(!r.err,line+' '+r.txt);
          run.observe(line,r);
          return r.txt;
        };
        const patch=(path,value)=>exec(`k patch deploy ${name} -n shop --type=json -p '${JSON.stringify([{op:value===undefined?'remove':'replace',path:'/spec/template/spec/'+path,value}])}'`);
        assert.equal(step.fault,fault);
        assert.equal(step.initial[i].http,false);
        assert.equal(run.verify(fault),false);
        const status=s.query().pods('shop',{app:name})[0]?.status?.containerStatuses?.[0];
        switch(fault){
          case 'image':
            assert.equal(status.state.waiting.reason,'ImagePullBackOff');
            exec(`k set image deploy/${name} nginx=nginx:1.27 -n shop`);break;
          case 'crash':
            assert.equal(status.state.waiting.reason,'CrashLoopBackOff');
            patch('containers/0/command');break;
          case 'oom':
            assert.equal(status.lastState.terminated.reason,'OOMKilled');
            patch('containers/0/resources/limits/memory','32Mi');break;
          case 'readiness':
            assert.equal(status.ready,false);
            patch('containers/0/readinessProbe/httpGet/port',80);break;
          case 'policy':
            assert.equal(step.initial[i].endpoints,2);
            exec('k delete netpol block-'+name+' -n shop');break;
          case 'pvc':
            assert.equal(s.query().pods('shop',{app:name})[0].status.phase,'Pending');
            patch('volumes/0/persistentVolumeClaim/claimName',name+'-data');break;
          case 'dns':
            assert.ok(step.initial.every(r=>r.http===false));
            exec('k scale deploy coredns -n kube-system --replicas=2');break;
          case 'scale':exec('k scale deploy '+name+' -n shop --replicas=2');break;
          case 'combined':
          case 'selector':
            exec(`k patch svc ${name} -n shop -p '{"spec":{"selector":{"app":"${name}"}}}'`);
            if(fault==='selector')break;
            assert.equal(run.verify(fault),false);
            // Corrigir o seletor expõe a segunda falha.
          case 'port':
            exec(`k patch svc ${name} -n shop -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'`);break;
          default:assert.fail(fault);
        }
        assert.equal(run.verify(fault),true,'recovery '+name+' '+JSON.stringify(run.sample()));
        assert.equal(step.protected,true,'protected '+name);
        const impact=fault==='dns'?'both':i?'payments':step.initial[1].http===null?'source':'checkout';
        assert.ok(LAB.oncall.review(step,{impact}).impact,'impact '+impact);
      }
      assert.equal(run.phase,2);
    }catch(error){
      failures.push(seed+' '+pair+' '+error.message.slice(0,360));
      if(failures.length===5)break;
    }
  }
  assert.deepEqual(failures,[]);
});

test('ADR-054 · excluir a sonda ou a montagem não cumpre a meta mesmo com HTTP disponível',()=>{
  for(const fault of ['readiness','pvc']){
    const run=LAB.oncall.start(LAB.oncall.pairs.findIndex(pair=>pair[0]===fault));
    const paths=fault==='readiness'?['containers/0/readinessProbe']:['containers/0/volumeMounts','volumes'];
    const patch=paths.map(path=>({op:'remove',path:'/spec/template/spec/'+path}));
    const result=run.session.exec(`k patch deploy checkout -n shop --type=json -p '${JSON.stringify(patch)}'`);
    assert.ok(!result.err,result.txt);
    assert.ok(run.sample().every(r=>r.http));
    assert.equal(run.verify(fault),false);
  }
});

test('ADR-055 · leituras independentes por evento, inclusive sem origem e após descarte',()=>{
  const run=LAB.oncall.start(0);
  const command=line=>run.observe(line,run.session.exec(line));
  const probes=e=>plain(e.rows.map(r=>r.http));
  command('k scale deploy checkout -n shop --replicas=1');
  command('k scale deploy checkout -n shop --replicas=2');
  assert.ok(run.verify('scale'));
  assert.deepEqual(probes(run.events[0]),[false,null]);
  assert.equal(run.events[1].rows[0].availablePods,1);
  assert.deepEqual(probes(run.events.at(-2)),[true,true]);
  assert.deepEqual(probes(run.events.at(-1)),[true,false]);
  assert.equal(run.events.at(-1).phase,1);
  for(let i=0;i<80;i++)run.sample('save');
  assert.equal(run.events.length,80);
  assert.deepEqual(probes(run.events[0]),[true,false]);
  assert.deepEqual(Object.keys(run.events[0].rows[0]).sort(),['availablePods','endpoints','http','name','pods','ready']);
});

test('ADR-055 · investigação separada de treino guiado e independente do sorteio adaptativo',()=>{
  const {history,previous}=LAB.oncall;
  const plainShift={at:100,seed:2,timed:true,seconds:21,points:6,hits:[true,true]};
  const investigation={...plainShift,investigation:true};
  const adaptive={...investigation,adaptive:true};
  const records=history([plainShift,investigation,adaptive,{...plainShift,investigation:'true'}]);
  assert.equal(records.length,3);
  for(const entry of [plainShift,investigation,adaptive])assert.deepEqual(plain(previous(records,entry)),entry);
  assert.ok(!previous([plainShift],investigation));
});

test('ADR-056 · um caminho de investigação, reparo e confirmação por causa em PT e EN',()=>{
  const {pairs,reference}=LAB.oncall;
  const causes=new Set(pairs.flat());
  assert.equal(causes.size,11);
  for(const lang of ['pt','en']){
    const seen=new Set();
    for(const fault of causes){
      const steps=plain(reference(fault,lang));
      assert.equal(steps.length,3,fault);
      assert.ok(steps.every(text=>typeof text==='string'&&text.trim().length>10),fault);
      assert.notDeepEqual(steps,plain(reference(fault,lang==='pt'?'en':'pt')));
      seen.add(steps.join(' '));
    }
    assert.equal(seen.size,causes.size);
    assert.deepEqual(plain(reference('unknown',lang)),[]);
  }
});

const dynamicLimit=limit=>`k patch deploy checkout -n shop --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/resources/limits/memory","value":"${limit}Mi"}]'`;
function dynamicCommand(run,line){
  const result=run.session.exec(line);
  assert.ok(!result.err,line+' '+result.txt);
  run.observe(line,result);
  return result.txt;
}
test('ADR-057 · o relógio e as consultas não avançam a carga, o pico exige uma correção real',()=>{
  let now=0;
  const run=LAB.oncall.startDynamic('pt',()=>now);
  const cmd=line=>dynamicCommand(run,line);
  const ready=()=>run.sample()[0].availablePods;
  assert.equal(ready(),2);
  assert.ok(run.steps[0].initial.every(row=>row.http===true));
  assert.ok(LAB.oncall.review(run.steps[0],{impact:'risk'}).impact);
  now=900000;
  cmd('k get pods -n shop');
  assert.equal(run.round,0);
  assert.equal(run.verify('port'),false);
  assert.equal(run.steps[0].answer,null);
  assert.equal(run.advance()[0].availablePods,1);
  assert.equal(run.load.rps,80);
  assert.match(cmd('k top pods -n shop'),/14Mi/);
  assert.equal(run.advance()[0].availablePods,0);
  assert.equal(run.load.memory,24);
  assert.ok(run.session.query().pods('shop',{app:'checkout'}).every(p=>p.status.containerStatuses[0].lastState.terminated.reason==='OOMKilled'));
  const count=run.events.length;
  run.advance();
  assert.equal(run.events.length,count);
  assert.equal(run.verify('oom'),false);
  cmd(dynamicLimit(32));
  assert.equal(ready(),2);
  assert.ok(run.verify('oom'));
  assert.equal(run.steps[0].protected,true);
  assert.equal(run.round,0);
  assert.equal(run.load.rps,120);
  assert.equal(run.sample()[1].http,false);
  assert.equal(run.advance()[1].http,true);
  assert.equal(run.verify('port'),false);
  assert.equal(run.advance()[1].http,false);
  assert.equal(run.verify('policy'),false);
  cmd('k delete networkpolicy block-payments -n shop');
  assert.ok(run.verify('policy'));
  assert.equal(run.steps[1].protected,true);
  assert.equal(run.steps[1].answer,'policy');
  assert.equal(run.phase,2);
  const end=plain(run.events);
  run.advance();
  assert.deepEqual(plain(run.events),end);
  assert.deepEqual(plain(run.events.filter(e=>e.type==='round').map(e=>[e.phase,e.load.round,e.load.rps,e.load.memory])),
    [[0,1,80,14],[0,2,120,24],[1,1,120,24],[1,2,120,24]]);
  assert.equal(run.events[0].load.memory,8);
});

test('ADR-057 · correções antecipadas resistem às rodadas e o impacto colateral é registrado',()=>{
  const run=LAB.oncall.startDynamic('en');
  const cmd=line=>dynamicCommand(run,line);
  cmd(dynamicLimit(32));
  for(let i=0;i<2;i++)assert.equal(run.advance()[0].availablePods,2);
  assert.equal(run.verify('oom'),true);
  cmd('k delete netpol block-payments -n shop');
  assert.equal(run.advance()[1].http,true);
  cmd('k scale deploy checkout -n shop --replicas=1');
  cmd('k scale deploy checkout -n shop --replicas=2');
  assert.equal(run.advance()[1].http,true);
  assert.equal(run.verify('policy'),true);
  assert.equal(run.steps[1].protected,false);
  const normal=LAB.oncall.start(0);
  assert.ok(!normal.events.some(e=>e.load));
  assert.equal(LAB.oncall.pairs.length,121);
});

function capacityExec(run,command){
  const result=run.session.exec('k '+command+' -n shop');
  assert.ok(!result.err,command+' '+result.txt);
  return result.txt;
}
const capacityResources=(cpu,memory=256,limit=512,cpuLimit=1000)=>
  'set resources deploy checkout --requests=cpu='+cpu+'m,memory='+memory+'Mi --limits=cpu='+cpuLimit+'m,memory='+limit+'Mi';

test('ADR-058 · CPU desconhecida, agendamento por requests, pico e redução automática',()=>{
  const run=LAB.capacity.start(),cmd=line=>capacityExec(run,line);
  assert.equal(run.read().utilization,null);
  assert.match(cmd('get hpa'),/<unknown>\/60%/);
  assert.equal(run.advance(),true);
  assert.equal(run.advance(),false);
  cmd('set resources deploy checkout --requests=cpu=500m --limits=cpu=1');
  const peak=run.read();
  assert.equal(peak.desired,4);
  assert.equal(peak.ready,2);
  assert.equal(peak.pending,2);
  assert.equal(peak.utilization,120);
  assert.match(cmd('get pods'),/Pending/);
  assert.match(cmd('get events'),/Insufficient memory/);
  assert.equal(run.advance(),false);
  cmd(capacityResources(500));
  assert.equal(run.read().pending,0);
  assert.equal(run.read().ready,4);
  assert.match(cmd('top pods'),/300m\s+192Mi/);
  assert.match(cmd('get hpa'),/60%\/60%/);
  assert.equal(run.advance(),true);
  assert.equal(run.read().ready,2);
  assert.equal(run.read().utilization,30);
  assert.equal(run.advance(),true);
  assert.equal(run.phase,3);
  assert.equal(run.advance(),false);
  assert.deepEqual(plain(run.history.map(row=>[row.demand,row.ready])),[[300,2],[1200,4],[300,2]]);
});

test('ADR-058 · soluções alternativas e limites que impedem falsos acertos',()=>{
  for(const [cpu,expected] of [[400,5],[750,3],[350,6]]){
    const run=LAB.capacity.start();
    capacityExec(run,capacityResources(cpu));
    assert.equal(run.advance(),true);
    assert.equal(run.read().desired,expected);
    assert.equal(run.read().ok,true);
    assert.equal(run.advance(),true);
    assert.equal(run.advance(),true);
  }
  const run=LAB.capacity.start(),cmd=line=>capacityExec(run,line);
  run.advance();
  cmd(capacityResources(100,256,512,100));
  assert.equal(run.read().desired,6);
  assert.match(cmd('top pods'),/100m/);
  assert.equal(run.advance(),false);
  cmd(capacityResources(500,128,128));
  assert.equal(run.read().ready,0);
  assert.ok(run.session.query().pods('shop',{app:'checkout'}).every(p=>p.status.containerStatuses[0].lastState.terminated.reason==='OOMKilled'));
  assert.equal(run.advance(),false);
  cmd(capacityResources(500,128,512));
  assert.equal(run.read().ready,4);
  assert.equal(run.advance(),false);
  cmd(capacityResources(500));
  cmd('delete hpa checkout');
  assert.equal(run.read().checks.hpa,false);
  assert.equal(run.advance(),false);
  cmd('delete deploy checkout');
  assert.equal(run.read().ok,false);
});

test('ADR-059 · captura a entrada após o HPA e preserva o pico resolvido ao experimentar',()=>{
  const run=LAB.capacity.start();
  assert.equal(run.peakEntry,null);
  assert.equal(run.experiment(500,256),null);
  capacityExec(run,'set resources deploy checkout --requests=cpu=500m --limits=cpu=1');
  run.advance();
  assert.equal(run.peakEntry.demand,1200);
  assert.equal(run.peakEntry.pending,2);
  assert.equal(run.advance(),false);
  capacityExec(run,capacityResources(500,256,3072));
  assert.equal(run.advance(),true);
  assert.equal(run.peakEntry.pending,2);
  assert.equal(run.history[1].pending,0);
  capacityExec(run,capacityResources(500,256,512,600));
  assert.equal(run.advance(),true);
  const state=()=>plain([run.phase,run.peakEntry,run.history,run.read(),run.session.C.dump()]);
  const before=state();
  const fit=run.experiment(500,256);
  assert.deepEqual(plain(fit),plain(run.history[1]));
  assert.equal(run.experiment(500,3072).pending,2);
  assert.equal(run.experiment(750,256).ready,3);
  const saturated=run.experiment(100,256);
  assert.equal(saturated.ready,6);
  assert.equal(saturated.checks.available,true);
  assert.equal(saturated.checks.load,false);
  assert.equal(run.experiment(500,128).checks.resources,false);
  for(const pair of [[0,256],[-1,256],[500,0],[500,3073],[1001,256],[500.1,256],[500,NaN],['500',256],[Infinity,256]]){
    assert.equal(run.experiment(...pair),null);
  }
  assert.deepEqual(state(),before);
});

test('ADR-059 · entrada sem métrica e ajuste preventivo são estados distintos',()=>{
  const unknown=LAB.capacity.start();
  unknown.advance();
  assert.equal(unknown.peakEntry.utilization,null);
  const run=LAB.capacity.start();
  capacityExec(run,capacityResources(400));
  run.advance();
  assert.equal(run.peakEntry.ok,true);
  assert.equal(run.peakEntry.ready,5);
  run.advance();
  assert.deepEqual(run.peakEntry,run.history[1]);
});

test('ADR-060 · o pico menor não prolonga a retenção de quatro réplicas',()=>{
  const demo=LAB.capacity.stabilization();
  for(let t=0;t<=540;t+=15){
    const s=t===0?demo.read():demo.step(15);
    assert.equal(s.seconds,t);
    assert.equal(s.demand,t===0?1200:t===240?900:300);
    assert.equal(s.raw,t===0?4:t===240?3:2);
    assert.equal(s.applied,t<300?4:t<540?3:2);
    assert.equal(s.source,t<300?0:t<540?240:540);
    assert.equal(s.expires,s.source+300);
    assert.equal(s.done,t===540);
  }
  assert.deepEqual(plain(demo.read().history),[
    {seconds:0,demand:1200,raw:4,applied:4},
    {seconds:15,demand:300,raw:2,applied:4},
    {seconds:240,demand:900,raw:3,applied:4},
    {seconds:255,demand:300,raw:2,applied:4},
    {seconds:300,demand:300,raw:2,applied:3},
    {seconds:540,demand:300,raw:2,applied:2}
  ]);
});

test('ADR-060 · saltos incluem amostras intermediárias e o relógio é isolado',()=>{
  const demo=LAB.capacity.stabilization(),other=LAB.capacity.stabilization();
  const original=plain(other.read());
  const snapshot=demo.read();
  snapshot.history[0].raw=100;
  snapshot.history.length=0;
  for(const bad of [-15,0,45,300,NaN,'60',undefined])assert.deepEqual(plain(demo.step(bad)),original);
  demo.step(15);
  for(let n=0;n<5;n++)demo.step(60);
  assert.equal(demo.read().seconds,315);
  assert.equal(demo.read().applied,3);
  assert.equal(demo.read().source,240);
  for(let n=0;n<4;n++)demo.step(60);
  const end=demo.read();
  assert.equal(end.seconds,540);
  assert.deepEqual(demo.step(60),end);
  assert.deepEqual(plain(other.read()),original);
  for(let n=0;n<36;n++)other.step(15);
  assert.deepEqual(other.read(),end);
});

test('ADR-061 · velocidade por janela de 60 s e inversão com subida recente',()=>{
  const demo=LAB.capacity.velocity();
  assert.equal(demo.read().applied,4);
  for(let i=0;i<3;i++)assert.equal(demo.step(15).applied,4);
  assert.equal(demo.step(15).applied,6);
  while(!demo.read().done)demo.step(60);
  assert.deepEqual(plain(demo.read().history.map(s=>[s.seconds,s.raw,s.base,s.applied])),[
    [0,6,2,4],[60,6,4,6],[240,2,6,5],[300,2,5,4],[360,2,4,3],[420,2,3,2]
  ]);
  const early=LAB.capacity.velocity(2,1,75);
  assert.equal(early.step(60).applied,6);
  const drop=early.step(15);
  assert.equal(drop.base,4);
  assert.equal(drop.applied,3);
  assert.equal(early.step(60).applied,2);
  assert.equal(demo.read().seconds,420);
});

test('ADR-061 · todas as 18 configurações, passos intermediários e isolamento',()=>{
  for(const up of [1,2,4])for(const down of [1,2,4])for(const drop of [75,240]){
    const slow=LAB.capacity.velocity(up,down,drop),fast=LAB.capacity.velocity(up,down,drop);
    const first=slow.read();
    first.history[0].base=999;
    assert.equal(slow.read().history[0].base,2);
    assert.equal(slow.step(45).seconds,0);
    const applied=[];
    for(let t=0;t<=drop+180;t+=15){
      const s=t===0?slow.read():slow.step(15);
      assert.equal(s.seconds,t);
      assert.equal(s.base,applied.at(-4)??2);
      assert.equal(s.raw,t<drop?6:2);
      assert.equal(s.applied,t<drop?Math.min(6,s.base+up):Math.max(2,Math.min(applied.at(-1),s.base-down)));
      applied.push(s.applied);
    }
    for(let i=0;i<8;i++)fast.step(60);
    assert.deepEqual(fast.read(),slow.read());
    assert.equal(fast.read().done,true);
    assert.equal(fast.read().applied,2);
  }
  for(const args of [[0],[3],[1,5],[1,1,0],['2']])assert.throws(()=>LAB.capacity.velocity(...args),{name:'RangeError'});
});

test('ADR-062 · empate, arredondamento na subida e teto de réplicas',()=>{
  const demo=LAB.capacity.velocity(1,1,240,{up:{percent:50}});
  assert.equal(demo.read().winner,'tie');
  assert.equal(demo.read().applied,3);
  const odd=demo.step(60);
  assert.equal(odd.base,3);
  assert.equal(odd.percentDelta,2);
  assert.equal(odd.winner,'Percent');
  assert.equal(odd.applied,5);
  const capped=demo.step(60);
  assert.equal(capped.selectedDelta,3);
  assert.equal(capped.applied,6);
  assert.equal(demo.step(15).winner,null);
  const slow=LAB.capacity.velocity(1,1,240,{up:{percent:50,select:'Min'}});
  assert.equal(slow.step(60).applied,4);
  assert.equal(slow.step(60).winner,'Pods');
});

test('ADR-062 · Max reduz mais que Min e Disabled preserva a escala atual',()=>{
  const atDrop=select=>{
    const demo=LAB.capacity.velocity(2,1,240,{down:{percent:50,select}});
    for(let i=0;i<4;i++)demo.step(60);
    return demo;
  };
  const max=atDrop('Max'),min=atDrop('Min');
  assert.equal(max.read().applied,3);
  assert.equal(max.read().winner,'Percent');
  assert.equal(min.read().applied,5);
  assert.equal(min.read().winner,'Pods');
  assert.equal(min.step(60).percentDelta,3);
  assert.equal(max.step(60).applied,2);
  const off=LAB.capacity.velocity(2,1,75,{down:{percent:50,select:'Disabled'}});
  off.step(60);
  const held=off.step(15);
  assert.equal(held.base,4);
  assert.equal(held.applied,6);
  assert.equal(held.winner,'Disabled');
  assert.equal(held.percentDelta,null);
  assert.equal(held.podsDelta,null);
  assert.equal(off.step(60).applied,6);
  const flat=LAB.capacity.velocity(2,1,75,{up:{select:'Disabled'}});
  assert.equal(flat.read().applied,2);
  flat.step(60);
  assert.equal(flat.step(15).direction,null);
});

test('ADR-062 · políticas exportadas, validação e isolamento das opções',()=>{
  const options={up:{percent:25,select:'Min'},down:{select:'Disabled'}};
  const demo=LAB.capacity.velocity(4,1,75,options);
  assert.deepEqual(plain(demo.behavior),{
    scaleUp:{stabilizationWindowSeconds:0,selectPolicy:'Min',policies:[
      {type:'Pods',value:4,periodSeconds:60},{type:'Percent',value:25,periodSeconds:60}]},
    scaleDown:{stabilizationWindowSeconds:0,selectPolicy:'Disabled',policies:[{type:'Pods',value:1,periodSeconds:60}]}
  });
  options.up.percent=100;
  demo.behavior.scaleUp.policies[1].value=100;
  assert.equal(demo.step(60).applied,4);
  for(const down of [{percent:-1},{percent:10},{percent:'50'},{select:'min'},{select:null}]){
    assert.throws(()=>LAB.capacity.velocity(1,1,75,{down}),{name:'RangeError'});
  }
});

test('ADR-063 · a estabilização segura a escala alcançada sem criar réplicas após a queda',()=>{
  const demo=LAB.capacity.velocity(1,1,75,{windowSeconds:300});
  assert.equal(demo.behavior.scaleUp.stabilizationWindowSeconds,0);
  assert.equal(demo.behavior.scaleDown.stabilizationWindowSeconds,300);
  assert.equal(demo.step(60).applied,4);
  for(let t=75;t<360;t+=15){
    const s=demo.step(15);
    assert.equal(s.raw,2);
    assert.equal(s.stabilized,4);
    assert.equal(s.applied,4);
    assert.equal(s.expires,360);
    assert.equal(s.cause,'stabilization');
    assert.equal(s.direction,null);
    assert.equal(s.winner,null);
  }
  const release=demo.step(15);
  assert.equal(release.base,4);
  assert.equal(release.stabilized,2);
  assert.equal(release.applied,3);
  assert.equal(release.cause,'rate');
  assert.equal(release.expires,null);
  assert.equal(demo.step(60).applied,2);
  assert.throws(()=>LAB.capacity.velocity(2,1,75,{windowSeconds:60}),{name:'RangeError'});
});

test('ADR-063 · retenção antes de Max, Min ou Disabled, mesmo se a escala não mudar',()=>{
  for(const [select,applied,cause] of [['Max',3,'rate'],['Min',5,'rate'],['Disabled',6,'disabled']]){
    const demo=LAB.capacity.velocity(2,1,240,{windowSeconds:300,down:{percent:50,select}});
    for(let i=0;i<4;i++)demo.step(60);
    assert.equal(demo.read().cause,'stabilization');
    assert.equal(demo.read().expires,525);
    for(let i=0;i<4;i++)demo.step(60);
    demo.step(15);
    assert.equal(demo.step(15).cause,'stabilization');
    const s=demo.step(15);
    assert.equal(s.applied,applied);
    assert.equal(s.cause,cause);
    assert.equal(s.history.at(-1).seconds,525);
    assert.equal(s.history.at(-1).cause,cause);
  }
  const blocked=LAB.capacity.velocity(2,1,75,{windowSeconds:300,up:{select:'Disabled'}});
  assert.equal(blocked.read().cause,'disabled');
  blocked.step(60);
  assert.equal(blocked.step(15).cause,'none');
});

test('ADR-063 · equivalência de relógios e janela zero nas 18 configurações originais',()=>{
  for(const up of [1,2,4])for(const down of [1,2,4])for(const drop of [75,240]){
    const original=LAB.capacity.velocity(up,down,drop);
    const zero=LAB.capacity.velocity(up,down,drop,{windowSeconds:0});
    const fast=LAB.capacity.velocity(up,down,drop,{windowSeconds:300});
    const slow=LAB.capacity.velocity(up,down,drop,{windowSeconds:300});
    for(let i=0;i<12;i++){
      assert.deepEqual(original.step(60),zero.step(60));
      for(let j=0;j<4;j++)slow.step(15);
      assert.deepEqual(fast.step(60),slow.read());
    }
    assert.equal(fast.read().seconds,drop+465);
    assert.equal(fast.read().applied,2);
    assert.equal(fast.read().done,true);
  }
});

test('ADR-064 · três diagnósticos distintos no pico e diferentes correções válidas',()=>{
  for(const [id,cpu,desired,ready,utilization] of [
    ['metric',500,2,2,null],['memory',400,4,2,120],['ceiling',750,6,6,200]
  ]){
    const drill=LAB.capacity.incident(id);
    const initial=drill.initial;
    assert.equal(initial.phase,1);
    assert.equal(initial.demand,1200);
    assert.equal(initial.desired,desired);
    assert.equal(initial.ready,ready);
    assert.equal(initial.pending,desired-ready);
    assert.equal(initial.utilization,utilization);
    assert.equal(drill.verify(id).correct,true);
    assert.equal(drill.verify(id).recovered,false);
    if(id==='metric')assert.match(capacityExec(drill,'get hpa'),/<unknown>\/60%/);
    if(id==='memory')assert.match(capacityExec(drill,'get events'),/Insufficient memory/);
    if(id==='ceiling')assert.match(capacityExec(drill,'get hpa'),/200%\/60%/);
    capacityExec(drill,capacityResources(cpu));
    const result=drill.verify(id);
    assert.equal(result.recovered,true);
    assert.equal(result.current.phase,1);
    assert.equal(result.current.ready,Math.ceil(2000/cpu));
    assert.equal(drill.initial.ok,false);
  }
});

test('ADR-064 · hipótese fixa, reparo independente e sessões isoladas',()=>{
  assert.throws(()=>LAB.capacity.incident('invalid'),{name:'RangeError'});
  const drill=LAB.capacity.incident('ceiling'),other=LAB.capacity.incident('ceiling');
  assert.throws(()=>drill.verify(''),{name:'RangeError'});
  assert.equal(drill.verify('memory').correct,false);
  capacityExec(drill,capacityResources(500));
  const result=drill.verify('ceiling');
  assert.equal(result.choice,'memory');
  assert.equal(result.correct,false);
  assert.equal(result.recovered,true);
  assert.equal(other.verify('ceiling').recovered,false);
  capacityExec(drill,'delete hpa checkout');
  assert.equal(drill.verify('memory').recovered,false);
});

test('ADR-065 · consultas e dry-run preservam o diagnóstico anterior à mudança',()=>{
  const run=LAB.capacity.incident('metric');
  capacityExec(run,'get hpa');
  capacityExec(run,capacityResources(500)+' --dry-run=server');
  assert.equal(run.observe(),'before');
  assert.equal(run.verify('metric').timing,'before');
  capacityExec(run,capacityResources(500));
  const result=run.verify('memory');
  assert.equal(result.recovered,true);
  assert.equal(result.correct,true);
  assert.equal(result.timing,'before');
  const restarted=run.restart();
  assert.equal(restarted.read().ok,false);
  assert.equal(restarted.verify('ceiling').choice,'metric');
  assert.equal(restarted.observe(),'before');
});

test('ADR-065 · uma alteração revertida ou seguida de reinício continua observável',()=>{
  const run=LAB.capacity.incident('ceiling');
  const result=run.session.exec('k '+capacityResources(500)+' -n shop && k '+capacityResources(100)+' -n shop');
  assert.ok(!result.err,result.txt);
  assert.equal(run.read().requestCpu,100);
  assert.equal(run.observe(),'after');
  const fresh=run.restart();
  assert.equal(fresh.observe(),'after');
  assert.equal(fresh.verify('memory').timing,'after');
  capacityExec(fresh,capacityResources(500));
  assert.equal(fresh.observe(),'after');
  assert.equal(fresh.verify('ceiling').correct,false);
});

test('ADR-065 · recuperação antes da resposta e exclusão do HPA são distintas',()=>{
  const run=LAB.capacity.incident('memory');
  capacityExec(run,capacityResources(500));
  assert.equal(run.observe(),'recovered');
  assert.throws(()=>run.verify(''),{name:'RangeError'});
  const result=run.verify('memory');
  assert.equal(result.timing,'recovered');
  assert.equal(result.correct,true);
  assert.equal(result.recovered,true);
  const other=LAB.capacity.incident('memory');
  capacityExec(other,'delete hpa checkout');
  assert.equal(other.verify('memory').timing,'after');
  assert.equal(other.observe(),'after');
});

test('ADR-065 · salvar no editor conta, abrir e consultar não',()=>{
  const drill=LAB.capacity.incident('ceiling');
  const {editor}=drill.session.exec('k edit deploy checkout -n shop');
  assert.equal(drill.observe(),'before');
  const saved=editor.save(editor.initial.replace('100m','200m'));
  assert.ok(!saved.err,saved.txt);
  assert.equal(drill.read().requestCpu,200);
  assert.equal(drill.verify('ceiling').timing,'after');
});

test('ADR-066 · primeira leitura válida permanece independente da recuperação e dos consumidores',()=>{
  const run=LAB.capacity.incident('memory');
  assert.throws(()=>run.verify(''),{name:'RangeError'});
  capacityExec(run,capacityResources(100));
  const first=run.verify('metric');
  assert.equal(first.hypothesisAttempt,1);
  assert.equal(first.atHypothesis.pending,0);
  assert.equal(first.atHypothesis.ready,6);
  assert.equal(first.atHypothesis.utilization,200);
  assert.equal(first.atHypothesis.checks.load,false);
  first.atHypothesis.checks.load=true;
  first.atHypothesis.ready=0;
  first.current.requestCpu=1;
  capacityExec(run,capacityResources(500));
  const result=run.verify('memory');
  assert.equal(result.correct,false);
  assert.equal(result.recovered,true);
  assert.equal(run.initial.pending,2);
  assert.equal(result.atHypothesis.ready,6);
  assert.equal(result.atHypothesis.requestCpu,100);
  assert.equal(result.atHypothesis.checks.load,false);
  assert.equal(result.current.ready,4);
  assert.equal(result.current.checks.load,true);
});

test('ADR-066 · reinícios antes e depois da hipótese preservam ausências e número da tentativa',()=>{
  const run=LAB.capacity.incident('metric').restart();
  assert.equal(run.initial.hpaPresent,true);
  assert.equal(run.initial.utilization,null);
  capacityExec(run,'delete hpa checkout');
  const first=run.verify('metric');
  assert.equal(first.atHypothesis.hpaPresent,false);
  assert.equal(first.atHypothesis.deploymentPresent,true);
  assert.equal(first.hypothesisAttempt,2);
  const retry=run.restart();
  capacityExec(retry,capacityResources(500));
  const result=retry.verify('ceiling');
  assert.equal(result.hypothesisAttempt,2);
  assert.equal(result.attempt,3);
  assert.equal(result.atHypothesis.hpaPresent,false);
  assert.equal(result.current.hpaPresent,true);
  assert.equal(result.correct,true);
  assert.equal(result.recovered,true);
  const second=LAB.capacity.incident('metric');
  capacityExec(second,'delete deploy checkout');
  assert.equal(second.verify('memory').atHypothesis.deploymentPresent,false);
});

test('ADR-067 · somente rodadas completas, cinco registros e nenhum dado do terminal',()=>{
  const {history,record}=LAB.capacity.training;
  const results=['memory','ceiling','metric'].map(id=>({id,correct:id!=='memory',comparison:'private',timing:'after'}));
  const rounds=record([],results);
  assert.deepEqual(plain(rounds),[['memory']]);
  for(const invalid of [null,results.slice(1),[results[0],results[0],results[1]],
    [...results.slice(1),{id:'memory',correct:0}],[...results.slice(1),{id:'bad',correct:true}]]){
    assert.deepEqual(record(rounds,invalid),rounds);
  }
  const safe=history([null,{},['memory','memory'],['bad'],['metric'],[],[],[],[],['memory']]);
  assert.deepEqual(plain(safe),[['metric'],[],[],[],[]]);
  assert.deepEqual(plain(record(safe,results)),[['memory'],['metric'],[],[],[]]);
  assert.deepEqual(plain(record([],results.map(r=>({...r,correct:true})))),[[]]);
  history(rounds)[0].push('metric');
  assert.deepEqual(plain(rounds),[['memory']]);
});

test('ADR-067 · recorrência, desempate, duas rodadas sem erro e contraste',()=>{
  const {recommend}=LAB.capacity.training;
  for(const rows of [[],[['metric']], [[],[],['memory'],['memory'],['memory']]]){
    assert.equal(recommend(rows),null);
  }
  const rows=[['memory'],['metric'],['metric','memory']];
  const plan=recommend(rows,()=>0);
  assert.equal(plan.focus,'memory');
  assert.equal(plan.misses,2);
  assert.equal(plan.total,3);
  assert.deepEqual(plain(plan.ids),['memory','metric']);
  assert.deepEqual(plain(recommend(rows,()=>0.99).ids),['ceiling','memory']);
  assert.equal(recommend([...rows,['metric']]).focus,'metric');
  assert.equal(recommend([['metric','memory'],['memory','metric']]).focus,'metric');
});

test('ADR-068 · nove combinações isolam as causas e admitem recuperação no pico',()=>{
  const scenarios=[
    ['A',900,5,5,375,2048,150],
    ['B',1500,4,7,625,3072,250],
    ['C',1800,5,10,600,4096,300]
  ];
  assert.deepEqual(plain(LAB.capacity.profileIds),scenarios.map(row=>row[0]));
  for(const [profile,demand,maximum,gi,cpu,mi,small] of scenarios){
    for(const id of ['metric','memory','ceiling']){
      const run=LAB.capacity.incident(id,'pt',Date.now,profile);
      const s=run.initial;
      assert.equal(s.ok,false);
      assert.equal(s.demand,demand);
      assert.equal(s.nodeMi,gi*1024);
      assert.equal(run.session.C.get('HorizontalPodAutoscaler','shop','checkout').spec.maxReplicas,maximum);
      assert.equal(s.checks.hpa,true);
      if(id==='metric'){
        assert.equal(s.utilization,null);
        assert.equal(s.pending,0);
        assert.equal(s.ready,2);
      }else if(id==='memory'){
        assert.equal(s.requestMi,mi);
        assert.equal(s.requestCpu,cpu);
        assert.equal(s.ready,2);
        assert.equal(s.pending,s.desired-2);
        assert.ok(s.pending>0);
        assert.match(capacityExec(run,'get events'),/Insufficient memory/);
      }else{
        assert.equal(s.requestCpu,small);
        assert.equal(s.ready,maximum);
        assert.equal(s.pending,0);
        assert.ok(s.utilization>60);
      }
      assert.equal(run.verify(id).correct,true);
      capacityExec(run,capacityResources(cpu));
      const repaired=run.verify(id);
      assert.equal(repaired.recovered,true,profile+' '+id);
      assert.equal(repaired.current.utilization,60);
      const retry=run.restart();
      assert.equal(retry.profile.id,profile);
      assert.deepEqual(plain(retry.initial),plain(s));
      assert.equal(retry.verify('metric').choice,id);
    }
  }
});

test('ADR-068 · o teto do perfil importa e não altera o exercício clássico',()=>{
  const run=LAB.capacity.incident('ceiling','en',Date.now,'B');
  capacityExec(run,capacityResources(500));
  assert.equal(run.read().ready,4);
  assert.equal(run.read().checks.load,false);
  capacityExec(run,capacityResources(750));
  assert.equal(run.read().ok,true);
  const classic=LAB.capacity.incident('ceiling');
  assert.equal(classic.initial.demand,1200);
  assert.equal(classic.initial.nodeMi,8192);
  assert.equal(classic.initial.ready,6);
  assert.throws(()=>LAB.capacity.incident('memory','en',Date.now,'unknown'),{name:'RangeError'});
});

test('ADR-069 · previsão sem teto e pico de referência isolado da recuperação',()=>{
  for(const [profile,cpu,required,ready,utilization] of [
    ['A',375,3,3,60],['B',625,5,4,75],['C',600,6,5,72]
  ]){
    const run=LAB.capacity.incident('memory','pt',Date.now,profile);
    run.verify('memory');
    // Em A até o limit recuperado é menor que o request de referência.
    capacityExec(run,capacityResources(cpu,256,512,cpu));
    const before=run.verify('memory');
    assert.equal(before.recovered,true);
    const trial=run.referencePeak();
    assert.equal(trial.required,required);
    const peak=trial.peak;
    assert.equal(peak.demand,run.profile.demand);
    assert.equal(peak.nodeMi,run.profile.nodeGi*1024);
    assert.equal(peak.requestCpu,500);
    assert.equal(peak.limitCpu,1000);
    assert.equal(peak.requestMi,256);
    assert.equal(peak.limitMi,512);
    assert.equal(peak.target,60);
    assert.equal(peak.desired,ready);
    assert.equal(peak.ready,ready);
    assert.equal(peak.pending,0);
    assert.equal(peak.utilization,utilization);
    assert.equal(peak.checks.load,required<=run.profile.maxReplicas);
    assert.deepEqual(run.referencePeak(),trial);
    assert.deepEqual(run.verify('metric'),before);
  }
});

test('ADR-070 · 1 mCPU abaixo do mínimo exige outra réplica apesar dos 60% exibidos',()=>{
  for(const [id,minimum,ceiling,belowPercent] of [
    ['A',300,5,'60.2'],['B',625,4,'60.1'],['C',600,5,'60.1']
  ]){
    const run=LAB.capacity.incident('ceiling','pt',Date.now,id);
    run.verify('ceiling');
    capacityExec(run,capacityResources(id==='A'?500:750,384,768,900));
    const before=run.verify('ceiling');
    assert.equal(before.recovered,true);
    const reference=run.referencePeak();
    const result=run.requestBoundary();
    assert.equal(result.minimum,minimum);
    for(const [sample,cpu,required,percent,meetsTarget] of [
      [result.at,minimum,ceiling,'60.0',true],
      [result.below,minimum-1,ceiling+1,belowPercent,false]
    ]){
      const {peak}=sample;
      assert.equal(peak.requestCpu,cpu);
      assert.equal(peak.requestMi,256);
      assert.equal(peak.limitCpu,1000);
      assert.equal(peak.limitMi,512);
      assert.equal(peak.demand,run.profile.demand);
      assert.equal(sample.required,required);
      assert.equal(peak.desired,ceiling);
      assert.equal(peak.ready,ceiling);
      assert.equal(peak.pending,0);
      assert.equal(peak.utilization,60);
      assert.equal((100*peak.demand/(peak.ready*cpu)).toFixed(1),percent);
      assert.equal(peak.checks.load,meetsTarget);
      assert.equal(peak.ok,meetsTarget);
    }
    assert.deepEqual(run.referencePeak(),reference);
    assert.deepEqual(run.verify('memory'),before);
  }
});

test('ADR-071 · dois planos isolados mantêm a meta com reservas de memória distintas',()=>{
  for(const [id,ceiling,minimum,replicas,totalCpu,fixedMi,referenceMi] of [
    ['A',5,300,3,1500,1280,768],
    ['B',4,625,5,2500,1024,1280],
    ['C',5,600,6,3000,1280,1536]
  ]){
    const run=LAB.capacity.incident('ceiling','pt',Date.now,id);
    const before=run.verify('ceiling');
    const {profile,fixed,reference}=LAB.capacity.comparePlans(id,'pt');
    assert.equal(profile.maxReplicas,ceiling);
    assert.equal(fixed.ceiling,ceiling);
    assert.equal(fixed.peak.requestCpu,minimum);
    assert.equal(fixed.peak.ready,ceiling);
    assert.equal(fixed.totalMi,fixedMi);
    assert.equal(reference.ceiling,Math.max(ceiling,replicas));
    assert.equal(reference.peak.requestCpu,500);
    assert.equal(reference.peak.ready,replicas);
    assert.equal(reference.totalMi,referenceMi);
    for(const plan of [fixed,reference]){
      assert.equal(plan.totalCpu,totalCpu);
      assert.equal(plan.peak.ok,true);
      assert.equal(plan.peak.utilization,60);
      assert.equal(plan.peak.pending,0);
      assert.equal(plan.peak.demand,profile.demand);
      assert.equal(plan.peak.nodeMi,profile.nodeGi*1024);
    }
    assert.deepEqual(run.verify('memory'),before);
    assert.deepEqual(run.requestBoundary().at.peak,fixed.peak);
    assert.equal(run.referencePeak().peak.ready,Math.min(ceiling,replicas));
  }
  for(const id of ['classic','unknown',null,{id:'B'}]){
    assert.throws(()=>LAB.capacity.comparePlans(id),{name:'RangeError'});
  }
});

test('ADR-071 · o teto alternativo fica restrito à comparação',()=>{
  const {profile}=LAB.capacity.incident('memory','pt',Date.now,'B');
  assert.throws(()=>LAB.capacity.start('pt',Date.now,undefined,{...profile,maxReplicas:5}),{name:'RangeError'});
  const session=LAB.capacity.start('pt',Date.now,undefined,profile,5).session;
  assert.equal(session.C.get('HorizontalPodAutoscaler','shop','checkout').spec.maxReplicas,4);
  assert.equal(LAB.capacity.incident('ceiling').initial.ready,6);
});

test('ADR-072 · o agendamento separa requests desejados e reservas dos Pods prontos',()=>{
  for(const [id,fixedReady,referenceReady] of [['A',3,3],['B',4,4],['C',5,6]]){
    const original=LAB.capacity.comparePlans(id);
    const heavy=LAB.capacity.comparePlans(id,'pt',Date.now,1536);
    for(const [key,ready] of [['fixed',fixedReady],['reference',referenceReady]]){
      const base=original[key],plan=heavy[key],{peak}=plan;
      const pending=base.peak.desired-ready;
      assert.equal(base.peak.requestMi,256);
      assert.equal(base.peak.limitMi,512);
      assert.equal(base.requestedMi,base.totalMi);
      assert.equal(peak.requestMi,1536);
      assert.equal(peak.limitMi,1536);
      assert.equal(peak.desired,base.peak.desired);
      assert.equal(peak.ready,ready);
      assert.equal(peak.pending,pending);
      assert.equal(peak.ok,pending===0);
      assert.equal(peak.checks.available,pending===0);
      assert.equal(peak.utilization>60,pending>0);
      assert.equal(peak.checks.hpa,true);
      assert.equal(peak.checks.resources,true);
      assert.equal(plan.requestedCpu,base.totalCpu);
      assert.equal(plan.requestedMi,peak.desired*1536);
      assert.equal(plan.totalMi,ready*1536);
      assert.equal(plan.totalCpu,ready*base.peak.requestCpu);
      assert.equal(plan.requestedMi>peak.nodeMi,pending>0);
    }
    assert.deepEqual(LAB.capacity.comparePlans(id,'en',Date.now,256),original);
  }
  for(const invalid of [null,0,512,1536.5,'1536',NaN]){
    assert.throws(()=>LAB.capacity.comparePlans('A','pt',Date.now,invalid),{name:'RangeError'});
  }
});

test('ADR-073 · o último MiB que cabe depende das reservas anteriores ao checkout',()=>{
  for(const [id,blocked,expected] of [['A','fixed',1010],['B','reference',1419],['C',null,null]]){
    const base=LAB.capacity.comparePlans(id);
    const heavy=LAB.capacity.comparePlans(id,'pt',Date.now,1536);
    for(const key of ['fixed','reference']){
      assert.equal(base[key].boundary,null);
      const {peak,boundary}=heavy[key];
      if(key!==blocked){
        assert.equal(boundary,null);
        continue;
      }
      const {otherMi,maximum,at,above}=boundary;
      assert.equal(otherMi,70);
      assert.equal(maximum,expected);
      assert.ok(maximum*peak.desired+otherMi<=peak.nodeMi);
      assert.ok((maximum+1)*peak.desired+otherMi>peak.nodeMi);
      for(const [sample,extra] of [[at,0],[above,1]]){
        assert.equal(sample.requestMi,maximum+extra);
        assert.equal(sample.requestCpu,peak.requestCpu);
        assert.equal(sample.limitMi,1536);
        assert.equal(sample.demand,peak.demand);
        assert.equal(sample.checks.hpa,true);
        assert.equal(sample.desired,peak.desired);
        assert.equal(sample.ready,peak.desired-extra);
        assert.equal(sample.pending,extra);
        assert.equal(sample.ok,extra===0);
      }
      assert.equal(peak.requestMi,1536);
      assert.equal(peak.pending,id==='A'?2:1);
    }
  }
});

test('ADR-074 · memória adicional para o próximo Pod e para todos parte do nó original',()=>{
  for(const [id,key,free,expected] of [
    ['A','fixed',442,[[1094,4],[2630,5]]],
    ['B','reference',954,[[582,5]]]
  ]){
    const {peak,boundary}=LAB.capacity.comparePlans(id,'pt',Date.now,1536)[key];
    const before=plain(peak);
    assert.equal(boundary.freeMi,free);
    const steps=boundary.growth();
    assert.equal(steps.length,expected.length);
    for(const [i,[extra,ready]] of expected.entries()){
      const {extraMi,at,below}=steps[i];
      assert.equal(extraMi,extra);
      for(const [sample,subtract] of [[at,0],[below,1]]){
        assert.equal(sample.nodeMi,peak.nodeMi+extra-subtract);
        assert.equal(sample.ready,ready-subtract);
        assert.equal(sample.pending,peak.desired-sample.ready);
        assert.equal(sample.ok,sample.ready===peak.desired);
        assert.equal(sample.checks.hpa,true);
        for(const field of ['desired','requestCpu','limitCpu','requestMi','limitMi','demand','target','nodeCpu']){
          assert.equal(sample[field],peak[field],field);
        }
      }
    }
    assert.deepEqual(boundary.growth(),steps);
    assert.deepEqual(plain(peak),before);
    assert.deepEqual(plain(LAB.capacity.comparePlans(id,'pt',Date.now,1536)[key].peak),before);
  }
});

test('ADR-075 · um Pod precisa caber em um único nó mesmo com folga total suficiente',()=>{
  for(const [id,key,firstFree,same,minimum] of [
    ['A','fixed',442,2630,3072],['B','reference',954,582,1536]
  ]){
    const {peak,boundary}=LAB.capacity.comparePlans(id,'pt',Date.now,1536)[key];
    const before=plain(peak);
    const larger=boundary.growth().at(-1);
    const trials=boundary.split();
    assert.equal(trials.length,2);
    assert.equal(larger.extraMi,same);
    assert.equal(larger.at.ready,5);
    for(const [i,{secondMi,peak:sample,nodes}] of trials.entries()){
      assert.equal(secondMi,i?minimum:same);
      assert.deepEqual(plain(nodes.map(n=>n.name)),['node-1','node-2']);
      assert.equal(nodes[0].ready,peak.ready);
      assert.equal(nodes[0].freeMi,firstFree);
      assert.equal(nodes[1].ready,Math.floor(secondMi/peak.requestMi));
      assert.equal(nodes[1].freeMi,secondMi%peak.requestMi);
      assert.equal(sample.ready,4+i);
      assert.equal(sample.pending,1-i);
      assert.equal(sample.checks.hpa,true);
      assert.equal(sample.ok,i===1);
      for(const field of ['nodeMi','demand','requestMi','limitMi','requestCpu','limitCpu','desired','target']){
        assert.equal(sample[field],peak[field],field);
      }
    }
    assert.equal(trials[0].nodes.reduce((sum,n)=>sum+n.freeMi,0),peak.requestMi);
    assert.ok(trials[0].nodes.every(n=>n.freeMi<peak.requestMi));
    assert.deepEqual(plain(peak),before);
    assert.deepEqual(boundary.growth().at(-1),larger);
    assert.deepEqual(plain(LAB.capacity.comparePlans(id,'pt',Date.now,1536)[key].peak),before);
  }
});
