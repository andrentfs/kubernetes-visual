// Glossário (data/glossary.js): toda lição tem termo, e cada termo abre no passo que fala dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSite, ROOT } from '../tools/load.mjs';

const w = loadSite(['i18n/labels.js', 'i18n/pt.js', 'i18n/en.js', 'data/scenes.js', 'data/glossary.js']);
const G = [...w.K8S_GLOSSARY].map(([name, also, at, url, pt, en]) => ({ name, also: also.split(',').map(x => x.trim()).filter(Boolean), at, url, pt, en }));
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const flat = x => typeof x === 'string' ? x : x && typeof x === 'object' ? Object.values(x).map(flat).join(' ') : '';

test('glossário · cada termo tem nome único, fonte oficial e definição curta nos dois idiomas', () => {
  const names = G.flatMap(t => [...new Set(t.name.split('|'))].map(norm));
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
  for (const t of G) {
    assert.match(t.url, /^(https:\/\/[^\s]+|[a-z][a-z0-9_/-]*\/)$/, t.name);
    for (const l of ['pt', 'en']) {
      assert.match(t[l], /^\S.*[.?]$/, t.name + ' ' + l);
      assert.ok(t[l].length <= 130, `${t.name} ${l}: ${t[l].length} caracteres`);
    }
    assert.notEqual(t.pt, t.en, t.name);
  }
});

test('glossário · o passo indicado fala do termo em português e em inglês', () => {
  const wrong = [];
  for (const t of G) {
    if (t.at === 'sim/scaling') { assert.match(readFileSync(ROOT + '/js/sim/scaling-ui.js', 'utf8'), new RegExp(t.name)); continue; }
    const [id, n] = t.at.split('-'), names = t.name.split('|');
    ['pt', 'en'].forEach((l, i) => {
      const step = w.TXT[l].les[id]?.steps[n - 1];
      assert.ok(step, t.name + ' → ' + t.at);
      const text = norm(flat(step)), name = (names[i] || names[0]).split(/ \(|\) ?/).filter(Boolean);
      if (![...name, ...t.also].some(x => text.includes(norm(x)))) wrong.push(`${l} ${t.name} → ${t.at}`);
    });
  }
  assert.deepEqual(wrong, []);
});

test('glossário · nenhuma lição fica de fora', () => {
  // “Juntando tudo” só revisa: não apresenta termo novo.
  const missing = [...w.LESSON_ORDER].filter(id => id !== 'tudo' && !G.some(t => t.at.startsWith(id + '-')));
  assert.deepEqual(missing, [], 'Inclua os termos novos em data/glossary.js');
});
