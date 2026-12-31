/* Kubernetes Visual — js/ui.js
   Interface: navegação, passos, busca, progresso, CKA/CKAD, tema, idioma, terminal e inicialização.
   Script clássico (não módulo): as declarações de topo são compartilhadas entre os arquivos js/*.js,
   que precisam ser carregados nesta ordem: geometry → content → renderer → ui. */
/* ---------- UI ---------- */
/* "Na prova" com abas CKA / CKAD; a escolha fica salva em k8s-exam */
let EXSEL=(()=>{try{return localStorage.getItem('k8s-exam')||'cka'}catch(e){return'cka'}})(),EXLES=null,EXPICK=null;
function renderExam(les){EXLES=les;const E=$('#exam');const ex={cka:les.exam,ckad:les.examD,cks:les.examS};const sel=CERTS_TAB(ex,EXSEL,EXPICK===les.id);E.hidden=!sel;if(E.hidden)return;
 const cur=ex[sel];
 E.innerHTML=`<h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 8 5-3 5 3-1.5-8"/></svg>${U_('examT')}<span class="exseg" role="group" aria-label="${esc(U_('examT'))}">${['cka','ckad','cks'].map(k=>`<button type="button" data-x="${k}" aria-pressed="${k===sel}">${k.toUpperCase()}</button>`).join('')}</span></h3>`+
 (cur?`<ul>${cur.t.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${cur.c?`<div class="exc">${cur.c.map(c=>`<code>${esc(c)}</code>`).join('')}</div>`:''}`:`<p class="exno">${esc(U_('examNo').replace('{e}',sel.toUpperCase()))}${(o=>o.length?' '+esc(U_('examSee').replace('{o}',o.join(', '))):'')(['cka','ckad','cks'].filter(k=>ex[k]).map(k=>k.toUpperCase()))}</p>`)}
$('#exam').addEventListener('click',e=>{const b=e.target.closest('button[data-x]');if(!b)return;EXSEL=b.dataset.x;try{localStorage.setItem('k8s-exam',EXSEL)}catch(_){}if(EXLES){EXPICK=EXLES.id;renderExam(EXLES)}});

function refLine(){const r=window.K8S_REF;if(!r)return'';const d=new Date(r.checked+'T12:00:00').toLocaleDateString(window.K8SLocales.languages[LANG].date,{day:'numeric',month:'short',year:'numeric'});return`<p class="refv">${esc(U_('refVer').replace('{v}',r.version).replace('{d}',d))} <a href="${r.source}" target="_blank" rel="noopener">${esc(U_('refSrc'))}</a></p>`}
/** Recolhe/mostra o menu lateral em telas largas (≥ 1280 px); a escolha fica salva (k8s-side).
    Fechar: alça com seta na borda direita do menu (#sideH). Abrir: botão ☰ do topo (#menu). */
