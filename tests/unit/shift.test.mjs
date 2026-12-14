import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';
const {K8SScaling}=loadSite(['js/sim/engine.js','js/sim/scaling.js','js/sim/shift.js']);
test('P1 · communication, four samples, verification and closure',()=>{
  const {sim,change}=K8SScaling.create('drill');
  const send=response=>change({response});
  const state=()=>sim.get().state.shift;
  send('ack');send('resolved');
  assert.equal(state().wrong,1);
  assert.equal(state().ack,15);
  send('inspect');send('capacity');
  change({max:23});
  send('verify');
  assert.equal(state().checked,false);
  assert.equal(state().stable,1);
  const first=sim.get();
  sim.stepForward();sim.stepForward();send('verify');
  assert.equal(state().checked,true);
  assert.ok(state().outside>0&&state().failed>0);
  send('monitoring');
  change({rps:60});
  send('finish');
  assert.equal(state().closed,false);
  for(let i=0;i<5;i++)sim.stepForward();
  send('verify');send('resolved');send('finish');
  assert.equal(state().closed,true);
  assert.equal(state().wrong,1);
  const end=sim.get();
  assert.deepEqual(sim.seek(first.t),first);
  assert.deepEqual(sim.seek(end.t),end);
});
test('P1 · telemetry gaps invalidate verification',()=>{
  const {sim,change}=K8SScaling.create('drill');
  change({max:23});
  sim.seek(105);
  change({response:'verify'});
  assert.equal(sim.get().state.shift.checked,true);
  change({metrics:false});
  assert.equal(sim.get().state.shift.checked,false);
  assert.equal(sim.get().state.shift.stable,0);
});

test('P1 · branching replaces the action at the next tick',()=>{
  const {sim,change}=K8SScaling.create('drill');
  change({max:23});
  sim.stepBack();
  change({response:'ack'});
  assert.equal(sim.get().state.max,12);
  assert.equal(sim.get().state.pending,0);
});

for(const [id,cause,fix] of [
  ['01','capacity',{max:23}],['02','database',{pool:8}],
  ['03','telemetry',{metrics:true}],['04','scheduling',{policy:'karpenter'}],
  ['05','leak',{release:'v1'}],['06','routing',{targetPort:80}],
  ['07','compound',{pool:8}]
]){
  test('Ambiente '+id+' · evidência, correção, comunicação por pessoa e replay',()=>{
    const {sim,change}=K8SScaling.create('drill',id);
    const state=()=>sim.get().state;
    const send=(response,to)=>change({response,to});
    const advance=n=>{for(let i=0;i<n;i++)sim.stepForward();};
    assert.equal(state().shift.sample.good,false);
    send('ack');send('inspect');
    send(cause==='capacity'||cause==='compound'?'telemetry':'capacity');
    assert.equal(state().shift.diagnosed,false);
    if(cause==='compound'){
      send('database');send('database');
      assert.equal(state().shift.diagnosed,false);
      send('capacity');
    }else send(cause);
    assert.equal(state().shift.diagnosed,true);
    if(id!=='01'){
      change({max:23});advance(5);
      assert.ok(state().shift.stable<4);
    }
    change(fix);advance(5);
    send('verify');
    assert.equal(state().shift.checked,true);
    assert.ok(state().recovered);
    change({rps:60});advance(7);
    send('verify');
    assert.equal(state().shift.verified,true);
    send('resolved','product');send('resolved','product');send('finish');
    assert.equal(state().shift.closed,false);
    send('resolved','infra');send('finish');
    assert.equal(state().shift.closed,true);
    const end=sim.get();
    sim.seek(0);
    assert.deepEqual(sim.seek(end.t),end);
  });
}

test('Banco · adicionar réplicas aumenta a disputa e um pool pequeno limita a vazão',()=>{
  const {sim,change}=K8SScaling.create('drill','02');
  const sample=()=>sim.get().state.shift.sample;
  const original=sample().ok;
  change({pinned:12});
  assert.ok(sample().ok<original);
  change({pool:4,pinned:null});
  assert.equal(sample().good,false);
});

test('Novo plantão · seis alternativas sem repetição e sem repetir na virada',()=>{
  const {SREShift}=loadSite(['js/sim/engine.js','js/sim/scaling.js','js/sim/shift.js']);
  let id='01';
  for(let round=0;round<6;round++){
    const seen=new Set([id]);
    for(let i=0;i<6;i++){
      id=SREShift.next(id);
      assert.ok(!seen.has(id));
      seen.add(id);
    }
    assert.deepEqual([...seen].sort(),['01','02','03','04','05','06','07']);
  }
});

test('05 · reinício dá alívio temporário e a v2 volta a exceder o limite',()=>{
  const {sim,change}=K8SScaling.create('drill','05');
  const state=()=>sim.get().state;
  change({restart:true});
  assert.equal(state().memory,128);
  assert.ok(state().shift.sample.good);
  sim.stepForward();sim.stepForward();
  assert.equal(state().memory,224);
  change({response:'verify'});
  assert.equal(state().ooms,2);
  assert.equal(state().shift.stable,0);
  assert.equal(state().shift.checked,false);
  for(let i=0;i<5;i++)change({restart:true});
  assert.equal(state().shift.stable,1);
  change({release:'v1'});
  sim.seek(240);
  assert.equal(state().memory,128);
  assert.equal(state().ooms,2);
  change({response:'verify'});
  assert.equal(state().shift.checked,true);
  change({release:'v2'});
  assert.equal(state().shift.checked,false);
});

test('06 · pods prontos sem tráfego até o Service apontar para a porta certa',()=>{
  const {sim,change}=K8SScaling.create('drill','06');
  const state=()=>sim.get().state;
  assert.equal(state().ready,4);
  assert.equal(state().cpu,0);
  change({targetPort:443});
  assert.equal(state().delivered,0);
  assert.equal(state().shift.sample.ok,0);
  change({targetPort:80});
  assert.equal(state().delivered,560);
  assert.equal(state().pending,10);
  assert.equal(state().shift.sample.good,false);
  sim.stepForward();
  assert.equal(state().ready,14);
  assert.equal(state().shift.sample.good,true);
  sim.stepBack();
  change({targetPort:8080});
  assert.equal(state().shift.sample.ok,0);
});

test('07 · uma única intervenção não sustenta o pico, as duas funcionam nas duas ordens',()=>{
  for(const actions of [[{max:12},{pool:8}],[{pool:8},{max:12}]]){
    const {sim,change}=K8SScaling.create('drill','07');
    const state=()=>sim.get().state;
    change(actions[0]);
    sim.seek(105);
    assert.equal(state().shift.stable,0);
    assert.equal(state().shift.log.some(e=>e.id==='dbWait'),!!actions[0].max);
    assert.equal(state().recovered,undefined);
    change(actions[1]);
    sim.seek(210);
    assert.equal(state().shift.stable,4);
    assert.ok(state().recovered);
  }
});
