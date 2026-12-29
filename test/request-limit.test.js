import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { verificationRoutes } from '../server/verification.js';

// The real sign-up address, with nothing connected behind it: after eight tries the ninth is refused.
test('sign-up tries are limited for each address', async () => {
  const app = express(); app.use(express.json()); app.use(verificationRoutes({ User: {}, Session: {}, emailReady: () => false }));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ message: error.message }));
  const server = await new Promise(done => { const made = app.listen(0, '127.0.0.1', () => done(made)); });
  const ask = ip => fetch('http://127.0.0.1:' + server.address().port + '/signup/start', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: '{}' }).then(answer => answer.status);
  try {
    const answers = []; for (let n = 0; n < 9; n++) answers.push(await ask('203.0.113.7'));
    assert.deepEqual(answers, [...Array(8).fill(400), 429]);
    assert.equal(await ask('203.0.113.8'), 400, 'another address is not affected');
  } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
});
