/* Kubernetes Visual — js/term/jsonpath.js (ADR-042)
   Copyright 2015 The Kubernetes Authors. Apache License 2.0 (jsonpath.LICENSE.txt). Modificado: portado de Go para
   JavaScript por este projeto.
   JSONPath do kubectl, portado de k8s.io/client-go/util/jsonpath (Apache 2.0): mesma leitura do modelo, mesmas
   regras de índice, filtro e range, mesmas mensagens de erro. Também custom-columns e --sort-by, de
   k8s.io/kubectl/pkg/cmd/get. tests/unit/jsonpath.test.mjs compara com saídas gravadas do código oficial.
   Só lê objetos: não executa nada do que a pessoa digita. */
window.K8SJsonPath=(()=>{
'use strict';
const fail=msg=>{throw Object.assign(Error(msg),{jsonpath:true})};
const space=c=>c===' '||c==='\t',eol=c=>c==='\r'||c==='\n';
const terminator=c=>c===''||space(c)||eol(c)||'.,[]$@{}'.includes(c);
const alnum=c=>/^[\p{L}\p{Nd}_]$/u.test(c),digit=c=>/^\p{Nd}$/u.test(c);

/* ---------- leitura do modelo ---------- */
function unquote(raw){
 const q=raw[0],s=raw.slice(1,-1),bad=()=>fail('unquote string '+raw+' error invalid syntax');
 let out='';
 for(let i=0;i<s.length;i++){
  if(s[i]===q)bad();
  if(s[i]!=='\\'){out+=s[i];continue}
  const c=s[++i],plain={a:'\x07',b:'\b',f:'\f',n:'\n',r:'\r',t:'\t',v:'\v','\\':'\\',[q]:q}[c];
  if(plain!==undefined){out+=plain;continue}
  const len={x:2,u:4,U:8}[c],hex=s.slice(i+1,i+1+(len||0));
  if(!len||hex.length!==len||!/^[\da-f]+$/i.test(hex))bad();
  out+=String.fromCodePoint(parseInt(hex,16));i+=len;
 }
 return out;
}
function parse(input){
 let pos=0,start=0;
 const root=[];
 const peek=()=>input[pos]??'',next=()=>input[pos++]??(pos--,''),take=()=>{const v=input.slice(start,pos);start=pos;return v};
 const sub=text=>parse('{'+text+'}')[0].list;
 function text(){
  for(;;){
   if(peek()==='{'){if(pos>start)root.push({text:take()});return open()}
   if(next()==='')break;
  }
  if(pos>start)root.push({text:take()});
 }
 function open(){pos++;take();const list=[];root.push({list});inside(list)}
 function field(list){
  take();
  for(;;){const c=next();if(c==='\\')next();else if(terminator(c)){if(c!=='')pos--;break}}
  const v=take();
  list.push(v==='*'?{wild:1}:{field:v.replaceAll('\\','')});
  inside(list);
 }
 function array(list){
  for(;;){const c=next();if(c===''||c==='\n')fail('unterminated array');if(c===']')break}
  let body=take().slice(1,-1);
  if(body==='*')body=':';
  const parts=body.split(',');
  if(parts.length>1){list.push({union:parts.map(p=>sub('['+p.replace(/^ +| +$/g,'')+']'))});return inside(list)}
  const key=/^'([^']*)'$/.exec(body);
  if(key){list.push(...sub('.'+key[1]));return inside(list)}
  const m=/^(-?\d*)(:-?\d*)?(:-?\d*)?$/.exec(body);
  if(!m)fail('invalid array index '+body);
  const p=[0,1,2].map(i=>{
   let v=m[i+1]||'';
   if(v===''&&!m[i+1])return i===1?null:{known:false,value:0};
   if(i)v=v.slice(1);
   if(v==='')return{known:false,value:0};
   if(!/^-?\d+$/.test(v))fail('array index '+v+' is not a number');
   return{known:true,value:Number(v)};
  });
  p[1]??={known:true,value:p[0].value+1,derived:true};
  list.push({array:p});inside(list);
 }
 function filter(list){
  pos+=3;take();
  let begin=false,end=false,pair='';
  for(;;){
   const c=next();
   if(c===''||c==='\n')fail('unterminated filter');
   if(c==='"'||c==="'"){if(!begin){begin=true;pair=c}else if(input[pos-2]!=='\\'&&c===pair)end=true}
   else if(c===')'&&begin===end)break;
  }
  if(next()!==']')fail('unclosed array expect ]');
  const body=take().slice(0,-2),m=/^([^!<>=]+)([!<>=]+)(.+?)$/.exec(body);
  list.push(m?{filter:m[2],left:sub(m[1]),right:sub(m[3])}:{filter:'exists',left:sub(body),right:[]});
  inside(list);
 }
 function inside(list){
  for(;;){
   const rest=input.slice(pos,pos+3);
   if(rest[0]==='}'){pos++;take();return text()}
   if(rest==='[?(')return filter(list);
   if(rest.startsWith('..')){
    if(list.at(-1)?.deep)fail('invalid multiple recursive descent');
    pos+=2;take();list.push({deep:1});
    if(alnum(peek()))return field(list);
    continue;
   }
   const c=next();
   if(c===''||eol(c))fail('unclosed action');
   if(c===' '||c==='@'||c==='$'){take();continue}
   if(c==='[')return array(list);
   if(c==='.')return field(list);
   if(c==='"'||c==="'"){
    for(;;){const q=next();if(q===''||q==='\n')fail('unterminated quoted string');if(q===c&&input[pos-2]!=='\\')break}
    list.push({text:unquote(take())});continue;
   }
   if(c==='+'||c==='-'||digit(c)){
    while(peek()==='.'||digit(peek()))pos++;
    const v=take();
    if(!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(v))fail('cannot parse number '+v);
    list.push({num:Number(v),float:v.includes('.')});continue;
   }
   if(alnum(c)){
    while(!terminator(peek()))pos++;
    const v=take();
    list.push(v==='true'||v==='false'?{bool:v==='true'}:{word:v});continue;
   }
   fail('unrecognized character in action: U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')+" '"+c+"'");
  }
 }
 text();
 return root;
}

