import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, statSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadSite, ROOT} from '../tools/load.mjs';

const parts = loadSite([]).K8S_scriptParts;
test('ADR-078 · módulos executáveis aparecem uma vez e permanecem pequenos', () => {
  const entries = ['i18n/pt.js','i18n/en.js','data/lab/tasks.js','js/lab/ui.js'];
  const expected = new Set(entries);
  for (const folder of ['i18n/pt','i18n/en','data/lab/tasks','js/lab']) {
    for (const file of readdirSync(resolve(ROOT, folder))) {
      if (!file.endsWith('.js') || (folder === 'js/lab' && !file.startsWith('ui-'))) continue;
      expected.add(folder+'/'+file);
    }
  }
  const files = parts(entries);
  assert.deepEqual(new Set(files), expected);
  assert.equal(files.length, expected.size);
  for (const file of files) assert.ok(statSync(resolve(ROOT, file)).size <= 50*1024, file);
  assert.deepEqual(parts(['i18n/pt.js']).map(f => f.replace('/pt','/en')), parts(['i18n/en.js']));
});

test('ADR-078 · tarefas na ordem do índice publicado, sem repetições', () => {
  const {K8SLAB, K8SLABTASKS} = loadSite(['data/lab/tasks.js','data/lab/index.js']);
  assert.deepEqual(Array.from(K8SLAB.tasks, x => x.id), Object.keys(K8SLABTASKS));
});
