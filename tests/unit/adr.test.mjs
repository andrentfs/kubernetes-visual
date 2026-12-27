import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {ROOT} from '../tools/load.mjs';

test('A tabela do índice inclui cada ADR uma vez e aponta para arquivos locais existentes',()=>{
  const dir=resolve(ROOT,'docs/adr');
  const files=readdirSync(dir).filter(f=>/^ADR-\d+.*\.md$/.test(f)).sort();
  const index=readFileSync(resolve(dir,'README.md'),'utf8');
  const listed=[...index.matchAll(/^\| \[[^\]]+\]\((ADR-[^)]+\.md)\)/gm)].map(m=>m[1]);
  assert.deepEqual(listed.sort(),files);
  assert.equal(new Set(files.map(f=>f.split('-')[1])).size,files.length);
  for(const file of [...files,'README.md','../VALIDACAO-LOCAL.md']){
    const path=resolve(dir,file);
    const md=readFileSync(path,'utf8');
    for(const [,link] of md.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)){
      if(/^https?:/.test(link))continue;
      assert.ok(existsSync(resolve(dirname(path),link)),file+' → '+link);
    }
  }
});
