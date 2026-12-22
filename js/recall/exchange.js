// ADR-017/018/020. Only the reviewed JSON contract crosses the boundary.
(function(root) {
  'use strict';
  const levels=['soft','medium','hard'];
  const modes=['revisao','troubleshooting','entrevista','certificacao','yaml','tutor','diagnostica','reforco','validar','inteligente','desafio'];
  const times=[5,10,15,20,30], results=['independente','assistido','erro'];
  const aiKey='k8s-ai-sessions', keys={done:'k8s-done',checks:'k8s-chk',cards:'k8s-srs',
    best:'k8s-quiz-best',events:root.K8SEvidence.key,external:aiKey,training:'k8s-training',activity:'k8s-activity',lab:'k8s-lab'};
  const arrays=new Set(['done','checks','events','external']);
  function check(ok,code='invalid') { if(!ok) throw new Error(code); }
  const obj=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const list=(a,max)=>Array.isArray(a) && a.length<=max;
  const int=n=>Number.isSafeInteger(n) && n>=0;
  const string=(v,n)=>typeof v==='string' && v.trim().length>0 && v.length<=n && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v);
  const exact=(x,names)=>obj(x) && Object.keys(x).length===names.length && names.every(k=>Object.hasOwn(x,k));
  const unique=a=>new Set(a).size===a.length;
  function parse(raw,max) {
    check(typeof raw==='string' && raw.length<=max,'size');
    try { return JSON.parse(raw); } catch { throw new Error('syntax'); }
  }
  function read(storage) {
    return Object.fromEntries(Object.entries(keys).map(([k,key])=>{
      const raw=storage.getItem(key);
      return [k,raw==null?(arrays.has(k)?[]:{}):parse(raw,2000000)];
    }));
  }
  function validateSession(s,topics) {
    const fields=['id','mode','minutes','ids','created','received','report'];
    check(exact(s,fields) || (exact(s,[...fields,'level']) && levels.includes(s.level)));
    check(typeof s.id==='string' && /^ia-[a-f0-9]{24}$/.test(s.id) && int(s.created));
    check(modes.includes(s.mode) && times.includes(s.minutes) && list(s.ids,5) && s.ids.length && unique(s.ids));
    check(s.ids.every(id=>topics.has(id)),'topic');
    if (s.report===null) check(s.received===null);
    else {
      check(int(s.received));
      validateReport(s.report,s,topics);
    }
  }
  function validateReport(r,s,topics) {
    check(exact(r,['schema','versao','sessao','exercicios','recomendacoes']) &&
      r.schema==='kubernetes-visual/avaliacao-ia' && r.versao===1,'schema');
    check(exact(r.sessao,['id','modalidade','encerrada']) && r.sessao.id===s.id &&
      r.sessao.modalidade===s.mode && r.sessao.encerrada===true,'session');
    check(list(r.exercicios,20) && r.exercicios.length>0);
    for (const e of r.exercicios) {
      check(exact(e,['competencia','licao','dimensao','resultado','evidencia']));
      const topic=topics.get(e.competencia);
      check(topic && s.ids.includes(e.competencia) && topic.les===e.licao && topic.dimension===e.dimensao,'topic');
      check(results.includes(e.resultado) && string(e.evidencia,240),'exercise');
    }
    check(list(r.recomendacoes,5) && r.recomendacoes.every(v=>string(v,240)));
    return r;
  }
  function preview(raw,sessions,topics) {
    const report=parse(raw,24000);
    const session=sessions.find(s=>s.id===report?.sessao?.id);
    check(session,'session');
    check(!session.report,'duplicate');
    return validateReport(report,session,topics);
  }
  function save(storage,sessions,topics) {
    check(sessions.length<=50,'limit');
    check(unique(sessions.map(s=>s.id)),'duplicate');
    sessions.forEach(s=>validateSession(s,topics));
    storage.setItem(aiKey,JSON.stringify(sessions));
  }
  function accept(raw,storage,topics,now) {
    const {external}=read(storage);
    const report=preview(raw,external,topics);
    const s=external.find(item=>item.id===report.sessao.id);
    save(storage,external.map(item=>item===s?{...s,report,received:now}:item),topics);
  }
  function prompt(s,selected,lang,memory='') {
    const pt=lang==='pt';
    const tasks=pt?
      ['Faça perguntas de recuperação ativa e retome os erros com exemplos diferentes.','Simule um incidente. Aguarde comandos kubectl, mostre saídas simuladas e peça diagnóstico, correção e verificação.','Conduza uma entrevista técnica com perguntas de aprofundamento.','Crie questões originais de certificação. Peça justificativas e explique os distratores.','Apresente um manifesto Kubernetes com um erro e peça correção e validação.','Ensine por perguntas curtas, analogias e exemplos progressivos.']:
      ['Use active recall and revisit mistakes with new examples.','Simulate an incident. Wait for kubectl commands, simulate output and ask for diagnosis, repair and verification.','Run a technical interview with follow-up questions.','Write original certification questions. Ask for reasoning and explain distractors.','Present a flawed Kubernetes manifest and ask for a correction and verification.','Teach with short questions, analogies and progressive examples.'];
    tasks.push(...(pt?[
      'Faça um diagnóstico inicial sem pressupor estudo prévio. Identifique lacunas antes de ensinar.',
      'Explore os pontos fracos selecionados. Após cada erro, proponha uma variação para confirmar a correção.',
      'Teste transferência para um cenário inédito sem pistas. Peça justificativa e um contraexemplo.',
      'Intercale temas pendentes e erros recentes. Volte à primeira dificuldade ao final.',
      'Comece no nível escolhido e aumente a complexidade a cada acerto independente. Reduza após erro.'
    ]:[
      'Assess prior knowledge before teaching. Assume no previous study.',
      'Target selected weaknesses. After each mistake, test the correction with a variation.',
      'Test transfer to a novel scenario without hints. Ask for reasoning and a counterexample.',
      'Alternate due topics and recent mistakes. Revisit the first difficulty at the end.',
      'Start at the selected level. Increase complexity after independent successes and lower it after errors.'
    ]));
    const scope=selected.map(t=>({competencia:t.id,licao:t.les,dimensao:t.dimension,tema:t.title,
      contexto:t.detail?.slice(0,400),nivel:t.trainingLevel}));
    const first=scope[0];
    const sample={schema:'kubernetes-visual/avaliacao-ia',versao:1,sessao:{id:s.id,modalidade:s.mode,encerrada:true},
      exercicios:[{licao:first.licao,competencia:first.competencia,dimensao:first.dimensao,resultado:'erro',
        evidencia:pt?'Substitua pela evidência observada':'Replace with observed evidence'}],recomendacoes:[]};
    return [
      pt?`Conduza uma sessão de Kubernetes em português de ${s.minutes} minutos.`:`Run a ${s.minutes}-minute Kubernetes session in English.`,
      tasks[modes.indexOf(s.mode)],
      ({
        soft:pt?'Nível Soft. Use linguagem simples e um conceito por vez.':'Soft level. Use plain language and one concept at a time.',
        medium:pt?'Nível Médio. Use situações práticas e peça justificativas.':'Medium level. Use practical scenarios and ask for reasoning.',
        hard:pt?'Nível Hard. Combine restrições, falhas e decisões com consequências. Exija validação.':'Hard level. Combine constraints, failures and trade-offs. Require verification.'
      })[s.level||'medium'],
      pt?'Uma pergunta por vez. Espere minha tentativa antes de explicar. Use somente estes tópicos. Priorize dificuldades. Não solicite dados reais de clusters.':
        'One question at a time. Wait for my attempt before explaining. Focus on the listed topics and weaknesses. Never request real cluster data.',
      pt?'Comece sem dicas. Após um acerto, respeite o nível escolhido e proponha um cenário novo e peça justificativa. Após erro ou ajuda, retome o tema mais tarde com outra questão. Um acerto isolado não comprova domínio.':
        'Start without hints. After a success, stay within the chosen level and use a new scenario and ask for reasoning. After mistakes or hints, revisit the topic later with a different question. One success does not establish mastery.',
      ...(selected.some(x=>x.trainingLevel)?[pt?'Use o nível indicado em cada tema.':'Use the level specified for each topic.']:[]),
      ...(memory?[memory]:[]),
      JSON.stringify(scope,null,2),
      pt?'Ao final, após pelo menos uma tentativa, devolva apenas JSON válido sem Markdown. Preserve o esquema, versão e sessão do exemplo. Registre 1 a 20 exercícios reais usando as trincas exatas de competência, lição e dimensão acima. Use resultado independente, assistido ou erro. Evidências e recomendações em uma linha de até 240 caracteres, no máximo 5 recomendações. Não acrescente campos. Exemplo de formato':
        'At the end, after at least one attempt, return only valid JSON without Markdown. Keep the schema, version and session from this example. Record 1 to 20 actual exercises using the exact competency, lesson and dimension triples above. Use independente for unaided success, assistido for assisted success or erro for mistakes. Use single-line evidence and recommendations of up to 240 characters each, at most 5 recommendations. No extra fields. Example format',
      JSON.stringify(sample,null,2)
    ].join('\n\n');
  }

  function validateTraining(state,topics) {
    check(obj(state) && Object.keys(state).every(k=>['notes','plan'].includes(k)));
    if (Object.hasOwn(state,'notes')) {
      check(obj(state.notes));
      for (const [id,note] of Object.entries(state.notes)) {
        check(topics.has(id) && typeof note==='string' && note.length<=600 && note.trim().length>0);
      }
    }
    if (!Object.hasOwn(state,'plan')) return;
    const p=state.plan;
    check(exact(p,['created','minutes','blocks']) && int(p.created) && [15,30,45,60].includes(p.minutes));
    check(list(p.blocks,12) && p.blocks.length>0);
    for (const b of p.blocks) {
      check(exact(b,['id','state','reason']) && topics.has(b.id) && ['todo','done','skip'].includes(b.state));
      check(['miss','repeated','assisted','due','external','retest','newTopic','variation','free','uncertain'].includes(b.reason));
    }
    check(unique(p.blocks.map(b=>b.id)) && p.blocks.reduce((n,b)=>n+root.K8SStudy.duration(topics.get(b.id)),0)<=p.minutes);
  }
  function saveTraining(storage,state,topics) {
    validateTraining(state,topics);
    storage.setItem(keys.training,JSON.stringify(state));
  }
  function backup(data) { return JSON.stringify({schema:'kubernetes-visual/progresso',versao:4,data},null,2); }
  function validateBackup(raw,topics,checks) {
    const b=parse(raw,4000000);
    check(exact(b,['schema','versao','data']) && b.schema==='kubernetes-visual/progresso' && [1,2,3,4].includes(b.versao),'schema');
    const d=b.data;
    if (b.versao===1) {
      check(exact(d,Object.keys(keys).filter(k=>!['training','activity','lab'].includes(k))));
      d.training={};
    }
    if (b.versao<3) {
      check(exact(d,Object.keys(keys).filter(k=>!['activity','lab'].includes(k))));
      d.activity={};
    }
    if (b.versao<4) {
      check(exact(d,Object.keys(keys).filter(k=>k!=='lab')));
      d.lab={};
    }
    check(exact(d,Object.keys(keys)));
    // Provas práticas (ADR-043): tarefa → [quando, com ajuda, segundos]; exame → [nota, quando].
    const p=d.lab,when=n=>int(n) && n<=8640000000000000;
    check(obj(p) && Object.keys(p).every(k=>['done','best'].includes(k)));
    check(obj(p.done||{}) && Object.keys(p.done||{}).length<=200 && Object.entries(p.done||{}).every(([k,v])=>/^[a-z][a-z-]{1,40}$/.test(k) &&
      list(v,3) && v.length===3 && when(v[0]) && [0,1].includes(v[1]) && int(v[2])));
    check(obj(p.best||{}) && Object.entries(p.best||{}).every(([k,v])=>['cka','ckad','cks'].includes(k) && list(v,2) && v.length===2 && int(v[0]) && v[0]<=100 && when(v[1])));
    const a=d.activity;
    check(obj(a) && Object.keys(a).every(k=>['since','days','weekly','daily','trimmed'].includes(k)));
    for (const k of ['since','trimmed']) if (Object.hasOwn(a,k)) check(int(a[k]) && a[k]<=8640000000000000);
    if (Object.hasOwn(a,'weekly')) check(int(a.weekly) && a.weekly>=1 && a.weekly<=7);
    if (Object.hasOwn(a,'daily')) check(int(a.daily) && a.daily>=1 && a.daily<=500);
    if (Object.hasOwn(a,'days')) {
      check(obj(a.days));
      for (const [key,values] of Object.entries(a.days)) {
        check(/^(0|[1-9][0-9]{0,7})$/.test(key) && list(values,4) && values.length===4 &&
          values.every(n=>int(n)&&n<=100000000));
      }
    }
    validateTraining(d.training,topics);
    check(list(d.done,topics.size) && unique(d.done) && d.done.every(id=>typeof id==='string' && topics.has('lesson:'+id)));
    check(list(d.checks,checks.size) && unique(d.checks) && d.checks.every(id=>checks.has(id)));
    check(obj(d.best) && Object.entries(d.best).every(([k,n])=>['kcna','kcsa'].includes(k) && int(n) && n<=100));
    check(obj(d.cards));
    for(const [id,c] of Object.entries(d.cards)) {
      check(topics.get(id)?.kind==='question','topic');
      const fields=['box','seen','right','due'];
      if (obj(c) && Object.hasOwn(c,'last')) fields.push('last');
      check(exact(c,fields) && fields.every(k=>int(c[k])) && c.seen>0 && c.right<=c.seen && c.box<=5 && c.box<=c.right);
    }
    check(list(d.events,root.K8SEvidence.limit) && d.events.every(e=>(exact(e,['id','result','at']) ||
      (exact(e,['id','result','at','confidence']) && ['guess','unsure','sure'].includes(e.confidence))) &&
      ['question','lab'].includes(topics.get(e.id)?.kind) && int(e.at) && results.includes(e.result)));
    check(list(d.external,50));
    d.external.forEach(s=>validateSession(s,topics));
    check(unique(d.external.map(s=>s.id)));
    return d;
  }
  function restore(raw,storage,topics,checks) {
    const data=validateBackup(raw,topics,checks);
    const old=Object.values(keys).map(key=>[key,storage.getItem(key)]);
    let written=0;
    try {
      for (const [k,key] of Object.entries(keys)) {
        storage.setItem(key,JSON.stringify(data[k]));
        written++;
      }
    } catch {
      for (const [key,value] of old.slice(0,written).reverse()) {
        if (value===null) storage.removeItem(key); else storage.setItem(key,value);
      }
      throw new Error('storage');
    }
  }
  Object.assign(root.K8SStudy,{levels,modes,times,read,saveTraining,save,accept,preview,prompt,backup,validateBackup,restore});
})(window);