const WIDE=()=>matchMedia('(min-width:1280px)').matches;
function sideLabels(){const col=document.body.classList.contains('sidecol'),h=$('#sideH'),m=$('#menu'),o=$('#railOpen');if(o)o.setAttribute('aria-expanded',String(!col));if(h){h.setAttribute('aria-expanded',String(!col));h.setAttribute('aria-label',U_('sideHide'));h.title=U_('sideHide')+' ( [ )'}if(m&&WIDE()){m.setAttribute('aria-expanded',String(!col));m.setAttribute('aria-label',U_('sideShow'));m.title=U_('sideShow')+' ( [ )'}}
function toggleSide(){closeFly();const col=document.body.classList.toggle('sidecol');try{localStorage.setItem('k8s-side',col?'0':'1')}catch(e){}sideLabels();(col?$('#railOpen'):$('#sideH'))?.focus({preventScroll:true})}
const side=$('#side');
$('#sideH').addEventListener('click',toggleSide);
$('#rail').addEventListener('click',e=>{const b=e.target.closest('.rb');if(!b)return;if(b.id==='railOpen'){toggleSide();return}const mi=+b.dataset.m;$('#fly').toggleAttribute('data-instant',e.detail===0);FLY===mi?closeFly(true):openFly(mi)});
$('#fly').addEventListener('click',e=>{const b=e.target.closest('.les');if(b){closeFly();if(b.dataset.i!==undefined)go(+b.dataset.i,0);return}const a=e.target.closest('[data-full]');if(a){const mi=+a.dataset.full;openMods.add(mi);toggleSide();buildSide()}});
$('#fly').addEventListener('keydown',e=>{if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();e.stopPropagation();const it=[...$('#fly').querySelectorAll('.les')],k=it.indexOf(document.activeElement);it[(k+(e.key==='ArrowDown'?1:-1)+it.length)%it.length].focus()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&FLY>=0){e.stopPropagation();closeFly(true)}},true);
document.addEventListener('pointerdown',e=>{if(FLY>=0&&!e.target.closest('#fly,#rail'))closeFly()});
addEventListener('resize',()=>{if(FLY>=0)closeFly()});
let DONE=new Set();try{DONE=new Set(JSON.parse(localStorage.getItem('k8s-done')||'[]'))}catch(e){}
const openMods=new Set();
const FOLD=c=>`<svg class="fold" viewBox="0 0 20 16"><path d="M1.5 3.2c0-.9.7-1.7 1.7-1.7h4.4l1.8 2h7.4c.9 0 1.7.7 1.7 1.7v8c0 .9-.8 1.7-1.7 1.7H3.2c-1 0-1.7-.8-1.7-1.7Z" fill="${c}" stroke="var(--ink)" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const DOC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 2h8l4 4v16H6Z"/><path d="M14 2v4h4"/></svg>',DOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
// Extra activity, intentionally outside L, DONE and lesson counts.
const playground=(mi,fly=false)=>mi===6?`<a class="les playground-link" ${fly?'role="menuitem"':''} href="#sim/scaling">▶ <span>${LANG==='pt'?'Playground de Autoscaling':'Autoscaling Playground'}</span></a>`:'';
const buildSide=()=>{const li0=cur?cur[0]:-1,mods=TX().mods,nC=CORE().length,dC=doneCore(),xm=mi=>L.some(l=>l.mod===mi&&l.x),cnt=mi=>{const ls=L.filter(l=>l.mod===mi);return[ls.filter(l=>DONE.has(l.id)).length,ls.length]};
 if(cur)openMods.add(L[cur[0]].mod);
 side.innerHTML=`<div class="th">${FOLD('var(--ink)')}${U_('course')}<span>${nC} ${U_('lessons')}</span></div>`+courseGuide.menu()+mods.map((m,mi)=>{const[d,t]=cnt(mi);return`<details data-m="${mi}" ${openMods.has(mi)?'open':''}><summary><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>${FOLD(FOLDC[mi%FOLDC.length])}${xm(mi)?`<b class="mt">0${mi+1}. ${esc(m)}<i class="xtag">${esc(U_('extraTag'))}</i></b>`:`0${mi+1}. ${esc(m)}`}<span>${d}/${t}</span></summary><div class="lsl">${L.map((l,li)=>l.mod===mi?`<button class="les ${li===li0?'on':''} ${DONE.has(l.id)?'done':''}" type="button" data-i="${li}" ${li===li0?'aria-current="page"':''}>${DONE.has(l.id)?DOCK:DOC}<span>${esc(l.title)}</span></button>`:'').join('')}${playground(mi)}</div></details>`}).join('')+
 `<div class="card progc"><div class="ph">${U_('progress')}<span>${dC} / ${nC}</span></div><div class="pbar"><i style="width:${dC/nC*100}%"></i></div><ul>${mods.map((m,mi)=>{if(xm(mi))return'';const[d,t]=cnt(mi);return`<li><b style="--p:${d/t*100}%"></b><em class="pl">${esc(m)}</em><span>${d}/${t}</span></li>`}).join('')}</ul></div>`+refLine()+`<div class="sidecred">${document.querySelector('.bar .credit').outerHTML}</div>`;
 side.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{const m=+d.dataset.m;d.open?openMods.add(m):openMods.delete(m)}));buildRail(mods,cnt,li0)};
/* ---------- Menu recolhido: coluna de ícones + submenu por módulo ---------- */
const FOLDC=['#7fb0ea','#8cc97a','#f0a868','#e58a7f','#ab95e2','#e3c25a','#6cc4b8'];
let FLY=-1;
function buildRail(mods,cnt,li0){
 const r=$('#rail');if(!r)return;const curMod=li0>=0?L[li0].mod:-1,R=2*Math.PI*15,nC=CORE().length,dC=doneCore(),pd=dC/nC;
 r.setAttribute('aria-label',U_('sideShow'));
 r.innerHTML=`<button type="button" class="rb top" id="railOpen" data-tip="${esc(U_('sideShow'))} ( [ )" aria-label="${esc(U_('sideShow'))}" aria-controls="side" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 7 5 5-5 5M13 7l5 5-5 5"/></svg></button><hr>`+
  mods.map((m,mi)=>{const[d,t]=cnt(mi),tip=`0${mi+1}. ${m}${L.some(l=>l.mod===mi&&l.x)?' · '+U_('extraTag'):''} · ${d}/${t}`;return`<button type="button" class="rb${mi===curMod?' cur':''}${mi===FLY?' open':''}" data-m="${mi}" data-tip="${esc(tip)}" aria-label="${esc(tip)}" aria-haspopup="true" aria-expanded="${mi===FLY}">${FOLD(FOLDC[mi%FOLDC.length])}<small>0${mi+1}</small><i class="${d===t?'ok':d?'':'z'}" aria-hidden="true">${d===t?'✓ ':''}${d}/${t}</i></button>`}).join('')+
  `<hr><div class="ring" data-tip="${esc(U_('railProg').replace('{d}',dC).replace('{t}',nC))}" tabindex="0" role="img" aria-label="${esc(U_('railProg').replace('{d}',dC).replace('{t}',nC))}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="18" cy="18" r="15" fill="none" stroke="var(--green3)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(pd*R).toFixed(1)} ${R.toFixed(1)}" transform="rotate(-90 18 18)"/></svg><b>${dC}/${nC}</b></div>`;
 if(FLY>=0){$('#fly').setAttribute('data-instant','');openFly(FLY,false)}
 sideLabels();
}
function openFly(mi,focus=true){
 const f=$('#fly'),b=$(`#rail .rb[data-m="${mi}"]`);if(!f||!b)return;FLY=mi;
 const li0=cur?cur[0]:-1,ls=L.map((l,li)=>[l,li]).filter(([l])=>l.mod===mi),d=ls.filter(([l])=>DONE.has(l.id)).length;
 f.innerHTML=`<div class="fh">${FOLD(FOLDC[mi%FOLDC.length])}<b>0${mi+1}. ${esc(TX().mods[mi])}</b>${ls.some(([l])=>l.x)?`<i class="xtag">${esc(U_('extraTag'))}</i>`:''}<span>${d}/${ls.length}</span></div><div class="fl" role="menu">`+
  ls.map(([l,li])=>`<button type="button" role="menuitem" class="les ${li===li0?'on':''} ${DONE.has(l.id)?'done':''}" data-i="${li}" ${li===li0?'aria-current="page"':''}>${DONE.has(l.id)?DOCK:DOC}<span>${esc(l.title)}</span></button>`).join('')+
  playground(mi,true)+`</div><div class="ff"><span>${esc(U_('flyEsc'))}</span><button type="button" class="lk" data-full="${mi}">${esc(U_('flyAll'))}</button></div>`;
 f.hidden=false;
 document.querySelectorAll('#rail .rb[data-m]').forEach(x=>{const on=+x.dataset.m===mi;x.classList.toggle('open',on);x.setAttribute('aria-expanded',String(on))});
 const r=b.getBoundingClientRect(),h=f.offsetHeight;f.style.left=`${Math.round(r.right+12)}px`;f.style.top=`${Math.round(Math.max(72,Math.min(r.top-10,innerHeight-h-12)))}px`;
 f.style.setProperty('--ay',`${Math.round(r.top+r.height/2-parseFloat(f.style.top))}px`);
 if(focus)(f.querySelector('.les.on')||f.querySelector('.les')).focus({preventScroll:true});
}
function closeFly(back){const f=$('#fly');if(!f||f.hidden)return;f.hidden=true;const mi=FLY;FLY=-1;document.querySelectorAll('#rail .rb[data-m]').forEach(x=>{x.classList.remove('open');x.setAttribute('aria-expanded','false')});if(back)$(`#rail .rb[data-m="${mi}"]`)?.focus({preventScroll:true})}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const SV_SPARK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
const SV_GOOD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>';
const SV_WARN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>';
const MI={u:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .5 3.5 2.5 3.5 6"/>',r:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',c:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>',e:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',s:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>',p:'<path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path d="M3 7l9 5 9-5M12 12v10"/>',t:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',v:'<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',o:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'};
const micon=l=>{l=l.toLowerCase();const k=l.includes('usu')?'u':l.includes('req')?'r':l.includes('cpu')?'c':l.includes('erro')||l.includes('fora')?'e':l.includes('node')||l.includes('servid')?'s':l.includes('pod')||l.includes('contain')||l.includes('endpoint')||l.includes('pront')||l.includes('desej')?'p':l.includes('vers')||l.includes('ip')?'v':l.includes('disp')?'t':'o';return`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${MI[k]}</svg>`};
// Local navigation preferences are independent of assessment data.
function savedStep(route){
 const match=typeof route==='string' && /^([a-z]+)-([1-9]\d*)$/.exec(route);
 const lesson=match && L.find(l=>l.id===match[1]);
 const step=lesson && lesson.steps[Number(match[2])-1];
 return step ? {route,lesson,step,index:match[2]} : null;
}
/** Boas-vindas da primeira visita (start.js decide se aparece). Some ao escolher, fechar ou mudar de passo. */
function endHello(){const h=$('#hello');if(!h||h.hidden)return;h.hidden=true;try{localStorage.setItem('k8s-start','1')}catch(e){}fitSoon()}
$('#hello').addEventListener('click',e=>{if(e.target.closest('a,button'))endHello()});
function resumeLesson(){
 try{
  const last=savedStep(localStorage.getItem('k8s-last-step'));
  if(!last)return;
  window._lastLesson=last.route;
  if(!location.hash)history.replaceState(history.state,'','#'+last.route);
 }catch{}
}
function lessonBookmarks(route){
 const pt=LANG==='pt',key='k8s-bookmarks';
 let saved=[];
 try{
  const data=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(data))saved=[...new Set(data.filter(savedStep))];
 }catch{}
 let bar=$('#bookmarks');
 if(!bar){
  bar=document.createElement('div');
  bar.id='bookmarks';
  $('.trk').append(bar);
 }
 const toggle=document.createElement('button'),menu=document.createElement('details');
 const status=document.createElement('span');
 status.setAttribute('role','status');
 toggle.type='button';
 bar.replaceChildren(toggle,menu,status);
 function draw(){
  const active=saved.includes(route);
  toggle.textContent=(active?'★ ':'☆ ')+(pt?'Favoritar passo':'Bookmark step');
  toggle.setAttribute('aria-pressed',String(active));
  menu.hidden=!saved.length;
  const summary=document.createElement('summary');
  summary.textContent=(pt?'Favoritos':'Bookmarks')+' · '+saved.length;
  menu.replaceChildren(summary);
  for(const id of saved){
   const item=savedStep(id),link=document.createElement('a');
   link.href='#'+id;
   link.textContent=item.lesson.title+' · '+item.index+' · '+item.step.h;
   if(id===route)link.setAttribute('aria-current','step');
   menu.append(link);
  }
 }
 toggle.onclick=()=>{
  const next=saved.includes(route)?saved.filter(id=>id!==route):[route,...saved];
  try{localStorage.setItem(key,JSON.stringify(next))}
  catch{status.textContent=pt?'Não foi possível salvar neste navegador.':'Could not save in this browser.';return}
  saved=next;
  status.textContent='';
  draw();
 };
 draw();
}

