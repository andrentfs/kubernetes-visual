// Testes unitários do terminal simulado (term.js), sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';

const { K8STERM, K8S_REF } = loadSite(['data/meta.js', 'js/term/lessons.js','js/term/practice.js', 'js/term/files.js','js/term/jsonpath.js','js/term/query.js','js/term/objects.js','js/term/shell.js', 'js/term/deployment.js','js/term/engine.js']);

// Cena mínima: 3 nodes e pods apoiados neles (host = id do slab).
const slab = (id, lb, st) => ({ t: 'slab', id, lb, st });
const pod = (id, lb, host, b, st) => ({ t: 'block', pod: 1, id, lb, host, b, st });
const hostOf = (e, slabs) => slabs.find(s => s.id === e.host);
const nodes = [slab('n0', 'node-1'), slab('n1', 'node-2'), slab('n2', 'node-3')];

function load(entities, { lesson = 'pods', step = 6, lang = 'pt' } = {}) {
  return K8STERM._load({ lesson, step, lang, hostOf, sc: { e: [...nodes, ...entities] } });
}
const run = cmd => K8STERM._exec(cmd);

test('get pods lista pods com nomes de Deployment e status Running', () => {
  load([pod('a0', 'api', 'n0'), pod('a1', 'api', 'n1'), pod('a2', 'api', 'n2')]);
  const out = run('kubectl get pods').txt.split('\n');
  assert.match(out[0], /^NAME\s+READY\s+STATUS\s+RESTARTS\s+AGE$/);
  assert.equal(out.length, 4);
  for (const l of out.slice(1)) assert.match(l, /^api-[a-z0-9]{9}-[a-z0-9]{5}\s+1\/1\s+Running\s+0\s/);
});

test('nomes são determinísticos entre cargas', () => {
  load([pod('a0', 'api', 'n0')]);
  const a = run('kubectl get pods -o name').txt;
  load([pod('a0', 'api', 'n0')]);
  assert.equal(run('kubectl get pods -o name').txt, a);
});

test('alias k, nome curto po e -o wide mostram o node', () => {
  load([pod('a0', 'api', 'n1')]);
  const t = run('k get po -o wide').txt;
  assert.match(t, /NODE/);
  assert.match(t, /node-2/);
});

test('flags antes do verbo (kubectl -n kube-system get pods)', () => {
  load([]);
  assert.match(run('kubectl -n kube-system get pods').txt, /coredns-/);
});

test('CrashLoopBackOff vem do diagrama e aparece no describe', () => {
  load([pod('a0', 'api', 'n0', ['CrashLoopBackOff', 'bad'], 'dead')]);
  const name = run('kubectl get pods -o name').txt.replace('pod/', '');
  assert.match(run('kubectl get pods').txt, /CrashLoopBackOff/);
  assert.match(run(`kubectl describe pod ${name}`).txt, /Back-off restarting failed container/);
});

test('pipes: grep -v e head', () => {
  load([pod('a0', 'api', 'n0'), pod('b0', 'db', 'n1', ['ImagePullBackOff', 'bad'], 'pend')]);
  const t = run('kubectl get pods | grep -v Running').txt;
  assert.match(t, /ImagePullBackOff/);
  assert.doesNotMatch(t, /\bRunning\b/);
  assert.equal(run('kubectl get pods | head -1').txt.split('\n').length, 1);
});

test('recurso inexistente devolve NotFound', () => {
  load([]);
  const r = run('kubectl get pod nao-existe');
  assert.equal(r.err, 1);
  assert.match(r.txt, /Error from server \(NotFound\): pods "nao-existe" not found/);
});

test('comando desconhecido avisa que é simulado', () => {
  load([]);
  const r = run('foo');
  assert.match(r.txt, /bash: foo: command not found/);
  assert.match(r.txt, /simulado/);
});

test('Secret: jsonpath + base64 -d revela o valor', () => {
  load([{ t: 'block', id: 'se', lb: 'Secret' }], { lesson: 'config', step: 4 });
  assert.equal(run("kubectl get secret db-cred -o jsonpath='{.data.password}' | base64 -d").txt, 's3nh4');
});

