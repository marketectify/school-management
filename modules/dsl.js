// Compact field notation: "key|Label|type; ...". A trailing ? makes a field optional.
// Types: text (default), number, date, time, email, url, tel, textarea, image, file, items, ">collection" (link), "A,B,C" (choice).
export const f = text => text.split(';').map(part => part.trim()).filter(Boolean).map(part => {
  const [key, label, raw = 'text'] = part.split('|').map(value => value.trim());
  const optional = raw.endsWith('?');
  const type = optional ? raw.slice(0, -1) || 'text' : raw;
  const base = { key, label, optional };
  if (type.startsWith('>')) return { ...base, type: 'ref', options: [type.slice(1)] };
  if (type.includes(',')) return { ...base, type: 'select', options: type.split(',').map(value => value.trim()) };
  return { ...base, type, options: [] };
});
// opts: flow (allowed status changes), teacher ('view' | 'write'), family (student/parent read scope: 'student' | 'class' | 'all'),
// familyWrite (families may submit), roles (system staff roles that manage it), unique.
export const col = (label, group, fields, opts = {}) => ({ label, group, fields: f(fields), lean: true, ...opts });
