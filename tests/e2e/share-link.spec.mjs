// Compartilhar um passo (ADR-046): o botão, o link que as redes leem e a página que leva de volta ao passo.
import { test, expect } from '@playwright/test';
import { hermetic, open } from './helpers.mjs';

const clipboard = page => page.addInitScript(() => {
  window.copied = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { if (window.blockCopy) throw Error('blocked'); window.copied.push(text); } } });
});
const lessonReady = page => page.waitForFunction(() => window.__dbg && window.K8STERM);

for (const [lang, path, label, done] of [['pt', 'licao/rollout/', 'Compartilhar este passo', 'Link copiado'], ['en', 'en/lesson/rollout/', 'Share this step', 'Link copied']]) {
  test(`o botão copia o link do passo e o link volta para ele · ${lang}`, async ({ page, baseURL }) => {
    await clipboard(page);
    const errors = await open(page, 'rollout-5', lang);
    await page.getByRole('button', { name: label }).click();
    await expect(page.locator('#shareMsg')).toHaveText(done);
    const [url] = await page.evaluate(() => window.copied);
    expect(url).toBe(`${baseURL}/${path}#5`);
    // Quem recebe o link pode ter o curso salvo em outro idioma.
    await page.goto('about:blank');
    await page.goto(url);
    await lessonReady(page);
    expect(new URL(page.url()).hash).toBe('#rollout-5');
    await expect(page.locator('html')).toHaveAttribute('lang', lang === 'pt' ? 'pt-BR' : 'en');
    await expect(page.locator('#step .sh')).toContainText('5 / 14');
    expect(errors).toEqual([]);
  });
}

test('o link acompanha o passo e o idioma abertos', async ({ page }) => {
  await clipboard(page);
  await open(page, 'pods-1');
  await page.locator('#next').click();
  await expect(page.locator('#step .sh')).toContainText('2 / 12');
  await page.locator('#share').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.copied.at(-1))).toMatch(/\/licao\/pods\/#2$/);
});

test('cópia bloqueada mostra o link selecionado, e Escape fecha', async ({ page }) => {
  await clipboard(page);
  await open(page, 'rollout-3');
  await page.evaluate(() => { window.blockCopy = true; });
  await page.locator('#share').click();
  const field = page.locator('#shareMsg input');
  await expect(field).toHaveValue(/\/licao\/rollout\/#3$/);
  await expect(field).toBeFocused();
  expect(await field.evaluate(el => el.selectionEnd - el.selectionStart)).toBe(await field.evaluate(el => el.value.length));
  await page.keyboard.press('Escape');
  await expect(field).toHaveCount(0);
  await expect(page.locator('#share')).toBeFocused();
});

test('no celular abre as opções do aparelho; cancelar não copia nada', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await clipboard(page);
  await page.addInitScript(() => {
    window.shares = [];
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => { window.shares.push(data); if (window.cancelShare) throw new DOMException('cancel', 'AbortError'); } });
  });
  await open(page, 'rollout-5');
  await page.locator('#share').tap();
  await expect.poll(() => page.evaluate(() => window.shares)).toEqual([{ title: 'Atualizar sem derrubar · Kubernetes Visual', url: `${baseURL}/licao/rollout/#5` }]);
  await page.evaluate(() => { window.cancelShare = true; });
  await page.locator('#share').tap();
  await expect.poll(() => page.evaluate(() => window.shares.length)).toBe(2);
  expect(await page.evaluate(() => window.copied)).toEqual([]);
  await context.close();
});

test('página de texto: sem número continua a mesma; valor estranho não sai do lugar', async ({ page }) => {
  await hermetic(page);
  for (const hash of ['', '#abc', '#5x', '#javascript:alert(1)']) {
    await page.goto('about:blank');
    await page.goto('/licao/rollout/' + hash);
    await page.waitForLoadState('load');
    await expect(page.locator('h1')).toHaveText('Atualizar sem derrubar');
    expect(new URL(page.url()).pathname, hash).toBe('/licao/rollout/');
  }
  // Passo que não existe: o curso abre no último.
  await page.goto('about:blank');
  await page.goto('/licao/rollout/#99');
  await lessonReady(page);
  await expect(page.locator('#step .sh')).toContainText('14 / 14');
});

test('sem JavaScript, o link abre o texto no passo certo', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/en/lesson/rollout/#5');
  await expect(page.locator('section:target h3')).toContainText('Step 5');
  await context.close();
});
