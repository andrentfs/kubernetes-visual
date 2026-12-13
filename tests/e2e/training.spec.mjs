import {test,expect} from '@playwright/test';
import {open,go} from './helpers.mjs';

test('treino local permite trocar, pular, retomar e registrar confiança',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'revisao','pt');
  await page.selectOption('#training-time','15');
  await page.click('#training-start');
  const blocks=page.locator('[data-block]');
  await expect(blocks).toHaveCount(3);
  await blocks.first().locator('[data-act=swap]').click();
  await blocks.first().locator('select').selectOption('service-p1');
  await blocks.nth(1).locator('[data-act=skip]').click();
  await blocks.last().locator('[data-act=done]').click();
  await page.reload();
  await expect(blocks.nth(1)).toContainText('Pulado');
  await expect(blocks.last()).toContainText('Concluído');
  expect(await page.evaluate(()=>localStorage.getItem('k8s-evidence'))).toBeNull();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.click('.training-head a');
  await page.selectOption('.rqc select','guess');
  await page.locator('.rqc .rqb').first().click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-evidence'))[0].confidence)).toBe('guess');
  expect(errors).toEqual([]);
});

test('notas privadas, treino selecionado, memória editável e nível automático',async({page})=>{
  const errors=await open(page,'intro-1','en');
  await page.evaluate(()=>K8SEvidence.record([['service-p1','erro'],['service-p1','assistido']]));
  await go(page,'review');
  const book=page.locator('#notebook');
  async function expand(){
    await book.locator(':scope > summary').click();
    await book.locator('.book-entry summary').click();
  }
  await expand();
  await book.locator('textarea').fill('private <test>');
  await page.click('[data-note=save]');
  await page.reload();
  await expand();
  await expect(book.locator('textarea')).toHaveValue('private <test>');
  await book.locator('input').check();
  await page.click('#book-local');
  await expect(page.locator('[data-block]')).toHaveCount(1);
  await page.click('#book-ai');
  await expect(page.locator('#study-mode')).toHaveValue('reforco');
  await page.selectOption('#study-level','auto');
  await page.check('#memory-toggle');
  await expect(page.locator('#memory-text')).toHaveValue(/Mistake × 1/);
  await page.click('#study-generate');
  const prompt=page.locator('#study-prompt');
  await expect(prompt).toHaveValue(/Soft level/);
  await expect(prompt).toHaveValue(/Mistake × 1/);
  await expect(prompt).not.toHaveValue(/private/);
  await page.fill('#memory-text','Edited text');
  await page.click('#study-generate');
  await expect(prompt).toHaveValue(/Edited text/);
  await page.uncheck('#memory-toggle');
  await page.click('#study-generate');
  await expect(prompt).not.toHaveValue(/Edited text|Mistake × 1|private/);
  await page.click('[data-note=delete]');
  await expect(book.locator('textarea')).toHaveValue('');
  expect(errors).toEqual([]);
});
