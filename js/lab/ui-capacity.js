(function(){
'use strict';
const LAB=window.K8SLAB;
// ADR-067: só há persistência quando a pessoa escolhe salvar neste navegador.
function hpaTraining(){
 const key='k8s-hpa-training-v1',api=LAB.capacity.training;
 let history=[],saved=false,error=false,practiced=false;
 function load(){
  const value=JSON.parse(localStorage.getItem(key)??'null');
  saved=Array.isArray(value);
  history=api.history(value);
 }
 try{load()}catch{error=true}
 function save(){
  try{
   localStorage.setItem(key,JSON.stringify(history));
   saved=true;
   error=false;
  }catch{saved=false;error=true}
 }
 function clear(){
  try{
   localStorage.removeItem(key);
   history=[];
   saved=false;
   error=false;
   practiced=false;
  }catch{error=true}
 }
 function record(results){
  // Releia antes de gravar para respeitar uma exclusão feita em outra aba.
  if(saved){
   try{load()}catch{saved=false;error=true}
  }
  history=api.record(history,results);
  practiced=false;
  if(saved)save();
 }
 return {save,clear,record,completePractice(){practiced=true},
  read:()=>({history:api.history(history),saved,error,plan:practiced?null:api.recommend(history)})};
}

function capacity(c,{t,inline,head,mount,close}){
 const training=hpaTraining();
 const title=t('Capacidade e HPA','Capacity and HPA'),back=['#sim/lab/sre',t('Plantão SRE no terminal','SRE terminal shift')];
 const phases=[t('Carga inicial','Initial load'),t('Pico de carga','Peak load'),t('Retorno à carga inicial','Return to initial load')];
 const nextLabels=[t('Iniciar pico','Start peak'),t('Reduzir carga','Reduce load'),t('Ver relatório','View report')];
 const criteria={
  hpa:t('Preserve o HPA checkout com alvo de CPU de 60%, mínimo de 2 e máximo de 6 réplicas.','Keep the checkout HPA at 60% CPU with a minimum of 2 and a maximum of 6 replicas.'),
  resources:t('Defina requests e limits positivos de CPU e memória. Cada limit deve ser pelo menos igual ao request. O request de memória deve cobrir o consumo de 192 MiB por Pod.','Set positive CPU and memory requests and limits. Each limit must be at least its request. The memory request must cover the 192 MiB consumed per Pod.'),
  available:t('Conclua o rollout com nginx:1.27 no node-1. Todas as réplicas desejadas devem estar prontas, sem Pods em Pending. Confira os requests e o alocável do nó.','Complete the rollout with nginx:1.27 on node-1. All desired replicas must be ready, with zero Pending Pods. Check requests against the node’s allocatable resources.')
 };
 const loadGoals=[
  t('Estabilize a carga inicial em 2 réplicas desejadas e prontas.','Stabilize initial load at 2 desired and ready replicas.'),
  t('No pico, fique acima de 2 réplicas prontas. Tanto réplicas prontas × request de CPU × 60% quanto réplicas prontas × limit de CPU devem cobrir a demanda.','At peak, have more than 2 ready replicas. Both ready replicas × CPU request × 60% and ready replicas × CPU limit must cover demand.'),
  t('Volte a 2 réplicas desejadas e prontas.','Return to 2 desired and ready replicas.')
 ];
 const value=(n,unit='')=>n==null?t('Desconhecido','Unknown'):n+unit;
 const metric=(label,n,unit)=>`<div><dt>${label}</dt><dd>${value(n,unit)}</dd></div>`;
 const pods=[
  ['desired',t('Desejadas','Desired')],['ready',t('Prontas','Ready')],['pending','Pending']
 ];
 const metrics=s=>`<dl class="lxCapacityMetrics">
  ${pods.map(([key,label])=>`<div><dt>${label}</dt><dd>${value(s[key])}</dd>
   ${s[key]==null?'':`<meter aria-label="${label}" min="0" max="${Math.max(6,s.desired??0,s.ready??0,s.pending??0)}" value="${s[key]}"></meter>`}</div>`).join('')}
  ${metric(t('Demanda total','Total demand'),s.demand,' mCPU')}
  ${metric(t('Uso de CPU no HPA','HPA CPU utilization'),s.utilization,'%')}
  ${metric(t('Alvo de CPU no HPA','HPA CPU target'),s.target,'%')}
  ${metric('CPU request / Pod',s.requestCpu,' mCPU')}
  ${metric('CPU limit / Pod',s.limitCpu,' mCPU')}
  ${metric(t('Request de memória / Pod','Memory request / Pod'),s.requestMi,' MiB')}
  ${metric(t('Limit de memória / Pod','Memory limit / Pod'),s.limitMi,' MiB')}
  ${metric(t('CPU alocável no node-1','Allocatable CPU on node-1'),s.nodeCpu,' mCPU')}
  ${metric(t('Memória alocável no node-1','Allocatable memory on node-1'),s.nodeMi,' MiB')}
 </dl>`;
 const checks=s=>`<ul class="lxRules">${Object.entries({...criteria,load:loadGoals[s.phase]}).map(([key,label])=>
  `<li><b>${s.checks[key]?t('Cumprido','Met'):t('Pendente','Unmet')}</b> · ${label}</li>`).join('')}</ul>`;
 const peakMetrics=s=>`<dl>
  ${metric('CPU request',s.requestCpu,' mCPU')}
  ${metric(t('Request de memória','Memory request'),s.requestMi,' MiB')}
  ${pods.map(([key,label])=>metric(label,s[key])).join('')}
  ${metric(t('Utilização de CPU','CPU utilization'),s.utilization,'%')}
 </dl>`;
 const peakCard=(s,label,marker='')=>`<div class="lxPeakCard" ${marker}><p><b>${label}</b></p>${peakMetrics(s)}</div>`;

 const stabilityLabels=[
  t('Tempo','Time'),t('Demanda','Demand'),t('Recomendação instantânea','Instant recommendation'),t('Réplicas aplicadas','Applied replicas')
 ];

 function stabilityReport(){
  return `<details class="lxStability" data-stability>
   <summary>${t('Estabilização do HPA','HPA stabilization')}</summary>
   <p>${t('Neste exemplo fixo, o request é de 500 mCPU por Pod, o alvo de CPU é 60% e o HPA permite de 2 a 6 réplicas. O último pico de 1200 mCPU ocorre em 0 s. A demanda cai para 300 mCPU em 15 s, sobe para 900 mCPU apenas em 240 s e volta a 300 mCPU.','In this fixed example, the request is 500 mCPU per Pod, the CPU target is 60%, and the HPA allows 2 to 6 replicas. The last 1200 mCPU peak occurs at 0 s. Demand drops to 300 mCPU at 15 s, rises to 900 mCPU only at 240 s, then returns to 300 mCPU.')}</p>
   <p><strong>${t('Antes de avançar, quantas réplicas você espera em 300 s?','Before advancing, how many replicas do you expect at 300 s?')}</strong></p>
   <div role="status" aria-live="polite" aria-atomic="true">
    <dl class="lxCapacityMetrics">
     <div><dt>${stabilityLabels[0]}</dt><dd data-stability-time></dd></div>
     <div><dt>${stabilityLabels[1]}</dt><dd data-stability-demand></dd></div>
     <div><dt>${stabilityLabels[2]}</dt><dd data-stability-raw></dd></div>
     <div><dt>${stabilityLabels[3]}</dt><dd data-stability-applied></dd></div>
    </dl>
    <p data-stability-source></p>
   </div>
   <div class="lxActs">
    <button type="button" class="pop go" data-stability-step="15">+15 s</button>
    <button type="button" class="pop go" data-stability-step="60">+60 s</button>
    <button type="button" class="pop" data-stability-reset>${t('Reiniciar','Reset')}</button>
   </div>
   <p>${t('Para reduzir a escala, o HPA usa o maior valor recomendado na janela móvel de 300 s. Cada amostra expira 300 s após seu próprio registro. Um pico menor entra na janela com seu próprio prazo, sem reiniciar o prazo do pico anterior. Recomendações acima da escala atual são aplicadas imediatamente neste exemplo.','To scale down, the HPA uses the highest recommendation in the rolling 300 s window. Each sample expires 300 s after it was recorded. A smaller peak enters the window with its own expiry without restarting the previous peak’s timer. Recommendations above the current scale are applied immediately in this example.')}</p>
   <table>
    <caption>${t('Histórico de mudanças','Change history')}</caption>
    <thead><tr>${[stabilityLabels[0],stabilityLabels[1],t('Instantânea','Instant'),t('Aplicadas','Applied')].map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody data-stability-history></tbody>
   </table>
  </details>`;
 }

 function bindStability(el){
  const details=el('[data-stability]');
  const steps=details.querySelectorAll('[data-stability-step]');
  const time=details.querySelector('[data-stability-time]'),demand=details.querySelector('[data-stability-demand]');
  const raw=details.querySelector('[data-stability-raw]'),applied=details.querySelector('[data-stability-applied]');
  const source=details.querySelector('[data-stability-source]'),history=details.querySelector('[data-stability-history]');
  let simulation;
  function render(state){
   time.textContent=value(state.seconds,' s');
   demand.textContent=value(state.demand,' mCPU');
   raw.textContent=value(state.raw);
   applied.textContent=value(state.applied);
   source.textContent=state.done?
    t('Aos 540 s, a recomendação de 3 réplicas saiu da janela. Restam apenas recomendações de 2 réplicas.','At 540 s, the recommendation for 3 replicas expired. Only recommendations for 2 replicas remain.'):
    t(`A amostra de ${state.source} s mantém ${state.applied} réplicas até o instante ${state.expires} s. Faltam ${state.expires-state.seconds} s.`,`The sample at ${state.source} s holds ${state.applied} replicas until ${state.expires} s. ${state.expires-state.seconds} s remaining.`);
   history.innerHTML=state.history.map(row=>`<tr><th scope="row">${row.seconds} s</th><td>${row.demand} mCPU</td><td>${row.raw}</td><td>${row.applied}</td></tr>`).join('');
   for(const step of steps)step.disabled=state.done;
  }
  function reset(){
   simulation=LAB.capacity.stabilization();
   render(simulation.read());
  }
  details.addEventListener('toggle',()=>{if(details.open&&!simulation)reset()});
  for(const step of steps)step.onclick=()=>render(simulation.step(Number(step.dataset.stabilityStep)));
  details.querySelector('[data-stability-reset]').onclick=reset;
 }

 function velocityReport(){
  const policy=(label,attribute,selected)=>`<label>${label}
   <select ${attribute}>${[1,2,4].map(n=>`<option value="${n}"${n===selected?' selected':''}>${n} ${n===1?'Pod':'Pods'} / 60 s</option>`).join('')}</select>
  </label>`;
  const advancedPolicy=(direction,label)=>`<fieldset class="lxVelocityPolicy">
   <legend>${label}</legend>
   <div class="lxVelocityControls">
    <label>${t('Política Percent','Percent policy')}
     <select data-velocity-${direction}-percent>
      <option value="0">${t('Só Pods','Pods only')}</option>
      ${[25,50,100].map(n=>`<option value="${n}">${n}% / 60 s</option>`).join('')}
     </select>
    </label>
    <label>selectPolicy
     <select data-velocity-${direction}-select>
      <option value="Max">${t('Max (maior mudança)','Max (largest change)')}</option>
      <option value="Min">${t('Min (menor mudança)','Min (smallest change)')}</option>
      <option value="Disabled">${t('Disabled (bloqueia)','Disabled (blocks scaling)')}</option>
     </select>
    </label>
   </div>
  </fieldset>`;
  return `<details class="lxStability" data-velocity>
   <summary>${t('Velocidade de escala do HPA','HPA scaling speed')}</summary>
   <p>${t('O cenário começa com 2 Pods. O request é de 500 mCPU por Pod, o alvo de CPU é de 60% e o HPA permite de 2 a 6 réplicas. A demanda começa em 1800 mCPU aos 0 s e cai para 300 mCPU. A janela de estabilização de aumento é sempre de 0 s. A de redução começa em 0 s e pode ser ajustada para 300 s.','The scenario starts with 2 Pods. The request is 500 mCPU per Pod, the CPU target is 60%, and the HPA allows 2 to 6 replicas. Demand starts at 1800 mCPU at 0 s and drops to 300 mCPU. The scale-up stabilization window is always 0 s. The scale-down window starts at 0 s and can be set to 300 s.')}</p>
   <div class="lxVelocityControls">
    ${policy(t('Limite de aumento (scaleUp)','Scale-up limit (scaleUp)'),'data-velocity-up',2)}
    ${policy(t('Limite de redução (scaleDown)','Scale-down limit (scaleDown)'),'data-velocity-down',1)}
    <label>${t('Queda da demanda','Demand drop')}
     <select data-velocity-drop><option value="240">240 s</option><option value="75">75 s</option></select>
    </label>
    <label>${t('Estabilização de redução','Scale-down stabilization')}
     <select data-velocity-window><option value="0">0 s</option><option value="300">300 s</option></select>
    </label>
   </div>
   <p>${t('Com 300 s, a redução considera a maior recomendação na janela. A retenção termina 300 s após a última amostra que registrou essa recomendação alta, independentemente do instante da queda.','With 300 s, scale-down considers the highest recommendation in the window. The hold ends 300 s after the last sample that recorded that high recommendation, regardless of when demand drops.')}</p>
   <details class="lxVelocityAdvanced" data-velocity-advanced>
    <summary>${t('Políticas avançadas (Percent e selectPolicy)','Advanced policies (Percent and selectPolicy)')}</summary>
    <p>${t('A variação percentual usa a base no início da janela e é arredondada para cima. Disabled bloqueia apenas a direção configurada. Alterar qualquer opção reinicia esta simulação.','The percentage change uses the base at the start of the window and rounds up. Disabled blocks only the configured direction. Changing any option resets this simulation.')}</p>
    ${advancedPolicy('up',t('Aumento (scaleUp)','Scale up (scaleUp)'))}
    ${advancedPolicy('down',t('Redução (scaleDown)','Scale down (scaleDown)'))}
   </details>
   <p><strong>${t('Antes de avançar, quantas réplicas você espera logo após a queda? Como o momento da queda altera sua previsão?','Before advancing, how many replicas do you expect right after the drop? How does the timing of the drop change your prediction?')}</strong></p>
   <div role="status" aria-atomic="true">
    <dl class="lxCapacityMetrics">
     <div><dt>${stabilityLabels[0]}</dt><dd data-velocity-time></dd></div>
     <div><dt>${stabilityLabels[1]}</dt><dd data-velocity-demand></dd></div>
     <div><dt>${stabilityLabels[2]}</dt><dd data-velocity-raw></dd></div>
     <div hidden><dt>${t('Recomendação estabilizada','Stabilized recommendation')}</dt><dd data-velocity-stabilized></dd></div>
     <div><dt>${t('Base no início da janela','Base at window start')}</dt><dd data-velocity-base></dd></div>
     <div><dt>${stabilityLabels[3]}</dt><dd data-velocity-applied></dd></div>
    </dl>
    <p data-velocity-status></p>
    <p data-velocity-cause hidden></p>
    <p data-velocity-decision hidden></p>
   </div>
   <div class="lxActs">
    <button type="button" class="pop go" data-velocity-step="15">+15 s</button>
    <button type="button" class="pop go" data-velocity-step="60">+60 s</button>
    <button type="button" class="pop go" data-velocity-next hidden>${t('Próxima mudança','Next change')}</button>
    <button type="button" class="pop" data-velocity-reset>${t('Reiniciar','Reset')}</button>
   </div>
   <details><summary>${t('Como calcular a base da janela?','How do you calculate the window base?')}</summary>
   <p>${t('Para encontrar a base comum às duas direções, subtraia das réplicas atuais as adicionadas nos últimos 60 s e some as removidas no mesmo período. Com estabilização de redução em 0 s, queda aos 75 s e limites de +2/−1, o HPA passa de 6 para 3 réplicas. A base é 4, pois 2 réplicas foram adicionadas aos 60 s, e a política permite reduzir 1 a partir dessa base.','To find the shared base, subtract replicas added in the last 60 s from the current count and add back replicas removed in the same period. With scale-down stabilization set to 0 s, a drop at 75 s and +2/−1 limits, the HPA goes from 6 to 3 replicas. The base is 4 because 2 replicas were added at 60 s, and the policy allows a reduction of 1 from that base.')}</p></details>
   <table class="lxVelocityHistory">
    <caption>${t('Histórico de mudanças','Change history')}</caption>
    <thead><tr>${[stabilityLabels[0],stabilityLabels[1],t('Instantânea','Instant'),'Base',t('Aplicadas','Applied')].map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody data-velocity-history></tbody>
   </table>
   <details class="lxVelocityYaml">
    <summary>${t('Políticas em YAML','Policies in YAML')}</summary>
    <pre><code data-velocity-yaml></code></pre>
   </details>
  </details>`;
 }

 function bindVelocity(el){
  const details=el('[data-velocity]');
  const fields=Object.fromEntries(
   ['up','down','drop','window','next','up-percent','down-percent','up-select','down-select',
    'time','demand','raw','stabilized','base','applied','status','cause','decision','history','yaml']
    .map(name=>[name,details.querySelector(`[data-velocity-${name}]`)])
  );
  const steps=details.querySelectorAll('[data-velocity-step]');
  let simulation,advanced,stabilizationActive;

  function causeLabel(cause){
   return {
    stabilization:t('Estabilização','Stabilization'),
    rate:t('Limite de velocidade','Rate limit'),
    disabled:t('Direção bloqueada','Direction disabled'),
    none:t('Sem restrição','No restriction')
   }[cause];
  }

  function causeText(state){
   switch(state.cause){
    case 'stabilization':
     return t(`A recomendação alta mantém a escala até o instante ${state.expires} s.`,
      `The high recommendation holds the current scale until ${state.expires} s.`);
    case 'rate':
     return t('A política de velocidade limita a mudança neste instante.','The rate policy limits the change at this point.');
    case 'disabled':
     return t('Disabled bloqueia a mudança nesta direção.','Disabled blocks changes in this direction.');
    default:
     return t('Nenhuma restrição limita a recomendação neste instante.','No restriction limits the recommendation at this point.');
   }
  }

  function decision(state){
   const {direction,base,podsDelta,percentDelta,selectedDelta,selection,winner,applied}=state;
   if(!direction)return t('A recomendação já coincide com a escala atual.','The recommendation already matches the current scale.');
   const label=direction==='up'?'scaleUp':'scaleDown';
   if(selection==='Disabled'){
    return t(`${label} bloqueado por Disabled. A escala permanece em ${applied} réplicas.`,
     `${label} is blocked by Disabled. Scaling stays at ${applied} replicas.`);
   }
   const sign=direction==='up'?'+':'−';
   const candidates=`Pods ${sign}${podsDelta}`+(percentDelta===null?'':`, Percent ${sign}${percentDelta}`);
   const result=winner==='tie'?t('empate','tie'):winner;
   const limit=direction==='up'?base+selectedDelta:base-selectedDelta;
   return t(`${label}, base ${base} (${candidates}). ${selection} escolhe ${sign}${selectedDelta} (${result}). O limite bruto é ${limit}. O HPA aplica ${applied} réplicas dentro da faixa de 2 a 6.`,
    `${label}, base ${base} (${candidates}). ${selection} selects ${sign}${selectedDelta} (${result}). The raw limit is ${limit}. The HPA applies ${applied} replicas within the 2–6 range.`);
  }

  function render(state){
   fields.time.textContent=value(state.seconds,' s');
   fields.demand.textContent=value(state.demand,' mCPU');
   fields.raw.textContent=value(state.raw);
   fields.base.textContent=value(state.base);
   fields.applied.textContent=value(state.applied);
   const difference=state.applied-state.raw;
   fields.status.textContent=difference<0?
    t(`Déficit frente à meta de réplicas: ${-difference}.`,`Replica shortfall relative to target: ${-difference}.`):
    difference>0?
     t(`Excesso frente à meta de réplicas: ${difference}.`,`Replica surplus relative to target: ${difference}.`):
     t('As réplicas aplicadas atingem a meta.','Applied replicas match the target.');
   fields.stabilized.parentElement.hidden=!stabilizationActive;
   fields.stabilized.textContent=stabilizationActive?value(state.stabilized):'';
   fields.cause.hidden=!stabilizationActive;
   fields.cause.textContent=stabilizationActive?causeText(state):'';
   const showDecision=advanced&&state.cause!=='stabilization';
   fields.decision.hidden=!showDecision;
   fields.decision.textContent=showDecision?decision(state):'';
   fields.history.innerHTML=state.history.map(row=>{
    const stabilized=stabilizationActive?`<small>${t('Estab.','Stab.')} ${row.stabilized}</small>`:'';
    const cause=stabilizationActive?`<small>${causeLabel(row.cause)}${row.cause==='stabilization'?t(` até ${row.expires} s`,` until ${row.expires} s`):''}</small>`:'';
    return `<tr><th scope="row">${row.seconds} s</th><td>${row.demand} mCPU</td><td>${row.raw}${stabilized}</td><td>${row.base}</td><td>${row.applied}${cause}</td></tr>`;
   }).join('');
   fields.next.hidden=!stabilizationActive;
   fields.next.disabled=state.done;
   for(const step of steps)step.disabled=state.done;
  }

  function reset(){
   const up=Number(fields.up.value),down=Number(fields.down.value),drop=Number(fields.drop.value);
   const options=Object.fromEntries(['up','down'].map(direction=>[direction,{
    percent:Number(fields[`${direction}-percent`].value),
    select:fields[`${direction}-select`].value
   }]));
   advanced=Object.values(options).some(({percent,select})=>percent!==0||select!=='Max');
   options.windowSeconds=Number(fields.window.value);
   stabilizationActive=options.windowSeconds>0;
   simulation=LAB.capacity.velocity(up,down,drop,options);
   fields.yaml.textContent=globalThis.jsyaml.dump({behavior:simulation.behavior});
   render(simulation.read());
  }

  details.addEventListener('toggle',()=>{if(details.open&&!simulation)reset()});
  for(const select of details.querySelectorAll('select'))select.onchange=reset;
  for(const step of steps)step.onclick=()=>{
   if(!simulation)reset();
   render(simulation.step(Number(step.dataset.velocityStep)));
  };
  fields.next.onclick=()=>{
   if(!simulation)reset();
   let state=simulation.read();
   const historyLength=state.history.length;
   while(!state.done&&state.history.length===historyLength)state=simulation.step(15);
   render(state);
  };
  details.querySelector('[data-velocity-reset]').onclick=reset;
 }

 function peakReport(entry,peak){
  return `<section class="lxPeakReport" aria-labelledby="capacity-peak-comparison">
   <h2 id="capacity-peak-comparison">${t('Como o pico foi resolvido','How the peak was resolved')}</h2>
   <div class="lxPeakGrid">
    ${peakCard(entry,t('Entrada do pico','At peak entry'),'data-peak-entry')}
    ${peakCard(peak,t('Pico resolvido','Resolved peak'),'data-peak-resolved')}
   </div>
   ${entry.ok?`<p>${t('A entrada do pico já cumpria as metas. O dimensionamento feito antes do pico foi preventivo.','Peak entry already met the targets. Sizing before the peak was preventive.')}</p>`:''}
   <form class="lxPeakForm" novalidate aria-labelledby="capacity-peak-experiment">
    <h3 id="capacity-peak-experiment">${t('Teste opcional de requests','Optional request experiment')}</h3>
    <p id="capacity-peak-scenario">${t('O teste usa o cenário inicial padrão com demanda de 1200 mCPU, sem as outras mudanças da sua tentativa. Os limits do pico resolvido ficam fixos.','The test uses the default starting scenario at 1200 mCPU, without the other changes from your attempt. Limits are fixed at their resolved peak values.')}</p>
    <div class="lxPeakGrid">
     <label>CPU request (mCPU)
      <input data-peak-cpu type="number" inputmode="numeric" required min="1" max="${peak.limitCpu}" step="1" value="${peak.requestCpu}" aria-describedby="capacity-peak-cpu-limit">
      <small id="capacity-peak-cpu-limit">CPU limit ${value(peak.limitCpu,' mCPU')}</small>
     </label>
     <label>${t('Request de memória (MiB)','Memory request (MiB)')}
      <input data-peak-memory type="number" inputmode="numeric" required min="1" max="${peak.limitMi}" step="1" value="${peak.requestMi}" aria-describedby="capacity-peak-memory-limit">
      <small id="capacity-peak-memory-limit">${t('Limit de memória','Memory limit')} ${value(peak.limitMi,' MiB')}</small>
     </label>
     <label>${t('Previsão opcional de réplicas desejadas (2–6)','Optional prediction of desired replicas (2–6)')}
      <input data-peak-prediction type="number" inputmode="numeric" min="2" max="6" step="1">
     </label>
    </div>
    <p data-peak-error id="capacity-peak-error" role="alert"></p>
    <button class="pop go" data-peak-submit>${t('Simular requests','Simulate requests')}</button>
   </form>
   <div data-peak-result aria-live="polite" aria-atomic="true"></div>
  </section>`;
 }

 function bindPeakExperiment(el,run,peak){
  const cpu=el('[data-peak-cpu]'),memory=el('[data-peak-memory]'),forecast=el('[data-peak-prediction]');
  const form=cpu.form,error=el('[data-peak-error]'),result=el('[data-peak-result]');
  const inputs=[cpu,memory,forecast];
  function clear(){
   error.textContent='';
   result.replaceChildren();
   for(const input of inputs){
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-errormessage');
   }
  }
  function invalid(input,message){
   input.setAttribute('aria-invalid','true');
   input.setAttribute('aria-errormessage',error.id);
   error.textContent=message;
   input.focus();
  }
  form.oninput=clear;
  form.onsubmit=event=>{
   event.preventDefault();
   clear();
   const requestError=t('Informe requests inteiros de CPU e memória, de 1 até o limit correspondente.','Enter whole CPU and memory requests from 1 up to their respective limits.');
   for(const input of [cpu,memory]){
    if(!input.validity.valid){invalid(input,requestError);return}
   }
   if(!forecast.validity.valid){
    invalid(forecast,t('Informe uma previsão inteira de 2 a 6 ou deixe o campo em branco.','Enter a whole-number prediction from 2 to 6 or leave it blank.'));
    return;
   }
   const s=run.experiment(cpu.valueAsNumber,memory.valueAsNumber);
   if(!s){invalid(cpu,requestError);return}
   const outcome=(ok,label)=>`<li><b>${ok?t('Cumprido','Met'):t('Pendente','Unmet')}</b> · ${label}</li>`;
   result.innerHTML=`<h3>${t('Resultado da simulação','Simulation result')}</h3>
    <div class="lxPeakGrid">
     ${peakCard(peak,t('Pico real','Actual peak'))}
     ${peakCard(s,t('Pico simulado','Simulated peak'))}
    </div>
    ${forecast.value?`<p>${t('Sua previsão','Your prediction')} <b>${forecast.valueAsNumber}</b> · ${t('Desejadas na simulação','Desired in the simulation')} <b>${value(s.desired)}</b></p>`:''}
    <ul class="lxRules">
     ${outcome(s.checks.available,t('Disponibilidade das réplicas desejadas','Availability of desired replicas'))}
     ${outcome(s.ready*s.requestCpu*0.6>=s.demand,t('Meta de CPU de 60%','60% CPU target'))}
     ${outcome(s.requestMi>=192,t('Request de memória cobre o consumo de 192 MiB por Pod','Memory request covers the 192 MiB consumed per Pod'))}
     ${outcome(s.ready>2,t('Mais de 2 réplicas prontas','More than 2 ready replicas'))}
    </ul>`;
  };
 }

 function trainingPanel(){
  return `<section class="lxHpaHistory" data-hpa-history aria-labelledby="hpa-history-title">
   <h3 id="hpa-history-title">${t('Histórico do treino de HPA','HPA practice history')}</h3>
   <p>${t('O histórico guarda apenas os erros das últimas cinco rodadas normais completas. Ele fica em memória até você optar por salvar neste navegador.','History keeps only mistakes from the last five completed standard rounds. It stays in memory until you choose to save it in this browser.')}</p>
   <p>${t('O reforço aparece após dois erros na mesma causa, com pelo menos um nas últimas duas rodadas. O reforço não altera o histórico.','Follow-up practice appears after two mistakes on the same cause, including one in the last two rounds. Follow-ups do not change your history.')}</p>
   <p role="status" tabindex="-1" data-hpa-history-status>
    ${t('Rodadas no histórico','Rounds in history')} <strong data-hpa-count></strong> · <span data-hpa-history-mode></span>
   </p>
   <p role="alert" data-hpa-storage-error></p>
   <div class="lxActs" data-hpa-history-actions>
    <button type="button" class="pop" data-hpa-save>${t('Salvar neste navegador','Save in this browser')}</button>
    <button type="button" class="pop" data-hpa-clear>${t('Limpar histórico e desativar o salvamento','Clear history and turn off saving')}</button>
   </div>
  </section>`;
 }

 function bindTrainingPanel(){
  const panel=c.querySelector('[data-hpa-history]');
  const el=selector=>panel.querySelector(selector);
  const save=el('[data-hpa-save]'),clear=el('[data-hpa-clear]');
  function refresh(){
   const {history,saved,error,plan}=training.read();
   el('[data-hpa-count]').textContent=history.length;
   el('[data-hpa-history-mode]').textContent=saved?t('Salvamento ativado','Saving enabled'):t('Histórico em memória','History in memory');
   el('[data-hpa-storage-error]').textContent=error?t('Não foi possível acessar o armazenamento do navegador.','Browser storage could not be accessed.'):'';
   if(saved&&document.activeElement===save)el('[data-hpa-history-status]').focus();
   save.hidden=saved;
   el('[data-hpa-adaptive]')?.remove();
   if(plan){
    const button=document.createElement('button');
    button.type='button';
    button.className='pop';
    button.dataset.hpaAdaptive='';
    button.textContent=t('Fazer reforço de dois incidentes','Practice two follow-up incidents');
    button.onclick=()=>startDrill(plan);
    el('[data-hpa-history-actions]').append(button);
   }
  }
  save.onclick=()=>{training.save();refresh()};
  clear.onclick=()=>{training.clear();refresh()};
  refresh();
 }

 const startDrill=LAB.createDrill({LAB,t,c,head,back,close,mount,training,trainingPanel,bindTrainingPanel,begin,criteria,loadGoals,pods,value,metric});

 function begin(){
  close();
  const run=LAB.capacity.start(LANG);
  let prediction='';
  c.innerHTML=`<section class="lx lxCapacity"><section class="card">
   ${head(title,t('Dimensione checkout no namespace shop para uma carga de 300 → 1200 → 300 mCPU.','Size checkout in the shop namespace for a load of 300 → 1200 → 300 mCPU.'),back)}
   <p>${t('Escala horizontal muda o número de Pods. O HPA usa o request de CPU como referência. Ajuste vertical muda a CPU e a memória por Pod. O agendador usa os requests para decidir se os Pods cabem no node-1.','Horizontal scaling changes the number of Pods. The HPA uses the CPU request as its reference. Vertical tuning changes CPU and memory per Pod. The scheduler uses requests to determine whether Pods fit on node-1.')}</p>
   <div class="lxActs lxHpaModes"><button type="button" class="pop" data-hpa-drill aria-describedby="hpa-drill-help">${t('Diagnosticar incidentes do HPA','Diagnose HPA incidents')}</button>
    <button type="button" class="pop" data-hpa-variable aria-describedby="hpa-variable-help">${t('Treinar com perfis variados','Practice with varied profiles')}</button>
    <small id="hpa-drill-help">${t('Treino de três incidentes. Ao voltar, este exercício recomeça do zero.','Practice three incidents. Returning here starts a fresh exercise.')}</small>
    <small id="hpa-variable-help">${t('Treino opcional de três incidentes com perfis variados, fora do histórico adaptativo. Recomeçar um caso restaura seu estado inicial com o mesmo perfil.','Optional practice with three incidents and varied profiles, excluded from adaptive history. Restarting a case restores its initial state with the same profile.')}</small></div>
   ${trainingPanel()}
   <details><summary>${t('Dicas de investigação','Investigation hints')}</summary>
    <ul class="lxRules">
     <li><code>kubectl -n shop get deploy,pods,hpa</code></li>
     <li><code>kubectl -n shop describe hpa checkout</code></li>
     <li><code>kubectl describe node node-1</code></li>
     <li>${inline(t('Use `kubectl set resources --help` para ver como definir requests e limits juntos.','Use `kubectl set resources --help` to see how to set requests and limits together.'))}</li>
    </ul>
    <p>${t('O modelo usa a demanda total conhecida mesmo sob saturação. Divide a demanda por request de CPU × 60%, arredonda para cima e limita o resultado entre 2 e 6 réplicas. Sem request de CPU, a utilização é desconhecida.','The model uses known total demand even under saturation. It divides demand by CPU request × 60%, rounds up, and clamps the result to 2–6 replicas. With no CPU request, utilization is unknown.')}</p>
   </details>
   <div class="lxCapacityWork">
    <section data-capacity-panel aria-labelledby="capacity-phase">
     <h2 id="capacity-phase" tabindex="-1"></h2><div data-capacity-metrics></div>
     <h3>${t('Metas da fase','Phase targets')}</h3><div data-capacity-checks></div>
     <label data-capacity-forecast>${t('Previsão opcional de réplicas desejadas no pico','Optional prediction of desired replicas at peak')}
      <input type="number" min="2" max="6" step="1" inputmode="numeric">
     </label>
     <p data-capacity-status role="status"></p>
     <button type="button" class="pop go" aria-describedby="capacity-status" data-capacity-next></button>
    </section>
    <div class="lxTerm card"></div>
   </div>
  </section></section>`;
  const el=selector=>c.querySelector(selector);
  el('[data-hpa-drill]').onclick=()=>startDrill();
  el('[data-hpa-variable]').onclick=()=>startDrill(null,true);
  bindTrainingPanel();
  const heading=el('#capacity-phase'),next=el('[data-capacity-next]'),forecast=el('[data-capacity-forecast]');
  const status=el('[data-capacity-status]');
  status.id='capacity-status';
  function refresh(){
   const s=run.read();
   heading.textContent=phases[s.phase];
   el('[data-capacity-metrics]').innerHTML=metrics(s);
   el('[data-capacity-checks]').innerHTML=checks(s);
   forecast.hidden=s.phase!==0;
   next.textContent=nextLabels[s.phase];
   next.disabled=s.phase>0&&!s.ok;
   const message=s.phase===0?t('Você pode iniciar o pico agora ou ajustar os recursos antes.','Start the peak now or tune resources first.'):
    s.ok?t('Critérios cumpridos. Você pode avançar.','Requirements met. You can advance.'):
    t('Para avançar, corrija os critérios pendentes acima.','To advance, resolve the unmet requirements above.');
   if(status.textContent!==message)status.textContent=message;
  }
  next.onclick=()=>{
   const s=run.read();
   if(s.phase>0&&!s.ok){refresh();return}
   if(s.phase===0){
    const input=forecast.querySelector('input');
    if(!input.reportValidity())return;
    prediction=input.value;
   }
   run.advance();
   if(run.phase===3){
    close();
    const peak=run.history.find(snapshot=>snapshot.phase===1);
    c.innerHTML=`<section class="lx lxReport"><section class="card" data-capacity-report>
     ${head(t('Relatório de capacidade','Capacity report'),t('As três fases foram concluídas. Este exercício começa do zero a cada tentativa.','All three phases are complete. Each attempt starts from scratch.'),back)}
     ${prediction&&peak?`<p>${t('Previsão para o pico','Peak prediction')} <b>${esc(prediction)}</b> · ${t('Réplicas desejadas ao concluir o pico','Desired replicas at the end of peak')} <b>${value(peak.desired)}</b></p>`:''}
     ${stabilityReport()}
     ${velocityReport()}
     ${run.peakEntry&&peak?peakReport(run.peakEntry,peak):''}
     ${run.history.map(snapshot=>`<section><h2>${phases[snapshot.phase]}</h2>${metrics(snapshot)}${checks(snapshot)}</section>`).join('')}
     <div class="lxActs"><button class="pop go" data-capacity-retry>${t('Repetir exercício','Retry exercise')}</button></div>
    </section></section>`;
    el('[data-capacity-retry]').onclick=()=>{begin();scrollTo(0,0);el('#capacity-phase').focus()};
    bindStability(el);
    bindVelocity(el);
    if(run.peakEntry&&peak)bindPeakExperiment(el,run,peak);
    const reportHeading=el('[data-capacity-report] h1');
    reportHeading.tabIndex=-1;
    reportHeading.focus();
    return;
   }
   refresh();
   heading.focus();
  };
  mount(el('.lxTerm'),run.session,{onRun:refresh,onSave:refresh});
  refresh();
 }
 begin();
}

LAB.showCapacity=capacity;
})();