function parse(){const m=/^#([a-z]+)-(\d+)$/.exec(location.hash);let li=0,si=0;if(m){const k=L.findIndex(l=>l.id===m[1]);if(k>=0){li=k;si=Math.min(Math.max(+m[2]-1,0),L[k].steps.length-1)}}return[li,si]}
let PEND=null; // posição pedida por go() antes do hashchange chegar (teclas rápidas)
const go=(li,si)=>{PEND=[li,si];location.hash=window._lastLesson=`${L[li].id}-${si+1}`};
const CT=()=>window.CERTTXT[LANG];let VIEW='learn';
let CHK=new Set();try{CHK=new Set(JSON.parse(localStorage.getItem('k8s-chk')||'[]'))}catch(e){}
const lidx=id=>L.findIndex(l=>l.id===id);
/** Provas práticas na página da certificação (ADR-044): as tarefas de cada competência e a prova completa. */
function element(tag,cls,...children){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 el.append(...children);
 return el;
}
function certView(k){
 const C=window.CERTS[k],T=CT(),X=T[k],cols=['#cfe1f6','#fcd4ad','#d1e9c2','#e2d6f4','#fde3a7','#f6c9cf'];
 const root=document.createDocumentFragment();
 const hero=element('section','card chero'),bar=element('div','wbar');
 const domains=element('section','card csec',element('h2','',T.ui.domains),bar);
 const side=element('aside','cside');
 side.style.cssText='display:grid;gap:18px';
 const plans=[...C.weights].sort((p,q)=>q[1]-p[1]).map(([d,w])=>X.dom[d]+' · '+w+'%');
 let done=0,total=0,cov=0;
 C.weights.forEach(([d,w],i)=>{
  const fill=element('b'),sw=element('i','sw');
  fill.style.background=sw.style.background=cols[i];
  fill.style.width=w/30*100+'%';
  bar.append(element('div','wrow',element('span','',X.dom[d]),element('i','',fill),element('em','',w+'%')));
  const list=element('ul','comp');
  domains.append(element('div','dom',element('h3','',sw,X.dom[d],element('span','pct',w+'% '+T.ui.weight)),list));
  for(const [c,ls,st,pl] of C.comp[d]){
   const check=element('input'),links=element('div','lk');
   check.type='checkbox';check.dataset.c=k+':'+d+':'+c;
   check.checked=CHK.has(check.dataset.c);check.setAttribute('aria-label',T.ui.mark);
   total++;if(check.checked)done++;
   cov+=w*(st==='full'?1:st==='partial'?0.5:0)/C.comp[d].length;
   for(const lesson of ls){
    const index=lidx(lesson);if(index<0)continue;
    const button=element('button','',L[index].title);
    button.type='button';button.dataset.go=index;links.append(button);
   }
   if(st!=='full'&&pl)links.append(element('span','','+ '+T.plan[pl]));
   for(const [id,x] of Object.entries(window.K8SLABTASKS||{})){
    if(x[3][k]!==d+'-'+c||!/^[a-z0-9-]+$/.test(id))continue;
    const link=element('a','lktask',U_('labTask')+': '+x[LANG==='pt'?0:1]);
    link.href='#sim/lab/'+id;links.append(link);
   }
   const status=['full','partial','planned'].includes(st)?st:'planned';
   list.append(element('li','',check,element('div','',X.c[c],links),element('span','tag '+status,T.st[status])));
  }
 });
 const ring=element('div','ring2'),progress=element('i');
 ring.innerHTML='<svg viewBox="0 0 104 104"><circle cx="52" cy="52" r="44" fill="none" stroke="var(--line)" stroke-width="12"/><circle cx="52" cy="52" r="44" fill="none" stroke="var(--green3)" stroke-width="12" stroke-linecap="round" transform="rotate(-90 52 52)"/><text x="52" y="58" text-anchor="middle" style="font:800 18px JetBrains Mono,monospace;fill:var(--ink)"></text></svg>';
 const circumference=88*Math.PI;
 ring.querySelector('circle + circle').setAttribute('stroke-dasharray',(circumference*cov/100).toFixed(1)+' '+circumference.toFixed(1));
 ring.querySelector('text').textContent=Math.round(cov)+'%';
 progress.style.width=(total?done/total*100:0)+'%';progress.style.background='var(--k8s)';
 ring.append(element('div','',element('b','',T.ui.coverage),element('small','',done+'/'+total+' '+T.ui.studied),element('div','pbar',progress)));
 hero.append(element('div','',element('div','crumb',T.tabs[k]),element('h1','',X.t),element('p','',X.lede)),ring);
 const lab=element('section','card csec labgo',element('h2','',U_('labTitle')),element('p','',U_('labText')));
 let best;try{best=JSON.parse(localStorage.getItem('k8s-lab')||'null')?.best?.[k]}catch{}
 if(Array.isArray(best))lab.append(element('p','',element('b','',U_('labBest')+': '+Number(best[0])+'%')));
 const start=element('a','pop go',U_('labStart')),train=element('a','pop',U_('labTrain'));
 start.href='#sim/exam/'+k;train.href='#sim/lab';
 lab.append(element('div','lxActs',start,train));
 const facts=element('dl','facts'),tips=element('div','tips'),road=element('ul','rm');
 for(const [a,b] of X.facts)facts.append(element('div','',element('dt','',a),element('dd','',b)));
 for(const [a,b] of X.tips)tips.append(element('div','tip',element('b','',a),element('p','',b)));
 plans.forEach((p,i)=>road.append(element('li','',element('i','',i+1),p)));
 side.append(lab);
 for(const [title,content] of [[T.ui.facts,facts],[T.ui.tips,tips],[T.ui.roadmap,road]])
  side.append(element('section','card csec',element('h2','',title),content));
 const meta=window.CERTS_META||{},source=element('a','','github.com/cncf/curriculum');
 source.href='https://github.com/cncf/curriculum';source.target='_blank';source.rel='noopener';
 const date=new Date((meta.checked||'2026-11-27')+'T12:00:00').toLocaleDateString(window.K8SLocales.languages[LANG].date,{day:'numeric',month:'short',year:'numeric'});
 root.append(hero,element('div','cgrid',domains,side),element('p','csrc',T.ui.src.replace('{f}',meta.files?.[k]||'').replace('{d}',date)+' ',source));
 return root;
}
// Laboratórios e simuladores fazem parte de “Praticar”; a revisão tem menu próprio.
const TABOF={incident:'practice',scaling:'practice',yaml:'practice',lab:'practice'};
function tabLabels(v){document.querySelectorAll('#tabs button').forEach(b=>{const k=b.dataset.v,n=b.querySelector('span'),short=CT().short?.[k];n.textContent=CT().tabs[k];b.setAttribute('aria-label',CT().tabs[k]);b.title=CT().tabs[k];short?n.dataset.s=short:delete n.dataset.s;b.setAttribute('aria-current',k===(TABOF[v]||v)?'page':'false')})}
function setView(v){
 if(v!=='quiz'&&window.QUIZ)QUIZ.close();
 VIEW=v;document.body.classList.toggle('vcert',v!=='learn');
 const panel=$('#cert');
 panel.hidden=v==='learn';
 if(v==='learn')panel.replaceChildren();
 tabLabels(v);
 if(!['cka','ckad','cks'].includes(v))return;
 const draw=()=>{
  if(VIEW!==v)return;
  panel.replaceChildren(certView(v));document.title=CT()[v].t;applyUI();
 };
 draw();
 if(!window.K8SLABTASKS)window.K8S_load(['data/lab/index.js'],draw);
}
/** Simulados KCNA/KCSA: carregados sob demanda na primeira vez que a aba abre. */
function openQuiz(sub){setView('quiz');window.K8S_load(['data/quiz/kcna.js','data/quiz/kcsa.js','js/quiz/ui.js'],()=>{if(VIEW==='quiz'&&window.QUIZ)QUIZ.open(sub)})}
/** Página “Praticar”. Os laboratórios abertos a partir dela voltam para ela (labExit). */
const PRACTICE_FILES=['js/sim/incidents.js','js/sim/catalog.js','data/lab/index.js','js/practice.js'];
/** Provas práticas e treino por tarefa (ADR-043). */
const LAB_FILES=['assets/vendor/js-yaml/js-yaml.umd.min.js','data/lab/schema.js','data/lab/explain.js','data/lab/help.js','data/lab/host.js','data/lab/tasks.js','js/lab/cluster.js','js/lab/kubectl.js','js/lab/kustomize.js','js/lab/host.js','js/lab/helm.js','assets/vendor/re2js/index.umd.js','js/lab/session.js','js/lab/vim.js','js/lab/oncall.js','js/lab/capacity.js','js/lab/ui.js'];
let LABBACK=false;
window.labExit=(href,label)=>LABBACK?['#'+U_('practiceHash'),CT().tabs.practice]:[href,label];
function openPractice(){
 window.ScalingUI?.close();window.INCIDENTUI?.close();if(window.SIMUI?.active)SIMUI.close();window.K8STERM?.cancelOutput();
 cur=null;setView('practice');applyUI();
 window.K8S_load(PRACTICE_FILES,()=>{if(VIEW==='practice')window.PRACTICE?.open($('#cert'))});
 scrollTo(0,0);
}
function openSim(id){
  setView('learn');tabLabels('practice');
  const files=['js/sim/engine.js','js/sim/nodefail.js','js/sim/ui.js'];
  if(id==='packet')files.push('js/sim/packet.js','js/sim/packet-ui.js');
  if(id==='compare')files.push('js/sim/disruptions.js','js/sim/compare.js');
  window.K8S_load(files,()=>location.hash==='#sim/'+id&&window.SIMUI&&SIMUI.open(id));
}
/* Perguntas e terminal chegam depois da lição (ADR-041). Até lá dá para ler e navegar; as rotas que precisam deles esperam. */
let EXTRAS=false,HELD=false;
// Avisar um erro: abre uma issue já preenchida com o lugar. Só sai do site se a pessoa clicar.
const reportUrl=(where,hash)=>'https://github.com/andrentfs/kubernetes-visual/issues/new?'+new URLSearchParams({template:'content_error.md',title:`[${U_('reportTag')}] ${where}`,
 body:`**${U_('reportWhere')}:** ${where}\nhttps://andrentfs.github.io/kubernetes-visual/?lang=${LANG}#${hash}\n\n**${U_('reportWhat')}:**\n\n\n**${U_('reportFix')}:**\n\n\n**${U_('reportSrc')}:**\n`});
window.reportLink=(where,hash,label)=>`<a class="report" target="_blank" rel="noopener" href="${esc(reportUrl(where,hash))}">${esc(label)} ↗</a>`;
const NOWAIT=/^(?:$|cka$|ckad$|cks$|[a-z]+-\d+$)/;
function holdView(){HELD=true;document.body.classList.add('vcert','painted');$('#cert').hidden=false;$('#cert').innerHTML=`<p class="wait" role="status">${esc(U_('loading'))}</p>`;tabLabels();applyUI()}
function runBtn(les){
 if(!EXTRAS||!window.K8STERM||!K8STERM.has(les.id))return null;
 const button=element('button','','▶');
 button.type='button';button.id='runT';button.title=K8STERM.T().run;
 return button;
}
function renderLessonStep(les,st,si){
 const kind=Object.hasOwn(TX().kinds,st.k)?st.k:'conceito';
 const header=element('div','sh',element('span','',U_('step').toUpperCase()+' '+(si+1)+' / '+les.steps.length),
  element('span','kind '+kind,TX().kinds[kind]));
 const content=document.createDocumentFragment();
 content.append(header,element('h2','',st.h));
 for(const p of st.p)content.append(element('p','',p));
 if(st.tbl){
  const head=element('tr'),body=element('tbody');
  for(const label of st.tbl.h)head.append(element('th','',label));
  for(const row of st.tbl.r){
   const tr=element('tr');
   row.forEach((cell,i)=>tr.append(element(i?'td':'th','',cell)));
   body.append(tr);
  }
  const wrap=element('div','tbl',element('table','',element('thead','',head),body));
  if(st.tbl.note)wrap.append(element('p','note',st.tbl.note));
  content.append(wrap);
 }
 for(const [key,icon] of [['key',SV_SPARK],['good',SV_GOOD],['warn',SV_WARN]]){
  if(!st[key])continue;
  const call=element('div',key==='key'?'call':'call '+key);
  call.innerHTML=icon;
  call.append(element('div','',element('small','',U_(key)),st[key]));
  content.append(call);
 }
 if(st.chg){
  const list=element('ul');
  for(const [s,t] of st.chg)list.append(element('li','',element('i',s==='+'?'p':s==='-'?'m':'t',s==='~'?'↝':s),t));
  content.append(element('div','chg',element('small','',U_('changed')),list));
 }
 if(st.cmd){
  const cmd=element('div',st.cmd.length>60?'cmd long':'cmd',element('code','',st.cmd));
  const run=runBtn(les),copy=element('button','',U_('copy'));
  copy.type='button';copy.id='copy';
  if(run)cmd.append(run);
  cmd.append(copy);content.append(cmd);
 }
 $('#step').replaceChildren(content);
}
function stepExtras(les,li,si,st){
 if(!EXTRAS)return;
 if(!$('#runT')&&$('#copy')){const run=runBtn(les);if(run)$('#copy').before(run)}
 if(window.RECALLUI){RECALLUI.afterRender(les,li,si);RECALLUI.mount()}
 if(window.K8STERM){const o=LANG;LANG='en';let se;try{se=st.s()}finally{LANG=o}K8STERM.step({lesson:les.id,step:si,title:st.h,cmd:st.cmd,sc:se,lang:LANG,hostOf})}
}
function show(){PEND=null;const hv=location.hash.slice(1);if(!EXTRAS&&!NOWAIT.test(hv)){holdView();return}if(window.RECALLUI)RECALLUI.close();window.LABUI?.close();
 LABBACK=/^sim\//.test(hv)&&(VIEW==='practice'||LABBACK&&VIEW!=='learn');
 if(hv==='praticar'||hv==='practice'){openPractice();return}
 const drill=/^sim\/oncall(?:\/(0[1-9]|1[01]|12(?:\/[1-9])?))?$/.exec(hv);
 const scaling=/^sim\/scaling(?:\/(vpa|queue|oncall))?$/.exec(hv);
 window.ScalingUI?.close();
 if(scaling||drill){
  window.INCIDENTUI?.close();
  if(window.SIMUI?.active)SIMUI.close();
  window.K8STERM.cancelOutput();
  cur=null;setView('scaling');applyUI();
  window.K8S_load(['js/sim/engine.js','js/sim/scaling.js','js/sim/scaling-ui.js',...(drill?['js/ai-share.js','js/sim/shift.js']:[])],()=>{
   if(location.hash==='#'+hv)window.ScalingUI?.open(drill?'drill':scaling[1],drill?.[1]||'01');
  });
  return;
 }
 const lab=/^sim\/incident\/(0[1-9]|1[0-6]|surprise|timed)$/.exec(hv);
 if(lab){
  if(window.SIMUI?.active)SIMUI.close();
  window.K8STERM.cancelOutput();
  cur=null;setView('incident');applyUI();
  window.K8S_load(['js/sim/incidents.js','js/sim/catalog.js','js/sim/incident-ui.js'],()=>{
   const active=/^#sim\/incident\/(0[1-9]|1[0-6]|surprise|timed)$/.exec(location.hash);
   if(active)window.INCIDENTUI?.open(active[1]);
  });
  return;
 }
 window.INCIDENTUI?.close();
 const exam=/^sim\/(lab(?:\/[a-z-]+)?|exam\/(?:cka|ckad|cks))$/.exec(hv);
 if(exam){
  if(window.SIMUI?.active)SIMUI.close();
  window.K8STERM.cancelOutput();
  cur=null;setView('lab');applyUI();
  window.K8S_load(LAB_FILES,()=>{if(location.hash==='#'+hv)window.LABUI?.open(exam[1])});
  scrollTo(0,0);
  return;
 }
 const yaml=/^sim\/yaml(?:\/(image|service|port|ingress|probe|cpu))?$/.exec(hv);
 if(yaml){
  if(window.SIMUI?.active)SIMUI.close();
  window.K8STERM.cancelOutput();
  cur=null;setView('yaml');applyUI();
  window.K8S_load(['js/sim/yaml.js'],()=>{
   if(location.hash==='#'+hv)window.YAMLUI?.open(yaml[1]);
  });
  return;
 }
 if(/^(revisao|review|consistencia|consistency|prontidao|readiness|mapa|map|desempenho|performance|estudar|reteste)(\/|$)/.test(hv)){if(window.SIMUI&&SIMUI.active){SIMUI.close()}cur=null;RECALLUI.openReview(hv);return}if(hv==='quiz'||hv.startsWith('quiz/')){if(window.SIMUI&&SIMUI.active){SIMUI.close();cur=null}openQuiz(hv.slice(5));return}if(hv.startsWith('sim/')){openSim(hv.slice(4));return}if(window.SIMUI&&SIMUI.active){SIMUI.close();cur=null}if(hv==='cka'||hv==='ckad'||hv==='cks'){setView(hv);return}if(VIEW!=='learn')cur=null;setView('learn');$('#svw')._u=0;const[li,si]=parse(),les=L[li],st=les.steps[si],fresh=!cur||cur[0]!==li;cur=[li,si];
 const route=les.id+'-'+(si+1);
 if(!hv || hv===route){
  window._lastLesson=route;
  try{localStorage.setItem('k8s-last-step',route)}catch{}
 }
 lessonBookmarks(route);
 courseGuide.navigation(les);
 if(si===les.steps.length-1&&!DONE.has(les.id)){DONE.add(les.id);try{localStorage.setItem('k8s-done',JSON.stringify([...DONE]))}catch(e){}}buildSide();
 {const grp=L.filter(l=>l.x===les.x);$('#prog').textContent=`${U_(les.x?'extra':'lesson')} ${grp.indexOf(les)+1} ${U_('of')} ${grp.length}`;}
 const inMod=L.filter(l=>l.mod===les.mod),pos=inMod.indexOf(les)+1;
 $('#crumb').innerHTML=`0${les.mod+1}. ${TX().mods[les.mod]} <span style="margin:0 6px">/</span> <b>${U_('lesson')} ${pos} ${U_('of')} ${inMod.length}</b>`;
 $('#title').textContent=les.title;$('#lede').textContent=les.lede;
 $('#chips').innerHTML=`<span class="lesson-meta"><span class="chip a">◷ ${les.min} min</span><span class="chip b">▮ ${les.lvl}</span><span class="chip c">☰ ${les.steps.length} ${U_('steps')}</span></span><span class="lesson-tools"></span>`;
 const tools=$('#chips .lesson-tools');
 tools.innerHTML=(les.sim?`<a class="chip sim" href="#sim/${les.sim}">▶ ${U_('simChip')}</a>`:'');
 if(['service','network','netpol','cilium'].includes(les.id))tools.insertAdjacentHTML('beforeend',
  '<a class="chip sim" href="#sim/packet">▶ '+esc(U_('pktChip'))+'</a>');
 const yamlPath=new Map([['pods',''],['escala',''],['rollout','/image'],['images','/image'],['service','/service'],['network','/ingress'],['trouble','/service'],['probes','/probe'],['sched','/cpu']]).get(les.id);
 if(yamlPath!==undefined)tools.insertAdjacentHTML('beforeend',
  '<a class="chip sim" href="#sim/yaml'+yamlPath+'">▶ '+(LANG==='pt'?'Editar YAML':'Edit YAML')+'</a>');
 if(les.id==='nodefail')tools.insertAdjacentHTML('beforeend',
  '<a class="chip compare" href="#sim/compare">'+esc(U_('cmpTitle'))+'</a>');
 if(les.id==='trouble')tools.insertAdjacentHTML('beforeend',
  '<a class="chip sim" href="#sim/incident/01">▶ '+(LANG==='pt'?'Laboratório · 16 casos':'Lab · 16 cases')+'</a>');
 lessonMetrics(les,st);
 $('#trkn').textContent=`${U_('step')} ${si+1} ${U_('of')} ${les.steps.length}`;
 const dots=$('#dots');dots.innerHTML=les.steps.map((s,i)=>`<div class="dot ${i===si?'on':i<si?'past':''}"><button type="button" data-s="${i}" aria-label="${U_('step')} ${i+1}: ${esc(s.n)}">${i+1}</button><em>${esc(s.n)}</em></div>`).join('');
 requestAnimationFrame(()=>dotsFit(dots,les));
 renderLessonStep(les,st,si);
 renderExam(les);requestAnimationFrame(fitDia);
 lessonCaption(st);
 $('#learn').innerHTML=les.goals.map(([g,at])=>`<li class="${si+1>=at?'ok':''}"><i>${si+1>=at?'✓':''}</i>${esc(g)}</li>`).join('');
 const last=si===les.steps.length-1,end=last&&li===L.length-1,nl=end?U_('end'):last?`${U_('nextLesson')}: ${L[li+1].title}`:`${U_('next')}: ${les.steps[si+1].n}`;
 ['#prev','#prev2'].forEach(q=>$(q).disabled=li===0&&si===0);['#next','#next2'].forEach(q=>$(q).disabled=end);
 $('#nextL').textContent=nl;$('#nextL2').textContent=nl;
 document.title=`${les.title} · Kubernetes Visual`;applyUI();
 // folheando: passo pedido < 350 ms depois do anterior → desenha pronto, sem entrada nem câmera
 const tNow=performance.now(),quick=tNow-(window._lastPaint||-1e9)<350;window._lastPaint=tNow;
 paint(st.s(),fresh,quick);
 $('#report').innerHTML=reportLink(`${les.title} · ${U_('step')} ${si+1}: ${st.h}`,`${les.id}-${si+1}`,U_('reportStep'));
 stepExtras(les,li,si,st);document.body.classList.add('painted')}
/* Barra de passos: esconde os nomes (modo "apertado") só quando a palavra mais longa não cabe no espaço de cada passo. */
function dotsFit(d,les){const em=d.querySelector('em'),c=(window._mc=window._mc||document.createElement('canvas').getContext('2d'));if(!em)return;c.font=getComputedStyle(em).font;const cw=d.clientWidth;
 // O modo vale para o curso todo (mesma regra em todas as lições): decide pela lição mais apertada, nesta largura de tela.
 // norm: cada nome cabe embaixo do seu passo · stg: nomes alternam em duas linhas (cada um ganha o espaço de 2 passos) · tight: só o passo atual
 const need=l=>{const n=l.steps.length,ww=Math.max(...l.steps.flatMap(s=>s.n.split(/\s+/)).map(w=>c.measureText(w).width)),fw=Math.max(...l.steps.map(s=>c.measureText(s.n).width));return{n,ww,fw}};
 const all=(window.L||L).filter(l=>l&&l.steps).map(need),slot=x=>cw/x.n;
 const norm=all.every(x=>slot(x)>=Math.max(48,x.ww+10)),stg=!norm&&all.every(x=>2*slot(x)-6>=x.ww);
 const two=all.some(x=>x.fw>2*slot(x)-6);
 d.classList.toggle('tight',!norm&&!stg);d.classList.toggle('stg',stg);d.style.setProperty('--stg',(stg&&two?30:16)+'px')}
function step(d){if(window.RECALLUI&&RECALLUI.isOpen())return;const[li,si]=PEND||cur;let a=li,b=si+d;if(b>=L[a].steps.length){if(a<L.length-1){a++;b=0}else return}if(b<0){if(a>0){a--;b=L[a].steps.length-1}else return}if(d>0&&window.RECALLUI&&RECALLUI.gate(li,si,a,b))return;go(a,b)}
const drawer=o=>{side.classList.toggle('open',o);$('#scrim').classList.toggle('open',o)};
const replay=()=>{if(window.K8STERM?.repaint())return;const[li,si]=cur;paint(L[li].steps[si].s(),true)};
const togglePause=()=>{paused=!paused;paused?sv.pauseAnimations():sv.unpauseAnimations();$('#pauseI').setAttribute('d',paused?'M7 4l13 8-13 8z':'M9 5v14M15 5v14');applyUI()};
side.addEventListener('click',e=>{const guide=e.target.closest('[data-guide]');if(guide)courseGuide.open(guide.dataset.guide);const b=e.target.closest('.les');if(b){if(b.dataset.i!==undefined)go(+b.dataset.i,0);drawer(false)}});
$('#menu').addEventListener('click',()=>{if(WIDE()){toggleSide();return}drawer(!side.classList.contains('open'))});
$('#scrim').addEventListener('click',()=>drawer(false));
$('#dots').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(cur[0],+b.dataset.s)});
['#prev','#prev2'].forEach(q=>$(q).addEventListener('click',()=>step(-1)));['#next','#next2'].forEach(q=>$(q).addEventListener('click',()=>step(1)));
document.addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,textarea,select'))return;if(window.RECALLUI&&RECALLUI.key(e)){e.preventDefault();return}if(VIEW==='quiz'){if(window.QUIZ&&QUIZ.key(e))e.preventDefault();return}if(VIEW!=='learn')return;if(window.SIMUI&&SIMUI.key(e))return;if(e.key==='['&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&matchMedia('(min-width:1280px)').matches){e.preventDefault();toggleSide();return}if(e.key==='ArrowRight')step(1);else if(e.key==='ArrowLeft')step(-1);else if(e.key==='Escape')drawer(false);else if(e.key==='r'||e.key==='R')replay();else if(e.key===' '&&!e.target.closest('button,summary')){e.preventDefault();togglePause()}});
$('#step').addEventListener('click',e=>{if(e.target.id==='runT'){K8STERM.run($('#step code').textContent);return}if(e.target.id!=='copy')return;const t=$('#step code').textContent;try{navigator.clipboard.writeText(t).then(()=>{e.target.textContent=U_('copied')},()=>{e.target.textContent=U_('copyFail')})}catch(err){e.target.textContent=U_('copyFail')}});
/** Link que as redes conseguem ler (ADR-046): a página da lição tem imagem própria, e o número traz de volta ao passo. */
function shareUrl(){
 const [li,si]=cur||parse(),root=location.protocol==='file:'?$('link[rel=canonical]').href:new URL('.',location.href).href;
 return root+window.K8SLocales.languages[LANG].path+L[li].id+'/#'+(si+1);
}
let shareTimer=0;
function shareMessage(content,keep){
 clearTimeout(shareTimer);
 $('#shareMsg').replaceChildren(...(content?[content]:[]));
 if(content&&!keep)shareTimer=setTimeout(shareMessage,2500);
}
async function shareStep(){
 const url=shareUrl();
 // No celular, as opções do aparelho. No computador, copiar é mais direto.
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){
  try{await navigator.share({title:document.title,url});return}
  catch(e){if(e.name==='AbortError')return}
 }
 try{await navigator.clipboard.writeText(url);shareMessage(U_('shareDone'))}
 catch{
  const field=document.createElement('input');
  field.readOnly=true;field.value=url;field.setAttribute('aria-label',U_('shareCopy'));
  field.onblur=()=>shareMessage();
  field.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();$('#share').focus()}};
  shareMessage(field,true);field.select();
 }
}
$('#share').addEventListener('click',shareStep);
$('#replay').addEventListener('click',replay);$('#pause').addEventListener('click',togglePause);
$('#svw').addEventListener('pointerdown',()=>{$('#svw')._u=1});$('#full').addEventListener('click',()=>{const d=$('#dia');try{(document.fullscreenElement?document.exitFullscreen():d.requestFullscreen())?.catch?.(()=>{})}catch(err){}});
const ro=new ResizeObserver(()=>{if(lastScene)setVB(camFor(lastScene.sc));const d=$('#dots');if(cur&&d)dotsFit(d,L[cur[0]])});ro.observe(sv);
function applyUI(){document.documentElement.lang=window.K8SLocales.languages[LANG].html;document.querySelectorAll('[data-t]').forEach(n=>{n.textContent=U_(n.dataset.t)});document.querySelectorAll('[data-ta]').forEach(n=>{n.setAttribute('aria-label',U_(n.dataset.ta));n.title=U_(n.dataset.ta)});document.querySelectorAll('[data-tp]').forEach(n=>{n.placeholder=U_(n.dataset.tp)});
 $('#pauseL').textContent=U_(paused?'resume':'pause');$('#pause').setAttribute('aria-label',U_(paused?'resume':'pause'));$('#langB b').textContent=LANG.toUpperCase();
 document.querySelectorAll('#langM button').forEach(b=>b.setAttribute('aria-checked',b.dataset.l===LANG))}
