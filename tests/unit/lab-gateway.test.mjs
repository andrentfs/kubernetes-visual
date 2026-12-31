// Gateway API no laboratório (ADR-043): os CRDs só existem na sessão que os instala, e a rota vale pelo que faz com o tráfego.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';

const w = loadSite(['js/term/jsonpath.js', 'js/term/query.js', 'js/term/shell.js', 'assets/vendor/js-yaml/js-yaml.umd.min.js', 'data/lab/schema.js', 'data/lab/explain.js', 'data/lab/help.js', 'data/lab/host.js',
  'js/lab/cluster.js', 'js/lab/kubectl.js', 'js/lab/kustomize.js', 'js/lab/host.js', 'js/lab/helm.js', 'assets/vendor/re2js/index.umd.js','js/lab/session.js']), LAB = w.K8SLAB;
const plain = x => JSON.parse(JSON.stringify(x));
const apply = t => `cat <<'EOF' | kubectl apply -f -\n${t.trim()}\nEOF`;
const gateway = (from = 'All', extra = '') => apply(`apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: public, namespace: infra}
spec:
  gatewayClassName: nginx
  listeners:
  - {name: http, port: 80, protocol: HTTP, allowedRoutes: {namespaces: {from: ${from}}}${extra}}`);
const rule = (path, name, port, type = 'PathPrefix') => `{matches: [{path: {type: ${type}, value: ${path}}}], backendRefs: [{name: ${name}, port: ${port}}]}`;
const route = ({ parent = '{name: public, namespace: infra}', hosts = '[shop.example.com]', rules = [rule('/', 'web', 80), rule('/cart', 'cart', 8080)] } = {}) => apply(`apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: shop, namespace: store}
spec:
  parentRefs: [${parent}]
  hostnames: ${hosts}
  rules: [${rules.join(', ')}]`);
function session(gw = gateway()) {
  const setup = ['kubectl create namespace infra', 'kubectl create namespace store', 'kubectl create service clusterip web --tcp=80 -n store', 'kubectl create service clusterip cart --tcp=8080:80 -n store', gw];
  const s = LAB.session({ task: { world: C => C.installGatewayAPI(), setup, checks: [] } });
  assert.deepEqual(plain(s.setup.filter(x => x.err)), []);
  return s;
}
const conditions = s => Object.fromEntries((s.C.get('HTTPRoute', 'store', 'shop').status?.parents[0].conditions || []).map(c => [c.type, c.reason]));
const to = (s, path, host = 'shop.example.com') => { const r = LAB.httpRoute(s.C, 'infra', 'public', host, path); return r && r.backends.map(b => b.name + ':' + b.port).join(); };

test('gateway · sem instalar os CRDs, o cluster não conhece os tipos', () => {
  const s = LAB.session();
  assert.doesNotMatch(s.exec('kubectl api-resources').txt, /gateway/i);
  for (const t of ['gateway', 'gtw', 'gc', 'httproutes', 'httproute.gateway.networking.k8s.io'])
    assert.equal(s.exec('kubectl get ' + t).txt, `error: the server doesn't have a resource type "${t}"`);
  assert.match(s.exec(route()).txt, /no matches for kind "HTTPRoute" in version "gateway\.networking\.k8s\.io\/v1"\nensure CRDs are installed first$/);
  assert.ok(![...LAB.KINDS].some(k => k.crd));
  assert.throws(() => s.C.create({ kind: 'Gateway', metadata: { name: 'x' } }), /could not find the requested resource/);
  // Uma sessão com os CRDs não muda a outra.
  session();
  assert.doesNotMatch(s.exec('kubectl api-resources').txt, /gateway/i);
});

test('gateway · instalar só acrescenta os três tipos ao api-resources', () => {
  const lines = s => s.exec('kubectl api-resources --no-headers').txt.split('\n').map(l => l.trim().split(/\s+/).join(' '));
  const before = lines(LAB.session()), after = lines(session());
  assert.deepEqual(after.filter(l => !before.includes(l)), ['gatewayclasses gc gateway.networking.k8s.io/v1 false GatewayClass', 'gateways gtw gateway.networking.k8s.io/v1 true Gateway', 'httproutes gateway.networking.k8s.io/v1 true HTTPRoute']);
  assert.deepEqual(before.filter(l => !after.includes(l)), []);
});

