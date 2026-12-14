// ADR-003/010. Only released locales may select scripts or generate public pages.
(function(){
  const languages={
    pt:{name:'Português (Brasil)',html:'pt-BR',date:'pt-BR',path:'licao/',alternate:'Versão em português'},
    en:{name:'English',html:'en',date:'en-US',path:'en/lesson/',alternate:'English version'}
  };
  const codes=Object.freeze(Object.keys(languages));
  const supports=code=>codes.includes(code);
  function choose(query,saved,browser){
    const primary=(browser||'pt').toLowerCase().split('-')[0];
    return [query,saved,primary].find(supports)||'en';
  }
  // Accept text only. Keep answer indices, targets, exam tags and IDs immutable.
  function translateQuestions(questions,translations,code){
    if(!translations||!code||code==='pt'||code==='en')return questions;
    const translated=(field,value)=>typeof value==='string'&&value.trim()?{...field,[code]:value}:field;
    return questions.map(q=>{
      const item=translations[q.id];
      if(!item)return q;
      const copy={...q,q:translated(q.q,item.q),why:translated(q.why,item.why)};
      if(q.opts&&Array.isArray(item.opts)&&item.opts.length===q.opts.length&&
         item.opts.every(v=>typeof v==='string'&&v.trim())&&new Set(item.opts).size===q.opts.length)
        copy.opts=q.opts.map((o,i)=>translated(o,item.opts[i]));
      return copy;
    });
  }
  for(const lang of Object.values(languages))Object.freeze(lang);
  window.K8SLocales=Object.freeze({codes,supports,choose,translateQuestions,languages:Object.freeze(languages)});
})();
