// Loaded before ui.js. Resolve translated lesson titles and completion at render time.
const courseGuide=(()=>{
 const tr=(pt,en)=>LANG==='pt'?pt:en;
 const paths=[
  ['Fundamentos','Foundations',null,'Identifique os componentes do cluster e publique uma aplicação.','Identify cluster components and expose an application.','intro cluster images pods workloads service'],
  ['CKA','CKA',0,'Administre nós, armazenamento e permissões do cluster.','Manage nodes, storage and cluster permissions.','kubeadm sched storage network rbac nodefail trouble jsonpath'],
  ['CKAD','CKAD',0,'Configure uma aplicação, teste sua saúde e atualize a versão.','Configure an application, check its health and roll out a new version.','workloads config storage probes service rollout helm'],
  ['Redes','Networking',0,'Siga uma requisição e identifique onde o tráfego pode ser bloqueado.','Trace a request and identify where traffic can be blocked.','service network netpol cilium istio'],
  ['Diagnóstico','Troubleshooting',0,'Use sinais de saúde e eventos para localizar uma falha.','Use health signals and events to isolate a failure.','probes observ jsonpath sched nodefail trouble'],
  ['Operações avançadas','Advanced operations',1,'Planeje capacidade e automatize entregas no cluster.','Plan capacity and automate cluster delivery.','escala extend helm gitops entrega devsecops'],
  ['CKS','CKS',1,'Revise permissões e proteja a aplicação da imagem à execução.','Review permissions and protect applications from image to runtime.','ameacas rbac hardening sistema isolamento supply runtime']
 ];
 const dialog=document.createElement('dialog');
 dialog.id='course-guide';
 dialog.setAttribute('aria-labelledby','guide-title');
 document.body.append(dialog);
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();dialog.close()}
 });
 const title=p=>tr(p[0],p[1]);
 const lessons=p=>p[5].split(' ').map(id=>L.find(l=>l.id===id));
 const label=()=>tr('Trilhas','Learning paths');
 const glossary=()=>tr('Glossário','Glossary');
 // Termos em data/glossary.js, baixados quando a busca ou o glossário abrem.
 const FILE='data/glossary.js';
 const term=([name,also,at,url,pt,en])=>{const names=name.split('|');return{name:tr(names[0],names[1]||names[0]),names,also,at,url,text:tr(pt,en)}};
 const terms=()=>(window.K8S_GLOSSARY||[]).map(term).sort((a,b)=>normalize(a.name).localeCompare(normalize(b.name)));
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 // Primeiro quem começa pelo que foi digitado; depois quem só cita na definição.
 const rank=(x,v)=>{const words=[...x.names,...x.also.split(', ')].map(normalize);return words.some(w=>w===v)?0:words.some(w=>w.startsWith(v))?1:words.some(w=>w.includes(v))?2:normalize(x.text).includes(v)?3:9};
 const match=value=>{const v=normalize(value);return v?terms().map(x=>[rank(x,v),x]).filter(([r])=>r<9).sort(([a],[b])=>a-b).map(([,x])=>x):terms()};
 let active=null;
 function open(mode,value=''){
  const words=mode==='words';
  dialog.innerHTML=`<header><h2 id="guide-title">${words?glossary():label()}</h2><button type="button" aria-label="${tr('Fechar','Close')}">×</button></header><section></section>`;
  dialog.querySelector('button').onclick=()=>dialog.close();
  const body=dialog.querySelector('section');
  if(words){
   const hint=tr('Buscar termo, sigla ou definição','Search terms, acronyms or definitions');
   body.className='words';
   body.innerHTML=`<label><input type="search" aria-label="${hint}" placeholder="${hint}" autofocus></label><p class="count" role="status"></p><div></div>`;
   const input=body.querySelector('input'),here=cur&&L[cur[0]];
   const card=x=>{
    const [id,step]=x.at.split('-'),lesson=L.find(l=>l.id===id);
    const source=x.url.startsWith('https:')?x.url:'https://kubernetes.io/docs/'+x.url;
    return `<article><b>${esc(x.name)}</b><p>${esc(x.text)}</p>${lesson?`<a href="#${x.at}">${esc(lesson.title)} · ${tr('Passo','Step')} ${step}</a>`:''} ${!lesson||id==='escala'?`<a href="#sim/scaling">Playground</a>`:''} <a href="${esc(source)}" target="_blank" rel="noopener">${tr('Fonte oficial','Official source')} ↗</a></article>`;
   };
   input.value=value;
   input.oninput=()=>{
    const all=terms(),found=match(input.value),typed=normalize(input.value);
    body.querySelector('.count').textContent=!all.length?tr('Carregando…','Loading…'):typed?tr(`${found.length} de ${all.length} termos`,`${found.length} of ${all.length} terms`):tr(`${all.length} termos`,`${all.length} terms`);
    const near=typed||!here?[]:all.filter(x=>x.at.startsWith(here.id+'-')).sort((a,b)=>a.at.split('-')[1]-b.at.split('-')[1]);
    let letter='';
    body.querySelector('div').innerHTML=(near.length?`<h3>${tr('Nesta lição','In this lesson')}</h3>`+near.map(card).join(''):'')+
     found.map(x=>{const first=normalize(x.name)[0].toUpperCase(),head=!typed&&first!==letter?`<h3>${letter=first}</h3>`:'';return head+card(x)}).join('')||(all.length?`<p>${U_('noResults')}</p>`:'');
   };
   input.oninput();
   if(!window.K8S_GLOSSARY)window.K8S_load([FILE],()=>input.oninput());
  }else{
   body.innerHTML=paths.map((p,i)=>{
    const list=lessons(p),pre=p[2],done=list.filter(l=>DONE.has(l.id)).length;
    return `<details ${i===(active??0)?'open':''}><summary>${title(p)} <span>${done}/${list.length}</span></summary>
     <p>${tr(p[3],p[4])}</p><small>${pre===null?tr('Sem pré-requisitos','No prerequisites'):tr('Pré-requisito · ','Prerequisite · ')+title(paths[pre])}</small>
     <ol>${list.map(l=>`<li><a data-path="${i}" href="#${l.id}-1">${esc(l.title)}</a> ${DONE.has(l.id)?'✓':''}</li>`).join('')}</ol></details>`;
   }).join('');
  }
  dialog.showModal();
  dialog.scrollTop=0;
 }
 dialog.onclick=e=>{
  const a=e.target.closest('a[href^="#"]');
  if(!a)return;
  active=a.hasAttribute('data-path')?Number(a.dataset.path):null;
  dialog.close();
  drawer(false);
  if(cur)navigation(L[cur[0]]);
 };
 function navigation(lesson){
  document.getElementById('path-nav')?.remove();
  if(active===null)return;
  const p=paths[active],list=lessons(p),i=list.indexOf(lesson);
  if(i<0)return;
  const nav=document.createElement('nav');
  nav.id='path-nav';
  nav.setAttribute('aria-label',label());
  nav.innerHTML=`<button type="button">${title(p)} · ${i+1}/${list.length}</button>`+
   (i?`<a href="#${list[i-1].id}-1">← ${esc(list[i-1].title)}</a>`:'')+
   (list[i+1]?`<a href="#${list[i+1].id}-1">${esc(list[i+1].title)} →</a>`:'');
  nav.querySelector('button').onclick=()=>open('paths');
  document.getElementById('bookmarks').after(nav);
 }
 function menu(){
  return `<div class="guide-menu"><button type="button" data-guide="paths">${label()}</button><button type="button" data-guide="words">${glossary()}</button></div>`;
 }
 function result(t){
  const v=normalize(t);
  return v?match(t).filter(x=>rank(x,v)<2).slice(0,3).map(x=>`<button type="button" data-word="${esc(x.name)}">${glossary()} · ${esc(x.name)}<small>${esc(x.text)}</small></button>`).join(''):'';
 }

 return {menu,open,navigation,result,FILE};
})();
