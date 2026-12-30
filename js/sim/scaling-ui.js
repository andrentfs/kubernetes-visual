(function(){
  'use strict';
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const {step,durations,create}=window.K8SScaling;
  const sessions=new Map();
  let minutes=durations[0];
  let timer,lesson='escala-1';
  const close=()=>{clearInterval(timer);timer=null;};
  // O diagrama das lições é um só: aqui ele é emprestado, como no laboratório de incidentes, e devolvido em leave().
  let home;
  function borrow(box){
    const viewer=$('#svw');
    if(!home)home={parent:viewer.parentNode,next:viewer.nextSibling,label:$('#sv').getAttribute('aria-label')};
    box.prepend(viewer);
  }
  function leave(){
    close();
    if(!home)return;
    home.parent.insertBefore($('#svw'),home.next);
    $('#sv').setAttribute('aria-label',home.label);
    home=null;
  }
  /** Desenha o estado atual: usuários → Ingress → Service → pods nos nodes (ou RabbitMQ → consumidores).
      Cabem três nodes e seis pods por node; o resto vira contagem, e a lista abaixo mostra tudo. */
  function diagram(s,before){
    const queue=s.mode==='queue',total=s.nodes.length,shown=Math.min(3,total),mid=1.7+7.6*(shown-1);
    const more=total>3?total-2:0,entities=[],edges=[];
    const blocked=!queue&&(s.route!=='open'||!s.ready),zero=t('0 destinos','0 endpoints');
    for(let i=0;i<shown;i++){
      const rest=more&&i===2,count=rest?s.placement.slice(2).reduce((a,b)=>a+b,0):s.placement[i];
      entities.push(node(i,{lb:rest?'+'+more+' nodes':'node-'+(i+1),st:before&&i>=before.nodes.length?'new':''}));
      const fit=count>6?5:count,old=before?.placement[i]??0;
      for(let k=0;k<fit;k++){
        const id='sp'+i+'-'+k,kind=s.route==='probe'?'plain':before&&k>=old?'new':queue?'v2':'web';
        entities.push(pod(id,i,k,kind,queue?'worker':'web',{ic:queue?'loop':'web'}));
        if(!blocked||s.route==='port')edges.push(['sv',id,1,blocked?'bad':'req']);
      }
      if(count>fit)entities.push(pod('sp'+i+'-more',i,5,'other','+'+(count-fit)));
    }
    if(queue)entities.push(blk('sv',...at(mid,-9),'violet','RabbitMQ',{ic:'box',b:[s.queue+t(' na fila',' queued'),s.queue?'':'ok']}));
    else{
      entities.push(users(Math.min(9,Math.max(1,Math.ceil(s.rps/100))),...at(mid-12,-9)),
        blk('ing',...at(mid,-9),'yellow','Ingress',{ic:'globe',b:s.route==='ingress'?['404','bad']:null}),
        blk('sv',...at(mid+12,-9),'orange','Service',{ic:'svc',b:blocked&&s.route!=='ingress'&&s.route!=='port'?[zero,'bad']:s.route==='port'?[':'+(s.targetPort??8080),'bad']:null}));
      if(s.rps)edges.unshift(['u','ing',2,s.route==='ingress'?'bad':'req'],...(s.route==='ingress'?[]:[['ing','sv',2,blocked&&s.route!=='port'?'bad':'req']]));
      else edges.length=0;
    }
    if(s.pending)entities.push(pod('sp-wait',0,0,'pend',queue?'worker':'web',{b:[s.pending+' Pending','bad']}));
    const wait=entities.find(e=>e.id==='sp-wait');
    if(wait)[wait.x,wait.y,wait.z]=[...at(mid+(queue?12:23),-9),0];
    paint({e:entities,f:edges},false,true);
    $('#sv').setAttribute('aria-label',t('Diagrama','Diagram')+` · ${total} nodes · ${s.ready}/${s.desired} pods`+(s.pending?` · ${s.pending} Pending`:''));
  }
  const time=sec=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  const percent=n=>n===null?'—':Math.round(n*10)/10+'%';

  const money=cents=>'US$ '+(cents/100).toFixed(2);
  function incident(s){
    const rate=window.K8SScaling.rate(s.nodes);
    if(s.route!=='open'||!s.ready)return ['alert',t('Tráfego interrompido. Confira a rota e a prontidão antes de ampliar o cluster.','Traffic interrupted. Check routing and readiness before scaling.')];
    if(!s.metrics)return ['alert',t('Sem métricas de CPU. Recupere a observabilidade.','No CPU metrics. Restore observability.')];
    if(s.complete)return ['ok',t('Plantão concluído. Pico atendido, HPA ativo e apenas um node.','Shift complete. Spike handled, HPA active and one node left.')];
    if(s.pending)return ['warn',s.policy==='fixed'
      ?t('Pods sem espaço. O node fixo não comporta todas as réplicas.','Pods cannot fit on the fixed node.')
      :t(`${s.pending} pods aguardam ${s.provision.length} novo(s) node(s). Avance 15 s.`,`${s.pending} pods await ${s.provision.length} new node(s). Advance 15 s.`)];
    if(s.oncall&&s.rps===60&&s.recovered)return ['warn',s.pinned!=null
      ?t('Carga normal. Reative o HPA para liberar capacidade.','Traffic normal. Resume HPA to release capacity.')
      :t('Carga normal. Acompanhe a estabilização até restarem 2 pods e 1 node.','Traffic normal. Follow stabilization until 2 pods and 1 node remain.')];
    if(s.cpu>s.target){
      const need=Math.ceil(s.demand*100/(s.request*s.target));
      const why=s.pinned!=null?t('Réplicas fixas.','Fixed replicas.'):need>s.max
        ?t(`HPA limitado a ${s.max}. Sem pods pendentes, não há pedido de node.`,`HPA capped at ${s.max}. No pending pods to trigger provisioning.`)
        :t('Verifique a tolerância e a capacidade.','Check tolerance and capacity.');
      return ['alert',t(`CPU ${percent(s.cpu)} · meta ${s.target}%. ${need} pods necessários. `,`CPU ${percent(s.cpu)} · target ${s.target}%. Need ${need} pods. `)+why];
    }
    if(s.oncall&&rate>60)return ['alert',t('CPU dentro da meta, mas o custo supera o orçamento. Reduza a capacidade ociosa.','CPU on target, but over budget. Reduce idle capacity.')];
    if(s.oncall)return ['ok',t('Pico sob controle. Encerre o pico e recupere o custo inicial do serviço.','Spike under control. End the spike and restore baseline cost.')];
    if(s.cpu>=s.target*0.9&&s.ready===s.max)return ['warn',t('Atenção. Pouca margem no limite do HPA.','Warning. Little headroom at the HPA limit.')];
    return ['ok',t('CPU dentro da meta.','CPU within target.')];
  }
  function explain(s){
    const reasons={
      pinned:t('Controle manual. As réplicas permanecem fixas até reativar o HPA.','Manual control. Replicas stay fixed until HPA resumes.'),
      start:t('Escolha um cenário abaixo ou altere os controles.','Choose a scenario or adjust the controls.'),
      manual:!s.desired?t('Zero réplicas. Reative o Deployment.','Zero replicas. Reactivate the Deployment.'):t('Réplicas aplicadas. O HPA reavalia a carga no próximo ciclo.','Replicas applied. HPA checks load next cycle.'),
      unready:t('A verificação falhou. Corrija a rota para obter pods prontos.','The probe failed. Fix the route to restore ready pods.'),
      inactive:t('Zero réplicas. Reative o Deployment para obter métricas de CPU.','Zero replicas. Reactivate the Deployment to obtain CPU metrics.'),
      missing:t('Sem métricas. O controlador mantém a última configuração.','No metrics. The controller keeps the last configuration.'),
      up:t('A demanda subiu. O HPA pediu mais réplicas.','Demand increased. HPA requested more replicas.'),
      down:t('A janela permite remover réplicas.','The window allows scale-down.'),
      limit:t('A recomendação ultrapassa o máximo configurado.','The recommendation exceeds the configured maximum.'),
      hold:t('A janela de estabilização ainda protege as réplicas.','The stabilization window still protects replicas.'),
      steady:t('O número desejado de réplicas permanece estável.','The desired replica count stays steady.'),
      vertical:t('Dois pods fixos. O VPA ajusta os pedidos de CPU e memória.','Two fixed pods. VPA adjusts CPU and memory requests.'),
      wake:t('KEDA ativa o primeiro consumidor.','KEDA activates the first consumer.'),
      drain:t('A fila define a recomendação de consumidores.','Queue length determines the consumer recommendation.'),
      cool:t('Fila vazia. O último consumidor aguarda o fim da janela de 30 s.','Empty queue. The last consumer waits for the 30 s cooldown.'),
      empty:t('Fila vazia. Nenhum consumidor ativo.','Empty queue. No active consumers.')
    };
    const formula=s.mode==='hpa'&&s.raw!=null
      ?`⌈${s.measured} × ${percent(s.sample)} / ${s.target}%⌉ = ${s.raw} → ${s.desired}`:'';
    const pending=s.pending?(s.policy==='fixed'
      ?t('Sem espaço. Habilite o provisionamento de nodes.','No room. Enable node provisioning.')
      :t('No próximo ciclo chegam nodes de ','Nodes arriving next cycle: ')+s.provision.join('m + ')+'m.'):'';
    return `${formula?`<code>${formula}</code>`:''}${reasons[s.reason]} ${pending}`;
  }

  function chart(s){
    const samples=s.series;
    const peak=Math.max(100,...samples.map(row=>row.cpu||0));
    const x=i=>12+476*i/Math.max(1,samples.length-1);
    const y=n=>99-84*n/peak;
    const cpu=s.mode==='hpa'?`<div class="sc-key">CPU · ${t('uso','usage')} / ┄ ${t('meta','target')} · 0–${percent(peak)}</div>
      <svg viewBox="0 0 500 110" role="img" aria-label="CPU">
       <path d="M12 99H488"/>
       <polyline class="sc-desired" points="${samples.map((r,i)=>x(i)+','+y(r.target)).join(' ')}"/>
       ${samples.map((r,i)=>r.cpu===null?`<text x="${x(i)}" y="95">?</text>`:
          `<circle cx="${x(i)}" cy="${y(r.cpu)}" r="2.5"/>`+
          (i&&samples[i-1].cpu!==null?`<polyline class="sc-use" points="${x(i-1)},${y(samples[i-1].cpu)} ${x(i)},${y(r.cpu)}"/>`:'')).join('')}
      </svg>`:'';
    const metric=s.mode==='queue'?'queue':'request';
    const top=Math.max(1,...samples.map(row=>row[metric]));
    const extra=cpu||`<div class="sc-key">${metric==='queue'?t('Fila','Queue'):'CPU / pod'} · 0–${top}${metric==='queue'?'':'m'}</div>
      <svg viewBox="0 0 500 110" role="img" aria-label="${metric==='queue'?'RabbitMQ':'CPU'}">
        <path d="M12 99H488"/>
        <polyline class="sc-use" points="${samples.map((r,i)=>x(i)+','+(99-84*r[metric]/top)).join(' ')}"/>
        <circle cx="${x(samples.length-1)}" cy="${99-84*s[metric]/top}" r="3"/>
      </svg>`;
    const ceiling=Math.max(12,...samples.map(row=>Math.ceil(row.desired/3)*3));
    const scale=84/ceiling;
    const point=(i,v)=>`${12+476*i/Math.max(1,samples.length-1)},${99-scale*v}`;
    const line=key=>`<polyline class="sc-${key}" points="${samples.map((row,i)=>point(i,row[key])).join(' ')}"/><circle class="sc-${key}" cx="${samples.length===1?12:488}" cy="${99-scale*s[key]}" r="3"/>`;
    return `<svg viewBox="0 0 500 112" role="img" aria-label="${t('Réplicas desejadas e prontas','Desired and ready replicas')}">
      ${[0,ceiling/3,2*ceiling/3,ceiling].map(n=>`<path d="M12 ${99-n*scale}H488"/><text y="${102-n*scale}">${n}</text>`).join('')}
      ${line('ready')}${line('desired')}</svg>${extra}<div class="sc-axis"><small>0:00</small><small>${time(samples.at(-1).t)}</small></div>`;
  }

  let activeCase='01';
  const variants=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'))
    .concat(Array.from({length:9},(_,i)=>'12/'+(i+1)));
  function open(mode='hpa',requested='01'){
    const variant=variants.find(id=>id===requested)||'01';
    close();
    const root=document.querySelector('#cert');
    const find=selector=>root.querySelector(selector);
    if(/^[a-z]+-\d+$/.test(window._lastLesson))lesson=window._lastLesson;
    if(mode==='drill')activeCase=variant;
    const key=mode==='drill'?mode+variant:mode;
    if(!sessions.has(key))sessions.set(key,create(mode,variant));
    let model=sessions.get(key);
    model.duration(minutes);
    const drill=mode==='drill',queue=mode==='queue',oncall=mode==='oncall'||drill,hpa=mode==='hpa'||oncall;
    const scenario=drill?model.sim.get().state.scenario:null;
    const budget=money(scenario?.budget??60);
    const goal=scenario?.at?t(`Ambiente 12 · Semente ${scenario.seed} · Observe o serviço e responda ao alerta. CPU até 80% e teto de US$ 0,60/h.`,
      `Environment 12 · Seed ${scenario.seed} · Monitor the service and respond to the alert. CPU up to 80% and US$ 0.60/h.`):drill?t(`Ambiente ${variant} · Sustente ${scenario.peak} req/s com CPU até 80% e teto de ${budget.replace('.',',')}/h. Verifique as compras durante e após o pico.`,
      `Environment ${variant} · Sustain ${scenario.peak} req/s at up to 80% CPU and ${budget}/h. Verify checkout during and after the spike.`):'';
    const field=(id,title,options)=>`<label>${title}<select data-setting="${id}">${options.map(([v,name])=>`<option value="${v}">${name}</option>`).join('')}</select></label>`;
    const choices=(id,title,values,unit='')=>field(id,title,values.map(v=>[v,v+unit]));
    document.title='Autoscaling · Kubernetes Visual';
    root.innerHTML=`<article class="yaml-lab scaling">
      ${(([href,label])=>`<a href="${href}">← ${label}</a>`)(window.labExit('#'+lesson,t('Voltar à lição','Back to lesson')))} · <a href="#sim/yaml">${t('Editar YAML','Edit YAML')}</a>
      <h1>Playground · Autoscaling</h1>
      <nav class="yaml-actions">${[['hpa','HPA · Pods'],['oncall',t('Treino SRE','SRE practice')],['drill',t('Plantão SRE','SRE on call')],['vpa','VPA · CPU / RAM'],['queue','KEDA · RabbitMQ']].map(([id,label])=>
        `<a href="#sim/${id==='drill'?'oncall/'+activeCase:'scaling'+(id==='hpa'?'':'/'+id)}" ${mode===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
      ${drill?`<details class="sc-help"><summary>${t('Prévias · fora do sorteio','Previews · outside the random draw')}</summary>
        <div class="yaml-actions"><a href="#sim/oncall/08">08 · ${t('Duas zonas','Two zones')}</a>
        <a href="#sim/oncall/09">09 · ${t('Orçamento restrito','Tight budget')}</a>
        <a href="#sim/oncall/10">10 · ${t('Falha em cadeia','Cascading failure')}</a>
        <a href="#sim/oncall/11">11 · ${t('Pods sem destino','Unscheduled pods')}</a>
        <a href="#sim/oncall/12">12 · ${t('Campanha surpresa','Surprise campaign')}</a></div>
      </details>`:''}
      ${scenario?.at?`<div class="yaml-actions"><button id="shift-start">${t('Iniciar monitoramento','Start monitoring')}</button>
        <a href="#sim/oncall/12/${scenario.seed%9+1}">${t('Outra variante','Another variant')} →</a></div>`:''}
      <p>${drill?goal:oncall?t('Plantão SRE · Mantenha 900 req/s com CPU de até 80% e custo de até US$ 0,60/h. Depois do pico, volte a 2 pods e 1 node com o HPA ativo.','SRE on call · Sustain 900 req/s at up to 80% CPU and US$ 0.60/h. After the spike, restore 2 pods and 1 node with HPA active.'):queue?t('Adicione 100 mensagens. Acompanhe os consumidores até a fila esvaziar e a escala voltar a zero.','Add 100 messages. Watch consumers drain the queue and scale back to zero.')
        :hpa?t('Gere um pico de tráfego. Veja quais pods aguardam espaço e avance 15 s para observar os novos nodes.','Trigger a traffic spike. Find the pods waiting for capacity and advance 15 s to see new nodes.')
        :t('Gere um pico e compare os recursos pedidos por pod. O número de réplicas fica fixo.','Trigger a spike and compare resource requests per pod. The replica count stays fixed.')}</p>
      <div class="sc-layout">
        <section class="card sc-controls">
          <label>${t('Duração da simulação','Simulation duration')}
            <select id="sc-duration">${durations.map(n=>`<option value="${n}" ${n===minutes?'selected':''}>${n} min</option>`).join('')}</select>
          </label>
          ${drill?'<div id="shift-channel"></div>':oncall?`<h2>${t('Incidente · tráfego elevado','Incident · traffic spike')}</h2><p>${t('A loja está recebendo 900 req/s. A meta e o tráfego são fixos durante o pico. Você decide como dimensionar os pods e os nodes.','The store receives 900 req/s. Target and load stay fixed during the spike. Decide how to scale pods and nodes.')}</p>`:`
          <h2>${queue?'RabbitMQ':t('Tráfego de entrada','Incoming traffic')}</h2>
          <div class="yaml-actions">
          ${queue?'<button data-add="100">+100</button><button data-add="20">+20</button>':
            `<button data-load="300">${t('Pico','Spike')} · 300</button><button data-load="900">${t('Pico','Spike')} · 900</button><button data-load="30">${t('Baixa','Low')} · 30</button>`}
          </div>
          ${queue?choices('batch',t('Mensagens por consumidor','Messages per consumer'),[5,10,20]):
            `<label>${t('Requisições por segundo','Requests per second')} <output id="sc-rate"></output>
              <input type="range" min="0" max="900" step="10" data-setting="rps"></label>`}
          `}
          ${queue||oncall?'':field('route',t('Caminho HTTP','HTTP path'),[['open','Ingress → Service → web'],['ingress','Ingress · 404'],['service','Service · 0 endpoints'],['port','targetPort · 8080'],['probe','Readiness · 404']])}
          ${hpa&&!oncall?`<div class="yaml-actions"><button id="sc-restore" hidden>${t('Reativar 2 pods','Reactivate 2 pods')}</button>
          ${window.YAMLUI?`<button id="sc-yaml">${t('Usar réplicas e rota do YAML','Use YAML replicas and route')}</button>`:''}</div>`:''}
          ${hpa&&!oncall?choices('target',t('Meta de CPU','CPU target'),[40,60,80],'%')+
            choices('min',t('Mínimo de pods','Minimum pods'),[1,2,3,4])+
            choices('window',t('Estabilização na redução','Scale-down stabilization'),[0,30,60,120,300],' s'):''}
          ${queue?choices('max',t('Máximo de pods','Maximum pods'),[4,6,8,10,12]):''}
          ${field('policy',t('Capacidade','Capacity'),[['fixed',t('Um node fixo','One fixed node')],['ca','Cluster Autoscaler'],['karpenter','Karpenter']])}
          ${queue?'':`<label class="sc-check"><input type="checkbox" data-setting="metrics"> ${t('Métricas disponíveis','Metrics available')}</label>`}
          <small>${t('Cada ajuste avança 15 s. Editar no passado cria uma nova sequência.','Each change advances 15 s. Editing in the past creates a new sequence.')}</small>
        </section>
        <section class="card sc-board">
          <div class="sc-flow"></div>
          <div id="scDiagram"><button type="button" id="sc-motion"></button></div>
          <div class="sc-metrics"></div>
          ${hpa?`<section class="sc-sre">
            <strong id="sc-alert" role="status"></strong>
            <div class="sc-cost"></div>
            <div class="sc-choice">
              <label>${t('Estratégia','Strategy')}<select id="sc-strategy"><option value="auto">${t('Limite do HPA','HPA maximum')}</option><option value="manual">${t('Réplicas manuais','Manual replicas')}</option></select></label>
              <label>Pods<input id="sc-count" type="number" min="1" max="48" step="1" required></label>
              <button id="sc-apply">${t('Aplicar','Apply')}</button>
            </div>
            <div id="sc-estimate" aria-live="polite"></div>
            <small>${t('Preços fictícios por hora · 1000m US$ 0,10 · 2000m US$ 0,18','Fictional hourly prices · 1000m US$ 0.10 · 2000m US$ 0.18')}</small>
            <div class="yaml-actions"><button id="sc-resume" hidden>${t('Reativar HPA','Resume HPA')}</button>
            <button id="sc-shrink" hidden>${t('Trocar último node por 1000m · −US$ 0,08/h','Resize last node to 1000m · −US$ 0.08/h')}</button>
            <button id="sc-normal"  hidden>${t('Encerrar pico · 60 req/s','End spike · 60 req/s')}</button></div>
          </section>`:''}
          <div class="yaml-nodes"></div>
          <div class="yaml-pending"></div>
          <p class="sc-why" role="status"></p>
          <div class="yaml-actions">
            <button id="sc-play"></button><button id="sc-back">−15 s</button><button id="sc-next">+15 s</button>
            <button id="sc-reset">${t('Reiniciar','Reset')}</button><b id="sc-time"></b>
          </div>
          <div class="sc-key">${t('┄ Desejados   ━ Prontos','┄ Desired   ━ Ready')}</div>
          <div class="sc-chart"></div>
          <label>${t('Voltar no tempo','Rewind')}<input id="sc-seek" type="range" min="0" max="${minutes*60}" step="${step}"></label>
        </section>
      </div>
      <details class="card sc-help"><summary>${t('Como funciona a simulação','How this simulation works')}</summary>
        ${drill?`<p>${t('O relógio pausa ao receber mensagens. O canal é fictício e funciona só nesta aba. As compras e o p95 são estimativas didáticas baseadas na carga. A compra de teste confere quatro amostras consecutivas.','The clock pauses on messages. The fictional channel is local to this tab. Purchase success and p95 are teaching estimates based on load. The checkout test checks four consecutive samples.')}</p>`:''}
        <p>${drill?goal:oncall?t('Plantão SRE · Mantenha 900 req/s com CPU de até 80% e custo de até US$ 0,60/h. Depois do pico, volte a 2 pods e 1 node com o HPA ativo.','SRE on call · Sustain 900 req/s at up to 80% CPU and US$ 0.60/h. After the spike, restore 2 pods and 1 node with HPA active.'):queue?t('KEDA ativa de zero para um. Depois usamos o tamanho da fila dividido pela meta, arredondado para cima. Cada consumidor pronto retira até 5 mensagens por ciclo.','KEDA activates from zero to one. Then we divide queue length by the target and round up. Each ready consumer takes up to 5 messages per cycle.')
          :hpa?t('Cada req/s exige 5m de CPU. Cada pod pede 250m. A fórmula usa a utilização dos pods prontos antes da mudança, com tolerância de 10%. A CPU do painel mostra o resultado depois do agendamento. A redução respeita a maior recomendação recente.','Each req/s requires 5m CPU. Each pod requests 250m. The formula uses ready pods before scaling, with 10% tolerance. The CPU panel shows utilization after scheduling. Scale-down respects the highest recent recommendation.')
          :t('Exemplo de VPA com aplicação imediata. Usamos 20% de margem, CPU de 100m a 1000m e memória estimada de 64 Mi mais 1 Mi por req/s por pod.','Example VPA with immediate updates. We use 20% headroom, CPU from 100m to 1000m and estimated memory of 64 Mi plus 1 Mi per req/s per pod.')}</p>
        <p>${scenario?.ramRequest?t('Cada node oferece 1024 Mi por 1000m de CPU. O agendamento considera os pedidos de ambos os recursos. A CPU do painel indica uso em relação ao pedido.','Each node provides 1024 Mi per 1000m CPU. Scheduling considers both requests. Dashboard CPU shows usage relative to requests.'):t('Modelo didático. O agendamento considera apenas pedidos de CPU. O grupo do Cluster Autoscaler usa nodes de 1000m. Karpenter pode escolher 2000m. Nodes extras vazios saem após dois ciclos. Mudar para capacidade fixa remove os extras. Tempos, tamanhos e políticas são ilustrativos.','Teaching model. Scheduling uses CPU requests only. The Cluster Autoscaler group uses 1000m nodes. Karpenter can choose 2000m. Empty extra nodes leave after two cycles. Fixed capacity removes extra nodes. Timing, sizes and policies are illustrative.')}</p>
      </details></article>`;
    borrow(find('#scDiagram'));
    let drawn=null;
    const motion=find('#sc-motion'),motionLabel=()=>{motion.textContent=(paused?'▶ ':'Ⅱ ')+(paused?t('Animar','Animate'):t('Pausar animação','Pause animation'))};
    motion.onclick=()=>{$('#pause').click();motionLabel()};
    motionLabel();
    const controls=root.querySelectorAll('[data-setting]');
    const count=find('#sc-count'),strategy=find('#sc-strategy');
    const showShift=drill?window.SREShift.mount(root,edit,scenario,()=>{
      const next=window.SREShift.next(variant);
      sessions.delete('drill'+next);
      location.hash='sim/oncall/'+next;
    }):null;
    let drafting=false;
    function decision(){
      const n=count.valueAsNumber;
      return strategy.value==='manual'?{pinned:n}:{max:n,pinned:null};
    }
    function estimate(){
      const {state:s,done}=model.sim.get();
      const manual=strategy.value==='manual';
      count.min=manual?1:s.min;
      const valid=count.validity.valid;
      find('#sc-apply').disabled=!valid||done;
      const output=find('#sc-estimate');
      if(!valid){
        output.textContent=t(`Escolha um inteiro de ${count.min} a 48.`,`Enter a whole number from ${count.min} to 48.`);
        return;
      }
      const plan=model.preview(decision());
      const projected=plan.rate;
      const delta=projected-window.K8SScaling.rate(s.nodes);
      output.classList.toggle('over',!!s.oncall&&projected>plan.limit);
      output.textContent=t('Previsão','Forecast')+` · ${plan.pods} pods · ${plan.nodes} nodes · ${money(projected)}/h (${delta<0?'−':'+'}${money(Math.abs(delta))}/h)`+
        ((s.policy==='fixed'||s.zone==='B')&&plan.pending?` · ${plan.pending} Pending`:'')+
        (s.oncall&&projected>plan.limit?t(' · acima do orçamento',' · over budget'):'')+
        (manual?t(' · pausa o HPA',' · pauses HPA'):'');
    }
    if(drill){
      find('#sc-reset').textContent=t('Repetir ambiente','Retry environment');
      find('.sc-help p:nth-of-type(2)').textContent=t('Após o pico, restaure o HPA, dois pods e um node.','After peak traffic, restore HPA, two pods and one node.');
    }
    if(hpa){
      count.oninput=strategy.onchange=()=>{close();drafting=true;draw();};
      find('#sc-apply').onclick=()=>{if(count.validity.valid)edit(decision());};
      find('#sc-resume').onclick=()=>edit({pinned:null});
      find('#sc-shrink').onclick=()=>edit({consolidate:true});
      find('#sc-normal').onclick=()=>edit({rps:60});
    }
    function draw(){
      const current=model.sim.get();
      if(current.state.shift?.closed&&current.t>current.state.shift.end)model.sim.seek(current.state.shift.end);
      const {state:s,t:now,done:expired}=current.state.shift?.closed?model.sim.get():current;
      const done=expired||s.shift?.closed===true;
      if(done)close();
      for(const el of controls){
        const value=s[el.dataset.setting];
        if(el.type==='checkbox')el.checked=value;
        else el.value=value;
      }
      for(const el of root.querySelectorAll('.sc-controls button,[data-setting],#sc-next,#sc-play'))el.disabled=done;
      if(hpa&&!oncall)find('#sc-restore').hidden=s.desired!==0;
      if(!queue&&!oncall)find('#sc-rate').textContent=s.rps;
      find('#sc-back').disabled=now===0;
      find('#sc-time').textContent=time(now)+' / '+time(minutes*60);
      find('#sc-play').textContent=timer?t('Ⅱ Pausar','Ⅱ Pause'):t('▶ Rodar','▶ Play');
      find('#sc-seek').value=now;
      find('.sc-flow').classList.toggle('sc-blocked',!queue&&(s.route!=='open'||!s.ready));
      find('.sc-flow').textContent=queue?`RabbitMQ · ${s.observed} → ${s.queue} · −${s.processed}`:
        s.route==='ingress'?`${s.rps} req/s → Ingress × 404 → 0 req/s`:
        s.route==='port'?`${s.rps} req/s → targetPort × ${s.targetPort??8080} → 0 req/s`:
        s.route==='probe'?`${s.rps} req/s → Readiness × 404 → 0 req/s`:
        s.route==='service'||!s.ready?`${s.rps} req/s → Service × 0 endpoints → 0 req/s`:
        `${s.rps} req/s → Ingress → Service → ${s.ready} pods`;
      const stats=[[t('Prontos','Ready'),s.ready+'/'+s.desired],queue?[t('Fila','Queue'),s.queue]:
        mode==='vpa'?['CPU / RAM',s.request+'m / '+s.memory+'Mi']:['CPU',percent(s.cpu)],['Nodes',s.nodes.length]];
      find('.sc-metrics').innerHTML=stats.map(([key,v])=>`<div><small>${key}</small><b>${v}</b></div>`).join('');
      if(hpa){
        if(!drill){
          const [level,message]=incident(s);
          find('#sc-alert').dataset.level=level;
          find('#sc-alert').textContent=message;
        }
        find('.sc-cost').textContent=(s.pinned==null?'HPA · max '+s.max:'Manual · '+s.pinned)+' · '+money(window.K8SScaling.rate(s.nodes))+'/h · '+t('Acumulado ','Spent ')+money(s.spend);
        find('#sc-shrink').hidden=!window.K8SScaling.canShrink(s);
        find('#sc-shrink').disabled=done;
        find('#sc-normal').hidden=!oncall||!s.recovered||s.rps!==900;
        find('#sc-resume').hidden=s.pinned==null;
        find('#sc-normal').disabled=find('#sc-resume').disabled=done;
        if(!drafting){
          strategy.value=s.pinned==null?'auto':'manual';
          count.value=s.pinned??s.max;
        }
        estimate();
      }
      diagram(s,drawn);
      drawn={nodes:[...s.nodes],placement:[...s.placement]};
      let id=0;
      find('.yaml-nodes').innerHTML=s.nodes.map((cpu,i)=>{
        const count=s.placement[i],used=count*s.request;
        return `<div><b>node-${i+1}${s.zone?' · '+(i?s.zone:'A'):''}</b><meter min="0" max="${cpu}" value="${used}" aria-label="CPU node-${i+1}"></meter>
          <small>${used}/${cpu}m</small>
          ${s.ramRequest?`<meter min="0" max="${window.K8SScaling.ram(cpu)}" value="${count*s.ramRequest}" aria-label="RAM node-${i+1}"></meter>
          <small>${count*s.ramRequest}/${window.K8SScaling.ram(cpu)} Mi</small>`:''}<div class="sc-pods">${Array.from({length:count},()=>`<span class="${s.route==='probe'?'unready':''}">${queue?'worker':'web'}-${++id} · ${s.request}m</span>`).join('')}</div></div>`;
      }).join('');
      find('.yaml-pending').textContent=s.pending?s.pending+' Pending · '+s.pending*s.request+'m'+(s.ramRequest?' · '+s.pending*s.ramRequest+' Mi':''):'';
      if(!drill)find('.sc-why').innerHTML=(s.route==='open'?'':t('O tráfego não chega aos pods. ','Traffic does not reach the pods. '))+explain(s);
      find('.sc-chart').innerHTML=chart(s);
      if(drill){
        model.guide??={level:'Soft',hints:new Set()};
        showShift(s,done,model.guide);
        if(scenario.at){
          const start=find('#shift-start');
          start.hidden=!s.standby||!!timer;
          start.onclick=()=>find('#sc-play').click();
          for(const el of root.querySelectorAll('#sc-count,#sc-strategy'))el.disabled=done||s.standby;
          if(s.standby)for(const el of root.querySelectorAll('[data-setting],[data-reply],#shift-send,#shift-note,#shift-status,#shift-to,#shift-contact'))el.disabled=true;
        }
        if(done||s.standby)find('#sc-apply').disabled=true;
        find('#sc-seek').max=s.shift.end??minutes*60;
      }
    }
    function edit(patch){
      drafting=false;close();
      if(drill&&!patch.response&&patch.rps==null){
        const key=Object.keys(patch)[0];
        const kind=key==='max'?'scale':key==='pinned'?(patch.pinned==null?'resume':'manual'):key;
        patch.operation={kind,value:patch[key]};
      }
      model.change(patch);draw();
    }
    for(const el of controls){
      el.onchange=()=>{
        const key=el.dataset.setting;
        edit({[key]:el.type==='checkbox'?el.checked:['route','policy'].includes(key)?el.value:Number(el.value)});
      };
      if(el.type==='range')el.oninput=()=>{close();find('#sc-rate').textContent=el.value;};
    }
    if(hpa&&!oncall)find('#sc-restore').onclick=()=>edit({manual:2,pinned:null});
    if(find('#sc-yaml'))find('#sc-yaml').onclick=()=>{
      const {replicas,route}=window.YAMLUI.configuration();
      edit({manual:replicas,route,pinned:null});
    };
    for(const el of root.querySelectorAll('[data-load]'))el.onclick=()=>edit({rps:Number(el.dataset.load)});
    for(const el of root.querySelectorAll('[data-add]'))el.onclick=()=>edit({add:Number(el.dataset.add)});
    find('#sc-back').onclick=()=>{close();model.sim.stepBack();draw();};
    find('#sc-next').onclick=()=>{close();model.sim.stepForward();draw();};
    find('#sc-duration').onchange=e=>{
      close();
      minutes=Number(e.target.value);
      model.duration(minutes);
      find('#sc-seek').max=minutes*60;
      draw();
    };
    find('#sc-reset').onclick=()=>{
      close();drafting=false;
      if(drill)window.SREShift.remember(model.sim.get().state);
      const level=model.guide?.level;
      model=create(mode,variant);
      if(level)model.guide={level,hints:new Set()};
      model.duration(minutes);sessions.set(key,model);draw();
    };
    find('#sc-seek').oninput=e=>{close();model.sim.seek(Number(e.target.value));draw();};
    find('#sc-play').onclick=()=>{
      if(timer)close();
      else timer=setInterval(()=>{
        const count=drill?model.sim.get().state.shift.log.length:0;
        const snapshot=model.sim.stepForward();
        if(drill&&snapshot.state.shift.log.length>count)close();
        draw();
      },1200);
      draw();
    };
    draw();
  }
  window.ScalingUI={open,close:leave};
})();
