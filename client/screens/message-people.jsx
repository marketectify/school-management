import React, { useState } from 'react';
import { catalog } from '../../catalog.js';
import { act } from './row-actions.jsx';
import { whatsapp } from './hr.jsx';
import { Btn, isoToday, Modal, Pill, showDay, Table, useRecords, useSettings } from './kit.jsx';
import './screens.css';

export const hasPhone = key => ['students', 'teachers', 'staff', 'guardians', 'alumni', 'admissions'].includes(key) && catalog[key].fields.some(field => field.key === 'phone');
// One message to the people chosen on a list.
export function MessagePeople({ collection, people, close, say }) {
  const store = useRecords(['messageTemplates']); const settings = useSettings(); const [message, setMessage] = useState(''); const [sent, setSent] = useState([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const family = ['students', 'admissions'].includes(collection); const account = ['students', 'teachers', 'guardians'].includes(collection);
  const text = row => message.replaceAll('{name}', family ? row.guardian : row.name).replaceAll('{student}', row.name).replaceAll('{date}', showDay(isoToday(), settings)).replaceAll('{school}', settings['school-profile']?.name ?? 'School');
  const opened = (row, channel) => { setSent(list => [...list, row._id]); act('log-message', { name: row.name, phone: row.phone, channel, message: text(row) }).catch(problem => setError(problem.message)); };
  const inside = async () => { setBusy(true); setError(''); try { const result = await act('notify-people', { collection, ids: people.map(row => row._id), message }); say(result.sent ? 'Sent to ' + result.sent + ' accounts inside the software.' : 'None of these people has an account yet.'); close(); } catch (problem) { setError(problem.message); } finally { setBusy(false); } };
  return <Modal wide title={'Message ' + people.length + (people.length === 1 ? ' person' : ' people')} close={close}><div className="sx-form"><div className="am-form-grid"><label className="sx-field am-span"><span>Template</span><select value="" onChange={event => setMessage(store.find('messageTemplates', event.target.value)?.body ?? message)}><option value="">Use a saved template</option>{store.list('messageTemplates').filter(row => row.status === 'Active').map(row => <option key={row._id} value={row._id}>{row.name}</option>)}</select></label>
    <label className="sx-field am-span"><span>Message</span><textarea rows={4} maxLength={2000} value={message} onChange={event => setMessage(event.target.value)} /></label></div><p className="muted">You can use {'{name}, {student}, {date} and {school}'}.</p>{error && <p className="error" role="alert">{error}</p>}
    <Table rows={people.slice(0, 200)} columns={[['Name', row => <strong>{row.name}</strong>], ['Phone', row => row.phone || '—'], ['Status', row => sent.includes(row._id) ? <Pill>Opened</Pill> : '—'], ['', row => !row.phone ? '—' : !message.trim() ? <span className="muted">Write a message first</span> : <span className="am-actions"><a className="sx-link" href={whatsapp(row.phone, text(row))} target="_blank" rel="noreferrer" onClick={() => opened(row, 'WhatsApp')}>WhatsApp</a><a className="sx-link" href={'sms:' + row.phone.replace(/[^\d+]/g, '') + '?body=' + encodeURIComponent(text(row))} onClick={() => opened(row, 'SMS')}>SMS</a></span>]]} />
    <div className="am-dialog-actions"><Btn onClick={close}>Close</Btn>{account && <Btn primary icon="bell" disabled={busy || !message.trim()} onClick={inside}>{busy ? 'Sending…' : 'Send inside the software'}</Btn>}</div></div></Modal>;
}
