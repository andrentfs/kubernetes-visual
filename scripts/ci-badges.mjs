// Public Pages badges use only validated numbers and the published revision.
import {mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

function badge(label, value, color) {
  const left = label.length * 7 + 16, right = value.length * 7 + 16;
  const width = left + right;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-labelledby="title">
  <title id="title">${label} · ${value}</title>
  <clipPath id="box"><rect width="${width}" height="20" rx="4"/></clipPath>
  <g clip-path="url(#box)">
    <rect width="${width}" height="20" fill="#374151"/>
    <rect x="${left}" width="${right}" height="20" fill="${color}"/>
  </g>
  <g fill="white" text-anchor="middle" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">
    <text x="${left/2}" y="14">${label}</text>
    <text x="${left+right/2}" y="14">${value}</text>
  </g>
</svg>\n`;
}

function count(raw) {
  if (!/^[1-9][0-9]{0,6}$/.test(raw)) throw Error('Missing or invalid CI measurement');
  return Number(raw);
}

export function render({GITHUB_SHA, SEMGREP_SECONDS, SEMGREP_TIMEOUTS, COURSE, PRACTICE}) {
  if (!/^[a-f0-9]{40}$/.test(GITHUB_SHA)) throw Error('Invalid Git revision');
  const revision = GITHUB_SHA.slice(0,7);
  if (SEMGREP_TIMEOUTS !== '0') throw Error('Missing Semgrep report or timeout detected');
  const seconds = count(SEMGREP_SECONDS);
  const duration = seconds < 60 ? seconds+'s' : Math.floor(seconds/60)+'m '+seconds%60+'s';
  return {
    'semgrep.svg': badge('Semgrep CI', duration+' · '+SEMGREP_TIMEOUTS+' timeouts · '+revision, '#11683d'),
    'playwright.svg': badge('Playwright', (count(COURSE)+count(PRACTICE))+' passed · '+revision, '#11683d')
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const directory = 'build/pages/badges';
  // Lychee checks the upcoming URLs before the release exists.
  const images = process.argv[2] === '--preview' ? {
    'semgrep.svg': badge('Semgrep CI', 'preview', '#555'),
    'playwright.svg': badge('Playwright', 'preview', '#555')
  } : render(process.env);
  mkdirSync(directory, {recursive:true});
  for (const [name,svg] of Object.entries(images)) writeFileSync(join(directory,name),svg);
}
