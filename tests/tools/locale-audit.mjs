// ADR-010. Public packages contain i18n/, never drafts/.
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROOT,loadSite} from './load.mjs';

export function translationRows(source,draft,path=''){
  if(typeof source==='string'){
    if(!source.trim())return [];
    const variables=s=>s.match(/\{[\w-]+\}/g)?.sort().join('|')||'';
    const valid=typeof draft==='string'&&!!draft.trim()&&variables(draft)===variables(source);
    return [{path,source,draft:typeof draft==='string'?draft:'',valid}];
  }
  if(!source||typeof source!=='object')return [];
  return Object.entries(source).flatMap(([key,value])=>
    translationRows(value,draft?.[key],path?path+'.'+key:key));
}

export function untranslated(...args){
  return translationRows(...args).filter(row=>!row.valid).map(row=>row.path);
}

export function reviewGroups(){
  const modules=Array.from({length:7},(_,i)=>'data/recall/m0'+(i+1)+'.js');
  const files=['drafts/my/my.js','drafts/my/my-data.js'].filter(f=>existsSync(resolve(ROOT,f)));
  const w=loadSite(['js/locales.js','i18n/labels.js','i18n/en.js','data/recall/exams.js',...modules,...files]);
  const source=w.TXT.en,draft=w.TXT.my;
  const {les,cap,...common}=source;
  const groups={interface:translationRows(common,draft)};
  for(const [id,lesson] of Object.entries(les)){
    groups[id]=[...translationRows(lesson,draft?.les?.[id],'les.'+id),
      ...translationRows(cap?.[id],draft?.cap?.[id],'cap.'+id)];
  }
  // Use the same option-count and uniqueness constraints as the site.
  for(const q of w.K8SLocales.translateQuestions(w.RECALL,w.RECALL_MY,'my')){
    const pair=lang=>({q:q.q[lang],why:q.why[lang],opts:q.opts?.map(o=>o[lang])});
    groups[q.les].push(...translationRows(pair('en'),pair('my'),'recall.'+q.id));
  }
  return groups;
}

export function draftCoverage(){
  return Object.fromEntries(Object.entries(reviewGroups()).map(([key,rows])=>
    [key,rows.filter(row=>!row.valid).map(row=>row.path)]));
}
