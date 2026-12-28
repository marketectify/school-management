import mongoose from 'mongoose';
import { catalog } from '../catalog.js';
import { resources } from '../administration.js';
import { models } from './db.js';

// The demo link opens the sample school without a login. It can look, never change, and it closes by itself
// as soon as the main school holds a student who is not a sample.
const hidden = new Set(['users', 'roles', 'deletionRequests', 'schools', 'settings', 'webhooks', 'bannedIps', 'devices']);
const access = resources.filter(key => !hidden.has(key) && !catalog[key]?.personal).map(key => key + '.view');
const id = '0'.repeat(24), memory = { at: 0, open: false };
export const demoUser = () => ({ _id: new mongoose.Types.ObjectId(id), id, name: 'Demo visitor', email: 'demo@example.com', role: 'admin', status: 'Active', studentIds: [], schoolId: null, access: [...access], demo: true });
export async function demoOpen() {
  if (Date.now() - memory.at < 15000) return memory.open;
  const [sample, real] = await Promise.all([models.students.exists({ schoolId: null, admission: /^DEMO-/ }), models.students.exists({ schoolId: null, admission: { $not: /^DEMO-/ } })]);
  Object.assign(memory, { at: Date.now(), open: Boolean(sample && !real) }); return memory.open;
}
// Everything a visitor may read, by name. Anything else is refused, also what is added later.
export function demoGuard(req, res, next) {
  if (!req.user.demo) return next();
  if (req.method !== 'GET') return res.status(403).json({ message: 'This is a demo. Nothing can be changed here.' });
  delete req.headers['x-school-id'];
  if (/^\/workspace\/preferences\/[\w-]+$/.test(req.path)) return res.json({ value: null });
  if (req.path.startsWith('/workspace/')) return res.json([]);
  if (/^\/(auth\/me|dashboard|settings|records\/\w+(\/[a-f0-9]{24})?)$/.test(req.path)) return next();
  return res.status(403).json({ message: 'This part is not shown in the demo.' });
}