test('cat de arquivo é somente leitura (PT e EN)', () => {
  load([], { lang: 'pt' });
  const pt = run('cat deployment.yaml');
  assert.match(pt.txt, /kind: Deployment/);
  assert.match(pt.note, /Somente leitura/);
  load([], { lang: 'en' });
  assert.match(run('cat deployment.yaml').note, /Read-only/);
  assert.match(run('vim deployment.yaml').note, /read-only/);
});

test('dry-run gera YAML de Deployment', () => {
  load([]);
  const t = run('kubectl create deployment web --image=nginx --replicas=2 --dry-run=client -o yaml').txt;
  assert.match(t, /kind: Deployment/);
  assert.match(t, /replicas: 2/);
});

test('EndpointSlice: lista IPs dos pods prontos e filtra por service-name', () => {
  load([{ t: 'block', id: 'sv', lb: 'Service', b: ['api'] }, pod('a0', 'api', 'n0'), pod('a1', 'api', 'n1', ['readiness: no', 'bad'])], { lesson: 'service', step: 4 });
  const t = run('kubectl get endpointslices -l kubernetes.io/service-name=api').txt.split('\n');
  assert.match(t[0], /^NAME\s+ADDRESSTYPE\s+PORTS\s+ENDPOINTS\s+AGE$/);
  assert.equal(t.length, 2);
  assert.match(t[1], /^api-[a-z0-9]{5}\s+IPv4\s+8080\s+10\.244\.\d+\.\d+\s/);
});

test('Service sem pods prontos: ENDPOINTS <unset>', () => {
  load([{ t: 'block', id: 'sv', lb: 'Service', b: ['web'] }], { lesson: 'service', step: 4 });
  assert.match(run('kubectl get endpointslices').txt, /<unset>/);
});

test('get endpoints avisa que a API está deprecated desde a v1.33', () => {
  load([{ t: 'block', id: 'sv', lb: 'Service', b: ['api'] }]);
  assert.match(run('kubectl get endpoints').txt.split('\n')[0], /^Warning: v1 Endpoints is deprecated in v1\.33\+; use discovery\.k8s\.io\/v1 EndpointSlice$/);
});

test('versão simulada vem da versão de referência (data/meta.js)', () => {
  load([]);
  assert.match(run('kubectl version').txt, new RegExp('Server Version: ' + K8S_REF.patch.replace(/\./g, '\\.')));
  assert.match(run('kubectl get nodes').txt, new RegExp(K8S_REF.patch.replace(/\./g, '\\.')));
});

test('trouble-5: Service respeita namespace, seletor completo e ausência de destinos', () => {
  const state = load([{ t: 'block', id: 'sv', lb: 'Service', b: ['selector: app=wbe'] },
    pod('w0','web','n0')], { lesson: 'trouble', step: 4 });
  assert.equal(run('k -n teste describe svc web').err, 1);
  assert.equal(run('k get endpointslices --selector=kubernetes.io/service-name=absent').txt,
    run('k get endpointslices -l kubernetes.io/service-name=absent').txt);
  const cmd = 'k exec ' + state.pods[0].name + ' -- curl http://web';
  assert.equal(run(cmd).err, 1);
  state.svcs[1].selector.app='web';
  state.pods[0].ns='outro';
  assert.match(run('k get endpointslices -l kubernetes.io/service-name=web').txt, /<unset>/);
  state.pods[0].ns='default';
  assert.match(run(cmd).txt,/200 OK/);
});

test('grep trata caracteres especiais como texto e preserva contexto e caixa', () => {
  load([pod('a0', 'api', 'n0')]);
  const pods = run('kubectl get pods').txt;
  assert.equal(run('kubectl get pods | grep -i -B1 running').txt, pods);
  assert.equal(run('kubectl get pods | grep running').txt, '');
  assert.equal(run('kubectl get pods | grep .*').txt, '');
  assert.equal(run('kubectl get pods | grep -v [').txt, pods);
});

