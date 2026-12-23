// Gera uma página estática por lição e idioma, com título, descrição e Open Graph próprios (ADR-005),
// uma por incidente do laboratório (ADR-041), e o sitemap com as alternativas de idioma (hreflang).
// As páginas trazem o texto em HTML e um botão para a versão interativa. Também gera data/first.js, com o
// começo da lição 1 para a primeira pintura. Saída versionada no repositório.
//
//   node scripts/gen-lesson-pages.mjs          → grava licao/, incidente/, en/, data/first.js e sitemap.xml
//   node scripts/gen-lesson-pages.mjs --check  → só confere se o que está no disco está atualizado
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadSite, ROOT } from '../tests/tools/load.mjs';
import { OG_SIZE, ogPath } from './og-cards.mjs';

export const BASE = 'https://andrentfs.github.io/kubernetes-visual/';
const { codes, languages } = loadSite(['js/locales.js']).K8SLocales;
const PATH = Object.fromEntries(codes.map(code => [code, id => `${languages[code].path}${id}/`]));
const UP = Object.fromEntries(codes.map(code => [code, '../'.repeat(languages[code].path.split('/').length)]));
const STR = {
  pt: { image: t => `Kubernetes Visual · ${t}: diagrama da lição`, htmlLang: 'pt-BR', og: 'pt_BR', open: 'Abrir a lição interativa', course: 'Kubernetes Visual', home: 'Curso', goals: 'Você vai aprender', steps: 'Passo a passo', step: 'Passo', min: 'min', prev: 'Lição anterior', next: 'Próxima lição', exam: 'Na prova', note: 'Esta é a versão em texto. A lição interativa tem o diagrama animado de cada passo.', key: 'Ideia-chave', good: 'Bom saber', warn: 'Atenção', desc: 'Lição do curso visual e interativo de Kubernetes.' },
  en: { image: t => `Kubernetes Visual · ${t}: lesson diagram`, htmlLang: 'en', og: 'en_US', open: 'Open the interactive lesson', course: 'Kubernetes Visual', home: 'Course', goals: 'You will learn', steps: 'Step by step', step: 'Step', min: 'min', prev: 'Previous lesson', next: 'Next lesson', exam: 'On the exam', note: 'This is the text version. The interactive lesson has the animated diagram for each step.', key: 'Key idea', good: 'Good to know', warn: 'Watch out', desc: 'Lesson from the visual, interactive Kubernetes course.' },
};
// Incidentes: endereço igual nos dois idiomas, porque é o texto do erro que as pessoas pesquisam.
const INC_PATH = { pt: 'incidente/', en: 'en/incident/' };
const SLUG = { '01': 'service-no-endpoints', '02': 'readiness-probe-404', '03': 'imagepullbackoff', '04': 'crashloopbackoff', '05': 'oomkilled', '06': 'pending-insufficient-cpu', '07': 'containercreating-failedmount', '08': 'pvc-pending', '09': 'node-notready', '10': 'api-server-connection-refused', '11': 'pending-no-events', '12': 'coredns-could-not-resolve-host', '13': 'networkpolicy-timeout', '14': 'ingress-404', '15': 'rbac-forbidden', '16': 'hpa-unknown-metrics' };
// Os casos 01 e 02 respondem pelo terminal completo e não têm linhas em catalog.js: as saídas abaixo vêm do
// próprio terminal simulado, filtradas para as linhas que interessam.
const GUIDED = {
  '01': { hint: 'Compare o seletor do Service com os rótulos dos pods.|Compare the Service selector with the pod labels.', choices: ['Seletor do Service incorreto|Wrong Service selector'], fixes: ['Service web → selector app=web'],
    see: [['describe svc web', /^(Selector|Endpoints):/], ['get po --show-labels', /./]] },
  '02': { hint: 'Os rótulos coincidem? Então confira a prontidão e os eventos do pod.|Do the labels match? Then check readiness and the pod events.', choices: ['A readiness probe consulta um caminho que não existe|The readiness probe checks a path that does not exist'], fixes: ['readinessProbe.httpGet.path → /ready'],
    see: [['get po --show-labels', /./], ['get events', /./], ['describe pod web-1', /^(Ready|Readiness):/]] },
};
const TXT_HASH = { pt: 'praticar', en: 'practice' };
const INC = {
  pt: { list: 'Incidentes', h1: 'Incidentes de Kubernetes para praticar', lede: 'Dezesseis falhas comuns de cluster, cada uma com os sinais, os comandos de investigação e um laboratório que roda no navegador.', title: s => `${s}: como investigar no Kubernetes`, desc: (a, b) => `${a}. ${b} Veja os comandos de investigação, a causa e a correção, e resolva o caso num terminal simulado.`, open: 'Resolver no terminal simulado', see: 'Onde olhar', cmd: 'Comando', out: 'O que aparece', hint: 'Dica', sol: 'Ver a causa e a correção', cause: 'Causa', fix: 'Correção', after: 'Depois da correção', les: 'Lição relacionada', all: 'Todos os incidentes', prev: 'Caso anterior', next: 'Próximo caso', lab: 'Caso', note: 'Saídas resumidas do laboratório simulado. O cluster, os nomes e os endereços são fictícios.', type: 'Exercício', practice: 'Pratique' },
  en: { list: 'Incidents', h1: 'Kubernetes incidents to practice on', lede: 'Sixteen common cluster failures, each with its symptoms, the commands to investigate it and a lab that runs in your browser.', title: s => `${s}: how to investigate it in Kubernetes`, desc: (a, b) => `${a}. ${b} See the commands to run, the cause and the fix, then solve the case in a simulated terminal.`, open: 'Solve it in the simulated terminal', see: 'Where to look', cmd: 'Command', out: 'What you see', hint: 'Hint', sol: 'Show the cause and the fix', cause: 'Cause', fix: 'Fix', after: 'After the fix', les: 'Related lesson', all: 'All incidents', prev: 'Previous case', next: 'Next case', lab: 'Case', note: 'Outputs are shortened from the simulated lab. The cluster, names and addresses are fictional.', type: 'Exercise', practice: 'Practice' },
};
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function data() {
  const w = loadSite(['data/scenes.js', 'i18n/labels.js', ...codes.map(code => `i18n/${code}.js`)]);
  const S = w.buildScenes(new Proxy({}, { get: () => () => [0, 0] }));
  const c = loadSite(['js/term/lessons.js', 'js/term/files.js', 'js/term/shell.js', 'js/term/engine.js', 'js/sim/incidents.js', 'js/sim/catalog.js', 'js/practice.js', 'data/certs.js']);
  const seen = (id, rev, [cmd, keep]) => c.K8STERM.createSession(() => c.INCIDENTS.cluster(id, rev)).execute('kubectl ' + cmd, 'en').txt.split('\n').filter(l => keep.test(l)).join('\n');
  for (const [id, g] of Object.entries(GUIDED)) g.rows = g.see.map(q => [[q[0]], seen(id, 0, q), seen(id, 1, q)]);
  return { order: w.LESSON_ORDER, S, TXT: w.TXT, cases: c.INCIDENTS.cases, practice: c.PRACTICE, certs: c.CERTTXT };
}

