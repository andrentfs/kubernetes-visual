// Simulados KCNA e KCSA: fluxo completo pela interface.
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

const answerAll = (page, right) => page.evaluate(r => {          // responde pela interface, certo ou errado
  const n = document.querySelectorAll('.qzgrid button').length;
  for (let k = 0; k < n; k++) {
    document.querySelector(`.qzgrid button[data-g="${k}"]`).click();
    const a = JSON.parse(localStorage.getItem('k8s-quiz-' + location.hash.split('/')[1]));
    const Q = window.K8SQUIZ[a.id], qi = a.order[a.i], ok = Q.q[qi].ok;
    const want = r ? ok : (ok + 1) % 4;
    document.querySelector(`.qzo button[data-o="${want}"]`).click();
  }
}, right);

test('aba Simulados: tela inicial com KCNA e KCSA, formato da prova e pesos oficiais', async ({ page }) => {
  const errors = await open(page, 'intro-1', 'pt');
  await page.locator('#tabs button[data-v="quiz"]').click();
  await expect(page).toHaveURL(/#quiz$/);
  await expect(page.locator('.qzc')).toHaveCount(2);
  await expect(page.locator('.qzc').first().locator('dd').nth(0)).toHaveText('60 questões · 90 min · 75% para passar');
  await expect(page.locator('.qzc').first().locator('dd').nth(1)).toHaveText('60 questões · 90 min · 75% para passar');   // tentativa no formato da prova
  await expect(page.locator('.qzc').first()).toContainText('200 questões; cada tentativa sorteia pelos pesos');
  await expect(page.locator('.qzc').nth(1)).toContainText('Kubernetes Cluster Component Security');
  await page.locator('#tabs button[data-v="learn"]').click();
  await expect(page.locator('#title')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('KCNA: 60 sorteadas pelos pesos; tudo certo dá 100%; revisão mostra as 60 com explicação e “rever no passo”', async ({ page }) => {
  const errors = await open(page, 'intro-1', 'pt');
  await page.goto('/#quiz');
  await page.locator('[data-start="kcna"]').click();
  await expect(page.locator('.qzbar')).toContainText('Questão 1 de 60');
  const dom = await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('k8s-quiz-kcna')), Q = window.K8SQUIZ.kcna, c = {};
    a.order.forEach(qi => { c[Q.q[qi].d] = (c[Q.q[qi].d] || 0) + 1; }); return c; });
  expect(dom).toEqual({ fund: 26, orch: 17, deliv: 10, arch: 7 });   // 44/28/16/12% de 60, maior resto
  await answerAll(page, true);
  await expect(page.locator('.qzgrid button.an')).toHaveCount(60);
  await page.locator('[data-a="finish"]').click();                // tudo respondido: finaliza sem confirmação
  await expect(page.locator('.qzh h1')).toHaveText('KCNA · 100%');
  await expect(page.locator('.qzv')).toHaveClass(/ok/);
  await page.locator('[data-a="review"]').click();
  await expect(page.locator('.qzrev li.ok')).toHaveCount(60);
  await expect(page.locator('.qzrev .qzexp').first()).not.toBeEmpty();
  await expect(page.locator('.qzrev .qzsee')).toHaveCount(60);
  await expect(page.locator('.qzrev .qzsee').first()).toHaveText(/^Rever: .+, passo \d+ →$/);
  await page.locator('#cert a[href="#quiz"]').first().click();
  await expect(page.locator('.qzbest').first()).toHaveText('Seu melhor resultado: 100%');
  expect(errors).toEqual([]);
});

test('KCSA em inglês: tudo errado reprova; confirmação ao finalizar com questões em branco', async ({ page }) => {
  const errors = await open(page, 'intro-1', 'en');
  await page.goto('/#quiz/kcsa');
  await expect(page.locator('.qzbar')).toContainText('Question 1 of 60');
  await page.locator('[data-a="finish"]').click();
  await expect(page.locator('.qzconf')).toContainText('60 question(s) still unanswered');
  await page.locator('[data-a="finish-no"]').click();
  await expect(page.locator('.qzconf')).toHaveCount(0);
  await answerAll(page, false);
  await page.locator('[data-a="finish"]').click();
  await expect(page.locator('.qzh h1')).toHaveText('KCSA · 0%');
  await expect(page.locator('.qzv')).toHaveClass(/bad/);
  // os erros entram na fila da Revisão (ADR-008)
  const queued = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('k8s-srs') || '{}')).filter(k => k.startsWith('qz:kcsa-')).length);
  expect(queued).toBe(60);
  expect(errors).toEqual([]);
});

test('erros do simulado aparecem na Revisão, com link para o passo da lição', async ({ page }) => {
  const errors = await open(page, 'intro-1', 'pt');
  await page.evaluate(() => localStorage.setItem('k8s-srs', JSON.stringify({ 'qz:kcna-01': { box: 0, due: 0, seen: 1, right: 0 } })));
  await page.goto('/#revisao');                                    // banco vem sob demanda
  await expect(page.locator('.rv .rqc')).toHaveCount(1);
  await expect(page.locator('.rv .rqc .rvl')).toHaveAttribute('href', '#cluster-4');
  await expect(page.locator('.rv .rqc .seal')).toContainText('KCNA');
  await page.locator('.rv-filter').getByText('KCSA').click();
  await expect(page.locator('.rv .rqc')).toBeHidden();
  await expect(page.locator('.rvn')).toContainText('Nada para revisar');
  await page.locator('.rv-filter').getByText('KCNA').click();
  await page.locator('.rv .rqc .rqb').first().click();
  await expect(page.locator('.rv .rqc .rqf b')).toBeVisible();
  expect(errors).toEqual([]);
});

test('tentativa continua depois de recarregar; teclado responde; tempo esgotado finaliza', async ({ page }) => {
  await open(page, 'intro-1', 'pt');
  await page.goto('/#quiz/kcna');
  await expect(page.locator('.qzbar')).toContainText('Questão 1 de 60');   // arquivos do simulado vêm sob demanda
  await page.keyboard.press('2');
  await expect(page.locator('.qzo button[aria-checked="true"]')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.qzbar')).toContainText('Questão 3 de 60');
  await page.reload();
  await expect(page.locator('.qzbar')).toContainText('Questão 3 de 60');
  await expect(page.locator('.qzgrid button.an')).toHaveCount(1);
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('k8s-quiz-kcna')); a.end = Date.now() - 1000; localStorage.setItem('k8s-quiz-kcna', JSON.stringify(a)); });
  await page.reload();
  await expect(page.locator('.qzh h1')).toHaveText(/^KCNA · \d+%$/);
});

test('uma tentativa salva de outra prova não substitui o simulado solicitado', async ({page}) => {
  const errors = await open(page, 'quiz/kcna');
  await expect(page.locator('.qzgrid button')).toHaveCount(60);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('k8s-quiz-kcna'));
    saved.id = 'kcsa';
    localStorage.setItem('k8s-quiz-kcna', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('.qzgrid button')).toHaveCount(60);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('k8s-quiz-kcna')).id)).toBe('kcna');
  expect(errors).toEqual([]);
});
