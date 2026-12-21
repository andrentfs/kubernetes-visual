// Shares the lesson renderer. The lab terminal prints synchronously in its own log.
(function(){
  'use strict';
  const M=window.INCIDENTS;
  const t=(pt,en)=>LANG==='pt'?pt:en;
  let commands,closeMenu,coachOpen=false;
  const basic=['k get po --show-labels','k describe svc web','k get endpointslices','k describe pod web-1','k get events'];
  let state, session, world, records, root, home, selected, draft;
  let challenge,clock,lastCase;
  const groups=[['01','02','12','13','14'],['03','04','05','07'],['06','08','11','16'],['09','10','15']];
  function drawCase(mode,similar=false){
    let previous=lastCase;
    try { previous=sessionStorage.getItem('k8s-last-incident')||previous; } catch {}
    const pool=similar?groups.find(g=>g.includes(state.id)):Object.keys(M.cases).sort();
    const options=pool.filter(id=>id!==(similar?state.id:previous));
    lastCase=options[Math.floor(Math.random()*options.length)];
    try { sessionStorage.setItem('k8s-last-incident',lastCase); } catch {}
    challenge={mode,start:Date.now(),actions:[]};
    reset(lastCase);
  }
  function tick(){
    const output=$('#challenge-clock');
    if (!challenge||!output) return;
    const elapsed=Math.floor(((challenge.end??Date.now())-challenge.start)/1000);
    const timed=challenge.mode==='timed'&&!challenge.end;
    const seconds=timed?900-elapsed:elapsed;
    output.textContent=seconds<=0&&timed?t('Tempo esgotado. Continue investigando.','Time is up. Keep investigating.'):
      (timed?t('Restam ','Remaining '):t('Tempo ','Elapsed '))+
      [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function recordAction(previous,a){
    if (!challenge||previous.phase==='done') return;
    const fields=a.type==='observe'?Object.keys(state.facts).filter(k=>state.facts[k].source===a.source):[];
    const fresh=fields.filter(k=>!previous.facts[k]);
    challenge.actions.push({phase:previous.phase,type:a.type,fields,fresh,
      result:state.message||state.phase,cause:a.cause,proof:a.proof,choice:a.choice});
    if (state.phase==='done') {
      challenge.end=Date.now();
      clearInterval(clock);tick();
    }
  }
  function report(){
    const spec=M.cases[state.id];
    const stages={investigate:t('Investigação','Investigation'),diagnose:t('Diagnóstico','Diagnosis'),fix:t('Correção','Repair'),verify:t('Verificação','Verification')};
    const fact=k=>spec.rows?spec.rows[Number(k.slice(3))][0][0]:k;
    const lines=challenge.actions.map(a=>{
      let detail;
      if (a.type==='observe') {
        detail=a.fresh.length?t('Nova evidência','New evidence'):a.fields.length?t('Consulta repetida','Repeated query'):t('Sem nova evidência','No new evidence');
        if (a.fields.length) detail+=' · '+a.fields.map(fact).join(', ');
      } else if (a.type==='hint') detail=t('Dica solicitada','Hint requested');
      else if (a.type==='coach') detail=t('Professor solicitado','Coach requested');
      else if (a.type==='diagnose'){
        const cause=spec.rows?local(spec.choices[a.cause==='repair'?0:1]):a.cause;
        const proof=spec.rows?spec.rows.slice(0,2).map(row=>row[a.proof==='pair'?1:2]).join(' + '):a.proof;
        detail=cause+' · '+proof+' · '+(a.result==='fix'?t('Confirmado','Confirmed'):t('Rever hipótese','Revisit hypothesis'));
      } else if (a.type==='fix'){
        const fix=spec.rows?local(spec.fixes[a.choice==='repair'?0:1]):a.choice;
        detail=fix+' · '+(a.result==='verify'?t('Aplicada','Applied'):t('Sem efeito','Ineffective'));
      } else detail=a.result==='done'?t('Recuperação confirmada','Recovery verified'):t('Recuperação pendente','Recovery pending');
      return '<li><b>'+stages[a.phase]+'</b> · '+esc(detail)+'</li>';
    });
    return `<h3>${t('Caso','Case')} ${state.id} · ${esc(L.find(l=>l.id===spec.lesson.split('-')[0]).title)}</h3>
      <ol id="challenge-report">${lines.join('')}</ol>
      <button data-act="similar">${t('Outro caso semelhante','Another similar case')}</button>`;
  }

  function reset(id){
    coachOpen=false;
    state=M.start(id);
    world=M.cluster(id,0);
    session=window.K8STERM.createSession(()=>world);
    records=[]; selected=[]; draft={};
  }

  function diagram(){
    const f=state.facts;
    const id=state.id, fixed=!!state.revision;
    const contexts={
      '03':['kubelet','Registry'], '04':['web-1','ConfigMap'], '05':['Worker','Memory'],
      '06':['Scheduler','CPU'], '07':['kubelet','Volume'], '08':['PVC','StorageClass'],
      '09':['node-1','API'], '10':['kubectl','API'], '11':['Scheduler','API'],
      '12':['web-1','DNS'], '13':['web-1','db:5432'], '14':['loja.test','Ingress'],
      '15':['report','API'], '16':['HPA','Metrics API']
    };
    const [origin,focus]=contexts[id]||[t('Cliente','Client'),'Service'];
    const edges=[['u','sv',2,fixed?'req':'bad']];
    const client=blk('u',...at(-5,-7),'violet',origin,{ic:'term'});
    const center=SV(f.selector?'app='+f.selector.value.app:'web',...at(10,-7));
    if(focus!=='Service'){
      center.lb=focus;center.b=null;center.ic=id==='13'?'db':'srv';
    }
    const entities=[...nodes(id==='09'&&!fixed?{0:{st:'down'}}:{},2),client,center];
    if(id==='13'){
      entities.push(blk('test',...at(24,-7),'grey','teste',{ic:'term'}));
      edges.push(['test','sv',1,'bad']);
    }
    world.pods.forEach((p,i)=>{
      const badge=world.scenario.rows?(fixed||f.row0?p.status:''):f.labels?'app='+p.labels.app:f.ready?'Ready: '+p.ready:'';
      const key='w'+i;
      if(p.status==='Pending'){
        entities.push(blk(key,...at(23,-7),'blue',p.name,{ic:'pod',st:'pend',b:['Pending']}));
      }else{
        entities.push(pod(key,Number(p.node.slice(-1))-1,i===2?4:1,fixed?'new':'web',p.name,
          {ic:p.name==='db'?'db':'web',b:badge?[badge]:null}));
      }
      if(world.targets.includes(p)&&['Service','Ingress'].includes(focus))edges.push(['sv',key,1,'req']);
    });
    paint({e:entities,f:edges},false,true);
    root.querySelectorAll('[data-eid]').forEach(el=>el.classList.toggle('lab-hit',selected.includes(el.dataset.eid)));
    $('#sv').setAttribute('aria-label',focus+' · '+world.pods.map(p=>p.name).join(', '));
  }

  function compare(){
    const fields=world.scenario.rows?Object.fromEntries(world.scenario.rows.map(([queries],i)=>['row'+i,queries[0].split(' ').slice(0,2).join(' ')])):{selector:'Service',labels:'Pods',ready:'Ready',readyTargets:t('Destinos','Targets'),path:'Probe',failure:'HTTP'};
    return Object.entries(fields).map(([key,title])=>{
      const fact=state.facts[key], value=fact?.value;
      const shown=!fact?'—':Array.isArray(value)?value.join(', ')||'0':
        typeof value==='object'?'app='+value.app:String(value);
      return '<div><dt>'+title+'</dt><dd>'+(fact?'<button data-source="'+fact.source+'-'+fact.row+'">'+esc(shown)+' ↗</button>':'—')+'</dd></div>';
    }).join('');
  }

  const local=text=>text.split('|')[LANG==='pt'?0:1]||text.split('|')[0];
  function caseTask(spec){
    const reverse=Number(state.id)%2===0;
    const options=(name,labels,keys,flip)=>{
      const list=labels.map((x,i)=>'<option value="'+keys[i]+'" '+(draft[name]===keys[i]?'selected':'')+'>'+esc(local(x))+'</option>');
      if(flip)list.reverse();
      return '<select required name="'+name+'"><option value="">—</option>'+list.join('')+'</select>';
    };
    const verification=[spec.verify??0,spec.control].filter(i=>i!=null);
    const checks=verification.map(i=>commands.find(c=>c.endsWith(spec.rows[i][0][0]))).join(' · ');
    const proof=spec.rows.slice(0,2).map(row=>row[1]).join(' + ');
    const opposite=spec.rows.slice(0,2).map(row=>row[2]).join(' + ');
    switch(state.phase){
      case 'investigate':
        return '<p>'+t('Consulte os recursos e compare duas evidências. Digite help para ver mais comandos.','Inspect the resources and compare two findings. Type help for more commands.')+'</p><button data-act="hint">'+t('Pedir dica','Get hint')+'</button>';
      case 'diagnose':
        return (state.assisted?'<p>'+local(spec.hint)+'</p>':'')+
          (!state.facts.row0||!state.facts.row1?'<p>'+t('Investigue pelo terminal para testar sua hipótese.','Investigate in the terminal to test your hypothesis.')+'</p>':
          '<form id="diagnose"><label>'+t('Qual é a causa?','What caused the incident?')+options('cause',spec.choices,['repair','other'],reverse)+'</label>'+
          '<label>'+t('Qual evidência confirma?','Which evidence confirms it?')+
          options('proof',[proof,opposite],['pair','opposite'],Number(state.id)%3!==0)+'</label>'+
          '<button class="primary">'+t('Testar hipótese','Test hypothesis')+'</button></form>');
      case 'fix':{
        const buttons=spec.fixes.map((text,i)=>'<button data-fix="'+(i?'other':'repair')+'">'+esc(local(text))+'</button>');
        if(Number(state.id)%3===1)buttons.reverse();
        return '<p>'+t('Diagnóstico confirmado. Como corrigir?','Diagnosis confirmed. How would you fix it?')+'</p>'+buttons.join(' ');
      }
      case 'verify':
        return '<p>'+(state.verified?t('Agora teste a recuperação.','Now test recovery.'):t('Confira o estado atualizado com ','Check the new state with ')+esc(checks))+'</p>';
      case 'done':
        return '<p><b>'+t('Resolvido','Resolved')+' · '+(state.assisted?t('Com dica','Assisted'):t('Sem dica','Independent'))+'</b></p>'+
          '<p>'+local(spec.choices[0])+' → '+local(spec.fixes[0])+'</p><p>'+esc(proof)+'</p><p>✓ '+
          esc(verification.map(i=>spec.rows[i][2]).join(' · '))+'</p><a href="#'+spec.lesson+'">'+t('Rever a aula','Review lesson')+'</a> · '+nextLink();
    }
  }
  function nextLink(){
    if (challenge) return '<button data-act="another">'+t('Novo sorteio','New random case')+'</button>';
    const id=String(Number(state.id)%16+1).padStart(2,'0');
    return '<a href="#sim/incident/'+id+'">'+t('Próximo caso →','Next case →')+'</a>';
  }
  function task(){
    if(world.scenario.rows)return caseTask(world.scenario);
    const cause=M.cases[state.id].cause;
    const hint=state.hintRequested?'<p>'+t('Compare o seletor com os rótulos. Se coincidirem, confira a prontidão e os eventos.','Compare selector and labels. If they match, check readiness and events.')+'</p>':'';
    const pick=(id,title,options)=>'<label>'+title+'<select name="'+id+'" required><option value="">—</option>'+
      Object.entries(options).map(([k,v])=>'<option value="'+k+'" '+(draft[id]===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
    switch(state.phase){
      case 'investigate':return '<p>'+t('Investigue o Service, os destinos e os pods. Use o terminal ou as consultas rápidas.','Inspect the Service, targets and pods. Use the terminal or quick queries.')+'</p><button data-act="hint">'+t('Pedir dica','Get hint')+'</button>';
      case 'diagnose':return hint+'<form id="diagnose">'+
        pick('cause',t('Qual é a causa?','What caused the outage?'),{selector:t('Seletor incorreto','Wrong selector'),probe:t('Falha de prontidão','Readiness failure')})+
        pick('proof',t('Qual evidência sustenta isso?','Which evidence supports this?'),{path:t('Rótulos iguais, probe com erro HTTP','Matching labels, HTTP probe error'),labels:t('Pods prontos com rótulos divergentes','Ready pods with mismatched labels')})+
        '<button class="primary">'+t('Testar hipótese','Test hypothesis')+'</button></form>';
      case 'fix':return '<p>'+t('Diagnóstico confirmado. Escolha uma alteração.','Diagnosis confirmed. Choose a change.')+'</p><button data-fix="selector">Service → app=web</button> <button data-fix="probe">Readiness → /ready</button>';
      case 'verify':return '<p>'+ (state.verified?t('Estado confirmado. Repita o acesso.','State confirmed. Retry the request.'):
        cause==='selector'?t('Consulte os destinos novamente.','Check the targets again.'):t('Consulte a prontidão novamente.','Check readiness again.'))+'</p>';
      case 'done':return '<p><b>HTTP 200 · '+(state.assisted?t('Com dica','Assisted'):t('Sem dica','Independent'))+'</b></p><p>'+
       (cause==='selector'?t('O seletor mudou de app=wbe para app=web. Os dois pods já estavam prontos.','Changing app=wbe to app=web selected both already ready pods.'):
       t('Os rótulos coincidiam. Ao trocar /readyz por /ready, a verificação passou e os pods ficaram prontos.','Labels matched. Changing /readyz to /ready made the probe succeed and the pods became ready.'))+
       '</p><a href="#'+M.cases[state.id].lesson+'">'+t('Rever a aula','Review lesson')+'</a> · '+nextLink();
    }
  }

  // Only ask about values already visible in this attempt.
  function coachStep(){
    const f=state.facts;
    if(state.phase==='fix')return [t('Escolha a mudança que corrige a diferença observada. O que deve mudar na próxima consulta?','Choose the change that addresses the mismatch. What should change on your next check?')];
    if(state.phase==='verify'){
      if(state.verified)return [t('A nova consulta confirmou a mudança. Repita o acesso para testar o caminho completo.','The fresh query confirmed the change. Retry the request to test the full path.')];
      return state.before.ready.value===false?
        [t('A correção já foi aplicada. Consulte READY outra vez. Running sozinho não garante que o Pod aceita tráfego.','Check READY again after the repair. Running alone does not mean a Pod can receive traffic.'),0]:
        [t('Consulte os destinos de novo. Quantos IPs aparecem depois da mudança?','Check targets again. How many IPs appear after the change?'),2];
    }
    if(!f.readyTargets)return [t('O pedido falhou. Antes de mexer nos Pods, descubra se o Service tem algum destino pronto. Observe ENDPOINTS.','The request failed. Before changing Pods, check whether the Service has ready targets. Look at ENDPOINTS.'),2];
    if(!f.selector)return [t('Sem destinos. Que rótulo o Service web procura? Anote o valor de app na linha Selector.','No targets. Which label does the web Service look for? Find app on the Selector line.'),1];
    if(!f.labels||!f.ready)return [t('O Service procura app=','The Service looks for app=')+f.selector.value.app+t('. Compare LABELS com esse valor e leia READY. Use --show-labels para enxergar os rótulos.','. Compare LABELS with this value and check READY. Use --show-labels to see labels.'),0];
    if(!f.ready.value&&(!f.path||!f.failure))return [t('Os rótulos coincidem, mas READY indica 0/1. Compare o caminho de Readiness com GET /ready e procure o código HTTP nos eventos do Pod.','The labels match but READY is 0/1. Compare the Readiness path with GET /ready and find the HTTP code in the Pod events.'),3];
    return [f.ready.value?
      t('Os Pods estão prontos. Compare letra por letra os valores de app no Service e nos Pods. Qual hipótese explica a ausência de destinos?','The Pods are ready. Compare the Service and Pod app values character by character. Which hypothesis explains the missing targets?'):
      t('A aplicação atende em /ready. O que o HTTP 404 indica sobre o caminho consultado pela probe? Teste sua hipótese.','The app serves /ready. What does HTTP 404 tell you about the path the probe checks? Test your hypothesis.')];
  }

  function coach(feedback=''){
    const box=$('#labCoach');
    if(!box)return;
    const toggle=$('#labCoachToggle');
    toggle.hidden=state.phase==='done';
    $('#labCoachNote').hidden=toggle.hidden||coachOpen;
    if(toggle.hidden)coachOpen=false;
    toggle.setAttribute('aria-describedby',coachOpen?'labCoachPrompt':'labCoachNote');
    toggle.setAttribute('aria-expanded',String(coachOpen));
    toggle.textContent=coachOpen?t('Dispensar professor','Dismiss coach'):t('Chamar professor','Ask the coach');
    box.hidden=!coachOpen;
    if(box.hidden){
      box.querySelector('p').textContent='';
      return;
    }
    const [prompt,index]=coachStep();
    const message=box.querySelector('p');
    if(message.textContent!==feedback+prompt)message.textContent=feedback+prompt;
    const button=box.querySelector('button');
    button.hidden=index==null;
    button.textContent=t('Preencher comando','Fill command');
    button.onclick=()=>{
      const input=$('#labInput');
      if(input.value.trim()&&input.value!==basic[index]){
        message.textContent=t('Mantive seu comando. Para usar a sugestão, limpe a linha e clique de novo. ','Kept your command. Clear the line and click again to use the suggestion. ')+basic[index];
      }else{
        stopPaging();
        input.value=basic[index];
        message.textContent=prompt;
      }
      input.focus();
    };
  }

  function refresh(feedback){
    const spec=world.scenario;
    const titles={investigate:t('Investigue','Investigate'),diagnose:t('Diagnóstico','Diagnosis'),fix:t('Corrija','Repair'),verify:t('Verifique','Verify'),done:t('Acesso restaurado','Access restored')};
    const messages={
      missing:t('Confira o seletor, os rótulos, a prontidão e, se necessário, a probe.','Check selector, labels, readiness and the probe if needed.'),
      conflict:state.id==='01'?t('Os pods estão prontos. Compare os valores de app.','The pods are ready. Compare the app values.'):t('O seletor corresponde aos pods. Confira o erro HTTP.','The selector matches. Check the HTTP error.'),
      ineffective:t('Esse valor já está configurado. A falha continua.','That value is already configured. The failure persists.'),
      failed:t('Falha de conexão.','Connection failed.'),check:t('Confirme o estado com uma nova consulta.','Confirm the state with a fresh query.')
    };
    if(spec.rows){
      titles.done=t('Incidente resolvido','Incident resolved');
      messages.conflict=local(spec.hint);
      messages.ineffective=t('Essa alteração não elimina a causa.','That change does not address the cause.');
      messages.failed=t('O incidente continua aberto.','The incident is still open.');
    }
    $('#labFacts').innerHTML=compare();
    $('#labTitle').textContent=titles[state.phase];
    $('#labTask').innerHTML=task()+(challenge && state.phase==='done'?report():'');
    $('#labMessage').textContent=messages[state.message]||'';
    $('#labStatus').textContent=state.phase==='done'?(spec.rows?'OK':'HTTP 200'):state.revision?t('A verificar','Pending verification'):t('Falha','Failure');
    $('#labStatus').className=state.phase==='done'?'ok':'';
    coach(feedback);
    diagram();
  }

  function action(a,result){
    const previous=state;
    state=M.update(state,a);
    recordAction(previous,a);
    window.K8SEvidence.incident(previous,state,a);
    if(state.revision!==previous.revision){
      stopPaging();
      world=M.cluster(state.id,state.revision);
      selected=[];
    }
    let feedback='';
    if(result&&coachOpen&&['investigate','diagnose','verify'].includes(state.phase)&&!state.verified){
      if(result.err)feedback=t('O comando falhou. Confira o recurso e o nome. ','Command failed. Check the resource and name. ');
      else if(!Object.keys(state.facts).some(key=>!previous.facts[key]))
        feedback=result.observations.length?
          t('Sem evidência nova. Você já consultou esses dados. ','No new evidence. You already checked these values. '):
          t('Essa saída não mostra a evidência procurada. Se usou um filtro, tente sem ele. ','This output lacks the evidence you need. If you used a filter, try without it. ');
    }
    refresh(feedback);
    if(state.phase!==previous.phase||a.type==='fix'||a.type==='diagnose')$('#labTitle').focus();
  }

  function print(record,i){
    const log=$('#labLog');
    const cmd=document.createElement('strong');
    cmd.textContent='$ '+record.line;
    if(record.line)log.append(cmd);
    record.txt.split('\n').forEach((text,j)=>{
      const line=document.createElement('div');
      line.id='out-'+i+'-'+j; line.tabIndex=-1; line.textContent=text;
      log.append(line);
    });
    log.scrollTop=log.scrollHeight;
  }

  function stopPaging(){
    session.nextPage(0);
    $('#labPager').hidden=true;
  }

  function advance(n){
    const page=session.nextPage(n);
    if(page)displayResult('',page);
    else stopPaging();
    $('#labInput').focus({preventScroll:true});
  }

  function execute(line){
    if(!line)return;
    closeMenu();
    stopPaging();
    const r=session.execute(line,LANG);
    if(r.clear){
      records.forEach(record=>{record.hidden=true});
      $('#labLog').replaceChildren();
      $('#labInput').value='';
      return;
    }
    displayResult(line,r);
  }

  function displayResult(line,r){
    $('#labPager').hidden=!r.more;
    $('#labPosition').textContent=r.more?r.position+' / '+r.total:'';
    const record={line,txt:r.txt||''};
    const source=records.push(record)-1;
    print(record,source);
    selected=r.observations.map(o=>world.scenario.rows?(o.resource==='pods'?'w0':'sv'):o.resource==='services'?'sv':o.name==='web-1'?'w0':'w1');
    action({type:'observe',observations:r.observations,source},r);
    $('#labInput').value='';
  }

  function open(route){
    clearInterval(clock);
    if (route==='surprise'||route==='timed') {
      if (challenge?.mode!==route) drawCase(route);
    } else {
      if (challenge||!state||state.id!==route) reset(route);
      challenge=null;
    }
    const id=state.id;
    const spec=world.scenario;
    commands=spec.rows?[...new Set(spec.rows.map(([qs])=>/^(crictl|curl|journalctl|systemctl) /.test(qs[0])?qs[0]:'k '+qs[0]))]:basic;
    const viewer=$('#svw');
    if(!home)home={parent:viewer.parentNode,next:viewer.nextSibling,label:$('#sv').getAttribute('aria-label')};
    root=$('#cert');
    const picker=challenge?'<b id="challenge-clock"></b>':
      `<select id="labCase" aria-label="${t('Caso','Case')}">${Object.keys(M.cases).sort().map(k=>
        `<option value="${k}" ${k===id?'selected':''}>${t('Caso ','Case ')}${k} / 16</option>`).join('')}</select>`;
    document.title=t('Laboratório','Incident lab')+' · '+(challenge?t('Surpresa','Surprise'):id)+' · Kubernetes Visual';
    root.innerHTML=`<section class="lab">
      <header class="card"><div><div class="crumb">${t('LABORATÓRIO','INCIDENT LAB')} / ${challenge?t("SURPRESA","SURPRISE"):id} · default</div>
      <h1>${spec.rows?local(spec.title):t('O cliente não acessa o Service web','The client cannot reach the web Service')}</h1>
      <p>${spec.rows?local(spec.goal):t('Os pods estão em execução. Descubra a causa e restabeleça o acesso.','The pods are running. Find the cause and restore access.')}</p></div>
      <nav>${picker}<button data-act="reset">↺ ${t('Reiniciar','Restart')}</button> <a href="${window.labExit('#'+(challenge?'revisao':window._lastLesson?.startsWith('trouble-')?window._lastLesson:'trouble-1'))[0]}">${t('Sair','Exit')} ↗</a></nav></header>
      <div class="labwork"><div class="card"><div id="labDiagram"></div>
      <div class="labBar"><b id="labStatus" role="status"></b><button data-act="retry">↻ ${spec.rows?t('Validar','Validate'):'GET /'}</button><button data-act="pause">${U_(paused?'resume':'pause')}</button></div></div>
      <section class="card labTerm"><b>kubectl · ${t('simulado','simulated')}</b> · Tab ↹ · <button type="button" data-act="help">help</button>
      <div id="labLog" role="log" tabindex="0"></div>
      <div id="labPager" hidden><span id="labPosition" role="status"></span>
      <button type="button" data-page="8">${t('Página · Espaço','Page · Space')}</button>
      <button type="button" data-page="1">${t('Linha · Enter','Line · Enter')}</button>
      <button type="button" data-page="0">${t('Sair · Q','Quit · Q')}</button></div>
      ${spec.rows?'':`<button id="labCoachToggle" type="button" aria-expanded="false" aria-controls="labCoach" aria-describedby="labCoachNote"></button>
      <small id="labCoachNote">${t('Ajuda passo a passo. A tentativa contará como assistida.','Step-by-step help. This attempt will count as assisted.')}</small>
      <section id="labCoach" hidden aria-labelledby="labCoachTitle"><strong id="labCoachTitle">${t('Investigação guiada','Guided investigation')}</strong><p id="labCoachPrompt" role="status" aria-atomic="true"></p><button type="button" aria-describedby="labCoachPrompt"></button></section>`}
      <form id="labCommand"><span>$</span><input id="labInput" aria-label="kubectl" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="kubectl …"><button>↵ ${t('Executar','Run')}</button></form>
      <div class="labQueries">${commands.map((c,i)=>'<button data-query="'+i+'">'+c+'</button>').join('')}</div></section></div>
      <aside class="card"><h2>${t('Evidências','Evidence')}</h2><p>${spec.rows?t('Selecione um dado para rever sua origem.','Select a finding to see its source.'):t('Saúde da aplicação','Application health')+' · <b>GET /ready</b>'}</p>
      <dl id="labFacts"></dl><h2 tabindex="-1" id="labTitle"></h2>
      <div id="labTask"></div><p role="status" id="labMessage"></p>${challenge?'':window.reportLink(t('Incidente ','Incident ')+id,'sim/incident/'+id,U_('reportCase'))}</aside></section>`;
    $('#labDiagram').append(viewer);
    records.forEach((r,i)=>{if(!r.hidden)print(r,i)});
    const lab=root.querySelector('.lab');
    stopPaging();
    closeMenu=window.K8SCOMPLETE.bind($('#labInput'),()=>world,session.names);
    if(challenge) {
      tick();
      if(!challenge.end) clock=setInterval(tick,1000);
    } else $('#labCase').onchange=e=>{location.hash='sim/incident/'+e.target.value};
    let index=session.history().length;
    $('#labInput').oninput=()=>{if(!$('#labPager').hidden)stopPaging();};
    $('#labInput').onkeydown=e=>{
      if(!$('#labPager').hidden){
        const lines={' ':8,Enter:1,q:0,Q:0,Escape:0}[e.key];
        if(lines!=null){e.preventDefault();e.stopPropagation();advance(lines);return;}
        if(e.key.length===1||e.key.startsWith('Arrow'))stopPaging();
      }
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;
      index=Math.max(0,Math.min(session.history().length,index+(e.key==='ArrowUp'?-1:1)));
      e.target.value=session.history()[index]||'';
      e.preventDefault();
    };
    lab.onsubmit=e=>{
      e.preventDefault();
      if(e.target.id==='labCommand'){execute($('#labInput').value.trim());index=session.history().length}
      else action({type:'diagnose',...Object.fromEntries(new FormData(e.target))});
    };
    lab.onchange=e=>{draft[e.target.name]=e.target.value};
    const toggle=$('#labCoachToggle');
    if(toggle){
      toggle.onclick=()=>{
        coachOpen=!coachOpen;
        if(coachOpen){
          const previous=state;
          state=M.update(state,{type:'coach'});
          recordAction(previous,{type:'coach'});
        }
        coach();
      };
      lab.onkeydown=e=>{
        if(coachOpen&&e.key==='Escape'&&e.target.closest('#labCoach,#labCoachToggle')){
          e.preventDefault();
          e.stopPropagation();
          toggle.click();
          toggle.focus();
        }
      };
    }
    lab.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const d=b.dataset;
      if(d.page!=null){advance(Number(d.page));return;}
      if(d.query!=null){execute(commands[d.query]);index=session.history().length}
      if(d.source){
        if(!$('#out-'+d.source)){
          const i=Number(d.source.split('-')[0]);
          records[i].hidden=false;
          print(records[i],i);
        }
        $('#out-'+d.source).focus();
      }
      if(d.fix)action({type:'fix',choice:d.fix});
      if(d.act==='help'){execute('help');index=session.history().length;return}
      if(d.act==='another'||d.act==='similar'){
        drawCase(route,d.act==='similar');open(route);return;
      }
      if(d.act==='reset'){
        reset(id);
        if(challenge) challenge={mode:route,start:Date.now(),actions:[]};
        open(route);
      }
      else if(d.act==='pause'){$('#pause').click();b.textContent=U_(paused?'resume':'pause')}
      else if(d.act)action({type:d.act});
    };
    refresh();
  }

  function close(){
    clearInterval(clock);challenge=null;
    if(!home)return;
    home.parent.insertBefore($('#svw'),home.next);
    $('#sv').setAttribute('aria-label',home.label);
    document.querySelectorAll('.lab-hit').forEach(el=>el.classList.remove('lab-hit'));
    root.replaceChildren();
    home=state=session=world=records=root=null;
  }
  window.INCIDENTUI={open,close};
})();
