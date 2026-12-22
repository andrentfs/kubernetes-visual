import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadSite} from '../tools/load.mjs';
const w=loadSite(['i18n/labels.js','i18n/pt.js','i18n/en.js','data/scenes.js','data/recall/exams.js',
  ...Array.from({length:7},(_,i)=>'data/recall/m0'+(i+1)+'.js'),'js/sim/incidents.js','js/sim/catalog.js',
  'js/recall/evidence.js','js/recall/study.js','js/recall/exchange.js']);
const M=w.K8SStudy;
const registry=lang=>M.catalog(w.LESSON_ORDER.map(id=>({id,...w.TXT[lang].les[id],title:w.TXT[lang].les[id].t})),w.RECALL,w.INCIDENTS.cases,lang);
const topics=registry('pt'), checks=new Set(['cka:ex:one']);
const mem=()=>{
  const db=new Map();
  return {db,getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
};
const id='ia-0123456789abcdef01234567';
const session=()=>({id,mode:'revisao',minutes:10,created:11,received:null,report:null,ids:['service-p1']});
const report=()=>({schema:'kubernetes-visual/avaliacao-ia',versao:1,
  sessao:{id,modalidade:'revisao',encerrada:true},exercicios:[{licao:'service',competencia:'service-p1',dimensao:'conceito',resultado:'erro',evidencia:'Atenção à readiness.'}],recomendacoes:['Rever o Service']});
const empty=()=>M.read(mem());
const row=(result,at=1,id='service-p1')=>({id,at,result});

test('registro bilíngue de lições, questões e 3 dimensões em cada um dos 16 incidentes',()=>{
  assert.equal(topics.size,35+347+48);
  const en=registry('en');
  for(const [id,x] of topics){
    assert.ok(x.title && x.detail,id);
    assert.equal(x.link,en.get(id).link);
    assert.equal(x.dimension,en.get(id).dimension);
    assert.ok(w.TXT.pt.les[x.les],x.les);
  }
});

test('sem evidência não diagnostica fraqueza nem classifica lição concluída como erro',()=>{
  const data=empty();
  assert.equal(M.rank(topics,data,4).length,0);
  data.done.push('service');
  assert.equal(M.plan(M.rank(topics,data,4)).length,0);
});

test('prioridades, prazos e recuperação preservam totais sem duplicar o SRS',()=>{
  const d=empty();
  d.cards['service-p1']={seen:2,right:0,box:0,due:12,last:2};
  d.cards['pods-c3']={seen:1,right:1,box:1,due:1,last:0};
  d.events.push(row('erro'),row('erro',2),row('assistido',3,'lab:02:diagnostico'));
  const list=M.rank(topics,d,5);
  assert.deepEqual(Array.from(list,x=>x.reason),['repeated','assisted','due']);
  assert.equal(list[0].misses,2);
  assert.equal(M.plan(list).length,3);
  d.events.push(row('independente',6));
  const recovered=M.rank(topics,d,7).find(x=>x.id==='service-p1');
  assert.equal(recovered.reason,'recovered');
  assert.equal(d.cards['service-p1'].due,12);
});

test('a prévia é pura e a confirmação consome a sessão uma vez sem gravar cartões',()=>{
  const storage=mem();
  M.save(storage,[session()],topics);
  const raw=JSON.stringify(report());
  const before=M.read(storage);
  M.preview(raw,before.external,topics);
  assert.deepEqual(M.read(storage),before);
  M.accept(raw,storage,topics,25);
  assert.throws(()=>M.accept(raw,storage,topics,26),/duplicate/);
  assert.equal(storage.db.size,1);
  const d=M.read(storage);
  assert.equal(M.rank(topics,d,26)[0].reason,'external');
  d.events.push(row('independente',27));
  assert.equal(M.rank(topics,d,28)[0].reason,'maintenance');
});

test('avaliação estrita rejeita sessões, trincas, textos e campos incorretos',()=>{
  for (const change of [
    r=>r.versao=2,r=>r.sessao.id='other',r=>r.sessao.encerrada=false,r=>r.sessao.extra=1,
    r=>r.nota=100,r=>r.exercicios[0].competencia='pods-c3',r=>r.exercicios[0].licao='rbac',
    r=>r.exercicios[0].dimensao='pratica',r=>r.exercicios[0].evidencia='a'.repeat(241),
    r=>r.exercicios[0].resultado='perfeito',r=>r.exercicios=[],r=>r.recomendacoes=['a\nb']
  ]){
    const r=report();change(r);
    assert.throws(()=>M.preview(JSON.stringify(r),[session()],topics),String(change));
  }
  assert.throws(()=>M.preview('x'.repeat(24001),[session()],topics),/size/);
  assert.throws(()=>M.preview('{"bad":',[session()],topics),/syntax/);
});

test('prompt segue escopo, idioma e formato e omite texto livre anterior',()=>{
  const s=session(),x={...topics.get('service-p1'),report:{evidencia:'EXTERNAL_TEXT'}};
  for (const mode of M.modes) for (const lang of ['pt','en']){
    const text=M.prompt({...s,mode},[x],lang);
    assert.ok(text.includes(id) && text.includes('service-p1') && text.includes(mode));
    assert.ok(!text.includes('EXTERNAL_TEXT'));
    const sample=JSON.parse(text.slice(text.lastIndexOf('\n\n')));
    M.preview(JSON.stringify(sample),[{...s,mode}],topics);
  }
});

test('backup restaura estado, rejeita dados inválidos e preserva chaves alheias',()=>{
  const store=mem(),d=empty();
  d.done.push('service');d.checks.push('cka:ex:one');d.events.push(row('erro'));
  d.best.kcna=80;d.cards['service-p1']={seen:1,right:0,box:0,last:1,due:5};
  d.external.push({...session(),received:25,report:report()});
  store.setItem('other','kept');
  M.restore(M.backup(d),store,topics,checks);
  assert.equal(M.backup(M.read(store)),M.backup(d));
  assert.equal(store.getItem('other'),'kept');
  for(const bad of [{done:['missing']},{cards:{fake:{}}},{checks:['unknown']},{best:{kcna:105}},
    {events:[{id:'service-p1',at:0,result:'fake'}]},{external:[session(),session()]},{extra:1}]){
    assert.throws(()=>M.restore(M.backup({...d,...bad}),store,topics,checks));
    assert.equal(M.backup(M.read(store)),M.backup(d));
  }
});

test('falha de escrita no meio da restauração desfaz alterações parciais',()=>{
  const store=mem();
  store.setItem('k8s-done','["pods"]');
  const initial=M.read(store);
  const broken={...store,setItem:(k,v)=>{if(k==='k8s-srs')throw Error('quota');store.setItem(k,v);}};
  assert.throws(()=>M.restore(M.backup(empty()),broken,topics,checks),/storage/);
  assert.deepEqual(M.read(store),initial);
  assert.equal(store.db.size,1);
});

test('retenção exige espaçamento, consistência e nova prática após dificuldade',()=>{
  const day=86400000, d=empty();
  const add=(n,r='independente')=>d.events.push(row(r,n*day));
  const current=n=>M.rank(topics,d,n*day)[0];
  add(1); add(1.1); add(1.2);
  assert.equal(current(2).memory.spaced,1);
  assert.equal(current(2).reason,'retest');
  add(2); add(3);
  assert.equal(current(8).memory.strong,false);
  add(8);
  assert.equal(current(8).memory.strong,true);
  assert.equal(current(38).reason,'retest');
  add(39,'assistido'); add(40,'erro'); add(41); add(42); add(48);
  assert.equal(current(48).memory.strong,false);
  add(49);
  assert.equal(current(49).memory.strong,true);
  add(50,'assistido');
  assert.equal(current(50).memory.spaced,0);
});

test('treino respeita orçamento, prazos, prioridades e variações',()=>{
  const d=empty();
  d.events.push(row('erro'),row('assistido',2,'service-p2'),row('independente',3,'service-p2'));
  d.cards['service-p2']={seen:1,right:1,box:1,last:3,due:100};
  d.cards['pods-c3']={seen:1,right:1,box:1,last:1,due:4};
  for (const minutes of [15,30,45,60]) {
    const {blocks}=M.trainingPlan(topics,d,minutes,5);
    assert.equal(blocks[0].id,'service-p1');
    assert.equal(blocks[1].reason,'due');
    assert.equal(blocks[2].reason,'variation');
    assert.ok(!blocks.some(b=>b.id==='service-p2'));
    assert.equal(new Set(blocks.map(b=>b.id)).size,blocks.length);
    assert.equal(blocks.reduce((n,b)=>n+M.duration(topics.get(b.id)),0),minutes);
  }
});

test('backup atual valida notas, confiança e plano e lê a versão anterior',()=>{
  const d=empty(),store=mem();
  const old=JSON.parse(M.backup(d));old.versao=1;delete old.data.training;delete old.data.activity;delete old.data.lab;
  d.events.push({...row('erro'),confidence:'sure'});
  d.training={notes:{'service-p1':'minha nota'},plan:M.trainingPlan(topics,d,15,2)};
  M.restore(M.backup(d),store,topics,checks);
  assert.equal(M.backup(M.read(store)),M.backup(d));
  d.training.plan.blocks[0].id='unknown';
  assert.throws(()=>M.restore(M.backup(d),store,topics,checks));
  assert.equal(M.read(store).training.notes['service-p1'],'minha nota');
  M.restore(JSON.stringify(old),store,topics,checks);
  assert.equal(JSON.stringify(M.read(store).training),'{}');
});

test('ajuste automático exige retenção e variedade e não acumula mudanças',()=>{
  const d=empty(),day=86400000;
  const suggest=()=>M.advise(topics.get('service-p1'),topics,d,'medium',10*day).level;
  d.events.push(row('erro'),row('assistido',2));
  assert.equal(suggest(),'soft');assert.equal(suggest(),'soft');
  for(const n of [1,2,3,8]) d.events.push(row('independente',n*day));
  assert.equal(suggest(),'medium');
  d.events.push(row('independente',9*day,'service-p2'));
  assert.equal(suggest(),'hard');
});

test('backup v3 restaura atividade, valida metas e migra v2',()=>{
  const d=empty(),store=mem();
  d.activity={since:123,weekly:4,daily:5,days:{'20000':[1,2,3,90000]}};
  M.restore(M.backup(d),store,topics,checks);
  assert.equal(M.backup(M.read(store)),M.backup(d));
  const old=JSON.parse(M.backup(d));
  delete old.data.activity;delete old.data.lab;old.versao=2;
  d.activity.weekly=8;
  assert.throws(()=>M.restore(M.backup(d),store,topics,checks));
  M.restore(JSON.stringify(old),store,topics,checks);
  assert.equal(JSON.stringify(M.read(store).activity),'{}');
});

test('backup v4 leva o progresso das provas práticas e lê a v3',()=>{
  const d=empty(),store=mem();
  d.lab={done:{'pv-pvc':[1.7e12,0,240]},best:{cka:[72,1.7e12]}};
  M.restore(M.backup(d),store,topics,checks);
  assert.equal(M.backup(M.read(store)),M.backup(d));
  const old=JSON.parse(M.backup(d));delete old.data.lab;old.versao=3;
  for(const bad of [{best:{cka:[101,1]}},{best:{kcna:[1,1]}},{done:{'<b>':[1,0,1]}},{done:{'pv-pvc':[1,2,1]}},{extra:1}])
    assert.throws(()=>M.restore(M.backup({...d,lab:bad}),store,topics,checks));
  M.restore(JSON.stringify(old),store,topics,checks);
  assert.equal(JSON.stringify(M.read(store).lab),'{}');
});
