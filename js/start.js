/* Kubernetes Visual — js/start.js (ADR-041)
   Primeira pintura. Roda antes dos dados do curso: aplica o tema escolhido, escolhe o idioma, antecipa o download dos textos e,
   para quem chega na primeira lição, já mostra título, resumo e o texto do passo 1 (data/first.js, gerado).
   ui.js desenha tudo de novo por cima quando chega; os elementos são os mesmos, então nada muda de lugar. */
(function(){
  var locales=window.K8SLocales,query=new URLSearchParams(location.search).get('lang'),saved,last,done,seen;
  try{
    if(localStorage.getItem('k8s-theme')==='dark')document.documentElement.dataset.k8s='dark';
    saved=localStorage.getItem('k8s-lang');last=localStorage.getItem('k8s-last-step');
    done=JSON.parse(localStorage.getItem('k8s-done')||'[]').length;seen=localStorage.getItem('k8s-start');
  }catch(e){}
  var l=window.K8S_LANG=locales.choose(query,saved,navigator.language);
  if(locales.supports(query))try{localStorage.setItem('k8s-lang',l)}catch(e){}
  document.documentElement.lang=locales.languages[l].html;
  var hint=document.createElement('link');
  hint.rel='preload';hint.as='script';hint.href='i18n/'+l+'.js';
  document.head.appendChild(hint);
  document.body.classList.add('on');

  var f=(window.K8S_FIRST||{})[l],$=function(id){return document.getElementById(id)};
  if(!f)return;
  document.querySelectorAll('#tabs button').forEach(function(b){
    b.querySelector('span').textContent=f.tabs[b.dataset.v]||'';
    if(f.short[b.dataset.v])b.querySelector('span').dataset.s=f.short[b.dataset.v];
  });
  var route=location.hash.slice(1)||last||'intro-1';
  if(route!=='intro-1')return;
  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n}
  $('crumb').append('01. '+f.mod+' ',Object.assign(el('span','','/'),{style:'margin:0 6px'}),' ',el('b','',f.pos));
  $('title').textContent=f.t;$('lede').textContent=f.lede;
  var meta=el('span','lesson-meta');
  meta.append(el('span','chip a',f.chips[0]),el('span','chip b',f.chips[1]),el('span','chip c',f.chips[2]));
  $('chips').append(meta);
  var sh=el('div','sh');sh.append(el('span','',f.step),el('span','kind '+f.kind[0],f.kind[1]));
  $('step').append(sh,el('h2','',f.h));
  f.p.forEach(function(p){$('step').append(el('p','',p))});
  var call=el('div','call'),note=el('div');
  note.append(el('small','',f.key[0]),f.key[1]);
  call.append(document.createElementNS('http://www.w3.org/2000/svg','svg'),note);
  $('step').append(call);
  document.body.classList.add('filled');
  // Primeira visita: três caminhos para começar. Some ao escolher, fechar ou avançar (ui.js).
  if(!seen&&!done&&(!last||last==='intro-1')){
    document.querySelectorAll('#hello [data-t]').forEach(function(n){n.textContent=f.ui[n.dataset.t]||n.textContent});
    document.querySelector('#hello [data-ta]').setAttribute('aria-label',f.ui.helloX);
    $('hello').hidden=false;
  }
})();
