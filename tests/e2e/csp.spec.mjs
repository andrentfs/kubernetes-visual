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

test('ADR-077 · inventário dos links absolutos e recursos das páginas publicadas', async ({page}) => {
  const {readFileSync} = await import('node:fs');
  const {ROOT} = await import('../tools/load.mjs');
  const {BASE, build} = await import('../../scripts/gen-lesson-pages.mjs');
  const paths = ['index.html', ...Object.keys(build()).filter(p => p.endsWith('.html'))];
  const pages = paths.map(path => [path, readFileSync(ROOT + '/' + path, 'utf8')]);
  const report = await page.evaluate(({base, pages}) => {
    const counts = {canonical: 0, alternate: 0, icon: 0}, unexpected = [];
    const parser = new DOMParser();
    for (const [path, html] of pages) {
      const doc = parser.parseFromString(html, 'text/html');
      for (const tag of doc.querySelectorAll('link[href],script[src]')) {
        const url = tag.getAttribute(tag.localName === 'link' ? 'href' : 'src').trim();
        const target = new URL(url, base + path);
        if (!target.href.startsWith(base)) {
          unexpected.push([path,url]);
          continue;
        }
        if (!/^(?:https?:)?\/\//i.test(url)) continue;
        const rel = tag.rel;
        if (rel === 'canonical' || (rel === 'alternate' && ['pt-BR','en','x-default'].includes(tag.hreflang)) ||
            (rel === 'icon' && target.href === base + 'favicon.svg')) counts[rel]++;
        else unexpected.push([path,url]);
      }
    }
    return {counts,unexpected};
  }, {base:BASE,pages});
  expect(report.unexpected).toEqual([]);
  expect(report.counts).toEqual({canonical:paths.length, alternate:3*(paths.length-1), icon:paths.length-1});
});
