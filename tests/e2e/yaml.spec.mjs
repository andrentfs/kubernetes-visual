import {test,expect} from '@playwright/test';
import {open} from './helpers.mjs';

test('Deployment · edição, validação, consultas e retorno',async({page})=>{
  const errors=await open(page,'pods-5');
  await page.locator('a[href="#sim/yaml"]').click();
  const input=page.locator('[name=replicas]');
  const pods=page.locator('.yaml-nodes span');
  const log=page.locator('.yaml-log');
  await expect(pods).toHaveCount(3);
  await input.fill('10');
  await expect(pods).toHaveCount(3);
  await input.press('Enter');
  await expect(pods).toHaveCount(10);
  await expect(log).toContainText('10/10');
  await page.locator('[data-query=pods]').click();
  await expect(log).toContainText('web-demo-10');
  for(const value of ['','-1','1.2','11','01','2e0','x']){
    await input.fill(value);
    await input.press('Enter');
    await expect(input).toHaveAttribute('aria-invalid','true');
    await expect(pods).toHaveCount(10);
    await expect(log).toContainText('web-demo-10');
  }
  await input.fill('0');
  await page.getByRole('button',{name:'Aplicar',exact:true}).click();
  await expect(pods).toHaveCount(0);
  await expect(log).toContainText('No resources');
  await page.locator('.yaml-lab > a').first().click();
  await expect(page).toHaveURL(/#pods-5$/);
  await expect(page.locator('#cert')).toBeHidden();
  expect(errors).toEqual([]);
});

test('mobile · copy, reset and language',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  const errors=await open(page,'sim/yaml','en');
  await page.locator('[name=replicas]').fill('5');
  await page.locator('#yaml-copy').click();
  await expect(page.locator('.yaml-lab textarea')).toHaveValue(/spec:\n  replicas: 5\n  selector:/);
  await page.locator('.yaml-lab [type=submit]').click();
  await page.locator('#langB').click();
  await page.locator('#langM [data-l="pt"]').click();
  await expect(page.locator('#yaml-summary')).toContainText('5/5 pods prontos');
  await page.locator('.yaml-lab [type=reset]').click();
  await expect(page.locator('#yaml-summary')).toContainText('3/3');
  expect(await page.locator('.yaml-lab').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('Service, porta e Ingress distinguem os pontos de falha',async({page})=>{
  const errors=await open(page,'service-1');
  await page.locator('a[href="#sim/yaml/service"]').click();
  const send=page.locator('#yaml-send'), info=page.locator('#yaml-summary');
  const apply=async value=>{
    await page.locator('.yaml-lab form select').selectOption(value);
    await page.locator('.yaml-lab [type=submit]').click();
  };
  await send.click();
  await expect(info).toContainText('Sem destinos');
  await apply('web');
  await send.click();
  await expect(page.locator('.received')).toContainText('web-demo-1');
  await send.click();
  await expect(page.locator('.received')).toContainText('web-demo-2');
  await page.locator('nav a[href="#sim/yaml/port"]').click();
  await expect(info).toContainText('recusada');
  await expect(page.locator('.yaml-log')).toContainText('10.0.0.3:8080');
  await apply('80');
  await send.click();
  await expect(info).toContainText('HTTP 200');
  await page.locator('nav a[href="#sim/yaml/ingress"]').click();
  await expect(info).toContainText('404');
  await apply('/');
  await expect(page.locator('.yaml-matrix .miss')).toHaveText('× /api → 200');
  await apply('/loja');
  await expect(page.locator('.yaml-matrix .miss')).toHaveCount(0);
  await page.locator('#yaml-url').selectOption('/loja/ofertas');
  await send.click();
  await expect(info).toContainText('HTTP 200');
  await page.locator('#yaml-url').selectOption('/api');
  await expect(info).toContainText('404');
  await expect(page.locator('.received')).toHaveCount(0);
  await page.locator('nav a[href="#sim/yaml/service"]').click();
  await expect(page.locator('[name=service]')).toHaveValue('web');
  await page.locator('.yaml-lab > a').first().click();
  await expect(page).toHaveURL(/#service-1$/);
  expect(errors).toEqual([]);
});

test('CPU, readiness and image on narrow screens',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/yaml/cpu','en');
  const apply=async value=>{
    await page.locator('.yaml-lab form select').selectOption(value);
    await page.locator('.yaml-lab [type=submit]').click();
  };
  await expect(page.locator('.yaml-pending')).toContainText('Pending');
  await apply('1500m');
  await expect(page.locator('.yaml-nodes span')).toHaveCount(0);
  await apply('500m');
  await expect(page.locator('.yaml-nodes meter')).toHaveCount(2);
  await expect(page.locator('.yaml-nodes span')).toHaveCount(3);
  await page.locator('nav a[href="#sim/yaml/probe"]').click();
  await expect(page.locator('.unready')).toHaveCount(3);
  await apply('/');
  await expect(page.locator('.unready')).toHaveCount(0);
  await page.locator('nav a[href="#sim/yaml/image"]').click();
  await apply('1.29-alpine');
  await expect(page.locator('.yaml-nodes span').first()).toContainText('1.29-alpine');
  await expect(page.locator('#yaml-detail')).toContainText('revision 2');
  await expect(page.locator('.yaml-log')).toContainText('nginx:1.29-alpine');
  await apply('1.29-alpine');
  await expect(page.locator('#yaml-detail')).toContainText('revision 2');
  expect(errors).toEqual([]);
});

for(const theme of ['light','dark']){
  test('Ingress · HTTP 200 e objetivo do exercício · '+theme,async({page})=>{
    const errors=await open(page,'sim/yaml/ingress');
    await page.evaluate(theme=>document.documentElement.dataset.k8s=theme,theme);
    await page.selectOption('#yaml-url','/api');
    for(let i=0;i<8;i++)await page.click('#yaml-send');
    const receiver=page.locator('.yaml-nodes .received');
    await expect(receiver).toHaveText(/web-demo-2/);
    await expect(page.locator('#yaml-summary')).toContainText('HTTP 200');
    await expect(page.locator('.yaml-matrix .miss')).toHaveCount(3);
    const [r,g,b]=await receiver.evaluate(el=>getComputedStyle(el).backgroundColor.match(/\d+/g).map(Number));
    expect(g).toBeGreaterThan(Math.max(r,b));
    await page.selectOption('[name=ingress]','/loja');
    await page.click('.yaml-lab [type=submit]');
    await page.click('#yaml-send');
    await expect(receiver).toHaveCount(0);
    await expect(page.locator('.yaml-route .excluded')).toHaveCount(1);
    await expect(page.locator('.yaml-matrix .met')).toHaveCount(3);
    await expect(page.locator('#yaml-summary')).toContainText('404');
    await page.selectOption('#yaml-url','/loja');
    await page.click('#yaml-send');
    await expect(receiver).toHaveCount(1);
    await expect(page.locator('#yaml-feedback')).not.toContainText('404');
    expect(errors).toEqual([]);
  });
}
