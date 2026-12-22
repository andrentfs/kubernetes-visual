// ADR-023 · Metrics use the evidence available on this device.
(function(root){
  'use strict';
  const M=root.K8SStudy, A=root.K8SActivity,day=A.day,DAY=86400000;
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const metric=(n,d)=>d?Math.round(100*n/d)+'% ('+n+'/'+d+')':'—';
  const date=n=>new Date(n*DAY).toLocaleDateString(t('pt-BR','en-US'),{day:'2-digit',month:'short',timeZone:'UTC'});
  const minutes=ms=>ms==null?'—':ms>0&&ms<60000?'<1 min':Math.floor(ms/60000)+' min';
  const midnight=n=>{const d=new Date(n*DAY);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()).getTime();};
  const total=v=>v[0]+v[1]+v[2];
  function daysOf(data,source){
    const days=new Map();
    if (source!=='ai') for (const [n,v] of Object.entries(data.activity.days||{})) days.set(+n,[...v]);
    function add(at,result){
      const n=day(at);
      if (!days.has(n)) days.set(n,[0,0,0,0]);
      days.get(n)[['independente','assistido','erro'].indexOf(result)]++;
    }
    if (source!=='ai') data.events.forEach(e=>add(e.at,e.result));
    if (source!=='local') for (const s of data.external) {
      for (const e of s.report?.exercicios||[]) add(s.received,e.resultado);
    }
    return days;
  }
  function streak(days,today){
    const active=[...days.keys()].filter(n=>n<=today&&total(days.get(n))).sort((a,b)=>a-b);
    let current=0,best=0,prev;
    for (const n of active) {
      current=n===prev+1?current+1:1;
      best=Math.max(best,current);prev=n;
    }
    return {current:prev>=today-1?current:0,best};
  }
  function retained(data,at){
    const logs=new Map();
    for (const e of data.events) if (e.at<=at) {
      if (!logs.has(e.id)) logs.set(e.id,[]);
      logs.get(e.id).push(e);
    }
    return [...logs.values()].filter(log=>M.retention(log,at).strong).length;
  }
  function summarize(data,days,source,start,end){
    let active=0,attempts=0,right=0,help=0,ms=0;
    for(const [n,v] of days) if(n>=start&&n<end){
      if(total(v)) active++;
      attempts+=total(v);right+=v[0];help+=v[1];ms+=v[3];
    }
    const complete=start>=day(data.activity.since??Date.now())+1;
    const historical=source!=='ai' && complete && !data.activity.trimmed;
    return {start,end,complete,active,attempts,right,help,ms:complete&&source!=='ai'?ms:null,
      retained:historical?retained(data,midnight(end)-1):null};
  }
  function compare(data,days,source,week,today){
    const d=new Date(today*DAY),year=d.getUTCFullYear(),month=d.getUTCMonth();
    const edge=i=>week?today-(d.getUTCDay()+6)%7-i*7:Date.UTC(year,month-i,1)/DAY;
    const prior=summarize(data,days,source,edge(2),edge(1));
    const recent=summarize(data,days,source,edge(1),edge(0));
    const range=r=>date(r.start)+' – '+date(r.end-1)+(r.complete?'':'*');
    const labels=t(['Dias ativos','Tempo medido','Tentativas','Autonomia','Com ajuda','Retenção local'],['Active days','Measured time','Attempts','Independence','With help','Local retention']);
    const values=r=>[r.complete||r.active?r.active:'—',minutes(r.ms),r.complete||r.attempts?r.attempts:'—',metric(r.right,r.attempts),metric(r.help,r.attempts),r.retained??'—'];
    const diff=prior.attempts&&recent.attempts?Math.round(100*(recent.right/recent.attempts-prior.right/prior.attempts)):null;
    return `<div><h2>${week?t('Semanas completas','Full weeks'):t('Meses completos','Full months')}</h2>
      <table><thead><tr><th></th><th>${range(prior)}</th><th>${range(recent)}</th></tr></thead>
      <tbody>${labels.map((name,i)=>`<tr><th>${name}</th><td>${values(prior)[i]}</td><td>${values(recent)[i]}</td></tr>`).join('')}</tbody></table>
      <p>${diff===null?t('Sem base para comparação','No basis for comparison'):labels[3]+' · '+(diff>0?'+':'')+diff+' p.p.'}</p>
      ${prior.complete&&recent.complete?'':'<small>* '+t('Histórico parcial. Apenas tentativas disponíveis.','Partial history. Available attempts only.')+'</small>'}</div>`;
  }

  function consistency(host,data){
    let source='all';
    const today=day(Date.now()),weekStart=today-(new Date(today*DAY).getUTCDay()+6)%7;
    const a=data.activity;
    const title=t('Consistência de estudos','Study consistency');
    document.title=title+' · Kubernetes Visual';
    host.innerHTML=`<section class="pf insights"><div class="pf-head"><h1>${title}</h1>
      <a href="#desempenho">${t('Meu desempenho','My performance')}</a>
      <a href="#prontidao">${t('Certificações','Certifications')}</a></div>
      ${root.K8SStudyUI.studyNotice()}
      <div class="pf-head"><div class="pf-filter">${['all','local','ai'].map((k,i)=>`<button data-origin="${k}">${t(['Todos','Local','IA'],['All','Local','AI'])[i]}</button>`).join('')}</div>
      <button class="pop" id="activity-pause"></button></div>
      <div id="activity-summary" aria-live="polite"></div>
      <form id="activity-goals"><label>${t('Tentativas por dia','Daily attempts')} <input name="daily" required type="number" min="1" max="500" value="${a.daily||5}"></label>
      <label>${t('Dias por semana','Days per week')} <input name="weekly" required type="number" min="1" max="7" value="${a.weekly||4}"></label>
      <button class="pop go">${t('Salvar metas','Save goals')}</button><span role="status"></span></form>
      <div id="activity-history"></div></section>`;
    const pause=host.querySelector('#activity-pause');
    function draw(){
      pause.textContent=A.paused()?t('Retomar contagem','Resume timing'):t('Pausar contagem','Pause timing');
      host.querySelectorAll('[data-origin]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.origin===source)));
      if (A.failed) host.querySelector('#activity-goals span').textContent=t('Não foi possível registrar toda a atividade.','Some activity could not be recorded.');
      const days=daysOf(data,source);
      const s=streak(days,today),now=Date.now(),strong=retained(data,now);
      const week=summarize(data,days,source,weekStart,today+1);
      const attempts=total(days.get(today)||[0,0,0]);
      const ms=[...days.values()].reduce((sum,v)=>sum+v[3],0);
      const labels=t(['Sequência','Recorde','Tempo local','Hoje','Dias na semana','Retenção local'],['Day streak','Best streak','Local time','Today','Days this week','Local retention']);
      const values=[s.current,s.best,minutes(source==='ai'?null:ms),attempts+'/'+(a.daily||5),week.active+'/'+(a.weekly||4),source==='ai'?'—':strong];
      host.querySelector('#activity-summary').innerHTML=`<div class="pf-stats">${values.map((v,i)=>`<div><b>${v}</b>${labels[i]}</div>`).join('')}</div>
        <small>${t('Dias ativos exigem uma tentativa. A IA usa a data de importação. Tempo e retenção usam apenas dados locais.','Active days require an attempt. AI uses import dates. Time and retention use local data only.')}</small>`;
      const since=day(a.since??now);
      const cells=Array.from({length:365},(_,i)=>{
        const n=today-364+i,v=days.get(n)||[0,0,0,0],count=total(v);
        const unknown=n<since&&!count&&!v[3];
        const info=date(n)+' '+new Date(n*DAY).getUTCFullYear()+' · '+(unknown?t('Sem dados','Unknown'):count+' '+t('tentativas','attempts')+(source==='ai'||n<since?'':' · '+minutes(v[3])));
        return `<button title="${info}" aria-label="${info}" class="heat-${unknown?'unknown':count>=10?4:count>=5?3:count>=2?2:count}"></button>`;
      });
      const milestone=[100,50,25,10,5,1].find(n=>strong>=n);
      host.querySelector('#activity-history').innerHTML=`<h2>${t('Últimos 365 dias','Last 365 days')}</h2>
        <small>${t('Contorno vazio indica histórico indisponível. Os tons indicam 0, 1, 2–4, 5–9 ou 10+ tentativas.','Outlined cells indicate unavailable history. Shades indicate 0, 1, 2–4, 5–9 or 10+ attempts.')}</small>
        <div class="year-grid" style="--offset:${1+(new Date((today-364)*DAY).getUTCDay()+6)%7}">${cells.join('')}</div>
        <output id="day-info">${date(today)} · ${attempts} ${t('tentativas','attempts')}</output>
        ${source!=='ai'&&milestone?`<p>✓ ${t('Conquista · retenção confirmada em pelo menos','Milestone · confirmed retention in at least')} ${milestone} ${t('competência(s)','skill(s)')}</p>`:''}
        <div class="pf-grid">${compare(data,days,source,true,today)}${compare(data,days,source,false,today)}</div>
        <small>${t('Tempo medido a partir de','Timing started on')} ${date(since)}. ${t('Pausa ao ocultar a aba, sair da janela ou após 60 s sem interação. Traços indicam dados insuficientes. Períodos antigos podem ter resultados parciais.','Timing pauses on hidden tabs, loss of focus or 60 seconds of inactivity. Dashes indicate insufficient data. Earlier results may be partial.')}</small>`;
      const grid=host.querySelector('.year-grid');
      grid.scrollLeft=grid.scrollWidth;
      const cellsUI=grid.querySelectorAll('button');
      cellsUI.forEach((b,i)=>b.tabIndex=i===364?0:-1);
      grid.onclick=grid.onfocusin=grid.onpointerover=e=>{
        if (e.target.title) host.querySelector('#day-info').textContent=e.target.title;
      };
      grid.onkeydown=e=>{
        const offset={ArrowUp:-1,ArrowDown:1,ArrowLeft:-7,ArrowRight:7}[e.key];
        if (!offset) return;
        e.preventDefault();
        cellsUI[[...cellsUI].indexOf(e.target)+offset]?.focus();
      };
    }
    pause.onclick=()=>{A.pause(!A.paused());a.days=M.read(localStorage).activity.days;draw();};
    const summaryNode=host.querySelector('#activity-summary');
    const refresh=root.setInterval(()=>{
      if (!summaryNode.isConnected) {root.clearInterval(refresh);return;}
      if (document.hidden||A.paused()||source==='ai') return;
      try {
        const latest=M.read(localStorage).activity;
        const value=Object.values(latest.days||{}).reduce((sum,v)=>sum+v[3],0);
        host.querySelector('#activity-summary .pf-stats div:nth-child(3) b').textContent=minutes(value);
        a.days=latest.days;
      } catch { A.failed=true; }
    },15000);
    host.querySelectorAll('[data-origin]').forEach(b=>b.onclick=()=>{source=b.dataset.origin;draw();});
    host.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const form=e.target;
      const goals={daily:+form.elements.daily.value,weekly:+form.elements.weekly.value};
      A.update(state=>Object.assign(state,goals));
      if (!A.failed) { Object.assign(a,goals);draw(); }
      form.querySelector('span').textContent=A.failed?t('Falha ao salvar','Save failed'):t('Metas salvas','Goals saved');
    };
    draw();
  }

  // Only a verified repair is evidence for an operational competency.
  const labs={
    cka:{pvpvc:['08'],tnode:['09'],tcomp:['10','11'],tsvc:['01','02','12','13','14'],
      cm:['04'],hpa:['16'],sched:['06'],rbac:['15'],netpol:['13'],ing:['14'],dns:['12']},
    ckad:{probes:['02'],debug:['03','04','05'],cm:['04'],req:['06'],netpol:['13'],svc:['01'],ing:['14']},
    cks:{netsec:['13'],rbac:['15']}
  };
  function matrix(exam){
    if (labs[exam]) return root.CERTS[exam].weights.map(([domain,weight])=>({
      domain,weight,skills:root.CERTS[exam].comp[domain].map(([key,lessons])=>({
        key,lesson:lessons[0],ids:[...(labs[exam][key]||[]).map(n=>'lab:'+n+':correcao'),
          ...Object.entries(root.K8SLABTASKS||{}).filter(([,x])=>x[3][exam]===domain+'-'+key).map(([id])=>'task:'+id)]
      }))
    }));
    return Object.entries(root.RECALL_EXAMS[exam].d).map(([domain,d])=>({
      domain,weight:d.w,skills:Object.entries(root.K8SExamTopics[exam+'.'+domain]).map(([key,numbers])=>({
        key,ids:[...root.RECALL.filter(q=>q.exam?.some(([e,k,s])=>e===exam&&k===domain&&s===key)).map(q=>q.id),
          ...numbers.map(n=>'qz:'+exam+'-'+String(n).padStart(2,'0'))]
      }))
    }));
  }

  function assess(domains,events,now){
    const today=day(now);
    const local=events.filter(e=>e.at<=now&&day(e.at)>today-90).sort((a,b)=>a.at-b.at);
    const rows=domains.map(d=>{
      const dates=new Set();
      let spaced=false;
      const skills=d.skills.map(skill=>{
        const ids=new Set(skill.ids);
        const log=local.filter(e=>ids.has(e.id));
        const last=log.at(-1);
        for(const e of log) {
          dates.add(day(e.at));
          if (day(e.at)>today-30&&e.at-log[0].at>=DAY) spaced=true;
        }
        return {...skill,last,strong:M.retention(log,now).strong};
      });
      const n=skills.length,covered=skills.filter(s=>s.ids.length).length;
      const seen=skills.filter(s=>s.last).length;
      const right=skills.filter(s=>s.last?.result==='independente').length;
      const strong=skills.filter(s=>s.strong).length;
      const confidence=!n||seen/n<.5||dates.size<3?0:seen/n>=.8&&dates.size>=5&&spaced?2:1;
      return {...d,skills,n,covered,seen,right,strong,confidence,days:dates.size};
    });
    const ready=rows.every(d=>d.confidence&&d.covered===d.n)&&rows.reduce((sum,d)=>sum+d.weight,0)===100;
    return {rows,score:ready?Math.round(rows.reduce((sum,d)=>sum+d.weight*d.strong/d.n,0)):null};
  }

  function readiness(host,data,topics){
    const title=t('Prontidão para certificações','Certification readiness');
    document.title=title+' · Kubernetes Visual';
    const exams=['kcna','kcsa','ckad','cka','cks'];
    host.innerHTML=`<section class="pf insights"><div class="pf-head"><h1>${title}</h1>
      <a href="#desempenho">${t('Meu desempenho','My performance')}</a><a href="#consistencia">${t('Consistência','Consistency')}</a></div>
      ${root.K8SStudyUI.studyNotice()}
      <div class="pf-filter">${exams.map(id=>`<button data-exam-id="${id}">${id.toUpperCase()}</button>`).join('')}</div>
      <div id="exam-report"></div></section>`;
    const buttons=host.querySelectorAll('[data-exam-id]');
    function draw(id){
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.examId===id)));
      const practical=!!labs[id],copy=root.CERTTXT[LANG][id];
      const {rows,score}=assess(matrix(id),data.events,Date.now());
      const meta=root.CERTS_META;
      const source=practical?meta.source+'/blob/'+meta.commit+'/'+encodeURIComponent(meta.files[id]):root.K8SQUIZ[id].source;
      const confidence=t(['Insuficiente','Moderada','Alta'],['Insufficient','Moderate','High']);
      const name=d=>practical?copy.dom[d.domain]:root.RECALL_EXAMS[id].d[d.domain][LANG];
      function item(s){
        const x=topics.get(s.last?.id||s.ids[0]);
        const state=!s.ids.length?t('Falta laboratório','No mapped lab'):!s.last?t('Sem tentativa','No attempt'):
          s.strong?t('Indícios de retenção','Evidence of retention'):root.K8SStudyUI.label(s.last.result);
        const path=practical?s.lesson+'-1':x.link;
        const practice=x?(practical?x.link:'reteste/'+x.id):null;
        return `<li><b>${esc(practical?copy.c[s.key]:s.key)}</b> · ${state}
          ${s.last?'<small>'+date(day(s.last.at))+' · '+esc(x.title)+'</small>':''}
          <div class="pf-links"><a href="#${path}">${t('Estudar','Study')}</a>
          ${practice?`<a href="#${practice}">${t('Praticar','Practice')} →</a>`:''}</div></li>`;
      }
      host.querySelector('#exam-report').innerHTML=`<h2>${id.toUpperCase()} · ${score===null?t('Dados insuficientes','Insufficient data'):score+'% '+t('de retenção ponderada','weighted retention')}</h2>
        <p>${t('Últimos 90 dias de prática local.','Last 90 days of local practice.')}</p>
        <p>${practical?t('Contam as correções no simulador de incidentes e as tarefas das provas práticas, no treino ou na prova. Um acerto exige o estado final conferido. As atividades exercitam parte de cada competência.','Repairs in the incident simulator and practice exam tasks count, whether you practise them or take the exam. Success requires the checked final state. Activities exercise part of each skill.'):
          t('Questões de aula e simulado agrupadas por subtema.','Lesson and mock exam questions grouped by subtopic.')}</p>
        <details><summary>${t('Como interpretar os resultados','How to read the results')}</summary>
          <p>${t('Cobertura do curso conta atividades mapeadas. Sua cobertura conta competências praticadas. Autonomia usa o último resultado de cada competência praticada. Retenção exige acertos espaçados.','Course coverage counts mapped activities. Your coverage counts skills practiced. Independence uses the latest outcome per practiced skill. Retention requires spaced successes.')}</p>
          <p>${t('O índice exige cobertura integral das atividades e, em cada domínio, pelo menos 50% das competências praticadas em três ou mais dias. Confiança alta requer 80%, cinco dias e um reteste espaçado nos últimos 30 dias.','The index requires full activity coverage and at least 50% of skills practiced across three or more days per domain. High confidence requires 80%, five days and a spaced retest in the last 30 days.')}</p></details>
        ${rows.map(d=>{
          const values=[metric(d.covered,d.n),metric(d.seen,d.n),metric(d.right,d.seen),metric(d.strong,d.n)];
          const names=t(['Cobertura do curso','Sua cobertura','Autonomia','Retenção'],['Course coverage','Your coverage','Independence','Retention']);
          return `<section class="exam-domain"><h3>${esc(name(d))} · ${d.weight}%</h3>
            <small>${t('Confiança','Confidence')} · ${confidence[d.confidence]} · ${d.days} ${t('dias de prática','practice days')}</small>
            <div class="exam-metrics">${values.map((v,i)=>`<span>${names[i]}<b>${v}</b></span>`).join('')}</div>
            <small>${d.covered<d.n?t('Faltam atividades para ','Missing activities for ')+(d.n-d.covered)+t(' competências. ',' skills. '):''}
            ${!d.confidence?t('Para a amostra mínima, faltam ','Minimum sample still needs ')+Math.max(0,Math.ceil(d.n/2)-d.seen)+t(' competências e ',' skills and ')+Math.max(0,3-d.days)+t(' dias.',' days.'):''}</small>
            <details><summary>${t('Competências e exercícios','Skills and exercises')} · ${d.n}</summary>
              <ul>${d.skills.map(item).join('')}</ul></details></section>`;
        }).join('')}
        <p><a href="${source}" target="_blank" rel="noopener noreferrer">${t('Matriz do curso','Course matrix')} · ${practical?meta.version:meta.commit}</a> · ${t('Revisão','Reviewed')} ${practical?meta.checked:'2026-12-04'}</p>`;
    }
    buttons.forEach(b=>b.onclick=()=>draw(b.dataset.examId));
    draw('kcna');
  }
  function open(host,questions,exam){
    A.flush();
    const topics=M.catalog(L,questions,root.INCIDENTS.cases,LANG);
    let data;
    try{
      data=M.read(localStorage);
      M.validateBackup(M.backup(data),topics,root.K8SStudyUI.checklist());
    } catch {
      host.textContent=t('Não foi possível ler o histórico.','Unable to read history.');return;
    }
    if(exam) readiness(host,data,topics);else consistency(host,data);
  }
  root.K8SInsights={open,daysOf,streak,summarize,assess,matrix};
})(window);