test('RBAC acompanha os vínculos de Ana em cada passo',()=>{
  for(const [step,list,remove] of [[0,'yes','yes'],[4,'no','no'],[5,'yes','no'],[6,'yes','no']]){
    load([],{lesson:'rbac',step});
    assert.equal(run('k auth can-i list pods -n loja --as ana').txt,list);
    assert.equal(run('kubectl auth can-i delete pods -n financeiro --as=ana').txt,remove);
  }
  assert.match(run('k get rolebindings -n loja').txt,/ana-leitora/);
  assert.equal(run('k auth can-i list pods -A --as ana').txt,'no');
});

test('HPA usa as medições dos pods prontos da cena e aceita pipes',()=>{
  const api=[{...pod('p0','api','n0'),m:64},{...pod('p1','api','n1'),m:66}];
  load(api,{lesson:'escala',step:0});
  assert.match(run('k get hpa').txt,/No resources/);
  load(api,{lesson:'escala',step:5});
  assert.match(run('k get hpa | grep api').txt,/Deployment\/api\s+65%\/70%\s+2\s+10\s+2/);
});

test('exemplos de CKS, Helm e GitOps são locais e restritos à aula',()=>{
  load([],{lesson:'helm'});
  assert.match(run('helm list -A | grep loja').txt,/loja.*deployed/);
  assert.match(run('help').txt,/helm history loja/);
  load([],{lesson:'runtime'});
  assert.equal(run('helm list -A').err,1);
  assert.match(run('tail -f /var/log/kubernetes/audit/audit.log').txt,/"code":403/);
  load([],{lesson:'gitops'});
  assert.match(run('flux get kustomizations').txt,/Applied revision/);
  assert.equal(run('flux get unknown').err,1);
});

test('T3.1 · entrada, truncamento, concatenação e inversão linha a linha',()=>{
  load([]);
  run('echo "um | dois > três">"lista de pods"');
  run("echo 'fim' >> 'lista de pods'");
  assert.equal(run('tac < "lista de pods"|more').txt,'fim\num | dois > três');
  assert.equal(run('wc -l < "lista de pods"').txt,'2');
  run('echo novo > "lista de pods"');
  assert.equal(run('cat "lista de pods" "lista de pods"').txt,'novo\nnovo');
  assert.equal(run('echo a\\|b').txt,'a|b');
});

test('T3.1 · fotografia de pods sobrevive ao passo, idioma e clear, mas não à troca de lição',()=>{
  load([pod('p','api','n0')]);
  assert.equal(run('k get pods --no-headers > pods.txt').txt,'');
  run('clear');
  load([],{step:2,lang:'en'});
  assert.match(run('ls').txt,/pods.txt/);
  assert.equal(run('grep Running pods.txt | wc -l').txt,'1');
  assert.match(run('k get pods').txt,/No resources/);
  load([],{lesson:'config'});
  assert.equal(run('cat pods.txt').err,1);
});

test('T3.1 · erro de sintaxe não trunca, arquivos didáticos são protegidos',()=>{
  load([]);
  run('echo original > a');
  for(const line of ['echo x > a |','echo x > a | | cat','echo "x > a','echo x >','echo x > a > b','echo x > ../a','echo x > ./deployment.yaml','cat ausente','echo x | desconhecido']){
    assert.equal(run(line).err,1,line);
    assert.equal(run('cat a').txt,'original');
  }
  assert.match(run('cat deployment.yaml').txt,/kind: Deployment/);
  assert.equal(run('cat deployment.yaml | head -n 2 > copia').txt,'');
  assert.equal(run('wc -l < copia').txt,'2');
});

test('T3.1 · o exemplo de prova cria seu próprio YAML e preserva o modelo',()=>{
  load([]);
  const before=run('cat pod.yaml').txt;
  assert.equal(run('kubectl run api --image=nginx --dry-run=client -o yaml > api-demo.yaml').txt,'');
  assert.match(run('cat api-demo.yaml').txt,/kind: Pod[\s\S]*image: nginx/);
  assert.equal(run('cat pod.yaml').txt,before);
});