test('gateway · colunas, padrões do CRD e status', () => {
  const s = session();
  assert.equal(s.exec(route()).txt, 'httproute.gateway.networking.k8s.io/shop created');
  assert.match(s.exec('kubectl get httproute -n store').txt, /^NAME +HOSTNAMES +AGE\nshop +\["shop\.example\.com"\] +\S+$/);
  assert.match(s.exec('kubectl get gtw -n infra').txt, /^NAME +CLASS +ADDRESS +PROGRAMMED +AGE\npublic +nginx +172\.\S+ +True +\S+$/);
  assert.match(s.exec('kubectl get gc').txt, /^NAME +CONTROLLER +ACCEPTED +AGE\nnginx +\S+ +True +\S+$/);
  const r = plain(s.C.get('HTTPRoute', 'store', 'shop'));
  assert.deepEqual(r.spec.parentRefs, [{ name: 'public', namespace: 'infra', group: 'gateway.networking.k8s.io', kind: 'Gateway' }]);
  assert.deepEqual(r.spec.rules[0].backendRefs, [{ name: 'web', port: 80, group: '', kind: 'Service', weight: 1 }]);
  assert.deepEqual(conditions(s), { Accepted: 'Accepted', ResolvedRefs: 'ResolvedRefs' });
  assert.equal(s.C.get('Gateway', 'infra', 'public').status.listeners[0].attachedRoutes, 1);
  assert.match(s.exec('kubectl describe httproute shop -n store').txt, /API Version: +gateway\.networking\.k8s\.io\/v1[\s\S]*Parent Refs:[\s\S]*Reason: +Accepted/);
  assert.match(s.exec(route()).txt, /unchanged$/);
  s.exec('kubectl delete httproute shop -n store');
  assert.equal(s.C.get('Gateway', 'infra', 'public').status.listeners[0].attachedRoutes, 0);
});

test('gateway · erros comuns do manifesto são recusados', () => {
  const s = session();
  for (const [r, message] of [
    [{ rules: [rule('/', 'web', 80, 'Prefix')] }, 'spec.rules[0].matches[0].path.type: Unsupported value: "Prefix": supported values: "Exact", "PathPrefix", "RegularExpression"'],
    [{ rules: [rule('cart', 'web', 80)] }, 'value must be an absolute path and start with \'/\''],
    [{ rules: ['{backendRefs: [{name: web}]}'] }, 'Must have port for Service reference'],
    [{ rules: [rule('/', 'web', '"80"')] }, 'spec.rules[0].backendRefs[0].port in body must be of type integer: "string"'],
    [{ rules: ['{backendRefs: [{service: web, port: 80}]}'] }, 'unknown field "spec.rules[0].backendRefs[0].service"'],
    [{ parent: '{namespace: infra}' }, 'spec.parentRefs[0].name: Required value'],
    [{ hosts: '[Shop_1]' }, 'spec.hostnames[0] in body should match'],
  ]) {
    const x = s.exec(route(r));
    assert.ok(x.err, message);
    assert.ok(x.txt.includes(message), x.txt);
  }
  assert.equal(s.C.list('HTTPRoute', 'store').length, 0);
});

test('gateway · o status diz por que a rota não funciona', () => {
  for (const [gw, r, want] of [
    [gateway('Same'), {}, { Accepted: 'NotAllowedByListeners' }],
    [gateway(), { parent: '{name: public, namespace: infra, sectionName: https}' }, { Accepted: 'NoMatchingParent' }],
    [gateway('All', ', hostname: "*.example.org"'), {}, { Accepted: 'NoMatchingListenerHostname' }],
    [gateway(), { rules: [rule('/', 'nope', 80)] }, { ResolvedRefs: 'BackendNotFound' }],
    [gateway(), { rules: ['{backendRefs: [{name: web, namespace: infra, port: 80}]}'] }, { ResolvedRefs: 'RefNotPermitted' }],
    [gateway(), { parent: '{name: public}' }, {}],
  ]) {
    const s = session(gw);
    assert.ok(!s.exec(route(r)).err);
    const got = conditions(s);
    if (!Object.keys(want).length) assert.deepEqual(got, {});
    for (const [k, v] of Object.entries(want)) assert.equal(got[k], v);
    if (got.Accepted !== 'Accepted') assert.equal(to(s, '/'), null);
  }
});

test('gateway · o tráfego segue host, caminho exato e prefixo mais longo', () => {
  const s = session();
  s.exec(route({ rules: [rule('/', 'web', 80), rule('/cart/', 'cart', 8080), rule('/cart/exact', 'web', 80, 'Exact')] }));
  assert.deepEqual(['/', '/cart', '/cart/items', '/cartoon', '/cart/exact'].map(p => to(s, p)), ['web:80', 'cart:8080', 'cart:8080', 'web:80', 'web:80']);
  assert.equal(to(s, '/', 'other.example.com'), null);
  s.exec(route({ hosts: '["*.example.com"]' }));
  assert.equal(to(s, '/', 'a.b.example.com'), 'web:80');
  assert.equal(to(s, '/', 'example.com'), null);
});
