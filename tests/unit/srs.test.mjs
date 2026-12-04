// Revisão espaçada (ADR-008): caixas de Leitner com relógio injetado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../tools/load.mjs';

const { K8SSRS } = loadSite(['js/recall/srs.js']);
const MIN = 60e3, DAY = 864e5;
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const clock = (t = 0) => ({ now: () => t, go: ms => { t += ms; } });

test('errou: volta para a caixa 0 e reaparece em 10 minutos', () => {
  const c = clock(), s = K8SSRS.create({ store: mem(), now: c.now });
  const r = s.answer('q1', false);
  assert.equal(r.box, 0); assert.equal(r.due, 10 * MIN);
  c.go(9 * MIN); assert.deepEqual([...s.due()], []);
  c.go(1 * MIN); assert.deepEqual([...s.due()], ['q1']);
});

test('acertando sempre: 1, 3, 7, 14 e depois a cada 30 dias', () => {
  const c = clock(), s = K8SSRS.create({ store: mem(), now: c.now });
  const waits = [];
  for (let i = 0; i < 7; i++) { const r = s.answer('q', true); waits.push((r.due - c.now()) / DAY); c.go(r.due - c.now()); }
  assert.deepEqual(waits, [1, 3, 7, 14, 30, 30, 30]);
});

test('errar numa caixa alta derruba para a caixa 0', () => {
  const c = clock(), s = K8SSRS.create({ store: mem(), now: c.now });
  s.answer('q', true); s.answer('q', true); s.answer('q', true);
  assert.equal(s.get('q').box, 3);
  assert.equal(s.answer('q', false).box, 0);
  assert.equal(s.get('q').seen, 4); assert.equal(s.get('q').right, 3);
});

test('vencidas saem da mais antiga para a mais nova, e só as que ainda existem no banco', () => {
  const c = clock(), s = K8SSRS.create({ store: mem(), now: c.now });
  s.answer('a', false); c.go(MIN); s.answer('b', false); c.go(MIN); s.answer('gone', false);
  c.go(DAY);
  assert.deepEqual([...s.due()], ['a', 'b', 'gone']);
  assert.deepEqual([...s.due(new Set(['a', 'b']))], ['a', 'b']);
});

test('salva e recarrega do armazenamento; armazenamento quebrado vira vazio', () => {
  const st = mem(), c = clock();
  K8SSRS.create({ store: st, now: c.now }).answer('q', true);
  assert.equal(K8SSRS.create({ store: st, now: c.now }).get('q').box, 1);
  st.setItem(K8SSRS.KEY, '{quebrado');
  assert.equal(K8SSRS.create({ store: st, now: c.now }).get('q'), null);
});

test('caixas e próxima revisão', () => {
  const c = clock(), s = K8SSRS.create({ store: mem(), now: c.now });
  assert.equal(s.next(), null);
  s.answer('a', true); s.answer('b', false);
  assert.deepEqual([...s.boxes()], [1, 1, 0, 0, 0, 0]);
  assert.equal(s.next(), 10 * MIN);
});

test('intercalar: lições diferentes ficam lado a lado', () => {
  const items = ['a1', 'a2', 'a3', 'b1', 'b2', 'c1'];
  const out = K8SSRS.interleave(items, x => x[0]);
  assert.deepEqual([...out], ['a1', 'b1', 'c1', 'a2', 'b2', 'a3']);
});
