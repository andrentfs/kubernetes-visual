// Layout: métricas não cortadas e sem rolagem horizontal da página.
import { test, expect } from '@playwright/test';
import { open, go } from './helpers.mjs';

test('cards de métricas cabem e a página não rola de lado', async ({ page }) => {
  await open(page, 'intro-1');
  const steps = await page.evaluate(() => window.__dbg.L().map(l => `${l.id}-1`));
  for (const h of steps) {
    await go(page, h);
    const r = await page.evaluate(() => ({
      hscroll: document.documentElement.scrollWidth > window.innerWidth + 1,
      cut: [...document.querySelectorAll('#mets .met')].some(m => m.scrollWidth > m.clientWidth + 1),
    }));
    expect(r.hscroll, `${h}: rolagem horizontal`).toBe(false);
    expect(r.cut, `${h}: métrica cortada`).toBe(false);
  }
});

test('menu lateral: alça na borda recolhe; coluna de ícones com dicas, submenu por módulo e » para abrir', async ({ page }) => {
  await page.setViewportSize({ width: 1344, height: 800 });
  const errors = await open(page, 'escala-1', 'pt');
  const stage = async () => (await page.locator('.stage').boundingBox()).width;
  const before = await stage();
  await expect(page.locator('#rail')).toBeHidden();
  const h = page.locator('#sideH');
  await expect(h).toBeVisible();                                  // sempre à mostra, sem precisar do mouse
  const y0 = (await h.boundingBox()).y;
  await page.mouse.wheel(0, 600);
  await expect.poll(async () => Math.round((await h.boundingBox()).y)).toBe(Math.round(y0)); // não se move com a rolagem
  await page.mouse.wheel(0, -600);
  // relevo no hover só com mouse; em tela de toque o hover não "gruda" (emil-design-eng)
  const fine = await page.evaluate(() => matchMedia('(hover:hover) and (pointer:fine)').matches);
  await h.hover();
  await expect(h).toHaveCSS('opacity', fine ? '1' : '0.9');
  await expect(h).toHaveAttribute('aria-label', 'Recolher o menu');
  await h.click();
  await expect(page.locator('body')).toHaveClass(/sidecol/);
  await expect(page.locator('#side')).toBeHidden();
  await expect(page.locator('#rail')).toBeVisible();
  await expect(page.locator('#railOpen')).toBeFocused();
  expect(await stage()).toBeGreaterThan(before + 150);

  // dica no mouse em cima; relevo só no hover
  const m3 = page.locator('#rail .rb[data-m="2"]');
  await expect(m3).toHaveAttribute('data-tip', /^03\. Operação · \d\/7$/);
  await expect(m3).toHaveClass(/cur/);
  await page.locator('#railOpen').hover();
  if (fine) {
    await expect(page.locator('#railOpen')).not.toHaveCSS('box-shadow', 'none');
    await expect.poll(() => page.locator('#railOpen').evaluate(e => getComputedStyle(e, '::after').opacity)).toBe('1');
  } else {
    await expect(page.locator('#railOpen')).toHaveCSS('box-shadow', 'none');
    await expect.poll(() => page.locator('#railOpen').evaluate(e => getComputedStyle(e, '::after').opacity)).toBe('0');
  }

  // submenu: abre no clique, foco na lição atual, setas, Esc
  await m3.click();
  const fly = page.locator('#fly');
  await expect(fly).toBeVisible();
  await expect(fly.locator('.les')).toHaveCount(7);
  await expect(fly.locator('.les.on')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(fly.locator('.les').nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(fly).toBeHidden();
  await expect(m3).toBeFocused();

  // clicar numa lição navega e mantém o menu recolhido
  await m3.click();
  await fly.locator('.les', { hasText: 'Quando um node cai' }).click();
  await expect(page.locator('#title')).toHaveText('Quando um node cai');
  await expect(fly).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/sidecol/);

  // lembra a escolha; "Abrir o menu completo" abre com o módulo expandido
  await page.reload();
  await expect(page.locator('#rail')).toBeVisible();
  await page.locator('#rail .rb[data-m="4"]').click();
  await fly.locator('[data-full]').click();
  await expect(page.locator('body')).not.toHaveClass(/sidecol/);
  await expect(page.locator('#side details[data-m="4"]')).toHaveAttribute('open', '');

  // tecla [ alterna; » abre
  await page.keyboard.press('[');
  await expect(page.locator('body')).toHaveClass(/sidecol/);
  await page.locator('#railOpen').click();
  await expect(page.locator('body')).not.toHaveClass(/sidecol/);
  expect(errors).toEqual([]);
});

test('em tela estreita não há alça nem coluna de ícones; o ☰ continua abrindo a gaveta', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.addInitScript(() => { try { localStorage.setItem('k8s-side', '0'); } catch {} });
  await open(page, 'intro-1', 'pt');
  await expect(page.locator('#sideH')).toBeHidden();
  await expect(page.locator('#rail')).toBeHidden();
  await page.locator('#menu').click();
  await expect(page.locator('#side')).toHaveClass(/open/);
});

