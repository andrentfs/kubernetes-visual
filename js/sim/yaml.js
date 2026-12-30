// One editable scalar per exercise. All views derive from the last applied value.
(function(){
  'use strict';
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const prefix='apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n';
  const suffix=`  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: `;
  let lesson='pods-5';
  const exercises={
    replicas:{label:'Réplicas',en:'Replicas',initial:'3',title:['Réplicas de um Deployment','Deployment replicas'],
      hint:['Experimente 0 e depois 5. O que acontece com o Deployment quando o último pod desaparece?',
        'Try 0, then 5. What happens to the Deployment when the last pod disappears?']},
    image:{label:'Imagem',en:'Image',initial:'1.27-alpine',options:['1.27-alpine','1.28-alpine','1.29-alpine'],
      title:['Atualização de imagem','Image rollout'],
      hint:['Mude a tag e confira a revisão. Volte à imagem inicial e compare o histórico.',
        'Change the tag and check the revision. Switch back to the first image and compare the history.']},
    service:{label:'Service',en:'Service',initial:'api',options:['api','web'],
      title:['Service sem destinos','Service without backends'],
      hint:['Os pods têm o rótulo app: web. Corrija o seletor para o Service encontrar os três destinos.',
        'The pods carry the app: web label. Fix the selector so the Service finds all three backends.']},
    port:{label:'Portas',en:'Ports',initial:'8080',options:['8080','80'],
      title:['Service e targetPort','Service and targetPort'],
      hint:['O Service recebe tráfego na porta 80. O nginx também escuta em 80. Teste a porta 8080 e depois corrija o destino.',
        'The Service accepts traffic on port 80. nginx also listens on 80. Try port 8080, then correct the destination.']},
    ingress:{label:'Ingress',en:'Ingress',initial:'/api',options:['/api','/loja','/'],
      title:['Ingress por caminho','Path-based Ingress'],
      hint:['O controlador recebe pedidos para loja.example. Faça /loja e /loja/ofertas chegarem ao Service sem liberar /api.',
        'The controller receives requests for loja.example. Route /loja and /loja/ofertas to the Service without allowing /api.']},
    probe:{label:'Prontidão',en:'Readiness',initial:'/healthz',options:['/healthz','/'],
      title:['Pod em execução, mas indisponível','Running but not ready'],
      hint:['Neste exemplo o servidor responde 404 em /healthz e 200 em /. Ajuste a verificação de prontidão.',
        'This server returns 404 at /healthz and 200 at /. Adjust the readiness check.']},
    cpu:{label:'CPU',en:'CPU',initial:'750m',options:['250m','500m','750m','1000m','1500m'],
      title:['Por que o pod fica Pending?','Why is the pod Pending?'],
      hint:['Cada node tem 1000m de CPU disponível. Ajuste o pedido por pod até acomodar as três réplicas.',
        'Each node has 1000m of available CPU. Adjust the request per pod to fit all three replicas.']}
  };
  const states=new Map();
  const service=`apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: @
  ports:
    - port: 80
      targetPort: 80`;

  function manifest(mode){
    if(mode==='service')return service;
    if(mode==='port')return service.replace('@','web').replace('targetPort: 80','targetPort: @');
    if(mode==='ingress')return ingress;
    const container=mode==='image'?'nginx:@':'nginx:1.29-alpine';
    const extra=mode==='probe'? '\n          readinessProbe:\n            httpGet:\n              path: @\n              port: 80'
      :mode==='cpu'?'\n          resources:\n            requests:\n              cpu: @':'';
    return prefix+'  replicas: '+(mode==='replicas'?'@':'3')+'\n'+suffix+container+extra;
  }

  function snapshot(mode,state){
    const {value,history}=state;
    const count=mode==='replicas'?Number(value):3;
    const capacity=mode==='cpu'?Math.floor(1000/parseInt(value,10))*2:count;
    const scheduled=Math.min(count,capacity);
    const ready=mode==='probe' && value!=='/'?0:scheduled;
    const tag=mode==='image'?value:'1.29-alpine';
    const pods=Array.from({length:count},(_,i)=>({
      name:'web-'+(mode==='image'?'r'+history.length:'demo')+'-'+(i+1),
      node:i<scheduled?window.K8SPodLayout.slot(i,2).node:0,ready:i<ready
    }));
    const targets=mode==='service' && value==='web'?ready:0;
    const queries={
      deploy:['kubectl get deploy web',`NAME   READY   UP-TO-DATE   AVAILABLE\nweb    ${ready}/${count}     ${count}            ${ready}`],
      pods:['kubectl get pods -o wide',count?'NAME          READY   STATUS    NODE\n'+pods.map(p=>
        p.name.padEnd(14)+(p.ready?'1/1':'0/1')+'     '+(p.node?'Running   node-'+p.node:'Pending   <none>')).join('\n'):'No resources found in default namespace.']
    };
    if(mode==='ingress')queries.rules=['kubectl describe ingress loja','Host           Path    Backends\nloja.example   '+value.padEnd(8)+'web:80'];
    if(mode==='port')queries.ports=['kubectl describe svc web','Port:        80/TCP\nTargetPort:  '+value+'/TCP\nEndpoints:   '+[1,2,3].map(i=>'10.0.0.'+i+':'+value).join(', ')];
    if(mode==='image')queries.history=[t('Histórico de imagens','Image history'),history.map((item,i)=>`#${i+1}  nginx:${item}`).join('\n')];
    if(mode==='image')queries.images=['kubectl get deploy web -o wide','NAME  READY  CONTAINERS  IMAGES\nweb   3/3    web         nginx:'+tag];
    if(mode==='service')queries.targets=['kubectl get endpoints web','NAME   ENDPOINTS\nweb    '+(targets?'10.0.0.1:80,10.0.0.2:80,10.0.0.3:80':'<none>')];
    if(mode==='cpu'||mode==='probe')queries.events=['kubectl get events',scheduled<count?'Warning  FailedScheduling  0/2 nodes are available: 2 Insufficient cpu.':ready<count?'Warning  Unhealthy  Readiness probe failed: HTTP 404':'Normal   Started   Started container web'];
    const summary=count?t(`${ready}/${count} pods prontos`,`${ready}/${count} pods ready`):t('0/0 · O Deployment existe, sem pods ativos.','0/0 · The Deployment exists with no active pods.');
    const detail={
      replicas:t('Simulação após a reconciliação. A distribuição entre os nodes é ilustrativa.','Simulation after reconciliation. Placement across nodes is illustrative.'),
      ingress:t('Controlador ativo. O backend aceita os três caminhos. Sem correspondência, o controlador simulado retorna 404.',
        'Controller active. The backend accepts all three paths. The simulated controller returns 404 for unmatched paths.'),
      port:value==='80'?t('A porta de destino coincide com a do nginx.','The target port matches nginx.'):t('Há três destinos, mas nenhum processo escuta em 8080.','Three backends, but no process listens on 8080.'),
      service:targets?t('3 destinos · Service → app: web → porta 80','3 backends · Service → app: web → port 80'):t('0 destinos · app: api não corresponde a app: web.','0 backends · app: api does not match app: web.'),
      image:t('Após o rollout · revisão ','After rollout · revision ')+history.length+' · nginx:'+tag,
      cpu:scheduled<count?t('CPU insuficiente em cada node. Reduza o pedido por pod.','Insufficient CPU per node. Reduce the request per pod.'):t('Todos os pedidos de CPU cabem nos nodes.','All CPU requests fit on the nodes.'),
      probe:ready?'HTTP 200 · Ready':t('HTTP 404 · O processo continua rodando, mas o pod não está pronto para tráfego.','HTTP 404 · The process keeps running, but the pod is not ready for traffic.')
    }[mode];
    return {pods,summary,detail,queries};
  }
  const ingress=`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: loja
spec:
  ingressClassName: nginx
  rules:
    - host: loja.example
      http:
        paths:
          - path: @
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80`;

  // Prefix matches entire path segments, not arbitrary string prefixes.
  const matches=(prefix,path)=>prefix==='/'||path===prefix||path.startsWith(prefix+'/');
  const defaults={service:'targets',port:'ports',ingress:'rules',image:'images',probe:'pods',cpu:'pods'};
  function initial(mode){
    const value=exercises[mode].initial;
    return {value,history:[value],query:defaults[mode]||'deploy',hits:0,path:'/loja'};
  }

  function open(requested='replicas'){
    const mode=Object.keys(exercises).find(id=>id===requested);
    if(!mode)return;
    const root=document.querySelector('#cert');
    if(/^(pods|escala|rollout|images|service|network|probes|sched|cilium|trouble)-\d+$/.test(window._lastLesson))lesson=window._lastLesson;
    const exercise=exercises[mode];
    if(!states.has(mode))states.set(mode,initial(mode));
    const state=states.get(mode);
    const title=t(...exercise.title);
    const template=manifest(mode);
    const control=exercise.options
      ? `<select name="${mode}" aria-label="${title}">${exercise.options.map(v=>`<option ${v===state.value?'selected':''}>${v}</option>`).join('')}</select>`
      : `<input name="replicas" inputmode="numeric" autocomplete="off" aria-describedby="yaml-help yaml-error">`;
    const editor=template.split('\n').map(line=>line.includes('@')?'<label>'+line.replace('@',control)+'</label>':line).join('\n');
    const file=['service','port'].includes(mode)?'service':mode==='ingress'?'ingress':'deployment';
    const routing=['service','port','ingress','probe'].includes(mode);
    document.title=title+' · Kubernetes Visual';
    root.innerHTML=`<article class="yaml-lab">
      ${(([href,label])=>`<a href="${href}">← ${label}</a>`)(window.labExit('#'+lesson,t('Voltar à lição','Back to lesson')))}
      <nav class="yaml-actions" aria-label="${t('Exercícios YAML','YAML exercises')}">${Object.entries(exercises).map(([id,item])=>
        `<a href="#sim/yaml${id==='replicas'?'':'/'+id}" ${mode===id?'aria-current="page"':''}>${t(item.label,item.en)}</a>`).join('')}</nav>
      <h1>${title}</h1><p>${t(...exercise.hint)}</p>
      <div class="yaml-grid">
        <form class="card">
          <h2>${file}.yaml</h2>
          <pre>${editor}</pre>
          <div id="yaml-help">${exercise.options?'':t('Inteiro de 0 a 10 neste laboratório.','Whole number from 0 to 10 in this lab.')}</div>
          <strong id="yaml-error" role="alert"></strong>
          <div class="yaml-actions">
            <button type="submit">${t('Aplicar','Apply')}</button>
            <button type="reset">${t('Reiniciar','Reset')}</button>
            <button type="button" id="yaml-copy">${t('Copiar YAML','Copy YAML')}</button>
          </div>
          <div role="status" id="yaml-feedback"></div>
          <textarea readonly hidden aria-label="YAML"></textarea>
        </form>
        <section class="card">
          <h2>${routing?t('Caminho da requisição','Request path'):'Deployment / web'}</h2>
          ${routing?`<div class="yaml-actions">
            ${mode==='ingress'?'<select id="yaml-url" aria-label="URL"><option>/loja</option><option>/api</option><option>/loja/ofertas</option></select>':''}
            <button id="yaml-send">${t('Enviar requisição','Send request')} →</button>
          </div><div class="yaml-route"></div>
          ${mode==='ingress'?'<div class="yaml-matrix"></div>':''}`:''}
          <p id="yaml-summary" role="status"></p>
          <div class="yaml-nodes"></div>
          ${routing?'<small>'+t('Simulação com destinos alternados para ilustrar a distribuição.','Simulated requests alternate between backends for illustration.')+'</small>':''}
          <div class="yaml-pending"></div>
          <p id="yaml-detail"></p>
          <h2>${t('Consultas simuladas','Simulated queries')}</h2>
          <div class="yaml-actions yaml-queries"></div>
          <pre class="yaml-log" tabindex="0" aria-live="polite"></pre>
        </section>
      </div></article>`;
    const find=selector=>root.querySelector(selector);
    const form=find('form'), field=form.querySelector('pre input, pre select');
    field.value=state.value;
    const feedback=find('#yaml-feedback'), fallback=find('textarea');
    function render(action,previous){
      const {pods,summary,detail,queries}=snapshot(mode,state);
      const {value,hits,path}=state;
      const match=mode!=='ingress'||matches(value,path);
      const endpoints=pods.filter(p=>p.ready&&(mode!=='service'||value==='web'));
      const port=mode==='port'?value:'80';
      const works=match&&endpoints.length>0&&port==='80';
      const target=works&&hits?endpoints[(hits-1)%endpoints.length]:null;
      if(routing){
        if(mode==='ingress'){
          const paths=['/loja','/loja/ofertas','/api'];
          find('.yaml-matrix').innerHTML='<strong>'+t('Objetivo do exercício','Exercise goal')+'</strong>'+paths.map(url=>{
            const pass=matches(value,url);
            const goal=pass===(url!=='/api');
            return `<small class="${goal?'met':'miss'}">${goal?'✓':'×'} ${url} → ${pass?200:404}</small>`;
          }).join('')+'<small>'+t('✓ resultado esperado · /api deve retornar 404','✓ expected result · /api should return 404')+'</small>';
        }
        find('.yaml-route').classList.toggle('sending',action==='send');
        const stages=[
          [mode==='ingress'?'GET loja.example'+path:t('Cliente','Client'),'ok'],
          ...(mode==='ingress'?[[`Ingress · ${value} · Prefix`,match?'ok':path==='/api'?'excluded':'stop']]:[]),
          [`Service web:80 → ${port}`,!match?'off':endpoints.length?'ok':'stop'],
          [`${endpoints.length} endpoints · app: ${mode==='service'?value:'web'}`,!match||!endpoints.length?'off':port==='80'?'ok':'stop']
        ];
        find('.yaml-route').replaceChildren(...stages.map(([name,status])=>{
          const row=document.createElement('div');
          row.className=status;
          const icon=status==='excluded'?'✓':status==='stop'?'×':status==='off'?'·':'↓';
          row.textContent=icon+' '+name;
          return row;
        }));
      }
      const result=!match&&path==='/api'?t('HTTP 404 · /api fora da regra, como esperado.','HTTP 404 · /api excluded as expected.')
        :!match?t('HTTP 404 · Sem regra para este caminho.','HTTP 404 · No matching path.')
        :!endpoints.length?t('Sem destinos prontos.','No ready backends.')
        :port!=='80'?t('Conexão recusada na porta 8080.','Connection refused on port 8080.')
        :target?'HTTP 200 → '+target.name:t('Rota disponível. Envie uma requisição.','Route available. Send a request.');
      find('#yaml-summary').textContent=summary+(routing?' · '+(hits?'#'+hits+' · ':'')+result:'');
      find('.yaml-nodes').replaceChildren(...[1,2].map(node=>{
        const box=document.createElement('div');
        const label=document.createElement('b');
        label.textContent='node-'+node;
        box.append(label);
        const items=pods.filter(p=>p.node===node);
        if(mode==='cpu'){
          const used=items.length*parseInt(value,10);
          const meter=document.createElement('meter');
          meter.min=0;meter.max=1000;meter.value=used;
          meter.setAttribute('aria-label','CPU node-'+node);
          const usage=document.createElement('small');
          usage.textContent=used+'/1000m';
          box.append(meter,usage);
        }
        for(const pod of items){
          const item=document.createElement('span');
          item.dataset.pod=String(pods.indexOf(pod)+1);
          item.className=!pod.ready?'unready':target===pod?'received':'';
          item.textContent=(target===pod?'✓ ':'')+pod.name;
          if(mode==='image'||mode==='cpu')item.append(document.createElement('br'),value);
          else if(routing)item.append(document.createElement('br'),'app: web · :80');
          if(!pod.ready)item.append(document.createElement('br'),'0/1 Ready');
          box.append(item);
        }
        if(!items.length){
          const empty=document.createElement('small');
          empty.textContent='—';
          box.append(empty);
        }
        return box;
      }));
      find('.yaml-pending').textContent=pods.filter(p=>!p.node).map(p=>p.name+' · Pending').join(' / ');
      find('#yaml-detail').textContent=detail;
      if(action==='apply'&&previous!==value&&['replicas','image','probe','cpu'].includes(mode)){
        const nodes=find('.yaml-nodes');
        nodes.querySelectorAll('span').forEach(item=>{
          if(mode!=='replicas'||Number(item.dataset.pod)>Number(previous))item.classList.add('created');
        });
      }
      if(action==='send'&&target)find('.received').classList.add('delivered');
      find('.yaml-log').textContent=queries[state.query][1];
      for(const button of root.querySelectorAll('[data-query]'))
        button.setAttribute('aria-pressed',String(button.dataset.query===state.query));
    }
    for(const [id,[cmd]] of Object.entries(snapshot(mode,state).queries)){
      const button=document.createElement('button');
      button.dataset.query=id;button.textContent=cmd;
      button.onclick=()=>{state.query=id;render();};
      find('.yaml-queries').append(button);
    }
    if(routing)find('#yaml-send').onclick=()=>{state.hits++;render('send');};
    if(mode==='ingress'){
      const url=find('#yaml-url');
      url.value=state.path;
      url.onchange=()=>{state.path=url.value;state.hits=0;render();};
    }
    function clear(){
      feedback.textContent='';
      fallback.hidden=true;
      field.removeAttribute('aria-invalid');
      find('#yaml-error').textContent='';
    }
    function valid(){
      clear();
      if(exercise.options?exercise.options.includes(field.value):/^(?:[0-9]|10)$/.test(field.value))return true;
      field.setAttribute('aria-invalid','true');
      find('#yaml-error').textContent=t('Use 0 a 10, sem decimais ou zeros à esquerda.','Enter 0 to 10 without decimals or leading zeros.');
      field.focus();
      return false;
    }
    field.oninput=()=>{
      clear();
      if(field.value!==state.value)feedback.textContent=t('Alteração ainda não aplicada.','Change not applied yet.');
    };
    form.onsubmit=e=>{
      e.preventDefault();
      if(!valid())return;
      if(mode==='image' && state.value!==field.value)state.history.push(field.value);
      const previous=state.value;
      state.value=field.value;
      state.hits=0;
      render('apply',previous);
      const change=previous===state.value?'':previous+' → '+state.value+' · ';
      feedback.textContent=change+(routing?t('Configuração aplicada.','Configuration applied.'):find('#yaml-summary').textContent);
    };
    form.onreset=e=>{
      e.preventDefault();
      clear();
      Object.assign(state,initial(mode));
      field.value=state.value;
      if(mode==='ingress')find('#yaml-url').value=state.path;
      render();
    };
    find('#yaml-copy').onclick=async()=>{
      if(!valid())return;
      const yaml=template.replace('@',field.value)+'\n';
      try{
        await navigator.clipboard.writeText(yaml);
        feedback.textContent=t('YAML do editor copiado.','Editor YAML copied.');
      }catch{
        fallback.hidden=false;fallback.value=yaml;fallback.select();
        feedback.textContent=t('Copie o texto selecionado.','Copy the selected text.');
      }
    };
    render();
  }
  // Only exercises opened in this tab participate. Unvisited resources are healthy.
  function configuration(){
    const ingress=states.get('ingress');
    const route=ingress&&!matches(ingress.value,ingress.path)?'ingress':
      states.get('service')?.value==='api'?'service':
      states.get('port')?.value==='8080'?'port':
      states.get('probe')?.value==='/healthz'?'probe':'open';
    return {route,replicas:Number(states.get('replicas')?.value??2)};
  }
  window.YAMLUI={open,configuration};
})();
