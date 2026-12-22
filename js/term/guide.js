// ADR-042. Terminal em tela cheia (todas as lições) e o painel “Monte o comando”, que só existe na lição de JSONPath.
// As saídas do painel vêm do próprio terminal da cena: nada aqui é texto pronto.
window.K8SQueryGuide=function(root,input,lang,prepare,preview){
 const t=(pt,en)=>lang()==='pt'?pt:en;
 const LESSON='jsonpath';
 const PODS='kubectl get pods -o ',JP=PODS+"jsonpath='",IP='.status.addresses[?(@.type=="InternalIP")].address';
 // Cada peça: [texto, explicação PT, explicação EN, 'tail' quando vem depois das aspas].
 const STEPS={
  3:{pre:JP+'{',post:"}'",parts:[
    ['.items','Abre a lista. Vem tudo: os quatro pods, com todos os campos.','Opens the list. Everything comes out: all four pods, with every field.'],
    ['[0]','Fica só com o primeiro pod. Ainda é um objeto inteiro.','Keeps only the first pod. It’s still a whole object.'],
    ['.metadata','Entra na identificação do pod: nome, rótulos, data de criação.','Goes into the pod’s identity: name, labels, creation date.'],
    ['.name','Chegou: um valor simples, sem aspas nem chaves.','You’re there: a plain value, no quotes or braces.']],
   task:['Mostre em qual node roda o primeiro pod.','Show which node runs the first pod.','O campo fica em spec e se chama nodeName.','The field is in spec and is called nodeName.',JP+"{.items[0].spec.nodeName}'"]},
  4:{pre:JP+'{',post:"}'",parts:[
    ['.items','A lista, ainda como um bloco só.','The list, still as a single block.'],
    ['[*]','Agora são quatro itens soltos, um depois do outro. O que vier a seguir vale para cada um.','Now there are four separate items, one after another. Whatever comes next applies to each.'],
    ['.metadata.name','O nome de cada pod, na mesma linha.','Each pod’s name, on the same line.']],
   task:['Liste a imagem do primeiro contêiner de cada pod.','List the image of each pod’s first container.','A lista de contêineres fica em .spec.containers. Dentro dela, pegue o [0] e depois image.','The container list is in .spec.containers. Inside it, take [0] and then image.',JP+"{.items[*].spec.containers[0].image}'"]},
  5:{pre:JP,post:"'",parts:[
    ['{.items[*].metadata.name}','O primeiro par de chaves percorre a lista e imprime os nomes.','The first pair of braces walks the list and prints the names.'],
    ['{.items[*].status.podIP}','O segundo começa a lista de novo e cola os IPs no fim. Repare no último nome.','The second starts the list over and sticks the IPs at the end. Look at the last name.']]},
  6:{pre:JP,post:"{end}'",parts:[
    ['{range .items[*]}','Abre o laço, e o {end} do final fecha. Vazio, ele não imprime nada.','Opens the loop, and the {end} at the end closes it. Empty, it prints nothing.'],
    ['{.metadata.name}','O caminho parte do pod da vez. Os nomes saem colados, porque nada os separa.','The path starts at the current pod. The names stick together because nothing separates them.'],
    ['{"\\t"}','Um TAB depois de cada nome.','A TAB after each name.'],
    ['{.status.podIP}','O IP do mesmo pod, logo depois do nome.','The same pod’s IP, right after the name.'],
    ['{"\\n"}','Quebra a linha. Agora é um pod por linha. O Pending aparece sem IP.','Breaks the line. Now it’s one pod per line. The Pending pod shows no IP.']],
   task:['Um pod por linha: nome, TAB e o node onde ele roda.','One pod per line: name, TAB and the node it runs on.','Use o mesmo molde e troque .status.podIP por .spec.nodeName.','Use the same template and replace .status.podIP with .spec.nodeName.',JP+'{range .items[*]}{.metadata.name}{"\\t"}{.spec.nodeName}{"\\n"}{end}\'']},
  8:{pre:JP+'{',post:"}'",parts:[
    ['.items','A lista completa, com os quatro pods.','The full list, with all four pods.'],
    ['[?(@.status.phase=="Running")]','Testa um pod de cada vez. O @ é o pod da vez. Passam três.','Tests one pod at a time. @ is the current pod. Three pass.'],
    ['.metadata.name','O nome de quem passou.','The name of those that passed.']],
   task:['Mostre só o nome dos pods que não estão em Running.','Show only the names of pods that are not Running.','Troque o == do filtro por !=.','Replace the filter’s == with !=.',JP+'{.items[?(@.status.phase!="Running")].metadata.name}\'']},
  9:{pre:"kubectl get nodes -o jsonpath='",post:"{end}'",parts:[
    ['{range .items[*]}','Um node de cada vez.','One node at a time.'],
    ['{.metadata.name}{"\\t"}','O nome do node e um TAB.','The node’s name and a TAB.'],
    ['{.status.conditions[?(@.type=="Ready")].status}','Dentro do node, procura na lista conditions o item Ready e lê o status dele.','Inside the node, searches the conditions list for the Ready item and reads its status.'],
    ['{"\\n"}','Quebra a linha. O node-3 parou de responder, por isso aparece Unknown.','Breaks the line. node-3 stopped responding, so it shows Unknown.']],
   task:['Mostre o InternalIP de cada node, em uma linha só.','Show each node’s InternalIP, on a single line.','Os endereços ficam em .status.addresses. Filtre pelo type e leia address.','Addresses are in .status.addresses. Filter by type and read address.',"kubectl get nodes -o jsonpath='{.items[*]"+IP+"}'"]},
  10:{pre:PODS+'custom-columns=',post:'',parts:[
    ['POD:.metadata.name','Título, dois-pontos e caminho. Sem .items e sem chaves.','Title, colon and path. No .items and no braces.'],
    [',NODE:.spec.nodeName','Outra coluna, separada por vírgula e sem espaço. O pod Pending mostra <none>.','Another column, separated by a comma with no space. The Pending pod shows <none>.'],
    [' --sort-by=.spec.nodeName','Ordena pelo node. Quem não tem o campo vem primeiro.','Sorts by node. Items without the field come first.']],
   task:['Monte uma tabela com as colunas POD e IP.','Build a table with the columns POD and IP.','O IP fica em .status.podIP.','The IP is in .status.podIP.',PODS+'custom-columns=POD:.metadata.name,IP:.status.podIP']},
  11:{pre:"kubectl get secret db-cred -o jsonpath='{",post:"}'",parts:[
    ['.data','Todas as chaves do Secret, com os valores em base64.','Every key in the Secret, with values in base64.'],
    ['.password','Só o valor da senha, ainda codificado.','Just the password value, still encoded.'],
    [' | base64 -d','Decodifica e mostra o texto original.','Decodes it and shows the original text.','tail']],
   task:['Leia o usuário guardado no mesmo Secret.','Read the user stored in the same Secret.','A outra chave se chama username. Não esqueça o base64 -d.','The other key is called username. Don’t forget base64 -d.',"kubectl get secret db-cred -o jsonpath='{.data.username}' | base64 -d"]},
  12:{pre:PODS+"json | jq '",post:"'",parts:[
    ['.items','No jq não há chaves em volta. O ponto é o objeto recebido pelo pipe.','jq has no braces around it. The dot is the object received through the pipe.'],
    [' | length','length conta os itens. O JSONPath não tem nada parecido.','length counts the items. JSONPath has nothing like it.']]},
  13:{file:'ips.txt',task:['Desafio final. Grave no arquivo ips.txt uma linha por node, com o nome e o InternalIP separados por TAB.','Final challenge. Save to the file ips.txt one line per node, with the name and the InternalIP separated by a TAB.','Junte o range do passo 6 com o filtro do passo 9 e termine com > ips.txt.','Combine the range from step 6 with the filter from step 9 and end with > ips.txt.',"kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{\"\\t\"}{"+IP+"}{\"\\n\"}{end}' > ips.txt"]}
 };
 const panel=document.createElement('details');
 panel.className='query-guide';panel.hidden=true;
 panel.innerHTML=`<summary></summary><section class="qg-build"><div class="qg-title"><span></span><strong></strong></div>
   <code class="qg-cmd"></code><p class="qg-why" aria-live="polite"></p>
   <div class="qg-res"><small></small><pre tabindex="0"></pre></div>
   <div class="qg-actions"><button data-back type="button">←</button><button data-next type="button"></button><button data-fill type="button"></button></div></section>
  <section class="qg-task"><p></p><code hidden></code><div class="qg-actions"><button data-hint type="button"></button></div><output aria-live="polite"></output></section>`;
 root.querySelector('.tout').before(panel);
 const get=s=>panel.querySelector(s);
 let step=0,index=0,reveal=0,where='',known=new Set();
 const plan=()=>STEPS[step];
 function command(i){
  const {pre,post,parts}=plan();
  const on=parts.slice(0,i+1),text=tail=>on.filter(p=>!!p[3]===tail).map(p=>p[0]).join('');
  return pre+text(false)+post+text(true);
 }
 function clip(text){
  const lines=text.split('\n'),cut=lines.slice(0,8).map(l=>l.length>220?l.slice(0,220)+' …':l);
  if(lines.length>8)cut.push('…');
  return cut.join('\n');
 }
 function draw(){
  const p=plan();
  get('summary').textContent=p.parts?t('Monte o comando, peça por peça','Build the command, piece by piece'):t('Desafio final','Final challenge');
  get('.qg-build').hidden=!p.parts;
  if(p.parts){
   const [,pt,en]=p.parts[index],last=index===p.parts.length-1,r=preview(command(index));
   get('.qg-title span').textContent=(index+1)+' / '+p.parts.length;
   get('.qg-title strong').textContent=t('Peça','Piece');
   const on=p.parts.slice(0,index+1).map((part,i)=>{const el=document.createElement(i===index?'mark':'span');el.textContent=part[0];return[el,!!part[3]]});
   get('.qg-cmd').replaceChildren(p.pre,...on.filter(x=>!x[1]).map(x=>x[0]),p.post,...on.filter(x=>x[1]).map(x=>x[0]));
   get('.qg-why').textContent=t(pt,en);
   get('.qg-res small').textContent=t('Saída até aqui','Output so far');
   get('.qg-res pre').textContent=clip(r.txt||t('(vazia)','(empty)'));
   get('.qg-res pre').classList.toggle('empty',!r.txt);
   get('[data-back]').disabled=!index;
   get('[data-back]').setAttribute('aria-label',t('Peça anterior','Previous piece'));
   get('[data-next]').textContent=last?t('Recomeçar','Start over'):t('Próxima peça →','Next piece →');
   get('[data-fill]').textContent=t('Levar para o terminal','Send to the terminal');
  }
  const task=p.task;
  get('.qg-task').hidden=!task;
  if(!task)return;
  get('.qg-task p').textContent=(p.parts?t('Sua vez. ','Your turn. '):'')+t(task[0],task[1]);
  get('.qg-task code').hidden=!reveal;
  get('.qg-task code').textContent=reveal>1?task[4]:t(task[2],task[3]);
  get('[data-hint]').textContent=reveal>1?t('Levar para o terminal','Send to the terminal'):reveal?t('Ver resposta','Show answer'):t('Pedir dica','Get a hint');
 }
 get('[data-next]').onclick=()=>{index=(index+1)%plan().parts.length;draw()};
 get('[data-back]').onclick=()=>{index=Math.max(0,index-1);draw()};
 get('[data-fill]').onclick=()=>prepare(command(index));
 get('[data-hint]').onclick=()=>{if(reveal>1){prepare(plan().task[4]);return}reveal++;draw()};
 const tidy=text=>text.split('\n').map(l=>l.replace(/[ \t]+/g,' ').trim()).join('\n').trim();
 const words=text=>text.split(/\s+/).filter(Boolean).sort().join(' ');
 const full=document.createElement('button');
 full.className='term-expand';full.type='button';
 full.innerHTML='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 7V2h5m6 0h5v5m0 6v5h-5m-6 0H2v-5"/></svg>';
 root.querySelector('.thd').append(full);
 const dialog=document.createElement('dialog'),marker=document.createComment('terminal');
 dialog.className='term-wide';
 document.body.append(dialog);
 function label(){
  dialog.setAttribute('aria-label','Terminal');
  full.title=dialog.open?t('Sair da tela cheia','Exit full screen'):t('Terminal em tela cheia','Full screen terminal');
  full.setAttribute('aria-label',full.title);
  full.setAttribute('aria-pressed',String(dialog.open));
 }
 function collapse(){
  if(!dialog.open)return;
  dialog.close();marker.replaceWith(root);label();full.focus({preventScroll:true});
 }
 dialog.oncancel=e=>{e.preventDefault();collapse()};
 dialog.onkeydown=e=>e.stopPropagation();
 full.onclick=()=>{
  if(dialog.open){collapse();return}
  root.before(marker);dialog.append(root);dialog.showModal();label();input.focus();
 };
 return {
  collapse,
  open(){if(!panel.hidden)panel.open=true},
  update(state){
   const at=state.lesson+'-'+state.step+'-'+lang(),on=state.lesson===LESSON&&!!STEPS[state.step+1];
   label();
   if(at===where&&on)return;
   const fresh=where.replace(/-\w+$/,'')!==at.replace(/-\w+$/,'');
   where=at;panel.hidden=!on;
   if(!on)return;
   step=state.step+1;
   if(fresh){index=reveal=0;panel.open=true;get('output').textContent=''}
   known=new Set((plan().parts||[]).map((_,i)=>command(i)));
   draw();
  },
  // Compara o resultado, não o texto do comando: qualquer caminho que chegue à mesma saída vale.
  report(line,result,lessonCmd){
   if(panel.hidden||!plan().task)return;
   const out=get('output'),{file,task}=plan(),cmd=line.replace(/^k\s/,'kubectl ');
   if(known.has(cmd)||cmd===lessonCmd)return;
   if(file?!line.includes(file):!/jsonpath|custom-columns|\bjq\b/.test(line)){out.textContent='';return}
   if(result.err){out.textContent=t('Leia a mensagem do kubectl e ajuste o comando.','Read kubectl’s message and adjust the command.');return}
   const want=tidy(preview(file?task[4].replace(' > '+file,''):task[4]).txt),got=tidy(file?preview('cat '+file).txt:result.txt);
   out.classList.toggle('ok',got===want);
   out.textContent=got===want?t('✓ Certo! Sua saída bate com o pedido.','✓ Correct! Your output matches the request.'):
    !got?t('Saída vazia. Confira o nome do campo, com maiúsculas e minúsculas.','Empty output. Check the field name, including upper and lower case.'):
    words(got)===words(want)?t('Os valores estão certos. Falta o formato pedido: confira as quebras de linha.','The values are right. The format is off: check the line breaks.'):
    t('Ainda não. Compare a saída com o pedido e confira o campo e o filtro.','Not yet. Compare the output with the request and check the field and the filter.');
  }
 };
};
