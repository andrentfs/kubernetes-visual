// Both forms read the same live lesson data. The walkthrough never changes it.
window.K8SQueryGuide=function(root,input,lang,prepare){
 const t=(pt,en)=>lang()==='pt'?pt:en;
 const panel=document.createElement('details');
 panel.className='query-guide';
 panel.innerHTML=`<summary></summary><section>
  <div class="qg-title"><span></span><strong></strong></div>
  <p></p><code></code><div class="qg-actions">
   <button data-back type="button">←</button><button data-fill type="button"></button>
   <button data-next type="button"></button>
  </div><output aria-live="polite"></output></section>`;
 root.querySelector('.tout').before(panel);
 const get=s=>panel.querySelector(s);
 let index=0,reveal=0,source='',lesson='';
 const jq=filter=>source+" -o json | jq -r '"+filter+"'";
 const jp=path=>source+" -o jsonpath='{"+path+"}'";
 const steps=()=>[
  [t('Onde está a lista?','Where is the list?'),
   t('Leia de fora para dentro. -o json pede um objeto. Procure a chave "items". Os colchetes [ ] guardam a lista de Pods.','Read from the outside in. -o json requests an object. Find "items". The square brackets [ ] hold the list of Pods.'),
   source+' -o json'],
  [t('Quantos Pods existem?','How many Pods are there?'),
   t('O primeiro | envia o JSON ao jq. Dentro das aspas, .items abre a lista e o segundo | a entrega a length, que conta os elementos.','The first | sends JSON to jq. Inside the quotes, .items opens the list and the second | passes it to length to count its elements.'),
   source+" -o json | jq '.items | length'"],
  [t('Qual é o nome do primeiro Pod?','What is the first Pod called?'),
   t('O ponto começa no objeto recebido. [0] pega o primeiro Pod. Dentro dele, metadata guarda a identificação e name traz o nome.','The dot starts at the input object. [0] picks the first Pod. Inside it, metadata holds its identity and name gives its name.'),
   source+" -o json | jq '.items[0].metadata.name'"],
  [t('E se quisermos todos os nomes?','What about all the names?'),
   t('Retire o zero. [] entrega um Pod por vez ao restante do filtro. -r mostra o texto sem as aspas do JSON.','Remove the zero. [] passes one Pod at a time to the rest of the filter. -r prints strings without JSON quotes.'),
   jq('.items[].metadata.name')],
  [t('Repita a consulta com JSONPath','Repeat the query with JSONPath'),
   t('Agora o próprio kubectl extrai os campos. As chaves delimitam a expressão. [*] percorre a lista. Compare os nomes com os do jq. Aqui eles saem separados por espaços.','Now kubectl extracts the fields itself. Braces delimit the expression. [*] visits every item. Compare the names with jq. Here they are separated by spaces.'),
   jp('.items[*].metadata.name')],
  [t('O que significa phase?','What does phase mean?'),
   t('Use explain para descobrir o significado de um campo. Comece pelo tipo pod. A lista items pertence à resposta de get, por isso não entra aqui.','Use explain to discover what a field means. Start with the pod type. The items list belongs to the get response, so leave it out here.'),
   'k explain pod.status.phase'],
  [t('Quais estão na fase Running?','Which ones are Running?'),
   t('Leia o filtro da esquerda para a direita. [] separa os Pods, select mantém os que passam no teste e .metadata.name mostra seus nomes. Experimente trocar Running por Pending.','Read left to right. [] separates the Pods, select keeps those that pass the test and .metadata.name prints their names. Try replacing Running with Pending.'),
   jq('.items[] | select(.status.phase == "Running") | .metadata.name')],
  [t('Faça o mesmo com JSONPath','Do the same with JSONPath'),
   t('Dentro de [?()], @ representa o Pod que está sendo testado. Só os que têm a fase Running chegam a .metadata.name.','Inside [?()], @ represents the Pod being tested. Only those in the Running phase reach .metadata.name.'),
   jp('.items[?(@.status.phase=="Running")].metadata.name')],
  [t('Desafio · em qual nó roda cada Pod?','Challenge · which node runs each Pod?'),
   t('Liste os nomes dos nós, um por Pod, na ordem da lista. Tente com jq ou JSONPath. Se precisar, consulte k explain pod.spec.','List node names, one per Pod, in list order. Try jq or JSONPath. If needed, consult k explain pod.spec.'),
   jq('.items[].spec.nodeName')]
 ];
 function draw(){
  const data=steps(),[title,description,cmd]=data[index],challenge=index===data.length-1;
  get('summary').textContent=t('Aprender jq e JSONPath','Learn jq and JSONPath');
  get('.qg-title span').textContent=(index+1)+' / '+data.length;
  get('strong').textContent=title;
  get('p').textContent=description+(source.endsWith(' -A')?t(' Esta cena usa -A para incluir outros namespaces.',' This scene uses -A to include other namespaces.'):'');
  get('code').textContent=challenge&&!reveal?'':challenge&&reveal===1?
   t('Troque .metadata.name por .spec.nodeName.','Replace .metadata.name with .spec.nodeName.'):cmd;
  get('code').hidden=challenge&&!reveal;
  get('[data-back]').disabled=index===0;
  get('[data-back]').setAttribute('aria-label',t('Voltar','Previous'));
  get('[data-fill]').textContent=challenge&&reveal<2?(reveal?t('Ver solução','Show answer'):t('Pedir dica','Get a hint')):t('Preencher comando','Fill command');
  get('[data-next]').textContent=challenge?t('Recomeçar','Start over'):t('Próximo →','Next →');
  get('output').textContent='';
 }
 function move(n){index=n;reveal=0;draw()}
 get('[data-next]').onclick=()=>move((index+1)%steps().length);
 get('[data-back]').onclick=()=>move(Math.max(0,index-1));
 get('[data-fill]').onclick=()=>{
  if(index===steps().length-1&&reveal<2){reveal++;draw();return}
  prepare(steps()[index][2]);
  get('output').textContent=t('Pressione Enter. Você pode editar antes de executar.','Press Enter. You can edit before running.');
 };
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
  open(step){panel.open=true;move(step)},
  update(state){
   if(lesson!==state.lesson){lesson=state.lesson;panel.open=false;index=reveal=0}
   source='k get pods'+(state.pods.some(p=>!p.gone&&p.ns==='default')?'':' -A');
   label();draw();
  },
  report(line,result,current,all){
   if(!panel.open)return;
   const out=get('output');
   if(result.err){out.textContent=t('Leia o erro abaixo e ajuste o comando.','Read the error below and adjust the command.');return}
   const data=steps();
   if(index===data.length-1){
    out.textContent='';
    if(!/^(k|kubectl) get (pods?|po) /.test(line)||!line.includes('nodeName'))return;
    const correct=(source.endsWith(' -A')?all():current()).map(p=>p.node).filter(n=>n&&n!=='<none>');
    const actual=result.txt.split(/\s+/).map(v=>v.replace(/^"|"$/g,'')).filter(v=>v&&v!=='null');
    out.textContent=correct.length&&correct.join(' ')==actual.join(' ')?
     t('Acertou! Confira a coluna NODE com ','Correct! Check the NODE column with ')+source+' -o wide':
     t('Confira se percorreu a lista inteira e manteve as repetições.','Check that you visited the entire list and kept duplicates.');
   }else if(line===data[index][2]){
    out.textContent=!result.txt?t('Nenhum valor encontrado. Compare com a lista inicial.','No values found. Compare with the original list.'):
     [t('Procure items no início do resultado.','Look for items at the start of the result.'),
      t('A lista tem ','List size · ')+result.txt,
      t('O primeiro nome é ','The first name is ')+result.txt,
      t('Veja um nome por linha.','Notice one name per line.'),
      t('Os nomes agora aparecem na mesma linha.','The names now appear on one line.'),
      t('A fase descreve o Pod. A prontidão é outra informação.','Phase describes the Pod. Readiness is separate.'),
      t('Compare com a lista completa do passo 4.','Compare with the full list from step 4.'),
      t('Compare com o filtro select do passo 7.','Compare with select in step 7.')][index];
   }else if(line.includes('jq ')||line.includes('jsonpath=')){
    out.textContent=result.txt?t('Você mudou o filtro. Compare a saída com a anterior.','You changed the filter. Compare the output with the previous result.'):
     t('Nenhum valor. Confira o nome do campo e a condição.','No values. Check the field name and condition.');
   }
  }
 };
};