test('T3.2 · workspaces, editable copies and read-only originals',()=>{
  load([],{lesson:'config'});
  load([]);
  assert.equal(run('pwd').txt,'/');
  for(const cmd of ['mkdir treino','cd treino','touch a','cp /examples/deployment.yaml .','mv a b']){
    assert.equal(run(cmd).txt,'',cmd);
  }
  assert.equal(run('pwd').txt,'/treino');
  assert.match(run('ls -l').txt,/deployment.yaml/);
  assert.match(run('cat deployment.yaml').txt,/kind: Deployment/);
  assert.equal(run('echo teste | tee b | wc -l').txt,'1');
  assert.equal(run('echo linha | tee -a b').txt,'linha');
  assert.equal(run('cat b').txt,'teste\nlinha');
  assert.equal(run('rm b').txt,'');
  assert.equal(run('rm -r .').err,1);
  assert.equal(run('echo editado > deployment.yaml').txt,'');
  assert.equal(run('cat /treino/deployment.yaml').txt,'editado');
  run('cd ..');
  assert.match(run('cat deployment.yaml').txt,/kind: Deployment/);
  for(const cmd of ['rm deployment.yaml','touch examples/x','mv examples/deployment.yaml x','cd ../../','cat treino/b']){
    assert.equal(run(cmd).err,1,cmd);
  }
});

test('T3.2 · stderr follows descriptors left to right, never enters an ordinary pipe',()=>{
  load([]);
  const cmd='k get pod nao-existe';
  const msg=run(cmd).txt;
  assert.match(msg,/NotFound/);
  assert.equal(run(cmd+' 2>errors').txt,'');
  assert.equal(run(cmd+' 2>>errors').txt,'');
  assert.equal(run('cat errors').txt,msg+'\n'+msg);
  assert.equal(run(cmd+' >all 2>&1').txt,'');
  assert.equal(run('cat all').txt,msg);
  assert.equal(run(cmd+' 2>&1 >empty').txt,msg);
  assert.equal(run('cat empty').txt,'');
  assert.equal(run(cmd+' 2>&1|wc -l').txt,'1');
  assert.equal(run(cmd+' | wc -l').txt,msg+'\n0');
  assert.equal(run('cat missing 2>log').txt,'');
  assert.match(run('cat log').txt,/missing/);
  assert.equal(run('echo 2 > num').txt,'');
  assert.equal(run('cat num').txt,'2');
  for(const op of ['2>','2>&2','2>&1oops','2>bad 2>other'])assert.equal(run('echo x >num '+op).err,1);
  assert.equal(run('cat num').txt,'2');
});

test('T3.2 · failed writes at the size limit preserve the original',()=>{
  load([],{lesson:'config'});
  run('echo original > salvo');
  for(let n=0;n<8;n++)run('echo '+ 'x'.repeat(8000)+' >> grande');
  assert.equal(run('cat grande > salvo').err,1);
  assert.equal(run('cat salvo').txt,'original');
});

test('T3.3 · can-i reports missing arguments and unsupported options',()=>{
  load([],{lesson:'rbac',step:5});
  assert.match(run('k auth can-i get').txt,/Informe verbo/);
  assert.equal(run('k auth can-i get pods --oops').err,1);
  assert.equal(run('k auth can-i get pods -n loja --as=ana').txt,'yes');
  assert.equal(run('k auth can-i get pods -n loja --as=ana --subresource=log').txt,'no');
});

