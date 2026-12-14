// ADR-022. All totals are projections of recorded attempts, never card counters.
(function(root){
  'use strict';
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const outcomes=['independente','assistido','erro'];
  const dims=['conceito','pratica','diagnostico','correcao'];
  const count=(rows,i)=>rows.filter(x=>x.result===outcomes[i]).length;
  const pct=(n,d)=>d?Math.round(100*n/d)+'%':'—';
  const rate=rows=>pct(count(rows,0),rows.length);
  const dayKey=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  const date=d=>d.toLocaleDateString(t('pt-BR','en-US'),{day:'2-digit',month:'short'});
  const link=(mode,ids)=>'#estudar/'+mode+'/'+ids.slice(0,5).join('/');
  const by=(rows,key)=>rows.reduce((map,x)=>{
    const id=key(x);
    if (!map.has(id)) map.set(id,[]);
    map.get(id).push(x);
    return map;
  },new Map());

  function series(days,rows){
    const buckets=by(rows,x=>x.day);
    const daily=days.map(d=>buckets.get(dayKey(d))||[]);
    const peak=Math.max(1,...daily.map(a=>a.length));
    const description=(d,a)=>esc(date(d)+' · '+a.length+' · '+rate(a)+' '+t('sem ajuda','unaided')+' · '+pct(count(a,1),a.length)+' '+t('com ajuda','assisted'));
    const labels=`<div class="pf-axis"><span>${date(days[0])}</span><span>${date(days.at(-1))}</span></div>`;
    const bars=daily.map((a,i)=>`<div title="${description(days[i],a)}" style="height:${100*a.length/peak}%">${outcomes.map((_,j)=>`<i class="pf-c${j}" style="flex:${count(a,j)}"></i>`).join('')}</div>`).join('');
    const heat=daily.map((a,i)=>`<i title="${description(days[i],a)}" style="--intensity:${a.length?25+75*a.length/peak:0}%"></i>`).join('');
    const step=days.length===7?1:days.length===30?5:15;
    let autonomy='';
    for(let i=0;i<days.length;i+=step){
      const a=daily.slice(i,i+step).flat();
      if (!a.length) continue;
      autonomy+=`<div class="pf-line"><span>${date(days[i])}${step>1?' – '+date(days[i+step-1]):''}</span>
        ${strip(a)}<b>${rate(a)} / ${pct(count(a,1),a.length)}</b></div>`;
    }
    return `<div><h2>${t('Evolução diária','Daily progress')}</h2>
      <small>${t('Máximo por dia','Daily peak')} · ${peak}</small>
      <div class="pf-bars">${bars}</div>${labels}
      <details><summary>${t('Resultados por dia','Daily results')}</summary>${daily.map((a,i)=>a.length?'<p>'+description(days[i],a)+'</p>':'').join('')}</details></div>
      <div><h2>${t('Autonomia','Independence')}</h2><small>${t('Sem ajuda / com ajuda','Unaided / with help')}</small>${autonomy}
      <h3>${t('Dias de prática','Practice days')} · ${buckets.size}/${days.length}</h3>
      <div class="pf-heat">${heat}</div>${labels}</div>`;
  }

  function strip(a){
    return `<div class="pf-strip" title="${outcomes.map((_,i)=>count(a,i)).join(' / ')}">${outcomes.map((_,i)=>`<i class="pf-c${i}" style="flex:${count(a,i)}"></i>`).join('')}</div>`;
  }

  function radar(rows){
    const labels=t(['Conceito','Prática','Diagnóstico','Correção'],['Concept','Practice','Diagnosis','Repair']);
    const values=dims.map(d=>rows.filter(x=>x.topic.dimension===d));
    const point=(i,r)=>[90+[0,1,0,-1][i]*72*r,90+[ -1,0,1,0][i]*72*r];
    const polygon=rs=>rs.map((r,i)=>point(i,r).join(',')).join(' ');
    const scores=values.map(a=>a.length?count(a,0)/a.length:0);
    return `<div><h2>${t('Radar de competências','Skill radar')}</h2><div class="pf-radar">
      <svg viewBox="0 0 180 180" aria-hidden="true" fill="none" stroke="var(--line2)">
      ${[.25,.5,.75,1].map(r=>`<polygon points="${polygon(dims.map(()=>r))}"/>`).join('')}
      <path d="M18 90H162M90 18V162"/>
      <polygon points="${polygon(scores)}" fill="var(--green3)" fill-opacity=".24" stroke="var(--green3)" stroke-width="2"/>
      ${scores.map((r,i)=>{const [x,y]=point(i,r),[tx,ty]=point(i,1.15);
        return `<text x="${tx}" y="${ty+4}" text-anchor="middle" font-size="11" stroke="none" fill="var(--ink)">${i+1}</text>`+
          (values[i].length?`<circle cx="${x}" cy="${y}" r="4" fill="var(--green3)"/>`:'');
      }).join('')}</svg><div>${values.map((a,i)=>`<p>${i+1}. ${labels[i]} · <b>${rate(a)}</b> (${a.length})</p>`).join('')}</div></div></div>`;
  }

  root.K8SPerformance=function(host,questions){
    const M=root.K8SStudy;
    const topics=M.catalog(L,questions,root.INCIDENTS.cases,LANG);
    let data;
    try {
      data=M.read(localStorage);
      M.validateBackup(M.backup(data),topics,root.K8SStudyUI.checklist());
    } catch {
      host.textContent=t('Não foi possível ler o histórico deste navegador.','Could not read this browser’s history.');
      return;
    }
    let source='all',period=30;
    const ai=t('IA','AI');
    const names=t(['Sem ajuda','Com ajuda','Erros'],['Unaided','With help','Mistakes']);
    const buttons=(key,entries)=>`<div class="pf-filter">${entries.map(([id,name])=>`<button type="button" data-${key}="${id}">${name}</button>`).join('')}</div>`;
    host.innerHTML=`<section class="pf"><div class="pf-head"><h1>${t('Meu desempenho','My performance')}</h1>
      <a href="#consistencia">${t('Consistência','Consistency')}</a>
      <a href="#prontidao">${t('Prontidão','Readiness')}</a>
      <a href="#mapa">${t("Mapa de conhecimento","Knowledge map")}</a><a href="#revisao">${t('Revisão do dia','Daily review')} →</a></div>
      ${root.K8SStudyUI.studyNotice()}
      <div class="pf-head">${buttons('source',[['all',t('Todos','All')],['local','Local'],['ai',ai]])}
      ${buttons('days',[7,30,90].map(n=>[n,n+t(' dias',' days')]))}</div>
      <div id="pf-content"></div></section>`;
    const output=host.querySelector('#pf-content');
    const lessons=new Map(L.map(l=>[l.id,l]));
    function draw(){
      host.querySelectorAll('.pf-filter button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.source===source||Number(b.dataset.days)===period)));
      const now=Date.now(),today=new Date(now);
      const days=Array.from({length:period},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-period+i+1));
      const inRange=at=>at<=now && dayKey(new Date(at))>=dayKey(days[0]);
      const events=source==='ai'?[]:data.events.filter(e=>inRange(e.at));
      const external=source==='local'?[]:data.external.filter(s=>s.report && inRange(s.received));
      const rows=[...events.map(e=>({...e,origin:'Local'})),...external.flatMap(s=>s.report.exercicios.map(e=>({
        id:e.competencia,result:e.resultado,at:s.received,origin:ai,evidence:e.evidencia
      })))].map(e=>({...e,day:dayKey(new Date(e.at)),topic:topics.get(e.id)})).sort((a,b)=>a.at-b.at);
      const stats=[...names.map((name,i)=>[name,count(rows,i)]),[t('Autonomia','Independence'),rate(rows)],[t('Sessões de IA','AI sessions'),external.length]];
      const summary=`<div class="pf-stats" aria-live="polite"><div><b>${rows.length}</b>${t('Tentativas','Attempts')}</div>
        ${stats.map(([name,n],i)=>`<div><b>${n}</b>${i<3?`<i class="pf-c${i}"></i>`:''}${name}</div>`).join('')}</div>
        <small>${events.length} local · ${rows.length-events.length} ${ai} · ${t('Cada ação de laboratório conta como tentativa. Avaliações de IA são não verificadas e usam a data de importação.','Each lab action counts as an attempt. AI feedback is unverified and dated by import.')}</small>`;
      const diagnostic=link('diagnostica',TX().mods.slice(0,5).map((_,i)=>'lesson:'+L.find(l=>l.mod===i).id));
      if (!rows.length) {
        output.innerHTML=summary+`<h2>${t('Sem tentativas neste recorte','No attempts in this selection')}</h2>
          <a class="pop go" href="${diagnostic}">${t('Fazer avaliação diagnóstica','Start diagnostic assessment')} →</a>`;
        return;
      }
      const ranked=M.rank(topics,{events:source==='ai'?[]:data.events,external,done:[],cards:source==='ai'?{}:data.cards},now);
      const ids=new Set(rows.map(x=>x.id));
      const observed=ranked.filter(x=>ids.has(x.id));
      const groups=by(rows,x=>x.topic.les);
      const priority=observed.filter(x=>x.latest==='erro' || (x.reason==='external' && x.report.result==='erro'));
      const consolidate=observed.filter(x=>!priority.includes(x) && (x.latest==='assistido'|| x.reason==='external'));
      const due=observed.filter(x=>x.score>=40 && !priority.includes(x) && !consolidate.includes(x));
      const positive=observed.filter(x=>x.score<40 && (x.latest==='independente'||x.report?.result==='independente'));
      const targets=[...priority,...consolidate].map(x=>x.id);
      function focusList(title,list) {
        if (!list.length) return '';
        return `<div><h3>${title}</h3><ul>${list.slice(0,5).map(x=>{
          const last=rows.filter(e=>e.id===x.id).at(-1);
          const reason=x.reason==='maintenance'?names[0]:root.K8SStudyUI.label(x.reason);
          return `<li><a href="#${x.link}">${esc(x.title)}</a>
            <small>${reason} · ${root.K8SStudyUI.label(x.dimension)}</small>
            ${last.evidence?`<small>${ai} · ${esc(last.evidence)}</small>`:''}</li>`;
        }).join('')}</ul></div>`;
      }
      const focus=focusList(t('Prioridade alta','High priority'),priority)+
        focusList(t('A consolidar','Needs practice'),consolidate)+
        focusList(t('Revisão espaçada','Spaced review'),due)+
        focusList(t('Sinais positivos','Positive signs'),positive);
      const smart=[...new Set([...targets.slice(0,2),...due.map(x=>x.id),...observed.map(x=>x.id)])];
      const subjects=[...groups].map(([id,a])=>{
        const items=observed.filter(x=>x.les===id);
        const main=items[0];
        const state=main.score>=40?t('Revisar','Review'):items.length>=2 && items.every(x=>x.memory.strong)?
          t('Ponto forte','Strength'):a.length===1?t('Bom indício','Early sign'):t('Em evolução','Developing');
        const questionId=main.kind==='question'?main.id:questions.find(q=>q.les===id)?.id;
        const test=main.kind==='lab'?'#'+main.link:questionId?'#reteste/'+questionId:link('validar',[main.id]);
        return `<article><div><b>${esc(lessons.get(id).title)}</b><small>${state} · ${rate(a)} · ${a.length} ${t('tentativas','attempts')}</small></div>
          ${strip(a)}<div class="pf-links"><a href="#${main.lesson||main.link}">${t('Estudar','Study')}</a>
          <a href="${link('revisao',items.map(x=>x.id))}">${t('Praticar com IA','Practice with AI')}</a>
          <a href="${test}">${t('Testar novamente','Retest')}</a></div>
          <details><summary>${t('Ver tentativas','View attempts')}</summary>${a.slice().reverse().map(e=>`<p>${date(new Date(e.at))} · ${e.origin} · ${root.K8SStudyUI.label(e.result)} · ${esc(e.topic.title)}${e.evidence?' — '+esc(e.evidence):''}</p>`).join('')}</details></article>`;
      }).join('');
      const modules=TX().mods.map((name,i)=>{
        const a=rows.filter(e=>lessons.get(e.topic.les).mod===i);
        return a.length?`<div class="pf-line"><span>${esc(name)}</span>${strip(a)}<b>${rate(a)} (${a.length})</b></div>`:'';
      }).join('');
      const recommendations=external.flatMap(s=>s.report.recomendacoes);
      output.innerHTML=summary+`<div class="pf-grid">${series(days,rows)}</div>
        <section class="pf-focus"><div class="pf-head"><h2>${t('Onde focar','Where to focus')}</h2>
          ${targets.length?`<a class="pop go" href="${link('reforco',targets)}">${t('Praticar meus pontos fracos','Practice my weak spots')} →</a>`:''}</div>
          <div class="pf-priorities">${focus}</div>
          ${recommendations.length?`<details><summary>${t('Recomendações da IA','AI recommendations')}</summary>${recommendations.map(r=>'<p>'+esc(r)+'</p>').join('')}</details>`:''}
        </section>
        <h2>${t('Domínio por assunto','Progress by topic')}</h2>
        <small>${t('Pontos fortes exigem retenção em pelo menos duas competências locais, considerando todo o histórico.','Strengths require retention in at least two local skills across the full history.')}</small>
        ${subjects}
        <div class="pf-grid">${radar(rows)}<div><h2>${t('Por módulo','By module')}</h2>${modules}</div></div>
        <h2>${t('Estudar com IA','Study with AI')}</h2><div class="pf-links">
        ${['diagnostica','validar','inteligente','desafio'].map(mode=>`<a href="${mode==='diagnostica'?diagnostic:link(mode,mode==='inteligente'?smart:observed.map(x=>x.id))}">${root.K8SStudyUI.label(mode)}</a>`).join('')}</div>`;
    }
    host.querySelectorAll('.pf-filter button').forEach(b=>b.onclick=()=>{
      if (b.dataset.source) source=b.dataset.source; else period=Number(b.dataset.days);
      draw();
    });
    draw();
  };
})(window);
