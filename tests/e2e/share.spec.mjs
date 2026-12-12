import {test,expect} from '@playwright/test';
import {open} from './helpers.mjs';

async function setup(page,blocked=false) {
  await page.addInitScript(block=>{
    window.shared=[];
    window.copies=[];
    window.open=(...args)=>window.shared.push(args);
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{
      if(block)throw Error('denied');
      window.copies.push(value);
    }}});
  },blocked);
  const errors=await open(page,'revisao','pt');
  await page.click('#study-generate');
  return errors;
}
const messages=page=>page.evaluate(()=>({shared:window.shared,copies:window.copies}));

test('gera e copia localmente, pede confirmação e compartilha só a prévia atual',async({page})=>{
  const errors=await setup(page);
  const area=page.locator('#study-prompt');
  const prompt=await area.inputValue();
  expect(await area.evaluate(field=>field.scrollTop)).toBe(0);
  expect(await messages(page)).toEqual({shared:[],copies:[prompt]});
  await expect(page.locator('#study-feedback')).toContainText('copiado');
  for(const name of ['ChatGPT','Claude']) {
    const provider=page.getByRole('button',{name:'Enviar ao '+name});
    await expect(provider).toBeVisible();
    await expect.poll(()=>provider.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  }
  const draft='Olá & treino? + /#\nTeste de revisão 🚀';
  await area.fill(draft);
  page.once('dialog',d=>d.dismiss());
  await page.click('#study-chatgpt');
  expect(await messages(page)).toEqual({shared:[],copies:[prompt]});
  for(const [i,[name,base]] of [['claude','https://claude.ai/new'],['chatgpt','https://chatgpt.com/']].entries()){
    page.once('dialog',d=>d.accept());
    await page.click('#study-'+name);
    const {shared,copies}=await messages(page);
    expect(shared).toHaveLength(i+1);
    const [href,tab,features]=shared[i];
    const url=new URL(href);
    expect(url.origin+url.pathname).toBe(base);
    expect(url.searchParams.get('q')).toBe(draft);
    expect(tab).toBe('_blank');
    expect(features).toContain('noopener');
    expect(features).toContain('noreferrer');
    expect(copies.at(-1)).toBe(draft);
  }
  expect(await page.locator('#study-output [href*="?q="]').count()).toBe(0);
  await area.fill('   ');
  await expect(page.locator('#study-claude')).toBeDisabled();
  await expect(page.locator('#study-chatgpt')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('prompt longo usa cópia integral e conversa vazia no celular',async({page})=>{
  await page.setViewportSize({width:375,height:820});
  const errors=await setup(page);
  const draft='ação '.repeat(1300);
  await page.fill('#study-prompt',draft);
  page.once('dialog',d=>d.accept());
  await page.click('#study-claude');
  const {shared,copies}=await messages(page);
  expect(shared[0][0]).toBe('https://claude.ai/new');
  expect(copies.at(-1)).toBe(draft);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(errors).toEqual([]);
});

test('cópia bloqueada permite seleção e não perde um texto longo',async({page})=>{
  const errors=await setup(page,true);
  const area=page.locator('#study-prompt');
  await expect(page.locator('#study-feedback')).toContainText('manual');
  await area.fill('x'.repeat(7001));
  page.once('dialog',d=>d.accept());
  await page.click('#study-chatgpt');
  expect((await messages(page)).shared).toEqual([]);
  expect(await area.evaluate(e=>e.selectionEnd-e.selectionStart)).toBe(7001);
  await expect(page.locator('#study-feedback a')).toHaveAttribute('href','https://chatgpt.com/');
  expect(errors).toEqual([]);
});
