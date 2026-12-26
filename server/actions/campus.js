import mongoose from 'mongoose';
import { models } from '../db.js';
import { fail, today } from '../records.js';
import { chargeFine } from './finance.js';
import { settingsForms } from '../../modules/index.js';

const setting = async (schoolId, key) => ({ ...settingsForms[key].defaults, ...((await mongoose.model('SchoolSetting').findOne({ schoolId, key }).lean())?.value ?? {}) });
const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: process.env.SCHOOL_TIMEZONE || 'Asia/Karachi' });
const start = (record, existing, status) => record.status === status && existing?.status !== status;
const booksOut = async bookId => await models.loans.countDocuments({ bookId, status: 'Issued' }) + await models.teacherLoans.countDocuments({ bookId, status: 'Issued' });
export default {
  'renew-loan': { title: 'Library', resource: 'loans', level: 'edit', async run({ schoolId, body }) { const loan = mongoose.isObjectIdOrHexString(body.id) && await models.loans.findOne({ _id: body.id, schoolId }); if (!loan || loan.status !== 'Issued') fail('This book is not with the student.', 409); const rules = await setting(schoolId, 'library-settings'); if ((loan.renewed ?? 0) >= (rules.renewals ?? 2)) fail('This book was already renewed ' + loan.renewed + ' times.', 409); if (await models.loans.exists({ schoolId, bookId: loan.bookId, status: 'Reserved' })) { const book = await models.library.findById(loan.bookId); if (await booksOut(loan.bookId) >= book.copies) fail('Another student is waiting for this book.', 409); } const from = loan.due > today() ? loan.due : today(), due = new Date(Date.parse(from) + (rules.days || 14) * 864e5).toISOString().slice(0, 10); await models.loans.updateOne({ _id: loan._id, status: 'Issued' }, { $set: { due }, $inc: { renewed: 1 } }); return { due }; } },
  // Adds the monthly transport or hostel fee for everyone who uses it, once for each month.
  'campus-fees': { title: 'Campus fees', resource: 'fees', level: 'create', async run({ schoolId, body }) {
    const { kind, period, due } = body; if (!['transport', 'hostel'].includes(kind) || typeof period !== 'string' || !period.trim() || period.length > 40 || !/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(Date.parse(due))) fail('Enter the month and a due date.');
    const list = kind === 'transport' ? await models.studentTransport.find({ schoolId, status: { $ne: 'Stopped' } }).lean() : await models.roomAllocations.find({ schoolId, status: 'Active' }).lean();
    const parents = new Map((await models[kind === 'transport' ? 'transport' : 'hostel'].find({ schoolId }).lean()).map(row => [String(row._id), row])), types = new Map((await models.roomTypes.find({ schoolId }).lean()).map(row => [String(row._id), row])); const name = (kind === 'transport' ? 'Transport' : 'Hostel') + ' · ' + period.trim(); let added = 0, free = 0;
    for (const row of list) { const parent = parents.get(String(kind === 'transport' ? row.routeId : row.roomId)); const amount = row.fee ?? (kind === 'transport' ? parent?.fee : types.get(String(parent?.typeId))?.fee); if (!amount) { free++; continue; } const result = await models.fees.updateOne({ schoolId, studentId: row.studentId, name }, { $setOnInsert: { amount, due, month: period.trim() } }, { upsert: true }); added += result.upsertedCount; }
    return { added, free, skipped: list.length - added - free };
  } },
};
export const campusEffects = {
  before: {
    async teacherLoans({ record, existing }) { if (record.due < record.date) fail('The due date must follow the issue date.'); if (start(record, existing, 'Issued')) { const book = await models.library.findById(record.bookId); if (await booksOut(record.bookId) >= book.copies) fail('All ' + book.copies + ' copies of this book are out.', 409); } if (start(record, existing, 'Returned') && !record.returned) return { returned: today() }; },
    async loans({ record, existing, schoolId }) {
      if (start(record, existing, 'Issued')) {
        const book = await models.library.findById(record.bookId), rules = await setting(schoolId, 'library-settings'); const out = await booksOut(record.bookId); if (out >= book.copies) fail('All ' + book.copies + ' copies of this book are out.', 409);
        if (await models.loans.countDocuments({ studentId: record.studentId, status: 'Issued' }) >= rules.limit) fail('This student already has ' + rules.limit + ' books.', 409); if (await models.libraryMembers.exists({ schoolId, studentId: record.studentId, status: 'Blocked' })) fail('This library member is blocked.', 409);
      }
      if (record.due < record.date) fail('The due date must follow the issue date.');
      if ((start(record, existing, 'Returned') && existing?.status !== 'Reserved') || start(record, existing, 'Lost')) { const rules = await setting(schoolId, 'library-settings'), back = record.returned ?? today(); const late = Math.max(0, Math.round((Date.parse(back) - Date.parse(record.due)) / 864e5)); return { returned: back, fine: existing?.status === 'Lost' ? existing.fine ?? 0 : record.status === 'Lost' ? rules.lost : late * rules.fine }; }
    },
    async studentTransport({ record, existing, schoolId }) { if (record.status === 'Stopped' || (existing && String(existing.routeId) === String(record.routeId) && existing.status !== 'Stopped')) return; const run = await models.vehicleAssignments.findOne({ schoolId, routeId: record.routeId, status: 'Active' }); const vehicle = run && await models.vehicles.findById(run.vehicleId); if (vehicle && await models.studentTransport.countDocuments({ schoolId, routeId: record.routeId, status: { $ne: 'Stopped' } }) >= vehicle.seats) fail('All ' + vehicle.seats + ' seats on this route are taken.', 409); },
    async roomAllocations({ record, existing }) { if (start(record, existing, 'Active')) { if (await models.roomAllocations.exists({ studentId: record.studentId, status: 'Active' })) fail('This student already has a room.', 409); const room = await models.hostel.findById(record.roomId); if (await models.roomAllocations.countDocuments({ roomId: record.roomId, status: 'Active' }) >= room.beds) fail('All ' + room.beds + ' beds in this room are taken.', 409); } if (start(record, existing, 'Left') && !record.to) return { to: today() }; },
    hostelVisitors({ record, existing }) { if (start(record, existing, 'Left') && !record.out) return { out: clock() }; },
    staffEntries({ record, existing }) { if (start(record, existing, 'Left') && !record.out) return { out: clock() }; },
    visitors({ record, existing }) { if (start(record, existing, 'Checked in') && !record.in) return { in: clock() }; if (start(record, existing, 'Checked out') && !record.out) return { out: clock() }; },
    gatePasses({ record }) { if (record.until < record.date) fail('The end date must follow the start date.'); },
    async cafeteriaOrders({ record, existing }) { if (existing && existing.status !== 'Preparing') fail('This order is already closed.', 409); return { total: record.items.reduce((t, item) => t + item.amount * (item.quantity ?? 1), 0) }; },
    async assetAllocations({ record, existing }) { if (start(record, existing, 'Active')) { const asset = await models.assets.findById(record.assetId); if (asset.status !== 'Available') fail('This asset is ' + asset.status.toLowerCase() + '.', 409); } if (start(record, existing, 'Returned') && !record.returned) return { returned: today() }; },
    async stockMoves({ record, existing }) { if (existing) fail('A stock move cannot be edited. Delete it, or add another one.', 409); if (!(record.quantity > 0)) fail('Enter a quantity.'); const item = await models.stockItems.findById(record.itemId); if (record.type === 'Out' && record.quantity > item.quantity) fail('Only ' + item.quantity + ' in stock.', 409); },
    async players({ record, existing }) { if (record.captain === 'Yes' && await models.players.exists({ sportId: record.sportId, captain: 'Yes', ...(existing ? { _id: { $ne: existing._id } } : {}) })) fail('This team already has a captain.', 409); },
  },
  after: {
    async loans({ record, existing, schoolId }) { if (['Returned', 'Lost'].includes(record.status) && existing?.status !== record.status && existing?.status !== 'Lost' && record.fine > 0) { const book = await models.library.findById(record.bookId); await chargeFine({ schoolId, name: (record.status === 'Lost' ? 'Lost book: ' : 'Late book: ') + (book?.name ?? 'Library').slice(0, 150), studentId: record.studentId, amount: record.fine, date: today(), type: 'Library', status: 'Charged', notes: '' }); } },
    async cafeteriaOrders({ record, existing, schoolId }) { if (start(record, existing, 'Served')) for (const item of record.items) await models.cafeteriaItems.updateOne({ schoolId, name: item.name, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity } }); },
    async assetAllocations({ record, existing }) { if (start(record, existing, 'Active')) await models.assets.updateOne({ _id: record.assetId }, { $set: { status: 'Assigned' } }); if (start(record, existing, 'Returned')) await models.assets.updateOne({ _id: record.assetId }, { $set: { status: { Damaged: 'Maintenance', Lost: 'Disposed' }[record.condition] ?? 'Available' } }); },
    async assetMaintenance({ record, existing }) { if (start(record, existing, 'In progress')) await models.assets.updateOne({ _id: record.assetId }, { $set: { status: 'Maintenance' } }); if (start(record, existing, 'Completed') || (record.status === 'Cancelled' && existing?.status === 'In progress')) await models.assets.updateOne({ _id: record.assetId, status: 'Maintenance' }, { $set: { status: await models.assetAllocations.exists({ assetId: record.assetId, status: 'Active' }) ? 'Assigned' : 'Available' } }); },
    async stockMoves({ record, existing }) { if (!existing) await models.stockItems.updateOne({ _id: record.itemId }, { $inc: { quantity: record.type === 'In' ? record.quantity : -record.quantity } }); },
  },
  removed: {
    async stockMoves(record) { await models.stockItems.updateOne({ _id: record.itemId }, { $inc: { quantity: record.type === 'In' ? -record.quantity : record.quantity } }).catch(() => {}); },
    async assetAllocations(record) { if (record.status === 'Active') await models.assets.updateOne({ _id: record.assetId, status: 'Assigned' }, { $set: { status: 'Available' } }); },
    async fines(record) { if (record.feeId && !await models.payments.exists({ feeId: record.feeId })) await models.fees.deleteOne({ _id: record.feeId }); },
  },
};
