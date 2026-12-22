/* Perguntas durante a lição e revisão espaçada (ADR-008).
   - gate(): chamado por step(+1). Abre “Adivinhe antes de ver” (antes do próximo passo) ou
     “Aponte no desenho” (no passo atual) e segura a navegação até a resposta ou o “pular”.
   - afterRender(): no último passo, um botão no painel abre a revisão da lição (e do módulo, na última lição dele).
   - runReview(): card flutuante com uma pergunta por vez; abre sozinho ao sair do último passo para a próxima lição.
   - openReview(): página #revisao, com as perguntas vencidas misturando lições.
   Carregado antes de ui.js (ADR-003); usa L, LANG, go, $ e esc só na hora das chamadas. */
(function () {
  const T = {
    pt: { predict: 'Adivinhe antes de ver', point: 'Aponte no desenho', check: 'Confira se ficou', modRev: (n, m) => `Revisão do módulo ${n}${m ? ' · ' + m : ''}`, modLede: 'Perguntas que juntam as lições do módulo, misturadas como na prova.', skip: 'Pular',
      see: 'Ver o que acontece', cont: 'Continuar', right: 'Isso mesmo!', wrong: 'Não exatamente.', pickHint: 'Clique num bloco do desenho (ou use Tab e Enter).',
      reveal: 'Errou? Ótimo: é quando a resposta mais fica na memória.', score: (a, n) => `${a} de ${n} certas.`, back: 'Elas voltam na Revisão nos dias certos.',
      review: 'Revisão', due: n => n === 1 ? '1 pergunta para revisar' : `${n} perguntas para revisar`, reviewNow: 'Revisar agora', later: 'Depois',
      rvTitle: 'Revisão do dia', rvLede: 'Perguntas que você já respondeu voltam aqui: errou, volta em 10 minutos; acertou, volta em 1, 3, 7, 14 e 30 dias. As lições vêm misturadas, como na prova.',
      rvEmpty: 'Nada para revisar agora.', rvNext: d => `A próxima pergunta volta ${d}.`, rvNone: 'Responda às perguntas das lições e elas aparecem aqui nos dias certos.',
      rvDone: 'Revisão em dia', rvGo: 'Ir para a lição', rvStep: (t, s) => `rever: ${t}, passo ${s}`, of: 'de', boxes: 'Caixas',
      inMin: m => `em ${m} min`, inH: h => `em ${h} h`, inD: d => d === 1 ? 'amanhã' : `em ${d} dias`, now: 'agora', next: 'Próxima', train: 'Treino para a prova',
      lesRev: 'Revisão da lição', skipRev: 'Pular revisão', result: 'Ver resultado', nextLes: 'Ir para a próxima lição', nextMod: 'Ir para o próximo módulo', toMod: 'Revisar o módulo', stay: 'Rever a lição', closeT: 'Fechar', perLes: 'Por lição', redo: 'rever',
      startBtn: n => `Revisar esta lição · ${n} perguntas`, startLede: 'Perguntas sobre a lição inteira. Elas abrem sozinhas quando você avança para a próxima lição.' },
    en: { predict: 'Guess before you see', point: 'Point it out', check: 'Check what stuck', modRev: (n, m) => `Module ${n} review${m ? ' · ' + m : ''}`, modLede: 'Questions that tie the module’s lessons together, mixed like in the exam.', skip: 'Skip',
      see: 'See what happens', cont: 'Continue', right: 'Exactly!', wrong: 'Not quite.', pickHint: 'Click a block in the diagram (or use Tab and Enter).',
      reveal: 'Got it wrong? Great: that’s when the answer sticks best.', score: (a, n) => `${a} of ${n} right.`, back: 'They’ll come back in Review on the right days.',
      review: 'Review', due: n => n === 1 ? '1 question to review' : `${n} questions to review`, reviewNow: 'Review now', later: 'Later',
      rvTitle: 'Today’s review', rvLede: 'Questions you’ve answered come back here: wrong ones in 10 minutes; right ones after 1, 3, 7, 14 and 30 days. Lessons are mixed, like in the exam.',
      rvEmpty: 'Nothing to review right now.', rvNext: d => `The next question comes back ${d}.`, rvNone: 'Answer the questions in the lessons and they’ll show up here on the right days.',
      rvDone: 'Review done', rvGo: 'Go to the lesson', rvStep: (t, s) => `revisit: ${t}, step ${s}`, of: 'of', boxes: 'Boxes',
      inMin: m => `in ${m} min`, inH: h => `in ${h} h`, inD: d => d === 1 ? 'tomorrow' : `in ${d} days`, now: 'now', next: 'Next', train: 'Exam practice',
      lesRev: 'Lesson review', skipRev: 'Skip review', result: 'See result', nextLes: 'Go to the next lesson', nextMod: 'Go to the next module', toMod: 'Review the module', stay: 'Revisit the lesson', closeT: 'Close', perLes: 'By lesson', redo: 'revisit',
      startBtn: n => `Review this lesson · ${n} questions`, startLede: 'Questions about the whole lesson. They open on their own when you move on to the next lesson.' },
  };
  const lang = () => typeof LANG === 'undefined' ? 'pt' : LANG;
  const t = () => T[lang()] || T.en;
  const tx = o => o ? (o[lang()] ?? o.en ?? o.pt) : '';
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Questões dos simulados (data/quiz) entram na Revisão com o prefixo qz: (ADR-008: o simulado alimenta a Revisão).
  // Os arquivos do simulado vêm sob demanda; enquanto não chegam, essas questões só contam no total.
  const QZ = 'qz:', QZFILES = ['data/quiz/kcna.js', 'data/quiz/kcsa.js'];
  let bankN = -1, bankL = [];
  const bank = () => {
    const B = window.K8SQUIZ || {}, all = Object.values(B).flatMap(x => x.q.map(q => [x.id, q]));
    if (all.length !== bankN) { bankN = all.length; bankL = all.map(([ex, q]) => ({ id: QZ + q.id, kind: 'bank', les: q.les, step: q.step, exam: [[ex, q.d, '']],
      q: { pt: q.pt.q, en: q.en.q }, opts: q.pt.o.map((o, i) => ({ pt: o, en: q.en.o[i] })), ans: q.ok, why: { pt: q.pt.e, en: q.en.e } })); }
    return bankL;
  };
  const Q = () => {
    const questions=window.RECALL||[];
    const localized=lang()==='my'?window.K8SLocales.translateQuestions(questions,window.RECALL_MY,'my'):questions;
    return localized.concat(bank());
  };
  const byId = id => Q().find(q => q.id === id);
  const known = () => new Set([...Q().map(q => q.id), ...S().ids().filter(id => id.startsWith(QZ))]);
  let srs = null; const S = () => (srs = srs || window.K8SSRS.create());
  function answer(id, ok, confidence) {
    const card = S().answer(id, ok);
    window.K8SEvidence.record([[id,ok?'independente':'erro',confidence]]);
    return card;
  }
  const asked = new Set(); // perguntas já feitas nesta visita (não repetir ao voltar e avançar de novo)
  let open = null;          // pergunta aberta sobre o diagrama

  // Um selo por prova e domínio; quando a pergunta cobre dois subtemas do mesmo domínio, eles vão juntos na dica.
  const seal = q => { const g = new Map(); (q.exam || []).forEach(([ex, d, sub]) => { const k = ex + ':' + d; g.has(k) ? g.get(k).subs.push(sub) : g.set(k, { ex, d, subs: [sub] }); });
    return [...g.values()].map(({ ex, d, subs }) => { const e = window.RECALL_EXAMS[ex], dm = e.d[d];
      return `<span class="seal" title="${E(t().train)} · ${E(subs.join(', '))}">${e.name} · ${E(tx(dm))} · ${dm.w}%</span>`; }).join(''); };
  const ICON = { predict: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01"/></svg>',
    point: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5a2 2 0 0 1 4 0v5l4.5.9a2 2 0 0 1 1.6 2.3l-.8 4.3A3 3 0 0 1 15.3 20H11a3 3 0 0 1-2.4-1.2L5.4 14.6a1.5 1.5 0 0 1 2.2-2Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>' };
  // order: ordem de exibição (na Revisão as alternativas vêm embaralhadas, para ninguém decorar a posição)
  const opts = (q, order) => `<div class="rqo" role="group">${(order || q.opts.map((_, i) => i)).map((i, k) => `<button type="button" class="rqb" data-i="${i}"><kbd>${k + 1}</kbd><span>${E(tx(q.opts[i]))}</span><i aria-hidden="true"></i></button>`).join('')}</div>`;
  const shuffled = n => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const feedback = '<div class="rqf" aria-live="polite"></div>';

  // ───────── pergunta sobre o diagrama ─────────
  function card(q, onDone) {
    close();
    const dia = document.getElementById('dia'), el = document.createElement('div');
    el.className = 'rq ' + q.kind; el.setAttribute('role', 'region'); el.setAttribute('aria-label', q.kind === 'point' ? t().point : t().predict);
    el.innerHTML = `<div class="rqtop"><span class="rqk">${ICON[q.kind]}${q.kind === 'point' ? t().point : t().predict}</span>${seal(q)}</div>
      <p class="rqq">${E(tx(q.q))}</p>${q.kind === 'point' ? `<p class="rqh">${t().pickHint}</p>` : opts(q, shuffled(q.opts.length))}${feedback}
      <div class="rqa"><button type="button" class="rqskip">${t().skip}</button><button type="button" class="pop go rqgo" hidden><span>${q.kind === 'predict' ? t().see : t().cont}</span><b>${q.kind === 'predict' ? '▶' : '→'}</b></button></div>`;
    dia.appendChild(el);
    // Previsão: no centro, com o fundo esmaecido (como a revisão). “Aponte”: em cima ou embaixo, sem cobrir o alvo.
    if (q.kind === 'predict') { el.dataset.pos = 'center'; dia.classList.add('rvon'); } else place(el, q);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
    open = { q, el, done: false, onDone };
    el.querySelector('.rqskip').onclick = () => finish(true);
    el.querySelector('.rqgo').onclick = () => finish(false);
    if (q.kind === 'point') armPoint(q); else el.querySelectorAll('.rqb').forEach(b => b.onclick = () => choose(+b.dataset.i));
    el.tabIndex = -1; el.focus({ preventScroll: true }); dia.classList.add('asking');
    if (matchMedia('(max-width:700px)').matches) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  // Põe o cartão onde ele menos cobre o desenho (em cima ou embaixo); no “aponte”, o alvo nunca pode ficar coberto.
  function place(el, q) {
    const blocks = [...document.querySelectorAll('#fg>g.ent')].filter(g => g.style.opacity !== '0').map(g => ({ id: g.dataset.eid, r: g.getBoundingClientRect() }));
    const cover = pos => { el.dataset.pos = pos; const c = el.getBoundingClientRect(); let a = 0, hitTarget = false;
      blocks.forEach(b => { const w = Math.max(0, Math.min(c.right, b.r.right) - Math.max(c.left, b.r.left)), h = Math.max(0, Math.min(c.bottom, b.r.bottom) - Math.max(c.top, b.r.top)); a += w * h; if (w * h > 0 && b.id === q.target) hitTarget = true; });
      return a + (hitTarget ? 1e9 : 0); };
    const top = cover('top'), bot = cover('bottom');
    el.dataset.pos = top < bot ? 'top' : 'bottom';
  }
  function result(ok) {
    const o = open; o.done = true; asked.add(o.q.id); answer(o.q.id, ok);
    const f = o.el.querySelector('.rqf');
    f.innerHTML = `<b class="${ok ? 'ok' : 'bad'}">${ok ? '✓ ' + t().right : '✗ ' + t().wrong}</b> ${E(tx(o.q.why))}${!ok && o.q.kind === 'predict' ? `<small>${t().reveal}</small>` : ''}`;
    o.el.classList.add('answered');
    const go = o.el.querySelector('.rqgo'); go.hidden = false; go.focus({ preventScroll: true });
    o.el.querySelector('.rqskip').hidden = true;
  }
  function choose(i) {
    if (!open || open.done || open.q.kind === 'point') return;
    const q = open.q, bs = open.el.querySelectorAll('.rqb');
    bs.forEach(b => { const k = +b.dataset.i; b.disabled = true; if (k === q.ans) b.classList.add('ok'); if (k === i && i !== q.ans) b.classList.add('bad'); if (k === i) b.classList.add('pick'); });
    result(i === q.ans);
  }
  // “Aponte no desenho”: os blocos do diagrama viram botões
  function armPoint(q) {
    const sv = document.getElementById('sv'); sv.classList.add('picking');
    [...document.querySelectorAll('#fg>g.ent')].filter(g => g.dataset.eid && g.style.opacity !== '0').forEach(g => {
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', g.querySelector('text.bt,g.pill')?.textContent || g.dataset.eid);
      g._pk = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); pick(g); };
      g.addEventListener('click', g._pk); g.addEventListener('keydown', g._pk);
    });
  }
  function disarm() {
    const sv = document.getElementById('sv'); if (sv) sv.classList.remove('picking');
    document.querySelectorAll('#fg>g.ent').forEach(g => { if (g._pk) { g.removeEventListener('click', g._pk); g.removeEventListener('keydown', g._pk); g._pk = null; }
      g.removeAttribute('tabindex'); g.removeAttribute('role'); g.removeAttribute('aria-label'); });
  }
  function pick(g) {
    if (!open || open.done) return;
    const q = open.q, ok = g.dataset.eid === q.target, right = document.querySelector(`#fg>g.ent[data-eid="${q.target}"]`);
    disarm();
    const flash = (el, c) => { if (!el) return; el.classList.remove(c); void el.getBoundingClientRect(); el.classList.add(c); setTimeout(() => el.classList.remove(c), 1400); };
    if (ok) flash(g, 'hit-ok'); else { flash(g, 'hit-bad'); flash(right, 'hit-show'); }
    result(ok);
  }
  function close() { closeRv(); if (!open) return; disarm(); const el = open.el; open = null; el.remove(); const d = document.getElementById('dia'); if (d) d.classList.remove('asking', 'rvon'); }
  function finish(skipped) {
    if (!open) return; const o = open;
    if (skipped) asked.add(o.q.id);
    close(); o.onDone && o.onDone(skipped);
  }

  // Chamado por step(d) antes de navegar. Retorna true se segurou a navegação.
  function gate(li, si, a, b) {
    if (open || rv) return true;
    if (a !== li && si === L[li].steps.length - 1 && !reviewed.has(L[li].id) && runReview(L[li], () => go(a, b))) return true;
    if (a !== li || b !== si + 1) return false;
    const les = L[li].id;
    const point = Q().find(q => q.les === les && q.kind === 'point' && q.step === si + 1 && !asked.has(q.id));
    if (point) { card(point, () => step(1)); return true; }
    const pred = Q().find(q => q.les === les && q.kind === 'predict' && q.step === b + 1 && !asked.has(q.id));
    if (pred) { card(pred, () => go(a, b)); return true; }
    return false;
  }
  // Teclado com uma pergunta aberta: 1–4 respondem, Enter continua, Esc pula; as setas não trocam de passo.
  function key(e) {
    if (rv) return rvKey(e);
    if (!open) return false;
    if (e.target && e.target.closest && e.target.closest('.rq') && e.key === 'Enter') return false; // o botão focado responde
    if (/^[1-4]$/.test(e.key) && !open.done && open.q.kind !== 'point') { const b = open.el.querySelectorAll('.rqb')[+e.key - 1]; if (b) choose(+b.dataset.i); return true; }
    if (e.key === 'Escape') { finish(!open.done); return true; }
    if (e.key === 'Enter' && open.done) { finish(false); return true; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === ' ') return true;
    return false;
  }

  // ───────── Confira se ficou (último passo) ─────────
  function quizBlock(list, cls) {
    return `<div class="${cls}">${list.map(q => `<div class="rqc" data-q="${q.id}"><div class="rqtop">${seal(q)}</div><p class="rqq">${E(tx(q.q))}</p>${opts(q, shuffled(q.opts.length))}${feedback}</div>`).join('')}<p class="rqsum" aria-live="polite"></p></div>`;
  }
  function wireInline(root, list, onAll) {
    let n = 0, okN = 0;
    root.querySelectorAll('.rqc').forEach(box => {
      const q = byId(box.dataset.q);
      box.querySelectorAll('.rqb').forEach(b => b.onclick = () => {
        const i = +b.dataset.i, ok = i === q.ans;
        box.querySelectorAll('.rqb').forEach(x => { const k = +x.dataset.i; x.disabled = true; if (k === q.ans) x.classList.add('ok'); if (k === i && !ok) x.classList.add('bad'); if (k === i) x.classList.add('pick'); });
        box.querySelector('.rqf').innerHTML = `<b class="${ok ? 'ok' : 'bad'}">${ok ? '✓ ' + t().right : '✗ ' + t().wrong}</b> ${E(tx(q.why))}`;
        box.classList.add('answered'); answer(q.id, ok); n++; if (ok) okN++;
        badge();
        if (n === list.length) onAll(okN, n);
      });
    });
  }
  function afterRender(les, li, si) {
    close();
    if (si !== les.steps.length - 1) return;
    const st = stages(les); if (!st.length) return;
    const host = document.getElementById('step'), box = document.createElement('section'), n = st[0].kind === 'les' ? st[0].list.length : 0, mod = st.find(x => x.kind === 'mod');
    box.className = 'rchk rvstart';
    box.innerHTML = `<h3>${ICON.check}${t().check}</h3><p class="rqlede">${t().startLede}</p><div class="rvbtns">${n ? `<button type="button" class="pop go rvopen"><span>${E(t().startBtn(n))}</span><b>→</b></button>` : ''}${mod ? `<button type="button" class="pop rvmodb"><span>${E(mod.title)}</span><b>→</b></button>` : ''}</div>`;
    host.appendChild(box);
    const b1 = box.querySelector('.rvopen'), b2 = box.querySelector('.rvmodb');
    if (b1) b1.onclick = () => runReview(les, null, 0);
    if (b2) b2.onclick = () => runReview(les, null, st.indexOf(mod));
  }

  // ───────── Revisão no fim da lição e do módulo: card flutuante, uma pergunta por vez ─────────
  // Abre sozinha ao avançar do último passo para a próxima lição (gate) ou pelo botão no painel.
  const reviewed = new Set(); // lições já revisadas (ou puladas) nesta visita: não abrir de novo ao avançar
  let rv = null;
  function stages(les) {
    const out = [], mods = typeof TX === 'function' ? TX().mods : [];
    const own = Q().filter(q => q.les === les.id && q.kind === 'check');
    if (own.length) out.push({ kind: 'les', title: `${t().lesRev} · ${les.title}`, list: own });
    const inMod = L.filter(l => l.mod === les.mod);
    if (inMod[inMod.length - 1].id === les.id) {
      const ids = new Set(inMod.map(l => l.id)), mq = Q().filter(q => q.kind === 'module' && q.mod === les.mod);
      if (mq.length) {
        const pool = Q().filter(q => q.kind === 'check' && ids.has(q.les) && q.les !== les.id), pick = shuffled(pool.length).slice(0, 4).map(i => pool[i]);
        out.push({ kind: 'mod', title: t().modRev(String(les.mod + 1).padStart(2, '0'), mods[les.mod]), list: window.K8SSRS.interleave([...mq, ...pick], q => q.les) });
      }
    }
    return out;
  }
  function runReview(les, onEnd, from) {
    const st = stages(les); if (!st.length) return false;
    close();
    const dia = document.getElementById('dia'), el = document.createElement('div');
    el.className = 'rq rvw'; el.dataset.pos = 'center'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', st[from || 0].title);
    dia.appendChild(el); dia.classList.add('asking', 'rvon');
    rv = { les, st, si: from || 0, qi: 0, el, onEnd, done: false, end: false, res: [] };
    rvQ();
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
    if (matchMedia('(max-width:700px)').matches) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return true;
  }
  function closeRv() { if (!rv) return; const el = rv.el; rv = null; el.remove(); const d = document.getElementById('dia'); if (d) d.classList.remove('asking', 'rvon'); }
  function rvLeave(goOn) { const r = rv; if (!r) return; reviewed.add(r.les.id); closeRv(); if (goOn && r.onEnd) r.onEnd(); }
  function rvQ() {
    const r = rv, S0 = r.st[r.si], q = S0.list[r.qi], last = r.qi === S0.list.length - 1; r.done = false; r.end = false;
    r.el.innerHTML = `<div class="rqtop"><span class="rqk">${ICON.check}${E(S0.title)}</span><span class="rvc">${r.qi + 1} ${t().of} ${S0.list.length}</span>${seal(q)}</div>
      <div class="rvbar" aria-hidden="true"><i style="width:${r.qi / S0.list.length * 100}%"></i></div>
      <p class="rqq">${E(tx(q.q))}</p>${opts(q, shuffled(q.opts.length))}${feedback}
      <div class="rqa"><button type="button" class="rqskip">${t().skipRev}</button><button type="button" class="pop go rqgo" hidden><span>${last ? t().result : t().next}</span><b>→</b></button></div>`;
    r.el.querySelectorAll('.rqb').forEach(b => b.onclick = () => rvChoose(+b.dataset.i));
    r.el.querySelector('.rqskip').onclick = () => rvLeave(true);
    r.el.querySelector('.rqgo').onclick = rvNext;
    r.el.tabIndex = -1; r.el.focus({ preventScroll: true });
  }
  function rvChoose(i) {
    const r = rv; if (!r || r.done || r.end) return;
    const q = r.st[r.si].list[r.qi], ok = i === q.ans;
    r.el.querySelectorAll('.rqb').forEach(x => { const k = +x.dataset.i; x.disabled = true; if (k === q.ans) x.classList.add('ok'); if (k === i && !ok) x.classList.add('bad'); if (k === i) x.classList.add('pick'); });
    r.el.querySelector('.rqf').innerHTML = `<b class="${ok ? 'ok' : 'bad'}">${ok ? '✓ ' + t().right : '✗ ' + t().wrong}</b> ${E(tx(q.why))}`;
    r.el.classList.add('answered'); answer(q.id, ok); badge();
    r.res.push({ q, ok, st: r.si }); r.done = true;
    const go = r.el.querySelector('.rqgo'); go.hidden = false; go.focus({ preventScroll: true });
  }
  function rvNext() { const r = rv; if (!r || !r.done) return; r.qi++; if (r.qi < r.st[r.si].list.length) rvQ(); else rvEnd(); }
  function rvEnd() {
    const r = rv, S0 = r.st[r.si], rs = r.res.filter(x => x.st === r.si), okN = rs.filter(x => x.ok).length, more = r.si < r.st.length - 1;
    r.end = true;
    const title = id => (L.find(l => l.id === id) || {}).title || id;
    let per = '';
    if (S0.kind === 'mod') {
      const g = new Map(); rs.forEach(({ q, ok }) => { const k = q.les; const v = g.get(k) || [0, 0]; v[1]++; if (ok) v[0]++; g.set(k, v); });
      per = `<h4>${t().perLes}</h4><ul class="rvper">${[...g].map(([id, [a, n]]) => `<li class="${a === n ? 'ok' : 'bad'}"><span>${E(title(id))}</span><b>${a}/${n}</b>${a < n ? `<a href="#${id}-1">${t().redo} →</a>` : ''}</li>`).join('')}</ul>`;
    }
    const primary = more ? t().toMod : r.onEnd ? (S0.kind === 'mod' ? t().nextMod : t().nextLes) : t().closeT;
    r.el.innerHTML = `<div class="rqtop"><span class="rqk">${ICON.check}${E(S0.title)}</span></div>
      <div class="rvbar" aria-hidden="true"><i style="width:100%"></i></div>
      <p class="rvscore"><b>${t().score(okN, rs.length)}</b> ${t().back}</p>${per}
      <div class="rqa"><button type="button" class="rqskip rvstay">${t().stay}</button><button type="button" class="pop go rqgo rvdone"><span>${E(primary)}</span><b>→</b></button></div>`;
    r.el.querySelector('.rvstay').onclick = () => rvLeave(false);
    r.el.querySelector('.rvdone').onclick = () => { if (more) { r.si++; r.qi = 0; rvQ(); } else rvLeave(true); };
    r.el.querySelectorAll('.rvper a').forEach(a => a.onclick = () => { reviewed.add(r.les.id); closeRv(); });
    r.el.querySelector('.rvdone').focus({ preventScroll: true });
  }
  // Teclado na revisão: 1–4 respondem, Enter segue, Esc pula a revisão; as setas não trocam de passo.
  function rvKey(e) {
    const r = rv;
    if (e.target && e.target.closest && e.target.closest('.rvw') && e.key === 'Enter' && e.target.tagName === 'BUTTON') return false;
    if (/^[1-4]$/.test(e.key) && !r.done && !r.end) { const b = r.el.querySelectorAll('.rqb')[+e.key - 1]; if (b) rvChoose(+b.dataset.i); return true; }
    if (e.key === 'Enter') { if (r.end) r.el.querySelector('.rvdone').click(); else if (r.done) rvNext(); return true; }
    if (e.key === 'Escape') { rvLeave(true); return true; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === ' ') return true;
    return false;
  }

  // ───────── Revisão ─────────
  const when = ms => { const m = Math.round(ms / 60e3); if (m < 1) return t().now; if (m < 60) return t().inMin(m); const h = Math.round(m / 60); if (h < 24) return t().inH(h); return t().inD(Math.round(h / 24)); };
  function dueList() { const k = known(); return window.K8SSRS.interleave(S().due(k).map(byId).filter(Boolean), q => q.les); }
  function badge() {
    const n = srs || localStorageHas() ? S().due(known()).length : 0;
    document.querySelectorAll('[data-rv]').forEach(b => { b.querySelector('i').textContent = n; b.classList.toggle('has', n > 0); b.setAttribute('aria-label', `${t().review}: ${t().due(n)}`); });
    const ban = document.getElementById('rvban');
    if (ban) { const show = n > 0 && !sessionStorage.getItem('k8s-rv-later'); ban.hidden = !show; if (show) ban.querySelector('b').textContent = t().due(n); }
  }
  function localStorageHas() { try { return !!localStorage.getItem(window.K8SSRS.KEY); } catch (e) { return false; } }
  // One card per question, even when both certifications include it.
  function reviewFilter(root,list) {
    const pt=lang()==='pt', count=root.querySelector('.rvn'), summary=root.querySelector('.rqsum');
    const cards=[...root.querySelectorAll('.rqc')];
    const group=document.createElement('div');
    group.className='pf-filter rv-filter';
    group.setAttribute('role','group');
    group.setAttribute('aria-label',pt?'Certificação':'Certification');
    count.before(group);
    count.setAttribute('role','status');
    let selected='';
    const filters=['','kcna','kcsa'].map(exam=>{
      const button=document.createElement('button');
      button.type='button';
      button.onclick=()=>{ selected=exam; refresh(); };
      group.append(button);
      const boxes=cards.filter((_,i)=>!exam || list[i].exam?.some(([id])=>id===exam));
      return {exam,button,boxes};
    });
    function refresh(){
      for(const {exam,button,boxes} of filters){
        const active=selected===exam, label=exam.toUpperCase() || (pt?'Todas':'All');
        const pending=boxes.filter(box=>!box.classList.contains('answered')).length;
        button.textContent=label+' · '+pending;
        button.setAttribute('aria-pressed',String(active));
        if(!active) continue;
        const visible=new Set(boxes);
        for(const card of cards) card.hidden=!visible.has(card);
        count.textContent=boxes.length?t().due(pending):t().rvEmpty;
        summary.replaceChildren();
        if(boxes.length && !pending){
          const done=document.createElement('span'), score=document.createElement('b');
          done.className='rvdone';
          done.textContent='✓ '+(exam?label+' · ':'')+t().rvDone;
          score.textContent=t().score(boxes.filter(box=>box.dataset.correct==='true').length,boxes.length);
          summary.append(done,' ',score);
        }
      }
    }
    refresh();
    return refresh;
  }

  function renderReview(root,route) {
    const [page,mode,...ids]=route.split("/");
    const retry=page==="reteste" && byId(mode);
    const list = retry?[retry]:dueList(), title = id => (L.find(l => l.id === id) || {}).title || id;
    const nx = S().next(known());
    root.innerHTML = `<section class="card rv"><h1>${t().rvTitle}</h1><a href="#desempenho">${performanceTitle()}</a><div id="study"></div><h2 id="review-questions">${lang()==='pt'?'Revisão espaçada':'Spaced review'}</h2><p class="lede">${t().rvLede}</p>
      ${list.length ? `<p class="rvn">${t().due(list.length)}</p>` + list.map(q => `<div class="rqc" data-q="${q.id}"><div class="rqtop"><a class="rvl" href="#${q.les}-${q.step || (L.find(l => l.id === q.les) || { steps: [1] }).steps.length}">${E(t().rvStep(title(q.les), q.step || (L.find(l => l.id === q.les) || { steps: [1] }).steps.length))}</a>${seal(q)}</div><p class="rqq">${E(tx(q.q))}</p>${q.opts ? opts(q, shuffled(q.opts.length)) : `<div class="rqo"><button type="button" class="rqb" data-i="0"><kbd>✓</kbd><span>${lang() === 'pt' ? 'Lembrei' : 'I remembered'}</span><i></i></button><button type="button" class="rqb" data-i="1"><kbd>✗</kbd><span>${lang() === 'pt' ? 'Não lembrei' : 'I didn’t remember'}</span><i></i></button></div>`}${feedback}</div>`).join('') + '<p class="rqsum" aria-live="polite"></p>'
        : `<p class="rvempty">${nx ? t().rvEmpty + ' ' + t().rvNext(when(nx - Date.now())) : t().rvNone}</p>`}</section>`;
    const ensureBank=()=>new Promise(resolve=>window.K8S_load(QZFILES,()=>resolve(Q())));
    const training=retry && ids[0]==="treino";
    const updatePlan=retry?null:window.K8SStudyUI?.mount(root.querySelector('#study'),Q(),ensureBank,page==='estudar'?{mode,ids}:null);
    if (retry) {
      root.querySelector('h1').insertAdjacentHTML('afterend',lang()==='pt'?'<a href="#revisao">← Voltar ao treino</a> · ':'<a href="#revisao">← Back to training</a> · ');
      root.querySelector('#study').hidden=true;
      root.querySelector('.lede').hidden=true;
      root.querySelector('#review-questions').textContent=lang()==='pt'?'Testar novamente':'Retest';
    }
    const pt=lang()==='pt';
    const stale=pt?'O treino mudou. Volte à revisão para continuar.':'Training changed. Return to review to continue.';
    if (training) {
      let step;
      try { step=window.K8STraining.current(mode,ids[1],Q()); } catch { /* unavailable storage */ }
      root.querySelector('#review-questions').textContent=pt?'Treino do dia':'Daily training';
      root.querySelector('.rvn').textContent=step?
        (pt?'Bloco ':'Block ')+step.number+'/'+step.total+' · '+step.done+(pt?' concluídos':' completed'):stale;
      if (!step) { root.querySelector('.rqc').remove(); return; }
    }
    function advance(box){
      const summary=root.querySelector('.rqsum');
      let step;
      try { step=window.K8STraining.current(mode,ids[1],Q(),true); }
      catch {
        summary.textContent=pt?'Não foi possível salvar o avanço do treino.':'Could not save training progress.';
        return;
      }
      if (!step) { summary.textContent=stale; return; }
      if (step.next?.kind==='question') {
        const feedback=box.querySelector('.rqf');
        history.replaceState(null,'','#'+step.route);
        renderReview(root,step.route);
        const previous=document.createElement('div');
        previous.className='training-feedback';
        previous.tabIndex=-1;
        previous.append(pt?'Resposta anterior':'Previous answer',feedback);
        root.querySelector('.rqc').before(previous);
        previous.focus({preventScroll:true});
        window.scrollTo(0,0);
        return;
      }
      summary.innerHTML=step.next?
        `<a class="pop go" href="#${E(step.route)}">${pt?'Continuar':'Continue'} · ${E(step.next.title)} →</a>`:
        `<strong>${pt?'Treino encerrado':'Training finished'} · ${step.done}/${step.total}</strong> <a href="#revisao">${pt?'Ver treino':'View plan'} →</a>`;
      history.replaceState(null,'','#reteste/'+mode);
    }
    const refresh=!retry && list.length ? reviewFilter(root,list) : null;
    root.querySelectorAll('.rqc').forEach(box => {
      const q = byId(box.dataset.q);
      const confidence=document.createElement('select');
      const labels=lang()==='pt'?['Confiança (opcional)','Chute','Dúvida','Certeza']:['Confidence (optional)','Guess','Unsure','Certain'];
      confidence.setAttribute('aria-label',labels[0]);
      ['','guess','unsure','sure'].forEach((value,i)=>confidence.add(new Option(labels[i],value)));
      box.querySelector('.rqq').after(confidence);
      box.querySelectorAll('.rqb').forEach(b => b.onclick = () => {
        const i = +b.dataset.i, ok = q.opts ? i === q.ans : i === 0;
        box.querySelectorAll('.rqb').forEach(x => { const k = +x.dataset.i; x.disabled = true; if (q.opts && k === q.ans) x.classList.add('ok'); if (k === i && !ok) x.classList.add('bad'); if (k === i) x.classList.add('pick'); });
        box.querySelector('.rqf').innerHTML = `<b class="${ok ? 'ok' : 'bad'}">${ok ? '✓ ' + t().right : '✗ ' + t().wrong}</b> ${E(tx(q.why))} <small>${t().next}: ${when(answer(q.id, ok,confidence.value).due - Date.now())}</small>`;
        confidence.disabled=true;
        box.classList.add('answered'); box.dataset.correct=String(ok); badge(); updatePlan?.();
        if (training) advance(box);
        refresh?.();
      });
    });
  }
  const performanceTitle=()=>lang()==='pt'?'Meu desempenho':'My performance';
  function openReview(route='revisao') {
    const exam=['prontidao','readiness'].includes(route);
    const insights=exam||['consistencia','consistency'].includes(route);
    const map=['mapa','map'].includes(route);
    const dashboard=['desempenho','performance'].includes(route);
    const current=location.hash;
    if (typeof setView === 'function') setView('review');
    const c = document.getElementById('cert'); c.hidden = false; document.body.classList.add('vcert');
    document.title = `${dashboard?performanceTitle():t().rvTitle} · Kubernetes Visual`;
    S().reload();
    let needsQuiz=exam||map||route.includes(QZ)||S().ids().some(id=>id.startsWith(QZ));
    try {
      needsQuiz ||= [window.K8SEvidence.key,'k8s-ai-sessions','k8s-training'].some(k=>localStorage.getItem(k)?.includes(QZ));
    } catch { /* Review remains available without persistent storage. */ }
    const files = [...(needsQuiz?QZFILES:[]), 'js/sim/incidents.js','js/sim/catalog.js','data/lab/index.js',
      'js/recall/study.js','js/recall/exchange.js','js/recall/training-ui.js','js/ai-share.js','js/recall/study-ui.js'];
    if (insights) files.push('data/recall/readiness.js','js/recall/insights.js');
    if (map) files.push('js/recall/map.js');
    if (dashboard) files.push('js/recall/performance.js');
    c.innerHTML = '';
    window.K8S_load(files, () => {
      if (VIEW !== 'review' || current!==location.hash) return;
      if (insights) window.K8SInsights.open(c,Q(),exam);
      else if (map) window.K8SMap(c,Q());
      else if (dashboard) window.K8SPerformance(c,Q());
      else renderReview(c,route);
      badge(); applyUI();
    });
    badge(); window.scrollTo(0, 0);
  }
  // Fim de um simulado: os erros entram na fila; acertos só atualizam o que já estava na fila.
  function fromQuiz(list) {
    window.K8SEvidence.record(list.filter(x=>x.answered!==false).map(x=>[QZ+x.id,x.ok?'independente':'erro']));
    list.forEach(({ id, ok }) => { const k = QZ + id; if (!ok || S().get(k)) S().answer(k, ok); }); badge(); }
  // Botão no menu e aviso no topo da lição (criados uma vez; textos atualizados a cada render)
  function mount() {
    const side = document.getElementById('side'), rail = document.getElementById('rail'), main = document.querySelector('.main');
    if (side && !side.querySelector('[data-rv]')) { const a = document.createElement('a'); a.className = 'rvlink'; a.href = '#revisao'; a.dataset.rv = '1'; a.innerHTML = `${ICON.check}<span>${t().review}</span><i>0</i>`; const pc = side.querySelector('.progc'); pc ? side.insertBefore(a, pc) : side.append(a); }
    if (rail && !rail.querySelector('[data-rv]')) { const a = document.createElement('a'); a.className = 'rb rvrb'; a.href = '#revisao'; a.dataset.rv = '1'; a.innerHTML = `${ICON.check}<small>${t().review}</small><i>0</i>`; const ring = rail.querySelector('.ring'), hr = ring && ring.previousElementSibling; rail.insertBefore(a, hr && hr.tagName === 'HR' ? hr : ring); }
    for (const parent of [side,rail]) {
      const review=parent?.querySelector('[data-rv]');
      if (!review) continue;
      const compact=parent===rail;
      for (const [path,title,icon] of [
        ['mapa',lang()==='pt'?'Mapa de conhecimento':'Knowledge map','◇'],
        ['desempenho',performanceTitle(),'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17h15M5 13V9m5 4V3m5 10V6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'],
        ['estudar',lang()==='pt'?'Estudar com IA':'Study with AI','✦']
      ]) {
        const a=parent.querySelector('[data-nav="'+path+'"]')||document.createElement('a');
        a.className=review.className.replace(' has','');
        a.dataset.nav=path;
        a.href='#'+path;
        a.title=title;
        a.setAttribute('aria-label',title);
        a.innerHTML=icon+(compact?'<small>'+(path==='mapa'?(lang()==='pt'?'Mapa':'Map'):path==='estudar'?(lang()==='pt'?'IA':'AI'):(lang()==='pt'?'Dados':'Stats'))+'</small>':'<span>'+title+'</span>');
        if (path==='estudar') review.after(a); else review.before(a);
      }
    }
    if (main && !document.getElementById('rvban')) { const b = document.createElement('div'); b.id = 'rvban'; b.className = 'rvban'; b.hidden = true;
      b.innerHTML = `${ICON.check}<b></b><a class="pop go" href="#revisao"><span>${t().reviewNow}</span><b>→</b></a><button type="button" class="rvlater">${t().later}</button>`;
      b.querySelector('.rvlater').onclick = () => { try { sessionStorage.setItem('k8s-rv-later', '1'); } catch (e) {} b.hidden = true; };
      main.prepend(b); }
    if (srs) srs.reload();
    document.querySelectorAll('[data-rv] span, [data-rv] small').forEach(s => s.textContent = t().review);
    const ban = document.getElementById('rvban'); if (ban) { ban.querySelector('.pop span').textContent = t().reviewNow; ban.querySelector('.rvlater').textContent = t().later; }
    badge();
  }

  window.RECALLUI = { gate, key, afterRender, openReview, mount, close, fromQuiz, isOpen: () => !!open || !!rv, _srs: S };
})();
