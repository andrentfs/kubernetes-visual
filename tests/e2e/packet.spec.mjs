import {test,expect} from '@playwright/test';
import {open} from './helpers.mjs';

const select=(page,name,value)=>page.locator('#packet-'+name).selectOption(value);
const next=page=>page.locator('#step [data-a="next"]').click();
const end=page=>page.locator('#simr').press('End');

test('Service → DNAT → resposta, revisão pelo histórico e retorno à lição', async ({page})=>{
  const errors=await open(page,'service-3','pt');
  await expect(page.locator('script[src$="/packet.js"]')).toHaveCount(0);
  await page.locator('a[href="#sim/packet"]').click();
  await expect(page.locator('#title')).toHaveText('Caminho da requisição');
  await expect(page.locator('#term')).toBeHidden();
  await next(page);
  await expect(page.locator('#pkt-live')).toContainText('10.96.125.205:80');
  await next(page);
  await expect(page.locator('#cap')).toContainText('DNAT');
  await expect(page.locator('#pkt-live')).toContainText('10.244.1.10:8080');
  await expect(page.locator('#mets')).toContainText('web-3');
  await page.locator('#simsp').selectOption('10');
  await page.locator('#simplay').click();
  await expect(page.locator('#mets')).toContainText('200 OK');
  await page.locator('#pkt-history [data-time="2"]').click();
  await expect(page.locator('#simr')).toHaveValue('2');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#pkt-history button')).toHaveCount(1);
  await page.locator('#chips a').click();
  await expect(page).toHaveURL(/#service-3$/);
  await expect(page.locator('#pkt-history')).toHaveCount(0);
  await expect(page.locator('#pkt-play')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveClass(/packetmode|simmode/);
  expect(errors).toEqual([]);
});

test('bloqueio e destinos ausentes são resultados independentes, inclusive ao trocar de idioma', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=await open(page,'netpol-1','en');
  await page.locator('a[href="#sim/packet"]').click();
  await expect(page.locator('#packet-policy')).toHaveValue('ingress');
  await page.locator('#simsp').selectOption('10');
  await page.locator('#pkt-play').click();
  await expect(page.locator('#mets')).toContainText('Blocked');
  await expect(page.locator('#cap')).toContainText('NetworkPolicy · Ingress');
  await page.locator('#langB').click();
  await page.locator('#langM [data-l="pt"]').click();
  await expect(page.locator('#mets')).toContainText('Bloqueio');
  await expect(page.locator('#pkt-history')).toHaveCount(1);
  await select(page,'policy','egress');
  await expect(page.locator('#simr')).toHaveValue('0');
  await end(page);
  await expect(page.locator('#cap')).toContainText('NetworkPolicy · Egress');
  await select(page,'target','empty');
  await end(page);
  await expect(page.locator('#mets')).toContainText('Sem destino');
  await expect(page.locator('#packet-policy')).toBeDisabled();
  await expect(page.locator('#pkt-history')).not.toContainText('DNAT');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('todos os percursos desenham trechos válidos em ambos os idiomas', async ({page})=>{
  const errors=await open(page,'sim/packet','pt');
  await expect(page.locator('#packet-entry')).toBeVisible();
  for(const lang of ['pt','en']){
    if(lang==='en') {
      await page.locator('#langB').click();
      await page.locator('#langM [data-l="en"]').click();
      await expect(page.locator('#title')).toHaveText('Request path');
    }
    const failures=await page.evaluate(()=>{
      const issues=[];
      function visit(fields) {
        if(fields.length) {
          const id='#packet-'+fields[0];
          for(const opt of Array.from(document.querySelector(id).options)){
            const field=document.querySelector(id);
            field.value=opt.value;
            field.dispatchEvent(new Event('change',{bubbles:true}));
            visit(fields.slice(1));
          }
          return;
        }
        const sim=SIMUI.sim();
        while(!sim.get().done){
          const {state:s,t}=sim.stepForward();
          const {from,to}=s.history.at(-1);
          const visible=id=>document.querySelector('#sv [data-eid="'+id+'"]');
          if(!visible(from)||(to&&!visible(to))||window.__audit().length||
            /undefined/.test(document.querySelector('.app').textContent)) issues.push([s.cfg,t]);
        }
      }
      visit(['entry','target','mode','policy']);
      return issues;
    });
    expect(failures).toEqual([]);
  }
  expect(errors).toEqual([]);
});
