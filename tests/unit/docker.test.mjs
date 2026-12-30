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

test('a imagem do Playwright corresponde ao pacote e ao navegador do lockfile',()=>{
  const dockerfile=readFileSync(resolve(ROOT,'docker/Dockerfile.dev'),'utf8');
  const pkg=JSON.parse(readFileSync(resolve(ROOT,'package.json'),'utf8'));
  const lock=JSON.parse(readFileSync(resolve(ROOT,'package-lock.json'),'utf8'));
  const version=pkg.devDependencies['@playwright/test'];
  for(const name of ['@playwright/test','playwright','playwright-core']){
    assert.equal(lock.packages['node_modules/'+name].version,version,name+' diverge de @playwright/test');
  }
  const image=/^ARG PLAYWRIGHT_IMAGE=mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-/m.exec(dockerfile);
  assert.equal(image?.[1],version,'Atualize docker/Dockerfile.dev e @playwright/test juntos');
});
