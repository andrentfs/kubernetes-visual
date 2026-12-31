// ADR-040. Only these known group names and spec paths can reach Playwright.
import { readFileSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const groups = {
  layout: ['layout','views','motion'],
  terminal: ['terminal','term-commands','incidents','lab','layout'],
  scaling: ['scaling','shift','yaml','layout'],
  sre: ['shift','scaling','share','layout'],
  review: ['recall','study','training','performance','insights','knowledge','share','quiz','layout'],
  simulations: ['sim','packet','disruptions','incidents','yaml','layout'],
  practice: ['practice','incidents','layout'],
  quiz: ['quiz','recall','views','layout'],
  lessons: ['arrival','lessons','views','motion','term-commands','share-link','layout'],
  pages: ['share-link','csp'],
  lab: ['lab','layout'],
  labIndex: ['insights','views'],
  security: ['csp'],
};
// Main runners are disjoint. Local impact groups intentionally overlap.
export const partitions = {
  course: ['arrival','csp','layout','lessons','motion','views','quiz','recall','share-link'],
  practice: ['disruptions','incidents','insights','knowledge','lab','packet','performance','practice','scaling',
    'share','shift','sim','study','term-commands','terminal','training','yaml'],
};
const rules = [
  [/^data\/lab\/index\.js$/, ['lab','labIndex','practice']],
  [/^(?:data\/lab\/tasks\/|js\/lab\/ui-)[a-z]+\.js$/, ['lab']],
  [/^(js|data)\/lab\/[a-z]+\.js$/, ['lab']],
  [/^js\/term\/deployment\.js$/, ['terminal','scaling']],
  [/^css\/app\.css$/, ['layout','lessons','lab']],
  [/^js\/term\/(engine|completion|shell|files|practice|lessons|query|jsonpath|objects|guide|editor)\.js$/, ['terminal']],
  [/^js\/sim\/scaling(-ui)?\.js$/, ['scaling']],
  [/^js\/practice\.js$/, ['practice','lab']],
  [/^js\/sim\/shift\.js$/, ['sre']],
  [/^js\/sim\/yaml\.js$/, ['scaling','lessons']],
  [/^js\/sim\/(incidents|incident-ui|catalog)\.js$/, ['terminal','simulations','review']],
  [/^js\/sim\/(nodefail|disruptions|packet|packet-ui|compare)\.js$/, ['simulations']],
  [/^js\/recall\/(performance|map|insights|training-ui|study-ui|exchange|activity)\.js$/, ['review']],
  [/^js\/ai-share\.js$/, ['review','sre']],
  [/^(js\/open-step\.js|assets\/og\/.+)$/, ['pages']],
  [/^js\/quiz\/ui\.js$/, ['quiz','review']],
];
const known = new Set(Object.values(groups).flat());
export function impact(paths) {
  const specs = new Set();
  let links = false, manifests = false;
  const full = {selection:'all',links:true,manifests:true};
  if (!paths.length) return full;
  for (const path of paths) {
    if (/\.md$/i.test(path) || path.startsWith('docs/')) { links=true; continue; }
    if (/^tests\/unit\/[^/]+\.test\.mjs$/.test(path)) continue;
    const spec = /^tests\/e2e\/([a-z-]+)\.spec\.mjs$/.exec(path)?.[1];
    if (known.has(spec)) { specs.add(spec); continue; }
    const rule = rules.find(([pattern])=>pattern.test(path));
    if (!rule) return full;
    if (path==='js/term/files.js') manifests=true;
    for (const group of rule[1]) for (const name of groups[group]) specs.add(name);
  }
  return {selection:[...specs].sort().join(',') || 'none',links,manifests};
}

function report(plan) {
  console.log('E2E · '+plan.selection+' | Kubernetes · '+plan.manifests+' | Markdown · '+plan.links);
  if (process.env.GITHUB_OUTPUT) {
    for (const [key,value] of Object.entries(plan)) appendFileSync(process.env.GITHUB_OUTPUT,key+'='+value+'\n');
  }
}
function run(selection) {
  console.log('E2E · '+selection);
  if (selection==='none') return;
  const names=selection==='all'?[]:selection.split(',');
  if (names.some(name=>!known.has(name))) throw Error('Invalid test selection');
  const args=names.map(name=>'tests/e2e/'+name+'\\.spec\\.mjs$');
  const result=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test',...args],{stdio:'inherit'});
  if (result.error) throw result.error;
  process.exitCode=result.status??1;
}
if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const [mode,value]=process.argv.slice(2);
  if (mode==='run') run(value || 'all');
  else if (mode==='partition' && Object.hasOwn(partitions,value)) run(partitions[value].join(','));
  else if (mode==='group' && Object.hasOwn(groups,value)) run(groups[value].join(','));
  else if (mode==='plan'||mode==='changed') {
    const paths=readFileSync(0,'utf8').split('\0').filter(Boolean);
    const plan=impact(paths);
    report(plan);
    if (mode==='changed') run(plan.selection);
  } else throw Error('Expected plan, changed, run, partition NAME or group NAME');
}
