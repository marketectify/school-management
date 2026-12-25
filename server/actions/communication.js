import nodemailer from 'nodemailer';
import mongoose from 'mongoose';
import { settingsForms } from '../../modules/index.js';
import { models, User } from '../db.js';
import { fail, isId, today } from '../records.js';
import { recordActivity } from '../workspace.js';
import { balances } from './finance.js';

export const mailReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_FROM);
async function sendMail(list, subject, text) {
  if (!mailReady()) fail('Email is not connected yet. Add SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM in the hosting settings.', 503);
  const port = Number(process.env.SMTP_PORT || 587), transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
  const done = []; try { for (const row of list) try { await transport.sendMail({ from: process.env.MAIL_FROM, to: row.phone, subject, text: text(row) }); done.push({ ...row, status: 'Sent' }); } catch (error) { done.push({ ...row, status: 'Failed', notes: String(error.code || error.name) }); } } finally { transport.close(); } return done;
}
// Accounts belong to the primary campus, so other schools reach people by phone or email only.
export async function accountsFor({ audience, classId, schoolId, studentIds }) {
  if (schoolId) return [];
  if (studentIds) return User.find({ role: { $in: ['parent', 'student'] }, studentIds: { $in: studentIds }, status: { $in: ['Active', null] } }).select('name email role studentIds');
  const roles = { Everyone: ['admin', 'teacher', 'parent', 'student'], Parents: ['parent'], Students: ['student'], Teachers: ['teacher'], Staff: ['admin'] }[audience] ?? fail('Choose who to tell.');
  const inClass = classId ? { studentIds: { $in: await models.students.distinct('_id', { schoolId, classId }) } } : {}; return User.find({ role: { $in: roles }, status: { $in: ['Active', null] }, ...inClass }).select('name email role studentIds');
}
// People in the school's own records, whether or not they have an account.
export async function contactsFor({ audience, classId, schoolId, email }) {
  const field = email ? 'email' : 'phone', out = []; const live = { schoolId, status: 'Active', ...(classId ? { classId } : {}) };
  if (['Everyone', 'Parents', 'Students'].includes(audience)) for (const row of await models.students.find(live).lean()) if (row[field]) out.push({ name: audience === 'Students' ? row.name : row.guardian, student: row.name, phone: row[field] });
  if (!classId) { if (['Everyone', 'Teachers'].includes(audience)) for (const row of await models.teachers.find({ schoolId, status: { $ne: 'Inactive' } }).lean()) if (row[field]) out.push({ name: row.name, student: '', phone: row[field] }); if (['Everyone', 'Staff'].includes(audience)) for (const row of await models.staff.find({ schoolId, status: { $ne: 'Inactive' } }).lean()) if (row[field]) out.push({ name: row.name, student: '', phone: row[field] }); }
  return out;
}
const fill = (text, row, extra = {}) => text.replace(/\{(\w+)\}/g, (all, key) => ({ name: row.name, student: row.student || row.name, date: today(), ...extra })[key] ?? all);
export async function deliver(row, schoolId) {
  const query = { audience: row.audience, classId: row.classId, schoolId };
  if (row.channel === 'Email') { const list = await contactsFor({ ...query, email: true }); const unique = [...new Map(list.map(item => [item.phone.toLowerCase(), item])).values()].slice(0, 300); if (!unique.length) return { sent: 0, notes: 'Nobody in this group has an email address.' }; const done = await sendMail(unique, row.name, person => fill(row.body, person)); await models.messageLog.insertMany(done.map(item => ({ schoolId, name: item.name, phone: item.phone, channel: 'Email', title: row.name, body: fill(row.body, item), date: today(), status: item.status, notes: item.notes ?? '' }))); const sent = done.filter(item => item.status === 'Sent').length; return { sent, notes: sent + ' sent, ' + (done.length - sent) + ' failed' }; }
  const accounts = await accountsFor(query); for (const account of accounts) await recordActivity(account._id, row.name + ': ' + fill(row.body, { name: account.name }), 'Notice'); return { sent: accounts.length, notes: accounts.length ? '' : 'Nobody in this group has an account yet.' };
}
export default {
  contacts: { title: 'Contacts', resource: 'messageLog', level: 'create', async run({ schoolId, body }) { if (!['Everyone', 'Parents', 'Students', 'Teachers', 'Staff'].includes(body.audience) || (body.classId && !isId(body.classId))) fail('Choose who to tell.'); return { people: (await contactsFor({ ...body, email: body.email === true, schoolId })).slice(0, 2000), mail: mailReady() }; } },
  'send-now': { title: 'Message', resource: 'messageLog', level: 'create', async run({ schoolId, body }) { const { title, message, channel, audience, classId } = body; if (typeof title !== 'string' || !title.trim() || title.length > 150 || typeof message !== 'string' || !message.trim() || message.length > 2000 || !['In app', 'Email'].includes(channel) || (classId && !isId(classId))) fail('Enter a title and a message.');
    const result = await deliver({ name: title.trim(), body: message.trim(), channel, audience, classId }, schoolId); if (channel === 'In app' && result.sent) await models.messageLog.create({ schoolId, name: audience, phone: result.sent + ' accounts', channel, title: title.trim(), body: message.trim(), date: today(), status: 'Sent' }); return result; } },
  'log-message': { title: 'Message', resource: 'messageLog', level: 'create', async run({ schoolId, body }) { const { name, phone, channel, message } = body; if (![name, phone, message].every(value => typeof value === 'string' && value.trim()) || name.length > 200 || phone.length > 60 || message.length > 2000 || !['WhatsApp', 'SMS'].includes(channel)) fail('Enter the message.'); await models.messageLog.create({ schoolId, name, phone, channel, body: message, date: today(), status: 'Opened' }); } },
  'broadcast-send': { title: 'Broadcast', resource: 'broadcasts', level: 'edit', async run({ schoolId, body }) { const row = isId(body.id) && await models.broadcasts.findOneAndUpdate({ _id: body.id, schoolId, status: { $in: ['Draft', 'Scheduled'] } }, { $set: { status: 'Sent' } }, { new: true }); if (!row) fail('This broadcast was already sent.', 409); try { const result = await deliver(row, schoolId); await models.broadcasts.updateOne({ _id: row._id }, { $set: result }); return result; } catch (error) { await models.broadcasts.updateOne({ _id: row._id }, { $set: { status: 'Draft', notes: error.message } }); throw error; } } },
  'rules-run': { title: 'Workflow rules', resource: 'workflowRules', level: 'edit', async run({ schoolId }) { return runRules(schoolId); } },
  'rules-starter': { title: 'Workflow rules', resource: 'workflowRules', level: 'create', async run({ schoolId }) { if (await models.workflowRules.exists({ schoolId, last: { $exists: false }, name: 'Absent today' })) fail('The starter rules are already here.', 409);
    await models.workflowRules.insertMany([['Absent today', 'Student is absent', 0, 'Parents and student', '{student} was marked absent on {date}. Please tell the school the reason.'], ['Fee due soon', 'Fee is due soon', 3, 'Parents and student', '{item} for {student} is due on {due}. Amount: {amount}.'], ['Fee overdue', 'Fee is overdue', 1, 'Parents and student', '{item} for {student} was due on {due}. Amount left: {amount}.'], ['Exam tomorrow', 'Exam is coming', 1, 'Parents and student', '{item} is on {due}. Best of luck, {student}.'], ['Late library book', 'Library book is late', 1, 'Parents and student', 'Please return "{item}". It was due on {due}.'], ['Happy birthday', 'Student birthday', 0, 'Parents and student', 'Happy birthday, {student}! From everyone at school.'], ['Leave requests waiting', 'Leave request is waiting', 0, 'Administrators', '{item} asked for leave on {due}.'], ['Low stock', 'Stock is low', 0, 'Administrators', '{item} is low. Only {amount} left.'], ['Vehicle papers', 'Vehicle papers expire', 15, 'Administrators', 'Papers of {item} end on {due}.']].map(([name, trigger, days, to, message]) => ({ schoolId, name, trigger, days, to, message, status: 'Inactive' }))); } },
};
const shift = (iso, days) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
// Finds what each trigger is about today. `mark` makes sure nobody is told the same thing twice.
const finders = {
  'Student is absent': async ({ schoolId, now }) => (await models.attendance.find({ schoolId, date: now, status: 'Absent' })).map(row => ({ mark: 'absent ' + row._id, studentId: row.studentId })),
  'Fee is overdue': async ({ schoolId, now, days }) => (await balances(await models.fees.find({ schoolId, due: { $lte: shift(now, -Math.max(1, days)), $gte: shift(now, -120) } }))).filter(row => row.due).map(({ fee, due }) => ({ mark: 'overdue ' + fee._id + ' ' + now.slice(0, 7), studentId: fee.studentId, item: fee.name, due: fee.due, amount: due.toLocaleString() })),
  'Fee is due soon': async ({ schoolId, now, days }) => (await balances(await models.fees.find({ schoolId, due: { $gte: now, $lte: shift(now, days) } }))).filter(row => row.due).map(({ fee, due }) => ({ mark: 'due ' + fee._id, studentId: fee.studentId, item: fee.name, due: fee.due, amount: due.toLocaleString() })),
  'Exam is coming': async ({ schoolId, now, days }) => { const out = []; for (const exam of await models.exams.find({ schoolId, date: { $gte: now, $lte: shift(now, days) }, status: { $ne: 'Cancelled' } })) for (const id of await models.students.distinct('_id', { schoolId, classId: exam.classId, status: 'Active' })) out.push({ mark: 'exam ' + exam._id + ' ' + id, studentId: id, item: exam.name, due: exam.date }); return out; },
  'Homework is due': async ({ schoolId, now, days }) => { const out = []; for (const row of await models.homework.find({ schoolId, due: { $gte: now, $lte: shift(now, days) } })) { const done = new Set((await models.submissions.distinct('studentId', { homeworkId: row._id })).map(String)); for (const id of await models.students.distinct('_id', { schoolId, classId: row.classId, status: 'Active' })) if (!done.has(String(id))) out.push({ mark: 'homework ' + row._id + ' ' + id, studentId: id, item: row.name, due: row.due }); } return out; },
  'Library book is late': async ({ schoolId, now, days }) => { const out = []; for (const row of await models.loans.find({ schoolId, status: 'Issued', due: { $lte: shift(now, -Math.max(1, days)) } })) out.push({ mark: 'book ' + row._id + ' ' + now.slice(0, 7), studentId: row.studentId, item: (await models.library.findById(row.bookId))?.name ?? 'Library book', due: row.due }); return out; },
  'Student birthday': async ({ schoolId, now }) => (await models.students.find({ schoolId, status: 'Active', dob: { $regex: now.slice(4) + '$' } })).map(row => ({ mark: 'birthday ' + row._id + ' ' + now.slice(0, 4), studentId: row._id })),
  'Leave request is waiting': async ({ schoolId }) => (await models.staffLeaves.find({ schoolId, status: 'Pending' })).map(row => ({ mark: 'leave ' + row._id, item: row.name, due: row.date })),
  'Stock is low': async ({ schoolId, now }) => (await models.stockItems.find({ schoolId, $expr: { $lte: ['$quantity', '$reorder'] } })).map(row => ({ mark: 'stock ' + row._id + ' ' + now.slice(0, 7), item: row.name, amount: row.quantity })),
  'Vehicle papers expire': async ({ schoolId, now, days }) => { const until = { $gte: now, $lte: shift(now, days) }; return (await models.vehicles.find({ schoolId, status: { $ne: 'Retired' }, $or: [{ insurance: until }, { fitness: until }] })).map(row => ({ mark: 'vehicle ' + row._id + ' ' + row.insurance + row.fitness, item: row.name, due: [row.insurance, row.fitness].filter(value => value >= now).sort()[0] })); },
  'Result is published': async ({ schoolId }) => { const out = []; for (const exam of await models.exams.find({ schoolId, status: 'Published' })) for (const row of await models.results.find({ examId: exam._id })) out.push({ mark: 'result ' + row._id, studentId: row.studentId, item: exam.name, amount: row.marks + ' / ' + exam.maximum, due: exam.date }); return out; },
};
export async function runRules(schoolId = null) {
  const now = today(); let told = 0, found = 0;
  for (const rule of await models.workflowRules.find({ schoolId, status: 'Active' })) {
    const items = await finders[rule.trigger]({ schoolId, now, days: rule.days ?? 0 }); const names = new Map((await models.students.find({ _id: { $in: items.map(item => item.studentId).filter(Boolean) } }).select('name')).map(row => [String(row._id), row.name]));
    for (const item of items.slice(0, 2000)) { const mark = rule._id + ' ' + item.mark; let entry; try { entry = await models.automationRuns.create({ schoolId, name: (rule.name + ': ' + (names.get(String(item.studentId)) ?? item.item ?? '')).slice(0, 200), ruleId: rule._id, mark, date: now, people: 0, status: 'Nobody to tell' }); } catch (error) { if (error.code === 11000) continue; throw error; }
      found++; const accounts = rule.to === 'Administrators' || !item.studentId ? await User.find({ role: 'admin', roleId: null, status: { $in: ['Active', null] } }).select('_id') : await accountsFor({ schoolId, studentIds: [item.studentId] }); const text = fill(rule.message, { name: names.get(String(item.studentId)) ?? '', student: names.get(String(item.studentId)) ?? '' }, { item: item.item ?? '', due: item.due ?? '', amount: item.amount ?? '' });
      for (const account of accounts) await recordActivity(account._id, text, 'Alert'); told += accounts.length; if (accounts.length) await models.automationRuns.updateOne({ _id: entry._id }, { $set: { people: accounts.length, status: 'Done' } }); }
    await models.workflowRules.updateOne({ _id: rule._id }, { $set: { last: new Date().toISOString().slice(0, 16).replace('T', ' ') } });
  }
  return { found, told };
}
// Sends what is due. Each broadcast is claimed first, so two servers never send it twice.
export async function runDue() {
  const push = { ...settingsForms.push.defaults, ...((await mongoose.model('SchoolSetting').findOne({ schoolId: null, key: 'push' }).lean())?.value ?? {}) };
  const now = today(), clock = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: process.env.SCHOOL_TIMEZONE || 'Asia/Karachi' });
  for (const due of await models.broadcasts.find({ status: 'Scheduled', $or: [{ date: { $lt: now } }, { date: now, time: { $lte: clock } }, { date: now, time: { $in: [null, ''] } }] })) { const row = await models.broadcasts.findOneAndUpdate({ _id: due._id, status: 'Scheduled' }, { $set: { status: 'Sent' } }, { new: true }); if (!row) continue; const result = await deliver(row, row.schoolId ?? null).catch(error => ({ sent: 0, notes: 'Not sent: ' + error.message })); await models.broadcasts.updateOne({ _id: row._id }, { $set: result }); }
  const quiet = push.from && push.to && (push.from > push.to ? clock >= push.from || clock < push.to : clock >= push.from && clock < push.to); if (quiet || push.enabled === 'Off') return;
  const schools = new Set((await models.workflowRules.find({ status: 'Active' }).select('schoolId').lean()).map(row => row.schoolId ? String(row.schoolId) : '')); for (const id of schools) await runRules(id ? new mongoose.Types.ObjectId(id) : null);
}
