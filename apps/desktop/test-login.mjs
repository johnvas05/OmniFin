import { _electron as electron } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR  = path.resolve(fileURLToPath(import.meta.url), '..');
const SHOT_DIR = '/tmp/shots';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const electronBin = path.join(APP_DIR, 'node_modules/electron/dist/electron');

async function ss(page, name) {
  const f = path.join(SHOT_DIR, name + '.png');
  await page.screenshot({ path: f });
  console.log('  screenshot:', f);
}

async function fillInput(page, selector, value) {
  await page.evaluate(([s, v]) => {
    const el = document.querySelector(s);
    if (!el) throw new Error('not found: ' + s);
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, [selector, value]);
}

console.log('Launching OmniFin…');
const app = await electron.launch({
  executablePath: electronBin,
  args: ['--no-sandbox', APP_DIR],
  env: { ...process.env, DISPLAY: process.env.DISPLAY || ':1' },
  timeout: 45_000,
});

// Wait for app to initialize (DB migrations + seed)
console.log('Waiting for app to initialize (DB + migrations)…');
await new Promise(r => setTimeout(r, 12_000));

const page = app.windows().find(w => !w.url().startsWith('devtools://'))
          ?? await app.firstWindow();

console.log('Windows:', app.windows().map(w => w.url()));

// ── Step 1: login screen ─────────────────────────────────────────────────────
console.log('\n[1] Taking screenshot of login screen…');
await ss(page, '01-login-screen');

const bodyText = await page.evaluate(() => document.body?.innerText ?? '');
console.log('  Page text snippet:', bodyText.slice(0, 200));

// ── Step 2: try wrong password ───────────────────────────────────────────────
console.log('\n[2] Trying wrong credentials…');
await fillInput(page, 'input[type="email"]', 'alice@test.com');
await fillInput(page, 'input[type="password"]', 'wrongpass');
await page.evaluate(() => document.querySelector('button[type="submit"]')?.click());
await new Promise(r => setTimeout(r, 2000));
await ss(page, '02-wrong-password');
const afterWrong = await page.evaluate(() => document.body?.innerText ?? '');
console.log('  After wrong pass:', afterWrong.slice(0, 300));

// ── Step 3: login as Alice ───────────────────────────────────────────────────
console.log('\n[3] Logging in as Alice…');
await fillInput(page, 'input[type="email"]', 'alice@test.com');
await fillInput(page, 'input[type="password"]', 'alice123');
await page.evaluate(() => document.querySelector('button[type="submit"]')?.click());
await new Promise(r => setTimeout(r, 3000));
await ss(page, '03-alice-dashboard');
const afterLogin = await page.evaluate(() => document.body?.innerText ?? '');
console.log('  After login text:', afterLogin.slice(0, 400));

// ── Step 4: check user is shown in header ────────────────────────────────────
console.log('\n[4] Checking header shows Alice…');
const headerText = await page.evaluate(() => document.querySelector('header')?.innerText ?? '');
console.log('  Header:', headerText);

// ── Step 5: sign out ─────────────────────────────────────────────────────────
console.log('\n[5] Signing out…');
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')];
  const signOut = btns.find(b => b.textContent?.includes('Sign out'));
  signOut?.click();
});
await new Promise(r => setTimeout(r, 1500));
await ss(page, '04-after-signout');
const afterSignout = await page.evaluate(() => document.body?.innerText ?? '');
console.log('  After signout:', afterSignout.slice(0, 200));

// ── Step 6: login as Bob ─────────────────────────────────────────────────────
console.log('\n[6] Logging in as Bob…');
await fillInput(page, 'input[type="email"]', 'bob@test.com');
await fillInput(page, 'input[type="password"]', 'bob123');
await page.evaluate(() => document.querySelector('button[type="submit"]')?.click());
await new Promise(r => setTimeout(r, 3000));
await ss(page, '05-bob-dashboard');
const bobHeader = await page.evaluate(() => document.querySelector('header')?.innerText ?? '');
console.log('  Bob header:', bobHeader);

console.log('\n✓ All steps complete. Screenshots in /tmp/shots/');
await app.close();
