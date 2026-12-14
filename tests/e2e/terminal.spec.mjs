// Roda as sugestões do terminal em todos os passos das lições com terminal.
import { test, expect } from '@playwright/test';
import { open, go } from './helpers.mjs';

test('terminal mostra aviso de simulação e roda comando digitado', async ({ page }) => {
  await open(page, 'trouble-4');
  const term = page.locator('#term');
  await expect(term).toBeVisible();
  await expect(term.locator('.tdisc')).toContainText('simulado');
  await term.locator('input').fill('cat deployment.yaml');
  await term.locator('input').press('Enter');
  await expect(term.locator('.tout')).toContainText('kind: Deployment');
  await expect(term.locator('.tout')).toContainText('Somente leitura');
});

test('Fundamentos, Operação e CKS têm sugestões próprias e saída isolada', async ({page})=>{
  const errors=await open(page,'intro-1');
  const output=page.locator('#term .tout');
  for(const [hash,cmd,expected] of [
    ['intro-1','kubectl cluster-info','Kubernetes control plane'],
    ['helm-1','helm list -A','deployed'],
    ['runtime-1','journalctl -u falco --since "10 min ago"','Warning Shell']
  ]){
    await go(page,hash);
    const chip=page.locator('#term .tcl button').filter({hasText:cmd}).first();
    await expect(chip).toBeVisible();
    await expect(output).toBeEmpty();
    if(hash==='helm-1'){
      const input=page.locator('#term input');
      await input.fill('hel');
      await input.press('Tab');
      await expect(input).toHaveValue(/^helm\s*$/);
    }
    await chip.click();
    await expect(output).toContainText(expected);
  }
  expect(errors).toEqual([]);
});

