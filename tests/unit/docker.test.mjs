import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROOT} from '../tools/load.mjs';

// O serviço `site` do compose (make up) e a imagem fechada (make preview) usam o mesmo nginx.
// O Dependabot atualiza os dois, mas em PRs separados: este teste pega quando só um entrou.
test('make up e make preview usam a mesma versão do nginx',()=>{
  const from=/^FROM\s+(nginx:\S+)/m.exec(readFileSync(resolve(ROOT,'Dockerfile'),'utf8'))?.[1];
  const compose=readFileSync(resolve(ROOT,'docker-compose.yml'),'utf8');
  const site=/^\s{2}site:\s*\n(?:\s{4}.*\n)*?\s{4}image:\s*(\S+)/m.exec(compose)?.[1];
  assert.ok(from,'FROM nginx:… não encontrado no Dockerfile');
  assert.ok(site,'image do serviço site não encontrada no docker-compose.yml');
  assert.equal(site,from);
});
