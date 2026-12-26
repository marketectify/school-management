import { api } from '../api.js';
import { f } from '../../modules/dsl.js';
import { allowed } from '../../administration.js';

const act = (name, body) => api('actions/' + name, 'POST', body);
// Buttons on a record that do more than change its status.
export const rowActions = {
  makeLogin: { label: 'Create login', icon: 'lock', allow: user => user.role === 'admin' && !user.access && allowed(user, 'users', 'create'), when: row => Boolean(row.email), text: 'The teacher signs in with the email on this record and can change the password afterwards.',
    ask: [{ key: 'password', label: 'First password (12 letters or more)', type: 'password', options: [] }], run: async (row, body, { say }) => { await api('users', 'POST', { name: row.name, email: row.email, password: body.password, role: 'teacher', studentIds: [] }); say(row.name + ' can sign in now.'); } },
  awardCertificate: { label: 'Make certificate', icon: 'certificate', allow: user => user.role === 'admin' && allowed(user, 'certificates', 'create'), run: async (row, body, { say }) => { await act('certificates-issue', { ids: [row.studentId], type: 'Merit', name: row.name, reason: row.notes || 'for ' + row.name }); say('Certificate made. Print it from Certificate Records.'); } },
  sendBroadcast: { label: 'Send now', icon: 'send', when: row => ['Draft', 'Scheduled'].includes(row.status), allow: user => user.role === 'admin', text: 'This message goes out now.', ask: [], run: async (row, body, { say }) => { const result = await act('broadcast-send', { id: row._id }); say(result.sent ? 'Sent to ' + result.sent + ' people.' : result.notes); } },
  assignFees: { label: 'Assign', icon: 'forward', when: row => row.status === 'Active', run: (row, body, { go }) => { go('s/fees-assign'); return false; } },
  gradeHomework: { label: 'Check class', icon: 'clipboard', allow: user => user.role !== 'student' && user.role !== 'parent', run: (row, body, { go }) => { go('s/homework-check', false, { id: row._id }); return false; } },
  profile: { label: 'Open profile', icon: 'profile', allow: user => !['student', 'parent'].includes(user.role), run: (row, body, { go, store }) => { go('person/' + (store.list('teachers').some(item => item._id === row._id) ? 'teachers' : 'staff'), false, { id: row._id }); return false; } },
  enrol: { label: 'Enrol', icon: 'userPlus', when: row => row.status === 'Accepted', allow: user => user.role === 'admin' && allowed(user, 'students', 'create'),
    text: 'Creates the student record from this application.', ask: f('admission|Admission number (leave empty for the next one)|text?; year|Academic year; roll|Roll number|text?; phone|Contact number (if missing above)|text?'),
    values: (row, { settings }) => ({ year: settings['academic-year']?.name ?? new Date().getFullYear() + '/' + (new Date().getFullYear() + 1), phone: row.phone }),
    run: async (row, body, { say }) => { await act('enrol', { ...body, id: row._id }); say(row.name + ' is now a student.'); } },
};
export { act };
