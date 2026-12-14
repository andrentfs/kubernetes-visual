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
    const namespace=nsIndex>=0?tokens.splice(nsIndex,2)[1]:null;
    const normalized=tokens.map((word,i)=>i===0&&word==='k'?'kubectl':i===2&&['get','describe','top'].includes(parts[1])?aliases[word]||word:word);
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
      return matches(flags);
    }
    const options=new Set();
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
    if(fragment.startsWith('-')&&parts[0]?.match(/^(kubectl|k)$/)){
      for(const flag of ['-n','--namespace'])if(flag.startsWith(fragment)&&flag!==fragment)options.add(flag);
    }
    return [...options];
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
    function accept(i){
      const start=input.value.search(files?/[^\s|]*$/:/\S*$/);
      input.setRangeText(options[i]+' ',start,input.value.length,'end');
      close();input.focus();
    }
    function show(){
      close();
      if(input.selectionStart!==input.value.length)return;
      const text=input.value;
      const segment=text.split('|').at(-1).trimStart();
      const fragment=text.match(/\S*$/)[0];
      if(files&&(/(?:^|\s)(?:>>?|<)\s+\S*$/.test(text)||/^(?:cat|tac|more|less|head|tail|tee)\s/.test(segment))){
        options=files().filter(name=>name.startsWith(fragment)&&name!==fragment).map(name=>name.replaceAll(' ','\\ '));
      }else if(files&&text.includes('|')&&!segment.includes(' ')){
        options=window.K8SPracticeShell.filters.filter(cmd=>cmd.startsWith(segment)&&cmd!==segment);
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
    input.addEventListener('keydown',e=>{
      if(e.isComposing||e.shiftKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='Tab'&&menu.hidden)show();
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
