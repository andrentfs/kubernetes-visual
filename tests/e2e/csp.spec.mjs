import {test,expect} from '@playwright/test';
import {hermetic} from './helpers.mjs';

for (const path of ['/','/licao/intro/','/en/lesson/intro/']) {
  test('CSP blocks inline scripts on '+path,async({page})=>{
    await hermetic(page);
    await page.goto(path);
    const meta=page.locator('meta[http-equiv="Content-Security-Policy"]');
    await expect(meta).toHaveAttribute('content',/base-uri 'none'/);
    const violation=await page.evaluate(()=>new Promise(resolve=>{
      document.addEventListener('securitypolicyviolation',event=>resolve(event.blockedURI),{once:true});
      const script=document.createElement('script');
      script.textContent='document.documentElement.dataset.inlineProbe="executed"';
      document.head.append(script);
      setTimeout(()=>resolve('no violation'),1500);
    }));
    expect(violation).toBe('inline');
    await expect(page.locator('html')).not.toHaveAttribute('data-inline-probe','executed');
  });
}
