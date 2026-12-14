// Perguntas das lições e revisão espaçada (ADR-008): previsão, “aponte no desenho”, “Confira se ficou” e Revisão.
import { test, expect } from '@playwright/test';
import { open, go } from './helpers.mjs';

const srs = page => page.evaluate(() => JSON.parse(localStorage.getItem('k8s-srs') || '{}'));

test('previsão: segura o avanço, o diagrama fica no passo anterior e só avança depois da resposta', async ({ page }) => {
  const errors = await open(page, 'intro-5', 'pt');
  await page.keyboard.press('ArrowRight');
  const card = page.locator('.rq.predict');
  await expect(card).toBeVisible();
  await expect(card).toContainText('O disco enche');
  await expect(card.locator('.seal')).toContainText('KCNA · Kubernetes Fundamentals · 44%');
  expect(await page.evaluate(() => location.hash)).toBe('#intro-5');
  await page.keyboard.press('ArrowRight');                                // setas não pulam a pergunta
  expect(await page.evaluate(() => location.hash)).toBe('#intro-5');
  const pos = await card.evaluate(el => [...el.querySelectorAll('.rqb')].findIndex(b => b.dataset.i === '1') + 1);
  await page.keyboard.press(String(pos));                                 // responde pelo teclado (a ordem é embaralhada)
  await expect(card.locator('.rqb.ok')).toHaveCount(1);
  await expect(card.locator('.rqf')).toContainText('Isso mesmo');
  await page.keyboard.press('Enter');                                     // “Ver o que acontece”
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#intro-6');
  await expect(card).toHaveCount(0);
  const s = await srs(page);
  expect(s['intro-p1'].box).toBe(1);
  // voltar e avançar de novo na mesma visita não repete a pergunta
  await page.keyboard.press('ArrowLeft'); await expect.poll(() => page.evaluate(() => location.hash)).toBe('#intro-5');
  await page.keyboard.press('ArrowRight'); await expect.poll(() => page.evaluate(() => location.hash)).toBe('#intro-6');
  expect(errors).toEqual([]);
});

test('previsão: “Pular” segue a lição sem registrar resposta; errar mostra a certa e o porquê', async ({ page }) => {
  await open(page, 'intro-7', 'pt');
  await page.locator('#next').click();
  await page.locator('.rq .rqskip').click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#intro-8');
  expect((await srs(page))['intro-p2']).toBeUndefined();
  await go(page, 'images-3');
  await page.locator('#next').click();
  await page.locator('.rq .rqb[data-i="0"]').click();                     // errada
  await expect(page.locator('.rq .rqb.bad')).toHaveCount(1);
  await expect(page.locator('.rq .rqb.ok')).toHaveCount(1);
  await expect(page.locator('.rq .rqf small')).toBeVisible();             // “Errou? Ótimo…”
  expect((await srs(page))['images-p1'].box).toBe(0);
});

test('aponte no desenho: o cartão não cobre o alvo; funciona com mouse e com teclado', async ({ page }) => {
  await open(page, 'cluster-6', 'pt');
  await page.locator('#next').click();
  const card = page.locator('.rq.point');
  await expect(card).toBeVisible();
  const [c, t] = await Promise.all([card.boundingBox(), page.locator('#fg>g.ent[data-eid="sched"]').boundingBox()]);
  const overlap = Math.max(0, Math.min(c.x + c.width, t.x + t.width) - Math.max(c.x, t.x)) * Math.max(0, Math.min(c.y + c.height, t.y + t.height) - Math.max(c.y, t.y));
  expect(overlap).toBe(0);
  await page.locator('#fg>g.ent[data-eid="etcd"]').click();               // errado: o certo pisca
  await expect(card.locator('.rqf')).toContainText('scheduler');
  await expect(page.locator('#fg>g.ent[data-eid="sched"]')).toHaveClass(/hit-show/);
  await card.locator('.rqgo').click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#cluster-7');
  expect((await srs(page))['cluster-a1'].box).toBe(0);
  // teclado: foco no bloco + Enter
  await go(page, 'images-7');
  await page.locator('#next').click();                                    // primeiro o “aponte” do passo 7
  await expect(page.locator('.rq.point')).toBeVisible();
  await page.locator('#fg>g.ent[data-eid="reg"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.rq.point .rqf')).toContainText('registry');
  expect((await srs(page))['images-a1'].box).toBe(1);
});

test('cada pergunta aponta para um passo e um bloco que existem no diagrama', async ({ page }) => {
  await open(page, 'intro-1', 'pt');
  const qs = await page.evaluate(() => window.RECALL.filter(q => q.kind !== 'check').map(q => ({ id: q.id, les: q.les, step: q.step, kind: q.kind, target: q.target })));
  for (const q of qs) {
    await go(page, `${q.les}-${q.kind === 'predict' ? q.step - 1 : q.step}`);
    if (q.target) await expect(page.locator(`#fg>g.ent[data-eid="${q.target}"]`), q.id).toHaveCount(1);
  }
});

