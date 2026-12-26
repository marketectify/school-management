import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { catalog } from '../../catalog.js';
import { importable, screens } from '../../modules/index.js';
import { allowed } from '../../administration.js';
import { Menu, Pager, Search, Empty } from '../admin-ui.jsx';
import { Ask, Btn, canWrite, FieldForm, Heading, Icon, IconBtn, isMoney, Modal, nameOf, openAttachment, Pill, showDay, showMoney, sum, Tiles, toCsv, useNotice, useRecords, useSettings } from './kit.jsx';
import { useWords } from '../words.js';
import { documents } from './documents.jsx';
import { rowActions } from './row-actions.jsx';
import { ImportDialog } from './import.jsx';
import { hasPhone, MessagePeople } from './message-people.jsx';
import './screens.css';

const from = (load, name) => React.lazy(() => load().then(module => ({ default: module[name] })));
const academic = () => import('./academic.jsx');
const hr = () => import('./hr.jsx');
const finance = () => import('./finance.jsx');
const campus = () => import('./campus.jsx');
const communication = () => import('./communication.jsx');
const reports = () => import('./reports.jsx');
const insights = () => import('./insights.jsx');
const system = () => import('./system.jsx');
const pages = () => import('./pages.jsx');
const customs = {
  website: from(pages, 'Website'),
  blank: from(pages, 'Blank'),
  lock: from(pages, 'Lock'),
  level: from(pages, 'Level'),
  errorPage: from(pages, 'ErrorPage'),
  signinDesign: from(pages, 'SigninDesign'),
  changes: from(pages, 'Changelog'),
  docs: from(pages, 'Docs'),
  gallery: from(pages, 'Gallery'),
  central: from(system, 'Central'),
  tenants: from(system, 'Tenants'),
  branches: from(system, 'Branches'),
  sessions: from(system, 'Sessions'),
  otp: from(system, 'TwoStep'),
  security: from(system, 'Security'),
  logs: from(system, 'Logs'),
  connections: from(system, 'Connections'),
  apiKeys: from(system, 'ApiKeys'),
  customFields: from(system, 'CustomFieldsPage'),
  backup: from(system, 'Backup'),
  storage: from(system, 'Storage'),
  privacy: from(system, 'Privacy'),
  cache: from(system, 'Cache'),
  preferences: from(system, 'Preferences'),
  languages: from(system, 'Languages'),
  attendanceReport: from(reports, 'AttendanceReport'),
  studentReport: from(reports, 'StudentReport'),
  classReport: from(reports, 'ClassReport'),
  feeReport: from(reports, 'FeeReport'),
  teacherReport: from(reports, 'TeacherReport'),
  builder: from(reports, 'Builder'),
  competitions: from(reports, 'Competitions'),
  certificates: from(reports, 'Certificates'),
  transfers: from(reports, 'Transfers'),
  idCards: from(reports, 'IdCards'),
  insight: from(insights, 'Insight'),
  aiCenter: from(insights, 'AiCenter'),
  announcements: from(communication, 'Announcements'),
  notices: from(communication, 'Notices'),
  messenger: from(communication, 'Messenger'),
  rules: from(communication, 'Rules'),
  tasks: from(communication, 'Tasks'),
  issueBooks: from(campus, 'IssueBooks'),
  libraryReports: from(campus, 'LibraryReports'),
  routes: from(campus, 'Routes'),
  gps: from(campus, 'Gps'),
  rooms: from(campus, 'Rooms'),
  campusFees: from(campus, 'CampusFees'),
  till: from(campus, 'Till'),
  stock: from(campus, 'Stock'),
  feesAssign: from(finance, 'FeesAssign'),
  feeDesk: from(finance, 'FeeDesk'),
  myFees: from(finance, 'MyFees'),
  dues: from(finance, 'Dues'),
  receipts: from(finance, 'Receipts'),
  invoiceDetails: from(finance, 'InvoiceDetails'),
  bank: from(finance, 'Bank'),
  budgets: from(finance, 'Budgets'),
  ledger: from(finance, 'Ledger'),
  financials: from(finance, 'Financials'),
  taxes: from(finance, 'Taxes'),
  feeRules: from(finance, 'FeeRules'),
  attendanceSheet: from(hr, 'AttendanceSheet'),
  payroll: from(hr, 'Payroll'),
  biometric: from(hr, 'Biometric'),
  leaveList: from(hr, 'LeaveList'),
  myWork: from(hr, 'MyWork'),
  events: React.lazy(() => import('./lessons.jsx').then(m => ({ default: m.Events }))),
  periodAttendance: React.lazy(() => import('./lessons.jsx').then(m => ({ default: m.PeriodAttendance }))),
  sections: from(academic, 'Sections'),
  daySchedule: from(academic, 'DaySchedule'),
  calendar: from(academic, 'MonthCalendar'),
  syllabus: from(academic, 'Syllabus'),
  homeworkSheet: from(academic, 'HomeworkSheet'),
  admitCards: from(academic, 'AdmitCards'),
  marksSheet: from(academic, 'MarksSheet'),
  grades: from(academic, 'Grades'),
  examAttendance: from(academic, 'ExamAttendance'),
  results: from(academic, 'Results'),
  reportCards: from(academic, 'ReportCards'),
  performance: from(academic, 'Performance'),
  sample: React.lazy(() => import('./sample.jsx')),
  promotion: React.lazy(() => import('./people.jsx').then(m => ({ default: m.Promotion }))),
  attendanceHistory: React.lazy(() => import('./people.jsx').then(m => ({ default: m.AttendanceHistory }))),
  timetable: React.lazy(() => import('./timetable.jsx')),
};
export const screenFor = key => screens[key.slice(2)];
export const moduleFor = key => key.startsWith('s/') ? screenFor(key)?.on : key;

