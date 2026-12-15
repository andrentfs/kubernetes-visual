import {test,expect} from '@playwright/test';
import {open} from './helpers.mjs';

test('Extras · do chamado ao postmortem, sem mudar o progresso',async({page})=>{
  const errors=await open(page,'intro-1');
  const progress=()=>page.evaluate(()=>localStorage.getItem('k8s-done'));
  const before=await progress();
  await page.click('#side details[data-m="6"] summary');
  await page.click('#side .playground-link');
  await page.click('a[href="#sim/oncall/01"]');
  const reply=id=>page.click('[data-reply="'+id+'"]');
  const advance=async n=>{for(let i=0;i<n;i++)await page.click('#sc-next');};
  await expect(page.locator('.shift-strip')).toContainText('P1');
  await reply('ack');
  await expect(page.locator('.shift-feed')).toContainText('Mariana');
  await reply('inspect');
  await page.click('#shift-record');
  await page.selectOption('#shift-status','resolved');
  await page.click('#shift-send');
  await expect(page.locator('.shift-strip')).toContainText('evidências');
  await page.fill('#sc-count','23');
  await page.click('#sc-apply');
  await advance(4);
  await reply('verify');
  await page.click('#sc-normal');
  await advance(5);
  await reply('verify');
  await page.click('#shift-contact');
  await page.selectOption('#shift-to','infra');
  await page.click('#shift-send');
  await expect(page.locator('#shift-delivery')).toContainText('Falta avisar Mariana');
  await expect(page.locator('[data-reply=finish]')).toBeDisabled();
  await page.selectOption('#shift-to','product');
  await page.click('#shift-send');
  await expect(page.locator('#shift-delivery')).toContainText('Equipe inteira avisada');
  await page.click('#shift-return');
  await expect(page.locator('[data-reply=finish]')).toBeFocused();
  await reply('finish');
  await expect(page.locator('.shift-report pre')).toContainText('Atualizações inconsistentes 1');
  await page.locator('.shift-evidence summary').press('Enter');
  await expect(page.locator('.shift-evidence dd')).toHaveText(['Registrado','1 / 1','Registrado','Registrado','2 / 2','0:00']);
  await page.click('#shift-ai');
  await expect(page.locator('.shift-report textarea')).toHaveValue(/mentor SRE/);
  expect(await progress()).toEqual(before);
  await page.click('#sc-reset');
  await expect(page.locator('.shift-report')).toBeHidden();
  expect(errors).toEqual([]);
});

