import React, { useContext, useState } from 'react';
import { api } from '../api.js';
import { settingsForms } from '../../modules/index.js';
import { allowed } from '../../administration.js';
import { FieldForm, Heading, Panel, SettingsContext, useNotice } from './kit.jsx';
import { applyTheme } from './preferences.js';
import './screens.css';

export default function SettingsPage({ id, user, go }) {
  const { settings, reloadSettings } = useContext(SettingsContext);
  const [notice, say] = useNotice();
  const [revision, setRevision] = useState(0);
  const form = settingsForms[id];
  const can = user.role === 'admin' && allowed(user, 'settings', 'edit');
  const related = Object.entries(settingsForms).filter(([, item]) => item.section === form.section && !item.hidden);
  return <div className="am-root sx-root"><Heading title={form.title} group="Settings" />{notice}
    <div className="sx-settings">{related.length > 1 && <nav aria-label="Settings pages">{related.map(([key, item]) => <button type="button" key={key} aria-current={key === id ? 'page' : undefined} onClick={() => go('set/' + key)}>{item.title}</button>)}</nav>}
      <Panel title={form.title} note={form.about}>{can ? <FieldForm key={id + revision + Boolean(settings[id])} fields={form.fields} values={settings[id]} button="Save changes" submit={async body => { await api('settings/' + id, 'PUT', body); say('Settings saved.'); if (id === 'theme') applyTheme(body); await reloadSettings(); setRevision(value => value + 1); }} /> : <p className="muted">Only an administrator can change these settings.</p>}</Panel></div></div>;
}
