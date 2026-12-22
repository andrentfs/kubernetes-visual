// ADR-041 · Chegada: a lição aparece antes do terminal e das perguntas, sem empurrar a tela, e a primeira visita oferece três caminhos.
import { test, expect } from '@playwright/test';
import { open, go, hermetic } from './helpers.mjs';

const ready = page => page.waitForFunction(() => window.__dbg && window.K8STERM);

test('dá para ler e avançar enquanto terminal e perguntas ainda não chegaram', async ({ page }) => {
  await hermetic(page);
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route(/\/(js\/term|data\/recall)\//, async r => { await gate; await r.continue(); });
  await page.goto('/?lang=pt#pods-1', { waitUntil: 'commit' });
  await expect(page.locator('#title')).toHaveText('Pods e Deployments');
  await expect(page.locator('#term')).toBeHidden();
  await page.click('#next');
  await expect(page).toHaveURL(/#pods-2$/);
  // Rota que depende do que falta: avisa e abre sozinha depois.
  await page.evaluate(() => { location.hash = 'sim/incident/01'; });
  await expect(page.locator('#cert .wait')).toHaveText('Carregando…');
  release();
  await expect(page.locator('.lab h1')).toBeVisible();
  await go(page, 'pods-3');
  await expect(page.locator('#term')).toBeVisible();
  await expect(page.locator('#runT')).toHaveCount(await page.locator('#copy').count());
});

test('a primeira pintura já traz a lição 1 e nada muda de lugar depois', async ({ page }) => {
  await hermetic(page);
  await page.addInitScript(() => {
    window.shift = 0;
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.shift += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route(/\/i18n\/(pt|en)\.js/, async r => { await gate; await r.continue(); });
  await page.goto('/?lang=en', { waitUntil: 'commit' });
  await expect(page.locator('#title')).toHaveText('Why Kubernetes?');
  await expect(page.locator('#step h2')).toHaveText('It all starts with a server');
  const before = await page.locator('#step h2').boundingBox();
  release();
  await ready(page);
  await page.waitForTimeout(600);
  const after = await page.locator('#step h2').boundingBox();
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
  expect(await page.evaluate(() => window.shift)).toBeLessThan(0.1);
});

test('os arquivos da primeira etapa saem juntos, sem esperar um pelo outro', async ({ page }) => {
  await hermetic(page);
  const at = {};
  await page.route(/\/(js|data|i18n)\/.*\.js$/, async r => {
    at[new URL(r.request().url()).pathname] = Date.now();
    await new Promise(done => setTimeout(done, 400));
    await r.continue();
  });
  await page.goto('/?lang=pt');
  await ready(page);
  const first = ['/js/locales.js', '/js/start.js', '/data/scenes.js', '/js/boot.js', '/js/ui.js'].map(p => at[p]);
  expect(Math.max(...first) - Math.min(...first)).toBeLessThan(400);
});

test('primeira visita: escolhe um caminho, e a faixa não volta', async ({ page }) => {
  await hermetic(page);
  await page.goto('/?lang=pt');
  await ready(page);
  const hello = page.locator('#hello');
  await expect(hello).toContainText('Como você quer começar?');
  await expect(hello.locator('.hexam a')).toHaveText(['CKA', 'CKAD', 'CKS', 'KCNA', 'KCSA']);
  await hello.getByText('Resolvendo incidentes').click();
  await expect(page.locator('.prac')).toBeVisible();
  await expect(hello).toBeHidden();
  await page.goto('/?lang=pt');
  await ready(page);
  await expect(hello).toBeHidden();
});

test('a faixa some ao começar e não aparece para quem já estudava ou abriu um link direto', async ({ page, context }) => {
  await hermetic(page);
  await page.goto('/?lang=pt');
  await ready(page);
  await page.click('#next');
  await expect(page.locator('#hello')).toBeHidden();
  const other = await context.browser().newContext();
  for (const [hash, storage] of [['#pods-1', {}], ['', { 'k8s-done': '["intro"]' }], ['', { 'k8s-last-step': 'pods-3' }]]) {
    const p = await other.newPage();
    await hermetic(p);
    await p.addInitScript(s => { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }, storage);
    await p.goto(test.info().project.use.baseURL + '/?lang=pt' + hash);
    await ready(p);
    await expect(p.locator('#hello')).toBeHidden();
    await p.close();
  }
  await other.close();
});

test('avisar um erro abre a issue com lição, passo e link, sem dados da pessoa', async ({ page }) => {
  await open(page, 'service-3', 'en');
  const url = new URL(await page.locator('#report a').getAttribute('href'));
  expect(url.origin + url.pathname).toBe('https://github.com/andrentfs/kubernetes-visual/issues/new');
  expect(url.searchParams.get('template')).toBe('content_error.md');
  expect(url.searchParams.get('title')).toMatch(/Step 3/);
  expect(url.searchParams.get('body')).toContain('?lang=en#service-3');
  await go(page, 'service-4');
  await expect(page.locator('#report a')).toHaveAttribute('href', /service-4/);
  await go(page, 'sim/incident/05');
  await expect(page.locator('.lab .report')).toHaveAttribute('href', /incident%2F05/);
});

test('revisão de quem ainda não começou explica como funciona; depois mostra os números', async ({ page }) => {
  await open(page, 'revisao');
  await expect(page.locator('.study-empty')).toContainText('primeira lição');
  await expect(page.locator('.study-stats')).toBeHidden();
  await page.evaluate(() => localStorage.setItem('k8s-done', '["intro"]'));
  await page.reload();
  await ready(page);
  await expect(page.locator('.study-stats')).toContainText('1 lições concluídas');
  await expect(page.locator('.study-empty')).toHaveCount(0);
});

test('o site abre no tema claro e só escurece quando a pessoa clica', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, 'pods-1', 'pt');
  const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await paper(), button = page.locator('#theme');
  expect(await scheme()).toBe('light');
  await expect(button).toHaveAttribute('aria-label', 'Tema escuro');
  await button.click();
  await expect.poll(scheme).toBe('dark');
  expect(await paper()).not.toBe(light);
  // a escolha fica no navegador e já vale antes de o curso carregar
  await page.route(/\/js\/ui\.js/, async r => { await new Promise(f => setTimeout(f, 600)); await r.continue(); });
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => document.body?.classList.contains('on'));
  expect(await scheme()).toBe('dark');
  await ready(page);
  await expect(button).toHaveAttribute('aria-label', 'Tema claro');
  await button.click();
  await page.reload();
  await ready(page);
  expect(await scheme()).toBe('light');
});
