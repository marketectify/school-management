import { client, day, finish, ok, root, script, start } from './lib.mjs';
import { catalog } from '../catalog.js';
import { settingsForms } from '../modules/index.js';
import { sampleOrder, sampleRecord } from '../modules/sample.js';
import { readdirSync } from 'node:fs';
const db = 'api_' + Date.now();
script(root, 'server/seed.js', db); script(root, 'server/seed-demo.js', db);
const app = await start(root, db), admin = client(app.url);
ok((await admin.login(process.env.SEED_ADMIN_EMAIL, process.env.SEED_ADMIN_PASSWORD)).status === 200, 'admin signs in');
const refs = {}; let modules = 0;
for (const key of sampleOrder(catalog)) {
  const definition = catalog[key];
  if (!definition.lean || definition.system) { const list = (await admin('GET', 'records/' + key)).data; refs[key] = Array.isArray(list) ? list.map(row => row._id) : []; ok(Array.isArray(list), 'lists ' + key); continue; }
  if (definition.testSkip) { refs[key] = []; continue; }
  modules++;
  const body = { ...sampleRecord(definition, 0, refs, day()), ...(definition.testRecord ?? {}) };
  const made = await admin('POST', 'records/' + key, body);
  ok(made.status === 201, 'adds ' + key + ': ' + JSON.stringify(made.data).slice(0, 160));
  if (made.status !== 201) { refs[key] = []; continue; }
  const [first] = definition.fields; const note = definition.fields.find(field => ['textarea', 'text'].includes(field.type));
  if (note) { const edited = await admin('PATCH', 'records/' + key + '/' + made.data._id, { [note.key]: 'Changed text' }); ok(definition.fixed ? edited.status === 409 : edited.status === 200 && edited.data[note.key] === 'Changed text' && edited.data[first.key] !== undefined, 'edits ' + key + ' ' + JSON.stringify(edited.data).slice(0, 120)); }
  const bad = await admin('POST', 'records/' + key, {}); ok(bad.status === 400, 'refuses an empty ' + key);
  const second = await admin('POST', 'records/' + key, { ...sampleRecord(definition, 1, refs, day()), ...(definition.testRecord ?? {}) });
  if (second.status === 201) ok((await admin('DELETE', 'records/' + key + '/' + second.data._id)).status === 204, 'deletes ' + key);
  refs[key] = [made.data._id];
}
for (const [key, form] of Object.entries(settingsForms)) { const saved = await admin('PUT', 'settings/' + key, sampleRecord({ fields: form.fields }, 0, refs, day())); ok(saved.status === 200, 'saves settings ' + key + ' ' + JSON.stringify(saved.data).slice(0, 120)); }
for (const [key] of Object.entries(settingsForms)) await admin('PUT', 'settings/' + key, settingsForms[key].defaults ?? {});
// Accounts for the other roles.
const students = (await admin('GET', 'records/students')).data.filter(row => row.admission.startsWith('DEMO-'));
const password = 'test-only-password-2';
const make = async (role, name, studentIds = []) => { const made = await admin('POST', 'users', { name, email: name + '@example.com', password, role, studentIds }); ok(made.status === 201, 'creates ' + role); const call = client(app.url); ok((await call.login(name + '@example.com', password)).status === 200, role + ' signs in'); return call; };
const accounts = { teacher: await make('teacher', 'demo.teacher'), student: await make('student', 'pupil', [students[0]._id]), parent: await make('parent', 'family', [students[0]._id, students[1]._id]) };
for (const [role, call] of Object.entries(accounts)) for (const [key, definition] of Object.entries(catalog)) if (definition.lean && !definition.personal) {
  const list = await call('GET', 'records/' + key), may = role === 'teacher' ? definition.teacher : definition.family;
  ok(list.status === (may ? 200 : 403), role + (may ? ' reads ' : ' cannot read ') + key);
  if (may === 'student' && role !== 'teacher') ok(list.data.every(row => students.slice(0, role === 'student' ? 1 : 2).some(item => item._id === row.studentId)), role + ' sees only own ' + key);
  if (!(role === 'teacher' ? definition.teacher === 'write' : definition.familyWrite)) ok((await call('POST', 'records/' + key, {})).status === 403, role + ' cannot add ' + key);
  ok((await call('DELETE', 'records/' + key + '/' + 'a'.repeat(24))).status === (role === 'teacher' && definition.teacher === 'write' ? 404 : 403), role + ' delete rule ' + key);
}
for (const call of Object.values(accounts)) ok((await call('PUT', 'settings/school-profile', { name: 'x' })).status === 403, 'only administrators change settings');
ok((await client(app.url)('GET', 'settings')).status === 401, 'settings need a sign-in');
for (const file of readdirSync(new URL('./actions/', import.meta.url)).sort()) await (await import('./actions/' + file)).default({ admin, accounts, students, ok, day, app, refs, make, client });
ok(!/Error|failed/i.test(app.log().replace(/Email[^\n]*/g, '')), 'clean server log: ' + app.log().slice(-400));
await app.stop(); console.log(modules + ' added modules checked'); finish('Modules and actions');
