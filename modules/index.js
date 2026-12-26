import { f } from './dsl.js';
import people from './people.js';
import settings from './settings.js';
import academic from './academic.js';
import hr from './hr.js';
import finance from './finance.js';
import campus from './campus.js';
import communication from './communication.js';
import reports from './reports.js';
import admin from './admin.js';
import pages from './pages.js';
export const packs = [settings, people, academic, hr, finance, campus, communication, reports, admin, pages];

export const screens = Object.assign({}, ...packs.map(pack => pack.screens));
export const settingsForms = Object.assign({}, ...packs.map(pack => pack.settings ?? {}));
// Adds each pack to the shared catalog. Fields added to an existing module are always optional, so earlier records stay valid.
export function applyPacks(catalog) {
  for (const pack of packs) {
    Object.assign(catalog, pack.collections);
    for (const [key, fields] of Object.entries(pack.extend ?? {})) {
      const known = new Set(catalog[key].fields.map(field => field.key));
      catalog[key].fields.push(...f(fields).filter(field => !known.has(field.key)).map(field => ({ ...field, optional: true })));
    }
    for (const [key, values] of Object.entries(pack.statuses ?? {})) {
      const status = catalog[key].fields.find(field => field.key === 'status');
      status.options = [...new Set([...status.options, ...values])];
    }
    for (const [key, name, values] of pack.choices ?? []) {
      const field = catalog[key].fields.find(item => item.key === name);
      field.options = [...new Set([...field.options, ...values])];
    }
    for (const [key, flow] of Object.entries(pack.flows ?? {})) catalog[key].flow = flow;
  }
  return catalog;
}
// Lists that can be filled from an Excel or CSV file.
export const importable = ['students', 'teachers', 'staff', 'guardians', 'classes', 'subjects', 'holidays', 'library', 'stockItems', 'alumni'];
// Only administrators see these; everyone else receives the record without them.
export const privateFields = { teachers: ['salaryId', 'bank', 'routeId', 'address', 'dob'], staff: ['salaryId', 'bank', 'routeId', 'address', 'dob'] };
export const isOptional = field => field.optional || ['notes', 'reference'].includes(field.key);
