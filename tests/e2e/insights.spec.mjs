import {test,expect} from '@playwright/test';
import {open,go} from './helpers.mjs';

test('metas, calendário, filtros e certificações com histórico local',async({page})=>{
  const errors=await open(page,'revisao','pt');
  await page.evaluate(()=>K8SEvidence.record([['lab:15:correcao','independente'],['service-p1','erro']]));
  await page.click('a[href="#consistencia"]');
  await expect(page.locator('.year-grid button')).toHaveCount(365);
  await page.fill('[name=daily]','8');
  await page.fill('[name=weekly]','3');
  await page.click('#activity-goals button');
  await page.reload();
  await expect(page.locator('#activity-summary')).toContainText('2/8');
  await page.click('[data-origin=ai]');
  await expect(page.locator('#activity-summary')).toContainText('0/8');
  await page.click('a[href="#prontidao"]');
  await expect(page.locator('.exam-domain')).toHaveCount(4);
  await expect(page.locator('#exam-report')).toContainText('Dados insuficientes');
  await page.setViewportSize({width:360,height:800});
  for(const id of ['kcna','kcsa','cka','ckad','cks']){
    await page.click('[data-exam-id='+id+']');
    await expect(page.locator('#exam-report')).not.toContainText('undefined');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
  await expect(page.locator('#exam-report')).toContainText('100% (1/1)');
  await page.click('a[href="#consistencia"]');
  await expect(page.locator('#activity-goals')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(errors).toEqual([]);
});

test('idle and explicit pauses exclude time, activity survives backup',async({page})=>{
  await page.clock.install();
  const errors=await open(page,'consistency','en');
  await page.click('[data-origin=local]');
  await page.clock.runFor(70000);
  const ms=()=>page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('k8s-activity')).days).reduce((s,v)=>s+v[3],0));
  expect(await ms()).toBeGreaterThan(59000);
  expect(await ms()).toBeLessThan(63000);
  await page.click('#activity-pause');
  const before=await ms();
  await page.click('[data-origin=all]');
  await page.clock.runFor(20000);
  expect(await ms()).toBe(before);
  await go(page,'review');
  await page.click('[data-study=backup]');
  expect(await page.evaluate(()=>JSON.parse(K8SStudy.backup(K8SStudy.read(localStorage))).data.activity.days)).toBeTruthy();
  expect(errors).toEqual([]);
});

test('limite do histórico arquiva uma tentativa sem duplicar o total',async({page})=>{
  const errors=await open(page,'intro-1','pt');
  await page.evaluate(()=>{
    K8SEvidence.record(Array.from({length:2000},()=>['service-p1','independente']));
    K8SEvidence.record([['service-p2','erro']]);
  });
  await go(page,'consistencia');
  await expect(page.locator('#day-info')).toContainText('2001 tentativas');
  await page.reload();
  await expect(page.locator('#day-info')).toContainText('2001 tentativas');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('k8s-evidence')).length)).toBe(2000);
  expect(errors).toEqual([]);
});
