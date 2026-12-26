import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Btn } from './kit.jsx';

const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = text => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), letter => letter.charCodeAt(0));
const current = async () => able() ? (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() : null;
// Turns notices on or off for the phone or computer in use.
export function PushSwitch({ compact }) {
  const [on, setOn] = useState(null); const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { current().then(row => setOn(Boolean(row)), () => setOn(false)); }, []);
  const run = work => async () => { setBusy(true); setText(''); try { await work(); } catch (error) { setText(error.message); } finally { setBusy(false); } };
  const start = run(async () => { if (await Notification.requestPermission() !== 'granted') throw new Error('Allow notifications for this site in the browser, then try again.'); const { key } = await api('system/push'); await navigator.serviceWorker.register('/push-worker.js'); const worker = await navigator.serviceWorker.ready; const row = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); await api('system/push', 'POST', { endpoint: row.endpoint }); setOn(true); setText('Notices now arrive on this device.'); });
  const stop = run(async () => { const row = await current(); if (row) { await api('system/push/off', 'POST', { endpoint: row.endpoint }); await row.unsubscribe(); } setOn(false); setText('Switched off on this device.'); });
  const test = run(async () => { const { reached } = await api('system/push/test', 'POST', {}); setText(reached ? 'Sent to ' + reached + (reached === 1 ? ' device.' : ' devices.') : 'No device could be reached.'); });
  if (!able()) return compact ? null : <p className="muted">This browser cannot show notices. On an iPhone, first add the software to the Home Screen, then open it from there.</p>;
  return <div className="sx-push"><Btn icon="bell" disabled={busy || on === null} onClick={on ? stop : start}>{busy ? 'Working…' : on ? 'Stop notices on this device' : 'Get notices on this device'}</Btn>{on && !compact && <Btn disabled={busy} onClick={test}>Send a test</Btn>}{text && <p className="muted" role="status">{text}</p>}</div>;
}