let requestedLang=LANG;
function setLang(l){
 if(!window.K8SLocales.supports(l))return;
 requestedLang=l;
 if(l===LANG)return;
 window.K8S_loadLang(l,()=>{
  if(requestedLang!==l||!window.TXT[l]?.les)return;
  try{localStorage.setItem('k8s-lang',l)}catch(e){}
  LANG=window.K8S_LANG=l;buildL();cur=null;show();
 });
}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;if(v==='learn'){location.hash=window._lastLesson||`${L[0].id}-1`}else location.hash=v==='practice'?U_('practiceHash'):v});
$('#cert').addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){location.hash=`${L[+g.dataset.go].id}-1`}});
$('#cert').addEventListener('change',e=>{const c=e.target.closest('[data-c]');if(!c)return;c.checked?CHK.add(c.dataset.c):CHK.delete(c.dataset.c);try{localStorage.setItem('k8s-chk',JSON.stringify([...CHK]))}catch(err){}setView(VIEW)});
$('#langB').addEventListener('click',e=>{e.stopPropagation();const m=$('#langM');m.toggleAttribute('data-instant',e.detail===0);m.hidden=!m.hidden});
$('#langM').addEventListener('click',e=>{const b=e.target.closest('button');if(b){setLang(b.dataset.l);$('#langM').hidden=true}});
document.addEventListener('click',()=>{$('#langM').hidden=true});
const q=$('#q'),sres=$('#sres');
// Os laboratórios entram na busca a partir do primeiro uso do campo (o índice é carregado sob demanda).
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function labHits(t){const w=plain(t),named=([,title,kind])=>plain(kind+' '+title).includes(w)?0:1;return (window.PRACTICE?.items?.()||[]).filter(([,,,hay])=>plain(hay).includes(w)).sort((a,b)=>named(a)-named(b)).slice(0,4).map(([href,a,b])=>`<button type="button" class="slab" data-href="${href}">▶ ${esc(a)}<small>${esc(b)}</small></button>`).join('')}
function search(){const t=q.value.trim().toLowerCase();if(!t){sres.hidden=true;return}const out=[];
 L.forEach((l,li)=>{if(l.title.toLowerCase().includes(t))out.push([li,0,l.title,TX().mods[l.mod]]);l.steps.forEach((st,si)=>{if(out.length>=10)return;const hay=[st.h,st.n,...st.p,st.key||'',st.good||'',st.warn||''].join(' ').toLowerCase();if(hay.includes(t))out.push([li,si,st.h,l.title+' · '+U_('step')+' '+(si+1)])})});
 const word=courseGuide.result(t)+(t.length>1?labHits(t):'');
 sres.innerHTML=word+(out.length?out.slice(0,10).map(([li,si,a,b])=>`<button type="button" data-li="${li}" data-si="${si}">${esc(a)}<small>${esc(b)}</small></button>`).join(''):word?'':`<p>${U_('noResults')}</p>`);sres.hidden=false}
