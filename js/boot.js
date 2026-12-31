/* Kubernetes Visual — js/boot.js (ADR-003)
   Carrega só os textos do idioma em uso e, depois deles, a aplicação, nesta ordem (ADR-041: em duas etapas).
   Scripts clássicos inseridos com async=false executam na ordem de inserção, também em file://.
   O outro idioma é baixado só quando o usuário troca (window.K8S_loadLang). */
(function(){
  const parts=window.K8S_scriptParts;
  var locales=window.K8SLocales,l=window.K8S_LANG;  // idioma escolhido em start.js
  for(const code of locales.codes){
    const button=document.createElement('button'),short=document.createElement('b');
    button.type='button';button.setAttribute('role','menuitemradio');button.dataset.l=code;
    short.textContent=code.toUpperCase();
    button.append(short,locales.languages[code].name);
    document.getElementById('langM').append(button);
  }
  try{if(localStorage.getItem('k8s-side')==='0')document.body.classList.add('sidecol')}catch(e){}  // menu lateral recolhido
  function add(src,cb){var s=document.createElement('script');s.src=src;s.async=false;if(cb){s.onload=cb;s.onerror=cb}document.head.appendChild(s)}
  // 1ª etapa: o que desenha a lição. 2ª etapa (ADR-041): perguntas e terminal, só depois que a lição está na tela,
  // para não disputarem a rede com ela. ui.js recebe o aviso em K8S_extras.
  var lesson=['i18n/'+l+'.js','js/content.js','js/renderer.js','js/guide.js','js/ui.js'];
  var extras=['data/recall/exams.js']
    .concat([1,2,3,4,5,6,7].map(function(m){return'data/recall/m0'+m+'.js'}))
    .concat(['activity','evidence','srs'].map(function(f){return'js/recall/'+f+'.js'}))
    .concat(['lessons','practice','files','completion','jsonpath','query','objects','shell','deployment','guide','editor','engine'].map(function(f){return'js/term/'+f+'.js'}))
    .concat('js/recall/ui.js');
  function addAll(list,cb){list.forEach(function(src,i){add(src,i===list.length-1?cb:null)})}
  if(l==='my')add('i18n/my-data.js');
  addAll(parts(lesson),function(){addAll(extras,function(){if(window.K8S_extras)window.K8S_extras()})});
  /** Carrega scripts sob demanda, em ordem, e chama cb quando todos já rodaram (ex.: o simulador).
      Uma lista pedida de novo antes de terminar espera a primeira, em vez de baixar outra vez. */
  var loaded={};
  window.K8S_load=function(list,cb){
    var left=1,done=function(){if(!--left)cb()};
    parts(list).forEach(function(src){
      if(loaded[src]===true)return;
      left++;
      if(loaded[src]){loaded[src].push(done);return}
      loaded[src]=[done];
      add(src,function(){var wait=loaded[src];loaded[src]=true;wait.forEach(function(f){f()})});
    });
    done();
  };
  window.K8S_loadLang=function(lang,cb){
    if(!locales.supports(lang)){cb();return}
    if(lang===l){cb();return}
    if(lang==='my'&&!window.RECALL_MY)add('i18n/my-data.js');
    window.K8S_load(['i18n/'+lang+'.js'],cb);
  };
})();
