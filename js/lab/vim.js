/* Kubernetes Visual — js/lab/vim.js (ADR-043)
   Teclas do vim que a prova mais usa, sobre o editor da ADR-039. Tab recua dois espaços e Enter mantém o recuo, como o vim
   já configurado do ambiente da prova. O que não está aqui simplesmente não faz nada. */
(function(){
'use strict';
window.K8SLAB.vim=function(session,lang){
 const pt=lang==='pt';let keys='',yank='',undo=[];
 const line=(v,p)=>{const a=v.lastIndexOf('\n',p-1)+1,b=v.indexOf('\n',p);return[a,b<0?v.length:b]};
 const block=f=>{const p=Math.min(f.selectionStart,Math.max(0,f.value.length-1));f.setSelectionRange(p,Math.min(f.value.length,p+1))};
 const move=(f,p)=>{const x=Math.max(0,Math.min(f.value.length,p));f.setSelectionRange(x,x);block(f)};
 const change=(f,from,to,text,at)=>{undo.push([f.value,f.selectionStart]);if(undo.length>100)undo.shift();f.setRangeText(text,from,to);move(f,at??from);f.dispatchEvent(new Event('input'))};
 return{
  label:session.kubectl?'KUBECTL EDIT':'VIM',
  about:pt?'Tecle Esc e use i, a, o, dd, yy, p, u, x, gg, G, 0, $, w, b, >> e <<. Grave com :wq ou Ctrl+S.':'Press Esc, then use i, a, o, dd, yy, p, u, x, gg, G, 0, $, w, b, >> and <<. Save with :wq or Ctrl+S.',
  quiet:true,
  normal(f,on){if(on){block(f);keys=''}else f.setSelectionRange(f.selectionStart,f.selectionStart)},
  /** Modo de inserção: devolve true quando tratou a tecla. */
  insert(e,f){
   const p=f.selectionStart,v=f.value;
   if(e.key==='Tab'){if(e.shiftKey){const [a]=line(v,p),n=/^ {0,2}/.exec(v.slice(a))[0].length;f.setRangeText('',a,a+n);f.setSelectionRange(Math.max(a,p-n),Math.max(a,p-n))}else f.setRangeText('  ',p,f.selectionEnd,'end');f.dispatchEvent(new Event('input'));return true}
   if(e.key==='Enter'){const [a]=line(v,p),pad=/^ */.exec(v.slice(a,p))[0];f.setRangeText('\n'+pad,p,f.selectionEnd,'end');f.dispatchEvent(new Event('input'));return true}
   return false;
  },
  /** Modo normal: devolve true quando tratou a tecla. setInsert() volta ao modo de inserção. */
  command(e,f,setInsert){
   const v=f.value,p=f.selectionStart,[a,b]=line(v,p),k=e.key;
   if(k.length>1&&!/^Arrow|^Home$|^End$|^Backspace$/.test(k))return false;
   keys+=k.length>1?'':k;
   const m=/^(\d*)(.*)$/.exec(keys),n=+m[1]||1,cmd=k.length>1?{ArrowLeft:'h',ArrowRight:'l',ArrowUp:'k',ArrowDown:'j',Home:'0',End:'$',Backspace:'h'}[k]:m[2];
   if(k.length===1&&(cmd===''||['d','y','g','>','<','r'].includes(cmd)))return true;   // espera a próxima tecla
   const wide=(count=n)=>{let to=b;for(let i=1;i<count&&to<v.length;i++)to=line(v,to+1)[1];return to},down=d=>{let s=a,c=p-a;for(let i=0;i<n;i++){if(d>0){const e2=line(v,s)[1];if(e2>=v.length)break;s=e2+1}else{if(!s)break;s=line(v,s-1)[0]}}return Math.min(s+c,Math.max(s,line(v,s)[1]-1))};
   const put=(at,text)=>{setInsert();f.setRangeText(text,at,at,'end');f.dispatchEvent(new Event('input'))},enter=at=>{setInsert();f.setSelectionRange(at,at)},pad=/^ */.exec(v.slice(a,b))[0];
   const run={
    h:()=>move(f,Math.max(a,p-n)),l:()=>move(f,Math.min(Math.max(a,b-1),p+n)),j:()=>move(f,down(1)),k:()=>move(f,down(-1)),
    '0':()=>move(f,a),'^':()=>move(f,a+pad.length),$:()=>move(f,Math.max(a,b-1)),gg:()=>{const at=v.split('\n').slice(0,(+m[1]||1)-1).join('\n').length;move(f,at?at+1:0)},G:()=>{const l=v.replace(/\n$/,'').split('\n'),to=m[1]?+m[1]:l.length;move(f,to<2?0:l.slice(0,to-1).join('\n').length+1)},
    w:()=>{let at=p;for(let i=0;i<n;i++){const x=/^(?:\w+|[^\w\s]+)?\s*/.exec(v.slice(at))[0].length;at+=x||1}move(f,at)},b:()=>{let at=p;for(let i=0;i<n;i++)at=v.slice(0,at).replace(/(?:\w+|[^\w\s]+)?\s*$/,m2=>m2.trim()?'':'').length;move(f,at)},
    i:()=>enter(p),a:()=>enter(Math.min(b,p+1)),I:()=>enter(a+pad.length),A:()=>enter(b),o:()=>{undo.push([v,p]);put(b,'\n'+pad)},O:()=>{undo.push([v,p]);setInsert();f.setRangeText(pad+'\n',a,a,'start');f.setSelectionRange(a+pad.length,a+pad.length);f.dispatchEvent(new Event('input'))},
    x:()=>{if(p<b)change(f,p,Math.min(b,p+n),'')},D:()=>change(f,p,b,'',Math.max(a,p-1)),C:()=>{undo.push([v,p]);setInsert();f.setRangeText('',p,b);f.dispatchEvent(new Event('input'))},
    dd:()=>{const to=wide();yank=v.slice(a,to);change(f,to<v.length?a:Math.max(0,a-1),Math.min(v.length,to+(to<v.length?1:0)),'',to<v.length?a:line(v,Math.max(0,a-1))[0])},dw:()=>{const x=/^(?:\w+|[^\w\s]+)?[^\S\n]*/.exec(v.slice(p,b))[0].length;change(f,p,p+(x||1),'')},'d$':()=>change(f,p,b,'',Math.max(a,p-1)),dG:()=>{yank=v.slice(a).replace(/\n$/,'');change(f,Math.max(0,a-1),v.length,'')},
    yy:()=>{yank=v.slice(a,wide())},p:()=>{if(yank)change(f,b,b,('\n'+yank).repeat(n),b+1)},P:()=>{if(yank)change(f,a,a,(yank+'\n').repeat(n),a)},
    '>>':()=>change(f,a,wide(),v.slice(a,wide()).replace(/^(?=.)/gm,'  '),a),'<<':()=>change(f,a,wide(),v.slice(a,wide()).replace(/^ {1,2}/gm,''),a),
    u:()=>{const old=undo.pop();if(old){f.value=old[0];move(f,old[1]);f.dispatchEvent(new Event('input'))}}
   }[cmd]||(/^r.$/.test(cmd)&&p<b?()=>change(f,p,p+1,cmd[1],p):null);
   keys='';run?.();return k!==':'&&k!=='Escape';
  }
 };
};
})();
