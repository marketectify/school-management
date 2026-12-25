import mongoose from 'mongoose';
import { models } from '../db.js';
import { catalog } from '../../catalog.js';
import { sampleOrder, sampleRecord } from '../../modules/sample.js';
import { fail, today } from '../records.js';

const Batch = mongoose.model('SampleBatch', new mongoose.Schema({ schoolId: { type: mongoose.Schema.Types.ObjectId, default: null }, key: String, ids: [mongoose.Schema.Types.ObjectId] }), 'sample_batches');
export default {
  // Fills only modules that are empty, and remembers exactly what it added.
  'sample-load': { title: 'Sample data', resource: 'settings', level: 'edit', async run({ schoolId, user }) {
    if (user.access) fail('Only a full administrator can load sample data.', 403);
    const refs = {}; let added = 0;
    for (const key of sampleOrder(catalog)) {
      const existing = await models[key].find({ schoolId }).sort({ createdAt: 1 }).limit(6).select('_id').lean();
      refs[key] = existing.map(row => row._id);
      const definition = catalog[key];
      if (existing.length || !definition.lean || definition.personal || definition.system || definition.noSample) continue;
      if (definition.fields.some(field => field.type === 'ref' && !field.optional && !refs[field.options[0]]?.length)) continue;
      const rows = Array.from({ length: Math.max(3, Math.min(6, definition.samples?.length ?? 3)) }, (_, index) => ({ ...sampleRecord(definition, index, refs, today()), schoolId }));
      const saved = await models[key].insertMany(rows, { ordered: false }).catch(error => { console.error('Sample ' + key + ': ' + error.name); return []; });
      if (!saved.length) continue;
      refs[key] = saved.map(row => row._id); added += saved.length;
      await Batch.create({ schoolId, key, ids: refs[key] });
    }
    return { added };
  } },
  'sample-remove': { title: 'Sample data removal', resource: 'settings', level: 'edit', async run({ schoolId, user }) {
    if (user.access) fail('Only a full administrator can remove sample data.', 403);
    let removed = 0;
    for (const batch of await Batch.find({ schoolId })) {
      if (models[batch.key]) removed += (await models[batch.key].deleteMany({ _id: { $in: batch.ids }, schoolId })).deletedCount;
      await batch.deleteOne();
    }
    return { removed };
  } },
};
