import React from 'react';
import { Letterhead, nameOf, PrintSheet, showDay, showMoney, Signatures } from './kit.jsx';

const Lines = ({ rows }) => <dl className="sx-lines">{rows.filter(row => row[1]).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
export { Lines };
function List({ record, close }) {
  return <PrintSheet title={record.title} close={close} size="wide"><Letterhead title={record.title} number={record.rows.length + ' records'} /><table><thead><tr>{record.columns.map(column => <th key={column[0]}>{column[0]}</th>)}</tr></thead><tbody>{record.rows.map(row => <tr key={row._id}>{record.columns.map(column => <td key={column[0]}>{column[1](row)}</td>)}</tr>)}</tbody></table></PrintSheet>;
}
function Record({ record, definition, text, close }) {
  return <PrintSheet title={nameOf(record) || definition.label} close={close}><Letterhead title={definition.label} number={'No. ' + record._id.slice(-6).toUpperCase()} /><Lines rows={definition.fields.filter(field => field.type !== 'image').map(field => [field.label, text(record, field)])} /><Signatures /></PrintSheet>;
}
function Admission({ record, store, settings, close }) {
  const open = !['Accepted', 'Enrolled'].includes(record.status);
  return <PrintSheet title="Admission letter" close={close}><Letterhead title={open ? 'Application receipt' : 'Admission letter'} number={'No. ' + record._id.slice(-6).toUpperCase()} />
    <p>Date: {showDay(new Date().toLocaleDateString('en-CA'), settings)}</p><p>Dear {record.guardian},</p>
    <p>{open ? 'We have received the application below. The office will contact you about the next step.' : 'We are pleased to confirm that the student named below has been accepted for admission.'}</p>
    <Lines rows={[['Student', record.name], ['Class', nameOf(store.find('classes', record.classId))], ['Application date', showDay(record.date, settings)], ['Application status', record.status], ['Interview', record.interview && showDay(record.interview, settings)], ['Admission fee', record.fee ? showMoney(record.fee, settings) + (record.feeStatus ? ' (' + record.feeStatus + ')' : '') : '']]} />
    {!open && <p>Please bring the original documents and pay any outstanding admission fee before the first day of class.</p>}<Signatures names={['Admissions office', 'Principal']} /></PrintSheet>;
}
function DateSheet({ record, store, settings, close }) {
  const rows = store.list('exams').filter(row => row.name === record.name && row.classId === record.classId && row.status !== 'Cancelled').sort((a, b) => a.date.localeCompare(b.date));
  return <PrintSheet title="Date sheet" close={close}><Letterhead title="Date sheet" number={record.name} /><p>Class: <strong>{nameOf(store.find('classes', record.classId))}</strong></p><table><thead><tr><th>Date</th><th>Day</th><th>Subject</th><th>Time</th><th>Hall</th><th>Maximum</th></tr></thead><tbody>{rows.map(row => <tr key={row._id}><td>{showDay(row.date, settings)}</td><td>{new Date(row.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' })}</td><td>{nameOf(store.find('subjects', row.subjectId))}</td><td>{[row.begins, row.finishes].filter(Boolean).join(' – ') || '—'}</td><td>{row.room || '—'}</td><td>{row.maximum}</td></tr>)}</tbody></table><Signatures names={['Controller of exams', 'Principal']} /></PrintSheet>;
}
function Payslip({ record, settings, close }) {
  const money = value => showMoney(value, settings); const earned = [['Basic salary', record.basic], ['Allowances', record.allowances], ['Bonus', record.bonus]], cut = [['Deductions', record.deductions], ['Absent days', record.absent]];
  return <PrintSheet title={'Payslip: ' + record.name} close={close}><Letterhead title="Payslip" number={record.month} /><Lines rows={[['Employee', record.name], ['Month', record.month], ['Status', record.status], ['Paid on', record.paidOn && showDay(record.paidOn, settings)], ['Paid by', record.method]]} />
    <table><thead><tr><th>Earnings</th><th>Amount</th><th>Deductions</th><th>Amount</th></tr></thead><tbody>{earned.map((row, index) => <tr key={row[0]}><td>{row[0]}</td><td>{money(row[1])}</td><td>{cut[index]?.[0]}</td><td>{cut[index] && money(cut[index][1])}</td></tr>)}<tr><th>Total earned</th><th>{money(earned.reduce((t, row) => t + (row[1] || 0), 0))}</th><th>Total cut</th><th>{money(cut.reduce((t, row) => t + (row[1] || 0), 0))}</th></tr></tbody></table><p className="sx-total">Net salary: <strong>{money(record.net)}</strong></p><Signatures names={['Accounts', 'Employee']} /></PrintSheet>;
}
export const documents = {
  payslip: { title: 'Payslip', view: Payslip },
  dateSheet: { title: 'Date sheet', view: DateSheet },
  list: { title: 'List', view: List },
  record: { title: 'Record', view: Record },
  admission: { title: 'Admission letter', view: Admission },
};
