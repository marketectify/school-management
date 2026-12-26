import { models } from '../db.js';
import { fail, isId, today } from '../records.js';
import { settingValue } from '../platform.js';
import { mailReady, sendMail } from './communication.js';
import { balances } from './finance.js';

const line = (label, value) => value === undefined || value === null || value === '' ? '' : label + ': ' + value + '\n';
// Writes the document as plain text and emails it to the person it belongs to. The address always comes from the record.
const writers = {
  async receipt({ row, money }) { const fee = await models.fees.findById(row.feeId), student = fee && await models.students.findById(fee.studentId); if (!student) fail('The student of this receipt was not found.', 404); const [{ due }] = await balances([fee]);
    return { name: student.guardian, email: student.email, subject: 'Fee receipt', text: line('Student', student.name) + line('Admission number', student.admission) + line('Fee', fee.name) + line('Amount paid', money(row.amount)) + line('Date', row.date) + line('Paid by', row.method) + line('Reference', row.reference) + line('Still due on this fee', money(due)) }; },
  async payslip({ row, money }) { if (!['Approved', 'Paid'].includes(row.status)) fail('Approve the payslip first.', 409); const person = row.teacherId ? await models.teachers.findById(row.teacherId) : row.staffId && await models.staff.findById(row.staffId);
    return { name: row.name, email: person?.email, subject: 'Payslip for ' + row.month, text: line('Basic salary', money(row.basic)) + line('Allowances', money(row.allowances)) + line('Bonus', money(row.bonus)) + line('Deductions', money(row.deductions)) + line('Absent days', money(row.absent)) + line('Net salary', money(row.net)) + line('Status', row.status) + line('Paid on', row.paidOn) }; },
  async invoice({ row, money }) { const student = await models.students.findById(row.studentId); const got = (await models.invoicePayments.find({ invoiceId: row._id })).reduce((t, item) => t + item.amount, 0); if (['Draft', 'Void'].includes(row.status)) fail('Issue the invoice first.', 409);
    return { name: student?.guardian, email: student?.email, subject: 'Invoice: ' + row.name, text: line('Student', student?.name) + (row.items ?? []).map(item => line(item.name, money(item.amount * (item.quantity || 1)))).join('') + line('Total', money(row.amount)) + line('Paid', money(got)) + line('Still due', money(row.status === 'Paid' ? 0 : row.amount - got)) + line('Due date', row.due) }; },
};
const sources = { receipt: 'payments', payslip: 'payroll', invoice: 'invoices', admit: 'students' };
export default {
  'email-document': { title: 'Email', resource: 'messageLog', level: 'create', async run({ user, schoolId, body }) {
    const { kind, ids, exam = '' } = body; if (user.role !== 'admin') fail('Your role does not allow this action.', 403); if (!Object.hasOwn(sources, kind) || !Array.isArray(ids) || !ids.length || ids.length > (kind === 'admit' ? 200 : 1) || !ids.every(isId) || typeof exam !== 'string') fail('Choose a document.');
    if (user.access && !user.access.includes(sources[kind] + '.view')) fail('Your role does not allow this action.', 403); if (!mailReady()) fail('Email is not connected yet. Add SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM in the hosting settings.', 503);
    const rows = await models[sources[kind]].find({ _id: { $in: ids }, schoolId }).lean(); if (rows.length !== new Set(ids).size) fail('This record was not found.', 404); const school = (await settingValue(schoolId, 'school-profile')).name || 'School', currency = (await settingValue(schoolId, 'localization')).currency || 'Rs', money = value => currency + ' ' + Number(value || 0).toLocaleString('en-US'); const letters = []; let without = 0;
    for (const row of rows) { let letter; if (kind === 'admit') { const papers = await models.exams.find({ schoolId, classId: row.classId, status: { $ne: 'Cancelled' }, ...(exam ? { name: exam } : {}) }).sort({ date: 1 }).lean(); const subjects = new Map((await models.subjects.find({ schoolId }).lean()).map(item => [String(item._id), item.name])); if (!papers.length) fail('This class has no exams.', 409); letter = { name: row.name, email: row.email, subject: 'Admit card: ' + (exam || row.year), text: line('Student', row.name) + line('Admission number', row.admission) + line('Roll number', row.roll) + '\n' + papers.map(paper => [paper.date, subjects.get(String(paper.subjectId)), [paper.begins, paper.finishes].filter(Boolean).join(' to '), paper.room && 'Hall ' + paper.room].filter(Boolean).join(', ')).join('\n') + '\n\nBring this card to every paper and arrive 15 minutes early.\n' }; }
      else letter = await writers[kind]({ row, money }); if (!letter.email) { if (kind !== 'admit') fail('No email address is saved for ' + (letter.name || 'this person') + '.', 409); without++; continue; } letters.push(letter); }
    let sent = 0; for (const letter of letters) { const text = 'Dear ' + letter.name + ',\n\n' + letter.text + '\n' + school, [done] = await sendMail([{ name: letter.name, phone: letter.email }], letter.subject + ' | ' + school, () => text); if (done.status === 'Sent') sent++; await models.messageLog.create({ schoolId, name: letter.name || 'Family', phone: letter.email, channel: 'Email', title: letter.subject, body: text.slice(0, 3900), date: today(), status: done.status, notes: done.notes ?? '' }); }
    return { sent, failed: letters.length - sent, without, to: letters[0]?.email };
  } },
};
