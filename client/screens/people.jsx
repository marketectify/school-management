import React, { useState } from 'react';
import { f } from '../../modules/dsl.js';
import { act } from './row-actions.jsx';
import { Ask, Btn, groupBy, Heading, nameOf, Panel, percent, Pill, showDay, Table, Tiles, toCsv, useNotice, useRecords, useSettings } from './kit.jsx';

export function Promotion({ user }) {
  const store = useRecords(['promotions', 'students', 'classes', 'attendance', 'results', 'exams', 'fees', 'payments']);
  const settings = useSettings();
  const [notice, say] = useNotice();
  const [classId, setClass] = useState('');
  const [chosen, setChosen] = useState([]);
  const [asking, setAsking] = useState('');
  const [tab, setTab] = useState('students');
  const exams = new Map(store.list('exams').map(row => [row._id, row]));
  const rows = store.list('students').filter(row => row.status === 'Active' && row.classId === classId).map(row => {
    const days = store.list('attendance').filter(item => item.studentId === row._id);
    const marks = store.list('results').filter(item => item.studentId === row._id && exams.get(item.examId)?.maximum);
    const fees = store.list('fees').filter(item => item.studentId === row._id);
    const due = fees.reduce((total, fee) => total + fee.amount, 0) - store.list('payments').filter(item => fees.some(fee => fee._id === item.feeId)).reduce((total, item) => total + item.amount, 0);
    const attendance = days.length ? percent(days.filter(item => ['Present', 'Late', 'Half day'].includes(item.status)).length, days.length) : null;
    const score = marks.length ? percent(marks.reduce((t, item) => t + item.marks, 0), marks.reduce((t, item) => t + exams.get(item.examId).maximum, 0)) : null;
    const advice = score === null ? 'No results yet' : score < 40 ? 'Hold back' : attendance !== null && attendance < 75 ? 'Check attendance' : due > 0 ? 'Fees due' : 'Promote';
    return { ...row, attendance, score, due, advice };
  });
  const can = user.role === 'admin';
  const fields = f('toClass|Promote into|>classes; year|New academic year');
  const history = store.list('promotions');
  return <><Heading title="Student Promotion" group="People & Admission"><Btn onClick={() => setTab(tab === 'students' ? 'history' : 'students')}>{tab === 'students' ? 'Promotion history' : 'Promote students'}</Btn></Heading>{notice}
    {tab === 'history' ? <Panel title="Promotion history" note={history.length + ' entries'}><Table rows={history} columns={[['Student', row => nameOf(store.find('students', row.studentId))], ['From', row => nameOf(store.find('classes', row.fromClass))], ['To', row => nameOf(store.find('classes', row.toClass)) || '—'], ['Year', row => row.year], ['Outcome', row => <Pill>{row.outcome}</Pill>], ['Date', row => showDay(row.date, settings)]]} /></Panel> : <>
    <Tiles items={[['Active in class', rows.length, 'users'], ['Ready to promote', rows.filter(row => row.advice === 'Promote').length, 'circleCheck'], ['Need a look', rows.filter(row => !['Promote', 'No results yet'].includes(row.advice)).length, 'alert'], ['Promoted so far', history.filter(row => row.outcome === 'Promoted').length, 'up']]} />
    <Panel title="Choose a class" actions={<select aria-label="Class" value={classId} onChange={event => { setClass(event.target.value); setChosen([]); }}><option value="">Select class</option>{store.list('classes').map(row => <option key={row._id} value={row._id}>{nameOf(row)}</option>)}</select>}>
      {classId && <><Table rows={rows} empty="No active students in this class." columns={[[<input key="all" type="checkbox" aria-label="Select all" checked={rows.length > 0 && chosen.length === rows.length} onChange={event => setChosen(event.target.checked ? rows.map(row => row._id) : [])} />, row => <input type="checkbox" aria-label={'Select ' + row.name} checked={chosen.includes(row._id)} onChange={event => setChosen(event.target.checked ? [...chosen, row._id] : chosen.filter(id => id !== row._id))} />],
        ['Student', row => <strong>{row.name}</strong>], ['Admission no', row => row.admission], ['Attendance', row => row.attendance === null ? '—' : row.attendance + '%'], ['Average marks', row => row.score === null ? '—' : row.score + '%'], ['Fees due', row => row.due > 0 ? row.due.toLocaleString() : 'Clear'], ['Suggestion', row => <Pill>{row.advice}</Pill>]]} />
      {can && <div className="am-dialog-actions"><Btn onClick={() => setChosen(rows.filter(row => row.advice === 'Promote').map(row => row._id))}>Select suggested</Btn><Btn disabled={!chosen.length} onClick={() => setAsking('Detained')}>Keep in class</Btn><Btn disabled={!chosen.length} onClick={() => setAsking('Graduated')}>Graduate</Btn><Btn primary disabled={!chosen.length} onClick={() => setAsking('Promoted')}>Promote {chosen.length || ''}</Btn></div>}</>}
    </Panel></>}
    {asking && <Ask title={{ Promoted: 'Promote', Detained: 'Keep in class', Graduated: 'Graduate' }[asking] + ' ' + chosen.length + ' students'} text={{ Promoted: 'They move to the new class and academic year.', Detained: 'They stay in the same class for the new academic year.', Graduated: 'They leave the active list and are added to Alumni.' }[asking]}
      fields={asking === 'Promoted' ? fields : fields.slice(1)} refs={{ classes: store.list('classes').filter(row => row._id !== classId) }} close={() => setAsking('')} run={async body => { const result = await act('promote', { ...body, ids: chosen, outcome: asking }); say(result.changed + ' students updated.'); setChosen([]); store.reload(); }} />}</>;
}

