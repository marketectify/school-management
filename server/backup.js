import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import mongoose from 'mongoose';
import { catalog } from '../catalog.js';
import { models } from './db.js';
import { today } from './records.js';

const pack = promisify(gzip), keep = 14, pattern = /^school-backup-(main|[a-f0-9]{24})-(\d{4}-\d{2}-\d{2})\.json\.gz$/;
// Outside the website's folder, so no address on the internet reaches it, and a new version of the software does not remove it.
export const backupFolder = () => process.env.BACKUP_DIR || join(homedir(), 'school-backups');
// The school's records and settings. Passwords, sessions, keys and private notes are never included.
export async function backupOf(schoolId) {
  const out = { format: 'school-management-backup', version: 1, made: new Date().toISOString(), records: {}, settings: {} };
  for (const key of Object.keys(models)) { if (catalog[key].personal) continue; const rows = await models[key].find({ schoolId }).lean(); if (rows.length) out.records[key] = rows; }
  for (const row of await mongoose.model('SchoolSetting').find({ schoolId }).lean()) out.settings[row.key] = row.value; return out;
}
export async function saveBackup(schoolId) {
  const folder = backupFolder(), mark = schoolId ? String(schoolId) : 'main', name = 'school-backup-' + mark + '-' + today() + '.json.gz'; await mkdir(folder, { recursive: true, mode: 0o700 });
  const data = await pack(JSON.stringify(await backupOf(schoolId))); const draft = join(folder, name + '.' + process.pid + '.part'); await writeFile(draft, data, { mode: 0o600 }); await rename(draft, join(folder, name));
  const mine = (await readdir(folder)).filter(file => file.match(pattern)?.[1] === mark).sort(); for (const old of mine.slice(0, -keep)) await unlink(join(folder, old)); return { name, size: data.length };
}
export async function listBackups(schoolId) { const mark = schoolId ? String(schoolId) : 'main'; const files = (await readdir(backupFolder()).catch(() => [])).filter(file => file.match(pattern)?.[1] === mark).sort().reverse(); return Promise.all(files.map(async name => ({ name, date: name.match(pattern)[2], size: (await stat(join(backupFolder(), name))).size }))); }
export const readBackup = async (schoolId, name) => { const match = String(name).match(pattern); if (!match || match[1] !== (schoolId ? String(schoolId) : 'main')) return null; return readFile(join(backupFolder(), match[0])).catch(() => null); };
let warned = false;
// Once a day, after two at night or at the first moment the site is awake.
export async function dailyBackup(hour = Number(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: process.env.SCHOOL_TIMEZONE || 'Asia/Karachi' }).slice(0, 2))) {
  if (hour < 2) return 0; let made = 0;
  try { for (const schoolId of [null, ...(await mongoose.model('School').find().select('_id').lean()).map(row => row._id)]) if ((await listBackups(schoolId))[0]?.date !== today()) { await saveBackup(schoolId); made++; } } catch (error) { if (!warned) console.error('Automatic backup: ' + (error.code || error.name)); warned = true; }
  return made;
}
