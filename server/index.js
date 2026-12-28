import './mail-defaults.js';
import express from 'express';
import { School, workspaceRoutes, recordActivity } from './workspace.js';
import { acceptsOrigin } from './origin.js';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { dailyBackup } from './backup.js';
import { demoGuard } from './demo.js';
import { deviceRoutes } from './device.js';
import { frontendDirectory } from './frontend.js';
import { catalog, roles } from '../catalog.js';
import { connect, models, Session, User } from './db.js';
import { announce, checkLimit, clientIp, guard, hookEvents, maintenance, publicRoutes, refreshLive, systemRoutes } from './system.js';
import { siteRoutes, verifyRoutes } from './site.js';
import { runDue } from './actions/communication.js';
import { settingsForms, privateFields } from '../modules/index.js';
import { Attachment, platformRoutes, Setting, settingValue } from './platform.js';
import { readFields, updateOf } from './records.js';
import { after, before, removed as cleared } from './effects.js';
import { hashPassword, login, logout, openDemo, policy, publicUser, requireUser, loadAccess } from './auth.js';
import { administrationRoutes } from './administration.js';
import { allowed } from '../administration.js';
import { verificationRoutes, validUsername } from './verification.js';
import { recoverAdministrator } from './admin-recovery.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null, frameSrc: ["'self'", 'https://www.openstreetmap.org'] } } }));
app.use(['/api/workspace/assignment-file', '/api/workspace/files', '/api/attachments', '/api/system/restore'], express.json({ limit: '3mb' }));
app.use('/api', express.json({ limit: '100kb' }));
app.use('/api', guard);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    if (!acceptsOrigin(origin, req.get('host'), req.get('sec-fetch-site'), process.env.SCHOOL_DEV_MODE === '1')) {
      return res.status(403).json({ message: 'Invalid request origin.' });
    }
    if (req.method !== 'DELETE' && !req.is('application/json')) {
      return res.status(415).json({ message: 'Use JSON for this request.' });
    }
  }
  next();
});

app.get('/api/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});
app.post('/api/auth/login', rateLimit({ windowMs: 15 * 60_000, limit: () => policy.attempts, skipSuccessfulRequests: true, keyGenerator: req => clientIp(req) || 'unknown', message: { message: 'Too many attempts. Try again later.' } }), login);
app.post('/api/auth/logout', logout);
app.post('/api/auth/demo', rateLimit({ windowMs: 15 * 60_000, limit: 40, keyGenerator: req => clientIp(req) || 'unknown', message: { message: 'Too many attempts. Try again later.' } }), openDemo);
app.use('/api/auth', verificationRoutes({User,Session}));
app.use('/api/public', rateLimit({ windowMs: 60_000, limit: 120, keyGenerator: req => clientIp(req) || 'unknown', message: { message: 'Too many requests. Try again in a minute.' } }), publicRoutes());
app.use('/api', requireUser);
app.use('/api', demoGuard);
app.use('/api', maintenance);
app.use('/api/admin', administrationRoutes({ User, Session, models }));
app.use('/api/workspace', (req,res,next) => {
  const resource = req.path.startsWith('/schools') ? 'schools' : 'workspace';
  const action = req.method === 'GET' ? 'view' : req.method === 'DELETE' ? 'delete' : req.method === 'POST' ? 'create' : 'edit';
  if (!allowed(req.user,resource,action)) return res.status(403).json({message:'Your role does not allow this action.'});
  next();
});
app.use('/api/workspace', workspaceRoutes(User));
app.use('/api', async (req, res, next) => {
  const school = req.get('x-school-id');
  // Everyone except administrators stays in the branch of their account.
  if (req.user.role !== 'admin' && req.user.schoolId && (!school || school === String(req.user.schoolId))) { req.schoolId = req.user.schoolId; return next(); }
  if (!school) return next();
  if (req.user.role !== 'admin' || !mongoose.isObjectIdOrHexString(school) || !await School.exists({ _id: school })) {
    return res.status(403).json({ message: 'School unavailable.' });
  }
  req.schoolId = new mongoose.Types.ObjectId(school);
  next();
});
app.get('/api/auth/me', (req, res) => res.json(publicUser(req.user)));
app.put('/api/auth/username', async (req,res) => {
  const username=typeof req.body?.username==='string'?req.body.username.trim().toLowerCase():'';
  if(!validUsername(username))return res.status(400).json({message:'Use a username of 3–30 letters, numbers, dots, underscores or hyphens.'});
  const updated=await User.findOneAndUpdate({_id:req.user._id},{$set:{username}},{new:true,runValidators:true});
  if(!await loadAccess(updated))return res.status(401).json({message:'Please sign in again.'});
  res.json(publicUser(updated));
});

const adminOnly = (req, res, next) => req.user.role === 'admin' && allowed(req.user,'users',req.method === 'GET' ? 'view' : 'create')
  ? next() : res.status(403).json({ message: 'Administrator access required.' });

app.get('/api/users', adminOnly, async (_req, res) => res.json(await User.find().sort({ name: 1 })));
app.post('/api/users', adminOnly, async (req, res) => {
  if (req.user.access) return res.status(403).json({message:'Use the administration account editor for scoped roles.'});
  const { name, email, password, role, studentIds = [] } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
      typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' || password.length < 12 || password.length > 128 || !roles.includes(role) ||
      !Array.isArray(studentIds) || studentIds.some(id => !mongoose.isObjectIdOrHexString(id))) {
    return res.status(400).json({ message: 'Enter valid account details and a password of 12 to 128 characters.' });
  }
  const ids = [...new Set(studentIds)];
  if ((role === 'student' && ids.length !== 1) || (role === 'parent' && !ids.length) ||
      (['admin', 'teacher'].includes(role) && ids.length) ||
      await models.students.countDocuments({ _id: { $in: ids } }) !== ids.length) {
    return res.status(400).json({ message: 'Select the student records appropriate for this role.' });
  }
  const branches = ids.length ? await models.students.distinct('schoolId', { _id: { $in: ids } }) : [];
  if (branches.length > 1) return res.status(400).json({ message: 'All children on one account must be in the same branch.' });
  const user = await User.create({ name: name.trim(), email: email.toLowerCase(), role, studentIds: ids, schoolId: role === 'admin' ? null : ids.length ? branches[0] ?? null : req.schoolId ?? null, passwordHash: await hashPassword(password) });
  res.status(201).json(publicUser(user));
});

