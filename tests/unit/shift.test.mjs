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

for(const id of ['08','09','10'])test('Prévia '+id+' · recuperação sob carga, retorno e replay',()=>{
  const {sim,change}=K8SScaling.create('drill',id);
  const state=()=>sim.get().state;
  const send=response=>change({response});
  const advance=n=>{for(let i=0;i<n;i++)sim.stepForward();};
  send('ack');send('inspect');
  if(id==='09'){
    send('capacity');change({max:23});advance(5);
    assert.equal(state().shift.stable,4);
    assert.equal(state().recovered,undefined);
    send('exception');
  }else{
    send('zone');advance(3);
    assert.equal(state().nodes.length,1);
    assert.equal(state().provision.length,0);
    assert.ok(state().pending>0);
    send('reserve');advance(2);
    assert.equal(state().zone,'C');
    if(id==='10'){
      assert.ok(state().shift.backlog>0);
      assert.equal(state().shift.diagnosed,false);
      assert.equal(state().recovered,undefined);
      send('database');change({pool:8});
      assert.equal(state().shift.backlog,0);
    }
  }
  advance(4);send('verify');
  assert.ok(state().recovered);
  assert.equal(state().shift.checked,true);
  change({rps:60});advance(6);
  if(id!=='09'){
    assert.equal(state().complete,false);
    send('primary');
    assert.deepEqual([...state().placement],[1,1]);
  }else{
    assert.equal(state().limit,40);
    assert.equal(state().shift.until,undefined);
    assert.ok(state().shift.log.some(e=>e.id==='released'));
  }
  send('verify');send('resolved');send('finish');
  assert.equal(state().shift.closed,true);
  const end=sim.get();
  sim.seek(0);assert.deepEqual(sim.seek(end.t),end);
});

test('09 · expirar a exceção preserva o SLO e exige nova decisão financeira',()=>{
  const {sim,change}=K8SScaling.create('drill','09');
  change({response:'inspect'});change({response:'exception'});change({max:23});
  const state=()=>sim.get().state;
  const deadline=state().shift.until;
  sim.seek(deadline-15);
  assert.ok(state().recovered);
  sim.stepForward();
  assert.equal(state().limit,40);
  assert.equal(state().shift.stable,4);
  assert.equal(state().recovered,undefined);
  assert.ok(state().shift.log.some(e=>e.id==='expired'&&e.value));
  assert.equal(state().shift.over,0);
  sim.stepForward();assert.equal(state().shift.over,15);
  sim.stepBack();sim.stepBack();
  assert.equal(state().limit,60);
});

test('10 · preparar o pool evita a fila e perder a reserva invalida a compra',()=>{
  const {sim,change}=K8SScaling.create('drill','10');
  const state=()=>sim.get().state;
  change({pool:8});
  change({response:'reserve'});
  sim.seek(120);
  change({response:'verify'});
  assert.equal(state().shift.maxQueue,0);
  assert.equal(state().shift.checked,true);
  change({response:'primary'});
  assert.equal(state().pending,8);
  assert.equal(state().shift.checked,false);
  assert.equal(state().shift.stable,0);
  assert.equal(state().recovered,undefined);
  sim.stepBack();
  assert.equal(state().shift.checked,true);
});

test('09 · a previsão no limite do prazo antecipa a expiração sem mudar o relógio',()=>{
  const {sim,change,preview}=K8SScaling.create('drill','09');
  change({response:'inspect'});
  change({response:'exception'});
  const {until}=sim.get().state.shift;
  const before=sim.seek(until-15);
  const plan=preview({max:23});
  assert.equal(plan.limit,40);
  assert.equal(plan.rate,58);
  assert.deepEqual(sim.get(),before);
  assert.equal(sim.get().state.limit,60);
});

for(const [policy,nodes,cost] of [['ca',6,60],['karpenter',4,56]]){
  test('11 · memória limita agendamento e previsão corresponde à tarifa · '+policy,()=>{
    const {sim,change,preview}=K8SScaling.create('drill','11');
    const state=()=>sim.get().state;
    const start=sim.get();
    assert.equal(state().pending,10);
    assert.equal(state().ready,2);
    assert.equal(state().measured,2);
    assert.equal(state().nodes[0]-state().ready*state().request,500);
    assert.equal(state().ready*state().ramRequest,1024);
    change({max:30});
    assert.equal(state().pending,10);
    const plan=preview({policy});
    assert.equal(plan.nodes,nodes);
    assert.equal(plan.rate,cost);
    assert.equal(state().nodes.length,1);
    change({policy});
    assert.equal(state().pending,10);
    sim.stepForward();
    assert.equal(state().ready,12);
    assert.equal(state().shift.lastRate,cost);
    for(const [i,n] of state().placement.entries()){
      assert.ok(n*state().ramRequest<=K8SScaling.ram(state().nodes[i]));
    }
    assert.deepEqual(sim.seek(0),start);
  });
}

test('12 · nove variantes reproduzíveis sem antecipar evidências ou duplicar alertas',()=>{
  const unique=new Set();
  for(let i=1;i<=9;i++){
    const {sim,change}=K8SScaling.create('drill','12/'+i);
    const state=()=>sim.get().state;
    const {at,cause,peak}=state().scenario;
    unique.add([at,cause,peak].join());
    assert.equal(state().shift.sample.good,true);
    change({response:'ack',max:40});
    assert.equal(state().shift.ack,null);
    const alert=sim.seek(at);
    assert.equal(state().shift.sample.good,false);
    assert.equal(state().shift.failed,0);
    assert.equal(state().shift.restored,null);
    sim.stepBack();
    assert.deepEqual(sim.stepForward(),alert);
    const send=response=>change({response});
    send('ack');send('inspect');send(cause);
    assert.equal(state().shift.ack,15);
    change(cause==='capacity'?{max:24}:{metrics:true});
    sim.seek(at+165);send('verify');
    assert.ok(state().shift.checked);
    change({rps:60});
    sim.seek(at+315);send('verify');send('resolved');send('finish');
    assert.ok(state().shift.closed);
    assert.equal(state().shift.log.filter(e=>e.id==='page').length,1);
  }
  assert.equal(unique.size,9);
});

