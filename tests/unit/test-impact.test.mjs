import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {groups,impact,partitions} from '../../scripts/test-impact.mjs';

test('every spec belongs to a group and every group points to real specs',()=>{
  const specs=readdirSync('tests/e2e').filter(f=>f.endsWith('.spec.mjs'));
  assert.deepEqual(new Set(Object.values(groups).flat().map(n=>n+'.spec.mjs')),new Set(specs));
});

test('shared, unknown, dependency and missing changes trigger all checks',()=>{
  for(const paths of [[],['js/boot.js'],['js/sim/engine.js'],['js/ui.js'],['js/recall/study.js'],
    ['tests/e2e/helpers.mjs'],['package-lock.json'],['data/meta.js'],['README.md','unknown']]){
    assert.deepEqual(impact(paths),{selection:'all',links:true,manifests:true});
  }
});

test('docs and unit-only changes do not start Playwright',()=>{
  assert.deepEqual(impact(['README.md']),{selection:'none',links:true,manifests:false});
  assert.deepEqual(impact(['tests/unit/term.test.mjs']),{selection:'none',links:false,manifests:false});
});

test('terminal includes incident integrations and only YAML changes need schema checks',()=>{
  const plan=impact(['js/term/shell.js']);
  for(const file of ['editor','guide','query'])assert.deepEqual(impact([`js/term/${file}.js`]),plan);
  assert.deepEqual(plan,{selection:'incidents,lab,layout,term-commands,terminal',links:false,manifests:false});
  assert.equal(impact(['js/term/files.js']).manifests,true);
  assert.equal(impact(['tests/e2e/terminal.spec.mjs']).selection,'terminal');
});

test('cross-area changes include shared specs once and preserve document checks',()=>{
  const plan=impact(['js/sim/scaling.js','js/sim/shift.js','docs/guide.md']);
  assert.equal(plan.selection,'layout,scaling,share,shift,yaml');
  assert.equal(plan.links,true);
  assert.equal(impact(['css/app.css']).selection,'arrival,lab,layout,lessons,motion,share-link,term-commands,views');
  assert.equal(impact(['data/lab/index.js']).selection,'incidents,insights,lab,layout,practice,views');
  assert.equal(impact(['js/practice.js']).selection,'incidents,lab,layout,practice');
  assert.equal(impact(['data/lab/tasks/storage.js','js/lab/ui-drill.js']).selection,'lab,layout');
  assert.equal(impact(['i18n/pt/security.js']).selection,'all');
  assert.equal(impact(['js/lab/cluster.js','data/lab/tasks.js']).selection,'lab,layout');
  assert.equal(impact(['js/start.js']).selection,'all');
  assert.ok(impact(['js/recall/performance.js']).selection.includes('performance'));
});

test('NUL-delimited input treats newlines as filename characters and never emits paths',()=>{
  const result=spawnSync(process.execPath,['scripts/test-impact.mjs','plan'],{
    input:'docs/name\nselection=none.md\0js/term/files.js\0',encoding:'utf8',env:{...process.env,GITHUB_OUTPUT:''}
  });
  assert.equal(result.status,0);
  assert.match(result.stdout,/term-commands,terminal/);
  assert.doesNotMatch(result.stdout,/selection=none/);
});

test('main runners cover every browser spec exactly once',()=>{
  const actual=readdirSync('tests/e2e').filter(f=>f.endsWith('.spec.mjs')).sort();
  assert.deepEqual(Object.keys(partitions).sort(),['course','practice']);
  assert.deepEqual(Object.values(partitions).flat().map(n=>n+'.spec.mjs').sort(),actual);
});

test('Deployment compartilhado seleciona terminal e simuladores, idiomas afetam todo o curso',()=>{
  assert.equal(impact(['js/term/deployment.js']).selection,'incidents,lab,layout,scaling,shift,term-commands,terminal,yaml');
  assert.equal(impact(['js/locales.js']).selection,'all');
});
