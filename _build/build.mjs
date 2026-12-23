// Joins the page texts in _build/pages with the shared menu, footer and settings
// in _build/parts, and writes the finished pages.
//
//   node _build/build.mjs          write the pages
//   node _build/build.mjs --check  change nothing, fail if a page is out of date
//
// It needs Node 20 or newer and nothing else. _build/README.md explains how to
// change the menu, a page, a price or your business details.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, '..');
const SITE = 'https://www.nextimaginations.com';
const read = (...p) => fs.readFileSync(path.join(HERE, ...p), 'utf8');

const part = (name) => read('parts', name);
const business = JSON.parse(read('business.json'));
const d = JSON.parse(read('details.json'));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const attr = (s) => String(s).replace(/&(?!#?\w+;)/g, '&amp;').replace(/"/g, '&quot;');
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&hellip;/g, '…').replace(/&nbsp;/g, '\u00A0').replace(/&amp;/g, '&');

/** The owner's legal details. Each sentence appears only when its facts are filled in, so the website never shows a blank or a guess. */
const legal = {
  policyVersion: d.policyVersion, policyDate: d.policyDate,
  footerAddress: d.legalName && d.address ? `<p>${attr(d.legalName)}<br>${attr(d.address)}</p>` : '<p>Chandigarh, India</p>',
  whoWeAre: d.legalName && d.address ? `Next Imaginations is the trading name of ${attr(d.legalName)}, ${attr(d.address)}. ` : '',
  officer: d.officerName ? `Our grievance officer is ${attr(d.officerName)}${d.officerTitle ? `, ${attr(d.officerTitle)}` : ''}. ` : '',
  certificate: d.darkPatternAuditDate && d.darkPatternAuditSignedBy ? `<h2 id="fair-design">Fair design certificate</h2>\n<p>On ${attr(d.darkPatternAuditDate)} we checked this website against the Guidelines for Prevention and Regulation of Dark Patterns, 2023, and found none of the practices they list. Signed: ${attr(d.darkPatternAuditSignedBy)}, for ${attr(d.legalName || 'Next Imaginations')}.</p>\n` : '',
  certificateLink: d.darkPatternAuditDate && d.darkPatternAuditSignedBy ? '<a href="/refunds#fair-design">Fair design certificate</a>' : '',
};

/** Each file under /assets is asked for with a mark made from its content, so browsers keep it for a year and still get every change at once. */
const marks = new Map();
function mark(url) {
  if (!marks.has(url)) marks.set(url, createHash('md5').update(fs.readFileSync(path.join(ROOT, url))).digest('hex').slice(0, 8));
  return marks.get(url);
}

/** Questions and answers on a page, and its place in the website, are repeated for search engines from the page's own text. */
function faqData(body) {
  const list = [...body.matchAll(/<details>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)];
  if (!list.length) return null;
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: list.map(([, q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) };
}
function crumbData(body) {
  const line = /<p class="crumb">([\s\S]*?)<\/p>/.exec(body)?.[1];
  if (!line) return null;
  const at = (href) => SITE + (href === '/' ? '/' : href);
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: line.split('<i>/</i>').map((s, i) => {
    const link = /<a href="([^"]+)">([\s\S]*?)<\/a>/.exec(s);
    return { '@type': 'ListItem', position: i + 1, name: plain(link ? link[2] : s), ...(link ? { item: at(link[1]) } : {}) };
  }) };
}

function page(file) {
  const src = read('pages', file), end = src.indexOf('\n-->\n');
  if (!src.startsWith('<!--\n{') || end < 0) throw new Error(`${file}: the settings at the top are missing.`);
  const set = { robots: 'index, follow, max-image-preview:large', type: 'website', header: 'mist', mobileBar: true, script: 'motion', ...JSON.parse(src.slice(5, end)) };
  const [body, extra = ''] = src.slice(end + 5).split('\n<!-- for search engines -->\n');
  const at = file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, '');
  const found = !/^noindex/.test(set.robots);
  // a page can bring its own data, for example its service or article. It then replaces what we would make.
  const own = extra.split('\n').filter(Boolean).map((x) => JSON.parse(x)), has = (t) => own.some((x) => x['@type'] === t);
  const data = [own.some((x) => x['@graph']) ? null : business, ...own, has('FAQPage') ? null : faqData(body), has('BreadcrumbList') ? null : crumbData(body)].filter(Boolean);
  const vars = {
    ...legal, ...set, url: SITE + at, title: attr(set.title), description: attr(set.description),
    canonical: file === '404.html' ? '' : `<link rel="canonical" href="${SITE + at}">\n`,
    themeColor: set.header === 'night' ? '#1C0A1F' : '#F7F4F7',
    data: data.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join(''),
    body: set.mobileBar ? ' class="has-mbar"' : '',
    mobileBar: set.mobileBar ? part('mobile-bar.html') : '',
    script: set.script ? `<script src="/assets/${set.script}.js?v=*"></script>` : '',
  };
  const fill = (t) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`${file}: nothing is called {{${k}}}`); return vars[k]; });
  const out = `${fill(part('head.html'))}${fill(part('top.html'))}<main id="main">\n${fill(body).replace(/\n*$/, '\n')}</main>${fill(part('bottom.html'))}`;
  return { file, found, set, html: out.replace(/(\/assets\/[\w./-]+)\?v=\*/g, (_, u) => `${u}?v=${mark(u)}`) };
}

export function build() {
  const pages = walk(path.join(HERE, 'pages')).map((f) => page(path.relative(path.join(HERE, 'pages'), f).split(path.sep).join('/')));
  // the dashboard is a page of its own, with no menu. Only the marks on its files are kept fresh.
  const admin = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8').replace(/(\/assets\/[\w./-]+\.(?:js|css))\?v=\w+/g, (_, u) => `${u}?v=${mark(u)}`);
  return [...pages, { file: 'admin.html', found: false, set: {}, html: admin }];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv.includes('--check'), old = [];
  for (const { file, html } of build()) {
    const to = path.join(ROOT, file), now = fs.existsSync(to) ? fs.readFileSync(to, 'utf8') : '';
    if (now === html) continue;
    old.push(file);
    if (!only) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, html); }
  }
  if (only && old.length) { console.error(`These pages do not match _build. Run "node _build/build.mjs" and publish again:\n  ${old.join('\n  ')}`); process.exit(1); }
  console.log(only ? 'Every page matches _build.' : old.length ? `Wrote ${old.length} page(s): ${old.join(', ')}` : 'Every page was already up to date.');
}
