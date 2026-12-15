// ADR-033–038. All messages and measurements stay inside the simulator.
(function(){
  'use strict';
  const {rate,step}=window.K8SScaling;
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const clock=sec=>sec==null?'—':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  const usd=cents=>'US$ '+(cents/100).toFixed(3);
  const cases={
    '01':{cause:'capacity',peak:900,pods:12,max:12,nodes:3},
    '02':{cause:'database',peak:360,pods:9,max:20,nodes:3},
    '03':{cause:'telemetry',peak:720,pods:8,max:24,nodes:2},
    '04':{cause:'scheduling',peak:640,pods:16,max:20,nodes:1},
    '05':{cause:'leak',peak:400,pods:10,max:16,nodes:3},
    '06':{cause:'routing',peak:560,pods:4,max:18,nodes:1},
    '07':{cause:'compound',peak:480,pods:6,max:6,nodes:2},
    '08':{cause:'zone',peak:640,pods:16,max:20,nodes:1,zonal:true,preview:true},
    '09':{cause:'capacity',peak:900,pods:12,max:12,nodes:3,budget:40,preview:true},
    '10':{cause:'regional',peak:480,pods:12,max:16,nodes:1,zonal:true,preview:true},
    '11':{cause:'ramCapacity',peak:480,pods:12,max:20,nodes:1,ramRequest:512,preview:true}
  };
  const causes=c=>c.cause==='regional'?['zone','database']:c.cause==='compound'?['capacity','database']:[c.cause];
  const hypotheses=['capacity','telemetry','scheduling','database','leak','routing','zone','ramCapacity'];
  // Shuffle without replacement. Keep the current case out of the next draw.
  let bag=[];
  function next(id){
    bag=bag.filter(key=>key!==id);
    if(!bag.length)bag=Object.keys(cases).filter(key=>!cases[key].preview&&key!==id);
    return bag.splice(Math.floor(Math.random()*bag.length),1)[0];
  }
  function configure(s,id){
    const delayed=/^12(?:\/[1-9])?$/.test(id);
    const seed=delayed?Number(id.split('/')[1]||1):0;
    const c=delayed?{
      seed,version:1,at:30+15*((seed-1)%3),peak:[480,640,720][Math.floor((seed-1)/3)],
      cause:seed%2?'capacity':'telemetry',pods:4,max:seed%2?4:24,nodes:1
    }:cases[id];
    if(c.zonal)s.zone='B';
    if(c.budget)s.limit=c.budget;
    if(c.ramRequest)s.ramRequest=c.ramRequest;
    const ready=Math.min(c.pods,window.K8SScaling.slots(s,1000)*c.nodes);
    const available=c.cause!=='telemetry';
    Object.assign(s,{scenario:{version:1,...c,id},rps:c.peak,delivered:c.peak,demand:c.peak*5,
      desired:c.pods,max:c.max,nodes:Array(c.nodes).fill(1000),metrics:available,
      policy:(c.cause==='scheduling'||c.ramRequest)?'fixed':'karpenter',pool:16,
      measured:ready,sample:available?c.peak*2/ready:null,raw:available?Math.ceil(c.peak/40):null,
      recs:[{t:0,n:c.pods}]});
    if(delayed)Object.assign(s,{standby:true,rps:120,delivered:120,demand:600,metrics:true,sample:60,raw:3});
    if(c.cause==='routing')Object.assign(s,{route:'port',targetPort:8080,delivered:0,demand:0,sample:0,raw:0});
    if(c.cause==='leak')Object.assign(s,{release:'v2',memory:272,ooms:1});
  }
  function beforeSchedule(s,now){
    const d=s.shift;
    if(s.standby&&now===s.scenario.at){
      s.standby=false;
      s.rps=s.scenario.peak;
      s.metrics=s.scenario.cause!=='telemetry';
    }
    if(s.scenario.zonal){
      if(s.response==='reserve'||s.response==='primary'){
        s.zone=s.response==='reserve'?'C':'B';
        d.log.push({at:now,id:s.response});
      }
      // A remains available. The other nodes belong to the selected pool.
      if(s.zone==='B'&&s.rps!==60){
        s.nodes=[1000];s.provision=[];
      }
    }
    if(s.scenario.budget){
      if(d.until&&now>=d.until){
        d.log.push({at:now,id:'expired',value:d.lastRate>s.scenario.budget});
        delete d.until;
      }
      if(s.response==='exception'&&!d.until&&s.rps===s.scenario.peak&&d.inspected){
        d.until=now+180;
        d.log.push({at:now,id:'exception',value:d.until});
      }
      s.limit=d.until?60:s.scenario.budget;
    }
    if(s.scenario.cause==='routing')s.route=s.targetPort===80?'open':'port';
    if(s.scenario.cause!=='leak')return;
    // Model one representative container. A restart buys time but v2 keeps growing.
    if(s.restart||s.release!==s.shift.lastRelease){
      s.shift.stable=0;
      s.shift.checked=false;
      s.shift.verified=false;
      s.shift.notified=[];
      s.shift.lastRelease=s.release;
    }
    if(s.release==='v1'||s.restart||s.memory>=256)s.memory=128;
    else s.memory+=48;
    if(s.memory>=256)s.ooms++;
    delete s.restart;
  }
  function database(s){
    // Each connection can handle six requests/s. Excess competing clients add contention.
    const potential=s.pool*s.ready;
    const requested=Math.min(potential,Math.ceil(s.rps/2));
    const active=Math.min(requested,96);
    const contention=Math.max(0,requested-active);
    const capacity=Math.max(0,active*6-contention*7);
    return {potential,active,contention,capacity};
  }
  const recipients={
    team:['Equipe inteira','Whole team'],
    product:['Mariana · Produto','Mariana · Product'],
    infra:['Ricardo · Infra','Ricardo · Infra']
  };
  const recipient=id=>t(...recipients[id]);
  function sample(s){
    // One checkout per request. Saturation degrades latency before requests fail.
    let load=s.ready?s.demand/(s.ready*s.request):Infinity;
    if(s.route!=='open')load=Infinity;
    if(s.release==='v2'&&s.memory>=256)load=Math.max(load,2);
    if(causes(s.scenario).includes('database')){
      const db=database(s);
      load=Math.max(load,s.rps/db.capacity+db.contention/50);
      if(s.shift?.backlog)load=Math.max(load,1+s.shift.backlog/96);
    }
    const ok=s.route==='open'&&s.ready?Math.min(1,1/Math.max(1,load)):0;
    const latency=Math.round(200+Math.max(0,Math.min(load,2)-0.8)*3700);
    return {ok,latency,good:ok>=0.99&&latency<=500,volume:s.rps*step};
  }
  const serviceOK=s=>sample(s).good;
  function afterSchedule(s){
    if(!causes(s.scenario).includes('database'))return;
    // One interval of spare capacity clears queued retries, even at full pool use.
    const db=database(s),d=s.shift;
    const spare=Math.floor(Math.max(0,db.capacity-s.rps)*step/6);
    d.backlog=Math.min(96,Math.max(0,d.backlog+db.contention-spare));
    d.maxQueue=Math.max(d.maxQueue,d.backlog);
  }
  function start(s){
    s.shift={backlog:0,maxQueue:0,lastLimit:s.limit??60,nodeCount:s.nodes.length,lastRate:rate(s.nodes),log:[{at:0,id:s.standby?'baseline':'page'}],sample:sample(s),stable:0,outside:0,over:0,offered:0,failed:0,
      peak:rate(s.nodes),ack:null,restored:null,wrong:0,checked:false,closed:false,confirmed:[],lastRelease:s.release??null};
  }
  function advance(s,now){
    const d=s.shift,previous=d.sample;
    const log=(id,value)=>d.log.push({at:now,id,value});
    // Count the elapsed interval before sampling the new state.
    d.offered+=previous.volume;
    d.failed+=Math.round(previous.volume*(1-previous.ok));
    if(!previous.good)d.outside+=step;
    if(d.lastRate>d.lastLimit)d.over+=step;
    d.lastLimit=s.limit??60;
    if(d.until&&s.rps===60&&rate(s.nodes)<=s.scenario.budget){
      delete d.until;
      d.lastLimit=s.limit=s.scenario.budget;
      log('released');
    }
    d.lastRate=rate(s.nodes);
    d.peak=Math.max(d.peak,d.lastRate);

    const elapsed=now-(s.scenario.at||0);
    if(s.standby){d.sample=sample(s);return;}
    if(!elapsed)log('page');
    const action=s.response;
    delete s.response;
    if(action==='ack'&&d.ack===null){d.ack=elapsed;log('ack');}
    if(action==='inspect'){
      d.inspected=true;
      log('inspect',s.raw);
      if(s.ramRequest)log('reservations',[s.ready*s.request,s.ready*s.ramRequest]);
      if(s.zone)log('zoneCheck',s.zone);
      if(s.release)log('ram',[s.release,s.memory,s.ooms]);
      if(s.targetPort)log('portCheck',s.targetPort);
      if(causes(s.scenario).includes('database')){
        const {active,contention}=database(s);
        log('dbCheck',[active,contention]);
      }
    }
    if(hypotheses.includes(action)){
      const required=causes(s.scenario);
      const valid=!!d.inspected&&required.includes(action);
      if(valid&&!d.confirmed.includes(action))d.confirmed.push(action);
      d.diagnosed=d.confirmed.length===required.length;
      log(action,valid);
    }
    if(['investigating','monitoring','resolved'].includes(action)){
      const expected=d.verified?'resolved':d.checked?'monitoring':'investigating';
      const accurate=action===expected;
      d.wrong+=accurate?0:1;
      const to=s.to||'team';
      if(accurate&&action==='resolved'){
        d.notified=to==='team'?['product','infra']:[...new Set([...(d.notified||[]),to])];
      }
      d.log.push({at:now,id:action,value:accurate,to,note:s.note||''});
      delete s.to;
      delete s.note;
    }
    if(s.operation){
      const {kind,value}=s.operation;
      log(kind,value);
      delete s.operation;
    }
    if(s.release==='v2'&&s.memory>=256)log('oom',s.ooms);
    if(s.scenario.cause==='compound'){
      const waiting=database(s).contention;
      if(waiting&&!d.dbWaiting)log('dbWait',waiting);
      d.dbWaiting=waiting;
    }
    if(s.pending!==d.pending&&s.pending)log('waiting',s.pending);
    d.pending=s.pending;
    if(d.nodeCount!==s.nodes.length)log('nodes',s.nodes.length);
    d.nodeCount=s.nodes.length;
    if(d.lastRate>d.lastLimit&&!d.expensive)log('budget');
    d.expensive=d.lastRate>d.lastLimit;
    const current=sample(s);
    d.sample=current;
    const healthy=current.volume>0&&current.good&&s.cpu!==null&&s.cpu<=80&&s.pending===0;
    const phase=s.rps===s.scenario.peak?'peak':'normal';
    if(d.phase!==phase){
      d.stable=0;d.phase=phase;
      if(phase==='normal')log('traffic');
    }
    d.stable=healthy?Math.min(4,d.stable+1):0;
    if(!s.complete)d.notified=[];
    if(!healthy){
      d.checked=false;d.verified=false;d.notified=[];
    }
    if(d.stable===4&&!d.restored){d.restored=elapsed;log('stable');}
    if(!s.complete)d.verified=false;
    if(action==='verify'){
      if(d.stable<4)log('early');
      else if(phase==='peak'){
        d.checked=true;
        log('tested');
      }else if(s.complete){d.verified=true;log('finalTest');}
      else log('cleanup');
    }
    if(elapsed===15)log('product');
    if(elapsed===30)log('finance',s.scenario.budget??60);
    if(action==='finish'&&canFinish(s)){d.closed=true;d.end=now;log('closed');}
  }
  function canFinish(s){
    const d=s.shift;
    return !!(s.complete&&d.ack&&d.diagnosed&&d.inspected&&d.verified&&d.notified?.length===2);
  }

  function message({id,value:v,to}){
    const phrases={
      baseline:['Serviço saudável · 120 req/s. Inicie o relógio para acompanhar a campanha.','Service healthy · 120 req/s. Start the clock to monitor the campaign.'],
      page:['P1 · Compras lentas. Há clientes sem conseguir finalizar o pedido.','P1 · Slow checkout. Some customers cannot complete their orders.'],
      product:['A campanha começou. O que está acontecendo com as compras?','The campaign is live. What is happening at checkout?'],
      finance:[`Temos ${usd(v)}/h para a campanha. Qual é a situação?`,`We have ${usd(v)}/h for the campaign. What is the status?`],
      ramCapacity:['Hipótese · memória insuficiente para agendar pods.','Hypothesis · insufficient memory for scheduling.'],
      reservations:[`Reservas · ${v?.[0]}m de CPU e ${v?.[1]} Mi de memória.`,`Requests · ${v?.[0]}m CPU and ${v?.[1]} Mi memory.`],
      zone:['Hipótese · indisponibilidade de zona.','Hypothesis · zone outage.'],
      zoneCheck:[`Pool configurado · A + ${v}`,`Configured pool · A + ${v}`],
      reserve:['Reserva C habilitada.','Standby C enabled.'],
      primary:['Pool original selecionado · A + B.','Original pool selected · A + B.'],
      exception:[`Compras em risco · teto temporário de US$ 0,60/h até ${clock(v)}.`,`Checkout at risk · temporary US$ 0.60/h limit until ${clock(v)}.`],
      expired:v?['Prazo vencido acima do teto. Revise o custo.','Deadline missed above budget. Review costs.']:['Exceção encerrada no prazo.','Exception ended on time.'],
      released:['Custo normalizado. Exceção devolvida.','Costs normalized. Exception released.'],
      ack:['Assumi o chamado.','I have the incident.'],
      inspect:[`Consulta ao HPA · recomendação ${v??'—'}`,`HPA query · recommendation ${v??'—'}`],
      ram:[`${v?.[0]} · ${v?.[1]} Mi / 256 Mi · OOMKilled × ${v?.[2]}`,`${v?.[0]} · ${v?.[1]} Mi / 256 Mi · OOMKilled × ${v?.[2]}`],
      portCheck:[`Service → ${v} · web escuta na porta 80.`,`Service → ${v} · web listens on port 80.`],
      dbCheck:[`Banco · ${v?.[0]}/96 em uso, ${v?.[1]} em espera.`,`Database · ${v?.[0]}/96 in use, ${v?.[1]} waiting.`],
      capacity:['Hipótese · teto de réplicas.','Hypothesis · replica cap.'],
      database:['Hipótese · conexões do banco.','Hypothesis · database connections.'],
      scheduling:['Hipótese · capacidade dos nodes.','Hypothesis · node capacity.'],
      telemetry:['Hipótese · métricas indisponíveis.','Hypothesis · missing metrics.'],
      leak:['Hipótese · vazamento de memória.','Hypothesis · memory leak.'],
      routing:['Hipótese · porta incorreta no Service.','Hypothesis · incorrect Service port.'],
      release:[`Versão implantada · ${v}`,`Release deployed · ${v}`],
      restart:['Contêineres reiniciados. Acompanhe o uso de memória.','Containers restarted. Watch memory usage.'],
      oom:[`OOMKilled · limite de 256 Mi excedido pela ${v}ª vez.`,`OOMKilled · 256 Mi limit exceeded ${v} times.`],
      targetPort:[`Service · targetPort ${v}`,`Service · targetPort ${v}`],
      dbWait:[`Banco saturado · ${v} conexões em espera. Confira a latência.`,`Database saturated · ${v} waiting connections. Check latency.`],
      pool:[`Pool por pod · ${v}`,`Pool per pod · ${v}`],
      investigating:['Estamos investigando.','Investigating.'],
      monitoring:['Pico verificado. Estamos monitorando.','Spike verified. Monitoring.'],
      resolved:['Serviço normalizado e verificado.','Service restored and verified.'],
      budget:['A projeção horária ultrapassou o orçamento.','Hourly rate is over budget.'],
      waiting:[`${v} pods aguardando capacidade.`,`${v} pods waiting for capacity.`],
      nodes:[`Cluster com ${v} nodes.`,`Cluster now has ${v} nodes.`],
      stable:['Quatro amostras saudáveis. Teste uma compra.','Four healthy samples. Test a purchase.'],
      early:['A compra ainda não confirma estabilidade. Confira CPU, métricas e pendências.','Stability not confirmed. Check CPU, metrics and pending pods.'],
      tested:['Compra confirmada no pico. Confira o orçamento e encerre a campanha.','Purchase verified under peak traffic. Check the budget and end the campaign.'],
      traffic:['Campanha encerrada. Retire os recursos temporários e teste novamente.','Campaign ended. Release temporary resources and test again.'],
      cleanup:['Confira a automação, os 2 pods e o node único antes do teste final.','Check automation, 2 pods and a single node before the final test.'],
      finalTest:['Compra final confirmada. Atualize a equipe para encerrar.','Final purchase confirmed. Update the team before closing.'],
      closed:['Plantão encerrado.','Shift closed.'],
      scale:[`Máximo do HPA · ${v}`,`HPA maximum · ${v}`],
      manual:[`Réplicas manuais · ${v}`,`Manual replicas · ${v}`],
      resume:['HPA reativado.','HPA resumed.'],
      consolidate:['Consolidação de node.','Node consolidation.'],
      policy:[`Capacidade · ${v}`,`Capacity · ${v}`],
      metrics:[`Métricas · ${v?'ativas':'ausentes'}`,`Metrics · ${v?'available':'missing'}`]
    };
    const text=t(...phrases[id]);
    if(to)return '→ '+recipient(to)+' · '+text+(v?' ✓':t(' ⚠ As evidências ainda não sustentam essa atualização.',' ⚠ Evidence does not support this update.'));
    if(hypotheses.includes(id))return text+(v?' ✓':t(' Confira os sinais.',' Review the evidence.'));
    return text;
  }
  const sender=id=>id==='product'?t('Mariana · Produto','Mariana · Product'):
    ['finance','budget','traffic'].includes(id)?'Ricardo · Infra':
    ['ack','investigating','monitoring','resolved'].includes(id)?t('Você','You'):t('Monitoramento','Monitoring');
  function purchases(d){
    return t('Compras recebidas','Incoming purchases')+' · '+d.offered+' · '+
      t('Concluídas','Completed')+' '+(d.offered-d.failed)+' · '+t('Recusadas','Rejected')+' '+d.failed;
  }
  // Derive one observation per dimension from the active timeline only.
  // No grade, persistent record, user message or attachment to the AI prompt.
  function evidence(s){
    const d=s.shift;
    return {
      inspected:!!d.inspected,
      confirmed:new Set(d.confirmed).size,
      required:causes(s.scenario).length,
      peak:d.log.some(e=>e.id==='tested'),
      normal:!!d.verified,
      recipients:new Set(d.notified||[]).size,
      over:d.over
    };
  }
  function evidenceList(s){
    const e=evidence(s);
    const observed=ok=>ok?t('Registrado','Recorded'):t('Sem confirmação','Unconfirmed');
    const rows=[
      [t('Investigação','Investigation'),observed(e.inspected)],
      [t('Causas confirmadas','Causes confirmed'),e.confirmed+' / '+e.required],
      [t('Teste de compra no pico','Checkout tested at peak'),observed(e.peak)],
      [t('Novo teste após o pico','Post-peak checkout retest'),observed(e.normal)],
      [t('Destinatários com confirmação final','Recipients of final confirmation'),e.recipients+' / 2'],
      [t('Tempo acima do orçamento','Time over budget'),clock(e.over)]
    ];
    return rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
  }
  function summary(s,guide){
    const d=s.shift,c=s.scenario;
    return [
      t('Plantão · Loja simulada','Shift · Simulated store')+' · '+c.id,
      t('Início','Start')+` · ${c.at?120:c.peak} req/s · ${s.series[0].ready}/${c.pods} pods · CPU ${s.series[0].cpu==null?'—':s.series[0].cpu+'%'} · HPA max ${c.max} · ${usd(c.budget??60)}/h`,
      ...(c.at?[`v${c.version} · ${t('Semente','Seed')} ${c.seed} · P1 ${clock(c.at)} · ${c.peak} req/s`]:[]),
      purchases(d),
      t('Orientação','Guidance')+' · '+(guide.level==='Medium'?t('Médio','Medium'):guide.level)+' · '+t('Dicas abertas','Hints opened')+' '+guide.hints.size,
      t('Estado final','Last sample')+` · ${s.rps} req/s · ${s.ready}/${s.desired} pods · ${s.nodes.length} nodes · p95 ${d.sample.latency} ms · ${(d.sample.ok*100).toFixed(1)}%`,
      t('Reconhecimento','Acknowledgement')+' '+clock(d.ack)+' · '+t('Estabilidade inicial','First stability')+' '+clock(d.restored),
      t('Fora do SLO','Outside SLO')+' '+clock(d.outside)+' · '+t('Compras recusadas','Rejected purchases')+' '+d.failed,
      t('Custo acumulado','Accumulated cost')+' '+usd(s.spend)+' · '+t('Pico','Peak')+' '+usd(d.peak)+'/h',
      t('Acima do orçamento','Over budget')+' '+clock(d.over)+' · '+t('Atualizações inconsistentes','Inaccurate updates')+' '+d.wrong,
      ...(causes(c).includes('database')?[t('Fila máxima de reconexões','Peak retry queue')+' · '+d.maxQueue]:[]),
      ...d.log.map(e=>clock(e.at)+' · '+message(e))
    ].join('\n');
  }
  // Only a completed, explicitly repeated attempt becomes a reference.
  const references=new Map();
  const referenceKey=c=>[c.id.split('/')[0],c.version,c.seed].join(':');
  function metrics(s){
    const d=s.shift;
    return {ack:d.ack,stable:d.restored,outside:d.outside,failed:d.failed,
      spent:Math.round(s.spend*100),over:d.over,wrong:d.wrong};
  }
  function remember(s){
    if(s.shift.closed)references.set(referenceKey(s.scenario),metrics(s));
  }
  function comparison(s){
    const previous=references.get(referenceKey(s.scenario));
    if(!s.shift.closed||!previous)return '';
    const current=metrics(s);
    const money=n=>'US$ '+(n/10000).toFixed(4);
    const rows=[
      ['ack',t('Reconhecimento','Acknowledgement'),clock],
      ['stable',t('Estabilidade','Stability'),clock],
      ['outside',t('Fora do SLO','Outside SLO'),clock],
      ['failed',t('Compras recusadas','Rejected checkouts'),String],
      ['spent',t('Gasto','Spend'),money],
      ['over',t('Acima do teto','Over budget'),clock],
      ['wrong',t('Avisos imprecisos','Inaccurate updates'),String]
    ];
    return `<h2>${t('Mesmo plantão, outra tentativa','Same shift, another attempt')}</h2>
      <table><thead><tr><th>${t('Indicador','Metric')}</th><th>${t('Anterior','Previous')}</th><th>${t('Atual','Current')}</th></tr></thead>
      <tbody>${rows.map(([key,label,format])=>{
        const delta=current[key]-previous[key];
        return `<tr data-metric="${key}"><th scope="row">${label}</th><td>${format(previous[key])}</td>
          <td><strong>${format(current[key])}</strong><br><small>${delta?(delta>0?'+':'−')+format(Math.abs(delta)):t('igual','same')}</small></td></tr>`;
      }).join('')}</tbody></table>
      <small>${t('Valores simulados. Os tempos usam minutos e segundos. Compare o impacto nas compras com o gasto.','Simulated values. Times use minutes and seconds. Compare checkout impact with spending.')}</small>`;
  }
  function mount(root,edit,scenario,another){
    const find=selector=>root.querySelector(selector);
    const btn=(id,pt,en)=>`<button type="button" data-reply="${id}">${t(pt,en)}</button>`;
    find('#shift-channel').innerHTML=`
      <h2>${t('Investigação','Investigation')}</h2>
      <div class="shift-buttons">${btn('inspect','Investigar HPA e serviço','Inspect HPA and service')}</div>
      <div class="shift-facts" hidden>
        <div id="shift-hpa"></div>
        <label>${t('Hipótese','Hypothesis')}<select id="shift-cause">
          ${scenario.ramRequest?`<option value="ramCapacity">${t('Memória para agendamento','Memory for scheduling')}</option>`:''}
          ${scenario.zonal?`<option value="zone">${t('Zona indisponível','Zone outage')}</option>`:''}
          <option value="capacity">${t('Teto de réplicas','Replica cap')}</option>
          <option value="telemetry">${t('Métricas ausentes','Missing metrics')}</option>
          <option value="scheduling">${t('Falta de nodes','Insufficient nodes')}</option>
          <option value="database">${t('Conexões do banco','Database connections')}</option>
          <option value="leak">${t('Vazamento de memória','Memory leak')}</option>
          <option value="routing">${t('Porta do Service','Service port')}</option>
        </select></label>
        <button id="shift-record">${t('Registrar hipótese','Record hypothesis')}</button>
        <div id="shift-diagnosis" role="status"></div>
        ${scenario.zonal?`<div class="shift-buttons">${btn('reserve','Ativar reserva C','Activate standby C')}${btn('primary','Restaurar A + B','Restore A + B')}</div>`:''}
        ${scenario.budget?`<p id="shift-limit" role="status"></p>${btn('exception','Solicitar US$ 0,60/h por 3 min · compras em risco','Request US$ 0.60/h for 3 min · checkout at risk')}`:''}
        ${causes(scenario).includes('database')?`<label>${t('Conexões por pod','Connections per pod')}
          <select id="shift-pool">${[4,8,10,12,16,20].map(n=>`<option>${n}</option>`).join('')}</select></label>`:''}
        ${scenario.cause==='leak'?`<label>${t('Versão da aplicação','Application release')}
          <select id="shift-release"><option value="v2">v2 · ${t('atualização','update')}</option><option value="v1">v1 · rollback</option></select></label>
          <button id="shift-restart">${t('Reiniciar contêineres','Restart containers')}</button>`:''}
        ${scenario.cause==='routing'?`<label>Service · targetPort
          <select id="shift-port"><option>8080</option><option>443</option><option>80</option></select></label>`:''}
      </div>`;
    find('#sc-alert').tabIndex=-1;
    find('#sc-alert').insertAdjacentHTML('afterend',`<div class="shift-guide">
      <label>${t('Nível de orientação','Guidance level')}
        <select id="shift-level">
          <option value="Soft">${t('Soft · passo a passo','Soft · step by step')}</option>
          <option value="Medium">${t('Médio · pistas','Medium · clues')}</option>
          <option value="Hard">${t('Hard · sem orientação automática','Hard · no automatic guidance')}</option>
        </select>
      </label>
      <button id="shift-hint" type="button">${t('Pedir dica','Get a hint')}</button>
      <div id="shift-clue" role="status"></div></div>`);
    const newCase=`<button class="shift-new">${t('Novo plantão','New shift')} ↻</button>`;
    find('.sc-layout').insertAdjacentHTML('beforebegin',`
      <div class="shift-head"><div class="shift-strip" role="status"></div>${btn('ack','Reconhecer alerta','Acknowledge alert')}${newCase}</div>
      <div class="shift-impact"></div>
      <div id="shift-volume"></div>
      <section id="shift-comms" class="card">
        <div>
          <h2>${t('Canal do plantão','On-call channel')}</h2>
          <small>${t('Simulação local · só você vê esta conversa.','Local simulation · only you see this conversation.')}</small>
          <div class="shift-feed" tabindex="0" role="log" aria-label="${t('Mensagens','Messages')}"></div>
        </div>
        <div class="shift-compose">
          <h2>${t('Comunicar equipe','Update team')}</h2>
          <div class="shift-fields">
            <label>${t('Para','To')}<select id="shift-to">
              ${Object.keys(recipients).map(id=>`<option value="${id}">${recipient(id)}</option>`).join('')}
            </select></label>
            <label>${t('Situação','Status')}<select id="shift-status">
              <option value="investigating">${t('Investigando','Investigating')}</option>
              <option value="monitoring">${t('Pico verificado','Spike verified')}</option>
              <option value="resolved">${t('Normalização verificada','Recovery verified')}</option>
            </select></label>
          </div>
          <label>${t('Mensagem opcional','Optional message')}
            <textarea id="shift-note" rows="2" maxlength="240" placeholder="${t('Qual o impacto e o próximo passo?','What is the impact and next step?')}"></textarea>
          </label>
          <div class="shift-actions"><button id="shift-send">${t('Enviar atualização','Send update')} →</button>
          <button id="shift-return"></button></div>
          <div id="shift-delivery" role="status"></div>
        </div>
      </section>`);
    find('.sc-why').insertAdjacentHTML('beforebegin',`
      <div class="shift-buttons">${btn('verify','Testar compra','Test purchase')}
        <button id="shift-contact">${t('Comunicar equipe','Update team')} ↑</button>
        ${btn('finish','Encerrar plantão','Close shift')}</div>
      <section class="shift-report" hidden>
        <h2>${t('Relatório do plantão','Shift report')}</h2>
        <p></p>
        <details class="shift-evidence"><summary>${t('Evidências desta tentativa','Evidence from this attempt')}</summary>
        <dl></dl><small>${t('Este resumo não altera sua nota nem o histórico do curso.','This summary does not change your score or course history.')}</small></details>
        <div id="shift-compare"></div><pre></pre>
        <div class="shift-buttons"><button id="shift-repeat">${t('Repetir e comparar','Retry and compare')}</button></div>
        <small id="shift-repeat-hint">${t('Guarda só os indicadores desta tentativa na aba até a próxima comparação ou recarga.','Only the metrics from this attempt stay in this tab until the next comparison or reload.')}</small>
        <h2>${t('Análise com IA','AI review')}</h2>
        <small>${t('A prévia inclui decisões e destinatários. Suas mensagens livres ficam nesta aba.','The preview includes decisions and recipients. Your free text stays in this tab.')}</small>
        <div class="shift-buttons"><button id="shift-ai">${t('Preparar análise com IA','Prepare AI review')}</button>
        <button id="shift-copy">${t('Copiar','Copy')}</button></div>
        <textarea readonly hidden rows="8" aria-label="Prompt"></textarea>
        <div class="study-share">${['ChatGPT','Claude'].map(name=>`<button data-provider="${name}"><img width="21" height="21" alt="" src="assets/vendor/lobe-icons/${name==='ChatGPT'?'openai':'claude'}.svg">${t('Enviar ao','Send to')} ${name}</button>`).join('')}</div>
        <div id="shift-feedback" role="status"></div>
        <div class="shift-buttons">${newCase}</div>
      </section>`);
    for(const b of root.querySelectorAll('[data-reply]'))b.onclick=()=>edit({response:b.dataset.reply});
    for(const b of root.querySelectorAll('.shift-new'))b.onclick=another;
    const to=find('#shift-to'),status=find('#shift-status'),note=find('#shift-note'),pool=find('#shift-pool');
    if(pool)pool.onchange=()=>edit({pool:Number(pool.value)});
    const port=find('#shift-port'),release=find('#shift-release');
    if(port)port.onchange=()=>edit({targetPort:Number(port.value)});
    if(release){
      release.onchange=()=>edit({release:release.value});
      find('#shift-restart').onclick=()=>edit({restart:true});
    }
    find('#shift-record').onclick=()=>edit({response:find('#shift-cause').value});
    find('#shift-return').onclick=()=>{
      const target=find('#shift-return').dataset.target;
      const el=find(target);
      el.scrollIntoView({block:'center'});
      el.focus({preventScroll:true});
    };
    find('#shift-contact').onclick=()=>{
      toast.hidden=true;
      find('#shift-comms').scrollIntoView({block:'center'});
      to.focus({preventScroll:true});
    };
    find('#shift-send').onclick=()=>{
      toast.hidden=true;
      edit({response:status.value,to:to.value,note:note.value.trim()});
      note.value='';
    };
    const report=find('.shift-report');
    find('#shift-repeat').onclick=()=>{
      find('#sc-reset').click();
      const target=scenario.at?find('#shift-start'):find('[data-reply=ack]');
      target.scrollIntoView({block:'center'});
      target.focus({preventScroll:true});
    };
    find('[data-reply=finish]').addEventListener('click',()=>{
      if(!report.hidden)report.scrollIntoView({block:'nearest'});
    });
    const toast=document.createElement('div');
    toast.className='shift-notice';
    toast.hidden=true;
    root.querySelector('.scaling').append(toast);
    let hide;
    root.querySelector('.scaling').addEventListener('focusin',()=>{toast.hidden=true;});

    const prompt=report.querySelector('textarea'),feedback=find('#shift-feedback');
    const prepare=()=>{
      prompt.value=t('Revise meu plantão como mentor SRE. Compare decisões, impacto, custos e comunicação. Não invente dados. Faça uma pergunta de cada vez.',
        'Review my shift as an SRE mentor. Compare decisions, impact, cost and communication. Do not invent data. Ask one question at a time.')+'\n\n'+report.querySelector('pre').textContent;
      prompt.hidden=false;
      feedback.textContent='';
    };
    const copy=async(text,base,name)=>{
      let copied=false;
      try{
        await navigator.clipboard.writeText(text);
        feedback.textContent=base?t('Prompt copiado. Se a conversa abrir vazia, cole o texto.','Prompt copied. If the chat opens empty, paste it.'):t('Prompt copiado.','Prompt copied.');
        copied=true;
      }catch{
        prompt.select();
        feedback.textContent=t('Copie o texto selecionado.','Copy the selected text.');
      }
      if(!base)return copied;
      const link=document.createElement('a');
      link.href=base;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=t('Abrir ','Open ')+name;
      feedback.append(' ',link);
      return copied;
    };
    find('#shift-ai').onclick=()=>{prepare();prompt.select();};
    find('#shift-copy').onclick=()=>{prepare();copy(prompt.value);};
    for(const b of report.querySelectorAll('[data-provider]'))b.onclick=()=>{
      prepare();
      window.K8SShareAI(b.dataset.provider,prompt,copy,t);
    };
    const tone=e=>['page','budget','oom','dbWait'].includes(e.id)||e.value===false?'critical':
      ['stable','tested','finalTest','closed'].includes(e.id)?'success':
      ['product','finance','traffic'].includes(e.id)?'team':'info';
    const lessons={
      ramCapacity:['Dois pods já reservavam os 1024 Mi do node, apesar dos 500m de CPU livres. Compare o custo de seis nodes pequenos com o de dois pequenos e dois grandes.','Two pods reserved all 1024 Mi even with 500m CPU free. Compare six small nodes with two small and two large nodes.'],
      zone:['A zona B caiu. A reserva C permitiu agendar os pods pendentes durante o pico. Depois, a distribuição voltou a A e B.','Zone B failed. Standby C hosted pending pods during the spike. Placement then returned to A and B.'],
      regional:['A reserva C liberou os pods, mas a soma dos pools podia saturar o banco. Confira a fila antes de anunciar a recuperação.','Standby C unblocked pods, but combined pools could saturate the database. Check the queue before announcing recovery.'],
      leak:['Na v2, cada reinício liberava memória por pouco tempo. O retorno à v1 manteve o uso em 128 Mi por contêiner durante o pico e depois dele.','In v2 each restart freed memory briefly. Rolling back to v1 kept usage at 128 Mi per container during and after the spike.'],
      routing:['Os pods estavam prontos, mas o Service encaminhava para 8080 e a aplicação escutava em 80. Ao corrigir a porta, o tráfego voltou e o HPA pôde reagir à demanda.','Pods were ready but the Service forwarded to 8080 while the application listened on 80. Fixing the port restored traffic and let the HPA react to demand.'],
      compound:['Com seis pods, a CPU estava em 160%. Com doze, manter 16 conexões por pod sobrecarregava o banco. Doze pools de oito conexões cabem nas 96 vagas e atendem o pico.','At six pods CPU was at 160%. At twelve pods, keeping 16 connections per pod overloaded the database. Twelve pools of eight fit into 96 slots and sustain the spike.'],
      delayed:['Compare o teto do HPA com a presença de métricas no instante do alerta. A mesma alta de tráfego pode exigir decisões diferentes.','Compare the HPA maximum and metric availability at alert time. The same traffic spike can require different decisions.'],
      capacity:['O teto impedia novos pods. Sem pods pendentes, o Karpenter não recebia sinal para criar nodes. Compare sua decisão com 23 pods em cinco nodes por US$ 0,58/h.','The cap prevented new pods. Without pending pods Karpenter had no reason to provision nodes. Compare with 23 pods on five nodes at US$ 0.58/h.'],
      database:['A CPU estava na meta, mas 9 pools de 16 conexões disputavam 96 vagas. Com 8 por pod, 72 conexões sustentam o pico neste modelo.','CPU was on target but 9 pools of 16 competed for 96 slots. With 8 per pod, 72 connections sustain peak demand in this model.'],
      telemetry:['Sem métricas de CPU, o HPA não tinha como calcular a demanda. Com a medição restaurada, o teto já comportava os 18 pods.','Without CPU metrics the HPA could not calculate demand. With metrics restored, the cap already allowed 18 pods.'],
      scheduling:['O HPA já pedia 16 pods. Só quatro cabiam no node fixo. O provisionamento liberou os 12 pendentes.','The HPA already requested 16 pods. Only four fit on the fixed node. Provisioning made room for the 12 pending pods.']
    };
    const feed=find('.shift-feed');
    let last='',rows=[];
    function conversation(log){
      let i=0;
      while(i<rows.length&&i<log.length&&rows[i]===JSON.stringify(log[i]))i++;
      while(rows.length>i){rows.pop();feed.lastElementChild.remove();}
      for(const e of log.slice(i)){
        const row=document.createElement('div');
        row.dataset.tone=tone(e);
        if(e.to||e.id==='ack')row.className='shift-mine';
        const who=document.createElement('b');
        who.textContent=sender(e.id);
        row.append(who,' · '+clock(e.at),document.createElement('br'),message(e));
        if(e.note)row.append(document.createElement('br'),e.note);
        rows.push(JSON.stringify(e));
        feed.append(row);
      }
      feed.scrollTop=feed.scrollHeight;
    }
    const level=find('#shift-level'),hint=find('#shift-hint'),clue=find('#shift-clue');
    return (s,done,guide)=>{
      const d=s.shift;
      const entry=d.log.at(-1);
      const strip=find('.shift-strip');
      const latest=clock(entry.at)+' · '+sender(entry.id)+' — '+message(entry);
      if(last!==latest){
        clearTimeout(hide);
        toast.hidden=true;
        if(last&&entry.at>0&&feed.getBoundingClientRect().bottom<100&&!find('#shift-comms').contains(document.activeElement)){
          toast.textContent=latest;
          toast.dataset.tone=tone(entry);
          const control=document.activeElement.getBoundingClientRect();
          const header=document.querySelector('.bar')?.getBoundingClientRect().bottom||0;
          toast.style.setProperty('--shift-header',Math.max(0,header)+'px');
          toast.classList.toggle('above',control.top>header+130);
          toast.hidden=false;
          hide=setTimeout(()=>{toast.hidden=true;},4500);
        }
        strip.textContent=latest;
        strip.dataset.tone=tone(entry);
        conversation(d.log);
        last=latest;
      }
      find('#shift-volume').textContent=purchases(d);
      find('.shift-impact').innerHTML=[
        [t('Compras concluídas','Checkout success'),(d.sample.ok*100).toFixed(1)+'%'],
        ['p95',d.sample.latency+' ms'],[t('Fora do SLO','Outside SLO'),clock(d.outside)],
        [t('Estabilidade','Stability'),d.stable+'/4']
      ].map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('');
      for(const button of root.querySelectorAll('[data-reply]'))button.disabled=done;
      find('#shift-record').disabled=done;
      if(!entry.at){
        to.selectedIndex=status.selectedIndex=find('#shift-cause').selectedIndex=0;
        note.value='';
      }
      for(const el of [to,status,note,find('#shift-send'),find('#shift-contact'),find('#shift-cause')])el.disabled=done;
      find('[data-reply=ack]').hidden=!!d.ack||done;
      find('.shift-facts').hidden=!d.inspected;
      if(s.zone){
        find('[data-reply=reserve]').disabled=done||s.zone==='C';
        find('[data-reply=primary]').disabled=done||s.zone==='B';
      }
      if(scenario.budget){
        find('[data-reply=exception]').disabled=done||!!d.until||s.rps===60;
        find('#shift-limit').textContent=t('Teto vigente','Current limit')+' · '+usd(s.limit)+'/h'+
          (d.until?t(' até ',' until ')+clock(d.until):'');
      }
      if(pool){pool.value=s.pool;pool.disabled=done;}
      if(port){port.value=s.targetPort;port.disabled=done;}
      if(release){release.value=s.release;release.disabled=done;}
      const db=database(s);
      const history=release?s.series.slice(-4).map(row=>row.memory).join(' → '):'';
      find('#shift-hpa').textContent=[
        t('Recomendação','Recommendation')+' · '+(s.raw??'—')+' / '+s.max,
        t('Pods pendentes','Pending pods')+' · '+s.pending,
        t('Métricas','Metrics')+' · '+(s.metrics?'OK':t('ausentes','missing')),
        ...(s.ramRequest?[t('Pedido por pod','Per-pod request')+' · '+s.request+'m / '+s.ramRequest+' Mi',
          t('CPU e memória livres por node','Free CPU and memory per node'),
          ...s.nodes.map((cpu,i)=>`node-${i+1} · ${cpu-s.placement[i]*s.request}m / ${window.K8SScaling.ram(cpu)-s.placement[i]*s.ramRequest} Mi`)]:[]),
        ...(s.zone?[t('Zonas permitidas','Allowed zones')+' · A + '+s.zone,
          s.rps===60?t('B recuperada. Restaure A + B.','B recovered. Restore A + B.'):t('A está cheia. B indisponível. C em reserva.','A full. B unavailable. C on standby.')]:[]),
        ...(pool?[t('Fila de reconexões','Retry queue')+' · '+d.backlog+'/96']:[]),
        ...(release?[`${s.release} · ${s.memory} Mi / 256 Mi · OOMKilled × ${s.ooms}`,
          t('Memória (Mi) a cada 15 s','Memory (Mi) every 15 s')+' · '+history,
          t('v1 antes da campanha · 128 Mi por contêiner.','v1 before campaign · 128 Mi per container.')]:[]),
        ...(port?[`Service :80 → targetPort ${s.targetPort}`,t('web escuta em :80','web listens on :80')]:[]),
        ...(pool?[t(`Máximo dos pools · ${db.potential} conexões.`,`Combined pools · up to ${db.potential} connections.`)]:[]),
        pool?t(`Banco · ${db.active}/96 conexões em uso, ${db.contention} em espera. Capacidade estimada de ${db.capacity} req/s.`,
          `Database · ${db.active}/96 connections in use, ${db.contention} waiting. Estimated capacity of ${db.capacity} req/s.`):t('Banco · sem fila','Database · no queue')
      ].join('\n');
      const partial=causes(scenario).length===2&&d.confirmed.length===1;
      const confirmed=d.confirmed.map(id=>find('#shift-cause option[value="'+id+'"]').textContent);
      find('#shift-diagnosis').textContent=partial?'✓ '+confirmed[0]+t(' · investigue a outra causa.',' · investigate the other cause.'):
        d.diagnosed==null?'':d.diagnosed?'✓ '+confirmed.join(' + '):t('Confira os sinais e tente novamente.','Review the evidence and try again.');
      const sent=d.log.findLast(e=>e.to);
      const remaining=['product','infra'].filter(id=>!d.notified?.includes(id));
      const delivery=sent?(sent.value?t('✓ Enviado para ','✓ Sent to ')+recipient(sent.to):t('⚠ Situação enviada sem confirmação.','⚠ Status sent without verification.')):'';
      const pending=remaining.length===2?t('Informe a normalização à equipe inteira.','Report recovery to the whole team.'):
        remaining.length?t('Falta avisar ','Still awaiting an update · ')+recipient(remaining[0]):t('Equipe inteira avisada.','Whole team updated.');
      find('#shift-delivery').textContent=[delivery,d.verified?pending:''].filter(Boolean).join(' · ');
      const back=find('#shift-return');
      back.hidden=done;
      back.dataset.target=canFinish(s)?'[data-reply=finish]':!d.ack?'[data-reply=ack]':!d.inspected?'[data-reply=inspect]':!d.diagnosed?'#shift-cause':'#sc-alert';
      back.textContent=canFinish(s)?t('Ir ao encerramento ↓','Go to closing ↓'):!d.ack?t('Ir ao alerta ↑','Go to alert ↑'):!d.inspected?t('Investigar ↓','Investigate ↓'):t('Ver incidente ↓','View incident ↓');
      find('#sc-normal').hidden=!s.recovered||!d.checked||s.rps!==s.scenario.peak;
      find('[data-reply=finish]').disabled=!canFinish(s)||done;
      find('[data-reply=verify]').disabled=done;
      find('#sc-alert').dataset.level=d.closed?'ok':d.sample.good?'warn':'alert';
      const next=!d.ack?t('Reconheça o alerta.','Acknowledge the alert.'):
        !d.inspected?t('Investigue o controlador.','Inspect the controller.'):
        partial?t('Uma causa confirmada. Compare CPU, réplicas e conexões antes de registrar a segunda.','One cause confirmed. Compare CPU, replicas and connections before recording the second.'):
        !d.diagnosed?t('Registre uma hipótese com base nos dados.','Record a hypothesis using the evidence.'):
        s.route==='port'?t('Os pods estão prontos. Compare a porta de destino com a da aplicação.','Pods are ready. Compare the target port with the application port.'):
        s.release==='v2'?t('Observe a memória por quatro ciclos e compare as versões.','Watch memory for four cycles and compare releases.'):
        !s.metrics?t('Recupere as métricas de CPU.','Restore CPU metrics.'):
        s.zone==='B'&&s.rps!==60?t('Compare as zonas permitidas com as disponíveis.','Compare allowed and available zones.'):
        s.pending&&s.policy==='fixed'?t('Há pods sem espaço no node fixo. Confira a capacidade.','Pods cannot fit on the fixed node. Check capacity.'):
        s.pending?t('Há pods pendentes. Confira a capacidade e avance o relógio.','Pending pods. Check capacity and advance time.'):
        s.cpu>80?t('CPU acima da meta. Compare estratégias e custos.','CPU above target. Compare strategies and costs.'):
        s.zone==='C'&&s.rps===60?t('Zona B recuperada. Restaure A + B.','Zone B recovered. Restore A + B.'):
        rate(s.nodes)>(s.limit??60)?t('Custo acima do teto. Revise a capacidade.','Over budget. Review capacity.'):
        !d.sample.good?t('Confira o p95 e as conexões do banco.','Check p95 and database connections.'):
        d.stable<4?t('Observe quatro ciclos saudáveis.','Observe four healthy cycles.'):
        s.rps===s.scenario.peak?(d.checked?t('Encerre o pico.','End the spike.'):t('Teste uma compra antes de reduzir a carga.','Test checkout before reducing traffic.')):
        s.zone&&!s.complete?t('Reative o HPA e aguarde um pod por zona.','Resume HPA and wait for one pod per zone.'):
        !s.complete?t('Restaure o HPA e aguarde 2 pods em um node.','Restore HPA and wait for 2 pods on one node.'):
        !d.verified?t('Repita o teste de compra.','Test checkout again.'):
        !canFinish(s)?pending:t('Encerre o plantão.','Close the shift.');
      let automatic=d.closed?t('Plantão encerrado.','Shift closed.'):done?t('Tempo esgotado. Veja o relatório parcial.','Time expired. Review your partial report.'):next;
      find('.sc-why').textContent=t('Meta · 99% de sucesso e p95 até 500 ms. Quatro ciclos de 15 s simulados.','Goal · 99% success and p95 at most 500 ms. Four simulated 15 s intervals.')+
        (!s.metrics||!d.sample.volume?t(' Evidência insuficiente para confirmar estabilidade.',' Insufficient evidence to verify stability.'):'');
      if(s.standby){
        find('#sc-alert').dataset.level='ok';
        automatic=t('Clique em Rodar. O relógio pausa quando o alerta chegar.','Press Play. The clock pauses when the alert arrives.');
        back.dataset.target='#sc-play';
        back.textContent=t('Ir ao relógio ↓','Go to clock ↓');
      }
      level.value=guide.level;
      level.disabled=done;
      const alert=find('#sc-alert');
      const key=[s.series.at(-1).t,d.log.length,s.rps,s.ready,d.stable].join('/');
      const updateGuide=()=>{
        const manual=guide.level!=='Soft'&&!done&&!s.standby;
        hint.hidden=!manual;
        const content=manual&&guide.visible===key?automatic:'';
        if(clue.textContent!==content)clue.textContent=content;
        const message=!manual?automatic:guide.level==='Hard'?
          t('Use os sinais do serviço e as mensagens da equipe.','Use service metrics and team messages.'):
          !d.diagnosed?t('Compare a demanda com os recursos disponíveis.','Compare demand with available resources.'):
          !d.verified?t('Compare a estabilidade e o custo antes de avançar.','Check stability and cost before proceeding.'):
          t('Confira quem recebeu sua atualização.','Check who received your update.');
        if(alert.textContent!==message)alert.textContent=message;
      };
      level.onchange=()=>{guide.level=level.value;guide.visible=null;updateGuide();};
      hint.onclick=()=>{guide.visible=key;guide.hints.add(key);updateGuide();};
      updateGuide();
      report.hidden=!done;
      find('#shift-repeat').hidden=find('#shift-repeat-hint').hidden=!d.closed;
      find('#shift-compare').innerHTML=done?comparison(s):'';
      if(done){
        const updated=summary(s,guide);
        if(report.querySelector('pre').textContent!==updated){
          report.querySelector('pre').textContent=updated;
          report.querySelector('.shift-evidence dl').innerHTML=evidenceList(s);
          prompt.hidden=true;
          feedback.textContent='';
        }
        report.querySelector('p').textContent=d.closed&&scenario.budget?t('A exceção protegeu as compras. Confira na linha do tempo se o custo voltou ao teto dentro do prazo.','The exception protected checkout. Check the timeline for a return to budget before expiry.'):d.closed?t(...lessons[scenario.at?'delayed':scenario.cause]):t('Tentativa parcial. Amplie a duração ou volte no tempo para continuar.','Partial attempt. Extend the duration or rewind to continue.');
      }else{prompt.hidden=true;feedback.textContent='';}
    };
  }
  window.SREShift={evidence,remember,configure,beforeSchedule,afterSchedule,start,advance,mount,canFinish,serviceOK,next};
})();
