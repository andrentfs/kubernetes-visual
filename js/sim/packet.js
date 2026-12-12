// ADR-013. A repeatable connection. Addresses include the TCP port at the observation point.
(function (root) {
  'use strict';
  const options = {
    entry:['cluster','ingress','gateway','metal'],
    target:['remote','local','self','empty'],
    mode:['iptables','socket'],
    policy:['allow','egress','ingress']
  };
  const defaults = {entry:'cluster',target:'remote',mode:'iptables',policy:'allow'};
  function choices(field, {entry,target}) {
    if (field==='target' && entry==='metal') return ['remote','empty'];
    if (field==='target' && entry!=='cluster') return ['remote','local','empty'];
    if (field==='mode' && entry==='metal') return ['iptables'];
    if (field==='policy') {
      if (target==='self' || target==='empty') return ['allow'];
      if (entry==='metal') return ['allow','ingress'];
    }
    return options[field];
  }
  function normalize(input) {
    const cfg = {...defaults, ...input};
    for (const field of Object.keys(options)) {
      if (!choices(field,cfg).includes(cfg[field])) cfg[field]=defaults[field];
    }
    return cfg;
  }

  function create(input) {
    const cfg=normalize(input);
    const {entry,target,mode,policy}=cfg;
    const proxy=entry==='ingress' || entry==='gateway';
    const metal=entry==='metal';
    const service={name:'web',ns:'default',ip:'10.96.125.205',port:80,target:8080,selector:{app:'web'}};
    const pods=['self','local','remote'].map((key,i)=>({
      key, name:'web-'+(i+1), ns:'default', labels:{app:'web'}, node:i===2?'node-2':'node-1',
      ip:['10.244.0.10','10.244.0.11','10.244.1.10'][i], status:'Running', ready:target!=='empty'
    })).filter(p=>choices('target',cfg).includes(p.key));
    const eligible=root.K8STERM.targets({pods},service);
    const pod=eligible.find(p=>p.key===target);
    const vip=service.ip+':'+service.port;
    const caller=metal?'outside':'caller';
    const outside='198.51.100.8:42000';
    const originalSrc=entry==='cluster'?'10.244.0.10:42000':outside;
    const originalDst=proxy?'192.0.2.40:443':metal?'192.0.2.80:80':vip;
    const steps=[];
    let src=originalSrc, dst=originalDst, endpoint=null;
    function add(id, from, to, result='pending') {
      steps.push({id,src,dst,endpoint,from,to,result});
    }

    if (proxy) {
      add(entry+'TLS','outside','caller');
      src='10.244.0.20:43000';
      dst=vip;
      add('proxy','caller','kernel');
    } else add(metal?'l2':'request',caller,'kernel');
    const client=src, address=dst;
    if (!pod) {
      add('empty','kernel',null,'empty');
    } else {
      endpoint=pod.name;
      dst=pod.ip+':'+service.target;
      add(mode==='socket'?'socket':'dnat','kernel',null);
      if (metal || (target==='self' && mode==='iptables')) {
        src=(metal?'192.0.2.11':'10.244.0.1')+':42000';
        add('snat','kernel',null);
      }
      const remote=target==='remote';
      const last=remote?'peer':'kernel';
      const backend=target==='self'?'caller':target;
      if (policy==='egress') {
        add('egress','caller','kernel','blocked');
      } else {
        if (remote) add('remote','kernel','peer');
        if (policy==='ingress') {
          add('ingress',last,null,'blocked');
        } else {
          add(remote?'deliver':target==='self'?'hairpin':'local',last,backend);
          [src,dst]=[dst,src];
          add('serve',backend,last);
          if (remote) add('back','peer','kernel');
          src=address;
          dst=client;
          add(mode==='socket'?'socketReply':'reverse','kernel',caller,proxy?'pending':'ok');
          if (proxy) {
            src=originalDst;
            dst=originalSrc;
            add('reply','caller','outside','ok');
          }
        }
      }
    }
    const init={cfg,service,pods,ready:eligible.length,proxy,history:[]};
    const events=steps.map((step,i)=>({id:step.id,at:i+1,apply(state){state.history.push(step);}}));
    const sim=root.K8SSIM.create({init,events,until:events.length});
    sim.cfg={until:events.length};
    return sim;
  }
  root.K8S_PACKET={create,options,choices,normalize};
})(window);
