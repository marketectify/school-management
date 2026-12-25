// What one change causes elsewhere. `before` throws to refuse a change; `after` runs once it is saved.
import { models } from './db.js';
import { fail, today } from './records.js';
import { campusEffects } from './actions/campus.js';
import { reportEffects } from './actions/reports.js';
import { financeEffects } from './actions/finance.js';
const daysOf = (from, to) => { const out = []; for (let at = Date.parse(from); at <= Date.parse(to) && out.length < 120; at += 864e5) out.push(new Date(at).toISOString().slice(0, 10)); return out; };

export const before = {
  ...financeEffects.before,
  ...campusEffects.before,
  ...reportEffects.before,
  payroll({ record }) {
    record.net = Math.max(0, (record.basic ?? 0) + (record.allowances ?? 0) + (record.bonus ?? 0) - (record.deductions ?? 0) - (record.absent ?? 0));
    return { net: record.net, ...(record.status === 'Paid' && !record.paidOn ? { paidOn: today() } : {}) };
  },
  staffLeaves({ record }) { if (record.to < record.date) fail('The end date must follow the start date.'); },
};
export const after = {
  ...financeEffects.after,
  ...campusEffects.after,
  ...reportEffects.after,
  // Approved leave appears in attendance, without replacing a day already marked.
  async staffLeaves({ record, existing, schoolId }) {
    if (record.status !== 'Approved' || existing?.status === 'Approved') return;
    const [model, link] = record.teacherId ? ['teacherAttendance', 'teacherId'] : ['staffAttendance', 'staffId']; if (!record[link]) return;
    for (const date of daysOf(record.date, record.to)) await models[model].updateOne({ [link]: record[link], date }, { $setOnInsert: { schoolId, status: 'On leave', notes: 'Approved leave' } }, { upsert: true });
  },
};
export const removed = { ...campusEffects.removed };