test('T3.4 · scale, change image, undo and reapply a saved Deployment',()=>{
  load([pod('a0','api','n0'),pod('a1','api','n1')],{lesson:'escala',step:0});
  const mission=K8STERM._practice();
  assert.ok(mission);
  assert.equal(mission.snapshot().goal,4);
  const before=mission.snapshot();
  run('k get deploy api -o yaml > antes.yaml');
  assert.match(run('cat antes.yaml').txt,/replicas: 2/);
  for(const cmd of ['k scale deploy/api --replicas=500','k scale deploy/api --replicas=-1','k set image deploy/api foo=x','k patch deploy/api -p invalid','k apply -f ausente']){
   assert.equal(run(cmd).err,1,cmd);
   assert.deepEqual(mission.snapshot(),before);
  }
  assert.match(run('k scale deploy/api --replicas=4').txt,/scaled/);
  assert.match(run('k get pods').txt,/ContainerCreating/);
  assert.equal(run('k get deploy api').confirmation,undefined);
  mission.settle();
  assert.equal(run('k get po --no-headers | wc -l').txt,'4');
  assert.match(run('k get deploy api').txt,/4\/4/);
  assert.equal(run('echo "api 4/4"').confirmation,undefined);
  assert.equal(run('k get deploy api > oculto').confirmation,undefined);
  assert.equal(run('k get pods | head -1').confirmation,undefined);
  assert.ok(run('k get deployment api').confirmation);
  mission.confirm(run('k get pods').confirmation);
  assert.equal(mission.snapshot().done,true);
  assert.match(run('k set image deployment api api=loja/api:2.0').txt,/updated/);
  assert.match(run('k get deploy api -o wide').txt,/loja\/api:2.0/);
  assert.match(run('k get pods -o yaml').txt,/loja\/api:2.0/);
  assert.equal(mission.snapshot().done,false);
  assert.match(run('k rollout undo deployment/api').txt,/rolled back/);
  assert.equal(mission.snapshot().image,before.image);
  assert.match(run("k patch deployment/api -p '{\"spec\":{\"replicas\":0}}'").txt,/patched/);
  assert.match(run('k get pods').txt,/No resources/);
  assert.match(run('k apply -f antes.yaml').txt,/configured/);
  mission.settle();
  assert.equal(mission.snapshot().ready,2);
  assert.equal(mission.snapshot().image,before.image);
});

test('T3.3 · sugestões no contexto da prática não executam mudanças',()=>{
  const {K8SCOMPLETE:C}=loadSite(['js/term/completion.js']);
  const s=load([pod('a0','api','n0')],{lesson:'escala',step:0});
  for(const [line,value] of [
   ['k set image deploy/api a','api='],['k patch deploy/api -','-p'],
   ['k get pods --namespace=ku','--namespace=kube-system'],
   ['k --namespace=default get deploy a','api'],['k get deploy api -o y','yaml'],
   ['k scale deploy/api --r','--replicas='],['k apply -','-f']
  ])assert.ok(C.suggestions(line,s).includes(value),line);
  assert.equal(K8STERM._practice().snapshot().active,false);
  assert.match(run('help').txt,/k set image deploy/);
});

test('T3.3 · opções inválidas não produzem evidências de recuperação',()=>{
  load([pod('a0','api','n0')]);
  run('k scale deploy/api --replicas=4');
  K8STERM._practice().settle();
  for(const cmd of ['k get pods -n','k get pods -o','k get deploy api --replica=4','k get pods --watchh','k logs api -c','k describe pod -l']){
    const result=run(cmd);
    assert.equal(result.err,1,cmd);
    assert.equal(result.confirmation,undefined);
  }
});

test('diff compares files and live pipelines without mutating snapshots',()=>{
  load([],{lesson:'config'});load([]);
  run('echo a > "old list"');
  run('echo c >> "old list"');
  run('echo a > new');
  run('echo b >> new');
  run('echo c >> new');
  const r=run('cat new | diff -u "old list" -');
  assert.equal(r.code,1);
  assert.equal(r.txt,'--- old list\n+++ -\n@@ -1,2 +1,3 @@\n a\n+b\n c');
  assert.equal(run('diff new new').txt,'');
  assert.equal(run('diff -q new "old list"').code,1);
  assert.equal(run('diff -x new new').err,1);
  assert.equal(run('diff new missing').err,1);
  assert.equal(run('cat "old list"').txt,'a\nc');
  run('touch empty');
  assert.match(run('diff new empty').txt,/-a\n-b\n-c$/);
});

