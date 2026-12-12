import { test } from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';
const {K8S_DISRUPTIONS:D,K8SSIM_NODEFAIL:NF}=loadSite(['js/sim/engine.js','js/sim/nodefail.js','js/sim/disruptions.js']);
const pair=(a,b,min=2)=>D.create([{type:a,min},{type:b,min}]);

test('restart mantém o pod, exclusão cria outra identidade até no mesmo node',()=>{
  const sim=pair('restart','delete',3);
  const [a,b]=sim.seek(4).state;
  assert.equal(a.restarts,1);
  assert.equal(a.replacement,null);
  assert.equal(b.original,'gone');
  assert.equal(b.replacement.node,2);
  assert.equal(D.stats(b,4).serving,2);
  const end=sim.seek(7).state;
  assert.equal(D.stats(end[1],7).serving,3);
  assert.equal(D.stats(end[0],7).reduced,3);
  assert.equal(D.stats(end[1],7).reduced,6);
});

test('drain e eviction respeitam o PDB, só drain impede novos agendamentos',()=>{
  for (const min of [2,3]) {
    const rows=pair('drain','evict',min).seek(7).state;
    assert.equal(rows[0].node,'cordoned');
    assert.equal(rows[1].node,'ready');
    for(const row of rows) {
      assert.equal(row.decision,min===2?'allowed':'denied');
      if(min===3) {
        assert.equal(row.replacement,null);
        assert.equal(row.original,'ready');
        assert.equal(D.stats(row,7).reduced,0);
      } else assert.equal(row.replacement.node,row.type==='drain'?0:2);
    }
  }
});

test('falha reproduz S2, inclusive a janela de endpoints obsoletos, e ignora o PDB',()=>{
  const sim=pair('failure','shutdown',3), original=NF.create();
  original.down(2);
  for(const t of [0,1,3,4,9,50,51,350,351,355,356]){
    const [failure,shutdown]=sim.seek(t).state;
    const expected=NF.stats(original.seek(t).state);
    assert.equal(D.stats(failure,t).serving,expected.eps-expected.failing);
    assert.equal(D.stats(failure,t).endpoints,expected.eps);
    if(t>=9)assert.equal(shutdown.replacement.ready,true);
  }
  assert.equal(sim.get().state[0].original,'terminating');
  assert.equal(D.stats(sim.get().state[0],356).reduced,355);
});

test('cada par permite pular eventos, voltar e reproduzir a mesma linha do tempo',()=>{
  for(const type of D.types){
    const sim=D.create([{type,min:2},{type,min:3}]);
    const seen=[];
    while(sim.nextEventAt()!=null)seen.push(sim.seek(sim.nextEventAt()));
    for(const snap of seen.reverse())assert.deepEqual(sim.seek(snap.t).state,snap.state);
    assert.equal(sim.restart().state[0].original,'ready');
  }
});
