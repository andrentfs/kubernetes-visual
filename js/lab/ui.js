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

/* ---------- plantão SRE no terminal ---------- */
function oncall(c){
 const title=t('Plantão SRE no terminal','SRE terminal shift'),back=['#'+U_('practiceHash'),t('Praticar','Practice')];
 const causes={scale:t('Zero réplicas','Zero replicas'),selector:t('Seletor do Service incorreto','Wrong Service selector'),port:t('Porta de destino incorreta','Wrong target port'),
  image:t('Imagem indisponível','Unavailable image'),
  crash:t('Comando de inicialização encerra com erro','Startup command exits with an error'),
  oom:t('Limite de memória insuficiente','Insufficient memory limit'),
  readiness:t('Sonda de readiness incorreta','Incorrect readiness probe'),
  policy:t('NetworkPolicy bloqueia o tráfego de entrada','NetworkPolicy blocks ingress'),
  pvc:t('Referência ao PVC incorreta','Incorrect PVC reference'),
  dns:t('DNS do cluster indisponível','Cluster DNS unavailable'),
  combined:t('Seletor e porta de destino incorretos','Wrong selector and target port')};
 const lessons={scale:t('O Deployment não criava Pods. Restaure duas réplicas.','The Deployment created no Pods. Restore two replicas.'),
  selector:t('O seletor não correspondia aos rótulos dos Pods. Compare app com o nome do serviço.','The selector missed the Pod labels. Compare app with the service name.'),
  port:t('O Service enviava tráfego à porta 8080. O nginx escuta na porta 80.','The Service forwarded traffic to port 8080. Nginx listens on port 80.'),
  image:t('A imagem nginx:missing levou a ImagePullBackOff. Restaure nginx:1.27.','The nginx:missing image led to ImagePullBackOff. Restore nginx:1.27.'),
  crash:t('O comando executava exit 1 e o contêiner reiniciava. Restaure o comando padrão da imagem.','The command ran exit 1 and the container restarted. Restore the default image command.'),
  oom:t('O limite de 1Mi era menor que o consumo simulado de 8Mi. Ajuste o limite para comportar esse consumo.','The 1Mi limit was below the simulated 8Mi usage. Set a limit that accommodates that usage.'),
  readiness:t('A sonda HTTP consultava / na porta 8080. Mantenha a sonda ativa consultando / na porta 80.','The HTTP probe requested / on port 8080. Keep the probe active and point it to / on port 80.'),
  policy:t('A NetworkPolicy block-NAME negava o tráfego de entrada. Corrija a política para permitir o fluxo esperado.','The block-NAME NetworkPolicy denied ingress. Fix the policy to allow the expected traffic.'),
  pvc:t('O Pod referenciava o claim errado. Use o PVC NAME-data e mantenha a montagem em /data.','The Pod referenced the wrong claim. Use the NAME-data PVC and keep it mounted at /data.'),
  dns:t('O CoreDNS em kube-system tinha zero réplicas e os dois testes HTTP falharam. Restaure duas réplicas.','CoreDNS in kube-system had zero replicas and both HTTP checks failed. Restore two replicas.'),
  combined:t('O seletor não encontrava os Pods e o targetPort apontava para 8080. Corrija o seletor e o targetPort para recuperar o tráfego.','The selector matched no Pods and targetPort pointed to 8080. Fix both the selector and targetPort to restore traffic.')};
 const path='client → checkout → payments',key='k8s-sre-terminal',target=600;
 const historyKey='k8s-sre-history-v1',api=LAB.oncall;
 const records=()=>api.history(read(historyKey));
 const hits=entry=>entry.hits.filter(Boolean).length;
 const hitLabel=t('Acertos no primeiro diagnóstico','Correct first diagnoses');
 const scoreLabel=t('Nota','Score'),timeLabel=t('Tempo (inclui pausas)','Time (includes breaks)');
 const mode=timed=>timed?t('Com meta de tempo','Timed target'):t('Sem meta de tempo','No time target');
 const dynamicLabel=t('Plantão dinâmico','Dynamic shift');
 const adaptiveLabel=t('Treino adaptativo','Adaptive training');
 const investigationLabel=t('Modo investigação','Investigation mode');
 const adaptiveReasons={
  reinforce:[t('Reforço de uma habilidade.','Reinforcing a skill.'),t('O primeiro diagnóstico falhou em pelo menos dois dos três últimos plantões em que essa causa apareceu.','The first diagnosis was incorrect in at least two of the last three shifts featuring this cause.')],
  review:[t('Revisão de uma habilidade.','Reviewing a skill.'),t('Essa causa já precisou de reforço. Você acertou nas duas últimas vezes em que ela apareceu e ela ficou ausente dos dois últimos plantões.','This cause previously needed reinforcement. You diagnosed it correctly the last two times it appeared, and it was absent from the last two shifts.')],
  initial:[t('Primeiro treino sem histórico local.','First practice session without local history.'),t('Sem plantões anteriores registrados, o simulador sorteou a habilidade inicial.','With no previous shifts recorded, the simulator chose the first skill at random.')],
  explore:[t('Prática de uma habilidade menos exercitada.','Practicing a less familiar skill.'),t('Essa causa está entre as menos praticadas no seu histórico.','This cause is among the least practiced in your history.')]
 };
 const recommendations={
  scale:t('Compare as réplicas desejadas e disponíveis com kubectl get deployments.','Compare desired and available replicas with kubectl get deployments.'),
  selector:t('Compare o seletor do Service com kubectl get pods --show-labels e confira os EndpointSlices.','Compare the Service selector with kubectl get pods --show-labels and check the EndpointSlices.'),
  port:t('Compare o targetPort do Service com a porta em que o processo escuta e teste o acesso HTTP.','Compare the Service targetPort with the port the process listens on and test HTTP access.'),
  image:t('Confira a imagem do contêiner e os eventos de download em kubectl describe pod.','Check the container image and pull events with kubectl describe pod.'),
  crash:t('Confira o código de saída em kubectl describe pod e consulte kubectl logs --previous.','Check the exit code with kubectl describe pod and consult kubectl logs --previous.'),
  oom:t('Procure OOMKilled em kubectl describe pod e compare o limite com o consumo esperado.','Look for OOMKilled in kubectl describe pod and compare the limit with expected usage.'),
  readiness:t('Compare os eventos da sonda com a rota e a porta em que o contêiner responde.','Compare probe events with the route and port where the container responds.'),
  policy:t('Inspecione as NetworkPolicies em shop e teste o HTTP a partir da origem esperada.','Inspect the NetworkPolicies in shop and test HTTP from the expected source.'),
  pvc:t('Compare o claimName do Pod com kubectl get pvc -n shop e confira os eventos de montagem.','Compare the Pod claimName with kubectl get pvc -n shop and check mount events.'),
  dns:t('Confira o CoreDNS em kube-system e teste a resolução dos nomes dos dois serviços.','Check CoreDNS in kube-system and test name resolution for both services.'),
  combined:t('Compare o seletor com os rótulos dos Pods, confira a porta dos EndpointSlices e teste o HTTP.','Compare the selector with the Pod labels, check the EndpointSlice port, and test HTTP.')
 };
 function historyPanel(){
  const entries=records(),date=new Intl.DateTimeFormat(LANG==='pt'?'pt-BR':'en',{dateStyle:'short',timeStyle:'short'});
  const reinforce=api.reinforce(entries);
  return `<h2>${t('Histórico de plantões completos','Completed shift history')}</h2>
   ${entries.length?`<p>${hitLabel} · <b>${entries.reduce((n,entry)=>n+hits(entry),0)}/${entries.length*2}</b></p>`:''}
   <p>${t(`Até ${api.historyLimit} plantões neste navegador, fora do backup.`,`Up to ${api.historyLimit} shifts in this browser, excluded from backups.`)}</p>
   ${entries.length?`<details class="sreHistory"><summary>${t('Ver plantões','View shifts')} (${entries.length})</summary>
    <ol class="sreShiftList">${entries.map(entry=>`<li><time datetime="${new Date(entry.at).toISOString()}">${esc(date.format(entry.at))}</time>
     <span>SRE-${entry.seed+1} · ${mode(entry.timed)}${entry.investigation?' · '+investigationLabel:''}${entry.adaptive?' · '+adaptiveLabel:''}</span>
     <span>${scoreLabel} ${entry.points}/6 · ${timeLabel} ${clock(entry.seconds)} · ${hitLabel} ${hits(entry)}/2</span></li>`).join('')}</ol></details>`:
    `<p>${t('Ainda não há plantões registrados.','No shifts recorded yet.')}</p>`}
   <button class="pop" type="button" data-clear-history${entries.length?'':' disabled'}>${t('Limpar histórico','Clear history')}</button>
   <p role="status" data-history-status></p>
   ${reinforce.length?`<section data-reinforce><h3>${t('O que praticar a seguir','What to practice next')}</h3>
    <p>${t('O primeiro diagnóstico dessa causa falhou em pelo menos dois dos três últimos plantões em que ela apareceu.','You missed the first diagnosis for each suggested topic in at least two of the last three shifts where it appeared.')}</p>
    <ul>${reinforce.map(cause=>`<li>${recommendations[cause]}</li>`).join('')}</ul></section>`:''}`;
 }
 function renderHistory(focus=false){
  const panel=c.querySelector('[data-shift-history]');
  panel.innerHTML=historyPanel();
  panel.querySelector('[data-clear-history]').onclick=()=>{
   if(!window.confirm(t('Limpar o histórico de plantões deste navegador?','Clear shift history in this browser?')))return;
   try{localStorage.removeItem(historyKey)}catch{
    panel.querySelector('[data-history-status]').textContent=t('Não foi possível limpar o histórico.','Could not clear shift history.');
    return;
   }
   renderHistory(true);
  };
  if(focus){
   c.querySelector('[data-start]').focus();
   panel.querySelector('[data-history-status]').textContent=t('Histórico limpo.','Shift history cleared.');
  }
 }
 function saveComparison(entry){
  const entries=records(),prior=api.previous(entries,entry);
  let saved=true;
  try{localStorage.setItem(historyKey,JSON.stringify([entry,...entries].slice(0,api.historyLimit)))}catch{saved=false}
  const current=t('Atual','Current'),last=t('Anterior','Previous');
  const rows=[[scoreLabel,`${entry.points}/6`,prior&&`${prior.points}/6`],
   [timeLabel,clock(entry.seconds),prior&&clock(prior.seconds)],
   [hitLabel,`${hits(entry)}/2`,prior&&`${hits(prior)}/2`]];
  return `<section data-shift-comparison class="sreShiftPanel">
   <h2>${t('Mesmo cenário e modo','Same scenario and mode')}</h2>
   ${prior?'':`<p>${t('Sem resultado anterior neste cenário e modo no histórico local.','No previous result for this scenario and mode in local history.')}</p>`}
   <table class="sreCompare"><thead><tr><th scope="col">${t('Métrica','Metric')}</th><th scope="col">${current}</th>${prior?`<th scope="col">${last}</th>`:''}</tr></thead>
    <tbody>${rows.map(([label,value,before])=>`<tr><th scope="row">${label}</th><td>${value}</td>${prior?`<td>${before}</td>`:''}</tr>`).join('')}</tbody></table>
   ${saved?'':`<p role="status">${t('Este plantão não foi salvo no histórico.','This shift was not saved to history.')}</p>`}</section>`;
 }
 document.title=title+' · Kubernetes Visual';
 c.innerHTML=`<section class="lx lxIntro"><section class="card">${head(title,path,back)}
  <p>${t('Dois alertas no mesmo cluster. Investigue o checkout e depois acompanhe a chamada ao serviço de pagamentos.','Two alerts in one cluster. Investigate checkout, then follow its call to the payments service.')}</p>
  <ul class="lxRules"><li>${t('O primeiro diagnóstico enviado em cada etapa fica registrado. Você pode continuar corrigindo até recuperar o serviço.','Your first diagnosis in each stage is recorded. Keep repairing until service returns.')}</li>
  <li>${t('A avaliação considera a causa, a recuperação e se o outro serviço continuou saudável após cada comando.','Assessment covers root cause, recovery and whether the other service stayed healthy after each command.')}</li>
  <li>${t('O prazo é opcional e não afeta a nota. Sair ou recarregar encerra a sessão.','The optional deadline does not affect your score. Leaving or reloading ends the session.')}</li></ul>
  <label><input type="checkbox" data-limit checked> ${t('Meta de 10 minutos','10-minute target')}</label>
  <label><input type="checkbox" data-investigation> ${investigationLabel}</label>
  <p>${t('O treino adaptativo usa o histórico local para escolher o cenário. O total de acertos e as sugestões de reforço incluem plantões normais e adaptativos. As comparações de desempenho são feitas dentro de cada tipo.','Adaptive training uses local history to choose the scenario. Total correct diagnoses and practice suggestions include normal and adaptive shifts. Performance comparisons stay within each type.')}</p>
  <p>${t('No plantão dinâmico, só você avança o cenário. Investigue e intervenha a qualquer momento. Verifique a recuperação após duas rodadas por alerta. O resultado não entra no histórico local nem nas comparações.','Only you advance the dynamic shift. Investigate and intervene at any time. Verify recovery after two rounds per alert. Results stay out of local history and comparisons.')}</p>
  <div class="lxActs"><button class="pop go" data-start>${t('Iniciar plantão','Start shift')}</button><button class="pop" data-adaptive>${adaptiveLabel}</button><button class="pop" data-dynamic>${dynamicLabel}</button></div>
  <p><a data-capacity href="#sim/lab/capacity">${t('Exercício de capacidade e HPA','Capacity and HPA exercise')}</a></p>
  <section class="sreShiftPanel" data-shift-history></section></section></section>`;
 renderHistory();
 c.querySelector('[data-start]').onclick=()=>begin(LAB.oncall.draw(read(key)),c.querySelector('[data-limit]').checked,c.querySelector('[data-investigation]').checked);
 c.querySelector('[data-adaptive]').onclick=()=>beginAdaptive(read(key),c.querySelector('[data-limit]').checked,c.querySelector('[data-investigation]').checked);
 c.querySelector('[data-dynamic]').onclick=()=>begin(null,c.querySelector('[data-limit]').checked,c.querySelector('[data-investigation]').checked,null,true);
 function beginAdaptive(last,timed,investigation){
  const entries=records(),plan=api.adapt(entries,last);
  if(!entries.length)plan.reason='initial';
  begin(plan.seed,timed,investigation,plan);
 }
 function begin(seed,timed,investigation,plan,dynamic=false){
  close();
  const run=dynamic?LAB.oncall.startDynamic(LANG):LAB.oncall.start(seed,LANG);
  const code=dynamic?dynamicLabel:plan?adaptiveLabel:'SRE-'+(seed+1);
  if(!dynamic)write(key,seed);
  const memoryTarget=dynamic?
   t('memória suficiente para o pico de 24 MiB no checkout','enough memory for the 24 MiB checkout peak'):
   t('memória suficiente para 8Mi de consumo','enough memory for 8Mi of usage');
  c.innerHTML=`<section class="lx lxWork"><section class="card lxTask lxMission">
   ${head(title,'',back)}
   <div class="lxGoal">${investigation?investigationLabel:code}<span class="lxClock" role="timer"></span></div>
   <h2 data-alert aria-live="polite"></h2>
   ${dynamic?`<section class="sreLoad" data-load aria-label="${t('Carga simulada','Simulated load')}">
    <span data-load-reading role="status"></span>
    <button class="pop" type="button" data-advance>${t('Avançar rodada','Advance round')}</button>
   </section>`:''}
   <div data-probes></div>
   <div data-chart-slot></div>
   <details class="sreGoals"><summary>${t('Metas da missão','Mission targets')}</summary>
   <div class="lxText"><p>${inline(t('Namespace `shop`. Cada Deployment deve manter duas réplicas de `nginx:1.27`. Cada Service deve selecionar `app` igual ao próprio nome e encaminhar TCP 80 para 80.','Namespace `shop`. Each Deployment needs two replicas of `nginx:1.27`. Each Service must select `app` matching its name and forward TCP 80 to 80.'))}</p></div>
   <p>${inline(t('Mantenha o comando padrão da imagem, {memory} e o tráfego de entrada do fluxo HTTP. Quando configurados, preserve a sonda HTTP GET em `/` na porta 80 e o PVC `NAME-data` montado em `/data` (NAME é o nome do Deployment). O CoreDNS em `kube-system` deve ter duas réplicas.','Keep the default image command, {memory}, and ingress for the HTTP flow. Where configured, preserve the HTTP GET probe at `/` on port 80 and the `NAME-data` PVC mounted at `/data` (NAME is the Deployment name). CoreDNS in `kube-system` needs two replicas.').replace('{memory}',memoryTarget))}</p>
   </details>
   ${investigation?'':`<p>${inline(t('Use `kubectl get events -n shop` e confira a seção Events de `kubectl describe pod NOME -n shop`.','Run `kubectl get events -n shop` and check the Events section of `kubectl describe pod NAME -n shop`.'))}</p>`}
   <details class="sreHistory"><summary>${t('Histórico do plantão','Shift history')} · <span data-event-count></span></summary>
    <div data-comparison></div><ol data-events class="sreEvents"></ol></details>
   ${investigation?'':`<div class="lxActs"><button class="pop" data-inspect>${t('Inspecionar recursos','Inspect resources')}</button></div>`}
   <form class="lxDiagnosis"><label>${t('Causa inicial','Initial cause')}<select required><option value="">${t('Selecione a causa','Select a cause')}</option>
   ${Object.entries(causes).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
   <div class="lxActs"><button class="pop go" data-verify>${t('Verificar recuperação','Verify recovery')}</button></div></form>
   <p role="status" data-feedback></p>
   <button class="lxLink" data-end>${t('Encerrar e ver relatório','End and review')}</button>
   </section><section class="card lxTerm" aria-label="Terminal"></section></section>`;
  const el=q=>c.querySelector(q),select=el('select'),feedback=el('[data-feedback]'),time=el('.lxClock');
  let partialRows=null;
  let reported=false;
  let activeNode=null;
  let chartEvents=[];
  const nodes=['client','checkout','payments'];
  const probePanel=el('[data-probes]');
  probePanel.innerHTML=`<div class="sreFlow">${nodes.map((name,i)=>
   `${i?'<span data-hop><span></span><i aria-hidden="true"></i></span>':''}<button type="button" data-node="${name}" aria-pressed="false" aria-controls="sre-node-${name}">${name}</button>`).join('')}</div>
   <p class="sreStatus" role="status"></p>
   <p id="sre-node-client" data-node-detail="client" hidden></p>
   <div class="sreMetrics">${nodes.slice(1).map(name=>`<section id="sre-node-${name}" data-node-detail="${name}"></section>`).join('')}</div>`;
  function showNode(){
   probePanel.querySelectorAll('[data-node]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.node===activeNode));
   probePanel.querySelectorAll('[data-node-detail]').forEach(detail=>{
    const name=detail.dataset.nodeDetail;
    detail.hidden=name==='client'?activeNode!==name:activeNode!==null&&activeNode!==name;
   });
  }
  probePanel.querySelectorAll('[data-node]').forEach(button=>button.onclick=()=>{
   activeNode=activeNode===button.dataset.node?null:button.dataset.node;
   showNode();
  });
  function clearPartial(){
   if(!partialRows)return;
   partialRows=null;
   feedback.removeAttribute('data-partial');
   feedback.textContent='';
  }
  function partialFacts(rows){
   return rows.filter(r=>!r.healthy).map(({name,ready,endpoints})=>{
    const counts=t(`${name} com ${ready}/2 réplicas disponíveis e ${endpoints}/2 endpoints observados.`,
     `${name} had ${ready}/2 available replicas and ${endpoints}/2 observed endpoints.`);
    const risk=ready===1?t(' A perda da única réplica disponível pode interromper o serviço.',' Losing the only available replica could interrupt service.'):'';
    const requirements=ready===2&&endpoints===2?t(' Confira se a configuração atende à meta e se o rollout terminou.',' Check the configuration and whether the rollout finished.'):'';
    return counts+risk+requirements;
   }).join(' ');
  }
  function tick(){
   const seconds=run.elapsed(),remaining=target-seconds;
   time.classList.toggle('low',timed&&remaining<=60);
   time.textContent=timed?(remaining<0?'+':'')+clock(Math.abs(remaining)):clock(seconds);
  }
  const metricNames={http:'HTTP',ready:t('Réplicas','Replicas'),availablePods:t('Pods prontos','Ready Pods'),pods:'Pods',endpoints:'Endpoints',healthy:t('Estado alvo','Target state')};
  const roundLabel=t('Rodada','Round'),trafficLabel=t('Tráfego','Traffic'),memoryLabel=t('Pico de memória do checkout','Checkout memory peak');
  const loadText=({round,rps,memory})=>`${roundLabel} ${round}/2 · ${trafficLabel} ${rps} req/s · ${memoryLabel} ${memory} MiB`;
  const eventNames={round:roundLabel,alert:t('Alerta','Alert'),sample:t('Intervenção','Intervention'),error:t('Erro no terminal','Terminal error'),pending:t('Verificação pendente','Check incomplete'),recovered:t('Recuperação confirmada','Recovery confirmed')};
  const status=v=>v===null?t('sem origem','no source'):v?'OK':t('falha','failed');
  const value=(key,v)=>key==='http'?status(v):key==='healthy'?(v?'✓':'×'):v;
  const truncateNotice=()=>t('Exibindo apenas os 80 eventos mais recentes.','Only the latest 80 events are shown.');
  function eventLabel(evt,reveal){
   const alert=eventNames.alert+' '+(evt.phase+1);
   if(evt.type==='round')return `${roundLabel} ${evt.load.round}/2 · ${alert}`;
   if(evt.type==='alert')return reveal?alert+' · '+run.steps[evt.phase].name:alert;
   return eventNames[evt.type]+' · '+alert;
  }
  function eventChanges(evt,reveal){
   return evt.changes.filter(d=>reveal||d.key!=='healthy')
    .map(d=>`${d.name} · ${metricNames[d.key]} ${value(d.key,d.from)} → ${value(d.key,d.to)}`);
  }
  function eventAction(evt){
   const operations=['scale','patch','apply','replace','edit','delete','create','rollout','set','label'];
   return evt.action==='save'?t('editor','editor'):operations.includes(evt.action)?evt.action:'';
  }
  function timeline(reveal=!investigation){
   const notice=run.truncated?'<li>'+truncateNotice()+'</li>':'';
   return notice+run.events.slice(-80).reverse().map(evt=>{
    const changes=eventChanges(evt,reveal),action=eventAction(evt);
    if(evt.load)changes.unshift(loadText(evt.load));
    const note=changes.length?changes.join('<br>'):evt.type==='sample'?t('Sem mudança nas métricas','No metric change'):'';
    return `<li><time>${clock(evt.at)}</time><div><b>${eventLabel(evt,reveal)}</b>${action?' · '+action:''}${note?'<br>'+note:''}</div></li>`;
   }).join('');
  }
  function chartMarkup(replay=false){
   return `<section class="sreChart" data-sre-chart ${replay?'data-replay':''} aria-label="${replay?t('Revisão guiada','Guided review'):dynamic?t('Histórico de HTTP e carga','HTTP and load history'):t('Histórico HTTP','HTTP history')}">
    <h3>${dynamic?t('HTTP e carga por evento','HTTP and load by event'):t('HTTP por evento','HTTP by event')}</h3>
    <div data-event-plot aria-hidden="true"></div>
    <p class="sreChartKey"><span class="up">● ${status(true)}</span> <span class="down">× ${status(false)}</span>
     <span class="idle">– ${status(null)}</span> <span>◆ ${eventNames.alert}</span>${dynamic?` <span>◇ ${roundLabel}</span>`:''}</p>
    <p data-event-truncated hidden></p>
    <label>${t('Selecionar evento','Select event')} <input type="range" min="1" max="1" value="1" step="1" data-event-index></label>
    <div data-event-detail aria-live="polite"></div>
    ${replay?`<div class="sreReplayControls">
     <button class="pop" type="button" data-prev-marker>${t('Marco anterior','Previous marker')}</button>
     <button class="pop" type="button" data-next-marker>${t('Próximo marco','Next marker')}</button>
     <label><input type="checkbox" data-baseline> ${t('Comparar com o início do alerta','Compare with the start of the alert')}</label>
    </div>
    <div aria-live="polite"><p data-replay-reference></p><p data-reflection></p></div>
    <table class="sreCompare" data-replay-diff>
     <caption>${t('Leituras da mesma etapa','Readings from the same stage')}</caption>
     <thead><tr><th scope="col">${t('Serviço e métrica','Service and metric')}</th>
      <th scope="col" data-reference-heading></th><th scope="col">${t('Evento selecionado','Selected event')}</th></tr></thead>
     <tbody></tbody>
    </table>`:''}
   </section>`;
  }
  const replayMetrics=['http','ready','availablePods','pods','endpoints'];
  function bindReplay(chart,range,events){
   const previous=chart.querySelector('[data-prev-marker]');
   const next=chart.querySelector('[data-next-marker]');
   const baseline=chart.querySelector('[data-baseline]');
   const table=chart.querySelector('[data-replay-diff]');
   const markers=events.map((evt,i)=>(
    ['alert','round','pending','recovered'].includes(evt.type)||evt.changes.some(d=>replayMetrics.includes(d.key))
   )?i:-1).filter(i=>i>=0);
   const selected=()=>Number(range.value)-1;
   const jump=i=>{
    if(i===undefined)return;
    range.value=i+1;
    range.oninput();
   };
   previous.onclick=()=>jump(markers.findLast(i=>i<selected()));
   next.onclick=()=>jump(markers.find(i=>i>selected()));
   baseline.onchange=()=>range.oninput();
   return evt=>{
    const index=selected();
    const earlier=events[index-1];
    const prior=earlier?.phase===evt.phase?earlier:null;
    const gap=run.truncated&&index===0&&evt.type!=='alert';
    const initial=baseline.checked||!prior;
    const reference=initial?run.steps[evt.phase].initial:prior.rows;
    const alertStart=t('Início do alerta','Start of alert');
    const httpReturned=prior&&evt.rows.every(row=>row.http===true)&&prior.rows.some(row=>row.http!==true);
    previous.setAttribute('aria-disabled',!markers.some(i=>i<index));
    next.setAttribute('aria-disabled',!markers.some(i=>i>index));
    table.querySelector('[data-reference-heading]').textContent=initial?alertStart:t('Evento anterior','Previous event');
    chart.querySelector('[data-replay-reference]').textContent=[
     gap?t('Há uma lacuna no histórico antes deste evento.','There is a gap in the history before this event.'):'',
     initial?alertStart+' · '+clock(run.steps[evt.phase].started):t('Evento anterior','Previous event')+' · '+clock(prior.at),
     evt.type==='recovered'?eventNames.recovered:
      httpReturned?t('Os dois saltos HTTP voltaram a responder nesta leitura.','Both HTTP hops responded again in this reading.'):
       evt.rows.every(row=>row.http===true)?t('Os dois saltos HTTP responderam nesta leitura.','Both HTTP hops responded in this reading.'):''
    ].filter(Boolean).join(' · ');
    chart.querySelector('[data-reflection]').textContent=evt.type==='alert'?
     t('O que esta primeira leitura permite verificar?','What can you verify from this first reading?'):
     evt.type==='recovered'?
      t('Que evidência esta verificação acrescenta às leituras anteriores?','What evidence does this check add to the earlier readings?'):
      evt.type==='pending'&&evt.rows.every(row=>row.http===true)?
       t('O HTTP responde. Quais metas ainda precisam ser verificadas?','HTTP responds. Which targets still need checking?'):
      evt.changes.some(d=>d.key==='endpoints')?
       t('O que a mudança nos endpoints permite concluir? O que o HTTP ainda precisa confirmar?','What can you conclude from the change in endpoints? What does HTTP still need to confirm?'):
       t('O que mudou entre as leituras? O que ainda precisa ser verificado?','What changed between the readings? What still needs to be checked?');
    table.tBodies[0].innerHTML=evt.rows.map(row=>{
     const before=reference.find(reading=>reading.name===row.name);
     return replayMetrics.map(key=>{
      const from=value(key,before[key]),to=value(key,row[key]);
      return `<tr><th scope="row">${row.name} · ${metricNames[key]}</th><td>${from}</td><td>${from===to?to:`<strong>${to}</strong>`}</td></tr>`;
     }).join('');
    }).join('');
   };
  }
  function updateChart(reveal=!investigation){
   const chart=el('[data-sre-chart]'),range=chart.querySelector('[data-event-index]');
   const events=run.events.slice(-80);
   const plot=chart.querySelector('[data-event-plot]');
   const changed=events.length!==chartEvents.length||events.some((evt,i)=>evt!==chartEvents[i]);
   if(changed||!range.oninput){
    chartEvents=events;
    range.max=Math.max(1,events.length);
    range.value=range.max;
    range.disabled=events.length===0;
    const marks=(render)=>`<div class="sreChartMarks">${events.map(render).join('')}</div>`;
    const lane=(name,service)=>`<div class="sreChartRow"><span>${name}</span>${marks(evt=>{
     const http=evt.rows?.find(row=>row.name===service)?.http??null;
     return `<span class="${http===null?'idle':http?'up':'down'}">${http===null?'–':http?'●':'×'}</span>`;
    })}</div>`;
    const loadLane=(label,key)=>`<div class="sreChartRow"><span>${label}</span>${marks(evt=>`<span>${evt.load?.[key]??''}</span>`)}</div>`;
    plot.style.setProperty('--event-width',Math.max(1,events.length)*(dynamic?30:17)+'px');
    plot.innerHTML=`<div class="sreChartRow"><span>${eventNames.alert}</span>
     ${marks(evt=>`<span>${evt.type==='alert'?'◆':evt.type==='round'?'◇':''}</span>`)}</div>
     ${lane('client → checkout','checkout')}${lane('checkout → payments','payments')}
     ${dynamic?loadLane(t('Tráfego (req/s)','Traffic (req/s)'),'rps')+loadLane(t('Pico (MiB)','Peak (MiB)'),'memory'):''}
     <div class="sreChartRow"><span>${t('Evento','Event')}</span>${marks((evt,i)=>`<span>${i===0||i===events.length-1?i+1:''}</span>`)}</div>`;
   }
   const notice=chart.querySelector('[data-event-truncated]');
   notice.hidden=!run.truncated;
   notice.textContent=run.truncated?truncateNotice():'';
   const updateReplay=chart.hasAttribute('data-replay')?bindReplay(chart,range,events):null;
   range.oninput=()=>{
    const evt=events[Number(range.value)-1];
    if(!evt)return;
    const label=`${range.value}/${events.length} · ${clock(evt.at)} · ${eventLabel(evt,reveal)}`;
    range.setAttribute('aria-valuetext',label);
    chart.querySelectorAll('.sreChartMarks').forEach(row=>{
     Array.from(row.children).forEach((mark,i)=>mark.classList.toggle('selected',i===Number(range.value)-1));
    });
    const selected=plot.querySelector('.selected');
    if(selected){
     const mark=selected.getBoundingClientRect(),viewport=plot.getBoundingClientRect();
     if(mark.right>viewport.right)plot.scrollLeft+=mark.right-viewport.right;
     const left=plot.querySelector('.sreChartRow>span').getBoundingClientRect().right;
     if(mark.left<left)plot.scrollLeft-=left-mark.left;
    }
    const readings=evt.rows.map(row=>`${row.name} · HTTP ${status(row.http)}`);
    if(evt.load)readings.push(loadText(evt.load));
    const changes=eventChanges(evt,reveal),action=eventAction(evt);
    if(evt.type==='sample'&&!changes.length)changes.push(t('Sem mudança nas métricas','No metric change'));
    chart.querySelector('[data-event-detail]').innerHTML=`<b>${label}</b>${action?' · '+action:''}<br>${readings.join(' · ')}
     ${changes.length?'<br>'+changes.join('<br>'):''}`;
    updateReplay?.(evt);
   };
   if(changed||!chart.querySelector('[data-event-detail]').textContent.trim())range.oninput();
  }
  function compare(s){
   return `<table class="sreCompare"><caption>${t('Do alerta à última medição','Alert to latest reading')}</caption>
    <thead><tr><th scope="col">${t('Métrica','Metric')}</th>${s.initial.map(r=>`<th scope="col">${r.name}</th>`).join('')}</tr></thead>
    <tbody>${['http','ready','availablePods','endpoints'].map(k=>`<tr><th scope="row">${metricNames[k]}</th>${s.initial.map((r,i)=>{
     const before=value(k,r[k]),after=value(k,s.last[i][k]);
     return `<td>${before===after?after:before+' → <strong>'+after+'</strong>'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function refresh(rows=run.sample()){
   if(partialRows&&rows.some((row,i)=>Object.keys(row).some(key=>row[key]!==partialRows[i][key])))clearPartial();
   const flow=rows.every(r=>r.http)?t('Fluxo HTTP disponível','HTTP flow available'):t('Fluxo HTTP interrompido','HTTP flow interrupted');
   const step=run.steps[run.phase];
   if(dynamic){
    const reading=el('[data-load-reading]'),text=loadText(run.load);
    if(reading.textContent!==text)reading.textContent=text;
    el('[data-advance]').disabled=run.round===2;
    el('[data-verify]').disabled=run.round!==2;
   }
   el('[data-alert]').textContent=t('Alerta ','Alert ')+(run.phase+1)+'/2'+(investigation?'':' · '+step.name);
   probePanel.querySelectorAll('[data-hop]').forEach((hop,i)=>{
    const http=rows[i].http;
    hop.className=http===null?'idle':http?'up':'down';
    hop.firstElementChild.textContent=status(http);
   });
   const summary=flow+(investigation?'':' · '+rows.filter(r=>r.healthy).length+'/2 '+t('serviços no alvo','services on target'));
   const statusLine=probePanel.querySelector('.sreStatus');
   if(statusLine.textContent!==summary)statusLine.textContent=summary;
   const checkout=status(rows[0].http);
   probePanel.querySelector('[data-node-detail="client"]').textContent=
    t(`Origem da sonda no namespace shop. HTTP para checkout · ${checkout}.`,`Probe source in the shop namespace. HTTP to checkout · ${checkout}.`);
   rows.forEach((r,i)=>{
    probePanel.querySelector('[data-node-detail="'+r.name+'"]').innerHTML=`<b>${r.name} ${investigation?'':`<span>${r.healthy?'✓':t('revisar','review')}</span>`}</b>
     <div>${i===0?'client':'checkout'} → ${r.name} <b>${status(r.http)}</b></div>
     <div class="srePods" aria-hidden="true">${Array.from({length:Math.min(10,Math.max(2,r.pods))},(_,i)=>`<i class="${i<r.availablePods?'up':i<r.pods?'down':''}"></i>`).join('')}</div>
     <div>${metricNames.availablePods} <b>${r.availablePods}/${r.pods}</b></div>
     <div>${metricNames.ready} <b>${r.ready}/2</b></div><div>Endpoints <b>${r.endpoints}</b></div>`;
   });
   updateChart();
   el('[data-comparison]').innerHTML=compare(step);
   el('[data-events]').innerHTML=timeline();
   el('[data-event-count]').textContent=run.events.length;
  }
  function stage(){
   clearPartial();
   select.value='';select.disabled=false;
   feedback.textContent=run.phase&&!investigation?t('Checkout recuperado. Um novo alerta chegou no mesmo cluster.','Checkout restored. A new alert arrived in the same cluster.'):'';
   refresh();
  }
  term=mount(el('.lxTerm'),run.session,{onRun:(line,r)=>refresh(run.observe(line,r)),onSave:()=>refresh(run.sample('save'))});
  if(!investigation)el('[data-inspect]').onclick=()=>{
   term.run('kubectl get deployments,pods -n shop --show-labels');
   term.run('kubectl describe service '+run.steps[run.phase].name+' -n shop');
   term.focus();
  };
  if(dynamic)el('[data-advance]').onclick=()=>refresh(run.advance());
  el('.lxDiagnosis').onsubmit=e=>{
   e.preventDefault();
   if(dynamic&&run.round!==2)return;
   if(!run.verify(select.value)){
    select.disabled=true;
    clearPartial();
    const rows=run.steps[run.phase].last;
    if(investigation){
     feedback.textContent=t('Hipótese registrada.','Hypothesis recorded.');
    }else if(run.isPartial(rows)){
     partialRows=rows;
     feedback.setAttribute('data-partial','');
     feedback.textContent=t('HTTP disponível nos dois serviços. O alerta continua aberto.','HTTP is available on both services. The alert remains open.')+' '+partialFacts(rows);
    }else{
     feedback.textContent=t('Hipótese registrada. Compare os recursos com as metas da missão e verifique o HTTP dos dois serviços.','Hypothesis recorded. Compare resources with the mission targets and check HTTP on both services.');
    }
    refresh(rows);return;
   }
   if(run.phase===2)report();else stage();
  };
  el('[data-end]').onclick=report;
  el('[data-chart-slot]').innerHTML=chartMarkup();
  stage();tick();timer=setInterval(tick,1000);scrollTo(0,0);
  const questions={
   cause:[t('Qual foi a causa técnica?','What was the technical cause?'),causes],
   impact:[t('Qual foi o impacto observado no alerta?','What impact did the alert show?'),{
    checkout:t('O primeiro salto falhou e o segundo respondeu.','The first hop failed and the second responded.'),
    payments:t('Somente o segundo salto falhou.','Only the second hop failed.'),
    source:t('O checkout falhou e a sonda de pagamentos ficou sem origem.','Checkout failed and the payments probe had no source.'),
    both:t('Os dois saltos HTTP falharam.','Both HTTP hops failed.')
   }],
   prevention:[t('Qual verificação avalia diretamente a causa dessa falha?','Which preventive check directly tests the cause?'),{
    scale:t('Valide no pipeline que o Deployment de produção declara duas réplicas.','Validate in CI that the production Deployment declares two replicas.'),
    selector:t('Valide no pipeline que o seletor do Service corresponde aos rótulos do template de Pods.','Validate in CI that the Service selector matches the Pod template labels.'),
    port:t('Teste no pipeline se a porta de destino do Service responde a uma requisição HTTP.','Test in CI that the Service target port responds to an HTTP request.'),
  image:t('Confirme no pipeline que a imagem declarada pode ser baixada.','Verify in CI that the declared image can be pulled.'),
  crash:t('Execute a imagem com o comando declarado e verifique se o processo continua em execução.','Run the image with the declared command and check that the process stays running.'),
  oom:t('Meça a memória sob carga representativa e verifique se o limite comporta o consumo.','Measure memory under representative load and check that the limit accommodates usage.'),
  readiness:t('Valide em teste de integração o caminho e a porta da sonda de readiness.','Validate the readiness probe path and port in an integration test.'),
  policy:t('Teste se as políticas permitem o tráfego de entrada a partir de cada origem esperada.','Test that policies allow ingress from each expected source.'),
  pvc:t('Valide que o PVC referenciado existe e que o Pod o monta em /data.','Validate that the referenced PVC exists and that the Pod mounts it at /data.'),
  dns:t('Monitore as duas réplicas disponíveis do CoreDNS e teste a resolução de nomes de serviços.','Monitor both available CoreDNS replicas and test service name resolution.'),
  combined:t('Valide em conjunto a correspondência dos rótulos e o acesso HTTP pela porta de destino.','Validate both label matching and HTTP access through the target port.')
   }]
  };
  function postmortem(step){
   return `<form data-postmortem>
    <h3>${t('Post-mortem opcional','Optional postmortem')}</h3>
    ${Object.entries(questions).map(([name,[prompt,options]])=>`<fieldset><legend>${prompt}</legend>
     <div class="sreChoices">${Object.entries(name==='impact'&&dynamic&&step.fault==='oom'?{...options,
      risk:t('Os dois saltos responderam no início, com risco de falha sob carga maior.','Both hops initially responded, with a risk of failure under higher load.')
     }:options).map(([key,label])=>`<label><input type="radio" name="${name}" value="${key}" required><span>${label}</span></label>`).join('')}</div>
     </fieldset>`).join('')}
    <div class="lxActs"><button class="pop go" type="submit">${t('Revisar respostas','Review answers')}</button>
     <button class="pop" type="button" data-skip>${t('Pular e ver análise','Skip and view analysis')}</button></div>
    <section data-review hidden tabindex="-1"></section>
   </form>`;
  }
  function bindPostmortem(form,step){
   const panel=form.querySelector('[data-review]');
   function reveal(answers){
    const result=answers?LAB.oncall.review(step,answers):null;
    const evidence=step.initial.map(row=>`${row.name} · HTTP ${status(row.http)} · ${metricNames.ready} ${row.ready}/2 · Endpoints ${row.endpoints}`).join('<br>');
    const dynamicOom=dynamic&&step.fault==='oom';
    const dynamicPolicy=dynamic&&step.fault==='policy';
    const lesson=dynamicOom?
     t('O checkout respondeu sob carga inicial. O pico previsto de 24 MiB supera o limite inicial de 10 MiB.','Checkout responded under initial load. The expected peak of 24 MiB exceeds the initial 10 MiB limit.'):
     dynamicPolicy?
      t('A política block-payments bloqueia a entrada. A exceção da rodada 1 expira na rodada 2. Confira se o acesso continua funcionando.','The block-payments policy blocks ingress. The round 1 exception expires in round 2. Check that access still works.'):
      lessons[step.fault].replaceAll('NAME',step.name);
    const finding={
     cause:`${t('Causa confirmada','Confirmed cause')} · ${causes[step.fault]}`,
     impact:[evidence,dynamicOom||dynamicPolicy?lesson:''].filter(Boolean).join('<br>'),
     prevention:questions.prevention[1][step.fault]
    };
    panel.innerHTML=`<h4>${t('Análise do alerta','Alert analysis')}</h4>
     <ul>${Object.entries(questions).map(([name,[prompt]])=>`<li><b>${prompt}</b>
      ${result?` ${result[name]?t('Correto','Correct'):t('Revise sua resposta','Review your answer')}`:''}<br>${finding[name]}</li>`).join('')}</ul>
     <p>${t('Hipótese original','Original hypothesis')} · ${causes[step.answer]||'—'} ${step.answer?(step.answer===step.fault?'✓':'✗'):''} · ${step.checks} ${t('verificações','checks')}</p>
     ${dynamicOom||dynamicPolicy?'':`<p>${lesson}</p>`}
     ${plan?.focus===step.fault?`<p><b>${adaptiveLabel} · ${causes[plan.focus]}</b><br>${adaptiveReasons[plan.reason][1]}</p>`:''}`;
    const guide=document.createElement('details');
    guide.dataset.reference='';
    guide.innerHTML=`<summary>${t('Ver um caminho possível','Show one possible approach')} · ${step.name}</summary>`;
    guide.ontoggle=()=>{
     if(!guide.open||guide.querySelector('ol'))return;
     const labels=[t('Investigar','Investigate'),t('Corrigir','Repair'),t('Confirmar','Confirm')];
     const steps=LAB.oncall.reference(step.fault,LANG);
     if(dynamicOom){
      steps[0]=t('Compare o limite de memória com a demanda de cada rodada. Procure OOMKilled se houver reinícios.','Compare the memory limit with demand each round. Look for OOMKilled if containers restarted.');
      steps[1]=t('Ajuste o limite de memória para suportar o pico de 24 MiB no checkout.','Adjust the memory limit to support the 24 MiB checkout peak.');
     }
     if(dynamicOom||dynamicPolicy){
      steps[2]=t('Avance até a rodada 2 e confirme duas réplicas disponíveis e os dois saltos HTTP.','Advance to round 2 and confirm two available replicas and both HTTP hops.');
     }
     const list=document.createElement('ol');
     steps.forEach((text,i)=>{
      const item=document.createElement('li'),label=document.createElement('b');
      label.textContent=labels[i];
      item.append(label,' · '+text);
      list.append(item);
     });
     const prompt=document.createElement('p');
     prompt.textContent=t('Que leituras sustentam a sua estratégia? Outras sequências também podem funcionar.','Which readings support your approach? Other sequences may work too.');
     guide.append(list,prompt);
    };
    panel.append(guide);
    panel.hidden=false;
    panel.focus();
   }
   form.onchange=()=>{panel.hidden=true;panel.replaceChildren()};
   form.onsubmit=e=>{
    e.preventDefault();
    if(form.reportValidity())reveal(Object.fromEntries(new FormData(form)));
   };
   form.querySelector('[data-skip]').onclick=()=>reveal(null);
  }
  function report(){
   if(reported)return;
   reported=true;
   close();
   const seconds=run.elapsed(),complete=run.phase===2;
   const points=run.steps.reduce((n,s)=>n+(s.answer===s.fault)+(s.at!==null)+(s.protected&&s.at!==null),0);
   const comparison=complete&&!dynamic?saveComparison({at:Date.now(),seed,timed,seconds,points,hits:run.steps.map(s=>s.answer===s.fault),
    ...(plan?{adaptive:true}:{}),...(investigation?{investigation:true}:{})}):'';
   c.innerHTML=`<section class="lx lxReport"><section class="card">${head(t('Relatório do plantão','Shift report'),code,back)}
    <p class="lxScore ${complete?'ok':'no'}"><b>${points}/6</b> ${complete?t('Fluxo recuperado','Flow restored'):t('Plantão incompleto','Incomplete shift')}</p>
    <p>${clock(seconds)} ${timed?'· '+t('Meta de 10 minutos','10-minute target'):''}</p>
    <p>${t('Um ponto por diagnóstico correto, um por recuperação e um por recuperar sem degradar o outro serviço.','One point for a correct diagnosis, one for recovery and one for recovery without degrading the other service.')}</p>
    ${plan?`<p data-adaptive-reason>${adaptiveReasons[plan.reason][0]}</p>`:''}
    ${comparison}
    <h2>${t('Revisão guiada','Guided review')}</h2>
    <p>${t('Percorra os marcos ou use o controle para ver cada evento. A revisão não executa comandos.','Jump between milestones or use the slider to inspect each event. Reviewing events does not run commands.')}</p>
    ${chartMarkup(true)}
    ${run.steps.filter(s=>s.started!==undefined).map(s=>`<h2>${s.name} · ${s.at===null?t('pendente','pending'):clock(s.at)}</h2>
     <ol class="sreEvents"><li><time>${clock(s.started)}</time> ${eventNames.alert}</li>
     ${s.partial?`<li><time>${clock(s.partial.at)}</time> ${t('Primeira verificação parcial','First partial check')}</li>`:''}
     <li><time>${clock(s.at??seconds)}</time> ${s.at===null?t('Pendente no encerramento','Pending at shift end'):eventNames.recovered}</li></ol>
     ${compare(s)}
     ${s.partial?`<p data-partial><time>${clock(s.partial.at)}</time> · ${t('Na primeira verificação parcial, o HTTP respondeu nos dois serviços.','At the first partial check, both services responded over HTTP.')} ${partialFacts(s.partial.rows)}</p>`:''}
     <p>${s.protected?t('Outro serviço preservado.','Other service preserved.'):t('O outro serviço também sofreu degradação durante a intervenção.','The other service was also degraded during intervention.')}</p>
     ${postmortem(s)}`).join('')}
    <h2>${t('Histórico do plantão','Shift history')}</h2><ol class="sreEvents">${timeline(true)}</ol>
    <div class="lxActs"><button class="pop go" data-retry>${t('Repetir cenário','Replay scenario')}</button><button class="pop" data-new>${dynamic?t('Novo plantão normal','New normal shift'):t('Novo plantão','New shift')}</button></div></section></section>`;
   el('[data-retry]').onclick=()=>begin(seed,timed,investigation,plan,dynamic);
   el('[data-new]').onclick=()=>plan?beginAdaptive(seed,timed,investigation):begin(LAB.oncall.draw(dynamic?read(key):seed),timed,investigation);
   const reportHeading=el('h1');
   if(reportHeading){
    reportHeading.tabIndex=-1;
    reportHeading.focus({preventScroll:true});
   }
   updateChart(true);
   c.querySelectorAll('[data-postmortem]').forEach((form,i)=>bindPostmortem(form,run.steps[i]));
   scrollTo(0,0);
  }
 }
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
// ADR-067: só há persistência quando a pessoa escolhe salvar neste navegador.
function hpaTraining(){
 const key='k8s-hpa-training-v1',api=LAB.capacity.training;
 let history=[],saved=false,error=false,practiced=false;
 function load(){
  const value=JSON.parse(localStorage.getItem(key)??'null');
  saved=Array.isArray(value);
  history=api.history(value);
 }
 try{load()}catch{error=true}
 function save(){
  try{
   localStorage.setItem(key,JSON.stringify(history));
   saved=true;
   error=false;
  }catch{saved=false;error=true}
 }
 function clear(){
  try{
   localStorage.removeItem(key);
   history=[];
   saved=false;
   error=false;
   practiced=false;
  }catch{error=true}
 }
 function record(results){
  // Releia antes de gravar para respeitar uma exclusão feita em outra aba.
  if(saved){
   try{load()}catch{saved=false;error=true}
  }
  history=api.record(history,results);
  practiced=false;
  if(saved)save();
 }
 return {save,clear,record,completePractice(){practiced=true},
  read:()=>({history:api.history(history),saved,error,plan:practiced?null:api.recommend(history)})};
}

/** route: 'lab', 'lab/ID' ou 'exam/cka'. */
function capacity(c){
 const training=hpaTraining();
 const title=t('Capacidade e HPA','Capacity and HPA'),back=['#sim/lab/sre',t('Plantão SRE no terminal','SRE terminal shift')];
 const phases=[t('Carga inicial','Initial load'),t('Pico de carga','Peak load'),t('Retorno à carga inicial','Return to initial load')];
 const nextLabels=[t('Iniciar pico','Start peak'),t('Reduzir carga','Reduce load'),t('Ver relatório','View report')];
 const criteria={
  hpa:t('Preserve o HPA checkout com alvo de CPU de 60%, mínimo de 2 e máximo de 6 réplicas.','Keep the checkout HPA at 60% CPU with a minimum of 2 and a maximum of 6 replicas.'),
  resources:t('Defina requests e limits positivos de CPU e memória. Cada limit deve ser pelo menos igual ao request. O request de memória deve cobrir o consumo de 192 MiB por Pod.','Set positive CPU and memory requests and limits. Each limit must be at least its request. The memory request must cover the 192 MiB consumed per Pod.'),
  available:t('Conclua o rollout com nginx:1.27 no node-1. Todas as réplicas desejadas devem estar prontas, sem Pods em Pending. Confira os requests e o alocável do nó.','Complete the rollout with nginx:1.27 on node-1. All desired replicas must be ready, with zero Pending Pods. Check requests against the node’s allocatable resources.')
 };
 const loadGoals=[
  t('Estabilize a carga inicial em 2 réplicas desejadas e prontas.','Stabilize initial load at 2 desired and ready replicas.'),
  t('No pico, fique acima de 2 réplicas prontas. Tanto réplicas prontas × request de CPU × 60% quanto réplicas prontas × limit de CPU devem cobrir a demanda.','At peak, have more than 2 ready replicas. Both ready replicas × CPU request × 60% and ready replicas × CPU limit must cover demand.'),
  t('Volte a 2 réplicas desejadas e prontas.','Return to 2 desired and ready replicas.')
 ];
 const value=(n,unit='')=>n==null?t('Desconhecido','Unknown'):n+unit;
 const metric=(label,n,unit)=>`<div><dt>${label}</dt><dd>${value(n,unit)}</dd></div>`;
 const pods=[
  ['desired',t('Desejadas','Desired')],['ready',t('Prontas','Ready')],['pending','Pending']
 ];
 const metrics=s=>`<dl class="lxCapacityMetrics">
  ${pods.map(([key,label])=>`<div><dt>${label}</dt><dd>${value(s[key])}</dd>
   ${s[key]==null?'':`<meter aria-label="${label}" min="0" max="${Math.max(6,s.desired??0,s.ready??0,s.pending??0)}" value="${s[key]}"></meter>`}</div>`).join('')}
  ${metric(t('Demanda total','Total demand'),s.demand,' mCPU')}
  ${metric(t('Uso de CPU no HPA','HPA CPU utilization'),s.utilization,'%')}
  ${metric(t('Alvo de CPU no HPA','HPA CPU target'),s.target,'%')}
  ${metric('CPU request / Pod',s.requestCpu,' mCPU')}
  ${metric('CPU limit / Pod',s.limitCpu,' mCPU')}
  ${metric(t('Request de memória / Pod','Memory request / Pod'),s.requestMi,' MiB')}
  ${metric(t('Limit de memória / Pod','Memory limit / Pod'),s.limitMi,' MiB')}
  ${metric(t('CPU alocável no node-1','Allocatable CPU on node-1'),s.nodeCpu,' mCPU')}
  ${metric(t('Memória alocável no node-1','Allocatable memory on node-1'),s.nodeMi,' MiB')}
 </dl>`;
 const checks=s=>`<ul class="lxRules">${Object.entries({...criteria,load:loadGoals[s.phase]}).map(([key,label])=>
  `<li><b>${s.checks[key]?t('Cumprido','Met'):t('Pendente','Unmet')}</b> · ${label}</li>`).join('')}</ul>`;
 const peakMetrics=s=>`<dl>
  ${metric('CPU request',s.requestCpu,' mCPU')}
  ${metric(t('Request de memória','Memory request'),s.requestMi,' MiB')}
  ${pods.map(([key,label])=>metric(label,s[key])).join('')}
  ${metric(t('Utilização de CPU','CPU utilization'),s.utilization,'%')}
 </dl>`;
 const peakCard=(s,label,marker='')=>`<div class="lxPeakCard" ${marker}><p><b>${label}</b></p>${peakMetrics(s)}</div>`;

 const stabilityLabels=[
  t('Tempo','Time'),t('Demanda','Demand'),t('Recomendação instantânea','Instant recommendation'),t('Réplicas aplicadas','Applied replicas')
 ];

 function stabilityReport(){
  return `<details class="lxStability" data-stability>
   <summary>${t('Estabilização do HPA','HPA stabilization')}</summary>
   <p>${t('Neste exemplo fixo, o request é de 500 mCPU por Pod, o alvo de CPU é 60% e o HPA permite de 2 a 6 réplicas. O último pico de 1200 mCPU ocorre em 0 s. A demanda cai para 300 mCPU em 15 s, sobe para 900 mCPU apenas em 240 s e volta a 300 mCPU.','In this fixed example, the request is 500 mCPU per Pod, the CPU target is 60%, and the HPA allows 2 to 6 replicas. The last 1200 mCPU peak occurs at 0 s. Demand drops to 300 mCPU at 15 s, rises to 900 mCPU only at 240 s, then returns to 300 mCPU.')}</p>
   <p><strong>${t('Antes de avançar, quantas réplicas você espera em 300 s?','Before advancing, how many replicas do you expect at 300 s?')}</strong></p>
   <div role="status" aria-live="polite" aria-atomic="true">
    <dl class="lxCapacityMetrics">
     <div><dt>${stabilityLabels[0]}</dt><dd data-stability-time></dd></div>
     <div><dt>${stabilityLabels[1]}</dt><dd data-stability-demand></dd></div>
     <div><dt>${stabilityLabels[2]}</dt><dd data-stability-raw></dd></div>
     <div><dt>${stabilityLabels[3]}</dt><dd data-stability-applied></dd></div>
    </dl>
    <p data-stability-source></p>
   </div>
   <div class="lxActs">
    <button type="button" class="pop go" data-stability-step="15">+15 s</button>
    <button type="button" class="pop go" data-stability-step="60">+60 s</button>
    <button type="button" class="pop" data-stability-reset>${t('Reiniciar','Reset')}</button>
   </div>
   <p>${t('Para reduzir a escala, o HPA usa o maior valor recomendado na janela móvel de 300 s. Cada amostra expira 300 s após seu próprio registro. Um pico menor entra na janela com seu próprio prazo, sem reiniciar o prazo do pico anterior. Recomendações acima da escala atual são aplicadas imediatamente neste exemplo.','To scale down, the HPA uses the highest recommendation in the rolling 300 s window. Each sample expires 300 s after it was recorded. A smaller peak enters the window with its own expiry without restarting the previous peak’s timer. Recommendations above the current scale are applied immediately in this example.')}</p>
   <table>
    <caption>${t('Histórico de mudanças','Change history')}</caption>
    <thead><tr>${[stabilityLabels[0],stabilityLabels[1],t('Instantânea','Instant'),t('Aplicadas','Applied')].map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody data-stability-history></tbody>
   </table>
  </details>`;
 }

 function bindStability(el){
  const details=el('[data-stability]');
  const steps=details.querySelectorAll('[data-stability-step]');
  const time=details.querySelector('[data-stability-time]'),demand=details.querySelector('[data-stability-demand]');
  const raw=details.querySelector('[data-stability-raw]'),applied=details.querySelector('[data-stability-applied]');
  const source=details.querySelector('[data-stability-source]'),history=details.querySelector('[data-stability-history]');
  let simulation;
  function render(state){
   time.textContent=value(state.seconds,' s');
   demand.textContent=value(state.demand,' mCPU');
   raw.textContent=value(state.raw);
   applied.textContent=value(state.applied);
   source.textContent=state.done?
    t('Aos 540 s, a recomendação de 3 réplicas saiu da janela. Restam apenas recomendações de 2 réplicas.','At 540 s, the recommendation for 3 replicas expired. Only recommendations for 2 replicas remain.'):
    t(`A amostra de ${state.source} s mantém ${state.applied} réplicas até o instante ${state.expires} s. Faltam ${state.expires-state.seconds} s.`,`The sample at ${state.source} s holds ${state.applied} replicas until ${state.expires} s. ${state.expires-state.seconds} s remaining.`);
   history.innerHTML=state.history.map(row=>`<tr><th scope="row">${row.seconds} s</th><td>${row.demand} mCPU</td><td>${row.raw}</td><td>${row.applied}</td></tr>`).join('');
   for(const step of steps)step.disabled=state.done;
  }
  function reset(){
   simulation=LAB.capacity.stabilization();
   render(simulation.read());
  }
  details.addEventListener('toggle',()=>{if(details.open&&!simulation)reset()});
  for(const step of steps)step.onclick=()=>render(simulation.step(Number(step.dataset.stabilityStep)));
  details.querySelector('[data-stability-reset]').onclick=reset;
 }

 function velocityReport(){
  const policy=(label,attribute,selected)=>`<label>${label}
   <select ${attribute}>${[1,2,4].map(n=>`<option value="${n}"${n===selected?' selected':''}>${n} ${n===1?'Pod':'Pods'} / 60 s</option>`).join('')}</select>
  </label>`;
  const advancedPolicy=(direction,label)=>`<fieldset class="lxVelocityPolicy">
   <legend>${label}</legend>
   <div class="lxVelocityControls">
    <label>${t('Política Percent','Percent policy')}
     <select data-velocity-${direction}-percent>
      <option value="0">${t('Só Pods','Pods only')}</option>
      ${[25,50,100].map(n=>`<option value="${n}">${n}% / 60 s</option>`).join('')}
     </select>
    </label>
    <label>selectPolicy
     <select data-velocity-${direction}-select>
      <option value="Max">${t('Max (maior mudança)','Max (largest change)')}</option>
      <option value="Min">${t('Min (menor mudança)','Min (smallest change)')}</option>
      <option value="Disabled">${t('Disabled (bloqueia)','Disabled (blocks scaling)')}</option>
     </select>
    </label>
   </div>
  </fieldset>`;
  return `<details class="lxStability" data-velocity>
   <summary>${t('Velocidade de escala do HPA','HPA scaling speed')}</summary>
   <p>${t('O cenário começa com 2 Pods. O request é de 500 mCPU por Pod, o alvo de CPU é de 60% e o HPA permite de 2 a 6 réplicas. A demanda começa em 1800 mCPU aos 0 s e cai para 300 mCPU. A janela de estabilização de aumento é sempre de 0 s. A de redução começa em 0 s e pode ser ajustada para 300 s.','The scenario starts with 2 Pods. The request is 500 mCPU per Pod, the CPU target is 60%, and the HPA allows 2 to 6 replicas. Demand starts at 1800 mCPU at 0 s and drops to 300 mCPU. The scale-up stabilization window is always 0 s. The scale-down window starts at 0 s and can be set to 300 s.')}</p>
   <div class="lxVelocityControls">
    ${policy(t('Limite de aumento (scaleUp)','Scale-up limit (scaleUp)'),'data-velocity-up',2)}
    ${policy(t('Limite de redução (scaleDown)','Scale-down limit (scaleDown)'),'data-velocity-down',1)}
    <label>${t('Queda da demanda','Demand drop')}
     <select data-velocity-drop><option value="240">240 s</option><option value="75">75 s</option></select>
    </label>
    <label>${t('Estabilização de redução','Scale-down stabilization')}
     <select data-velocity-window><option value="0">0 s</option><option value="300">300 s</option></select>
    </label>
   </div>
   <p>${t('Com 300 s, a redução considera a maior recomendação na janela. A retenção termina 300 s após a última amostra que registrou essa recomendação alta, independentemente do instante da queda.','With 300 s, scale-down considers the highest recommendation in the window. The hold ends 300 s after the last sample that recorded that high recommendation, regardless of when demand drops.')}</p>
   <details class="lxVelocityAdvanced" data-velocity-advanced>
    <summary>${t('Políticas avançadas (Percent e selectPolicy)','Advanced policies (Percent and selectPolicy)')}</summary>
    <p>${t('A variação percentual usa a base no início da janela e é arredondada para cima. Disabled bloqueia apenas a direção configurada. Alterar qualquer opção reinicia esta simulação.','The percentage change uses the base at the start of the window and rounds up. Disabled blocks only the configured direction. Changing any option resets this simulation.')}</p>
    ${advancedPolicy('up',t('Aumento (scaleUp)','Scale up (scaleUp)'))}
    ${advancedPolicy('down',t('Redução (scaleDown)','Scale down (scaleDown)'))}
   </details>
   <p><strong>${t('Antes de avançar, quantas réplicas você espera logo após a queda? Como o momento da queda altera sua previsão?','Before advancing, how many replicas do you expect right after the drop? How does the timing of the drop change your prediction?')}</strong></p>
   <div role="status" aria-atomic="true">
    <dl class="lxCapacityMetrics">
     <div><dt>${stabilityLabels[0]}</dt><dd data-velocity-time></dd></div>
     <div><dt>${stabilityLabels[1]}</dt><dd data-velocity-demand></dd></div>
     <div><dt>${stabilityLabels[2]}</dt><dd data-velocity-raw></dd></div>
     <div hidden><dt>${t('Recomendação estabilizada','Stabilized recommendation')}</dt><dd data-velocity-stabilized></dd></div>
     <div><dt>${t('Base no início da janela','Base at window start')}</dt><dd data-velocity-base></dd></div>
     <div><dt>${stabilityLabels[3]}</dt><dd data-velocity-applied></dd></div>
    </dl>
    <p data-velocity-status></p>
    <p data-velocity-cause hidden></p>
    <p data-velocity-decision hidden></p>
   </div>
   <div class="lxActs">
    <button type="button" class="pop go" data-velocity-step="15">+15 s</button>
    <button type="button" class="pop go" data-velocity-step="60">+60 s</button>
    <button type="button" class="pop go" data-velocity-next hidden>${t('Próxima mudança','Next change')}</button>
    <button type="button" class="pop" data-velocity-reset>${t('Reiniciar','Reset')}</button>
   </div>
   <details><summary>${t('Como calcular a base da janela?','How do you calculate the window base?')}</summary>
   <p>${t('Para encontrar a base comum às duas direções, subtraia das réplicas atuais as adicionadas nos últimos 60 s e some as removidas no mesmo período. Com estabilização de redução em 0 s, queda aos 75 s e limites de +2/−1, o HPA passa de 6 para 3 réplicas. A base é 4, pois 2 réplicas foram adicionadas aos 60 s, e a política permite reduzir 1 a partir dessa base.','To find the shared base, subtract replicas added in the last 60 s from the current count and add back replicas removed in the same period. With scale-down stabilization set to 0 s, a drop at 75 s and +2/−1 limits, the HPA goes from 6 to 3 replicas. The base is 4 because 2 replicas were added at 60 s, and the policy allows a reduction of 1 from that base.')}</p></details>
   <table class="lxVelocityHistory">
    <caption>${t('Histórico de mudanças','Change history')}</caption>
    <thead><tr>${[stabilityLabels[0],stabilityLabels[1],t('Instantânea','Instant'),'Base',t('Aplicadas','Applied')].map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody data-velocity-history></tbody>
   </table>
   <details class="lxVelocityYaml">
    <summary>${t('Políticas em YAML','Policies in YAML')}</summary>
    <pre><code data-velocity-yaml></code></pre>
   </details>
  </details>`;
 }

 function bindVelocity(el){
  const details=el('[data-velocity]');
  const fields=Object.fromEntries(
   ['up','down','drop','window','next','up-percent','down-percent','up-select','down-select',
    'time','demand','raw','stabilized','base','applied','status','cause','decision','history','yaml']
    .map(name=>[name,details.querySelector(`[data-velocity-${name}]`)])
  );
  const steps=details.querySelectorAll('[data-velocity-step]');
  let simulation,advanced,stabilizationActive;

  function causeLabel(cause){
   return {
    stabilization:t('Estabilização','Stabilization'),
    rate:t('Limite de velocidade','Rate limit'),
    disabled:t('Direção bloqueada','Direction disabled'),
    none:t('Sem restrição','No restriction')
   }[cause];
  }

  function causeText(state){
   switch(state.cause){
    case 'stabilization':
     return t(`A recomendação alta mantém a escala até o instante ${state.expires} s.`,
      `The high recommendation holds the current scale until ${state.expires} s.`);
    case 'rate':
     return t('A política de velocidade limita a mudança neste instante.','The rate policy limits the change at this point.');
    case 'disabled':
     return t('Disabled bloqueia a mudança nesta direção.','Disabled blocks changes in this direction.');
    default:
     return t('Nenhuma restrição limita a recomendação neste instante.','No restriction limits the recommendation at this point.');
   }
  }

  function decision(state){
   const {direction,base,podsDelta,percentDelta,selectedDelta,selection,winner,applied}=state;
   if(!direction)return t('A recomendação já coincide com a escala atual.','The recommendation already matches the current scale.');
   const label=direction==='up'?'scaleUp':'scaleDown';
   if(selection==='Disabled'){
    return t(`${label} bloqueado por Disabled. A escala permanece em ${applied} réplicas.`,
     `${label} is blocked by Disabled. Scaling stays at ${applied} replicas.`);
   }
   const sign=direction==='up'?'+':'−';
   const candidates=`Pods ${sign}${podsDelta}`+(percentDelta===null?'':`, Percent ${sign}${percentDelta}`);
   const result=winner==='tie'?t('empate','tie'):winner;
   const limit=direction==='up'?base+selectedDelta:base-selectedDelta;
   return t(`${label}, base ${base} (${candidates}). ${selection} escolhe ${sign}${selectedDelta} (${result}). O limite bruto é ${limit}. O HPA aplica ${applied} réplicas dentro da faixa de 2 a 6.`,
    `${label}, base ${base} (${candidates}). ${selection} selects ${sign}${selectedDelta} (${result}). The raw limit is ${limit}. The HPA applies ${applied} replicas within the 2–6 range.`);
  }

  function render(state){
   fields.time.textContent=value(state.seconds,' s');
   fields.demand.textContent=value(state.demand,' mCPU');
   fields.raw.textContent=value(state.raw);
   fields.base.textContent=value(state.base);
   fields.applied.textContent=value(state.applied);
   const difference=state.applied-state.raw;
   fields.status.textContent=difference<0?
    t(`Déficit frente à meta de réplicas: ${-difference}.`,`Replica shortfall relative to target: ${-difference}.`):
    difference>0?
     t(`Excesso frente à meta de réplicas: ${difference}.`,`Replica surplus relative to target: ${difference}.`):
     t('As réplicas aplicadas atingem a meta.','Applied replicas match the target.');
   fields.stabilized.parentElement.hidden=!stabilizationActive;
   fields.stabilized.textContent=stabilizationActive?value(state.stabilized):'';
   fields.cause.hidden=!stabilizationActive;
   fields.cause.textContent=stabilizationActive?causeText(state):'';
   const showDecision=advanced&&state.cause!=='stabilization';
   fields.decision.hidden=!showDecision;
   fields.decision.textContent=showDecision?decision(state):'';
   fields.history.innerHTML=state.history.map(row=>{
    const stabilized=stabilizationActive?`<small>${t('Estab.','Stab.')} ${row.stabilized}</small>`:'';
    const cause=stabilizationActive?`<small>${causeLabel(row.cause)}${row.cause==='stabilization'?t(` até ${row.expires} s`,` until ${row.expires} s`):''}</small>`:'';
    return `<tr><th scope="row">${row.seconds} s</th><td>${row.demand} mCPU</td><td>${row.raw}${stabilized}</td><td>${row.base}</td><td>${row.applied}${cause}</td></tr>`;
   }).join('');
   fields.next.hidden=!stabilizationActive;
   fields.next.disabled=state.done;
   for(const step of steps)step.disabled=state.done;
  }

  function reset(){
   const up=Number(fields.up.value),down=Number(fields.down.value),drop=Number(fields.drop.value);
   const options=Object.fromEntries(['up','down'].map(direction=>[direction,{
    percent:Number(fields[`${direction}-percent`].value),
    select:fields[`${direction}-select`].value
   }]));
   advanced=Object.values(options).some(({percent,select})=>percent!==0||select!=='Max');
   options.windowSeconds=Number(fields.window.value);
   stabilizationActive=options.windowSeconds>0;
   simulation=LAB.capacity.velocity(up,down,drop,options);
   fields.yaml.textContent=globalThis.jsyaml.dump({behavior:simulation.behavior});
   render(simulation.read());
  }

  details.addEventListener('toggle',()=>{if(details.open&&!simulation)reset()});
  for(const select of details.querySelectorAll('select'))select.onchange=reset;
  for(const step of steps)step.onclick=()=>{
   if(!simulation)reset();
   render(simulation.step(Number(step.dataset.velocityStep)));
  };
  fields.next.onclick=()=>{
   if(!simulation)reset();
   let state=simulation.read();
   const historyLength=state.history.length;
   while(!state.done&&state.history.length===historyLength)state=simulation.step(15);
   render(state);
  };
  details.querySelector('[data-velocity-reset]').onclick=reset;
 }

 function peakReport(entry,peak){
  return `<section class="lxPeakReport" aria-labelledby="capacity-peak-comparison">
   <h2 id="capacity-peak-comparison">${t('Como o pico foi resolvido','How the peak was resolved')}</h2>
   <div class="lxPeakGrid">
    ${peakCard(entry,t('Entrada do pico','At peak entry'),'data-peak-entry')}
    ${peakCard(peak,t('Pico resolvido','Resolved peak'),'data-peak-resolved')}
   </div>
   ${entry.ok?`<p>${t('A entrada do pico já cumpria as metas. O dimensionamento feito antes do pico foi preventivo.','Peak entry already met the targets. Sizing before the peak was preventive.')}</p>`:''}
   <form class="lxPeakForm" novalidate aria-labelledby="capacity-peak-experiment">
    <h3 id="capacity-peak-experiment">${t('Teste opcional de requests','Optional request experiment')}</h3>
    <p id="capacity-peak-scenario">${t('O teste usa o cenário inicial padrão com demanda de 1200 mCPU, sem as outras mudanças da sua tentativa. Os limits do pico resolvido ficam fixos.','The test uses the default starting scenario at 1200 mCPU, without the other changes from your attempt. Limits are fixed at their resolved peak values.')}</p>
    <div class="lxPeakGrid">
     <label>CPU request (mCPU)
      <input data-peak-cpu type="number" inputmode="numeric" required min="1" max="${peak.limitCpu}" step="1" value="${peak.requestCpu}" aria-describedby="capacity-peak-cpu-limit">
      <small id="capacity-peak-cpu-limit">CPU limit ${value(peak.limitCpu,' mCPU')}</small>
     </label>
     <label>${t('Request de memória (MiB)','Memory request (MiB)')}
      <input data-peak-memory type="number" inputmode="numeric" required min="1" max="${peak.limitMi}" step="1" value="${peak.requestMi}" aria-describedby="capacity-peak-memory-limit">
      <small id="capacity-peak-memory-limit">${t('Limit de memória','Memory limit')} ${value(peak.limitMi,' MiB')}</small>
     </label>
     <label>${t('Previsão opcional de réplicas desejadas (2–6)','Optional prediction of desired replicas (2–6)')}
      <input data-peak-prediction type="number" inputmode="numeric" min="2" max="6" step="1">
     </label>
    </div>
    <p data-peak-error id="capacity-peak-error" role="alert"></p>
    <button class="pop go" data-peak-submit>${t('Simular requests','Simulate requests')}</button>
   </form>
   <div data-peak-result aria-live="polite" aria-atomic="true"></div>
  </section>`;
 }

 function bindPeakExperiment(el,run,peak){
  const cpu=el('[data-peak-cpu]'),memory=el('[data-peak-memory]'),forecast=el('[data-peak-prediction]');
  const form=cpu.form,error=el('[data-peak-error]'),result=el('[data-peak-result]');
  const inputs=[cpu,memory,forecast];
  function clear(){
   error.textContent='';
   result.replaceChildren();
   for(const input of inputs){
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-errormessage');
   }
  }
  function invalid(input,message){
   input.setAttribute('aria-invalid','true');
   input.setAttribute('aria-errormessage',error.id);
   error.textContent=message;
   input.focus();
  }
  form.oninput=clear;
  form.onsubmit=event=>{
   event.preventDefault();
   clear();
   const requestError=t('Informe requests inteiros de CPU e memória, de 1 até o limit correspondente.','Enter whole CPU and memory requests from 1 up to their respective limits.');
   for(const input of [cpu,memory]){
    if(!input.validity.valid){invalid(input,requestError);return}
   }
   if(!forecast.validity.valid){
    invalid(forecast,t('Informe uma previsão inteira de 2 a 6 ou deixe o campo em branco.','Enter a whole-number prediction from 2 to 6 or leave it blank.'));
    return;
   }
   const s=run.experiment(cpu.valueAsNumber,memory.valueAsNumber);
   if(!s){invalid(cpu,requestError);return}
   const outcome=(ok,label)=>`<li><b>${ok?t('Cumprido','Met'):t('Pendente','Unmet')}</b> · ${label}</li>`;
   result.innerHTML=`<h3>${t('Resultado da simulação','Simulation result')}</h3>
    <div class="lxPeakGrid">
     ${peakCard(peak,t('Pico real','Actual peak'))}
     ${peakCard(s,t('Pico simulado','Simulated peak'))}
    </div>
    ${forecast.value?`<p>${t('Sua previsão','Your prediction')} <b>${forecast.valueAsNumber}</b> · ${t('Desejadas na simulação','Desired in the simulation')} <b>${value(s.desired)}</b></p>`:''}
    <ul class="lxRules">
     ${outcome(s.checks.available,t('Disponibilidade das réplicas desejadas','Availability of desired replicas'))}
     ${outcome(s.ready*s.requestCpu*0.6>=s.demand,t('Meta de CPU de 60%','60% CPU target'))}
     ${outcome(s.requestMi>=192,t('Request de memória cobre o consumo de 192 MiB por Pod','Memory request covers the 192 MiB consumed per Pod'))}
     ${outcome(s.ready>2,t('Mais de 2 réplicas prontas','More than 2 ready replicas'))}
    </ul>`;
  };
 }

 function trainingPanel(){
  return `<section class="lxHpaHistory" data-hpa-history aria-labelledby="hpa-history-title">
   <h3 id="hpa-history-title">${t('Histórico do treino de HPA','HPA practice history')}</h3>
   <p>${t('O histórico guarda apenas os erros das últimas cinco rodadas normais completas. Ele fica em memória até você optar por salvar neste navegador.','History keeps only mistakes from the last five completed standard rounds. It stays in memory until you choose to save it in this browser.')}</p>
   <p>${t('O reforço aparece após dois erros na mesma causa, com pelo menos um nas últimas duas rodadas. O reforço não altera o histórico.','Follow-up practice appears after two mistakes on the same cause, including one in the last two rounds. Follow-ups do not change your history.')}</p>
   <p role="status" tabindex="-1" data-hpa-history-status>
    ${t('Rodadas no histórico','Rounds in history')} <strong data-hpa-count></strong> · <span data-hpa-history-mode></span>
   </p>
   <p role="alert" data-hpa-storage-error></p>
   <div class="lxActs" data-hpa-history-actions>
    <button type="button" class="pop" data-hpa-save>${t('Salvar neste navegador','Save in this browser')}</button>
    <button type="button" class="pop" data-hpa-clear>${t('Limpar histórico e desativar o salvamento','Clear history and turn off saving')}</button>
   </div>
  </section>`;
 }

 function bindTrainingPanel(){
  const panel=c.querySelector('[data-hpa-history]');
  const el=selector=>panel.querySelector(selector);
  const save=el('[data-hpa-save]'),clear=el('[data-hpa-clear]');
  function refresh(){
   const {history,saved,error,plan}=training.read();
   el('[data-hpa-count]').textContent=history.length;
   el('[data-hpa-history-mode]').textContent=saved?t('Salvamento ativado','Saving enabled'):t('Histórico em memória','History in memory');
   el('[data-hpa-storage-error]').textContent=error?t('Não foi possível acessar o armazenamento do navegador.','Browser storage could not be accessed.'):'';
   if(saved&&document.activeElement===save)el('[data-hpa-history-status]').focus();
   save.hidden=saved;
   el('[data-hpa-adaptive]')?.remove();
   if(plan){
    const button=document.createElement('button');
    button.type='button';
    button.className='pop';
    button.dataset.hpaAdaptive='';
    button.textContent=t('Fazer reforço de dois incidentes','Practice two follow-up incidents');
    button.onclick=()=>startDrill(plan);
    el('[data-hpa-history-actions]').append(button);
   }
  }
  save.onclick=()=>{training.save();refresh()};
  clear.onclick=()=>{training.clear();refresh()};
  refresh();
 }

 function startDrill(plan=null,variable=false){
  const choices=[
   ['metric',t('CPU sem request','Missing CPU request'),t('Sem request de CPU por Pod, o HPA não conseguiu calcular a utilização relativa à meta de 60%.','Without a CPU request per Pod, the HPA could not calculate utilization relative to the 60% target.')],
   ['memory',t('Memória insuficiente para agendar Pods','Insufficient memory to schedule Pods'),t('O request de 3 GiB por Pod excedeu a memória disponível no nó para as novas réplicas. Dois Pods ficaram em Pending.','The 3 GiB request per Pod exceeded the memory available on the node for the new replicas. Two Pods stayed Pending.')],
   ['ceiling',t('Limite de réplicas atingido com CPU acima da meta','Replica ceiling reached with CPU above target'),t('Com request de 100 mCPU por Pod, seis réplicas prontas ainda ficaram acima da meta de CPU. O HPA já estava no máximo de seis.','With a request of 100 mCPU per Pod, six ready replicas were still above the CPU target. The HPA was already at its maximum of six.')]
  ];
  const cases=plan?plan.ids.map(id=>choices.find(([key])=>key===id)):[...choices];
  function shuffle(items){
   for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
   }
   return items;
  }
  if(!plan)shuffle(cases);
  const profiles=variable?shuffle([...LAB.capacity.profileIds]):[];
  let index=0,hypothesis='';
  const results=[];
  const el=selector=>c.querySelector(selector);
  const drillTitle=plan?t('Reforço de diagnóstico do HPA','HPA diagnosis follow-up'):t('Diagnóstico de incidentes do HPA','HPA incident diagnosis');
  const backButton=()=>`<button type="button" class="pop" data-hpa-back>${t('Voltar ao exercício','Back to exercise')}</button>`;
  const diagnosis=correct=>correct?t('Correto','Correct'):t('Incorreto','Incorrect');
  const timingLabel={
   before:t('Antes de qualquer alteração observada no Deployment ou HPA do checkout','Before any observed change to the checkout Deployment or HPA'),
   after:t('Após uma alteração observada, com a recuperação pendente','After an observed change, with recovery still pending'),
   recovered:t('Após a recuperação do checkout','After checkout recovered')
  };
  const timingText=(timing,recorded)=>timingLabel[timing]
   ?`${recorded?t('Momento da primeira hipótese','First hypothesis timing'):t('Contexto atual','Current context')} · ${timingLabel[timing]}`
   :t('Momento da hipótese indisponível','Hypothesis timing unavailable');
  const evidenceMetrics=[
   ...pods,
   ['utilization',t('Utilização de CPU','CPU utilization'),'%'],
   ['requestCpu',t('Request de CPU','CPU request'),' mCPU'],
   ['requestMi',t('Request de memória','Memory request'),' MiB']
  ];
  function evidenceValue(state,key,unit){
   if(key==='utilization'&&!state.hpaPresent)return t('HPA ausente','HPA missing');
   if(!state.deploymentPresent&&['desired','requestCpu','requestMi'].includes(key)){
    return t('Deployment ausente','Deployment missing');
   }
   return value(state[key],unit);
  }
  function evidence(initial,{atHypothesis,hypothesisAttempt,current,attempt}){
   const matchesHypothesis=other=>evidenceMetrics.every(([key,,unit])=>
    evidenceValue(atHypothesis,key,unit)===evidenceValue(other,key,unit));
   const sameAs=matchesHypothesis(initial)?t('As seis leituras coincidem com as iniciais.','All six readings match the initial values.'):
    matchesHypothesis(current)?t('As seis leituras coincidem com as da recuperação.','All six readings match the recovery values.'):'';
   const readings=[
    ['initial',t('Estado inicial','Initial state'),initial],
    ['hypothesis',t('Primeira hipótese','First hypothesis'),atHypothesis,hypothesisAttempt],
    ['recovery',t('Após a recuperação','After recovery'),current,attempt]
   ];
   return `<div data-hpa-evidence>
    ${attempt>hypothesisAttempt?`<p data-hpa-restarted>${t('O caso foi reiniciado entre o registro da primeira hipótese e a recuperação.','The case was restarted between the first hypothesis submission and recovery.')}</p>`:''}
    <div class="lxHpaReadings">
     ${readings.map(([stage,label,state,attemptNumber],position)=>{
      const previous=readings[position-1]?.[2];
      if(stage==='hypothesis'&&sameAs)return `<section class="lxPeakCard" data-hpa-hypothesis>
       <h3>${label}</h3><p>${t('Tentativa','Attempt')} ${attemptNumber}</p>
       <p data-hpa-equivalent>${sameAs}</p></section>`;
      return `<section class="lxPeakCard" data-hpa-${stage}>
       <h3>${label}</h3>
       ${attemptNumber===undefined?'':`<p>${t('Tentativa','Attempt')} ${attemptNumber}</p>`}
       <dl>${evidenceMetrics.map(([key,name,unit])=>{
        const reading=evidenceValue(state,key,unit);
        const prior=previous&&evidenceValue(previous,key,unit);
        return `<div><dt>${name}</dt><dd>${reading}
         ${previous&&prior!==reading?`<small>${t('Leitura anterior','Previous reading')} · ${prior}</small>`:''}
        </dd></div>`;
       }).join('')}</dl>
      </section>`;
     }).join('')}
    </div>
   </div>`;
  }

  function render(content){
   close();
   c.innerHTML=`<section class="lx lxCapacity lxHpaDrill"><section class="card">
    ${head(drillTitle,'',back)}${content}
   </section></section>`;
   el('[data-hpa-back]').onclick=()=>{begin();el(variable?'[data-hpa-variable]':'[data-hpa-drill]').focus()};
   const heading=el('h1');
   heading.tabIndex=-1;
   scrollTo(0,0);
   heading.focus();
  }

  function planCard(kind,title,ceilingLabel,{peak,totalCpu,totalMi,requestedCpu,requestedMi,boundary}){
   const fitStatus=({ready,desired,pending})=>t(
    `${ready}/${desired} prontas, ${pending} em Pending`,
    `${ready}/${desired} ready, ${pending} Pending`);
   return `<section class="lxPeakCard" data-hpa-${kind}>
    <h4>${title}</h4>
    <dl class="lxHpaPlanCounts">
     <div><dt>${t('Desejadas','Desired')}</dt><dd data-hpa-plan-desired>${peak.desired}</dd></div>
     <div><dt>${t('Prontas','Ready')}</dt><dd data-hpa-plan-ready>${peak.ready}</dd></div>
     <div><dt>Pending</dt><dd data-hpa-plan-pending>${peak.pending}</dd></div>
    </dl>
    <dl>
     ${metric(t('Teto de réplicas','Replica ceiling'),ceilingLabel,'')}
     ${metric(t('Utilização de CPU','CPU utilization'),peak.utilization,'%')}
     ${peak.pending?metric(t('CPU solicitada pelas desejadas','CPU requested by desired Pods'),requestedCpu,' mCPU'):''}
     ${peak.pending?metric(t('Memória solicitada pelas desejadas','Memory requested by desired Pods'),requestedMi,' MiB'):''}
     ${metric(t('CPU reservada pelas prontas','CPU reserved by ready Pods'),`${peak.ready} × ${peak.requestCpu} = ${totalCpu}`,' mCPU')}
     ${metric(t('Memória reservada pelas prontas','Memory reserved by ready Pods'),`${peak.ready} × ${peak.requestMi} = ${totalMi}`,' MiB')}
    </dl>
    ${boundary?`<details data-hpa-memory-fit>
     <summary>${t('Quanto cabe por Pod?','How much fits per Pod?')}</summary>
     <p>${t(
      `Outros Pods no nó (CoreDNS neste cenário) reservam ${boundary.otherMi} MiB.`,
      `Other Pods on the node (CoreDNS in this scenario) reserve ${boundary.otherMi} MiB.`)}</p>
     <p>${t('Maior request inteiro por Pod, com o mesmo request de CPU, teto de réplicas e limite de memória.',
      'Largest whole-number request per Pod with the same CPU request, replica ceiling, and memory limit.')}
      (${peak.nodeMi} MiB − ${boundary.otherMi} MiB) ÷ ${peak.desired},
      ${t('arredondando para baixo','rounded down')} = <strong data-hpa-fit-max>${boundary.maximum}</strong> MiB.</p>
     <p data-hpa-fit-at><strong>${boundary.at.requestMi} MiB</strong> · ${fitStatus(boundary.at)}</p>
     <p data-hpa-fit-above><strong>${boundary.above.requestMi} MiB</strong> (+1 MiB) · ${fitStatus(boundary.above)}</p>
     <p>${t('É o limite de agendamento deste cenário, com pouca ou nenhuma folga. Em produção, dimensione com margem.',
      'This scenario’s scheduling boundary leaves little or no headroom. Allow headroom when sizing for production.')}</p>
    </details>
    <details data-hpa-node-growth>
     <summary>${t('E se o node-1 fosse maior?','What if node-1 were larger?')}</summary>
     <div data-hpa-growth-results></div>
    </details>
    <details data-hpa-split>
     <summary>${t('E se a memória extra ficasse no node-2?','What if the extra memory were on node-2?')}</summary>
     <div data-hpa-split-results></div>
    </details>`:''}
   </section>`;
  }

  function nodeGrowthResults({peak:{requestMi},boundary}){
   const {freeMi}=boundary;
   const steps=boundary.growth();
   const snapshot=({ready,desired,pending,nodeMi})=>t(
    `${ready}/${desired} prontas, ${pending} em Pending, ${nodeMi} MiB alocáveis`,
    `${ready}/${desired} ready, ${pending} Pending, ${nodeMi} MiB allocatable`);
   return `<p>${t(
    'Suponha que o node-1 seja recriado com mais memória, mantendo requests e limits. O HPA só ajusta réplicas. O agendador avalia a folga de cada nó separadamente. Aqui, capacidade e memória alocável são iguais, e cada Pod em execução usa 192 MiB.',
    'Suppose node-1 is recreated with more memory and the same requests and limits. The HPA only adjusts replica counts. The scheduler evaluates each node’s free memory separately. Here, capacity equals allocatable memory, and each running Pod uses 192 MiB.')}</p>
   <p>${t(
    `O node-1 tem ${freeMi} MiB sem reserva para agendamento. Para agendar o próximo Pod, faltam ${requestMi} MiB − ${freeMi} MiB = ${requestMi-freeMi} MiB.`,
    `Initially, ${freeMi} MiB are unreserved on node-1. Scheduling the next Pod takes ${requestMi} MiB − ${freeMi} MiB = ${requestMi-freeMi} MiB more.`)}</p>
   <p>${t('Cada aumento parte do nó original e deixa zero folga para novas reservas.','Each increase starts from the original node and leaves no room for additional reservations.')}</p>
   <ul>
    ${steps.map(({extraMi,at,below})=>{
     const label=steps.length===1
      ?t('Próximo Pod e todas as réplicas desejadas','Next Pod and all desired replicas')
      :at.ready===at.desired
       ?t('Todas as réplicas desejadas','All desired replicas')
       :t('Próximo Pod','Next Pod');
     return `<li data-hpa-growth-step>
      <p>${label} · +<strong data-hpa-growth-extra>${extraMi}</strong> MiB</p>
      <p data-hpa-growth-at>${t('Com esse aumento','With this increase')} · ${snapshot(at)}</p>
      <p data-hpa-growth-below>${t('Com 1 MiB a menos','With 1 MiB less')} · ${snapshot(below)}</p>
     </li>`;
    }).join('')}
   </ul>`;
  }

  function nodeSplitResults({peak:{requestMi},boundary}){
   const labels=[
    t('Folga no node-2 igual ao aumento necessário no node-1','Headroom on node-2 matching the increase needed on node-1'),
    t('Folga mínima no node-2 para agendar todas as réplicas','Minimum headroom on node-2 to schedule all replicas')
   ];
   return `<p>${t(
    `Nesta sessão isolada, o seletor de nós permite agendar nos dois nós. O request de ${requestMi} MiB de cada Pod precisa caber inteiro em um único nó. O agendador avalia as sobras separadamente.`,
    `In this isolated session, the node selector allows scheduling on both nodes. Each Pod’s ${requestMi} MiB request must fit entirely on a single node. The scheduler considers each node’s free memory separately.`)}</p>
    <p>${t('A folga inicial do node-2 já desconta as reservas dos Pods de sistema.','Initial headroom on node-2 already excludes memory reserved by system Pods.')}</p>
    <ul>
     ${boundary.split().map(({secondMi,peak:{ready,desired,pending},nodes},index)=>`<li data-hpa-split-case>
      <p>${labels[index]} · <strong data-hpa-split-extra>${secondMi}</strong> MiB</p>
      <p><strong data-hpa-split-ready>${ready}/${desired}</strong> ${t('prontas','ready')} · ${pending} ${t('em Pending','Pending')}</p>
      <dl>
       ${nodes.map(({name,ready:nodeReady,freeMi})=>`<div data-hpa-split-node>
        <dt>${name}</dt><dd>${nodeReady} ${nodeReady===1?t('Pod pronto','ready Pod'):t('Pods prontos','ready Pods')} · ${freeMi} ${t('MiB livres após agendar','MiB free after scheduling')}</dd>
       </div>`).join('')}
      </dl>
     </li>`).join('')}
    </ul>`;
  }

  function comparePlanProfiles(comparisons){
   return comparisons.map(({profile:{id,demand,maxReplicas},fixed,reference})=>{
     const referenceCeiling=reference.ceiling===maxReplicas
      ?`${maxReplicas} (${t('inalterado','unchanged')})`
      :`${maxReplicas} → ${reference.ceiling}`;
     const delta=reference.totalMi-fixed.totalMi;
     const memoryChange=delta===0
      ?t('Os planos reservam a mesma memória.','Both plans reserve the same memory.')
      :delta<0
       ?t(`Com 500 mCPU por Pod, a reserva de memória cai ${-delta} MiB.`,`At 500 mCPU per Pod, the memory reservation decreases by ${-delta} MiB.`)
       :t(`Com 500 mCPU por Pod, a reserva de memória aumenta ${delta} MiB.`,`At 500 mCPU per Pod, the memory reservation increases by ${delta} MiB.`);
     return `<section data-hpa-plan-profile="${id}" aria-labelledby="hpa-plan-profile-${id}">
      <h3 id="hpa-plan-profile-${id}">${t('Perfil','Profile')} ${id}</h3>
      <p>${t('Demanda','Demand')} <strong>${demand} mCPU</strong> ·
       ${t('Memória alocável no node-1','Allocatable memory on node-1')} <strong>${fixed.peak.nodeMi} MiB</strong></p>
      <div class="lxHpaReadings">
       ${planCard('fixed',t('Teto original com request mínimo','Original ceiling with minimum request'),fixed.ceiling,fixed)}
       ${planCard('reference',t('Referência com request de 500 mCPU','Reference with a 500 mCPU request'),referenceCeiling,reference)}
      </div>
      ${fixed.peak.pending||reference.peak.pending?'':`<p data-hpa-memory-change><strong>${memoryChange}</strong></p>`}
     </section>`;
    }).join('');
  }

  function summary(){
   if(plan)training.completePractice();
   else if(!variable)training.record(results);
   const focus=plan&&choices.find(([id])=>id===plan.focus);
   render(`<section data-hpa-result data-hpa-summary>
    <h2>${plan?t('Resumo do reforço','Follow-up summary'):t('Resumo da rodada','Round summary')}</h2>
    <p>${t('Diagnósticos corretos','Correct diagnoses')} <strong>${results.filter(result=>result.correct).length}/${cases.length}</strong></p>
    ${focus?`<div data-hpa-focus>
     <p><strong>${t('Foco do reforço','Follow-up focus')} · ${focus[1]}</strong></p>
     <p>${focus[2]}</p>
     <p>${t('Rodadas no histórico com erro neste diagnóstico','Rounds in history with a mistake on this diagnosis')} <strong>${plan.misses}/${plan.total}</strong></p>
    </div>`:''}
    <p>${t('Hipóteses registradas antes de uma alteração observada','Hypotheses submitted before an observed change')} <strong data-hpa-before>${results.filter(result=>result.timing==='before').length}</strong></p>
    <ul class="lxRules">
     ${results.map(({title,choiceLabel,correct,timing,comparison,profile})=>`<li>
      <strong>${title}</strong>
      <div>${t('Primeira hipótese','First hypothesis')} · ${choiceLabel} · ${diagnosis(correct)}</div>
      <div>${timingText(timing,true)}</div>
      <details data-hpa-review>
       <summary>${t('Comparar leituras do incidente','Compare incident readings')}</summary>
       ${profile}
       ${comparison}
      </details>
     </li>`).join('')}
    </ul>
    ${variable?`<p id="hpa-plans-help">${t('Comparação opcional, sem nota. Ao abrir, você verá as previsões para os três perfis.','Optional and ungraded. Opening this comparison reveals the predictions for all three profiles.')}</p>
    <details class="lxHpaPanel" data-hpa-plans>
     <summary aria-describedby="hpa-plans-help">${t('Comparar reservas no pico','Compare peak reservations')}</summary>
     <fieldset data-hpa-memory aria-describedby="hpa-memory-help">
      <legend>${t('Request de memória por Pod','Memory request per Pod')}</legend>
      <label><input type="radio" name="hpa-memory" value="256" data-hpa-memory-option checked> 256 MiB</label>
      <label><input type="radio" name="hpa-memory" value="1536" data-hpa-memory-option> 1536 MiB</label>
     </fieldset>
     <p id="hpa-memory-help">${t(
      'O mesmo request vale para todos os perfis. Cada Pod em execução usa 192 MiB, com limite de 512 ou 1536 MiB, respectivamente. Nesta simulação, um Pod fica em Pending quando seu request não cabe no node-1. Nenhum Pod excedeu o limite de memória.',
      'The same request applies to all profiles. Each running Pod uses 192 MiB, with a limit of 512 or 1536 MiB respectively. In this simulation, a Pod stays Pending when its request does not fit on node-1. No Pod exceeded its memory limit.')}</p>
     <p>${t(
      'Com meta de CPU de 60%, a referência só eleva o teto quando necessário. Em cada perfil, a CPU total solicitada pelas réplicas desejadas é igual nos dois planos.',
      'With a 60% CPU target, the reference raises the ceiling only when needed. Within each profile, the total CPU requested by desired replicas is the same in both plans.')}</p>
     <p role="status" data-hpa-memory-status></p>
     <div data-hpa-plan-results></div>
    </details>`:''}
    <div class="lxActs">
     <button type="button" class="pop go" data-hpa-repeat>${variable?t('Repetir rodada variável','Repeat variable round'):plan?t('Repetir rodada normal','Repeat standard round'):t('Repetir rodada','Repeat round')}</button>
     ${backButton()}
    </div>
   </section>${trainingPanel()}`);
   if(variable){
    const plans=el('[data-hpa-plans]');
    const results=plans.querySelector('[data-hpa-plan-results]');
    const status=plans.querySelector('[data-hpa-memory-status]');
    const memoryOptions=plans.querySelector('[data-hpa-memory]');
    let renderedMemory;
    function updatePlans(){
     if(!plans.open)return;
     const memoryMi=Number(memoryOptions.querySelector(':checked').value);
     if(memoryMi===renderedMemory)return;
     const comparisons=LAB.capacity.profileIds.map(id=>LAB.capacity.comparePlans(id,LANG,Date.now,memoryMi));
     const pendingPlans=comparisons.reduce((count,{fixed,reference})=>
      count+Number(fixed.peak.pending>0)+Number(reference.peak.pending>0),0);
     const planCount=comparisons.length*2;
     results.innerHTML=comparePlanProfiles(comparisons);
     for(const {profile:{id},fixed,reference} of comparisons){
      const profile=results.querySelector(`[data-hpa-plan-profile="${id}"]`);
      for(const [kind,plan] of [['fixed',fixed],['reference',reference]]){
       if(!plan.boundary)continue;
       const card=profile.querySelector(`[data-hpa-${kind}]`);
       for(const [panel,output,renderResults] of [
        ['node-growth','growth-results',nodeGrowthResults],
        ['split','split-results',nodeSplitResults]
       ]){
        const details=card.querySelector(`[data-hpa-${panel}]`);
        details.ontoggle=()=>{
         if(!details.open)return;
         details.ontoggle=null;
         details.querySelector(`[data-hpa-${output}]`).innerHTML=renderResults(plan);
        };
       }
      }
     }
     status.textContent=t(`${pendingPlans} de ${planCount} planos com Pods em Pending.`,
      `${pendingPlans} of ${planCount} plans with Pending Pods.`);
     renderedMemory=memoryMi;
    }
    plans.ontoggle=updatePlans;
    memoryOptions.onchange=updatePlans;
   }
   el('[data-hpa-repeat]').onclick=()=>startDrill(null,variable);
   bindTrainingPanel();
  }

  function profileCard({id,demand,maxReplicas,nodeGi}){
   return `<div class="lxPeakCard" data-hpa-profile data-profile="${id}">
    <p><strong>${t('Perfil','Profile')} ${id}</strong></p>
    <dl>
     ${metric(t('Demanda','Demand'),demand,' mCPU')}
     ${metric(t('Teto de réplicas','Replica ceiling'),maxReplicas,'')}
     ${metric(t('Memória alocável no node-1','Allocatable memory on node-1'),nodeGi,' GiB')}
    </dl>
   </div>`;
  }

  function explanation([id,,classic],{profile,initial}){
   if(!variable||id==='metric')return classic;
   if(id==='memory')return t(
    `O request de ${profile.memoryMi} MiB por Pod excedeu a memória disponível no node-1 para todas as réplicas desejadas. Pods em Pending no estado inicial: ${initial.pending}.`,
    `The ${profile.memoryMi} MiB request per Pod exceeded the memory available on node-1 for all desired replicas. Pods initially Pending: ${initial.pending}.`);
   return t(
    `Com request de ${profile.ceilingCpu} mCPU por Pod, ${initial.ready} réplicas prontas ainda ficaram acima da meta de CPU. O HPA já estava no máximo de ${profile.maxReplicas} réplicas.`,
    `With a request of ${profile.ceilingCpu} mCPU per Pod, ${initial.ready} ready replicas were still above the CPU target. The HPA was already at its maximum of ${profile.maxReplicas} replicas.`);
  }

  function showResult(run,result){
   const {choice,correct,timing}=result;
   const choiceLabel=choices.find(([id])=>id===choice)[1];
   const comparison=evidence(run.initial,result);
   const profile=variable?profileCard(run.profile):'';
   const ceiling=variable?run.profile.maxReplicas:null;
   results.push({id:cases[index][0],title:cases[index][1],choiceLabel,correct,timing,comparison,profile});
   render(`<section data-hpa-result>
    <h2>${t('Incidente recuperado','Incident recovered')}</h2>
    ${profile}
    <p>${explanation(cases[index],run)}</p>
    <p>${t('Primeira hipótese','First hypothesis')} <strong>${choiceLabel}</strong></p>
    <p>${t('Diagnóstico','Diagnosis')} <strong>${diagnosis(correct)}</strong></p>
    <p data-hpa-timing aria-live="polite">${timingText(timing,true)}</p>
    ${comparison}
    ${variable?`<details class="lxPeakCard" data-hpa-predict>
     <summary>${t('Prever réplicas no pico','Predict replicas at peak')}</summary>
     <p id="hpa-estimate-context">${t(
      `Cenário de referência isolado com demanda de ${run.profile.demand} mCPU e teto de ${ceiling} réplicas. Por Pod, os requests são 500m de CPU e 256Mi de memória e os limites são 1 CPU e 512Mi de memória. A previsão é opcional e não altera a pontuação nem o cluster.`,
      `The isolated reference scenario has a demand of ${run.profile.demand} mCPU and a ceiling of ${ceiling} replicas. Each Pod requests 500m CPU and 256Mi memory and has limits of 1 CPU and 512Mi memory. This optional prediction does not affect your score or cluster.`)}</p>
     <form>
      <label>${t('Quantas réplicas seriam necessárias para manter a CPU em até 60%, antes de aplicar o teto?','How many replicas would keep CPU at or below 60% before applying the ceiling?')}
       <input type="number" min="1" step="1" required data-hpa-estimate aria-describedby="hpa-estimate-context">
      </label>
      <button type="submit" class="pop" data-hpa-check-estimate>${t('Conferir previsão','Check prediction')}</button>
     </form>
     <div data-hpa-feedback role="status"></div>
     <section data-hpa-threshold hidden aria-labelledby="hpa-threshold-title">
      <h3 id="hpa-threshold-title">${t('Request mínimo de CPU','Minimum CPU request')}</h3>
      <p id="hpa-threshold-context">${t(
       `Previsão opcional. A demanda é de ${run.profile.demand} mCPU e o teto é de ${ceiling} réplicas. O request de memória de 256 MiB e os limites de 1 CPU e 512 MiB por Pod continuam fixos.`,
       `Optional prediction. Demand is ${run.profile.demand} mCPU and the ceiling is ${ceiling} replicas. The 256 MiB memory request and the 1 CPU and 512 MiB limits per Pod stay fixed.`)}</p>
      <form>
       <label>${t('Qual é o menor request inteiro de CPU por Pod, em mCPU, para manter a utilização em até 60% no teto?','What is the smallest whole-number CPU request per Pod, in mCPU, that keeps utilization at or below 60% at the replica ceiling?')}
        <input type="number" inputmode="numeric" min="1" step="1" max="1000" required data-hpa-cpu aria-describedby="hpa-threshold-context">
       </label>
       <button type="submit" class="pop" data-hpa-check-cpu>${t('Conferir request de CPU','Check CPU request')}</button>
      </form>
      <div data-hpa-cpu-feedback role="status"></div>
     </section>
    </details>`:''}
    <div class="lxActs">
     <button type="button" class="pop go" data-hpa-next>${index+1<cases.length?t('Próximo incidente','Next incident'):t('Ver resumo','View summary')}</button>
     ${backButton()}
    </div>
   </section>`);
   if(variable){
    const estimate=el('[data-hpa-estimate]');
    const feedback=el('[data-hpa-feedback]');
    const threshold=el('[data-hpa-threshold]');
    const cpu=el('[data-hpa-cpu]');
    const cpuFeedback=el('[data-hpa-cpu-feedback]');
    estimate.oninput=()=>{
     feedback.replaceChildren();
     threshold.hidden=true;
     cpu.form.reset();
     cpuFeedback.replaceChildren();
    };
    estimate.form.onsubmit=event=>{
     event.preventDefault();
     const prediction=estimate.valueAsNumber;
     if(!estimate.validity.valid||!Number.isInteger(prediction)||prediction<1)return;
     const {required,peak}=run.referencePeak();
     const calculation=`${peak.demand} ÷ (${peak.requestCpu} × ${peak.target}%)`;
     const targetOutcome=required<=ceiling
      ?t('O cenário de referência manteve a CPU dentro da meta.','The reference scenario kept CPU within target.')
      :t('A CPU ficou acima da meta no cenário de referência porque o teto limitou o número de réplicas.','CPU stayed above target in the reference scenario because the ceiling limited the replica count.');
     feedback.innerHTML=`<p><strong>${prediction===required?t('Previsão correta','Correct prediction'):t('Previsão incorreta','Incorrect prediction')}</strong></p>
      <p>${t(`Arredondando ${calculation} para cima, são necessárias`,`Rounding ${calculation} up gives`)}
       <strong data-hpa-required>${required}</strong> ${t('réplicas.','replicas.')}</p>
      <p>${t('Teto de réplicas','Replica ceiling')} <strong>${ceiling}</strong> ·
       ${t('Réplicas prontas','Ready replicas')} <strong data-hpa-observed>${peak.ready}</strong> ·
       ${t('Utilização de CPU','CPU utilization')} <strong>${value(peak.utilization,'%')}</strong></p>
      <p>${targetOutcome}</p>`;
     threshold.hidden=false;
    };
    cpu.oninput=()=>cpuFeedback.replaceChildren();
    cpu.form.onsubmit=event=>{
     event.preventDefault();
     const prediction=cpu.valueAsNumber;
     if(threshold.hidden||!cpu.validity.valid||!Number.isInteger(prediction))return;
     const {minimum,at,below}=run.requestBoundary();
     const calculation=`${at.peak.demand} ÷ (${ceiling} × ${at.peak.target}%)`;
     const verdict=prediction===minimum
      ?t('Previsão exata','Exact prediction')
      :prediction<minimum?t('Previsão abaixo do mínimo','Prediction below the minimum'):t('Previsão acima do mínimo','Prediction above the minimum');
     const percent=new Intl.NumberFormat(t('pt-BR','en'),{minimumFractionDigits:1,maximumFractionDigits:1});
     const boundaryMetrics=({required,peak})=>`<dl>
      ${metric(t('Request de CPU por Pod','CPU request per Pod'),peak.requestCpu,' mCPU')}
      ${metric(t('Réplicas necessárias antes do teto','Replicas needed before the ceiling'),required,'')}
      ${metric(t('Réplicas prontas','Ready replicas'),peak.ready,'')}
      ${metric(t('Utilização teórica de CPU','Theoretical CPU utilization'),percent.format(100*peak.demand/(peak.ready*peak.requestCpu)),'%')}
     </dl>`;
     cpuFeedback.innerHTML=`<p><strong>${verdict}</strong></p>
      <p>${t(`Arredondando ${calculation} para cima, o request mínimo por Pod é`,`Rounding ${calculation} up gives a minimum request per Pod of`)}
       <strong data-hpa-minimum>${minimum}</strong> mCPU.</p>
      <div class="lxHpaReadings">
       <div class="lxPeakCard" data-hpa-at>
        <p><strong>${t('No mínimo','At the minimum')}</strong></p>
        ${boundaryMetrics(at)}
       </div>
       <div class="lxPeakCard" data-hpa-below>
        <p><strong>${t('1 mCPU abaixo do mínimo','1 mCPU below the minimum')}</strong></p>
        ${boundaryMetrics(below)}
       </div>
      </div>
      <p>${t(
       'A leitura inteira de 60% esconde a diferença. O simulador aplica a meta sem tolerância. Aumentar o request reserva mais CPU e muda o cálculo da utilização. A demanda continua igual.',
       'The whole-number 60% reading hides the difference. The simulator applies the target without tolerance. Raising the request reserves more CPU and changes the utilization calculation. Demand stays the same.')}</p>
      <p>${t('Este é o limite matemático deste cenário. O dimensionamento em produção depende da carga e da capacidade do cluster.','This is the mathematical boundary for this scenario. Production sizing depends on workload and cluster capacity.')}</p>`;
    };
   }
   el('[data-hpa-next]').onclick=()=>{
    index++;
    hypothesis='';
    if(index<cases.length)showCase();
    else summary();
   };
  }

  function showCase(run=LAB.capacity.incident(cases[index][0],LANG,Date.now,profiles[index]??'classic')){
   const demand=variable?run.profile.demand:1200;
   const hpa=variable?t(
    `Preserve o HPA checkout com alvo de CPU de 60%, mínimo de 2 e máximo de ${run.profile.maxReplicas} réplicas.`,
    `Keep the checkout HPA at 60% CPU with a minimum of 2 and a maximum of ${run.profile.maxReplicas} replicas.`):criteria.hpa;
   render(`<h2>${t('Incidente','Incident')} ${index+1}/${cases.length}</h2>
    ${variable?profileCard(run.profile):''}
    <p>${t(`O checkout no namespace shop precisa atender a ${demand} mCPU. Investigue o cluster pelo terminal e registre sua hipótese antes de corrigir os recursos.`,`Checkout in the shop namespace needs to serve ${demand} mCPU. Investigate the cluster in the terminal and submit your hypothesis before adjusting resources.`)}</p>
    <ul class="lxRules">
     <li>${hpa}</li>
     <li>${criteria.resources}</li>
     <li>${criteria.available}</li>
     <li>${loadGoals[1]}</li>
    </ul>
    <details><summary>${t('Consultas para investigar','Investigation queries')}</summary>
     <ul class="lxRules">
      <li><code>kubectl -n shop get deploy,pods,hpa</code></li>
      <li><code>kubectl -n shop describe hpa checkout</code></li>
      <li><code>kubectl -n shop describe deployment checkout</code></li>
      <li><code>kubectl -n shop describe pods</code></li>
      <li><code>kubectl describe node node-1</code></li>
     </ul>
    </details>
    <div class="lxCapacityWork">
     <section class="lxHpaPanel">
      <form>
       <label>${t('Sua hipótese sobre a causa original','Your hypothesis about the original cause')}
        <select data-hpa-choice required>
         <option value="">${t('Selecione uma hipótese','Select a hypothesis')}</option>
         ${choices.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}
        </select>
       </label>
       <p>${t('A primeira hipótese enviada vale para a pontuação. Você pode verificar a recuperação várias vezes.','Your first submitted hypothesis counts toward the score. You can check recovery multiple times.')}</p>
       <button type="submit" class="pop go" data-hpa-verify></button>
      </form>
      <p data-hpa-timing aria-live="polite"></p>
      <p data-hpa-status role="status"></p>
      <div class="lxActs">
       <button type="button" class="pop" data-hpa-restart>${t('Recomeçar caso','Restart case')}</button>
       ${backButton()}
      </div>
     </section>
     <div class="lxTerm card"></div>
    </div>`);
   const choice=el('[data-hpa-choice]'),status=el('[data-hpa-status]');
   const timing=el('[data-hpa-timing]'),verify=el('[data-hpa-verify]');
   function refreshTiming(){
    const message=timingText(run.observe(),Boolean(hypothesis));
    if(timing.textContent!==message)timing.textContent=message;
   }
   function refreshHypothesis(){
    choice.value=hypothesis;
    choice.disabled=Boolean(hypothesis);
    verify.textContent=hypothesis?t('Verificar recuperação','Check recovery'):t('Registrar hipótese','Submit hypothesis');
   }
   refreshHypothesis();
   choice.form.onsubmit=event=>{
    event.preventDefault();
    if(!choices.some(([id])=>id===choice.value))return;
    const submitting=!hypothesis;
    const result=run.verify(choice.value);
    hypothesis=result.choice;
    refreshHypothesis();
    refreshTiming();
    if(result.recovered){
     if(!submitting){showResult(run,result);return}
     status.textContent=t('Hipótese registrada. O checkout já está recuperado. Use Verificar recuperação para ver o resultado.','Hypothesis recorded. Checkout has already recovered. Use Check recovery to view the result.');
     return;
    }
    status.textContent=t('Hipótese registrada. Recuperação pendente. Compare o estado atual do HPA, do Deployment e dos Pods com as metas. Consulte os eventos para orientar a próxima mudança.','Hypothesis recorded. Recovery is pending. Compare the current HPA, Deployment, and Pod state with the targets. Check events to guide your next change.');
   };
   el('[data-hpa-restart]').onclick=()=>showCase(run.restart());
   term=mount(el('.lxTerm'),run.session,{onRun:refreshTiming,onSave:refreshTiming});
   refreshTiming();
  }

  showCase();
 }

 function begin(){
  close();
  const run=LAB.capacity.start(LANG);
  let prediction='';
  c.innerHTML=`<section class="lx lxCapacity"><section class="card">
   ${head(title,t('Dimensione checkout no namespace shop para uma carga de 300 → 1200 → 300 mCPU.','Size checkout in the shop namespace for a load of 300 → 1200 → 300 mCPU.'),back)}
   <p>${t('Escala horizontal muda o número de Pods. O HPA usa o request de CPU como referência. Ajuste vertical muda a CPU e a memória por Pod. O agendador usa os requests para decidir se os Pods cabem no node-1.','Horizontal scaling changes the number of Pods. The HPA uses the CPU request as its reference. Vertical tuning changes CPU and memory per Pod. The scheduler uses requests to determine whether Pods fit on node-1.')}</p>
   <div class="lxActs lxHpaModes"><button type="button" class="pop" data-hpa-drill aria-describedby="hpa-drill-help">${t('Diagnosticar incidentes do HPA','Diagnose HPA incidents')}</button>
    <button type="button" class="pop" data-hpa-variable aria-describedby="hpa-variable-help">${t('Treinar com perfis variados','Practice with varied profiles')}</button>
    <small id="hpa-drill-help">${t('Treino de três incidentes. Ao voltar, este exercício recomeça do zero.','Practice three incidents. Returning here starts a fresh exercise.')}</small>
    <small id="hpa-variable-help">${t('Treino opcional de três incidentes com perfis variados, fora do histórico adaptativo. Recomeçar um caso restaura seu estado inicial com o mesmo perfil.','Optional practice with three incidents and varied profiles, excluded from adaptive history. Restarting a case restores its initial state with the same profile.')}</small></div>
   ${trainingPanel()}
   <details><summary>${t('Dicas de investigação','Investigation hints')}</summary>
    <ul class="lxRules">
     <li><code>kubectl -n shop get deploy,pods,hpa</code></li>
     <li><code>kubectl -n shop describe hpa checkout</code></li>
     <li><code>kubectl describe node node-1</code></li>
     <li>${inline(t('Use `kubectl set resources --help` para ver como definir requests e limits juntos.','Use `kubectl set resources --help` to see how to set requests and limits together.'))}</li>
    </ul>
    <p>${t('O modelo usa a demanda total conhecida mesmo sob saturação. Divide a demanda por request de CPU × 60%, arredonda para cima e limita o resultado entre 2 e 6 réplicas. Sem request de CPU, a utilização é desconhecida.','The model uses known total demand even under saturation. It divides demand by CPU request × 60%, rounds up, and clamps the result to 2–6 replicas. With no CPU request, utilization is unknown.')}</p>
   </details>
   <div class="lxCapacityWork">
    <section data-capacity-panel aria-labelledby="capacity-phase">
     <h2 id="capacity-phase" tabindex="-1"></h2><div data-capacity-metrics></div>
     <h3>${t('Metas da fase','Phase targets')}</h3><div data-capacity-checks></div>
     <label data-capacity-forecast>${t('Previsão opcional de réplicas desejadas no pico','Optional prediction of desired replicas at peak')}
      <input type="number" min="2" max="6" step="1" inputmode="numeric">
     </label>
     <p data-capacity-status role="status"></p>
     <button type="button" class="pop go" aria-describedby="capacity-status" data-capacity-next></button>
    </section>
    <div class="lxTerm card"></div>
   </div>
  </section></section>`;
  const el=selector=>c.querySelector(selector);
  el('[data-hpa-drill]').onclick=()=>startDrill();
  el('[data-hpa-variable]').onclick=()=>startDrill(null,true);
  bindTrainingPanel();
  const heading=el('#capacity-phase'),next=el('[data-capacity-next]'),forecast=el('[data-capacity-forecast]');
  const status=el('[data-capacity-status]');
  status.id='capacity-status';
  function refresh(){
   const s=run.read();
   heading.textContent=phases[s.phase];
   el('[data-capacity-metrics]').innerHTML=metrics(s);
   el('[data-capacity-checks]').innerHTML=checks(s);
   forecast.hidden=s.phase!==0;
   next.textContent=nextLabels[s.phase];
   next.disabled=s.phase>0&&!s.ok;
   const message=s.phase===0?t('Você pode iniciar o pico agora ou ajustar os recursos antes.','Start the peak now or tune resources first.'):
    s.ok?t('Critérios cumpridos. Você pode avançar.','Requirements met. You can advance.'):
    t('Para avançar, corrija os critérios pendentes acima.','To advance, resolve the unmet requirements above.');
   if(status.textContent!==message)status.textContent=message;
  }
  next.onclick=()=>{
   const s=run.read();
   if(s.phase>0&&!s.ok){refresh();return}
   if(s.phase===0){
    const input=forecast.querySelector('input');
    if(!input.reportValidity())return;
    prediction=input.value;
   }
   run.advance();
   if(run.phase===3){
    close();
    const peak=run.history.find(snapshot=>snapshot.phase===1);
    c.innerHTML=`<section class="lx lxReport"><section class="card" data-capacity-report>
     ${head(t('Relatório de capacidade','Capacity report'),t('As três fases foram concluídas. Este exercício começa do zero a cada tentativa.','All three phases are complete. Each attempt starts from scratch.'),back)}
     ${prediction&&peak?`<p>${t('Previsão para o pico','Peak prediction')} <b>${esc(prediction)}</b> · ${t('Réplicas desejadas ao concluir o pico','Desired replicas at the end of peak')} <b>${value(peak.desired)}</b></p>`:''}
     ${stabilityReport()}
     ${velocityReport()}
     ${run.peakEntry&&peak?peakReport(run.peakEntry,peak):''}
     ${run.history.map(snapshot=>`<section><h2>${phases[snapshot.phase]}</h2>${metrics(snapshot)}${checks(snapshot)}</section>`).join('')}
     <div class="lxActs"><button class="pop go" data-capacity-retry>${t('Repetir exercício','Retry exercise')}</button></div>
    </section></section>`;
    el('[data-capacity-retry]').onclick=()=>{begin();scrollTo(0,0);el('#capacity-phase').focus()};
    bindStability(el);
    bindVelocity(el);
    if(run.peakEntry&&peak)bindPeakExperiment(el,run,peak);
    const reportHeading=el('[data-capacity-report] h1');
    reportHeading.tabIndex=-1;
    reportHeading.focus();
    return;
   }
   refresh();
   heading.focus();
  };
  term=mount(el('.lxTerm'),run.session,{onRun:refresh,onSave:refresh});
  refresh();
 }
 begin();
}

function open(route){
 close();const c=$('#cert'),[kind,id]=route.split('/');
 if(kind==='exam')exam(c,id);else if(id==='sre')oncall(c);else if(id==='missions'){home(c);const heading=c.querySelector('#lx-missions');heading.tabIndex=-1;heading.focus()}
 else if(kind==='lab'&&id==='capacity')capacity(c);else if(missionIds.includes(id))mission(c,id);else if(id&&task(id))practice(c,task(id));else home(c);
}
window.LABUI={open,close,draw,weights,suggest,unfinished};
})();
