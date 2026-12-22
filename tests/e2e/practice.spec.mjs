// ADR-041 · Página Praticar, busca dos laboratórios e volta para ela.
import { test, expect } from '@playwright/test';
import { open, go } from './helpers.mjs';

for (const [lang, hash, name] of [['pt', 'praticar', 'Praticar'], ['en', 'practice', 'Practice']]) {
  test(`${lang} · aba abre os 16 incidentes, plantões, simuladores e YAML`, async ({ page }) => {
    const errors = await open(page, 'intro-1', lang);
    await page.click('#tabs [data-v=practice]');
    await expect(page).toHaveURL(new RegExp('#' + hash + '$'));
    await expect(page.locator('.prac h1')).toHaveText(name);
    await expect(page.locator('#tabs [aria-current=page]')).toHaveAttribute('data-v', 'practice');
    await expect(page.locator('.pcase')).toHaveCount(16);
    // Todo cartão leva a uma tela que abre de verdade.
    const links = await page.locator('.prac a[href^="#"]').evaluateAll(a => [...new Set(a.map(x => x.getAttribute('href').slice(1)))]);
    expect(links.length).toBeGreaterThanOrEqual(16 + 2 + 4 + 3 + 7);
    for (const link of links.filter(l => !/incident\/(0[3-9]|1)/.test(l))) {
      await go(page, link);
      await expect(page.locator('#tabs [aria-current=page]')).toHaveAttribute('data-v', 'practice');
      if (/^sim\/(nodefail|compare|packet)/.test(link)) await expect(page.locator('body')).not.toHaveClass(/vcert/);
      else await expect(page.locator('#cert h1').first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test('filtra por tipo e marca o que já foi resolvido, com e sem ajuda', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('k8s-evidence', JSON.stringify([
    { id: 'lab:03:correcao', result: 'independente' }, { id: 'lab:06:correcao', result: 'assistido' }, { id: 'lab:07:correcao', result: 'erro' }])));
  await open(page, 'praticar');
  await expect(page.locator('.psec', { hasText: 'Incidentes' })).toContainText('2 / 16 resolvidos');
  await expect(page.locator('.pcase', { hasText: 'Caso 03' })).toContainText('✓ Resolvido');
  await expect(page.locator('.pcase', { hasText: 'Caso 06' })).toContainText('Resolvido com ajuda');
  await expect(page.locator('.pcase', { hasText: 'Caso 07' })).not.toContainText('Resolvido');
  await page.click('.pfil [data-g=net]');
  await expect(page.locator('.pcase:visible')).toHaveCount(5);
  await expect(page.locator('.pfil [data-g=net]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('.pfil [data-g=all]');
  await expect(page.locator('.pcase:visible')).toHaveCount(16);
});

test('Sair volta para Praticar quando o laboratório foi aberto por ela, e para a lição nos outros casos', async ({ page }) => {
  await open(page, 'praticar');
  await page.click('.pcase >> nth=2');
  await expect(page.locator('.lab h1')).toBeVisible();
  await page.selectOption('#labCase', '04');
  await expect(page).toHaveURL(/incident\/04$/);
  await page.click('.lab header nav a');
  await expect(page.locator('.prac')).toBeVisible();
  await go(page, 'trouble-5');
  await go(page, 'sim/incident/01');
  await expect(page.locator('.lab header nav a')).toHaveAttribute('href', '#trouble-5');
});

test('a busca encontra plantão, simulado, incidente e o texto do erro', async ({ page }) => {
  await open(page);
  for (const [term, href] of [['plantão', '#sim/oncall'], ['plantao', '#sim/oncall'], ['simulado', '#quiz'], ['incidente', '#sim/incident/01'], ['imagepull', '#sim/incident/03'], ['coredns', '#sim/incident/12']]) {
    await page.fill('#q', term);
    await expect(page.locator(`#sres [data-href="${href}"]`)).toBeVisible();
  }
  await page.locator('#sres [data-href="#sim/incident/12"]').click();
  await expect(page).toHaveURL(/#sim\/incident\/12$/);
  await expect(page.locator('.lab h1')).toBeVisible();
});

test('o playground mostra os pods no diagrama e devolve o diagrama à lição', async ({ page }) => {
  const errors = await open(page, 'sim/scaling');
  const diagram = page.locator('#scDiagram #sv');
  await expect(diagram.locator('[data-eid^=sp0-]')).toHaveCount(2);
  await page.click('[data-load="900"]');
  await expect(diagram).toHaveAttribute('aria-label', /Pending/);
  await expect(diagram.locator('[data-eid=sp-wait]')).toContainText('Pending');
  await page.click('#sc-next');
  await expect(diagram.locator('[data-eid=n2]')).toHaveCount(1);
  await page.selectOption('[data-setting=route]', 'ingress');
  await expect(diagram.locator('[data-eid=ing]')).toContainText('404');
  await page.click('#sc-motion');
  await expect(page.locator('#sc-motion')).toContainText('Animar');
  await page.click('#sc-motion');
  await go(page, 'sim/scaling/queue');
  await expect(diagram.locator('[data-eid=sv]')).toContainText('RabbitMQ');
  await go(page, 'intro-2');
  await expect(page.locator('#dia #sv [data-eid^=sp]')).toHaveCount(0);
  await expect(page.locator('#dia #svw')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const lang of ['pt', 'en']) test(`${lang} · as seis abas cabem em qualquer largura, com nome acessível`, async ({ page }) => {
  await open(page, 'intro-1', lang);
  for (const width of [340, 360, 390, 560, 561, 600, 760, 761, 899, 1000, 1001, 1099, 1100, 1180, 1279, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const box = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      right: Math.max(...[...document.querySelectorAll('.bar>*')].map(n => n.getBoundingClientRect().right)) - innerWidth,
      cut: [...document.querySelectorAll('#tabs span')].filter(n => n.offsetWidth && n.scrollWidth > n.clientWidth && getComputedStyle(n).display !== 'inline').map(n => n.textContent),
      names: [...document.querySelectorAll('#tabs button')].map(b => b.getAttribute('aria-label'))
    }));
    expect(box.over, width + 'px').toBeLessThanOrEqual(0);
    expect(box.right, width + 'px').toBeLessThanOrEqual(0);
    expect(box.cut, width + 'px').toEqual([]);
    expect(box.names.every(Boolean)).toBe(true);
  }
});
