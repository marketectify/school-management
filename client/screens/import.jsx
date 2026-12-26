import React, { useState } from 'react';
import { catalog } from '../../catalog.js';
import { isOptional } from '../../modules/index.js';
import { act } from './row-actions.jsx';
import { readCsv, readSheet } from './sheet-file.js';
import { Btn, Modal, toCsv } from './kit.jsx';
import './screens.css';

const plain = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const made = { students: ['admission', 'status', 'gender', 'joined', 'year'], holidays: ['status', 'type'] };
// Fills a list from an Excel or CSV file: choose, match the columns, check, then save.
export function ImportDialog({ collection, close, done }) {
  const definition = catalog[collection], fields = definition.fields.filter(field => !['image', 'file', 'items'].includes(field.type));
  const [rows, setRows] = useState([]); const [map, setMap] = useState([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(''); const [report, setReport] = useState(null);
  const needed = fields.filter(field => !isOptional(field) && !made[collection]?.includes(field.key)); const missing = needed.filter(field => !map.includes(field.key));
  function use(list) { if (list.length < 2) { setError('The first line needs column names, and at least one line must follow.'); return; } setError(''); setReport(null); setRows(list.slice(0, 2001)); const taken = new Set();
    setMap(list[0].map(title => { const text = plain(title); const field = fields.find(item => !taken.has(item.key) && [item.key, item.label].some(name => plain(name) === text)) ?? fields.find(item => !taken.has(item.key) && text.length > 3 && (plain(item.label).includes(text) || text.includes(plain(item.label)))); if (field) taken.add(field.key); return field?.key ?? ''; })); }
  async function send(check) { setBusy(check ? 'Checking…' : 'Saving…'); setError(''); let added = 0; const problems = [];
    try { const list = rows.slice(1).map((row, index) => ({ line: index + 2, ...Object.fromEntries(map.map((key, column) => [key, row[column] ?? '']).filter(pair => pair[0] && pair[1] !== '')) }));
      for (let i = 0; i < list.length; i += 40) { const result = await act('import-records', { collection, check, rows: list.slice(i, i + 40) }); added += result.added; problems.push(...result.problems); }
      setReport({ check, added, problems }); if (!check && added) { done(added + ' added to ' + definition.label.toLowerCase() + (problems.length ? '. ' + problems.length + ' lines were left out.' : '.')); if (!problems.length) close(); } }
    catch (problem) { setError((added && !check ? added + ' added. ' : '') + problem.message); if (added && !check) done(added + ' added.'); } finally { setBusy(''); } }
  return <Modal wide title={'Import ' + definition.label.toLowerCase()} close={() => !busy && close()}><div className="sx-form">
    <p className="sx-ask">Use an Excel (.xlsx) or CSV file. The first line holds the column names. Classes, subjects and other links are matched by name. Nothing already saved is changed.</p>
    <div className="am-actions"><label className="sx-pick">Choose file<input type="file" accept=".xlsx,.csv,.txt" onChange={async event => { const file = event.target.files[0]; if (file) try { use(await readSheet(file)); } catch (problem) { setError(problem.message); } }} /></label>
      <Btn icon="download" onClick={() => toCsv('import-' + collection, fields.map(field => [field.label, () => '']), [])}>Empty file with the right columns</Btn></div>
    {!rows.length && <label className="sx-field"><span>Or paste from Excel</span><textarea rows={5} onChange={event => { if (event.target.value.includes('\n')) use(readCsv(event.target.value).map(row => row.map(cell => cell.trim())).filter(row => row.some(Boolean))); }} /></label>}
    {rows.length > 0 && <><div className="am-scroll sx-table sx-import"><table><thead><tr>{rows[0].map((title, index) => <th key={index}><span>{title || 'Column ' + (index + 1)}</span><select aria-label={'Goes to: ' + (title || 'column ' + (index + 1))} value={map[index] ?? ''} onChange={event => { setReport(null); setMap(map.map((value, i) => i === index ? event.target.value : value === event.target.value ? '' : value)); }}><option value="">Leave out</option>{fields.map(field => <option key={field.key} value={field.key}>{field.label}{needed.includes(field) ? ' *' : ''}</option>)}</select></th>)}</tr></thead>
      <tbody>{rows.slice(1, 6).map((row, index) => <tr key={index}>{rows[0].map((_, column) => <td key={column}>{row[column]}</td>)}</tr>)}</tbody></table></div><p className="muted">{rows.length - 1} lines{rows.length > 6 ? ', first 5 shown' : ''}</p></>}
    {missing.length > 0 && rows.length > 0 && <p className="error">Still needed: {missing.map(field => field.label).join(', ')}.</p>}{error && <p className="error" role="alert">{error}</p>}
    {report && <div className="sx-import-result" role="status"><strong>{report.check ? report.added + ' lines are ready' : report.added + ' lines added'}{report.problems.length ? ', ' + report.problems.length + ' need a look' : ''}</strong>{report.problems.slice(0, 30).map((row, index) => <p key={index}>Line {row.line}: {row.message}</p>)}</div>}
    <div className="am-dialog-actions"><Btn onClick={close} disabled={Boolean(busy)}>Cancel</Btn><Btn disabled={!rows.length || missing.length > 0 || Boolean(busy)} onClick={() => send(true)}>{busy === 'Checking…' ? busy : 'Check'}</Btn><Btn primary disabled={!rows.length || missing.length > 0 || Boolean(busy) || (report && !report.check)} onClick={() => send(false)}>{busy === 'Saving…' ? busy : 'Import'}</Btn></div></div></Modal>;
}
