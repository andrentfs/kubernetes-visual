/* Selos de prova das perguntas (ADR-008). Pesos e subtemas conferidos nos currículos oficiais da CNCF em 04/12/2026:
   https://raw.githubusercontent.com/cncf/curriculum/master/KCNA_Curriculum.pdf
   https://raw.githubusercontent.com/cncf/curriculum/master/KCSA%20Curriculum.pdf
   As perguntas ficam em data/recall/mNN.js (uma por módulo) e se somam em window.RECALL. */
window.RECALL_EXAMS = {
  kcna: { name: 'KCNA', d: {
    fund: { w: 44, pt: 'Kubernetes Fundamentals', en: 'Kubernetes Fundamentals' },
    orch: { w: 28, pt: 'Container Orchestration', en: 'Container Orchestration' },
    deliv: { w: 16, pt: 'Cloud Native Application Delivery', en: 'Cloud Native Application Delivery' },
    arch: { w: 12, pt: 'Cloud Native Architecture', en: 'Cloud Native Architecture' },
  } },
  kcsa: { name: 'KCSA', d: {
    over: { w: 14, pt: 'Overview of Cloud Native Security', en: 'Overview of Cloud Native Security' },
    comp: { w: 22, pt: 'Kubernetes Cluster Component Security', en: 'Kubernetes Cluster Component Security' },
    fund: { w: 22, pt: 'Kubernetes Security Fundamentals', en: 'Kubernetes Security Fundamentals' },
    threat: { w: 16, pt: 'Kubernetes Threat Model', en: 'Kubernetes Threat Model' },
    plat: { w: 16, pt: 'Platform Security', en: 'Platform Security' },
    comply: { w: 10, pt: 'Compliance and Security Frameworks', en: 'Compliance and Security Frameworks' },
  } },
};
window.RECALL = window.RECALL || [];

/* Construtor compacto usado em data/recall/m02.js em diante:
   RQ(id, lição, tipo, onde, selos, [pergunta PT, EN], alternativas [[PT, EN], …] | null, índice certo, [porquê PT, EN])
   onde: predict → passo; point → [passo, id do bloco]; check → null; module → índice do módulo (0 = módulo 01).
   selos: ['kcna.fund:Subtema', …]. */
window.RQ = function (id, les, kind, at, exam, q, opts, ans, why) {
  const o = { id, les, kind, exam: (exam || []).map(s => { const [a, sub] = s.split(':'); const [ex, d] = a.split('.'); return [ex, d, sub]; }),
    q: { pt: q[0], en: q[1] }, why: { pt: why[0], en: why[1] } };
  if (kind === 'predict') o.step = at;
  if (kind === 'point') { o.step = at[0]; o.target = at[1]; }
  if (kind === 'module') o.mod = at;
  if (opts) { o.opts = opts.map(([pt, en]) => ({ pt, en })); o.ans = ans; }
  return o;
};
