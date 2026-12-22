// ADR-023 · A lesson belongs to one module. Dependencies are links, not copies.
(function(root){
  'use strict';
  const prerequisites={
    intro:[],cluster:['intro'],images:['intro'],pods:['cluster','images'],workloads:['pods'],
    config:['pods'],storage:['pods'],service:['pods'],network:['service'],netpol:['network'],
    escala:['workloads'],sched:['pods'],rollout:['workloads','probes'],probes:['pods'],
    nodefail:['sched','workloads'],helm:['config','workloads'],observ:['pods'],jsonpath:['pods'],kubeadm:['cluster'],
    trouble:['observ','service','probes'],extend:['cluster'],rbac:['cluster'],ecossistema:['extend'],
    tudo:['trouble','rollout'],ameacas:['cluster'],hardening:['ameacas','rbac'],sistema:['hardening'],
    isolamento:['netpol','rbac'],supply:['images','ameacas'],runtime:['isolamento','supply'],
    istio:['network'],cilium:['netpol'],gitops:['helm'],entrega:['gitops','rollout'],devsecops:['supply','gitops']
  };
  function validate(ids){
    const seen=new Set(),path=new Set();
    function visit(id){
      if (seen.has(id)) return;
      if (!ids.has(id)||!Object.hasOwn(prerequisites,id)||path.has(id)) throw new Error('Invalid lesson dependency: '+id);
      path.add(id);
      prerequisites[id].forEach(visit);
      path.delete(id);seen.add(id);
    }
    ids.forEach(visit);
  }
  const t=(pt,en)=>LANG==='pt'?pt:en;
  root.K8SMap=function(host,questions){
    const M=root.K8SStudy,ui=root.K8SStudyUI;
    const lessons=new Map(L.map(l=>[l.id,l]));
    validate(new Set(lessons.keys()));
    const topics=M.catalog(L,questions,root.INCIDENTS.cases,LANG);
    let data;
    try {
      data=M.read(localStorage);
      M.validateBackup(M.backup(data),topics,ui.checklist());
    } catch {
      host.textContent=t('Não foi possível ler o histórico.','Could not read learning history.');return;
    }
    const ranked=new Map(M.rank(topics,data,Date.now()).map(x=>[x.id,x]));
    const labels=t(['Sem avaliação','Revisão pendente','Erro recente','Em consolidação','Indícios de retenção'],
      ['Unassessed','Review due','Recent mistake','Developing','Evidence of retention']);
    const icons=['○','◷','!','◐','✓'];
    const status=x=>{
      if (!x || x.reason==='completed') return 0;
      if (x.latest==='erro'||(x.reason==='external'&&x.report.result==='erro')) return 2;
      if (x.score>=40) return 1;
      return x.memory.strong?4:3;
    };
    const badge=n=>`<span class="km-state s${n}"><b>${icons[n]}</b> ${labels[n]}</span>`;
    const rows=[...topics.values()].filter(x=>x.kind!=='lesson').map(x=>({...x,state:status(ranked.get(x.id))}));
    const title=t('Mapa de conhecimento','Knowledge map');
    document.title=title+' · Kubernetes Visual';
    host.innerHTML=`<section class="pf km"><div class="pf-head"><h1>${title}</h1>
      <a href="#desempenho">${t('Meu desempenho','My performance')}</a><a href="#revisao">${t('Revisão','Review')}</a></div>
      ${root.K8SStudyUI.studyNotice()}
      <p>${t('Cada questão e cada etapa de laboratório contam uma vez. Avaliações da lição inteira aparecem separadamente.','Each question and lab stage counts once. Whole-lesson feedback appears separately.')}</p>
      <div class="pf-filter"><button data-state="all">${t('Todos','All')}</button>
      ${labels.map((_,i)=>`<button data-state="${i}">${badge(i)} · ${rows.filter(x=>x.state===i).length}</button>`).join('')}</div>
      <div id="km-tree"></div></section>`;
    const tree=host.querySelector('#km-tree');
    let filter='all';
    function totals(list){
      const n=list.length;
      const assessed=list.filter(x=>x.state).length;
      const retained=list.filter(x=>x.state===4).length;
      return `<small>${t('Avaliadas','Assessed')} ${assessed}/${n} · ${t('Indícios de retenção','Evidence of retention')} ${retained}/${n}</small>
        <span class="km-meter" aria-hidden="true">${[4,3,1,2,0].map(i=>`<i class="s${i}" style="flex:${list.filter(x=>x.state===i).length}"></i>`).join('')}</span>`;
    }
    function links(text,ids){
      return ids.length?`<div class="km-related"><b>${text}</b><ul>${ids.map(id=>`<li><button data-lesson="${id}">${esc(lessons.get(id).title)}</button></li>`).join('')}</ul></div>`:'';
    }
    function skill(x){
      const goal=x.kind==='lab'?x.title+' · '+ui.label(x.dimension):x.detail;
      const events=M.history(data,x.id).slice(-5).reverse();
      const r=ranked.get(x.id);
      const evidence=events.map(e=>new Date(e.at).toLocaleDateString(t('pt-BR','en-US'))+' · '+(e.ai?t('IA','AI'):'Local')+' · '+ui.label(e.result));
      if (!events.length && data.cards[x.id]) evidence.push(t('Cartão anterior','Earlier card')+' · '+ui.label(r.latest));
      return `<details><summary>${badge(x.state)} ${esc(goal)}</summary>
        ${evidence.map(e=>'<small>'+esc(e)+'</small>').join('')}
        <div class="pf-links"><a href="#${x.lesson||x.link}">${t('Estudar','Study')}</a>
        <a href="#${x.kind==='lab'?x.link:'reteste/'+x.id}">${t('Praticar','Practice')}</a>
        <a href="#estudar/validar/${x.id}">${t('Validar com IA','Validate with AI')}</a></div></details>`;
    }
    function draw(){
      host.querySelectorAll('[data-state]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.state)));
      const matches=x=>filter==='all'||String(x.state)===filter;
      tree.innerHTML=TX().mods.map((name,i)=>{
        const list=rows.filter(x=>lessons.get(x.les).mod===i);
        if (!list.some(matches)) return '';
        const branches=L.filter(l=>l.mod===i).map(l=>{
          const all=list.filter(x=>x.les===l.id),visible=all.filter(matches);
          if (!visible.length&&filter!=='all') return '';
          const whole=ranked.get('lesson:'+l.id)?.report;
          return `<details id="km-${l.id}"><summary>${esc(l.title)}${totals(all)}</summary>
            <a href="#${l.id}-1">${t('Abrir lição','Open lesson')} →</a>
            ${whole?'<p>'+t('IA · lição completa','AI · whole lesson')+' · '+ui.label(whole.result)+'</p>':''}
            ${links(t('Pré-requisitos','Prerequisites'),prerequisites[l.id])}
            ${links(t('Próximas lições','Next lessons'),L.filter(other=>prerequisites[other.id].includes(l.id)).map(other=>other.id))}
            ${visible.map(skill).join('')}</details>`;
        }).join('');
        return `<details ${filter!=='all'||i===0?'open':''}><summary>${i+1}. ${esc(name)}${totals(list)}</summary>${branches}</details>`;
      }).join('')||`<p role="status">${t('Nenhuma competência neste estado.','No skills in this state.')}</p>`;
    }
    host.querySelectorAll('[data-state]').forEach(b=>b.onclick=()=>{filter=b.dataset.state;draw();});
    tree.onclick=e=>{
      const id=e.target.closest('[data-lesson]')?.dataset.lesson;
      if (!id) return;
      if (!tree.querySelector('#km-'+id)){filter='all';draw();}
      const branch=tree.querySelector('#km-'+id);
      branch.parentElement.open=branch.open=true;
      branch.firstElementChild.focus();branch.scrollIntoView({block:'center'});
    };
    draw();
  };
})(window);
