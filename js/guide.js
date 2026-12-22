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
 const terms=[
  ['Node','cluster','architecture/nodes','Máquina física ou virtual que executa Pods.','Physical or virtual machine that runs Pods.'],
  ['Pod','pods','workloads/pods','Unidade de execução que reúne um ou mais contêineres com rede compartilhada.','Unit of execution grouping one or more containers that share networking.'],
  ['Deployment','pods','workloads/controllers/deployment','Gerencia réplicas de Pods e atualizações graduais por meio de ReplicaSets.','Manages Pod replicas and rolling updates through ReplicaSets.'],
  ['Service','service','services-networking/service','Oferece um ponto de acesso estável para um conjunto de destinos.','Provides a stable access point for a set of endpoints.'],
  ['Ingress','service','services-networking/ingress','Define regras para encaminhar tráfego HTTP e HTTPS externo a Services.','Defines rules for routing external HTTP and HTTPS traffic to Services.'],
  ['NetworkPolicy','netpol','services-networking/network-policies','Define o tráfego permitido de entrada ou saída dos Pods selecionados.','Defines allowed ingress or egress traffic for selected Pods.'],
  ['ConfigMap','config','configuration/configmap','Armazena dados de configuração não confidenciais em pares de chave e valor.','Stores non-confidential configuration as key-value pairs.'],
  ['Secret','config','configuration/secret','Objeto para dados sensíveis, como senhas e tokens.','Object for sensitive data such as passwords and tokens.'],
  ['PersistentVolumeClaim','storage','storage/persistent-volumes','Pedido de armazenamento (PVC) que pode ser vinculado a um volume persistente.','Storage request (PVC) that can bind to a persistent volume.'],
  ['Scheduler','sched','scheduling-eviction/kube-scheduler','Seleciona um nó para cada Pod ainda sem destino.','Selects a node for each unassigned Pod.'],
  ['RBAC','rbac','security/rbac-good-practices','Controle de acesso baseado em papéis que associam permissões a identidades.','Role-based access control associates permissions with identities through roles.'],
  ['HPA','escala','workloads/autoscaling/horizontal-pod-autoscale','Ajusta o número de réplicas conforme métricas como uso de CPU.','Adjusts replica count based on metrics such as CPU usage.'],
  ['VPA','escala','workloads/autoscaling/vertical-pod-autoscale','Recomenda ou ajusta os recursos solicitados pelos contêineres.','Recommends or adjusts container resource requests.'],
  ['Karpenter','escala','https://karpenter.sh/docs/concepts/','Provisiona nós conforme os requisitos de Pods que aguardam capacidade.','Provisions nodes based on the requirements of Pods waiting for capacity.'],
  ['KEDA','escala','https://keda.sh/docs/latest/scalers/rabbitmq-queue/','Escala aplicações com base em eventos, como mensagens em uma fila.','Scales applications in response to events such as queued messages.']
 ].sort(([a],[b])=>a.localeCompare(b));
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
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const match=value=>terms.filter(([name,,,pt,en])=>normalize(name+' '+tr(pt,en)).includes(normalize(value)));
 let active=null;
 function open(mode,value=''){
  const words=mode==='words';
  dialog.innerHTML=`<header><h2 id="guide-title">${words?glossary():label()}</h2><button type="button" aria-label="${tr('Fechar','Close')}">×</button></header><section></section>`;
  dialog.querySelector('button').onclick=()=>dialog.close();
  const body=dialog.querySelector('section');
  if(words){
   const hint=tr('Buscar termo ou definição','Search terms or definitions');
   body.innerHTML=`<input type="search" aria-label="${hint}" placeholder="${hint}" autofocus><div></div>`;
   const input=body.querySelector('input');
   input.value=value;
   input.oninput=()=>{
    body.querySelector('div').innerHTML=match(input.value).map(([name,id,url,pt,en])=>{
     const lesson=L.find(l=>l.id===id);
     const source=url.startsWith('https:')?url:'https://kubernetes.io/docs/concepts/'+url+'/';
     return `<article><b>${name}</b><p>${tr(pt,en)}</p><a href="#${id}-1">${esc(lesson.title)}</a> ${id==='escala'?'<a href="#sim/scaling">Playground</a>':''} <a href="${source}" target="_blank" rel="noopener">${tr('Fonte oficial','Official source')} ↗</a></article>`;
    }).join('')||`<p>${U_('noResults')}</p>`;
   };
   input.oninput();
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
  const term=match(t).find(([name])=>normalize(name).startsWith(normalize(t)));
  return term?`<button type="button" data-word="${term[0]}">${glossary()} · ${term[0]}<small>${tr(term[3],term[4])}</small></button>`:'';
 }
 return {menu,open,navigation,result};
})();
