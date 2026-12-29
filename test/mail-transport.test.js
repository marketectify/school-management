import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { sendVerificationEmail } from '../server/email.js';

// A mail server that offers no encryption. The mailbox password must never be sent to it.
test('the mailbox password is not sent without encryption', async () => {
  const heard = [], sockets = new Set();
  const server = net.createServer(socket => {
    sockets.add(socket); socket.on('error', () => {}); socket.write('220 test ESMTP\r\n');
    socket.on('data', data => { const line = String(data); heard.push(line); socket.write(/^EHLO/i.test(line) ? '250-test\r\n250 AUTH PLAIN LOGIN\r\n' : /^STARTTLS/i.test(line) ? '454 TLS not available\r\n' : '250 OK\r\n'); });
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const settings = { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(server.address().port), SMTP_USER: 'school@example.com', SMTP_PASS: 'test-only', MAIL_FROM: 'School Management <school@example.com>', AUTH_CODE_SECRET: 'x'.repeat(32) };
  const before = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  Object.assign(process.env, settings);
  try {
    await assert.rejects(sendVerificationEmail({ to: 'parent@example.com', code: '012345', purpose: 'signup' }), error => error.status === 503);
    assert.ok(heard.some(line => /^EHLO/i.test(line)), 'the server was reached');
    assert.ok(!heard.some(line => /^AUTH/i.test(line)), 'no password was sent');
  } finally {
    for (const [key, value] of Object.entries(before)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
    for (const socket of sockets) socket.destroy();
    await new Promise(done => server.close(done));
  }
});
