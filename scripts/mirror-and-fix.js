#!/usr/bin/env node
/**
 * Mirrors floatai.ca to static files, applies Lighthouse-friendly fixes,
 * and prepares for GitHub Pages.
 *
 * Run from project root: node website/scripts/mirror-and-fix.js
 */

const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const BASE_URL = 'https://www.floatai.ca';
const OUT_DIR = path.join(__dirname, '..');
const INDEX_PATH = path.join(OUT_DIR, 'index.html');

async function fetchUrl(url) {
  const res = await fetch(url, { headers: { 'Accept': '*/*', 'User-Agent': 'Mozilla/5.0 (compatible; FloatAI-Mirror/1.0)' } });
  const body = Buffer.from(await res.arrayBuffer());
  return { status: res.status, body, headers: Object.fromEntries(res.headers.entries()) };
}

function extractUrls(html, base) {
  const urls = new Set();
  const reScript = /<script[^>]+src=["']([^"']+)["']/gi;
  const reLink = /<link[^>]+href=["']([^"']+)["']/gi;
  const reImg = /<img[^>]+src=["']([^"']+)["']/gi;
  const reSrcSet = /srcSet=["']([^"']+)["']/gi;
  for (const re of [reScript, reLink, reImg, reSrcSet]) {
    let m;
    while ((m = re.exec(html)) !== null) {
      let u = m[1].trim().split(/\s+/)[0];
      if (u.startsWith('//')) u = 'https:' + u;
      else if (u.startsWith('/')) u = base.origin + u;
      else if (!u.startsWith('http')) u = new URL(u, base).href;
      urls.add(u);
    }
  }
  return [...urls];
}

function isSameOrigin(url, base) {
  try {
    const a = new URL(url);
    const b = new URL(base);
    return a.origin === b.origin;
  } catch { return false; }
}

function toRelativePath(url, base) {
  const u = new URL(url);
  const b = new URL(base);
  if (u.origin !== b.origin) return null;
  return u.pathname + u.search;
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function main() {
  const base = new URL(BASE_URL + '/');
  ensureDir(INDEX_PATH);

  console.log('Fetching', BASE_URL, '...');
  const { status, body } = await fetchUrl(BASE_URL + '/');
  if (status !== 200) {
    console.error('Failed to fetch page:', status);
    process.exit(1);
  }
  let html = body.toString('utf8');

  const urls = extractUrls(html, base);
  const sameOriginUrls = urls.filter((u) => isSameOrigin(u, BASE_URL));
  console.log('Same-origin assets:', sameOriginUrls.length);

  for (const url of sameOriginUrls) {
    const rel = toRelativePath(url, base);
    if (!rel || rel === '/') continue;
    const filePath = path.join(OUT_DIR, rel.replace(/^\//, '').replace(/\?.*$/, ''));
    if (filePath.includes('..') || !filePath.startsWith(OUT_DIR)) continue;
    ensureDir(filePath);
    try {
      const res = await fetchUrl(url);
      if (res.status === 200) {
        fs.writeFileSync(filePath, res.body);
        console.log('  ', rel);
      }
    } catch (e) {
      console.warn('  Skip', url, e.message);
    }
  }

  // Rewrite HTML: same-origin URLs to relative
  html = html.replace(new RegExp(BASE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/', 'g'), '/');
  html = html.replace(/href="\/\//g, 'href="https://');

  // Add preconnect for third parties (Lighthouse: "preconnect hints")
  const preconnect = `
  <link rel="preconnect" href="https://connect.facebook.net" crossorigin>
  <link rel="preconnect" href="https://www.googletagmanager.com" crossorigin>
  <link rel="dns-prefetch" href="https://connect.facebook.net">
  <link rel="dns-prefetch" href="https://www.googletagmanager.com">`;
  if (!html.includes('preconnect') && !html.includes('dns-prefetch')) {
    html = html.replace('</head>', preconnect + '\n</head>');
  }

  // Ensure viewport meta (Lighthouse: "meta viewport")
  if (!html.includes('name="viewport"')) {
    html = html.replace('</head>', '\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n</head>');
  }

  // Defer third-party scripts to reduce TBT (optional: add defer to script tags for facebook/gtag)
  html = html.replace(/<script([^>]*)src=["']https:\/\/connect\.facebook\.net([^"']*)["']/gi, '<script$1src="https://connect.facebook.net$2" defer');
  html = html.replace(/<script([^>]*)src=["']https:\/\/www\.googletagmanager\.com([^"']*)["']/gi, '<script$1src="https://www.googletagmanager.com$2" defer');

  fs.writeFileSync(INDEX_PATH, html);
  console.log('Wrote index.html with preconnect, viewport, and deferred third-party scripts.');
}

main().catch((e) => { console.error(e); process.exit(1); });
