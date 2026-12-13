// ADR-014. Keep a bounded log without collecting terminal input or lesson text.
(function (root) {
  'use strict';
  const key = 'k8s-evidence', limit = 2000;
  function record(rows) {
    if (!rows.length) return;
    try {
      const history = JSON.parse(localStorage.getItem(key) || '[]');
      const at = Date.now();
      history.push(...rows.map(([id,result,confidence])=>({id,result,at,...(confidence?{confidence}:{})})));
      localStorage.setItem(key,JSON.stringify(history.slice(-limit)));
      if (history.length>limit) root.K8SActivity?.archive(history.slice(0,-limit));
    } catch { api.failed = true; }
  }
  function incident(before,after,action) {
    const id='lab:'+before.id+':';
    const success=after.assisted?'assistido':'independente';
    if (before.phase==='investigate' && after.phase==='diagnose')
      record([[id+'pratica',success]]);
    if (action.type==='diagnose' && before.phase==='diagnose' && after.message!=='missing')
      record([[id+'diagnostico',after.phase==='fix'?success:'erro']]);
    if (action.type==='fix' && after.message==='ineffective') record([[id+'correcao','erro']]);
    if (before.phase==='verify' && after.phase==='done') record([[id+'correcao',success]]);
  }
  const api={key,limit,record,incident,failed:false};
  root.K8SEvidence=api;
})(window);
