// Read-only projections for lesson data. No evaluation of user-supplied code.
window.K8SQuery=(()=>{
 const tr=(lang,pt,en)=>lang==='pt'?pt:en;
 const name=/^\.([A-Za-z_][\w-]*)/;
 function walk(root,path){
  let values=[root],steps=0;
  if(path==='.')return values;
  if(path.startsWith('.['))path=path.slice(1);
  if(!path)throw Error();
  while(path){
   if(++steps>24)throw Error();
   const field=name.exec(path);
   const index=/^\[(-?\d+|\*|)\]/.exec(path);
   const token=field||index;
   if(!token||index&&index[1]==='*')throw Error();
   path=path.slice(token[0].length);
   values=values.flatMap(obj=>{
    if(field){
     if(obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.hasOwn(obj,field[1]))return [obj[field[1]]];
     if(obj!==null&&(typeof obj!=='object'||Array.isArray(obj)))throw Error();
     return [null];
    }
    if(!Array.isArray(obj))throw Error();
    if(!index[1])return obj;
    const v=obj.at(Number(index[1]));
    return [v===undefined?null:v];
   });
  }
  return values;
 }
 function compare(obj,m){
  const got=walk(obj,m[1])[0],want=JSON.parse(m[3]);
  return m[2]==='=='?got===want:got!==want;
 }
 /** -o json, jsonpath e custom-columns. Mensagens iguais às do kubectl; a dica em português ou inglês vai em note. */
 function project(root,format,lang,{items=[root],noHeaders}={}){
  const J=window.K8SJsonPath;
  if(format==='json')return {txt:JSON.stringify(J.sorted(root),null,4)};
  const [,kind,template='']=/^([a-z-]+)(?:=([\s\S]*))?$/.exec(format)||[];
  if(kind==='custom-columns')return {txt:J.columns(template,items,noHeaders)};
  if(!template)return {err:1,txt:'error: template format specified but no template given'};
  try{
   const txt=J.run(template,root).replace(/\n$/,'');
   return {txt,note:!template.includes('{')?tr(lang,'# Sem { } o kubectl imprime o texto como está. Envolva o caminho em chaves: ','# Without { } kubectl prints the text as is. Wrap the path in braces: ')+"'{"+template+"}'":
    txt.trim()?undefined:tr(lang,'# Saída vazia: o kubectl não avisa quando o campo não existe. Confira o caminho com -o json.','# Empty output: kubectl does not warn when a field is missing. Check the path with -o json.')};
  }catch(e){
   if(!e.jsonpath)throw e;
   return {err:1,txt:(e.exec?'error: error executing jsonpath '+JSON.stringify(template)+': Error executing template: '+e.message+'. Printing more information for debugging the template:\n\ttemplate was:\n\t\t'+template+'\n\tobject given to jsonpath engine was:\n\t\t(…)':
    'error: error parsing jsonpath '+template+', '+e.message)+'\n'+tr(lang,'# Dica: help jsonpath','# Tip: help jsonpath')};
  }
 }
 function jq(text,expr,raw,lang){
  let data;
  try{data=JSON.parse(text)}catch{
   return {err:1,txt:tr(lang,'jq precisa de JSON. Use -o json antes do pipe.','jq needs JSON. Use -o json before the pipe.')};
  }
  try{
   let values=[data];
   const stages=expr.split('|').map(x=>x.trim());
   if(stages.length>16)throw Error();
   for(const stage of stages){
    const select=/^select\(\s*((?:\.[\w-]+)+)\s*(==|!=)\s*("[^"]*"|true|false|\d+)\s*\)$/.exec(stage);
    if(select)values=values.filter(x=>compare(x,select));
    else if(stage==='length')values=values.map(v=>{
     if(typeof v==='string')return [...v].length;
     if(typeof v==='number')return Math.abs(v);
     if(v===null)return 0;
     if(typeof v!=='object')throw Error();
     return Object.keys(v).length;
    });
    else if(stage==='keys')values=values.map(v=>{
     if(!v||typeof v!=='object')throw Error();
     return Array.isArray(v)?Array.from(v.keys()):Object.keys(v).sort();
    });
    else{
     if(!stage.startsWith('.'))throw Error();
     values=values.flatMap(v=>walk(v,stage));
    }
   }
   return {txt:values.map(v=>raw&&typeof v==='string'?v:JSON.stringify(v,null,2)).join('\n')};
  }catch{
   return {err:1,txt:tr(lang,'Confira o filtro. Para percorrer uma lista, use [] como em ',
     'Check your filter. To iterate a list use [] as in ')+ "jq -r '.items[].metadata.name'"};
  }
 }
 const common={
  metadata:['Object','Identifica o recurso.','Identifies the resource.'],
  'metadata.name':['string','Nome do recurso. Em uma lista, comece por .items[0].','Resource name. In a list, start with .items[0].'],
  'metadata.namespace':['string','Namespace do recurso.','Resource namespace.'],
  'metadata.labels':['map','Pares de chave e valor usados por seletores.','Key-value pairs used by selectors.'],
  spec:['Object','Configuração desejada.','Desired configuration.'],
  status:['Object','Estado observado pelo cluster.','State observed by the cluster.']
 };
 const containers={
  containers:['[]Object','Lista de contêineres. [0] seleciona o primeiro.','Container list. [0] selects the first.'],
  'containers.name':['string','Nome do contêiner dentro do Pod.','Container name within the Pod.'],
  'containers.securityContext':['Object','Configura permissões e identidade do processo no contêiner.','Sets permissions and process identity in the container.'],
  'containers.livenessProbe':['Object','Falhas repetidas podem levar o kubelet a reiniciar o contêiner.','Repeated failures can cause the kubelet to restart the container.'],
  'containers.readinessProbe':['Object','Testa se o contêiner pode receber tráfego.','Tests whether the container can receive traffic.'],
  'containers.startupProbe':['Object','Aguarda a inicialização antes das outras sondas.','Gates other probes until startup succeeds.'],
  'containers.image':['string','Imagem usada para iniciar o contêiner.','Image used to start the container.']
 };
 const fields={
  Pod:{
   'spec.volumes':['[]Object','Volumes disponíveis para os contêineres do Pod.','Volumes available to the containers in the Pod.'],
   'spec.volumes.emptyDir':['Object','Volume temporário que dura enquanto o Pod permanece no nó.','Temporary volume that lasts while the Pod remains on the node.'],
   'spec.nodeName':['string','Nó atribuído ao Pod. Pode estar ausente antes do agendamento.','Assigned node. May be absent before scheduling.'],
   'status.phase':['string','Fase do Pod. Running não garante que esteja pronto para tráfego.','Pod phase. Running does not guarantee readiness for traffic.'],
   'status.podIP':['string','Endereço IP atribuído ao Pod.','IP address assigned to the Pod.'],
   'status.containerStatuses':['[]Object','Estado observado de cada contêiner.','Observed state of each container.'],
   'status.containerStatuses.ready':['boolean','Indica se o contêiner está pronto.','Whether the container is ready.'],
   'status.containerStatuses.restartCount':['integer','Quantidade de reinícios do contêiner.','Number of container restarts.']
  },
  Deployment:{
   'spec.strategy':['Object','Escolhe como substituir os Pods durante uma atualização.','Controls how Pods are replaced during an update.'],
   'spec.replicas':['integer','Quantidade desejada de Pods. Compare com status.readyReplicas.','Desired number of Pods. Compare with status.readyReplicas.'],
   'spec.template':['Object','Modelo dos Pods gerenciados.','Template for managed Pods.'],
   'spec.template.spec':common.spec,
   'status.readyReplicas':['integer','Número de réplicas prontas agora.','Number of ready replicas now.']
  }
 };
 for(const [key,info] of Object.entries(containers)){
  fields.Pod['spec.'+key]=info;
  fields.Deployment['spec.template.spec.'+key]=info;
 }
 const examples={
  'backups.loja.com.spec':['Backup','Configuração desejada do backup definida pelo CRD da aula.','Desired backup settings defined by the lesson CRD.'],
  'certificate.spec':['Certificate','Define os nomes, o emissor e o Secret de destino do certificado.','Defines the certificate names, issuer and destination Secret.'],
  'ingress':['Ingress','Regras de tráfego HTTP e HTTPS. Veja spec.rules e spec.tls.','HTTP and HTTPS traffic rules. See spec.rules and spec.tls.'],
  'networkpolicy.spec.egress.to.ipBlock':['NetworkPolicy','Bloco de endereços de destino definido por cidr e exceções em except.','Destination address range defined by cidr with exceptions in except.']
 };
 function explain(path,lang){
  if(Object.hasOwn(examples,path)){
   const [kind,pt,en]=examples[path];
   return {txt:'KIND: '+kind+'\nFIELD: '+path+'\n'+tr(lang,pt,en)};
  }
  const [resource,...rest]=path.split('.');
  const kind=/^(po|pods?)$/.test(resource)?'Pod':/^(deploy|deployments?)$/.test(resource)?'Deployment':null;
  const key=rest.join('.'),schema={...common,...fields[kind]};
  if(!kind||key&&!Object.hasOwn(schema,key))return {err:1,txt:tr(lang,'Campo fora da prática. Tente ','Field outside the practice set. Try ')+
   (kind?'k explain '+resource:'k explain pods')};
  const info=schema[key],prefix=key?key+'.':'';
  const children=Object.keys(schema).filter(k=>k.startsWith(prefix)&&!k.slice(prefix.length).includes('.'));
  const lines=['KIND: '+kind,'VERSION: '+(kind==='Pod'?'v1':'apps/v1')];
  if(info)lines.push('FIELD: '+key+' <'+info[0]+'>',info[lang==='pt'?1:2]);
  if(children.length)lines.push('FIELDS:',...children.map(k=>'  '+k+' <'+schema[k][0]+'>'));
  return {txt:lines.join('\n')};
 }
 return {project,jq,explain};
})();
