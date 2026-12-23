// The website in a real browser, with the real server behind it and a temporary
// database. Razorpay, the email service and the leaked-password list are stand-ins,
// so no money moves and no email is sent.
//
//   API_DIR=../next-imaginations-api npm test
import test, { before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const SITE = path.resolve(process.env.SITE_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const SERVER = path.resolve(process.env.SERVER_REPO || path.join(SITE, '../next-imaginations-api'));
const { startApi, Browser, signUp, asAdmin, newEmail, totp, until, ADMIN } = await import(pathToFileURL(path.join(SERVER, 'test/helpers.mjs')).href);

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };
/** Serves the pages as Vercel does, with the same security headers, and passes /api to the server. */
async function serve() {
  const rules = JSON.parse(fs.readFileSync(path.join(SITE, 'vercel.json'))).headers[0].headers.map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]).filter(([k]) => k !== 'Strict-Transport-Security');
  let api;
  const web = http.createServer((q, r) => {
    if (q.url.startsWith('/api/')) {
      const u = new URL(api.base + q.url), p = http.request(u, { method: q.method, headers: { ...q.headers, host: u.host } }, (x) => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
      p.on('error', () => r.writeHead(502).end()); return q.pipe(p);
    }
    const at = decodeURIComponent(new URL(q.url, 'http://x').pathname); let f = path.join(SITE, at === '/' ? 'index.html' : at); const ok = (x) => fs.existsSync(x) && fs.statSync(x).isFile();
    if (!ok(f) && ok(f + '.html')) f += '.html'; const hit = ok(f); if (!hit) f = path.join(SITE, '404.html');
    r.writeHead(hit ? 200 : 404, { ...Object.fromEntries(rules), 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${web.address().port}`;
  api = await startApi({ ALLOWED_ORIGINS: url + ',https://www.nextimaginations.com' }); api.owner.origin = url;
  try { await api.owner.post('/api/auth/admin/login', { password: ADMIN }); } catch (e) { await api.stop(); throw e; }
  return { url, api, stop: async () => { web.closeAllConnections(); web.close(); await api.stop(); } };
}

let site, api, chrome; const PW = 'Correct-horse-9';
before(async () => {
  site = await serve(); api = site.api;
  chrome = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
});
after(async () => { await chrome?.close(); await site?.stop(); });

/** A new visitor with their own cookies. Every script error and every prompt() is remembered. */
async function visit(at, size = { width: 1280, height: 900 }) {
  const c = await chrome.newContext({ viewport: size, reducedMotion: 'reduce' });
  await c.addInitScript(() => { try { localStorage.setItem('ni_consent', 'essential'); } catch { /* private window */ } });
  await c.route('https://checkout.razorpay.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.Razorpay=function(o){window.__order=o;this.on=function(){};this.open=function(){window.__opened=true}}' }));
  const p = await c.newPage(); p.setDefaultTimeout(5000); p.errors = []; p.prompts = [];
  p.on('pageerror', (e) => p.errors.push(String(e))); p.on('dialog', (d) => { p.prompts.push(d.type()); d.dismiss().catch(() => {}); });
  await p.goto(site.url + at); return p;
}
const client = async () => { const u = await signUp(api); u.b.origin = site.url; return u; };
async function signIn(u, at = '/profile') {
  const p = await visit('/account'); await p.fill('#li-email', u.email); await p.fill('#li-pass', u.password); await p.press('#li-pass', 'Enter'); await p.waitForURL('**/profile*');
  if (at !== '/profile') { await p.goto(site.url + '/about'); await p.goto(site.url + at); }
  await p.waitForFunction(() => !/Loading/.test(document.querySelector('[data-payments]').textContent)); return p;
}
async function owner(tab) {
  const p = await visit('/admin'); await p.fill('#pw', ADMIN); await p.press('#pw', 'Enter'); await p.waitForSelector('[data-dash]:not([hidden])');
  await p.waitForFunction(() => !/Loading/.test(document.querySelector('[data-headline]').textContent)); if (tab) await p.click(`[data-tab=${tab}]`); return p;
}
const asked = (p) => p.locator('.devnote').allInnerTexts().then((x) => /\d{6}/.exec(x.join(' '))?.[0]);
const admin = (m, u, b) => new Browser(api, site.url).req(m, '/api/auth/admin' + u, b, asAdmin);

describe('Point 3: Enter after a code', () => {
  test('3.1 a new client types the code, presses Enter and is in', async () => {
    const p = await visit('/account'); await p.click('[data-tab=register]'); await p.fill('#rg-name', 'Enter Key'); await p.fill('#rg-email', newEmail()); await p.fill('#rg-pass', PW); await p.check('[data-register] [name=consent]'); await p.press('#rg-co', 'Enter');
    await p.waitForSelector('#rg-code', { state: 'visible' }); const code = await until(() => asked(p)); await p.fill('#rg-code', code); await p.press('#rg-code', 'Enter'); await p.waitForURL('**/profile*');
  });
  test('3.2 with emailed two-step codes, Enter signs in and no second code is sent', async () => {
    const u = await client(), on = await u.b.post('/api/auth/me/mfa/request'); await u.b.post('/api/auth/me/mfa', { enable: true, code: on.devOtp });
    const p = await visit('/account'); await p.fill('#li-email', u.email); await p.fill('#li-pass', u.password); await p.press('#li-pass', 'Enter'); await p.waitForSelector('#li-mfa', { state: 'visible' });
    const code = await until(() => asked(p)), n = api.mails(u.email).length; await p.fill('#li-mfa', code); await p.press('#li-mfa', 'Enter'); await p.waitForURL('**/profile*'); assert.equal(api.mails(u.email).length, n, 'another code was sent');
  });
  test('3.3 with an authenticator app, Enter signs in', async () => {
    const u = await client(), s = await u.b.post('/api/auth/me/totp/setup'); await u.b.post('/api/auth/me/totp/enable', { code: totp(s.secret, -1) });
    const p = await visit('/account'); await p.fill('#li-email', u.email); await p.fill('#li-pass', u.password); await p.press('#li-pass', 'Enter'); await p.waitForSelector('#li-totp', { state: 'visible' }); await p.fill('#li-totp', totp(s.secret)); await p.press('#li-totp', 'Enter'); await p.waitForURL('**/profile*');
  });
  test('3.4 a client who has not confirmed their address yet is taken to the code box', async () => {
    const email = newEmail(); await new Browser(api, site.url).post('/api/auth/register', { name: 'Later', email, password: PW, consent: true });
    const p = await visit('/account'); await p.fill('#li-email', email); await p.fill('#li-pass', PW); await p.press('#li-pass', 'Enter'); await p.waitForSelector('#rg-code', { state: 'visible' });
    const code = await until(() => asked(p)); await p.fill('#rg-code', code); await p.press('#rg-code', 'Enter'); await p.waitForURL('**/profile*');
  });
});

describe('Points 4 and 22: bills', () => {
  test('4.4 an unfinished checkout is not a bill in the client’s account', async () => {
    const u = await client(); await new Browser(api, site.url).post('/api/pay/order', { kind: 'custom', amount: 50000, name: 'Stranger', email: u.email, note: 'Overdue balance' });
    const p = await signIn(u); assert.doesNotMatch(await p.innerText('[data-current]'), /50,000|Invoice to pay/);
    const o = await owner('payments'), row = o.locator('[data-payments] tr', { hasText: u.email }); assert.match(await row.innerText(), /Unfinished checkout/); assert.equal(await row.locator('select').count(), 0, 'it cannot be marked as paid by mistake');
  });
  test('22.4 the client sees the due date, and the owner can send a reminder from the dashboard', async () => {
    const u = await client(); await admin('POST', '/payments', { email: u.email, amount_inr: 12000, status: 'pending' });
    let p = await signIn(u); const d = new Date(Date.now() + 5.5 * 3600e3 + 7 * 86400e3); assert.match(await p.innerText('[data-current]'), new RegExp(`pay by ${d.getUTCDate()} `, 'i'));
    await api.db.collection('payments').updateOne({ email: u.email }, { $set: { due_on: '2026-01-05' } }); await p.reload(); await until(async () => /overdue/i.test(await p.innerText('[data-current]')));
    p = await owner('payments'); const row = p.locator('[data-payments] tr', { hasText: u.email }); assert.match(await row.innerText(), /Overdue/); await row.locator('[data-remind]').click(); await until(() => api.mails(u.email).some((m) => /subject: Reminder/.test(m))); assert.deepEqual(p.errors, []);
  });
});

describe('Points 5, 24 and 28: the forms', () => {
  test('5.5 the enquiry form still works, with the hidden check and the consent', async () => {
    const p = await visit('/contact'), email = newEmail('form'); for (const [n, v] of [['name', 'Asha Rao'], ['email', email], ['message', 'We need a new website']]) await p.fill(`[data-form] [name=${n}]`, v);
    await p.check('[data-form] [name=consent]'); await p.click('[data-form] button[type=submit]'); await p.waitForSelector('.form-done'); assert.ok((await api.db.collection('enquiries').findOne({ email })).consent_version); assert.deepEqual(p.errors, []);
  });
  test('24.4 the version stored with a consent is the one printed on the privacy, terms and refund pages', async () => {
    const e = { name: 'Asha', email: newEmail(), message: 'Hello there', consent: true }; await new Browser(api, site.url).post('/api/enquiries', e); const v = (await api.db.collection('enquiries').findOne({ email: e.email })).consent_version;
    for (const f of ['privacy', 'terms', 'refunds']) assert.ok(fs.readFileSync(path.join(SITE, f + '.html'), 'utf8').includes(`Version ${v} `), `${f} does not say version ${v}`);
  });
  test('5.6 the payment page still opens the payment window', async () => {
    const p = await visit('/pay?amount=700&for=Test'), email = newEmail('pay'); await p.fill('[data-pay] [name=name]', 'Asha Rao'); await p.fill('[data-pay] [name=email]', email); await p.click('[data-pay-btn]'); await p.waitForFunction(() => window.__opened); assert.equal(await p.evaluate(() => window.__order.amount), 70000); assert.deepEqual(p.errors, []);
  });
  test('5.7 a phone solves the check without freezing the page', async () => {
    // Three sums that each need more than 800,000 guesses, about ten times the real one, so a check that
    // held on to the page would show. A busy test machine can only add to a pause, never shorten it, so
    // the shortest of the three is the fair one.
    const p = await visit('/contact', { width: 390, height: 844 }), pauses = [];
    for (const last of 'adh') pauses.push(await p.evaluate(async (salt) => {
      let before = performance.now(), worst = 0, on = true; const wait = () => new Promise((r) => setTimeout(r, 0));
      (function tick() { const t = performance.now(); worst = Math.max(worst, t - before); before = t; if (on) setTimeout(tick, 0); })();
      const n = await window.niHuman.solve({ salt, bits: 19 }); await wait(); await wait(); on = false; return n > 800000 ? Math.round(worst) : 9999;
    }, 'x'.repeat(32) + last));
    assert.ok(Math.min(...pauses) < 60, `the page froze for ${pauses.join(', ')} ms`);
  });
  test('24.3 the website check sends the consent it asks for', async () => {
    const p = await visit('/tools/website-check'); let sent; await p.route('**/api/tools/site-check', (r) => { sent = r.request().postDataJSON(); r.fulfill({ json: { ok: false, error: 'stopped by the test' } }); });
    await p.fill('[data-sitecheck] [name=url]', 'example.com'); await p.fill('[data-sitecheck] [name=email]', newEmail()); await p.check('[data-sitecheck] [name=consent]'); await p.click('[data-sitecheck] button[type=submit]'); await until(() => sent); assert.equal(sent.consent, true); assert.ok(sent.human?.sig);
  });
  test('28.2 the payment form links to the privacy policy', async () => { const p = await visit('/pay'); assert.ok(await p.locator('[data-pay] a[href="/privacy"]').isVisible()); });
});

describe('Point 9: the owner’s sign-in', () => {
  test('9.4 the authenticator is set up and used from the dashboard, and the recovery codes are shown once', async () => {
    let p = await owner('system'); await p.click('[data-auth-setup]'); await p.fill('[data-auth-pw]', ADMIN); await p.press('[data-auth-pw]', 'Enter');
    const secret = (await until(async () => (await p.innerText('[data-auth-secret]')).trim())).replace(/\s/g, ''); await p.fill('[data-auth-code]', totp(secret, -1)); await p.press('[data-auth-code]', 'Enter'); await p.waitForSelector('[data-auth-recovery]', { state: 'visible' }); assert.equal((await p.innerText('[data-auth-recovery]')).match(/[A-Z2-7]{5}-[A-Z2-7]{5}/g).length, 8);
    p = await visit('/admin'); await p.fill('#pw', ADMIN); await p.press('#pw', 'Enter'); await p.waitForSelector('#code', { state: 'visible' }); assert.equal(await p.isVisible('[data-dash]'), false); await p.fill('#code', totp(secret)); await p.press('#code', 'Enter'); await p.waitForSelector('[data-dash]:not([hidden])');
    await p.click('[data-tab=system]'); await p.click('[data-auth-off]'); await p.fill('[data-auth-pw]', ADMIN); await p.press('[data-auth-pw]', 'Enter'); await until(async () => !(await api.db.collection('settings').findOne({ _id: 'admin' })).totp_secret);
    const jar = api.owner.jar; jar.clear(); await api.owner.post('/api/auth/admin/login', { password: ADMIN });
  });
});

describe('Point 11: passwords stay hidden', () => {
  test('11.2 turning two-step sign-in off asks in a password field on the page', async () => {
    const u = await client(), on = await u.b.post('/api/auth/me/mfa/request'); await u.b.post('/api/auth/me/mfa', { enable: true, code: on.devOtp }); await api.db.collection('users').updateOne({ email: u.email }, { $set: { mfa_enabled: 0 } });
    const p = await signIn(u, '/profile#security'); await api.db.collection('users').updateOne({ email: u.email }, { $set: { mfa_enabled: 1 } }); await p.reload(); await until(async () => /Enabled/.test(await p.innerText('[data-mfa-state]')));
    await p.click('[data-mfa-toggle]'); const box = p.locator('[data-mfa-pass]'); await box.waitFor({ state: 'visible' }); assert.equal(await box.getAttribute('type'), 'password'); await box.fill(u.password); await p.fill('[data-mfa-input]', await until(() => asked(p))); await p.press('[data-mfa-input]', 'Enter'); await until(async () => /Disabled/.test(await p.innerText('[data-mfa-state]'))); assert.deepEqual(p.prompts, []);
  });
  test('11.3 the same for the authenticator app', async () => {
    const u = await client(), p = await signIn(u, '/profile#security'), s = await u.b.post('/api/auth/me/totp/setup'); await u.b.post('/api/auth/me/totp/enable', { code: totp(s.secret, -1) }); await p.reload(); await until(async () => /Enabled/.test(await p.innerText('[data-totp-state]')));
    await p.click('[data-totp-toggle]'); const box = p.locator('[data-totp-pass]'); await box.waitFor({ state: 'visible' }); assert.equal(await box.getAttribute('type'), 'password'); await box.fill(u.password); await box.press('Enter'); await until(async () => /Disabled/.test(await p.innerText('[data-totp-state]'))); assert.deepEqual(p.prompts, []);
  });
});

describe('Points 13 and 29: the dashboard', () => {
  test('29.4 a project can be corrected', async () => {
    const email = newEmail('proj'); await admin('POST', '/orders', { email, title: 'Clinc site', amount_inr: 4499, status: 'active' }); const p = await owner('orders'); await p.locator('[data-orders] tr', { hasText: email }).locator('[data-edit-order]').click();
    const d = p.locator('dialog[open]'); await d.locator('[name=title]').fill('Clinic site'); await d.locator('[name=amount_inr]').fill('44999'); await d.locator('[name=amount_inr]').press('Enter'); await until(async () => /Clinic site[\s\S]*44,999/.test(await p.locator('[data-orders] tr', { hasText: email }).innerText())); assert.deepEqual(p.errors, []);
  });
  test('29.5 referral credit can be given', async () => {
    const u = await client(), p = await owner('clients'); await p.locator('[data-clients] tr', { hasText: u.email }).locator('[data-credit]').click(); const d = p.locator('dialog[open]'); await d.locator('[name=amount_inr]').fill('1500'); await d.locator('[name=reason]').fill('For introducing a clinic'); await d.locator('button[type=submit]').click();
    await until(async () => (await u.b.get('/api/auth/me/referrals')).totalCredit === 1500); assert.deepEqual(p.errors, []);
  });
  test('29.6 newsletter addresses, failed emails and backups are on one screen', async () => {
    const email = newEmail('news'); await api.db.collection('subscribers').insertOne({ email, created_at: new Date() }); await api.db.collection('outbox').insertOne({ kind: 'message', about: JSON.stringify({ to: 'lost@example.com', subject: 'A lost receipt' }), payload: JSON.stringify({ to: 'lost@example.com', subject: 'A lost receipt', text: 'Hello' }), error: 'daily limit reached', tries: 2, next_at: null, created_dt: new Date() });
    const p = await owner('system'), text = await p.innerText('[data-panel=system]'); assert.match(text, new RegExp(email.replace('.', '\\.'))); assert.match(text, /lost@example\.com[\s\S]*daily limit reached/); assert.match(text, /backup/i); await p.click('[data-mail-remove]'); await until(async () => !/lost@example/.test(await p.innerText('[data-panel=system]'))); assert.deepEqual(p.errors, []);
  });
  test('29.7 older enquiries load when asked for', async () => {
    await api.db.collection('enquiries').insertMany(Array.from({ length: 230 }, (_, i) => ({ name: 'Old ' + i, email: `old${i}@example.com`, message: 'x', status: 'won', created_at: new Date(Date.now() - 86400e3 - i * 1000) })));
    const p = await owner('leads'), n = () => p.locator('[data-leads] article').count(); assert.equal(await n(), 200); await p.click('[data-more=leads]'); await until(async () => (await n()) > 220); assert.ok(await p.locator('[data-leads]', { hasText: 'old229@example.com' }).count());
  });
  test('29.8 the dashboard fits a phone', async () => {
    const p = await visit('/admin', { width: 360, height: 800 }); await p.fill('#pw', ADMIN); await p.press('#pw', 'Enter'); await p.waitForSelector('[data-dash]:not([hidden])'); for (const t of ['leads', 'clients', 'orders', 'payments', 'tickets', 'system']) { await p.click(`[data-tab=${t}]`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + ' is wider than the screen'); }
  });
});
