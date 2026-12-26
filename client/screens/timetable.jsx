import React, { useState } from 'react';
import { api } from '../api.js';
import { catalog } from '../../catalog.js';
import { act } from './row-actions.jsx';
import { Btn, canWrite, FieldForm, Heading, isoToday, Modal, nameOf, Panel, showDay, Table, Tiles, useNotice, useRecords, useSettings } from './kit.jsx';

const days = catalog.timetable.fields.find(field => field.key === 'day').options;
export default function TimetableBoard({ screen, user, by = 'classId', view }) {
  const store = useRecords(['timetable', 'classes', 'subjects', 'teachers', 'exams', ...(catalog.substitutions ? ['substitutions'] : [])]);
  const [notice, say, warn] = useNotice();
  const [pick, setPick] = useState(view?.target?.id ?? '');
  const [editing, setEditing] = useState(null);
  const [swap, setSwap] = useState(null);
  async function choose(row) {
    if (!swap) return setEditing(row); if (!swap._id) return setSwap(row); if (swap._id === row._id) return setSwap({});
    try { await act('swap-periods', { first: swap._id, second: row._id }); say('The two periods changed places.'); store.reload(); } catch (error) { warn(error); } setSwap(null);
  }
  const owners = store.list(by === 'classId' ? 'classes' : 'teachers');
  const mine = by === 'teacherId' && user.role === 'teacher' ? store.list('teachers').find(row => row.email.toLowerCase() === user.email.toLowerCase())?._id : '';
  const chosen = pick || mine || owners[0]?._id || '';
  const rows = store.list('timetable').filter(row => row[by] === chosen);
  const times = [...new Set(rows.map(row => row.start + '|' + row.end))].sort();
  const write = canWrite(user, 'timetable', 'edit');
  const clash = row => store.list('timetable').some(other => other._id !== row._id && other.day === row.day && other.start < row.end && other.end > row.start && (other.teacherId === row.teacherId || other.classId === row.classId || (row.room && other.room === row.room)));
  const clashes = rows.filter(clash).length;
  const minutes = rows.reduce((total, row) => total + (Number(row.end.slice(0, 2)) - Number(row.start.slice(0, 2))) * 60 + Number(row.end.slice(3)) - Number(row.start.slice(3)), 0);
  // The next free time, from Timetable Settings.
  const plan = useSettings()['timetable-settings'] ?? {};
  const nextTime = () => { const add = (time, n) => { const total = Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + n; return String(Math.floor(total / 60) % 24).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0'); }; const last = rows.map(row => row.end).sort().at(-1); const start = last ? add(last, plan.gap || 0) : plan.first || '08:00'; return { start, end: add(start, plan.minutes || 45) }; };
  const settings = useSettings(); const duty = store.list('exams').filter(row => row.invigilatorId === chosen && row.date >= isoToday() && row.status !== 'Cancelled').sort((a, b) => a.date.localeCompare(b.date));
  const cover = row => store.list('substitutions').find(item => item.periodId === row._id && item.date === isoToday() && item.status !== 'Cancelled');
  return <><Heading title={screen.title} group="Academic"><select aria-label={by === 'classId' ? 'Class' : 'Teacher'} value={chosen} onChange={event => setPick(event.target.value)}>{owners.map(row => <option key={row._id} value={row._id}>{nameOf(row)}</option>)}</select>
    <Btn icon="print" onClick={() => window.print()}>Print / PDF</Btn>{write && rows.length > 1 && <Btn aria-pressed={Boolean(swap)} onClick={() => setSwap(swap ? null : {})}>{!swap ? 'Swap periods' : swap._id ? 'Now choose the second' : 'Choose the first period'}</Btn>}{write && <Btn primary icon="plusSmall" onClick={() => setEditing({ [by]: chosen, ...nextTime() })}>Add period</Btn>}</Heading>{notice}
    <Tiles items={[['Periods a week', rows.length, 'calendar'], ['Teaching time', Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm', 'time'], ['Subjects', new Set(rows.map(row => row.subjectId)).size, 'book'], ['Clashes', clashes, 'alert', clashes ? 'Shown in red below' : 'None', clashes ? 'red' : 'green']]} />
    <Panel>{!times.length ? <p className="sx-empty">No periods yet.</p> : <div className="am-scroll"><table className="sx-week"><thead><tr><th>Time</th>{days.map(day => <th key={day}>{day}</th>)}</tr></thead><tbody>{times.map(time => <tr key={time}><th>{time.replace('|', ' – ')}</th>{days.map(day => <td key={day}>{rows.filter(row => row.day === day && row.start + '|' + row.end === time).map(row =>
      <button type="button" key={row._id} disabled={!write} className={(clash(row) ? 'clash' : '') + (swap?._id === row._id ? ' picked' : '')} onClick={() => choose(row)}><strong>{nameOf(store.find('subjects', row.subjectId)) || row.name}</strong><span>{by === 'classId' ? nameOf(store.find('teachers', row.teacherId)) : nameOf(store.find('classes', row.classId))}</span><small>{row.room}{cover(row) ? ' · Cover: ' + nameOf(store.find('teachers', cover(row).teacherId)) : ''}</small></button>)}
      {write && !rows.some(row => row.day === day && row.start + '|' + row.end === time) && <button type="button" className="empty" aria-label={'Add ' + day + ' ' + time.replace('|', ' to ')} onClick={() => setEditing({ [by]: chosen, day, start: time.split('|')[0], end: time.split('|')[1] })}>+</button>}</td>)}</tr>)}</tbody></table></div>}</Panel>
    {by === 'teacherId' && duty.length > 0 && <Panel title="Exam duty"><Table rows={duty} columns={[['Exam', row => <strong>{row.name}</strong>], ['Class', row => nameOf(store.find('classes', row.classId))], ['Subject', row => nameOf(store.find('subjects', row.subjectId))], ['Date', row => showDay(row.date, settings)], ['Time', row => [row.begins, row.finishes].filter(Boolean).join(' – ') || '—'], ['Room', row => row.room || '—']]} /></Panel>}
    {editing && <Modal wide title={editing._id ? 'Edit period' : 'Add period'} close={() => setEditing(null)}><FieldForm fields={catalog.timetable.fields} values={editing} refs={store.data} close={() => setEditing(null)} submit={async body => { await api('records/timetable' + (editing._id ? '/' + editing._id : ''), editing._id ? 'PUT' : 'POST', body); setEditing(null); say('Timetable saved.'); store.reload(); }}>
      {editing._id && <Btn icon="trash" className="danger" onClick={async () => { try { await api('records/timetable/' + editing._id, 'DELETE'); setEditing(null); say('Period removed.'); store.reload(); } catch (error) { setEditing(null); warn(error); } }}>Remove this period</Btn>}</FieldForm></Modal>}</>;
}
