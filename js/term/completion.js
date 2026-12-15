// Both terminals use this vocabulary. Never execute a command to generate a suggestion.
(function(){
  const aliases={po:'pods',pod:'pods',svc:'services',service:'services',no:'nodes',node:'nodes',
    deploy:'deployments',deployment:'deployments',cm:'configmaps',ev:'events',ing:'ingress',
    netpol:'networkpolicies',sc:'storageclasses',role:'roles',endpointslice:'endpointslices'};
  const shell=/^(systemctl|crictl|journalctl|curl) /;
  const prefix=q=>shell.test(q)?q:'kubectl '+q;
  const authVerbs=['get','list','watch','create','update','patch','delete','deletecollection'];
  const authResources=['pods','deployments','services','configmaps','secrets','jobs','roles','rolebindings'];
  function commands(s){
    const lab=s.lesson==='incident';
    const rows=s.scenario?.rows||[];
    const list=rows.flatMap(([queries])=>queries);
    const podNames=s.pods.filter(p=>!p.gone).map(p=>p.name);
    if(!lab||s.id!=='10'||s.revision){
      list.push('get pods','get pods -o wide','get pods --show-labels','get pods -A',
        'get nodes','get events','get services','get services -o wide','get endpointslices','get all');
      for(const p of podNames){
        list.push('get pods '+p,'describe pods '+p,'logs '+p,'logs '+p+' --previous');
        if(lab)list.push('get pods '+p+' -o yaml','exec '+p+' -- curl http://web');
        else list.push('exec '+p+' -- env');
      }
      for(const svc of s.svcs){
        list.push('describe services '+svc.name,'get services '+svc.name+' -o wide',
          'get endpointslices -l kubernetes.io/service-name='+svc.name);
        if(lab)list.push('get services '+svc.name+' -o yaml');
      }
      if(lab)list.push('logs -l app=web','describe endpointslices','get pods -l app=web','get pods -o yaml','get pods -o name','get services -o yaml');
    }
    if(!lab){
      for(const kind of ['deployments','replicasets','pvc','configmaps','secrets','networkpolicies','namespaces','ingress','jobs','daemonsets'])list.push('get '+kind);
      for(const d of Object.keys(s.deps))list.push('describe deployments '+d,'rollout status deployment/'+d);
      for(const n of s.nodes)list.push('describe nodes '+n.name);
      list.push('version','top pods','top nodes','auth can-i list pods','get pods -n kube-system');
    }
    const vocabulary=list.map(prefix);
    if(!lab)vocabulary.push('vim','vi','jq','help jq','help jsonpath','kubectl explain pod.status.phase','kubectl explain pod.spec.containers','kubectl explain deployment.spec.replicas');
    if(s.lesson==='pods')vocabulary.push('help pods');
    vocabulary.push('diff -u','diff -q','sort','uniq','wc -l');
    if(!lab&&s.so?.chips){
      // Lesson suggestions already include the executable. Skip unresolved scene tokens.
      vocabulary.push(...s.so.chips.filter(c=>!c.includes('$')));
    }
    return [...new Set(vocabulary)].sort();
  }

  function suggestions(text,s){
    if(!s||!text.trim()||text.includes('|'))return [];
    const parts=text.trimStart().split(/\s+/);
    const fragment=parts.pop();
    const tokens=parts.slice();
    const nsIndex=tokens.findIndex(word=>word==='-n'||word==='--namespace');
    const namespaces=['default','kube-system',...s.pods.map(p=>p.ns).filter(Boolean)];
    if(s.lesson==='rbac')namespaces.push('loja','financeiro');
    if(nsIndex>=0&&nsIndex===tokens.length-1)
      return [...new Set(namespaces)].filter(ns=>ns.startsWith(fragment)&&ns!==fragment);
    if(fragment.startsWith('--namespace=')&&['k','kubectl'].includes(parts[0]))
      return [...new Set(namespaces)].map(ns=>'--namespace='+ns).filter(v=>v.startsWith(fragment)&&v!==fragment);
    const inline=tokens.findIndex(word=>word.startsWith('--namespace='));
    const namespace=nsIndex>=0?tokens.splice(nsIndex,2)[1]:inline>=0?tokens.splice(inline,1)[0].slice(12):null;
    const normalized=tokens.map((word,i)=>i===0&&word==='k'?'kubectl':i===2&&['get','describe','top'].includes(parts[1])?aliases[word]||word:word);
    if(s.lesson!=='incident'&&normalized[0]==='kubectl'&&normalized[1]==='create'&&normalized[2]==='role'&&normalized[3]){
      const fields={'--verb=':authVerbs,'--resource=':authResources};
      for(const [key,values] of Object.entries(fields)){
        if(!fragment.startsWith(key))continue;
        const used=fragment.slice(key.length).split(',');
        const part=used.pop();
        const prefix=fragment.slice(0,fragment.length-part.length);
        return values.filter(v=>v.startsWith(part)&&!used.includes(v)&&v!==part).map(v=>prefix+v);
      }
      return Object.keys(fields).filter(key=>key.startsWith(fragment)&&!normalized.some(t=>t.startsWith(key)));
    }
    // Complete the query independently of which actions the current user may perform.
    if(s.lesson!=='incident'&&normalized.slice(0,3).join(' ')==='kubectl auth can-i'){
      const matches=items=>items.filter(item=>item.startsWith(fragment)&&item!==fragment);
      const args=normalized.slice(3);
      const as=args.indexOf('--as');
      if(as>=0&&as===args.length-1)return matches(s.lesson==='rbac'?['ana']:[]);
      if(as>=0)args.splice(as,2);
      const position=args.filter(arg=>!arg.startsWith('--as=')).length;
      if(!position)return matches(authVerbs);
      if(position===1)return matches(authResources);
      const flags=namespace?[]:['-n','--namespace'];
      if(s.lesson==='rbac'&&as<0&&!args.some(a=>a.startsWith('--as=')))flags.push('--as','--as=ana');
      if(['pods','pod','po'].includes(args[1])&&!args.some(a=>a.startsWith('--subresource=')))flags.push('--subresource=log');
      return matches(flags);
    }
    const options=new Set();
    if(s.lesson!=='incident'&&normalized[0]==='kubectl'){
      const [,verb,kind]=normalized;
      const suggest=items=>items.forEach(v=>{if(v.startsWith(fragment)&&v!==fragment)options.add(v);});
      if(normalized.length===1)suggest(['create','patch','set','rollout','scale']);
      if(normalized.length===2){
        if(verb==='create')suggest(['role','deployment','namespace','job','cronjob','configmap','serviceaccount']);
        if(verb==='rollout')suggest(['status','history','undo']);
        if(verb==='set')suggest(['image']);
        if(verb==='patch')suggest(['deployment','service']);
      }
      const deployments=Object.values(s.deps).filter(d=>(d.ns||'default')===(namespace||'default')).map(d=>d.name);
      if((['scale','patch'].includes(verb)&&normalized.length===2)||
         (['set','rollout'].includes(verb)&&normalized.length===3))suggest(deployments.map(name=>'deployment/'+name));
      if(['get','describe','patch','scale'].includes(verb)&&normalized.length===3&&
        (aliases[kind]||kind)==='deployments')suggest(deployments);
      const last=normalized.at(-1);
      if(verb==='get'&&['-o','--output'].includes(last))suggest(['wide','yaml',...(['pods','deployments'].includes(aliases[kind]||kind)?['json','jsonpath=']:[])]);
      if(verb==='create'&&['deployment','deploy'].includes(kind)&&normalized.length>=4)suggest(['--image=','--replicas=']);
      if(verb==='scale'&&kind)suggest(['--replicas=']);
      if(s.editableApi&&(!namespace||namespace==='default')){
        if(normalized.length===1)suggest(['apply','edit']);
        if(verb==='edit'&&normalized.length===2)suggest(['deploy/api','deployment/api','deployment']);
        if(verb==='edit'&&normalized.length===3&&(aliases[kind]||kind)==='deployments')suggest(['api']);
        if(verb==='apply'&&normalized.length===2)suggest(['-f']);
        if(['rollout','set'].includes(verb)&&normalized.length===4&&(aliases[last]||last)==='deployments')suggest(deployments);
        if(/^(?:deploy|deployments?)(?:\/| )api$/.test(normalized.slice(3).join(' '))){
          if(verb==='set'&&kind==='image')suggest(['api=']);
          if(verb==='rollout'&&kind==='undo')suggest(['--to-revision=']);
        }
        if(verb==='patch'&&/^(?:deploy|deployments?)(?:\/| )api$/.test(normalized.slice(2).join(' ')))suggest(['-p','--type=merge']);
      }
      if(verb==='get'&&kind==='pods'&&fragment.startsWith('-'))suggest(['--no-headers','--show-labels','--watch','--output=wide','--output=yaml']);
    }
    for(const command of commands(s)){
      const words=command.split(' ');
      if(namespace){
        const at=words.indexOf('-n');
        if((at>=0?words[at+1]:'default')!==namespace)continue;
        if(at>=0)words.splice(at,2);
      }
      if(!normalized.every((token,i)=>words[i]===token))continue;
      const next=words[normalized.length];
      if(next?.startsWith(fragment)&&next!==fragment)options.add(next);
    }
    if(!namespace&&fragment.startsWith('-')&&parts[0]?.match(/^(kubectl|k)$/)){
      for(const flag of ['-n','--namespace'])if(flag.startsWith(fragment)&&flag!==fragment)options.add(flag);
    }
    return [...options].filter(v=>!v.startsWith('-')||!normalized.some(word=>word.split('=')[0]===v.split('=')[0]));
  }

  function bind(input,read,files){
    const menu=document.createElement('div');
    menu.id=(input.id||'lesson')+'-options';
    menu.className='kubelist';
    menu.setAttribute('role','listbox');
    input.parentNode.after(menu);
    input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-controls',menu.id);
    let options=[],index=-1;
    function close(){
      menu.hidden=true;index=-1;
      input.setAttribute('aria-expanded','false');
      input.removeAttribute('aria-activedescendant');
    }
    let start,end,cursor;
    function accept(i){
      const value=options[i];
      const space=value.endsWith('=')||value.endsWith('/')||/\s/.test(input.value[end]||'')?'':' ';
      input.setRangeText(value+space,start,end,'end');
      close();input.focus();
    }
    function show(){
      close();
      if(input.selectionStart!==input.selectionEnd)return;
      cursor=input.selectionStart;
      const text=input.value.slice(0,cursor);
      const segment=text.split('|').at(-1).trimStart();
      const fragment=text.match(/[^\s|<>]*$/)[0];
      start=text.length-fragment.length;
      end=text.length+input.value.slice(text.length).match(/^[^\s|<>]*/)[0].length;
      const quoted=/(?:^|[\s<>])(?:"([^"\\]*)|'([^']*))$/.exec(text);
      if(files&&quoted&&(/^(?:vi|vim|cd|ls|cp|mv|rm|touch|cat|tac|more|less|head|tail|tee|diff|sort|uniq|wc)\s/.test(segment)||
        /(?:>>?|<|apply (?:-f|--filename))\s*$/.test(text.slice(0,cursor-(quoted[1]??quoted[2]).length-1)))){
        const quote=quoted[1]!=null?'"':"'",part=quoted[1]??quoted[2];
        start=cursor-part.length-1;
        const closing=input.value.indexOf(quote,cursor);
        end=closing<0?cursor:closing+1;
        options=files(part).filter(name=>name.startsWith(part)&&name!==part&&!name.includes(quote)&&
          (!segment.startsWith('cd ')||name.endsWith('/'))).map(name=>quote+name+(name.endsWith('/')?'':quote));
      }else if(files&&(/^(?:k|kubectl) apply (?:-f|--filename) \S*$/.test(segment)||/(?:>>?|<)\s*[^\s|<>]*$/.test(text)||/^(?:vi|vim|cd|ls|cp|mv|rm|touch|cat|tac|more|less|head|tail|tee|diff|sort|uniq|wc)\s/.test(segment))){
        options=files(fragment).filter(name=>name.startsWith(fragment)&&name!==fragment&&(!segment.startsWith('cd ')||name.endsWith('/'))).map(name=>name.replace(/([\\\s"'|<>;&])/g,'\\$1'));
      }else if(files&&text.includes('|')&&!segment.includes(' ')){
        options=window.K8SPracticeShell.filters.filter(cmd=>(cmd!=='jq'||read().lesson!=='incident')&&cmd.startsWith(segment)&&cmd!==segment);
      }else options=suggestions(text,read());
      if(!options.length)return;
      menu.replaceChildren();
      options.forEach((word,i)=>{
        const item=document.createElement('button');
        item.type='button';item.tabIndex=-1;item.textContent=word;
        item.id=menu.id+'-'+i;
        item.setAttribute('role','option');
        item.onmousedown=e=>e.preventDefault();
        item.onclick=()=>accept(i);
        menu.append(item);
      });
      menu.hidden=false;input.setAttribute('aria-expanded','true');
    }
    input.addEventListener('input',show);
    input.addEventListener('blur',close);
    input.addEventListener('click',close);
    input.addEventListener('keydown',e=>{
      if(e.isComposing||e.shiftKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='Tab'&&(menu.hidden||cursor!==input.selectionStart||cursor!==input.selectionEnd))show();
      if(menu.hidden)return;
      if(e.key==='Escape')close();
      else if(e.key==='Tab'||e.key==='Enter'&&index>=0)accept(Math.max(index,0));
      else if(['ArrowDown','ArrowUp'].includes(e.key)){
        index=index<0?(e.key==='ArrowDown'?0:options.length-1):(index+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;
        Array.from(menu.children).forEach((el,i)=>el.setAttribute('aria-selected',String(i===index)));
        const current=menu.children[index];
        input.setAttribute('aria-activedescendant',current.id);
        current.scrollIntoView({block:'nearest'});
      }else{
        if(e.key==='Enter'||e.key==='ArrowLeft'||e.key==='Home')close();
        return;
      }
      e.preventDefault();e.stopImmediatePropagation();
    },true);
    close();
    return close;
  }
  window.K8SCOMPLETE={commands,suggestions,bind};
})();