test('Compras contam uma vez por intervalo, mesmo com reconexões e retorno no tempo',()=>{
  const {sim,change}=K8SScaling.create('drill','02');
  sim.stepForward();
  const before=sim.get();
  assert.ok(before.state.shift.backlog>0);
  assert.equal(before.state.shift.offered,360*15);
  change({pool:8});
  assert.equal(sim.get().state.shift.offered,360*30);
  sim.stepBack();
  assert.deepEqual(sim.get(),before);
  change({pool:4});
  assert.equal(sim.get().state.shift.offered,360*30);
});

test('ADR-035 · P1 reproduz o impacto e exige quatro amostras sob carga',()=>{
  const {sim,change}=K8SScaling.create('drill','01');
  const start=sim.get().state;
  assert.equal(start.rps,900);
  assert.equal(start.ready,12);
  assert.equal(start.request,250);
  assert.equal((100*start.shift.sample.ok).toFixed(1),'66.7');
  assert.equal(start.shift.sample.latency,2790);
  change({max:23});
  const first=sim.stepForward().state;
  assert.equal(first.ready,23);
  assert.equal(first.shift.sample.ok,1);
  assert.equal(first.shift.sample.latency,200);
  assert.equal(first.shift.stable,1);
  assert.equal(first.shift.failed,9000);
  assert.equal(first.shift.outside,30);
  change({response:'verify'});
  assert.equal(sim.get().state.shift.checked,false);
  sim.stepForward();
  change({response:'verify'});
  assert.equal(sim.get().state.shift.checked,true);
  change({metrics:false});
  assert.equal(sim.get().state.shift.checked,false);
  assert.equal(sim.get().state.shift.stable,0);
});

test('ADR-036 · a fatura segue as máquinas ativas e o replay descarta o ramo caro',()=>{
  const {sim,change,preview}=K8SScaling.create('drill','01');
  const first=sim.get();
  assert.equal(preview({pinned:23}).rate,58);
  assert.equal(preview({pinned:28}).rate,66);
  assert.deepEqual(sim.get(),first);
  change({pinned:28});
  const peak=sim.stepForward();
  assert.equal(peak.state.shift.lastRate,66);
  assert.equal(peak.state.spend,30*30/3600);
  change({pinned:23});
  const reduced=sim.get().state;
  assert.equal(reduced.shift.lastRate,66);
  assert.equal(reduced.shift.over,15);
  assert.equal(reduced.spend,(30*30+66*15)/3600);
  change({consolidate:true});
  const after=sim.get();
  assert.equal(reduced.shift.lastRate-after.state.shift.lastRate,8);
  assert.equal(after.state.shift.peak,66);
  assert.equal(after.state.shift.over,30);
  assert.deepEqual(sim.seek(peak.t),peak);
  assert.deepEqual(sim.seek(after.t),after);
  sim.seek(0);
  change({pinned:23});
  const alternative=sim.seek(after.t).state;
  assert.equal(alternative.shift.peak,58);
  assert.equal(alternative.shift.over,0);
  assert.ok(alternative.spend<after.state.spend);
  assert.equal(alternative.shift.log.some(e=>e.id==='budget'),false);
});

test('ADR-034/038 · reconhecimento atrasado, nova decisão e alerta único em cada semente',()=>{
  for(let seed=1;seed<=9;seed++){
    const {sim,change}=K8SScaling.create('drill','12/'+seed);
    const {at}=sim.get().state.scenario;
    sim.seek(at+60);
    change({response:'ack'});
    const late=sim.get();
    assert.equal(late.state.shift.ack,75);
    assert.equal(late.state.shift.log.filter(e=>e.id==='page').length,1);
    sim.seek(at-15);
    assert.deepEqual(sim.seek(late.t),late);
    sim.seek(at);
    change({response:'ack'});
    const early=sim.seek(late.t).state.shift;
    assert.equal(early.ack,15);
    for(const id of ['page','ack','finance','product'])assert.equal(early.log.filter(e=>e.id===id).length,1,id);
  }
});

test('ADR-037 · evidências por dimensão não acumulam duplicatas nem carregam mensagens privadas',()=>{
  const {SREShift,K8SScaling:model}=loadSite(['js/sim/engine.js','js/sim/scaling.js','js/sim/shift.js']);
  const {sim,change}=model.create('drill','01');
  const current=()=>SREShift.evidence(sim.get().state);
  const send=(response,to)=>change({response,to,note:'somente no canal'});
  send('ack');send('inspect');send('capacity');send('capacity');
  assert.equal(current().confirmed,1);
  change({max:23});sim.seek(180);send('verify');
  const peak=sim.get();
  assert.ok(current().peak);
  assert.equal(current().normal,false);
  change({rps:60});sim.seek(315);send('verify');
  send('resolved','product');send('resolved','product');
  assert.equal(current().recipients,1);
  send('resolved','infra');
  assert.equal(current().recipients,2);
  assert.ok(current().normal);
  assert.doesNotMatch(JSON.stringify(current()),/somente no canal/);
  sim.seek(peak.t);
  change({metrics:false});
  assert.equal(current().recipients,0);
  assert.equal(current().normal,false);
  assert.ok(current().peak);
  sim.seek(0);
  assert.equal(current().confirmed,0);
  assert.equal(current().peak,false);
});
