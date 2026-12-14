import {test,expect} from '@playwright/test';
import {open} from './helpers.mjs';

for(const lang of ['pt','en'])for(const id of ['01','02']){
 test('incident '+id+' '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:390,height:830});
  const errors=await open(page,'sim/incident/'+id,lang);
  const click=sel=>page.locator('.lab '+sel).click({timeout:5000});
  const query=i=>click('[data-query="'+i+'"]');
  const selector=id==='01';
  await expect(page.locator('.lab')).toBeVisible();
  await expect(page.locator('.lab')).not.toContainText(/wbe|readyz/);
  if(lang==='en')await click('[data-act=hint]');
  await query(1);
  await query(0);
  if(!selector)await query(3);
  await page.selectOption('[name=cause]',selector?'selector':'probe');
  await page.selectOption('[name=proof]',selector?'labels':'path');
  await click('#diagnose button');
  await click('[data-fix='+(selector?'selector':'probe')+']');
  await click('[data-act=retry]');
  await expect(page.locator('#labStatus')).not.toHaveText('HTTP 200');
  await query(selector?2:0);
  await click('[data-act=retry]');
  await expect(page.locator('#labStatus')).toHaveText('HTTP 200');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await click('[data-act=reset]');
  await expect(page.locator('#labLog')).toBeEmpty();
  await click('header a');
  await expect(page.locator('#dia #sv')).toBeVisible();
  expect(errors).toEqual([]);
 });
}

test('from lesson, keyboard, language, wrong choices and return',async({page})=>{
 const errors=await open(page,'trouble-5');
 await page.locator('#chips [href="#sim/incident/01"]').click();
 const input=page.locator('#labInput');
 await input.fill('k describe service web');
 await input.press('Enter');
 await page.click('#langB');
 await page.click('#langM [data-l=en]');
 await expect(page.locator('#labFacts')).toContainText('app=wbe');
 await input.fill('kubectl get pods --show-labels');
 await input.press('Enter');
 await page.selectOption('[name=cause]','probe');
 await page.selectOption('[name=proof]','path');
 await page.click('#diagnose button');
 await expect(page.locator('#labMessage')).toContainText('ready');
 await page.selectOption('[name=cause]','selector');
 await page.selectOption('[name=proof]','labels');
 await page.click('#diagnose button');
 await page.click('[data-fix=probe]');
 await expect(page.locator('#labMessage')).toContainText('persists');
 await page.click('.lab header a');
 await expect(page).toHaveURL(/#trouble-5$/);
 await expect(page.locator('#dia #sv')).toBeVisible();
 expect(errors).toEqual([]);
});

test('file URL, evidence links and switching simulations',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',r=>r.fulfill({body:''}));
 await page.goto(new URL('../../index.html?lang=pt#sim/incident/02',import.meta.url).href);
 await page.click('.lab [data-query="1"]');
 await page.click('.lab [data-query="0"]');
 await page.click('.lab [data-query="3"]');
 await page.locator('#labFacts [data-source]').first().click();
 await expect(page.locator('#labLog div:focus')).toContainText('Selector');
 await page.evaluate(()=>location.hash='sim/nodefail');
 await expect(page.locator('#dia #sv')).toBeVisible();
 await page.evaluate(()=>location.hash='sim/incident/01');
 await expect(page.locator('#labLog')).toBeEmpty();
 await expect(page.locator('#labDiagram svg')).toBeVisible();
 expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('catalog '+lang+' • all fourteen follow-up cases',async({page})=>{
 const errors=await open(page,'sim/incident/03',lang);
 if(lang==='pt')await page.setViewportSize({width:390,height:820});
 for(let n=3;n<=16;n++){
  const id=String(n).padStart(2,'0');
  await expect(page.locator('#labCase')).toHaveValue(id);
  const click=sel=>page.locator('.lab '+sel).click({timeout:3500});
  const queries=await page.locator('.labQueries button').count();
  if(n%2===0)await click('[data-act=hint]');
  for(let i=0;i<queries;i++)await click('[data-query="'+i+'"]');
  await page.selectOption('[name=cause]','repair',{timeout:3000});
  await page.selectOption('[name=proof]','pair');
  await click('#diagnose button');
  await click('[data-fix=repair]');
  await click('[data-act=retry]');
  await expect(page.locator('#labStatus')).not.toHaveText('OK');
  for(let i=0;i<queries;i++)await click('[data-query="'+i+'"]');
  await click('[data-act=retry]');
  await expect(page.locator('#labStatus')).toHaveText('OK');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id).toBe(true);
  if(n<16)await click('#labTask a:last-child');
 }
 expect(errors).toEqual([]);
});

test('Tab, arrow selection, Escape and history in both terminals',async({page})=>{
 const errors=await open(page,'trouble-5');
 for(const selector of ['#term input','#labInput']){
  const field=page.locator(selector);
  await field.fill('kubec');
  await field.press('Tab');
  await expect(field).toHaveValue('kubectl ');
  await field.fill('k des');
  await field.press('Tab');
  await expect(field).toHaveValue('k describe ');
  await field.fill('k get p');
  await field.press('ArrowDown');
  await field.press('Enter');
  await expect(field).toHaveValue(/^k get p\w+ $/);
  await field.fill('k get pods');
  await field.press('Enter');
  await field.press('ArrowUp');
  await expect(field).toHaveValue('k get pods');
  await field.fill('k g');
  await field.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded','false');
  if(selector==='#term input')await page.click('#chips [href="#sim/incident/01"]');
 }
 expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('T3.5 · evidence by page and saved files · '+lang,async({page})=>{
 if(lang==='en')await page.setViewportSize({width:375,height:800});
 const errors=await open(page,'sim/incident/01',lang);
 const input=page.locator('#labInput'),facts=page.locator('#labFacts');
 const run=async command=>{await input.fill(command);await input.press('Enter')};
 await run('k describe svc web > svc.txt');
 await run('echo Selector: app=wbe');
 await run('cat svc.txt | wc -l');
 await expect(facts.locator('button')).toHaveCount(0);
 await run('echo linha > linhas');
 await run('cat linhas linhas linhas linhas linhas linhas linhas linhas svc.txt > tudo');
 await run('more tudo');
 await expect(page.locator('#labPager')).toBeVisible();
 await expect(facts.locator('button')).toHaveCount(0);
 await input.press('q');
 await expect(page.locator('#labPager')).toBeHidden();
 await run('more tudo');
 await page.click('#labPager [data-page="8"]');
 await expect(facts).toContainText('app=wbe');
 await expect(page.locator('#labPager')).toBeVisible();
 await input.press('Space');
 await run('k get po --show-labels | tee pods.txt');
 await page.selectOption('[name=cause]','selector');
 await page.selectOption('[name=proof]','labels');
 await page.click('#diagnose button');
 await page.click('[data-fix=selector]');
 await run('cat svc.txt');
 await expect(facts.locator('button')).toHaveCount(0);
 await run('k get endpointslices > ok.txt');
 await expect(facts.locator('button')).toHaveCount(0);
 await run('cat ok.txt');
 await page.click('[data-act=retry]');
 await expect(page.locator('#labStatus')).toHaveText('HTTP 200');
 await page.click('[data-act=reset]');
 await run('cat ok.txt');
 await expect(page.locator('#labLog')).toContainText(/inexistente|No such file/);
 expect(errors).toEqual([]);
});