test('numeric sort and repeated values work across pipes and files',()=>{
  load([],{lesson:'config'});load([]);
  for(const n of [2,10,2,3])run('echo '+n+' >> numbers');
  assert.equal(run('sort -nru numbers').txt,'10\n3\n2');
  assert.equal(run('sort numbers | uniq -cd').txt,'2 2');
  assert.equal(run('sort numbers | uniq -u').txt,'10\n3');
  assert.equal(run('sort -x numbers').err,1);
  assert.equal(run('uniq -x numbers').err,1);
});

test('edit validates the entire template before committing a single Deployment update',()=>{
  load([pod('a0','api','n0'),pod('a1','api','n1')],{lesson:'escala',step:0});
  const mission=K8STERM._practice(),before=mission.snapshot();
  const {editor}=run('kubectl edit deployment api -n default');
  const yaml=editor.initial;
  assert.ok(!yaml.includes('status:'));
  assert.match(editor.save(yaml).txt,/unchanged/);
  for(const value of ['','-1','1.1','13','a','01']){
    assert.equal(editor.save(yaml.replace('replicas: 2','replicas: '+value)).err,1);
  }
  for(const bad of [yaml+'\n---',yaml.replace('name: api','name: other'),yaml.replace('image: ','image: !'),yaml+'\n  replicas: 2']){
    assert.equal(editor.save(bad).err,1);
  }
  for(const cmd of ['k edit deploy/api -n other','k edit deploy/b','k edit deploy/api > bad','k edit deploy/api | cat','k edit deploy/api --bad']){
    assert.equal(run(cmd).err,1,cmd);
  }
  assert.equal(run('cat bad').err,1);
  assert.deepEqual(mission.snapshot(),before);
  const next=yaml.replace('replicas: 2','replicas: 4').replace(/image: .+/, 'image: loja/api:3');
  assert.match(editor.validate(next).txt,/2 → 4/);
  assert.deepEqual(mission.snapshot(),before);
  assert.match(editor.save(next).txt,/edited/);
  assert.equal(mission.snapshot().count,4);
  assert.equal(mission.snapshot().image,'loja/api:3');
  assert.equal(mission.snapshot().version,before.version+1);
  assert.equal(editor.save(yaml).err,1);
  const pending=run('k edit deploy/api').editor;
  mission.settle();
  assert.match(pending.save(pending.initial).txt,/unchanged/);
});

test('vi and vim respect practice file boundaries, size and explicit apply',()=>{
  load([],{lesson:'config'});
  load([pod('a0','api','n0')]);
  assert.equal(run('vim deployment.yaml').err,1);
  assert.equal(run('vi /examples/new.yaml').err,1);
  assert.equal(run('vi a > existing').err,1);
  assert.equal(run('cat existing').err,1);
  const file=run('vim "my copy.yaml"').editor;
  assert.equal(run('cat "my copy.yaml"').err,1);
  file.save('initial');
  assert.equal(file.save('a'.repeat(65537)).err,1);
  assert.equal(run('cat "my copy.yaml"').txt,'initial');
  run('k get deploy api -o yaml > api.yaml');
  const edit=run('vi api.yaml').editor;
  edit.save(edit.initial.replace('replicas: 1','replicas: 3'));
  assert.equal(K8STERM._practice().snapshot().count,1);
  assert.match(run('k apply -f api.yaml').txt,/configured/);
  assert.equal(K8STERM._practice().snapshot().count,3);
});

