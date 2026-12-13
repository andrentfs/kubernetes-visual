// Local civil days are consecutive even across DST transitions.
(function(root){
  'use strict';
  const key='k8s-activity',DAY=86400000;
  function day(at){
    const d=new Date(at);
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY;
  }
  function update(change){
    try {
      const a=JSON.parse(localStorage.getItem(key)||'{}');
      a.since??=Date.now();
      a.days??={};
      change(a);
      localStorage.setItem(key,JSON.stringify(a));
    } catch { api.failed=true; }
  }
  function bucket(a,n){
    return a.days[n]??=[0,0,0,0];
  }
  // Keep counts only for results that leave the bounded detailed log.
  function archive(events){
    if (!events.length) return;
    update(a=>{
      for (const e of events) {
        bucket(a,day(e.at))[['independente','assistido','erro'].indexOf(e.result)]++;
        a.trimmed=Math.max(a.trimmed||0,e.at);
      }
    });
  }
  function elapsed(start,end,last){
    if (end-start>65000) return 0;
    return Math.max(0,Math.min(end,last+60000)-start);
  }
  const api=root.K8SActivity={key,day,archive,elapsed,update};
  if (!root.document) return;
  let last=0,start=Date.now(),paused=false;
  const visible=()=>!document.hidden && document.hasFocus() && !paused && !document.querySelector('#study-export');
  function flush(){
    const end=Date.now(),ms=elapsed(start,end,last);
    if (ms>0) update(a=>{
      const d=new Date(end),midnight=d.setHours(0,0,0,0);
      const previous=Math.min(ms,Math.max(0,midnight-start));
      if (previous) bucket(a,day(start))[3]+=previous;
      bucket(a,day(end))[3]+=ms-previous;
    });
    start=end;
  }
  function stop(){flush();last=0;}
  function interact(){
    if (!visible()) return;
    const now=Date.now();
    if (now-last>60000) {flush();start=now;}
    last=now;
  }
  api.pause=value=>{stop();paused=value;};
  api.paused=()=>paused;
  api.flush=flush;
  for (const name of ['pointerdown','keydown','wheel','touchstart','scroll']) {
    root.addEventListener(name,interact,{passive:true,capture:true});
  }
  for (const name of ['blur','pagehide']) root.addEventListener(name,stop);
  document.addEventListener('visibilitychange',stop);
  root.setInterval(()=>{if (visible()) flush(); else stop();},10000);
  update(()=>{});
})(window);