// Modules added by a pack state who may read them; anything not stated stays with administrators.
async function packScope(user, definition) {
  if (user.role === 'teacher') {
    if (definition.teacher !== 'own') return definition.teacher ? {} : null;
    const teacher = await models.teachers.findOne({ schoolId: user.schoolId ?? null, email: user.email }).select('_id');
    return { teacherId: { $in: teacher ? [teacher._id] : [] }, ...(definition.published ? { status: { $in: definition.published } } : {}) };
  }
  if (definition === catalog.notices) return { status: 'Published', audience: { $nin: user.role === 'parent' ? ['Teachers', 'Staff', 'Students'] : ['Teachers', 'Staff', 'Parents'] } };
  if (definition.family === 'all') return definition.published ? { status: { $in: definition.published } } : {};
  if (definition.family === 'student') return { studentId: { $in: user.studentIds }, ...(definition.published ? { status: { $in: definition.published } } : {}) };
  if (definition.family === 'class') {
    const classes = await models.students.distinct('classId', { _id: { $in: user.studentIds } });
    return { $or: [{ classId: { $in: classes } }, { classId: { $exists: false } }], ...(definition.published ? { status: { $in: definition.published } } : {}) };
  }
  return null;
}

export async function readScope(user, key) {
  if (!allowed(user,key)) return null;
  if (catalog[key].personal) return { ownerId: user._id };
  if (user.role === 'admin') return {};
  if (catalog[key].lean) return packScope(user, catalog[key]);
  if (user.role === 'teacher') {
    if (['submissions', 'leaves', 'sessions'].includes(key)) {
      const teacher = await models.teachers.findOne({ schoolId: user.schoolId ?? null, email: user.email });
      const slots = teacher ? await models.timetable.find({ schoolId: user.schoolId ?? null, teacherId: teacher._id }) : [];
      if (key === 'sessions') return { periodId: { $in: slots.map(row => row._id) } };
      const classIds = slots.map(row => row.classId);
      const studentIds = await models.students.distinct('_id', { schoolId: user.schoolId ?? null, classId: { $in: classIds } });
      return { studentId: { $in: studentIds } };
    }
    return ['students', 'classes', 'subjects', 'teachers', 'timetable', 'homework', 'attendance', 'exams', 'results', 'announcements', 'submissions', 'leaves', 'sessions'].includes(key) ? {} : null;
  }
  if (key === 'announcements') return { status: { $ne: 'Draft' }, audience: { $nin: user.role === 'parent' ? ['Teachers', 'Staff', 'Students'] : ['Teachers', 'Staff', 'Parents'] } };
  if (key === 'library') return {};
  const studentIds = user.studentIds;
  if (key === 'students') return { _id: { $in: studentIds } };
  if (['attendance', 'results', 'fees', 'loans', 'submissions', 'leaves', 'studentTransport'].includes(key)) return { studentId: { $in: studentIds } };
  if (key === 'transport') {
    const routes = await models.studentTransport.distinct('routeId', { studentId: { $in: studentIds }, schoolId: user.schoolId ?? null });
    return { _id: { $in: routes } };
  }
  if (key === 'teachers' || key === 'sessions') {
    const classes = await models.students.distinct('classId', { _id: { $in: studentIds }, schoolId: user.schoolId ?? null });
    const slots = await models.timetable.find({ classId: { $in: classes }, schoolId: user.schoolId ?? null }).select('teacherId');
    return key === 'teachers' ? { _id: { $in: slots.map(row => row.teacherId) } } : { periodId: { $in: slots.map(row => row._id) } };
  }
  if (key === 'payments') {
    const fees = await models.fees.distinct('_id', { studentId: { $in: studentIds } });
    return { feeId: { $in: fees } };
  }
  if (['classes', 'subjects', 'timetable', 'exams', 'homework'].includes(key)) {
    const classes = await models.students.distinct('classId', { _id: { $in: studentIds } });
    return { [key === 'classes' ? '_id' : 'classId']: { $in: classes } };
  }
  return null;
}

