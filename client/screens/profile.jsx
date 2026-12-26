import React, { useState } from 'react';
import { catalog } from '../../catalog.js';
import { Avatar } from '../application.jsx';
import { Btn, Heading, nameOf, openAttachment, Panel, percent, Pill, showDay, showMoney, sum, Table, Tiles, useNotice, useRecords, useSettings } from './kit.jsx';
import { documents } from './documents.jsx';

const tabs = {
  students: ['attendance', 'results', 'fees', 'submissions', 'studentDocuments', 'discipline', 'remarks', 'loans', 'studentTransport', 'roomAllocations', 'leaves', 'sickRoom', 'medicalVisits', 'awards', 'certificates', 'promotions'],
  teachers: ['timetable', 'teacherLoans', 'teacherAttendance', 'staffLeaves', 'payroll', 'lessonPlans', 'staffDocuments', 'remarks', 'performanceReviews'],
  staff: ['staffAttendance', 'staffLeaves', 'payroll', 'staffDocuments', 'assetAllocations'],
};
const links = { students: 'studentId', teachers: 'teacherId', staff: 'staffId' };
const labels = { results: 'Exams', loans: 'Library', teacherLoans: 'Library', studentTransport: 'Transport', roomAllocations: 'Hostel', studentDocuments: 'Documents', staffDocuments: 'Documents', sickRoom: 'Sick room', submissions: 'Homework', timetable: 'Routine', payroll: 'Payslips' };

export default function PersonProfile({ kind = 'students', id, user, back, edit, print }) {
  const link = links[kind];
  const sections = tabs[kind].filter(key => catalog[key]);
  const refs = [...new Set(sections.flatMap(key => catalog[key].fields).concat(catalog[kind].fields).filter(field => field.type === 'ref').map(field => field.options[0]))];
  const store = useRecords([kind, ...new Set([...sections, ...refs, ...(kind === 'students' ? ['payments', 'guardians'] : [])].filter(key => key !== kind))]);
  const settings = useSettings();
  const [notice, , warn] = useNotice();
  const [tab, setTab] = useState('overview');
  const person = store.find(kind, id);
  if (!person) return <div className="am-root sx-root"><p role="status">{store.loading ? 'Loading profile…' : 'This record is not available.'}</p></div>;
  const mine = key => store.list(key).filter(row => row[link] === id || (key === 'payroll' && row.person === kind + ':' + id));
  const show = (row, field) => { const value = row[field.key]; if (value === undefined || value === '') return '—';
    if (field.type === 'ref') return nameOf(store.find(field.options[0], value)) || (store.closed?.includes(field.options[0]) ? '—' : 'Removed'); if (field.type === 'date') return showDay(value, settings); if (field.type === 'items') return value.map(item => item.name).join(', ');
    if (field.type === 'file') return <Btn icon="download" onClick={() => openAttachment(value).catch(warn)}>{value.split('|')[1]}</Btn>; return field.key === 'status' ? <Pill>{value}</Pill> : String(value); };
  const attendance = mine(kind === 'students' ? 'attendance' : kind === 'teachers' ? 'teacherAttendance' : 'staffAttendance');
  const present = attendance.filter(row => !['Absent', 'On leave'].includes(row.status)).length;
  const fees = kind === 'students' ? mine('fees') : [];
  const paid = sum(store.list('payments').filter(row => fees.some(fee => fee._id === row.feeId)), 'amount');
  const facts = catalog[kind].fields.filter(field => !['image', 'textarea'].includes(field.type) && !['name', 'status'].includes(field.key));
  const guardians = kind === 'students' ? store.list('guardians').filter(row => row.studentId === id) : [];
  const tiles = kind === 'students' ? [['Attendance', attendance.length ? percent(present, attendance.length) + '%' : '—', 'check'], ['Exam results', mine('results').length, 'certificate'], ['Fees paid', showMoney(paid, settings), 'wallet'], ['Fees due', showMoney(Math.max(0, sum(fees, 'amount') - paid), settings), 'receipt']]
    : [['Attendance', attendance.length ? percent(present, attendance.length) + '%' : '—', 'check'], ...(kind === 'teachers' ? [['Periods a week', mine('timetable').length, 'calendar'], ['Classes', new Set(mine('timetable').map(row => row.classId)).size, 'classroom']] : []), ['Leave requests', mine('staffLeaves').length, 'calendar']];
  return <div className="am-root sx-root"><Heading title={{ students: 'Student Profile', teachers: 'Teacher Profile', staff: 'Staff Profile' }[kind]} group="People & Admission">{back && <Btn icon="back" onClick={back}>Back</Btn>}{kind === 'students' && documents.idCard && print && <Btn icon="badge" onClick={() => print('idCard', person)}>ID card</Btn>}<Btn icon="print" onClick={() => window.print()}>Print / PDF</Btn>{edit && <Btn primary icon="edit" onClick={() => edit(person)}>Edit</Btn>}</Heading>{notice}
    <Panel><div className="sx-person">{person.photo ? <img src={person.photo} alt="" /> : <Avatar name={person.name} />}<div><h2>{person.name}</h2><p>{[person.admission, person.classId && nameOf(store.find('classes', person.classId)), person.year, person.position, person.department].filter(Boolean).join(' · ')}</p><p>{[person.phone, person.email].filter(Boolean).join(' · ')}</p></div><div>{person.status && <Pill>{person.status}</Pill>}</div></div></Panel>
    <Tiles items={tiles} />
    <div className="sx-tabs"><Btn aria-pressed={tab === 'overview'} onClick={() => setTab('overview')}>Overview</Btn>{sections.map(key => <Btn key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{labels[key] ?? catalog[key].label}{mine(key).length ? ' (' + mine(key).length + ')' : ''}</Btn>)}</div>
    {tab === 'overview' ? <><Panel title="Personal details"><dl className="sx-facts">{facts.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{show(person, field)}</dd></div>)}{Object.entries(person.custom ?? {}).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></Panel>
      {catalog[kind].fields.filter(field => field.type === 'textarea' && person[field.key]).map(field => <Panel key={field.key} title={field.label}><p className="note-body">{person[field.key]}</p></Panel>)}
      {guardians.length > 0 && <Panel title="Parents and guardians"><Table rows={guardians} columns={[['Name', row => row.name], ['Relationship', row => row.relationship], ['Phone', row => row.phone], ['Email', row => row.email || '—']]} /></Panel>}</>
      : <Panel title={labels[tab] ?? catalog[tab].label}><Table rows={mine(tab)} columns={catalog[tab].fields.filter(field => field.key !== link && field.type !== 'image').slice(0, 7).map(field => [field.label, row => show(row, field)])} empty="No records yet." /></Panel>}</div>;
}
