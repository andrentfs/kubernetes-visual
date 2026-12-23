// Todo comando que aparece numa lição com terminal (o do passo, os da caixa “Na prova” nas três abas
// e as sugestões “Experimente”) precisa funcionar no terminal simulado, inclusive com o atalho k.
// Só ficam de fora os erros que a própria lição ensina (lista ESPERADOS).
import { blocks, open, installStepVisitor } from './helpers.mjs';
import { test, expect } from '@playwright/test';

const ESPERADOS = [
  // NetworkPolicy bloqueando de propósito
  [/^netpol-(3|4|5|10)$/, /exec hacker -n teste -- nc/], [/^netpol-3$/, /exec (web -n loja|-n loja web) -- (nc|wget)/],
  [/^netpol-6$/, /db\.dados 22$/], [/^netpol-7$/, /-n teste -- nc/], [/^netpol-8$/, /exec (web -n loja|-n loja web) -- (nc|wget)/],
  // DNS quebrado (rede, passo 9)
  [/^network-9$/, /nslookup|wget -qO- http:\/\/api\.loja/],
  // posição que não existe na lista (jsonpath, passo 4)
  [/^jsonpath-4$/, /\.items\[9\]/],
  // prazo do rollout vencido: o kubectl termina com erro (rollout, passo 12)
  [/^rollout-12$/, /^kubectl rollout status deployment\/api/],
  // pod terminado com erro (pods, passo 4)
  [/^pods-4$/, /exec -it api/],
  // API fora do ar (troubleshooting 8 e 9) e o log de erro do kube-apiserver
  [/^trouble-(8|9)$/, /^kubectl /], [/^trouble-9$/, /^crictl logs/],
];

for(const block of blocks) test('todos os comandos e sugestões · '+block.name, async ({ page }) => {
  const errors = await open(page,'pods-1','pt');
  await installStepVisitor(page,block);
  const res = await page.evaluate(async () => {
    const out = [], T = window.K8STERM;
    for (const les of window.sweepLessons) {
      const id=les.id;
      if (!T._lessons().includes(id)) throw Error('Lição sem terminal: '+id);
      for (let si = 0; si < les.steps.length; si++) {
        const hash=await window.visitLessonStep(les, si);
        const term=document.querySelector('#term');
        if (!term?.checkVisibility({visibilityProperty:true}) || !term.offsetHeight || !term.offsetWidth)
          throw Error(hash+' · terminal oculto');
        const buttons=term.querySelectorAll('.tcl button');
        if (!buttons.length) throw Error(hash+' · sem sugestões');
        for (const button of buttons) {
          const cmd=button.dataset.c;
          if (typeof T._exec(cmd)?.txt!=='string') throw Error(hash+' · '+cmd+' · sem saída');
        }
        const st = les.steps[si], cmds = new Set();
        if (st.cmd) cmds.add(st.cmd);
        for (const k of ['exam', 'examD', 'examS']) (les[k]?.c || []).forEach(c => cmds.add(c));
        document.querySelectorAll('#term [data-c]').forEach(b => cmds.add(b.dataset.c));
        for (const c0 of cmds) for (const c of [c0, c0.replace(/^kubectl /, 'k ')]) {
          const o = LANG; LANG = 'en'; let sc; try { sc = st.s(); } finally { LANG = o; }
          T._load({ lesson: id, step: si, title: '', cmd: st.cmd, sc, lang: 'pt', hostOf: window.hostOf });
          let r; try { r = T._exec(c); } catch (e) { r = { txt: 'EXC ' + e.message, err: 1 }; }
          const txt = (r && r.txt) || '';
          const bad = !!(r && r.err) || /command not found|unknown command|EXC |unknown flag/i.test(txt);
          if (bad) out.push({ at: id + '-' + (si + 1), c: c0, txt: txt.slice(0, 120) });
        }
      }
    }
    return out;
  });
  expect(errors).toEqual([]);
  const falhas = res.filter(r => !ESPERADOS.some(([a, b]) => a.test(r.at) && b.test(r.c)));
  expect(falhas, falhas.map(f => `${f.at}: ${f.c} → ${f.txt}`).join('\n')).toEqual([]);
});