for (const reducedMotion of ['reduce', 'no-preference']) {
  test(`terminal mantém texto literal e cores de status (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const errors = await open(page, 'trouble-4');
    const output = page.locator('#term .tout');
    const line = 'kubectl get pods | grep "<em>Running Pending Error</em> &"';
    const input = page.locator('#term input');
    for (const command of [line, 'history']) {
      await input.fill(command);
      await input.press('Enter');
    }
    await expect(output.locator('.cm').first()).toHaveText('$ ' + line);
    const echo = output.locator('div:not(.cm)').filter({hasText: line}).first();
    await expect(echo.locator('.tg')).toHaveText('Running');
    await expect(echo.locator('.ty')).toHaveText('Pending');
    await expect(echo.locator('.tr')).toHaveText('Error');
    await expect(output.locator('em')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('RBAC · completar verbos, escolher a identidade e conferir o vínculo',async({page})=>{
  const errors=await open(page,'rbac-5');
  const input=page.locator('#term input'),output=page.locator('#term .tout');
  const options=page.locator('#term [role=option]');
  await input.fill('kubectl auth can-i ');
  await expect(options).toHaveText(['get','list','watch','create','update','patch','delete','deletecollection']);
  await input.fill('k -n loja auth can-i wa');
  await input.press('Tab');
  await expect(input).toHaveValue('k -n loja auth can-i watch ');
  await input.fill('k auth can-i watch po');
  await input.press('Tab');
  await expect(input).toHaveValue('k auth can-i watch pods ');
  await input.fill('k auth can-i delete pods -n default');
  await input.press('Enter');
  await expect(output).toContainText('administrador simulado');
  const check=async (verb,expected)=>{
    await page.locator('#term .tclr').click();
    await input.fill('k auth can-i '+verb+' pods -n loja --as=ana');
    await input.press('Enter');
    await expect(output.locator('div').last()).toHaveText(expected);
  };
  await check('watch','no');
  await go(page,'rbac-6');
  for(const verb of ['get','list','watch'])await check(verb,'yes');
  await check('delete','no');
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en']){
 test('T3.1 · arquivos, paginação e reinício · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:375,height:812});
  const errors=await open(page,'pods-1',lang);
  const input=page.locator('#term input'),output=page.locator('#term .tout'),pager=page.locator('#term .tpage');
  const run=async text=>{await input.fill(text);await input.press('Enter');};
  await expect(page.locator('#term .tpractice')).toHaveCount(0);
  await run('k get pods -A --no-headers > pods.txt');
  await run('cat pods.txt');
  await expect(output).toContainText('Running');
  await page.click('#term .tclr');
  await run('cat deployment.yaml > copia.txt');
  await input.fill('tac cop');
  await input.press('Tab');
  await expect(input).toHaveValue('tac copia.txt ');
  await run('tac copia.txt | more');
  await expect(pager).toBeVisible();
  await expect(pager).toContainText('8 /');
  await input.press('Enter');
  await expect(pager).toContainText('9 /');
  await input.press('Space');
  await expect(pager).toContainText('17 /');
  await input.press('q');
  await expect(pager).toBeHidden();
  await expect(input).toBeFocused();
  await expect(page).toHaveURL(/#pods-1$/);
  await run('more copia.txt');
  await pager.locator('[data-lines="1"]').click();
  await expect(pager).toContainText('9 /');
  await pager.locator('[data-lines="0"]').click();
  await go(page,'pods-2');
  await run('cat pods.txt | head -1');
  await expect(output.locator('div').last()).toContainText('Running');
  page.once('dialog',d=>d.accept());
  await page.click('#term .treset');
  await run('cat pods.txt');
  await expect(output.locator('.er')).toHaveCount(1);
  expect(errors).toEqual([]);
 });
}

for(const lang of ['pt','en']){
 test('T3.2 e T3.3 · diretórios, erros e Tab sem execução · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:375,height:812});
  const errors=await open(page,'rbac-6',lang);
  const input=page.locator('#term input'),output=page.locator('#term .tout');
  const run=async text=>{await input.fill(text);await input.press('Enter');};
  const complete=async(text,expected)=>{
    await input.fill(text);
    await input.press('Tab');
    await expect(input).toHaveValue(expected);
  };
  await complete('k create role leitor --verb=get,list,wa','k create role leitor --verb=get,list,watch ');
  await complete('k create role leitor --resource=po','k create role leitor --resource=pods ');
  const line='k auth can-i get pods --subr -n loja --as=ana';
  await input.fill(line);
  await input.evaluate(el=>el.setSelectionRange(el.value.indexOf(' -n'),el.value.indexOf(' -n')));
  await input.press('Tab');
  await expect(input).toHaveValue(line.replace('--subr','--subresource=log'));
  await expect(output.locator('.cm')).toHaveCount(0);
  await input.press('Enter');
  await expect(output.locator('div').last()).toHaveText('no');
  await run('mkdir treino');
  await run('cd treino');
  await run('k get pod ausente 2> erros.txt');
  await run('cd ..');
  await run('echo ok > "treino/meu arquivo.txt"');
  await complete('cat "treino/meu ar','cat "treino/meu arquivo.txt" ');
  await input.fill("cat 'treino/meu ar' | more");
  await input.evaluate(el=>el.setSelectionRange(18,18));
  await input.press('Tab');
  await expect(input).toHaveValue("cat 'treino/meu arquivo.txt' | more");
  await complete('cat treino/er','cat treino/erros.txt ');
  await input.press('Enter');
  await expect(output).toContainText('NotFound');
  await complete('cat treino/erros.txt|gr','cat treino/erros.txt|grep ');
  expect(errors).toEqual([]);
 });
}

for(const lang of ['pt','en'])test('T3.4 · live Deployment and scene restore · '+lang,async({page})=>{
 if(lang==='en')await page.setViewportSize({width:390,height:844});
 const errors=await open(page,'escala-1',lang);
 const input=page.locator('#term input'),status=page.locator('.tscene');
 const pods=page.locator('#fg .ent[data-eid^="practice-"]:not(._gone)');
 const run=async cmd=>{await input.fill(cmd);await input.press('Enter')};
 const header=page.locator('#term .thd');
 expect(await header.evaluate(el=>{
  const clear=el.querySelector('.tclr').getBoundingClientRect();
  const reset=el.querySelector('.treset').getBoundingClientRect();
  return clear.bottom>reset.top&&clear.top<reset.bottom;
 })).toBe(true);
 const caption=await page.locator('#cap').innerText();
 const initial=await page.locator('#mets').innerText();
 await run('k get deploy api -o yaml > salvo.yaml');
 await run('k scale deploy/api --replicas=4');
 await expect(status).toContainText('2/4');
 await expect(pods).toHaveCount(4);
 await expect(status).toContainText('4/4');
 await expect(page.locator('#mets')).toContainText('4/4');
 await expect(page.locator('#cap')).toContainText('4/4');
 await run('echo "api 4/4"');
 await run('k get deploy api > resultado');
 await expect(page.locator('.tdisc')).not.toHaveClass(/verified/);
 await run(lang==='en'?'k get pods':'k get deploy api');
 await expect(page.locator('.tdisc')).toHaveClass(/verified/);
 await run('k set image deploy/api api=loja/api:2');
 await expect(status).toContainText('loja/api:2');
 await page.locator('#langB').click();
 await page.locator('#langM [data-l='+(lang==='en'?'pt':'en')+']').click();
 await expect(status).toContainText('loja/api:2');
 await page.locator('#langB').click();
 await page.locator('#langM [data-l='+lang+']').click();
 await expect(status).toContainText('4/4');
 await run('k scale deploy/api --replicas=8');
 await expect(status).toContainText('4/8');
 await page.locator('.trestore').click();
 await expect(status).toBeHidden();
 await expect(pods).toHaveCount(0);
 expect(await page.locator('#mets').innerText()).toBe(initial);
 expect(await page.locator('#cap').innerText()).toBe(caption);
 await run('cat salvo.yaml | grep replicas');
 await expect(page.locator('.tout')).toContainText('replicas: 2');
 await run('k get deploy api');
 await expect(page.locator('.tout')).toContainText('2/2');
 await go(page,'escala-2');
 await expect(status).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});