export function ScreenPage({ view, ...props }) {
  const screen = view.key.startsWith('s/') ? screenFor(view.key) : { title: view.target?.label ?? catalog[view.key].label, on: view.key, ...(['teachers', 'staff'].includes(view.key) ? { actions: view.key === 'teachers' ? ['profile', 'makeLogin'] : ['profile'] } : {}) };
  if (!screen) return <Empty error="This page is not available." />;
  const Custom = screen.custom && customs[screen.custom];
  return <div className="am-root sx-root">{Custom ? <Custom screen={screen} view={view} {...props} {...screen.props} /> : <RecordScreen screen={screen} view={view} {...props} />}</div>;
}

const settingDefaults = { classes: s => ({ capacity: s['class-settings']?.capacity, shift: s['class-settings']?.shift }), subjects: s => ({ marks: s['subject-settings']?.marks, type: s['subject-settings']?.type }) };
export function RecordScreen({ screen, view, user, go, embedded }) {
  const key = screen.on;
  const definition = catalog[key];
  const settings = useSettings();
  const target = view?.target;
  const refKeys = [...new Set(definition.fields.filter(field => field.type === 'ref').map(field => field.options[0]))];
  const withCustom = user.role === 'admin' && Boolean(catalog.customFields);
  const store = useRecords([key, ...refKeys.filter(name => name !== key), ...(withCustom ? ['customFields'] : [])]);
  const [notice, say, warn] = useNotice();
  const statusField = definition.fields.find(field => field.key === 'status');
  const [query, setQuery] = useState(target?.name ?? '');
  const [filters, setFilters] = useState(() => ({ ...(target?.status && statusField ? { status: target.status } : {}), ...(target?.classId ? { classId: target.classId } : {}) }));
  const [range, setRange] = useState({ from: target?.date ?? '', to: target?.date ?? '' });
  const [sort, setSort] = useState('recent');
  const [cards, setCards] = useState(() => Boolean(screen.cards) || matchMedia('(max-width: 750px)').matches);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [chosen, setChosen] = useState([]);
  const [editing, setEditing] = useState(view?.add ? { ...(screen.defaults ?? {}), ...(target?.defaults ?? {}) } : null);
  const [open, setOpen] = useState(target?.id ?? '');
  const [removing, setRemoving] = useState(null);
  const [asking, setAsking] = useState(null);
  const [printing, setPrinting] = useState(null);
  const [importing, setImporting] = useState(false);
  const [writing, setWriting] = useState(null);
  const may = { create: canWrite(user, key) && !screen.readOnly, edit: canWrite(user, key, 'edit'), remove: canWrite(user, key, 'delete') };
  const dateField = definition.fields.find(field => field.type === 'date');
  const ref = (field, row) => (store.data[field.options[0]] ?? []).find(item => item._id === row[field.key]);
  const text = (row, field) => {
    const value = row[field.key];
    if (value === undefined || value === null || value === '') return '';
    if (field.type === 'ref') return nameOf(ref(field, row)) || (store.closed?.includes(field.options[0]) ? '' : 'Removed');
    if (field.type === 'items') return value.map(item => item.name + (item.quantity > 1 ? ' × ' + item.quantity : '')).join(', ');
    if (field.type === 'file') return value.split('|')[1];
    if (field.type === 'image') return 'Picture';
    if (field.type === 'date') return showDay(value, settings);
    return isMoney(field) ? showMoney(value, settings) : String(value);
  };
  const cell = (row, field) => {
    const value = text(row, field);
    if (!value) return <span className="muted">—</span>;
    if (field.key === 'status' || (field.type === 'select' && ['severity', 'priority', 'outcome', 'result'].includes(field.key))) return <Pill>{value}</Pill>;
    if (field.type === 'file') return <Btn icon="download" onClick={event => { event.stopPropagation(); openAttachment(row[field.key]).catch(warn); }}>{value}</Btn>;
    if (field.type === 'image') return <img className="sx-thumb" src={row[field.key]} alt="" />;
    if (field.type === 'url') return <a href={row[field.key]} target="_blank" rel="noreferrer" onClick={event => event.stopPropagation()}>Open link</a>;
    return field.type === 'textarea' ? <span className="sx-clip">{value}</span> : value;
  };
  const base = useMemo(() => store.list(key).filter(row => Object.entries(screen.filter ?? {}).every(([name, value]) => [value].flat().includes(row[name]))), [store.data, screen]);
  const rows = base.filter(row => Object.entries(filters).every(([name, value]) => !value || row[name] === value) &&
    (!range.from || !dateField || row[dateField.key] >= range.from) && (!range.to || !dateField || row[dateField.key] <= range.to) &&
    (!query.trim() || definition.fields.some(field => text(row, field).toLowerCase().includes(query.trim().toLowerCase()))));
  if (sort === 'az') rows.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  if (sort === 'za') rows.sort((a, b) => nameOf(b).localeCompare(nameOf(a)));
  if (sort === 'old') rows.reverse();
  if (sort === 'date' && dateField) rows.sort((a, b) => String(b[dateField.key] ?? '').localeCompare(String(a[dateField.key] ?? '')));
  useEffect(() => setPage(1), [query, filters, range, size]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const shown = rows.slice((Math.min(page, pages) - 1) * size, Math.min(page, pages) * size);
  const important = field => !['image', 'textarea', 'items'].includes(field.type) || field.key === 'items';
  const columns = screen.columns ? screen.columns.filter(name => name !== 'status').concat(screen.columns.includes('status') ? ['status'] : []).map(name => definition.fields.find(field => field.key === name)).filter(Boolean)
    : [...definition.fields.filter(field => important(field) && field.key !== 'status' && !field.optional), ...definition.fields.filter(field => important(field) && field.optional && field.key !== 'status')].slice(0, 5).concat(statusField ?? []);
  const actions = (screen.actions ?? []).map(name => ({ name, ...rowActions[name] })).filter(action => !action.allow || action.allow(user));
  const prints = screen.print ?? [];
  const context = { settings, store, user, reload: store.reload, say, go, print: (type, record) => setPrinting({ type, record }) };

  async function patch(row, body, done) {
    try { await api('records/' + key + '/' + row._id, 'PATCH', body); say(done ?? 'Saved.'); store.reload(); } catch (error) { warn(error); }
  }
  async function save(body) {
    const row = await api('records/' + key + (editing._id ? '/' + editing._id : ''), editing._id ? 'PUT' : 'POST', body);
    say(editing._id ? 'Changes saved.' : definition.label + ': added.'); setEditing(null); store.reload();
    if (!editing._id) screen.afterAdd?.(row);
  }
  async function removeAll(list) {
    let done = 0, problem;
    for (const row of list) try { await api('records/' + key + '/' + row._id, 'DELETE'); done++; } catch (error) { problem = error; }
    setRemoving(null); setChosen([]); setOpen(''); store.reload();
    if (problem) warn((done ? done + ' deleted. ' : '') + problem.message); else say(done + (done === 1 ? ' record deleted.' : ' records deleted.'));
  }
  const steps = row => may.edit && definition.flow ? (definition.flow[row.status] ?? []).filter(next => !(screen.skipFlow ?? []).includes(next)) : [];
  const run = (action, row) => action.ask ? setAsking({ action, row }) : Promise.resolve(action.run(row, {}, context)).then(result => { if (result !== false) store.reload(); }, warn);
  const usable = row => actions.filter(action => !action.when || action.when(row, context));
  const selected = base.find(row => row._id === open);
  const word = useWords();
  const amountField = definition.fields.find(field => ['net', 'total', 'amount', 'cost'].includes(field.key) && field.type === 'number');
  const counts = (statusField?.options ?? []).map(status => [status, base.filter(row => row.status === status).length]).sort((a, b) => b[1] - a[1]).slice(0, amountField ? 2 : 3);
  const tiles = [['All records', base.length.toLocaleString(), screen.icon ?? 'layers'], ...counts.map(([label, value]) => [label, value.toLocaleString(), 'circleCheck']),
    ...(amountField ? [[amountField.label, showMoney(sum(base, amountField.key), settings), 'wallet']] : []),
    ...(!statusField ? [['Added this month', base.filter(row => row.createdAt?.slice(0, 7) === new Date().toISOString().slice(0, 7)).length, 'calendarPlus']] : [])];
  const choices = definition.fields.filter(field => (field.type === 'select' && !(field.key in (screen.filter ?? {}))) || (field.type === 'ref' && field.options[0] === 'classes')).sort((a, b) => (b.key === 'status') - (a.key === 'status')).slice(0, 3);
  const csv = () => toCsv(screen.title.toLowerCase().replaceAll(' ', '-'), definition.fields.filter(field => field.type !== 'image').map(field => [field.label, row => text(row, field)]), rows);
  const buttons = row => <div className="sx-row-actions" onClick={event => event.stopPropagation()}>
    {steps(row).slice(0, 2).map(next => <Btn key={next} className={['Rejected', 'Declined', 'Cancelled', 'Denied', 'Void'].includes(next) ? 'sx-no' : 'sx-yes'} onClick={() => patch(row, { status: next }, (row.name ?? 'Record') + ': ' + next + '.')}>{label(next)}</Btn>)}
    {usable(row).slice(0, 2).map(action => <Btn key={action.name} icon={action.icon} className="sx-yes" onClick={() => run(action, row)}>{action.label}</Btn>)}
    <Menu icon="more"><button type="button" onClick={() => setOpen(row._id)}><Icon name="eye" /> {word('View details')}</button>
      {may.edit && <button type="button" onClick={() => setEditing(row)}><Icon name="edit" /> {word('Edit')}</button>}
      {steps(row).slice(2).map(next => <button type="button" key={next} onClick={() => patch(row, { status: next })}><Icon name="forward" /> {word(label(next))}</button>)}
      {usable(row).slice(2).map(action => <button type="button" key={action.name} onClick={() => run(action, row)}><Icon name={action.icon} /> {word(action.label)}</button>)}
      {(prints.length ? prints : ['record']).map(type => <button type="button" key={type} onClick={() => setPrinting({ type, record: row })}><Icon name="print" /> Print {documents[type].title.toLowerCase()}</button>)}
      {may.create && <button type="button" onClick={() => { const { _id, createdAt, updatedAt, schoolId, ...rest } = row; setEditing({ ...rest, status: definition.flow ? statusField?.options[0] : row.status, ...(row.name ? { name: row.name + ' (copy)' } : {}) }); }}><Icon name="copy" /> {word('Duplicate')}</button>}
      {may.remove && <button type="button" className="danger" onClick={() => setRemoving([row])}><Icon name="trash" /> {word('Delete')}</button>}</Menu></div>;
  const label = next => ({ Approved: 'Approve', Rejected: 'Reject', Accepted: 'Accept', Declined: 'Decline', Verified: 'Verify', Published: 'Publish', Cancelled: 'Cancel', Completed: 'Complete', Paid: 'Mark paid', Denied: 'Deny', Returned: 'Return', Resolved: 'Resolve', Closed: 'Close', 'Under Review': 'Start review', Archived: 'Archive', Active: 'Activate', Inactive: 'Deactivate', Expired: 'Mark expired' }[next] ?? next);
  const Doc = printing && documents[printing.type].view;

  return <>{!embedded && <Heading title={screen.title} group={definition.group}>
      <Menu label="Export" icon="download"><button type="button" disabled={!rows.length} onClick={csv}><Icon name="fileCsv" /> Excel / CSV</button><button type="button" disabled={!rows.length} onClick={() => setPrinting({ type: 'list', record: { rows, columns: columns.map(field => [field.label, row => text(row, field)]), title: screen.title } })}><Icon name="print" /> Print / PDF</button></Menu>
      <IconBtn icon="refresh" label="Refresh" onClick={store.reload} />
      {may.create && user.role === 'admin' && importable.includes(key) && <Btn icon="upload" onClick={() => setImporting(true)}>Import</Btn>}
      {may.create && <Btn primary icon="plusSmall" onClick={() => setEditing({ ...(settingDefaults[key]?.(settings) ?? {}), ...(screen.defaults ?? {}) })}>{screen.add ?? 'Add new'}</Btn>}</Heading>}
    {screen.note && <p className="sx-hint"><Icon name="help" /> {screen.note}</p>}{notice}
    {!embedded && <Tiles items={tiles} />}
    <section className="am-directory">
      <div className="am-tool-row sx-tools"><Search value={query} onChange={setQuery} placeholder={'Search ' + screen.title.toLowerCase()} />
        {choices.map(field => <select key={field.key} aria-label={field.label} value={filters[field.key] ?? ''} onChange={event => setFilters({ ...filters, [field.key]: event.target.value })}><option value="">{word(field.label)}: {word('all')}</option>
          {field.type === 'ref' ? store.list('classes').map(row => <option key={row._id} value={row._id}>{nameOf(row)}</option>) : field.options.map(value => <option key={value} value={value}>{word(value)}</option>)}</select>)}
        {dateField && <><input type="date" aria-label={dateField.label + ' from'} value={range.from} onChange={event => setRange({ ...range, from: event.target.value })} /><input type="date" aria-label={dateField.label + ' to'} value={range.to} onChange={event => setRange({ ...range, to: event.target.value })} /></>}
        <select aria-label="Sort" value={sort} onChange={event => setSort(event.target.value)}><option value="recent">{word('Newest first')}</option><option value="old">{word('Oldest first')}</option>{definition.fields.some(field => field.key === 'name') && <><option value="az">{word('Name A to Z')}</option><option value="za">{word('Name Z to A')}</option></>}{dateField && <option value="date">{word('Latest date')}</option>}</select>
        {(query || range.from || range.to || Object.values(filters).some(Boolean)) && <Btn onClick={() => { setQuery(''); setFilters({}); setRange({ from: '', to: '' }); }}>Reset</Btn>}
        <IconBtn icon={cards ? 'list' : 'grid'} label={cards ? 'Show as table' : 'Show as cards'} onClick={() => setCards(!cards)} /></div>
      {chosen.length > 0 && <div className="sx-bulk"><strong>{chosen.length} selected</strong>{may.edit && definition.flow && [...new Set(chosen.map(id => base.find(row => row._id === id)?.status))].length === 1 && (definition.flow[base.find(row => row._id === chosen[0])?.status] ?? []).filter(next => !(screen.skipFlow ?? []).includes(next)).map(next =>
        <Btn key={next} onClick={async () => { let failed; for (const id of chosen) try { await api('records/' + key + '/' + id, 'PATCH', { status: next }); } catch (error) { failed = error; } setChosen([]); store.reload(); failed ? warn(failed) : say('Selected records updated.'); }}>{label(next)}</Btn>)}
        {screen.bulkPrint && <Btn icon="print" onClick={() => setPrinting({ type: screen.bulkPrint, list: base.filter(row => chosen.includes(row._id)) })}>Print {documents[screen.bulkPrint].title.toLowerCase()}</Btn>}{user.role === 'admin' && hasPhone(key) && <Btn icon="chat" onClick={() => setWriting(base.filter(row => chosen.includes(row._id)))}>Message</Btn>}{may.remove && <Btn icon="trash" className="danger" onClick={() => setRemoving(base.filter(row => chosen.includes(row._id)))}>Delete</Btn>}<Btn onClick={() => setChosen([])}>Clear</Btn></div>}
      {store.loading && !base.length || store.error ? <Empty loading={store.loading} error={store.error} /> : !shown.length ? <Empty />
        : cards ? <div className="sx-cards">{shown.map(row => <article key={row._id}><header><div>{row.photo ? <img src={row.photo} alt="" /> : <span className="am-stat-icon am-blue"><Icon name={screen.icon ?? 'file'} /></span>}<strong>{nameOf(row) || text(row, columns[0])}</strong></div>{row.status && <Pill>{row.status}</Pill>}</header>
          <dl>{columns.filter(field => !['name', 'section', 'status'].includes(field.key)).slice(0, 5).map(field => <div key={field.key}><dt>{word(field.label)}</dt><dd>{cell(row, field)}</dd></div>)}</dl>{buttons(row)}</article>)}</div>
        : <div className="am-scroll sx-table"><table><thead><tr>{(may.edit || may.remove) && <th><input type="checkbox" aria-label="Select page" checked={shown.every(row => chosen.includes(row._id))} onChange={event => setChosen(event.target.checked ? [...new Set([...chosen, ...shown.map(row => row._id)])] : chosen.filter(id => !shown.some(row => row._id === id)))} /></th>}
          {columns.map(field => <th key={field.key}>{word(field.label)}</th>)}<th>{word('Actions')}</th></tr></thead><tbody>{shown.map(row => <tr key={row._id} onClick={() => setOpen(row._id)}>
          {(may.edit || may.remove) && <td onClick={event => event.stopPropagation()}><input type="checkbox" aria-label={'Select ' + (nameOf(row) || 'record')} checked={chosen.includes(row._id)} onChange={event => setChosen(event.target.checked ? [...chosen, row._id] : chosen.filter(id => id !== row._id))} /></td>}
          {columns.map(field => <td key={field.key}>{field.key === 'name' ? <strong className="sx-name">{row.photo && <img src={row.photo} alt="" />}{row.name}</strong> : cell(row, field)}</td>)}<td>{buttons(row)}</td></tr>)}</tbody></table></div>}
      <Pager total={rows.length} page={Math.min(page, pages)} setPage={setPage} size={size} setSize={setSize} /></section>
    {editing && <Modal wide title={word(editing._id ? 'Edit' : 'Add') + ': ' + word(screen.title)} close={() => setEditing(null)}><FieldForm fields={definition.fields.filter(field => !screen.hide?.includes(field.key) && !(editing._id === undefined && field.key in (screen.filter ?? {}) && !Array.isArray(screen.filter[field.key])) )} values={{ ...(statusField && !editing._id && definition.flow ? { status: statusField.options[0] } : {}), ...(dateField && !editing._id && !dateField.optional && ['date', 'issued'].includes(dateField.key) ? { [dateField.key]: new Date().toLocaleDateString('en-CA') } : {}), ...editing }} refs={store.data} collection={key}
      custom={store.list('customFields').filter(field => field.module === definition.label && field.status !== 'Inactive')} close={() => setEditing(null)} submit={body => save({ ...(editing._id ? Object.fromEntries((screen.hide ?? []).filter(name => editing[name]).map(name => [name, editing[name]])) : {}), ...(!editing._id ? Object.fromEntries(Object.entries(screen.filter ?? {}).filter(([, value]) => !Array.isArray(value))) : {}), ...body })} /></Modal>}
    {selected && !editing && !printing && !asking && !removing && <Modal wide title={nameOf(selected) || screen.title} close={() => setOpen('')}><div className="sx-detail">{selected.photo && <img src={selected.photo} alt="" />}<dl>{definition.fields.filter(field => field.type !== 'image').map(field => <div key={field.key} className={field.type === 'textarea' ? 'am-span' : ''}><dt>{word(field.label)}</dt><dd>{field.type === 'textarea' ? text(selected, field) || '—' : cell(selected, field)}</dd></div>)}
      {Object.entries(selected.custom ?? {}).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}<div><dt>{word('Added')}</dt><dd>{showDay(selected.createdAt, settings)}</dd></div></dl></div><div className="am-dialog-actions">{buttons(selected)}{may.edit && <Btn icon="edit" primary onClick={() => setEditing(selected)}>Edit</Btn>}</div></Modal>}
    {importing && <ImportDialog collection={key} close={() => setImporting(false)} done={text => { say(text); store.reload(); }} />}
    {writing && <MessagePeople collection={key} people={writing} close={() => setWriting(null)} say={say} />}
    {removing && <Modal title="Delete" close={() => setRemoving(null)}><p className="sx-ask">Delete {removing.length === 1 ? '“' + (nameOf(removing[0]) || 'this record') + '”' : removing.length + ' records'}? This cannot be undone.</p><div className="am-dialog-actions"><Btn onClick={() => setRemoving(null)}>Cancel</Btn><Btn className="sx-danger" onClick={() => removeAll(removing)}>Yes, delete</Btn></div></Modal>}
    {asking && <Ask title={asking.action.label} text={asking.action.text} fields={typeof asking.action.ask === 'function' ? asking.action.ask(asking.row, context) : asking.action.ask} refs={store.data} values={asking.action.values?.(asking.row, context)} button={asking.action.label} close={() => setAsking(null)} run={async body => { const result = await asking.action.run(asking.row, body, context); if (result !== false) store.reload(); }} />}
    {Doc && <Doc record={printing.record} list={printing.list} definition={definition} store={store} settings={settings} text={text} title={documents[printing.type].title} close={() => setPrinting(null)} />}
  </>;
}
