// Local review workspace. No provider receives any data from the app.
(function(root) {
  'use strict';
  const M=root.K8SStudy;
  const t=(pt,en)=>LANG==='pt'?pt:en;
  const names={
    auto:['Automático','Automatic'],newTopic:['Prática nova','New practice'],free:['Escolha livre','Free choice'],
    variation:['Variação após ajuda','Variation after help'],uncertain:['Confirmar sem chute','Check without guessing'],
    guess:['Chute','Guess'],unsure:['Dúvida','Unsure'],sure:['Certeza','Certain'],
    soft:['Soft','Soft'],medium:['Médio','Medium'],hard:['Hard','Hard'],
    conceito:['Conceito','Concept'],pratica:['Prática','Practice'],diagnostico:['Diagnóstico','Diagnosis'],correcao:['Correção','Repair'],
    repeated:['Erro recorrente','Repeated mistake'],miss:['Última resposta incorreta','Last answer incorrect'],
    due:['Revisão pendente','Review due'],assisted:['Com ajuda','With help'],external:['Sugerido pela IA','AI suggestion'],
    retest:['Testar retenção','Check retention'],maintenance:['Manutenção','Maintenance'],completed:['Lição concluída','Completed lesson'],recovered:['Acerto após erro','Correct after mistake'],
    independente:['Acerto independente','Unaided success'],assistido:['Com ajuda','With help'],erro:['Erro','Mistake'],
    diagnostica:['Avaliação diagnóstica','Diagnostic assessment'],reforco:['Reforçar pontos fracos','Target weaknesses'],
    validar:['Validar conhecimento','Validate knowledge'],inteligente:['Revisão inteligente','Smart review'],desafio:['Desafio progressivo','Progressive challenge'],
    revisao:['Revisão guiada','Guided review'],troubleshooting:['Troubleshooting','Troubleshooting'],entrevista:['Entrevista técnica','Technical interview'],
    certificacao:['Treino de certificação','Exam practice'],yaml:['Correção de YAML','YAML repair'],tutor:['Tutor particular','Personal tutor'],
    session:['Estudar com IA','Study with AI'],import:['Importar avaliação','Import feedback'],
    progress:['Evolução','Progress'],backup:['Backup','Backup']
  };
  const label=key=>t(...names[key]);
  const errors={
    invalid:['Dados inválidos ou campos inesperados.','Invalid data or unexpected fields.'],
    schema:['Confira o formato e a versão do JSON.','Check the JSON format and version.'],
    syntax:['Cole apenas o JSON, sem texto ou marcação.','Paste JSON alone, without text or markup.'],
    session:['Sessão pendente não encontrada. Confira o ID, a modalidade e o navegador usado.','Pending session not found. Check the ID, mode and browser.'],
    duplicate:['Esta avaliação já foi importada.','This session has already been imported.'],
    topic:['O tema, a lição ou a dimensão não corresponde à sessão ou ao curso.','The topic, lesson or dimension does not match the session or course.'],
    size:['O arquivo excede o limite de tamanho.','The file exceeds the size limit.'],
    exercise:['Confira o resultado e a evidência de cada exercício.','Check the result and evidence of each exercise.'],
    storage:['Não foi possível salvar neste navegador.','Could not save in this browser.'],
    limit:['Há 50 sessões. Faça um backup e remova uma antes de gerar outra.','You have 50 sessions. Back up and remove one before generating another.'],
    changed:['O progresso mudou. Atualize a prévia antes de continuar.','Progress changed. Refresh the preview before continuing.']
  };
  const message=e=>t(...(errors[e.message]||errors.storage));
  const date=at=>new Date(at).toLocaleDateString(t('pt-BR','en-US'),{day:'2-digit',month:'short',year:'numeric'});
  const button=(id,title,primary=false)=>`<button type="button" id="study-${id}" class="pop ${primary?'go':''}">${title}</button>`;
  const options=(values,title)=>values.map(v=>`<option value="${esc(v)}">${esc(title(v))}</option>`).join('');
  const download=(name,content,type)=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([content],{type}));
    link.download=name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  const totals=r=>['independente','assistido','erro'].map(v=>label(v)+' × '+r.exercicios.filter(x=>x.resultado===v).length).join(' · ');
  const checklist=()=>new Set(Object.entries(root.CERTS).flatMap(([id,c])=>
    c.weights.flatMap(([d])=>c.comp[d].map(([name])=>id+':'+d+':'+name))));
  const id=()=> 'ia-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');

  function mount(host,questions,ensureBank,preset) {
    let topics=M.catalog(L,questions,root.INCIDENTS.cases,LANG);
    const el=sel=>host.querySelector(sel);
    let data,ranked,selected,refreshTutor,tab='session';
    const load=()=>{
      data=M.read(localStorage);
      M.validateBackup(M.backup(data),topics,checklist());
      ranked=M.rank(topics,data,Date.now());
    };
    const safeLast=()=>{ try { const v=localStorage.getItem('k8s-last-step'); return /^[a-z]+-\d+$/.test(v)?v:''; } catch { return ''; } };
    function draw() {
      refreshTutor=null;
      try { load(); } catch(e) { host.textContent=message(e); return; }
      const plan=M.plan(ranked);
      selected=new Set(plan.map(x=>x.id));
      if (preset?.ids.length) {
        const ids=preset.ids.filter(id=>topics.has(id)).slice(0,5);
        if (ids.length) selected=new Set(ids);
      }
      const done=data.done.filter(id=>L.some(l=>!l.x && l.id===id)).length, due=ranked.filter(x=>x.due).length;
      const count=(n,word)=>`<span><strong>${n}</strong> ${word}</span>`;
      // Quem ainda não estudou nada não tem o que revisar: explica como a revisão funciona e aponta o começo.
      const reports=data.external.filter(s=>s.report).length;
      const fresh=!done && !due && !reports && !ranked.length && !location.hash.startsWith('#estudar');
      const last=safeLast(), lesson=last && L.find(l=>l.id===last.replace(/-\d+$/,''));
      const start=fresh?`<section class="study-empty"><h2>${t('Sua revisão começa na primeira lição','Your review starts with your first lesson')}</h2>
        <ol><li>${t('Estude uma lição e responda às perguntas do final.','Study a lesson and answer the questions at the end.')}</li>
        <li>${t('O que você errar volta em 10 minutos. O que acertar volta em 1, 3, 7, 14 e 30 dias.','Missed answers come back in 10 minutes. Correct ones come back in 1, 3, 7, 14 and 30 days.')}</li>
        <li>${t('Passe aqui todo dia. As perguntas pendentes aparecem nesta página.','Stop by every day. Due questions show up on this page.')}</li></ol>
        <div class="study-go"><a class="pop go" href="#${lesson?last:'intro-1'}">${lesson && last!=='intro-1'?t('Continuar: ','Continue: ')+esc(lesson.title):t('Começar a primeira lição','Start the first lesson')} →</a>
        <a class="pop" href="#${U_('practiceHash')}">${t('Praticar com um incidente','Practice on an incident')}</a></div></section>`:'';
      host.innerHTML=start+`<div class="study-stats" ${fresh?'hidden':''}>${count(done,t('lições concluídas','completed lessons'))}
        ${count(due,t('perguntas pendentes','due questions'))}${count(reports,t('avaliações externas','external reports'))}
        ${due?`<a href="#review-questions" id="study-jump">${t('Responder agora','Answer now')} ↓</a>`:''}</div>
        <nav class="study-links"><a href="#mapa">${t('Mapa de conhecimento','Knowledge map')}</a>
        <a href="#consistencia">${t('Consistência','Consistency')}</a>
        <a href="#prontidao">${t('Prontidão','Readiness')}</a>
        <a href="#sim/incident/surprise">${t('Incidente surpresa','Surprise incident')}</a>
        <a href="#sim/incident/timed">${t('Desafio de 15 min','15 min challenge')}</a></nav>
        <section id="training"></section>
        <div class="study-grid"><section class="study-focus">
        <h2>${t('Onde focar hoje','Where to focus today')}</h2>
        <p>${plan.length?t('Ajuste as sugestões ou escolha até cinco temas para a sessão.','Adjust the suggestions or choose up to five topics for your session.'):
          t('Gere um prompt com a aula sugerida ou escolha até cinco temas abaixo. Suas respostas e os incidentes vão orientar as próximas revisões.','Generate a prompt for the suggested lesson or choose up to five topics below. Your answers and incident practice will guide future reviews.')}</p>
        <div id="study-list"></div>
        <select id="study-topic" aria-label="${t('Escolher tema','Choose topic')}"></select>
        <p id="study-note" role="status"></p>
        <div class="study-links"><a href="#sim/incident/01">${t('Praticar incidentes','Practice incidents')} ↗</a>
        <a href="#quiz">${t('Simulados','Practice exams')} ↗</a></div>
        </section><section class="study-tools">
        <div class="study-tabs">${['session','import','progress','backup'].map(k=>`<button type="button" data-study="${k}">${label(k)}</button>`).join('')}</div>
        <div id="study-panel"></div><div id="study-status" role="status"></div></section></div>`;
      if (el('#study-jump')) el('#study-jump').onclick=e=>{
        e.preventDefault();
        const q=document.querySelector('.rv .rqc:not([hidden]):not(.answered) .rqb');
        (q || document.querySelector('.rv-filter [aria-pressed=true]'))?.focus();
      };
      const additional=ranked.filter(x=>x.kind!=='lesson');
      el('#study-topic').innerHTML=`<option value=""></option>
        ${additional.length?`<optgroup label="${t('Seu histórico','Your history')}">${options(additional.map(x=>x.id),key=>topicName(topics.get(key)))}</optgroup>`:''}
        <optgroup label="${t('Lições','Lessons')}">${options(L.map(l=>'lesson:'+l.id),k=>topics.get(k).title)}</optgroup>`;
      el('#study-topic').onchange=()=>{
        const key=el('#study-topic').value;
        if (!key) return;
        el('#study-topic').value='';
        selected.add(key);
        showList();
      };
      host.querySelectorAll('[data-study]').forEach(b=>b.onclick=()=>{tab=b.dataset.study;showTab();});
      showList();showTab();
      root.K8STraining.mount(el('#training'),topics,data,ranked,ids=>{
        selected=new Set(ids);tab='session';showList();showTab();
        el('#study-mode').value='reforco';
        el('#study-mode').focus();
      });
    }
    function topicName(x) { return x.title+' · '+label(x.dimension)+(x.kind==='question'?' · '+x.detail.slice(0,55):''); }
    function choices() {
      return Array.from(selected,key=>ranked.find(x=>x.id===key)||topics.get(key));
    }
    function sessionTopics() {
      if (selected.size) return choices();
      const lesson=data.done.at(-1) || 'intro';
      return [topics.get('lesson:'+lesson)];
    }
    function showScope() {
      const scope=el('#study-scope');
      if (!scope) return;
      scope.textContent=selected.size
        ? t(`Temas selecionados · ${selected.size}`,`Selected topics · ${selected.size}`)
        : t('Aula sugerida · ','Suggested lesson · ')+sessionTopics()[0].title;
    }
    function reason(x) {
      const text=x.reason?label(x.reason):t('Escolha livre','Free choice');
      return x.misses?text+' · '+t('Erros','Mistakes')+' × '+x.misses:text;
    }
    function actionText(x) {
      if (x.kind!=='lab') return x.detail;
      const action={
        pratica:t('Compare duas evidências no terminal antes de pedir uma dica.','Compare two pieces of evidence in the terminal before asking for a hint.'),
        diagnostico:t('Identifique a causa e cite a saída que confirma sua hipótese.','Identify the cause and cite the output supporting your hypothesis.'),
        correcao:t('Escolha uma mudança e comprove a recuperação com uma nova consulta.','Choose a change and verify recovery with a fresh query.')
      };
      return action[x.dimension];
    }
    function showList() {
      el('#study-list').innerHTML=choices().map((x,i)=>`<article class="study-topic">
        <div class="study-row"><small data-reason="${x.reason||''}">${esc(reason(x))}</small>
        <button type="button" data-remove="${i}" aria-label="${t('Remover','Remove')} ${esc(x.title)}">×</button></div>
        <h3>${esc(x.title)}</h3><p>${esc(actionText(x))}</p>
        <div class="study-row"><span>${label(x.dimension)}</span>
        <a href="#${x.link}">${x.kind==='lab'?t('Praticar','Practice'):t('Rever lição','Review lesson')} →</a></div>
        </article>`).join('');
      const picker=el('#study-topic');
      picker.options[0].textContent=selected.size?t('Adicionar outro tema','Add another topic'):t('Escolher tema','Choose a topic');
      for (const option of picker.options) option.disabled=selected.has(option.value);
      picker.disabled=selected.size>=5;
      el('#study-note').textContent=picker.disabled?t('Remova um tema para escolher outro.','Remove a topic to choose another.'):'';
      showScope();refreshTutor?.();
      host.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
        selected.delete([...selected][+b.dataset.remove]);showList();el('#study-topic').focus();
      });
      if (el('#study-output')) el('#study-output').innerHTML='';
    }
    const status=msg=>{el('#study-status').textContent=msg;};
    function bind(key,fn) {
      el('#study-'+key).onclick=async()=>{
        status('');
        try { await fn(); } catch(e) { status(message(e)); }
      };
    }
    function showTab() {
      host.querySelectorAll('[data-study]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.study===tab)));
      status('');
      const panel=el('#study-panel');
      refreshTutor=null;
      ({session,import:()=>importBox(false),progress,backup:()=>importBox(true)})[tab](panel);
    }
    function session(panel) {
      panel.innerHTML=`<h2>${t('Preparar sessão','Prepare a session')}</h2>
        <p>${t('Ao gerar, o prompt será copiado. Confira o texto e escolha onde estudar.','Generating a prompt copies it. Review the text and choose where to study.')}</p>
        <div class="study-fields"><label>${t('Modalidade','Mode')}<select id="study-mode">${options(M.modes,label)}</select></label>
        <label>${t('Duração','Duration')}<select id="study-time">${options(M.times,v=>v+' min')}</select></label></div>
        <label>${t('Nível de estudo','Study level')}<select id="study-level">${options([...M.levels,'auto'],label)}</select></label>
        <small id="level-advice"></small>
        <label class="study-check"><input type="checkbox" id="memory-toggle"> ${t('Incluir memória do tutor','Include tutor memory')}</label>
        <label id="memory-editor" hidden>${t('Resumo para compartilhar','Summary to share')}<textarea id="memory-text" rows="8" maxlength="4800"></textarea></label>
        <p id="study-scope" aria-live="polite"></p>
        ${button('generate',t('Gerar prompt','Generate prompt'),true)}
        <div id="study-output"></div>
        <p class="study-tip">${t('Ao terminar, cole o JSON da IA em “Importar avaliação”. Apenas você decide o que enviar.','When finished, paste the AI’s JSON into “Import feedback”. You decide what to share.')}</p>`;
      if (M.modes.includes(preset?.mode)) el('#study-mode').value=preset.mode;
      preset=null;
      el('#study-time').value='15';
      const level=el('#study-level');
      const saved=localStorage.getItem('k8s-study-level');
      let baseline=M.levels.includes(saved)?saved:'medium';
      level.value=localStorage.getItem('k8s-study-auto')==='1'?'auto':baseline;
      const toggle=el('#memory-toggle'),editor=el('#memory-text');
      const clear=()=>{el('#study-output').innerHTML='';};
      let advice;
      refreshTutor=()=>{
        const scope=sessionTopics();
        advice=root.K8STraining.advice(scope,topics,data,baseline);
        el('#level-advice').textContent=advice.map((a,i)=>
          (advice.length>1?scope[i].title+' · ':'')+t('Sugestão','Suggestion')+' · '+label(a.level)+' · '+a.reason).join(' / ');
        if (toggle.checked && editor.value!==editor.defaultValue) {
          toggle.checked=false;
          el('#memory-editor').hidden=true;
          status(t('A seleção mudou. Revise o novo resumo antes de incluí-lo.','Selection changed. Review the new summary before including it.'));
        }
        editor.value=editor.defaultValue=advice.map(a=>a.summary).join('\n\n');
      };
      refreshTutor();
      toggle.onchange=()=>{el('#memory-editor').hidden=!toggle.checked;clear();};
      editor.oninput=clear;
      level.addEventListener('change',()=>{
        if (level.value!=='auto') baseline=level.value;
        refreshTutor();
        try {
          localStorage.setItem('k8s-study-level',baseline);
          localStorage.setItem('k8s-study-auto',level.value==='auto'?'1':'0');
        } catch { status(message(new Error('storage'))); }
      });
      showScope();
      for (const select of panel.querySelectorAll('select')) select.onchange=()=>{el('#study-output').innerHTML='';};
      bind('generate',()=>{
        const scope=sessionTopics();
        const automatic=level.value==='auto';
        const s={id:id(),level:automatic?advice[0].level:level.value,mode:el('#study-mode').value,minutes:+el('#study-time').value,ids:scope.map(x=>x.id),
          created:Date.now(),received:null,report:null};
        const content=M.prompt(s,scope.map((x,i)=>({
          id:x.id,les:x.les,dimension:x.dimension,title:x.title,detail:actionText(x),
          trainingLevel:automatic?advice[i].level:undefined
        })),LANG,toggle.checked?editor.value.trim():'');
        const fresh=M.read(localStorage);
        M.save(localStorage,[...fresh.external,s],topics);
        data.external=[...fresh.external,s];
        showPrompt(s,content);
      });
    }
    function showPrompt(s,content) {
      const output=el('#study-output');
      const provider=(key,name,icon)=>button(key,
        `<img src="assets/vendor/lobe-icons/${icon}.svg" alt="" width="21" height="21"><span>${t('Enviar ao','Send to')} ${name}</span>`);
      output.innerHTML=`<div class="study-preview-head">
          <label for="study-prompt">${t('Prévia editável','Editable preview')}</label>
          <div>${button('copy',t('Copiar','Copy'))}${button('download',t('Baixar TXT','Save TXT'))}</div>
        </div>
        <textarea id="study-prompt" rows="7" spellcheck="false"></textarea>
        <p id="study-feedback" role="status"></p>
        <div class="study-share">
          ${provider('chatgpt','ChatGPT','openai')}
          ${provider('claude','Claude','claude')}
        </div>`;
      const area=el('#study-prompt'),feedback=el('#study-feedback');
      area.value=content;
      let revision=0;
      function hint(text,base,name) {
        feedback.textContent=text;
        if (base) {
          const link=document.createElement('a');
          link.href=base;
          link.target='_blank';
          link.rel='noopener noreferrer';
          link.textContent=t('Abrir ','Open ')+name;
          feedback.append(' ',link);
        }
      }
      async function copy(text,base,name) {
        const current=++revision;
        let copied=false;
        try { await navigator.clipboard.writeText(text); copied=true; } catch { /* Manual copy below. */ }
        if (!area.isConnected || current!==revision || area.value!==text) return false;
        if (copied) {
          hint(base?t('Prompt copiado. Cole na conversa.','Prompt copied. Paste it into the chat.'):
            t('Prompt copiado. Se a conversa abrir vazia, cole o texto.','Prompt copied. If the chat opens empty, paste it.'),base,name);
        } else {
          area.select();
          area.scrollTop=0;
          hint(t('Cópia automática bloqueada. Copie o texto selecionado manualmente.','Automatic copy blocked. Copy the selected text manually.'),base,name);
        }
        return copied;
      }
      function share(name) {
        return window.K8SShareAI(name,area,copy,t,()=>{
          const fresh=M.read(localStorage).external.find(item=>item.id===s.id);
          if (!fresh || fresh.report || fresh.mode!==s.mode || JSON.stringify(fresh.ids)!==JSON.stringify(s.ids))
            throw new Error('session');
        });
      }
      area.oninput=()=>{
        revision++;
        const empty=!area.value.trim();
        output.querySelectorAll('button').forEach(b=>b.disabled=empty);
        hint(empty?t('Digite um prompt para continuar.','Enter a prompt to continue.'):
          t('Você vai compartilhar o texto editado.','You will share the edited text.'));
      };
      bind('chatgpt',()=>share('ChatGPT'));
      bind('claude',()=>share('Claude'));
      bind('copy',()=>copy(area.value));
      bind('download',()=>download(s.id+'.txt',area.value,'text/plain'));
      area.setSelectionRange(0,0);
      if (!matchMedia('(pointer: coarse)').matches) area.focus();
      area.scrollTop=0;
      copy(content);
    }
    function reportView(report) {
      return `<b>${totals(report)}</b>`+report.exercicios.map(e=>
        `<p><strong>${esc(topics.get(e.competencia).title)} · ${label(e.dimensao)} · ${label(e.resultado)}</strong><br>${esc(e.evidencia)}</p>`).join('')+
        report.recomendacoes.map(v=>`<p>→ ${esc(v)}</p>`).join('');
    }
    function breakdown(logs) {
      return ['conceito','pratica','diagnostico','correcao'].map(dim=>{
        const sample=logs.filter(r=>topics.get(r.id).dimension===dim).slice(0,20);
        if(!sample.length) return '';
        const right=sample.filter(e=>e.result==='independente').length;
        const helped=sample.filter(e=>e.result==='assistido').length;
        return `<div class="study-rate"><strong>${label(dim)}</strong><span>${right}/${sample.length}</span>
          <meter min="0" max="${sample.length}" value="${right}" aria-label="${label(dim)}"></meter>
          <small>${label('assistido')} × ${helped} · ${label('erro')} × ${sample.length-right-helped}</small></div>`;
      }).join('');
    }
    function performanceSummary() {
      const groups=[
        [t('Revisar agora','Review now'),x=>x.score>=40],
        [t('Pontos fortes','Strengths'),x=>x.memory.strong],
        [t('Em consolidação','Building consistency'),x=>x.latest],
        [t('Só avaliação externa','External feedback only'),x=>x.report]
      ];
      const buckets=groups.map(()=>[]);
      for (const x of ranked) {
        const index=groups.findIndex(([,matches])=>matches(x));
        if (index>=0) buckets[index].push(x);
      }
      if (!buckets.some(list=>list.length)) return '';
      return `<h2>${t('Meu desempenho','My performance')}</h2>
        <p>${t('Um ponto forte exige 3 acertos locais seguidos sem ajuda, separados por pelo menos 24 h, ao longo de 7 dias ou mais. Após 2 erros ou ajudas nas últimas 10 tentativas, são 4 acertos.','A strength takes 3 consecutive unaided local successes at least 24 hours apart over at least 7 days. After 2 mistakes or hints in the last 10 attempts, it takes 4.')}</p>
        ${buckets.map((list,i)=>list.length?`<details ${i===0?'open':''}><summary>${groups[i][0]} · ${list.length}</summary>
          <div class="study-log">${list.map(x=>{
            const m=x.memory;
            const next=data.cards[x.id]?.due??m.next;
            return `<div><a href="#${x.link}">${esc(topicName(x))}</a><br>
              ${i===0?esc(reason(x))+'<br>':''}
              ${x.latest?`<small>${t('Acertos espaçados','Spaced successes')} · ${m.spaced}/${m.required}
              ${next && i!==0?' · '+t('Rever em ','Review on ')+date(next):''}</small>`:''}
              ${x.report?`<small> · ${t('IA','AI')} · ${label(x.report.result)}</small>`:''}
              <button type="button" data-practice="${esc(x.id)}">${t('Praticar com IA','Practice with AI')}</button></div>`;
          }).join('')}</div></details>`:'').join('')}`;
    }
    function progress(panel) {
      const logs=[...data.events].reverse();
      const reports=[...data.external].reverse();
      panel.innerHTML=`${performanceSummary()}<h2>${t('Resultados locais','Local results')}</h2>
        ${logs.length?`<p>${t('Acertos sem ajuda nas últimas 20 tentativas de cada dimensão.','Unaided successes in the most recent 20 attempts per dimension.')}</p>${breakdown(logs)}`:''}
        <p>${t('Últimas 20 respostas e ações. Os registros começam nesta versão.','Latest 20 answers and actions. History starts with this version.')}</p>
        ${logs.length?`<div class="study-log">${logs.slice(0,20).map(e=>{
          const x=topics.get(e.id);
          return `<div><small>${date(e.at)} · ${label(x.dimension)}</small><br><a href="#${x.link}">${esc(x.title)}</a> · ${label(e.result)}</div>`;
        }).join('')}</div>`:t('Sem registros recentes.','No recent entries.')}
        <h3>${t('Sessões externas','External sessions')} · ${reports.length}/50</h3>
        <p>${t('Avaliações da IA não verificadas. Não alteram notas nem prazos.','Unverified AI reports. Scores and due dates stay unchanged.')}</p>
        ${reports.map(s=>`<details><summary>${date(s.created)} · ${label(s.mode)}${s.level?' · '+label(s.level):''} · ${s.report?t('Recebida','Imported'):t('Pendente','Pending')}</summary>
          <small>${s.id}</small><p>${s.ids.map(key=>esc(topics.get(key).title)).join(' · ')}</p>
          ${s.report?reportView(s.report):''}<button type="button" data-delete="${s.id}">${t('Excluir sessão','Delete session')}</button></details>`).join('')}`;
      panel.querySelectorAll('[data-practice]').forEach(b=>b.onclick=()=>{
        selected=new Set([b.dataset.practice]);
        tab='session';
        showList();showTab();
        el('#study-generate').focus();
      });
      panel.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{
        if (!confirm(t('Excluir esta sessão e sua avaliação local?','Delete this session and its local report?'))) return;
        try {
          const fresh=M.read(localStorage);
          M.save(localStorage,fresh.external.filter(s=>s.id!==b.dataset.delete),topics);
          draw();
        } catch(e) { status(message(e)); }
      });
    }
    function importBox(isBackup) {
      if (isBackup) root.K8SActivity?.pause(root.K8SActivity.paused());
      const panel=el('#study-panel');
      const help=isBackup?t('Inclui lições, checklist, melhores notas, cartões, histórico, sessões externas, treino, notas pessoais, metas e atividade diária. Provas em andamento ficam de fora. Guarde o arquivo em local privado.',
        'Includes completed lessons, checklists, best scores, cards, history, external sessions, training, notes, goals and daily activity. Active exams stay on this device. Keep the file private.'):
        t('Cole o JSON de uma sessão criada neste navegador. A avaliação externa não altera notas nem datas de revisão.',
          'Paste JSON from a session created in this browser. External feedback leaves scores and due dates unchanged.');
      panel.innerHTML=`<h2>${label(tab)}</h2><p>${help}</p>
        ${isBackup?button('export',t('Baixar backup','Download backup')):''}
        <label>${t('Ler arquivo JSON','Read JSON file')}<input id="study-file" type="file" accept=".json,application/json"></label>
        <label>${t('Ou cole o JSON','Or paste JSON')}<textarea id="study-json" rows="5" spellcheck="false"></textarea></label>
        ${button('preview',t('Conferir dados','Preview data'),true)}
        <div id="study-preview-body"></div>
        ${isBackup?`<details><summary>${t('Recomeçar o curso','Restart the course')}</summary>
          <p>${t('Baixe um backup antes de continuar. Favoritos e último passo ficam apenas neste navegador.','Download a backup before continuing. Bookmarks and the last step stay in this browser only.')}</p>
          ${button('reset-lessons',t('Zerar progresso das lições','Reset lesson progress'))}</details>`:''}`;
      if(isBackup) el('#study-reset-lessons').onclick=()=>{
        if(!root.confirm(t('Apagar lições concluídas, checklists e último passo neste navegador? Favoritos, notas, respostas e revisões serão mantidos.',
          'Clear completed lessons, checklists and the last step in this browser? Bookmarks, notes, answers and reviews will be kept.')))return;
        try{
          for(const key of ['k8s-done','k8s-chk','k8s-last-step']) localStorage.removeItem(key);
          location.reload();
        }catch{status(message(new Error('storage')))}
      };
      const area=el('#study-json'),preview=el('#study-preview-body');
      const clear=()=>{preview.innerHTML='';status('');};
      area.oninput=clear;
      el('#study-file').onchange=async e=>{
        const file=e.target.files[0];clear();area.value='';
        if (!file) return;
        try {
          if (file.size>(isBackup?4000000:96000)) throw new Error('size');
          const raw=await file.text();
          if(e.target.files[0]===file){clear();area.value=raw;}
        } catch(err) {status(message(err));}
      };
      if (isBackup) bind('export',()=>{
        const raw=M.backup(M.read(localStorage));
        M.validateBackup(raw,topics,checklist());
        download('kubernetes-visual.json',raw,'application/json');
      });
      bind('preview',async()=>{
        clear();
        const raw=area.value, before=M.read(localStorage);
        let body;
        if (isBackup) {
          if (!root.K8SQUIZ) {
            const all=await ensureBank();
            if (!area.isConnected || raw!==area.value) return;
            topics=M.catalog(L,all,root.INCIDENTS.cases,LANG);
          }
          const d=M.validateBackup(raw,topics,checklist());
          body=`<b>${t('Substituir o progresso deste navegador?','Replace progress on this browser?')}</b>
            <p>${t('Lições','Lessons')} · ${before.done.length} → ${d.done.length}<br>
            ${t('Cartões','Cards')} · ${Object.keys(before.cards).length} → ${Object.keys(d.cards).length}<br>
            ${t('Registros','Events')} · ${before.events.length} → ${d.events.length}<br>
            ${t('Sessões','Sessions')} · ${before.external.length} → ${d.external.length}<br>
            ${t('Notas pessoais','Personal notes')} · ${Object.keys(before.training.notes||{}).length} → ${Object.keys(d.training.notes||{}).length}</p>`;
        } else {
          const report=M.preview(raw,before.external,topics);
          body=`<h3>${t('Avaliação externa não verificada','Unverified external feedback')}</h3>${reportView(report)}`;
        }
        preview.innerHTML=body+button('confirm',isBackup?t('Substituir progresso','Replace progress'):t('Salvar avaliação','Save feedback'),true);
        bind('confirm',()=>{
          if(raw!==area.value || JSON.stringify(before)!==JSON.stringify(M.read(localStorage))) {
            clear();throw new Error('changed');
          }
          if (isBackup) {
            M.restore(raw,localStorage,topics,checklist());
            location.reload();
          } else {
            M.accept(raw,localStorage,topics,Date.now());
            tab='progress';draw();status(t('Avaliação salva neste navegador.','Feedback saved on this browser.'));
          }
        });
      });
    }
    draw();
    if (root.K8SEvidence.failed && el('#study-note')) el('#study-note').textContent=t('Alguns resultados não puderam ser salvos.','Some results could not be saved.');
    return ()=>{
      const current=el('#study-panel');
      if (!current || !host.isConnected) return;
      // Keep an in-progress draft intact while answering due cards.
      if (el('#study-prompt') || el('#study-json')?.value || el('#memory-toggle')?.checked ||
        [...host.querySelectorAll('.book-entry textarea')].some(area=>area.value!==area.defaultValue)) {
        el('#study-note').textContent=t('Reabra a revisão para atualizar as sugestões após terminar o rascunho.','Reopen Review after finishing your draft to refresh suggestions.');
      } else draw();
    };
  }
  function studyNotice(){
    return `<p class="pf-notice"><strong>${t('Apoio ao estudo','Study guide')}</strong> ${t(
      'Este material gratuito ajuda você a planejar revisões e reter o que aprendeu. Os indicadores são estimativas baseadas na prática registrada aqui. Eles não medem todo o seu conhecimento nem preveem ou garantem aprovação em provas ou certificações.',
      'This free resource helps you plan reviews and retain what you learn. Indicators are estimates based on practice recorded here. They cannot measure everything you know or predict or guarantee that you will pass an exam or earn a certification.'
    )}</p>`;
  }
  root.K8SStudyUI={mount,checklist,label,studyNotice};
})(window);