/* ---------- avaliação ---------- */
const isMap=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),nil=v=>v===null||v===undefined;
const typeName=v=>Array.isArray(v)?'[]interface {}':isMap(v)?'map[string]interface {}':typeof v==='number'?(Number.isInteger(v)?'int64':'float64'):typeof v==='boolean'?'bool':'string';
// Mapas em Go não têm ordem fixa; aqui vale a ordem alfabética, que é a do -o json.
const children=v=>isMap(v)?Object.keys(v).sort().map(k=>v[k]):Array.isArray(v)?v:typeof v==='string'?Array.from(unescape(encodeURIComponent(v)),c=>c.charCodeAt(0)):[];
const kind=v=>typeof v==='number'?(Number.isInteger(v)?'int':'float'):typeof v==='string'||typeof v==='boolean'?typeof v:null;
function compare(op,a,b,float){
 const ka=kind(a),kb=float?'float':kind(b);
 if(!ka||!kb)fail('invalid type for comparison');
 if(!['==','!=','<','>','<=','>='].includes(op))fail('unrecognized filter operator '+op);
 if(ka!==kb)fail('incompatible types for comparison');
 if(ka==='boolean'&&!/^[!=]=$/.test(op))fail('invalid type for comparison');
 return op==='=='?a===b:op==='!='?a!==b:op==='<'?a<b:op==='>'?a>b:op==='<='?a<=b:a>=b;
}
function find(nodes,data){
 const st={begin:0,inside:0,end:0,last:-1};
 const walkList=(values,list)=>list.reduce(walk,values);
 function deep(input){
  const out=[];
  for(const v of input){
   if(nil(v))continue;
   const kids=children(v);
   if(kids.length)out.push(v,...deep(kids));
  }
  return out;
 }
 function slice(v,p){
  if(!Array.isArray(v))fail(typeName(v)+' is not array or slice');
  const n=v.length;
  let [a,b]=p.map(x=>x.value);
  if(!p[0].known)a=0;
  if(a<0)a+=n;
  if(!p[1].known)b=n;
  if(b<0||b===0&&p[1].derived)b+=n;
  if(a===b)return null;
  if(a>=n||a<0)fail(`array index out of bounds: index ${a}, length ${n}`);
  if(b>n||b<0)fail(`array index out of bounds: index ${b-1}, length ${n}`);
  if(a>b)fail(`starting index ${a} is greater than ending index ${b}`);
  const step=p[2].known?p[2].value:1;
  if(step<=0)fail('step must be > 0');
  return v.slice(a,b).filter((_,i)=>i%step===0);
 }
 function walk(input,node){
  if(node.list)return walkList(input,node.list);
  if(node.text!==undefined)return[node.text];
  if(node.field!==undefined)return input.filter(v=>isMap(v)&&Object.hasOwn(v,node.field)).map(v=>v[node.field]);
  if(node.array){
   const out=[];
   for(const v of input){if(nil(v))continue;const part=slice(v,node.array);if(!part)return out;out.push(...part)}
   return out;
  }
  if(node.wild)return input.flatMap(v=>nil(v)?[]:children(v));
  if(node.deep)return deep(input);
  if(node.union)return node.union.flatMap(list=>walkList(input,list));
  if(node.num!==undefined)return input.map(()=>node.num);
  if(node.bool!==undefined)return input.map(()=>node.bool);
  if(node.word!==undefined){
   if(node.word==='range'){st.begin++;return input}
   if(node.word!=='end')fail('unrecognized identifier '+node.word);
   if(!st.inside)fail('not in range, nothing to end');
   st.end++;return[];
  }
  // filtro
  return input.flatMap(v=>{
   if(!Array.isArray(v))fail(sprint(v)+' is not array or slice and cannot be filtered');
   return v.filter(item=>{
    if(node.filter==='exists'){try{return walkList([item],node.left).length>0}catch{return false}}
    const left=walkList([item],node.left);
    if(!left.length)return false;
    const right=left.length>1?left:walkList([item],node.right);
    if(!right.length)return false;
    if(right.length>1)fail('can only compare one element at a time');
    return compare(node.filter,left[0],right[0],node.right.at(-1)?.float);
   });
  });
 }
 function results(value,from){
  const full=[];
  for(let i=from;i<nodes.length;i++){
   const found=walk([value],nodes[i]);
   if(st.end>0&&st.end<=st.inside){st.end--;st.last=i;break}
   if(st.begin>0){
    st.begin--;st.inside++;
    if(found.length)for(const v of found)full.push(...results(v,i+1));
    else results(undefined,i+1);
    st.inside--;
    if(st.last>i)i=st.last;
    continue;
   }
   full.push(found);
  }
  return full;
 }
 return results(data,0);
}

