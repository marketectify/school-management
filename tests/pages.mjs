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
// The demo entrance: looks only, sees no accounts and closes when a real student is added.
const guest = client(app.url); const entered = await guest('POST', 'auth/demo', {}); ok(entered.status === 200 && entered.data.demo && (await guest('GET', 'records/students')).data.length === students.length, 'demo opens ' + JSON.stringify(entered));
for (const [method, path] of [['POST', 'records/holidays'], ['PATCH', 'records/students/' + students[0]._id], ['DELETE', 'records/students/' + students[0]._id], ['PUT', 'settings/app'], ['POST', 'actions/sample-clear'], ['POST', 'workspace/messages'], ['GET', 'users'], ['GET', 'admin/users'], ['GET', 'system/backup'], ['GET', 'system/backups'], ['GET', 'system/sessions'], ['GET', 'system/logs/logins'], ['GET', 'system/person/' + students[0]._id], ['GET', 'attachments/' + students[0]._id], ['GET', 'records/webhooks'], ['GET', 'records/bannedIps']]) { const { status } = await guest(method, path, method === 'GET' ? undefined : {}); ok(status === 403, 'demo refuses ' + method + ' ' + path + ' ' + status); }
ok((await guest('GET', 'workspace/contacts')).data.length === 0 && !JSON.stringify((await guest('GET', 'records/teachers')).data).includes('bankAccount'), 'demo shows no people of the system');
const browser = await chromium.launch({ channel: 'chrome' }); let views = 0; const runs = [];
const all = ['dashboard', 'preview-teacher', 'preview-student', 'preview-parent', ...Object.keys(screens).map(key => 's/' + key), ...Object.keys(settingsForms).map(key => 'set/' + key), ...Object.keys(catalog).filter(key => !catalog[key].lean), 'accounts', 'roles', 'deletion-requests', 'profile'];
for (const [email, secret, role, widths] of [[process.env.SEED_ADMIN_EMAIL, process.env.SEED_ADMIN_PASSWORD, 'admin', [1366, 390]], ['demo.teacher6@example.com', password, 'teacher', [1366]], ['pupil@example.com', password, 'student', [390]], ['family@example.com', password, 'parent', [390]], ['', '', 'demo', [1366]], ['', '', 'demo', [390]]].flatMap(([a, b, c, list]) => list.map(width => [a, b, c, [width]]))) runs.push((async () => { const [width] = widths;
  const call = client(app.url); if (role === 'demo') await call('POST', 'auth/demo', {}); else await call.login(email, secret); const [name, value] = call.cookie().split('=');
  const context = await browser.newContext({ timezoneId: 'Asia/Karachi', viewport: { width, height: 860 } }); await context.addCookies([{ name, value, url: app.url }]);
  const readable = new Set(Object.keys((await call('GET', 'dashboard')).data));
  const pages = role === 'admin' ? all : ['dashboard', ...Object.entries(screens).filter(([key, screen]) => !screen.adminOnly && !(role === 'demo' && ['security', 'otp', 'sessions', 'lock'].includes(key)) && (!screen.on || readable.has(screen.on)) && (!screen.roles || screen.roles.includes(role))).map(([key]) => 's/' + key), ...[...readable].filter(key => !catalog[key]?.lean)];
  const page = await context.newPage(); let errors = []; page.on('pageerror', error => errors.push(error.message)); page.on('console', message => message.type() === 'error' && !/Failed to load resource|GSI|Cross-Origin/.test(message.text()) && errors.push(message.text().slice(0, 300)));
  for (const key of pages) { views++; errors = [];
    await page.goto('about:blank'); await page.goto(app.url + '/#/' + key); await page.waitForSelector('.content h1', { timeout: 15000 }).catch(() => {}); await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(100);
    const state = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, title: document.querySelector('.content h1')?.textContent, size: document.querySelector('.content')?.innerText.length ?? 0, alert: [...document.querySelectorAll('.content [role=alert]')].map(node => node.innerText).join(' ') }));
    ok(!errors.length && state.wide <= 1 && state.title && state.title !== 'Page not found' && state.size > 50 && !state.alert, role + ' ' + width + ' ' + key + ' ' + JSON.stringify(state) + ' ' + (errors[0] ?? ''));
    if (width === 1366 && role === 'admin') await page.screenshot({ path: root + 'shots/' + key.replace(/\W/g, '-') + '.jpg', type: 'jpeg', quality: 55 }); }
  await context.close();
})());
await Promise.all(runs); { // The address opens the sample school without a login, /login signs in, and a real student closes the sample school.
  const place = await browser.newContext(), visit = await place.newPage(); const path = () => new URL(visit.url()).pathname;
  for (const address of ['/', '/demo']) { await place.clearCookies(); await visit.goto(app.url + address); await visit.waitForSelector('.demo-bar'); await visit.waitForSelector('.admin-kpi'); ok(path() === '/', 'opens without a login ' + address); }
  await visit.click('.demo-bar button'); await visit.waitForSelector('text=Welcome back'); ok(path() === '/login', 'sign-in page');
  await visit.goto(app.url + '/'); await visit.waitForSelector('.demo-bar'); await visit.goto(app.url + '/login'); await visit.waitForSelector('text=Welcome back'); ok(true, 'sign-in page while the sample school is open');
  await visit.fill('input[name=identifier]', process.env.SEED_ADMIN_EMAIL); await visit.fill('input[name=password]', process.env.SEED_ADMIN_PASSWORD); await visit.click('.auth-submit'); await visit.waitForSelector('.admin-kpi'); ok(path() === '/' && !await visit.$('.demo-bar'), 'owner signs in'); await visit.reload(); await visit.waitForSelector('.admin-kpi'); ok(!await visit.$('.demo-bar'), 'owner stays signed in');
  const { _id, createdAt, updatedAt, __v, ...copy } = students[0]; const real = await admin('POST', 'records/students', { ...copy, name: 'Real Child', admission: 'REAL-1' }); ok(real.status === 201, 'real student ' + JSON.stringify(real.data)); await new Promise(done => setTimeout(done, 16000));
  await place.clearCookies(); await visit.goto(app.url + '/'); await visit.waitForSelector('text=Welcome back'); ok(!await visit.$('.startup-error'), 'sign-in page is back with a real student'); await place.close(); } await browser.close(); await app.stop(); console.log(views + ' page views'); finish('Pages');
