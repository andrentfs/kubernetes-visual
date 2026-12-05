// Animação e resposta ao toque — revisão com a skill emil-design-eng (29/11/2026).
import { test, expect } from '@playwright/test';
import { open } from './helpers.mjs';

test('folhear passos rápido desenha pronto (sem entrada nem câmera); passo a passo continua animado', async ({ page }) => {
  const errors = await open(page, 'intro-1', 'pt');          // passos 1–4 sem pergunta de previsão (ADR-008)
  await expect(page.locator('#title')).not.toBeEmpty();
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowRight');                         // um passo, com calma
  await expect(page.locator('#sv')).not.toHaveClass(/qk/);
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');                         // logo em seguida: folheando
  await expect(page).toHaveURL(/#intro-4$/);
  await expect(page.locator('#sv')).toHaveClass(/qk/);
  // tudo já no lugar e visível, sem esperar a entrada
  const pending = await page.locator('#sv g.ent').evaluateAll(gs => gs.filter(g => getComputedStyle(g).transitionDuration !== '0s').length);
  expect(pending).toBe(0);
  await expect(page.locator('#sv')).not.toHaveClass(/qk/, { timeout: 2000 });   // volta ao normal sozinho
  expect(errors).toEqual([]);
});

test('tudo que é clicável responde ao clique e muda de cor com transição curta', async ({ page }) => {
  await open(page, 'pods-1', 'pt');
  const css = await page.evaluate(() => {
    const t = s => { const e = document.querySelector(s); return e && getComputedStyle(e).transitionProperty; };
    return { tab: t('.tabs button'), pop: t('#next'), ib: t('#langB'), chip: t('.tchips button'), exam: t('.exseg button') };
  });
  for (const [k, v] of Object.entries(css)) if (v) expect(v, k).toContain('transform');
  // a regra :active existe para as abas, opções do simulado e chips do terminal
  const actives = await page.evaluate(() => [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch { return []; } }).map(r => r.cssText).filter(t => t.includes(':active')).join('\n'));
  for (const s of ['.tabs button:active', '.qzo button:active', '.term .tchips button:active', '.les:active', '.fstog:active']) expect(actives).toContain(s);
});

test('hover com movimento só vale com mouse (não gruda em tela de toque)', async ({ page }) => {
  await open(page, 'pods-1', 'pt');
  const loose = await page.evaluate(() => {
    const out = [];
    const walk = (rules, inHover) => { for (const r of rules) {
      if (r.media) walk(r.cssRules, inHover || /hover:\s*hover/.test(r.media.mediaText));
      else if (r.selectorText && /(\.rb|\.sideh \.pill|\.sideh|data-tip\]|\.credit):hover/.test(r.selectorText) && !inHover) out.push(r.selectorText);
    } };
    for (const s of document.styleSheets) { let r; try { r = s.cssRules; } catch { continue; } walk(r, false); }
    return out;
  });
  expect(loose).toEqual([]);
});

test('dicas do trilho: a primeira espera, as seguintes aparecem na hora', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'pods-1', 'pt');
  await page.evaluate(() => { if (!document.body.classList.contains('sidecol')) window.toggleSide(); });
  const a = page.locator('#rail .rb[data-m="0"]'), b = page.locator('#rail .rb[data-m="1"]');
  await a.hover();
  expect(await a.evaluate(e => getComputedStyle(e, '::after').transitionDelay)).toBe('0.35s');
  await expect(page.locator('#rail')).toHaveClass(/warm/, { timeout: 1500 });
  await b.hover();
  expect(await b.evaluate(e => getComputedStyle(e, '::after').transitionDuration)).toBe('0s');
  await expect.poll(() => b.evaluate(e => getComputedStyle(e, '::after').opacity)).toBe('1');
  await page.mouse.move(900, 400);
  await expect(page.locator('#rail')).not.toHaveClass(/warm/, { timeout: 1500 });
});

test('menu de idioma: anima ao clicar com o mouse, abre direto pelo teclado', async ({ page }) => {
  await open(page, 'pods-1', 'pt');
  await page.locator('#langB').click();
  await expect(page.locator('#langM')).toBeVisible();
  await expect(page.locator('#langM')).not.toHaveAttribute('data-instant', '');
  expect(await page.locator('#langM').evaluate(e => getComputedStyle(e).transformOrigin)).not.toMatch(/^50% 50%|center/);
  await page.locator('#langB').click();
  await page.locator('#langB').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#langM')).toBeVisible();
  await expect(page.locator('#langM')).toHaveAttribute('data-instant', '');
});

