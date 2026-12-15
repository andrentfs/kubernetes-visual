// Public draft review pages for ADR-010. No scripts, network requests or public sitemap.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reviewGroups} from '../tests/tools/locale-audit.mjs';
import {loadSite,ROOT} from '../tests/tools/load.mjs';

import {esc} from './gen-lesson-pages.mjs';
const page=(name,body)=>`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} · MY review</title>
<style>
body{font:16px/1.55 system-ui;background:#fbf7ef;color:#231f19;margin:0 auto;padding:20px;max-width:1060px;overflow-wrap:anywhere}
:lang(my){font:17px/1.95 'Noto Sans Myanmar','Myanmar Text',sans-serif}
a{color:#185737;text-underline-offset:3px}small,code{color:#5f5247}
h1{font-size:25px;margin:12px 0}h2{font-size:20px}p{margin:8px 0}
article:target{background:#fff4cc;outline:2px solid #975809}article{scroll-margin:12px}article,li{padding:10px 0;border-bottom:1px solid #d6ccba}
section{display:grid;grid-template-columns:1fr 1fr;gap:24px}section>*{min-width:0}
aside{background:#f8e6bc;padding:10px 16px;border-left:4px solid #975809}
.missing{color:#824211}nav{display:flex;gap:18px;flex-wrap:wrap}
@media(max-width:680px){section{grid-template-columns:1fr;gap:0}body{padding:12px}}
</style></head><body><main>
<aside>Unreviewed draft · <span lang="my">ဘာသာပြန်ကို စစ်ဆေးရန် လိုအပ်ပါသည်။</span></aside>
${body}</main></body></html>\n`;

export function reviewPages(){
 const groups=reviewGroups(),files={};
 const w=loadSite(['data/scenes.js','i18n/labels.js','i18n/en.js','drafts/my/my.js']);
 const scenes=w.buildScenes(new Proxy({}, {get:()=>()=>[0,0]}));
 const ids=['interface',...w.LESSON_ORDER];
 const name=id=>id==='interface'?'Interface':w.TXT.en.les[id].t;
 const link=id=>`<a href="${id}.html">${esc(name(id))}</a>`;
 const counts=id=>groups[id].filter(r=>r.valid).length+' / '+groups[id].length+' fields available for review';
 const item=id=>`<li>${link(id)} · <small>${counts(id)}</small>${id==='interface'?'':`<div lang="my">${esc(w.TXT.my.les[id]?.t||'')}</div>`}</li>`;
 files['index.html']=page('Kubernetes Visual',`<h1>Kubernetes Visual · EN / MY</h1>
 <p lang="my">မြန်မာဘာသာပြန် မူကြမ်းကို အင်္ဂလိပ်မူရင်းနှင့် နှိုင်းယှဉ်ပြီး စစ်ဆေးပေးပါ။ ပြင်ဆင်လိုသည့် စာသားနှင့် သက်ဆိုင်ရာ လင့်ခ်ကို ပေးပို့နိုင်ပါသည်။</p>
 <h2>Start here</h2>
 <nav><a href="intro.html">Review the introduction</a><a href="interface.html">Review interface text</a></nav>
 <p>The remaining lessons have draft titles only. Review a module at a time. Each row has a field ID, the English source and a draft or an English fallback. Numeric values and technical names can match. KCNA and KCSA exams stay in English.</p>
 <p>To suggest a correction, select the field ID, copy the page URL and share it with your suggested wording in <a href="https://github.com/andrentfs/kubernetes-visual/issues/1">GitHub issue #1</a>. Comments there are public.</p>
 <ul>${item('interface')}</ul>`+w.TXT.en.mods.map((title,m)=>`<h2>0${m+1} · ${esc(title)}</h2><ul>${w.LESSON_ORDER.filter(id=>scenes[id].mod===m).map(item).join('')}</ul>`).join(''));
 for(const [i,id] of ids.entries()){
  files[id+'.html']=page(name(id),`<h1>${esc(name(id))}</h1><nav><a href="index.html">All modules</a>${i?link(ids[i-1]):''}${ids[i+1]?link(ids[i+1]):''}</nav>
  <p>${counts(id)}</p>`+groups[id].map(({path,source,draft,valid})=>
    `<article id="${esc(path)}"><a href="#${esc(encodeURIComponent(path))}"><code>${esc(path)}</code></a><section><p>${esc(source)}</p>${valid?
      `<p lang="my">${esc(draft)}</p>`:`<p class="missing">${draft?'Check placeholders · '+esc(draft):'EN fallback · '+esc(source)}</p>`}</section></article>`).join(''));
 }
 return files;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const publish=process.argv[2]==='--pages';
 const dir=publish?join(ROOT,'build','pages','review-my'):join(ROOT,'build','review-my');
 mkdirSync(dir,{recursive:!publish});
 for(const [key,body] of Object.entries(reviewPages()))writeFileSync(join(dir,key),body);
 console.log(join(dir,'index.html'));
}
