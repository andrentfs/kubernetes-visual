// Gera a imagem de compartilhamento de cada lição e idioma em assets/og/ (ADR-046).
// Abre o site num navegador sem tela, fotografa o diagrama do passo escolhido e monta o cartão de 1200×630.
//
//   node scripts/gen-og-images.mjs                → refaz só as imagens desatualizadas
//   node scripts/gen-og-images.mjs --all          → refaz todas
//   node scripts/gen-og-images.mjs rollout pods   → refaz as lições citadas
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { ROOT, loadSite } from '../tests/tools/load.mjs';
import { data, esc } from './gen-lesson-pages.mjs';
import { OG_MANIFEST, OG_SIZE, ogCard, ogKey, ogPath } from './og-cards.mjs';

const PORT = 4187, SITE = `http://127.0.0.1:${PORT}/`;
const TEXT = { pt: { steps: 'passos', free: 'Grátis · sem instalar nada' }, en: { steps: 'steps', free: 'Free · nothing to install' } };
const MODULE = ['#7fb2e5', '#8fc47a', '#efa765', '#e98a7f', '#b59ce0', '#e6c25a', '#6cc5b8'];
const file = path => resolve(ROOT, path);
const base64 = path => readFileSync(file(path)).toString('base64');
const fonts = 'assets/vendor/jetbrains-mono';
const FONT = base64(`${fonts}/${readdirSync(file(fonts)).find(f => f.endsWith('.woff2'))}`), LOGO = base64('favicon.svg');

const cardHtml = (card, diagram) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:J;src:url(data:font/woff2;base64,${FONT}) format("woff2");font-weight:100 800}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#f7eee4;color:#211e1b;font-family:J;position:relative;overflow:hidden}
.diagram{position:absolute;right:4px;top:112px;width:704px}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#f7eee4 41%,#f7eee400 42.8%),linear-gradient(180deg,#f7eee4 18%,#f7eee400 25%,#f7eee400 75%,#f7eee4 82%)}
main{position:absolute;left:56px;top:48px;bottom:46px;width:450px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:14px;font-weight:800;font-size:27px;white-space:nowrap}
.brand img{width:46px}.brand u{text-decoration:none;background:linear-gradient(transparent 62%,#c5dbf7 62%)}
.lesson{flex:1;display:flex;flex-direction:column;justify-content:center}
.module{font-size:21px;font-weight:700;color:#5f564d;display:flex;align-items:center;gap:12px;margin-bottom:16px}
.module i{flex:none;width:18px;height:18px;border-radius:5px;border:2px solid #211e1b;background:${MODULE[card.mod]}}
h1{font-weight:800;line-height:1.13;letter-spacing:-.02em}
.size{align-self:flex-start;margin-top:26px;padding:9px 18px;border:2.5px solid #211e1b;border-radius:14px;background:#d3e6bf;box-shadow:4px 4px 0 #211e1b;font-weight:700;font-size:20px}
footer{font-size:19px;color:#6b6259}
</style>
<img class="diagram" src="data:image/png;base64,${diagram}"><div class="fade"></div>
<main><div class="brand"><img src="data:image/svg+xml;base64,${LOGO}"><span>Kubernetes <u>Visual</u></span></div>
<div class="lesson"><div class="module"><i></i>${String(card.mod + 1).padStart(2, '0')}. ${esc(card.module)}</div><h1>${esc(card.title)}</h1>
<div class="size">${card.steps} ${TEXT[card.lang].steps} · ${card.minutes} min</div></div>
<footer>${TEXT[card.lang].free}</footer></main>`;

/** Diminui o título até caber na coluna. Devolve false se nem a menor letra resolver. */
const fitTitle = () => {
  const h = document.querySelector('h1');
  for (let size = 58; size >= 30; size -= 2) {
    h.style.fontSize = size + 'px';
    if (h.scrollWidth <= 450 && h.offsetHeight <= 240) return true;
  }
  return false;
};

async function serve() {
  const child = spawn(process.execPath, [file('tests/tools/serve.mjs'), String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, fail) => { child.stdout.once('data', ok); child.once('exit', code => fail(Error(`Servidor encerrou (${code})`))); });
  return child;
}

const args = process.argv.slice(2), all = args.includes('--all'), only = args.filter(a => !a.startsWith('--'));
const d = data(), { codes } = loadSite(['js/locales.js']).K8SLocales;
for (const id of only) if (!d.order.includes(id)) throw Error(`Lição desconhecida: ${id}`);
const old = existsSync(file(OG_MANIFEST)) ? JSON.parse(readFileSync(file(OG_MANIFEST), 'utf8')) : {}, keys = {}, todo = [];
for (const lang of codes) for (const id of d.order) {
  const path = ogPath(lang, id), key = ogKey(lang, id, d);
  keys[path] = key;
  if (all || only.includes(id) || (!only.length && (old[path] !== key || !existsSync(file(path))))) todo.push(ogCard(lang, id, d));
  else if (old[path]) keys[path] = old[path];
}
if (todo.length) {
  const server = await serve(), browser = await chromium.launch();
  try {
    const canvas = await browser.newPage({ viewport: OG_SIZE });
    for (const lang of codes) {
      const context = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2, colorScheme: 'light' });
      const page = await context.newPage();
      await page.addInitScript(l => { localStorage.setItem('k8s-lang', l); localStorage.setItem('k8s-start', '1'); }, lang);
      for (const card of todo.filter(c => c.lang === lang)) {
        // Uma página nova por lição: o diagrama entra sempre do mesmo jeito.
        await page.goto('about:blank');
        await page.goto(`${SITE}#${card.id}-${card.step}`);
        await page.waitForFunction(() => window.__dbg && document.body.classList.contains('painted'));
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(2200);
        const diagram = (await page.locator('#svw').screenshot()).toString('base64');
        await canvas.setContent(cardHtml(card, diagram));
        await canvas.evaluate(() => document.fonts.ready);
        if (!await canvas.evaluate(fitTitle)) throw Error(`O título não cabe no cartão: ${card.title}`);
        const path = ogPath(lang, card.id);
        mkdirSync(dirname(file(path)), { recursive: true });
        await canvas.screenshot({ path: file(path), type: 'jpeg', quality: 86 });
        console.log(`${path} · passo ${card.step}`);
      }
      await context.close();
    }
  } finally { await browser.close(); server.kill(); }
}
mkdirSync(dirname(file(OG_MANIFEST)), { recursive: true });
writeFileSync(file(OG_MANIFEST), JSON.stringify(keys, null, 1) + '\n');
console.log(`✓ ${todo.length} imagem(ns) gravada(s), ${Object.keys(keys).length - todo.length} já em dia`);
