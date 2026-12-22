// JSONPath, custom-columns, --sort-by e objetos simulados (ADR-042), sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSite } from '../tools/load.mjs';

const site = loadSite(['data/meta.js', 'i18n/pt.js', 'i18n/en.js', 'data/scenes.js', 'js/term/lessons.js', 'js/term/practice.js', 'js/term/files.js', 'js/term/jsonpath.js', 'js/term/query.js', 'js/term/objects.js', 'js/term/shell.js', 'js/term/editor.js', 'js/term/deployment.js', 'js/term/completion.js', 'js/term/engine.js', 'js/term/guide.js']);
const { K8STERM, K8SJsonPath: J } = site;
const official = JSON.parse(readFileSync(new URL('./jsonpath-official.json', import.meta.url)));

const slab = (id, lb) => ({ t: 'slab', id, lb });
const pod = (id, lb, host, st, b) => ({ t: 'block', pod: 1, id, lb, host, b, st });
const hostOf = (e, slabs) => slabs.find(s => s.id === e.host);
const nodes = [slab('n0', 'node-1'), slab('n1', 'node-2'), slab('n2', 'node-3')];
const load = (lesson, step, e = [], lang = 'pt') => K8STERM._load({ lesson, step: step - 1, lang, hostOf, sc: { e: [...nodes, ...e] } });
const run = cmd => K8STERM._exec(cmd);
const scene = [pod('a0', 'api', 'n0'), pod('a1', 'api', 'n1'), pod('w0', 'web', 'n2'), pod('w1', 'web', 'n2', 'pend')];

test('ADR-042 · mesma saída e mesmas mensagens do pacote oficial', () => {
  // O Go sorteia a ordem dos campos de um mapa; nesses modelos compara-se o conjunto de valores.
  const sorted = s => s.split(' ').sort().join(' ');
  for (const [template, out, error] of official.casos) {
    let mine, message = null;
    try { mine = J.run(template, official.data); } catch (e) { assert.ok(e.jsonpath, template + ': ' + e.stack); message = e.message; }
    if (error) assert.equal(message, error, template);
    else {
      assert.equal(message, null, template);
      if (/\.\.|\.\*/.test(template)) assert.equal(sorted(mine), sorted(out), template);
      else assert.equal(mine, out, template);
    }
  }
});

test('ADR-042 · erros aparecem como no kubectl, com a dica do terminal', () => {
  load('jsonpath', 6, scene);
  const r = run("kubectl get pods -o jsonpath='{range .items[*}'");
  assert.equal(r.err, 1);
  assert.match(r.txt, /^error: error parsing jsonpath/);
  assert.match(run("kubectl get pods -o jsonpath='{.items[9].metadata.name}'").txt, /array index out of bounds/);
  const typo = run("kubectl get pods -o jsonpath='{.items[*].metadata.nome}'");
  assert.ok(!typo.err);
  assert.equal(typo.txt, '');
  assert.match(typo.note, /campo não existe/);
});

test('ADR-042 · custom-columns, --no-headers e --sort-by', () => {
  load('jsonpath', 10, scene);
  assert.deepEqual(run('kubectl get pods -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName').txt.split('\n').map(l => l.split(/\s+/)),
    [['POD', 'NODE'], ['api-7d9', 'node-1'], ['api-x2k', 'node-2'], ['web-5f6', 'node-3'], ['web-q8z', '<none>']]);
  assert.equal(run('kubectl get pods --no-headers -o custom-columns=POD:.metadata.name').txt.split('\n')[0], 'api-7d9');
  const byAge = run('kubectl get pods --sort-by=.metadata.creationTimestamp').txt.split('\n').slice(1).map(l => l.split(/\s+/)[0]);
  assert.deepEqual(byAge, ['api-7d9', 'web-5f6', 'api-x2k', 'web-q8z']);
});

test('ADR-042 · nodes, Secret e RBAC respondem com os campos da API', () => {
  load('jsonpath', 9, scene);
  assert.equal(run(`kubectl get nodes -o jsonpath='{.items[*].status.addresses[?(@.type=="InternalIP")].address}'`).txt, '192.168.1.10 192.168.1.11 192.168.1.12 192.168.1.13');
  load('jsonpath', 11, [...scene, { t: 'block', id: 'sec', lb: 'Secret', b: ['db-cred'] }]);
  assert.equal(run("kubectl get secret db-cred -o jsonpath='{.data.password}' | base64 -d").txt, 's3nh4');
  assert.equal(run("kubectl get secret db-cred -o jsonpath='{.items[0].data.password}'").txt, '');
  load('rbac', 1);
  const admins = run(`kubectl get clusterrolebindings -o jsonpath='{range .items[?(@.roleRef.name=="cluster-admin")]}{.subjects[*].name}{"\\n"}{end}'`).txt.trim().split('\n');
  assert.deepEqual(admins, ['system:masters', 'ana', 'ci-bot']);
});

test('ADR-042 · o que o passo muda no node aparece na consulta', () => {
  load('sched', 8);
  assert.equal(run("kubectl get node node-3 -o jsonpath='{.spec.taints[0].key}={.spec.taints[0].value}:{.spec.taints[0].effect}'").txt, 'gpu=true:NoSchedule');
  assert.match(run('kubectl describe node node-3').txt, /Taints:\s+gpu=true:NoSchedule/);
  load('sched', 5);
  assert.equal(run(`kubectl get nodes -o jsonpath='{.items[?(@.metadata.labels.disktype=="ssd")].metadata.name}'`).txt, 'node-2');
  load('sched', 10);
  assert.match(run('kubectl get nodes').txt, /node-2\s+Ready,SchedulingDisabled/);
});

test('kubectl top --sort-by põe o maior consumo primeiro e só aceita cpu ou memory', () => {
  load('observ', 5, scene);
  const values = run('kubectl top pods --sort-by=cpu').txt.split('\n').slice(1).map(l => parseInt(l.split(/\s+/)[1]));
  assert.deepEqual(values, [...values].sort((a, b) => b - a));
  assert.match(run('kubectl top pods --sort-by=name').txt, /--sort-by accepts only cpu or memory/);
});

test('tr troca, apaga e junta caracteres depois do pipe', () => {
  load('jsonpath', 5, scene);
  assert.equal(run("kubectl get pods -o jsonpath='{.items[*].metadata.name}' | tr ' ' '\\n' | wc -l").txt, '4');
});

test('ADR-042 · help jsonpath aponta para a lição, e o curso só existe nela', () => {
  load('rbac', 1);
  assert.equal(run('help jsonpath').lesson, 'jsonpath-3');
  assert.equal(run('help jq').lesson, 'jsonpath-12');
  load('jsonpath', 6, scene);
  assert.ok(run('help jsonpath').guide);
});

test('ADR-042 · cada pergunta de lição tem PT, EN e um comando de consulta', () => {
  const { ASK, LESSONS, OV } = site.K8STERM_DATA;
  const asks = [...Object.entries(ASK), ...LESSONS.flatMap(l => Object.values(OV[l] || {}).filter(o => o?.ask).map(o => [l, o.ask]))];
  assert.ok(asks.length >= 28);
  for (const [lesson, [pt, en, cmd]] of asks) {
    assert.ok(LESSONS.includes(lesson), lesson);
    assert.match(pt, /\?/); assert.match(en, /\?/);
    assert.match(cmd, /^kubectl (get|top) .*(jsonpath|custom-columns|--sort-by)/, lesson);
  }
});