test('destaque vindo do terminal pisca uma cópia com filtro fixo e some sozinho', async ({ page }) => {
  const errors = await open(page, 'pods-9', 'pt');
  const inp = page.locator('#term input');
  await inp.fill('kubectl get pods');
  await inp.press('Enter');
  await expect(page.locator('#sv .thg').first()).toBeAttached({ timeout: 8000 });
  const anim = await page.locator('#sv .thg').first().evaluate(e => ({ a: getComputedStyle(e).animationName, g: getComputedStyle(e.parentNode).animationName }));
  expect(anim).toEqual({ a: 'thg', g: 'none' });                   // o pai não anima filtro
  await expect(page.locator('#sv .thg')).toHaveCount(0, { timeout: 6000 });
  expect(errors).toEqual([]);
});

test('movimento reduzido no sistema: o diagrama anima igual (pacotes na velocidade normal) e não há botão extra', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await open(page, 'porque-4', 'pt');
  await expect.poll(() => page.evaluate(() => PK.ps.length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => PK.fl.every(f => f.sp === PSPD[f.k || 'req']))).toBe(true);
  await expect(page.locator('#motionB')).toHaveCount(0);
  await page.locator('#pause').click();                                            // quem quiser parar usa o Pausar
  const t1 = await page.evaluate(() => PK.ps.map(p => p.d).join());
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => PK.ps.map(p => p.d).join())).toBe(t1);
  expect(errors).toEqual([]);
});

test('movimento reduzido: menu de idioma e botões sem transição', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'pods-1', 'pt');
  expect(await page.locator('#langM').evaluate(e => getComputedStyle(e).transitionDuration)).toBe('0s');
  expect(await page.locator('#next').evaluate(e => getComputedStyle(e).transitionDuration)).toBe('0s');
});

// Motor de tráfego (inspirado no comportamento de designed-to-scale.vercel.app; código próprio)
test('tráfego: velocidade constante em qualquer seta, anel na chegada e pausa congela', async ({ page }) => {
  const errors = await open(page, 'escala-3', 'pt');
  await expect.poll(() => page.evaluate(() => PK.ps.length)).toBeGreaterThan(0);
  const speeds = await page.evaluate(async () => {
    const snap = () => PK.ps.map(p => [p, p.d, p.back]);
    const a = snap(), t0 = performance.now(); await new Promise(r => setTimeout(r, 400)); const dt = (performance.now() - t0) / 1000;
    return a.filter(([p, d, b]) => PK.ps.includes(p) && p.back === b && p.hold <= 0 && p.d > d).map(([p, d]) => ({ k: p.f.k || 'req', v: (p.d - d) / dt, sp: p.f.sp, len: Math.round(p.f.end) }));
  });
  expect(await page.evaluate(() => new Set(PK.fl.map(f => Math.round(f.end))).size)).toBeGreaterThan(1); // setas de tamanhos diferentes…
  expect(speeds.length).toBeGreaterThan(2);
  for (const s of speeds) expect(Math.abs(s.v - s.sp) / s.sp, `${s.k} ${s.len}px`).toBeLessThan(0.35); // …cada tipo na sua velocidade, qualquer que seja o tamanho
  await expect.poll(() => page.locator('#pk g.fx-ok').count(), { timeout: 3000 }).toBeGreaterThan(0);
  await page.locator('#pause').click();
  const t1 = await page.evaluate(() => PK.ps.map(p => p.d).join());
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => PK.ps.map(p => p.d).join())).toBe(t1);
  await page.locator('#pause').click();
  expect(errors).toEqual([]);
});

test('tráfego: health check vai vazado, processa no destino e volta preenchido', async ({ page }) => {
  await open(page, 'probes-3', 'pt');
  await expect(page.locator('#pk g.pkt.hc.held').first()).toBeAttached({ timeout: 5000 });
  await expect(page.locator('#pk g.pkt.hc.back').first()).toBeAttached({ timeout: 5000 });
});
