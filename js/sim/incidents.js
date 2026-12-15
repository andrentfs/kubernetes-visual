// ADR-011. The investigation only sees observations returned by the terminal.
(function () {
  'use strict';
  const cases = {
    '01': { selector: 'wbe', path: '/ready', cause: 'selector', lesson: 'trouble-5' },
    '02': { selector: 'web', path: '/readyz', cause: 'probe', lesson: 'probes-1' }
  };

  function cluster(id, revision) {
    const spec = cases[id];
    const path = revision || spec.rows ? '/ready' : spec.path;
    const service = { name:'web', ns:'default', eid:'sv', selector:{app:revision||spec.rows?'web':spec.selector},
      type:'ClusterIP', ip:'10.96.125.205', port:'80/TCP', target:80, age:'5d' };
    const pods = [0,1].map(i => ({
      name:'web-'+(i+1), ns:'default', eid:['w'+i], labels:{app:'web'}, containers:['web'],
      ip:'10.244.'+i+'.10', node:'node-'+(i+1), status:'Running', age:'2m', restarts:0,
      ready:path==='/ready', path
    }));
    const state = {lesson:'incident', so:{}, pods, svcs:[service], revision};
    state.id=id;
    state.scenario=spec;
    if(spec.rows){
      if(spec.status)state.pods.length=1;
      if(!revision && spec.status){
        const p=pods[0];
        p.status=spec.status;
        p.ready=false;
        if(spec.status==='Pending'){p.node='<none>';p.ip='<none>'}
        if(spec.status==='CrashLoopBackOff')p.restarts=id==='04'?6:4;
      }
      if(id==='13'){
        pods[1].name='teste';pods[1].labels={app:'teste'};
        pods.push({...pods[1],name:'db',labels:{app:'db'},eid:['db'],ip:'10.244.1.20'});
        state.svcs.push({...service,name:'db',ip:'10.96.125.206',port:'5432/TCP',target:5432,selector:{app:'db'},eid:'db'});
      }
      if(id==='16'&&revision)pods.push({...pods[1],name:'web-3',eid:['w2'],ip:'10.244.1.11'});
    }
    state.targets = window.K8STERM.targets(state,service);
    return state;
  }

  function start(id) {
    return {id, phase:'investigate', assisted:false, facts:{}, message:'', revision:0, verified:false};
  }

  function evidence(s) {
    const f=s.facts;
    if(cases[s.id].rows)return f.row0&&f.row1?'pair':'';
    if(!f.selector || !f.labels || !f.ready) return '';
    if(f.selector.value.app!==f.labels.value.app && f.ready.value) return 'labels';
    if(f.selector.value.app===f.labels.value.app && !f.ready.value &&
       f.failure?.value===404 && f.path && f.path.value!=='/ready') return 'path';
    return '';
  }

  function update(s,a) {
    const spec=cases[s.id];
    if(a.type==='reset') return start(s.id);
    if(s.phase==='done') return s;
    if(a.type==='observe') {
      const facts={...s.facts};
      for(const o of a.observations) {
        if(spec.rows){
          const index=Number(o.field.slice(3));
          const row=spec.rows[index];
          if(row && o.field==='row'+index && o.revision===s.revision && o.value===row[1+s.revision])
            facts[o.field]={...o,source:a.source};
          continue;
        }
        if(o.revision!==s.revision || o.namespace!=='default') continue;
        if(o.resource==='services' ? o.name!=='web' : !['web-1','web-2'].includes(o.name)) continue;
        facts[o.field]={...o,source:a.source};
      }
      const next={...s,facts,message:''};
      if(s.phase==='investigate' && evidence(next) && (spec.rows||facts.readyTargets?.value.length===0))
        next.phase='diagnose';
      if(s.phase==='verify' && spec.rows){
        next.verified=Boolean(facts['row'+(spec.verify??0)] && (spec.control==null||facts['row'+spec.control]));
      }else if(s.phase==='verify') next.verified=spec.cause==='selector'
        ? facts.readyTargets?.value.length===2 : facts.ready?.value===true;
      return next;
    }
    if(a.type==='coach'&&!spec.rows)return {...s,assisted:true};
    if(a.type==='hint' && ['investigate','diagnose'].includes(s.phase))
      return {...s,assisted:true,hintRequested:true,phase:'diagnose',message:''};
    if(a.type==='diagnose' && s.phase==='diagnose') {
      if(!evidence(s)) return {...s,message:'missing'};
      if(a.cause!==spec.cause || a.proof!==evidence(s)) return {...s,message:'conflict'};
      return {...s,phase:'fix',message:''};
    }
    if(a.type==='fix' && s.phase==='fix') {
      if(a.choice!==spec.cause) return {...s,message:'ineffective'};
      return {...s,phase:'verify',before:s.facts,facts:{},revision:s.revision+1,message:''};
    }
    if(a.type==='retry') {
      if(!s.revision) return {...s,message:'failed'};
      if(!s.verified) return {...s,message:'check'};
      if(cluster(s.id,s.revision).targets.length) return {...s,phase:'done',message:''};
    }
    return s;
  }
  window.INCIDENTS={cases,start,cluster,update};
})();