export function AttendanceHistory({ view }) {
  const store = useRecords(['attendance', 'students', 'classes', 'periodAttendance', 'timetable', 'subjects', 'teachers']);
  const settings = useSettings(); const [lessons, setLessons] = useState(false);
  const [classId, setClass] = useState('');
  const [studentId, setStudent] = useState(view?.target?.id ?? '');
  const [month, setMonth] = useState('');
  const students = store.list('students').filter(row => !classId || row.classId === classId);
  const names = new Map(store.list('students').map(row => [row._id, row]));
  const rows = store.list(lessons ? 'periodAttendance' : 'attendance').filter(row => (!studentId || row.studentId === studentId) && (!classId || names.get(row.studentId)?.classId === classId) && (!month || row.date.startsWith(month))).sort((a, b) => b.date.localeCompare(a.date));
  const count = status => rows.filter(row => row.status === status).length;
  const columns = [['Date', row => showDay(row.date, settings)], ['Student', row => names.get(row.studentId)?.name ?? 'Removed'], ['Class', row => nameOf(store.find('classes', names.get(row.studentId)?.classId))], ...(lessons ? [['Subject', row => nameOf(store.find('subjects', store.find('timetable', row.periodId)?.subjectId)) || '—'], ['Time', row => { const period = store.find('timetable', row.periodId); return period ? period.start + ' – ' + period.end : '—'; }]] : []), ['Status', row => <Pill>{row.status}</Pill>, row => row.status], ['Note', row => row.notes || '—']];
  const months = [...groupBy(rows, row => row.date.slice(0, 7))].slice(0, 12);
  return <><Heading title="Student Attendance History" group="People & Admission"><Btn icon="fileCsv" disabled={!rows.length} onClick={() => toCsv('attendance-history', columns, rows)}>Export</Btn><Btn icon="print" onClick={() => window.print()}>Print / PDF</Btn></Heading>
    <Tiles items={[['Attendance', rows.length ? percent(rows.length - count('Absent') - count('On leave'), rows.length) + '%' : '—', 'check'], ['Present', count('Present'), 'circleCheck'], ['Absent', count('Absent'), 'circleX', '', 'red'], ['Late', count('Late'), 'time', '', 'gold'], ['On leave', count('On leave'), 'calendar']]} />
    <div className="sx-tabs"><Btn aria-pressed={!lessons} onClick={() => setLessons(false)}>By day</Btn><Btn aria-pressed={lessons} onClick={() => setLessons(true)}>By subject and time</Btn></div>
    <section className="am-directory"><div className="am-tool-row sx-tools"><select aria-label="Class" value={classId} onChange={event => { setClass(event.target.value); setStudent(''); }}><option value="">All classes</option>{store.list('classes').map(row => <option key={row._id} value={row._id}>{nameOf(row)}</option>)}</select>
      <select aria-label="Student" value={studentId} onChange={event => setStudent(event.target.value)}><option value="">All students</option>{students.map(row => <option key={row._id} value={row._id}>{row.name} ({row.admission})</option>)}</select><input type="month" aria-label="Month" value={month} onChange={event => setMonth(event.target.value)} /></div>
      <Table rows={rows.slice(0, 400)} columns={columns} empty="No attendance for this choice." />{rows.length > 400 && <p className="muted sx-pad">Showing the latest 400 of {rows.length}. Narrow the choice or export to see all.</p>}</section>
    {months.length > 1 && <Panel title="Month by month"><Table rows={months.map(([name, list]) => ({ _id: name, name, list }))} columns={[['Month', row => row.name], ['Days marked', row => row.list.length], ['Attendance', row => percent(row.list.filter(item => !['Absent', 'On leave'].includes(item.status)).length, row.list.length) + '%'], ['Absent', row => row.list.filter(item => item.status === 'Absent').length]]} /></Panel>}</>;
}
