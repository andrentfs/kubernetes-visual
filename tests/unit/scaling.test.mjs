import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';
const {create}=loadSite(['js/sim/engine.js','js/sim/scaling.js']).K8SScaling;

test('HPA, capacity, stabilization, rewind and branch',()=>{
  const {sim,change}=create();
  change({rps:300});
  const peak=sim.get().state;
  assert.equal(peak.desired,10);
  assert.equal(peak.pending,6);
  assert.equal(peak.cpu,150);
  assert.equal(peak.provision.length,2);
  assert.equal(sim.stepForward().state.cpu,60);
  change({rps:30});
  assert.equal(sim.get().state.reason,'hold');
  assert.equal(sim.seek(75).state.desired,10);
  assert.equal(sim.seek(90).state.desired,1);
  assert.equal(sim.seek(105).state.nodes.length,1);
  const before=sim.seek(210).state;
  assert.deepEqual(sim.seek(15).state,peak);
  assert.deepEqual(sim.seek(210).state,before);
  sim.seek(0);
  change({policy:'karpenter',rps:300});
  assert.equal(sim.stepForward().state.nodes[1],2000);
  assert.equal(sim.seek(210).state.ready,10);
});

test('route, limits, fixed capacity, missing metrics',()=>{
  const {sim,change}=create();
  change({policy:'fixed',max:6,rps:480});
  assert.equal(sim.get().state.desired,6);
  assert.equal(sim.stepForward().state.pending,2);
  change({metrics:false,rps:0});
  assert.equal(sim.get().state.cpu,null);
  assert.equal(sim.seek(180).state.desired,6);
  for(const route of ['ingress','service']){
    change({route,metrics:true,min:2,rps:480,window:0});
    assert.equal(sim.get().state.cpu,0);
    assert.equal(sim.get().state.desired,2);
  }
});

test('VPA grows requests and keeps two replicas',()=>{
  const {sim,change}=create('vpa');
  change({rps:300});
  const s=sim.get().state;
  assert.equal(s.desired,2);
  assert.equal(s.pending,1);
  assert.equal(s.request,900);
  assert.ok(s.memory>128);
  assert.equal(sim.stepForward().state.ready,2);
});

test('queue activation, exact message conservation and cooldown',()=>{
  const {sim,change}=create('queue');
  change({add:100});
  assert.equal(sim.get().state.ready,1);
  let total=5;
  while(sim.get().state.queue && !sim.get().done){
    const s=sim.stepForward().state;
    total+=s.processed;
    assert.equal(total+s.queue,100);
  }
  assert.equal(total,100);
  assert.equal(sim.stepForward().state.ready,1);
  assert.equal(sim.stepForward().state.ready,0);
  change({add:20});
  assert.equal(sim.get().state.ready,1);
});

test('duration changes preserve replay and support a 900 req/s spike',()=>{
  const {sim,change,duration}=create();
  assert.equal(sim.seek(5400).t,900);
  duration(90);
  change({rps:900});
  assert.equal(sim.get().state.raw,30);
  assert.equal(sim.get().state.desired,12);
  assert.equal(sim.seek(5400).done,true);
  duration(20);
  assert.equal(sim.get().t,1200);
  assert.equal(sim.get().state.rps,900);
  for(const n of [10,16,95])assert.throws(()=>duration(n));
});

test('SRE · forecast, Karpenter, recovery, cost and rewind',()=>{
  const {sim,change,preview}=create('oncall');
  const start=sim.get();
  assert.equal(start.state.cpu,150);
  assert.equal(start.state.raw,23);
  assert.equal(start.state.pending,0);
  assert.equal(preview({max:12}).nodes,3);
  assert.equal(preview({max:23}).rate,58);
  assert.equal(preview({pinned:40}).rate,94);
  assert.deepEqual(sim.get(),start);
  change({max:23});
  assert.equal(sim.get().state.pending,11);
  const recovered=sim.stepForward().state;
  assert.equal(recovered.nodes.length,5);
  assert.equal(recovered.recovered,30);
  assert.equal(recovered.spend,0.25);
  change({rps:60});
  assert.equal(sim.seek(120).state.complete,true);
  assert.deepEqual(sim.seek(30).state,recovered);
});

test('SRE · manual replicas stay fixed until HPA resumes',()=>{
  const {sim,change}=create('oncall');
  change({pinned:28});
  assert.equal(sim.stepForward().state.recovered,undefined);
  change({pinned:23});
  assert.equal(sim.seek(90).state.desired,23);
  assert.equal(sim.get().state.recovered,undefined);
  change({consolidate:true});
  assert.equal(sim.get().state.recovered,105);
  change({rps:60});
  assert.equal(sim.seek(180).state.complete,false);
  change({pinned:null});
  assert.equal(sim.seek(300).state.complete,true);
});

test('preview and change accept only simulator controls',()=>{
  const {sim,change,preview}=create();
  const patch=JSON.parse('{"rps":300,"nodes":null,"series":null,"mode":"queue","__proto__":{"fake":true}}');
  assert.deepEqual(preview(patch),preview({rps:300}));
  change(patch);
  const {state}=sim.get();
  assert.equal(state.mode,'hpa');
  assert.equal(state.rps,300);
  assert.equal(state.fake,undefined);
  assert.equal(state.series.length,2);
});

test('queue sizing respects messages per consumer',()=>{
  const {sim,change}=create('queue');
  change({add:100});
  change({batch:20});
  const {observed,desired}=sim.get().state;
  assert.equal(desired,Math.ceil(observed/20));
  assert.equal(desired,5);
});
