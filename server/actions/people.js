import { models } from '../db.js';
import { fail, isId, readFields, today } from '../records.js';
import { catalog } from '../../catalog.js';
import { importable } from '../../modules/index.js';
import { allowed } from '../../administration.js';
import { recordActivity } from '../workspace.js';
import { User } from '../db.js';
import { accountsFor } from './communication.js';
import { settingValue } from '../platform.js';
import { checkLimit } from '../system.js';

// The next free number, such as ADM-0042.
async function nextAdmission(schoolId) { const { student, digits } = await settingValue(schoolId, 'prefixes'), start = student || 'ADM-'; const used = (await models.students.distinct('admission')).filter(value => value?.startsWith(start) && /^\d+$/.test(value.slice(start.length))).map(value => Number(value.slice(start.length))); return start + String(Math.max(0, ...used) + 1).padStart(Math.min(8, digits || 4), '0'); }

const word = value => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const asDate = value => { if (/^\d{4,5}(\.\d+)?$/.test(value) && value > 5000 && value < 80000) return new Date(Math.round((Number(value) - 25569) * 864e5)).toISOString().slice(0, 10); const day = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); if (day) return day[3] + '-' + day[2].padStart(2, '0') + '-' + day[1].padStart(2, '0'); return value.slice(0, 10); };
const asTime = value => /^0?\.\d+$/.test(value) ? new Date(Math.round(Number(value) * 1440) * 6e4).toISOString().slice(11, 16) : value.replace(/^(\d):/, '0$1:').slice(0, 5);

