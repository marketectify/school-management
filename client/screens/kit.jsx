import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api.js';
import { catalog } from '../../catalog.js';
import { allowed } from '../../administration.js';
import { isOptional } from '../../modules/index.js';
import { Btn, IconBtn, Modal } from '../admin-ui.jsx';
import { Icon } from '../icons.jsx';
import { T, useWords } from '../words.js';

export const SettingsContext = createContext({ settings: {}, reloadSettings() {} });
export const useSettings = () => useContext(SettingsContext).settings;
export const isoToday = () => new Date().toLocaleDateString('en-CA');
export const shiftDay = (iso, days) => { const date = new Date(iso + 'T12:00:00'); date.setDate(date.getDate() + days); return date.toLocaleDateString('en-CA'); };
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
export const sum = (rows, key) => rows.reduce((total, row) => total + (Number(typeof key === 'function' ? key(row) : row[key]) || 0), 0);
export const percent = (part, whole) => whole ? Math.round(part / whole * 1000) / 10 : 0;
export const groupBy = (rows, key) => { const map = new Map(); for (const row of rows) { const k = typeof key === 'function' ? key(row) : row[key]; map.set(k, [...(map.get(k) ?? []), row]); } return map; };
export function showMoney(value, settings = {}) {
  return (settings.localization?.currency ?? 'Rs') + ' ' + Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
}
export function showDay(value, settings = {}) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value || '—';
  const [y, m, d] = value.slice(0, 10).split('-');
  const style = settings.localization?.dateFormat;
  if (style === '31/12/2026') return d + '/' + m + '/' + y;
  if (style === '12/31/2026') return m + '/' + d + '/' + y;
  if (style === '2026-12-31') return y + '-' + m + '-' + d;
  return new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
export const nameOf = row => row ? row.name ? [row.name, row.section].filter(Boolean).join(' · ') : [row.reference, row.date, row.amount].filter(Boolean).join(' · ') : '';
const moneyKeys = /^(amount|fee|price|cost|salary|basic|allowances|deductions|bonus|net|total|paid|balance|budget|value|fine|discount|absent|advance|rent|purchase)$/i;
export const isMoney = field => field.type === 'number' && moneyKeys.test(field.key);
export const canWrite = (user, key, action = 'create') => {
  const definition = catalog[key];
  if (!definition || definition.system || (definition.fixed && action === 'edit') || !allowed(user, key, action)) return false;
  if (definition.personal || user.role === 'admin') return true;
  if (user.role === 'teacher') return Boolean(definition.teacherWrite || definition.teacher === 'write');
  return Boolean(definition.familyWrite) && action === 'create';
};

// Loads several modules at once. A module this account may not read comes back empty.
export function useRecords(keys) {
  const id = keys.join(',');
  const [state, setState] = useState({ loading: true, error: '', data: {} });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    setState(previous => ({ ...previous, loading: true, error: '' }));
    Promise.all(id.split(',').filter(Boolean).map(async (key, index) => {
      try { return [key, await api('records/' + key)]; }
      catch (error) { if (!index && ![403, 404].includes(error.status)) throw error; return [key, [], true]; }
    })).then(rows => live && setState({ loading: false, error: '', data: Object.fromEntries(rows), closed: rows.filter(row => row[2]).map(row => row[0]) }),
      error => live && setState({ loading: false, error: error.message, data: {} }));
    return () => { live = false; };
  }, [id, revision]);
  return { ...state, list: key => state.data[key] ?? [], find: (key, value) => (state.data[key] ?? []).find(row => row._id === value), reload: () => setRevision(value => value + 1) };
}

export function useNotice() {
  const [notice, setNotice] = useState(null);
  useEffect(() => { if (!notice || notice.bad) return; const timer = setTimeout(() => setNotice(null), 5000); return () => clearTimeout(timer); }, [notice]);
  const view = notice && <div className={'sx-notice' + (notice.bad ? ' bad' : '')} role={notice.bad ? 'alert' : 'status'}><Icon name={notice.bad ? 'alert' : 'circleCheck'} /><span>{notice.text}</span><IconBtn icon="close" label="Dismiss" onClick={() => setNotice(null)} /></div>;
  return [view, text => setNotice({ text }), error => setNotice({ text: error.message ?? error, bad: true })];
}

