import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';
const w=loadSite(['data/certs.js','data/recall/exams.js',...Array.from({length:7},(_,i)=>'data/recall/m0'+(i+1)+'.js'),
  'data/quiz/kcna.js','data/quiz/kcsa.js','data/recall/readiness.js','data/lab/index.js','js/sim/incidents.js','js/sim/catalog.js',
  'js/recall/activity.js','js/recall/study.js','js/recall/insights.js']);
const I=w.K8SInsights,A=w.K8SActivity;
const now=new Date(2026,11,13,12).getTime(),day=86400000;
test('todas as questões de simulado mapeadas uma vez e no domínio correto',()=>{
  for (const id of ['kcna','kcsa']){
    const domains=I.matrix(id);
    assert.equal(domains.flatMap(d=>d.skills).length,id==='kcna'?13:42);
    const seen=new Set();
    for(const d of domains) {
      for(const skill of d.skills) for(const key of skill.ids.filter(x=>x.startsWith('qz:'))){
        assert.equal(w.K8SQUIZ[id].q.find(q=>q.id===key.slice(3))?.d,d.domain,key);
        assert.ok(!seen.has(key));seen.add(key);
      }
      for(const q of w.RECALL) for(const [e,k,s] of q.exam||[]) if(e===id&&k===d.domain)
        assert.ok(d.skills.some(x=>x.key===s&&x.ids.includes(q.id)),s);
    }
    assert.equal(seen.size,200);
  }
});
test('provas práticas aceitam correções de casos e tarefas existentes e bloqueiam lacunas',()=>{
  for(const id of ['cka','ckad','cks']){
    const matrix=I.matrix(id);
    for(const d of matrix) for(const skill of d.skills){
      assert.ok(w.CERTTXT.pt[id].c[skill.key]&&w.CERTTXT.en[id].c[skill.key]);
      for(const key of skill.ids){
        assert.match(key,/^(lab:\d\d:correcao|task:[a-z][a-z-]+)$/);
        assert.ok(key.startsWith('task:')?w.K8SLABTASKS[key.slice(5)]:w.INCIDENTS.cases[key.split(':')[1]]);
      }
    }
    assert.equal(I.assess(matrix,[],now).score,null);
  }
});
test('confiança, pesos, retenção, lacunas e janela de 90 dias',()=>{
  const domain={weight:100,skills:[{ids:['a','b']},{ids:['c']}]};
  const events=[10,8,6,4,2].map((n,i)=>({at:now-day*n,id:i%2?'a':'b',result:'independente'}));
  events.push({at:now-day*90,id:'c',result:'independente'});
  const result=I.assess([domain],events,now);
  assert.equal(result.score,50);assert.equal(result.rows[0].seen,1);
  assert.equal(result.rows[0].confidence,1);
  events.push({at:now,id:'c',result:'erro'});
  assert.equal(I.assess([domain],events,now).rows[0].confidence,2);
  assert.equal(I.assess([{...domain,weight:99}],events,now).score,null);
  assert.equal(I.assess([domain],events.slice(0,2),now).score,null);
});
test('sequências locais incluem arquivo e retiram sessões excluídas',()=>{
  const n=A.day(now),data={activity:{days:{[n-2]:[1,1,0,60000]}},events:[{at:now,result:'erro'}],
    external:[{received:now-day,report:{exercicios:[{resultado:'assistido'}]}}]};
  assert.equal(I.streak(I.daysOf(data,'all'),n).current,3);
  assert.equal(I.streak(I.daysOf(data,'local'),n).best,1);
  data.external=[];
  assert.equal(I.streak(I.daysOf(data,'all'),n).current,1);
  assert.equal(A.elapsed(0,62000,0),60000);
  assert.equal(A.elapsed(60000,65000,0),0);
  assert.equal(A.elapsed(0,1000000,0),0);
});

test('retenção ponderada não redistribui peso e não usa períodos incompletos',()=>{
  const domains=[{weight:30,skills:[{ids:['a']}]},{weight:70,skills:[{ids:['b']}]}];
  const events=[10,7,2].flatMap(n=>[{id:'a',at:now-n*day,result:'independente'},{id:'b',at:now-n*day,result:'erro'}]);
  assert.equal(I.assess(domains,events,now).score,30);
  assert.equal(I.assess(domains,events.filter(e=>e.id==='a'),now).score,null);
  const data={activity:{since:now},events,external:[]};
  const n=A.day(now);
  const result=I.summarize(data,I.daysOf(data,'local'),'local',n-12,n);
  assert.equal(result.ms,null);
  assert.equal(result.retained,null);
  assert.equal(result.attempts,6);
});