export default {
  // Adds the lines of a file. `check` only says what would happen.
  'import-records': { title: 'Import', resource: 'students', level: 'view', async run({ schoolId, body, user }) {
    const { collection, rows, check } = body; if (!importable.includes(collection)) fail('This list cannot be imported.'); if (user.role !== 'admin' || !allowed(user, collection, 'create')) fail('Your role does not allow this action.', 403);
    if (!Array.isArray(rows) || !rows.length || rows.length > 100 || rows.some(row => !row || typeof row !== 'object' || Object.values(row).some(value => !['string', 'number'].includes(typeof value)))) fail('Send up to 100 lines at a time.');
    const definition = catalog[collection], refs = {}, problems = []; let added = 0;
    for (const { type, options } of definition.fields) if (type === 'ref' && !refs[options[0]]) { const map = refs[options[0]] = new Map(); for (const item of await models[options[0]].find({ schoolId }).lean()) for (const name of [item.section && item.name + ' ' + item.section, item.admission, item.email, item.code, !item.section && item.name]) if (name && !map.has(word(name))) map.set(word(name), String(item._id)); if (options[0] === 'classes') for (const item of await models.classes.find({ schoolId }).lean()) if (!map.has(word(item.name))) map.set(word(item.name), String(item._id)); }
    const year = collection === 'students' && ((await settingValue(schoolId, 'academic-year')).name || today().slice(0, 4) + '/' + (Number(today().slice(0, 4)) + 1)); let next = collection === 'students' ? await nextAdmission(schoolId) : ''; const used = new Set();
    for (const row of rows) try {
      const line = {}; for (const field of definition.fields) { const value = String(row[field.key] ?? '').trim(); if (!value) continue;
        if (field.type === 'ref') line[field.key] = refs[field.options[0]].get(word(value)) ?? fail(field.label + ' “' + value.slice(0, 60) + '” was not found.');
        else if (field.type === 'select') line[field.key] = field.options.find(option => word(option) === word(value)) ?? fail(field.label + ' must be one of: ' + field.options.join(', ') + '.');
        else line[field.key] = field.type === 'number' ? Number(value.replace(/[,\s]|Rs\.?/gi, '')) : field.type === 'date' ? asDate(value) : field.type === 'time' ? asTime(value) : value; }
      if (collection === 'students') { line.status ??= 'Active'; line.gender ??= 'Unspecified'; line.joined ??= today(); line.year ??= year; if (!line.admission) { line.admission = next; next = next.replace(/\d+$/, digits => String(Number(digits) + 1).padStart(digits.length, '0')); } if (used.has(line.admission) || await models.students.exists({ admission: line.admission })) fail('Admission number ' + line.admission + ' is already used.'); used.add(line.admission); }
      if (collection === 'holidays') { line.status ??= 'Active'; line.type ??= 'School'; }
      if (['teachers', 'staff'].includes(collection) && await models[collection].exists({ schoolId, name: line.name, phone: line.phone })) fail(line.name + ' is already on the list.');
      if (collection === 'classes' && await models.classes.exists({ schoolId, name: line.name, section: line.section })) fail(line.name + ' ' + line.section + ' is already on the list.');
      const { set } = await readFields(definition, line, { schoolId }); if (!check) { await checkLimit(collection, schoolId); await models[collection].create({ ...set, schoolId }); } added++;
    } catch (error) { if (!(error.status >= 400 && error.status < 500) && error.code !== 11000 && error.name !== 'ValidationError') throw error; problems.push({ line: Number(row.line) || 0, message: error.code === 11000 ? 'This record already exists.' : error.message }); }
    return { added, problems };
  } },
  'notify-people': { title: 'Message', resource: 'messageLog', level: 'create', async run({ schoolId, body, user }) {
    const { collection, ids, message } = body; if (user.role !== 'admin') fail('Your role does not allow this action.', 403); if (!['students', 'teachers', 'guardians'].includes(collection) || !Array.isArray(ids) || !ids.length || ids.length > 1000 || ids.some(id => !isId(id)) || typeof message !== 'string' || !message.trim() || message.length > 2000) fail('Choose people and write a message.');
    const people = await models[collection].find({ _id: { $in: ids }, schoolId }).lean(); const accounts = collection === 'teachers' ? await User.find({ role: 'teacher', email: { $in: people.map(row => row.email.toLowerCase()) }, status: { $in: ['Active', null] } }).select('name role') : await accountsFor({ schoolId, studentIds: people.map(row => collection === 'students' ? row._id : row.studentId) });
    for (const account of accounts) await recordActivity(account._id, message.trim().replaceAll('{name}', account.name).replaceAll('{date}', today()), 'Notice'); if (accounts.length) await models.messageLog.create({ schoolId, name: accounts.length + ' chosen people', phone: accounts.length + ' accounts', channel: 'In app', body: message.trim(), date: today(), status: 'Sent' }); return { sent: accounts.length };
  } },
  // Creates the student record for an accepted application.
  enrol: { resource: 'admissions', level: 'edit', needs: ['students.create'], async run({ schoolId, body }) {
    const applicant = isId(body.id) && await models.admissions.findOne({ _id: body.id, schoolId });
    if (!applicant) fail('Application not found.', 404);
    if (applicant.status === 'Enrolled') fail('This applicant is already enrolled.', 409);
    if (applicant.status !== 'Accepted') fail('Accept the application before enrolling.', 409);
    await checkLimit('students', schoolId);
    const { set } = await readFields(catalog.students, {
      name: applicant.name, admission: body.admission || await nextAdmission(schoolId), classId: String(applicant.classId), status: 'Active', guardian: applicant.guardian,
      phone: applicant.phone || body.phone, gender: applicant.gender || 'Unspecified', joined: today(), year: body.year || (await settingValue(schoolId, 'academic-year')).name || today().slice(0, 4) + '/' + (Number(today().slice(0, 4)) + 1), roll: body.roll ?? '',
      dob: applicant.dob ?? '', email: applicant.email ?? '', address: applicant.address ?? '', previousSchool: applicant.previousSchool ?? '',
    }, { schoolId });
    const claimed = await models.admissions.updateOne({ _id: applicant._id, status: 'Accepted' }, { $set: { status: 'Enrolled' } });
    if (!claimed.modifiedCount) fail('This application changed. Refresh and try again.', 409);
    try { return await models.students.create({ ...set, schoolId }); }
    catch (error) {
      await models.admissions.updateOne({ _id: applicant._id }, { $set: { status: 'Accepted' } });
      if (error.code === 11000) fail('That admission number is already used.', 409);
      throw error;
    }
  } },
  // Moves chosen students to the next class and keeps a history line for each.
  promote: { resource: 'promotions', level: 'create', needs: ['students.edit'], async run({ schoolId, body }) {
    const { ids, toClass, outcome, year } = body;
    if (!Array.isArray(ids) || !ids.length || ids.length > 300 || ids.some(id => !isId(id)) || !['Promoted', 'Detained', 'Graduated'].includes(outcome) ||
      typeof year !== 'string' || !year.trim() || year.length > 30) fail('Choose students, an outcome and the new academic year.');
    if (outcome === 'Promoted' && (!isId(toClass) || !await models.classes.exists({ _id: toClass, schoolId }))) fail('Choose the class to promote into.');
    const students = await models.students.find({ _id: { $in: ids }, schoolId, status: 'Active' });
    if (students.length !== new Set(ids).size) fail('Some of these students are no longer active. Refresh and try again.', 409);
    if (outcome === 'Promoted' && students.some(row => String(row.classId) === String(toClass))) fail('Choose a different class from the current one.');
    const date = today();
    await models.promotions.insertMany(students.map(row => ({ schoolId, studentId: row._id, fromClass: row.classId,
      ...(outcome === 'Promoted' ? { toClass } : {}), year: year.trim(), outcome, date })));
    const set = outcome === 'Graduated' ? { status: 'Graduated' } : { year: year.trim(), ...(outcome === 'Promoted' ? { classId: toClass } : {}) };
    await models.students.updateMany({ _id: { $in: ids }, schoolId }, { $set: set });
    if (outcome === 'Graduated') {
      const classes = new Map((await models.classes.find({ schoolId })).map(row => [String(row._id), row.name + ' ' + row.section]));
      await models.alumni.insertMany(students.map(row => ({ schoolId, name: row.name, admission: row.admission, year: year.trim(),
        lastClass: classes.get(String(row.classId)) ?? '', phone: row.phone, email: row.email, mentor: 'No' })));
    }
    return { changed: students.length };
  } },
};