test('mobile · alert and partial report in English',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/oncall/01','en');
  await page.click('[data-reply=ack]');
  await page.locator('#sc-seek').press('End');
  await expect(page.locator('.shift-report')).toContainText('Partial attempt');
  expect(await page.locator('.scaling').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('Playground abre pelo menu recolhido de Extras',async({page})=>{
  const errors=await open(page,'intro-1');
  await page.click('#sideH');
  await page.click('#rail [data-m="6"]');
  await page.click('#fly .playground-link');
  await expect(page).toHaveURL(/#sim\/scaling$/);
  await expect(page.locator('#sc-time')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Canal local · mensagem privada fica fora das duas prévias enviadas',async({page})=>{
  await page.addInitScript(()=>{
    window.shared=[];
    window.open=(...args)=>window.shared.push(args);
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
  });
  const errors=await open(page,'sim/oncall/02','pt');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.click('[data-reply=ack]');
  await page.click('#shift-contact');
  await expect(page.locator('#shift-to')).toBeFocused();
  await page.selectOption('#shift-to','product');
  const note='<b>revisão interna</b>';
  await page.fill('#shift-note',note);
  await page.click('#shift-send');
  await expect(page.locator('.shift-mine').last()).toContainText(note);
  await expect(page.locator('.shift-mine').last()).toHaveCSS('animation-name','none');
  await expect(page.locator('#shift-delivery')).toContainText('Mariana');
  await page.click('[data-reply=inspect]');
  await expect(page.locator('#shift-hpa')).toContainText('48 em espera');
  await page.selectOption('#shift-pool','8');
  await expect(page.locator('#shift-hpa')).toContainText('0 em espera');
  await page.locator('#sc-seek').press('End');
  await expect(page.locator('#shift-send')).toBeDisabled();
  const provider=name=>page.locator('[data-provider="'+name+'"]');
  page.once('dialog',d=>d.dismiss());
  await provider('ChatGPT').click();
  expect(await page.evaluate(()=>window.shared)).toEqual([]);
  const prompt=await page.locator('.shift-report textarea').inputValue();
  expect(prompt).toContain('Mariana');
  expect(prompt).not.toContain('revisão interna');
  for(const [name,base] of [['ChatGPT','https://chatgpt.com/'],['Claude','https://claude.ai/new']]){
    page.once('dialog',d=>d.accept());
    await provider(name).click();
    const [url,target,features]=await page.evaluate(()=>window.shared.at(-1));
    expect(url.split('?')[0]).toBe(base);
    expect(new URL(url).searchParams.get('q')).toBe(prompt);
    expect(target).toBe('_blank');
    expect(features).toContain('noreferrer');
    expect(await page.evaluate(()=>window.copied)).toEqual(prompt);
  }
  await page.click('#sc-reset');
  await expect(page.locator('#shift-to')).toHaveValue('team');
  await expect(page.locator('.shift-feed')).not.toContainText(note);
  expect(errors).toEqual([]);
});

test('Novo plantão alterna os sete ambientes e mantém o atual entre abas',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  const errors=await open(page,'sim/oncall/01','pt');
  const visited=new Set([page.url()]);
  for(let i=0;i<6;i++){
    const previous=page.url();
    await page.locator('.shift-head .shift-new').click();
    await page.waitForURL(url=>url.href!==previous);
    await expect(page.locator('.scaling nav [aria-current]')).toHaveAttribute('href',new URL(page.url()).hash);
    visited.add(page.url());
    await page.click('[data-reply=ack]');
    await page.click('[data-reply=inspect]');
    expect(await page.locator('.scaling').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  expect(visited.size).toBe(7);
  const current=page.url();
  await page.click('.scaling nav a[href="#sim/scaling"]');
  await page.click('.scaling nav a[href^="#sim/oncall/"]');
  await expect(page).toHaveURL(current);
  await expect(page.locator('.shift-facts')).toBeVisible();
  expect(errors).toEqual([]);
});

for(const [id,lang,diagnosis,lesson] of [
  ['05','pt','leak','128 Mi por contêiner'],
  ['06','en','routing','application listened on 80'],
  ['07','pt','capacity','Doze pools de oito']
]){
  test('Plantão '+id+' · do diagnóstico ao relatório em '+lang,async({page})=>{
    if(id==='06')await page.setViewportSize({width:375,height:812});
    const errors=await open(page,'sim/oncall/'+id,lang);
    const reply=id=>page.click('[data-reply="'+id+'"]');
    const advance=async n=>{for(let i=0;i<n;i++)await page.click('#sc-next');};
    const record=async cause=>{
      await page.selectOption('#shift-cause',cause);
      await page.click('#shift-record');
    };
    await reply('ack');
    await reply('inspect');
    await record(diagnosis);
    if(id==='05'){
      await page.click('#shift-restart');
      await advance(3);
      await expect(page.locator('#shift-hpa')).toContainText('OOMKilled × 2');
      await expect(page.locator('#sc-normal')).toBeHidden();
      await page.selectOption('#shift-release','v1');
    }else if(id==='06'){
      await page.selectOption('#shift-port','443');
      await expect(page.locator('.sc-flow')).toContainText('× 443');
      await page.selectOption('#shift-port','80');
      await expect(page.locator('.sc-flow')).toContainText('Ingress → Service');
    }else{
      await expect(page.locator('#shift-diagnosis')).toContainText('outra causa');
      await page.fill('#sc-count','12');
      await page.click('#sc-apply');
      await advance(4);
      await reply('verify');
      await expect(page.locator('.shift-feed')).toContainText('Banco saturado');
      await expect(page.locator('#sc-normal')).toBeHidden();
      await record('database');
      await page.selectOption('#shift-pool','8');
    }
    await advance(5);
    await reply('verify');
    await page.click('#sc-normal');
    await advance(6);
    await reply('verify');
    await page.selectOption('#shift-status','resolved');
    await page.click('#shift-send');
    await reply('finish');
    await expect(page.locator('.shift-report p')).toContainText(lesson);
    await page.click('#shift-ai');
    await expect(page.locator('.shift-report textarea')).toHaveValue(new RegExp(' · '+id+'\\n'));
    expect(await page.locator('.scaling').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await page.click('#sc-reset');
    await expect(page.locator('.shift-facts')).toBeHidden();
    await expect(page.locator('.shift-strip')).toContainText('P1');
    expect(errors).toEqual([]);
  });
}

for(const id of ['08','09','10','11'])for(const lang of ['pt','en']){
  test('Prévia '+id+' · ciclo completo · '+lang,async({page})=>{
    if(lang==='en')await page.setViewportSize({width:360,height:800});
    const errors=await open(page,'sim/oncall/01',lang);
    await page.locator('.scaling details').first().locator('summary').click();
    await page.click('a[href="#sim/oncall/'+id+'"]');
    const send=action=>page.click('[data-reply="'+action+'"]');
    const advance=async n=>{for(let i=0;i<n;i++)await page.click('#sc-next')};
    await send('ack');await send('inspect');
    if(id==='09'&&lang==='en'){
      expect(await page.locator('.shift-notice').evaluate(el=>{
        const toast=el.getBoundingClientRect(),button=document.querySelector('[data-reply=exception]').getBoundingClientRect();
        return el.hidden||toast.bottom<=button.top||toast.top>=button.bottom;
      })).toBe(true);
    }
    const record=async cause=>{
      await page.selectOption('#shift-cause',cause);
      await page.click('#shift-record');
    };
    if(id==='11'){
      await expect(page.locator('#shift-hpa')).toContainText('500m / 0 Mi');
      await expect(page.locator('.yaml-nodes')).toContainText('1024/1024 Mi');
      await record('ramCapacity');
      await page.selectOption('[data-setting=policy]',lang==='pt'?'ca':'karpenter');
      await advance(1);
      await expect(page.locator('.yaml-nodes > div')).toHaveCount(lang==='pt'?6:4);
    }else if(id==='09'){
      await record('capacity');
      await page.fill('#sc-count','23');
      await page.click('#sc-apply');
      await advance(4);
      await send('verify');
      await expect(page.locator('#sc-normal')).toBeHidden();
      await send('exception');
      await expect(page.locator('#shift-limit')).toContainText('0.600');
    }else{
      await record('zone');
      await send('reserve');await advance(2);
      await expect(page.locator('.yaml-nodes')).toContainText('· C');
      if(id==='10'){
        await record('database');
        await page.selectOption('#shift-pool','8');
      }
    }
    await advance(4);await send('verify');
    await page.click('#sc-normal');await advance(6);
    if(['08','10'].includes(id))await send('primary');
    await send('verify');
    await page.selectOption('#shift-status','resolved');
    await page.click('#shift-send');
    await send('finish');
    await expect(page.locator('.shift-report pre')).toContainText(/Plantão encerrado|Shift closed/);
    expect(await page.locator('.scaling').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

for(const lang of ['pt','en'])test('12 · alerta durante o monitoramento · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:375,height:812});
  const errors=await open(page,'sim/oncall/12',lang);
  const ack=page.locator('[data-reply=ack]');
  await expect(ack).toBeDisabled();
  await page.click('#shift-start');
  await expect(ack).toBeEnabled({timeout:8000});
  await expect(page.locator('.shift-strip')).toContainText('P1');
  await expect(page.locator('#sc-play')).toContainText(/Rodar|Play/);
  await page.click('#sc-back');
  await expect(ack).toBeDisabled();
  await page.click('#sc-next');
  await ack.click();
  await page.click('a[href="#sim/oncall/12/2"]');
  await expect(page.locator('#shift-start')).toBeVisible();
  await expect(ack).toBeDisabled();
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('Comparar plantões concluídos · '+lang,async({page})=>{
  if(lang==='en')await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/oncall/11',lang);
  const reply=id=>page.click('[data-reply="'+id+'"]');
  const advance=async n=>{for(let i=0;i<n;i++)await page.click('#sc-next')};
  const finish=async policy=>{
    await reply('ack');await reply('inspect');
    await page.selectOption('#shift-cause','ramCapacity');
    await page.click('#shift-record');
    await page.selectOption('[data-setting=policy]',policy);
    await advance(5);await reply('verify');
    await page.click('#sc-normal');await advance(6);await reply('verify');
    await page.selectOption('#shift-status','resolved');
    await page.click('#shift-send');await reply('finish');
  };
  await finish('ca');
  await expect(page.locator('#shift-compare')).toBeEmpty();
  await page.click('#shift-repeat');
  await advance(1);
  await finish('karpenter');
  await expect(page.locator('#shift-compare tbody tr')).toHaveCount(7);
  await expect(page.locator('[data-metric=ack] small')).toHaveText('+0:15');
  await expect(page.locator('[data-metric=failed] small')).toHaveText(/^\+/);
  await page.click('#shift-ai');
  await expect(page.locator('.shift-report textarea')).not.toHaveValue(/Mesmo plantão|Same shift/);
  expect(await page.locator('.scaling').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

for(const lang of ['pt','en'])test('Orientação opcional sem avançar o relógio · '+lang,async({page})=>{
  if(lang==='pt')await page.setViewportSize({width:360,height:800});
  const errors=await open(page,'sim/oncall/01',lang);
  const level=page.locator('#shift-level'),hint=page.locator('#shift-hint');
  const initial=await page.locator('#sc-alert').textContent();
  await expect(hint).toBeHidden();
  await level.selectOption('Medium');
  await expect(page.locator('#sc-alert')).not.toHaveText(initial);
  await level.selectOption('Hard');
  await hint.click();await hint.click();
  await expect(page.locator('#shift-clue')).toHaveText(initial);
  await expect(page.locator('#sc-time')).toContainText('0:00 /');
  await page.click('[data-reply=ack]');
  await expect(page.locator('#shift-clue')).toBeEmpty();
  await expect(page.locator('#shift-volume')).toContainText('13500');
  await page.locator('#sc-seek').press('End');
  await expect(page.locator('.shift-report pre')).toContainText(/Hard · (Dicas abertas|Hints opened) 1/);
  await page.click('#sc-reset');
  await expect(level).toHaveValue('Hard');
  await page.locator('#sc-seek').press('End');
  await expect(page.locator('.shift-report pre')).toContainText(/Hard · (Dicas abertas|Hints opened) 0/);
  expect(await page.locator('.scaling').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('ADR-034 · troca de idioma preserva relógio, conversa, reconhecimento e navegação por teclado',async({page})=>{
 const errors=await open(page,'sim/oncall/01','pt');
 const seek=page.locator('#sc-seek'),ack=page.locator('[data-reply=ack]');
 await expect(page.locator('.shift-strip')).toHaveAttribute('role','status');
 await expect(page.locator('.shift-feed')).toHaveAttribute('role','log');
 await page.evaluate(()=>{
  window.alertChanges=0;
  new MutationObserver(()=>window.alertChanges++).observe(document.querySelector('#sc-alert'),{childList:true});
 });
 await page.locator('#sc-next').press('Enter');
 await page.locator('#sc-next').press('Enter');
 expect(await page.evaluate(()=>window.alertChanges)).toBe(0);
 await ack.press('Enter');
 await expect(seek).toHaveValue('45');
 await expect(ack).toBeHidden();
 await page.click('#langB');
 await page.click('#langM [data-l=en]');
 await expect(page.locator('.shift-feed')).toContainText('I have the incident');
 await expect(seek).toHaveValue('45');
 await expect(ack).toBeHidden();
 await page.locator('#sc-back').press('Enter');
 await expect(ack).toBeVisible();
 await page.locator('#sc-next').press('Enter');
 await expect(ack).toBeHidden();
 await expect(page.locator('.shift-feed .shift-mine')).toHaveCount(1);
 await seek.press('End');
 await expect(page.locator('.shift-report pre')).toContainText('Acknowledgement 0:45');
 await page.locator('.shift-evidence summary').click();
 await expect(page.locator('.shift-evidence dd').first()).toHaveText('Unconfirmed');
 expect(errors).toEqual([]);
});
