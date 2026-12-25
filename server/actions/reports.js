import { models } from '../db.js';
import { fail, isId, today } from '../records.js';
import { balances } from './finance.js';

async function nextNumber(schoolId, type) { const prefix = type.slice(0, 2).toUpperCase() + '-' + today().slice(0, 4) + '-'; const last = await models.certificates.find({ schoolId, number: { $regex: '^' + prefix + '\\d+$' } }).select('number').lean(); return prefix + String(Math.max(0, ...last.map(row => Number(row.number.slice(prefix.length)))) + 1).padStart(4, '0'); }
export async function openItems(studentId, schoolId) { const due = (await balances(await models.fees.find({ schoolId, studentId }))).reduce((t, row) => t + row.due, 0), books = await models.loans.countDocuments({ studentId, status: 'Issued' }); return { due, books }; }
export default {
  'certificates-issue': { title: 'Certificates', resource: 'certificates', level: 'create', async run({ schoolId, body }) { const { ids, type, name, reason = '' } = body; if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(isId) || !['Merit', 'Participation', 'Bonafide', 'Character', 'Course completion', 'Provisional'].includes(type) || typeof name !== 'string' || !name.trim() || name.length > 200 || typeof reason !== 'string' || reason.length > 1000) fail('Choose students, a type and a title.');
    const students = await models.students.find({ _id: { $in: ids }, schoolId }); if (students.length !== new Set(ids).size) fail('Some students were not found. Refresh and try again.', 409); const out = []; for (const student of students) out.push((await models.certificates.create({ schoolId, studentId: student._id, name: name.trim(), type, reason: reason.trim(), date: today(), status: 'Issued', number: await nextNumber(schoolId, type) }))._id); return { ids: out }; } },
  clearance: { title: 'Clearance check', resource: 'certificates', level: 'create', async run({ schoolId, body }) { if (!isId(body.studentId)) fail('Choose a student.'); return openItems(body.studentId, schoolId); } },
};
export const reportEffects = {
  before: {
    async certificates({ record, existing, schoolId }) { if (record.status !== 'Issued' || existing?.status === 'Issued') return; if (record.type === 'Transfer') { const open = await openItems(record.studentId, schoolId); if (open.due || open.books) fail('Not clear yet: ' + [open.due && open.due.toLocaleString() + ' in fees', open.books && open.books + ' library books'].filter(Boolean).join(' and ') + '.', 409); } return { number: record.number || await nextNumber(schoolId, record.type), date: today() }; },
    performanceReviews({ record }) { if ([record.teaching, record.discipline, record.punctuality, record.teamwork].some(value => value > 5)) fail('Scores are out of 5.'); },
  },
  after: { async certificates({ record, existing, schoolId }) { if (record.type === 'Transfer' && record.status === 'Issued' && existing?.status !== 'Issued') await models.students.updateOne({ _id: record.studentId, schoolId }, { $set: { status: 'Transferred' } }); } },
};
