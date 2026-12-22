// Lesson and lab editor. The session owns validation and the actual write. A lab session (ADR-043) also brings its vim keys:
// normal(field,on), insert(event,field) and command(event,field,setInsert).
window.K8STermEditor=function(session,lang,finish){
 const t=(pt,en)=>lang==='pt'?pt:en;
 const live=!!session.validate;
 const dialog=document.createElement('dialog');
 dialog.className='term-editor';
 dialog.setAttribute('aria-labelledby','edit-title');
 dialog.innerHTML=`
  <header><div><small></small><h2 id="edit-title"></h2></div><button type="button" data-mode></button></header>
  <p id="edit-guide"></p>
  <div class="edit-source"><pre aria-hidden="true"></pre><textarea aria-labelledby="edit-title" aria-describedby="edit-guide" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea></div>
  <div class="edit-status"><span></span><span></span></div>
  <input hidden aria-label="${t('Comando Vim','Vim command')}" placeholder=":wq   :q   :q!" autocomplete="off" autocapitalize="off">
  <output aria-live="polite"></output>
  <footer><button type="button" data-close></button><button type="button" data-save></button></footer>`;
 const get=s=>dialog.querySelector(s);
 const field=get('textarea'),mode=get('[data-mode]'),bar=get('input'),output=get('output');
 const close=get('[data-close]'),save=get('[data-save]'),numbers=get('pre');
 const cancel=t('Cancelar','Cancel'),discard=t('Descartar alterações','Discard changes');
 const line=t('Linha','Line');
 get('small').textContent=session.label||(live?'KUBECTL EDIT · default':t('VIM · Arquivo local','VIM · Local file'));
 get('h2').textContent=session.name;
 get('p').textContent=session.about||(live?t('Edite replicas (0 a 12) e image. Salvar atualiza a simulação.',
   'Edit replicas (0 to 12) and image. Saving updates the simulation.'):
   t('Salvar altera apenas o arquivo desta lição.','Saving changes only this lesson file.'));
 close.textContent=cancel;
 save.textContent=live?t('Aplicar à cena','Apply to scene'):t('Salvar arquivo','Save file');
 field.value=session.initial;
 let confirm=false,normal=false;
 function position(){
  const left=field.value.slice(0,field.selectionStart);
  get('.edit-status span').textContent=line+' '+left.split('\n').length+' · Col '+(left.length-left.lastIndexOf('\n'));
 }
 function show(message,error=false){
  output.textContent=message;
  output.classList.toggle('invalid',error);
 }
 function refresh(){
  confirm=false;close.textContent=cancel;
  const count=field.value.split('\n').length;
  numbers.textContent=Array.from({length:Math.min(count,10000)},(_,i)=>i+1).join('\n');
  numbers.scrollTop=field.scrollTop;
  position();
  const check=session.validate?.(field.value);
  const changed=field.value!==session.initial;
  get('h2').textContent=session.name+(changed?' *':'');
  if(check?.err)show((check.line?line+' '+check.line+' · ':'')+check.txt,true);
  else show(check?.txt||(changed&&!live?t('Alterações locais','Local changes'):t('Sem alterações','No changes')));
 }
 function setMode(next){
  const from=normal;normal=next;field.readOnly=normal;bar.hidden=true;
  mode.textContent=normal?'NORMAL':'INSERT';
  mode.setAttribute('aria-label',normal?t('Editar texto','Edit text'):t('Modo normal','Normal mode'));
  get('.edit-status span:last-child').textContent=normal?'i · INSERT   :wq   :q!':'Esc · NORMAL   Ctrl+S';
  field.focus();
  if(from!==normal)session.normal?.(field,normal);
 }
 function exit(result){
  dialog.close();dialog.remove();finish(result);
 }
 function cancelEdit(force=false){
  if(!force&&session.initial!==field.value&&!confirm){
   confirm=true;close.textContent=discard;
   show(t('Confirme para perder as alterações.','Confirm to discard your changes.'),true);
   close.focus();return;
  }
  exit({txt:t('Edição cancelada.','Edit cancelled.')});
 }
 function commit(){
  const result=session.save(field.value);
  if(!result.err){exit(result);return}
  setMode(false);
  show((result.line?line+' '+result.line+' · ':'')+result.txt,true);
  if(result.line){
   const rows=field.value.split('\n');
   const from=rows.slice(0,result.line-1).reduce((n,row)=>n+row.length+1,0);
   field.setSelectionRange(from,from+(rows[result.line-1]?.length||0));
  }
 }
 save.onclick=commit;
 close.onclick=()=>cancelEdit();
 mode.onclick=()=>setMode(!normal);
 field.oninput=refresh;
 field.onscroll=()=>{numbers.scrollTop=field.scrollTop};
 field.onselectionchange=position;
 dialog.oncancel=e=>{e.preventDefault();cancelEdit()};
 dialog.onkeydown=e=>{
  e.stopPropagation();
  if(e.isComposing)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();commit();return}
  if(e.key==='Escape'){
   e.preventDefault();
   if(!bar.hidden)setMode(true);
   else if(!normal)setMode(true);
   else if(!session.command)cancelEdit();
  }else if(e.target===bar&&e.key==='Enter'){
   e.preventDefault();
   const cmd=bar.value.trim();
   if(cmd===':wq'||cmd===':x')commit();
   else if(cmd===':q!'||cmd===':q')cancelEdit(cmd===':q!');
   else show(t('Use :wq, :q ou :q!','Use :wq, :q or :q!'),true);
  }else if(e.target===field&&!e.metaKey&&!e.ctrlKey&&(normal?session.command?.(e,field,()=>setMode(false)):session.insert?.(e,field))){
   e.preventDefault();position();
  }else if(e.target===field&&normal&&!e.metaKey&&!e.ctrlKey){
   if(e.key==='i'){e.preventDefault();setMode(false)}
   if(e.key===':'){e.preventDefault();bar.hidden=false;bar.value=':';bar.focus()}
  }
 };
 document.body.append(dialog);
 dialog.showModal();
 refresh();setMode(false);
 if(live){
  const match=/replicas: (\d+)/.exec(field.value);
  if(match)field.setSelectionRange(match.index+10,match.index+match[0].length);
 }
 return ()=>{dialog.close();dialog.remove()};
};
