/* Kubernetes Visual — js/lab/ui.js (ADR-043)
   Telas do laboratório prático: lista de tarefas (#sim/lab), treino (#sim/lab/ID) e prova cronometrada
   (#sim/exam/cka|ckad|cks). A prova em andamento fica no navegador (k8s-lab-exam) como a lista de comandos digitados; ao
   recarregar, o cluster é refeito a partir dela. O progresso vai para k8s-lab. Durante a prova, tudo é em inglês. */
(function(){
'use strict';
const LAB=window.K8SLAB,CERT=['cka','ckad','cks'],LIMIT=7200,SIZE=16;
const PASS={cka:66,ckad:66,cks:67};  // FAQ da Linux Foundation, consultado em 22/12/2026 (docs/lab-references.md)
const KEY='k8s-lab',RUN='k8s-lab-exam';
const t=(pt,en)=>LANG==='pt'?pt:en,pick=p=>p[LANG==='pt'?0:1],task=id=>LAB.tasks.find(x=>x.id===id);
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
const write=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
const progress=()=>({done:{},best:{},...read(KEY)});
const domain=(x,c)=>x.at[c]?.split('-')[0];
const domName=(c,d,lang=LANG)=>(window.CERTTXT[lang]||window.CERTTXT.en)[c].dom[d];
const clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':');
let timer=0,term=null,filter='all';

/* ---------- texto das tarefas ---------- */
const inline=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>');
function markup(text){
 return text.trim().split(/\n\n/).map(block=>{
  const out=[];let list='';
  for(const line of block.split('\n')){
   const m=/^(-|\d+\.)\s+(.*)$/.exec(line),kind=m?m[1]==='-'?'ul':'ol':'';
   if(kind!==list){if(list)out.push(`</${list}>`);if(kind)out.push(`<${kind}>`);list=kind}
   out.push(m?`<li>${inline(m[2])}</li>`:`<p>${inline(line)}</p>`);
  }
  if(list)out.push(`</${list}>`);
  return out.join('');
 }).join('');
}
const solution=x=>`<pre class="lxSol" tabindex="0">${x.solve.map(esc).join('\n\n')}</pre>`;
const results=(x,g)=>`<ul class="lxRes">${x.checks.map((c,i)=>`<li class="${g.list[i].ok?'ok':'no'}"><b aria-hidden="true">${g.list[i].ok?'✓':'✗'}</b><span><i class="vh">${g.list[i].ok?t('Cumprido: ','Done: '):t('Falta: ','Missing: ')}</i>${esc(pick(c))}</span></li>`).join('')}</ul>`;

/* ---------- terminal ---------- */
/** O texto ainda não terminou: aspas abertas, barra no fim ou heredoc sem o marcador. */
function unfinished(s){
 const doc=/<<-?\s*(['"]?)(\w+)\1/.exec(s);
 if(doc)return!s.split('\n').slice(1).some(l=>l.trim()===doc[2]);
 let q='';for(let i=0;i<s.length;i++){if(s[i]==='\\'&&q!=="'"){if(i===s.length-1)return true;i++;continue}if(q){if(s[i]===q)q=''}else if(s[i]==='"'||s[i]==="'")q=s[i]}
 return!!q;
}
const FLAGS={get:'-o -n -A -l --show-labels --sort-by= --no-headers --field-selector=',create:'--dry-run=client -o -n --image= --replicas= --from-literal= --from-file= --verb= --resource= --serviceaccount= --role= --clusterrole= --user= --schedule= --rule= --class= --hard= --tcp= --port=',run:'--image= --dry-run=client -o -n --port= --env= --labels= --command --restart=Never --rm -it --expose',expose:'--port= --target-port= --name= --type= -n --dry-run=client -o',scale:'--replicas= -n',delete:'-n -f --force --grace-period=0 --all -l',drain:'--ignore-daemonsets --delete-emptydir-data --force',autoscale:'--min= --max= --cpu= -n',set:'-n --requests= --limits= --from= -c',top:'-n -A -l --sort-by=cpu --sort-by=memory --containers',logs:'-n -c -f --tail= --previous -l',describe:'-n -A -l',apply:'-f -n --dry-run=server',label:'-n --overwrite --all -l',annotate:'-n --overwrite --all',exec:'-n -c -it --',rollout:'-n --to-revision= --revision=',auth:'--as= -n --subresource=',patch:'-n -p --type=merge --type=json',edit:'-n',explain:'--recursive',replace:'-f --force -n',wait:'--for=condition= -n --all'};
const SUB={create:['namespace','deployment','configmap','secret','serviceaccount','role','rolebinding','clusterrole','clusterrolebinding','job','cronjob','ingress','service','quota','poddisruptionbudget','priorityclass'],rollout:['status','history','undo','restart','pause','resume'],set:['image','resources','env','serviceaccount','selector'],top:['pods','nodes'],auth:['can-i'],config:['current-context','get-contexts','set-context','use-context','view']};
/** Sugestões do Tab para a palavra que está sendo escrita: comandos, tipos, nomes que existem no cluster, namespaces e arquivos. */
function suggest(s,text){
 const kindOf=name=>{const k=LAB.kindOf(name);return k?.crd&&!s.C.gatewayAPI?undefined:k};
 const part=text.split(/\||;|&&/).pop().trimStart(),words=part.split(/\s+/),word=words.pop(),kube=['k','kubectl'].includes(words[0]);
 let list=[];const prev=words.at(-1),names=(k,ns)=>s.C.list(k,LAB.byKind[k].namespaced?ns:undefined).map(o=>o.metadata.name);
 const files=()=>{const cut=word.lastIndexOf('/')+1,dir=word.slice(0,cut)||'.',r=s.env.shell.execute('ls '+dir,'en');return r.err?[]:r.txt.split(/\s+/).filter(Boolean).map(f=>word.slice(0,cut)+f)};
 if(!words.length)list=['kubectl','k','vim','cat','ls','cd','cp','mv','rm','mkdir','echo','grep','export','ssh','systemctl','journalctl','crictl','etcdctl','etcdutl','kubeadm','apt-get','apt-mark','helm','sed','sha256sum','exit','clear','help'];
 else if(['-f','--filename','>','>>','<'].includes(prev)||!kube&&words[0]!=='ssh'&&words[0]!=='systemctl')list=files();
 else if(words[0]==='ssh')list=names('Node');
 else if(words[0]==='systemctl')list=words.length===1?['status','start','restart','enable','stop']:['kubelet','containerd'];
 else if(prev==='-n'||prev==='--namespace')list=names('Namespace');
 else if(prev==='-o')list=['yaml','wide','name','json','jsonpath=','custom-columns='];
 else{
  const i=words.findIndex(w=>w==='-n'||w==='--namespace'),ns=i>0?words[i+1]:s.K.ctx.namespace,rest=words.slice(1).filter((w,j)=>!w.startsWith('-')&&words[j]!=='-n'),verb=rest[0],typed=/^([a-z.]+)\/(.*)$/.exec(word);
  if(word.startsWith('-'))list=[...(FLAGS[verb]||'-n -o').split(' ').filter(f=>/^-\w/.test(f)||/=./.test(f)||verb!=='create'),...LAB.options(s.K.helpKey(rest)).map(o=>'--'+o+'='),'--help'];
  else if(!verb)list=s.K.verbs;
  else if(SUB[verb]&&rest.length===1)list=SUB[verb];
  else if(typed&&kindOf(typed[1]))list=names(kindOf(typed[1]).kind,ns).map(n=>typed[1]+'/'+n);
  else if(['logs','exec'].includes(verb))list=names('Pod',ns);
  else if(['drain','cordon','uncordon'].includes(verb))list=names('Node');
  else{
   const at=['rollout','set'].includes(verb)?rest[2]:verb==='auth'?rest[3]:rest[1],kind=at&&kindOf(at.split(',').pop());
   list=kind&&verb!=='explain'?names(kind.kind,ns):(s.C.gatewayAPI?[...LAB.KINDS,...LAB.CRDS]:LAB.KINDS).map(k=>k.plural);
  }
 }
 return[...new Set(list)].filter(x=>x.startsWith(word)&&x!==word).sort();
}
function mount(host,s,{lang=LANG,onRun=()=>{},onSave=()=>{},lines=[]}={}){
 const pt=lang==='pt',say=(a,b)=>pt?a:b;
 host.innerHTML=`<div class="lxBar"><b>${say('Terminal simulado','Simulated terminal')}</b><span>
  <button type="button" data-t="help">help</button><button type="button" data-t="clear">clear</button></span></div>
  <div class="lxScroll"><div class="lxLog" role="log" tabindex="0" aria-label="${say('Saída do terminal','Terminal output')}"></div>
  <form><label for="lxIn" class="lxPs">$</label><textarea id="lxIn" rows="1" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${say('Comando','Command')}"></textarea><button class="vh" tabindex="-1">${say('Executar','Run')}</button></form></div>`;
 const log=host.querySelector('.lxLog'),box=host.querySelector('.lxScroll'),input=host.querySelector('textarea'),ps=host.querySelector('.lxPs');
 let at=0,draft='',leave=false,closeEditor=null;
 const past=()=>s.past;
 const end=()=>{box.scrollTop=box.scrollHeight};
 const fit=()=>{input.rows=Math.min(14,input.value.split('\n').length);input.style.height='auto';input.style.height=input.scrollHeight+'px'};
 function print(prompt,line,r){
  if(r.clear){log.replaceChildren();return}
  const cmd=document.createElement('div');cmd.className='lxCmd';cmd.innerHTML=`<b>${esc(prompt)}</b> `;cmd.append(line);log.append(cmd);
  if(r.txt){const out=document.createElement('pre');if(r.err||r.wrap)out.className=r.err?'err':'wrap';out.textContent=r.txt;log.append(out)}
  while(log.childElementCount>600)log.firstChild.remove();
 }
 function run(line){
  const prompt=s.prompt(),r=s.exec(line);onRun(line,r);print(prompt,line,r);ps.textContent=s.prompt();
  at=past().length;input.value='';fit();end();
  if(r.editor)closeEditor=window.K8STermEditor({...r.editor,...LAB.vim(r.editor,lang),save:text=>{const x=r.editor.save(text);if(!x.err)onSave(text);return x}},lang,x=>{closeEditor=null;if(x.txt){const out=document.createElement('pre');out.textContent=x.txt;log.append(out)}end();input.focus()});
 }
 for(const l of lines)print(...l);
 ps.textContent=s.prompt();at=past().length;
 input.oninput=()=>{leave=false;fit();end()};
 input.onkeydown=e=>{
  if(e.isComposing)return;
  const key=e.key;
  if(key==='Enter'&&!e.shiftKey){e.preventDefault();const v=input.value;if(unfinished(v)){input.setRangeText('\n',input.selectionStart,input.selectionEnd,'end');fit();end();return}if(v.trim())run(v);return}
  if(key==='Escape'){leave=true;return}
  if(key==='Tab'&&!e.shiftKey&&input.value.trim()&&!leave){
   e.preventDefault();const before=input.value.slice(0,input.selectionStart),list=suggest(s,before),word=/\S*$/.exec(before)[0];
   if(!list.length)return;
   let common=list[0];for(const x of list)while(!x.startsWith(common))common=common.slice(0,-1);
   const add=common.slice(word.length)+(list.length===1&&!/[=/]$/.test(common)?' ':'');
   if(add)input.setRangeText(add,input.selectionStart,input.selectionEnd,'end');
   else{print(s.prompt(),before,{txt:list.join(list.length>12?'\n':'  ')});end()}
   return;
  }
  if((key==='ArrowUp'||key==='ArrowDown')&&!input.value.includes('\n')||(key==='ArrowUp'||key==='ArrowDown')&&at<past().length&&input.value===past()[at]){
   e.preventDefault();if(at===past().length)draft=input.value;at=Math.max(0,Math.min(past().length,at+(key==='ArrowUp'?-1:1)));input.value=at===past().length?draft:past()[at];fit();end();return}
  if(e.ctrlKey&&key==='l'){e.preventDefault();log.replaceChildren();return}
  if(e.ctrlKey&&key==='u'){e.preventDefault();input.value=input.value.slice(input.selectionEnd);fit();return}
  if(e.ctrlKey&&key==='c'&&input.selectionStart===input.selectionEnd&&!String(getSelection())){e.preventDefault();print(s.prompt(),input.value+'^C',{txt:''});input.value='';at=past().length;fit();end()}
 };
 host.querySelector('form').onsubmit=e=>{e.preventDefault();if(input.value.trim())run(input.value)};
 host.onclick=e=>{const b=e.target.closest('[data-t]');if(b){run(b.dataset.t);input.focus();return}if(e.target.closest('.lxScroll')&&!String(getSelection()))input.focus({preventScroll:true})};
 fit();end();
 return{run,focus:()=>input.focus({preventScroll:true}),close:()=>closeEditor?.()};
}

/* ---------- lista ---------- */
const head=(title,lede,back)=>`<nav class="lxBack"><a href="${back[0]}">← ${esc(back[1])}</a></nav><h1>${esc(title)}</h1>${lede?`<p class="lxLede">${lede}</p>`:''}`;
const count=c=>LAB.tasks.filter(x=>x.at[c]).length;
function examCard(c){
 const p=progress().best[c],live=read(RUN),on=live?.cert===c&&!live.end;
 return`<a class="card pcase lxExam" href="#sim/exam/${c}"><span class="pmeta">${t('Prova prática','Practice exam')} · 2 h</span><b>${c.toUpperCase()}</b>
  <p>${t(`${Math.min(SIZE,count(c))} tarefas em inglês, com nota por domínio.`,`${Math.min(SIZE,count(c))} tasks, with a score for each domain.`)}</p>${on||p?`<span class="ptags">${on?`<code>${t('Em andamento','In progress')}</code>`:''}${p?`<em>${t('Melhor nota','Best score')}: ${p[0]}%</em>`:''}</span>`:''}</a>`;
}
const missionIds=Object.keys(LAB.missions);
const level=i=>i<2?t('Introdução','Intro'):i<4?t('Intermediário','Intermediate'):t('Avançado','Advanced');
const goals=[
 ['Restaure o serviço e confirme a resposta HTTP.','Restore service and verify the HTTP response.'],
 ['Teste seu diagnóstico em outra configuração.','Test your diagnosis with a different configuration.'],
 ['Investigue a resolução de nomes dentro do cluster.','Investigate name resolution inside the cluster.'],
 ['Libere o cliente autorizado e mantenha o visitante bloqueado.','Allow the authorized client while blocking guests.'],
 ['Recupere a capacidade e confira as métricas do HPA.','Restore capacity and check HPA metrics.'],
 ['Recupere o último pedido sem substituir o volume.','Recover the last order without replacing the volume.']
];
function home(c){
 document.title=t('Provas práticas','Practice exams')+' · Kubernetes Visual';
 const done=progress().done,list=LAB.tasks.filter(x=>filter==='all'||x.at[filter]),n=LAB.tasks.filter(x=>done[x.id]).length;
 const card=x=>`<a class="card pcase" href="#sim/lab/${x.id}"><span class="pmeta">${Object.keys(x.at).map(k=>k.toUpperCase()).join(' · ')} · ${x.minutes} min</span><b>${esc(pick(x.title))}</b><p>${esc(domName(filter==='all'?Object.keys(x.at)[0]:filter,domain(x,filter==='all'?Object.keys(x.at)[0]:filter)))}</p>${done[x.id]?`<span class="ptags"><em>✓ ${done[x.id][1]?t('Resolvida com ajuda','Solved with help'):t('Resolvida','Solved')}</em></span>`:''}</a>`;
 c.innerHTML=`<section class="prac lx"><header class="card phead"><div><nav class="lxBack"><a href="#${U_('practiceHash')}">← ${t('Praticar','Practice')}</a></nav><h1>${t('Provas práticas','Practice exams')}</h1>
  <p>${t('Resolva tarefas num cluster simulado que muda de verdade a cada comando. A correção olha o estado do cluster, então qualquer caminho certo vale. Tudo roda no seu navegador.','Solve tasks on a simulated cluster that really changes with each command. Grading looks at the state of the cluster, so any correct path counts. Everything runs in your browser.')}</p></div></header>
  <section aria-labelledby="lx-missions"><div class="psec"><h2 id="lx-missions">${t('Missão integrada','Integrated mission')}</h2>
  <span>${t('Seis cenários independentes, em ordem de dificuldade.','Six independent scenarios in order of difficulty.')}</span></div>
  <div class="pgrid">${missionIds.map((id,i)=>{
   const last=read('k8s-mission-'+id);
   return `<a class="card pcase" href="#sim/lab/${id}"><span class="pmeta">${i+1}/${missionIds.length} · ${level(i)}</span>
    <b>${pick(LAB.missions[id])}</b><p>${pick(goals[i])}</p>
    ${last?.completed?`<span class="pmeta">✓ ${esc(clock(last.seconds))} · ${t('Diagnóstico','Diagnosis')} ${esc(String(last.correct))}/2</span>`:''}</a>`;
  }).join('')}</div></section>
  <section aria-labelledby="lx-ex"><div class="psec"><h2 id="lx-ex">${t('Prova completa','Full exam')}</h2><span>${t('2 horas, sem dicas, como no dia.','2 hours, no hints, as on exam day.')}</span></div><div class="pgrid">${CERT.map(examCard).join('')}</div></section>
  <section aria-labelledby="lx-ta"><div class="psec"><h2 id="lx-ta">${t('Treinar uma tarefa','Practice one task')}</h2><span>${n} / ${LAB.tasks.length} ${t('resolvidas','solved')}</span><div class="pbar" aria-hidden="true"><i style="width:${n/LAB.tasks.length*100}%"></i></div></div>
   <div class="pfil" role="group" aria-label="${t('Filtrar tarefas','Filter tasks')}">${['all',...CERT].map(k=>`<button type="button" data-c="${k}" aria-pressed="${k===filter}">${k==='all'?t('Todas','All'):k.toUpperCase()}</button>`).join('')}</div>
   <div class="pgrid">${list.map(card).join('')}</div></section></section>`;
 c.querySelector('.pfil').onclick=e=>{const b=e.target.closest('button');if(b){filter=b.dataset.c;home(c);c.querySelector(`[data-c="${filter}"]`).focus()}};
}

/* ---------- missão integrada ---------- */
function mission(c,id,assisted=false){
 const x=LAB.checkout(id),s=LAB.session({task:x,seed:id,lang:LANG}),start=Date.now();
 const index=missionIds.indexOf(id),other=missionIds[index+1],title=pick(LAB.missions[id]);
 const probe=()=>{
  const q=s.query(),client=q.get('Pod','shop','client');
  return !!(client&&q.ready(client)&&s.K.fetch(client,'http://checkout').ok);
 };
 const snapshot=()=>({http:probe(),ready:s.query().endpoints('shop','checkout').length});
 const before=snapshot(),key='k8s-mission-'+id,previous=read(key);
 const questions=x.questions?x.questions.map(([pt,en,choices])=>[t(pt,en),Object.fromEntries(Object.entries(choices).map(([key,label])=>[key,pick(label)]))]):[
  [t('Por que não há réplicas prontas?','Why are no replicas ready?'),{
   scale:t('O Deployment pede zero réplicas','The Deployment requests zero replicas'),
   image:t('A imagem não pode ser baixada','The image cannot be pulled'),
   cpu:t('Os nodes não têm CPU livre','The nodes lack available CPU')}],
  [t('Se corrigir só o Deployment, o que acontecerá?','What happens if you fix only the Deployment?'),{
   dns:t('O HTTP volta a funcionar','HTTP works again'),
   selector:t('O seletor continua sem encontrar Pods','The selector still matches no Pods'),
   port:t('O Service envia tráfego à porta errada','The Service forwards traffic to the wrong port')}]
 ];
 const evidence=[...(x.evidence||[['Réplicas e Pods','Replicas and Pods','kubectl get deploy,pods -n shop --show-labels'],['Service','Service','kubectl describe svc checkout -n shop']]),
  ['Testar HTTP','Test HTTP','kubectl exec -n shop client -- wget -qO- http://checkout']];
 const commands=evidence.map(entry=>entry[2]),labels=evidence.map(pick);
 const hint=x.hints?x.hints.map(pick):[t('Compare a imagem e o número de réplicas com o estado esperado. Confira o seletor e a porta de destino do Service.','Compare the image and replica count with the target state. Check the Service selector and target port.'),
  t('Consulte o manifesto com `kubectl get deploy checkout -n shop -o yaml`. Use `kubectl edit` ou `kubectl patch` para corrigir os recursos.','Inspect the manifest with `kubectl get deploy checkout -n shop -o yaml`. Use `kubectl edit` or `kubectl patch` to repair the resources.')];
 let help=0,attempts=0,diagnosis=null;
 document.title=title+' · Kubernetes Visual';
 c.innerHTML=`<section class="lx lxWork"><section class="card lxTask lxMission">
  ${head(title,'',['#sim/lab',t('Provas práticas','Practice exams')])}
  <p class="pmeta">${t('Missão integrada','Integrated mission')} · ${index+1}/${missionIds.length} · ${level(index)}</p>
  <div class="lxText"><p>${inline(x.brief?t('Namespace `shop` · Deployment e Service `checkout`. ','Namespace `shop` · Deployment and Service `checkout`. ')+pick(x.brief):t('O Pod `client` não alcança `http://checkout` no namespace `shop`. Restaure o Deployment `checkout` com duas réplicas de `nginx:1.27` e o Service de mesmo nome na porta `80`.','Pod `client` cannot reach `http://checkout` in namespace `shop`. Restore Deployment `checkout` with two replicas of `nginx:1.27` and its namesake Service on port `80`.'))}</p></div>
  ${previous?.completed?`<p class="pmeta">${t('Última conclusão','Last completion')} · ${clock(previous.seconds)} · ${previous.help?t('com ajuda','with help'):t('sem ajuda','without help')}</p>`:''}
  <p class="lxGoal">${t('Antes da intervenção','Before repairs')} · HTTP ${before.http?t('disponível','available'):t('indisponível','down')} · ${before.ready} endpoints</p>
  <h2>1. ${t('Investigue no terminal','Investigate in the terminal')}</h2>
  <div class="lxActs">${labels.map((l,i)=>`<button class="pop" type="button" data-evidence="${i}">${l}</button>`).join('')}</div>
  <form class="lxDiagnosis"><h2>2. ${t('Registre sua hipótese','Record your hypothesis')}</h2>
  ${questions.map(([label,options],i)=>`<label>${label}<select required name="cause${i}"><option value="">${t('Escolha uma resposta','Choose an answer')}</option>${Object.entries(options).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>`).join('')}
  <div class="lxActs"><button class="pop go">${t('Registrar hipótese','Record hypothesis')}</button></div></form>
  <h2>3. ${t('Corrija e valide','Repair and verify')}</h2>
  <div class="lxActs"><button class="pop go" data-m="verify" disabled>${t('Verificar recuperação','Verify recovery')}</button>
  <button class="pop" data-m="hint">${t('Dica','Hint')}</button><button class="pop" data-m="reset">${t('Recomeçar','Start over')}</button></div>
  <div class="lxAdvice" aria-live="polite"></div><div class="lxOut" aria-live="polite" tabindex="-1"></div>
  </section><section class="card lxTerm" aria-label="Terminal"></section></section>`;
 const panel=c.querySelector('.lxMission'),form=panel.querySelector('form'),out=panel.querySelector('.lxOut');
 const verify=panel.querySelector('[data-m=verify]'),tips=panel.querySelector('.lxAdvice');
 term=mount(c.querySelector('.lxTerm'),s);
 // Preserve no terminal os sinais originais mesmo se a pessoa corrigir antes de responder.
 commands.forEach(line=>term.run(line));
 form.onsubmit=e=>{
  e.preventDefault();
  diagnosis=[...form.querySelectorAll('select')].map(el=>{el.disabled=true;return el.value});
  form.querySelector('.lxActs').remove();verify.disabled=false;verify.focus();
 };
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.evidence!==undefined){term.run(commands[b.dataset.evidence]);term.focus();return}
  if(b.dataset.m==='reset'){term.close();mission(c,id,assisted);return}
  if(b.dataset.m==='hint'){
   assisted=true;help++;
   tips.innerHTML=help<=hint.length?`<p class="lxHint">${inline(hint[help-1])}</p>`:solution(x);
   b.textContent=help>hint.length?t('Solução exibida','Solution shown'):help===hint.length?t('Ver solução','Show solution'):t('Próxima dica','Next hint');
   if(help>hint.length)b.disabled=true;
  }
  if(b.dataset.m!=='verify'||!diagnosis)return;
  attempts++;
  const g=s.grade(),after=snapshot(),ok=g.score===1&&after.http,seconds=Math.floor((Date.now()-start)/1000);
  const http=v=>v?t('responde','responding'):t('sem resposta','unreachable');
  out.innerHTML=`<p class="lxVerdict ${ok?'ok':'no'}"><b>${ok?t('Checkout recuperado','Checkout restored'):t('Recuperação incompleta','Recovery incomplete')}</b></p>
   <p>HTTP · ${http(before.http)} → ${http(after.http)}<br>Endpoints · ${before.ready} → ${after.ready}</p>${results(x,g)}`;
  if(ok){
   verify.disabled=true;panel.querySelector('[data-m=hint]').disabled=true;
   const correct=diagnosis.filter((v,i)=>v===x.diagnosis[i]).length;
   write(key,{completed:true,seconds,attempts,correct,help:assisted});
   out.innerHTML+=`<h3>${t('Relatório da missão','Mission report')}</h3>
    <p>${clock(seconds)} · ${t('Verificações','Checks')} ${attempts} · ${assisted?t('com ajuda','with help'):t('sem ajuda','without help')}</p>
    <p>${t('Diagnóstico','Diagnosis')} · ${correct}/2</p>
    <ul class="lxRes">${questions.map(([,options],i)=>{const hit=diagnosis[i]===x.diagnosis[i];return `<li class="${hit?'ok':'no'}"><b>${hit?'✓':'✗'}</b>${options[x.diagnosis[i]]}</li>`}).join('')}</ul>
    <p>${x.cause?pick(x.cause):id==='checkout'?t('A imagem inválida impedia a inicialização. Mesmo com os Pods prontos, o seletor antigo deixava o Service sem endpoints.','The invalid image blocked startup. Even with ready Pods, the old selector left the Service without endpoints.'):t('Com zero réplicas não havia Pods. Ao escalar, o Service ainda encaminhava tráfego à porta 8080, mas o nginx escuta na 80.','Zero replicas meant no Pods. After scaling, the Service still forwarded traffic to port 8080 while nginx listens on 80.')}</p>
    <a class="pop go" href="#sim/lab${other?'/'+other:''}">${other?t('Próxima missão','Next mission'):t('Ver missões','View missions')} →</a>`;
  }
  out.focus();
 };
}

/* ---------- treino ---------- */
function practice(c,x){
 const list=LAB.tasks,next=list[(list.indexOf(x)+1)%list.length],start=Date.now();let help=0,english=true,s,solved=false,checked=false;
 document.title=pick(x.title)+' · Kubernetes Visual';
 const les=L.find(l=>l.id===x.lesson);
 c.innerHTML=`<section class="lx lxWork"><section class="card lxTask" aria-labelledby="lx-t"><nav class="lxBack"><a href="#sim/lab">← ${t('Todas as tarefas','All tasks')}</a></nav>
  <p class="pmeta">${Object.keys(x.at).map(k=>`${k.toUpperCase()}: ${esc(domName(k,domain(x,k)))}`).join(' · ')}</p><h1 id="lx-t">${esc(pick(x.title))}</h1>
  <p class="lxGoal">${t(`Tempo de prova: ${x.minutes} min.`,`Exam pace: ${x.minutes} min.`)} ${LANG==='pt'?'<button type="button" class="lxLink" data-a="lang"></button>':''}</p>
  <div class="lxText"></div>
  <div class="lxActs"><button type="button" class="pop go" data-a="check" aria-describedby="lx-policy">${t('Conferir','Check')}</button><button type="button" class="pop" data-a="hint">${t('Dica','Hint')}</button><button type="button" class="pop" data-a="solve">${t('Ver solução','Show solution')}</button><button type="button" class="pop" data-a="reset">${t('Recomeçar','Start over')}</button></div>
  <p class="lxGoal" id="lx-policy">${t('Após um comando, a primeira conferência incorreta conta como um erro no histórico. Recomeçar não soma outro erro.','After a command, the first failed check counts as one mistake in your history. Starting over won’t add another mistake.')}</p>
  <div class="lxOut" aria-live="polite"></div>
  <p class="lxRefs"><a href="${x.docs}" target="_blank" rel="noopener">${t('Documentação','Documentation')} ↗</a>${les?`<a href="#${les.id}-1">${t('Lição','Lesson')}: ${esc(les.title)}</a>`:''}</p></section>
  <section class="card lxTerm" aria-label="Terminal"></section></section>`;
 const out=c.querySelector('.lxOut'),text=c.querySelector('.lxText');
 const statement=()=>{text.lang=english?'en':'pt';text.innerHTML=markup(english?x.en:x.pt);const b=c.querySelector('[data-a=lang]');if(b)b.textContent=english?'Ver em português':'Ver em inglês'};
 const reset=()=>{term?.close();s=LAB.session({lang:LANG==='pt'?'pt':'en',seed:x.id,task:x});term=mount(c.querySelector('.lxTerm'),s)};
 statement();reset();if(matchMedia('(hover:hover)').matches)term.focus();
 c.querySelector('.lxTask').onclick=e=>{
  const a=e.target.closest('[data-a]')?.dataset.a;
  if(a==='lang'){english=!english;statement()}
  if(a==='hint'){help=Math.max(help,1);out.innerHTML=`<p class="lxHint">${inline(pick(x.hint))}</p>`}
  if(a==='solve'){help=2;out.innerHTML=`<p>${t('Uma resposta possível. Outras valem, desde que o cluster fique no estado pedido.','One possible answer. Others are fine, as long as the cluster ends in the requested state.')}</p>${solution(x)}`}
  // A ajuda vale até a tarefa ser aberta de novo: recomeçar logo depois de ver a solução não é resolver sem ajuda (ADR-045).
  if(a==='reset'){reset();out.innerHTML='';solved=false;term.focus()}
  if(a==='check'){
   const g=s.grade(),all=g.score===1;
   // Uma abertura vale no máximo um erro, antes da primeira resolução.
   if(!checked&&(all||s.past.length)){
    checked=true;
    if(!all)window.K8SEvidence?.record([['task:'+x.id,'erro']]);
   }
   if(all&&!solved){solved=true;const p=progress(),old=p.done[x.id];p.done[x.id]=[Date.now(),old?Math.min(old[1],help?1:0):help?1:0,Math.round((Date.now()-start)/1000)];write(KEY,p);window.K8SEvidence?.record([['task:'+x.id,help?'assistido':'independente']])}
   out.innerHTML=`<p class="lxVerdict ${all?'ok':'no'}"><b>${all?t('Tarefa resolvida','Task solved')+(help?t(' · com ajuda',' · with help'):''):t(`${g.list.filter(i=>i.ok).length} de ${g.list.length} critérios`,`${g.list.filter(i=>i.ok).length} of ${g.list.length} criteria`)}</b></p>${all&&help?`<p>${t('Para resolver sem ajuda, abra a tarefa de novo outro dia.','To solve it without help, open the task again another day.')}</p>`:''}${results(x,g)}${all?`<a class="pop go" href="#sim/lab/${next.id}">${t('Próxima tarefa','Next task')}: ${esc(pick(next.title))}</a>`:''}`;
  }
 };
}

/* ---------- prova ---------- */
// Só os IDs da última prova concluída por certificação. O backup de notas não inclui o sorteio.
const lastExamKey=cert=>'k8s-lab-last-'+cert;
function draw(cert,rnd=Math.random,previous=[]){
 const recent=new Set(Array.isArray(previous)?previous:[]);
 const shuffle=list=>list.map(x=>[rnd(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 // A ordenação estável preserva o sorteio entre tarefas com a mesma prioridade.
 const out=[],seen=new Set();
 function take(list,n){
  const pool=shuffle(list).sort((a,b)=>recent.has(a.id)-recent.has(b.id));
  // Primeiro uma por competência, mesmo se a única opção já caiu.
  for(const x of pool){
   if(!n)return;
   if(seen.has(x.at[cert]))continue;
   seen.add(x.at[cert]);out.push(x);n--;
  }
  if(n)out.push(...pool.filter(x=>!out.includes(x)).slice(0,n));
 }
 for(const [d,w] of window.CERTS[cert].weights)
  take(LAB.tasks.filter(x=>domain(x,cert)===d),Math.max(1,Math.round(w/100*SIZE)));
 // Completa vagas de arredondamento ou de domínios com poucas tarefas.
 if(out.length<SIZE)take(LAB.tasks.filter(x=>x.at[cert]&&!out.includes(x)),SIZE-out.length);
 return shuffle(out.slice(0,SIZE)).map(x=>x.id);
}
/** Peso de cada tarefa em pontos percentuais: o domínio vale o que o currículo diz, dividido pelos minutos das tarefas dele. */
function weights(cert,ids){
 const total=window.CERTS[cert].weights.filter(([d])=>ids.some(i=>domain(task(i),cert)===d)).reduce((n,[,w])=>n+w,0),sum=d=>ids.filter(i=>domain(task(i),cert)===d).reduce((n,i)=>n+task(i).minutes,0);
 return Object.fromEntries(ids.map(i=>{const d=domain(task(i),cert),w=window.CERTS[cert].weights.find(x=>x[0]===d)[1];return[i,100*w/total*task(i).minutes/sum(d)]}));
}
const sessions={};
/** Refaz o cluster de uma tarefa da prova repetindo os comandos gravados, com o relógio de quando foram digitados. */
function revive(run,id){
 const k=run.start+id;if(sessions[k])return sessions[k];
 let at=run.open[id]||Date.now();const s=LAB.session({lang:'en',seed:run.start+id,task:task(id),now:()=>at??Date.now()}),lines=[];let last=null;
 for(const [ms,line,saved] of run.log[id]||[]){
  at=run.start+ms;
  if(line!==null){const p=s.prompt();last=s.exec(line);if(last.clear)lines.length=0;else lines.push([p,line,last])}else last?.editor?.save(saved);
 }
 at=null;return sessions[k]={s,lines};
}
const left=run=>Math.max(0,LIMIT-((run.end||Date.now())-run.start)/1000);
const OUTSIDE={
 cka:[['kubeadm','criar um cluster do zero e alta disponibilidade','building a cluster from scratch and high availability'],['extend','instalação de CRDs, Operators, CNI e CSI','installing CRDs, Operators, CNI and CSI'],['network','instalação de controladores da Gateway API','installing Gateway API controllers']],
 ckad:[['images','construir imagens','building images'],['extend','instalação de CRDs e Operators','installing CRDs and Operators']],
 cks:[['isolamento','criptografia entre pods','Pod-to-Pod encryption'],['supply','SBOM, execução de scanners e assinatura de imagens','SBOM, running scanners and signing images'],['runtime','instalação e regras do Falco','Falco installation and rules']]};
function intro(c,requestedExam){
 // Persist only a supported exam identifier, including when restarting a saved exam.
 const examId=requestedExam==='cka'?'cka':requestedExam==='ckad'?'ckad':requestedExam==='cks'?'cks':null;
 if(!examId)return home(c);
 const live=read(RUN),n=Math.min(SIZE,count(examId)),up=examId.toUpperCase();
 // Only a known exam slug may appear in the resume link.
 const other=live&&!live.end&&Object.keys(PASS).find(id=>id!==examId&&id===live.cert);
 document.title=up+' · '+t('Prova prática','Practice exam')+' · Kubernetes Visual';
 c.innerHTML=`<section class="lx lxIntro"><section class="card">${head(`${up}: ${t('prova prática','practice exam')}`,t(`${n} tarefas em 2 horas, num terminal, com os pesos do currículo oficial.`,`${n} tasks in 2 hours, in a terminal, with the weights of the official curriculum.`),['#sim/lab',t('Provas práticas','Practice exams')])}
  <ul class="lxRules"><li>${t('A prova é toda em inglês, como a oficial.','The whole exam is in English, like the real one.')}</li>
  <li>${t('O sorteio prioriza competências diferentes e tenta evitar tarefas da última prova concluída desta certificação neste navegador.','The draw prioritizes different skills and tries to avoid tasks from the last exam you completed for this certification in this browser.')}</li>
  <li>${t('Cada tarefa tem o seu cluster. O que você faz numa não muda a outra.','Each task has its own cluster. What you do in one doesn’t change another.')}</li>
  <li>${t('Pule, marque e volte quando quiser. Não há dicas nem correção até o fim.','Skip, flag and come back whenever you like. There are no hints and no grading until the end.')}</li>
  <li>${t('Você pode consultar kubernetes.io/docs em outra aba.','You may use kubernetes.io/docs in another tab.')}</li>
  <li>${t('O relógio não para se você fechar a página, e as respostas ficam guardadas neste navegador.','The clock keeps running if you close the page, and your answers are kept in this browser.')}</li></ul>
  <p>${t('Este é um treino independente, sem vínculo com a CNCF ou a Linux Foundation. As tarefas são originais e nenhuma veio de uma prova real. O terminal é simulado e não cobre tudo o que o currículo pede. Estude estes assuntos nas lições:','This is independent practice, not affiliated with the CNCF or the Linux Foundation. The tasks are original and none come from a real exam. The terminal is simulated and doesn’t cover the whole curriculum. Study these topics in the lessons:')}</p>
  <ul class="lxRules">${OUTSIDE[examId].map(([id,pt,en])=>`<li><a href="#${id}-1">${esc(t(pt,en))}</a></li>`).join('')}</ul>
  ${other?`<p class="lxHint">${t(`Há uma prova ${other.toUpperCase()} em andamento. Começar esta apaga aquela.`,`A ${other.toUpperCase()} exam is in progress. Starting this one discards it.`)} <a href="#sim/exam/${other}">${t('Voltar a ela','Go back to it')}</a></p>`:''}
  <div class="lxActs"><button type="button" class="pop go" data-a="start">${t('Começar a prova','Start the exam')}</button></div></section></section>`;
 c.querySelector('[data-a=start]').onclick=()=>{const ids=draw(examId,Math.random,read(lastExamKey(examId)));write(RUN,{cert:examId,start:Date.now(),ids,at:0,flags:[],open:{},log:{}});exam(c,examId);scrollTo(0,0)};
}
function exam(c,cert){
 clearInterval(timer);term?.close();term=null;
 const run=read(RUN);
 if(!run||run.cert!==cert||!run.ids?.every(task)){intro(c,cert);return}
 if(run.end||left(run)<=0){finish(c,run);return}
 const w=weights(cert,run.ids),save=()=>write(RUN,run),up=cert.toUpperCase();
 document.title=up+' practice exam · Kubernetes Visual';
 function draw_(){
  term?.close();
  const id=run.ids[run.at],x=task(id),n=run.ids.length,worked=i=>(run.log[i]||[]).length>0;run.open[id]=run.open[id]||Date.now();save();
  c.innerHTML=`<section class="lx lxWork lxRun" lang="en"><header class="card lxTop"><b>${up}</b><span class="lxClock" role="timer" aria-label="Time left"></span>
   <nav aria-label="Tasks">${run.ids.map((i,k)=>`<button type="button" data-q="${k}" class="${worked(i)?'on':''}${run.flags.includes(i)?' flag':''}" ${k===run.at?'aria-current="true"':''} aria-label="Task ${k+1}${worked(i)?', started':''}${run.flags.includes(i)?', flagged':''}">${k+1}</button>`).join('')}</nav>
   <button type="button" class="pop" data-a="end">End exam</button></header>
   <section class="card lxTask" aria-labelledby="lx-t"><p class="pmeta">Weight: ${Math.max(1,Math.round(w[id]))}%${x.ns?` · Namespace: ${esc(x.ns)}`:''}</p><h1 id="lx-t">Task ${run.at+1} of ${n}</h1><div class="lxText">${markup(x.en)}</div>
   <div class="lxActs"><button type="button" class="pop" data-a="prev" ${run.at?'':'disabled'}>← Previous</button><button type="button" class="pop" data-a="flag" aria-pressed="${run.flags.includes(id)}">${run.flags.includes(id)?'⚑ Flagged':'⚐ Flag'}</button><button type="button" class="pop go" data-a="next" ${run.at<n-1?'':'disabled'}>Next →</button></div><div class="lxOut" aria-live="polite"></div></section>
   <section class="card lxTerm" aria-label="Terminal"></section></section>`;
  const v=revive(run,id),stamp=()=>Date.now()-run.start;
  term=mount(c.querySelector('.lxTerm'),v.s,{lang:'en',lines:v.lines,
   onRun:line=>{(run.log[id]=run.log[id]||[]).push([stamp(),line]);save();c.querySelector(`[data-q="${run.at}"]`)?.classList.add('on')},
   onSave:text=>{run.log[id].push([stamp(),null,text]);save()}});
  if(matchMedia('(hover:hover)').matches)term.focus();
  tick();
 }
 const go=k=>{delete sessions[run.start+run.ids[run.at]];run.at=k;draw_()};
 function tick(){
  const s=left(run),el=c.querySelector('.lxClock');if(!el){clearInterval(timer);return}
  el.textContent=clock(s);el.classList.toggle('low',s<600);
  if(s<=0){clearInterval(timer);finish(c,run)}
 }
 c.onclick=e=>{
  if(!c.querySelector('.lxRun'))return;
  const q=e.target.closest('[data-q]');if(q){go(+q.dataset.q);return}
  const a=e.target.closest('[data-a]')?.dataset.a,id=run.ids[run.at];
  if(a==='next'&&run.at<run.ids.length-1)go(run.at+1);if(a==='prev'&&run.at)go(run.at-1);
  if(a==='flag'){run.flags=run.flags.includes(id)?run.flags.filter(i=>i!==id):[...run.flags,id];save();const b=e.target.closest('button'),on=run.flags.includes(id);b.setAttribute('aria-pressed',on);b.textContent=on?'⚑ Flagged':'⚐ Flag';c.querySelector(`[data-q="${run.at}"]`).classList.toggle('flag',on)}
  if(a==='end'){const out=c.querySelector('.lxOut'),empty=run.ids.filter(i=>!(run.log[i]||[]).length).length;out.innerHTML=`<p class="lxHint">End the exam now?${empty?` ${empty} task${empty>1?'s have':' has'} no commands yet.`:''} You can’t go back.</p><div class="lxActs"><button type="button" class="pop go" data-a="finish">End and see the score</button><button type="button" class="pop" data-a="stay">Keep working</button></div>`;out.querySelector('button').focus();out.scrollIntoView({block:'nearest'})}
  if(a==='stay'){c.querySelector('.lxOut').innerHTML='';term.focus()}
  if(a==='finish'){clearInterval(timer);run.end=Date.now();save();finish(c,run)}
 };
 draw_();timer=setInterval(tick,1000);
}
function finish(c,run){
 clearInterval(timer);term?.close();term=null;
 if(!run.end)run.end=Math.min(Date.now(),run.start+LIMIT*1000);
 const w=weights(run.cert,run.ids),none=x=>({score:0,list:x.checks.map(()=>({ok:false}))});
 // Uma tarefa sem nenhum comando vale zero: o estado inicial não conta como resposta.
 run.grade=run.grade||Object.fromEntries(run.ids.map(id=>{const x=task(id);if(!(run.log[id]||[]).length)return[id,none(x)];const g=revive(run,id).s.grade();return[id,{score:g.score,list:g.list.map(i=>({ok:i.ok}))}]}));
 write(RUN,run);
 const total=Math.round(run.ids.reduce((n,i)=>n+w[i]*run.grade[i].score,0)),p=progress(),cut=PASS[run.cert];
 if(!run.saved){
  write(lastExamKey(run.cert),run.ids);
  run.saved=true;write(RUN,run);if(!p.best[run.cert]||total>p.best[run.cert][0]){p.best[run.cert]=[total,run.end];write(KEY,p)}
  // O que foi tentado na prova entra na prontidão e no histórico: certo sem ajuda ou errado.
  window.K8SEvidence?.record(run.ids.filter(id=>(run.log[id]||[]).length).map(id=>['task:'+id,run.grade[id].score===1?'independente':'erro']))}
 const doms=window.CERTS[run.cert].weights.map(([d,weight])=>{const ids=run.ids.filter(i=>domain(task(i),run.cert)===d),max=ids.reduce((n,i)=>n+w[i],0);return{d,weight,ids,pct:max?Math.round(100*ids.reduce((n,i)=>n+w[i]*run.grade[i].score,0)/max):null}}).filter(x=>x.ids.length);
 const weak=doms.slice().sort((a,b)=>(100-b.pct)*b.weight-(100-a.pct)*a.weight).filter(x=>x.pct<100).slice(0,2),up=run.cert.toUpperCase();
 document.title=`${up}: ${total}% · Kubernetes Visual`;
 c.innerHTML=`<section class="lx lxReport"><section class="card">${head(`${up}: ${t('resultado','result')}`,'',['#sim/lab',t('Provas práticas','Practice exams')])}
  <p class="lxScore ${total>=cut?'ok':''}"><b>${total}%</b> <span>${total>=cut?t(`Acima da nota de aprovação (${cut}%).`,`Above the passing score (${cut}%).`):t(`A aprovação pede ${cut}%.`,`The passing score is ${cut}%.`)} ${t('Tempo usado','Time used')}: ${clock(LIMIT-left(run))}</span></p>
  <h2>${t('Por domínio','By domain')}</h2><ul class="lxDoms">${doms.map(x=>`<li><span>${esc(domName(run.cert,x.d))} <small>${x.weight}%</small></span><div class="pbar" aria-hidden="true"><i style="width:${x.pct}%"></i></div><b>${x.pct}%</b></li>`).join('')}</ul>
  ${weak.length?`<p>${t('Mais pontos a ganhar em','Most points to gain in')} ${weak.map(x=>`<a href="#${task(x.ids[0]).lesson}-1">${esc(domName(run.cert,x.d))}</a>`).join(t(' e ',' and '))}.</p>`:''}
  <div class="lxActs"><button type="button" class="pop go" data-a="again">${t('Nova prova','New exam')}</button><a class="pop" href="#sim/lab">${t('Treinar tarefas','Practice tasks')}</a></div></section>
  <section class="card"><h2>${t('Tarefa por tarefa','Task by task')}</h2>${run.ids.map((id,k)=>{const x=task(id),g=run.grade[id],full=g.score===1;return`<details class="lxItem"><summary><b class="${full?'ok':g.score?'part':'no'}">${Math.round(g.score*100)}%</b> <span>${k+1}. ${esc(pick(x.title))}</span><small>${t('peso','weight')} ${Math.max(1,Math.round(w[id]))}%</small></summary><div class="lxText" lang="en">${markup(x.en)}</div>${results(x,g)}<h3>${t('Uma solução','One solution')}</h3>${solution(x)}<p class="lxRefs"><a href="#sim/lab/${id}">${t('Treinar esta tarefa','Practice this task')}</a><a href="${x.docs}" target="_blank" rel="noopener">${t('Documentação','Documentation')} ↗</a></p></details>`}).join('')}</section></section>`;
 c.onclick=null;c.querySelector('[data-a=again]').onclick=()=>{write(RUN,null);intro(c,run.cert);scrollTo(0,0)};
}

function close(){clearInterval(timer);term?.close();term=null;const c=$('#cert');if(c)c.onclick=null}

// As telas compartilham o ciclo de vida do terminal e do relógio com close().
const screen={
 LAB,t,clock,read,write,inline,head,close,
 mount(...args){term=mount(...args);return term},
 everySecond(tick){timer=setInterval(tick,1000)}
};

function open(route){
 close();const c=$('#cert'),[kind,id]=route.split('/');
 if(kind==='exam')exam(c,id);else if(id==='sre')LAB.showOncall(c,screen);else if(id==='missions'){home(c);const heading=c.querySelector('#lx-missions');heading.tabIndex=-1;heading.focus()}
 else if(kind==='lab'&&id==='capacity')LAB.showCapacity(c,screen);else if(missionIds.includes(id))mission(c,id);else if(id&&task(id))practice(c,task(id));else home(c);
}
window.LABUI={open,close,draw,weights,suggest,unfinished};
})();
