import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';

const {K8STERM:T,INCIDENTS:M}=loadSite(['js/term/lessons.js','js/term/files.js','js/term/engine.js','js/sim/incidents.js']);

test('isolated queries report fields only on visible rows',()=>{
 const a=T.createSession(()=>M.cluster('01',0)), b=T.createSession(()=>M.cluster('02',0));
 const fields=cmd=>Array.from(a.execute(cmd).observations,o=>o.field);
 assert.deepEqual(fields('k describe svc web | grep Selector'),['selector']);
 assert.deepEqual(fields('k describe service web | grep Endpoints'),['readyTargets']);
 assert.deepEqual(fields('k get pods --show-labels | head -1'),[]);
 assert.deepEqual(fields('k get pods --show-labels | head -n 1'),[]);
 assert.deepEqual(fields('k get pods --invalid'),[]);
 assert.deepEqual(fields('k get pods'),['ready','ready']);
 assert.deepEqual(fields('kubectl get service web -o wide'),['selector']);
 assert.deepEqual(fields('k get endpointslices --selector=kubernetes.io/service-name=absent'),[]);
 assert.deepEqual(fields('k -n test describe svc web'),[]);
 assert.equal(a.execute('k delete pod web-1').err,1);
 assert.equal(a.execute('k describe pod web').err,1);
 assert.equal(a.execute('k exec web-1 -- curl http://web').err,1);
 assert.equal(b.history().length,0);
 assert.match(b.execute('k describe svc web','en').txt,/Selector: +app=web/);
 assert.match(a.execute('k describe svc web').txt,/Selector: +app=wbe/);
});

for(const id of ['01','02'])test('case '+id+' requires proof and fresh verification',()=>{
 let s=M.start(id);
 const term=T.createSession(()=>M.cluster(id,s.revision));
 const send=(type,props)=>{s=M.update(s,{type,...props})};
 const ask=cmd=>send('observe',term.execute(cmd));
 send('hint');
 const cause=M.cases[id].cause, proof=id==='01'?'labels':'path';
 send('diagnose',{cause,proof});
 assert.equal(s.message,'missing');
 const stale=term.execute('k get pods --show-labels');
 ask('k get po --show-labels');
 ask('k get po --show-labels');
 ask('k describe svc web');
 if(id==='02')ask('k describe pod web-1');
 send('diagnose',{cause,proof});
 assert.equal(s.phase,'fix');
 send('fix',{choice:id==='01'?'probe':'selector'});
 assert.equal(s.revision,0);
 send('fix',{choice:cause});
 send('observe',stale);
 assert.equal(Object.keys(s.facts).length,0);
 send('retry');
 assert.equal(s.phase,'verify');
 ask(id==='01'?'k get endpointslices':'k get po');
 assert.match(term.execute('k exec web-1 -- curl http://web').txt,/200 OK/);
 send('retry');
 assert.equal(s.phase,'done');
 send('reset');
 assert.deepEqual(s,M.start(id));
});
