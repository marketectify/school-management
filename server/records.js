import mongoose from 'mongoose';
import { models } from './db.js';
import { isOptional } from '../modules/index.js';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
export { fail };
export const isId = value => mongoose.isObjectIdOrHexString(value);
const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const imagePattern = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

function check({ type, options }, value) {
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (type === 'items') return Array.isArray(value) && value.length <= 60 && value.every(row => row && typeof row.name === 'string' && row.name.trim() &&
    row.name.length <= 200 && [row.quantity ?? 1, row.amount ?? 0].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0));
  if (typeof value !== 'string' || value.length > (type === 'image' ? 24000 : type === 'textarea' ? 4000 : 200)) return false;
  if (type === 'date') return isDate(value);
  if (type === 'time') return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (type === 'url') return /^https?:\/\/\S+$/i.test(value);
  if (type === 'image') return imagePattern.test(value);
  if (type === 'select') return options.includes(value);
  if (type === 'ref') return isId(value);
  return true;
}
const clean = (type, value) => type === 'items' ? value.map(row => ({ name: row.name.trim(), quantity: row.quantity ?? 1, amount: row.amount ?? 0 }))
  : typeof value === 'string' ? value.trim() : value;

// Returns { set, unset }. A field that is not sent is left alone on an update; an empty optional field is cleared.
export async function readFields(definition, body, { schoolId = null, partial = false } = {}) {
  const set = {}, unset = {};
  for (const field of definition.fields) {
    const { key, label, type, options } = field;
    const optional = isOptional(field);
    let value = body?.[key];
    if (value === undefined && !partial) value = { gender: 'Unspecified', category: 'Other' }[key];
    if (value === undefined || value === null) {
      if (partial || optional) { if (value === null && optional) unset[key] = 1; continue; }
      fail('Enter a valid value for ' + label + '.');
    }
    if (optional && (value === '' || (Array.isArray(value) && !value.length))) { unset[key] = 1; continue; }
    if (optional && type === 'select' && !options.includes(value) && ['Unspecified', 'Other'].includes(value) && body?.[key] === undefined) continue;
    if (!check(field, value) || (typeof value === 'string' && !value.trim())) fail('Enter a valid value for ' + label + '.');
    if (type === 'ref' && !await models[options[0]].exists({ _id: value, schoolId })) fail('Choose a valid ' + label.toLowerCase() + '.');
    set[key] = clean(type, value);
  }
  if (body?.custom !== undefined) {
    const entries = body.custom && typeof body.custom === 'object' && !Array.isArray(body.custom) ? Object.entries(body.custom) : fail('Enter valid custom fields.');
    if (entries.length > 40 || entries.some(([key, value]) => !/^[\w -]{1,60}$/.test(key) || typeof value !== 'string' || value.length > 500)) fail('Enter valid custom fields.');
    set.custom = Object.fromEntries(entries);
  }
  return { set, unset };
}
export const updateOf = ({ set, unset }) => ({ ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) });
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: process.env.SCHOOL_TIMEZONE || 'Asia/Karachi' });