test('caixa “Na prova” no celular e no desktop: abas respondem e nada estoura a largura', async ({ page }) => {
  const errors = await open(page, 'cluster-1', 'pt');
  for (const id of ['cluster', 'hardening']) {
    await page.evaluate(h => { location.hash = h; }, `${id}-1`);
    const box = page.locator('#exam');
    await box.scrollIntoViewIfNeeded();
    await expect(box).toBeVisible();
    await box.locator('button[data-x="ckad"]').click();
    await expect(box.locator('button[aria-pressed="true"]')).toHaveText('CKAD');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('simulados no celular e no desktop: nada estoura a largura', async ({ page }) => {
  const errors = await open(page, 'intro-1', 'pt');
  await page.goto('/#quiz');
  await expect(page.locator('.qzc')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.locator('[data-start="kcsa"]').click();
  await expect(page.locator('.qzo button')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('cabeçalho mantém trilha legível e atalhos abaixo da descrição',async({page})=>{
  await open(page,'pods-1');
  await page.waitForSelector('.lesson-tools a');
  for(const width of [1440,1280,1024,390,360]){
    await page.setViewportSize({width,height:850});
    const layout=await page.locator('.head').evaluate(el=>{
      const rect=sel=>el.querySelector(sel).getBoundingClientRect();
      const crumb=rect('#crumb'),meta=rect('.lesson-meta');
      return {
        lines:crumb.height/parseFloat(getComputedStyle(el.querySelector('#crumb')).lineHeight),
        clear:crumb.right<=meta.left||crumb.bottom<=meta.top,
        below:rect('.lesson-tools').top>=rect('#lede').bottom,
        fits:el.scrollWidth<=el.clientWidth
      };
    });
    expect(layout,String(width)).toEqual({lines:1,clear:true,below:true,fits:true});
  }
});

test('menu recolhido preserva o cabeçalho e o progresso ao rolar',async({page},info)=>{
  test.skip(info.project.name!=='desktop');
  await page.setViewportSize({width:1317,height:620});
  await open(page,'intro-1');
  await page.locator('#sideH').click();
  for(const height of [520,560,561,600,613,620,621,640,641,681,740,741,768,781,800]){
    await page.setViewportSize({width:1317,height});
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
    const box=await page.evaluate(()=>{
      const rect=selector=>document.querySelector(selector).getBoundingClientRect();
      const rail=document.querySelector('#rail');
      return {gap:rect('#rail').top-rect('.bar').bottom,
        scroll:rail.scrollHeight-rail.clientHeight,
        cut:Math.max(...Array.from(rail.querySelectorAll('.rb'),b=>b.scrollHeight-b.clientHeight)),
        extra:rect('#rail .ring').bottom-rect('#rail').bottom,
        bottom:rect('#rail .ring').bottom,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    expect(box.scroll,'rolagem interna a '+height+'px').toBe(0);
    expect(box.cut,'ícone ou texto cortado a '+height+'px').toBeLessThanOrEqual(1);
    expect(box.extra).toBeLessThanOrEqual(0);
    expect(box.gap).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(height);
    expect(box.overflow).toBeLessThanOrEqual(1);
  }
});

test('indicadores de estudo explicam os limites antes dos resultados',async({page},info)=>{
  const mobile=info.project.name==='mobile';
  const errors=await open(page,'desempenho',mobile?'en':'pt');
  for(const hash of ['desempenho','mapa','prontidao','consistencia']){
    await go(page,hash);
    await expect(page.locator(({desempenho:'#pf-content',mapa:'#km-tree',prontidao:'#exam-report',consistencia:'#activity-summary'})[hash])).toBeVisible();
    const notice=page.locator('.pf-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(mobile?'predict or guarantee':'preveem ou garantem aprovação');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),hash).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});
