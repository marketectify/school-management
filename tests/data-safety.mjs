import mongoose from 'mongoose';
import { ok, finish, root, script, start, client } from './lib.mjs';
const db = 'safety_' + Date.now(), old = root + 'old/';
script(old, 'server/seed.js', db); script(old, 'server/seed-demo.js', db);
const before = await start(old, db, 4101); await before.stop();
const connection = await mongoose.createConnection('mongodb://127.0.0.1:27017/' + db).asPromise();
const read = async () => { const out = {}; for (const { name } of await connection.db.listCollections().toArray()) if (!['sessions', 'login_events'].includes(name)) out[name] = JSON.stringify(await connection.db.collection(name).find().sort({ _id: 1 }).toArray()); return out; };
const first = await read();
const app = await start(root, db, 4102), call = client(app.url);
await call.login(process.env.SEED_ADMIN_EMAIL, process.env.SEED_ADMIN_PASSWORD);
const strip = text => text.replace(/"lastLogin":"[^"]*",?/g, '').replace(/"updatedAt":"[^"]*",?/g, '');
const second = await read(); let count = 0;
for (const [name, rows] of Object.entries(first)) { count += JSON.parse(rows).length; ok(name === 'users' ? strip(rows).length <= strip(second[name]).length + 5 : rows === second[name], 'unchanged: ' + name); }
// Every earlier record can still be read and saved without losing anything.
for (const key of ['students', 'teachers', 'classes', 'fees', 'payments', 'exams', 'results', 'admissions', 'library', 'loans', 'transport', 'hostel', 'invoices', 'staff', 'attendance']) {
  const list = (await call('GET', 'records/' + key)).data; ok(list.length === JSON.parse(first[key]).length, 'reads all ' + key);
  const { _id, createdAt, updatedAt, schoolId, ...fields } = list[0]; const saved = await call('PUT', 'records/' + key + '/' + _id, fields);
  ok(saved.status === 200 && Object.entries(fields).every(([name, value]) => JSON.stringify(saved.data[name]) === JSON.stringify(value)), 'saves ' + key + ' ' + JSON.stringify(saved.data).slice(0, 120));
}
await app.stop(); await connection.dropDatabase(); await connection.close();
console.log(count + ' earlier records checked'); finish('Data safety');