async function scopedRecords(req, key) {
  const scope = await readScope(req.user, key);
  return scope === null || catalog[key].personal ? scope : { ...scope, schoolId: req.schoolId ?? null };
}

app.get('/api/dashboard', async (req, res) => {
  const entries = await Promise.all(Object.entries(models).map(async ([key, model]) => {
    const scope = await scopedRecords(req, key);
    return scope === null ? null : [key, catalog[key].lean ? null : await model.countDocuments(scope)];
  }));
  res.json(Object.fromEntries(entries.filter(Boolean)));
});

app.use('/api/system', systemRoutes());
app.use('/api', platformRoutes(scopedRecords));

const familyRoles = ['student', 'parent'];
app.use('/api/records/:collection', async (req, res, next) => {
  const key = req.params.collection;
  if (!Object.hasOwn(models, key)) return res.status(404).json({ message: 'Module not found.' });
  const scope = await scopedRecords(req, key);
  const action = req.method === 'GET' ? 'view' : req.method === 'POST' ? 'create' : req.method === 'DELETE' ? 'delete' : 'edit';
  if (!allowed(req.user,key,action)) return res.status(403).json({message:'Your role does not allow this action.'});
  if (scope === null || (req.method !== 'GET' && req.user.role !== 'admin' &&
      !catalog[key].personal && !(req.user.role === 'teacher' && (catalog[key].teacherWrite || catalog[key].teacher === 'write')) &&
      !(familyRoles.includes(req.user.role) && catalog[key].familyWrite && req.method === 'POST'))) {
    return res.status(403).json({ message: 'You do not have access to this module or action.' });
  }
  req.record = { key, model: models[key], definition: catalog[key], scope };
  next();
});

app.get('/api/records/:collection', async (req, res) => {
  const { key, model, scope } = req.record; const hidden = (req.user.role !== 'admin' || req.user.demo) && privateFields[key];
  res.json(await model.find(scope).select(hidden ? hidden.map(name => '-' + name).join(' ') : '').sort({ createdAt: -1 }));
});