/* ---------- escrita ---------- */
const sorted=v=>Array.isArray(v)?v.map(sorted):isMap(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
const html=s=>s.replace(/[<>&]/g,c=>'\\u00'+c.charCodeAt(0).toString(16));
const show=v=>v===undefined?'':v===null?'null':typeof v==='object'?html(JSON.stringify(sorted(v))):String(v);
/** fmt.Sprint do Go, usado pelas colunas: mapas viram map[chave:valor] e listas, [a b]. */
function sprint(v){return nil(v)?'<nil>':Array.isArray(v)?'['+v.map(sprint).join(' ')+']':isMap(v)?'map['+Object.keys(v).sort().map(k=>k+':'+sprint(v[k])).join(' ')+']':String(v)}
const LIMIT=65536;
const run=(template,data)=>{
 const nodes=parse(template);
 try{
  const out=find(nodes,data).map(r=>r.map(show).join(' ')).join('');
  if(out.length>LIMIT)fail('output too large for this practice terminal');
  return out;
 }catch(e){if(e.jsonpath)e.exec=true;throw e}
};
/** Aceita metadata.name, .metadata.name, {metadata.name} e {.metadata.name}, como custom-columns e --sort-by. */
function relaxed(path){
 if(!path)return path;
 const m=/^\{\.?([^{}]+)\}$|^\.?([^{}]+)$/.exec(path);
 if(!m)fail("unexpected path string, expected a 'name1.name2' or '.name1.name2' or '{name1.name2}' or '{.name1.name2}'");
 return '{.'+(m[1]??m[2])+'}';
}
/** -o custom-columns=NOME:.caminho,… → texto alinhado. */
function columns(spec,items,noHeaders){
 if(!spec)fail('custom-columns format specified but no custom columns given');
 const cols=spec.split(',').map(part=>{
  const at=part.indexOf(':');
  if(at<0)fail('unexpected custom-columns spec: '+part+', expected <header>:<json-path-expr>');
  return{head:part.slice(0,at),nodes:parse(relaxed(part.slice(at+1)))};
 });
 const rows=items.map(item=>cols.map(c=>{
  const found=find(c.nodes,item);
  return [...(found[0]?.length?[]:['<none>']),...found.flat().map(sprint)].join(',');
 }));
 if(!noHeaders)rows.unshift(cols.map(c=>c.head));
 const width=cols.map((_,i)=>Math.max(6,...rows.map(r=>r[i].length+3)));
 return rows.map(r=>r.map((v,i)=>i===r.length-1?v:v.padEnd(width[i])).join('').trimEnd()).join('\n');
}
const UNIT={'':1,n:1e-9,u:1e-6,m:1e-3,k:1e3,M:1e6,G:1e9,T:1e12,P:1e15,E:1e18,Ki:2**10,Mi:2**20,Gi:2**30,Ti:2**40,Pi:2**50,Ei:2**60};
function quantity(s){const m=/^([+-]?(?:\d+\.?\d*|\.\d+))([a-zA-Z]*)$/.exec(s);return m&&Object.hasOwn(UNIT,m[2])?Number(m[1])*UNIT[m[2]]:null}
function less(a,b){
 if(typeof a!==typeof b||typeof a==='object')fail('unsortable type: '+typeName(a));
 if(typeof a==='boolean')fail('unsortable type: bool');
 if(typeof a==='string'){const x=quantity(a),y=quantity(b);if(x!==null&&y!==null)return x-y}
 return a<b?-1:a>b?1:0;
}
/** --sort-by: devolve os índices na nova ordem. Quem não tem o campo vem primeiro. */
function order(path,items){
 const field=relaxed(path),nodes=parse(field),keys=items.map(item=>find(nodes,item)[0]?.[0]);
 if(items.length&&keys.every(k=>k===undefined))fail(`couldn't find any field with path "${field}" in the list of objects`);
 return items.map((_,i)=>i).sort((a,b)=>keys[a]===undefined?(keys[b]===undefined?0:-1):keys[b]===undefined?1:less(keys[a],keys[b]));
}
return{parse,run,columns,order,sorted,show};
})();
