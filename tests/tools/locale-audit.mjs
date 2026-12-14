// ADR-010. Compare unpublished translations without enabling them in the UI.
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROOT,loadSite} from './load.mjs';

export function untranslated(source,draft,path=''){
  if(typeof source==='string'){
    if(!source.trim())return [];
    const variables=s=>s.match(/\{[\w-]+\}/g)?.sort().join('|')||'';
    return typeof draft==='string'&&draft.trim()&&variables(draft)===variables(source)?[]:[path];
  }
  if(!source||typeof source!=='object')return [];
  return Object.entries(source).flatMap(([key,value])=>
    untranslated(value,draft?.[key],path?path+'.'+key:key));
}

export function draftCoverage(){
  const modules=Array.from({length:7},(_,i)=>'data/recall/m0'+(i+1)+'.js');
  const files=['i18n/my.js','i18n/my-data.js'].filter(f=>existsSync(resolve(ROOT,f)));
  const w=loadSite(['i18n/labels.js','i18n/en.js','data/recall/exams.js',...modules,...files]);
  const source=w.TXT.en,draft=w.TXT.my;
  const {les,cap,...common}=source;
  const groups={interface:untranslated(common,draft)};
  for(const [id,lesson] of Object.entries(les)){
    groups[id]=[...untranslated(lesson,draft?.les?.[id],'les.'+id),
      ...untranslated(cap?.[id],draft?.cap?.[id],'cap.'+id)];
  }
  for(const q of w.RECALL){
    const original={q:q.q.en,why:q.why.en,opts:q.opts?.map(o=>o.en)};
    groups[q.les].push(...untranslated(original,w.RECALL_MY?.[q.id],'recall.'+q.id));
  }
  return groups;
}
