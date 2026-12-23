// Runs before every publication, on Vercel and on GitHub. If anything here is
// wrong, the new version is refused and the old one stays online.
//   node _build/check.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build, ROOT } from './build.mjs';

const wrong = [], say = (file, what) => wrong.push(`${file}: ${what}`);
const pages = build(), at = new Map(pages.map((p) => [p.file === 'index.html' ? '/' : '/' + p.file.replace(/\.html$/, ''), p]));
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const moved = new Set((vercel.redirects || []).map((r) => r.source));
const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p)) && fs.statSync(path.join(ROOT, p)).isFile();
const titles = new Map();

for (const { file, html, found, set } of pages) {
  const live = exists(file) ? fs.readFileSync(path.join(ROOT, file), 'utf8') : '';
  if (live !== html) say(file, 'does not match _build. Run "node _build/build.mjs" and publish again');
  const body = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ''), text = body.replace(/<[^>]+>/g, ' ');
  if (/\{\{\w+\}\}/.test(html)) say(file, 'has an unfilled {{name}}');
  if (/[\u2013\u2014]|&[mn]dash;/.test(text)) say(file, 'has a long dash in its text');
  const h1 = (body.match(/<h1[\s>]/g) || []).length; if (file !== 'admin.html' && h1 !== 1) say(file, `has ${h1} main headings`);
  for (const [img] of body.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(img)) say(file, 'has a picture without a description');
  for (const [box] of body.matchAll(/<input\b[^>]*type="checkbox"[^>]*>/g)) if (/\schecked/.test(box)) say(file, 'has a box that is ticked in advance');
  if (/<[^>]+\son[a-z]+=/.test(body)) say(file, 'has code inside a tag, which the security policy blocks');
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), twice = ids.find((x, i) => ids.indexOf(x) !== i); if (twice) say(file, `uses the id "${twice}" twice`);
  for (const [, data] of html.matchAll(/<script type="application\/(?:ld\+json)">([\s\S]*?)<\/script>/g)) { try { JSON.parse(data); } catch { say(file, 'has broken data for search engines'); } }
  if (found) {
    if (titles.has(set.title)) say(file, `has the same title as ${titles.get(set.title)}`); titles.set(set.title, file);
    if (!set.description || set.description.length < 50 || set.description.length > 170) say(file, `has a description of ${set.description?.length || 0} characters. Aim for 50 to 170`);
    const url = 'https://www.nextimaginations.com' + (file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, '')); if (!sitemap.includes(`<loc>${url}</loc>`)) say(file, 'is missing from sitemap.xml');
  }
  for (const [, link] of html.matchAll(/\s(?:href|src|action)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|data:|\/api\/)/.test(link) || link === '#') continue;
    const [where, id] = link.split('#'), [p] = where.split('?'), page = p === '' ? pages.find((x) => x.file === file) : at.get(p);
    if (!page && !exists(p) && !moved.has(p)) say(file, `links to ${link}, which does not exist`);
    // a section that a script opens by its name has no id of its own
    else if (page && id && !new RegExp(`\\sid="${id}"|data-panel="${id}"`).test(page.html)) say(file, `links to ${link}, but that section does not exist`);
  }
}
for (const f of fs.readdirSync(path.join(ROOT, 'assets')).filter((x) => x.endsWith('.js'))) {
  const code = fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8');
  try { new vm.Script(code, { filename: f }); } catch (e) { if (!/import statement|export/.test(e.message)) say('assets/' + f, e.message); }
}
if (wrong.length) { console.error(`Not published. ${wrong.length} thing(s) to fix:\n  ${wrong.join('\n  ')}`); process.exit(1); }
console.log(`${pages.length} pages checked, nothing wrong.`);
