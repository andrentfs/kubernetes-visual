// S4. Keep the configuration separate from the observed connection.
(function (root) {
  'use strict';
  const text = key => esc(U_('pkt'+key));
  const titles = {
    request:'ClusterIP',l2:'MetalLB · ARP',ingressTLS:'Ingress · TLS',gatewayTLS:'HTTPRoute · TLS',
    proxy:'Proxy → ClusterIP',dnat:'DNAT',socket:'eBPF · connect()',snat:'SNAT',
    hairpin:'Hairpin',egress:'NetworkPolicy · Egress',ingress:'NetworkPolicy · Ingress',
    deliver:'TCP · 8080',serve:'HTTP 200',reverse:'NAT ↩',socketReply:'eBPF ↩',reply:'HTTPS · 200'
  };
  const title = id => titles[id] || text(({empty:'NoTarget',back:'return',remote:'route'})[id]||id);
  function panel({cfg,service,proxy}, controls) {
    const fields = Object.keys(K8S_PACKET.options).map(field=>{
      const values = K8S_PACKET.choices(field,cfg);
      return `<label>${text(field)}<select id="packet-${field}" data-option="${field}"${values.length===1?' disabled':''}>
        ${values.map(v=>{
          const name = field==='policy' && v!=='allow' ? (v==='egress'?'denyEgress':'denyIngress') : v;
          return `<option value="${v}"${v===cfg[field]?' selected':''}>${text(name)}</option>`;
        }).join('')}
      </select></label>`;
    }).join('');
    const extra = {ingress:'Ingress → web',gateway:'Gateway + HTTPRoute → web',metal:'LoadBalancer · 192.0.2.80'};
    const info = {ingress:'IngressCtrl',gateway:'GatewayCtrl',metal:'MetalCtrl'};
    const hint = {self:'SelfHint',empty:'EmptyHint'}[cfg.target] || 'PolicyHint';
    return `<div class="sh">${text('Config')}</div><div class="pkt-options">${fields}</div>
      ${controls}
      <div class="pkt-live" id="pkt-live"></div>
      <section class="pkt-config"><h3>${text('Objects')}</h3>
        ${extra[cfg.entry]?`<div>${extra[cfg.entry]}</div>`:''}
        <div>Service ${service.name} · ${service.ip}:${service.port}</div>
        <div>app=web → TCP/${service.target}</div>
        <div id="pkt-targets"></div>
        <h3>${text('Control')}</h3>
        <p>${text(cfg.mode==='socket'?'Agent':'Controller')} ${info[cfg.entry]?text(info[cfg.entry]):''}</p>
      </section>
      <details class="simcfg"><summary>${text('Details')}</summary>
        <p>${text('Route')}</p><p>${text(hint)}</p>${proxy?`<p>${text('ProxyHint')}</p>`:''}
      </details>`;
  }

  function scene({cfg,pods,proxy}, step) {
    const active = id => step && (step.to===id || step.from===id);
    const badge = id => step?.result==='blocked' && active(id) ? [text('drop'),'bad'] : null;
    const e = [node(0),node(1)];
    function kernel(id,x,lb) {
      const b = badge(id) || (step?.result==='empty' && active(id) ? [text('NoTarget'),'bad'] : null);
      e.push(blk(id,...at(x,-7),active(id)?'orange':'violet',lb,{ic:'loop',s:2.8,b}));
    }
    kernel('kernel',1.7,cfg.mode==='socket'?'eBPF':'iptables');
    kernel('peer',16.9,'node-2 · IP');
    if (cfg.entry!=='cluster') {
      e.push(blk('outside',...at(-10,0),'yellow',text('client'),{ic:'globe'}));
    }
    if (proxy) e.push(pod('caller',0,3,'web','proxy',{ic:'globe'}));
    for (const p of pods) {
      const remote = p.key==='remote';
      const id = p.key==='self'?'caller':p.key;
      const color = !p.ready?'other':step?.endpoint===p.name?'new':id==='caller'?'web':'ok';
      e.push(pod(id,remote?1:0,remote?1:id==='caller'?3:2,color,p.name,
        {b:p.ready?null:['NotReady','bad']}));
    }
    const f=[];
    if (step?.to) {
      const type = step.result==='blocked'?'bad':(proxy && (step.from==='outside'||step.to==='outside'))?'tls':'req';
      f.push([step.from,step.to,1,type]);
    }
    return {e,f};
  }

  function mount(seek, toggle) {
    const quickPlay=document.createElement('button');
    quickPlay.type='button';
    quickPlay.className='ib';
    quickPlay.id='pkt-play';
    quickPlay.addEventListener('click',toggle);
    $('.trk .hd').appendChild(quickPlay);
    const history=document.createElement('section');
    history.id='pkt-history';
    history.className='card';
    history.addEventListener('click', e=>{
      const button=e.target.closest('[data-time]');
      if (button) seek(+button.dataset.time);
    });
    $('.main').appendChild(history);
  }

  function render({state:s,t,playing,done}, lastT) {
    const action=U_(playing?'pause':done?'pktAgain':t?'pktContinue':'pktSend');
    for (const play of [$('#simplay'),$('#pkt-play')]) {
      play.textContent=(playing?'⏸ ':'▶ ')+action;
      play.setAttribute('aria-label',action);
    }
    if (t===lastT) return;
    const step=s.history.at(-1);
    const result=step?.result || 'idle';
    const error=result==='empty'||result==='blocked';
    const metric = (label,value,color='')=>`<div class="met ${color}"><small>${label}</small><b>${value}</b></div>`;
    $('#mets').innerHTML=metric(text('Ready'),s.ready+'/'+s.pods.length,s.ready?'':'bad')+
      metric('Endpoint',step?.endpoint || '—')+
      metric(text('Result'),text(result==='empty'?'NoTarget':result),error?'bad':done?'ok':'');
    const desc = step?.id==='snat' && s.cfg.target==='self'?'hairpinNAT':
      ['socket','remote','local','egress','ingress','empty'].includes(step?.id)?step.id+'Step':step?.id;
    $('#cap').innerHTML=step?`<small>${text('Step')} ${t} · ${title(step.id)}</small>${text(desc)}
      <div class="pkt-tuple">${step.src} → ${step.dst}</div>`:text('Start');
    $('#pkt-live').innerHTML=`<div>${text('From')} <b>${step?.src || '—'}</b></div>
      <div>${text('To')} <b>${step?.dst || '—'}</b></div>`;
    $('#pkt-targets').textContent='EndpointSlice · '+(s.pods.filter(p=>p.ready).map(p=>p.name).join(', ')||'∅');
    const focused=$('#pkt-history').contains(document.activeElement)?document.activeElement.dataset.time:null;
    $('#pkt-history').innerHTML=`<h3>${text('Trace')}</h3>
      <p>${text('Choose')}</p>
      ${s.history.map((row,i)=>`<button type="button" data-time="${i+1}" aria-current="${i+1===t?'step':'false'}">
        <b>${i+1} · ${title(row.id)}</b><span>${row.src} → ${row.dst}</span></button>`).join('')}`;
    if (focused) $('#pkt-history [data-time="'+focused+'"]')?.focus({preventScroll:true});
    paint(scene(s,step),lastT<0,true);
  }
  function close() {
    $('#pkt-play')?.remove();
    $('#pkt-history')?.remove();
  }
  root.PACKET_UI={panel,render,mount,close};
})(window);