test('structured queries agree across jq, JSONPath, files and scene updates',()=>{
 const state=load([pod('a0','api','n0'),pod('a1','api','n1')],{lesson:'escala',step:0});
 const names=state.pods.map(p=>p.name);
 const json=cmd=>JSON.parse(run(cmd).txt);
 assert.deepEqual(json('k get pods -o json').items.map(p=>p.metadata.name),names.slice().join(' ').split(' '));
 assert.equal(json('k get pod/'+names[0]+' -o json').kind,'Pod');
 assert.equal(run("k get pods -o json | jq '.items | length'").txt,'2');
 assert.equal(run("k get pods -o json | jq '.items[0].metadata.name'").txt,JSON.stringify(names[0]));
 assert.equal(run("k get pods -o json | jq -r '.items[].metadata.name'").txt,names.join('\n'));
 assert.equal(run("k get po --output=jsonpath='{.items[*].metadata.name}'").txt,names.join(' '));
 assert.equal(run(`k get pods -o jsonpath='{range .items[*]}{.metadata.name}{"\\t"}{.spec.nodeName}{"\\n"}{end}'`).txt,names.map((n,i)=>n+'\tnode-'+(i+1)).join('\n'));
 assert.equal(run('k get pods -o json > list.json').txt,'');
 assert.equal(run("jq -r '.items[].spec.containers[0].image' list.json").txt,'loja/api:1.0\nloja/api:1.0');
 assert.equal(run("k get pods -o json | jq -r '.items[].metadata.name' | wc -l").txt,'2');
 assert.equal(run("k get pods -l app=missing -o json | jq '.items | length'").txt,'0');
 assert.equal(run("k get pods -n kube-system -o json | jq '.items[0].metadata.namespace'").txt,'"kube-system"');
 run('k scale deploy/api --replicas=4');
 assert.equal(run("k get deploy/api -o jsonpath='{.spec.replicas}'").txt,'4');
 assert.equal(run("k get deploy api -o json | jq '.status.readyReplicas'").txt,'2');
 assert.equal(run(`k get pods -o json | jq -r '.items[] | select(.status.phase == "Running") | .metadata.name'`).txt,names.join('\n'));
 assert.equal(run(`k get pods -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}'`).txt,names.join(' '));
 K8STERM._practice().settle();
 assert.equal(run("k get pods -o json | jq '.items | length'").txt,'4');
 assert.equal(run("jq '.items | length' list.json").txt,'2');
});
test('query errors give guidance and explain distinguishes fields',()=>{
 load([pod('a0','api','n0')]);
 assert.match(run('k explain pod.status.phase').txt,/Running/);
 assert.match(run('k explain deployment.spec.replicas').txt,/readyReplicas/);
 assert.match(run('k explain pod.spec').txt,/nodeName/);
 assert.equal(run('k explain pod.missing').err,1);
 assert.match(run('k get pods | jq .').txt,/-o json/);
 assert.equal(run("k get pods -o json | jq '.items.metadata.name'").err,1);
 // [] vale como o primeiro item no kubectl (tests/unit/jsonpath-official.json).
 assert.equal(run("k get pods -o jsonpath='{.items[].metadata.name}'").txt,run("k get pods -o jsonpath='{.items[0].metadata.name}'").txt);
 assert.equal(run("k get pods -o json | jq '.constructor'").txt,'null');
});

test('ADR-045 · netpol-7: podSelector sozinho só vale no namespace da política', () => {
  const ns = ['loja', 'teste', 'dados'].map((n, i) => slab('s' + i, 'ns: ' + n));
  K8STERM._load({ lesson: 'netpol', step: 6, lang: 'pt', hostOf, sc: { e: [...ns, pod('w0', 'web', 's0'), pod('bl', 'blog', 's0'), pod('x', 'web', 's1'), pod('db', 'db', 's2')] } });
  const describe = run('kubectl describe netpol allow-web -n dados').txt;
  // Mesmo formato do kubectl: um "From:" por item da lista, sem separador entre eles.
  assert.match(describe, /From:\n\s+NamespaceSelector: kubernetes\.io\/metadata\.name=loja\n\s+From:\n\s+PodSelector: app=web\n/);
  assert.doesNotMatch(describe, /----------|NamespaceSelector: <none>/);
  const nc = (name, from) => run(`kubectl exec ${name} -n ${from} -- nc -zv -w 2 db.dados 5432`).txt;
  assert.match(nc('blog-5d8f6c7b9-m4kxr', 'loja'), /open/);
  assert.match(nc('web', 'loja'), /open/);
  assert.match(nc('web-6f7c9d5b8-qzt2k', 'teste'), /timed out/);
});