export function Heading({ title, group, children }) {
  return <div className="am-page-heading"><div><h1><T>{title}</T></h1><p><T>Dashboard</T> <b>/</b> {group && <><T>{group}</T> <b>/</b> </>}<span><T>{title}</T></span></p></div><div className="am-actions">{children}</div></div>;
}
const tones = ['blue', 'green', 'gold', 'purple', 'cyan', 'red'];
export function Tiles({ items }) {
  return <div className="sx-tiles">{items.map(([label, value, icon = 'chart', note, tone], index) => <article key={label}>
    <span className={'am-stat-icon am-' + (tone ?? tones[index % 6])}><Icon name={icon} /></span><div><strong>{value}</strong><span><T>{label}</T></span>{note && <small><T>{note}</T></small>}</div></article>)}</div>;
}
const good = ['Active', 'Accepted', 'Approved', 'Paid', 'Present', 'Verified', 'Enrolled', 'Completed', 'Published', 'Returned', 'Resolved', 'Received', 'Success', 'Available', 'Promoted', 'Issued to office', 'Delivered', 'Served', 'Reconciled', 'Granted', 'Done', 'Pass', 'Confirmed', 'Discharged', 'Sent', 'Yes', 'Online', 'Closed', 'Checked in', 'Graded', 'On time', 'Low'];
const bad = ['Rejected', 'Declined', 'Absent', 'Cancelled', 'Overdue', 'Expired', 'Failed', 'Lost', 'Damaged', 'Detained', 'Blocked', 'Unpaid', 'Fail', 'Denied', 'Offline', 'High', 'Serious', 'Urgent', 'Emergency', 'Revoked', 'Void'];
const calm = ['Inactive', 'Draft', 'Archived', 'Disposed', 'Withdrawn', 'Left', 'Not started', 'No', 'Waived', 'Transferred'];
export function Pill({ children }) {
  const tone = good.includes(children) ? 'green' : bad.includes(children) ? 'red' : calm.includes(children) ? 'gray' : ['Pending', 'Partial', 'Late', 'Half day', 'Waiting list', 'On leave', 'Medium', 'Moderate'].includes(children) ? 'gold' : 'blue';
  return <span className={'am-badge am-' + tone}><i /><T>{children}</T></span>;
}
export function Bars({ rows, format = value => value, max }) {
  const top = max ?? Math.max(1, ...rows.map(row => row[1]));
  return rows.length ? <div className="sx-bars">{rows.map(([label, value, note], index) => <div key={label + index}><div><span>{label}</span><strong>{format(value)}{note && <small> {note}</small>}</strong></div>
    <i><b style={{ width: Math.min(100, value / top * 100) + '%' }} /></i></div>)}</div> : <p className="muted">Nothing to show yet.</p>;
}
export function Columns({ rows, format = value => value, label }) {
  const top = Math.max(1, ...rows.map(row => row[1]));
  return <div className="sx-columns" role="img" aria-label={label + ': ' + rows.map(row => row[0] + ' ' + format(row[1])).join(', ')}>{rows.map(([name, value], index) =>
    <div key={name + index} title={name + ': ' + format(value)}><small>{value ? format(value) : ''}</small><b style={{ height: Math.max(value ? 3 : 0, value / top * 100) + '%' }} /><span>{name}</span></div>)}</div>;
}
export function Panel({ title, note, children, className = '', actions }) {
  return <section className={'sx-panel ' + className}>{title && <header><div><h2><T>{title}</T></h2>{note && <p><T>{note}</T></p>}</div>{actions && <div className="am-actions">{actions}</div>}</header>}{children}</section>;
}
export function Table({ columns, rows, empty = 'Nothing here yet.', onRow }) {
  return rows.length ? <div className="am-scroll sx-table"><table><thead><tr>{columns.map(column => <th key={column[0]}><T>{column[0]}</T></th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row._id ?? index} onClick={onRow && (() => onRow(row))}>{columns.map(column => <td key={column[0]}>{column[1](row)}</td>)}</tr>)}</tbody></table></div>
    : <p className="sx-empty"><T>{empty}</T></p>;
}
export function toCsv(name, columns, rows) {
  const cell = value => { const text = String(value ?? ''); return '"' + (/^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'; };
  const csv = [columns.map(column => column[0]), ...rows.map(row => columns.map(column => { const value = column[2] ? column[2](row) : column[1](row); return typeof value === 'object' && value !== null ? '' : value; }))].map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: name + '.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readImage(file, size = 260) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12e6) throw new Error('Choose a JPG, PNG or WebP picture up to 12 MB.');
  const bitmap = await createImageBitmap(file);
  for (let side = size; side >= 90; side -= 40) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(bitmap.width * scale)), height: Math.max(1, Math.round(bitmap.height * scale)) });
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', .82);
    if (url.length < 23500) return url;
  }
  throw new Error('This picture is too detailed. Try another one.');
}
const readBase64 = file => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = () => reject(new Error('This file could not be read.')); reader.readAsDataURL(file); });
export async function openAttachment(value) {
  const [id, name] = value.split('|');
  const school = localStorage.getItem('school-campus');
  const response = await fetch('/api/attachments/' + id, { headers: school ? { 'X-School-Id': school } : {} });
  if (!response.ok) throw new Error('This file is unavailable.');
  const url = URL.createObjectURL(await response.blob());
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function Input({ field, value, onChange, refs = {}, collection, onError }) {
  const { key, label, type, options } = field;
  const [busy, setBusy] = useState(false); const t = useWords();
  const common = { value: value ?? '', onChange: event => onChange(event.target.value), required: !isOptional(field), 'aria-label': label };
  if (type === 'select') return <select {...common}><option value="">{t('Select')}</option>{options.map(option => <option key={option} value={option}>{t(option)}</option>)}</select>;
  if (type === 'ref') return <select {...common}><option value="">Select {label.toLowerCase()}</option>{(refs[options[0]] ?? []).map(row => <option key={row._id} value={row._id}>{nameOf(row) || row._id.slice(-6)}{row.admission ? ' (' + row.admission + ')' : ''}</option>)}</select>;
  if (type === 'textarea') return <textarea {...common} maxLength={4000} rows={3} />;
  if (type === 'items') {
    const rows = value?.length ? value : [];
    const edit = (index, change) => onChange(rows.map((row, i) => i === index ? { ...row, ...change } : row));
    return <div className="sx-items">{rows.map((row, index) => <div key={index}><input aria-label={'Item ' + (index + 1)} placeholder="Item" required value={row.name} maxLength={200} onChange={event => edit(index, { name: event.target.value })} />
      <input aria-label="Quantity" type="number" min="0" step="any" value={row.quantity} onChange={event => edit(index, { quantity: Number(event.target.value) })} />
      <input aria-label="Rate" type="number" min="0" step="any" value={row.amount} onChange={event => edit(index, { amount: Number(event.target.value) })} />
      <IconBtn icon="trash" label="Remove item" onClick={() => onChange(rows.filter((_, i) => i !== index))} /></div>)}
      <Btn icon="plusSmall" onClick={() => onChange([...rows, { name: '', quantity: 1, amount: 0 }])}>Add item</Btn></div>;
  }
  if (type === 'image') return <div className="sx-photo">{value ? <img src={value} alt="" /> : <span><Icon name="image" /></span>}<label className="sx-pick">{busy ? 'Reading…' : t(value ? 'Change' : 'Choose picture')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
    const file = event.target.files[0]; if (!file) return; setBusy(true); try { onChange(await readImage(file)); } catch (error) { onError(error); } finally { setBusy(false); } }} /></label>{value && <Btn onClick={() => onChange('')}>Remove</Btn>}</div>;
  if (type === 'file') return <div className="sx-photo">{value && <span className="sx-file"><Icon name="file" />{value.split('|')[1]}</span>}<label className="sx-pick">{busy ? 'Uploading…' : t(value ? 'Replace file' : 'Choose file')}<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={async event => {
    const file = event.target.files[0]; if (!file) return; setBusy(true);
    try { if (file.size > 2097152) throw new Error('Choose a PDF or image up to 2 MB.'); onChange((await api('attachments', 'POST', { collection, name: file.name.replace(/[\\/|]/g, ' ').slice(-120), type: file.type, content: await readBase64(file) })).value); }
    catch (error) { onError(error); } finally { setBusy(false); } }} /></label>{value && <Btn onClick={() => onChange('')}>Remove</Btn>}</div>;
  if (field.suggest) return <><input {...common} list={'list-' + key} maxLength={200} /><datalist id={'list-' + key}>{field.suggest.map(value => <option key={value} value={value} />)}</datalist></>;
  return <input {...common} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} maxLength={200} />;
}

