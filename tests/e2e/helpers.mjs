// Utilitários compartilhados dos testes E2E.
// A fonte é servida pelo site. Bloqueie todas as requisições externas.
export async function hermetic(page) {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
}
export async function open(page, hash = 'intro-1', lang = 'pt') {
  await hermetic(page);
  await page.addInitScript(l => { try { localStorage.setItem('k8s-lang', l); localStorage.setItem('k8s-start', '1'); } catch {} }, lang);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`/#${hash}`);
  await page.waitForFunction(() => window.__dbg && window.K8STERM);
  await page.evaluate(() => document.fonts.ready);
  return errors;
}
export const allSteps = page => page.evaluate(() => window.__dbg.L().flatMap(l => l.steps.map((_, i) => `${l.id}-${i + 1}`)));
export async function go(page, hash) {
  await page.evaluate(h => { location.hash = h; }, hash);
  await page.waitForFunction(h => location.hash === '#' + h, hash);
}

// For exhaustive sweeps, keep navigation and assertions in Chromium. The app
// handles hashchange synchronously before this listener runs.
export const blocks = [
  {name:'Fundamentos e apps',modules:[0,1]},
  {name:'Operação e administração',modules:[2,3,4]},
  {name:'CKS e extras',modules:[5,6]},
];
export async function installStepVisitor(page, block) {
  await page.evaluate(({modules,all}) => {
    const lessons=window.__dbg.L();
    if (lessons.some(l=>all.filter(n=>n===l.mod).length!==1) ||
        lessons.reduce((sum,l)=>sum+l.steps.length,0)<403) throw Error('Cobertura incompleta das lições');
    window.sweepLessons=lessons.filter(l=>modules.includes(l.mod));
    if (!window.sweepLessons.length) throw Error('Bloco vazio');
    window.visitLessonStep = async (lesson, index) => {
      const hash = '#' + lesson.id + '-' + (index + 1);
      if (location.hash !== hash) {
        const rendered = new Promise(resolve => addEventListener('hashchange', resolve, {once:true}));
        location.hash = hash;
        await rendered;
      }
      const title = document.querySelector('#title')?.textContent;
      const step = document.querySelector('#dots .dot.on button')?.dataset.s;
      if (!title || title !== lesson.title || step !== String(index))
        throw Error(hash + ' did not render the expected lesson and step');
      return hash;
    };
  }, {modules:block.modules,all:blocks.flatMap(b=>b.modules)});
}
