import assert from 'node:assert/strict';
import { sections } from '../client/sidebar-menu.js';
import { screens, settingsForms } from '../modules/index.js';
import { catalog } from '../catalog.js';
const known = ['dashboard', 'messages', 'email', 'contacts', 'profile', 'accounts', 'roles', 'deletion-requests', 'activity']; let count = 0; const missing = [];
const walk = (list, path) => { for (const [name, to] of list) { if (Array.isArray(to)) { walk(to, path + ' / ' + name); continue; } count++; const key = String(to ?? '').split('~')[0].replace(/\+$/, ''); if (!(to && (/^[!#]/.test(key) || key.startsWith('preview-') || known.includes(key) || catalog[key] || (key.startsWith('s/') && screens[key.slice(2)]) || (key.startsWith('set/') && settingsForms[key.slice(4)])))) missing.push(path + ' / ' + name); } };
for (const [name, list] of sections) walk(list, name);
assert.deepEqual(missing, []); console.log('Menu: ' + count + ' items, every one opens a page. 1 checks passed');
