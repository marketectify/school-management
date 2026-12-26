import React from 'react';
import { Barcode, bookCode } from './barcode.jsx';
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
function Receipt({ record, store, settings, close }) {
  const rows = record.payments, fee = id => store.find('fees', id), student = store.find('students', fee(rows[0]?.feeId)?.studentId), options = settings['invoice-settings'] ?? {}; const total = rows.reduce((t, row) => t + row.amount, 0);
  const left = student ? store.list('fees').filter(row => row.studentId === student._id).reduce((t, row) => t + Math.max(0, row.amount - (row.discount ?? 0) - store.list('payments').filter(item => item.feeId === row._id).reduce((n, item) => n + item.amount, 0)), 0) : 0;
  return <PrintSheet title="Receipt" close={close}><Letterhead title="Fee receipt" number={(options.receiptPrefix ?? 'REC-') + rows[0]._id.slice(-6).toUpperCase()} /><Lines rows={[['Student', student?.name], ['Admission no', student?.admission], ['Guardian', student?.guardian], ['Date', showDay(rows[0].date, settings)], ['Paid by', rows[0].method], ['Reference', rows[0].reference], ['Received by', rows[0].receivedBy]]} />
    <table><thead><tr><th>Fee</th><th>Amount paid</th></tr></thead><tbody>{rows.map(row => <tr key={row._id}><td>{fee(row.feeId)?.name}</td><td>{showMoney(row.amount, settings)}</td></tr>)}<tr><th>Total</th><th>{showMoney(total, settings)}</th></tr></tbody></table><p className="sx-total">Still due: <strong>{showMoney(left, settings)}</strong></p>{options.footer && <p>{options.footer}</p>}<Signatures names={['Cashier', 'Parent']} /></PrintSheet>;
}
function Invoice({ record, store, settings, close }) {
  const options = settings['invoice-settings'] ?? {}, student = store.find('students', record.studentId); const items = record.items?.length ? record.items : [{ name: record.name, quantity: 1, amount: record.amount }];
  return <PrintSheet title={record.name} close={close}><Letterhead title="Invoice" number={(options.prefix ?? 'INV-') + record._id.slice(-6).toUpperCase()} />{options.header && <p>{options.header}</p>}<Lines rows={[['Student', student?.name], ['Admission no', student?.admission], ['Guardian', student?.guardian], ['Due date', showDay(record.due, settings)], ['Status', record.status]]} />
    <table><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>{items.map((item, index) => <tr key={index}><td>{item.name}</td><td>{item.quantity}</td><td>{showMoney(item.amount, settings)}</td><td>{showMoney(item.amount * (item.quantity || 1), settings)}</td></tr>)}{record.discount ? <tr><td colSpan="3">Discount</td><td>− {showMoney(record.discount, settings)}</td></tr> : null}{record.tax ? <tr><td colSpan="3">Tax</td><td>{showMoney(record.tax, settings)}</td></tr> : null}<tr><th colSpan="3">Total</th><th>{showMoney(record.amount, settings)}</th></tr></tbody></table>{options.footer && <p>{options.footer}</p>}<Signatures names={['Accounts', 'Parent']} /></PrintSheet>;
}
const Pass = ({ title, record, rows, close, sign }) => <PrintSheet title={title} close={close}><section className="sx-pass"><Letterhead title={title} number={'No. ' + record._id.slice(-6).toUpperCase()} />{record.photo && <img className="sx-pass-photo" src={record.photo} alt="" />}<Lines rows={rows} /><Signatures names={sign} /></section></PrintSheet>;
const ExitPass = ({ record, store, settings, close }) => <Pass title="Exit pass" record={record} close={close} sign={['Office', 'Security guard', 'Collected by']} rows={[['Student', nameOf(store.find('students', record.studentId))], ['Date', showDay(record.date, settings)], ['Leaving time', record.time], ['Reason', record.reason], ['Collected by', record.person + ' (' + record.relation + ')'], ['Phone', record.phone], ['Status', record.status]]} />;
const GatePass = ({ record, settings, close }) => <Pass title="Gate pass" record={record} close={close} sign={['Office', 'Security guard']} rows={[['Pass for', record.name], ['Type', record.type], ['Reason', record.reason], ['Valid from', showDay(record.date, settings)], ['Valid until', showDay(record.until, settings)], ['Vehicle', record.vehicle], ['Status', record.status]]} />;
const VisitorBadge = ({ record, settings, close }) => <Pass title="Visitor badge" record={record} close={close} sign={['Reception']} rows={[['Visitor', record.name], ['Here to meet', record.host], ['Purpose', record.purpose], ['Date', showDay(record.date, settings)], ['Time in', record.in], ['Badge', record.badge]]} />;
const MemberCard = ({ record, settings, close }) => <Pass title="Library card" record={record} close={close} sign={['Librarian']} rows={[['Member', record.name], ['Type', record.type], ['Card number', record.card], ['Member since', showDay(record.joined, settings)], ['Valid until', record.expiry && showDay(record.expiry, settings)]]} />;
function OrderBill({ record, settings, close }) {
  return <PrintSheet title="Cafeteria bill" close={close}><section className="sx-pass"><Letterhead title="Cafeteria bill" number={'No. ' + record._id.slice(-6).toUpperCase()} /><Lines rows={[['Customer', record.name], ['Date', showDay(record.date, settings)], ['Payment', record.method]]} /><table><thead><tr><th>Item</th><th>Quantity</th><th>Amount</th></tr></thead><tbody>{(record.items ?? []).map((item, index) => <tr key={index}><td>{item.name}</td><td>{item.quantity}</td><td>{showMoney(item.amount * item.quantity, settings)}</td></tr>)}<tr><th colSpan="2">Total</th><th>{showMoney(record.total, settings)}</th></tr></tbody></table></section></PrintSheet>;
}
const wording = { Merit: 'is awarded this certificate', Participation: 'took part', Bonafide: 'is a genuine student of this school', Character: 'has shown good character and conduct during their time at this school', 'Course completion': 'has successfully completed the course', Provisional: 'has completed the requirements, and the final certificate will follow', Transfer: 'has left this school with all dues cleared' };
function Certificate({ record, list, store, settings, close }) {
  const school = settings['school-profile'] ?? {};
  return <PrintSheet title={(list ?? [record]).length > 1 ? list.length + ' certificates' : record?.name ?? 'Certificate'} close={close} size="wide">{(list ?? [record]).map(row => { const student = store.find('students', row.studentId); const group = nameOf(store.find('classes', student?.classId)); const formal = ['Transfer', 'Bonafide', 'Character', 'Provisional'].includes(row.type); return <section className="sx-page sx-cert" key={row._id}>{school.logo && <img src={school.logo} alt="" />}<h1>{school.name || 'School name'}</h1><p>{[school.address, school.city, school.phone].filter(Boolean).join(' · ')}</p><h2>{row.name}</h2>{row.copies > 0 && <p><strong>Duplicate copy {row.copies}</strong>{row.reissued && ', issued again on ' + showDay(row.reissued, settings)}</p>}<p>This is to certify that</p><h3>{student?.name ?? 'Student'}</h3>
    <p>{student?.guardian ? 'child of ' + student.guardian + ', ' : ''}{group && 'class ' + group + ', '}admission number {student?.admission}, {wording[row.type]}{row.reason ? (formal ? '. ' + row.reason : ' ' + row.reason) : ''}{/[.!]$/.test(row.reason ?? '') ? '' : '.'}</p>{formal && <Lines rows={[['Date of birth', student?.dob && showDay(student.dob, settings)], ['Date of admission', student?.joined && showDay(student.joined, settings)], ['Academic year', student?.year], ['Father name', student?.father], ['Status', row.status === 'Issued' ? '' : row.status + ', not valid until issued']]} />}<div className="sx-cert-foot"><span>{showDay(row.date, settings)}<small>Date</small></span><span>{row.number || 'Not issued'}<small>Certificate number</small></span><span>{school.principal || ' '}<small>Principal</small></span></div>{row.check && row.number && <p className="sx-verify">Check this certificate at {location.host}/verify/{row.number}-{row.check}</p>}</section>; })}</PrintSheet>;
}
const BookLabel = ({ record, list, close }) => <PrintSheet title={(list ?? [record]).length + ' book labels'} close={close}><section className="sx-labels">{(list ?? [record]).flatMap(book => Array.from({ length: Math.min(book.copies || 1, 60) }, (_, index) => <article key={book._id + index}><strong>{book.name}</strong><Barcode text={bookCode(book)} /><span>{bookCode(book)}{book.shelf ? ' · ' + book.shelf : ''}</span></article>))}</section></PrintSheet>;
export const documents = {
  bookLabel: { title: 'Barcode labels', view: BookLabel },
  certificate: { title: 'Certificate', view: Certificate },
  exitPass: { title: 'Exit pass', view: ExitPass },
  gatePass: { title: 'Gate pass', view: GatePass },
  visitorBadge: { title: 'Visitor badge', view: VisitorBadge },
  memberCard: { title: 'Library card', view: MemberCard },
  orderBill: { title: 'Bill', view: OrderBill },
  receipt: { title: 'Receipt', view: Receipt },
  invoice: { title: 'Invoice', view: Invoice },
  payslip: { title: 'Payslip', view: Payslip },
  dateSheet: { title: 'Date sheet', view: DateSheet },
  list: { title: 'List', view: List },
  record: { title: 'Record', view: Record },
  admission: { title: 'Admission letter', view: Admission },
};
