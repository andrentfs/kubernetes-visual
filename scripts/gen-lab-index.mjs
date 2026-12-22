// Gera data/lab/index.js a partir de data/lab/tasks.js: só o título, a lição e a competência de cada tarefa do laboratório
// prático (ADR-044). As páginas que apenas apontam para as tarefas carregam o índice, e não os enunciados.
// node scripts/gen-lab-index.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { loadSite } from '../tests/tools/load.mjs';

const file = new URL('../data/lab/index.js', import.meta.url);
const { tasks } = loadSite(['data/lab/tasks.js']).K8SLAB;
const text = `/* Kubernetes Visual — data/lab/index.js (ADR-044)
   Índice das tarefas do laboratório prático: id → [título em português, em inglês, lição, competência em cada currículo].
   Gerado por scripts/gen-lab-index.mjs: não edite à mão. */
window.K8SLABTASKS={
${tasks.map(t => JSON.stringify(t.id) + ':' + JSON.stringify([...t.title, t.lesson, t.at])).join(',\n')}
};
`;
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== text) { console.error('data/lab/index.js está desatualizado. Rode: node scripts/gen-lab-index.mjs'); process.exit(1); }
} else writeFileSync(file, text);
