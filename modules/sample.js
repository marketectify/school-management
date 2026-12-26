// Builds believable example records for any module, used by "Load sample data" and by the tests.
const people = ['Ayesha Siddiqui', 'Hassan Raza', 'Maryam Yousaf', 'Usman Tariq', 'Sana Iqbal', 'Bilal Ahmed'];
const dayAfter = (base, days) => { const date = new Date(base + 'T12:00:00Z'); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); };
export function sampleRecord(definition, index, refs, today) {
  const row = {};
  for (const field of definition.fields) {
    const { key, label, type, options } = field;
    if (['image', 'file'].includes(type)) continue;
    if (type === 'ref') { const list = refs[options[0]] ?? []; if (list.length) row[key] = String(list[index % list.length]); continue; }
    if (type === 'select') row[key] = options[key === 'status' ? index % Math.min(3, options.length) : index % options.length];
    else if (type === 'number') row[key] = /percent|%|score/i.test(label) ? 60 + index * 7 : /amount|fee|price|cost|salary|budget|value|basic|net|total/i.test(key) ? 1500 + index * 750 : /month|day/i.test(key) ? index + 1 : 5 + index * 4;
    else if (type === 'date') row[key] = dayAfter(today, /expir|due|end|return|to$|until|next/i.test(key) ? 14 + index * 5 : /birth|dob/i.test(label + key) ? -4200 - index * 90 : -index * 2);
    else if (type === 'time') row[key] = String(/end|out|drop|to$/i.test(key) ? 13 + index : 8 + index).padStart(2, '0') + ':30';
    else if (type === 'email') row[key] = 'sample' + (index + 1) + '@example.com';
    else if (type === 'url') row[key] = 'https://example.com/';
    else if (type === 'items') row[key] = [{ name: 'First item', quantity: 1, amount: 500 }, { name: 'Second item', quantity: 2, amount: 250 }];
    else if (key === 'slug') row[key] = (definition.samples?.[index % definition.samples.length] ?? 'sample-page-' + (index + 1)).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    else if (key === 'name') row[key] = definition.samples?.[index % definition.samples.length] ?? (/name|visitor|applicant|warden|driver|player|author/i.test(label) ? people[index % people.length] : 'Sample ' + label.toLowerCase() + ' ' + (index + 1));
    else if (/phone|contact/i.test(key + label)) row[key] = '0300-000000' + (index + 1);
    else if (/year/i.test(key)) row[key] = today.slice(0, 4) + '/' + (Number(today.slice(0, 4)) + 1);
    else if (/code|number|no$|plate|serial|barcode|isbn|ip$/i.test(key + label) && key !== 'notes') row[key] = key === 'ip' ? '203.0.113.' + (index + 10) : 'S-' + (100 + index);
    else if (type === 'textarea') row[key] = 'Sample entry. You can edit or remove it.';
    else row[key] = field.examples?.[index % field.examples.length] ?? (/person|by$|teacher|warden|driver|host|guardian|author|coach|inspector|staff/i.test(key + label) ? people[(index + 2) % people.length] : label + ' ' + (index + 1));
  }
  if (definition.samples && !('name' in row)) row.notes ??= definition.samples[index % definition.samples.length];
  return row;
}
// A module is filled only after the modules it links to.
export function sampleOrder(catalog) {
  const done = new Set(), out = [];
  const visit = key => { if (done.has(key)) return; done.add(key); for (const field of catalog[key].fields) if (field.type === 'ref' && field.options[0] !== key) visit(field.options[0]); out.push(key); };
  Object.keys(catalog).forEach(visit);
  return out;
}