function chooseResult(b){
 q.value='';sres.hidden=true;q.blur();
 if(b.dataset.word)courseGuide.open('words',b.dataset.word);
  else if(b.dataset.href)location.hash=b.dataset.href.slice(1);
 else go(+b.dataset.li,+b.dataset.si);
}
q.addEventListener('input',search);q.addEventListener('focus',()=>{search();if(!window.PRACTICE||!window.K8S_GLOSSARY)window.K8S_load([courseGuide.FILE,...PRACTICE_FILES],()=>{if(document.activeElement===q)search()})});
sres.addEventListener('mousedown',e=>e.preventDefault());
sres.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(b){e.preventDefault();chooseResult(b)}
});
function leaveSearch(e){
 if(e.relatedTarget!==q&&!sres.contains(e.relatedTarget))sres.hidden=true;
}
q.addEventListener('blur',leaveSearch);
sres.addEventListener('focusout',leaveSearch);
function searchKeys(e){
 e.stopPropagation();
 if(e.key==='Escape'){q.value='';sres.hidden=true;q.focus();return}
 if(sres.hidden)return;
 if(e.key==='Enter'&&e.target===q){
  const first=sres.querySelector('button');
  if(first){e.preventDefault();chooseResult(first)}
 }
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();
  const items=[q,...sres.querySelectorAll('button')];
  const i=items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
  items[(i+items.length)%items.length].focus();
 }
}
q.addEventListener('keydown',searchKeys);
sres.addEventListener('keydown',searchKeys);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();(document.querySelector('#course-guide[open] input')||q).focus()}},true);
const MOON='M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',SUN='M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z';
const isDark=()=>{const t=document.documentElement.dataset.k8s;if(t)return t==='dark';const m=getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);if(!m)return false;const[r,g,b]=m.map(Number);return (r*.299+g*.587+b*.114)<128};
new MutationObserver(()=>syncTheme()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','style','class']});
const syncTheme=()=>{$('#themeI').setAttribute('d',isDark()?SUN:MOON);$('#theme').dataset.ta=isDark()?'themeLight':'themeDark';applyUI()};
// O site abre no tema claro, qualquer que seja o do sistema. start.js aplica o que a pessoa escolheu neste botão.
$('#theme').addEventListener('click',()=>{const t=isDark()?'light':'dark';document.documentElement.dataset.k8s=t;try{localStorage.setItem('k8s-theme',t)}catch(e){}syncTheme()});
function lessonCaption(st){
 $('#cap').innerHTML=st.c?`<small><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V4M4 4h12l-2 4 2 4H4"/></svg>${U_('inDiagram')}</small>${esc(st.c)}`:'';
}
function lessonMetrics(les,st){
 $('#mets').innerHTML=les.ml.map((lb,i)=>{let v=st.m[i]||'—',t='';if(v[0]==='!'){t='bad';v=v.slice(1)}else if(v[0]==='+'){t='ok';v=v.slice(1)}return`<div class="met ${t}"><small>${micon(lb)}${esc(lb)}</small><b>${esc(v)}</b></div>`}).join('');
}
// No celular os indicadores rolam para o lado: só então a faixa entra na ordem do Tab.
function metsFocus(){const m=$('#mets'),on=m.scrollWidth>m.clientWidth+1;if(on){m.tabIndex=0;m.setAttribute('role','group');m.setAttribute('aria-label',U_('metsLabel'))}else{m.removeAttribute('tabindex');m.removeAttribute('role');m.removeAttribute('aria-label')}}
new ResizeObserver(metsFocus).observe($('#mets'));
function practiceScene(view){
 if(!cur||VIEW!=='learn')return;
 const [li,si]=cur,les=L[li],st=les.steps[si];
 if(!view){
  lessonMetrics(les,st);
  lessonCaption(st);
  paint(st.s(),true,true);
  return;
 }
 const e=nodes();
 for(const [i,p] of view.pods.entries()){
  const {node,position}=window.K8SPodLayout.slot(i,3);
  e.push(pod(p.id,node-1,position,p.ready?(view.revision>1?'v2':'new'):'pend','api'));
 }
 const pt=LANG==='pt';
 const label=document.createElement('small');
 label.textContent=pt?'Prática local':'Local practice';
 const progress=view.ready+'/'+view.count+(pt?' pods prontos':' pods ready');
 $('#cap').replaceChildren(label,progress+' · '+view.image);
 const stats=[['Deployment','api'],[pt?'Prontos':'Ready',view.ready+'/'+view.count],
  [pt?'Revisão':'Revision',String(view.revision)]];
 $('#mets').replaceChildren(...stats.map(([label,value],i)=>{
  const el=document.createElement('div');
  el.className='met'+(i===1&&view.ready===view.count?' ok':'');
  const name=document.createElement('small'),v=document.createElement('b');
  name.textContent=label;v.textContent=value;el.append(name,v);return el;
 }));
 paint({e,f:[]},false,false);
}
window.K8S_extras=()=>{
 EXTRAS=true;document.body.classList.add('extras');
 window.K8STERM&&K8STERM.init({scene:practiceScene,hi:ids=>{ids.forEach(id=>{const g=live.get(id);if(!g)return;g.querySelectorAll(':scope>.thg').forEach(x=>x.remove());const c=document.createElementNS('http://www.w3.org/2000/svg','g');c.setAttribute('class','thg');c.setAttribute('aria-hidden','true');c.innerHTML=g.innerHTML;g.prepend(c);g.classList.add('thi');clearTimeout(g._thi);g._thi=setTimeout(()=>{c.remove();g.classList.remove('thi')},3300)})}});
 window.__dbg={L:()=>L,S,tl};  // os testes esperam por este marcador: tudo carregado
 if(HELD){HELD=false;show()}
 else if(cur&&VIEW==='learn'){const[li,si]=cur;stepExtras(L[li],li,si,L[li].steps[si])}
};
window.__audit=()=>{if(!lastScene)return[];const{sc,by}=lastScene,out=[],bl=sc.e.filter(e=>e.t==='block');
 const hex=e=>{const[x,y]=P(e.x,e.y),a=e.s*UX,b=e.s*UY,Y=y-(e.z||0),H=e.h;return[[x,Y-b-H],[x+a,Y-H],[x+a,Y],[x,Y+b],[x-a,Y],[x-a,Y-H]]};
 const inside=(p,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[xi,yi]=poly[i],[xj,yj]=poly[j];if(((yi>p[1])!==(yj>p[1]))&&(p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi))c=!c}return c};
 [...(sc.l||[]).map(x=>[x[0],x[1]]),...(sc.f||[]).map(x=>[x[0],x[1]])].forEach(([p0,q0])=>{if(!by[p0]||!by[q0])return;const[p,q,dr]=route(p0,q0,by,sc),m=dr.match(/M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)/).slice(1).map(Number),L=Math.hypot(m[2]-m[0],m[3]-m[1]);
  const hits=[];const sl=sc.e.filter(e=>e.t==='slab');bl.forEach(e=>{if(e.id===p||e.id===q)return;if(by[p].t==='slab'&&hostOf(e,sl)===by[p])return;if(by[q].t==='slab'&&hostOf(e,sl)===by[q])return;const poly=hex(e);for(let t=.08;t<.93;t+=.06){if(inside([m[0]+(m[2]-m[0])*t,m[1]+(m[3]-m[1])*t],poly)){hits.push(e.id);break}}});
  if(L<38||hits.length)out.push(p+'→'+q+(L<38?' short:'+Math.round(L):'')+(hits.length?' through:'+hits.join(','):''))});
 // etiquetas: nenhuma etiqueta encosta em outra nem fica em cima de outro bloco (medido na tela)
 // medido na posição final de cada elemento (não durante a animação)
 const ov=(a,c)=>a[0]<c[2]&&a[2]>c[0]&&a[1]<c[3]&&a[3]>c[1],pills=[],bodies=[];
 const seenA=new Set();sc.e.forEach(e=>{const g=live.get(e.id);if(!g||g._gone||seenA.has(e.id))return;seenA.add(e.id);const[x0,y0]=P(e.x,e.y),Y0=y0-(e.z||0);
  g.querySelectorAll(':scope>g.pill').forEach(pl=>{const m=(pl.getAttribute('transform')||'').match(/translate\(([-\d.]+),([-\d.]+)\)/),q=pl.querySelector('rect').getBBox(),tx=x0+(m?+m[1]:0),ty=Y0+(m?+m[2]:0);pills.push({id:e.id,t:pl.textContent,r:[tx+q.x+1,ty+q.y+1,tx+q.x+q.width-1,ty+q.y+q.height-1]})});
  const ol=g.querySelector(':scope>path.ol');if(ol){const q=ol.getBBox(),ix=q.width*.14,iy=q.height*.1;bodies.push({id:e.id,r:[x0+q.x+ix,Y0+q.y+iy,x0+q.x+q.width-ix,Y0+q.y+q.height-iy]})}});
 pills.forEach((a,i)=>{pills.slice(i+1).forEach(b=>{if(ov(a.r,b.r))out.push(`label "${a.t}" × "${b.t}"`)});bodies.forEach(b=>{if(b.id!==a.id&&ov(a.r,b.r))out.push(`label "${a.t}" × ${b.id}`)})});
 return out};
