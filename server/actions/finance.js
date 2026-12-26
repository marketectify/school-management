import { models } from '../db.js';
import { fail, isId, today } from '../records.js';

export async function balances(fees) {
  const paid = await models.payments.aggregate([{ $match: { feeId: { $in: fees.map(row => row._id) } } }, { $group: { _id: '$feeId', total: { $sum: '$amount' } } }]);
  const map = new Map(paid.map(row => [String(row._id), row.total]));
  return fees.map(row => ({ fee: row, paid: map.get(String(row._id)) ?? 0, due: Math.max(0, Math.round((row.amount - (row.discount ?? 0) - (map.get(String(row._id)) ?? 0)) * 100) / 100) }));
}
export async function applyScholarship(row, schoolId, fees) {
  const list = fees ?? await models.fees.find({ schoolId, studentId: row.studentId, due: { $gte: row.from, $lte: row.to }, name: { $not: /^Fine: / } });
  let changed = 0;
  for (const { fee, due } of await balances(list)) { if (!due || fee.discountNote) continue; const discount = Math.min(due, row.type === 'Percent' ? Math.round(fee.amount * Math.min(100, row.value) / 100) : row.value); if (discount) { await models.fees.updateOne({ _id: fee._id }, { $set: { discount: (fee.discount ?? 0) + discount, discountNote: row.name } }); changed++; } }
  return changed;
}
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const methods = ['Cash', 'Bank transfer', 'Card', 'Cheque', 'JazzCash', 'Easypaisa', 'Raast', 'Online'];
export default {
  // Adds each fee line of a structure to the chosen students once.
  'fees-assign': { title: 'Fees assigned', resource: 'fees', level: 'create', async run({ schoolId, body }) {
    const plan = isId(body.structureId) && await models.feeStructures.findOne({ _id: body.structureId, schoolId }); if (!plan) fail('Choose a fee structure.', 404);
    if (!validDate(body.due) || typeof body.period !== 'string' || !body.period.trim() || body.period.length > 40) fail('Enter the month or term and a due date.');
    const only = Array.isArray(body.ids) && body.ids.length ? { _id: { $in: body.ids.every(isId) ? body.ids : fail('Choose valid students.') } } : {};
    const students = await models.students.find({ schoolId, classId: plan.classId, status: 'Active', ...only }); if (!students.length) fail('This class has no active students.');
    const names = plan.items.map(item => item.name + ' · ' + body.period.trim()); const have = new Set((await models.fees.find({ schoolId, studentId: { $in: students.map(row => row._id) }, name: { $in: names } })).map(row => row.studentId + '|' + row.name));
    const rows = students.flatMap(student => plan.items.map((item, index) => ({ schoolId, studentId: student._id, name: names[index], amount: item.amount * (item.quantity || 1), due: body.due, month: body.period.trim() }))).filter(row => row.amount > 0 && !have.has(row.studentId + '|' + row.name));
    const saved = rows.length ? await models.fees.insertMany(rows) : [];
    for (const award of await models.scholarships.find({ schoolId, status: 'Approved', from: { $lte: body.due }, to: { $gte: body.due } })) { const mine = saved.filter(row => row.studentId.equals(award.studentId)); if (mine.length) await applyScholarship(award, schoolId, await models.fees.find({ _id: { $in: mine.map(row => row._id) } })); }
    return { added: saved.length, students: students.length, skipped: students.length * plan.items.length - rows.length };
  } },
  // Takes one amount and pays the oldest fees first, or only the chosen ones.
  collect: { title: 'Fee collected', resource: 'payments', level: 'create', async run({ schoolId, body, user }) {
    const { studentId, amount, method, date = today(), reference = '' } = body; if (!isId(studentId) || typeof amount !== 'number' || !(amount > 0) || !methods.includes(method) || !validDate(date) || date > today() || typeof reference !== 'string' || reference.length > 200) fail('Enter an amount, method and date.');
    const picked = Array.isArray(body.feeIds) && body.feeIds.length ? { _id: { $in: body.feeIds.every(isId) ? body.feeIds : fail('Choose valid fees.') } } : {};
    const open = (await balances(await models.fees.find({ schoolId, studentId, ...picked }).sort({ due: 1, createdAt: 1 }))).filter(row => row.due > 0); const total = open.reduce((t, row) => t + row.due, 0);
    if (!open.length) fail('Nothing is due for this student.', 409); if (amount > total + .001) fail('The amount is more than the ' + total.toLocaleString() + ' that is due.');
    let left = amount; const rows = []; for (const row of open) { if (left <= 0) break; const part = Math.min(left, row.due); left = Math.round((left - part) * 100) / 100; rows.push({ schoolId, feeId: row.fee._id, amount: part, date, method, reference: reference.trim(), receivedBy: user.name, notes: '' }); }
    const saved = await models.payments.insertMany(rows); return { payments: saved.map(row => row._id), left: Math.round((total - amount) * 100) / 100 };
  } },
  // Adds late fees by the active rule. A fee is charged once for each rule.
  'late-fees': { title: 'Late fees', resource: 'fines', level: 'create', async run({ schoolId }) {
    const rules = await models.feeRules.find({ schoolId, status: 'Active' }); if (!rules.length) fail('Add an active fee rule first.');
    const now = today(); let added = 0; const overdue = (await balances(await models.fees.find({ schoolId, due: { $lt: now }, name: { $not: /^Fine: / } }))).filter(row => row.due > 0);
    for (const rule of rules) for (const { fee, due } of overdue) { const days = Math.round((Date.parse(now) - Date.parse(fee.due)) / 864e5); if (days <= rule.after) continue; const mark = 'Rule ' + rule._id + ' fee ' + fee._id; if (await models.fines.exists({ schoolId, notes: mark })) continue;
      const amount = Math.min(rule.limit || Infinity, rule.kind === 'Per day' ? rule.amount * (days - rule.after) : rule.kind === 'Percent of fee' ? Math.round(due * rule.amount / 100) : rule.amount); if (!(amount > 0)) continue; await chargeFine({ schoolId, name: 'Late fee for ' + fee.name, studentId: fee.studentId, amount, date: now, type: 'Late fee', status: 'Charged', notes: mark }); added++; }
    return { added };
  } },
  // Links deposits to fee payments with the same amount and reference.
  'bank-match': { title: 'Bank matching', resource: 'bankTransactions', level: 'edit', async run({ schoolId }) {
    let matched = 0; for (const row of await models.bankTransactions.find({ schoolId, status: 'Unmatched', type: 'Deposit', reference: { $nin: ['', null] } })) { const total = await models.payments.aggregate([{ $match: { schoolId: row.schoolId ?? null, reference: row.reference } }, { $group: { _id: null, total: { $sum: '$amount' } } }]); if (total[0]?.total === row.amount) { await models.bankTransactions.updateOne({ _id: row._id }, { $set: { status: 'Reconciled', notes: 'Matched with payment ' + row.reference } }); matched++; } }
    return { matched };
  } },
};
export async function chargeFine(fields) {
  const fee = await models.fees.create({ schoolId: fields.schoolId, studentId: fields.studentId, name: ('Fine: ' + fields.name).slice(0, 200), amount: fields.amount, due: fields.date });
  return models.fines.create({ ...fields, name: fields.name.slice(0, 200), feeId: fee._id });
}
export const financeEffects = {
  before: {
    async payments({ record, existing }) { const fee = await models.fees.findById(record.feeId); if (!fee || (existing && existing.amount >= record.amount && String(existing.feeId) === String(record.feeId))) return; const [{ due }] = await balances([fee]); if (record.amount > due + (existing && String(existing.feeId) === String(record.feeId) ? existing.amount : 0) + .001) fail('Only ' + due.toLocaleString() + ' is due on this fee.'); },
    fees({ record }) { if ((record.discount ?? 0) > record.amount) fail('The discount is more than the fee.'); },
    invoices({ record }) { if (record.items?.length) return { amount: Math.max(0, record.items.reduce((t, item) => t + item.amount * (item.quantity ?? 1), 0) - (record.discount ?? 0) + (record.tax ?? 0)) }; },
    feeStructures({ record }) { return { total: record.items.reduce((t, item) => t + item.amount * (item.quantity ?? 1), 0) }; },
    fines({ record, existing }) { if (existing && existing.amount !== record.amount) fail('Waive this fine and add a new one to change the amount.'); if (!existing && record.feeId) fail('Leave “Added to fees as” empty. It is filled in for you.'); },
    scholarships({ record }) { if (record.to < record.from) fail('The end date must follow the start date.'); if (record.type === 'Percent' && record.value > 100) fail('A percent cannot be more than 100.'); },
    async onlinePayments({ record, existing }) { const fee = await models.fees.findById(record.feeId); if (!fee || String(fee.studentId) !== String(record.studentId)) fail('Choose a fee of this student.'); if (!(record.amount > 0)) fail('Enter the amount paid.'); if (existing?.status === 'Verified') fail('A verified payment cannot be changed.', 409); if (record.status === 'Verified') { const [{ due }] = await balances([fee]); if (record.amount > due + .001) fail('Only ' + due.toLocaleString() + ' is due on this fee.', 409); if (await models.payments.exists({ schoolId: fee.schoolId ?? null, reference: record.reference, method: { $in: [record.method, 'Online'] } })) fail('This transaction number is already recorded.', 409); } },
    async invoicePayments({ record, existing }) { if (existing) fail('Cancel this payment and add a new one.', 409); const invoice = await models.invoices.findById(record.invoiceId); if (invoice.status !== 'Issued') fail('Payments are taken on an issued invoice.', 409); if (!(record.amount > 0)) fail('Enter the amount paid.'); const got = (await models.invoicePayments.find({ invoiceId: invoice._id })).reduce((t, row) => t + row.amount, 0); if (record.amount > invoice.amount - got + .001) fail('Only ' + Math.max(0, invoice.amount - got).toLocaleString() + ' is due on this invoice.'); },
    async refunds({ record, existing }) { const payment = await models.payments.findById(record.paymentId); const others = await models.refunds.find({ paymentId: record.paymentId, status: { $ne: 'Rejected' }, ...(existing ? { _id: { $ne: existing._id } } : {}) }); if (record.amount + others.reduce((t, row) => t + row.amount, 0) > payment.amount) fail('A refund cannot be more than the payment.'); },
  },
  after: {
    async invoicePayments({ record }) { const invoice = await models.invoices.findById(record.invoiceId); const got = (await models.invoicePayments.find({ invoiceId: invoice._id })).reduce((t, row) => t + row.amount, 0); if (got >= invoice.amount - .001) await models.invoices.updateOne({ _id: invoice._id, status: 'Issued' }, { $set: { status: 'Paid' } }); },
    async fines({ record, existing, schoolId }) {
      if (!existing) { const fee = await models.fees.create({ schoolId, studentId: record.studentId, name: ('Fine: ' + record.name).slice(0, 200), amount: record.amount, due: record.date }); await models.fines.updateOne({ _id: record._id }, { $set: { feeId: fee._id } }); record.feeId = fee._id; }
      if (record.status === 'Waived' && existing?.status !== 'Waived' && record.feeId) { const fee = await models.fees.findById(record.feeId); if (fee) { const [{ due }] = await balances([fee]); await models.fees.updateOne({ _id: fee._id }, { $set: { discount: (fee.discount ?? 0) + due, discountNote: 'Fine waived' } }); } }
    },
    async scholarships({ record, existing, schoolId }) { if (record.status === 'Approved' && existing?.status !== 'Approved') await applyScholarship(record, schoolId); },
    async onlinePayments({ record, existing, schoolId, user }) { if (record.status === 'Verified' && existing?.status !== 'Verified') await models.payments.create({ schoolId, feeId: record.feeId, amount: record.amount, date: record.date, method: record.method, reference: record.reference, receivedBy: user.name, notes: 'Paid online by ' + record.name }); },
  },
};
