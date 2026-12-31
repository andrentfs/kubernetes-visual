'use strict';
// Cada rodada reutiliza a sessão de treinamento da tela de capacidade.
window.K8SLAB.createDrill=function({LAB,t,c,head,back,close,mount,training,trainingPanel,bindTrainingPanel,begin,criteria,loadGoals,pods,value,metric}){
 return function startDrill(plan=null,variable=false){
  const choices=[
   ['metric',t('CPU sem request','Missing CPU request'),t('Sem request de CPU por Pod, o HPA não conseguiu calcular a utilização relativa à meta de 60%.','Without a CPU request per Pod, the HPA could not calculate utilization relative to the 60% target.')],
   ['memory',t('Memória insuficiente para agendar Pods','Insufficient memory to schedule Pods'),t('O request de 3 GiB por Pod excedeu a memória disponível no nó para as novas réplicas. Dois Pods ficaram em Pending.','The 3 GiB request per Pod exceeded the memory available on the node for the new replicas. Two Pods stayed Pending.')],
   ['ceiling',t('Limite de réplicas atingido com CPU acima da meta','Replica ceiling reached with CPU above target'),t('Com request de 100 mCPU por Pod, seis réplicas prontas ainda ficaram acima da meta de CPU. O HPA já estava no máximo de seis.','With a request of 100 mCPU per Pod, six ready replicas were still above the CPU target. The HPA was already at its maximum of six.')]
  ];
  const cases=plan?plan.ids.map(id=>choices.find(([key])=>key===id)):[...choices];
  function shuffle(items){
   for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
   }
   return items;
  }
  if(!plan)shuffle(cases);
  const profiles=variable?shuffle([...LAB.capacity.profileIds]):[];
  let index=0,hypothesis='';
  const results=[];
  const el=selector=>c.querySelector(selector);
  const drillTitle=plan?t('Reforço de diagnóstico do HPA','HPA diagnosis follow-up'):t('Diagnóstico de incidentes do HPA','HPA incident diagnosis');
  const backButton=()=>`<button type="button" class="pop" data-hpa-back>${t('Voltar ao exercício','Back to exercise')}</button>`;
  const diagnosis=correct=>correct?t('Correto','Correct'):t('Incorreto','Incorrect');
  const timingLabel={
   before:t('Antes de qualquer alteração observada no Deployment ou HPA do checkout','Before any observed change to the checkout Deployment or HPA'),
   after:t('Após uma alteração observada, com a recuperação pendente','After an observed change, with recovery still pending'),
   recovered:t('Após a recuperação do checkout','After checkout recovered')
  };
  const timingText=(timing,recorded)=>timingLabel[timing]
   ?`${recorded?t('Momento da primeira hipótese','First hypothesis timing'):t('Contexto atual','Current context')} · ${timingLabel[timing]}`
   :t('Momento da hipótese indisponível','Hypothesis timing unavailable');
  const evidenceMetrics=[
   ...pods,
   ['utilization',t('Utilização de CPU','CPU utilization'),'%'],
   ['requestCpu',t('Request de CPU','CPU request'),' mCPU'],
   ['requestMi',t('Request de memória','Memory request'),' MiB']
  ];
  function evidenceValue(state,key,unit){
   if(key==='utilization'&&!state.hpaPresent)return t('HPA ausente','HPA missing');
   if(!state.deploymentPresent&&['desired','requestCpu','requestMi'].includes(key)){
    return t('Deployment ausente','Deployment missing');
   }
   return value(state[key],unit);
  }
  function evidence(initial,{atHypothesis,hypothesisAttempt,current,attempt}){
   const matchesHypothesis=other=>evidenceMetrics.every(([key,,unit])=>
    evidenceValue(atHypothesis,key,unit)===evidenceValue(other,key,unit));
   const sameAs=matchesHypothesis(initial)?t('As seis leituras coincidem com as iniciais.','All six readings match the initial values.'):
    matchesHypothesis(current)?t('As seis leituras coincidem com as da recuperação.','All six readings match the recovery values.'):'';
   const readings=[
    ['initial',t('Estado inicial','Initial state'),initial],
    ['hypothesis',t('Primeira hipótese','First hypothesis'),atHypothesis,hypothesisAttempt],
    ['recovery',t('Após a recuperação','After recovery'),current,attempt]
   ];
   return `<div data-hpa-evidence>
    ${attempt>hypothesisAttempt?`<p data-hpa-restarted>${t('O caso foi reiniciado entre o registro da primeira hipótese e a recuperação.','The case was restarted between the first hypothesis submission and recovery.')}</p>`:''}
    <div class="lxHpaReadings">
     ${readings.map(([stage,label,state,attemptNumber],position)=>{
      const previous=readings[position-1]?.[2];
      if(stage==='hypothesis'&&sameAs)return `<section class="lxPeakCard" data-hpa-hypothesis>
       <h3>${label}</h3><p>${t('Tentativa','Attempt')} ${attemptNumber}</p>
       <p data-hpa-equivalent>${sameAs}</p></section>`;
      return `<section class="lxPeakCard" data-hpa-${stage}>
       <h3>${label}</h3>
       ${attemptNumber===undefined?'':`<p>${t('Tentativa','Attempt')} ${attemptNumber}</p>`}
       <dl>${evidenceMetrics.map(([key,name,unit])=>{
        const reading=evidenceValue(state,key,unit);
        const prior=previous&&evidenceValue(previous,key,unit);
        return `<div><dt>${name}</dt><dd>${reading}
         ${previous&&prior!==reading?`<small>${t('Leitura anterior','Previous reading')} · ${prior}</small>`:''}
        </dd></div>`;
       }).join('')}</dl>
      </section>`;
     }).join('')}
    </div>
   </div>`;
  }

  function render(content){
   close();
   c.innerHTML=`<section class="lx lxCapacity lxHpaDrill"><section class="card">
    ${head(drillTitle,'',back)}${content}
   </section></section>`;
   el('[data-hpa-back]').onclick=()=>{begin();el(variable?'[data-hpa-variable]':'[data-hpa-drill]').focus()};
   const heading=el('h1');
   heading.tabIndex=-1;
   scrollTo(0,0);
   heading.focus();
  }

  function planCard(kind,title,ceilingLabel,{peak,totalCpu,totalMi,requestedCpu,requestedMi,boundary}){
   const fitStatus=({ready,desired,pending})=>t(
    `${ready}/${desired} prontas, ${pending} em Pending`,
    `${ready}/${desired} ready, ${pending} Pending`);
   return `<section class="lxPeakCard" data-hpa-${kind}>
    <h4>${title}</h4>
    <dl class="lxHpaPlanCounts">
     <div><dt>${t('Desejadas','Desired')}</dt><dd data-hpa-plan-desired>${peak.desired}</dd></div>
     <div><dt>${t('Prontas','Ready')}</dt><dd data-hpa-plan-ready>${peak.ready}</dd></div>
     <div><dt>Pending</dt><dd data-hpa-plan-pending>${peak.pending}</dd></div>
    </dl>
    <dl>
     ${metric(t('Teto de réplicas','Replica ceiling'),ceilingLabel,'')}
     ${metric(t('Utilização de CPU','CPU utilization'),peak.utilization,'%')}
     ${peak.pending?metric(t('CPU solicitada pelas desejadas','CPU requested by desired Pods'),requestedCpu,' mCPU'):''}
     ${peak.pending?metric(t('Memória solicitada pelas desejadas','Memory requested by desired Pods'),requestedMi,' MiB'):''}
     ${metric(t('CPU reservada pelas prontas','CPU reserved by ready Pods'),`${peak.ready} × ${peak.requestCpu} = ${totalCpu}`,' mCPU')}
     ${metric(t('Memória reservada pelas prontas','Memory reserved by ready Pods'),`${peak.ready} × ${peak.requestMi} = ${totalMi}`,' MiB')}
    </dl>
    ${boundary?`<details data-hpa-memory-fit>
     <summary>${t('Quanto cabe por Pod?','How much fits per Pod?')}</summary>
     <p>${t(
      `Outros Pods no nó (CoreDNS neste cenário) reservam ${boundary.otherMi} MiB.`,
      `Other Pods on the node (CoreDNS in this scenario) reserve ${boundary.otherMi} MiB.`)}</p>
     <p>${t('Maior request inteiro por Pod, com o mesmo request de CPU, teto de réplicas e limite de memória.',
      'Largest whole-number request per Pod with the same CPU request, replica ceiling, and memory limit.')}
      (${peak.nodeMi} MiB − ${boundary.otherMi} MiB) ÷ ${peak.desired},
      ${t('arredondando para baixo','rounded down')} = <strong data-hpa-fit-max>${boundary.maximum}</strong> MiB.</p>
     <p data-hpa-fit-at><strong>${boundary.at.requestMi} MiB</strong> · ${fitStatus(boundary.at)}</p>
     <p data-hpa-fit-above><strong>${boundary.above.requestMi} MiB</strong> (+1 MiB) · ${fitStatus(boundary.above)}</p>
     <p>${t('É o limite de agendamento deste cenário, com pouca ou nenhuma folga. Em produção, dimensione com margem.',
      'This scenario’s scheduling boundary leaves little or no headroom. Allow headroom when sizing for production.')}</p>
    </details>
    <details data-hpa-node-growth>
     <summary>${t('E se o node-1 fosse maior?','What if node-1 were larger?')}</summary>
     <div data-hpa-growth-results></div>
    </details>
    <details data-hpa-split>
     <summary>${t('E se a memória extra ficasse no node-2?','What if the extra memory were on node-2?')}</summary>
     <div data-hpa-split-results></div>
    </details>`:''}
   </section>`;
  }

  function nodeGrowthResults({peak:{requestMi},boundary}){
   const {freeMi}=boundary;
   const steps=boundary.growth();
   const snapshot=({ready,desired,pending,nodeMi})=>t(
    `${ready}/${desired} prontas, ${pending} em Pending, ${nodeMi} MiB alocáveis`,
    `${ready}/${desired} ready, ${pending} Pending, ${nodeMi} MiB allocatable`);
   return `<p>${t(
    'Suponha que o node-1 seja recriado com mais memória, mantendo requests e limits. O HPA só ajusta réplicas. O agendador avalia a folga de cada nó separadamente. Aqui, capacidade e memória alocável são iguais, e cada Pod em execução usa 192 MiB.',
    'Suppose node-1 is recreated with more memory and the same requests and limits. The HPA only adjusts replica counts. The scheduler evaluates each node’s free memory separately. Here, capacity equals allocatable memory, and each running Pod uses 192 MiB.')}</p>
   <p>${t(
    `O node-1 tem ${freeMi} MiB sem reserva para agendamento. Para agendar o próximo Pod, faltam ${requestMi} MiB − ${freeMi} MiB = ${requestMi-freeMi} MiB.`,
    `Initially, ${freeMi} MiB are unreserved on node-1. Scheduling the next Pod takes ${requestMi} MiB − ${freeMi} MiB = ${requestMi-freeMi} MiB more.`)}</p>
   <p>${t('Cada aumento parte do nó original e deixa zero folga para novas reservas.','Each increase starts from the original node and leaves no room for additional reservations.')}</p>
   <ul>
    ${steps.map(({extraMi,at,below})=>{
     const label=steps.length===1
      ?t('Próximo Pod e todas as réplicas desejadas','Next Pod and all desired replicas')
      :at.ready===at.desired
       ?t('Todas as réplicas desejadas','All desired replicas')
       :t('Próximo Pod','Next Pod');
     return `<li data-hpa-growth-step>
      <p>${label} · +<strong data-hpa-growth-extra>${extraMi}</strong> MiB</p>
      <p data-hpa-growth-at>${t('Com esse aumento','With this increase')} · ${snapshot(at)}</p>
      <p data-hpa-growth-below>${t('Com 1 MiB a menos','With 1 MiB less')} · ${snapshot(below)}</p>
     </li>`;
    }).join('')}
   </ul>`;
  }

  function nodeSplitResults({peak:{requestMi},boundary}){
   const labels=[
    t('Folga no node-2 igual ao aumento necessário no node-1','Headroom on node-2 matching the increase needed on node-1'),
    t('Folga mínima no node-2 para agendar todas as réplicas','Minimum headroom on node-2 to schedule all replicas')
   ];
   return `<p>${t(
    `Nesta sessão isolada, o seletor de nós permite agendar nos dois nós. O request de ${requestMi} MiB de cada Pod precisa caber inteiro em um único nó. O agendador avalia as sobras separadamente.`,
    `In this isolated session, the node selector allows scheduling on both nodes. Each Pod’s ${requestMi} MiB request must fit entirely on a single node. The scheduler considers each node’s free memory separately.`)}</p>
    <p>${t('A folga inicial do node-2 já desconta as reservas dos Pods de sistema.','Initial headroom on node-2 already excludes memory reserved by system Pods.')}</p>
    <ul>
     ${boundary.split().map(({secondMi,peak:{ready,desired,pending},nodes},index)=>`<li data-hpa-split-case>
      <p>${labels[index]} · <strong data-hpa-split-extra>${secondMi}</strong> MiB</p>
      <p><strong data-hpa-split-ready>${ready}/${desired}</strong> ${t('prontas','ready')} · ${pending} ${t('em Pending','Pending')}</p>
      <dl>
       ${nodes.map(({name,ready:nodeReady,freeMi})=>`<div data-hpa-split-node>
        <dt>${name}</dt><dd>${nodeReady} ${nodeReady===1?t('Pod pronto','ready Pod'):t('Pods prontos','ready Pods')} · ${freeMi} ${t('MiB livres após agendar','MiB free after scheduling')}</dd>
       </div>`).join('')}
      </dl>
     </li>`).join('')}
    </ul>`;
  }

  function comparePlanProfiles(comparisons){
   return comparisons.map(({profile:{id,demand,maxReplicas},fixed,reference})=>{
     const referenceCeiling=reference.ceiling===maxReplicas
      ?`${maxReplicas} (${t('inalterado','unchanged')})`
      :`${maxReplicas} → ${reference.ceiling}`;
     const delta=reference.totalMi-fixed.totalMi;
     const memoryChange=delta===0
      ?t('Os planos reservam a mesma memória.','Both plans reserve the same memory.')
      :delta<0
       ?t(`Com 500 mCPU por Pod, a reserva de memória cai ${-delta} MiB.`,`At 500 mCPU per Pod, the memory reservation decreases by ${-delta} MiB.`)
       :t(`Com 500 mCPU por Pod, a reserva de memória aumenta ${delta} MiB.`,`At 500 mCPU per Pod, the memory reservation increases by ${delta} MiB.`);
     return `<section data-hpa-plan-profile="${id}" aria-labelledby="hpa-plan-profile-${id}">
      <h3 id="hpa-plan-profile-${id}">${t('Perfil','Profile')} ${id}</h3>
      <p>${t('Demanda','Demand')} <strong>${demand} mCPU</strong> ·
       ${t('Memória alocável no node-1','Allocatable memory on node-1')} <strong>${fixed.peak.nodeMi} MiB</strong></p>
      <div class="lxHpaReadings">
       ${planCard('fixed',t('Teto original com request mínimo','Original ceiling with minimum request'),fixed.ceiling,fixed)}
       ${planCard('reference',t('Referência com request de 500 mCPU','Reference with a 500 mCPU request'),referenceCeiling,reference)}
      </div>
      ${fixed.peak.pending||reference.peak.pending?'':`<p data-hpa-memory-change><strong>${memoryChange}</strong></p>`}
     </section>`;
    }).join('');
  }

  function summary(){
   if(plan)training.completePractice();
   else if(!variable)training.record(results);
   const focus=plan&&choices.find(([id])=>id===plan.focus);
   render(`<section data-hpa-result data-hpa-summary>
    <h2>${plan?t('Resumo do reforço','Follow-up summary'):t('Resumo da rodada','Round summary')}</h2>
    <p>${t('Diagnósticos corretos','Correct diagnoses')} <strong>${results.filter(result=>result.correct).length}/${cases.length}</strong></p>
    ${focus?`<div data-hpa-focus>
     <p><strong>${t('Foco do reforço','Follow-up focus')} · ${focus[1]}</strong></p>
     <p>${focus[2]}</p>
     <p>${t('Rodadas no histórico com erro neste diagnóstico','Rounds in history with a mistake on this diagnosis')} <strong>${plan.misses}/${plan.total}</strong></p>
    </div>`:''}
    <p>${t('Hipóteses registradas antes de uma alteração observada','Hypotheses submitted before an observed change')} <strong data-hpa-before>${results.filter(result=>result.timing==='before').length}</strong></p>
    <ul class="lxRules">
     ${results.map(({title,choiceLabel,correct,timing,comparison,profile})=>`<li>
      <strong>${title}</strong>
      <div>${t('Primeira hipótese','First hypothesis')} · ${choiceLabel} · ${diagnosis(correct)}</div>
      <div>${timingText(timing,true)}</div>
      <details data-hpa-review>
       <summary>${t('Comparar leituras do incidente','Compare incident readings')}</summary>
       ${profile}
       ${comparison}
      </details>
     </li>`).join('')}
    </ul>
    ${variable?`<p id="hpa-plans-help">${t('Comparação opcional, sem nota. Ao abrir, você verá as previsões para os três perfis.','Optional and ungraded. Opening this comparison reveals the predictions for all three profiles.')}</p>
    <details class="lxHpaPanel" data-hpa-plans>
     <summary aria-describedby="hpa-plans-help">${t('Comparar reservas no pico','Compare peak reservations')}</summary>
     <fieldset data-hpa-memory aria-describedby="hpa-memory-help">
      <legend>${t('Request de memória por Pod','Memory request per Pod')}</legend>
      <label><input type="radio" name="hpa-memory" value="256" data-hpa-memory-option checked> 256 MiB</label>
      <label><input type="radio" name="hpa-memory" value="1536" data-hpa-memory-option> 1536 MiB</label>
     </fieldset>
     <p id="hpa-memory-help">${t(
      'O mesmo request vale para todos os perfis. Cada Pod em execução usa 192 MiB, com limite de 512 ou 1536 MiB, respectivamente. Nesta simulação, um Pod fica em Pending quando seu request não cabe no node-1. Nenhum Pod excedeu o limite de memória.',
      'The same request applies to all profiles. Each running Pod uses 192 MiB, with a limit of 512 or 1536 MiB respectively. In this simulation, a Pod stays Pending when its request does not fit on node-1. No Pod exceeded its memory limit.')}</p>
     <p>${t(
      'Com meta de CPU de 60%, a referência só eleva o teto quando necessário. Em cada perfil, a CPU total solicitada pelas réplicas desejadas é igual nos dois planos.',
      'With a 60% CPU target, the reference raises the ceiling only when needed. Within each profile, the total CPU requested by desired replicas is the same in both plans.')}</p>
     <p role="status" data-hpa-memory-status></p>
     <div data-hpa-plan-results></div>
    </details>`:''}
    <div class="lxActs">
     <button type="button" class="pop go" data-hpa-repeat>${variable?t('Repetir rodada variável','Repeat variable round'):plan?t('Repetir rodada normal','Repeat standard round'):t('Repetir rodada','Repeat round')}</button>
     ${backButton()}
    </div>
   </section>${trainingPanel()}`);
   if(variable){
    const plans=el('[data-hpa-plans]');
    const results=plans.querySelector('[data-hpa-plan-results]');
    const status=plans.querySelector('[data-hpa-memory-status]');
    const memoryOptions=plans.querySelector('[data-hpa-memory]');
    let renderedMemory;
    function updatePlans(){
     if(!plans.open)return;
     const memoryMi=Number(memoryOptions.querySelector(':checked').value);
     if(memoryMi===renderedMemory)return;
     const comparisons=LAB.capacity.profileIds.map(id=>LAB.capacity.comparePlans(id,LANG,Date.now,memoryMi));
     const pendingPlans=comparisons.reduce((count,{fixed,reference})=>
      count+Number(fixed.peak.pending>0)+Number(reference.peak.pending>0),0);
     const planCount=comparisons.length*2;
     results.innerHTML=comparePlanProfiles(comparisons);
     for(const {profile:{id},fixed,reference} of comparisons){
      const profile=results.querySelector(`[data-hpa-plan-profile="${id}"]`);
      for(const [kind,plan] of [['fixed',fixed],['reference',reference]]){
       if(!plan.boundary)continue;
       const card=profile.querySelector(`[data-hpa-${kind}]`);
       for(const [panel,output,renderResults] of [
        ['node-growth','growth-results',nodeGrowthResults],
        ['split','split-results',nodeSplitResults]
       ]){
        const details=card.querySelector(`[data-hpa-${panel}]`);
        details.ontoggle=()=>{
         if(!details.open)return;
         details.ontoggle=null;
         details.querySelector(`[data-hpa-${output}]`).innerHTML=renderResults(plan);
        };
       }
      }
     }
     status.textContent=t(`${pendingPlans} de ${planCount} planos com Pods em Pending.`,
      `${pendingPlans} of ${planCount} plans with Pending Pods.`);
     renderedMemory=memoryMi;
    }
    plans.ontoggle=updatePlans;
    memoryOptions.onchange=updatePlans;
   }
   el('[data-hpa-repeat]').onclick=()=>startDrill(null,variable);
   bindTrainingPanel();
  }

  function profileCard({id,demand,maxReplicas,nodeGi}){
   return `<div class="lxPeakCard" data-hpa-profile data-profile="${id}">
    <p><strong>${t('Perfil','Profile')} ${id}</strong></p>
    <dl>
     ${metric(t('Demanda','Demand'),demand,' mCPU')}
     ${metric(t('Teto de réplicas','Replica ceiling'),maxReplicas,'')}
     ${metric(t('Memória alocável no node-1','Allocatable memory on node-1'),nodeGi,' GiB')}
    </dl>
   </div>`;
  }

  function explanation([id,,classic],{profile,initial}){
   if(!variable||id==='metric')return classic;
   if(id==='memory')return t(
    `O request de ${profile.memoryMi} MiB por Pod excedeu a memória disponível no node-1 para todas as réplicas desejadas. Pods em Pending no estado inicial: ${initial.pending}.`,
    `The ${profile.memoryMi} MiB request per Pod exceeded the memory available on node-1 for all desired replicas. Pods initially Pending: ${initial.pending}.`);
   return t(
    `Com request de ${profile.ceilingCpu} mCPU por Pod, ${initial.ready} réplicas prontas ainda ficaram acima da meta de CPU. O HPA já estava no máximo de ${profile.maxReplicas} réplicas.`,
    `With a request of ${profile.ceilingCpu} mCPU per Pod, ${initial.ready} ready replicas were still above the CPU target. The HPA was already at its maximum of ${profile.maxReplicas} replicas.`);
  }

  function showResult(run,result){
   const {choice,correct,timing}=result;
   const choiceLabel=choices.find(([id])=>id===choice)[1];
   const comparison=evidence(run.initial,result);
   const profile=variable?profileCard(run.profile):'';
   const ceiling=variable?run.profile.maxReplicas:null;
   results.push({id:cases[index][0],title:cases[index][1],choiceLabel,correct,timing,comparison,profile});
   render(`<section data-hpa-result>
    <h2>${t('Incidente recuperado','Incident recovered')}</h2>
    ${profile}
    <p>${explanation(cases[index],run)}</p>
    <p>${t('Primeira hipótese','First hypothesis')} <strong>${choiceLabel}</strong></p>
    <p>${t('Diagnóstico','Diagnosis')} <strong>${diagnosis(correct)}</strong></p>
    <p data-hpa-timing aria-live="polite">${timingText(timing,true)}</p>
    ${comparison}
    ${variable?`<details class="lxPeakCard" data-hpa-predict>
     <summary>${t('Prever réplicas no pico','Predict replicas at peak')}</summary>
     <p id="hpa-estimate-context">${t(
      `Cenário de referência isolado com demanda de ${run.profile.demand} mCPU e teto de ${ceiling} réplicas. Por Pod, os requests são 500m de CPU e 256Mi de memória e os limites são 1 CPU e 512Mi de memória. A previsão é opcional e não altera a pontuação nem o cluster.`,
      `The isolated reference scenario has a demand of ${run.profile.demand} mCPU and a ceiling of ${ceiling} replicas. Each Pod requests 500m CPU and 256Mi memory and has limits of 1 CPU and 512Mi memory. This optional prediction does not affect your score or cluster.`)}</p>
     <form>
      <label>${t('Quantas réplicas seriam necessárias para manter a CPU em até 60%, antes de aplicar o teto?','How many replicas would keep CPU at or below 60% before applying the ceiling?')}
       <input type="number" min="1" step="1" required data-hpa-estimate aria-describedby="hpa-estimate-context">
      </label>
      <button type="submit" class="pop" data-hpa-check-estimate>${t('Conferir previsão','Check prediction')}</button>
     </form>
     <div data-hpa-feedback role="status"></div>
     <section data-hpa-threshold hidden aria-labelledby="hpa-threshold-title">
      <h3 id="hpa-threshold-title">${t('Request mínimo de CPU','Minimum CPU request')}</h3>
      <p id="hpa-threshold-context">${t(
       `Previsão opcional. A demanda é de ${run.profile.demand} mCPU e o teto é de ${ceiling} réplicas. O request de memória de 256 MiB e os limites de 1 CPU e 512 MiB por Pod continuam fixos.`,
       `Optional prediction. Demand is ${run.profile.demand} mCPU and the ceiling is ${ceiling} replicas. The 256 MiB memory request and the 1 CPU and 512 MiB limits per Pod stay fixed.`)}</p>
      <form>
       <label>${t('Qual é o menor request inteiro de CPU por Pod, em mCPU, para manter a utilização em até 60% no teto?','What is the smallest whole-number CPU request per Pod, in mCPU, that keeps utilization at or below 60% at the replica ceiling?')}
        <input type="number" inputmode="numeric" min="1" step="1" max="1000" required data-hpa-cpu aria-describedby="hpa-threshold-context">
       </label>
       <button type="submit" class="pop" data-hpa-check-cpu>${t('Conferir request de CPU','Check CPU request')}</button>
      </form>
      <div data-hpa-cpu-feedback role="status"></div>
     </section>
    </details>`:''}
    <div class="lxActs">
     <button type="button" class="pop go" data-hpa-next>${index+1<cases.length?t('Próximo incidente','Next incident'):t('Ver resumo','View summary')}</button>
     ${backButton()}
    </div>
   </section>`);
   if(variable){
    const estimate=el('[data-hpa-estimate]');
    const feedback=el('[data-hpa-feedback]');
    const threshold=el('[data-hpa-threshold]');
    const cpu=el('[data-hpa-cpu]');
    const cpuFeedback=el('[data-hpa-cpu-feedback]');
    estimate.oninput=()=>{
     feedback.replaceChildren();
     threshold.hidden=true;
     cpu.form.reset();
     cpuFeedback.replaceChildren();
    };
    estimate.form.onsubmit=event=>{
     event.preventDefault();
     const prediction=estimate.valueAsNumber;
     if(!estimate.validity.valid||!Number.isInteger(prediction)||prediction<1)return;
     const {required,peak}=run.referencePeak();
     const calculation=`${peak.demand} ÷ (${peak.requestCpu} × ${peak.target}%)`;
     const targetOutcome=required<=ceiling
      ?t('O cenário de referência manteve a CPU dentro da meta.','The reference scenario kept CPU within target.')
      :t('A CPU ficou acima da meta no cenário de referência porque o teto limitou o número de réplicas.','CPU stayed above target in the reference scenario because the ceiling limited the replica count.');
     feedback.innerHTML=`<p><strong>${prediction===required?t('Previsão correta','Correct prediction'):t('Previsão incorreta','Incorrect prediction')}</strong></p>
      <p>${t(`Arredondando ${calculation} para cima, são necessárias`,`Rounding ${calculation} up gives`)}
       <strong data-hpa-required>${required}</strong> ${t('réplicas.','replicas.')}</p>
      <p>${t('Teto de réplicas','Replica ceiling')} <strong>${ceiling}</strong> ·
       ${t('Réplicas prontas','Ready replicas')} <strong data-hpa-observed>${peak.ready}</strong> ·
       ${t('Utilização de CPU','CPU utilization')} <strong>${value(peak.utilization,'%')}</strong></p>
      <p>${targetOutcome}</p>`;
     threshold.hidden=false;
    };
    cpu.oninput=()=>cpuFeedback.replaceChildren();
    cpu.form.onsubmit=event=>{
     event.preventDefault();
     const prediction=cpu.valueAsNumber;
     if(threshold.hidden||!cpu.validity.valid||!Number.isInteger(prediction))return;
     const {minimum,at,below}=run.requestBoundary();
     const calculation=`${at.peak.demand} ÷ (${ceiling} × ${at.peak.target}%)`;
     const verdict=prediction===minimum
      ?t('Previsão exata','Exact prediction')
      :prediction<minimum?t('Previsão abaixo do mínimo','Prediction below the minimum'):t('Previsão acima do mínimo','Prediction above the minimum');
     const percent=new Intl.NumberFormat(t('pt-BR','en'),{minimumFractionDigits:1,maximumFractionDigits:1});
     const boundaryMetrics=({required,peak})=>`<dl>
      ${metric(t('Request de CPU por Pod','CPU request per Pod'),peak.requestCpu,' mCPU')}
      ${metric(t('Réplicas necessárias antes do teto','Replicas needed before the ceiling'),required,'')}
      ${metric(t('Réplicas prontas','Ready replicas'),peak.ready,'')}
      ${metric(t('Utilização teórica de CPU','Theoretical CPU utilization'),percent.format(100*peak.demand/(peak.ready*peak.requestCpu)),'%')}
     </dl>`;
     cpuFeedback.innerHTML=`<p><strong>${verdict}</strong></p>
      <p>${t(`Arredondando ${calculation} para cima, o request mínimo por Pod é`,`Rounding ${calculation} up gives a minimum request per Pod of`)}
       <strong data-hpa-minimum>${minimum}</strong> mCPU.</p>
      <div class="lxHpaReadings">
       <div class="lxPeakCard" data-hpa-at>
        <p><strong>${t('No mínimo','At the minimum')}</strong></p>
        ${boundaryMetrics(at)}
       </div>
       <div class="lxPeakCard" data-hpa-below>
        <p><strong>${t('1 mCPU abaixo do mínimo','1 mCPU below the minimum')}</strong></p>
        ${boundaryMetrics(below)}
       </div>
      </div>
      <p>${t(
       'A leitura inteira de 60% esconde a diferença. O simulador aplica a meta sem tolerância. Aumentar o request reserva mais CPU e muda o cálculo da utilização. A demanda continua igual.',
       'The whole-number 60% reading hides the difference. The simulator applies the target without tolerance. Raising the request reserves more CPU and changes the utilization calculation. Demand stays the same.')}</p>
      <p>${t('Este é o limite matemático deste cenário. O dimensionamento em produção depende da carga e da capacidade do cluster.','This is the mathematical boundary for this scenario. Production sizing depends on workload and cluster capacity.')}</p>`;
    };
   }
   el('[data-hpa-next]').onclick=()=>{
    index++;
    hypothesis='';
    if(index<cases.length)showCase();
    else summary();
   };
  }

  function showCase(run=LAB.capacity.incident(cases[index][0],LANG,Date.now,profiles[index]??'classic')){
   const demand=variable?run.profile.demand:1200;
   const hpa=variable?t(
    `Preserve o HPA checkout com alvo de CPU de 60%, mínimo de 2 e máximo de ${run.profile.maxReplicas} réplicas.`,
    `Keep the checkout HPA at 60% CPU with a minimum of 2 and a maximum of ${run.profile.maxReplicas} replicas.`):criteria.hpa;
   render(`<h2>${t('Incidente','Incident')} ${index+1}/${cases.length}</h2>
    ${variable?profileCard(run.profile):''}
    <p>${t(`O checkout no namespace shop precisa atender a ${demand} mCPU. Investigue o cluster pelo terminal e registre sua hipótese antes de corrigir os recursos.`,`Checkout in the shop namespace needs to serve ${demand} mCPU. Investigate the cluster in the terminal and submit your hypothesis before adjusting resources.`)}</p>
    <ul class="lxRules">
     <li>${hpa}</li>
     <li>${criteria.resources}</li>
     <li>${criteria.available}</li>
     <li>${loadGoals[1]}</li>
    </ul>
    <details><summary>${t('Consultas para investigar','Investigation queries')}</summary>
     <ul class="lxRules">
      <li><code>kubectl -n shop get deploy,pods,hpa</code></li>
      <li><code>kubectl -n shop describe hpa checkout</code></li>
      <li><code>kubectl -n shop describe deployment checkout</code></li>
      <li><code>kubectl -n shop describe pods</code></li>
      <li><code>kubectl describe node node-1</code></li>
     </ul>
    </details>
    <div class="lxCapacityWork">
     <section class="lxHpaPanel">
      <form>
       <label>${t('Sua hipótese sobre a causa original','Your hypothesis about the original cause')}
        <select data-hpa-choice required>
         <option value="">${t('Selecione uma hipótese','Select a hypothesis')}</option>
         ${choices.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}
        </select>
       </label>
       <p>${t('A primeira hipótese enviada vale para a pontuação. Você pode verificar a recuperação várias vezes.','Your first submitted hypothesis counts toward the score. You can check recovery multiple times.')}</p>
       <button type="submit" class="pop go" data-hpa-verify></button>
      </form>
      <p data-hpa-timing aria-live="polite"></p>
      <p data-hpa-status role="status"></p>
      <div class="lxActs">
       <button type="button" class="pop" data-hpa-restart>${t('Recomeçar caso','Restart case')}</button>
       ${backButton()}
      </div>
     </section>
     <div class="lxTerm card"></div>
    </div>`);
   const choice=el('[data-hpa-choice]'),status=el('[data-hpa-status]');
   const timing=el('[data-hpa-timing]'),verify=el('[data-hpa-verify]');
   function refreshTiming(){
    const message=timingText(run.observe(),Boolean(hypothesis));
    if(timing.textContent!==message)timing.textContent=message;
   }
   function refreshHypothesis(){
    choice.value=hypothesis;
    choice.disabled=Boolean(hypothesis);
    verify.textContent=hypothesis?t('Verificar recuperação','Check recovery'):t('Registrar hipótese','Submit hypothesis');
   }
   refreshHypothesis();
   choice.form.onsubmit=event=>{
    event.preventDefault();
    if(!choices.some(([id])=>id===choice.value))return;
    const submitting=!hypothesis;
    const result=run.verify(choice.value);
    hypothesis=result.choice;
    refreshHypothesis();
    refreshTiming();
    if(result.recovered){
     if(!submitting){showResult(run,result);return}
     status.textContent=t('Hipótese registrada. O checkout já está recuperado. Use Verificar recuperação para ver o resultado.','Hypothesis recorded. Checkout has already recovered. Use Check recovery to view the result.');
     return;
    }
    status.textContent=t('Hipótese registrada. Recuperação pendente. Compare o estado atual do HPA, do Deployment e dos Pods com as metas. Consulte os eventos para orientar a próxima mudança.','Hypothesis recorded. Recovery is pending. Compare the current HPA, Deployment, and Pod state with the targets. Check events to guide your next change.');
   };
   el('[data-hpa-restart]').onclick=()=>showCase(run.restart());
   mount(el('.lxTerm'),run.session,{onRun:refreshTiming,onSave:refreshTiming});
   refreshTiming();
  }

  showCase();
 };
};
