import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';

const {K8S_PACKET:P} = loadSite(['js/term/lessons.js','js/term/files.js','js/term/engine.js',
  'js/sim/engine.js','js/sim/packet.js']);
function trace(options) {
  const sim = P.create(options);
  return sim.seek(sim.cfg.until).state.history;
}
const find = (history, id) => history.find(step => step.id === id);

test('ClusterIP muda o destino e a porta, preserva a origem e desfaz a tradução na volta', () => {
  for (const target of ['local','remote']) {
    const h = trace({target});
    const selected = find(h,'dnat');
    assert.equal(h[0].dst,'10.96.125.205:80');
    assert.equal(selected.dst, target==='local'?'10.244.0.11:8080':'10.244.1.10:8080');
    assert.equal(selected.src,h[0].src);
    assert.ok(find(h,target));
    assert.equal(find(h,'snat'),undefined);
    assert.equal(h.at(-1).src,h[0].dst);
    assert.equal(h.at(-1).dst,h[0].src);
    assert.equal(h.at(-1).result,'ok');
  }
});

test('hairpin com mascaramento volta ao próprio pod', () => {
  const h=trace({target:'self'});
  assert.equal(find(h,'hairpin').src,'10.244.0.1:42000');
  assert.equal(find(h,'hairpin').dst,'10.244.0.10:8080');
  assert.equal(h.at(-1).endpoint,'web-1');
  assert.equal(h.at(-1).dst,h[0].src);
});

test('sem destinos prontos, não há escolha, tradução ou resposta HTTP', () => {
  for(const entry of P.options.entry) {
    const h=trace({entry,target:'empty'});
    assert.equal(h.at(-1).result,'empty');
    assert.equal(h.at(-1).endpoint,null);
    assert.equal(find(h,'dnat'),undefined);
    assert.equal(find(h,'serve'),undefined);
  }
});

test('NetworkPolicy interrompe a saída na origem ou a entrada antes da aplicação', () => {
  for(const policy of ['egress','ingress']) {
    const h=trace({policy});
    assert.equal(h.at(-1).id,policy);
    assert.equal(h.at(-1).result,'blocked');
    assert.equal(!!find(h,'remote'),policy==='ingress');
    assert.equal(find(h,'serve'),undefined);
    assert.equal(h.at(-1).endpoint,'web-3');
  }
});

test('socket LB seleciona o endereço antes de o pacote sair, sem DNAT de pacote', () => {
  const h=trace({mode:'socket'});
  assert.equal(find(h,'socket').dst,'10.244.1.10:8080');
  assert.equal(find(h,'dnat'),undefined);
  assert.equal(find(h,'snat'),undefined);
  assert.equal(h.at(-1).result,'ok');
});

test('Ingress e Gateway configuram o proxy, que abre uma segunda conexão', () => {
  for (const entry of ['ingress','gateway']) {
    const h=trace({entry});
    assert.ok(find(h,entry+'TLS'));
    assert.notEqual(find(h,'proxy').src,h[0].src);
    assert.equal(find(h,'proxy').dst,'10.96.125.205:80');
    assert.equal(h.at(-1).dst,h[0].src);
    assert.equal(h.at(-1).src,h[0].dst);
  }
});

test('MetalLB L2 anuncia a VIP, o node de entrada traduz os endereços', () => {
  const h=trace({entry:'metal'});
  assert.equal(find(h,'l2').dst,'192.0.2.80:80');
  assert.equal(find(h,'snat').src,'192.0.2.11:42000');
  assert.equal(h.at(-1).src,h[0].dst);
  assert.equal(h.at(-1).dst,h[0].src);
});

test('o histórico volta exatamente ao instante escolhido e não acumula passos', () => {
  const sim=P.create({entry:'gateway',mode:'socket'});
  const first=sim.seek(3);
  const end=sim.seek(sim.cfg.until);
  assert.deepEqual(sim.seek(3),first);
  assert.deepEqual(sim.seek(sim.cfg.until),end);
  assert.equal(sim.restart().state.history.length,0);
});
