import { test } from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';

const {K8STERM:T,INCIDENTS:M,K8SCOMPLETE:C,TXT}=loadSite(['i18n/labels.js','i18n/pt.js','i18n/en.js','js/term/lessons.js','js/term/files.js','js/term/completion.js','js/term/shell.js','js/term/engine.js','js/sim/incidents.js','js/sim/catalog.js']);
const shell=/^(crictl|journalctl|systemctl|curl) /;
const query=(q,k='k')=>shell.test(q)?q:k+' '+q;

for(const [id,spec] of Object.entries(M.cases)){
 test('case '+id+' • help, aliases, evidence, verification',()=>{
  let s=M.start(id);
  const session=T.createSession(()=>M.cluster(id,s.revision));
  const send=(type,props)=>{s=M.update(s,{type,...props})};
  const [lesson,number]=spec.lesson.split('-');
  for(const lang of ['pt','en'])assert.ok(TXT[lang].les[lesson].steps[Number(number)-1]);
  for(const cmd of session.execute('help').txt.split('\n')){
   const r=session.execute(cmd);
   assert.doesNotMatch(r.txt,/indisponível\. Use|unknown command|NotFound|command not found/,cmd);
  }
  if(!spec.rows)return;
  for(const txt of [spec.goal,spec.title,spec.hint,...spec.choices])assert.equal(txt.split('|').length,2);
  for(const [i,[queries,before]] of spec.rows.entries()){
   for(const q of queries)for(const k of ['kubectl','k']){
    const r=session.execute(query(q,k));
    const o=r.observations.find(o=>o.field==='row'+i);
    assert.ok(o,q+' → '+r.txt);
    assert.equal(r.txt.split('\n')[o.row],before);
   }
  }
  const ask=i=>session.execute(query(spec.rows[i][0][0]));
  const stale=ask(0);
  send('observe',session.execute(query(spec.rows[0][0][0])+' | head -0'));
  assert.equal(Object.keys(s.facts).length,0);
  send('observe',ask(1));send('observe',ask(0));
  assert.equal(s.phase,'diagnose');
  send('diagnose',{cause:'other',proof:'pair'});
  assert.equal(s.phase,'diagnose');
  send('diagnose',{cause:'repair',proof:'pair'});
  send('fix',{choice:'other'});
  assert.equal(s.revision,0);
  send('fix',{choice:'repair'});
  send('observe',stale);
  send('retry');
  assert.equal(s.phase,'verify');
  send('observe',ask(spec.verify??0));
  if(spec.control!=null){
    assert.equal(s.verified,false);
    send('observe',ask(spec.control));
  }
  send('retry');
  assert.equal(s.phase,'done');
 });
}
test('autocomplete uses the current namespace and pod names',()=>{
 const s=M.cluster('01',0);
 assert.ok(C.suggestions('kubec',s).includes('kubectl'));
 assert.ok(C.suggestions('k des',s).includes('describe'));
 assert.ok(C.suggestions('kubectl describe po web-',s).includes('web-1'));
 assert.ok(C.suggestions('k get pods --sh',s).includes('--show-labels'));
 assert.ok(!C.commands(s).join(' ').includes('wbe'));
});

test('alternate investigations, namespace flags, read-only output and RBAC boundaries',()=>{
 const run=(id,revision=0)=>T.createSession(()=>M.cluster(id,revision)).execute;
 const web=run('01');
 assert.match(web('k get pod/web-1 -o yaml').txt,/app: web/);
 assert.match(web('k get svc/web -o yaml').txt,/app: wbe/);
 assert.equal(web('k describe endpointslices').observations[0].value.length,0);
 assert.equal(web('k get svc/web -o yaml | grep metadata').observations.length,0);
 assert.equal(run('04')('k logs -l app=web --previous').observations[0].field,'row1');
 assert.equal(run('12')('kubectl -n kube-system logs -l k8s-app=kube-dns').observations[0].field,'row3');
 assert.match(run('11')('k get po -A').txt,/kube-scheduler/);
 assert.match(run('06')('k describe pod/web-1').txt,/Insufficient cpu/);
 assert.ok(C.suggestions('k -n kube-system get p',M.cluster('11',0)).includes('pods'));
 const auth=run('15',1);
 assert.equal(auth('k auth can-i list po --as=report').txt,'yes');
 for(const q of ['delete po --as=report','list pods --as=other','list pods -n teste --as=report','list pods --as=report -A','get pods --as=report'])
   assert.equal(auth('kubectl auth can-i '+q).txt,'no',q);
});

test('kubectl top responde em todos os incidentes, com as mensagens do kubectl',()=>{
 const top=(id,q,revision=0)=>T.createSession(()=>M.cluster(id,revision)).execute('k top '+q).txt;
 for(const id of Object.keys(M.cases))for(const revision of [0,1])for(const q of ['pods','po','nodes','no','pod web-1'])
  assert.doesNotMatch(top(id,q,revision),/indisponível\. Use|undefined|NaN/,id+' '+q);
 // 06 · node quase ocioso, pod sem métrica: o que falta é CPU reservável, não CPU livre.
 assert.match(top('06','nodes'),/^NAME\s+CPU\(cores\)\s+CPU\(%\)\s+MEMORY\(bytes\)\s+MEMORY\(%\)\nnode-1\s+104m\s+5%/);
 assert.match(top('06','pods'),/^error: Metrics not available for pod default\/web-1, age: /);
 assert.match(top('06','pod web-1'),/podmetrics\.metrics\.k8s\.io "default\/web-1" not found/);
 assert.match(top('06','pods',1),/web-1\s+310m\s+64Mi/);
 // 05 · depois da correção o lote usa 180 MiB, dentro do novo limite.
 assert.match(top('05','pods',1),/web-1\s+140m\s+180Mi/);
 // 09 · o node parado não tem métrica e vai para o fim.
 assert.match(top('09','nodes'),/node-2 .*\nnode-1\s+<unknown>/);
 assert.match(top('10','nodes'),/connection to the server :6443 was refused/);
 // 16 · sem Metrics Server, nenhum dos dois responde.
 for(const q of ['pods','nodes'])assert.equal(top('16',q),'error: Metrics API not available');
 assert.match(top('13','pods --sort-by=cpu'),/\ndb .*\nweb-1 .*\nteste /);
 assert.equal(top('13','pods -l app=db').split('\n').length,2);
 // Olhar o uso não conta como evidência do diagnóstico, a não ser no caso 16.
 assert.equal((T.createSession(()=>M.cluster('06',0)).execute('k top nodes').observations||[]).length,0);
 assert.ok(C.suggestions('k top ',M.cluster('01',0)).includes('nodes'));
});
