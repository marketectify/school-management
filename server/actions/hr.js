import { models } from '../db.js';
import { fail, isId, today } from '../records.js';

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const time = value => value === undefined || value === '' ? '' : /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fail('Enter a valid time.');
const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
const kinds = { students: ['attendance', 'studentId', 'students'], teachers: ['teacherAttendance', 'teacherId', 'teachers'], staff: ['staffAttendance', 'staffId', 'staff'] };
export function judge(rule, start, end) {
  if (!rule || !start) return null;
  if (end && rule.half && minutes(end) - minutes(start) < rule.half * 60) return 'Half day';
  return minutes(start) > minutes(rule.start) + rule.grace ? 'Late' : 'Present';
}
async function saveDay({ kind, date, rows, schoolId }) {
  const [collection, link, people] = kinds[kind] ?? fail('Choose who to mark.');
  if (!validDate(date) || date > today()) fail('Choose today or an earlier date.');
  if (!Array.isArray(rows) || !rows.length || rows.length > 600 || rows.some(row => !isId(row?.id) || !['Present', 'Absent', 'Late', 'Half day', 'On leave'].includes(row.status) || (row.notes ?? '').length > 400)) fail('Mark at least one person.');
  const ids = [...new Set(rows.map(row => row.id))];
  if (ids.length !== rows.length || await models[people].countDocuments({ _id: { $in: ids }, schoolId }) !== ids.length) fail('Some of these people are no longer on the list. Refresh and try again.', 409);
  await models[collection].bulkWrite(rows.map(row => { const set = { status: row.status, notes: row.notes ?? '', schoolId }, unset = {}; if (kind !== 'students') for (const key of ['in', 'out']) time(row[key]) ? set[key] = row[key] : unset[key] = 1;
    return { updateOne: { filter: { [link]: row.id, date }, update: { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) }, upsert: true } }; }), { ordered: false });
  return { saved: rows.length };
}
export default {
  'attendance-sheet': { title: 'Attendance', resource: 'attendance', level: 'create', async run({ schoolId, body, user }) {
    if (body.kind !== 'students' && (user.role !== 'admin' || (user.access && !user.access.includes(kinds[body.kind]?.[0] + '.create')))) fail('Your role does not allow this action.', 403);
    return saveDay({ ...body, schoolId });
  } },
  // Reads lines exported by a device: code, date, time. The earliest time is time in, the latest is time out.
  'device-import': { title: 'Device import', resource: 'devices', level: 'edit', async run({ schoolId, body }) {
    const device = isId(body.deviceId) && await models.devices.findOne({ _id: body.deviceId, schoolId }); if (!device) fail('Choose a device.', 404);
    if (typeof body.text !== 'string' || body.text.length > 90000) fail('Paste up to 2,000 lines.');
    const lines = body.text.split(/\r?\n/).map(line => line.trim()).filter(Boolean); const scans = new Map(); let skipped = 0;
    for (const line of lines) { const match = line.match(/^"?([^,;\t"]+)"?[,;\t]\s*"?(\d{4}-\d{2}-\d{2})"?(?:[,;\t]|\s|T)+"?(\d{1,2}:\d{2})/); if (!match || !validDate(match[2]) || match[2] > today()) { skipped++; continue; }
      const key = match[1].trim().toLowerCase() + '|' + match[2]; scans.set(key, [...(scans.get(key) ?? []), match[3].padStart(5, '0')]); }
    if (!scans.size) fail('No usable lines found. Each line needs a code, a date like 2026-01-31 and a time like 08:05.');
    const people = {}; for (const kind of Object.keys(kinds)) for (const row of await models[kinds[kind][2]].find({ schoolId }).select('admission email phone machine').lean()) for (const code of [row.machine, row.admission, row.email, row.phone]) if (code) people[code.toLowerCase()] ??= { kind, id: String(row._id) };
    const rules = await models.shifts.find({ schoolId, status: 'Active' }).lean(); const groups = new Map(); const unknown = new Set(); let kept = 0;
    for (const [key, times] of scans) { const [code, date] = key.split('|'), person = people[code]; if (!person) { unknown.add(code); continue; } 
      // A machine that sends each scan as it happens adds to what the day already holds.
      const [collection, link] = kinds[person.kind], known = await models[collection].findOne({ [link]: person.id, date }).lean(); if (known && person.kind === 'students') { kept++; continue; } if (known) for (const value of [known.in, known.out]) if (value) times.push(value); times.sort(); const start = times[0], end = times.length > 1 && times.at(-1) !== start ? times.at(-1) : '';
      const rule = rules.find(row => row.for === { teachers: 'Teachers', staff: 'Staff' }[person.kind]) ?? rules.find(row => row.for === 'Everyone'); const group = person.kind + '|' + date;
      groups.set(group, [...(groups.get(group) ?? []), { id: person.id, status: judge(rule, start, end) ?? 'Present', in: start, out: end, notes: 'From ' + device.name }]); }
    let saved = kept; for (const [group, rows] of groups) { const [kind, date] = group.split('|'); saved += (await saveDay({ kind, date, rows: [...new Map(rows.map(row => [row.id, row])).values()], schoolId })).saved; }
    await models.devices.updateOne({ _id: device._id }, { $set: { lastSync: new Date().toISOString().slice(0, 16).replace('T', ' ') } });
    return { saved, skipped, unknown: [...unknown].slice(0, 20) };
  } },
  // One draft slip per person for the month. Running it again never doubles a slip.
  'payroll-run': { title: 'Payroll', resource: 'payroll', level: 'create', async run({ schoolId, body }) {
    const { month, structureId, group, cut = 'Yes' } = body; if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail('Choose a month.'); if (!['teachers', 'staff'].includes(group)) fail('Choose teachers or staff.');
    const plans = new Map((await models.salaryStructures.find({ schoolId })).map(row => [String(row._id), row])), common = structureId ? plans.get(String(structureId)) ?? fail('Choose a salary structure.', 404) : null;
    const [collection, link] = kinds[group]; const picked = Array.isArray(body.ids) && body.ids.length ? { _id: { $in: body.ids.every(isId) ? body.ids : fail('Choose valid people.') } } : {};
    const people = await models[group].find({ schoolId, status: { $ne: 'Inactive' }, ...picked }); const done = new Set((await models.payroll.find({ schoolId, month, status: { $ne: 'Cancelled' } })).map(row => String(row[link] ?? '')));
    const unpaid = await models[collection].find({ schoolId, date: { $regex: '^' + month }, status: { $in: ['Absent', 'Half day'] } });
    const own = row => plans.get(String(row.salaryId ?? '')) ?? common; const waiting = people.filter(row => !done.has(String(row._id))); if (waiting.length && !waiting.some(own)) fail('Choose a salary structure here, or on each person.');
    const rows = waiting.filter(own).map(row => { const plan = own(row), allowances = (plan.housing ?? 0) + (plan.medical ?? 0) + (plan.transport ?? 0), deductions = (plan.tax ?? 0) + (plan.fund ?? 0) + (plan.other ?? 0); const days = unpaid.filter(item => String(item[link]) === String(row._id)).reduce((t, item) => t + (item.status === 'Absent' ? 1 : .5), 0); const absent = cut === 'No' ? 0 : Math.round(plan.basic / 30 * days);
      return { schoolId, name: row.name, [link]: row._id, month, basic: plan.basic, allowances, bonus: 0, deductions, absent, net: Math.max(0, plan.basic + allowances - deductions - absent), status: 'Draft', notes: plan.name + (days ? ' · ' + days + ' days absent' : '') }; });
    if (rows.length) await models.payroll.insertMany(rows); return { added: rows.length, skipped: people.length - rows.length };
  } },
  'my-leave': { title: 'Leave request', resource: 'staffLeaves', level: 'create', teacher: true, async run({ schoolId, user, body }) {
    const teacher = await models.teachers.findOne({ schoolId, email: user.email }); if (!teacher) fail('Your teacher record was not found.', 404);
    if (!validDate(body.date) || !validDate(body.to) || body.to < body.date || typeof body.reason !== 'string' || !body.reason.trim() || body.reason.length > 1000) fail('Enter dates and a reason.');
    if (await models.staffLeaves.exists({ schoolId, teacherId: teacher._id, status: { $in: ['Pending', 'Approved', 'Forwarded'] }, date: { $lte: body.to }, to: { $gte: body.date } })) fail('You already have leave for these dates.', 409);
    return models.staffLeaves.create({ schoolId, name: teacher.name, teacherId: teacher._id, date: body.date, to: body.to, reason: body.reason.trim(), status: 'Pending', ...(isId(body.policyId) ? { policyId: body.policyId } : {}) });
  } },
};
