// Perguntas das lições (ADR-008): estrutura, idiomas, regra das previsões e selos de prova.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';

const w = loadSite(['i18n/labels.js', 'i18n/pt.js', 'i18n/en.js', 'data/recall.js']);
const R = w.RECALL, EX = w.RECALL_EXAMS, LES = w.TXT.pt.les;
const PILOT = ['intro', 'cluster', 'images'];
const both = o => o && typeof o.pt === 'string' && o.pt.trim() && typeof o.en === 'string' && o.en.trim();

test('ids únicos e lição existente', () => {
  const ids = R.map(q => q.id);
  assert.equal(new Set(ids).size, ids.length, 'id repetido');
  R.forEach(q => assert.ok(LES[q.les], `${q.id}: lição ${q.les} não existe`));
});

test('cada pergunta está completa nos dois idiomas', () => {
  R.forEach(q => {
    assert.ok(['predict', 'point', 'check'].includes(q.kind), `${q.id}: kind`);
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
  R.filter(q => q.kind !== 'check').forEach(q => {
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

test('piloto (módulo 01): cada lição tem previsão, “aponte” e pelo menos 2 perguntas de fim', () => {
  PILOT.forEach(id => {
    const of = k => R.filter(q => q.les === id && q.kind === k).length;
    assert.ok(of('predict') >= 1, `${id}: sem previsão`);
    assert.ok(of('point') >= 1, `${id}: sem “aponte”`);
    assert.ok(of('check') >= 2, `${id}: menos de 2 perguntas de fim`);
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
