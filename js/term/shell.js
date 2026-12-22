// ADR-039. Session-local virtual files. No shell, network or host filesystem access.
(function(){
'use strict';
const MAX_CHARS=65536,MAX_FILES=32,MAX_STAGES=16;
const filters=['cat','tac','more','less','head','tail','grep','wc','sort','uniq','base64','tee','diff','jq','tr'];
const lines=text=>text===''?[]:text.split('\n');
// A stored line carries only the observations from its original command.
// Synthetic lines (echo, totals and errors) are plain strings.
const text=row=>typeof row==='string'?row:row.text;
const join=rows=>rows.map(text).join('\n');
function fromCommand(result){
 const rows=lines(result.txt||'');
 for(const fact of result.observations||[]){
  if(!Number.isInteger(fact.row)||fact.row<0||fact.row>=rows.length)continue;
  const row=rows[fact.row];
  if(typeof row==='string')rows[fact.row]={text:row,facts:[fact]};
  else row.facts.push(fact);
 }
 return rows;
}
const explain=(pt,en,lang)=>lang==='pt'?pt:en;
class InputError extends Error{}
class LimitError extends InputError{}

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
   // Entre aspas duplas, só \\ " $ e ` perdem a barra, como no bash. O \n de tr "\n" chega inteiro.
   raw+=c+line[i];word+=(quote&&!'\\"$`'.includes(line[i])?c:'')+line[i];continue;
  }
  if(quote){raw+=c;if(c===quote)quote='';else word+=c;continue;}
  if(c==='"'||c==="'"){raw+=c;quote=c;continue;}
  if(/\s/.test(c)){flush();continue;}
  if(c==='|'){finish();continue;}
  if(c==='>'||c==='<'){
   const fd=c==='>'&&!pending&&/^\d+$/.test(raw)?raw:'';
   if(fd&&fd!=='2')fail('Descritor não simulado.','Unsupported descriptor.');
   if(fd)word=raw='';
   flush();
   if(pending)fail('Falta o arquivo.','Missing file.');
   if(fd&&line.startsWith('>&1',i)&&(!line[i+3]||/[\s|<>]/.test(line[i+3]))){
    redirects.push(['2>&1']);i+=2;
   }else{
    pending=fd+c;
    if(c==='>'&&line[i+1]==='>'){pending+='>';i++;}
   }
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
// A single unified hunk with full context. Trim equal edges before allocating
// the LCS table. For large edits emit a replacement instead of quadratic work.
// Never propagate incident facts through synthetic diff lines.
function unified(left,right,a,b){
 let start=0,x=a.length,y=b.length;
 while(start<x&&start<y&&a[start]===b[start])start++;
 while(x>start&&y>start&&a[x-1]===b[y-1]){x--;y--;}
 const range=n=>(n?1:0)+','+n;
 const out=['--- '+left,'+++ '+right,'@@ -'+range(a.length)+' +'+range(b.length)+' @@'];
 for(let k=0;k<start;k++)out.push(' '+a[k]);
 const width=y-start+1,cells=(x-start+1)*width;
 const dp=cells<=1000000?new Uint16Array(cells):null;
 const at=(i,j)=>(i-start)*width+j-start;
 if(dp){
  for(let i=x-1;i>=start;i--)for(let j=y-1;j>=start;j--){
   dp[at(i,j)]=a[i]===b[j]?1+dp[at(i+1,j+1)]:Math.max(dp[at(i+1,j)],dp[at(i,j+1)]);
  }
 }
 let i=start,j=start;
 while(i<x||j<y){
  if(i<x&&j<y&&a[i]===b[j]){out.push(' '+a[i++]);j++;}
  else if(j===y||(i<x&&(!dp||dp[at(i+1,j)]>=dp[at(i,j+1)])))out.push('-'+a[i++]);
  else out.push('+'+b[j++]);
 }
 for(;i<a.length;i++)out.push(' '+a[i]);
 return out;
}
// full: o terminal do laboratório prático (ADR-043). O comando aceita entrada pelo pipe, o filter() resolve também os filtros
// de extra, mkdir, rm, echo e printf aceitam as opções comuns e o limite é maior. home e folders: pastas que já existem.
const WITH_VALUE={cut:'dfcb',base64:'w',head:'nc',tail:'nc',awk:'Fv',grep:'ABCe'};
/** Separa opções e padrão do nome do arquivo, que vem por último. */
function operands(cmd,args){
 let i=0,script=cmd==='awk'||cmd==='sed'||cmd==='grep'&&!args.includes('-e')?1:0;
 for(;i<args.length;i++){
  const w=args[i];
  if(w==='--'){i+=1+script;break}
  if(/^-./.test(w)){if(w.length===2&&(WITH_VALUE[cmd]||'').includes(w[1]))i++;continue}
  if(script-->0)continue;
  break;
 }
 return[args.slice(0,i),args.slice(i)];
}
function create({example,names,command,filter,readonly,editable=false,extra=[],own={},full=false,home='',folders=[]}){
 const maxChars=full?1048576:MAX_CHARS,maxFiles=full?200:MAX_FILES;
 const tools=[...filters,...extra,...Object.keys(own)],start=()=>{dirs.clear();for(const d of ['',...(home?[]:['examples']),...folders])dirs.add(d);cwd=home};
 const files=new Map(),dirs=new Set();
 let cwd='';
 start();
 const parent=key=>key.split('/').slice(0,-1).join('/');
 const base=key=>key.split('/').at(-1);
 const original=key=>{
  if(parent(key)!==''&&parent(key)!=='examples')return null;
  return names().includes(base(key))?example(base(key)):null;
 };
 function entries(dir){
  const list=dir===''||dir==='examples'?[...names()]:[];
  for(const key of files.keys())if(parent(key)===dir)list.push(base(key));
  for(const key of dirs)if(key&&parent(key)===dir)list.push(base(key)+'/');
  return list.sort();
 }
 function execute(line,lang){
  const fail=(pt,en)=>{throw new InputError(explain(pt,en,lang));};
  const before=new Map(files);
  const limit=()=>{throw new LimitError(explain('Limite da prática atingido. Arquivos preservados.','Practice limit reached. Files preserved.',lang));};
  const missing=key=>fail(key+': arquivo ou diretório inexistente',key+': No such file or directory');
  const path=(value,loose)=>{
   if(!value||value.length>256||/[\x00-\x1f]/.test(value))
    fail('Caminho inválido.','Invalid path.');
   const parts=value.startsWith('/')||!cwd?[]:cwd.split('/');
   for(const part of value.split('/')){
    if(!loose&&!dirs.has(parts.join('/')))missing(parts.join('/'));
    if(!part||part==='.')continue;
    if(part==='..'){
     if(!parts.length)fail('Limite da prática.','Outside practice directory.');
     parts.pop();
    }else parts.push(part);
   }
   const key=parts.join('/');
   if(key.length>128)limit();
   return key;
  };
  const writable=(value,directory=false)=>{
   const key=path(value);
   if(parent(key)==='examples'||original(key)!=null)throw new InputError(readonly());
   if(dirs.has(key)||(!directory&&value.endsWith('/')))fail('Destino inválido.','Invalid destination.');
   return key;
  };
  const read=value=>{
   const key=path(value);
   if(files.has(key))return files.get(key);
   const text=original(key);
   if(text==null)missing(key);
   return lines(text.replace(/\n$/,''));
  };
  const save=(name,rows,append,move)=>{
   const key=writable(name);
   const next=append?[...(files.get(key)||[]),...rows]:rows.slice();
   let size=join(next).length+next.length;
   for(const [file,data] of files)if(file!==key&&file!==move)size+=join(data).length+data.length;
   if(size>maxChars||(!move&&!files.has(key)&&files.size>=maxFiles))limit();
   if(move&&move!==key)files.delete(move);
   files.set(key,next);
  };
  try{
   if(line.length>8192)limit();
   const stages=parse(line,fail);
   for(const [index,{args,redirects}] of stages.entries()){
    if(editable&&(['vi','vim'].includes(args[0])||(['k','kubectl'].includes(args[0])&&args.includes('edit')))&&
       (stages.length!==1||redirects.length))fail('Abra o editor sem pipe ou redirecionamento.','Open the editor without pipes or redirection.');
    if(index&&!tools.includes(args[0])&&!(full&&['k','kubectl'].includes(args[0])))fail('Filtro não simulado: '+args[0],'Unsupported filter: '+args[0]);
    const seen=new Set();
    for(const [op,name] of redirects){
     if(seen.has(op[0]))fail('Redirecionamento repetido.','Repeated redirection.');
     seen.add(op[0]);
     if(op==='<')path(name);else if(op!=='2>&1')writable(name);
    }
   }
   let rows=[],result={};
   const errors=[];
   for(const [index,{args,source,redirects}] of stages.entries()){
    const [cmd,...rest]=args;
    let output=null,error=undefined,piped=index>0;
    result={};
    try{
     for(const [op,name] of redirects){
      if(op==='<'){rows=read(name);piped=true;}
      else if(op==='2>&1')error=output;
      else{
       save(name,[],op.endsWith('>>'));
       if(op.startsWith('2'))error='/'+path(name);
       else output='/'+path(name);
      }
     }
     if(editable&&(cmd==='vim'||cmd==='vi')){
      if(rest.length!==1||rest[0].startsWith('-'))fail('Use vim arquivo.yaml','Use vim file.yaml');
      const name=rest[0];
      if(original(path(name))!=null)return {err:1,txt:readonly(),note:explain(
       'Modelo protegido. Use cp para editar uma cópia.','This template is read-only. Use cp to edit a copy.',lang)};
      const key=writable(name),initial=join(files.get(key)||[]);
      return {txt:'',editor:{name,initial,save(value){
       try{
        if(value.length>maxChars)limit();
        save('/'+key,lines(value.replace(/\n$/,'')),false);
        return {txt:explain('Arquivo salvo','File saved',lang)+' · '+name};
       }catch(e){
        if(!(e instanceof InputError))throw e;
        return {err:1,txt:e.message};
       }
      }}};
     }
     if(cmd==='echo'){
      const opts=full&&/^-[ne]+$/.test(rest[0]||'')?rest.shift():'',said=rest.join(' ');
      rows=lines(opts.includes('e')?said.replace(/\\n/g,'\n').replace(/\\t/g,'\t'):said);
      if(!rows.length)rows=[''];
      if(opts.includes('n'))rows.noNewline=true;
     }else if(cmd==='printf'&&full){
      const [format='',...values]=rest,slots=(format.match(/%[sd]/g)||[]).length;
      let said='';do{said+=format.replace(/%[sd]/g,()=>values.shift()??'')}while(slots&&values.length);
      said=said.replace(/\\n/g,'\n').replace(/\\t/g,'\t').replace(/%%/g,'%');
      rows=lines(said.replace(/\n$/,''));
      if(!/\n$/.test(said))rows.noNewline=true;
     }
     else if(cmd==='pwd')rows=['/'+cwd];
     else if(cmd==='cd'||cmd==='ls'){
      const args=cmd==='ls'?rest.filter(v=>v!=='-l'&&!(full&&/^-[lahrt1]+$/.test(v))):rest;
      if(full&&cmd==='ls'&&args.length>1){for(const f of args)if(!files.has(path(f)))fail('Informe só um diretório.','Provide one directory.');rows=[args.join('  ')];continue}
      if(args.length>1)fail('Informe só um diretório.','Provide one directory.');
      const dir=path(args[0]||(cmd==='cd'?'/'+home:'.'));
      if(full&&cmd==='ls'&&files.has(dir)){rows=[args[0]];continue}
      if(!dirs.has(dir))missing(dir);
      if(cmd==='cd'){cwd=dir;rows=[];}
      else{
       const all=entries(dir);
       rows=rest.includes('-l')?all.map(f=>(f.endsWith('/')?'dr-xr-xr-x':original(dir?dir+'/'+f:f)!=null?'-r--r--r--':'-rw-r--r--')+'  aluno  '+f):all.length?[all.join('  ')]:[];
      }
     }else if(full&&(cmd==='mkdir'||cmd==='rm')){
      const names=rest.filter(v=>!v.startsWith('-')),opts=rest.filter(v=>v.startsWith('-')).join('');
      if(!names.length)fail('Uso: '+cmd+' nome','Usage: '+cmd+' name');
      for(const name of names){
       if(cmd==='mkdir'){
        const parts=path(name,opts.includes('p')).split('/'),dir=parts.join('/');
        if(dirs.has(dir)||files.has(dir)){if(opts.includes('p')&&dirs.has(dir))continue;fail('A pasta já existe: '+name,'File exists: '+name)}
        if(!opts.includes('p')&&!dirs.has(parts.slice(0,-1).join('/')))missing(dir);
        parts.forEach((_,i)=>dirs.add(parts.slice(0,i+1).join('/')));
       }else{
        const key=path(name);
        if(opts.includes('r')&&dirs.has(key)&&key){for(const f of [...files.keys()])if(f.startsWith(key+'/'))files.delete(f);for(const d of [...dirs])if(d===key||d.startsWith(key+'/'))dirs.delete(d)}
        else if(!files.delete(key)&&!opts.includes('f'))missing(key);
       }
      }
      rows=[];
     }else if(full&&(cmd==='cp'||cmd==='mv')&&rest.some(v=>/^-/.test(v)||dirs.has(path(v)))){
      // cp e mv com opções ou com pastas.
      const opts=rest.filter(v=>/^-/.test(v)).join(''),list=rest.filter(v=>!/^-/.test(v)),dest=list.pop(),into=dest&&dirs.has(path(dest));
      if(!list.length||list.length>1&&!into)fail('Uso: '+cmd+' origem destino','Usage: '+cmd+' source target');
      for(const src of list){
       const from=path(src),to=into?path(dest)+'/'+base(from):path(dest);
       if(files.has(from)){save('/'+to,files.get(from),false,cmd==='mv'?from:null);continue}
       if(!dirs.has(from))missing(from);
       if(cmd==='cp'&&!/[raR]/.test(opts))fail('cp: use -r para copiar uma pasta: '+src,"cp: -r not specified; omitting directory '"+src+"'");
       if((to+'/').startsWith(from+'/'))fail('Destino inválido.','Invalid destination.');
       if(!dirs.has(parent(to)))missing(parent(to));
       for(const d of [...dirs])if(d===from||d.startsWith(from+'/')){dirs.add(to+d.slice(from.length));if(cmd==='mv')dirs.delete(d)}
       for(const [f,data] of [...files])if(f.startsWith(from+'/')){if(cmd==='mv')files.delete(f);else if(files.size>=maxFiles)limit();files.set(to+f.slice(from.length),data)}
      }
      rows=[];
     }else if(['mkdir','touch','cp','mv','rm'].includes(cmd)){
      const [src,dest]=rest,copy=cmd==='cp'||cmd==='mv';
      if(rest.length!==(copy?2:1)||rest.some(v=>v.startsWith('-')))
       fail('Uso: '+cmd+(copy?' origem destino':' nome'),'Usage: '+cmd+(copy?' source target':' name'));
      if(cmd==='mkdir'){
       const key=writable(src,true);
       if(files.has(key)||dirs.size>=maxFiles+2)fail('Não foi possível criar o diretório.','Cannot create directory.');
       dirs.add(key);
      }else if(cmd==='touch')save(src,[],true);
      else if(cmd==='rm'){if(!files.delete(writable(src)))missing(src);}
      else{
       const data=read(src);
       const target=dirs.has(path(dest))?dest.replace(/\/?$/,'/')+base(path(src)):dest;
       save(target,data,false,cmd==='mv'?writable(src):null);
      }
      rows=[];
     }else if(['cat','tac','more','less'].includes(cmd)){
      if(!rest.length&&!piped)fail('Informe um arquivo ou use um pipe.','Provide a file or use a pipe.');
      const sources=rest.length?rest:['-'];
      const combined=[];
      let size=0;
      for(const file of sources){
       const data=file==='-'?rows:read(file);
       size+=join(data).length+data.length;
       if(size>maxChars)limit();
       combined.push(...(cmd==='tac'?data.slice().reverse():data));
       if(file!=='-'&&!files.has(path(file)))result.note=readonly();
      }
      rows=combined;
      if(cmd==='more'||cmd==='less')result.page=true;
     }else if(cmd==='jq'&&editable){
      const raw=rest[0]==='-r';
      if(raw)rest.shift();
      if(!rest.length||rest.length>2||rest[0].startsWith('-'))
       fail("Use jq [-r] 'filtro' [arquivo.json]","Use jq [-r] 'filter' [file.json]");
      if(rest.length===2)rows=read(rest[1]);
      else if(!piped)fail('Use k get pods -o json | jq .','Try k get pods -o json | jq .');
      const answer=window.K8SQuery.jq(join(rows),rest[0],raw,lang);
      if(answer.err)throw new InputError(answer.txt);
      rows=lines(answer.txt);
     }else if(cmd==='diff'){
      const brief=rest[0]==='-q';
      const paths=brief||rest[0]==='-u'?rest.slice(1):rest;
      if(paths.length!==2||paths.some(p=>p.startsWith('-')&&p!=='-')||
         paths.filter(p=>p==='-').length!==Number(piped))
       fail('Use diff [-u|-q] antes depois. Use - para a entrada do pipe.',
            'Use diff [-u|-q] before after. Use - for piped input.');
      const [a,b]=paths.map(p=>(p==='-'?rows:read(p)).map(text));
      const same=a.length===b.length&&a.every((v,i)=>v===b[i]);
      result.code=same?0:1;
      result.diff=!brief&&!same;
      rows=same?[]:brief?[explain('Arquivos diferentes','Files differ',lang)+': '+paths.join(' / ')]:
        unified(paths[0],paths[1],a,b);
     }else if(cmd==='tr'){
      const drop=rest[0]==='-d',sets=(drop?rest.slice(1):rest).map(set=>{
       const chars=set.replace(/\\(.)/g,(m,x)=>({n:'\n',t:'\t','\\':'\\'}[x]??x)).replace(/([a-zA-Z0-9])-([a-zA-Z0-9])/g,(m,a,b)=>{
        let out='';for(let c=a.charCodeAt(0);c<=b.charCodeAt(0);c++)out+=String.fromCharCode(c);return out||m});
       return [...chars];
      });
      if(!piped||sets.length!==(drop?1:2)||sets.some(set=>!set.length||set[0]==='-'||set.join('').startsWith('[:')))
       fail("Use tr ORIGEM DESTINO depois de um pipe. Ex.: tr ' ' '\\n'","Use tr FROM TO after a pipe. Example: tr ' ' '\\n'");
      const [from,to=[]]=sets;
      rows=lines([...join(rows)].map(c=>{const i=from.lastIndexOf(c);return i<0?c:drop?'':to[Math.min(i,to.length-1)]}).join(''));
     }else if(cmd==='tee'){
      const targets=rest.filter(a=>a!=='-a');
      for(const file of targets)save(file,rows,rest.includes('-a'));
     }else if(Object.hasOwn(own,cmd)){rows=own[cmd](rest,rows,read,m=>{throw new InputError(m)},(name,data)=>save(name,data,false));if(rows.code)result.code=rows.code;if(rows.said)errors.push(rows.said);}
     else if(tools.includes(cmd)){
      let flags=rest.slice(),file;
      if(full&&(WITH_VALUE[cmd]||extra.includes(cmd))){
       let named;[flags,named]=operands(cmd,rest);
       // grep em vários arquivos ou em pastas (-r): o nome vem antes de cada linha, menos com -h.
       const deep=cmd==='grep'&&flags.some(f=>/^-[a-zA-Z]*[rR]/.test(f));
       if(cmd==='grep'&&(named.length>1||deep)){
        const list=(named.length?named:['.']).flatMap(f=>{const key=path(f);if(!dirs.has(key))return[f];if(!deep)fail('grep: '+f+' é uma pasta','grep: '+f+': Is a directory');return[...files.keys()].filter(k=>!key||k.startsWith(key+'/')).sort().map(k=>f.replace(/\/$/,'')+'/'+k.slice(key?key.length+1:0))});
        const only=flags.some(f=>/^-[a-zA-Z]*l/.test(f)),bare=flags.some(f=>/^-[a-zA-Z]*h/.test(f)),opts=flags.map(f=>/^-[a-zA-Z]+$/.test(f)?f.replace(/[rRlhH]/g,''):f).filter(f=>f!=='-');
        rows=list.flatMap(f=>{const data=read(f),hit=data.length?filter(data,['grep',...opts]):[];return only?hit.length?[f]:[]:hit.map(l=>bare?l:f+':'+text(l))});continue;
       }
       if(named.length>1)fail('Informe um arquivo por vez.','One file at a time.');
       file=named[0];
      }else if(cmd==='grep'){
       let i=0;
       while(flags[i]?.startsWith('-'))i+=/^-[ABC]$/.test(flags[i])?2:1;
       if(flags[i]==null)fail('Informe o texto para grep.','Missing grep pattern.');
       if(flags.length>i+1)file=flags.pop();
      }else if(rest.length&& !rest.at(-1).startsWith('-')&&rest.at(-2)!=='-n')file=flags.pop();
      if(file)rows=read(file);
      else if(!piped)fail('Informe um arquivo ou use um pipe.','Provide a file or use a pipe.');
      if(cmd==='wc'&&flags.join(' ')==='-l')rows=[String(rows.length)+(file?' '+file:'')];
      else if(cmd==='sort'){
       if(flags.some(f=>!/^-[nru]+$/.test(f)))fail('Use sort [-nru].','Use sort [-nru].');
       const opts=flags.join(''),direction=opts.includes('r')?-1:1;
       const number=row=>parseFloat(text(row))||0;
       const compare=opts.includes('n')?(a,b)=>number(a)-number(b):
         (a,b)=>text(a)<text(b)?-1:text(a)>text(b)?1:0;
       rows=rows.slice().sort((a,b)=>direction*compare(a,b));
       if(opts.includes('u'))rows=rows.filter((row,i)=>!i||compare(row,rows[i-1])!==0);
      }else if(cmd==='uniq'){
       if(flags.some(f=>!/^-[cdu]+$/.test(f)))fail('Use uniq [-cdu].','Use uniq [-cdu].');
       const unique=[],opts=flags.join('');
       for(let i=0;i<rows.length;){
        const start=i++;
        while(i<rows.length&&text(rows[i])===text(rows[start]))i++;
        if(opts.includes('d')&&i-start===1||opts.includes('u')&&i-start!==1)continue;
        unique.push(opts.includes('c')?(i-start)+' '+text(rows[start]):rows[start]);
       }
       rows=unique;
      }else if(['head','tail','grep','base64',...extra].includes(cmd)){
       if(rows.length)rows=filter(rows,[cmd,...flags]);
      }else fail('Opções não simuladas.','Unsupported options.');
     }else{
      if(piped&&!full)fail('Este comando não aceita entrada de arquivo.','This command does not support file input.');
      result=command(source,name=>join(read(name)),piped?join(rows):null);
      if(result.clear)return result;
      if(result.err)throw new InputError(result.txt);
      rows=fromCommand(result);
     }
     if(rows.length>10000||join(rows).length>maxChars)limit();
    }catch(e){
     if(e instanceof LimitError||!(e instanceof InputError))throw e;
     rows=[];
     result={code:1};
     if(error===null){rows=lines(e.message);output=null;}
     else if(error===undefined)errors.push(e.message);
     else save(error,lines(e.message),true);
    }
    if(output){save(output,rows,true);rows=[];result={code:result.code};}
   }
   const visible=[...errors.flatMap(lines),...rows];
   const observations=visible.flatMap((line,row)=>(line.facts||[]).map(f=>({...f,row})));
   return {...result,txt:join(visible),observations,...(errors.length?{err:1}:{})};
  }catch(e){
   if(!(e instanceof InputError))throw e;
   if(e instanceof LimitError){
    files.clear();
    for(const [key,data] of before)files.set(key,data);
   }
   return {err:1,txt:e.message};
  }
 }
 return {execute,reset(){files.clear();start();},file:name=>files.has(name)?join(files.get(name)):null,put:(name,text)=>{files.set(name,lines(text.replace(/\n$/,'')))},unlink:name=>files.delete(name),
  /* pastas inteiras que entram e saem: as de cada node do laboratório (js/lab/host.js) */
  lift(roots){const out={files:{},dirs:[]},inside=k=>roots.some(r=>k===r||k.startsWith(r+'/'));for(const [k,v] of [...files])if(inside(k)){out.files[k]=join(v);files.delete(k)}for(const d of [...dirs])if(inside(d)){out.dirs.push(d);dirs.delete(d)}if(!dirs.has(cwd))cwd=home;return out},
  plant(tree){for(const d of tree.dirs)dirs.add(d);for(const [k,v] of Object.entries(tree.files))files.set(k,lines(v.replace(/\n$/,'')))},
  kind:name=>files.has(name)?'file':dirs.has(name)?'dir':null,cwd:()=>'/'+cwd,names(fragment=''){
  const prefix=fragment.slice(0,fragment.lastIndexOf('/')+1);
  const parts=prefix.startsWith('/')||!cwd?[]:cwd.split('/');
  for(const part of prefix.split('/')){
   if(part==='..'){if(!parts.length)return [];parts.pop();}
   else if(part&&part!=='.')parts.push(part);
   if(!dirs.has(parts.join('/')))return [];
  }
  return entries(parts.join('/')).map(name=>prefix+name);
 }};
}
window.K8SPracticeShell={create,filters};
})();
