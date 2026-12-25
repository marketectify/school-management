import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { client, finish, ok, root, script, start } from './lib.mjs';
import { catalog } from '../catalog.js';
import { screens, settingsForms } from '../modules/index.js';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const db = 'pages_' + Date.now(); mkdirSync(root + 'shots', { recursive: true });
script(root, 'server/seed.js', db); script(root, 'server/seed-demo.js', db);
const app = await start(root, db), admin = client(app.url); await admin.login(process.env.SEED_ADMIN_EMAIL, process.env.SEED_ADMIN_PASSWORD);
const filled = await admin('POST', 'actions/sample-load', {}); console.log('Sample records: ' + filled.data.added);
const students = (await admin('GET', 'records/students')).data.filter(row => row.admission.startsWith('DEMO-')), password = 'test-only-password-2';
for (const [role, name, studentIds] of [['teacher', 'demo.teacher6', []], ['student', 'pupil', [students[0]._id]], ['parent', 'family', [students[0]._id, students[1]._id]]]) await admin('POST', 'users', { name, email: name + '@example.com', password, role, studentIds });
const browser = await chromium.launch({ channel: 'chrome' }); let views = 0;
const all = ['dashboard', 'preview-teacher', 'preview-student', 'preview-parent', ...Object.keys(screens).map(key => 's/' + key), ...Object.keys(settingsForms).map(key => 'set/' + key), ...Object.keys(catalog).filter(key => !catalog[key].lean), 'accounts', 'roles', 'deletion-requests', 'profile'];
for (const [email, secret, role, widths] of [[process.env.SEED_ADMIN_EMAIL, process.env.SEED_ADMIN_PASSWORD, 'admin', [1366, 390]], ['demo.teacher6@example.com', password, 'teacher', [1366]], ['pupil@example.com', password, 'student', [390]], ['family@example.com', password, 'parent', [390]]]) for (const width of widths) {
  const call = client(app.url); await call.login(email, secret); const [name, value] = call.cookie().split('=');
  const context = await browser.newContext({ viewport: { width, height: 860 } }); await context.addCookies([{ name, value, url: app.url }]);
  const readable = new Set(Object.keys((await call('GET', 'dashboard')).data));
  const pages = role === 'admin' ? all : ['dashboard', ...Object.entries(screens).filter(([, screen]) => !screen.adminOnly && (!screen.on || readable.has(screen.on)) && (!screen.roles || screen.roles.includes(role))).map(([key]) => 's/' + key), ...[...readable].filter(key => !catalog[key]?.lean)];
  const page = await context.newPage(); let errors = []; page.on('pageerror', error => errors.push(error.message)); page.on('console', message => message.type() === 'error' && !/Failed to load resource|GSI|Cross-Origin/.test(message.text()) && errors.push(message.text().slice(0, 300)));
  for (const key of pages) { views++; errors = [];
    await page.goto('about:blank'); await page.goto(app.url + '/#/' + key); await page.waitForSelector('.content h1', { timeout: 15000 }).catch(() => {}); await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(150);
    const state = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, title: document.querySelector('.content h1')?.textContent, size: document.querySelector('.content')?.innerText.length ?? 0, alert: [...document.querySelectorAll('.content [role=alert]')].map(node => node.innerText).join(' ') }));
    ok(!errors.length && state.wide <= 1 && state.title && state.title !== 'Page not found' && state.size > 50 && !state.alert, role + ' ' + width + ' ' + key + ' ' + JSON.stringify(state) + ' ' + (errors[0] ?? ''));
    if (width === 1366 && role === 'admin') await page.screenshot({ path: root + 'shots/' + key.replace(/\W/g, '-') + '.jpg', type: 'jpeg', quality: 55 }); }
  await context.close();
}
await browser.close(); await app.stop(); console.log(views + ' page views'); finish('Pages');
