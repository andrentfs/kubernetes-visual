// ADR-023 · Daily training and private notebook
(function(root){
  'use strict';
  const M=root.K8SStudy;
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const date=at=>new Date(at).toLocaleDateString(t('pt-BR','en-US'));
  const label=k=>root.K8SStudyUI.label(k);
  const unique=xs=>[...new Set(xs)];
  const target=x=>x.kind==='question'?'reteste/'+x.id:x.link;

  const blockRoute=(x,p)=>target(x)+(x.kind==='question'?'/treino/'+p.created:'');

  function current(id,stamp,questions,finish=false){
    const data=M.read(localStorage);
    const topics=M.catalog(L,questions,root.INCIDENTS.cases,LANG);
    const p=data.training.plan;
    if (!p || String(p.created)!==stamp) return null;
    const block=p.blocks.find(b=>b.id===id && b.state==='todo');
    if (!block) return null;
    if (finish) {
      block.state='done';
      M.saveTraining(localStorage,data.training,topics);
    }
    const next=p.blocks.find(b=>b.state==='todo');
    return {number:p.blocks.indexOf(block)+1,total:p.blocks.length,
      done:p.blocks.filter(b=>b.state==='done').length,
      next:next && topics.get(next.id),route:next && blockRoute(topics.get(next.id),p)};
  }

  function mount(host,topics,data,ranked,practice){
    const get=s=>host.querySelector(s);
    let state=data.training;
    const notes=state.notes||{};
    const index=new Map(ranked.map(x=>[x.id,x]));
    const ids=unique([...ranked.filter(x=>x.misses).map(x=>x.id),
      ...data.events.filter(e=>e.result!=='independente').map(e=>e.id),
      ...data.external.flatMap(s=>(s.report?.exercicios||[]).filter(e=>e.resultado!=='independente').map(e=>e.competencia)),
      ...Object.keys(notes)]);
    host.innerHTML=`<div id="daily"></div>
      <details id="notebook"><summary>${t('Caderno de erros','Mistake notebook')} · ${ids.length}</summary>
      <div id="notebook-body"></div></details><div role="status" id="training-status"></div>`;
    function save(next){
      try {
        if (JSON.stringify(M.read(localStorage).training)!==JSON.stringify(state)) throw new Error('changed');
        M.saveTraining(localStorage,next,topics);
        data.training=state=next;
        get('#training-status').textContent='';
        return true;
      } catch(e){
        get('#training-status').textContent=e.message==='changed'?t('O treino mudou em outra aba. Recarregue a página.','Training changed in another tab. Reload the page.'):
          t('Não foi possível salvar neste navegador.','Could not save in this browser.');
        return false;
      }
    }
    function daily(){
      const p=state.plan;
      const active=p?.blocks.filter(b=>b.state==='todo')||[];
      const next=active[0];
      const held=ranked.filter(x=>x.score>=40 && !p?.blocks.some(b=>b.id===x.id));
      const complete=p?.blocks.filter(b=>b.state==='done').length;
      get('#daily').innerHTML=`<div class="training-head"><label>${t('Tempo disponível','Time available')}
        <select id="training-time">${[15,30,45,60].map(n=>`<option value="${n}" ${n===(p?.minutes||30)?'selected':''}>${n} min</option>`).join('')}</select></label>
        <button class="pop go" id="training-start">${p?t('Novo treino','New plan'):t('Começar meu treino de hoje','Start today’s training')}</button>
        ${next?`<a href="#${blockRoute(topics.get(next.id),p)}">${t('Continuar','Continue')} →</a>`:''}</div>
        ${p?`<details id="training-list" open><summary>${date(p.created)} · ${complete}/${p.blocks.length} ${t('concluídos','completed')} · ${active.reduce((sum,b)=>sum+M.duration(topics.get(b.id)),0)} min ${t('restantes','left')}</summary>
          <p>${t('Ao responder, você avança para a próxima questão. Marque lições e incidentes como concluídos ao terminar.','Answer to advance to the next question. Mark lessons and incidents complete when finished.')}</p>
          ${p.blocks.map((b,i)=>{
            const x=topics.get(b.id);
            return `<div class="training-block" data-block="${i}"><div>
              <small>${i+1} · ${M.duration(x)} min · ${label(b.reason)}</small>
              <a href="#${b.state==='todo'?blockRoute(x,p):target(x)}">${esc(x.title)} · ${label(x.dimension)}</a></div>
              <div class="study-links">${b.state==='todo'?`<button data-act="done">${t('Concluir','Complete')}</button>
                <button data-act="swap">${t('Trocar','Swap')}</button><button data-act="skip">${t('Pular','Skip')}</button>`:
                `${b.state==='skip'?t('Pulado','Skipped'):t('Concluído','Completed')} <button data-act="todo">${t('Desfazer','Undo')}</button>`}</div></div>`;
          }).join('')}
          ${held.length?`<details><summary>${t('Para depois','For later')} · ${held.length}</summary>${held.map(x=>`<p>${esc(x.title)} · ${label(x.reason)}</p>`).join('')}</details>`:''}
        </details>`:''}`;
      get('#training-start').onclick=()=>{
        if (next && !confirm(t('Substituir o treino em andamento?','Replace the current plan?'))) return;
        if (save({...state,plan:M.trainingPlan(topics,data,+get('#training-time').value,Date.now())})) daily();
      };
      host.querySelectorAll('[data-act]').forEach(button=>button.onclick=()=>{
        const row=button.closest('[data-block]');
        const plan=structuredClone(p),b=plan.blocks[+row.dataset.block];
        if (button.dataset.act==='swap'){
          const select=document.createElement('select');
          select.setAttribute('aria-label',t('Trocar atividade','Replace activity'));
          select.add(new Option(t('Escolha outra atividade','Choose another activity'),''));
          const available=p.minutes-p.blocks.reduce((sum,item)=>sum+(item.id===b.id?0:M.duration(topics.get(item.id))),0);
          for (const x of topics.values()) {
            if (M.duration(x)>available || p.blocks.some(item=>item.id===x.id)) continue;
            select.add(new Option(x.title+' · '+label(x.dimension)+' · '+x.detail.slice(0,50),x.id));
          }
          select.onchange=()=>{
            if (!select.value) return;
            b.id=select.value;b.reason='free';
            if (save({...state,plan})) daily();
          };
          button.replaceWith(select);select.focus();return;
        }
        b.state=button.dataset.act;
        if (save({...state,plan})) daily();
      });
    }
    daily();

    const notebook=get('#notebook');
    notebook.ontoggle=()=>{
      if (!notebook.open || get('#notebook-body').childElementCount) return;
      const body=get('#notebook-body');
      if (!ids.length) {
        body.textContent=t('Erros e respostas com ajuda aparecerão aqui.','Mistakes and assisted answers will appear here.');
        return;
      }
      body.innerHTML=`<p>${t('Selecione até cinco temas para praticar. Suas notas ficam neste navegador e no backup.','Select up to five topics. Notes stay in this browser and your backup.')}</p>
        <div class="study-links"><button id="book-local" disabled>${t('Treinar sem IA','Practice locally')}</button>
        <button id="book-ai" disabled>${t('Praticar com IA','Practice with AI')}</button></div>
        ${ids.map(id=>{
          const x=index.get(id)||topics.get(id);
          const log=M.history(data,id),next=data.cards[id]?.due??x.memory?.next;
          const status=x.score>=40?label(x.reason):x.memory?.strong?t('Retenção confirmada','Retention confirmed'):t('Em consolidação','Building consistency');
          return `<div class="book-entry"><label><input type="checkbox" value="${esc(id)}"> ${esc(x.title)} · ${label(x.dimension)}</label>
          <small>${status}${next?' · '+t('Revisão','Review')+' '+date(next):''}</small>
          <details><summary>${t('Histórico e notas','History and notes')} · ${log.length}</summary>
          <p>${esc(x.detail)}</p><a href="#${target(x)}">${t('Praticar','Practice')}</a>
          <div class="study-log">${log.map(e=>`<div>${date(e.at)} · ${e.ai?t('IA','AI'):'Local'} · ${label(e.result)}${e.confidence?' · '+label(e.confidence):''}
            ${e.confidence==='sure' && e.result==='erro'?t(' · Rever o raciocínio',' · Revisit reasoning'):''}</div>`).join('')}</div>
          <label>${t('Nota pessoal','Personal note')}<textarea rows="3" maxlength="600">${esc(notes[id]||'')}</textarea></label>
          <button data-note="save">${t('Salvar nota','Save note')}</button>
          <button data-note="delete">${t('Excluir nota','Delete note')}</button><small role="status"></small></details></div>`;
        }).join('')}`;
      const chosen=()=>Array.from(body.querySelectorAll('input:checked'),el=>el.value);
      body.onchange=()=>{
        const n=chosen().length;
        get('#book-local').disabled=get('#book-ai').disabled=!n;
        body.querySelectorAll('input:not(:checked)').forEach(c=>c.disabled=n>=5);
      };
      get('#book-ai').onclick=()=>practice(chosen());
      get('#book-local').onclick=()=>{
        if (state.plan?.blocks.some(b=>b.state==='todo') && !confirm(t('Substituir o treino em andamento?','Replace the current plan?'))) return;
        const blocks=chosen().map(id=>({id,state:'todo',reason:'free'}));
        const total=blocks.reduce((n,b)=>n+M.duration(topics.get(b.id)),0);
        const plan={created:Date.now(),minutes:Math.ceil(total/15)*15,blocks};
        if (save({...state,plan})) { daily();get('#training-list').scrollIntoView({block:'center'}); }
      };
      body.querySelectorAll('[data-note]').forEach(button=>button.onclick=()=>{
        const entry=button.closest('.book-entry'),area=entry.querySelector('textarea');
        const id=entry.querySelector('input').value;
        const updated={...state.notes};
        const value=button.dataset.note==='delete'?'':area.value.trim();
        if (value) updated[id]=value; else delete updated[id];
        if (save({...state,notes:updated})) {
          area.value=area.defaultValue=value;
          entry.querySelector('[role=status]').textContent=value?t('Nota salva','Note saved'):t('Nota excluída','Note deleted');
        }
      });
    };
  }

  function advice(scope,topics,data,baseline){
    return scope.map(x=>{
      const a=M.advise(x,topics,data,baseline,Date.now());
      const reason=a.delta<0?t('Dificuldade em pelo menos duas tentativas recentes','Difficulty in at least two recent attempts'):
        a.delta>0?t('Retenção confirmada em prática variada','Retention with varied practice'):t('Manter o nível','Keep current level');
      const totals=ai=>['independente','assistido','erro'].map(k=>label(k)+' × '+a.entries.filter(e=>!!e.ai===ai && e.result===k).length).join(', ');
      const last=a.entries.at(-1);
      const summary=[x.title+' · '+label(x.dimension),data.done.includes(x.les)?t('Lição concluída','Lesson completed'):t('Lição sem conclusão registrada','Lesson completion not recorded'),
        'Local · '+totals(false),t('IA não verificada','Unverified AI')+' · '+totals(true),
        last?t('Última tentativa','Last attempt')+' · '+date(last.at):t('Sem tentativas','No attempts'),
        a.memory.strong?t('Retenção confirmada','Retention confirmed'):t('Retenção a confirmar','Retention unconfirmed'),
        t('Sugestão','Suggestion')+' · '+label(a.level)+' · '+reason].join('\n');
      return {...a,reason,summary};
    });
  }
  root.K8STraining={mount,advice,current};
})(window);
