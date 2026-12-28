/* Kubernetes Visual — js/practice.js (ADR-041)
   Página “Praticar” (#praticar / #practice) e índice da busca: incidentes, plantões, simuladores, YAML e simulados.
   Carregado sob demanda depois de js/sim/incidents.js e js/sim/catalog.js. Sem estado próprio: o que já foi
   resolvido vem do registro local dos incidentes (k8s-evidence, ADR-014). */
(function(){
  'use strict';
  // O sinal que a pessoa vê (e pesquisa). Fica fora dos cartões, porque em alguns casos entrega a causa:
  // só a busca e as páginas estáticas (scripts/gen-lesson-pages.mjs) usam.
  const SIGNALS={
    '01':['Service sem endpoints','Service with no endpoints'],
    '02':['Readiness probe com erro 404','Readiness probe failing with 404'],
    '03':['ImagePullBackOff','ImagePullBackOff'],
    '04':['CrashLoopBackOff','CrashLoopBackOff'],
    '05':['OOMKilled','OOMKilled'],
    '06':['Pod Pending: Insufficient cpu','Pod Pending: Insufficient cpu'],
    '07':['ContainerCreating e FailedMount','ContainerCreating and FailedMount'],
    '08':['PVC Pending','PVC Pending'],
    '09':['Node NotReady','Node NotReady'],
    '10':['API server: connection refused','API server: connection refused'],
    '11':['Pod Pending sem eventos','Pod Pending with no events'],
    '12':['Could not resolve host (CoreDNS)','Could not resolve host (CoreDNS)'],
    '13':['NetworkPolicy: timeout','NetworkPolicy: timeout'],
    '14':['Ingress 404 Not Found','Ingress 404 Not Found'],
    '15':['Forbidden (RBAC)','Forbidden (RBAC)'],
    '16':['HPA com <unknown>','HPA showing <unknown>']
  };
  const GROUPS=[
    ['app',['O app não sobe','App won’t start'],['03','04','05','07']],
    ['net',['Rede e Services','Networking and Services'],['01','02','12','13','14']],
    ['cap',['Agendamento e escala','Scheduling and scale'],['06','08','11','16']],
    ['ctl',['Cluster e acesso','Cluster and access'],['09','10','15']]
  ];
  const FIRST={
    '01':['O cliente não acessa o Service web|The client cannot reach the web Service','Os pods estão em execução. Descubra a causa e restabeleça o acesso.|The pods are running. Find the cause and restore access.'],
    '02':['O Service web não responde, por outro motivo|The web Service is down, for another reason','Parece o caso 01, mas a correção de lá não resolve. Compare antes de concluir.|It looks like case 01, but that fix won’t help here. Compare before you decide.']
  };
  const text=(id,i)=>{const c=window.INCIDENTS.cases[id];return (c.rows?[c.title,c.goal]:FIRST[id])[i].split('|')};
  const ids=()=>Object.keys(window.INCIDENTS.cases).sort();
  window.PRACTICE={SIGNALS,GROUPS,text};
  if(typeof document==='undefined')return;   // gerador de páginas estáticas

  const t=(pt,en)=>LANG==='pt'?pt:en, pick=pair=>pair[LANG==='pt'?0:1];
  let filter='all';
  const shifts=()=>[
    ['#sim/oncall',t('Plantão SRE','SRE on call'),t('Um alerta chega, o relógio corre e o checkout está em risco. Investigue, avise a equipe e recupere o serviço.','An alert fires, the clock is running and checkout is at risk. Investigate, update the team and restore the service.'),'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4'],
    ['#sim/lab/sre',t('Plantão SRE no terminal','SRE terminal shift'),t('Recupere checkout e pagamentos em dois incidentes sorteados no mesmo cluster.','Recover checkout and payments across two randomized incidents in one cluster.'),'M4 4h16v16H4zM7 9l3 3-3 3m5 0h5'],
    ['#sim/lab/capacity',t('Capacidade e HPA no terminal','Capacity and HPA in the terminal'),t('Dimensione requests e limits para atravessar o pico sem deixar Pods em Pending.','Size requests and limits to handle peak demand without leaving Pods Pending.'),'M4 20V4M4 20h16M8 16v-4m5 4V6m5 10V9'],
    ['#sim/scaling/oncall',t('Treino SRE','SRE practice'),t('Aguente um pico de 900 req/s sem estourar o orçamento.','Ride out a 900 req/s spike without going over budget.'),'M12 8v5l3 2M9 3h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16'],
    ['#sim/scaling',t('Playground de autoscaling','Autoscaling playground'),t('Gere tráfego e veja HPA, VPA e novos nodes reagirem.','Generate traffic and watch HPA, VPA and new nodes react.'),'M4 19h16M5 15l5-5 4 3 6-7M15 6h5v5'],
    ['#sim/scaling/queue',t('KEDA e RabbitMQ','KEDA and RabbitMQ'),t('Encha a fila e acompanhe os consumidores subindo e descendo.','Fill the queue and watch consumers scale up and back down.'),'M4 5h16v4H4zM4 11h16v4H4zM4 17h10v3H4z']
  ];
  const exams=()=>[...['cka','ckad','cks'].map(c=>['#sim/exam/'+c,c.toUpperCase(),t('Prova prática de 2 horas, em inglês, com correção automática e nota por domínio.','2-hour practice exam with automatic grading and a score for each domain.'),'M9 4h6l1 3h3v13H5V7h3zM9 13l2 2 4-4']),
    ['#sim/lab/missions',t('Missões integradas · Checkout','Integrated missions · Checkout'),t('Seis cenários com DNS, políticas de rede, escala e armazenamento.','Six scenarios covering DNS, network policies, scaling and storage.'),'M4 12h4l3-8 4 16 3-8h2'],
    ['#sim/lab',t('Treinar uma tarefa','Practice one task'),t(`${Object.keys(window.K8SLABTASKS).length} tarefas de prova, com dica, solução e correção na hora.`,`${Object.keys(window.K8SLABTASKS).length} exam tasks with hints, solutions and instant grading.`),'M4 6h16M4 12h10M4 18h7']];
  const sims=()=>[
    ['#sim/nodefail',t('Um node cai','A node goes down'),t('Derrube um node e siga os pods minuto a minuto. Dá para voltar no tempo.','Take a node down and follow the pods minute by minute. You can rewind.'),'M12 3v9M6.5 7a8 8 0 1 0 11 0'],
    ['#sim/compare',t('Comparar interrupções','Compare disruptions'),t('Duas falhas lado a lado, com PodDisruptionBudget em cada uma.','Two failures side by side, each with its own PodDisruptionBudget.'),'M4 8h15l-4-4M20 16H5l4 4'],
    ['#sim/packet',t('O caminho da requisição','Trace a request'),t('Siga um pacote do cliente ao pod e de volta, com NAT, eBPF e NetworkPolicy.','Follow a packet from client to pod and back, with NAT, eBPF and NetworkPolicy.'),'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4M7 17h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7']
  ];
  const labs=()=>[
    ['#sim/yaml',t('Réplicas','Replicas')],['#sim/yaml/image',t('Imagem','Image')],['#sim/yaml/service','Service'],['#sim/yaml/port',t('Portas','Ports')],
    ['#sim/yaml/ingress','Ingress'],['#sim/yaml/probe',t('Prontidão','Readiness')],['#sim/yaml/cpu','CPU']
  ];
  /** Itens para a busca do topo: [href, título, detalhe, texto pesquisável]. */
  function items(){
    const lab=t('Incidente','Incident');
    return [
      ...ids().map(id=>['#sim/incident/'+id,pick(text(id,0)),lab+' '+id,[lab,t('laboratório','lab'),...text(id,0),...SIGNALS[id],window.INCIDENTS.cases[id].status||''].join(' ')]),
      ...exams().map(([href,a,b])=>[href,a+' · '+t('prova prática','practice exam'),t('Praticar','Practice'),a+' '+b+' '+t('simulado laboratório','mock exam lab')]),
      ...Object.entries(window.K8SLABTASKS).map(([id,[a,b,,at]])=>['#sim/lab/'+id,pick([a,b]),Object.keys(at).map(k=>k.toUpperCase()).join(' · '),[a,b,id,t('tarefa prova prática','practice exam task')].join(' ')]),
      ...[...shifts(),...sims()].map(([href,a,b])=>[href,a,t('Praticar','Practice'),a+' '+b+' '+t('simulador plantão','simulator on-call')]),
      ...labs().map(([href,a])=>[href,'YAML · '+a,t('Laboratório de YAML','YAML lab'),'YAML '+a+' '+t('laboratório','lab')]),
      ['#quiz',t('Simulados KCNA e KCSA','KCNA and KCSA mock exams'),t('60 questões, 90 minutos','60 questions, 90 minutes'),t('simulado prova','mock exam practice')+' KCNA KCSA']
    ];
  }
  function solved(){
    const out={};
    try{for(const e of JSON.parse(localStorage.getItem('k8s-evidence')||'[]')){const m=/^lab:(\d\d):correcao$/.exec(e.id);if(m&&e.result!=='erro')out[m[1]]=out[m[1]]==='independente'?'independente':e.result}}catch{}
    return out;
  }
  const card=([href,title,text,icon])=>`<a class="card pcard" href="${href}"><i aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></svg></i><b>${esc(title)}</b><p>${esc(text)}</p></a>`;
  function open(c){
    const done=solved(),all=ids(),n=all.filter(id=>done[id]).length;
    document.title=t('Praticar','Practice')+' · Kubernetes Visual';
    c.innerHTML=`<section class="prac">
      <header class="card phead"><div><h1>${t('Praticar','Practice')}</h1>
        <p>${t('Investigue falhas num terminal simulado, responda a plantões e corrija YAML. Tudo roda no navegador, sem cluster e sem risco.','Investigate failures in a simulated terminal, answer on-call alerts and fix YAML. Everything runs in your browser, with no cluster and no risk.')}</p></div>
        <div class="pacts"><a class="pop go" href="#sim/incident/surprise"><span>${t('Incidente surpresa','Surprise incident')}</span><b>→</b></a>
        <a class="pop" href="#sim/incident/timed"><span>${t('Desafio de 15 min','15 min challenge')}</span></a></div></header>
      <section aria-labelledby="pr-ex"><div class="psec"><h2 id="pr-ex">${t('Provas práticas','Practice exams')}</h2><span>${t('Num cluster simulado que muda a cada comando.','On a simulated cluster that changes with each command.')}</span></div><div class="pgrid">${exams().map(card).join('')}</div></section>
      <section aria-labelledby="pr-inc"><div class="psec"><h2 id="pr-inc">${t('Incidentes','Incidents')}</h2>
        <span>${n} / ${all.length} ${t('resolvidos','solved')}</span><div class="pbar" aria-hidden="true"><i style="width:${n/all.length*100}%"></i></div></div>
        <div class="pfil" role="group" aria-label="${t('Filtrar incidentes','Filter incidents')}">${[['all',[t('Todos','All'),t('Todos','All')]],...GROUPS].map(([k,name])=>`<button type="button" data-g="${k}" aria-pressed="${k===filter}">${esc(pick(name))}</button>`).join('')}</div>
        <div class="pgrid">${GROUPS.flatMap(([k,name,list])=>list.map(id=>[id,k,name])).sort((a,b)=>a[0].localeCompare(b[0])).map(([id,k,name])=>{
          const st=window.INCIDENTS.cases[id].status;
          return `<a class="card pcase" data-g="${k}" href="#sim/incident/${id}" ${filter!=='all'&&filter!==k?'hidden':''}><span class="pmeta">${t('Caso','Case')} ${id} · ${esc(pick(name))}</span><b>${esc(pick(text(id,0)))}</b><p>${esc(pick(text(id,1)))}</p>${st||done[id]?`<span class="ptags">${st?`<code>${st}</code>`:''}${done[id]?`<em>✓ ${done[id]==='independente'?t('Resolvido','Solved'):t('Resolvido com ajuda','Solved with help')}</em>`:''}</span>`:''}</a>`}).join('')}</div></section>
      <section><div class="psec"><h2>${t('Plantões e escala','On call and scaling')}</h2></div><div class="pgrid">${shifts().map(card).join('')}</div></section>
      <section><div class="psec"><h2>${t('Simuladores','Simulators')}</h2></div><div class="pgrid">${sims().map(card).join('')}</div></section>
      <section class="card pyaml"><div class="psec"><h2>${t('Corrigir YAML','Fix the YAML')}</h2><span>${t('Um campo por vez, com o efeito nos pods.','One field at a time, with the effect on the pods.')}</span></div>
        <nav aria-label="${t('Exercícios de YAML','YAML exercises')}">${labs().map(([href,a])=>`<a href="${href}">${esc(a)}</a>`).join('')}</nav></section>
      </section>`;
    c.querySelector('.pfil').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;filter=b.dataset.g;
      c.querySelectorAll('.pfil button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      c.querySelectorAll('.pcase').forEach(x=>x.hidden=filter!=='all'&&x.dataset.g!==filter);
    };
  }
  Object.assign(window.PRACTICE,{items,open});
})();
