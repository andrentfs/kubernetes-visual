// ADR-039. Lesson-only virtual files. No shell, network or host filesystem access.
(function(){
'use strict';
const MAX_CHARS=65536,MAX_FILES=32,MAX_STAGES=16;
const filters=['cat','tac','more','less','head','tail','grep','wc','sort','uniq','base64','tee'];
const lines=text=>text===''?[]:text.split('\n');
const explain=(pt,en,lang)=>lang==='pt'?pt:en;
class InputError extends Error{}

// Retain the original spelling for the course's kubectl and tool examples.
function parse(line,fail){
 const stages=[];
 let words=[],word='',raw='',quote='',pending='',redirects=[];
 function flush(){
  if(!raw)return;
  if(pending){redirects.push([pending,word]);pending='';}
  else words.push({word,raw});
  raw=word='';
 }
 function finish(){
  flush();
  if(pending||!words.length)fail('Falta um comando ou arquivo.','Missing command or file.');
  stages.push({args:words.map(w=>w.word),source:words.map(w=>w.raw).join(' '),redirects});
  words=[];redirects=[];
 }
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='\\'&&quote!=="'"){
   if(++i===line.length)fail('Escape incompleto.','Incomplete escape.');
   raw+=c+line[i];word+=line[i];continue;
  }
  if(quote){raw+=c;if(c===quote)quote='';else word+=c;continue;}
  if(c==='"'||c==="'"){raw+=c;quote=c;continue;}
  if(/\s/.test(c)){flush();continue;}
  if(c==='|'){finish();continue;}
  if(c==='>'||c==='<'){
   if(c==='>'&&/^\d+$/.test(raw))fail('Redirecionamento de descritor indisponível.','File descriptor redirection unavailable.');
   flush();
   if(pending)fail('Falta o arquivo.','Missing file.');
   pending=c;
   if(c==='>'&&line[i+1]==='>'){pending='>>';i++;}
   continue;
  }
  if(';&`'.includes(c)||line.startsWith('$(',i))fail('Operador não simulado.','Unsupported operator.');
  word+=c;raw+=c;
 }
 if(quote)fail('Feche as aspas.','Unclosed quote.');
 finish();
 if(stages.length>MAX_STAGES)fail('Máximo de 16 comandos.','At most 16 commands.');
 return stages;
}
function create({example,names,command,filter,readonly}){
 const files=new Map();
 function execute(line,lang){
  const fail=(pt,en)=>{throw new InputError(explain(pt,en,lang));};
  const limit=()=>fail('Limite de arquivos ou texto da prática atingido.','Practice file or text limit reached.');
  const path=value=>{
   const key=value.replace(/^(\.\/)+/,'');
   if(!key||key==='.'||key==='..'||key.includes('/')||key.length>128||/[\x00-\x1f]/.test(key))
    fail('Use um nome de arquivo da prática.','Use a practice filename.');
   return key;
  };
  const writable=value=>{
   const key=path(value);
   if(example(key)!=null)throw new InputError(readonly());
   return key;
  };
  const read=value=>{
   const key=path(value);
   if(files.has(key))return files.get(key);
   const text=example(key);
   if(text==null)fail(key+': arquivo inexistente',key+': No such file or directory');
   return lines(text.replace(/\n$/,''));
  };
  const save=(name,rows,append)=>{
   const key=writable(name);
   const next=append?[...(files.get(key)||[]),...rows]:rows.slice();
   let size=next.join('\n').length+next.length;
   for(const [file,data] of files)if(file!==key)size+=data.join('\n').length+data.length;
   if(size>MAX_CHARS||(!files.has(key)&&files.size>=MAX_FILES))limit();
   files.set(key,next);
  };
  try{
   if(line.length>8192)limit();
   const stages=parse(line,fail);
   for(const [index,{args,redirects}] of stages.entries()){
    if(index&&!filters.includes(args[0]))fail('Filtro não simulado: '+args[0],'Unsupported filter: '+args[0]);
    const seen=new Set();
    for(const [op,name] of redirects){
     if(seen.has(op[0]))fail('Redirecionamento repetido.','Repeated redirection.');
     seen.add(op[0]);
     if(op==='<')path(name);else writable(name);
    }
   }
   let rows=[],result={};
   for(const [index,{args,source,redirects}] of stages.entries()){
    const [cmd,...rest]=args;
    const input=redirects.find(([op])=>op==='<');
    const output=redirects.find(([op])=>op!== '<');
    if(input)rows=read(input[1]);
    const piped=index>0||!!input;
    result={};
    if(cmd==='echo')rows=[rest.join(' ')];
    else if(cmd==='ls'){
     const all=[...names(),...files.keys()].sort();
     rows=rest.includes('-l')?all.map(f=>(files.has(f)?'-rw-r--r--':'-r--r--r--')+'  aluno  '+f):all.length?[all.join('  ')]:[];
    }else if(['cat','tac','more','less'].includes(cmd)){
     if(!rest.length&&!piped)fail('Informe um arquivo ou use um pipe.','Provide a file or use a pipe.');
     const sources=rest.length?rest:['-'];
     const combined=[];
     let size=0;
     for(const file of sources){
      const data=file==='-'?rows:read(file);
      size+=data.join('\n').length+data.length;
      if(size>MAX_CHARS)limit();
      combined.push(...(cmd==='tac'?data.slice().reverse():data));
      if(file!=='-'&&!files.has(path(file)))result.note=readonly();
     }
     rows=combined;
     if(cmd==='more'||cmd==='less')result.page=true;
    }else if(cmd==='tee'){
     const targets=rest.filter(a=>a!=='-a');
     for(const file of targets)save(file,rows,rest.includes('-a'));
    }else if(filters.includes(cmd)){
     const flags=rest.slice();
     let file;
     if(cmd==='grep'){
      let i=0;
      while(flags[i]?.startsWith('-'))i+=/^-[ABC]$/.test(flags[i])?2:1;
      if(flags[i]==null)fail('Informe o texto para grep.','Missing grep pattern.');
      if(flags.length>i+1)file=flags.pop();
     }else if(rest.length&& !rest.at(-1).startsWith('-')&&rest.at(-2)!=='-n')file=flags.pop();
     if(file)rows=read(file);
     else if(!piped)fail('Informe um arquivo ou use um pipe.','Provide a file or use a pipe.');
     if(cmd==='wc'&&flags.join(' ')==='-l')rows=[String(rows.length)+(file?' '+file:'')];
     else if(cmd==='sort')rows=rows.slice().sort();
     else if(cmd==='uniq'){
      const unique=[];
      for(let i=0;i<rows.length;){
       const start=i++;
       while(i<rows.length&&rows[i]===rows[start])i++;
       unique.push((flags.includes('-c')?(i-start)+' ':'')+rows[start]);
      }
      rows=unique;
     }else if(['head','tail','grep','base64'].includes(cmd)){
      if(rows.length)rows=filter(rows,[cmd,...flags]);
     }else fail('Opções não simuladas.','Unsupported options.');
    }else{
     if(input)fail('Este comando não aceita entrada de arquivo.','This command does not support file input.');
     result=command(source);
     if(result.err||result.clear)return result;
     rows=lines(result.txt||'');
    }
    if(rows.length>10000||rows.join('\n').length>MAX_CHARS)limit();
    if(output){save(output[1],rows,output[0]==='>>');rows=[];result={};}
   }
   return {...result,txt:rows.join('\n')};
  }catch(e){
   if(!(e instanceof InputError))throw e;
   return {err:1,txt:e.message};
  }
 }
 return {execute,reset:()=>files.clear(),names:()=>[...names(),...files.keys()]};
}
window.K8SPracticeShell={create,filters};
})();
