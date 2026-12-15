/* Kubernetes Visual — js/boot.js (ADR-003)
   Carrega só os textos do idioma em uso e, depois deles, a aplicação, nesta ordem.
   Scripts clássicos inseridos com async=false executam na ordem de inserção, também em file://.
   O outro idioma é baixado só quando o usuário troca (window.K8S_loadLang). */
(function(){
  var locales=window.K8SLocales,query=new URLSearchParams(location.search).get('lang'),saved;
  try{saved=localStorage.getItem('k8s-lang')}catch(e){}
  var l=locales.choose(query,saved,navigator.language);
  if(locales.supports(query))try{localStorage.setItem('k8s-lang',l)}catch(e){}
  for(const code of locales.codes){
    const button=document.createElement('button'),short=document.createElement('b');
    button.type='button';button.setAttribute('role','menuitemradio');button.dataset.l=code;
    short.textContent=code.toUpperCase();
    button.append(short,locales.languages[code].name);
    document.getElementById('langM').append(button);
  }
  window.K8S_LANG=l;
  try{if(localStorage.getItem('k8s-side')==='0')document.body.classList.add('sidecol')}catch(e){}  // menu lateral recolhido
  function add(src,cb){var s=document.createElement('script');s.src=src;s.async=false;if(cb){s.onload=cb;s.onerror=cb}document.head.appendChild(s)}
  if(l==='my')add('i18n/my-data.js');
  ['i18n/'+l+'.js','js/content.js','js/renderer.js','js/recall/ui.js','js/guide.js','js/ui.js'].forEach(function(src){add(src)});
  /** Carrega scripts sob demanda, em ordem, e chama cb depois do último (ex.: o simulador). */
  var loaded={};
  window.K8S_load=function(list,cb){
    list=list.filter(function(s){return !loaded[s]});
    if(!list.length){cb();return}
    list.forEach(function(src,i){loaded[src]=1;add(src,i===list.length-1?cb:null)});
  };
  window.K8S_loadLang=function(lang,cb){
    if(!locales.supports(lang)){cb();return}
    if(window.TXT&&window.TXT[lang]&&window.TXT[lang].les){cb();return}
    if(lang==='my'&&!window.RECALL_MY)add('i18n/my-data.js');
    add('i18n/'+lang+'.js',cb);
  };
})();
