/* Revisão espaçada (ADR-008): caixas de Leitner, salvas no navegador.
   Errou: volta para a caixa 0 e reaparece em 10 minutos.
   Acertou: sobe uma caixa e reaparece em 1, 3, 7, 14 e depois a cada 30 dias.
   O relógio é injetado (now) para os testes não dependerem do tempo real. */
(function () {
  const MIN = 60e3, DAY = 864e5;
  const WAIT = [1 * DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY]; // depois de acertar na caixa 1..5
  const KEY = 'k8s-srs';

  function create({ store = null, now = () => Date.now() } = {}) {
    let data = {};
    const load = () => { try { data = JSON.parse((store || localStorage).getItem(KEY) || '{}') || {}; } catch (e) { data = {}; } };
    const save = () => { try { (store || localStorage).setItem(KEY, JSON.stringify(data)); } catch (e) {} };
    load();

    // Registra uma resposta. Retorna o novo estado do card.
    function answer(id, ok) {
      const t = now(), c = data[id] || { box: 0, due: 0, seen: 0, right: 0 };
      c.seen++;
      if (ok) { c.right++; c.box = Math.min(c.box + 1, WAIT.length); c.due = t + WAIT[c.box - 1]; }
      else { c.box = 0; c.due = t + 10 * MIN; }
      c.last = t;
      data[id] = c; save();
      return { ...c };
    }
    // Perguntas vencidas, da que venceu há mais tempo para a mais recente.
    // `known` limita a ids que ainda existem no banco (perguntas removidas não aparecem).
    function due(known) {
      const t = now();
      return Object.keys(data).filter(id => data[id].due <= t && (!known || known.has(id))).sort((a, b) => data[a].due - data[b].due);
    }
    // Próxima pergunta a vencer (para dizer “a próxima revisão é em 2 dias”).
    function next(known) {
      const ids = Object.keys(data).filter(id => !known || known.has(id));
      return ids.length ? Math.min(...ids.map(id => data[id].due)) : null;
    }
    const get = id => data[id] ? { ...data[id] } : null;
    const boxes = known => { const b = [0, 0, 0, 0, 0, 0]; Object.keys(data).forEach(id => { if (!known || known.has(id)) b[data[id].box]++; }); return b; };
    const reset = () => { data = {}; save(); };
    const ids = () => Object.keys(data);
    return { answer, due, next, get, boxes, ids, reset, reload: load };
  }

  // Embaralha mantendo lições diferentes lado a lado (intercalar, como na prova).
  function interleave(items, lessonOf) {
    const by = new Map();
    items.forEach(it => { const k = lessonOf(it); if (!by.has(k)) by.set(k, []); by.get(k).push(it); });
    const queues = [...by.values()], out = [];
    while (queues.some(q => q.length)) queues.forEach(q => { if (q.length) out.push(q.shift()); });
    return out;
  }

  window.K8SSRS = { create, interleave, WAIT, MIN, DAY, KEY };
})();
