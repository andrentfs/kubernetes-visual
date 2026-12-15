// Páginas estáticas por lição (ADR-005): existem, estão atualizadas e têm os metadados certos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, loadSite } from '../tools/load.mjs';
import { build, BASE } from '../../scripts/gen-lesson-pages.mjs';

const files = build();
const { LESSON_ORDER } = loadSite(['data/scenes.js']);

test('páginas e sitemap no disco estão iguais ao gerador (rode node scripts/gen-lesson-pages.mjs)', () => {
  for (const [p, c] of Object.entries(files)) {
    assert.ok(existsSync(resolve(ROOT, p)), `falta ${p}`);
    assert.equal(readFileSync(resolve(ROOT, p), 'utf8'), c, `${p} desatualizado`);
  }
});

test('uma página por lição em cada idioma, com canonical, hreflang, Open Graph e link para a lição interativa', () => {
  for (const id of LESSON_ORDER) for (const [lang, path, up] of [['pt', `licao/${id}/`, '../../'], ['en', `en/lesson/${id}/`, '../../../']]) {
    const h = files[path + 'index.html'];
    assert.ok(h, `${lang} ${id}`);
    assert.ok(h.includes(`<link rel="canonical" href="${BASE}${path}">`), `${path} canonical`);
    assert.ok(h.includes('hreflang="pt-BR"') && h.includes('hreflang="en"') && h.includes('hreflang="x-default"'), `${path} hreflang`);
    assert.ok(/<meta property="og:title" content="[^"]+">/.test(h) && /<meta name="description" content="[^"]{30,}">/.test(h), `${path} meta`);
    assert.ok(h.includes(`href="${up}?lang=${lang}#${id}-1"`), `${path} link interativo`);
    JSON.parse(h.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  }
});

test('sitemap lista a raiz e as 2 versões de cada lição', () => {
  const n = (files['sitemap.xml'].match(/<loc>/g) || []).length;
  assert.equal(n, 1 + LESSON_ORDER.length * 2);
});

test('ADR-010 · somente idiomas disponíveis participam da escolha e das páginas',()=>{
  const {K8SLocales:{choose,supports,codes,languages}}=loadSite(['js/locales.js']);
  assert.deepEqual([...codes],['pt','en']);
  assert.equal(choose('pt','en','en-GB'),'pt');
  assert.equal(choose('my','pt','en-US'),'pt');
  assert.equal(choose('','xx','pt-BR'),'pt');
  assert.equal(choose(null,null,'my-MM'),'en');
  for(const invalid of ['my','constructor','../pt','__proto__'])assert.equal(supports(invalid),false);
  for(const code of codes){
    const locale=languages[code];
    assert.ok(files[locale.path+'intro/index.html'].includes('lang="'+locale.html+'"'));
  }
});

test('ADR-010 · lista lacunas por questão e detecta variáveis perdidas no rascunho',async()=>{
  const {untranslated,draftCoverage}=await import('../tools/locale-audit.mjs');
  assert.deepEqual(untranslated({a:'{v} on {d}',b:['ok','why']},{a:'{d} {v}',b:['ok',' ']}),['b.1']);
  assert.deepEqual(untranslated({a:'{v}'},{a:'texto'}),['a']);
  const groups=draftCoverage();
  assert.ok(groups.intro&&groups.interface);
  assert.equal(Object.keys(groups).length,LESSON_ORDER.length+1);
});

test('ADR-010 · catálogo por ID preserva gabarito e usa opção original se a lista for parcial',()=>{
  const {K8SLocales:L}=loadSite(['js/locales.js']);
  const source=[{id:'a',q:{en:'question'},why:{en:'why'},opts:[{en:'one'},{en:'two'}],ans:1}];
  const [draft]=L.translateQuestions(source,{a:{q:'texto',ans:0,opts:['a','b']}},'my');
  assert.equal(draft.ans,1);
  assert.equal(draft.q.my,'texto');
  assert.equal(draft.opts[1].my,'b');
  assert.equal(source[0].q.my,undefined);
  for(const opts of [['a'],['a','a'],['a',' ']]){
    assert.equal(L.translateQuestions(source,{a:{opts}},'my')[0].opts,source[0].opts);
  }
});

test('ADR-005 · omite a última alteração quando não há data por página',()=>{
  assert.equal(files['sitemap.xml'].includes('<lastmod>'),false);
});

test('ADR-010 · prévia pública contém 34 aulas e mantém as nove perguntas da introdução em ordem',async()=>{
 const {reviewPages}=await import('../../scripts/review-my.mjs');
 const {reviewGroups}=await import('../tools/locale-audit.mjs');
 const previews=reviewPages(),groups=reviewGroups();
 assert.equal(Object.keys(previews).length,36);
 assert.match(previews['index.html'],/issues\/1"/);
 assert.match(previews['intro.html'],/href="#les.intro.t"/);
 for(const html of Object.values(previews)){
  assert.match(html,/Content-Security-Policy/);
  assert.match(html,/noindex,nofollow/);
  assert.doesNotMatch(html,/<script/i);
 }
 for(const id of LESSON_ORDER){
  assert.ok(previews['index.html'].includes('href="'+id+'.html"'));
  assert.match(previews[id+'.html'],/noindex,nofollow/);
  assert.doesNotMatch(previews[id+'.html'],/<script/i);
 }
 assert.ok(groups.intro.some(row=>row.path==='les.intro.t'&&row.valid));
 assert.ok(groups.intro.some(row=>/^recall\..+\.q$/.test(row.path)&&row.valid));
 assert.match(previews['intro.html'],/lang="my"/);
 assert.match(previews['cluster.html'],/EN fallback/);
 assert.ok(!files['sitemap.xml'].includes('/my/'));
 const w=loadSite(['i18n/labels.js','i18n/en.js','drafts/my/my.js','drafts/my/my-data.js','data/recall/exams.js','data/recall/m01.js']);
 assert.deepEqual(w.TXT.my.les.intro.goals.map(g=>g[1]),w.TXT.en.les.intro.goals.map(g=>g[1]));
 for(const [id,draft] of Object.entries(w.RECALL_MY)){
  const q=w.RECALL.find(item=>item.id===id);
  assert.ok(q,id);
  assert.equal(draft.opts?.length,q.opts?.length);
  assert.ok(Object.keys(draft).every(k=>['q','why','opts'].includes(k)));
 }
});
