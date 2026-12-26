// What one change causes elsewhere. `before` throws to refuse a change; `after` runs once it is saved.
import net from 'node:net';
import { models } from './db.js';
import { Setting } from './platform.js';
import { clientIp, refreshLive } from './system.js';
import { fail, today } from './records.js';
import { accountsFor } from './actions/communication.js';
import { recordActivity } from './workspace.js';
import { campusEffects } from './actions/campus.js';
import { reportEffects } from './actions/reports.js';
import { financeEffects } from './actions/finance.js';
const daysOf = (from, to) => { const out = []; for (let at = Date.parse(from); at <= Date.parse(to) && out.length < 120; at += 864e5) out.push(new Date(at).toISOString().slice(0, 10)); return out; };

export const before = {
  sitePages({ record }) { if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(record.slug) || ['blog', 'contact', 'apply'].includes(record.slug)) fail('Use a simple address such as about-us.'); },
  academicYears({ record }) { if (record.end <= record.start) fail('The end date must follow the start date.'); },
  bannedIps({ record, req, existing }) { if (existing) fail('Remove this address and add the new one.', 409); if (!net.isIP(record.name)) fail('Enter a valid IP address.'); if (record.name === clientIp(req)) fail('This is your own address. Banning it would lock you out.', 409); },
  webhooks({ record }) { if (!/^https:\/\//i.test(record.url)) fail('Use an https address.'); },
  async eventEntries({ record, existing }) { if (record.status === 'Cancelled') return; const event = await models.schoolEvents.findById(record.eventId); if (!event || ['Cancelled', 'Completed'].includes(event.status) || (!existing && event.register !== 'Open')) fail('Registration for this event is closed.', 409); if (event.seats && existing?.status !== 'Registered' && existing?.status !== 'Attended' && await models.eventEntries.countDocuments({ eventId: event._id, status: { $ne: 'Cancelled' } }) >= event.seats) fail('All ' + event.seats + ' seats are taken.', 409); },
  taxRates({ record }) { if (record.percent > 100) fail('A rate cannot be more than 100.'); },
  feeRules({ record }) { if (record.kind === 'Percent of fee' && record.amount > 100) fail('A percent cannot be more than 100.'); },
  ...financeEffects.before,
  ...campusEffects.before,
  ...reportEffects.before,
  payroll({ record }) {
    record.net = Math.max(0, (record.basic ?? 0) + (record.allowances ?? 0) + (record.bonus ?? 0) - (record.deductions ?? 0) - (record.absent ?? 0));
    return { net: record.net, ...(record.status === 'Paid' && !record.paidOn ? { paidOn: today() } : {}) };
  },
  staffLeaves({ record }) { if (record.to < record.date) fail('The end date must follow the start date.'); },
};
const tell = async (query, text, kind) => { const accounts = await accountsFor(query); for (const account of accounts) await recordActivity(account._id, text.slice(0, 500), kind); return accounts.length; };
export const after = {
  async announcements({ record, existing, schoolId }) { if ((record.status ?? 'Published') === 'Published' && record.date <= today() && (!existing || existing.status === 'Draft')) await tell({ audience: record.audience || 'Everyone', schoolId }, record.name + ': ' + (record.body ?? ''), 'Notice'); },
  async healthAlerts({ record, existing, schoolId }) { if (record.status === 'Active' && existing?.status !== 'Active' && record.date <= today()) await tell({ audience: record.for || 'Everyone', schoolId }, 'Health alert, ' + record.name + ': ' + record.advice, 'Alert'); },
  async sickRoom({ record, existing, schoolId }) { if (!existing || existing.status !== record.status) { const student = await models.students.findById(record.studentId).select('name'); const told = await tell({ studentIds: [record.studentId], schoolId }, (student?.name ?? 'Your child') + (record.status === 'In care' ? ' is in the school sick room: ' + record.complaint + (record.treatment ? '. Treatment: ' + record.treatment : '') : record.status === 'Sent home' ? ' is being sent home from the sick room.' : ' is feeling better and is back in class.'), 'Alert'); if (told && record.told !== 'Yes') { await models.sickRoom.updateOne({ _id: record._id }, { $set: { told: 'Yes' } }); record.told = 'Yes'; } } },
  async academicYears({ record, schoolId }) { if (record.current !== 'Yes') return; await models.academicYears.updateMany({ schoolId, _id: { $ne: record._id } }, { $set: { current: 'No' } }); await Setting.updateOne({ schoolId, key: 'academic-year' }, { $set: { value: { name: record.name } } }, { upsert: true }); },
  bannedIps: refreshLive,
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
export const removed = { async invoicePayments(record) { await models.invoices.updateOne({ _id: record.invoiceId, status: 'Paid' }, { $set: { status: 'Issued' } }); }, ...campusEffects.removed, bannedIps: refreshLive };