async function validatedFields(req, existing) {
  const { key, definition } = req.record;
  const body = familyRoles.includes(req.user.role) && !definition.personal
    ? { ...req.body, status: definition.fields.find(field => field.key === 'status')?.options[0] } : req.body;
  const change = await readFields(definition, body, { schoolId: req.schoolId ?? null, partial: req.method === 'PATCH' });
  // Checks run on the record as it will be saved.
  const result = { ...existing, ...change.set };
  for (const name of Object.keys(change.unset)) delete result[name];
  const assignedField = key === 'sessions' ? 'periodId' : 'studentId';
  const assignedIds = req.record.scope[assignedField]?.$in;
  if (assignedIds && !assignedIds.some(id => String(id) === String(result[assignedField]))) {
    throw Object.assign(new Error('This record is outside your assigned classes.'), { status: 403 });
  }
  if (req.record.key === 'submissions') {
    const [homework, student] = await Promise.all([models.homework.findById(result.homeworkId), models.students.findById(result.studentId)]);
    if (!homework || !student || !homework.classId.equals(student.classId)) {
      throw Object.assign(new Error('Choose a student enrolled in this assignment class.'), { status: 400 });
    }
  }
  if (key === 'results' && result.examId) {
    const [exam, student] = await Promise.all([models.exams.findById(result.examId), models.students.findById(result.studentId)]);
    if (result.marks > exam.maximum || !exam.classId.equals(student.classId)) {
      throw Object.assign(new Error('Marks must be within the exam maximum and match the student class.'), { status: 400 });
    }
  }
  if (req.record.key === 'fleet' && (result.onTime > result.trips || result.riders > result.seats)) throw Object.assign(new Error('On-time trips and occupied seats must fit their totals.'), { status: 400 });
  if (result.start && result.end && result.end <= result.start) throw Object.assign(new Error(/^\d{4}-/.test(result.start) ? 'The end date must be after the start date.' : 'End time must follow start time.'), { status: 400 });
  // A rule may refuse the change or fill in calculated values.
  Object.assign(change.set, await before[key]?.({ record: result, existing, schoolId: req.schoolId ?? null, user: req.user, req }));
  for (const name of Object.keys(change.set)) delete change.unset[name];
  return change;
}

const logged = (req, title) => recordActivity(req.user._id, title).catch(error => console.error(error.name));
app.post('/api/records/:collection', async (req, res) => {
  const { key, model, definition } = req.record;
  if (!definition.personal) await checkLimit(key, req.schoolId ?? null);
  const ownership = definition.personal ? { ownerId: req.user._id } : { schoolId: req.schoolId ?? null };
  const record = await model.create({ ...(await validatedFields(req)).set, ...ownership });
  await logged(req, definition.label + ': ' + (record.name ?? 'new record'));
  await after[key]?.({ record, existing: null, schoolId: req.schoolId ?? null, user: req.user });
  if (hookEvents[key]) announce(hookEvents[key], req.schoolId ?? null, record).catch(() => {});
  res.status(201).json(record);
});
async function change(req, res) {
  const { key, model, definition, scope } = req.record;
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'Invalid record identifier.' });
  const filter = { $and: [scope, { _id: req.params.id }] };
  const existing = await model.findOne(filter).lean();
  if (!existing) return res.status(404).json({ message: 'Record not found.' });
  const update = updateOf(await validatedFields(req, existing));
  const next = update.$set?.status;
  if (definition.flow && next && next !== existing.status && !definition.flow[existing.status]?.includes(next) && req.method === 'PATCH') {
    return res.status(409).json({ message: 'This record has moved on. Refresh and try again.' });
  }
  const doc = Object.keys(update).length ? await model.findOneAndUpdate({ $and: [filter, ...(next && existing.status ? [{ status: existing.status }] : [])] }, update, { new: true, runValidators: true }) : await model.findOne(filter);
  if (!doc) return res.status(409).json({ message: 'This record changed. Refresh and try again.' });
  if (next && next !== existing.status) await logged(req, definition.label + ': ' + (doc.name ?? 'record') + ' is now ' + next);
  await after[key]?.({ record: doc, existing, schoolId: req.schoolId ?? null, user: req.user });
  res.json(doc);
}
app.put('/api/records/:collection/:id', change);
app.patch('/api/records/:collection/:id', change);
app.delete('/api/records/:collection/:id', async (req, res) => {
  const { key, model, scope } = req.record;
  const id = req.params.id;
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ message: 'Invalid record identifier.' });
  const links = Object.entries(catalog).flatMap(([collection, definition]) =>
    definition.fields.filter(field => field.type === 'ref' && field.options[0] === key)
      .map(field => models[collection].exists({ [field.key]: id })));
  if (key === 'students') links.push(User.exists({ studentIds: id }));
  if ((await Promise.all(links)).some(Boolean)) {
    return res.status(409).json({ message: 'This record is in use. Remove related records first.' });
  }
  const removed = await model.findOneAndDelete({ $and: [scope, { _id: id }] });
  if (!removed) return res.status(404).json({ message: 'Record not found.' });
  const files = catalog[key].fields.filter(field => field.type === 'file' && removed[field.key]).map(field => removed[field.key].split('|')[0]).filter(mongoose.isObjectIdOrHexString);
  if (files.length) await Attachment.deleteMany({ _id: { $in: files }, collectionKey: key });
  await logged(req, catalog[key].label + ': ' + (removed.name ?? 'record') + ' deleted');
  await cleared[key]?.(removed);
  res.sendStatus(204);
});