/**
 * Cabeçalho e estilo comuns às páginas estáticas. path(idioma) devolve o endereço da mesma página em cada idioma.
 * image é a imagem de compartilhamento. script é o único arquivo que a página pode executar (ADR-046); sem ele, nenhum.
 */
function shell(lang, { path, title, desc, og, ogDesc, ld, css = '', image = 'assets/og-image.png', imageAlt = '', script = '' }, body) {
  const s = STR[lang], others = codes.filter(code => code !== lang), url = BASE + path(lang);
  return `<!DOCTYPE html>
<html lang="${s.htmlLang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; script-src ${script ? "'self'" : "'none'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">${script ? `\n<script src="${UP[lang]}${script}"></script>` : ''}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="André Luiz">
<link rel="canonical" href="${url}">
<link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml">
${codes.map(code => `<link rel="alternate" hreflang="${languages[code].html}" href="${BASE + path(code)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${BASE}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Kubernetes Visual">
<meta property="og:title" content="${esc(og)}">
<meta property="og:description" content="${esc(ogDesc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}${image}">
<meta property="og:image:width" content="${OG_SIZE.width}">
<meta property="og:image:height" content="${OG_SIZE.height}">${imageAlt ? `\n<meta property="og:image:alt" content="${esc(imageAlt)}">` : ''}
<meta property="og:locale" content="${s.og}">
${others.map(code => `<meta property="og:locale:alternate" content="${STR[code].og}">`).join('\n')}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(og)}">
<meta name="twitter:description" content="${esc(ogDesc)}">
<meta name="twitter:image" content="${BASE}${image}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
body{margin:0;background:#f3ede4;color:#211e1b;font:16px/1.6 ui-monospace,"JetBrains Mono",Menlo,Consolas,monospace}
main{max-width:46rem;margin:0 auto;padding:1.5rem 1.2rem 4rem}
a{color:#1d4ed8}.bc{font-size:.85rem;color:#6b6259}.bc a{color:inherit}
h1{font-size:1.9rem;line-height:1.2;margin:.4rem 0}.lede{color:#4a433c}
.chips span{display:inline-block;border:1.5px solid #211e1b;border-radius:99px;padding:.05rem .6rem;margin:0 .3rem .3rem 0;font-size:.8rem;background:#fffaf3}
.cta{display:inline-block;margin:1rem 0;padding:.7rem 1.1rem;background:#cfe7b9;color:#211e1b;border:2px solid #211e1b;border-radius:10px;box-shadow:3px 3px 0 #211e1b;text-decoration:none;font-weight:700}
.st{background:#fffaf3;border:1.5px solid #d9cfc2;border-radius:12px;padding:.4rem 1rem;margin:.8rem 0}
.st h3 span{display:block;font-size:.75rem;color:#6b6259;font-weight:400}
.nt{border-left:4px solid #9bc47a;padding-left:.7rem}.nt.warn{border-color:#e6a23c}.nt.key{border-color:#8b7bd8}
pre{background:#211e1b;color:#f3ede4;padding:.6rem .8rem;border-radius:8px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%;margin:.5rem 0}th,td{border:1px solid #d9cfc2;padding:.3rem .5rem;text-align:left}
nav.pn{display:flex;flex-direction:column;gap:.4rem;margin-top:2rem}small{color:#6b6259}${css}
</style>
</head>
<body>
${body}`;
}

function page(lang, id, i, { order, S, TXT, cases, practice }) {
  const T = TXT[lang], L = T.les[id], sc = S[id], s = STR[lang], others = codes.filter(code => code !== lang);
  const url = BASE + PATH[lang](id);
  const title = `${L.t} — ${s.course}`;
  const desc = `${L.lede} ${s.desc}`.trim();
  const app = `${UP[lang]}?lang=${lang}#${id}-1`;
  const nav = (k, label) => k >= 0 && k < order.length ? `<a href="${UP[lang]}${PATH[lang](order[k])}" rel="${k < i ? 'prev' : 'next'}">${label}: ${esc(T.les[order[k]].t)}</a>` : '';
  const ld = { '@context': 'https://schema.org', '@type': 'LearningResource', name: L.t, description: L.lede, url, inLanguage: s.htmlLang, isAccessibleForFree: true, timeRequired: `PT${sc.min}M`, educationalLevel: T.lv[sc.lvl], learningResourceType: 'Lesson', isPartOf: { '@type': 'Course', name: 'Kubernetes Visual', url: BASE } };
  const labs = Object.keys(cases).sort().filter(k => cases[k].lesson.replace(/-\d+$/, '') === id);
  // O id é o número do passo: sem JavaScript, o link compartilhado (#5) ainda rola até o texto dele.
  const steps = L.steps.map((st, k) => `<section class="st" id="${k + 1}"><h3><span>${s.step} ${k + 1} · ${esc(T.kinds[sc.steps[k].k] || '')}</span>${esc(st.h)}</h3>
${(st.p || []).map(p => `<p>${esc(p)}</p>`).join('\n')}
${['key', 'good', 'warn'].filter(f => st[f]).map(f => `<p class="nt ${f}"><b>${s[f]}:</b> ${esc(st[f])}</p>`).join('\n')}${st.tbl ? `\n<table><thead><tr>${st.tbl.h.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${st.tbl.r.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}${sc.steps[k].cmd ? `\n<pre><code>${esc(sc.steps[k].cmd)}</code></pre>` : ''}</section>`).join('\n');
  return shell(lang, { path: code => PATH[code](id), title, desc, og: L.t, ogDesc: L.lede, ld, image: ogPath(lang, id), imageAlt: s.image(L.t), script: 'js/open-step.js' }, `<main>
<p class="bc"><a href="${UP[lang]}?lang=${lang}">${s.course}</a> / ${esc(T.mods[sc.mod])} · ${others.map(code => `<a href="${UP[lang]}${PATH[code](id)}" hreflang="${languages[code].html}">${esc(languages[code].alternate)}</a>`).join(' · ')}</p>
<h1>${esc(L.t)}</h1>
<p class="lede">${esc(L.lede)}</p>
<p class="chips"><span>${sc.min} ${s.min}</span><span>${esc(T.lv[sc.lvl])}</span><span>${L.steps.length} ${lang === 'pt' ? 'passos' : 'steps'}</span></p>
<a class="cta" href="${app}">▶ ${s.open}</a>
<p><small>${s.note}</small></p>
<h2>${s.goals}</h2>
<ul>${(L.goals || []).map(g => `<li>${esc(g[0])}</li>`).join('')}</ul>
<h2>${s.steps}</h2>
${steps}
<a class="cta" href="${app}">▶ ${s.open}</a>
${labs.length ? `<p><b>${INC[lang].practice}:</b> ${labs.map(k => `<a href="${UP[lang]}${INC_PATH[lang]}${SLUG[k]}/">${esc(practice.SIGNALS[k][lang === 'pt' ? 0 : 1])}</a>`).join(' · ')}</p>
` : ''}<nav class="pn">${nav(i - 1, s.prev)}${nav(i + 1, s.next)}</nav>
</main>
</body>
</html>
`);
}

const INC_CSS = `
details{background:#fffaf3;border:1.5px solid #d9cfc2;border-radius:12px;padding:.8rem 1rem;margin:1.2rem 0}summary{cursor:pointer;font-weight:700}
pre b{color:#cfe7b9;font-weight:400}ul.cases{list-style:none;padding:0}ul.cases li{background:#fffaf3;border:1.5px solid #d9cfc2;border-radius:12px;padding:.6rem 1rem;margin:.6rem 0}ul.cases small{display:block}`;
/** Uma página por incidente: sinais e comandos abertos, causa e correção só depois do clique. */
function incidentPage(lang, id, ids, { TXT, cases, practice }) {
  const s = STR[lang], I = INC[lang], x = lang === 'pt' ? 0 : 1, both = t => t.split('|')[x] ?? t.split('|')[0], spec = { ...cases[id], ...GUIDED[id] };
  const path = code => `${INC_PATH[code]}${SLUG[id]}/`, up = UP[lang], signal = practice.SIGNALS[id][x], [title, goal] = [0, 1].map(k => practice.text(id, k)[x]);
  const run = q => (/^(crictl|curl|journalctl|systemctl) /.test(q) ? '' : 'kubectl ') + q;
  const out = k => `<pre>${spec.rows.map(r => `<b>$ ${esc(run(r[0][0]))}</b>\n${esc(r[k].trimEnd())}`).join('\n\n')}</pre>`;
  const lesson = spec.lesson.replace(/-\d+$/, ''), app = `${up}?lang=${lang}#sim/incident/${id}`, at = ids.indexOf(id);
  const near = (k, label, rel) => ids[k] ? `<a href="${up}${INC_PATH[lang]}${SLUG[ids[k]]}/" rel="${rel}">${label}: ${esc(practice.SIGNALS[ids[k]][x])}</a>` : '';
  const ld = { '@context': 'https://schema.org', '@type': 'LearningResource', name: I.title(signal), description: title, url: BASE + path(lang), inLanguage: s.htmlLang, isAccessibleForFree: true, learningResourceType: 'Exercise', about: 'Kubernetes', isPartOf: { '@type': 'Course', name: 'Kubernetes Visual', url: BASE } };
  return shell(lang, { path, title: `${I.title(signal)} — ${s.course}`, desc: I.desc(title, goal), og: I.title(signal), ogDesc: `${title}. ${goal}`, ld, css: INC_CSS }, `<main>
<p class="bc"><a href="${up}?lang=${lang}">${s.course}</a> / <a href="${up}${INC_PATH[lang]}">${I.list}</a> · ${codes.filter(c => c !== lang).map(c => `<a href="${up}${path(c)}" hreflang="${languages[c].html}">${esc(languages[c].alternate)}</a>`).join(' · ')}</p>
<h1>${esc(I.title(signal))}</h1>
<p class="lede">${esc(title)}. ${esc(goal)}</p>
<a class="cta" href="${app}">▶ ${I.open}</a>
<h2>${I.see}</h2>
${out(1)}
<p class="nt key"><b>${I.hint}:</b> ${esc(both(spec.hint))}</p>
<details><summary>${I.sol}</summary>
<p><b>${I.cause}:</b> ${esc(both(spec.choices[0]))}</p>
<p><b>${I.fix}:</b> <code>${esc(both(spec.fixes[0]))}</code></p>
<p><b>${I.after}:</b></p>
${out(2)}
</details>
<p><small>${I.note}</small></p>
<p>${I.les}: <a href="${up}${PATH[lang](lesson)}">${esc(TXT[lang].les[lesson].t)}</a></p>
<nav class="pn">${near(at - 1, I.prev, 'prev')}${near(at + 1, I.next, 'next')}<a href="${up}${INC_PATH[lang]}">${I.all}</a></nav>
</main>
</body>
</html>
`);
}

function incidentIndex(lang, ids, { practice }) {
  const s = STR[lang], I = INC[lang], x = lang === 'pt' ? 0 : 1, path = code => INC_PATH[code], up = '../'.repeat(INC_PATH[lang].split('/').length - 1);
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: I.h1, description: I.lede, url: BASE + path(lang), inLanguage: s.htmlLang, isPartOf: { '@type': 'Course', name: 'Kubernetes Visual', url: BASE } };
  return shell(lang, { path, title: `${I.h1} — ${s.course}`, desc: I.lede, og: I.h1, ogDesc: I.lede, ld, css: INC_CSS }, `<main>
<p class="bc"><a href="${up}?lang=${lang}">${s.course}</a> · ${codes.filter(c => c !== lang).map(c => `<a href="${up}${path(c)}" hreflang="${languages[c].html}">${esc(languages[c].alternate)}</a>`).join(' · ')}</p>
<h1>${esc(I.h1)}</h1>
<p class="lede">${esc(I.lede)}</p>
<a class="cta" href="${up}?lang=${lang}#${TXT_HASH[lang]}">▶ ${I.practice}</a>
<ul class="cases">
${ids.map(id => `<li><a href="${SLUG[id]}/">${esc(practice.SIGNALS[id][x])}</a><small>${I.lab} ${id} · ${esc(practice.text(id, 0)[x])}</small></li>`).join('\n')}
</ul>
</main>
</body>
</html>
`);
}

/** Começo da lição 1 para js/start.js. Só o que aparece antes de o curso carregar. */
function first({ order, S, TXT, certs }) {
  const id = 'intro', sc = S[id], inMod = order.filter(o => S[o].mod === sc.mod);
  return `// Gerado por scripts/gen-lesson-pages.mjs. Não edite à mão.\nwindow.K8S_FIRST=${JSON.stringify(Object.fromEntries(codes.map(lang => {
    const T = TXT[lang], U = T.ui, L = T.les[id], st = L.steps[0], n = L.steps.length;
    return [lang, { tabs: certs[lang].tabs, short: certs[lang].short, mod: T.mods[sc.mod], pos: `${U.lesson} ${inMod.indexOf(id) + 1} ${U.of} ${inMod.length}`, t: L.t, lede: L.lede,
      chips: [`◷ ${sc.min} min`, `▮ ${T.lv[sc.lvl]}`, `☰ ${n} ${U.steps}`], step: `${U.step.toUpperCase()} 1 / ${n}`, kind: [sc.steps[0].k, T.kinds[sc.steps[0].k]], h: st.h, p: st.p, key: [U.key, st.key],
      ui: Object.fromEntries(['helloT', 'helloNew', 'helloExam', 'helloLab', 'helloX'].map(k => [k, U[k]])) }];
  })))};\n`;
}

export function build() {
  const d = data(), out = {};
  d.order.forEach((id, i) => { for (const lang of codes) out[PATH[lang](id) + 'index.html'] = page(lang, id, i, d); });
  const ids = Object.keys(d.cases).sort();
  for (const lang of codes) {
    out[INC_PATH[lang] + 'index.html'] = incidentIndex(lang, ids, d);
    for (const id of ids) out[`${INC_PATH[lang]}${SLUG[id]}/index.html`] = incidentPage(lang, id, ids, d);
  }
  out['data/first.js'] = first(d);
  const paths = [...d.order.map(id => l => PATH[l](id)), l => INC_PATH[l], ...ids.map(id => l => `${INC_PATH[l]}${SLUG[id]}/`)];
  const alt = path => codes.map(l => `    <xhtml:link rel="alternate" hreflang="${languages[l].html}" href="${BASE + path(l)}"/>`).join('\n');
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${BASE}</loc>
    <changefreq>weekly</changefreq>
  </url>
${paths.flatMap(path => codes.map(l => `  <url>
    <loc>${BASE + path(l)}</loc>
${alt(path)}
  </url>`)).join('\n')}
</urlset>
`;
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = build(), check = process.argv.includes('--check');
  const stale = Object.entries(files).filter(([p, c]) => !existsSync(resolve(ROOT, p)) || readFileSync(resolve(ROOT, p), 'utf8') !== c).map(([p]) => p);
  if (check) {
    if (stale.length) { console.error(`✗ ${stale.length} arquivo(s) desatualizado(s). Rode: node scripts/gen-lesson-pages.mjs\n  ${stale.slice(0, 5).join('\n  ')}`); process.exit(1); }
    console.log(`✓ ${Object.keys(files).length - 2} páginas, data/first.js e sitemap atualizados`);
  } else {
    for (const d of ['licao', 'incidente', 'en']) rmSync(resolve(ROOT, d), { recursive: true, force: true });
    for (const [p, c] of Object.entries(files)) { mkdirSync(dirname(resolve(ROOT, p)), { recursive: true }); writeFileSync(resolve(ROOT, p), c); }
    console.log(`✓ ${Object.keys(files).length - 2} páginas, data/first.js e sitemap.xml gravados`);
  }
}
