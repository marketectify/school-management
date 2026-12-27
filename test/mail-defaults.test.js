import test from 'node:test';
import assert from 'node:assert/strict';
import { mailDefaults } from '../server/mail-defaults.js';

test('the password alone connects email', () => assert.deepEqual(mailDefaults({ SMTP_PASS: 'test-only' }), { SMTP_PASS: 'test-only', SMTP_HOST: 'smtp.hostinger.com', SMTP_PORT: '465', SMTP_USER: 'info@marketectify.com', MAIL_FROM: 'School Management <info@marketectify.com>' }));
test('nothing is connected without a password', () => assert.deepEqual(mailDefaults({}), {}));
test('settings that exist are kept', () => { const own = { SMTP_PASS: 'test-only', SMTP_HOST: 'mail.example.com', SMTP_USER: 'a@example.com', MAIL_FROM: 'a@example.com' }; assert.deepEqual(mailDefaults({ ...own }), own); });