addEventListener('hashchange',()=>{endHello();show()});
resumeLesson();
show();syncTheme();

/* ---------- Diagrama cabe na altura da janela + texto do passo na tela cheia (28/11/2026) ---------- */
// Em janelas baixas (ex.: notebook 1280×700) o diagrama encolhe para a lição inteira (título, diagrama e
// legenda) caber sem rolar. Abaixo de 1001 px o layout já é empilhado e rola normalmente.
function fitDia(){const sv=$('#sv');if(!sv)return;if(document.fullscreenElement||VIEW!=='learn'||innerWidth<=1000){sv.style.maxHeight='';return}
 const st=$('.stage'),foot=$('.dfoot'),top=sv.getBoundingClientRect().top+scrollY,pad=parseFloat(getComputedStyle(st).paddingBottom)||16;
 const avail=Math.floor(innerHeight-top-foot.offsetHeight-pad-18);sv.style.maxHeight=Math.max(250,Math.min(avail,innerHeight*.7))+'px'}
let fitQ=0;const fitSoon=()=>{cancelAnimationFrame(fitQ);fitQ=requestAnimationFrame(fitDia)};
addEventListener('resize',fitSoon);if(window.ResizeObserver){const h=$('.head');if(h)new ResizeObserver(fitSoon).observe(h)}
// Tela cheia: o cartão do passo (texto, Voltar/Próximo) vai para um painel ao lado do diagrama e volta ao sair.
// O cartão é movido, não copiado: render, botões e teclado continuam funcionando sem código extra.
function fsLabel(){const d=$('#dia'),t=$('#fsTog');if(!t)return;const off=d.classList.contains('fsno');t.setAttribute('aria-expanded',String(!off));t.querySelector('span').textContent=U_(off?'fsShow':'fsHide');t.title=U_(off?'fsShow':'fsHide')+' (T)'}
// Também vão o "Na prova" e o terminal (quando a lição tem): cada um deixa um marcador no lugar e volta para ele.
const FSMOVE=['.step','#exam','#term'];
// O topo da lição (trilha, título, descrição e selos) também entra na tela cheia, numa faixa acima do diagrama.
const FSH=new ResizeObserver(()=>{const d=$('#dia'),h=$('.head');if(d&&h&&h.parentNode===d)d.style.setProperty('--fshh',h.offsetHeight+'px')});
document.addEventListener('fullscreenchange',()=>{const d=$('#dia'),side=$('#fsside');if(!d||!side)return;const hd=$('.head');
 if(document.fullscreenElement===d){FSMOVE.forEach(q=>{const el=$(q);if(!el||el.parentNode===side)return;const mk=document.createComment('fs:'+q);el.before(mk);el._fsmk=mk;side.appendChild(el)});
  if(hd&&hd.parentNode!==d){const mk=document.createComment('fs:.head');hd.before(mk);hd._fsmk=mk;d.prepend(hd);d.style.setProperty('--fshh',hd.offsetHeight+'px');FSH.observe(hd)}fsLabel()}
 else{FSMOVE.forEach(q=>{const el=$(q);if(el&&el._fsmk){el._fsmk.replaceWith(el);el._fsmk=null}});if(hd&&hd._fsmk){FSH.unobserve(hd);hd._fsmk.replaceWith(hd);hd._fsmk=null;d.style.removeProperty('--fshh')}d.classList.remove('fsno')}fitSoon()});
$('#fsTog').addEventListener('click',()=>{$('#dia').classList.toggle('fsno');fsLabel()});
document.addEventListener('keydown',e=>{if((e.key==='t'||e.key==='T')&&document.fullscreenElement===$('#dia')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();$('#fsTog').click()}});

// Dicas do trilho: depois que a primeira aparece (350 ms), as próximas aparecem na hora enquanto o mouse
// percorre o trilho; saindo dele por 300 ms, volta a esperar.
(()=>{const r=$('#rail');if(!r)return;let wt=0,ct=0;
 r.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||!e.target.closest('[data-tip]'))return;clearTimeout(ct);if(!r.classList.contains('warm')){clearTimeout(wt);wt=setTimeout(()=>r.classList.add('warm'),350)}});
 r.addEventListener('pointerleave',()=>{clearTimeout(wt);clearTimeout(ct);ct=setTimeout(()=>r.classList.remove('warm'),300)})})();

// Botão "Animar": só aparece para quem tem movimento reduzido no sistema; a escolha fica salva no navegador.