test('“Confira se ficou”: revisão flutuante ao avançar do último passo, depois a do módulo; alimenta a Revisão', async ({ page }) => {
  await open(page, 'images-9', 'pt');
  // no painel, só os botões (a lista não fica mais escondida no canto)
  await expect(page.locator('.rvstart .rvopen')).toContainText('5 perguntas');
  await expect(page.locator('.rvstart .rvmodb')).toBeVisible();
  // avançar para a próxima lição abre a revisão no centro do diagrama, uma pergunta por vez
  await page.locator('#next').click();
  const card = page.locator('.rq.rvw');
  await expect(card).toBeVisible();
  await expect(card.locator('.rvc')).toHaveText('1 de 5');
  for (let i = 0; i < 5; i++) { await card.locator('.rqb[data-i="0"]').click(); await card.locator('.rqgo').click(); }
  await expect(card.locator('.rvscore')).toContainText('de 5 certas');
  // última lição do módulo: segue para a Revisão do módulo 01 (6 próprias + 4 sorteadas)
  await card.locator('.rvdone').click();
  await expect(card.locator('.rvc')).toHaveText('1 de 10');
  await expect(page).toHaveURL(/#images-9$/);
  const s = await srs(page);
  expect(Object.keys(s).sort()).toEqual(['images-c1', 'images-c2', 'images-c3', 'images-c4', 'images-c5']);
  // Esc pula o resto e segue para a próxima lição
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#pods-1$/);
  await expect(card).toHaveCount(0);
  // vence tudo e recarrega: aviso + contador + página Revisão
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('k8s-srs')); Object.values(d).forEach(c => { c.due = Date.now() - 1; }); localStorage.setItem('k8s-srs', JSON.stringify(d)); });
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await expect(page.locator('#rvban')).toBeVisible();
  await expect(page.locator('#rvban > b')).toHaveText('5 perguntas para revisar');
  await expect(page.locator('.rvlink i')).toHaveText('5');
  await page.locator('#rvban .pop').click();
  await expect(page.locator('.rv .rqc')).toHaveCount(5);
  for (let i = 0; i < 5; i++) await page.locator('.rv .rqc').nth(i).locator('.rqb').first().click();
  await expect(page.locator('.rv .rqsum .rvdone')).toBeVisible();
  await expect(page.locator('.rvlink i')).toHaveText('0');
  // “Depois” esconde o aviso nesta visita
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('k8s-srs')); Object.values(d).forEach(c => { c.due = Date.now() - 1; }); localStorage.setItem('k8s-srs', JSON.stringify(d)); });
  await go(page, 'intro-1'); await page.reload(); await page.waitForFunction(() => window.__dbg);
  await page.locator('#rvban .rvlater').click();
  await expect(page.locator('#rvban')).toBeHidden();
});

test('inglês: perguntas, selo e Revisão traduzidos', async ({ page }) => {
  await open(page, 'cluster-9', 'en');
  await page.locator('#next').click();
  await expect(page.locator('.rq .rqk')).toHaveText('Guess before you see');
  await expect(page.locator('.rq .rqq')).toContainText('API server stops responding');
  await page.locator('.rq .rqskip').click();
  await go(page, 'revisao');
  await expect(page.locator('.rv h1')).toHaveText('Today’s review');
});

test('revisão por certificação preserva respostas compartilhadas e prazos', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  await open(page,'intro-1');
  const card={box:0,seen:1,right:0,due:1,last:1};
  await page.evaluate(c=>localStorage.setItem('k8s-srs',JSON.stringify({'intro-p1':c,'images-c5':c})),card);
  await page.reload();
  await page.waitForFunction(()=>window.__dbg);
  await go(page,'revisao');
  const filter=page.locator('.rv-filter');
  const visible=page.locator('.rv .rqc:visible');
  await filter.getByText('KCSA').click();
  await expect(visible).toHaveCount(1);
  await expect(visible).toHaveAttribute('data-q','images-c5');
  await page.locator('#study-jump').click();
  await expect(visible.locator('.rqb').first()).toBeFocused();
  await visible.locator('.rqb').first().click();
  await expect(page.locator('.rqsum')).toContainText('KCSA');
  await expect(page.locator('.rvlink i')).toHaveText('1');
  await filter.getByText('KCNA').click();
  await expect(visible).toHaveCount(2);
  await expect(page.locator('.rqsum')).toBeEmpty();
  await expect(page.locator('.rv .answered .rqb').first()).toBeDisabled();
  await filter.getByText('Todas').click();
  const state=await srs(page);
  expect(state['intro-p1']).toEqual(card);
  expect(state['images-c5'].seen).toBe(2);
  expect(await filter.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
