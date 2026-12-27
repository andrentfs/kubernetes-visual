// Laboratório prático (ADR-043): o simulador responde como o kubectl real, e toda tarefa tem solução e correção que funcionam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSite, ROOT } from '../tools/load.mjs';
import { CORPUS, MANIFESTS, corefiles, normalize } from '../tools/lab-corpus.mjs';

const FILES = ['js/term/jsonpath.js', 'js/term/query.js', 'js/term/shell.js', 'assets/vendor/js-yaml/js-yaml.umd.min.js', 'data/lab/schema.js', 'data/lab/explain.js', 'data/lab/help.js','data/lab/host.js',
  'data/lab/tasks.js', 'js/lab/cluster.js', 'js/lab/kubectl.js', 'js/lab/kustomize.js', 'js/lab/host.js', 'js/lab/helm.js', 'js/lab/session.js', 'js/lab/vim.js', 'js/lab/oncall.js', 'js/lab/ui.js'];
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
