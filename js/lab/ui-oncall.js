'use strict';
/* ---------- plantão SRE no terminal ---------- */
window.K8SLAB.showOncall=function(c,{LAB,t,clock,read,write,inline,head,mount,close,everySecond}){
 const title=t('Plantão SRE no terminal','SRE terminal shift'),back=['#'+U_('practiceHash'),t('Praticar','Practice')];
 const causes={scale:t('Zero réplicas','Zero replicas'),selector:t('Seletor do Service incorreto','Wrong Service selector'),port:t('Porta de destino incorreta','Wrong target port'),
  image:t('Imagem indisponível','Unavailable image'),
  crash:t('Comando de inicialização encerra com erro','Startup command exits with an error'),
  oom:t('Limite de memória insuficiente','Insufficient memory limit'),
  readiness:t('Sonda de readiness incorreta','Incorrect readiness probe'),
  policy:t('NetworkPolicy bloqueia o tráfego de entrada','NetworkPolicy blocks ingress'),
  pvc:t('Referência ao PVC incorreta','Incorrect PVC reference'),
  dns:t('DNS do cluster indisponível','Cluster DNS unavailable'),
  combined:t('Seletor e porta de destino incorretos','Wrong selector and target port')};
 const lessons={scale:t('O Deployment não criava Pods. Restaure duas réplicas.','The Deployment created no Pods. Restore two replicas.'),
  selector:t('O seletor não correspondia aos rótulos dos Pods. Compare app com o nome do serviço.','The selector missed the Pod labels. Compare app with the service name.'),
  port:t('O Service enviava tráfego à porta 8080. O nginx escuta na porta 80.','The Service forwarded traffic to port 8080. Nginx listens on port 80.'),
  image:t('A imagem nginx:missing levou a ImagePullBackOff. Restaure nginx:1.27.','The nginx:missing image led to ImagePullBackOff. Restore nginx:1.27.'),
  crash:t('O comando executava exit 1 e o contêiner reiniciava. Restaure o comando padrão da imagem.','The command ran exit 1 and the container restarted. Restore the default image command.'),
  oom:t('O limite de 1Mi era menor que o consumo simulado de 8Mi. Ajuste o limite para comportar esse consumo.','The 1Mi limit was below the simulated 8Mi usage. Set a limit that accommodates that usage.'),
  readiness:t('A sonda HTTP consultava / na porta 8080. Mantenha a sonda ativa consultando / na porta 80.','The HTTP probe requested / on port 8080. Keep the probe active and point it to / on port 80.'),
  policy:t('A NetworkPolicy block-NAME negava o tráfego de entrada. Corrija a política para permitir o fluxo esperado.','The block-NAME NetworkPolicy denied ingress. Fix the policy to allow the expected traffic.'),
  pvc:t('O Pod referenciava o claim errado. Use o PVC NAME-data e mantenha a montagem em /data.','The Pod referenced the wrong claim. Use the NAME-data PVC and keep it mounted at /data.'),
  dns:t('O CoreDNS em kube-system tinha zero réplicas e os dois testes HTTP falharam. Restaure duas réplicas.','CoreDNS in kube-system had zero replicas and both HTTP checks failed. Restore two replicas.'),
  combined:t('O seletor não encontrava os Pods e o targetPort apontava para 8080. Corrija o seletor e o targetPort para recuperar o tráfego.','The selector matched no Pods and targetPort pointed to 8080. Fix both the selector and targetPort to restore traffic.')};
 const path='client → checkout → payments',key='k8s-sre-terminal',target=600;
 const historyKey='k8s-sre-history-v1',api=LAB.oncall;
 const records=()=>api.history(read(historyKey));
 const hits=entry=>entry.hits.filter(Boolean).length;
 const hitLabel=t('Acertos no primeiro diagnóstico','Correct first diagnoses');
 const scoreLabel=t('Nota','Score'),timeLabel=t('Tempo (inclui pausas)','Time (includes breaks)');
 const mode=timed=>timed?t('Com meta de tempo','Timed target'):t('Sem meta de tempo','No time target');
 const dynamicLabel=t('Plantão dinâmico','Dynamic shift');
 const adaptiveLabel=t('Treino adaptativo','Adaptive training');
 const investigationLabel=t('Modo investigação','Investigation mode');
 const adaptiveReasons={
  reinforce:[t('Reforço de uma habilidade.','Reinforcing a skill.'),t('O primeiro diagnóstico falhou em pelo menos dois dos três últimos plantões em que essa causa apareceu.','The first diagnosis was incorrect in at least two of the last three shifts featuring this cause.')],
  review:[t('Revisão de uma habilidade.','Reviewing a skill.'),t('Essa causa já precisou de reforço. Você acertou nas duas últimas vezes em que ela apareceu e ela ficou ausente dos dois últimos plantões.','This cause previously needed reinforcement. You diagnosed it correctly the last two times it appeared, and it was absent from the last two shifts.')],
  initial:[t('Primeiro treino sem histórico local.','First practice session without local history.'),t('Sem plantões anteriores registrados, o simulador sorteou a habilidade inicial.','With no previous shifts recorded, the simulator chose the first skill at random.')],
  explore:[t('Prática de uma habilidade menos exercitada.','Practicing a less familiar skill.'),t('Essa causa está entre as menos praticadas no seu histórico.','This cause is among the least practiced in your history.')]
 };
 const recommendations={
  scale:t('Compare as réplicas desejadas e disponíveis com kubectl get deployments.','Compare desired and available replicas with kubectl get deployments.'),
  selector:t('Compare o seletor do Service com kubectl get pods --show-labels e confira os EndpointSlices.','Compare the Service selector with kubectl get pods --show-labels and check the EndpointSlices.'),
  port:t('Compare o targetPort do Service com a porta em que o processo escuta e teste o acesso HTTP.','Compare the Service targetPort with the port the process listens on and test HTTP access.'),
  image:t('Confira a imagem do contêiner e os eventos de download em kubectl describe pod.','Check the container image and pull events with kubectl describe pod.'),
  crash:t('Confira o código de saída em kubectl describe pod e consulte kubectl logs --previous.','Check the exit code with kubectl describe pod and consult kubectl logs --previous.'),
  oom:t('Procure OOMKilled em kubectl describe pod e compare o limite com o consumo esperado.','Look for OOMKilled in kubectl describe pod and compare the limit with expected usage.'),
  readiness:t('Compare os eventos da sonda com a rota e a porta em que o contêiner responde.','Compare probe events with the route and port where the container responds.'),
  policy:t('Inspecione as NetworkPolicies em shop e teste o HTTP a partir da origem esperada.','Inspect the NetworkPolicies in shop and test HTTP from the expected source.'),
  pvc:t('Compare o claimName do Pod com kubectl get pvc -n shop e confira os eventos de montagem.','Compare the Pod claimName with kubectl get pvc -n shop and check mount events.'),
  dns:t('Confira o CoreDNS em kube-system e teste a resolução dos nomes dos dois serviços.','Check CoreDNS in kube-system and test name resolution for both services.'),
  combined:t('Compare o seletor com os rótulos dos Pods, confira a porta dos EndpointSlices e teste o HTTP.','Compare the selector with the Pod labels, check the EndpointSlice port, and test HTTP.')
 };
 function historyPanel(){
  const entries=records(),date=new Intl.DateTimeFormat(LANG==='pt'?'pt-BR':'en',{dateStyle:'short',timeStyle:'short'});
  const reinforce=api.reinforce(entries);
  return `<h2>${t('Histórico de plantões completos','Completed shift history')}</h2>
   ${entries.length?`<p>${hitLabel} · <b>${entries.reduce((n,entry)=>n+hits(entry),0)}/${entries.length*2}</b></p>`:''}
   <p>${t(`Até ${api.historyLimit} plantões neste navegador, fora do backup.`,`Up to ${api.historyLimit} shifts in this browser, excluded from backups.`)}</p>
   ${entries.length?`<details class="sreHistory"><summary>${t('Ver plantões','View shifts')} (${entries.length})</summary>
    <ol class="sreShiftList">${entries.map(entry=>`<li><time datetime="${new Date(entry.at).toISOString()}">${esc(date.format(entry.at))}</time>
     <span>SRE-${entry.seed+1} · ${mode(entry.timed)}${entry.investigation?' · '+investigationLabel:''}${entry.adaptive?' · '+adaptiveLabel:''}</span>
     <span>${scoreLabel} ${entry.points}/6 · ${timeLabel} ${clock(entry.seconds)} · ${hitLabel} ${hits(entry)}/2</span></li>`).join('')}</ol></details>`:
    `<p>${t('Ainda não há plantões registrados.','No shifts recorded yet.')}</p>`}
   <button class="pop" type="button" data-clear-history${entries.length?'':' disabled'}>${t('Limpar histórico','Clear history')}</button>
   <p role="status" data-history-status></p>
   ${reinforce.length?`<section data-reinforce><h3>${t('O que praticar a seguir','What to practice next')}</h3>
    <p>${t('O primeiro diagnóstico dessa causa falhou em pelo menos dois dos três últimos plantões em que ela apareceu.','You missed the first diagnosis for each suggested topic in at least two of the last three shifts where it appeared.')}</p>
    <ul>${reinforce.map(cause=>`<li>${recommendations[cause]}</li>`).join('')}</ul></section>`:''}`;
 }
 function renderHistory(focus=false){
  const panel=c.querySelector('[data-shift-history]');
  panel.innerHTML=historyPanel();
  panel.querySelector('[data-clear-history]').onclick=()=>{
   if(!window.confirm(t('Limpar o histórico de plantões deste navegador?','Clear shift history in this browser?')))return;
   try{localStorage.removeItem(historyKey)}catch{
    panel.querySelector('[data-history-status]').textContent=t('Não foi possível limpar o histórico.','Could not clear shift history.');
    return;
   }
   renderHistory(true);
  };
  if(focus){
   c.querySelector('[data-start]').focus();
   panel.querySelector('[data-history-status]').textContent=t('Histórico limpo.','Shift history cleared.');
  }
 }
 function saveComparison(entry){
  const entries=records(),prior=api.previous(entries,entry);
  let saved=true;
  try{localStorage.setItem(historyKey,JSON.stringify([entry,...entries].slice(0,api.historyLimit)))}catch{saved=false}
  const current=t('Atual','Current'),last=t('Anterior','Previous');
  const rows=[[scoreLabel,`${entry.points}/6`,prior&&`${prior.points}/6`],
   [timeLabel,clock(entry.seconds),prior&&clock(prior.seconds)],
   [hitLabel,`${hits(entry)}/2`,prior&&`${hits(prior)}/2`]];
  return `<section data-shift-comparison class="sreShiftPanel">
   <h2>${t('Mesmo cenário e modo','Same scenario and mode')}</h2>
   ${prior?'':`<p>${t('Sem resultado anterior neste cenário e modo no histórico local.','No previous result for this scenario and mode in local history.')}</p>`}
   <table class="sreCompare"><thead><tr><th scope="col">${t('Métrica','Metric')}</th><th scope="col">${current}</th>${prior?`<th scope="col">${last}</th>`:''}</tr></thead>
    <tbody>${rows.map(([label,value,before])=>`<tr><th scope="row">${label}</th><td>${value}</td>${prior?`<td>${before}</td>`:''}</tr>`).join('')}</tbody></table>
   ${saved?'':`<p role="status">${t('Este plantão não foi salvo no histórico.','This shift was not saved to history.')}</p>`}</section>`;
 }
 document.title=title+' · Kubernetes Visual';
 c.innerHTML=`<section class="lx lxIntro"><section class="card">${head(title,path,back)}
  <p>${t('Dois alertas no mesmo cluster. Investigue o checkout e depois acompanhe a chamada ao serviço de pagamentos.','Two alerts in one cluster. Investigate checkout, then follow its call to the payments service.')}</p>
  <ul class="lxRules"><li>${t('O primeiro diagnóstico enviado em cada etapa fica registrado. Você pode continuar corrigindo até recuperar o serviço.','Your first diagnosis in each stage is recorded. Keep repairing until service returns.')}</li>
  <li>${t('A avaliação considera a causa, a recuperação e se o outro serviço continuou saudável após cada comando.','Assessment covers root cause, recovery and whether the other service stayed healthy after each command.')}</li>
  <li>${t('O prazo é opcional e não afeta a nota. Sair ou recarregar encerra a sessão.','The optional deadline does not affect your score. Leaving or reloading ends the session.')}</li></ul>
  <label><input type="checkbox" data-limit checked> ${t('Meta de 10 minutos','10-minute target')}</label>
  <label><input type="checkbox" data-investigation> ${investigationLabel}</label>
  <p>${t('O treino adaptativo usa o histórico local para escolher o cenário. O total de acertos e as sugestões de reforço incluem plantões normais e adaptativos. As comparações de desempenho são feitas dentro de cada tipo.','Adaptive training uses local history to choose the scenario. Total correct diagnoses and practice suggestions include normal and adaptive shifts. Performance comparisons stay within each type.')}</p>
  <p>${t('No plantão dinâmico, só você avança o cenário. Investigue e intervenha a qualquer momento. Verifique a recuperação após duas rodadas por alerta. O resultado não entra no histórico local nem nas comparações.','Only you advance the dynamic shift. Investigate and intervene at any time. Verify recovery after two rounds per alert. Results stay out of local history and comparisons.')}</p>
  <div class="lxActs"><button class="pop go" data-start>${t('Iniciar plantão','Start shift')}</button><button class="pop" data-adaptive>${adaptiveLabel}</button><button class="pop" data-dynamic>${dynamicLabel}</button></div>
  <p><a data-capacity href="#sim/lab/capacity">${t('Exercício de capacidade e HPA','Capacity and HPA exercise')}</a></p>
  <section class="sreShiftPanel" data-shift-history></section></section></section>`;
 renderHistory();
 c.querySelector('[data-start]').onclick=()=>begin(LAB.oncall.draw(read(key)),c.querySelector('[data-limit]').checked,c.querySelector('[data-investigation]').checked);
 c.querySelector('[data-adaptive]').onclick=()=>beginAdaptive(read(key),c.querySelector('[data-limit]').checked,c.querySelector('[data-investigation]').checked);
 c.querySelector('[data-dynamic]').onclick=()=>begin(null,c.querySelector('[data-limit]').checked,c.querySelector('[data-investigation]').checked,null,true);
 function beginAdaptive(last,timed,investigation){
  const entries=records(),plan=api.adapt(entries,last);
  if(!entries.length)plan.reason='initial';
  begin(plan.seed,timed,investigation,plan);
 }
 function begin(seed,timed,investigation,plan,dynamic=false){
  close();
  const run=dynamic?LAB.oncall.startDynamic(LANG):LAB.oncall.start(seed,LANG);
  const code=dynamic?dynamicLabel:plan?adaptiveLabel:'SRE-'+(seed+1);
  if(!dynamic)write(key,seed);
  const memoryTarget=dynamic?
   t('memória suficiente para o pico de 24 MiB no checkout','enough memory for the 24 MiB checkout peak'):
   t('memória suficiente para 8Mi de consumo','enough memory for 8Mi of usage');
  c.innerHTML=`<section class="lx lxWork"><section class="card lxTask lxMission">
   ${head(title,'',back)}
   <div class="lxGoal">${investigation?investigationLabel:code}<span class="lxClock" role="timer"></span></div>
   <h2 data-alert aria-live="polite"></h2>
   ${dynamic?`<section class="sreLoad" data-load aria-label="${t('Carga simulada','Simulated load')}">
    <span data-load-reading role="status"></span>
    <button class="pop" type="button" data-advance>${t('Avançar rodada','Advance round')}</button>
   </section>`:''}
   <div data-probes></div>
   <div data-chart-slot></div>
   <details class="sreGoals"><summary>${t('Metas da missão','Mission targets')}</summary>
   <div class="lxText"><p>${inline(t('Namespace `shop`. Cada Deployment deve manter duas réplicas de `nginx:1.27`. Cada Service deve selecionar `app` igual ao próprio nome e encaminhar TCP 80 para 80.','Namespace `shop`. Each Deployment needs two replicas of `nginx:1.27`. Each Service must select `app` matching its name and forward TCP 80 to 80.'))}</p></div>
   <p>${inline(t('Mantenha o comando padrão da imagem, {memory} e o tráfego de entrada do fluxo HTTP. Quando configurados, preserve a sonda HTTP GET em `/` na porta 80 e o PVC `NAME-data` montado em `/data` (NAME é o nome do Deployment). O CoreDNS em `kube-system` deve ter duas réplicas.','Keep the default image command, {memory}, and ingress for the HTTP flow. Where configured, preserve the HTTP GET probe at `/` on port 80 and the `NAME-data` PVC mounted at `/data` (NAME is the Deployment name). CoreDNS in `kube-system` needs two replicas.').replace('{memory}',memoryTarget))}</p>
   </details>
   ${investigation?'':`<p>${inline(t('Use `kubectl get events -n shop` e confira a seção Events de `kubectl describe pod NOME -n shop`.','Run `kubectl get events -n shop` and check the Events section of `kubectl describe pod NAME -n shop`.'))}</p>`}
   <details class="sreHistory"><summary>${t('Histórico do plantão','Shift history')} · <span data-event-count></span></summary>
    <div data-comparison></div><ol data-events class="sreEvents"></ol></details>
   ${investigation?'':`<div class="lxActs"><button class="pop" data-inspect>${t('Inspecionar recursos','Inspect resources')}</button></div>`}
   <form class="lxDiagnosis"><label>${t('Causa inicial','Initial cause')}<select required><option value="">${t('Selecione a causa','Select a cause')}</option>
   ${Object.entries(causes).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
   <div class="lxActs"><button class="pop go" data-verify>${t('Verificar recuperação','Verify recovery')}</button></div></form>
   <p role="status" data-feedback></p>
   <button class="lxLink" data-end>${t('Encerrar e ver relatório','End and review')}</button>
   </section><section class="card lxTerm" aria-label="Terminal"></section></section>`;
  const el=q=>c.querySelector(q),select=el('select'),feedback=el('[data-feedback]'),time=el('.lxClock');
  let partialRows=null;
  let reported=false;
  let activeNode=null;
  let chartEvents=[];
  const nodes=['client','checkout','payments'];
  const probePanel=el('[data-probes]');
  probePanel.innerHTML=`<div class="sreFlow">${nodes.map((name,i)=>
   `${i?'<span data-hop><span></span><i aria-hidden="true"></i></span>':''}<button type="button" data-node="${name}" aria-pressed="false" aria-controls="sre-node-${name}">${name}</button>`).join('')}</div>
   <p class="sreStatus" role="status"></p>
   <p id="sre-node-client" data-node-detail="client" hidden></p>
   <div class="sreMetrics">${nodes.slice(1).map(name=>`<section id="sre-node-${name}" data-node-detail="${name}"></section>`).join('')}</div>`;
  function showNode(){
   probePanel.querySelectorAll('[data-node]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.node===activeNode));
   probePanel.querySelectorAll('[data-node-detail]').forEach(detail=>{
    const name=detail.dataset.nodeDetail;
    detail.hidden=name==='client'?activeNode!==name:activeNode!==null&&activeNode!==name;
   });
  }
  probePanel.querySelectorAll('[data-node]').forEach(button=>button.onclick=()=>{
   activeNode=activeNode===button.dataset.node?null:button.dataset.node;
   showNode();
  });
  function clearPartial(){
   if(!partialRows)return;
   partialRows=null;
   feedback.removeAttribute('data-partial');
   feedback.textContent='';
  }
  function partialFacts(rows){
   return rows.filter(r=>!r.healthy).map(({name,ready,endpoints})=>{
    const counts=t(`${name} com ${ready}/2 réplicas disponíveis e ${endpoints}/2 endpoints observados.`,
     `${name} had ${ready}/2 available replicas and ${endpoints}/2 observed endpoints.`);
    const risk=ready===1?t(' A perda da única réplica disponível pode interromper o serviço.',' Losing the only available replica could interrupt service.'):'';
    const requirements=ready===2&&endpoints===2?t(' Confira se a configuração atende à meta e se o rollout terminou.',' Check the configuration and whether the rollout finished.'):'';
    return counts+risk+requirements;
   }).join(' ');
  }
  function tick(){
   const seconds=run.elapsed(),remaining=target-seconds;
   time.classList.toggle('low',timed&&remaining<=60);
   time.textContent=timed?(remaining<0?'+':'')+clock(Math.abs(remaining)):clock(seconds);
  }
  const metricNames={http:'HTTP',ready:t('Réplicas','Replicas'),availablePods:t('Pods prontos','Ready Pods'),pods:'Pods',endpoints:'Endpoints',healthy:t('Estado alvo','Target state')};
  const roundLabel=t('Rodada','Round'),trafficLabel=t('Tráfego','Traffic'),memoryLabel=t('Pico de memória do checkout','Checkout memory peak');
  const loadText=({round,rps,memory})=>`${roundLabel} ${round}/2 · ${trafficLabel} ${rps} req/s · ${memoryLabel} ${memory} MiB`;
  const eventNames={round:roundLabel,alert:t('Alerta','Alert'),sample:t('Intervenção','Intervention'),error:t('Erro no terminal','Terminal error'),pending:t('Verificação pendente','Check incomplete'),recovered:t('Recuperação confirmada','Recovery confirmed')};
  const status=v=>v===null?t('sem origem','no source'):v?'OK':t('falha','failed');
  const value=(key,v)=>key==='http'?status(v):key==='healthy'?(v?'✓':'×'):v;
  const truncateNotice=()=>t('Exibindo apenas os 80 eventos mais recentes.','Only the latest 80 events are shown.');
  function eventLabel(evt,reveal){
   const alert=eventNames.alert+' '+(evt.phase+1);
   if(evt.type==='round')return `${roundLabel} ${evt.load.round}/2 · ${alert}`;
   if(evt.type==='alert')return reveal?alert+' · '+run.steps[evt.phase].name:alert;
   return eventNames[evt.type]+' · '+alert;
  }
  function eventChanges(evt,reveal){
   return evt.changes.filter(d=>reveal||d.key!=='healthy')
    .map(d=>`${d.name} · ${metricNames[d.key]} ${value(d.key,d.from)} → ${value(d.key,d.to)}`);
  }
  function eventAction(evt){
   const operations=['scale','patch','apply','replace','edit','delete','create','rollout','set','label'];
   return evt.action==='save'?t('editor','editor'):operations.includes(evt.action)?evt.action:'';
  }
  function timeline(reveal=!investigation){
   const notice=run.truncated?'<li>'+truncateNotice()+'</li>':'';
   return notice+run.events.slice(-80).reverse().map(evt=>{
    const changes=eventChanges(evt,reveal),action=eventAction(evt);
    if(evt.load)changes.unshift(loadText(evt.load));
    const note=changes.length?changes.join('<br>'):evt.type==='sample'?t('Sem mudança nas métricas','No metric change'):'';
    return `<li><time>${clock(evt.at)}</time><div><b>${eventLabel(evt,reveal)}</b>${action?' · '+action:''}${note?'<br>'+note:''}</div></li>`;
   }).join('');
  }
  function chartMarkup(replay=false){
   return `<section class="sreChart" data-sre-chart ${replay?'data-replay':''} aria-label="${replay?t('Revisão guiada','Guided review'):dynamic?t('Histórico de HTTP e carga','HTTP and load history'):t('Histórico HTTP','HTTP history')}">
    <h3>${dynamic?t('HTTP e carga por evento','HTTP and load by event'):t('HTTP por evento','HTTP by event')}</h3>
    <div data-event-plot aria-hidden="true"></div>
    <p class="sreChartKey"><span class="up">● ${status(true)}</span> <span class="down">× ${status(false)}</span>
     <span class="idle">– ${status(null)}</span> <span>◆ ${eventNames.alert}</span>${dynamic?` <span>◇ ${roundLabel}</span>`:''}</p>
    <p data-event-truncated hidden></p>
    <label>${t('Selecionar evento','Select event')} <input type="range" min="1" max="1" value="1" step="1" data-event-index></label>
    <div data-event-detail aria-live="polite"></div>
    ${replay?`<div class="sreReplayControls">
     <button class="pop" type="button" data-prev-marker>${t('Marco anterior','Previous marker')}</button>
     <button class="pop" type="button" data-next-marker>${t('Próximo marco','Next marker')}</button>
     <label><input type="checkbox" data-baseline> ${t('Comparar com o início do alerta','Compare with the start of the alert')}</label>
    </div>
    <div aria-live="polite"><p data-replay-reference></p><p data-reflection></p></div>
    <table class="sreCompare" data-replay-diff>
     <caption>${t('Leituras da mesma etapa','Readings from the same stage')}</caption>
     <thead><tr><th scope="col">${t('Serviço e métrica','Service and metric')}</th>
      <th scope="col" data-reference-heading></th><th scope="col">${t('Evento selecionado','Selected event')}</th></tr></thead>
     <tbody></tbody>
    </table>`:''}
   </section>`;
  }
  const replayMetrics=['http','ready','availablePods','pods','endpoints'];
  function bindReplay(chart,range,events){
   const previous=chart.querySelector('[data-prev-marker]');
   const next=chart.querySelector('[data-next-marker]');
   const baseline=chart.querySelector('[data-baseline]');
   const table=chart.querySelector('[data-replay-diff]');
   const markers=events.map((evt,i)=>(
    ['alert','round','pending','recovered'].includes(evt.type)||evt.changes.some(d=>replayMetrics.includes(d.key))
   )?i:-1).filter(i=>i>=0);
   const selected=()=>Number(range.value)-1;
   const jump=i=>{
    if(i===undefined)return;
    range.value=i+1;
    range.oninput();
   };
   previous.onclick=()=>jump(markers.findLast(i=>i<selected()));
   next.onclick=()=>jump(markers.find(i=>i>selected()));
   baseline.onchange=()=>range.oninput();
   return evt=>{
    const index=selected();
    const earlier=events[index-1];
    const prior=earlier?.phase===evt.phase?earlier:null;
    const gap=run.truncated&&index===0&&evt.type!=='alert';
    const initial=baseline.checked||!prior;
    const reference=initial?run.steps[evt.phase].initial:prior.rows;
    const alertStart=t('Início do alerta','Start of alert');
    const httpReturned=prior&&evt.rows.every(row=>row.http===true)&&prior.rows.some(row=>row.http!==true);
    previous.setAttribute('aria-disabled',!markers.some(i=>i<index));
    next.setAttribute('aria-disabled',!markers.some(i=>i>index));
    table.querySelector('[data-reference-heading]').textContent=initial?alertStart:t('Evento anterior','Previous event');
    chart.querySelector('[data-replay-reference]').textContent=[
     gap?t('Há uma lacuna no histórico antes deste evento.','There is a gap in the history before this event.'):'',
     initial?alertStart+' · '+clock(run.steps[evt.phase].started):t('Evento anterior','Previous event')+' · '+clock(prior.at),
     evt.type==='recovered'?eventNames.recovered:
      httpReturned?t('Os dois saltos HTTP voltaram a responder nesta leitura.','Both HTTP hops responded again in this reading.'):
       evt.rows.every(row=>row.http===true)?t('Os dois saltos HTTP responderam nesta leitura.','Both HTTP hops responded in this reading.'):''
    ].filter(Boolean).join(' · ');
    chart.querySelector('[data-reflection]').textContent=evt.type==='alert'?
     t('O que esta primeira leitura permite verificar?','What can you verify from this first reading?'):
     evt.type==='recovered'?
      t('Que evidência esta verificação acrescenta às leituras anteriores?','What evidence does this check add to the earlier readings?'):
      evt.type==='pending'&&evt.rows.every(row=>row.http===true)?
       t('O HTTP responde. Quais metas ainda precisam ser verificadas?','HTTP responds. Which targets still need checking?'):
      evt.changes.some(d=>d.key==='endpoints')?
       t('O que a mudança nos endpoints permite concluir? O que o HTTP ainda precisa confirmar?','What can you conclude from the change in endpoints? What does HTTP still need to confirm?'):
       t('O que mudou entre as leituras? O que ainda precisa ser verificado?','What changed between the readings? What still needs to be checked?');
    table.tBodies[0].innerHTML=evt.rows.map(row=>{
     const before=reference.find(reading=>reading.name===row.name);
     return replayMetrics.map(key=>{
      const from=value(key,before[key]),to=value(key,row[key]);
      return `<tr><th scope="row">${row.name} · ${metricNames[key]}</th><td>${from}</td><td>${from===to?to:`<strong>${to}</strong>`}</td></tr>`;
     }).join('');
    }).join('');
   };
  }
  function updateChart(reveal=!investigation){
   const chart=el('[data-sre-chart]'),range=chart.querySelector('[data-event-index]');
   const events=run.events.slice(-80);
   const plot=chart.querySelector('[data-event-plot]');
   const changed=events.length!==chartEvents.length||events.some((evt,i)=>evt!==chartEvents[i]);
   if(changed||!range.oninput){
    chartEvents=events;
    range.max=Math.max(1,events.length);
    range.value=range.max;
    range.disabled=events.length===0;
    const marks=(render)=>`<div class="sreChartMarks">${events.map(render).join('')}</div>`;
    const lane=(name,service)=>`<div class="sreChartRow"><span>${name}</span>${marks(evt=>{
     const http=evt.rows?.find(row=>row.name===service)?.http??null;
     return `<span class="${http===null?'idle':http?'up':'down'}">${http===null?'–':http?'●':'×'}</span>`;
    })}</div>`;
    const loadLane=(label,key)=>`<div class="sreChartRow"><span>${label}</span>${marks(evt=>`<span>${evt.load?.[key]??''}</span>`)}</div>`;
    plot.style.setProperty('--event-width',Math.max(1,events.length)*(dynamic?30:17)+'px');
    plot.innerHTML=`<div class="sreChartRow"><span>${eventNames.alert}</span>
     ${marks(evt=>`<span>${evt.type==='alert'?'◆':evt.type==='round'?'◇':''}</span>`)}</div>
     ${lane('client → checkout','checkout')}${lane('checkout → payments','payments')}
     ${dynamic?loadLane(t('Tráfego (req/s)','Traffic (req/s)'),'rps')+loadLane(t('Pico (MiB)','Peak (MiB)'),'memory'):''}
     <div class="sreChartRow"><span>${t('Evento','Event')}</span>${marks((evt,i)=>`<span>${i===0||i===events.length-1?i+1:''}</span>`)}</div>`;
   }
   const notice=chart.querySelector('[data-event-truncated]');
   notice.hidden=!run.truncated;
   notice.textContent=run.truncated?truncateNotice():'';
   const updateReplay=chart.hasAttribute('data-replay')?bindReplay(chart,range,events):null;
   range.oninput=()=>{
    const evt=events[Number(range.value)-1];
    if(!evt)return;
    const label=`${range.value}/${events.length} · ${clock(evt.at)} · ${eventLabel(evt,reveal)}`;
    range.setAttribute('aria-valuetext',label);
    chart.querySelectorAll('.sreChartMarks').forEach(row=>{
     Array.from(row.children).forEach((mark,i)=>mark.classList.toggle('selected',i===Number(range.value)-1));
    });
    const selected=plot.querySelector('.selected');
    if(selected){
     const mark=selected.getBoundingClientRect(),viewport=plot.getBoundingClientRect();
     if(mark.right>viewport.right)plot.scrollLeft+=mark.right-viewport.right;
     const left=plot.querySelector('.sreChartRow>span').getBoundingClientRect().right;
     if(mark.left<left)plot.scrollLeft-=left-mark.left;
    }
    const readings=evt.rows.map(row=>`${row.name} · HTTP ${status(row.http)}`);
    if(evt.load)readings.push(loadText(evt.load));
    const changes=eventChanges(evt,reveal),action=eventAction(evt);
    if(evt.type==='sample'&&!changes.length)changes.push(t('Sem mudança nas métricas','No metric change'));
    chart.querySelector('[data-event-detail]').innerHTML=`<b>${label}</b>${action?' · '+action:''}<br>${readings.join(' · ')}
     ${changes.length?'<br>'+changes.join('<br>'):''}`;
    updateReplay?.(evt);
   };
   if(changed||!chart.querySelector('[data-event-detail]').textContent.trim())range.oninput();
  }
  function compare(s){
   return `<table class="sreCompare"><caption>${t('Do alerta à última medição','Alert to latest reading')}</caption>
    <thead><tr><th scope="col">${t('Métrica','Metric')}</th>${s.initial.map(r=>`<th scope="col">${r.name}</th>`).join('')}</tr></thead>
    <tbody>${['http','ready','availablePods','endpoints'].map(k=>`<tr><th scope="row">${metricNames[k]}</th>${s.initial.map((r,i)=>{
     const before=value(k,r[k]),after=value(k,s.last[i][k]);
     return `<td>${before===after?after:before+' → <strong>'+after+'</strong>'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function refresh(rows=run.sample()){
   if(partialRows&&rows.some((row,i)=>Object.keys(row).some(key=>row[key]!==partialRows[i][key])))clearPartial();
   const flow=rows.every(r=>r.http)?t('Fluxo HTTP disponível','HTTP flow available'):t('Fluxo HTTP interrompido','HTTP flow interrupted');
   const step=run.steps[run.phase];
   if(dynamic){
    const reading=el('[data-load-reading]'),text=loadText(run.load);
    if(reading.textContent!==text)reading.textContent=text;
    el('[data-advance]').disabled=run.round===2;
    el('[data-verify]').disabled=run.round!==2;
   }
   el('[data-alert]').textContent=t('Alerta ','Alert ')+(run.phase+1)+'/2'+(investigation?'':' · '+step.name);
   probePanel.querySelectorAll('[data-hop]').forEach((hop,i)=>{
    const http=rows[i].http;
    hop.className=http===null?'idle':http?'up':'down';
    hop.firstElementChild.textContent=status(http);
   });
   const summary=flow+(investigation?'':' · '+rows.filter(r=>r.healthy).length+'/2 '+t('serviços no alvo','services on target'));
   const statusLine=probePanel.querySelector('.sreStatus');
   if(statusLine.textContent!==summary)statusLine.textContent=summary;
   const checkout=status(rows[0].http);
   probePanel.querySelector('[data-node-detail="client"]').textContent=
    t(`Origem da sonda no namespace shop. HTTP para checkout · ${checkout}.`,`Probe source in the shop namespace. HTTP to checkout · ${checkout}.`);
   rows.forEach((r,i)=>{
    probePanel.querySelector('[data-node-detail="'+r.name+'"]').innerHTML=`<b>${r.name} ${investigation?'':`<span>${r.healthy?'✓':t('revisar','review')}</span>`}</b>
     <div>${i===0?'client':'checkout'} → ${r.name} <b>${status(r.http)}</b></div>
     <div class="srePods" aria-hidden="true">${Array.from({length:Math.min(10,Math.max(2,r.pods))},(_,i)=>`<i class="${i<r.availablePods?'up':i<r.pods?'down':''}"></i>`).join('')}</div>
     <div>${metricNames.availablePods} <b>${r.availablePods}/${r.pods}</b></div>
     <div>${metricNames.ready} <b>${r.ready}/2</b></div><div>Endpoints <b>${r.endpoints}</b></div>`;
   });
   updateChart();
   el('[data-comparison]').innerHTML=compare(step);
   el('[data-events]').innerHTML=timeline();
   el('[data-event-count]').textContent=run.events.length;
  }
  function stage(){
   clearPartial();
   select.value='';select.disabled=false;
   feedback.textContent=run.phase&&!investigation?t('Checkout recuperado. Um novo alerta chegou no mesmo cluster.','Checkout restored. A new alert arrived in the same cluster.'):'';
   refresh();
  }
  const term=mount(el('.lxTerm'),run.session,{onRun:(line,r)=>refresh(run.observe(line,r)),onSave:()=>refresh(run.sample('save'))});
  if(!investigation)el('[data-inspect]').onclick=()=>{
   term.run('kubectl get deployments,pods -n shop --show-labels');
   term.run('kubectl describe service '+run.steps[run.phase].name+' -n shop');
   term.focus();
  };
  if(dynamic)el('[data-advance]').onclick=()=>refresh(run.advance());
  el('.lxDiagnosis').onsubmit=e=>{
   e.preventDefault();
   if(dynamic&&run.round!==2)return;
   if(!run.verify(select.value)){
    select.disabled=true;
    clearPartial();
    const rows=run.steps[run.phase].last;
    if(investigation){
     feedback.textContent=t('Hipótese registrada.','Hypothesis recorded.');
    }else if(run.isPartial(rows)){
     partialRows=rows;
     feedback.setAttribute('data-partial','');
     feedback.textContent=t('HTTP disponível nos dois serviços. O alerta continua aberto.','HTTP is available on both services. The alert remains open.')+' '+partialFacts(rows);
    }else{
     feedback.textContent=t('Hipótese registrada. Compare os recursos com as metas da missão e verifique o HTTP dos dois serviços.','Hypothesis recorded. Compare resources with the mission targets and check HTTP on both services.');
    }
    refresh(rows);return;
   }
   if(run.phase===2)report();else stage();
  };
  el('[data-end]').onclick=report;
  el('[data-chart-slot]').innerHTML=chartMarkup();
  stage();tick();everySecond(tick);scrollTo(0,0);
  const questions={
   cause:[t('Qual foi a causa técnica?','What was the technical cause?'),causes],
   impact:[t('Qual foi o impacto observado no alerta?','What impact did the alert show?'),{
    checkout:t('O primeiro salto falhou e o segundo respondeu.','The first hop failed and the second responded.'),
    payments:t('Somente o segundo salto falhou.','Only the second hop failed.'),
    source:t('O checkout falhou e a sonda de pagamentos ficou sem origem.','Checkout failed and the payments probe had no source.'),
    both:t('Os dois saltos HTTP falharam.','Both HTTP hops failed.')
   }],
   prevention:[t('Qual verificação avalia diretamente a causa dessa falha?','Which preventive check directly tests the cause?'),{
    scale:t('Valide no pipeline que o Deployment de produção declara duas réplicas.','Validate in CI that the production Deployment declares two replicas.'),
    selector:t('Valide no pipeline que o seletor do Service corresponde aos rótulos do template de Pods.','Validate in CI that the Service selector matches the Pod template labels.'),
    port:t('Teste no pipeline se a porta de destino do Service responde a uma requisição HTTP.','Test in CI that the Service target port responds to an HTTP request.'),
  image:t('Confirme no pipeline que a imagem declarada pode ser baixada.','Verify in CI that the declared image can be pulled.'),
  crash:t('Execute a imagem com o comando declarado e verifique se o processo continua em execução.','Run the image with the declared command and check that the process stays running.'),
  oom:t('Meça a memória sob carga representativa e verifique se o limite comporta o consumo.','Measure memory under representative load and check that the limit accommodates usage.'),
  readiness:t('Valide em teste de integração o caminho e a porta da sonda de readiness.','Validate the readiness probe path and port in an integration test.'),
  policy:t('Teste se as políticas permitem o tráfego de entrada a partir de cada origem esperada.','Test that policies allow ingress from each expected source.'),
  pvc:t('Valide que o PVC referenciado existe e que o Pod o monta em /data.','Validate that the referenced PVC exists and that the Pod mounts it at /data.'),
  dns:t('Monitore as duas réplicas disponíveis do CoreDNS e teste a resolução de nomes de serviços.','Monitor both available CoreDNS replicas and test service name resolution.'),
  combined:t('Valide em conjunto a correspondência dos rótulos e o acesso HTTP pela porta de destino.','Validate both label matching and HTTP access through the target port.')
   }]
  };
  function postmortem(step){
   return `<form data-postmortem>
    <h3>${t('Post-mortem opcional','Optional postmortem')}</h3>
    ${Object.entries(questions).map(([name,[prompt,options]])=>`<fieldset><legend>${prompt}</legend>
     <div class="sreChoices">${Object.entries(name==='impact'&&dynamic&&step.fault==='oom'?{...options,
      risk:t('Os dois saltos responderam no início, com risco de falha sob carga maior.','Both hops initially responded, with a risk of failure under higher load.')
     }:options).map(([key,label])=>`<label><input type="radio" name="${name}" value="${key}" required><span>${label}</span></label>`).join('')}</div>
     </fieldset>`).join('')}
    <div class="lxActs"><button class="pop go" type="submit">${t('Revisar respostas','Review answers')}</button>
     <button class="pop" type="button" data-skip>${t('Pular e ver análise','Skip and view analysis')}</button></div>
    <section data-review hidden tabindex="-1"></section>
   </form>`;
  }
  function bindPostmortem(form,step){
   const panel=form.querySelector('[data-review]');
   function reveal(answers){
    const result=answers?LAB.oncall.review(step,answers):null;
    const evidence=step.initial.map(row=>`${row.name} · HTTP ${status(row.http)} · ${metricNames.ready} ${row.ready}/2 · Endpoints ${row.endpoints}`).join('<br>');
    const dynamicOom=dynamic&&step.fault==='oom';
    const dynamicPolicy=dynamic&&step.fault==='policy';
    const lesson=dynamicOom?
     t('O checkout respondeu sob carga inicial. O pico previsto de 24 MiB supera o limite inicial de 10 MiB.','Checkout responded under initial load. The expected peak of 24 MiB exceeds the initial 10 MiB limit.'):
     dynamicPolicy?
      t('A política block-payments bloqueia a entrada. A exceção da rodada 1 expira na rodada 2. Confira se o acesso continua funcionando.','The block-payments policy blocks ingress. The round 1 exception expires in round 2. Check that access still works.'):
      lessons[step.fault].replaceAll('NAME',step.name);
    const finding={
     cause:`${t('Causa confirmada','Confirmed cause')} · ${causes[step.fault]}`,
     impact:[evidence,dynamicOom||dynamicPolicy?lesson:''].filter(Boolean).join('<br>'),
     prevention:questions.prevention[1][step.fault]
    };
    panel.innerHTML=`<h4>${t('Análise do alerta','Alert analysis')}</h4>
     <ul>${Object.entries(questions).map(([name,[prompt]])=>`<li><b>${prompt}</b>
      ${result?` ${result[name]?t('Correto','Correct'):t('Revise sua resposta','Review your answer')}`:''}<br>${finding[name]}</li>`).join('')}</ul>
     <p>${t('Hipótese original','Original hypothesis')} · ${causes[step.answer]||'—'} ${step.answer?(step.answer===step.fault?'✓':'✗'):''} · ${step.checks} ${t('verificações','checks')}</p>
     ${dynamicOom||dynamicPolicy?'':`<p>${lesson}</p>`}
     ${plan?.focus===step.fault?`<p><b>${adaptiveLabel} · ${causes[plan.focus]}</b><br>${adaptiveReasons[plan.reason][1]}</p>`:''}`;
    const guide=document.createElement('details');
    guide.dataset.reference='';
    guide.innerHTML=`<summary>${t('Ver um caminho possível','Show one possible approach')} · ${step.name}</summary>`;
    guide.ontoggle=()=>{
     if(!guide.open||guide.querySelector('ol'))return;
     const labels=[t('Investigar','Investigate'),t('Corrigir','Repair'),t('Confirmar','Confirm')];
     const steps=LAB.oncall.reference(step.fault,LANG);
     if(dynamicOom){
      steps[0]=t('Compare o limite de memória com a demanda de cada rodada. Procure OOMKilled se houver reinícios.','Compare the memory limit with demand each round. Look for OOMKilled if containers restarted.');
      steps[1]=t('Ajuste o limite de memória para suportar o pico de 24 MiB no checkout.','Adjust the memory limit to support the 24 MiB checkout peak.');
     }
     if(dynamicOom||dynamicPolicy){
      steps[2]=t('Avance até a rodada 2 e confirme duas réplicas disponíveis e os dois saltos HTTP.','Advance to round 2 and confirm two available replicas and both HTTP hops.');
     }
     const list=document.createElement('ol');
     steps.forEach((text,i)=>{
      const item=document.createElement('li'),label=document.createElement('b');
      label.textContent=labels[i];
      item.append(label,' · '+text);
      list.append(item);
     });
     const prompt=document.createElement('p');
     prompt.textContent=t('Que leituras sustentam a sua estratégia? Outras sequências também podem funcionar.','Which readings support your approach? Other sequences may work too.');
     guide.append(list,prompt);
    };
    panel.append(guide);
    panel.hidden=false;
    panel.focus();
   }
   form.onchange=()=>{panel.hidden=true;panel.replaceChildren()};
   form.onsubmit=e=>{
    e.preventDefault();
    if(form.reportValidity())reveal(Object.fromEntries(new FormData(form)));
   };
   form.querySelector('[data-skip]').onclick=()=>reveal(null);
  }
  function report(){
   if(reported)return;
   reported=true;
   close();
   const seconds=run.elapsed(),complete=run.phase===2;
   const points=run.steps.reduce((n,s)=>n+(s.answer===s.fault)+(s.at!==null)+(s.protected&&s.at!==null),0);
   const comparison=complete&&!dynamic?saveComparison({at:Date.now(),seed,timed,seconds,points,hits:run.steps.map(s=>s.answer===s.fault),
    ...(plan?{adaptive:true}:{}),...(investigation?{investigation:true}:{})}):'';
   c.innerHTML=`<section class="lx lxReport"><section class="card">${head(t('Relatório do plantão','Shift report'),code,back)}
    <p class="lxScore ${complete?'ok':'no'}"><b>${points}/6</b> ${complete?t('Fluxo recuperado','Flow restored'):t('Plantão incompleto','Incomplete shift')}</p>
    <p>${clock(seconds)} ${timed?'· '+t('Meta de 10 minutos','10-minute target'):''}</p>
    <p>${t('Um ponto por diagnóstico correto, um por recuperação e um por recuperar sem degradar o outro serviço.','One point for a correct diagnosis, one for recovery and one for recovery without degrading the other service.')}</p>
    ${plan?`<p data-adaptive-reason>${adaptiveReasons[plan.reason][0]}</p>`:''}
    ${comparison}
    <h2>${t('Revisão guiada','Guided review')}</h2>
    <p>${t('Percorra os marcos ou use o controle para ver cada evento. A revisão não executa comandos.','Jump between milestones or use the slider to inspect each event. Reviewing events does not run commands.')}</p>
    ${chartMarkup(true)}
    ${run.steps.filter(s=>s.started!==undefined).map(s=>`<h2>${s.name} · ${s.at===null?t('pendente','pending'):clock(s.at)}</h2>
     <ol class="sreEvents"><li><time>${clock(s.started)}</time> ${eventNames.alert}</li>
     ${s.partial?`<li><time>${clock(s.partial.at)}</time> ${t('Primeira verificação parcial','First partial check')}</li>`:''}
     <li><time>${clock(s.at??seconds)}</time> ${s.at===null?t('Pendente no encerramento','Pending at shift end'):eventNames.recovered}</li></ol>
     ${compare(s)}
     ${s.partial?`<p data-partial><time>${clock(s.partial.at)}</time> · ${t('Na primeira verificação parcial, o HTTP respondeu nos dois serviços.','At the first partial check, both services responded over HTTP.')} ${partialFacts(s.partial.rows)}</p>`:''}
     <p>${s.protected?t('Outro serviço preservado.','Other service preserved.'):t('O outro serviço também sofreu degradação durante a intervenção.','The other service was also degraded during intervention.')}</p>
     ${postmortem(s)}`).join('')}
    <h2>${t('Histórico do plantão','Shift history')}</h2><ol class="sreEvents">${timeline(true)}</ol>
    <div class="lxActs"><button class="pop go" data-retry>${t('Repetir cenário','Replay scenario')}</button><button class="pop" data-new>${dynamic?t('Novo plantão normal','New normal shift'):t('Novo plantão','New shift')}</button></div></section></section>`;
   el('[data-retry]').onclick=()=>begin(seed,timed,investigation,plan,dynamic);
   el('[data-new]').onclick=()=>plan?beginAdaptive(seed,timed,investigation):begin(LAB.oncall.draw(dynamic?read(key):seed),timed,investigation);
   const reportHeading=el('h1');
   if(reportHeading){
    reportHeading.tabIndex=-1;
    reportHeading.focus({preventScroll:true});
   }
   updateChart(true);
   c.querySelectorAll('[data-postmortem]').forEach((form,i)=>bindPostmortem(form,run.steps[i]));
   scrollTo(0,0);
  }
 }
};
