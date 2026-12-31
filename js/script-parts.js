// ADR-078. O navegador, os geradores e os testes executam as mesmas partes na mesma ordem.
(function(){
  'use strict';
  const groups=new Map();
  const lessons=['services','operations','storage','diagnostics','network','workloads',
    'security','mesh','ecosystem','delivery','practice'];
  for(const lang of ['pt','en']){
    const entry='i18n/'+lang+'.js';
    groups.set(entry,[entry,...lessons.map(name=>'i18n/'+lang+'/'+name+'.js')]);
  }
  const tasks=['storage','workloads','network','delivery','security','control','hardening'];
  groups.set('data/lab/tasks.js',['data/lab/tasks.js',...tasks.map(name=>'data/lab/tasks/'+name+'.js')]);
  groups.set('js/lab/ui.js',['js/lab/ui-oncall.js','js/lab/ui-drill.js','js/lab/ui-capacity.js','js/lab/ui.js']);
  window.K8S_scriptParts=files=>files.flatMap(file=>groups.get(file)||[file]);
})();