export function FieldForm({ fields: given, values = {}, refs, collection, submit, close, button = 'Save', custom = [], children }) {
  const settings = useSettings();
  const fields = given.map(field => field.key === 'section' && settings['section-settings']?.names ? { ...field, suggest: settings['section-settings'].names.split(',').map(value => value.trim()).filter(Boolean) } : field.key === 'religion' ? { ...field, suggest: (refs?.religions ?? []).filter(row => row.status === 'Active').map(row => row.name) } : field);
  const [form, setForm] = useState(() => Object.fromEntries(fields.map(field => [field.key, values[field.key] ?? field.initial ?? (field.type === 'items' && !isOptional(field) ? [{ name: '', quantity: 1, amount: 0 }] : '')])));
  const [extra, setExtra] = useState(() => ({ ...(values.custom ?? {}) }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(event) {
    event.preventDefault(); setBusy(true); setError('');
    // A number left empty is sent as empty, never as zero.
    const body = Object.fromEntries(fields.map(field => [field.key, field.type === 'number' && form[field.key] !== '' ? Number(form[field.key]) : form[field.key]]));
    if (custom.length) body.custom = Object.fromEntries(Object.entries(extra).filter(([, value]) => value));
    try { await submit(body); } catch (problem) { setError(problem.message); setBusy(false); return; }
    setBusy(false);
  }
  const wide = field => ['textarea', 'items', 'image', 'file'].includes(field.type);
  return <form onSubmit={send} className="sx-form"><div className="am-form-grid">{fields.map(field => {
    const Tag = wide(field) && field.type !== 'textarea' ? 'div' : 'label';
    return <Tag key={field.key} className={'sx-field' + (wide(field) ? ' am-span' : '')}><span><T>{field.label}</T>{!isOptional(field) && <b aria-hidden="true"> *</b>}</span>
      <Input field={field} value={form[field.key]} refs={refs} collection={collection} onError={problem => setError(problem.message)} onChange={value => setForm(previous => ({ ...previous, [field.key]: value }))} /></Tag>;
  })}{custom.map(field => <label className="sx-field" key={field._id}><span>{field.name}</span>{field.type === 'Choice'
    ? <select value={extra[field.name] ?? ''} onChange={event => setExtra({ ...extra, [field.name]: event.target.value })}><option value="">Select</option>{(field.choices ?? '').split(',').map(value => value.trim()).filter(Boolean).map(value => <option key={value}>{value}</option>)}</select>
    : <input type={{ Number: 'number', Date: 'date' }[field.type] ?? 'text'} maxLength={500} value={extra[field.name] ?? ''} onChange={event => setExtra({ ...extra, [field.name]: event.target.value })} />}</label>)}</div>
    {children}{error && <p className="error" role="alert">{error}</p>}
    <div className="am-dialog-actions">{close && <Btn onClick={close} disabled={busy}>Cancel</Btn>}<button className="primary" disabled={busy}><T>{busy ? 'Working…' : button}</T></button></div></form>;
}

export function Ask({ title, text, fields = [], refs, values, button = 'Confirm', run, close }) {
  return <Modal title={title} close={close}>{text && <p className="sx-ask">{text}</p>}<FieldForm fields={fields} refs={refs} values={values} button={button} close={close} submit={async body => { await run(body); close(); }} /></Modal>;
}
// A sheet shown on screen exactly as it prints. Only the sheet reaches the printer.
export function PrintSheet({ title, close, children, size = '' }) {
  useEffect(() => { document.body.classList.add('sx-printing'); return () => document.body.classList.remove('sx-printing'); }, []);
  return createPortal(<div className="sx-print"><div className="sx-print-bar"><strong>{title}</strong><div><Btn icon="print" primary onClick={() => window.print()}>Print / PDF</Btn><Btn icon="close" onClick={close}>Close</Btn></div></div><div className={'sx-sheet ' + size}>{children}</div></div>, document.body);
}
export function Letterhead({ title, number }) {
  const school = useSettings()['school-profile'] ?? {};
  return <header className="sx-letterhead">{school.logo && <img src={school.logo} alt="" />}<div><h1>{school.name || 'School name'}</h1><p>{[school.address, school.city, school.phone, school.email].filter(Boolean).join(' · ') || 'Add your school details in Settings, School Profile'}</p></div><aside><strong>{title}</strong>{number && <span>{number}</span>}</aside></header>;
}
export const Signatures = ({ names = ['Prepared by', 'Principal'] }) => <footer className="sx-sign">{names.map(name => <span key={name}>{name}</span>)}</footer>;
export { Btn, IconBtn, Modal, Icon };
