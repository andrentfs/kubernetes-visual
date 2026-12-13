import {test,expect} from '@playwright/test';
import {open} from './helpers.mjs';

test('sete tentativas, filtros, reforço e reteste',async({page})=>{
  const errors=await open(page,'intro-1','pt');
  await page.evaluate(()=>{
    const now=Date.now(),day=86400000;
    const ids=['service-p1','pods-c3','lesson:intro'];
    const id='ia-0123456789abcdef01234567',mode='revisao';
    const report={schema:'kubernetes-visual/avaliacao-ia',versao:1,sessao:{id,modalidade:mode,encerrada:true},
      exercicios:ids.map((competencia,i)=>({competencia,licao:['service','pods','intro'][i],dimensao:'conceito',
        resultado:i===2?'independente':'assistido',evidencia:'<texto privado>'})),recomendacoes:['Rever o cache']};
    localStorage.setItem('k8s-ai-sessions',JSON.stringify([{id,mode,ids,minutes:10,created:now-100,received:now,report},
      {id:'ia-1123456789abcdef01234567',mode,ids,minutes:10,created:now,received:null,report:null}]));
    localStorage.setItem('k8s-evidence',JSON.stringify([10,6,3,1].map((n,i)=>({id:ids[i%2],at:now-n*day,result:i===3?'erro':'independente'}))));
  });
  await page.locator('#side [data-nav=desempenho]').click();
  const stats=page.locator('.pf-stats b');
  await expect(stats).toHaveText(['7','4','2','1','57%','1']);
  await page.click('[data-source=ai]');
  await expect(stats).toHaveText(['3','1','2','0','33%','1']);
  await page.click('[data-source=local]');
  await page.click('[data-days="7"]');
  await expect(stats).toHaveText(['3','2','0','1','67%','0']);
  await page.click('[data-days="90"]');
  await page.click('[data-source=all]');
  await page.setViewportSize({width:360,height:800});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.click('.pf-focus .go');
  await expect(page.locator('#study-mode')).toHaveValue('reforco');
  await page.click('#study-generate');
  await expect(page.locator('#study-prompt')).not.toHaveValue(/texto privado/);
  await page.goBack();
  await page.locator('a[href="#reteste/service-p1"]').click();
  await page.locator('.rqc .rqb').first().click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-evidence')).length)).toBe(5);
  expect(errors).toEqual([]);
});

test('empty dashboard offers a diagnostic in English',async({page})=>{
  const errors=await open(page,'performance','en');
  await page.locator('.pf .go').click();
  await expect(page.locator('#study-mode')).toHaveValue('diagnostica');
  expect(errors).toEqual([]);
});
