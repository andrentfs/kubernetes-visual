// ADR-039. Only the api Deployment in single-workload lesson scenes is editable.
// Coordinates are shared with the YAML playground; there is no real cluster.
(function(){
'use strict';
const slot=(index,nodes)=>({node:index%nodes+1,position:Math.floor(index/nodes)});
window.K8SPodLayout={slot};
const target=/^(?:deploy|deployments?)(?:\/| )api(?: |$)/;
const imageFormat=/^[a-zA-Z0-9][\w./:@-]{0,126}$/;
const countFormat=/^(?:[0-9]|1[0-2])$/;

function create(state,{newPod,changed,lang}){
 const d=state.deps.api;
 if(!d||Object.keys(state.deps).length!==1||
    !(state.lesson==='escala'||(state.lesson==='pods'&&state.step>=6)))return null;
 const t=(pt,en)=>lang()==='pt'?pt:en;
 const invalid=(pt,en)=>({err:1,txt:t(pt,en)});
 const images=[d.image];
 const goal=d.replicas===4?3:4;
 let active=false,done=false,version=0,sequence=0;
 const snapshot=()=>({active,done,goal,version,count:d.replicas,ready:d.ready,image:d.image,revision:images.length,
  pods:state.pods.filter(p=>p.owner?.name==='api'&&!p.gone).map(p=>({id:p.eid[0],node:p.node,ready:p.ready}))});
 function settle(){
  if(!active||d.ready===d.replicas)return;
  for(const p of state.pods){
   if(p.owner?.name!=='api'||p.gone)continue;
   p.ready=true;p.phase=p.status='Running';p.age='5s';
  }
  d.ready=d.replicas;
  changed(snapshot());
 }
 function reconcile(count,image,verb){
  if(!countFormat.test(String(count)))return invalid('Use de 0 a 12 réplicas nesta cena.','Use 0 to 12 replicas in this scene.');
  if(typeof image!=='string'||!imageFormat.test(image))return invalid('Imagem inválida.','Invalid image.');
  const replace=image!==d.image;
  if(replace)images.push(image);
  const current=state.pods.filter(p=>p.owner?.name==='api'&&!p.gone);
  const peers=state.pods.filter(p=>p.owner?.name!=='api');
  const pods=Array.from({length:Number(count)},(_,i)=>{
   const node='node-'+slot(i,3).node;
   const keep=!replace&&current[i]?.ready;
   const p=keep?{...current[i]}:newPod(state,{kind:'Deployment',name:'api'},'api',node);
   p.node=node;p.image=image;p.containers=['api'];
   p.eid=keep&&active?current[i].eid:['practice-'+(++sequence)];
   return p;
  });
  active=true;done=false;version++;
  state.pods=[...pods,...peers];
  d.replicas=pods.length;d.image=image;d.ready=pods.filter(p=>p.ready).length;
  changed(snapshot());
  return {txt:'deployment.apps/api '+verb};
 }
 function manifest(){
  return ['apiVersion: apps/v1','kind: Deployment','metadata:','  name: api','spec:',
   '  replicas: '+d.replicas,'  selector:','    matchLabels:','      app: api',
   '  template:','    metadata:','      labels:','        app: api','    spec:',
   '      containers:','      - name: api','        image: '+d.image,
   'status:','  readyReplicas: '+d.ready].join('\n');
 }
 // Editing the exported template is intentionally narrower than applying a file.
 // Omit status: readiness may change while the user is typing.
 function edit(){
  const initial=manifest().split('\nstatus:')[0],base=initial.split('\n'),opened=version;
  function validate(value){
   if(version!==opened)return invalid('A cena mudou. Abra o recurso novamente.','The scene changed. Reopen the resource.');
   const rows=value.replace(/\n$/,'').split('\n');
   let count,image;
   for(let i=0;i<Math.max(rows.length,base.length);i++){
    const line=rows[i]||'';
    if(base[i]?.startsWith('  replicas: ')){
     count=/^  replicas: +(\S+) *$/.exec(line)?.[1];
     if(countFormat.test(count))continue;
     return {...invalid('Use replicas de 0 a 12.','Use replicas from 0 to 12.'),line:i+1};
    }
    if(base[i]?.startsWith('        image: ')){
     image=/^        image: +(\S+) *$/.exec(line)?.[1];
     if(image&&imageFormat.test(image))continue;
     return {...invalid('Imagem inválida.','Invalid image.'),line:i+1};
    }
    if(rows[i]!==base[i])return {...invalid('Altere apenas replicas e image. Preserve a indentação.',
      'Change only replicas and image. Keep the indentation.'),line:i+1};
   }
   const changes=[];
   if(Number(count)!==d.replicas)changes.push('replicas   '+d.replicas+' → '+count);
   if(image!==d.image)changes.push('image   '+d.image+' → '+image);
   return {count,image,txt:changes.join('\n')};
  }
  function save(value){
   const check=validate(value);
   if(check.err)return check;
   return check.txt?reconcile(check.count,check.image,'edited'):{txt:'deployment.apps/api unchanged'};
  }
  return {txt:'',editor:{name:'deployment/api',initial,validate,save}};
 }
 function execute(tokens,readFile){
  if(!['kubectl','k'].includes(tokens[0]))return;
  const args=tokens.slice(1);
  const at=args.findIndex(v=>v==='-n'||v==='--namespace'||v.startsWith('--namespace='));
  if(at>=0){
   const ns=args[at].includes('=')?args.splice(at,1)[0].slice(12):args.splice(at,2)[1];
   if(ns!=='default'){
    if(['edit','apply'].includes(args[0])||(['patch','set','rollout','scale'].includes(args[0])&&args.join(' ').includes('api')))
     return invalid('Use o namespace default nesta cena.','Use the default namespace in this scene.');
    return;
   }
  }
  const [verb,sub]=args;
  if(verb==='edit'){
   if(!/^(deploy|deployments?)(?:\/| )api$/.test(args.slice(1).join(' ')))
    return invalid('Use k edit deploy/api nesta cena.','Use k edit deploy/api in this scene.');
   return edit();
  }
  if(verb==='apply'&&(sub==='-f'||sub==='--filename')){
   if(!args[2]||args.length!==3)return invalid('Use apply -f arquivo.yaml','Use apply -f file.yaml');
   const yaml=readFile(args[2]);
   if(!/^kind:\s*Deployment\s*$/m.test(yaml)||!/^  name: api\s*$/m.test(yaml))return invalid(
    'Nesta cena, aplique um Deployment chamado api.','Apply a Deployment named api in this scene.');
   const replicas=[...yaml.matchAll(/^  replicas: *(\d+) *$/gm)];
   const images=[...yaml.matchAll(/^ +(?:- )?image: *(\S+) *$/gm)];
   if(replicas.length!==1||images.length!==1||/^---/m.test(yaml))return invalid(
    'Use o modelo da aula com replicas e uma imagem.','Use the lesson template with replicas and one image.');
   return reconcile(replicas[0][1],images[0][1],'configured');
  }
  const offset=verb==='set'||verb==='rollout'?2:1;
  const rest=args.slice(offset);
  if(!target.test(rest.join(' ')))return;
  const values=rest.slice(rest[0].includes('/')?1:2);
  if(verb==='scale'){
   const value=values.length===2&&values[0]==='--replicas'?values[1]:
    values.length===1&&values[0].startsWith('--replicas=')?values[0].slice(11):null;
   return reconcile(value,d.image,'scaled');
  }
  if(verb==='set'&&sub==='image'){
   const match=values.length===1&&/^(?:api|\*)=(.+)$/.exec(values[0]);
   if(!match)return invalid('Use api=imagem:tag.','Use api=image:tag.');
   return reconcile(d.replicas,match[1],'image updated');
  }
  if(verb==='patch'){
   const flags=values.filter(v=>v!=='--type=merge');
   const json=flags.length===2&&['-p','--patch'].includes(flags[0])?flags[1]:null;
   let obj;
   try{obj=JSON.parse(json)}catch{}
   if(!Number.isInteger(obj?.spec?.replicas)||Object.keys(obj).length!==1||Object.keys(obj.spec).length!==1)
    return invalid('Use um patch JSON apenas com spec.replicas.','Use a JSON patch with spec.replicas only.');
   return reconcile(obj.spec.replicas,d.image,'patched');
  }
  if(verb==='rollout'&&sub==='undo'){
   const to=values.length===0?images.length-1:values.length===1&&/^--to-revision=\d+$/.test(values[0])?Number(values[0].split('=')[1]):0;
   if(!to||to>=images.length)return invalid('Revisão anterior indisponível.','Previous revision unavailable.');
   return reconcile(d.replicas,images[to-1],'rolled back');
  }
  if(verb==='rollout'&&sub==='history')return {txt:'deployment.apps/api\nREVISION  IMAGE\n'+images.map((v,i)=>(i+1)+'         '+v).join('\n')};
 }
 function receipt(tokens,result){
  if(!active||result?.err||d.ready!==goal||d.replicas!==goal||!['k','kubectl'].includes(tokens[0])||tokens[1]!=='get')return;
  const rows=result.txt.split('\n');
  if(/^(deploy|deployments?)(\/api)?$/.test(tokens[2])&&rows.some(line=>line.trim().split(/\s+/).slice(0,2).join(' ')==='api '+goal+'/'+goal))return version;
  if(/^(po|pods?)$/.test(tokens[2])&&state.pods.filter(p=>p.owner?.name==='api'&&!p.gone)
    .filter(p=>rows.some(line=>line.trim().split(/\s+/).slice(0,3).join(' ')===p.name+' 1/1 Running')).length===goal)return version;
 }
 function confirm(id){
  if(id&&id===version&&!done){done=true;changed(snapshot());}
 }
 return {execute,snapshot,settle,receipt,confirm,manifest};
}
window.K8SDeploymentPractice={create};
})();