app.use('/site', siteRoutes());
app.use('/verify', verifyRoutes());
app.use('/iclock', deviceRoutes());
app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
const dist = frontendDirectory;
if (existsSync(dist)) {
  // Lets a phone add the software to its home screen with the school's own name and colour.
  app.get('/manifest.webmanifest', async (_req, res) => {
    const app_ = mongoose.connection.readyState === 1 ? await settingValue(null, 'app') : settingsForms.app.defaults;
    const color = { Indigo: '#4354db', Blue: '#1f6feb', Green: '#17794e', Teal: '#0c7f86', Maroon: '#8c2540', Purple: '#6a35c9', Orange: '#c2570c' }[app_.color] ?? '#4354db';
    res.type('application/manifest+json').send(JSON.stringify({ name: app_.name || 'School Management', short_name: app_.short || 'School', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: color, icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }));
  });
  const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));
  app.get(['/social-preview-v1.png', '/social-preview-v2.jpg'], (req, res) => {
    res.set({
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=86400',
    });
    res.sendFile(resolve(publicDirectory, req.path.slice(1)));
  });
  app.get(['/', '/share'], (req, res) => {
    let html = readFileSync(resolve(dist, 'index.html'), 'utf8');
    if (req.path === '/share') {
      html = html
        .replace('<link rel="canonical" href="https://school-management.marketectify.com/">', '<link rel="canonical" href="https://school-management.marketectify.com/share">')
        .replace('<meta property="og:url" content="https://school-management.marketectify.com/">', '<meta property="og:url" content="https://school-management.marketectify.com/share">');
    }
    res.set('Cache-Control', 'no-cache, max-age=0, must-revalidate').type('html').send(html);
  });
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
}
app.use((err, _req, res, _next) => {
  if (err.name === 'VersionError') return res.status(409).json({message:'This request changed. Refresh before reviewing it again.'});
  if (err.code === 11000) return res.status(409).json({ message: 'A matching record already exists.' });
  if (['ValidationError', 'CastError'].includes(err.name)) {
    return res.status(400).json({ message: err.message });
  }
  if ((err.status >= 400 && err.status < 500) || [502, 503].includes(err.status)) {
    return res.status(err.status).json({ message: err.status === 400 && err.type ? 'Invalid JSON request.' : err.message });
  }
  console.error(err.name);
  res.status(500).json({ message: 'Something went wrong. Try again.' });
});

try {
  await connect();
} catch (error) {
  console.error('Could not connect to MongoDB (' + error.name + '). Check MONGODB_URI, database credentials and network access.');
  process.exit(1);
}
await Promise.all([User.init(), Session.init(), ...Object.entries(models).filter(([key]) => !catalog[key].lean).map(([, model]) => model.init())]);
// Collections for the added modules are prepared in the background so the site starts quickly.
Promise.all([Setting, Attachment, ...Object.values(models)].map(model => model.init())).catch(error => console.error('Module setup: ' + error.name));
try {
  const recovery=await recoverAdministrator({User,Session});
  if(recovery.status==='reset')console.log('Administrator password reset completed. Remove ADMIN_PASSWORD_RESET_ONCE and redeploy.');
  if(recovery.status==='already-applied')console.log('Administrator recovery was already applied. Remove ADMIN_PASSWORD_RESET_ONCE.');
} catch(error) {
  console.error('Administrator recovery failed ('+(error.code||error.name)+'). Check SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD and MongoDB transaction support.');
}
const port = process.env.PORT ?? 4000;
export const server = app.listen(port);
try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  console.log('School management API listening on port ' + port);
  // Scheduled messages and workflow rules. The host may sleep, so a missed run catches up on the next start.
  let running = false;
  const tick = async () => { if (running || mongoose.connection.readyState !== 1) return; running = true; try { await runDue(); await dailyBackup(); } catch (error) { console.error('Scheduled work: ' + error.name); } finally { running = false; } };
  if (mongoose.connection.readyState === 1) refreshLive().catch(error => console.error('Settings: ' + error.name));
  setTimeout(tick, 15000).unref(); setInterval(tick, 5 * 60000).unref();
} catch (error) {
  console.error('Could not start the API on port ' + port + ' (' + error.code + ').');
  process.exit(1);
}

