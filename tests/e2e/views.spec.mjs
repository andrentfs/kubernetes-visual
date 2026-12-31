// Navegação entre Aprender, CKA e CKAD; tema e idioma.
import { test, expect } from '@playwright/test';
import { open, hermetic, go } from './helpers.mjs';

test('voltar de CKA/CKAD/CKS para Aprender não deixa o painel de certificação visível', async ({ page }) => {
  await open(page, 'pods-3');
  for (const tab of ['CKA', 'CKAD', 'CKS']) {
    await page.locator(`#tabs button[data-v="${tab.toLowerCase()}"]`).click();
    await expect(page.locator('#cert')).toBeVisible();
    await page.locator('#tabs button[data-v="learn"]').click();
    await expect(page.locator('#cert')).toBeHidden();
    await expect(page).toHaveURL(/#pods-3$/);
  }
});

test('troca de idioma muda os textos', async ({ page }) => {
  await open(page, 'pods-1', 'en');
  const en = await page.locator('#title').textContent();
  await page.locator('#langB').click();
  await page.locator('#langM button[data-l="pt"]').click();
  await expect(page.locator('#title')).not.toHaveText(en);
  await expect(page.locator('html')).toHaveAttribute('lang', /pt/);
});

test('setas do teclado avançam e voltam os passos', async ({ page }) => {
  await open(page, 'pods-1');
  await expect(page.locator('#title')).not.toBeEmpty();           // lição carregada antes da tecla
  await expect(page.locator('#stepT, .step h2').first()).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#pods-2$/);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/#pods-1$/);
});

test('caixa “Na prova” alterna CKA/CKAD e lembra a escolha', async ({ page }) => {
  await open(page, 'probes-1');
  const box = page.locator('#exam');
  await box.locator('button[data-x="ckad"]').click();
  await expect(box.locator('button[data-x="ckad"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toContainText('Probes e health checks');
  await page.evaluate(() => { location.hash = 'kubeadm-1'; });
  await expect(box.locator('.exno')).toContainText('CKAD');
  await page.reload();
  await expect(page.locator('#exam button[data-x="ckad"]')).toHaveAttribute('aria-pressed', 'true');
});

test('caixa “Na prova” tem aba CKS com dicas onde o tema aparece', async ({ page }) => {
  await open(page, 'rbac-1');
  const box = page.locator('#exam');
  await box.locator('button[data-x="cks"]').click();
  await expect(box.locator('button[data-x="cks"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toContainText('automountServiceAccountToken');
  await page.evaluate(() => { location.hash = 'pods-1'; });
  await expect(box.locator('.exno')).toContainText('CKS');
});

test('baixa só os textos do idioma em uso; o outro só na troca (ADR-003)', async ({ page }) => {
  const got = [];
  page.on('request', r => {
    const path = new URL(r.url()).pathname.slice(1);
    if (path.startsWith('i18n/')) got.push(path);
  });
  await open(page, 'pods-1', 'pt');
  const [pt, en] = await page.evaluate(() => ['pt','en'].map(lang =>
    window.K8S_scriptParts(['i18n/' + lang + '.js'])));
  await expect(page.locator('#title')).not.toBeEmpty();
  expect([...got].sort()).toEqual(['i18n/labels.js', ...pt].sort());
  await page.locator('#langB').click();
  await page.locator('#langM button[data-l="en"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect([...got].sort()).toEqual(['i18n/labels.js', ...pt, ...en].sort());
  await expect(page.locator('#title')).toHaveText(/Pod/);
});

for (const [lang, path, title] of [['pt', 'licao/nodefail/', 'Quando um node cai'], ['en', 'en/lesson/nodefail/', 'When a node goes down']]) {
  test(`página estática da lição abre a versão interativa no idioma dela (${lang}, ADR-005)`, async ({ page }) => {
    await hermetic(page);
    await page.addInitScript(() => { try { localStorage.setItem('k8s-lang', 'xx'); } catch {} });
    await page.goto('/' + path);
    await expect(page.locator('h1')).toHaveText(title);
    await expect(page.locator('section.st')).toHaveCount(12);
    await page.locator('a.cta').first().click();
    await expect(page).toHaveURL(/#nodefail-1$/);
    await expect(page.locator('#title')).toHaveText(title);
  });
}

// Regressão (relato de 28/11/2026): abas presas em lições com dica de uma prova só.
const exam = page => page.locator('#exam');
const pressed = page => exam(page).locator('button[aria-pressed="true"]');
for (const id of ['cluster', 'nodefail']) {
  test(`“Na prova” em ${id}-1: abre na CKA e as abas CKAD/CKS respondem`, async ({ page }) => {
    const errors = await open(page, `${id}-1`, 'pt');
    await expect(pressed(page)).toHaveText('CKA');
    await expect(exam(page).locator('ul li').first()).toBeVisible();
    await exam(page).locator('button[data-x="ckad"]').click();
    await expect(pressed(page)).toHaveText('CKAD');
    await expect(exam(page).locator('.exno')).toHaveText('Esta lição não tem dicas específicas para a CKAD. Há dicas em: CKA.');
    await exam(page).locator('button[data-x="cks"]').click();
    await expect(pressed(page)).toHaveText('CKS');
    await expect(exam(page).locator('.exno')).toContainText('CKS');
    await page.keyboard.press('ArrowRight');                       // outro passo da mesma lição: mantém a escolha
    if (await page.locator('.rq').isVisible()) await page.keyboard.press('Escape');   // pula a pergunta do passo (ADR-008)
    await expect(page).toHaveURL(new RegExp(`#${id}-2$`));
    await expect(pressed(page)).toHaveText('CKS');
    await exam(page).locator('button[data-x="cka"]').click();
    await expect(pressed(page)).toHaveText('CKA');
    await expect(exam(page).locator('ul li').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('módulo 06: as 5 lições têm a caixa com dicas CKS, e CKA/CKAD mostram “sem dicas”', async ({ page }) => {
  const errors = await open(page, 'hardening-1', 'pt');
  for (const id of ['hardening', 'sistema', 'isolamento', 'supply', 'runtime']) {
    await page.evaluate(h => { location.hash = h; }, `${id}-1`);
    await expect(exam(page)).toBeVisible();
    await expect(pressed(page)).toHaveText('CKS');
    await expect(exam(page).locator('ul li').first()).toBeVisible();
  }
  await exam(page).locator('button[data-x="cka"]').click();
  await expect(pressed(page)).toHaveText('CKA');
  await expect(exam(page).locator('.exno')).toHaveText('Esta lição não tem dicas específicas para a CKA. Há dicas em: CKS.');
  expect(errors).toEqual([]);
});

test('escolha da prova persiste entre lições e após recarregar; idioma inglês', async ({ page }) => {
  await open(page, 'pods-1', 'en');
  await exam(page).locator('button[data-x="ckad"]').click();
  await page.evaluate(() => { location.hash = 'storage-1'; });
  await expect(pressed(page)).toHaveText('CKAD');
  await page.reload();
  await expect(pressed(page)).toHaveText('CKAD');
  await page.evaluate(() => { location.hash = 'cluster-1'; });           // só CKA: abre nela sem perder a escolha salva
  await expect(pressed(page)).toHaveText('CKA');
  await exam(page).locator('button[data-x="ckad"]').click();
  await expect(exam(page).locator('.exno')).toHaveText('This lesson has no specific CKAD tips. Tips available for: CKA.');
  await page.evaluate(() => { location.hash = 'tudo-1'; });
  await expect(pressed(page)).toHaveText('CKAD');
  await exam(page).locator('button[data-x="cka"]').click();
  await expect(exam(page).locator('ul li').first()).toContainText('The CKA is hands-on');
});

for (const lang of ['pt', 'en']) {
  test('todas as lições · caixa “Na prova” e três abas · '+lang, async ({ page }) => {
    const errors = await open(page, 'intro-1', lang);
    const lessons = await page.evaluate(() => L.map(l => ({ id: l.id, tips: { cka: !!l.exam, ckad: !!l.examD, cks: !!l.examS } })));
    expect(lessons).toHaveLength(35); // 30 do curso + 5 extras (Istio, Cilium, GitOps, Entrega progressiva, DevSecOps)
    for (const { id, tips } of lessons) {
      await page.evaluate(h => { location.hash = h; }, `${id}-1`);
      await expect(page.locator('#title')).not.toBeEmpty();
      const any = tips.cka || tips.ckad || tips.cks;
      if (!any) { await expect(exam(page), `${lang} ${id}`).toBeHidden(); continue; }
      await expect(exam(page), `${lang} ${id}`).toBeVisible();
      for (const k of ['ckad', 'cks', 'cka']) {
        await exam(page).locator(`button[data-x="${k}"]`).click();
        await expect(pressed(page), `${lang} ${id} ${k}`).toHaveText(k.toUpperCase());
        await expect(exam(page).locator(tips[k] ? 'ul li' : '.exno').first(), `${lang} ${id} ${k}`).toBeVisible();
      }
    }
    expect(errors, lang).toEqual([]);
  });
}

// Revisão de layout (28/11/2026): sem rolagem lateral nem texto estourando caixas, do tablet à tela 2560.
for (const [w, h] of [[1024, 768], [1280, 720], [1366, 768], [1920, 1080], [2560, 1440]]) {
  test(`layout ${w}×${h}: sem rolagem lateral; textos longos quebram dentro das caixas`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const errors = await open(page, 'hardening-5', 'pt');                 // tem “authentication.anonymous.enabled:”
    for (const hash of ['hardening-5', 'sim/nodefail', 'quiz', 'cks']) {
      await page.evaluate(x => { location.hash = x; }, hash);
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const de = document.documentElement;
        const vis = e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
        const over = [...document.querySelectorAll('.panel *, .exam *, #cert *')]
          .filter(e => !(e instanceof SVGElement) && vis(e) && getComputedStyle(e).overflowX === 'visible' && e.scrollWidth > e.clientWidth + 6)
          .map(e => (e.textContent || '').trim().slice(0, 40));
        return { hs: de.scrollWidth > de.clientWidth, over };
      });
      expect(r.hs, `${hash}: rolagem lateral`).toBe(false);
      expect(r.over, `${hash}: texto estourando`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test('menu recolhido fica na frente do conteúdo (dicas visíveis)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => { try { localStorage.setItem('k8s-side', '0'); } catch {} });
  await open(page, 'hardening-5', 'pt');
  await expect(page.locator('#rail')).toBeVisible();
  expect(await page.locator('#rail').evaluate(e => +getComputedStyle(e).zIndex)).toBeGreaterThan(0);
});

// Revisão de layout 2 (relato de 28/11/2026, Mac): "Lição X de 27" passava por baixo do botão de idioma.
// Medido com a JetBrains Mono real (servida pelo site), não com a fonte de reserva.
const barHits = page => page.evaluate(() => {
  const kids = [...document.querySelector('.bar').children].filter(e => e.offsetParent && getComputedStyle(e).display !== 'none');
  const out = [], n = e => e.id || e.className;
  for (let i = 0; i < kids.length; i++) {
    const a = kids[i].getBoundingClientRect();
    if (a.right > innerWidth + 1) out.push('fora da tela: ' + n(kids[i]));
    if (!kids[i].matches('.search') && kids[i].scrollWidth > kids[i].clientWidth + 6) out.push('texto estourando: ' + n(kids[i]));
    for (let j = i + 1; j < kids.length; j++) {
      const c = kids[j].getBoundingClientRect();
      if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push(n(kids[i]) + ' × ' + n(kids[j]));
    }
  }
  return out;
});
for (const lang of ['pt', 'en']) {
  test(`cabeçalho sem sobreposição em 14 larguras (${lang})`, async ({ page }) => {
    await open(page, 'porque-1', lang);
    for (const w of [360, 420, 560, 600, 700, 760, 1024, 1240, 1286, 1366, 1470, 1512, 1600, 1728]) {
      await page.setViewportSize({ width: w, height: 800 });
      expect(await barHits(page), `largura ${w}`).toEqual([]);
    }
  });
}

test('diagrama encolhe em janelas baixas para a lição caber sem rolar', async ({ page }) => {
  await open(page, 'porque-1', 'pt');
  for (const [w, h] of [[1286, 701], [1366, 768], [1440, 789], [1512, 860]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    const b = await page.locator('.stage').evaluate(e => e.getBoundingClientRect().bottom);
    expect(b, `${w}×${h}`).toBeLessThanOrEqual(h + 8);
  }
});

test('tela cheia mostra o texto do passo, navega, oculta com T e devolve o cartão ao sair', async ({ page }) => {
  const errors = await open(page, 'probes-3', 'pt');
  await page.locator('#full').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('dia');
  const side = page.locator('#fsside');
  await expect(side.locator('.step h2')).toHaveText(/Probe/);
  await expect(side.locator('#next')).toBeVisible();
  await expect(page.locator('#full')).toBeVisible();                 // controles não ficam sob o painel
  await expect(side.locator('#exam')).toBeVisible();                // “Na prova” e terminal também vão para a tela cheia
  await expect(side.locator('#term')).toHaveCount(1);
  const termShown = await page.locator('#term').evaluate(e => !e.hidden);
  if (termShown) await expect(side.locator('#term .thd')).toBeVisible();
  await side.locator('#next').click();
  if (await page.locator('.rq').isVisible()) await page.keyboard.press('Escape');     // pula a pergunta do passo (ADR-008)
  await expect(page).toHaveURL(/#probes-4$/);
  await expect(side.locator('.step .sh')).toContainText('4 / 11');
  await page.keyboard.press('t');
  await expect(side.locator('.step')).toBeHidden();
  await expect(page.locator('#fsTog')).toHaveText('Mostrar o texto');
  await page.keyboard.press('t');
  await expect(side.locator('.step')).toBeVisible();
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.locator('.panel > .step')).toHaveCount(1);
  await expect(page.locator('#fsside .step')).toHaveCount(0);
  await expect(page.locator('#fsside .card')).toHaveCount(0);
  await expect(page.locator('.panel > #exam')).toHaveCount(1);
  expect(await page.locator('#term').evaluate(e => e.previousElementSibling?.classList.contains('stage'))).toBe(true);
  expect(errors).toEqual([]);
});

// Pasta "07. Extras" (Istio e Cilium): fora das provas e fora da contagem do curso.
for (const [lang, tag] of [['pt', 'fora da CKA, CKAD e CKS'], ['en', 'not on CKA, CKAD or CKS']]) {
  test(`extras (${lang}): pasta 07 com selo, progresso do curso continua em 30`, async ({ page }) => {
    const errors = await open(page, 'istio-1', lang);
    const n = await page.evaluate(() => ({ all: L.length, core: CORE().length, extra: L.filter(l => l.x).map(l => l.id) }));
    expect(n).toEqual({ all: 35, core: 30, extra: ['istio', 'cilium', 'gitops', 'entrega', 'devsecops'] });
    await expect(page.locator('#side .th span')).toContainText('30');
    await expect(page.locator('#side details[data-m="6"] summary .xtag')).toHaveText(tag);
    await expect(page.locator('#side .progc .ph span')).toHaveText(/\/ 30$/);
    await expect(page.locator('#prog')).toHaveText(lang === 'pt' ? 'Extra 1 de 5' : 'Extra 1 of 5');
    await page.evaluate(() => { location.hash = 'istio-5'; });
    await expect(page.locator('#leg')).toContainText(lang === 'pt' ? 'tráfego criptografado' : 'encrypted traffic');
    expect(errors).toEqual([]);
  });
}

// Barra de passos: a mesma regra em todas as lições. Em telas de desktop todos os nomes aparecem
// (embaixo de cada passo ou alternando em duas linhas) e nenhum nome encosta em outro.
test('barra de passos: mesmo modo em todas as lições, todos os nomes visíveis e sem sobreposição', async ({ page }) => {
  for (const [w, h] of [[1440, 900], [1280, 800], [1024, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await open(page, 'intro-1', 'pt');
    let mode = null;
    for (const hash of ['intro-1', 'istio-1', 'cilium-7', 'gitops-4', 'rbac-1']) {
      await go(page, hash);
      await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const d = document.querySelector('#dots'), ems = [...d.querySelectorAll('.dot em')];
        const rs = ems.map(e => e.getBoundingClientRect()), hidden = rs.filter(q => !q.width).length;
        let hits = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.width && b.width && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) hits++; }
        return { cls: d.className, hidden, hits };
      });
      mode ??= r.cls;
      expect(r.cls, `${w}px ${hash}`).toBe(mode);
      expect(r.cls, `${w}px ${hash}`).not.toMatch(/tight/);
      expect(r.hidden, `${w}px ${hash}: nomes escondidos`).toBe(0);
      expect(r.hits, `${w}px ${hash}: nomes encostando`).toBe(0);
    }
  }
});

test('carrega os quatro pesos de JetBrains Mono em uma única requisição local', async ({ page }) => {
  const fonts = [];
  page.on('request', request => {
    if (request.resourceType() === 'font') fonts.push(request.url());
  });
  const errors = await open(page);
  const loaded = await page.evaluate(async () => {
    const weights = [400, 500, 700, 800];
    return Promise.all(weights.map(async weight => {
      const faces = await document.fonts.load(`${weight} 16px "JetBrains Mono"`, 'Revisão');
      return faces.length === 1 && faces[0].status === 'loaded';
    }));
  });
  expect(loaded).toEqual([true, true, true, true]);
  expect(fonts).toHaveLength(1);
  expect(new URL(fonts[0]).origin).toBe(new URL(page.url()).origin);
  expect(errors).toEqual([]);
});

test('ADR-010 · idioma indisponível não carrega scripts nem troca a preferência',async({page})=>{
  const requests=[];
  page.on('request',r=>{if(r.url().includes('/i18n/'))requests.push(r.url())});
  await open(page,'intro-1','pt');
  await page.goto('/?lang=my#intro-1');
  await expect(page.locator('#langB b')).toHaveText('PT');
  await page.evaluate(()=>new Promise(resolve=>window.K8S_loadLang('../my',resolve)));
  await expect(page.locator('#langM button')).toHaveCount(2);
  expect(requests.some(url=>url.includes('/my.js'))).toBe(false);
});

test('retoma o passo salvo, respeita links diretos e preserva favoritos', async ({page})=>{
  await open(page,'pods-3');
  const star=page.locator('#bookmarks button');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed','true');
  await page.goto('/#cka');
  await page.reload();
  await page.locator('#tabs [data-v=learn]').click();
  await expect(page).toHaveURL(/#pods-3$/);
  await page.goto('/?reopen');
  await expect(page).toHaveURL(/#pods-3$/);
  await page.goto('/?direct#intro-2');
  await expect(page.locator('#trkn')).toContainText('2 de');
  await page.locator('#bookmarks summary').click();
  await page.locator('#bookmarks a').click();
  await expect(page).toHaveURL(/#pods-3$/);
  await star.click();
  await expect(page.locator('#bookmarks summary')).toBeHidden();
});

test('recomeçar pede confirmação e mantém cartões e favoritos',async ({page})=>{
  await open(page,'pods-3');
  await page.locator('#bookmarks button').click();
  await page.evaluate(()=>{
    localStorage.setItem('k8s-done','["pods"]');
    localStorage.setItem('k8s-chk',JSON.stringify(['cka:storage:sc']));
    localStorage.setItem('k8s-srs',JSON.stringify({'intro-p1':{box:1,seen:1,right:1,due:1,last:1}}));
  });
  await go(page,'revisao');
  await page.locator('[data-study=backup]').click();
  await page.getByText('Recomeçar o curso').click();
  const reset=page.locator('#study-reset-lessons');
  page.once('dialog',d=>d.dismiss());
  await reset.click();
  expect(await page.evaluate(()=>localStorage.getItem('k8s-done'))).toBe('["pods"]');
  page.once('dialog',d=>d.accept());
  await Promise.all([page.waitForEvent('load'),reset.click()]);
  expect(await page.evaluate(()=>['done','chk','last-step','bookmarks','srs'].map(k=>JSON.parse(localStorage.getItem('k8s-'+k))))).toEqual([
    null,null,null,['pods-3'],{'intro-p1':{box:1,seen:1,right:1,due:1,last:1}}
  ]);
});

test('favoritos em inglês aceitam teclado e ignoram passos inexistentes',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await open(page,'intro-1','en');
  await page.evaluate(()=>{
    localStorage.setItem('k8s-last-step','pods-999');
    localStorage.setItem('k8s-bookmarks',JSON.stringify(['pods-999','pods-3','pods-3',null]));
  });
  await page.goto('/?reopen');
  await expect(page.locator('#title')).toHaveText('Why Kubernetes?');
  const summary=page.locator('#bookmarks summary');
  await expect(summary).toHaveText('Bookmarks · 1');
  await summary.press('Space');
  await expect(page.locator('#bookmarks a')).toBeVisible();
  await expect(page.locator('#bookmarks a')).toHaveAttribute('href','#pods-3');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('learning paths follow the chosen sequence and reuse completed lessons', async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('k8s-done','["pods"]'));
  await page.goto('/?lang=pt#intro-1');
  await page.locator('[data-guide=paths]').click();
  const guide=page.locator('#course-guide');
  await expect(guide.locator('details')).toHaveCount(7);
  await expect(guide.locator('summary').first()).toContainText('1/6');
  await guide.locator('summary').filter({hasText:'Redes'}).click();
  await guide.locator('details[open]').last().locator('a').first().click();
  await expect(page.locator('#path-nav button')).toHaveText('Redes · 1/5');
  await page.locator('#path-nav a').click();
  await expect(page).toHaveURL(/#network-1$/);
  await expect(page.locator('#path-nav button')).toHaveText('Redes · 2/5');
});

test('glossary supports search, official references and mobile lesson links',async ({page})=>{
  await open(page,'intro-1','en');
  await page.locator('#q').fill('Karpenter');
  await page.locator('[data-word=Karpenter]').click();
  const guide=page.locator('#course-guide');
  await expect(guide.locator('article')).toContainText('Provisions nodes');
  await expect(guide.locator('[target=_blank]')).toHaveAttribute('href','https://karpenter.sh/docs/concepts/');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:800});
  await page.locator('#menu').click();
  await page.locator('[data-guide=words]').click();
  const total=await page.evaluate(()=>K8S_GLOSSARY.length);
  await expect(guide.locator('.count')).toHaveText(total+' terms');
  await expect(guide.locator('h3').first()).toHaveText('In this lesson');
  await guide.locator('input').fill('based on what the Pods without a place');
  await expect(guide.locator('article')).toHaveCount(1);
  await guide.locator('a[href="#escala-8"]').click();
  await expect(page).toHaveURL(/#escala-8$/);
  await expect(guide).toBeHidden();
});

test('glossário acha termo por sigla ou apelido e mostra antes os da lição aberta',async ({page})=>{
  const errors=await open(page,'jsonpath-1','pt');
  await page.locator('[data-guide=words]').click();
  const guide=page.locator('#course-guide'),input=guide.locator('input'),first=guide.locator('article b').first();
  await expect(guide.locator('h3').first()).toHaveText('Nesta lição');
  await expect(first).toHaveText('JSONPath');
  for(const [typed,name] of [['jsonpath','JSONPath'],['pvc','PersistentVolumeClaim (PVC)'],['toleration','Taints e tolerations'],['malha','Service mesh'],['kube-apiserver','API server'],['rótulo','Label']]){
    await input.fill(typed);
    await expect(first).toHaveText(name);
  }
  await input.fill('jsonpath');
  await expect(guide.locator('article').first().locator('a').first()).toHaveAttribute('href','#jsonpath-3');
  await input.fill('zzzz');
  await expect(guide.locator('article')).toHaveCount(0);
  await expect(guide).toContainText('Nada encontrado');
  await page.keyboard.press('Escape');
  await page.locator('#q').fill('jsonp');
  await page.locator('#sres [data-word=JSONPath]').click();
  await expect(first).toHaveText('JSONPath');
  expect(errors).toEqual([]);
});

test('keyboard search can skip the glossary and open a lesson',async ({page})=>{
  await open(page,'intro-1','pt');
  await page.locator('#q').fill('ConfigMap');
  await expect(page.locator('[data-word=ConfigMap]')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-word=ConfigMap]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#sres button').nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sres')).toBeHidden();
  await expect(page).not.toHaveURL(/#intro-1$/);
});

for (const lang of ['pt', 'en']) {
  test('ADR-077 · dados das lições e certificações continuam texto em ' + lang, async ({page}) => {
    const errors = await open(page, 'pods-1', lang);
    const label = 'A <em> B & "C" </em>';
    await page.evaluate(value => {
      const lesson = window.__dbg.L().find(l => l.id === 'pods');
      const step = lesson.steps[1];
      step.h = value;
      step.tbl = {h: [value], r: [[value]], note: value};
      window.CERTTXT[document.documentElement.lang.startsWith('pt') ? 'pt' : 'en'].cka.t = value;
    }, label);
    await go(page, 'pods-2');
    for (const selector of ['h2', 'thead th', 'tbody th', '.note']) {
      await expect(page.locator('#step ' + selector).first()).toHaveText(label);
    }
    await go(page, 'cka');
    await expect(page.locator('#cert h1')).toHaveText(label);
    await expect(page.locator('#cert .lktask').first()).toBeVisible();
    await expect(page.locator('#cert h1')).toHaveText(label);
    await go(page, 'cka-invalid');
    await expect(page.locator('#cert')).toBeHidden();
    expect(errors).toEqual([]);
  });
}

test('ADR-077 · carregar o índice após sair da certificação não substitui a nova tela', async ({page}) => {
  await open(page, 'pods-1');
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/data/lab/index.js', async route => {
    await pending;
    await route.continue();
  });
  const loading = page.waitForRequest('**/data/lab/index.js');
  await go(page, 'cks');
  await loading;
  await go(page, 'pods-2');
  await expect(page.locator('#cert')).toBeHidden();
  release();
  await page.waitForFunction(() => !!window.K8SLABTASKS);
  await expect(page.locator('#cert')).toBeEmpty();
});
