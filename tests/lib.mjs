import { spawn, spawnSync } from 'node:child_process';
export const root = new URL('../', import.meta.url).pathname;
export const day = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
export function script(directory, file, database, extra = {}) {
  const result = spawnSync('node', [file], { cwd: directory, env: { ...process.env, MONGODB_URI: 'mongodb://127.0.0.1:27017/' + database, ...extra }, encoding: 'utf8' });
  if (result.status) throw new Error(file + ': ' + result.stdout + result.stderr);
  return result.stdout;
}
export async function start(directory, database, port = 4100, extra = {}) {
  const child = spawn('node', ['server.cjs'], { cwd: directory, env: { ...process.env, MONGODB_URI: 'mongodb://127.0.0.1:27017/' + database, PORT: String(port), ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
  process.on('exit', () => child.kill()); let log = ''; child.stdout.on('data', data => { log += data; }); child.stderr.on('data', data => { log += data; });
  for (let i = 0; i < 80; i++) { await new Promise(resolve => setTimeout(resolve, 250)); try { if ((await fetch('http://127.0.0.1:' + port + '/api/health')).ok) return { url: 'http://127.0.0.1:' + port, stop: () => new Promise(resolve => { child.on('exit', resolve); child.kill(); }), log: () => log }; } catch { /* starting */ } }
  throw new Error('Server did not start: ' + log);
}
export function client(url) {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const response = await fetch(url + '/api/' + path, { method, headers: { cookie, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = response.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    const text = await response.text(); let data = text; try { data = JSON.parse(text); } catch { /* text */ }
    return { status: response.status, data };
  };
  call.cookie = () => cookie;
  call.login = (email, password) => call('POST', 'auth/login', { email, password });
  return call;
}
let failures = 0, passed = 0;
export function ok(value, name) { if (value) passed++; else { failures++; console.error('FAIL ' + name); } }
export function finish(name) { console.log(name + ': ' + passed + ' checks passed, ' + failures + ' failed'); process.exit(failures ? 1 : 0); }
