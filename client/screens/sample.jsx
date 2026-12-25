import React, { useState } from 'react';
import { act } from './row-actions.jsx';
import { Btn, Heading, Panel, useNotice } from './kit.jsx';

export default function SampleData() {
  const [notice, say, warn] = useNotice();
  const [busy, setBusy] = useState('');
  const run = name => async () => { setBusy(name); try { const result = await act(name, {}); say(name === 'sample-load' ? result.added + ' sample records added.' : result.removed + ' sample records removed.'); } catch (error) { warn(error); } finally { setBusy(''); } };
  return <><Heading title="Sample Data" group="Settings" />{notice}<Panel title="Try every page with examples" note="Fills only the modules that have no records yet. Your own records are never changed.">
    <p className="sx-ask">Remove sample data deletes only the examples added by this button. Anything you added yourself stays.</p><div className="am-actions"><Btn primary icon="layers" disabled={Boolean(busy)} onClick={run('sample-load')}>{busy === 'sample-load' ? 'Adding…' : 'Load sample data'}</Btn><Btn icon="trash" disabled={Boolean(busy)} onClick={run('sample-remove')}>{busy === 'sample-remove' ? 'Removing…' : 'Remove sample data'}</Btn></div></Panel></>;
}
