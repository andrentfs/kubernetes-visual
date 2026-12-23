// Perguntas das lições (ADR-008): estrutura, idiomas, regra das previsões e selos de prova.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';
import { readFileSync } from 'node:fs';
// módulo de cada lição, lido de data/scenes.js (as cenas precisam do DOM; aqui basta o número do módulo)
const require_scenes = () => { const s = readFileSync(new URL('../../data/scenes.js', import.meta.url), 'utf8'), o = {};
  for (const m of s.matchAll(/\n\s*([a-z]+):\{min:\d+,lvl:'\w+',mod:(\d)/g)) o[m[1]] = +m[2]; return o; };

const MODS = [1, 2, 3, 4, 5, 6, 7].map(i => `data/recall/m0${i}.js`);
const w = loadSite(['i18n/labels.js', 'i18n/pt.js', 'i18n/en.js', 'data/scenes.js', 'data/recall/exams.js', ...MODS]);
const R = w.RECALL, EX = w.RECALL_EXAMS, LES = w.TXT.pt.les;
const ORDER = w.LESSON_ORDER;
const both = o => o && typeof o.pt === 'string' && o.pt.trim() && typeof o.en === 'string' && o.en.trim();

test('ids únicos e lição existente', () => {
  const ids = R.map(q => q.id);
  assert.equal(new Set(ids).size, ids.length, 'id repetido');
  R.forEach(q => assert.ok(LES[q.les], `${q.id}: lição ${q.les} não existe`));
});

test('cada pergunta está completa nos dois idiomas', () => {
  R.forEach(q => {
    assert.ok(['predict', 'point', 'check', 'module'].includes(q.kind), `${q.id}: kind`);
    if (q.kind === 'module') assert.ok(Number.isInteger(q.mod), `${q.id}: mod`);
    assert.ok(both(q.q), `${q.id}: pergunta PT/EN`);
    assert.ok(both(q.why), `${q.id}: explicação PT/EN`);
    if (q.kind === 'point') { assert.equal(typeof q.target, 'string', `${q.id}: target`); assert.equal(q.opts, undefined); }
    else {
      assert.ok(q.opts.length >= 3 && q.opts.length <= 4, `${q.id}: 3 ou 4 alternativas`);
      q.opts.forEach((o, i) => assert.ok(both(o), `${q.id}: alternativa ${i}`));
      assert.ok(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < q.opts.length, `${q.id}: ans`);
      const pts = q.opts.map(o => o.pt), ens = q.opts.map(o => o.en);
      assert.equal(new Set(pts).size, pts.length, `${q.id}: alternativas repetidas (PT)`);
      assert.equal(new Set(ens).size, ens.length, `${q.id}: alternativas repetidas (EN)`);
    }
  });
});

test('regra das previsões: nunca nos 2 primeiros passos, no máximo 1 a cada 4 passos', () => {
  R.filter(q => q.kind === 'predict' || q.kind === 'point').forEach(q => {
    const n = LES[q.les].steps.length;
    assert.ok(Number.isInteger(q.step) && q.step >= 1 && q.step <= n, `${q.id}: passo ${q.step} fora da lição (${n})`);
    if (q.kind === 'predict') assert.ok(q.step >= 3, `${q.id}: previsão nos 2 primeiros passos`);
  });
  Object.keys(LES).forEach(id => {
    const n = LES[id].steps.length, p = R.filter(q => q.les === id && q.kind === 'predict').length;
    assert.ok(p <= Math.ceil(n / 4), `${id}: ${p} previsões para ${n} passos`);
  });
  // no mesmo passo, no máximo uma pergunta de cada tipo
  const seen = new Set();
  R.filter(q => q.step).forEach(q => { const k = q.les + q.step + q.kind; assert.ok(!seen.has(k), `${q.id}: duas perguntas ${q.kind} no passo ${q.step}`); seen.add(k); });
});

// Fase 2 (ADR-008): mínimos por lição. Previsões: 2 (10–13 passos) ou 3 (14+), nenhuma em lições de menos de 5 passos;
// “aponte”: 1, ou 2 com 12+ passos; “Confira se ficou”: 5. Revisão do módulo: 6 perguntas próprias por módulo.
test('todas as lições têm o mínimo de perguntas da Fase 2', () => {
  ORDER.forEach(id => {
    const n = LES[id].steps.length, of = k => R.filter(q => q.les === id && q.kind === k).length;
    const wantP = n < 5 ? 0 : n >= 14 ? 3 : 2, wantA = n < 5 ? 0 : n >= 12 ? 2 : 1;
    assert.ok(of('predict') >= wantP, `${id}: ${of('predict')} previsões (mínimo ${wantP})`);
    assert.ok(of('point') >= wantA, `${id}: ${of('point')} “aponte” (mínimo ${wantA})`);
    assert.ok(of('check') >= 5, `${id}: ${of('check')} perguntas de fim (mínimo 5)`);
  });
});

test('cada módulo tem a sua revisão, com 6 perguntas que juntam lições do módulo', () => {
  const src = require_scenes();
  const mods = [...new Set(ORDER.map(id => src[id]))];
  mods.forEach(m => {
    const own = R.filter(q => q.kind === 'module' && q.mod === m);
    assert.ok(own.length >= 6, `módulo ${m + 1}: ${own.length} perguntas de revisão`);
    own.forEach(q => assert.equal(src[q.les], m, `${q.id}: a lição ${q.les} não é do módulo ${m + 1}`));
  });
});

test('selos de prova apontam para domínios que existem, e os pesos somam 100%', () => {
  Object.entries(EX).forEach(([k, e]) => assert.equal(Object.values(e.d).reduce((a, d) => a + d.w, 0), 100, `${k}: pesos`));
  R.forEach(q => (q.exam || []).forEach(([ex, d, sub]) => {
    assert.ok(EX[ex], `${q.id}: prova ${ex}`);
    assert.ok(EX[ex].d[d], `${q.id}: domínio ${ex}/${d}`);
    assert.equal(typeof sub, 'string', `${q.id}: subtema`);
  }));
});

test('a resposta certa não se entrega pelo tamanho', () => {
  for (const lang of ['pt', 'en']) {
    const qs = R.filter(q => q.opts);
    const long = qs.filter(q => {
      const L = q.opts.map(o => o[lang].length), c = L[q.ans];
      return c > 1.25 * Math.max(...L.filter((_, i) => i !== q.ans));
    });
    assert.ok(long.length / qs.length <= 0.25,
      `${lang}: ${long.length}/${qs.length} com a certa bem mais longa: ${long.slice(0, 8).map(q => q.id).join(', ')}`);
  }
});

test('ADR-045 · gabaritos corrigidos seguem a lição', () => {
  const right = id => { const q = R.find(x => x.id === id); return q.opts[q.ans]; };
  // Tolerância padrão de 300 s, ensinada em pods-10.
  assert.match(LES.pods.steps[9].p.join(' '), /5 minutos/);
  assert.match(right('pods-c4').pt, /5 minutos/); assert.match(right('pods-c4').en, /5 minutes/);
  // Um podSelector sozinho só alcança o namespace da política (netpol-5 e netpol-7).
  assert.match(right('netpol-p2').pt, /namespace da política/); assert.match(right('netpol-p2').en, /policy’s namespace/);
  for (const lang of ['pt', 'en']) assert.doesNotMatch(JSON.stringify(w.TXT[lang].les.netpol), /app=web (de qualquer|in any) namespace/);
});
