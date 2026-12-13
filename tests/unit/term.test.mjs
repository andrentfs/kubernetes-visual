// Testes unitários do terminal simulado (term.js), sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';

const { K8STERM, K8S_REF } = loadSite(['data/meta.js', 'js/term/lessons.js', 'js/term/files.js', 'js/term/engine.js']);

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
