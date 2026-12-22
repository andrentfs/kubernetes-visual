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
 await run('k get deploy api -o yaml | diff -u salvo.yaml -');
 await expect(page.locator('#term .tout .tg').filter({hasText:'replicas: 4'})).toBeVisible();
 await expect(page.locator('#term .tout .tr').filter({hasText:'replicas: 2'})).toBeVisible();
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

test('history restores drafts and diff completes filenames without running',async({page})=>{
 const errors=await open(page,'pods-7');
 const input=page.locator('#term input');
 for(const cmd of ['echo first > snapshot.txt','echo second','echo third']){
  await input.fill(cmd);
  await input.press('Enter');
 }
 await expect(page.locator('#term .tout .cm')).toHaveCount(3);
 await input.fill('echo');
 await input.press('Control+r');
 await expect(input).toHaveValue('echo third');
 await input.press('Control+r');
 await expect(input).toHaveValue('echo second');
 await input.press('Escape');
 await expect(input).toHaveValue('echo');
 await input.fill('draft');
 await input.press('ArrowUp');
 await input.press('ArrowDown');
 await expect(input).toHaveValue('draft');
 await input.fill('diff -q snap');
 await input.press('Tab');
 await expect(input).toHaveValue('diff -q snapshot.txt ');
 await expect(page.locator('#term .tout .cm')).toHaveCount(3);
 expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('help pods · editable examples · '+lang,async({page})=>{
 await page.setViewportSize({width:375,height:812});
 const errors=await open(page,'pods-1',lang);
 const term=page.locator('#term'),input=term.locator('input');
 await term.getByRole('button',{name:'help pods',exact:true}).click();
 const examples=term.locator('.exercise button');
 await expect(examples).toHaveCount(4);
 await examples.first().click();
 await expect(input).toHaveValue('k get pods -A --no-headers > pods.txt');
 await expect(input).toBeFocused();
 await expect(term.locator('.tout .cm')).toHaveCount(1);
 await input.press('Enter');
 await examples.nth(1).click();
 await input.press('Enter');
 await expect(term.locator('.tout > div').last()).toHaveText(/^[1-9]\d*$/);
 expect(await term.evaluate(t=>t.scrollWidth<=t.clientWidth)).toBeTruthy();
 expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('kubectl edit · validate, commit and discard · '+lang,async({page})=>{
 if(lang==='en')await page.setViewportSize({width:390,height:844});
 const errors=await open(page,'escala-1',lang);
 const input=page.locator('#term input'),editor=page.locator('.term-editor'),field=editor.locator('textarea');
 const run=async cmd=>{await input.fill(cmd);await input.press('Enter')};
 await input.fill('k ed');
 await input.press('Tab');
 await expect(input).toHaveValue('k edit ');
 await run('k edit deploy/api');
 await expect(field).toBeFocused();
 await expect(field).toHaveValue(/replicas: 2/);
 const original=await field.inputValue();
 await field.fill(original.replace('replicas: 2','replicas: 13'));
 await editor.locator('[data-save]').click();
 await expect(editor.locator('output')).toContainText('12');
 await expect(field).toHaveValue(/replicas: 13/);
 await expect(page.locator('.tscene')).toBeHidden();
 await field.fill(original.replace('replicas: 2','replicas: 4').replace(/image: .+/,'image: loja/api:5'));
 await expect(editor.locator('output')).toContainText('2 → 4');
 expect(await editor.evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true);
 await field.press('Escape');
 await expect(field).toHaveAttribute('readonly','');
 await page.keyboard.type(':wq');
 await page.keyboard.press('Enter');
 await expect(editor).toHaveCount(0);
 await expect(input).toBeFocused();
 await expect(page.locator('.tscene')).toContainText('loja/api:5');
 await expect(page.locator('#fg .ent[data-eid^="practice-"]:not(._gone)')).toHaveCount(4);
 await expect(page.locator('.tscene')).toContainText('4/4');
 await run('kubectl edit deployment api');
 await field.fill('bad');
 await editor.locator('[data-close]').click();
 await expect(editor).toBeVisible();
 await editor.locator('[data-close]').click();
 await expect(editor).toHaveCount(0);
 await expect(page.locator('.tscene')).toContainText('4/4');
 await run('k get deploy api -o yaml > copy.yaml');
 await run('vim copy.yaml');
 await expect(field).toHaveValue(/replicas: 4/);
 await field.fill((await field.inputValue()).replace('replicas: 4','replicas: 1'));
 await field.press('Control+s');
 await expect(editor).toHaveCount(0);
 await expect(page.locator('.tscene')).toContainText('4/4');
 await run('k apply -f copy.yaml');
 await expect(page.locator('.tscene')).toContainText('1/1');
 expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('ADR-042 · JSONPath lesson builds, checks and expands · '+lang,async({page})=>{
 if(lang==='en')await page.setViewportSize({width:375,height:812});
 const errors=await open(page,'jsonpath-6',lang);
 const term=page.locator('#term'),guide=term.locator('.query-guide'),input=term.locator('.tin input');
 await expect(guide.locator('summary')).toBeVisible();
 await term.locator('.term-expand').click();
 await expect(page.locator('.term-wide')).toBeVisible();
 const next=guide.locator('[data-next]'),preview=guide.locator('.qg-res pre');
 for(let i=0;i<4;i++)await next.click();
 await expect(preview).toContainText('10.244.');
 expect((await preview.innerText()).trim().split('\n')).toHaveLength(4);
 await guide.locator('[data-fill]').click();
 await expect(input).toBeFocused();
 await input.press('Enter');
 await expect(term.locator('.tout .cm')).toHaveCount(1);
 await expect(term.locator('.tout')).toContainText('api-7d9');
 // A tarefa compara a saída, e não o texto do comando.
 await input.fill("k get pods -o jsonpath='{range .items[*]}{.metadata.name} {.metadata.nome}{end}'");
 await input.press('Enter');
 await expect(guide.locator('output')).toContainText(/Ainda não|Not yet/);
 await input.fill(`k get po -o jsonpath='{range .items[*]}{.metadata.name}{"\\t"}{.spec.nodeName}{"\\n"}{end}'`);
 await input.press('Enter');
 await expect(guide.locator('output')).toContainText(/Certo|Correct/);
 expect(await term.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
 await input.press('Escape');
 await expect(page.locator('.term-wide')).toBeHidden();
 await expect(term.locator('.tout .cm')).toHaveCount(3);
 expect(errors).toEqual([]);
});

test('ADR-042 · other lessons keep the query, not the course',async({page})=>{
 const errors=await open(page,'rbac-1','pt');
 const term=page.locator('#term'),input=term.locator('.tin input');
 await expect(term.locator('.query-guide')).toBeHidden();
 await expect(term.locator('.task-q')).toContainText('Quem tem cluster-admin?');
 await term.locator('.task-q button').click();
 await expect(term.locator('.tout')).toContainText('ci-bot');
 await input.fill('help jsonpath');
 await input.press('Enter');
 await term.locator('.tlink a').click();
 await expect(page).toHaveURL(/#jsonpath-3$/);
 await expect(term.locator('.query-guide')).toBeVisible();
 expect(errors).toEqual([]);
});
