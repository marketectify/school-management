import express from 'express';
import mongoose from 'mongoose';
import { models } from './db.js';
import { catalog } from '../catalog.js';
import { allowed } from '../administration.js';
import { settingsForms } from '../modules/index.js';
import { fail, isId, readFields } from './records.js';
import { actions } from './actions/index.js';
import { recordActivity } from './workspace.js';
import { announce, refreshLive } from './system.js';

const objectId = mongoose.Schema.Types.ObjectId;
export const Setting = mongoose.model('SchoolSetting', new mongoose.Schema({
  schoolId: { type: objectId, default: null }, key: { type: String, required: true, maxlength: 60 },
  value: { type: mongoose.Schema.Types.Mixed, default: {} }, by: { type: String, maxlength: 120 },
}, { timestamps: true, minimize: false }).index({ schoolId: 1, key: 1 }, { unique: true }), 'school_settings');
export const Attachment = mongoose.model('Attachment', new mongoose.Schema({
  schoolId: { type: objectId, default: null }, collectionKey: { type: String, required: true }, name: { type: String, required: true, maxlength: 120 },
  type: { type: String, required: true }, owner: { type: objectId, required: true }, bytes: { type: Buffer, required: true, select: false },
}, { timestamps: true }), 'record_attachments');

export async function settingValue(schoolId, key) {
  const row = await Setting.findOne({ schoolId: schoolId ?? null, key }).lean();
  return { ...(settingsForms[key]?.defaults ?? {}), ...(row?.value ?? {}) };
}
const fileTypes = { 'application/pdf': '%PDF-', 'image/jpeg': '\xff\xd8\xff', 'image/png': '\x89PNG', 'image/webp': 'RIFF' };

export function platformRoutes(scopedRecords) {
  const router = express.Router();
  router.get('/settings', async (req, res) => {
    const rows = await Setting.find({ schoolId: req.schoolId ?? null }).lean();
    const saved = Object.fromEntries(rows.map(row => [row.key, row]));
    const full = req.user.role === 'admin' && allowed(req.user, 'settings');
    res.json(Object.fromEntries(Object.entries(settingsForms).filter(([, form]) => form.open || full)
      .map(([key, form]) => [key, { ...(form.defaults ?? {}), ...(saved[key]?.value ?? {}) }])));
  });
  router.put('/settings/:key', async (req, res) => {
    const form = Object.hasOwn(settingsForms, req.params.key) && settingsForms[req.params.key];
    if (!form) fail('Settings page not found.', 404);
    if (req.user.role !== 'admin' || !allowed(req.user, 'settings', 'edit')) fail('Your role does not allow this action.', 403);
    const { set } = await readFields(form, req.body, { schoolId: req.schoolId ?? null });
    await Setting.updateOne({ schoolId: req.schoolId ?? null, key: req.params.key }, { $set: { value: set, by: req.user.name } }, { upsert: true });
    await recordActivity(req.user._id, 'Settings changed: ' + form.title).catch(() => {});
    await refreshLive();
    res.json(set);
  });
  router.post('/actions/:name', async (req, res) => {
    const action = Object.hasOwn(actions, req.params.name) && actions[req.params.name];
    if (!action) fail('Action not found.', 404);
    const may = (resource, level) => allowed(req.user, resource, level) &&
      (req.user.role === 'admin' || (req.user.role === 'teacher' && (action.teacher || catalog[resource]?.teacher === 'write' || catalog[resource]?.teacherWrite)));
    if (!(action.family && ['student', 'parent'].includes(req.user.role)) &&
      (!may(action.resource, action.level) || (action.needs ?? []).some(need => !allowed(req.user, ...need.split('.'))))) fail('Your role does not allow this action.', 403);
    const result = await action.run({ user: req.user, schoolId: req.schoolId ?? null, body: req.body ?? {}, scope: key => scopedRecords(req, key) });
    await recordActivity(req.user._id, (action.title ?? req.params.name) + ' completed').catch(() => {});
    const event = { enrol: 'Student added', collect: 'Payment received', 'attendance-sheet': 'Attendance saved' }[req.params.name];
    if (event) announce(event, req.schoolId ?? null, req.params.name === 'attendance-sheet' ? { kind: req.body.kind, date: req.body.date, saved: result.saved } : result).catch(() => {});
    res.json(result ?? {});
  });
  router.post('/attachments', async (req, res) => {
    const { collection, name, type, content } = req.body ?? {};
    const definition = typeof collection === 'string' && Object.hasOwn(catalog, collection) && catalog[collection];
    if (!definition || !definition.fields.some(field => field.type === 'file')) fail('Files cannot be added here.');
    if (!allowed(req.user, collection, 'create') || !(req.user.role === 'admin' || (req.user.role === 'teacher' && (definition.teacher === 'write' || definition.teacherWrite)) || (['student', 'parent'].includes(req.user.role) && definition.familyWrite))) fail('Your role does not allow this action.', 403);
    if (typeof name !== 'string' || !name.trim() || name.length > 120 || /[\\/|\x00-\x1f\x7f]/.test(name) || !Object.hasOwn(fileTypes, type) ||
      typeof content !== 'string' || content.length > 2796204 || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) fail('Choose a PDF or image up to 2 MB.');
    const bytes = Buffer.from(content, 'base64');
    if (bytes.length > 2097152 || !bytes.subarray(0, 8).toString('latin1').startsWith(fileTypes[type])) fail('Choose a PDF or image up to 2 MB.');
    const file = await Attachment.create({ schoolId: req.schoolId ?? null, collectionKey: collection, name: name.trim(), type, bytes, owner: req.user._id });
    res.status(201).json({ value: file.id + '|' + file.name });
  });
  router.get('/attachments/:id', async (req, res) => {
    const file = isId(req.params.id) && await Attachment.findOne({ _id: req.params.id, schoolId: req.schoolId ?? null }).select('+bytes');
    if (!file || !Object.hasOwn(catalog, file.collectionKey)) fail('File not found.', 404);
    // A file is readable only by someone who can read the record it belongs to.
    const scope = await scopedRecords(req, file.collectionKey);
    const keys = catalog[file.collectionKey].fields.filter(field => field.type === 'file').map(field => field.key);
    const linked = scope && await models[file.collectionKey].exists({ $and: [scope, { $or: keys.map(key => ({ [key]: file.id + '|' + file.name })) }] });
    if (!linked && !file.owner.equals(req.user._id)) fail('File not found.', 404);
    res.attachment(file.name).type(file.type).send(file.bytes);
  });
  return router;
}
