// Collects what visitors may see into dist/, which is the only folder Vercel
// serves. The page sources, the tests and any old file left in this repository
// stay private to the repository.
import fs from 'node:fs';
import path from 'node:path';
import { build, ROOT } from './build.mjs';

const out = path.join(ROOT, 'dist');
fs.rmSync(out, { recursive: true, force: true });
const copy = (p) => fs.cpSync(path.join(ROOT, p), path.join(out, p), { recursive: true });
for (const { file } of build()) copy(file);
for (const p of ['assets', '.well-known', 'favicon.ico', 'robots.txt', 'llms.txt', 'sitemap.xml', 'site.webmanifest']) copy(p);
const n = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
console.log(`dist/ is ready with ${n} files.`);
