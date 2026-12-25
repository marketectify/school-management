import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../icons.jsx';
import { applyTheme } from './preferences.js';

export const Words = createContext({});
export const useWords = () => { const words = useContext(Words); return text => words[text] || text; };
export function LockScreen({ user, unlock, logout }) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  return <main className="sx-lock"><form onSubmit={async event => { event.preventDefault(); setBusy(true); setError(''); try { await api('system/unlock', 'POST', { password: new FormData(event.currentTarget).get('password') }); unlock(); } catch (problem) { setError(problem.message); } finally { setBusy(false); } }}><span className="top-avatar">{user.name[0]}</span><h1>{user.name}</h1><p>The screen is locked</p><label>Password<input name="password" type="password" autoComplete="current-password" autoFocus required maxLength={128} /></label>{error && <p className="error" role="alert">{error}</p>}<button className="primary" disabled={busy}>{busy ? 'Checking…' : 'Unlock'}</button><button type="button" onClick={logout}>Sign in as someone else</button></form></main>;
}
// Shown before and after sign in: the cookie message and the school's colour.
export function SiteShell() {
  const [site, setSite] = useState(null); const [hidden, setHidden] = useState(() => { try { return Boolean(localStorage.getItem('school-cookie-choice')); } catch { return true; } });
  useEffect(() => { api('public/site').then(data => { if (!data?.theme) return; setSite(data); applyTheme(data.theme); document.documentElement.dataset.signin = data['auth-design']?.style ?? 'Cover'; }, () => {}); }, []);
  const cookies = site?.cookies; if (!cookies || cookies.show !== 'Yes' || hidden) return null; const done = value => { try { localStorage.setItem('school-cookie-choice', value); } catch { /* private window */ } setHidden(true); };
  return <aside className={'sx-cookies ' + (cookies.position ?? 'Center').toLowerCase()} aria-label="Cookies"><p>{cookies.text}{cookies.link && <> <a href={cookies.link} target="_blank" rel="noreferrer">Read more</a></>}</p><div>{cookies.decline === 'Yes' && <button type="button" onClick={() => done('declined')}>Close</button>}<button type="button" className="primary" onClick={() => done('agreed')}>{cookies.button || 'Agree'}</button></div></aside>;
}
export { Icon };
